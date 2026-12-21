// hard.js — faceted hard-surface shapes, and the models built of them in the
// page itself: the player's mech (mech_model.js) and the rival's frame
// (rival_model.js). Armour cut from flat planes with a chamfer along every
// edge, plate over plate, as in the start screen's picture. A model is only
// lists of corners, so there is no file to load and nothing to export: change
// a number and load the page again.
//
//   hull    the smallest block round a list of corners, every edge chamfered
//   plate   a flat plate standing free, from its outline
//   panel   a plate laid on one face of a block
//   vent    an opening in one face: a raised rim, a floor, slats across it
//   groove  a thin dark line across a face, between two places on it
//   studs   small bolts on a face
//   box, cyl, rod, ball, turned, nozzle   the plain fittings
//   partList   gathers a model's shapes by part and by paint
//
// Blocks that overlap make a shape that is not convex; nothing is joined.
//
// A shape is { polys, faces }. polys: { pts (anticlockwise from outside), n,
// edge (true: a chamfer, off an edge as `sharp` as this, 0..1), ns (a normal for each point, where it is rounded) }.
// Everything is in the makers' space: x to the model's right, y forward, z up;
// models.js turns it to the game's (y up, facing -z). No three.js here, so
// the check can build every shape in Node.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mean = (ps) => ps.reduce((s, p) => add(s, p, 1 / ps.length), [0, 0, 0]);

// ---- corners -----------------------------------------------------------------
// The same corners again on the other side: for a block across the middle.
export const sym = (pts) => [...pts, ...pts.filter((p) => Math.abs(p[0]) > 1e-6).map((p) => [-p[0], p[1], p[2]])];
export const flipX = (pts) => pts.map((p) => [-p[0], p[1], p[2]]);
export const shift = (pts, d) => pts.map((p) => add(p, d));
// An outline as corners at two depths: seen from the 'side' (y, z), the
// 'front' (x, z) or the 'top' (x, y). `k` shrinks the far one about its middle.
export function slab(outline, view, a, b, k = 1) {
  const m = [0, 1].map((i) => outline.reduce((s, p) => s + p[i] / outline.length, 0));
  const put = view === 'side' ? (u, v, d) => [d, u, v] : view === 'front' ? (u, v, d) => [u, d, v] : (u, v, d) => [u, v, d];
  return [...outline.map(([u, v]) => put(u, v, a)), ...outline.map(([u, v]) => put(m[0] + (u - m[0]) * k, m[1] + (v - m[1]) * k, b))];
}
// A flat plate standing free: an outline whose first three corners say what
// plane it lies in (anticlockwise from outside; the rest are laid flat on it),
// `depth` thick behind that and drawn in by `k` at its back.
export function plate(outline, depth, chamfer = 0.014, k = 0.9) {
  const n = unit(cross(sub(outline[1], outline[0]), sub(outline[2], outline[0]))), d = dot(n, outline[0]);
  const flat = outline.map((p) => add(p, n, d - dot(n, p))), c = mean(flat);
  return Object.assign(hull([...flat, ...flat.map((p) => add(add(c, sub(p, c), k), n, -depth))], chamfer), { n });
}
// Four corners of a level rectangle at height z: x0..x1 by y0..y1.
export const deck = (z, x0, x1, y0, y1) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
// The same standing across, at y = y: x0..x1 by z0..z1. For what points forward.
export const wall = (y, x0, x1, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];

// ---- the block round some corners ----------------------------------------------
// The planes its faces lie in: { n (outward), d (n.p on it) }. Faces that are
// flat with each other to within a hair are one.
function planesOf(pts) {
  const eps = 4e-4, planes = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    let n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]));
    const size = Math.hypot(...n);
    if (size < 1e-6) continue;
    n = n.map((v) => v / size);
    let d = dot(n, pts[i]), hi = -Infinity, lo = Infinity;
    for (const p of pts) { const s = dot(n, p) - d; if (s > hi) hi = s; if (s < lo) lo = s; if (hi > eps && lo < -eps) break; }
    if (hi > eps && lo < -eps) continue;
    if (hi <= eps && lo >= -eps) throw new Error(`hull: the corners are all in one plane: ${JSON.stringify(pts.map((p) => p.map((v) => +v.toFixed(3))))}`);
    if (hi > eps) { n = n.map((v) => -v); d = -d - lo; } else d += hi;
    const same = planes.find((f) => dot(f.n, n) > 0.99985);
    if (!same) planes.push({ n, d, size }); else if (size > same.size) Object.assign(same, { n, d, size });
  }
  return planes;
}

// What is left of a block on the inner side of a plane, its new face marked.
function clip(polys, n, d, mark) {
  const eps = 1e-6, out = [], rim = [];
  if (!polys.some((q) => q.pts.some((p) => dot(n, p) - d > eps))) return polys;
  for (const q of polys) {
    const at = q.pts.map((p) => dot(n, p) - d), pts = [];
    q.pts.forEach((p, i) => {
      const j = (i + 1) % q.pts.length, a = at[i], b = at[j];
      if (a <= eps) pts.push(p);
      if (Math.abs(a) <= eps) rim.push(p);
      if ((a > eps && b < -eps) || (a < -eps && b > eps)) { const c = add(p, sub(q.pts[j], p), a / (a - b)); pts.push(c); rim.push(c); }
    });
    if (pts.length > 2) out.push({ ...q, pts });
  }
  const cap = rim.filter((p, i) => rim.findIndex((r) => Math.hypot(...sub(p, r)) < 1e-5) === i);
  if (cap.length > 2) out.push({ ...mark, n, pts: ordered(cap, n) });
  return out;
}

// hull(corners, chamfer) -> a shape. `faces` are its flat faces as they were
// before the chamfers, for laying more on: { n, d, pts }.
export function hull(corners, chamfer = 0.02) {
  const R = 9, cube = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((e) => [1, -1].map((s) => {
    const n = e.map((v) => v * s), u = [e[1], e[2], e[0]], v = cross(n, u);
    return { n, pts: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => add(add(n.map((q) => q * R), u, i * R), v, j * R)), far: true };
  }));
  let polys = cube;
  for (const f of planesOf(corners)) polys = clip(polys, f.n, f.d, { d: f.d, edge: false });
  if (polys.some((q) => q.far)) throw new Error('hull: the block is not closed');
  const faces = polys.map(({ n, d, pts }) => ({ n, d, pts }));
  if (chamfer) {
    for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) {
      const a = faces[i], b = faces[j], c = dot(a.n, b.n);
      if (c > 0.992) continue;                                    // all but flat: no edge to take off
      const shared = a.pts.filter((p) => b.pts.some((q) => Math.hypot(...sub(p, q)) < 1e-3));
      if (shared.length < 2) continue;
      // Taken off by an even width, whatever the angle.
      const n = unit(add(a.n, b.n)), sharp = Math.sqrt(Math.max(0, (1 - c) / 2));
      const long = Math.hypot(...sub(shared[0], shared[1])), w = Math.min(chamfer, long * 0.3);
      polys = clip(polys, n, dot(n, shared[0]) - w * 0.5 * sharp / Math.sqrt(1 - sharp * sharp + 0.04), { edge: true, sharp: Math.min(1, Math.max(0, (sharp - 0.24) * 3)) });
    }
  }
  return { polys, faces };
}

// The face of a block that looks most nearly along `dir`; `near` (a point)
// picks among several that look much the same way.
export function face(block, dir, near = null) {
  const d = unit(dir);
  const score = (f) => dot(f.n, d) - (near ? 0.6 * Math.hypot(...sub(mean(f.pts), near)) : 0);
  return block.faces.reduce((a, b) => (score(b) > score(a) ? b : a));
}
// A face's outline drawn in by `w` along every side.
function inset(f, w) {
  const n = f.pts.length, lines = f.pts.map((p, i) => { const q = f.pts[(i + 1) % n], along = unit(sub(q, p)), inn = cross(f.n, along); return { p: add(p, inn, w), along, inn }; });
  return lines.map((b, i) => {
    const a = lines[(i + n - 1) % n], k = dot(sub(b.p, a.p), b.inn) / (dot(a.along, b.inn) || 1e-9);
    return add(a.p, a.along, k);
  });
}
// A place on a face: u, v from -1 to 1 across it, v as near up (or forward) as it lies.
function frameOf(f) {
  const up = Math.abs(f.n[2]) > 0.92 ? [0, 1, 0] : [0, 0, 1], v = unit(add(up, f.n, -dot(up, f.n))), u = cross(v, f.n), c = mean(f.pts);
  const span = (e) => { const s = f.pts.map((p) => dot(sub(p, c), e)); return [Math.min(...s), Math.max(...s)]; };
  const [u0, u1] = span(u), [v0, v1] = span(v);
  return { u, v, at: (a, b, h = 0) => add(add(add(c, u, a >= 0 ? a * u1 : -a * u0), v, b >= 0 ? b * v1 : -b * v0), f.n, h) };
}

// A plate laid on a face: drawn in by `w`, `h` proud, its rim sloped. With
// `on` ([[u,v],...], -1..1 across the face) it has an outline of its own.
export function panel(f, { w = 0.04, h = 0.02, rim = 0.02, on = null, chamfer = 0.006 } = {}) {
  let base;
  if (on) { const fr = frameOf(f); base = on.map(([a, b]) => fr.at(a, b)); } else base = inset(f, w);
  const flat = { n: f.n, d: f.d, pts: ordered(base, f.n) }, top = inset(flat, rim);
  return hull([...flat.pts.map((p) => add(p, f.n, -0.02)), ...flat.pts, ...top.map((p) => add(p, f.n, h))], chamfer);
}
const ordered = (pts, n) => { const c = mean(pts), u = unit(sub(pts[0], c)), v = cross(n, u); return [...pts].sort((a, b) => Math.atan2(dot(sub(a, c), v), dot(sub(a, c), u)) - Math.atan2(dot(sub(b, c), v), dot(sub(b, c), u))); };

// An opening: returns { rim: [...], dark, slats: [...] }, to be painted apart.
// The rim stands proud of the face, the dark floor a hair over it, and the
// slats lie across between them.
export function vent(f, on, { h = 0.035, t = 0.03, slats = 3, along = 'u' } = {}) {
  const fr = frameOf(f), base = ordered(on.map(([a, b]) => fr.at(a, b)), f.n), mid = inset({ n: f.n, pts: base }, t), n = base.length;
  const rim = base.map((p, i) => { const j = (i + 1) % n; return hull([p, base[j], mid[i], mid[j]].flatMap((q, at) => [add(q, f.n, -0.02), add(q, f.n, at < 2 ? h * 0.6 : h)]), 0.005); });
  const dark = hull([...mid.map((p) => add(p, f.n, -0.02)), ...mid.map((p) => add(p, f.n, 0.004))], 0);
  const e = along === 'u' ? fr.v : fr.u, c = mean(mid), out = [];
  const s = mid.map((p) => dot(sub(p, c), e)), lo = Math.min(...s), hi = Math.max(...s);
  for (let k = 1; k <= slats; k++) {
    const at = lo + (hi - lo) * k / (slats + 1), cutPts = [];
    for (let i = 0; i < n; i++) { const p = mid[i], q = mid[(i + 1) % n], a = dot(sub(p, c), e), b = dot(sub(q, c), e); if ((a - at) * (b - at) < 0) cutPts.push(add(p, sub(q, p), (at - a) / (b - a))); }
    if (cutPts.length !== 2 || Math.hypot(...sub(cutPts[0], cutPts[1])) < 0.02) continue;      // too near a corner for one
    const wide = (hi - lo) / (slats + 1) * 0.26;
    out.push(hull(cutPts.flatMap((p) => [add(add(p, e, -wide), f.n, 0), add(add(p, e, wide), f.n, 0), add(add(p, e, wide * 1.2), f.n, h * 0.45), add(add(p, e, -wide * 0.2), f.n, h * 0.8)]), 0));
  }
  return { rim, dark, slats: out };
}

// A thin dark line on a face through places ([u,v], -1..1): pieces of `width`.
export function groove(f, places, width = 0.012) {
  const fr = frameOf(f), out = [];
  for (let i = 0; i + 1 < places.length; i++) {
    const a = fr.at(...places[i]), b = fr.at(...places[i + 1]), side = cross(f.n, unit(sub(b, a)));
    out.push(hull([a, b].flatMap((p) => [-1, 1].flatMap((s) => [add(add(p, side, s * width / 2), f.n, -0.01), add(add(p, side, s * width / 2), f.n, 0.003)])), 0));
  }
  return out;
}
// Small six-sided bolts on a face.
export function studs(f, places, r = 0.016, h = 0.008) {
  const fr = frameOf(f);
  return places.map(([a, b]) => { const c = fr.at(a, b); return hull([-0.01, h].flatMap((z) => [0, 1, 2, 3, 4, 5].map((k) => add(add(add(c, fr.u, r * Math.cos(k * Math.PI / 3)), fr.v, r * Math.sin(k * Math.PI / 3)), f.n, z))), 0); });
}

// ---- the plain fittings --------------------------------------------------------------
// Each may be given a list of places, and is then a list of shapes.
const each = (at, make) => (Array.isArray(at[0]) ? at.map(make) : make(at));
export const box = (sx, sy, sz, at, chamfer = 0) => each(at, ([x, y, z]) => hull([-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => [x + i * sx / 2, y + j * sy / 2, z + k * sz / 2]))), chamfer));
// Turned about a line from `a` to `b`: profile is [radius, how far along], in
// order from a's end; both ends are closed. Its surface is rounded round about
// and creased along.
export function turned(a, b, profile, segs = 24) {
  const axis = unit(sub(b, a)), u = unit(cross(Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], axis)), v = cross(axis, u), polys = [];
  const dir = (i) => { const t = i / segs * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); return [0, 1, 2].map((k) => u[k] * c + v[k] * s); };
  const at = (r, h, i) => add(add(a, axis, h), dir(i), r);
  for (let k = 0; k + 1 < profile.length; k++) {
    const [r0, h0] = profile[k], [r1, h1] = profile[k + 1], l = Math.hypot(r1 - r0, h1 - h0);
    if (l < 1e-9) continue;
    const no = (i) => add([0, 1, 2].map((q) => dir(i)[q] * (h1 - h0) / l), axis, -(r1 - r0) / l);
    for (let i = 0; i < segs; i++) {
      const pts = [], ns = [];
      const put = (r, h, j) => { pts.push(at(r, h, j)); ns.push(no(j)); };
      if (r0 > 1e-9) { put(r0, h0, i); put(r0, h0, i + 1); } else put(0, h0, i + 0.5);
      if (r1 > 1e-9) { put(r1, h1, i + 1); put(r1, h1, i); } else put(0, h1, i + 0.5);
      polys.push({ n: no(i + 0.5), pts, ns });
    }
  }
  const [rA, hA] = profile[0], [rB, hB] = profile[profile.length - 1], ring = (r, h) => Array.from({ length: segs }, (_, i) => at(r, h, i));
  if (rA > 1e-9) polys.push({ n: axis.map((q) => -q), pts: ring(rA, hA).reverse() });
  if (rB > 1e-9) polys.push({ n: axis, pts: ring(rB, hB) });
  return { polys, faces: [] };
}
// A cylinder with its rims taken off a little.
export const cyl = (r, h, axis, at, segs = 24) => each(at, (p) => {
  const e = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[axis], c = Math.min(r * 0.14, h * 0.3, 0.014);
  return turned(add(p, e, -h / 2), add(p, e, h / 2), [[r - c, 0], [r, c], [r, h - c], [r - c, h]], segs);
});
export const rod = (a, b, r, segs = 12) => turned(a, b, [[r, 0], [r, Math.hypot(...sub(b, a))]], segs);
export function ball(r, at, segs = 20) {
  const s = turned(add(at, [0, 0, 1], -r), add(at, [0, 0, 1], r), Array.from({ length: 11 }, (_, i) => { const t = i / 10 * Math.PI; return [i % 10 ? r * Math.sin(t) : 0, r - r * Math.cos(t)]; }), segs);
  for (const q of s.polys) q.ns = q.pts.map((p) => unit(sub(p, at)));
  return s;
}
// Bars all alike, one at each height in `zs`, lying from a to b (x, y): a row
// of fingers is three or four of these end to end.
export const bars = (a, b, thick, tall, zs, chamfer = 0) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), sx = -(b[1] - a[1]) / l * thick / 2, sy = (b[0] - a[0]) / l * thick / 2;
  return zs.map((z) => hull([a, b].flatMap(([x, y]) => [-1, 1].flatMap((s) => [-1, 1].map((k) => [x + s * sx, y + s * sy, z + k * tall / 2]))), chamfer));
};
// A thruster bell of length `len`, its mouth pointing along (0, -cos, -sin) of
// `down` degrees below straight back, its throat at `at`. Returns [bell, light].
export function nozzle(at, len, r, down = 15) {
  const t = down * Math.PI / 180, e = [0, -Math.cos(t), -Math.sin(t)], end = add(at, e, len);
  const bell = turned(at, end, [[r * 0.5, 0], [r * 0.8, len * 0.16], [r * 0.84, len * 0.3], [r * 0.92, len * 0.32], [r * 0.92, len * 0.42], [r * 0.86, len * 0.44], [r, len * 0.97], [r, len], [r * 0.86, len], [r * 0.66, len * 0.4], [0, len * 0.4]], 28);
  return [bell, turned(add(at, e, len * 0.4), end, [[r * 0.6, 0], [r * 0.6, len * 0.05]], 24)];
}

// ---- moving a shape --------------------------------------------------------------------
const moved = (s, p, d) => ({ polys: s.polys.map((q) => ({ ...q, n: d(q.n), pts: q.pts.map(p), ns: q.ns && q.ns.map(d) })), faces: s.faces.map((f) => { const n = d(f.n), pts = f.pts.map(p); return { n, d: dot(n, pts[0]), pts }; }) });
// Its reflection on the other side.
export function reflect(s) {
  const m = moved(s, (p) => [-p[0], p[1], p[2]], (n) => [-n[0], n[1], n[2]]);
  for (const q of [...m.polys, ...m.faces]) { q.pts.reverse(); if (q.ns) q.ns.reverse(); }
  return m;
}
// The same shape somewhere else, by `d`.
export function carried(s, d) {
  return moved(s, (p) => add(p, d), (n) => n);
}
// Made wider about x = cx, and deeper, by so much.
export function swell(s, cx, kx, ky = 1) {
  return moved(s, (p) => [cx + (p[0] - cx) * kx, p[1] * ky, p[2]], (n) => unit([n[0] / kx, n[1] / ky, n[2]]));
}
// Turned about the y axis through `c` by `a` radians: outward (towards +x) from up.
export function swing(s, a, c = [0, 0, 0]) {
  const cos = Math.cos(a), sin = Math.sin(a), d = ([x, y, z]) => [x * cos + z * sin, y, z * cos - x * sin];
  return moved(s, (p) => add(d(sub(p, c)), c), d);
}

// ---- gathering a model ---------------------------------------------------------------------
//   const m = partList(), p = m.part('torso');
//   (part(name, fit): `fit` is done to every shape as it goes in)
//   p.put('grey', shape, ...)    shapes as they are (nested lists are flattened);
//                                gives the first back, to lay more on
//   p.two('grey', shape, ...)    each with its reflection on the other side
//   p.vent(rim, opening, two)    what vent() made, painted
// m.parts is then { name: [[paint, shape], ...] }.
export function partList() {
  const parts = {};
  return {
    parts,
    part(name, fit = (s) => s) {
      const list = parts[name] = [];
      const put = (mat, ...shapes) => { for (const s of shapes.flat(9)) list.push([mat, fit(s)]); return shapes[0]; };
      const two = (mat, ...shapes) => { for (const s of shapes.flat(9)) list.push([mat, fit(s)], [mat, reflect(fit(s))]); return shapes[0]; };
      return { put, two, vent(rim, v, pair = false, floor = 'frame', slat = 'steel') { const lay = pair ? two : put; lay(rim, v.rim); lay(floor, v.dark); lay(slat, v.slats); } };
    },
  };
}
