// models.js — loads the hard-surface models (assets/models/*.glb, made with
// Forma from the sources in assets/models/src) and sorts each one's faces by
// what they are made of: `armor` (paint), `frame` (bare metal) and `glow`
// (lights), each one geometry with a colour per vertex. `hull` is armour and
// frame together, for things drawn many at a time. Models face -Z, Y up.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOE_LOOKS } from '../stage.js';

// The warden's parts, and the enemy's small machines: one model for each look
// (FOE_LOOKS in stage.js), and the post every turret stands on. foeModels(foes)
// is what a stage with those looks needs; with none given, all of them.
export const BOSS_MODELS = ['boss_core', 'boss_arm', 'boss_blade'];
export function foeModels(foes = FOE_LOOKS) {
  const looks = new Set(Object.values(foes).flat());
  return [...looks].map((look) => `foe_${look}`).concat((foes.turret || []).length ? ['foe_post'] : []);
}
export const MECH_MODELS = ['torso', 'pelvis', 'head', 'upper', 'fore', 'hand', 'rifle', 'lance', 'thigh', 'shin', 'foot', 'binder', 'bit', 'emitter', 'lid', 'blade'].map((n) => `mech_${n}`);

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

// names -> { name: { armor, frame, glow, hull } }; a bin a model has no faces for is null.
// paint: { material name: colour } replaces the colours the models were made with.
export async function loadModels(names, paint = null, base = 'assets/models/') {
  const loader = new GLTFLoader();
  const out = {};
  await Promise.all(names.map(async (name) => { out[name] = sort(await loader.loadAsync(`${base}${name}.glb`), paint); }));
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
