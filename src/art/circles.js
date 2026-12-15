// circles.js — a circle on the ground where something is about to come down: a
// red disc with a bright rim, and a second ring that closes on the middle until
// it lands, as the barrage's lines do. Over it stands a faint column of light,
// because what is coming is as dangerous to a mech in the air. The ship's guns
// on the deck have them (guns.js), and the wreckage over the street (falls.js).
// A cold one is blue: an arc from a broken relay in stage 4's hall.

import * as THREE from 'three';

const TALL = 34;             // how high the column is

// R: the radius the circles are made at; most: how many at once. tools: {
// placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createCircles(scene, R, most, { placeAt, spot }) {
  const light = (geo, extra) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra,
    }), most);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 3;
    m.setColorAt(0, new THREE.Color());
    scene.add(m);
    return m;
  };
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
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
  let n = 0;

  // One of them, for this picture: at (s, x) on a floor at y, of radius r, with
  // k of its time left, 1 to 0. clock: seconds, for the beat. False when there
  // is no room for more.
  // cold: the same, with red and blue the other way round.
  const tint = (cold, r, g, b) => (cold ? C.setRGB(b * 0.6 + r * 0.05, g + r * 0.25, r) : C.setRGB(r, g, b));
  function put(s, x, y, r, k, clock, eye, cold = false) {
    if (n >= most) return false;
    const near = 1 - k, beat = 0.75 + 0.25 * Math.sin(clock * (10 + 26 * near));
    placeAt(s, x, y, M);
    if (r !== R) M.scale(SC.set(r / R, 1, r / R));
    disc.setMatrixAt(n, M); disc.setColorAt(n, tint(cold, 0.5, 0.06, 0.03).multiplyScalar((0.3 + 0.8 * near) * beat));
    rim.setMatrixAt(n, M); rim.setColorAt(n, tint(cold, 2.2, 0.4, 0.15).multiplyScalar(0.5 + 0.7 * near));
    // Seen from inside, or close by, the column would only tint half the picture.
    V.copy(eye).sub(spot(s, x, y, V2)); up.setFromMatrixColumn(M, 1); V.addScaledVector(up, -V.dot(up));
    const clear = Math.min(1, Math.max(0, (V.length() - r - 6) / 20));
    column.setMatrixAt(n, M); column.setColorAt(n, tint(cold, 0.5, 0.08, 0.04).multiplyScalar((0.08 + 0.2 * near * near) * beat * clear));
    const c = R * (0.05 + 0.95 * k);
    closing.setMatrixAt(n, M2.copy(M).scale(SC.set(c, 1, c))); closing.setColorAt(n, tint(cold, 3.2, 1.0, 0.35).multiplyScalar(0.5 + near));
    n++;
    return true;
  }
  return {
    begin() { n = 0; },
    put,
    end() { for (const m of all) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } },
  };
}
