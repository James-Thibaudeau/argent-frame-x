// dish.js (art) — stage 6's shield station, where the rival is fought the third
// time (its rules are src/dish.js; the arena is DISH in src/stage.js):
// a plateau among the peaks at dusk, under the station's own small shield, a
// dome, with the great dish in the middle. world.js calls buildDish for an
// arena whose `look` is 'dish', and hides whatever the path ran through while
// the mech is in here.
//
// What is drawn:
//   The sky at dusk, the sun just down to one side, and across the whole of it
//     the planet's shield, a lattice of pale cells. At half, cells overhead
//     begin to go dark; when the dish is down they all go, outward from
//     overhead, and the asteroid is there (asteroid.js), growing. From then
//     on it is the key light, and what is left of the sun the rim.
//   The plateau: plating round the dish and rock beyond, its edge dropping to a
//     sea of cloud, and the peaks standing out of that (art/peaks.js). Snow lies
//     on it as the wind has left it, combed across the open ground and drifted
//     against what stands there, and more blows over it (art/snow.js).
//   The dome: the station's shield, faint cells, out once the dish is down.
//   The dish: its mount (the lower part of which is left as a stump), the bowl
//     of panels on top, tipped back, the feed arm over it, and the column of
//     light it sends up, which flickers when the dish is shaken, thins once the
//     arm is gone, and goes out as it falls. Panels come off (sim.guns, marked
//     `panel`) and lie where they land; the arm comes down across its strip
//     and lies there; the bowl comes down face first and lies there.
//   The rest of the cover: two generators, the bunker and two small dishes.
//   On stage 6's path: the high country the drop pulls out over, with the
//     ridges laid across the way (look 'ridge'), and the cloud's floor the
//     mech comes out of. Up the lift-off the asteroid grows as the climb's
//     does (rockAngle), and past it art/starfall.js has it, in this sky.
//
// Built in the arena's own space, as the plaza is: x to the right as you come
// in, y up as on the path, z towards the gate, its middle at x = z = 0. A
// point (s, x) of the rules is (x, y, -s) here.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { bowlAt } from '../stage.js';
import { dress } from './surface.js';
import { buildEnding } from './ending.js';
import { buildAsteroid, rockAngle, ROCK_DIR, ROCK_SEEN } from './asteroid.js';
import { STARS_GL } from './stars.js';
import { snowy, buildDrifts, buildBlown } from './snow.js';
import { buildPeaks, noise } from './peaks.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => k * k * (3 - 2 * k);

// A small seeded generator: the station is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };

// Rock: grey-brown, blotched, cracked.
function rockPicture(rnd) {
  const N = 512, g = canvas(N, N);
  g.fillStyle = '#4a423f'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 700; i++) {
    const r = 6 + rnd() * 70, v = rnd() < 0.5 ? 0 : 255, x = rnd() * N, y = rnd() * N, e = 0.4 + rnd(), a = rnd() * 3;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + rnd() * 0.07})`;
    for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * e, a, 0, TAU); g.fill(); }
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2;
  for (let i = 0; i < 60; i++) {
    let x = rnd() * N, y = rnd() * N;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  return g.canvas;
}
// Plating: big plates with seams, bolts, and a little rust.
function platePicture(rnd) {
  const N = 512, g = canvas(N, N), P = 128;
  g.fillStyle = '#5b5e66'; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += P) for (let x = 0; x < N; x += P) {
    const v = 80 + rnd() * 26;
    g.fillStyle = `rgb(${v},${v + 2},${v + 8})`; g.fillRect(x + 2, y + 2, P - 4, P - 4);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (const [bx, by] of [[8, 8], [P - 10, 8], [8, P - 10], [P - 10, P - 10]]) g.fillRect(x + bx, y + by, 3, 3);
    if (rnd() < 0.3) { g.fillStyle = `rgba(110,60,30,${0.1 + rnd() * 0.15})`; g.fillRect(x + rnd() * P * 0.6, y + rnd() * P * 0.6, 20 + rnd() * 50, 10 + rnd() * 40); }
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 16, 1 + rnd() * 3); }
  return g.canvas;
}

// The sky: dusk, and the planet's shield across it. (What that was keeping off
// is drawn by art/asteroid.js; uSeen is how far it has come into sight, uRock where it is.)
// uNight: the last picture's (art/ending.js): night, the stars down to the
// foot of the sky, the galaxy across it, and where the asteroid was, the glow
// of what is left of it.
export const SKY_VERT = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export const SKY_FRAG = `
  uniform vec3 uSun, uRock; uniform float uTime, uGone, uDark, uSeen, uDim, uNight;
  varying vec3 vDir;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float hexDist(vec2 p) { p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x); }
  float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  ${STARS_GL}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y, toSun = max(dot(d, uSun), 0.0);
    // Orange at the foot of the sky, violet above it, deep blue overhead; the
    // sun's own glow low down on its side.
    vec3 col = mix(vec3(0.62, 0.25, 0.13), vec3(0.2, 0.09, 0.2), smoothstep(-0.02, 0.22, h));
    col = mix(col, vec3(0.025, 0.03, 0.085), smoothstep(0.18, 0.8, h));
    col += vec3(1.1, 0.42, 0.12) * pow(toSun, 6.0) * (1.0 - smoothstep(-0.05, 0.45, h)) * 0.9;
    col += vec3(1.6, 0.8, 0.35) * pow(toSun, 90.0) * (1.0 - smoothstep(-0.03, 0.08, h));
    col = mix(col, vec3(0.2, 0.11, 0.16), smoothstep(0.0, -0.12, h));
    // Stars, high up, where the shield is out or thin.
    float twinkle = 0.8 + 0.2 * sin(uTime * 3.0 + dot(d, vec3(310.0, 170.0, 230.0)));
    col += (vec3(0.8, 0.87, 1.0) * stars(d, 130.0, 0.986) + vec3(1.0, 0.85, 0.7) * stars(d, 47.0, 0.99)) * smoothstep(0.3, 0.75, h) * twinkle * (0.25 + 0.75 * uSeen);
    // By night: deep blue, the air's own faint glow low down, the galaxy in
    // its dust, the stars, and at the asteroid's place a glow and the last of
    // its pieces catching the light.
    if (uNight > 0.001) {
      vec3 sky = mix(vec3(0.03, 0.042, 0.078), vec3(0.004, 0.007, 0.018), smoothstep(-0.02, 0.6, h));
      sky += vec3(0.012, 0.035, 0.024) * exp(-pow((h - 0.05) / 0.06, 2.0));
      vec3 bandN = normalize(vec3(0.62, 0.35, 0.7));
      float g = dot(d, bandN), band = exp(-g * g / 0.025);
      float dust = noise3(d * 6.0) * 0.6 + noise3(d * 15.0) * 0.4;
      sky += vec3(0.035, 0.04, 0.055) * band * smoothstep(0.25, 0.8, dust) * smoothstep(-0.02, 0.25, h);
      float tw = 0.75 + 0.25 * sin(uTime * 5.0 + dot(d, vec3(310.0, 170.0, 230.0)));
      float lit = stars(d, 140.0, 0.975) + stars(d, 60.0, 0.986) * 1.3 + band * stars(d, 230.0, 0.965) * 0.7;
      sky += vec3(0.85, 0.9, 1.0) * lit * tw * smoothstep(-0.01, 0.12, h);
      float off = acos(clamp(dot(d, uRock), -1.0, 1.0));
      sky += vec3(0.55, 0.32, 0.22) * 0.05 * exp(-off / 0.07) + vec3(0.4, 0.3, 0.3) * 0.02 * exp(-off / 0.25);
      sky += vec3(1.6, 0.9, 0.5) * stars(d, 320.0, 0.94) * exp(-off / 0.05) * (0.6 + 0.4 * sin(uTime * 3.0 + off * 400.0)) * 3.0;
      col = mix(col, sky, uNight);
    }
    col *= uDim;
    // The shield: a ceiling of cells high over the world.
    if (h > 0.03) {
      vec2 p = d.xz / h * 5.0;
      vec2 r = vec2(1.0, 1.7320508), hr = r * 0.5;
      vec2 a = mod(p, r) - hr, b = mod(p - hr, r) - hr;
      vec2 gv = dot(a, a) < dot(b, b) ? a : b, id = p - gv;
      float edge = 0.5 - hexDist(gv), w = fwidth(edge) * 1.5 + 0.012;
      float line = 1.0 - smoothstep(0.0, w, edge);
      float cell = hash(id * 0.37 + 4.1), far = length(id);
      // Lost: some near overhead once the arm is down (uGone), and all of
      // them, outward from overhead, once the dish is (uDark).
      float lost = max(step(cell, uGone * (1.0 - smoothstep(3.0, 14.0, far))), step(far + cell * 3.5, uDark));
      float fade = smoothstep(0.03, 0.3, h) * (1.0 - lost);
      float shimmer = 0.85 + 0.15 * sin(uTime * 1.3 + cell * 30.0);
      col += vec3(0.42, 0.62, 0.95) * (line * 0.09 + 0.012 + 0.012 * cell) * fade * shimmer;
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

// The dome: the station's own small shield. Cells, brighter low down and at
// the edge of what is seen, a line of light where it meets the ground.
const DOME_VERT = 'varying vec3 vAt; varying vec3 vN; varying vec3 vV; void main() { vAt = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
const DOME_FRAG = `
  uniform float uOn, uTime, uR; varying vec3 vAt; varying vec3 vN; varying vec3 vV;
  float hexDist(vec2 p) { p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x); }
  void main() {
    vec3 d = normalize(vAt);
    vec2 p = vec2(atan(d.x, d.z) * 9.0, asin(clamp(d.y, -1.0, 1.0)) * 9.0);
    vec2 r = vec2(1.0, 1.7320508), hr = r * 0.5;
    vec2 a = mod(p, r) - hr, b = mod(p - hr, r) - hr;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float edge = 0.5 - hexDist(gv), w = fwidth(edge) * 1.5 + 0.01;
    float line = 1.0 - smoothstep(0.0, w, edge);
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
    // (Never below the ground: with multisampling a pixel at the dome's foot
    // can be worked out just past the edge of a sliver of it, and there the
    // light would overflow the picture, which the bloom spreads to black.)
    float low = 1.0 - smoothstep(0.0, 0.5, d.y), foot = exp(-max(vAt.y, 0.0) * 0.8);
    float k = (line * (0.012 + 0.03 * low) + rim * 0.035 + foot * 0.5) * uOn;
    gl_FragColor = vec4(vec3(0.35, 0.75, 1.15) * k, 1.0);
  }`;

// The column of light the dish sends up: soft at its edges, with light
// running up it.
const BEAM_VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
const BEAM_FRAG = `
  uniform float uOn, uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
    float run = 0.75 + 0.25 * sin(vUv.y * 900.0 - uTime * 14.0);
    float foot = smoothstep(0.0, 0.004, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
    gl_FragColor = vec4(vec3(0.3, 0.5, 0.8) * soft * run * foot * uOn, 1.0);
  }`;

// The sea of cloud under the plateau, from above: its colour at a point of it.
const SEA_GL = `uniform vec3 uSun, uFlash; uniform float uTime, uDim, uNight;
  float seaHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float seaNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(seaHash(i), seaHash(i + vec2(1, 0)), f.x), mix(seaHash(i + vec2(0, 1)), seaHash(i + vec2(1, 1)), f.x), f.y); }
  float seaFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * seaNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
  vec3 seaOf(vec2 at) {
    vec2 p = at * 0.004 + vec2(uTime * 0.003, 0.0);
    float n = seaFbm(p + 0.8 * seaFbm(p * 1.8)), r = length(at);
    float toSun = max(dot(at / max(r, 1.0), normalize(uSun.xz)), 0.0);
    vec3 col = mix(vec3(0.09, 0.06, 0.12), vec3(0.42, 0.2, 0.2), smoothstep(0.35, 0.8, n));
    col += vec3(0.7, 0.3, 0.1) * pow(toSun, 3.0) * smoothstep(0.4, 0.85, n);
    vec3 far = mix(vec3(0.2, 0.11, 0.16), vec3(0.62, 0.25, 0.13), pow(toSun, 4.0));
    col = mix(col, far, smoothstep(900.0, 4200.0, r));
    // By night: the tops in starlight, the cities under it showing warm
    // where it is thin, and a fireball's flash on it.
    if (uNight > 0.001) {
      vec3 dark = mix(vec3(0.01, 0.013, 0.026), vec3(0.04, 0.05, 0.08), smoothstep(0.35, 0.8, n));
      float town = smoothstep(0.5, 0.8, seaFbm(at * 0.0011 + 3.0)) * (1.0 - smoothstep(0.3, 0.65, n));
      dark += vec3(0.5, 0.25, 0.08) * town * (0.6 + 0.4 * seaNoise(at * 0.05)) * 0.3;
      dark += uFlash * (0.25 + 0.75 * smoothstep(0.3, 0.8, n));
      dark = mix(dark, vec3(0.03, 0.042, 0.078), smoothstep(900.0, 4200.0, r));
      col = mix(col, dark, uNight);
    }
    return col * uDim;
  }`;

// Rock that goes down into that cloud: lost in it by the time it is at y, the
// cloud standing higher up it in some places than in others. uniforms: SEA_GL's.
function sunk(material, y, uniforms) {
  const was = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = (sh, renderer) => {
    was.call(material, sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${SEA_GL}`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        float over = vLie.y - (${y.toFixed(1)});
        if (over < 90.0) {
          vec2 at = vec2(vLie.x + vLie.z, vLie.y * 1.6 - uTime * 0.6);
          float wisp = seaFbm(at * 0.03) * 0.65 + seaFbm(vLie.xz * 0.05 + at.yy * 0.03) * 0.35;
          gl_FragColor.rgb = mix(seaOf(vLie.xz), gl_FragColor.rgb, smoothstep(2.0, 36.0, over - 95.0 * max(wisp - 0.36, 0.0)));
        }`);
  };
  material.customProgramCacheKey = () => `sunk ${y}|${key.call(material)}`;
  return material;
}

export function buildDish({ scene, stage, renderer, lights, tools }) {
  const A = stage.arena, Y = A.floorY, R = A.radius;
  const B = CFG.DISH_BOWL, M = CFG.DISH_MOUNT;
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  tools.placeAt(A.cs, A.cx, 0, root.matrix);
  root.visible = false;
  scene.add(root);
  const inverse = root.matrix.clone().invert();
  const rnd = seeded(6060);
  const L = (s, x, y) => new THREE.Vector3(x, y, -s);
  const add = (m, order) => { if (order !== undefined) m.renderOrder = order; m.frustumCulled = false; root.add(m); return m; };
  const texture = (c, repeat = 1, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const shared = { uTime: { value: 0 } };
  // By night, for the last picture (art/ending.js): how far, and the light of
  // a fireball's flash on the cloud and the peaks.
  const night = { uNight: { value: 0 }, uFlash: { value: new THREE.Color(0, 0, 0) } };

  // Materials. What is built is painted in code: dark plating, pale dish.
  const plate = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.5 }), { scale: 0.09, bump: 0.8, tint: 0.35, rough: 0.4, wear: 0.15, bare: 0x8a8d96 });
  const metal = plate();
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const coloured = (geo, col) => {
    const n = geo.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(col, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return geo;
  };
  // A box from its corners' extremes, in the rules' terms: s, x from the middle; y as the path's.
  const block = (s0, s1, x0, x1, y0, y1, col) => coloured(new THREE.BoxGeometry(x1 - x0, y1 - y0, s1 - s0).translate((x0 + x1) / 2, (y0 + y1) / 2, -(s0 + s1) / 2), col);
  const merge = (list) => {
    const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
    let n = 0; for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, o * 3), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, o * 3), 3));
    out.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, o * 3), 3));
    return out;
  };
  const DARK = [0.16, 0.17, 0.2], STEEL = [0.32, 0.33, 0.37], PALE = [0.66, 0.67, 0.7], RED = [0.4, 0.09, 0.07], YELLOW = [0.75, 0.5, 0.08];
  const AMBER_LAMP = [2.6, 1.3, 0.4], RED_LAMP = [3, 0.35, 0.25], CYAN_LAMP = [0.5, 1.8, 2.6];

  // --- The sky ---------------------------------------------------------------------
  const sun = new THREE.Vector3(0.78, -0.03, -0.62).normalize();
  const skyU = { ...shared, uSun: { value: sun }, uRock: { value: ROCK_DIR }, uGone: { value: 0 }, uDark: { value: 0 }, uSeen: { value: 0 }, uDim: { value: 1 }, uNight: night.uNight };
  const sky = add(new THREE.Mesh(new THREE.SphereGeometry(5000, 64, 32), new THREE.ShaderMaterial({
    uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
  })), -10);

  // What it kept off, once the shield is out.
  const asteroid = buildAsteroid(), EYE = new THREE.Vector3(), AIR = new THREE.Color(0.05, 0.045, 0.1);
  root.add(asteroid.root);

  // --- The plateau, the cloud below it and the peaks --------------------------------
  const PLATE = 104, EDGE = 560, DROP = 320;
  const plating = new THREE.MeshStandardMaterial({ map: texture(platePicture(rnd), 1), color: 0xb8bcc6, metalness: 0.5, roughness: 0.62 });
  plating.userData.finish = { kind: 'metal', scale: 0.14, bump: 0.16 };      // worn flat; the light is low, and comes along it
  // Kept clear in the middle, where the fight is.
  snowy(plating, { bare: `mix(0.68, 0.48, smoothstep(30.0, ${PLATE.toFixed(1)}, length(p.xz)))` });
  const plateGeo = new THREE.CircleGeometry(PLATE, 96).rotateX(-Math.PI / 2);
  { const uv = plateGeo.attributes.uv, pos = plateGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14); }
  add(new THREE.Mesh(plateGeo.translate(0, Y, 0), plating));
  const rock = new THREE.MeshStandardMaterial({ map: texture(rockPicture(rnd), 1), color: 0x9a8e88, metalness: 0.05, roughness: 0.95 });
  rock.userData.finish = { kind: 'rock', scale: 0.045, bump: 0.2 };      // the light is low, and comes along it
  snowy(rock, { bare: '0.44' });
  const ringGeo = new THREE.RingGeometry(PLATE, EDGE, 128, 8).rotateX(-Math.PI / 2);
  { const uv = ringGeo.attributes.uv, pos = ringGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 40, pos.getZ(i) / 40); }
  add(new THREE.Mesh(ringGeo.translate(0, Y, 0), rock));
  const CLOUD_Y = Y - DROP + 30;
  // The sea of cloud, lit from the sun's side, out to the horizon.
  const seaU = { ...shared, ...night, uSun: { value: sun }, uDim: skyU.uDim };
  add(new THREE.Mesh(new THREE.CircleGeometry(4800, 96).rotateX(-Math.PI / 2).translate(0, CLOUD_Y, 0), new THREE.ShaderMaterial({
    uniforms: seaU, fog: false,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; ${SEA_GL} void main() { gl_FragColor = vec4(seaOf(vAt.xz), 1.0); }`,
  })));
  // The peaks: two ranges of them round the horizon, out of the cloud (art/peaks.js).
  root.add(buildPeaks({ foot: CLOUD_Y, sun, uniforms: { ...night, uDim: skyU.uDim } }));

  // --- The high country: the plateau's own edge, a cliff down into the cloud,
  // and, under the pull-out (stage 6's path), the ridges laid
  // across the way (look 'ridge'), each a crest as high as its box and as long,
  // reaching out past the way where the box does and ending in a buttress
  // where it does not. Its sides run down into the cloud in ribs, each coming
  // to an edge, that stand further out the lower they are; none starts near
  // the crest, so that what is met there is the box. Built in the world and
  // brought into this place's own space.
  {
    const pos = [], uv = [], index = [], ROWS = 26;
    const r2 = seeded(4242);
    // A sheet of points, n + 1 by m + 1.
    const sheet = (n, m, at) => {
      const base = pos.length / 3, q = new THREE.Vector3();
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { at(i, j, q); pos.push(q.x, q.y, q.z); uv.push((q.x + q.z) / 40, (q.y + q.z * 0.5) / 40); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const b = base + i * (m + 1) + j; index.push(b, b + 1, b + m + 2, b, b + m + 2, b + m + 1); }
    };
    // Ribs: 1 along the edge of one, 0 between two.
    const rib = (a, b, seed) => { const f = 1 - Math.min(1, Math.abs(noise(a, b, seed)) * 2.1); return f * f; };
    // The plateau's edge, all the way round: a skirt of ground out to a ragged lip, and the cliff under it.
    {
      const N = 420, DOWN = 14, ribs = (u, y, n, seed) => { const f = 1 - Math.min(1, Math.abs(noise(u * n, y, seed, n)) * 2.1); return f * f; };
      sheet(N, DOWN + 2, (i, j, q) => {
        const u = (i % N) / N, a = u * TAU, t = Math.max(0, j - 2) / DOWN, fall = DROP * t ** 1.5;
        const lip = EDGE + 14 * Math.sin(a * 7) + 9 * Math.sin(a * 17 + 1) + 10 * ribs(u, 0.5, 150, 71);
        const out = fall * 0.2 + Math.min(1, t * 5) * (0.6 + fall / 200) * (22 * ribs(u, fall / 210, 62, 72) + 9 * ribs(u, fall / 70, 170, 73) - 8);
        const at = j === 0 ? EDGE : j === 1 ? lip - 3 : lip + out;
        q.set(at * Math.sin(a), Y + 0.01 - fall - (j === 2 ? 1.2 : 0), -at * Math.cos(a));
      });
    }
    for (const o of stage.obstacles.filter((q) => q.look === 'ridge')) {
      const wide = 34, out = 430, HIGH = 130, seed = Math.floor(r2() * 9000);
      const xa = o.x0 < -wide ? -out : o.x0, xb = o.x1 > wide ? out : o.x1;
      // The crest at x: the box's top over the box; where it reaches out, jagged,
      // rising off the way as far as HIGH, and from there down into the cloud.
      const top = (x) => {
        const off = x < o.x0 ? o.x0 - x : x > o.x1 ? x - o.x1 : 0;
        return o.y1 + Math.min(off, HIGH) * 0.32 - (o.y1 + 72 - CLOUD_Y) * Math.max(0, (off - HIGH) / (out - 38 - HIGH)) ** 1.3 + (off ? Math.min(1, off / 22) * (17 * rib(x / 52, 0.5, seed) + 6 * rib(x / 17, 0.5, seed + 1) - 3) : 0) - 0.4 * rib(x / 5, 0.5, seed + 2);
      };
      const at = [xa];                                    // closer together by the way
      while (at[at.length - 1] < xb) { const x = at[at.length - 1], next = x + (Math.abs(x) < 120 ? 2.6 : 5); at.push(xb - next < 1.3 ? xb : next); }
      const N = at.length - 1, xs = (i) => at[i];
      // A point of one side (way: -1 back along the path, 1 on along it), t from
      // the crest to the cloud. The snow on the crest hangs over a little (lip).
      const fallAt = (x, y, t, lip) => Math.max(40, y - (CLOUD_Y - 30)) * t ** 1.7 * (1 - (1 - 0.6 * lip) * (1 - t) ** 20);
      // Where it ends in the way: how far out past the box that end stands, so
      // far down. Not at all as far as the mech can be, and then in steps.
      const ends = [[xa, -1], [xb, 1]].filter(([x]) => Math.abs(x) < out);
      const butt = (fall) => { const d = Math.max(0, fall - 5.5); return d * 0.2 + Math.min(1, d / 12) * (9 * rib(d / 46, 0.3, seed + 10) + 4 * rib(d / 15, 0.7, seed + 11) + 1.6 * rib(d / 5, 0.2, seed + 12)); };
      const side = (x, t, way, q) => {
        const y = top(x), lip = 0.4 + 1.5 * rib(x / 9, 0.5, seed + 8) + 1.2 * rib(x / 3.7, 0.5, seed + 9), fall = fallAt(x, y, t, lip), grow = Math.min(1, fall / 26);
        const ribs = 11 * rib(x / 34 + fall * 0.004 * way, fall / 190, seed + 3) + 4.5 * rib(x / 11 + fall * 0.018, fall / 60, seed + 4) + 1.6 * rib(x / 4.2 - fall * 0.07, fall / 13, seed + 5);
        q.fromArray(tools.P(way < 0 ? o.s0 : o.s1, x, y)).applyMatrix4(inverse);
        for (const [xe, dir] of ends) { const near = Math.max(0, 1 - Math.abs(x - xe) / 44); if (near) q.x += dir * near ** 3 * butt(fall); }
        q.y = y - fall; q.z -= way * (fall * 0.3 + grow * ribs * (0.6 + fall / 120) + (t ? 0.7 * lip * Math.exp(-fall / 11) : 0));
        return q;
      };
      sheet(N, ROWS, (i, j, q) => side(xs(i), 1 - j / ROWS, -1, q));
      sheet(N, ROWS, (i, j, q) => side(xs(i), j / ROWS, 1, q));
      const a = new THREE.Vector3(), b = new THREE.Vector3();
      sheet(N, 4, (i, j, q) => {
        side(xs(i), 0, -1, a); side(xs(i), 0, 1, b); q.lerpVectors(a, b, j / 4);
        if (j % 4) q.y += -0.5 + (Math.abs(xs(i)) > wide + 8 ? 3 : 0.4) * rib(xs(i) / 9, j * 0.7, seed + 6);
      });
      // The end's own face, from the one side round to the other.
      for (const [x, dir] of ends) {
        sheet(16, ROWS, (i, j, q) => {
          const u = i / 16, t = j / ROWS;
          side(x, t, -1, a); side(x, t, 1, b); q.lerpVectors(a, b, dir < 0 ? u : 1 - u);
          const d = Math.max(0, top(x) - q.y - 5.5);
          q.x += dir * 4 * u * (1 - u) * Math.min(1, d / 14) * (3 + d * 0.12 + 10 * rib(u * 2.3, d / 60, seed + 7) + 5 * rib(u * 6.1, d / 24, seed + 13));
        });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index); g.computeVertexNormals();
    const m = add(new THREE.Mesh(g, sunk(snowy(rock.clone(), { bare: '0.3', crags: 0.9 }), CLOUD_Y, seaU)));
    m.material.side = THREE.DoubleSide;
  }

  // --- The dome --------------------------------------------------------------------------
  const domeU = { ...shared, uOn: { value: 1 }, uR: { value: R } };
  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: DOME_VERT.replace('vAt = position;', `vAt = position - vec3(0.0, ${Y.toFixed(2)}, 0.0);`), fragmentShader: DOME_FRAG,
  });
  domeMat.userData.behind = true;         // what goes up in smoke does it inside, or far in front
  add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 32, 0, TAU, 0, Math.PI / 2).translate(0, Y, 0), domeMat), 2);

  // --- The station's cover --------------------------------------------------------------
  const geos = [], lamps = [];
  const lampBox = (s0, s1, x0, x1, y0, y1, col) => lamps.push(block(s0, s1, x0, x1, y0, y1, col));
  const coverOf = (name) => A.cover.filter((o) => o.name === name).map((o) => ({ s0: o.s0 - A.cs, s1: o.s1 - A.cs, x0: o.x0 - A.cx, x1: o.x1 - A.cx, h: o.y1 - Y }));
  for (const g of coverOf('generator')) {
    // Long and low: a ribbed housing, a deck on top with its coils let into
    // it, and vents along the sides that glow.
    const along = g.s1 - g.s0 > g.x1 - g.x0;
    geos.push(block(g.s0, g.s1, g.x0, g.x1, Y, Y + g.h - 0.6, STEEL), block(g.s0 - 0.3, g.s1 + 0.3, g.x0 - 0.3, g.x1 + 0.3, Y + g.h - 0.6, Y + g.h, DARK));
    geos.push(block(g.s0 - 0.5, g.s1 + 0.5, g.x0 - 0.5, g.x1 + 0.5, Y, Y + 0.8, DARK));
    const n = 4, len = along ? g.s1 - g.s0 : g.x1 - g.x0;
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) / n * len;
      if (along) { lampBox(g.s0 + c - 2, g.s0 + c + 2, (g.x0 + g.x1) / 2 - 2, (g.x0 + g.x1) / 2 + 2, Y + g.h, Y + g.h + 0.05, CYAN_LAMP); lampBox(g.s0 + c - 2.5, g.s0 + c + 2.5, g.x0 - 0.12, g.x0, Y + 2, Y + 3, CYAN_LAMP); lampBox(g.s0 + c - 2.5, g.s0 + c + 2.5, g.x1, g.x1 + 0.12, Y + 2, Y + 3, CYAN_LAMP); }
      else { lampBox((g.s0 + g.s1) / 2 - 2, (g.s0 + g.s1) / 2 + 2, g.x0 + c - 2, g.x0 + c + 2, Y + g.h, Y + g.h + 0.05, CYAN_LAMP); lampBox(g.s0 - 0.12, g.s0, g.x0 + c - 2.5, g.x0 + c + 2.5, Y + 2, Y + 3, CYAN_LAMP); lampBox(g.s1, g.s1 + 0.12, g.x0 + c - 2.5, g.x0 + c + 2.5, Y + 2, Y + 3, CYAN_LAMP); }
    }
    // Fins down its sides.
    for (let c = 1; c < len; c += 2) {
      if (along) for (const x of [g.x0 - 0.35, g.x1]) geos.push(block(g.s0 + c - 0.15, g.s0 + c + 0.15, x, x + 0.35, Y + 3.4, Y + g.h - 1, DARK));
      else for (const s of [g.s0 - 0.35, g.s1]) geos.push(block(s, s + 0.35, g.x0 + c - 0.15, g.x0 + c + 0.15, Y + 3.4, Y + g.h - 1, DARK));
    }
  }
  for (const b of coverOf('bunker')) {
    // Low and thick, its roof sloped to an edge, slit windows lit warm, a door.
    geos.push(block(b.s0, b.s1, b.x0, b.x1, Y, Y + b.h - 1.2, [0.36, 0.35, 0.34]), block(b.s0 + 0.8, b.s1 - 0.8, b.x0 + 0.8, b.x1 - 0.8, Y + b.h - 1.2, Y + b.h, [0.3, 0.29, 0.28]));
    for (const s of [b.s0 - 0.1, b.s1]) for (let x = b.x0 + 2; x < b.x1 - 3; x += 4.5) lampBox(s, s + 0.1, x, x + 2.8, Y + b.h - 3.4, Y + b.h - 2.8, AMBER_LAMP);
    for (const x of [b.x0 - 0.1, b.x1]) for (let s = b.s0 + 2; s < b.s1 - 3; s += 4.5) lampBox(s, s + 2.8, x, x + 0.1, Y + b.h - 3.4, Y + b.h - 2.8, AMBER_LAMP);
    geos.push(block(b.s0 - 0.4, b.s0, -1.6 + (b.x0 + b.x1) / 2, 1.6 + (b.x0 + b.x1) / 2, Y, Y + 3.6, DARK));
    lampBox(b.s0 - 0.5, b.s0 - 0.4, -1.6 + (b.x0 + b.x1) / 2, 1.6 + (b.x0 + b.x1) / 2, Y + 3.6, Y + 3.9, AMBER_LAMP);
    geos.push(block(b.s0 + 2, b.s0 + 2.4, b.x1 - 2.4, b.x1 - 2, Y + b.h, Y + b.h + 3, STEEL));
    lampBox(b.s0 + 2, b.s0 + 2.4, b.x1 - 2.4, b.x1 - 2, Y + b.h + 3, Y + b.h + 3.4, RED_LAMP);
  }
  for (const d of coverOf('minidish')) {
    // A lattice mast with a small dish on top, turned to the sky.
    const cs = (d.s0 + d.s1) / 2, cx = (d.x0 + d.x1) / 2;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) geos.push(block(cs + i * 1.6 - 0.2, cs + i * 1.6 + 0.2, cx + j * 1.6 - 0.2, cx + j * 1.6 + 0.2, Y, Y + d.h - 2, STEEL));
    for (let y = 2; y < d.h - 2; y += 2.5) geos.push(block(d.s0, d.s1, d.x0, d.x1, Y + y, Y + y + 0.25, DARK));
    geos.push(block(d.s0 + 0.5, d.s1 - 0.5, d.x0 + 0.5, d.x1 - 0.5, Y + d.h - 2, Y + d.h - 1.2, DARK));
    const head = coloured(new THREE.SphereGeometry(5, 20, 4, 0, TAU, Math.PI * 0.8, Math.PI * 0.2), PALE);
    head.translate(0, 4.6, 0).rotateX(-0.5).translate(cx, Y + d.h - 0.6, -cs);
    geos.push(head);
    lampBox(cs - 0.2, cs + 0.2, cx - 0.2, cx + 0.2, Y + d.h + 1.3, Y + d.h + 1.8, RED_LAMP);
  }
  // The snow: heaped against all of that, lying in the open, and blown across it.
  {
    const way = [];
    for (let s = (stage.sections.find((q) => q.look === 'dish') || { from: A.entryS }).from; s < A.exitS + 700; s += 20) way.push(new THREE.Vector3().fromArray(tools.P(s, 0, 0)).applyMatrix4(inverse));
    const crags = rock.clone(); crags.flatShading = true;
    add(buildDrifts({
      Y, dome: R, edge: EDGE, rnd: seeded(515), rock: snowy(crags, { bare: '0.42', crags: 0.6 }),
      blocks: ['mount', 'generator', 'bunker'].flatMap(coverOf),
      clear: (x, z) => way.reduce((m, q) => Math.min(m, Math.hypot(x - q.x, z - q.z)), 1e9),
    }));
  }
  const blown = buildBlown({ Y, dome: R, edge: EDGE, sun, uniforms: { ...shared, ...night, uDim: skyU.uDim } });
  add(blown.mesh, 1);
  // Paint on the plating: a ring round the mount, and lines out to the station's blocks.
  const paint = (s0, s1, x0, x1, col) => lamps.push(block(s0, s1, x0, x1, Y + 0.02, Y + 0.05, col));
  for (let i = 0; i < 64; i++) {
    const a0 = i / 64 * TAU, a1 = a0 + TAU / 64 * 0.6, r = 21;
    if (i % 2) continue;
    const p = (a) => [M.s + r * Math.cos(a), M.x + r * Math.sin(a)];
    const [s0, x0] = p(a0), [s1, x1] = p(a1);
    paint(Math.min(s0, s1) - 0.25, Math.max(s0, s1) + 0.25, Math.min(x0, x1) - 0.25, Math.max(x0, x1) + 0.25, [0.5, 0.33, 0.05]);
  }
  for (const [s0, s1, x0, x1] of [[-100, -30, -0.4, 0.4], [30, 100, -0.4, 0.4], [-0.4, 0.4, 20, 100], [-0.4, 0.4, -100, -20]]) paint(s0, s1, x0, x1, [0.3, 0.3, 0.32]);
  // The line of light where the dome meets the ground.
  const footMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.2, 1.9), side: THREE.DoubleSide });
  {
    const SEG = 128, pos = [];
    for (let i = 0; i < SEG; i++) {
      const a0 = i / SEG * TAU, a1 = (i + 1) / SEG * TAU, p = (r, a) => [r * Math.sin(a), Y + 0.06, -r * Math.cos(a)];
      const q = [p(R - 0.3, a0), p(R + 0.3, a0), p(R + 0.3, a1), p(R - 0.3, a1)];
      for (const k of [0, 1, 2, 0, 2, 3]) pos.push(...q[k]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    add(new THREE.Mesh(g, footMat));
  }

  // --- The mount: plated, ribbed, red lamps at its corners. The part above
  // DISH_STUMP is a piece of its own, which gives when the rival is thrown
  // into it and is gone once the bowl is down.
  const STUMP = CFG.DISH_STUMP, ms0 = M.s - M.half, ms1 = M.s + M.half, mx0 = M.x - M.half, mx1 = M.x + M.half;
  const mountPiece = (y0, y1) => {
    const parts = [block(ms0, ms1, mx0, mx1, Y + y0, Y + y1, STEEL)];
    // A buttress down each corner.
    const span = (lo, hi, k) => (k > 0 ? [hi - 2.2, hi + 0.6] : [lo - 0.6, lo + 2.2]);
    for (const k of [-1, 1]) for (const j of [-1, 1]) parts.push(block(...span(ms0, ms1, k), ...span(mx0, mx1, j), Y + y0, Y + y1, DARK));
    for (let y = y0 + 4; y < y1 - 1; y += 6) parts.push(block(ms0 - 0.3, ms1 + 0.3, mx0 - 0.3, mx1 + 0.3, Y + y, Y + y + 0.5, DARK));
    return parts;
  };
  geos.push(...mountPiece(0, STUMP));
  geos.push(block(ms0 - 0.5, ms0, M.x - 2.2, M.x + 2.2, Y, Y + 5.5, DARK));                  // a door, on the gate's side
  lampBox(ms0 - 0.6, ms0 - 0.5, M.x - 2.2, M.x + 2.2, Y + 5.5, Y + 5.8, AMBER_LAMP);
  add(new THREE.Mesh(merge(geos), snowy(plate(), { bare: '0.4' })));      // snow on their roofs
  add(new THREE.Mesh(merge(lamps), lampMat));

  // The upper mount turns about the middle of its foot, where it gives.
  const upper = new THREE.Group();
  upper.position.copy(L(M.s, M.x, Y + STUMP));
  root.add(upper);
  {
    const parts = mountPiece(STUMP, M.h).map((g) => g.translate(-M.x, -(Y + STUMP), M.s));
    // The yoke on top that holds the bowl, and the lamps.
    parts.push(coloured(new THREE.CylinderGeometry(4.2, 6, B.vertex - M.h + 0.5, 24).translate(0, M.h - STUMP + (B.vertex - M.h) / 2, 0), DARK));
    for (const j of [-1, 1]) parts.push(coloured(new THREE.BoxGeometry(1.6, 9, 5).translate(j * 5.4, M.h - STUMP + 3.5, 0), STEEL));
    upper.add(new THREE.Mesh(merge(parts), metal));
    const lit = [];
    for (const k of [-1, 1]) for (const j of [-1, 1]) lit.push(coloured(new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(j * (M.half + 0.2), M.h - STUMP + 0.4, -k * (M.half + 0.2)), RED_LAMP));
    upper.add(new THREE.Mesh(merge(lit), lampMat));
  }
  upper.traverse((o) => { o.frustumCulled = false; });
  // Broken off: what is left on the stump once the rest has gone.
  const shards = new THREE.Group();
  {
    const parts = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, w = 2 + rnd() * 4, h = 1.5 + rnd() * 5;
      const g = coloured(new THREE.BoxGeometry(w, h, 1.4), i % 3 ? STEEL : DARK).rotateZ((rnd() - 0.5) * 0.7).rotateY(a);
      g.translate(Math.sin(a) * (M.half - 2) + M.x, Y + STUMP + h / 2 - 0.6, -(Math.cos(a) * (M.half - 2) + M.s));
      parts.push(g);
    }
    shards.add(new THREE.Mesh(merge(parts), metal));
    shards.visible = false;
    shards.traverse((o) => { o.frustumCulled = false; });
    root.add(shards);
  }

  // --- The bowl ---------------------------------------------------------------------
  // Made in its own frame, the vertex at the middle, its axis up, u along -z
  // and v along x (so that turned by the tilt about x it is where bowlAt has
  // it), and turned and placed as a whole.
  const bowl = new THREE.Group();
  root.add(bowl);
  const BR = B.radius, lift = (u, v) => B.depth * (u * u + v * v) / (BR * BR);
  const local = (u, v, h) => new THREE.Vector3(v, lift(u, v) + h, -u);
  const normalAt = (u, v) => new THREE.Vector3(-2 * B.depth * v / (BR * BR), 1, -2 * B.depth * u / (BR * BR)).normalize();
  // The shell: its face set back under the panels, dark, and its underside,
  // ribbed; a rim round its edge.
  {
    const RINGS = 18, SEG = 72, face = [], under = [];
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
      const r0 = i / RINGS * BR, r1 = (i + 1) / RINGS * BR, a0 = j / SEG * TAU, a1 = (j + 1) / SEG * TAU;
      const P = (r, a, h) => local(r * Math.cos(a), r * Math.sin(a), h);
      const q = [P(r0, a0, -0.25), P(r1, a0, -0.25), P(r1, a1, -0.25), P(r0, a1, -0.25)];
      for (const k of [0, 2, 1, 0, 3, 2]) face.push(q[k].x, q[k].y, q[k].z);
      const w = [P(r0, a0, -B.thick), P(r1, a0, -B.thick), P(r1, a1, -B.thick), P(r0, a1, -B.thick)];
      for (const k of [0, 1, 2, 0, 2, 3]) under.push(w[k].x, w[k].y, w[k].z);
      if (i === RINGS - 1) {
        const e = [P(BR, a0, -B.thick), P(BR, a1, -B.thick), P(BR, a1, 0.3), P(BR, a0, 0.3)];
        for (const k of [0, 1, 2, 0, 2, 3]) under.push(e[k].x, e[k].y, e[k].z);
      }
    }
    const geo = (pos, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return coloured(g, col); };
    const shell = new THREE.Mesh(merge([geo(face, [0.07, 0.075, 0.09]), geo(under, [0.27, 0.28, 0.31])]), dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), { scale: 0.1, bump: 0.6, tint: 0.3, rough: 0.3, wear: 0.1 }));
    bowl.add(shell);
    // Ribs under it, out from the hub, and the hub.
    const ribs = [];
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU;
      for (let i = 0; i < 10; i++) {
        const r0 = 3 + i / 10 * (BR - 3), r1 = 3 + (i + 1) / 10 * (BR - 3);
        const p0 = local(r0 * Math.cos(a), r0 * Math.sin(a), -B.thick), p1 = local(r1 * Math.cos(a), r1 * Math.sin(a), -B.thick);
        const g = new THREE.BoxGeometry(0.7, 0.8, p0.distanceTo(p1) + 0.1);
        const m = new THREE.Matrix4().lookAt(p0, p1, new THREE.Vector3(0, 1, 0)).setPosition(p0.clone().add(p1).multiplyScalar(0.5).add(new THREE.Vector3(0, -0.35, 0)));
        ribs.push(coloured(g.applyMatrix4(m), DARK));
      }
    }
    ribs.push(coloured(new THREE.CylinderGeometry(4, 4.4, 3, 24).translate(0, -1.6, 0), DARK));
    ribs.push(coloured(new THREE.TorusGeometry(BR + 0.1, 0.55, 6, 96).rotateX(Math.PI / 2).translate(0, B.depth + 0.1, 0), STEEL));
    bowl.add(new THREE.Mesh(merge(ribs), metal));
    const rimLamps = [];
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; rimLamps.push(coloured(new THREE.BoxGeometry(0.7, 0.7, 0.7).translate(Math.sin(a) * (BR + 0.3), B.depth + 0.7, -Math.cos(a) * (BR + 0.3)), RED_LAMP)); }
    bowl.add(new THREE.Mesh(merge(rimLamps), lampMat));
  }
  // The panels: a grid of them over the face, pale, each turned to the face
  // where it is. One comes off for each panel the rules let go.
  const CELL = 5, cells = [];
  for (let u = -BR + CELL / 2; u < BR; u += CELL) for (let v = -BR + CELL / 2; v < BR; v += CELL) if (Math.hypot(u, v) < BR - CELL * 0.45) cells.push({ u, v, gone: false });
  const panelGeo = new THREE.BoxGeometry(CELL * 0.94, 0.18, CELL * 0.94);
  const panelMat = dress(new THREE.MeshStandardMaterial({ color: 0xd8dbe2, metalness: 0.3, roughness: 0.42 }), { scale: 0.18, bump: 0.5, tint: 0.2, rough: 0.2, wear: 0.05 });
  const panels = new THREE.InstancedMesh(panelGeo, panelMat, cells.length);
  const PM = new THREE.Matrix4(), PQ = new THREE.Quaternion(), PS = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
  const panelPose = (c, out) => out.compose(local(c.u, c.v, 0.05), PQ.setFromUnitVectors(UP, normalAt(c.u, c.v)), PS);
  const tint = new THREE.Color();
  cells.forEach((c, i) => { panels.setMatrixAt(i, panelPose(c, PM)); panels.setColorAt(i, tint.setScalar(0.85 + 0.15 * rnd())); });
  panels.frustumCulled = false;
  bowl.add(panels);
  bowl.traverse((o) => { o.frustumCulled = false; });
  const VERTEX = L(M.s, M.x, Y + B.vertex);
  bowl.position.copy(VERTEX); bowl.rotation.x = B.tilt;
  bowl.updateMatrix();
  const bowlRest = bowl.matrix.clone().invert();       // from where the bowl stands to its own frame

  // Panels coming down (one per mark: from the bowl to the ground) and lying.
  const MOST = 60;
  const loose = new THREE.InstancedMesh(panelGeo, panelMat, MOST);
  loose.count = 0; loose.frustumCulled = false;
  root.add(loose);
  const falling = new Map(), lying = [];   // falling: mark id → { from, to, spin }; lying: matrices
  const W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  // The cell over a point of the ground, of those still on the bowl.
  function cellOver(s, x) {
    let best = -1, least = Infinity;
    const P = { s: 0, x: 0, y: 0 };
    cells.forEach((c, i) => {
      if (c.gone) return;
      bowlAt(c.u, c.v, 0, P);
      const d = Math.hypot(P.s - s, P.x - x);
      if (d < least) { least = d; best = i; }
    });
    return best;
  }

  // --- The feed arm: a boom from the rim up to the focus, with the horn there.
  const FOCUS = BR * BR / (4 * B.depth);
  const armRoot0 = (() => { const p = bowlAt(0, -BR, 0); return L(p.s, p.x, Y + p.y); })();
  const armTip0 = (() => { const p = bowlAt(0, 0, FOCUS); return L(p.s, p.x, Y + p.y); })();
  const ARM = CFG.DISH_ARM, armRoot1 = L(ARM.s, ARM.x + ARM.hx, Y + ARM.h / 2), armTip1 = L(ARM.s, ARM.x - ARM.hx, Y + ARM.h / 2);
  const armLen = armRoot0.distanceTo(armTip0);
  const arm = new THREE.Group();
  root.add(arm);
  {
    // Made along -z from its root: four rails, braced, a horn at the end.
    const parts = [], H = 1.6;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(coloured(new THREE.BoxGeometry(0.35, 0.35, armLen).translate(i * H, j * H, -armLen / 2), STEEL));
    for (let z = 2; z < armLen - 2; z += 3.2) {
      parts.push(coloured(new THREE.BoxGeometry(2 * H, 0.22, 0.22).translate(0, H, -z), DARK), coloured(new THREE.BoxGeometry(2 * H, 0.22, 0.22).translate(0, -H, -z), DARK));
      parts.push(coloured(new THREE.BoxGeometry(0.22, 2 * H, 0.22).translate(H, 0, -z), DARK), coloured(new THREE.BoxGeometry(0.22, 2 * H, 0.22).translate(-H, 0, -z), DARK));
    }
    parts.push(coloured(new THREE.CylinderGeometry(1.2, 2.6, 4, 16).rotateX(-Math.PI / 2).translate(0, 0, -armLen + 1.5), PALE));
    parts.push(coloured(new THREE.BoxGeometry(4, 4, 2).translate(0, 0, -armLen + 4.2), DARK));
    arm.add(new THREE.Mesh(merge(parts), metal));
    arm.add(new THREE.Mesh(coloured(new THREE.TorusGeometry(1.6, 0.18, 6, 20).translate(0, 0, -armLen - 0.4), CYAN_LAMP), lampMat));
    arm.traverse((o) => { o.frustumCulled = false; });
  }
  const placeArm = (rootAt, dir) => { arm.position.copy(rootAt); arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir); };
  const dir0 = armTip0.clone().sub(armRoot0).normalize(), dir1 = armTip1.clone().sub(armRoot1).normalize();
  placeArm(armRoot0, dir0);

  // --- The column of light, from the face of the bowl along its axis.
  const beamU = { ...shared, uOn: { value: 1 } };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: beamU, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  beam.frustumCulled = false; beam.renderOrder = 3;
  bowl.add(beam);
  const BEAM_R = 2.2, BEAM_LONG = 4800;
  beam.position.set(0, 1, 0); beam.scale.set(BEAM_R, BEAM_LONG, BEAM_R);

  // --- The light, while the mech is in here; what it was is put back after.
  const FOG = new THREE.Color(0.2, 0.11, 0.16), MURK = new THREE.Color(0.32, 0.2, 0.2);
  const was = {
    fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, back: scene.background ? scene.background.clone() : null, env: scene.environmentIntensity, expo: renderer.toneMappingExposure,
    hemi: lights.hemi.color.clone(), ground: lights.hemi.groundColor.clone(), hemiI: lights.hemi.intensity,
    key: lights.key.color.clone(), keyI: lights.key.intensity, keyAt: lights.key.position.clone(), rim: lights.rim.color.clone(), rimI: lights.rim.intensity, rimAt: lights.rim.position.clone(), fillI: lights.fill.intensity,
  };
  const dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(root.matrix);
  const keyAt = dir(sun.x, 0.22, sun.z), rimAt = dir(-0.6, 0.3, 0.7), rockAt = dir(ROCK_DIR.x, ROCK_DIR.y, ROCK_DIR.z);
  let inside = false, clock = 0, flick = 0, armT = -1, gone = 0, lead = 0;
  // Where the way in comes out of cloud: the first stretch drawn as this place.
  const outOf = (stage.sections.find((q) => q.look === 'dish' && q.from < A.entryS) || {}).from;

  function enter() { root.visible = true; }
  function leave() {
    root.visible = false;
    scene.fog.color.copy(was.fog); scene.fog.near = was.near; scene.fog.far = was.far; if (was.back) scene.background.copy(was.back);
    scene.environmentIntensity = was.env; renderer.toneMappingExposure = was.expo;
    lights.hemi.color.copy(was.hemi); lights.hemi.groundColor.copy(was.ground); lights.hemi.intensity = was.hemiI;
    lights.key.color.copy(was.key); lights.key.intensity = was.keyI; lights.key.position.copy(was.keyAt);
    lights.rim.color.copy(was.rim); lights.rim.intensity = was.rimI; lights.rim.position.copy(was.rimAt); lights.fill.intensity = was.fillI;
  }

  // A one-off from the simulation.
  function consume(e) {
    if (e.type === 'dishshake') flick = 1;
  }

  // Once a picture. Returns whether the mech is in here: in this arena, or
  // on a stretch of the path drawn as the plateau (stage 6's way in and its
  // lift-off, look 'dish'), or past its far rim where the stage ends there.
  // And once a stage that ends the game is clear, the last picture is here.
  function frame(sim, dt, camera, fx, show = null) {
    const s = sim.player.s, last = stage.arenas.at(-1) === A;
    const end = !!ending && sim.state === 'clear';
    const here = end || (sim.mode === 'arena' ? sim.stage.arena === A && s > A.entryS - 60
      : stage.sections[stage.sectionIndex(s)].look === 'dish' || (last && !!A.exitS && s >= A.exitS));
    if (here !== inside) { inside = here; if (here) enter(); else leave(); }
    if (ending && !end) ending.stop();
    if (!inside) return false;
    clock += dt;
    shared.uTime.value = clock % 1000;
    // In the last picture the dish is down, however the run got there.
    const d = end ? DOWN : sim.dish || { arm: 'up', fall: 'up', downT: -1 };
    // Past the far rim the dish is down and the shield out, however the run got there.
    const past = end || (sim.mode !== 'arena' && !!A.exitS && s > A.exitS);
    // A scene up over the wreck (fx.sky: sky-opens) lets the shield go on
    // going out, at that rate, while the simulation stands still; what it
    // drew on is kept (lead), so nothing comes back when play does.
    if (d.fall !== 'down') lead = 0;
    else if (show && show.fx.sky) lead += dt * show.fx.sky;
    const since = d.fall === 'down' && !end ? sim.t - d.downT + lead : past ? 60 : -1;

    // The light: dusk, and darker once the shield is out; by night in the last picture.
    gone = since < 0 ? 0 : Math.min(1, since / 3);
    if (end) {
      ending.frame(dt, camera);
      byNight(ending.flash);
    } else {
      // Coming out of the cloud on the way in (stage 6), the cloud's murk thins.
      const murk = sim.mode === 'arena' || s >= A.entryS || !outOf ? 0 : 1 - smooth(clamp((s - outOf) / 170, 0, 1));
      scene.fog.color.copy(FOG).multiplyScalar(1 - 0.35 * gone).lerp(MURK, murk);
      scene.fog.near = lerp(320, 6, murk); scene.fog.far = lerp(5200, 240, murk);
      if (scene.background) scene.background.copy(scene.fog.color);
      scene.environmentIntensity = lerp(0.5, 0.35, gone);
      renderer.toneMappingExposure = 1.15;
      lights.hemi.intensity = lerp(0.95, 0.75, gone); lights.fill.intensity = 0.25;
      // Set each picture: on the path the place before it sets them too.
      lights.hemi.color.setRGB(0.42, 0.4, 0.68); lights.hemi.groundColor.setRGB(0.2, 0.11, 0.1);
      // The key is the sun's, low at one side, until the shield is out; then
      // the asteroid's burning, from overhead, and the last of the sun is the rim.
      const burning = gone > 0.5, k = Math.abs(gone * 2 - 1);
      lights.key.color.setRGB(1, burning ? 0.5 : 0.56, burning ? 0.27 : 0.32); lights.key.position.copy(burning ? rockAt : keyAt);
      lights.key.intensity = (burning ? 1.25 : 1.35) * k;
      if (burning) lights.rim.color.setRGB(1, 0.52, 0.42); else lights.rim.color.setRGB(0.55, 0.62, 1);
      lights.rim.position.copy(burning ? keyAt : rimAt); lights.rim.intensity = 0.7 * k;
    }

    // The sky: cells go overhead once the arm is down, and all of them once the
    // dish is: the hole is over the rival as it gets up out of the wreck, and
    // the last of them are out about ten seconds after the fall.
    if (d.arm !== 'up' && armT < 0) armT = clock;
    skyU.uGone.value = past ? 0.45 : armT < 0 ? 0 : Math.min(0.45, (clock - armT) / 40);
    skyU.uDark.value = since < 0 ? 0 : since * since * 1.6;
    // In the last picture the asteroid is gone: it is what is falling.
    skyU.uSeen.value = since < 0 || end ? 0 : smooth(clamp((since - 0.8) / 2.4, 0, 1));
    // The rock: it grows as it comes, and on the climb past the far rim, as the mech goes up to it.
    asteroid.frame({
      eye: EYE.copy(camera.position).applyMatrix4(inverse), dt, fade: skyU.uSeen.value, air: AIR, haze: 0.12,
      veil: past ? 1 - smooth(clamp((s - A.exitS - 80) / 560, 0, 1)) : 1,      // the mech is up through the cloud before the climb has the rock
      angle: Math.max(ROCK_SEEN * Math.min(1.1, 1 + Math.max(0, since) * 0.006), past ? rockAngle(s, A.exitS) : 0),
    });
    skyU.uDim.value = end ? 1 : 1 - 0.25 * gone;
    night.uNight.value = end ? 1 : 0;

    // The dome goes out with the dish, flickering.
    blown.uniforms.uEye.value.copy(camera.position).applyMatrix4(inverse);
    blown.uniforms.uCalm.value = since < 0 ? 0.35 : lerp(0.35, 0.9, Math.min(1, since / 6));
    domeU.uOn.value = since < 0 ? 1 : since < 1.2 ? (Math.floor(clock * 24) % 3 ? 1 : 0.2) * (1 - since / 1.2) : 0;
    footMat.color.setRGB(0.35, 1.2, 1.9).multiplyScalar(domeU.uOn.value);

    // The column: it flickers when the dish is shaken, thins and stutters once
    // the arm is down, and goes out as the dish falls.
    flick = Math.max(0, flick - dt * 4);
    const thin = d.arm === 'up' ? 1 : 0.45, stutter = d.arm === 'up' ? 1 : (Math.sin(clock * 37) > -0.6 ? 1 : 0.15);
    const fall = d.fall === 'up' ? 1 : d.fall === 'thrown' ? 0.8 : d.fall === 'give' ? (Math.floor(clock * 30) % 2 ? 0.6 : 0.1) : 0;
    beamU.uOn.value = (1 - 0.7 * flick) * stutter * fall;
    beam.visible = beamU.uOn.value > 0.01;
    beam.scale.set(BEAM_R * thin, BEAM_LONG, BEAM_R * thin);

    // Panels: one off the bowl for each new mark, falling to where it lands,
    // and then lying there.
    const seen = new Set();
    for (const m of sim.guns) {
      if (m.panel === undefined) continue;
      seen.add(m.id);
      if (!falling.has(m.id)) {
        const i = cellOver(m.s - A.cs, m.x - A.cx);
        if (i >= 0) { cells[i].gone = true; panels.setMatrixAt(i, PM.makeScale(0, 0, 0)); panels.instanceMatrix.needsUpdate = true; }
        const from = new THREE.Matrix4();
        if (i >= 0) bowl.updateMatrix(), from.multiplyMatrices(bowl.matrix, panelPose(cells[i], PM));
        else from.makeTranslation(m.x - A.cx, m.top, -(m.s - A.cs));
        falling.set(m.id, { m, from, to: L(m.s - A.cs, m.x - A.cx, Y + 0.3), spin: [(rnd() - 0.5) * 6, (rnd() - 0.5) * 6, (rnd() - 0.5) * 6] });
      }
    }
    let n = 0;
    for (const [id, f] of falling) {
      if (!seen.has(id)) {
        // Down: it lies where it landed, a little askew.
        falling.delete(id);
        if (lying.length < MOST - 8) lying.push(new THREE.Matrix4().compose(f.to, Q.setFromEuler(E.set((rnd() - 0.5) * 0.25, rnd() * TAU, (rnd() - 0.5) * 0.25)), PS));
        continue;
      }
      const k = clamp(1 - f.m.t / f.m.fuse, 0, 1), drop = Math.max(0, (k - 0.08) / 0.92) ** 2;
      f.from.decompose(W, Q, SC);
      W.lerp(f.to, drop);
      Q.multiply(QS.setFromEuler(E.set(f.spin[0] * drop, f.spin[1] * drop, f.spin[2] * drop)));
      const shake = k < 0.08 ? 0.15 * Math.sin(clock * 60) : 0;
      loose.setMatrixAt(n++, PM.compose(W.add(V0.set(shake, 0, 0)), Q, PS));
    }
    for (const mtx of lying) loose.setMatrixAt(n++, mtx);
    loose.count = n; loose.instanceMatrix.needsUpdate = true;

    // The mount gives; the bowl comes down face first beyond it, and lies there.
    const bowlMark = sim.guns.find((m) => m.bowl);
    const [fs, fx_] = CFG.DISH_FALL_AT;
    if (d.fall === 'down') {
      setBowl(1, fs, fx_);
      upper.visible = false; shards.visible = true;
    } else if (d.fall === 'falling' && bowlMark) {
      const k = clamp(1 - bowlMark.t / bowlMark.fuse, 0, 1);
      setBowl(k, fs, fx_);
      upper.visible = true; shards.visible = k > 0.3;
      upper.rotation.set(-0.08 - 0.2 * k, 0, 0.05 * k); upper.scale.set(1, Math.max(0.02, 1 - 1.4 * k), 1);
    } else if (d.fall === 'give') {
      const j = 0.01 * Math.sin(clock * 40);
      upper.rotation.set(-0.08 + j, 0, 0.03); upper.scale.set(1, 0.97, 1);
      bowl.position.copy(VERTEX).add(V0.set(0, -0.8, -0.6)); bowl.rotation.set(B.tilt - 0.1 + j, 0, 0.02);
    } else {
      upper.rotation.set(0, 0, 0); upper.scale.set(1, 1, 1); upper.visible = true; shards.visible = false;
      bowl.position.copy(VERTEX); bowl.rotation.set(B.tilt, 0, 0);
    }
    // The arm: up, coming down across its strip, or lying there. (One still
    // up when the bowl goes comes down with it.)
    const armMark = sim.guns.find((m) => m.arm);
    if (d.arm === 'up' && d.fall !== 'up' && d.fall !== 'thrown') {
      placeArm(armRoot0, dir0); arm.updateMatrix(); bowl.updateMatrix();
      PM.multiplyMatrices(bowl.matrix, bowlRest).multiply(arm.matrix).decompose(arm.position, arm.quaternion, SC);
    } else if (d.arm === 'down') placeArm(armRoot1, dir1);
    else if (armMark) {
      const k = clamp(1 - armMark.t / armMark.fuse, 0, 1), e = k * k;
      placeArm(V0.copy(armRoot0).lerp(armRoot1, e), V1.copy(dir0).lerp(dir1, e).add(V2.set(0, Math.sin(k * Math.PI) * 0.6, 0)).normalize());
    } else placeArm(armRoot0, dir0);

    // Red lamps blink; the station's lamps go with the shield. By night what
    // is left of them is low, and slow to pulse.
    lampMat.color.setScalar(end ? 0.07 + 0.025 * Math.sin(clock * 1.3) : since < 0 ? 1 : since < 1.2 ? (Math.floor(clock * 24) % 2 ? 1 : 0.3) : 0.35);
    return here;
  }
  // The last picture's light: starlight from the sky, and a fireball's flash
  // from where it is (flash: { k, dir, col }, from art/ending.js).
  function byNight(flash) {
    scene.fog.color.copy(NIGHT); scene.fog.near = 700; scene.fog.far = 7000;
    if (scene.background) scene.background.copy(NIGHT);
    scene.environmentIntensity = 0.025 + 0.04 * flash.k;
    renderer.toneMappingExposure = 1.15;
    lights.hemi.color.setRGB(0.2, 0.26, 0.5); lights.hemi.groundColor.setRGB(0.02, 0.02, 0.03);
    lights.hemi.intensity = 0.55 + 0.25 * flash.k;
    lights.key.color.setRGB(0.45, 0.55, 0.9).lerp(flash.col, clamp(flash.k, 0, 1));
    lights.key.position.copy(flash.dir).transformDirection(root.matrix);
    lights.key.intensity = 0.3 + 0.45 * flash.k;
    lights.rim.color.setRGB(0.25, 0.3, 0.6); lights.rim.position.copy(rimAt); lights.rim.intensity = 0.35;
    lights.fill.intensity = 0.05;
    night.uFlash.value.copy(flash.col).multiplyScalar(0.06 * flash.k);
  }
  // The bowl, k of the way through its fall: turned over face first, beyond
  // the mount, the turn leading the drop, so that its rim stays clear of the
  // ground on the way.
  function setBowl(k, fs, fx_) {
    const e = smooth(k);
    bowl.rotation.set(lerp(B.tilt, -Math.PI, e), 0, 0.04 * Math.sin(k * Math.PI));
    const s = lerp(M.s, fs, e), x = lerp(M.x, fx_, e), y = lerp(B.vertex, B.depth + 0.4, k * k) + 14 * Math.sin(Math.PI * k);
    bowl.position.copy(L(s, x, Y + y));
  }
  const V0 = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), SC = new THREE.Vector3(), QS = new THREE.Quaternion();

  // The last picture, where the stage ends the game: the falling stars, in this place.
  const ending = stage.ending ? buildEnding({ root, inverse, radiant: ROCK_DIR }) : null;
  const DOWN = { arm: 'down', fall: 'down', downT: -1 }, NIGHT = new THREE.Color(0.02, 0.03, 0.058);

  // ending: what render.js asks of the last picture (where to stand the camera), where there is one.
  // place: what it is as light goes (mood.js): another matter with the shield out.
  return { frame, consume, sky, ending, get place() { return gone > 0.5 ? 'dish-bare' : 'dish'; } };
}
