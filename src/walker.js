// walker.js — stage 3's boss, the first made of parts: a giant machine on four
// legs that walks a slow circuit of the plaza, its hull so high that the mech
// flies under it and between its legs. arena.js runs the fight and hands each
// step to this file. No three.js.
//
// The hull's armour turns everything aside, and is solid (body.js). The legs
// are the targets: each is an enemy in sim.enemies like any other, with hit
// points of its own and the `limbs` it is hit on, and `boss.parts` is the list
// of them all, standing or not. When WALKER_FALLS_AT of them have been
// destroyed it comes down where it stands, on whatever is under it.
//
// It walks a foot at a time. This file places the feet, and works out where
// the knees are from them; the scenery (art/walker.js) only draws the pieces
// between the points it is given: each leg's `hip`, `knee`, `ankle` and
// `foot`, the sole.
//
// Its attacks, each with a warning that can be seen and heard:
//   footfall: every step it takes. The paving is marked where the foot will
//            land (`e.to`, from the moment it is lifted); it crushes what is on
//            the mark, and a low ring runs out from it (sim.waves) that has to
//            be flown over or jumped, or kept out of behind cover.
//   volley:  the guns on the side that faces the mech, alternately led and not.
//            They cannot fire steeply down, so under the hull and close in
//            beside it there is nothing to hit; it sweeps there instead.
//   sweep:   the turret under its chin. It stops walking. A line on the paving
//            comes round after the mech, from far out in to under the hull, and
//            locks; then the beam comes down it from the far end (sim.beam,
//            marked `sweep`), in an upright plane that begins above the mech
//            if the turret can be turned that high: leave the line, to either
//            side, or have cover between.
//   pulse:   the longest warning of all. It stops and gathers (sim.pulse); then
//            one ring runs out through the whole plaza, at any height, and puts
//            the mech's power out. Nothing gets through it but cover: whatever
//            is in the shadow of something solid, as seen from low down where
//            it stands, is safe. It does no harm of its own.
// The last three come in turn (WALKER_ATTACKS) with a rest between, and go on
// while it walks, but for what it has to stand still for. One that is being
// prepared is lost when a leg goes.
//
// The fight once it is down is still to come (docs/PLAN.md). Until then the
// fight is over when it is down, and it is left lying there (`leaves`, as
// arena.js has it).

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { beamDistance, beamLength, between, turn } from './arena.js';
import { inFootprint, makeHull } from './body.js';
import { cutPower } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Its legs, in the order their feet are lifted: a walk, one corner at a time.
// end: 1 the front, -1 the rear; side: 1 its right, -1 its left.
const LEGS = [
  { name: 'Rear left', end: -1, side: -1 },
  { name: 'Front left', end: 1, side: -1 },
  { name: 'Rear right', end: -1, side: 1 },
  { name: 'Front right', end: 1, side: 1 },
];

const pt = () => ({ s: 0, x: 0, y: 0 });

// Where the knee is, given the hip and the ankle: the leg bends in the upright
// plane through both, with the knee on the upper side.
export function kneeOf(hip, ankle, out = pt()) {
  const A = CFG.WALKER_THIGH, B = CFG.WALKER_SHIN;
  const ds = ankle.s - hip.s, dx = ankle.x - hip.x, dy = ankle.y - hip.y;
  const far = Math.hypot(ds, dx, dy) || 1e-6, L = clamp(far, Math.abs(B - A) + 0.01, A + B - 0.01);
  const es = ds / far, ex = dx / far, ey = dy / far;
  const c = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1), k = Math.sqrt(1 - c * c);
  // Straight up, less what of it lies along the leg.
  let us = -ey * es, ux = -ey * ex, uy = 1 - ey * ey;
  const u = Math.hypot(us, ux, uy);
  if (u > 1e-6) { us /= u; ux /= u; uy /= u; } else us = 1;      // hanging straight down, it may bend any way
  out.s = hip.s + A * (es * c + us * k); out.x = hip.x + A * (ex * c + ux * k); out.y = hip.y + A * (ey * c + uy * k);
  return out;
}

// A point of the walker's own, forward and to the right of its middle, when it
// is `round` the circuit by that angle.
function spot(w, a, round, forward, right, out) {
  const c = Math.cos(round), n = Math.sin(round);
  // Facing along the circuit: round is measured from straight ahead of the
  // gate, and grows to the right.
  const hs = -n, hx = c;
  out.s = a.cs + c * CFG.WALKER_CIRCUIT + hs * forward - hx * right;
  out.x = a.cx + n * CFG.WALKER_CIRCUIT + hx * forward + hs * right;
  return out;
}

const sound = (leg) => leg.hp > 0;
const FLOOR = (a) => a.floorY;

// It stands across the plaza from the gate, side on.
function spawn(sim, a) {
  const hp = Math.round(CFG.WALKER_LEG_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  const y = FLOOR(a) + CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const w = {
    id: sim.nextId++, type: 'boss', kind: 'walker', hp: 1, maxHp: 1, radius: CFG.WALKER_HULL[1], flash: 0,
    s: a.cs, x: a.cx, y, ps: a.cs, px: a.cx, py: y, vs: 0, vx: 0, vy: 0,
    leaves: true,             // it lies where it fell
    seed: (Math.imul(sim.seed, 2654435761) ^ 0x3C6EF35F) >>> 0,
    hull: makeHull(CFG.WALKER_HULL, CFG.WALKER_CUTS),
    parts: [],
    t: 0, round: 0, pace: 0,
    ai: 'intro',              // 'intro' | 'walk' | 'stagger' | 'totter' | 'fall' | 'down'
    aiT: CFG.WALKER_INTRO,
    stepT: 0, next: 0,        // until the next foot is lifted, and which is after that
    dip: 0, dipV: 0,          // how far the hull has sunk on its legs: each footfall jolts it
    crushed: false,           // what was under it when it came down has been
    // Its attacks: what it is at ('rest' | 'windup' | 'attack'), for how much
    // longer, which, and how far the warning has got, 0..1.
    act: 'rest', actT: 0, attack: null, turn: 0, charge: 0, windup: 1,
    look: { s: 0, x: 1 },     // which way the turret under its chin is turned, flat: it follows the mech about
    side: 1, shotsLeft: 0, shotCd: 0, fired: 0,      // the battery firing, 1 its right, and what it has left
  };
  for (const L of LEGS) {
    const e = {
      id: sim.nextId++, type: 'leg', ...L, hp, maxHp: hp, radius: CFG.WALKER_LIMB[1], score: CFG.WALKER_LEG_SCORE, salvage: CFG.SALVAGE.leg,
      s: 0, x: 0, y: 0, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      hip: pt(), knee: pt(), ankle: pt(), foot: pt(), from: pt(), to: pt(),
      swing: -1,              // 0..1 while the foot is in the air
      gone: false, goneT: 0,  // destroyed, and for how long
    };
    // What it is hit on.
    e.limbs = [
      { a: e.hip, b: e.knee, r: CFG.WALKER_LIMB[0] },
      { a: e.knee, b: e.ankle, r: CFG.WALKER_LIMB[1] },
      { a: e.ankle, b: e.foot, r: CFG.WALKER_LIMB[2] },
    ];
    spot(w, a, 0, L.end * CFG.WALKER_FOOT[0], L.side * CFG.WALKER_FOOT[1], e.foot);
    e.foot.y = FLOOR(a);
    w.parts.push(e);
  }
  w.actT = between(w, CFG.WALKER_REST) * sim.pace;
  place(sim, w, 0);
  for (const e of w.parts) { e.ps = e.s; e.px = e.x; e.py = e.y; }
  return w;
}

// Everything that follows from where the hull and the feet are.
function place(sim, w, dt) {
  const a = sim.stage.arena, h = w.hull, at = { s: w.s, x: w.x };
  spot(w, a, w.round, 0, 0, at);
  w.s = at.s; w.x = at.x;
  h.s = w.s; h.x = w.x; h.y = w.y;
  h.hs = -Math.sin(w.round); h.hx = Math.cos(w.round);
  if (dt > 0) { w.vs = (w.s - w.ps) / dt; w.vx = (w.x - w.px) / dt; w.vy = (w.y - w.py) / dt; }
  h.vs = w.vs; h.vx = w.vx; h.vy = w.vy;
  for (const e of w.parts) {
    if (e.gone) continue;
    const wasA = { ...e.ankle }, wasK = { ...e.knee };
    const [hf, hr, hu] = CFG.WALKER_HIP;
    spot(w, a, w.round, e.end * hf, e.side * hr, e.hip);
    e.hip.y = w.y + hu;
    e.ankle.s = e.foot.s; e.ankle.x = e.foot.x; e.ankle.y = e.foot.y + CFG.WALKER_ANKLE;
    kneeOf(e.hip, e.ankle, e.knee);
    // Aimed at on the shin, as near level with the mech as it can be. Its
    // speed is the shin's own there, not that of the aim sliding up and down.
    const up = FLOOR(a) + clamp(sim.player.y - FLOOR(a), CFG.WALKER_AIM[0], CFG.WALKER_AIM[1]);
    const k = clamp((up - e.ankle.y) / Math.max(1, e.knee.y - e.ankle.y), 0, 1), on = (q, i) => q.a[i] + (q.b[i] - q.a[i]) * k;
    const now = { a: e.ankle, b: e.knee }, was = { a: wasA, b: wasK };
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.s = on(now, 's'); e.x = on(now, 'x'); e.y = on(now, 'y');
    if (dt > 0) { e.vs = (e.s - on(was, 's')) / dt; e.vx = (e.x - on(was, 'x')) / dt; e.vy = (e.y - on(was, 'y')) / dt; }
  }
}

// A foot is picked up, and put down where it will be standing at rest when the
// hull is half-way over it: so far ahead of the hull that it trails behind as
// much as it leads.
function lift(sim, w) {
  const a = sim.stage.arena, up = w.parts.filter(sound);
  let e = null;
  for (let i = 0; i < w.parts.length && !e; i++) {
    const q = w.parts[w.next++ % w.parts.length];
    if (sound(q)) e = q;
  }
  if (!e) return;
  const stance = up.length * CFG.WALKER_STEP - CFG.WALKER_SWING;
  const ahead = CFG.WALKER_PACE / CFG.WALKER_CIRCUIT * (CFG.WALKER_SWING + stance / 2);
  Object.assign(e.from, e.foot);
  spot(w, a, w.round + ahead, e.end * CFG.WALKER_FOOT[0], e.side * CFG.WALKER_FOOT[1], e.to);
  e.to.y = FLOOR(a);
  e.swing = 0;
  sim.events.push({ type: 'footlift', s: e.foot.s, x: e.foot.x, y: e.foot.y });
}

// Those in the air go on to where they are going, whatever else happens.
function swing(sim, w, dt) {
  const p = sim.player;
  for (const e of w.parts) {
    if (e.swing < 0 || e.gone) continue;
    e.swing = Math.min(1, e.swing + dt / CFG.WALKER_SWING);
    const k = smooth(e.swing / 0.88);         // it is over its mark a moment before it lands
    e.foot.s = e.from.s + (e.to.s - e.from.s) * k; e.foot.x = e.from.x + (e.to.x - e.from.x) * k;
    e.foot.y = e.to.y + CFG.WALKER_LIFT * Math.sin(Math.PI * Math.pow(e.swing, 1.5));
    if (e.swing < 1) continue;
    e.swing = -1; e.foot.y = e.to.y;
    w.dipV += 3.2;
    const off = Math.hypot(e.foot.s - p.s, e.foot.x - p.x);
    sim.events.push({ type: 'footfall', s: e.foot.s, x: e.foot.x, y: e.foot.y, near: 1 / (1 + off / 45) });
    if (off < CFG.WALKER_STAMP && p.y - e.foot.y < CFG.WALKER_STAMP_HIGH && safe(p)) hurt(sim, CFG.WALKER_STAMP_DAMAGE, 'stamp');
    sim.waves.push({ s: e.foot.s, x: e.foot.x, r: CFG.WALKER_LIMB[2], done: false });
  }
}

// --- Its attacks -------------------------------------------------------------------

// Nothing hurts it: it has just been hit, or it is dashing.
const safe = (p) => p.inv <= 0 && p.dashInv <= 0;

// Is there cover on the straight line between a place and the mech?
const LINE = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0 };
function covered(sim, s, x, y, ps, px, py) {
  const ds = ps - s, dx = px - x, dy = py - y, d = Math.hypot(ds, dx, dy);
  if (d < 1e-6) return false;
  LINE.s = s; LINE.x = x; LINE.y = y; LINE.ds = ds / d; LINE.dx = dx / d; LINE.dy = dy / d;
  return beamLength(sim.arenaObstacles, LINE, d) < d;
}

// Would a pulse from there miss something here? (The mech, unless it says so.)
export function sheltered(sim, pulse = sim.pulse, q = sim.player) {
  return covered(sim, pulse.s, pulse.x, sim.stage.arena.floorY + CFG.WALKER_PULSE_FROM, q.s, q.x, q.y);
}

// Seconds until a ring reaches the mech as it is now, if it will and the mech is
// low enough to be caught by it; else Infinity.
export function ringDue(sim, ring) {
  const p = sim.player, ds = p.s - ring.s, dx = p.x - ring.x, d = Math.hypot(ds, dx) || 1e-6;
  if (ring.done || d < ring.r - CFG.WALKER_RING_WIDE || d > CFG.WALKER_RING_REACH) return Infinity;
  if (ringStopped(sim, ring)) return Infinity;
  const closing = CFG.WALKER_RING_SPEED - (p.vs * ds + p.vx * dx) / d;
  return closing > 1 ? Math.max(0, d - ring.r) / closing : Infinity;
}
const ringStopped = (sim, ring) => { const y = sim.stage.arena.floorY + 1; return covered(sim, ring.s, ring.x, y, sim.player.s, sim.player.x, y); };

// The rings run out, and are gone at the end of their reach. Each can catch the
// mech once.
function stepRings(sim, dt) {
  const p = sim.player, floor = sim.stage.arena.floorY;
  for (let i = sim.waves.length - 1; i >= 0; i--) {
    const w = sim.waves[i];
    w.r += CFG.WALKER_RING_SPEED * dt;
    if (w.r > CFG.WALKER_RING_REACH) { sim.waves.splice(i, 1); continue; }
    if (w.done || !safe(p) || p.y - CFG.ARENA_STAND - floor >= CFG.WALKER_RING_HIGH) continue;
    if (Math.abs(Math.hypot(p.s - w.s, p.x - w.x) - w.r) > CFG.WALKER_RING_WIDE || ringStopped(sim, w)) continue;
    w.done = true;
    hurt(sim, CFG.WALKER_RING_DAMAGE, 'ring');
  }
}

// The pulse: it passes the mech once, and what it finds there is settled then.
function stepPulse(sim, dt) {
  const q = sim.pulse, p = sim.player;
  if (!q || !q.out) return;
  q.r += CFG.WALKER_PULSE_SPEED * dt;
  if (!q.done && Math.hypot(p.s - q.s, p.x - q.x) <= q.r) {
    q.done = true;
    if (sheltered(sim, q)) sim.events.push({ type: 'pulsepass', s: p.s, x: p.x, y: p.y });
    else cutPower(sim, CFG.POWER_OUT);
  }
  if (q.r > 2 * sim.stage.arena.radius) sim.pulse = null;
}

// A point of the hull's own in the plaza: forward, to the right and up from its middle.
export function onHull(h, [f, r, u], out = pt()) {
  out.s = h.s + h.hs * f - h.hx * r; out.x = h.x + h.hx * f + h.hs * r; out.y = h.y + u;
  return out;
}

// The side the mech is on, and whether the guns there could be brought to bear.
const sideOf = (h, p) => ((p.x - h.x) * h.hs - (p.s - h.s) * h.hx >= 0 ? 1 : -1);
const GUN = pt();
function tooLow(w, p) {
  const [f, r, u] = CFG.WALKER_GUNS[1];
  onHull(w.hull, [f, r * sideOf(w.hull, p), u], GUN);
  return inFootprint(w.hull, p) || Math.atan2(GUN.y - p.y, Math.hypot(p.s - GUN.s, p.x - GUN.x)) > CFG.WALKER_GUN_DOWN;
}

// One shot at where the mech will be if it flies straight on; lead 1 allows
// fully for that. It goes no steeper than the guns can be turned down.
function fireGun(sim, w) {
  const p = sim.player, speed = CFG.WALKER_SHOT_SPEED, lead = w.shotsLeft % 2 === 0 ? 1 : 0.35;
  const [f, r, u] = CFG.WALKER_GUNS[w.fired++ % CFG.WALKER_GUNS.length], { s, x, y } = onHull(w.hull, [f, r * w.side, u], GUN);
  const climb = p.power ? p.vy : 0;                   // a jump or a drop is not a course
  let t = 0;
  for (let i = 0; i < 3; i++) t = Math.hypot(p.s + p.vs * t - s, p.x + p.vx * t - x, p.y + climb * t - y) / speed;
  const ds = p.s + p.vs * t * lead - s, dx = p.x + p.vx * t * lead - x, flat = Math.hypot(ds, dx) || 1e-6;
  const steep = Math.max(Math.atan2(p.y + climb * t * lead - y, flat), -CFG.WALKER_GUN_DOWN);
  const go = Math.cos(steep) * speed / flat;
  sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: ds * go, vx: dx * go, vy: Math.sin(steep) * speed, life: 7 });
  sim.events.push({ type: 'efire', s, x, y });
}

// The turret comes round after the mech, whatever else it is doing.
function watchMech(sim, w, dt) {
  const p = sim.player, c = onHull(w.hull, CFG.WALKER_CHIN, GUN), ds = p.s - c.s, dx = p.x - c.x;
  if (Math.hypot(ds, dx) > 1) turn(w.look, ds, dx, CFG.WALKER_SWEEP_TURN * dt);
}

// The sweep. Its line is on the paving: from `far` out along the way it faces
// (hs, hx) to WALKER_SWEEP_UNDER behind the turret. While it aims it comes
// round after the mech. `k`, 0..1, is how far down it the beam has got, and
// `from` the angle it starts at, up from straight down.
function aimSweep(sim, w) {
  const b = sim.beam, p = sim.player, a = sim.stage.arena;
  onHull(w.hull, CFG.WALKER_CHIN, b);
  b.hs = w.look.s; b.hx = w.look.x;
  const high = b.y - a.floorY, on = Math.max(0, (p.s - b.s) * b.hs + (p.x - b.x) * b.hx);
  b.from = clamp(Math.atan2(on, b.y - p.y) + CFG.WALKER_SWEEP_OVER, Math.atan2(CFG.WALKER_SWEEP_FAR, high), CFG.WALKER_SWEEP_UP);
  // As far as the wall, that way.
  const ds = b.s - a.cs, dx = b.x - a.cx, in1 = ds * b.hs + dx * b.hx;
  b.wall = -in1 + Math.sqrt(Math.max(0, in1 * in1 - ds * ds - dx * dx + a.radius * a.radius));
  b.far = b.from > 1.55 ? b.wall : Math.min(b.wall, high * Math.tan(b.from));
  pointSweep(sim, b);
}
function pointSweep(sim, b) {
  const high = b.y - sim.stage.arena.floorY, end = -Math.atan2(CFG.WALKER_SWEEP_UNDER, high), a = b.from + (end - b.from) * b.k;
  b.ds = b.hs * Math.sin(a); b.dx = b.hx * Math.sin(a); b.dy = -Math.cos(a);
  const down = Math.cos(a) > 1e-3 ? high / Math.cos(a) : Infinity, out = b.wall / Math.max(1e-3, Math.abs(Math.sin(a)));
  b.len = beamLength(sim.arenaObstacles, b, Math.min(down, out));
}

// How far off the line of a sweep something is: what it has to be more than, to
// be clear, is SWEEP_CLEAR. Off either end it is clear too.
export const SWEEP_CLEAR = CFG.WALKER_SWEEP_RADIUS + CFG.PLAYER_HIT;
export function offSweep(b, q) {
  const ds = q.s - b.s, dx = q.x - b.x, on = ds * b.hs + dx * b.hx, off = dx * b.hs - ds * b.hx;       // off: to its right is positive
  return on > b.far + SWEEP_CLEAR || on < -CFG.WALKER_SWEEP_UNDER - SWEEP_CLEAR ? Infinity : off;
}

// What the mech has to be told of now, or null: { what: 'foot' | 'sweep' |
// 'pulse', t: seconds until it comes, safe: is the mech clear of it as it is? }
export function warning(sim) {
  const p = sim.player, b = sim.beam, q = sim.pulse, floor = sim.stage.arena.floorY, w = sim.boss;
  if (!w || w.kind !== 'walker') return null;
  for (const e of w.parts) {
    if (e.gone || e.swing < 0 || p.y - floor >= CFG.WALKER_STAMP_HIGH || Math.hypot(e.to.s - p.s, e.to.x - p.x) >= CFG.WALKER_STAMP) continue;
    return { what: 'foot', t: (1 - e.swing) * CFG.WALKER_SWING, safe: false };
  }
  if (b && b.sweep) return { what: 'sweep', t: b.state === 'fire' ? 0 : Math.max(0, w.actT), safe: Math.abs(offSweep(b, p)) > SWEEP_CLEAR || covered(sim, b.s, b.x, b.y, p.s, p.x, p.y) };
  if (q && !q.done) return { what: 'pulse', t: (q.out ? 0 : Math.max(0, w.actT)) + Math.max(0, Math.hypot(p.s - q.s, p.x - q.x) - q.r) / CFG.WALKER_PULSE_SPEED, safe: sheltered(sim, q) };
  return null;
}

// What it stands still for.
const halted = (w) => w.act !== 'rest' && (w.attack === 'sweep' || w.attack === 'pulse');

function rest(sim, w, more = 0) {
  w.act = 'rest'; w.charge = 0; w.attack = null;
  w.actT = between(w, CFG.WALKER_REST) * sim.pace + more;
}
// What it was preparing is lost, and a beam goes out. A pulse that has left it is gone for good.
function breakOff(sim, w) {
  sim.beam = null;
  if (sim.pulse && !sim.pulse.out) sim.pulse = null;
  rest(sim, w);
}

function stepAttacks(sim, w, dt) {
  const p = sim.player, h = w.hull;
  if (w.ai !== 'walk' && w.ai !== 'intro') return;
  // Once its line has locked the turret is held on it.
  if (!sim.beam || sim.beam.state === 'aim') watchMech(sim, w, dt);
  if (w.ai === 'intro') return;
  w.actT -= dt;
  if (w.act === 'rest') {
    if (w.actT > 0) return;
    w.attack = CFG.WALKER_ATTACKS[w.turn++ % CFG.WALKER_ATTACKS.length];
    if (w.attack === 'volley' && tooLow(w, p)) w.attack = 'sweep';
    w.act = 'windup'; w.charge = 0;
    w.actT = w.windup = CFG.WALKER_WINDUP[w.attack];
    if (w.attack === 'volley') w.side = sideOf(h, p);
    else if (w.attack === 'sweep') {
      sim.beam = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: -1, len: 0, state: 'aim', sweep: true, hs: 0, hx: 0, far: 0, from: 0, wall: 0, k: 0 };
      aimSweep(sim, w);
    } else sim.pulse = { s: w.s, x: w.x, r: 0, k: 0, out: false, done: false };
    sim.events.push({ type: 'windup', attack: w.attack, time: w.windup, s: w.s, x: w.x, y: w.y });
    return;
  }
  if (w.act === 'windup') {
    w.charge = 1 - Math.max(0, w.actT) / w.windup;
    if (w.attack === 'volley') w.side = sideOf(h, p);
    else if (w.attack === 'pulse') { sim.pulse.s = w.s; sim.pulse.x = w.x; sim.pulse.k = w.charge; }
    else if (w.actT > CFG.WALKER_SWEEP_LOCK) aimSweep(sim, w);
    else if (sim.beam.state === 'aim') { sim.beam.state = 'lock'; sim.events.push({ type: 'beamlock' }); }
    if (w.actT > 0) return;
    w.act = 'attack';
    if (w.attack === 'volley') { w.shotsLeft = CFG.WALKER_VOLLEY + Math.floor(sim.threat / CFG.THREAT_BOSS_VOLLEY); w.shotCd = 0; }
    else if (w.attack === 'sweep') { sim.beam.state = 'fire'; w.actT = CFG.WALKER_SWEEP_TIME; sim.events.push({ type: 'beam', sweep: true }); }
    else { sim.pulse.out = true; sim.events.push({ type: 'pulse', s: w.s, x: w.x, y: w.y }); rest(sim, w, CFG.WALKER_PULSE_REST); }
    return;
  }
  // Firing.
  w.charge = 1;
  if (w.attack === 'volley') {
    w.shotCd -= dt;
    if (w.shotCd > 0) return;
    fireGun(sim, w);
    w.shotCd += CFG.WALKER_VOLLEY_GAP;
    if (--w.shotsLeft <= 0) rest(sim, w);
    return;
  }
  const b = sim.beam;
  b.k = clamp(1 - w.actT / CFG.WALKER_SWEEP_TIME, 0, 1);
  pointSweep(sim, b);
  if (safe(p) && beamDistance(b, p) < SWEEP_CLEAR) hurt(sim, CFG.WALKER_SWEEP_DAMAGE, 'beam');
  if (w.actT <= 0) { sim.beam = null; rest(sim, w); }
}

// Its legs go. Each foot it has left will slide out from its hip, WALKER_SPLAY
// at most, and not into anything that stands there.
function buckle(sim, w) {
  w.ai = 'fall'; w.drop = 0;
  for (const e of w.parts) {
    if (e.gone) continue;
    e.swing = -1;
    Object.assign(e.from, e.foot);
    const ds = e.foot.s - e.hip.s, dx = e.foot.x - e.hip.x, d = Math.hypot(ds, dx) || 1, r = CFG.WALKER_LIMB[2];
    const blocked = (out) => sim.arenaObstacles.some((o) => {
      const s = e.hip.s + ds / d * out, x = e.hip.x + dx / d * out;
      return s > o.s0 - r && s < o.s1 + r && x > o.x0 - r && x < o.x1 + r;
    });
    e.splay = CFG.WALKER_SPLAY;
    while (e.splay > CFG.WALKER_SHIN - CFG.WALKER_THIGH + 4 && blocked(e.splay)) e.splay -= 1;
  }
}

function step(sim, w, dt) {
  const a = sim.stage.arena, p = sim.player;
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt; w.aiT -= dt;

  // A leg that has just gone.
  for (const e of w.parts) {
    e.flash = Math.max(0, e.flash - dt);
    if (e.gone) { e.goneT += dt; continue; }
    if (sound(e)) continue;
    e.gone = true; e.flash = 0;
    const left = w.parts.filter(sound).length;
    const falls = w.parts.length - left >= CFG.WALKER_FALLS_AT;
    w.dipV += 9;
    breakOff(sim, w);
    w.ai = falls ? 'totter' : 'stagger';
    w.aiT = falls ? CFG.WALKER_TOTTER : CFG.WALKER_STAGGER;
    sim.events.push({ type: falls ? 'totter' : 'stagger', s: e.s, x: e.x, y: e.y, left });
    if (falls) {
      // It is coming down, and nothing more can be done to it.
      sim.enemies = sim.enemies.filter((q) => !w.parts.includes(q) || !sound(q));
      sim.target = null;
    }
  }

  // How fast it is going round: it sets off and stops like the weight it is.
  // It stands still for what it has to be steady for.
  const stopped = w.ai !== 'walk' || halted(w);
  const want = stopped ? 0 : CFG.WALKER_PACE;
  w.pace += clamp(want - w.pace, -6 * dt, 3 * dt);
  w.round += w.pace / CFG.WALKER_CIRCUIT * dt;
  // The hull on its legs: a weight on springs.
  w.dipV += (-60 * w.dip - 9 * w.dipV) * dt;
  w.dip += w.dipV * dt;

  const stands = FLOOR(a) + CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const lies = FLOOR(a) + CFG.WALKER_HULL[2];
  if (w.ai === 'intro' || w.ai === 'stagger') {
    if (w.aiT <= 0) { w.ai = 'walk'; w.stepT = 0.2; }
  } else if (w.ai === 'walk' && !halted(w)) {
    w.stepT -= dt;
    if (w.stepT <= 0) { w.stepT += CFG.WALKER_STEP; lift(sim, w); }
  } else if (w.ai === 'totter') {
    if (w.aiT <= 0) buckle(sim, w);
  }
  swing(sim, w, dt);

  if (w.ai === 'fall') {
    w.drop += CFG.WALKER_FALL * dt;
    w.y = Math.max(lies, w.y - w.drop * dt);
    // The feet it has left go out from under it.
    const k = smooth((stands - w.y) / (stands - lies));
    for (const e of w.parts) {
      if (e.gone) continue;
      const ds = e.from.s - e.hip.s, dx = e.from.x - e.hip.x, d = Math.hypot(ds, dx) || 1;
      const out = d + (e.splay - d) * k;
      e.foot.s = e.hip.s + ds / d * out; e.foot.x = e.hip.x + dx / d * out;
      e.foot.y = FLOOR(a) + Math.max(0, e.from.y - FLOOR(a)) * (1 - k);
    }
    // What is under it is crushed, and shoved out from beneath (arena.js).
    if (!w.crushed && p.y < w.y && w.y - CFG.WALKER_HULL[2] <= p.y + CFG.PLAYER_RADIUS && inFootprint(w.hull, p)) {
      w.crushed = true;
      if (p.inv <= 0) hurt(sim, CFG.WALKER_CRUSH, 'crush');
    }
    if (w.y <= lies) {
      w.ai = 'down'; w.aiT = CFG.WALKER_DOWN;
      sim.events.push({ type: 'walkerdown', s: w.s, x: w.x, y: FLOOR(a) });
    }
  } else if (w.ai !== 'down') w.y = stands - w.dip;
  place(sim, w, dt);
  stepRings(sim, dt);
  stepPulse(sim, dt);
  stepAttacks(sim, w, dt);
  // Down: it does not walk again, and for now that is the end of it.
  if (w.ai === 'down' && w.aiT <= 0) w.hp = 0;
}

// Beaten, it lies there until the fight's last moments are over.
function leave(sim, w, dt) {
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt;
  for (const e of w.parts) if (e.gone) e.goneT += dt;
  place(sim, w, dt);
}

export const walker = { spawn, step, leave };
