// desert.js — stage 5's place: the desert by day. world.js hands over to
// buildDesert for a stage whose `look` is 'desert'; the storm the path ends in
// is storm.js's, which hides all of this while the mech is in it.
//
// The ground is sand: a sea of dunes either side of a strip kept flat along
// the line, going by as the ground does (the sand, below). The approach is the
// ground, as in every stage: rock stacks standing in the sand ('butte'), then
// a mesa the track goes through by a
// canyon (the section whose kind is 'canyon'), with arches across it ('arch'),
// spires in it ('spire') and an old trestle over it ('trestle'), then the
// plain. From the tail on, the level is the train (stage.cars): its cars are
// built by art/cars.js, a crane car's jib ('jib') with it, and placed where
// the stage lays them ('car'), all but the battle car, whose hull ('carhull')
// art/battlecar.js draws, with what comes out of it, and render.js places. The things by the track (track.js) are
// built by art/trackside.js and placed where the simulation has them, each
// with its line on the sand ahead of it. On the approach the train is drawn short of
// its place by stage.lag, going away along the line, its dust over it; and the
// ground goes by under the level at stage.ground of the train's speed
// (SAND_SPEED of BASE_SPEED), the fight on the path included. That is drawing
// only. A car between the camera and the mech is seen through.
//
// The light is set by distance: morning on the flats, the sun on one wall of
// the canyon, noon along the train, then the storm ahead, a brown wall across
// the sky, and in it, brown dark, which storm.js takes on from at the gate.
// The sand glows where the sun is full on it, and the haze over it is warmer
// towards the sun, in the sky as on the sand.
//
// Everything is in the world's space. The floor is the sand at y = 0 (stage.js
// lays the path to keep it so), and from the run-in on the line runs straight
// along -z.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { buildCar, carMesh, carPaint, numbered, WHEEL } from './cars.js';
import { buildTrackside } from './trackside.js';
import { partsOf } from '../track.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
// The line is laid for a train twice the size it was first built, and its poles
// stand as much taller and further apart.
const TRACK_HW = 6.8;          // half the width of the track's bed
const SLEEPER = 4.8;           // from one sleeper to the next
const GROUND = 3200;           // how far out either side the sand is drawn
const SAND_TILE = 70;          // one picture of the sand, across
// The dunes: none on a strip along the line, wide enough for anything that
// flies or stands there. On the left that is the poles and the bridge's banks
// (FLAT_LEFT); on the right, the battle car's room and the camera behind the
// mech in it (FLAT_RIGHT). They have risen to their full height RISE past
// its edge, and are tallest near the train. The sand is drawn from AHEAD in
// front of the mech to BEHIND it, in rows ROW apart along the line.
const FLAT_LEFT = 80, FLAT_RIGHT = 118, RISE = 90, AHEAD = 3300, BEHIND = 1000, ROW = 12;
const RIPPLE = 2.4, RIPPLE_TILT = 0.13;   // the wind's ripples on it: how far apart, and how much they tilt the light
const POLES = 40, POLE_EVERY = 110, POLE_X = -64, POLE_TALL = 18;
const MESA = 72;               // how high the mesa the cut goes through stands
const MESA_WIDE = 300;         // how far it reaches out either side of the canyon

// A small seeded generator: the desert is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
// Smooth noise in three numbers, 0..1, for the shape of rock.
function hash3(x, y, z) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = smooth(x - xi), v = smooth(y - yi), w = smooth(z - zi);
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1 + 5) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3 + 9) * 0.15;

// The sand's colour: warm orange-gold, in drifts a little paler and darker,
// and a fine grain. Its ripples are not painted: they are in the light on it
// (DUNES_GL).
function sandPicture(rnd) {
  const N = 512, g = canvas(N, N);
  g.fillStyle = '#cf8547'; g.fillRect(0, 0, N, N);
  const blot = (x, y, r, col, a) => { g.globalAlpha = a; g.fillStyle = col; for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) { g.beginPath(); g.ellipse(x + dx, y + dy, r * 1.8, r, 0, 0, TAU); g.fill(); } };
  for (let i = 0; i < 70; i++) blot(rnd() * N, rnd() * N, 24 + rnd() * 70, rnd() < 0.5 ? '#b86a35' : '#e09d5e', 0.14 + rnd() * 0.16);
  for (let i = 0; i < 9000; i++) { g.globalAlpha = 0.1 + rnd() * 0.25; g.fillStyle = rnd() < 0.5 ? '#9a552a' : '#eeb274'; g.fillRect(rnd() * N, rnd() * N, 1, 1); }
  g.globalAlpha = 1;
  return g.canvas;
}
// The dunes, for the GPU: how high the sand stands at a point of the ground (x
// across, and along the line: the ground's own, which goes by with it). They
// are two families of ridges across the wind, each rising gently and falling
// steeply over a sharp crest, on long swells, the tallest of them standing
// over the train beside the strip along the line, and growing again far off;
// and none on the strip.
const DUNES_GL = `
  uniform float uSlid, uLine;
  float dHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float dNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(dHash(i), dHash(i + vec2(1.0, 0.0)), u.x), mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Ridges across the wind (dir), wave apart, each rising over lean of that
  // and falling over the rest; their crests wander.
  float dRidges(vec2 p, vec2 dir, float wave, float lean, float wander) {
    float f = fract(dot(p, dir) / wave + wander * dNoise(p / (wave * 2.7)));
    float t = f < lean ? f / lean : (1.0 - f) / (1.0 - lean);
    return pow(t, 1.7);
  }
  // How far the dunes have risen out of the strip along the line, x across.
  float dRise(float x) {
    float off = x - uLine;
    return off < 0.0 ? smoothstep(${FLAT_LEFT.toFixed(1)}, ${(FLAT_LEFT + RISE).toFixed(1)}, -off) : smoothstep(${FLAT_RIGHT.toFixed(1)}, ${(FLAT_RIGHT + RISE).toFixed(1)}, off);
  }
  float dunesAt(vec2 p) {
    float rise = dRise(p.x);
    if (rise <= 0.0) return 0.0;
    float far = 1.0 + smoothstep(500.0, 2000.0, abs(p.x - uLine)), amp = (0.75 + 0.6 * dNoise(p / 640.0 + 3.0)) * far;
    float big = dRidges(p, vec2(0.832, 0.555), 300.0, 0.74, 1.4), small = dRidges(p + 51.0, vec2(0.287, 0.958), 104.0, 0.7, 1.1);
    return rise * (amp * (40.0 * big + 9.0 * small) + 14.0 * far * dNoise(p / 430.0));
  }`;
// The track's bed: ballast, a sleeper across it, and the two rails.
function trackPicture(rnd) {
  const W = 128, H = 128, g = canvas(W, H);
  g.fillStyle = '#6a5546'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) { const v = 70 + rnd() * 60; g.fillStyle = `rgb(${v + 14},${v},${v - 12})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  g.fillStyle = '#3e3026'; g.fillRect(4, H * 0.3, W - 8, H * 0.4);           // the sleeper
  for (const x of [0.3, 0.7]) { g.fillStyle = '#5c5a5c'; g.fillRect(x * W - 3, 0, 6, H); g.fillStyle = '#d8d2cc'; g.fillRect(x * W - 1, 0, 2, H); }
  return g.canvas;
}

// The sky: blue overhead, pale at the horizon, the sun and its glow, and the
// mesas standing along the horizon, blue with distance.
function buildSky() {
  const uniforms = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uFog: { value: new THREE.Color() }, uSunHaze: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: 1 }, uClear: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 40, 24), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uSun, uFog, uSunHaze, uTop, uHor; uniform float uGlow, uClear; varying vec3 vDir;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
      // How high the mesas stand at an angle round the horizon: flat tops, steep sides.
      float mesas(float a) {
        float n = noise(a * 5.0) * 0.6 + noise(a * 13.0 + 7.0) * 0.4;
        float tops = smoothstep(0.52, 0.6, n) * (0.022 + 0.018 * noise(a * 3.0 + 2.0));
        float far = smoothstep(0.35, 0.7, noise(a * 9.0 + 31.0)) * 0.012;
        return max(tops, far) + 0.002 * noise(a * 90.0);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 col = mix(uHor, uTop, pow(up, 0.4));
        // Haze low over the sand, the colour of the air there: warmer towards
        // the sun, as it is over the sand (the sand's fog, below).
        float sd = max(dot(d, uSun), 0.0);
        vec3 fog = uFog + uSunHaze * pow(sd, 3.0);
        col = mix(col, fog, 0.7 * exp(-up * 28.0));
        col += uGlow * (vec3(1.0, 0.85, 0.6) * (pow(sd, 6.0) * 0.25 + pow(sd, 60.0) * 0.5) + vec3(1.0, 0.95, 0.85) * pow(sd, 2000.0) * 8.0);
        // In the storm the sun is a dull disc.
        col = mix(col, vec3(0.5, 0.3, 0.17), (1.0 - uClear) * smoothstep(0.9975, 0.9985, sd) * 0.6);
        // The mesas, hazy with distance; the side towards the sun a little lit.
        float a = atan(d.x, -d.z), h = mesas(a);
        if (d.y < h && uClear > 0.0) {
          vec3 rock = mix(vec3(0.36, 0.16, 0.1), uHor, 0.45);
          rock *= 0.85 + 0.25 * max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
          col = mix(col, rock, uClear);
        }
        // Below the horizon it is the haze over the sand.
        col = mix(col, fog, 1.0 - smoothstep(-0.02, 0.004, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10;
  return { sky, uniforms };
}

// The light along the stage, by how far the mech has come: sun (how high, in
// degrees, and how far round from straight ahead, to the right), key (its
// colour and strength), fog (its colour, near and far), the sky overhead and at
// the horizon, the hemisphere's sky and ground colours and strength, exposure,
// how much the surroundings light things (env), how much the sand glows where
// the sun is full on it (sheen), the colour the haze takes on towards the sun
// (sunhaze), and how strong the heat haze is (post.js): some over the sand in
// the morning, most at noon along the train, none in the storm; and the rim
// light and the fill. Each eases into the next. The sun stands no higher than
// the afternoon's, so that the dunes show their shape. In the storm it is all
// as storm.js has it in the arena, the sky violet over brown as its lid is over
// its wall, so that the light does not change at the gate.
function lightAlong(sections) {
  const at = (look) => (sections.find((q) => q.look === look) || { from: NaN }).from;
  const MORNING = { sun: [15, -38], key: [1, 0.72, 0.44, 2.8], fog: [0.86, 0.58, 0.38, 380, 3600], top: [0.05, 0.15, 0.46], hor: [0.66, 0.54, 0.5], hemi: [0.55, 0.62, 0.86, 0.66, 0.38, 0.2, 0.85], expo: 1.0, env: 0.7, clear: 1, glow: 1.5, sheen: 0.55, rim: [0.7, 0.8, 1, 0.45], fill: 0.3, rimTo: 0, sunhaze: [0.7, 0.34, 0.1], haze: 0.35 };
  const DAY = { sun: [38, -24], key: [1, 0.86, 0.64, 3.1], fog: [0.88, 0.66, 0.44, 260, 3000], top: [0.04, 0.13, 0.45], hor: [0.66, 0.6, 0.56], hemi: [0.6, 0.7, 0.95, 0.68, 0.42, 0.22, 1.0], expo: 1.02, env: 0.75, clear: 1, glow: 1.4, sheen: 0.6, rim: [0.7, 0.8, 1, 0.45], fill: 0.3, rimTo: 0, sunhaze: [0.62, 0.36, 0.12], haze: 0.7 };
  const NOON = { sun: [50, -14], key: [1, 0.9, 0.7, 3.3], fog: [0.9, 0.7, 0.48, 200, 2600], top: [0.035, 0.12, 0.44], hor: [0.68, 0.62, 0.58], hemi: [0.62, 0.72, 0.96, 0.7, 0.44, 0.24, 1.05], expo: 1.04, env: 0.8, clear: 1, glow: 1.4, sheen: 0.6, rim: [0.7, 0.8, 1, 0.45], fill: 0.3, rimTo: 0, sunhaze: [0.6, 0.38, 0.14], haze: 1 };
  const DIM = { sun: [46, -6], key: [1, 0.8, 0.56, 2.1], fog: [0.52, 0.34, 0.22, 120, 1200], top: [0.06, 0.1, 0.24], hor: [0.42, 0.3, 0.22], hemi: [0.6, 0.56, 0.6, 0.46, 0.28, 0.15, 0.9], expo: 1.06, env: 0.6, clear: 0.6, glow: 0.7, sheen: 0.2, rim: [0.7, 0.8, 1, 0.45], fill: 0.3, rimTo: 0, sunhaze: [0.2, 0.1, 0.03], haze: 0.2 };
  const STORM = { sun: [38, -35], key: [1, 0.72, 0.46, 0.55], fog: [0.085, 0.05, 0.045, 30, 330], top: [0.07, 0.045, 0.06], hor: [0.12, 0.062, 0.038], hemi: [0.62, 0.46, 0.36, 0.26, 0.12, 0.07, 0.75], expo: 1.15, env: 0.28, clear: 0, glow: 0.12, sheen: 0, rim: [0.62, 0.42, 0.85, 0.7], fill: 0.18, rimTo: 1, sunhaze: [0, 0, 0], haze: 0 };
  const storm = at('storm');
  const keys = [[0, MORNING], [at('cut') + 700, MORNING], [at('train'), DAY], [at('train') + 1300, NOON], [storm - 1500, NOON], [storm - 300, DIM], [storm + 40, STORM]]
    .filter(([s]) => Number.isFinite(s)).sort((a, b) => a[0] - b[0]);
  const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k));
  return (s) => {
    let i = 0;
    while (i < keys.length - 1 && s > keys[i + 1][0]) i++;
    const [s0, a] = keys[i], [s1, b] = keys[Math.min(i + 1, keys.length - 1)];
    const k = s1 > s0 ? smooth((s - s0) / (s1 - s0)) : 0;
    return Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n], k)]));
  };
}

export function buildDesert({ scene, stage, renderer, lights, tools, Mass, glowMat, floorY, wallX }) {
  const rnd = seeded(7331), A = stage.arena;
  const ground = stage.ground || (() => 1), lag = stage.lag || (() => 0), cars = stage.cars || [];
  const { sky, uniforms: skyU } = buildSky();
  const along = lightAlong(stage.sections);
  const texture = (c, rx, ry) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rx, ry);
    return t;
  };
  const group = new THREE.Group();
  scene.add(group);
  const mesh = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; group.add(m); return m; };
  const W = new THREE.Vector3(), W2 = new THREE.Vector3(), M = new THREE.Matrix4();
  const P = (s, x, y) => tools.P(s, x, y);
  const sectionAt = (look) => stage.sections.find((q) => q.look === look);

  // --- The sand: a sea of dunes either side of a strip kept flat along the
  // line, going by as the ground does. Its rows are ROW apart along the line
  // and are kept on the same spots of the ground as it goes by, so that nothing
  // swims; its columns are close where the dunes rise and far apart out to
  // the horizon. The shape of the dunes is worked out on the GPU (DUNES_GL):
  // their heights for the rows, and the light on them for each pixel, with
  // the wind's ripples on them, and low swells on the strip that are only in
  // the light. Where the sun is full on it the sand glows (sheen).
  const cut = stage.sections.find((q) => q.kind === 'canyon');
  const sandMap = texture(sandPicture(rnd), 1, 1);
  const sandU = {
    uSlid: { value: 0 }, uLine: { value: 0 }, uSandMap: { value: sandMap },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSheen: { value: new THREE.Color() }, uSunHaze: { value: new THREE.Color() },
  };
  tools.world(cars.length ? cars[0].s0 : 0, 0, floorY(cars.length ? cars[0].s0 : 0), W);
  sandU.uLine.value = W.x;                     // where the line runs across the sand, from the train on
  const sandGeo = (() => {
    const half = [];
    for (let x = 0; x < GROUND; x += x < FLAT_LEFT - 20 ? 20 : x < 700 ? 8 : x < 1600 ? 24 : 64) half.push(x);
    half.push(GROUND);
    const xs = [...half.slice(1).reverse().map((x) => -x), ...half], rows = Math.round((AHEAD + BEHIND) / ROW) + 1, pos = [], idx = [];
    for (let j = 0; j < rows; j++) for (const x of xs) pos.push(x, 0, -AHEAD + j * ROW);
    const n = xs.length;
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < n; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    return g;
  })();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  sandMat.userData.finish = false; sandMat.userData.flat = true;      // its ripples are its own; and its rise is not known to the shadows' maps
  sandMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sandU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        ${DUNES_GL}
        varying vec2 vGround; varying vec3 vSandW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 sandW = modelMatrix * vec4(transformed, 1.0);
        vGround = vec2(sandW.x, sandW.z - uSlid);
        float sandRise = dunesAt(vGround);
        transformed.y += sandRise;
        vSandW = sandW.xyz + vec3(0.0, sandRise, 0.0);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        ${DUNES_GL}
        uniform sampler2D uSandMap; uniform vec3 uSun, uSheen, uSunHaze; varying vec2 vGround; varying vec3 vSandW;
        // What the light falls on: the dunes, and on the strip low swells.
        float sandAt(vec2 p) { return dunesAt(p) + (1.0 - dRise(p.x)) * 1.3 * (dNoise(p / 64.0) + 0.6 * dNoise(p / 23.0)); }`)
      .replace('#include <map_fragment>', `
        // The slope of the sand, over a step as wide as a pixel is there, so that
        // far dunes do not shimmer; and the wind's ripples across it, which fade
        // out where a pixel is wider than they are.
        float sandStep = max(0.6, 1.2 * length(fwidth(vGround)));
        float sandH = sandAt(vGround);
        vec3 sandN = normalize(vec3(sandH - sandAt(vGround + vec2(sandStep, 0.0)), sandStep, sandH - sandAt(vGround + vec2(0.0, sandStep))));
        {
          vec2 rd = vec2(0.832, 0.555);
          float rph = dot(vGround, rd) / ${RIPPLE.toFixed(1)} + 2.2 * dNoise(vGround / 9.0) + 0.7 * dNoise(vGround / 2.3);
          float tilt = ${RIPPLE_TILT.toFixed(2)} * sin(6.2832 * rph) * (0.45 + 0.55 * dNoise(vGround / 31.0)) * smoothstep(0.55, 0.85, sandN.y)
            * (1.0 - smoothstep(0.2, 0.55, length(fwidth(vGround)) / ${RIPPLE.toFixed(1)}));
          sandN = normalize(sandN - vec3(rd.x, 0.0, rd.y) * tilt);
        }
        diffuseColor *= texture2D(uSandMap, vGround / ${SAND_TILE.toFixed(1)});
        // Paler up the dunes, a little darker and redder down between them.
        diffuseColor.rgb *= mix(vec3(0.97), mix(vec3(0.84, 0.76, 0.72), vec3(1.05, 1.03, 1.0), smoothstep(0.0, 30.0, sandH)), dRise(vGround.x));`)
      .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0;
        vec3 normal = normalize((viewMatrix * vec4(sandN, 0.0)).xyz);
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uSheen * diffuseColor.rgb * pow(max(dot(sandN, uSun), 0.0), 2.0);`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
          float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          vec3 sandFog = fogColor + uSunHaze * pow(max(dot(normalize(vSandW - cameraPosition), uSun), 0.0), 3.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, sandFog, fogFactor);
        #endif`);
  };
  sandMat.customProgramCacheKey = () => 'desert-dunes';
  // How far the ground has gone by since the last picture, for what of it is a
  // picture sliding over a mesh (gbuffer.js).
  const slide = new THREE.Vector3();
  const dunes = mesh(sandGeo, sandMat);
  dunes.userData.slide = slide;
  // Sand blown low over the ground, faster than the ground.
  const streakPic = (() => {
    const g = canvas(256, 256);
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(215,160,115,${0.04 + rnd() * 0.1})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 30 + rnd() * 90); }
    return g.canvas;
  })();
  const STREAK = 600;
  const streakMap = texture(streakPic, (2 * STREAK) / 90, (2 * STREAK) / 90);
  const streaks = mesh(new THREE.PlaneGeometry(2 * STREAK, 2 * STREAK).rotateX(-Math.PI / 2).translate(0, 1.0, 0),
    new THREE.MeshBasicMaterial({ map: streakMap, transparent: true, depthWrite: false, opacity: 0.6 }), 1);

  // --- The track and its bank, laid along the path: the sleepers slide back as
  // the ground goes by.
  const trackMap = texture(trackPicture(rnd), 1, 1);
  const strip = (hw, y, uv) => {
    const pos = [], uvs = [], idx = [], end = A.entryS + 300;
    let n = 0;
    for (let s = -400; s <= end; s += 4, n++) {
      for (const side of [-1, 1]) { pos.push(...P(s, side * hw, floorY(s) + y)); uvs.push(side < 0 ? 0 : 1, s / SLEEPER); }
      if (n) idx.push(2 * n - 2, 2 * n, 2 * n - 1, 2 * n - 1, 2 * n, 2 * n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const bedMat = new THREE.MeshStandardMaterial({ map: trackMap, roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  bedMat.userData.finish = { kind: 'stone', map: true, scale: 1 };
  mesh(strip(TRACK_HW, 0.06, true), bedMat, 1).userData.slide = slide;
  mesh(strip(TRACK_HW + 3.2, 0.03, false), new THREE.MeshStandardMaterial({ color: 0x6e4a34, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), 1);

  // --- Poles along the line, on the far side, with their wires.
  const poleGeo = new THREE.CylinderGeometry(0.44, 0.56, POLE_TALL, 6).translate(POLE_X, POLE_TALL / 2, 0);
  const armGeo = new THREE.BoxGeometry(6.4, 0.5, 0.5).translate(POLE_X, POLE_TALL - 1.4, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, POLES), arms = new THREE.InstancedMesh(armGeo, poleMat, POLES);
  poles.frustumCulled = arms.frustumCulled = false;
  group.add(poles, arms);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2420, transparent: true, opacity: 0.6 });
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(POLES * 2 * 6), 3));
  const wires = new THREE.LineSegments(wireGeo, wireMat);
  wires.frustumCulled = false;
  group.add(wires);

  // --- Rock: the mesa the cut goes through, the stacks on the flats, the
  // spires and arches in the cut. Red-brown, in bands, faceted.
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  rockMat.userData.finish = { kind: 'strata' };
  const rock = { pos: [], col: [] };
  const BANDS = [[0.36, 0.14, 0.075], [0.46, 0.22, 0.12], [0.3, 0.115, 0.065], [0.42, 0.18, 0.1], [0.26, 0.1, 0.06]];
  const rockCol = (y, n) => {
    const b = (Math.max(0, y) / 7.5 + n * 0.8) % BANDS.length, i = Math.floor(b), f = smooth((b - i - 0.75) * 4);
    const a = BANDS[i], c = BANDS[(i + 1) % BANDS.length], k = 0.88 + 0.24 * n;
    return [lerp(a[0], c[0], f) * k, lerp(a[1], c[1], f) * k, lerp(a[2], c[2], f) * k];
  };
  // A grid of points, rows by columns, into triangles, coloured cols.
  const sheet = (pts, cols) => {
    for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i + 1 < pts[j].length; i++) {
      for (const [b, a] of [[j, i], [j, i + 1], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j + 1, i]]) { rock.pos.push(...pts[b][a]); rock.col.push(...cols[b][a]); }
    }
  };
  const cutS = cut ? [cut.from, (stage.sections[stage.sections.indexOf(cut) + 1] || { from: cut.from + 1000 }).from] : null;
  if (cut) {
    // The canyon's walls follow the tube's, pushed back into the rock by how
    // rough it is there, never into the tube; over them the mesa's top, and at
    // each end of it a cliff.
    const [S0, S1] = cutS, ROWS = 16;
    const OUT = [0, 6, 14, 30, 60, 110, 180, MESA_WIDE];
    // How high the mesa stands at s, either side, and a row's height up it.
    const tall = (s, side, o = 0) => MESA * (0.7 + 0.55 * smooth((fbm(s * 0.006 + o * 0.012, side * 3.1, 2) - 0.32) / 0.36));
    const rowY = (j, s, side) => (j / ROWS) ** 1.1 * tall(s, side);
    const inset = (s, y, side, rim) => 0.6 + 3.2 * fbm(s * 0.045, y * 0.11, side * 7) + (rim ? 1.5 : 1.4 * smooth((noise3(s * 0.02, y * 0.25, side) - 0.55) * 6));
    for (const side of [-1, 1]) {
      const face = [], faceCol = [], top = [], topCol = [];
      for (let j = 0; j <= ROWS; j++) {
        const row = [], rc = [];
        for (let s = S0; s <= S1 + 0.1; s += 5) { const y = rowY(j, s, side); row.push(P(s, side * (wallX(s) + inset(s, y, side, j === ROWS)), floorY(s) + y)); rc.push(rockCol(y, fbm(s * 0.045, y * 0.11, side * 7))); }
        face.push(row); faceCol.push(rc);
      }
      for (const o of OUT) {
        const row = [], rc = [];
        for (let s = S0; s <= S1 + 0.1; s += 5) {
          const n = fbm(s * 0.03 + 11, o * 0.03, side * 3);
          const y = tall(s, side, o) + (o ? 2.5 * n - 1 : 0) - (o > 150 ? 12 * smooth((o - 150) / 150) * n : 0);
          row.push(P(s, side * (wallX(s) + inset(s, tall(s, side), side, true) + o), floorY(s) + y)); rc.push(rockCol(y - 2, n).map((v) => v * 0.9));
        }
        top.push(row); topCol.push(rc);
      }
      sheet(face, faceCol);
      sheet(top, topCol);
      // The cliffs at its ends, and its outer side going down.
      for (const [s, e] of [[S0, -1], [S1, 1]]) {
        const cliff = [], cc = [];
        for (let j = 0; j <= ROWS; j++) {
          const row = [], rc = [];
          for (const o of OUT) {
            const y = (j / ROWS) ** 1.1 * (tall(s, side, o) + (o ? 2.5 * fbm(s * 0.03 + 11, o * 0.03, side * 3) - 1 : 0) - (o > 150 ? 12 * smooth((o - 150) / 150) * fbm(s * 0.03 + 11, o * 0.03, side * 3) : 0));
            const n = fbm(o * 0.06, y * 0.11, s * 0.01 + side), ragged = fbm(o * 0.02, s * 0.01, side * 9);
            row.push(P(s + e * (o ? (3 + 110 * smooth((ragged - 0.35) / 0.3) + 4 * n) * smooth(o / 60) * (1 - smooth((o - 200) / 100)) : 0), side * (wallX(s) + inset(s, y, side, j === ROWS) + o), floorY(s) + y)); rc.push(rockCol(y, n));
          }
          cliff.push(row); cc.push(rc);
        }
        sheet(cliff, cc);
      }
      const outer = [], oc = [];
      for (let j = 0; j <= 4; j++) {
        const row = [], rc = [], y = (j / 4) * MESA;
        for (let s = S0; s <= S1 + 0.1; s += 20) {
          const n = fbm(s * 0.02, y * 0.08, side * 5), top = tall(s, side, MESA_WIDE) + 2.5 * fbm(s * 0.03 + 11, MESA_WIDE * 0.03, side * 3) - 1 - 12 * fbm(s * 0.03 + 11, MESA_WIDE * 0.03, side * 3);
          row.push(P(s, side * (wallX(s) + MESA_WIDE + 4 + 12 * n), floorY(s) + (j / 4) * top)); rc.push(rockCol((j / 4) * top, n));
        }
        outer.push(row); oc.push(rc);
      }
      sheet(outer, oc);
    }
  }
  // A column of rock on the obstacle o: a stack, or a spire with its cap rock.
  // Round, a little wider than the box half-way to its corners, narrowing up.
  const column = (o, taper, cap) => {
    const sc = (o.s0 + o.s1) / 2, xc = (o.x0 + o.x1) / 2, r = (o.x1 - o.x0) / 2 * 1.12, base = floorY(sc), h = Math.min(o.y1 - base, cap ? 40 : 80);
    const N = 14, ROWS = Math.max(6, Math.round(h / 4)), rings = [], cols = [], seed = sc * 0.1;
    for (let j = 0; j <= ROWS; j++) {
      const y = (j / ROWS) * h, row = [], rc = [];
      const flare = 1 + 0.35 * smooth(1 - y / 4), narrow = 1 - taper * (y / h) + (cap ? 0.45 * smooth((y - h * 0.86) / (h * 0.1)) : 0);
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU, n = fbm(Math.cos(a) * 1.3 + seed, y * 0.12, Math.sin(a) * 1.3);
        const rr = r * flare * narrow * (0.86 + 0.32 * n);
        row.push(P(sc + Math.cos(a) * rr, xc + Math.sin(a) * rr, base + y)); rc.push(rockCol(y, n));
      }
      rings.push(row); cols.push(rc);
    }
    sheet(rings, cols);
    // A flat top, a little uneven.
    const top = rings[ROWS], mid = P(sc, xc, base + h + 0.6), tc = rockCol(h, 0.5).map((v) => v * 0.92);
    for (let i = 0; i < N; i++) { rock.pos.push(...top[i], ...top[i + 1], ...mid); rock.col.push(...tc, ...tc, ...tc); }
  };
  // A slab of rock spanning the canyon: no thicker than the box inside the
  // tube, and running into the walls either side, where it is thicker.
  const span = (o) => {
    const cols = 26, rows = 3, top = [], bot = [], topC = [], botC = [], f = floorY(o.s0);
    for (let j = 0; j <= rows; j++) {
      const s = o.s0 + (o.s1 - o.s0) * (j / rows), tr = [], br = [], tcc = [], bcc = [];
      for (let i = 0; i <= cols; i++) {
        const x = o.x0 + (o.x1 - o.x0) * (i / cols), inside = Math.abs(x) < wallX(s) - 1;
        const n = fbm(x * 0.15, s * 0.2, o.y0), out = inside ? 0 : 3 + 6 * n, edge = j === 0 || j === rows ? 0.4 : 0;
        tr.push(P(s, x, o.y1 - 0.6 * n - edge + out * 0.5)); br.push(P(s, x, o.y0 + 0.6 * n + edge - out));
        tcc.push(rockCol(o.y1 - f, n)); bcc.push(rockCol(o.y0 - f, n).map((v) => v * 0.85));
      }
      top.push(tr); bot.push(br); topC.push(tcc); botC.push(bcc);
    }
    sheet(top, topC);
    sheet(bot, botC);
    for (const j of [0, rows]) sheet([bot[j], top[j]], [botC[j], topC[j]]);
  };
  for (const o of stage.obstacles) {
    if (o.look === 'butte') column(o, 0.32, false);
    else if (o.look === 'spire') column(o, 0.45, true);
    else if (o.look === 'arch') span(o);
  }
  if (rock.pos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rock.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rock.col, 3));
    g.computeVertexNormals();
    mesh(g, rockMat);
  }

  // --- The trestle: an old bridge across the cut, a deep truss on bents.
  const wood = new Mass(77), WOOD = [0.2, 0.15, 0.11], IRON = [0.17, 0.15, 0.14];
  const beam = (a, b, w, col) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map((v) => v / l);
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u0 = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]], ul = Math.hypot(...u0);
    const u = u0.map((v) => v / ul * w / 2), v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const at = (e, i, j) => [e[0] + u[0] * i + v[0] * j, e[1] + u[1] * i + v[1] * j, e[2] + u[2] * i + v[2] * j];
    wood.box([at(a, -1, -1), at(b, -1, -1), at(a, 1, -1), at(b, 1, -1), at(a, -1, 1), at(b, -1, 1), at(a, 1, 1), at(b, 1, 1)], col);
  };
  for (const o of stage.obstacles.filter((q) => q.look === 'trestle')) {
    const f = floorY(o.s0);
    if (o.x1 - o.x0 > 20) {
      // The truss, from its deck to the top of the tube and a little over.
      const y0 = o.y0, y1 = Math.min(o.y1, stage.tubeHH(o.s0) + 1.5);
      for (const s of [o.s0 + 0.4, o.s1 - 0.4]) {
        beam(P(s, o.x0, y0 + 0.5), P(s, o.x1, y0 + 0.5), 1.0, IRON);
        beam(P(s, o.x0, y1 - 0.4), P(s, o.x1, y1 - 0.4), 0.8, IRON);
        for (let x = o.x0, i = 0; x < o.x1 - 0.1; x += 4, i++) {
          beam(P(s, x, y0 + 0.5), P(s, x, y1 - 0.4), 0.5, IRON);
          beam(P(s, x, i % 2 ? y0 + 0.5 : y1 - 0.4), P(s, x + 4, i % 2 ? y1 - 0.4 : y0 + 0.5), 0.35, IRON);
        }
      }
      for (let x = o.x0; x < o.x1; x += 2) beam(P(o.s0 + 0.4, x, y0 + 1.1), P(o.s1 - 0.4, x, y0 + 1.1), 0.3, WOOD);
      for (let x = o.x0; x <= o.x1; x += 8) beam(P(o.s0 + 0.4, x, y1 - 0.4), P(o.s1 - 0.4, x, y1 - 0.4), 0.4, IRON);
    } else {
      // A bent: posts at its corners, braced across.
      const xa = o.x0 + 0.25, xb = o.x1 - 0.25, sa = o.s0 + 0.25, sb = o.s1 - 0.25, top = o.y1;
      for (const s of [sa, sb]) for (const x of [xa, xb]) beam(P(s, x, f), P(s, x, top), 0.5, WOOD);
      for (let y = f + 2; y < top - 1; y += 4) {
        for (const s of [sa, sb]) beam(P(s, xa, y), P(s, xb, Math.min(top, y + 4)), 0.25, WOOD);
        for (const x of [xa, xb]) beam(P(sa, x, y), P(sb, x, Math.min(top, y + 4)), 0.25, WOOD);
      }
    }
  }
  if (wood.pos.length) { const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.2 }); group.add(wood.mesh(woodMat)); }

  // --- The train: its cars, built once for each kind and size there is, and
  // as many of each as the stage lays. Each stands level on the sand, heading
  // along the line; on the approach, short of its place by stage.lag. Seen
  // through near the line from the camera to the mech.
  const carMat = carPaint(), painted = carMat.onBeforeCompile;
  const see = { uCam: { value: new THREE.Vector3() }, uMech: { value: new THREE.Vector3() } };
  carMat.onBeforeCompile = (sh) => {
    painted(sh);
    Object.assign(sh.uniforms, see);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeeW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 seeW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          seeW = instanceMatrix * seeW;
        #endif
        vSeeW = (modelMatrix * seeW).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam; uniform vec3 uMech; varying vec3 vSeeW;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          vec3 d = uMech - uCam; float l = length(d); vec3 u = d / max(l, 0.001);
          vec3 q = vSeeW - uCam; float t = dot(q, u); float off = length(q - u * t);
          float k = (1.0 - smoothstep(3.0, 5.5, off)) * smoothstep(1.0, 3.0, t) * (1.0 - smoothstep(l - 2.5, l - 0.5, t));
          // Gone altogether in the middle; at the rim in specks, other ones each
          // frame, which the anti-aliasing makes into a soft edge (gTick: gbuffer.js).
          if (k > 0.05 && fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * gTick, vec2(0.06711056, 0.00583715)))) < k * 1.2) discard;
        }`);
  };
  carMat.customProgramCacheKey = () => 'desert-car';
  const lampMat = glowMat.clone();
  lampMat.fog = false;
  const kinds = new Map(), placed = [], meshes = [], wheelSpots = [];
  for (const c of numbered(cars.slice().reverse())) {
    if (c.name === 'battle') continue;
    const key = `${c.name}|${c.len}|${c.h}|${c.guns || 0}|${c.side || 0}|${c.look}`;
    if (!kinds.has(key)) {
      const solid = new Mass(90 + kinds.size), glow = new Mass(190 + kinds.size), wheels = buildCar(c, solid, glow);
      kinds.set(key, { solid: carMesh(solid, carMat).geometry, glow: glow.pos.length ? glow.mesh(lampMat).geometry : null, wheels, list: [] });
    }
    kinds.get(key).list.push(c);
  }
  for (const k of kinds.values()) {
    const body = new THREE.InstancedMesh(k.solid, carMat, k.list.length), lamps = k.glow ? new THREE.InstancedMesh(k.glow, lampMat, k.list.length) : null;
    k.solid.setAttribute('aNo', new THREE.InstancedBufferAttribute(new Float32Array(k.list.map((c) => c.no)), 1));
    body.frustumCulled = false; group.add(body); meshes.push(body);
    if (lamps) { lamps.frustumCulled = false; group.add(lamps); meshes.push(lamps); }
    k.list.forEach((c, i) => {
      const q = { c, body, lamps, i, m: new THREE.Matrix4() };
      placed.push(q);
      for (const w of k.wheels) wheelSpots.push({ q, s: w.s, x: w.x });
    });
  }
  // Their wheels, turning as far as the train has gone over the ground.
  const wheels = new THREE.InstancedMesh(new THREE.CylinderGeometry(WHEEL, WHEEL, 1, 16).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.85, roughness: 0.45 }), Math.max(1, wheelSpots.length));
  wheels.frustumCulled = false; wheels.count = wheelSpots.length;
  group.add(wheels);
  const WM = new THREE.Matrix4(), WT = new THREE.Matrix4(), WR = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0), F = new THREE.Vector3(), R = new THREE.Vector3(), B = new THREE.Vector3();
  // A matrix standing something level on the sand at s on the line, heading along it.
  const level = (s, m) => {
    tools.world(s - 2, 0, floorY(s - 2), W); tools.world(s + 2, 0, floorY(s + 2), W2);
    F.subVectors(W2, W).setY(0).normalize(); R.crossVectors(F, UP).normalize(); B.copy(F).negate();
    tools.world(s, 0, floorY(s), W);
    return m.makeBasis(R, UP, B).setPosition(W.x, 0, W.z);
  };
  let laidAt = NaN;
  function placeCars(shift, spin) {
    if (shift !== laidAt) {
      laidAt = shift;
      for (const q of placed) {
        level((q.c.s0 + q.c.s1) / 2 - shift, q.m);
        q.body.setMatrixAt(q.i, q.m);
        if (q.lamps) q.lamps.setMatrixAt(q.i, q.m);
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    }
    WR.makeRotationX(-spin / WHEEL);
    for (let i = 0; i < wheelSpots.length; i++) {
      const w = wheelSpots[i];
      wheels.setMatrixAt(i, WM.copy(w.q.m).multiply(WT.makeTranslation(w.x, WHEEL, -w.s)).multiply(WR));
    }
    wheels.instanceMatrix.needsUpdate = true;
  }

  // --- The things by the track (track.js), built by trackside.js: one of each
  // the stage lays, shown while the simulation has it, where it has it, and
  // seen through near the line to the mech as the cars are. Ahead of each, its
  // line on the sand, as wide as it is across the line, with a low glow standing
  // on it so that it is seen from low down; and faint between.
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), upright = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const fadeUp = (() => {
    const g = canvas(4, 64), grad = g.createLinearGradient(0, 64, 0, 0);
    grad.addColorStop(0, '#fff'); grad.addColorStop(0.25, '#888'); grad.addColorStop(1, '#000');
    g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
    return new THREE.CanvasTexture(g.canvas);
  })();
  const glowOn = (extra) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });
  const paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const LINE = new THREE.Color(0.85, 0.03, 0.02), GLOW = new THREE.Color(3, 0.35, 0.08), T = new THREE.Matrix4(), S = new THREE.Matrix4();
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  stoneMat.userData.finish = { kind: 'strata' };
  const byTrack = (stage.track || []).map((t, i) => {
    const solid = new Mass(300 + i), glow = new Mass(400 + i), rough = new Mass(500 + i);
    buildTrackside(t, solid, glow, rough);
    const body = carMesh(solid, carMat, 40), lamps = glow.pos.length ? glow.mesh(lampMat) : null;
    if (rough.pos.length) body.add(rough.mesh(stoneMat));
    const line = new THREE.Mesh(flat, paint(LINE, 0.9)), lane = new THREE.Mesh(flat, paint(new THREE.Color(0.25, 0.02, 0.01), 0.22));
    const sheet = new THREE.Mesh(upright, glowOn({ map: fadeUp }));
    line.renderOrder = lane.renderOrder = sheet.renderOrder = 2;
    const parts = partsOf(t);
    const q = { body, lamps, line, lane, sheet, x0: Math.min(...parts.map((b) => b.x0)), x1: Math.max(...parts.map((b) => b.x1)) };
    for (const m of [body, lamps, line, lane, sheet]) if (m) { m.matrixAutoUpdate = false; m.visible = false; group.add(m); }
    return q;
  });
  function placeTrackside(sim) {
    for (const q of byTrack) q.on = false;
    if (sim.mode === 'path') {
      for (const m of sim.movers) {
        const q = byTrack[m.index];
        if (!q) continue;
        q.on = true;
        level(m.s, q.body.matrix);
        if (q.lamps) q.lamps.matrix.copy(q.body.matrix);
        const at = m.s - CFG.TRACK_LINE, hw = stage.tubeHW(at) + 3, x0 = Math.max(q.x0, -hw), x1 = Math.min(q.x1, hw);
        level(at, q.line.matrix).multiply(T.makeTranslation((x0 + x1) / 2, 0.16, 0)).multiply(S.makeScale(x1 - x0, 1, 4));
        level(at, q.sheet.matrix).multiply(T.makeTranslation((x0 + x1) / 2, 0.1, 0)).multiply(S.makeScale(x1 - x0, 3.2, 1));
        level(at + CFG.TRACK_LINE / 2, q.lane.matrix).multiply(T.makeTranslation((x0 + x1) / 2, 0.12, 0)).multiply(S.makeScale(x1 - x0, 1, CFG.TRACK_LINE));
        q.sheet.material.color.copy(GLOW).multiplyScalar(0.7 + 0.3 * Math.sin(clock * 9));
      }
    }
    for (const q of byTrack) { q.body.visible = q.line.visible = q.lane.visible = q.sheet.visible = q.on; if (q.lamps) q.lamps.visible = q.on; }
  }

  // --- The dust the train raises, streaming back off it: low along the cars,
  // faint near the mech; and, left hanging over the line behind its last car,
  // a plume, high enough to be seen over the mesa from the flats, that is not
  // there once the mech is on the train.
  const DUST = cars.length ? 2600 : 0, PLUME = 0.35, dustPos = new Float32Array(DUST * 3), dustAge = new Float32Array(DUST), dustHigh = new Float32Array(DUST), dustSeed = [];
  const first = cars.length ? cars[0].s0 : 0, last = cars.length ? cars[cars.length - 1].s1 : 0, LIFE = 7;
  for (let i = 0; i < DUST; i++) {
    const high = i < DUST * PLUME;
    dustSeed.push({ u: rnd(), x: (rnd() - 0.5) * 24, t: rnd() * LIFE, up: high ? 110 + rnd() * 150 : 6 + rnd() * 10, drift: 0.25 + rnd() * 0.35 });
    dustHigh[i] = high ? 1 : 0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('age', new THREE.BufferAttribute(dustAge, 1));
  dustGeo.setAttribute('high', new THREE.BufferAttribute(dustHigh, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(0.62, 0.44, 0.32) }, uNear: { value: new THREE.Vector3() }, uGain: { value: 1 }, uPlume: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float age, high; uniform vec3 uNear; uniform float uPlume; varying float vA;
      void main() {
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        float d = distance(position, uNear);
        float far = mix(smoothstep(90.0, 320.0, d), smoothstep(250.0, 700.0, d) * uPlume, high);
        vA = smoothstep(0.0, 0.12, age) * mix((1.0 - age) * (0.25 + 0.75 * far), sqrt(1.0 - age) * far * 1.6, high);
        gl_PointSize = clamp((900.0 + 2600.0 * age) * (1.0 + 30.0 * high) / -v.z, 1.0, 220.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uGain; varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; gl_FragColor = vec4(uCol, 0.32 * uGain * vA * (1.0 - 4.0 * d)); }`,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 3;
  if (DUST) group.add(dust);

  // --- The storm ahead: a wall of it across the whole horizon, brown, from the
  // sand up into the sky; in it, sand in the air, close.
  const into = sectionAt('storm');
  const noiseGL = `
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;
  const stormU = { uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uHaze: { value: 0 }, uFade: { value: 1 } };
  let wall = null, air = null, airU = null;
  // The storm's front is a curtain straight across the line where the storm
  // begins, far wider than anything can see past, and taller than the sky
  // over it from close in. From far off it is drawn nearer than it is and as
  // much smaller (FRONT_NEAR), so that the camera always sees all of it that
  // is in view; what would still be past its sight fades away first.
  const FRONT_WIDE = 60000, FRONT_TALL = 1300, FRONT_NEAR = 3000, FRONT_GONE = [4600, 5800];
  const front = new THREE.Vector3(), ahead = new THREE.Vector3(), across = new THREE.Vector3();
  if (into) {
    wall = mesh(new THREE.PlaneGeometry(2 * FRONT_WIDE, FRONT_TALL, 600, 1).translate(0, FRONT_TALL / 2 - 10, 0), new THREE.ShaderMaterial({
      uniforms: stormU, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,     // the mech is never in it while it is drawn
      vertexShader: 'varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime, uHaze, uFade; uniform vec3 uFog; varying vec3 vP, vW; ${noiseGL}
        void main() {
          float a = vP.x * 0.008, h = (vP.y + 10.0) / ${FRONT_TALL.toFixed(1)};
          vec3 q = vec3(a + uTime * 0.04, vP.y * 0.014 - uTime * 0.06, uTime * 0.03);
          float w = fbm(q * 0.6);
          float n = fbm(q + vec3(2.2 * w, 1.6 * w, 0.0));
          // Dark at its foot and in its folds, lit where it billows out.
          vec3 col = mix(vec3(0.07, 0.035, 0.02), vec3(0.42, 0.25, 0.14), smoothstep(0.3, 0.8, n));
          col *= 0.6 + 0.6 * smoothstep(0.0, 0.5, h);
          // Its top heaves, and thins into the sky.
          float top = 1.0 - smoothstep(0.45 + 0.35 * n, 0.95, h);
          float seen = 1.0 - smoothstep(${FRONT_GONE[0].toFixed(1)}, ${FRONT_GONE[1].toFixed(1)}, distance(vW, cameraPosition));
          gl_FragColor = vec4(mix(col, uFog, uHaze), top * uFade * seen);
        }`,
    }), -4);
    wall.matrixAutoUpdate = false;
    // Where it stands, and which way is across the line there.
    tools.world(into.from, 0, floorY(into.from), front);
    tools.world(into.from + 100, 0, floorY(into.from + 100), ahead);
    ahead.sub(front).setY(0).normalize();
    across.set(-ahead.z, 0, ahead.x);
    // Sand in the air round the mech, going back past it.
    const COUNT = 2400, pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT), BOX = 90;
    for (let i = 0; i < COUNT; i++) { pos[i * 3] = (rnd() - 0.5) * 2 * BOX; pos[i * 3 + 1] = Math.pow(rnd(), 1.5) * 50; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * BOX; seed[i] = rnd(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    airU = { uSlid: { value: 0 }, uTime: stormU.uTime, uK: { value: 0 } };
    air = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: airU, transparent: true, depthWrite: false,
      vertexShader: `uniform float uSlid, uTime, uK; attribute float seed; varying float vA;
        void main() {
          vec3 p = position;
          p.z = mod(p.z + uSlid * (1.2 + 0.8 * seed) + ${BOX.toFixed(1)}, ${(2 * BOX).toFixed(1)}) - ${BOX.toFixed(1)};
          p.x += 5.0 * sin(uTime * (0.5 + seed) + seed * 40.0);
          p.y += 2.0 * sin(uTime * (0.7 + seed * 0.6) + seed * 17.0);
          vA = uK * (1.0 - smoothstep(${(BOX - 25).toFixed(1)}, ${BOX.toFixed(1)}, length(p.xz)));
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(260.0 * (0.5 + seed) / -v.z, 1.0, 9.0);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying float vA;
        void main() { vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; gl_FragColor = vec4(0.52, 0.32, 0.2, 0.55 * vA * (1.0 - 4.0 * d)); }`,
    }));
    air.frustumCulled = false; air.renderOrder = 4; air.visible = false;
    group.add(air);
  }

  // --- The light.
  const FOG = new THREE.Color(), SUN = new THREE.Vector3();
  // The rim light, from where it is everywhere else to where storm.js has it.
  const RIM_FROM = lights.rim.position.clone(), RIM_STORM = new THREE.Vector3(0.5, 0.3, 0.8).normalize();
  let haze = 0;
  function light(s) {
    const L = along(s), el = L.sun[0] * Math.PI / 180, az = L.sun[1] * Math.PI / 180;
    SUN.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    FOG.setRGB(L.fog[0], L.fog[1], L.fog[2]);
    scene.fog.color.copy(FOG); scene.fog.near = L.fog[3]; scene.fog.far = L.fog[4];
    if (scene.background) scene.background.copy(FOG);
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = L.expo;
    lights.hemi.color.setRGB(L.hemi[0], L.hemi[1], L.hemi[2]); lights.hemi.groundColor.setRGB(L.hemi[3], L.hemi[4], L.hemi[5]); lights.hemi.intensity = L.hemi[6];
    lights.key.color.setRGB(L.key[0], L.key[1], L.key[2]); lights.key.intensity = L.key[3]; lights.key.position.copy(SUN);
    lights.rim.color.setRGB(L.rim[0], L.rim[1], L.rim[2]); lights.rim.intensity = L.rim[3];
    lights.rim.position.copy(RIM_FROM).lerp(RIM_STORM, L.rimTo);
    lights.fill.intensity = L.fill;
    skyU.uFog.value.copy(FOG); skyU.uSun.value.copy(SUN);
    skyU.uTop.value.setRGB(L.top[0], L.top[1], L.top[2]); skyU.uHor.value.setRGB(L.hor[0], L.hor[1], L.hor[2]);
    skyU.uClear.value = L.clear; skyU.uGlow.value = L.glow;
    stormU.uFog.value.copy(FOG);
    sandU.uSun.value.copy(SUN);
    sandU.uSheen.value.setRGB(L.key[0], L.key[1], L.key[2]).multiplyScalar(L.sheen);
    sandU.uSunHaze.value.setRGB(L.sunhaze[0], L.sunhaze[1], L.sunhaze[2]);
    skyU.uSunHaze.value.copy(sandU.uSunHaze.value);
    haze = L.haze;
  }
  light(0);

  let slid = 0, clock = 0;
  // Once a picture.
  function frame(sim, dt, camera) {
    if (sim.mode === 'arena' && sim.player.s > A.entryS - 60) { haze = 0; return; }    // storm.js has it
    dt = Math.max(0, dt);            // the first picture's can be a little under nothing
    const p = sim.player, go = ground(p.s), v = CFG.SAND_SPEED * CFG.BASE_SPEED * go;
    light(p.s);
    clock += dt;
    slid += v * dt;
    slide.set(0, 0, v * dt);
    // Under the mech, wherever it is along the path.
    tools.world(p.s, 0, floorY(p.s), W);
    streaks.position.set(0, 0, W.z);
    const at = -W.z;                               // how far along the line, in the world
    // The sand's rows on the same spots of the ground, which has gone slid by.
    dunes.position.set(0, 0, slid + ROW * Math.round((W.z - slid) / ROW));
    sandU.uSlid.value = slid;
    trackMap.offset.y = (slid / SLEEPER) % 1;
    streakMap.offset.y = ((at + slid * 1.5 + clock * 25 * go) / 90) % 1;
    streaks.material.opacity = 0.6 * go;
    // The poles: each comes down the line and goes round again from ahead.
    const span = POLES * POLE_EVERY, base = p.s - span * 0.35, wa = wireGeo.attributes.position.array;
    for (let i = 0; i < POLES; i++) {
      const s = base + ((((i * POLE_EVERY - slid - base) % span) + span) % span);
      level(s, M);
      if (cut && s > cutS[0] - 15 && s < cutS[1] + 15) M.scale(B.set(0, 0, 0));     // none in the rock
      poles.setMatrixAt(i, M); arms.setMatrixAt(i, M);
      // A wire from each end of its arm to the next pole's.
      const s2 = s + POLE_EVERY;
      for (const [k, x] of [[0, -2.8], [1, 2.8]]) {
        tools.world(s, POLE_X + x, floorY(s) + POLE_TALL - 1.1, W2); wa.set([W2.x, W2.y, W2.z], (i * 2 + k) * 6);
        tools.world(s2, POLE_X + x, floorY(s2) + POLE_TALL - 1.5, W2); wa.set([W2.x, W2.y, W2.z], (i * 2 + k) * 6 + 3);
      }
    }
    poles.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    wireGeo.attributes.position.needsUpdate = true;

    // The train, and what is seen through of it.
    const shift = lag(p.s);
    placeCars(shift, slid - shift);
    placeTrackside(sim);
    see.uCam.value.copy(camera.position);
    tools.world(p.s, p.x, p.y, see.uMech.value);
    const storm = into ? smooth((p.s - into.from + 120) / 260) : 0;
    if (DUST) {
      const L = last - first;
      for (let i = 0; i < DUST; i++) {
        const d = dustSeed[i];
        d.t += dt;
        if (d.t > LIFE) { d.t -= LIFE; d.u = rnd(); d.x = (rnd() - 0.5) * 24; }
        const k = d.t / LIFE;
        if (dustHigh[i]) {
          const s = first - shift + (d.u - 0.45) * 2200;
          tools.world(s, d.x * (1 + k * 14), floorY(s) + 8 + d.up * Math.sqrt(Math.max(0, k)), W2);
        } else {
          const s = first + d.u * L - shift - d.drift * CFG.SAND_SPEED * CFG.BASE_SPEED * d.t;
          tools.world(s, d.x * (1 + k * 1.5), floorY(s) + 1 + d.up * k * 3, W2);
        }
        dustPos[i * 3] = W2.x; dustPos[i * 3 + 1] = W2.y; dustPos[i * 3 + 2] = W2.z; dustAge[i] = k;
      }
      dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.age.needsUpdate = true;
      dustMat.uniforms.uNear.value.copy(see.uMech.value);
      dustMat.uniforms.uGain.value = 1 - storm;
      dustMat.uniforms.uPlume.value = 1 - smooth((p.s - first + 700) / 600);      // seen from the approach, not once on the train
    }

    // The storm: its wall ahead until the mech is in it, then the sand close.
    if (wall) {
      // Drawn no further off than FRONT_NEAR, and as much smaller.
      const far = front.distanceTo(camera.position), k = far > FRONT_NEAR ? FRONT_NEAR / far : 1;
      W.copy(front).sub(camera.position).multiplyScalar(k).add(camera.position);
      wall.matrix.makeBasis(across, B.set(0, 1, 0), W2.copy(ahead).negate()).scale(B.set(k, k, k)).setPosition(W);
      stormU.uTime.value = clock % 1000;
      wall.visible = p.s < into.from - 20;
      stormU.uHaze.value = 0.45 * smooth((into.from - p.s) / 4000);
      stormU.uFade.value = smooth((into.from - 20 - p.s) / 220);
      air.visible = storm > 0.01;
      airU.uK.value = storm;
      airU.uSlid.value = slid;
      air.position.set(W.x, 0, W.z);
    }
  }

  return { sky, frame, foe: { tint: 0.9, lamp: 1.2 }, get haze() { return haze; } };
}

// For the check: every look the stage lays here is one of these.
export const DESERT_LOOKS = ['carhull', 'car', 'jib', 'butte', 'arch', 'spire', 'trestle'];
