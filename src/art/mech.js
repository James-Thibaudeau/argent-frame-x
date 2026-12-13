// mech.js — the player's mech: a sleek, long-limbed frame under curved grey
// and indigo armour with sharp ridges, swept shoulder shields, a crested helm,
// wing binders on the back and real feet. Its parts are modelled in Forma
// (assets/models/mech_*.glb, shaped by tools/mech_model.mjs); this file joints
// them into a rig and poses it: flying, standing, running, firing. Each weapon
// level changes how it looks: a rifle on each forearm, then twin rifles and a
// second pair of binders, then long lances and floating blades.
//
// Body space: Y up, facing -Z, soles at y = SOLE; the whole is scaled SCALE and
// lifted so that the soles are 2.5 below the mech's middle, where the game
// expects them (CFG.ARENA_STAND).

import * as THREE from 'three';
import { MATS, PAL, flameMaterial } from './materials.js';
import { mirrored } from './models.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const flip = (p) => [-p[0], p[1], p[2]];
const O = [0, 0, 0];

// A rigid piece that turns about `pivot` (in body space), hung from a parent
// that turns about `parentPivot`.
function segment(parent, parentPivot, pivot, model, mats = MATS) {
  const g = new THREE.Group();
  g.position.set(pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]);
  g.userData.pivot = pivot;
  for (const bin of ['armor', 'frame', 'glow']) {
    if (!model[bin]) continue;
    g.add(new THREE.Mesh(model[bin].clone().translate(-pivot[0], -pivot[1], -pivot[2]), mats[bin]));
  }
  parent.add(g);
  return g;
}

const WAIST = [0, -0.1, 0], NECK = [0, 1.2, 0];
const SHOULDER = [0.95, 0.85, 0], ELBOW = [1.0, 0, 0];
const HIP = [0.4, -0.55, 0], KNEE = [0.4, -1.72, -0.02], ANKLE = [0.4, -3.12, 0];
const SOLE = -3.4, SCALE = 0.8, LIFT = -SOLE * SCALE - 2.5;
const BINDER = [0.46, 0.98, 0.62], BINDER_LOW = [0.42, 0.56, 0.6];
export const MUZZLE = [1.0, 0.32, -1.5];      // right-hand muzzle in body space, standing pose

// models: what loadModels(MECH_MODELS) returned.
export function buildMech(models) {
  const m = (name) => models[`mech_${name}`];
  const root = new THREE.Group();          // placed in the world by the view
  const lean = new THREE.Group();          // turns to face, banks, nods
  const body = new THREE.Group();          // pitches forward into flight
  lean.rotation.order = 'YXZ';
  root.add(lean); lean.add(body);
  body.scale.setScalar(SCALE);
  body.position.y = LIFT;

  segment(body, O, O, m('pelvis'));
  const torso = segment(body, O, WAIST, m('torso'));
  const head = segment(torso, WAIST, NECK, m('head'));
  head.scale.setScalar(1.12);

  // The binders' lights brighten when it boosts.
  const binderMats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };

  const flameMat = flameMaterial(PAL.cyan);
  const flameGeo = new THREE.ConeGeometry(1, 1, 10, 1, true).translate(0, 0.5, 0);
  const flames = [];
  const UP = new THREE.Vector3(0, 1, 0);
  const flame = (parent, pivot, at, dir, radius, reach = 1) => {
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.set(at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]);
    f.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize());
    f.userData.radius = radius; f.userData.reach = reach;
    parent.add(f);
    flames.push(f);
  };

  const R = {}, L = {};
  for (const name of ['upper', 'fore', 'weapon1', 'weapon2', 'weapon3', 'thigh', 'shin', 'foot', 'binder', 'bit']) { R[name] = m(name); L[name] = mirrored(m(name)); }

  const arms = [], legs = [], binders = [], bits = [];
  for (const side of [1, -1]) {
    const P = side > 0 ? R : L;
    const at = (p) => (side > 0 ? p : flip(p));

    const upper = segment(torso, WAIST, at(SHOULDER), P.upper);
    const fore = segment(upper, at(SHOULDER), at(ELBOW), P.fore);
    const guns = [null];
    for (let level = 1; level <= 3; level++) guns.push(segment(fore, at(ELBOW), at(ELBOW), P[`weapon${level}`]));
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: PAL.cyanHot.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    flash.position.set(at(MUZZLE)[0] - at(ELBOW)[0], MUZZLE[1] - ELBOW[1], MUZZLE[2] - ELBOW[2]);
    flash.visible = false;
    fore.add(flash);
    arms.push({ side, upper, fore, guns, flash, kick: 0 });

    const hip = segment(body, O, at(HIP), P.thigh);
    const knee = segment(hip, at(HIP), at(KNEE), P.shin);
    const ankle = segment(knee, at(KNEE), at(ANKLE), P.foot);
    legs.push({ side, hip, knee, ankle });
    flame(knee, at(KNEE), at([0.4, -2.28, 0.5]), [0, -0.34, 0.94], 0.09, 0.6);
    flame(torso, WAIST, [side * 0.2, 0.39, 0.89], [0, -0.24, 0.97], 0.1);

    // Binders: the main pair always; a smaller second pair from weapon level 2.
    const main = segment(torso, WAIST, at(BINDER), P.binder, binderMats);
    const low = segment(torso, WAIST, at(BINDER_LOW), P.binder, binderMats);
    for (const g of [main, low]) for (const mesh of g.children) mesh.geometry.translate(...g.userData.pivot);   // the binder is modelled about its own root
    low.scale.setScalar(0.64);
    flame(main, O, [side * 0.1, 0.07, 0.17], [0, -1, 0.15], 0.085, 0.8);
    binders.push({ side, main, low });

    // Blades that float off the shoulders, from weapon level 3.
    const bit = segment(torso, WAIST, O, P.bit, binderMats);
    bits.push({ side, g: bit });
  }

  // A shield that shows while a dash makes the mech untouchable.
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.9, 32, 20), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: PAL.cyan.clone() }, uLevel: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uLevel, uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() { float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2); float bands = 0.75 + 0.25 * sin(vP.y * 9.0 - uTime * 14.0);
        gl_FragColor = vec4(uColor * rim * bands * uLevel, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  shield.scale.set(0.85, 1, 0.8);
  shield.position.y = -0.4;
  shield.visible = false;
  lean.add(shield);

  let weapon = 0;
  function setWeapon(level) {
    if (level === weapon) return;
    weapon = level;
    for (const arm of arms) for (let i = 1; i <= 3; i++) arm.guns[i].visible = i === level;
    for (const b of binders) b.low.visible = level >= 2;
    for (const b of bits) b.g.visible = level >= 3;
  }
  setWeapon(1);

  // One barrel (side 1 or -1) or both (0) has just fired.
  function kick(side) { for (const arm of arms) if (!side || arm.side === side) arm.kick = 1; }

  const state = { ground: 0, runK: 0, thrust: 1, flare: 0, t: 0, shield: 0 };
  // st: { dt, grounded, pitch, over (ground speed), top (ground top speed),
  //       dirA, dirR (which way it runs, in its own frame), cycle (run phase),
  //       thrust (0..), boost (0..1), safe (0..1: dash shield) }
  function animate(st) {
    const dt = st.dt;
    state.t += dt;
    const g = state.ground = lerp(state.ground, st.grounded ? 1 : 0, ease(14, dt));
    const run = state.runK = lerp(state.runK, st.grounded ? Math.min(1, st.over / (st.top * 0.6)) : 0, ease(10, dt));
    state.thrust = lerp(state.thrust, st.thrust * (1 - 0.8 * g), ease(10, dt));
    state.flare = lerp(state.flare, st.boost, ease(6, dt));
    state.shield = lerp(state.shield, st.safe, ease(st.safe > state.shield ? 40 : 9, dt));
    body.rotation.x = st.pitch;
    const flying = 1 - g;

    // The head keeps looking where it is going; the waist takes up a little of the lean.
    head.rotation.x = -st.pitch * 0.62;
    torso.rotation.x = st.pitch * -0.12 * flying;
    body.position.y = LIFT + g * run * 0.12 * Math.abs(Math.sin(st.cycle));

    for (const leg of legs) {
      const a = st.cycle + (leg.side > 0 ? 0 : Math.PI);
      const swing = 0.75 * run * Math.sin(a);
      const lead = leg.side > 0;                            // flying, one leg leads
      leg.hip.rotation.x = lerp(lead ? 0.42 : -0.1, swing * st.dirA + 0.12 * run, g);
      leg.hip.rotation.z = lerp(leg.side * 0.1, leg.side * 0.07 * (1 - run) + swing * st.dirR, g);
      const kneeRun = -(0.06 + run * (0.25 + 0.85 * Math.max(0, Math.cos(a))));
      leg.knee.rotation.x = lerp(lead ? -0.85 : -0.25, kneeRun, g);
      leg.ankle.rotation.x = lerp(-0.6, -kneeRun * 0.45 - swing * st.dirA * 0.35, g);
      leg.ankle.rotation.z = -leg.hip.rotation.z * g;
    }
    for (const arm of arms) {
      arm.kick = Math.max(0, arm.kick - dt * 9);
      const a = st.cycle + (arm.side > 0 ? Math.PI : 0);
      // Guns stay level and forward whatever the body is doing.
      arm.upper.rotation.x = lerp(0.3, 0.1 + 0.22 * run * Math.sin(a), g) - st.pitch * 0.25;
      arm.upper.rotation.z = arm.side * lerp(0.16, 0.08, g);
      arm.fore.rotation.x = -st.pitch * 0.75 - arm.upper.rotation.x + lerp(0, 0.05, g);
      arm.fore.rotation.z = -arm.upper.rotation.z;
      arm.fore.position.z = arm.fore.userData.pivot[2] - arm.upper.userData.pivot[2] + arm.kick * 0.14;
      arm.flash.visible = arm.kick > 0.45;
      arm.flash.scale.setScalar(0.6 + arm.kick * 1.2);
    }
    // Binders sweep back in flight, spread wide in a boost, and settle on the ground.
    for (const b of binders) {
      const sway = 0.04 * Math.sin(state.t * 2.1 + b.side);
      const out = 0.5 + 0.28 * state.flare + 0.1 * g + sway;
      b.main.rotation.set(0.5 + 0.35 * flying - 0.3 * state.flare - st.pitch * 0.5 * flying, 0, -b.side * out);
      b.low.rotation.set(1.15 + 0.2 * flying - st.pitch * 0.4 * flying, 0, -b.side * (out + 0.55));
    }
    bits.forEach((b, i) => {
      const bob = Math.sin(state.t * 2.6 + i * 1.7);
      b.g.position.set(b.side * (2.25 + 0.08 * bob) - WAIST[0], 1.3 + 0.12 * bob - WAIST[1], 0.25 + 0.3 * state.flare - WAIST[2]);
      b.g.rotation.set(-Math.PI / 2 - st.pitch * 0.8, 0, -b.side * 0.12 * bob);
    });
    binderMats.glow.color.setScalar(0.8 + 1.6 * state.flare + 0.1 * Math.sin(state.t * 7));
    flameMat.uniforms.uTime.value = state.t;
    for (const f of flames) {
      const len = (0.1 + state.thrust * 1.0) * f.userData.reach * (0.92 + 0.08 * Math.sin(state.t * 53 + f.userData.radius * 90));
      const wide = f.userData.radius * (1 + 0.25 * state.flare);
      f.scale.set(wide, Math.max(0.01, len), wide);
    }
    shield.visible = state.shield > 0.02;
    shield.material.uniforms.uLevel.value = state.shield * 1.6;
    shield.material.uniforms.uTime.value = state.t;
  }

  return { root, lean, body, setWeapon, kick, animate };
}
