// guns.js — the carrier's own guns, firing on its deck in the second phase of
// the duel (sim.guns; the rules are in rival.js): the circle each shell is about
// to land in (circles.js), and in the last moment the shell itself, coming down.
// In stage 4's hall the same list holds the arcs a broken relay throws (`arc`
// set): their circles are blue, and what comes down them is lightning. At
// stage 6's dish it holds what comes off the dish (dish.js): a panel's circle
// and the bowl's, each its own size (`r`), and the feed arm's strip (`s0`..`s1`,
// `x0`..`x1`). What comes down those is drawn by the dish itself (art/dish.js).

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
  // Cover held up off the floor (the dish's bowl) is a roof, not ground.
  function under(s, x, cover = arena.cover) {
    let y = arena.floorY;
    for (const o of cover) if (o.y0 <= arena.floorY + 0.01 && s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1) y = Math.max(y, o.y1);
    return y;
  }

  // A strip: a red sheet on the ground with a bright edge, beating faster as
  // it comes. Made to the size of the first one seen (there is only the arm's).
  const sheet = (extra) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra }));
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  const stripFill = sheet(), stripEdge = sheet();
  let stripMade = null;
  function makeStrip(m) {
    const hs = (m.s1 - m.s0) / 2, hx = (m.x1 - m.x0) / 2, w = 0.5;
    const quad = (s0, s1, x0, x1) => [x0, 0, -s0, x1, 0, -s0, x1, 0, -s1, x0, 0, -s0, x1, 0, -s1, x0, 0, -s1];
    stripFill.geometry.setAttribute('position', new THREE.Float32BufferAttribute(quad(-hs, hs, -hx, hx), 3));
    stripEdge.geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      ...quad(-hs, -hs + w, -hx, hx), ...quad(hs - w, hs, -hx, hx), ...quad(-hs + w, hs - w, -hx, -hx + w), ...quad(-hs + w, hs - w, hx - w, hx)], 3));
    stripMade = `${hs},${hx}`;
  }

  // Once a picture. clock: seconds, for the beat.
  function frame(sim, clock, fx, eye) {
    circles.begin();
    stripFill.visible = stripEdge.visible = false;
    for (const m of sim.guns) {
      const cold = m.arc !== undefined, y = under(m.s, m.x, sim.arenaObstacles || arena.cover) + 0.12;
      const k = Math.max(0, m.t / (m.fuse || CFG.RIVAL_GUN_FUSE));
      if (m.x0 !== undefined) {
        if (stripMade !== `${(m.s1 - m.s0) / 2},${(m.x1 - m.x0) / 2}`) makeStrip(m);
        const near = 1 - k, beat = 0.75 + 0.25 * Math.sin(clock * (10 + 26 * near));
        tools.placeAt((m.s0 + m.s1) / 2, (m.x0 + m.x1) / 2, arena.floorY + 0.14, stripFill.matrix);
        stripEdge.matrix.copy(stripFill.matrix);
        stripFill.matrixWorldNeedsUpdate = stripEdge.matrixWorldNeedsUpdate = true;
        stripFill.visible = stripEdge.visible = true;
        stripFill.material.color.setRGB(0.5, 0.06, 0.03).multiplyScalar((0.3 + 0.8 * near) * beat);
        stripEdge.material.color.setRGB(2.2, 0.4, 0.15).multiplyScalar(0.5 + 0.7 * near);
        continue;
      }
      if (!circles.put(m.s, m.x, y, m.r || R, k, clock, eye, cold)) break;
      if (m.r !== undefined) continue;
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
