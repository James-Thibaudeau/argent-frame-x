// models.js — loads the hard-surface models (assets/models/*.glb, made with
// Forma from the sources in assets/models/src) and sorts each one's faces by
// what they are made of: `armor` (paint), `frame` (bare metal) and `glow`
// (lights), each one geometry with a colour per vertex. `hull` is armour and
// frame together, for things drawn many at a time. Models face -Z, Y up.
// The player's mech and the rival's frame have no file: they are built here,
// from their lists of corners (hard.js, mech_model.js, rival_model.js).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PAINT } from './materials.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOE_LOOKS } from '../stage.js';
import { MECH_PARTS } from './mech_model.js';
import { RIVAL_PARTS } from './rival_model.js';

// The warden's parts, and the enemy's small machines: one model for each look
// (FOE_LOOKS in stage.js), and the post every turret stands on. foeModels(foes)
// is what a stage with those looks needs; with none given, all of them.
export const BOSS_MODELS = ['boss_core', 'boss_arm', 'boss_blade'];
export function foeModels(foes = FOE_LOOKS) {
  const looks = new Set(Object.values(foes).flat());
  return [...looks].map((look) => `foe_${look}`).concat((foes.turret || []).length ? ['foe_post'] : []);
}
export const MECH_MODELS = Object.keys(MECH_PARTS).map((n) => `mech_${n}`);
export const RIVAL_MODELS = Object.keys(RIVAL_PARTS).map((n) => `rival_${n}`);

const CREASE = 0.6;      // edges sharper than this (radians) stay hard
const GLOW_GAIN = 0.55;  // lamps were modelled brighter than the game's bloom wants

function sort(gltf, paint) {
  const bins = { armor: [], frame: [], glow: [] };
  const c = new THREE.Color();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name || '';
    const bin = name.startsWith('glow') ? 'glow' : name.startsWith('frame') ? 'frame' : 'armor';
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(o.geometry.attributes.position.array), 3));
    if (o.geometry.index) g.setIndex(Array.from(o.geometry.index.array));
    g.applyMatrix4(o.matrixWorld);
    g = toCreasedNormals(g, CREASE);
    // Paint colours are written as they should look; lights are given in linear light.
    // The game's palette can repaint a material by name.
    if (paint && paint[name] !== undefined) c.set(paint[name]);
    else { c.copy(o.material.color); if (bin !== 'glow') c.convertSRGBToLinear(); else c.multiplyScalar(GLOW_GAIN); }
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bins[bin].push(g);
  });
  const one = (list) => (list.length ? mergeGeometries(list) : null);
  const model = { armor: one(bins.armor), frame: one(bins.frame), glow: one(bins.glow) };
  model.hull = one([...bins.armor, ...bins.frame]);
  return model;
}

// What each paint of a built model is, as a material's name in the files is.
const BUILT = {};
for (const [who, parts] of [['mech', MECH_PARTS], ['rival', RIVAL_PARTS]]) for (const name in parts) BUILT[`${who}_${name}`] = parts[name];
const nameOf = (mat) => (PAINT[`armor_${mat}`] !== undefined ? `armor_${mat}` : PAINT[`glow_${mat}`] !== undefined ? `glow_${mat}` : mat === 'frame' ? 'frame' : `frame_${mat}`);

// A model from its shapes. Its flat faces are shaded flat, and each chamfer is
// rounded from the one face to the other: the points of a chamfer take the
// normals of the faces they touch, the larger the more. Chamfers of painted
// armour are a lighter shade, as if the paint were rubbed there, so an edge
// reads from far off; the sharper the edge, the more.
const EDGE = new THREE.Color(0.8, 0.82, 0.95);
function build(list, paint) {
  const bins = { armor: [], frame: [], glow: [] };
  for (const item of list) { const name = nameOf(item[0]); bins[name.startsWith('glow') ? 'glow' : name.startsWith('frame') ? 'frame' : 'armor'].push([name, item[1]]); }
  const key = (p) => `${Math.round(p[0] * 5000)},${Math.round(p[1] * 5000)},${Math.round(p[2] * 5000)}`;
  const area = (pts) => { let x = 0, y = 0, z = 0; for (let i = 1; i + 1 < pts.length; i++) { const a = pts[0], b = pts[i], c = pts[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; x += u[1] * v[2] - u[2] * v[1]; y += u[2] * v[0] - u[0] * v[2]; z += u[0] * v[1] - u[1] * v[0]; } return Math.hypot(x, y, z) / 2; };
  const one = (items) => {
    if (!items.length) return null;
    const pos = [], nor = [], col = [], c = new THREE.Color(), lit = new THREE.Color(), rub = new THREE.Color();
    for (const [name, shape] of items) {
      const glow = name.startsWith('glow');
      c.set((paint || PAINT)[name] ?? 0x888888);
      rub.copy(c); if (name.startsWith('armor')) rub.lerp(EDGE, 0.15);
      const around = new Map();
      if (!glow) for (const q of shape.polys) {
        if (q.edge || q.ns) continue;
        const w = area(q.pts);
        for (const p of q.pts) { const k = key(p), a = around.get(k) || [0, 0, 0]; a[0] += q.n[0] * w; a[1] += q.n[1] * w; a[2] += q.n[2] * w; around.set(k, a); }
      }
      for (const q of shape.polys) {
        const ns = q.pts.map((p, i) => (q.ns ? q.ns[i] : (q.edge && around.get(key(p))) || q.n)), paintOf = q.edge ? lit.copy(c).lerp(rub, q.sharp) : c;
        for (let i = 1; i + 1 < q.pts.length; i++) for (const j of [0, i, i + 1]) {
          const p = q.pts[j], n = ns[j], l = Math.hypot(n[0], n[1], n[2]) || 1;
          pos.push(p[0], p[2], -p[1]); nor.push(n[0] / l, n[2] / l, -n[1] / l); col.push(paintOf.r, paintOf.g, paintOf.b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  };
  return { armor: one(bins.armor), frame: one(bins.frame), glow: one(bins.glow), hull: null };
}

// names -> { name: { armor, frame, glow, hull } }; a bin a model has no faces for is null.
// paint: { material name: colour } replaces the colours the models were made with.
export async function loadModels(names, paint = null, base = 'assets/models/') {
  const loader = new GLTFLoader();
  const out = {};
  await Promise.all(names.map(async (name) => { out[name] = BUILT[name] ? build(BUILT[name], paint) : sort(await loader.loadAsync(`${base}${name}.glb`), paint); }));
  return out;
}

// The same model for the other side of a body: flipped left to right.
export function mirrored(model) {
  const out = {};
  for (const key of Object.keys(model)) {
    const src = model[key];
    if (!src) { out[key] = null; continue; }
    const g = src.clone();
    for (const name of ['position', 'normal']) {
      const a = g.attributes[name];
      for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
    }
    // Flipping turns every face inside out; swap two corners of each to turn it back.
    for (const a of Object.values(g.attributes)) {
      const arr = a.array, k = a.itemSize;
      for (let i = 0; i + 3 * k <= arr.length; i += 3 * k) {
        for (let j = 0; j < k; j++) { const t = arr[i + k + j]; arr[i + k + j] = arr[i + 2 * k + j]; arr[i + 2 * k + j] = t; }
      }
    }
    out[key] = g;
  }
  return out;
}
