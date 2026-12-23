// plaza_kit.mjs — what the walker's three areas share (walker.mjs,
// walker_down.mjs, walker_bouts.mjs): the plaza, a fight in it to try things
// in, and where things are on the hull.

import { CFG } from '../../src/config.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { DT, NONE } from './kit.mjs';

export const yard = makeStage(1, { arena: 'plaza' }), A = yard.arena;
export const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6;
export const bout = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
export const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y), out = (q) => Math.hypot(q.s - A.cs, q.x - A.cx);
export const watch = (g, seconds, input = NONE, each) => {
  const all = [];
  for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
  return all;
};
export const of = (all, type) => all.filter((e) => e.type === type);
// Holds the mech at a place, flat from the middle of the plaza and up from its floor.
export const put = (g, s, x, y) => Object.assign(g.player, { s: A.cs + s, x: A.cx + x, y: A.floorY + y, vs: 0, vx: 0, vy: 0 });

// The walker stood still, and the mech held where it is put.
export const stood = (opts) => { const h = bout(opts); h.boss.aiT = 1e9; return h; };
// ...and one that walks but, its feet apart, never attacks.
export const calm = (h) => { h.boss.actT = 1e9; return h; };
export const local = (h, f, r, u) => [h.boss.s - A.cs + h.boss.hull.hs * f - h.boss.hull.hx * r, h.boss.x - A.cx + h.boss.hull.hx * f + h.boss.hull.hs * r, u];
export const fire = (h, spot, secs, input) => watch(h, secs, (q, i) => { put(q, ...spot); return typeof input === 'function' ? input(q, i) : input; });

// How far into the hull a point is.
export const deep = (h, q) => Math.min(...h.faces.map(([nf, nr, nu, d]) => d - (nf * ((q.s - h.s) * h.hs + (q.x - h.x) * h.hx) + nr * ((q.x - h.x) * h.hs - (q.s - h.s) * h.hx) + nu * (q.y - h.y))));

// The missiles come whatever else it does, for a mech that stays far off, as
// it often does here: held back but where they are what is looked at.
export const held = (h) => { h.boss.salvo = { t: Infinity, k: 1, waves: 0 }; return h; };

// The sweep's warning, and when in it its line is settled.
export const SW = CFG.WALKER_WINDUP.sweep, LK = SW - CFG.WALKER_SWEEP_LOCK;
