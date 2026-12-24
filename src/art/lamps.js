// lamps.js — light that is there for a moment: a blast, a muzzle, a shot going
// by. It falls on what is near it, whatever that is made of: post.js works it
// out from the solid pass (which way each pixel faces, how rough it is, and
// about what colour), so no material has to know of it, and no lamp of the
// scene is lit. Smoke (smoke.js) takes it as well.
//
// Of all there are, the strongest in the picture are lit: MOST, or as many as
// the tier has (`lamps` in quality.js: the low one half as many).

import * as THREE from 'three';

export const MOST = 8;
export const LAMPS = {
  uLamp: { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 1)) },     // where, in view space, and how far it reaches
  uLampOf: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) },             // its light
  uLampN: { value: 0 },
};

// What the lamps together give to a point (view space) that faces n.
export const LAMP_GL = `
  uniform vec4 uLamp[${MOST}]; uniform vec3 uLampOf[${MOST}]; uniform int uLampN;
  // How strong it is still, at q of the way to where it ends (squared).
  float lampFall(float q) { float e = max(1.0 - q, 0.0); return e * e / (1.0 + 14.0 * q); }
  vec3 lampsAt(vec3 p, vec3 n) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < uLampN; i++) {
      vec3 d = uLamp[i].xyz - p; float q = dot(d, d) / (uLamp[i].w * uLamp[i].w);
      if (q < 1.0) sum += uLampOf[i] * lampFall(q) * (0.55 + 0.45 * dot(n, normalize(d + vec3(0.0, 0.0, 1e-4))));
    }
    return sum;
  }
`;

export function createLamps() {
  const live = [], shown = [], P = new THREE.Vector3();
  const lamp = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0, reach: 1, age: 0, life: 0, worth: 0 });
  let used = 0;                 // those for this frame only, at the front of `now`
  const now = [];
  // One for this frame alone. gain: how bright; reach: how far it gets.
  function shine(p, color, gain, reach) {
    const q = now[used] || (now[used] = lamp()); used++;
    q.x = p.x; q.y = p.y; q.z = p.z; q.r = color.r * gain; q.g = color.g * gain; q.b = color.b * gain; q.reach = reach;
  }
  // One that flares up at once and dies away over `life` seconds.
  function flare(p, vel, color, gain, reach, life) {
    if (live.length > 40) live.shift();
    const q = lamp();
    q.x = p.x; q.y = p.y; q.z = p.z; if (vel) { q.vx = vel.x; q.vy = vel.y; q.vz = vel.z; }
    q.r = color.r * gain; q.g = color.g * gain; q.b = color.b * gain; q.reach = reach; q.life = life;
    live.push(q);
  }
  // camera: as it will be for this picture. most: how many the tier has.
  function update(dt, camera, most = MOST) {
    shown.length = 0;
    const weigh = (q, k) => {
      P.set(q.x, q.y, q.z).applyMatrix4(camera.matrixWorldInverse);
      if (P.z > q.reach) return;                  // nothing it falls on is in the picture
      q.k = k; q.vx0 = P.x; q.vy0 = P.y; q.vz0 = P.z;
      q.worth = Math.max(q.r, q.g, q.b) * k * q.reach * q.reach / (P.lengthSq() + q.reach * q.reach);
      shown.push(q);
    };
    for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i];
      q.age += dt;
      if (q.age >= q.life) { live.splice(i, 1); continue; }
      const damp = Math.exp(-2 * dt); q.vx *= damp; q.vy *= damp; q.vz *= damp;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const k = 1 - q.age / q.life;
      weigh(q, k * k);
    }
    for (let i = 0; i < used; i++) weigh(now[i], 1);
    used = 0;
    if (shown.length > most) shown.sort((a, b) => b.worth - a.worth);
    const n = LAMPS.uLampN.value = Math.min(shown.length, most, MOST);
    for (let i = 0; i < n; i++) {
      const q = shown[i];
      // The last ones in come up from nothing, or they would blink as they take turns.
      const k = q.k * (shown.length > n ? Math.min(1, 4 * (1 - shown[n].worth / Math.max(q.worth, 1e-6))) : 1);
      LAMPS.uLamp.value[i].set(q.vx0, q.vy0, q.vz0, q.reach); LAMPS.uLampOf.value[i].set(q.r * k, q.g * k, q.b * k);
    }
  }
  return { shine, flare, update, get lit() { return LAMPS.uLampN.value; } };
}
