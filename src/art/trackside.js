// trackside.js — the things by stage 5's track (track.js), made in code: a
// signal gantry, a loading tower and a walled-in bridge. desert.js builds one
// of each that the stage lays and places it where the simulation has it, with
// its line on the sand.
//
// Each fills the way but for one gap, and says which on the face it shows the
// mech: great arrows lit in the HUD's blue (WAY), pointing at the gap, and a
// strip of the same light along the edge of it. Nothing else on them is blue.
//
// Each is built in its own space about its s, as a car is (cars.js): s along
// the line (the front is +s, which is -z), x across it, y up from the sand.
// What is drawn stays inside the boxes the rules make of it (partsOf()), so
// that what is hit is what is seen; only what is out past the tube's walls,
// where the mech cannot go, is drawn outside them (the bridge's banks, the
// tank on the tower's roof).

import { WALL, partsOf } from '../track.js';
import { AMBER, RED, DARK, RUST, STEEL } from './cars.js';

// Colours, linear.
const WAY = [0.12, 1.5, 2.3];      // the way past: the HUD's own blue
const IRON = [0.2, 0.21, 0.2], GIRDER = [0.19, 0.23, 0.21], BOARD = [0.075, 0.08, 0.09], PLATE = [0.25, 0.24, 0.23], TANK = [0.34, 0.16, 0.1], HOOP = [0.1, 0.09, 0.09];
const ROOF = [0.17, 0.15, 0.14], CONCRETE = [0.46, 0.39, 0.31], BANK = [0.42, 0.25, 0.16], ROAD = [0.16, 0.15, 0.15];
const UNLIT = [0.06, 0.05, 0.05];

// Builds t (a stage.track entry, { kind, side, h }) into three heaps (world.js's
// Mass): solid, its steel; glow, its lamps; rough, its concrete and earth.
export function buildTrackside(t, solid, glow, rough) {
  const parts = partsOf({ ...t, side: Math.abs(t.side || 0) }), flip = t.side < 0 ? -1 : 1;     // built to the right, and turned over if not
  const L = (s, x, y) => [x * flip, y, -s];
  const box = (a, b, x0, x1, y0, y1, col, heap = col === CONCRETE ? rough : solid) => heap.box([L(a, x0, y0), L(b, x0, y0), L(a, x1, y0), L(b, x1, y0), L(a, x0, y1), L(b, x0, y1), L(a, x1, y1), L(b, x1, y1)], col);
  // A beam from one point to another ([s, x, y]), square in section, w across.
  const beam = (p, q, w, col) => {
    const a = L(...p), b = L(...q), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, k = d.map((v) => v / l);
    const up = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u0 = [up[1] * k[2] - up[2] * k[1], up[2] * k[0] - up[0] * k[2], up[0] * k[1] - up[1] * k[0]], ul = Math.hypot(...u0);
    const u = u0.map((v) => v / ul * w / 2), v = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]];
    const at = (e, i, j) => [e[0] + u[0] * i + v[0] * j, e[1] + u[1] * i + v[1] * j, e[2] + u[2] * i + v[2] * j];
    solid.box([at(a, -1, -1), at(b, -1, -1), at(a, 1, -1), at(b, 1, -1), at(a, -1, 1), at(b, -1, 1), at(a, 1, 1), at(b, 1, 1)], col);
  };
  // A round thing standing up: n sides, about (s, x), r across, from y0 to y1
  // (r1 at the top, for a cone), with its top closed if `lid`.
  const drum = (s, x, r, y0, y1, col, n = 16, r1 = r, lid = true, bottom = false) => {
    const mid = L(s, x, (y0 + y1) / 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const p = (ang, rr, y) => L(s + Math.cos(ang) * rr, x + Math.sin(ang) * rr, y);
      solid.quad(p(a, r, y0), p(b, r, y0), p(b, r1, y1), p(a, r1, y1), col, mid, true);
      if (lid && r1 > 0.01) solid.quad(L(s, x, y1), p(a, r1, y1), p(b, r1, y1), L(s, x, y1), col, L(s, x, y1 + 1));
      if (bottom) solid.quad(L(s, x, y0), p(b, r, y0), p(a, r, y0), L(s, x, y0), col, L(s, x, y0 - 1));
    }
  };

  // A lit arrow on a face that looks back down the line, at s: about (x, y),
  // `size` from tail to tip, pointing dx, dy; dark behind, to stand out.
  const arrow = (s, x, y, size, dx, dy) => {
    const p = (along, over, d = 0) => L(s - d, x + dx * along - dy * over, y + dy * along + dx * over), r = size / 2, back = L(s - 50, x, y);
    solid.quad(p(-r - 1, r * 0.98, 0.04), p(r + 1, r * 0.98, 0.04), p(r + 1, -r * 0.98, 0.04), p(-r - 1, -r * 0.98, 0.04), BOARD, back);
    glow.quad(p(r, 0, 0.12), p(-r * 0.05, r * 0.86, 0.12), p(-r * 0.05, -r * 0.86, 0.12), p(r, 0, 0.12), WAY, back);
    glow.quad(p(-r * 0.05, r * 0.3, 0.12), p(-r, r * 0.3, 0.12), p(-r, -r * 0.3, 0.12), p(-r * 0.05, -r * 0.3, 0.12), WAY, back);
  };
  // Plating across a face at s: sheets w wide between ribs, with a girt every
  // `rise` up it, from (x0, y0) to (x1, y1), back to s1.
  const clad = (s, s1, x0, x1, y0, y1, w, rise, col, rib, heap) => {
    box(s + 0.3, s1, x0, x1, y0, y1, col, heap);
    const n = Math.max(1, Math.round((x1 - x0) / w)), k = Math.max(1, Math.round((y1 - y0) / rise));
    for (let i = 0; i <= n; i++) { const x = x0 + 0.25 + (x1 - x0 - 0.5) * i / n; box(s, s + 0.4, x - 0.25, x + 0.25, y0, y1, rib, heap); }
    for (let i = 0; i <= k; i++) { const y = y0 + 0.2 + (y1 - y0 - 0.4) * i / k; box(s + 0.1, s + 0.4, x0, x1, y - 0.2, y + 0.2, rib, heap); }
  };

  if (t.kind === 'gantry') {
    const [top, leg, other] = parts, y0 = top.y0, y1 = top.y1, wall = t.side ? other : null, mid = (y0 + y1) / 2;
    // The legs: each a square lattice mast on a footing, braced on every face.
    for (const g of wall ? [leg] : [leg, other]) {
      const xa = g.x0 + 0.12, xb = g.x1 - 0.12, sa = g.ds0 + 0.12, sb = g.ds1 - 0.12;
      box(g.ds0, g.ds1, g.x0, g.x1, 0, 0.5, CONCRETE);
      for (const s of [sa, sb]) for (const x of [xa, xb]) beam([s, x, 0.5], [s, x, y0], 0.3, IRON);
      for (let y = 0.5, i = 0; y < y0 - 0.2; y += 2.6, i++) {
        const y2 = Math.min(y0, y + 2.6);
        for (const s of [sa, sb]) { beam([s, xa, y], [s, xb, y], 0.16, IRON); beam([s, i % 2 ? xa : xb, y], [s, i % 2 ? xb : xa, y2], 0.14, IRON); }
        for (const x of [xa, xb]) { beam([sa, x, y], [sb, x, y], 0.16, IRON); beam([i % 2 ? sa : sb, x, y], [i % 2 ? sb : sa, x, y2], 0.14, IRON); }
      }
    }
    // The boards: two rows of dark sheets hung in a frame, braced behind.
    const sa = top.ds0 + 0.5, sb = top.ds1 - 0.12;
    clad(top.ds0 + 0.4, 0.4, top.x0, top.x1, y0 + 0.6, y1, 11.5, 15, PLATE, IRON);
    for (const y of [y0 + 0.3, mid, y1 - 0.3]) for (const s of [sa, sb]) beam([s, top.x0, y], [s, top.x1, y], 0.5, IRON);
    for (let x = top.x0 + 0.2, i = 0; x < top.x1; x += 5.75, i++) {
      beam([sb, x, y0 + 0.3], [sb, x, y1 - 0.3], 0.24, IRON); beam([0.4, x, y0 + 0.3], [sb, x, y0 + 0.3], 0.2, IRON);
      if (x + 5.75 < top.x1) beam([sb, x, i % 2 ? y0 + 0.3 : mid], [sb, x + 5.75, i % 2 ? mid : y0 + 0.3], 0.2, IRON);
    }
    for (let x = top.x0 + 4; x < top.x1; x += 11.5) box(top.ds0 + 0.36, top.ds0 + 0.42, x, x + 0.7, y0 + 1, y0 + 3 + (Math.abs(x) % 5), RUST);
    // The one side walled to the sand: plate on posts.
    if (wall) {
      clad(wall.ds0 + 0.3, 0.9, wall.x0, wall.x1, 0.8, y0 - 0.1, 7.1, 7, PLATE, IRON);
      box(wall.ds0, wall.ds1, wall.x0, wall.x1, 0, 0.9, CONCRETE);
      for (let x = wall.x0 + 0.4; x < wall.x1; x += 7.1) beam([wall.ds1 - 0.3, x, 0.9], [wall.ds1 - 0.3, x, y0], 0.5, IRON);
    }
    // Which way: down, over each side that is open; and on the walled one,
    // across to the other.
    const face = top.ds0 + 0.36, size = Math.min(20, (y1 - y0) * 0.66);
    for (const x of wall ? [-23] : [-23, 23]) arrow(face, x, y0 + 2.4 + size / 2, size, 0, -1);
    if (wall) { arrow(face, 23, y0 + 2.4 + size / 2, size, -1, 0); arrow(wall.ds0 + 0.26, 27, y0 * 0.5, Math.min(15, y0 * 0.72), -1, 0); }
    // The light along the edge of the gap, and signal heads over the line, red.
    box(top.ds0, top.ds0 + 0.3, -36, wall ? WALL : 36, y0, y0 + 0.6, WAY, glow);
    if (wall) box(wall.ds0, wall.ds0 + 0.3, wall.x0, wall.x0 + 0.6, 0.9, y0, WAY, glow);
    for (const x of [-4, 4]) {
      box(top.ds0 + 0.12, top.ds0 + 0.5, x - 1.3, x + 1.3, y0 + 2, y0 + 9.6, DARK);
      for (let k = 0; k < 3; k++) {
        const y = y0 + 8.2 - k * 2.4;
        box(top.ds0 + 0.04, top.ds0 + 0.14, x - 0.85, x + 0.85, y - 0.85, y + 0.85, k === 0 ? RED : UNLIT, k === 0 ? glow : solid);
        box(top.ds0, top.ds0 + 0.3, x - 1.05, x + 1.05, y + 0.85, y + 1.05, DARK);
      }
    }
  } else if (t.kind === 'tower') {
    const [block, floor] = parts, { ds0: a, ds1: b, x0, x1 } = block, y0 = floor.y0, y1 = block.y1;
    // The tower: a plinth, bays of plate between concrete piers up it, a floor
    // marked every so far, windows in some and rust under them.
    box(a, b, x0, x1, 0, 2.4, CONCRETE);
    box(a + 1, b - 1, x0 + 0.6, x1, 2.4, y1, PLATE);
    for (let i = 0; i <= 4; i++) {
      const x = x0 + 1 + (x1 - x0 - 2) * i / 4;
      box(a + 0.3, a + 1.4, x - 1, x + 1, 2.4, y1, CONCRETE);
      box(b - 1.4, b, x - 1, x + 1, 2.4, y1, CONCRETE);
    }
    for (const ds of [a + 5.4, 0, b - 5.4]) box(ds - 0.7, ds + 0.7, x0, x0 + 1.4, 2.4, y1, CONCRETE);
    for (let y = 12; y < y1; y += 13) { box(a + 0.3, b - 0.3, x0 + 0.2, x1, y - 0.5, y + 0.5, GIRDER); for (let i = 0; i < 4; i++) box(a + 0.9, a + 1.1, x0 + 3.6 + i * 8.4, x0 + 5.2 + i * 8.4, y - 4.2, y - 2.2, i === 2 ? AMBER : UNLIT, i === 2 ? glow : solid); }
    for (let i = 0; i < 4; i++) box(a + 0.92, a + 1.05, x0 + 6 + i * 8.4, x0 + 6.8 + i * 8.4, 3 + i * 2, 11 + i * 9, RUST);
    // Its loading floor, out over the train on brackets: plate, a slit of
    // window, the chutes let down from it, and a rail of lamps under it.
    const fa = floor.ds0, fb = floor.ds1;
    clad(fa + 0.3, fb - 0.3, floor.x0 + 0.2, floor.x1, y0 + 0.9, y1, 5.2, 9, TANK, HOOP);
    box(fa, fb, floor.x0, floor.x1, y0 + 0.35, y0 + 0.95, GIRDER);
    for (const ds of [-3.4, 3.4]) box(ds - 1.3, ds + 1.3, -2, 2, y0, y0 + 0.4, DARK);
    for (const ds of [-5, 0, 5]) beam([ds, floor.x0 + 0.4, y0 + 0.4], [ds, floor.x1, y0 + 0.4], 0.5, IRON);
    // Which way: across, up the face of it and on the floor over the train.
    for (const y of [13, 38]) arrow(a + 0.16, 28, y, 18, -1, 0);
    const fs = Math.min(15, (y1 - y0) * 0.6);
    arrow(fa + 0.2, 0, y0 + 3 + fs / 2, fs, -1, 0);
    box(fa, fa + 0.3, floor.x0, floor.x0 + 0.6, y0 + 0.4, y1, WAY, glow);
    box(a, a + 0.3, x0, x0 + 0.6, 2.4, y0, WAY, glow);
    // Up past the top of the tube, where it cannot be reached: the roof, a
    // tank on it with a cone lid, and a red lamp.
    box(a - 0.6, b + 0.6, x0 - 0.6, x1, y1, y1 + 1.2, ROOF);
    drum(0, 28, 8.4, y1 + 1.2, y1 + 11, TANK, 18, 8.4, false);
    for (let k = 0; k < 3; k++) drum(0, 28, 8.6, y1 + 2.4 + k * 3.4, y1 + 2.8 + k * 3.4, HOOP, 18, 8.6, false);
    drum(0, 28, 8.9, y1 + 11, y1 + 14.5, ROOF, 18, 0.6);
    box(-0.4, 0.4, 27.6, 28.4, y1 + 14.5, y1 + 15.3, RED, glow);
  } else if (t.kind === 'bridge') {
    const [deck, ...walls] = parts, y0 = deck.y0, y1 = deck.y1, a = deck.ds0, b = deck.ds1, out = 48;
    // The deck: a plate girder down each side, cross girders under the road,
    // and a parapet along each edge.
    for (const s of [a + 0.3, b - 0.3]) {
      box(s - 0.1, s + 0.1, -out, out, y0 + 0.3, y1 - 1.6, GIRDER);
      for (const yy of [y0, y1 - 1.6]) box(s - 0.3, s + 0.3, -out, out, yy, yy + 0.4, GIRDER);
      for (let x = -out + 1; x < out; x += 3.2) box(s - 0.26, s + 0.26, x - 0.1, x + 0.1, y0 + 0.3, y1 - 1.6, IRON);
      box(s - 0.2, s + 0.2, -out, out, y1 - 1.2, y1, STEEL);
    }
    for (let x = -out + 1.5; x < out; x += 4) box(a + 0.6, b - 0.6, x - 0.3, x + 0.3, y0 + 0.6, y0 + 1.8, IRON);
    box(a + 0.5, b - 0.5, -out, out, y1 - 2, y1 - 1.4, ROAD);
    for (let x = -out + 3; x < out; x += 7.3) box(a + 0.16, a + 0.2, x, x + 0.6, y0 + 0.6, y0 + 3.2, RUST);
    // The walls it stands on, in to the train: courses of concrete, and blind
    // arches between piers.
    for (const q of walls) {
      const sd = q.x0 > 0 ? 1 : -1, xa = Math.min(sd * WALL, sd * out), xb = Math.max(sd * WALL, sd * out);
      box(q.ds0 + 0.9, q.ds1, xa, xb, 0, y0, CONCRETE);
      box(q.ds0, q.ds0 + 1, xa, xb, 0, 2, CONCRETE);
      box(q.ds0, q.ds0 + 1, xa, xb, y0 - 1.8, y0, CONCRETE);
      for (let i = 0; i <= 4; i++) { const x = xa + 1 + (xb - xa - 2) * i / 4; box(q.ds0 + 0.1, q.ds0 + 1, x - 1, x + 1, 2, y0 - 1.8, CONCRETE); }
      // Which way: up, and over.
      const size = Math.min(20, y0 - 2);
      arrow(q.ds0 + 0.08, sd * 25, y0 / 2 + 0.5, size, 0, 1);
    }
    for (const x of [-7, 0, 7]) arrow(a + 0.14, x, (y0 + y1) / 2 - 0.4, 4.4, 0, 1);
    // The light along the top of it, and red lamps under it over the line.
    box(a, a + 0.3, -44, 44, y1 - 0.7, y1, WAY, glow);
    for (const x of [-1.6, 1.6]) box(9, 10, x - 0.4, x + 0.4, y0, y0 + 0.3, RED, glow);
    // Past the walls of the tube: the banks the road comes up on.
    for (const side of [-1, 1]) {
      const xb = side * out, xf = side * 79, at = (s, x, y) => L(s, x, y), t0 = y1 - 1.4;
      rough.quad(at(a, xb, t0), at(a, xf, 0), at(b, xf, 0), at(b, xb, t0), BANK, at(12, xb, -20), true);
      rough.quad(at(a, xb, 0), at(a, xb, t0), at(a, xf, 0), at(a, xb, 0), BANK, at(-60, xb, 0));
      rough.quad(at(b, xb, 0), at(b, xb, t0), at(b, xf, 0), at(b, xb, 0), BANK, at(90, xb, 0));
    }
  }
}
