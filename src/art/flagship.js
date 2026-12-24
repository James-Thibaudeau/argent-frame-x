// flagship.js — the enemy flagship in stage 4 (space.js), as it is seen from
// without: its bow, the flank the way runs along, the well over its back at
// the breach, and the main hull from its face to its stern. Built of
// armour.js, in lengths along the way, so that what is out of sight is not
// drawn, and only what the way is near casts a shadow.
//
// The flank is one section (FLANK) drawn along the way: a belt of armour that
// is the wall of the way, a trench over it and one under it, gun decks
// standing out past them both, and decks stepping back above and below. The
// trenches are cut by bulkheads into cells, each as deep as what is in it:
// pipes and machines, guns on their mountings, or a hangar. Only the belt is
// where the way's wall is; nothing under 22 m over the way stands out past it,
// for the camera's sake.
//
// Its running lights take no fog, so the ship shows from a long way off, and
// go out when it does.

import * as THREE from 'three';
import { Armour, armourMaterial, PLATE, PORTS, BARE, LAMP, WORKS, LIT } from './armour.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear: hulls well under 1, lights over it.
const HULL = [0.1, 0.084, 0.092], STEEL = [0.17, 0.165, 0.18], TRIM = [0.115, 0.022, 0.019], AMBER = [1, 0.5, 0.12], RED = [1, 0.12, 0.06];
const MARK = [2.2, 0.22, 0.1], STROBE = [2.6, 2.6, 2.8], BRIDGE = [1.0, 0.82, 0.55], HAZARD = [0.5, 0.36, 0.06];

// The bow's port side, keel and top; the main hull, and the channel through it
// that the decks, the hall and the spine are in.
const PORT = -280, LOW = -260, TOP = 240;
const CORE = { x: 280, lo: -220, hi: 150 }, CHANNEL = { x: 130, lo: -25, hi: 75 };

// The flank's section, from the keel up: how far back from the way's wall, how
// high, and what the strip from there to the next is. DEEP: as deep as the cell.
const DEEP = 1e3, UNDER = -50, SILL = -15, LIP = 15, EAVE = 44;
const FLANK = [
  [250, LOW, 'low'], [104, -254, 'low'], [62, -200, 'ports'], [56, -162, 'low'], [34, -152, 'ports'], [29, -114, 'low'], [6, -100, 'hull'], [-3, -93, 'ports'], [-3, -62, 'trim'], [2, -56, 'floor'],
  [DEEP, UNDER, 'lit'], [DEEP, -21, 'dark'], [3, SILL - 4, 'hull'], [0, SILL, 'belt'], [0, LIP, 'hull'], [3, LIP + 3, 'floor'],
  [DEEP, LIP + 4, 'lit'], [DEEP, EAVE, 'dark'], [1, EAVE - 2, 'hull'], [-5, 47, 'ports'], [-5, 61, 'trim'], [0, 66, 'deck'],
  [12, 68, 'ports'], [16, 104, 'deck'], [32, 106, 'works'], [32, 119, 'dark'], [12, 121, 'ports'], [12, 156, 'hull'], [18, 163, 'deck'], [36, 165, 'ports'], [42, 206, 'deck'], [62, 208, 'hull'], [68, TOP, 'deck'], [250, TOP + 4, 'deck'],
];
const NEAR = [6, 21];                       // of those, the strips near the way: they cast shadows

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
// As wide as x0 to x1, in by `top` at y1 and by `bottom` at y0.
const trap = (x0, x1, y0, y1, top = 0, bottom = 0) => [[x0 + bottom, y0], [x1 - bottom, y0], [x0 + top, y1], [x1 - top, y1]];
// How far along a front is at (x, y): upright, or leaning back between two heights.
const flat = (s) => () => s, leans = (s0, back, y0, y1) => (x, y) => s0 + (back * (y - y0)) / (y1 - y0);

export function buildFlagship({ tools, Mass, corners, fleet, flank, breach, bay, wallX, floorY, roofY }) {
  const { P } = tools, group = new THREE.Group(), near = armourMaterial({ casts: true }), far = armourMaterial();
  let seed = 9173;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const heaps = [], heap = (mat = far, at = P) => { const H = new Armour(at); heaps.push([H, mat]); return H; };
  const look = (col, style = PLATE, power = 0, cell = 1.2, n = Math.floor(rnd() * 200)) => ({ col, style, seed: n, cell, power });
  const dim = (col, k) => col.map((v) => v * k);
  const paint = () => ({
    hull: look(HULL), low: look(dim(HULL, 0.75)), deck: look(dim(HULL, 0.8), PLATE, 0, 0.8), floor: look(dim(HULL, 0.7), LIT, 5, 0.6), ports: look(dim(HULL, 0.92), PORTS, 1.6), belt: look(dim(HULL, 1.1), PLATE, 0, 0.9),
    trim: look(TRIM), dark: look(dim(HULL, 0.5), PLATE, 0, 0.6), works: look(dim(HULL, 0.5), WORKS, 1.6), pipes: look(dim(HULL, 0.42), WORKS, 1.9, 0.6), lane: look(dim(HULL, 0.5), PLATE, 0, 0.45), house: look(dim(HULL, 0.55), PLATE, 0, 0.4), rooms: look(dim(HULL, 0.6), PORTS, 1.6, 0.5), lit: look(dim(HULL, 0.8), LIT, 7, 0.7),
    steel: look(dim(STEEL, 0.7), BARE), gun: look(dim(STEEL, 0.75), PLATE, 0, 0.2), lamp: look([1, 0.72, 0.42], LAMP, 2.2), red: look(RED, LAMP, 1.5), amber: look(AMBER, LAMP, 1.6),
  });
  const C = paint();

  // --- Its lights: running lights, cubes that burn steadily; strobes, on one
  // of two beats; and round each a glow (dots: steady, and each strobe's).
  const marks = new Mass(4401), strobes = [new Mass(4402), new Mass(4403)], dots = [[], [], []], fires = [];
  const cube = (heapOf, list, s, x, y, z, spread, col) => { heapOf.box(corners(s - z / 2, s + z / 2, x - z / 2, x + z / 2, y - z / 2, y + z / 2), col); list.push(P(s, x, y), col, spread); };
  const mark = (s, x, y, z = 4) => cube(marks, dots[0], s, x, y, z, z * 2.2, MARK);
  const strobe = (s, x, y, beat, z = 5) => cube(strobes[beat], dots[1 + beat], s, x, y, z, z * 3, STROBE);

  // --- What stands on it ---------------------------------------------------------------
  // A gun turret on a deck at height y, its three barrels laid down the way. z: its size.
  const gun = (H, s, x, y, z) => {
    const none = { under: null };
    H.block(s - 0.56 * z, s + 0.56 * z, x - 0.52 * z, x + 0.52 * z, y - 0.1 * z, y + 0.14 * z, C.dark, none);
    H.solid(s - 0.62 * z, trap(x - 0.5 * z, x + 0.5 * z, y + 0.14 * z, y + 0.46 * z, 0.16 * z), s + 0.62 * z, trap(x - 0.5 * z, x + 0.5 * z, y + 0.14 * z, y + 0.6 * z, 0.12 * z), C.gun, none, [0.24 * z, 0]);
    for (const k of [-1, 0, 1]) {
      H.block(s - 0.9 * z, s - 0.5 * z, x + k * 0.22 * z - 0.08 * z, x + k * 0.22 * z + 0.08 * z, y + 0.2 * z, y + 0.36 * z, C.dark, { front: null });
      H.rings(x + k * 0.22 * z, y + 0.28 * z, [[s - 0.8 * z, 0.05 * z], [s - 2.1 * z, 0.04 * z], [s - 2.1 * z, 0.055 * z], [s - 2.35 * z, 0.055 * z]], C.steel, 6);
    }
  };
  // A mast from y0 to y1, with yards across it and a light at its tip.
  const mast = (H, s, x, y0, y1, beat) => {
    H.solid(s - 1.6, rect(x - 0.8, x + 0.8, y0, y1), s + 1.6, rect(x - 0.8, x + 0.8, y0, y1), C.steel, { under: null }, [1.2, -0.8]);
    for (let k = 1; k <= 3; k++) { const y = y0 + (y1 - y0) * (0.25 + k * 0.17), w = 12 - k * 3; H.block(s - 0.5, s + 0.5, x - w, x + w, y, y + 0.8, C.steel); mark(s, x - w, y, 2.4); mark(s, x + w, y, 2.4); }
    if (beat === undefined) mark(s, x, y1 + 2, 4.5); else strobe(s, x, y1 + 2, beat);
  };
  // A gun looking out of the side at (s, x, y) and a little up, long reaching out over the way.
  const broadside = (H, s, x, y, r, long) => {
    const ring = (k, q, e) => { const a = (k / 6) * Math.PI * 2; return [s + q * Math.cos(a), x + e, y + 0.14 * e + q * Math.sin(a)]; };
    H.block(s - r * 2.1, s + r * 2.1, x - 0.5, x + 1.1, y - r * 1.8, y + r * 1.8, C.gun, { left: null });
    for (const [e0, q0, e1, q1, l] of [[1, r * 1.25, long * 0.4, r * 1.1, C.gun], [long * 0.4, r * 0.8, long * 0.9, r * 0.7, C.steel], [long * 0.86, r, long, r, C.gun]]) for (let k = 0; k < 6; k++) H.quad(ring(k, q0, e0), ring(k, q1, e1), ring(k + 1, q1, e1), ring(k + 1, q0, e0), l, [s, x + (e0 + e1) / 2, y + 0.07 * (e0 + e1)]);
    H.quad(ring(0, r, long), ring(1, r, long), ring(3, r, long), ring(4, r, long), C.dark, [s, x, y]);
  };
  // A small ship lying in a hangar, nose to the way.
  const craft = (H, s, x, y, z) => {
    const at = (a, b, c) => [s + a * z, x + b * z, y + c * z], q = (a, b, c, d, l) => H.quad(a, b, c, d, l, at(0, 0, 0.1));
    for (const k of [-1, 1]) {
      q(at(0, 1, 0.12), at(k * 0.16, 0.2, 0.05), at(k * 0.16, -0.8, 0.05), at(0, -0.8, 0.36), C.gun);
      q(at(k * 0.14, 0.1, 0.1), at(k * 0.7, -0.5, 0.06), at(k * 0.7, -0.85, 0.06), at(k * 0.14, -0.7, 0.14), C.belt);
    }
  };
  // A plate standing d out from the way's wall, its edges cut back.
  const proud = (H, s0, s1, y0, y1, d, l) => {
    const X = (s, k) => -wallX(s) + k, e = d * 0.9, a = [[s0, X(s0, 0), y0], [s1, X(s1, 0), y0], [s1, X(s1, 0), y1], [s0, X(s0, 0), y1]], b = [[s0 + e, X(s0, d), y0 + e], [s1 - e, X(s1, d), y0 + e], [s1 - e, X(s1, d), y1 - e], [s0 + e, X(s0, d), y1 - e]], from = [(s0 + s1) / 2, X(s0, -9), (y0 + y1) / 2];
    H.quad(...b, l, from);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; H.quad(a[i], a[j], b[j], b[i], l, from); }
  };

  // --- The bow, and the flank ------------------------------------------------------------
  if (flank) {
    // Its point comes in between the way and our own ship of the line, whose prow ends at a - 206 out past it
    // (space.js, the crossfire), and after the last battery fires across (stage.js). At the end its top
    // sweeps down into the well over the ship's back.
    const [a, b] = flank, point = a - 320, mid = a - 140, full = a + 100, end = b + 20, CELL = 120;
    const ahead = (s) => clamp((s - point) / (full - point), 0, 1), size = (s) => 0.3 + 0.7 * Math.pow(ahead(s), 0.62);
    const edgeX = (s) => (s >= full ? -wallX(s) : s < mid ? lerp(-140, -92, (s - point) / (mid - point)) : lerp(-92, -wallX(full), (s - mid) / (full - mid)));
    const sweep = (s) => 1 - 0.9 * smooth((s - (end - 320)) / 320), height = (y, s) => (y <= LIP ? y : LIP + (y - LIP) * sweep(s)) * size(s);
    // One rib of it at s, in a cell so deep above and below: a point for each of FLANK.
    const rib = (s, over, under) => {
      const k = size(s), x = edgeX(s), port = lerp(-166, PORT, ahead(s));
      return FLANK.map(([d, y]) => [s + (1 - ahead(s)) * Math.abs(y) * 0.3, Math.max(s < full - 1 ? (x + port) / 2 : port, x - (d === DEEP ? (y > 0 ? over : under) : d) * k), height(y, s)]);
    };
    const cells = [];
    for (let s = point, i = 0; s < end - 1; i++) { const e = s < full - 1 ? s + (full - point) / 4 : Math.min(end, s + CELL); cells.push({ s, e, i, bow: s < full - 1 }); s = e; }
    const kinds = ['works', 'hangar', 'guns', 'works', 'hangar', 'works'], depth = { works: 21, guns: 27, hangar: 46 };
    let rest = null;                           // what is away from the way, four cells of it together
    for (const c of cells) {
      const { s, e, i, bow } = c, C = paint(), N = heap(bow ? far : near), F = bow ? N : i % 4 && rest ? rest : (rest = heap()), len = e - s, n = Math.max(2, Math.round(len / 30));
      const over = bow ? 'works' : kinds[i % 6], under = bow ? 'works' : kinds[(i + 3) % 5];
      const ribs = Array.from({ length: n + 1 }, (_, k) => rib(lerp(s, e, k / n), depth[over], depth[under]));
      const from = (k, j) => {                    // a point behind the strip: inside the hull
        const A = ribs[j][k], B = ribs[j + 1][k + 1], ds = B[1] - ribs[j + 1][k][1], dy = B[2] - ribs[j + 1][k][2];
        return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - dy, (A[2] + B[2]) / 2 + ds];    // the section runs up, with the hull on its left
      };
      for (let k = 0; k + 1 < FLANK.length; k++) {
        const H = k >= NEAR[0] && k <= NEAR[1] ? N : F, l = k >= 10 && k <= 17 && FLANK[k][2] === 'dark' ? C.dark : C[FLANK[k][2]];
        for (let j = 0; j < n; j++) {
          const q = [ribs[j][k], ribs[j + 1][k], ribs[j + 1][k + 1], ribs[j][k + 1]];
          // What is lit in a trench is lit from lamps along the top of its back: how far each point is from them.
          let uvs = null;
          if (l.style === LIT) { const lit = FLANK[k][2] === 'lit', tall = lit ? q[3][2] - q[0][2] : 0, high = lit ? 0 : ribs[j][k + 2][2] - ribs[j][k + 1][2]; uvs = q.map((p, z) => [p[0], lit ? (z < 2 ? -tall : 0) : -high - Math.abs(p[1] - ribs[z === 0 || z === 3 ? j : j + 1][k + 1][1])]); }
          else if (bow) { const v = FLANK[k][1], tall = [j, j + 1].map((z) => Math.hypot(...[0, 1, 2].map((w) => ribs[z][k + 1][w] - ribs[z][k][w]))); uvs = [[q[0][0], v], [q[1][0], v], [q[2][0], v + tall[1]], [q[3][0], v + tall[0]]]; }   // its decks run up it with its edges
          H.quad(...q, l, from(k, j), uvs);
        }
      }
      if (bow) continue;
      // The bulkhead at its start, across both trenches, and what is in them.
      const X = (at, d) => -wallX(at) - d, Y = (y, at) => height(y, at);
      for (const [y0, y1] of [[UNDER - 2, SILL - 3], [LIP + 2, EAVE + 1]]) N.solid(s - 3.5, rect(X(s, 47), X(s, 2.2), Y(y0, s), Y(y1, s)), s + 3.5, rect(X(s, 47), X(s, 2.2), Y(y0, s), Y(y1, s)), C.house, { under: null, top: null, left: null });
      for (const [kind, y0, y1, up] of [[over, LIP + 4, EAVE, 1], [under, UNDER, SILL - 6, -1]]) {
        if (Y(y1, e) - Y(y0, e) < 9) continue;
        const D = depth[kind];
        // Lamps along the top of its back, and struts from its sill to its eave.
        for (let k = 0; k < 4; k++) { const p = lerp(s + 8, e - 8, k / 4), q = lerp(s + 8, e - 8, (k + 1) / 4) - 6; N.solid(p, rect(X(p, D - 0.4), X(p, D - 1.5), Y(y1, p) - 2.2, Y(y1, p) - 1.4), q, rect(X(q, D - 0.4), X(q, D - 1.5), Y(y1, q) - 2.2, Y(y1, q) - 1.4), C.lamp, { left: null }); }
        for (let k = 1; k < 5; k++) { const p = lerp(s, e, k / 5); for (const z of [-3, 3]) N.bar([p + z, X(p, 2.6), Y(y0, p) - 1], [p - z, X(p, 2.6), Y(y1, p) + 1], 0.45, C.steel); }
        if (kind === 'works') {
          for (const [d, h, r] of [[D - 2, 0.2, 1.3], [D - 2, 0.42, 0.7], [D - 3, 0.62, 1.0], [6, 0.93, 0.8]]) for (let k = 0; k < 3; k++) { const p = lerp(s, e, k / 3), q = lerp(s, e, (k + 1) / 3); N.bar([p, X(p, d), lerp(Y(y0, p), Y(y1, p), h)], [q, X(q, d), lerp(Y(y0, q), Y(y1, q), h)], r, h === 0.42 ? C.trim : C.steel); }
          for (let p = s + 10; p < e - 16; p += 13 + rnd() * 16) { const w = 5 + rnd() * 9, h = 4 + rnd() * 9, d = 5 + rnd() * 8; N.block(p, p + w, X(p, D), X(p, D - d), Y(y0, p), Y(y0, p) + h, rnd() < 0.3 ? C.trim : C.gun, { under: null, left: null }); }
        } else if (kind === 'guns') for (const k of [0.3, 0.75]) { const p = lerp(s, e, k); gun(N, p, X(p, 13), Y(y0, p), up > 0 ? 13 : 16); }
        else {
          for (let k = 0; k < 4; k++) { const p = lerp(s, e, (k + 0.5) / 4); craft(N, p, X(p, 24), Y(y0, p) + 1.5, 9); N.block(p - 11, p - 10.5, X(p, D - 4), X(p, 5), Y(y0, p) + 0.02, Y(y0, p) + 0.1, C.amber, { under: null }); N.block(p + 8, p + 12, X(p, D), X(p, D - 6), Y(y0, p), Y(y1, p) - 3, C.gun, { left: null }); }
          N.block(s + 4, e - 4, X(s, 6), X(s, 5), Y(y1, s) - 1.3, Y(y1, s) - 0.7, C.lamp);
        }
      }
      // Plates on the belt, some with rooms behind them; a red line along it here and there.
      for (let p = s; p < e - 8;) {
        const w = Math.min(e - p, 17 + rnd() * 18);
        for (const [y0, y1] of rnd() < 0.5 ? [[-14, -5.2], [-4.6, 4.6], [5.2, 14]] : rnd() < 0.5 ? [[-14, 1.6], [2.2, 14]] : [[-14, -2.6], [-2, 14]]) if (rnd() < 0.78) proud(N, p + 0.3, p + w - 0.3, y0, y1, 0.3 + rnd() * 0.9, rnd() < 0.3 ? C.ports : rnd() < 0.12 ? C.trim : C.belt);
        p += w;
      }
      if (i % 2) for (const y of [LIP, SILL]) N.block(s + 20, e - 20, X((s + e) / 2, 0.3), X((s + e) / 2, -0.15), y - 0.15, y + 0.15, C.red, { left: null });
      // The gun decks' broadsides, over the way and under it.
      for (let p = s + 14; p < e - 10; p += 21) {
        if (Math.abs(p - e) < 14) continue;
        if (sweep(p) > 0.6) broadside(N, p, X(p, -5), Y(54, p), 1.5, 15);
        if (i % 3) broadside(N, p + 6, X(p, -3), -78, 1.9, 19);
      }
      // Buttresses up its decks, and boxes on them, so that its side is not all one line.
      for (const [d0, y0, d1, y1] of [[10, 67, 14, 104], [10, 121, 10, 156], [34, 165, 40, 207]]) for (const k of [0.02, 0.36 + rnd() * 0.3]) { const p = lerp(s, e, k), w = 5 + rnd() * 9; if (Y(y1, p) - Y(y0, p) > 14) F.solid(p, [[X(p, d1 + 8), Y(y0, p)], [X(p, d0 - 5), Y(y0, p)], [X(p, d1 + 8), Y(y1, p) - 2], [X(p, d1 - 3), Y(y1, p) - 2]], p + w, [[X(p, d1 + 8), Y(y0, p + w)], [X(p, d0 - 5), Y(y0, p + w)], [X(p, d1 + 8), Y(y1, p + w) - 2], [X(p, d1 - 3), Y(y1, p + w) - 2]], C.hull, { left: null, under: null }); }
      for (const [d, y] of [[34, -152], [62, -200]]) for (const k of [0.15, 0.6]) { const p = lerp(s, e, k); F.solid(p, [[X(p, d + 4), y - 38], [X(p, d - 1), y - 34], [X(p, d + 4), y + 1], [X(p, d - 14), y + 1]], p + 16, [[X(p, d + 4), y - 38], [X(p, d - 1), y - 34], [X(p, d + 4), y + 1], [X(p, d - 14), y + 1]], C.low, { left: null, top: null }); }
      mark(s, X(s, -1), Y(66, s) + 2, 3); mark(s, X(s, 64), Y(TOP, s) - 3, 4);
      if (i % 2) mark(s, X(s, -1), -99, 3);
    }
    // The bow's other side is the same, the other way about; and its point is
    // closed, with a red light between its jaws.
    const B = heaps[0][0], C0 = paint(), about = (s) => edgeX(s) + lerp(-166, PORT, ahead(s)), ribs = Array.from({ length: 9 }, (_, j) => rib(lerp(point, full - 1.01, j / 8), 21, 21));
    const over = (p, j) => [p[0], about(lerp(point, full, j / 8)) - p[1], p[2]];
    for (let j = 0; j < 8; j++) for (let k = 0; k + 1 < FLANK.length; k++) {
      const A = ribs[j], D = ribs[j + 1], q = [over(A[k], j), over(D[k], j + 1), over(D[k + 1], j + 1), over(A[k + 1], j)], v = FLANK[k][1], tall = (R) => Math.hypot(R[k + 1][1] - R[k][1], R[k + 1][2] - R[k][2]), lit = FLANK[k][2] === 'lit';
      const dx = q[3][1] - q[0][1], dy = q[3][2] - q[0][2], m = [0, 1, 2].map((w) => (q[0][w] + q[1][w] + q[2][w] + q[3][w]) / 4);
      B.quad(...q, C0[FLANK[k][2]], [m[0], m[1] + dy, m[2] - dx], lit ? [[q[0][0], -tall(A)], [q[1][0], -tall(D)], [q[2][0], 0], [q[3][0], 0]] : [[q[0][0], v], [q[1][0], v], [q[2][0], v + tall(D)], [q[3][0], v + tall(A)]]);
    }
    for (let k = 0, R = ribs[0]; k + 1 < R.length; k++) B.quad(R[k], R[k + 1], over(R[k + 1], 0), over(R[k], 0), C0.hull, [point + 60, -150, 0]);
    for (const y of [-7, 0, 7]) B.block(point - 1.5, point + 1, -158, -141, y - 0.7, y + 0.7, C0.red, { front: null });
    mark(point - 2, -141, 32, 5); mark(point - 2, -141, -34, 5); strobe(point - 2, -166, 32, 0);
    for (const s of [lerp(point, full, 0.25), mid, lerp(point, full, 0.75)]) for (const y of [TOP, LOW + 60]) { const p = rib(s, 21, 21)[y > 0 ? 32 : 2]; mark(p[0], p[1] + 2, p[2], 4.5); }
    // Along its shoulder, standing out over the edge so they show from below:
    // gun mounts, and masts with lights at their tips.
    const S = heap();
    for (let s = full + 150, i = 0; s < end - 420; s += 230 + rnd() * 120, i++) {
      const x = -wallX(s) - 62, y = height(TOP, s);
      S.solid(s - 15, trap(x - 14, x + 12, y - 26, y + 1, 0, 6), s + 15, trap(x - 14, x + 12, y - 26, y + 1, 0, 6), C0.hull, { left: null });
      gun(S, s, x, y + 1, 24);
      if (i % 2) mast(S, s + 40, x + 4, y, y + 70 + rnd() * 40, i % 4 === 1 ? 1 : undefined);
    }
    for (let s = full + 60; s < end - 400; s += 150 + rnd() * 60) gun(S, s, -wallX(s) - 6, height(66, s), 9);
  }

  // --- The well, and the main hull -------------------------------------------------------
  // The front of a part of it, facing the mech: rows of armour plates, some
  // with rooms behind them (the rows at the heights in `decks`), and between
  // them trenches (from the heights in `cuts`), lit from inside, with guns
  // and machines in them. at(x, y): how far along it is there. keep(x0, x1,
  // y0, y1): false for a plate that must not be there; red(x): where it is
  // painted; piers: [x, half its width, how far it stands out] of what holds it up.
  // bare: there is a wall behind it already. coat: its paint;
  // shine: how bright its trenches are.
  const face = dim(HULL, 0.68);
  const front = (H, at, x0, x1, y0, y1, { keep = () => true, decks = [], cuts = [], tall: TALL = 11, long = 52, piers = [], red = () => false, bare = false, coat = face, shine = 7 } = {}) => {
    const plain = look(coat), trim = look(dim(TRIM, 0.8)), rooms = look(coat, PORTS, 1.7), back = look(dim(coat, 0.74)), glow = look(dim(coat, 1.32), LIT, shine, 0.5), p = (X, Y, k = 0) => [at(X, Y) - k, X, Y];
    const IN = 13;
    for (let y = y0; y < y1 - 4;) {
      const cut = cuts.find((q) => q > y - 0.1 && q < y1 - TALL), h = cut !== undefined && cut < y + 0.1 ? TALL : Math.min(y1 - y, 14 + rnd() * 16, cut !== undefined ? cut - y : 99), Y = y + h;
      if (cut !== undefined && cut < y + 0.1) {
        for (let x = x0, n = Math.max(1, Math.round((x1 - x0) / long)), w = (x1 - x0) / n, i = 0; i < n; i++, x += w) {
          const X = x + w, from = [at(x, y) + 90, x + w / 2, y + h / 2], m = x + w / 2, s = at(m, y);
          H.quad(p(x, y, -IN), p(X, y, -IN), p(X, Y, -IN), p(x, Y, -IN), glow, from, [[x, -h], [X, -h], [X, 0], [x, 0]]);
          H.quad(p(x, y), p(X, y), p(X, y, -IN), p(x, y, -IN), glow, [s, m, y - 50], [[x, -h - IN], [X, -h - IN], [X, -h], [x, -h]]);
          H.quad(p(x, Y), p(X, Y), p(X, Y, -IN), p(x, Y, -IN), back, [s, m, Y + 50]);
          H.quad(p(x + 5, Y - 1.9, 1.4 - IN), p(X - 5, Y - 1.9, 1.4 - IN), p(X - 5, Y - 0.9, 1.4 - IN), p(x + 5, Y - 0.9, 1.4 - IN), C.lamp, from);
          for (const [a, b] of [[x - 1.6, x + 1.6], [X - 1.6, X + 1.6]]) H.solid(at(a, y) - 0.6, rect(a, b, y, Y), at(a, y) + IN, rect(a, b, y, Y), plain, { top: null, under: null, front: null }, [at(a, Y) - at(a, y), at(a, Y) - at(a, y)]);
          if (rnd() < 0.55) gun(H, s + 5.5, m, y + 0.8, Math.min(12, TALL * 0.75));
          else for (let k = 0; k < 4; k++) { const b = lerp(x + 4, X - 10, (k + rnd() * 0.6) / 4); const z = at(b + 4, y) + IN; H.block(z - 3 - rnd() * 5, z, b, b + 4 + rnd() * 5, y, y + 3 + rnd() * 5, rnd() < 0.3 ? C.trim : C.gun, { front: null, under: null }); }
        }
        y = Y; continue;
      }
      const deck = decks.some((q) => q > y && q < Y);
      for (let x = x0; x < x1 - 1;) {
        const w = x1 - x < 30 ? x1 - x : Math.min(x1 - x, (deck ? 40 : 24) + rnd() * 50), X = x + w, d = deck ? 2.4 + rnd() * 2 : 0.6 + rnd() * 3.4, from = [at(x + w / 2, y + h / 2) + 90, x + w / 2, y + h / 2];
        if (keep(x, X, y, Y) && rnd() < 0.94) {
          const e = Math.min(1.6, d * 0.6), l = red(x + w / 2) ? trim : deck ? rooms : plain;
          const A = [p(x, y), p(X, y), p(X, Y), p(x, Y)], B = [p(x + 0.3 + e, y + 0.3 + e, d), p(X - 0.3 - e, y + 0.3 + e, d), p(X - 0.3 - e, Y - 0.3 - e, d), p(x + 0.3 + e, Y - 0.3 - e, d)];
          H.quad(...B, l, from);
          for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; H.quad(A[i], A[j], B[j], B[i], plain, from); }
        } else if (!bare) H.quad(p(x, y), p(X, y), p(X, Y), p(x, Y), back, from);
        x = X;
      }
      y = Y;
    }
    for (const [x, w, d] of piers) for (let y = y0, n = Math.ceil((y1 - y0) / 60), h = (y1 - y0) / n, i = 0; i < n; i++, y += h) {
      const Y = y + h, a = x - w, b = x + w, c = Math.min(w * 0.6, 3), l = i % 3 === 1 ? rooms : plain, from = [at(x, y + h / 2) + 60, x, y + h / 2];
      H.quad(p(a + c, y, d), p(b - c, y, d), p(b - c, Y, d), p(a + c, Y, d), l, from);
      H.quad(p(a, y, 0), p(a + c, y, d), p(a + c, Y, d), p(a, Y, 0), plain, from); H.quad(p(b, y, 0), p(b - c, y, d), p(b - c, Y, d), p(b, Y, 0), plain, from);
      if (i === n - 1) H.quad(p(a, Y), p(b, Y), p(b - c, Y, d), p(a + c, Y, d), plain, [from[0], x, y0]);
      if (i === 0) H.quad(p(a, y), p(b, y), p(b - c, y, d), p(a + c, y, d), plain, [from[0], x, y1]);
    }
  };
  if (breach) {
    // The face comes to a point round the hole, and its sides are cut back to
    // its corners; the rest of the hull begins where they end.
    const [a, b] = breach, dip = (s) => floorY(s) - (s - a) * 0.02, f = b, m = bay ? bay[1] : f + 2700, POINT = 44, CUT = 170, F0 = f - 2, F1 = F0 + CUT + 8;
    const vAt = (x) => F0 + CUT * clamp((Math.abs(x) - POINT) / (CORE.x - POINT), 0, 1);
    const W = heap(near), H = heap(), S = heap();
    for (let s = a; s < F1; s += 20) { const e = Math.min(F1, s + 20); const X = wallX(a) + 5; for (const [x0, x1, l] of [[-CORE.x, -X, C.pipes], [-X, X, C.lane], [X, CORE.x, C.pipes]]) W.quad([s, x0, dip(s)], [e, x0, dip(e)], [e, x1, dip(e)], [s, x1, dip(s)], l, [s, (x0 + x1) / 2, -400]); }
    // The front of it, where the well begins, over the keel.
    const top = dip(a) - 0.6, OUT = 150, low = a - OUT;
    H.solid(low, trap(-CORE.x, CORE.x, LOW, CORE.lo, 0, 40), F1, trap(-CORE.x, CORE.x, LOW, CORE.lo, 0, 40), C.low, { top: null, front: null });
    front(H, leans(low, OUT, CORE.lo, top), -CORE.x, CORE.x, CORE.lo, top - 0.4, { decks: [-196, -166, -128, -90, -58], cuts: [-184, -130, -76], long: 80, piers: [-200, -120, -40, 40, 120, 200, 268].map((x) => [x, 9, 7]) });
    for (const side of [-1, 1]) { mark(a - 2, side * CORE.x, top - 2); mark(low - 2, side * CORE.x, CORE.lo); mark(low - 2, side * (CORE.x - 40), LOW + 2); }
    // Plates, hatches and housings on its back either side of the way, higher
    // the further out; none just before the hole, whose frame must show whole.
    for (let s = a; s < b; s += 40) for (let x = -240; x < 240; x += 40) {
      if (Math.abs(x) < wallX(s) + 4 || (s > b - 200 && Math.abs(x) < 84)) continue;
      const y = floorY(s), h = 1 + rnd() * (Math.abs(x) > 90 ? 9 : 4), w = 26 + rnd() * 8;
      W.solid(s + 2, trap(x + 2, x + 2 + w, y - 2, y + h, Math.min(3, h * 0.6)), s + 30 + rnd() * 6, trap(x + 2, x + 2 + w, y - 2, y + h, Math.min(3, h * 0.6)), rnd() < 0.2 ? C.gun : C.house, { under: null, back: h > 4.5 ? C.rooms : C.house, side: h > 4.5 ? C.rooms : C.house }, [Math.min(3, h * 0.6), -1]);
      // On them: a smaller one, a duct, or a lamp.
      const on = rnd(), top = y + h;
      if (on < 0.4) W.solid(s + 9, trap(x + 6, x + 12 + rnd() * 10, top, top + h * 0.6, h * 0.2), s + 20 + rnd() * 6, trap(x + 6, x + 12 + rnd() * 10, top, top + h * 0.6, h * 0.2), C.gun, { under: null, back: C.rooms, side: C.rooms }, [h * 0.2, 0]);
      else if (on < 0.65) for (const k of [0, 3.4]) W.block(s + 8, s + 28, x + 20 + k, x + 22 + k, top, top + 1.3, C.steel, { under: null });
      if (on > 0.5 && on < 0.78) W.block(s + 5, s + 6, x + 6, x + 10 + rnd() * 8, top, top + 0.25, on < 0.6 ? C.red : C.lamp, { under: null });
    }
    for (let s = a; s < b; s += 16) for (const side of [-1, 1]) { const x = side * (wallX(s) + 1), y = floorY(s) + 0.12; W.quad([s, x - 0.2, y], [s + 6, x - 0.2, y], [s + 6, x + 0.2, y], [s, x + 0.2, y], C.amber, [s, x, y - 9]); }
    for (const [s, x] of [[a + 220, -170], [a + 220, 170], [a + 430, -120], [a + 430, 190]]) gun(W, s, x, floorY(s) + 4, 22);

    // The main hull, from its face to the launch bay's mouth at its stern.
    const hw = wallX(f) + 0.5, hh = roofY(f) + 0.5, lo = floorY(f) - 0.5, clear = (x0, x1, y0, y1) => x1 < -hw - 3 || x0 > hw + 3 || y1 < lo - 3 || y0 > hh + 3;
    const inner = { front: null, back: look(face) }, FACE = heap(near);
    for (const [x0, x1, y0, y1] of [[-POINT, -hw, CORE.lo, CORE.hi], [hw, POINT, CORE.lo, CORE.hi], [-hw, hw, hh, CORE.hi], [-hw, hw, CORE.lo, lo]]) FACE.block(F0, F1, x0, x1, y0, y1, C.hull, inner);
    for (const side of [-1, 1]) {
      const [j0, j1] = side > 0 ? [POINT, CORE.x] : [-CORE.x, -POINT];
      FACE.quad([vAt(j0), j0, CORE.hi], [vAt(j1), j1, CORE.hi], [F1, j1, CORE.hi], [F1, j0, CORE.hi], C.deck, [F1, j0, 0]);
    }
    // Behind it, the hull round the channel the decks, the hall and the spine are in.
    const HULLS = heap(near);
    for (const [x0, x1, y0, y1] of [[-CORE.x, -CHANNEL.x, CHANNEL.lo, CHANNEL.hi], [CHANNEL.x, CORE.x, CHANNEL.lo, CHANNEL.hi], [-CORE.x, CORE.x, CHANNEL.hi, CORE.hi], [-CORE.x, CORE.x, CORE.lo, CHANNEL.lo]]) HULLS.block(F1, m - 16, x0, x1, y0, y1, C.hull);
    const decks = [-196, -150, -104, -58, 8, 66, 92, 126], cuts = [26, 104], piers = (side) => [[POINT + 6, 6, 5], [150, 9, 12], [CORE.x - 8, 8, 6]].map(([x, w, d]) => [side * x, w, d]), stripe = (x) => Math.abs(Math.abs(x) - 214) < 14;
    front(FACE, vAt, -CORE.x, -POINT, CORE.lo, CORE.hi, { decks, cuts, tall: 17, long: 118, red: stripe, piers: piers(-1) });
    front(FACE, vAt, POINT, CORE.x, CORE.lo, CORE.hi, { decks, cuts, tall: 17, long: 118, red: stripe, piers: piers(1) });
    // Round the hole: the same, with nothing over it.
    front(FACE, vAt, -POINT, POINT, CORE.lo, CORE.hi, { keep: clear, decks, bare: true });
    // Its edges cut off above and below, and the keel.
    const skin = { front: null };
    H.solid(F1, trap(-CORE.x, CORE.x, CORE.hi, 190, 40), m - 60, trap(-CORE.x, CORE.x, CORE.hi, 190, 40), C.hull, skin);
    H.solid(F1, trap(-CORE.x, CORE.x, LOW, CORE.lo, 0, 40), m - 60, trap(-CORE.x, CORE.x, LOW, CORE.lo, 0, 40), C.low, skin);
    front(H, flat(F1), -CORE.x + 40, CORE.x - 40, CORE.hi, 190, { decks: [180], cuts: [CORE.hi + 4] });
    H.solid(F1, rect(-60, 60, -272, LOW), F1 + 180, rect(-110, 110, -300, LOW), C.low, skin); H.solid(F1 + 180, rect(-110, 110, -300, LOW), m - 400, rect(-110, 110, -300, LOW), C.low, skin);
    // The hole: a lit frame, the way in.
    for (const [x0, x1, y0, y1] of [[-hw - 2, hw + 2, hh, hh + 1.2], [-hw - 2, hw + 2, lo - 1.2, lo], [-hw - 2, -hw - 0.8, lo, hh], [hw + 0.8, hw + 2, lo, hh]]) FACE.block(F0 - 0.2, F0, x0, x1, y0, y1, look(AMBER, LAMP, 0.95), { front: null });
    for (const x of [-hw - 1.4, hw + 1.4]) for (const y of [lo - 0.6, hh + 0.6]) mark(F0 - 1, x, y, 2.4);
    // Lights along its top edge, down its point, and at its corners.
    for (let x = -CORE.x + 24; x <= CORE.x - 24 + 1e-6; x += 46) mark(vAt(x) - 1.5, x, CORE.hi, 3.5);
    for (let y = CORE.lo + 20; y < CORE.hi; y += 60) for (const x of [-POINT, POINT]) mark(F0 - 1.5, x, y, 3);
    for (const side of [-1, 1]) {
      for (const y of [CORE.hi, CORE.lo, 190]) mark(vAt(CORE.x) - 2, side * (y === 190 ? CORE.x - 40 : CORE.x), y, 5);
      strobe(F1 - 2, side * (CORE.x - 40), 190, side > 0 ? 0 : 1);
    }

    // Tiers, stepping back and up to the bridge: each narrower at its top
    // than at its foot, its front leaning well back.
    // tier(s0, back, s1, w0, w1, y0, y1): from s0 (its foot) to s1, half as
    // wide as w0 at its foot and w1 at its top; its top edge `back` behind its foot.
    const tier = (s0, back, s1, w0, w1, y0, y1, l = C.hull) => H.solid(s0, [[-w0, y0], [w0, y0], [-w1, y1], [w1, y1]], s1, [[-w0, y0], [w0, y0], [-w1, y1], [w1, y1]], l, { under: null, front: null }, [back, 0]);
    const T2 = F1 + 30, T3 = T2 + 150, TOWER = f + 640;
    tier(T2, 64, m - 300, 214, 168, 190, 270); tier(T3, 44, m - 560, 140, 104, 270, 330);
    front(H, leans(T2, 64, 190, 270), -168, 168, 190, 270, { decks: [206, 232, 256], cuts: [228], long: 84, red: (x) => Math.abs(x) < 16, piers: [-150, -52, 52, 150].map((x) => [x, 5, 6]) });
    front(H, leans(T3, 44, 270, 330), -104, 104, 270, 330, { decks: [288, 318], cuts: [300] });
    for (const side of [-1, 1]) { mark(T2 + 62, side * 168, 270, 4.5); mark(T2 - 1, side * 214, 190, 3.5); mark(T3 + 42, side * 104, 330, 4.5); mark(T3 - 1, side * 140, 270, 3.5); }
    // The bridge: low and wide, with a band of light across its front and its
    // wings out either side; masts behind.
    tier(TOWER, 56, TOWER + 360, 86, 62, 330, 440); tier(TOWER + 70, 30, TOWER + 320, 62, 40, 440, 462);
    const tAt = leans(TOWER, 56, 330, 440), bridge = look(BRIDGE, LAMP, 1);
    front(H, tAt, -66, 66, 330, 408, { decks: [350, 372, 394], piers: [[-58, 5, 5], [58, 5, 5]] });
    for (let x = -64; x < 64; x += 8) H.quad([tAt(x, 418) - 0.4, x + 0.6, 418], [tAt(x, 418) - 0.4, x + 7.4, 418], [tAt(x, 426) - 0.4, x + 7.4, 426], [tAt(x, 426) - 0.4, x + 0.6, 426], bridge, [TOWER + 200, x, 420]);
    H.block(TOWER + 44, TOWER + 60, -70, 70, 427, 431, C.trim);
    H.solid(TOWER + 46, trap(-130, 130, 408, 426, 6, 20), TOWER + 96, trap(-130, 130, 408, 426, 6, 20), C.hull);
    for (const side of [-1, 1]) {
      mark(TOWER + 46, side * 130, 424, 4.5); mark(TOWER - 1, side * 86, 330, 3.5); mark(TOWER + 55, side * 62, 440, 4);
      H.block(TOWER + 45.6, TOWER + 46, side * 90 - 18, side * 90 + 18, 416, 420, bridge, { front: null });
    }
    mast(H, TOWER + 150, -26, 462, 590, 0); mast(H, TOWER + 190, 24, 462, 560); mast(H, TOWER + 250, 0, 462, 520);
    for (const x of [-46, 46]) mast(H, TOWER + 300, x, 462, 500);

    // Its guns: on each deck, laid down the way.
    gun(H, f + 60, 0, CORE.hi, 30);
    for (const x of [-120, 120]) gun(H, f + 126, x, CORE.hi, 28);
    for (const x of [-222, 222]) gun(H, F1 + 20, x, 190, 16);
    for (const x of [-90, 90]) gun(H, T2 + 110, x, 270, 28);
    gun(H, T3 + 110, 0, 330, 30);
    for (const x of [-60, 60]) gun(H, T3 + 190, x, 330, 26);
    gun(H, TOWER + 460, 0, 330, 26);

    // Wings either side of it, with engines at their ends; on the stern,
    // round the bay's mouth, the main engines.
    const E = fleet.yard.paints('theirs', 1), engine = (s, x, y, r, long) => { fleet.yard.cone(S, E, s, x, y, r, 1); fleet.yard.fire(S, E, s, x, y, r, 1, long, 'theirs', fires); };
    const stern = look(dim(HULL, 0.24));
    for (const side of [-1, 1]) {
      const sx = (x) => side * x, xs = (x0, x1) => (side > 0 ? [x0, x1] : [-x1, -x0]);
      const [i0, i1] = xs(CORE.x, CORE.x + 20), [w0, w1] = xs(CORE.x, CORE.x + 140), none = { [side > 0 ? 'left' : 'right']: null, front: null };
      H.solid(f + 320, rect(i0, i1, -110, 20), f + 480, rect(w0, w1, -170, 60), C.hull, none); S.solid(f + 480, rect(w0, w1, -170, 60), m - 40, rect(w0, w1, -170, 60), C.hull, { [side > 0 ? 'left' : 'right']: null, back: null, front: stern });
      strobe(f + 318, sx(CORE.x + 10), 20, side > 0 ? 1 : 0);
      for (let s = f + 600; s < m - 100; s += 300) { mark(s, sx(CORE.x + 140), 60, 4); mark(s, sx(CORE.x + 140), -170, 4); }
      for (let s = f + 640; s < m - 300; s += 500) gun(H, s, sx(CORE.x + 70), 60, 20);
      for (const y of [-108, 2]) engine(m - 34, sx(CORE.x + 70), y, 44, 420);
      for (const y of [-115, 95]) engine(m + 6, sx(145), y, 38, 360);
    }
    // The stern, darker, because the sun is on it: the same as the face, but
    // seen from beyond it (`turned`), and a hood of armour round the bay's mouth.
    if (bay) {
      const bw = wallX(m), btop = roofY(m) + 22, blo = floorY(m), NEAR_IT = 62, coat = dim(HULL, 0.2), turned = heap(far, (s, x, y) => P(2 * m - s, x, y)), wall = look(coat);
      const outside = (x0, x1, y0, y1) => x1 < -bw - 7 || x0 > bw + 7 || y1 < blo - 7 || y0 > btop + 7;
      const how = { coat, shine: 3, decks: [-186, -62, 4, 62, 138], cuts: [-52, 28], tall: 15, long: 72, red: (x) => Math.abs(Math.abs(x) - 226) < 14 };
      for (const side of [-1, 1]) front(turned, flat(m), side > 0 ? NEAR_IT : -CORE.x, side > 0 ? CORE.x : -NEAR_IT, CORE.lo, CORE.hi, { ...how, piers: [NEAR_IT + 7, 206, CORE.x - 7].map((x, k) => [side * x, k === 1 ? 5 : 7, [12, 8, 10][k]]) });
      front(turned, flat(m), -NEAR_IT, NEAR_IT, CORE.lo, CORE.hi, { ...how, cuts: [], bare: true, keep: outside });
      for (const [x0, x1, y0, y1] of [[-NEAR_IT, -bw, CORE.lo, CORE.hi], [bw, NEAR_IT, CORE.lo, CORE.hi], [-bw, bw, btop, CORE.hi], [-bw, bw, CORE.lo, blo]]) S.block(m - 16, m, x0, x1, y0, y1, wall);
      for (const [x0, x1, y0, y1] of [[-CORE.x, -CORE.x + 1, CORE.lo, CORE.hi], [CORE.x - 1, CORE.x, CORE.lo, CORE.hi], [-CORE.x, CORE.x, CORE.hi - 1, CORE.hi], [-CORE.x, CORE.x, CORE.lo, CORE.lo + 1]]) S.block(m - 16, m, x0, x1, y0, y1, wall);
      const [i, o] = [0.5, 6.5], ring = (g, h) => [[[-bw - h, blo - h], [bw + h, blo - h], [-bw - h, blo - g], [bw + h, blo - g]], [[-bw - h, btop + g], [bw + h, btop + g], [-bw - h, btop + h], [bw + h, btop + h]], [[-bw - h, blo - g], [-bw - g, blo - g], [-bw - h, btop + g], [-bw - g, btop + g]], [[bw + g, blo - g], [bw + h, blo - g], [bw + g, btop + g], [bw + h, btop + g]]], foot = ring(i, o), lip = ring(i + 1.5, o - 2);
      for (let k = 0; k < 4; k++) S.solid(m, foot[k], m + 8, lip[k], look(dim(HULL, 0.34), PLATE, 0, 0.3), { back: null });
      for (const side of [-1, 1]) for (let y = blo; y < btop; y += 3) S.block(m - 0.4, m + 0.05, side * bw - 0.3, side * bw + 0.3, y, y + 1.4, look(Math.round(y / 3) % 2 ? HAZARD : [0.05, 0.05, 0.05], LAMP, 1));
    }
  }
  for (const [H, mat] of heaps) if (H.faces) { const q = H.mesh(mat); q.name = 'flagship'; group.add(q); }

  // --- Its lights, drawn --------------------------------------------------------------
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const strobeMats = [0, 1].map(() => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  // Each light's glow: a dot as big as the light, but never smaller than a
  // few pixels, so that the ship's lights show from a long way off.
  const dotU = { uScale: { value: 500 }, uMin: { value: 3 } };
  const dotMat = new THREE.ShaderMaterial({
    uniforms: dotU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 tint; attribute float spread; uniform float uScale, uMin; varying vec3 vTint;
      void main() { vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(spread * uScale / max(1.0, -mv.z), uMin, 40.0); }`,
    fragmentShader: `varying vec3 vTint;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - r); gl_FragColor = vec4(vTint * (0.25 * k + 0.75 * k * k * k) * 1.1, 1.0); }`,
  });
  const points = (list) => {
    const pos = [], tint = [], spread = [];
    for (let i = 0; i < list.length; i += 3) { pos.push(...list[i]); tint.push(...list[i + 1]); spread.push(list[i + 2]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('spread', new THREE.Float32BufferAttribute(spread, 1));
    const q = new THREE.Points(g, dotMat);
    q.frustumCulled = false;
    return q;
  };
  const steady = new THREE.Group(), flashes = strobes.map((q, i) => { const g = new THREE.Group(); g.add(q.mesh(strobeMats[i]), points(dots[1 + i])); return g; });
  steady.add(marks.mesh(lightMat), points(dots[0]), fleet.flames(fires));
  group.add(steady, ...flashes);

  // on: false once it has gone up. scale: how many pixels a metre is, a metre away.
  const frame = (clock, on, scale, ratio) => {
    dotU.uScale.value = scale; dotU.uMin.value = 4.5 * ratio;
    steady.visible = on;
    flashes.forEach((m, i) => { const t = (clock + i * 0.6) % 1.2; m.visible = on && t < 0.09; });
  };
  return { group, frame };
}
