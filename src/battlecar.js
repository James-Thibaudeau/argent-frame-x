// battlecar.js — stage 5's mid-boss: the battle car, half-way up the enemy's
// train, fought from over it on the path, side-on (held.js runs the fight and
// hands each step to this file). Not a rival frame: an armoured car three cars
// long, with a gun tower at each end and a beam mast between them. The stage
// lays it (stage.js, battlecar()): its hull, towers and mast are boxes on the
// path, solid, and the roof and the towers' tops are ground. No three.js.
//
// It is made of three parts, enemies of their own with hit points, along the
// car from its back end: the aft tower, the mast and the fore tower. Any of
// them may go first, and what is left of one is a stump. Its attacks come in
// turn (CAR_ATTACKS), with a rest between, and each needs a part to make it:
//
//   volley — a tower's guns turn on the mech, and fire a volley at it, shots
//            alternately led and not. The two towers by turns.
//   rake   — a tower drops its guns level with the roof, and the roof of its
//            half of the car, from the end to the mast, is marked (`rake`),
//            then raked: be in the air, or over the other half. The tower on
//            the half the mech is over makes it, if that one stands.
//   beam   — from the head of the mast: a line follows the mech (sim.beam,
//            marked `mast`), locks and blinks, then fires and swings on through
//            a quarter turn, the way the mech was going round the head as it
//            locked. What stands on the car stops it, and a dash goes through.
//
// One whose part has gone is left out. The rests are a third shorter for each
// part gone; the wind-ups are not, and the last part standing fights alone, at
// its quickest. With the last gone its magazines go: the towers and the mast
// are blown off (`won`), and what is left rolls on in the train, burning. It
// pays as a mid-boss, and leaves a repair.

import { CFG } from './config.js';
import { dropPickup, hurt } from './sim.js';
import { beamDistance, beamLength, between } from './arena.js';
import { changed } from './held.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const QUARTER = Math.PI / 2;

// How far the threat is over the stage's own.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);

// Where the beam comes from: just over the head of the mast.
export const headOf = (car) => ({ s: car.mast.s, x: 0, y: car.roof + CFG.CAR_MAST_SIZE[2] + 1 });
// Where a tower's guns turn, on its top.
export const gunsOf = (e) => ({ s: e.s, x: 0, y: e.top + 1 });

function spawn(sim, h) {
  const more = 1 + CFG.THREAT_BOSS_HP * over(sim), roof = h.roof;
  const make = (part, type, name, along, size, hp, radius) => {
    const o = sim.obstacles.find((q) => q.hold === h.index && q.part === part), s = h.car + along, top = roof + size[2], y = roof + size[2] * 0.62;
    return {
      id: sim.nextId++, type, part, name, hp: Math.round(hp * more), maxHp: Math.round(hp * more), radius,
      score: CFG.CAR_PART_SCORE, salvage: CFG.SALVAGE.tower,
      s, x: 0, y, ps: s, px: 0, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      box: o.index, top, gone: false,
      limbs: [{ a: { s, x: 0, y: roof }, b: { s, x: 0, y: top }, r: radius }],
      // Which way its guns are turned in the sheet (radians round from along
      // the car, forward, towards up), and how far they are dropped to the roof.
      look: part === 'aft' ? Math.PI : 0, lower: 0,
    };
  };
  const [a, f] = CFG.CAR_TOWERS;
  const aft = make('aft', 'tower', 'Aft tower', a, CFG.CAR_TOWER, CFG.CAR_TOWER_HP, CFG.CAR_TOWER_RADIUS);
  const mast = make('mast', 'mast', 'Mast', CFG.CAR_MAST, CFG.CAR_MAST_SIZE, CFG.CAR_MAST_HP, CFG.CAR_MAST_RADIUS);
  const fore = make('fore', 'tower', 'Fore tower', f, CFG.CAR_TOWER, CFG.CAR_TOWER_HP, CFG.CAR_TOWER_RADIUS);
  const car = {
    id: sim.nextId++, type: 'boss', kind: 'battlecar', hp: 1, maxHp: 1, radius: CFG.CAR_HALF, flash: 0,
    s: h.car + CFG.CAR_LONG / 2, x: 0, y: roof, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0,
    parts: [aft, mast, fore], aft, mast, fore, roof, at: h.car,
    seed: (Math.imul(sim.seed | 0, 0x2C1B3C6D) + 104729) >>> 0,
    t: 0,
    // 'intro' | 'rest' | 'volley' | 'rake' | 'beam', and the part making it.
    state: 'intro', stateT: CFG.CAR_INTRO, from: null, next: 0, volleyFrom: aft,
    firing: false, shots: 0, shotT: 0, led: false,
    rake: null,
    blown: false,
  };
  car.ps = car.s; car.py = car.y;
  return car;
}

const gone = (car) => car.parts.filter((e) => e.gone).length;

// A rest, shorter for each part gone; then the next attack.
function rest(sim, car) {
  car.state = 'rest';
  car.from = null;
  car.firing = false;
  car.stateT = between(car, CFG.CAR_REST) * sim.pace * (1 - CFG.CAR_QUICKER * gone(car));
}

// The next of its attacks that it has a part left to make. The tower over the
// half of the car the mech is over rakes; the towers fire their volleys by turns.
function start(sim, car) {
  const p = sim.player, n = CFG.CAR_ATTACKS.length, mid = car.mast.s;
  const near = p.s < mid ? car.aft : car.fore, far = near === car.aft ? car.fore : car.aft;
  for (let i = 0; i < n; i++) {
    const attack = CFG.CAR_ATTACKS[(car.next + i) % n];
    let by = null;
    if (attack === 'volley') { const other = car.volleyFrom === car.aft ? car.fore : car.aft; by = !car.volleyFrom.gone ? car.volleyFrom : !other.gone ? other : null; }
    else if (attack === 'rake') by = !near.gone ? near : !far.gone ? far : null;
    else if (attack === 'beam') by = !car.mast.gone ? car.mast : null;
    if (!by) continue;
    car.next = (car.next + i + 1) % n;
    car.from = by;
    car.state = attack;
    if (attack === 'volley') beginVolley(sim, car, by);
    else if (attack === 'rake') beginRake(sim, car, by);
    else beginBeam(sim, car);
    return;
  }
}

// --- The volley ------------------------------------------------------------------------
function beginVolley(sim, car, e) {
  car.volleyFrom = e === car.aft ? car.fore : car.aft;
  car.stateT = CFG.CAR_VOLLEY_AIM;
  car.firing = false;
  car.shots = Math.round(CFG.CAR_VOLLEY + CFG.CAR_VOLLEY_MORE * over(sim));
  car.led = false;
  const g = gunsOf(e);
  sim.events.push({ type: 'caraim', part: e.part, s: g.s, x: g.x, y: g.y });
}

function volley(sim, car, dt) {
  if (!car.firing) { if (car.stateT <= 0) { car.firing = true; car.shotT = 0; } return; }
  car.shotT -= dt;
  while (car.shotT <= 0 && car.shots > 0) {
    shoot(sim, car, car.from);
    car.shots--;
    car.shotT += CFG.CAR_VOLLEY_EVERY;
  }
  if (car.shots <= 0) rest(sim, car);
}

// One shot from a tower's guns at the mech: led for its movement, or not.
function shoot(sim, car, e) {
  const p = sim.player, g = gunsOf(e), v = CFG.CAR_SHOT_SPEED, k = car.led ? 1 : 0;
  car.led = !car.led;
  let t = Math.hypot(p.s - g.s, p.y - g.y) / v;
  t = Math.hypot(p.s + p.vs * t * k - g.s, p.y + p.vy * t * k - g.y) / v;
  const ds = p.s + p.vs * t * k - g.s, dx = p.x - g.x, dy = p.y + p.vy * t * k - g.y, d = Math.hypot(ds, dx, dy) || 1;
  const s = g.s + ds / d * CFG.CAR_MUZZLE, y = g.y + dy / d * CFG.CAR_MUZZLE;
  e.look = Math.atan2(dy, ds);
  sim.eShots.push({ s, x: 0, y, ps: s, px: 0, py: y, vs: ds / d * v, vx: dx / d * v, vy: dy / d * v, life: 4 });
  sim.events.push({ type: 'efire', s, x: 0, y, part: e.part });
}

// --- The rake -------------------------------------------------------------------------
// The strip of roof a tower rakes: its half of the car, from the end to the mast.
export function rakeStrip(car, e) {
  const [mhs] = CFG.CAR_MAST_SIZE, m = car.mast.s;
  return e === car.aft ? { s0: car.at, s1: m - mhs } : { s0: m + mhs, s1: car.at + CFG.CAR_LONG };
}
// Is q where the rake reaches?
export const inRake = (r, q) => q.s > r.s0 && q.s < r.s1 && q.y < r.y1;

function beginRake(sim, car, e) {
  const strip = rakeStrip(car, e);
  car.rake = { part: e.part, s0: strip.s0, s1: strip.s1, y0: car.roof, y1: car.roof + CFG.CAR_RAKE_HIGH, state: 'drop', k: 0, hit: false };
  car.stateT = CFG.CAR_RAKE_DROP;
  sim.events.push({ type: 'rakedrop', part: e.part, s: e.s, x: 0, y: e.top });
}

function rake(sim, car, dt) {
  const r = car.rake, p = sim.player;
  if (r.state === 'drop') {
    if (car.stateT <= 0) { r.state = 'mark'; car.stateT = CFG.CAR_RAKE_WARN; sim.events.push({ type: 'rakemark', part: r.part, s: (r.s0 + r.s1) / 2, x: 0, y: r.y0 }); }
    return;
  }
  if (r.state === 'mark') {
    r.k = clamp(1 - car.stateT / CFG.CAR_RAKE_WARN, 0, 1);
    if (car.stateT <= 0) { r.state = 'fire'; car.stateT = CFG.CAR_RAKE_TIME; sim.events.push({ type: 'rake', part: r.part, s: (r.s0 + r.s1) / 2, x: 0, y: r.y0 }); }
    return;
  }
  if (!r.hit && p.inv <= 0 && sim.state === 'play' && inRake(r, p)) { r.hit = true; hurt(sim, CFG.CAR_RAKE_DAMAGE, 'rake'); }
  if (car.stateT > 0) return;
  car.rake = null;
  rest(sim, car);
}

// --- The beam -------------------------------------------------------------------------
// What stops it: everything standing in the sheet but the mast it comes from.
const blocks = (sim, car) => sim.hold.boxes.filter((o) => o.index !== car.mast.box);

// Point it at an angle in the sheet, and see how far it gets.
function lay(sim, car, b, a) {
  b.a = a; b.ds = Math.cos(a); b.dx = 0; b.dy = Math.sin(a);
  b.len = beamLength(blocks(sim, car), b, 300);
}

function beginBeam(sim, car) {
  const h = headOf(car);
  sim.beam = { s: h.s, x: 0, y: h.y, ds: 1, dx: 0, dy: 0, len: 0, a: 0, state: 'aim', mast: true, path: true, swing: 0, from: 0, hit: false };
  car.stateT = CFG.CAR_BEAM_AIM;
  follow(sim, car);
  sim.events.push({ type: 'mastaim', s: h.s, x: 0, y: h.y });
}

const follow = (sim, car) => { const p = sim.player, b = sim.beam; lay(sim, car, b, Math.atan2(p.y - b.y, p.s - b.s)); };

function beam(sim, car, dt) {
  const b = sim.beam, p = sim.player;
  if (b.state === 'aim') {
    follow(sim, car);
    if (car.stateT > 0) return;
    // Which way round the head the mech is going: the way it will swing. Still,
    // it swings down towards the roof.
    const rs = p.s - b.s, ry = p.y - b.y, turning = rs * p.vy - ry * p.vs;
    b.swing = Math.abs(turning) > 4 ? Math.sign(turning) : rs < 0 ? 1 : -1;
    b.state = 'lock';
    car.stateT = CFG.CAR_BEAM_LOCK;
    sim.events.push({ type: 'beamlock', s: b.s, x: 0, y: b.y });
    return;
  }
  if (b.state === 'lock') {
    lay(sim, car, b, b.a);
    if (car.stateT > 0) return;
    b.state = 'fire';
    b.from = b.a;
    car.stateT = CFG.CAR_BEAM_SWING;
    sim.events.push({ type: 'beam', mast: true, s: b.s, x: 0, y: b.y });
    return;
  }
  const k = clamp(1 - car.stateT / CFG.CAR_BEAM_SWING, 0, 1);
  lay(sim, car, b, b.from + b.swing * QUARTER * k);
  if (!b.hit && p.inv <= 0 && p.dashInv <= 0 && sim.state === 'play' && beamDistance(b, p) < CFG.CAR_BEAM_RADIUS + CFG.PLAYER_HIT) {
    b.hit = true;
    hurt(sim, CFG.CAR_BEAM_DAMAGE, 'beam');
  }
  if (car.stateT > 0) return;
  sim.beam = null;
  rest(sim, car);
}

// --- The fight -------------------------------------------------------------------------
// A part has been brought down: what is left of it is a stump, and what it was
// in the middle of stops.
function fell(sim, car, e) {
  e.gone = true;
  const o = sim.obstacles.find((q) => q.index === e.box);
  if (o) o.y1 = car.roof + CFG.CAR_STUMP;
  changed(sim);
  if (car.from === e) {
    if (car.state === 'beam') sim.beam = null;
    car.rake = null;
    rest(sim, car);
  }
  sim.events.push({ type: 'partdown', part: e.part, s: e.s, x: 0, y: e.top, left: car.parts.filter((q) => !q.gone).length });
}

// A tower's guns turn after the mech, but for one raking: those are level, at the mast.
function turnGuns(sim, car, dt) {
  const p = sim.player;
  for (const e of [car.aft, car.fore]) {
    if (e.gone) continue;
    const raking = car.rake && car.rake.part === e.part;
    e.lower = clamp(e.lower + (raking ? 1 : -1) * dt / CFG.CAR_RAKE_DROP, 0, 1);
    if (raking) { e.look = e === car.aft ? 0 : Math.PI; continue; }
    if (car.state === 'volley' && car.from === e && car.firing) continue;      // each shot turns them (shoot)
    const g = gunsOf(e), want = Math.atan2(p.y - g.y, p.s - g.s);
    let d = Math.atan2(Math.sin(want - e.look), Math.cos(want - e.look));
    d = clamp(d, -3 * dt, 3 * dt);
    e.look += d;
  }
}

function step(sim, car, dt) {
  car.t += dt;
  for (const e of car.parts) { e.ps = e.s; e.px = e.x; e.py = e.y; e.flash = Math.max(0, e.flash - dt); }
  for (const e of car.parts) if (!e.gone && !sim.enemies.includes(e)) fell(sim, car, e);
  if (car.parts.every((e) => e.gone)) { car.hp = 0; return; }
  turnGuns(sim, car, dt);
  car.stateT -= dt;
  if (car.state === 'intro' || car.state === 'rest') { if (car.stateT <= 0) start(sim, car); }
  else if (car.state === 'volley') volley(sim, car, dt);
  else if (car.state === 'rake') rake(sim, car, dt);
  else if (car.state === 'beam') beam(sim, car, dt);
}

// Its magazines go: the towers and the mast are blown off, and what is left of
// the car rolls on, burning. It pays as a mid-boss, and leaves a repair ahead
// of the mech.
function won(sim, car) {
  const p = sim.player;
  for (const e of car.parts) { const o = sim.obstacles.find((q) => q.index === e.box); if (o) o.broken = true; }
  car.blown = true;
  car.rake = null;
  sim.kills++;
  sim.score += Math.round(CFG.CAR_SCORE * p.mult);
  sim.salvage += CFG.SALVAGE.car;
  dropPickup(sim, 'repair', p.s + 12, 0, p.y, CFG.BASE_SPEED * p.mult * CFG.PICKUP_DRIFT);
  sim.events.push({ type: 'carblows', s: car.s, x: 0, y: car.roof });
}

export const battlecar = { spawn, step, won };

// What the HUD's box says of the car's attacks, most pressing first, or null:
// { what: 'rake' (the strip the mech is over is marked, or being raked) |
// 'beam' (the beam locked, or firing) | 'aim' (its line following the mech) |
// 'volley' (a tower's guns turning on it), t: seconds until it comes, safe:
// clear of it }.
export function carWarning(sim) {
  const p = sim.player, car = sim.boss;
  if (!car || car.kind !== 'battlecar') return null;
  const r = car.rake;
  if (r && r.state !== 'drop' && p.s > r.s0 && p.s < r.s1) return { what: 'rake', t: r.state === 'mark' ? Math.max(0, car.stateT) : 0, safe: !inRake(r, p) };
  const b = sim.beam;
  const shadowed = b && b.mast && beamDistance(b, p) > CFG.CAR_BEAM_RADIUS + CFG.PLAYER_HIT + 1;
  if (b && b.mast && b.state !== 'aim') return { what: 'beam', t: b.state === 'lock' ? Math.max(0, car.stateT) : 0, safe: b.state === 'fire' ? shadowed : false };
  if (b && b.mast) return { what: 'aim', t: Math.max(0, car.stateT) + CFG.CAR_BEAM_LOCK, safe: shadowed };
  if (car.state === 'volley' && !car.firing) return { what: 'volley', t: Math.max(0, car.stateT), safe: false };
  return null;
}
