// track.js — the things by the track (stage 5): the line's own furniture,
// fixed to the ground, so that on a path laid along a train they come down the
// level at the train's speed on top of the level's, whatever the throttle.
// Each fills the tube but for one way past, and there is no flying over them
// all: a signal gantry, its boards up past the top of the tube, is gone under
// (`low`), and with one side of it walled, under it on the other (`low-left`);
// a loading tower stands on one side of the line and reaches over the train,
// and is gone round on the other (`left`, `right`); a bridge is walled in to
// the train either side, and is gone over (`high`). wayOf() is that way.
//
// Each is solid, and flying into it is a crash, as into anything. Each has a
// line on the sand running TRACK_LINE ahead of it, and once that line reaches
// the mech the HUD's box names it and says, and points, which way to go
// (trackWarning()). TRACK_LINE is long enough to get from any part of the tube
// to the way past, flat out, and the check holds it to that. The thing itself
// has the same arrows on it, lit (art/trackside.js).
//
// The stage lays one with `bytrack(at, kind, side)`: as the mech passes `at`
// it comes in TRACK_AHEAD ahead (stage.track; sim.movers while it is there),
// and it is let go once it is TRACK_BEHIND behind.
//
// Where it is met depends on how fast the mech is going, and on the way it
// passes over every car between where it comes in and where the mech is, so
// each is made to stand clear of them: what goes over the train is as high as
// it must be to clear the tallest of those cars, with what is on them, and no
// higher (the stage works out `h` from its cars, and the check holds the stage
// to it). What stands beside the train comes in to WALL of the line, too near
// the cars to fly between, so one is not laid where it would pass a jib.
//
// A mover is { id, index (its place in stage.track), kind, side, h, parts, way,
// s, ps, vs }. Its parts are boxes about its s: { ds0, ds1, x0, x1, y0, y1 },
// along, across and up from the sand, not from the middle of the tube. No
// three.js.

import { CFG } from './config.js';
import { FLOOR_MARGIN } from './stage.js';

// The kinds, and how high over what they clear each is made (CLEARANCE: the
// least room under what goes over the train).
export const TRACK_KINDS = ['gantry', 'tower', 'bridge'];
export const CLEARANCE = { gantry: 1.2, tower: 1, bridge: 2.6 };
export const WALL = 10.4;         // how near the line what stands beside the train comes: a car is 9 from it
const TOP = 52, OUT = 46;         // past the top of the tube, and past its sides
const DECK = 7;                   // the bridge's deck, top to bottom

// The parts of one, about its s: t is { kind, side, h }, with h how high over
// the sand the tallest thing it passes over reaches. `side` is the side of the
// line a tower stands on, or a gantry is walled on (0: neither).
export function partsOf(t) {
  const h = t.h + CLEARANCE[t.kind];
  let parts;
  if (t.kind === 'gantry') {
    // The boards across the line from just over the roofs up, and two legs out
    // wide; or a leg on one side, and the other walled to the sand.
    parts = [
      { ds0: -1.6, ds1: 1.6, x0: -OUT, x1: OUT, y0: h, y1: TOP },
      { ds0: -1.4, ds1: 1.4, x0: -39.2, x1: -36.8, y0: 0, y1: h },
      t.side ? { ds0: -1.6, ds1: 1.6, x0: WALL, x1: OUT, y0: 0, y1: h } : { ds0: -1.4, ds1: 1.4, x0: 36.8, x1: 39.2, y0: 0, y1: h },
    ];
  } else if (t.kind === 'tower') {
    // To the right of the line: the tower, and its loading floor over the train.
    parts = [
      { ds0: -9, ds1: 9, x0: WALL, x1: OUT, y0: 0, y1: TOP },
      { ds0: -7, ds1: 7, x0: -WALL, x1: WALL, y0: h, y1: TOP },
    ];
  } else {
    // The deck across the line, and the walls it stands on either side.
    parts = [
      { ds0: 0, ds1: 24, x0: -60, x1: 60, y0: h, y1: h + DECK },
      ...[-1, 1].map((side) => ({ ds0: 1, ds1: 23, x0: side > 0 ? WALL : -60, x1: side > 0 ? 60 : -WALL, y0: 0, y1: h })),
    ];
  }
  return t.side < 0 ? parts.map((b) => ({ ...b, x0: -b.x1, x1: -b.x0 })) : parts;
}

// The way past one: { name ('low', 'high', 'left', 'right', 'low-left' or
// 'low-right'), x0, x1, y0, y1 }, the clear part of the tube across and up from
// the sand (what stands on the train is in it still, on the way under).
export function wayOf(t) {
  const h = t.h + CLEARANCE[t.kind], open = t.side > 0 ? 'left' : t.side < 0 ? 'right' : '';
  const x = open === 'left' ? { x0: -OUT, x1: -WALL } : open === 'right' ? { x0: WALL, x1: OUT } : { x0: -OUT, x1: OUT };
  if (t.kind === 'gantry') {
    // Between its legs: beside the train on either side, or on the open one.
    const leg = 36.8;
    return { name: open ? `low-${open}` : 'low', x0: Math.max(x.x0, -leg), x1: Math.min(x.x1, leg), y0: 0, y1: h };
  }
  if (t.kind === 'tower') return { name: open, ...x, y0: 0, y1: TOP };
  return { name: 'high', ...x, y0: h + DECK, y1: TOP };
}

// How far one reaches back and forward along the line from its s.
export const reachOf = (parts) => parts.reduce(([a, b], q) => [Math.min(a, q.ds0), Math.max(b, q.ds1)], [0, 0]);

// How fast the ground goes by at s, along the path: the train's speed, as much
// of it as the stage says the ground has there (stage.ground).
export const trainSpeed = (stage, s) => CFG.SAND_SPEED * CFG.BASE_SPEED * (stage.ground ? stage.ground(s) : 1);

// Where along the path one laid at `at` can be, from where it comes in (the
// mech may be a step past `at` as it is laid) to where it is let go behind the
// mech, which is nearest to `at` with the mech at its slowest all the way.
const SLOW = CFG.THROTTLE_MIN / (CFG.THROTTLE_MIN + CFG.SAND_SPEED);
export const sweepOf = (at, parts) => [at + CFG.TRACK_AHEAD * SLOW - CFG.TRACK_BEHIND - reachOf(parts)[1] - 3, at + CFG.TRACK_AHEAD + 3];

const floorAt = (stage, s) => -(stage.tubeHH(s) + FLOOR_MARGIN);

// How high over the sand the tallest of `things` reaches that t passes over,
// where it lies across the line under one of t's parts: what its `h` is. A
// thing is { s0, s1, x0, x1, y0, y1 }, y up from the sand (a car, a jib, a
// turret), and stands still along the path.
export function fitTrack(t, things) {
  const parts = partsOf({ ...t, h: 0 }), [lo, hi] = sweepOf(t.at, parts), [back, fore] = reachOf(parts);
  let h = 0;
  for (const q of things) {
    if (q.s1 < lo + back || q.s0 > hi + fore) continue;
    if (parts.some((b) => q.x1 > b.x0 - 0.5 && q.x0 < b.x1 + 0.5)) h = Math.max(h, q.y1);
  }
  return h;
}

// Whether any part of t comes within `r` of any of `things` anywhere it goes:
// the check holds every stage to none.
export function trackClash(t, things, r = 0.3) {
  const parts = partsOf(t), [lo, hi] = sweepOf(t.at, parts);
  return things.find((q) => parts.some((b) => q.s1 > lo + b.ds0 - r && q.s0 < hi + b.ds1 + r
    && q.x1 > b.x0 - r && q.x0 < b.x1 + r && q.y1 > b.y0 - r && q.y0 < b.y1 + r)) || null;
}

// Its parts where they are now, in the simulation's coordinates: boxes as the
// stage's obstacles are (kind 'box', s0..s1, y from the middle of the tube).
export function boxesOf(stage, m) {
  const f = floorAt(stage, m.s);
  return m.parts.map((b) => ({ kind: 'box', s0: m.s + b.ds0, s1: m.s + b.ds1, x0: b.x0, x1: b.x1, y0: f + b.y0, y1: f + b.y1, mover: m.id }));
}

// Each mover's parts, for whatever stops at obstacles (shots).
export const trackBoxes = (sim) => (sim.movers.length ? sim.movers.flatMap((m) => boxesOf(sim.stage, m)) : []);

// Lay what the stage has by its track as the mech passes it.
function lay(sim, t, index) {
  const p = sim.player;
  sim.movers.push({ id: sim.nextId++, index, kind: t.kind, side: t.side, h: t.h, parts: partsOf(t), way: wayOf(t), s: p.s + CFG.TRACK_AHEAD, ps: p.s + CFG.TRACK_AHEAD, vs: 0 });
}

// Did the mech, moving from ps to s while m went from m.ps to m.s, pass
// through one of its parts? (sim.js asks, with what else it can fly into.) Along the line that is a sweep in m's own frame,
// which at full speed is several units a step, more than a beam is thick.
export function crashes(sim, m, r = CFG.PLAYER_RADIUS * 0.8) {
  const p = sim.player, f = floorAt(sim.stage, m.s);
  const a = Math.min(p.ps - m.ps, p.s - m.s), b = Math.max(p.ps - m.ps, p.s - m.s);
  for (const q of m.parts) {
    if (b < q.ds0 - r || a > q.ds1 + r) continue;
    if (p.x > q.x0 - r && p.x < q.x1 + r && p.y > f + q.y0 - r && p.y < f + q.y1 + r) return true;
  }
  return false;
}

export function stepTrack(sim, dt) {
  const p = sim.player, list = sim.stage.track || [];
  while (sim.trackIdx < list.length && list[sim.trackIdx].at <= p.s) { lay(sim, list[sim.trackIdx], sim.trackIdx); sim.trackIdx++; }
  for (let i = sim.movers.length - 1; i >= 0; i--) {
    const m = sim.movers[i];
    m.ps = m.s;
    m.vs = -trainSpeed(sim.stage, m.s);
    m.s += m.vs * dt;
    if (m.s + reachOf(m.parts)[1] < p.s - CFG.TRACK_BEHIND) sim.movers.splice(i, 1);
  }
}

// The way past m on one side of the train: under a gantry walled on neither
// that is on both, with the cars between them. side: which, 1 the right.
function waySide(m, side) {
  const w = m.way;
  return w.name !== 'low' ? w : side < 0 ? { ...w, x1: -WALL } : { ...w, x0: WALL };
}

// The way past the next one to be met, for the autopilot: { t (how long until
// it is), x0, x1, y0, y1 }, in the simulation's coordinates. Null if none.
export function wayAhead(sim) {
  const p = sim.player, v = Math.max(1, p.speed);
  let next = null, t = Infinity;
  for (const m of sim.movers) {
    const q = Math.max(0, (m.s - p.s) / (v - m.vs));
    if (m.s + reachOf(m.parts)[1] > p.s - 2 && q < t) { next = m; t = q; }
  }
  if (!next) return null;
  const w = waySide(next, p.x), f = floorAt(sim.stage, next.s);
  return { t, x0: w.x0, x1: w.x1, y0: f + w.y0, y1: f + w.y1 };
}

// What flies ahead of the mech goes past each the way the mech must, or it
// would be seen to go through it: the way past the one e is nearest, less e's
// own size, and how much of the way over to it e is by now, across (kx) and up
// or down (ky). Across first and down after, and back up first, since the way
// under a gantry is beside the train. Null with none near.
const FLY_IN = { x: [3.4, 1.5], y: [1.6, 0.3] };        // seconds before it is met: sets off, there
const FLY_OUT = { x: [1.4, 3.2], y: [0.3, 1.5] };       // ...and after it is past: sets off back, back
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export function flyPast(sim, e) {
  const v = Math.max(1, sim.player.speed);
  let m = null, t = Infinity;                           // t: below nothing once it is past
  for (const q of sim.movers) {
    const [back, fore] = reachOf(q.parts), ds = e.s < q.s + back ? q.s + back - e.s : Math.min(0, q.s + fore - e.s);
    const when = ds / (v - q.vs);
    if (Math.abs(when) < Math.abs(t)) { m = q; t = when; }
  }
  if (!m || t > FLY_IN.x[0] || -t > FLY_OUT.x[1]) return null;
  const w = waySide(m, e.bx || 1), f = floorAt(sim.stage, m.s), r = e.radius + 1;
  const k = (c) => (t >= 0 ? smooth(...FLY_IN[c], t) : 1 - smooth(...FLY_OUT[c], -t));
  return { x0: w.x0 + r, x1: w.x1 - r, y0: f + w.y0 + r, y1: f + w.y1 - r, kx: k('x'), ky: k('y') };
}
// v, or as far inside a..b as it was outside it (less), so that what flies
// together does not all go through at one place.
export const within = (v, a, b) => (v < a ? Math.min(b, a + (a - v) * 0.4) : v > b ? Math.max(a, b - (v - b) * 0.4) : v);

// Each mover's parts moved to where the mech will be as it meets them, at the
// speed it is going: what the autopilot goes round, as if they stood still.
export function trackAhead(sim) {
  const p = sim.player, v = Math.max(1, p.speed);
  return sim.movers.flatMap((m) => {
    const k = v / (v - m.vs), at = (s) => (s > p.s ? p.s + (s - p.s) * k : s);
    return boxesOf(sim.stage, m).map((o) => ({ ...o, s0: at(o.s0), s1: at(o.s1) }));
  }).sort((a, b) => a.s0 - b.s0);
}

// What the HUD's box says of them: the nearest whose line has reached the
// mech and that it has not passed, how long until it is met, which way is past
// it (`way`: wayOf()'s name), and whether the mech is clear of it where it is
// now (`safe`). Null if none.
export function trackWarning(sim) {
  const p = sim.player, v = Math.max(1, p.speed);
  let best = null;
  for (const m of sim.movers) {
    const [, back] = reachOf(m.parts);
    if (m.s - CFG.TRACK_LINE > p.s || m.s + back < p.s - 1) continue;
    const t = Math.max(0, (m.s - p.s) / (v - m.vs));
    if (best && best.t <= t) continue;
    const f = floorAt(sim.stage, m.s), r = CFG.PLAYER_RADIUS + 0.6;
    const safe = m.parts.every((q) => !(p.x > q.x0 - r && p.x < q.x1 + r && p.y > f + q.y0 - r && p.y < f + q.y1 + r));
    best = { what: m.kind, way: m.way.name, t, safe };
  }
  return best;
}
