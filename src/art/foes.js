// foes.js — the enemies, the boss and the pickups, as things the view can
// draw. Enemies are pools of instanced models, one pool for each look that
// was loaded (FOE_LOOKS in stage.js: the flyers, gunships, turrets' heads and
// mines, and the post a turret stands on); the boss is jointed (core, two arms
// that recoil, a halo of six blades, an eye that shows what is coming);
// pickups are built here. The view decides where everything is; nothing here
// reads the simulation except the boss's own state.

import * as THREE from 'three';
import { FOE_MATS, MATS, PAL } from './materials.js';
import { mirrored } from './models.js';
import { dress } from './surface.js';
import { wearModel, weather } from './wear.js';
import { Bins, box, torus, prep } from './kit.js';
import { FOE_LOOKS } from '../stage.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const WHITE = new THREE.Color(1, 1, 1);

export const BOSS_SCALE = 1.1;

// How big each look is drawn: its model's scale (tools/foes_model.mjs makes
// them to these). `lamp` is the colour of the light it stands in.
export const LOOKS = {
  dart: { size: 1.9 }, hoop: { size: 2.0 }, hornet: { size: 1.9 }, kite: { size: 1.8 }, spike: { size: 1.8 }, vulture: { size: 1.8 }, cinder: { size: 1.9 },
  hammer: { size: 1.6 }, barge: { size: 1.6 }, talon: { size: 1.6 },
  twin: { size: 1.6 }, lance: { size: 1.6 }, flak: { size: 1.6 },
  urchin: { size: 1.5 }, buoy: { size: 1.5 }, cage: { size: 1.5 },
};
const MOST = { flyer: 48, gunship: 8, turret: 48, mine: 48 };      // of one look, in one picture

export function createFoes(scene, models) {
  // --- Instanced enemies ------------------------------------------------------
  const pools = {};
  const pool = (key, name, max) => {
    const make = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, max);
      m.count = 0; m.frustumCulled = false; m.userData.afresh = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, WHITE);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
      return m;
    };
    pools[key] = { hull: make(models[name].hull, FOE_MATS.armor), glow: models[name].glow ? make(models[name].glow, FOE_MATS.glow) : null, n: 0, max };
  };
  for (const kind in FOE_LOOKS) for (const look of FOE_LOOKS[kind]) if (models[`foe_${look}`]) pool(look, `foe_${look}`, MOST[kind]);
  if (models.foe_post) pool('post', 'foe_post', MOST.turret);
  // The lancers' pieces (lancer.js), where there are any.
  if (models.lancer_legs) for (const [key, name, max] of [['lancerLegs', 'lancer_legs', 32], ['lancerTorso', 'lancer_torso', 32], ['lancerPike', 'lancer_pike', 16], ['lancerShield', 'lancer_shield', 24]]) pool(key, name, max);

  function begin() { for (const key in pools) pools[key].n = 0; }
  // tint multiplies the paint (white for none); light multiplies the lamps.
  const has = (key) => key in pools;
  function put(key, matrix, tint, light) {
    const p = pools[key];
    if (!p || p.n >= p.max) return;
    p.hull.setMatrixAt(p.n, matrix); p.hull.setColorAt(p.n, tint);
    if (p.glow) { p.glow.setMatrixAt(p.n, matrix); p.glow.setColorAt(p.n, light); }
    p.n++;
  }
  function end() {
    for (const key in pools) {
      const p = pools[key];
      for (const m of [p.hull, p.glow]) {
        if (!m) continue;
        m.count = p.n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      }
    }
  }

  const boss = buildBoss(models);
  scene.add(boss.root);

  // --- Pickups: a few of each kind, shown as needed ---------------------------
  const pickups = { power: [], repair: [] };
  for (const kind of ['power', 'repair']) {
    for (let i = 0; i < 4; i++) {
      const p = buildPickup(kind);
      p.root.visible = false;
      p.root.matrixAutoUpdate = false;
      scene.add(p.root);
      pickups[kind].push(p);
    }
  }

  return { begin, put, has, end, boss, pickups };
}

// --- The boss ---------------------------------------------------------------
// Built facing -Z; the view turns it to the mech every frame.
function buildBoss(models) {
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  root.visible = false;
  const inner = new THREE.Group();
  inner.scale.setScalar(BOSS_SCALE);
  root.add(inner);
  // Paint of its own, as the enemies' is, but worn, and burnt as it is shot.
  const hullMat = dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.38 }), { scale: 0.55, bump: 0.8, tint: 0.7, rough: 0.5, wear: 0.3, bare: 0x6c7078 });
  const wear = weather(hullMat, { edge: 0.08, lumps: 2.6, dirt: 0.5, chips: 0.6, glow: 0.4, crack: 0xb050ff }), glowMat = FOE_MATS.glow.clone();
  const part = (model, parent, worn) => {
    wearModel({ armor: model.hull }, worn);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(model.hull, hullMat));
    if (model.glow) g.add(new THREE.Mesh(model.glow, glowMat));
    parent.add(g);
    return g;
  };
  // Where they turn, and where the heat comes out (its back, the guns' mouths).
  const ofArm = (side) => ({ joints: [[side * 5.7, 1.3, 0, 2]], vents: [[side * 7.6, -1.6, -6.4, 2.6]] }), ofBlade = { joints: [[0, 0, 0, 1.3]] };
  part(models.boss_core, inner, { joints: [[5.4, 1.3, 0, 1.8], [-5.4, 1.3, 0, 1.8]], vents: [[0, 1, 4.2, 2.4]] });
  const left = mirrored(models.boss_arm);      // before the right one is given its joints
  const arms = [
    { side: 1, g: part(models.boss_arm, inner, ofArm(1)), kick: 0 },
    { side: -1, g: part(left, inner, ofArm(-1)), kick: 0 },
  ];
  const halo = new THREE.Group();
  halo.position.z = 4.4;
  inner.add(halo);
  const blades = [];
  for (let i = 0; i < 6; i++) {
    const g = part(models.boss_blade, halo, ofBlade);
    g.rotation.order = 'ZXY';
    blades.push(g);
  }

  // The eye: an iris of light that tightens and brightens through a wind-up.
  const eyeMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: PAL.violet.clone() }, uCharge: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uCharge, uTime; varying vec3 vP;
      void main() {
        vec3 n = normalize(vP);
        float r = acos(clamp(-n.z, -1.0, 1.0)) / 1.25;      // 0 at the middle of the lens
        float ang = atan(n.y, n.x);
        float edge = smoothstep(1.0, 0.72, r);
        float iris = 0.55 + 0.45 * sin(ang * 26.0 + r * 7.0);
        float rings = 0.5 + 0.5 * sin(r * 34.0 + uTime * 16.0);
        float core = smoothstep(0.2 + 0.3 * uCharge, 0.0, r);
        float pupil = smoothstep(0.1, 0.16, r);
        vec3 c = uColor * edge * (0.35 + 0.65 * iris) * (0.45 + 1.6 * uCharge) * mix(1.0, 0.4 + rings, uCharge) * pupil;
        c += vec3(3.0) * core * uCharge * uCharge;
        gl_FragColor = vec4(c + vec3(0.01, 0.008, 0.014), 1.0);
      }`,
  });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1.42, 40, 24), eyeMat);
  eye.position.set(0, 0.4, -3.05);
  inner.add(eye);

  const st = { t: 0, tilt: 0.55, spin: 0, spread: 6.6, next: 1, red: 0 };
  const eyeColor = new THREE.Color();

  // One of its cannons has just fired: they take turns to recoil.
  function fired() {
    const arm = arms.find((a) => a.side === st.next);
    arm.kick = 1;
    st.next = -st.next;
  }

  // boss: the simulation's boss. Returns the eye's colour (for its halo).
  function update(boss, dt) {
    st.t += dt;
    const winding = boss.ai === 'windup' || boss.ai === 'attack';
    const two = boss.phase === 2;
    const charge = winding ? boss.charge : 0;
    inner.position.y = 0.45 * Math.sin(st.t * 1.3);
    inner.rotation.z = 0.03 * Math.sin(st.t * 0.9);

    // The blades show the mood: swept back at rest, flat like a star before
    // the cross, folded right back before the beam, and faster in phase two.
    let tilt = two ? 0.38 : 0.55, spread = two ? 7.4 : 6.6;
    if (winding) {
      if (boss.attack === 'cross') { tilt = 0.05; spread = 8.2; }
      else if (boss.attack === 'beam') { tilt = 1.2; spread = 5.6; }
      else tilt = 0.8;
    }
    st.tilt = lerp(st.tilt, tilt, ease(5, dt));
    st.spread = lerp(st.spread, spread, ease(5, dt));
    st.spin += dt * (two ? 0.9 : 0.35) * (winding ? 2.4 : 1);
    blades.forEach((g, i) => {
      const a = st.spin + (i / 6) * Math.PI * 2;
      g.position.set(Math.cos(a) * st.spread, Math.sin(a) * st.spread, 0);
      g.rotation.set(st.tilt + 0.05 * Math.sin(st.t * 2 + i), 0, a - Math.PI / 2);
    });
    for (const arm of arms) {
      arm.kick = Math.max(0, arm.kick - dt * 4);
      arm.g.position.set(0, 0.25 * Math.sin(st.t * 1.1 + arm.side), arm.kick * 1.1);
      arm.g.rotation.x = 0.04 * Math.sin(st.t * 0.8 + arm.side * 2) - arm.kick * 0.06;
    }

    // A hit's flash (0.08 s) falls away at once, or under steady fire it would be
    // white from end to end and how burnt it is would never be seen.
    hullMat.emissive.setScalar(0.16 * Math.min(1, boss.flash / 0.08) ** 2);
    wear.hurt(boss.maxHp ? 0.6 * (1 - Math.max(0, boss.hp) / boss.maxHp) : 0);
    wear.heat(0.4 + 0.8 * charge);
    st.red = lerp(st.red, two ? 1 : 0, ease(2, dt));
    glowMat.color.setRGB(lerp(1, 1.5, st.red), lerp(1, 0.7, st.red), lerp(1, 0.1, st.red)).multiplyScalar(1 + 0.8 * charge + 0.12 * Math.sin(st.t * 5));
    eyeColor.copy(!winding ? (two ? PAL.red : PAL.violet) : boss.attack === 'volley' ? PAL.ember : boss.attack === 'cross' ? PAL.violet : PAL.red);
    eyeMat.uniforms.uColor.value.lerp(eyeColor, ease(12, dt));
    eyeMat.uniforms.uCharge.value = lerp(eyeMat.uniforms.uCharge.value, charge, ease(18, dt));
    eyeMat.uniforms.uTime.value = st.t;
    eye.scale.setScalar(1 + 0.12 * charge);
    return eyeMat.uniforms.uColor.value;
  }

  // All of its hull in one, as it stands, for debris.js to break up.
  function whole() {
    const found = [];
    update({ ai: '', flash: 0 }, 0);
    root.updateMatrixWorld(true);
    inner.traverse((o) => { if (o.material === hullMat) found.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const all = new Float32Array(found.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let at = 0;
      for (const g of found) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    return geo;
  }

  return { root, update, fired, whole, eyeAt: eye.position.clone().multiplyScalar(BOSS_SCALE) };
}

// --- Pickups ----------------------------------------------------------------
// power: a green crystal in a gimbal. repair: a blue cross in a six-sided ring.
function buildPickup(kind) {
  const root = new THREE.Group(), spinA = new THREE.Group(), spinB = new THREE.Group(), core = new THREE.Group();
  const color = kind === 'power' ? PAL.power : PAL.repair;
  const coreBins = new Bins(), a = new Bins(), b = new Bins();
  if (kind === 'power') {
    coreBins.add('glow', prep(new THREE.OctahedronGeometry(0.62), color), undefined, { s: [1, 1.7, 1] });
    coreBins.add('armor', box(0.2, 0.2, 0.2, PAL.navy, 0.03), undefined, { p: [0, 1.2, 0] });
    coreBins.add('armor', box(0.2, 0.2, 0.2, PAL.navy, 0.03), undefined, { p: [0, -1.2, 0] });
    a.add('armor', torus(1.45, 0.07, PAL.pearl, 40));
    a.add('glow', torus(1.45, 0.03, color, 40), undefined, { s: [1, 1, 2.6] });
    b.add('armor', torus(1.2, 0.06, PAL.steel, 36), undefined, { r: [Math.PI / 2, 0, 0] });
  } else {
    for (const r of [[0, 0, 0], [0, 0, Math.PI / 2], [0, Math.PI / 2, 0]]) coreBins.add('glow', box(1.5, 0.4, 0.4, color, 0.06), undefined, { r });
    a.add('armor', torus(1.5, 0.09, PAL.pearl, 6), undefined, { r: [0, 0, Math.PI / 6] });
    a.add('glow', torus(1.5, 0.035, color, 6), undefined, { r: [0, 0, Math.PI / 6], s: [1, 1, 3] });
    b.add('armor', torus(1.22, 0.05, PAL.steel, 6), undefined, { r: [Math.PI / 2, 0, 0] });
  }
  core.add(coreBins.group(MATS)); spinA.add(a.group(MATS)); spinB.add(b.group(MATS));
  root.add(core, spinA, spinB);
  // t: seconds it has existed.
  function spin(t) {
    core.rotation.y = t * 2.2;
    core.scale.setScalar(1 + 0.08 * Math.sin(t * 6));
    spinA.rotation.set(t * 1.3, t * 0.9, 0);
    spinB.rotation.set(0, -t * 1.7, t * 1.1);
  }
  return { root, spin, color };
}
