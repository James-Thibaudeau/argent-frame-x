// fallen.js — stage 3's walker once it is down (walker.js has it until then,
// and still steps it, places its legs and runs its attacks). No three.js.
//
// The fall splits the armour over its back and its core shows there (`w.core`,
// an enemy like the legs). The lock goes to that, and only that ends the fight.
// The hull lies on the paving and is ground: the mech can stand on its back.
//
//   turning:  it drags itself round by the legs it has left, to bring its guns
//             to bear, and stops for whatever it has to be steady for. The mech
//             is carried round with it if it is standing on its back.
//   arms:     the two legs left are arms now. Each is still an enemy, and one
//             destroyed is one attack fewer. `e.mode` is what an arm is at:
//             'rest' with its foot planted | 'drag' being put down again further
//             round | 'reach' following the mark of a slam | 'drop' | 'stuck' in
//             the paving after it | 'over' being laid across the back | 'flail'
//             | 'back' on its way home | 'limp' when it is all over.
//   slam:     a foot hangs over a marked circle that follows the mech, stops,
//             and comes down on it, with a ring as any footfall has.
//   flail:    for a mech on its back: a leg is laid flat beside the deck and
//             swept across it. What it catches is hit and thrown off. Jump it,
//             or be off the deck. The core draws down out of its way.
//   volley, sweep, pulse: as before, but quicker (walker.js). Its batteries
//             only bear to their own sides and upwards, and the sweep, from its
//             eye, only ahead; so what comes next depends on where the mech is.
//
// `w.mark` is the one thing an arm has marked: { kind: 'slam', s, x, locked }
// or { kind: 'flail', from, to, way, at, time, locked }, whose angles are about
// the leg's hip, from lengthwise along the back (0) round to straight across it
// (a quarter turn), and how far round the leg is now (`at`); `time` is how long
// it takes over it.
//
// An arm's foot is moved in those terms: `pose` is { a: the angle, out: how far
// from the hip, y: how high over the paving the sole is }.

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { draw } from './arena.js';
import { inFootprint, meetsHull } from './body.js';
import { onHull, safe, sideOf, splayed } from './walker.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const TAU = 2 * Math.PI;
const wrap = (a) => a - TAU * Math.round(a / TAU);
const HIT = CFG.PLAYER_HIT, STAND = CFG.ARENA_STAND;
const OUTWARD = -0.75 * Math.PI;          // where a leg rests, on that scale: straight out from its corner

const arms = (w) => w.legs.filter((e) => !e.gone && e.hp > 0);
const free = (e) => e.mode === 'rest' || e.mode === 'drag';
const deckOf = (h) => h.y + h.half[2];

// Where something is from the middle of the hull, forward and to its right.
const IN = { f: 0, r: 0 };
function inHull(h, q, out = IN) {
  out.f = (q.s - h.s) * h.hs + (q.x - h.x) * h.hx; out.r = (q.x - h.x) * h.hs - (q.s - h.s) * h.hx;
  return out;
}
// ...and from an arm's hip, as an angle and a distance.
function fromHip(h, e, q, out = {}) {
  const { f, r } = inHull(h, q), df = (f - e.end * CFG.WALKER_HIP[0]) * -e.end, dr = (r - e.side * CFG.WALKER_HIP[1]) * -e.side;
  out.a = Math.atan2(dr, df); out.out = Math.hypot(df, dr);
  return out;
}
// The other way about: a pose as a place in the plaza.
function toPlace(h, e, pose, floor, out) {
  onHull(h, [e.end * (CFG.WALKER_HIP[0] - Math.cos(pose.a) * pose.out), e.side * (CFG.WALKER_HIP[1] - Math.sin(pose.a) * pose.out), 0], out);
  out.y = floor + pose.y;
  return out;
}
const toPose = (h, e, q, floor) => { const o = fromHip(h, e, q); o.y = q.y - floor; return o; };

// Is the mech on its back, or only just off it?
export function onBack(w, p, over = 0) {
  return inFootprint(w.hull, p, 2) && p.y > w.hull.y && p.y - STAND - deckOf(w.hull) < CFG.WALKER_FLAIL_HIGH + over;
}

// --- Down it comes ------------------------------------------------------------------

// The core shows, the legs left can be hit again, and the lock goes to the core.
export function land(sim, w) {
  const hp = Math.round(CFG.WALKER_CORE_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat)), at = { s: 0, x: 0, y: 0 };
  const c = w.core = {
    id: sim.nextId++, type: 'core', name: 'Core', hp, maxHp: hp, radius: CFG.WALKER_CORE_SIZE, score: CFG.WALKER_CORE_SCORE, salvage: CFG.SALVAGE.core,
    s: 0, x: 0, y: 0, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
    limbs: [{ a: at, b: at, r: CFG.WALKER_CORE_SIZE }], range: CFG.WALKER_RANGE,
    open: 0,                  // 0..1, how far the armour has split over it
    duck: 0,                  // 0..1, how far it has drawn down into the hull
  };
  for (const e of arms(w)) Object.assign(e, { at: { ...e.foot }, bend: 0, mode: 'rest', modeT: 0, modeD: 1, start: null, pose: null, to: { ...e.foot } });
  w.parts = [c, ...arms(w)];
  rests(w, 0);
  c.ps = c.s; c.px = c.x; c.py = c.y;
  sim.enemies.push(...w.parts);
  sim.target = c;
  sim.events.push({ type: 'coreopen', s: c.s, x: c.x, y: c.y });
}

// Where the core is, on the hull as it lies.
export function rests(w, dt) {
  const c = w.core, [f, r, u] = CFG.WALKER_CORE;
  c.ps = c.s; c.px = c.x; c.py = c.y;
  onHull(w.hull, [f, r, u - CFG.WALKER_CORE_DUCK * Math.max(smooth(c.duck), 1 - smooth(c.open))], c);
  Object.assign(c.limbs[0].a, { s: c.s, x: c.x, y: c.y });
  if (dt > 0) { c.vs = (c.s - c.ps) / dt; c.vx = (c.x - c.px) / dt; c.vy = (c.y - c.py) / dt; }
}

// --- Turning, and the arms -------------------------------------------------------------

// Once a step, before anything is placed. still: it is holding steady.
export function moveDown(sim, w, dt, still) {
  const c = w.core, p = sim.player, h = w.hull;
  c.flash = Math.max(0, c.flash - dt);
  c.open = Math.min(1, c.open + dt / CFG.WALKER_CORE_OPEN);
  const low = arms(w).some((e) => e.mode === 'flail' || (e.mode === 'over' && e.modeT < 0.35));
  c.duck = clamp(c.duck + (low ? 5 : -2.5) * dt, 0, 1);

  // It turns so as to have the mech a little off its bow, where its eye and a
  // battery both bear: from behind, the way it is already turning.
  let want = 0;
  if (!still && w.aiT <= 0 && !onBack(w, p, 8)) {
    const { f, r } = inHull(h, p), off = Math.atan2(r, f), side = Math.abs(off) > 2.6 && Math.abs(w.spin) > 0.02 ? Math.sign(w.spin) : Math.sign(off) || 1;
    const by = side * ((off * side + TAU) % TAU - 0.9);
    if (Math.abs(by) > 0.12) want = Math.sign(by) * CFG.WALKER_DRAG[Math.min(arms(w).length, CFG.WALKER_DRAG.length - 1)];
  }
  w.spin += clamp(want - w.spin, -1.2 * dt, 1.2 * dt);
  w.turned += w.spin * dt;
  h.hs = -Math.sin(w.round + w.turned); h.hx = Math.cos(w.round + w.turned);
  for (const e of arms(w)) moveArm(sim, w, e, dt);
}

// Where an arm's foot should be standing, if the hull were turned that much further.
function homeOf(sim, w, e, more = 0) {
  const h = w.hull, floor = sim.stage.arena.floorY, c = Math.cos(more), n = Math.sin(more);
  const on = { ...h, hs: h.hs * c - h.hx * n, hx: h.hx * c + h.hs * n };
  const hip = onHull(on, [e.end * CFG.WALKER_HIP[0], e.side * CFG.WALKER_HIP[1], 0]), to = toPlace(on, e, { a: OUTWARD, out: 10, y: 0 }, floor, { s: 0, x: 0, y: 0 });
  const ds = to.s - hip.s, dx = to.x - hip.x, out = splayed(sim, hip, ds, dx) / 10;
  to.s = hip.s + ds * out; to.x = hip.x + dx * out;
  return to;
}

function go(w, e, mode, secs, floor) {
  e.mode = mode; e.modeT = e.modeD = secs;
  e.start = toPose(w.hull, e, e.at, floor); e.bend0 = e.bend;
}

// One step of whatever it is at.
function moveArm(sim, w, e, dt) {
  const h = w.hull, floor = sim.stage.arena.floorY, m = w.mark;
  e.modeT -= dt;
  const k = clamp(1 - e.modeT / e.modeD, 0, 1);
  if (e.mode === 'rest') {
    const home = homeOf(sim, w, e);
    if (Math.hypot(home.s - e.at.s, home.x - e.at.x) < CFG.WALKER_DRAG_STEP) return;
    // Put down as far ahead as it is now behind.
    e.mode = 'drag'; e.modeT = e.modeD = 0.5;
    e.start = { ...e.at }; e.to = homeOf(sim, w, e, w.spin * 0.9);
  } else if (e.mode === 'drag') {
    const q = smooth(k);
    e.at.s = mix(e.start.s, e.to.s, q); e.at.x = mix(e.start.x, e.to.x, q); e.at.y = mix(e.start.y, floor, q) + 4 * Math.sin(Math.PI * k);
    if (k < 1) return;
    e.mode = 'rest'; e.at.y = floor;
    sim.events.push({ type: 'drag', s: e.at.s, x: e.at.x, y: floor });
  } else if (e.mode === 'reach') {
    // Up and over the mark, as that moves; there by the time it stops.
    const to = toPose(h, e, { s: m.s, x: m.x, y: floor + CFG.WALKER_SLAM_UP }, floor), q = smooth(Math.min(1, (e.modeD - e.modeT) / (e.modeD - CFG.WALKER_SLAM_LOCK)));
    pose(w, e, e.start, to, q, 4, floor);
  } else if (e.mode === 'drop') {
    e.at.s = m.s; e.at.x = m.x; e.at.y = floor + CFG.WALKER_SLAM_UP * (1 - k * k);
  } else if (e.mode === 'stuck') {
    e.at.y = floor;
    if (k >= 1) go(w, e, 'back', 0.9, floor);
  } else if (e.mode === 'over') {
    // Raised, swung round, held beside the deck, and lowered at the last.
    const flat = flailHeight(w, floor), q = smooth(Math.min(1, k * 1.45)), a = e.start.a, turn = m.way * ((m.way * (m.from - a) % TAU + TAU) % TAU);
    const drop = smooth((k - 0.8) / 0.2);
    e.pose = { a: a + turn * q, out: mix(e.start.out, CFG.WALKER_FLAIL_OUT + 5 * (1 - drop), q), y: mix(e.start.y, flat + 11 * (1 - drop), q) + 12 * Math.sin(Math.PI * q) };
    toPlace(h, e, e.pose, floor, e.at);
    e.bend = smooth((k - 0.35) / 0.5);
  } else if (e.mode === 'flail') {
    e.bend = 1;
    toPlace(h, e, { a: m.at, out: CFG.WALKER_FLAIL_OUT, y: flailHeight(w, floor) }, floor, e.at);
  } else if (e.mode === 'back') {
    const home = homeOf(sim, w, e);
    pose(w, e, e.start, toPose(h, e, home, floor), smooth(k), e.start.y > 8 ? 8 : 12, floor);
    e.bend = e.bend0 * (1 - smooth(k * 1.6));
    if (k < 1) return;
    e.mode = 'rest'; e.bend = 0; e.at.y = floor; e.through = false;
    sim.events.push({ type: 'drag', s: e.at.s, x: e.at.x, y: floor });
  }
}
const flailHeight = (w, floor) => w.hull.y + CFG.WALKER_FLAIL_UP - CFG.WALKER_ANKLE - floor;

// Part of the way from one pose to another, round the hip and not through it.
function pose(w, e, from, to, k, lift, floor) {
  const at = { a: from.a + wrap(to.a - from.a) * k, out: mix(from.out, to.out, k), y: mix(from.y, to.y, k) + lift * Math.sin(Math.PI * k) };
  // Never nearer its hip than it can fold.
  const up = at.y + CFG.WALKER_ANKLE + floor - (w.hull.y + CFG.WALKER_HIP[2]), least = CFG.WALKER_SHIN - CFG.WALKER_THIGH + 1, most = CFG.WALKER_SHIN + CFG.WALKER_THIGH - 1;
  at.out = clamp(at.out, Math.sqrt(Math.max(0, least * least - up * up)), Math.sqrt(Math.max(1, most * most - up * up)));
  toPlace(w.hull, e, at, floor, e.at);
}

// --- Which comes next ---------------------------------------------------------------------

// Can the battery on the mech's side be brought to bear on it? Only so far
// round to either side, but as far up as it likes: hovering over its back is in
// the way of the guns, and standing on it is not.
const GUN = { s: 0, x: 0, y: 0 };
export function bears(w, p) {
  const h = w.hull, side = sideOf(h, p), [, out, u] = CFG.WALKER_GUNS[1], { f, r } = inHull(h, p);
  if (onBack(w, p)) return false;
  onHull(h, [0, out * side, u], GUN);
  const steep = p.y - GUN.y > 0.8 * Math.hypot(p.s - GUN.s, p.x - GUN.x);
  if (!steep && Math.abs(Math.atan2(f, r * side - out)) > CFG.WALKER_GUN_ARC) return false;
  return meetsHull(h, GUN.s, GUN.x, GUN.y, p.s, p.x, p.y + 2) < 0;
}
// Is it where the eye can look?
export function seesMech(w, p) {
  const { f, r } = inHull(w.hull, p);
  return Math.abs(Math.atan2(r, f - CFG.WALKER_EYE[0])) < CFG.WALKER_EYE_ARC;
}

// Where an arm can come down that is nearest to something: on it, if it can be
// reached, and otherwise as far round towards where the leg rests as it takes to
// be clear of the hull and the cover. Null if there is nowhere.
function slamAt(sim, w, e, p) {
  const h = w.hull, a = sim.stage.arena, at = fromHip(h, e, p), [least, most] = CFG.WALKER_SLAM_REACH, r = CFG.WALKER_LIMB[2], home = wrap(OUTWARD - at.a);
  const to = { s: 0, x: 0, y: 0 }, out = clamp(at.out, least, most);
  for (let k = 0; k <= 8; k++) {
    toPlace(h, e, { a: at.a + home * k / 8, out, y: 0 }, a.floorY, to);
    // It does not reach across its own back, but for what is well clear beyond.
    if (Math.abs(home) * (1 - k / 8) > 1.9 && out < 40) continue;
    if (inFootprint(h, to, r + 1) || Math.hypot(to.s - a.cs, to.x - a.cx) > a.radius - r) continue;
    if (!sim.arenaObstacles.some((o) => to.s > o.s0 - r && to.s < o.s1 + r && to.x > o.x0 - r && to.x < o.x1 + r)) return to;
  }
  return null;
}

// The free arm that can best do it: not the one that did the last, if there is another.
function armFor(w, can) {
  const able = arms(w).filter((e) => free(e) && can(e));
  return able.find((e) => e !== w.arm) || able[0] || null;
}
// near: how close to the mech is close enough.
function slammer(sim, w, near) {
  const p = sim.player;
  if (p.y - sim.stage.arena.floorY > CFG.WALKER_SLAM_UP + 4) return null;
  return armFor(w, (e) => { const to = slamAt(sim, w, e, p); return to && Math.hypot(to.s - p.s, to.x - p.x) < near; });
}

// Its next attack, or null if there is nothing it can do from where it lies.
// On its back there is only the flail, and the pulse.
export function choose(sim, w) {
  const p = sim.player, want = CFG.WALKER_DOWN_ATTACKS[w.turn++ % CFG.WALKER_DOWN_ATTACKS.length];
  if (want === 'pulse' && w.pulseT <= 0) return 'pulse';
  if (onBack(w, p)) {
    const e = armFor(w, () => true);
    if (e) w.arm = e;
    return e ? 'flail' : null;
  }
  // Where no foot can land on it, one near by will do for a mech on the paving:
  // the ring runs out from it.
  const slam = (near) => { const e = slammer(sim, w, near); if (e) w.arm = e; return e && 'slam'; };
  const can = {
    arm: () => slam(CFG.WALKER_SLAM * 0.6),
    volley: () => bears(w, p) && 'volley',
    sweep: () => seesMech(w, p) && 'sweep',
    ring: () => p.y - STAND - sim.stage.arena.floorY < CFG.WALKER_RING_HIGH && slam(CFG.WALKER_RING_REACH * 0.7),
  };
  for (const k of [want, 'volley', 'sweep', 'arm', 'ring']) { const got = can[k] && can[k](); if (got) return got; }
  return null;
}

// --- The slam and the flail ------------------------------------------------------------------

export function beginArm(sim, w) {
  const e = w.arm, floor = sim.stage.arena.floorY, p = sim.player;
  if (w.attack === 'slam') {
    w.mark = { kind: 'slam', ...slamAt(sim, w, e, p), locked: false };
    go(w, e, 'reach', w.windup, floor);
    return;
  }
  // From beside the deck to over the other end, or back: less far if another
  // leg stands in the way there.
  const [a0, a1, b0, b1] = CFG.WALKER_FLAIL_ARC, others = arms(w).filter((q) => q !== e);
  const lo = others.some((q) => q.side === e.side) ? b0 : a0, hi = others.some((q) => q.end === e.end) ? b1 : a1, way = draw(w) < 0.5 ? 1 : -1;
  w.mark = { kind: 'flail', from: way > 0 ? lo : hi, to: way > 0 ? hi : lo, way, at: way > 0 ? lo : hi, time: (hi - lo) / CFG.WALKER_FLAIL_SPEED, locked: false, done: false };
  e.through = true;                        // it goes by like a blade, and does not shove (arena.js)
  go(w, e, 'over', w.windup, floor);
}

// While it is announced: the mark of a slam follows the mech, until it stops.
export function windArm(sim, w, dt) {
  const e = w.arm, m = w.mark, p = sim.player;
  if (m.kind === 'slam' && !m.locked) {
    const to = slamAt(sim, w, e, p);
    if (to) {
      const ds = to.s - m.s, dx = to.x - m.x, d = Math.hypot(ds, dx), k = d > 0 ? Math.min(1, CFG.WALKER_SLAM_FOLLOW * dt / d) : 0;
      m.s += ds * k; m.x += dx * k;
    }
    if (w.actT <= CFG.WALKER_SLAM_LOCK) { m.locked = true; sim.events.push({ type: 'slamlock', s: m.s, x: m.x, y: sim.stage.arena.floorY }); }
  }
  if (m.kind === 'flail' && w.actT <= 0.35) m.locked = true;
}

// Its warning is up: down it comes, or across.
export function looseArm(sim, w) {
  const e = w.arm, m = w.mark;
  e.mode = m.kind === 'slam' ? 'drop' : 'flail';
  w.actT = e.modeT = e.modeD = m.kind === 'slam' ? CFG.WALKER_SLAM_TIME : m.time;
  if (m.kind === 'flail') sim.events.push({ type: 'flail', s: w.s, x: w.x, y: deckOf(w.hull), time: m.time });
}

// One step of it coming down, or across. True when it is done.
export function strikeArm(sim, w) {
  const e = w.arm, m = w.mark, p = sim.player, floor = sim.stage.arena.floorY;
  if (m.kind === 'slam') {
    // Anything on the mark is crushed as the foot gets to it, in the air or not.
    if (!m.done && Math.hypot(p.s - m.s, p.x - m.x) < CFG.WALKER_SLAM && e.foot.y < p.y + STAND && e.foot.y + 8 > p.y - STAND && safe(p)) { m.done = true; hurt(sim, CFG.WALKER_SLAM_DAMAGE, 'slam'); }
    if (w.actT > 0) return false;
    const off = Math.hypot(m.s - p.s, m.x - p.x);
    sim.events.push({ type: 'slam', s: m.s, x: m.x, y: floor, near: 1 / (1 + off / 45) });
    sim.waves.push({ s: m.s, x: m.x, r: CFG.WALKER_LIMB[2], done: false });
    e.mode = 'stuck'; e.modeT = e.modeD = CFG.WALKER_SLAM_STUCK;
    w.mark = null;
    return true;
  }
  m.at = mix(m.from, m.to, clamp(1 - w.actT / m.time, 0, 1));
  if (!m.done && safe(p) && onBack(w, p) && across(e, p)) {
    m.done = true;
    hurt(sim, CFG.WALKER_FLAIL_DAMAGE, 'flail');
    // Off it goes, the way the leg was going.
    const h = w.hull, f = e.end * Math.sin(m.at) * m.way, r = -e.side * Math.cos(m.at) * m.way, [along, up] = CFG.WALKER_FLAIL_THROW;
    p.vs = (h.hs * f - h.hx * r) * along; p.vx = (h.hx * f + h.hs * r) * along; p.vy = up;
    p.grounded = p.riding = false; p.dashT = 0; p.boosting = false;
    sim.events.push({ type: 'thrown', s: p.s, x: p.x, y: p.y });
  }
  if (w.actT > 0) return false;
  w.mark = null;
  go(w, e, 'back', 1.0, floor);
  return true;
}

// Is the leg lying across the mech: seen from above, and no higher than its head?
function across(e, p) {
  for (const l of [e.limbs[1], e.limbs[2]]) {
    const { a, b } = l, ds = b.s - a.s, dx = b.x - a.x, dd = ds * ds + dx * dx;
    const k = dd > 0 ? clamp(((p.s - a.s) * ds + (p.x - a.x) * dx) / dd, 0, 1) : 0;
    if (Math.hypot(p.s - a.s - ds * k, p.x - a.x - dx * k) < l.r + HIT && a.y + (b.y - a.y) * k - l.r < p.y + STAND) return true;
  }
  return false;
}

// Seconds until a flail gets to where the mech is, or Infinity if it never does
// or has gone by. For the HUD, and for a pilot to time its jump by.
export function flailDue(sim, w = sim.boss) {
  const m = w && w.mark;
  if (!m || m.kind !== 'flail') return Infinity;
  const e = w.arm, at = fromHip(w.hull, e, sim.player), reach = CFG.WALKER_FLAIL_OUT + CFG.WALKER_ANKLE + CFG.WALKER_LIMB[2] + HIT;
  if (at.out > reach) return Infinity;
  const wide = Math.asin(Math.min(1, (CFG.WALKER_LIMB[1] + HIT) / Math.max(1e-6, at.out))), span = Math.abs(m.to - m.from), x = wrap(at.a - m.from) * m.way;
  if (x < -wide || x > span + wide) return Infinity;
  const gone = Math.abs(m.at - m.from);
  if (gone > x + wide) return Infinity;
  return (w.act === 'windup' ? Math.max(0, w.actT) : 0) + Math.max(0, x - wide - gone) / CFG.WALKER_FLAIL_SPEED;
}

// What the HUD says of them (walker.js, warning()).
export function armSay(sim, w) {
  const m = w.mark, p = sim.player;
  if (m.kind === 'slam') {
    if (Math.hypot(p.s - m.s, p.x - m.x) >= CFG.WALKER_SLAM + HIT || p.y - sim.stage.arena.floorY > CFG.WALKER_SLAM_UP + 8) return null;
    return { what: 'slam', t: w.act === 'windup' ? Math.max(0, w.actT) + CFG.WALKER_SLAM_TIME : Math.max(0, w.actT), safe: false };
  }
  if (!onBack(w, p, 6)) return null;
  const due = flailDue(sim, w);
  return { what: 'flail', t: Number.isFinite(due) ? due : 0, safe: !onBack(w, p) || due === Infinity };
}

// What an arm was preparing is lost, and it goes home.
export function breakArm(w) {
  const e = w.arm;
  w.mark = null;
  if (!e || e.gone || free(e) || e.mode === 'stuck' || e.mode === 'back') return;
  go(w, e, 'back', 1.0, w.hull.y - w.hull.half[2]);
}

// --- The end -------------------------------------------------------------------------------

// The core has gone. Whatever was in the air comes down where it is.
export function settle(sim, w, dt) {
  const floor = sim.stage.arena.floorY, h = w.hull;
  if (w.ai !== 'dead') {
    w.ai = 'dead'; w.act = 'rest'; w.charge = 0; w.mark = null;
    for (const e of w.legs) if (!e.gone) { e.mode = 'limp'; e.fall = 0; }
  }
  w.spin = 0;
  for (const e of w.legs) {
    if (e.gone) continue;
    const on = inFootprint(h, e.at, 2) ? deckOf(h) : floor;
    if (e.at.y <= on) continue;
    e.fall += 60 * dt; e.at.y = Math.max(on, e.at.y - e.fall * dt);
  }
}
