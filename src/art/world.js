// world.js — the places: the sky (stars, gas, a sun, a ringed planet), the
// station's hull swept along the path with its panelling drawn into textures,
// the structures standing on it, the trench's buttresses and pipes, the
// conduit's ribs and lamps, the obstacles, and the boss's arena: stage 1's
// drum, or the carrier's flight deck. Everything that never moves is merged
// into a few big meshes. A stage that is not the station (stage.look) has its
// place built by a file of its own: the coast is src/art/coast.js, the city's
// streets src/art/city.js, stage 6's drop and climb src/art/starfall.js, and
// its seam and hangar door src/art/rock.js (which starfall.js builds). So has an
// arena that is neither the drum nor the deck: the plaza is src/art/plaza.js,
// the storm stage 5's engine is fought in src/art/storm.js, stage 4's relay
// hall is src/art/hall.js, and stage 6's core src/art/core.js and its shield
// station, where the dish is, src/art/dish.js.

import * as THREE from 'three';
import { FLOOR_MARGIN, WALL_MARGIN } from '../stage.js';
import { gapHalfWidth } from '../sim.js';
import { makeFrame } from '../rail.js';
import { SUN_DIR } from './lighting.js';
import { buildCity } from './city.js';
import { buildCoast } from './coast.js';
import { buildDesert } from './desert.js';
import { buildPlaza } from './plaza.js';
import { buildSpace } from './space.js';
import { buildHall } from './hall.js';
import { buildCore } from './core.js';
import { buildDish } from './dish.js';
import { buildStorm } from './storm.js';
import { buildRock } from './rock.js';
import { buildStarfall } from './starfall.js';

const TILE = 40;              // world units one repeat of the panel texture covers
const DECK = 420;             // how far the hull reaches either side of the path
const TAU = Math.PI * 2;

// Light colours, linear. Under 1 they read as paint; over, they bloom.
const LINE = [0.09, 0.56, 0.7], LINE_HOT = [0.22, 1.2, 1.5], AMBER = [1.5, 0.62, 0.12], GREEN = [0.25, 1.7, 0.9];
const RED = [2.0, 0.3, 0.15], WINDOW = [1.1, 0.8, 0.45], COOL = [0.3, 0.9, 1.1], VIOLET = [1.0, 0.3, 1.3];

// --- Path coordinates to world space -----------------------------------------
export function pathTools(rail) {
  const F = makeFrame(), W = [0, 0, 0];
  const vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3();
  // A matrix placing something at (s, x, y), with local -Z pointing along the path.
  function placeAt(s, x, y, m) {
    rail.frame(s, F);
    vx.set(F.r[0], F.r[1], F.r[2]); vy.set(F.u[0], F.u[1], F.u[2]); vz.set(-F.t[0], -F.t[1], -F.t[2]);
    m.makeBasis(vx, vy, vz);
    m.setPosition(F.p[0] + F.r[0] * x + F.u[0] * y, F.p[1] + F.r[1] * x + F.u[1] * y, F.p[2] + F.r[2] * x + F.u[2] * y);
    return m;
  }
  function world(s, x, y, v) { rail.toWorld(s, x, y, W); return v.set(W[0], W[1], W[2]); }
  const P = (s, x, y) => { rail.toWorld(s, x, y, W); return [W[0], W[1], W[2]]; };
  return { placeAt, world, P };
}

// --- Hull panelling, drawn once into four textures ----------------------------
// Colour, height (turned into a normal map), roughness and metalness, and
// the small lamps set into it.
function panelTextures(renderer) {
  const N = 1024;
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cA = canvas(), cH = canvas(), cR = canvas(), cE = canvas();
  const A = cA.getContext('2d'), H = cH.getContext('2d'), R = cR.getContext('2d'), E = cE.getContext('2d');
  let seed = 3;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const grey = (v, b = 1.06) => `rgb(${Math.round(v * 240)},${Math.round(v * 250)},${Math.round(Math.min(1, v * b) * 255)})`;
  const orm = (rough, metal) => `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
  A.fillStyle = grey(0.16); A.fillRect(0, 0, N, N);            // the seams between panels
  H.fillStyle = '#000'; H.fillRect(0, 0, N, N);
  R.fillStyle = orm(0.8, 0.5); R.fillRect(0, 0, N, N);
  E.fillStyle = '#000'; E.fillRect(0, 0, N, N);

  const rects = [];
  const split = (x, y, w, h, depth) => {
    if (depth > 5 || Math.max(w, h) < 96 || (depth > 1 && rand() < 0.2)) { rects.push([x, y, w, h]); return; }
    if (w > h * (0.7 + rand() * 0.6)) { const k = Math.round(w * (0.3 + rand() * 0.4) / 16) * 16; split(x, y, k, h, depth + 1); split(x + k, y, w - k, h, depth + 1); }
    else { const k = Math.round(h * (0.3 + rand() * 0.4) / 16) * 16; split(x, y, w, k, depth + 1); split(x, y + k, w, h - k, depth + 1); }
  };
  split(0, 0, N, N, 0);

  for (const [x, y, w, h] of rects) {
    const v = 0.42 + rand() * 0.26, level = 0.55 + rand() * 0.35, rough = 0.34 + rand() * 0.3, kind = rand();
    const all = (fn) => { fn(A); fn(H); fn(R); };
    A.fillStyle = grey(v); H.fillStyle = grey(level * 0.6, 1); R.fillStyle = orm(rough, 0.85);
    all((c) => c.fillRect(x + 2, y + 2, w - 4, h - 4));
    H.fillStyle = grey(level, 1); H.fillRect(x + 5, y + 5, w - 10, h - 10);      // a bevelled edge
    // Fine streaks of wear.
    for (let i = 0; i < 5; i++) {
      A.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.04})`;
      A.fillRect(x + 6 + rand() * (w - 12), y + 6, 1 + rand() * 2, h - 12);
    }
    if (kind < 0.2 && w > 60 && h > 60) {
      // A vent: slats.
      const vw = w * 0.6, vh = h * 0.5, vx = x + (w - vw) / 2, vy = y + (h - vh) / 2;
      for (let j = 0; j + 5 < vh; j += 9) {
        A.fillStyle = grey(0.07); H.fillStyle = '#000'; R.fillStyle = orm(0.9, 0.3);
        all((c) => c.fillRect(vx, vy + j, vw, 5));
      }
    } else if (kind < 0.4 && w > 70 && h > 70) {
      // A hatch: a raised plate with a groove round it and bolts at the corners.
      const m = 16;
      A.fillStyle = grey(0.14); H.fillStyle = '#000';
      A.fillRect(x + m, y + m, w - 2 * m, h - 2 * m); H.fillRect(x + m, y + m, w - 2 * m, h - 2 * m);
      A.fillStyle = grey(v * 1.12); H.fillStyle = grey(Math.min(1, level + 0.12), 1);
      A.fillRect(x + m + 3, y + m + 3, w - 2 * m - 6, h - 2 * m - 6); H.fillRect(x + m + 3, y + m + 3, w - 2 * m - 6, h - 2 * m - 6);
      for (const [bx, by] of [[x + m + 9, y + m + 9], [x + w - m - 9, y + m + 9], [x + m + 9, y + h - m - 9], [x + w - m - 9, y + h - m - 9]]) {
        H.fillStyle = '#fff'; H.beginPath(); H.arc(bx, by, 3, 0, TAU); H.fill();
        A.fillStyle = grey(0.3); A.beginPath(); A.arc(bx, by, 3, 0, TAU); A.fill();
      }
    } else if (kind < 0.5) {
      // A lamp strip.
      const along = w > h, lw = along ? Math.min(w - 24, 70) : 5, lh = along ? 5 : Math.min(h - 24, 70);
      const lx = x + (w - lw) / 2, ly = y + (h - lh) / 2;
      E.fillStyle = rand() < 0.7 ? 'rgb(60,200,235)' : 'rgb(255,170,60)';
      E.fillRect(lx, ly, lw, lh);
      A.fillStyle = grey(0.08); A.fillRect(lx - 2, ly - 2, lw + 4, lh + 4);
    } else if (kind < 0.58 && w > 80) {
      // Hazard paint along one edge.
      R.fillStyle = orm(0.7, 0.2); R.fillRect(x + 6, y + 6, w - 12, 12);
      for (let i = 0; i < w - 12; i += 16) {
        A.fillStyle = (i / 16) % 2 ? '#15181c' : '#b9791c';
        A.fillRect(x + 6 + i, y + 6, Math.min(16, w - 12 - i), 12);
      }
    } else if (kind < 0.66) {
      // Stencilled markings: a row of small blocks.
      A.fillStyle = 'rgba(225,232,240,0.7)';
      for (let i = 0, bx = x + 12; i < 5 && bx < x + w - 16; i++) { const bw = 4 + rand() * 10; A.fillRect(bx, y + h - 20, bw, 6); bx += bw + 4; }
    }
    // A point of light on a few panels.
    if (rand() < 0.1) { E.fillStyle = rand() < 0.5 ? 'rgb(255,90,50)' : 'rgb(120,230,255)'; E.fillRect(x + 10 + rand() * (w - 24), y + 10 + rand() * (h - 24), 4, 4); }
  }

  // Height to normals.
  const src = H.getImageData(0, 0, N, N).data, cN = canvas(), ctxN = cN.getContext('2d'), out = ctxN.createImageData(N, N);
  const at = (px, py) => src[(((py + N) % N) * N + ((px + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * 2.2, ny = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
      out.data[i] = (nx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
    }
  }
  ctxN.putImageData(out, 0, 0);

  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: tex(cA, true), normalMap: tex(cN, false), orm: tex(cR, false), emissiveMap: tex(cE, true) };
}

// --- A heap of triangles, built up and then made into one mesh -----------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Mass {
  constructor(seed = 1) { this.pos = []; this.uv = []; this.col = []; this.seed = seed; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  // Corners in order round the face. toward: a point the face should look at
  // (or, with away = true, look away from). uvs: one [u, v] per corner; left
  // out, the panelling is laid on at its true size from a random spot.
  quad(a, b, c, d, col, toward, away, uvs) {
    if (!uvs) {
      const u = dist(a, b) / TILE, v = dist(a, d) / TILE, ou = this.rnd(), ov = this.rnd();
      uvs = [[ou, ov], [ou + u, ov], [ou + u, ov + v], [ou, ov + v]];
    }
    let flip = false;
    if (toward) {
      const n = cross(sub(b, a), sub(c, a));
      flip = dot(n, sub(toward, a)) < 0;
      if (away) flip = !flip;
    }
    const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], pts = [a, b, c, d];
    for (const i of order) { this.pos.push(pts[i][0], pts[i][1], pts[i][2]); this.uv.push(uvs[i][0], uvs[i][1]); this.col.push(col[0], col[1], col[2]); }
  }
  // Eight corners, numbered by which end of each of three axes: i + 2j + 4k.
  box(c, col) {
    const mid = [0, 0, 0];
    for (const p of c) { mid[0] += p[0] / 8; mid[1] += p[1] / 8; mid[2] += p[2] / 8; }
    for (const f of [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]]) this.quad(c[f[0]], c[f[1]], c[f[2]], c[f[3]], col, mid, true);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

// --- The sky -----------------------------------------------------------------
function buildSky() {
  const group = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 20), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN_DIR.clone() } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.02; a *= 0.5; } return s; }
      float stars(vec3 d, float scale, float rare) {
        vec3 g = d * scale, id = floor(g), f = fract(g) - 0.5;
        float h = hash(id);
        return smoothstep(rare, 1.0, h) * smoothstep(0.32, 0.0, length(f)) * (0.6 + 2.4 * hash(id + 7.0));
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(vec3(0.003, 0.006, 0.014), vec3(0.006, 0.018, 0.034), smoothstep(-0.3, 0.6, d.y));
        // A band of gas across the sky, teal on one side and magenta on the other.
        float band = exp(-pow((d.y - 0.22 + 0.35 * d.x) * 2.0, 2.0));
        float n1 = fbm(d * 2.3 + vec3(3.1, 0.0, 1.7)), n2 = fbm(d * 3.7 + 7.3), n3 = fbm(d * 9.0 - 2.0);
        col += vec3(0.015, 0.15, 0.19) * pow(n1, 3.0) * 2.6 * band * (0.6 + 0.8 * n3);
        col += vec3(0.2, 0.035, 0.19) * pow(n2, 4.0) * 2.4 * band;
        col *= 1.0 - 0.75 * smoothstep(0.52, 0.7, fbm(d * 5.0 + 11.0)) * band;        // dark lanes of dust
        col += vec3(0.8, 0.9, 1.0) * stars(d, 230.0, 0.986);
        col += vec3(1.0, 0.85, 0.7) * stars(d, 90.0, 0.992) * 1.6;
        float sd = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.82, 0.6) * (pow(sd, 1400.0) * 40.0 + pow(sd, 60.0) * 0.3 + pow(sd, 7.0) * 0.05);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10;
  group.add(sky);

  // A gas giant with a ring, low ahead and to the left.
  const at = new THREE.Vector3(-0.42, 0.24, -0.88).normalize().multiplyScalar(3300);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 40), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN_DIR.clone() } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vP = position / 900.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float swirl = noise(vec2(vP.x * 3.0 + vP.z * 2.0, vP.y * 14.0)) * 0.12;
        float bands = noise(vec2(1.7, (vP.y + swirl) * 9.0)) * 0.7 + noise(vec2(4.2, (vP.y + swirl) * 31.0)) * 0.3;
        vec3 base = mix(vec3(0.05, 0.11, 0.2), vec3(0.3, 0.26, 0.34), bands);
        base = mix(base, vec3(0.5, 0.36, 0.3), smoothstep(0.62, 0.9, bands) * 0.6);
        float lit = smoothstep(-0.08, 0.5, dot(n, uSun));
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 col = base * (0.01 + 0.36 * lit) + vec3(0.1, 0.36, 0.52) * rim * (0.06 + 0.6 * lit);
        gl_FragColor = vec4(col, 1.0);
      }`,
    fog: false,
  }));
  planet.position.copy(at);
  planet.rotation.set(0.3, 0, 0.35);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1150, 1900, 128, 1), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: SUN_DIR.clone() } },
    vertexShader: 'varying vec2 vXY; void main() { vXY = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vXY;
      float hash(float p) { return fract(sin(p * 91.345) * 47453.5453); }
      void main() {
        float r = (length(vXY) - 1150.0) / 750.0;
        float lanes = 0.35 + 0.65 * hash(floor(r * 46.0)) * (0.5 + 0.5 * hash(floor(r * 11.0) + 3.0));
        float a = smoothstep(0.0, 0.06, r) * smoothstep(1.0, 0.9, r) * lanes;
        gl_FragColor = vec4(vec3(0.42, 0.44, 0.5) * a * 0.34, a * 0.75);
      }`,
    transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
  }));
  ring.position.copy(at);
  ring.rotation.set(Math.PI / 2 - 0.42, 0.25, 0);
  planet.renderOrder = -9; ring.renderOrder = -8;
  group.add(planet, ring);
  return group;
}

// --- The world -----------------------------------------------------------------
// lights: the scene's lamps (lighting.js), for a place that changes them as it goes.
// The world's armour: panel-lined, its colours in its vertices. (The gallery
// makes one for what it shows of a stage's.)
export function solidMaterial(renderer) {
  const textures = panelTextures(renderer);
  return new THREE.MeshStandardMaterial({
    map: textures.map, normalMap: textures.normalMap, roughnessMap: textures.orm, metalnessMap: textures.orm,
    emissiveMap: textures.emissiveMap, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.2,
    vertexColors: true, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(0.85, 0.85),
  });
}

// --- The drum's lamps going out ------------------------------------------------
// With the warden destroyed the station is dead: the reactor's light dies, and
// then the drum's lamps go out ring by ring from the middle, the wall's from
// its foot up, until nothing is lit but the mech. The scene that shows it
// (meridian-dark) sets `fx.dark`; without one it happens all the same once
// the stage is clear, and they stay out, so play never comes back to a lit
// drum. A new run lights them again.
const REACTOR_DIES = 2.4;     // seconds the reactor's light takes to die
const RINGS_FROM = 2.0;       // when the first ring goes, after it begins to die
const RINGS_SPEED = 24;       // metres a second the dark goes out from the middle
const LEFT = 0.2;             // how much of the scene's own light is left at the end
const DARK_GLSL = {
  vertexHead: 'uniform vec3 uMid; uniform vec3 uUp; varying float vR; varying float vH;\n',
  vertex: 'vec3 dWorld = (modelMatrix * vec4(transformed, 1.0)).xyz - uMid; vH = dot(dWorld, uUp); vR = length(dWorld - uUp * vH);\n',
  // reach: how far out the dark has to come to put a lamp out. Near the edge
  // of the dark a lamp stutters before it goes. The reactor's well is the core's.
  fragmentHead: `uniform float uFront; uniform float uCore; uniform float uTime; varying float vR; varying float vH;
    float drumLit() {
      float reach = vR + max(vH, 0.0) * 0.5;
      float lit = smoothstep(uFront - 1.5, uFront + 0.5, reach);
      float edge = 1.0 - smoothstep(0.0, 5.0, abs(reach - uFront));
      lit *= 1.0 - edge * step(0.45, fract(sin(floor(uTime * 22.0) * 7.1 + floor(reach * 0.7) * 3.3) * 43758.5));
      return vR < 14.0 && vH < 3.0 ? uCore : lit;
    }
  `,
  lamp: ['#include <color_fragment>', 'diffuseColor.rgb *= mix(0.015, 1.0, drumLit());'],              // a lamp
  plate: ['#include <emissivemap_fragment>', 'totalEmissiveRadiance *= drumLit();'],                    // the plating's own small lamps
};
function drumLights(scene, drum, P, lights, solidMat) {
  const { A } = drum, mid = P(A.cs, A.cx, A.floorY), top = P(A.cs, A.cx, A.floorY + 1);
  const uniforms = {
    uMid: { value: new THREE.Vector3(...mid) }, uUp: { value: new THREE.Vector3(top[0] - mid[0], top[1] - mid[1], top[2] - mid[2]).normalize() },
    uFront: { value: -10 }, uCore: { value: 1 }, uTime: { value: 0 },
  };
  const dim = (mat, [at, line]) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = DARK_GLSL.vertexHead + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + DARK_GLSL.vertex);
      sh.fragmentShader = DARK_GLSL.fragmentHead + sh.fragmentShader.replace(at, at + '\n' + line);
    };
    mat.customProgramCacheKey = () => 'drum-dark-' + at;
    return mat;
  };
  scene.add(drum.solid.mesh(dim(solidMat.clone(), DARK_GLSL.plate)));
  scene.add(drum.glow.mesh(dim(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), DARK_GLSL.lamp)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(drum.linePos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(drum.lineCol, 3));
  const lines = new THREE.LineSegments(g, dim(new THREE.LineBasicMaterial({ vertexColors: true }), DARK_GLSL.lamp));
  lines.frustumCulled = false;
  scene.add(lines);
  // The scene's own light, as it was, to be put back.
  const was = Object.fromEntries(Object.entries(lights || {}).map(([k, l]) => [k, l.intensity])), env = scene.environmentIntensity;
  const last = 152 + (A.topY - A.floorY) * 0.5 + 4;      // the dark has reached the top of the wall
  let t = 0;
  function frame(sim, dt, show) {
    const out = sim.state === 'clear' && sim.mode === 'arena';
    // In the scene, from its first beat; without it, from the clear.
    if (!out) t = 0;
    else if (show && show.fx.dark) t = show.t;
    else if (!show) t += dt;
    uniforms.uTime.value += dt;
    const die = Math.min(1, t / REACTOR_DIES);
    uniforms.uCore.value = t <= 0 ? 1 : (1 - die) * (1 - die) * (Math.sin(t * 53) > -0.2 + die ? 1 : 0.15);
    uniforms.uFront.value = t <= RINGS_FROM ? -10 : 14 + (t - RINGS_FROM) * RINGS_SPEED;
    const k = 1 - (1 - LEFT) * Math.min(1, Math.max(0, t - RINGS_FROM) * RINGS_SPEED / last);
    for (const key in was) lights[key].intensity = was[key] * k;
    scene.environmentIntensity = env * k;
  }
  return { frame };
}

export function createWorld(scene, stage, rail, renderer, lights) {
  const tools = pathTools(rail), { placeAt, P } = tools, before = new Set(scene.children);
  const { sectionValue } = stage;   // this stage's own sections
  const build = { coast: buildCoast, city: buildCity, space: buildSpace, desert: buildDesert, rock: buildRock, starfall: buildStarfall }[stage.look], station = !build;
  const solidMat = solidMaterial(renderer);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true });
  const solid = new Mass(5), glow = new Mass(9);
  const linePos = [], lineCol = [];
  const seg = (a, b, col) => { linePos.push(a[0], a[1], a[2], b[0], b[1], b[2]); lineCol.push(col[0], col[1], col[2], col[0], col[1], col[2]); };
  // The deck's shield (stage 2's arena) is lines and a ring of its own, so that
  // it can go out when the fight is over (frame, below).
  const shield = { glow: new Mass(13), pos: [], col: [], mesh: null, lines: null, out: 0 };
  const shieldSeg = (a, b, col) => { shield.pos.push(a[0], a[1], a[2], b[0], b[1], b[2]); shield.col.push(col[0], col[1], col[2], col[0], col[1], col[2]); };
  let seed = 21;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const floorY = (s) => -(stage.tubeHH(s) + FLOOR_MARGIN);
  const roofY = (s) => stage.tubeHH(s) + FLOOR_MARGIN;
  const wallX = (s) => stage.tubeHW(s) + WALL_MARGIN;
  // Walls rise out of the hull where the trench begins, and stand taller than
  // the tube where there is no roof.
  const wallTop = (s) => {
    const f = floorY(s), wall = sectionValue(s, 'wall'), roof = sectionValue(s, 'roof');
    return f + wall * (roofY(s) - f + (1 - roof) * 9);
  };
  const S0 = -260, S1 = stage.arenas.at(-1).entryS, DS = 8;

  const corners = (s0, s1, x0, x1, y0, y1) => [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];
  const block = (s0, s1, x0, x1, y0, y1, col) => solid.box(corners(s0, s1, x0, x1, y0, y1), col);
  const lamp = (s0, s1, x0, x1, y0, y1, col) => glow.box(corners(s0, s1, x0, x1, y0, y1), col);
  const outline = (c, col) => { for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) seg(c[i], c[j], col); };

  // --- The hull: floor, walls, roof and the deck either side, swept along the path
  if (station) {
    // edgeA, edgeB: (s) => [x, y]. look: (s) => [x, y] the surface faces.
    const strip = (edgeA, edgeB, look, col) => {
      let ua = 0, ub = 0, pa = null, pb = null, ps = 0;
      for (let s = S0; s <= S1; s += DS) {
        const ea = edgeA(s), eb = edgeB(s), a = P(s, ea[0], ea[1]), b = P(s, eb[0], eb[1]);
        if (pa) {
          const width = dist(a, b), was = dist(pa, pb);
          if (width > 0.05 || was > 0.05) {
            const l = look(s), v0 = ps / TILE, v1 = s / TILE;
            solid.quad(pa, pb, b, a, col, P(s, l[0], l[1]), false, [[ua, v0], [ua + was / TILE, v0], [ub + width / TILE, v1], [ub, v1]]);
          }
        }
        pa = a; pb = b; ps = s;
      }
    };
    const mid = () => [0, 0], up = () => [0, 1e4];
    strip((s) => [-wallX(s), floorY(s)], (s) => [wallX(s), floorY(s)], mid, [0.8, 0.82, 0.86]);
    for (const side of [-1, 1]) {
      strip((s) => [side * wallX(s), wallTop(s)], (s) => [side * DECK, wallTop(s)], up, [0.6, 0.62, 0.66]);
      strip((s) => [side * wallX(s), floorY(s)], (s) => [side * wallX(s), wallTop(s)], mid, [0.62, 0.64, 0.7]);
      strip((s) => [side * wallX(s), roofY(s)], (s) => [side * wallX(s) * (1 - sectionValue(s, 'roof')), roofY(s)], mid, [0.5, 0.52, 0.58]);
    }

    // Lines of light: ribs across the path (they are what make speed visible)
    // and runners along it.
    const LIFT = 0.06, T = 0.07;
    for (let s = S0; s <= S1; s += 16) {
      const f = floorY(s) + LIFT, w = wallX(s);
      glow.quad(P(s - T, -w, f), P(s + T, -w, f), P(s + T, w, f), P(s - T, w, f), LINE);
      if (sectionValue(s, 'wall') > 0.5) {
        for (const side of [-1, 1]) { const x = side * (w - LIFT); glow.quad(P(s - T, x, f), P(s + T, x, f), P(s + T, x, wallTop(s)), P(s - T, x, wallTop(s)), LINE); }
      }
      if (sectionValue(s, 'roof') > 0.5) { const r = roofY(s) - LIFT; glow.quad(P(s - T, -w, r), P(s + T, -w, r), P(s + T, w, r), P(s - T, w, r), LINE); }
    }
    for (let s = S0, i = 0; s < S1; s += DS, i++) {
      const n = s + DS, f0 = floorY(s) + LIFT, f1 = floorY(n) + LIFT;
      const runner = (k0, k1, y0, y1, col, t = T) => glow.quad(P(s, k0 - t, y0), P(s, k0 + t, y0), P(n, k1 + t, y1), P(n, k1 - t, y1), col);
      for (const k of [-1, 1]) runner(k * (wallX(s) - 0.2), k * (wallX(n) - 0.2), f0, f1, LINE_HOT, 0.1);      // the floor's edges
      if (i % 2 === 0) { runner(0, 0, f0, f1, LINE); for (const k of [-0.5, 0.5]) runner(k * wallX(s), k * wallX(n), f0, f1, LINE); }
      if (sectionValue(s, 'wall') > 0.5) {
        for (const side of [-1, 1]) {
          const x0 = side * (wallX(s) - LIFT), x1 = side * (wallX(n) - LIFT);
          glow.quad(P(s, x0, wallTop(s) - 0.12), P(s, x0, wallTop(s)), P(n, x1, wallTop(n)), P(n, x1, wallTop(n) - 0.12), LINE_HOT);
          if (i % 2) glow.quad(P(s, x0, -T), P(s, x0, T), P(n, x1, T), P(n, x1, -T), LINE);
        }
      }
    }
  }

  // --- What stands on the hull ---------------------------------------------------
  if (station) {
    // A tower: stacked blocks, strips of lit windows facing the path, a beacon on top.
    const tower = (s, x, side, base, w, len, h, tint) => {
      let y = base, tw = w, tl = len;
      const tiers = 1 + Math.floor(rand() * 3);
      for (let t = 0; t < tiers; t++) {
        const th = h * (t === 0 ? 0.5 : 0.5 / (tiers - 1 || 1)) * (0.8 + rand() * 0.4);
        block(s - tl / 2, s + tl / 2, x - tw / 2, x + tw / 2, y, y + th, tint);
        const face = x - side * (tw / 2 + 0.06), col = rand() < 0.6 ? WINDOW : COOL;
        for (let k = 0, rows = 1 + Math.floor(rand() * 3); k < rows; k++) {
          const wy = y + th * (0.25 + 0.6 * rand());
          lamp(s - tl * 0.38, s + tl * 0.38, face - 0.04, face + 0.04, wy, wy + 0.35, col);
        }
        y += th; tw *= 0.55 + rand() * 0.3; tl *= 0.55 + rand() * 0.3;
      }
      if (rand() < 0.6) { block(s - 0.25, s + 0.25, x - 0.25, x + 0.25, y, y + 6 + rand() * 12, tint); y += 7; }
      lamp(s - 0.4, s + 0.4, x - 0.4, x + 0.4, y, y + 0.7, RED);
    };
    for (let s = S0 + 30; s < S1 - 30; s += 44) {
      const open = sectionValue(s, 'open'), roofed = sectionValue(s, 'roof') > 0.5;
      for (const side of [-1, 1]) {
        const base = wallTop(s), wx = wallX(s);
        // Pylons close beside the open stretches, for something to rush past.
        if (open > 0.9 && Math.round(s / 44) % 2 === 0) {
          const x = side * (wx + 9 + rand() * 6), h = 22 + rand() * 30;
          block(s - 1.4, s + 1.4, x - 1.4, x + 1.4, base, base + h, [0.5, 0.52, 0.58]);
          block(s - 2, s + 2, x - 2, x + 2, base, base + 1.2, [0.4, 0.42, 0.46]);
          lamp(s - 1.5, s + 1.5, x - 1.5, x + 1.5, base + h, base + h + 0.35, LINE_HOT);
          lamp(s - 1.45, s + 1.45, x - side * 1.45 - 0.04, x - side * 1.45 + 0.04, base + h * 0.3, base + h * 0.3 + 3, AMBER);
        }
        if (roofed) continue;
        // Buildings on the deck, bigger the further out.
        const n = 1 + Math.floor(rand() * 2);
        for (let k = 0; k < n; k++) {
          const far = rand(), x = side * (wx + 26 + far * 330);
          const w = 10 + far * 46 + rand() * 12, len = 12 + rand() * 30, h = 10 + far * far * 150 + rand() * 26;
          const shade = 0.5 - far * 0.2 + rand() * 0.1;
          tower(s + (rand() - 0.5) * 30, x, side, base - 0.5, w, len, h, [shade, shade * 1.03, shade * 1.1]);
        }
      }
    }

    // The trench: buttresses with a lamp, and two runs of pipe along each wall.
    for (let s = S0; s < S1; s += DS) {
      if (sectionValue(s, 'wall') < 0.95) continue;
      const n = s + DS, roofed = sectionValue(s, 'roof') > 0.5;
      for (const side of [-1, 1]) {
        const w0 = wallX(s), f = floorY(s), top = wallTop(s);
        if (!roofed) {
          for (const [h, r] of [[0.32, 0.42], [0.62, 0.3]]) {
            const y = f + (top - f) * h;
            solid.box([P(s, side * (w0 - 2 * r), y - r), P(n, side * (wallX(n) - 2 * r), y - r), P(s, side * w0, y - r), P(n, side * wallX(n), y - r),
              P(s, side * (w0 - 2 * r), y + r), P(n, side * (wallX(n) - 2 * r), y + r), P(s, side * w0, y + r), P(n, side * wallX(n), y + r)], [0.36, 0.38, 0.44]);
          }
        }
        if (Math.round(s / DS) % 6 === 0) {
          if (roofed) continue;
          const x0 = side * (w0 - 1.5), x1 = side * w0;
          block(s - 1.5, s + 1.5, Math.min(x0, x1), Math.max(x0, x1), f, top, [0.5, 0.52, 0.6]);
          lamp(s - 0.12, s + 0.12, x0 - 0.05, x0 + 0.05, f + 1.5, top - 1.5, Math.round(s / DS) % 12 === 0 ? AMBER : LINE);
          block(s - 2.2, s + 2.2, Math.min(x1, x1 + side * 5), Math.max(x1, x1 + side * 5), top, top + 1.6, [0.42, 0.44, 0.5]);    // a cap on the deck
        }
      }
    }

    // The conduit: a frame every so often, and bars of light along the roof.
    for (let s = S0; s < S1; s += 24) {
      if (sectionValue(s, 'roof') < 0.95) continue;
      const w = wallX(s), f = floorY(s), r = roofY(s), tint = [0.46, 0.48, 0.56];
      block(s - 1.2, s + 1.2, -w, -w + 1.3, f, r, tint);
      block(s - 1.2, s + 1.2, w - 1.3, w, f, r, tint);
      block(s - 1.2, s + 1.2, -w, w, r - 1.2, r, tint);
      block(s - 1.2, s + 1.2, -w, w, f, f + 0.45, tint);
      const col = Math.round(s / 24) % 4 === 0 ? AMBER : LINE_HOT;
      for (const side of [-1, 1]) lamp(s - 0.2, s + 0.2, side * (w - 1.36) - 0.04, side * (w - 1.36) + 0.04, f + 1, r - 1.6, col);
      lamp(s - 0.2, s + 0.2, -w + 1.6, w - 1.6, r - 1.28, r - 1.22, col);
      for (const k of [-0.5, 0.5]) lamp(s + 3, s + 15, k * w - 0.3, k * w + 0.3, r - 0.2, r - 0.08, [0.5, 0.9, 1.0]);
    }
  }

  // --- Obstacles -------------------------------------------------------------------
  const HAZARD = [0.82, 0.74, 0.66];
  const doors = [];           // { index, update(obstacle) }: whatever closes, moved each frame
  const tinted = (geo, col) => {
    const n = geo.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return geo;
  };
  (station ? stage.obstacles : []).forEach((o, index) => {
    const mid = (o.s0 + o.s1) / 2;
    if (o.kind === 'box') {
      const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1);
      solid.box(c, HAZARD);
      outline(c, AMBER);
      // A band of light round the end you meet first.
      const t = 0.14, s = o.s0 - 0.05;
      lamp(s, s + 0.3, o.x0, o.x1, o.y0, o.y0 + t, AMBER); lamp(s, s + 0.3, o.x0, o.x1, o.y1 - t, o.y1, AMBER);
      lamp(s, s + 0.3, o.x0, o.x0 + t, o.y0, o.y1, AMBER); lamp(s, s + 0.3, o.x1 - t, o.x1, o.y0, o.y1, AMBER);
      return;
    }
    const w = wallX(mid), h = roofY(mid);
    if (o.closing) {
      // Two slabs that slide shut.
      const group = new THREE.Group(), half = w + Math.abs(o.gx), len = o.s1 - o.s0, tall = 2 * h + 9;
      group.matrixAutoUpdate = false;
      placeAt(mid, 0, 0, group.matrix);
      const slab = () => {
        const g = tinted(new THREE.BoxGeometry(half, tall, len), [0.9, 0.62, 0.55]);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * half / TILE, uv.getY(i) * tall / TILE);
        const m = new THREE.Mesh(g, solidMat);
        m.position.y = 4.5;
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: new THREE.Color(...RED) })));
        // Warning chevrons down the closing edge.
        for (let y = -tall / 2 + 2; y < tall / 2 - 2; y += 4) {
          const bar = new THREE.Mesh(tinted(new THREE.BoxGeometry(1.2, 0.5, len + 0.2), RED), glowMat);
          bar.position.set(0, y, 0);
          bar.userData.edge = true;
          m.add(bar);
        }
        group.add(m);
        return m;
      };
      const left = slab(), right = slab();
      for (const c of left.children) if (c.userData.edge) c.position.x = half / 2 - 1.2;
      for (const c of right.children) if (c.userData.edge) c.position.x = -half / 2 + 1.2;
      scene.add(group);
      // It slides shut as the simulation says.
      doors.push({ index, update(now) {
        const g = gapHalfWidth(now);
        left.position.x = o.gx - g - half / 2;
        right.position.x = o.gx + g + half / 2;
      } });
      return;
    }
    // A wall with a way through.
    const slab = (x0, x1, y0, y1) => { if (x1 - x0 > 0.05 && y1 - y0 > 0.05) { const c = corners(o.s0, o.s1, x0, x1, y0, y1); solid.box(c, HAZARD); outline(c, AMBER); } };
    slab(-w, o.gx - o.gw, -h, h); slab(o.gx + o.gw, w, -h, h);
    slab(o.gx - o.gw, o.gx + o.gw, o.gy + o.gh, h); slab(o.gx - o.gw, o.gx + o.gw, -h, o.gy - o.gh);
    const t = 0.22, s = o.s0 - 0.08, x0 = o.gx - o.gw, x1 = o.gx + o.gw, y0 = o.gy - o.gh, y1 = o.gy + o.gh;
    lamp(s, s + 0.3, x0 - t, x1 + t, y0 - t, y0, GREEN); lamp(s, s + 0.3, x0 - t, x1 + t, y1, y1 + t, GREEN);
    lamp(s, s + 0.3, x0 - t, x0, y0, y1, GREEN); lamp(s, s + 0.3, x1, x1 + t, y0, y1, GREEN);
  });

  // --- The arena: a drum sunk into the hull, a gate in its wall, boxes for cover
  // In here s runs north, x east, y up. a: the angle round from north.
  // Each arena of the stage that is drawn here (most are places of their own).
  let drum = null;
  for (const A of stage.arenas) {
    if (!['deck', 'plaza', 'hall', 'storm', 'core', 'dish'].includes(A.look)) {
      const R = A.radius + 2, OUT = R + 7, SEG = 96, deckY = floorY(A.entryS);
      const AP = (r, a, y) => P(A.cs + r * Math.cos(a), A.cx + r * Math.sin(a), y);
      const centre = P(A.cs, A.cx, (A.floorY + A.topY) / 2), above = P(A.cs, A.cx, 1e4);
      const planar = (pts) => pts.map((p) => [p[0] / TILE, p[2] / TILE]);
      const gw = wallX(A.entryS), gTop = roofY(A.entryS) + 4, gHalf = Math.asin(gw / R);
      const inGate = (a) => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gHalf;
      // Its lamps, and its plating with the small lamps drawn into it, are heaps
      // of their own, which can go out (drumLights, above).
      drum = { A, glow: new Mass(13), solid: new Mass(17), linePos: [], lineCol: [] };
      const dg = drum.glow, ds = drum.solid, dblock = (s0, s1, x0, x1, y0, y1, col) => ds.box(corners(s0, s1, x0, x1, y0, y1), col), dlamp = (s0, s1, x0, x1, y0, y1, col) => dg.box(corners(s0, s1, x0, x1, y0, y1), col);
      const doutline = (c, col) => { for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) drum.linePos.push(...c[i], ...c[j]), drum.lineCol.push(...col, ...col); };
      const rings = [0, 12, 30, 55, 80, 105, 130, R];
      for (let i = 0; i < SEG; i++) {
        const a0 = (i / SEG) * TAU, a1 = ((i + 1) / SEG) * TAU, am = (a0 + a1) / 2;
        // Floor.
        for (let k = 0; k < rings.length - 1; k++) {
          const q = [AP(rings[k], a0, A.floorY), AP(rings[k + 1], a0, A.floorY), AP(rings[k + 1], a1, A.floorY), AP(rings[k], a1, A.floorY)];
          const shade = 0.66 + 0.12 * (k % 2);
          ds.quad(q[0], q[1], q[2], q[3], [shade, shade * 1.02, shade * 1.08], above, false, planar(q));
        }
        // Wall: inside, outside and the top. Over the gate only the lintel.
        const lo = inGate(am) ? gTop : A.floorY, u0 = a0 * R / TILE, u1 = a1 * R / TILE;
        const uvs = [[u0, lo / TILE], [u1, lo / TILE], [u1, A.topY / TILE], [u0, A.topY / TILE]];
        ds.quad(AP(R, a0, lo), AP(R, a1, lo), AP(R, a1, A.topY), AP(R, a0, A.topY), [0.5, 0.52, 0.6], centre, false, uvs);
        ds.quad(AP(OUT, a0, Math.max(lo, deckY)), AP(OUT, a1, Math.max(lo, deckY)), AP(OUT, a1, A.topY), AP(OUT, a0, A.topY), [0.45, 0.47, 0.52], centre, true, uvs);
        ds.quad(AP(R, a0, A.topY), AP(OUT, a0, A.topY), AP(OUT, a1, A.topY), AP(R, a1, A.topY), [0.5, 0.52, 0.58], above);
        if (inGate(am)) ds.quad(AP(R, a0, gTop), AP(OUT, a0, gTop), AP(OUT, a1, gTop), AP(R, a1, gTop), [0.4, 0.42, 0.48], centre);
        // The hull outside, as far as the path's own deck reaches.
        const reach = (a) => (Math.cos(a) < -0.001 ? Math.min(640, (A.cs - A.entryS) / -Math.cos(a)) : 640);
        if (reach(a0) > OUT + 1 && reach(a1) > OUT + 1) {
          const q = [AP(OUT, a0, deckY), AP(reach(a0), a0, deckY), AP(reach(a1), a1, deckY), AP(OUT, a1, deckY)];
          solid.quad(q[0], q[1], q[2], q[3], [0.56, 0.58, 0.62], above, false, planar(q));
        }
        // Lights: rings on the floor, bands round the wall, a strip up it every other panel.
        for (const r of [30, 60, 90, 120, R - 0.4]) dg.quad(AP(r - 0.12, a0, A.floorY + 0.06), AP(r + 0.12, a0, A.floorY + 0.06), AP(r + 0.12, a1, A.floorY + 0.06), AP(r - 0.12, a1, A.floorY + 0.06), r > 140 ? LINE_HOT : LINE);
        for (const [y, col] of [[A.floorY + 14, VIOLET], [A.topY - 0.3, LINE_HOT], [(A.floorY + A.topY) / 2 + 8, LINE]]) {
          if (y > lo) dg.quad(AP(R - 0.1, a0, y - 0.18), AP(R - 0.1, a1, y - 0.18), AP(R - 0.1, a1, y + 0.18), AP(R - 0.1, a0, y + 0.18), col);
        }
        if (i % 2 === 0 && !inGate(am)) {
          const b0 = a0 + 0.004, b1 = a0 + 0.012;
          dg.quad(AP(R - 0.12, b0, A.floorY + 1), AP(R - 0.12, b1, A.floorY + 1), AP(R - 0.12, b1, A.topY - 1), AP(R - 0.12, b0, A.topY - 1), i % 8 === 0 ? VIOLET : LINE);
          // A rib standing off the wall.
          ds.box([AP(R - 1.6, a0, A.floorY), AP(R, a0, A.floorY), AP(R - 1.6, a0 + 0.02, A.floorY), AP(R, a0 + 0.02, A.floorY),
            AP(R - 0.5, a0, A.topY), AP(R, a0, A.topY), AP(R - 0.5, a0 + 0.02, A.topY), AP(R, a0 + 0.02, A.topY)], [0.42, 0.44, 0.52]);
        }
        if (i % 4 === 0) dg.quad(AP(12, a0 - 0.002, A.floorY + 0.05), AP(12, a0 + 0.002, A.floorY + 0.05), AP(R, a0 + 0.0008, A.floorY + 0.05), AP(R, a0 - 0.0008, A.floorY + 0.05), LINE);
        // A great ring hanging over it.
        const hr = 104, hy = A.topY + 30;
        ds.box([AP(hr - 5, a0, hy), AP(hr + 5, a0, hy), AP(hr - 5, a1, hy), AP(hr + 5, a1, hy), AP(hr - 3, a0, hy + 6), AP(hr + 3, a0, hy + 6), AP(hr - 3, a1, hy + 6), AP(hr + 3, a1, hy + 6)], [0.4, 0.42, 0.5]);
        if (i % 3) dg.quad(AP(hr - 0.6, a0, hy - 0.05), AP(hr + 0.6, a0, hy - 0.05), AP(hr + 0.6, a1, hy - 0.05), AP(hr - 0.6, a1, hy - 0.05), VIOLET);
      }
      // The middle of the floor: a lit well under the boss.
      for (let i = 0; i < 48; i++) {
        const a0 = (i / 48) * TAU, a1 = ((i + 1) / 48) * TAU;
        dg.quad(AP(11.6, a0, A.floorY + 0.07), AP(12.4, a0, A.floorY + 0.07), AP(12.4, a1, A.floorY + 0.07), AP(11.6, a1, A.floorY + 0.07), VIOLET);
      }
      // The gate: a frame of green light on the inside.
      const gs = A.entryS + 2.2, t = 0.4;
      dlamp(gs, gs + 0.3, -gw - t, -gw, A.floorY, gTop, GREEN); dlamp(gs, gs + 0.3, gw, gw + t, A.floorY, gTop, GREEN);
      dlamp(gs, gs + 0.3, -gw - t, gw + t, gTop, gTop + t, GREEN);
      // A ramp of floor from the path's end down into the drum.
      ds.quad(P(A.entryS - 2, -gw, floorY(A.entryS)), P(A.entryS - 2, gw, floorY(A.entryS)), P(A.entryS + 44, gw, A.floorY), P(A.entryS + 44, -gw, A.floorY), [0.7, 0.72, 0.78], above);
      // Cover: boxes of any size. A band of light near the foot, one near the
      // top, and one between on those tall enough to have a between.
      for (const o of A.cover) {
        const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1);
        ds.box(c, HAZARD);
        doutline(c, AMBER);
        const tall = o.y1 - o.y0;
        for (const y of [o.y0 + 6, o.y0 + 30, o.y1 - 6]) {
          if (y < o.y0 + 2 || y > o.y1 - 2 || (y === o.y0 + 30 && tall < 60)) continue;
          dlamp(o.s0 - 0.08, o.s1 + 0.08, o.x0 - 0.08, o.x1 + 0.08, y, y + 0.3, AMBER);
        }
        dblock(o.s0 - 1.5, o.s1 + 1.5, o.x0 - 1.5, o.x1 + 1.5, o.y0, o.y0 + 1.6, [0.5, 0.5, 0.55]);
      }
    }

    // --- The arena as a carrier's flight deck, at night: dark plating with painted
    // lines, the sea a long way below its edge, floodlights on masts, and the
    // ship's shield over it all as a dome of faint lines. Its cover is the
    // ship's own, drawn by name.
    if (A.look === 'deck') {
      const R = A.radius, RIM = R + 12, SEG = 96, Y = A.floorY, SEA_Y = Y - 16;
      const AP = (r, a, y) => P(A.cs + r * Math.cos(a), A.cx + r * Math.sin(a), y);
      const L = (s, x, y) => P(A.cs + s, A.cx + x, y);        // measured from the middle of the deck
      const above = P(A.cs, A.cx, 1e4), centre = P(A.cs, A.cx, Y);
      const planar = (pts) => pts.map((q) => [q[0] / TILE, q[2] / TILE]);
      const STEEL = [0.28, 0.29, 0.34], HULL = [0.12, 0.13, 0.16], TOWER = [0.3, 0.31, 0.36];
      const PAINT = [0.5, 0.5, 0.46], YELLOW = [0.7, 0.46, 0.05], SEA = [0.012, 0.024, 0.04], WAKE = [0.03, 0.06, 0.09];
      const SHIELD = [0.2, 1.0, 1.5], MESH = [0.035, 0.16, 0.26], FLOOD = [2.6, 2.5, 2.2];
      // A painted mark lying on the deck.
      const paint = (s0, s1, x0, x1, col) => glow.quad(L(s0, x0, Y + 0.05), L(s1, x0, Y + 0.05), L(s1, x1, Y + 0.05), L(s0, x1, Y + 0.05), col);
      const arc = (r0, r1, a0, a1, y, col) => glow.quad(AP(r0, a0, y), AP(r1, a0, y), AP(r1, a1, y), AP(r0, a1, y), col);

      const rings = [0, 15, 32, 50, 70, R, RIM];
      for (let i = 0; i < SEG; i++) {
        const a0 = (i / SEG) * TAU, a1 = ((i + 1) / SEG) * TAU;
        // The plating, out past the shield to the deck's edge.
        for (let k = 0; k < rings.length - 1; k++) {
          const q = [AP(rings[k], a0, Y), AP(rings[k + 1], a0, Y), AP(rings[k + 1], a1, Y), AP(rings[k], a1, Y)];
          const shade = 1 + 0.14 * (k % 2);
          solid.quad(q[0], q[1], q[2], q[3], [STEEL[0] * shade, STEEL[1] * shade, STEEL[2] * shade], above, false, planar(q));
        }
        // The ship's side, down to the water, and the water.
        solid.quad(AP(RIM, a0, SEA_Y), AP(RIM, a1, SEA_Y), AP(RIM, a1, Y), AP(RIM, a0, Y), HULL, centre, true);
        if (station) arc(RIM, 1400, a0, a1, SEA_Y, SEA);       // the coast has a sea of its own
        // Where the shield meets the deck, a line of light; inside it, the
        // deck's edge painted in dashes.
        shield.glow.quad(AP(R - 0.15, a0, Y + 0.07), AP(R + 0.15, a0, Y + 0.07), AP(R + 0.15, a1, Y + 0.07), AP(R - 0.15, a1, Y + 0.07), SHIELD);
        if (i % 2 === 0) arc(R - 5.4, R - 5, a0, a1, Y + 0.05, YELLOW);
        // The landing circle.
        arc(11.7, 12.1, a0, a1, Y + 0.05, PAINT);
      }
      // The wake, astern (the gate's side), and a few lines of foam beside it.
      for (const [x0, x1] of station ? [[-26, 26], [-70, -62], [58, 66]] : []) {
        glow.quad(L(-RIM, x0, SEA_Y + 0.05), L(-1300, x0 * 3, SEA_Y + 0.05), L(-1300, x1 * 3, SEA_Y + 0.05), L(-RIM, x1, SEA_Y + 0.05), WAKE);
      }
      // The runway: a dashed middle line and two long edges.
      for (let s = -78; s < 78; s += 13) if (Math.abs(s + 4) > 16) paint(s, s + 8, -0.3, 0.3, PAINT);
      for (const x of [-15, 15]) paint(-84, 84, x - 0.14, x + 0.14, PAINT);
      for (const s of [-60, 60]) paint(s - 0.2, s + 0.2, -15, 15, YELLOW);

      // The shield: lines up it and rings round it, brighter low down.
      const dome = (az, el) => P(A.cs + R * Math.cos(el) * Math.cos(az), A.cx + R * Math.cos(el) * Math.sin(az), Y + R * Math.sin(el));
      const lit = (el) => { const k = 1 - 0.75 * el / (Math.PI / 2); return [MESH[0] * k, MESH[1] * k, MESH[2] * k]; };
      for (let m = 0; m < 24; m++) {
        for (let j = 0; j < 12; j++) shieldSeg(dome(m / 24 * TAU, j / 12 * Math.PI / 2), dome(m / 24 * TAU, (j + 1) / 12 * Math.PI / 2), lit(j / 12 * Math.PI / 2));
      }
      for (const el of [0.2, 0.42, 0.66, 0.92, 1.2]) {
        for (let i = 0; i < 72; i++) shieldSeg(dome(i / 72 * TAU, el), dome((i + 1) / 72 * TAU, el), lit(el));
      }

      // Floodlights on masts round the edge, clear of the way in.
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + k * Math.PI / 3, s = (R + 6) * Math.cos(a), x = (R + 6) * Math.sin(a);
        solid.box([L(s - 0.5, x - 0.5, Y), L(s + 0.5, x - 0.5, Y), L(s - 0.5, x + 0.5, Y), L(s + 0.5, x + 0.5, Y),
          L(s - 0.3, x - 0.3, Y + 34), L(s + 0.3, x - 0.3, Y + 34), L(s - 0.3, x + 0.3, Y + 34), L(s + 0.3, x + 0.3, Y + 34)], HULL);
        glow.box([L(s - 1.6, x - 1.6, Y + 34), L(s + 1.6, x - 1.6, Y + 34), L(s - 1.6, x + 1.6, Y + 34), L(s + 1.6, x + 1.6, Y + 34),
          L(s - 1.6, x - 1.6, Y + 35.2), L(s + 1.6, x - 1.6, Y + 35.2), L(s - 1.6, x + 1.6, Y + 35.2), L(s + 1.6, x + 1.6, Y + 35.2)], FLOOD);
      }

      // Cover.
      for (const o of A.cover) {
        const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1), ms = (o.s0 + o.s1) / 2, mx = (o.x0 + o.x1) / 2;
        // A yellow line on the deck round its foot.
        for (const [s0, s1, x0, x1] of [[o.s0 - 1.6, o.s1 + 1.6, o.x0 - 1.6, o.x0 - 1.3], [o.s0 - 1.6, o.s1 + 1.6, o.x1 + 1.3, o.x1 + 1.6],
          [o.s0 - 1.6, o.s0 - 1.3, o.x0 - 1.3, o.x1 + 1.3], [o.s1 + 1.3, o.s1 + 1.6, o.x0 - 1.3, o.x1 + 1.3]]) {
          glow.quad(P(s0, x0, Y + 0.05), P(s1, x0, Y + 0.05), P(s1, x1, Y + 0.05), P(s0, x1, Y + 0.05), YELLOW);
        }
        if (o.name === 'island') {
          // The tower: rows of lit windows, the bridge's along the top, a mast.
          solid.box(c, TOWER);
          outline(c, LINE);
          for (let y = o.y0 + 6; y < o.y1 - 7; y += 5) {
            for (let s = o.s0 + 2; s < o.s1 - 2; s += 4) {
              if (rand() < 0.25) continue;
              lamp(s, s + 2.2, o.x0 - 0.06, o.x1 + 0.06, y, y + 0.9, WINDOW);
            }
          }
          lamp(o.s0 - 0.08, o.s1 + 0.08, o.x0 - 0.08, o.x1 + 0.08, o.y1 - 4.2, o.y1 - 2.8, COOL);
          // The mast stands at the far corner, out of the way of anything that
          // lands up here: it is thin, and nothing stops at it.
          const as = o.s1 - 1.2, ax = o.x1 - 1.2;
          block(as - 0.4, as + 0.4, ax - 0.4, ax + 0.4, o.y1, o.y1 + 12, HULL);
          block(as - 2.4, as + 0.4, ax - 0.2, ax + 0.2, o.y1 + 8, o.y1 + 8.4, HULL);
          lamp(as - 0.3, as + 0.3, ax - 0.3, ax + 0.3, o.y1 + 12, o.y1 + 12.6, RED);
        } else if (o.name === 'deflector') {
          // A plate raised out of the deck, its top edge lit.
          solid.box(c, HAZARD);
          outline(c, AMBER);
          lamp(o.s0 - 0.06, o.s1 + 0.06, o.x0, o.x1, o.y1 - 0.5, o.y1 - 0.15, AMBER);
        } else if (o.name === 'craft') {
          // Two parked craft, one on the other: hulls, stub wings, a lamp on each tail.
          const h = (o.y1 - o.y0) / 2;
          for (let k = 0; k < 2; k++) {
            const y0 = o.y0 + k * h, y1 = y0 + h, n = k ? 1 : 0.3;
            block(o.s0 + n, o.s1 - n, o.x0 + 1.6 + n, o.x1 - 1.6 - n, y0, y1 - 0.25, k ? [0.24, 0.1, 0.1] : [0.17, 0.18, 0.21]);
            block(ms - 3 + k, ms + 2 + k, o.x0 + 0.15, o.x1 - 0.15, y0 + h * 0.35, y0 + h * 0.6, HULL);
            lamp(o.s0 + n - 0.05, o.s0 + n + 0.25, mx - 0.5, mx + 0.5, y1 - 1.4, y1 - 0.9, k ? RED : AMBER);
          }
          outline(c, [0.16, 0.2, 0.26]);
        } else {
          solid.box(c, HAZARD);
          outline(c, AMBER);
        }
      }
    }
  }

  // A place of its own adds to the same heaps before they are made into meshes.
  const place = station ? null : build({ scene, stage, rail, renderer, lights, tools, Mass, solid, glow, seg, corners, block, lamp, floorY, roofY, wallX, doors, solidMat, glowMat });
  // An arena that is a place of its own is drawn by a file of its own, handed
  // the stage as if that arena were its only one (a stage may have two: stage 6's).
  const arenaAt = (look) => { const a = stage.arenas.find((q) => q.look === look); return a ? { ...stage, arena: a } : null; };
  // The relay hall (stage 4's arena), into the same heaps...
  const hallAt = arenaAt('hall'), coreAt = arenaAt('core'), plazaAt = arenaAt('plaza') || arenaAt('storm') || arenaAt('dish');
  const hall = hallAt ? buildHall({ scene, stage: hallAt, tools, Mass, solid, glow, seg, corners, block, lamp, solidMat, glowMat, renderer, lights }) : null;
  // ...and stage 6's core, where the crab is fought.
  const core = coreAt ? buildCore({ scene, stage: coreAt, tools, Mass, solidMat, renderer, lights, floorY, roofY, wallX }) : null;

  scene.add(solid.mesh(solidMat), glow.mesh(glowMat));
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  lg.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3));
  const lines = new THREE.LineSegments(lg, lineMat);
  lines.frustumCulled = false;
  scene.add(lines);
  if (shield.pos.length) {
    shield.mesh = shield.glow.mesh(glowMat.clone());
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(shield.pos, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(shield.col, 3));
    shield.lines = new THREE.LineSegments(sg, lineMat.clone());
    shield.lines.frustumCulled = false;
    scene.add(shield.mesh, shield.lines);
  }

  const lamps = drum ? drumLights(scene, drum, P, lights, solidMat) : null;

  const sky = place ? place.sky : buildSky();
  scene.add(sky);

  // An arena that is a place apart: while the mech is in it, nothing of what
  // the path ran through is to be seen, but what is marked as seen from both
  // (userData.both: stage 6's stones, ahead of the lift-off).
  const outside = scene.children.filter((o) => !before.has(o) && !o.userData.both);
  const apart = plazaAt && plazaAt.arena.look;
  const plaza = apart === 'plaza' ? buildPlaza({ scene, stage: plazaAt, renderer, lights, tools, Mass, approach: stage.look === 'city' ? 620 : 0 })
    : apart === 'storm' ? buildStorm({ scene, stage: plazaAt, renderer, lights, tools, Mass, solidMat, glowMat })
    : apart === 'dish' ? buildDish({ scene, stage: plazaAt, renderer, lights, tools }) : null;
  let hidden = null;
  // frame(sim, dt, camera, fx): called once a picture, for a place whose
  // light changes along the path or that has things in it that move.
  // show: the cutscene that is up (scene.js), or null: a place may read what
  // a scene asks of the scenery from show.fx, with show.t and show.bt (the
  // seconds since the scene and its beat began).
  function frame(sim, dt, camera, fx, show = null) {
    if (lamps) lamps.frame(sim, dt, show);
    if (shield.mesh) {
      // The deck's shield goes out once the stage is clear, with a flare and a
      // stutter; in coast-close, as its `dome: 'out'` asks. A new run has it lit.
      if (sim.state === 'play') shield.out = 0;
      else if (sim.state === 'clear' && (!show || show.fx.dome === 'out')) shield.out = Math.min(1, shield.out + dt / 4.5);
      const k = shield.out, stutter = k > 0 && k < 1 ? 0.55 + 0.45 * Math.sin(k * 61) * Math.sin(k * 23 + 1) : 1;
      const level = (1 + 2.2 * Math.sin(Math.PI * Math.min(1, k * 4)) * (k < 0.25 ? 1 : 0)) * (1 - k) * (1 - k) * stutter;
      shield.mesh.material.color.setScalar(level); shield.lines.material.color.setScalar(level);
      shield.mesh.visible = shield.lines.visible = level > 0.002;
    }
    if (place) place.frame(sim, dt, camera, fx, show);
    if (hall) hall.frame(sim, dt, camera, fx, show);
    if (core) core.frame(sim, dt, camera, fx, show);
    if (!plaza) return;
    const inside = plaza.frame(sim, dt, camera, fx, show);
    if (inside && !hidden) { hidden = outside.filter((o) => o.visible); for (const o of hidden) o.visible = false; }
    else if (!inside && hidden) { for (const o of hidden) o.visible = true; hidden = null; }
  }
  // Which place the mech is in, for how light behaves there (mood.js), and
  // whether it is under a roof: called once a picture, after frame().
  function where(sim) {
    const look = hidden ? apart : sim.mode === 'arena' && sim.stage.arena.look;
    if (look) return { place: look, closed: false };
    return { place: stage.look, closed: sim.mode !== 'arena' && stage.sections[stage.sectionIndex(sim.player.s)].kind === 'tunnel' };
  }
  // The scene's children that are the place itself, not anything in it.
  const scenery = new Set(scene.children.filter((o) => !before.has(o)));
  // foe: how much of its paint and of its lamps an enemy shows in this light.
  // dusty: whether dust hangs in the arena's air; the plaza has rain instead,
  // the storm its sand, and the dish's plateau is in the open.
  // consume(e): a one-off event the place shows (the flagship going up, the dish shaken).
  const consume = (e) => { if (place && place.consume) place.consume(e); if (plaza && plaza.consume) plaza.consume(e); };
  // haze: how strong the heat haze is (post.js), where the place has one.
  // ending: the last picture (art/ending.js), in the dish's place, where the stage ends the game.
  return { ...tools, floorY, doors, sky, solidMat, glowMat, frame, consume, where, scenery, dusty: !plaza, foe: place ? place.foe : { tint: 1, lamp: 1 }, get haze() { return (place && place.haze) || 0; },
    ending: (plaza && plaza.ending) || null, endingFloor: plazaAt ? plazaAt.arena.floorY : 0 };
}
