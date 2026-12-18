// cut.js — the rival's cut at stage 6's dish (sim.cut; the rules are in
// dish.js): the fan it is about to cut through, a third of a circle laid flat
// at the blade's height, with its far edge stood up as a band as high as the
// blade reaches above and below it, and the same fan faint on the ground under
// it, so that it can be read from above. While it follows the mech it is dim;
// locked, it beats; then the blade goes through it, and a sheet of light
// trails the edge round and fades.
//
// Everything is made at its real size, in a frame whose -Z is the middle of
// the fan and whose +X is to the rival's right, as dish.js measures angles.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { bladeAngle } from '../dish.js';

const N = 48;                // steps round the fan
const TRAIL = 0.7;           // how far round the sheet behind the blade reaches, radians
const FADE = 0.35;           // seconds the sheet takes to go once the blade is through
const EDGE = 0.45;           // how wide the drawn edges are

const at = (a, r, y = 0) => [r * Math.sin(a), y, -r * Math.cos(a)];

// A flat fan from angle a0 to a1, out to r; shade(a, r) the brightness of a point.
function fan(a0, a1, r, shade = () => 1) {
  const pos = [], col = [];
  for (let i = 0; i < N; i++) {
    const u = a0 + (a1 - a0) * i / N, v = a0 + (a1 - a0) * (i + 1) / N;
    for (const [a, rr] of [[u, 0], [u, r], [v, r]]) { pos.push(...at(a, rr)); const c = shade(a, rr); col.push(c, c, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
// Its edges, flat: the rim and the two sides.
function edges(half, r) {
  const pos = [], quad = (p, q, s, t) => pos.push(...p, ...q, ...s, ...p, ...s, ...t);
  for (let i = 0; i < N; i++) {
    const u = -half + 2 * half * i / N, v = -half + 2 * half * (i + 1) / N;
    quad(at(u, r - EDGE), at(u, r), at(v, r), at(v, r - EDGE));
  }
  for (const a of [-half, half]) {
    const side = Math.sign(a) * EDGE / 2, c = Math.cos(a), s = Math.sin(a);
    const off = (rr, k) => [rr * s - k * c, 0, -rr * c - k * s];
    quad(off(0, -side), off(r, -side), off(r, side), off(0, side));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
// The band round the far edge, `high` above and below: brightest at the middle.
function band(half, r, high) {
  const pos = [], col = [];
  for (let i = 0; i < N; i++) {
    const u = -half + 2 * half * i / N, v = -half + 2 * half * (i + 1) / N;
    const p = [at(u, r, -high), at(v, r, -high), at(v, r, 0), at(u, r, 0), at(u, r, high), at(v, r, high)];
    const c = [0, 0, 1, 1, 0, 0];
    for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]) { pos.push(...p[k]); col.push(c[k], c[k], c[k]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// tools: { spot, up } from the renderer: the point at (s, x, y), and up in the arena.
export function createCut(scene, { spot, up }) {
  const half = CFG.CUT_HALF, R = CFG.CUT_REACH;
  const mat = (vertexColors) => new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mesh = (geo, vertexColors = true) => {
    const m = new THREE.Mesh(geo, mat(vertexColors));
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 4;
    scene.add(m);
    return m;
  };
  // The fan is fainter in the middle, where the rival is.
  const fill = mesh(fan(-half, half, R, (a, r) => 0.35 + 0.65 * r / R));
  const ground = mesh(fan(-half, half, R, (a, r) => 0.35 + 0.65 * r / R));
  const rim = mesh(edges(half, R), false), groundRim = mesh(edges(half, R), false);
  const wall = mesh(band(half, R, CFG.CUT_HIGH));
  // The sheet behind the blade, for a blade going round to the right: bright
  // at the edge and out at the rim, nothing where it trails off.
  const sheet = mesh(fan(-TRAIL, 0, R + 1.5, (a, r) => (1 + a / TRAIL) ** 2 * (0.15 + 0.85 * (r / R) ** 1.5)));
  const all = [fill, ground, rim, groundRim, wall, sheet];

  const M = new THREE.Matrix4(), MG = new THREE.Matrix4(), T = new THREE.Matrix4(), S = new THREE.Matrix4();
  const V1 = new THREE.Vector3(), V3 = new THREE.Vector3(), C = new THREE.Color();
  // The last cut seen, so that its sheet can fade once it is gone.
  let last = null;

  // Once a picture. floorY: the arena's floor. Returns where the blade is
  // going through, 0..1 (k), or -1 when it is not.
  function frame(sim, dt, clock, floorY) {
    const cut = sim.cut;
    for (const m of all) m.visible = false;
    if (cut) {
      spot(cut.s, cut.x, cut.y, V1); spot(cut.s + cut.ds, cut.x + cut.dx, cut.y, V3);
      M.identity().lookAt(V1, V3, up).setPosition(V1);
      MG.copy(M).setPosition(spot(cut.s, cut.x, floorY + 0.16, V1));
      fill.matrix.copy(M); rim.matrix.copy(M); wall.matrix.copy(M);
      ground.matrix.copy(MG); groundRim.matrix.copy(MG);
      for (const m of all) m.matrixWorldNeedsUpdate = true;
      const swinging = cut.state === 'cut', locked = cut.state === 'lock';
      const beat = locked ? (Math.floor(clock * 20) % 2 ? 1 : 0.45) : 0.7 + 0.3 * Math.sin(clock * 9);
      const k = swinging ? 0.4 : locked ? 1 : 0.55;
      fill.visible = ground.visible = rim.visible = groundRim.visible = wall.visible = true;
      fill.material.color.copy(C.copy(PAL.ember).multiplyScalar(0.1 * k * beat));
      ground.material.color.copy(C.copy(PAL.ember).multiplyScalar(0.07 * k * beat));
      rim.material.color.copy(C.copy(PAL.emberHot).multiplyScalar(0.9 * k * beat));
      groundRim.material.color.copy(C.copy(PAL.ember).multiplyScalar(0.5 * k * beat));
      wall.material.color.copy(C.copy(PAL.ember).multiplyScalar(0.22 * k * beat));
      if (swinging) last = { M: M.clone(), b: bladeAngle(cut), way: cut.way, t: 0 };
      else last = null;
    } else if (last) last.t += dt;
    if (last && last.t < FADE) {
      // Turned round to where the blade is, and over for one coming back.
      sheet.matrix.copy(last.M).multiply(T.makeRotationY(-last.b)).multiply(S.makeScale(last.way, 1, 1));
      sheet.matrixWorldNeedsUpdate = true;
      sheet.visible = true;
      sheet.material.color.copy(C.copy(PAL.emberHot).multiplyScalar(1.6 * (1 - last.t / FADE)));
    }
    return cut && cut.state === 'cut' ? cut.k : -1;
  }
  return { frame };
}
