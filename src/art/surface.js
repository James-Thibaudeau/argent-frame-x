// surface.js — the fine surface of the mech's armour: panel seams, hatches,
// rivets, vent slits, chipped edges and scuffs. The models carry no texture
// coordinates, so the pattern is laid on from three sides in each part's own
// space (it stays put as the part moves) and blended by which way the surface
// faces. Two tiling textures are drawn once, in code:
//
//   relief   rgb: the surface normal from the height of seams and plates
//   detail   r: how light the paint is here (0.5 = as painted)
//            g: how rough (0.5 = as set on the material)
//            b: how much paint is worn through to bare metal
//
// There are two patterns. `plates` cuts the whole surface into panels, for
// hulls that are plain in themselves. `fine` is for the mechs' frames, whose
// panels are modelled: broken seams, slots, studs and stencils, far apart.
//
// dress(material, options) adds the pattern to one of three.js's standard
// materials.
//
// What a place is made of has patterns of its own, made of noise and not of
// lines (`natural`): stone (cast concrete: pits, hairlines, stains), rock
// (broken faces and cracks), metal (rolled, streaked and dented), sand (grain)
// and leaf. finish(material) lays the right one on any standard material that
// has no fine surface yet, measured in metres whatever the size of the model:
// gbuffer.js asks it of every one as it is first drawn, so nothing is left bare.
// A material says otherwise in userData.finish: options for dress(), or false.
// These are not laid tile after tile but in patches (surfTap), or their rows show.

import * as THREE from 'three';

const SIZE = 1024;

// A small seeded generator: the pattern is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Smooth noise that repeats every `period` cells.
function tilingNoise(seed) {
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  return (x, y, period, down = period) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const w = (i, j) => hash(((x0 + i) % period + period) % period, ((y0 + j) % down + down) % down);
    return (w(0, 0) * (1 - sx) + w(1, 0) * sx) * (1 - sy) + (w(0, 1) * (1 - sx) + w(1, 1) * sx) * sy;
  };
}

function blur(src, passes) {
  let a = src, b = new Float32Array(src.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < SIZE; y++) {
      const up = ((y + SIZE - 1) % SIZE) * SIZE, row = y * SIZE, dn = ((y + 1) % SIZE) * SIZE;
      for (let x = 0; x < SIZE; x++) {
        const l = (x + SIZE - 1) % SIZE, r = (x + 1) % SIZE;
        b[row + x] = (a[row + x] * 4 + a[row + l] * 2 + a[row + r] * 2 + a[up + x] * 2 + a[dn + x] * 2 + a[up + l] + a[up + r] + a[dn + l] + a[dn + r]) / 16;
      }
    }
    [a, b] = [b, a === src ? new Float32Array(src.length) : a];
  }
  return a;
}

// The patterns made of noise. Each point says how high it is, how light, how
// rough and how worn, from tiling noise at some number of cells to the tile.
const NATURAL = {
  stone: { deep: 3.2, at(n, u, v) {
    const broad = n(u, v, 6) * 0.6 + n(u, v, 14) * 0.4, fine = n(u, v, 90), grit = n(u, v, 220);
    const pit = Math.max(0, 0.27 - n(u, v, 58)) * 3.2 * (n(u, v, 9) > 0.46 ? 1 : 0.15);
    const line = Math.max(0, 1 - Math.abs(n(u, v, 5) - 0.5) * 62) * (n(u, v, 11) > 0.52 ? 1 : 0);
    return [0.5 + (fine - 0.5) * 0.1 + (grit - 0.5) * 0.1 - pit * 0.55 - line * 0.22, 0.5 + (broad - 0.5) * 0.44 + (fine - 0.5) * 0.1 - pit * 0.4 - line * 0.22, 0.52 + (0.5 - broad) * 0.7 + pit * 0.3, 0];
  } },
  rock: { deep: 7, at(n, u, v) {
    const ridge = (p) => 1 - Math.abs(n(u, v, p) * 2 - 1), a = ridge(4), b = ridge(9), c = ridge(21), d = n(u, v, 60), e = n(u, v, 170);
    const crack = Math.max(0, a - 0.9) * 7 + Math.max(0, b - 0.92) * 6;
    const h = 0.5 + (n(u, v, 7) - 0.5) * 0.7 + (c - 0.5) * 0.18 + (d - 0.5) * 0.16 + (e - 0.5) * 0.09 - Math.min(1, crack) * 0.4;
    return [h, 0.5 + (h - 0.5) * 0.7 + (e - 0.5) * 0.12, 0.55 + (0.5 - h) * 0.3, 0];
  } },
  // Rock laid down in beds: ledges along it, bent a little, and worn.
  strata: { deep: 5, at(n, u, v) {
    const bend = (n(u, v, 3) - 0.5) * 0.09 + (n(u, v, 8) - 0.5) * 0.022, w = v + bend + 1;
    const bed = n(u, w, 1, 9) * 0.5 + n(u, w, 2, 26) * 0.32 + n(u, w, 4, 70) * 0.18, grit = n(u, v, 150), fall = n(u, v, 40, 6), wash = n(u, v, 6);
    const h = 0.5 + (bed - 0.5) * 1.0 + (grit - 0.5) * 0.08 + (fall - 0.5) * 0.14 + (wash - 0.5) * 0.2;
    return [h, 0.5 + (bed - 0.5) * 0.9 + (grit - 0.5) * 0.12 + (wash - 0.5) * 0.2, 0.55 + (0.5 - h) * 0.3, 0];
  } },
  metal: { deep: 2.2, at(n, u, v) {
    const roll = n(u, v, 24, 200) * 0.6 + n(u, v, 4, 80) * 0.4, dent = n(u, v, 7), spot = n(u, v, 34), grit = n(u, v, 190);
    const rub = Math.max(0, n(u, v, 12) * 0.6 + spot * 0.5 - 0.74) * 2.4;
    return [0.5 + (dent - 0.5) * 0.5 + (roll - 0.5) * 0.05 + (grit - 0.5) * 0.04, 0.5 + (dent - 0.5) * 0.2 + (roll - 0.5) * 0.14 - Math.max(0, spot - 0.7) * 0.5, 0.5 + (roll - 0.5) * 0.4 + (n(u, v, 5) - 0.5) * 0.8 - rub * 0.3, Math.min(1, rub)];
  } },
  sand: { deep: 1.8, at(n, u, v) {
    const g = n(u, v, 128), e = n(u, v, 250), soft = n(u, v, 9);
    return [0.5 + (g - 0.5) * 0.24 + (e - 0.5) * 0.3 + (soft - 0.5) * 0.5, 0.5 + (e - 0.5) * 0.24 + (soft - 0.5) * 0.12, 0.5, 0];
  } },
  leaf: { deep: 5, at(n, u, v) {
    const a = n(u, v, 24), b = n(u, v, 56), c = n(u, v, 130), h = a * 0.5 + b * 0.35 + c * 0.15;
    return [h, 0.5 + (h - 0.5) * 0.7, 0.5 + (0.5 - h) * 0.6, 0];
  } },
};
function natural(kind) {
  const N = 512, { deep, at } = NATURAL[kind], smooth = tilingNoise(4099 + kind.length * 577);
  const n = (u, v, p, q = p) => smooth(u * p, v * q, p, q);      // p cells across the tile, q down it
  const height = new Float32Array(N * N), relief = new Uint8ClampedArray(N * N * 4), detail = new Uint8ClampedArray(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const [h, light, rough, wear] = at(n, x / N, y / N);
    height[i] = h; detail[i * 4] = light * 255; detail[i * 4 + 1] = rough * 255; detail[i * 4 + 2] = wear * 255; detail[i * 4 + 3] = 255;
  }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const nx = (height[y * N + (x + N - 1) % N] - height[y * N + (x + 1) % N]) * deep, ny = (height[((y + 1) % N) * N + x] - height[((y + N - 1) % N) * N + x]) * deep, l = Math.hypot(nx, ny, 1);
    relief[i * 4] = (nx / l * 0.5 + 0.5) * 255; relief[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; relief[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; relief[i * 4 + 3] = 255;
  }
  return { relief: pixelsToTexture(relief, N), detail: pixelsToTexture(detail, N) };
}
function pixelsToTexture(pixels, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const made = {}, DRESSED = new WeakSet();
function textures(kind) {
  if (made[kind]) return made[kind];
  if (NATURAL[kind]) return (made[kind] = natural(kind));
  const rnd = seeded(20391), noise = tilingNoise(77123);
  const canvas = (fill) => { const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = fill; g.fillRect(0, 0, SIZE, SIZE); return g; };
  const height = canvas('#808080');    // lighter is higher
  const tint = canvas('#808080');      // per-plate lightness
  const scuff = canvas('#000000');     // scratches
  // Everything is drawn nine times over so that it wraps at the edges.
  const wrapped = (g, draw) => { for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) { g.save(); g.translate(dx, dy); draw(g); g.restore(); } };
  const groove = (path, width = 4) => wrapped(height, (g) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = width + 4; g.beginPath(); path(g); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.92)'; g.lineWidth = width; g.beginPath(); path(g); g.stroke();
  });
  const stud = (x, y, r = 3.2) => wrapped(height, (g) => { g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5; g.stroke(); });

  if (kind === 'fine') fineMarks(); else {
  // Cut the tile into plates, a few levels deep.
  const plates = [];
  (function cut(x, y, w, h, depth) {
    const wide = w >= h, long = wide ? w : h;
    if (depth > 0 && long > 190 && (long > 400 || rnd() < 0.7)) {
      const k = 0.34 + rnd() * 0.32;
      if (wide) { cut(x, y, w * k, h, depth - 1); cut(x + w * k, y, w * (1 - k), h, depth - 1); }
      else { cut(x, y, w, h * k, depth - 1); cut(x, y + h * k, w, h * (1 - k), depth - 1); }
    } else plates.push({ x, y, w, h });
  })(0, 0, SIZE, SIZE, 5);

  for (const p of plates) {
    // each plate sits a touch higher or lower, and is painted a touch lighter or darker
    const lift = Math.round(128 + (rnd() - 0.5) * 26), shade = Math.round(128 + (rnd() - 0.5) * 30);
    wrapped(height, (g) => { g.fillStyle = `rgb(${lift},${lift},${lift})`; g.fillRect(p.x, p.y, p.w, p.h); });
    wrapped(tint, (g) => { g.fillStyle = `rgb(${shade},${shade},${shade})`; g.fillRect(p.x, p.y, p.w, p.h); });
  }
  for (const p of plates) {
    const { x, y, w, h } = p, small = Math.min(w, h);
    groove((g) => g.rect(x, y, w, h));
    const pick = rnd();
    if (pick < 0.3 && small > 90) {
      // a seam cutting a corner off, so the lines are not all square
      const a = small * (0.3 + rnd() * 0.3), corner = Math.floor(rnd() * 4);
      const cx = corner % 2 ? x + w : x, cy = corner > 1 ? y + h : y, sx = corner % 2 ? -1 : 1, sy = corner > 1 ? -1 : 1;
      groove((g) => { g.moveTo(cx + sx * a, cy); g.lineTo(cx, cy + sy * a); }, 3.4);
      stud(cx + sx * a * 0.32, cy + sy * a * 0.32, 2.8);
    } else if (pick < 0.48 && small > 120) {
      // an access hatch with a stud in each corner
      const ix = w * 0.22, iy = h * 0.22, r = 12;
      groove((g) => g.roundRect(x + ix, y + iy, w - 2 * ix, h - 2 * iy, r), 3);
      for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) stud(x + ix + 13 + fx * (w - 2 * ix - 26), y + iy + 13 + fy * (h - 2 * iy - 26), 2.6);
    } else if (pick < 0.62 && small > 80) {
      // vent slits
      const n = 3 + Math.floor(rnd() * 3), along = w > h, len = (along ? h : w) * 0.5, gap = 13;
      const ox = x + w / 2 - (along ? (n - 1) * gap / 2 : len / 2), oy = y + h / 2 - (along ? len / 2 : (n - 1) * gap / 2);
      for (let i = 0; i < n; i++) groove((g) => { if (along) { g.moveTo(ox + i * gap, oy); g.lineTo(ox + i * gap, oy + len); } else { g.moveTo(ox, oy + i * gap); g.lineTo(ox + len, oy + i * gap); } }, 4.5);
    } else if (pick < 0.8) {
      // studs along one edge
      const n = Math.max(2, Math.floor(w / 46));
      for (let i = 0; i < n; i++) stud(x + 16 + i * (w - 32) / Math.max(1, n - 1), y + 14);
    }
  }
  }
  // The frames' marks: seams that run a way, turn and stop; slots; bolts; a
  // few hatches with their corners cut; rows of small stencilled print.
  function fineMarks() {
    const pick = (a, b) => a + (b - a) * rnd(), around = (n, draw) => { for (let i = 0; i < n; i++) draw(rnd() * SIZE, rnd() * SIZE); };
    around(7, (x, y) => { const w = pick(200, 420), h = pick(160, 380), shade = Math.round(pick(116, 140)); wrapped(tint, (g) => { g.fillStyle = `rgb(${shade},${shade},${shade})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.8, y + h); g.lineTo(x - w * 0.15, y + h); g.fill(); }); });
    around(9, (x, y) => {
      const a = pick(90, 220), b = pick(30, 70), c = pick(70, 190), up = rnd() < 0.5 ? -1 : 1, tall = rnd() < 0.5;
      groove((g) => { g.moveTo(x, y); if (tall) { g.lineTo(x, y + a); g.lineTo(x + up * b, y + a + b); g.lineTo(x + up * b, y + a + b + c); } else { g.lineTo(x + a, y); g.lineTo(x + a + b, y + up * b); g.lineTo(x + a + b + c, y + up * b); } }, 2.4);
      if (rnd() < 0.6) stud(x + (tall ? 12 : 0), y + (tall ? 0 : 12), 2.6);
    });
    around(12, (x, y) => { const tall = rnd() < 0.5, l = pick(20, 34); groove((g) => { g.moveTo(x, y); g.lineTo(x + (tall ? 0 : l), y + (tall ? l : 0)); }, 6.5); });
    around(5, (x, y) => { const w = pick(70, 110), h = pick(44, 70), k = 12; groove((g) => { g.moveTo(x + k, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - k); g.lineTo(x + w - k, y + h); g.lineTo(x, y + h); g.lineTo(x, y + k); g.closePath(); }, 2.2); stud(x + w - 9, y + 9, 2.2); stud(x + 9, y + h - 9, 2.2); });
    around(20, (x, y) => stud(x, y, 2.6));
    around(7, (x, y) => wrapped(tint, (g) => {
      const r2 = seeded(Math.round(x * 131 + y));
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (let row = 0; row < 2; row++) for (let at = 0; at < (row ? 46 : 78);) { const w = 2 + r2() * 6; g.fillRect(x + at, y + row * 13, w, row ? 5 : 9); at += w + 2 + r2() * 3; }
    }));
  }
  // Scuffs: thin scratches, mostly running one way.
  wrapped(scuff, (g) => {
    const r2 = seeded(5150);
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const x = r2() * SIZE, y = r2() * SIZE, len = 12 + r2() * 70, a = (r2() - 0.5) * 0.7 + (r2() < 0.25 ? 1.3 : 0);
      g.strokeStyle = `rgba(255,255,255,${0.2 + r2() * 0.55})`; g.lineWidth = 0.7 + r2() * 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
  });

  const read = (g) => { const d = g.getImageData(0, 0, SIZE, SIZE).data, out = new Float32Array(SIZE * SIZE); for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255; return out; };
  const h = blur(read(height), 1), tintMap = read(tint), scuffMap = read(scuff);
  // How deep in a seam each point is, and how near to one.
  const seam = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < seam.length; i++) seam[i] = Math.min(1, Math.max(0, (0.42 - h[i]) * 5));
  const near = blur(seam, 5);

  const relief = new Uint8ClampedArray(SIZE * SIZE * 4), detail = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    const up = ((y + SIZE - 1) % SIZE) * SIZE, dn = ((y + 1) % SIZE) * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, l = y * SIZE + (x + SIZE - 1) % SIZE, r = y * SIZE + (x + 1) % SIZE;
      // the picture is stored upside down relative to v, hence the order of rows
      let nx = (h[l] - h[r]) * 5.5, ny = (h[dn + x] - h[up + x]) * 5.5;
      const len = Math.hypot(nx, ny, 1);
      relief[i * 4] = (nx / len * 0.5 + 0.5) * 255; relief[i * 4 + 1] = (ny / len * 0.5 + 0.5) * 255; relief[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255; relief[i * 4 + 3] = 255;

      const blotch = noise(x / 128, y / 128, 8) * 0.6 + noise(x / 32, y / 32, 32) * 0.4;      // 0..1, large and soft
      const grain = noise(x / 5, y / 5, 204.8 | 0) - 0.5;                                     // fine
      // paint chips where a seam is near and the blotch is high; scratches anywhere
      const chipped = Math.min(1, Math.max(0, (near[i] * 2.6 - seam[i] * 3) * (noise(x / 9, y / 9, 113) * 1.9 - 0.75)));
      const wear = Math.min(1, chipped * 0.9 + scuffMap[i] * 0.55);
      const light = 0.5 + (tintMap[i] - 0.5) * 0.5 + (blotch - 0.5) * 0.12 + grain * 0.03 - seam[i] * 0.3 - near[i] * 0.04;
      const rough = 0.5 + (tintMap[i] - 0.5) * -0.5 + (blotch - 0.5) * 0.3 + grain * 0.12 + seam[i] * 0.3 - wear * 0.25;
      detail[i * 4] = light * 255; detail[i * 4 + 1] = rough * 255; detail[i * 4 + 2] = wear * 255; detail[i * 4 + 3] = 255;
    }
  }
  made[kind] = { relief: pixelsToTexture(relief, SIZE), detail: pixelsToTexture(detail, SIZE) };
  return made[kind];
}

// Adds the pattern to a standard or physical material.
//   kind   which pattern: 'plates' or 'fine', or one of NATURAL
//   scale  tiles per unit of the model      bump   how deep the seams look
//   tint   how much the paint varies        rough  how much the roughness varies
//   wear   how much bare metal shows        bare   the colour of that metal
//   metres the scale is per metre of the world, however the model is stretched
//   map    laid on as the material's own map is, and sliding with it, for flat
//          ground that goes by: scale is then tiles to one repeat of the map
export function dress(material, { kind = 'plates', scale = 0.7, bump = 1, tint = 1, rough = 0.5, wear = 0.8, bare = 0x9a9ea6, metres = false, map = false } = {}) {
  const t = textures(kind);
  const uniforms = {
    uRelief: { value: t.relief }, uDetail: { value: t.detail }, uSurfScale: { value: scale },
    uSurf: { value: new THREE.Vector4(bump, tint, rough, wear) }, uBare: { value: new THREE.Color(bare) },
  };
  // What the material's shader already has done to it stays.
  const was = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
  const key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : null;
  const byMap = map && !!material.map, vary = !!NATURAL[kind];
  material.onBeforeCompile = (shader, renderer) => {
    if (was) was.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfPos;\nvarying vec3 vSurfNormal;')
      .replace('#include <begin_vertex>', metres ? `#include <begin_vertex>
        {
          mat4 surfM = modelMatrix;
          #ifdef USE_INSTANCING
            surfM = surfM * instanceMatrix;
          #endif
          vec3 surfK = vec3(length(surfM[0].xyz), length(surfM[1].xyz), length(surfM[2].xyz));
          vSurfPos = position * surfK; vSurfNormal = normal / max(surfK, vec3(1e-4));
        }` : '#include <begin_vertex>\nvSurfPos = position;\nvSurfNormal = normal;');
    const paint = `
        diffuseColor.rgb *= 1.0 + (surfDetail.r * 2.0 - 1.0) * uSurf.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, uBare, surfDetail.b * uSurf.w);`;
    const mapped = shader.fragmentShader.includes('#include <map_fragment>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        #define SURF_FINE -0.4
        uniform sampler2D uRelief, uDetail; uniform float uSurfScale; uniform vec4 uSurf; uniform vec3 uBare;
        uniform mat3 normalMatrix;
        varying vec3 vSurfPos; varying vec3 vSurfNormal;
        vec3 surfWeight; vec2 surfX, surfY, surfZ; vec4 surfDetail;
        ${vary ? `// Ground and rock: the picture is not laid tile after tile, which shows as
        // rows wherever the light is low, but cut into patches with soft edges,
        // each from another place in it.
        vec3 surfPush = vec3(0.0);
        float surfHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        vec2 surfTap(vec2 uv, vec2 dx, vec2 dy, float weight) {
          vec2 p = uv * 0.83, i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float k = mix(mix(surfHash(i), surfHash(i + vec2(1, 0)), f.x), mix(surfHash(i + vec2(0, 1)), surfHash(i + vec2(1, 1)), f.x), f.y) * 7.0;
          float n = floor(k), m = smoothstep(0.2, 0.8, k - n);
          vec2 a = uv + n * vec2(0.7549, 0.5698), b = uv + (n + 1.0) * vec2(0.7549, 0.5698);
          surfDetail += mix(textureGrad(uDetail, a, dx, dy), textureGrad(uDetail, b, dx, dy), m) * weight;
          return (mix(textureGrad(uRelief, a, dx, dy).xy, textureGrad(uRelief, b, dx, dy).xy, m) * 2.0 - 1.0) * weight;
        }` : ''}`)
      .replace(/void\s+main\s*\(\s*\)\s*\{/, (m) => `${m}
        ${byMap ? `surfWeight = vec3(0.0, 1.0, 0.0); surfX = surfY = surfZ = vMapUv * uSurfScale;
        ${vary ? '' : 'surfDetail = texture2D(uDetail, surfY, SURF_FINE);'}` : `surfWeight = pow(abs(normalize(vSurfNormal)), vec3(6.0));
        surfWeight /= surfWeight.x + surfWeight.y + surfWeight.z;
        surfX = vSurfPos.zy * uSurfScale; surfY = vSurfPos.xz * uSurfScale + 0.37; surfZ = vSurfPos.xy * uSurfScale + 0.71;
        ${vary ? '' : 'surfDetail = texture2D(uDetail, surfX, SURF_FINE) * surfWeight.x + texture2D(uDetail, surfY, SURF_FINE) * surfWeight.y + texture2D(uDetail, surfZ, SURF_FINE) * surfWeight.z;'}`}
        ${vary ? `{
          // (exp2(SURF_FINE), as the reading is given its slopes)
          vec2 xx = dFdx(surfX) * 0.76, xy = dFdy(surfX) * 0.76, yx = dFdx(surfY) * 0.76, yy = dFdy(surfY) * 0.76, zx = dFdx(surfZ) * 0.76, zy = dFdy(surfZ) * 0.76;
          surfDetail = vec4(0.0);
          if (surfWeight.x > 0.02) { vec2 t = surfTap(surfX, xx, xy, surfWeight.x); surfPush += vec3(0.0, t.y, t.x); }
          if (surfWeight.y > 0.02) { vec2 t = surfTap(surfY, yx, yy, surfWeight.y); surfPush += vec3(t.x, 0.0, t.y); }
          if (surfWeight.z > 0.02) { vec2 t = surfTap(surfZ, zx, zy, surfWeight.z); surfPush += vec3(t.x, t.y, 0.0); }
          surfDetail /= max(surfDetail.a, 0.5);
        }` : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${paint}`)
      .replace('#include <roughnessmap_fragment>', `${mapped ? '' : paint}
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (surfDetail.g - 0.5) * uSurf.z, 0.05, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, surfDetail.b * uSurf.w);`)
      .replace('#include <normal_fragment_maps>', vary ? `#include <normal_fragment_maps>
        normal = normalize(normal + normalMatrix * surfPush * uSurf.x);` : `#include <normal_fragment_maps>
        {
          vec2 tx = texture2D(uRelief, surfX, SURF_FINE).xy * 2.0 - 1.0, ty = texture2D(uRelief, surfY, SURF_FINE).xy * 2.0 - 1.0, tz = texture2D(uRelief, surfZ, SURF_FINE).xy * 2.0 - 1.0;
          vec3 push = vec3(0.0, tx.y, tx.x) * surfWeight.x + vec3(ty.x, 0.0, ty.y) * surfWeight.y + vec3(tz.x, tz.y, 0.0) * surfWeight.z;
          normal = normalize(normal + normalMatrix * push * uSurf.x);
        }`);
  };
  material.customProgramCacheKey = () => `dressed${metres ? ' m' : ''}${byMap ? ' u' : ''}${vary ? ' v' : ''}|${key ? key.call(material) : was ? was.toString() : ''}`;
  DRESSED.add(material);
  return material;
}

// What a material of a place is taken to be, from how it was made.
export const FINISH = {
  stone: { kind: 'stone', scale: 0.16, bump: 0.75, tint: 0.55, rough: 0.35, wear: 0, metres: true },
  rock: { kind: 'rock', scale: 0.09, bump: 1.0, tint: 0.6, rough: 0.2, wear: 0, metres: true },
  strata: { kind: 'strata', scale: 0.035, bump: 1.1, tint: 0.55, rough: 0.2, wear: 0, metres: true },
  metal: { kind: 'metal', scale: 0.3, bump: 0.6, tint: 0.5, rough: 0.45, wear: 0.35, bare: 0x7c8088, metres: true },
  sand: { kind: 'sand', scale: 0.4, bump: 0.5, tint: 0.4, rough: 0.1, wear: 0, metres: true },
  leaf: { kind: 'leaf', scale: 0.35, bump: 0.9, tint: 0.5, rough: 0.3, wear: 0, metres: true },
};
export function finish(material) {
  const say = material.userData.finish;
  if (say === false || DRESSED.has(material) || material.normalMap || material.bumpMap) return material;
  const kind = say && say.kind && FINISH[say.kind] ? say.kind : material.metalness >= 0.45 ? 'metal' : material.flatShading ? 'rock' : 'stone';
  return dress(material, { ...FINISH[kind], ...(say || {}) });
}
