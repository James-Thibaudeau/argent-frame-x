// bay.js — the bay the mech hangs in while the hangar is open: a long closed
// room with a shutter at each end, walkways along its walls, a crane across
// its roof, and the gantry that hangs from the crane and has the mech by its
// back. It is no part of any stage. render.js shows it in place of the stage
// while the hangar is up, and it brings its own light with it: `light()` sets
// the scene's lamps, fog and sky to the bay's for the one picture, and `back()`
// puts the stage's own back as they were.
//
// In the bay's own space the mech is at the middle, facing -z, with y up. The
// hangar's camera swings round it from one shoulder, round the front, to the
// other, and never goes behind. So all that stands near the mech is the gantry,
// narrow, and straight behind its back. What stands where, near enough to be in
// the way, is in `src/bay.js`, where the check can see it.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAY, CRANE, GANTRY, SPINE } from '../bay.js';
import { box, cyl, prep, tf } from './kit.js';

const { WIDE: W, LONG: L, FLOOR: F, ROOF: T, WALK, SHUT } = BAY;
const rgb = (r, g, b) => new THREE.Color(r, g, b);
// Paint: the station's greys and indigo, and the yellow of what moves.
const DARK = rgb(0.05, 0.053, 0.07), GREY = rgb(0.13, 0.137, 0.165), PALE = rgb(0.19, 0.2, 0.235), INDIGO = rgb(0.075, 0.08, 0.15);
const YELLOW = rgb(0.62, 0.34, 0.03), BLACK = rgb(0.02, 0.02, 0.024), FLOORS = [rgb(0.1, 0.106, 0.128), rgb(0.125, 0.132, 0.158)];
// Light.
const WARM = rgb(4.2, 2.6, 1.15), SOFT = rgb(1.9, 1.1, 0.46), COOL = rgb(0.45, 1.6, 2.5), RED = rgb(2.6, 0.3, 0.12);

// The lamps that fall on what is near (lamps.js), the ones that count first: a
// tier with only four has the first four, and always the same.
const LAMP = rgb(1, 0.66, 0.34), LAMP_COOL = rgb(0.35, 0.75, 1);
const LAMPS = [
  [-11, 5.2, 9, LAMP, 2.6, 19], [11, 5.2, 9, LAMP, 2.6, 19], [-11, 5.2, -7, LAMP, 2.2, 19], [11, 5.2, -7, LAMP, 2.2, 19],
  [0, 6.4, 14, LAMP, 1.6, 18], [0, 3, -20, LAMP_COOL, 2.4, 17], [-9, 3, 20, LAMP, 2, 15], [9, 3, 20, LAMP, 2, 15],
];

// The light on it all: the key comes from over the mech's left shoulder, in
// front, and is warm; the rim, from behind and
// below, so that it lights edges and not the floor, is cold.
const KEY = new THREE.Vector3(-0.5, 0.72, -0.62).normalize(), RIM = new THREE.Vector3(0.6, -0.12, 0.8).normalize(), FILL = new THREE.Vector3(0.7, 0.05, -0.6).normalize();
const AIR = rgb(0.02, 0.0165, 0.0165);

export function buildBay({ scene, lights }) {
  const solid = [], glow = [];
  // A plain block, for what is far enough off to be out of focus; `near` ones have their edges rounded.
  const put = (list, geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => list.push(tf(prep(geo, color), { p: [x, y, z], r: [rx, ry, rz] }));
  const b = (x, y, z, w, h, d, color, rx, ry, rz) => put(solid, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  const near = (x, y, z, w, h, d, color, r = 0.06) => put(solid, box(w, h, d, color, r), color, x, y, z);
  const g = (x, y, z, w, h, d, color) => put(glow, new THREE.BoxGeometry(w, h, d), color, x, y, z);
  // Yellow and black across a face that looks along z (`to`: which way), from x0 to x1.
  const hazard = (x0, x1, y, z, h, to) => {
    const n = Math.max(1, Math.round((x1 - x0) / (h * 1.5))), w = (x1 - x0) / n;
    b((x0 + x1) / 2, y, z, x1 - x0, h, 0.04, BLACK);
    const s = h * 0.5, a = w * 0.26;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * w, k = w * 0.2, o = z + to * 0.03, q = [[x - a - k, y - s], [x + a - k, y - s], [x + a + k, y + s], [x - a + k, y + s]];
      const at = (to > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).flatMap((j) => [q[j][0], q[j][1], o]);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      solid.push(prep(geo, YELLOW));
    }
  };

  // --- The floor: plates, with a pad under the mech, and lights in it that run to the way out.
  b(0, F - 0.7, 0, 2 * W, 0.8, 2 * L, BLACK);
  for (let i = -4; i < 4; i++) for (let j = -6; j < 6; j++) b((i + 0.5) * W / 4, F - 0.2, (j + 0.5) * L / 6, W / 4 - 0.1, 0.4, L / 6 - 0.1, FLOORS[(i + j) & 1]);
  put(solid, cyl(5.6, 5.4, 0.22, DARK, 48), DARK, 0, F + 0.1, 0);
  put(solid, cyl(3.9, 3.8, 0.12, GREY, 48), GREY, 0, F + 0.24, 0);
  for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * Math.PI * 2; b(Math.sin(a) * 4.65, F + 0.225, Math.cos(a) * 4.65, 0.62, 0.03, 0.8, k & 1 ? BLACK : YELLOW, 0, a, 0); }
  for (const s of [-1, 1]) for (let j = 0; j < 8; j++) g(s * 3.6, F + 0.03, -7.4 - j * 2, 0.16, 0.06, 1.1, COOL);
  for (const s of [-1, 1]) for (let j = 0; j < 7; j++) g(s * 3.6, F + 0.03, 9 + j * 2, 0.12, 0.05, 0.5, SOFT);

  // --- The long walls: ribs, panels between them, a walkway with a lamp under it, and what is kept there.
  const ribs = 10, step = 2 * L / ribs;
  for (const s of [-1, 1]) {
    b(s * (W + 0.5), (F + T) / 2, 0, 1, T - F, 2 * L, DARK);
    for (let j = 0; j <= ribs; j++) {
      const z = -L + j * step;
      b(s * (W - 0.55), (F + T) / 2, z, 1.3, T - F, 0.9, PALE);
      b(s * (W - 1.5), T - 1.5, z, 3.4, 0.7, 0.7, PALE, 0, 0, -s * 0.75);
      if (j === ribs) break;
      const m = z + step / 2, w = step - 1.1;
      b(s * (W - 0.1), F + 2.2, m, 0.4, 4, w, INDIGO); b(s * (W - 0.1), WALK.y + 3, m, 0.4, 3.6, w, GREY); b(s * (W - 0.1), WALK.y + 7, m, 0.4, 3.4, w, GREY);
      g(s * (W - 0.36), WALK.y + 5, m, 0.14, 0.22, w - 0.7, WARM);                    // along the wall, over the walkway
      if (j % 2 === (s > 0 ? 1 : 0)) g(s * (W - 0.36), WALK.y + 2.1, m, 0.1, 1.9, 1.3, SOFT);       // a lit window
      g(s * (W - 1.6), WALK.y - 0.2, m, 0.7, 0.08, 1.7, WARM);                         // under it
    }
    const x = s * (WALK.x + (W - WALK.x) / 2);
    b(x, WALK.y, 0, W - WALK.x, 0.22, 2 * L, GREY); b(s * WALK.x, WALK.y - 0.08, 0, 0.16, 0.42, 2 * L, YELLOW);
    for (const y of [0.62, 1.15]) b(s * (WALK.x + 0.1), WALK.y + y, 0, 0.08, 0.08, 2 * L, PALE);
    for (let j = 0; j < 20; j++) b(s * (WALK.x + 0.1), WALK.y + 0.6, -L + (j + 0.5) * L / 10, 0.09, 1.15, 0.09, PALE);
    // Crates, and tanks standing on end.
    for (const [z, h, c] of [[-17.2, 2.4, INDIGO], [-12.6, 1.6, GREY], [2.6, 2, GREY], [17, 2.6, INDIGO]]) { near(s * 14.6, F + h / 2, z * s, 2.6, h, 3, c, 0.12); near(s * 14.6, F + h + 0.2, z * s, 2, 0.4, 2.3, DARK, 0.08); }
    for (let k = 0; k < 3; k++) {
      const z = s * (8 + k * 1.9);
      put(solid, cyl(0.8, 0.8, 3.6, PALE, 20), PALE, s * 14.8, F + 2, z); put(solid, cyl(0.8, 0.35, 0.5, GREY, 20), GREY, s * 14.8, F + 4.05, z);
      put(solid, cyl(0.83, 0.83, 0.35, YELLOW, 20), YELLOW, s * 14.8, F + 2.9, z);
    }
    // The rail the crane goes along.
    b(s * (W - 1.7), CRANE.y - 1, 0, 1, 0.6, 2 * L, DARK);
  }

  // --- The ends: a shutter in each. The one the mech faces is the way out, with cold light round it; the far one is shut for good, and red.
  for (const s of [-1, 1]) {
    const z = s * L, out = s < 0;
    b(0, (F + T) / 2, z + s * 0.5, 2 * W, T - F, 1, DARK);
    const n = 9, h = SHUT.h / n;
    for (let k = 0; k < n; k++) b(0, F + (k + 0.5) * h, z - s * (k & 1 ? 0.3 : 0.45), 2 * SHUT.w, h - 0.14, 0.6, k & 1 ? GREY : PALE);
    hazard(-SHUT.w, SHUT.w, F + 0.55, z - s * 0.8, 0.8, -s);
    for (const x of [-1, 1]) {
      b(x * (SHUT.w + 1), F + SHUT.h / 2, z - s * 0.7, 1.8, SHUT.h + 0.6, 1.8, PALE);
      g(x * (SHUT.w - 0.05), F + SHUT.h / 2, z - s * 1.1, 0.18, SHUT.h - 1, 0.16, out ? COOL : RED);
      for (let k = 0; k < 3; k++) hazard(x * (SHUT.w + 1) - 0.85, x * (SHUT.w + 1) + 0.85, F + 1.4 + k * 4, z - s * 1.63, 0.9, -s);
      b(x * (W - 2.4), F + 4.4, z - s * 0.4, 3.4, 8, 0.8, INDIGO); g(x * (W - 2.4), F + 7.3, z - s * 0.85, 2.4, 0.2, 0.1, WARM);
    }
    b(0, F + SHUT.h + 0.9, z - s * 0.8, 2 * SHUT.w + 3.8, 1.8, 2, PALE); hazard(-SHUT.w, SHUT.w, F + SHUT.h + 0.9, z - s * 1.83, 0.7, -s);
    for (let k = -2; k <= 2; k++) g(k * 3.6, F + SHUT.h + 2.5, z - s * 1, 2.2, 0.34, 0.2, out ? COOL : WARM);
  }

  // --- The roof: trusses, and the lamps between them.
  b(0, T + 0.4, 0, 2 * W, 0.8, 2 * L, DARK);
  for (let j = 0; j <= ribs; j++) {
    const z = -L + j * step;
    b(0, T - 0.35, z, 2 * W, 0.7, 0.6, PALE);
    if (j === ribs) break;
    for (const x of [-9.5, 0, 9.5]) { b(x, T - 0.2, z + step / 2, 4.6, 0.4, 1.5, BLACK); g(x, T - 0.45, z + step / 2, 4, 0.12, 0.9, x ? WARM : SOFT); }
  }
  for (const x of [-4.8, 4.8]) put(solid, cyl(0.3, 0.3, 2 * L, GREY, 12), GREY, x, T - 0.9, 0, Math.PI / 2);

  // --- The crane, and the gantry that hangs from it.
  const PAINT = { grey: GREY, pale: PALE, dark: DARK, indigo: INDIGO, yellow: YELLOW }, S = SPINE;
  for (const [x, y, z, w, h, d, of] of GANTRY) near(x, y, z, w, h, d, PAINT[of], Math.min(w, h, d) * 0.18);
  hazard(-7, 7, CRANE.y, CRANE.z - 1.24, 0.7, -1);
  for (const s of [-1, 1]) {
    near(s * (W - 1.7), CRANE.y - 0.3, CRANE.z, 1.6, 1.5, 3.4, DARK, 0.1);
    for (const x of [4.4, 9]) g(s * x, CRANE.y - 0.75, CRANE.z, 2.4, 0.12, 0.8, WARM);
    g(s * (S.half - 0.22), 0.6, S.face + 0.03, 0.1, 5.6, 0.06, COOL);
  }
  for (const [x, y, dip] of [[-0.25, 2.9, 0.9], [0.25, 3.3, 1.2], [0, 2.5, 0.6]]) {                 // cables, slack
    const path = new THREE.CatmullRomCurve3([[x, y, S.face + 0.2], [x * 1.6, y - dip, (S.face + S.back) / 2 + 0.3], [x * 0.8, 0, S.back + 0.25]].map((p) => new THREE.Vector3(...p)));
    put(solid, new THREE.TubeGeometry(path, 14, 0.075, 7), BLACK, 0, 0, 0);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) g(s * (S.half + 0.005), -2 + k * 1.6, S.face + 0.5, 0.02, 0.5, 0.1, k & 1 ? RED : SOFT);        // small lamps down its sides
  hazard(-S.half, S.half, S.foot, S.face - 0.02, 0.24, -1);

  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.46 }); paint.name = 'bay'; paint.userData.finish = { kind: 'metal', wear: 0.12, tint: 0.28, bump: 0.35 };
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true }); lit.name = 'bay lights'; lit.userData.flat = true;
  const root = new THREE.Group(); root.name = 'bay'; root.matrixAutoUpdate = false; root.visible = false;
  for (const [list, mat] of [[solid, paint], [glow, lit]]) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.frustumCulled = false; root.add(m); for (const geo of list) geo.dispose(); }
  scene.add(root);

  // Where it is: about the mech, by the path's own frame there.
  function place(m) { root.matrix.copy(m); root.matrixWorldNeedsUpdate = true; }
  const P = new THREE.Vector3();
  // The lamps of this frame; `most` is how many the tier has.
  function shine(lamps, most) { for (const [x, y, z, color, gain, reach] of LAMPS.slice(0, most)) lamps.shine(P.set(x, y, z).applyMatrix4(root.matrix), color, gain, reach); }

  // Its light in place of the stage's, for one picture, and the stage's back again after.
  const was = { back: new THREE.Color(), fog: new THREE.Color(), near: 0, far: 0, env: 0, of: {} };
  for (const k of ['hemi', 'key', 'rim', 'fill']) was.of[k] = { color: new THREE.Color(), at: new THREE.Vector3(), gain: 0 };
  const ground = new THREE.Color();
  const lay = (k, r, g_, b_, gain, from) => { const l = lights[k]; l.color.setRGB(r, g_, b_); l.intensity = gain; if (from) l.position.copy(from).transformDirection(root.matrix); };
  function light() {
    for (const k in was.of) { const l = lights[k], w = was.of[k]; w.color.copy(l.color); w.at.copy(l.position); w.gain = l.intensity; }
    ground.copy(lights.hemi.groundColor); was.env = scene.environmentIntensity;
    was.back.copy(scene.background); was.fog.copy(scene.fog.color); was.near = scene.fog.near; was.far = scene.fog.far;
    lay('hemi', 0.62, 0.52, 0.44, 0.75); lights.hemi.groundColor.setRGB(0.09, 0.075, 0.08);
    lay('key', 1, 0.86, 0.7, 1.7, KEY); lay('rim', 0.42, 0.68, 1, 1.1, RIM); lay('fill', 0.5, 0.52, 0.8, 0.35, FILL);
    scene.background.copy(AIR); scene.fog.color.copy(AIR); scene.fog.near = 14; scene.fog.far = 130; scene.environmentIntensity = 0.9;
    root.visible = true;
  }
  function back() {
    for (const k in was.of) { const l = lights[k], w = was.of[k]; l.color.copy(w.color); l.position.copy(w.at); l.intensity = w.gain; }
    lights.hemi.groundColor.copy(ground); scene.environmentIntensity = was.env;
    scene.background.copy(was.back); scene.fog.color.copy(was.fog); scene.fog.near = was.near; scene.fog.far = was.far;
    root.visible = false;
  }
  return { root, place, shine, light, back };
}
