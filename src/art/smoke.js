// smoke.js — fire and smoke: the second kind of particle, beside the light of
// fx.js. A puff covers what is behind it. It is lit by the place (the key
// light and its shadow, the light from all round as the probe has it, the lamps
// of lamps.js), and thins out where it meets something solid, so that it is
// never seen to be a card.
//
// A puff is a ball that faces the camera. What it is made of is read from one
// block of noise (billows), at the place on the ball that is looked at, so it
// turns as the camera goes round it. As it ages it is eaten away from its
// hollows out, and keeps a clear edge to the last: it never fades to a blur.
// Hot, it glows, longest in its hollows; cold, it is smoke, and hangs there.
//
// Puffs are drawn in a layer of their own (LAYER.UNDER in gbuffer.js), after
// the solids and before all that is light: a shot, a mark, a lock and the
// reticle are always over them. Close to the camera, as far as the mech and a
// little beyond, they thin out to nothing: they never stand before the mech.
//
// How many there may be is the tier's (`puffs` in quality.js): the low tier
// has fewer to a blast, each a little bigger.

import * as THREE from 'three';
import { LAMP_GL, LAMPS } from './lamps.js';

const MAX = 360, N = 64;       // puffs at once on any tier; the noise's points to a side

// What the passes tell of the place (post.js writes these), for whatever is
// drawn under the light: this and marks.js.
const value = (v = null) => ({ value: v });
export const PLACE = {
  tFar: value(), tSurface: value(), tWide: value(), tEnv: value(),
  uEye: value(new THREE.Vector4()), uSize: value(new THREE.Vector4()), uWorld: value(new THREE.Matrix3()), uAt: value(new THREE.Vector3()), uToWide: value(new THREE.Matrix4()),
  uKey: value(new THREE.Vector3()), uSun: value(new THREE.Color()), uShade: value(1), uTint: value(new THREE.Vector4(1, 1, 1, 0)), uEnv: value(1), uEnvTop: value(1),
  uFog: value(new THREE.Color()), uFogged: value(new THREE.Vector2(1e6, 2e6)), uClear: value(new THREE.Vector2(12, 28)),
};
// What the tier allows, and whether there is anything to draw at all.
export const UNDER = { puffs: MAX, lamps: 8, marks: 48, any: false };

// --- The noise -----------------------------------------------------------------
// Billows (Worley noise, turned over) of three sizes, and which way they rise,
// in a block that goes on for ever. Made once, on the CPU.
function billows() {
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const sum = new Float32Array(N * N * N);
  for (const [cells, share] of [[4, 0.58], [8, 0.29], [16, 0.13]]) {
    const w = N / cells, near = new Float32Array(N * N * N).fill(1e9);
    // Each cell's one point, and round it every place it could be the nearest to.
    for (let c = 0; c < cells ** 3; c++) {
      const px = (c % cells + rnd()) * w, py = (Math.floor(c / cells) % cells + rnd()) * w, pz = (Math.floor(c / cells / cells) + rnd()) * w, R = w * 1.3;
      for (let z = Math.ceil(pz - R); z <= pz + R; z++) for (let y = Math.ceil(py - R); y <= py + R; y++) {
        const yz = (z - pz) ** 2 + (y - py) ** 2, row = ((z & N - 1) * N + (y & N - 1)) * N;
        for (let x = Math.ceil(px - R); x <= px + R; x++) { const d = yz + (x - px) ** 2, i = row + (x & N - 1); if (d < near[i]) near[i] = d; }
      }
    }
    for (let i = 0; i < near.length; i++) sum[i] += share * Math.max(0, 1 - near[i] / (w * w * 0.9));
  }
  const data = new Uint8Array(sum.length * 4), at = (x, y, z) => sum[((z & N - 1) * N + (y & N - 1)) * N + (x & N - 1)];
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    data[i] = 255 * at(x, y, z);
    data[i + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, 4 * (at(x + 1, y, z) - at(x - 1, y, z))));
    data[i + 2] = 127.5 + 127.5 * Math.max(-1, Math.min(1, 4 * (at(x, y + 1, z) - at(x, y - 1, z))));
    data[i + 3] = 127.5 + 127.5 * Math.max(-1, Math.min(1, 4 * (at(x, y, z + 1) - at(x, y, z - 1))));
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
let noise = null;
export const BILLOWS = () => (noise ||= billows());

// Fire by its heat, 0 to 1: dull red, orange, yellow, near white.
export const FIRE_GL = `
  vec3 fire(float t) {
    t = clamp(t, 0.0, 1.0);
    return vec3(5.2, 0.5, 0.05) * smoothstep(0.02, 0.55, t) * t + vec3(1.8, 3.0, 0.35) * smoothstep(0.35, 0.95, t) + vec3(1.2, 2.2, 2.6) * smoothstep(0.78, 1.0, t);
  }
`;

const VERT = `
  in vec4 aAt, aHow, aFrom; in vec3 aSkin;
  uniform vec3 uKey, uSun; uniform vec4 uTint; uniform mat4 uToWide; uniform mat3 uWorld; uniform float uShade; uniform vec2 uFogged, uClear; uniform highp sampler2D tWide;
  out vec2 vAt; out vec3 vSkin, vSun, vLamp; flat out vec3 vSeed; out float vZ, vFog; flat out vec4 vHow; flat out vec4 vFrom; flat out float vOld, vGlint, vSize;
  ${LAMP_GL}
  void main() {
    vec3 c = (viewMatrix * vec4(aAt.xyz, 1.0)).xyz;
    // Right before the camera there is none of it, nor before the mech.
    float clear = smoothstep(uClear.x, uClear.y, -c.z);
    vAt = position.xy * 2.0; vZ = -c.z; vHow = aHow; vSkin = aSkin * uTint.rgb; vFrom = aFrom; vSize = aAt.w;
    vOld = clamp(vHow.x + 0.22, 0.0, 1.0); vHow.x += 1.0 - clear; vGlint = pow(max(dot(normalize(c), uKey), 0.0), 5.0);
    vSeed = fract(vec3(aHow.w, aHow.w * 7.31, aHow.w * 13.7));
    vFog = clamp((vZ - uFogged.x) / (uFogged.y - uFogged.x), 0.0, 1.0);
    // How much of the key light gets to it: a few looks, over its own width.
    float lit = 0.0;
    for (int i = 0; i < 5; i++) {
      float a = float(i) * 2.4; vec3 q = (uToWide * vec4(c + vec3(cos(a), sin(a), 0.0) * aAt.w * 0.22 * float(i), 1.0)).xyz, e = min(q, 1.0 - q);
      lit += min(e.x, min(e.y, e.z)) < 0.0 ? 1.0 : step(q.z - 0.002, textureLod(tWide, q.xy, 0.0).x);
    }
    vSun = uSun * mix(1.0, lit / 5.0, uShade);
    vLamp = lampsAt(c + vec3(vAt * aAt.w * 0.7, 0.0), normalize(vec3(vAt, 0.8)));
    vLamp /= 1.0 + max(vLamp.r, max(vLamp.g, vLamp.b)) * 0.55;      // in the middle of its own blast it is lit, not white
    // The card itself stands at the front of the ball, the same size to the eye:
    // at its middle, the floor or a wall would cut it off in a straight line.
    c.xy += vAt * aAt.w; c *= max(0.2, 1.0 - aAt.w * 0.6 / vZ);
    gl_Position = vHow.y > 0.003 && clear > 0.0 ? projectionMatrix * vec4(c, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const FRAG = `
  precision highp sampler3D; precision highp samplerCube;
  uniform highp sampler2D tFar; uniform sampler3D tNoise; uniform samplerCube tEnv; uniform mat3 uWorld; uniform vec3 uKey, uFog; uniform vec4 uTint; uniform float uEnv, uEnvTop;
  in vec2 vAt; in vec3 vSkin, vSun, vLamp; flat in vec3 vSeed; in float vZ, vFog; flat in vec4 vHow; flat in vec4 vFrom; flat in float vOld, vGlint, vSize;
  out highp vec4 pic;
  ${FIRE_GL}
  void main() {
    float r2 = dot(vAt, vAt);
    if (r2 >= 1.0) discard;
    float size = vSize, bulge = sqrt(1.0 - r2);
    // The place on the ball looked at, in the world, and what is there.
    vec3 q = vec3(vAt, bulge), w = uWorld * q;
    vec4 k = texture(tNoise, w * 0.36 * vFrom.w + vSeed);
    // A big one close to has a finer grain in it as well, or it would be a blur.
    float grain = clamp(size / vZ / vFrom.w * 6.0 - 0.6, 0.0, 1.0);
    if (grain > 0.0) k += (texture(tNoise, w * 1.31 * vFrom.w - vSeed) - vec4(0.42, 0.5, 0.5, 0.5)) * vec4(0.5, 0.75, 0.75, 0.75) * grain;
    float body = clamp(k.x * 1.25, 0.0, 1.0), thick = 1.0 - r2 - (1.0 - body) * 0.95 - vHow.x;
    float cover = smoothstep(0.0, mix(0.14, 0.42, vOld), thick) * vHow.y;
    if (cover < 0.004) discard;
    // Soft where it meets what is solid.
    float far = texelFetch(tFar, ivec2(gl_FragCoord.xy), 0).x;
    cover *= clamp((far - vZ + bulge * size * 0.35) / (size * 0.55), 0.0, 1.0);
    vec3 n = normalize(w + vFrom.xyz * 0.6 - (k.yzw * 2.0 - 1.0) * 1.2);
    float sun = clamp(dot(n * uWorld, uKey) * 0.62 + 0.38, 0.0, 1.0), hollow = mix(0.14, 1.1, smoothstep(0.2, 0.85, body));
    // Turned in towards the middle of its cloud, it is in the shade of the rest.
    float open = 1.0 - 0.5 * max(0.0, length(vFrom.xyz) * 0.5 - dot(w, vFrom.xyz) * 0.5);
    vec3 light = vSun * (0.03 + sun * sun * 0.66 + vGlint * smoothstep(0.5, 0.0, thick) * 0.3) + textureLod(tEnv, n, uEnvTop).rgb * uEnv * 1.35 * open;
    light = mix(light, vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), uTint.a);
    vec3 col = vSkin * hollow * (light + vLamp);
    // Hot, it glows; the billows go dark first, and the hollows last.
    float heat = vHow.z;
    if (heat > 0.0) col += fire(heat * (1.25 - 0.35 * r2) - (body - 0.4) * 0.85 * smoothstep(1.05, 0.5, heat));
    pic = vec4(mix(col, uFog, vFog * 0.7) * cover, cover);
  }`;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const V = new THREE.Vector3(), D = new THREE.Vector3(), C = new THREE.Vector3(), AHEAD = new THREE.Vector3();
const R = () => Math.random() * 2 - 1;
const dir = (out) => { do out.set(R(), R(), R()); while (out.lengthSq() > 1 || out.lengthSq() < 0.01); return out.normalize(); };

// The colour of smoke itself: soot, and what it thins to.
export const SOOT = new THREE.Color(0.2, 0.172, 0.15), ASH = new THREE.Color(0.46, 0.43, 0.4);

export function createSmoke(scene) {
  const geo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1);
  geo.index = plane.index; geo.setAttribute('position', plane.attributes.position);
  const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const aAt = attr('aAt', 4);         // where, and how big
  const aHow = attr('aHow', 4);       // how far eaten away, how much it covers, its heat, and its own number
  const aFrom = attr('aFrom', 4);     // which way out of its cloud it lies, and how fine its billows are
  const aSkin = attr('aSkin', 3);
  geo.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...PLACE, ...LAMPS, tNoise: { value: BILLOWS() } }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false,
  });
  material.userData.under = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.name = 'smoke';      // after all else in its layer
  scene.add(mesh);

  const live = [];
  // o: { p, v (Vector3s), size, grow (how many times as big it gets), life, heat
  //      (0..1.2 at first), cool (seconds until it is cold), skin (its colour),
  //      drag, rise, cover, wait (seconds before it is there), from (which way
  //      out of its cloud it lies) }
  function puff(o) {
    if (live.length >= UNDER.puffs) live.shift();
    const skin = o.skin || SOOT;
    live.push({
      x: o.p.x, y: o.p.y, z: o.p.z, vx: o.v ? o.v.x : 0, vy: o.v ? o.v.y : 0, vz: o.v ? o.v.z : 0, fx: o.from ? o.from.x : 0, fy: o.from ? o.from.y : 0, fz: o.from ? o.from.z : 0,
      size: o.size, grow: o.grow || 1.6, life: o.life, heat: o.heat || 0, cool: o.cool || 0.4, r: skin.r, g: skin.g, b: skin.b, pale: o.pale === undefined ? 0.6 : o.pale,
      drag: o.drag === undefined ? 4 : o.drag, rise: o.rise || 0, cover: o.cover || 1, age: -(o.wait || 0), seed: Math.random(), far: 0,
      fine: clamp(o.size * (o.grow || 1.6) / 9, 1, 3),      // a big one has more billows, not bigger ones
    });
  }

  // A thing blown up: a knot of fire, and a few arms of it thrown out of that,
  // unlike on every side. size: roughly the thing's radius. vel: how it went.
  function burst(p, vel, size, { hot = 1, skin = SOOT } = {}) {
    const few = clamp(UNDER.puffs / 240, 0.45, 1.1) * (live.length > UNDER.puffs * 0.6 ? 0.6 : 1), small = Math.min(1, (9 / size) ** 0.45);
    const many = Math.round(clamp((6 + size * 1.5) / small, 8, 42) * few), big = small * (1 + 0.25 * (1 - Math.min(1, few)));
    const life = 1.35 + size * 0.11, cool = 0.42 + size * 0.035;
    const throwOut = (d, out, r, wait, q) => {
      V.copy(d).multiplyScalar(size * out);
      if (vel) V.addScaledVector(vel, 0.55);
      C.copy(p).addScaledVector(d, size * 0.3 * q);
      puff({ p: C, v: V, from: d, size: size * r * big, grow: 2.1, life: life * (0.75 + 0.5 * Math.random()), heat: hot * (1.15 - 0.2 * q), cool: cool * (0.7 + 0.6 * Math.random()), skin, drag: 4.6, rise: 1.4, wait });
    };
    const core = Math.max(4, Math.round(many * 0.55));
    for (let i = 0; i < core; i++) throwOut(dir(D), 1.5 + 2.6 * Math.random(), 0.5 + 0.28 * Math.random(), 0, 0.6);
    const arms = Math.max(2, Math.round((many - core) / 3));
    for (let i = 0; i < arms; i++) { dir(D); for (let j = 0; j < 3; j++) throwOut(D, 5 + 2.6 * j, 0.5 - 0.11 * j, 0.012 * j, 1); }
  }

  const order = [];
  // camera: which it is to be seen from, for what is farthest to be drawn first.
  // wind: how fast the air itself goes, or null.
  function update(dt, camera = null, wind = null) {
    for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i];
      q.age += dt;
      if (q.age >= q.life) { live.splice(i, 1); continue; }
      if (q.age < 0) { q.x += q.vx * dt * 0.5; q.y += q.vy * dt * 0.5; q.z += q.vz * dt * 0.5; continue; }
      const damp = Math.exp(-q.drag * dt), wx = wind ? wind.x : 0, wy = (wind ? wind.y : 0) + q.rise, wz = wind ? wind.z : 0;
      q.vx = wx + (q.vx - wx) * damp; q.vy = wy + (q.vy - wy) * damp; q.vz = wz + (q.vz - wz) * damp;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    order.length = 0;
    if (camera) camera.getWorldDirection(AHEAD);
    for (const q of live) {
      if (q.age < 0) continue;
      if (camera) q.far = (q.x - camera.position.x) * AHEAD.x + (q.y - camera.position.y) * AHEAD.y + (q.z - camera.position.z) * AHEAD.z;
      if (!camera || q.far > 1) order.push(q);
    }
    order.sort((a, b) => b.far - a.far);
    order.forEach((q, i) => {
      const k = q.age / q.life, out = 1 - Math.exp(-q.age * 7), size = q.size * (1 + (q.grow - 1) * (0.8 * out + 0.2 * k)), heat = q.heat * Math.max(0, 1 - q.age / q.cool) ** 0.8, pale = q.pale * k;
      aAt.setXYZW(i, q.x, q.y, q.z, size);
      // It bursts out whole, and is eaten away once it is cold.
      aHow.setXYZW(i, -0.22 + 1.05 * Math.pow(k, 1.5), q.cover * Math.min(1, q.age * 40 + 0.4) * clamp((1 - k) * 3.5, 0, 1), heat, q.seed + 0.02 * q.age);
      aFrom.setXYZW(i, q.fx, q.fy, q.fz, q.fine);
      aSkin.setXYZ(i, q.r + (ASH.r - q.r) * pale, q.g + (ASH.g - q.g) * pale, q.b + (ASH.b - q.b) * pale);
    });
    const n = geo.instanceCount = order.length;
    if (n) for (const a of [aAt, aHow, aFrom, aSkin]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    return n;
  }
  return { puff, burst, update, mesh, clear() { live.length = 0; } };
}
