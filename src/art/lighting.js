// lighting.js — the light every model is seen in: a small made-up
// surrounding for metal to reflect (a cold key strip overhead, a teal rim, a
// small warm sun), and the scene's own lamps. The game and the gallery share
// it, so a model looks the same in both.

import * as THREE from 'three';

// The direction sunlight comes from, in world space.
export const SUN_DIR = new THREE.Vector3(0.45, 0.62, 0.64).normalize();

export function makeEnvironment(renderer) {
  const env = new THREE.Scene();
  // A dim sky: near-black below, deep blue above, a teal band at the horizon.
  const sky = new THREE.SphereGeometry(50, 32, 16);
  const col = new Float32Array(sky.attributes.position.count * 3);
  const c = new THREE.Color(), lo = new THREE.Color(0x020306), mid = new THREE.Color(0x0d2b38), hi = new THREE.Color(0x07122a);
  for (let i = 0; i < sky.attributes.position.count; i++) {
    const y = sky.attributes.position.getY(i) / 50;
    if (y < 0) c.copy(mid).lerp(lo, Math.min(1, -y * 3)); else c.copy(mid).lerp(hi, Math.min(1, y * 2.2));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  sky.setAttribute('color', new THREE.BufferAttribute(col, 3));
  env.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (w, h, color, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(46, 9, new THREE.Color(3.4, 3.9, 4.6), new THREE.Vector3(0, 34, -6));          // key strip overhead
  panel(10, 30, new THREE.Color(0.5, 2.6, 3.4), new THREE.Vector3(-36, 6, 20));        // teal rim, behind left
  panel(8, 24, new THREE.Color(1.6, 1.0, 2.6), new THREE.Vector3(38, 2, 14));          // violet rim, behind right
  panel(7, 7, new THREE.Color(26, 19, 12), SUN_DIR.clone().multiplyScalar(44));        // the sun
  panel(60, 14, new THREE.Color(0.25, 0.5, 0.6), new THREE.Vector3(0, -30, -20));      // glow from below
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return tex;
}

export function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xa9b6c8, 0x0a1016, 0.9);
  const key = new THREE.DirectionalLight(0xfff1e0, 1.5);
  key.position.copy(SUN_DIR);
  const rim = new THREE.DirectionalLight(0x8fcdf0, 1.1);       // from behind and below-left: picks out edges
  rim.position.set(-0.6, -0.15, -0.8);
  const fill = new THREE.DirectionalLight(0x8d90c4, 0.32);
  fill.position.set(0.7, 0.1, -0.6);
  scene.add(hemi, key, rim, fill);
  return { hemi, key, rim, fill };
}
