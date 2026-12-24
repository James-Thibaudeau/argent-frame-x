// stormbank.js — the banks of cloud across the way in stage 6's storm
// (obstacles with look 'cloudbank'): thunderheads lying on their sides, thick
// enough to hit. starfall.js builds them into the storm, and tells them when
// there is lightning and where.
//
// Each bank is one skin round the box it fills, swollen into billows of three
// sizes that stand out of the box and never sink far into it, bent a little and
// drawn out at its ends, with two sizes more laid on in the shading, out of one
// map baked here (their slope, and in its alpha how far out they stand). That is
// the solid part: what the mech would fly into. Over it lies a thin veil of
// torn cloud, the same skin let out a little, which is nothing at its own edge
// and thickest over the solid part's: so the outline is soft, and what is behind
// it is still plainly there.
//
// It is lit as cloud is: dark in the creases, light on the crowns, bright round
// the edge towards the key light, which comes through where it is thin. The
// lightning is inside it: a glow about where it struck, brightest in the
// creases, the billows dark in front of it.
//
// On a small picture (the low tier) the veil's tears are of one size, not two.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

const STEP = 0.4;                 // how far apart the skin's points are
const REACH = 18;                 // how far to each side of the way the mech can be, and a little
const TILE = 13;                  // how much of a bank one of the map covers
const OUT = 0.75;                 // how far off the solid part the veil lies
const BILLOWS = [[5.6, 1.3], [2.7, 1.45], [1.25, 0.6]];    // each size of them: how big, and how far out it stands
const SINK = 1.75;                // how far in the creases go, from where the crowns start

function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Balls of about this size packed together, seen from outside: 1 on a crown, 0 where none reaches.
function billow(x, y, z, size, k) {
  const c = size * 0.82, xi = Math.floor(x / c), yi = Math.floor(y / c), zi = Math.floor(z / c);
  let best = 0;
  for (let i = xi - 1; i <= xi + 1; i++) for (let j = yi - 1; j <= yi + 1; j++) for (let l = zi - 1; l <= zi + 1; l++) {
    const dx = (i + hash3(i, j, l + k)) * c - x, dy = (j + hash3(j, l, i + k + 7)) * c - y, dz = (l + hash3(l, i, j + k + 13)) * c - z;
    const r = size * (0.72 + 0.4 * hash3(i + 5, j + k, l)), d = (dx * dx + dy * dy + dz * dz) / (r * r);
    if (d < 1) best = Math.max(best, Math.sqrt(1 - d) * r / size);
  }
  return Math.min(1, best);
}

// The map of the smaller billows, which repeats: rgb the slope, as any normal
// map has it, and the alpha how far out they stand.
function billowMap(N) {
  let seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const high = new Float32Array(N * N), level = new Float32Array(N * N), wrap = (i) => (i + N) % N;
  let amp = 1, all = 0;
  for (const cells of [13, 29, 61]) {
    const c = N / cells;
    level.fill(0);
    for (let a = 0; a < cells; a++) for (let b = 0; b < cells; b++) {
      const cx = (a + rnd()) * c, cy = (b + rnd()) * c, r = c * (0.75 + rnd() * 0.55), R = Math.ceil(r);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const d = (i * i + j * j) / (r * r);
        if (d >= 1) continue;
        const at = wrap(Math.floor(cy) + j) * N + wrap(Math.floor(cx) + i), h = Math.sqrt(1 - d) * r / c;
        if (h > level[at]) level[at] = h;
      }
    }
    for (let i = 0; i < high.length; i++) high[i] += level[i] * amp;
    all += amp; amp *= 0.46;
  }
  const data = new Uint8Array(N * N * 4), slope = N / TILE * 0.3;       // (how far out the biggest of them stand, in the bank's units)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (high[y * N + wrap(x + 1)] - high[y * N + wrap(x - 1)]) * 0.5 * slope, dy = (high[wrap(y + 1) * N + x] - high[wrap(y - 1) * N + x]) * 0.5 * slope;
    const l = Math.hypot(dx, dy, 1), o = (y * N + x) * 4;
    data[o] = 127.5 - 127.5 * dx / l; data[o + 1] = 127.5 - 127.5 * dy / l; data[o + 2] = 127.5 + 127.5 / l;
    data[o + 3] = 255 * clamp(high[y * N + x] / all, 0, 1);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// One bank's skin, in the world: o its box, P the path's own place for (s, x, y).
// wall: how far to each side the storm's own walls hang, which it goes into.
function skin(o, P, k, wall) {
  const hy = (o.y1 - o.y0) / 2, hs = (o.s1 - o.s0) / 2, my = (o.y0 + o.y1) / 2, ms = (o.s0 + o.s1) / 2, E = 3.4;
  // Once round it: a box with its corners well rounded, stepped evenly.
  const fine = [], FINE = 720;
  for (let i = 0; i <= FINE; i++) {
    const a = i / FINE * TAU, c = Math.cos(a), n = Math.sin(a);
    fine.push([Math.sign(c) * Math.abs(c) ** (2 / E) * hs, Math.sign(n) * Math.abs(n) ** (2 / E) * hy]);
  }
  const run = [0];
  for (let i = 1; i <= FINE; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const round = run[FINE], M = Math.round(round / STEP), ring = [];
  for (let m = 0, i = 0; m <= M; m++) {
    const want = round * m / M;
    while (i < FINE - 1 && run[i + 1] < want) i++;
    const f = clamp((want - run[i]) / Math.max(1e-6, run[i + 1] - run[i]), 0, 1), s = lerp(fine[i][0], fine[i + 1][0], f), y = lerp(fine[i][1], fine[i + 1][1], f);
    const ns = Math.sign(s) * Math.abs(s / hs) ** (E - 1) / hs, ny = Math.sign(y) * Math.abs(y / hy) ** (E - 1) / hy, l = Math.hypot(ns, ny) || 1;
    ring.push([s, y, ns / l, ny / l]);
  }
  const x0 = -wall - 7, x1 = wall + 7, L = Math.round((x1 - x0) / STEP), turns = Math.max(1, Math.round(round / TILE));
  const pos = [], uv = [], deep = [], idx = [];
  for (let l = 0; l <= L; l++) {
    // Whole as far as the mech can go, and past that it breaks up and tails off.
    const x = lerp(x0, x1, l / L), past = clamp((Math.abs(x) - REACH) / (x1 - REACH), 0, 1);
    const loose = Math.min(1, past * 2.5), lump = billow(x, k * 9.7, 3, 4.5, 3);
    const thin = (1 - past ** 1.6) * lerp(1, 0.62 + 0.42 * lump, loose);
    // It does not lie quite straight, less so where nothing can hit it.
    const upY = (0.3 + 1.5 * loose) * Math.sin(x * 0.23 + k * 2.1), upS = 1.3 * Math.sin(x * 0.19 + k * 4.7) + 1.1 * Math.sin(x * 0.41 + k);
    for (let m = 0; m <= M; m++) {
      const [s, y, ns, ny] = ring[m === M ? 0 : m];
      // The billows, further out along the way than up and down: over and under
      // it is where the mech goes by.
      let b = -SINK, crown = 0;
      BILLOWS.forEach(([size, out], i) => { const v = billow(s + k * 40, y, x, size, i * 31 + k); b += v * out; crown += v * [0.25, 0.45, 0.3][i]; });
      const far = b * (1 + 1.1 * ns * ns);
      pos.push(...P(ms + upS + (s + ns * far) * thin, x, my + upY + (y + ny * far) * thin));
      uv.push(x / TILE, m / M * turns); deep.push(crown, Math.abs(x) - wall);
    }
  }
  const W = M + 1;
  for (let l = 0; l < L; l++) for (let m = 0; m < M; m++) { const a = l * W + m; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('crown', new THREE.Float32BufferAttribute(deep, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // The seam underneath, where it meets itself, is one skin.
  const n = g.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let l = 0; l <= L; l++) {
    const a = l * W, b = a + M;
    A.fromBufferAttribute(n, a).add(B.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, A.x, A.y, A.z); n.setXYZ(b, A.x, A.y, A.z);
  }
  g.computeBoundingSphere(); g.boundingSphere.radius += OUT + 1;
  return g;
}

const VERT_PARS = `#include <common>
  attribute vec2 crown; varying vec2 vCrown; varying vec3 vAt;`;
const FRAG_PARS = `#include <common>
  varying vec2 vCrown; varying vec3 vAt; uniform float uLit, uTime, uFine; uniform vec3 uBolt;`;
// Light that comes through it. Its thickness is guessed at from how far it is
// turned away (at its edge it is thin) and how far out it stands.
const THROUGH = `
  {
    vec3 eye = normalize(vViewPosition);
    float edge = 1.0 - clamp(dot(normal, eye), 0.0, 1.0);
    #if NUM_DIR_LIGHTS > 0
      vec3 sun = directionalLights[0].direction;
      float past = 0.5 + 0.5 * dot(normal, sun), into = 0.5 - 0.5 * dot(eye, sun);
      totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * (4.2 * past * past * past * (0.35 + 0.8 * edge * edge) + 2.2 * into * edge * edge * edge) * stand;
    #endif
    vec3 to = vAt - uBolt;
    float near = 1.0 / (1.0 + dot(to, to) * 0.012);
    totalEmissiveRadiance += vec3(0.6, 0.68, 1.0) * uLit * near * mix(3.4, 0.5, smoothstep(0.1, 0.9, stand));
  }`;

export function buildBanks({ banks, P, wall }) {
  const root = new THREE.Group(), map = billowMap(1024);
  const u = { uLit: { value: 0 }, uBolt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFine: FRAME.gFine };
  // stand: how far out of the bank a point is, creases 0 and crowns 1.
  const cloud = (material, name, vert, tone, alpha) => {
    material.normalMap = map; material.normalScale.setScalar(0.8); material.userData.finish = false;
    material.customProgramCacheKey = () => name;
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvCrown = crown; ${vert} vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_PARS)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${tone}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${THROUGH}\n${alpha}`);
    };
    return material;
  };
  const solid = cloud(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.2, 0.175, 0.215), roughness: 1, metalness: 0 }), 'stormbank', '', `
    float fine = texture2D(normalMap, vNormalMapUv).a;
    float stand = clamp(smoothstep(0.4, 0.92, vCrown.x) * 0.8 + (fine - 0.5) * 0.8, 0.0, 1.0);
    diffuseColor.rgb *= mix(0.14, 1.1, stand);
    // In the storm's wall it breaks up, and is gone.
    if (vCrown.y > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * gTick, vec2(0.06711056, 0.00583715)))) < smoothstep(0.5, 5.0, vCrown.y + (0.55 - fine) * 5.0)) discard;`, '');
  const veil = cloud(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.24, 0.21, 0.25), roughness: 1, metalness: 0, transparent: true, depthWrite: false }), 'stormveil', `transformed += normal * ${OUT.toFixed(2)};`, `
    float torn = texture2D(normalMap, vNormalMapUv * 0.55 + vec2(uTime * 0.006, uTime * 0.011)).a;
    if (uFine > -0.8) torn = torn * 0.6 + texture2D(normalMap, vNormalMapUv * 1.7 - vec2(uTime * 0.013, 0.0)).a * 0.4;
    float stand = clamp(vCrown.x * 0.6 + (torn - 0.4), 0.0, 1.0);
    diffuseColor.rgb *= mix(0.35, 1.0, stand);`, `
    float face = clamp(dot(nonPerturbedNormal, normalize(vViewPosition)), 0.0, 1.0);
    diffuseColor.a = smoothstep(0.05, 0.4, face) * mix(0.85, 0.12, smoothstep(0.35, 0.9, face)) * smoothstep(0.36, 0.62, torn);
    // Thick where it goes into the storm's wall, whose sheets would cut it off straight.
    float in_ = smoothstep(-5.0, -0.5, vCrown.y);
    diffuseColor.a = max(diffuseColor.a, in_ * smoothstep(0.05, 0.4, face)) * smoothstep(6.5, 0.5, vCrown.y + (0.5 - torn) * 9.0) * smoothstep(1.5, 6.0, vViewPosition.z);`);
  veil.userData.behind = true;           // a kill is on the near side of a bank, or hidden by it
  banks.forEach((o, i) => {
    const g = skin(o, P, i + 1, wall((o.s0 + o.s1) / 2)), a = new THREE.Mesh(g, solid), b = new THREE.Mesh(g, veil);
    b.renderOrder = 2;
    root.add(a, b);
  });
  solid.userData.lightning = u.uLit;       // (to be looked at from a console)
  return {
    root,
    // lit: how strong the lightning is now; bolt: where it is.
    frame(clock, lit, bolt) { u.uTime.value = clock % 1000; u.uLit.value = lit; if (bolt) u.uBolt.value.copy(bolt); },
  };
}
