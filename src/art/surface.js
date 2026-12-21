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
  return (x, y, period) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const w = (i, j) => hash(((x0 + i) % period + period) % period, ((y0 + j) % period + period) % period);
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

const made = {};
function textures(kind) {
  if (made[kind]) return made[kind];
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
  const texture = (pixels) => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    c.getContext('2d').putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = THREE.NoColorSpace;
    return t;
  };
  made[kind] = { relief: texture(relief), detail: texture(detail) };
  return made[kind];
}

// Adds the pattern to a standard or physical material.
//   kind   which pattern: 'plates' or 'fine'
//   scale  tiles per unit of the model      bump   how deep the seams look
//   tint   how much the paint varies        rough  how much the roughness varies
//   wear   how much bare metal shows        bare   the colour of that metal
export function dress(material, { kind = 'plates', scale = 0.7, bump = 1, tint = 1, rough = 0.5, wear = 0.8, bare = 0x9a9ea6 } = {}) {
  const t = textures(kind);
  const uniforms = {
    uRelief: { value: t.relief }, uDetail: { value: t.detail }, uSurfScale: { value: scale },
    uSurf: { value: new THREE.Vector4(bump, tint, rough, wear) }, uBare: { value: new THREE.Color(bare) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfPos;\nvarying vec3 vSurfNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfPos = position;\nvSurfNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uRelief, uDetail; uniform float uSurfScale; uniform vec4 uSurf; uniform vec3 uBare;
        uniform mat3 normalMatrix;
        varying vec3 vSurfPos; varying vec3 vSurfNormal;
        vec3 surfWeight; vec2 surfX, surfY, surfZ; vec4 surfDetail;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        surfWeight = pow(abs(normalize(vSurfNormal)), vec3(6.0));
        surfWeight /= surfWeight.x + surfWeight.y + surfWeight.z;
        surfX = vSurfPos.zy * uSurfScale; surfY = vSurfPos.xz * uSurfScale + 0.37; surfZ = vSurfPos.xy * uSurfScale + 0.71;
        surfDetail = texture2D(uDetail, surfX) * surfWeight.x + texture2D(uDetail, surfY) * surfWeight.y + texture2D(uDetail, surfZ) * surfWeight.z;
        diffuseColor.rgb *= 1.0 + (surfDetail.r * 2.0 - 1.0) * uSurf.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, uBare, surfDetail.b * uSurf.w);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (surfDetail.g - 0.5) * uSurf.z, 0.05, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, surfDetail.b * uSurf.w);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 tx = texture2D(uRelief, surfX).xy * 2.0 - 1.0, ty = texture2D(uRelief, surfY).xy * 2.0 - 1.0, tz = texture2D(uRelief, surfZ).xy * 2.0 - 1.0;
          vec3 push = vec3(0.0, tx.y, tx.x) * surfWeight.x + vec3(ty.x, 0.0, ty.y) * surfWeight.y + vec3(tz.x, tz.y, 0.0) * surfWeight.z;
          normal = normalize(normal + normalMatrix * push * uSurf.x);
        }`);
  };
  material.customProgramCacheKey = () => `dressed`;
  material.userData.surface = uniforms;
  return material;
}
