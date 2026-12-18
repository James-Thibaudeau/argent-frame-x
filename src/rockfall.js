// rockfall.js — the stones that run ahead of the asteroid (stage 6's rockfall).
// They are fixed to nothing. As the mech passes the stage's `rockfall.at` they
// all begin to come down the tube together, at STONE_SPEED of BASE_SPEED on
// top of the level's whatever the throttle, from where they were laid: so
// nothing among them ever meets another, and the faster the mech climbs, the
// faster they arrive. What comes down with them is everything laid in the
// field (stage.js, rockfall()): the big stones, which are gone round (boxes
// in sim.obstacles marked `rockfall`, look 'stone'); the stone the rival cuts
// (look 'split'); the turrets on stones and the mines among them; and the
// small stones, which are enemies of type 'stone', with hit points, that break
// to the rifle, and a file of which a full charged shot goes through. Each
// stone has a line that runs STONE_LINE ahead of it down the tube, along its
// way (drawn by art/starfall.js); stoneWarning() is what the HUD's box says
// once one whose way the mech is in has its line on it.
//
// sim.rockfall is { on, off (how far they have come down), v (how fast), list
// (the obstacles that fall) }. Where the mech meets one depends on how fast
// it goes; the stage lays each where it is met at the throttle's 1.0, and as
// far ahead of that as it takes. A run begun past `at` finds them where they
// would be at 1.0. No three.js.

import { CFG } from './config.js';
import { hurt, slowest, spawn, sweptHit } from './sim.js';

// The field, for a new simulation: still, until the mech comes to `at`.
export function makeRockfall(sim) {
  const F = sim.stage.rockfall;
  if (!F) return null;
  return { on: false, off: 0, v: F.speed * CFG.BASE_SPEED, list: sim.obstacles.filter((o) => o.rockfall) };
}

// They begin to come down, `off` already come (a run begun part-way): what is
// on them and among them comes into being where it is now, unless that is
// already behind the mech.
function start(sim, off) {
  const F = sim.rockfall, p = sim.player;
  F.on = true;
  F.off = off;
  for (const o of F.list) { o.s0 -= off; o.s1 -= off; o.vs = -F.v; }
  if (sim.noEnemies) return;
  for (const sp of sim.stage.rockfall.spawns) {
    if (sp.s - off < p.s - 12) continue;
    spawn(sim, { ...sp, s: sp.s - off });
    const e = sim.enemies.at(-1);
    e.rockfall = true; e.vs = -F.v;
  }
}

// Each step on the path, before anything is flown into or shot.
export function stepRockfall(sim, dt) {
  const F = sim.rockfall;
  if (!F) return;
  const at = sim.stage.rockfall.at, p = sim.player;
  if (!F.on) {
    if (p.s < at) return;
    // Come to it in a step, or begun past it: where they would be at 1.0.
    start(sim, Math.max(0, p.ps - at) * sim.stage.rockfall.speed);
    sim.events.push({ type: 'stonesfall' });
  }
  const d = F.v * dt;
  F.off += d;
  for (const o of F.list) { o.s0 -= d; o.s1 -= d; }
}

// A small stone, each step (sim.js has already moved it with the rest).
// Flown into, it breaks, and it is a crash as into anything. Gone once behind.
export function stepStone(sim, e) {
  const p = sim.player;
  if (sweptHit(p, e, e.radius + CFG.PLAYER_RADIUS * 0.7)) {
    if (p.inv <= 0 && p.dashInv <= 0) {
      hurt(sim, 1, 'crash');
      p.mult = slowest(p);
      p.boosting = false;
    }
    sim.events.push({ type: 'stonebreak', s: e.s, x: e.x, y: e.y, r: e.radius, crash: true });
    return true;
  }
  return e.s < p.s - 12;
}

// Is a point within r of the way a falling thing comes down: its box, or its ball?
const onWayOf = (q, x, y, r) => (q.kind === 'box'
  ? x > q.x0 - r && x < q.x1 + r && y > q.y0 - r && y < q.y1 + r
  : Math.hypot(x - q.x, y - q.y) < q.radius + r);

// What the HUD's box says of them: the nearest stone the mech is in the way
// of, where it is now, whose line has reached it: 'stone' (a big one, to get
// out of the way of) or 'small' (one to break, or get out of the way of), and
// how long until it is met. Null if none.
export function stoneWarning(sim) {
  const F = sim.rockfall;
  if (!F || !F.on) return null;
  const p = sim.player, closing = Math.max(1, p.speed) + F.v, r = CFG.PLAYER_RADIUS + 0.4;
  let best = null;
  const see = (q, s0, s1, what) => {
    if (s1 < p.s || s0 - p.s > CFG.STONE_LINE || !onWayOf(q, p.x, p.y, r)) return;
    const t = Math.max(0, s0 - p.s) / closing;
    if (!best || t < best.t) best = { what, t };
  };
  for (const o of F.list) if (o.look === 'stone') see(o, o.s0, o.s1, 'stone');
  for (const e of sim.enemies) if (e.type === 'stone') see(e, e.s - e.radius, e.s + e.radius, 'small');
  return best;
}

// Where a falling thing will be as the mech meets it, at the speed it is
// going: what the autopilot goes round, as if it stood still.
export function metAt(p, s, vs) {
  const v = Math.max(1, p.speed);
  return s > p.s ? p.s + (s - p.s) * v / (v - vs) : s;
}
