// walker_model.mjs — the shape of stage 3's walker, written as numbers, and the
// writer of its Forma source. Run it to rewrite assets/models/src/walker.forma:
//
//   node tools/walker_model.mjs            write walker.forma
//   node tools/walker_model.mjs --export   ... and export every part's GLB with Forma
//
// A giant on four legs: a faceted hull, a wedge at both ends with its flanks
// cut in towards the belly, hung between knees that stand higher than its back.
// Charcoal, with red armour over the shoulders, the brow and the fronts of the
// legs; a row of amber eyes under the brow and a turret below the chin; a gun
// battery in each flank; on its back a round emitter; long shins with a crest
// rising past each knee, and broad feet with two claws ahead and a heel spur.
//
// It is made at one sixth of its size (SCALE in src/art/walker.js). The hull is
// the very block the rules have (WALKER_HULL and WALKER_CUTS in src/config.js),
// and the legs are as long as the rules say, so that what is
// seen is what is hit. All four legs are alike, the same on both sides, and
// each piece is made about its own joint:
//
//   hull    about its middle, the front at +y
//   turret  the ball under the chin that the sweep is fired from, about its
//           own middle, the barrel along +y
//   hip     the drum the thigh turns in, about the hip, +y away from the hull
//   thigh   from the hip at the origin up to the knee at z = THIGH
//   shin    from the knee at the origin down to the ankle at z = -SHIN
//   foot    standing on z = 0 under the ankle, its claws towards +y
//   core    what shows when the armour over its back splits, about its middle
//   socket  the well in the deck the core stands in, the deck at z = 0
//   petal   one of the torn plates round that, its hinge at the origin and its
//           point up, its outer side towards +y
//
// On the thigh and the shin +y is the outside of the bend at the knee.
// The helpers are tools/model_kit.mjs; x is to the right, y forward, z up.

import { CFG } from '../src/config.js';
import { tube, plate, fin, smooth, prism, box, cyl, ball, rod, mx, both, writeModel } from './model_kit.mjs';

const K = 1 / 6;
const THIGH = CFG.WALKER_THIGH * K, SHIN = CFG.WALKER_SHIN * K, ANKLE = CFG.WALKER_ANKLE * K;

const MAT = {
  char: 'mat("armor_char", color=(0.13,0.13,0.16), metallic=0.6, roughness=0.42)',
  red: 'mat("armor_red", color=(0.5,0.12,0.1), metallic=0.5, roughness=0.42)',
  bone: 'mat("armor_bone", color=(0.6,0.58,0.55), metallic=0.4, roughness=0.4)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  ember: 'mat("glow_ember", color=(2.6,0.85,0.18))',
  eye: 'mat("glow_eye", color=(3.0,1.6,0.5))',
};

const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);

// ---- the hull's block -------------------------------------------------------------
// Its three outlines, in the game's units: from the front (right, up), from
// above (right, forward) and from the side (forward, up).
const [HF, HR, HU] = CFG.WALKER_HULL;
const half = (pts) => [...pts, ...pts.slice().reverse().map(([a, b]) => [-a, b])];
const FRONT = half([[7, HU], [HR, 1], [HR, -1], [6, -HU]]);
const TOP = half([[5, HF], [HR, 11], [HR, -11], [5, -HF]]);
const SIDE = half([[12, HU], [HF, 1], [HF, -2], [12, -HU]]);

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
const block = (g, only = '') => `${prism(sized(FRONT, g), 'front', -3, 3)} | intersect(${prism(sized(TOP, g), 'top', -2, 2)}) | intersect(${prism(sized(SIDE, g), 'side', -3, 3)})${only ? ` | intersect(${only})` : ''}`;
const k = (pts) => pts.map(([a, b]) => [a * K, b * K]);

// A rack of missiles on each of its rear shoulders, leaning outwards: shapes made
// about the rack's own middle, its mouth up, and put there on both sides.
const RACK = [8.1, -5, 5.5], LEAN = 28;
const racked = (...shapes) => shapes.flatMap((q) => [1, -1].map((s) => `${q} | rot(0,${s * LEAN},0) | move(${(s * RACK[0] * K).toFixed(3)},${(RACK[1] * K).toFixed(3)},${(RACK[2] * K).toFixed(3)})`));
const tubes = [-0.8, 0.8].flatMap((a) => [-2.1, 0, 2.1].map((b) => [a * K, b * K]));

{
  const PROUD = 0.35;
  const over = (pts, lo = 1.6, hi = 9) => block(PROUD, prism(k(pts), 'top', lo * K, hi * K));
  part('hull', [
    ['char', [
      block(-0.25),
      // the deck: a long low plate with its corners off, which is stood on
      prism(k([[3.4, 11.4], [5.6, 8.8], [5.6, -6], [4.2, -11.4], [-4.2, -11.4], [-5.6, -6], [-5.6, 8.8], [-3.4, 11.4]]), 'top', 6.4 * K, 7.15 * K, 0.04),
      // a collar round each hip
      ...[1, -1].flatMap((e) => [1, -1].map((s) => `cyl(0.74,0.5, segs=24, axis=x) | rot(0,0,${s * e * 45}) | move(${(s * 8.1 * K).toFixed(3)},${(e * 11.1 * K).toFixed(3)},${(-1 * K).toFixed(3)})`)),
      // the housing of each battery
      mx(fin(k([[3.6, 1.9], [4.4, 0.4], [4.4, -1.6], [3.2, -2.9], [-3.2, -2.9], [-4.4, -1.6], [-4.4, 0.4], [-3.6, 1.9]]), 'side', 9.2 * K, 11.2 * K, 0.06)),
      // the missiles' racks
      ...racked(box(3.5 * K, 6.8 * K, 2.8 * K, [0, 0, 0], 0.05)),
      // the keel, under the belly
      prism(k([[1.6, 7], [2.6, 3], [2.6, -8], [1.2, -11], [-1.2, -11], [-2.6, -8], [-2.6, 3], [-1.6, 7]]), 'top', -8.1 * K, -6.5 * K, 0.06),
    ]],
    ['red', [
      // over the shoulders, two plates a side
      ...both(over([[5.4, 12.6], [8.4, 9.6], [11, 9.6], [11, 1.2], [6.4, 1.2], [6.4, 8]])),
      ...both(over([[6.4, 0.3], [11, 0.3], [11, -9.4], [8.2, -9.4], [5.2, -12.2], [6.4, -6.6]])),
      // the brow, in three
      block(0.5, prism(k([[2.6, 17], [2.1, 12.2], [-2.1, 12.2], [-2.6, 17]]), 'top', 1.5 * K, 9 * K)),
      ...both(block(0.4, prism(k([[3.0, 17], [2.5, 12.2], [4.6, 12.2], [7.4, 14.6], [5.6, 17]]), 'top', 1.5 * K, 9 * K))),
      // along the flank, under the battery
      ...both(block(0.3, prism(k([[7.4, -2], [5.2, -5.4], [-5.2, -5.4], [-7.4, -2]]), 'side', 0, 2))),
    ]],
    ['bone', [
      // two tusks down the brow
      ...both(fin(k([[11.8, 7.6], [15.4, 3.2], [17.6, -1.4], [15.6, 1.4], [12.6, 5.8]]), 'side', 2.55 * K, 2.95 * K, 0.02)),
    ]],
    ['frame', [
      // the slot the eyes are in, and its mirror at the rear for the vents
      box(9.4 * K, 0.5 * K, 2.2 * K, [0, 15.95 * K, -0.5 * K], 0.02),
      box(8 * K, 0.5 * K, 2.4 * K, [0, -15.95 * K, -0.5 * K], 0.02),
      // the emitter on its back, and the seam that will split
      cyl(3.5 * K, 0.9 * K, 'z', [0, -2 * K, 7 * K], 40),
      box(0.5 * K, 9.6 * K, 0.5 * K, [0, 6.4 * K, 7.1 * K], 0.01),
      // pipes and machinery along the belly
      ...both(rod([4.2 * K, 9 * K, -7.1 * K], [4.2 * K, -9 * K, -7.1 * K], 0.5 * K)),
      ...both(box(1.8 * K, 3 * K, 1.2 * K, [[4.2 * K, 5 * K, -7.2 * K], [4.2 * K, -1 * K, -7.2 * K], [4.2 * K, -7 * K, -7.2 * K]], 0.03)),
      // the neck of the turret under the chin
      cyl(1.9 * K, 1.4 * K, 'z', [0, 10.2 * K, -7.5 * K], 28),
      // the guns' mantlets
      ...both(box(0.8 * K, 6 * K, 1.9 * K, [11.2 * K, 0, -0.5 * K], 0.03)),
    ]],
    ['steel', [
      cyl(3.9 * K, 0.4 * K, 'z', [0, -2 * K, 6.95 * K], 40),
      // three barrels a side
      ...both(cyl(0.42 * K, 3.6 * K, 'x', [[12.6 * K, 2 * K, -0.5 * K], [12.6 * K, 0, -0.5 * K], [12.6 * K, -2 * K, -0.5 * K]], 14)),
      ...both(cyl(0.6 * K, 0.7 * K, 'x', [[14.2 * K, 2 * K, -0.5 * K], [14.2 * K, 0, -0.5 * K], [14.2 * K, -2 * K, -0.5 * K]], 14)),
      // the mouths of the racks' tubes
      ...racked(...tubes.map(([a, b]) => cyl(0.68 * K, 0.5 * K, 'z', [a, b, 1.35 * K], 10))),
      // rails along the edge of the deck
      ...both(rod([6.5 * K, 7.6 * K, 7.35 * K], [6.5 * K, -5.2 * K, 7.35 * K], 0.12 * K)),
      ...both(cyl(0.1 * K, 0.6 * K, 'z', [[6.5 * K, 7.6 * K, 7.1 * K], [6.5 * K, 1.2 * K, 7.1 * K], [6.5 * K, -5.2 * K, 7.1 * K]], 8)),
      // the ring the turret turns in
      cyl(2.1 * K, 0.4 * K, 'z', [0, 10.2 * K, -7.2 * K], 28),
      // slats over the vents at the rear
      box(7.6 * K, 0.3 * K, 0.25 * K, [[0, -16.3 * K, 0.1 * K], [0, -16.3 * K, -0.5 * K], [0, -16.3 * K, -1.1 * K]]),
    ]],
    ['eye', [
      // five eyes, the middle one largest
      cyl(0.95 * K, 0.35 * K, 'y', [0, 16.25 * K, -0.5 * K], 24),
      ...both(cyl(0.5 * K, 0.3 * K, 'y', [[2.2 * K, 16.25 * K, -0.5 * K], [3.7 * K, 16.25 * K, -0.5 * K]], 18)),
    ]],
    ['ember', [
      // the emitter's ring, and the seam
      `cyl(${(3.15 * K).toFixed(3)},${(0.3 * K).toFixed(3)}, segs=40, at=(0,${(-2 * K).toFixed(3)},${(7.36 * K).toFixed(3)})) | cut(cyl(${(2.6 * K).toFixed(3)},${(1 * K).toFixed(3)}, segs=40, at=(0,${(-2 * K).toFixed(3)},${(7.36 * K).toFixed(3)})))`,
      box(0.16 * K, 9 * K, 0.12 * K, [0, 6.4 * K, 7.4 * K]),
      // what is in the racks
      ...racked(...tubes.map(([a, b]) => cyl(0.42 * K, 0.1 * K, 'z', [a, b, 1.6 * K], 8))),
      // a strip of lamps along each flank, and on the belly
      ...both(box(0.16 * K, 3.4 * K, 0.35 * K, [[10.04 * K, 7.2 * K, 0], [10.04 * K, -7.2 * K, 0]])),
      box(1.0 * K, 2.4 * K, 0.2 * K, [[0, 3.6 * K, -8.15 * K], [0, -1 * K, -8.15 * K], [0, -5.6 * K, -8.15 * K]]),
      // heat behind the slats
      box(7 * K, 0.1 * K, 1.5 * K, [0, -16.22 * K, -0.5 * K]),
    ]],
  ]);
}

// TURRET: a ball in the neck's ring, and a short wide barrel with a lens in it.
part('turret', [
  ['char', [ball(1.9 * K, [0, 0, 0]), cyl(1.12 * K, 1.0 * K, 'y', [0, 4.0 * K, 0], 24)]],
  ['red', [...both(box(0.35 * K, 2.6 * K, 1.5 * K, [1.25 * K, 1.9 * K, 0], 0.03))]],
  ['steel', [cyl(0.86 * K, 3.2 * K, 'y', [0, 2.6 * K, 0], 24)]],
  ['frame', [cyl(1.98 * K, 0.5 * K, 'x', [0, 0, 0], 32)]],
  ['eye', [cyl(0.78 * K, 0.16 * K, 'y', [0, 4.48 * K, 0], 24)]],
]);

// HIP: the drum the thigh turns in, with a cowl over it.
part('hip', [
  ['frame', [cyl(0.5, 1.02, 'x', [0, 0, 0], 32)]],
  ['char', [`cyl(0.62,0.7, segs=32, axis=x) | intersect(box(1.2,1.6,1.2, at=(0,-0.35,0.35)))`, cyl(0.56, 0.5, 'x', [0, 0, 0], 32)]],
  ['steel', [cyl(0.3, 1.1, 'x', [0, 0, 0], 24)]],
  ['red', [`cyl(0.68,0.34, segs=32, axis=x) | intersect(box(0.5,1.2,0.7, at=(0,-0.2,0.5)))`]],
  ['ember', [cyl(0.12, 1.13, 'x', [0, 0, 0], 16)]],
]);

// THIGH: stout, an armoured spine over its top and two rams along the underside.
{
  const thigh = [
    [0.25, 0, 0.0, 0.3, 0.3, 0.36, 0.32, 0],
    [1.1, 0, 0.05, 0.38, 0.38, 0.48, 0.36, 0.06],
    [2.4, 0, 0.04, 0.34, 0.34, 0.42, 0.32, 0.06],
    [THIGH - 0.25, 0, 0.0, 0.26, 0.26, 0.3, 0.28, 0],
  ];
  const T = { p: 3.4, keelW: 0.6, count: 9, n: 32 };
  part('thigh', [
    ['frame', [
      tube([[-0.1, 0, 0, 0.22, 0.22, 0.22, 0.22, 0], [THIGH, 0, 0, 0.2, 0.2, 0.2, 0.2, 0]], { p: 2.2, count: 2, segs: 24 }),
      cyl(0.36, 0.98, 'x', [0, 0, THIGH], 28),
      ...both(rod([0.19, -0.42, 0.3], [0.19, -0.42, 1.7], 0.1)),
    ]],
    ['steel', [
      cyl(0.2, 1.08, 'x', [0, 0, THIGH], 20),
      ...both(rod([0.19, -0.42, 1.6], [0.17, -0.3, THIGH - 0.35], 0.062)),
      box(0.78, 0.05, 0.1, [[0, 0.05, 0.62], [0, 0.05, THIGH - 0.62]]),
    ]],
    ['char', [tube(thigh, { ...T, capTop: 0.1, capBot: 0.08 })]],
    ['red', [
      plate(thigh, { ...T, grow: 0.06, t: 0.1, view: 'front', a: 0.08, b: 1.2, outline: [[-0.3, 0.6], [0.3, 0.6], [0.38, 1.0], [0.36, 2.2], [0.2, 2.9], [-0.2, 2.9], [-0.36, 2.2], [-0.38, 1.0]] }),
    ]],
    ['ember', [...both(box(0.05, 0.1, 0.9, [0.375, 0.02, 1.75]))]],
  ]);
}

// SHIN: a long blade of a leg from a heavy knee: a crest stands up past the
// knee, a greave runs down the front, a fin trails behind, and it is thinnest
// just over the ankle.
{
  const shin = [
    [-SHIN + 0.2, 0, 0, 0.19, 0.19, 0.2, 0.2, 0],
    [-SHIN + 1.1, 0, 0, 0.24, 0.24, 0.27, 0.27, 0.04],
    [-3.8, 0, 0.03, 0.28, 0.28, 0.34, 0.38, 0.07],
    [-1.8, 0, 0.07, 0.37, 0.37, 0.46, 0.5, 0.09],
    [-0.6, 0, 0.1, 0.42, 0.42, 0.5, 0.4, 0.08],
    [0.25, 0, 0.12, 0.34, 0.34, 0.4, 0.24, 0.04],
  ];
  const S = { p: 3.2, keelW: 0.55, count: 13, n: 32 };
  part('shin', [
    ['frame', [
      tube([[-SHIN, 0, 0, 0.15, 0.15, 0.15, 0.15, 0], [0, 0, 0, 0.2, 0.2, 0.2, 0.2, 0]], { p: 2.2, count: 2, segs: 24 }),
      cyl(0.3, 0.62, 'x', [0, 0, -SHIN], 24),
      ...both(rod([0.2, -0.42, -2.9], [0.2, -0.34, -4.6], 0.085)),
    ]],
    ['steel', [
      ...both(rod([0.2, -0.35, -4.4], [0.16, -0.24, -SHIN + 0.1], 0.05)),
      cyl(0.17, 0.7, 'x', [0, 0, -SHIN], 20),
      cyl(0.25, 0.94, 'x', [0, 0.02, 0], 24),
    ]],
    ['char', [
      tube(shin, { ...S, capTop: 0.12 }),
      // the fin behind the calf
      fin(smooth([[-0.36, -0.7, 'c'], [-0.72, -1.1], [-0.86, -2.2], [-0.62, -3.5, 'c'], [-0.5, -2.8], [-0.4, -2.4, 'c']], 2), 'side', -0.09, 0.09, 0.04),
    ]],
    ['red', [
      // the greave
      plate(shin, { ...S, grow: 0.07, t: 0.11, view: 'front', a: 0.1, b: 1.2, outline: [[-0.36, -0.75], [0.36, -0.75], [0.4, -1.3], [0.3, -3.2], [0, -5.0], [-0.3, -3.2], [-0.4, -1.3]] }),
      // the crest
      fin(smooth([[0.3, -0.7, 'c'], [0.66, -0.5, 'c'], [0.78, 0.2], [0.7, 1.0], [0.42, 1.95, 'c'], [0.4, 1.0], [0.24, 0.35, 'c']], 2), 'side', -0.13, 0.13, 0.05),
    ]],
    ['bone', [fin([[0.62, 0.95], [0.7, 1.0], [0.42, 1.98], [0.4, 1.75]], 'side', -0.075, 0.075, 0.03)]],
    ['ember', [
      ...both(box(0.05, 0.09, 1.5, [0.33, 0.06, -2.7])),
      mx(box(0.04, 0.16, 0.5, [0.14, 0.62, 0.1])),
    ]],
  ]);
}

// FOOT: a broad block under the ankle, two claws ahead, spread, and a spur
// behind. It stands on z = 0.
{
  const F = { axis: 'y', p: 3.2, keelW: 0.6 };
  const body = [
    [-0.56, 0, 0.2, 0.3, 0.3, 0.14, 0.2, 0.02],
    [-0.2, 0, 0.26, 0.46, 0.46, 0.22, 0.26, 0.05],
    [0.2, 0, 0.25, 0.52, 0.52, 0.18, 0.25, 0.05],
    [0.56, 0, 0.2, 0.46, 0.46, 0.1, 0.2, 0.03],
  ];
  const claw = (x0, x1) => tube([
    [0.4, x0, 0.2, 0.22, 0.22, 0.14, 0.2, 0.05],
    [0.85, (x0 + x1) / 2, 0.16, 0.18, 0.18, 0.11, 0.16, 0.05],
    [1.3, x1, 0.05, 0.05, 0.05, 0.03, 0.05, 0.01],
  ], { ...F, count: 7, segs: 28 });
  part('foot', [
    ['char', [
      tube(body, { ...F, count: 9 }),
      fin([[-1.12, 0], [-0.4, 0], [-0.3, 0.42], [-0.62, 0.36], [-1.3, 0.62], [-1.0, 0.24]], 'side', -0.17, 0.17, 0.05),
    ]],
    ['frame', [ball(0.29, [0, 0, ANKLE]), box(1.0, 1.0, 0.08, [0, 0, 0.04], 0.02)]],
    ['red', [
      claw(0.26, 0.5), claw(-0.26, -0.5),
      // a plate over the instep
      plate(body, { ...F, grow: 0.06, t: 0.1, count: 9, view: 'top', a: 0.3, b: 1, outline: [[0.34, 0.5], [0.46, 0.1], [0.3, -0.12], [-0.3, -0.12], [-0.46, 0.1], [-0.34, 0.5]] }),
    ]],
    ['steel', [
      ...both(box(0.16, 0.3, 0.3, [0.3, -0.02, 0.52], 0.04)),
      cyl(0.12, 0.86, 'x', [0, 0, ANKLE], 18),
    ]],
    ['ember', [...both(box(0.05, 0.42, 0.06, [0.515, 0.08, 0.2]))]],
  ]);
}

// CORE: a burning ball in a cage of three rings, and a cap top and bottom that
// the rings meet in. As big as the rules have it (WALKER_CORE_SIZE).
{
  const R = CFG.WALKER_CORE_SIZE * K, n = (v) => v.toFixed(3);
  const ring = (axis, r, t, w) => `cyl(${n(r)},${n(w)}, segs=40, axis=${axis}) | cut(cyl(${n(r - t)},${n(w + 0.1)}, segs=40, axis=${axis}))`;
  part('core', [
    ['ember', [ball(R * 0.86, [0, 0, 0])]],
    ['frame', [ring('x', R, 0.07, 0.11), ring('y', R, 0.07, 0.11)]],
    ['steel', [ring('z', R * 1.03, 0.08, 0.07), cyl(R * 0.42, 0.09, 'z', [[0, 0, R * 0.93], [0, 0, -R * 0.93]], 24)]],
    ['eye', [cyl(R * 0.2, 0.05, 'z', [0, 0, R * 1.04], 20)]],
  ]);
}

// SOCKET: a dark well let into the deck, with a lit lip.
{
  const R = (CFG.WALKER_CORE_SIZE + 0.45) * K, n = (v) => v.toFixed(3);
  const ring = (r, t, lo, hi) => `cyl(${n(r)},${n(hi - lo)}, segs=40, at=(0,0,${n((lo + hi) / 2)})) | cut(cyl(${n(r - t)},${n(hi - lo + 0.1)}, segs=40, at=(0,0,${n((lo + hi) / 2)})))`;
  part('socket', [
    ['frame', [cyl(R, 0.04, 'z', [0, 0, 0.02], 40), ring(R + 0.16, 0.16, -0.02, 0.075)]],
    ['steel', [...[0, 60, 120].map((a) => `box(${n(2 * R + 0.34)},0.1,0.12, at=(0,0,0.03)) | rot(0,0,${a}) | cut(cyl(${n(R)},0.4, segs=40))`)]],
    ['ember', [ring(R + 0.02, 0.035, 0.03, 0.085)]],
  ]);
}

// PETAL: a plate of the deck, torn to a point and bent back.
part('petal', [
  ['char', [fin([[-0.27, 0], [0.27, 0], [0.3, 0.16], [0.2, 0.3], [0.17, 0.46], [0.03, 0.62], [-0.06, 0.47], [-0.15, 0.42], [-0.29, 0.19]], 'front', -0.035, 0.03, 0.015)]],
  ['red', [fin([[-0.2, 0.05], [0.2, 0.05], [0.22, 0.15], [0.13, 0.28], [0.1, 0.4], [0.03, 0.5], [-0.05, 0.4], [-0.2, 0.18]], 'front', 0.025, 0.05, 0.01)]],
  ['steel', [box(0.5, 0.07, 0.07, [0, 0, 0])]],
  ['ember', [fin([[-0.17, 0.02], [0.17, 0.02], [0.02, 0.3]], 'front', -0.045, -0.03, 0)]],
]);

process.exitCode = writeModel({
  model: 'walker',
  header: [
    '# walker.forma - WRITTEN BY tools/walker_model.mjs. Do not edit by hand: change',
    '# the shapes there and run it again. Each shape is a part of its own, named',
    '# <part>_<paint>_<n>; a model part is all of its shapes together.',
    '# A giant four-legged walker, at one sixth of its size in the game.',
  ],
  parts, mats: MAT, exportIt: process.argv.includes('--export'),
});
