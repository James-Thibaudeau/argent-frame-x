// guns.js — the carrier's own guns, firing on its deck in the second phase of
// the duel (sim.guns; the rules are in rival.js): the circle each shell is about
// to land in (circles.js), and in the last moment the shell itself, coming down.
// In stage 4's hall the same list holds the arcs a broken relay throws (`arc`
// set): their circles are blue, and what comes down them is lightning.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { createCircles } from './circles.js';

const MOST = 12;             // circles at once
const FALL = 0.22;           // seconds the shell is seen for
const FALL_SPEED = 420;
const COLD = new THREE.Color(0.6, 1.6, 2.8);
const lerp = (a, b, k) => a + (b - a) * k;

// tools: { placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createGuns(scene, arena, tools) {
  const R = CFG.RIVAL_GUN_RADIUS, circles = createCircles(scene, R, MOST, tools), { spot } = tools;

  // The deck, or the top of the piece of cover the middle of the circle is on.
  // cover: what is standing now, if that is not all the arena's (a relay is gone).
  function under(s, x, cover = arena.cover) {
    let y = arena.floorY;
    for (const o of cover) if (s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1) y = Math.max(y, o.y1);
    return y;
  }

  // Once a picture. clock: seconds, for the beat.
  function frame(sim, clock, fx, eye) {
    circles.begin();
    for (const m of sim.guns) {
      const cold = m.arc !== undefined, y = under(m.s, m.x, sim.arenaObstacles || arena.cover) + 0.12;
      if (!circles.put(m.s, m.x, y, R, Math.max(0, m.t / CFG.RIVAL_GUN_FUSE), clock, eye, cold)) break;
      if (cold) {
        // A flicker from the stump to it, now and then, brighter as it comes.
        if (Math.random() < 0.12 + 0.5 * (1 - m.t / CFG.RIVAL_GUN_FUSE)) fx.ribbon(7, (i, out) => {
          const u = i / 6, k = Math.sin(u * Math.PI);
          spot(lerp(m.fs, m.s, u) + (Math.random() - 0.5) * 2 * k, lerp(m.fx, m.x, u) + (Math.random() - 0.5) * 2 * k, lerp(arena.floorY + 9, y, u) + 10 * k, out);
          return 0.3 + 0.4 * (1 - m.t / CFG.RIVAL_GUN_FUSE);
        }, 0.18, COLD, eye);
      } else if (m.t < FALL) fx.ribbon(2, (i, out) => { spot(m.s, m.x, y + m.t * FALL_SPEED + (i ? 16 : 0), out); return i ? 0.15 : 1; }, 0.8, PAL.emberHot, eye);
    }
    circles.end();
  }
  return { frame, under };
}
