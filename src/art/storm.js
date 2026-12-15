// storm.js — stage 5's arena: a stretch of track inside the sandstorm, where
// the engine is fought (its rules are src/loco.js, and it is drawn by
// art/loco.js). world.js calls buildStorm for an arena whose `look` is
// 'storm', and hides whatever the path ran through while the mech is in here.
//
// The arena travels with the engine, so what goes by is drawn going by: the
// sand of the floor and the track on it slide from front to back at the
// train's speed (SAND_SPEED, times the engine's `sand`, which runs down to
// nothing once it is a wreck), and so does the sand in the air. The wall is
// the storm, sand going round, brown at the foot and violet at the top; the
// roof is its lid, with the sun a dull disc in it, and above that is clear sky.
// The train's cars lie along the track behind the engine (the arena's
// `train`), and drop back along it and out through the storm when the engine
// lets them go (`shed`). Over the sand the mech throws up a plume.
//
// Everything is built in the arena's own space, as the plaza is: x to the
// right as you come in, y up, z towards the gate, its middle at x = z = 0.

import * as THREE from 'three';
import { CFG } from '../config.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Colours, linear: metal and paint well under 1, lights over it.
const CHAR = [0.24, 0.23, 0.25], DARK = [0.1, 0.095, 0.105], RUST = [0.44, 0.13, 0.08], STEEL = [0.4, 0.39, 0.4];
const TARP = [0.3, 0.25, 0.17], AMBER = [2.2, 1.0, 0.25], RED = [2.4, 0.25, 0.12];
const SAND = '#7a4127', SAND_DARK = '#4b2416', SAND_LIGHT = '#9a5a36';
const TRACK_HW = 3.4;          // half the width of the track's bed
const SLEEPER = 2.4;           // from one sleeper to the next

// A small seeded generator: the storm is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };

// The sand: ripples across the way the wind runs, and darker drifts.
function sandPicture(rnd) {
  const N = 512, g = canvas(N, N);
  g.fillStyle = SAND; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) {
    const y = rnd() * N, x = rnd() * N, w = 30 + rnd() * 140, h = 1 + rnd() * 2.5;
    g.fillStyle = rnd() < 0.5 ? SAND_DARK : SAND_LIGHT;
    g.globalAlpha = 0.12 + rnd() * 0.25;
    for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) g.fillRect(x + dx, y + dy, w, h);
  }
  g.globalAlpha = 1;
  return g.canvas;
}
// The track's bed: ballast, a sleeper across it, and the two rails.
function trackPicture(rnd) {
  const W = 128, H = 128, g = canvas(W, H);
  g.fillStyle = '#3a2a22'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) { const v = 30 + rnd() * 45; g.fillStyle = `rgb(${v + 10},${v},${v - 6})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  g.fillStyle = '#241c18'; g.fillRect(4, H * 0.3, W - 8, H * 0.4);           // the sleeper
  for (const x of [0.3, 0.7]) { g.fillStyle = '#5c5a5c'; g.fillRect(x * W - 3, 0, 6, H); g.fillStyle = '#a7a2a0'; g.fillRect(x * W - 1, 0, 2, H); }
  return g.canvas;
}

export function buildStorm({ scene, stage, renderer, lights, tools, Mass, solidMat, glowMat }) {
  const A = stage.arena, Y = A.floorY, R = A.radius, TOP = A.topY;
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  tools.placeAt(A.cs, A.cx, 0, root.matrix);
  root.visible = false;
  scene.add(root);
  const rnd = seeded(5150);
  const shared = { uTime: { value: 0 }, uSand: { value: 0 }, uGo: { value: 1 }, uSun: { value: new THREE.Vector3(-0.45, 0.62, -0.64).normalize() } };
  const texture = (c, repeat = 1) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(repeat, repeat);
    return t;
  };
  const mesh = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  const L = (s, x, y) => [x, y, -s];

  // --- The sand, going by -----------------------------------------------------------
  const GROUND = R + 80, SAND_TILE = 60;
  const sandMap = texture(sandPicture(rnd), (2 * GROUND) / SAND_TILE);
  const groundMat = new THREE.MeshStandardMaterial({ map: sandMap, roughness: 0.95, metalness: 0 });
  mesh(new THREE.PlaneGeometry(2 * GROUND, 2 * GROUND).rotateX(-Math.PI / 2).translate(0, Y, 0), groundMat);
  // The track, under the train and on ahead of the engine.
  const trackMap = texture(trackPicture(rnd));
  trackMap.repeat.set(1, (2 * GROUND) / SLEEPER);
  const trackMat = new THREE.MeshStandardMaterial({ map: trackMap, roughness: 0.8, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
  mesh(new THREE.PlaneGeometry(2 * TRACK_HW, 2 * GROUND).rotateX(-Math.PI / 2).translate(0, Y + 0.05, 0), trackMat);
  // Sand blown low over the ground: long faint streaks, faster than the floor.
  const streakPic = (() => {
    const g = canvas(256, 256);
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(190,120,80,${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 30 + rnd() * 90); }
    return g.canvas;
  })();
  const streakMap = texture(streakPic, (2 * GROUND) / 90);
  const streaks = [1.2, 3.5].map((h) => mesh(new THREE.PlaneGeometry(2 * GROUND, 2 * GROUND).rotateX(-Math.PI / 2).translate(0, Y + h, 0),
    new THREE.MeshBasicMaterial({ map: streakMap, transparent: true, depthWrite: false, opacity: 0.8 }), 1));

  // --- The wall: the storm, going round --------------------------------------------
  const noise = `
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;
  const wallMat = (alpha, speed, scale) => new THREE.ShaderMaterial({
    uniforms: { ...shared, uAlpha: { value: alpha } },
    transparent: alpha < 1, depthWrite: alpha >= 1, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uAlpha; uniform vec3 uSun; varying vec3 vP; ${noise}
      void main() {
        float a = atan(vP.x, -vP.z), h = (vP.y - (${Y.toFixed(2)})) / ${(TOP - Y).toFixed(2)};
        // Going round, and the train's way through it: it streams from front to back on both sides.
        vec3 q = vec3(a * ${(scale * 6).toFixed(2)} + uTime * ${speed.toFixed(3)}, vP.y * ${(scale * 0.05).toFixed(3)} - uTime * 0.05, uTime * 0.07);
        float n = fbm(q) * 0.7 + fbm(q * 2.7 + 9.0) * 0.3;
        vec3 low = vec3(0.13, 0.065, 0.035), high = vec3(0.075, 0.045, 0.09);
        vec3 col = mix(low, high, smoothstep(0.1, 1.0, h)) * (0.55 + 0.9 * n);
        // Where the sun is, the storm is a little lighter.
        float sun = max(dot(normalize(vec3(vP.x, 0.0, vP.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
        col += vec3(0.09, 0.05, 0.025) * pow(sun, 3.0) * smoothstep(0.2, 1.0, h);
        gl_FragColor = vec4(col, uAlpha * (${alpha < 1 ? 'smoothstep(0.42, 0.72, n)' : '1.0'}));
      }`,
  });
  // From under the sand up to the lid, and no higher: from over the top of the
  // storm the lid is all there is of it.
  const wallGeo = (r) => new THREE.CylinderGeometry(r, r, TOP - Y + 3, 96, 6, true).translate(0, (TOP + Y) / 2 - 1, 0);
  mesh(wallGeo(R + 6), wallMat(1, 0.18, 1), -2);
  const inner = [mesh(wallGeo(R - 4), wallMat(0.45, 0.34, 1.6), 2), mesh(wallGeo(R - 22), wallMat(0.22, 0.5, 2.2), 2)];

  // --- The lid: the storm's roof, the sun a dull disc in it. Over it, its top:
  // a sea of brown cloud in the sun, going off into haze.
  const lidMat = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec3 vP; ${noise}
      void main() {
        vec3 q = vec3(vP.x * 0.012 + uTime * 0.02, vP.z * 0.012 + uTime * 0.06, uTime * 0.03);
        float n = fbm(q) * 0.7 + fbm(q * 3.1) * 0.3;
        vec3 col = vec3(0.07, 0.045, 0.06) * (0.6 + 0.8 * n);
        vec2 sunAt = uSun.xz / max(uSun.y, 0.2) * ${(TOP - Y).toFixed(1)};
        float d = length(vP.xz - sunAt);
        col += vec3(0.55, 0.36, 0.2) * smoothstep(26.0, 18.0, d) * (0.75 + 0.25 * n) + vec3(0.18, 0.1, 0.06) * smoothstep(110.0, 10.0, d);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  mesh(new THREE.CircleGeometry(R + 8, 96).rotateX(-Math.PI / 2).translate(0, TOP, 0), lidMat);
  const topMat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uSun; varying vec3 vP; ${noise}
      void main() {
        vec3 q = vec3(vP.x * 0.007 + uTime * 0.01, vP.z * 0.007 + uTime * 0.04, uTime * 0.02);
        float n = fbm(q) * 0.6 + fbm(q * 3.3 + 4.0) * 0.4;
        float billow = smoothstep(0.3, 0.72, n);
        // Lit on the sun's side of each billow, dark in the troughs.
        float lit = clamp(0.5 + 6.0 * (fbm(q + vec3(uSun.x, uSun.z, 0.0) * 0.02) - n) + 0.5 * billow, 0.0, 1.0);
        vec3 col = mix(vec3(0.16, 0.085, 0.05), vec3(0.62, 0.42, 0.26), billow) * (0.65 + 0.55 * lit);
        col = mix(col, vec3(0.5, 0.48, 0.5), smoothstep(250.0, 2600.0, length(vP.xz)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  mesh(new THREE.CircleGeometry(4000, 96).rotateX(-Math.PI / 2).translate(0, TOP + 1.5, 0), topMat);
  // Clear sky over it, and the sun: only to be seen from above the lid.
  const sky = mesh(new THREE.SphereGeometry(3800, 32, 16), new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        vec3 col = mix(vec3(0.55, 0.52, 0.5), vec3(0.08, 0.2, 0.55), smoothstep(-0.02, 0.5, d.y));
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.9, 0.7) * (pow(s, 900.0) * 30.0 + pow(s, 30.0) * 0.4);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }), -10);
  sky.visible = false;

  // --- The sand in the air, streaming back past the engine ---------------------------
  const COUNT = 4200, pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const r = Math.sqrt(rnd()) * R, a = rnd() * TAU;
    pos[i * 3] = Math.sin(a) * r; pos[i * 3 + 1] = Y + Math.pow(rnd(), 1.6) * (TOP - Y); pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i] = rnd();
  }
  const airGeo = new THREE.BufferGeometry();
  airGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  airGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const air = new THREE.Points(airGeo, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: `uniform float uSand; uniform float uTime; attribute float seed; varying float vA;
      void main() {
        vec3 p = position;
        // Back along the track at the train's speed and more, whirling a little as it goes.
        p.z = mod(p.z + uSand * (1.1 + 0.8 * seed) + ${R.toFixed(1)}, ${(2 * R).toFixed(1)}) - ${R.toFixed(1)};
        p.x += 6.0 * sin(uTime * (0.5 + seed) + seed * 40.0);
        p.y += 3.0 * sin(uTime * (0.7 + seed * 0.6) + seed * 17.0);
        vA = smoothstep(${R.toFixed(1)}, ${(R - 30).toFixed(1)}, length(p.xz));
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(260.0 * (0.5 + seed) / -v.z, 1.0, 9.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float vA;
      void main() { vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; gl_FragColor = vec4(0.52, 0.32, 0.2, 0.55 * vA * (1.0 - 4.0 * d)); }`,
  }));
  air.frustumCulled = false; air.renderOrder = 4;
  root.add(air);

  // --- The train: its cars behind the engine, made in code --------------------------
  // Each car is a group of its own, about its middle, so that it can drop back.
  const cars = [], wheelSpots = [];
  // The world's panelled plating, without the station's lights in it.
  const carMat = solidMat.clone();
  carMat.emissiveIntensity = 0;
  for (const c of A.train) {
    const solid = new Mass(60 + c.car), glow = new Mass(70 + c.car), len = c.s1 - c.s0, h = c.h, hx = c.hx, half = len / 2;
    // Corners of a block, along the car (a..b) and across it (x0..x1), y up from the sand.
    const box = (a, b, x0, x1, y0, y1, col, heap = solid) => heap.box([L(a, x0, Y + y0), L(b, x0, Y + y0), L(a, x1, Y + y0), L(b, x1, Y + y0), L(a, x0, Y + y1), L(b, x0, Y + y1), L(a, x1, Y + y1), L(b, x1, Y + y1)], col);
    // The underframe, bogies at each end, and the coupling ahead.
    const deck = c.name === 'box' || c.name === 'tender' ? 3 : 3.2;
    box(-half + 1, half - 1, -hx + 0.6, hx - 0.6, 1.6, deck, DARK);
    for (const e of [-1, 1]) {
      box(e * (half - 6) - 3.4, e * (half - 6) + 3.4, -hx + 1.4, hx - 1.4, 0.6, 1.8, STEEL);
      for (const k of [-1.7, 1.7]) for (const side of [-1, 1]) wheelSpots.push({ car: cars.length, s: e * (half - 6) + k, x: side * (hx - 1.3) });
    }
    box(half - 0.4, half + 1.6, -0.6, 0.6, 2.1, 2.9, STEEL);
    // Its body, by kind. The cover is the whole of the box from the sand to its
    // top (stage.js), and the body fills it.
    if (c.name === 'tender') {
      box(-half + 0.4, half - 0.4, -hx, hx, deck, h - 1.2, CHAR);
      box(-half + 1.2, half - 1.2, -hx + 0.8, hx - 0.8, h - 1.2, h, RUST);
      box(-half + 0.2, half - 0.2, -hx - 0.1, hx + 0.1, deck + 1.4, deck + 2.0, RUST);
      for (const k of [-1, 1]) box(k * half * 0.45 - 2, k * half * 0.45 + 2, -2, 2, h, h + 0.3, STEEL);
    } else if (c.name === 'flat') {
      box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.7, RUST);
      // What it carries, under a tarpaulin lashed down over it.
      box(-half + 1.2, half - 1.2, -hx + 0.4, hx - 0.4, deck + 0.7, h, TARP);
      for (let k = -half + 4; k < half - 2; k += 5) box(k - 0.15, k + 0.15, -hx + 0.3, hx - 0.3, deck + 0.6, h + 0.08, DARK);
    } else if (c.name === 'box') {
      box(-half + 0.3, half - 0.3, -hx, hx, deck, h - 0.6, CHAR);
      box(-half + 0.1, half - 0.1, -hx - 0.05, hx + 0.05, h - 0.6, h, DARK);
      // Ribs down its sides, a door in each, and a red band.
      for (let k = -half + 2; k <= half - 2; k += 4) box(k - 0.25, k + 0.25, -hx - 0.2, hx + 0.2, deck, h - 0.6, DARK);
      box(-4, 4, -hx - 0.3, hx + 0.3, deck + 0.4, h - 1.6, STEEL);
      box(-half + 0.3, half - 0.3, -hx - 0.12, hx + 0.12, h - 3.2, h - 2.4, RUST);
    } else {
      // A tanker: a long round tank on its deck, as near as boxes go.
      box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.6, DARK);
      const r = (h - deck - 0.6) / 2, mid = deck + 0.6 + r;
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI - Math.PI / 2, a1 = ((i + 1) / 8) * Math.PI - Math.PI / 2;
        const x0 = Math.sin(a0) * r * 1.05, x1 = Math.sin(a1) * r * 1.05;
        box(-half + 1.5, half - 1.5, Math.min(x0, x1) - 0.1, Math.max(x0, x1) + 0.1, mid - Math.cos(Math.min(Math.abs(a0), Math.abs(a1))) * r, mid + Math.cos(Math.min(Math.abs(a0), Math.abs(a1))) * r, i % 2 ? CHAR : [0.13, 0.12, 0.13]);
      }
      box(-2, 2, -1.2, 1.2, h - 0.3, h, STEEL);
      box(-half + 1.5, half - 1.5, -0.25, 0.25, h - 0.05, h + 0.1, RUST);
    }
    // Lamps at its corners, red, and a white one at each end.
    for (const e of [-1, 1]) for (const side of [-1, 1]) box(e * (half - 0.6) - 0.3, e * (half - 0.6) + 0.3, side * hx - 0.12, side * hx + 0.12, h - 1.2, h - 0.8, RED, glow);
    const g = new THREE.Group();
    g.add(solid.mesh(carMat), glow.mesh(glowMat));
    g.position.set(0, 0, -((c.s0 + c.s1) / 2 - A.cs));
    root.add(g);
    cars.push({ g, c, at: g.position.z });
  }
  // Their wheels, turning.
  const wheelGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.5, 16).rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.85, roughness: 0.45 }), wheelSpots.length);
  wheels.frustumCulled = false;
  root.add(wheels);
  const WM = new THREE.Matrix4(), WR = new THREE.Matrix4();

  // --- The light, while the mech is in here; what it was is put back after.
  const FOG = new THREE.Color(0.085, 0.05, 0.045), CLEAR = new THREE.Color(0.42, 0.48, 0.58);
  const was = {
    fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, back: scene.background.clone(), env: scene.environmentIntensity, expo: renderer.toneMappingExposure,
    hemi: lights.hemi.color.clone(), ground: lights.hemi.groundColor.clone(), hemiI: lights.hemi.intensity,
    key: lights.key.color.clone(), keyI: lights.key.intensity, keyAt: lights.key.position.clone(), rim: lights.rim.color.clone(), rimI: lights.rim.intensity, rimAt: lights.rim.position.clone(), fillI: lights.fill.intensity,
  };
  const dir = (v) => v.clone().transformDirection(root.matrix);
  const keyAt = dir(shared.uSun.value), rimAt = dir(new THREE.Vector3(0.5, 0.3, 0.8));
  let inside = false, clock = 0, slid = 0, above = 0;
  function enter() {
    root.visible = true;
    lights.hemi.color.setRGB(0.62, 0.46, 0.36); lights.hemi.groundColor.setRGB(0.26, 0.12, 0.07);
    lights.key.color.setRGB(1, 0.72, 0.46); lights.key.position.copy(keyAt);
    lights.rim.color.setRGB(0.62, 0.42, 0.85); lights.rim.position.copy(rimAt);
  }
  function leave() {
    root.visible = false;
    scene.fog.color.copy(was.fog); scene.fog.near = was.near; scene.fog.far = was.far; scene.background.copy(was.back);
    scene.environmentIntensity = was.env; renderer.toneMappingExposure = was.expo;
    lights.hemi.color.copy(was.hemi); lights.hemi.groundColor.copy(was.ground); lights.hemi.intensity = was.hemiI;
    lights.key.color.copy(was.key); lights.key.intensity = was.keyI; lights.key.position.copy(was.keyAt);
    lights.rim.color.copy(was.rim); lights.rim.intensity = was.rimI; lights.rim.position.copy(was.rimAt); lights.fill.intensity = was.fillI;
  }

  const P = new THREE.Vector3(), V = new THREE.Vector3(), UP = new THREE.Vector3();
  // Once a picture. Returns whether the mech is in here.
  function frame(sim, dt, camera, fx) {
    const here = sim.mode === 'arena' && sim.player.s > A.entryS - 60;
    if (here !== inside) { inside = here; if (here) enter(); else leave(); }
    if (!inside) return false;
    clock += dt;
    const loco = [sim.boss, sim.leaving].find((b) => b && b.kind === 'loco'), go = loco ? loco.sand : 1, shed = loco ? loco.shed : 0;
    const v = CFG.SAND_SPEED * CFG.BASE_SPEED * go;
    slid += v * dt;
    shared.uTime.value = clock % 1000; shared.uSand.value = slid; shared.uGo.value = go;
    sandMap.offset.y = (slid / SAND_TILE) % 1;
    trackMap.offset.y = (slid / SLEEPER) % 1;
    streakMap.offset.y = ((slid * 1.4 + clock * 20) / 90) % 1;
    streaks.forEach((m, i) => { m.material.opacity = (0.35 + 0.45 * go) * (i ? 0.6 : 1); });
    // The cars: where the engine has let them go to.
    for (const q of cars) { q.g.position.z = q.at + shed; q.g.visible = q.c.s1 - A.cs - shed > -R - 40; }
    for (let i = 0; i < wheelSpots.length; i++) {
      const w = wheelSpots[i], q = cars[w.car];
      WM.makeTranslation(w.x, Y + 1.2, q.g.position.z - w.s).multiply(WR.makeRotationX(-slid / 1.2));
      wheels.setMatrixAt(i, WM);
    }
    wheels.instanceMatrix.needsUpdate = true;

    // Over the top of the storm it is clear, and bright.
    const p = sim.player;
    above = lerp(above, p.y > TOP + 2 ? 1 : 0, 1 - Math.exp(-2.5 * dt));
    sky.visible = above > 0.01;
    for (const m of inner) m.visible = above < 0.99;
    scene.fog.color.copy(FOG).lerp(CLEAR, above); scene.fog.near = lerp(30, 400, above); scene.fog.far = lerp(330, 3800, above);
    scene.background.copy(scene.fog.color);
    scene.environmentIntensity = lerp(0.28, 0.8, above);
    renderer.toneMappingExposure = lerp(1.15, 1.0, above);
    lights.hemi.intensity = lerp(0.75, 1.1, above); lights.key.intensity = lerp(0.55, 2.2, above); lights.rim.intensity = lerp(0.7, 0.5, above); lights.fill.intensity = lerp(0.18, 0.3, above);

    // Low over the sand the mech throws up a plume behind it.
    const over = p.y - Y;
    if (over < CFG.SAND_HOVER + 4 && !p.grounded && dt > 0) {
      const k = 1 - (over - CFG.SAND_HOVER) / 4;
      tools.world(p.s, p.x, Y + 0.3, P);
      tools.world(p.s, p.x, Y + 1.3, UP); UP.sub(P).normalize();
      tools.world(p.s - 1, p.x, Y + 0.3, V); V.sub(P).normalize();
      for (let i = 0; i < Math.round(6 * k); i++) {
        const q = V.clone().multiplyScalar(v * 0.6 + 8 * Math.random()).addScaledVector(UP, 4 + 6 * Math.random());
        q.x += (Math.random() - 0.5) * 8; q.z += (Math.random() - 0.5) * 8;
        fx.spawn({ p: P, v: q, size: 1.1 + Math.random() * 1.3, grow: 2.4, color: PLUME, gain: 0.35 * k, life: 0.7 + 0.4 * Math.random(), drag: 1.2, fade: 1.3 });
      }
    }
    return true;
  }
  const PLUME = new THREE.Color(0.55, 0.32, 0.2);

  return { frame };
}
