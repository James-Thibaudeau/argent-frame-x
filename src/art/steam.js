// Steam from the grates in the pavement of stage 3 (city.js, plaza.js). Each
// column of it is one upright sheet that turns to the eye, with the steam worked
// out on it. The grates are all outside what the mech can fly in, and the steam
// stands straight up from them, so from in the street none of it comes between
// the eye and a lancer, a mark or the way; close to the eye it is not there.
// It is lit by what is near it, and goes dark with that when the power does.

import * as THREE from 'three';
import { FINE } from './rooms.js';

const WIDE = 5, HIGH = 11;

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
        // It leaves the grate fast and narrow, and slows and spreads as it goes up.
        float rise = t - y * (0.62 + 0.03 * y);
        float x = vAt.x - (pzNoise(vec2(rise * 0.55, vAt.z * 31.0)) - 0.5) * (0.25 + 1.9 * k), r = 0.42 + 1.55 * sqrt(k) * (0.55 + 0.45 * k);
        float body = 1.0 - smoothstep(0.25, 1.0, abs(x) / r);
        if (body <= 0.0 || vDim <= 0.0) discard;
        vec2 p = vec2(x * 1.5 / (0.45 + k), rise * 0.8);
        float n = pzNoise(p + vAt.z * 40.0) * 0.6 + pzNoise(p * 2.3 - vec2(0.0, rise * 0.5)) * 0.4;
        if (uFine > 0.5) n = n * 0.72 + 0.28 * pzNoise(p * 5.1 + n * 2.0);
        float a = body * smoothstep(0.3, 0.72, n + 0.22 * body) * smoothstep(0.0, 0.04, k) * pow(1.0 - k, 1.4) * vDim;
        gl_FragColor = vec4(vCol * a * (1.15 - 0.55 * k), a * 0.3);
      }`,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  return mesh;
}
