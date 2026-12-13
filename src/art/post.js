// post.js — what happens to the picture after it is drawn: bloom on anything
// brighter than white, then one grading pass (a streak of radial blur at
// speed, colour fringing towards the edges, a vignette, film grain, and a red
// flush at the edges when the mech is hit), then tone mapping.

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
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uBlur, uFringe, uVignette, uGrain, uHurt, uFlash;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec3 col = vec3(0.0);
      float reach = uBlur * r2 * 0.22;
      float fringe = uFringe * (1.0 + uBlur * 2.0) * r2 * 4.0;
      for (int i = 0; i < 6; i++) {
        vec2 uv = vUv - d * reach * float(i);
        col.r += texture2D(tDiffuse, uv - d * fringe).r;
        col.g += texture2D(tDiffuse, uv).g;
        col.b += texture2D(tDiffuse, uv + d * fringe).b;
      }
      col /= 6.0;
      col *= 1.0 - uVignette * smoothstep(0.12, 0.62, r2);
      col += vec3(1.6, 0.12, 0.08) * uHurt * smoothstep(0.08, 0.5, r2);
      col += (hash(vUv * 937.0 + uTime) - 0.5) * uGrain * (0.4 + col);
      col = mix(col, vec3(4.0), uFlash);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export function createPost(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.42, 1.0);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  return {
    composer, bloom, grade: grade.uniforms,
    setSize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); },
    render(dt) { grade.uniforms.uTime.value = (grade.uniforms.uTime.value + dt) % 100; composer.render(); },
  };
}
