// marks.js — what is left burnt where a shot or a blast meets something solid:
// soot in rays out from it, and for a moment the metal glowing in the middle.
//
// A mark belongs to no surface. It is a box about the place, and each pixel in
// it asks the solid pass where in the world it is, and is burnt by how near
// that is: so one mark goes round a corner, over a pipe and down the wall
// behind it. The player's mech is never marked, nor is water, and a blast with
// nothing near it leaves nothing.
//
// They are drawn in the layer under the light (LAYER.UNDER), before the smoke.
// The low tier keeps a third as many (`marks` in quality.js).

import * as THREE from 'three';
import { UNFOLD_GL } from './gbuffer.js';
import { EDGE, EDGE_GLSL } from './shore.js';
import { BILLOWS, FIRE_GL, PLACE, UNDER } from './smoke.js';

const MAX = 48;

const VERT = `
  in vec4 aAt; in vec3 aHow;
  flat out vec4 vAt; flat out vec3 vHow;
  void main() {
    vAt = aAt; vHow = aHow;
    gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + position * aAt.w * 2.0, 1.0);
  }`;

const FRAG = `
  precision highp sampler3D;
  uniform highp sampler2D tFar, tSurface; uniform sampler3D tNoise; uniform vec4 uEye, uSize; uniform mat3 uWorld; uniform vec3 uAt; uniform float uSea;
  flat in vec4 vAt; flat in vec3 vHow;
  out highp vec4 pic;
  ${FIRE_GL}
  ${UNFOLD_GL} ${EDGE_GLSL}
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    float far = texelFetch(tFar, px, 0).x;
    vec3 w = uWorld * vec3((gl_FragCoord.xy * uSize.zw * 2.0 - 1.0 - uEye.zw) * uEye.xy * far, -far) + uAt, d = (w - vAt.xyz) / vAt.w;
    float off = length(d);
    vec4 surface = texelFetch(tSurface, px, 0);
    // Never on water: a sea's level, and stage 2's breaking waves, which stand over
    // it. Only a place with a shore has said which way it faces.
    bool wet = w.y < uSea || (dot(uShore.zw, uShore.zw) > 0.0 && ashore(w.xz).y > 0.0);
    if (off >= 1.0 || wet || surface.z > 1.5) discard;
    // How far out it is, along the surface more than off it: so a wall some way
    // from the blast has the middle of the mark and its rays, not a dim edge.
    vec3 n = uWorld * unfold(surface.xy);
    float up = dot(d, n);
    d -= n * up * 0.8;
    float r = length(d);
    // Rays: the same noise all the way out along each. Specks: its own, close to.
    vec3 seed = vec3(vHow.z, vHow.z * 5.3, vHow.z * 11.9);
    float ray = textureLod(tNoise, d / max(r, 0.05) * 0.21 + seed, 0.0).x, speck = textureLod(tNoise, w * 0.45 / sqrt(vAt.w) + seed, 0.0).x;
    float burnt = smoothstep(0.0, 0.42, (0.35 + ray * 0.85) - r + (speck - 0.5) * 0.3) * (1.0 - off * off);
    float hot = vHow.y * (1.0 - smoothstep(0.0, 0.5, r + (speck - 0.4) * 0.35));
    float cover = burnt * 0.86 * vHow.x;
    if (cover < 0.004) discard;
    pic = vec4(vec3(0.012, 0.010, 0.009) * cover + fire(hot) * cover, cover);
  }`;

export function createMarks(scene, sea) {
  const geo = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1);
  geo.index = box.index; geo.setAttribute('position', box.attributes.position);
  const attr = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const aAt = attr('aAt', 4), aHow = attr('aHow', 3);
  geo.instanceCount = 0;
  // Only the far side of the box, and of that only what lies behind something
  // solid: what is before the box, or has nothing in it, costs nothing.
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...PLACE, ...EDGE, tNoise: { value: BILLOWS() }, uSea: { value: sea === undefined ? -1e9 : sea + 0.4 } }, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.BackSide, depthFunc: THREE.GreaterEqualDepth, toneMapped: false, fog: false,
  });
  material.userData.under = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.name = 'marks'; mesh.visible = false;
  scene.add(mesh);

  const live = [];
  // r: how far it reaches. hot: how brightly it glows at first (0..1).
  // goes: whether it is carried off with the ground, where that goes by.
  function mark(p, r, { hot = 0.7, life = 9, goes = false } = {}) {
    while (live.length >= UNDER.marks) live.shift();
    live.push({ x: p.x, y: p.y, z: p.z, r, hot, life, age: 0, seed: Math.random(), goes });
  }
  // ground: how fast the ground goes by, or null.
  function update(dt, ground = null) {
    for (let i = live.length - 1; i >= 0; i--) { const q = live[i]; q.age += dt; if (q.age >= q.life) live.splice(i, 1); else if (q.goes && ground) { q.x += ground.x * dt; q.y += ground.y * dt; q.z += ground.z * dt; } }
    live.forEach((q, i) => {
      aAt.setXYZW(i, q.x, q.y, q.z, q.r);
      aHow.setXYZ(i, Math.min(1, q.age * 30 + 0.3) * Math.min(1, (q.life - q.age) / 2), q.hot * Math.max(0, 1 - q.age / (0.5 + q.r * 0.12)), q.seed);
    });
    const n = geo.instanceCount = live.length;
    mesh.visible = n > 0;
    if (n) for (const a of [aAt, aHow]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    return n;
  }
  return { mark, update, mesh, clear() { live.length = 0; } };
}
