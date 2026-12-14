// guns.js — the carrier's own guns, firing on its deck in the second phase of
// the duel (sim.guns; the rules are in rival.js). Each circle about to be hit
// is a red disc with a bright rim, and a second ring that closes on the middle
// until the shell lands, as the barrage's lines do. Over it stands a faint
// column of light, because the shell is as dangerous to a mech in the air; in
// the last moment the shell itself is seen coming down it.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';

const MOST = 12;             // circles at once
const TALL = 34;             // how high the column is
const FALL = 0.22;           // seconds the shell is seen for
const FALL_SPEED = 420;

// tools: { placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createGuns(scene, arena, { placeAt, spot }) {
  const light = (geo, extra) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra,
    }), MOST);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 3;
    m.setColorAt(0, new THREE.Color());
    scene.add(m);
    return m;
  };
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
  const R = CFG.RIVAL_GUN_RADIUS;
  const disc = light(flat(new THREE.CircleGeometry(R, 48)));
  const rim = light(flat(new THREE.RingGeometry(R - 0.45, R, 64)));
  const closing = light(flat(new THREE.RingGeometry(0.94, 1, 64)));
  // The column: bright at the foot, gone at the top.
  const tube = new THREE.CylinderGeometry(R, R, TALL, 40, 6, true).translate(0, TALL / 2, 0);
  const fade = [];
  for (let i = 0; i < tube.attributes.position.count; i++) { const c = (1 - tube.attributes.position.getY(i) / TALL) ** 3; fade.push(c, c, c); }
  tube.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const column = light(tube, { vertexColors: true });
  const all = [disc, rim, closing, column];

  const V2 = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), SC = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3(), up = new THREE.Vector3();

  // The deck, or the top of the piece of cover the middle of the circle is on.
  function under(s, x) {
    let y = arena.floorY;
    for (const o of arena.cover) if (s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1) y = Math.max(y, o.y1);
    return y;
  }

  // Once a picture. clock: seconds, for the beat.
  function frame(sim, clock, fx, eye) {
    let n = 0;
    for (const m of sim.guns) {
      if (n >= MOST) break;
      const k = Math.max(0, m.t / CFG.RIVAL_GUN_FUSE), near = 1 - k, y = under(m.s, m.x) + 0.12;
      const beat = 0.75 + 0.25 * Math.sin(clock * (10 + 26 * near));
      placeAt(m.s, m.x, y, M);
      disc.setMatrixAt(n, M); disc.setColorAt(n, C.setRGB(0.5, 0.06, 0.03).multiplyScalar((0.3 + 0.8 * near) * beat));
      rim.setMatrixAt(n, M); rim.setColorAt(n, C.setRGB(2.2, 0.4, 0.15).multiplyScalar(0.5 + 0.7 * near));
      // Seen from inside, or close by, the column would only tint half the picture.
      V.copy(eye).sub(spot(m.s, m.x, y, V2)); up.setFromMatrixColumn(M, 1); V.addScaledVector(up, -V.dot(up));
      const clear = Math.min(1, Math.max(0, (V.length() - R - 6) / 20));
      column.setMatrixAt(n, M); column.setColorAt(n, C.setRGB(0.5, 0.08, 0.04).multiplyScalar((0.08 + 0.2 * near * near) * beat * clear));
      const r = R * (0.05 + 0.95 * k);
      closing.setMatrixAt(n, M2.copy(M).scale(SC.set(r, 1, r))); closing.setColorAt(n, C.setRGB(3.2, 1.0, 0.35).multiplyScalar(0.5 + near));
      n++;
      if (m.t < FALL) {
        fx.ribbon(2, (i, out) => { spot(m.s, m.x, y + m.t * FALL_SPEED + (i ? 16 : 0), out); return i ? 0.15 : 1; }, 0.8, PAL.emberHot, eye);
      }
    }
    for (const m of all) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  return { frame, under };
}
