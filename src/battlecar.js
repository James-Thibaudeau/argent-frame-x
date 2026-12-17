// battlecar.js — stage 5's mid-boss: the battle car, half-way up the enemy's
// train, fought from beside it on the path (held.js runs the fight and hands
// each step to this file). Not a rival frame: one armoured box car, longer and
// taller than any other in the train, and what it fights with comes out of
// it. The stage lays it (stage.js, battlecar()): its hull is a box on the path,
// solid. No three.js.
//
// The mech fights it from its right side (x over CAR_HALF), facing it. Its
// weapons are parts, enemies of their own with hit points, and it is beaten
// when the last of them is gone:
//
//   port — three, low along its side. As the fight begins a hatch drops and
//          a twin gun runs out of each, and stays out. They fire volleys at
//          the mech by turns, shots alternately led and not.
//   ram  — two, between the ports: a plate in the side, shut and not to be
//          hurt (`proof`) until a mech is in front of it and within its reach
//          of the car. Then the plate is marked (`mark`), the ram punches
//          straight out to its reach (`punch`), hangs out (`out`), draws back
//          (`back`) and waits (`wait`). A mech its head meets on the way out
//          is hit and thrown back. Out, it is cut by the blade, and shots from
//          further off than the blade reaches do little to it (`range`).
//   rack — two, on the roof at its ends: they rise out of hatches as the
//          fight begins, and send salvos of missiles up and over, homing on
//          the mech, as the walker's do (steerFoes() in lasers.js): a dash
//          shakes them off. From low down the roof is between, and they
//          cannot be hit from there.
//
// The volleys and the salvos come in turn (CAR_ATTACKS), with a rest between
// that is shorter for each weapon gone, and each needs a weapon left to make
// it. The rams are outside the turns. With the last weapon gone its magazines
// go (`won`): the hatches are blown out and the roof torn open, and what is
// left rolls on in the train, burning. It pays as a mid-boss, and leaves a
// repair.
//
// Each part's (s, x, y) is where it is aimed at: a port's guns, a ram's head,
// a rack's middle. Its `out` is how far it has come out of the car, 0..1.

import { CFG } from './config.js';
import { dropPickup, hurt } from './sim.js';
import { between, nearestPart, parts } from './arena.js';
import { clearLine, steerFoes } from './lasers.js';
import { pushFromLimbs } from './body.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// How far the threat is over the stage's own.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);

// Where a port's guns turn: just out from its hatch.
export const pivotOf = (car, e) => ({ s: e.s, x: car.side + 1.2, y: e.y });

function spawn(sim, h) {
  const more = 1 + CFG.THREAT_BOSS_HP * over(sim), side = CFG.CAR_HALF, sand = h.sand, roof = h.roof;
  const make = (type, i, along, x, y, hp, radius, name, extra) => {
    const s = h.car + along;
    return {
      id: sim.nextId++, type, of: 'battlecar', part: `${type}${i}`, name, hp: Math.round(hp * more), maxHp: Math.round(hp * more), radius,
      score: CFG.CAR_PART_SCORE, salvage: CFG.SALVAGE.tower,
      s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0, gone: false, out: 0, proof: true,
      ...extra,
    };
  };
  const ports = CFG.CAR_PORTS.map((along, i) => make('port', i, along, side + CFG.CAR_PORT_OUT, sand + CFG.CAR_PORT_UP, CFG.CAR_PORT_HP, CFG.CAR_PORT_RADIUS,
    ['Aft gun', 'Middle gun', 'Fore gun'][i], { yaw: 0, pitch: 0 }));
  const rams = CFG.CAR_RAMS.map((along, i) => make('ram', i, along, side, sand + CFG.CAR_RAM_UP, CFG.CAR_RAM_HP, CFG.CAR_RAM_HEAD,
    ['Aft ram', 'Fore ram'][i], { state: 'shut', stateT: 0, k: 0, range: CFG.CAR_RAM_RANGE, struck: false }));
  const racks = CFG.CAR_RACKS.map((along, i) => make('rack', i, along, CFG.CAR_RACK_X, roof, CFG.CAR_RACK_HP, CFG.CAR_RACK_RADIUS,
    ['Aft missiles', 'Fore missiles'][i], { warm: 0 }));
  const car = {
    id: sim.nextId++, type: 'boss', kind: 'battlecar', hp: 1, maxHp: 1, radius: side, flash: 0,
    s: h.car + CFG.CAR_LONG / 2, x: 0, y: roof, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0,
    // Along the car from its back end, as the lock goes.
    parts: [racks[0], ports[0], rams[0], ports[1], rams[1], ports[2], racks[1]], ports, rams, racks,
    at: h.car, side, sand, roof,
    seed: (Math.imul(sim.seed | 0, 0x2C1B3C6D) + 104729) >>> 0,
    t: 0,
    // 'intro' | 'rest' | 'volley' | 'salvo', and the weapon making it.
    state: 'intro', stateT: CFG.CAR_INTRO, from: null, next: 0, volleyFrom: 0, salvoFrom: 0,
    firing: false, shots: 0, shotT: 0, led: false, missiles: 0, mechDash: 0,
    blown: false,
  };
  car.ps = car.s; car.py = car.y;
  for (const e of car.parts) shape(car, e);
  return car;
}

// Where each part is, and what is hit of it, for how far it is out.
export function shape(car, e) {
  const side = car.side;
  if (e.type === 'port') {
    const x0 = side - 1, x1 = side + CFG.CAR_PORT_OUT * e.out;
    e.x = x1;
    e.limbs = [{ a: { s: e.s, x: x0, y: e.y }, b: { s: e.s, x: Math.max(x1, x0 + 0.1), y: e.y }, r: CFG.CAR_PORT_RADIUS }];
  } else if (e.type === 'ram') {
    // Its face is just proud of the side when it is in, and at its reach out;
    // the head is the plate's size, and goes back from the face as far again.
    const H = CFG.CAR_RAM_HEAD, face = ramFace(car, e), r = H * 0.9;
    e.x = face - H * 0.75;
    e.limbs = [
      { a: { s: e.s, x: side - 1, y: e.y }, b: { s: e.s, x: face - 1.5 * H, y: e.y }, r: CFG.CAR_RAM_ROD },
      { a: { s: e.s, x: face - r - 1.5, y: e.y }, b: { s: e.s, x: face - r, y: e.y }, r },
    ];
  } else {
    const top = car.roof + CFG.CAR_RACK_UP * e.out;
    e.y = car.roof + (top - car.roof) * 0.6;
    e.limbs = [{ a: { s: e.s, x: e.x, y: car.roof - 1 }, b: { s: e.s, x: e.x, y: Math.max(top, car.roof - 0.9) }, r: CFG.CAR_RACK_RADIUS }];
  }
}

// Where a ram's face is, for how far it is out.
export const ramFace = (car, e) => car.side + 1 + (CFG.CAR_RAM_REACH - 1) * e.out;

const standing = (list) => list.filter((e) => !e.gone);
const gone = (car) => car.parts.filter((e) => e.gone).length;

// A rest, shorter for each weapon gone; then the next attack.
function rest(sim, car) {
  car.state = 'rest';
  car.from = null;
  car.firing = false;
  car.stateT = between(car, CFG.CAR_REST) * sim.pace * (1 - CFG.CAR_QUICKER * gone(car));
}

// The next of its attacks that it has a weapon left to make. The ports and the
// racks each take their turns among themselves.
function start(sim, car) {
  const n = CFG.CAR_ATTACKS.length;
  for (let i = 0; i < n; i++) {
    const attack = CFG.CAR_ATTACKS[(car.next + i) % n];
    const list = attack === 'volley' ? car.ports : car.racks, turn = attack === 'volley' ? 'volleyFrom' : 'salvoFrom';
    let by = null;
    for (let j = 0; j < list.length && !by; j++) {
      const e = list[(car[turn] + j) % list.length];
      if (!e.gone) { by = e; car[turn] = (list.indexOf(e) + 1) % list.length; }
    }
    if (!by) continue;
    car.next = (car.next + i + 1) % n;
    car.from = by;
    car.state = attack;
    car.firing = false;
    if (attack === 'volley') {
      car.stateT = CFG.CAR_VOLLEY_AIM;
      car.shots = Math.round(CFG.CAR_VOLLEY + CFG.CAR_VOLLEY_MORE * over(sim));
      car.led = false;
      sim.events.push({ type: 'caraim', part: by.part, s: by.s, x: by.x, y: by.y });
    } else {
      car.stateT = CFG.CAR_SALVO_AIM;
      car.missiles = CFG.CAR_SALVO + Math.floor(over(sim) / CFG.THREAT_BOSS_VOLLEY);
      sim.events.push({ type: 'rackaim', part: by.part, s: by.s, x: by.x, y: by.y });
    }
    return;
  }
  rest(sim, car);
}

// --- The volley ------------------------------------------------------------------------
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

// Which way a port's guns have to point at q, from where they turn: `yaw`
// round from straight out towards the front of the car, `pitch` up.
export function aimAt(car, e, q) {
  const g = pivotOf(car, e), ds = q.s - g.s, dx = q.x - g.x, dy = q.y - g.y;
  return { yaw: Math.atan2(ds, dx), pitch: Math.atan2(dy, Math.hypot(ds, dx)) };
}

// One shot from a port's guns at the mech: led for its movement, or not.
function shoot(sim, car, e) {
  const p = sim.player, g = pivotOf(car, e), v = CFG.CAR_SHOT_SPEED, k = car.led ? 1 : 0;
  car.led = !car.led;
  let t = Math.hypot(p.s - g.s, p.x - g.x, p.y - g.y) / v;
  t = Math.hypot(p.s + p.vs * t * k - g.s, p.x + p.vx * t * k - g.x, p.y + p.vy * t * k - g.y) / v;
  const ds = p.s + p.vs * t * k - g.s, dx = p.x + p.vx * t * k - g.x, dy = p.y + p.vy * t * k - g.y, d = Math.hypot(ds, dx, dy) || 1;
  const s = g.s + ds / d * CFG.CAR_MUZZLE, x = g.x + dx / d * CFG.CAR_MUZZLE, y = g.y + dy / d * CFG.CAR_MUZZLE;
  e.yaw = Math.atan2(ds, dx); e.pitch = Math.atan2(dy, Math.hypot(ds, dx));
  sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: ds / d * v, vx: dx / d * v, vy: dy / d * v, life: 4 });
  sim.events.push({ type: 'efire', s, x, y, part: e.part });
}

// --- The salvo --------------------------------------------------------------------------
// Up out of the rack, fanned along the car and leaning out over the mech's
// side, and down onto it, one after another.
function salvo(sim, car) {
  const e = car.from;
  if (car.stateT > 0) return;
  const p = sim.player, n = car.missiles, far = Math.hypot(p.s - e.s, p.x - e.x, p.y - e.y), top = car.roof + CFG.CAR_RACK_UP + 0.5;
  for (let i = 0; i < n; i++) {
    const fan = ((i + 0.5) / n * 2 - 1) * CFG.CAR_SALVO_FAN, flight = CFG.CAR_SALVO_FLIGHT + far / CFG.CAR_SALVO_SPEED + i * CFG.CAR_SALVO_STAGGER;
    sim.eShots.push({
      s: e.s, x: e.x, y: top, ps: e.s, px: e.x, py: top, vs: fan, vx: CFG.CAR_SALVO_RISE * 0.35, vy: CFG.CAR_SALVO_RISE,
      kind: 'missile', home: true, flight, life: flight + CFG.CAR_SALVO_COAST, coast: CFG.CAR_SALVO_COAST,
    });
  }
  sim.events.push({ type: 'salvo', n, s: e.s, x: e.x, y: top, part: e.part });
  rest(sim, car);
}

// --- The rams ---------------------------------------------------------------------------
// Is q in front of this ram: near the line it punches along, and within its
// reach of the car?
export const inFront = (car, e, q) => Math.abs(q.s - e.s) < CFG.CAR_RAM_LANE[0] && Math.abs(q.y - e.y) < CFG.CAR_RAM_LANE[1]
  && q.x - car.side < CFG.CAR_RAM_REACH + CFG.PLAYER_RADIUS;

// How near q is to the way the head goes, from x a to b at the ram's s and y.
function nearWay(e, a, b, q) {
  const x = clamp(q.x, Math.min(a, b), Math.max(a, b));
  return Math.hypot(q.s - e.s, q.x - x, q.y - e.y);
}

function ram(sim, car, e, dt) {
  const p = sim.player;
  e.stateT -= dt;
  const set = (state, t) => { e.state = state; e.stateT = t; };
  if (e.state === 'shut') {
    if (car.state !== 'intro' && sim.state === 'play' && inFront(car, e, p)) {
      set('mark', CFG.CAR_RAM_WARN);
      sim.events.push({ type: 'rammark', part: e.part, s: e.s, x: car.side, y: e.y });
    }
  } else if (e.state === 'mark') {
    if (e.stateT <= 0) { set('punch', CFG.CAR_RAM_PUNCH); e.struck = false; sim.events.push({ type: 'ram', part: e.part, s: e.s, x: car.side, y: e.y }); }
  } else if (e.state === 'punch') {
    const was = ramFace(car, e) - CFG.CAR_RAM_HEAD * 0.9;
    e.k = clamp(1 - e.stateT / CFG.CAR_RAM_PUNCH, 0, 1);
    e.out = e.k;
    shape(car, e);
    // The head meets the mech on its way out: it is hit, and thrown back off
    // its face.
    const face = ramFace(car, e), r = CFG.CAR_RAM_HEAD * 0.9;
    if (!e.struck && nearWay(e, was, face - r, p) < r + CFG.PLAYER_RADIUS) {
      e.struck = true;
      if (p.inv <= 0 && p.dashInv <= 0 && sim.state === 'play') hurt(sim, CFG.CAR_RAM_DAMAGE, 'ram');
      p.dashT = 0; p.boosting = false;
      p.vx = Math.max(p.vx, CFG.CAR_RAM_THROW); p.vs *= 0.3; p.vy *= 0.3;
      p.x = Math.max(p.x, face + CFG.PLAYER_RADIUS);
      sim.events.push({ type: 'rammed', part: e.part, s: p.s, x: p.x, y: p.y });
    }
    if (e.stateT <= 0) { e.k = 1; set('out', CFG.CAR_RAM_HANG); }
  } else if (e.state === 'out') {
    if (e.stateT <= 0) { set('back', CFG.CAR_RAM_BACK); sim.events.push({ type: 'ramback', part: e.part, s: e.s, x: e.x, y: e.y }); }
  } else if (e.state === 'back') {
    e.k = clamp(e.stateT / CFG.CAR_RAM_BACK, 0, 1);
    if (e.stateT <= 0) { e.k = 0; set('wait', CFG.CAR_RAM_AGAIN); }
  } else if (e.state === 'wait') {
    if (e.stateT <= 0) set('shut', 0);
  }
  e.out = e.k;
  e.proof = !(e.state === 'punch' || e.state === 'out' || e.state === 'back');
  shape(car, e);
}

// --- The fight -------------------------------------------------------------------------
// A weapon has been brought down: what it was in the middle of stops.
function fell(sim, car, e) {
  e.gone = true;
  e.proof = true;
  if (car.from === e) rest(sim, car);
  sim.events.push({ type: 'partdown', part: e.part, kind: e.type, s: e.s, x: e.x, y: e.y, left: car.parts.filter((q) => !q.gone).length });
}

// The ports' guns turn after the mech, but for one firing: each shot turns
// those. A rack's lamps warm as its salvo is aimed.
function turnGuns(sim, car, dt) {
  const p = sim.player, most = 3 * dt;
  for (const e of standing(car.ports)) {
    if (car.state === 'volley' && car.from === e && car.firing) continue;
    const want = aimAt(car, e, p);
    e.yaw += clamp(Math.atan2(Math.sin(want.yaw - e.yaw), Math.cos(want.yaw - e.yaw)), -most, most);
    e.pitch += clamp(want.pitch - e.pitch, -most, most);
  }
  for (const e of car.racks) e.warm = car.state === 'salvo' && car.from === e ? clamp(1 - car.stateT / CFG.CAR_SALVO_AIM, 0, 1) : 0;
}

function step(sim, car, dt) {
  car.t += dt;
  for (const e of car.parts) { e.ps = e.s; e.px = e.x; e.py = e.y; e.flash = Math.max(0, e.flash - dt); }
  for (const e of car.parts) if (!e.gone && !sim.enemies.includes(e)) fell(sim, car, e);
  if (car.parts.every((e) => e.gone)) { car.hp = 0; return; }
  // As the fight begins, the ports' guns run out and the racks rise.
  const out = clamp((car.t - (CFG.CAR_INTRO - CFG.CAR_OUT)) / CFG.CAR_OUT, 0, 1);
  for (const e of [...car.ports, ...car.racks]) {
    if (e.gone) continue;
    e.out = out;
    e.proof = out < 1;
    shape(car, e);
  }
  for (const e of standing(car.rams)) ram(sim, car, e, dt);
  // What is out of the car is solid.
  for (const e of car.parts) if (!e.gone && e.out > 0) pushFromLimbs(e.limbs, sim.player, dt);
  turnGuns(sim, car, dt);
  steerFoes(sim, car, dt, [], sim.hold.floor);
  car.stateT -= dt;
  if (car.state === 'intro' || car.state === 'rest') { if (car.stateT <= 0) start(sim, car); }
  else if (car.state === 'volley') volley(sim, car, dt);
  else if (car.state === 'salvo') salvo(sim, car);
}

// Where a weapon is seen from, once it is out: what the hull can be between.
export const sightOf = (car, e) => (e.type === 'rack' ? { s: e.s, x: e.x, y: car.roof + CFG.CAR_RACK_UP * 0.6 } : { s: e.s, x: car.side + 2, y: e.y });
// Can the mech see it, from where it is?
export const seen = (sim, car, e) => clearLine(sim.hold.boxes, sim.player, sightOf(car, e));

// Where the lock goes, as the fight begins and as a weapon goes: the nearest
// that the car's hull is not between the mech and, and that is not a ram shut
// in its plate; with none, the nearest it can see; with none, the nearest.
function relock(sim, car) {
  const p = sim.player, all = parts(sim), d = (e) => Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y);
  const near = (list) => list.reduce((a, b) => (d(b) < d(a) ? b : a));
  const open = all.filter((e) => seen(sim, car, e)), ready = open.filter((e) => e.type !== 'ram' || !e.proof);
  return ready.length ? near(ready) : open.length ? near(open) : nearestPart(sim);
}

// Its magazines go: the hatches are blown out and the roof torn open, and what
// is left of the car rolls on, burning. It pays as a mid-boss, and leaves a
// repair ahead of the mech.
function won(sim, car) {
  const p = sim.player;
  car.blown = true;
  sim.kills++;
  sim.score += Math.round(CFG.CAR_SCORE * p.mult);
  sim.salvage += CFG.SALVAGE.car;
  dropPickup(sim, 'repair', p.s + 12, p.x, p.y, CFG.BASE_SPEED * p.mult * CFG.PICKUP_DRIFT);
  sim.events.push({ type: 'carblows', s: car.s, x: 0, y: car.roof });
}

export const battlecar = { spawn, step, won, relock };

// What the HUD's box says of the car's attacks, most pressing first, or null:
// { what: 'ram' (a ram the mech is in front of is marked, or punching) |
// 'cut' (a ram is out near the mech: the blade's moment) | 'salvo' (a rack's
// missiles about to leave) | 'volley' (a port's guns turning on it), t: seconds
// until it comes, safe: clear of it }.
export function carWarning(sim) {
  const p = sim.player, car = sim.boss;
  if (!car || car.kind !== 'battlecar') return null;
  const live = standing(car.rams);
  const marked = live.find((e) => e.state === 'mark' || (e.state === 'punch' && inFront(car, e, p)));
  if (marked) return { what: 'ram', t: marked.state === 'mark' ? Math.max(0, marked.stateT) : 0, safe: !inFront(car, marked, p) };
  const hanging = live.find((e) => e.state === 'out' && Math.hypot(p.s - e.s, p.x - e.x, p.y - e.y) < 30);
  if (hanging) return { what: 'cut', t: Math.max(0, hanging.stateT), safe: true };
  if (car.state === 'salvo') return { what: 'salvo', t: Math.max(0, car.stateT), safe: false };
  if (car.state === 'volley' && !car.firing) return { what: 'volley', t: Math.max(0, car.stateT), safe: false };
  return null;
}
