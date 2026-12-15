// wreck.js — stage 4's cruiser, for space.js: an enemy cruiser lying along the
// way with its stern to the mech as it comes out of the line, and what is left
// of it once it goes up. The stage's 'cruiser' cue (stage.js) says where it
// lies and when it goes: as the mech passes the cue, our ships' beams find it,
// and it goes up from stern to bow, a section at a time. Its middle, as wide
// as the way and a little more, is blown out. The two sides drift apart and
// roll away from the way, their insides open: decks, bulkheads and rooms, some
// lit, some burning. Fragments tumble off outside the way. What drifts in the
// way is the layout's ('girder', 'hulk', 'debris'): each turns slowly where it
// hangs, inside its box, and none is shown until the ship has gone.
//
// Each section of each side is a mesh of its own, moved as a whole about the
// path's frame at its middle, so that the sides follow the path round its
// bends. Begun past the cue, the ship went long ago; back before it, it is
// whole again.

import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear: hulls well under 1, lights over it.
const HULL = [0.15, 0.12, 0.13], CHAR = [0.05, 0.045, 0.045], RIB = [0.2, 0.2, 0.24], DECK = [0.08, 0.075, 0.08], STEEL = [0.28, 0.28, 0.32], PAINT = [0.24, 0.06, 0.05];
const INNER = [0.06, 0.055, 0.06];      // its insides, in the dark
const HOT = [2.6, 0.8, 0.15], RED = [2.2, 0.25, 0.12], ROOM = [1.0, 0.72, 0.42], EMBER = [1.0, 0.5, 0.2], ALARM = [1.6, 0.16, 0.08], ENGINE = [2.4, 0.5, 0.2];
const FIRE = new THREE.Color(2.6, 0.85, 0.18), HEAT = new THREE.Color(3.2, 1.9, 0.7), SPARK = new THREE.Color(2.2, 1.0, 0.3), FLAME = new THREE.Color(1.5, 0.5, 0.11);
const LANCE = new THREE.Color(0.6, 1.3, 2.6), BURN = new THREE.Color(...ENGINE), TRACER = new THREE.Color(2.4, 0.8, 0.3);

// What of the layout's is drawn here: what was the cruiser's middle.
export const WRECK_LOOKS = ['girder', 'hulk', 'debris'];

const LANCES = 0.6;          // seconds of our ships' beams on it before it goes
const RIPPLE = 0.13;         // seconds from one section going to the next
const SECTION = 110;         // how long a section of it is, about
// How far each side has gone out from where it was, t seconds after its
// section went; how far it has rolled away from the way, and turned; and
// risen or sunk. Each section of a side goes a little its own way.
const apart = (t) => 10 * (1 - Math.exp(-t / 0.5)) + 230 * (1 - Math.exp(-t / 16));
const rolled = (t) => 0.08 * (1 - Math.exp(-t / 0.8)) + 0.7 * (1 - Math.exp(-t / 22));
const turned = (t) => 1 - Math.exp(-t / 12);
const risen = (t) => 30 * (1 - Math.exp(-t / 20));

export function buildWreck({ scene, stage, tools, Mass, corners, solidMat, glowMat, ships = [] }) {
  const cue = (stage.cues || []).find((c) => c.type === 'cruiser');
  if (!cue) return null;
  const { P, placeAt, world } = tools;
  const STERN = cue.s, BOW = cue.to, mid = (STERN + BOW) / 2;
  const HW = stage.tubeHW(mid), HH = stage.tubeHH(mid);
  let seed = 4747;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const along = (s0, s1, fn, ds = 12) => { for (let s = s0; s < s1 - 1e-6; s += ds) fn(s, Math.min(s + ds, s1)); };
  const box = (m, s0, s1, x0, x1, y0, y1, col) => m.box(corners(Math.min(s0, s1), Math.max(s0, s1), Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)), col);
  // A solid between two cross-sections, each four [x, y] corners: low left, low right, high left, high right.
  const shape = (m, s0, q0, s1, q1, col) => m.box([P(s0, ...q0[0]), P(s1, ...q1[0]), P(s0, ...q0[1]), P(s1, ...q1[1]), P(s0, ...q0[2]), P(s1, ...q1[2]), P(s0, ...q0[3]), P(s1, ...q1[3])], col);
  // A rod from a to b, each [s, x, y], w thick.
  const rod = (m, a, b, w, col) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let u = [-d[1], d[0], 0], n = Math.hypot(...u);
    if (n < 1e-6) { u = [0, 1, 0]; n = 1; }
    u = u.map((q) => (q / n) * w / 2);
    let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    n = Math.hypot(...v); v = v.map((q) => (q / n) * w / 2);
    const c = [];
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const e = i ? b : a, sj = j ? 1 : -1, sk = k ? 1 : -1;
      c.push(P(e[0] + sj * u[0] + sk * v[0], e[1] + sj * u[1] + sk * v[1], e[2] + sj * u[2] + sk * v[2]));
    }
    m.box(c, col);
  };
  const dim = (col, k) => col.map((v) => v * k);

  // --- Its shape -----------------------------------------------------------------------------
  // Cut down its length either side of the way, at XI; its beam at XO. Each
  // side's cross-section, from the cut outward, in three bands, low to high;
  // at its bow (TIP) smaller, the sides narrowing over the last TAPER.
  const XI = HW + 4, XO = XI + 28, TAPER = 170;
  const FULL = [[[XI, -31], [XI + 20, -24], [XI, -12], [XO, -12]], [[XI, -12], [XO, -12], [XI, 8], [XO, 8]], [[XI, 8], [XO, 8], [XI, 20], [XI + 20, 20]]];
  const TIP = [[[XI, -16], [XI + 4, -14], [XI, -8], [XI + 7, -8]], [[XI, -8], [XI + 7, -8], [XI, 4], [XI + 7, 4]], [[XI, 4], [XI + 7, 4], [XI, 12], [XI + 4, 12]]];
  const CORE = [[[-16, -36], [16, -36], [-XI, -31], [XI, -31]], [[-XI, -31], [XI, -31], [-XI, 20], [XI, 20]]];
  const CORE_TIP = [[[-10, -18], [10, -18], [-XI, -16], [XI, -16]], [[-XI, -16], [XI, -16], [-XI, 12], [XI, 12]]];
  const full = (s) => smooth((BOW - s) / TAPER);
  const blend = (a, b, k, sd = 1) => a.map((q, i) => q.map((p, j) => [sd * lerp(b[i][j][0], p[0], k), lerp(b[i][j][1], p[1], k)]));
  // How low and high the hull reaches at the cut.
  const span = (s) => { const k = full(s); return [lerp(-16, -31, k), lerp(12, 20, k)]; };
  const DECKS = [-24, -16, -8, 0, 8, 16];

  // A gun on a deck at height y, three barrels laid along the way; z its size.
  const gun = (m, g, s, x, y, z) => {
    box(m, s - 0.5 * z, s + 0.5 * z, x - 0.5 * z, x + 0.5 * z, y, y + 0.16 * z, dim(STEEL, 0.45));
    box(m, s - 0.4 * z, s + 0.45 * z, x - 0.36 * z, x + 0.36 * z, y + 0.16 * z, y + 0.5 * z, dim(HULL, 1.5));
    for (const k of [-1, 0, 1]) box(m, s + 0.45 * z, s + 1.9 * z, x + k * 0.2 * z - 0.05 * z, x + k * 0.2 * z + 0.05 * z, y + 0.28 * z, y + 0.37 * z, dim(STEEL, 0.55));
    box(g, s - 0.42 * z, s - 0.41 * z, x - 0.28 * z, x + 0.28 * z, y + 0.4 * z, y + 0.43 * z, dim(RED, 0.35));
  };

  // --- The middle, which goes: one mesh to a section, there until it goes.
  const N = Math.max(1, Math.round((BOW - STERN) / SECTION)), L = (BOW - STERN) / N;
  const sectionAt = (s) => clamp(Math.floor((s - STERN) / L), 0, N - 1);
  const ENGINES = [-14, 0, 14], BRIDGE = [STERN + 260, STERN + 520];
  const deckGuns = [];           // where its guns are, to fire from while it is whole
  const buildCore = (k, a, b) => {
    const m = new Mass(7000 + k), g = new Mass(7100 + k);
    along(a, b, (s0, s1) => { const q0 = blend(CORE, CORE_TIP, full(s0)), q1 = blend(CORE, CORE_TIP, full(s1)); for (let i = 0; i < 2; i++) shape(m, s0, q0[i], s1, q1[i], HULL); });
    // Its deck: plates, guns, and amidships the bridge in tiers, with a mast.
    for (let s = a; s < Math.min(b, BOW - TAPER); s += 10 + rnd() * 8) for (const x of [-20, -7, 7]) if (rnd() < 0.7) box(m, s + 0.3, s + 8, x, x + 12.6, 20, 20.3 + rnd() * 0.4, dim(HULL, 0.8 + rnd() * 0.5));
    for (let s = a + 25; s < Math.min(b, BOW - TAPER) - 12; s += 55 + rnd() * 30) {
      if (s > BRIDGE[0] - 15 && s < BRIDGE[1] + 15) continue;
      const x = [-15, 0, 15][Math.floor(rnd() * 3)];
      gun(m, g, s, x, 20.4, 7);
      deckGuns.push([s + 10, x, 24]);
    }
    const b0 = Math.max(a, BRIDGE[0]), b1 = Math.min(b, BRIDGE[1]);
    if (b1 > b0) {
      along(b0, b1, (s0, s1) => {
        box(m, s0, s1, -16, 16, 20, 26, dim(HULL, 1.2));
        if (s0 >= BRIDGE[0] + 30 && s1 <= BRIDGE[1] - 20) box(m, s0, s1, -11, 11, 26, 31, dim(HULL, 1.35));
        if (s0 >= BRIDGE[0] + 70 && s1 <= BRIDGE[1] - 60) box(m, s0, s1, -6, 6, 31, 35, dim(HULL, 1.5));
      }, 10);
      // Its front, facing the mech: lit windows in rows.
      if (b0 === BRIDGE[0]) for (const [y, w] of [[23, 15], [28.5, 10]]) for (let x = -w; x < w - 1; x += 2.4) if (rnd() < 0.8) box(g, b0 + (y > 26 ? 30 : 0) - 0.06, b0 + (y > 26 ? 30 : 0), x, x + 1.6, y, y + 0.9, dim(ROOM, 0.6));
      if (BRIDGE[0] + 150 > b0 && BRIDGE[0] + 150 < b1) {
        const s = BRIDGE[0] + 150;
        box(m, s - 0.8, s + 0.8, -0.8, 0.8, 35, 50, dim(STEEL, 0.6));
        for (const y of [40, 45]) box(m, s - 0.4, s + 0.4, -7, 7, y, y + 0.6, dim(STEEL, 0.6));
        box(g, s - 1.2, s + 1.2, -1.2, 1.2, 50, 52.4, RED);
      }
    }
    // Running lights down its deck's edges.
    for (let s = a + 6; s < b - 2; s += 22) for (const x of [-XI + 1, XI - 1]) if (s < BOW - 30) box(g, s, s + 1.2, x - 0.6, x + 0.6, 20.2, 21, dim(RED, 0.7));
    // Its stern: three engines, lit until it goes.
    if (k === 0) {
      for (const x of ENGINES) {
        box(m, a - 9, a, x - 5.5, x + 5.5, -15.5, -4.5, dim(STEEL, 0.45));
        box(m, a - 9.6, a - 9, x - 6.1, x + 6.1, -16.1, -3.9, dim(STEEL, 0.3));
        box(g, a - 9.66, a - 9.6, x - 4.6, x + 4.6, -14.6, -5.4, ENGINE);
      }
      for (let y = -29; y < 18; y += 6 + rnd() * 3) for (let x = -XI + 1; x < XI - 6; x += 7 + rnd() * 6) {
        if (y > -17 && y < -3 && x > -21 && x < 19) continue;
        box(m, a - 0.5 - rnd() * 0.6, a, x, x + 5 + rnd() * 4, y, y + 3.5 + rnd() * 2, dim(HULL, 0.85 + rnd() * 0.4));
      }
    }
    const grp = new THREE.Group();
    grp.add(m.mesh(solidMat), g.mesh(glowMat));
    scene.add(grp);
    return grp;
  };

  // --- Each side, a section at a time: its hull, and its inside where the
  // middle was cut from it, which faces the way once it has gone.
  const buildSide = (k, sd, a, b) => {
    const m = new Mass(5000 + k * 2 + (sd > 0 ? 1 : 0)), g = new Mass(6000 + k * 2 + (sd > 0 ? 1 : 0)), X = (x) => sd * x, fires = [];
    const end = Math.min(b, BOW - TAPER);
    along(a, b, (s0, s1) => { const q0 = blend(FULL, TIP, full(s0), sd), q1 = blend(FULL, TIP, full(s1), sd); for (let i = 0; i < 3; i++) shape(m, s0, q0[i], s1, q1[i], HULL); });
    // Outside: armour down its beam, the stripe of their colour, ports, running lights; guns on its deck.
    for (let s = a; s < end;) {
      const e = Math.min(s + 8 + rnd() * 10, end);
      for (const [y0, y1] of [[-11.4, -2.2], [-1.8, 7.4]]) if (rnd() < 0.85) box(m, s + 0.3, e - 0.3, X(XO), X(XO + 0.45 + rnd() * 0.4), y0, y1, dim(HULL, 0.8 + rnd() * 0.5));
      s = e;
    }
    along(a, end, (s0, s1) => { box(m, s0, s1, X(XO), X(XO + 1), 7.6, 8.6, PAINT); box(m, s0, s1, X(XO), X(XO + 1), -12.6, -11.6, CHAR); }, 16);
    for (let s = a + 3; s < end - 3; s += 5) if (rnd() < 0.35) box(g, s, s + 1.6, X(XO + 0.9), X(XO + 0.95), 2.4, 3.2, dim(ROOM, 0.5));
    for (let s = a + 10; s < end - 2; s += 26) box(g, s, s + 1.2, X(XI + 19.4), X(XI + 20.4), 20.1, 20.9, dim(RED, 0.7));
    for (let s = a + 30 + rnd() * 30; s < end - 12; s += 70 + rnd() * 40) if (rnd() < 0.65) gun(m, g, s, X(XI + 10), 20, 5);
    // Inside: dark, its decks reaching out over the gap, torn, some edges hot,
    // cables hanging; bulkheads between rooms, some lit, some red, most dark.
    along(a, b, (s0, s1) => {
      const [lo0, hi0] = span(s0), [lo1, hi1] = span(s1);
      shape(m, s0, [[X(XI - 0.2), lo0 + 0.6], [X(XI), lo0 + 0.6], [X(XI - 0.2), hi0 - 0.6], [X(XI), hi0 - 0.6]], s1, [[X(XI - 0.2), lo1 + 0.6], [X(XI), lo1 + 0.6], [X(XI - 0.2), hi1 - 0.6], [X(XI), hi1 - 0.6]], CHAR);
    });
    for (const y of DECKS) {
      for (let s = a + rnd() * 4; s < b - 2;) {
        const e = Math.min(b - 0.5, s + 5 + rnd() * 20), [lo, hi] = span(s);
        if (y > lo + 1 && y < hi - 1) {
          const d = 1.5 + rnd() * 4.5;
          box(m, s, e, X(XI - d), X(XI), y - 0.3, y + 0.3, DECK);
          if (rnd() < 0.3) box(g, s, e, X(XI - d - 0.06), X(XI - d + 0.05), y - 0.42, y + 0.42, dim(HOT, 0.3 + rnd() * 0.5));
          if (rnd() < 0.3) { const c = s + rnd() * (e - s), h = 1.5 + rnd() * 4; box(m, c, c + 0.25, X(XI - d + 0.2), X(XI - d + 0.45), y - 0.35 - h, y - 0.35, CHAR); }
        }
        s = e + rnd() * 6;
      }
    }
    for (let i = 0; i < DECKS.length - 1; i++) {
      const yb = DECKS[i] + 0.35, yt = DECKS[i + 1] - 0.35;
      for (let s = a; s < b - 3;) {
        const e = Math.min(b, s + 8 + rnd() * 14), [lo, hi] = span(s);
        if (yb > lo && yt < hi) {
          const r = rnd();
          if (r < 0.16) { box(g, s + 0.4, e - 0.4, X(XI - 0.24), X(XI - 0.22), yb + 0.4, yt - 0.4, dim(EMBER, 0.025 + rnd() * 0.035)); box(g, s + 1, e - 1, X(XI - 1.6), X(XI - 0.3), yt - 0.45, yt - 0.36, dim(ROOM, 0.5)); }
          else if (r < 0.22) box(g, s + 0.4, e - 0.4, X(XI - 0.24), X(XI - 0.22), yb + 0.4, yt - 0.4, dim(ALARM, 0.14));
          if (rnd() < 0.5) box(m, e - 0.2, e + 0.2, X(XI - 0.5 - rnd() * 1.5), X(XI), yb, yt, INNER);
        }
        s = e;
      }
    }
    // Where it broke from the section before: a hot line down the cut, here and there.
    if (k > 0) { const [lo, hi] = span(a); let y = lo + 1; while (y < hi - 2) { const h = 2 + rnd() * 8; if (rnd() < 0.5) box(g, a - 0.15, a + 0.15, X(XI - 0.5), X(XI + 0.4), y, Math.min(hi - 1, y + h), dim(HOT, 0.35)); y += h + rnd() * 4; } }
    // Its stern: plated, and two engines each side, dead, their bells still hot at the rim.
    if (k === 0) {
      for (let y = -29; y < 18; y += 5 + rnd() * 3) for (let x = XI + 1; x < XO - 4; x += 6 + rnd() * 5) if (rnd() < 0.75) box(m, a - 0.4 - rnd() * 0.5, a, X(x), X(x + 4 + rnd() * 3), y, y + 3 + rnd() * 2, dim(HULL, 0.8 + rnd() * 0.45));
      for (const [x, y, r] of [[XI + 9, -6, 4.5], [XI + 19, -15, 3.5]]) {
        box(m, a - 6, a, X(x - r), X(x + r), y - r, y + r, dim(STEEL, 0.45));
        box(m, a - 6.05, a - 5.6, X(x - r + 0.6), X(x + r - 0.6), y - r + 0.6, y + r - 0.6, CHAR);
        for (const [x0, x1, y0, y1] of [[x - r + 0.3, x + r - 0.3, y - r + 0.3, y - r + 0.6], [x - r + 0.3, x + r - 0.3, y + r - 0.6, y + r - 0.3], [x - r + 0.3, x - r + 0.6, y - r + 0.3, y + r - 0.3], [x + r - 0.6, x + r - 0.3, y - r + 0.3, y + r - 0.3]]) box(g, a - 6.08, a - 6.02, X(x0), X(x1), y0, y1, dim(HOT, 0.4));
      }
    }
    // Fires inside it.
    for (let i = 0; i < 3; i++) { const s = a + 6 + rnd() * (L - 12), [lo, hi] = span(s), y = DECKS.filter((q) => q > lo + 2 && q < hi - 2)[Math.floor(rnd() * 4)]; if (y !== undefined) fires.push({ s, x: X(XI - 1.2), y: y + 1.4, size: 0.8 + rnd() * 1.2 }); }
    const grp = new THREE.Group();
    grp.matrixAutoUpdate = false;
    for (const mesh of [m.mesh(solidMat), g.mesh(glowMat)]) { mesh.frustumCulled = true; grp.add(mesh); }
    scene.add(grp);
    return { sd, grp, fires, out: 0.7 + rnd() * 0.6, roll: 0.5 + rnd(), yaw: -0.08 + rnd() * 0.28, up: sd * (0.2 + rnd() * 0.4) - 0.4 + rnd() * 0.8 };
  };

  const sections = [];
  for (let k = 0; k < N; k++) {
    const a = STERN + k * L, b = a + L, F = new THREE.Matrix4();
    placeAt((a + b) / 2, 0, 0, F);
    sections.push({ k, a, b, mid: (a + b) / 2, F, Fi: F.clone().invert(), core: buildCore(k, a, b), sides: [-1, 1].map((sd) => buildSide(k, sd, a, b)), went: false });
  }

  // --- What drifts in the way: the layout's boxes, each a mesh turning about its
  // middle within its box. A chunk with a turret on it holds still.
  const fires = [];              // fires on the chunks, for space.js to burn: { s, x, y, size }
  const pieces = stage.obstacles.filter((o) => WRECK_LOOKS.includes(o.look)).map((o, i) => {
    const m = new Mass(8000 + i), g = new Mass(8500 + i);
    const sc = (o.s0 + o.s1) / 2, xc = (o.x0 + o.x1) / 2, yc = (o.y0 + o.y1) / 2;
    let spin = 0, sway = 0;
    if (o.look === 'girder') {
      // A keel beam: four chords and their webs, about its own long axis
      // narrow enough to roll over and over inside its box; both ends torn, hot.
      const h = 0.85, x0 = o.x0 + 0.3, x1 = o.x1 - 0.3;
      for (const [i2, j2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cs = sc + i2 * h, cy = yc + j2 * h, e0 = x0 + rnd() * 0.8, e1 = x1 - rnd() * 0.8;
        box(m, cs - 0.25, cs + 0.25, e0, e1, cy - 0.25, cy + 0.25, RIB);
        box(g, cs - 0.27, cs + 0.27, e0 - 0.05, e0 + 0.3, cy - 0.27, cy + 0.27, dim(HOT, 0.7));
        box(g, cs - 0.27, cs + 0.27, e1 - 0.3, e1 + 0.05, cy - 0.27, cy + 0.27, dim(HOT, 0.7));
      }
      for (let x = x0 + 1, n = 0; x < x1 - 2.6; x += 2, n++) {
        const xa = n % 2 ? x : x + 2, xb = n % 2 ? x + 2 : x;
        for (const j2 of [-1, 1]) rod(m, [sc - h, xa, yc + j2 * h], [sc + h, xb, yc + j2 * h], 0.22, dim(RIB, 0.8));
        for (const i2 of [-1, 1]) rod(m, [sc + i2 * h, xa, yc - h], [sc + i2 * h, xb, yc + h], 0.22, dim(RIB, 0.8));
      }
      spin = (0.18 + rnd() * 0.25) * (rnd() < 0.5 ? -1 : 1);
    } else if (o.look === 'hulk') {
      // A chunk of the middle: a shell of armour round it, the face it shows
      // the mech torn open, its decks and bulkheads in the dark behind, a fire
      // or two inside; its edges ragged, scorched, hot here and there.
      const s0 = o.s0 + 0.25, s1 = o.s1 - 0.25, x0 = o.x0 + 0.25, x1 = o.x1 - 0.25, y0 = o.y0 + 0.25, y1 = o.y1 - 0.25, T = 0.7, back = s0 + 1.6;
      const sd = xc < 0 ? -1 : 1, xo = sd > 0 ? x1 : x0;        // its outer hull faces away from the way
      // The shell, in plates whose front edges do not line up.
      const plates = (n, a, b, put) => { for (let i = 0; i < n; i++) put(lerp(a, b, i / n), lerp(a, b, (i + 1) / n), s0 + rnd() * 0.9); };
      plates(3, x0, x1, (a, b, f) => box(m, f, s1, a, b, y1 - T, y1, dim(HULL, 0.85 + rnd() * 0.35)));
      plates(3, x0, x1, (a, b, f) => box(m, f, s1, a, b, y0, y0 + T, dim(HULL, 0.7 + rnd() * 0.3)));
      plates(2, y0 + T, y1 - T, (a, b, f) => box(m, f, s1, x0, x0 + T, a, b, dim(HULL, 0.8 + rnd() * 0.35)));
      plates(2, y0 + T, y1 - T, (a, b, f) => box(m, f, s1, x1 - T, x1, a, b, dim(HULL, 0.8 + rnd() * 0.35)));
      box(m, back, s1, x0 + T, x1 - T, y0 + T, y1 - T, CHAR);
      // Its armour outside, and their stripe; a scorch across the top.
      for (let s = s0 + 1; s < s1 - 1;) { const e = Math.min(s1 - 0.5, s + 2.5 + rnd() * 4); box(m, s + 0.15, e - 0.15, xo, xo + sd * 0.14, y0 + 0.8, y1 - 0.8, dim(HULL, 0.9 + rnd() * 0.5)); s = e; }
      box(m, s0 + 1, s1 - 0.6, xo + sd * 0.1, xo + sd * 0.2, yc + 0.6, yc + 1.4, PAINT);
      box(m, s0 + 0.5, s0 + 0.5 + (s1 - s0) * (0.3 + rnd() * 0.3), x0 + (x1 - x0) * rnd() * 0.4, x1 - (x1 - x0) * rnd() * 0.4, y1, y1 + 0.03, CHAR);
      // Inside: decks reaching out to the tear, bulkheads between, rooms dark but for one or two.
      const lips = [];
      for (let y = y0 + T + 2 + rnd(); y < y1 - T - 1.2; y += 2.6 + rnd() * 1.2) { lips.push(y); box(m, s0 + rnd() * 0.5, back, x0 + T, x1 - T, y, y + 0.25, dim(DECK, 1.6)); }
      for (let x = x0 + T + 1.5 + rnd() * 2; x < x1 - T - 1; x += 2.5 + rnd() * 3) box(m, s0 + 0.4 + rnd() * 0.8, back, x, x + 0.25, y0 + T, y1 - T, dim(RIB, 0.6));
      const rows = [y0 + T, ...lips, y1 - T];
      for (let r = 0; r < rows.length - 1; r++) for (let x = x0 + T; x < x1 - T - 0.8;) {
        const w = Math.min(x1 - T - x, 1.8 + rnd() * 3), c = rnd();
        if (c < 0.22) box(g, back - 0.03, back, x + 0.2, x + w - 0.2, rows[r] + 0.35, rows[r + 1] - 0.15, dim(EMBER, 0.05 + rnd() * 0.08));
        else if (c < 0.27) box(g, back - 0.03, back, x + 0.2, x + w - 0.2, rows[r] + 0.35, rows[r + 1] - 0.15, dim(ALARM, 0.12));
        x += w;
      }
      // Hot where it tore, in stretches, not all the way round.
      for (const [a, b, run] of [[x0, x1, (u, v) => box(g, s0 - 0.04, s0 + 0.4, u, v, y1 - 0.12, y1 + 0.02, dim(HOT, 0.45 + rnd() * 0.4))], [x0, x1, (u, v) => box(g, s0 - 0.04, s0 + 0.4, u, v, y0 - 0.02, y0 + 0.12, dim(HOT, 0.3 + rnd() * 0.3))], [y0, y1, (u, v) => box(g, s0 - 0.04, s0 + 0.4, x0 - 0.02, x0 + 0.12, u, v, dim(HOT, 0.3 + rnd() * 0.4))], [y0, y1, (u, v) => box(g, s0 - 0.04, s0 + 0.4, x1 - 0.12, x1 + 0.02, u, v, dim(HOT, 0.3 + rnd() * 0.4))]]) {
        for (let u = a + rnd() * 2; u < b - 0.5;) { const v = Math.min(b, u + 0.8 + rnd() * 2.5); if (rnd() < 0.45) run(u, v); u = v + 0.5 + rnd() * 3; }
      }
      fires.push({ s: back - 0.5, x: lerp(x0 + T, x1 - T, 0.2 + rnd() * 0.6), y: rows[Math.floor(rnd() * (rows.length - 1))] + 0.6, size: 0.6 + rnd() * 0.4 });
      sway = stage.spawns.some((q) => q.type === 'turret' && q.s >= o.s0 && q.s <= o.s1 && q.x > o.x0 - 1 && q.x < o.x1 + 1 && q.y > o.y0 - 1 && q.y < o.y1 + 1) ? 0 : 1;
    } else {
      // A plate of armour: its face to the mech, ribs behind, a torn edge hot.
      const t = 0.4, x0 = o.x0 + 0.4, x1 = o.x1 - 0.4, y0 = o.y0 + 0.4, y1 = o.y1 - 0.4;
      box(m, sc - t, sc + t, x0, x1, y0, y1, dim(HULL, 1.2 + rnd() * 0.3));
      box(m, sc - t - 0.05, sc - t, x0 + 0.2, x1 - 0.2, yc - 0.06, yc + 0.06, CHAR);
      if (rnd() < 0.5) box(m, sc - t - 0.05, sc - t, x0 + 0.2, x1 - 0.2, y0 + 0.8, y0 + 1.6, PAINT);
      for (const x of [x0 + 1.2, xc - 0.25, x1 - 1.7]) box(m, sc + t, sc + t + 0.7, x, x + 0.5, y0 + 0.4, y1 - 0.4, RIB);
      for (let x = x0 + rnd(); x < x1 - 0.5;) { const v = Math.min(x1, x + 0.8 + rnd() * 2.5); if (rnd() < 0.55) box(g, sc - t - 0.05, sc + t + 0.05, x, v, y1 - 0.15, y1, dim(HOT, 0.5 + rnd() * 0.4)); x = v + 0.4 + rnd() * 2; }
      for (let y = y0 + rnd(); y < y1 - 0.5;) { const v = Math.min(y1, y + 0.8 + rnd() * 2); if (rnd() < 0.45) box(g, sc - t - 0.05, sc + t + 0.05, x0, x0 + 0.15, y, v, dim(HOT, 0.3 + rnd() * 0.3)); y = v + 0.4 + rnd() * 2; }
      sway = 1.6;
    }
    const grp = new THREE.Group();
    grp.matrixAutoUpdate = false; grp.visible = false;
    grp.add(m.mesh(solidMat), g.mesh(glowMat));
    scene.add(grp);
    const F = placeAt(sc, xc, yc, new THREE.Matrix4());
    return { o, grp, F, Fi: F.clone().invert(), k: sectionAt(sc), spin, sway, phase: rnd() * 6.28 };
  });

  // --- Fragments flung off outside the way, tumbling, and embers among them.
  const frag = (() => {
    const m = new Mass(7900), cube = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x0, y0, z1], [x1, y0, z0], [x1, y0, z1], [x0, y1, z0], [x0, y1, z1], [x1, y1, z0], [x1, y1, z1]];
    m.box(cube(-0.5, 0.5, -0.12, 0.12, -0.4, 0.4), dim(HULL, 1.3));
    m.box(cube(-0.42, -0.28, 0.12, 0.45, -0.4, 0.4), RIB);
    m.box(cube(0.1, 0.5, -0.12, 0.1, 0.4, 0.75), dim(HULL, 1.1));
    return m.mesh(solidMat).geometry;
  })();
  const FRAGS = 260, EMBERS = 90;
  const chunks = new THREE.InstancedMesh(frag, solidMat, FRAGS), embers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), EMBERS);
  for (const im of [chunks, embers]) { im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); }
  embers.setColorAt(0, new THREE.Color());
  const flung = [];
  for (let i = 0; i < FRAGS + EMBERS; i++) {
    const s = STERN + 10 + rnd() * (BOW - STERN - 60);
    let x, y;
    // From where the middle was, but outside the way: over or under it, or beside it.
    if (rnd() < 0.7) { x = (rnd() * 2 - 1) * XI; y = rnd() < 0.55 ? HH + 3 + rnd() * (19 - HH - 3) : -(HH + 3 + rnd() * (30 - HH - 3)); }
    else { x = (rnd() < 0.5 ? -1 : 1) * (HW + 3 + rnd() * (XI - HW - 3)); y = -28 + rnd() * 44; }
    const r = Math.hypot(x, y), v = 3 + rnd() * 11;
    flung.push({ s, x, y, k: sectionAt(s), vs: -2 + rnd() * 8, vx: (x / r) * v, vy: (y / r) * v, size: i < FRAGS ? 0.7 + rnd() ** 2 * 3.5 : 0.18 + rnd() * 0.3, axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), w: 0.3 + rnd() * 1.6 });
  }

  // --- Our ships' beams on it before it goes: from those of ours about there in the line.
  const near = ships.filter((q) => q.team === 'ours' && Math.abs(q.x) > 100 && q.s > cue.at - 900 && q.s < STERN - 60).sort((a, b) => Math.abs(a.s - cue.at) - Math.abs(b.s - cue.at));
  const FROM = [[cue.at - 300, -200, 70], [cue.at - 150, 240, 30], [cue.at - 500, -60, 180], [cue.at - 50, 320, -50]];
  const AT = [[STERN + 4, -12, -4], [STERN + 70, XI + 6, 20], [STERN + 30, 16, -14], [STERN + 140, -XI - 8, 22]];
  const lanceGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const lanceMat = (k) => new THREE.MeshBasicMaterial({ color: LANCE.clone().multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const lances = AT.map((to, i) => {
    const q = near[i], from = q ? [q.s, q.x, q.y + q.h] : FROM[i];
    const core = new THREE.Mesh(lanceGeo, lanceMat(1)), halo = new THREE.Mesh(lanceGeo, lanceMat(0.25));
    core.visible = halo.visible = false; core.renderOrder = halo.renderOrder = 5;
    scene.add(core, halo);
    return { from, to, core, halo, delay: i * 0.07 };
  });

  // --- Each picture -----------------------------------------------------------------------
  let T0 = null, fx = null;      // T0: when the cue was passed, null while it is whole; fx: the effects, each picture
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), C = new THREE.Color();
  const sinceOf = (k, t) => t - (LANCES + k * RIPPLE);
  const blast = (sec) => {
    const first = sec.k === 0;
    for (let i = 0; i < (first ? 4 : 2); i++) fx.explosion(world(sec.a + Math.random() * L, (Math.random() - 0.5) * 2 * XI * 0.8, -24 + Math.random() * 38, V).clone(), null, (first ? 15 : 10) + Math.random() * 8, FIRE);
    fx.flash(world(sec.mid, 0, -4, V), null, first ? 110 : 55, HEAT, first ? 0.45 : 0.3, 1.3);
    fx.sparks(V, null, first ? 40 : 18, SPARK, 70, 0.45, 1.6);
  };
  // Returns how much its going lights everything, now.
  function frame(sim, dt, effects, clock) {
    fx = effects;
    const p = sim.player, arena = sim.mode === 'arena';
    if (p.s < cue.at - 1) T0 = null;
    else if (T0 === null && p.s > cue.at + 40) { T0 = clock - 1000; for (const sec of sections) sec.went = true; }
    const t = T0 === null ? -1 : clock - T0;
    // The beams, and where they strike.
    for (const q of lances) {
      const u = t - q.delay, on = !arena && u >= 0 && u < LANCES + 0.3;
      q.core.visible = q.halo.visible = on;
      if (!on) continue;
      const w = smooth(u / 0.08) * (1 - smooth((u - LANCES) / 0.3));
      world(...q.from, V); world(...q.to, V2);
      for (const [mesh, r] of [[q.core, 1.3], [q.halo, 3.6]]) { mesh.position.copy(V); mesh.lookAt(V2); mesh.scale.set(r * w, r * w, V.distanceTo(V2)); }
      if (dt > 0) { fx.glow(V2, 14 * w, LANCE, 0.7); fx.glow(V, 6 * w, LANCE, 0.5); }
    }
    // The sections: whole, or gone and their sides drifting.
    for (const sec of sections) {
      const u = T0 === null ? -1 : sinceOf(sec.k, t);
      sec.core.visible = u < 0;
      if (u >= 0 && !sec.went) { sec.went = true; if (dt > 0) blast(sec); }
      if (u < 0) sec.went = false;
      for (const q of sec.sides) {
        const v = Math.max(0, u), px = q.sd * (XI + XO) / 2, py = -6;
        M.makeTranslation(q.sd * apart(v) * q.out, risen(v) * q.up, 0)
          .multiply(M2.makeTranslation(px, py, 0)).multiply(M2.makeRotationZ(-q.sd * rolled(v) * q.roll)).multiply(M2.makeRotationY(q.sd * q.yaw * turned(v))).multiply(M2.makeTranslation(-px, -py, 0));
        q.grp.matrix.copy(sec.F).multiply(M).multiply(sec.Fi);
        // Fires inside, where the mech is near enough to see them.
        if (u < 0 || dt <= 0 || arena || Math.abs(sec.mid - p.s) > 700) continue;
        for (const f of q.fires) {
          world(f.s, f.x, f.y, V).applyMatrix4(q.grp.matrix);
          fx.glow(V, 4.5 * f.size, FLAME, 0.4 * (0.8 + 0.2 * Math.sin(clock * 15 + f.s)));
          if (Math.random() < dt * 8) fx.spawn({ p: V, v: V2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4), size: f.size * (0.8 + Math.random() * 0.6), grow: -0.5, color: FLAME, gain: 0.8, life: 0.7, fade: 1.2 });
        }
        if (Math.random() < dt * 1.5) fx.sparks(world(sec.a + Math.random() * L, q.sd * (XI - 2), -20 + Math.random() * 34, V).applyMatrix4(q.grp.matrix), null, 10, SPARK, 14, 0.2, 0.9);
      }
    }
    // While whole: its engines lit, and its guns firing back down the line.
    if (T0 === null && !arena && dt > 0 && STERN - p.s < 2600) {
      for (const x of ENGINES) fx.glow(world(STERN - 11, x, -10, V), 18, BURN, 0.4);
      if (Math.random() < dt * 4 && deckGuns.length) {
        const g = deckGuns[Math.floor(Math.random() * deckGuns.length)];
        world(...g, V);
        world(g[0] - 300 - Math.random() * 400, g[1] + (Math.random() - 0.5) * 500, g[2] + 40 + Math.random() * 200, V2);
        fx.flash(V, null, 3, TRACER, 0.15, 1.2);
        fx.spawn({ p: V, v: V2.sub(V).normalize().multiplyScalar(320), size: 0.4, color: TRACER, life: 1.4, kind: fx.STREAK, stretch: 0.03 });
      }
    }
    // What drifts in the way, once the ship has gone: near enough to see, turning.
    for (const q of pieces) {
      const d = q.o.s0 - p.s, show = !arena && T0 !== null && sinceOf(q.k, t) >= 0 && d > -60 && d < 1600;
      q.grp.visible = show;
      if (!show) continue;
      const a = clock + q.phase;
      M.makeRotationX(q.spin ? a * q.spin : 0.09 * q.sway * Math.sin(a * 0.3)).multiply(M2.makeRotationZ(0.06 * q.sway * Math.sin(a * 0.23 + 1.3)));
      q.grp.matrix.copy(q.F).multiply(M).multiply(q.Fi);
    }
    // The fragments.
    let n = 0, e = 0;
    if (T0 !== null && !arena) {
      for (let i = 0; i < flung.length; i++) {
        const f = flung[i], u = sinceOf(f.k, t), hot = i >= FRAGS;
        if (u < 0 || u > (hot ? 9 : 70) || f.s < p.s - 200 || f.s > p.s + 1700) continue;
        world(f.s + f.vs * u, f.x + f.vx * u, f.y + f.vy * u, V);
        Q.setFromAxisAngle(f.axis, f.w * u);
        M.compose(V, Q, S.setScalar(f.size));
        if (hot) { embers.setMatrixAt(e, M); embers.setColorAt(e, C.setRGB(...HOT).multiplyScalar(0.9 * (1 - u / 9))); e++; }
        else chunks.setMatrixAt(n++, M);
      }
    }
    chunks.count = n; embers.count = e;
    chunks.instanceMatrix.needsUpdate = embers.instanceMatrix.needsUpdate = true;
    if (embers.instanceColor) embers.instanceColor.needsUpdate = true;
    // The light of its going: the stern's blast, then less as the rest go.
    const g0 = sinceOf(0, t);
    return T0 !== null && g0 >= 0 && g0 < 4 ? Math.exp(-g0 * 1.6) : 0;
  }

  // The cue passed: its clock starts now (the picture's clock).
  function consume(e, clock) { if (e.type === 'cruiser') { T0 = clock; for (const sec of sections) sec.went = false; } }
  // Is s along where the ship lies, whole or not? Scenery that flies round the way keeps out of it.
  const there = (s) => s > STERN - 20 && s < BOW + 10;
  return { frame, consume, there, fires };
}
