// mech.js — the player's mech: a sleek, long-limbed frame under grey and
// indigo armour in sharp facets, horned shoulders, a small helm between two
// blades, wing binders on the back and real feet, after the start screen's
// picture. Its parts are shaped in mech_model.js; this file joints
// them into a rig and poses it: flying, standing, running, jumping, sliding
// along the ground, firing. What is
// fitted shows (setLoadout): the weapon level is a rifle in the right hand,
// then one in each, then a long beam lance in each; the back unit is one pair
// of binders, then two, then floating fins as well, then wings of light thrown
// from arms of their own in place of the lower binders, long in a boost; the
// shoulders are one laser
// pod a side, then two, whose lids lift as locks gather and fly open when the
// swarm leaves; a higher mark of frame stands a little taller with brighter
// lamps, and wears a comb on its helm, then a V before it, then a tall pair
// behind; the energy shield is a thin outline while it has a charge, and flares
// when it takes a hit.
//
// As the hull goes, so does its armour: the plates on its shoulders, thighs and
// knees (PLATES) break away one after another, with the bare frame under them,
// and are back when it is repaired.
//
// For a cutscene (pose) it can be put in a pose of its own, laid over the rest:
// still (upright and at rest, the rifle low at its side), ready (the rifle up,
// braced), hang (hanging nose down in a drop chute, legs together, arms in),
// lookup (its head tipped back) and guard (crouched in a shadow, shoulders in,
// the rifle low).
//
// The guns are held: each hangs from the grip in its hand, so it goes where
// the hand goes, and muzzle() says where its shots leave from. The blade lies
// folded back under the left forearm; for a swing it turns out to point forward
// and lights, the arm cuts across, and it folds away again. Meanwhile the left
// hand rolls its gun over to the outside, clear of the blade, and the right arm
// swings its own out of the way. A better blade is longer, and so is its light.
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
const POD = [0.71, 1.4, 0.36], POD_HIGH = [0.75, 1.74, 0.5];     // the laser pods' hinges
const BINDER = [0.46, 0.98, 0.62], BINDER_LOW = [0.42, 0.56, 0.6];
const WRIST = [1.0, 0, -1.03], GRIP = [1.0, -0.01, -1.2];        // GRIP is the middle of the fist
const MUZZLE = { rifle: [0, 0.25, -2.32], lance: [0, 0.25, -2.92] };   // from the grip
const BLADE = [1.0, -0.235, -0.8];             // the blade's hinge, under the forearm (the left arm carries it)
// The plates that break away, in the order they go: which, and on which side.
const PLATES = [['pauldron', -1], ['cuisse', 1], ['greave', -1], ['pauldron', 1], ['greave', 1], ['cuisse', -1]];
const PLATE_LIFE = 1.5;                        // seconds one is seen for once it is off
// Where on a wing's arm its light leaves (WING in mech_model.js), and each
// blade of it: how far it leans out from straight up, how long and how wide.
const WING_SLOTS = [[0.36, 0.42, 1.6, 1.4, 0.4], [0.51, 0.84, 1.2, 1.9, 0.46], [0.66, 1.26, 0.8, 2.4, 0.5]];
const BLADE_LIGHT = [0, 3.3, 4.2, 5.1];       // how far its light reaches from the hinge, by the mark fitted

// Its legs in a jump and in a slide: the thigh forward of straight down, the
// knee, the ankle, and how far the leg is out to the side. drop: how far the
// body comes down.
const LEAP = { lead: [1.05, -1.5, 0.1, 0.06], trail: [0.2, -1.35, -0.5, 0.1] };
const SLIDE = { drop: 1.62, lead: [1.32, -0.1, 0.2, 0.1], trail: [1.15, -2.15, -0.5, 0.32] };

// models: what loadModels(MECH_MODELS) returned.
export function buildMech(models) {
  const m = (name) => models[`mech_${name}`];
  const root = new THREE.Group();          // placed in the world by the view
  const lean = new THREE.Group();          // turns to face, banks, nods
  const tip = new THREE.Group();           // tips the whole of it about its middle, for a pose only
  const body = new THREE.Group();          // pitches forward into flight
  lean.rotation.order = 'YXZ';
  tip.rotation.order = 'ZXY';              // so that it can take back the lean's nod and bank
  root.add(lean); lean.add(tip); tip.add(body);
  body.scale.setScalar(SCALE);
  body.position.y = LIFT;

  // Its lamps are its own, so a better frame can burn brighter.
  const mats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };
  segment(body, O, O, m('pelvis'), mats);
  const torso = segment(body, O, WAIST, m('torso'), mats);
  const head = segment(torso, WAIST, NECK, m('head'), mats);
  head.scale.setScalar(1.14);
  // What a better frame wears on its helm, each on top of the last.
  const crests = ['comb', 'crest', 'crown'].map((name) => segment(head, NECK, NECK, m(name), mats));

  // The binders' lights brighten when it boosts.
  const binderMats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };

  // The laser pods' cells brighten as locks gather.
  const podMats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };

  const flameMat = flameMaterial(PAL.cyan);
  const flameGeo = new THREE.ConeGeometry(1, 1, 10, 1, true).translate(0, 0.5, 0);
  const flames = [];
  const UP = new THREE.Vector3(0, 1, 0);
  // trail: how wide a ribbon of light it leaves behind it (trail.js), 0 for none.
  const flame = (parent, pivot, at, dir, radius, reach, trail) => {
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.set(at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]);
    f.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize());
    f.userData.radius = radius; f.userData.reach = reach; f.userData.trail = trail;
    parent.add(f);
    flames.push(f);
  };

  const R = {}, L = {};
  for (const name of ['upper', 'pauldron', 'fore', 'hand', 'rifle', 'lance', 'thigh', 'cuisse', 'shin', 'greave', 'foot', 'binder', 'wing', 'bit', 'emitter', 'lid']) { R[name] = m(name); L[name] = mirrored(m(name)); }

  const arms = [], legs = [], binders = [], bits = [], pods = [], worn = {};
  // A blade of an energy wing: bright along its leading edge, thinning to a
  // point, swept back a little towards it. One long, for each to be stretched.
  const featherGeo = new THREE.PlaneGeometry(1, 1, 12, 1).translate(0.5, 0.5, 0);
  {
    const at = featherGeo.attributes.position;
    for (let i = 0; i < at.count; i++) { const u = at.getX(i), v = at.getY(i); at.setXYZ(i, u, (0.5 - v) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.55))) * (1 - u * u * u) - 0.35 * u * u, 0.12 * u * u); }
  }
  const featherMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: PAL.cyan.clone() }, uLevel: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uLevel, uTime; varying vec2 vUv;
      void main() {
        float d = 1.0 - vUv.y, edge = pow(max(1.0 - d * 5.0, 0.0), 1.5), body = pow(max(1.0 - d, 0.0), 1.4);
        float ribs = 0.7 + 0.3 * sin(vUv.x * 26.0 + d * 9.0 - uTime * 11.0), tip = 1.0 - smoothstep(0.55, 1.0, vUv.x);
        float along = smoothstep(0.0, 0.04, vUv.x) * (0.25 + 0.75 * tip);
        gl_FragColor = vec4((uColor * (0.34 * body * ribs + 0.9 * edge) + vec3(0.7) * edge * edge * tip) * along * uLevel, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const side of [1, -1]) {
    const P = side > 0 ? R : L;
    const at = (p) => (side > 0 ? p : flip(p));

    const upper = segment(torso, WAIST, at(SHOULDER), P.upper, mats);
    const fore = segment(upper, at(SHOULDER), at(ELBOW), P.fore, mats);
    upper.rotation.order = 'YXZ';          // so that an arm can swing across level
    worn[`pauldron${side}`] = segment(upper, at(SHOULDER), at(SHOULDER), P.pauldron, mats);
    const hand = segment(fore, at(ELBOW), at(WRIST), P.hand, mats);
    // The guns are modelled about their own grip.
    const grip = new THREE.Group();
    grip.position.set(at(GRIP)[0] - at(WRIST)[0], GRIP[1] - WRIST[1], GRIP[2] - WRIST[2]);
    hand.add(grip);
    const rifle = segment(grip, O, O, P.rifle, mats), lance = segment(grip, O, O, P.lance, mats);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: PAL.cyanHot.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    flash.visible = false;
    grip.add(flash);                         // at the muzzle of the gun held: setLoadout puts it there
    arms.push({ side, upper, fore, hand, rifle, lance, flash, armed: false, kick: 0 });

    const hip = segment(body, O, at(HIP), P.thigh, mats);
    const knee = segment(hip, at(HIP), at(KNEE), P.shin, mats);
    const ankle = segment(knee, at(KNEE), at(ANKLE), P.foot, mats);
    legs.push({ side, hip, knee, ankle });
    worn[`cuisse${side}`] = segment(hip, at(HIP), at(HIP), P.cuisse, mats);
    worn[`greave${side}`] = segment(knee, at(KNEE), at(KNEE), P.greave, mats);
    flame(knee, at(KNEE), at([0.4, -2.28, 0.5]), [0, -0.34, 0.94], 0.09, 0.6, 0.13);
    flame(torso, WAIST, [side * 0.2, 0.39, 0.89], [0, -0.24, 0.97], 0.1, 1, 0.2);

    // Binders: the main pair always; a smaller second pair from the second back unit.
    const main = segment(torso, WAIST, at(BINDER), P.binder, binderMats);
    const low = segment(torso, WAIST, at(BINDER_LOW), P.binder, binderMats);
    for (const g of [main, low]) for (const mesh of g.children) mesh.geometry.translate(...g.userData.pivot);   // the binder is modelled about its own root
    low.scale.setScalar(0.64);
    flame(main, O, [side * 0.1, 0.07, 0.17], [0, -1, 0.15], 0.085, 0.8, 0);
    // The energy wing's arm, hung where the lower binder is, and its light.
    const wing = segment(torso, WAIST, O, P.wing, binderMats);
    wing.position.set(at(BINDER_LOW)[0] - WAIST[0], BINDER_LOW[1] - WAIST[1], BINDER_LOW[2] - WAIST[2]);
    const feathers = WING_SLOTS.map(([x, y, turn, long, wide]) => {
      const f = new THREE.Mesh(featherGeo, featherMat);
      f.position.set(side * x, y, 0);
      f.rotation.set(0, side > 0 ? 0 : Math.PI, Math.PI / 2 - turn);
      f.userData.long = long; f.userData.wide = wide;
      wing.add(f);
      return f;
    });
    binders.push({ side, main, low, wing, feathers });

    // Laser pods, between the collar and the shoulder shield: one, and a second
    // above it from the second mark. Modelled about the hinge, so hung as they are.
    [POD, POD_HIGH].forEach((place, high) => {
      const pod = segment(torso, WAIST, O, P.emitter, podMats), lid = segment(pod, O, O, P.lid, mats);
      pod.position.set(side * place[0] - WAIST[0], place[1] - WAIST[1], place[2] - WAIST[2]);
      if (high) pod.scale.setScalar(0.86);
      pods.push({ side, high, pod, lid });
    });

    // Fins that float off the shoulders, from the third back unit.
    const bit = segment(torso, WAIST, O, P.bit, binderMats);
    bits.push({ side, g: bit });
  }

  // The plates that break away. Each has a second of itself that tumbles off,
  // in the space the mech is placed in, thrown out from it and left behind.
  const plates = PLATES.map(([name, side]) => {
    const on = worn[`${name}${side}`], off = new THREE.Group();
    const box = new THREE.Box3().setFromBufferAttribute(on.children[0].geometry.attributes.position), mid = box.getCenter(new THREE.Vector3());
    for (const mesh of on.children) { const q = new THREE.Mesh(mesh.geometry, mesh.material); q.position.copy(mid).negate(); off.add(q); }
    off.visible = false;
    root.add(off);
    return { on, off, mid, side, t: 0, v: new THREE.Vector3(), turn: new THREE.Vector3() };
  });
  let left = PLATES.length;
  const M1 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), S1 = new THREE.Vector3();
  // How many of them it wears, for how much of its hull is left (0..1).
  function wear(hull) {
    const n = Math.min(PLATES.length, Math.max(0, Math.ceil(PLATES.length * hull - 1e-6)));
    if (n === left) return;
    root.updateMatrixWorld(true);
    plates.forEach((p, i) => {
      const lost = i < PLATES.length - n;
      if (lost && p.on.visible) {
        M1.copy(root.matrixWorld).invert().multiply(p.on.matrixWorld);
        p.off.position.copy(p.mid).applyMatrix4(M1);
        M1.decompose(S1, Q1, p.off.scale);
        p.off.quaternion.copy(Q1);
        p.v.set(p.side * (4.5 + i % 3), 3 + (i * 7) % 4, 9).applyQuaternion(lean.quaternion);
        p.turn.set(5 + (i * 5) % 4, 3, p.side * (6 - i % 3));
        p.t = PLATE_LIFE;
      }
      p.on.visible = !lost;
    });
    left = n;
  }
  function tumble(dt) {
    for (const p of plates) {
      p.t = Math.max(0, p.t - dt);
      p.off.visible = p.t > 0;
      if (!p.off.visible) continue;
      p.v.y -= 7 * dt;
      p.off.position.addScaledVector(p.v, dt);
      p.off.rotateX(p.turn.x * dt); p.off.rotateY(p.turn.y * dt); p.off.rotateZ(p.turn.z * dt);
      if (p.t < 0.25) p.off.scale.multiplyScalar(Math.max(0.01, 1 - dt * 9));
    }
  }

  // The blade, modelled unfolded about its hinge: turned right over, it lies
  // back along the arm. Its light is two crossed sheets, bright down the
  // middle and narrowing to a point, there only while it is out.
  const bladeMats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };
  const bladeArm = arms.find((arm) => arm.side < 0);
  const blade = segment(bladeArm.fore, O, O, m('blade'), bladeMats);
  blade.position.set(0, BLADE[1] - ELBOW[1], BLADE[2] - ELBOW[2]);
  const lightMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: PAL.blade.clone() }, uLevel: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uLevel, uTime; varying vec2 vUv;
      void main() {
        float w = 1.0 - 0.94 * smoothstep(0.5, 1.0, vUv.x);
        float d = abs(vUv.y - 0.5) * 2.0 / w;
        float core = pow(max(1.0 - d * 2.6, 0.0), 1.5), halo = pow(max(1.0 - d, 0.0), 2.4) * 0.3;
        float along = smoothstep(0.0, 0.05, vUv.x) * (0.86 + 0.14 * sin(vUv.x * 34.0 - uTime * 46.0));
        gl_FragColor = vec4((uColor * (core + halo) + vec3(1.6) * core * core) * along * uLevel, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const lights = [0, Math.PI / 2].map((roll) => {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateY(Math.PI / 2).rotateZ(roll), lightMat);
    sheet.position.set(0, 0.03, -0.08);
    sheet.visible = false;
    blade.add(sheet);
    return sheet;
  });

  // A shield that shows while a dash makes the mech untouchable, and flares
  // when the energy shield takes a hit. While that has a charge it is only a
  // thin line round the edge (uEdge: the higher, the thinner), so it never
  // hides what is in front of the mech.
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.9, 32, 20), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: PAL.cyan.clone() }, uLevel: { value: 0 }, uTime: { value: 0 }, uEdge: { value: 2.2 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uColor; uniform float uLevel, uTime, uEdge; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() { float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), uEdge); float bands = 0.75 + 0.25 * sin(vP.y * 9.0 - uTime * 14.0);
        gl_FragColor = vec4(uColor * rim * bands * uLevel, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  shield.scale.set(0.85, 1, 0.8);
  shield.position.y = -0.4;
  shield.visible = false;
  tip.add(shield);

  // What a pose may move: the tip of the whole, the body's pitch and height,
  // every joint, and the binders, pods and fins (each a channel of three
  // numbers). What animate() left in them is kept aside while a pose is laid,
  // and put back before it runs again, so a pose never feeds into its easing.
  const chans = [];
  const channel = (obj, prop) => { obj.userData.ch = obj.userData.ch || {}; obj.userData.ch[prop] = chans.length; for (const a of 'xyz') chans.push([obj[prop], a]); };
  const kept = [];
  let laid = false;
  function unpose() {
    if (!laid) return;
    for (let i = 0; i < chans.length; i++) chans[i][0][chans[i][1]] = kept[i];
    laid = false;
  }

  // What is fitted: { weapon: 1..3 (the level it is at now), back: 1..4,
  // shoulders: 1..2, frame: 1..4, blade: 1..3 }. The marks are the parts' (parts.js).
  const fitted = { weapon: 0, back: 0, shoulders: 0, frame: 0, blade: 0 };
  let lampGain = 1;
  function setLoadout({ weapon = 1, back = 1, shoulders = 1, frame = 1, blade: edge = 1 }) {
    if (edge !== fitted.blade) {
      fitted.blade = edge;
      blade.scale.z = 1 + 0.14 * (edge - 1);
    }
    if (weapon !== fitted.weapon) {
      fitted.weapon = weapon;
      for (const arm of arms) {
        // One rifle is in the right hand; the left is empty until there are two.
        arm.armed = weapon >= 2 || arm.side > 0;
        arm.rifle.visible = arm.armed && weapon < 3;
        arm.lance.visible = weapon >= 3;
        arm.flash.position.set(...(weapon >= 3 ? MUZZLE.lance : MUZZLE.rifle));
      }
    }
    if (back !== fitted.back) {
      fitted.back = back;
      for (const b of binders) { b.low.visible = back === 2 || back === 3; b.wing.visible = back >= 4; }
      for (const b of bits) b.g.visible = back >= 3;
    }
    if (shoulders !== fitted.shoulders) {
      fitted.shoulders = shoulders;
      for (const b of pods) b.pod.visible = !b.high || shoulders >= 2;
    }
    if (frame !== fitted.frame) {
      fitted.frame = frame;
      const k = 1 + 0.035 * (frame - 1);
      body.scale.setScalar(SCALE * k);
      lift = -SOLE * SCALE * k - 2.5;        // its soles stay where the game expects them
      head.scale.setScalar(1.14 + 0.03 * (frame - 1));
      crests.forEach((c, i) => { c.visible = frame >= i + 2; });
      lampGain = 1 + 0.18 * (frame - 1);
      mats.glow.color.setScalar(lampGain);
    }
  }
  let lift = LIFT;
  setLoadout({});

  // Every gun it holds has just fired.
  function kick() { for (const arm of arms) if (arm.armed) arm.kick = 1; }
  // Where the muzzle of the gun in one hand (side 1 right, -1 left) is in the
  // world, as it is posed now. With no gun in that hand, the other's.
  function muzzle(side, out) { return (arms.find((arm) => arm.armed && arm.side === side) || arms[0]).flash.getWorldPosition(out); }
  // Its thrusters' nozzles: where each is in the world, as it is posed now, and
  // which way it blows.
  const nozzles = flames.map((f) => ({ trail: f.userData.trail, at(out, way) { f.getWorldPosition(out); way.copy(UP).applyQuaternion(f.quaternion).transformDirection(f.parent.matrixWorld); return out; } }));
  // The laser pods have just launched.
  function volley() { state.volley = 1; }
  // The energy shield has just taken a hit.
  function shieldHit() { state.struck = 1; }

  const state = { power: 1, carry: 0, slide: 0, leap: 0, sprint: 0, ground: 0, runK: 0, thrust: 1, flare: 0, t: 0, shield: 0, guard: 0, struck: 0, volley: 0, locked: 0 };
  const REST = { out: 0, sweep: 0, lit: 0, side: 1 };
  // st: { dt, grounded, pitch, over (ground speed), top (ground top speed),
  //       dirA, dirR (which way it runs, in its own frame), cycle (run phase),
  //       thrust (0..), boost (0..1), safe (0..1: dash shield),
  //       guard (0..1: how much charge the energy shield holds),
  //       locked (0..1: how many of the laser locks are taken),
  //       hull (0..1: how much of its hull is left; none given is all of it),
  //       dark (true: its power is out, and all its lights with it, but the blade's),
  //       carry (0..1: the guns lowered, as in the start screen's picture),
  //       slide (0..1: down on one leg, the other out in front of it),
  //       leap (0..1: in the air off its own legs, knees drawn up),
  //       sprint (0..1: a run all out, with the whole body in it),
  //       blade (how the blade stands: bladePose() in blade.js; none is folded away) }
  // In a cutscene pose(name, dt) is called straight after it, and lays one of
  // POSES over what it did (see below).
  function animate(st) {
    unpose();
    const dt = st.dt;
    state.t += dt;
    wear(st.hull ?? 1); tumble(dt);
    // Its lamps go out at once with its power, and stutter as they come back.
    state.power = Math.min(1, Math.max(0, state.power + (st.dark ? -dt / 0.12 : dt / 0.7)));
    const on = state.power >= 1 ? 1 : state.power * (Math.sin(state.t * 70) > -0.3 ? 1 : 0.25), gain = lampGain * (0.02 + 0.98 * on);
    mats.glow.color.setScalar(gain);
    const g = state.ground = lerp(state.ground, st.grounded ? 1 : 0, ease(14, dt));
    const run = state.runK = lerp(state.runK, st.grounded ? Math.min(1, st.over / (st.top * 0.6)) : 0, ease(10, dt));
    state.thrust = lerp(state.thrust, st.thrust * (1 - 0.8 * g), ease(10, dt));
    state.flare = lerp(state.flare, st.boost, ease(6, dt));
    state.shield = lerp(state.shield, st.safe, ease(st.safe > state.shield ? 40 : 9, dt));
    state.guard = lerp(state.guard, st.guard || 0, ease(5, dt));
    state.locked = lerp(state.locked, st.locked || 0, ease(9, dt));
    state.volley = Math.max(0, state.volley - dt * 1.5);
    state.struck = Math.max(0, state.struck - dt * 2.4);
    const carry = state.carry = lerp(state.carry, st.carry || 0, ease(7, dt));
    const slide = state.slide = lerp(state.slide, st.slide || 0, ease(st.slide ? 26 : 13, dt));
    const leap = state.leap = lerp(state.leap, st.leap || 0, ease(16, dt));
    const sprint = state.sprint = lerp(state.sprint, st.sprint || 0, ease(9, dt)), all = sprint * run * g * (1 - slide);
    const beat = Math.sin(st.cycle);
    body.rotation.x = st.pitch;
    // Running all out the weight goes from foot to foot, and the shoulders go
    // round against the hips.
    body.rotation.z = -0.06 * all * beat; body.rotation.y = 0.12 * all * beat;
    const flying = (1 - g) * (1 - leap);

    // The head keeps looking where it is going; the waist takes up a little of
    // the lean, and turns with a swing of the blade.
    const cut = st.blade || REST, across = -cut.sweep * cut.side;      // 1 drawn back to the left, -1 swung through to the right
    head.rotation.x = -st.pitch * 0.62;
    torso.rotation.x = st.pitch * -0.12 * flying;
    torso.rotation.y = 0.3 * cut.out * across - 0.34 * all * beat * (1 - cut.out);
    head.rotation.y = -0.7 * torso.rotation.y;
    body.position.y = lift + g * run * (0.12 + 0.16 * sprint) * Math.abs(beat) * (1 - slide) - SLIDE.drop * slide;

    for (const leg of legs) {
      const a = st.cycle + (leg.side > 0 ? 0 : Math.PI);
      const swing = (0.75 + 0.2 * sprint) * run * Math.sin(a);
      const lead = leg.side > 0;                            // flying, one leg leads
      leg.hip.rotation.x = lerp(lead ? 0.42 : -0.1, swing * st.dirA + 0.12 * run, g);
      leg.hip.rotation.z = lerp(leg.side * 0.1, leg.side * 0.15 * (1 - run) + swing * st.dirR, g);
      const kneeRun = -(0.06 + run * (0.25 + (0.85 + 0.75 * sprint) * Math.max(0, Math.cos(a))));
      leg.knee.rotation.x = lerp(lead ? -0.85 : -0.25, kneeRun, g);
      leg.ankle.rotation.x = lerp(-0.6, -kneeRun * 0.45 - swing * st.dirA * 0.35, g);
      // Jumping, the knees come up; sliding, one leg goes out in front and the
      // other is folded under. Both are set from upright, whatever the lean.
      for (const [k, pose] of [[leap, lead ? LEAP.lead : LEAP.trail], [slide, lead ? SLIDE.lead : SLIDE.trail]]) {
        if (k < 0.001) continue;
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, pose[0] - st.pitch, k);
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, leg.side * pose[3], k);
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, pose[1], k);
        leg.ankle.rotation.x = lerp(leg.ankle.rotation.x, pose[2], k);
      }
      leg.ankle.rotation.z = -leg.hip.rotation.z * g * (1 - slide);
    }
    for (const arm of arms) {
      arm.kick = Math.max(0, arm.kick - dt * 9);
      const a = st.cycle + (arm.side > 0 ? Math.PI : 0);
      // Guns stay level and forward whatever the body is doing. With nothing
      // to shoot at they are carried low, pointing down and out; an empty hand
      // hangs lower still.
      const low = carry * (1 - cut.out), drop = arm.armed ? -0.72 : -1.12;
      arm.upper.rotation.x = lerp(lerp(0.3, 0.1 + run * (0.1 + 0.15 * Math.sin(a)), g) - st.pitch * 0.25, 0.02 - st.pitch, low);
      arm.upper.rotation.z = arm.side * lerp(arm.armed ? lerp(0.36, 0.22, g) : lerp(0.16, 0.08, g), 0.2, low);
      if (arm === bladeArm) {
        // The blade's arm comes up and out, and cuts across the front. A gun in
        // its hand is rolled over to the outside, so that nothing hangs below
        // the fist where the blade comes past.
        arm.upper.rotation.x = lerp(arm.upper.rotation.x, 0.85 - st.pitch * 0.25, cut.out);
        arm.upper.rotation.y = cut.out * (0.2 + 0.95 * across);
        const roll = arm.armed ? cut.out : 0;
        arm.hand.rotation.set(0, arm.side * 0.05 * roll, -arm.side * Math.PI / 2 * roll);
      } else {
        arm.upper.rotation.y = -arm.side * 0.5 * cut.out;       // out of the blade's way
      }
      arm.fore.rotation.x = lerp(-st.pitch * 0.75 + lerp(0, 0.05, g), drop - st.pitch, low) - arm.upper.rotation.x;
      arm.fore.rotation.y = -arm.side * 0.3 * low;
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
      b.wing.rotation.set(0.75 - 0.45 * flying - 0.2 * state.flare - st.pitch * 0.4 * flying, 0, -b.side * (out + 0.62));
      // The light: short at rest, full length and spread in a boost.
      for (const f of b.feathers) { const k = (0.55 + 0.2 * Math.min(1.5, state.thrust) + 0.45 * state.flare) * (0.97 + 0.03 * Math.sin(state.t * 23 + f.userData.long * 5)); f.scale.set(f.userData.long * k, f.userData.wide * (0.8 + 0.4 * state.flare), 1); f.visible = on > 0.05; }
    }
    // The blade turns out from under the arm, down and forward, and lights.
    blade.rotation.x = -Math.PI * (1 - cut.out);
    const lit = cut.lit;
    for (const sheet of lights) {
      sheet.visible = lit > 0.02;
      sheet.scale.set(0.8, 0.8, BLADE_LIGHT[fitted.blade] * (0.25 + 0.75 * cut.out) / blade.scale.z);
    }
    lightMat.uniforms.uLevel.value = lit * (1.5 + 0.25 * (fitted.blade - 1));
    lightMat.uniforms.uTime.value = state.t;
    bladeMats.glow.color.setScalar(0.55 * gain + 3.2 * lit * lampGain);
    // Laser pods stay level, like the guns. Their lids lift a little with each
    // lock, and fly open and settle again at a launch.
    const open = Math.max(0.5 * state.locked, 1.15 * Math.min(1, state.volley * 1.8));
    for (const b of pods) {
      b.pod.rotation.set(-st.pitch * 0.62, 0, -b.side * 0.1);
      b.lid.rotation.x = open;
    }
    podMats.glow.color.setScalar((0.5 + 1.1 * state.locked + 3 * state.volley * state.volley) * gain);
    bits.forEach((b, i) => {
      const bob = Math.sin(state.t * 2.6 + i * 1.7);
      b.g.position.set(b.side * (2.25 + 0.08 * bob) - WAIST[0], 1.3 + 0.12 * bob - WAIST[1], 0.25 + 0.3 * state.flare - WAIST[2]);
      b.g.rotation.set(-Math.PI / 2 - st.pitch * 0.8, 0, -b.side * 0.12 * bob);
    });
    binderMats.glow.color.setScalar((0.8 + 1.6 * state.flare + 0.1 * Math.sin(state.t * 7)) * gain);
    featherMat.uniforms.uTime.value = state.t;
    featherMat.uniforms.uLevel.value = on * (0.55 + 0.25 * Math.min(1, state.thrust) + 0.6 * state.flare);
    flameMat.uniforms.uTime.value = state.t;
    for (const f of flames) {
      const len = (0.1 + state.thrust * 1.0) * f.userData.reach * (0.92 + 0.08 * Math.sin(state.t * 53 + f.userData.radius * 90));
      const wide = f.userData.radius * (1 + 0.25 * state.flare);
      f.visible = on > 0.05;
      f.scale.set(wide, Math.max(0.01, len * on), wide);
    }
    // The dash's shield is bright; the energy shield is a thin outline that
    // flares, flickering, when it takes a hit.
    const struck = state.struck * state.struck * (Math.floor(state.t * 30) % 2 ? 2.6 : 1.4);
    const bright = Math.max(state.shield * 1.6, struck), outline = on * state.guard * (0.16 + 0.03 * Math.sin(state.t * 3));
    const level = Math.max(bright, outline);
    shield.visible = level > 0.02;
    shield.material.uniforms.uEdge.value = bright > outline ? 2.2 : 10;
    shield.material.uniforms.uLevel.value = level;
    shield.material.uniforms.uTime.value = state.t;
  }

  // --- Poses, for a cutscene -------------------------------------------------
  // Each pose says where it wants the joints it cares about; what it does not
  // say stays as animate() left it.
  const smooth = (w) => w * w * (3 - 2 * w);
  channel(tip, 'rotation'); channel(body, 'rotation'); channel(body, 'position'); channel(torso, 'rotation'); channel(head, 'rotation');
  for (const arm of arms) for (const j of [arm.upper, arm.fore, arm.hand]) channel(j, 'rotation');
  for (const leg of legs) for (const j of [leg.hip, leg.knee, leg.ankle]) channel(j, 'rotation');
  for (const b of binders) { channel(b.main, 'rotation'); channel(b.low, 'rotation'); channel(b.wing, 'rotation'); }
  for (const b of pods) channel(b.pod, 'rotation');
  for (const b of bits) channel(b.g, 'rotation');
  const want = new Float64Array(chans.length), mix = new Float64Array(chans.length);
  const put = (obj, prop, x, y, z) => { const i = obj.userData.ch[prop]; if (x !== undefined) want[i] = x; if (y !== undefined) want[i + 1] = y; if (z !== undefined) want[i + 2] = z; };
  const rot = (obj, x, y, z) => put(obj, 'rotation', x, y, z);
  // A leg: the hip forward and out, the knee, the ankle.
  const leg3 = (leg, hip, out, knee, ankle) => { rot(leg.hip, hip, 0, leg.side * out); rot(leg.knee, knee, 0, 0); rot(leg.ankle, ankle, 0, -leg.side * out); };
  const mixed = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  // How far the hips come down from standing, for a leg set so (body space).
  const thigh = HIP[1] - KNEE[1], shin = KNEE[1] - ANKLE[1];
  const sunk = (hip, knee) => thigh * (1 - Math.cos(hip)) + shin * (1 - Math.cos(hip + knee));
  // Standing at rest, or, off the ground, hanging easy in the air.
  const STAND_LEG = [0, 0.15, -0.06, 0.03], HOVER_LEG = { lead: [0.22, 0.1, -0.5, -0.5], trail: [0.02, 0.1, -0.3, -0.6] };
  // Its arms with the guns carried low, as animate() carries them.
  const carried = (arm) => {
    rot(arm.upper, 0.02, 0, arm.side * 0.2);
    rot(arm.fore, (arm.armed ? -0.72 : -1.12) - 0.02, -arm.side * 0.3, -arm.side * 0.2);
    rot(arm.hand, 0, 0, 0);
  };
  const binderAt = (main, mainOut, low, lowOut) => { for (const b of binders) { rot(b.main, main, 0, -b.side * mainOut); rot(b.low, low, 0, -b.side * lowOut); rot(b.wing, low - 0.35, 0, -b.side * (lowOut + 0.08)); } };
  // Upright: the lean's nod and bank taken back (its turn kept), the body level.
  const upright = (nose = 0) => rot(tip, -lean.rotation.x + nose, 0, -lean.rotation.z);

  const POSE = {
    // Upright and at rest, the rifle held low at its side.
    still(c) {
      upright(); rot(body, 0, 0, 0); put(body, 'position', 0, lift, 0); rot(torso, 0, 0, 0); rot(head, 0, 0, 0);
      for (const arm of arms) carried(arm);
      for (const leg of legs) leg3(leg, ...mixed(leg.side > 0 ? HOVER_LEG.lead : HOVER_LEG.trail, STAND_LEG, c.g));
      binderAt(0.5 + 0.35 * (1 - c.g), 0.6, 1.15 + 0.2 * (1 - c.g), 1.15);
      for (const b of pods) rot(b.pod, 0, 0, -b.side * 0.1);
      bits.forEach((b, i) => rot(b.g, -Math.PI / 2, 0, -b.side * 0.12 * Math.sin(c.t * 2.6 + i * 1.7)));
    },
    // The rifle up and level, braced to go: the right foot back, the knees
    // given, the chest turned a little behind the gun.
    ready(c) {
      POSE.still(c);
      const lead = [0.32, 0.12, -0.5], trail = [-0.26, 0.14, -0.2];
      const drop = (sunk(lead[0], lead[2]) + sunk(trail[0], trail[2])) / 2;
      put(body, 'position', 0, lift - drop * body.scale.y * c.g, 0);
      rot(body, -0.08, 0, 0); rot(torso, -0.04, 0.16, 0); rot(head, 0.06, -0.12, 0);
      const legsAt = (leg, p) => leg3(leg, ...mixed(leg.side > 0 ? HOVER_LEG.trail : HOVER_LEG.lead, [p[0] + 0.08, p[1], p[2], -(p[0] + p[2])], c.g));
      legsAt(legs[0], trail); legsAt(legs[1], lead);
      for (const arm of arms) {
        rot(arm.upper, arm.armed ? 0.18 : 0.3, arm.side * -0.08, arm.side * (arm.armed ? 0.28 : 0.16));
        rot(arm.fore, arm.armed ? -0.1 : -1.0, 0, -arm.side * 0.28);
      }
      binderAt(0.4, 0.75, 1.05, 1.3);
    },
    // Hanging nose down in a drop chute, held by the back: legs together and
    // straight with the toes pointed, arms in at its sides with the guns
    // stowed along them, the binders folded close, the head up to see ahead.
    hang(c) {
      POSE.still(c);
      upright(-1.72);
      put(body, 'position', 0, lift, 0);
      rot(head, 0.4, 0, 0); rot(torso, 0, 0, 0);
      for (const leg of legs) leg3(leg, 0.02, 0.015, -0.06, -0.75);
      for (const arm of arms) { rot(arm.upper, 0.04, 0, arm.side * 0.06); rot(arm.fore, -1.56, -arm.side * 0.12, -arm.side * 0.06); }
      binderAt(0.15, 0.22, 0.75, 0.5);
    },
    // Standing at rest, its head tipped back to look up.
    lookup(c) {
      POSE.still(c);
      rot(torso, 0.12, 0, 0); rot(head, 0.78, 0, 0);
    },
    // Crouched in a shadow, half behind something: knees given, chest
    // hunched over, shoulders drawn in, the rifle low, the head up.
    guard(c) {
      POSE.still(c);
      const legsAt = [0.62, 0.05, -1.15], drop = sunk(legsAt[0], legsAt[2]);
      put(body, 'position', 0, lift - drop * body.scale.y * c.g, 0);
      rot(body, 0, 0, 0); rot(torso, -0.3, -0.1, 0); rot(head, 0.26, 0.12, 0);
      for (const leg of legs) leg3(leg, ...mixed(leg.side > 0 ? HOVER_LEG.lead : HOVER_LEG.trail, [legsAt[0] - 0.06, legsAt[1], legsAt[2], -(legsAt[0] + legsAt[2])], c.g));
      for (const arm of arms) {
        rot(arm.upper, 0.12, arm.side * 0.15, arm.side * 0.04);
        rot(arm.fore, arm.armed ? -0.95 : -1.3, -arm.side * 0.45, 0);
      }
      binderAt(0.35, 0.3, 1.0, 0.75);
    },
  };
  const POSES = Object.keys(POSE);
  const weight = Object.fromEntries(POSES.map((k) => [k, 0]));
  // Ease into a pose (one of POSES) and out of any other, at rate a second;
  // null lets them all go. Call it after animate(), every frame, before the
  // matrices are brought up to date (muzzle() and the rest read them).
  function pose(name, dt, rate = 3) {
    unpose();
    let sum = 0;
    for (const k of POSES) { weight[k] = Math.min(1, Math.max(0, weight[k] + (k === name ? rate : -rate) * dt)); sum += smooth(weight[k]); }
    if (sum <= 0) return;
    for (let i = 0; i < chans.length; i++) { kept[i] = chans[i][0][chans[i][1]]; mix[i] = 0; }
    const c = { g: state.ground, t: state.t };
    for (const k of POSES) {
      const w = smooth(weight[k]);
      if (w <= 0) continue;
      want.set(kept);
      POSE[k](c);
      for (let i = 0; i < chans.length; i++) mix[i] += w * want[i];
    }
    const all = Math.min(1, sum);
    for (let i = 0; i < chans.length; i++) chans[i][0][chans[i][1]] = lerp(kept[i], mix[i] / sum, all);
    laid = true;
  }

  return { root, lean, body, setLoadout, kick, muzzle, nozzles, volley, shieldHit, animate, pose, POSES };
}
