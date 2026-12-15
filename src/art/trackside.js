// trackside.js — the things by stage 5's track (track.js), made in code: a
// signal gantry, a water tower and a girder bridge. desert.js builds one of
// each that the stage lays and places it where the simulation has it, with
// its line on the sand.
//
// Each is built in its own space about its s, as a car is (cars.js): s along
// the line (the front is +s, which is -z), x across it, y up from the sand.
// What is drawn stays inside the boxes the rules make of it (partsOf()), so
// that what is hit is what is seen; only what is out past the tube's walls,
// where the mech cannot go, is drawn outside them (the bridge's banks, the
// tower's pump house).

import { partsOf } from '../track.js';
import { RED, DARK, RUST, STEEL } from './cars.js';

// Colours, linear.
const IRON = [0.2, 0.21, 0.2], GIRDER = [0.19, 0.23, 0.21], TANK = [0.34, 0.16, 0.1], HOOP = [0.1, 0.09, 0.09];
const ROOF = [0.17, 0.15, 0.14], CONCRETE = [0.46, 0.39, 0.31], BANK = [0.42, 0.25, 0.16], ROAD = [0.16, 0.15, 0.15];
const UNLIT = [0.06, 0.05, 0.05];

// Builds t (a stage.track entry, { kind, side, h }) into three heaps (world.js's
// Mass): solid, its steel; glow, its lamps; rough, its concrete and earth.
export function buildTrackside(t, solid, glow, rough) {
  const parts = partsOf({ ...t, side: 1 }), flip = t.side < 0 ? -1 : 1;     // built to the right, and turned over if not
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

  if (t.kind === 'gantry') {
    const [top, ...legs] = parts, y0 = top.y0, y1 = top.y1;
    // The legs: each a square lattice mast on a footing, braced on every face.
    for (const g of legs) {
      const xa = g.x0 + 0.12, xb = g.x1 - 0.12, sa = g.ds0 + 0.12, sb = g.ds1 - 0.12;
      box(g.ds0 - 0.25, g.ds1 + 0.25, g.x0 - 0.25, g.x1 + 0.25, 0, 0.5, CONCRETE);
      for (const s of [sa, sb]) for (const x of [xa, xb]) beam([s, x, 0.5], [s, x, y0], 0.24, IRON);
      for (let y = 0.5, i = 0; y < y0 - 0.2; y += 2.2, i++) {
        const y2 = Math.min(y0, y + 2.2);
        for (const s of [sa, sb]) { beam([s, xa, y], [s, xb, y], 0.12, IRON); beam([s, i % 2 ? xa : xb, y], [s, i % 2 ? xb : xa, y2], 0.1, IRON); }
        for (const x of [xa, xb]) { beam([sa, x, y], [sb, x, y], 0.12, IRON); beam([i % 2 ? sa : sb, x, y], [i % 2 ? sb : sa, x, y2], 0.1, IRON); }
      }
    }
    // The beam: a box truss from leg to leg, with a walkway along its top.
    const sa = top.ds0 + 0.1, sb = top.ds1 - 0.1, ya = y0 + 0.12, yb = y1 - 0.12;
    for (const s of [sa, sb]) for (const y of [ya, yb]) beam([s, top.x0, y], [s, top.x1, y], 0.22, IRON);
    for (let x = top.x0 + 0.1, i = 0; x < top.x1 - 0.2; x += 2.6, i++) {
      const x2 = Math.min(top.x1 - 0.1, x + 2.6);
      for (const s of [sa, sb]) { beam([s, x, ya], [s, x, yb], 0.12, IRON); beam([s, x, i % 2 ? ya : yb], [s, x2, i % 2 ? yb : ya], 0.1, IRON); }
      beam([sa, x, ya], [sb, x, ya], 0.1, IRON); beam([sa, x, yb], [sb, x, yb], 0.1, IRON);
    }
    box(sa, sb, top.x0, top.x1, yb - 0.04, yb + 0.06, DARK);
    // Signal heads on its face toward the train's tail, over the line and
    // either side of it: the top lamp lit red, the rest dark.
    for (const x of [-6, 0, 6]) {
      const s0 = top.ds0 + 0.02, s1 = top.ds0 + 0.45, h = Math.min(2.2, y1 - y0 - 0.3), ya2 = y0 + 0.15;
      box(s0 + 0.1, s1, x - 0.5, x + 0.5, ya2, ya2 + h, DARK);
      for (let k = 0; k < 3; k++) {
        const y = ya2 + h * (0.8 - k * 0.3);
        box(s0, s0 + 0.1, x - 0.3, x + 0.3, y - 0.27, y + 0.27, k === 0 ? RED : UNLIT, k === 0 ? glow : solid);
        box(s0 - 0.0, s0 + 0.1, x - 0.38, x + 0.38, y + 0.27, y + 0.34, DARK);
      }
    }
  } else if (t.kind === 'tower') {
    const [spout, tank, roof, ...frames] = parts, y = spout.y0;
    const cx = (tank.x0 + tank.x1) / 2, r = (tank.x1 - tank.x0) / 2 - 0.1, ty0 = tank.y0, ty1 = tank.y1;
    // The tank, hooped, on a ring girder.
    drum(0, cx, r - 0.15, ty0, ty1 - 0.2, TANK, 18, r - 0.15, true, true);
    for (let k = 0; k < 4; k++) { const hy = ty0 + 0.6 + k * (ty1 - ty0 - 1.4) / 3; drum(0, cx, r, hy, hy + 0.3, HOOP, 18, r, false); }
    drum(0, cx, r, ty0, ty0 + 0.5, IRON, 18, r, false, true);
    // The roof: a low cone with a vent at its peak.
    const rr = Math.min((roof.x1 - roof.x0) / 2, (roof.ds1 - roof.ds0) / 2) + 0.4;
    drum(0, cx, Math.min(r, rr + 0.6), roof.y0 - 0.2, roof.y0, ROOF, 18, Math.min(r, rr + 0.6), false);
    drum(0, cx, Math.min(r, rr + 0.6), roof.y0, roof.y1 - 0.6, ROOF, 18, 0.5, true);
    drum(0, cx, 0.35, roof.y1 - 0.9, roof.y1, DARK, 8, 0.35, true);
    // The legs: two braced frames, a post at each end of each.
    for (const f of frames) {
      const x = (f.x0 + f.x1) / 2, sa = f.ds0 + 0.45, sb = f.ds1 - 0.45, top = f.y1;
      box(f.ds0 + 0.05, f.ds1 - 0.05, f.x0 + 0.1, f.x1 - 0.1, 0, 0.4, CONCRETE);
      for (const s of [sa, sb]) beam([s, x, 0.4], [s, x, top], 0.55, IRON);
      for (let yy = 0.4, i = 0; yy < top - 0.5; yy += 3.4, i++) {
        const y2 = Math.min(top, yy + 3.4);
        beam([sa, x, yy], [sb, x, yy], 0.2, IRON);
        beam([sa, x, yy], [sb, x, y2], 0.12, IRON); beam([sb, x, yy], [sa, x, y2], 0.12, IRON);
      }
      beam([sa, x, top - 0.15], [sb, x, top - 0.15], 0.3, IRON);
    }
    // The spout: a pipe out from the tank over the sand beside the line, a
    // little down at its end, with a canvas sock, and the chain that lowers it.
    const s = 0, pr = (spout.y1 - spout.y0) / 2 - 0.05, py = spout.y0 + pr + 0.05;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
      const at = (x, ang, k) => L(s + Math.cos(ang) * pr * k, x, py + Math.sin(ang) * pr * k - (spout.x1 - x) * 0.004);
      solid.quad(at(spout.x1, a, 1), at(spout.x0 + 0.8, a, 1), at(spout.x0 + 0.8, b, 1), at(spout.x1, b, 1), IRON, L(s, (spout.x0 + spout.x1) / 2, py), true);
      solid.quad(at(spout.x0 + 0.8, a, 0.85), at(spout.x0 + 0.1, a, 0.7), at(spout.x0 + 0.1, b, 0.7), at(spout.x0 + 0.8, b, 0.85), TANK, L(s, spout.x0 + 0.4, py), true);
    }
    beam([s, spout.x1, py], [s, spout.x1 + 0.6, py], pr * 2.4, DARK);
    // Past the wall, where it cannot be reached: a pump house at its foot,
    // and a ladder up the tank's far side.
    box(-2.6, 2.6, 22.4, 27, 0, 3.2, CONCRETE);
    box(-2.9, 2.9, 22.2, 27.3, 3.2, 3.5, ROOF);
    for (const ds of [-0.5, 0.5]) beam([ds, cx + r + 0.15, 0.4], [ds, cx + r + 0.15, ty1], 0.1, IRON);
    for (let yy = 1; yy < ty1; yy += 0.9) beam([-0.5, cx + r + 0.15, yy], [0.5, cx + r + 0.15, yy], 0.07, IRON);
  } else if (t.kind === 'bridge') {
    const [deck, ...piers] = parts, y0 = deck.y0, y1 = deck.y1;
    // The deck: a plate girder down each side, cross girders under the road,
    // and a rail along each edge.
    for (const s of [deck.ds0 + 0.2, deck.ds1 - 0.2]) {
      box(s - 0.06, s + 0.06, deck.x0, deck.x1, y0 + 0.2, y1 - 0.2, GIRDER);
      for (const yy of [y0, y1 - 0.2]) box(s - 0.2, s + 0.2, deck.x0, deck.x1, yy, yy + 0.2, GIRDER);
      for (let x = deck.x0 + 1; x < deck.x1; x += 2.5) box(s - 0.18, s + 0.18, x - 0.07, x + 0.07, y0 + 0.2, y1 - 0.2, IRON);
    }
    for (let x = deck.x0 + 1.5; x < deck.x1; x += 3) box(deck.ds0 + 0.4, deck.ds1 - 0.4, x - 0.25, x + 0.25, y0 + 0.4, y0 + 1.2, IRON);
    box(deck.ds0 + 0.4, deck.ds1 - 0.4, deck.x0, deck.x1, y1 - 1.1, y1 - 0.8, ROAD);
    for (const s of [deck.ds0 + 0.6, deck.ds1 - 0.6]) {
      beam([s, deck.x0, y1 - 0.12], [s, deck.x1, y1 - 0.12], 0.12, STEEL);
      for (let x = deck.x0 + 1; x < deck.x1; x += 2) beam([s, x, y1 - 0.8], [s, x, y1 - 0.12], 0.08, STEEL);
    }
    // Rust running down from the rivets, and two lamps under it over the line.
    for (let x = deck.x0 + 3; x < deck.x1; x += 7.3) box(deck.ds0 + 0.12, deck.ds0 + 0.15, x, x + 0.5, y0 + 0.4, y0 + 2.2, RUST);
    for (const x of [-1.6, 1.6]) box(5.6, 6.4, x - 0.3, x + 0.3, y0 - 0.0, y0 + 0.25, RED, glow);
    // The piers: two columns under a cap, on a footing.
    for (const q of piers) {
      const x = (q.x0 + q.x1) / 2, w = (q.x1 - q.x0) / 2;
      box(q.ds0, q.ds1, q.x0, q.x1, y0 - 1.2, y0, CONCRETE);
      for (const s of [q.ds0 + 1.1, q.ds1 - 1.1]) box(s - 0.8, s + 0.8, x - w * 0.6, x + w * 0.6, 0.6, y0 - 1.2, CONCRETE);
      box(q.ds0, q.ds1, q.x0, q.x1, 0, 0.6, CONCRETE);
    }
    // Past the walls: the abutments the deck rests on, and the banks the road
    // comes up on, out over the sand.
    for (const side of [-1, 1]) {
      const xa = side * 29, xd = side * 30, xb = side * 34, xf = side * 72;
      box(deck.ds0 - 1, deck.ds1 + 1, Math.min(xa, xb), Math.max(xa, xb), 0, y0, CONCRETE);
      box(deck.ds0 - 1, deck.ds1 + 1, Math.min(xd, xb), Math.max(xd, xb), y0, y1 - 0.8, CONCRETE);
      const pts = (s) => [L(s, xb, y1 - 0.8), L(s, xf, 0)];
      const [a, b] = pts(deck.ds0 - 1), [c, d] = pts(deck.ds1 + 1);
      rough.quad(a, b, d, c, BANK, L(6, xb, -10), true);
      rough.quad(L(deck.ds0 - 1, xb, 0), L(deck.ds0 - 1, xb, y1 - 0.8), b, b, BANK, L(20, xb, 0), true);
      rough.quad(L(deck.ds1 + 1, xb, 0), L(deck.ds1 + 1, xb, y1 - 0.8), d, d, BANK, L(-20, xb, 0), true);
    }
  }
}
