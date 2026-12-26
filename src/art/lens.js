// lens.js — how a cutscene and the hangar are photographed: what the picture is
// focused on, and the soft light that comes up on whoever is speaking. It only
// says where they are: post.js puts the rest out of focus and lays the light.
// Neither is ever there in play: with no scene up and no hangar open, `focus`
// and `talk` are null.
//
// The speaker's light stands on the camera's side of them, above, and to the
// side the place's own light comes from, so that it opens the shadows there are
// and does not fight them. One speaker at a time: it goes down on one before it
// comes up on the next.

import * as THREE from 'three';
import { anchorOf, focusOf, speakerOf } from '../scene.js';

const HANGAR = 3.4;              // how far either side of the hanging mech is sharp
const GAIN = 1.5;                // how much brighter it makes what faces it
const ROUND = { mech: 3.2, rival: 3.6, boss: 16 };      // how far about the speaker's middle it is full
const PULL = 6;                  // how quickly the focus is pulled from one distance to another within a shot, a second
const UP = 3, DOWN = 5;          // how quickly it comes up, and goes, a second

// key: the scene's directional light. spot: a point of the path's to world space.
export function createLens({ camera, key, spot }) {
  const focus = { near: 1, far: 1, open: 0 }, AT = { s: 0, x: 0, y: 0, hold: 0 }, AIM = { s: 0, x: 0, y: 0 }, talk = { at: new THREE.Vector4(), from: new THREE.Vector4() };
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), SIDE = new THREE.Vector3(), TOP = new THREE.Vector3(), BACK = new THREE.Vector3();
  let on = null, lit = 0;        // whom it is on, and how far up
  let shot = null, far = 0;      // the shot that is up, and how far off it is focused
  const lens = { frame, talk: null };

  const depth = (p) => -Q.copy(p).applyMatrix4(camera.matrixWorldInverse).z;
  function set(z, hold, open) {
    if (open <= 0 || z <= 0) return null;
    focus.near = Math.max(0.5, z - hold); focus.far = z + hold; focus.open = open;
    return focus;
  }

  // Once the camera is where it will be for this picture. show: the scene that
  // is up, or null; back: how far its camera has gone back to the game's (0 to
  // 1). hangar: how far the hangar's own view has come in, 0 with none open.
  // roots: the actors' own, { mech, rival }. Returns the focus, or null, and
  // leaves the speaker's light in lens.talk.
  function frame(sim, dt, show, back, hangar, roots) {
    camera.updateMatrixWorld();
    lens.talk = null;
    if (!show) {
      on = shot = null; lit = 0;
      return hangar > 0 ? set(depth(P.setFromMatrixPosition(roots.mech.matrix)), HANGAR, hangar) : null;
    }
    speaker(sim, dt, speakerOf(show, sim), 1 - back, roots);
    focusOf(show, sim, AT);
    let z = depth(spot(AT.s, AT.x, AT.y, P));
    // Not in the picture yet (stage 1's opening: it flies in past the camera):
    // the lens waits where the shot looks, and is pulled to it as it comes.
    const now = show.shot && show.shot.play ? show.prev : show.shot;
    if (z < AT.hold) z = Math.max(AT.hold, depth(spot(...at(sim, now), P)));
    far = now !== shot ? z : far + (z - far) * (1 - Math.exp(-PULL * dt));
    shot = now;
    return set(far, AT.hold, 1 - back);
  }

  const at = (sim, s) => { const a = anchorOf(sim, (s && s.look) || 'boss', AIM); return [a.s, a.x, a.y]; };

  function speaker(sim, dt, who, much, roots) {
    lit = who && who === on ? Math.min(1, lit + UP * dt) : Math.max(0, lit - DOWN * dt);
    if (lit === 0) on = who;
    const k = lit * lit * (3 - 2 * lit) * much, root = roots[on], b = sim.boss || sim.leaving;
    if (!on || k <= 0) return;
    if (root) P.setFromMatrixPosition(root.matrix); else if (b) spot(b.s, b.x, b.y, P); else return;
    P.applyMatrix4(camera.matrixWorldInverse);
    talk.at.set(P.x, P.y, P.z, ROUND[on]);
    camera.matrixWorld.extractBasis(SIDE, TOP, BACK);
    const side = Math.max(-1, Math.min(1, 2.5 * Q.copy(key.position).normalize().dot(SIDE)));
    Q.set(side * 0.6, 0.55, 0.7).normalize();
    talk.from.set(Q.x, Q.y, Q.z, GAIN * k);
    lens.talk = talk;
  }
  return lens;
}
