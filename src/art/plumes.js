// Columns of smoke standing over a place far off: the beachhead's, in stage 2.
//
// Each is a string of round puffs that rise one after another, swell, lean with
// the wind and thin away at the top. A puff is a flat card turned to the camera,
// but it is lit as if it were round and lumpy: bright on the side the sun is on,
// dark beneath, and red low down where the fire is.
import * as THREE from 'three';
import { dice } from './leaves.js';

const PUFFS = 28, SIZE = 128;

// Lumps that repeat, and which way each faces (r, and gb round a half).
function lumps() {
  const roll = dice(4417), h = new Float32Array(SIZE * SIZE), ease = (t) => t * t * (3 - 2 * t);
  let part = 0.5;
  for (let n = 4; n <= 32; n *= 2, part *= 0.5) {
    const g = Array.from({ length: n * n }, roll);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE * n, v = y / SIZE * n, i = u | 0, j = v | 0, a = ease(u - i), b = ease(v - j);
      const at = (p, q) => g[(q % n) * n + (p % n)];
      const k = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
      // Folded about its middle, so that it is round lumps with creases between.
      h[y * SIZE + x] += part * (1 - Math.abs(2 * k - 1));
    }
  }
  const px = new Uint8Array(SIZE * SIZE * 4), at = (x, y) => h[(y & (SIZE - 1)) * SIZE + (x & (SIZE - 1))];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4;
    px.set([255 * at(x, y), 128 + 700 * (at(x - 1, y) - at(x + 1, y)), 128 + 700 * (at(x, y - 1) - at(x, y + 1)), 255].map((c) => Math.max(0, Math.min(255, c))), i);
  }
  const t = new THREE.DataTexture(px, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// columns: { foot: [x, y, z], tall, wide, lean: [x, z] }, the farthest first.
export function createSmoke(scene, columns) {
  const uniforms = {
    uTime: { value: 0 }, uFar: { value: 3000 }, uLumps: { value: lumps() },
    uCol: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
  };
  const g = new THREE.InstancedBufferGeometry(), foot = [], shape = [], own = [], roll = dice(88);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const c of columns) for (let i = 0; i < PUFFS; i++) {
    foot.push(...c.foot, (i + 0.6 * roll()) / PUFFS); shape.push(c.tall, c.wide, ...c.lean); own.push(roll(), roll(), roll());
  }
  g.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(foot), 4));
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(shape), 4));
  g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 3));
  g.instanceCount = foot.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float uTime, uFar; uniform vec3 uSun;
      attribute vec4 foot, shape; attribute vec3 own;
      varying vec2 vAt, vOn; varying vec3 vSun; varying float vAge, vThin, vHaze, vTurn;
      void main() {
        float tall = shape.x, wide = shape.y, age = fract(foot.w + uTime * 8.0 / tall), up = pow(age, 1.35);
        vec3 c = foot.xyz + vec3(shape.z * up * up, tall * up, shape.w * up * up);
        // It wanders as it goes up, all of it that is at one height together.
        c.xz += wide * (0.05 + 0.24 * up) * vec2(sin(up * 6.0 - uTime * 0.05 + foot.x), cos(up * 4.6 - uTime * 0.04 + foot.z));
        c.xz += wide * (own.xy - 0.5) * (0.1 + 0.5 * up);
        float r = wide * (0.17 + 0.62 * up) * (0.75 + 0.5 * own.z);
        vec4 v = viewMatrix * vec4(c, 1.0);
        v.xy += position.xy * r;
        vAt = position.xy; vAge = age; vTurn = (own.x - 0.5) * 2.0 + (own.y - 0.5) * uTime * 0.05;
        float s = sin(vTurn), k = cos(vTurn);
        vOn = mat2(k, s, -s, k) * position.xy * (0.34 + 0.2 * own.z) + own.xy * 7.0;
        vThin = smoothstep(0.0, 0.05, age) * (1.0 - smoothstep(0.35, 1.0, age));
        vHaze = smoothstep(0.0, uFar * 2.4, length(v.xyz));
        vSun = mat3(viewMatrix) * uSun;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform sampler2D uLumps; uniform vec3 uCol, uLit, uHaze;
      varying vec2 vAt, vOn; varying vec3 vSun; varying float vAge, vThin, vHaze, vTurn;
      void main() {
        float r2 = dot(vAt, vAt);
        if (r2 > 1.0) discard;
        vec4 big = texture2D(uLumps, vOn), fine = texture2D(uLumps, vOn * 2.7 + 0.37);
        float lump = big.r * 0.65 + fine.r * 0.35;
        // Eaten into from the edge, more the older it is.
        float a = smoothstep(0.0, 0.42, (1.0 - r2) * 1.15 - (0.55 + 0.4 * vAge) * (1.15 - lump));
        if (a < 0.004) discard;
        vec2 dent = (big.gb - 0.5) * 1.5 + (fine.gb - 0.5) * 0.9;
        float s = sin(vTurn), k = cos(vTurn);
        vec3 n = normalize(vec3(vAt * 0.95 + mat2(k, -s, s, k) * dent, sqrt(1.0 - r2) + 0.35));
        float sun = smoothstep(0.0, 1.0, dot(n, vSun)), over = 0.5 + 0.5 * n.y;
        vec3 col = uCol * (0.42 + 0.75 * over) * (0.6 + 0.55 * lump) * (0.75 + 0.5 * vAge) + uLit * sun * (0.55 + 0.6 * lump);
        col += vec3(0.45, 0.11, 0.02) * smoothstep(0.1, 0.0, vAge) * (1.0 - over) * lump;
        gl_FragColor = vec4(mix(col, uHaze, 0.03 + 0.5 * vHaze), a * vThin * (0.88 - 0.25 * vHaze));
      }`,
    transparent: true, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.material.userData.behind = true;       // far off beside the way: a kill's smoke is in front of it (gbuffer.js)
  scene.add(mesh);
  return uniforms;
}
