// plaza.js — the central plaza of Veyra, at night, in the rain: stage 3's
// arena, where the walker is fought. A round square of wet paving shut in by
// the fronts of the buildings round it, the city's great tower opposite the
// gate, low cloud for a roof, street lamps, parked trams, and searchlights
// going over the cloud. world.js calls buildPlaza for an arena whose `look` is
// 'plaza', and hides whatever the path ran through while the mech is in here.
//
// Every light here is the city's, and goes out when the mech's power does
// (sim.player.power): block by block, and back the same way. Some of them fail
// as the walker's pulse gathers, too. `grid` is how far
// on it is.
//
// The fronts are one long picture, painted here on canvases and wrapped round
// the square: `map` what they are made of, `lit` their windows, signs and
// shops. A third, `seen`, is the same lights as the wet ground shows them, with
// the lamps, the tower and the streets added; the paving's shader looks up in
// it where a glance off the ground would land on the wall.
//
// The street that leads here (city.js) is made of the same things, and borrows
// them: the fronts' picture, the stone, the paving, the noise and the rain.
//
// Once the walker is down the plaza's lights are its own again, whatever the
// mech's power. What the scene after it (veyra-lit) asks of the place, by its
// fx: `lamps` the plaza's lights going to that, over `rise` seconds; `core`
// the walker's core's last light, violet, in its well, flaring and dying; and
// `city` the city outside lighting again out from the square, seen only from
// over the cloud: the great tower above it, the towers round about through
// it, and the streets' light under it. None of that is drawn out of a scene,
// and none of it can be seen from inside the square.
//
// Everything is built in the arena's own space: x to the right as you come in,
// y up, z towards the gate, its middle at x = z = 0.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { RINGS, makeSplashes } from './puddles.js';
import { Cables, Cloth, ENEMY, cableMaterial, clothMaterial } from './cloth.js';
import { FINE, RAY_HEAD, RAY_VERT, ROOMS, glazed, frontRooms, frontTables, tellFine } from './rooms.js';
import { makeSteam } from './steam.js';
import { Towers, windowMaterial, GLASS, PUNCHED, BANDS, FLATS } from './towers.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

// Colours, linear: stone and metal well under 1, lights over it.
const STONE = [0.2, 0.2, 0.22], DARK = [0.07, 0.075, 0.09], STEEL = [0.2, 0.21, 0.24], COPING = [0.3, 0.3, 0.32];
const LIVERY = [0.1, 0.24, 0.27], CREAM = [0.42, 0.4, 0.35];
const SODIUM = [2.3, 1.35, 0.6], COOL = [0.35, 1.0, 1.25], WARM = [1.35, 0.85, 0.42], RED = [2.0, 0.22, 0.12], TOWER = [0.7, 1.25, 1.7];

export const FRONT = 162;            // how far off the fronts stand, in the middle of each
export const TALL = 96;              // how high they go: into the cloud
const GATE = 0.165;           // half the opening the mech came in by, in radians
const SIDE = 1.9, NARROW = 0.036;      // the two side streets: where (and half a turn on), and half their width
const PX = 4096, PY = 1024;   // the picture of the fronts: half the way round, and drawn twice

// A small seeded generator: the city is the same every time.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
const css = (c, k = 1) => `rgb(${c.map((v) => Math.round(clamp(v * k, 0, 1) * 255)).join(',')})`;

// The buildings of half the ring, as angles round from straight ahead; the
// other half is the same again. Between them are the tower (and opposite it
// the gate) and the side streets.
const LOTS = (() => {
  const out = [], rnd = seeded(8807);
  const run = (a0, a1, n) => {
    const w = Array.from({ length: n }, () => 0.75 + rnd() * 0.5), sum = w.reduce((p, q) => p + q, 0);
    let a = a0;
    for (const k of w) { const b = a + (a1 - a0) * k / sum; out.push({ a0: a, a1: b, back: rnd() * 2.6, style: Math.floor(rnd() * 4) }); a = b; }
  };
  run(0.2, SIDE - NARROW, 6); run(SIDE + NARROW, Math.PI - 0.2, 4);
  out.forEach((lot, i) => { lot.style = (i * 3 + 1) % 4; });
  return out;
})();

// --- The fronts' picture ---------------------------------------------------------
let painted = null;
export function paintFronts() {
  if (painted) return painted;
  const map = canvas(PX, PY), lit = canvas(PX, PY), rnd = seeded(4401);
  const ux = PX / (Math.PI * FRONT), uy = PY / TALL;              // pixels to a unit, across and up
  map.fillStyle = css([0.2, 0.21, 0.24]); map.fillRect(0, 0, PX, PY);
  lit.fillStyle = '#000'; lit.fillRect(0, 0, PX, PY);
  // y is up from the street.
  const rect = (g, x, y, w, h, style) => { g.fillStyle = style; g.fillRect(x, PY - (y + h) * uy, w, h * uy); };
  const SIGNS = [[0.2, 0.9, 1], [1, 0.25, 0.55], [1, 0.66, 0.2], [0.35, 1, 0.6], [0.75, 0.45, 1], [1, 0.95, 0.85]];
  // A run of made-up lettering.
  const glyph = (g, x, y, size, col) => {
    g.fillStyle = col;
    const c = size / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (rnd() < 0.5 || (i === 0 && j % 3 === 0)) g.fillRect(x + i * c * ux, PY - (y + (j + 0.8) * c) * uy, c * 0.82 * ux, c * 0.62 * uy);
  };

  // Where every window and shop is, for the rooms behind them (rooms.js): a row
  // of a lot's windows and a row of shops, along the picture in metres, and a
  // small picture with a dot to each window, the colour of its light.
  const N = 1024, WIDE = 256, HIGH = 32, lots = new Float32Array(N * 8), panes = new Uint8Array(WIDE * HIGH * 4);
  const note = (row, from, to, ...what) => { for (let i = Math.max(0, Math.floor(from / PX * N)); i < Math.min(N, to / PX * N); i++) lots.set(what, (row * N + i) * 4); };
  let column = 0, shops = 0;

  for (const lot of LOTS) {
    const x0 = lot.a0 / Math.PI * PX, x1 = lot.a1 / Math.PI * PX, w = x1 - x0;
    const windows = [], over = [];                                // this one's windows, and what is hung over them
    const base = [[0.16, 0.19, 0.24], [0.27, 0.24, 0.22], [0.2, 0.21, 0.23], [0.3, 0.28, 0.25]][lot.style];
    rect(map, x0, 0, w, TALL, css(base));
    // Rain and soot run down it.
    for (let i = 0; i < w / 7; i++) { const x = x0 + rnd() * w, h = 6 + rnd() * 50; map.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.1})`; map.fillRect(x, rnd() * PY, 1 + rnd() * 5, h * uy); }
    const cool = ['#9cc4ea', '#b6d6f2', '#7fa8d8'], warm = ['#ffcf8a', '#ffb765', '#ffe0ac', '#f7a24e'];
    const window_ = (x, y, ww, hh, on, set) => {
      rect(map, x, y, ww * ux, hh, css([0.05, 0.06, 0.08]));
      const one = { x, y, w: ww * ux, h: hh, col: [0, 0, 0] };
      windows.push(one);
      if (!on) return;
      const strong = lit.globalAlpha = 0.25 + rnd() * 0.6, col = set[Math.floor(rnd() * set.length)];
      rect(lit, x, y, ww * ux, hh, col);
      one.col = [1, 3, 5].map((k) => parseInt(col.slice(k, k + 2), 16) * strong);
      // Something stands in some of them.
      if (rnd() < 0.4) { lit.globalAlpha = 0.6; rect(lit, x + rnd() * ww * 0.6 * ux, y, ww * 0.35 * ux, hh * (0.3 + rnd() * 0.5), '#000'); }
      lit.globalAlpha = 1;
    };
    const grid = (pitchX, pitchY, ww, hh, share, set, runs) => {
      const n = Math.max(1, Math.floor((w / ux - 2) / pitchX)), off = (w / ux - n * pitchX) / 2 + (pitchX - ww) / 2;
      note(0, x0, x1, (x0 / ux) + (w / ux - n * pitchX) / 2, n, lot.style, column);
      lot.row = n;
      for (let y = 10; y < TALL - 3; y += pitchY) {
        let on = rnd() < share;
        const floorLit = runs ? (rnd() < share * 1.2 ? 0.85 : 0.1) : share;
        for (let i = 0; i < n; i++) {
          if (!runs || rnd() < 0.35) on = rnd() < floorLit;
          window_(x0 + (off + i * pitchX) * ux, y, ww, hh, on, set);
        }
        if (pitchY > 3.5) rect(map, x0, y - 0.9, w, 0.35, css(base, 1.5));       // a ledge to each floor
      }
    };
    if (lot.style === 0) grid(2.5, 3.6, 2.2, 2.5, 0.42, cool, true);
    else if (lot.style === 1) grid(3.6, 3.8, 1.5, 2.1, 0.4, warm, false);
    else if (lot.style === 2) grid(4.4, 4.2, 4.1, 1.8, 0.36, [...cool, ...warm], true);
    else grid(4.2, 5.4, 1.7, 3.4, 0.34, warm, false);

    // The street's own floor: shops, some shuttered, under a band of signs.
    rect(map, x0, 0, w, 8.6, css(base, 0.6));
    for (let x = x0 + 0.8 * ux; x < x1 - 4 * ux;) {
      const ww = 4.5 + rnd() * 5, px = Math.min(ww * ux, x1 - x - 0.8 * ux), col = SIGNS[Math.floor(rnd() * SIGNS.length)];
      if (rnd() < 0.66) {
        const seed = (++shops * 0.618) % 1;
        const g = lit.createLinearGradient(0, PY - 5.2 * uy, 0, PY);
        const tint = rnd() < 0.6 ? [1, 0.82, 0.55] : [0.7, 0.9, 1];
        note(1, x, x + px, x / ux, px / ux, tint[0] < 1 ? 1 : 0, seed);
        g.addColorStop(0, css(tint, 0.95)); g.addColorStop(1, css(tint, 0.3));
        rect(lit, x, 0.6, px, 4.4, g);
        for (let k = 0; k < 5; k++) rect(lit, x + rnd() * px * 0.92, 0.6, px * (0.03 + rnd() * 0.07), 1 + rnd() * 2.6, 'rgba(0,0,0,0.75)');
        rect(lit, x, 2.9, px, 0.12, '#000');
        rect(map, x, 5.6, px, 1.7, css([0.05, 0.05, 0.06]));
        for (let k = 0.4; k * ux < px - 1.6 * ux; k += 1.5) glyph(lit, x + k * ux, 5.85, 1.2, css(col, 0.95));
      } else {
        rect(map, x, 0.4, px, 4.8, css([0.12, 0.12, 0.13]));
        for (let y = 0.7; y < 5; y += 0.45) rect(map, x, y, px, 0.12, css([0.06, 0.06, 0.07]));
      }
      x += px + (0.5 + rnd() * 0.8) * ux;
    }
    // A sign down the front of most, a screen high on a few.
    if (rnd() < 0.75) {
      const col = SIGNS[Math.floor(rnd() * SIGNS.length)], x = x0 + (0.12 + rnd() * 0.7) * w, n = 5 + Math.floor(rnd() * 5), y = 16 + rnd() * 26;
      over.push([x - 0.4 * ux, y - 0.5, 3.8 * ux, n * 3.3 + 0.6]);
      rect(map, x - 0.4 * ux, y - 0.5, 3.8 * ux, n * 3.3 + 0.6, css([0.03, 0.03, 0.04])); rect(lit, x - 0.4 * ux, y - 0.5, 3.8 * ux, n * 3.3 + 0.6, '#000');
      for (let k = 0; k < n; k++) glyph(lit, x, y + k * 3.3, 3, css(col));
      rect(lit, x - 0.4 * ux, y - 0.5, 0.18 * ux, n * 3.3 + 0.6, css(col, 0.8)); rect(lit, x + 3.2 * ux, y - 0.5, 0.18 * ux, n * 3.3 + 0.6, css(col, 0.8));
    }
    if (rnd() < 0.4 && w > 24 * ux) {
      const x = x0 + w * 0.5 - 7 * ux, y = 48 + rnd() * 10, g = lit.createLinearGradient(x, 0, x + 14 * ux, 0), col = SIGNS[Math.floor(rnd() * SIGNS.length)];
      g.addColorStop(0, css(col, 0.15)); g.addColorStop(0.5, css(col, 0.75)); g.addColorStop(1, css(col, 0.2));
      rect(lit, x, y, 14 * ux, 8, g);
      over.push([x, y, 14 * ux, 8]);
      for (let k = 0; k < 8; k += 0.5) rect(lit, x, y + k, 14 * ux, 0.12, 'rgba(0,0,0,0.5)');
      glyph(lit, x + 2 * ux, y + 2, 4, css([1, 1, 1], 0.9)); glyph(lit, x + 7.4 * ux, y + 2, 4, css([1, 1, 1], 0.9));
    }
    windows.forEach((o, i) => {
      const hid = over.some(([x, y, ww, hh]) => o.x < x + ww && x < o.x + o.w && o.y < y + hh && y < o.y + o.h);
      panes.set([...o.col.map(Math.round), hid ? 0 : 255], (Math.floor(i / lot.row) * WIDE + column + i % lot.row) * 4);
    });
    column += lot.row;
  }
  // The colour of a building ends where it does.
  for (const lot of LOTS) for (const a of [lot.a0, lot.a1]) { map.fillStyle = 'rgba(0,0,0,0.5)'; map.fillRect(a / Math.PI * PX - 2, 0, 4, PY); }
  painted = { map: map.canvas, lit: lit.canvas, rooms: { lots, panes, wide: WIDE } };
  return painted;
}

// Slabs of paving: their colour, and how high each stands, as a normal map.
export function paintPaving() {
  const N = 1024, map = canvas(N, N), high = canvas(N, N), rnd = seeded(112);
  map.fillStyle = '#17181b'; map.fillRect(0, 0, N, N); high.fillStyle = '#000'; high.fillRect(0, 0, N, N);
  const ROWS = 8, size = N / ROWS;
  for (let r = 0; r < ROWS; r++) {
    for (let x = -(r % 2) * size * 0.75, i = 0; x < N; i++) {
      const w = size * 1.5, v = 0.3 + rnd() * 0.1, g = Math.round(v * 255);
      for (const dx of [0, N]) {
        map.fillStyle = `rgb(${g},${g + 1},${g + 5})`; map.fillRect(x + dx + 2, r * size + 2, w - 4, size - 4);
        const k = Math.round(150 + rnd() * 60); high.fillStyle = `rgb(${k},${k},${k})`; high.fillRect(x + dx + 3, r * size + 3, w - 6, size - 6);
      }
      x += w;
    }
  }
  for (let i = 0; i < 2600; i++) { const a = rnd() * 0.07, d = rnd() < 0.5; map.fillStyle = d ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.5})`; map.fillRect(rnd() * N, rnd() * N, 2 + rnd() * 22, 2 + rnd() * 14); }
  const src = high.getImageData(0, 0, N, N).data, at = (x, y) => src[(((y + N) % N) * N + (x + N) % N) * 4] / 255;
  const nrm = canvas(N, N), out = nrm.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * 0.9, ny = (at(x, y + 1) - at(x, y - 1)) * 0.9, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    out.data[i] = (nx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  nrm.putImageData(out, 0, 0);
  return { map: map.canvas, normal: nrm.canvas };
}

// Plain stone and concrete: blotches and streaks.
export function paintStone() {
  const N = 512, g = canvas(N, N), rnd = seeded(77);
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { const a = rnd() * 0.06, v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a})`; const r = 4 + rnd() * 60; g.beginPath(); g.ellipse(rnd() * N, rnd() * N, r, r * (0.4 + rnd()), rnd() * 3, 0, TAU); g.fill(); }
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 3, 40 + rnd() * 200); }
  g.fillStyle = 'rgba(0,0,0,0.4)';
  for (let y = 0; y < N; y += 128) g.fillRect(0, y, N, 2);
  for (let y = 0, k = 0; y < N; y += 128, k++) for (let x = (k % 2) * 128; x < N; x += 256) g.fillRect(x, y, 2, 128);
  return g.canvas;
}

// Smooth noise for the shaders.
export const NOISE = `
  float pzHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float pzNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pzHash(i), pzHash(i + vec2(1, 0)), f.x), mix(pzHash(i + vec2(0, 1)), pzHash(i + vec2(1, 1)), f.x), f.y); }
  float pzFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * pzNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
  // Block by block: whether the block at this angle round has its lights on.
  float pzBlock(float turn, float grid) { float h = pzHash(vec2(floor(turn * 22.0), 3.0)); return smoothstep(h * 0.9, h * 0.9 + 0.1, grid); }`;

// Rain: streaks in a box that goes with the camera. shared: { uGrid, uTime, uEye }.
// open: a plane it falls only in front of, where something has a roof behind that.
export function makeRain(shared, floor, rnd, open = new THREE.Vector4(0, 0, 0, 1)) {
  const DROPS = 1500, box = [70, 46, 70], drops = new THREE.BufferGeometry();
  {
    const seed = new Float32Array(DROPS * 6), end = new Float32Array(DROPS * 2);
    for (let i = 0; i < DROPS; i++) { const q = [rnd(), rnd(), rnd()]; for (let k = 0; k < 2; k++) { seed.set(q, (i * 2 + k) * 3); end[i * 2 + k] = k; } }
    drops.setAttribute('position', new THREE.BufferAttribute(seed, 3)); drops.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  }
  const rainMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uBox: { value: new THREE.Vector3(...box) }, uFloor: { value: floor }, uOpen: { value: open } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aEnd; uniform float uTime, uFloor; uniform vec3 uEye, uBox; uniform vec4 uOpen; varying float vA;
      void main() {
        vec3 wind = vec3(7.0, -62.0, 3.0), at = position * uBox + wind * uTime * (0.85 + 0.3 * position.x);
        at = mod(at - uEye + uBox * 0.5, uBox) - uBox * 0.5;
        vA = (1.0 - aEnd) * smoothstep(0.5, 0.3, max(abs(at.x), abs(at.z)) / uBox.x) * smoothstep(1.5, 6.0, length(at));
        at += uEye - wind * 0.022 * aEnd;
        if (at.y < uFloor || dot(vec4(at, 1.0), uOpen) < 0.0) vA = 0.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: 'uniform float uGrid; varying float vA; void main() { gl_FragColor = vec4(vec3(0.2, 0.235, 0.29) * vA * (0.45 + 0.55 * uGrid), 1.0); }',
  });
  const rain = new THREE.LineSegments(drops, rainMat);
  rain.frustumCulled = false; rain.renderOrder = 4;
  return rain;
}

// ctx: { scene, stage, renderer, lights, tools, Mass } from world.js, and
// approach: how far off the gate it is already seen from, where the path leads to
// it from a street like its own.
export function buildPlaza({ scene, stage, renderer, lights, tools, Mass, approach = 0 }) {
  const A = stage.arena, Y = A.floorY, CLOUD = A.topY + 8;
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  tools.placeAt(A.cs, A.cx, 0, root.matrix);
  root.visible = false;
  scene.add(root);
  const inverse = root.matrix.clone().invert();

  const shared = { uGrid: { value: 1 }, uTime: { value: 0 }, uStep: { value: 0 }, uEye: { value: new THREE.Vector3() } };
  const texture = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const rnd = seeded(990);
  const fronts = paintFronts();

  // A point a distance from the middle, at an angle round from straight ahead.
  const AP = (r, a, y) => [r * Math.sin(a), y, -r * Math.cos(a)];
  const L = (s, x, y) => [x, y, -s];
  const cornersOf = (s0, s1, x0, x1, y0, y1) => [L(s0, x0, y0), L(s1, x0, y0), L(s0, x1, y0), L(s1, x1, y0), L(s0, x0, y1), L(s1, x0, y1), L(s0, x1, y1), L(s1, x1, y1)];
  const stone = new Mass(31), glow = new Mass(32), own = new Mass(33);      // stone and metal; the city's lights; lights that are not on its grid
  const block = (s0, s1, x0, x1, y0, y1, col, heap = stone) => heap.box(cornersOf(s0, s1, x0, x1, y0, y1), col);
  const lamp = (s0, s1, x0, x1, y0, y1, col) => block(s0, s1, x0, x1, y0, y1, col, glow);
  // A block set square to the wall at angle a: r0..r1 outwards, half as wide as `half` either side.
  const facing = (a, r0, r1, half, y0, y1, col, heap = stone) => {
    const q = [];
    for (const y of [y0, y1]) for (const k of [-half, half]) for (const r of [r0, r1]) { const c = Math.cos(a), n = Math.sin(a); q.push([r * n + k * c, y, -r * c + k * n]); }
    heap.box(q, col);
  };

  // What hangs in the wind (cloth.js). A banner of the enemy's faces the middle,
  // held along its top and blown a little out from the wall behind it.
  const cloth = new Cloth(), cables = new Cables(), airy = seeded(6161);
  const banner = (a, r, half, top, long, tail) => {
    const c = AP(r, a, top), t = [Math.cos(a) * half, 0, Math.sin(a) * half];
    cloth.hang(c.map((v, i) => v - t[i]), c.map((v, i) => v + t[i]), long, { part: ENEMY, tail, bias: 1.2, loose: 1.5, own: airy() });
  };

  // --- The fronts ---------------------------------------------------------------
  const wall = { pos: [], uv: [], nor: [], turn: [], along: [] };
  // A flat front between two points on the ground, its picture from u0 to u1.
  // It looks to the right of the way from p to q, as seen from above.
  function front(p, q, y0, y1, u0, u1, turn, v0 = 0) {
    const nx = -(q[2] - p[2]), nz = q[0] - p[0], l = Math.hypot(nx, nz) || 1, v1 = v0 + (y1 - y0) / TALL, way = Math.sign(u1 - u0) / l;
    const at = [[p, y0, u0, v0], [q, y0, u1, v0], [q, y1, u1, v1], [p, y0, u0, v0], [q, y1, u1, v1], [p, y1, u0, v1]];
    for (const [c, y, u, v] of at) { wall.pos.push(c[0], y, c[2]); wall.uv.push(u, v); wall.nor.push(nx / l, 0, nz / l); wall.turn.push(turn); wall.along.push(nz * way, 0, -nx * way); }
  }
  for (const half of [0, Math.PI]) {
    for (const lot of LOTS) {
      const a0 = lot.a0 + half, a1 = lot.a1 + half, mid = (a0 + a1) / 2, w = (a1 - a0) / 2;
      const r = FRONT / Math.cos(w) + lot.back, p = AP(r, a0, 0), q = AP(r, a1, 0), turn = mid / TAU;
      front(p, q, Y, Y + TALL, lot.a0 / Math.PI, lot.a1 / Math.PI, turn);
      // Its two ends, where it stands out from the next; a pier up each, a
      // ledge over the shops, and another high up.
      front(AP(r + 12, a0, 0), p, Y, Y + TALL, (lot.a0 + 0.02) / Math.PI, lot.a0 / Math.PI, turn);
      front(q, AP(r + 12, a1, 0), Y, Y + TALL, lot.a1 / Math.PI, (lot.a1 - 0.02) / Math.PI, turn);
      const wide = r * Math.sin(w), face = r * Math.cos(w), tone = [0.17 + 0.05 * (lot.style % 2), 0.17, 0.18];
      const bar = (k0, k1, out, y0, y1, col, heap) => {
        const c = Math.cos(mid), n = Math.sin(mid), pts = [];
        for (const y of [y0, y1]) for (const k of [k0, k1]) for (const d of [face - out, face + 0.5]) pts.push([d * n + k * c, y, -d * c + k * n]);
        (heap || stone).box(pts, col);
      };
      bar(-wide, -wide + 1.1, 0.9, Y, Y + TALL, tone); bar(wide - 1.1, wide, 0.9, Y, Y + TALL, tone);
      bar(-wide, wide, 1.1, Y + 8.3, Y + 9.1, tone);
      bar(-wide, wide, 0.6, Y + 44, Y + 44.7, tone);
      if (lot.style === 3) for (let k = -wide + 8; k < wide - 6; k += 8.4) bar(k - 0.4, k + 0.4, 0.5, Y + 9, Y + TALL, tone);
      // The enemy's banners, from the high ledge of some.
      if (lot.style % 2 === 0) for (const k of [-0.34, 0.34]) banner(mid + k * wide / face, Math.hypot(face, k * wide) - 1.2, 1.7, Y + 43.9, 17, 1.4);
      // A sign hung out over the pavement, edge on to the wall.
      if (rnd() < 0.7) {
        const k = (rnd() - 0.5) * 1.5 * wide, y = Y + 13 + rnd() * 10, h = 7 + rnd() * 9, col = [[0.25, 1.1, 1.3], [1.5, 0.3, 0.7], [1.6, 0.9, 0.2], [0.35, 1.4, 0.7], [1.0, 0.55, 1.5]][Math.floor(rnd() * 5)];
        bar(k - 0.35, k + 0.35, 3.4, y, y + h, DARK);
        for (let j = 0; j < Math.floor(h / 2.6); j++) for (const s of [-1, 1]) { const x = k + s * 0.42; bar(x - 0.04, x + 0.04, 3.0, y + 0.5 + j * 2.6, y + 2.5 + j * 2.6, col.map((v) => v * (0.6 + 0.4 * rnd())), glow); bar(x - 0.06, x + 0.06, 0.6, y + 0.4 + j * 2.6, y + 2.6 + j * 2.6, DARK); }
        lot.sign = lot.sign || [];
        lot.sign.push({ a: mid + k / face, y: y + h / 2, h, col });
      }
    }
  }
  // Round the gate, and up the side streets: a street running away between two
  // rows of fronts, with the fog at the end of it.
  const street = (a, half, long, u) => {
    const c = Math.cos(a), n = Math.sin(a), at = (d, k) => [d * n + k * c, 0, -d * c + k * n], turn = ((a + TAU) % TAU) / TAU;
    const near = FRONT - 1;
    for (let d = near, i = 0; d < near + long; d += 46, i++) {
      const v = u + i * 0.11;
      front(at(d, -half), at(d + 46, -half), Y, Y + TALL, v, v + 0.09, turn); front(at(d + 46, half), at(d, half), Y, Y + TALL, v + 0.3, v + 0.39, turn);
      for (const k of [-1, 1]) { facing(a, d + 20, d + 20.3, 0.15, Y, Y + 10, DARK); const q = at(d + 20, k * (half - 1.5)); glow.box(cornersOf(-q[2] - 0.7, -q[2] + 0.7, q[0] - 0.7, q[0] + 0.7, Y + 10, Y + 10.4), SODIUM); }
    }
    // What is at the end of it: a tower or two in the murk.
    const far = near + long;
    for (const [k, w, h] of [[-half * 0.9, half * 0.8, 88], [half * 0.7, half, 88]]) front(at(far, k - w), at(far, k + w), Y, Y + h, u + 0.5, u + 0.5 + w * 2 / (Math.PI * FRONT), turn + 0.3);
    // The enemy has it shut off: a fence of light, and a barricade at its foot.
    const line = (k0, k1, y0, y1, col) => { const pts = []; for (const y of [y0, y1]) for (const k of [k0, k1]) for (const d of [near - 1.5, near - 1.42]) { const q = at(d, k); pts.push([q[0], y, q[2]]); } own.box(pts, col); };
    for (let k = -half; k <= half + 0.01; k += half / Math.round(half / 3)) line(k - 0.05, k + 0.05, Y, Y + 66, [0.5, 0.06, 0.035]);
    for (let y = 4; y <= 64; y += 6) line(-half, half, Y + y, Y + y + 0.1, [0.34, 0.045, 0.028]);
    for (let k = -half + 2; k < half - 1; k += 4.2) { facing(a + k / FRONT, near - 3.4, near - 1.9, 1.7, Y, Y + 2.2, [0.12, 0.12, 0.13]); facing(a + k / FRONT, near - 3.5, near - 3.4, 1.2, Y + 1.5, Y + 1.75, RED, own); }
  };
  street(Math.PI, FRONT * Math.sin(GATE), 260, 0.12);
  street(SIDE, FRONT * NARROW, 180, 0.35); street(SIDE + Math.PI, FRONT * NARROW, 180, 0.6);

  // --- The great tower, opposite the gate: a stepped base with a lit hall, and
  // ribs of light going up out of sight.
  {
    const a = 0, half = FRONT * Math.sin(0.2) + 1, face = FRONT - 1;
    facing(a, face, face + 30, half, Y, Y + TALL, [0.09, 0.1, 0.125]);
    for (const k of [-1, 1]) facing(a + k * 0.16, face - 2.2, face, 4.4, Y, Y + TALL, [0.13, 0.14, 0.17]);
    for (let i = -5; i <= 5; i++) {
      const k = i * 3.5 / FRONT;
      facing(k, face - 1.4, face, 0.55, Y + 15, Y + TALL, [0.14, 0.15, 0.18]);
      facing(k, face - 1.52, face - 1.4, 0.13, Y + 15, Y + TALL, TOWER.map((v) => v * (i % 5 ? 0.45 : 1)), glow);
    }
    // The hall: tall panes between the piers, under a canopy.
    for (let i = -4; i <= 4; i++) facing(i * 4.1 / FRONT, face - 0.2, face, 1.6, Y + 0.8, Y + 11, [0.62, 0.45, 0.26], glow);
    facing(a, face - 7, face, half * 0.72, Y + 12, Y + 13.4, STEEL);
    facing(a, face - 7.1, face - 7, half * 0.72, Y + 12.4, Y + 12.75, TOWER, glow);
    for (let i = 0; i < 3; i++) facing(a, face - 4 + i, face, half * (0.8 - i * 0.04), Y + i * 0.35, Y + 0.35 + i * 0.35, COPING);
    // The enemy's banners, either side of it.
    for (const k of [-1, 1]) { facing(k * 0.16, face - 3.1, face - 2.2, 2.8, Y + 52, Y + 52.5, STEEL); banner(k * 0.16, face - 2.8, 2.6, Y + 52, 34, 2.2); }
  }

  // --- The ground: paving, rails, kerbs. Its shader is below.
  const paving = paintPaving();
  const ground = new THREE.CircleGeometry(FRONT + 6, 96).rotateX(-Math.PI / 2).translate(0, Y, 0);
  const roads = [ground];
  for (const [a, half, long] of [[Math.PI, FRONT * Math.sin(GATE), 270], [SIDE, FRONT * NARROW, 190], [SIDE + Math.PI, FRONT * NARROW, 190]]) {
    roads.push(new THREE.PlaneGeometry(half * 2, long).rotateX(-Math.PI / 2).translate(0, Y, -(FRONT + long / 2)).rotateY(-a));
  }
  const rail = (s0, s1, x0, x1) => stone.quad(L(s0, x0, Y + 0.06), L(s1, x0, Y + 0.06), L(s1, x1, Y + 0.06), L(s0, x1, Y + 0.06), [0.2, 0.21, 0.23], [0, 1e4, 0]);
  for (const x of [-24, 24]) for (const k of [-1.5, 1.5]) rail(-153, 153, x + k - 0.12, x + k + 0.12);
  for (const k of [-1.5, 1.5]) rail(132 + k - 0.12, 132 + k + 0.12, -84, 84);
  // A kerb round the edge, with the pavement inside it, and two bands of pale stone.
  for (let i = 0; i < 120; i++) {
    const a0 = i / 120 * TAU, a1 = (i + 1) / 120 * TAU, up = [0, 1e4, 0];
    const band = (r0, r1, col, lift = 0.04) => stone.quad(AP(r0, a0, Y + lift), AP(r1, a0, Y + lift), AP(r1, a1, Y + lift), AP(r0, a1, Y + lift), col, up);
    if (Math.abs(Math.atan2(Math.sin(a0 - Math.PI), Math.cos(a0 - Math.PI))) > GATE) { band(155.6, 156.2, COPING, 0.3); stone.quad(AP(155.6, a0, Y), AP(155.6, a1, Y), AP(155.6, a1, Y + 0.3), AP(155.6, a0, Y + 0.3), COPING, [0, Y, 0]); }
    band(34, 34.7, [0.17, 0.17, 0.185]); band(120, 120.7, [0.17, 0.17, 0.185]);
  }

  // Steam from grates in the pavement round the edge, in the light of the fronts there.
  const also = seeded(991), vents = [];        // also: for what must not change where the rest stands
  for (let i = 0; i < 18; i++) {
    const a = (i + 0.25 + 0.5 * also()) / 18 * TAU, off = (b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    if (off(Math.PI) < GATE + 0.03 || off(SIDE) < NARROW * 1.3 || off(SIDE + Math.PI) < NARROW * 1.3 || off(0) < 0.2) continue;
    facing(a, 157.7, 159.5, 1.6, Y, Y + 0.06, DARK);
    for (let k = -6; k <= 6; k++) facing(a + k * 0.23 / 158.6, 157.8, 159.4, 0.05, Y + 0.06, Y + 0.11, STEEL);
    vents.push({ at: AP(158.6, a, Y), on: [a / TAU, 0], col: [0.13, 0.12, 0.11] });
  }

  // --- Street lamps: posts round the edge, each with a pool of light under it.
  // Cables run from each to the next.
  const posts = [], pool = { pos: [], col: [] };
  let prior = null;
  for (let i = 0; i < 26; i++) {
    const a = (i + 0.5) / 26 * TAU, off = (b, w) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < w;
    if (off(Math.PI, GATE + 0.03) || off(Math.PI / 4, 0.2) || off(Math.PI * 1.25, 0.2) || off(0, 0.1)) continue;
    facing(a, 152, 152.35, 0.18, Y, Y + 12, DARK); facing(a, 148, 152.2, 0.12, Y + 11.7, Y + 12, DARK);
    facing(a, 147.2, 149.6, 0.45, Y + 11.5, Y + 11.75, SODIUM, glow);
    posts.push(new THREE.Vector3(...AP(148.4, a, Y + 11.4)).applyMatrix4(root.matrix));
    if (prior !== null && a - prior < 0.3) for (const k of [0, 1]) cables.string(AP(152.1 + k * 0.2, prior, Y + 12), AP(152.1 + k * 0.2, a, Y + 12), 1.3 + k * 0.4 + airy() * 0.3, { own: airy(), spare: k > 0, n: 16 });
    prior = a;
    const c = AP(147, a, Y + 0.08);
    for (let k = 0; k < 28; k++) {
      const b0 = k / 28 * TAU, b1 = (k + 1) / 28 * TAU, R = 17;
      for (const [r0, r1, l0, l1] of [[0, 0.35, 1, 0.45], [0.35, 1, 0.45, 0]]) {
        const q = [[r0, b0, l0], [r0, b1, l0], [r1, b1, l1], [r0, b0, l0], [r1, b1, l1], [r1, b0, l1]];
        for (const [r, b, l] of q) { pool.pos.push(c[0] + R * r * Math.sin(b), c[1], c[2] + R * r * Math.cos(b)); pool.col.push(0.2 * l, 0.115 * l, 0.045 * l); }
      }
    }
  }

  // --- Cover -----------------------------------------------------------------------
  for (const o of A.cover) {
    const s0 = o.s0 - A.cs, s1 = o.s1 - A.cs, x0 = o.x0 - A.cx, x1 = o.x1 - A.cx, y0 = o.y0, y1 = o.y1, ms = (s0 + s1) / 2, mx = (x0 + x1) / 2;
    if (o.name === 'plinth') {
      // The fountain: a stone basin, a step round it, light under its lip, and
      // the water lying level with its top.
      block(s0 - 1.2, s1 + 1.2, x0 - 1.2, x1 + 1.2, y0, y0 + 0.7, COPING);
      block(s0 + 0.4, s1 - 0.4, x0 + 0.4, x1 - 0.4, y0, y1 - 0.9, STONE);
      block(s0, s1, x0, x1, y1 - 0.9, y1, COPING);
      lamp(s0 + 0.3, s1 - 0.3, x0 + 0.3, x1 - 0.3, y1 - 1.2, y1 - 0.95, COOL);
      for (const [a0, a1, b0, b1] of [[s0 + 1.4, s1 - 1.4, x0 + 1.4, x0 + 1.6], [s0 + 1.4, s1 - 1.4, x1 - 1.6, x1 - 1.4], [s0 + 1.4, s0 + 1.6, x0 + 1.4, x1 - 1.4], [s1 - 1.6, s1 - 1.4, x0 + 1.4, x1 - 1.4]]) lamp(a0, a1, b0, b1, y1 + 0.01, y1 + 0.05, COOL.map((v) => v * 0.8));
      block(s0 + 1.6, s1 - 1.6, x0 + 1.6, x1 - 1.6, y1, y1 + 0.02, [0.03, 0.05, 0.07]);
    } else if (o.name === 'column') {
      const lip = y0 + 5;
      block(s0, s1, x0, x1, lip, lip + 1.2, COPING); block(s0 + 0.5, s1 - 0.5, x0 + 0.5, x1 - 0.5, lip + 1.2, y1 - 1.4, STONE); block(s0, s1, x0, x1, y1 - 1.4, y1, COPING);
      for (const y of [lip + 2, y1 - 2.2]) lamp(s0 + 0.44, s1 - 0.44, x0 + 0.44, x1 - 0.44, y, y + 0.22, COOL);
      for (const k of [-1, 1]) { lamp(ms + k * 2.53 - 0.04, ms + k * 2.53 + 0.04, mx - 0.12, mx + 0.12, lip + 2.6, y1 - 2.6, COOL); lamp(ms - 0.12, ms + 0.12, mx + k * 2.53 - 0.04, mx + k * 2.53 + 0.04, lip + 2.6, y1 - 2.6, COOL); }
    } else if (o.name === 'tram') {
      // Two cars end to end, whichever way it lies. f: along it, g: across.
      const along = s1 - s0 > x1 - x0, l0 = along ? s0 : x0, l1 = along ? s1 : x1, w0 = along ? x0 : s0, w1 = along ? x1 : s1, mid = (l0 + l1) / 2;
      const car = (f0, f1, g0, g1, a0, a1, col, heap) => (along ? block(f0, f1, g0, g1, y0 + a0, y0 + a1, col, heap) : block(g0, g1, f0, f1, y0 + a0, y0 + a1, col, heap));
      for (const [f0, f1] of [[l0, mid - 0.5], [mid + 0.5, l1]]) {
        car(f0 + 0.8, f1 - 0.8, w0 + 0.7, w1 - 0.7, 0.1, 0.9, DARK);
        car(f0, f1, w0, w1, 0.9, 2.5, LIVERY); car(f0 + 0.15, f1 - 0.15, w0 + 0.12, w1 - 0.12, 2.5, 4.9, DARK);
        car(f0, f1, w0, w1, 4.9, 5.7, CREAM); car(f0 + 1, f1 - 1, w0 + 0.9, w1 - 0.9, 5.7, 6.5, STEEL);
        for (let f = f0 + 1; f < f1 - 2; f += 2.35) {
          if (rnd() < 0.25) continue;
          const k = 0.35 + 0.5 * rnd();
          car(f, f + 1.9, w0 + 0.06, w1 - 0.06, 2.8, 4.6, WARM.map((v) => v * k), glow);
        }
      }
      car(mid - 0.5, mid + 0.5, w0 + 0.5, w1 - 0.5, 1, 5.5, [0.04, 0.04, 0.05]);
      for (const [f, d] of [[l0, -1], [l1, 1]]) for (const g of [w0 + 1, w1 - 1]) car(f + Math.min(0, d * 0.06), f + Math.max(0, d * 0.06), g - 0.35, g + 0.35, 1.5, 1.9, d > 0 ? RED.map((v) => v * 0.6) : SODIUM, glow);
    } else if (o.name === 'shelter') {
      // A kiosk with a roof: posts, dark glass, two panels lit from behind.
      block(s0, s1, x0, x1, y1 - 0.6, y1, STEEL); block(s0, s1, x0, x1, y0, y0 + 0.5, COPING);
      block(s0 + 0.35, s1 - 0.35, x0 + 0.35, x1 - 0.35, y0 + 0.5, y1 - 0.6, [0.035, 0.045, 0.055]);
      for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / 4) block(clamp(s - 0.12, s0, s1 - 0.24), clamp(s - 0.12, s0, s1 - 0.24) + 0.24, x0 + 0.1, x1 - 0.1, y0 + 0.5, y1 - 0.6, STEEL);
      lamp(s0 + 0.1, s1 - 0.1, x0 - 0.03, x1 + 0.03, y1 - 0.42, y1 - 0.2, COOL);
      for (const [a0, a1, col] of [[s0 + 0.7, s0 + 3.1, [0.9, 0.35, 0.6]], [s1 - 3.1, s1 - 0.7, [0.35, 0.8, 1.0]]]) lamp(a0, a1, x0 + 0.28, x1 - 0.28, y0 + 1.1, y1 - 1.4, col);
    } else if (o.name === 'podium') {
      // A corner building's lower floors, with a flat roof to land on.
      const u = LOTS[2].a0 / Math.PI + 0.004, d = 30 / (Math.PI * FRONT), turn = Math.atan2(mx, ms) / TAU + (mx < 0 ? 1 : 0);
      const c = [L(s0, x0, 0), L(s0, x1, 0), L(s1, x1, 0), L(s1, x0, 0)];
      for (let i = 0; i < 4; i++) front(c[i], c[(i + 1) % 4], y0, y1 - 0.8, u, u + d, turn);
      block(s0 - 0.35, s1 + 0.35, x0 - 0.35, x1 + 0.35, y1 - 0.8, y1, COPING);
      lamp(s0 - 0.4, s1 + 0.4, x0 - 0.4, x1 + 0.4, y1 - 0.62, y1 - 0.4, COOL);
      for (const k of [-1, 1]) { lamp(ms + k * 11 - 0.15, ms + k * 11 + 0.15, mx - 11, mx + 11, y1 + 0.01, y1 + 0.05, SODIUM.map((v) => v * 0.35)); lamp(ms - 11, ms + 11, mx + k * 11 - 0.15, mx + k * 11 + 0.15, y1 + 0.01, y1 + 0.05, SODIUM.map((v) => v * 0.35)); }
    } else block(s0, s1, x0, x1, y0, y1, STONE);
  }

  // --- What the wet ground shows: the fronts' lights all the way round, blurred,
  // with the lamps, the tower and the streets where they are.
  const SX = 2048, SY = 256, seen = canvas(SX, SY);
  {
    const u = (a) => ((a + TAU) % TAU) / TAU * SX, v = (y) => SY - y / TALL * SY;
    seen.filter = 'blur(1px)';
    seen.drawImage(fronts.lit, 0, 0, SX / 2, SY); seen.drawImage(fronts.lit, SX / 2, 0, SX / 2, SY);
    seen.filter = 'none';
    const spot = (a, y, w, h, col) => { for (const d of [-SX, 0, SX]) { seen.fillStyle = css(col.map((q) => q / Math.max(1, ...col))); seen.fillRect(u(a) + d - w / (TAU * FRONT) * SX / 2, v(y + h / 2), Math.max(1, w / (TAU * FRONT) * SX), h / TALL * SY); } };
    for (const [a, half] of [[Math.PI, GATE], [SIDE, NARROW], [SIDE + Math.PI, NARROW], [0, 0.2]]) {
      for (const d of [-SX, 0, SX]) { seen.fillStyle = '#07080b'; seen.fillRect(u(a) + d - half / TAU * SX, 0, 2 * half / TAU * SX, SY); }
    }
    for (let i = -5; i <= 5; i++) spot(i * 3.5 / FRONT, 55, 0.9, 80, TOWER.map((q) => q * 0.6));
    for (let i = -4; i <= 4; i++) spot(i * 4.1 / FRONT, 6, 3, 10, [1, 0.78, 0.5]);
    for (const a of [Math.PI, SIDE, SIDE + Math.PI]) for (let k = -0.03; k <= 0.031; k += 0.02) spot(a + k, 10, 1.6, 2, SODIUM);
    for (const lot of LOTS) for (const q of lot.sign || []) spot(q.a, q.y - Y, 2.6, q.h, q.col);
    for (let i = 0; i < 26; i++) spot((i + 0.5) / 26 * TAU, 11.6, 3.4, 2.6, SODIUM);
  }

  // --- Materials --------------------------------------------------------------------
  const stoneTex = texture(paintStone());
  stoneTex.repeat.set(3, 3);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.5, metalness: 0.15 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const ownMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  // Near the camera it fades: a mech at the gate has the fence right behind it.
  ownMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying float vAway;').replace('#include <project_vertex>', '#include <project_vertex>\n vAway = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying float vAway;').replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(9.0, 34.0, vAway);\n#include <opaque_fragment>');
  };
  const poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const wallMat = new THREE.MeshStandardMaterial({ map: texture(fronts.map), emissiveMap: texture(fronts.lit), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.25, roughness: 0.42, metalness: 0.2 });
  const tables = frontTables(fronts.rooms);
  wallMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, tables, { uFine: FINE });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aTurn; varying float vTurn;\n${RAY_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvTurn = aTurn;\n${RAY_VERT}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGrid; varying float vTurn;\n${NOISE}\n${ROOMS}\n${frontRooms(Math.PI * FRONT, TALL)}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ctGlass; vec4 ctRooms = ctFronts(vMapUv, vRay, diffuseColor.rgb, ctGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, ctRooms.rgb, ctRooms.a) * pzBlock(vTurn, uGrid);');
    glazed(sh);
  };
  const groundTex = texture(paving.map), groundNrm = texture(paving.normal, false);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, normalMap: groundNrm, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.42, metalness: 0.05, color: 0x8d929c });
  const seenTex = texture(seen.canvas);
  seenTex.wrapT = THREE.ClampToEdgeWrapping;
  const groundU = { uFine: FINE, uSeen: { value: seenTex }, uFloor: { value: Y }, uWarm: { value: new THREE.Color(0.06, 0.05, 0.075) } };
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, groundU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uSeen; uniform float uGrid, uTime, uFloor, uFine; uniform vec3 uEye, uWarm; varying vec3 vAt;
        ${NOISE}
        ${RINGS}
        vec2 pzLean;                                                          // how far the rain's rings lean the water
        float pzWet;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        pzWet = smoothstep(0.42, 0.6, pzFbm(vAt.xz * 0.055));                 // where the water stands
        diffuseColor.rgb *= 1.0 - 0.45 * pzWet;
        diffuseColor.rgb *= 0.8 + 0.4 * pzFbm(vAt.xz * 0.02 + 5.0);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.62, 0.36, pzWet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, pzWet * 0.9));
        pzLean = ctRings(vAt.xz, uTime, length(fwidth(vAt.xz))) * mix(0.02, 0.07, pzWet);
        normal = normalize(normal + (tbn[0] * pzLean.x + tbn[1] * pzLean.y) * 1.5);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 view = vAt - uEye; float far = length(view); view /= far;
          vec2 lean = pzLean + (vec2(pzNoise(vAt.xz * 1.7), pzNoise(vAt.zx * 1.7 + 9.0)) - 0.5) * mix(0.1, 0.012, pzWet);
          vec3 off = reflect(view, normalize(vec3(lean.x, 1.0, lean.y)));
          // Where that glance lands on the fronts.
          vec2 p = vAt.xz, d = normalize(off.xz);
          float b = dot(p, d), run = -b + sqrt(max(b * b - dot(p, p) + ${(FRONT * FRONT).toFixed(1)}, 0.0));
          vec2 hit = p + d * run;
          float high = off.y / max(length(off.xz), 0.001) * run / ${TALL.toFixed(1)};
          float turn = fract(atan(hit.x, -hit.y) / 6.2831853);
          vec3 got = vec3(0.0);
          float smear = mix(0.085, 0.03, pzWet), lod = mix(3.6, 1.6, pzWet);
          for (int i = -3; i <= 3; i++) { float k = float(i); got += textureLod(uSeen, vec2(turn, clamp(high + k * smear * (0.4 + high), 0.002, 0.995)), lod).rgb * (1.0 - abs(k) * 0.2); }
          got /= 4.6;
          float graze = 1.0 - max(-view.y, 0.0), shine = mix(0.05, 1.0, graze * graze * graze) * mix(0.28, 0.95, pzWet);
          totalEmissiveRadiance += (got * 1.15 * pzBlock(turn, uGrid) + uWarm * (0.25 + 0.75 * uGrid) * (0.4 + 0.6 * pzWet)) * shine;
        }`);
  };

  const mesh = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  for (const g of roads) {
    const at = g.attributes.position, uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) { uv[i * 2] = at.getX(i) / 26; uv[i * 2 + 1] = at.getZ(i) / 26; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh(g, groundMat);
  }
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wall.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(wall.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(wall.uv, 2)); g.setAttribute('aTurn', new THREE.Float32BufferAttribute(wall.turn, 1));
    g.setAttribute('aLong', new THREE.Float32BufferAttribute(wall.along, 3));
    mesh(g, wallMat);
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pool.pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(pool.col, 3));
    mesh(q, poolMat, 1);
  }
  root.add(stone.mesh(stoneMat), glow.mesh(glowMat), cloth.mesh(clothMaterial(shared)), cables.mesh(cableMaterial(shared)));
  const fence = own.mesh(ownMat);
  fence.renderOrder = 2;
  root.add(fence);

  // --- The cloud: two sheets of it over the square, lit from below, with the
  // searchlights' spots going over them.
  const BEAMS = [[-118, 62], [60, -128], [134, 40], [-70, -118]];
  // uOut, uCity: how far out from the middle the city outside is lit again, and
  // whether it is drawn at all (veyra-lit, below).
  const cloudU = { ...shared, uFog: { value: new THREE.Color() }, uSpots: { value: BEAMS.map(() => new THREE.Vector2()) }, uShift: { value: 0 }, uOut: { value: 0 }, uCity: { value: 0 } };
  const cloud = (y, shift, order, floor) => {
    const u = { ...cloudU, uShift: { value: shift }, uFloor: { value: floor } };
    const m = mesh(new THREE.CircleGeometry(900, 64).rotateX(Math.PI / 2).translate(0, y, 0), new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uGrid, uTime, uShift, uFloor, uOut, uCity; uniform vec3 uFog; uniform vec2 uSpots[${BEAMS.length}]; varying vec3 vAt;
        ${NOISE}
        void main() {
          vec2 p = vAt.xz * 0.011 + uShift + vec2(uTime * 0.012, uTime * 0.005);
          float n = pzFbm(p + 0.9 * pzFbm(p * 1.7 - uTime * 0.01));
          float r = length(vAt.xz), lit = 0.25 + 0.75 * uGrid;
          vec3 col = mix(vec3(0.03, 0.035, 0.055), vec3(0.15, 0.115, 0.135), smoothstep(0.25, 0.8, n)) * lit;
          col += vec3(0.06, 0.1, 0.15) * exp(-pow(length(vAt.xz - vec2(0.0, -175.0)) / 70.0, 2.0)) * uGrid * (0.5 + n);          // the tower's own light
          for (int i = 0; i < ${BEAMS.length}; i++) { float d = length(vAt.xz - uSpots[i]); col += vec3(0.5, 0.6, 0.72) * (exp(-d * d / 90.0) + 0.25 * exp(-d * d / 700.0)) * uGrid * (0.4 + n); }
          float a = mix(uFloor, 1.0, smoothstep(0.28, 0.62, n));
          col = mix(col, uFog, smoothstep(170.0, 480.0, r));
          // The streets outside the square, through the cloud from over it: a
          // block at a time as the light gets out to it, blurred by the cloud.
          if (uCity > 0.0) {
            vec2 q = vAt.xz / 64.0, c = floor(q - 0.5), f = fract(q - 0.5);
            f = f * f * (3.0 - 2.0 * f);
            float lit = 0.0;
            for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
              vec2 k = c + vec2(float(i), float(j));
              float h = pzHash(k + 17.0), d = length((k + 0.5) * 64.0);
              lit += smoothstep(uOut, uOut - 50.0, d + h * 90.0) * step(${(FRONT + 10).toFixed(1)}, d) * (0.35 + 0.65 * h) * (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y);
            }
            col += vec3(0.3, 0.19, 0.1) * lit * (0.2 + 0.8 * (1.0 - smoothstep(0.3, 0.8, n))) * smoothstep(890.0, 560.0, r) * uCity;
          }
          gl_FragColor = vec4(col, a);
        }`,
    }), order);
    return m;
  };
  cloud(CLOUD + 12, 3.7, -5, 1); cloud(CLOUD, 0, -4, 0.15);

  // --- Searchlights, from roofs of vans at the foot of the walls up to the cloud.
  const beamGeo = new THREE.CylinderGeometry(4.2, 0.6, 1, 24, 1, true).translate(0, 0.5, 0);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vUp; varying vec3 vN; varying vec3 vV; void main() { vUp = position.y; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
    fragmentShader: 'uniform float uGrid; varying float vUp; varying vec3 vN; varying vec3 vV; void main() { float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(0.1, 0.125, 0.16) * soft * (1.0 - 0.55 * vUp) * uGrid, 1.0); }',
  });
  const beams = BEAMS.map(([x, z]) => { const m = mesh(beamGeo, beamMat, 3); m.position.set(x, Y + 2, z); stone.seed++; return m; });
  const vans = new Mass(41), vanGlow = new Mass(42);
  for (const [x, z] of BEAMS) { vans.box(cornersOf(-z - 2, -z + 2, x - 1.4, x + 1.4, Y, Y + 1.7), DARK); vanGlow.box(cornersOf(-z - 0.7, -z + 0.7, x - 0.7, x + 0.7, Y + 1.7, Y + 2.1), [2.2, 2.4, 2.8]); }
  root.add(vans.mesh(stoneMat), vanGlow.mesh(glowMat));

  const rain = makeRain(shared, Y, rnd), AHEAD = new THREE.Vector3();
  // What it does where it lands: about a place a little ahead of the eye.
  const splashes = makeSplashes((v) => {
    const r = 27 * Math.sqrt(also()), a = also() * TAU;
    v.set(AHEAD.x + r * Math.sin(a), Y + 0.03, AHEAD.z + r * Math.cos(a));
    return Math.hypot(v.x, v.z) < FRONT - 1;
  }, also);
  root.add(splashes);
  root.add(makeSteam(vents, shared, NOISE, 'uniform float uGrid; float steamLit(vec2 on) { return pzBlock(on.x, uGrid); }'));
  root.add(rain);

  // --- What the scene after the fight shows of the city outside, from over the
  // cloud: the great tower going on up out of it, and the towers round about
  // standing up through it, their windows lit again a block at a time out from
  // the square. Hidden from inside by the fronts and the cloud, and not drawn
  // out of the scene at all.
  const beyond = new THREE.Group();
  beyond.visible = false;
  root.add(beyond);
  const outU = { uOut: cloudU.uOut };
  const OUT_LIT = 'uniform float uOut; float ctLit(float s, float side) { return 0.6 * smoothstep(s + side, s + side + 12.0, uOut); }';
  {
    const heap = new Towers(), crowns = new Mass(51), lamps = new Mass(52), at = seeded(3121);
    const GLASSY = [[0.06, 0.07, 0.09], [0.09, 0.09, 0.1], [0.05, 0.06, 0.075], [0.11, 0.1, 0.095]];
    // The great tower, on up from where the square's own stops: set back, and set back again.
    const face = FRONT - 1, half = FRONT * Math.sin(0.2) + 1;
    for (const [k, y0, y1] of [[0.8, TALL - 2, TALL + 70], [0.62, TALL + 70, TALL + 150], [0.4, TALL + 150, TALL + 205]]) {
      heap.block(L, face + 15 - half * k * 0.45, face + 15 + half * k * 0.45, -half * k, half * k, Y + y0, Y + y1, Y, [0.08, 0.09, 0.115], GLASS, 401 + y0, [face, 0], [0.06, 0.065, 0.08]);
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 3.5 * 0.8;
      if (Math.abs(x) < half * 0.8 - 1) lamps.box(cornersOf(face + 15 - half * 0.36 - 0.2, face + 15 - half * 0.36, x - 0.13, x + 0.13, Y + TALL, Y + TALL + 70), TOWER.map((v) => v * (i % 5 ? 0.45 : 1)));
    }
    lamps.box(cornersOf(face + 15 - 1.2, face + 15 + 1.2, -1.2, 1.2, Y + TALL + 205, Y + TALL + 232), TOWER);
    // Round about it, out to where the fog takes them; none in the streets that lead off the square.
    const lanes = [Math.PI, SIDE, SIDE + Math.PI];
    for (let n = 0; n < 150; n++) {
      const a = at() * TAU, r = FRONT + 32 + Math.pow(at(), 0.8) * 690;
      if (lanes.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < (b === Math.PI ? 0.26 : 0.12) + 14 / r)) continue;
      if (Math.abs(a) < 0.35 && r < FRONT + 80) continue;              // the great tower's own block
      const [x, , z] = AP(r, a, 0), w = 9 + at() * 14, d = 9 + at() * 14, h = TALL - 10 + Math.pow(at(), 1.6) * 170, s = -z;
      heap.block(L, s - d, s + d, x - w, x + w, Y, Y + h, Y, GLASSY[n % 4], [GLASS, PUNCHED, BANDS, FLATS][Math.floor(at() * 4)], Math.floor(at() * 900), [r, at() * 70], [0.07, 0.07, 0.08]);
      if (h > TALL + 60) crowns.box(cornersOf(s - d * 0.6, s + d * 0.6, x - w * 0.6, x + w * 0.6, Y + h, Y + h + 4 + at() * 8), [0.07, 0.075, 0.09]);
    }
    const winMat = windowMaterial(outU, OUT_LIT, NOISE);
    const crownMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
    const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const m of [heap.mesh(winMat), crowns.mesh(crownMat), lamps.mesh(lampMat)]) { m.frustumCulled = false; beyond.add(m); }
  }

  // The walker's core's last light, in its well: a lamp that lights the wreck
  // and whatever stands on it.
  const last = new THREE.PointLight(PAL.violet.clone().multiplyScalar(0.42), 0, 90, 1.5);
  scene.add(last);

  // --- The light, while the mech is in here; what it was is put back after.
  const FOG = [new THREE.Color(0.031, 0.037, 0.055), new THREE.Color(0.009, 0.011, 0.018)];
  const was = {
    fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, back: scene.background.clone(), env: scene.environmentIntensity, expo: renderer.toneMappingExposure,
    hemi: lights.hemi.color.clone(), ground: lights.hemi.groundColor.clone(), hemiI: lights.hemi.intensity,
    key: lights.key.color.clone(), keyI: lights.key.intensity, keyAt: lights.key.position.clone(), rim: lights.rim.color.clone(), rimI: lights.rim.intensity, rimAt: lights.rim.position.clone(), fillI: lights.fill.intensity,
  };
  const dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(root.matrix);
  const keyAt = dir(0.35, 0.85, -0.45), rimAt = dir(-0.5, 0.25, 0.8);
  const SODIUM_C = new THREE.Color(...SODIUM);
  let grid = 1, clock = 0, inside = false;
  let coreT = 0, cityT = 0, of = null;   // since the scene's fx asked for the core's last light, and for the city; in which scene

  function enter() {
    root.visible = true;
    lights.hemi.color.setRGB(0.5, 0.56, 0.8); lights.hemi.groundColor.setRGB(0.2, 0.15, 0.12);
    lights.key.color.setRGB(0.72, 0.84, 1); lights.key.position.copy(keyAt);
    lights.rim.color.setRGB(1, 0.72, 0.5); lights.rim.position.copy(rimAt);
  }
  function leave() {
    root.visible = false;
    scene.fog.color.copy(was.fog); scene.fog.near = was.near; scene.fog.far = was.far; scene.background.copy(was.back);
    scene.environmentIntensity = was.env; renderer.toneMappingExposure = was.expo;
    lights.hemi.color.copy(was.hemi); lights.hemi.groundColor.copy(was.ground); lights.hemi.intensity = was.hemiI;
    lights.key.color.copy(was.key); lights.key.intensity = was.keyI; lights.key.position.copy(was.keyAt);
    lights.rim.color.copy(was.rim); lights.rim.intensity = was.rimI; lights.rim.position.copy(was.rimAt); lights.fill.intensity = was.fillI;
    grid = 1;
  }

  // Once a picture. Returns whether the mech is in here. show: the scene that
  // is up, if one is (see the top of the file for what its fx can ask).
  function frame(sim, dt, camera, fx, show = null) {
    const here = sim.mode === 'arena' && sim.player.s > A.entryS - 60, now = here || (approach > 0 && sim.player.s > A.entryS - approach);
    fence.visible = here;                     // it is shut behind the mech, not in front of it
    if (now !== inside) { inside = now; if (now) enter(); else leave(); }
    last.intensity = 0;
    if (!inside) { beyond.visible = false; return false; }
    clock += dt;
    const ask = (show && show.fx) || {};
    if (show !== of) { of = show; coreT = cityT = 0; }
    // The city's power goes with the mech's, block by block, until the walker
    // is down. While its pulse gathers it is drawn down, a few blocks at a time.
    let most = sim.state === 'clear' ? 1 : !sim.player.power ? 0 : sim.pulse && !sim.pulse.out ? 1 - 0.4 * sim.pulse.k : 1;
    if (ask.lamps !== undefined) most = ask.lamps;
    grid = grid < most ? Math.min(most, grid + dt / (ask.rise || 1.1)) : Math.max(most, grid - dt / 0.45);

    // The walker's core's last light: it flares in the well, gutters, and is gone.
    coreT = ask.core ? coreT + dt : 0;
    const w = sim.leaving && sim.leaving.kind === 'walker' ? sim.leaving : null;
    if (coreT > 0 && w && w.core) {
      const k = clamp(coreT / 0.5, 0, 1) * (1 - clamp((coreT - 2.6) / 3.4, 0, 1)), beat = 0.7 + 0.3 * Math.sin(clock * 23) * Math.sin(clock * 9 + 1);
      if (k > 0) {
        CORE.set(w.core.x - A.cx, w.y + CFG.WALKER_HULL[2] + 1.4, -(w.core.s - A.cs)).applyMatrix4(root.matrix);      // over its well
        fx.glow(CORE, 4.5 + 3.5 * k * beat, PAL.violet, 0.42 * k * beat);
        fx.glow(CORE, 1.8, PAL.white, 0.25 * k * beat);
        if (dt > 0 && Math.random() < dt * 30 * k) fx.sparks(CORE, null, 4, PAL.violet, 18, 0.16, 0.8);
        last.position.copy(CORE); last.intensity = 320 * k * beat;
      }
    }

    // The city outside, lit again out from the square, and seen from over the cloud.
    cityT = ask.city ? cityT + dt : 0;
    beyond.visible = cityT > 0;
    cloudU.uCity.value = cityT > 0 ? 1 : 0;
    cloudU.uOut.value = FRONT + Math.pow(cityT, 1.3) * 52;
    const over = clamp((EYE.copy(camera.position).applyMatrix4(inverse).y - CLOUD) / 40, 0, 1);
    rain.visible = over < 0.5;
    tellFine();
    const on = grid * (grid > 0.02 && grid < 0.98 ? 0.75 + 0.25 * Math.sin(clock * 60) : 1);
    shared.uGrid.value = grid; shared.uTime.value = clock % 1000; shared.uStep.value = dt;
    shared.uEye.value.copy(camera.position).applyMatrix4(inverse);
    splashes.visible = shared.uEye.value.y < Y + 40;
    if (splashes.visible) {
      camera.getWorldDirection(AHEAD).transformDirection(inverse).multiplyScalar(20).add(shared.uEye.value);
      splashes.fall(dt, grid);
    }
    glowMat.color.setScalar(0.03 + 0.97 * on); poolMat.color.setScalar(on);
    ownMat.color.setScalar(0.8 + 0.2 * Math.sin(clock * 3));
    for (const q of posts) if (on > 0.05) fx.glow(q, 5.5, SODIUM_C, 0.16 * on);

    scene.fog.color.copy(FOG[1]).lerp(FOG[0], grid); scene.fog.near = lerp(60, 200, over); scene.fog.far = lerp(560, 1500, over);
    scene.background.copy(scene.fog.color); cloudU.uFog.value.copy(scene.fog.color);
    scene.environmentIntensity = lerp(0.3, 0.62, grid);
    renderer.toneMappingExposure = 1.2;
    lights.hemi.intensity = lerp(0.95, 1.25, grid); lights.key.intensity = lerp(0.95, 1.15, grid); lights.rim.intensity = lerp(0.25, 1.3, grid); lights.fill.intensity = lerp(0.25, 0.35, grid);
    groundMat.envMapIntensity = lerp(0.25, 0.6, grid);

    beams.forEach((m, i) => {
      const a = clock * (0.16 + 0.03 * i) + i * 2.1, reach = CLOUD - Y - 2;
      const x = Math.sin(a) * 46 - BEAMS[i][0] * 0.35, z = Math.cos(a * 0.83 + i) * 46 - BEAMS[i][1] * 0.35;
      m.scale.set(1, Math.hypot(x, z, reach), 1);
      m.quaternion.setFromUnitVectors(UP, AIM.set(x, reach, z).normalize());
      cloudU.uSpots.value[i].set(BEAMS[i][0] + x, BEAMS[i][1] + z);
    });
    return here;
  }
  const UP = new THREE.Vector3(0, 1, 0), AIM = new THREE.Vector3(), CORE = new THREE.Vector3(), EYE = new THREE.Vector3();

  return { frame };
}
