// fx.js — everything that flashes and fades: explosions, sparks, shock rings,
// dust, thruster trails, and the soft halos round lights. One draw call: every
// particle is a small card that faces the camera (or, for sparks, lies along
// its own flight), added to the picture rather than painted over it.

import * as THREE from 'three';

const MAX = 3072;
const GLOW = 0, RING = 1, STREAK = 2;

export function createFx(scene) {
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
    vertexShader: `
      attribute vec4 aPos; attribute vec4 aVel; attribute vec3 aCol;
      varying vec2 vUv; varying vec3 vCol; varying float vKind;
      void main() {
        vUv = uv * 2.0 - 1.0; vCol = aCol; vKind = aVel.w;
        vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0);
        vec2 off = position.xy * 2.0 * aPos.w;
        if (aVel.w > 1.5) {
          vec3 v = mat3(viewMatrix) * aVel.xyz;
          float len = length(v.xy) + 0.0001;
          vec2 dir = v.xy / len;
          off = dir * position.x * 2.0 * (len + aPos.w) + vec2(-dir.y, dir.x) * position.y * 2.0 * aPos.w;
        }
        mv.xy += off;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vCol; varying float vKind;
      void main() {
        float r = length(vUv), a;
        if (vKind < 0.5) a = pow(max(1.0 - r, 0.0), 2.2);
        else if (vKind < 1.5) a = smoothstep(0.72, 0.9, r) * smoothstep(1.0, 0.93, r) + 0.12 * pow(max(1.0 - r, 0.0), 1.5);
        else a = pow(max(1.0 - abs(vUv.y), 0.0), 2.0) * smoothstep(1.0, 0.5, abs(vUv.x));
        gl_FragColor = vec4(vCol * a, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  const live = [];            // particles that last
  let n = 0;                  // instances written this frame
  const write = (x, y, z, size, vx, vy, vz, kind, r, g, b) => {
    if (n >= MAX) return;
    aPos.setXYZW(n, x, y, z, size); aVel.setXYZW(n, vx, vy, vz, kind); aCol.setXYZ(n, r, g, b);
    n++;
  };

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
  function flash(p, vel, size, color, life = 0.2, gain = 1.6) { spawn({ p, v: vel, size, grow: 0.6, color, gain, life, fade: 2 }); }

  // A thing blowing up. size: roughly its radius.
  function explosion(p, vel, size, color) {
    flash(p, vel, size * 2.6, WHITE, 0.16, 2.2);
    flash(p, vel, size * 1.9, color, 0.5, 1.5);
    ring(p, vel, size * 1.5, color, 0.42, 1.2);
    sparks(p, vel, Math.min(46, 12 + size * 5), color, 16 + size * 7, 0.1 + size * 0.03, 0.6);
    for (let i = 0; i < 7; i++) {
      V.copy(dir()).multiplyScalar(size * (1.5 + Math.random() * 3));
      if (vel) V.add(vel);
      D.copy(p).addScaledVector(dir(), size * 0.5);
      spawn({ p: D, v: V, size: size * (0.35 + Math.random() * 0.45), grow: -0.6, color, gain: 0.9, life: 0.6 + Math.random() * 0.6, drag: 1.2, fade: 1.4 });
    }
  }
  // Dust kicked out across a floor. up: the floor's normal.
  function dust(p, up, count, color, speed, size) {
    for (let i = 0; i < count; i++) {
      V.copy(dir()); V.addScaledVector(up, -V.dot(up)).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6)).addScaledVector(up, speed * 0.12 * Math.random());
      spawn({ p, v: V, size: size * (0.5 + Math.random() * 0.8), grow: 1.5, color, gain: 0.5, life: 0.35 + Math.random() * 0.35, drag: 3, fade: 1.6 });
    }
  }

  // Once a frame, after everything has added its halos.
  function update(dt) {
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
  }

  return { spawn, glow, sparks, ring, flash, explosion, dust, update, GLOW, RING, STREAK };
}
