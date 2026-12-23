// screen.js — drawing over the whole picture: one triangle that covers it, and
// the passes (a shader each) that the post-processing (post.js) and the
// reflections' probe (probe.js) are made of.

import * as THREE from 'three';

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const mesh = new THREE.Mesh(geometry, null);
mesh.frustumCulled = false;
scene.add(mesh);
scene.matrixWorldAutoUpdate = false;

const VERT = 'out highp vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// A pass. uniforms: name -> value (a texture, a number, a vector); the shader
// is GLSL 3 and writes `pic`. out: how many numbers it writes.
export function makePass(uniforms, fragment, { blend = false, defines = {} } = {}) {
  const u = Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, v && typeof v === 'object' && Object.hasOwn(v, 'value') ? v : { value: v }]));
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, defines, vertexShader: VERT, depthFunc: THREE.AlwaysDepth, depthWrite: false, toneMapped: false, fog: false,
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;\nin highp vec2 vUv; layout(location = 0) out highp vec4 pic;\n${fragment}`,
    ...(blend ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : { blending: THREE.NoBlending }),
  });
  return {
    u, material,
    draw(renderer, target, face = 0, mip = 0) {
      mesh.material = material;
      renderer.setRenderTarget(target, face, mip);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = auto;
    },
  };
}

export function makeTarget(w = 4, h = 4, { type = THREE.HalfFloatType, format = THREE.RGBAFormat, filter = THREE.LinearFilter, ...more } = {}) {
  const t = new THREE.WebGLRenderTarget(w, h, { type, format, minFilter: filter, magFilter: filter, generateMipmaps: false, depthBuffer: false, ...more });
  return t;
}
