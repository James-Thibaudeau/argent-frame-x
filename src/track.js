// track.js — the things by the track (stage 5): the line's own furniture,
// fixed to the ground, so that on a path laid along a train they come down the
// level at the train's speed on top of the level's, whatever the throttle. A
// signal gantry across the line over the cars, a water tower to one side with
// its spout reaching in, and a girder bridge across the line on its piers. Each
// is solid, and flying into it is a crash, as into anything; each has a line on
// the sand running TRACK_LINE ahead of it, and the HUD's box names it once that
// line reaches the mech (trackWarning()).
//
// The stage lays one with `bytrack(at, kind, side)`: as the mech passes `at`
// it comes in TRACK_AHEAD ahead (stage.track; sim.movers while it is there),
// and it is let go once it is TRACK_BEHIND behind.
//
// Where it is met depends on how fast the mech is going, and on the way it
// passes over every car between where it comes in and where the mech is, so
// each is made to stand clear of them: a gantry's beam and a bridge's deck are
// as high as they must be to clear the tallest of those cars, with what is on
// them, and no higher (the stage works out `h` from its cars, and the check
// holds the stage to it). So a gantry sweeps the roofs.
//
// A mover is { id, index (its place in stage.track), kind, side, h, parts, s,
// ps, vs }. Its parts are boxes about its s: { ds0, ds1, x0, x1, y0, y1 },
// along, across and up from the sand, not from the middle of the tube. No
// three.js.

import { CFG } from './config.js';
import { FLOOR_MARGIN } from './stage.js';

// The kinds, and how high over what they clear each is made (CLEARANCE: the
// least room under it, for the gantry's beam and the bridge's deck).
export const TRACK_KINDS = ['gantry', 'tower', 'bridge'];
export const CLEARANCE = { gantry: 1.2, tower: 1, bridge: 2.6 };
const TOWER_LOW = 19;             // a tower's spout is no lower than a tender's hatch

// The parts of one, about its s: t is { kind, side, h }, with h how high over
// the sand the tallest thing it passes over reaches. Twice the size they were
// first built, as the train is; the room under a beam or a deck is the mech's
// and is not.
export function partsOf(t) {
  const h = t.h + CLEARANCE[t.kind];
  let parts;
  if (t.kind === 'gantry') {
    // Two legs out wide, and the beam across, just over the roofs: over it or under it.
    parts = [
      { ds0: -1.6, ds1: 1.6, x0: -39.2, x1: 39.2, y0: h, y1: h + 5.2 },
      { ds0: -1.4, ds1: 1.4, x0: -39.2, x1: -36.8, y0: 0, y1: h },
      { ds0: -1.4, ds1: 1.4, x0: 36.8, x1: 39.2, y0: 0, y1: h },
    ];
  } else if (t.kind === 'tower') {
    // To the right of the line: the tank on four legs, its roof, and the
    // spout reaching in over the sand beside the train, no lower than a
    // tender's hatch. Round the tank, and over or under the spout.
    const y = Math.max(h, TOWER_LOW);
    parts = [
      { ds0: -1.2, ds1: 1.2, x0: 12, x1: 32, y0: y, y1: y + 2.4 },          // the spout
      { ds0: -10, ds1: 10, x0: 32, x1: 52, y0: y + 1, y1: y + 22 },         // the tank
      { ds0: -9.4, ds1: 9.4, x0: 32.6, x1: 51.4, y0: y + 22, y1: y + 28 },  // its roof
      // Its legs: two braced frames along the line.
      ...[36, 48].map((x) => ({ ds0: -8, ds1: 8, x0: x - 1, x1: x + 1, y0: 0, y1: y + 1 })),
    ];
  } else {
    // The deck across the line on two piers either side, out past the jibs:
    // under it, beside the train or over it, or over the deck.
    parts = [
      { ds0: 0, ds1: 24, x0: -60, x1: 60, y0: h, y1: h + 7 },
      ...[-1, 1].map((side) => ({ ds0: 4, ds1: 20, x0: side > 0 ? 36.8 : -42, x1: side > 0 ? 42 : -36.8, y0: 0, y1: h })),
    ];
  }
  return t.side < 0 ? parts.map((b) => ({ ...b, x0: -b.x1, x1: -b.x0 })) : parts;
}

// How far one reaches back and forward along the line from its s.
export const reachOf = (parts) => parts.reduce(([a, b], q) => [Math.min(a, q.ds0), Math.max(b, q.ds1)], [0, 0]);

// How fast the ground goes by at s, along the path: the train's speed, as much
// of it as the stage says the ground has there (stage.ground).
export const trainSpeed = (stage, s) => CFG.SAND_SPEED * CFG.BASE_SPEED * (stage.ground ? stage.ground(s) : 1);

// Where along the path one laid at `at` can be, from where it comes in (the
// mech may be a step past `at` as it is laid) to where it is let go behind it.
export const sweepOf = (at, parts) => [at - CFG.TRACK_BEHIND - reachOf(parts)[1], at + CFG.TRACK_AHEAD + 3];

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
  sim.movers.push({ id: sim.nextId++, index, kind: t.kind, side: t.side, h: t.h, parts: partsOf(t), s: p.s + CFG.TRACK_AHEAD, ps: p.s + CFG.TRACK_AHEAD, vs: 0 });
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
// mech and that it has not passed, how long until it is met, and whether the
// mech is clear of it where it is now (`safe`). Null if none.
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
    best = { what: m.kind, t, safe };
  }
  return best;
}
