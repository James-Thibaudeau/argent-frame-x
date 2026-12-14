// walker.js — stage 3's boss, the first made of parts: a giant machine on four
// legs that walks a slow circuit of the plaza, its hull so high that the mech
// flies under it and between its legs. arena.js runs the fight and hands each
// step to this file. No three.js.
//
// The hull's armour turns everything aside, and is solid (body.js). The legs
// (`w.legs`, all four, standing or not) are the targets: each is an enemy in
// sim.enemies like any other, with hit points of its own and the `limbs` it is
// hit on. `w.parts` is the list of what can be locked on: the legs, while it
// walks. When WALKER_FALLS_AT of them have been destroyed it comes down where
// it stands, on whatever is under it. The fight is not over then: what it is
// once it lies there, with its core showing, is fallen.js.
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
//   salvo:   missiles off its back (`w.salvo`), for a mech that has been out of
//            range of what it is locked on for a while (`w.farT`), and again for
//            as long as it stays there. They come whatever else it is doing, and
//            home until the mech dashes or has cover between (lasers.js). Out of
//            range is where the mech's shots lose force too: every part of it is
//            armoured against them from there (bite() in body.js).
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
// The volley, the sweep and the pulse come in turn (WALKER_ATTACKS) with a rest between, and go on
// while it walks, but for what it has to stand still for. One that is being
// prepared is lost when a leg goes. Down, it has the same three and two more
// (fallen.js), and this file runs them all.

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { beamDistance, beamLength, between, turn } from './arena.js';
import { bite, inFootprint, makeHull } from './body.js';
import { steerFoes } from './lasers.js';
import { cutPower } from './power.js';
import { armSay, bears, beginArm, breakArm, choose, land, looseArm, moveDown, onBack, rests, seesMech, settle, strikeArm, windArm } from './fallen.js';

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
    wreck: true,              // destroyed, it is left lying there (arena.js)
    seed: (Math.imul(sim.seed, 2654435761) ^ 0x3C6EF35F) >>> 0,
    hull: makeHull(CFG.WALKER_HULL, CFG.WALKER_CUTS),
    legs: [], parts: null,
    t: 0, round: 0, pace: 0,  // round: how far round the plaza it has got, and so which way it faces...
    turned: 0, spin: 0,       // ...and how far from that it has turned itself since it fell, and how fast it is turning
    ai: 'intro',              // 'intro' | 'walk' | 'stagger' | 'totter' | 'fall' | 'down' | 'dead'
    aiT: CFG.WALKER_INTRO,
    stepT: 0, next: 0,        // until the next foot is lifted, and which is after that
    dip: 0, dipV: 0,          // how far the hull has sunk on its legs: each footfall jolts it
    crushed: false,           // what was under it when it came down has been
    // Its attacks: what it is at ('rest' | 'windup' | 'attack'), for how much
    // longer, which, and how far the warning has got, 0..1.
    act: 'rest', actT: 0, attack: null, turn: 0, charge: 0, windup: 1,
    look: { s: 0, x: 1 },     // which way the turret under its chin is turned, flat: it follows the mech about
    side: 1, shotsLeft: 0, shotCd: 0, fired: 0,      // the battery firing, 1 its right, and what it has left
    farT: 0, salvo: null,     // how long the mech has been out of range, and the missiles for it: { t: seconds to the next wave, k: how far the warning has got, 0..1, waves: still to come }
    mechDash: 0,              // how much was left of the mech's dash a step ago, to see one begin
    again: false,             // the sweep being made is the second of two
    core: null, arm: null, mark: null, pulseT: 0,    // once it is down: fallen.js
  };
  w.parts = w.legs;
  for (const L of LEGS) {
    const e = {
      id: sim.nextId++, type: 'leg', ...L, hp, maxHp: hp, radius: CFG.WALKER_LIMB[1], score: CFG.WALKER_LEG_SCORE, salvage: CFG.SALVAGE.leg,
      s: 0, x: 0, y: 0, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      hip: pt(), knee: pt(), ankle: pt(), foot: pt(), from: pt(), to: pt(),
      range: CFG.WALKER_RANGE,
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
    w.legs.push(e);
  }
  w.actT = between(w, CFG.WALKER_REST) * sim.pace;
  place(sim, w, 0);
  for (const e of w.legs) { e.ps = e.s; e.px = e.x; e.py = e.y; }
  return w;
}

// Everything that follows from where the hull and the feet are.
function place(sim, w, dt) {
  const a = sim.stage.arena, h = w.hull, at = { s: w.s, x: w.x };
  spot(w, a, w.round, 0, 0, at);
  w.s = at.s; w.x = at.x;
  h.s = w.s; h.x = w.x; h.y = w.y;
  h.hs = -Math.sin(w.round + w.turned); h.hx = Math.cos(w.round + w.turned);
  if (dt > 0) { w.vs = (w.s - w.ps) / dt; w.vx = (w.x - w.px) / dt; w.vy = (w.y - w.py) / dt; }
  h.vs = w.vs; h.vx = w.vx; h.vy = w.vy; h.spin = w.spin;
  for (const e of w.legs) {
    if (e.gone) continue;
    const wasA = { ...e.ankle }, wasK = { ...e.knee };
    const [hf, hr, hu] = CFG.WALKER_HIP;
    onHull(h, [e.end * hf, e.side * hr, hu], e.hip);
    // Down, a leg is an arm, and fallen.js says where its foot is wanted.
    const sole = e.at || e.foot;
    e.ankle.s = sole.s; e.ankle.x = sole.x; e.ankle.y = sole.y + CFG.WALKER_ANKLE;
    kneeOf(e.hip, e.ankle, e.knee);
    if (e.at) {
      // Its foot hangs straight down from the ankle, or is stretched out in
      // line with the shin (`bend` 1) to be laid flat.
      let ds = (e.ankle.s - e.knee.s) / CFG.WALKER_SHIN * e.bend, dx = (e.ankle.x - e.knee.x) / CFG.WALKER_SHIN * e.bend, dy = (e.ankle.y - e.knee.y) / CFG.WALKER_SHIN * e.bend - (1 - e.bend);
      const l = CFG.WALKER_ANKLE / (Math.hypot(ds, dx, dy) || 1);
      e.foot.s = e.ankle.s + ds * l; e.foot.x = e.ankle.x + dx * l; e.foot.y = e.ankle.y + dy * l;
    }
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
  const a = sim.stage.arena, up = w.legs.filter(sound);
  let e = null;
  for (let i = 0; i < w.legs.length && !e; i++) {
    const q = w.legs[w.next++ % w.legs.length];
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
  for (const e of w.legs) {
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
export const safe = (p) => p.inv <= 0 && p.dashInv <= 0;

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
export const sideOf = (h, p) => ((p.x - h.x) * h.hs - (p.s - h.s) * h.hx >= 0 ? 1 : -1);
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

// One wave of missiles. They leave the racks on its back to both sides, over the
// way the mech is, climbing, and arrive one after another.
function launch(sim, w) {
  const p = sim.player, n = CFG.WALKER_SALVO + Math.floor(sim.threat / CFG.THREAT_BOSS_VOLLEY);
  const far = Math.hypot(p.s - w.s, p.x - w.x, p.y - w.y), flat = Math.hypot(p.s - w.s, p.x - w.x) || 1, ds = (p.s - w.s) / flat, dx = (p.x - w.x) / flat;
  for (let i = 0; i < n; i++) {
    const [f, r, u] = CFG.WALKER_RACKS[(i >> 1) % CFG.WALKER_RACKS.length], side = i % 2 ? -1 : 1, { s, x, y } = onHull(w.hull, [f, r * side, u], GUN);
    // To the mech's own left or right of the line to it, whichever side of the hull that is.
    const a = ((i + 0.5) / n * 2 - 1) * 1.4, out = Math.sin(a) * CFG.WALKER_SALVO_FAN, up = CFG.WALKER_SALVO_RISE * (0.6 + 0.4 * Math.cos(a));
    const flight = CFG.WALKER_SALVO_FLIGHT + far / CFG.WALKER_SALVO_SPEED + i * CFG.WALKER_SALVO_STAGGER;
    sim.eShots.push({
      s, x, y, ps: s, px: x, py: y, vs: w.vs - dx * out, vx: w.vx + ds * out, vy: up,
      kind: 'missile', home: true, flight, life: flight + CFG.WALKER_SALVO_COAST, coast: CFG.WALKER_SALVO_COAST,
    });
  }
  sim.events.push({ type: 'salvo', n, s: w.s, x: w.x, y: w.y + CFG.WALKER_HULL[2] });
}

// The missiles, on a clock of their own: for a mech that stays out of range, on
// foot too, as it has its sidestep to shake them off. Once announced they come.
function stepSalvo(sim, w, dt) {
  steerFoes(sim, w, dt);
  if (w.ai !== 'walk' && (w.ai !== 'down' || w.aiT > 0)) { w.farT = 0; return; }
  if (sim.target) w.farT = bite(sim.player, sim.target) < 1 ? w.farT + dt : 0;
  const m = w.salvo, warn = CFG.WALKER_WINDUP.salvo;
  if (!m) {
    if (w.farT < CFG.WALKER_FAR) return;
    w.salvo = { t: warn, k: 0, waves: CFG.WALKER_SALVO_WAVES };
    sim.events.push({ type: 'windup', attack: 'salvo', time: warn, s: w.s, x: w.x, y: w.y });
    return;
  }
  m.t -= dt;
  m.k = Math.max(m.k, 1 - Math.max(0, m.t) / warn);
  if (m.t > 0) return;
  launch(sim, w);
  m.t = CFG.WALKER_SALVO_GAP;
  if (--m.waves > 0) return;
  w.salvo = null;
  w.farT = CFG.WALKER_FAR - CFG.WALKER_SALVO_EVERY;
}

// What the sweep comes out of: the turret under its chin, or, when that is
// under the hull, its eye.
const mouth = (w) => (w.ai === 'down' ? CFG.WALKER_EYE : CFG.WALKER_CHIN);

// The turret comes round after the mech, whatever else it is doing. The eye
// can only look ahead.
function watchMech(sim, w, dt) {
  const p = sim.player, h = w.hull, c = onHull(h, mouth(w), GUN);
  let ds = p.s - c.s, dx = p.x - c.x;
  if (Math.hypot(ds, dx) <= 1) return;
  if (w.ai === 'down') {
    const off = clamp(Math.atan2(dx * h.hs - ds * h.hx, ds * h.hs + dx * h.hx), -CFG.WALKER_EYE_ARC, CFG.WALKER_EYE_ARC), c1 = Math.cos(off), n = Math.sin(off);
    ds = h.hs * c1 - h.hx * n; dx = h.hx * c1 + h.hs * n;
  }
  turn(w.look, ds, dx, CFG.WALKER_SWEEP_TURN * dt);
}

// The sweep. Its line is on the paving: from `far` out along the way it faces
// (hs, hx) to `near`, which is behind the turret (less than 0) or just in
// front of the eye. While it aims it comes round after the mech. `k`, 0..1, is
// how far down it the beam has got, and `from` the angle it starts at, up from
// straight down.
function aimSweep(sim, w) {
  const b = sim.beam, p = sim.player, a = sim.stage.arena, down = w.ai === 'down';
  onHull(w.hull, mouth(w), b);
  b.hs = w.look.s; b.hx = w.look.x;
  b.near = down ? CFG.WALKER_EYE_NEAR : -CFG.WALKER_SWEEP_UNDER;
  const high = b.y - a.floorY, on = Math.max(0, (p.s - b.s) * b.hs + (p.x - b.x) * b.hx);
  b.from = clamp(Math.atan2(on, b.y - p.y) + CFG.WALKER_SWEEP_OVER, Math.atan2(CFG.WALKER_SWEEP_FAR, high), down ? CFG.WALKER_EYE_UP : CFG.WALKER_SWEEP_UP);
  // As far as the wall, that way.
  const ds = b.s - a.cs, dx = b.x - a.cx, in1 = ds * b.hs + dx * b.hx;
  b.wall = -in1 + Math.sqrt(Math.max(0, in1 * in1 - ds * ds - dx * dx + a.radius * a.radius));
  b.far = b.from > 1.55 ? b.wall : Math.min(b.wall, high * Math.tan(b.from));
  pointSweep(sim, b);
}
function pointSweep(sim, b) {
  const high = b.y - sim.stage.arena.floorY, end = Math.atan2(b.near, high), a = b.from + (end - b.from) * b.k;
  b.ds = b.hs * Math.sin(a); b.dx = b.hx * Math.sin(a); b.dy = -Math.cos(a);
  const down = Math.cos(a) > 1e-3 ? high / Math.cos(a) : Infinity, out = b.wall / Math.max(1e-3, Math.abs(Math.sin(a)));
  b.len = beamLength(sim.arenaObstacles, b, Math.min(down, out));
}

// How far off the line of a sweep something is: what it has to be more than, to
// be clear, is SWEEP_CLEAR. Off either end it is clear too.
export const SWEEP_CLEAR = CFG.WALKER_SWEEP_RADIUS + CFG.PLAYER_HIT;
export function offSweep(b, q) {
  const ds = q.s - b.s, dx = q.x - b.x, on = ds * b.hs + dx * b.hx, off = dx * b.hs - ds * b.hx;       // off: to its right is positive
  return on > b.far + SWEEP_CLEAR || on < b.near - SWEEP_CLEAR ? Infinity : off;
}

// What the mech has to be told of now, or null: { what: 'foot' | 'sweep' |
// 'pulse' | 'slam' | 'flail' | 'salvo' (missiles about to leave) | 'missiles'
// (in the air), t: seconds until it comes, safe: is the mech clear of it as it is?, on: is it on the walker's back, the place to be when the
// power goes? }
export function warning(sim) {
  const p = sim.player, b = sim.beam, q = sim.pulse, floor = sim.stage.arena.floorY, w = sim.boss;
  if (!w || w.kind !== 'walker') return null;
  for (const e of w.legs) {
    if (e.gone || e.swing < 0 || p.y - floor >= CFG.WALKER_STAMP_HIGH || Math.hypot(e.to.s - p.s, e.to.x - p.x) >= CFG.WALKER_STAMP) continue;
    return { what: 'foot', t: (1 - e.swing) * CFG.WALKER_SWING, safe: false };
  }
  const arm = w.mark && armSay(sim, w);
  if (arm) return arm;
  // Missiles on their way to it are sooner than anything below but a beam that has locked.
  if (!b || b.state === 'aim') {
    const first = Math.min(...sim.eShots.map((sh) => (sh.home ? sh.flight : Infinity)));
    if (first < Infinity) return { what: 'missiles', t: Math.max(0, first), safe: false };
    if (w.salvo && w.salvo.k < 1 && !(q && !q.done)) return { what: 'salvo', t: Math.max(0, w.salvo.t), safe: covered(sim, w.s, w.x, w.y + CFG.WALKER_HULL[2], p.s, p.x, p.y) };
  }
  if (b && b.sweep) return { what: 'sweep', t: b.state === 'fire' ? 0 : Math.max(0, w.actT), safe: Math.abs(offSweep(b, p)) > SWEEP_CLEAR || covered(sim, b.s, b.x, b.y, p.s, p.x, p.y) };
  if (q && !q.done) return { what: 'pulse', t: (q.out ? 0 : Math.max(0, w.actT)) + Math.max(0, Math.hypot(p.s - q.s, p.x - q.x) - q.r) / CFG.WALKER_PULSE_SPEED, safe: sheltered(sim, q), on: w.ai === 'down' && onBack(w, p, 8) };
  return null;
}

// What it stands still for.
const halted = (w) => w.act !== 'rest' && (w.attack === 'sweep' || w.attack === 'pulse' || w.attack === 'flail');

function rest(sim, w, more = 0) {
  w.act = 'rest'; w.charge = 0; w.attack = null; w.again = false;
  w.actT = between(w, w.ai === 'down' ? CFG.WALKER_DOWN_REST : CFG.WALKER_REST) * sim.pace + more;
}
// What it was preparing is lost, and a beam goes out. A pulse that has left it is gone for good.
export function breakOff(sim, w) {
  sim.beam = null;
  if (sim.pulse && !sim.pulse.out) sim.pulse = null;
  w.salvo = null;
  breakArm(w);
  rest(sim, w);
}

// The next of them begins: its warning, for `time` seconds.
function begin(sim, w, attack, time = CFG.WALKER_WINDUP[attack]) {
  w.attack = attack;
  w.act = 'windup'; w.charge = 0;
  w.actT = w.windup = time;
  if (attack === 'volley') w.side = sideOf(w.hull, sim.player);
  else if (attack === 'sweep') {
    sim.beam = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: -1, len: 0, state: 'aim', sweep: true, hs: 0, hx: 0, near: 0, far: 0, from: 0, wall: 0, k: 0 };
    aimSweep(sim, w);
  } else if (attack === 'pulse') sim.pulse = { s: w.s, x: w.x, r: 0, k: 0, out: false, done: false };
  else beginArm(sim, w);
  sim.events.push({ type: 'windup', attack, time: w.windup, s: w.s, x: w.x, y: w.y });
}

function stepAttacks(sim, w, dt) {
  const p = sim.player, h = w.hull, down = w.ai === 'down';
  if (w.ai !== 'walk' && w.ai !== 'intro' && !down) return;
  // Once its line has locked the turret is held on it.
  if (!sim.beam || sim.beam.state === 'aim') watchMech(sim, w, dt);
  if (w.ai === 'intro') return;
  w.actT -= dt;
  w.pulseT = Math.max(0, w.pulseT - dt);
  if (w.act === 'rest') {
    if (w.actT > 0) return;
    let next = down ? choose(sim, w) : CFG.WALKER_ATTACKS[w.turn++ % CFG.WALKER_ATTACKS.length];
    if (!next) { w.actT = 0.3; return; }          // nothing it has can reach the mech from here
    if (next === 'volley' && !down && tooLow(w, p)) next = 'sweep';
    begin(sim, w, next);
    return;
  }
  const arm = w.attack === 'slam' || w.attack === 'flail';
  if (w.act === 'windup') {
    w.charge = 1 - Math.max(0, w.actT) / w.windup;
    if (w.attack === 'volley') w.side = sideOf(h, p);
    else if (w.attack === 'pulse') { sim.pulse.s = w.s; sim.pulse.x = w.x; sim.pulse.k = w.charge; }
    else if (arm) windArm(sim, w, dt);
    else if (w.actT > CFG.WALKER_SWEEP_LOCK) aimSweep(sim, w);
    else if (sim.beam.state === 'aim') { sim.beam.state = 'lock'; sim.events.push({ type: 'beamlock' }); }
    if (w.actT > 0) return;
    w.act = 'attack';
    if (w.attack === 'volley') { w.shotsLeft = CFG.WALKER_VOLLEY + (down ? CFG.WALKER_DOWN_MORE : 0) + Math.floor(sim.threat / CFG.THREAT_BOSS_VOLLEY); w.shotCd = 0; }
    else if (w.attack === 'sweep') { sim.beam.state = 'fire'; w.actT = CFG.WALKER_SWEEP_TIME; sim.events.push({ type: 'beam', sweep: true }); }
    else if (arm) looseArm(sim, w);
    else { sim.pulse.out = true; w.pulseT = CFG.WALKER_PULSE_EVERY; sim.events.push({ type: 'pulse', s: w.s, x: w.x, y: w.y }); rest(sim, w, CFG.WALKER_PULSE_REST); }
    return;
  }
  // Firing.
  w.charge = 1;
  if (arm) { if (strikeArm(sim, w)) rest(sim, w); return; }
  if (w.attack === 'volley') {
    if (down && !bears(w, p)) { rest(sim, w); return; }       // the mech has got out of its way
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
  if (w.actT > 0) return;
  sim.beam = null;
  if (down && !w.again && seesMech(w, p)) { begin(sim, w, 'sweep', CFG.WALKER_SWEEP_AGAIN); w.again = true; }
  else rest(sim, w);
}

// How far out from its hip, that way over the paving, a leg's foot can rest when
// the hull is down: WALKER_SPLAY at most, and not in anything that stands there.
export function splayed(sim, hip, ds, dx) {
  const d = Math.hypot(ds, dx) || 1, r = CFG.WALKER_LIMB[2];
  const blocked = (out) => sim.arenaObstacles.some((o) => {
    const s = hip.s + ds / d * out, x = hip.x + dx / d * out;
    return s > o.s0 - r && s < o.s1 + r && x > o.x0 - r && x < o.x1 + r;
  });
  let out = CFG.WALKER_SPLAY;
  while (out > CFG.WALKER_SHIN - CFG.WALKER_THIGH + 4 && blocked(out)) out -= 1;
  return out;
}

// Its legs go. Each foot it has left will slide out from its hip.
function buckle(sim, w) {
  w.ai = 'fall'; w.drop = 0;
  for (const e of w.legs) {
    if (e.gone) continue;
    e.swing = -1;
    Object.assign(e.from, e.foot);
    e.splay = splayed(sim, e.hip, e.foot.s - e.hip.s, e.foot.x - e.hip.x);
  }
}

function step(sim, w, dt) {
  const a = sim.stage.arena, p = sim.player;
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt; w.aiT -= dt;

  // A leg that has just gone.
  for (const e of w.legs) {
    e.flash = Math.max(0, e.flash - dt);
    if (e.gone) { e.goneT += dt; continue; }
    if (sound(e)) continue;
    e.gone = true; e.flash = 0;
    const left = w.legs.filter(sound).length;
    if (w.ai === 'down') {
      // One attack fewer, and lost if it was this leg that was making it.
      if (w.arm === e && w.act !== 'rest') breakOff(sim, w);
      sim.events.push({ type: 'stagger', s: e.s, x: e.x, y: e.y, left });
      continue;
    }
    const falls = w.legs.length - left >= CFG.WALKER_FALLS_AT;
    w.dipV += 9;
    breakOff(sim, w);
    w.ai = falls ? 'totter' : 'stagger';
    w.aiT = falls ? CFG.WALKER_TOTTER : CFG.WALKER_STAGGER;
    sim.events.push({ type: falls ? 'totter' : 'stagger', s: e.s, x: e.x, y: e.y, left });
    if (falls) {
      // It is coming down, and nothing more can be done to it until it has.
      sim.enemies = sim.enemies.filter((q) => !w.legs.includes(q) || !sound(q));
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
    for (const e of w.legs) {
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
      // It does not walk again. Its core shows, and the lock goes to that.
      w.ai = 'down'; w.aiT = CFG.WALKER_DOWN;
      w.act = 'rest'; w.actT = CFG.WALKER_DOWN; w.turn = 0;
      w.look.s = w.hull.hs; w.look.x = w.hull.hx;
      sim.events.push({ type: 'walkerdown', s: w.s, x: w.x, y: FLOOR(a) });
      land(sim, w);
    }
  } else if (w.ai === 'down') moveDown(sim, w, dt, halted(w));
  else w.y = stands - w.dip;
  place(sim, w, dt);
  if (w.core) rests(w, dt);
  stepRings(sim, dt);
  stepPulse(sim, dt);
  stepSalvo(sim, w, dt);
  stepAttacks(sim, w, dt);
}

// Destroyed, it is left lying there until the fight's last moments are over.
function leave(sim, w, dt) {
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt;
  for (const e of w.legs) if (e.gone) e.goneT += dt;
  settle(sim, w, dt);
  place(sim, w, dt);
  rests(w, dt);
}

export const walker = { spawn, step, leave };
