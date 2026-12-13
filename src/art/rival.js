// rival.js — the rival ace's frame: a peer of the player's mech in charcoal and
// red, with a beaked helm under one tall horn, hanging shoulder cowls, a blade
// down each forearm, a tail, clawed feet and four long vanes on its back set
// in an X. Its parts are modelled in Forma (assets/models/rival_*.glb, shaped
// by tools/rival_model.mjs); this file joints them into a rig and stands it up.
// Nothing in the game uses it yet: it is shown in the gallery, and the groups
// it returns are there for whoever poses it in a fight.
//
// Body space: Y up, facing -Z, soles at y = SOLE; the whole is scaled SCALE and
// lifted so that the soles are 2.5 below its middle, as the player's mech is.

import * as THREE from 'three';
import { MATS } from './materials.js';
import { mirrored } from './models.js';
import { RIVAL_JOINTS as J } from './rival_joints.js';

export const RIVAL_MODELS = ['torso', 'pelvis', 'head', 'upper', 'fore', 'weapon', 'thigh', 'shin', 'foot', 'back'].map((n) => `rival_${n}`);

const SCALE = 0.8, LIFT = -J.SOLE * SCALE - 2.5;
const O = [0, 0, 0];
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
  for (const name of ['upper', 'fore', 'thigh', 'shin', 'foot', 'back']) { R[name] = m(name); L[name] = mirrored(m(name)); }

  const arms = [], legs = [], vanes = [];
  for (const side of [1, -1]) {
    const P = side > 0 ? R : L;
    const at = (p) => (side > 0 ? p : flip(p));

    const upper = segment(torso, J.WAIST, at(J.SHOULDER), P.upper, mats);
    const fore = segment(upper, at(J.SHOULDER), at(J.ELBOW), P.fore, mats);
    // The lance is held in the right hand.
    const weapon = side > 0 ? segment(fore, at(J.ELBOW), at(J.ELBOW), m('weapon'), mats) : null;
    arms.push({ side, upper, fore, weapon });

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

  return { root, body, torso, head, arms, legs, vanes, mats, stand };
}
