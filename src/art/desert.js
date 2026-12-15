// desert.js — stage 5's place: the desert by day, under the train. world.js
// hands over to buildDesert for a stage whose `look` is 'desert'; the storm the
// path ends in is storm.js's, which hides all of this while the mech is in it.
//
// For now it is what the battle car is tried in (?path=train): the sand to the
// horizon, mesas along it, the sun, the track down the middle of the tube, and
// poles along the line. The distance along the path is measured along the
// train, so what is fixed to the ground goes by at the train's speed on top of
// the level's (SAND_SPEED of BASE_SPEED), the fight on the path included:
// there the level is held, and only the ground goes by. That is drawing only.
//
// What the stage lays on the path is the battle car: its hull ('carhull'), its
// towers ('cartower') and its mast ('carmast') are the model art/battlecar.js
// draws, which render.js places, so nothing is drawn for them here.
//
// Everything is in the world's space: the path runs straight along -z, and its
// floor is the sand at y = 0 (stage.js lays the path to keep it so).

import * as THREE from 'three';
import { CFG } from '../config.js';

const lerp = (a, b, k) => a + (b - a) * k;
const TRACK_HW = 3.4;          // half the width of the track's bed
const SLEEPER = 2.4;           // from one sleeper to the next
const GROUND = 3200;           // half the size of the sand that is drawn
const SAND_TILE = 70;          // one picture of the sand, across
const POLES = 40, POLE_EVERY = 55, POLE_X = -34;

// A small seeded generator: the desert is the same every time.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };

// The sand: pale, with ripples across the way the wind runs, darker drifts,
// and scrub here and there.
function sandPicture(rnd) {
  const N = 512, g = canvas(N, N);
  g.fillStyle = '#c69a68'; g.fillRect(0, 0, N, N);
  const blot = (x, y, r, col, a) => { g.globalAlpha = a; g.fillStyle = col; for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) { g.beginPath(); g.ellipse(x + dx, y + dy, r * 1.8, r, 0, 0, Math.PI * 2); g.fill(); } };
  for (let i = 0; i < 60; i++) blot(rnd() * N, rnd() * N, 20 + rnd() * 60, rnd() < 0.5 ? '#b0835a' : '#d6b07c', 0.18 + rnd() * 0.2);
  for (let i = 0; i < 1100; i++) {
    const y = rnd() * N, x = rnd() * N, w = 20 + rnd() * 120, h = 1 + rnd() * 2;
    g.fillStyle = rnd() < 0.5 ? '#9c7350' : '#e0bf8c';
    g.globalAlpha = 0.1 + rnd() * 0.22;
    for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) g.fillRect(x + dx, y + dy, w, h);
  }
  for (let i = 0; i < 90; i++) blot(rnd() * N, rnd() * N, 1.5 + rnd() * 3, '#5d5032', 0.5 + rnd() * 0.3);
  g.globalAlpha = 1;
  return g.canvas;
}
// The track's bed: ballast, a sleeper across it, and the two rails.
function trackPicture(rnd) {
  const W = 128, H = 128, g = canvas(W, H);
  g.fillStyle = '#7a6656'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) { const v = 80 + rnd() * 60; g.fillStyle = `rgb(${v + 14},${v},${v - 12})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  g.fillStyle = '#4a3a2e'; g.fillRect(4, H * 0.3, W - 8, H * 0.4);           // the sleeper
  for (const x of [0.3, 0.7]) { g.fillStyle = '#5c5a5c'; g.fillRect(x * W - 3, 0, 6, H); g.fillStyle = '#d8d2cc'; g.fillRect(x * W - 1, 0, 2, H); }
  return g.canvas;
}

// The sky: blue overhead, pale at the horizon, the sun and its glow, and the
// mesas standing along the horizon, blue with distance.
function buildSky(sun) {
  const uniforms = { uSun: { value: sun.clone() }, uFog: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 40, 24), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uSun, uFog; varying vec3 vDir;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
      // How high the mesas stand at an angle round the horizon: flat tops, steep sides.
      float mesas(float a) {
        float n = noise(a * 5.0) * 0.6 + noise(a * 13.0 + 7.0) * 0.4;
        float tops = smoothstep(0.52, 0.6, n) * (0.022 + 0.018 * noise(a * 3.0 + 2.0));
        float far = smoothstep(0.35, 0.7, noise(a * 9.0 + 31.0)) * 0.012;
        return max(tops, far) + 0.002 * noise(a * 90.0);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = max(d.y, 0.0);
        vec3 top = vec3(0.09, 0.22, 0.52), hor = vec3(0.62, 0.66, 0.7);
        vec3 col = mix(hor, top, pow(up, 0.5));
        float sd = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.85, 0.6) * (pow(sd, 6.0) * 0.25 + pow(sd, 60.0) * 0.5) + vec3(1.0, 0.95, 0.85) * pow(sd, 2000.0) * 8.0;
        // The mesas, hazy with distance; the side towards the sun a little lit.
        float a = atan(d.x, -d.z), h = mesas(a);
        if (d.y < h) {
          vec3 rock = mix(vec3(0.46, 0.3, 0.24), vec3(0.6, 0.58, 0.62), 0.55);
          rock *= 0.85 + 0.25 * max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
          col = mix(rock, hor, 0.35);
        }
        // Below the horizon it is the haze over the sand.
        col = mix(col, uFog, smoothstep(0.004, -0.02, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10;
  return { sky, uniforms };
}

export function buildDesert({ scene, renderer, lights, tools, floorY }) {
  const rnd = seeded(7331);
  // The morning sun, low ahead and to the left of the line.
  const SUN = new THREE.Vector3(-0.42, 0.5, -0.76).normalize();
  const { sky, uniforms: skyU } = buildSky(SUN);
  const texture = (c, rx, ry) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rx, ry);
    return t;
  };
  const group = new THREE.Group();
  scene.add(group);
  const mesh = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; group.add(m); return m; };

  // --- The sand, and the track on it: they go along with the mech, and their
  // pictures slide back the other way.
  const sandMap = texture(sandPicture(rnd), (2 * GROUND) / SAND_TILE, (2 * GROUND) / SAND_TILE);
  const sand = mesh(new THREE.PlaneGeometry(2 * GROUND, 2 * GROUND).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandMap, roughness: 0.96, metalness: 0 }));
  const TRACK = 1600;
  const trackMap = texture(trackPicture(rnd), 1, (2 * TRACK) / SLEEPER);
  const track = mesh(new THREE.PlaneGeometry(2 * TRACK_HW, 2 * TRACK).rotateX(-Math.PI / 2).translate(0, 0.06, 0),
    new THREE.MeshStandardMaterial({ map: trackMap, roughness: 0.8, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }));
  // The bank the track is laid on, a little wider, and darker.
  const bank = mesh(new THREE.PlaneGeometry(2 * TRACK_HW + 3, 2 * TRACK).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a6c54, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
  // Sand blown low over the ground, faster than the ground.
  const streakPic = (() => {
    const g = canvas(256, 256);
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(235,205,160,${0.04 + rnd() * 0.1})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 30 + rnd() * 90); }
    return g.canvas;
  })();
  const STREAK = 600;
  const streakMap = texture(streakPic, (2 * STREAK) / 90, (2 * STREAK) / 90);
  const streaks = mesh(new THREE.PlaneGeometry(2 * STREAK, 2 * STREAK).rotateX(-Math.PI / 2).translate(0, 1.0, 0),
    new THREE.MeshBasicMaterial({ map: streakMap, transparent: true, depthWrite: false, opacity: 0.6 }), 1);

  // --- Poles along the line, on the far side, with their wires.
  const poleGeo = new THREE.CylinderGeometry(0.22, 0.28, 9, 6).translate(0, 4.5, 0);
  const armGeo = new THREE.BoxGeometry(3.2, 0.25, 0.25).translate(0, 8.3, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, POLES), arms = new THREE.InstancedMesh(armGeo, poleMat, POLES);
  poles.frustumCulled = arms.frustumCulled = false;
  group.add(poles, arms);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2420, transparent: true, opacity: 0.6 });
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(POLES * 2 * 6), 3));
  const wires = new THREE.LineSegments(wireGeo, wireMat);
  wires.frustumCulled = false;
  group.add(wires);

  // --- The light.
  const FOG = new THREE.Color(0.66, 0.62, 0.56);
  const keyAt = SUN.clone();
  function light() {
    scene.fog.color.copy(FOG); scene.fog.near = 260; scene.fog.far = 3000;
    if (scene.background) scene.background.copy(FOG);
    scene.environmentIntensity = 0.75;
    renderer.toneMappingExposure = 1.0;
    lights.hemi.color.setRGB(0.62, 0.72, 0.95); lights.hemi.groundColor.setRGB(0.45, 0.34, 0.22); lights.hemi.intensity = 1.0;
    lights.key.color.setRGB(1, 0.92, 0.8); lights.key.intensity = 2.4; lights.key.position.copy(keyAt);
    lights.rim.color.setRGB(0.7, 0.8, 1); lights.rim.intensity = 0.45;
    lights.fill.intensity = 0.3;
    skyU.uFog.value.copy(FOG);
  }
  light();

  const P = new THREE.Vector3(), M = new THREE.Matrix4(), W = new THREE.Vector3();
  let slid = 0;
  // Once a picture.
  function frame(sim, dt) {
    light();
    const p = sim.player, v = CFG.SAND_SPEED * CFG.BASE_SPEED;
    slid += v * dt;
    // Under the mech, wherever it is along the path.
    tools.world(p.s, 0, floorY(p.s), P);
    for (const m of [sand, track, bank, streaks]) m.position.set(0, P.y, P.z);
    const at = -P.z;                               // how far along the line, in the world
    sandMap.offset.set(0, ((at + slid) / SAND_TILE) % 1);
    trackMap.offset.y = ((at + slid) / SLEEPER) % 1;
    streakMap.offset.y = ((at + slid * 1.5 + sim.t * 25) / 90) % 1;
    // The poles: each comes down the line and goes round again from ahead.
    const span = POLES * POLE_EVERY, base = p.s - span * 0.35, wa = wireGeo.attributes.position.array;
    for (let i = 0; i < POLES; i++) {
      const s = base + ((((i * POLE_EVERY - slid - base) % span) + span) % span);
      tools.placeAt(s, POLE_X, floorY(s), M);
      poles.setMatrixAt(i, M); arms.setMatrixAt(i, M);
      // A wire from each end of its arm to the next pole's.
      const s2 = s + POLE_EVERY;
      for (const [k, x] of [[0, -1.4], [1, 1.4]]) {
        tools.world(s, POLE_X + x, floorY(s) + 8.45, W); wa.set([W.x, W.y, W.z], (i * 2 + k) * 6);
        tools.world(s2, POLE_X + x, floorY(s2) + 8.45 - 0.2, W); wa.set([W.x, W.y, W.z], (i * 2 + k) * 6 + 3);
      }
    }
    poles.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    wireGeo.attributes.position.needsUpdate = true;
  }

  return { sky, frame, foe: { tint: 0.9, lamp: 1.2 } };
}

// For the check: every look the stage lays here is one of these.
export const DESERT_LOOKS = ['carhull', 'cartower', 'carmast'];
