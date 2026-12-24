// leaves.js — the pictures the forest of stage 2 is made from, painted here in
// code, and the lines of shader that read them: how a leaf is lit, and the wind.
// forest.js puts them on crowns and plants, coast.js on the land.
//
// A picture is not of colours. Each point of it says how light the leaf there
// is (r), which way it is tilted out of the picture (g, b), and whether there
// is a leaf there at all (a), so one reading gives a leaf its shade and its
// facing both. The colour is the tree's own, laid over it.
//
//   sprigs   four cut-outs in a square: two boughs of leaves seen from above, a
//            fern and a broad-leaved plant, which grow from the lower edge
//   thicket  leaves heaped on each other, which tiles: what is seen in between
//   canopy   a hundred and sixty metres of forest from above, crown by crown,
//            which tiles: what far land is covered with (a: a number for each crown)

import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const tilted = (light, x, y) => `rgb(${Math.round(255 * clamp(light, 0, 1))},${Math.round(127.5 + 127.5 * clamp(x, -1, 1))},${Math.round(127.5 + 127.5 * clamp(y, -1, 1))})`;

// One leaf, from its stalk at (x, y) out along `a`: two halves folded up from
// the rib, each turned its own way, and the rib itself.
function leaf(g, x, y, a, len, wid, light, tx, ty, veins = 0) {
  const c = Math.cos(a), s = Math.sin(a), fold = 0.42;
  const at = (u, v) => [x + c * u - s * v, y + s * u + c * v];
  for (const k of [-1, 1]) {
    g.fillStyle = tilted(light * (k > 0 ? 1 : 0.86), tx + k * s * fold, ty - k * c * fold);
    g.beginPath(); g.moveTo(x, y);
    const p = at(len * 0.18, k * wid * 0.62), q = at(len * 0.62, k * wid * 0.6), e = at(len, 0);
    g.bezierCurveTo(p[0], p[1], q[0], q[1], e[0], e[1]);
    g.closePath(); g.fill();
  }
  const e = at(len * 0.94, 0);
  g.lineCap = 'round';
  for (let i = 1; i <= veins; i++) {
    const u = len * (0.1 + 0.74 * i / (veins + 1)), out = wid * 0.4 * Math.sin(Math.PI * Math.pow(i / (veins + 1), 0.8)), r = at(u, 0);
    for (const k of [-1, 1]) { const f = at(u + out * 0.8, k * out); g.strokeStyle = tilted(light * 0.76, tx, ty); g.lineWidth = Math.max(1, len * 0.007); g.beginPath(); g.moveTo(r[0], r[1]); g.lineTo(f[0], f[1]); g.stroke(); }
  }
  g.strokeStyle = tilted(Math.min(1, light * 1.22), tx, ty); g.lineWidth = Math.max(1, wid * 0.05);
  g.beginPath(); g.moveTo(x, y); g.lineTo(e[0], e[1]); g.stroke();
}

// A canvas made into a texture just as its numbers are, not as colours. Where
// there is no leaf the picture still holds a middling one, so that no dark
// line is mixed in round the edges.
function packed(renderer, canvas, each = null) {
  const N = canvas.width, img = canvas.getContext('2d').getImageData(0, 0, N, N).data, out = new Uint8Array(N * N * 4);
  let sum = 0, n = 0;
  for (let i = 0; i < img.length; i += 4) if (img[i + 3] > 200) { sum += img[i]; n++; }
  const mean = n ? sum / n : 128;
  for (let i = 0; i < img.length; i += 4) {
    const a = img[i + 3];
    out[i] = a > 8 ? img[i] : mean; out[i + 1] = a > 8 ? img[i + 1] : 128; out[i + 2] = a > 8 ? img[i + 2] : 128; out[i + 3] = a;
    if (each) each(out, i, (i / 4) % N, Math.floor(i / 4 / N));
  }
  return texture(renderer, out, N);
}
function texture(renderer, data, N) {
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}
const canvas = (N) => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d', { willReadFrequently: true })]; };

function sprigs(renderer) {
  const N = 1024, H = N / 2, [c, g] = canvas(N), rnd = dice(5150);
  const cell = (cx, cy, draw) => { g.save(); g.beginPath(); g.rect(cx * H + 2, cy * H + 2, H - 4, H - 4); g.clip(); g.translate(cx * H + H / 2, cy * H + H / 2); draw(); g.restore(); };
  // Boughs: leaves set about the middle, pointing out of it, those underneath
  // dark and the last laid on light.
  const bough = (count, long, slim, spread) => () => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd() * 0.5; g.strokeStyle = tilted(0.22, 0, 0); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 165, Math.sin(a) * 165); g.stroke(); }
    for (let i = 0; i < count; i++) {
      const d = i / count, a = rnd() * TAU, r = 172 * Math.pow(rnd(), 0.62) * (1 - 0.3 * d), len = long * (0.75 + 0.5 * rnd());
      const out = a + (rnd() - 0.5) * spread;
      leaf(g, Math.cos(a) * r, Math.sin(a) * r, out, Math.min(len, 246 - r), len * slim * (0.85 + 0.3 * rnd()), (0.3 + 0.62 * Math.pow(d, 0.8)) * (0.78 + 0.3 * rnd()), (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.1);
    }
  };
  cell(0, 0, bough(74, 88, 0.62, 1.9));
  cell(1, 0, bough(96, 104, 0.32, 1.3));
  // A fern: fronds that fan out from the lower edge and arch over, each with
  // its leaflets either side.
  cell(0, 1, () => {
    for (let f = 0; f < 11; f++) {
      const k = (f * 7) % 11, lean = (k / 10 * 2 - 1), light = 0.45 + 0.5 * f / 11, L = 440 - 90 * Math.abs(lean) + rnd() * 30;
      let x = lean * 14, y = 250, a = -Math.PI / 2 + lean * 0.75;
      const step = 9, n = Math.floor(L / step);
      for (let i = 0; i < n; i++) {
        const u = i / n, nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
        g.strokeStyle = tilted(light * 0.7, 0, 0); g.lineWidth = 4 * (1 - u) + 1; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        const reach = 58 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.7);
        if (u > 0.08) for (const s of [-1, 1]) leaf(g, x, y, a + s * 1.12, reach, 15, light * (0.8 + 0.35 * rnd()), s * 0.5 * Math.sin(a) * -1, s * 0.5 * Math.cos(a), 0);
        x = nx; y = ny; a += lean * 0.75 / n + (lean >= 0 ? 1 : -1) * 0.5 * u / n;
      }
    }
  });
  // Broad leaves on stalks.
  cell(1, 1, () => {
    for (let f = 0; f < 9; f++) {
      const k = (f * 5) % 9, lean = k / 8 * 2 - 1, a = -Math.PI / 2 + lean * 1.02 + (rnd() - 0.5) * 0.12, stalk = 90 + 110 * rnd() * (1 - 0.4 * Math.abs(lean)), light = 0.42 + 0.5 * f / 9;
      const x = Math.cos(a) * stalk, y = 250 + Math.sin(a) * stalk;
      g.strokeStyle = tilted(light * 0.6, 0, 0); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 252); g.lineTo(x, y); g.stroke();
      const len = Math.min(230, (x > 0 ? 250 - x : 250 + x) / Math.max(0.05, Math.abs(Math.cos(a))), (y + 250) / Math.max(0.05, -Math.sin(a)));
      leaf(g, x, y, a + (rnd() - 0.5) * 0.2, len, len * 0.62, light, (rnd() - 0.5) * 0.7, 0.35 + 0.3 * rnd(), 8);
    }
  });
  return packed(renderer, c);
}

function thicket(renderer) {
  const N = 512, [c, g] = canvas(N), rnd = dice(4242), COUNT = 2300;
  g.fillStyle = tilted(0.1, 0, 0); g.fillRect(0, 0, N, N);
  for (let i = 0; i < COUNT; i++) {
    const d = i / COUNT, x = rnd() * N, y = rnd() * N, a = rnd() * TAU, len = 24 + rnd() * 20, wid = len * (0.4 + 0.25 * rnd());
    const light = (0.16 + 0.76 * Math.pow(d, 0.8)) * (0.7 + 0.4 * rnd()), tx = (rnd() - 0.5) * 1.2, ty = (rnd() - 0.5) * 1.2;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      if (x + ox < -50 || x + ox > N + 50 || y + oy < -50 || y + oy > N + 50) continue;
      leaf(g, x + ox, y + oy, a, len, wid, light, tx, ty);
    }
  }
  // The hollows between one bough's leaves and the next: darker by patches.
  const spots = Array.from({ length: 34 }, () => [rnd() * N, rnd() * N, 30 + rnd() * 50]);
  const near = (d) => Math.abs(d) > N / 2 ? N - Math.abs(d) : Math.abs(d);
  return packed(renderer, c, (out, i, x, y) => {
    let k = 1;
    for (const [sx, sy, r] of spots) { const dx = near(x - sx), dy = near(y - sy), d2 = (dx * dx + dy * dy) / (r * r); if (d2 < 1) k *= 1 - 0.5 * (1 - d2) * (1 - d2); }
    out[i] *= k;
  });
}

function canopy(renderer) {
  const N = 512, out = new Uint8Array(N * N * 4), high = new Float32Array(N * N).fill(-1), rnd = dice(808), M = N / 160;
  const lumps = (x, y, p) => 0.5 * Math.sin(x * 0.9 + p) * Math.sin(y * 0.8 + 2 * p) + 0.5 * Math.sin(x * 1.7 - p) * Math.cos(y * 1.9 + p);
  for (let i = 0; i < N * N; i++) { out[i * 4] = 20; out[i * 4 + 1] = out[i * 4 + 2] = 128; out[i * 4 + 3] = 90; }
  for (let k = 0; k < 330; k++) {
    const cx = rnd() * N, cy = rnd() * N, r = (4.2 + 5.2 * rnd() * rnd() + 1.5 * rnd()) * M, up = rnd() * 0.45, own = rnd(), bright = 0.72 + 0.4 * rnd(), p = rnd() * TAU;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r, bump = 0.16 * lumps(dx * 5, dy * 5, p), d2 = dx * dx + dy * dy;
      if (d2 + bump > 1) continue;
      const h = Math.sqrt(1 - Math.max(0, d2 + bump * 0.4)) + up + bump, i = (((y % N) + N) % N) * N + ((x % N) + N) % N;
      if (h <= high[i]) continue;
      high[i] = h;
      // Which way the dome faces there, with its boughs in it.
      const e = 0.12, gx = lumps(dx * 5 + e, dy * 5, p) - lumps(dx * 5, dy * 5, p), gy = lumps(dx * 5, dy * 5 + e, p) - lumps(dx * 5, dy * 5, p);
      const o = i * 4, speck = 0.82 + 0.36 * rnd();
      out[o] = 255 * clamp((0.2 + 0.62 * smooth((h - up) * 1.1) + 0.9 * bump) * bright * speck, 0, 1);
      out[o + 1] = 127.5 + 127.5 * clamp(dx * 0.85 - gx * 2.2 + (rnd() - 0.5) * 0.3, -1, 1); out[o + 2] = 127.5 + 127.5 * clamp(dy * 0.85 - gy * 2.2 + (rnd() - 0.5) * 0.3, -1, 1);
      out[o + 3] = 255 * own;
    }
  }
  return texture(renderer, out, N);
}

export const leafPictures = (renderer) => ({ sprigs: sprigs(renderer), thicket: thicket(renderer), canopy: canopy(renderer) });

// The wind: gusts that run over the forest, and each leaf's own flutter in
// them. How far, in sizes of what is moved, at a point of the world and a time.
export const WIND_GLSL = `
  uniform float uNow, uWas;
  vec3 windAt(vec3 p, float own, float t) {
    float g = 0.5 + 0.5 * sin(dot(p.xz, vec2(0.043, 0.031)) - t * 1.35 + 1.7 * sin(dot(p.xz, vec2(-0.011, 0.017)) + t * 0.31));
    g *= g;
    float f = sin(t * (3.1 + 2.3 * own) + own * 41.0);
    return vec3(0.30, -0.12, 0.19) * (g + 0.35 * f * (0.25 + g));
  }`;

// The leaves in a tiling picture laid on from the sides, by which way the ground
// of it faces: p and w (from facing()) in one space; near and far, how many times
// it repeats in a metre close by and far off, and `how` far off it is. rgb: which
// way they tilt it, in the same space; a: how light. Nearly every point is seen
// from one side and at one size, and only what is seen is read: hence the slopes
// (px, py), which a reading that may be left out has to be given.
export const HEAPED_GLSL = `
  uniform sampler2D uThicket;
  vec3 facing(vec3 n) { vec3 w = pow(abs(n), vec3(8.0)); w = max(w / (w.x + w.y + w.z) - 0.06, 0.0); return w / (w.x + w.y + w.z); }
  vec4 heap(vec3 p, vec3 px, vec3 py, vec3 w) {
    vec4 all = vec4(0.0);
    if (w.x > 0.0) { vec4 a = textureGrad(uThicket, p.zy, px.zy, py.zy); all += w.x * vec4(0.0, a.b * 2.0 - 1.0, a.g * 2.0 - 1.0, a.r); }
    if (w.y > 0.0) { vec4 a = textureGrad(uThicket, p.xz + 0.37, px.xz, py.xz); all += w.y * vec4(a.g * 2.0 - 1.0, 0.0, a.b * 2.0 - 1.0, a.r); }
    if (w.z > 0.0) { vec4 a = textureGrad(uThicket, p.xy + 0.71, px.xy, py.xy); all += w.z * vec4(a.g * 2.0 - 1.0, a.b * 2.0 - 1.0, 0.0, a.r); }
    return all;
  }
  vec4 heaped(vec3 p, vec3 px, vec3 py, vec3 w, float near, float far, float how) {
    vec4 all = vec4(0.0);
    if (how < 1.0) all += (1.0 - how) * heap(p * near, px * near, py * near, w);
    if (how > 0.0) all += how * heap(p * far, px * far, py * far, w);
    return all;
  }`;
