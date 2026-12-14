// falls.js — what was in the air over the street when the power went, coming
// down on it (sim.falls; the rules are in run.js): the circle where each will
// land, the machine itself on its way there down the avenue, burning, and the
// wreck of it lying where it fell. That has a hot edge along its top, as every
// wreck that is to be jumped has (city.js).

import * as THREE from 'three';
import { CFG } from '../config.js';
import { streetY } from '../run.js';
import { PAL } from './materials.js';
import { createCircles } from './circles.js';

const MOST = 8;
const COMES = [88, 5, 44];          // from how far up the street, to one side, and over it, for each second it has left
const LOOK = {                      // the model, how big, how it lies (nose down, turned, rolled), and how high its middle is then
  flyer: { key: 'drone', size: 1.55, lies: [-0.5, 0.6, 0.5], up: 1.9 },
  gunship: { key: 'gunship', size: 1.35, lies: [-0.42, -0.5, 0.3], up: 2.8 },
};
// What it has thrown up round it: where (across, up and back, as parts of the wreck's own size), how big, and how each leans.
const SLABS = [[-0.72, 0.42, 0.62, 0.5, 0.86, 0.16, 0.35, -0.32], [-0.3, 0.3, 0.8, 0.62, 0.5, 0.14, -0.3, 0.2], [0.24, 0.36, 0.72, 0.4, 0.74, 0.16, 0.5, 0.5], [0.74, 0.4, 0.5, 0.46, 0.8, 0.2, -0.4, 0.16], [0.5, 0.55, -0.4, 0.7, 0.8, 0.3, 0.2, -0.25], [-0.5, 0.5, -0.5, 0.8, 0.7, 0.3, -0.5, 0.3]];
const CHARRED = new THREE.Color(0.3, 0.28, 0.28), FLAME = new THREE.Color(1.5, 0.5, 0.1), HOT = new THREE.Color(2.7, 0.92, 0.2);

// foes: the pools of models (foes.js). tools: { placeAt, spot } from the renderer.
export function createFalls(scene, foes, tools) {
  const { placeAt, spot } = tools, most = Math.max(...Object.values(CFG.RUN_FALLS).map((f) => f.r));
  const circles = createCircles(scene, most, MOST, tools);
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), SC = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), LIT = new THREE.Color(), TINT = new THREE.Color();
  const boxes = (material, n) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, n);
    m.count = 0; m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const heap = boxes(new THREE.MeshStandardMaterial({ color: 0x0d0c0e, metalness: 0.35, roughness: 0.75 }), MOST * (1 + SLABS.length)), hot = boxes(new THREE.MeshBasicMaterial({ color: HOT }), MOST * 4);
  // A box about the middle of wreck f: (right, up, back) of it, so big, and turned.
  const put = (mesh, f, floor, x, y, z, w, h, d, turn = 0, roll = 0) => {
    placeAt(f.s, f.x, floor, M).multiply(M2.makeTranslation(x, y, z)).multiply(M2.makeRotationY(turn)).multiply(M2.makeRotationZ(roll)).scale(SC.set(w, h, d));
    mesh.setMatrixAt(mesh.count++, M);
  };
  const way = (f) => (f.id % 2 ? 1 : -1);

  // Where it is, `t` seconds from landing.
  const at = (f, floor, t, out) => spot(f.s + COMES[0] * t, f.x + COMES[1] * way(f) * t, floor + LOOK[f.kind].up + COMES[2] * t + 9 * t * t, out);

  // Once a picture, between foes.begin() and foes.end().
  function frame(sim, dt, clock, fx, eye) {
    circles.begin(); heap.count = hot.count = 0;
    let n = 0;
    for (const f of sim.falls) {
      const look = LOOK[f.kind], floor = streetY(sim.stage, f.s), w = way(f);
      if (!f.down) {
        circles.put(f.s, f.x, floor + 0.13, f.r, Math.max(0, f.t / CFG.RUN_FALL_FUSE), clock, eye);
        at(f, floor, f.t, V);
        placeAt(f.s, f.x, floor, M).setPosition(V);
        M.multiply(M2.makeRotationY(w * (look.lies[1] + 2.2 * f.t))).multiply(M2.makeRotationX(look.lies[0] - 1.4 * f.t)).multiply(M2.makeRotationZ(w * (look.lies[2] + 5 * f.t))).scale(SC.setScalar(look.size));
        foes.put(look.key, M, TINT.setScalar(0.55), LIT.setScalar(Math.random() < 0.3 ? 1.2 : 0.1));
        fx.glow(V, f.r * 0.8, PAL.ember, 0.7);
        fx.ribbon(7, (i, out) => { at(f, floor, f.t + i * 0.045, out); return (1 - i / 6) * 0.8; }, f.r * 0.34, PAL.ember, eye);
        if (dt > 0) for (let i = 0; i < 3; i++) { at(f, floor, f.t + Math.random() * 0.05, V2); fx.spawn({ p: V2, size: f.r * 0.3 * (0.6 + Math.random()), grow: 0.7, color: FLAME, gain: 0.6, life: 0.35 + 0.35 * Math.random(), fade: 1.5 }); if (Math.random() < 0.5) fx.sparks(V2, null, 1, PAL.amber, 14, 0.1, 0.5); }
        continue;
      }
      if (n++ >= MOST) continue;
      // Lying there: the machine, dead, over what it has broken up; and the edge.
      const [half, long, tall] = CFG.RUN_FALLS[f.kind].body;
      placeAt(f.s, f.x, floor + look.up, M).multiply(M2.makeRotationY(w * look.lies[1])).multiply(M2.makeRotationX(look.lies[0])).multiply(M2.makeRotationZ(w * look.lies[2])).scale(SC.setScalar(look.size));
      foes.put(look.key, M, CHARRED, LIT.setScalar(0.02));
      put(heap, f, floor, 0, tall * 0.24, 0, half * 1.9, tall * 0.48, long * 1.5, 0, 0.03 * w);
      for (const [x, y, z, wide, high, deep, turn, roll] of SLABS) put(heap, f, floor, half * x * w, tall * y, long * z, half * wide, tall * high, long * deep, turn * w, roll * w);
      put(hot, f, floor, 0, tall - 0.06, long, half * 2, 0.15, 0.15);
      for (const x of [-half, half]) put(hot, f, floor, x, tall / 2, long, 0.1, tall, 0.1);
      const d = f.s - sim.player.s;
      if (dt > 0 && d > -14 && d < 90) for (const x of [-0.4, 0.35]) if (Math.random() < dt * 30) {
        spot(f.s + (Math.random() - 0.5) * long, f.x + half * x * w + Math.random() - 0.5, floor + tall * 0.9, V);
        fx.spawn({ p: V, v: V2.set(Math.random() - 0.5, 4 + 3 * Math.random(), Math.random() - 0.5), size: 0.7 + 0.6 * Math.random(), grow: -0.6, color: FLAME, gain: 0.85, life: 0.5 + 0.35 * Math.random(), fade: 1.2 });
      }
    }
    circles.end();
    for (const m of [heap, hot]) m.instanceMatrix.needsUpdate = true;
    hot.material.color.copy(HOT).multiplyScalar(0.86 + 0.14 * Math.sin(clock * 5));
  }
  return { frame };
}
