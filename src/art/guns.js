// guns.js — the carrier's own guns, firing on its deck in the second phase of
// the duel (sim.guns; the rules are in rival.js): the circle each shell is about
// to land in (circles.js), and in the last moment the shell itself, coming down.

import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { createCircles } from './circles.js';

const MOST = 12;             // circles at once
const FALL = 0.22;           // seconds the shell is seen for
const FALL_SPEED = 420;

// tools: { placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createGuns(scene, arena, tools) {
  const R = CFG.RIVAL_GUN_RADIUS, circles = createCircles(scene, R, MOST, tools), { spot } = tools;

  // The deck, or the top of the piece of cover the middle of the circle is on.
  function under(s, x) {
    let y = arena.floorY;
    for (const o of arena.cover) if (s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1) y = Math.max(y, o.y1);
    return y;
  }

  // Once a picture. clock: seconds, for the beat.
  function frame(sim, clock, fx, eye) {
    circles.begin();
    for (const m of sim.guns) {
      const y = under(m.s, m.x) + 0.12;
      if (!circles.put(m.s, m.x, y, R, Math.max(0, m.t / CFG.RIVAL_GUN_FUSE), clock, eye)) break;
      if (m.t < FALL) fx.ribbon(2, (i, out) => { spot(m.s, m.x, y + m.t * FALL_SPEED + (i ? 16 : 0), out); return i ? 0.15 : 1; }, 0.8, PAL.emberHot, eye);
    }
    circles.end();
  }
  return { frame, under };
}
