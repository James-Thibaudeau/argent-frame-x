// cars.js — the train's plain cars, made in code. Stage 5's path lays its
// train as a list of cars (stage.js, layTrain), drawn by desert.js, and the
// storm's last cars lie behind the engine (storm.js): both are built here by
// buildCar, so that a car looks the same either side of the arena's gate.
//
// A car is built in its own space, about its middle: s along it (the front is
// +s, which is -z), x across it, y up from the sand the rails lie on. What it
// is comes from its name, and its size from its len, h (to the top of it,
// from the sand) and hx (half its width): the body fills the box the rules
// make of it. Charcoal and rust, the enemy's, with red lamps at its corners.
//
// The cars are twice the size they were first built (GROWN): each is drawn as
// it was then, half its size, and doubled, so that everything on it grows with
// it and the numbers below are those of the car as first built.
// What stands on it is not drawn here: the turrets on a gun car are enemies
// (foes.js), and the battle car is a model of its own (battlecar.js).

import { GUN_SPOTS } from '../stage.js';

// Colours, linear: metal and paint well under 1, lights over it.
export const CHAR = [0.24, 0.23, 0.25], DARK = [0.1, 0.095, 0.105], RUST = [0.44, 0.13, 0.08], STEEL = [0.4, 0.39, 0.4];
export const TARP = [0.3, 0.25, 0.17], AMBER = [2.2, 1.0, 0.25], RED = [2.4, 0.25, 0.12];
const OCHRE = [0.42, 0.28, 0.1], SLATE = [0.15, 0.19, 0.24], OLIVE = [0.2, 0.21, 0.13];
const GROWN = 2;
export const DECK = 3.2 * GROWN;         // the top of a car's underframe
export const WHEEL = 1.2 * GROWN;        // a wheel's radius

// Builds car c into two heaps (world.js's Mass): solid, its metal; glow, its
// lamps. Returns where its wheels are, { s, x } about its middle, each WHEEL in
// radius with its axle across, for whoever draws them.
export function buildCar(c, solid, glow) {
  const len = c.len / GROWN, h = c.h / GROWN, hx = c.hx / GROWN, half = len / 2, wheels = [];
  const L = (s, x, y) => [x * GROWN, y * GROWN, -s * GROWN];
  // A block from a to b along it, x0 to x1 across, y0 to y1 up.
  const box = (a, b, x0, x1, y0, y1, col, heap = solid) => heap.box([L(a, x0, y0), L(b, x0, y0), L(a, x1, y0), L(b, x1, y0), L(a, x0, y1), L(b, x0, y1), L(a, x1, y1), L(b, x1, y1)], col);
  // A beam from one point to another, square in section, w across.
  const beam = (p, q, w, col) => {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, t = d.map((v) => v / l);
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const a = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]], al = Math.hypot(...a);
    const u = a.map((v) => v / al * w * GROWN / 2), v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const at = (e, i, j) => [e[0] + u[0] * i + v[0] * j, e[1] + u[1] * i + v[1] * j, e[2] + u[2] * i + v[2] * j];
    solid.box([at(p, -1, -1), at(q, -1, -1), at(p, 1, -1), at(q, 1, -1), at(p, -1, 1), at(q, -1, 1), at(p, 1, 1), at(q, 1, 1)], col);
  };
  const deck = c.name === 'box' || c.name === 'tender' ? 3 : DECK / GROWN;

  // The underframe, a bogie at each end, and the coupling ahead.
  box(-half + 1, half - 1, -hx + 0.6, hx - 0.6, 1.6, deck, DARK);
  for (const e of [-1, 1]) {
    box(e * (half - 6) - 3.4, e * (half - 6) + 3.4, -hx + 1.4, hx - 1.4, 0.6, 1.8, STEEL);
    for (const k of [-1.7, 1.7]) for (const side of [-1, 1]) wheels.push({ s: (e * (half - 6) + k) * GROWN, x: side * (hx - 1.3) * GROWN });
  }
  box(half - 0.4, half + 1.6, -0.6, 0.6, 2.1, 2.9, STEEL);

  if (c.name === 'tender') {
    box(-half + 0.4, half - 0.4, -hx, hx, deck, h - 1.2, CHAR);
    box(-half + 1.2, half - 1.2, -hx + 0.8, hx - 0.8, h - 1.2, h, RUST);
    box(-half + 0.2, half - 0.2, -hx - 0.1, hx + 0.1, deck + 1.4, deck + 2.0, RUST);
    for (const k of [-1, 1]) box(k * half * 0.45 - 2, k * half * 0.45 + 2, -2, 2, h, h + 0.3, STEEL);
  } else if (c.name === 'flat') {
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.7, RUST);
    if (h > deck + 1.5) {
      // What it carries, under a tarpaulin lashed down over it: a machine, its
      // shape showing through, or the storm's low loads.
      if (h > 7) {
        box(-half + 1.5, half - 1.5, -hx + 0.4, hx - 0.4, deck + 0.7, h - 2.6, TARP);
        box(-half + 4, half * 0.15, -hx + 1, hx - 1, h - 2.6, h, TARP);
        box(half * 0.15, half - 3, -hx + 1.8, hx - 1.8, h - 2.6, h - 1.2, TARP);
        box(-half + 0.8, -half + 2.4, -hx + 0.6, hx - 0.6, deck + 0.7, deck + 2.4, DARK);
      } else box(-half + 1.2, half - 1.2, -hx + 0.4, hx - 0.4, deck + 0.7, h, TARP);
      for (let k = -half + 4; k < half - 2; k += 5) box(k - 0.15, k + 0.15, -hx + 0.3, hx - 0.3, deck + 0.6, h + 0.08, DARK);
    } else {
      // Bare: stakes along its edges.
      for (let k = -half + 3; k < half - 1; k += 6) for (const side of [-1, 1]) box(k - 0.2, k + 0.2, side * hx - 0.3 * side - 0.2, side * hx - 0.3 * side + 0.2, deck + 0.7, h, STEEL);
    }
  } else if (c.name === 'box') {
    box(-half + 0.3, half - 0.3, -hx, hx, deck, h - 0.6, CHAR);
    box(-half + 0.1, half - 0.1, -hx - 0.05, hx + 0.05, h - 0.6, h, DARK);
    // Ribs down its sides, a door in each, and a red band.
    for (let k = -half + 2; k <= half - 2; k += 4) box(k - 0.25, k + 0.25, -hx - 0.2, hx + 0.2, deck, h - 0.6, DARK);
    box(-4, 4, -hx - 0.3, hx + 0.3, deck + 0.4, h - 1.6, STEEL);
    box(-half + 0.3, half - 0.3, -hx - 0.12, hx + 0.12, h - 3.2, h - 2.4, RUST);
  } else if (c.name === 'tanker') {
    // A long round tank on its deck, as near as boxes go.
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.6, DARK);
    const r = (h - deck - 0.6) / 2, mid = deck + 0.6 + r, wide = Math.min(1.05, (hx + 0.1) / r);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI - Math.PI / 2, a1 = ((i + 1) / 8) * Math.PI - Math.PI / 2;
      const x0 = Math.sin(a0) * r * wide, x1 = Math.sin(a1) * r * wide, up = Math.cos(Math.min(Math.abs(a0), Math.abs(a1))) * r;
      box(-half + 1.5, half - 1.5, Math.min(x0, x1) - 0.1, Math.max(x0, x1) + 0.1, mid - up, mid + up, i % 2 ? CHAR : [0.13, 0.12, 0.13]);
    }
    box(-2, 2, -1.2, 1.2, h - 0.3, h, STEEL);
    box(-half + 1.5, half - 1.5, -0.25, 0.25, h - 0.05, h + 0.1, RUST);
    for (const e of [-1, 1]) box(e * (half - 1.6) - 0.3, e * (half - 1.6) + 0.3, -r * wide - 0.3, r * wide + 0.3, deck + 0.6, h - 0.4, DARK);
  } else if (c.name === 'stack') {
    // Containers two high, each a colour of its own, ribbed.
    const mid = deck + (h - deck) / 2, cols = [[OCHRE, SLATE], [SLATE, RUST], [OLIVE, OCHRE], [RUST, CHAR]][(c.car || 0) % 4];
    for (const [y0, y1, col] of [[deck, mid - 0.1, cols[0]], [mid + 0.1, h, cols[1]]]) {
      box(-half + 0.5, half - 0.5, -hx, hx, y0, y1, col);
      for (let k = -half + 2; k <= half - 2; k += 1.6) box(k - 0.2, k + 0.2, -hx - 0.12, hx + 0.12, y0 + 0.3, y1 - 0.3, col.map((v) => v * 0.7));
      for (const e of [-1, 1]) box(e * (half - 0.6) - 0.3, e * (half - 0.6) + 0.3, -hx - 0.15, hx + 0.15, y0, y1, DARK);
    }
  } else if (c.name === 'gun') {
    // An armoured car, low: sloped plates down its sides, its roof ringed where
    // each of its turrets stands.
    box(-half + 0.4, half - 0.4, -hx, hx, deck, h - 1.4, CHAR);
    box(-half + 0.8, half - 0.8, -hx + 0.7, hx - 0.7, h - 1.4, h, DARK);
    box(-half + 0.2, half - 0.2, -hx - 0.15, hx + 0.15, deck + 0.6, deck + 1.3, RUST);
    for (let k = -half + 3; k <= half - 3; k += 3) for (const side of [-1, 1]) box(k - 0.9, k + 0.9, side * (hx + 0.1) - 0.15, side * (hx + 0.1) + 0.15, deck + 1.6, h - 1.8, DARK);
    for (const [ds, x] of (GUN_SPOTS[c.guns || 1] || []).map(([a, b]) => [a / GROWN, b / GROWN])) box(ds - 2.2, ds + 2.2, x - 2.2, x + 2.2, h - 0.1, h + 0.25, STEEL);
    for (const e of [-1, 1]) box(e * (half - 1.2) - 0.25, e * (half - 1.2) + 0.25, -0.8, 0.8, h - 0.5, h - 0.1, AMBER, glow);
  } else if (c.name === 'carrier') {
    // Racks of drones, open at the sides: posts, shelves, and on each shelf a
    // row of them, folded, with a lamp each.
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.6, DARK);
    box(-half + 0.3, half - 0.3, -hx + 0.5, hx - 0.5, h - 0.7, h, CHAR);
    for (let k = -half + 1; k <= half - 1; k += (len - 2) / 6) for (const side of [-1, 1]) box(k - 0.35, k + 0.35, side * (hx - 0.4) - 0.35, side * (hx - 0.4) + 0.35, deck + 0.6, h - 0.7, STEEL);
    const shelves = Math.max(1, Math.floor((h - deck - 1.3) / 2.6));
    for (let i = 0; i < shelves; i++) {
      const y = deck + 0.6 + i * (h - deck - 1.3) / shelves;
      box(-half + 0.8, half - 0.8, -hx + 0.6, hx - 0.6, y, y + 0.25, DARK);
      for (let k = -half + 3; k <= half - 3; k += 3.4) for (const side of [-1, 1]) {
        box(k - 1.1, k + 1.1, side * 2.2 - 1.5, side * 2.2 + 1.5, y + 0.25, y + 1.0, CHAR);
        box(k - 0.25, k + 0.25, side * 2.2 - 0.25, side * 2.2 + 0.25, y + 1.0, y + 1.25, RED, glow);
      }
    }
  } else if (c.name === 'crane') {
    // A cab at its back end, and a crane on a ring in its middle, its jib out
    // over the side it is marked for (side), with its hook hanging.
    const side = c.side || 1, jibY = 9, out = hx + 12;
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.7, RUST);
    box(-half + 1, -half + 10, -hx + 0.3, hx - 0.3, deck + 0.7, h, CHAR);
    box(-half + 1.2, -half + 9.8, -hx + 0.2, hx - 0.2, h - 1.8, h - 1.1, DARK);
    box(-3, 3, -3, 3, deck + 0.7, deck + 1.4, STEEL);
    box(-2.2, 2.2, -2.2, 2.2, deck + 1.4, h, OCHRE);
    // Its post, a lattice up to the jib, and the jib: two chords and the bracing between.
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) beam(L(a * 1.1, b * 1.1, h), L(a * 1.1, b * 1.1, jibY + 2.5), 0.35, OCHRE);
    for (let y = h; y < jibY + 2; y += 1.6) for (const a of [-1, 1]) beam(L(a * 1.1, -1.1, y), L(a * 1.1, 1.1, y + 1.6), 0.2, OCHRE);
    for (const [y, w] of [[jibY, 0.45], [jibY + 2.5, 0.35]]) for (const a of [-1, 1]) beam(L(a * 1.1, -side * 2, y), L(a * 0.4, side * out, y + (y > jibY ? -1.2 : 0)), w, OCHRE);
    for (let x = 0; x < out - 1; x += 1.8) beam(L(0, side * x, jibY), L(0, side * (x + 1.8), jibY + 2.5 - 1.2 * (x + 1.8) / out), 0.18, OCHRE);
    beam(L(0, side * (out - 1), jibY), L(0, side * (out - 1), jibY - 4), 0.08, DARK);
    box(-0.5, 0.5, side * (out - 1) - 0.5, side * (out - 1) + 0.5, jibY - 5, jibY - 4, STEEL);
    box(-0.3, 0.3, side * out - 0.3, side * out + 0.3, jibY - 0.2, jibY + 0.3, RED, glow);
  }
  // Lamps at its corners, red.
  for (const e of [-1, 1]) for (const side of [-1, 1]) box(e * (half - 0.6) - 0.3, e * (half - 0.6) + 0.3, side * hx - 0.12, side * hx + 0.12, h - 1.2, h - 0.8, RED, glow);
  return wheels;
}
