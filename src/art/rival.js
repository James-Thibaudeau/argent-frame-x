// rival.js — the rival ace's frame: a peer of the player's mech in charcoal and
// red, with a beaked helm under one tall horn, hanging shoulder cowls, a blade
// down each forearm, a tail, clawed feet and four long vanes on its back set
// in an X. Its parts are modelled in Forma (assets/models/rival_*.glb, shaped
// by tools/rival_model.mjs); this file joints them into a rig and poses it:
// standing (the gallery), and in the duel (animate): flying, running and
// sidestepping, and its attacks: the lance kicking as it fires, coiled before
// a rush, laid out along the rush with its forearm blades leading, spent
// afterwards, and thrown back when it is parried. In its second phase the four
// vanes stand open for good, and its lamps burn hotter. At stage 6's dish
// (wield) its forearm blades are locked into the great blade, carried in its
// left hand, and it has the cut: the blade drawn back, then swung flat.
//
// Body space: Y up, facing -Z, soles at y = SOLE; the whole is scaled SCALE and
// lifted so that the soles are 2.5 below its middle, as the player's mech is.

import * as THREE from 'three';
import { MATS } from './materials.js';
import { mirrored } from './models.js';
import { RIVAL_JOINTS as J } from './rival_joints.js';

export const RIVAL_MODELS = ['torso', 'pelvis', 'head', 'upper', 'fore', 'edge', 'great', 'weapon', 'thigh', 'shin', 'foot', 'back'].map((n) => `rival_${n}`);

const SCALE = 0.8, LIFT = -J.SOLE * SCALE - 2.5;
const O = [0, 0, 0];
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const flip = (p) => [-p[0], p[1], p[2]];

// A rigid piece that turns about `pivot` (in body space), hung from a parent
// that turns about `parentPivot`. `own`: the model was made about its own
// root, not where it sits on the body.
function segment(parent, parentPivot, pivot, model, mats, own = false) {
  const g = new THREE.Group();
  g.position.set(pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]);
  g.userData.pivot = pivot;
  for (const bin of ['armor', 'frame', 'glow']) {
    if (!model[bin]) continue;
    g.add(new THREE.Mesh(own ? model[bin] : model[bin].clone().translate(-pivot[0], -pivot[1], -pivot[2]), mats[bin]));
  }
  parent.add(g);
  return g;
}

// models: what loadModels(RIVAL_MODELS, PAINT) returned.
export function buildRival(models) {
  const m = (name) => models[`rival_${name}`];
  const root = new THREE.Group();          // placed in the world by whoever shows it
  const body = new THREE.Group();
  root.add(body);
  body.scale.setScalar(SCALE);
  body.position.y = LIFT;

  const mats = { armor: MATS.armor, frame: MATS.frame, glow: MATS.glow.clone() };
  segment(body, O, O, m('pelvis'), mats);
  const torso = segment(body, O, J.WAIST, m('torso'), mats);
  const head = segment(torso, J.WAIST, J.NECK, m('head'), mats);
  head.scale.setScalar(1.1);

  const R = {}, L = {};
  for (const name of ['upper', 'fore', 'edge', 'great', 'thigh', 'shin', 'foot', 'back']) { R[name] = m(name); L[name] = mirrored(m(name)); }

  const arms = [], legs = [], vanes = [];
  for (const side of [1, -1]) {
    const P = side > 0 ? R : L;
    const at = (p) => (side > 0 ? p : flip(p));

    const upper = segment(torso, J.WAIST, at(J.SHOULDER), P.upper, mats);
    const fore = segment(upper, at(J.SHOULDER), at(J.ELBOW), P.fore, mats);
    // The lance is held in the right hand.
    const weapon = side > 0 ? segment(fore, at(J.ELBOW), at(J.ELBOW), m('weapon'), mats) : null;
    // Its blade, and in the other hand the great blade, put away until wielded.
    const edge = segment(fore, at(J.ELBOW), at(J.ELBOW), P.edge, mats);
    const great = side < 0 ? segment(fore, at(J.ELBOW), at(J.ELBOW), P.great, mats) : null;
    if (great) { great.visible = false; upper.rotation.order = 'YXZ'; }
    arms.push({ side, upper, fore, weapon, edge, great });

    const hip = segment(body, O, at(J.HIP), P.thigh, mats);
    const knee = segment(hip, at(J.HIP), at(J.KNEE), P.shin, mats);
    const ankle = segment(knee, at(J.KNEE), at(J.ANKLE), P.foot, mats);
    legs.push({ side, hip, knee, ankle });

    // Four vanes in an X: a long pair up and out, a shorter pair down and out.
    const high = segment(torso, J.WAIST, at(J.BACK_HIGH), P.back, mats, true);
    const low = segment(torso, J.WAIST, at(J.BACK_LOW), P.back, mats, true);
    low.scale.setScalar(0.8);
    vanes.push({ side, high, low });
  }
  const greatArm = arms.find((a) => a.great);
  // The far end of a vane, in its own space: where its light gathers.
  const tip = new THREE.Vector3();
  for (const bin of ['armor', 'frame', 'glow']) {
    const at = m('back')[bin] && m('back')[bin].attributes.position;
    for (let i = 0; at && i < at.count; i++) if (at.getX(i) ** 2 + at.getY(i) ** 2 + at.getZ(i) ** 2 > tip.lengthSq()) tip.set(at.getX(i), at.getY(i), at.getZ(i));
  }

  // Standing at rest; t (seconds) only stirs the vanes a little.
  function stand(t = 0) {
    for (const arm of arms) {
      // The lance is held low and forward; the empty hand hangs lower.
      arm.upper.rotation.set(0.12, 0, arm.side * 0.14);
      arm.fore.rotation.set(arm.side > 0 ? -0.5 : -0.8, 0, -arm.side * 0.14);
    }
    for (const leg of legs) {
      leg.hip.rotation.set(0.05, 0, leg.side * 0.07);
      leg.knee.rotation.set(-0.08, 0, 0);
      leg.ankle.rotation.set(0.03, 0, -leg.side * 0.07);
    }
    for (const v of vanes) {
      const sway = 0.03 * Math.sin(t * 1.7 + v.side);
      v.high.rotation.set(0.95, 0, -v.side * (0.72 + sway));
      v.low.rotation.set(2.4, 0, -v.side * (0.8 - sway));
    }
  }
  stand();

  // Turn a joint part of the way to a pose.
  const toward = (joint, x, z, k) => { joint.rotation.x = lerp(joint.rotation.x, x, k); joint.rotation.z = lerp(joint.rotation.z, z, k); };

  // In the duel. st: { dt, grounded, ahead, across (its speed forward and to
  // its right, flat), climb (its speed upward), top (the top speed all three
  // are measured against), cycle (the run's phase: half a turn a footfall),
  // wait (true while it stands and waits for the mech), and, for its attacks,
  // pose: 'wind' (coiling for a rush, as far as `charge`, 0..1) | 'rush' |
  // 'open' (spent after one) | 'reel' (thrown back) | 'shift' (its vanes
  // opening, into the second phase) | 'swarm' (its lasers gathering and
  // going) | 'cut' (the great blade drawn back and swung: blade, where it is,
  // -1 round to its left and 1 to its right, and swing: true while it goes
  // through), with rise: the angle of its rush above level, in radians; and
  // second: true in its second phase }.
  const state = { ground: 1, run: 0, pitch: 0, bank: 0, wait: 1, t: 0, wind: 0, rush: 0, open: 0, reel: 0, kick: 0, shift: 0, swarm: 0, second: 0, cut: 0, blade: -1 };
  function fired() { state.kick = 1; }
  function animate(st) {
    const dt = st.dt;
    state.t += dt;
    const g = state.ground = lerp(state.ground, st.grounded ? 1 : 0, ease(14, dt));
    const over = Math.hypot(st.ahead, st.across), dirA = over > 1 ? st.ahead / over : 1, dirR = over > 1 ? st.across / over : 0;
    const run = state.run = lerp(state.run, st.grounded ? Math.min(1, over / (st.top * 0.6)) : 0, ease(10, dt));
    const wait = state.wait = lerp(state.wait, st.wait ? 1 : 0, ease(5, dt));
    const flying = 1 - g;
    // It leans the way it is going: forward into its speed, over into a
    // sidestep. Measured against top speed, so a dash does not roll it over.
    const fwd = clamp(st.ahead / st.top, -0.4, 1), side = clamp(st.across / st.top, -1.3, 1.3);
    const pitch = state.pitch = lerp(state.pitch, st.grounded ? -0.03 - 0.2 * fwd : -0.16 - 0.4 * fwd + 0.25 * clamp(st.climb / st.top, -1, 1), ease(st.grounded ? 12 : 6, dt));
    const bank = state.bank = lerp(state.bank, -side * (st.grounded ? 0.18 : 0.48), ease(12, dt));
    body.rotation.set(pitch, 0, bank);
    body.position.y = LIFT + g * run * 0.12 * Math.abs(Math.sin(st.cycle));
    torso.rotation.set(-pitch * 0.15 * flying, 0, -bank * 0.25);
    head.rotation.set(-pitch * 0.6, 0, -bank * 0.5);

    for (const leg of legs) {
      const a = st.cycle + (leg.side > 0 ? 0 : Math.PI);
      const swing = 0.75 * run * Math.sin(a);
      const lead = leg.side > 0;                            // flying, one knee is drawn up and the other leg trails
      leg.hip.rotation.x = lerp(lead ? 0.3 : -0.32, swing * dirA + 0.12 * run + 0.05 * (1 - run), g);
      leg.hip.rotation.z = lerp(leg.side * 0.12, leg.side * 0.07 * (1 - run) + swing * dirR, g);
      const kneeRun = -(0.08 + run * (0.25 + 0.85 * Math.max(0, Math.cos(a))));
      leg.knee.rotation.x = lerp(lead ? -0.95 : -0.4, kneeRun, g);
      leg.ankle.rotation.x = lerp(-0.65, -kneeRun * 0.45 - swing * dirA * 0.35 + 0.03 * (1 - run), g);
      leg.ankle.rotation.z = -leg.hip.rotation.z * g;
    }
    for (const arm of arms) {
      const a = st.cycle + (arm.side > 0 ? Math.PI : 0), pump = run * 0.16 * Math.sin(a);
      if (arm.weapon) {
        // The lance stays levelled at the mech whatever the body is doing;
        // while it waits, it is held low.
        arm.upper.rotation.set(lerp(0.2 - pitch * 0.3, 0.12, wait), 0, arm.side * lerp(0.2, 0.14, wait));
        arm.fore.rotation.set(lerp(-0.12 - pitch * 0.7 + pump * 0.3, -0.5, wait), 0, -arm.side * 0.14);
      } else {
        // The empty hand: back and out in the air, swinging on the ground.
        arm.upper.rotation.set(lerp(-0.35, 0.12 + pump, g), 0, arm.side * lerp(0.4, 0.14, g));
        arm.fore.rotation.set(lerp(-0.55, -0.8 - Math.abs(pump), g), 0, -arm.side * 0.14);
      }
    }
    // The vanes: folded close on the ground, spread and swept back in the air.
    for (const v of vanes) {
      const sway = 0.03 * Math.sin(state.t * 1.7 + v.side), open = flying * (0.6 + 0.4 * Math.min(1, over / st.top));
      v.high.rotation.set(0.95 - 0.22 * open, 0, -v.side * (0.72 + sway + 0.3 * open));
      v.low.rotation.set(2.4 + 0.2 * open, 0, -v.side * (0.8 - sway + 0.28 * open));
    }
    // --- Its attacks, laid over whatever it was doing --------------------------
    const wind = state.wind = lerp(state.wind, st.pose === 'wind' ? 0.35 + 0.65 * (st.charge ?? 1) : 0, ease(12, dt));
    const rush = state.rush = lerp(state.rush, st.pose === 'rush' ? 1 : 0, ease(st.pose === 'rush' ? 40 : 9, dt));
    const spent = state.open = lerp(state.open, st.pose === 'open' ? 1 : 0, ease(7, dt));
    const reel = state.reel = lerp(state.reel, st.pose === 'reel' ? 1 : 0, ease(st.pose === 'reel' ? 22 : 5, dt));
    const kick = state.kick = Math.max(0, state.kick - dt * 9);
    const lance = arms[0];
    // The lance kicks back up the arm as it fires.
    lance.fore.rotation.x -= 0.22 * kick; lance.upper.rotation.x += 0.1 * kick;
    if (wind > 0.001) {
      // Coiled: down over its knees, both arms drawn back and out, blades behind it.
      body.rotation.x = lerp(body.rotation.x, -0.42, wind);
      body.position.y -= 0.32 * wind * g;
      head.rotation.x = lerp(head.rotation.x, 0.3, wind);
      for (const arm of arms) { toward(arm.upper, 0.95, arm.side * 0.75, wind); toward(arm.fore, -0.35, -arm.side * 0.1, wind); }
      for (const leg of legs) {
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, leg.side > 0 ? 0.95 : 0.35, wind * g);
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, leg.side > 0 ? -1.3 : -1.0, wind * g);
        leg.ankle.rotation.x = lerp(leg.ankle.rotation.x, leg.side > 0 ? 0.4 : 0.65, wind * g);
      }
    }
    if (rush > 0.001) {
      // Laid out along the way it is going, arms thrown forward and crossed
      // so the forearm blades lead, legs trailing, vanes wide.
      body.rotation.x = lerp(body.rotation.x, -clamp(1.2 - (st.rise || 0), 0.15, 2.4), rush);
      body.rotation.z = lerp(body.rotation.z, 0, rush);
      torso.rotation.set(lerp(torso.rotation.x, -0.1, rush), 0, lerp(torso.rotation.z, 0, rush));
      head.rotation.x = lerp(head.rotation.x, 0.75, rush);
      for (const arm of arms) { toward(arm.upper, -1.55, arm.side * 0.5, rush); toward(arm.fore, -0.5, -arm.side * 0.85, rush); }
      for (const leg of legs) {
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, leg.side > 0 ? -0.1 : -0.4, rush);
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, leg.side * 0.1, rush);
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, leg.side > 0 ? -0.75 : -0.25, rush);
        leg.ankle.rotation.x = lerp(leg.ankle.rotation.x, -0.7, rush);
      }
    }
    if (spent > 0.001) {
      // Spent: hunched, arms hanging, head down.
      body.rotation.x = lerp(body.rotation.x, -0.3, spent);
      head.rotation.x = lerp(head.rotation.x, 0.4, spent);
      for (const arm of arms) { toward(arm.upper, 0.25, arm.side * 0.22, spent); toward(arm.fore, -0.2, -arm.side * 0.1, spent); }
    }
    if (reel > 0.001) {
      // Thrown back: chest up, arms flung wide, head back.
      body.rotation.x = lerp(body.rotation.x, 0.5, reel);
      head.rotation.x = lerp(head.rotation.x, -0.35, reel);
      for (const arm of arms) { toward(arm.upper, -0.5, arm.side * 1.25, reel); toward(arm.fore, -0.7, -arm.side * 0.2, reel); }
      for (const leg of legs) { leg.hip.rotation.x = lerp(leg.hip.rotation.x, leg.side > 0 ? 0.5 : -0.2, reel); leg.knee.rotation.x = lerp(leg.knee.rotation.x, -0.7, reel); }
    }
    const shift = state.shift = lerp(state.shift, st.pose === 'shift' ? 1 : 0, ease(st.pose === 'shift' ? 10 : 5, dt));
    const swarm = state.swarm = lerp(state.swarm, st.pose === 'swarm' ? 1 : 0, ease(8, dt));
    const second = state.second = lerp(state.second, st.second ? 1 : 0, ease(6, dt));
    if (shift > 0.001) {
      // Drawn up to its full height, chest out, arms down and away from it.
      body.rotation.x = lerp(body.rotation.x, 0.12, shift); body.rotation.z = lerp(body.rotation.z, 0, shift);
      head.rotation.x = lerp(head.rotation.x, -0.12, shift);
      for (const arm of arms) { toward(arm.upper, 0.35, arm.side * 0.7, shift); toward(arm.fore, -0.25, -arm.side * 0.1, shift); }
    }
    if (swarm > 0.001) {
      // Bowed, so that its back is turned up for the lasers to leave.
      body.rotation.x = lerp(body.rotation.x, body.rotation.x - 0.3, swarm);
      head.rotation.x = lerp(head.rotation.x, 0.3, swarm);
    }
    const cut = state.cut = lerp(state.cut, st.pose === 'cut' ? 1 : 0, ease(st.pose === 'cut' ? 16 : 6, dt));
    if (st.pose === 'cut') state.blade = lerp(state.blade, st.blade ?? -1, ease(st.swing ? 70 : 12, dt));
    if (cut > 0.001 && greatArm.great.visible) {
      // Braced low, the chest turned into the cut, and the great blade held
      // out flat at the end of a straight arm, swung round the shoulder from
      // one side to the other. The lance is held back out of the way.
      const a = state.blade * (Math.PI / 2 + 0.25);
      body.rotation.x = lerp(body.rotation.x, -0.12, cut);
      body.position.y -= 0.22 * cut * g;
      torso.rotation.y = -a * 0.4 * cut;
      head.rotation.y = a * 0.3 * cut;
      const arm = greatArm;
      toward(arm.upper, 1.25, -0.1, cut); arm.upper.rotation.y = -a * 0.8 * cut;
      toward(arm.fore, -1.2, 0.05, cut);
      toward(lance.upper, -0.35, 0.55, cut); toward(lance.fore, -0.7, -0.1, cut);
      for (const leg of legs) {
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, leg.side > 0 ? 0.55 : -0.25, cut * g);
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, leg.side * 0.2, cut * g);
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, leg.side > 0 ? -0.9 : -0.35, cut * g);
        leg.ankle.rotation.x = lerp(leg.ankle.rotation.x, leg.side > 0 ? 0.35 : 0.3, cut * g);
      }
    } else { torso.rotation.y = 0; head.rotation.y = 0; greatArm.upper.rotation.y = 0; }
    // Its lamps: hotter in the second phase, and flaring as that begins.
    mats.glow.color.setScalar(st.dark ? 0.03 : 1 + 0.4 * second + 1.0 * shift + 0.3 * swarm);
    // The vanes snap wide for a rush and when it is thrown back, and hang when
    // it is spent. In the second phase they are never less than half open.
    const wide = Math.max(rush, reel, wind * 0.5, second * 0.6, shift * 1.25, swarm), hang = spent * (1 - wide);
    if (wide > 0.001 || hang > 0.001) {
      for (const v of vanes) {
        v.high.rotation.x += -0.3 * wide + 0.25 * hang; v.high.rotation.z += -v.side * (0.4 * wide - 0.25 * hang);
        v.low.rotation.x += 0.3 * wide - 0.2 * hang; v.low.rotation.z += -v.side * (0.35 * wide - 0.2 * hang);
      }
    }
  }
  // Where its thrust comes from, in the world, as it is posed now.
  function thrustAt(out) { return torso.localToWorld(out.set(0, 0.75, 0.75)); }
  // Where a forearm's blade is, in the world: 0 the lance arm, 1 the other.
  function bladeAt(i, out) { return arms[i].fore.localToWorld(out.set(0, -0.9, -0.2)); }
  // A point along the great blade, in the world: 0 at the guard, 1 its tip.
  function greatAt(k, out) { return greatArm.fore.localToWorld(out.set(0, -0.01, -1.4 - 4.55 * k)); }
  // Take up the great blade (stage 6's dish), the forearm blades locked into
  // it, or put it away again.
  function wield(on) {
    greatArm.great.visible = on;
    for (const arm of arms) arm.edge.visible = !on;
  }
  // Where the end of a vane is: 0 and 1 the long pair, 2 and 3 the short.
  function vaneAt(i, out) { const v = vanes[i % 2]; return (i < 2 ? v.high : v.low).localToWorld(out.copy(tip)); }

  // tip: the far end of a vane in its own space, for a vane drawn off the rig (stage 4's fins).
  return { root, body, torso, head, arms, legs, vanes, mats, tip, stand, animate, fired, thrustAt, bladeAt, greatAt, wield, vaneAt };
}
