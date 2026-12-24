// coast.js — stage 2's place, Ilmara Coast: a jungle seen from over its
// canopy, the trench the path cuts down through it, the root-roofed deep wood,
// a beach, the open sea, and the carrier whose deck the stage ends on. Also
// the sky and the light, which run from afternoon to night by distance along
// the path, and the few things here that move: the felled tree, the barrage
// and the spray off the water.
//
// Trees are a few shapes drawn many at a time (scatter): trunks with buttress
// roots, limbs, palms, whose bark is painted here on a canvas. Where the crowns
// and the undergrowth stand is said here; how they are drawn is forest.js's, from
// the leaves in leaves.js. The water, its waves and the sand they run up are
// shore.js's, and the smoke over the beachhead plumes.js's. `foe` says how
// enemies should be drawn against the sky of the moment, which render.js reads
// through world.js.
//
// The land is one function of where a point is in the world (topAt): how far
// it is from a straight shoreline decides sand, scrub or forest, so the sea
// can be one flat sheet. The path's tube is cut into that. world.js calls
// buildCoast in place of the station's hull, and hands it its own heaps of
// metal and lamps for the things here that are made of metal.

import * as THREE from 'three';
import { STARS_GL } from './stars.js';
import { CFG } from '../config.js';
import { NOISE_GLSL, buildShore, waterline } from './shore.js';
import { createSmoke } from './plumes.js';
import { dice, leafPictures } from './leaves.js';
import { forestKit, createForest } from './forest.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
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
const BLOOM = [0.3, 0.27, 0.09], FLUSH = [0.17, 0.27, 0.05];     // a crown in flower, and one in new leaf
const BARK = [0.2, 0.15, 0.1], MOSS = [0.08, 0.14, 0.05], SOIL = [0.11, 0.085, 0.05];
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
// foe, lamp: how much of its paint and of its lamps an enemy shows there.
const DAY = [
  { s: 0, az: 0.9, el: 0.8, sun: [1, 0.93, 0.8], laz: 0.9, lel: 0.8, lcol: [1, 0.95, 0.86], key: 1.25, rim: 0.7,
    top: [0.045, 0.16, 0.42], hor: [0.36, 0.52, 0.68], fog: [0.33, 0.47, 0.6], near: 240, far: 2700,
    sky: [0.5, 0.66, 0.9], ground: [0.09, 0.15, 0.05], hemi: 0.6, env: 0.5, stars: 0, cloud: [0.82, 0.86, 0.9], clouds: 0.75,
    deep: [0.015, 0.075, 0.13], shallow: [0.05, 0.27, 0.27], shaft: 0, gloom: 0, expo: 1.0, foe: 1, lamp: 1 },
  { s: 850 },
  // Under the trees: the sun comes down in shafts, and the rest is green shade.
  { s: 1350, key: 0.62, sky: [0.3, 0.5, 0.26], ground: [0.05, 0.09, 0.03], hemi: 0.52, fog: [0.1, 0.2, 0.11], near: 110, far: 1000, shaft: 1, env: 0.42 },
  { s: 2780 },
  // Deep wood: gloom, green and then amber as the sun gets low outside.
  { s: 3050, key: 0.1, rim: 0.45, sky: [0.14, 0.4, 0.2], ground: [0.03, 0.07, 0.03], hemi: 0.62, fog: [0.016, 0.05, 0.026], near: 60, far: 600, shaft: 0, gloom: 1, env: 0.3,
    az: 0.3, el: 0.16, laz: 0.3, lel: 0.2, sun: [1, 0.62, 0.28], lcol: [1, 0.7, 0.4], top: [0.09, 0.13, 0.34], hor: [0.8, 0.47, 0.24], cloud: [0.9, 0.55, 0.38], clouds: 0.85 },
  { s: 3900, sky: [0.44, 0.31, 0.1], ground: [0.07, 0.05, 0.016], fog: [0.07, 0.048, 0.018], far: 640 },
  { s: 4200 },
  // Out onto the beach at sundown.
  { s: 4480, gloom: 0, key: 1.2, rim: 0.8, sky: [0.6, 0.48, 0.46], ground: [0.22, 0.15, 0.08], hemi: 0.5, fog: [0.58, 0.38, 0.24], near: 300, far: 3600, env: 0.5,
    deep: [0.03, 0.06, 0.11], shallow: [0.12, 0.2, 0.2], foe: 0.55, lamp: 1.6 },
  { s: 5700, az: 0.2, el: 0.09, laz: 0.2, lel: 0.14 },
  // The crossing: the sun on the horizon, a little to one side of the way
  // ahead so that what flies there is not lost in it, then gone. Against
  // that sky the enemy is a dark shape with its lamps burning.
  { s: 6500, az: 0.27, el: 0.035, laz: 0.27, lel: 0.1, sun: [1, 0.42, 0.14], lcol: [1, 0.52, 0.26], key: 0.95, foe: 0.22, lamp: 2.6,
    top: [0.06, 0.06, 0.24], hor: [0.78, 0.31, 0.13], fog: [0.42, 0.2, 0.14], far: 4400, sky: [0.5, 0.34, 0.4], ground: [0.12, 0.08, 0.07], cloud: [0.85, 0.36, 0.22],
    deep: [0.02, 0.03, 0.07], shallow: [0.05, 0.08, 0.1] },
  { s: 7700, el: -0.07, laz: -0.5, lel: 0.5, sun: [0.75, 0.2, 0.1], lcol: [0.5, 0.56, 0.9], key: 0.42, rim: 0.9, stars: 0.5, foe: 0.7, lamp: 1.6,
    top: [0.016, 0.024, 0.1], hor: [0.28, 0.12, 0.17], fog: [0.075, 0.05, 0.1], far: 3600, sky: [0.26, 0.26, 0.46], ground: [0.04, 0.035, 0.05], hemi: 0.5,
    cloud: [0.2, 0.1, 0.16], clouds: 0.6, deep: [0.008, 0.012, 0.035], shallow: [0.012, 0.02, 0.045], env: 0.55 },
  // Night, up the wake.
  { s: 8650, el: -0.3, laz: -0.6, lel: 0.7, sun: [0.1, 0.03, 0.04], lcol: [0.55, 0.64, 0.95], key: 0.5, rim: 1, stars: 1, foe: 1, lamp: 1,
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
// the lots out of sight are not drawn. With a plainer shape given as well,
// a lot is drawn in full only near the mech (see `near`) and plainly beyond.
function scatter(scene, geometry, material, lot = 420, plain = null) {
  const lots = new Map(), built = [], every = [];
  return {
    add(s, matrix, col) {
      const k = Math.floor(s / lot);
      let b = lots.get(k);
      if (!b) lots.set(k, b = { m: [], c: [] });
      for (let i = 0; i < 16; i++) b.m.push(matrix.elements[i]);
      b.c.push(col[0], col[1], col[2]);
    },
    build() {
      for (const [k, b] of lots) {
        const mesh = new THREE.InstancedMesh(geometry, material, b.m.length / 16);
        mesh.instanceMatrix.array.set(b.m);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3);
        mesh.computeBoundingSphere();
        scene.add(mesh); every.push(mesh);
        if (!plain) continue;
        const far = new THREE.InstancedMesh(plain, material, mesh.count);
        far.instanceMatrix = mesh.instanceMatrix; far.instanceColor = mesh.instanceColor;
        far.boundingSphere = mesh.boundingSphere;
        scene.add(far);
        built.push({ from: k * lot, to: (k + 1) * lot, mesh, far });
      }
    },
    // s: where the mech is. Lots from a little behind it to `ahead` of it are drawn in full.
    near(s, ahead) { for (const b of built) { const full = b.to > s - 40 && b.from < s + ahead; b.mesh.visible = full; b.far.visible = !full; } },
    // Only the lots so near the eye are drawn at all.
    within(eye, reach) { for (const m of every) m.visible = m.boundingSphere.center.distanceTo(eye) - m.boundingSphere.radius < reach; },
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

// Painted pictures that tile, for what the trees are made of. They are grey,
// so that each tree's own colour can be laid over them, and each also stands
// in for how high the surface is, so the light catches it.
const painted = (canvas, renderer, wrap = true) => {
  const t = new THREE.CanvasTexture(canvas);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
};

// Bark: furrows running up the trunk, cracks across them, and patches of lichen.
function bark(renderer) {
  const W = 256, H = 512, c = document.createElement('canvas'), rnd = dice(977);
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#8c8880'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = rnd() * W, y = rnd() * H, r = 10 + rnd() * 26;
    for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { g.fillStyle = `rgba(${rnd() < 0.5 ? '200,205,190' : '60,58,52'},0.1)`; g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill(); }
  }
  for (let i = 0; i < 96; i++) {
    const x0 = rnd() * W, dark = i % 3 !== 0, f1 = 1 + Math.floor(rnd() * 3), f2 = 3 + Math.floor(rnd() * 4), p1 = rnd() * TAU, p2 = rnd() * TAU, sway = 2 + rnd() * 5;
    g.strokeStyle = dark ? `rgba(18,14,10,${0.3 + 0.45 * rnd()})` : `rgba(236,228,214,${0.12 + 0.22 * rnd()})`;
    g.lineWidth = dark ? 1.2 + rnd() * 3.2 : 1 + rnd() * 2.4;
    for (const ox of [-W, 0, W]) {
      g.beginPath();
      for (let y = -8; y <= H + 8; y += 8) { const x = x0 + ox + sway * Math.sin(y / H * TAU * f1 + p1) + 1.5 * Math.sin(y / H * TAU * f2 + p2); if (y < 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
  }
  for (let i = 0; i < 380; i++) { g.fillStyle = `rgba(14,11,8,${0.25 + 0.4 * rnd()})`; g.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 8, 1 + rnd() * 1.6); }
  const t = painted(c, renderer);
  t.repeat.set(2, 4);
  return t;
}

// One frond of a palm, lying along the picture: its rib, and the leaflets cut
// out either side of it. What is between them is see-through.
function frond(renderer) {
  const W = 256, H = 64, c = document.createElement('canvas'), rnd = dice(31);
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  for (let x = 5; x < 246; x += 6.2) {
    const u = x / W, reach = 29 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 0.55);
    for (const side of [-1, 1]) {
      const l = 165 + rnd() * 80;
      g.strokeStyle = `rgb(${Math.round(l * 0.82)},${Math.round(l)},${Math.round(l * 0.62)})`; g.lineWidth = 4.4;
      g.beginPath(); g.moveTo(x, H / 2); g.quadraticCurveTo(x + 6, H / 2 + side * reach * 0.6, x + 11 + rnd() * 3, H / 2 + side * reach); g.stroke();
    }
  }
  g.strokeStyle = '#d2d6ac'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(250, H / 2); g.stroke();
  return painted(c, renderer, false);
}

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
      ${STARS_GL}
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 col = mix(uHor, uTop, pow(up, 0.42));
        float sd = max(dot(d, uSun), 0.0);
        // The glow round the sun spreads along the horizon when it is low.
        float low = 1.0 - smoothstep(0.0, 0.45, uSun.y);
        float along = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 0.0);
        col += uSunCol * (pow(sd, 5.0) * 0.14 + pow(sd, 48.0) * 0.3 + low * pow(along, 6.0) * exp(-up * 7.0) * 0.4);
        // Cloud: streaks that thin out towards the horizon, lit on the sun's side.
        vec2 q = d.xz / (up + 0.14);
        float c = smoothstep(0.5, 0.78, fbm(q * vec2(0.9, 1.5) + vec2(uTime * 0.004, 3.0))) * smoothstep(0.015, 0.2, d.y) * uClouds;
        col = mix(col, uCloud * (0.55 + 0.45 * up) + uSunCol * (pow(sd, 3.0) * 0.45 + low * pow(along, 3.0) * 0.25), c * 0.85);
        col += uSunCol * pow(sd, 1500.0) * 6.0 * (1.0 - c);
        col += (vec3(0.8, 0.9, 1.0) * stars(d, 210.0, 0.996) + vec3(1.0, 0.85, 0.7) * stars(d, 85.0, 0.997) * 1.5) * uStars * smoothstep(0.0, 0.2, d.y) * (1.0 - c);
        // Below the horizon it is the haze, where the sea runs out.
        col = mix(col, uFog, smoothstep(0.0, -0.04, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10;
  return { sky, uniforms };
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
  // How far along that line the beach is seen close by, and so is a sheet of its
  // own (shore.js).
  const alongAt = (s) => { const q = P(s, 0, 0); return (q[2] - shore.z) * shore.nx - (q[0] - shore.x) * shore.nz; };
  const beach = [alongAt(first('beach').from - 180), alongAt(first('sea').from + 900)].sort((a, b) => a - b);
  const LEAF = 0, SCRUB = 1, SANDY = 2, WATER = 3;
  // What is seen from above at a point in the world: how high it is, and what.
  // far: 0..1, how far from the path this is being asked for; out there the
  // forest rolls into hills.
  function topAt(x, z, far, out) {
    const d = (x - shore.x) * shore.nx + (z - shore.z) * shore.nz;
    out.off = d;
    const along = (z - shore.z) * shore.nx - (x - shore.x) * shore.nz, edge = d - waterline(along);
    if (edge > 0) { out.h = SEA - Math.min(7, edge * 0.22); out.kind = WATER; return out; }
    if (d > -TREELINE) { out.h = SEA + 0.6 * smooth(-edge / 8) + 0.5 * smooth((-d - 30) / 16) * noise(x / 7, z / 7); out.kind = SANDY; return out; }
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

  const grainMap = grain(renderer, false), barkMap = bark(renderer);
  const frondMap = frond(renderer);
  const kit = forestKit(leafPictures(renderer), grainMap), woods = createForest(scene, kit), landMat = kit.ground;
  const barkMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true, map: barkMap, bumpMap: barkMap, bumpScale: 2.6, color: new THREE.Color(2.7, 2.7, 2.7) });
  const frondMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, vertexColors: true, map: frondMap, alphaTest: 0.35, side: THREE.DoubleSide, color: new THREE.Color(1.6, 1.6, 1.6) });
  const rockMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true, map: grainMap, bumpMap: grainMap, bumpScale: 1.6 });
  const plantMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const heap = new Heap();

  // --- The land: a sheet swept along the path. Across it, each line of points
  // is: far out on the left; the top of the left side of the tube; the tube's
  // floor; and the same on the right. Outside the tube a point takes the
  // land's own height. Inside it the floor is the tube's, or the land where
  // that is lower (the surf, the open sea). Where the land stands above the
  // floor, the side of the tube is a wall: the trench through the forest.
  {
    // Close together as far as the crowns are seen one by one, so that the
    // land is where topAt() says and none of them hangs over it.
    const OUT = [2600, 1700, 1100, 700, 430, 300, 210, 180, 158, 140, 124, 109, 95, 84, 73, 62];
    const pos = [], col = [], uv = [], kinds = [];
    const cols = OUT.length * 2 + 13;
    let rows = 0;
    // What is on it: leaves, the forest seen from above, or fallen leaves; else sand.
    const push = (p, c, leaves = 0, above = 0, fallen = 0) => { pos.push(p[0], p[1], p[2]); col.push(c[0], c[1], c[2]); uv.push(p[0] / 22, p[2] / 22); kinds.push(leaves, above, fallen); };
    // The beach is laid over this (shore.js), so here it lies a little deeper.
    const under = (T) => (T.kind === SANDY || T.kind === WATER ? 0.4 : 0);
    const landCol = (x, z, kind, h) => (kind === LEAF ? leafAt(x, z) : kind === SCRUB ? mix3(SAND, SCRUBBY, 0.5 + 0.5 * noise(x / 5, z / 5))
      : kind === SANDY ? tint(mix3(WET, SAND, smooth((h - SEA - 0.1) / 0.5)), 0.86 + 0.28 * noise(x / 3, z / 3)) : WET);
    for (let s = S0; s <= S1 + 1e-6; s += DS, rows++) {
      const w = wallX(s), fy = floorY(s), roofed = sectionValue(s, 'roof');
      // The lines far out are wide apart, so one that falls on the sand with trees on
      // the next is drawn in to the foot of the trees: else the land between the
      // two would stand up through the beach.
      const wooded = (x) => { const q = P(s, x, 0); topAt(q[0], q[2], 0, T); return T.kind === LEAF || T.kind === SCRUB; };
      const drawnIn = (x, ...beside) => {
        const trees = wooded(x) ? undefined : beside.find((b) => b && wooded(b));
        if (!trees) return x;
        let from = x, to = trees;
        for (let i = 0; i < 12; i++) { const mid = (from + to) / 2; if (wooded(mid)) to = mid; else from = mid; }
        return to;
      };
      const outside = (x, green = 0) => {
        const q = P(s, x, 0), far = smooth((Math.abs(x) - 320) / 900);
        topAt(q[0], q[2], far, T);
        q[1] = T.h - (green ? 0.4 : under(T));
        const c = landCol(q[0], q[2], T.kind, T.h);
        // Near the path the crowns stand on this; it is the dark between them.
        // The bank down to the sand greens over as it climbs.
        const wood = T.kind === LEAF ? 1 : T.kind === SCRUB ? Math.max(green, 0.9 * smooth((-T.off - TREELINE - 1) / 14)) : 0, above = wood * smooth((Math.abs(x) - 130) / 60);
        push(q, T.kind === LEAF ? tint(c, 0.5 + 0.5 * above) : mix3(c, leafAt(q[0], q[2]), wood), wood, above);
      };
      const side = (sign) => {
        // The wall's foot and its top, in shade, then the first of the land beyond.
        const q = P(s, sign * w, fy);
        topAt(q[0], q[2], 0, T);
        T.h -= under(T);
        const foot = [q[0], Math.min(q[1], T.h), q[2]], top = [q[0], Math.max(T.h, foot[1]), q[2]];
        const wall = top[1] - foot[1] > 1.5;
        const shade = wall ? tint(LEAVES[3], 0.55) : landCol(q[0], q[2], T.kind, T.h);
        return { foot, top, shade, leaves: wall || T.kind === LEAF ? 1 : 0 };
      };
      const inside = (x) => {
        const q = P(s, x, fy);
        topAt(q[0], q[2], 0, T);
        T.h -= under(T);
        const trench = T.h > q[1] + 3;
        let c;
        if (trench) {
          // The forest floor: soil and moss, with pools of light where the sun gets down. None under the roof.
          const pool = smooth((noise(q[0] / 11 + 5, q[2] / 11) - 0.6) / 0.2) * (1 - roofed);
          c = tint(mix3(SOIL, MOSS, noise(q[0] / 6, q[2] / 6)), 0.75 + 1.5 * pool);
        } else { c = landCol(q[0], q[2], T.kind, Math.min(T.h, q[1])); if (T.kind === LEAF) c = tint(c, 0.5); }
        q[1] = Math.min(q[1], T.h) - (T.kind === LEAF && !trench ? 1.2 + 2.6 * noise(q[0] / 5, q[2] / 5) : 0.04);
        push(q, c, !trench && T.kind === LEAF ? 1 : 0, 0, trench ? 1 : 0);
      };
      const far = (sign, i) => { const x = drawnIn(sign * OUT[i], sign * OUT[i - 1], sign * OUT[i + 1]); outside(x, x !== sign * OUT[i] && OUT[i] > 150 ? 0.8 : 0); };
      for (let i = 0; i < OUT.length; i++) far(-1, i);
      outside(-(w + 16)); outside(-(w + 6));
      const L = side(-1), R = side(1);
      push(L.top, L.shade, L.leaves); push(L.foot, L.shade, L.leaves);
      for (const k of [-1, -0.5, 0, 0.5, 1]) inside(k * w);
      push(R.foot, R.shade, R.leaves); push(R.top, R.shade, R.leaves);
      outside(w + 6); outside(w + 16);
      for (let i = OUT.length - 1; i >= 0; i--) far(1, i);
    }
    // The land stops at the foot of the trees where the beach is a sheet of its
    // own: what would lie under that is left out, and what goes over the edge is
    // cut along it, so that none of it stands up through the sand.
    const out = (i) => (pos[i * 3] - shore.x) * shore.nx + (pos[i * 3 + 2] - shore.z) * shore.nz + TREELINE;
    const along = (i) => (pos[i * 3 + 2] - shore.z) * shore.nx - (pos[i * 3] - shore.x) * shore.nz;
    const cuts = new Map();
    const cut = (i, j) => {
      const key = Math.min(i, j) * 1e6 + Math.max(i, j);
      if (!cuts.has(key)) {
        const k = out(i) / (out(i) - out(j)), between = (list, n, m) => lerp(list[i * n + m], list[j * n + m], k), dry = out(i) < 0 ? i : j;
        const x = between(pos, 3, 0), z = between(pos, 3, 2);
        topAt(x + shore.nx * -0.1, z + shore.nz * -0.1, 0, T);
        cuts.set(key, pos.length / 3);
        pos.push(x, Math.min(T.h - 0.1, between(pos, 3, 1)), z);
        for (let m = 0; m < 3; m++) { col.push(between(col, 3, m)); kinds.push(m ? 0 : 0.6 * kinds[dry * 3]); }
        uv.push(between(uv, 2, 0), between(uv, 2, 1));
      }
      return cuts.get(key);
    };
    const lay = (index, ...three) => {
      const over = three.filter((i) => out(i) > 0).length;
      if (!over || three.some((i) => along(i) < beach[0] + 6 || along(i) > beach[1] - 6)) { index.push(...three); return; }
      if (over === 3) return;
      const kept = [];
      three.forEach((i, n) => {
        const j = three[(n + 1) % 3];
        if (out(i) <= 0) kept.push(i);
        if (out(i) * out(j) < 0) kept.push(cut(i, j));
      });
      for (let n = 2; n < kept.length; n++) index.push(kept[0], kept[n - 1], kept[n]);
    };
    const g = new THREE.BufferGeometry(), whole = [];
    // In pieces, so that what is out of sight is not drawn: so far along, and
    // the middle of it apart from each side.
    const LONG = 100, ACROSS = [0, 8, cols - 9, cols - 1], pieces = [];
    for (let r0 = 0; r0 < rows - 1; r0 += LONG) for (let k = 0; k < 3; k++) {
      const index = [];
      for (let r = r0; r < Math.min(rows - 1, r0 + LONG); r++) for (let c = ACROSS[k]; c < ACROSS[k + 1]; c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        // Leave out what is under water for good.
        if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]) < SEA - 0.6) continue;
        // Cut across the way that is nearer to level.
        const level = Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1]);
        if (level && k !== 1) { lay(index, a, d, e); lay(index, a, e, b); } else { lay(index, a, d, b); lay(index, b, d, e); }
      }
      if (index.length) { pieces.push(index); for (const i of index) whole.push(i); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('ground', new THREE.Float32BufferAttribute(kinds, 3));
    g.setIndex(whole);
    g.computeVertexNormals();
    for (const index of pieces) {
      const piece = new THREE.BufferGeometry(), box = new THREE.Box3();
      for (const k in g.attributes) piece.setAttribute(k, g.attributes[k]);
      piece.setIndex(index);
      for (const i of index) box.expandByPoint(V.fromBufferAttribute(g.attributes.position, i));
      piece.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      scene.add(new THREE.Mesh(piece, landMat));
    }
  }

  // --- The roof over the deep wood: the canopy closing in from both sides --------
  const roof = new Heap();
  for (let s = S0; s < S1; s += DS) {
    const n = s + DS, r0 = sectionValue(s, 'roof'), r1 = sectionValue(n, 'roof');
    if (r0 < 0.01 && r1 < 0.01) continue;
    for (const side of [-1, 1]) {
      const c = tint(LEAVES[3], 0.25 + 0.5 * noise(s / 9, side * 3));
      roof.quad(P(s, side * wallX(s), roofY(s)), P(n, side * wallX(n), roofY(n)), P(n, side * wallX(n) * (1 - r1), roofY(n)), P(s, side * wallX(s) * (1 - r0), roofY(s)), c);
    }
  }

  // --- Shapes to scatter ------------------------------------------------------------
  // One swelling of a crown: a ball pushed in and out so it is not round, with
  // its points shared so the light runs smoothly over it.
  const lobe = (detail, seed) => {
    let g = new THREE.IcosahedronGeometry(1, detail);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = mergeVertices(g, 1e-4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.13 * Math.sin(3.1 * x + seed) * Math.sin(2.7 * y + 1.3 * seed) + 0.11 * Math.sin(4.3 * z + 2 * seed) * Math.cos(3.7 * x + seed) + 0.06 * Math.sin(7 * y + 5 * x + 3 * seed);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    return g;
  };
  // The plain ball of it, lit from above, for a glowing plant; and a rock,
  // which is the same ball, knocked about harder.
  const ballGeo = () => {
    const g = lobe(1, 2.7).scale(1, 0.9, 1);
    g.computeVertexNormals();
    const p = g.attributes.position, c = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), shade = 0.6 + 0.4 * smooth(y * 0.62 + 0.5);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = shade;
      uv[i * 2] = (x + 0.5 * y) * 1.5; uv[i * 2 + 1] = (z + 0.37 * y) * 1.5;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  const rockGeo = ballGeo();
  {
    const p = rockGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * hash2(Math.round(p.getX(i) * 91 + p.getZ(i) * 37), Math.round(p.getY(i) * 53)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
    rockGeo.computeVertexNormals();
  }

  // How thick a trunk is, of its width at the foot, at a height from 0 to 1 up
  // it: it tapers, and spreads into roots where it meets the ground.
  const flare = (y) => Math.pow(1 - y, 16);
  const girth = (y) => (1 - 0.18 * y) * (1 + 0.42 * flare(y));
  const white = (g) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  // A standing trunk, a unit tall from its foot. Its roots stand out from it
  // in five buttresses; it is mossy at the foot and in shade at the top.
  const postGeo = new THREE.CylinderGeometry(1, 1, 1, 15, 12, true).translate(0, 0.5, 0);
  {
    const p = postGeo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = Math.pow(p.getY(i), 2.4), a = Math.atan2(p.getZ(i), p.getX(i));       // more rings low down, where the shape is
      const root = 0.5 + 0.5 * Math.cos(5 * a + 0.7), f = flare(y);
      const k = (1 - 0.18 * y) * (1 + f * (0.1 + 1.1 * root * root)) * (1 + 0.04 * Math.sin(3 * a + 9 * y) + 0.03 * Math.sin(7 * a - 5 * y));
      p.setXYZ(i, Math.cos(a) * k, y, Math.sin(a) * k);
      const moss = 1 - smooth(y * 9), dim = 1 - 0.4 * smooth((y - 0.55) / 0.45), crease = 1 - 0.45 * f * (1 - root);
      c[i * 3] = lerp(1, 0.62, moss) * dim * crease; c[i * 3 + 1] = lerp(1, 0.95, moss) * dim * crease; c[i * 3 + 2] = lerp(1, 0.5, moss) * dim * crease;
    }
    postGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    postGeo.computeVertexNormals();
  }
  const postFarGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 3, true).translate(0, 0.5, 0);
  {
    const p = postFarGeo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = Math.pow(p.getY(i), 3), a = Math.atan2(p.getZ(i), p.getX(i)), k = girth(y), dim = 1 - 0.4 * smooth((y - 0.55) / 0.45);
      p.setXYZ(i, Math.cos(a) * k, y, Math.sin(a) * k);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = dim;
    }
    postFarGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    postFarGeo.computeVertexNormals();
  }
  // A fallen one, a unit long about its middle, with its ends closed; and a
  // plain stem, a unit long from its foot, for limbs, vines and palms.
  const logGeo = white(new THREE.CylinderGeometry(1, 1, 1, 14, 1, false));
  const stemGeo = white(new THREE.CylinderGeometry(0.88, 1, 1, 7, 1, true).translate(0, 0.5, 0));
  // The head of a palm: fronds that rise from the middle and arch over, each
  // a strip folded down its rib. The leaflets are cut out of it by frondMap.
  const palmGeo = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], col = [], N = 13, S = 7;
    for (let f = 0; f < N; f++) {
      const a = f / N * TAU + rnd() * 0.3, rise = 0.25 + rnd() * 0.95, L = 0.82 + rnd() * 0.3, wide = 0.2 + rnd() * 0.05;
      const ca = Math.cos(a), sa = Math.sin(a);
      let h = 0, v = 0, last = null;
      for (let i = 0; i <= S; i++) {
        const t = i / S, phi = rise - (rise + 1.15) * Math.pow(t, 1.25);
        // In the frond's own upright plane: h out from the middle, v up.
        const mid = [ca * h, v, sa * h], drop = 0.34 * wide;
        const edge = (k) => [mid[0] - sa * wide * k + ca * Math.sin(phi) * drop, mid[1] - Math.cos(phi) * drop, mid[2] + ca * wide * k + sa * Math.sin(phi) * drop];
        const row = [edge(-1), mid, edge(1)];
        if (last) {
          for (const j of [0, 1]) {
            const quad = [[last.row[j], last.t, j / 2], [row[j], t, j / 2], [row[j + 1], t, (j + 1) / 2], [last.row[j], last.t, j / 2], [row[j + 1], t, (j + 1) / 2], [last.row[j + 1], last.t, (j + 1) / 2]];
            for (const [p, u, w] of quad) { pos.push(p[0], p[1], p[2]); uv.push(u, w); const k = 0.55 + 0.45 * smooth(u * 2.5); col.push(k, k, k); }
          }
        }
        last = { row, t };
        h += Math.cos(phi) * L / S; v += Math.sin(phi) * L / S;
      }
    }
    palmGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    palmGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    palmGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    palmGeo.computeVertexNormals();
  }

  const trunks = scatter(scene, postGeo, barkMat, 140, postFarGeo), logs = scatter(scene, logGeo, barkMat), stems = scatter(scene, stemGeo, barkMat);
  const palms = scatter(scene, palmGeo, frondMat), rocks = scatter(scene, rockGeo, rockMat);
  const plants = scatter(scene, ballGeo(), plantMat);

  // A crown at a point in the world.
  const standing = new Map();
  const crown = (s, x, y, z, r, ry, col) => {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set((rnd() - 0.5) * 0.3, rnd() * TAU, (rnd() - 0.5) * 0.3)), SC.set(r, ry, r));
    woods.crown(M, col);
    const k = Math.floor(x / 16) + ':' + Math.floor(z / 16);
    if (r < 15) { if (!standing.has(k)) standing.set(k, []); standing.get(k).push([x, z, r * 0.8]); }
  };
  // Whether there is a crown over a point of the ground.
  const under = (x, z) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of standing.get((Math.floor(x / 16) + i) + ':' + (Math.floor(z / 16) + j)) || []) if ((c[0] - x) ** 2 + (c[1] - z) ** 2 < c[2] * c[2]) return true;
    return false;
  };
  // A trunk standing at (x, z), from y0 up to y1.
  const trunk = (s, x, z, y0, y1, r, col = tint(BARK, 0.7 + 0.6 * rnd()), lean = 0.05) => {
    M.compose(V.set(x, y0, z), Q.setFromEuler(E.set((rnd() - 0.5) * lean, rnd() * TAU, (rnd() - 0.5) * lean)), SC.set(r, y1 - y0, r));
    trunks.add(s, M, col);
  };
  // A stem from one point in the world to another.
  const UP = new THREE.Vector3(0, 1, 0), V2 = new THREE.Vector3();
  const limb = (s, a, b, r, col) => {
    V2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = V2.length();
    M.compose(V.set(a[0], a[1], a[2]), Q.setFromUnitVectors(UP, V2.divideScalar(len)), SC.set(r, len, r));
    stems.add(s, M, col);
  };
  // A log lying across the path at s, between x0 and x1, its middle at height y.
  const logAcross = (s, x0, x1, y, r, col = tint(BARK, 0.7 + 0.5 * rnd())) => {
    placeAt(s, (x0 + x1) / 2, y, M).multiply(M2.makeRotationZ(Math.PI / 2)).multiply(M2.makeRotationY(rnd() * TAU)).scale(SC.set(r, x1 - x0, r));
    logs.add(s, M, col);
  };
  // A tree that stands clear of the rest: its trunk from y0 to `top`, limbs
  // that spread from under the top, and a crown on the end of each.
  const tree = (s, x, z, y0, top, r, spread, bark, straight) => {
    trunk(s, x, z, y0, top, r, bark, straight ? 0 : 0.05);
    const n = 4 + Math.floor(rnd() * 2), a0 = rnd() * TAU;
    for (let k = 0; k < n; k++) {
      const a = a0 + k / n * TAU + (rnd() - 0.5) * 0.7, out = spread * (0.55 + 0.45 * rnd()), from = top - spread * (0.5 + 0.5 * rnd());
      const end = [x + Math.cos(a) * out, top + spread * (0.1 + 0.3 * rnd()), z + Math.sin(a) * out];
      limb(s, [x, from, z], end, r * (0.32 + 0.14 * rnd()), bark);
      const cr = spread * (0.55 + 0.3 * rnd());
      crown(s, end[0], end[1] + cr * 0.12, end[2], cr, cr * (0.62 + 0.14 * rnd()), tint(pick(LEAVES), 1.05 + 0.4 * rnd()));
    }
    const cr = spread * (0.7 + 0.2 * rnd());
    crown(s, x, top + spread * 0.42, z, cr, cr * 0.7, tint(pick(LEAVES), 1.2 + 0.3 * rnd()));
  };

  // --- The canopy: crowns over all the forest, close together near the path,
  // bigger and fewer far from it. Over the open tube they sit under its floor.
  for (let s = S0, row = 0; s < first('sea').from + 200; s += 13, row++) {
    const w = wallX(s), fy = floorY(s);
    const spots = [];
    for (let x = -52; x <= 52; x += 13) spots.push([x + (rnd() - 0.5) * 10, 6.5 + rnd() * 4.5, true]);
    for (let x = 66; x <= 158; x += 15) for (const k of [-1, 1]) spots.push([k * (x + (rnd() - 0.5) * 12), 7.5 + rnd() * 5, false]);
    if (row % 4 === 0) for (let x = 200; x <= 620; x += 52) for (const k of [-1, 1]) spots.push([k * (x + (rnd() - 0.5) * 36), 19 + rnd() * 14, false]);
    for (const [x, r, near] of spots) {
      const q = P(s + (rnd() - 0.5) * 11, x, fy);
      topAt(q[0], q[2], smooth((Math.abs(x) - 320) / 900), T);
      if (T.kind !== LEAF) continue;
      const ry = r * (0.5 + 0.2 * rnd()), odd = rnd(), col = odd < 0.035 ? tint(BLOOM, 0.8 + 0.5 * rnd()) : odd < 0.07 ? tint(FLUSH, 0.8 + 0.5 * rnd()) : tint(leafAt(q[0], q[2]), 0.9 + 0.7 * rnd());
      if (Math.abs(x) < w + 1.5) {
        if (T.h > q[1] + 3) continue;                       // the trench is open to the sky
        crown(s, q[0], Math.min(q[1], T.h) - ry - 0.1, q[2], r, ry, col);
      } else crown(s, q[0], T.h - ry * 0.25, q[2], r, ry, col);
    }
  }

  // --- The trench: ranks of giant trunks down both sides, wherever the forest
  // stands over the tube's floor; vines hanging between them, and brush at
  // their feet.
  for (let s = S0; s < first('beach').from + 240; s += 8 + rnd() * 6) {
    for (const side of [-1, 1]) {
      const w = wallX(s), r = 1.5 + rnd() * 2, x = side * (w + r * 0.3 + rnd() * 0.8), f = floorY(s), q = P(s, x, f);
      topAt(q[0], q[2], 0, T);
      if (T.h - q[1] < 9) continue;
      const top = T.h;
      trunk(s, q[0], q[2], q[1] - 1, top + 3, r);
      // Now and then a second one close in front of the wall, thinner.
      if (rnd() < 0.3) { const p = P(s + 3, side * (w + 4 + rnd() * 3), f); trunk(s, p[0], p[2], p[1] - 1, top + 2, 0.7 + rnd() * 0.8); }
      if (sectionValue(s, 'roof') > 0.5) continue;
      if (rnd() < 0.55) {
        const a = P(s + 4 + rnd() * 3, side * (w + 0.4 + rnd() * 1.6), f), drop = (top - a[1]) * (0.35 + 0.5 * rnd());
        limb(s, [a[0] + (rnd() - 0.5) * 1.5, top, a[2] + (rnd() - 0.5) * 1.5], [a[0], top - drop, a[2]], 0.07 + rnd() * 0.09, tint(MOSS, 0.5 + 0.5 * rnd()));
      }
      if (rnd() < 0.6) {
        const b = P(s + 5 + rnd() * 2, side * (w + 0.6 + rnd() * 1.4), f), br = 1.1 + rnd() * 1.3;
        crown(s, b[0], b[1] + br * 0.25, b[2], br, br * 0.65, tint(pick(LEAVES), 0.5 + 0.4 * rnd()));
      }
    }
  }
  // Giants that stand above the rest, out to the sides over the canopy.
  for (let i = 0; i < 46; i++) {
    const s = -200 + rnd() * 2400, x = (rnd() < 0.5 ? -1 : 1) * (wallX(s) + 22 + rnd() * rnd() * 420), q = P(s, x, 0);
    topAt(q[0], q[2], 0, T);
    if (T.kind !== LEAF) continue;
    tree(s, q[0], q[2], T.h - 6, T.h + 14 + rnd() * 24, 1.6 + rnd() * 1.6, 8 + rnd() * 4, tint(BARK, 0.9 + 0.4 * rnd()));
  }
  // The edge of the forest, where it comes down to the beach: crowns low and
  // close, and the trunks under them seen from the sand.
  for (let s = first('beach').from - 160; s < first('sea').from + 520; s += 6 + rnd() * 3) {
    const q = P(s, -(SHORE + TREELINE + 3 + rnd() * 26), 0);
    topAt(q[0], q[2], 0, T);
    if (T.kind === WATER || T.kind === SANDY) continue;
    const inl = -T.off - TREELINE, r = 3.4 + rnd() * 3 + inl * 0.08, up = 3 + inl * 0.75 + rnd() * 4, ground = SEA + 0.85 + 4.15 * smooth(inl / 40);
    // Low down the bank a crown is held up by its trunk; further up it sits on the forest.
    const top = inl < 14 ? ground + up : Math.min(ground + up, T.h);
    if (inl < 24) trunk(s, q[0], q[2], ground - 1, top, 0.35 + rnd() * 0.5, tint(BARK, 0.9 + 0.4 * rnd()), 0.3);
    crown(s, q[0], top + r * 0.2, q[2], r, r * (0.55 + 0.2 * rnd()), tint(pick(LEAVES), 1.2 + 0.6 * rnd()));
    // Brush under them, down the bank to the sand, so the bank is not bare.
    for (let k = 0; k < 3; k++) {
      const b = P(s + (rnd() - 0.5) * 6, -(SHORE + TREELINE - 3 + rnd() * 27), 0), br = 1.8 + rnd() * 2.4;
      topAt(b[0], b[2], 0, T);
      if (T.kind === SANDY && -T.off < TREELINE - 2) continue;
      crown(s, b[0], T.h + br * 0.15, b[2], br, br * (0.6 + 0.25 * rnd()), tint(pick(LEAVES), 0.7 + 0.7 * rnd()));
    }
  }

  // --- What grows under and between them, thrown with dice of its own so that
  // where the trees stand does not hang on it ------------------------------------
  {
    const wild = dice(2027), spin = (x, y, z, size, tall, lean = 0.3) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set((wild() - 0.5) * lean, wild() * TAU, (wild() - 0.5) * lean)), SC.set(size, tall, size));
    const plant = (x, y, z, size, col) => { spin(x, y, z, size, size * (0.8 + 0.4 * wild())); woods.plant(wild() < 0.62 ? 0 : 1, M, col); };
    const leafy = (low, high) => tint(LEAVES[Math.floor(wild() * LEAVES.length)], low + (high - low) * wild());
    const bush = (x, y, z, r, ry, col) => { spin(x, y, z, r, ry); woods.crown(M, col); };
    // A bough on the edge of the deep wood's roof, where it opens to the sky.
    const atEdge = (s, side) => {
      const r = 1.5 + 1.6 * wild(), at = s + wild() * 2.5, a = P(at, side * (wallX(at) * (1 - sectionValue(at, 'roof')) + r * 0.25), roofY(at) + 0.1 * r);
      bush(a[0], a[1], a[2], r, r * 0.6, leafy(0.5, 1.1));
    };
    for (let s = S0; s < first('sea').from + 520; s += 2.5) {
      const w = wallX(s), fy = floorY(s), roofed = sectionValue(s, 'roof'), open = roofed < 0.5;
      const T0 = P(s, 0, fy);
      topAt(T0[0], T0[2], 0, T);
      const deep = T.h > T0[1] + 3 && T.kind === LEAF, wide = deep ? w + 1 : w + 34;
      // Ferns and broad leaves. On the floor of the trench low in the middle,
      // where the mech flies, and tall along the walls; in the open wood
      // wherever no crown stands.
      for (let n = deep ? 8 : 26; n > 0; n--) {
        const x = (wild() * 2 - 1) * wide, q = P(s + wild() * 2.5, x, fy), by = Math.min(1, Math.abs(x) / w);
        topAt(q[0], q[2], 0, T);
        if (T.kind !== LEAF) continue;
        if (deep) {
          if (wild() > 0.34 + 0.66 * by * by) continue;
          plant(q[0], Math.min(q[1], T.h) - 0.1, q[2], 0.6 + 0.9 * wild() + (1.2 + 2.2 * wild()) * by * by * by, leafy(0.8, 1.5));
        } else if (!under(q[0], q[2])) {
          const sunk = Math.abs(x) < w ? Math.min(q[1], T.h) - 1.2 - 2.6 * noise(q[0] / 5, q[2] / 5) : T.h;
          plant(q[0], sunk - 0.2, q[2], 2 + 2 * wild(), leafy(0.8, 1.4));
        }
      }
      if (!deep) continue;
      for (const side of [-1, 1]) {
        // Up the walls between the trunks, and heads for the trunks at the top.
        const q = P(s + wild() * 2, side * (w + 1.2 + wild()), fy);
        topAt(q[0], q[2], 0, T);
        const high = T.h - q[1];
        if (high < 4) continue;
        if (wild() < 0.8) { const r = 1.3 + 1.7 * wild(); bush(q[0], q[1] + Math.pow(wild(), 1.3) * (Math.min(high, 34) - 1), q[2], r, r * (0.7 + 0.5 * wild()), leafy(0.55, 1.05)); }
        if (open && wild() < 0.5) { const r = 4.5 + 2.5 * wild(), a = P(s, side * (w + r * 0.8), fy); bush(a[0], T.h + 1.8, a[2], r, r * 0.62, leafy(0.9, 1.6)); }
      }
      // Boughs that hang through the roof of the deep wood.
      if (roofed > 0.05) for (let n = 0; n < 2; n++) {
        const x = (wild() * 2 - 1) * w;
        if (Math.abs(x) < w * (1 - roofed)) continue;
        const r = 2.6 + 2.2 * wild(), a = P(s + wild() * 2.5, x, roofY(s) + r * lerp(0.2, -0.15, Math.pow(Math.abs(x) / w, 3)));
        bush(a[0], a[1], a[2], r, r * 0.55, leafy(0.5, 1.1));
      }
      if (roofed > 0.03 && roofed < 0.97) for (const side of [-1, 1]) atEdge(s, side);
    }
    // Down the bank to the sand.
    for (let s = first('beach').from - 160; s < first('sea').from + 520; s += 0.35) {
      const q = P(s, -(SHORE + TREELINE - 7 + 34 * wild()), 0);
      topAt(q[0], q[2], 0, T);
      if (T.kind === WATER || (T.kind === SANDY && wild() < 0.6)) continue;
      plant(q[0], T.h - 0.1, q[2], 1.1 + 1.9 * wild(), leafy(0.8, 1.6));
    }
    // The edge of the roof again, until none of it is seen bare; and its outer
    // one, where the wall that held it up falls away to the beach.
    for (let s = S0; s < first('sea').from; s += 1.6) {
      const roofed = sectionValue(s, 'roof');
      if (roofed <= 0.005) continue;
      for (const side of [-1, 1]) {
        if (roofed < 0.995) atEdge(s, side);
        const r = 1.8 + 1.6 * wild(), a = P(s, side * (wallX(s) + 0.2 * r), roofY(s));
        topAt(a[0], a[2], 0, T);
        if (T.h < a[1] + 1) bush(a[0], a[1], a[2], r, r * 0.7, leafy(0.5, 1.1));
      }
    }
  }

  // --- Light through the trees: beams of it standing in the trench. Each is a
  // round column that is bright seen through its middle and nothing at its
  // edge, so it has no side to see; it stops under the leaves it came through,
  // and where it lands the ground is lit. Those of the deep wood come through
  // gaps in its roof, a few together, and all lean the one way, as the sun does.
  const beams = () => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 0 }, uTime: clockU },
      vertexShader: `attribute vec3 tone; varying vec3 vTone, vN, vV, vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normal; vW = w.xyz; vV = cameraPosition - w.xyz; vTone = tone; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uGain, uTime; varying vec3 vTone, vN, vV, vW;
        void main() {
          float f = abs(dot(normalize(vN), normalize(vV))), d = length(vV);
          float dust = 0.86 + 0.14 * sin(vW.y * 0.9 - uTime * 0.5 + vW.x * 0.7) * sin(vW.z * 0.8 + vW.y * 0.33 + uTime * 0.31);
          gl_FragColor = vec4(vTone * f * f * f * dust * smoothstep(6.0, 40.0, d) * smoothstep(230.0, 90.0, d) * uGain, 1.0);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const pool = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pos = [], nor = [], tone = [], ground = [], groundCol = [], N = 14;
    return {
      // One, from where it lands to where it comes in.
      add(foot, top, r, warm) {
        const axis = V2.set(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]).normalize().clone(), side = new THREE.Vector3(1, 0, 0).cross(axis).normalize(), fwd = axis.clone().cross(side);
        const ring = (end, k, rad, j) => { const an = j / N * TAU, cx = Math.cos(an), sx = Math.sin(an), n = [side.x * cx + fwd.x * sx, side.y * cx + fwd.y * sx, side.z * cx + fwd.z * sx]; return { p: [end[0] + n[0] * rad, end[1] + n[1] * rad, end[2] + n[2] * rad], n, k }; };
        const at = (t) => [lerp(foot[0], top[0], t), lerp(foot[1], top[1], t), lerp(foot[2], top[2], t)];
        // In lengths: soft where it lands, fading out into the leaves.
        const cuts = [[0, 0.25, r], [0.16, 0.85, r * 0.95], [0.4, 1, r * 0.88], [0.68, 0.45, r * 0.8], [0.95, 0, r * 0.72]];
        for (let c = 0; c < cuts.length - 1; c++) {
          for (let j = 0; j < N; j++) {
            const [t0, k0, r0] = cuts[c], [t1, k1, r1] = cuts[c + 1];
            const q0 = ring(at(t0), k0, r0, j), q1 = ring(at(t0), k0, r0, j + 1), q2 = ring(at(t1), k1, r1, j + 1), q3 = ring(at(t1), k1, r1, j);
            for (const q of [q0, q1, q2, q0, q2, q3]) { pos.push(q.p[0], q.p[1], q.p[2]); nor.push(q.n[0], q.n[1], q.n[2]); tone.push(warm[0] * q.k, warm[1] * q.k, warm[2] * q.k); }
          }
        }
        // What it lights where it lands: brightest in the middle, and gone well out.
        const lit = [[0, 1], [0.35, 0.72], [0.65, 0.26], [1, 0]], spot = (a, q) => { ground.push(foot[0] + Math.sin(a) * r * 2 * q[0], foot[1], foot[2] + Math.cos(a) * r * 2 * q[0]); for (let c = 0; c < 3; c++) groundCol.push(warm[c] * q[1]); };
        for (let j = 0; j < N; j++) for (let k = 0; k < lit.length - 1; k++) {
          const a0 = j / N * TAU, a1 = (j + 1) / N * TAU, near = lit[k], far = lit[k + 1];
          spot(a0, near); spot(a0, far); spot(a1, far); spot(a0, near); spot(a1, far); spot(a1, near);
        }
      },
      build() {
        const g = new THREE.BufferGeometry(), g2 = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3));
        g2.setAttribute('position', new THREE.Float32BufferAttribute(ground, 3));
        g2.setAttribute('color', new THREE.Float32BufferAttribute(groundCol, 3));
        this.all = [new THREE.Mesh(g, mat), new THREE.Mesh(g2, pool)];
        for (const m of this.all) { m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
      },
      light(gain) { mat.uniforms.uGain.value = gain; pool.color.setScalar(gain); for (const m of this.all) m.visible = gain > 0.002; },
    };
  };
  const clockU = { value: 0 }, sunbeams = beams(), gloomBeams = beams();
  for (let s = 1180; s < 2900; s += 34 + rnd() * 40) {
    const w = wallX(s), r = 1.3 + rnd() * 2.2, x = (rnd() * 2 - 1) * (w - r - 4), foot = P(s, x, floorY(s) + 0.1);
    topAt(foot[0], foot[2], 0, T);
    const tall = T.h - foot[1] - 2;
    if (tall < 12) continue;
    // It leans a little, the way the path runs, and stays between the walls.
    const a = P(s + (rnd() - 0.5) * 0.5 * tall, x + (rnd() - 0.5) * 3, 0), top = [a[0], foot[1] + tall, a[2]];
    const gain = 0.04 + rnd() * 0.04, warm = [1.0 * gain, 0.88 * gain, 0.58 * gain];
    sunbeams.add(foot, top, r, warm);
  }
  {
    const shed = dice(611);
    for (let s = first('deepwood').from + 40; s < first('beach').from - 10; s += 15 + shed() * 24) {
      const w = wallX(s), x = (shed() * 2 - 1) * (w - 3), lean = roofY(s) - floorY(s) - 0.4, late = smooth((s - 3300) / 600);
      for (let n = 2 + Math.floor(shed() * 3); n > 0; n--) {
        const at = s + (shed() - 0.5) * 7, off = clamp(x + (shed() - 0.5) * 6, 1.5 - w, w - 1.5), foot = P(at, off, floorY(at) + 0.1);
        const a = P(at + lean * 0.62, clamp(off + lean * 0.3, 1 - w, w - 1), 0), gain = 0.05 + 0.06 * shed();
        gloomBeams.add(foot, [a[0], foot[1] + lean, a[2]], 0.35 + shed() * 0.8, [gain * lerp(0.75, 1.15, late), gain * lerp(1, 0.72, late), gain * lerp(0.5, 0.26, late)]);
      }
    }
  }
  sunbeams.build(); gloomBeams.build();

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

  // --- The beach: palms along the tree line, and rocks there and in the shallows
  for (let s = first('beach').from - 100; s < first('sea').from + 500; s += 8 + rnd() * 10) {
    const x = -(SHORE + TREELINE - 14 + rnd() * 24), q = P(s, x, 0);
    topAt(q[0], q[2], 0, T);
    if (T.kind === WATER || T.off > -TREELINE + 14 || T.off < -TREELINE - 12) continue;
    // A palm: its trunk in a curve, leaning out, thinner as it goes, and its head of fronds.
    const tall = 8 + rnd() * 8, a = rnd() * TAU, lean = tall * (0.1 + 0.3 * rnd()), bark = tint([0.3, 0.25, 0.19], 0.8 + 0.4 * rnd());
    let from = [q[0], T.h - 0.6, q[2]];
    for (let k = 1; k <= 5; k++) {
      const u = k / 5, to = [q[0] + Math.cos(a) * lean * u * u, T.h + tall * u, q[2] + Math.sin(a) * lean * u * u];
      limb(s, from, [to[0], to[1] + 0.15, to[2]], 0.46 - 0.2 * u + (k === 1 ? 0.12 : 0), bark);
      from = to;
    }
    const size = 4 + rnd() * 2.2;
    M.compose(V.set(from[0], from[1], from[2]), Q.setFromEuler(E.set((rnd() - 0.5) * 0.4, rnd() * TAU, (rnd() - 0.5) * 0.4)), SC.set(size, size, size));
    palms.add(s, M, tint(LEAVES[2], 1.3 + 0.7 * rnd()));
    if (rnd() < 0.4) {
      const p = P(s + rnd() * 8, rnd() < 0.5 ? -(stage.tubeHW(s) + 4 + rnd() * 10) : SHORE + 24 + rnd() * 26, 0);
      topAt(p[0], p[2], 0, T);
      const r = 1.5 + rnd() * 3;
      M.compose(V.set(p[0], T.h + r * 0.1, p[2]), Q.setFromEuler(E.set(rnd() * 0.5, rnd() * TAU, rnd() * 0.5)), SC.set(r, r * (0.5 + rnd() * 0.3), r));
      rocks.add(s, M, tint(ROCK, 0.7 + 0.6 * rnd()));
    }
  }

  // --- What is in the way, as the stage's layout has it ------------------------------
  // A band of the enemy's marker round a trunk: what is in the way is known by it.
  const band = (x, y, z, rad) => {
    for (let j = 0, n = 18; j < n; j++) {
      const a0 = j / n * TAU, a1 = (j + 1) / n * TAU, p0 = [x + Math.cos(a0) * rad, y, z + Math.sin(a0) * rad], p1 = [x + Math.cos(a1) * rad, y, z + Math.sin(a1) * rad];
      glow.quad(p0, p1, [p1[0], y + 0.2, p1[2]], [p0[0], y + 0.2, p0[2]], MARK);
    }
  };
  stage.obstacles.forEach((o, index) => {
    const mid = (o.s0 + o.s1) / 2;
    if (o.kind === 'box' && (o.look === 'tree' || o.look === 'trunk')) {
      // A giant trunk, from under the floor to over the canopy. One that stands
      // up out of the canopy has its crown high over the tube.
      const q = P(mid, (o.x0 + o.x1) / 2, o.y0), r = (o.x1 - o.x0) / 2;
      topAt(q[0], q[2], 0, T);
      const up = o.look === 'tree' ? q[1] + (o.y1 - o.y0) + 20 : Math.max(T.h + 4, q[1] + (o.y1 - o.y0) + 6);
      const foot = q[1] - 3, bark = tint(BARK, 1.05);
      if (o.look === 'tree') tree(mid, q[0], q[2], foot, up, r, 11 + rnd() * 3, bark, true);
      else trunk(mid, q[0], q[2], foot, up, r, bark, 0);
      for (const y of [o.y0 + 5, -0.1, o.y1 - 5]) { const wy = q[1] + y - o.y0; band(q[0], wy, q[2], r * girth((wy - foot) / (up - foot)) * 1.1 + 0.06); }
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
      const boughs = [];
      for (let k = 0; k < 9; k++) {
        const col = tint(pick(LEAVES), 1.2), big = 4.5 + rnd() * 3;
        boughs.push({ matrix: new THREE.Matrix4().makeScale(big, big * 0.7, big * 0.55).setPosition((k / 8 * 2 - 1) * (w - 3), r + big * 0.5 + rnd() * 5, (rnd() - 0.5) * 2), col });
      }
      fall.add(woods.clump(boughs));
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

  woods.build();
  for (const lot of [trunks, logs, stems, palms, rocks, plants]) lot.build();
  scene.add(heap.mesh(landMat), kit.leafed(roof.mesh(landMat)));

  // --- The sky and the sea ----------------------------------------------------------
  const { sky, uniforms: skyU } = buildSky();
  const stern = P(A.cs - 212, A.cx, 0);
  // The beach, as far along the shore as it is seen close by. Where the path
  // runs over it, the sand is no higher than the path's floor.
  const floors = [];
  for (let s = first('beach').from; s < first('sea').from + 900; s += 20) floors.push([alongAt(s), P(s, 0, floorY(s))[1]]);
  const { sea, uniforms: seaU, frame: shoreFrame } = buildShore({
    scene, level: SEA, shore, from: beach[0], to: beach[1], wake: { x: stern[0], z: stern[2] }, scatter, rock: rockMat,
    sandAt(a, d) {
      const off = waterline(a) + d, floor = floors.reduce((best, f) => (Math.abs(f[0] - a) < Math.abs(best[0] - a) ? f : best))[1];
      const h = topAt(shore.x - shore.nz * a + shore.nx * Math.max(off, 1 - TREELINE), shore.z + shore.nx * a + shore.nz * Math.max(off, 1 - TREELINE), 0, T).h;
      return Math.min(h, off > -40 && floor > SEA ? floor - 0.02 : h);
    },
  });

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

  // --- Smoke over the beachhead: a few columns standing up out of the trees
  // behind the beach, seen from the canopy as a line of smoke far off
  // (coast-open's picture). They lean away from the sea, the way the wind off it
  // blows. [s, x, how tall, how wide], the farthest first.
  const smokeU = createSmoke(scene, [[5480, -360, 900, 220], [5260, -280, 700, 160], [5080, -190, 460, 110], [4900, -320, 820, 190], [4720, -230, 560, 120]].map(([s, x, tall, wide]) => {
    const q = P(s, x, 0);
    return { foot: [q[0], topAt(q[0], q[2], 0, T).h - 4, q[2]], tall, wide, lean: [0.12 * tall, 0.22 * tall] };
  }));

  // --- Each picture: the light for where the mech is, and what moves ----------------
  const foe = { tint: 1, lamp: 1 };
  const now = {}, sunDir = new THREE.Vector3(), keyDir = new THREE.Vector3(), C = new THREE.Color();
  const aim = (az, el, out) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const base = { rim: lights.rim.intensity, fill: lights.fill.intensity };
  let clock = 0, sprayT = 0, smokeT = 0;
  const SMOKE = new THREE.Color(0.2, 0.2, 0.21), PUFF_V = new THREE.Vector3();
  function frame(sim, dt, camera, fx, show = null) {
    const p = sim.player;
    clock += dt;
    dayAt(p.s, now);
    foe.tint = now.foe; foe.lamp = now.lamp;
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
    trunks.near(p.s, 320);
    woods.frame(camera); shoreFrame(camera.position, now.far);
    kit.light(clock, dt, now, sunDir);
    clockU.value = clock; sunbeams.light(now.shaft); gloomBeams.light(now.gloom);

    skyU.uTop.value.setRGB(now.top[0], now.top[1], now.top[2]);
    skyU.uHor.value.setRGB(now.hor[0], now.hor[1], now.hor[2]);
    skyU.uFog.value.copy(scene.fog.color);
    skyU.uSun.value.copy(sunDir);
    skyU.uSunCol.value.setRGB(now.sun[0], now.sun[1], now.sun[2]);
    skyU.uCloud.value.setRGB(now.cloud[0], now.cloud[1], now.cloud[2]);
    skyU.uClouds.value = now.clouds; skyU.uStars.value = now.stars; skyU.uTime.value = clock;

    seaU.uTime.value = clock; seaU.uWas.value = clock - dt;
    seaU.uDeep.value.setRGB(now.deep[0], now.deep[1], now.deep[2]);
    seaU.uShallow.value.setRGB(now.shallow[0], now.shallow[1], now.shallow[2]);
    seaU.uTop.value.copy(skyU.uTop.value); seaU.uHor.value.copy(skyU.uHor.value); seaU.uFog.value.copy(scene.fog.color);
    seaU.uSun.value.copy(sunDir); seaU.uSunCol.value.copy(skyU.uSunCol.value);
    // Foam is lit by the sky: bright by day, grey at night.
    const lit = 0.25 * now.hemi * (now.sky[0] + now.sky[1] + now.sky[2]) + 0.25 * now.key * Math.max(0, keyDir.y);
    seaU.uFoam.value.setRGB(0.9 * lit + 0.02 + 0.5 * now.hor[0], 0.92 * lit + 0.025 + 0.5 * now.hor[1], 0.95 * lit + 0.03 + 0.5 * now.hor[2]);
    seaU.uNear.value = now.near; seaU.uFar.value = now.far;
    // The beachhead's smoke: darker than the sky behind it, bright where the sun
    // is on it, and gone into the dark at night.
    const sunlit = 0.17 * smooth(sunDir.y * 6 + 0.4);
    smokeU.uTime.value = clock; smokeU.uFar.value = now.far; smokeU.uSun.value.copy(sunDir);
    // Its own colour is grey: it takes the brightness of the sky and little of its colour.
    const grey = 0.2 * (now.hor[0] + now.hor[1] + now.hor[2]) / 3;
    smokeU.uCol.value.setRGB(grey + 0.045 * now.hor[0], grey + 0.045 * now.hor[1], grey * 1.06 + 0.05 * now.hor[2]);
    smokeU.uLit.value.setRGB(sunlit * now.sun[0], sunlit * now.sun[1], sunlit * now.sun[2]);
    smokeU.uHaze.value.copy(skyU.uHor.value).lerp(scene.fog.color, 0.5);

    // deck-part: the shell smoke the rival kneels in, drifting low over the
    // deck round it while the scene is up (its `smoke`).
    smokeT -= dt;
    const kneel = show && show.fx.smoke && sim.leaving;
    if (kneel && dt > 0 && smokeT <= 0) {
      smokeT = 0.12;
      const b = sim.leaving, a = Math.random() * TAU, r = 3 + Math.random() * 9;
      tools.world(b.s + Math.cos(a) * r, b.x + Math.sin(a) * r, b.groundY + 0.4 + Math.random() * 1.5, V);
      // Not in the camera's face: added light that near is a white-out.
      if (V.distanceTo(camera.position) > 7) {
        PUFF_V.set((Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2);
        fx.spawn({ p: V, v: PUFF_V, size: 2 + Math.random() * 1.5, grow: 0.4, color: SMOKE, gain: 0.08, life: 2.5 + Math.random(), drag: 0.3, fade: 1.2 });
      }
    }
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

  return { sky, frame, foe };
}
