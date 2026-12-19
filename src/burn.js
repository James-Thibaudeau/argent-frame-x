// burn.js — stage 6's burn, where the drop falls into the air (the stage's
// `burn`, from..to): the mech's heat and the toll it takes, the scatter of what
// is fired through it, and the wreckage coming down behind the mech.
//
// Heat (p.heat, 0 to 1) is about the throttle: in the burn, speed is heat.
// Above 1.0x it fills, in about six seconds flat out and three in a boost
// (HEAT_FILL); at 1.0x it holds; below, it empties. Full, it costs one hull,
// the shield's charge first, and falls to HEAT_TOLL: a toll, not a wall. Out
// of the burn it cools (HEAT_COOL).
//
// What makes slow dangerous is behind the mech. Wreckage comes down the tube
// at DEBRIS_SPEED of the level's base speed, whatever the throttle: a box that
// starts DEBRIS_BEHIND behind the mech as it passes where it was laid
// (stage.js, debris()), and overtakes it if the mech is slower; faster, it
// never catches it. Each has a line that runs DEBRIS_LINE ahead of it down
// the tube (drawn by art/starfall.js), and is let by to one side: flown into,
// it is a crash. The pieces are sim.debris, not obstacles, so the obstacles
// keep their order along the path. With the burn behind the mech, what has
// not caught it has burnt up. debrisWarning() is what the HUD's box says.
//
// Shots fired in the burn, the mech's and the enemy's, are thrown a little
// off their line (scatter()), by numbers of their own so that nothing else
// the seed decides is moved. The lasers are not. No three.js.

import { CFG } from './config.js';
import { hurt } from './sim.js';

const burnOf = (sim) => (sim.mode === 'path' ? sim.stage.burn : null);
// Is s in the burn?
export const inBurn = (sim, s) => { const b = burnOf(sim); return !!b && s >= b.from && s < b.to; };

// Each step on the path, after the mech has moved.
export function stepBurn(sim, dt) {
  const b = burnOf(sim), p = sim.player;
  if (!b) { p.heat = 0; return; }
  if (p.s >= b.from && p.s < b.to) {
    p.heat = Math.max(0, p.heat + (p.speed / CFG.BASE_SPEED - 1) / CFG.HEAT_FILL * dt);
    if (p.heat >= 1) {
      hurt(sim, 1, 'heat');
      p.heat = CFG.HEAT_TOLL;
      sim.events.push({ type: 'overheat', s: p.s, x: p.x, y: p.y });
    }
  } else p.heat = Math.max(0, p.heat - CFG.HEAT_COOL * dt);
  stepDebris(sim, b, dt);
}

// --- The wreckage ------------------------------------------------------------------------

// What of it has not begun yet, for a new simulation: none that a run begun
// part-way has passed.
export function firstDebris(stage, startS) {
  let i = 0;
  while (i < stage.debris.length && stage.debris[i].at < startS) i++;
  return i;
}

function stepDebris(sim, b, dt) {
  const p = sim.player, list = sim.stage.debris, v = CFG.DEBRIS_SPEED * CFG.BASE_SPEED;
  while (sim.debrisIdx < list.length && list[sim.debrisIdx].at <= p.s) {
    const d = list[sim.debrisIdx++], s1 = p.s - CFG.DEBRIS_BEHIND;
    if (d.at < p.s - 50) continue;          // long passed (the mech was somewhere else): never begun
    sim.debris.push({ kind: 'box', id: sim.debrisIdx, look: d.look, s0: s1 - d.len, s1, x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1, vs: v, hit: false });
  }
  const over = p.s >= b.to;
  for (let i = sim.debris.length - 1; i >= 0; i--) {
    const q = sim.debris[i];
    q.s0 += v * dt; q.s1 += v * dt;
    // Gone far ahead, or burnt up behind the mech once the burn is over.
    if (q.s0 > p.s + 300 || (over && q.s1 < p.s) || q.s1 < p.s - 600) { sim.debris.splice(i, 1); continue; }
    if (q.hit) continue;
    // The mech in it: a crash. (It closes on the mech by less than a third of
    // a metre a step, so it cannot pass through it between two.)
    const r = CFG.PLAYER_RADIUS * 0.8;
    if (p.x > q.x0 - r && p.x < q.x1 + r && p.y > q.y0 - r && p.y < q.y1 + r && q.s1 >= p.s - r && q.s0 <= p.s + r) {
      q.hit = true;
      if (p.inv <= 0 && p.dashInv <= 0) hurt(sim, 1, 'crash');
      sim.events.push({ type: 'debrishit', s: p.s, x: p.x, y: p.y });
    }
  }
}

// The pieces coming up behind the mech, each with the seconds until it is on
// the mech's back at the speed it is going now (Infinity if it never will be).
export function debrisBehind(sim) {
  const p = sim.player, out = [];
  for (const q of sim.debris || []) {
    if (q.hit || q.s0 > p.s) continue;
    const closing = q.vs - p.speed;
    out.push({ q, t: q.s1 >= p.s ? 0 : closing > 0 ? (p.s - q.s1) / closing : Infinity });
  }
  return out;
}

// What the HUD's box says of them: the soonest piece whose way the mech is in,
// whose line has reached it, and which will catch it; and how long it has. Null if none.
export function debrisWarning(sim) {
  const p = sim.player, r = CFG.PLAYER_RADIUS + 0.4;
  let best = null;
  for (const { q, t } of debrisBehind(sim)) {
    if (!Number.isFinite(t) || p.s - q.s1 > CFG.DEBRIS_LINE) continue;
    if (p.x < q.x0 - r || p.x > q.x1 + r || p.y < q.y0 - r || p.y > q.y1 + r) continue;
    if (!best || t < best.t) best = { what: 'debris', t };
  }
  return best;
}

// And of the heat: once it is most of the way to full and still rising, how
// long until it is. Null if not.
export function heatWarning(sim) {
  const p = sim.player, rise = (p.speed / CFG.BASE_SPEED - 1) / CFG.HEAT_FILL;
  if (!inBurn(sim, p.s) || p.heat < 0.65 || rise <= 0) return null;
  return { what: 'heat', t: (1 - p.heat) / rise };
}

// --- The scatter ---------------------------------------------------------------------------

// A number from 0 to 1 for the n-th shot thrown off its line, from the seed alone.
function roll(seed, n) {
  let h = Math.imul(n + 1, 0x2545F491) ^ Math.imul(seed + 7, 0x9E3779B1);
  h ^= h >>> 16; h = Math.imul(h, 0x45D9F3B); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
// A shot just fired at s, in the burn: thrown off its line by up to
// BURN_SCATTER, any way round, as much for its speed past the mech.
export function scatter(sim, sh, s) {
  if (!inBurn(sim, s)) return;
  const n = sim.scattered = (sim.scattered || 0) + 1;
  const a = roll(sim.seed, n * 2) * Math.PI * 2, k = CFG.BURN_SCATTER * Math.sqrt(roll(sim.seed, n * 2 + 1));
  const v = Math.abs(sh.vs - sim.player.speed);
  sh.vx += Math.cos(a) * k * v; sh.vy += Math.sin(a) * k * v;
}
