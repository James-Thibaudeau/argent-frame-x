// mech_model.mjs — the shape of the player's mech, written as numbers, and the
// writer of its Forma source. Run it to rewrite assets/models/src/mech.forma:
//
//   node tools/mech_model.mjs            write mech.forma
//   node tools/mech_model.mjs --export   ... and export every part's GLB with Forma
//
// The armour is curved, so most of it is lofts through many cross-sections;
// nobody should type those by hand. Here a shell is a short list of key
// sections (how wide, how deep, how sharp the ridge), and this file fills in
// the sections between them. Three kinds of piece do most of the work:
//
//   tube    a closed shell lofted through its key sections
//   plate   a curved armour plate: a thin skin of a tube, trimmed to an outline
//   fin     a flat blade cut to an outline, with bevelled edges
//
// Everything is in Forma's space: x to the mech's right, y forward, z up, the
// soles at z = SOLE. Parts with a left and a right are made for the right side.
// Each part sits where it belongs on the standing mech; the joints it turns
// about are in src/art/mech.js and must be kept in step with the numbers here.

import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---- joints (the same numbers as src/art/mech.js, in Forma's axes) ----------
const HIP = [0.4, 0, -0.55], KNEE = [0.4, 0.02, -1.72], ANKLE = [0.4, 0, -3.12], SOLE = -3.4;
const SHOULDER = [0.95, 0, 0.85], ELBOW = [1.0, 0, 0];
const WRIST = [1.0, 1.03, 0], GRIP = [1.0, 1.2, -0.01];   // GRIP is the middle of the fist: a gun's own origin goes there

// ---- materials: the game repaints these by name; the colours are for previews
const MAT = {
  grey: 'mat("armor_grey", color=(0.43,0.44,0.46), metallic=0.5, roughness=0.5)',
  light: 'mat("armor_light", color=(0.72,0.73,0.72), metallic=0.4, roughness=0.5)',
  indigo: 'mat("armor_indigo", color=(0.2,0.19,0.32), metallic=0.5, roughness=0.45)',
  orange: 'mat("armor_orange", color=(0.9,0.42,0.1), metallic=0.3, roughness=0.5)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  cyan: 'mat("glow_cyan", color=(0.16,1.2,1.85))',
  visor: 'mat("glow_visor", color=(0.4,2.6,2.0))',
};

// ---- numbers and curves -------------------------------------------------------
const n3 = (v) => { const s = String(Math.round(v * 1000) / 1000); return s === '-0' ? '0' : s; };
const pt = (p) => `(${p.map(n3).join(',')})`;

// A smooth curve through numbers that never overshoots them.
function curveThrough(xs, ys) {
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
function smooth(points, per = 4, closed = true) {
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
const FIELDS = ['cx', 'cy', 'out', 'inn', 'front', 'back', 'keel', 'spine', 'edge', 'p', 'keelW', 'spineW', 'edgeW'];
const SIZES = ['out', 'inn', 'front', 'back', 'keel', 'spine', 'edge'];
const BASE = { cx: 0, cy: 0, keel: 0, spine: 0, edge: 0, p: 2.6, keelW: 0.5, spineW: 0.5, edgeW: 0.5 };

// keys: rows of [z, cx, cy, out, inn, front, back, keel?, { more }?]
function readKeys(keys, shared = {}) {
  return keys.map((k) => {
    const more = typeof k[k.length - 1] === 'object' ? k[k.length - 1] : {};
    const s = { ...BASE, ...shared, z: k[0], cx: k[1], cy: k[2], out: k[3], inn: k[4], front: k[5], back: k[6], ...more };
    if (typeof k[7] === 'number') s.keel = k[7];
    return s;
  }).sort((a, b) => a.z - b.z);
}

function sectionPoints(s, n) {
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
function stations(keys, o) {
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
function tube(keys, o = {}) {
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
function prism(outline, view, a, b, bevel = 0) {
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
const fin = (outline, view, a, b, bevel, ops = '') => prism(outline, view, a, b, bevel) + ops;

// A curved plate: the skin (t thick, standing `grow` proud) of the tube
// through `keys`, kept only inside the outline.
function plate(keys, o) {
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
const box = (sx, sy, sz, at, bevel = 0, ops = '') => `box(${n3(sx)},${n3(sy)},${n3(sz)}, at=${Array.isArray(at[0]) ? `[${at.map(pt).join(',')}]` : pt(at)})${bevel ? ` | bevel(all,${n3(bevel)})` : ''}${ops}`;
const cyl = (r, h, axis, at, segs = 16) => `cyl(${n3(r)},${n3(h)}, segs=${segs}, axis=${axis}, at=${Array.isArray(at[0]) ? `[${at.map(pt).join(',')}]` : pt(at)})`;
const ball = (r, at) => `sphere(${n3(r)}) | move(${at.map(n3).join(',')})`;
// Bars all alike, one at each height in `zs`, lying from a to b (x, y): a row
// of fingers is three or four of these end to end.
const bars = (a, b, thick, tall, zs, bevel = 0) => box(thick, Math.hypot(b[0] - a[0], b[1] - a[1]), tall, zs.map((z) => [0, 0, z]), bevel, ` | rot(0,0,${n3(Math.atan2(a[0] - b[0], b[1] - a[1]) * 180 / Math.PI)}) | move(${n3((a[0] + b[0]) / 2)},${n3((a[1] + b[1]) / 2)},0)`);
const rod = (a, b, r) => `tube([${pt(a)},${pt(b)}], r=${n3(r)})`;
// Forma's mirror keeps the original and adds its reflection.
const mx = (code) => `${code} | mirror(x)`;
const both = (code) => [mx(code)];
// A thruster bell of length `len`, its mouth pointing along (0, -cos, -sin) of
// `down` degrees below straight back, its throat at `at`. Returns [bell, light].
function nozzle(at, len, r, down = 15) {
  const k = len / 0.22, w = r / 0.125;
  const prof = [[0.06 * w, 0], [0.1 * w, 0.04 * k], [0.125 * w, 0.22 * k], [0.105 * w, 0.22 * k], [0.08 * w, 0.08 * k], [0, 0.08 * k]];
  const place = ` | rot(${n3(90 + down)},0,0) | move(${at.map(n3).join(',')})`;
  return [`revolve([${prof.map(pt).join(',')}], segs=20)${place}`, `cyl(${n3(0.078 * w)},0.02, segs=20, at=(0,0,${n3(0.095 * k)}))${place}`];
}

// ---- the parts ----------------------------------------------------------------------
const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);

// TORSO: a narrow waist rising into a chest that comes forward to a prow.
{
  const chest = [
    [0.26, 0, 0.0, 0.26, 0.26, 0.2, 0.19, 0.03],
    [0.5, 0, 0.02, 0.42, 0.42, 0.31, 0.27, 0.13],
    [0.8, 0, 0.03, 0.57, 0.57, 0.35, 0.33, 0.25],
    [1.0, 0, 0.0, 0.52, 0.52, 0.29, 0.32, 0.13],
    [1.13, 0, -0.03, 0.36, 0.36, 0.2, 0.26, 0.03],
  ];
  const C = { p: 2.9, keelW: 0.6 };
  const pack = [
    [0.28, 0, -0.4, 0.2, 0.2, 0.14, 0.14, 0],
    [0.6, 0, -0.44, 0.36, 0.36, 0.16, 0.26, 0],
    [0.9, 0, -0.46, 0.4, 0.4, 0.16, 0.3, 0],
    [1.12, 0, -0.42, 0.26, 0.26, 0.14, 0.2, 0],
  ];
  const K = { p: 3.4, spine: 0.06, spineW: 0.5 };
  const collar = [
    [0.9, 0, -0.08, 0.34, 0.34, 0.3, 0.32, 0],
    [1.2, 0, -0.1, 0.36, 0.36, 0.3, 0.36, 0],
    [1.6, 0, -0.15, 0.4, 0.4, 0.3, 0.44, 0],
  ];
  const [bellR, lampR] = nozzle([0.2, -0.62, 0.46], 0.28, 0.14, 14);
  part('torso', [
    ['grey', [
      tube(chest, { ...C, capTop: 0.05, count: 11 }),
      tube(pack, { ...K, capTop: 0.06, capBot: 0.05 }),
      // the plates of the stomach, one over the next
      tube([[-0.02, 0, 0.1, 0.17, 0.17, 0.1, 0.1, 0.03], [0.14, 0, 0.12, 0.22, 0.22, 0.13, 0.1, 0.05]], { p: 3.4, count: 2 }),
      tube([[0.16, 0, 0.12, 0.2, 0.2, 0.12, 0.1, 0.04], [0.33, 0, 0.15, 0.27, 0.27, 0.16, 0.1, 0.07]], { p: 3.4, count: 2 }),
      ...both(box(0.1, 0.34, 0.3, [0.4, -0.3, 0.72], 0.03)),
      // the yokes the arms hang from
      mx(tube([[0.46, 0, 0.87, 0.2, 0.2, 0.17, 0.17, 0.03], [0.7, 0, 0.87, 0.21, 0.21, 0.19, 0.18, 0.04], [0.9, 0, 0.86, 0.16, 0.16, 0.15, 0.15, 0.02]], { axis: 'x', p: 3.2, count: 5, segs: 28 })),
    ]],
    ['frame', [
      tube([[-0.3, 0, 0, 0.2, 0.2, 0.17, 0.17, 0], [0.1, 0, 0, 0.24, 0.24, 0.2, 0.2, 0], [0.45, 0, 0, 0.26, 0.26, 0.22, 0.22, 0]], { p: 2.4, count: 4, segs: 24 }),
      cyl(0.27, 0.045, 'z', [[0, 0, -0.16], [0, 0, -0.08]], 24),
      cyl(0.13, 0.3, 'z', [0, 0, 1.2]),
      cyl(0.19, 0.4, 'x', [[0.74, 0, 0.85], [-0.74, 0, 0.85]], 20),
      cyl(0.11, 0.26, 'x', [[0.46, -0.62, 0.98], [-0.46, -0.62, 0.98]]),
      ...both(box(0.14, 0.2, 0.16, [0.4, -0.52, 0.96], 0.03)),
      mx(bellR),
      // the intakes under the chest plates
      ...both(box(0.2, 0.1, 0.12, [0.33, 0.27, 0.47], 0.02)),
    ]],
    ['steel', [
      cyl(0.215, 0.05, 'x', [[0.9, 0, 0.85], [-0.9, 0, 0.85]], 20),
      ...both(box(0.2, 0.012, 0.014, [[0.33, 0.325, 0.44], [0.33, 0.325, 0.47], [0.33, 0.325, 0.5]])),
      ...both(rod([0.16, -0.2, 0.06], [0.2, -0.3, 0.34], 0.03)),
    ]],
    ['indigo', [
      // the prow: the centre of the chest
      plate(chest, { ...C, grow: 0.03, t: 0.07, count: 11, view: 'front', a: 0, b: 0.9, outline: [[0, 0.32], [0.13, 0.46], [0.2, 0.8], [0.13, 1.02], [0, 1.09], [-0.13, 1.02], [-0.2, 0.8], [-0.13, 0.46]] }),
      // a tall collar behind the head
      plate(collar, { p: 2.8, grow: 0, t: 0.05, view: 'side', a: -0.7, b: 0.7, outline: [[-0.7, 1.0], [0.12, 1.0], [0.16, 1.1], [-0.02, 1.26], [-0.22, 1.46], [-0.7, 1.5]] }),
      plate(pack, { ...K, grow: 0.025, t: 0.05, view: 'front', a: -0.9, b: -0.4, outline: [[0, 0.4], [0.2, 0.55], [0.26, 0.95], [0.12, 1.14], [-0.12, 1.14], [-0.26, 0.95], [-0.2, 0.55]] }),
      ...both(plate(chest, { ...C, grow: 0.025, t: 0.05, count: 11, view: 'side', a: 0.3, b: 0.8, outline: [[-0.22, 0.42], [0.16, 0.36], [0.2, 0.5], [-0.05, 0.62], [-0.26, 0.6]] })),
    ]],
    ['light', [
      // the chest plates either side of the prow
      ...both(plate(chest, { ...C, grow: 0.03, t: 0.06, count: 11, view: 'front', a: 0.02, b: 0.9, outline: [[0.235, 0.6], [0.5, 0.56], [0.63, 0.74], [0.6, 0.95], [0.4, 1.07], [0.18, 1.06], [0.24, 0.84]] })),
      ...both(plate(pack, { ...K, grow: 0.02, t: 0.04, view: 'front', a: -0.9, b: -0.3, outline: [[0.3, 0.6], [0.4, 0.66], [0.42, 0.98], [0.3, 1.06]] })),
      tube([[0.34, 0, 0.19, 0.1, 0.1, 0.06, 0.06, 0.03], [0.46, 0, 0.27, 0.07, 0.07, 0.07, 0.07, 0.04]], { p: 3, count: 2, segs: 20 }),
    ]],
    ['visor', [
      plate(chest, { ...C, grow: 0.045, t: 0.03, count: 11, view: 'front', a: 0, b: 0.9, outline: [[0, 0.64], [0.026, 0.74], [0, 0.9], [-0.026, 0.74]] }),
    ]],
    ['cyan', [
      mx(lampR),
      ...both(box(0.03, 0.24, 0.02, [0.455, -0.3, 0.82])),
      ...both(box(0.03, 0.24, 0.02, [0.455, -0.3, 0.76])),
    ]],
    ['orange', [
      ...both(plate(chest, { ...C, grow: 0.04, t: 0.03, count: 11, view: 'front', a: 0.02, b: 0.9, outline: [[0.5, 0.82], [0.58, 0.8], [0.57, 0.9], [0.5, 0.94]] })),
    ]],
  ]);
}

// PELVIS: a small hip block hung with skirts that taper to points.
{
  const S = { p: 2.8 };
  const hipR = [
    [-0.18, 0.4, 0.0, 0.3, 0.34, 0.32, 0.3, 0.02],
    [-0.55, 0.42, 0.02, 0.36, 0.38, 0.4, 0.34, 0.04],
    [-1.0, 0.42, 0.04, 0.33, 0.34, 0.37, 0.3, 0.03],
    [-1.4, 0.42, 0.04, 0.28, 0.3, 0.3, 0.26, 0.02],
  ];
  const cod = [
    [-1.06, 0, 0.2, 0.03, 0.03, 0.03, 0.03, 0.01],
    [-0.6, 0, 0.25, 0.13, 0.13, 0.12, 0.12, 0.07],
    [-0.22, 0, 0.2, 0.17, 0.17, 0.1, 0.1, 0.05],
  ];
  const tail = [
    [-0.95, 0, -0.2, 0.04, 0.04, 0.03, 0.03, 0],
    [-0.55, 0, -0.24, 0.15, 0.15, 0.1, 0.1, 0],
    [-0.22, 0, -0.2, 0.2, 0.2, 0.1, 0.1, 0],
  ];
  const [bell, lamp] = nozzle([0, -0.3, -0.5], 0.16, 0.085, 35);
  part('pelvis', [
    ['frame', [
      tube([[-0.86, 0, 0, 0.12, 0.12, 0.16, 0.16, 0], [-0.5, 0, 0, 0.26, 0.26, 0.2, 0.2, 0], [-0.2, 0, 0, 0.3, 0.3, 0.22, 0.2, 0]], { p: 3, count: 5, segs: 24 }),
      ball(0.2, HIP), ball(0.2, [-HIP[0], HIP[1], HIP[2]]),
      cyl(0.12, 1.0, 'x', [0, 0, HIP[2]]),
      bell,
    ]],
    ['steel', [cyl(0.15, 0.04, 'x', [[0.62, 0, HIP[2]], [-0.62, 0, HIP[2]]], 20)]],
    ['grey', [
      tube([[-0.32, 0, 0.0, 0.36, 0.36, 0.27, 0.25, 0.04], [-0.16, 0, 0.0, 0.33, 0.33, 0.25, 0.23, 0.03]], { p: 3.4, count: 2 }),
      ...both(plate(hipR, { ...S, t: 0.05, view: 'front', a: 0.05, b: 0.7, outline: smooth([[0.14, -0.3, 'c'], [0.62, -0.3, 'c'], [0.68, -0.62], [0.56, -0.98, 'c'], [0.38, -0.86], [0.18, -0.56]], 2) })),
      ...both(plate(hipR, { ...S, t: 0.05, view: 'front', a: -0.7, b: -0.05, outline: smooth([[0.12, -0.3, 'c'], [0.6, -0.3, 'c'], [0.64, -0.62], [0.44, -1.02, 'c'], [0.2, -0.68]], 2) })),
    ]],
    ['indigo', [
      tube(cod, { p: 2.6, keelW: 0.6 }),
      tube(tail, { p: 2.6, spine: 0.04 }),
      // the side skirts: long, to a point over the thigh
      ...both(plate(hipR, { ...S, grow: 0.03, t: 0.055, view: 'side', a: 0.42, b: 1.0, outline: smooth([[-0.27, -0.26, 'c'], [0.25, -0.26, 'c'], [0.3, -0.6], [0.14, -1.1], [-0.02, -1.36, 'c'], [-0.2, -0.86]], 2) })),
    ]],
    ['light', [
      plate(cod, { p: 2.6, keelW: 0.6, grow: 0.015, t: 0.03, view: 'front', a: 0.1, b: 0.6, outline: [[0, -0.34], [0.07, -0.42], [0, -0.84], [-0.07, -0.42]] }),
      ...both(plate(hipR, { ...S, grow: 0.045, t: 0.03, view: 'side', a: 0.42, b: 1.0, outline: [[-0.1, -0.36], [0.14, -0.36], [0.16, -0.6], [0.02, -1.0], [-0.08, -0.7]] })),
    ]],
    ['orange', [
      ...both(plate(hipR, { ...S, grow: 0.035, t: 0.03, view: 'front', a: 0.05, b: 0.7, outline: [[0.3, -0.36], [0.46, -0.36], [0.46, -0.41], [0.3, -0.41]] })),
    ]],
    ['cyan', [lamp, box(0.16, 0.02, 0.025, [0, 0.262, -0.24])]],
  ]);
}

// HEAD: a narrow helm with a V visor, a long crest and swept antennae.
{
  const helm = [
    [1.27, 0, 0.02, 0.11, 0.11, 0.13, 0.14, 0.03],
    [1.42, 0, 0.03, 0.18, 0.18, 0.2, 0.22, 0.07],
    [1.55, 0, 0.0, 0.19, 0.19, 0.2, 0.26, 0.05],
    [1.66, 0, -0.06, 0.13, 0.13, 0.13, 0.23, 0.02],
    [1.86, 0, -0.1, 0.1, 0.1, 0.1, 0.2, 0.02],
  ];
  const H = { p: 2.8, keelW: 0.6 };
  const helmKeys = helm.slice(0, 4);
  part('head', [
    ['grey', [tube(helmKeys, { ...H, capTop: 0.05, count: 8 })]],
    ['frame', [
      cyl(0.1, 0.16, 'z', [0, 0, 1.24]), ...both(box(0.03, 0.05, 0.012, [[0.05, 0.17, 1.3], [0.05, 0.165, 1.325]])),
      // the dark slot the visor sits in
      plate(helm, { ...H, grow: 0.006, t: 0.03, view: 'front', a: 0, b: 0.5, outline: [[0, 1.435], [0.185, 1.5], [0.23, 1.6], [0.19, 1.61], [0, 1.535], [-0.19, 1.61], [-0.23, 1.6], [-0.185, 1.5]] }),
    ]],
    ['light', [
      // the chin
      tube([[1.25, 0, 0.14, 0.05, 0.05, 0.05, 0.06, 0.03], [1.36, 0, 0.17, 0.1, 0.1, 0.1, 0.08, 0.06], [1.46, 0, 0.16, 0.12, 0.12, 0.1, 0.08, 0.05]], { p: 2.6, count: 4, segs: 24 }),
      // antennae sweeping back from the temples
      fin(smooth([[0.06, 1.5, 'c'], [-0.06, 1.63], [-0.44, 1.84], [-0.86, 1.98, 'c'], [-0.5, 1.72], [-0.3, 1.52]], 2), 'side', 0.2, 0.235, 0.012, ' | rot(0,0,-9)'),
      fin(smooth([[0.06, 1.5, 'c'], [-0.06, 1.63], [-0.44, 1.84], [-0.86, 1.98, 'c'], [-0.5, 1.72], [-0.3, 1.52]], 2), 'side', -0.235, -0.2, 0.012, ' | rot(0,0,9)'),
    ]],
    ['indigo', [
      // the brow, and a crest from it running back
      plate(helm, { ...H, grow: 0.03, t: 0.05, view: 'front', a: -0.05, b: 0.5, outline: [[0, 1.535], [0.23, 1.61], [0.21, 1.72], [0.08, 1.8], [-0.08, 1.8], [-0.21, 1.72], [-0.23, 1.61]] }),
      fin(smooth([[0.24, 1.6, 'c'], [0.14, 1.74], [-0.2, 1.93], [-0.8, 2.16, 'c'], [-0.46, 1.86], [-0.22, 1.64, 'c']], 2), 'side', -0.03, 0.03, 0.02),
      ...both(plate(helm, { ...H, grow: 0.028, t: 0.045, view: 'side', a: 0.08, b: 0.4, outline: [[0.17, 1.3], [0.2, 1.44], [-0.04, 1.5], [-0.24, 1.44], [-0.12, 1.3]] })),
    ]],
    ['visor', [
      plate(helm, { ...H, grow: 0.012, t: 0.03, view: 'front', a: 0, b: 0.5, outline: [[0, 1.47], [0.165, 1.53], [0.205, 1.582], [0.185, 1.588], [0, 1.506], [-0.185, 1.588], [-0.205, 1.582], [-0.165, 1.53]] }),
    ]],
    ['cyan', [box(0.05, 0.02, 0.07, [0, -0.27, 1.5])]],
    ['orange', [fin([[-0.56, 2.035], [-0.74, 2.12], [-0.62, 2.02]], 'side', -0.034, 0.034, 0)]],
  ]);
}

// UPPER ARM: a slim arm under a pauldron that sweeps up and out to a point.
{
  const dome = [
    [0.54, 1.12, 0, 0.32, 0.3, 0.32, 0.34, 0],
    [0.8, 1.14, 0, 0.42, 0.34, 0.38, 0.4, 0],
    [1.04, 1.12, 0, 0.38, 0.32, 0.33, 0.36, 0],
    [1.2, 1.08, 0, 0.26, 0.24, 0.22, 0.26, 0],
  ];
  const D = { p: 2.7, edge: 0.05, edgeW: 0.6 };
  // the outer shield leans away from the body as it rises
  const shield = [
    [0.5, 1.16, 0, 0.42, 0.3, 0.38, 0.4, 0],
    [0.85, 1.2, 0, 0.48, 0.3, 0.42, 0.44, 0],
    [1.2, 1.3, -0.02, 0.42, 0.3, 0.34, 0.38, 0],
    [1.5, 1.44, -0.06, 0.28, 0.3, 0.2, 0.26, 0],
    [1.75, 1.6, -0.1, 0.16, 0.3, 0.1, 0.14, 0],
  ];
  const SH = { p: 2.7, edge: 0.07, edgeW: 0.5 };
  part('upper', [
    ['frame', [
      tube([[-0.04, 1.0, 0, 0.12, 0.12, 0.12, 0.12, 0], [0.8, 0.98, 0, 0.13, 0.13, 0.13, 0.13, 0]], { p: 2.2, count: 2, segs: 20 }),
      cyl(0.155, 0.32, 'x', ELBOW, 20),
    ]],
    ['steel', [cyl(0.1, 0.37, 'x', ELBOW), rod([1.0, -0.14, 0.5], [1.0, -0.12, 0.08], 0.03)]],
    ['grey', [
      tube(dome, { ...D, capTop: 0.09 }) + ` | cut(sphere(0.27) | scale(1,1,0.7) | move(1.08,0,0.5))`,
      tube([[0.12, 1.0, 0, 0.15, 0.14, 0.16, 0.15, 0.02], [0.36, 1.01, 0.01, 0.19, 0.16, 0.19, 0.17, 0.03], [0.62, 1.0, 0, 0.16, 0.15, 0.16, 0.16, 0.02]], { p: 2.8, edge: 0.03, count: 6, segs: 32 }),
    ]],
    ['indigo', [
      plate(shield, { ...SH, grow: 0, t: 0.055, count: 9, view: 'front', a: -0.7, b: 0.7, outline: smooth([[1.3, 0.62, 'c'], [1.58, 0.74], [1.69, 1.02], [1.74, 1.4], [1.86, 1.86, 'c'], [1.5, 1.52], [1.22, 1.3], [1.02, 1.24, 'c'], [1.2, 0.98]], 2) }),
    ]],
    ['light', [
      plate(dome, { ...D, grow: 0.025, t: 0.045, capTop: 0.09, view: 'side', a: 0.9, b: 1.7, outline: smooth([[0.1, 0.6, 'c'], [0.34, 0.66], [0.36, 0.86], [0.2, 1.08], [0.0, 1.2, 'c'], [0.06, 0.9]], 2) }),
      plate(dome, { ...D, grow: 0.025, t: 0.045, capTop: 0.09, view: 'side', a: 0.9, b: 1.7, outline: smooth([[-0.12, 0.6, 'c'], [-0.36, 0.66], [-0.38, 0.9], [-0.22, 1.1], [-0.04, 1.2, 'c'], [-0.08, 0.9]], 2) }),
    ]],
    ['cyan', [plate(dome, { ...D, grow: 0.03, t: 0.03, view: 'front', a: 0, b: 0.6, outline: [[0.98, 0.665], [1.26, 0.61], [1.265, 0.632], [0.985, 0.687]] })]],
    ['orange', [plate(shield, { ...SH, grow: 0.012, t: 0.03, count: 9, view: 'front', a: -0.7, b: 0.7, outline: [[1.705, 1.5], [1.78, 1.72], [1.62, 1.58]] })]],
  ]);
}

// FOREARM: runs forward from the elbow to the wrist, armour and nothing else;
// a guard down its outside ends in a spike behind the elbow.
{
  const fore = [
    [-0.14, 1.0, 0, 0.14, 0.13, 0.14, 0.14, 0.01],
    [0.25, 1.01, 0, 0.175, 0.15, 0.165, 0.165, 0.03],
    [0.7, 1.0, 0, 0.15, 0.13, 0.14, 0.13, 0.02],
    [0.98, 1.0, 0, 0.12, 0.115, 0.115, 0.115, 0.01],
  ];
  const guard = [
    [-0.7, 1.02, 0.02, 0.12, 0.12, 0.1, 0.1, 0],
    [-0.14, 1.0, 0, 0.15, 0.13, 0.15, 0.15, 0],
    [0.25, 1.01, 0, 0.185, 0.15, 0.175, 0.175, 0],
    [0.7, 1.0, 0, 0.16, 0.13, 0.15, 0.14, 0],
    [1.0, 1.0, 0, 0.13, 0.12, 0.13, 0.13, 0],
  ];
  const F = { p: 2.5, axis: 'y', edge: 0.05, edgeW: 0.6 };
  part('fore', [
    ['frame', [
      tube([[-0.1, 1.0, 0, 0.1, 0.1, 0.1, 0.1, 0], [1.04, 1.0, 0, 0.095, 0.095, 0.095, 0.095, 0]], { p: 2.2, axis: 'y', count: 2, segs: 20 }),
    ]],
    ['steel', [cyl(0.115, 0.05, 'y', [1.0, 1.02, 0], 20)]],
    ['grey', [tube(fore, { ...F, capBot: 0.06, count: 8 })]],
    ['indigo', [
      plate(guard, { ...F, grow: 0.03, t: 0.055, count: 9, view: 'side', a: 1.02, b: 1.5, outline: smooth([[-0.68, 0.03, 'c'], [-0.1, -0.17], [0.6, -0.15], [0.98, -0.02, 'c'], [0.6, 0.15], [-0.1, 0.17]], 2) }),
    ]],
    ['light', [
      plate(guard, { ...F, grow: 0.03, t: 0.045, count: 9, view: 'top', a: -0.5, b: 0, outline: [[0.9, 0.2], [1.1, 0.2], [1.12, 0.6], [1.0, 0.92], [0.9, 0.6]] }),
    ]],
    ['cyan', [plate(guard, { ...F, grow: 0.045, t: 0.03, count: 9, view: 'side', a: 1.02, b: 1.5, outline: [[0.0, -0.015], [0.55, -0.015], [0.7, 0], [0.55, 0.015], [0.0, 0.015]] })]],
    ['orange', [plate(guard, { ...F, grow: 0.04, t: 0.03, count: 9, view: 'side', a: 1.02, b: 1.5, outline: [[-0.4, -0.025], [-0.24, -0.075], [-0.2, 0.09], [-0.36, 0.06]] })]],
  ]);
}

// HAND: turns on the wrist. The palm is on the outside, and the fingers go
// round the front of whatever it holds and back along the inside, the thumb
// over them. What it holds stands upright through the fist at GRIP. With
// nothing in it, it is a loosely closed hand.
{
  const [gx, gy, gz] = GRIP;
  const at = (x, y) => [gx + x, gy + y];
  const rows = [0.096, 0.032, -0.032, -0.096].map((z) => gz + z);
  // the joints of a finger, from its knuckle to its tip
  const J1 = at(0.1, 0.085), J2 = at(0.04, 0.125), J3 = at(-0.05, 0.1), J4 = at(-0.078, 0.01), J5 = at(-0.05, -0.045);
  const pins = (j, r) => cyl(r, 0.05, 'z', rows.map((z) => [...j, z]), 12);
  part('hand', [
    ['frame', [
      cyl(0.08, 0.14, 'y', [WRIST[0], WRIST[1] + 0.02, WRIST[2]], 18),
      // the palm, and the heel of the hand behind the grip
      prism([[gy - 0.13, -0.09], [gy - 0.13, 0.08], [gy - 0.04, 0.13], [gy + 0.1, 0.125], [gy + 0.115, 0], [gy + 0.09, -0.14], [gy - 0.06, -0.135]], 'side', gx + 0.046, gx + 0.115, 0.018),
      box(0.13, 0.085, 0.19, [gx + 0.03, gy - 0.095, gz], 0.025),
      bars(J2, J3, 0.05, 0.056, rows, 0.01), bars(J4, J5, 0.042, 0.052, rows, 0.01),
      bars(at(0.0, -0.1), at(-0.095, -0.065), 0.055, 0.06, [gz + 0.07], 0.012),
    ]],
    ['steel', [
      pins(J1, 0.034), pins(J2, 0.031), pins(J3, 0.03), pins(J4, 0.027),
      bars(J1, J2, 0.054, 0.058, rows, 0.012), bars(J3, J4, 0.046, 0.054, rows, 0.01),
      bars(at(-0.09, -0.075), at(-0.118, 0.035), 0.045, 0.056, [gz + 0.07], 0.012),
      cyl(0.095, 0.03, 'y', [WRIST[0], WRIST[1] + 0.005, WRIST[2]], 20),
    ]],
    ['light', [
      // the back of the hand: a shell with a ridge down it
      tube([[gy - 0.14, gx + 0.1, gz, 0.02, 0.03, 0.07, 0.07, 0], [gy - 0.02, gx + 0.1, gz, 0.035, 0.03, 0.125, 0.125, 0], [gy + 0.08, gx + 0.1, gz, 0.032, 0.03, 0.135, 0.135, 0], [gy + 0.15, gx + 0.1, gz, 0.015, 0.02, 0.1, 0.1, 0]], { p: 3, axis: 'y', edge: 0.018, edgeW: 0.5, count: 7, segs: 28 }),
    ]],
    ['indigo', [box(0.016, 0.07, 0.048, rows.map((z) => [gx + 0.102, gy + 0.128, z]), 0.006)]],
  ]);
}

// THE GUNS, each held in a hand: modelled about the grip at the origin, the
// way it points along +y, its bore BORE above the middle of the fist. The
// stock runs back over the forearm, so nothing behind the hand may come lower
// than about z = 0.27, which also clears the forearm's guard when the left
// hand rolls over for the blade. Both hands carry the same gun; the muzzles are MUZZLE
// in src/art/mech.js.
const BORE = 0.25;
// Something held upright in the fist, raked a little.
const grip = fin([[-0.075, 0.2], [0.06, 0.2], [0.028, -0.16], [0.03, -0.2], [-0.085, -0.2], [-0.07, -0.16]], 'side', -0.036, 0.036, 0.014);

// RIFLE: the pulse rifle of the start-screen picture: a long rifle with a
// magazine ahead of the grip, a scope, a vented shroud and a slim muzzle.
{
  const shroud = [
    [0.74, 0, BORE, 0.075, 0.075, 0.09, 0.1, 0.01],
    [0.92, 0, BORE, 0.1, 0.1, 0.12, 0.135, 0.03],
    [1.45, 0, BORE, 0.088, 0.088, 0.1, 0.115, 0.025],
    [1.8, 0, BORE, 0.055, 0.055, 0.062, 0.065, 0.01],
  ];
  const S = { axis: 'y', p: 3, keelW: 0.6 };
  part('rifle', [
    ['frame', [
      grip,
      // receiver
      fin([[-0.26, 0.33], [-0.2, 0.2], [-0.12, 0.135], [0.08, 0.122], [0.2, 0.135], [0.3, 0.105], [0.66, 0.105], [0.88, 0.14], [0.92, 0.19], [0.92, 0.34], [0.78, 0.385], [-0.12, 0.385]], 'side', -0.076, 0.076, 0.026),
      // stock: a bar over the forearm down to the butt
      fin([[-0.1, 0.37], [-0.46, 0.38], [-0.73, 0.425], [-0.77, 0.41], [-0.76, 0.29], [-0.66, 0.28], [-0.3, 0.262], [-0.14, 0.22]], 'side', -0.048, 0.048, 0.016),
      tube(shroud, { ...S, count: 7, segs: 32 }),
      cyl(0.04, 0.6, 'y', [0, 1.9, BORE], 16),
      cyl(0.062, 0.2, 'y', [0, 2.14, BORE], 16),
      // scope
      tube([[-0.04, 0, 0.49, 0.05, 0.05, 0.05, 0.05, 0], [0.14, 0, 0.49, 0.042, 0.042, 0.042, 0.042, 0], [0.34, 0, 0.49, 0.068, 0.068, 0.068, 0.068, 0], [0.5, 0, 0.49, 0.068, 0.068, 0.068, 0.068, 0]], { axis: 'y', p: 2.2, count: 5, segs: 24 }),
      box(0.05, 0.08, 0.09, [[0, 0.08, 0.41], [0, 0.38, 0.4]], 0.01),
    ]],
    ['steel', [
      cyl(0.05, 0.03, 'y', [[0, 1.86, BORE], [0, 1.92, BORE]], 16),
      cyl(0.071, 0.022, 'y', [[0, 2.06, BORE], [0, 2.12, BORE], [0, 2.18, BORE]], 16),
      cyl(0.05, 0.06, 'y', [0, 2.27, BORE], 16),
      // the bolt's slide, and the vents down the shroud
      box(0.162, 0.34, 0.034, [0, 0.36, 0.335], 0.008),
      box(0.196, 0.1, 0.018, [[0, 1.0, 0.258], [0, 1.14, 0.258], [0, 1.28, 0.258]]),
      fin([[-0.69, 0.425], [-0.78, 0.435], [-0.795, 0.285], [-0.71, 0.276]], 'side', -0.057, 0.057, 0.012),
    ]],
    ['indigo', [
      // curved plates over the shroud, and the cheek of the stock
      plate(shroud, { ...S, grow: 0.018, t: 0.035, count: 7, view: 'side', a: -0.2, b: 0.2, outline: [[0.8, 0.285], [0.94, 0.28], [1.5, 0.285], [1.74, 0.31], [1.5, 0.46], [0.84, 0.46]] }),
      fin([[-0.2, 0.37], [-0.32, 0.41], [-0.56, 0.425], [-0.66, 0.395], [-0.46, 0.325], [-0.24, 0.315]], 'side', -0.06, 0.06, 0.02),
    ]],
    ['grey', [
      // magazine, swept forward
      fin(smooth([[0.36, 0.15, 'c'], [0.58, 0.15, 'c'], [0.61, -0.02], [0.68, -0.2, 'c'], [0.5, -0.25, 'c'], [0.42, -0.05]], 2), 'side', -0.05, 0.05, 0.016),
      // the receiver's side plates
      fin([[-0.1, 0.31], [0.0, 0.19], [0.32, 0.165], [0.42, 0.25], [0.18, 0.305]], 'side', -0.088, 0.088, 0.012),
      plate(shroud, { ...S, grow: 0.014, t: 0.03, count: 7, view: 'side', a: -0.2, b: 0.2, outline: [[0.8, 0.215], [0.96, 0.232], [1.5, 0.228], [1.68, 0.2], [1.46, 0.05], [0.88, 0.05]] }),
    ]],
    ['cyan', [
      cyl(0.054, 0.012, 'y', [0, 0.502, 0.49], 18),
      box(0.164, 0.2, 0.016, [0, 0.66, 0.25]),
      box(0.106, 0.016, 0.07, [0, 0.52, 0.06]),
      cyl(0.026, 0.014, 'y', [0, 2.298, BORE], 12),
    ]],
    ['orange', [fin([[0.498, -0.222], [0.672, -0.172], [0.68, -0.204], [0.494, -0.254]], 'side', -0.053, 0.053, 0)]],
  ]);
}

// LANCE: the beam rifle of the lance array: a slim body drawn out into two
// long blades, one over the other, with the beam's light running between them.
{
  const hull = [
    [-0.34, 0, 0.3, 0.03, 0.03, 0.035, 0.035, 0.005],
    [-0.06, 0, 0.265, 0.06, 0.06, 0.08, 0.085, 0.02],
    [0.42, 0, BORE, 0.088, 0.088, 0.115, 0.12, 0.04],
    [0.86, 0, BORE, 0.076, 0.076, 0.11, 0.11, 0.035],
    [1.2, 0, BORE, 0.05, 0.05, 0.08, 0.08, 0.015],
  ];
  const H = { axis: 'y', p: 2.6, keelW: 0.6 };
  const over = smooth([[0.62, 0.335, 'c'], [0.8, 0.41], [1.3, 0.42], [2.2, 0.36], [2.9, 0.282, 'c'], [2.1, 0.288], [1.0, 0.295, 'c']], 2);
  const under = smooth([[0.66, 0.165, 'c'], [0.84, 0.09], [1.3, 0.08], [2.0, 0.145], [2.62, 0.215, 'c'], [2.0, 0.212], [1.0, 0.205, 'c']], 2);
  part('lance', [
    ['frame', [
      grip,
      tube(hull, { ...H, count: 8, segs: 32 }),
      fin([[-0.1, 0.34], [-0.46, 0.375], [-0.74, 0.375], [-0.72, 0.29], [-0.46, 0.28], [-0.14, 0.21]], 'side', -0.034, 0.034, 0.014),
      cyl(0.026, 1.7, 'y', [0, 1.95, BORE], 14),
      // the cell that feeds it
      cyl(0.105, 0.13, 'x', [0, 0.44, 0.07], 24),
    ]],
    ['steel', [
      cyl(0.085, 0.03, 'y', [[0, 1.14, BORE], [0, 1.26, BORE]], 20),
      box(0.034, 0.05, 0.16, [[0, 1.62, BORE], [0, 2.08, BORE]], 0.01),
      cyl(0.07, 0.15, 'x', [0, 0.44, 0.07], 20),
    ]],
    ['indigo', [
      plate(hull, { ...H, grow: 0.02, t: 0.04, count: 8, view: 'side', a: -0.2, b: 0.2, outline: smooth([[-0.3, 0.31, 'c'], [0.1, 0.25], [0.6, 0.24], [1.14, 0.29, 'c'], [0.9, 0.46, 'c'], [-0.2, 0.46, 'c']], 2) }),
      // a fin swept back over the stock
      fin(smooth([[0.34, 0.38, 'c'], [-0.1, 0.43], [-0.68, 0.57, 'c'], [-0.4, 0.43], [-0.2, 0.34, 'c']], 2), 'side', -0.018, 0.018, 0.012),
    ]],
    ['grey', [
      fin(over, 'side', -0.036, 0.036, 0.02),
      fin(under, 'side', -0.032, 0.032, 0.018),
      fin([[-0.52, 0.385], [-0.74, 0.4], [-0.79, 0.29], [-0.69, 0.278]], 'side', -0.042, 0.042, 0.012),
    ]],
    ['light', [
      fin(smooth([[0.86, 0.37, 'c'], [1.3, 0.385], [2.1, 0.342, 'c'], [1.3, 0.33], [0.9, 0.335, 'c']], 2), 'side', -0.043, 0.043, 0.008),
      fin(smooth([[0.9, 0.14, 'c'], [1.3, 0.12], [1.9, 0.165, 'c'], [1.3, 0.165], [0.94, 0.17, 'c']], 2), 'side', -0.039, 0.039, 0.008),
    ]],
    ['cyan', [
      box(0.02, 1.5, 0.056, [0, 1.98, BORE]),
      cyl(0.066, 0.05, 'y', [0, 1.2, BORE], 20),
      cyl(0.04, 0.16, 'x', [0, 0.44, 0.07], 16),
      box(0.19, 0.3, 0.014, [0, 0.5, 0.232]),
      cyl(0.034, 0.02, 'y', [0, 2.79, BORE], 12),
    ]],
    ['orange', [fin([[-0.44, 0.492], [-0.67, 0.566], [-0.52, 0.492]], 'side', -0.022, 0.022, 0)]],
  ]);
}

// THIGH: full at the top, narrowing to the knee, a ridge down the front.
{
  const thigh = [
    [-1.64, 0.4, 0.03, 0.15, 0.145, 0.16, 0.14, 0.03],
    [-1.3, 0.41, 0.03, 0.2, 0.17, 0.22, 0.17, 0.05],
    [-0.92, 0.42, 0.02, 0.25, 0.2, 0.27, 0.2, 0.05],
    [-0.64, 0.41, 0.0, 0.2, 0.18, 0.2, 0.17, 0.02],
  ];
  const T = { p: 2.8, keelW: 0.5 };
  part('thigh', [
    ['frame', [
      tube([[-1.76, 0.4, 0.02, 0.12, 0.12, 0.12, 0.12, 0], [-0.5, 0.4, 0, 0.14, 0.14, 0.14, 0.14, 0]], { p: 2.2, count: 2, segs: 20 }),
      cyl(0.17, 0.36, 'x', KNEE, 20),
    ]],
    ['steel', [cyl(0.105, 0.42, 'x', KNEE), rod([0.4, -0.2, -0.86], [0.4, -0.17, -1.56], 0.035), rod([0.4, -0.215, -0.86], [0.4, -0.2, -1.2], 0.05)]],
    ['grey', [tube(thigh, { ...T, capTop: 0.1, count: 9 }) + ` | cut(${box(0.2, 0.3, 0.62, [0.4, -0.3, -1.2], 0.04)})`]],
    ['indigo', [
      plate(thigh, { ...T, grow: 0.028, t: 0.05, capTop: 0.1, view: 'side', a: 0.44, b: 0.9, outline: smooth([[-0.15, -0.68, 'c'], [0.19, -0.62, 'c'], [0.25, -0.95], [0.14, -1.42], [0.02, -1.62, 'c'], [-0.11, -1.2]], 2) }),
      plate(thigh, { ...T, grow: 0.024, t: 0.045, capTop: 0.1, view: 'side', a: 0, b: 0.36, outline: smooth([[-0.13, -0.74, 'c'], [0.14, -0.72, 'c'], [0.18, -1.0], [0.04, -1.5, 'c'], [-0.1, -1.1]], 2) }),
    ]],
    ['light', [
      plate(thigh, { ...T, grow: 0.022, t: 0.045, capTop: 0.1, view: 'front', a: 0.08, b: 0.6, outline: smooth([[0.31, -0.7, 'c'], [0.5, -0.68, 'c'], [0.55, -0.98], [0.43, -1.5, 'c'], [0.29, -1.08]], 2) }),
    ]],
    ['orange', [plate(thigh, { ...T, grow: 0.04, t: 0.03, capTop: 0.1, view: 'side', a: 0.44, b: 0.9, outline: [[0.0, -0.8], [0.13, -0.78], [0.14, -0.83], [0.0, -0.85]] })]],
    ['cyan', [plate(thigh, { ...T, grow: 0.04, t: 0.03, capTop: 0.1, view: 'side', a: 0.44, b: 0.9, outline: [[0.02, -0.95], [0.05, -0.95], [0.03, -1.4], [0.015, -1.4]] })]],
  ]);
}

// SHIN: a blade down the front, a calf that swells for its thruster, a
// slender ankle; the knee guard rises to a point above the knee.
{
  const shin = [
    [-3.06, 0.4, -0.01, 0.12, 0.12, 0.13, 0.12, 0.03],
    [-2.8, 0.4, -0.02, 0.15, 0.14, 0.15, 0.18, 0.05],
    [-2.4, 0.4, -0.01, 0.21, 0.19, 0.2, 0.31, 0.08],
    [-2.1, 0.4, 0.0, 0.22, 0.2, 0.24, 0.3, 0.08],
    [-1.8, 0.4, 0.02, 0.17, 0.16, 0.2, 0.16, 0.04],
  ];
  const N = { p: 2.7, keelW: 0.5 };
  const guard = [
    [-2.3, 0.4, 0.02, 0.2, 0.2, 0.24, 0.2, 0.06],
    [-1.76, 0.4, 0.05, 0.22, 0.22, 0.31, 0.2, 0.08],
    [-1.2, 0.4, 0.03, 0.14, 0.14, 0.2, 0.2, 0.04],
  ];
  const [bell, lamp] = nozzle([0.4, -0.27, -2.2], 0.24, 0.13, 20);
  const calf = smooth([[0.0, -1.9, 'c'], [0.1, -2.0], [0.08, -2.5], [-0.06, -2.98, 'c'], [-0.3, -2.62], [-0.36, -2.16], [-0.24, -1.94, 'c']], 2);
  part('shin', [
    ['frame', [
      tube([[-3.16, 0.4, 0, 0.1, 0.1, 0.1, 0.1, 0], [-1.7, 0.4, 0.02, 0.12, 0.12, 0.12, 0.12, 0]], { p: 2.2, count: 2, segs: 20 }),
      bell,
      box(0.03, 0.26, 0.3, [0.605, -0.16, -2.22]),
    ]],
    ['steel', [box(0.04, 0.24, 0.018, [[0.61, -0.16, -2.12], [0.61, -0.16, -2.18], [0.61, -0.16, -2.24], [0.61, -0.16, -2.3]]), rod([0.4, -0.16, -2.86], [0.4, -0.13, -3.1], 0.028)]],
    ['grey', [tube(shin, { ...N, count: 11 })]],
    ['indigo', [
      plate(shin, { ...N, grow: 0.026, t: 0.05, count: 11, view: 'side', a: 0.44, b: 0.9, outline: calf }),
      plate(shin, { ...N, grow: 0.026, t: 0.05, count: 11, view: 'side', a: -0.1, b: 0.36, outline: calf }),
      // a flared cuff over the ankle
      tube([[-3.12, 0.4, 0, 0.17, 0.165, 0.19, 0.16, 0.03], [-2.94, 0.4, -0.01, 0.135, 0.13, 0.14, 0.13, 0.03]], { p: 3, count: 3, segs: 32 }),
    ]],
    ['light', [
      plate(guard, { p: 2.6, keelW: 0.6, grow: 0, t: 0.055, view: 'front', a: 0.08, b: 0.7, outline: smooth([[0.4, -1.26, 'c'], [0.55, -1.6], [0.585, -1.96], [0.4, -2.24, 'c'], [0.215, -1.96], [0.25, -1.6]], 2) }),
      plate(shin, { ...N, grow: 0.02, t: 0.04, count: 11, view: 'front', a: 0.02, b: 0.6, outline: [[0.4, -2.3], [0.46, -2.5], [0.4, -3.0], [0.34, -2.5]] }),
    ]],
    ['cyan', [lamp, plate(shin, { ...N, grow: 0.04, t: 0.03, count: 11, view: 'side', a: 0.44, b: 0.9, outline: [[-0.26, -2.2], [-0.23, -2.2], [-0.1, -2.76], [-0.13, -2.76]] })]],
    ['orange', [plate(guard, { p: 2.6, keelW: 0.6, grow: 0.012, t: 0.03, view: 'front', a: 0.08, b: 0.7, outline: [[0.4, -1.3], [0.46, -1.46], [0.34, -1.46]] })]],
  ]);
}

// FOOT: a long pointed toe and a real heel.
{
  const F = { axis: 'y', p: 3, keelW: 0.6 };
  const up = (cz) => cz - SOLE;
  const foot = [
    [-0.32, 0.4, -3.3, 0.12, 0.12, 0.1, up(-3.3), 0.01],
    [-0.08, 0.4, -3.26, 0.16, 0.16, 0.18, up(-3.26), 0.03],
    [0.24, 0.4, -3.28, 0.18, 0.18, 0.13, up(-3.28), 0.04],
    [0.62, 0.4, -3.32, 0.16, 0.16, 0.08, up(-3.32), 0.03],
    [0.96, 0.4, -3.36, 0.06, 0.06, 0.03, up(-3.36), 0.01],
  ];
  const toe = [
    [0.4, 0.4, -3.31, 0.195, 0.195, 0.12, up(-3.31), 0.04],
    [0.72, 0.4, -3.33, 0.16, 0.16, 0.085, up(-3.33), 0.035],
    [1.04, 0.4, -3.37, 0.05, 0.05, 0.03, up(-3.37), 0.012],
  ];
  part('foot', [
    ['grey', [tube(foot, { ...F, count: 9 })]],
    ['indigo', [
      tube(toe, { ...F, count: 6 }),
      fin([[-0.56, SOLE], [-0.2, SOLE], [-0.18, -3.2], [-0.38, -3.1], [-0.52, -3.2]], 'side', 0.29, 0.51, 0.04),
    ]],
    ['light', [plate(foot, { ...F, grow: 0.02, t: 0.04, count: 9, view: 'top', a: -3.33, b: -2.8, outline: [[0.4, -0.12], [0.5, 0.02], [0.47, 0.36], [0.4, 0.5], [0.33, 0.36], [0.3, 0.02]] })]],
    ['frame', [ball(0.13, ANKLE), box(0.24, 0.16, 0.14, [0.4, -0.18, -3.22], 0.03)]],
    ['steel', [cyl(0.07, 0.3, 'x', ANKLE)]],
  ]);
}

// BINDER: a wing blade, made about its own root at the origin and rising along z.
{
  const main = smooth([[-0.12, 0, 'c'], [0.2, 0, 'c'], [0.44, 0.5], [0.6, 1.2], [0.58, 1.95], [0.4, 2.62, 'c'], [0.31, 1.9], [0.2, 1.2], [-0.02, 0.6], [-0.2, 0.3]], 2);
  const inlay = smooth([[0.02, 0.3, 'c'], [0.3, 0.55], [0.43, 1.2], [0.42, 1.8, 'c'], [0.3, 1.25], [0.1, 0.65]], 2);
  const feather = smooth([[0.3, 0.2, 'c'], [0.62, 0.5], [0.86, 1.2], [1.02, 2.0, 'c'], [0.68, 1.3], [0.46, 0.6]], 2);
  const small = smooth([[-0.18, 0.2, 'c'], [-0.06, 0.3], [-0.24, 0.9], [-0.42, 1.42, 'c'], [-0.38, 0.9]], 2);
  part('binder', [
    ['indigo', [fin(main, 'front', -0.07, 0.07, 0.045)]],
    ['light', [fin(inlay, 'front', -0.09, 0.09, 0.02)]],
    ['grey', [fin(feather, 'front', -0.045, 0.045, 0.03, ' | move(0,-0.1,0)'), fin(small, 'front', -0.035, 0.035, 0.022, ' | move(0,-0.06,0)')]],
    ['cyan', [
      fin(smooth([[0.45, 0.62, 'c'], [0.575, 1.25], [0.56, 1.9, 'c'], [0.52, 1.9, 'c'], [0.53, 1.25], [0.405, 0.66, 'c']], 2), 'front', -0.082, 0.082, 0),
      cyl(0.085, 0.02, 'z', [0.1, -0.17, 0.08], 12),
    ]],
    ['frame', [cyl(0.13, 0.42, 'z', [0.1, -0.17, 0.3], 14), box(0.3, 0.24, 0.3, [0.04, 0, 0.06], 0.05)]],
    ['steel', [cyl(0.09, 0.3, 'y', [0.04, 0, 0.06], 14), cyl(0.14, 0.03, 'z', [[0.1, -0.17, 0.2], [0.1, -0.17, 0.32]], 14)]],
    ['orange', [fin([[0.405, 2.2], [0.4, 2.45], [0.36, 2.2]], 'front', -0.075, 0.075, 0)]],
  ]);
}

// BIT: a floating blade.
{
  const blade = [
    [-0.02, 0, 0, 0.07, 0.07, 0.05, 0.05, 0],
    [0.45, 0, 0, 0.17, 0.17, 0.06, 0.06, 0],
    [1.36, 0, 0, 0.012, 0.012, 0.008, 0.008, 0],
  ];
  part('bit', [
    ['indigo', [tube(blade, { p: 1.25, count: 7, segs: 24 })]],
    ['light', [tube([[0.14, 0, 0, 0.06, 0.06, 0.075, 0.075, 0], [0.45, 0, 0, 0.1, 0.1, 0.08, 0.08, 0], [0.82, 0, 0, 0.012, 0.012, 0.03, 0.03, 0]], { p: 1.25, count: 5, segs: 24 })]],
    ['cyan', [box(0.022, 0.15, 0.8, [0, 0, 0.72]), cyl(0.05, 0.02, 'z', [0, 0, -0.025], 10)]],
    ['frame', [cyl(0.075, 0.08, 'z', [0, 0, 0.02], 10)]],
  ]);
}

// EMITTER: the homing lasers' pod, which rides between the collar and the
// shoulder shield, and its lid, hinged at the back. Both are about the hinge,
// at the pod's back edge, top. Under the lid is a row of four cells.
{
  const pod = [
    [-0.1, 0, -0.1, 0.05, 0.05, 0.035, 0.04, 0],
    [0.1, 0, -0.09, 0.12, 0.12, 0.075, 0.08, 0],
    [0.5, 0, -0.085, 0.135, 0.135, 0.075, 0.085, 0],
    [0.78, 0, -0.1, 0.085, 0.085, 0.05, 0.055, 0],
  ];
  const E = { p: 3.6, axis: 'y', edge: 0.03, edgeW: 0.6 };
  part('emitter', [
    ['indigo', [tube(pod, { ...E, count: 7, segs: 32 })]],
    ['frame', [
      box(0.19, 0.56, 0.05, [0, 0.36, -0.012], 0.01),
      box(0.09, 0.2, 0.2, [0, 0.28, -0.22], 0.02),
      cyl(0.04, 0.22, 'x', [0, 0, -0.01], 14),
    ]],
    ['steel', [cyl(0.055, 0.05, 'y', [0, 0.78, -0.1], 16), cyl(0.05, 0.14, 'x', [0, 0.28, -0.3], 14)]],
    ['cyan', [box(0.13, 0.085, 0.02, [[0, 0.16, 0.014], [0, 0.29, 0.014], [0, 0.42, 0.014], [0, 0.55, 0.014]]), cyl(0.036, 0.02, 'y', [0, 0.805, -0.1], 14)]],
  ]);
  const lid = smooth([[-0.1, 0.02, 'c'], [0.0, 0.07], [0.34, 0.1], [0.74, 0.03, 'c'], [0.7, 0.012, 'c'], [0.32, 0.045], [0.0, 0.03]], 2);
  part('lid', [
    ['grey', [fin(lid, 'side', -0.115, 0.115, 0.012)]],
    ['light', [fin([[0.06, 0.075], [0.34, 0.118], [0.6, 0.07], [0.34, 0.06]], 'side', -0.05, 0.05, 0.01)]],
    ['orange', [box(0.232, 0.05, 0.02, [0, 0.12, 0.066])]],
  ]);
}

// BLADE: the folding blade, which rides under the left forearm. It is made
// unfolded, pointing forward, about its hinge at the origin; folded, it is
// turned right over to lie back along the arm (src/art/mech.js). The hinge is
// round, so it looks the same either way. The back of the blade is low where
// it passes under the fist and rises beyond it. The light it cuts with is
// drawn in code.
{
  const spine = smooth([[-0.12, 0.05, 'c'], [0.5, 0.055], [0.76, 0.13], [1.3, 0.11], [1.82, 0.02, 'c'], [1.2, -0.035], [0.4, -0.04], [-0.12, -0.04, 'c']], 2);
  part('blade', [
    ['indigo', [fin(spine, 'side', -0.026, 0.026, 0.02)]],
    ['light', [fin(smooth([[0.72, 0.1, 'c'], [1.25, 0.085], [1.55, 0.045, 'c'], [1.2, 0.02], [0.76, 0.02, 'c']], 2), 'side', -0.036, 0.036, 0.01)]],
    ['visor', [fin([[0.12, -0.03], [1.2, -0.025], [1.72, 0.018], [1.2, -0.005], [0.12, -0.012]], 'side', -0.034, 0.034, 0)]],
    ['orange', [fin([[0.5, 0.04], [0.66, 0.085], [0.7, 0.07], [0.56, 0.03]], 'side', -0.034, 0.034, 0)]],
    ['frame', [cyl(0.095, 0.045, 'x', [[0.07, 0, 0], [-0.07, 0, 0]], 18), box(0.07, 0.26, 0.075, [0, 0.1, 0.005], 0.02)]],
    ['steel', [cyl(0.07, 0.19, 'x', [0, 0, 0], 18)]],
  ]);
}

// ---- write the source -----------------------------------------------------------------
// Every shape is a Forma part of its own, named <part>_<paint>_<n>; a mech part
// is all of its shapes together. Forma is never asked to join them (its joins
// can fail where curved shells overlap), so tools/forma.mjs exports each shape
// and puts a part's shapes into one GLB.
const lines = [
  '# mech.forma — the player\'s mech, one group of shapes per rigid piece of its rig.',
  '# WRITTEN BY tools/mech_model.mjs: change the shapes there and run it again;',
  '# edits made here are lost. Front towards +y, up +z. Each shape sits where it',
  '# belongs on the standing mech (binder, bit, emitter, lid, blade and the guns about their own roots). The game',
  '# repaints by material name, so the colours here only serve previews.',
  '',
];
const shapesOf = {};
for (const [name, groups] of parts) {
  shapesOf[name] = [];
  for (const [mat, shapes] of groups) {
    shapes.forEach((shape, i) => {
      const id = `${name}_${mat}_${i + 1}`;
      lines.push(`${id} = ${shape} | ${MAT[mat]}`);
      shapesOf[name].push(id);
    });
  }
  lines.push('');
}
const source = join(ROOT, 'assets/models/src/mech.forma');
writeFileSync(source, lines.join('\n'));
const count = Object.values(shapesOf).reduce((n, l) => n + l.length, 0);
console.log(`wrote assets/models/src/mech.forma (${Math.round(lines.join('\n').length / 1024)} KB, ${parts.length} parts, ${count} shapes)`);

// ---- and, when asked, run it through Forma ------------------------------------------------
if (process.argv.includes('--export')) {
  const wants = parts.map(([name]) => `${shapesOf[name].join('+')}=${join(ROOT, 'assets/models', `mech_${name}.glb`)}`);
  const run = spawnSync(process.execPath, [join(ROOT, 'tools/forma.mjs'), source, '--quiet', ...wants], { stdio: 'inherit' });
  process.exit(run.status ?? 1);
}
