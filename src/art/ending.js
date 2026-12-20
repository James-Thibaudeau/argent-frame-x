// ending.js (art) — the last picture. Once stage 6 is clear: the planet by
// night, over the plateau where the dish lies, and the whole sky full of
// falling stars, the asteroid come apart into stones small enough to burn, and
// no shield needed. art/dish.js builds it into its place, draws the place by
// night round it (the bowl and the arm down, the dome and the shield out) and
// lights the place with its flashes; render.js shows nothing else while it is
// up, stands the camera where view() says, and fades it in.
//
// What is drawn:
//   The falling stars: streaks away from where the asteroid was (the radiant,
//     up to the right past the edge of the picture), short near it and long further off,
//     white at the head and going orange behind; most faint, some bright.
//     They are made up as the picture goes, from a seeded generator, more and
//     more of them for the first few seconds.
//   Fireballs, every second or two: brighter and slower, breaking up on the
//     way, flaring at the end, and leaving a train in the sky that drifts and
//     fades. While one burns its light is on the plateau (flash).
//   And a while in, one light that does not burn out, blue, slowing as it
//     comes down over the peaks: the mech coming home.
//   And as it comes over them, a second light, on the ground by the bowl: the
//     Rook Frame's lamp, lit (LAMP). It comes up as Lantern reports it on the
//     radio (story.js, `second-beacon`, whose delay is its time), and beats
//     slowly from then on.
//
// All of it is drawn FAR off, in the dish's place's own space (x right as you
// come in, y up, z towards the gate, the middle at x = z = 0): past the peaks,
// inside the sky, so that the peaks stand in front of it.

import * as THREE from 'three';
import { CALLS } from '../story.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => k * k * (3 - 2 * k);

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const MOST = 520;            // streaks drawn at once, the trains and the mech's light among them
const FAR = 4400;            // how far off they are drawn
const CAP = 2;               // each streak's quad reaches this many of its widths past its ends and sides

// The camera: where it stands and what it looks at, at the start and at the
// end of a slow move over `drift` seconds; y is over the plateau's floor.
// From beside the bunker, across the plateau to the bowl lying on its face,
// the radiant up to the right.
export const VIEW = { eye: [[95, 7, 20], [90, 6.5, 14]], look: [[-30, 46, -90], [-30, 60, -90]], drift: 34, fov: 56 };

// How many small ones a second, from the start of the picture; how often a fireball comes.
const RATE = [16, 110], RATE_RISE = 7, FIREBALL = [0.8, 2.0], FIRST_FIREBALL = 1.4;
// The mech's light: when it shows, how long it takes to come down, and where
// from and to (elevation, and how far to the left of where the camera looks, in radians).
const HOME = { at: 5.5, time: 17, from: [0.55, 0.34], to: [0.09, 0.14] };
// The second lamp: when it comes up (as its call is said), how long that
// takes, where it lies (x, up off the plateau's floor, z: on the ground at the
// foot of the bowl, on the camera's side of it), its colour (the rival's
// lamps', PAL.ember) and its size.
const BEACON = CALLS.find((c) => c.id === 'second-beacon');
const LAMP = { at: BEACON ? BEACON.delay : 16, rise: 1.2, where: [34, 1.6, -24], hot: [2.6, 0.85, 0.18], size: 7 };

const STREAK_VERT = `
  attribute vec2 at; attribute vec4 shape; attribute vec3 hot;
  varying vec2 vAt; varying vec4 vShape; varying vec3 vHot;
  void main() { vAt = at; vShape = shape; vHot = hot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// at: x along the streak, 0 at its tail and 1 at its head; y across it, in its
// widths. shape: x its length in its widths, y how bright, z how quickly it
// fades behind its head, w what it is (0 a falling star, 1 a train, 2 the
// mech's light). hot: its colour at the head.
const STREAK_FRAG = `
  varying vec2 vAt; varying vec4 vShape; varying vec3 vHot;
  void main() {
    float a = vAt.x, k = vShape.x, ca = clamp(a, 0.0, 1.0);
    float dy = a < 0.0 ? -a * k : a > 1.0 ? (a - 1.0) * k : 0.0;
    float r2 = vAt.y * vAt.y + dy * dy, core = exp(-r2 * 5.0);
    float dh = (a - 1.0) * k, head = exp(-(vAt.y * vAt.y + dh * dh) * 1.4);
    vec3 col;
    if (vShape.w < 0.5) col = mix(vec3(1.0, 0.38, 0.1), vHot, smoothstep(0.4, 1.0, ca)) * pow(ca, vShape.z) * core + vHot * head * 0.9;
    else if (vShape.w < 1.5) col = vHot * smoothstep(0.0, 0.25, ca) * smoothstep(1.0, 0.6, ca) * exp(-r2 * 1.2);
    else col = vHot * (pow(ca, vShape.z) * core * 0.5 + head * 1.6);
    gl_FragColor = vec4(col * vShape.y, 1.0);
  }`;

// The second lamp: a quad that faces the camera, a hard point in a soft halo.
const LAMP_VERT = `
  uniform float uSize; varying vec2 vAt;
  void main() { vAt = position.xy * 2.0; vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (mid + vec4(position.xy * uSize, 0.0, 0.0)); }`;
const LAMP_FRAG = `
  uniform vec3 uHot; uniform float uGain; varying vec2 vAt;
  void main() { float r2 = dot(vAt, vAt); gl_FragColor = vec4(uHot * uGain * (exp(-r2 * 180.0) * 2.0 + exp(-r2 * 9.0) * 0.18), 1.0); }`;

// root: the dish's place, whose matrix takes its space to the world's;
// inverse, the other way. radiant: where the asteroid was, in its space.
export function buildEnding({ root, inverse, radiant, seed = 6161 }) {
  const R = radiant.clone().normalize();
  const E1 = new THREE.Vector3().crossVectors(R, new THREE.Vector3(0, 1, 0)).normalize(), E2 = new THREE.Vector3().crossVectors(E1, R);

  // --- The streaks: one quad each, written afresh every picture.
  const N = MOST * 4;
  const pos = new Float32Array(N * 3), at = new Float32Array(N * 2), shape = new Float32Array(N * 4), hot = new Float32Array(N * 3);
  const index = [];
  for (let i = 0; i < MOST; i++) { const o = i * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const geo = new THREE.BufferGeometry();
  const attr = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr(pos, 3));
  geo.setAttribute('at', attr(at, 2));
  geo.setAttribute('shape', attr(shape, 4));
  geo.setAttribute('hot', attr(hot, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  }));
  mesh.frustumCulled = false; mesh.visible = false;
  root.add(mesh);

  const lampU = { uHot: { value: new THREE.Color(...LAMP.hot) }, uGain: { value: 0 }, uSize: { value: LAMP.size } };
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: lampU, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  lamp.position.set(LAMP.where[0], LAMP.where[1], LAMP.where[2]);     // over the floor, once view() knows where that is
  lamp.frustumCulled = false; lamp.visible = false;
  root.add(lamp);

  let rnd = seeded(seed), t = 0, small = 0, nextBall = FIRST_FIREBALL, homeShown = false;
  // Where the camera looks, as an angle off the radiant and round it.
  let aimTh = 0.8, aimPh = -Math.PI / 2, aimAt = 0;
  const live = [];
  const flash = { k: 0, dir: R.clone(), col: new THREE.Color(0.8, 0.9, 1) };
  const cam = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3(), A = new THREE.Vector3();
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3();

  // A point on the sky, th off the radiant and ph round it; and which way is away from it there.
  const onSky = (th, ph, out) => out.copy(R).multiplyScalar(Math.cos(th)).addScaledVector(E1, Math.cos(ph) * Math.sin(th)).addScaledVector(E2, Math.sin(ph) * Math.sin(th));
  const awayAt = (th, ph, out) => out.copy(R).multiplyScalar(-Math.sin(th)).addScaledVector(E1, Math.cos(ph) * Math.cos(th)).addScaledVector(E2, Math.sin(ph) * Math.cos(th));
  // Along a great circle from s, setting off along u (at right angles to it), by an angle.
  const along = (s, u, angle, out) => out.copy(s).multiplyScalar(Math.cos(angle)).addScaledVector(u, Math.sin(angle));

  const COLOURS = [[0.75, 1, 0.8], [0.85, 0.92, 1], [1, 0.9, 0.72], [0.9, 1, 0.9]];
  function meteor(big) {
    if (live.length >= MOST - 8) return;
    // Where it lights: anywhere round the radiant, but most of them on the
    // side the camera looks to, between the radiant and a little past the
    // middle of the picture.
    const th = lerp(0.04, aimTh + 0.6, Math.pow(rnd(), big ? 0.7 : 0.85));
    const ph = rnd() < 0.85 ? aimPh + (rnd() - 0.5) * 1.5 : rnd() * TAU;
    const s = onSky(th, ph, new THREE.Vector3());
    if (s.y < 0.03) return;
    const u = awayAt(th, ph, new THREE.Vector3());
    // Near the radiant it is seen end on, short and slow; further off, long and quick.
    const w = (big ? 0.1 : 0.16) + (big ? 0.22 : 0.5) * Math.sin(th) * (0.6 + 0.8 * rnd());
    const col = COLOURS[Math.floor(rnd() * COLOURS.length)];
    live.push({
      kind: big ? 'ball' : 'star', s, u, w, t: 0,
      life: big ? 1.8 + 1.4 * rnd() : 0.3 + 1.0 * Math.pow(rnd(), 1.5),
      bright: big ? 8 + 6 * rnd() : 1.2 + 7 * Math.pow(rnd(), 3),
      width: big ? 0.0036 + 0.0014 * rnd() : 0.0013 + 0.0009 * rnd(),
      keep: big ? 0.7 : 0.25 + 0.4 * rnd(), sharp: big ? 1.3 : 1.3 + 1.2 * rnd(),
      hot: col, broke: big ? 0.5 + 0.25 * rnd() : 2, seed: rnd() * 100,
    });
  }
  // A fireball breaking: pieces off it, from where its head is, going a little apart.
  function pieces(m) {
    along(m.s, m.u, m.w * m.t, H);
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n && live.length < MOST - 4; i++) {
      // its heading, turned a little about the point it breaks at
      const turn = (rnd() - 0.5) * 0.3;
      V1.crossVectors(H, along(m.s, m.u, m.w * m.t + Math.PI / 2, V2)).normalize();     // across its way
      const u = along(m.s, m.u, m.w * m.t + Math.PI / 2, new THREE.Vector3()).multiplyScalar(Math.cos(turn)).addScaledVector(V1, Math.sin(turn)).normalize();
      live.push({
        kind: 'star', s: H.clone(), u, w: m.w * (0.85 + 0.3 * rnd()), t: 0,
        life: (m.life - m.t) * (0.5 + 0.7 * rnd()), bright: m.bright * (0.25 + 0.2 * rnd()), width: m.width * 0.55,
        keep: 0.3, sharp: 1.6, hot: m.hot, broke: 2, seed: rnd() * 100,
      });
    }
  }
  // What a fireball leaves: a train along the last of its way, hanging there.
  function train(m) {
    if (live.length >= MOST - 2) return;
    const from = m.w * m.life * 0.3, to = m.w * m.life * 0.97;
    live.push({
      kind: 'train', s: along(m.s, m.u, from, new THREE.Vector3()), u: along(m.s, m.u, from + Math.PI / 2, new THREE.Vector3()),
      len: to - from, t: 0, life: 4 + 3 * rnd(), bright: 0.35 + 0.2 * rnd(), width: m.width * 0.9,
      drift: new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.3, rnd() - 0.5).multiplyScalar(0.004),
    });
  }
  // The mech's light, coming down over the peaks.
  function home() {
    const from = new THREE.Vector3(), to = new THREE.Vector3();
    const dirAt = (e, round, out) => {
      // so far round from where the camera looks, to the left; so high
      const a = aimAt + round;
      return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    };
    dirAt(HOME.from[0], HOME.from[1], from); dirAt(HOME.to[0], HOME.to[1], to);
    const arc = from.angleTo(to);
    const u = to.clone().addScaledVector(from, -from.dot(to)).normalize();
    live.push({ kind: 'home', s: from, u, arc, t: 0, life: Infinity, bright: 4.5, width: 0.0042, sharp: 1.2 });
  }

  // Each streak's quad: from T to H on the sky, so wide (radians); and its look.
  let n = 0;
  function quad(Tdir, Hdir, width, bright, sharp, kind, col) {
    if (n >= MOST || bright <= 0.001) return;
    T.copy(Tdir).multiplyScalar(FAR).add(cam); H.copy(Hdir).multiplyScalar(FAR).add(cam);
    U.subVectors(H, T);
    const W = width * FAR, len = Math.max(U.length(), W * 0.02);
    if (U.lengthSq() < 1e-9) U.crossVectors(Hdir, E1);
    U.normalize();
    A.crossVectors(U, Hdir).normalize().multiplyScalar(W * CAP);
    const k = len / W, e = CAP / k, o = n * 4;
    const put = (j, base, sign, ax, ay) => {
      V1.copy(base).addScaledVector(U, sign * W * CAP).addScaledVector(A, ay > 0 ? 1 : -1);
      pos.set([V1.x, V1.y, V1.z], (o + j) * 3);
      at.set([ax, ay], (o + j) * 2);
      shape.set([k, bright, sharp, kind], (o + j) * 4);
      hot.set(col, (o + j) * 3);
    };
    put(0, T, -1, -e, -CAP); put(1, T, -1, -e, CAP); put(2, H, 1, 1 + e, CAP); put(3, H, 1, 1 + e, -CAP);
    n++;
  }

  // The picture, dt seconds on: what is born, what goes, and what is drawn.
  function frame(dt, camera) {
    mesh.visible = true;
    t += dt;
    cam.copy(camera.position).applyMatrix4(inverse);
    // Born: the small ones, more and more of them; a fireball now and then; and the mech.
    small += (RATE[0] + (RATE[1] - RATE[0]) * smooth(clamp(t / RATE_RISE, 0, 1))) * dt * (0.5 + rnd());
    while (small >= 1) { small -= 1; meteor(false); }
    if (t >= nextBall) { meteor(true); nextBall = t + lerp(FIREBALL[0], FIREBALL[1], rnd()); }
    if (!homeShown && t >= HOME.at) { homeShown = true; home(); }
    // The second lamp: up as its call is said, and beating slowly.
    const up = smooth(clamp((t - LAMP.at) / LAMP.rise, 0, 1));
    lamp.visible = up > 0;
    lampU.uGain.value = up * (0.8 + 0.2 * Math.sin((t - LAMP.at) * 2.4));

    n = 0;
    flash.k = 0;
    let most = 0;
    for (let i = live.length - 1; i >= 0; i--) {
      const m = live[i];
      m.t += dt;
      const k = m.t / m.life;
      if (k >= 1) {
        if (m.kind === 'ball') train(m);
        live.splice(i, 1);
        continue;
      }
      if (m.kind === 'train') {
        // Even along it, fading, widening a little, drifting on the wind up there.
        const b = m.bright * smooth(clamp(m.t / 0.3, 0, 1)) * Math.exp(-m.t / 1.6);
        V2.copy(m.s).addScaledVector(m.drift, m.t).normalize();
        along(V2, m.u, m.len, V1);
        const col = [lerp(0.35, 0.3, k), lerp(0.8, 0.4, k), lerp(0.6, 0.55, k)];
        quad(V2, V1, m.width * (1 + 0.35 * m.t), b, 1, 1, col);
        continue;
      }
      if (m.kind === 'home') {
        // Down and slowing, then on very slowly, a little brighter as it nears.
        const go = m.t / HOME.time, a = m.arc * (go < 1 ? 1 - (1 - go) * (1 - go) : 1 + 0.03 * (go - 1));
        along(m.s, m.u, a, V1);
        along(m.s, m.u, Math.max(0, a - m.arc * 0.07), V2);
        const b = m.bright * smooth(clamp(m.t / 1.5, 0, 1)) * (1 + 0.6 * smooth(clamp(go - 1, 0, 1))) * (0.92 + 0.08 * Math.sin(m.t * 23));
        if (V1.y > 0.005) quad(V2, V1, m.width, b, m.sharp, 2, [0.35, 0.85, 1.6]);
        continue;
      }
      // A falling star or a fireball: its head along its way, its tail behind.
      const head = m.w * m.t;
      along(m.s, m.u, head, V1);
      if (V1.y < -0.01) { live.splice(i, 1); continue; }
      along(m.s, m.u, Math.max(0, head - m.w * m.life * m.keep), V2);
      let b = m.bright * Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.15)), 0.5) * (0.85 + 0.15 * Math.sin(m.t * 47 + m.seed));
      if (m.kind === 'ball') {
        b *= 1 + 2.2 * Math.exp(-Math.pow((k - 0.9) / 0.05, 2));     // it flares at the end
        if (k >= m.broke) { m.broke = 2; pieces(m); }
        const lit = b * 0.12 * smooth(clamp(V1.y * 6, 0, 1));
        flash.k += lit;
        if (lit > most) { most = lit; flash.dir.copy(V1); }
      }
      quad(V2, V1, m.width, b, m.sharp, 0, m.hot);
    }
    flash.k = Math.min(1.2, flash.k);
    geo.setDrawRange(0, n * 6);
    for (const name of ['position', 'at', 'shape', 'hot']) geo.attributes[name].needsUpdate = true;
  }

  // The picture gone (a new run): it starts again from the beginning next time.
  function stop() {
    if (!mesh.visible && !t) return;
    mesh.visible = false; lamp.visible = false;
    rnd = seeded(seed); t = 0; small = 0; nextBall = FIRST_FIREBALL; homeShown = false;
    live.length = 0;
    flash.k = 0;
  }

  // Where the camera stands, and what it looks at: a slow move in and up.
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), aim = new THREE.Vector3();
  function view(camera, floorY) {
    const k = smooth(clamp(t / VIEW.drift, 0, 1)), E = VIEW.eye, L = VIEW.look;
    lamp.position.y = floorY + LAMP.where[1];
    eye.set(lerp(E[0][0], E[1][0], k), floorY + lerp(E[0][1], E[1][1], k), lerp(E[0][2], E[1][2], k));
    look.set(lerp(L[0][0], L[1][0], k), floorY + lerp(L[0][1], L[1][1], k), lerp(L[0][2], L[1][2], k));
    aim.subVectors(look, eye).normalize();
    aimTh = Math.acos(clamp(aim.dot(R), -1, 1)); aimPh = Math.atan2(aim.dot(E2), aim.dot(E1)); aimAt = Math.atan2(aim.x, aim.z);
    eye.applyMatrix4(root.matrix); look.applyMatrix4(root.matrix);
    up.set(0, 1, 0).transformDirection(root.matrix);
    camera.position.copy(eye);
    camera.up.copy(up);
    camera.lookAt(look);
    if (camera.fov !== VIEW.fov) { camera.fov = VIEW.fov; camera.updateProjectionMatrix(); }
  }

  // root: the place it is drawn in (render.js draws nothing else while it is up).
  return { root, frame, stop, view, flash, get t() { return t; } };
}
