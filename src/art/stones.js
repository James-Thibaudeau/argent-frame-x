// stones.js — the stones that run ahead of the asteroid (stage 6's rockfall):
// the big ones, which are gone round; the small ones, which break; the one the
// rival cuts in two; and the line each sends down the tube ahead of it.
//
// They burn as the asteroid does, and the same way round (asteroid.js): what
// faces the way it is going glows, and the fire streams off the back.
//   The rock is of two sizes. The big flats are the mesh: planes, cut so that
//     a stone fills its box. Between them it is broken into plates, each with
//     a tilt of its own, and those are a map (plateMap), laid on from three
//     sides, again finer, and finer still beside the eye. The map keeps how
//     far it is to the nearest seam between plates, so that a seam is sharp
//     however near the eye comes.
//   The seams glow, wider and whiter towards the front, where the rock itself
//     is red hot; at the back it is only rock.
//   The tail is one sheet behind the stone, turned to the eye, on which the
//     fire streams round it and tears into tongues. It fades as it comes near
//     the eye: the mech flies past these, and would be blind in it.
//   Pieces come off, and fall behind, each with a tail of its own.
// On a small picture (the low tier) the second size of the map is drawn only
// beside the eye, and the third not at all.
//
// They come down the climb all together (rockfall.js), so the big ones are one
// mesh, in `field`, and that is moved by how far they have come
// (sim.rockfall.off): the climb is straight where they are. The small ones are
// drawn each where it is.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { gapHalfWidth } from '../sim.js';
import { FRAME } from './gbuffer.js';
import { EMBER_GL, GOING, ROCK_DIR, TAIL } from './asteroid.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// The way their fire streams: up the picture as the asteroid's does, and away
// up the climb.
const STREAM = new THREE.Vector3().addScaledVector(TAIL, 0.76).addScaledVector(ROCK_DIR, 0.65).normalize();

// --- Shape ----------------------------------------------------------------------------
const GRID = new Float32Array(16 * 16 * 16);
{ const r = seeded(733); for (let i = 0; i < GRID.length; i++) GRID[i] = r(); }
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const at = (i, j, k) => GRID[((xi + i) & 15) | (((yi + j) & 15) << 4) | (((zi + k) & 15) << 8)];
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}
// How far out a stone is in a direction, in halves of its box: the box's own
// six sides, each a little askew, its corners and edges knocked off, then worn.
// `loose`: no box to fill, only a stone (the small ones, and the pieces).
function shaper(seed, loose = false) {
  const rnd = seeded(seed), planes = [], n = new THREE.Vector3();
  const plane = (x, y, z, askew, d) => { n.set(x, y, z).normalize(); n.x += (rnd() - 0.5) * askew; n.y += (rnd() - 0.5) * askew; n.z += (rnd() - 0.5) * askew; n.normalize(); planes.push([n.x, n.y, n.z, d]); };
  if (loose) for (let i = 0; i < 13; i++) { const z = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - z * z); plane(r * Math.cos(a), r * Math.sin(a), z, 0, 0.86 + 0.3 * rnd()); }
  else {
    for (const q of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) plane(...q, 0.42, 0.98 + 0.05 * rnd());
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) plane(x, y, z, 0.7, 1.13 + 0.22 * rnd());
    for (let i = 0; i < 5; i++) { const q = [rnd() < 0.5 ? -1 : 1, rnd() < 0.5 ? -1 : 1, 0], k = Math.floor(rnd() * 3); plane(q[k], q[(k + 1) % 3], q[(k + 2) % 3], 0.6, 1.08 + 0.16 * rnd()); }
  }
  const off = rnd() * 16, SHARP = 17;
  return (x, y, z) => {
    let cut = Math.exp(-1.5 * SHARP);
    for (const p of planes) { const c = x * p[0] + y * p[1] + z * p[2]; if (c > 0.2) cut += Math.exp(-p[3] / c * SHARP); }
    let wear = 0.05 * noise(x * 1.6 + off, y * 1.6, z * 1.6), a = 0.05, f = 3.1;
    for (let i = 0; i < 3; i++) { wear += a * (0.42 - Math.abs(noise(x * f + off, y * f + i * 5, z * f))); a *= 0.5; f *= 2.1; }
    return -Math.log(cut) / SHARP + wear;
  };
}
// A ball made of a cube's six faces, N squares to an edge, its corners shared:
// [the ways out to its corners, its triangles].
function ball(N) {
  const seen = new Map(), out = [], index = [], even = (v) => Math.tan((v / N * 2 - 1) * Math.PI / 4);
  const at = (i, j, k) => {
    const key = (i * (N + 1) + j) * (N + 1) + k;
    if (!seen.has(key)) { seen.set(key, out.length); out.push(new THREE.Vector3(even(i), even(j), even(k)).normalize()); }
    return seen.get(key);
  };
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) for (const f of [0, N]) {
    const quad = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]];
    for (let axis = 0; axis < 3; axis++) {
      const q = quad.map(([u, v]) => (axis === 0 ? at(f, u, v) : axis === 1 ? at(v, f, u) : at(u, v, f)));
      if (f) index.push(q[0], q[1], q[2], q[0], q[2], q[3]); else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  return [out, index];
}
const UNCUT = 99;
const geometry = (pos, hot, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('hot', new THREE.Float32BufferAttribute(hot, 2));      // how far forward it is, -1..1; and how far from the cut (UNCUT: none)
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};

// The crags on a broad face: how far in from its front it is there, 0 to 1.
// Slabs, each leaning its own way, whichever stands out furthest.
function crags(seed) {
  const rnd = seeded(seed), slabs = [];
  for (let x = -84; x <= 84; x += 21) {
    for (let y = -52; y <= 52; y += 17) slabs.push([x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 14, rnd() * 0.75, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.06]);
  }
  return (x, y) => Math.min(1, Math.max(0, Math.min(...slabs.map(([cx, cy, h, a, b]) => h + a * (x - cx) + b * (y - cy) + ((x - cx) ** 2 + (y - cy) ** 2) * 0.0022))));
}

// --- The maps --------------------------------------------------------------------------
// The plates, PLATES of them across, repeating. Red and green: which way it
// slopes. Blue: how far to the nearest seam. Alpha: how high it stands.
const PLATES = 6;
function plateMap() {
  const N = 512, rnd = seeded(5150), cells = Array.from({ length: PLATES * PLATES }, () => [0.1 + 0.8 * rnd(), 0.1 + 0.8 * rnd(), rnd() - 0.5, rnd() - 0.5, rnd()]);
  const grid = Float32Array.from({ length: 64 * 64 }, () => rnd());
  // Noise that repeats: f squares across (a power of two, 64 at most).
  const wave = (u, v, f) => {
    const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
    const at = (i, j) => grid[(((xi + i) % f + f) % f) + (((yi + j) % f + f) % f) * 64];
    return lerp(lerp(at(0, 0), at(1, 0), a), lerp(at(0, 1), at(1, 1), a), b) - 0.5;
  };
  const high = new Float32Array(N * N), seam = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N;
    const x = u * PLATES + 0.7 * wave(u, v, 8) + 0.28 * wave(v, u, 32), y = v * PLATES + 0.7 * wave(v + 0.37, u, 8) + 0.28 * wave(u, v + 0.21, 32), xi = Math.floor(x), yi = Math.floor(y);
    let best = 9, bx = 0, by = 0, cell = null;
    const near = [];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const c = cells[((xi + a) % PLATES + PLATES) % PLATES + (((yi + b) % PLATES + PLATES) % PLATES) * PLATES], dx = xi + a + c[0] - x, dy = yi + b + c[1] - y, d = dx * dx + dy * dy;
      near.push([dx, dy]);
      if (d < best) { best = d; bx = dx; by = dy; cell = c; }
    }
    let edge = 9;
    for (const [dx, dy] of near) { const ex = dx - bx, ey = dy - by, l = Math.hypot(ex, ey); if (l > 1e-4) edge = Math.min(edge, ((dx + bx) * ex + (dy + by) * ey) / 2 / l); }
    const grain = 0.5 * wave(u, v, 16) + 0.34 * wave(v, u, 32) + 0.24 * wave(u + 0.5, v, 64);
    high[j * N + i] = cell[4] * 0.3 - (bx * cell[2] + by * cell[3]) * 0.95 + grain * 0.3 - 0.2 * (1 - smooth(edge / 0.09));
    seam[j * N + i] = Math.min(1, edge / 0.4);
  }
  const data = new Uint8Array(N * N * 4), at = (i, j) => high[((j + N) % N) * N + ((i + N) % N)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = N / PLATES / 2 * 0.55, dx = (at(i + 1, j) - at(i - 1, j)) * k, dy = (at(i, j + 1) - at(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), o = (j * N + i) * 4;
    data[o] = 127.5 * (1 - dx / l); data[o + 1] = 127.5 * (1 - dy / l); data[o + 2] = 255 * seam[j * N + i]; data[o + 3] = 255 * Math.min(1, Math.max(0, 0.38 + 0.8 * at(i, j)));
  }
  return tiled(data, N);
}
// Two noises for the fire, sixteen squares across, repeating.
function fireMap() {
  const N = 256, rnd = seeded(61), data = new Uint8Array(N * N * 4), grid = Float32Array.from({ length: 128 * 128 * 2 }, () => rnd());
  for (let c = 0; c < 2; c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let v = 0, a = 0.5, f = 16;
    for (let q = 0; q < 4; q++) {
      const x = i / N * f, y = j / N * f, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, h = (s, t) => grid[((xi + s) % f) + ((yi + t) % f) * 128 + c * 16384];
      v += a * lerp(lerp(h(0, 0), h(1, 0), fx * fx * (3 - 2 * fx)), lerp(h(0, 1), h(1, 1), fx * fx * (3 - 2 * fx)), fy * fy * (3 - 2 * fy)); a *= 0.5; f *= 2;
    }
    data[(j * N + i) * 4 + c] = 255 * v / 0.9375; data[(j * N + i) * 4 + 3] = 255;
  }
  return tiled(data, N);
}
function tiled(data, N) {
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// --- The rock ---------------------------------------------------------------------------
// tile: how far, in the world, before the plates repeat.
function rockMaterial(U, tile) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0 });
  m.userData.finish = false;
  m.customProgramCacheKey = () => `stone ${tile}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 hot; varying vec2 vHot; varying vec3 vRock, vOut;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vHot = hot; vOut = normal; vRock = position;
        #ifdef USE_INSTANCING
          vRock = mat3(instanceMatrix) * position + float(gl_InstanceID) * 3.7;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uPlates; uniform float uTime; uniform mat3 normalMatrix; varying vec2 vHot; varying vec3 vRock, vOut;
      ${EMBER_GL}
      // Laid on from three sides: which way it slopes, and [how far to a seam, how high].
      vec2 plates(vec3 p, vec3 w, out vec3 slope) {
        vec4 a = texture2D(uPlates, p.zy), b = texture2D(uPlates, p.xz + 0.37), c = texture2D(uPlates, p.xy + 0.71);
        vec3 u = vec3(0.0, a.yx * 2.0 - 1.0), v = vec3(b.x * 2.0 - 1.0, 0.0, b.y * 2.0 - 1.0), t = vec3(c.xy * 2.0 - 1.0, 0.0);
        slope = u * w.x + v * w.y + t * w.z;
        return a.zw * w.x + b.zw * w.y + c.zw * w.z;
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 out0 = normalize(vOut), flatOut = normalize(cross(dFdx(vRock), dFdy(vRock)));
        if (vHot.y < 0.05) out0 = flatOut;
        vec3 side = pow(abs(out0), vec3(7.0)), slope1, slope2 = vec3(0.0); side /= side.x + side.y + side.z;
        vec3 rock = vRock / ${tile.toFixed(1)};
        float px = length(fwidth(rock)) * ${PLATES.toFixed(1)}, lead = vHot.x, cutFace = 1.0 - smoothstep(0.05, 0.3, vHot.y);
        vec2 big = plates(rock, side, slope1), small = vec2(1.0, 0.5);
        float fine = 1.0 - (gFine > -0.8 ? smoothstep(0.1, 0.4, px) : smoothstep(0.02, 0.05, px));
        if (fine > 0.0) small = mix(small, plates(rock * 3.7 + 0.19, side, slope2), fine);
        // Beside the eye, finer again, or it would be smooth between its cracks.
        vec2 grit = vec2(1.0, 0.5); vec3 slope3 = vec3(0.0);
        float close = gFine > -0.8 ? 1.0 - smoothstep(0.008, 0.028, px) : 0.0;
        if (close > 0.0) grit = mix(grit, plates(rock * 13.1 + 0.43, side, slope3), close);
        float rough = 1.0 - 0.75 * cutFace;
        normal = normalize(normalMatrix * (out0 + (slope1 * 1.25 + slope2 * 0.6 * fine + slope3 * 0.5 * close) * rough) * faceDirection);
        float tone = big.y * 0.6 + small.y * 0.4 + (grit.y - 0.5) * 0.5;
        diffuseColor.rgb = mix(vec3(0.075, 0.066, 0.066), vec3(0.34, 0.285, 0.25), smoothstep(0.12, 0.85, tone)) * (0.4 + 0.6 * smoothstep(0.0, 0.3, big.x)) * (0.65 + 0.35 * smoothstep(0.0, 0.25, small.x)) * (0.6 + 0.4 * smoothstep(0.0, 0.3, grit.x));
        // How hot: by how far forward it is, unevenly.
        float hot = lead + (big.y - 0.45) * 0.55, blur = smoothstep(0.12, 0.5, px);
        float h1 = smoothstep(-0.25, 0.75, hot), h2 = smoothstep(0.2, 1.0, hot), h3 = smoothstep(0.5, 1.25, hot);
        float w1 = 0.02 + 0.07 * h1 * h1, w2 = 0.03 + 0.06 * h2;
        float t = mix((1.0 - smoothstep(w1 * 0.4, w1 + px * 1.6, big.x)) * 1.35, 0.3, blur) * h1 + mix(exp(-big.x * 6.0) * 0.5, 0.12, blur) * h1;
        t += (1.0 - smoothstep(w2 * 0.3, w2 + px * 5.0, small.x)) * h2 * 0.7 * fine;
        t += h3 * (0.75 - 0.5 * tone) * (0.72 + 0.28 * smoothstep(0.0, 0.3, grit.x));
        // A face just cut is a dull red all over, and bright in its seams.
        t = mix(t, 0.12 + 0.3 * (1.0 - tone) + 0.62 * exp(-big.x * 9.0) + 0.2 * exp(-small.x * 9.0) * fine, cutFace);
        t *= 0.9 + 0.1 * sin(uTime * 2.3 + dot(vRock, vec3(0.31, 0.17, 0.23)) + big.y * 9.0);
        // And its edge, on the side that leads, in the fire that runs over it.
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
        diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.3, 1.0, t);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += ember(t) + vec3(1.5, 0.42, 0.09) * edge * smoothstep(-0.3, 0.7, lead) * 0.7 * (1.0 - cutFace);`);
  };
  return m;
}

// --- The tail ---------------------------------------------------------------------------
// One sheet for each stone, through its middle and square to the eye: vAt is
// where, the stone's half its size 1, y the way the fire streams on the
// picture. It streams along the curves the asteroid's does.
const LONG = 9;
const SHEET_VERT = `
  attribute vec4 stone; attribute vec2 own; uniform vec3 uStream; varying vec2 vAt; varying vec3 vOwn;
  void main() {
    vec3 c = (modelMatrix * vec4(stone.xyz, 1.0)).xyz, e = c - cameraPosition; float far = length(e); e /= far;
    vec3 up = uStream - e * dot(uStream, e); float seen = length(up); up /= max(seen, 1e-3);
    vec3 side = cross(up, e);
    vAt = position.xy;
    float y = position.y > 0.0 ? position.y * mix(0.45, 1.0, seen) : position.y;
    vOwn = vec3(own, smoothstep(0.6, 3.2, far / (stone.w + 5.0)));
    gl_Position = projectionMatrix * viewMatrix * vec4(c + (side * position.x + up * y) * stone.w, 1.0);
  }`;
const SHEET_FRAG = `
  uniform sampler2D uFire; uniform float uTime, gFine; varying vec2 vAt; varying vec3 vOwn;
  ${EMBER_GL}
  void main() {
    vec2 at = vAt / 1.1;
    float Y = at.y + 0.72, r = length(vec2(at.x, Y));
    float shell = sqrt(max(r - Y, 0.0)), along = sqrt(max(r + Y, 0.0)), off = shell - 0.8;
    if (off > 0.75 || vOwn.z <= 0.0) discard;
    float u = at.x / (0.35 + along), torn = smoothstep(0.8, 3.4, along), run = uTime * 1.5;
    float roll = texture2D(uFire, vec2(u * 3.0 + vOwn.x * 16.0, along * 1.5 - run * 0.7) / 16.0).r;
    float side = u + (roll - 0.5) * 0.3 * torn;
    float streak = texture2D(uFire, vec2(side * 9.0 + vOwn.x * 53.0, along * 1.05 - run * 1.5) / 16.0).g;
    float fine = gFine > -0.8 ? texture2D(uFire, vec2(side * 27.0 + vOwn.x * 31.0, along * 1.9 - run * 2.6) / 16.0).r : roll;
    // Pressed thin at its outer edge, ragged and filling in behind.
    float ragged = off + (streak - 0.5) * (0.1 + 0.5 * torn) + (fine - 0.5) * (0.08 + 0.12 * torn);
    float outer = 1.0 - smoothstep(-0.03, 0.03 + 0.08 * torn, ragged);
    float thin = ragged / (0.06 + 0.08 * torn), skin = exp(-thin * thin), within = outer * exp(ragged * mix(1.6, 0.7, torn));
    // It ends in tongues, each where its own streak gives out.
    float comb = streak * 0.6 + fine * 0.4, back = clamp(vAt.y / ${LONG.toFixed(1)}, 0.0, 1.0);
    float tongue = smoothstep(0.0, 0.16, comb - mix(0.2, 0.78, pow(back, 0.55)));
    float thick = mix(0.35 + comb, smoothstep(0.36, 0.66, comb) * 1.4, torn) * tongue;
    float heat = (skin * 0.95 * exp(-along * 0.45) + within * 0.9 * exp(-along * 0.42)) * thick;
    vec3 col = ember(heat * 1.35 * vOwn.y);
    float cover = clamp(within * thick, 0.0, 1.0) * 0.75;
    // Smoke, once the fire is out of it.
    float smoke = outer * smoothstep(1.2, 2.6, along) * smoothstep(0.3, 0.7, roll * 0.55 + streak * 0.55) * (1.0 - smoothstep(0.55, 1.0, back));
    col += vec3(0.075, 0.032, 0.026) * smoke * (0.5 + streak); cover = max(cover, smoke * 0.5);
    // What light it throws on the thin air about it.
    float near = max(length(at) - 1.0, 0.0);
    col += vec3(0.5, 0.15, 0.035) * exp(-near * 3.6) * smoothstep(0.75, 0.3, off) * smoothstep(1.5, -0.5, at.y) * vOwn.y;
    gl_FragColor = vec4(col, cover) * vOwn.z;
  }`;

// --- The line ----------------------------------------------------------------------------
// Down the tube ahead of a stone: brightest at the stone, with dashes running
// along it the way the stone is coming. Where it runs by the eye it fades, or it
// would be a bar across the picture. (The burn's wreckage has the same.)
export const LINE_VERT = 'attribute float fade; varying float vA; varying float vF; varying float vD; void main() { vA = position.z; vF = fade; vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vD = -w.z; gl_Position = projectionMatrix * w; }';
export const LINE_FRAG = `
  uniform float uTime; varying float vA; varying float vF; varying float vD;
  void main() {
    float dash = smoothstep(0.3, 0.55, fract(vA * 24.0 - uTime * 3.0));
    float a = pow(clamp(1.0 - vA, 0.0, 1.0), 1.2) * smoothstep(0.0, 0.02, vA) * (0.3 + 0.7 * dash) * vF * smoothstep(8.0, 45.0, vD);
    gl_FragColor = vec4(vec3(2.4, 0.75, 0.2) * a * 0.7, 1.0);
  }`;

// from: where the rockfall begins. Hands back `root` (it is drawn on the
// lift-off too, in the dish's place) and `frame`.
export function buildStones({ stage, tools, from }) {
  const { P, placeAt } = tools;
  const root = new THREE.Group(), field = new THREE.Group();      // field: what comes down with the rockfall
  root.add(field);
  const U = { uTime: { value: 0 }, uPlates: { value: plateMap() } };
  const rock = rockMaterial(U, 15);
  const DOWN = (() => { const a = P(from + 1, 0, 0), b = P(from + 2, 0, 0); return new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]); })();
  const add = (parent, mesh) => { mesh.frustumCulled = false; parent.add(mesh); return mesh; };
  const V = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4();

  // --- The big ones: each fills its box -------------------------------------------------
  const bigs = stage.obstacles.filter((o) => o.look === 'stone');
  const heap = (list) => {
    const [ways, faces] = ball(16), pos = [], hot = [], index = [];
    list.forEach((o, k) => {
      const shape = shaper(40 + k * 17), base = pos.length / 3;
      placeAt((o.s0 + o.s1) / 2, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, M);
      for (const d of ways) {
        const r = shape(d.x, d.y, d.z);
        V.set(d.x * r * (o.x1 - o.x0) / 2, d.y * r * (o.y1 - o.y0) / 2, d.z * r * (o.s1 - o.s0) / 2);
        N.copy(V).transformDirection(M); V.applyMatrix4(M);
        pos.push(V.x, V.y, V.z); hot.push(N.dot(GOING), UNCUT);
      }
      for (const i of faces) index.push(base + i);
    });
    return new THREE.Mesh(geometry(pos, hot, index), rock);
  };
  for (const falls of [true, false]) { const list = bigs.filter((o) => !!o.rockfall === falls); if (list.length) add(falls ? field : root, heap(list)); }

  // --- The small ones, and what comes off the big ones -------------------------------------
  // (Not turned as the path is, but as the world is: the climb is straight, and
  // so their fronts are all the one way.)
  const lump = (seed, squares, warm) => {
    const [ways, faces] = ball(squares), shape = shaper(seed, true), pos = [], hot = [];
    for (const d of ways) { const r = shape(d.x, d.y, d.z); pos.push(d.x * r, d.y * r, d.z * r); hot.push(warm + d.dot(GOING) * (1 - warm), UNCUT); }
    return geometry(pos, hot, faces);
  };
  const SHAPES = 4, smallMax = stage.rockfall ? stage.rockfall.spawns.filter((q) => q.type === 'stone').length : 0;
  const smalls = !smallMax ? [] : Array.from({ length: SHAPES }, (_, k) => { const m = add(root, new THREE.InstancedMesh(lump(900 + k * 31, 10, 0.1), rock, smallMax)); m.count = 0; return m; });
  const EACH = 6, rnd = seeded(3), pieces = bigs.flatMap((o, i) => Array.from({ length: EACH }, () => ({
    of: i, r: (o.x1 - o.x0) / 2, size: 0.045 + 0.085 * rnd() ** 2, way: rnd() * TAU, out: 0.75 + 0.35 * rnd(), wide: 0.25 + 0.5 * rnd(), far: 4 + 3.5 * rnd(), life: rnd(), over: 1.9 + 1.6 * rnd(),
    spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), turn: 2 + 4 * rnd(),
  })));
  const bits = pieces.length ? add(root, new THREE.InstancedMesh(lump(77, 4, 0.62), rock, pieces.length)) : null;
  // Two ways square to the stream, for the pieces to be thrown out along.
  const A = new THREE.Vector3().crossVectors(STREAM, new THREE.Vector3(1, 0, 0)).normalize(), B = new THREE.Vector3().crossVectors(STREAM, A);

  // --- Their tails, one draw ---------------------------------------------------------------
  const SHEETS = Math.max(1, bigs.length + smallMax + pieces.length);
  const sheet = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(6.4, LONG + 1.9, 1, 1).translate(0, (LONG - 1.9) / 2, 0);
  sheet.index = quad.index; sheet.setAttribute('position', quad.attributes.position);
  const stoneA = new THREE.InstancedBufferAttribute(new Float32Array(SHEETS * 4), 4), ownA = new THREE.InstancedBufferAttribute(new Float32Array(SHEETS * 2), 2);
  sheet.setAttribute('stone', stoneA); sheet.setAttribute('own', ownA);
  const tails = add(root, new THREE.Mesh(sheet, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFire: { value: fireMap() }, uStream: { value: STREAM }, gFine: FRAME.gFine }, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  })));
  tails.renderOrder = 2;
  let sheets = 0;
  const tail = (at, r, seed, heat) => { if (sheets < SHEETS) { stoneA.setXYZW(sheets, at.x, at.y, at.z, r); ownA.setXY(sheets++, seed, heat); } };

  // --- Their lines --------------------------------------------------------------------------
  const LINES = Math.max(1, bigs.length + smallMax);
  const lineG = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const fadeA = new THREE.InstancedBufferAttribute(new Float32Array(LINES), 1);
  lineG.setAttribute('fade', fadeA);
  const lines = add(root, new THREE.InstancedMesh(lineG, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }), LINES));
  lines.count = 0; lines.renderOrder = 2;

  // --- The one that fills the tube (look 'split'), and the rival's cut through it --------------
  // Two halves of one stone, each its side of the cut's plane: what lies over
  // the line is pressed flat onto it, and that face glows. Its broad faces are
  // hung with crags, and it is cooler than the rest but at its foot: the stones
  // and the gun before it have to be seen against it. Until it is
  // cut they meet, and are one stone; then they part as wide as the gap is
  // (gapHalfWidth: the rules' own), and turn a little as they go.
  const splits = stage.obstacles.flatMap((o, index) => (o.look === 'split' ? [{ o, index }] : [])).map(({ o, index }) => {
    const group = new THREE.Group(), c = Math.cos(o.tilt || 0), n = Math.sin(o.tilt || 0), huge = rockMaterial(U, 60), crag = crags(612);
    group.matrixAutoUpdate = false;
    placeAt((o.s0 + o.s1) / 2, 0, 0, group.matrix);
    // Far wider than the tube: there is no way round it.
    const HALF = new THREE.Vector3(78, 46, (o.s1 - o.s0) / 2 + 8), shape = shaper(611), [ways, faces] = ball(40);
    const front = GOING.clone().applyMatrix4(T.copy(group.matrix).setPosition(0, 0, 0).invert());
    const halves = [1, -1].map((side) => {
      const pos = [], whole = [], hot = [];
      for (const d of ways) {
        V.copy(d).multiplyScalar(shape(d.x, d.y, d.z)).multiply(HALF);
        const broad = smooth((Math.abs(d.z) - 0.35) / 0.3), z = V.z;
        const back = () => { const k = broad * crag(V.x, V.y); V.z = z - Math.sign(z) * 8 * k; return k; };
        let deep = back();
        whole.push(V.x, V.y, V.z);
        // Pressed towards a point inside this half, so that none of it is pushed out past the stone's edge.
        const over = ((V.x - o.gx) * c + (V.y - o.gy) * n) * side;
        if (over < 0) {
          const k = over / (over - 30);
          V.x += (o.gx + c * side * 30 - V.x) * k; V.y += (o.gy + n * side * 30 - V.y) * k;
          deep = back();
        }
        pos.push(V.x, V.y, V.z); hot.push(d.dot(front) * 0.95 - 0.42 + 0.35 * deep, Math.max(0, over));
      }
      // (Lit as it was before it was cut, but for the face of the cut.)
      const g = geometry(pos, hot, faces);
      g.setAttribute('normal', geometry(whole, hot, faces).attributes.normal);
      return { mesh: add(group, new THREE.Mesh(g, huge)), side };
    });
    (o.rockfall ? field : root).add(group);
    return { index, c, n, halves, live: null, of: null };
  });

  // --- Each picture ----------------------------------------------------------------------------
  let of = null, falling = [], clock = 0;
  const FM = new THREE.Matrix4(), FS = new THREE.Vector3(), Q = new THREE.Quaternion(), FAR = 900, SEEN = 1500;
  const middles = bigs.map((o) => new THREE.Vector3(...P((o.s0 + o.s1) / 2, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2)));
  function frame(sim, dt) {
    const F = sim.rockfall, p = sim.player, r = CFG.PLAYER_RADIUS + 0.4, come = F ? F.off : 0;
    clock = (clock + dt) % 3600; U.uTime.value = clock;
    field.position.copy(DOWN).multiplyScalar(come);
    if (of !== sim) { of = sim; falling = F ? F.list.filter((o) => o.look === 'stone') : []; }
    let n = 0;
    sheets = 0;
    const line = (s0, x, y, w, on) => {
      const ds = s0 - p.s;
      if (!F || !F.on || n >= LINES || ds < -10 || ds > FAR) return;
      placeAt(s0, x, y, FM).scale(FS.set(w, w, CFG.STONE_LINE));
      lines.setMatrixAt(n, FM);
      fadeA.setX(n, smooth((FAR - ds) / 300) * (on ? 1 : 0.35));
      n++;
    };
    for (const o of falling) line(o.s0, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 0.22, p.x > o.x0 - r && p.x < o.x1 + r && p.y > o.y0 - r && p.y < o.y1 + r);
    const place = (i) => { V.copy(middles[i]); if (bigs[i].rockfall) V.addScaledVector(DOWN, come); return V; };
    const by = (i) => (bigs[i].s0 + bigs[i].s1) / 2 - (bigs[i].rockfall ? come : 0) - p.s;
    bigs.forEach((o, i) => { const d = by(i); if (d > -30 && d < SEEN) tail(place(i), (o.x1 - o.x0) / 2, i * 0.37 % 1, 1); });
    // The pieces: off the side of the stone, back down the stream and out, and
    // gone before each begins again.
    pieces.forEach((q, i) => {
      const u = ((clock / q.over + q.life) % 1 + 1) % 1, on = by(q.of) > -40 && by(q.of) < SEEN ? smooth(u / 0.1) * smooth((1 - u) / 0.45) : 0, back = -0.35 + q.far * u * u + 0.6 * u, out = q.out + q.wide * u;
      place(q.of).addScaledVector(STREAM, back * q.r).addScaledVector(A, Math.cos(q.way) * out * q.r).addScaledVector(B, Math.sin(q.way) * out * q.r);
      bits.setMatrixAt(i, FM.compose(V, Q.setFromAxisAngle(q.spin, clock * q.turn), FS.setScalar(Math.max(1e-4, q.size * q.r * on))));
      if (on > 0.02) tail(V, q.size * q.r * on * 1.1, q.life, 1.15 * on);
    });
    if (bits) bits.instanceMatrix.needsUpdate = true;
    for (const m of smalls) m.count = 0;
    for (const e of sim.enemies) {
      if (e.type !== 'stone') continue;
      const m = smalls[e.id % SHAPES];
      V.set(...P(e.s, e.x, e.y));
      if (m.count < smallMax) m.setMatrixAt(m.count++, FM.makeScale(e.radius, e.radius, e.radius).setPosition(V));
      tail(V, e.radius, e.id * 0.61 % 1, 1);
      line(e.s - e.radius, e.x, e.y, 0.14, Math.hypot(p.x - e.x, p.y - e.y) < e.radius + r);
    }
    for (const m of smalls) m.instanceMatrix.needsUpdate = true;
    lines.count = n; lines.instanceMatrix.needsUpdate = true; fadeA.needsUpdate = true;
    sheet.instanceCount = sheets; tails.visible = sheets > 0; stoneA.needsUpdate = ownA.needsUpdate = true;
    for (const q of splits) {
      if (q.of !== sim) { q.of = sim; q.live = sim.obstacles.find((o) => o.index === q.index) || null; }
      const o = q.live, k = o && o.cut ? o.cut.k : 0, w = o ? gapHalfWidth(o) + (k > 0 ? 0.4 : 0) : 0;
      for (const h of q.halves) {
        h.mesh.position.set(q.c * w * h.side, q.n * w * h.side, 0);
        h.mesh.rotation.set(0, 0.05 * k * h.side, -0.06 * k * h.side);
      }
    }
  }
  return { root, frame };
}
