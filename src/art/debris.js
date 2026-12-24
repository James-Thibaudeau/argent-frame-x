// debris.js — what is left of a thing blown up: a few pieces of the thing
// itself, thrown out of the fire, tumbling. A model is cut into its pieces once,
// as the stage loads (`stock`): what is bolted on comes off whole, and a hull
// that is too big to is broken across. The pieces are where they were when the
// thing goes, so nothing vanishes and nothing appears. They are drawn as the
// thing was, in the solid pass, so they have the place's light, its shadows and
// its reflections, and a blast lights them; and they are drawn only while there
// are any.
//
// The low tier throws half as many (`pieces` in quality.js).

import * as THREE from 'three';
import { FOE_MATS } from './materials.js';

const SLOTS = 7;                 // of each piece, at once
const LOST = -1e5;               // where one that is not there is kept: too far off to have moved from
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const R = () => Math.random() * 2 - 1;

// A geometry without an index, cut into about n pieces: [{ geo, at, r }], each
// about its own middle, `at` in the model and r across from there.
export function cut(geo, n) {
  const pos = geo.attributes.position.array, tris = pos.length / 9;
  const mid = new Float32Array(tris * 3), area = new Float32Array(tris), root = new Int32Array(tris);
  let reach = 0;
  for (let i = 0; i < pos.length; i++) reach = Math.max(reach, Math.abs(pos[i]));
  // What hangs together, by the corners its faces share.
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  const seen = new Map(), fine = 800 / reach;
  for (let t = 0; t < tris; t++) {
    root[t] = t;
    const o = t * 9, ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2], vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    area[t] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 + 1e-9;
    for (let k = 0; k < 3; k++) mid[t * 3 + k] = (pos[o + k] + pos[o + 3 + k] + pos[o + 6 + k]) / 3;
    for (let c = 0; c < 3; c++) {
      const q = o + c * 3, key = ((Math.round(pos[q] * fine) + 1024) * 2048 + Math.round(pos[q + 1] * fine) + 1024) * 2048 + Math.round(pos[q + 2] * fine) + 1024;
      const was = seen.get(key);
      if (was === undefined) seen.set(key, t); else root[find(t)] = find(was);
    }
  }
  // Each of those: its middle, and how big it is.
  const parts = new Map();
  for (let t = 0; t < tris; t++) {
    const r = find(t), a = area[t];
    let p = parts.get(r);
    if (!p) parts.set(r, p = { x: 0, y: 0, z: 0, a: 0, lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9] });
    p.x += mid[t * 3] * a; p.y += mid[t * 3 + 1] * a; p.z += mid[t * 3 + 2] * a; p.a += a;
    for (let k = 0; k < 3; k++) { p.lo[k] = Math.min(p.lo[k], mid[t * 3 + k]); p.hi[k] = Math.max(p.hi[k], mid[t * 3 + k]); }
  }
  // Where each face counts as being: a small part's are all at its middle.
  for (let t = 0; t < tris; t++) {
    const p = parts.get(find(t));
    if (Math.hypot(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]) < reach * 0.7) { mid[t * 3] = p.x / p.a; mid[t * 3 + 1] = p.y / p.a; mid[t * 3 + 2] = p.z / p.a; }
  }
  // Shared out among n middles as far apart as they can be, which then settle.
  const far = new Float32Array(tris).fill(9e9), own = new Uint8Array(tris), c = [];
  let next = 0;
  for (let t = 1; t < tris; t++) if (Math.hypot(mid[t * 3], mid[t * 3 + 1], mid[t * 3 + 2]) > Math.hypot(mid[next * 3], mid[next * 3 + 1], mid[next * 3 + 2])) next = t;
  while (c.length < n) {
    const m = [mid[next * 3], mid[next * 3 + 1], mid[next * 3 + 2]];
    c.push(m);
    let best = -1;
    for (let t = 0; t < tris; t++) { far[t] = Math.min(far[t], Math.hypot(mid[t * 3] - m[0], mid[t * 3 + 1] - m[1], mid[t * 3 + 2] - m[2])); if (far[t] > best) { best = far[t]; next = t; } }
    if (best < reach * 0.08) break;
  }
  for (let round = 0; round < 6; round++) {
    const sum = c.map(() => [0, 0, 0, 0]);
    for (let t = 0; t < tris; t++) {
      let best = 9e9;
      for (let k = 0; k < c.length; k++) { const d = Math.hypot(mid[t * 3] - c[k][0], mid[t * 3 + 1] - c[k][1], mid[t * 3 + 2] - c[k][2]); if (d < best) { best = d; own[t] = k; } }
      const s = sum[own[t]]; for (let k = 0; k < 3; k++) s[k] += mid[t * 3 + k] * area[t]; s[3] += area[t];
    }
    sum.forEach((s, k) => { if (s[3] > 0) c[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const out = [];
  for (let k = 0; k < c.length; k++) {
    let many = 0;
    for (let t = 0; t < tris; t++) if (own[t] === k) many++;
    if (many < 4) continue;
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const src = geo.attributes[name].array, a = new Float32Array(many * 9);
      let j = 0;
      for (let t = 0; t < tris; t++) if (own[t] === k) { a.set(src.subarray(t * 9, t * 9 + 9), j); j += 9; }
      g.setAttribute(name, new THREE.BufferAttribute(a, 3));
    }
    g.translate(-c[k][0], -c[k][1], -c[k][2]); g.computeBoundingSphere();
    out.push({ geo: g, at: new THREE.Vector3(...c[k]), r: g.boundingSphere.radius });
  }
  return out;
}

export function createDebris(scene, smoke) {
  // Broken open, so both sides of a plate are seen.
  const mat = FOE_MATS.armor.clone();
  mat.side = THREE.DoubleSide;
  // And the shine is burnt off: on something that turns this fast the light along
  // an edge is a row of dots.
  mat.clearcoat = 0; mat.roughness = 0.75; mat.metalness = 0.1;
  const stocks = {}, live = [];
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), QM = new THREE.Quaternion(), S = new THREE.Vector3(), O = new THREE.Vector3(), V = new THREE.Vector3(), AX = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0), WARM = new THREE.Vector3();
  const GONE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(LOST, LOST, LOST);

  // geo: a model's hull, or several of them (as they stand together).
  function stock(name, geo, n) {
    stocks[name] = cut(geo, n).map(({ geo: g, at, r }) => {
      const m = new THREE.InstancedMesh(g, mat, SLOTS);
      m.frustumCulled = false; m.visible = false; m.count = 0; m.name = 'debris';
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, T.setRGB(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < SLOTS; i++) m.setMatrixAt(i, GONE);
      scene.add(m);
      return { mesh: m, at, r, held: new Array(SLOTS).fill(null), next: 0 };
    });
  }

  function piece(kind, o) {
    const i = kind.next; kind.next = (i + 1) % SLOTS;
    if (kind.held[i]) kind.held[i].kind = null;           // the oldest gives way
    const q = { kind, i, age: 0, trail: 0, gone: new THREE.Vector3().copy(o.p), p: new THREE.Vector3().copy(o.p), v: new THREE.Vector3().copy(o.v), q: new THREE.Quaternion().copy(o.q), axis: new THREE.Vector3().copy(o.axis), spin: o.spin, scale: o.scale, r: kind.r * o.scale, life: o.life, fall: o.fall, up: o.up || UP, floor: o.floor === undefined ? null : o.floor, smokes: o.smokes || 0, tint: o.tint, char: o.char };
    kind.held[i] = q; live.push(q);
  }

  // A thing goes to pieces where it stands. at: its matrix, as it was last
  // drawn. vel: how it went. o: { size (roughly its radius), share (of the
  // pieces it has), tint, fall (gravity), up, floor (how high along `up`, or
  // none), smokes (how many trail smoke) }
  function shatter(name, at, vel, { size = 2, share = 1, tint = 1, fall = 16, up, floor, smokes = 0 } = {}) {
    const kinds = stocks[name];
    if (!kinds) return false;
    at.decompose(O, QM, S);
    const few = Math.min(1, share), turn = Math.floor(Math.random() * kinds.length), many = Math.max(2, Math.round(kinds.length * few));
    for (let k = 0; k < many; k++) {
      const kind = kinds[(k + turn) % kinds.length];
      P.copy(kind.at).multiply(S).applyQuaternion(QM);
      V.copy(P).normalize().add(AX.set(R(), R() * 0.8 + 0.25, R()).multiplyScalar(0.55)).normalize().multiplyScalar((11 + 15 * Math.random()) * (0.7 + size * 0.16));
      if (vel) V.addScaledVector(vel, 0.72);
      P.add(O);
      piece(kind, { p: P, v: V, q: QM, axis: AX.set(R(), R(), R()).normalize(), spin: (4 + 9 * Math.random()) / (0.7 + size * 0.14), scale: S.x, life: 1.1 + 0.6 * Math.random() + size * 0.12, fall, up, floor, smokes: k < smokes ? 1 : 0, tint, char: 0.35 + 0.3 * Math.random() });
    }
    return true;
  }

  // A few pieces of something bigger thrown from p, each about r across.
  function scatter(name, p, vel, many, r, { fall = 16, up, floor, smokes = 0, speed = 22, tint = 0.8 } = {}) {
    const kinds = stocks[name];
    if (!kinds) return;
    for (let k = 0; k < many; k++) {
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      V.set(R(), R() * 0.9 + 0.35, R()).normalize();
      P.copy(p).addScaledVector(V, r);
      V.multiplyScalar(speed * (0.5 + 0.8 * Math.random())); if (vel) V.addScaledVector(vel, 0.72);
      Q.set(R(), R(), R(), R()).normalize();
      piece(kind, { p: P, v: V, q: Q, axis: AX.set(R(), R(), R()).normalize(), spin: 2 + 5 * Math.random(), scale: r * (0.6 + 0.8 * Math.random()) / kind.r, life: 2 + 1.4 * Math.random(), fall, up, floor, smokes: k < smokes ? 1 : 0, tint, char: 0.3 + 0.3 * Math.random() });
    }
  }

  const VS = new THREE.Vector3(), AT = new THREE.Vector3(), touched = new Set();
  function update(dt) {
    touched.clear();
    for (let n = live.length - 1; n >= 0; n--) {
      const q = live[n];
      if (!q.kind) { live.splice(n, 1); continue; }
      const { mesh } = q.kind;
      touched.add(q.kind);
      q.age += dt;
      if (q.age >= q.life) { mesh.setMatrixAt(q.i, GONE); q.kind.held[q.i] = null; live.splice(n, 1); continue; }
      q.v.multiplyScalar(Math.exp(-0.5 * dt)).addScaledVector(q.up, -q.fall * dt);
      q.p.addScaledVector(q.v, dt);
      if (q.floor !== null) {
        // It comes down on what is under it, bounces, and in the end lies there.
        const under = q.floor + q.r * 0.45 - q.p.dot(q.up), down = q.v.dot(q.up);
        if (under > 0 && under < 6) { q.p.addScaledVector(q.up, under); if (down < 0) { q.v.addScaledVector(q.up, -down * (down < -4 ? 1.36 : 1)).multiplyScalar(0.72); q.spin *= 0.55; } }
      }
      q.q.premultiply(Q.setFromAxisAngle(q.axis, q.spin * dt));
      const k = clamp((q.life - q.age) / 0.3, 0, 1);
      mesh.setMatrixAt(q.i, M.compose(q.p, q.q, S.setScalar(q.scale * k)));
      // Scorched by the fire it came out of.
      mesh.setColorAt(q.i, T.setScalar(q.tint * (q.char + (1 - q.char) * Math.exp(-q.age * 9))));
      // Some burn as they go. The faster, the more puffs, each gone the sooner:
      // the trail is one thing, and never a row of balls.
      if (q.smokes && q.age < 0.9 && smoke) {
        q.trail -= dt;
        if (q.trail <= 0) {
          q.trail += 0.035;
          const size = Math.min(q.r * 0.8, 2.4), many = clamp(Math.ceil(q.gone.distanceTo(q.p) / (size * 1.3)), 1, 5);
          for (let j = 1; j <= many; j++) smoke.puff({ p: AT.lerpVectors(q.gone, q.p, j / many), v: VS.copy(q.v).multiplyScalar(0.45), size: size * (0.7 + 0.5 * Math.random()), grow: 1.9, life: (0.5 + 0.35 * Math.random()) / (0.6 + 0.4 * many), heat: 0.95 * (1 - q.age), cool: 0.22 / (0.8 + 0.2 * many), drag: 5, cover: 0.85 });
          q.gone.copy(q.p);
        }
      }
    }
    for (const kind of touched) {
      let n = 0;
      kind.held.forEach((q, i) => { if (q) n = i + 1; });
      kind.mesh.count = n; kind.mesh.visible = n > 0;
      kind.mesh.instanceMatrix.needsUpdate = true; kind.mesh.instanceColor.needsUpdate = true;
    }
  }
  function clear() { for (const q of live) q.age = 9e9; update(0); }
  return { stock, shatter, scatter, update, clear, stocks };
}
