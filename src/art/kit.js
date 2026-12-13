// kit.js — the modelling kit every model in src/art is built with. Shapes are
// made in code: lofts (a skin stretched over a row of rounded cross-sections,
// for limbs, hulls and armour), plates (a flat outline given thickness and a
// bevelled edge, for fins and blades), lathes, and seams (thin ribbons that
// follow a loft's surface, for glowing energy lines). A Bins collects pieces
// by material and merges them, so a whole body part draws in three calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const C = new THREE.Color();

// --- Making any geometry fit to merge: plain triangles with position, normal,
// uv and colour, and nothing else. -------------------------------------------
export function prep(geo, color) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (color !== undefined || !g.attributes.color) {
    C.set(color === undefined ? 0xffffff : color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
  }
  g.morphAttributes = {};
  return g;
}

// A colour brighter than white, for things that should bloom.
export function hdr(r, g, b) { return new THREE.Color(r, g, b); }

// Move a geometry: turn it (Euler XYZ, radians), then scale, then shift.
const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
export function tf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const sc = typeof s === 'number' ? [s, s, s] : s;
  M.compose(V1.set(p[0], p[1], p[2]), Q.setFromEuler(E.set(r[0], r[1], r[2])), V2.set(sc[0], sc[1], sc[2]));
  geo.applyMatrix4(M);
  return geo;
}

// The left-hand twin of a right-hand piece: flipped across x, faces turned
// back the right way out.
export function mirror(geo) {
  const g = prep(geo.clone());
  g.scale(-1, 1, 1);
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = g.attributes[name], n = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const t = arr[(i + 1) * n + k]; arr[(i + 1) * n + k] = arr[(i + 2) * n + k]; arr[(i + 2) * n + k] = t;
      }
    }
  }
  return g;
}
// For a piece modelled for the right side (+x): itself, or its twin on the left.
export const sided = (geo, side) => (side < 0 ? mirror(geo) : geo);

// Turn every face over if the shape as a whole is inside out.
function faceOutward(g) {
  const p = g.attributes.position.array, idx = g.index.array;
  let cx = 0, cy = 0, cz = 0;
  const n = p.length / 3;
  for (let i = 0; i < n; i++) { cx += p[i * 3]; cy += p[i * 3 + 1]; cz += p[i * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  let out = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    out += nx * ((p[a] + p[b] + p[c]) / 3 - cx) + ny * ((p[a + 1] + p[b + 1] + p[c + 1]) / 3 - cy) + nz * ((p[a + 2] + p[b + 2] + p[c + 2]) / 3 - cz);
  }
  if (out < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
}

// --- Loft --------------------------------------------------------------------
// sections: [{ at: [x, y, z], w, d, e?, c?, tw? }, ...] in order along the
// piece. Each is a rounded cross-section centred on `at`: w wide, d deep,
// e how square (2 is an ellipse, 4 a soft box, 8 nearly a box), c its colour,
// tw a twist in radians.
// axis says which way the piece runs: 'y' (sections lie flat: w along x, d
// along z), 'z' (w along x, d along y) or 'x' (w along z, d along y).
// The result remembers its surface, for seams.
function ringPoint(sec, th, axis, e, out) {
  const ex = 2 / (sec.e || e);
  const c = Math.cos(th), s = Math.sin(th);
  let u = (sec.w / 2) * Math.sign(c) * Math.abs(c) ** ex;
  let v = (sec.d / 2) * Math.sign(s) * Math.abs(s) ** ex;
  if (sec.tw) { const ct = Math.cos(sec.tw), st = Math.sin(sec.tw); const u2 = u * ct - v * st; v = u * st + v * ct; u = u2; }
  const a = sec.at;
  if (axis === 'y') return out.set(a[0] + u, a[1], a[2] + v);
  if (axis === 'z') return out.set(a[0] + u, a[1] + v, a[2]);
  return out.set(a[0], a[1] + v, a[2] + u);
}
function mixSection(a, b, k) {
  return {
    at: [a.at[0] + (b.at[0] - a.at[0]) * k, a.at[1] + (b.at[1] - a.at[1]) * k, a.at[2] + (b.at[2] - a.at[2]) * k],
    w: a.w + (b.w - a.w) * k, d: a.d + (b.d - a.d) * k,
    e: (a.e || 0) + ((b.e || 0) - (a.e || 0)) * k || undefined,
    tw: (a.tw || 0) + ((b.tw || 0) - (a.tw || 0)) * k,
  };
}

export function loft(sections, { n = 16, e = 4, axis = 'y', color = 0xffffff, capA = true, capB = true } = {}) {
  const m = sections.length;
  const pos = new Float32Array(m * n * 3), col = new Float32Array(m * n * 3);
  const v = new THREE.Vector3();
  for (let j = 0; j < m; j++) {
    C.set(sections[j].c === undefined ? color : sections[j].c);
    for (let i = 0; i < n; i++) {
      ringPoint(sections[j], (i / n) * TAU, axis, e, v);
      const k = (j * n + i) * 3;
      pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
      col[k] = C.r; col[k + 1] = C.g; col[k + 2] = C.b;
    }
  }
  const idx = [];
  for (let j = 0; j < m - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  }
  const side = new THREE.BufferGeometry();
  side.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  side.setAttribute('color', new THREE.BufferAttribute(col, 3));
  side.setIndex(idx);
  faceOutward(side);
  side.computeVertexNormals();
  const parts = [prep(side)];

  // Flat ends, each a fan about its middle, facing away from the piece.
  const cap = (j, toward) => {
    const sec = sections[j];
    if (sec.w < 1e-4 || sec.d < 1e-4) return;
    const p = [], c2 = [];
    C.set(sec.c === undefined ? color : sec.c);
    const o = new THREE.Vector3(sec.at[0], sec.at[1], sec.at[2]);
    const away = o.clone().sub(new THREE.Vector3(...sections[toward].at));
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      ringPoint(sec, (i / n) * TAU, axis, e, a);
      ringPoint(sec, ((i + 1) / n) * TAU, axis, e, b);
      const nrm = V1.subVectors(a, o).cross(V2.subVectors(b, o));
      const tri = nrm.dot(away) >= 0 ? [o, a, b] : [o, b, a];
      for (const q of tri) { p.push(q.x, q.y, q.z); c2.push(C.r, C.g, C.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3));
    g.computeVertexNormals();
    parts.push(prep(g));
  };
  if (capA) cap(0, 1);
  if (capB) cap(m - 1, m - 2);

  const geo = parts.length > 1 ? mergeGeometries(parts) : parts[0];
  // surf(t, th, p, nrm): the point on the skin at section-number t (0 to
  // sections - 1, fractions between) and angle th round it, and which way is out.
  geo.userData.surf = (t, th, p, nrm) => {
    const tc = Math.max(0, Math.min(m - 1 - 1e-6, t)), j = Math.floor(tc), k = tc - j;
    const sec = mixSection(sections[j], sections[j + 1], k);
    ringPoint(sec, th, axis, e, p);
    if (nrm) {
      const sec2 = mixSection(sections[j], sections[j + 1], Math.min(1, k + 0.02));
      const sec0 = mixSection(sections[j], sections[j + 1], Math.max(0, k - 0.02));
      const along = ringPoint(sec2, th, axis, e, V1).sub(ringPoint(sec0, th, axis, e, V2));
      const round = ringPoint(sec, th + 0.02, axis, e, V2).sub(ringPoint(sec, th - 0.02, axis, e, V3));
      nrm.crossVectors(along, round).normalize();
      V3.set(sec.at[0], sec.at[1], sec.at[2]);
      if (nrm.dot(V2.copy(p).sub(V3)) < 0) nrm.negate();
    }
    return p;
  };
  geo.userData.sections = m;
  return geo;
}

// --- Seams: ribbons lying on a loft ------------------------------------------
// A ribbon along a loft from section-number t0 to t1. angle: where round the
// section it runs, a number or a function of t. Lifted a little off the skin.
export function seam(loftGeo, { t0 = 0, t1 = null, angle = 0, width = 0.03, lift = 0.006, steps = 0, color = 0xffffff } = {}) {
  const surf = loftGeo.userData.surf;
  if (t1 === null) t1 = loftGeo.userData.sections - 1;
  const n = steps || Math.max(2, Math.ceil(Math.abs(t1 - t0) * 6));
  const ang = typeof angle === 'function' ? angle : () => angle;
  const pts = [], nrms = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * (i / n);
    const p = new THREE.Vector3(), nr = new THREE.Vector3();
    surf(t, ang(t), p, nr);
    pts.push(p.addScaledVector(nr, lift)); nrms.push(nr);
  }
  return ribbon(pts, nrms, width, color);
}
// A band round a loft at section-number t, from angle a0 to a1.
export function band(loftGeo, { t = 0, a0 = 0, a1 = TAU, width = 0.03, lift = 0.006, steps = 24, color = 0xffffff } = {}) {
  const surf = loftGeo.userData.surf;
  const pts = [], nrms = [];
  for (let i = 0; i <= steps; i++) {
    const p = new THREE.Vector3(), nr = new THREE.Vector3();
    surf(t, a0 + (a1 - a0) * (i / steps), p, nr);
    pts.push(p.addScaledVector(nr, lift)); nrms.push(nr);
  }
  return ribbon(pts, nrms, width, color);
}
// A flat ribbon through points, each with the direction its face looks.
export function ribbon(pts, nrms, width, color = 0xffffff) {
  const pos = [], nor = [];
  const side = new THREE.Vector3(), dir = new THREE.Vector3();
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    dir.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]);
    side.crossVectors(nrms[i], dir).normalize().multiplyScalar(width / 2);
    L.push(pts[i].clone().sub(side)); R.push(pts[i].clone().add(side));
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const quad = [L[i], R[i], L[i + 1], R[i], R[i + 1], L[i + 1]];
    const ns = [nrms[i], nrms[i], nrms[i + 1], nrms[i], nrms[i + 1], nrms[i + 1]];
    // Both faces, so it shows whichever way the skin's winding went.
    for (const order of [[0, 1, 2, 3, 4, 5], [0, 2, 1, 3, 5, 4]]) {
      for (const k of order) { pos.push(quad[k].x, quad[k].y, quad[k].z); nor.push(ns[k].x, ns[k].y, ns[k].z); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return prep(g, color);
}

// --- Plate -------------------------------------------------------------------
// A flat outline given thickness, with a bevelled edge. pts: [[a, b], ...].
// plane says which way it faces: 'zy' (outline in z and y, thickness along x),
// 'xy' (thickness along z) or 'xz' (thickness along y).
export function plate(pts, thick, { bevel = 0.012, plane = 'zy', color = 0xffffff } = {}) {
  const shape = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const bv = Math.min(bevel, thick * 0.45);
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * bv, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: 1, steps: 1, curveSegments: 6 });
  g.translate(0, 0, -(thick - 2 * bv) / 2);
  if (plane === 'zy') g.rotateY(-Math.PI / 2);
  else if (plane === 'xz') g.rotateX(Math.PI / 2);
  return prep(g, color);
}

// --- Simple solids -----------------------------------------------------------
// A shape spun about the y axis. profile: [[radius, y], ...] from bottom to top.
export function lathe(profile, { n = 20, color = 0xffffff } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), n);
  faceOutward(g);
  g.computeVertexNormals();
  return prep(g, color);
}

// A strip of skin between two lines of points, for energy membranes and
// flames. uv: u runs along it, v from the first line (0) to the second (1).
export function sheet(a, b, color = 0xffffff) {
  const pos = [], uv = [];
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n - 1; i++) {
    const u0 = i / (n - 1), u1 = (i + 1) / (n - 1);
    const q = [[a[i], u0, 0], [b[i], u0, 1], [a[i + 1], u1, 0], [b[i], u0, 1], [b[i + 1], u1, 1], [a[i + 1], u1, 0]];
    for (const [p, u, v] of q) { pos.push(p[0], p[1], p[2]); uv.push(u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return prep(g, color);
}
export const box = (w, h, d, color, r = 0.02) => prep(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color);
export const cyl = (r0, r1, h, color, n = 16) => prep(new THREE.CylinderGeometry(r1, r0, h, n), color);   // r0 at the bottom
export const ball = (r, color, n = 16) => prep(new THREE.SphereGeometry(r, n, Math.max(6, n * 0.6 | 0)), color);
export const torus = (r, tube, color, n = 24, arc = TAU) => prep(new THREE.TorusGeometry(r, tube, 8, n, arc), color);

// --- Bins: pieces collected by material, then merged ---------------------------
// armor: painted plating. frame: bare joints and mechanism. glow: light.
export class Bins {
  constructor() { this.armor = []; this.frame = []; this.glow = []; }
  add(bin, geo, color, place) {
    const g = prep(geo, color);
    if (place) tf(g, place);
    this[bin].push(g);
    return g;
  }
  // The same pieces for the other side of the body.
  mirrored() {
    const out = new Bins();
    for (const bin of ['armor', 'frame', 'glow']) out[bin] = this[bin].map((g) => mirror(g));
    return out;
  }
  // The merged geometry of each bin (null where a bin is empty).
  geometries() {
    const out = {};
    for (const bin of ['armor', 'frame', 'glow']) out[bin] = this[bin].length ? mergeGeometries(this[bin]) : null;
    return out;
  }
  // A group with one mesh per bin. mats: { armor, frame, glow }.
  group(mats) {
    const group = new THREE.Group(), geos = this.geometries();
    for (const bin of ['armor', 'frame', 'glow']) {
      if (!geos[bin]) continue;
      const mesh = new THREE.Mesh(geos[bin], mats[bin]);
      mesh.name = bin;
      group.add(mesh);
    }
    return group;
  }
}
