// crab_model.mjs — the shape of stage 6's crab, written as numbers, and the
// writer of its Forma source. Run it to rewrite assets/models/src/crab.forma:
//
//   node tools/crab_model.mjs            write crab.forma
//   node tools/crab_model.mjs --export   ... and export every part's GLB with Forma
//
// The machine at the heart of the asteroid: a broad flat shell, faceted, wider
// than it is long, pale bone with violet plates along its ridge and its
// flanks; in its face a lens behind two shutters that slide apart, small guns
// round the lens, a brow of violet lamps over it; three hatches in its back,
// sockets for the cables that hold it; under it a dark belly and, under the
// edge of the shell, the eight sockets of its legs. Each leg is a thigh up to
// a high knee and a shin down to a point. Each claw is two lengths of arm and
// a heavy hand with a fixed finger below and a jaw above that opens.
//
// It is made at one sixth of its size (SCALE in src/art/crab.js). The shell
// is the very block the rules have (CRAB_HULL and CRAB_CUTS in src/config.js)
// from where its belly starts, so that what is seen is what is hit; under that
// the block is where its legs are. Each piece is made about its own joint:
//
//   shell   about its middle, the front at +y
//   lid     the right half of the face's shutters, about the middle of the
//           lens; the left half is the same, flipped
//   thigh   from the hip at the origin out and up to the knee at z = THIGH
//   shin    from the knee at the origin down to the point at z = -SHIN
//   upper   a claw's arm from the shoulder at the origin to the elbow at z = ARM
//   fore    from the elbow at the origin to the wrist at z = ARM
//   hand    about the wrist, the fingers along +z, the jaw's side +y
//   jaw     the finger that opens, about its hinge, along +z
//
// On the leg and arm pieces +y is the outside of the bend.
// The helpers are tools/model_kit.mjs; x is to the right, y forward, z up.

import { CFG } from '../src/config.js';
import { tube, fin, smooth, prism, box, cyl, ball, rod, mx, both, writeModel } from './model_kit.mjs';

const K = 1 / 6;
// src/art/crab.js has these: how long each piece of a leg and an arm is.
const THIGH = 13, SHIN = 15, ARM = 12.5;

const MAT = {
  bone: 'mat("armor_pale", color=(0.78,0.77,0.8), metallic=0.35, roughness=0.36)',
  plum: 'mat("armor_violet", color=(0.36,0.22,0.55), metallic=0.5, roughness=0.38)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  violet: 'mat("glow_violet", color=(1.5,0.7,3.0))',
  lens: 'mat("glow_lens", color=(2.2,1.6,3.0))',
};

const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);
const k = (pts) => pts.map(([a, b]) => [a * K, b * K]);
const n = (v) => (v * K).toFixed(4);
// A box given in the game's units, about a point in them.
const bx = (sx, sy, sz, at, bevel = 0, ops = '') => box(sx * K, sy * K, sz * K, Array.isArray(at[0]) ? at.map((q) => q.map((v) => v * K)) : at.map((v) => v * K), bevel * K, ops);
const cy = (r, h, axis, at, segs = 16) => cyl(r * K, h * K, axis, Array.isArray(at[0]) ? at.map((q) => q.map((v) => v * K)) : at.map((v) => v * K), segs);
// A tube through keys in the game's units: [along, cx, cy, out, inn, front, back].
const tb = (keys, o = {}) => tube(keys.map(([z, ...rest]) => [z * K, ...rest.map((v) => (typeof v === 'number' ? v * K : v))]), o);

// ---- the shell's block ------------------------------------------------------------
// Its three outlines, from the cuts: from the front (right, up), from above
// (right, forward) and from the side (forward, up). Its belly starts at BELLY.
const [HF, HR, HU] = CFG.CRAB_HULL, BELLY = -4;
const half = (pts) => [...pts, ...pts.slice().reverse().map(([a, b]) => [-a, b])];
const FRONT = half([[11.5, HU], [HR, 3], [HR, BELLY]]);
const TOP = half([[14, HF], [HR, 7], [HR, -7], [14, -HF]]);
const SIDE = [[11.67, HU], [HF, 5], [HF, BELLY], [-HF, BELLY], [-HF, 5], [-11.67, HU]];

// An outline that bulges everywhere, every edge moved out by g.
function grow(pts, g) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; area += pts[i][0] * q[1] - q[0] * pts[i][1]; }
  const p = area < 0 ? pts.slice().reverse() : pts, m = p.length;
  const line = (i) => { const a = p[i], b = p[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; return [nx, ny, nx * a[0] + ny * a[1] + g]; };
  return p.map((_, i) => {
    const [a, b, c] = line((i + m - 1) % m), [d, e, f] = line(i), det = a * e - b * d;
    return [(c * e - b * f) / det, (a * f - c * d) / det];
  });
}
const sized = (pts, g) => grow(pts, g).map(([a, b]) => [a * K, b * K]);
const block = (g, only = '') => `${prism(sized(FRONT, g), 'front', -4, 4)} | intersect(${prism(sized(TOP, g), 'top', -3, 3)}) | intersect(${prism(sized(SIDE, g), 'side', -5, 5)})${only ? ` | intersect(${only})` : ''}`;
const across = (pts, f0, f1) => prism(k(pts), 'front', f0 * K, f1 * K);
const above = (pts, u0 = -12, u1 = 14) => prism(k(pts), 'top', u0 * K, u1 * K);
const along = (pts, r0 = -30, r1 = 30) => prism(k(pts), 'side', r0 * K, r1 * K);

// Where things are on it, [forward, right, up] from its middle: the lens, the
// shoulders, the guns, the hatches (as the rules have them), and the legs' hips.
const [LF, , LU] = CFG.CRAB_LENS;
const [SF, SR, SU] = CFG.CRAB_SHOULDER;
const HIPS = [10.5, 3.5, -3.5, -10.5].map((f) => [f, 20.5, -6.2]);
const fru = ([f, r, u]) => [r, f, u];        // to Forma's x, y, z

{
  const PROUD = 0.35;
  part('shell', [
    ['bone', [
      block(-0.2),
      // the brow over the face
      block(0.45, along([[9.5, 9.5], [HF + 1, 9.5], [HF + 1, 5.2], [12, 5.2]], -11, 11)),
    ]],
    ['plum', [
      // the ridge down the middle of its back, in three
      block(PROUD, above([[-5, 9], [5, 9], [6.5, -6], [-6.5, -6]])),
      // along each flank, the slope from the back down to the edge
      ...both(block(PROUD, across([[12.5, 9.2], [HR + 1, 2.6], [HR + 1, 0.6], [12, 7.8]], -12.5, 12.5))),
      // a band round its edge, over the legs
      ...both(block(0.25, across([[HR - 2, -1.4], [HR + 1, -1.4], [HR + 1, -3.4], [HR - 2, -3.4]], -12.5, 12.5))),
      // the cheeks either side of the face
      ...both(block(0.3, above([[7.5, HF + 1], [14, HF + 1], [16, 13], [9, 13]], -3, 4.8))),
    ]],
    ['frame', [
      // the belly, and the frame the legs hang from
      bx(30, 20, 2.6, [0, 0, BELLY - 1.2], 0.3),
      bx(36, 8, 2, [0, 0, BELLY - 1.6], 0.3),
      // the socket the lens is in
      tb([[LF - 2.6, 0, LU, 6.2, 6.2, 4.4, 4.4], [LF + 0.25, 0, LU, 6.2, 6.2, 4.4, 4.4]], { axis: 'y', p: 2.4, count: 2, n: 48, segs: 2 }),
      // the shoulders, and the hips
      ...both(ball(3.3 * K, fru([SF, SR, SU]).map((v) => v * K))),
      ...both(bx(3.2, 27, 2.4, [19.2, 0, -6.2], 0.3)),
      ...both(cy(1.9, 3.4, 'x', HIPS.map(([f, r, u]) => [r - 0.6, f, u]), 18)),
      // the hatches in its back, shut
      bx(5.4, 5.4, 0.6, fru([-9, -8, 9.85]), 0.1),
      bx(5.4, 5.4, 0.6, fru([-9, 8, 9.85]), 0.1),
      bx(5.4, 4.4, 0.6, [0, 0, 0], 0.1, ` | rot(${(Math.atan2(3, 2) * 180 / Math.PI).toFixed(2)},0,0) | move(0,${n(-12.3)},${n(9.05)})`),
      // the mantlets of the guns
      ...both(bx(2.6, 1.8, 2.2, [[5.5, 14.4, 4.1], [6.5, 14.6, -1.5]], 0.2)),
    ]],
    ['steel', [
      // the guns round the lens
      ...both(cy(0.55, 2.6, 'y', [[5.5, 15.6, 4.1], [6.5, 15.8, -1.5]], 12)),
      // where the cables take hold
      ...both(cy(1.5, 0.8, 'z', [7, 6, HU + 0.6], 20)),
      cy(1.5, 0.8, 'z', [0, -3, HU + 0.6], 20),
    ]],
    ['violet', [
      // a brow of lamps over the lens, and one down each cheek
      ...both(bx(2.8, 0.3, 0.45, [[2, HF + 1.3, 7.2], [5.4, HF + 1.05, 6.6]], 0.05)),
      ...both(bx(0.4, 3, 0.4, [10.5, 13.6, 2.4])),
      // the hatches' seams, and the cables' sockets
      bx(5, 0.2, 0.25, fru([-6.3, -8, 10.2])),
      bx(5, 0.2, 0.25, fru([-6.3, 8, 10.2])),
      ...both(cy(0.7, 0.3, 'z', [7, 6, HU + 1.05], 16)),
      cy(0.7, 0.3, 'z', [0, -3, HU + 1.05], 16),
      // a line of lamps along each flank band
      ...both(bx(0.3, 2.2, 0.3, Array.from({ length: 5 }, (_, i) => [HR + 1.15, -10 + i * 5, -2.4]))),
    ]],
    ['lens', [
      // the lens: a dome bulging out of its socket
      tb([[LF - 1.6, 0, LU, 5.6, 5.6, 3.9, 3.9], [LF + 0.2, 0, LU, 5.4, 5.4, 3.7, 3.7], [LF + 1.1, 0, LU, 3.6, 3.6, 2.4, 2.4]], { axis: 'y', p: 2.2, count: 5, n: 48, segs: 24, capTop: 0.5 * K }),
    ]],
  ]);
}

// LID: the right half of the shutters over the face: a curved plate from the
// middle of the lens out past its edge, about the middle of the lens.
{
  const front = [[0.05, -3.4], [6.6, -3.4], [7.0, -2.4], [7.0, 5.4], [6.4, 6.0], [0.05, 6.0]].map(([r, u]) => [r, u - LU]);
  part('lid', [
    ['bone', [`${prism(k(front), 'front', 1.0 * K, 1.9 * K, 0.04)} | intersect(${cy(9.2, 9, 'z', [0, -7.2, 0], 64)})`]],
    ['plum', [prism(k([[0.05, 2.8], [5.6, 2.8], [5.9, 3.4], [5.9, 4.6], [0.05, 4.6]].map(([r, u]) => [r, u - LU])), 'front', 1.75 * K, 2.15 * K, 0.03)]],
    ['frame', [bx(0.5, 0.8, 9.2, [0.3, 1.5, 1.3 - LU])]],
    ['violet', [bx(0.3, 0.3, 8.6, [0.45, 1.95, 1.3 - LU])]],
  ]);
}

// THIGH: out and up from the hip, flat and broad, a plate over its top edge.
{
  const T = [[0.6, 0, 0, 1.1, 1.1, 1.7, 1.4], [THIGH * 0.45, 0, 0.3, 1.35, 1.35, 1.9, 1.5], [THIGH - 0.8, 0, 0.1, 1.05, 1.05, 1.5, 1.2]];
  part('thigh', [
    ['frame', [cy(1.25, 2.6, 'x', [[0, 0, 0], [0, 0, THIGH]], 18)]],
    ['bone', [tb(T, { p: 2.6, count: 7, n: 28, capTop: 0.5 * K, capBot: 0.5 * K })]],
    ['plum', [tb(T.map(([z, cx, cyy, o, i, f, b]) => [z, cx, cyy + 0.25, o + 0.2, i + 0.2, f + 0.15, b - 0.6]), { p: 2.6, count: 7, n: 28 }) + ` | intersect(${bx(4, 4, THIGH - 2.4, [0, 2.2, THIGH / 2])})`]],
    ['violet', [bx(0.3, 0.3, THIGH * 0.5, [0, 2.05, THIGH * 0.5])]],
  ]);
}

// SHIN: down from the knee to a point, with a spur behind the knee.
{
  const S = [[0.9, 0, 0, 1.0, 1.0, 1.5, 1.3], [-3, 0, 0.2, 1.15, 1.15, 1.75, 1.4], [-SHIN * 0.65, 0, 0.05, 0.75, 0.75, 1.1, 0.9], [-SHIN + 0.4, 0, 0, 0.12, 0.12, 0.15, 0.15]];
  part('shin', [
    ['frame', [cy(1.05, 2.8, 'x', [0, 0, 0], 18)]],
    ['bone', [tb(S, { p: 2.4, count: 9, n: 28, capTop: 0.5 * K })]],
    ['plum', [fin(k(smooth([[0, 1.2, 'c'], [0.4, 2.9], [-1.6, 3.4, 'c'], [-3.4, 1.8, 'c'], [-2.2, 1.3]].map(([z, y, c]) => (c ? [y, z, c] : [y, z])), 2)), 'side', -0.35 * K, 0.35 * K, 0.04 * K)]],
    ['violet', [bx(0.25, 0.3, 4, [0, 1.62, -4.4])]],
  ]);
}

// UPPER and FORE: the two lengths of a claw's arm, heavier towards the hand.
const arm = (name, r0, r1, plate) => {
  const A = [[0.8, 0, 0, r0, r0, r0 * 1.15, r0], [ARM * 0.5, 0, 0.2, (r0 + r1) / 2 + 0.25, (r0 + r1) / 2 + 0.25, (r0 + r1) / 2 * 1.2, (r0 + r1) / 2], [ARM - 0.8, 0, 0, r1, r1, r1 * 1.15, r1]];
  part(name, [
    ['frame', [cy(r0 * 0.95, r0 * 2.1, 'x', [0, 0, 0], 20)]],
    ['bone', [tb(A, { p: 2.5, count: 7, n: 32, capTop: 0.6 * K, capBot: 0.6 * K })]],
    ['plum', [tb(A.map(([z, cx, cyy, o, i, f, b]) => [z, cx, cyy + 0.3, o + 0.18, i + 0.18, f + 0.2, b - 1]), { p: 2.5, count: 7, n: 32 }) + ` | intersect(${bx(10, 6, ARM - plate, [0, 3, ARM / 2])})`]],
    ['violet', [...both(bx(0.3, 0.3, ARM * 0.45, [(r0 + r1) / 2 + 0.3, 0.6, ARM * 0.5]))]],
  ]);
};
arm('upper', 2.3, 2.7, 3);
arm('fore', 2.6, 3.0, 3.4);

// HAND: a heavy palm about the wrist, and the fixed finger under the jaw,
// its point out at the claw's tip. JAW: the finger that opens, about its hinge.
const HINGE = [2.6, 1.6];        // [up, along] from the wrist
{
  const palm = [[-4.2, 0, 0, 3.4, 3.4, 4.0, 3.6], [-1.6, 0, 0.3, 3.9, 3.9, 4.5, 3.9], [1.4, 0, -0.4, 3.6, 3.6, 3.6, 3.6], [2.6, 0, -1.2, 3.0, 3.0, 2.4, 2.6]];
  const finger = [[1.6, 0, -1.3, 2.4, 2.4, 1.9, 2.0], [4.4, 0, -1.2, 1.9, 1.9, 1.5, 1.4], [6.6, 0, -0.3, 1.0, 1.0, 0.9, 0.8], [7.6, 0, 0.6, 0.2, 0.2, 0.2, 0.2]];
  part('hand', [
    ['frame', [cy(2.4, 5.6, 'x', [0, 0, -3.6], 20)]],
    ['bone', [tb(palm, { p: 2.7, count: 7, n: 36, capBot: 0.8 * K }), tb(finger, { p: 2.4, count: 7, n: 28 })]],
    ['plum', [tb(palm.map(([z, cx, cyy, o, i, f, b]) => [z, cx, cyy, o + 0.22, i + 0.22, f + 0.22, b + 0.22]), { p: 2.7, count: 7, n: 36 }) + ` | intersect(${bx(9, 9, 2.4, [0, 0, -2.2])})`]],
    ['steel', [cy(0.9, 3.4, 'x', [0, HINGE[0], HINGE[1]], 16)]],
    // teeth along the fixed finger, lit as it fires
    ['violet', [bx(1.1, 0.5, 4.2, [0, 0.55, 4.6]), cy(0.45, 0.2, 'z', [0, -0.3, 7.55], 10)]],
  ]);
  const jaw = [[0.2, 0, 0, 1.9, 1.9, 1.7, 1.6], [2.6, 0, 0.25, 1.75, 1.75, 1.5, 1.3], [5.0, 0, -0.5, 1.0, 1.0, 0.9, 0.8], [6.2, 0, -1.5, 0.18, 0.18, 0.18, 0.18]];
  part('jaw', [
    ['frame', [cy(1.0, 3.2, 'x', [0, 0, 0], 16)]],
    ['bone', [tb(jaw, { p: 2.4, count: 7, n: 28, capBot: 0.6 * K })]],
    ['plum', [tb(jaw.map(([z, cx, cyy, o, i, f, b]) => [z, cx, cyy, o + 0.16, i + 0.16, f + 0.16, b - 0.7]), { p: 2.4, count: 7, n: 28 }) + ` | intersect(${bx(5, 4, 3.4, [0, 1.4, 2.0])})`]],
    ['violet', [bx(1, 0.45, 3.4, [0, -1.25, 3.2])]],
  ]);
}

process.exitCode = writeModel({
  model: 'crab',
  header: [
    '# crab.forma - WRITTEN BY tools/crab_model.mjs. Do not edit by hand: change',
    '# the shapes there and run it again. Each shape is a part of its own, named',
    '# <part>_<paint>_<n>; a model part is all of its shapes together.',
    '# The machine crab at the asteroid\'s core, at one sixth of its size in the game.',
  ],
  parts, mats: MAT, exportIt: process.argv.includes('--export'),
});
