// lancer.js — the lancers drawn (the rules are in src/lancer.js): how the four
// pieces of one stand, aim, draw the pike back, lunge and reel, and, in a
// roadblock, hold the shield; and the strip of street each is about to thrust
// along. Many stand at once, so the pieces are put into the instanced pools of
// foes.js rather than being a rig each.
//
// One that waits holds its pike upright, its head lit, which is seen over the
// mech's shoulder from far down the street; winding up, it lowers it at the mech.
//
// A strip is amber while it still turns with the mech, and red from when it
// locks; a light runs down it from the lancer's feet and is at the end of it as
// the pike comes.
//
// One that is cut down, or run down, comes apart: its pieces are thrown out of
// the mech's way and are gone a moment later (`fell`). Nothing can run into them.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { windUp } from '../lancer.js';
import { streetY } from '../run.js';
import { PAL } from './materials.js';

export const LANCER_MODELS = ['lancer_legs', 'lancer_torso', 'lancer_pike', 'lancer_shield'];

const WAIST = 1.94;                              // as tools/lancer_model.mjs has them
const GRIP = [0.5, 0.3, -0.06];                  // right, up, back: where the right hand has the pike, from the waist
const BEHIND = 1;                                // how far one stands behind its shield's place in the row
const BRIGHT = 1.7;                              // how much brighter its paint is than the rest of them have: it is met in the dark
const LAMP = new THREE.Color(1.7, 0.42, 0.5);     // their lamps are crimson: what burns in the street, and the edges of it, are amber
const HALO = new THREE.Color(1.9, 0.16, 0.3);
const MOST = 12;                                 // strips at once
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

// How one stands: turned (from facing back down the street), bent forward at
// the waist, how far ahead the pike is of where it rests, and how far it is
// `raised` (0 is level, PI / 2 upright). `lit` is how bright its lamps are.
export function lancerPose(e, clock, out = {}) {
  const breath = Math.sin(clock * 1.7 + e.id * 2.1);
  out.turn = 0; out.bend = 0.03 * breath; out.pike = 0; out.ahead = 0; out.roll = 0; out.lit = 1; out.tip = 0; out.raised = 1.5 + 0.04 * breath;
  if (e.act === 'stand' || e.wall) return out;
  out.turn = Math.atan2(e.dir.x, -e.dir.s); out.raised = 0;
  if (e.act === 'wind') {
    const k = 1 - clamp(e.t / windUp(e), 0, 1), back = k < 0.3 ? k / 0.3 : 1, down = Math.min(1, k / 0.42);
    out.raised = 1.5 * (1 - down * down);
    out.bend = -0.16 * back; out.pike = -1.15 * back * (0.9 + 0.1 * k); out.ahead = -0.25 * back;
    out.lit = 1 + 2.4 * k + (e.locked ? 1.6 * (Math.floor(clock * 22) % 2) : 0);
  } else if (e.act === 'thrust') {
    const k = 1 - clamp(e.t / CFG.LANCER_THRUST, 0, 1), o = Math.min(1, k * 4);
    out.bend = lerp(-0.16, 0.42, o); out.pike = lerp(-1.15, 2.6, o); out.ahead = lerp(-0.25, 0.9, o); out.lit = 4;
  } else if (e.act === 'spent') { out.bend = 0.36; out.pike = 1.7; out.ahead = 0.8; out.lit = 0.8; out.raised = -0.16; }
  else { const s = e.id % 2 ? 1 : -1; out.bend = -0.5; out.roll = 0.55 * s; out.turn += 0.9 * s; out.ahead = -0.5; out.pike = -0.6; out.lit = 0.35 + 0.5 * Math.random(); out.tip = 0.2; out.raised = 0.8; }
  return out;
}

// tools: { placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createLancers(scene, foes, { placeAt, spot }) {
  const B = new THREE.Matrix4(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), V = new THREE.Vector3(), LIT = new THREE.Color(), PAINT = new THREE.Color(), SC = new THREE.Vector3(), pose = {};

  // One of them, where the simulation has it. k: how big it is drawn. eye: the
  // camera's place: its lights are halos to be seen by from afar, and shrink to
  // what they are as it comes near.
  function put(e, street, clock, tint, lamp, k, fx, eye) {
    lancerPose(e, clock, pose);
    placeAt(e.s + (e.wall ? BEHIND : 0), e.x, street, B);
    B.multiply(M2.makeRotationY(Math.PI + pose.turn)).multiply(M2.makeTranslation(0, 0, -pose.ahead * k)).scale(SC.set(k, k, k));
    if (pose.tip) B.multiply(M2.makeRotationZ(pose.roll * 0.5));
    LIT.copy(LAMP).multiplyScalar(pose.lit * lamp);
    tint = PAINT.copy(tint).multiplyScalar(BRIGHT);
    foes.put('lancerLegs', B, tint, LIT);
    M.copy(B).multiply(M2.makeTranslation(0, WAIST, 0)).multiply(M2.makeRotationX(-pose.bend)).multiply(M2.makeRotationZ(pose.roll));
    foes.put('lancerTorso', M, tint, LIT);
    if (e.wall) {
      placeAt(e.s - CFG.ROADBLOCK_BODY[1], e.x, street, M).multiply(M2.makeRotationY(Math.PI));
      foes.put('lancerShield', M, tint, LIT.setScalar(lamp * (0.85 + 0.15 * Math.sin(clock * 4 - e.x * 0.5))));
      return;
    }
    const halo = clamp(V.setFromMatrixPosition(M).distanceTo(eye) / 32, 0.28, 1);
    fx.glow(V.set(0, 1.35, -0.8).applyMatrix4(M), 2 * halo, HALO, 0.3 + 0.08 * pose.lit);
    M.multiply(M2.makeTranslation(GRIP[0], GRIP[1], GRIP[2])).multiply(M2.makeRotationX(pose.raised)).multiply(M2.makeTranslation(0, 0, -pose.pike));
    foes.put('lancerPike', M, tint, LIT);
    fx.glow(V.set(0, 0, -3.4).applyMatrix4(M), halo * (e.act === 'wind' ? 1.9 + 0.9 * (pose.lit - 1) / 3 : 2.2), HALO, e.act === 'wind' ? 0.8 : 0.7);
  }

  // --- The strips: a flat quad each, its own colours worked out from where along it a point is.
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);      // from 0 to 1 ahead, half a unit either side
  geo.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const strips = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aHow; varying vec4 vHow; varying vec2 vAt; void main() { vHow = aHow; vAt = vec2(position.x * 2.0, -position.z); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    // aHow: how far it has wound up, is it locked, how bright, and is it the thrust itself
    fragmentShader: `
      varying vec4 vHow; varying vec2 vAt; uniform float uTime;
      void main() {
        float off = abs(vAt.x), u = vAt.y, far = ${CFG.LANCER_REACH.toFixed(2)}, wide = ${CFG.LANCER_WIDE.toFixed(2)};
        // Its edge, in units; and bands of light like chevrons, running out from the feet.
        float edge = min((1.0 - off) * wide, (1.0 - u) * far), rim = smoothstep(0.34, 0.16, edge);
        float front = vHow.x * 1.04, lit = smoothstep(0.05, 0.0, u - front), head = lit * exp((u - front) * 14.0);
        float band = fract((u * far + off * 1.1) * 0.5 - uTime * 2.4), chev = smoothstep(0.0, 0.25, band) * smoothstep(1.0, 0.85, band);
        float a = 0.1 + rim * 0.9 + lit * (0.2 + 0.3 * chev) + head * 0.9;
        vec3 c = mix(vec3(1.9, 0.85, 0.16), vec3(2.8, 0.26, 0.12), vHow.y);
        c = mix(c, vec3(3.2, 2.1, 1.1), vHow.w * (1.0 - off));
        gl_FragColor = vec4(c * (a + vHow.w * 1.2 * (1.0 - off * off)) * vHow.z, 1.0);
      }`,
  }), MOST);
  strips.count = 0; strips.frustumCulled = false; strips.renderOrder = 3;
  scene.add(strips);
  const how = geo.attributes.aHow;

  // Once a picture, after every lancer has been put.
  function marks(sim, clock, fx, eye) {
    let n = 0;
    for (const e of sim.enemies) {
      if (e.type !== 'lancer' || (e.act !== 'wind' && e.act !== 'thrust') || n >= MOST) continue;
      const y = streetY(sim.stage, e.s) + 0.14, out = e.act === 'thrust', k = out ? 1 : 1 - clamp(e.t / windUp(e), 0, 1);
      placeAt(e.s, e.x, y, M).multiply(M2.makeRotationY(Math.atan2(-e.dir.x, e.dir.s))).scale(SC.set(CFG.LANCER_WIDE * 2, 1, CFG.LANCER_REACH));
      strips.setMatrixAt(n, M);
      how.setXYZW(n, k, e.locked ? 1 : 0, (out ? 0.3 : 0.2 + 0.14 * k) * (e.locked && !out ? 0.8 + 0.2 * Math.sin(clock * 60) : 1), out ? 1 : 0);
      n++;
      // The thrust: a streak of light along it, as long as the pike can reach.
      if (out) fx.ribbon(3, (i, at) => { const d = [1.5, CFG.LANCER_REACH * 0.7, CFG.LANCER_REACH + 1.5][i]; spot(e.s + e.dir.s * d, e.x + e.dir.x * d, y + CFG.LANCER_MIDDLE, at); return [0.2, 1, 0][i]; }, 0.55, PAL.emberHot, eye);
    }
    strips.count = n; strips.material.uniforms.uTime.value = clock;
    strips.instanceMatrix.needsUpdate = how.needsUpdate = true;
  }

  // --- The pieces of those that are down. Each is thrown about its own middle,
  // `up` from where it was made: how fast along the street, across it and up,
  // and how it turns.
  const bits = [], G = 42, LASTS = 1.2;
  // e: the event that says one is down. clear: which way is out of the mech's
  // way, 1 to the right; fast: the pace of what hit it.
  function fell(e, clear, fast, tint) {
    const r = () => Math.random() - 0.5, bit = (key, up, vs, vx, vy, ax, ay, az, back = 0) => bits.push({ key, s: e.s + back, x: e.x, up, y: up, vs, vx, vy, ax, ay, az, rx: 0, ry: 0, rz: 0, t: 0, tint: tint.clone() });
    if (e.wall) {
      bit('lancerShield', 3, fast * (e.blade ? 0.75 : 1.05), clear * (9 + 6 * Math.random()), 9 + 5 * Math.random(), -2.5 - 2 * Math.random(), clear * 1.2, clear * (1.5 + r()), -CFG.ROADBLOCK_BODY[1]);
      bit('lancerTorso', 2.6, fast * 0.6, clear * 8, 8, -5, clear * 3, 3 * r(), BEHIND); bit('lancerLegs', 1.1, fast * 0.45, clear * 5, 3, -2.5, 0, clear * 2, BEHIND);
    } else if (e.blade) {
      // Cut through at the waist: the top of it goes up and over.
      bit('lancerTorso', 2.6, fast * 0.7, clear * 7, 13, -7, clear * 4, 2 * r()); bit('lancerLegs', 1.1, fast * 0.2, clear * 2, 1, -1.6, 0, clear * 1.2); bit('lancerPike', 2.2, fast * 0.5, clear * 12, 16, 3, 9 * clear, 2 * r());
    } else {
      bit('lancerTorso', 2.6, fast * 0.95, clear * 10, 8, -4, clear * 5, clear * 3); bit('lancerLegs', 1.1, fast * 0.8, clear * 8, 5, -4, clear * 3, clear * 2); bit('lancerPike', 2.2, fast * 0.8, clear * 14, 11, 2, 8 * clear, 2 * r());
    }
  }
  const DOWN = { lancerShield: 0.5, lancerTorso: 0.6, lancerLegs: 0.7, lancerPike: 0.15 }, DARK = new THREE.Color(0.12, 0.12, 0.12);
  // Once a picture, with the rest of them.
  function pieces(sim, dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.t += dt;
      if (b.t > LASTS) { bits.splice(i, 1); continue; }
      b.vy -= G * dt; b.s += b.vs * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      b.rx += b.ax * dt; b.ry += b.ay * dt; b.rz += b.az * dt;
      if (b.y < DOWN[b.key]) { const k = Math.exp(-6 * dt); b.y = DOWN[b.key]; b.vy = Math.abs(b.vy) * 0.25; b.vs *= k; b.vx *= k; b.ax *= k; b.ay *= k; b.az *= k; }
      placeAt(b.s, b.x, streetY(sim.stage, b.s) + b.y, M).multiply(M2.makeRotationY(Math.PI + b.ry)).multiply(M2.makeRotationX(b.rx)).multiply(M2.makeRotationZ(b.rz))
        .multiply(M2.makeTranslation(0, b.key === 'lancerTorso' ? -(b.up - WAIST) : b.key === 'lancerPike' ? 0 : -b.up, 0));
      foes.put(b.key, M, b.tint, DARK);
    }
  }
  return { put, marks, fell, pieces };
}
