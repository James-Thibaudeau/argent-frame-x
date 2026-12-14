// coast.js — stage 2's place, Ilmara Coast: a jungle seen from over its
// canopy, the trench the path cuts down through it, the root-roofed deep wood,
// a beach, the open sea, and the carrier whose deck the stage ends on. Also
// the sky and the light, which run from afternoon to night by distance along
// the path, and the few things here that move: the felled tree, the barrage
// and the spray off the water.
//
// The land is one function of where a point is in the world (topAt): how far
// it is from a straight shoreline decides sand, scrub or forest, so the sea
// can be one flat sheet. The path's tube is cut into that. world.js calls
// buildCoast in place of the station's hull, and hands it its own heaps of
// metal and lamps for the things here that are made of metal.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { gapHalfHeight, gapMidY } from '../sim.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;

// --- Noise: the same wherever it is asked for, so the land is too ---------------
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
const fbm = (x, z) => 0.5 * noise(x, z) + 0.25 * noise(x * 2.03 + 7.1, z * 2.03 - 3.7) + 0.125 * noise(x * 4.1 - 1.3, z * 4.1 + 9.2) + 0.125 * noise(x * 8.3 + 4.4, z * 8.3 + 0.6);

// --- Colours, linear. Paint, not light: all well under 1 so daylight does not bloom.
const LEAVES = [[0.05, 0.17, 0.05], [0.07, 0.21, 0.06], [0.1, 0.24, 0.05], [0.035, 0.12, 0.05], [0.13, 0.23, 0.07]];
const BARK = [0.2, 0.15, 0.1], MOSS = [0.08, 0.14, 0.05], SOIL = [0.11, 0.085, 0.05], SHADE = [0.012, 0.024, 0.012];
const SAND = [0.56, 0.46, 0.3], WET = [0.3, 0.25, 0.17], SCRUBBY = [0.18, 0.24, 0.09], ROCK = [0.17, 0.16, 0.15];
const CHAR = [0.3, 0.31, 0.35], RUST = [0.32, 0.1, 0.09], STEEL = [0.26, 0.27, 0.32], HULL = [0.1, 0.11, 0.14];
// Light.
const AMBER = [1.5, 0.62, 0.12], GREEN = [0.25, 1.7, 0.9], RED = [2.0, 0.3, 0.15], WINDOW = [1.1, 0.8, 0.45], COOL = [0.3, 0.9, 1.1];
const MARK = [0.9, 0.38, 0.08];     // the enemy's markers on what is in the way

// --- The day, by distance. Each line is the light at `s`; between two it eases.
// az, el: where the sun stands, in radians: to the right of the way the path
// ends up heading, and above the horizon. laz, lel, lcol, key: the same for
// the scene's key lamp, which is the sun until it sets and the moon after, and
// at the very end the deck's floodlights (the lamps the arena is built for).
const DAY = [
  { s: 0, az: 0.9, el: 0.8, sun: [1, 0.93, 0.8], laz: 0.9, lel: 0.8, lcol: [1, 0.95, 0.86], key: 1.25, rim: 0.7,
    top: [0.045, 0.16, 0.42], hor: [0.36, 0.52, 0.68], fog: [0.33, 0.47, 0.6], near: 240, far: 2700,
    sky: [0.5, 0.66, 0.9], ground: [0.09, 0.15, 0.05], hemi: 0.6, env: 0.5, stars: 0, cloud: [0.82, 0.86, 0.9], clouds: 0.75,
    deep: [0.015, 0.075, 0.13], shallow: [0.05, 0.27, 0.27], shaft: 0, expo: 1.0 },
  { s: 850 },
  // Under the trees: the sun comes down in shafts, and the rest is green shade.
  { s: 1350, key: 0.62, sky: [0.3, 0.5, 0.26], ground: [0.05, 0.09, 0.03], hemi: 0.52, fog: [0.1, 0.2, 0.11], near: 110, far: 1000, shaft: 1, env: 0.42 },
  { s: 2780 },
  // Deep wood: gloom, green and then amber as the sun gets low outside.
  { s: 3050, key: 0.1, rim: 0.45, sky: [0.14, 0.4, 0.2], ground: [0.03, 0.07, 0.03], hemi: 0.62, fog: [0.016, 0.05, 0.026], near: 60, far: 600, shaft: 0, env: 0.3,
    az: 0.3, el: 0.16, laz: 0.3, lel: 0.2, sun: [1, 0.62, 0.28], lcol: [1, 0.7, 0.4], top: [0.09, 0.13, 0.34], hor: [0.8, 0.47, 0.24], cloud: [0.9, 0.55, 0.38], clouds: 0.85 },
  { s: 3900, sky: [0.44, 0.31, 0.1], ground: [0.07, 0.05, 0.016], fog: [0.07, 0.048, 0.018], far: 640 },
  { s: 4200 },
  // Out onto the beach at sundown.
  { s: 4480, key: 1.2, rim: 0.8, sky: [0.6, 0.48, 0.46], ground: [0.22, 0.15, 0.08], hemi: 0.5, fog: [0.58, 0.38, 0.24], near: 300, far: 3600, env: 0.5,
    deep: [0.03, 0.06, 0.11], shallow: [0.12, 0.2, 0.2] },
  { s: 5700, az: 0.12, el: 0.09, laz: 0.12, lel: 0.14 },
  // The crossing: the sun on the horizon dead ahead, then gone.
  { s: 6500, az: 0, el: 0.035, laz: 0, lel: 0.1, sun: [1, 0.42, 0.14], lcol: [1, 0.52, 0.26], key: 0.95,
    top: [0.06, 0.06, 0.24], hor: [0.78, 0.31, 0.13], fog: [0.42, 0.2, 0.14], far: 4400, sky: [0.5, 0.34, 0.4], ground: [0.12, 0.08, 0.07], cloud: [0.85, 0.36, 0.22],
    deep: [0.02, 0.03, 0.07], shallow: [0.05, 0.08, 0.1] },
  { s: 7700, el: -0.07, laz: -0.5, lel: 0.5, sun: [0.75, 0.2, 0.1], lcol: [0.5, 0.56, 0.9], key: 0.42, rim: 0.9, stars: 0.5,
    top: [0.016, 0.024, 0.1], hor: [0.28, 0.12, 0.17], fog: [0.075, 0.05, 0.1], far: 3600, sky: [0.26, 0.26, 0.46], ground: [0.04, 0.035, 0.05], hemi: 0.5,
    cloud: [0.2, 0.1, 0.16], clouds: 0.6, deep: [0.008, 0.012, 0.035], shallow: [0.012, 0.02, 0.045], env: 0.55 },
  // Night, up the wake.
  { s: 8650, el: -0.3, laz: -0.6, lel: 0.7, sun: [0.1, 0.03, 0.04], lcol: [0.55, 0.64, 0.95], key: 0.5, rim: 1, stars: 1,
    top: [0.003, 0.006, 0.016], hor: [0.014, 0.022, 0.05], fog: [0.012, 0.02, 0.04], near: 220, far: 2800, sky: [0.3, 0.38, 0.6], ground: [0.02, 0.03, 0.045], hemi: 0.55,
    cloud: [0.02, 0.03, 0.05], clouds: 0.5, deep: [0.004, 0.008, 0.018], shallow: [0.005, 0.01, 0.022], env: 0.6, expo: 1.05 },
  { s: 9250 },
  // On the deck: the scene's lamps as every arena has them.
  { s: 9560, laz: -0.62, lel: 0.67, lcol: [1, 0.945, 0.88], key: 1.5, rim: 1, sky: [0.66, 0.71, 0.78], ground: [0.04, 0.063, 0.086], hemi: 0.9,
    fog: [0.016, 0.027, 0.05], near: 180, far: 1300, env: 0.75, expo: 1.15 },
];
// Fill in what a line leaves out from the line before, so each is whole.
for (let i = 1; i < DAY.length; i++) DAY[i] = { ...DAY[i - 1], ...DAY[i] };
const DAY_KEYS = Object.keys(DAY[0]).filter((k) => k !== 's');

function dayAt(s, out) {
  let i = 0;
  while (i < DAY.length - 2 && s >= DAY[i + 1].s) i++;
  const a = DAY[i], b = DAY[i + 1], k = smooth((s - a.s) / (b.s - a.s));
  for (const key of DAY_KEYS) {
    const u = a[key], v = b[key];
    if (typeof u === 'number') out[key] = u + (v - u) * k;
    else { const o = out[key] || (out[key] = [0, 0, 0]); o[0] = u[0] + (v[0] - u[0]) * k; o[1] = u[1] + (v[1] - u[1]) * k; o[2] = u[2] + (v[2] - u[2]) * k; }
  }
  return out;
}

// --- Triangles, heaped up and made into one mesh ---------------------------------
class Heap {
  constructor() { this.pos = []; this.col = []; this.uv = []; }
  tri(a, b, c, col) {
    for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.col.push(col[0], col[1], col[2]); this.uv.push(p[0] / 22 + p[1] / 31, p[2] / 22 + p[1] / 27); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // Eight corners, numbered by which end of each of three axes: i + 2j + 4k.
  box(c, col) { for (const f of [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]]) this.quad(c[f[0]], c[f[1]], c[f[2]], c[f[3]], col); }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

// Many copies of one shape, kept in lots by distance along the path so that
// the lots out of sight are not drawn.
function scatter(scene, geometry, material, lot = 420) {
  const lots = new Map();
  return {
    add(s, matrix, col) {
      const k = Math.floor(s / lot);
      let b = lots.get(k);
      if (!b) lots.set(k, b = { m: [], c: [] });
      for (let i = 0; i < 16; i++) b.m.push(matrix.elements[i]);
      b.c.push(col[0], col[1], col[2]);
    },
    build() {
      for (const b of lots.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, b.m.length / 16);
        mesh.instanceMatrix.array.set(b.m);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3);
        mesh.computeBoundingSphere();
        scene.add(mesh);
      }
    },
  };
}

// A tiling texture of grain, so that painted land is not flat colour. streaks:
// drawn out one way, for bark.
function grain(renderer, streaks) {
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N * 16, v = y / N * (streaks ? 3 : 16);
      // Wrapped, so the tile has no seam.
      const wrap = (px, py, n, m) => { const fx = px - Math.floor(px), fy = py - Math.floor(py), ix = Math.floor(px), iy = Math.floor(py);
        const h = (a, b) => hash2(((a % n) + n) % n, ((b % m) + m) % m + 977);
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        return lerp(lerp(h(ix, iy), h(ix + 1, iy), sx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy); };
      const m = streaks ? 3 : 16;
      const t = 0.55 * wrap(u, v, 16, m) + 0.3 * wrap(u * 2, v * 2, 32, m * 2) + 0.15 * wrap(u * 4, v * 4, 64, m * 4);
      const w = Math.round((0.62 + 0.62 * t) * 205), i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, w); img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const NOISE_GLSL = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 11.0; a *= 0.5; } return s; }`;

// --- The sky: a gradient, the sun and its glow, cloud, and stars when it is dark.
function buildSky() {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
    uCloud: { value: new THREE.Color() }, uClouds: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 40, 24), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uTop, uHor, uFog, uSun, uSunCol, uCloud; uniform float uClouds, uStars, uTime; varying vec3 vDir;
      ${NOISE_GLSL}
      float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float stars(vec3 d, float scale, float rare) {
        vec3 g = d * scale, id = floor(g), f = fract(g) - 0.5;
        return smoothstep(rare, 1.0, hash3(id)) * smoothstep(0.3, 0.0, length(f)) * (0.5 + 2.0 * hash3(id + 7.0));
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 col = mix(uHor, uTop, pow(up, 0.42));
        float sd = max(dot(d, uSun), 0.0);
        // The glow round the sun spreads along the horizon when it is low.
        float low = 1.0 - smoothstep(0.0, 0.45, uSun.y);
        float along = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 0.0);
        col += uSunCol * (pow(sd, 5.0) * 0.2 + pow(sd, 48.0) * 0.45 + low * pow(along, 6.0) * exp(-up * 7.0) * 0.55);
        // Cloud: streaks that thin out towards the horizon, lit on the sun's side.
        vec2 q = d.xz / (up + 0.14);
        float c = smoothstep(0.5, 0.78, fbm(q * vec2(0.9, 1.5) + vec2(uTime * 0.004, 3.0))) * smoothstep(0.015, 0.2, d.y) * uClouds;
        col = mix(col, uCloud * (0.55 + 0.45 * up) + uSunCol * (pow(sd, 3.0) * 0.45 + low * pow(along, 3.0) * 0.25), c * 0.85);
        col += uSunCol * pow(sd, 1500.0) * 14.0 * (1.0 - c);
        col += (vec3(0.8, 0.9, 1.0) * stars(d, 210.0, 0.985) + vec3(1.0, 0.85, 0.7) * stars(d, 85.0, 0.992) * 1.5) * uStars * smoothstep(0.0, 0.2, d.y) * (1.0 - c);
        // Below the horizon it is the haze, where the sea runs out.
        col = mix(col, uFog, smoothstep(0.0, -0.04, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10;
  return { sky, uniforms };
}

// --- The sea: one flat sheet, as far as can be seen, that follows the camera.
// Its ripples, the surf along the shore and the carrier's wake are drawn in
// the shader from where each point is in the world.
function buildSea(level, shore, wake) {
  const uniforms = {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
    uNear: { value: 100 }, uFar: { value: 1000 },
    uShore: { value: new THREE.Vector4(shore.x, shore.z, shore.nx, shore.nz) },     // a point on the shoreline, and the way out to sea
    uWake: { value: new THREE.Vector2(wake.x, wake.z) },                             // the carrier's stern; its wake runs back along +z
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(13000, 13000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec3 uDeep, uShallow, uTop, uHor, uFog, uSun, uSunCol, uFoam; uniform float uTime, uNear, uFar; uniform vec4 uShore; uniform vec2 uWake;
      varying vec3 vW;
      ${NOISE_GLSL}
      float swell(vec2 p) { return noise(p * 0.11 + uTime * vec2(0.22, 0.09)) + 0.5 * noise(p * 0.29 - uTime * vec2(0.14, 0.3)) + 0.22 * noise(p * 0.83 + uTime * vec2(0.5, -0.36)); }
      void main() {
        vec3 toEye = cameraPosition - vW;
        float dist = length(toEye);
        vec3 v = toEye / dist;
        vec2 p = vW.xz;
        // Ripples, flattening out with distance so that far water does not sparkle to pieces.
        float e = 0.5, h = swell(p), k = 0.9 / (1.0 + dist * 0.006);
        vec3 n = normalize(vec3((h - swell(p + vec2(e, 0.0))) * k, 1.0, (h - swell(p + vec2(0.0, e))) * k));
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        vec3 r = reflect(-v, n);
        r.y = abs(r.y);
        vec3 sky = mix(uHor, uTop, pow(r.y, 0.42));
        float off = dot(p - uShore.xy, uShore.zw);                    // how far out from the shoreline
        vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 46.0, off));
        vec3 col = mix(body, sky, 0.1 + 0.9 * fres);
        float sd = max(dot(r, uSun), 0.0);
        col += uSunCol * (pow(sd, 260.0) * 7.0 + pow(sd, 22.0) * 0.32) * smoothstep(-0.12, 0.02, uSun.y);
        // Surf: lines of foam that run in to the sand.
        float lines = smoothstep(0.62, 0.95, sin(off * 0.55 + uTime * 1.3 + 3.0 * noise(p * 0.07)) * 0.5 + 0.5) * smoothstep(20.0, 2.0, off) * smoothstep(-1.5, 0.5, off);
        float edge = smoothstep(2.6, 0.0, abs(off - 0.4 - 0.5 * sin(uTime * 0.9 + p.x * 0.05))) * (0.6 + 0.4 * noise(p * 0.6));
        // The wake: a band of foam astern of the carrier, widening as it goes.
        float back = vW.z - uWake.y, across = abs(vW.x - uWake.x);
        float width = 9.0 + back * 0.034;
        float churn = fbm(p * vec2(0.4, 0.055) + vec2(0.0, uTime * 0.7));
        float wake = smoothstep(-6.0, 30.0, back) * smoothstep(1700.0, 150.0, back) * smoothstep(width, width * 0.15, across) * smoothstep(0.28, 0.7, churn);
        float arms = smoothstep(-6.0, 60.0, back) * smoothstep(1300.0, 150.0, back) * smoothstep(2.6, 0.0, abs(across - (20.0 + back * 0.15))) * smoothstep(0.35, 0.7, noise(p * vec2(0.6, 0.045))) * 0.45;
        col = mix(col, uFoam, clamp(max(lines * 0.7, edge) + wake * 0.62 + arms, 0.0, 1.0));
        col = mix(col, uFog, smoothstep(uNear, uFar, dist));
        gl_FragColor = vec4(col, 1.0);
      }`,
    fog: false,
  }));
  sea.position.y = level;
  sea.frustumCulled = false;
  sea.renderOrder = -5;
  return { sea, uniforms };
}

export function buildCoast({ scene, stage, renderer, lights, tools, solid, glow, seg, corners, block, lamp, floorY, roofY, wallX, doors }) {
  const { placeAt, P } = tools, A = stage.arena, SEA = stage.sea || 0, { sectionValue } = stage;
  const S0 = -260, S1 = A.entryS, DS = 8;
  const look = (s) => stage.sections[stage.sectionIndex(s)].look;
  const first = (name) => stage.sections.find((q) => q.look === name);
  let seed = 77;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const V = new THREE.Vector3(), SC = new THREE.Vector3();

  // --- The lie of the land ---------------------------------------------------------
  // The shoreline is a straight line through a point SHORE to the right of the
  // path half-way along the beach, running the way the path runs there.
  const SHORE = 8, TREELINE = 46;
  const sMid = (first('beach').from + first('sea').from) / 2 + 100;
  const c0 = P(sMid, SHORE, 0), c1 = P(sMid, SHORE + 1, 0);
  const shore = { x: c0[0], z: c0[2], nx: c1[0] - c0[0], nz: c1[2] - c0[2] };
  const LEAF = 0, SCRUB = 1, SANDY = 2, WATER = 3;
  // What is seen from above at a point in the world: how high it is, and what.
  // far: 0..1, how far from the path this is being asked for; out there the
  // forest rolls into hills.
  function topAt(x, z, far, out) {
    const d = (x - shore.x) * shore.nx + (z - shore.z) * shore.nz;
    out.off = d;
    if (d > 0) { out.h = SEA - Math.min(7, d * 0.22); out.kind = WATER; return out; }
    if (d > -TREELINE) { out.h = SEA + 0.6 * smooth(-d / 5) + 0.5 * smooth((-d - 30) / 16) * noise(x / 7, z / 7); out.kind = SANDY; return out; }
    const inl = -d - TREELINE;
    const ground = 0.85 + 4.15 * smooth(inl / 40), grown = smooth((inl - 6) / 26);
    const trees = grown * (20 + 33 * smooth((inl - 30) / 240));
    const bumps = (fbm(x / 34, z / 34) - 0.47) * 9 * grown + (noise(x / 8, z / 8) - 0.5) * 1.2;
    out.h = SEA + ground + trees + bumps + far * grown * (fbm(x / 430, z / 430) - 0.34) * 110;
    out.kind = grown > 0.45 ? LEAF : SCRUB;
    return out;
  }
  const T = { h: 0, kind: 0, off: 0 };
  const leafAt = (x, z) => { const n = fbm(x / 21, z / 21); return tint(LEAVES[Math.floor(noise(x / 13 + 31, z / 13) * 4.99)], 0.7 + 0.7 * n); };

  const grainMap = grain(renderer, false), barkMap = grain(renderer, true);
  const landMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, map: grainMap, side: THREE.DoubleSide });
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, flatShading: true, vertexColors: true });
  const barkMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, map: barkMap });
  const plantMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const heap = new Heap();

  // --- The land: a sheet swept along the path. Across it, each line of points
  // is: far out on the left; the top of the left side of the tube; the tube's
  // floor; and the same on the right. Outside the tube a point takes the
  // land's own height. Inside it the floor is the tube's, or the land where
  // that is lower (the surf, the open sea). Where the land stands above the
  // floor, the side of the tube is a wall: the trench through the forest.
  {
    const OUT = [2600, 1700, 1100, 700, 430, 300, 210, 140, 95, 62];
    const pos = [], col = [], uv = [], index = [];
    const cols = OUT.length * 2 + 13;
    let rows = 0;
    const push = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c[0], c[1], c[2]); uv.push(p[0] / 22, p[2] / 22); };
    const landCol = (x, z, kind, h) => (kind === LEAF ? leafAt(x, z) : kind === SCRUB ? mix3(SAND, SCRUBBY, 0.5 + 0.5 * noise(x / 5, z / 5))
      : kind === SANDY ? tint(mix3(WET, SAND, smooth((h - SEA - 0.1) / 0.5)), 0.86 + 0.28 * noise(x / 3, z / 3)) : WET);
    for (let s = S0; s <= S1 + 1e-6; s += DS, rows++) {
      const w = wallX(s), fy = floorY(s), roofed = sectionValue(s, 'roof');
      const outside = (x) => {
        const q = P(s, x, 0), far = smooth((Math.abs(x) - 320) / 900);
        topAt(q[0], q[2], far, T);
        q[1] = T.h;
        const c = landCol(q[0], q[2], T.kind, T.h);
        // Near the path the crowns stand on this; it is the dark between them.
        push(q, T.kind === LEAF && Math.abs(x) < 170 ? tint(c, 0.5) : c);
      };
      const side = (sign) => {
        // The wall's foot and its top, in shade, then the first of the land beyond.
        const q = P(s, sign * w, fy);
        topAt(q[0], q[2], 0, T);
        const foot = [q[0], Math.min(q[1], T.h), q[2]], top = [q[0], Math.max(T.h, foot[1]), q[2]];
        const wall = top[1] - foot[1] > 1.5;
        const shade = wall ? SHADE : landCol(q[0], q[2], T.kind, T.h);
        return { foot, top, shade };
      };
      const inside = (x) => {
        const q = P(s, x, fy);
        topAt(q[0], q[2], 0, T);
        const trench = T.h > q[1] + 3;
        let c;
        if (trench) {
          // The forest floor: soil and moss, with pools of light where the sun gets down. None under the roof.
          const pool = smooth((noise(q[0] / 11 + 5, q[2] / 11) - 0.6) / 0.2) * (1 - roofed);
          c = tint(mix3(SOIL, MOSS, noise(q[0] / 6, q[2] / 6)), 0.75 + 1.5 * pool);
        } else { c = landCol(q[0], q[2], T.kind, Math.min(T.h, q[1])); if (T.kind === LEAF) c = tint(c, 0.5); }
        q[1] = Math.min(q[1], T.h) - (T.kind === LEAF && !trench ? 0.2 + 1.3 * noise(q[0] / 5, q[2] / 5) : 0.04);
        push(q, c);
      };
      for (const x of OUT) outside(-x);
      outside(-(w + 16)); outside(-(w + 6));
      const L = side(-1), R = side(1);
      push(L.top, L.shade); push(L.foot, L.shade);
      for (const k of [-1, -0.5, 0, 0.5, 1]) inside(k * w);
      push(R.foot, R.shade); push(R.top, R.shade);
      outside(w + 6); outside(w + 16);
      for (let i = OUT.length - 1; i >= 0; i--) outside(OUT[i]);
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        // Leave out what is under water for good.
        if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]) < SEA - 0.6) continue;
        index.push(a, d, b, b, d, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const land = new THREE.Mesh(g, landMat);
    land.frustumCulled = false;
    scene.add(land);
  }

  // --- The roof over the deep wood: the canopy closing in from both sides --------
  for (let s = S0; s < S1; s += DS) {
    const n = s + DS, r0 = sectionValue(s, 'roof'), r1 = sectionValue(n, 'roof');
    if (r0 < 0.01 && r1 < 0.01) continue;
    for (const side of [-1, 1]) {
      const c = tint(LEAVES[3], 0.25 + 0.5 * noise(s / 9, side * 3));
      heap.quad(P(s, side * wallX(s), roofY(s)), P(n, side * wallX(n), roofY(n)), P(n, side * wallX(n) * (1 - r1), roofY(n)), P(s, side * wallX(s) * (1 - r0), roofY(s)), c);
    }
  }

  // --- Shapes to scatter ------------------------------------------------------------
  // A crown of leaves: a ball knocked out of round.
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = blobGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.8 + 0.4 * hash2(Math.round(p.getX(i) * 91 + p.getZ(i) * 37), Math.round(p.getY(i) * 53));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    blobGeo.computeVertexNormals();
    // Darker underneath, where the leaves shade themselves.
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0.42 + 0.58 * smooth(p.getY(i) * 0.6 + 0.45);
    blobGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  // A standing trunk, a unit tall from its foot, spreading where it meets the ground.
  const postGeo = new THREE.CylinderGeometry(0.82, 1, 1, 9, 4, true).translate(0, 0.5, 0);
  {
    const p = postGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.55 * Math.pow(1 - y, 6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    postGeo.computeVertexNormals();
  }
  // A fallen one, a unit long about its middle, with its ends closed.
  const logGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
  const crowns = scatter(scene, blobGeo, leafMat), trunks = scatter(scene, postGeo, barkMat), logs = scatter(scene, logGeo, barkMat);
  const plants = scatter(scene, blobGeo, plantMat);

  // A crown at a point in the world.
  const crown = (s, x, y, z, r, ry, col) => {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set((rnd() - 0.5) * 0.5, rnd() * TAU, (rnd() - 0.5) * 0.5)), SC.set(r, ry, r));
    crowns.add(s, M, col);
  };
  // A trunk standing at (x, z), from y0 up to y1.
  const trunk = (s, x, z, y0, y1, r, col = tint(BARK, 0.7 + 0.6 * rnd()), lean = 0.05) => {
    M.compose(V.set(x, y0, z), Q.setFromEuler(E.set((rnd() - 0.5) * lean, rnd() * TAU, (rnd() - 0.5) * lean)), SC.set(r, y1 - y0, r));
    trunks.add(s, M, col);
  };
  // A log lying across the path at s, between x0 and x1, its middle at height y.
  const logAcross = (s, x0, x1, y, r, col = tint(BARK, 0.7 + 0.5 * rnd())) => {
    placeAt(s, (x0 + x1) / 2, y, M).multiply(M2.makeRotationZ(Math.PI / 2)).multiply(M2.makeRotationY(rnd() * TAU)).scale(SC.set(r, x1 - x0, r));
    logs.add(s, M, col);
  };

  // --- The canopy: crowns over all the forest, thick near the path, bigger and
  // fewer far from it. Over the open tube they sit under its floor.
  for (let s = S0, row = 0; s < first('sea').from + 200; s += 15, row++) {
    const w = wallX(s), fy = floorY(s);
    const spots = [];
    for (let x = -150; x <= 150; x += 15) spots.push([x + (rnd() - 0.5) * 11, 6.5 + rnd() * 4.5]);
    if (row % 3 === 0) for (let x = 190; x <= 620; x += 48) for (const k of [-1, 1]) spots.push([k * (x + (rnd() - 0.5) * 34), 17 + rnd() * 13]);
    for (const [x, r] of spots) {
      const q = P(s + (rnd() - 0.5) * 11, x, fy);
      topAt(q[0], q[2], smooth((Math.abs(x) - 320) / 900), T);
      if (T.kind !== LEAF) continue;
      const ry = r * (0.45 + 0.2 * rnd()), col = tint(leafAt(q[0], q[2]), 0.8 + 0.5 * rnd());
      if (Math.abs(x) < w + 1.5) {
        if (T.h > q[1] + 3) continue;                       // the trench is open to the sky
        crown(s, q[0], Math.min(q[1], T.h) - ry - 0.15, q[2], r, ry, col);
      } else crown(s, q[0], T.h - ry * 0.3, q[2], r, ry, col);
    }
  }

  // --- The trench: ranks of giant trunks down both sides, wherever the forest
  // stands over the tube's floor.
  for (let s = S0; s < first('beach').from + 240; s += 8 + rnd() * 6) {
    for (const side of [-1, 1]) {
      const r = 1.5 + rnd() * 2, x = side * (wallX(s) + r * 0.3 + rnd() * 0.8), q = P(s, x, floorY(s));
      topAt(q[0], q[2], 0, T);
      if (T.h - q[1] < 9) continue;
      trunk(s, q[0], q[2], q[1] - 1, T.h + 3, r);
      // Now and then a second one close in front of the wall, thinner.
      if (rnd() < 0.3) { const p = P(s + 3, side * (wallX(s) + 4 + rnd() * 3), floorY(s)); trunk(s, p[0], p[2], p[1] - 1, T.h + 2, 0.7 + rnd() * 0.8); }
    }
  }
  // Giants that stand above the rest, out to the sides over the canopy.
  for (let i = 0; i < 46; i++) {
    const s = -200 + rnd() * 2400, x = (rnd() < 0.5 ? -1 : 1) * (wallX(s) + 22 + rnd() * rnd() * 420), q = P(s, x, 0);
    topAt(q[0], q[2], 0, T);
    if (T.kind !== LEAF) continue;
    const up = 16 + rnd() * 26, r = 1.6 + rnd() * 1.6;
    trunk(s, q[0], q[2], T.h - 6, T.h + up, r, tint(BARK, 0.9 + 0.4 * rnd()));
    for (let k = 0; k < 3; k++) crown(s, q[0] + (rnd() - 0.5) * 9, T.h + up + (rnd() - 0.3) * 5, q[2] + (rnd() - 0.5) * 9, 7 + rnd() * 5, 3.4 + rnd() * 2, tint(pick(LEAVES), 1.1 + 0.4 * rnd()));
  }

  // --- Light through the trees: shafts of it standing in the trench ---------------
  const shaftMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  {
    const pos = [], col = [];
    const sun = DAY[0], dir = [Math.sin(sun.az) * Math.cos(sun.el), Math.sin(sun.el), -Math.cos(sun.az) * Math.cos(sun.el)];
    for (let s = 1180; s < 2900; s += 30 + rnd() * 30) {
      const x = (rnd() * 2 - 1) * (wallX(s) - 2), foot = P(s, x, floorY(s)), wide = 2 + rnd() * 3.5, tall = 60 / dir[1], gain = 0.06 + rnd() * 0.07;
      const top = [foot[0] + dir[0] * tall, foot[1] + dir[1] * tall, foot[2] + dir[2] * tall];
      for (const [ax, az] of [[1, 0], [0, 1]]) {
        // Bright down the middle and nothing at its edges, so no edge is seen.
        const at = (end, k) => [end[0] + ax * wide * k, end[1], end[2] + az * wide * k];
        for (const k of [-1, 0]) {
          const g0 = k < 0 ? 0 : 1, g1 = 1 - g0;
          for (const [p, g] of [[at(foot, k), g0 * 0.45], [at(foot, k + 1), g1 * 0.45], [at(top, k + 1), g1], [at(foot, k), g0 * 0.45], [at(top, k + 1), g1], [at(top, k), g0]]) {
            pos.push(p[0], p[1], p[2]); col.push(1.0 * gain * g, 0.9 * gain * g, 0.6 * gain * g);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const shafts = new THREE.Mesh(g, shaftMat);
    shafts.frustumCulled = false;
    shafts.renderOrder = 3;
    scene.add(shafts);
  }

  // --- The deep wood: plants that glow, on the floor, the walls and the roof ------
  for (let s = first('deepwood').from - 60; s < first('beach').from - 40; s += 4 + rnd() * 7) {
    const w = wallX(s) - 0.4, f = floorY(s) + 0.25, r = roofY(s) - 0.3, where = rnd();
    const x = where < 0.4 ? (rnd() < 0.5 ? -1 : 1) * (w - rnd() * 2.5) : where < 0.75 ? (rnd() < 0.5 ? -w : w) : (rnd() * 2 - 1) * w;
    const y = where < 0.4 ? f : where < 0.75 ? lerp(f, r, rnd()) : r;
    if (where >= 0.75 && sectionValue(s, 'roof') < 0.9) continue;
    const late = smooth((s - 3600) / 500), size = 0.22 + rnd() * 0.4;
    const c = rnd() < late ? [1.9, 0.85 + rnd() * 0.3, 0.16] : rnd() < 0.5 ? [0.2, 1.5, 1.0] : [0.45, 1.7, 0.35];
    for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) {
      placeAt(s + (rnd() - 0.5) * 1.6, x + (rnd() - 0.5) * 1.2, y + (rnd() - 0.5) * 0.5, M).scale(SC.set(size, size * 0.7, size));
      plants.add(s, M, tint(c, 0.6 + 0.6 * rnd()));
    }
  }

  // --- The beach: palms and rocks along the tree line, rocks in the shallows ------
  for (let s = first('beach').from - 100; s < first('sea').from + 500; s += 9 + rnd() * 12) {
    const x = -(SHORE + TREELINE - 12 + rnd() * 26), q = P(s, x, 0);
    topAt(q[0], q[2], 0, T);
    if (T.kind === WATER || T.off > -TREELINE + 12 || T.off < -TREELINE - 30) continue;
    const tall = 8 + rnd() * 7;
    M.compose(V.set(q[0], T.h - 0.5, q[2]), Q.setFromEuler(E.set((rnd() - 0.5) * 0.5, rnd() * TAU, (rnd() - 0.5) * 0.5)), SC.set(0.45, tall, 0.45));
    trunks.add(s, M, tint(BARK, 1.2));
    V.set(0, 1, 0).applyMatrix4(M);
    for (let k = 0; k < 2; k++) crown(s, V.x + (rnd() - 0.5) * 2, V.y - 0.2 + k * 0.5, V.z + (rnd() - 0.5) * 2, 4.2 + rnd() * 1.8, 0.9 + rnd() * 0.5, tint(LEAVES[2], 0.9 + 0.5 * rnd()));
    if (rnd() < 0.4) {
      const p = P(s + rnd() * 8, rnd() < 0.5 ? -(stage.tubeHW(s) + 4 + rnd() * 10) : SHORE + 24 + rnd() * 26, 0);
      topAt(p[0], p[2], 0, T);
      const r = 1.5 + rnd() * 3;
      crown(s, p[0], T.h + r * 0.1, p[2], r, r * (0.4 + rnd() * 0.3), tint(ROCK, 0.7 + 0.6 * rnd()));
    }
  }

  // --- What is in the way, as the stage's layout has it ------------------------------
  const strap = (s0, s1, x0, x1, y) => lamp(s0 - 0.12, s1 + 0.12, x0 - 0.12, x1 + 0.12, y, y + 0.22, MARK);
  stage.obstacles.forEach((o, index) => {
    const mid = (o.s0 + o.s1) / 2;
    if (o.kind === 'box' && (o.look === 'tree' || o.look === 'trunk')) {
      // A giant trunk, from under the floor to over the canopy. One that stands
      // up out of the canopy has its crown high over the tube.
      const q = P(mid, (o.x0 + o.x1) / 2, o.y0), r = (o.x1 - o.x0) / 2;
      topAt(q[0], q[2], 0, T);
      const up = o.look === 'tree' ? q[1] + (o.y1 - o.y0) + 20 : Math.max(T.h + 4, q[1] + (o.y1 - o.y0) + 6);
      trunk(mid, q[0], q[2], q[1] - 3, up, r, tint(BARK, 1.05), 0);
      if (o.look === 'tree') for (let k = 0; k < 4; k++) crown(mid, q[0] + (rnd() - 0.5) * 12, up + (rnd() - 0.2) * 6, q[2] + (rnd() - 0.5) * 12, 9 + rnd() * 5, 4.5 + rnd() * 2, tint(pick(LEAVES), 1.2));
      for (const y of [o.y0 + 5, -0.1, o.y1 - 5]) strap(o.s0, o.s1, o.x0, o.x1, y);
    } else if (o.kind === 'box' && o.look === 'log') {
      // Fallen trunks, piled across the way from wall to wall.
      const n = 2, r = (o.y1 - o.y0) / (2 * n);
      for (let k = 0; k < n; k++) logAcross(mid + (rnd() - 0.5) * 0.4, o.x0 - 3, o.x1 + 3, o.y0 + r * (2 * k + 1), Math.min(r, (o.s1 - o.s0) / 2));
      // Marked along the edge that is flown past.
      const y = o.y0 > -1 ? o.y0 - 0.12 : o.y1 - 0.1;
      for (let x = o.x0 + 2; x < o.x1 - 1; x += 4) lamp(o.s0 - 0.1, o.s0 + 0.5, x, x + 1.6, y, y + 0.22, MARK);
    } else if (o.kind === 'box' && o.look === 'dropship') {
      // A landed dropship: a hull on legs, stub wings, a ramp down at the back.
      const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1), mx = (o.x0 + o.x1) / 2, h = o.y1 - o.y0;
      block(o.s0 + 1, o.s1 - 1.5, o.x0 + 3, o.x1 - 3, o.y0 + 1.5, o.y1 - 0.9, CHAR);
      block(o.s0 + 2.5, o.s1 - 5, o.x0 + 3.6, o.x1 - 3.6, o.y1 - 0.9, o.y1 - 0.05, tint(CHAR, 0.8));
      block(o.s0 + 5, o.s1 - 3, o.x0 + 0.1, o.x1 - 0.1, o.y0 + h * 0.42, o.y0 + h * 0.62, RUST);
      for (const x of [o.x0 + 0.1, o.x1 - 1.7]) block(o.s0 + 4, o.s1 - 2, x, x + 1.6, o.y0 + h * 0.3, o.y0 + h * 0.74, tint(CHAR, 0.7));
      for (const s of [o.s0 + 2.5, o.s1 - 4]) for (const x of [o.x0 + 3.2, o.x1 - 4]) block(s, s + 0.8, x, x + 0.8, o.y0, o.y0 + 1.5, HULL);
      solid.quad(P(o.s1 - 1.5, mx - 2, o.y0 + 1.6), P(o.s1 - 1.5, mx + 2, o.y0 + 1.6), P(o.s1 - 0.1, mx + 2, o.y0 + 0.05), P(o.s1 - 0.1, mx - 2, o.y0 + 0.05), tint(CHAR, 0.6), P(mid, mx, 1e4));
      lamp(o.s0 + 0.9, o.s0 + 1.05, mx - 1.6, mx + 1.6, o.y1 - 2.6, o.y1 - 1.9, AMBER);                    // the cockpit, towards the mech
      for (const x of [o.x0 + 0.1, o.x1 - 0.5]) lamp(o.s0 + 4.9, o.s0 + 5.3, x, x + 0.4, o.y0 + h * 0.62, o.y0 + h * 0.62 + 0.4, RED);
      lamp(mid - 0.3, mid + 0.3, mx - 0.3, mx + 0.3, o.y1 - 0.05, o.y1 + 0.5, RED);
      for (const [i, j] of [[4, 5], [6, 7], [4, 6], [5, 7]]) seg(c[i], c[j], MARK);
    } else if (o.kind === 'box') {
      const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1);
      heap.box(c, ROCK);
    } else if (o.closing && o.closing.drop) {
      // The felled tree. It hangs in a group of its own, lowered as it falls.
      const group = new THREE.Group(), fall = new THREE.Group(), w = wallX(mid) + 4, r = (o.s1 - o.s0) / 2;
      group.matrixAutoUpdate = false;
      placeAt(mid, 0, 0, group.matrix);
      const log = new THREE.Mesh(logGeo, barkMat.clone());
      log.material.color.setRGB(BARK[0] * 1.1, BARK[1] * 1.1, BARK[2] * 1.1);
      log.rotation.z = Math.PI / 2;
      log.scale.set(r, 2 * w, r);
      fall.add(log);
      // Its branches and leaves stand over it: nothing gets by above.
      for (let k = 0; k < 9; k++) {
        const leaves = new THREE.Mesh(blobGeo, leafMat.clone());
        const c = tint(pick(LEAVES), 1.1);
        leaves.material.color.setRGB(c[0], c[1], c[2]);
        const big = 4.5 + rnd() * 3;
        leaves.position.set((k / 8 * 2 - 1) * (w - 3), r + big * 0.5 + rnd() * 5, (rnd() - 0.5) * 2);
        leaves.scale.set(big, big * 0.7, big * 0.55);
        fall.add(leaves);
      }
      // Marker lamps along its under side.
      for (let x = -w + 4; x < w - 3; x += 5) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(2, 0.25, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(RED[0], RED[1], RED[2]) }));
        m.position.set(x + 1, -r - 0.1, r * 0.6);
        fall.add(m);
      }
      group.add(fall);
      scene.add(group);
      doors.push({ index, update(now) {
        fall.position.y = gapMidY(now) + gapHalfHeight(now) + r;
        fall.rotation.z = 0.1 * (1 - now.closing.k);
      } });
    } else {
      // A wall of roots with a way through, its rim grown over with light.
      const w = wallX(mid), top = roofY(mid), bottom = floorY(mid), dark = tint(BARK, 0.42);
      const slab = (x0, x1, y0, y1) => { if (x1 - x0 > 0.05 && y1 - y0 > 0.05) heap.box(corners(o.s0, o.s1, x0, x1, y0, y1), tint(dark, 0.8 + 0.4 * rnd())); };
      const x0 = o.gx - o.gw, x1 = o.gx + o.gw, y0 = o.gy - o.gh, y1 = o.gy + o.gh;
      slab(-w, x0, bottom, top); slab(x1, w, bottom, top); slab(x0, x1, y1, top); slab(x0, x1, bottom, y0);
      // Roots as thick as trunks round the gap, and more of them across the wall.
      logAcross(mid, x0 - 2, x1 + 2, y1 + 0.9, 1.1); logAcross(mid, x0 - 2, x1 + 2, y0 - 0.9, 1.1);
      for (const x of [x0 - 1, x1 + 1]) { const q = P(mid, x, bottom); trunk(mid, q[0], q[2], q[1], q[1] + top - bottom, 1.1, tint(BARK, 0.9), 0); }
      for (let k = 0; k < 5; k++) {
        const x = (rnd() * 2 - 1) * w;
        if (x > x0 - 2.5 && x < x1 + 2.5) continue;
        const q = P(mid + (rnd() - 0.5) * 2, x, bottom);
        trunk(mid, q[0], q[2], q[1], q[1] + top - bottom, 0.7 + rnd() * 0.9, tint(BARK, 0.8), 0.25);
      }
      const t = 0.22, s = o.s0 - 0.08;
      lamp(s, s + 0.3, x0 - t, x1 + t, y0 - t, y0, GREEN); lamp(s, s + 0.3, x0 - t, x1 + t, y1, y1 + t, GREEN);
      lamp(s, s + 0.3, x0 - t, x0, y0, y1, GREEN); lamp(s, s + 0.3, x1, x1 + t, y0, y1, GREEN);
    }
  });

  // --- What the enemy has set up: something under each turret, a vine for each mine
  for (const sp of stage.spawns) {
    if (sp.type === 'mine' && look(sp.s) !== 'sea' && look(sp.s) !== 'beach') {
      seg(P(sp.s, sp.x, sp.y + 1.2), P(sp.s, sp.x + (rnd() - 0.5) * 3, sectionValue(sp.s, 'roof') > 0.5 ? roofY(sp.s) : sp.y + 34), [0.05, 0.12, 0.04]);
    } else if (sp.type === 'mine') {
      // A floating one rides on a buoy.
      const f = floorY(sp.s);
      if (sp.y - f < 7) { block(sp.s - 0.7, sp.s + 0.7, sp.x - 0.7, sp.x + 0.7, f - 0.3, f + 0.5, RUST); seg(P(sp.s, sp.x, f + 0.5), P(sp.s, sp.x, sp.y - 1.2), [0.3, 0.08, 0.06]); }
    } else if (sp.type === 'turret' && sp.where === 'floor') {
      const f = floorY(sp.s), q = P(sp.s, sp.x, f);
      topAt(q[0], q[2], 0, T);
      if (T.kind === WATER) {
        // A picket boat, its bow to the mech.
        const b0 = sp.s - 8, b1 = sp.s - 3, b2 = sp.s + 5, hw = 2.3, y0 = f - 0.5, y1 = f + 0.6;
        solid.box([P(b0, sp.x - 0.15, y0), P(b1, sp.x - hw * 0.8, y0), P(b0, sp.x + 0.15, y0), P(b1, sp.x + hw * 0.8, y0),
          P(b0, sp.x - 0.3, y1 + 0.5), P(b1, sp.x - hw, y1), P(b0, sp.x + 0.3, y1 + 0.5), P(b1, sp.x + hw, y1)], HULL);
        solid.box([P(b1, sp.x - hw * 0.8, y0), P(b2, sp.x - hw * 0.7, y0), P(b1, sp.x + hw * 0.8, y0), P(b2, sp.x + hw * 0.7, y0),
          P(b1, sp.x - hw, y1), P(b2, sp.x - hw * 0.9, y1), P(b1, sp.x + hw, y1), P(b2, sp.x + hw * 0.9, y1)], HULL);
        block(sp.s + 2, sp.s + 4.4, sp.x - 1.3, sp.x + 1.3, y1, y1 + 1.5, CHAR);
        lamp(sp.s + 1.95, sp.s + 2.05, sp.x - 1, sp.x + 1, y1 + 0.9, y1 + 1.2, WINDOW);
        lamp(sp.s + 3, sp.s + 3.3, sp.x - 0.15, sp.x + 0.15, y1 + 1.5, y1 + 2.6, RED);
      } else {
        // A plate on the ground, or lashed across the treetops.
        block(sp.s - 2.6, sp.s + 2.6, sp.x - 2.6, sp.x + 2.6, f - 0.6, f + 0.28, STEEL);
        for (const k of [-1, 1]) lamp(sp.s - 2.7, sp.s - 2.55, sp.x + k * 2.2 - 0.3, sp.x + k * 2.2 + 0.3, f + 0.05, f + 0.25, AMBER);
      }
    }
  }

  // --- The carrier: a long hull under the round deck the arena draws, its stern
  // to the path, and its lamps, which are seen long before it is.
  {
    const Y = A.floorY, WL = Y - 16, top = Y - 0.35;
    const L = (s, x, y) => P(A.cs + s, A.cx + x, y);
    // Along its length: [s from the middle of the deck, half-width at the deck, half-width at the water].
    const line = [[-212, 58, 44], [-150, 72, 54], [140, 72, 54], [300, 50, 34], [420, 4, 1]];
    for (let i = 0; i < line.length - 1; i++) {
      const [s0, w0, b0] = line[i], [s1, w1, b1] = line[i + 1];
      solid.box([L(s0, -b0, WL - 2), L(s1, -b1, WL - 2), L(s0, b0, WL - 2), L(s1, b1, WL - 2), L(s0, -w0, top), L(s1, -w1, top), L(s0, w0, top), L(s1, w1, top)], i === 0 ? tint(STEEL, 0.85) : HULL);
      // A row of lit ports down each side, and the deck's edge picked out.
      for (const side of [-1, 1]) {
        for (let k = 0.04; k < 0.97; k += 12 / (s1 - s0)) {
          if (rnd() < 0.3) continue;
          const s = lerp(s0, s1, k), w = lerp(lerp(b0, w0, 0.72), lerp(b1, w1, 0.72), k) + 0.15, dw = (lerp(b1, w1, 0.72) - lerp(b0, w0, 0.72)) / (s1 - s0) * 4;
          glow.quad(L(s, side * w, Y - 5.2), L(s + 4, side * (w + dw), Y - 5.2), L(s + 4, side * (w + dw), Y - 4.4), L(s, side * w, Y - 4.4), WINDOW);
        }
        glow.quad(L(s0, side * (w0 + 0.1), top - 0.5), L(s1, side * (w1 + 0.1), top - 0.5), L(s1, side * (w1 + 0.1), top - 0.2), L(s0, side * (w0 + 0.1), top - 0.2), COOL);
      }
    }
    // The stern: its lamps, and a lit lane up the deck to the shield.
    const stern = line[0][0];
    for (const [x, col] of [[-50, RED], [50, GREEN], [-24, WINDOW], [24, WINDOW]]) glow.box([L(stern - 0.4, x - 1.2, Y - 6), L(stern, x - 1.2, Y - 6), L(stern - 0.4, x + 1.2, Y - 6), L(stern, x + 1.2, Y - 6),
      L(stern - 0.4, x - 1.2, Y - 4), L(stern, x - 1.2, Y - 4), L(stern - 0.4, x + 1.2, Y - 4), L(stern, x + 1.2, Y - 4)], col);
    for (let s = stern + 6; s < -104; s += 12) {
      for (const x of [-20, 20]) glow.quad(L(s, x - 0.4, top + 0.06), L(s + 3, x - 0.4, top + 0.06), L(s + 3, x + 0.4, top + 0.06), L(s, x + 0.4, top + 0.06), GREEN);
      glow.quad(L(s, -0.3, top + 0.06), L(s + 6, -0.3, top + 0.06), L(s + 6, 0.3, top + 0.06), L(s, 0.3, top + 0.06), [0.5, 0.5, 0.46]);
    }
    // Forward of the shield: a second tower and a mast, for the shape of it far off.
    const fore = (s0, s1, x0, x1, y0, y1, col) => solid.box([L(s0, x0, y0), L(s1, x0, y0), L(s0, x1, y0), L(s1, x1, y0), L(s0, x0, y1), L(s1, x0, y1), L(s0, x1, y1), L(s1, x1, y1)], col);
    fore(150, 215, 30, 52, top, Y + 22, tint(STEEL, 1.1));
    fore(165, 200, 34, 48, Y + 22, Y + 34, STEEL);
    fore(181, 183, 40, 42, Y + 34, Y + 58, HULL);
    for (let y = Y + 5; y < Y + 32; y += 6) glow.quad(L(149.9, 31, y), L(149.9, 51, y), L(149.9, 51, y + 0.9), L(149.9, 31, y + 0.9), WINDOW);
    glow.box([L(180.6, 39.6, Y + 58), L(183.4, 39.6, Y + 58), L(180.6, 42.4, Y + 58), L(183.4, 42.4, Y + 58), L(180.6, 39.6, Y + 59.4), L(183.4, 39.6, Y + 59.4), L(180.6, 42.4, Y + 59.4), L(183.4, 42.4, Y + 59.4)], RED);
    // The main guns that lay the barrage, either side of the bow.
    for (const x of [-34, 34]) { fore(250, 280, x - 9, x + 9, top, Y + 6, CHAR); fore(228, 252, x - 1.6, x + 1.6, Y + 3, Y + 5.4, HULL); }
  }

  crowns.build(); trunks.build(); logs.build(); plants.build();
  scene.add(heap.mesh(landMat));

  // --- The sky and the sea ----------------------------------------------------------
  const { sky, uniforms: skyU } = buildSky();
  const stern = P(A.cs - 212, A.cx, 0);
  const { sea, uniforms: seaU } = buildSea(SEA, shore, { x: stern[0], z: stern[2] });
  scene.add(sea);

  // --- The barrage: a band on the water where a line of shells will land, two
  // bright lines closing on it, and then the water they throw up.
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // The water thrown up: plumes side by side, each its own height, in three
  // ranks one behind another, bright at the foot and gone at the top.
  const sheet = new THREE.BufferGeometry();
  {
    const pos = [], col = [], N = 26;
    for (const z of [-0.5, 0, 0.5]) {
      const tall = (i) => (i <= 0 || i >= N ? 0.12 : (0.45 + 0.55 * hash2(i * 7 + 3, Math.round(z * 10) + 40)) * (z === 0 ? 1 : 0.7));
      for (let i = 0; i < N; i++) {
        const x0 = i / N - 0.5, x1 = (i + 1) / N - 0.5, h0 = tall(i), h1 = tall(i + 1);
        for (let j = 0; j < 4; j++) {
          const a = j / 4, b = (j + 1) / 4, ca = Math.pow(1 - a, 1.6), cb = Math.pow(1 - b, 1.6);
          for (const [x, y, c] of [[x0, a * h0, ca], [x1, a * h1, ca], [x1, b * h1, cb], [x0, a * h0, ca], [x1, b * h1, cb], [x0, b * h0, cb]]) { pos.push(x, y, z); col.push(0.2 * c, 0.25 * c, 0.28 * c); }
        }
      }
    }
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sheet.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const additive = (extra) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra });
  const shelling = [];
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(flat, additive()), a = new THREE.Mesh(flat, additive()), b = new THREE.Mesh(flat, additive());
    const wall = new THREE.Mesh(sheet, additive({ vertexColors: true }));
    for (const m of [band, a, b, wall]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); }
    shelling.push({ band, a, b, wall });
  }
  const SPRAY = new THREE.Color(0.55, 0.7, 0.8), SPRAY_UP = new THREE.Vector3(), SPRAY_V = new THREE.Vector3(), landed = new Set();

  // --- Each picture: the light for where the mech is, and what moves ----------------
  const now = {}, sunDir = new THREE.Vector3(), keyDir = new THREE.Vector3(), C = new THREE.Color();
  const aim = (az, el, out) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const base = { rim: lights.rim.intensity, fill: lights.fill.intensity };
  let clock = 0, sprayT = 0;
  function frame(sim, dt, camera, fx) {
    const p = sim.player;
    clock += dt;
    dayAt(p.s, now);
    aim(now.az, now.el, sunDir); aim(now.laz, now.lel, keyDir);
    scene.fog.color.setRGB(now.fog[0], now.fog[1], now.fog[2]);
    scene.fog.near = now.near; scene.fog.far = now.far;
    if (scene.background) scene.background.copy(scene.fog.color);
    scene.environmentIntensity = now.env;
    renderer.toneMappingExposure = now.expo;
    lights.hemi.color.setRGB(now.sky[0], now.sky[1], now.sky[2]);
    lights.hemi.groundColor.setRGB(now.ground[0], now.ground[1], now.ground[2]);
    lights.hemi.intensity = now.hemi;
    lights.key.color.setRGB(now.lcol[0], now.lcol[1], now.lcol[2]);
    lights.key.intensity = now.key;
    lights.key.position.copy(keyDir);
    lights.rim.intensity = base.rim * now.rim; lights.fill.intensity = base.fill * now.rim;
    shaftMat.color.setScalar(now.shaft);

    skyU.uTop.value.setRGB(now.top[0], now.top[1], now.top[2]);
    skyU.uHor.value.setRGB(now.hor[0], now.hor[1], now.hor[2]);
    skyU.uFog.value.copy(scene.fog.color);
    skyU.uSun.value.copy(sunDir);
    skyU.uSunCol.value.setRGB(now.sun[0], now.sun[1], now.sun[2]);
    skyU.uCloud.value.setRGB(now.cloud[0], now.cloud[1], now.cloud[2]);
    skyU.uClouds.value = now.clouds; skyU.uStars.value = now.stars; skyU.uTime.value = clock;

    seaU.uTime.value = clock;
    seaU.uDeep.value.setRGB(now.deep[0], now.deep[1], now.deep[2]);
    seaU.uShallow.value.setRGB(now.shallow[0], now.shallow[1], now.shallow[2]);
    seaU.uTop.value.copy(skyU.uTop.value); seaU.uHor.value.copy(skyU.uHor.value); seaU.uFog.value.copy(scene.fog.color);
    seaU.uSun.value.copy(sunDir); seaU.uSunCol.value.copy(skyU.uSunCol.value);
    // Foam is lit by the sky: bright by day, grey at night.
    const lit = 0.25 * now.hemi * (now.sky[0] + now.sky[1] + now.sky[2]) + 0.25 * now.key * Math.max(0, keyDir.y);
    seaU.uFoam.value.setRGB(0.9 * lit + 0.02 + 0.5 * now.hor[0], 0.92 * lit + 0.025 + 0.5 * now.hor[1], 0.95 * lit + 0.03 + 0.5 * now.hor[2]);
    seaU.uNear.value = now.near; seaU.uFar.value = now.far;
    sea.position.x = camera.position.x; sea.position.z = camera.position.z;

    // The barrage.
    const path = sim.mode === 'path';
    for (let i = 0; i < shelling.length; i++) {
      const g = shelling[i], b = path ? sim.barrages[i] : null;
      g.band.visible = g.a.visible = g.b.visible = !!b && b.t > 0;
      g.wall.visible = !!b && b.t <= 0;
      if (!b) continue;
      const f = floorY(b.s) + 0.12, mid = (b.x0 + b.x1) / 2, wide = b.x1 - b.x0;
      if (b.t > 0) {
        const k = b.t / CFG.BARRAGE_FUSE, beat = 0.75 + 0.25 * Math.sin(clock * (10 + 26 * (1 - k)));
        placeAt(b.s, mid, f, g.band.matrix).scale(SC.set(wide, 1, 2 * CFG.BARRAGE_DEPTH));
        g.band.material.color.setRGB(0.5, 0.06, 0.03).multiplyScalar((0.35 + 0.75 * (1 - k)) * beat);
        const out = CFG.BARRAGE_DEPTH * (0.1 + 2.2 * k);
        placeAt(b.s - out, mid, f + 0.05, g.a.matrix).scale(SC.set(wide, 1, 0.7));
        placeAt(b.s + out, mid, f + 0.05, g.b.matrix).scale(SC.set(wide, 1, 0.7));
        g.a.material.color.setRGB(3.2, 1.0, 0.35).multiplyScalar(0.5 + 1 - k); g.b.material.color.copy(g.a.material.color);
      } else {
        const u = 1 - b.wall / CFG.BARRAGE_WALL, tall = 40 * Math.sqrt(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)));
        placeAt(b.s, mid, f, g.wall.matrix).scale(SC.set(wide, tall, 9));
        g.wall.material.color.setScalar((1 - u * u) * (0.4 + 1.1 * lit));
        if (!landed.has(b.id)) {
          // They have just landed: a burst of spray all along the line.
          landed.add(b.id);
          placeAt(b.s, 0, 0, M); SPRAY_UP.setFromMatrixColumn(M, 1);
          C.copy(SPRAY).multiplyScalar(0.4 + 1.6 * lit);
          for (let x = b.x0 + 2; x < b.x1; x += 5) {
            tools.world(b.s, x, f, V);
            fx.flash(V, null, 9, C, 0.5, 1.1);
            fx.dust(V, SPRAY_UP, 3, C, 22, 2.4);
            V.addScaledVector(SPRAY_UP, 4);
            fx.sparks(V, SPRAY_V.copy(SPRAY_UP).multiplyScalar(30), 4, C, 16, 0.3, 0.9);
          }
        }
      }
      for (const m of [g.band, g.a, g.b, g.wall]) m.matrixWorldNeedsUpdate = true;
    }

    // Spray: low over water, the mech throws it up behind.
    sprayT -= dt;
    if (path && dt > 0 && sprayT <= 0 && sim.state === 'play') {
      const f = floorY(p.s), low = p.y - CFG.PLAYER_RADIUS - f;
      if (low < 4.5) {
        tools.world(p.s, p.x, f, V);
        topAt(V.x, V.z, 0, T);
        if (T.kind === WATER) {
          sprayT = 0.02;
          const k = 1 - low / 4.5;
          C.copy(SPRAY).multiplyScalar((0.15 + 0.6 * lit) * k);
          V.y = SEA + 0.2;
          for (const side of [-1, 1]) {
            placeAt(p.s, 0, 0, M); SPRAY_UP.setFromMatrixColumn(M, 0).multiplyScalar(side * (6 + 8 * Math.random())); SPRAY_UP.y = 5 + 6 * k;
            tools.world(p.s - 1, p.x + side * 0.8, f, V); V.y = SEA + 0.2;
            fx.spawn({ p: V, v: SPRAY_UP, size: 0.5 + 0.7 * k, grow: 2.2, color: C, life: 0.4 + 0.3 * Math.random(), drag: 2.2, fade: 1.5 });
          }
        }
      }
    }
  }

  return { sky, frame };
}
