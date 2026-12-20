// crab.js — stage 6's last boss: a machine like a crab, the mind that steers
// the asteroid, in the room that drives it (the core, in stage.js). Not a
// rival frame; a machine of its own kind, and the last. arena.js runs the
// fight and hands each step to this file. No three.js.
//
// Its shell is solid and turns everything aside (body.js). The block the
// rules have reaches the floor, where its eight legs are: there is no room
// under it. It goes sideways, as a crab does: quick along its width, slow
// forward and back, and slow to turn, so it can be got round; behind it
// nothing of its own reaches the mech, and nothing of the mech's can hurt it
// there either. It is three parts: the two claws, and the face.
//
// First phase, the claws (`c.claws`). It holds them up in front of its face,
// and while it has either the face is shut behind them and is no part at all.
// Each is an enemy, hit on its `limbs`, solid as the walker's legs are. In
// turn (CRAB_ATTACKS), with a rest between:
//   lasers:   a line from each claw follows the mech (sim.lines, `claw`), locks
//             and is fired down where it locked; the second a third of a
//             second after the first, at where the mech will be. Cover stops
//             a line, and a dash goes through it.
//   scissors: both claws open wide and fire flat at the mech's height, far out
//             to each side, and the two beams close on it from left and right.
//             Its height is the plane's until just before they fire: climb or
//             dive out of it. A rod stops the one on its side. With one claw,
//             a single beam sweeps across.
//   snap:     in place of the next of those, for a mech within CRAB_SNAP_NEAR
//             of a claw: the claw draws back, the space in front of it is
//             marked (`c.mark`), and it snaps shut there. Then it is stuck,
//             out where it snapped, for a second: the blade's opening. From
//             the mark's lock until then it neither turns nor walks.
// A claw destroyed is thrown clear (`c.thrown`), onto a marked circle 50 to 70
// from the crab, clear of the wall, the rods and the well, and crushes what is
// under it. It lies there (`c.fallen`) for the rest of the fight, a block that
// is cover, and leaves a repair. One claw gone, what is left rests a third less.
//
// Its mites (`c.mites`): small enemies of its own shape, out of hatches on
// its back three at a time, never more than six. Each is a part while it
// lives, so the lock can be put on one, but the lock never goes to one by
// itself; the lasers' locks gather on them near the line to what is locked
// (`cone`, lasers.js). They keep 30 to 50 from the mech and go round it, and
// fire one shot at a time, no more than one from all of them in a second.
//
// Second phase, the face. With the second claw gone it backs onto the well,
// the cables take hold of its shell, and its face opens: the lens (`c.face`,
// the boss's `core`), which can be hurt at any time from in front. In turn
// (CRAB_FACE_ATTACKS): a volley from the small guns round the lens; a flight
// of mites; a scuttle across the room, so that the next beam comes from a new
// side; and the great laser (`c.laser`):
//   gather:   3.8 seconds, the pulse's time. It lifts onto the tips of its legs
//             and keeps its face on the mech, wherever it goes. The lens is lit,
//             and the face takes half as much again from everything (`amp`).
//   fire:     a beam 26 across, to the wall, at the mech for two seconds,
//             following it. A mech it can see (seen()) loses three hull, once
//             to a beam: the shield does not take it, and a dash is no escape.
//             What it cannot see is a mech with cover between its middle and
//             the lens: a rod or a fallen claw. Its own shell is no shelter:
//             while the lens is lit it is live, and throws off what lands on it.
//   A rod that stopped it falls as it ends (`c.felled`): a rod stands one beam.
//   A claw stands every beam. Below a third of the face, the beam comes twice:
//   after the first it scuttles for three seconds and gathers again in two.
// While it gathers the mites do not fire. They go round whatever the mech is
// behind, and come at it from the dark side.
//
// With the face destroyed the lens goes dark and the cables let go: it is
// drawn back over the well, and drops through it into the core (leave).

import { CFG } from './config.js';
import { dropPickup, hurt, variant } from './sim.js';
import { beamDistance, beamLength, between, draw, lockOn, solid, turn } from './arena.js';
import { hullBetween, inFootprint, makeHull } from './body.js';
import { clearLine } from './lasers.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const TAU = Math.PI * 2;
const [HF, HR, HU] = CFG.CRAB_HULL;
const pt = (s = 0, x = 0, y = 0) => ({ s, x, y });
const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y);
const flat = (a, b) => Math.hypot(a.s - b.s, a.x - b.x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// A flat direction as an angle: 0 straight away from the gate, growing to the right.
const bearing = (from, to) => Math.atan2(to.x - from.x, to.s - from.s);

// Threat above what the stage itself has: its parts grow with that.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);
// Nothing hurts the mech: it has just been hit, or it is dashing.
const safe = (p) => p.inv <= 0 && p.dashInv <= 0;

// A point of the shell's own in the room: forward, to the right and up from its
// middle. And the other way: where a point of the room is, on the shell's terms.
export function onShell(h, [f, r, u], out = pt()) {
  out.s = h.s + h.hs * f - h.hx * r; out.x = h.x + h.hx * f + h.hs * r; out.y = h.y + u;
  return out;
}
function local(h, q) {
  const ds = q.s - h.s, dx = q.x - h.x;
  return [ds * h.hs + dx * h.hx, dx * h.hs - ds * h.hx, q.y - h.y];
}
const CLAW_LEN = Math.hypot(CFG.CRAB_TIP[0] - CFG.CRAB_SHOULDER[0], CFG.CRAB_TIP[1] - CFG.CRAB_SHOULDER[1], CFG.CRAB_TIP[2] - CFG.CRAB_SHOULDER[2]);
const at = (claw, k) => [CFG.CRAB_SHOULDER, CFG.CRAB_TIP][k].map((v, i) => (i === 1 ? v * claw.side : v));
// How high its shell's middle stands: on its feet, or on the tips of them.
const standY = (a, lift) => a.floorY + HU + CFG.CRAB_LIFT * lift;

// It hangs over the well, facing the gate, and lets go.
function spawn(sim, a) {
  const more = 1 + CFG.THREAT_BOSS_HP * over(sim), hull = makeHull(CFG.CRAB_HULL, CFG.CRAB_CUTS);
  hull.s = a.cs; hull.x = a.cx; hull.y = standY(a, 0) + 32; hull.hs = -1; hull.hx = 0;
  const clawHp = Math.round(CFG.CRAB_CLAW_HP * more), faceHp = Math.round(CFG.CRAB_FACE_HP * more);
  const c = {
    id: sim.nextId++, type: 'boss', kind: 'crab', hp: 1, maxHp: 1, radius: HR, flash: 0,
    s: hull.s, x: hull.x, y: hull.y, ps: hull.s, px: hull.x, py: hull.y, vs: 0, vx: 0, vy: 0,
    wreck: true,              // destroyed, it is watched going down through the well (arena.js)
    seed: (Math.imul(sim.seed | 0, 0x2C1B3C6D) + 104729) >>> 0,
    hull, claws: [], face: null, mites: [], parts: null, bars: null, core: null, cone: CFG.LOCO_CONE,
    t: 0, phase: 1,
    // 'intro' (hanging, then landed) | 'fight' (the claws) | 'shift' (backing onto the well) |
    // 'cables' (taken hold of) | 'open' (its face opening) | 'face' (the second phase)
    ai: 'intro', aiT: CFG.CRAB_INTRO, fallV: 0, landed: false,
    lift: 0,                  // 0..1: on the tips of its legs
    lv: 0, rv: 0,             // how fast it is going, forward and to its right, on its own terms
    // Its attacks: what it is at ('rest' | 'windup' | 'attack'), for how much
    // longer, which, and how far the warning has got, 0..1.
    act: 'rest', actT: 0, attack: null, turn: 0, windup: 1, charge: 0,
    lines: [],                // its claws' lines, while it has them out (they are in sim.lines too)
    cut: null,                // the scissors: { y: the plane's height, k: 0..1 closed, locked, hit, one }
    mark: null,               // the snap's: { s, x, y, locked, claw }
    shotsLeft: 0, shotCd: 0, fired: 0,
    laser: null,              // the great laser: { state: 'gather' | 'fire', t, time, k, s, x, y, ds, dx, dy, len, hit, burnt: [] }
    again: false,             // the beam being made is the second of two
    third: false,             // the face has been told to be down to a third ('facethird')
    goal: null, goalT: 0,     // where a scuttle is going, and how long it has left
    thrown: [],               // claws in the air: { side, from, s, x, t, box }
    fallen: [],               // ...and lying where they came down: the boxes
    felled: [],               // the rods that have fallen: { rod, s, x, way }
    miteT: CFG.CRAB_MITE_EVERY * 0.5, queue: [], hatch: 0, miteFire: 0, miteN: 0, round: 0, made: 0,
    open: 0,                  // 0..1: how far its face has opened
    cables: 0,                // 0..1: how far the cables have come down onto it
    endT: 0, sinkV: 0, gone: false, ended: false, goneT: 0, away: false, out: false,
  };
  for (const side of [-1, 1]) {
    const e = {
      id: sim.nextId++, type: 'claw', name: side < 0 ? 'Left claw' : 'Right claw', side, hp: clawHp, maxHp: clawHp,
      radius: CFG.CRAB_CLAW_THICK[1], score: CFG.CRAB_CLAW_SCORE, salvage: CFG.SALVAGE.claw,
      s: 0, x: 0, y: 0, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      root: pt(), tip: pt(), pincer: pt(), want: pt(), quick: false,
      openK: 0,               // 0..1: how wide its pincer is open (drawing)
      stuck: 0, gone: false, goneT: 0,
    };
    e.limbs = [{ a: e.root, b: e.pincer, r: CFG.CRAB_CLAW_THICK[0], free: true }, { a: e.pincer, b: e.tip, r: CFG.CRAB_CLAW_THICK[1], free: true }];
    c.claws.push(e);
  }
  const lens = onShell(hull, CFG.CRAB_LENS);
  c.face = {
    id: sim.nextId++, type: 'face', name: 'Face', hp: faceHp, maxHp: faceHp, radius: CFG.CRAB_FACE_RADIUS,
    score: CFG.CRAB_FACE_SCORE, salvage: CFG.SALVAGE.face, amp: 1,
    s: lens.s, x: lens.x, y: lens.y, ps: lens.s, px: lens.x, py: lens.y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
  };
  c.parts = c.claws.slice();
  c.bars = c.claws.slice();
  sim.lines = [];
  sim.arenaObstacles = a.cover.slice();
  place(sim, c, 0);
  for (const e of c.claws) { Object.assign(e.tip, e.want); clawLimbs(e); e.ps = e.s; e.px = e.x; e.py = e.y; }
  return c;
}

// --- Where it is ------------------------------------------------------------------

// The shell, the lens and where each claw is wanted, from where it stands.
function place(sim, c, dt) {
  const h = c.hull;
  c.s = h.s; c.x = h.x; c.y = h.y;
  if (dt > 0) { c.vs = (c.s - c.ps) / dt; c.vx = (c.x - c.px) / dt; c.vy = (c.y - c.py) / dt; }
  h.vs = c.vs; h.vx = c.vx; h.vy = c.vy;
  const f = c.face, was = { s: f.s, x: f.x, y: f.y };
  onShell(h, CFG.CRAB_LENS, f);
  f.ps = was.s; f.px = was.x; f.py = was.y;
  if (dt > 0) { f.vs = (f.s - was.s) / dt; f.vx = (f.x - was.x) / dt; f.vy = (f.y - was.y) / dt; }
  for (const e of c.claws) {
    if (e.gone) continue;
    onShell(h, at(e, 0), e.root);
    wantClaw(sim, c, e);
  }
}

// Where a claw's tip is wanted, by what it is doing: held up in front of its
// face, turned on what its line is following, out wide for the scissors, drawn
// back for a snap, or out where it snapped.
const AIM = pt();
function wantClaw(sim, c, e) {
  const w = e.want, r = e.root;
  e.quick = false;
  const toward = (q, len = CLAW_LEN) => {
    const ds = q.s - r.s, dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(ds, dx, dy) || 1;
    w.s = r.s + ds / d * len; w.x = r.x + dx / d * len; w.y = r.y + dy / d * len;
  };
  if (e.stuck > 0) return;                          // out where it snapped
  const m = c.mark;
  if (m && m.claw === e) {
    if (c.act === 'windup') toward(m, CLAW_LEN * 0.55);
    else { w.s = m.s; w.x = m.x; w.y = m.y; e.quick = true; }
    return;
  }
  const L = c.lines.find((q) => q.of === e);
  if (L && L.kind === 'scissor') {
    // Out to the side, level with the plane, the way its beam points.
    const up = clamp(c.cut.y - r.y, -CLAW_LEN * 0.85, CLAW_LEN * 0.85), out = Math.sqrt(CLAW_LEN * CLAW_LEN - up * up);
    w.s = r.s + Math.cos(L.angle) * out; w.x = r.x + Math.sin(L.angle) * out; w.y = r.y + up;
    return;
  }
  if (L && L.state !== 'fire') { AIM.s = L.ts; AIM.x = L.tx; AIM.y = L.ty; toward(AIM); return; }
  if (L) return;                                    // held where it fired
  onShell(c.hull, at(e, 1), w);
}

// The tip goes where it is wanted, no faster than a claw can be moved.
function moveClaw(e, dt) {
  const ds = e.want.s - e.tip.s, dx = e.want.x - e.tip.x, dy = e.want.y - e.tip.y, d = Math.hypot(ds, dx, dy);
  const most = (e.quick ? CFG.CRAB_CLAW_SNAP : CFG.CRAB_CLAW_SPEED) * dt;
  if (d <= most) Object.assign(e.tip, e.want);
  else { e.tip.s += ds / d * most; e.tip.x += dx / d * most; e.tip.y += dy / d * most; }
  // Its length is the claw's, whatever the tip was asked: from its shoulder.
  const ls = e.tip.s - e.root.s, lx = e.tip.x - e.root.x, ly = e.tip.y - e.root.y, l = Math.hypot(ls, lx, ly) || 1;
  const most2 = CLAW_LEN * 1.25;
  if (l > most2) { e.tip.s = e.root.s + ls / l * most2; e.tip.x = e.root.x + lx / l * most2; e.tip.y = e.root.y + ly / l * most2; }
}
function clawLimbs(e) {
  const ls = e.tip.s - e.root.s, lx = e.tip.x - e.root.x, ly = e.tip.y - e.root.y, l = Math.hypot(ls, lx, ly) || 1, k = 6 / l;
  e.pincer.s = e.tip.s - ls * k; e.pincer.x = e.tip.x - lx * k; e.pincer.y = e.tip.y - ly * k;
  // Aimed at on the pincer.
  e.s = e.pincer.s; e.x = e.pincer.x; e.y = e.pincer.y;
}

// --- How it moves ---------------------------------------------------------------------

// Turn the shell towards a heading, no further than `most` radians this step.
function face(c, to, most) {
  const h = c.hull, was = Math.atan2(h.hx, h.hs);
  const t = { s: h.hs, x: h.hx };
  turn(t, Math.cos(to), Math.sin(to), most);
  h.hs = t.s; h.hx = t.x;
  return wrap(Math.atan2(h.hx, h.hs) - was);
}

// Go the way (ws, wx) asks, flat, at no more than it can along its width and
// forward and back, on its own terms; and stay in the room, out of the cover.
function walk(sim, c, ws, wx, dt) {
  const h = c.hull;
  const wf = ws * h.hs + wx * h.hx, wr = wx * h.hs - ws * h.hx;
  const lf = clamp(wf, -CFG.CRAB_FORE, CFG.CRAB_FORE), lr = clamp(wr, -CFG.CRAB_SIDE, CFG.CRAB_SIDE);
  const k = CFG.CRAB_GRIP * dt;
  c.lv += clamp(lf - c.lv, -k, k); c.rv += clamp(lr - c.rv, -k, k);
  h.s += (h.hs * c.lv - h.hx * c.rv) * dt; h.x += (h.hx * c.lv + h.hs * c.rv) * dt;
  keepIn(sim, c);
}
// Its middle, or anywhere it might go (q), kept where the whole of it fits.
function keepIn(sim, c, h = c.hull) {
  const a = sim.stage.arena, B = CFG.CRAB_BODY;
  for (const o of sim.arenaObstacles) {
    const ns = clamp(h.s, o.s0, o.s1), nx = clamp(h.x, o.x0, o.x1), ds = h.s - ns, dx = h.x - nx, d = Math.hypot(ds, dx);
    if (d >= B) continue;
    if (d > 1e-6) { h.s = ns + ds / d * B; h.x = nx + dx / d * B; }
    else h.s = o.s0 - B;
  }
  const ds = h.s - a.cs, dx = h.x - a.cx, d = Math.hypot(ds, dx), most = Math.min(CFG.CRAB_ROAM, a.radius - B - 2);
  if (d > most) { h.s = a.cs + ds / d * most; h.x = a.cx + dx / d * most; }
}

// Can its claws, or its guns, be turned on q? Not behind it.
export function bears(c, q) {
  return Math.abs(wrap(bearing(c.hull, q) - Math.atan2(c.hull.hx, c.hull.hs))) <= CFG.CRAB_ARC;
}

// --- What it can see -------------------------------------------------------------------

// Is there anything solid between these two? Cover only: the shell is no shelter.
const LINE = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0 };
function covered(cover, a, b) {
  const ds = b.s - a.s, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(ds, dx, dy);
  if (d < 1e-6) return false;
  LINE.s = a.s; LINE.x = a.x; LINE.y = a.y; LINE.ds = ds / d; LINE.dx = dx / d; LINE.dy = dy / d;
  return beamLength(cover, LINE, d) < d;
}

// Where its lens is: the middle of its face.
export const lensOf = (c, out = pt()) => onShell(c.hull, CFG.CRAB_LENS, out);

// Can the lens see q (the mech, unless it says)? The one test the second phase
// stands on: whether anything solid is between the lens and q's middle. The
// drawing (art/core.js) and the HUD's box ask it too.
const LENS = pt();
export function seen(sim, c = sim.boss || sim.leaving, q = sim.player) {
  return !covered(sim.arenaObstacles, lensOf(c, LENS), q);
}

// The cover that stops a line first, if any, and how far along it that is.
function firstBox(cover, L, most) {
  let best = null, len = most;
  for (const o of cover) {
    const d = beamLength([o], L, len);
    if (d < len) { len = d; best = o; }
  }
  return { box: best, len };
}

// How far a line from (s, x, y) the way (ds, dx, dy) goes: to the floor, the
// roof or the wall, whichever is first (open); and to the cover as well (reach).
function open(sim, L, most) {
  const a = sim.stage.arena;
  let len = most;
  if (L.dy < -1e-6) len = Math.min(len, (L.y - a.floorY) / -L.dy);
  if (L.dy > 1e-6) len = Math.min(len, (a.topY - L.y) / L.dy);
  const fl = Math.hypot(L.ds, L.dx);
  if (fl > 1e-6) {
    const us = L.ds / fl, ux = L.dx / fl, os = L.s - a.cs, ox = L.x - a.cx, b = os * us + ox * ux, q = os * os + ox * ox - a.radius * a.radius;
    len = Math.min(len, (-b + Math.sqrt(Math.max(0, b * b - q))) / fl);
  }
  return Math.max(0, len);
}
const reach = (sim, L, most = CFG.CRAB_SCISSOR_REACH) => beamLength(sim.arenaObstacles, L, open(sim, L, most));

// --- Its attacks ------------------------------------------------------------------------

const live = (c) => c.claws.filter((e) => !e.gone);
const rests = (sim, c) => (c.phase === 2 ? CFG.CRAB_FACE_REST : CFG.CRAB_REST);
function rest(sim, c, more = 0) {
  c.act = 'rest'; c.attack = null; c.charge = 0;
  c.actT = between(c, rests(sim, c)) * sim.pace * (c.phase === 1 && live(c).length < 2 ? CFG.CRAB_ONE_CLAW : 1) + more;
}
// What it was making is lost: a claw has gone.
function breakOff(sim, c) {
  for (const L of c.lines) dropLine(sim, L);
  c.lines = []; c.cut = null; c.mark = null;
  rest(sim, c);
}
function dropLine(sim, L) {
  const i = sim.lines.indexOf(L);
  if (i >= 0) sim.lines.splice(i, 1);
}

// The next of them begins: its warning, for `time` seconds.
function begin(sim, c, attack, time = CFG.CRAB_WINDUP[attack] || 0) {
  const p = sim.player;
  c.attack = attack; c.act = 'windup'; c.charge = 0;
  c.actT = c.windup = time;
  if (attack === 'lasers') {
    // The nearer claw first, at the mech; the other after it, where the mech will be.
    const claws = live(c).sort((m, n) => dist(m.tip, p) - dist(n.tip, p));
    claws.forEach((e, i) => {
      const L = { claw: true, kind: 'laser', of: e, state: 'aim', t: time + i * CFG.CRAB_LASER_AGAIN, lead: i, burn: 0, hit: false,
        s: e.tip.s, x: e.tip.x, y: e.tip.y, ds: 1, dx: 0, dy: 0, len: 0, ts: p.s, tx: p.x, ty: p.y };
      c.lines.push(L); sim.lines.push(L);
    });
  } else if (attack === 'scissors') {
    const claws = live(c);
    c.cut = { y: p.y, k: 0, locked: false, hit: false, one: claws.length === 1 };
    for (const e of claws) {
      const L = { claw: true, kind: 'scissor', of: e, state: 'aim', angle: 0, s: e.tip.s, x: e.tip.x, y: e.tip.y, ds: 1, dx: 0, dy: 0, len: 0 };
      c.lines.push(L); sim.lines.push(L);
    }
    aimScissors(sim, c);
  } else if (attack === 'snap') {
    const e = c.snapWith;
    c.mark = { s: p.s, x: p.x, y: p.y, locked: false, claw: e };
    reachMark(c);
  } else if (attack === 'scuttle') {
    c.act = 'attack';
    goSomewhere(sim, c, CFG.CRAB_SCUTTLE_TIME);
  } else if (attack === 'mites') {
    c.act = 'attack'; c.actT = 1.2;
    flight(sim, c);
  } else if (attack === 'beam') {
    c.act = 'attack';
    gather(sim, c, CFG.CRAB_GATHER);
  }
  if (c.act === 'windup') sim.events.push({ type: 'windup', attack, time, s: c.s, x: c.x, y: c.y, crab: true });
}

// The snap's mark is no further from the claw's shoulder than it can reach.
function reachMark(c) {
  const m = c.mark, r = m.claw.root, ds = m.s - r.s, dx = m.x - r.x, dy = m.y - r.y, d = Math.hypot(ds, dx, dy), most = CFG.CRAB_SNAP_REACH;
  if (d > most) { m.s = r.s + ds / d * most; m.x = r.x + dx / d * most; m.y = r.y + dy / d * most; }
}

// What it does next, with its claws: the snap, for a mech come in close to
// one; else the next in turn, if its claws can be brought to bear.
function chooseClaw(sim, c) {
  const p = sim.player;
  if (!bears(c, p)) return null;
  const near = live(c).filter((e) => dist(e.tip, p) < CFG.CRAB_SNAP_NEAR).sort((m, n) => dist(m.tip, p) - dist(n.tip, p))[0];
  if (near) { c.snapWith = near; return 'snap'; }
  return CFG.CRAB_ATTACKS[c.turn++ % CFG.CRAB_ATTACKS.length];
}

// The claws' lines: each follows its mark (the mech, or where it will be),
// locks, and is fired down. One that has fired burns for a moment.
function stepLasers(sim, c, dt) {
  const p = sim.player;
  for (const L of c.lines) {
    if (L.kind !== 'laser') continue;
    const e = L.of;
    L.t -= dt;
    if (L.state === 'aim') {
      const ahead = L.lead ? CFG.CRAB_LASER_LOCK : 0;
      L.ts = p.s + p.vs * ahead; L.tx = p.x + p.vx * ahead; L.ty = p.y + (p.power ? p.vy : 0) * ahead;
      if (L.t <= CFG.CRAB_LASER_LOCK) { L.state = 'lock'; sim.events.push({ type: 'clawlock', s: e.tip.s, x: e.tip.x, y: e.tip.y }); }
    } else if (L.state === 'lock' && L.t <= 0) {
      L.state = 'fire'; L.burn = CFG.CRAB_LASER_TIME;
      sim.events.push({ type: 'clawfire', s: e.tip.s, x: e.tip.x, y: e.tip.y });
    }
    if (L.state !== 'fire') {
      // From the tip, at its mark.
      L.s = e.tip.s; L.x = e.tip.x; L.y = e.tip.y;
      const ds = L.ts - L.s, dx = L.tx - L.x, dy = L.ty - L.y, d = Math.hypot(ds, dx, dy) || 1;
      if (L.state === 'aim') { L.ds = ds / d; L.dx = dx / d; L.dy = dy / d; }
      L.len = reach(sim, L);
      continue;
    }
    L.len = reach(sim, L);
    if (!L.hit && safe(p) && sim.state === 'play' && beamDistance(L, p) < CFG.CRAB_LASER_RADIUS + CFG.PLAYER_HIT) { L.hit = true; hurt(sim, CFG.CRAB_LASER_DAMAGE, 'beam'); }
    L.burn -= dt;
    if (L.burn <= 0) L.state = 'done';
  }
  for (const L of c.lines.filter((q) => q.state === 'done')) { dropLine(sim, L); c.lines.splice(c.lines.indexOf(L), 1); }
}

// The scissors: each beam level, from its claw's tip, at an angle that closes
// on the mech from its own side (or, with one claw, sweeps across it).
function aimScissors(sim, c) {
  const p = sim.player, cut = c.cut;
  for (const L of c.lines) {
    if (L.kind !== 'scissor') continue;
    const e = L.of, to = bearing(e.tip, p), side = e.side;
    const k = cut.k, wide = CFG.CRAB_SCISSOR_OPEN;
    L.angle = cut.one ? to + side * wide * (1 - 2 * k) : to + side * wide * (1 - k);
    L.s = e.tip.s; L.x = e.tip.x; L.y = cut.y;
    L.ds = Math.cos(L.angle); L.dx = Math.sin(L.angle); L.dy = 0;
    L.len = reach(sim, L);
  }
}
function stepScissors(sim, c, dt) {
  const cut = c.cut, p = sim.player, a = sim.stage.arena;
  if (!cut) return;
  if (c.act === 'windup') {
    // The plane is the mech's height, as high or low as the claws can be turned,
    // until just before they fire.
    if (c.actT > CFG.CRAB_LASER_LOCK) {
      const r = live(c)[0].root.y;
      cut.y = clamp(p.y, Math.max(a.floorY + 2, r - CLAW_LEN * 0.85), r + CLAW_LEN * 0.85);
    } else if (!cut.locked) { cut.locked = true; for (const L of c.lines) L.state = 'lock'; sim.events.push({ type: 'scissorlock', y: cut.y }); }
  } else {
    cut.k = Math.min(1, cut.k + dt / (CFG.CRAB_SCISSOR_TIME * (cut.one ? 1.4 : 1)));
    for (const L of c.lines) L.state = 'fire';
  }
  aimScissors(sim, c);
  if (c.act !== 'attack') return;
  for (const L of c.lines) {
    if (cut.hit || !safe(p) || sim.state !== 'play') break;
    if (beamDistance(L, p) < CFG.CRAB_SCISSOR_RADIUS + CFG.PLAYER_HIT) { cut.hit = true; hurt(sim, CFG.CRAB_SCISSOR_DAMAGE, 'beam'); }
  }
  if (cut.k < 1) return;
  for (const L of c.lines) dropLine(sim, L);
  c.lines = []; c.cut = null;
  rest(sim, c);
}

// The snap: the mark follows the mech until it locks; then the claw goes out and
// shuts there.
function stepSnap(sim, c) {
  const m = c.mark, p = sim.player;
  if (!m) return;
  if (c.act === 'windup') {
    if (c.actT > CFG.CRAB_SNAP_LOCK) { m.s = p.s; m.x = p.x; m.y = p.y; reachMark(c); }
    else if (!m.locked) { m.locked = true; sim.events.push({ type: 'snaplock', s: m.s, x: m.x, y: m.y }); }
    return;
  }
  // It has shut.
  const e = m.claw;
  Object.assign(e.tip, { s: m.s, x: m.x, y: m.y }); Object.assign(e.want, e.tip);
  e.stuck = CFG.CRAB_SNAP_STUCK;
  sim.events.push({ type: 'snap', s: m.s, x: m.x, y: m.y });
  if (safe(p) && sim.state === 'play' && dist(p, m) < CFG.CRAB_SNAP_RADIUS) hurt(sim, CFG.CRAB_SNAP_DAMAGE, 'snap');
  c.mark = null;
  rest(sim, c);
}

// One shot from the guns round the lens, at where the mech will be if it flies
// straight on; every other one not led.
const GUN = pt();
function fireGun(sim, c) {
  const p = sim.player, v = CFG.CRAB_SHOT_SPEED, lead = c.shotsLeft % 2 === 0 ? 1 : 0.3;
  const { s, x, y } = onShell(c.hull, CFG.CRAB_GUNS[c.fired++ % CFG.CRAB_GUNS.length], GUN);
  let t = 0;
  for (let i = 0; i < 3; i++) t = Math.hypot(p.s + p.vs * t - s, p.x + p.vx * t - x, p.y + p.vy * t - y) / v;
  const ds = p.s + p.vs * t * lead - s, dx = p.x + p.vx * t * lead - x, dy = p.y + p.vy * t * lead - y, d = Math.hypot(ds, dx, dy) || 1;
  sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: ds / d * v, vx: dx / d * v, vy: dy / d * v, life: 4 });
  sim.events.push({ type: 'efire', s, x, y });
}

// The scuttle: across the room to somewhere else, round from where it is.
function goSomewhere(sim, c, time) {
  const a = sim.stage.arena, h = c.hull, p = sim.player;
  const from = Math.hypot(h.s - a.cs, h.x - a.cx) > 10 ? Math.atan2(h.x - a.cx, h.s - a.cs) : bearing(p, h);
  const way = draw(c) < 0.5 ? -1 : 1, round = between(c, CFG.CRAB_SCUTTLE) * Math.PI / 180;
  const most = Math.min(CFG.CRAB_ROAM, a.radius - CFG.CRAB_BODY - 2);
  for (let i = 0; i < 8; i++) {
    const turnBy = (i % 2 ? -way : way) * round * (1 - 0.12 * (i >> 1)), r = most * (0.3 + 0.55 * draw(c)), ang = from + turnBy;
    const goal = { s: a.cs + Math.cos(ang) * r, x: a.cx + Math.sin(ang) * r };
    keepIn(sim, c, goal);
    if (flat(goal, h) < 35 || flat(goal, p) < CFG.CRAB_BODY + 12) continue;
    c.goal = goal; c.goalT = time;
    sim.events.push({ type: 'scuttle', s: h.s, x: h.x, y: h.y });
    return;
  }
  c.goal = null; c.goalT = 0;
}

// --- The great laser --------------------------------------------------------------------

function gather(sim, c, time) {
  const L = lensOf(c);
  c.laser = { state: 'gather', t: time, time, k: 0, s: L.s, x: L.x, y: L.y, ds: 1, dx: 0, dy: 0, len: 0, hit: false, burnt: [] };
  c.face.amp = CFG.CRAB_LIT;
  sim.events.push({ type: 'gather', time, s: L.s, x: L.x, y: L.y, again: c.again });
}

function stepLaser(sim, c, dt) {
  const z = c.laser, p = sim.player;
  if (!z) return;
  lensOf(c, z);
  const ds = p.s - z.s, dx = p.x - z.x, dy = p.y - z.y, d = Math.hypot(ds, dx, dy) || 1;
  z.ds = ds / d; z.dx = dx / d; z.dy = dy / d;
  const hit = firstBox(sim.arenaObstacles, z, open(sim, z, 400));
  z.len = hit.len;
  z.t -= dt;
  if (z.state === 'gather') {
    z.k = clamp(1 - z.t / z.time, 0, 1);
    if (z.t > 0) return;
    z.state = 'fire'; z.t = CFG.CRAB_BEAM_TIME;
    sim.events.push({ type: 'greatlaser', s: z.s, x: z.x, y: z.y });
    return;
  }
  // It burns. What it sees loses three hull, once; what stopped it short of the
  // mech, if a rod, will fall.
  if (!seen(sim, c)) { if (hit.box && hit.box.rod !== undefined && !z.burnt.includes(hit.box.rod)) z.burnt.push(hit.box.rod); }
  else if (!z.hit && sim.state === 'play') { z.hit = true; hurt(sim, CFG.CRAB_BEAM_DAMAGE, 'laser', true); }
  if (z.t > 0) return;
  // Spent: it has burnt for all its time. seen: whether it saw the mech;
  // rods: how many rods stood it.
  sim.events.push({ type: 'laserdone', s: z.s, x: z.x, y: z.y, seen: z.hit, rods: z.burnt.length, again: c.again });
  // The rods that stood it fall.
  for (const rod of z.burnt) {
    const box = sim.arenaObstacles.find((o) => o.rod === rod);
    if (!box) continue;
    const s = (box.s0 + box.s1) / 2, x = (box.x0 + box.x1) / 2;
    sim.arenaObstacles = sim.arenaObstacles.filter((o) => o !== box);
    c.felled.push({ rod, s, x, way: Math.atan2(x - z.x, s - z.s), t: 0 });
    sim.events.push({ type: 'rodfall', rod, s, x, y: box.y1 });
  }
  c.laser = null;
  c.face.amp = 1;
  // Below a third, the second of two.
  if (!c.again && c.face.hp <= c.face.maxHp * CFG.CRAB_TWICE) {
    c.again = true;
    c.attack = 'again'; c.act = 'attack';
    goSomewhere(sim, c, CFG.CRAB_TWICE_SCUTTLE);
    c.actT = CFG.CRAB_TWICE_SCUTTLE;
    return;
  }
  c.again = false;
  rest(sim, c);
}

// While the lens is lit the shell is live: what lands on it is thrown off.
function stepShell(sim, c) {
  const p = sim.player;
  if (!c.laser || !p.riding) return;
  const ds = p.s - c.hull.s, dx = p.x - c.hull.x, d = Math.hypot(ds, dx) || 1;
  const [out, up] = CFG.CRAB_SHELL_THROW;
  p.vs = ds / d * out; p.vx = dx / d * out; p.vy = up;
  p.riding = false; p.grounded = false;
  sim.events.push({ type: 'shellthrow', s: p.s, x: p.x, y: p.y });
  if (p.inv <= 0 && sim.state === 'play') hurt(sim, CFG.CRAB_SHELL_DAMAGE, 'shell');
}

// --- A claw lost ----------------------------------------------------------------------

// Where a claw thrown from `from` comes down: 50 to 70 from the crab, out to its
// side, clear of the wall, the cover, the well and the other claw. A block,
// lying along whichever way it was thrown nearer.
function landing(sim, c, e) {
  const a = sim.stage.arena, h = c.hull, [hl, hw, tall] = CFG.CRAB_FALLEN;
  const out = Math.atan2(e.root.x - h.x, e.root.s - h.s), [near, far] = CFG.CRAB_THROW;
  const tries = [];
  for (const dr of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75, 2.1, -2.1, 2.5, -2.5, Math.PI]) {
    for (const k of [0.5, 0.2, 0.8, 0, 1]) tries.push([out + dr, near + (far - near) * k]);
  }
  for (const [ang, r] of tries) {
    const s = h.s + Math.cos(ang) * r, x = h.x + Math.sin(ang) * r, along = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang));
    const box = { kind: 'box', s0: s - (along ? hl : hw), s1: s + (along ? hl : hw), x0: x - (along ? hw : hl), x1: x + (along ? hw : hl), y0: a.floorY, y1: a.floorY + tall, name: 'claw', claw: e.side, along };
    const corners = [[box.s0, box.x0], [box.s0, box.x1], [box.s1, box.x0], [box.s1, box.x1]];
    if (corners.some(([qs, qx]) => Math.hypot(qs - a.cs, qx - a.cx) > a.radius - 8)) continue;
    if (Math.hypot(s - a.cs, x - a.cx) < CFG.CRAB_BODY + 18) continue;        // the well: it backs onto that
    const taken = [...sim.arenaObstacles, ...c.thrown.map((q) => q.box)];
    if (taken.some((o) => box.s0 < o.s1 + 6 && box.s1 > o.s0 - 6 && box.x0 < o.x1 + 6 && box.x1 > o.x0 - 6)) continue;
    return { s, x, box };
  }
  return null;
}

function lose(sim, c, e) {
  e.gone = true; e.flash = 0;
  c.parts = c.parts.filter((q) => q !== e);
  sim.lines = sim.lines.filter((L) => L.of !== e);
  const left = live(c).length;
  // What it was making is lost, whichever claw was making it.
  breakOff(sim, c);
  const land = landing(sim, c, e);
  sim.events.push({ type: 'clawoff', s: e.s, x: e.x, y: e.y, left, name: e.name });
  if (land) {
    c.thrown.push({ side: e.side, from: { s: e.pincer.s, x: e.pincer.x, y: e.pincer.y }, s: land.s, x: land.x, t: CFG.CRAB_THROW_TIME, box: land.box, along: land.box.along });
    sim.events.push({ type: 'clawthrown', s: land.s, x: land.x, time: CFG.CRAB_THROW_TIME });
  }
  if (left) return;
  // Both gone: it backs onto the well.
  c.ai = 'shift';
  c.act = 'rest'; c.actT = 1e9;
  sim.events.push({ type: 'crabshift', s: c.s, x: c.x, y: c.y });
}

// Those in the air come down, crush what is under them, and lie there.
function stepThrown(sim, c, dt) {
  const p = sim.player, R = CFG.PLAYER_RADIUS;
  for (let i = c.thrown.length - 1; i >= 0; i--) {
    const q = c.thrown[i], o = q.box;
    q.t -= dt;
    if (q.t > 0) continue;
    c.thrown.splice(i, 1);
    c.fallen.push(o);
    sim.arenaObstacles = [...sim.arenaObstacles, o];
    const under = p.s > o.s0 - R && p.s < o.s1 + R && p.x > o.x0 - R && p.x < o.x1 + R && p.y < o.y1 + CFG.ARENA_STAND + 1;
    if (under && p.inv <= 0 && sim.state === 'play') hurt(sim, CFG.CRAB_FALL_DAMAGE, 'crush');
    sim.events.push({ type: 'clawland', s: q.s, x: q.x, y: o.y1, under });
    dropPickup(sim, 'repair', q.s, q.x, o.y1 + CFG.ARENA_STAND, 0);
  }
}

// --- The mites -------------------------------------------------------------------------

// A flight of them: as many as there is room for, three at most.
function flight(sim, c) {
  const n = Math.min(CFG.CRAB_MITES, CFG.CRAB_MITES_MOST - c.mites.length - c.queue.length);
  for (let i = 0; i < n; i++) c.queue.push({ at: i * 0.3, hatch: c.hatch++ % CFG.CRAB_HATCHES.length });
  c.queueT = 0;
  if (n > 0) sim.events.push({ type: 'hatches', n, s: c.s, x: c.x, y: c.y + HU });
}

function loose(sim, c, q) {
  const at = onShell(c.hull, CFG.CRAB_HATCHES[q.hatch]);
  const out = Math.atan2(at.x - c.hull.x, at.s - c.hull.s);
  const e = {
    id: sim.nextId++, type: 'flyer', mite: true, name: 'Mite', hp: CFG.CRAB_MITE_HP, radius: CFG.FLYER_RADIUS,
    score: CFG.KILL_SCORE, salvage: CFG.SALVAGE.flyer, pace: sim.pace,
    s: at.s, x: at.x, y: at.y, ps: at.s, px: at.x, py: at.y, vs: Math.cos(out) * 14, vx: Math.sin(out) * 14, vy: 24, flash: 0, fireCd: 0,
    slot: c.made++, state: 'out', t: 0,
    keep: CFG.CRAB_MITE_RANGE[0] + (CFG.CRAB_MITE_RANGE[1] - CFG.CRAB_MITE_RANGE[0]) * draw(c), lift: draw(c), ph: draw(c) * TAU,
  };
  variant(sim, e);
  e.maxHp = e.hp;
  sim.enemies.push(e);
  c.mites.push(e);
  c.parts.push(e);
  sim.events.push({ type: 'miteout', s: e.s, x: e.x, y: e.y });
}

function stepMites(sim, c, dt) {
  const p = sim.player, a = sim.stage.arena;
  // Those shot down are gone.
  if (c.mites.some((e) => !sim.enemies.includes(e))) {
    c.mites = c.mites.filter((e) => sim.enemies.includes(e));
    c.parts = c.parts.filter((e) => !e.mite || c.mites.includes(e));
  }
  // With its claws they come on a clock of their own.
  if (c.ai === 'fight' || c.ai === 'shift') {
    c.miteT -= dt;
    if (c.miteT <= 0) { flight(sim, c); c.miteT = CFG.CRAB_MITE_EVERY * sim.pace; }
  }
  if (c.queue.length) {
    c.queueT = (c.queueT || 0) + dt;
    while (c.queue.length && c.queue[0].at <= c.queueT) loose(sim, c, c.queue.shift());
  }
  // Their stations: round the mech; while the lens gathers and burns, on the far
  // side of it from the lens, whatever it is behind.
  const z = c.laser, dark = z ? Math.atan2(p.x - z.x, p.s - z.s) : 0;
  c.round += CFG.CRAB_MITE_ROUND * dt;
  const lo = a.floorY + 6, hi = a.topY - 6, most = a.radius - 8, n = c.mites.length;
  c.mites.forEach((e, i) => {
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    let ws, wx, wy;
    if (e.state === 'out') {
      ws = e.vs * (1 - ease(2, dt)); wx = e.vx * (1 - ease(2, dt)); wy = e.vy * (1 - ease(1.5, dt));
      e.vs = ws; e.vx = wx; e.vy = wy;
      if (e.t > 0.7) e.state = 'fly';
    } else {
      const turnTo = z ? dark + (i - (n - 1) / 2) * 0.5 : c.round + (i * TAU) / Math.max(1, n) + 0.3 * Math.sin(e.t * 0.7 + e.ph);
      let ts = p.s + Math.cos(turnTo) * e.keep * (z ? 0.6 : 1), tx = p.x + Math.sin(turnTo) * e.keep * (z ? 0.6 : 1);
      const cs = ts - a.cs, cx = tx - a.cx, cd = Math.hypot(cs, cx);
      if (cd > most) { ts = a.cs + cs / cd * most; tx = a.cx + cx / cd * most; }
      const ty = clamp(p.y + 3 + 8 * e.lift + 2.5 * Math.sin(e.t * 1.1 + e.ph), lo, hi);
      ws = (ts - e.s) * 1.6; wx = (tx - e.x) * 1.6; wy = (ty - e.y) * 1.6;
      const wl = Math.hypot(ws, wx, wy), top = CFG.CRAB_MITE_SPEED;
      if (wl > top) { ws *= top / wl; wx *= top / wl; wy *= top / wl; }
      const k = ease(3, dt);
      e.vs += (ws - e.vs) * k; e.vx += (wx - e.vx) * k; e.vy += (wy - e.vy) * k;
    }
    e.s += e.vs * dt; e.x += e.vx * dt; e.y += e.vy * dt;
    // Not into the cover, nor the shell, nor out of the room.
    solid(e, a, sim.arenaObstacles);
    if (inFootprint(c.hull, e, 3) && e.y < c.hull.y + HU + 3) e.y = c.hull.y + HU + 3;
    e.y = clamp(e.y, lo, hi);
    const ds = e.s - a.cs, dx = e.x - a.cx, d = Math.hypot(ds, dx);
    if (d > most) { e.s = a.cs + ds / d * most; e.x = a.cx + dx / d * most; }
  });
  // One shot at a time, across them all; none while the lens gathers.
  c.miteFire -= dt;
  if (c.miteFire > 0 || !n || (z && z.state === 'gather')) return;
  for (let i = 0; i < n; i++) {
    const e = c.mites[(c.miteN + i) % n];
    if (e.state !== 'fly' || dist(e, p) > 90 || hullBetween(c.hull, e, p) || !clearLine(sim.arenaObstacles, e, p)) continue;
    c.miteN = (c.miteN + i + 1) % n;
    const v = CFG.CRAB_MITE_SHOT, lead = e.lead ?? 0.5;
    let t = dist(e, p) / v;
    t = Math.hypot(p.s + p.vs * t * lead - e.s, p.x + p.vx * t * lead - e.x, p.y + p.vy * t * lead - e.y) / v;
    const ds = p.s + p.vs * t * lead - e.s, dx = p.x + p.vx * t * lead - e.x, dy = p.y + p.vy * t * lead - e.y, d = Math.hypot(ds, dx, dy) || 1;
    sim.eShots.push({ s: e.s, x: e.x, y: e.y, ps: e.s, px: e.x, py: e.y, vs: ds / d * v, vx: dx / d * v, vy: dy / d * v, life: 3 });
    sim.events.push({ type: 'efire', s: e.s, x: e.x, y: e.y, mite: true });
    c.miteFire = CFG.CRAB_MITE_GAP;                 // at every threat
    return;
  }
  c.miteFire = 0.15;
}

// --- The fight ---------------------------------------------------------------------------

function stepAttacks(sim, c, dt) {
  const p = sim.player;
  c.actT -= dt;
  if (c.act === 'rest') {
    if (c.actT > 0) return;
    if (c.phase === 1) {
      const next = chooseClaw(sim, c);
      if (!next) { c.actT = 0.3; return; }            // the mech is behind it
      begin(sim, c, next);
      return;
    }
    let next = CFG.CRAB_FACE_ATTACKS[c.turn++ % CFG.CRAB_FACE_ATTACKS.length];
    if (next === 'volley' && !bears(c, p)) next = CFG.CRAB_FACE_ATTACKS[c.turn++ % CFG.CRAB_FACE_ATTACKS.length];
    if (next === 'mites' && c.mites.length + c.queue.length >= CFG.CRAB_MITES_MOST) next = CFG.CRAB_FACE_ATTACKS[c.turn++ % CFG.CRAB_FACE_ATTACKS.length];
    begin(sim, c, next);
    return;
  }
  if (c.act === 'windup') {
    c.charge = 1 - Math.max(0, c.actT) / c.windup;
    if (c.actT > 0) return;
    c.act = 'attack';
    if (c.attack === 'volley') { c.shotsLeft = CFG.CRAB_VOLLEY + Math.floor(over(sim) / CFG.THREAT_BOSS_VOLLEY); c.shotCd = 0; }
    else if (c.attack === 'scissors') sim.events.push({ type: 'scissors', s: c.s, x: c.x, y: c.cut.y });
    return;
  }
  c.charge = 1;
  if (c.attack === 'lasers') { if (!c.lines.length) rest(sim, c); return; }
  if (c.attack === 'volley') {
    if (!bears(c, p)) { rest(sim, c); return; }
    c.shotCd -= dt;
    if (c.shotCd > 0) return;
    fireGun(sim, c);
    c.shotCd += CFG.CRAB_VOLLEY_GAP;
    if (--c.shotsLeft <= 0) rest(sim, c);
    return;
  }
  if (c.attack === 'mites') { if (c.actT <= 0) rest(sim, c); return; }
  if (c.attack === 'scuttle') { if (!c.goal) rest(sim, c); return; }
  if (c.attack === 'again') {
    // The second beam: it gathers again from wherever the scuttle got it.
    if (c.actT > 0 && c.goal) return;
    c.goal = null;
    c.attack = 'beam';
    gather(sim, c, CFG.CRAB_TWICE_GATHER);
  }
}

// Where it goes, and which way it turns, by what it is doing.
function steer(sim, c, dt) {
  const p = sim.player, a = sim.stage.arena, h = c.hull;
  const toMech = bearing(h, p);
  // A snap pins it, from the moment its mark locks until the claw is free
  // again: it neither turns nor walks, so the claw reaches where it marked.
  const pinned = (c.mark && c.mark.locked) || c.claws.some((e) => !e.gone && e.stuck > 0);
  let spin = 0;
  if (c.laser) spin = face(c, toMech, CFG.CRAB_GATHER_TURN * dt);
  else if (!pinned) spin = face(c, toMech, CFG.CRAB_TURN * dt);
  h.spin = dt > 0 ? spin / dt : 0;
  if (c.ai === 'shift') {
    // Back onto the well: straight there.
    const ds = a.cs - h.s, dx = a.cx - h.x, d = Math.hypot(ds, dx), go = Math.min(d, CFG.CRAB_BACK * dt);
    if (d > 1e-6) { h.s += ds / d * go; h.x += dx / d * go; }
    c.lv = c.rv = 0;
    return;
  }
  if (c.ai !== 'fight' && !c.goal) { c.lv *= 1 - ease(6, dt); c.rv *= 1 - ease(6, dt); return; }
  if (c.laser) { walk(sim, c, 0, 0, dt); return; }
  if (c.goal) {
    c.goalT -= dt;
    const ds = c.goal.s - h.s, dx = c.goal.x - h.x, d = Math.hypot(ds, dx);
    if (d < 3 || c.goalT <= 0) { c.goal = null; walk(sim, c, 0, 0, dt); return; }
    const k = Math.min(1, d / 10) * CFG.CRAB_SIDE;
    walk(sim, c, ds / d * k, dx / d * k, dt);
    return;
  }
  // With its claws: along its width to bring the mech in front of it, and
  // forward or back to keep it at its range.
  const [f, r] = local(h, p), d = Math.hypot(f, r);
  const wr = clamp(r * 1.6, -CFG.CRAB_SIDE, CFG.CRAB_SIDE);
  const wf = f < 0 ? 0 : d < CFG.CRAB_RANGE[0] ? -CFG.CRAB_FORE : d > CFG.CRAB_RANGE[1] ? CFG.CRAB_FORE : 0;
  // Not while it is pinned, nor while it fires.
  const still = pinned || (c.act !== 'rest' && (c.attack === 'scissors' || c.attack === 'lasers' || c.attack === 'snap'));
  walk(sim, c, still ? 0 : h.hs * wf - h.hx * wr, still ? 0 : h.hx * wf + h.hs * wr, dt);
}

function step(sim, c, dt) {
  const a = sim.stage.arena, h = c.hull;
  c.ps = c.s; c.px = c.x; c.py = c.y;
  c.t += dt; c.aiT -= dt;
  for (const e of c.claws) {
    e.flash = Math.max(0, e.flash - dt);
    e.stuck = Math.max(0, e.stuck - dt);
    if (e.gone) { e.goneT += dt; continue; }
    if (e.hp <= 0 || !sim.enemies.includes(e)) lose(sim, c, e);
  }
  c.face.flash = Math.max(0, c.face.flash - dt);

  // --- What it is about
  if (c.ai === 'intro') {
    // It hangs in the cables over the well, lets go, and lands.
    if (c.aiT < CFG.CRAB_INTRO - 1.2 && !c.landed) {
      c.fallV += 60 * dt;
      h.y = Math.max(standY(a, 0), h.y - c.fallV * dt);
      if (h.y <= standY(a, 0)) { c.landed = true; sim.events.push({ type: 'crabland', s: h.s, x: h.x, y: a.floorY }); }
    }
    if (c.aiT <= 0) { c.ai = 'fight'; rest(sim, c, 0.4); }
  } else if (c.ai === 'shift') {
    if (Math.hypot(h.s - a.cs, h.x - a.cx) < 0.5) { c.ai = 'cables'; c.aiT = CFG.CRAB_CABLES; sim.events.push({ type: 'cables', s: h.s, x: h.x, y: a.topY }); }
  } else if (c.ai === 'cables') {
    c.cables = clamp(1 - c.aiT / CFG.CRAB_CABLES, 0, 1);
    if (c.aiT <= 0) { c.ai = 'open'; c.aiT = CFG.CRAB_OPEN; sim.events.push({ type: 'faceopen', s: c.face.s, x: c.face.x, y: c.face.y }); }
  } else if (c.ai === 'open') {
    c.open = clamp(1 - c.aiT / CFG.CRAB_OPEN, 0, 1);
    if (c.aiT <= 0) {
      // The face is the fight now, and the boss's hit points.
      c.open = 1; c.ai = 'face'; c.phase = 2;
      c.core = c.face;
      c.parts = [c.face, ...c.mites];
      c.bars = [...c.claws, c.face];
      sim.enemies.push(c.face);
      lockOn(sim, c.face);
      c.turn = 0;
      rest(sim, c, 0.3);
    }
  }
  if (c.ai === 'open' || c.ai === 'face') c.cables = 1;

  // --- How it moves, and where everything of it is
  steer(sim, c, dt);
  c.lift = clamp(c.lift + (c.laser ? dt / 0.6 : -dt / 0.8), 0, 1);
  if (c.landed) h.y = standY(a, c.lift);
  if (c.ai !== 'intro') keepIn(sim, c);
  place(sim, c, dt);
  for (const e of c.claws) {
    if (e.gone) continue;
    e.ps = e.s; e.px = e.x; e.py = e.y;
    moveClaw(e, dt);
    clawLimbs(e);
    if (dt > 0) { e.vs = (e.s - e.ps) / dt; e.vx = (e.x - e.px) / dt; e.vy = (e.y - e.py) / dt; }
    const opening = (c.mark && c.mark.claw === e) || c.lines.some((L) => L.of === e && L.kind === 'scissor') ? 1 : 0;
    e.openK += clamp(opening - e.openK, -dt * 8, dt * 3);
  }

  // --- Its attacks
  if (c.ai === 'fight' || c.ai === 'face') stepAttacks(sim, c, dt);
  stepLasers(sim, c, dt);
  stepScissors(sim, c, dt);
  stepSnap(sim, c);
  stepLaser(sim, c, dt);
  // The face down to a third of what it had, once: where it gets there, or
  // as the lens goes dark if it was lit then.
  if (!c.third && c.phase === 2 && !c.laser && c.face.hp > 0 && c.face.hp <= c.face.maxHp * CFG.CRAB_TWICE) {
    c.third = true;
    sim.events.push({ type: 'facethird', s: c.face.s, x: c.face.x, y: c.face.y });
  }
  stepShell(sim, c);
  stepThrown(sim, c, dt);
  stepMites(sim, c, dt);
}

// What the lock goes to when the part it was on has gone: a claw, the nearer,
// or the face; never a mite by itself.
function relock(sim, c) {
  const p = sim.player;
  const claws = live(c).filter((e) => sim.enemies.includes(e)).sort((m, n) => dist(m, p) - dist(n, p));
  if (claws.length) return claws[0];
  return sim.enemies.includes(c.face) ? c.face : null;
}

// Destroyed: the lens goes dark and the cables let go. Drawn back over the
// well, it drops through into the core.
function leave(sim, c, dt) {
  const a = sim.stage.arena, h = c.hull;
  c.ps = c.s; c.px = c.x; c.py = c.y;
  c.t += dt;
  if (!c.ended) {
    c.ended = true;
    sim.enemies = sim.enemies.filter((e) => !c.mites.includes(e));
    c.mites = []; c.queue = [];
    for (const L of c.lines) dropLine(sim, L);
    c.lines = []; c.cut = null; c.mark = null; c.laser = null; c.goal = null;
    c.face.amp = 1;
    sim.events.push({ type: 'crabdown', s: c.face.s, x: c.face.x, y: c.face.y });
  }
  c.endT += dt;
  c.lift = Math.max(0, c.lift - dt / 0.8);
  const ds = a.cs - h.s, dx = a.cx - h.x, d = Math.hypot(ds, dx);
  if (d > 0.5 && c.sinkV === 0) {
    const go = Math.min(d, CFG.CRAB_HAUL * dt);
    h.s += ds / d * go; h.x += dx / d * go;
    h.y = standY(a, c.lift);
  } else {
    if (c.sinkV === 0) sim.events.push({ type: 'crabsink', s: h.s, x: h.x, y: a.floorY });
    c.sinkV += CFG.CRAB_SINK * dt;
    h.y -= c.sinkV * dt;
    if (!c.gone && h.y + HU < a.floorY - 6) { c.gone = true; c.goneT = c.endT; sim.events.push({ type: 'crabgone', s: h.s, x: h.x, y: a.floorY }); }
  }
  h.spin = 0;
  place(sim, c, dt);
  stepThrown(sim, c, dt);
  // Then the mech is no longer the player's: it leaves the way it came in
  // (flown), and the stage is clear once it has gone up the way in.
  const p = sim.player;
  if (c.gone && !c.away && c.endT - c.goneT >= CFG.CRAB_WAIT) { c.away = true; sim.events.push({ type: 'flyoff', s: p.s, x: p.x, y: p.y }); }
  if (c.away && !c.out && p.s < a.cs - a.radius - CFG.CRAB_OUT) { c.out = true; sim.events.push({ type: 'outofcore' }); }
  if (!c.out) sim.clearT = Math.max(sim.clearT, 0.6);
}

// The way out: the gate the mech came in by, and the way in beyond it. Up
// first, over the rods' tops, then round to it and through its middle.
function flown(sim, c) {
  if (!c.away) return null;
  const p = sim.player, a = sim.stage.arena, R = CFG.PLAYER_RADIUS;
  const ds = a.cs - a.radius - CFG.CRAB_OUT - 40 - p.s, dx = a.cx - p.x, d = Math.hypot(ds, dx);
  if (d > 1) turn(p.face, ds / d, dx / d, 2.4 * CFG.STEP);
  const top = Math.max(a.floorY, ...sim.arenaObstacles.map((o) => o.y1 ?? a.floorY + (o.h || 0)));
  const over = p.y > Math.min(CFG.CRAB_LEAVE_Y, top + R + 0.3);
  const ahead = p.face.s * ds / d + p.face.x * dx / d;
  return { throttle: over ? Math.max(0.2, ahead) : 0, x: 0, y: Math.max(-1, Math.min(1, (CFG.CRAB_LEAVE_Y - p.y) / 4)) };
}

export const crab = { spawn, step, leave, relock, flown, out: 'gate' };

// --- What the HUD's box says --------------------------------------------------------------

// The crab's dangers, the most pressing first, or null: { what: 'beam' (the
// great laser gathering or burning) | 'fall' (a claw coming down on the mech) |
// 'snap' | 'scissors' | 'lasers' (lines locked) | 'aim' (lines following) |
// 'shell' (on it while it is live) | 'volley', t: seconds until it comes,
// safe: is the mech clear of it as it is? }
export const LASER_CLEAR = CFG.CRAB_LASER_RADIUS + CFG.PLAYER_HIT;
export const SCISSOR_CLEAR = CFG.CRAB_SCISSOR_RADIUS + CFG.PLAYER_HIT;
export function crabWarning(sim) {
  const p = sim.player, c = sim.boss;
  if (!c || c.kind !== 'crab') return null;
  const z = c.laser;
  if (z) return { what: 'beam', t: z.state === 'gather' ? Math.max(0, z.t) : 0, safe: !seen(sim, c), on: p.riding };
  const R = CFG.PLAYER_RADIUS;
  for (const q of c.thrown) {
    const o = q.box;
    if (p.s > o.s0 - R - 2 && p.s < o.s1 + R + 2 && p.x > o.x0 - R - 2 && p.x < o.x1 + R + 2 && p.y < o.y1 + 6) return { what: 'fall', t: Math.max(0, q.t), safe: false };
  }
  const m = c.mark;
  if (m && c.act === 'windup') return { what: 'snap', t: Math.max(0, c.actT), safe: dist(p, m) >= CFG.CRAB_SNAP_RADIUS };
  if (c.cut) return { what: 'scissors', t: c.act === 'windup' ? Math.max(0, c.actT) : 0, safe: Math.abs(p.y - c.cut.y) >= SCISSOR_CLEAR };
  const lines = c.lines.filter((L) => L.kind === 'laser' && L.state !== 'fire');
  const locked = lines.filter((L) => L.state === 'lock');
  if (locked.length) return { what: 'lasers', t: Math.max(0, Math.min(...locked.map((L) => L.t))), safe: !locked.some((L) => beamDistance(L, p) < LASER_CLEAR + 1) };
  if (lines.length) return { what: 'aim', t: Math.max(0, Math.min(...lines.map((L) => L.t))), safe: false };
  if (c.attack === 'volley' && c.act === 'windup') return { what: 'volley', t: Math.max(0, c.actT), safe: false };
  return null;
}
