// door.js — stage 6's hangar door: the way into the ship that is half the
// asteroid, at the end of the seam, fought on the path with the rival on the
// mech's side (held.js runs the fight and hands each step to this file). The
// stage lays it (stage.js, hangar()): a shutter in a wall of plating across
// the path, and the box in front of it the mech is kept in. No three.js.
//
// It is three parts: two projectors, one each side of the shutter, and the
// shutter itself (`d.shutter`). The projectors hold a barrier over the
// shutter, and under it the shutter cannot be hurt (`proof`). A projector put
// out alone goes dark and is lit again by the other DOOR_RELIGHT later, whole.
// Both out together, the barrier is down for DOOR_WINDOW (`d.window`): the
// lock goes to the shutter by itself, everything hurts it, the rival's lance
// as well, and it keeps what it has lost. When a window shuts both projectors
// are whole again. A projector is never reaped (`guard`): dark, it is still a
// part, and the lock can stay on it.
//
// The rival (`d.ace`, the one that flew the seam with the mech, sim.escort)
// takes the other projector. Every DOOR_RUSH_EVERY it lines up on it as it
// used to line up on the mech (sim.beam, `rush`): its line follows for
// DOOR_RUSH_AIM, stands blinking for DOOR_RUSH_LOCK, and it goes through the
// projector with its great blade. The mech's has to be out within
// DOOR_RELIGHT of that, either side. Which is the rival's is said as it lines
// up: the one the mech is not locked on.
//
// The door's own defences come in turn (DOOR_ATTACKS), with a rest between
// that shortens by a third after each window:
//   volley:   a battery, above the shutter and below by turns, turns and fires
//             a volley, shots alternately led and not; by turns at the mech
//             and at the rival.
//   bar:      a thin line across the box, at the mech's height or upright at
//             its side, brightens through its count and is then a bar of fire
//             (`d.bar`): what is in it loses DOOR_BAR_DAMAGE, dashing or not.
//   fighters: DOOR_FIGHTERS flyers out of the side bays (`d.fighters`, enemies
//             of `type` 'flyer' with `of` 'door'), which keep in front of the
//             mech and fire, and go back when their time is up.
// While the rival is lined up for its rush, every gun turns on it, and the
// mech is let alone.
//
// The shutter destroyed, it falls away (`d.broken`), and behind it is a lens
// as wide as it, already gathering (`d.lens`). The rival's line appears, on
// the line from the lens to the mech, and it comes across and stops there,
// DOOR_COVER in front of the mech; its fins go out in front of it and make a
// ward. It keeps itself between the two until the lens fires; then it holds.
// Behind it is a shadow (shaded()), DOOR_WARD from its middle at its back and
// widening. The lens burns DOOR_BEAM_TIME; a mech it can see loses
// DOOR_BEAM_DAMAGE, once, and the shield does not take it. The fins fail one
// at a time, and with the last the rival takes the rest itself. Then it is
// thrown back past the mech and down, dark (`ace.act` 'lost'), and the level
// takes hold again.

import { CFG } from './config.js';
import { dropPickup, hurt } from './sim.js';
import { between, lockOn } from './arena.js';
import { makeFins } from './fins.js';
import { makeEscort } from './escape.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y);

// How far the threat is over the stage's own.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);

function spawn(sim, h) {
  const at = h.door, more = 1 + CFG.THREAT_BOSS_HP * over(sim);
  const base = { of: 'door', flash: 0, fireCd: 0, vs: 0, vx: 0, vy: 0, gone: false };
  const projector = (side) => {
    const hp = Math.round(CFG.DOOR_PROJECTOR_HP * (1 + (more - 1) * CFG.DOOR_PROJECTOR_THREAT)), s = at - 1.5, x = side * CFG.DOOR_PROJECTOR_X;
    return {
      ...base, id: sim.nextId++, type: 'projector', part: side < 0 ? 'left' : 'right', name: side < 0 ? 'Left projector' : 'Right projector',
      side, hp, maxHp: hp, radius: CFG.DOOR_PROJECTOR_RADIUS, s, x, y: 0, ps: s, px: x, py: 0,
      guard: true, lit: true, proof: false, relight: 0, score: 0, salvage: 0,
    };
  };
  const left = projector(-1), right = projector(1), hp = Math.round(CFG.DOOR_HP * more);
  const shutter = {
    ...base, id: sim.nextId++, type: 'shutter', part: 'door', name: 'Shutter', hp, maxHp: hp, radius: CFG.DOOR_RADIUS,
    s: at - 1, x: 0, y: 0, ps: at - 1, px: 0, py: 0, proof: true, score: CFG.DOOR_SCORE, salvage: CFG.SALVAGE.door,
  };
  const ace = sim.escort && !sim.escort.gone ? sim.escort : (sim.escort = makeEscort(sim, null));
  Object.assign(ace, { act: 'station', ai: 'roam', attack: null, charge: 0, rushing: false, line: null, dark: false, rel: ace.s - sim.player.s });
  const d = {
    id: sim.nextId++, type: 'boss', kind: 'door', hp: 1, maxHp: 1, radius: CFG.DOOR_W / 2, flash: 0,
    s: at, x: 0, y: 0, ps: at, px: 0, py: 0, vs: 0, vx: 0, vy: 0,
    // Along the wall from left to right, as the lock goes.
    parts: [left, shutter, right], bars: [left, shutter, right], projectors: [left, right], shutter,
    at, room: h.room, hold: h,
    seed: (Math.imul(sim.seed | 0, 0x1F3A5C7B) + 92821) >>> 0,
    t: 0,
    // Its defences: 'intro' | 'rest' | 'volley' | 'bar' | 'fighters'.
    state: 'intro', stateT: CFG.DOOR_INTRO, next: 0, battery: 0, firing: false, shots: 0, shotT: 0, led: false, aim: 'mech', volleys: 0,
    bar: null, barN: 0, fighters: [],
    window: 0, windows: 0,
    // The rival: its rush on its projector, and which that is.
    ace, rushT: CFG.DOOR_FIRST, mine: null, side: 1, lanceT: 0,
    fins: makeFins(ace),
    broken: false, lens: null, thrownT: 0,
  };
  // Where its batteries are: above the shutter and below.
  d.batteries = [1, -1].map((u) => ({ s: at - 1, x: 0, y: u * CFG.DOOR_BATTERY_Y, yaw: 0, pitch: 0, warm: 0 }));
  return d;
}

// --- The lock -----------------------------------------------------------------
// What can be locked: the projectors and the shutter, until the shutter is gone.
const lockable = (sim, d) => (d.broken ? [] : d.parts.filter((e) => sim.enemies.includes(e)));

// Where the lock goes: in a window, the shutter; else the lit projector nearest
// the mech across the box; with none lit, the nearest.
function relock(sim, d) {
  if (d.broken) return null;
  if (d.window > 0 && sim.enemies.includes(d.shutter)) return d.shutter;
  const p = sim.player, lit = d.projectors.filter((e) => e.lit);
  const list = lit.length ? lit : d.projectors;
  return list.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
}

// --- The projectors and the barrier ---------------------------------------------
function douse(sim, d, e) {
  e.lit = false; e.proof = true; e.hp = 0; e.flash = 0;
  const other = d.projectors.find((q) => q !== e);
  e.relight = CFG.DOOR_RELIGHT;
  sim.events.push({ type: 'projectorout', part: e.part, s: e.s, x: e.x, y: e.y, alone: other.lit });
  if (!other.lit && d.window <= 0) openWindow(sim, d);
}

function light(sim, d, e) {
  e.lit = true; e.proof = false; e.hp = e.maxHp; e.relight = 0;
  sim.events.push({ type: 'projectorlit', part: e.part, s: e.s, x: e.x, y: e.y });
}

function openWindow(sim, d) {
  d.window = CFG.DOOR_WINDOW;
  d.windows++;
  d.shutter.proof = false;
  sim.score += Math.round(CFG.DOOR_WINDOW_SCORE * sim.player.mult);
  sim.events.push({ type: 'barrierdown', windows: d.windows, s: d.shutter.s, x: 0, y: 0 });
  if (sim.enemies.includes(d.shutter)) lockOn(sim, d.shutter);
}

function shutWindow(sim, d) {
  d.window = 0;
  d.shutter.proof = true;
  for (const e of d.projectors) light(sim, d, e);
  sim.events.push({ type: 'barrierup', s: d.shutter.s, x: 0, y: 0 });
  lockOn(sim, relock(sim, d));
}

function stepBarrier(sim, d, dt) {
  for (const e of d.projectors) if (e.lit && e.hp <= 0) douse(sim, d, e);
  if (d.window > 0) {
    d.window -= dt;
    if (d.window <= 0) shutWindow(sim, d);
    return;
  }
  // One dark while the other is lit: the other lights it again.
  for (const e of d.projectors) {
    if (e.lit) continue;
    e.relight -= dt;
    if (e.relight <= 0) light(sim, d, e);
  }
}

// --- Shots ----------------------------------------------------------------------
// One shot from (s, x, y) at q (the mech, or the rival), led for its movement
// or not. at: what it was aimed at.
function shoot(sim, from, q, speed, led, at) {
  const k = led ? 1 : 0;
  let t = dist(q, from) / speed;
  t = Math.hypot(q.s + q.vs * t * k - from.s, q.x + q.vx * t * k - from.x, q.y + q.vy * t * k - from.y) / speed;
  const ds = q.s + q.vs * t * k - from.s, dx = q.x + q.vx * t * k - from.x, dy = q.y + q.vy * t * k - from.y, l = Math.hypot(ds, dx, dy) || 1;
  sim.eShots.push({ s: from.s, x: from.x, y: from.y, ps: from.s, px: from.x, py: from.y, vs: ds / l * speed, vx: dx / l * speed, vy: dy / l * speed, life: 4, ...(at === 'rival' ? { at } : {}) });
  return { ds: ds / l, dx: dx / l, dy: dy / l };
}

// While the rival is lined up for its rush, every gun is on it.
const onRival = (d) => d.ace.act === 'line' || d.ace.act === 'blink' || d.ace.act === 'rush';
// The rival's middle, moving as it does, for what aims at it.
const RIVAL = { s: 0, x: 0, y: 0, vs: 0, vx: 0, vy: 0 };
const rivalAt = (d) => Object.assign(RIVAL, { s: d.ace.s, x: d.ace.x, y: d.ace.y, vs: d.ace.vs, vx: d.ace.vx, vy: d.ace.vy });

// --- Its defences -----------------------------------------------------------------
function rest(sim, d) {
  d.state = 'rest';
  d.firing = false;
  d.stateT = between(d, CFG.DOOR_REST) * sim.pace * Math.pow(1 - CFG.DOOR_QUICKER, d.windows);
}

function start(sim, d) {
  const n = CFG.DOOR_ATTACKS.length;
  for (let i = 0; i < n; i++) {
    const attack = CFG.DOOR_ATTACKS[(d.next + i) % n];
    if (attack === 'fighters' && d.fighters.length) continue;
    d.next = (d.next + i + 1) % n;
    d.state = attack;
    if (attack === 'volley') {
      d.from = d.batteries[d.battery];
      d.battery = (d.battery + 1) % 2;
      d.stateT = CFG.DOOR_VOLLEY_AIM;
      d.firing = false;
      d.shots = Math.round(CFG.DOOR_VOLLEY + CFG.DOOR_VOLLEY_MORE * over(sim));
      d.led = false;
      d.aim = d.volleys++ % 2 ? 'rival' : 'mech';
      sim.events.push({ type: 'batteryaim', s: d.from.s, x: d.from.x, y: d.from.y, at: d.aim });
    } else if (attack === 'bar') {
      // At the mech's height, or upright at its side, by turns.
      const p = sim.player, upright = d.barN++ % 2 === 1;
      d.bar = { upright, at: upright ? p.x : p.y, t: 0, k: 0, firing: false, hit: false };
      d.stateT = CFG.DOOR_BAR_COUNT + CFG.DOOR_BAR_ON;
      sim.events.push({ type: 'baraim', upright, at: d.bar.at });
    } else {
      launch(sim, d);
      rest(sim, d);
    }
    return;
  }
  rest(sim, d);
}

function volley(sim, d, dt) {
  const b = d.from;
  if (!d.firing) { b.warm = clamp(1 - d.stateT / CFG.DOOR_VOLLEY_AIM, 0, 1); if (d.stateT <= 0) { d.firing = true; d.shotT = 0; } return; }
  d.shotT -= dt;
  while (d.shotT <= 0 && d.shots > 0) {
    const rival = d.aim === 'rival' || onRival(d), q = rival ? rivalAt(d) : sim.player;
    const way = shoot(sim, b, q, CFG.DOOR_SHOT_SPEED, d.led, rival ? 'rival' : 'mech');
    b.yaw = Math.atan2(way.dx, -way.ds); b.pitch = Math.asin(clamp(way.dy, -1, 1));
    d.led = !d.led;
    d.shots--;
    d.shotT += CFG.DOOR_VOLLEY_EVERY;
    sim.events.push({ type: 'efire', s: b.s, x: b.x, y: b.y, battery: true });
  }
  if (d.shots <= 0) { b.warm = 0; rest(sim, d); }
}

// Is q in the bar's fire, r of it about its middle?
export const inBar = (bar, q, r = 0) => Math.abs((bar.upright ? q.x : q.y) - bar.at) < CFG.DOOR_BAR_HALF + r;

function stepBar(sim, d, dt) {
  const z = d.bar, p = sim.player;
  if (!z) return;
  z.t += dt;
  z.k = clamp(z.t / CFG.DOOR_BAR_COUNT, 0, 1);
  if (!z.firing && z.t >= CFG.DOOR_BAR_COUNT) { z.firing = true; sim.events.push({ type: 'barfire', upright: z.upright, at: z.at }); }
  if (z.firing && !z.hit && sim.state === 'play' && p.inv <= 0 && inBar(z, p, CFG.PLAYER_HIT)) { z.hit = true; hurt(sim, CFG.DOOR_BAR_DAMAGE, 'bar'); }
  if (z.t >= CFG.DOOR_BAR_COUNT + CFG.DOOR_BAR_ON) { d.bar = null; if (d.state === 'bar') rest(sim, d); }
}

// --- The fighters -------------------------------------------------------------------
function launch(sim, d) {
  const n = CFG.DOOR_FIGHTERS;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? -1 : 1, s = d.at - 3, x = side * (CFG.DOOR_W / 2 + 12), y = (i - 1) * 5;
    const e = {
      id: sim.nextId++, type: 'flyer', of: 'door', fighter: i, hp: CFG.FLYER_HP, radius: CFG.FLYER_RADIUS, salvage: CFG.SALVAGE.flyer,
      s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, t: 0, ph: draw01(d) * 6.28,
      fireCd: CFG.DOOR_FIGHTER_FIRE[0] + i * 0.5, led: i % 2 === 1, back: false,
    };
    d.fighters.push(e);
    sim.enemies.push(e);
  }
  sim.events.push({ type: 'fighters', n, s: d.at - 3, x: 0, y: 0 });
}
const draw01 = (d) => between(d, [0, 1]);

function stepFighters(sim, d, dt) {
  const p = sim.player, q = d.room;
  d.fighters = d.fighters.filter((e) => sim.enemies.includes(e));
  for (const e of d.fighters) {
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    const [near, far] = CFG.DOOR_FIGHTER_NEAR;
    let ws, wx, wy, rate = 2;
    if (e.t > CFG.DOOR_FIGHTER_LIFE || d.broken) {
      // Back into their bays.
      e.back = true;
      ws = d.at - 2; wx = Math.sign(e.x || 1) * (CFG.DOOR_W / 2 + 12); wy = 0; rate = 1.4;
    } else {
      ws = Math.min(p.s + near + (far - near) * (e.fighter / Math.max(1, CFG.DOOR_FIGHTERS - 1)), d.at - 8);
      wx = clamp(p.x * 0.5 + (e.fighter - 1) * 14 + Math.sin(e.t * 1.1 + e.ph) * 8, q.x0 + 2, q.x1 - 2);
      wy = clamp(p.y * 0.5 + Math.cos(e.t * 1.4 + e.ph) * 5 + (e.fighter - 1) * 3, q.y0 + 2, q.y1 - 2);
    }
    const k = ease(rate, dt);
    e.s += (ws - e.s) * k; e.x += (wx - e.x) * k; e.y += (wy - e.y) * k;
    e.vs = (e.s - e.ps) / dt; e.vx = (e.x - e.px) / dt; e.vy = (e.y - e.py) / dt;
    if (e.back) {
      if (Math.abs(e.s - ws) < 3 && Math.abs(e.x - wx) < 3) { sim.enemies.splice(sim.enemies.indexOf(e), 1); sim.events.push({ type: 'fighterback', s: e.s, x: e.x, y: e.y }); }
      continue;
    }
    e.fireCd -= dt;
    if (e.fireCd <= 0 && e.t > 1.2 && sim.state === 'play') {
      const rival = onRival(d);
      shoot(sim, e, rival ? rivalAt(d) : p, CFG.DOOR_FIGHTER_SHOT, e.led, rival ? 'rival' : 'mech');
      e.led = !e.led;
      e.fireCd = between(d, CFG.DOOR_FIGHTER_FIRE) * sim.pace;
      sim.events.push({ type: 'efire', s: e.s, x: e.x, y: e.y });
    }
  }
  d.fighters = d.fighters.filter((e) => sim.enemies.includes(e));
}

// What is aimed at the rival does it no harm: it is turned aside on its armour.
function shield(sim, d) {
  const a = d.ace;
  for (let i = sim.eShots.length - 1; i >= 0; i--) {
    const sh = sim.eShots[i];
    if (sh.at !== 'rival' || Math.hypot(sh.s - a.s, sh.x - a.x, sh.y - a.y) > CFG.RIVAL_RADIUS + 1) continue;
    sim.eShots.splice(i, 1);
    sim.events.push({ type: 'deflect', s: sh.s, x: sh.x, y: sh.y, rival: true });
  }
}

// --- The rival ------------------------------------------------------------------------
// Where it waits: back from the wall on the side away from the mech, until the
// mech comes well over to its side.
function station(sim, d, out) {
  const p = sim.player, [back, side, up] = CFG.DOOR_STATION;
  if (d.ace.act === 'station' && p.x * d.side > 8) d.side = -d.side;
  out.s = d.at - back; out.x = d.side * side; out.y = up;
  return out;
}
const AT = { s: 0, x: 0, y: 0 };

function face(a, ds, dx, dt) {
  const want = Math.atan2(dx, ds);
  a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * ease(6, dt);
  a.face.s = Math.cos(a.yaw); a.face.x = Math.sin(a.yaw);
}

// The line from it to where it will go: sim.beam, as its rush on the mech's was.
function line(sim, a, to, state) {
  const ds = to.s - a.s, dx = to.x - a.x, dy = to.y - a.y, l = Math.hypot(ds, dx, dy) || 1;
  sim.beam = { s: a.s, x: a.x, y: a.y, ds: ds / l, dx: dx / l, dy: dy / l, len: l, state, rush: true, path: true, door: true };
  return l;
}

function stepAce(sim, d, dt) {
  const a = d.ace, p = sim.player;
  a.ps = a.s; a.px = a.x; a.py = a.y;
  a.flash = Math.max(0, a.flash - dt);
  a.aiT -= dt;
  if (d.broken) { stepCover(sim, d, dt); return; }
  station(sim, d, AT);
  // Its rhythm: from one line-up to the next, whatever it is doing.
  d.rushT -= dt;
  let rate = 2.5, to = AT;
  if (a.act === 'station') {
    a.ai = 'roam'; a.attack = null; a.charge = 0; a.rushing = false;
    face(a, 1, 0, dt);
    if (d.rushT <= 0 && d.window <= 0) {
      // Lined up on the projector the mech is not locked on.
      const t = sim.target, mine = t && t.type === 'projector' ? d.projectors.find((e) => e !== t)
        : d.projectors.reduce((x, y) => (Math.abs(y.x - p.x) > Math.abs(x.x - p.x) ? y : x));
      d.mine = mine;
      d.side = mine.side;
      a.act = 'line'; a.aiT = CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK;
      d.rushT = CFG.DOOR_RUSH_EVERY;
      sim.events.push({ type: 'lineup', part: mine.part, s: a.s, x: a.x, y: a.y, time: a.aiT });
    }
  }
  if (a.act === 'line' || a.act === 'blink') {
    const e = d.mine, T = CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK;
    a.ai = 'windup'; a.attack = 'rush'; a.charge = clamp(1 - a.aiT / T, 0, 1);
    station(sim, d, AT);
    rate = a.act === 'line' ? 3 : 0;
    face(a, e.s - a.s, e.x - a.x, dt);
    if (a.act === 'line' && a.aiT <= CFG.DOOR_RUSH_LOCK) { a.act = 'blink'; sim.events.push({ type: 'beamlock', door: true }); }
    line(sim, a, e, a.act === 'blink' ? 'lock' : 'aim');
    if (a.aiT <= 0) { a.act = 'rush'; a.rushing = true; a.ai = 'attack'; sim.events.push({ type: 'rush', s: a.s, x: a.x, y: a.y, door: true }); }
  }
  if (a.act === 'rush') {
    // Down its line, and through the projector with the great blade.
    const e = d.mine, ds = e.s - a.s, dx = e.x - a.x, dy = e.y - a.y, l = Math.hypot(ds, dx, dy), go = Math.min(l, CFG.DOOR_RUSH_SPEED * dt);
    a.s += ds / l * go; a.x += dx / l * go; a.y += dy / l * go;
    rate = 0;
    if (sim.beam) { sim.beam.s = a.s; sim.beam.x = a.x; sim.beam.y = a.y; sim.beam.len = Math.max(0, l - go); }
    if (l - go < CFG.DOOR_PROJECTOR_RADIUS + 0.5) {
      sim.beam = null;
      a.rushing = false; a.act = 'back'; a.aiT = 1.2; a.ai = 'open';
      if (e.lit) { e.hp = 0; douse(sim, d, e); }
      sim.events.push({ type: 'cleave', part: e.part, s: e.s, x: e.x, y: e.y, lit: e.lit });
    }
  }
  if (a.act === 'back') {
    a.ai = a.aiT > 0.6 ? 'open' : 'roam';
    rate = 2;
    if (a.aiT <= 0) a.act = 'station';
  }
  // Its lance on the shutter, while the barrier is down.
  if (d.window > 0 && (a.act === 'station' || a.act === 'back')) {
    face(a, d.shutter.s - a.s, d.shutter.x - a.x, dt);
    d.lanceT -= dt;
    if (d.lanceT <= 0) {
      d.lanceT = CFG.DOOR_LANCE_EVERY;
      const e = d.shutter;
      if (!e.proof && e.hp > 0) { e.hp -= CFG.DOOR_LANCE; e.flash = 0.06; }
      a.charge = 1;
      sim.events.push({ type: 'lance', s: a.s, x: a.x, y: a.y, to: e.s, tx: e.x, ty: e.y, door: true });
    }
  } else d.lanceT = 0;
  if (rate > 0) {
    const k = ease(rate, dt);
    a.s += (to.s - a.s) * k; a.x += (to.x - a.x) * k; a.y += (to.y - a.y) * k;
  }
  moved(a, p, dt);
}

function moved(a, p, dt) {
  a.vs = (a.s - a.ps) / dt; a.vx = (a.x - a.px) / dt; a.vy = (a.y - a.py) / dt;
  a.speed = Math.hypot(a.vs, a.vx, a.vy);
  a.rel = a.s - p.s;
}

// --- The lens, and the shadow behind the rival -----------------------------------------
// Where the lens is: the middle of the wall, behind where the shutter was.
const lensOf = (d) => ({ s: d.at + 2, x: 0, y: 0 });

// Where the rival stops: on the line from the lens to the mech, DOOR_COVER in
// front of the mech.
function coverAt(sim, d, out) {
  const p = sim.player, L = lensOf(d), ds = p.s - L.s, dx = p.x - L.x, dy = p.y - L.y, l = Math.hypot(ds, dx, dy) || 1;
  const k = Math.max(0, l - CFG.DOOR_COVER) / l;
  out.s = L.s + ds * k; out.x = L.x + dx * k; out.y = L.y + dy * k;
  return out;
}

// Is q (the mech's middle, unless it says) in the rival's shadow: behind it
// from the lens, and within the cone its ward throws, DOOR_WARD from its middle
// at its back and widening? Only while it is there to throw one. The rules,
// the HUD's box and the drawing all ask this.
export function shaded(sim, d = sim.boss, q = sim.player) {
  if (!d || d.kind !== 'door' || !d.lens || !d.ace) return false;
  const a = d.ace;
  if (a.act !== 'ward' && a.act !== 'pinned') return false;
  const L = lensOf(d), ws = a.s - L.s, wx = a.x - L.x, wy = a.y - L.y, wl = Math.hypot(ws, wx, wy);
  if (wl < 1e-6) return false;
  const us = ws / wl, ux = wx / wl, uy = wy / wl;
  const qs = q.s - L.s, qx = q.x - L.x, qy = q.y - L.y, t = qs * us + qx * ux + qy * uy;
  if (t <= wl) return false;
  const off = Math.hypot(qs - us * t, qx - ux * t, qy - uy * t);
  return off < CFG.DOOR_WARD * t / wl;
}

// The four fins, out in front of it towards the lens, square to that line.
function wardAt(d, f, out) {
  const a = d.ace, L = lensOf(d), ds = L.s - a.s, dx = L.x - a.x, dy = L.y - a.y, l = Math.hypot(ds, dx, dy) || 1;
  const us = ds / l, ux = dx / l, uy = dy / l;
  // Two ways square to it: one across (flat), and one up.
  let as = -ux, ax = us;
  const al = Math.hypot(as, ax) || 1; as /= al; ax /= al;
  const bs = -uy * ax, bx = uy * as, by = us * ax - ux * as;
  const turn = f.i * Math.PI / 2 + Math.PI / 4, r = CFG.DOOR_WARD * 0.8, c = Math.cos(turn) * r, n = Math.sin(turn) * r;
  out.s = a.s + us * 3 + as * c + bs * n; out.x = a.x + ux * 3 + ax * c + bx * n; out.y = a.y + uy * 3 + by * n;
  out.to = L;
  return out;
}

function stepFins(sim, d, dt) {
  const a = d.ace;
  for (const f of d.fins) {
    f.ps = f.s; f.px = f.x; f.py = f.y;
    if (f.state === 'home') {
      f.s = a.s - a.face.s * 0.6; f.x = a.x - a.face.x * 0.6; f.y = a.y + 1.2; f.docked = true;
    } else if (f.state === 'shield') {
      wardAt(d, f, AT);
      const k = ease(9, dt);
      f.s += (AT.s - f.s) * k; f.x += (AT.x - f.x) * k; f.y += (AT.y - f.y) * k;
      f.to = AT.to;
    } else if (f.state === 'fail') {
      // Burnt out: it falls away, back past the mech and down.
      f.t += dt;
      f.s -= 30 * dt; f.y -= (8 + 30 * f.t) * dt; f.x += Math.sign(f.x - a.x || 1) * 6 * dt;
      if (f.t > 3) f.state = 'gone';
    }
    f.vs = (f.s - f.ps) / dt; f.vx = (f.x - f.px) / dt; f.vy = (f.y - f.py) / dt;
  }
}

// The shutter is gone: what was the door's stops, and the lens is there.
function breakDoor(sim, d) {
  const p = sim.player, a = d.ace;
  d.broken = true;
  d.state = 'lens';
  d.bar = null;
  d.window = 0;
  for (const e of d.projectors) { e.lit = false; e.proof = true; const i = sim.enemies.indexOf(e); if (i >= 0) sim.enemies.splice(i, 1); }
  sim.target = null;
  p.locks = [];
  sim.beam = null;
  const L = lensOf(d);
  d.lens = { state: 'gather', t: CFG.DOOR_GATHER, time: CFG.DOOR_GATHER, k: 0, s: L.s, x: L.x, y: L.y, ds: -1, dx: 0, dy: 0, len: 0, hit: false };
  Object.assign(a, { act: 'cover', aiT: 0.3, rushing: false, ai: 'roam', attack: null, charge: 0 });
  sim.events.push({ type: 'doorfalls', s: d.at, x: 0, y: 0 });
  sim.events.push({ type: 'gather', time: CFG.DOOR_GATHER, s: L.s, x: L.x, y: L.y, door: true });
}

function stepCover(sim, d, dt) {
  const a = d.ace, p = sim.player;
  coverAt(sim, d, AT);
  if (a.act === 'cover') {
    // A moment, and then its line: not on the mech, for the last time.
    if (a.aiT <= 0) { a.act = 'coverline'; a.aiT = CFG.DOOR_COVER_AIM + CFG.DOOR_RUSH_LOCK; sim.events.push({ type: 'lineup', cover: true, s: a.s, x: a.x, y: a.y, time: a.aiT }); }
  } else if (a.act === 'coverline') {
    const T = CFG.DOOR_COVER_AIM + CFG.DOOR_RUSH_LOCK;
    a.ai = 'windup'; a.attack = 'rush'; a.charge = clamp(1 - a.aiT / T, 0, 1);
    face(a, AT.s - a.s, AT.x - a.x, dt);
    const locked = a.aiT <= CFG.DOOR_RUSH_LOCK;
    if (locked && sim.beam && sim.beam.state === 'aim') sim.events.push({ type: 'beamlock', door: true });
    line(sim, a, AT, locked ? 'lock' : 'aim');
    if (a.aiT <= 0) { a.act = 'across'; a.rushing = true; a.ai = 'attack'; sim.events.push({ type: 'rush', s: a.s, x: a.x, y: a.y, door: true, cover: true }); }
  } else if (a.act === 'across') {
    const ds = AT.s - a.s, dx = AT.x - a.x, dy = AT.y - a.y, l = Math.hypot(ds, dx, dy), go = Math.min(l, CFG.DOOR_RUSH_SPEED * dt);
    if (l > 1e-6) { a.s += ds / l * go; a.x += dx / l * go; a.y += dy / l * go; }
    if (sim.beam) { sim.beam.s = a.s; sim.beam.x = a.x; sim.beam.y = a.y; sim.beam.len = Math.max(0, l - go); }
    if (l - go < 0.5) {
      // There: it turns to the lens, and its fins go out in front of it.
      sim.beam = null;
      a.act = 'ward'; a.rushing = false; a.ai = 'roam'; a.charge = 0;
      for (const f of d.fins) { f.state = 'shield'; f.docked = false; f.t = 0; }
      sim.events.push({ type: 'finsout', n: 4, s: a.s, x: a.x, y: a.y, ward: true });
    }
  } else if (a.act === 'ward') {
    // Between the two, until the lens fires.
    const k = ease(7, dt);
    a.s += (AT.s - a.s) * k; a.x += (AT.x - a.x) * k; a.y += (AT.y - a.y) * k;
    const L = lensOf(d);
    face(a, L.s - a.s, L.x - a.x, dt);
  } else if (a.act === 'pinned') {
    const L = lensOf(d);
    face(a, L.s - a.s, L.x - a.x, dt);
    // The beam on it: it shakes, and holds.
    a.flash = Math.max(a.flash, 0.02);
  } else if (a.act === 'lost') {
    // Thrown back past the mech and down, dark, towards the planet.
    a.vs -= 20 * dt; a.vy -= 14 * dt;
    a.s += a.vs * dt; a.x += a.vx * dt; a.y += a.vy * dt;
    a.yaw += 2.5 * dt;
    a.face.s = Math.cos(a.yaw); a.face.x = Math.sin(a.yaw);
    a.rel = a.s - p.s;
    stepFins(sim, d, dt);
    return;
  }
  stepFins(sim, d, dt);
  moved(a, p, dt);
}

function stepLens(sim, d, dt) {
  const z = d.lens, p = sim.player, a = d.ace;
  if (!z) return;
  // The band of light from it runs to the mech, and follows it.
  const ds = p.s - z.s, dx = p.x - z.x, dy = p.y - z.y, l = Math.hypot(ds, dx, dy) || 1;
  z.ds = ds / l; z.dx = dx / l; z.dy = dy / l; z.len = l;
  z.t -= dt;
  if (z.state === 'gather') {
    z.k = clamp(1 - z.t / z.time, 0, 1);
    if (z.t > 0) return;
    z.state = 'fire'; z.t = CFG.DOOR_BEAM_TIME; z.fails = 0;
    if (a.act === 'ward') a.act = 'pinned';
    sim.events.push({ type: 'greatlaser', s: z.s, x: z.x, y: z.y, door: true });
    return;
  }
  if (z.state === 'fire') {
    // What it can see loses three hull, once.
    if (!shaded(sim, d) && !z.hit && sim.state === 'play') { z.hit = true; hurt(sim, CFG.DOOR_BEAM_DAMAGE, 'lens', true); }
    // The fins fail one at a time; with the last the rival takes the rest itself.
    const gone = Math.floor((1 - z.t / CFG.DOOR_BEAM_TIME) * 5);
    while (z.fails < Math.min(4, gone)) {
      const f = d.fins[z.fails++];
      if (f.state === 'shield') { f.state = 'fail'; f.t = 0; }
      sim.events.push({ type: 'finfail', s: f.s, x: f.x, y: f.y, left: 4 - z.fails });
    }
    if (z.t > 0) return;
    z.state = 'spent';
    d.thrownT = CFG.DOOR_THROWN;
    a.act = 'lost'; a.dark = true; a.ai = 'gone'; a.aiT = 1; a.rushing = false; a.charge = 0;
    a.vs = -70; a.vx = (a.x - p.x) * 0.5 + (a.x >= p.x ? 6 : -6); a.vy = -6;
    for (const f of d.fins) if (f.state === 'shield') { f.state = 'fail'; f.t = 0; }
    sim.events.push({ type: 'lensspent', s: z.s, x: z.x, y: z.y });
    sim.events.push({ type: 'rivallost', s: a.s, x: a.x, y: a.y });
  }
}

// --- The fight ---------------------------------------------------------------------------
function step(sim, d, dt) {
  d.t += dt;
  for (const e of d.parts) { e.ps = e.s; e.px = e.x; e.py = e.y; e.flash = Math.max(0, e.flash - dt); }
  if (!d.broken && !sim.enemies.includes(d.shutter)) breakDoor(sim, d);
  stepAce(sim, d, dt);
  stepFighters(sim, d, dt);
  shield(sim, d);
  if (d.broken) {
    stepLens(sim, d, dt);
    if (d.lens.state === 'spent') { d.thrownT -= dt; if (d.thrownT <= 0) d.hp = 0; }
    return;
  }
  stepBarrier(sim, d, dt);
  // The batteries turn after the mech, but for one firing.
  for (const b of d.batteries) if (!(d.state === 'volley' && d.from === b && d.firing)) {
    const q = onRival(d) ? d.ace : sim.player, ds = q.s - b.s, dx = q.x - b.x, dy = q.y - b.y;
    b.yaw += clamp(Math.atan2(dx, -ds) - b.yaw, -3 * dt, 3 * dt);
    b.pitch += clamp(Math.atan2(dy, Math.hypot(ds, dx)) - b.pitch, -3 * dt, 3 * dt);
  }
  stepBar(sim, d, dt);
  d.stateT -= dt;
  if (d.state === 'intro' || d.state === 'rest') { if (d.stateT <= 0) start(sim, d); }
  else if (d.state === 'volley') volley(sim, d, dt);
}

// Won: the lens is spent and the rival gone, and the mech flies in past it. It
// was paid for as the shutter went; it leaves a repair and a power pickup ahead.
function won(sim, d) {
  const p = sim.player;
  if (sim.escort === d.ace) sim.escort.gone = true;
  for (const e of d.fighters) { const i = sim.enemies.indexOf(e); if (i >= 0) sim.enemies.splice(i, 1); }
  dropPickup(sim, 'repair', p.s + 40, 0, 0, CFG.BASE_SPEED * p.mult * CFG.PICKUP_DRIFT);
  dropPickup(sim, 'power', p.s + 70, 0, 0, CFG.BASE_SPEED * p.mult * CFG.PICKUP_DRIFT);
  sim.events.push({ type: 'doorwon', s: d.at, x: 0, y: 0 });
}

export const door = { spawn, step, won, relock, lockable };

// What the HUD's box says of the door, most pressing first, or null:
// { what: 'lens' (gathering or burning: safe in the rival's shadow) |
// 'bar' (its line across the box: safe out of it) | 'rush' (the rival lined
// up on its projector: the mech's has to go with it) | 'window' (the barrier
// is down: the door) | 'volley' (a battery turning) | 'two' (the door takes
// two), t: seconds until it comes, safe }.
export function doorWarning(sim) {
  const d = sim.boss, p = sim.player;
  if (!d || d.kind !== 'door') return null;
  if (d.lens && d.lens.state !== 'spent') return { what: 'lens', t: d.lens.state === 'gather' ? Math.max(0, d.lens.t) : 0, safe: shaded(sim, d), fire: d.lens.state === 'fire' };
  if (d.bar) return { what: 'bar', t: Math.max(0, CFG.DOOR_BAR_COUNT - d.bar.t), safe: !inBar(d.bar, p, CFG.PLAYER_HIT + 0.5), upright: d.bar.upright };
  const a = d.ace;
  if (a.act === 'line' || a.act === 'blink') return { what: 'rush', t: Math.max(0, a.aiT), safe: true };
  if (d.window > 0) return { what: 'window', t: Math.max(0, d.window), safe: true };
  if (d.state === 'volley' && !d.firing && d.aim === 'mech') return { what: 'volley', t: Math.max(0, d.stateT), safe: false };
  if (d.windows === 0 && d.t < CFG.DOOR_FIRST + 1) return { what: 'two', t: 0, safe: true };
  return null;
}
