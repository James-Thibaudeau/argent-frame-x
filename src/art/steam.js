// Steam from the grates in the pavement of stage 3 (city.js, plaza.js). Each
// column of it is one upright sheet that turns to the eye, with the steam worked
// out on it. The grates are all outside what the mech can fly in, and the steam
// stands straight up from them, so from in the street none of it comes between
// the eye and a lancer, a mark or the way; close to the eye it is not there.
// It is lit by what is near it, and goes dark with that when the power does.

import * as THREE from 'three';
import { FINE } from './rooms.js';

const WIDE = 6, HIGH = 12;

// vents: { at: [x, y, z], col, on: [a, b] }, each standing where the place's own
// up is the world's. noise is the place's (plaza.js); lit is GLSL with a
// steamLit(on) in it, which says how much of its light a vent has: 0 to 1.
export function makeSteam(vents, uniforms, noise, lit) {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('iAt', new THREE.InstancedBufferAttribute(new Float32Array(vents.flatMap((q, i) => [...q.at, (i * 0.618) % 1])), 4));
  quad.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(vents.flatMap((q) => q.col)), 3));
  quad.setAttribute('iOn', new THREE.InstancedBufferAttribute(new Float32Array(vents.flatMap((q) => q.on)), 2));
  quad.instanceCount = vents.length;
  const mat = new THREE.ShaderMaterial({
    // It covers a little of what is behind it, so that it shows on what is lit.
    uniforms: { ...uniforms, uFine: FINE }, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `attribute vec4 iAt; attribute vec3 iCol; attribute vec2 iOn; varying vec3 vAt; varying vec3 vCol; varying float vDim;
      ${noise}
      ${lit}
      void main() {
        vec4 foot = modelViewMatrix * vec4(iAt.xyz, 1.0);
        vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), right = normalize(cross(up, -foot.xyz));
        float far = length(foot.xyz), seen = step(far, 330.0);
        vAt = vec3(position.x * ${(WIDE / 2).toFixed(1)}, position.y * ${HIGH.toFixed(1)}, iAt.w);
        vCol = iCol * (0.05 + 0.95 * steamLit(iOn));
        vDim = smoothstep(7.0, 20.0, far) * smoothstep(330.0, 200.0, far);
        foot.xyz += (right * vAt.x + up * vAt.y) * seen;
        gl_Position = projectionMatrix * foot;
      }`,
    fragmentShader: `uniform float uTime, uFine; varying vec3 vAt; varying vec3 vCol; varying float vDim;
      ${noise}
      void main() {
        float y = vAt.y, k = y / ${HIGH.toFixed(1)}, t = uTime * (1.5 + vAt.z) + vAt.z * 57.0;
        // It leaves the grate fast, and slows and spreads as it goes up.
        float rise = t - y * (0.5 + 0.025 * y), sway = pzNoise(vec2(rise * 0.3, vAt.z * 31.0)) - 0.5;
        float x = vAt.x - sway * 2.2 * k, r = 0.8 + 1.5 * sqrt(k), q = x / r;
        if (abs(q) >= 1.0 || vDim <= 0.0) discard;
        vec2 p = vec2(x * 0.95 / (0.7 + 0.6 * k) + vAt.z * 40.0, rise * 1.5);
        p += (vec2(pzNoise(p * 0.8 + 3.0), pzNoise(p * 0.8 + 17.0)) - 0.5) * 1.3;
        float n = pzNoise(p) * 0.6 + pzNoise(p * 2.2 + 5.0) * 0.4;
        if (uFine > 0.5) n = n * 0.8 + 0.2 * pzNoise(p * 4.7 + 9.0);
        float a = smoothstep(0.12, 0.85, n * 1.3 - q * q * 0.75) * (1.0 - q * q) * smoothstep(0.0, 0.05, k) * pow(1.0 - k, 1.5) * vDim;
        gl_FragColor = vec4(vCol * a * (1.15 - 0.55 * k), a * 0.3);
      }`,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  return mesh;
}
