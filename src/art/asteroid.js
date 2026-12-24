// asteroid.js — the asteroid of stage 6, wherever it is seen in the sky: over
// the dish once the shield is out (art/dish.js), and all the way up the climb
// (art/starfall.js). One rock, the same in both.
//
// What is drawn, from the back:
//   The fire: what it throws up behind it. It streams round the front of the
//     rock and back, white where it is pressed, breaking into tongues and smoke
//     as it goes, with pieces of the rock in it that trail their own.
//   The body: a broken rock, cut to flats, with craters. What faces the way it
//     is going has burnt through: cracks that glow, and between them the rock
//     red hot. The low sun catches one side of it. The ship is built into the
//     side towards the eye: a keel along it, ribs across, blocks and masts,
//     lit windows, red lamps, and the jets it is steered by.
//   The sheath: the thin fire in front of it, over the edge that leads.
//   The veil: over the dish, high thin cloud between it and the eye, lit by it.
//
// The body is a mesh, so that its outline is broken; its cracks, its grain and
// the ship's plates are worked out for each pixel, so that they are as sharp on
// a long lens as far off, and none is finer than a pixel. It lights itself (the
// place's lamps are not asked): it is far outside the air the place is in.
//
// Built about the eye, in the space of what it is put in: ROCK_DIR is where it
// is, and its size is an angle.

import * as THREE from 'three';

// Where the asteroid is in the sky, and how big it looks (its radius, in
// radians) with the mech at s on the path, `rim` its far rim: as the station
// first sees it, and growing all the way up the climb to fill the sky at the
// seam.
export const ROCK_DIR = new THREE.Vector3(-0.12, 0.8, -0.58).normalize();
export const ROCK_SEEN = 0.045, ROCK_GROW = 0.00081;
export const rockAngle = (s, rim) => ROCK_SEEN * Math.exp(ROCK_GROW * Math.max(0, s - rim));

const FAR = 2600;                                              // how far off the body stands
const SUN = new THREE.Vector3(0.78, -0.03, -0.62).normalize();
// Across the picture and up it, for an eye that looks at the rock; the way its
// fire streams on the picture; and the way it is going, which is what burns.
const ACROSS = new THREE.Vector3().crossVectors(ROCK_DIR, new THREE.Vector3(0, 1, 0)).normalize();
const UP = new THREE.Vector3().crossVectors(ACROSS, ROCK_DIR);
const LEAN = -0.3;
export const TAIL = new THREE.Vector3().addScaledVector(ACROSS, Math.sin(LEAN)).addScaledVector(UP, Math.cos(LEAN));
const SIDE = new THREE.Vector3().addScaledVector(ACROSS, Math.cos(LEAN)).addScaledVector(UP, -Math.sin(LEAN));
export const GOING = new THREE.Vector3().addScaledVector(TAIL, -0.86).addScaledVector(ROCK_DIR, -0.5).normalize();

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// --- The body's shape -----------------------------------------------------------------
const GRID = new Float32Array(32 * 32 * 32);
{ const r = seeded(4111); for (let i = 0; i < GRID.length; i++) GRID[i] = r(); }
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const at = (i, j, k) => GRID[((xi + i) & 31) | (((yi + j) & 31) << 5) | (((zi + k) & 31) << 10)];
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}
const STRETCH = new THREE.Vector3(1.16, 0.9, 1);

// How far out the rock is, d a direction: cut by planes, then worn, then hit.
// Hands back [how far, how deep it is in a hollow, -1..1].
function shaper() {
  const rnd = seeded(977);
  const dir = () => { const z = rnd() * 2 - 1, a = rnd() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };
  const planes = Array.from({ length: 15 }, () => [...dir(), 0.84 + rnd() * 0.2]);
  const pits = Array.from({ length: 74 }, (_, i) => [...dir(), i < 5 ? 0.24 + rnd() * 0.16 : 0.035 + 0.13 * rnd() ** 2.2]);
  return (x, y, z) => {
    let cut = Math.exp(-1.12 * 11);
    for (const p of planes) { const c = x * p[0] + y * p[1] + z * p[2]; if (c > 0.2) cut += Math.exp(-p[3] / c * 11); }
    const base = -Math.log(cut) / 11;
    let wear = 0.075 * noise(x * 1.7 + 3, y * 1.7, z * 1.7);
    let a = 0.055, f = 3.4;
    for (let i = 0; i < 5; i++) { wear += a * (0.45 - Math.abs(noise(x * f + i * 9, y * f, z * f))); a *= 0.52; f *= 2.13; }
    let hollow = 0;
    for (const p of pits) {
      const c = x * p[0] + y * p[1] + z * p[2];
      if (c < 0.9) continue;
      const k = Math.acos(Math.min(1, c)) / p[3];
      if (k > 1.6) continue;
      const bowl = k < 1 ? (k * k - 1) * 0.24 : 0, lip = 0.075 * Math.exp(-(((k - 1) / 0.2) ** 2));
      hollow += (bowl + lip) * p[3];
    }
    return [base + wear + hollow, Math.max(-1, Math.min(1, wear * 7 + hollow * 16))];
  };
}

// A ball made of a cube's six faces, N squares to an edge, its corners shared.
function rockShape(N, shape, out) {
  const seen = new Map(), at = (i, j, k) => {
    const key = (i * (N + 1) + j) * (N + 1) + k;
    let n = seen.get(key);
    if (n !== undefined) return n;
    const even = (v) => Math.tan((v / N * 2 - 1) * Math.PI / 4), x = even(i), y = even(j), z = even(k), l = Math.hypot(x, y, z);
    const [r, h] = shape(x / l, y / l, z / l);
    n = out.pos.length / 3;
    out.pos.push(x / l * r * STRETCH.x, y / l * r * STRETCH.y, z / l * r * STRETCH.z); out.kind.push(0, h, 0, 0);
    seen.set(key, n);
    return n;
  };
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) for (const f of [0, N]) {
    const quad = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]];
    for (let axis = 0; axis < 3; axis++) {
      const q = quad.map(([u, v]) => (axis === 0 ? at(f, u, v) : axis === 1 ? at(v, f, u) : at(u, v, f)));
      if (f) out.index.push(q[0], q[1], q[2], q[0], q[2], q[3]); else out.index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
}

// The ship, laid over the rock on the side towards the eye. Every box stands on
// the rock where it is, and is turned to the ship's own two ways (along the
// keel, across it), so that it is one thing and not a scatter.
function shipShape(shape, out) {
  const rnd = seeded(83), face = ROCK_DIR.clone().negate();
  const along = new THREE.Vector3().addScaledVector(ACROSS, Math.cos(0.42)).addScaledVector(UP, Math.sin(0.42)), over = new THREE.Vector3().crossVectors(face, along);
  const d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  const FACES = [[0, 1, 2, 1, 1], [0, 1, 2, -1, 1], [1, 2, 0, 1, 1], [1, 2, 0, -1, 1], [2, 0, 1, 1, 1]];        // (no underside: it is in the rock)
  // a, b: where, in radians along and across; hu, hv: half its size; from, to: how far out of the rock.
  const box = (a, b, hu, hv, from, to, kind = 1) => {
    d.copy(face).addScaledVector(along, Math.tan(a)).addScaledVector(over, Math.tan(b)).normalize();
    v.crossVectors(d, along).normalize(); u.crossVectors(v, d);
    const r = shape(d.x, d.y, d.z)[0], half = [hu, hv, (to - from) / 2], mid = r + (from + to) / 2, tone = rnd();
    const axes = [u, v, d];
    for (const [i, j, k, side] of FACES) {
      const base = out.pos.length / 3, n = axes[k];
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.copy(d).multiplyScalar(mid).addScaledVector(axes[i], e * half[i]).addScaledVector(axes[j], f * half[j]).addScaledVector(n, side * half[k]).multiply(STRETCH);
        out.pos.push(p.x, p.y, p.z); out.kind.push(kind, tone, e * half[i], f * half[j]);
        out.flat.push([base, n.x * side, n.y * side, n.z * side]);
      }
      if (side > 0) out.index.push(base, base + 1, base + 2, base, base + 2, base + 3); else out.index.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  };
  const REACH = 0.62;
  // The keel: length after length of it, broader and higher in the middle.
  for (let i = -7; i <= 7; i++) {
    const a = i / 7 * REACH, k = Math.sqrt(Math.max(0.04, 1 - (i / 8) ** 2)), wide = 0.075 * k * (0.8 + 0.4 * rnd());
    box(a, 0, REACH / 7 * 0.47, wide, -0.08, 0.035 + 0.03 * k);
    box(a + 0.01, 0, REACH / 7 * 0.33, wide * 0.6, 0, 0.055 + 0.045 * k);
    // Ribs, out either side and stepping down into the rock.
    if (i % 2 === 0) for (const s of [-1, 1]) {
      const long = (0.13 + 0.24 * rnd()) * k;
      for (let j = 0; j < 4; j++) box(a, s * (wide + long * (j + 0.5) / 4), 0.021 - j * 0.003, long / 8 * 1.04, -0.08, 0.034 - j * 0.007);
      box(a, s * (wide + long), 0.03, 0.018, -0.08, 0.03);
      box(a, s * (wide + long), 0.004, 0.004, 0.03, 0.036, 2);
    }
  }
  // What stands on them: blocks big and small, and between the ribs bays let into the rock.
  for (let i = 0; i < 230; i++) {
    const a = (rnd() * 2 - 1) * REACH, k = Math.sqrt(Math.max(0.05, 1 - (a / REACH) ** 2)), near = rnd() < 0.55;
    const b = near ? (rnd() * 2 - 1) * 0.075 * k : (rnd() * 2 - 1) * 0.3 * k, s = 0.006 + 0.022 * rnd() ** 2.4;
    box(a, b, s * (0.6 + rnd() * 1.6), s * (0.6 + rnd()), -0.05, (near ? 0.07 : 0.012) + s * (0.4 + 1.2 * rnd()));
  }
  // Masts, with a lamp on each.
  for (let i = 0; i < 26; i++) {
    const a = (rnd() * 2 - 1) * REACH * 0.95, b = (rnd() * 2 - 1) * 0.16, h = 0.09 + 0.08 * rnd() ** 2;
    box(a, b, 0.0028, 0.0028, 0, h); box(a, b, 0.0045, 0.0045, h, h + 0.007, 2);
  }
  // The jets, at one end of the keel: four mouths, burning.
  for (const [a, b] of [[0.7, -0.045], [0.7, 0.045], [0.76, -0.03], [0.76, 0.03]]) { box(a, b, 0.026, 0.026, -0.06, 0.06); box(a, b, 0.017, 0.017, 0.06, 0.064, 3); }
}

let made = null;
function bodyShape() {
  if (made) return made;
  const out = { pos: [], kind: [], index: [], flat: [] }, shape = shaper();
  rockShape(96, shape, out);
  shipShape(shape, out);
  made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  made.setAttribute('kind', new THREE.Float32BufferAttribute(out.kind, 4));
  made.setIndex(out.index);
  made.computeVertexNormals();
  for (const [base, x, y, z] of out.flat) made.attributes.normal.setXYZ(base + 0, x, y, z);
  // (each of a box's faces has four corners of its own, laid down one after another)
  const n = made.attributes.normal, first = out.flat.length ? out.flat[0][0] : 0;
  for (let i = 0; i < out.flat.length; i++) { const [, x, y, z] = out.flat[i]; n.setXYZ(first + i, x, y, z); }
  return made;
}

// --- The shaders ----------------------------------------------------------------------
export const EMBER_GL = `
  // The colour of what is that hot: 0 nothing, 0.4 a dull red, 1 orange, 2 white.
  vec3 ember(float t) { t = max(t, 0.0); return vec3(1.9, 0.44, 0.07) * t * t / (0.35 + t) * 1.35 + vec3(1.2, 1.5, 1.35) * pow(max(t - 0.75, 0.0), 2.0); }
`;
const BODY_VERT = `
  attribute vec4 kind; varying vec3 vAt, vN; varying vec4 vKind;
  void main() { vAt = position; vN = normal; vKind = kind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BODY_FRAG = `
  uniform vec3 uDir, uGoing, uSun, uAir; uniform float uFar, uTime, uFade, uHaze, uDark;
  varying vec3 vAt, vN; varying vec4 vKind;
  float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  // Noise, 0..1, and which way it rises.
  vec4 rise(vec3 x) {
    vec3 i = floor(x), w = fract(x), u = w * w * (3.0 - 2.0 * w), du = 6.0 * w * (1.0 - w);
    float a = hash(i), b = hash(i + vec3(1, 0, 0)), c = hash(i + vec3(0, 1, 0)), d = hash(i + vec3(1, 1, 0));
    float e = hash(i + vec3(0, 0, 1)), f = hash(i + vec3(1, 0, 1)), g = hash(i + vec3(0, 1, 1)), h = hash(i + vec3(1, 1, 1));
    float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f, k7 = -a + b + c - d + e - f - g + h;
    return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
      du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
  }
  ${EMBER_GL}
  // A crack where the noise crosses its middle: as wide all along, and no finer than a pixel.
  float crack(vec4 n, float f, float wide, float px) {
    float off = abs(n.x - 0.5) / (length(n.yzw) * f + 0.35 * f), w = max(wide, px * 0.8);
    return exp(-off / w) * wide / w;
  }
  void main() {
    vec3 p = vAt, n = normalize(vN), eye = normalize(p + uDir * uFar);
    float px = length(fwidth(p));
    vec3 q = normalize(p);
    float lead = dot(q, uGoing);
    vec3 col; float sunny = max(dot(n, uSun), 0.0);
    if (vKind.x < 0.5) {
      // Rock: its grain, finer the nearer it is.
      vec3 g = vec3(0.0); float tone = 0.0, f = 7.0, a = 0.62;
      for (int i = 0; i < 5; i++) {
        float k = 1.0 - smoothstep(0.3, 0.9, f * px);
        if (k <= 0.0) break;
        vec4 r = rise(p * f + float(i) * 7.3);
        g += r.yzw * a * k; tone += (r.x - 0.5) * a * k; f *= 2.13; a *= 0.7;
      }
      vec3 m = normalize(n - (g - n * dot(g, n)) * 0.62);
      float deep = vKind.y, open = clamp(0.72 + 0.5 * deep, 0.25, 1.15);
      vec3 paint = mix(vec3(0.15, 0.135, 0.13), vec3(0.33, 0.285, 0.26), clamp(0.5 + 0.7 * tone + 0.35 * deep, 0.0, 1.0));
      // The sun, low at one side; the world's glow from below; the sky's from everywhere.
      col = paint * open * (vec3(3.1, 2.35, 1.75) * max(dot(m, uSun), 0.0) * smoothstep(-0.05, 0.25, dot(n, uSun))
        + vec3(0.2, 0.105, 0.115) * (0.5 - 0.5 * m.y) + vec3(0.035, 0.045, 0.09));
      // The fire's own light on what it runs over.
      float edge = pow(1.0 - clamp(-dot(m, eye), 0.0, 1.0), 2.0);
      col += paint * vec3(5.2, 1.5, 0.34) * smoothstep(-0.2, 0.9, dot(m, uGoing)) * (0.1 + 1.3 * edge) * smoothstep(-0.6, 0.6, lead);
      // Burnt through: cracks, and near the front the rock itself.
      vec4 big = rise(p * 2.1 + 5.0);
      vec3 w = p + (big.yzw) * 0.07;
      float hot = lead + (big.x - 0.5) * 0.7;
      vec4 c1 = rise(w * 3.3 + 1.7), c2 = rise(w * 7.9 + 4.1), c3 = rise(w * 19.0 + 9.2);
      float h1 = smoothstep(0.0, 0.95, hot), h2 = smoothstep(0.3, 1.05, hot), h3 = smoothstep(0.6, 1.15, hot);
      float t = crack(c1, 3.3, 0.0075, px) * h1 * 1.5 + crack(c2, 7.9, 0.004, px) * h2 * 1.25 + crack(c3, 19.0, 0.002, px) * h3 * 1.1;
      t += crack(c1, 3.3, 0.034, px) * h1 * 0.34 + crack(c2, 7.9, 0.017, px) * h2 * 0.24;
      t += h3 * (0.2 + 0.8 * smoothstep(0.3, 0.75, c2.x)) * (0.6 - 0.35 * deep) * 0.75;
      t *= 0.88 + 0.12 * sin(uTime * 1.9 + big.x * 23.0 + c1.x * 11.0);
      col += ember(t);
    } else if (vKind.x < 1.5) {
      // The ship: plates, each its own tone, seams between them, and windows in rows.
      vec2 at = vKind.zw + vKind.y * 3.0; float tone = 0.0, seam = 0.0;
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 0.017 : 0.0052, far = 1.0 - smoothstep(0.15, 0.6, px / s);
        vec2 c = at / (s * vec2(1.0, 0.62)), id = floor(c), e = abs(fract(c) - 0.5);
        float own = hash(vec3(id, 3.0 + float(i)));
        tone += (own - 0.5) * (i == 0 ? 0.7 : 0.35) * far;
        // (The small plates are only on some of the large ones.)
        seam = max(seam, smoothstep(0.5 - 0.03 - px / s, 0.5, max(e.x, e.y)) * far * (i == 0 ? 0.5 : 0.35 * step(0.55, hash(vec3(floor(at / (0.017 * vec2(1.0, 0.62))), 6.0)))));
      }
      vec3 paint = vec3(0.15, 0.148, 0.165) * (0.75 + 0.5 * vKind.y + tone) * (1.0 - seam);
      col = paint * (vec3(3.1, 2.35, 1.75) * sunny + vec3(0.26, 0.135, 0.135) * (0.5 - 0.5 * n.y) + vec3(0.045, 0.055, 0.105));
      col += paint * vec3(2.6, 0.72, 0.16) * smoothstep(0.1, 1.0, dot(n, uGoing)) * smoothstep(0.0, 1.0, lead);
      vec2 wc = at / vec2(0.0036, 0.0052), wi = floor(wc), we = abs(fract(wc) - 0.5);
      float lit = step(0.9, hash(vec3(wi, 9.0))) * step(0.45, hash(vec3(floor(at / 0.02), 5.0))), near = 1.0 - smoothstep(0.35, 1.1, px / 0.0036);
      float pane = (1.0 - smoothstep(0.22, 0.34, we.x)) * (1.0 - smoothstep(0.14, 0.26, we.y));
      col += vec3(2.6, 1.55, 0.75) * mix(0.012, lit * pane, near);
    } else if (vKind.x < 2.5) col = vec3(3.6, 0.3, 0.14) * (0.55 + 0.45 * sin(uTime * 2.6 + vKind.y * 40.0));
    else col = vec3(2.4, 3.2, 4.6) * (0.85 + 0.15 * sin(uTime * 31.0 + vKind.y * 9.0));
    // What air there is between, in front of it: the sky's colour over its dark side.
    gl_FragColor = vec4(mix(col * uDark, uAir, uHaze), uFade);
  }`;

// The fire, on a sheet square to the way to the rock: vAt is where, the rock's
// radius 1, y the way the fire streams. The lines it streams along are the
// curves with one focus that open that way, the one through the rock's front
// and sides its outer edge: \`shell\` says which curve, \`along\` how far down it.
const FIRE_VERT = `
  uniform vec3 uDir, uSide, uTail; uniform float uSize; varying vec2 vAt;
  void main() {
    vAt = position.xy;
    vec4 at = projectionMatrix * vec4(mat3(modelViewMatrix) * (uDir + (uSide * position.x + uTail * position.y) * uSize) * 1000.0, 1.0);
    #ifdef FRONT
      // Over the body, and behind everything nearer than it.
      at.z = at.w * -projectionMatrix[2][2] - projectionMatrix[3][2] * at.w / -1500.0;
    #else
      at.z = at.w * 0.999999;
    #endif
    gl_Position = at;
  }`;
const FIRE_FRAG = `
  uniform float uTime, uFade, uBurn; varying vec2 vAt;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return v / 0.9375; }
  ${EMBER_GL}
  void main() {
    vec2 at = vAt;
    float Y = at.y + 0.72, r = length(vec2(at.x, Y));
    float shell = sqrt(max(r - Y, 0.0)), along = sqrt(max(r + Y, 0.0)), off = shell - 0.8;
    #ifdef FRONT
      if (off > 0.2 || along > 2.6) discard;
    #else
      if (off > 1.1) discard;
    #endif
    // Which streak it is in, and how far back: torn sideways more the further back.
    float u = at.x / (0.35 + along), torn = smoothstep(0.7, 4.4, along);
    float roll = fbm(vec2(u * 4.0 + 7.0, along * 1.5 - uTime * 0.6));
    float side = u + (roll - 0.5) * 0.2 * torn;
    float streak = fbm(vec2(side * 13.0, along * 0.95 - uTime * 1.3)), fine = fbm(vec2(side * 38.0 + 4.0, along * 1.7 - uTime * 2.4));
    // Pressed thin at its outer edge, ragged and filling in behind.
    float ragged = off + (streak - 0.5) * (0.06 + 0.34 * torn) + (fine - 0.5) * (0.05 + 0.08 * torn);
    float outer = 1.0 - smoothstep(-0.03, 0.04 + 0.1 * torn, ragged);
    float skin = exp(-pow(ragged / (0.05 + 0.07 * torn), 2.0)), within = outer * exp(ragged * mix(1.6, 0.7, torn));
    float gone = exp(-max(Y - 0.4, 0.0) / 4.6) * (1.0 - smoothstep(10.0, 15.0, at.y));
    float comb = streak * 0.6 + fine * 0.4, thick = mix(0.35 + comb, smoothstep(0.4, 0.68, comb) * 1.35, torn);
    #ifdef FRONT
      float over = 1.0 - smoothstep(0.5, 2.4, along);
      gl_FragColor = vec4(ember((skin * 0.75 + within * 0.2) * thick * over) * uFade * uBurn, 0.0);
    #else
      float heat = (skin * 1.15 * exp(-along * 0.38) + within * 1.05 * exp(-along * 0.3)) * thick;
      vec3 col = ember(heat * 1.3) * gone;
      float cover = max(clamp(within * thick * 1.2, 0.0, 1.0), outer * 0.8) * gone;
      // Smoke, once the fire is out of it: brown, lit from the front.
      float smoke = outer * smoothstep(1.4, 3.6, along) * smoothstep(0.25, 0.7, roll * 0.55 + streak * 0.55) * gone;
      col += (vec3(0.11, 0.045, 0.03) * smoke * (0.5 + streak) + vec3(0.24, 0.07, 0.022) * outer * (0.6 + 0.8 * roll) * gone); cover = max(cover, smoke * 0.85);
      // Pieces come off it: each a hot point with a tail of its own, falling behind.
      for (int i = 0; i < 13; i++) {
        float k = float(i), life = fract(hash(vec2(k, 3.0)) + uTime * (0.018 + 0.02 * hash(vec2(k, 5.0)))), big = 0.35 + hash(vec2(k, 8.0));
        float y0 = -0.5 + 11.0 * life * life, x0 = (hash(vec2(k, 1.0)) * 2.0 - 1.0) * (0.95 + 0.42 * sqrt(max(y0 + 0.8, 0.0)));
        vec2 to = at - vec2(x0, y0);
        float w = 0.02 * big, tail = exp(-abs(to.x) / (w * (0.7 + max(to.y, 0.0) * 0.9))) * exp(-max(to.y, 0.0) / (0.75 * big)) * smoothstep(-w, w, to.y);
        float on = smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.55, 1.0, life));
        col += ember((tail * 0.8 + exp(-dot(to, to) / (w * w)) * 1.5) * on * big);
      }
      // What light it throws on the thin air about it.
      float near = length(at / vec2(1.16, 0.95));
      col += (vec3(0.42, 0.12, 0.03) * exp(-max(near - 1.0, 0.0) * 3.2) + vec3(0.1, 0.03, 0.012) * exp(-max(near - 1.0, 0.0) * 0.9)) * (1.0 - smoothstep(0.3, 1.1, off));
      gl_FragColor = vec4(col, cover) * uFade * uBurn;
    #endif
  }`;

// High thin cloud in front of it, over the dish: lit from behind by the fire.
const VEIL_FRAG = FIRE_FRAG.slice(0, FIRE_FRAG.indexOf('  void main() {')).replace('uFade, uBurn;', 'uFade, uVeil;') + `
  void main() {
    // (On a slant, and drawn out along it.)
    vec2 p = mat2(0.96, 0.28, -0.28, 0.96) * vAt; p = vec2(p.x * 0.3 + uTime * 0.012, p.y * 1.15);
    p.y += (fbm(p * vec2(1.6, 0.5)) - 0.5) * 1.3;
    float sheet = fbm(p * vec2(1.0, 1.3) + 11.0), wisp = fbm(p * vec2(3.4, 7.0) + 3.0);
    float thick = smoothstep(0.5, 0.86, sheet * 0.68 + wisp * 0.4) * (1.0 - smoothstep(4.0, 8.5, length(vAt * vec2(0.8, 1.0))));
    float near = length(vAt / vec2(1.16, 0.95) - vec2(0.0, -0.25));
    vec3 col = vec3(0.075, 0.045, 0.085) + ember(1.05 * exp(-max(near - 0.55, 0.0) * 0.75)) * (0.35 + wisp);
    // Hardly any of it over the rock itself, or it would be banded with it.
    thick *= mix(0.03, 0.68, smoothstep(0.92, 1.6, length(vAt / vec2(1.16, 0.95)))) * mix(1.0, 0.45, smoothstep(0.4, 3.0, vAt.y));
    gl_FragColor = vec4(col, 0.8) * thick * uFade * uVeil;
  }`;

// How long it has burnt: one clock, so that it does not jump where one place
// hands it over to the next.
let burnt = 0;

export function buildAsteroid() {
  const root = new THREE.Group();
  root.visible = false;
  const U = {
    uDir: { value: ROCK_DIR }, uSide: { value: SIDE }, uTail: { value: TAIL }, uGoing: { value: GOING }, uSun: { value: SUN },
    uTime: { value: 0 }, uFade: { value: 1 }, uFar: { value: 20 }, uSize: { value: ROCK_SEEN }, uAir: { value: new THREE.Color() }, uHaze: { value: 0 }, uDark: { value: 1 }, uBurn: { value: 1 }, uVeil: { value: 0 },
  };
  const sheet = (geo, order, fragmentShader, defines) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: U, vertexShader: FIRE_VERT, fragmentShader, defines,
      transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    m.frustumCulled = false; m.renderOrder = order; root.add(m);
    return m;
  };
  sheet(new THREE.PlaneGeometry(18, 20, 4, 4).translate(0, 6.6, 0), -9, FIRE_FRAG, {});
  const body = new THREE.Mesh(bodyShape(), new THREE.ShaderMaterial({ uniforms: U, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, transparent: true, fog: false }));
  body.frustumCulled = false; body.renderOrder = -8; root.add(body);
  sheet(new THREE.PlaneGeometry(4, 5).translate(0, 0.4, 0), -7, FIRE_FRAG, { FRONT: 1 });
  const veil = sheet(new THREE.PlaneGeometry(22, 18, 4, 4), -6, VEIL_FRAG, { FRONT: 1 });

  // eye: where the eye is, in the space this is in; angle: how big it looks (its
  // radius, in radians); fade 0..1; air and haze: the sky's colour (or its own
  // smoke's) in front of it, and how much; dark: how far its light is let down;
  // burn: how much of its fire is to be seen; veil: how much cloud is before it.
  function frame({ eye, angle, fade = 1, dt, air = null, haze = 0, dark = 1, burn = 1, veil: cloud = 0 }) {
    root.visible = fade > 0.002;
    if (!root.visible) return;
    burnt = (burnt + dt) % 3600;
    U.uTime.value = burnt; U.uFade.value = fade; U.uFar.value = 1 / Math.sin(angle); U.uSize.value = Math.tan(Math.min(angle, 1.35));
    U.uHaze.value = haze; U.uDark.value = dark; U.uBurn.value = burn; U.uVeil.value = cloud; veil.visible = cloud > 0; if (air) U.uAir.value.copy(air);
    body.position.copy(eye).addScaledVector(ROCK_DIR, FAR); body.scale.setScalar(FAR * Math.sin(angle));
  }
  return { root, body, frame };
}
