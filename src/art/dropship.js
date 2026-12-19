// dropship.js — stage 6's drop ship, the one the mech is let go from, made in
// code. art/starfall.js builds it and shows it at the start of the drop.
//
// The ship flies level, high over the planet. The mech goes out of it down a
// launch chute through its belly, at the drop's sixty degrees. The chute is a
// little more than the tube, so the mech can be anywhere in it. It is lit along
// its length (frames with lamps at their corners, dashes on the floor, roof and
// walls) and red round its mouth. The chase camera starts in the chute and
// follows the mech out; once the camera is under the belly the ship is over the
// top of the picture, and only the side-on camera sees it left behind: a long
// hull, panelled, with lamps down its sides and its engines lit at the stern.
//
// The chute's walls face inward, so from outside them (the side-on camera) they
// are not drawn. The path is straight here, so the chute is laid along it from
// where the mech is let go, behind that as well as ahead.

import * as THREE from 'three';

const CW = 34, CH = 19;          // the chute's half-width and half-height across the path: a little more than the tube's
const BACK = -24, MOUTH = 115;   // where the chute begins (behind the camera), and where the path goes out through the belly: two seconds at 1.0
const RIB = 10, DEPTH = 1.4;     // from one of the chute's frames to the next, and how far each stands in

const WALL = [0.19, 0.2, 0.23], RIBC = [0.1, 0.1, 0.12], BELLY = [0.14, 0.14, 0.16], HULL = [0.25, 0.26, 0.3], SPINE = [0.17, 0.17, 0.2];
const LAMP = [2.2, 1.95, 1.6], AMBER = [2.4, 1.0, 0.2], RED = [2.6, 0.25, 0.1], BLUE = [0.7, 1.3, 2.8];

// The hull's stations along the way it flies, from the mouth: [along, half-width,
// top, bottom], over the belly. Flat underneath from the second to the third.
const STATIONS = [[-210, 42, 104, 12], [-180, 58, 150, 0], [110, 58, 150, 0], [180, 38, 112, 8], [225, 10, 62, 30]];

export function buildDropship({ tools, Mass, solidMat, glowMat }) {
  const M = tools.placeAt(0, 0, 0, new THREE.Matrix4());
  const O = new THREE.Vector3().setFromMatrixPosition(M);
  const X = new THREE.Vector3().setFromMatrixColumn(M, 0), U = new THREE.Vector3().setFromMatrixColumn(M, 1);
  const T = new THREE.Vector3().setFromMatrixColumn(M, 2).negate();       // down the path
  const Y = new THREE.Vector3(0, 1, 0);
  const H = T.clone().addScaledVector(Y, -T.y).normalize();                // level, the way the ship flies
  const C = (s, x, y) => O.clone().addScaledVector(T, s).addScaledVector(X, x).addScaledVector(U, y);
  const A = (v) => [v.x, v.y, v.z];
  const P = (s, x, y) => A(C(s, x, y));
  const mo = C(MOUTH, 0, 0);
  const L = (h, w, v) => A(mo.clone().addScaledVector(H, h).addScaledVector(X, w).addScaledVector(Y, v));   // by the hull's own three numbers
  // Where a line along the chute at height y across it goes out through the belly.
  const out = (y) => MOUTH - (U.y * y) / T.y;
  const cube = (s0, s1, x0, x1, y0, y1) => [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];
  const solid = new Mass(61), glow = new Mass(67);

  // --- The chute ---------------------------------------------------------------------------
  const lo = out(-CH), hi = out(CH), inside = P(0, 0, 0);
  solid.quad(P(BACK, -CW, -CH), P(BACK, CW, -CH), P(lo, CW, -CH), P(lo, -CW, -CH), WALL, inside);
  solid.quad(P(BACK, -CW, CH), P(BACK, CW, CH), P(hi, CW, CH), P(hi, -CW, CH), WALL, inside);
  for (const x of [-CW, CW]) solid.quad(P(BACK, x, -CH), P(BACK, x, CH), P(hi, x, CH), P(lo, x, -CH), WALL, inside);
  solid.quad(P(BACK, -CW, -CH), P(BACK, CW, -CH), P(BACK, CW, CH), P(BACK, -CW, CH), RIBC, inside);
  // Its frames, each with a lamp at its four inner corners and one in the middle of its floor and roof.
  const D = DEPTH, I = 0.5;
  for (let s = BACK + 6; s + 1.6 < lo - 2; s += RIB) {
    const s1 = s + 1.6;
    solid.box(cube(s, s1, -CW, CW, -CH, -CH + D), RIBC);
    solid.box(cube(s, s1, -CW, CW, CH - D, CH), RIBC);
    solid.box(cube(s, s1, -CW, -CW + D, -CH + D, CH - D), RIBC);
    solid.box(cube(s, s1, CW - D, CW, -CH + D, CH - D), RIBC);
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const cx = x * (CW - D - I), cy = y * (CH - D - I);
      glow.box(cube(s + 0.3, s1 - 0.3, cx - I, cx + I, cy - I, cy + I), AMBER);
    }
    for (const y of [-1, 1]) glow.box(cube(s + 0.3, s1 - 0.3, -2, 2, y * (CH - D) - 0.15, y * (CH - D) + 0.15), LAMP);
  }
  // Dashes down its length, which run past as the mech goes: white on the
  // floor, blue on the roof, amber along the walls.
  const DASH = 3, EVERY = 7, LIFT = 0.06;
  for (let s = BACK + 3; s < hi; s += EVERY) {
    for (const x of [-12, 12]) {
      if (s + DASH < lo - 3) glow.box(cube(s, s + DASH, x - 0.3, x + 0.3, -CH, -CH + LIFT), LAMP);
      if (s + DASH < hi - 3) glow.box(cube(s, s + DASH, x - 0.3, x + 0.3, CH - LIFT, CH), BLUE);
    }
    if (s + DASH < out(0) - 3) for (const x of [-CW, CW]) glow.box(cube(s, s + DASH, x - LIFT, x + LIFT, -0.3, 0.3), AMBER);
  }
  // Red round the mouth: a band just inside the end of each wall, in blocks.
  for (const [y0, y1, x0, x1, n] of [[-CH, -CH + LIFT, -CW, CW, 9], [CH - LIFT, CH, -CW, CW, 9]]) {
    const e = y0 < 0 ? lo : hi;
    for (let i = 0; i < n; i += 2) glow.box(cube(e - 2.4, e - 1.2, x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, y0, y1), RED);
  }
  for (const x of [-CW, CW]) {
    const xi = x - Math.sign(x) * LIFT, n = 6;
    for (let i = 0; i < n; i += 2) {
      const y0 = -CH + 2 * CH * i / n, y1 = -CH + 2 * CH * (i + 1) / n;
      glow.quad(P(out(y0) - 2.4, xi, y0), P(out(y0) - 1.2, xi, y0), P(out(y1) - 1.2, xi, y1), P(out(y1) - 2.4, xi, y1), RED, inside);
    }
  }

  // --- The hull ----------------------------------------------------------------------------
  const ring = ([, hw, t, b]) => [[-0.72 * hw, b], [0.72 * hw, b], [hw, b + (t - b) * 0.22], [hw, b + (t - b) * 0.7], [0.62 * hw, t], [-0.62 * hw, t], [-hw, b + (t - b) * 0.7], [-hw, b + (t - b) * 0.22]];
  for (let i = 0; i + 1 < STATIONS.length; i++) {
    const a = STATIONS[i], b = STATIONS[i + 1], ra = ring(a), rb = ring(b), mid = L((a[0] + b[0]) / 2, 0, (a[2] + a[3]) / 2);
    for (let k = 0; k < 8; k++) {
      if (k === 0 && i === 1) continue;                  // the belly, with the mouth in it: below
      const k1 = (k + 1) % 8;
      solid.quad(L(a[0], ra[k][0], ra[k][1]), L(a[0], ra[k1][0], ra[k1][1]), L(b[0], rb[k1][0], rb[k1][1]), L(b[0], rb[k][0], rb[k][1]), k === 0 ? BELLY : HULL, mid, true);
    }
  }
  for (const [st, behind] of [[STATIONS[0], true], [STATIONS[STATIONS.length - 1], false]]) {
    const r = ring(st), c = L(st[0], 0, (st[2] + st[3]) / 2), away = L(st[0] + (behind ? 10 : -10), 0, (st[2] + st[3]) / 2);
    for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8; solid.quad(c, L(st[0], r[k][0], r[k][1]), L(st[0], r[k1][0], r[k1][1]), c, HULL, away, true); }
  }
  // The belly, round the mouth.
  {
    const bw = 0.72 * STATIONS[1][1], h0 = STATIONS[1][0], h1 = STATIONS[2][0];
    const hLo = mo.clone().sub(C(lo, 0, -CH)).dot(H) * -1, hHi = C(hi, 0, CH).sub(mo).dot(H), under = L(0, 0, -20);
    const flat = (ha, hb, wa, wb, col) => solid.quad(L(ha, wa, 0), L(hb, wa, 0), L(hb, wb, 0), L(ha, wb, 0), col, under);
    flat(h0, hLo, -bw, bw, BELLY); flat(hHi, h1, -bw, bw, BELLY);
    flat(hLo, hHi, -bw, -CW, BELLY); flat(hLo, hHi, CW, bw, BELLY);
    // Red lamps round the mouth, and a row down each side of the belly.
    const lamp = (h, w, v, col, r = 0.7) => glow.box([L(h - r, w - r, v - r), L(h + r, w - r, v - r), L(h - r, w + r, v - r), L(h + r, w + r, v - r), L(h - r, w - r, v + r), L(h + r, w - r, v + r), L(h - r, w + r, v + r), L(h + r, w + r, v + r)], col);
    for (let h = hLo; h <= hHi + 0.1; h += (hHi - hLo) / 4) for (const w of [-CW - 1.5, CW + 1.5]) lamp(h, w, -0.3, RED);
    for (let w = -CW; w <= CW + 0.1; w += CW / 3) for (const h of [hLo - 1.5, hHi + 1.5]) lamp(h, w, -0.3, RED);
    for (let h = h0 + 15; h < h1; h += 22) for (const w of [-bw + 2, bw - 2]) lamp(h, w, -0.3, AMBER, 0.5);
    // Down each side, a row of lamps.
    for (let h = h0 + 10; h < h1; h += 20) for (const w of [-1, 1]) for (const v of [40, 96]) lamp(h, w * (STATIONS[1][1] + 0.3), v, LAMP, 0.6);
  }
  // A spine along its back.
  {
    const t = STATIONS[1][2], box = (h0, h1, w0, w1, v0, v1, col) => solid.box([L(h0, w0, v0), L(h1, w0, v0), L(h0, w1, v0), L(h1, w1, v0), L(h0, w0, v1), L(h1, w0, v1), L(h0, w1, v1), L(h1, w1, v1)], col);
    box(-160, 95, -7, 7, t, t + 5, SPINE);
    box(-120, -60, -16, 16, t, t + 9, SPINE);
    for (let h = -150; h < 95; h += 30) glow.box([L(h, -0.5, t + 5), L(h + 1, -0.5, t + 5), L(h, 0.5, t + 5), L(h + 1, 0.5, t + 5), L(h, -0.5, t + 5.6), L(h + 1, -0.5, t + 5.6), L(h, 0.5, t + 5.6), L(h + 1, 0.5, t + 5.6)], RED);
  }
  // Its engines, lit, in the stern: four, each a disc in a ring.
  {
    const st = STATIONS[0], h = st[0] - 0.4, behind = L(st[0] - 50, 0, 30);
    const disc = (w, v, r, col, n = 12) => {
      const c = L(h, w, v);
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
        glow.quad(c, L(h, w + Math.cos(a0) * r, v + Math.sin(a0) * r), L(h, w + Math.cos(a1) * r, v + Math.sin(a1) * r), c, col, behind);
      }
    };
    for (const w of [-17, 17]) for (const v of [38, 78]) disc(w, v, 12, BLUE);
  }

  const root = new THREE.Group();
  root.add(solid.mesh(solidMat), glow.mesh(glowMat));
  return { root, MOUTH };
}
