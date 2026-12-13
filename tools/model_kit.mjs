// model_kit.mjs — the shape-making helpers for models written as numbers: a
// shell is a short list of key cross-sections, and the kit fills in the
// sections between them and writes the Forma text. tools/rival_model.mjs is
// built on it. (tools/mech_model.mjs carries its own, older copy of the same
// helpers; the two should become one.)
//
//   tube    a closed shell lofted through its key sections
//   plate   a curved armour plate: a thin skin of a tube, trimmed to an outline
//   fin     a flat blade cut to an outline, with bevelled edges
//
// Everything is in Forma's space: x to the model's right, y forward, z up.

import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---- numbers and curves -------------------------------------------------------
export const n3 = (v) => { const s = String(Math.round(v * 1000) / 1000); return s === '-0' ? '0' : s; };
export const pt = (p) => `(${p.map(n3).join(',')})`;

// A smooth curve through numbers that never overshoots them.
export function curveThrough(xs, ys) {
  const n = xs.length;
  if (n === 1) return () => ys[0];
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  const m = new Array(n);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = Math.min(1, Math.max(0, (x - xs[i]) / h[i])), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// A smooth outline through 2D points (it passes through each one); `per`
// points are added between each pair. Points marked [x, y, 'c'] stay corners.
export function smooth(points, per = 4, closed = true) {
  const n = points.length, out = [];
  const at = (i) => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    out.push([p1[0], p1[1]]);
    const hard1 = p1[2] === 'c', hard2 = p2[2] === 'c';
    for (let k = 1; k <= per; k++) {
      const t = k / (per + 1), t2 = t * t, t3 = t2 * t;
      const ta = hard1 ? [p2[0] - p1[0], p2[1] - p1[1]] : [(p2[0] - p0[0]) / 2, (p2[1] - p0[1]) / 2];
      const tb = hard2 ? [p2[0] - p1[0], p2[1] - p1[1]] : [(p3[0] - p1[0]) / 2, (p3[1] - p1[1]) / 2];
      out.push([0, 1].map((j) => (2 * t3 - 3 * t2 + 1) * p1[j] + (t3 - 2 * t2 + t) * ta[j] + (-2 * t3 + 3 * t2) * p2[j] + (t3 - t2) * tb[j]));
    }
  }
  if (!closed) out.push([points[n - 1][0], points[n - 1][1]]);
  return out;
}

// ---- cross-sections -------------------------------------------------------------
// A section is a rounded shape about (cx, cy): `out` wide towards +x and `inn`
// towards -x, `front` deep towards +y and `back` towards -y. `p` is how square
// it is (2 an ellipse, 4 nearly a box). `keel` adds a sharp ridge down the
// front, `spine` down the back, `edge` down the +x side; each has a width
// (0..1 of the half-size) it rises over.
export const FIELDS = ['cx', 'cy', 'out', 'inn', 'front', 'back', 'keel', 'spine', 'edge', 'p', 'keelW', 'spineW', 'edgeW'];
export const SIZES = ['out', 'inn', 'front', 'back', 'keel', 'spine', 'edge'];
export const BASE = { cx: 0, cy: 0, keel: 0, spine: 0, edge: 0, p: 2.6, keelW: 0.5, spineW: 0.5, edgeW: 0.5 };

// keys: rows of [z, cx, cy, out, inn, front, back, keel?, { more }?]
export function readKeys(keys, shared = {}) {
  return keys.map((k) => {
    const more = typeof k[k.length - 1] === 'object' ? k[k.length - 1] : {};
    const s = { ...BASE, ...shared, z: k[0], cx: k[1], cy: k[2], out: k[3], inn: k[4], front: k[5], back: k[6], ...more };
    if (typeof k[7] === 'number') s.keel = k[7];
    return s;
  }).sort((a, b) => a.z - b.z);
}

export function sectionPoints(s, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const th = Math.PI / 2 + (k / n) * 2 * Math.PI;      // from the front centre, anticlockwise
    const c = Math.cos(th), sn = Math.sin(th), e = 2 / s.p;
    const u = Math.abs(c) < 1e-9 ? 0 : Math.sign(c) * Math.abs(c) ** e, v = Math.abs(sn) < 1e-9 ? 0 : Math.sign(sn) * Math.abs(sn) ** e;
    let x = u * (u >= 0 ? s.out : s.inn), y = v * (v >= 0 ? s.front : s.back);
    if (v > 0) y += s.keel * Math.max(0, 1 - Math.abs(u) / s.keelW);
    if (v < 0) y -= s.spine * Math.max(0, 1 - Math.abs(u) / s.spineW);
    if (u > 0) x += s.edge * Math.max(0, 1 - Math.abs(v) / s.edgeW);
    out.push([s.cx + x, s.cy + y]);
  }
  return out;
}

// The sections of a shell: the keys and `count` more spread between them, with
// a rounded-off end where asked (capTop / capBot: how tall the rounding is).
export function stations(keys, o) {
  const zs = keys.map((k) => k.z), f = {};
  for (const name of FIELDS) f[name] = curveThrough(zs, keys.map((k) => k[name]));
  const lo = zs[0], hi = zs[zs.length - 1], step = (hi - lo) / Math.max(1, o.count - 1);
  const want = [...zs];
  for (let i = 0; i < o.count; i++) { const z = lo + i * step; if (want.every((w) => Math.abs(w - z) > step * 0.3)) want.push(z); }
  want.sort((a, b) => a - b);
  let list = want.map((z) => { const s = { z }; for (const name of FIELDS) s[name] = f[name](z); return s; });
  const cap = (end, h, dir) => [0.35, 0.65, 0.85, 0.97].map((t) => {
    const k = Math.sqrt(1 - t * t), s = { ...end, z: end.z + dir * h * t };
    for (const name of SIZES) s[name] = end[name] * k;
    return s;
  });
  if (o.capBot) list = [...cap(list[0], o.capBot, -1).reverse(), ...list];
  if (o.capTop) list = [...list, ...cap(list[list.length - 1], o.capTop, 1)];
  if (o.grow) list = list.map((s) => ({ ...s, out: Math.max(0.004, s.out + o.grow), inn: Math.max(0.004, s.inn + o.grow), front: Math.max(0.004, s.front + o.grow), back: Math.max(0.004, s.back + o.grow) }));
  if (o.extend) { list[0] = { ...list[0], z: list[0].z - o.extend }; list[list.length - 1] = { ...list[list.length - 1], z: list[list.length - 1].z + o.extend }; }
  return list;
}

// A closed shell through its keys. axis 'z' runs it upwards. axis 'y' runs it
// forwards: then a key's z is its y, cy its height, front/back are up/down and
// the keel is on top. axis 'x' runs it out to the right: z is x, cx is y, cy
// its height. `ops` is Forma text applied afterwards (' | rot(..) | move(..)').
export function tube(keys, o = {}) {
  const opt = { count: 9, n: 36, segs: 40, axis: 'z', ops: '', ...o };
  const list = stations(readKeys(keys, o), opt);
  const rows = list.map((s) => {
    let pts = sectionPoints(s, opt.n);
    if (opt.axis === 'y') { pts = pts.map(([u, v]) => [u, -v]); pts = [pts[0], ...pts.slice(1).reverse()]; }
    if (opt.axis === 'x') pts = pts.map(([u, v]) => [-v, u]);
    return `(${n3(s.z)},[${pts.map(pt).join(',')}])`;
  });
  const turn = opt.axis === 'y' ? ' | rot(-90,0,0)' : opt.axis === 'x' ? ' | rot(0,90,0)' : '';
  return `loft([${rows.join(',')}], segs=${opt.segs})${turn}${opt.ops}`;
}

// A block cut to an outline, as seen from the 'side' (outline in y,z; a..b in
// x), the 'front' (x,z; a..b in y) or the 'top' (x,y; a..b in z).
export function prism(outline, view, a, b, bevel = 0) {
  let pts = outline.map((p) => [p[0], p[1]]);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; area += pts[i][0] * q[1] - q[0] * pts[i][1]; }
  if (area < 0) pts.reverse();
  const [z0, z1] = view === 'front' ? [-b, -a] : [a, b];
  const edges = bevel ? ` | bevel(top_rim,${n3(bevel)}) | bevel(bottom_rim,${n3(bevel)})` : '';
  const turn = view === 'side' ? ' | rot(90,0,90)' : view === 'front' ? ' | rot(90,0,0)' : '';
  return `extrude2d([${pts.map(pt).join(',')}], ${n3(z0)}, ${n3(z1)})${edges}${turn}`;
}
// A flat blade: an outline with thickness and bevelled edges.
export const fin = (outline, view, a, b, bevel, ops = '') => prism(outline, view, a, b, bevel) + ops;

// A curved plate: the skin (t thick, standing `grow` proud) of the tube
// through `keys`, kept only inside the outline.
export function plate(keys, o) {
  const opt = { grow: 0.02, t: 0.05, count: 7, n: 32, segs: 36, ops: '', ...o };
  const outer = tube(keys, { ...opt, ops: '' });
  const inner = tube(keys, { ...opt, ops: '', grow: opt.grow - opt.t, extend: 0.04 });
  // The outline is nudged by a hair, each point its own way: Forma's cuts can
  // fail when an outline lands exactly on an edge of the shell.
  let k = 0;
  const hair = () => { k++; return (((k * 7919) % 13) - 6) * 0.0003; };
  const outline = opt.outline.map((p) => [p[0] + hair(), p[1] + hair()]);
  return `${outer} | cut(${inner}) | intersect(${prism(outline, opt.view, opt.a + hair(), opt.b + hair())})${opt.ops}`;
}

// ---- small fittings ---------------------------------------------------------------
export const box = (sx, sy, sz, at, bevel = 0, ops = '') => `box(${n3(sx)},${n3(sy)},${n3(sz)}, at=${Array.isArray(at[0]) ? `[${at.map(pt).join(',')}]` : pt(at)})${bevel ? ` | bevel(all,${n3(bevel)})` : ''}${ops}`;
export const cyl = (r, h, axis, at, segs = 16) => `cyl(${n3(r)},${n3(h)}, segs=${segs}, axis=${axis}, at=${Array.isArray(at[0]) ? `[${at.map(pt).join(',')}]` : pt(at)})`;
export const ball = (r, at) => `sphere(${n3(r)}) | move(${at.map(n3).join(',')})`;
export const rod = (a, b, r) => `tube([${pt(a)},${pt(b)}], r=${n3(r)})`;
// Forma's mirror keeps the original and adds its reflection.
export const mx = (code) => `${code} | mirror(x)`;
export const both = (code) => [mx(code)];
// A thruster bell of length `len`, its mouth pointing along (0, -cos, -sin) of
// `down` degrees below straight back, its throat at `at`. Returns [bell, light].
export function nozzle(at, len, r, down = 15) {
  const k = len / 0.22, w = r / 0.125;
  const prof = [[0.06 * w, 0], [0.1 * w, 0.04 * k], [0.125 * w, 0.22 * k], [0.105 * w, 0.22 * k], [0.08 * w, 0.08 * k], [0, 0.08 * k]];
  const place = ` | rot(${n3(90 + down)},0,0) | move(${at.map(n3).join(',')})`;
  return [`revolve([${prof.map(pt).join(',')}], segs=20)${place}`, `cyl(${n3(0.078 * w)},0.02, segs=20, at=(0,0,${n3(0.095 * k)}))${place}`];
}

// ---- write the source, and when asked run it through Forma -------------------
// parts: [[name, [[paint, [shape text, ...]], ...]], ...]. Every shape becomes a
// Forma part of its own, named <part>_<paint>_<n>; a model part is all of its
// shapes together. Forma is never asked to join them (its joins can fail where
// curved shells overlap), so tools/forma.mjs exports each shape and puts a
// part's shapes into one GLB, assets/models/<model>_<part>.glb.
export function writeModel({ model, header, parts, mats, exportIt }) {
  const lines = [...header, ''];
  const shapesOf = {};
  for (const [name, groups] of parts) {
    shapesOf[name] = [];
    for (const [mat, shapes] of groups) {
      if (!mats[mat]) throw new Error(`${name}: no material called ${mat}`);
      shapes.forEach((shape, i) => {
        const id = `${name}_${mat}_${i + 1}`;
        lines.push(`${id} = ${shape} | ${mats[mat]}`);
        shapesOf[name].push(id);
      });
    }
    lines.push('');
  }
  const source = join(ROOT, 'assets/models/src', `${model}.forma`);
  writeFileSync(source, lines.join('\n'));
  const count = Object.values(shapesOf).reduce((n, l) => n + l.length, 0);
  console.log(`wrote assets/models/src/${model}.forma (${Math.round(lines.join('\n').length / 1024)} KB, ${parts.length} parts, ${count} shapes)`);
  if (!exportIt) return 0;
  const wants = parts.map(([name]) => `${shapesOf[name].join('+')}=${join(ROOT, 'assets/models', `${model}_${name}.glb`)}`);
  const run = spawnSync(process.execPath, [join(ROOT, 'tools/forma.mjs'), source, '--quiet', ...wants], { stdio: 'inherit' });
  return run.status ?? 1;
}
