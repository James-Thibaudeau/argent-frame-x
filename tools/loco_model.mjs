// loco_model.mjs — the shape of stage 5's engine, written as numbers, and the
// writer of its Forma source. Run it to rewrite assets/models/src/loco.forma:
//
//   node tools/loco_model.mjs            write loco.forma
//   node tools/loco_model.mjs --export   ... and export every part's GLB with Forma
//
// The armoured engine of the enemy's train: a long block of a hull, its nose
// sloping back to the cab, its shoulders cut away along the back, charcoal
// with red armour over the shoulders and the nose; a band of lit windows
// across the nose and three great headlamps under it; racks of drones along
// both flanks, a grille of vents low down each flank and the length of its
// back; two stacks at the rear and the coupling under them; skirts over its
// wheels. On its back the turret of the main gun, under an armoured hood that
// opens in two halves, the gun's sight rising out of it.
//
// It is made at one eighth of its size as first built (SCALE in src/art/loco.js).
// The engine is now twice that size, as the train is, and drawn twice as large:
// this script still works in the units it was first built in (GROWN), so the
// numbers below are those. The hull is the very block the rules have (LOCO_HULL
// and LOCO_CUTS in src/config.js, halved), so that what is seen is what is hit. Each piece is made about its own joint:
//
//   hull    about its middle, the front at +y
//   wheel   about its axle, along x
//   turret  about the point the gun turns on (LOCO_TURRET), the front at +y
//   barrel  about the same point, the muzzle LOCO_BARREL along +y
//   hood    the right half of the hood, about its hinge along the turret's
//           right side; the left half is the same, flipped
//   sight   standing on z = 0, its lens towards +y
//
// The helpers are tools/model_kit.mjs; x is to the right, y forward, z up.

import { CFG } from '../src/config.js';
import { tube, plate, prism, box, cyl, rod, both, writeModel } from './model_kit.mjs';

const K = 1 / 8, GROWN = 2;
const [HF, HR, HU] = CFG.LOCO_HULL.map((v) => v / GROWN);
const [TF, , TU] = CFG.LOCO_TURRET.map((v) => v / GROWN);

const MAT = {
  char: 'mat("armor_char", color=(0.13,0.13,0.16), metallic=0.6, roughness=0.42)',
  red: 'mat("armor_red", color=(0.5,0.12,0.1), metallic=0.5, roughness=0.42)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  ember: 'mat("glow_ember", color=(2.6,0.85,0.18))',
  eye: 'mat("glow_eye", color=(3.0,1.6,0.5))',
  lamp: 'mat("glow_lamp", color=(3.0,2.6,2.0))',
};

const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);
const k = (pts) => pts.map(([a, b]) => [a * K, b * K]);
// A box given in the game's units, about a point in them.
const bx = (sx, sy, sz, at, bevel = 0, ops = '') => box(sx * K, sy * K, sz * K, Array.isArray(at[0]) ? at.map((q) => q.map((v) => v * K)) : at.map((v) => v * K), bevel * K, ops);
const cy = (r, h, axis, at, segs = 16) => cyl(r * K, h * K, axis, Array.isArray(at[0]) ? at.map((q) => q.map((v) => v * K)) : at.map((v) => v * K), segs);

// ---- the hull's block -------------------------------------------------------------
// Every cut the rules make is square to one of the three views, so the block is
// what the three outlines leave between them: from the front (right, up), from
// above (right, forward) and from the side (forward, up).
const half = (pts) => [...pts, ...pts.slice().reverse().map(([a, b]) => [-a, b])];
// shoulders: 3r + 2u = 31; corners: f + r = 43.5; nose: f + u = 43; back: u - f = 46.
const FRONT = half([[5, HU], [HR, 5], [HR, -HU]]);
const TOP = half([[3.5, HF], [HR, 36.5], [HR, -HF]]);
const SIDE = [[35, HU], [HF, 3], [HF, -HU], [-HF, -HU], [-HF, 6], [-38, HU]];

// An outline that bulges everywhere, every edge moved out by g.
function grow(pts, g) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; area += pts[i][0] * q[1] - q[0] * pts[i][1]; }
  const p = area < 0 ? pts.slice().reverse() : pts, n = p.length;
  const line = (i) => { const a = p[i], b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; return [nx, ny, nx * a[0] + ny * a[1] + g]; };
  return p.map((_, i) => {
    const [a, b, c] = line((i + n - 1) % n), [d, e, f] = line(i), det = a * e - b * d;
    return [(c * e - b * f) / det, (a * f - c * d) / det];
  });
}
const sized = (pts, g) => grow(pts, g).map(([a, b]) => [a * K, b * K]);
// The block, g (in the game's units) bigger all over. `only`: a block to keep
// it inside, which makes a plate of it that stands g proud.
const block = (g, only = '') => `${prism(sized(FRONT, g), 'front', -6, 6)} | intersect(${prism(sized(TOP, g), 'top', -2, 2)}) | intersect(${prism(sized(SIDE, g), 'side', -2, 2)})${only ? ` | intersect(${only})` : ''}`;
// Only what is inside an outline seen from the front (right, up), from f0 to f1 along it.
const across = (pts, f0, f1) => prism(k(pts), 'front', f0 * K, f1 * K);
// Only what is inside an outline seen from the side (forward, up), all the way across.
const along = (pts) => prism(k(pts), 'side', -2, 2);

// Where the racks are, forward from the middle (loco.js has the same).
const RACKS = [-27, -19, -11, -3, 21, 29], RACK_UP = 1.5;      // src/loco.js has these, at twice the size
// How big the wheels are, and how far in (src/art/loco.js puts them along it).
const WHEEL_R = 1.7, WHEEL_IN = HR - 1.1;

{
  const PROUD = 0.3;
  part('hull', [
    ['char', [
      // the hull itself, above the running gear
      block(-0.15, along([[-50, -5.2], [50, -5.2], [50, 12], [-50, 12]])),
      // the skirts over the wheels
      ...both(bx(0.5, 76, 1.6, [HR - 0.2, 0, -5.6], 0.1)),
      // the housing of each rack, standing a little off the flank
      ...both(bx(0.4, 6.6, 3.6, RACKS.map((f) => [HR + 0.1, f, RACK_UP]), 0.12)),
      // the plough under the nose
      prism(k([[HF - 1.5, -4.6], [HF + 2.4, -7.6], [HF + 2.4, -8], [HF - 1.5, -8]]), 'side', -4.4 * K, 4.4 * K, 0.04),
    ]],
    ['red', [
      // over the shoulders, the whole length of the back but the cab
      ...both(block(PROUD, across([[3.6, 9.4], [8, 9.4], [8, 3.6], [6.6, 3.6]], -36, 33.5))),
      // the nose, and a band across the back end
      block(PROUD, along([[33.2, 9.4], [HF + 1, 9.4], [HF + 1, 1.6], [37.5, 1.6]])),
      block(PROUD, along([[-HF - 1, 9.4], [-36.4, 9.4], [-36.4, 3.4], [-HF - 1, 3.4]])),
      // a stripe down each flank, under the racks
      ...both(block(0.2, across([[6, -1.3], [8, -1.3], [8, -0.5], [6, -0.5]], -37, 37))),
    ]],
    ['frame', [
      // the running gear under the hull, its frame and the bogies
      bx(2 * (HR - 2), 2 * HF - 6, 2.8, [0, 0, -6.4], 0.1),
      ...both(bx(0.6, 76, 0.8, [WHEEL_IN - 0.7, 0, -5.0])),
      // the inside of each rack, and a hatch over it in two leaves
      ...both(bx(0.2, 5.4, 2.8, RACKS.map((f) => [HR + 0.32, f, RACK_UP]))),
      // the vents: a grille low down each flank, and along the back
      ...both(bx(0.2, 70, 2.4, [HR + 0.06, 0, -2.6])),
      bx(3.4, 42, 0.2, [0, -15.5, HU + 0.06]),
      bx(3.4, 12, 0.2, [0, 26, HU + 0.06]),
      // the frame round the windows across the nose
      block(0.5, prism(k([[33, 7.5], [HF + 2, 7.5], [HF + 2, 4.1], [33, 4.1]]), 'side', -4.9 * K, 4.9 * K)),
      // the coupling, under the stacks
      bx(4, 2.4, 2.4, [0, -HF - 1.1, -4.6], 0.15),
      // the turret's ring
      cy(4.6, 0.5, 'z', [0, TF, HU + 0.2], 40),
    ]],
    ['steel', [
      // slats over the vents
      ...both(bx(0.36, 0.5, 2.2, Array.from({ length: 34 }, (_, i) => [HR + 0.2, -34 + i * 2.06, -2.6]))),
      bx(3.2, 0.45, 0.36, [...Array.from({ length: 20 }, (_, i) => [0, -36 + i * 2.1, HU + 0.2]), ...Array.from({ length: 5 }, (_, i) => [0, 21.6 + i * 2.2, HU + 0.2])]),
      // the stacks, and the rail along each edge of the back
      cy(1.0, 3.4, 'z', [[-2.4, -33, HU + 1.7], [2.4, -33, HU + 1.7]], 20),
      ...both(rod([4.6 * K, -36 * K, (HU + 0.9) * K], [4.6 * K, 33 * K, (HU + 0.9) * K], 0.14 * K)),
      ...both(cy(0.12, 0.9, 'z', Array.from({ length: 10 }, (_, i) => [4.6, -36 + i * 7.6, HU + 0.45]), 8)),
      // rings round the headlamps, and the hook of the coupling
      cy(1.35, 0.5, 'y', [0, HF + 0.2, 0.6], 28),
      ...both(cy(0.95, 0.5, 'y', [2.3, HF + 0.2, -2.2], 24)),
      bx(1.2, 1.6, 1.0, [0, -HF - 2.6, -4.6], 0.1),
      // the turret's ring, inside
      cy(4.1, 0.6, 'z', [0, TF, HU + 0.3], 40),
    ]],
    ['lamp', [
      // the headlamps
      cy(1.0, 0.3, 'y', [0, HF + 0.4, 0.6], 24),
      ...both(cy(0.68, 0.3, 'y', [2.3, HF + 0.4, -2.2], 20)),
    ]],
    ['eye', [
      // the windows across the nose, in three
      ...[[-4.4, -1.7], [-1.3, 1.3], [1.7, 4.4]].map(([a, b]) => block(0.62, prism(k([[33, 7.0], [HF + 2, 7.0], [HF + 2, 4.6], [33, 4.6]]), 'side', a * K, b * K))),
    ]],
    ['ember', [
      // a lamp over each rack
      ...both(bx(0.14, 5, 0.3, RACKS.map((f) => [HR + 0.32, f, RACK_UP + 2.1]))),
      // lamps along the edges of the back, red
      ...both(bx(0.3, 1.2, 0.2, Array.from({ length: 6 }, (_, i) => [3.9, -32 + i * 11.6, HU + 0.4]))),
      // heat in the mouths of the stacks
      cy(0.75, 0.1, 'z', [[-2.4, -33, HU + 3.4], [2.4, -33, HU + 3.4]], 16),
      // tail lamps
      ...both(bx(1.2, 0.2, 0.6, [4.6, -HF - 0.1, 1.2])),
    ]],
  ]);
}

// WHEEL: a heavy disc with a rim, about its axle.
part('wheel', [
  ['frame', [cy(WHEEL_R, 0.7, 'x', [0, 0, 0], 28)]],
  ['steel', [cy(WHEEL_R + 0.12, 0.3, 'x', [0.2, 0, 0], 28), cy(0.5, 0.9, 'x', [0, 0, 0], 12), bx(0.8, 2 * WHEEL_R - 0.4, 0.5, [0.1, 0, 0])]],
]);

// TURRET: a squat armoured house on the ring, its mantlet at the front, the
// hood's hinges along its sides. Its top is 1.4 over the point it turns on.
{
  const DECK = HU - TU;            // the hull's back, from the point it turns on
  const body = [
    [DECK + 0.1, 0, -0.5, 4.3, 4.3, 4.6, 4.8],
    [DECK + 2.4, 0, -0.4, 4.2, 4.2, 4.4, 4.7],
    [0.4, 0, -0.3, 3.8, 3.8, 3.8, 4.4],
    [1.4, 0, -0.3, 3.0, 3.0, 3.0, 3.8],
  ].map((r) => [r[0] * K, ...r.slice(1).map((v) => v * K)]);
  part('turret', [
    ['char', [
      tube(body, { p: 3.2, count: 7, n: 40, segs: 36 }),
      // the mantlet the barrel comes out of
      bx(3.6, 1.8, 3.2, [0, 4.4, 0], 0.25),
    ]],
    ['red', [...both(bx(0.4, 5.6, 2.0, [4.05, -0.6, DECK + 1.6], 0.1))]],
    ['frame', [
      // the trunnions either side of the mantlet, and a skirt at the foot
      cy(0.9, 4.6, 'x', [0, 4.0, 0], 20),
      cy(4.5, 0.5, 'z', [0, -0.4, DECK + 0.3], 40),
    ]],
    ['steel', [
      // the hinges the hood turns on
      ...both(rod([4.1 * K, -4.4 * K, -1.1 * K], [4.1 * K, 3.4 * K, -1.1 * K], 0.22 * K)),
    ]],
    ['ember', [
      // lamps round its foot
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return bx(0.5, 0.5, 0.25, [Math.sin(a) * 4.55, Math.cos(a) * 4.7 - 0.4, DECK + 0.65]); }),
    ]],
  ]);
}

// BARREL: the breech in the turret, the barrel, its sleeve and the brake at the muzzle.
{
  const L = CFG.LOCO_BARREL / GROWN;
  part('barrel', [
    ['frame', [bx(1.8, 3.0, 1.8, [0, 0.6, 0], 0.15)]],
    ['steel', [
      cy(0.7, L - 1.4, 'y', [0, (L - 1.4) / 2 + 0.7, 0], 24),
      // the brake: a heavier ring with ports cut through it
      `${cy(1.02, 1.2, 'y', [0, L - 0.6, 0], 24)} | cut(${bx(2.4, 0.3, 0.5, [[0, L - 0.85, 0], [0, L - 0.35, 0]])})`,
    ]],
    ['char', [cy(0.92, 2.6, 'y', [0, 3.0, 0], 24), cy(0.95, 0.5, 'y', [0, L - 2.2, 0], 24)]],
    ['ember', [cy(0.5, 0.08, 'y', [0, L + 0.01, 0], 18)]],
  ]);
}

// HOOD: the right half of an armoured dome over the turret, from its hinge
// along the right side up over the top to the middle. Made about the hinge.
{
  const HINGE = [4.1, -1.1];
  const dome = [
    [-5.4, 0, -1.1, 3.7, 3.7, 3.5, 0.6],
    [-2, 0, -1.1, 4.4, 4.4, 4.5, 0.6],
    [1.5, 0, -1.1, 4.4, 4.4, 4.4, 0.6],
    [3.9, 0, -1.1, 3.6, 3.6, 3.2, 0.6],
  ].map((r) => [r[0] * K, ...r.slice(1).map((v) => v * K)]);
  const D = { axis: 'y', p: 2.5, count: 8, n: 40, segs: 36 };
  const shift = ` | move(${(-HINGE[0] * K).toFixed(4)},0,${(-HINGE[1] * K).toFixed(4)})`;
  part('hood', [
    ['char', [plate(dome, { ...D, grow: 0.03 * K, t: 0.4 * K, view: 'front', a: -6 * K, b: 4.4 * K, outline: k([[0.06, -1.1], [5.2, -1.1], [5.2, 4.8], [0.06, 4.8]]), ops: shift })]],
    ['red', [plate(dome, { ...D, grow: 0.3 * K, t: 0.3 * K, view: 'front', a: -4.6 * K, b: 3.0 * K, outline: k([[0.6, 2.2], [3.4, 1.0], [3.9, 1.5], [1.0, 3.1]]), ops: shift })]],
    ['ember', [bx(0.25, 5, 0.25, [0.45 - HINGE[0], -0.8, 3.45 - HINGE[1]])]],
  ]);
}

// SIGHT: the gun's own eye, a block on a mast that rises out of the turret when
// the hood is open.
part('sight', [
  ['frame', [cy(0.5, 1.6, 'z', [0, -0.4, 0.4], 12)]],
  ['char', [bx(2.6, 2.0, 1.3, [0, 0, 1.6], 0.2)]],
  ['red', [bx(2.8, 0.5, 1.5, [0, -0.9, 1.6], 0.1)]],
  ['eye', [cy(0.55, 0.2, 'y', [0, 1.02, 1.65], 24)]],
  ['ember', [cy(0.22, 0.2, 'y', [[-0.95, 1.02, 1.65], [0.95, 1.02, 1.65]], 12)]],
]);

process.exitCode = writeModel({
  model: 'loco',
  header: [
    '# loco.forma - WRITTEN BY tools/loco_model.mjs. Do not edit by hand: change',
    '# the shapes there and run it again. Each shape is a part of its own, named',
    '# <part>_<paint>_<n>; a model part is all of its shapes together.',
    '# The armoured engine of a train, at one eighth of its size in the game.',
  ],
  parts, mats: MAT, exportIt: process.argv.includes('--export'),
});
