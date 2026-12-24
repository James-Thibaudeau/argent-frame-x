// blown.js — stage 5's sand and dust on the wind, for desert.js: what streams
// off the dunes' crests, what streams back over the train's cars and off their
// edges, the dust along the train's foot, and the plume that hangs over the
// line behind its last car, seen over the mesa from the flats.
//
// Sand is thin: it is sheets of it, drawn in streaks that run the way the wind
// does, and the more of it the faster the mech goes. Dust is thick: it is puffs,
// each a ball with billows on it, lit from the sun's side. All of it is matter,
// not light: it covers what is behind it, so that it shows by day, and is drawn
// before any shot, mark or ribbon, so that those are never lost in it.
//
// Nearly everything is placed on the GPU, from where the mech is: the only
// puffs placed here are the plume's, and only while there is one.

import * as THREE from 'three';
import { noise, relief } from './peaks.js';
import { FRAME } from './gbuffer.js';

// Billows: r a finer noise, g how far they stand out, b and a the way they slope.
// The streaks are the same picture drawn long.
let picture = null;
export const billowMap = () => picture ||= relief(256, (x, y) => {
  let v = 0, amp = 0.62;
  for (let k = 0, n = 4; k < 5; k++, n *= 2, amp *= 0.5) v += amp * (1 - Math.min(1, Math.abs(noise(x * n, y * n, 211 + k, n)) * 2.1));
  return Math.min(1, v * 0.86);
}, (x, y) => {
  let v = 0.5, amp = 0.6;
  for (let k = 0, n = 5; k < 5; k++, n *= 2, amp *= 0.62) v += amp * noise(x * n, y * n, 241 + k, n);
  return Math.min(1, Math.max(0, v));
}, 1.5);

const ROWS = 9, REACH = 1500, BACK = 350, STEP = 30;      // the crests looked at, and how far along them, a strip every STEP
const WAKE = 150, WAKE_GAP = 15;                         // the puffs along the train, and how far apart
const PLUME = 72, HANG = 1050;                           // the plume's, and how far behind the last car they hang
const f = (v) => v.toFixed(3);

// What every one of them is lit by, and the haze over it.
const LIGHT_GL = `
  uniform vec3 uKey, uSky, uFog, uSun; uniform vec2 uHazy; uniform sampler2D uBillow; uniform float uTime, uBlow, uFine;
  vec3 hazed(vec3 c, float d) { return mix(c, uFog, smoothstep(uHazy.x, uHazy.y, d)); }`;

// dunes: how high the sand stands (desert.js's DUNES_GL). slid: how far the
// ground has gone by, and line: where the track runs, x across (both uniforms of
// desert.js's). spot(s, out): the foot of the train at s, in the world.
export function buildBlown({ dunes, slid, line, cars, spot }) {
  const group = new THREE.Group();
  const shared = {
    uKey: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
    uHazy: { value: new THREE.Vector2(500, 4000) }, uBillow: { value: billowMap() }, uTime: { value: 0 }, uBlow: { value: 1 }, uFine: FRAME.gFine,
    uSlid: slid, uLine: line, uAt: { value: new THREE.Vector3() }, uGone: { value: 0 }, uShift: { value: 0 }, uGain: { value: 1 },
  };
  const add = (geo, order, more) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...more, uniforms: { ...shared, ...more.uniforms } }));
    m.material.userData.behind = true;       // it lies along the cars and the sand: a kill's smoke stands over it (gbuffer.js)
    m.frustumCulled = false; m.renderOrder = order; group.add(m);
    return m;
  };

  // --- Off the crests: along each of the great ridges near the mech, two sheets
  // from its crest out over the steep side, one long and low, one that is thrown
  // up. A gust comes and goes along the crest. Where a crest runs is worked out
  // from the ridges' own rule, a few steps nearer each time.
  const strips = Math.round((REACH + BACK) / STEP) + 1, at = [], idx = [];
  for (let r = 0; r < ROWS; r++) for (let l = 0; l < 2; l++) {
    const from = at.length / 4;
    for (let i = 0; i < strips; i++) for (const u of [0, 0.3, 1]) at.push(i * STEP - REACH, r - 5, u, l);
    for (let i = 0; i + 1 < strips; i++) for (let k = 0; k < 2; k++) { const a = from + i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
  const crestGeo = new THREE.BufferGeometry();
  crestGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(at.length / 4 * 3).fill(0), 3));
  crestGeo.setAttribute('at', new THREE.Float32BufferAttribute(at, 4));
  crestGeo.setIndex(idx);
  add(crestGeo, -3, {
    vertexShader: `${dunes} ${LIGHT_GL}
      attribute vec4 at; uniform vec3 uAt; varying vec3 vOut; varying float vD, vGust; varying vec3 vWay;
      const vec2 DIR = vec2(0.832, 0.555), SIDE = vec2(-0.555, 0.832);
      void main() {
        vec2 here = vec2(uAt.x, uAt.z - uSlid);
        float ridge = floor(dot(here, DIR) / 300.0) + at.y, q = floor(dot(here, SIDE) / ${f(STEP)}) * ${f(STEP)} + at.x;
        float d = (ridge + 0.04) * 300.0, was = d; vec2 p;
        for (int i = 0; i < 6; i++) { was = d; p = DIR * d + SIDE * q; d = mix(d, 300.0 * (ridge + 0.74 - 1.4 * dNoise(p / 810.0)), 0.8); }
        p = DIR * d + SIDE * q;
        float longer = 1.0 - at.w, reach = mix(24.0, 74.0, longer) * (0.7 + 0.5 * uBlow), u = at.z;
        float high = dunesAt(p);
        vec2 o = p + DIR * (u * reach - 7.0);
        vec3 w = vec3(o.x, high - 2.2 + (longer > 0.5 ? 9.0 * u : 17.0 * sqrt(u)), o.y + uSlid);
        vWay = w - cameraPosition; vD = length(vWay);
        // The gust, and none where the crest is low, far off, or was not found.
        float gust = dNoise(vec2(q / 130.0 - uTime * 0.11, ridge * 7.3 + uTime * 0.05));
        vGust = smoothstep(0.5 - 0.32 * uBlow, 0.92 - 0.24 * uBlow, gust) * smoothstep(9.0, 30.0, high) * (1.0 - smoothstep(850.0, 1350.0, vD)) * smoothstep(25.0, 80.0, vD)
          * (1.0 - smoothstep(6.0, 20.0, abs(d - was)));
        if (uFine < -0.8) vGust *= longer;
        vOut = vec3(q, u * reach, u);
        gl_Position = vGust < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `${LIGHT_GL}
      varying vec3 vOut, vWay; varying float vD, vGust;
      void main() {
        float run = uTime * 17.0;
        float a = texture2D(uBillow, vec2(vOut.x / 58.0, (vOut.y - run) / 210.0)).r, b = texture2D(uBillow, vec2(vOut.x / 17.0 + vOut.y * 0.006, (vOut.y - run * 1.3) / 74.0)).r;
        float thin = 1.0 - vOut.z, body = smoothstep(0.3, 0.78, a * 0.55 + b * 0.45 + 0.24 * thin);
        float al = vGust * body * smoothstep(0.0, 0.1, vOut.z) * thin * sqrt(thin);
        // Lit through, towards the sun.
        float past = pow(max(dot(normalize(vWay), uSun), 0.0), 5.0);
        gl_FragColor = vec4(hazed(vec3(0.94, 0.60, 0.33) * (uKey * (0.7 + 0.8 * past) + uSky), vD), min(al * 0.95, 0.9));
      }`,
  });

  // --- Over the cars: a sheet lying just over each one's top, over its edges and
  // down them, and off its back end over the gap. It is one piece, folded: across
  // it the way over the edge is as long as it looks, so the streaks do not stretch.
  const kept = cars.filter((c) => c.name !== 'battle');
  let sheet = null;
  if (kept.length) {
    const ACROSS = [[-1, 7, -9], [-1, 3.2, -3.4], [-1, 0.5, 0.2], [-0.45, 0, 1.1], [0.45, 0, 1.1], [1, 0.5, 0.2], [1, 3.2, -3.4], [1, 7, -9]], ALONG = [0, 0.25, 0.6, 1, 1.02, 1.05];
    const pos = [], fold = [], tri = [];
    ALONG.forEach((v, j) => ACROSS.forEach(([x, out, up], i) => { pos.push(x, out, up); fold.push(v, j < 4 ? 0 : j - 3); if (j && i) { const n = ACROSS.length, a = (j - 1) * n + i - 1; tri.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fold', new THREE.Float32BufferAttribute(fold, 2)); g.setIndex(tri);
    const which = new Float32Array(kept.length * 4), W = new THREE.Vector3();
    kept.forEach((c, i) => { spot((c.s0 + c.s1) / 2, W); which.set([W.z, (c.s1 - c.s0) / 2, c.h, W.y], i * 4); });
    g.setAttribute('car', new THREE.InstancedBufferAttribute(which, 4)); g.instanceCount = kept.length;
    sheet = add(g, -1, {
      vertexShader: `${LIGHT_GL}
        attribute vec2 fold; attribute vec4 car; uniform float uLine, uShift; varying vec4 vOn; varying vec3 vWay; varying float vD, vK, vSeed, vFrom;
        void main() {
          float off = position.x * 9.0 + sign(position.x) * position.y, over = fold.y, back = car.y * (2.0 * fold.x - 1.0);
          if (over > 0.0) back = car.y + (over < 1.5 ? 5.0 : 14.0);
          vec3 w = vec3(uLine + off * (1.0 - 0.06 * over), car.w + car.z + (position.z < 0.0 ? position.z * car.z / 11.0 : position.z) - (over > 1.5 ? 0.6 * car.z : over > 0.5 ? 1.2 : 0.0), car.x + uShift + back);
          vWay = w - cameraPosition; vD = length(vWay);
          vK = (1.0 - smoothstep(260.0, 460.0, vD)) * smoothstep(9.0, 42.0, vD);
          vFrom = back + car.y;
          // across the fold, along it, how far over an edge, and how far off the back
          vOn = vec4(position.x * 9.0 + sign(position.x) * length(position.yz) * step(0.4, position.y), back, clamp(position.y / 7.0, 0.0, 1.0), clamp(over / 2.0, 0.0, 1.0));
          vSeed = fract(car.x * 0.137);
          float near = abs(car.x + uShift - cameraPosition.z);
          gl_Position = near > 520.0 + car.y ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `${LIGHT_GL}
        varying vec4 vOn; varying vec3 vWay; varying float vD, vK, vSeed, vFrom; uniform float uGone, uGain;
        void main() {
          float x = vOn.x, z = vOn.y - uGone;
          float a = texture2D(uBillow, vec2(x / 21.0 + vSeed, z / 150.0)).r, b = texture2D(uBillow, vec2(x / 7.0 - vSeed, (vOn.y - uGone * 1.35) / 61.0)).r;
          float s = a * 0.5 + b * 0.5, edge = smoothstep(0.0, 0.1, vOn.z), gone = (1.0 - vOn.z) * (1.0 - vOn.w);
          // Snakes of it on the top; thick where it goes over, and thinning as it falls.
          float al = mix(0.72 * smoothstep(0.6, 0.86, s + 0.13 * uBlow), 0.95 * smoothstep(0.42, 0.8, s + 0.11 * uBlow) * gone * gone, max(edge, smoothstep(0.0, 0.3, vOn.w)));
          // It leaves the edge at the car's front corner, and is further out the further back.
          al *= smoothstep(0.0, 3.0 + 30.0 * vOn.z, vFrom);
          // Seen along itself it would be a line.
          al *= smoothstep(0.03, 0.32, abs(dot(normalize(cross(dFdx(vWay), dFdy(vWay))), normalize(vWay))));
          float past = pow(max(dot(normalize(vWay), uSun), 0.0), 5.0);
          gl_FragColor = vec4(hazed(vec3(0.94, 0.60, 0.33) * (uKey * (0.7 + 0.7 * past) + uSky), vD), al * vK * uGain * min(1.0, 0.35 + 0.55 * uBlow));
        }`,
    });
  }

  // --- Dust, in puffs: a square turned to the eye, with a ball drawn on it.
  const puffs = (n, order, names, place, more = {}) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n;
    for (const [name, data, size] of names) g.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
    return add(g, order, {
      ...more,
      vertexShader: `${LIGHT_GL}
        uniform vec3 uAt; uniform float uLine, uGone, uShift, uGain; varying vec2 vC; varying vec4 vPuff; varying vec3 vSunV; varying float vD;
        float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
        ${place}
        void main() {
          vec3 w; float size, k, seed; place(w, size, k, seed);
          vec4 v = viewMatrix * vec4(w, 1.0);
          vD = length(v.xyz); vC = position.xy; vPuff = vec4(k, hash(seed), hash(seed + 3.7), size);
          vSunV = (viewMatrix * vec4(uSun, 0.0)).xyz;
          v.xy += position.xy * size;
          gl_Position = k < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * v;
        }`,
      fragmentShader: `${LIGHT_GL}
        varying vec2 vC; varying vec4 vPuff; varying vec3 vSunV; varying float vD;
        void main() {
          float r = length(vC); if (r > 1.0) discard;
          vec2 c = vec2(vPuff.y < 0.5 ? vC.x : -vC.x, vC.y), slow = vec2(uTime * 0.012, -uTime * 0.018);
          vec4 a = texture2D(uBillow, c * 0.21 + vPuff.yz + slow);
          vec4 b = texture2D(uBillow, c * 0.52 + vPuff.zy * 3.0 + slow * 2.0 + (a.ba - 0.5) * 0.12);
          float h = a.g * 0.6 + b.g * 0.4;
          // Ragged: its edge comes in between the billows.
          float body = smoothstep(0.02, 0.55, (1.0 - r) * 1.5 + (h - 0.72) * 1.3);
          vec2 tilt = ((a.ba - 0.5) * 1.5 + (b.ba - 0.5) * 1.1) * vec2(vPuff.y < 0.5 ? 1.0 : -1.0, 1.0);
          vec3 n = normalize(vec3(vC * 1.1 + tilt, 0.45 + sqrt(max(0.0, 1.0 - r * r))));
          float lit = max(0.0, dot(n, vSunV) * 0.55 + 0.45), into = max(0.0, -vSunV.z);
          vec3 col = vec3(0.92, 0.68, 0.46) * (uKey * lit * (0.55 + 0.75 * h) + uKey * 0.8 * into * into * (1.0 - 0.75 * body) + uSky * (0.75 + 0.25 * n.y));
          gl_FragColor = vec4(hazed(col, vD), body * vPuff.x);
        }`,
    });
  };

  // Along the train's foot, both sides: raised by the wheels and left behind.
  const ends = { value: new THREE.Vector2() }, floor = { value: 0 };
  const wake = kept.length && puffs(WAKE, -2, [['no', Float32Array.from({ length: WAKE }, (v, i) => i), 1]], `
    attribute float no; uniform vec2 uEnds; uniform float uFloor;
    void place(out vec3 w, out float size, out float k, out float seed) {
      const float SPAN = ${f(WAKE / 2 * WAKE_GAP)};
      float side = mod(no, 2.0) * 2.0 - 1.0, from = uAt.z - SPAN + 90.0, z = no * ${f(WAKE_GAP / 2)} + uGone * 0.42 + 4.0 * hash(no);
      float round = floor((z - from) / SPAN); z -= round * SPAN; seed = no + 151.0 * mod(round, 64.0);
      float h = hash(seed + 9.0), g = hash(seed + 5.0);
      size = 5.0 + 9.0 * h * h + 2.0 * uBlow;
      w = vec3(uLine + side * (11.0 + 5.0 * g + size * 0.3), uFloor + size * (0.35 + 0.25 * g), z);
      float d = distance(w, cameraPosition);
      k = (0.16 + 0.42 * g) * smoothstep(30.0, 150.0, d) * (1.0 - smoothstep(620.0, 980.0, d)) * smoothstep(0.0, 60.0, z - from) * smoothstep(0.0, 60.0, from + SPAN - z)
        * smoothstep(-20.0, 30.0, z - uEnds.x) * (1.0 - smoothstep(0.0, 160.0, z - uEnds.y)) * uGain;
      if (uFine < -0.8 && mod(no, 4.0) > 1.5) k = 0.0;
    }`, { uniforms: { uEnds: ends, uFloor: floor } });

  // Over the line behind the last car: thick and low at the car, and taller,
  // wider and thinner the longer it has hung there, leaning off down the wind.
  // They are kept in order, the furthest first.
  const hung = new Float32Array(PLUME * 4), age = new Float32Array(PLUME * 2), AT = new THREE.Vector3();
  const plume = kept.length && puffs(PLUME, -2, [['hung', hung, 4], ['old', age, 2]], `
    attribute vec4 hung; attribute vec2 old;
    void place(out vec3 w, out float size, out float k, out float seed) { w = hung.xyz; size = hung.w; k = old.x * uGain; seed = old.y; }`);
  const chance = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

  // Once a picture. go: how fast the ground goes by, as a share of the train's
  // speed. speed: the mech's, as a share of what it flies at.
  function frame({ clock, dt, at, speed, go, storm, tail, head, shift, plumed, light, fog, sun }) {
    shared.uTime.value = clock % 3600;
    shared.uBlow.value += (Math.min(1.7, speed) - shared.uBlow.value) * Math.min(1, dt * 2.5);
    shared.uGone.value += dt * 60 * go * (0.55 + 0.45 * shared.uBlow.value);
    shared.uAt.value.copy(at); shared.uShift.value = shift; shared.uGain.value = 1 - storm;
    shared.uKey.value.copy(light.key).multiplyScalar(light.keyed); shared.uSky.value.copy(light.sky).multiplyScalar(light.skied);
    shared.uFog.value.copy(fog.color); shared.uHazy.value.set(fog.near, fog.far); shared.uSun.value.copy(sun);
    if (!kept.length) return;
    spot(tail - shift, AT); ends.value.y = AT.z; floor.value = AT.y; spot(head - shift, AT); ends.value.x = AT.z;
    sheet.visible = wake.visible = go > 0.02 && storm < 0.99;
    plume.visible = plumed > 0.01;
    if (!plume.visible) return;
    const run = clock * PLUME / 22, whole = Math.floor(run), part = run - whole;
    for (let i = 0; i < PLUME; i++) {
      const k = (i + part) / PLUME, seed = (((whole - i) % 997) + 997) % 997, a = chance(seed), b = chance(seed + 41), c = chance(seed + 83), s = tail - shift - k * HANG + 30;
      spot(s, AT);
      const size = 16 + 62 * Math.sqrt(k) + 26 * a * k, up = 8 + (30 + 150 * b) * Math.pow(k, 0.62);
      hung[i * 4] = AT.x + (c - 0.5) * (18 + 90 * k) + 95 * k * k; hung[i * 4 + 1] = AT.y + up; hung[i * 4 + 2] = AT.z; hung[i * 4 + 3] = size;
      const near = AT.distanceTo(at), clear = Math.min(1, Math.max(0, (near - 220) / 300));
      age[i * 2] = plumed * clear * Math.min(1, k * 14) * Math.pow(1 - k, 0.8) * (0.55 + 0.35 * a); age[i * 2 + 1] = seed;
    }
    plume.geometry.attributes.hung.needsUpdate = plume.geometry.attributes.old.needsUpdate = true;
  }
  return { group, frame };
}
