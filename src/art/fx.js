// fx.js — everything that flashes and fades: explosions, sparks, shock rings,
// dust, and the soft halos round lights. One draw call: every particle is a
// small card that faces the camera (or, for sparks, lies along its own flight),
// added to the picture rather than painted over it. A second draw call is for
// ribbons: unbroken curves of light, the trails of the lasers and of the mech's
// thrusters (trail.js).
//
// A thing blowing up (`explosion`) is that and more: fire that turns to smoke
// (smoke.js), the light of it on what is near (lamps.js), and what is solid
// close by left burnt (marks.js). Its pieces are thrown by render.js (debris.js).

import * as THREE from 'three';
import { createLamps } from './lamps.js';
import { createMarks } from './marks.js';
import { PLACE, UNDER, createSmoke } from './smoke.js';

const MAX = 3072;
const RIBBON_MAX = 8192;      // corners, two to a point
const GLOW = 0, RING = 1, STREAK = 2;

// sea: how high the place's water lies, if it has any: nothing is burnt into it.
export function createFx(scene, sea) {
  const geo = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  geo.index = plane.index;
  geo.setAttribute('position', plane.attributes.position);
  geo.setAttribute('uv', plane.attributes.uv);
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);     // where, and how big
  const aVel = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);     // streak vector, and the kind
  const aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  for (const a of [aPos, aVel, aCol]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPos', aPos); geo.setAttribute('aVel', aVel); geo.setAttribute('aCol', aCol);
  geo.instanceCount = 0;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { tFar: PLACE.tFar },
    vertexShader: `
      attribute vec4 aPos; attribute vec4 aVel; attribute vec3 aCol;
      varying vec2 vUv; varying vec3 vCol; varying float vKind; varying vec2 vDeep;
      void main() {
        vUv = uv * 2.0 - 1.0; vCol = aCol; vKind = aVel.w;
        vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
        vDeep = vec2(-mv.z, aPos.w);
        vec2 off = position.xy * 2.0 * aPos.w;
        if (aVel.w > 1.5) {
          vec3 v = mat3(viewMatrix) * aVel.xyz;
          float len = length(v.xy) + 0.0001;
          vec2 dir = v.xy / len;
          // A spark is a thin bright line however near it comes, never a soft
          // blot; and one about to go through the camera has gone out.
          float w = min(aPos.w, vDeep.x * 0.0065);
          off = dir * position.x * 2.0 * (min(len, vDeep.x * 0.07) + w) + vec2(-dir.y, dir.x) * position.y * 2.0 * w;
          vCol *= smoothstep(2.0, 7.0, vDeep.x);
        }
        mv.xy += off;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform highp sampler2D tFar;
      varying vec2 vUv; varying vec3 vCol; varying float vKind; varying vec2 vDeep;
      void main() {
        float r = length(vUv), a;
        if (vKind < 0.5) a = pow(max(1.0 - r, 0.0), 2.2);
        else if (vKind < 1.5) {
          a = smoothstep(0.72, 0.9, r) * smoothstep(1.0, 0.93, r) + 0.12 * pow(max(1.0 - r, 0.0), 1.5);
          // It goes out where it meets the ground: it is not cut off in a line.
          a *= clamp((texelFetch(tFar, ivec2(gl_FragCoord.xy), 0).x - vDeep.x) / (vDeep.y * 0.4), 0.0, 1.0);
        } else a = pow(max(1.0 - abs(vUv.y), 0.0), 2.0) * smoothstep(1.0, 0.5, abs(vUv.x));
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  const smoke = createSmoke(scene), lamps = createLamps(), marks = createMarks(scene, sea);
  const live = [];            // particles that last
  let n = 0;                  // instances written this frame
  const write = (x, y, z, size, vx, vy, vz, kind, r, g, b) => {
    if (n >= MAX) return;
    aPos.setXYZW(n, x, y, z, size); aVel.setXYZW(n, vx, vy, vz, kind); aCol.setXYZ(n, r, g, b);
    n++;
  };

  // --- Ribbons: strips that turn to face the camera, soft at both edges.
  const rGeo = new THREE.BufferGeometry();
  const rPos = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX * 3), 3);
  const rCol = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX * 4), 4);     // its light, and how much it hides
  const rAcross = new THREE.BufferAttribute(new Float32Array(RIBBON_MAX).map((_, i) => (i % 2 ? 1 : -1)), 1);
  const rIndex = new THREE.BufferAttribute(new Uint16Array(RIBBON_MAX * 3), 1);
  for (const a of [rPos, rCol, rIndex]) a.setUsage(THREE.DynamicDrawUsage);
  rGeo.setAttribute('position', rPos); rGeo.setAttribute('aCol', rCol); rGeo.setAttribute('aAcross', rAcross);
  rGeo.setIndex(rIndex); rGeo.setDrawRange(0, 0);
  const rMesh = new THREE.Mesh(rGeo, new THREE.ShaderMaterial({
    vertexShader: 'attribute vec4 aCol; attribute float aAcross; varying vec4 vCol; varying float vA; void main() { vCol = aCol; vA = aAcross; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec4 vCol; varying float vA;
      void main() { float e = max(1.0 - abs(vA), 0.0); gl_FragColor = vec4(vCol.rgb * (0.55 * e * e + 1.6 * pow(e, 7.0)), vCol.a * smoothstep(0.0, 0.6, e)); }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  rMesh.frustumCulled = false; rMesh.renderOrder = 4;
  scene.add(rMesh);
  let rv = 0, ri = 0;         // corners and indices written this frame
  const T = new THREE.Vector3(), E = new THREE.Vector3(), S = new THREE.Vector3();
  // One ribbon, for this frame only, through `count` points. at(i, out) puts
  // point i in `out` (a Vector3) and returns how strong it is there, 0..1:
  // that is its width, of `width`, and its brightness. eye: the camera's place.
  // shape(i), if given, is its width there instead. cover: how much of what is
  // behind it it hides, 0..1, so that it has a colour against white as well.
  const pts = [];
  function ribbon(count, at, width, color, eye, shape = null, cover = 0) {
    if (count < 2 || rv + count * 2 > RIBBON_MAX) return;
    for (let i = 0; i < count; i++) { if (!pts[i]) pts[i] = { p: new THREE.Vector3(), f: 0 }; pts[i].f = at(i, pts[i].p); }
    const first = rv;
    S.set(0, 0, 0);
    for (let i = 0; i < count; i++) {
      const { p, f } = pts[i];
      T.copy(pts[Math.min(count - 1, i + 1)].p).sub(pts[Math.max(0, i - 1)].p);
      E.copy(eye).sub(p);
      T.cross(E);
      // Seen end on it has no side of its own, and keeps the one before.
      if (T.lengthSq() > 1e-6) S.copy(T).normalize();
      const w = width * (shape ? shape(i) : 0.25 + 0.75 * f), g = f * f;
      for (const side of [-1, 1]) {
        rPos.setXYZ(rv, p.x + S.x * w * side, p.y + S.y * w * side, p.z + S.z * w * side);
        rCol.setXYZW(rv, color.r * g, color.g * g, color.b * g, cover * g);
        rv++;
      }
      if (i > 0) {
        const a = first + i * 2 - 2;
        for (const k of [a, a + 1, a + 2, a + 1, a + 3, a + 2]) rIndex.array[ri++] = k;
      }
    }
  }

  // o: { p: Vector3, v: Vector3 or null, size, grow (how much bigger by the end),
  //      color, gain, life, kind, drag, stretch (streak seconds), fade (power) }
  function spawn(o) {
    if (live.length > 1400) live.shift();
    live.push({
      x: o.p.x, y: o.p.y, z: o.p.z, vx: o.v ? o.v.x : 0, vy: o.v ? o.v.y : 0, vz: o.v ? o.v.z : 0,
      size: o.size, grow: o.grow || 0, r: o.color.r * (o.gain || 1), g: o.color.g * (o.gain || 1), b: o.color.b * (o.gain || 1),
      age: 0, life: o.life, kind: o.kind || GLOW, drag: o.drag || 0, stretch: o.stretch || 0.04, fade: o.fade || 2,
    });
  }

  // A halo for this frame only.
  function glow(p, size, color, gain = 1) { write(p.x, p.y, p.z, size, 0, 0, 0, GLOW, color.r * gain, color.g * gain, color.b * gain); }

  const R = () => Math.random() * 2 - 1;
  const D = new THREE.Vector3(), V = new THREE.Vector3(), WHITE = new THREE.Color(1, 1, 1);
  const dir = () => { do D.set(R(), R(), R()); while (D.lengthSq() > 1 || D.lengthSq() < 0.01); return D.normalize(); };

  function sparks(p, vel, count, color, speed, size = 0.14, life = 0.5) {
    for (let i = 0; i < count; i++) {
      V.copy(dir()).multiplyScalar(speed * (0.35 + Math.random() * 0.65));
      if (vel) V.add(vel);
      spawn({ p, v: V, size: size * (0.6 + Math.random() * 0.8), color, gain: 1.4, life: life * (0.5 + Math.random()), kind: STREAK, drag: 2.6, stretch: 0.035, fade: 1.5 });
    }
  }
  function ring(p, vel, size, color, life = 0.4, gain = 1) { spawn({ p, v: vel, size: size * 0.25, grow: 3, color, gain, life, kind: RING, fade: 1.6 }); }
  const burst = (p, vel, size, color, life, gain) => spawn({ p, v: vel, size, grow: 0.6, color, gain, life, fade: 2 });
  // A muzzle, or a shot landing: it lights what is near it as well.
  function flash(p, vel, size, color, life = 0.2, gain = 1.6) {
    burst(p, vel, size, color, life, gain);
    lamps.flare(p, vel, color, gain * (1.2 + size * 0.5), 4 + Math.min(size, 9) * 3.5, life * 1.5);
  }

  // A thing blowing up. size: roughly its radius. What is solid close by is
  // left burnt; goes: whether it is of the ground, where that goes by.
  const HEAT = new THREE.Color(1, 0.62, 0.3), LIT = new THREE.Color();
  function explosion(p, vel, size, color, goes = false) {
    burst(p, vel, size * 1.5, WHITE, 0.08, 1.4);
    burst(p, vel, size * 1.3, color, 0.2, 0.5);
    ring(p, vel, size * 1.3, color, 0.34, 0.7);
    sparks(p, vel, Math.min(46, 12 + size * 5), color, 16 + size * 7, 0.1 + size * 0.03, 0.6);
    smoke.burst(p, vel, size);
    lamps.flare(p, vel, LIT.copy(color).multiplyScalar(0.16 / Math.max(color.r, color.g, color.b)).add(HEAT), 24, 14 + Math.min(size, 12) * 8, 0.5 + size * 0.05);
    marks.mark(p, 1.6 + Math.min(size, 14) * 1.15, { hot: 0.8, life: 9 + size * 0.4, goes });
  }
  // Dust kicked out across a floor. up: the floor's normal.
  function dust(p, up, count, color, speed, size) {
    for (let i = 0; i < count; i++) {
      V.copy(dir()); V.addScaledVector(up, -V.dot(up)).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6)).addScaledVector(up, speed * 0.12 * Math.random());
      spawn({ p, v: V, size: size * (0.5 + Math.random() * 0.8), grow: 1.5, color, gain: 0.5, life: 0.35 + Math.random() * 0.35, drag: 3, fade: 1.6 });
    }
  }

  // Once a frame, after everything has added its halos. camera: the one the
  // picture is to be taken with. wind: how fast the air goes there, and the
  // ground with it, or null.
  function update(dt, camera = null, wind = null) {
    if (camera) { camera.updateMatrixWorld(); lamps.update(dt, camera, UNDER.lamps); }
    const puffs = smoke.update(dt, camera, wind), burnt = marks.update(dt, wind);
    UNDER.any = puffs + burnt > 0;
    for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i];
      q.age += dt;
      if (q.age >= q.life) { live[i] = live[live.length - 1]; live.pop(); continue; }
      const k = q.age / q.life, damp = Math.exp(-q.drag * dt);
      q.vx *= damp; q.vy *= damp; q.vz *= damp;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const f = Math.pow(1 - k, q.fade), s = q.stretch;
      write(q.x, q.y, q.z, Math.max(0.001, q.size * (1 + q.grow * k)), q.vx * s, q.vy * s, q.vz * s, q.kind, q.r * f, q.g * f, q.b * f);
    }
    geo.instanceCount = n;
    aPos.needsUpdate = aVel.needsUpdate = aCol.needsUpdate = true;
    n = 0;
    rGeo.setDrawRange(0, ri);
    if (rv) for (const [a, n] of [[rPos, rv * 3], [rCol, rv * 4], [rIndex, ri]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
    rv = ri = 0;
  }

  return { spawn, glow, ribbon, sparks, ring, flash, explosion, dust, update, smoke, lamps, marks, GLOW, RING, STREAK };
}
