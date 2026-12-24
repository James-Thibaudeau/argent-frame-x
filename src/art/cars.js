// cars.js — the train's plain cars, made in code. Stage 5's path lays its
// train as a list of cars (stage.js, layTrain), drawn by desert.js, and the
// storm's last cars lie behind the engine (storm.js): both are built here by
// buildCar, so that a car looks the same either side of the arena's gate.
//
// A car is built in its own space, about its middle: s along it (the front is
// +s, which is -z), x across it, y up from the sand the rails lie on. What it
// is comes from its name, and its size from its len, h (to the top of it,
// from the sand) and hx (half its width): the body fills the box the rules
// make of it, and no fitting stands more than a step over that. Which of
// its kind it is comes from where it is in the train (numbered(), which gives
// it its `no` and its `look`): what it carries, its paint, and the number on
// its roof, painted to be read from behind and above.
//
// The cars are twice the size they were first built (GROWN): each is drawn as
// it was then, half its size, and doubled, so that everything on it grows with
// it and the numbers below are those of the car as first built.
// What stands on it is not drawn here: the turrets on a gun car are enemies
// (foes.js), and the battle car is a model of its own (battlecar.js). A gun
// car's roof is kept plain and dark about them, ringed in ochre, so that they
// stand out on it.
//
// What a face is made of is its colour and what that is a colour of (made():
// paint, zinc, cloth, planks and so on), and carPaint() is the material that
// draws them all: paint worn through at the edges, ribs, planks, stripes and
// numbers, sand lying on what faces up and dust up the sides. carMesh() makes
// the mesh it wants out of a heap.

import * as THREE from 'three';
import { GUN_SPOTS } from '../stage.js';
import { noise, relief } from './peaks.js';

// Colours, linear: metal and paint well under 1, lights over it.
export const CHAR = [0.24, 0.23, 0.25], DARK = [0.1, 0.095, 0.105], RUST = [0.44, 0.13, 0.08], STEEL = [0.4, 0.39, 0.4];
export const AMBER = [2.2, 1.0, 0.25], RED = [2.4, 0.25, 0.12];
const OCHRE = [0.46, 0.29, 0.09], SLATE = [0.13, 0.19, 0.26], OLIVE = [0.2, 0.22, 0.12], BONE = [0.5, 0.46, 0.38], OXIDE = [0.33, 0.12, 0.08];
const ZINC = [0.42, 0.43, 0.44];
const TARPS = [[0.32, 0.26, 0.17], [0.15, 0.2, 0.15], [0.17, 0.21, 0.27]], TIMBER = [0.36, 0.24, 0.13], ROPE = [0.5, 0.42, 0.28];
const GROWN = 2;
export const DECK = 3.2 * GROWN;         // the top of a car's underframe
export const WHEEL = 1.2 * GROWN;        // a wheel's radius

// What a colour is a colour of. A heap (world.js's Mass) keeps three numbers
// for a face's colour, each under 1 for metal, so the kind rides on the first.
const KINDS = ['paint', 'zinc', 'cloth', 'planks', 'grate', 'stripes', 'number', 'ribs', 'round'], ON = 8;
const made = (col, kind) => [col[0] % ON + ON * KINDS.indexOf(kind), col[1], col[2]];

// A train's cars, given in order from its front, each with its number (`no`)
// and which of its kind it is (`look`): the next one of a kind is always the
// next look, and the storm's cars, which are the path's first, get the same.
const LOOKS = { flat: 12, box: 4, tanker: 4, stack: 12, carrier: 3 };
export function numbered(cars) {
  const met = {};
  return cars.map((c, i) => {
    const kind = c.name === 'flat' ? `flat${c.h > 9 ? ' high' : ''}` : c.name, n = met[kind] = (met[kind] ?? -1) + 1;
    return { ...c, no: i + 1, look: n % (LOOKS[c.name] || 1) };
  });
}

// Builds car c into two heaps (world.js's Mass): solid, its metal; glow, its
// lamps. Returns where its wheels are, { s, x } about its middle, each WHEEL in
// radius with its axle across, for whoever draws them.
export function buildCar(c, solid, glow) {
  const len = c.len / GROWN, h = c.h / GROWN, hx = c.hx / GROWN, half = len / 2, wheels = [], look = c.look || 0;
  const L = (s, x, y) => [x * GROWN, y * GROWN, -s * GROWN];
  // A block from a to b along it, x0 to x1 across, y0 to y1 up.
  const box = (a, b, x0, x1, y0, y1, col, heap = solid) => heap.box([L(a, x0, y0), L(b, x0, y0), L(a, x1, y0), L(b, x1, y0), L(a, x0, y1), L(b, x0, y1), L(a, x1, y1), L(b, x1, y1)], col);
  // The same with the edges of its top cut off by k, and what its top is of.
  const slab = (a, b, x0, x1, y0, y1, k, col, top = col) => {
    const y = y1 - k, mid = L((a + b) / 2, (x0 + x1) / 2, y0), q = (p, r, t, u, of) => solid.quad(p, r, t, u, of, mid, true);
    q(L(a, x0, y0), L(b, x0, y0), L(b, x0, y), L(a, x0, y), col); q(L(a, x1, y0), L(b, x1, y0), L(b, x1, y), L(a, x1, y), col);
    q(L(a, x0, y0), L(a, x1, y0), L(a, x1, y), L(a, x0, y), col); q(L(b, x0, y0), L(b, x1, y0), L(b, x1, y), L(b, x0, y), col);
    q(L(a, x0, y), L(b, x0, y), L(b - k, x0 + k, y1), L(a + k, x0 + k, y1), col); q(L(a, x1, y), L(b, x1, y), L(b - k, x1 - k, y1), L(a + k, x1 - k, y1), col);
    q(L(a, x0, y), L(a, x1, y), L(a + k, x1 - k, y1), L(a + k, x0 + k, y1), col); q(L(b, x0, y), L(b, x1, y), L(b - k, x1 - k, y1), L(b - k, x0 + k, y1), col);
    q(L(a + k, x0 + k, y1), L(b - k, x0 + k, y1), L(b - k, x1 - k, y1), L(a + k, x1 - k, y1), top);
  };
  // A beam from one point to another, square in section, w across.
  const beam = (p, q, w, col) => {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, t = d.map((v) => v / l);
    const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const a = [up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]], al = Math.hypot(...a);
    const u = a.map((v) => v / al * w * GROWN / 2), v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
    const at = (e, i, j) => [e[0] + u[0] * i + v[0] * j, e[1] + u[1] * i + v[1] * j, e[2] + u[2] * i + v[2] * j];
    solid.box([at(p, -1, -1), at(q, -1, -1), at(p, 1, -1), at(q, 1, -1), at(p, -1, 1), at(q, -1, 1), at(p, 1, 1), at(q, 1, 1)], col);
  };
  // A round thing lying along the car: rings, [s, radius], from end to end,
  // about x and y; wide, how much wider than high; n sides. Closed at an end
  // whose radius is 0. hole: how far in from its ends it is dark, as a pipe is.
  const lying = (x, y, rings, col, n = 20, wide = 1, hole = 0) => {
    const at = (s, r, i) => { const a = (i / n) * Math.PI * 2; return L(s, x + Math.sin(a) * r * wide, y + Math.cos(a) * r); };
    for (let k = 0; k + 1 < rings.length; k++) {
      const [s0, r0] = rings[k], [s1, r1] = rings[k + 1], mid = L((s0 + s1) / 2, x, y);
      for (let i = 0; i < n; i++) solid.quad(at(s0, r0, i), at(s1, r1, i), at(s1, r1, i + 1), at(s0, r0, i + 1), made(col, 'round'), mid, true);
    }
    if (hole) for (const [s, r, e] of [[rings[0][0], rings[0][1], 1], [rings.at(-1)[0], rings.at(-1)[1], -1]]) for (let i = 0; i < n; i += 2) solid.quad(at(s + e * 0.02, 0, 0), at(s + e * 0.02, r * 0.86, i), at(s + e * 0.02, r * 0.86, i + 1), at(s + e * 0.02, r * 0.86, i + 2), [0.02, 0.018, 0.02], L(s - e, x, y), false);
  };
  // A round thing standing on it, with a lid.
  const drum = (s, x, r, y0, y1, col, n = 12, r1 = r, lid = col) => {
    const at = (rr, y, i) => { const a = (i / n) * Math.PI * 2; return L(s + Math.cos(a) * rr, x + Math.sin(a) * rr, y); }, mid = L(s, x, y0);
    for (let i = 0; i < n; i++) solid.quad(at(r, y0, i), at(r, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i), made(col, 'round'), mid, true);
    for (let i = 0; i < n; i += 2) solid.quad(L(s, x, y1), at(r1, y1, i), at(r1, y1, i + 1), at(r1, y1, i + 2), lid, mid, true);
  };
  // A hatch lying on what is at y: its frame, its lid, two hinges and a handle.
  const hatch = (s, x, ls, lx, y, col) => {
    box(s - ls, s + ls, x - lx, x + lx, y, y + 0.12, DARK);
    slab(s - ls + 0.12, s + ls - 0.12, x - lx + 0.12, x + lx - 0.12, y + 0.1, y + 0.26, 0.06, col);
    for (const k of [-0.5, 0.5]) box(s + ls * k - 0.12, s + ls * k + 0.12, x - lx - 0.06, x - lx + 0.3, y + 0.1, y + 0.31, STEEL);
    box(s - 0.35, s + 0.35, x + lx - 0.42, x + lx - 0.3, y + 0.26, y + 0.34, STEEL);
  };
  // A mushroom of a ventilator.
  const vent = (s, x, y, r = 0.42) => { drum(s, x, r * 0.6, y, y + 0.16, DARK, 8); drum(s, x, r, y + 0.14, y + 0.3, ZINC, 12, r * 0.55); };
  // A ladder up a side at s, from y0 to y1, its rails bent over onto the roof.
  const ladder = (s, side, y0, y1, over = 0.9) => {
    for (const k of [-0.36, 0.36]) {
      box(s + k - 0.06, s + k + 0.06, side * (hx + 0.16) - 0.06, side * (hx + 0.16) + 0.06, y0, y1 + 0.24, STEEL);
      if (over) box(s + k - 0.06, s + k + 0.06, Math.min(side * (hx - over), side * (hx + 0.22)), Math.max(side * (hx - over), side * (hx + 0.22)), y1 + 0.16, y1 + 0.27, STEEL);
    }
    for (let y = y0 + 0.3; y < y1; y += 0.62) box(s - 0.36, s + 0.36, side * (hx + 0.16) - 0.045, side * (hx + 0.16) + 0.045, y - 0.05, y + 0.05, STEEL);
    if (over) for (let x = hx - over + 0.15; x < hx; x += 0.42) box(s - 0.36, s + 0.36, side * x - 0.045, side * x + 0.045, y1 + 0.17, y1 + 0.26, STEEL);
  };
  // A walkway along it, from a to b at x: grating on bearers, a kerb each side.
  const walk = (a, b, x, w, y) => {
    for (let k = a + 0.6; k < b; k += 2.4) box(k - 0.1, k + 0.1, x - w - 0.08, x + w + 0.08, y, y + 0.14, DARK);
    box(a, b, x - w, x + w, y + 0.12, y + 0.2, made(ZINC, 'grate'));
    for (const e of [-1, 1]) box(a, b, x + e * w - 0.05, x + e * w + 0.05, y + 0.1, y + 0.29, ZINC);
  };
  // What it stands under: ropes or chains over a load, from edge to edge.
  const lash = (s, top, w, col, wide = 0.1) => {
    box(s - wide, s + wide, -w - 0.03, w + 0.03, top, top + 0.07, col);
    for (const e of [-1, 1]) box(s - wide, s + wide, e * (w + 0.02) - 0.05, e * (w + 0.02) + 0.05, deck + 0.7, top + 0.05, col);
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
    slab(-half + 1.2, half - 1.2, -hx + 0.8, hx - 0.8, h - 1.2, h, 0.35, OXIDE, made(OXIDE, 'number'));
    box(-half + 0.2, half - 0.2, -hx - 0.1, hx + 0.1, deck + 1.4, deck + 2.0, RUST);
    for (const k of [-1, 1]) {
      hatch(k * half * 0.62, 0, 1.6, 1.6, h, CHAR);
      walk(-half + 1, half - 1, k * (hx - 0.42), 0.36, h - 1.2);
      ladder(k * (half - 2.2), 1, deck + 0.3, h - 1.2, 0); ladder(k * (half - 2.2), -1, deck + 0.3, h - 1.2, 0);
    }
  } else if (c.name === 'flat') {
    const lying4 = look % 4, bare = h <= deck + 1.5;
    slab(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.7, 0.1, OXIDE, made(TIMBER, 'planks'));
    // Its side rails, with pockets for stakes.
    for (const side of [-1, 1]) box(-half + 0.3, half - 0.3, side * (hx - 0.12) - 0.16, side * (hx - 0.12) + 0.16, deck + 0.1, deck + 0.84, bare ? STEEL : OXIDE);
    const y = deck + 0.7;
    if (bare) {
      for (let k = -half + 3; k < half - 1; k += 6) for (const side of [-1, 1]) box(k - 0.24, k + 0.24, side * hx - 0.3 * side - 0.24, side * hx - 0.3 * side + 0.24, y, h + 0.1, STEEL);
      if (lying4 === 0) {
        // Plates of steel lying two and three deep, chained down.
        for (const [a, b, n] of [[-half + 2, -4.6, 3], [-3.4, 6.2, 2], [7.4, half - 2, 3]]) {
          for (let i = 0; i < n; i++) box(a + (i * 7 % 3) * 0.16, b - (i * 5 % 3) * 0.16, -3.3 + (i * 3 % 4) * 0.1, 3.3 - (i * 5 % 3) * 0.12, y + 0.05 + i * 0.13, y + 0.16 + i * 0.13, i % 2 ? SLATE : STEEL);
          for (const k of [a + 1.6, b - 1.6]) box(k - 0.09, k + 0.09, -hx + 0.2, hx - 0.2, y + 0.05 + n * 0.13, y + 0.13 + n * 0.13, DARK);
        }
      } else if (lying4 === 1) {
        // Nothing but its number, on a plate let into the deck, and a chain left lying.
        box(-6, 6, -3.8, 3.8, y, y + 0.05, made(OXIDE, 'number'));
        for (const [a, x] of [[-14, -2.4], [12, 1.2]]) for (let i = 0; i < 9; i++) box(a + i * 0.5 - 0.2, a + i * 0.5 + 0.2, x + Math.sin(i * 1.1) * 0.8 - 0.12, x + Math.sin(i * 1.1) * 0.8 + 0.12, y, y + 0.14, STEEL);
        for (const e of [-1, 1]) for (const x of [-2.9, 2.9]) hatch(e * 15.5, x, 1.1, 0.8, y - 0.06, CHAR);
      } else if (lying4 === 2) {
        // Rails for the line, in two bundles, on sleepers.
        for (const [a, b, x] of [[-half + 2.4, half - 2.4, -2.1], [-half + 1.6, half - 4.4, 2.1]]) {
          for (let k = a + 1.5; k < b; k += 5.6) box(k - 0.3, k + 0.3, x - 1.7, x + 1.7, y, y + 0.16, TIMBER);
          for (let i = -3; i <= 3; i++) { box(a - (i & 1) * 0.5, b + (i & 1) * 0.4, x + i * 0.44 - 0.07, x + i * 0.44 + 0.07, y + 0.16, y + 0.42, i & 1 ? STEEL : OXIDE); }
          for (let k = a + 4; k < b; k += 9) box(k - 0.1, k + 0.1, x - 1.6, x + 1.6, y + 0.4, y + 0.48, OCHRE);
        }
      } else {
        // Empties going back: crates knocked flat, pallets, and a net over them.
        for (let k = -half + 3, i = 0; k < half - 4; k += 5.4, i++) for (const side of [-1, 1]) {
          const w = 1.5 + (i * 3 + side + 1) % 3 * 0.16, sx = side * 2.15 + ((i * 7) % 5 - 2) * 0.09;
          box(k, k + 4.2, sx - w, sx + w, y, y + 0.14 + ((i + side) & 1) * 0.16, made(i % 3 ? TIMBER : BONE, i % 3 ? 'planks' : 'paint'));
          for (const e of [0.5, 2.1, 3.7]) box(k + e - 0.14, k + e + 0.14, sx - w - 0.06, sx + w + 0.06, y, y + 0.22 + ((i + side) & 1) * 0.16, [0.24, 0.15, 0.08]);
        }
      }
    } else if (h <= 7 || lying4 === 0) {
      // Under a tarpaulin lashed down over it: a machine, its shape showing
      // through, or the storm's low loads.
      const cloth = made(TARPS[(look >> 2) % 3], 'cloth');
      if (h > 7) {
        slab(-half + 1.4, half - 1.4, -hx + 0.4, hx - 0.4, y, h - 2.4, 0.5, cloth);
        slab(-half + 3.4, half * 0.15, -hx + 0.9, hx - 0.9, h - 2.5, h, 0.7, cloth);
        slab(half * 0.15 - 0.2, half - 2.6, -hx + 1.6, hx - 1.6, h - 2.5, h - 1.1, 0.5, cloth);
        box(-half + 0.7, -half + 2.2, -hx + 0.6, hx - 0.6, y, y + 1.6, DARK);
      } else for (const [a, b] of [[-half + 1.2, -0.3], [0.3, half - 1.2]]) slab(a, b, -hx + 0.4, hx - 0.4, y, h, 0.55, cloth);
      for (let k = -half + 4; k < half - 2; k += 4) {
        const high = h <= 7 || k < half * 0.15 ? h : h - 1.1, w = h <= 7 ? hx - 0.42 : k < half * 0.15 ? hx - 0.92 : hx - 1.6;
        lash(k, high, w, ROPE, 0.07);
      }
      for (const x of [-1.6, 1.6]) box(-half + 3, half - 3, x - 0.06, x + 0.06, h - 0.01, h + 0.05, ROPE);
    } else if (lying4 === 1) {
      // Pipe, in two lengths and three layers, on timbers, strapped.
      const r = (h - y - 0.35) / (2 + 1.74 * 2), wide = [-2, -1, 0, 1, 2];
      const across = (hx - 0.35 - r) / 2;
      for (const [a, b, col] of [[-half + 1.4, -0.5, look & 4 ? SLATE : OXIDE], [0.5, half - 1.4, BONE]]) {
        for (let layer = 0; layer < 3; layer++) for (const k of layer === 1 ? [-1.5, -0.5, 0.5, 1.5] : wide) {
          lying(k * across, y + 0.35 + r + layer * r * 1.74, [[a + ((k * 5 + layer * 3) % 3) * 0.12, r], [b + ((k * 3 + layer) % 3) * 0.12, r]], col, 12, across / r / 2 * 0.98, 1);
        }
        for (const k of [a + 2.5, (a + b) / 2, b - 2.5]) { box(k - 0.3, k + 0.3, -hx + 0.3, hx - 0.3, y, y + 0.35, TIMBER); lash(k, h, hx - 0.33, OCHRE, 0.13); }
      }
    } else if (lying4 === 2) {
      // Crates and steel boxes, no two of a size, to the top.
      let k = -half + 1.2, i = look;
      while (k < half - 4) {
        const long = Math.min(half - 1.2 - k, 5.2 + (i * 5) % 4 * 1.3), cut = ((i * 3) % 5 - 2) * 0.45;
        for (const side of [-1, 1]) {
          const n = (i * 2 + (side > 0 ? 1 : 0)) % 5, y1 = h - [0, 1.1, 0.35, 0, 1.7][n], x0 = side > 0 ? cut + 0.1 : -hx + 0.35, x1 = side > 0 ? hx - 0.35 : cut - 0.1;
          if (n === 1 || n === 3) {
            slab(k + 0.12, k + long - 0.12, x0, x1, y, y1, 0.12, n === 1 ? OLIVE : SLATE, made(n === 1 ? OLIVE : SLATE, 'ribs'));
            for (const e of [0.2, long - 0.2]) box(k + e - 0.14, k + e + 0.14, x0 - 0.05, x1 + 0.05, y, y1 + 0.06, DARK);
          } else {
            box(k + 0.12, k + long - 0.12, x0, x1, y, y1 - 0.1, made(TIMBER, 'planks'));
            for (const e of [0.35, long / 2, long - 0.35]) box(k + e - 0.22, k + e + 0.22, x0 - 0.06, x1 + 0.06, y, y1, [0.25, 0.16, 0.09]);
            for (const e of [x0 + 0.2, x1 - 0.2]) box(k + 0.14, k + long - 0.14, e - 0.18, e + 0.18, y1 - 0.12, y1 - 0.02, [0.25, 0.16, 0.09]);
          }
        }
        lash(k + long / 2 - 0.6, h, hx - 0.32, ROPE, 0.06);
        k += long; i++;
      }
    } else {
      // A turbine in its cradle, flanged, with its casing's bolts, and its box of fittings.
      const r = (h - y - 0.2) / 2, mid = y + 0.2 + r, w = Math.min(1.2, (hx - 0.4) / r);
      const long = [[-half + 3, r * 0.5], [-half + 3.6, r * 0.86], [-8, r * 0.86], [-7.4, r * 0.98], [2, r * 0.98], [2.8, r * 0.74], [half - 9, r * 0.6], [half - 8.6, r * 0.3], [half - 6.4, r * 0.3]];
      lying(0, mid, long, look & 4 ? OLIVE : BONE, 20, w);
      for (const [s, k] of [[-half + 3.8, 0.94], [-12.4, 0.94], [-7.6, 1], [-2.6, 1], [2.1, 1], [7, 0.76], [half - 9.2, 0.68]]) lying(0, mid, [[s - 0.24, 0], [s - 0.24, r * k], [s + 0.24, r * k], [s + 0.24, 0]], STEEL, 20, w);
      box(-half + 3, 2, -0.5, 0.5, mid + r * 0.8, h - 0.02, RUST);
      for (const s of [-half + 5, -10, -0.4, half - 10]) { box(s - 0.7, s + 0.7, -hx + 0.5, hx - 0.5, y, mid - r * 0.45, OCHRE); lash(s + 1.3, mid + r * 0.86, r * 0.7, DARK, 0.08); }
      slab(half - 5.4, half - 1.4, -hx + 0.8, hx - 0.8, y, h - 1.2, 0.15, SLATE, made(SLATE, 'ribs'));
    }
  } else if (c.name === 'box') {
    // A closed van: its roof in sheets with a standing seam between, a walkway
    // down the middle, hatches, ventilators, and a ladder up at each end.
    const paint = [OXIDE, SLATE, BONE, OLIVE][look % 4], roof = [ZINC, OXIDE, RUST, ZINC][look % 4], door = [STEEL, OCHRE, SLATE, RUST][look % 4];
    box(-half + 0.3, half - 0.3, -hx, hx, deck, h - 0.6, paint);
    for (let k = -half + 2; k <= half - 2; k += 4) box(k - 0.25, k + 0.25, -hx - 0.2, hx + 0.2, deck, h - 0.6, paint.map((v) => v * 0.7));
    box(-4, 4, -hx - 0.3, hx + 0.3, deck + 0.4, h - 1.6, door);
    for (const s of [-4.1, 0, 4.1]) box(s - 0.12, s + 0.12, -hx - 0.4, hx + 0.4, deck + 0.3, h - 1.4, DARK);
    box(-half + 0.3, half - 0.3, -hx - 0.12, hx + 0.12, h - 3.2, h - 2.4, RUST);
    // The roof falls away a little to each side of the walkway.
    slab(-half + 0.1, half - 0.1, -hx - 0.1, hx + 0.1, h - 0.7, h - 0.36, 0.12, DARK);
    const n = 9, step = (len - 1) / n;
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const a = -half + 0.5 + i * step, b = a + step - 0.14, x0 = side * 0.4, x1 = side * (hx - 0.12), numbered = i === 4;
      if (numbered && side > 0) continue;
      const of = (i * 5 + look + (side > 0 ? 2 : 0)) % 7 === 0 ? roof.map((v) => v * 0.62) : roof;
      if (numbered) slab(a, b, -hx + 0.12, hx - 0.12, h - 0.4, h, 0.14, roof, made(roof, 'number'));
      else solid.quad(L(a, x0, h), L(b, x0, h), L(b, x1, h - 0.22), L(a, x1, h - 0.22), made(of, 'ribs'), L((a + b) / 2, x0, h - 3), true);
    }
    for (let i = 0; i <= n; i++) { const s = -half + 0.43 + i * step; for (const side of [-1, 1]) solid.box([L(s - 0.08, 0, h - 0.1), L(s + 0.08, 0, h - 0.1), L(s - 0.08, side * hx, h - 0.34), L(s + 0.08, side * hx, h - 0.34), L(s - 0.08, 0, h + 0.1), L(s + 0.08, 0, h + 0.1), L(s - 0.08, side * hx, h - 0.12), L(s + 0.08, side * hx, h - 0.12)], DARK); }
    const gap = step / 2 + 0.4;
    walk(-half + 0.6, -gap, 0, 0.55, h); walk(gap, half - 0.6, 0, 0.55, h);
    for (const [s, x] of [[-half + 4.4, 2.6], [half - 4.4, -2.6], [half - 8.8, 2.6]]) hatch(s, x, 1.3, 1.1, h - 0.16, door);
    for (const [s, x] of [[-half + 4.6, -2.4], [-7, -2.4], [-7, 2.4], [7, -2.4], [half - 4.6, 2.4]]) vent(s, x, h - 0.16, 0.55);
    for (const e of [-1, 1]) { ladder(e * (half - 1.4), e, deck - 0.6, h - 0.1); ladder(e * (half - 1.4), -e, deck - 0.6, h - 0.1); }
  } else if (c.name === 'tanker') {
    // A long round tank on its deck, banded, with a dome and its valves on
    // top, a walkway along to it from each end, and ladders over its sides.
    const paint = [BONE, OXIDE, CHAR, OCHRE][look % 4], band = [RUST, BONE, RUST, CHAR][look % 4];
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.6, DARK);
    const r = (h - deck - 0.6) / 2, mid = deck + 0.6 + r, wide = Math.min(1.24, (hx + 0.05) / r), e = half - 1.5, flat = r - 0.24;
    lying(0, mid, [[-e, 0], [-e + 0.12, r * 0.55], [-e + 0.6, r * 0.86], [-e + 1.4, flat], [-3.4, flat], [-3.4, flat], [3.4, flat], [3.4, flat], [e - 1.4, flat], [e - 0.6, r * 0.86], [e - 0.12, r * 0.55], [e, 0]], paint, 20, wide);
    lying(0, mid, [[-3.3, flat], [-3.2, flat + 0.04], [3.2, flat + 0.04], [3.3, flat]], band, 20, wide);
    for (const k of [-0.86, -0.56, -0.28, 0.28, 0.56, 0.86]) lying(0, mid, [[k * e - 0.22, flat], [k * e - 0.16, flat + 0.12], [k * e + 0.16, flat + 0.12], [k * e + 0.22, flat]], STEEL, 20, wide);
    drum(0, 0, 1.7, h - 0.7, h - 0.14, STEEL, 16, 1.6); drum(0, 0, 1.25, h - 0.16, h + 0.14, band, 16, 1.0); drum(0, 0, 0.4, h + 0.1, h + 0.3, DARK, 8);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(Math.cos(a) * 1.42 - 0.1, Math.cos(a) * 1.42 + 0.1, Math.sin(a) * 1.42 - 0.1, Math.sin(a) * 1.42 + 0.1, h - 0.16, h, DARK); }
    walk(-e + 1.6, -1.9, 0, 0.62, h - 0.26); walk(1.9, e - 1.6, 0, 0.62, h - 0.26);
    for (const [s, x] of [[-5.4, 1.15], [5.4, -1.15], [8.4, 1.15]]) { drum(s, x, 0.3, h - 0.6, h + 0.04, DARK, 8); drum(s, x, 0.46, h, h + 0.09, RUST, 10); }
    // A pipe along its shoulder, and the ladders bent over it.
    lying(-r * wide * 0.62, mid + r * 0.76, [[-e + 2, 0.16], [e - 2, 0.16]], STEEL, 8);
    for (const side of [-1, 1]) for (const s of [-0.4, 0.4]) for (let i = 0; i < 6; i++) {
      const at = (k) => { const a = side * (0.22 + k / 6 * 1.55); return L(s + side * 0.1, Math.sin(a) * (r + 0.02) * wide, mid + Math.cos(a) * (r + 0.02)); };
      beam(at(i), at(i + 1), 0.1, STEEL);
    }
    for (const side of [-1, 1]) for (let i = 1; i < 12; i++) { const a = side * (0.22 + i / 12 * 1.55); beam(L(side * 0.1 - 0.4, Math.sin(a) * (r + 0.02) * wide, mid + Math.cos(a) * (r + 0.02)), L(side * 0.1 + 0.4, Math.sin(a) * (r + 0.02) * wide, mid + Math.cos(a) * (r + 0.02)), 0.09, STEEL); }
    for (const k of [-1, 1]) for (const s of [half - 3.4, half - 11]) box(k * s - 0.5, k * s + 0.5, -hx + 0.3, hx - 0.3, deck + 0.6, mid - r * 0.62, DARK);
    for (const k of [-1, 1]) box(k * (half - 0.9) - 0.2, k * (half - 0.9) + 0.2, -hx + 0.4, hx - 0.4, deck + 0.6, deck + 1.6, OCHRE);
  } else if (c.name === 'stack') {
    // Containers two high, each a colour of its own, ribbed: one below, and on
    // it one or two, or an open one with its cover roped down.
    const mid = deck + (h - deck) / 2, cols = [[OCHRE, SLATE, BONE], [SLATE, RUST, RUST], [OLIVE, OCHRE, OXIDE], [RUST, BONE, SLATE]][look % 4];
    const container = (a, b, y0, y1, col, top) => {
      const dim = col.map((v) => v * 0.72);
      box(a + 0.1, b - 0.1, -hx + 0.1, hx - 0.1, y0 + 0.2, y1 - 0.2, made(col, 'ribs'));
      for (const e of [a + 0.3, b - 0.3]) for (const side of [-1, 1]) box(e - 0.3, e + 0.3, side * (hx - 0.22) - 0.3, side * (hx - 0.22) + 0.3, y0, y1, dim);
      for (const side of [-1, 1]) for (const y of [y0 + 0.16, y1 - 0.16]) box(a, b, side * (hx - 0.12) - 0.14, side * (hx - 0.12) + 0.14, y - 0.16, y + 0.16, dim);
      for (const e of [a + 0.14, b - 0.14]) for (const y of [y0 + 0.16, y1 - 0.16]) box(e - 0.14, e + 0.14, -hx, hx, y - 0.16, y + 0.16, dim);
      if (top) for (const e of [a + 0.34, b - 0.34]) for (const side of [-1, 1]) box(e - 0.36, e + 0.36, side * (hx - 0.32) - 0.3, side * (hx - 0.32) + 0.3, y1 - 0.1, y1 + 0.06, STEEL);
    };
    container(-half + 0.5, half - 0.5, deck, mid - 0.1, cols[0]);
    const open = look % 4 === 1, whole = look % 4 === 3;
    if (whole) {
      container(-half + 0.5, half - 0.5, mid + 0.1, h, cols[1], true);
      box(-6, 6, -hx + 0.5, hx - 0.5, h - 0.2, h - 0.12, made(cols[1], 'number'));
    } else {
      container(-half + 0.5, -0.25, mid + 0.1, h, cols[1], true);
      container(0.25, half - 0.5, mid + 0.1, h - (look % 4 === 2 ? 0.9 : 0), cols[2], true);
      box(-half + 5, -half + 15.6, -hx + 0.5, hx - 0.5, h - 0.2, h - 0.12, made(cols[1], 'number'));
    }
    if (open) {
      slab(0.9, half - 1.1, -hx + 0.5, hx - 0.5, h - 0.4, h + 0.2, 0.3, made(TARPS[look % 3], 'cloth'));
      for (let k = 2.6; k < half - 1.6; k += 3) box(k - 0.07, k + 0.07, -hx + 0.1, hx - 0.1, h + 0.18, h + 0.25, ROPE);
    }
  } else if (c.name === 'gun') {
    // An armoured car, low: sloped plates down its sides, its roof ringed where
    // each of its turrets stands, and plain and dark about them.
    box(-half + 0.4, half - 0.4, -hx, hx, deck, h - 1.4, CHAR);
    slab(-half + 0.8, half - 0.8, -hx + 0.2, hx - 0.2, h - 1.4, h - 0.12, 0.6, CHAR);
    box(-half + 0.2, half - 0.2, -hx - 0.15, hx + 0.15, deck + 0.6, deck + 1.3, RUST);
    for (let k = -half + 3; k <= half - 3; k += 3) for (const side of [-1, 1]) box(k - 0.9, k + 0.9, side * (hx + 0.1) - 0.15, side * (hx + 0.1) + 0.15, deck + 1.6, h - 1.8, DARK);
    const spots = (GUN_SPOTS[c.guns || 1] || []).map(([a, b]) => [a / GROWN, b / GROWN]), near = (s) => spots.some(([a]) => Math.abs(a - s) < 4.4);
    // Plates bolted on between the turrets, with a seam between.
    for (let k = -half + 1.7; k < half - 3; k += 4.2) for (const side of [-1, 1]) slab(k, k + 4.05, side > 0 ? 0.06 : -hx + 1, side > 0 ? hx - 1 : -0.06, h - 0.2, h, 0.06, DARK);
    for (const [ds, x] of spots) {
      drum(ds, x, 2.5, h - 0.1, h + 0.1, OCHRE, 20, 2.4, made(OCHRE, 'stripes')); drum(ds, x, 1.9, h + 0.05, h + 0.22, STEEL, 20, 1.75);
      for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; box(ds + Math.cos(a) * 2.14 - 0.1, ds + Math.cos(a) * 2.14 + 0.1, x + Math.sin(a) * 2.14 - 0.1, x + Math.sin(a) * 2.14 + 0.1, h + 0.05, h + 0.2, DARK); }
    }
    if (!near(c.guns === 2 ? 0 : 9.4)) box((c.guns === 2 ? 0 : 9.4) - 4.6, (c.guns === 2 ? 0 : 9.4) + 4.6, -2.9, 2.9, h, h + 0.04, made(CHAR, 'number'));
    for (const s of [-half + 3.6, half - 3.6, -5.6]) if (!near(s)) { hatch(s, 1.9, 0.9, 0.8, h, CHAR); for (const k of [-0.6, 0, 0.6]) box(s + k - 0.16, s + k + 0.16, -2.9, -1.1, h, h + 0.14, STEEL); }
    for (const e of [-1, 1]) { ladder(e * (half - 2), e, deck, h - 1.4, 0); box(e * (half - 1.5) - 0.12, e * (half - 1.5) + 0.12, -hx + 1.2, hx - 1.2, h - 0.12, h + 0.1, made(OCHRE, 'stripes')); }
    for (const e of [-1, 1]) box(e * (half - 1.0) - 0.25, e * (half - 1.0) + 0.25, -0.8, 0.8, h - 0.6, h - 0.2, AMBER, glow);
  } else if (c.name === 'carrier') {
    // Racks of drones, open at the sides: posts, shelves, and on each shelf a
    // row of them, folded, with a lamp each. Its roof is a frame of bays, two
    // across, each with its doors shut or with a drone waiting in it.
    box(-half + 0.3, half - 0.3, -hx, hx, deck, deck + 0.6, DARK);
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
    box(-half + 0.3, half - 0.3, -hx + 0.5, hx - 0.5, h - 1.5, h - 1.2, DARK);
    const bays = 6, long = (len - 0.6) / bays;
    for (let i = 0; i <= bays; i++) { const s = -half + 0.3 + i * long; slab(s - 0.32, s + 0.32, -hx + 0.2, hx - 0.2, h - 1.3, h, 0.12, OXIDE); }
    for (const [x, w] of [[-hx + 0.5, 0.45], [0, 0.4], [hx - 0.5, 0.45]]) slab(-half + 0.3, half - 0.3, x - w, x + w, h - 1.3, h + 0.02, 0.12, OXIDE, x ? OXIDE : made(OCHRE, 'stripes'));
    for (let i = 0; i < bays; i++) for (const side of [-1, 1]) {
      const a = -half + 0.7 + i * long, b = a + long - 0.8, x0 = side > 0 ? 0.42 : -hx + 0.96, x1 = side > 0 ? hx - 0.96 : -0.42, m = (a + b) / 2, x = (x0 + x1) / 2;
      if ((i * 2 + (side > 0 ? 1 : 0) + look) % 3) {
        slab(a, m - 0.05, x0, x1, h - 0.5, h - 0.14, 0.08, CHAR); slab(m + 0.05, b, x0, x1, h - 0.5, h - 0.14, 0.08, CHAR);
        box(m - 0.36, m + 0.36, x0 + 0.1, x1 - 0.1, h - 0.16, h - 0.1, made(OCHRE, 'stripes'));
        for (const s of [a + 0.5, b - 0.5]) box(s - 0.12, s + 0.12, x0 + 0.3, x1 - 0.3, h - 0.16, h - 0.02, STEEL);
      } else {
        // The drone in it: a body, its two wings folded along it, its eye lit.
        slab(m - 1.7, m + 1.5, x - 0.62, x + 0.62, h - 1.2, h - 0.35, 0.22, CHAR);
        for (const e of [-1, 1]) slab(m - 2.2, m + 1.0, x + e * 0.98 - 0.26, x + e * 0.98 + 0.26, h - 1.0, h - 0.5, 0.1, RUST);
        box(m + 1.44, m + 1.7, x - 0.22, x + 0.22, h - 0.85, h - 0.55, RED, glow);
        for (const e of [-1, 1]) box(e > 0 ? b - 0.22 : a, e > 0 ? b : a + 0.22, x0, x1, h - 0.5, h - 0.06, made(OCHRE, 'stripes'));
      }
    }
  } else if (c.name === 'crane') {
    // A cab at its back end, and a crane on a ring in its middle, its jib out
    // over the side it is marked for (side), with its hook hanging.
    const side = c.side || 1, jibY = 9, out = hx + 12, y = deck + 0.7;
    slab(-half + 0.3, half - 0.3, -hx, hx, deck, y, 0.1, OXIDE, made(TIMBER, 'planks'));
    slab(-half + 1, -half + 10, -hx + 0.3, hx - 0.3, y, h, 0.3, CHAR, made(OCHRE, 'number'));
    box(-half + 1.2, -half + 9.8, -hx + 0.2, hx - 0.2, h - 1.8, h - 1.1, DARK);
    for (const e of [-1, 1]) { vent(-half + 1.9, e * 3.2, h - 0.02, 0.5); ladder(-half + 9, e, deck, h, 0.7); }
    drum(0, 0, 4.0, y, y + 0.1, OCHRE, 20, 3.9, made(OCHRE, 'stripes')); drum(0, 0, 3.1, y + 0.05, deck + 1.4, STEEL, 20, 2.9);
    slab(-2.2, 2.2, -2.2, 2.2, deck + 1.4, h, 0.2, OCHRE);
    // Drums of cable, and the weights it stands out against.
    for (const s of [6.6, 9.6]) { for (const e of [-1, 1]) drum(s, e * 1.9, 1.25, y, y + 0.18, DARK, 14); for (const e of [-1, 1]) { drum(s, e * 1.9, 0.95, y + 0.16, y + 1.1, STEEL, 14); drum(s, e * 1.9, 1.25, y + 1.1, y + 1.28, OXIDE, 14); } }
    for (let i = 0; i < 4; i++) slab(12.2 + i * 1.6, 13.6 + i * 1.6, -3.2, 3.2, y, h - 0.4 - (i & 1) * 0.3, 0.12, SLATE);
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

// --- What they are made of --------------------------------------------------------------
// The mesh of a heap whose colours say what they are of (made()): every face
// knows its own size and where on it a point is, which is how paint wears at an
// edge. no: the number painted on it; many of one kind drawn at once have an
// attribute of their own in its place (aNo), one for each.
export function carMesh(heap, material, no = 0) {
  const mesh = heap.mesh(material), g = mesh.geometry, P = g.attributes.position.array, C = g.attributes.color.array, N = g.attributes.normal.array, n = P.length / 3;
  const face = new Float32Array(n * 4), kind = new Float32Array(n), nos = new Float32Array(n).fill(no), uv = g.attributes.uv.array, round = new Map();
  const far = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (let f = 0; f < n; f += 6) {
    // Mass's quads: corners a, b, c, d in one of two orders.
    const flip = far(f + 2, f + 4) > 0, [a, b, c, d] = flip ? [f, f + 2, f + 1, f + 4] : [f, f + 1, f + 2, f + 5];
    const w = (far(a, b) + far(d, c)) / 2, v = (far(a, d) + far(b, c)) / 2, what = Math.floor(C[f * 3] / ON), mid = [0, 1, 2].map((i) => (P[a * 3 + i] + P[c * 3 + i]) / 2);
    const at = flip ? [[0, 0], [w, v], [w, 0], [0, 0], [0, v], [w, v]] : [[0, 0], [w, 0], [w, v], [0, 0], [w, v], [0, v]];
    for (let i = 0; i < 6; i++) {
      const k = f + i;
      face.set([at[i][0], at[i][1], w, v], k * 4); kind[k] = what;
      C[k * 3] -= what * ON;
      // Where a number is read from: across the car, and on along it, from the face's middle.
      uv[k * 2] = P[k * 3] - mid[0]; uv[k * 2 + 1] = mid[2] - P[k * 3 + 2];
      if (KINDS[what] === 'round') { const key = [0, 1, 2].map((j) => Math.round(P[k * 3 + j] * 50)).join(); if (!round.has(key)) round.set(key, []); round.get(key).push(k); }
    }
  }
  // What is round is lit as round: its sides share their edges' light, where they are near enough one way.
  const was = N.slice();
  for (const all of round.values()) for (const k of all) {
    const to = [0, 0, 0];
    for (const o of all) if (was[k * 3] * was[o * 3] + was[k * 3 + 1] * was[o * 3 + 1] + was[k * 3 + 2] * was[o * 3 + 2] > 0.62) for (let i = 0; i < 3; i++) to[i] += was[o * 3 + i];
    const l = Math.hypot(...to) || 1;
    for (let i = 0; i < 3; i++) N[k * 3 + i] = to[i] / l;
  }
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 4));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aNo', new THREE.Float32BufferAttribute(nos, 1));
  return mesh;
}

// How everything wears. r: in blots. g: fine, scratched. b, a: the way it is dented.
let wear = null;
const wearMap = () => wear ||= relief(256, (x, y) => {
  let v = 0.5, amp = 0.5;
  for (let k = 0, n = 6; k < 4; k++, n *= 2, amp *= 0.6) v += amp * noise(x * n, y * n, 131 + k, n);
  return Math.min(1, Math.max(0, v));
}, (x, y) => {
  let v = 0.5, amp = 0.62;
  for (let k = 0, n = 3; k < 5; k++, n *= 2, amp *= 0.55) v += amp * noise(x * n, y * n, 171 + k, n);
  return Math.min(1, Math.max(0, v));
}, 1.4);

// The figures of a number, in one row, cut as a stencil is.
let figures = null;
function figureMap() {
  if (figures) return figures;
  const w = 128, h = 192, c = document.createElement('canvas'); c.width = w * 10; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = "900 196px 'Arial Black', 'Helvetica Neue', Arial, sans-serif";
  for (let i = 0; i < 10; i++) {
    g.save(); g.beginPath(); g.rect(i * w, 0, w, h); g.clip();
    const wide = g.measureText(String(i)).width; g.translate((i + 0.5) * w, h - 24); g.scale(Math.min(1, 108 / wide), 1.04); g.fillText(String(i), 0, 0); g.restore();
    g.fillStyle = '#000'; g.fillRect((i + 0.5) * w - 5, 0, 10, h); g.fillStyle = '#fff';
  }
  figures = new THREE.CanvasTexture(c); figures.generateMipmaps = true; figures.minFilter = THREE.LinearMipmapLinearFilter; figures.anisotropy = 8;
  return figures;
}

// The material every car wears. sand: how deep the sand lies on it (1 on the
// path). It is laid out in the car's own space, in metres, so it goes with it.
export function carPaint({ sand = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35 });
  m.userData.finish = false;                 // its wear is its own, below
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWear = { value: wearMap() }; sh.uniforms.uFigures = { value: figureMap() }; sh.uniforms.uSandOn = { value: sand };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aFace; attribute float aKind, aNo; varying vec3 vLie, vOut, vAcross, vAhead; varying vec4 vFace, vWhat;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat3 stands = mat3(1.0);
          #ifdef USE_INSTANCING
            stands = mat3(instanceMatrix);
          #endif
          vLie = position; vOut = normal; vFace = aFace; vWhat = vec4(aKind, aNo, uv);
          vAcross = normalMatrix * stands[0]; vAhead = normalMatrix * stands[2];
        }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uWear, uFigures; uniform float uSandOn; varying vec3 vLie, vOut, vAcross, vAhead; varying vec4 vFace, vWhat;
        float carHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float kind = floor(vWhat.x + 0.5), no = floor(vWhat.y + 0.5);
          vec3 out3 = normalize(vOut), way = abs(out3);
          bool top = way.y > 0.62, end = !top && way.z > way.x;
          vec2 at = top ? vLie.xz : end ? vLie.xy : vLie.zy;          // where on the face, in metres
          vec2 px = fwidth(at); float fine = max(px.x, px.y);
          vec4 big = texture2D(uWear, at / 27.0 + no * 0.37, -0.4), small = texture2D(uWear, at.yx / 6.1 + no * 0.61, -0.4);
          // How far in from the face's nearest edge.
          vec2 in2 = min(vFace.xy, vFace.zw - vFace.xy); float edge = kind > 7.5 ? 9.0 : min(in2.x, in2.y);
          vec3 col = diffuseColor.rgb, bare = vec3(0.36, 0.35, 0.34), rust = vec3(0.2, 0.065, 0.025);
          vec2 slope = vec2(0.0); float rough = 0.62, metal = 0.25, paint = 1.0, deep = 0.0, hollow = 0.0;
          col *= 0.72 + 0.56 * big.r;
          slope += (big.ba - 0.5) * 0.35;
          if (kind == 1.0) { metal = 0.75; rough = 0.42 + 0.3 * small.r; col *= 0.8 + 0.4 * small.g; paint = 0.35; }
          else if (kind == 2.0) {
            // Cloth: in folds, pulled tight along its ropes.
            vec4 fold = texture2D(uWear, vec2(at.x / 9.0, at.y / 21.0) + no * 0.23, -0.4);
            slope += (fold.ba - 0.5) * vec2(1.7, 0.9) + (small.ba - 0.5) * 0.5; metal = 0.0; rough = 0.95; paint = 0.0; col *= 0.7 + 0.7 * fold.g; hollow = 0.5 - fold.g;
          } else if (kind == 3.0) {
            // Planks across it, each its own colour, with a gap between; along a crate's side.
            float along = (top ? vLie.z : vLie.y) / 0.62, board = floor(along), gap = abs(fract(along) - 0.5) * 2.0, w = max(fine * 1.6 / 0.62, 0.05), seen = 1.0 - smoothstep(0.5, 1.6, fine / 0.31);
            float grain = texture2D(uWear, vec2(along * 0.31, (top ? vLie.x : at.x) / 13.0) + board * 0.37, -0.4).g;
            col *= mix(1.0, 0.55 + 0.75 * carHash(board + no * 7.0), 0.4 + 0.6 * seen) * (0.65 + 0.7 * grain);
            col = mix(col, vec3(dot(col, vec3(0.4))) * vec3(1.1, 1.0, 0.92), 0.45 * big.g);     // gone grey in the sun
            col *= 1.0 - 0.8 * seen * smoothstep(1.0 - w * 2.0, 1.0 - w * 0.4, gap); metal = 0.0; rough = 0.9; paint = 0.0; hollow = seen * smoothstep(0.7, 1.0, gap);
          } else if (kind == 4.0) {
            vec2 bars = abs(fract(vLie.xz / vec2(0.62, 0.21)) - 0.5) * 2.0; float seen = 1.0 - smoothstep(0.1, 0.32, fine);
            col *= mix(0.55, 0.16 + 0.94 * max(smoothstep(0.62, 0.8, bars.x), smoothstep(0.35, 0.6, bars.y)), seen); metal = 0.6; rough = 0.5; paint = 0.3;
          } else if (kind == 5.0) {
            float s = (vLie.x + vLie.z) / 1.7, w = fwidth(s) * 0.7 + 0.01; col = mix(col * 1.25, vec3(0.02, 0.019, 0.02), smoothstep(-w, w, abs(fract(s) - 0.5) - 0.25));
          } else if (kind == 6.0) {
            // Its number, two figures, with a bar under them, in worn white.
            float high = min(vFace.w > vFace.z ? vFace.z : vFace.w, 7.6) * 0.86; vec2 q = vWhat.zw / high; q.y = clamp(q.y, -0.62, 0.62);
            vec2 cell = vec2(q.x / 0.68 + 1.0, q.y + 0.5); float digit = cell.x < 1.0 ? floor(no / 10.0) : mod(no, 10.0), inside = step(0.0, cell.x) * step(cell.x, 2.0) * step(0.0, cell.y) * step(cell.y, 1.0);
            vec2 f = vec2((digit + clamp(fract(cell.x), 0.02, 0.98)) / 10.0, clamp(cell.y, 0.0, 1.0)), gx = vec2(dFdx(vWhat.z), dFdy(vWhat.z)) / high / 6.8, gy = vec2(dFdx(vWhat.w), dFdy(vWhat.w)) / high;
            float ink = textureGrad(uFigures, f, vec2(gx.x, gy.x), vec2(gx.y, gy.y)).r * inside;
            ink = smoothstep(0.35, 0.65, ink) * smoothstep(0.32, 0.46, small.g * 0.55 + big.r * 0.45 + 0.08);
            col = mix(col, vec3(0.62, 0.59, 0.52), ink * 0.92);
          } else if (kind == 7.0) {
            // Ribs across it: round-shouldered, with the shade in them.
            float r = (end ? vLie.x : vLie.z) / 0.9, seen = 1.0 - smoothstep(0.22, 0.62, fwidth(r)), s = sin(r * 6.2832), up = s / sqrt(s * s + 0.18);
            float push = -cos(r * 6.2832) * 0.18 / pow(s * s + 0.18, 1.5) * 0.36 * seen; if (end) slope.x += push; else if (top) slope.y += push; else slope.x += push;
            col *= 1.0 - 0.34 * seen * smoothstep(0.2, -0.9, up); hollow = 0.55 * seen * smoothstep(0.1, -0.8, up);
          }
          // Paint: bleached on top, streaked with rust down its sides, and worn
          // through at the edges, to the metal and with rust round that.
          if (paint > 0.0) {
            float worn = (small.g - 0.42) * 0.9 + (big.r - 0.5) * 0.5;
            float lip = edge - max(worn, 0.0) * 0.62, w = max(fine, 0.02), chip = (1.0 - smoothstep(-w, w, lip - 0.03)) * step(0.5, vFace.z) * step(0.3, vFace.w);
            float bald = smoothstep(0.0, 0.03 + w * 0.2, (small.g * 0.5 + big.g * 0.55 + big.r * 0.2) - 0.83);
            float ring = (1.0 - smoothstep(0.0, 0.34, lip)) * smoothstep(0.35, 0.6, big.g + small.r * 0.3);
            float run = top ? 0.0 : smoothstep(0.5, 0.78, texture2D(uWear, vec2(at.x / 7.0, at.y / 61.0) + no * 0.17, -0.4).g) * smoothstep(0.35, 0.6, big.r);
            col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(1.12, 1.0, 0.86), top ? 0.22 : 0.08);
            col = mix(col, rust * (0.6 + 0.9 * small.g), clamp(ring * 0.75 + bald + run * 0.6, 0.0, 1.0) * min(paint + 0.2, 1.0));
            col = mix(col, bare * (0.7 + 0.6 * small.r), max(chip, bald * smoothstep(0.62, 0.7, small.g)) * 0.85);
            metal = mix(metal, 0.8, chip); rough = mix(rough, 0.4, chip) + (small.r - 0.5) * 0.25 + 0.2 * max(ring, run);
            slope += (small.ba - 0.5) * 0.3 * bald;
          }
          // Dirt where a face meets what stands about it.
          col *= mix(0.72, 1.0, smoothstep(0.0, 0.9, edge + 0.25));
          // Sand: combed back along it on what faces up, thick in what is hollow
          // and along the edges, and dust up its sides from the wheels.
          vec4 comb = texture2D(uWear, vec2(vLie.x / 10.0, vLie.z / 29.0) + no * 0.29, -0.4), comb2 = texture2D(uWear, vec2(vLie.x / 2.9, vLie.z / 7.0) + 0.4, -0.4);
          float lies = (comb.g * 0.74 + comb2.g * 0.26) + 0.17 * hollow + 0.13 * (1.0 - smoothstep(0.0, 1.6, edge)) - 0.79 + 0.13 * uSandOn, sw = 0.02 + fine * 0.06;
          float heap = smoothstep(-sw, 0.07 + sw, lies) * smoothstep(0.7, 0.93, out3.y), dust = 0.13 * smoothstep(0.35, 1.0, out3.y) * (0.3 + 1.2 * comb.g) + (top ? 0.0 : 0.5 * smoothstep(13.0, 3.0, vLie.y + 6.0 * big.g));
          vec3 sandy = vec3(0.6, 0.27, 0.095) * (0.82 + 0.4 * comb2.r);
          col = mix(col, sandy, clamp(max(heap * 0.94, dust * uSandOn), 0.0, 1.0));
          metal *= 1.0 - max(heap, dust); rough = mix(rough, 1.0, max(heap, dust * 0.7));
          slope = mix(slope, (comb.ba - 0.5) * vec2(0.9, 0.3) + (comb2.ba - 0.5) * vec2(0.8, 0.25), heap);
          diffuseColor.rgb = col; roughnessFactor = clamp(rough, 0.12, 1.0); metalnessFactor = clamp(metal, 0.0, 1.0);
          vec3 X = normalize(vAcross), Z = normalize(vAhead), Y = cross(Z, X);
          vec3 lean = top ? X * slope.x + Z * slope.y : end ? X * slope.x + Y * slope.y : Z * slope.x + Y * slope.y;
          normal = normalize(normal - lean);
        }`);
  };
  m.customProgramCacheKey = () => 'car-paint';
  return m;
}
