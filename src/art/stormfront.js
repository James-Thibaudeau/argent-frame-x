// stormfront.js — the look of stage 5's storm: cloud that stands out in lobes
// with smaller ones on them, that rolls, and is lit from inside by lightning.
// The front ahead of the train, seen from the path, is made here for desert.js;
// the storm's walls and lid from inside (storm.js) are drawn with the same.
//
// A cloud is one picture of lobes read three or four times over, each time
// finer, at its own angle and speed: no two sizes ever come round together, so
// it shows no tile, and what is small is pushed aside by the big lobe it is on.

import * as THREE from 'three';
import { noise, relief } from './peaks.js';
import { FRAME } from './gbuffer.js';

// Lobes: r a softer noise, g how far they stand out, b and a the way they face.
// They are round heads of many sizes grown into one another, not folds: folds
// look like bark from close by.
const chance = (n) => { const v = Math.sin(n * 78.233 + 11.7) * 43758.5453; return v - Math.floor(v); };
function heads(x, y, n, seed) {
  const cx = Math.floor(x * n), cy = Math.floor(y * n), wrap = (v) => ((v % n) + n) % n;
  let top = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const id = seed + wrap(cx + i) * 3.17 + wrap(cy + j) * 57.31, r = 0.62 + 0.5 * chance(id + 0.5);
    const dx = (x * n - cx - i - 0.1 - 0.8 * chance(id)) / r, dy = (y * n - cy - j - 0.1 - 0.8 * chance(id + 0.25)) / r, d = 1 - dx * dx - dy * dy;
    if (d > 0) top = Math.max(top, Math.sqrt(d) * (0.62 + 0.38 * chance(id + 0.75)));
  }
  return top;
}
let picture = null;
const lobeMap = () => picture ||= relief(256, (x, y) => {
  const u = x + 0.035 * noise(x * 5, y * 5, 307, 5), w = y + 0.035 * noise(x * 5, y * 5, 311, 5);
  return 0.56 * heads(u, w, 4, 11) + 0.28 * heads(u, w, 9, 23) + 0.16 * heads(u, w, 21, 41);
}, (x, y) => {
  let v = 0.5, amp = 0.6;
  for (let k = 0, n = 4; k < 5; k++, n *= 2, amp *= 0.6) v += amp * noise(x * n, y * n, 331 + k, n);
  return Math.min(1, Math.max(0, v));
}, 1.4);

export const STRIKES = 3;
export const stormUniforms = () => ({ uRoll: { value: lobeMap() }, uFine: FRAME.gFine, uStrike: { value: Array.from({ length: STRIKES }, () => new THREE.Vector4()) } });

// lobes(): how the cloud stands at a point, from where each size of lobe is
// looked for (turned by so much): which way it faces, how far it stands out, and
// how far the great lobe it is on does. lightning(): what a strike inside it lets out, most in the
// creases, where the cloud is thin.
export const LOBES_GL = `
  uniform sampler2D uRoll; uniform float uFine; uniform vec4 uStrike[${STRIKES}];
  vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  vec4 lobes(vec2 a, vec2 b, vec2 c, vec2 d, vec4 turn, float close) {
    vec4 A = texture2D(uRoll, a); vec2 push = A.ba - 0.5;
    vec4 B = texture2D(uRoll, b - push * 0.16); push += (B.ba - 0.5) * 0.7;
    vec4 C = texture2D(uRoll, c - push * 0.2);
    vec2 tilt = turned(A.ba - 0.5, -turn.x) * 1.1 + turned(B.ba - 0.5, -turn.y) * 1.3 + turned(C.ba - 0.5, -turn.z) * 0.9;
    float high = A.g * 0.46 + B.g * 0.34 + C.g * 0.2;
    if (close > 0.01 && uFine > -0.8) { vec4 D = texture2D(uRoll, d - push * 0.24); tilt += turned(D.ba - 0.5, -turn.w) * 0.9 * close; high += (D.g - 0.5) * 0.14 * close; }
    return vec4(tilt, high, A.g * 0.6 + B.g * 0.4);
  }
  vec3 lightning(float bright, float away, float high) {
    float near = 1.0 / (1.0 + away * away * 7.0);
    return vec3(0.66, 0.66, 1.0) * bright * near * near * mix(1.9, 0.22, smoothstep(0.34, 0.68, high));
  }`;

// Where lightning is and how bright, by the clock alone: each of the three
// strikes in its own time, some let go by, each two or three flickers.
const EVERY = [2.7, 4.1, 5.9];
export function strikes(clock, out, place) {
  let all = 0;
  for (let i = 0; i < STRIKES; i++) {
    const run = clock / EVERY[i] + i * 0.37, n = Math.floor(run), t = (run - n) * EVERY[i], seed = n * 3 + i;
    const again = 0.09 + 0.12 * chance(seed + 0.3), last = again + 0.12 + 0.2 * chance(seed + 0.6);
    const flick = (from, fall) => (t < from ? 0 : Math.exp(-(t - from) * fall));
    const bright = chance(seed + 0.1) < 0.22 ? 0 : flick(0, 13) + 0.6 * flick(again, 16) + 0.9 * flick(last, 6);
    place(out[i], chance(seed + 0.2), chance(seed + 0.4), chance(seed + 0.7));
    out[i].w = bright < 0.01 ? 0 : bright;
    all += out[i].w;
  }
  return all;
}

// The front: a curtain straight across the line where the storm begins, far
// wider than anything can see past, and taller than the sky over it from close
// in. From far off it is drawn nearer than it is and as much smaller (NEAR), so
// that the camera always sees all of it that is in view; what would still be
// past its sight fades away first (GONE).
const WIDE = 60000, TALL = 1300, NEAR = 3000, GONE = [4600, 5800], f = (v) => v.toFixed(1);
// at: where it stands. ahead, across: the line's way there, and across it.
export function buildFront({ at, ahead, across, sun }) {
  const U = { ...stormUniforms(), uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uHaze: { value: 0 }, uFade: { value: 1 }, uFar: { value: 1 }, uLight: { value: new THREE.Vector3(0, 1, 0) } };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2 * WIDE, TALL, 600, 1).translate(0, TALL / 2 - 10, 0), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,     // the mech is never in it while it is drawn
    vertexShader: 'varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uHaze, uFade, uFar; uniform vec3 uFog, uLight; varying vec3 vP, vW; ${LOBES_GL}
      void main() {
        vec2 p = vP.xy; float h = (vP.y + 10.0) / ${f(TALL)};
        // It rolls: what is small climbs over what is great.
        vec4 c = lobes(turned(p - vec2(5.0, 13.0) * uTime, 0.31) / 4700.0, turned(p - vec2(-7.0, 24.0) * uTime, 1.27) / 1730.0,
          turned(p - vec2(6.0, 33.0) * uTime, 2.23) / 610.0, turned(p - vec2(-4.0, 40.0) * uTime, 0.77) / 173.0, vec4(0.31, 1.27, 2.23, 0.77), smoothstep(3600.0, 1200.0, uFar));
        // Far off it is one broad bank, soft at its edge: heads that sharp and small would be a line of trees.
        float off = smoothstep(2200.0, 6500.0, uFar), bulk = mix(c.z, c.w, off * 0.75);
        // Its top stands in towers and heaves with its lobes, and a thin veil of it hangs over that.
        float tower = texture2D(uRoll, vec2((p.x - 9.0 * uTime) / 7900.0, 0.21), 4.0).r + 0.4 * texture2D(uRoll, vec2((p.x + 6.0 * uTime) / 3100.0, 0.67), 4.0).r - 0.7;
        float swell = texture2D(uRoll, vec2((p.x - 9.0 * uTime) / 21000.0, 0.43), 5.0).r - 0.5;
        float over = h - 0.56 - mix(0.55 * tower + 0.3 * (c.w - 0.5) + 0.12 * (c.z - 0.5), 0.9 * swell + 0.2 * tower + 0.05 * (c.w - 0.5), off), soft = 0.008 + 0.012 * smoothstep(3000.0, 0.0, uFar) + 0.075 * off;
        float there = max(1.0 - smoothstep(-soft, soft, over), 0.22 * (1.0 - smoothstep(0.0, 0.16, over))) * (1.0 - smoothstep(0.88, 0.98, h));
        // Close to, its foot thins out into the ground, with no line where the two meet.
        there *= mix(smoothstep(-6.0, 70.0, vP.y - 30.0 * (c.z - 0.5)), 1.0, smoothstep(350.0, 1100.0, uFar));
        if (there < 0.004) discard;
        vec3 n = normalize(vec3(c.xy * mix(2.6, 0.9, off), 0.75));
        // The sun is high and behind it: it is lit from over its top, and what faces down or lies in a crease is dark.
        float lit = clamp(dot(n, uLight) * 0.75 + 0.2, 0.0, 1.0), deep = smoothstep(0.26, 0.6, bulk) * (0.45 + 0.55 * smoothstep(0.2, 0.62, c.w)), edge = smoothstep(-0.16, 0.0, over);
        vec3 col = mix(vec3(0.04, 0.02, 0.013), vec3(0.42, 0.23, 0.118), lit * (0.12 + 0.88 * deep));
        col *= 0.72 + 0.5 * smoothstep(0.0, 0.7, h);
        col += vec3(0.42, 0.26, 0.14) * edge * edge * lit;
        // At its foot the sand it drives before it, in the sun yet.
        col = mix(col, vec3(0.46, 0.27, 0.14) * (0.55 + 0.7 * c.z), smoothstep(0.085, 0.0, h - 0.13 * (c.z - 0.45)) * 0.8);
        col = mix(col, uFog * mix(vec3(1.0), vec3(0.95, 0.78, 0.62), off), uHaze);
        for (int i = 0; i < ${STRIKES}; i++) if (uStrike[i].w > 0.0) {
          vec2 to = p - uStrike[i].xy; float away = length(to) / uStrike[i].z;
          col += lightning(uStrike[i].w, away, c.z) * (1.0 - 0.45 * uHaze);
          // And of some, the bolt itself, where the cloud lets it be seen.
          float jag = (texture2D(uRoll, vec2(to.y / (uStrike[i].z * 1.6) + uStrike[i].x, 0.37)).r - 0.5) * 0.7 + (texture2D(uRoll, vec2(to.y / (uStrike[i].z * 0.36), uStrike[i].x * 0.01)).r - 0.5) * 0.16;
          float line = abs(to.x - jag * uStrike[i].z) / (uFar * 0.0011 + 1.2);
          col += vec3(1.5, 1.5, 2.2) * uStrike[i].w * exp(-line * line) * smoothstep(0.62, 0.4, c.z) * smoothstep(0.75, 0.3, abs(to.y) / uStrike[i].z);
        }
        float seen = 1.0 - smoothstep(${f(GONE[0])}, ${f(GONE[1])}, distance(vW, cameraPosition));
        gl_FragColor = vec4(col, there * uFade * seen);
      }`,
  }));
  wall.material.userData.behind = true;      // nothing is ever past it: smoke is in front (gbuffer.js)
  wall.matrixAutoUpdate = false; wall.frustumCulled = false; wall.renderOrder = -4;
  const to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), back = ahead.clone().negate(), size = new THREE.Vector3();
  // left: how far short of the storm the mech is. fog: the haze's colour.
  function frame(clock, left, camera, fog) {
    wall.visible = left > 20;
    if (!wall.visible) return;
    const far = at.distanceTo(camera.position), k = far > NEAR ? NEAR / far : 1, line = to.copy(camera.position).sub(at).dot(across);
    to.copy(at).sub(camera.position).multiplyScalar(k).add(camera.position);
    wall.matrix.makeBasis(across, up, back).scale(size.set(k, k, k)).setPosition(to);
    U.uTime.value = clock % 3600; U.uFar.value = far; U.uFog.value.copy(fog);
    U.uHaze.value = 0.08 + 0.5 * Math.min(1, left / 9000); U.uFade.value = Math.min(1, (left - 20) / 220);
    U.uLight.value.set(sun.dot(across), sun.y, Math.max(0.12, sun.dot(back))).normalize();
    const wide = Math.max(500, Math.min(5200, far * 0.75));
    strikes(clock, U.uStrike.value, (v, a, b, c) => v.set(line + (a - 0.5) * 2 * wide, 240 + 420 * b, 420 + 380 * c, 0));
  }
  return { wall, frame };
}

// The sand in the air of it, close to: grains that go back along the line in a
// round of `reach` about (0, 0, 0), each drawn out along the way it
// goes, or they are snow. place: where one is, from the place's own chance.
export function buildGrains({ count, reach, fade, rnd, place }) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set(place(), i * 3); seed[i] = rnd(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  // How far the sand has gone by, how fast it goes, the time, how much there is.
  const U = { uSlid: { value: 0 }, uSwift: { value: 0 }, uTime: { value: 0 }, uK: { value: 1 }, gSize: FRAME.gSize };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `uniform float uSlid, uSwift, uTime, uK; uniform vec4 gSize; attribute float seed; varying float vA; varying vec4 vWay;
      void main() {
        vec3 p = position;
        p.z = mod(p.z + uSlid * (1.1 + 0.8 * seed) + ${f(reach)}, ${f(2 * reach)}) - ${f(reach)};
        p.x += 5.0 * sin(uTime * (0.5 + seed) + seed * 40.0);
        p.y += 2.5 * sin(uTime * (0.7 + seed * 0.6) + seed * 17.0);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        // Where it was as the shutter opened, and so its way over the picture, in dots.
        vec3 was = v.xyz - (modelViewMatrix * vec4(1.4 * cos(uTime + seed * 40.0), 0.5, uSwift * (1.1 + 0.8 * seed), 0.0)).xyz * 0.011;
        was.z = min(was.z, -0.5);
        gl_Position = projectionMatrix * v; vec4 b = projectionMatrix * vec4(was, 1.0);
        vec2 way = (gl_Position.xy / max(gl_Position.w, 0.1) - b.xy / b.w) * 0.5 / gSize.xy;
        float gone = length(way), wide = 0.055 * (0.5 + seed) * projectionMatrix[1][1] * 0.5 / (gSize.y * max(-v.z, 0.1)), dots = 1.0 / (gSize.y * 1080.0);
        float thick = clamp(wide, 0.7, 2.4 * dots), len = min(gone, 46.0 * dots), size = len + 2.0 * thick + 1.0;
        vA = uK * (1.0 - smoothstep(${f(fade)}, ${f(reach)}, length(p.xz))) * min(1.0, wide / thick + 0.35) * sqrt(3.0 * thick / (len + 3.0 * thick)) * smoothstep(1.5, 6.0, -v.z);
        vWay = vec4(way / max(gone, 0.001), 0.5 * len / size, thick / size);
        gl_PointSize = size;
      }`,
    fragmentShader: `varying float vA; varying vec4 vWay;
      void main() {
        vec2 c = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
        float d = length(vec2(max(abs(dot(c, vWay.xy)) - vWay.z, 0.0), dot(c, vec2(-vWay.y, vWay.x)))) / vWay.w;
        if (d > 1.0) discard;
        gl_FragColor = vec4(0.52, 0.32, 0.2, 0.62 * vA * (1.0 - d * d));
      }`,
  }));
  points.frustumCulled = false; points.renderOrder = 4;
  return { points, uniforms: U };
}
