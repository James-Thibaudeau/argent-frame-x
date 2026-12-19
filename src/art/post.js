// post.js — what happens to the picture after it is drawn: bloom on anything
// brighter than white, then one grading pass (a streak of radial blur at
// speed, colour fringing towards the edges, a vignette, film grain, and a red
// flush at the edges when the mech is hit, and a fade to black), then tone mapping.
//
// The grading pass also makes the heat haze, where a place asks for it
// (`haze`, 0 to 1: stage 5's desert): what is far off and low by the horizon
// wavers, rising, and in a thin band just under the horizon the sky shows,
// upside down, as a mirage on the sand. How far off a pixel is comes from the
// depth of the picture, so the mech and what is near it stay still (what is
// drawn over everything, as the reticle is, must still write its depth: `ON_TOP`
// in src/render.js); where the horizon is comes from the camera (`horizon()`).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uBlur: { value: 0 },          // 0..1: radial blur, for speed
    uFringe: { value: 0.0025 },   // colour fringing at the edges
    uVignette: { value: 0.55 },
    uGrain: { value: 0.035 },
    uHurt: { value: 0 },          // 0..1: red flush at the edges
    uFlash: { value: 0 },         // 0..1: whole-screen white-out
    uFade: { value: 1 },          // 1..0: the picture faded to black (into and out of the last picture)
    uHaze: { value: 0 },          // 0..1: the heat haze
    uHorizon: { value: new THREE.Vector2(0.5, 0) },   // the horizon on screen: its height at the middle, and how it slopes
    uAspect: { value: 1 },
    tDepth: { value: null }, uNear: { value: 0.4 }, uFar: { value: 6000 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth; uniform float uTime, uBlur, uFringe, uVignette, uGrain, uHurt, uFlash, uFade, uHaze, uAspect, uNear, uFar;
    uniform vec2 uHorizon;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    // How far off what is drawn at uv is.
    float away(vec2 uv) { float z = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - z * (uFar - uNear)); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec3 col = vec3(0.0);
      float reach = uBlur * r2 * 0.22;
      float fringe = uFringe * (1.0 + uBlur * 2.0) * r2 * 4.0;
      // The heat haze: how far under the horizon this is, and how far off.
      vec2 at = vUv;
      float mirage = 0.0, below = 0.0, horizon = 0.5;
      if (uHaze > 0.001) {
        horizon = uHorizon.x + uHorizon.y * (vUv.x - 0.5);
        below = horizon - vUv.y;
        float far = smoothstep(120.0, 700.0, away(vUv));
        float k = uHaze * far * exp(-max(below, 0.0) * 14.0) * smoothstep(-0.012, 0.0, below);
        // Rising ripples, finer across than up, each its own way.
        float x = vUv.x * uAspect, t = uTime;
        float w1 = sin(vUv.y * 520.0 - t * 6.0 + sin(x * 41.0 + t * 1.6) * 2.2);
        float w2 = sin(vUv.y * 330.0 - t * 4.3 + sin(x * 27.0 - t * 1.2) * 3.0 + x * 70.0);
        at += vec2(w1 * 0.55 + w2 * 0.45, (w2 - w1) * 0.35) * k * 0.0024;
        // Nothing near is pulled into what is far off.
        at = mix(vUv, at, smoothstep(120.0, 700.0, away(at)));
        // The mirage: in a thin band just under the horizon, the sky over it.
        mirage = uHaze * far * smoothstep(0.0, 0.004, below) * (1.0 - smoothstep(0.008, 0.024, below)) * (0.55 + 0.45 * w2);
      }
      for (int i = 0; i < 6; i++) {
        vec2 uv = at - d * reach * float(i);
        col.r += texture2D(tDiffuse, uv - d * fringe).r;
        col.g += texture2D(tDiffuse, uv).g;
        col.b += texture2D(tDiffuse, uv + d * fringe).b;
      }
      col /= 6.0;
      if (mirage > 0.001) {
        vec2 up = vec2(at.x, horizon + below * 1.3 + 0.002);
        col = mix(col, texture2D(tDiffuse, up).rgb, clamp(mirage * 0.6, 0.0, 0.6));
      }
      col *= 1.0 - uVignette * smoothstep(0.12, 0.62, r2);
      col += vec3(1.6, 0.12, 0.08) * uHurt * smoothstep(0.08, 0.5, r2);
      col += (hash(vUv * 937.0 + uTime) - 0.5) * uGrain * (0.4 + col);
      col = mix(col, vec3(4.0), uFlash);
      col *= uFade;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

const AHEAD = new THREE.Vector3(), SIDE = new THREE.Vector3(), P = new THREE.Vector3();

export function createPost(renderer, scene, camera) {
  // The picture's depth is kept, for the haze.
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.42, 1.0);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  const pass = grade.render.bind(grade);
  grade.render = (r, write, read, dt, mask) => { grade.uniforms.tDepth.value = read.depthTexture; pass(r, write, read, dt, mask); };
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  const u = grade.uniforms;
  // Where the horizon is on screen: the camera's eye level, far off ahead and
  // off to one side of that.
  const horizon = () => {
    camera.updateMatrixWorld();
    camera.getWorldDirection(AHEAD).setY(0);
    if (AHEAD.lengthSq() < 1e-6) return;
    AHEAD.normalize(); SIDE.set(-AHEAD.z, 0, AHEAD.x);
    P.copy(camera.position).addScaledVector(AHEAD, 3000).project(camera);
    const x0 = P.x, y0 = P.y;
    P.copy(camera.position).addScaledVector(AHEAD, 3000).addScaledVector(SIDE, 1500).project(camera);
    const slope = Math.abs(P.x - x0) > 1e-4 ? (P.y - y0) / (P.x - x0) : 0;
    u.uHorizon.value.set(0.5 + 0.5 * (y0 - slope * x0), slope);
  };
  return {
    composer, bloom, grade: u,
    setSize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); u.uAspect.value = w / Math.max(1, h); },
    render(dt, haze = 0) {
      u.uTime.value = (u.uTime.value + dt) % 100;
      u.uHaze.value = haze;
      if (haze > 0) { horizon(); u.uNear.value = camera.near; u.uFar.value = camera.far; }
      composer.render();
    },
  };
}
