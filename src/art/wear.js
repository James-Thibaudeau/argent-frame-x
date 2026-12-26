// wear.js — what use and fire have done to the big machines, close up: metal
// rubbed bare along their edges and round their joints, steel turned by heat
// round their vents, and burnt paint, spreading as a part is shot to pieces.
// It goes on top of the pattern a material has already (dress() in surface.js).
//
//   wearModel(model, { joints, vents })   once, when the models are loaded:
//       each corner is told how far it is from its face's hard edges, and
//       which joint and which vent its face is nearest to.
//   const w = weather(material, { ... })  its shader, and what can be changed
//       in play: w.hurt(0..1), w.lost(i, 0..1) for what hung at joint i, and
//       w.heat(0..1), how hot the vents run.
//
// In a small picture (the low tier) the finest of it is left out: the second
// noise, which frays every edge of it, and the glowing cracks. What says how a
// part is doing, the burnt paint and the bare metal, is the same on every tier.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

const HARD = 0.5;        // two faces that meet more sharply than this (radians) have an edge to be rubbed
const FAR = 1e3;         // from the edges, for a face with none
const NONE = [0, 0, 0, 1e-3];

// How far each corner of each triangle is from the triangle's three sides, for
// those that are hard edges standing out: over a flat face that is exact at
// every point between, which is what the shader is given.
function edges(g) {
  const p = g.attributes.position.array, n = p.length / 9, out = new Float32Array(p.length), sides = new Map(), nor = new Float32Array(n * 3);
  const ids = new Map(), id = (i) => { const k = `${Math.round(p[i] * 5000)},${Math.round(p[i + 1] * 5000)},${Math.round(p[i + 2] * 5000)}`; let v = ids.get(k); if (v === undefined) ids.set(k, v = ids.size); return v; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), corner = new Int32Array(n * 3);
  for (let t = 0; t < n; t++) {
    a.fromArray(p, t * 9); b.fromArray(p, t * 9 + 3); c.fromArray(p, t * 9 + 6);
    b.sub(a); c.sub(a); b.cross(c).normalize().toArray(nor, t * 3);
    for (let k = 0; k < 3; k++) corner[t * 3 + k] = id(t * 9 + k * 3);
    for (let k = 0; k < 3; k++) {
      const u = corner[t * 3 + (k + 1) % 3], v = corner[t * 3 + (k + 2) % 3], key = Math.min(u, v) * 1e6 + Math.max(u, v), list = sides.get(key);
      if (list) list.push(t * 3 + k); else sides.set(key, [t * 3 + k]);
    }
  }
  const least = Math.cos(HARD);
  const isHard = (t, k, list) => {
    let hard = false;
    for (const q of list) {
      const o = (q / 3) | 0;
      if (o === t) continue;
      if (nor[t * 3] * nor[o * 3] + nor[t * 3 + 1] * nor[o * 3 + 1] + nor[t * 3 + 2] * nor[o * 3 + 2] > least) return false;
      // It stands out if the other face's far corner is under this one.
      const i = q * 3, j = t * 9 + (k + 1) % 3 * 3;
      if (nor[t * 3] * (p[i] - p[j]) + nor[t * 3 + 1] * (p[i + 1] - p[j + 1]) + nor[t * 3 + 2] * (p[i + 2] - p[j + 2]) < -1e-5) hard = true;
    }
    return hard;
  };
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const u = corner[t * 3 + (k + 1) % 3], v = corner[t * 3 + (k + 2) % 3];
    const hard = isHard(t, k, sides.get(Math.min(u, v) * 1e6 + Math.max(u, v)));
    a.fromArray(p, t * 9 + k * 3); b.fromArray(p, t * 9 + (k + 1) % 3 * 3); c.fromArray(p, t * 9 + (k + 2) % 3 * 3).sub(b);
    const long = c.length(), high = long > 1e-9 ? a.sub(b).cross(c).length() / long : 0;
    for (let q = 0; q < 3; q++) out[t * 9 + q * 3 + k] = hard ? (q === k ? high : 0) : FAR;
  }
  return out;
}

// joints: [x, y, z, r], in the model's own measure (-Z forward, Y up); vents
// the same, and how far each runs to either side of its middle, for a slot: less
// than none is a slot that runs along the model and not across it.
export function wearModel(model, { joints = [], vents = [] } = {}) {
  if (model.armor && model.armor.attributes.aEdge) return model;
  const tri = new THREE.Triangle(), at = new THREE.Vector3(), on = new THREE.Vector3();
  for (const g of [model.armor, model.frame]) {
    if (!g) continue;
    const p = g.attributes.position.array, n = p.length / 3, joint = new Float32Array(n * 4), hot = new Float32Array(n * 4), more = new Float32Array(n * 2);
    // Each triangle has one of each: the one it reaches furthest into.
    const pick = (list) => {
      let best = -1, least = Infinity;
      for (const [i, q] of list.entries()) { const d = tri.closestPointToPoint(at.fromArray(q), on).distanceTo(at) / (q[3] + Math.abs(q[4] || 0)); if (d < least) { least = d; best = i; } }
      return best;
    };
    for (let t = 0; t < n; t += 3) {
      tri.a.fromArray(p, t * 3); tri.b.fromArray(p, t * 3 + 3); tri.c.fromArray(p, t * 3 + 6);
      const j = pick(joints), v = pick(vents), J = joints[j] || NONE, V = vents[v] || NONE;
      for (let k = t; k < t + 3; k++) { for (let q = 0; q < 4; q++) { joint[k * 4 + q] = J[q]; hot[k * 4 + q] = V[q]; } more[k * 2] = Math.max(0, j); more[k * 2 + 1] = V[4] || 0; }
    }
    g.setAttribute('aEdge', new THREE.BufferAttribute(edges(g), 3));
    g.setAttribute('aJoint', new THREE.BufferAttribute(joint, 4));
    g.setAttribute('aHot', new THREE.BufferAttribute(hot, 4));
    g.setAttribute('aMore', new THREE.BufferAttribute(more, 2));
  }
  return model;
}

const VERTEX = `
  attribute vec3 aEdge; attribute vec4 aJoint, aHot; attribute vec2 aMore;
  varying vec3 vEdge; flat varying vec4 vJoint, vHot; flat varying vec2 vMore;`;

const FRAGMENT = `
  uniform vec4 uWorn, uLost, uFray; uniform vec3 uMetal, uCrack; uniform vec2 uWearPicture;
  varying vec3 vEdge; flat varying vec4 vJoint, vHot; flat varying vec2 vMore;
  float wornMetal, wornSoot; vec3 wornGlow;
  float wornHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float wornNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(wornHash(i), wornHash(i + vec3(1, 0, 0)), f.x), mix(wornHash(i + vec3(0, 1, 0)), wornHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(wornHash(i + vec3(0, 0, 1)), wornHash(i + vec3(1, 0, 1)), f.x), mix(wornHash(i + vec3(0, 1, 1)), wornHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

// uWorn: the edges' width, how dirty, how burnt, how hot. uFray: how many of
// the noise's lumps to a unit, how much of the pattern's chips are bare metal,
// how much of a vent's glow it takes.
const BODY = `
  {
    bool fine = uWearPicture.x * uWearPicture.y < 1.0 / 650e3;
    vec3 at = vSurfPos * uFray.x;
    float lump = wornNoise(at), broad = wornNoise(at * 0.23 + 3.7), grain = fine ? lump * 0.6 + wornNoise(at * 3.7 + 7.1) * 0.4 : lump;
    float under = 0.5 - 0.5 * normalize(vSurfNormal).y;

    // Dirt: in broad drifts, and on what faces the ground.
    diffuseColor.rgb *= 1.0 - uWorn.y * (0.5 * smoothstep(0.4, 0.75, broad * 0.65 + grain * 0.35) + 0.4 * under * under);

    // The paint rubbed off its edges. Where the band is thinner than a point
    // of the picture it is fainter instead, or it would crawl.
    float d = min(min(vEdge.x, vEdge.y), vEdge.z), dot1 = max(fwidth(d), 1e-6), wide = uWorn.x * (0.22 * smoothstep(0.3, 0.42, grain) + 1.1 * smoothstep(0.52, 0.8, grain));
    wornMetal = (1.0 - smoothstep(wide * 0.6, wide + dot1, d)) * min(1.0, wide / dot1);
    wornMetal = max(wornMetal, smoothstep(0.25, 0.7, surfDetail.b) * uFray.y);

    // Round a joint it is rubbed to the metal, and greased further out.
    float j = length(vSurfPos - vJoint.xyz) / vJoint.w;
    float bare = 1.0 - smoothstep(0.78, 0.86, j + (grain - 0.5) * 0.45), oil = 1.0 - smoothstep(0.75, 1.5, j + (lump - 0.5) * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.55 * oil), uMetal * mix(0.75 + 0.5 * grain, 0.3 + 0.5 * lump, bare), max(wornMetal, bare));
    wornMetal = max(wornMetal, bare);

    // Round a vent: the paint browned, then steel gone straw, purple and blue,
    // then black, and what is nearest to it hot.
    vec3 q = vSurfPos - vHot.xyz; float slot0 = abs(vMore.y);
    if (vMore.y < 0.0) q.z -= clamp(q.z, -slot0, slot0); else q.x -= clamp(q.x, -slot0, slot0);
    float h = 1.0 - length(q) / vHot.w - 0.35 * (broad - 0.35);
    wornSoot = 0.0; wornGlow = vec3(0.0);
    if (h > -0.3) {
      float k = h + (grain - 0.5) * 0.55;
      diffuseColor.rgb *= 1.0 - 0.55 * smoothstep(-0.1, 0.3, k);
      vec3 steel = mix(vec3(0.30, 0.21, 0.12), vec3(0.13, 0.10, 0.12), smoothstep(0.3, 0.5, k)); steel = mix(steel, vec3(0.08, 0.10, 0.14), smoothstep(0.48, 0.66, k));
      float bared = smoothstep(0.2, 0.3, k);
      diffuseColor.rgb = mix(diffuseColor.rgb, steel, bared); wornMetal = max(wornMetal, bared);
      wornSoot = smoothstep(0.55, 0.85, k) * 0.85;
      wornGlow = vec3(1.0, 0.16, 0.03) * smoothstep(0.55, 1.05, k) * uWorn.w * uWorn.w * uFray.z;
    }

    // Burnt: black, with the paint gone at its rim, and still hot in the cracks.
    int slot = int(vMore.x + 0.5);
    float lost = slot == 0 ? uLost.x : slot == 1 ? uLost.y : slot == 2 ? uLost.z : uLost.w;
    float burnt = max(uWorn.z, lost * 0.95 * (1.0 - smoothstep(1.0, 3.2, j)));
    if (burnt > 0.0) {
      float s = burnt - (wornNoise(at * 0.47 + 11.3) * 0.6 + grain * 0.4), black = smoothstep(0.0, 0.1, s), rim = smoothstep(-0.09, -0.04, s) * (1.0 - black);
      diffuseColor.rgb = mix(diffuseColor.rgb, uMetal * (0.5 + 0.5 * grain), rim * 0.9);
      wornMetal = max(wornMetal, rim); wornSoot = max(wornSoot, black * (0.8 + 0.2 * grain));
      if (fine && s > 0.05) {
        float c = abs(wornNoise(at * 1.3 + 19.7) + 0.35 * grain - 0.675), e = fwidth(c);
        wornGlow += uCrack * (1.0 - smoothstep(0.006, 0.014 + e, c)) * min(1.0, 0.014 / max(e, 1e-5)) * smoothstep(0.05, 0.3, s) * smoothstep(0.55, 0.85, broad + 0.1 * grain);
      }
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.010, 0.010) * (0.6 + 1.2 * grain), wornSoot);
    wornMetal *= 1.0 - wornSoot;
  }`;

//   edge   how wide the bare metal is along an edge, at its widest, in the model's measure
//   lumps  how many of the noise's lumps there are to one of it
//   dirt   how dirty        chips  how much of the pattern's chipped paint is bare metal
//   metal  its colour       glow   how much of a vent's glow it takes
//   crack  what glows in the cracks of what is burnt
export function weather(material, { edge = 0.05, lumps = 5, dirt = 0.6, chips = 0.6, metal = 0x9da1a8, glow = 0.15, crack = 0xff5a1e } = {}) {
  const uniforms = {
    uWorn: { value: new THREE.Vector4(edge, dirt, 0, 0.35) }, uLost: { value: new THREE.Vector4() }, uFray: { value: new THREE.Vector4(lumps, chips, glow, 0) },
    uMetal: { value: new THREE.Color(metal) }, uCrack: { value: new THREE.Color(crack).multiplyScalar(0.7) }, uWearPicture: FRAME.gSize,
  };
  const was = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    was.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge; vJoint = aJoint; vHot = aHot; vMore = aMore;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${BODY}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, 0.34, wornMetal), 0.92, wornSoot);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(mix(metalnessFactor, 0.9, wornMetal), 0.0, wornSoot);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += wornGlow;`);
  };
  material.customProgramCacheKey = () => `worn|${key.call(material)}`;
  const worn = uniforms.uWorn.value, lost = uniforms.uLost.value;
  return {
    // Nearly gone, it is burnt over half; gone, over nearly all of it.
    hurt(k) { worn.z = k <= 0 ? 0 : 0.16 + 0.5 * k; },
    lost(i, k) { lost.setComponent(i, k); },
    heat(k) { worn.w = k; },
  };
}

// A piece's paint and its dark inner metal together, as one thing to be shot.
export function weatherAll(mats, painted, steel) {
  const both = [weather(mats.armor, painted), weather(mats.frame, { edge: 0.03, dirt: 0.35, chips: 0.3, metal: 0x8d9098, glow: 0.5, ...steel })];
  const on = (what) => (...a) => { for (const w of both) w[what](...a); };
  return { hurt: on('hurt'), lost: on('lost'), heat: on('heat') };
}
