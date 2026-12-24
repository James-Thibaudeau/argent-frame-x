// peaks.js (art): the mountains round stage 6's plateau, for art/dish.js and the
// last picture (art/ending.js).
//
// Two ranges of them out of the cloud, the near one and, hazier, the far. Each
// is a ground of its own shape, a ring of it: heights made from noise folded
// over on itself, so that its tops are edges, with spurs running down from them.
// Each point of the picture is lit by which way the rock there faces: warm where
// it has the last of the sun, blue in its own shade, with an edge between; and
// snow lies where it is not too steep, and stops where it is.
//
// The noise they are made from is here too, for the snow and the rock round them
// (art/snow.js), and `cragMap`, the picture of broken rock both are given.
//
// In the place's own space (x, y, -s), as art/dish.js is.

import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// --- Noise --------------------------------------------------------------------------------
// Gradient noise that repeats every (px, py) cells: about -0.7 to 0.7. The ways
// it can slope are laid out beforehand: it is asked for some millions of times.
const WAYS = 4096, WAY_X = new Float64Array(WAYS), WAY_Y = new Float64Array(WAYS);
for (let k = 0; k < WAYS; k++) { WAY_X[k] = Math.cos(k / WAYS * TAU); WAY_Y[k] = Math.sin(k / WAYS * TAU); }
function corner(x, y, seed, u, v) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = (h ^ (h >>> 16)) >>> 20;
  return WAY_X[h] * u + WAY_Y[h] * v;
}
export function noise(x, y, seed, px = 1 << 20, py = px) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = Math.imul(seed, 1274126177);
  const i0 = ((i % px) + px) % px, j0 = ((j % py) + py) % py, i1 = i0 + 1 === px ? 0 : i0 + 1, j1 = j0 + 1 === py ? 0 : j0 + 1;
  const f = u * u * u * (u * (u * 6 - 15) + 10), g = v * v * v * (v * (v * 6 - 15) + 10);
  const a = corner(i0, j0, s, u, v), b = corner(i1, j0, s, u - 1, v), c = corner(i0, j1, s, u, v - 1), d = corner(i1, j1, s, u - 1, v - 1);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
}
// Its picture, and the way it slopes: from a height at each point of a tile.
export function relief(N, high, more, steep) {
  const h = new Float32Array(N * N), data = new Uint8Array(N * N * 4), byte = (v) => clamp(Math.round(v * 255), 0, 255);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = high(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (a, b) => h[((y + b + N) % N) * N + ((x + a + N) % N)], k = (y * N + x) * 4;
    data[k] = byte(more(x / N, y / N)); data[k + 1] = byte(at(0, 0));
    data[k + 2] = byte(0.5 - (at(1, 0) - at(-1, 0)) * steep); data[k + 3] = byte(0.5 - (at(0, 1) - at(0, -1)) * steep);
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
// Folded noise: 0 in the valleys, 1 along the ridges; more of it where it is high.
function folded(x, y, seed, octaves, px, py, less = 0.5) {
  let v = 0, amp = 0.56, on = 1;
  for (let k = 0, n = 1; k < octaves; k++, n *= 2, amp *= less) {
    let f = 1 - Math.min(1, Math.abs(noise(x * n, y * n, seed + k, px ? px * n : undefined, py ? py * n : undefined)) * 1.9); f *= f;
    v += amp * f * on; on = clamp(f * 1.6, 0.25, 1);
  }
  return v;
}

// Crags: r blotches, g height, b and a the way it slopes.
let picture = null;
export function cragMap() {
  return picture ||= relief(256, (x, y) => folded(x * 4, y * 4, 71, 5, 4, 4), (x, y) => {
    let v = 0.5, amp = 0.55;
    for (let k = 0, n = 4; k < 4; k++, n *= 2, amp *= 0.55) v += amp * noise(x * n, y * n, 91 + k, n);
    return v;
  }, 1.6);
}

const VERT = `attribute vec2 up; varying vec3 vAt, vSide; varying float vUp, vRound;
  void main() { vAt = position; vSide = normal; vUp = up.x; vRound = up.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
  uniform sampler2D uCrags; uniform vec3 uSun, uKey, uFlash; uniform float uFar, uDim, uNight, uSize; varying vec3 vAt, vSide; varying float vUp, vRound;
  void main() {
    vec3 d = normalize(vec3(vAt.x, 0.0, vAt.z)), side = normalize(vSide);
    float toSun = max(dot(d, normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
    // Its crags: laid on round the range, so that they stand up on its faces.
    vec2 at = vec2(vRound * uSize, vAt.y * 0.42 + length(vAt.xz) * 0.12);
    vec4 big = texture2D(uCrags, at / 620.0);
    at += (big.rg - 0.5) * vec2(150.0, 90.0);
    vec4 mid = texture2D(uCrags, vec2(at.x * 0.96 + at.y * 0.28, at.y * 0.96 - at.x * 0.28) / 262.0 + 0.2), small = texture2D(uCrags, vec2(at.x * 0.9 - at.y * 0.44, at.y * 0.9 + at.x * 0.44) / 97.0 + 0.4);
    vec2 slope = (big.ba - 0.5) * 1.3 + (mid.ba - 0.5) * 1.3 + (small.ba - 0.5) * 0.8;
    vec3 along = vec3(-d.z, 0.0, d.x), n = normalize(side + along * slope.x + vec3(0.0, 1.0, 0.0) * slope.y * 0.35);
    float snow = smoothstep(-0.02, 0.02, side.y * 1.05 + n.y * 0.2 + vUp * 0.22 + (0.5 - mid.g) * 0.3 + (0.5 - small.g) * 0.2 + (big.r - 0.5) * 0.25 - 0.92);
    vec3 stuff = mix(mix(vec3(0.085, 0.066, 0.085), vec3(0.15, 0.115, 0.125), big.g), vec3(0.72, 0.72, 0.78), snow);
    float sun = smoothstep(-0.02, 0.75, dot(n, uKey)), sky = 0.12 + 0.4 * max(n.y, 0.0) + 0.75 * pow(0.5 + 0.5 * dot(n, vec3(-uKey.z, 0.25, uKey.x)), 2.0);
    vec3 col = stuff * (vec3(1.55, 0.72, 0.42) * sun * (0.45 + 0.55 * smoothstep(0.1, 0.6, vUp)) + vec3(0.24, 0.215, 0.4) * sky);
    // Towards the sun, light along what stands up against it.
    float edge = pow(1.0 - abs(dot(side, d)), 3.0);
    col += vec3(1.1, 0.45, 0.16) * pow(toSun, 5.0) * edge * smoothstep(0.35, 0.9, vUp) * 0.5;
    vec3 haze = mix(vec3(0.2, 0.11, 0.16), vec3(0.62, 0.25, 0.13), pow(toSun, 4.0));
    float deep = clamp(uFar * (1.0 - 0.55 * vUp) + (1.0 - uFar) * (1.0 - smoothstep(0.0, 0.4, vUp)) * 0.75, 0.0, 1.0);
    col = mix(col, haze, deep);
    // By night: dark against the stars, the snow faint in their light and
    // lit up by a fireball's flash; the far range lost in the dark.
    if (uNight > 0.001) {
      vec3 dark = mix(vec3(0.005, 0.006, 0.011), vec3(0.027, 0.033, 0.057) + uFlash * 0.7, snow * (0.35 + 0.65 * sky)) * (0.45 + 0.55 * smoothstep(-0.4, 0.6, dot(n, normalize(vec3(uKey.x, 0.5, uKey.z)))));
      dark = mix(dark, vec3(0.02, 0.03, 0.058), clamp(uFar * (1.0 - 0.6 * vUp) + (1.0 - uFar) * (1.0 - smoothstep(0.0, 0.35, vUp)) * 0.7, 0.0, 1.0));
      col = mix(col, dark, uNight);
    }
    gl_FragColor = vec4(col * uDim, 1.0);
  }`;

// foot: the height they come up out of the cloud from. uniforms: uNight, uFlash, uDim.
export function buildPeaks({ foot, sun, uniforms }) {
  const root = new THREE.Group(), key = new THREE.Vector3(sun.x, 0.26, sun.z).normalize();
  // dist: where its crest stands. low, high: how high that is, over the foot.
  // size: how far from peak to peak.
  const range = (dist, low, high, far, seed, size) => {
    const N = 840, M = 32, near = dist - high * 0.95, back = dist + high * 0.7, pos = [], nor = [], up = [], index = [];
    const high1 = (x, z) => {
      const r = Math.hypot(x, z), t = r < dist ? (r - near) / (dist - near) : 1 - (r - dist) / (back - dist) * 0.8;
      const whole = noise(x / size * 0.31, z / size * 0.31, seed + 40) * 0.9 + 0.5, v = folded(x / size, z / size, seed, 6, undefined, undefined, 0.42);
      return foot - 60 + smooth(-0.05, 1.1, t) * (60 + low + (high - low) * 1.5 * (1 - Math.exp(-Math.pow(v, 1.3) * 0.95 * (0.55 + 0.75 * whole))));
    };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      // Closer together towards the crest, where they are seen against the sky.
      const q = j / M, k = q < 0.8 ? 1 - (1 - q / 0.8) ** 1.25 : 1 + (q - 0.8) / 0.2, r = k <= 1 ? near + (dist - near) * k : dist + (back - dist) * (k - 1);
      const a = i / N * TAU, x = r * Math.sin(a), z = -r * Math.cos(a), y = high1(x, z), e = size * 0.02;
      const nx = high1(x - e, z) - high1(x + e, z), nz = high1(x, z - e) - high1(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      pos.push(x, y, z); nor.push(nx / l, 2 * e / l, nz / l); up.push(clamp((y - foot) / (high * 0.8), 0, 1), a);
      if (i < N && j < M) { const b = j * (N + 1) + i; index.push(b, b + 1, b + N + 2, b, b + N + 2, b + N + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('up', new THREE.Float32BufferAttribute(up, 2)); g.setIndex(index);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      // The crags go round a whole number of times, so that they meet.
      uniforms: { ...uniforms, uSun: { value: sun }, uKey: { value: key }, uFar: { value: far }, uCrags: { value: cragMap() }, uSize: { value: Math.round(dist * TAU / 620) * 620 / TAU } },
      side: THREE.DoubleSide, fog: false, vertexShader: VERT, fragmentShader: FRAG,
    }));
    m.renderOrder = -6; m.frustumCulled = false;
    root.add(m);
  };
  range(3600, 120, 1250, 0.5, 71, 1700);
  range(2250, 40, 820, 0.1, 29, 1050);
  return root;
}
