// battlecar_model.mjs — the shape of stage 5's battle car, written as numbers,
// and the writer of its Forma source. Run it to rewrite
// assets/models/src/battlecar.forma:
//
//   node tools/battlecar_model.mjs            write battlecar.forma
//   node tools/battlecar_model.mjs --export   ... and export every part's GLB with Forma
//
// The armoured car half-way up the enemy's train: three cars long, a long
// hull in charcoal with red armour along its upper sides, sloped at the ends,
// on six bogies under skirts. A gun tower stands at each end of its roof,
// each with a turret of twin guns on top, and between them a lattice mast
// with the beam's head on it.
//
// It is made at one eighth of its size (SCALE in src/art/battlecar.js), and
// its sizes are the rules' (CAR_* in src/config.js), so that what is seen is
// what is hit. Each piece is made about its own joint:
//
//   hull    about its middle along it, on the rails (z = 0), the front at +y
//   wheel   about its axle, along x
//   tower   standing on the roof (z = 0), about its middle
//   turret  the house on a tower's top, about the point its guns turn on
//   guns    the twin guns, about the same point, their muzzles CAR_MUZZLE along +y
//   mast    standing on the roof
//   head    the beam's head, about the point it turns on, its lens along +y
//   stump   what is left of a tower, standing on the roof
//   stub    what is left of the mast
//
// The helpers are tools/model_kit.mjs; x is to the right, y forward, z up.

import { CFG } from '../src/config.js';
import { prism, box, cyl, rod, both, writeModel } from './model_kit.mjs';

const K = 1 / 8;
const LONG = CFG.CAR_LONG, HALF = LONG / 2, W = CFG.CAR_HALF, ROOF = CFG.CAR_ROOF;
const [THS, THX, TH] = CFG.CAR_TOWER, [MHS, MHX, MH] = CFG.CAR_MAST_SIZE;
// Where the bogies are along it, from its middle, and how big the wheels are
// (src/art/battlecar.js puts them there too).
export const BOGIES = [-64, -42, -14, 14, 42, 64], AXLE = 1.9, WHEEL_R = 1.15, WHEEL_IN = W - 1.3;
const MUZZLE = CFG.CAR_MUZZLE;
const DECK = 3.0;                // the top of the underframe: the hull's body from here up

const MAT = {
  char: 'mat("armor_char", color=(0.13,0.13,0.16), metallic=0.6, roughness=0.42)',
  red: 'mat("armor_red", color=(0.5,0.12,0.1), metallic=0.5, roughness=0.42)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  burnt: 'mat("frame_burnt", color=(0.05,0.045,0.045), metallic=0.4, roughness=0.8)',
  ember: 'mat("glow_ember", color=(2.6,0.85,0.18))',
  eye: 'mat("glow_eye", color=(3.0,1.6,0.5))',
  lamp: 'mat("glow_lamp", color=(3.0,2.6,2.0))',
};

const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);
const k = (pts) => pts.map(([a, b]) => [a * K, b * K]);
const at = (q) => (Array.isArray(q[0]) ? q.map((r) => r.map((v) => v * K)) : q.map((v) => v * K));
const bx = (sx, sy, sz, q, bevel = 0, ops = '') => box(sx * K, sy * K, sz * K, at(q), bevel * K, ops);
const cy = (r, h, axis, q, segs = 16) => cyl(r * K, h * K, axis, at(q), segs);
const rd = (a, b, r) => rod(a.map((v) => v * K), b.map((v) => v * K), r * K);
// A block from the front (x, z) and from the side (y, z), each outline g bigger
// all round, kept between z0 and z1 if given.
const grown = (pts, g) => pts.map(([a, b]) => [a + Math.sign(a) * g, b + (b > 0.01 ? g : -g)]);
const block = (front, side, g = 0, z0 = -1e3, z1 = 1e3) => {
  const f = grown(front, g).map(([x, z]) => [x, Math.min(z1, Math.max(z0, z))]), s = grown(side, g).map(([y, z]) => [y, Math.min(z1, Math.max(z0, z))]);
  return `${prism(k(f), 'front', -1e3 * K, 1e3 * K)} | intersect(${prism(k(s), 'side', -1e3 * K, 1e3 * K)})`;
};

// ---- the hull ------------------------------------------------------------------
{
  // Across it: straight sides up to the armour, which slopes in to the roof.
  const FRONT = [[-W, DECK], [W, DECK], [W, 6.2], [W - 1.0, ROOF], [-(W - 1.0), ROOF], [-W, 6.2]];
  // Along it: its ends slope back to the roof.
  const SIDE = [[-HALF, DECK], [HALF, DECK], [HALF, 5.8], [HALF - 2.8, ROOF], [-(HALF - 2.8), ROOF], [-HALF, 5.8]];
  const BAND = (z0, z1) => prism(k([[-W - 1, z0], [W + 1, z0], [W + 1, z1], [-W - 1, z1]]), 'front', -HALF * K, HALF * K);
  part('hull', [
    ['char', [
      block(FRONT, SIDE),
      // the skirts over the bogies
      ...both(bx(0.45, LONG - 8, 1.8, [W - 0.25, 0, 2.2], 0.08)),
      // hatches on the roof between the towers and the mast
      bx(2.6, 3.2, 0.3, [[0, -28, ROOF + 0.15], [0, 28, ROOF + 0.15], [0, -60, ROOF + 0.15], [0, 60, ROOF + 0.15]], 0.08),
    ]],
    ['red', [
      // the armour along its upper sides, the length of it
      `${block(FRONT, SIDE, 0.18)} | intersect(${BAND(6.0, 7.7)})`,
      // a band low on its sides
      `${block(FRONT, SIDE, 0.12)} | intersect(${BAND(4.2, 4.9)})`,
      // and its ends
      ...[-1, 1].map((e) => `${block(FRONT, SIDE, 0.22)} | intersect(${prism(k([[e * (HALF - 3.6), 0], [e * (HALF + 2), 0], [e * (HALF + 2), 20], [e * (HALF - 3.6), 20]]), 'side', -20 * K, 20 * K)})`),
    ]],
    ['frame', [
      // the underframe, the bogies' frames, and the coupling at each end
      bx(2 * (W - 0.9), LONG - 3, 0.9, [0, 0, DECK - 0.45], 0.08),
      bx(2 * (WHEEL_IN - 0.4), 5.6, 1.2, BOGIES.map((f) => [0, f, 1.35]), 0.1),
      ...[-1, 1].map((e) => bx(1.6, 2.4, 1.4, [0, e * (HALF + 1.0), 2.4], 0.1)),
      // ribs down its sides, between the bands
      ...both(bx(0.24, 0.7, 1.2, Array.from({ length: 24 }, (_, i) => [W + 0.08, -HALF + 4 + i * 6.12, 5.5]))),
      // a firing port in the armour every so often
      ...both(bx(0.3, 1.6, 0.5, Array.from({ length: 8 }, (_, i) => [W - 0.42, -HALF + 12 + i * 18, 7.0]))),
    ]],
    ['steel', [
      // rails along the roof's edges, and their posts
      ...both(rd([W - 1.3, -HALF + 3, ROOF + 0.9], [W - 1.3, HALF - 3, ROOF + 0.9], 0.1)),
      ...both(cy(0.09, 0.9, 'z', Array.from({ length: 16 }, (_, i) => [W - 1.3, -HALF + 3 + i * 9.6, ROOF + 0.45]), 6)),
      // buffers at the ends
      ...both(cy(0.4, 1.0, 'y', [[1.8, -HALF - 0.5, 2.6], [1.8, HALF + 0.5, 2.6]], 12)),
    ]],
    ['ember', [
      // lamps along the roof's edges
      ...both(bx(0.2, 1.0, 0.2, Array.from({ length: 10 }, (_, i) => [W - 0.95, -HALF + 6 + i * 15.3, ROOF + 0.12]))),
      // a lamp at each corner low down, and in each firing port
      ...both(bx(0.2, 0.5, 0.5, [[W + 0.05, -HALF + 0.6, 5.2], [W + 0.05, HALF - 0.6, 5.2]])),
      ...both(bx(0.1, 1.2, 0.25, Array.from({ length: 8 }, (_, i) => [W - 0.25, -HALF + 12 + i * 18, 7.0]))),
    ]],
  ]);
}

// WHEEL: a disc with a rim, about its axle.
part('wheel', [
  ['frame', [cy(WHEEL_R, 0.5, 'x', [0, 0, 0], 24)]],
  ['steel', [cy(WHEEL_R + 0.1, 0.22, 'x', [0.15, 0, 0], 24), cy(0.4, 0.7, 'x', [0, 0, 0], 12), bx(0.6, 2 * WHEEL_R - 0.3, 0.4, [0.08, 0, 0])]],
]);

// TOWER: an armoured block on the roof, its faces sloping in to its top, red
// armour round its shoulders, slits to see out of, the turret's ring on top.
{
  const FRONT = [[-THX, 0], [THX, 0], [THX, 6.4], [THX - 0.9, TH], [-(THX - 0.9), TH], [-THX, 6.4]];
  const SIDE = [[-THS, 0], [THS, 0], [THS, 6.8], [THS - 0.9, TH], [-(THS - 0.9), TH], [-THS, 6.8]];
  const BAND = (z0, z1) => prism(k([[-20, z0], [20, z0], [20, z1], [-20, z1]]), 'front', -20 * K, 20 * K);
  part('tower', [
    ['char', [block(FRONT, SIDE), bx(2 * THX + 0.4, 2 * THS + 0.4, 0.6, [0, 0, 0.3], 0.1)]],
    ['red', [`${block(FRONT, SIDE, 0.2)} | intersect(${BAND(5.6, 8.6)})`]],
    ['frame', [
      cy(3.1, 0.4, 'z', [0, 0, TH + 0.2], 32),
      // ribs up its faces
      ...both(bx(0.24, 0.6, 5.2, [[THX + 0.06, -2.6, 3.0], [THX + 0.06, 2.6, 3.0]])),
      bx(0.6, 0.24, 5.2, [[-2.2, THS + 0.06, 3.0], [2.2, THS + 0.06, 3.0], [-2.2, -THS - 0.06, 3.0], [2.2, -THS - 0.06, 3.0]]),
    ]],
    ['steel', [cy(2.8, 0.5, 'z', [0, 0, TH + 0.35], 32)]],
    ['eye', [
      // slits to see out of, on every face
      ...both(bx(0.2, 3.4, 0.3, [THX - 0.55, 0, 7.6])),
      bx(3.0, 0.2, 0.3, [[0, THS - 0.55, 7.9], [0, -THS + 0.55, 7.9]]),
    ]],
    ['ember', [...both(bx(0.2, 0.4, 0.4, [[THX + 0.05, -THS + 0.5, 1.6], [THX + 0.05, THS - 0.5, 1.6]]))]],
  ]);
}

// TURRET: a squat house on the tower's top, about the point its guns turn on
// (1 over the top), its mantlet towards +y.
part('turret', [
  ['char', [
    prism(k([[-2.6, -0.8], [2.6, -0.8], [2.6, 0.6], [1.8, 1.5], [-1.8, 1.5], [-2.6, 0.6]]), 'front', -2.4 * K, 2.2 * K, 0.06),
    bx(3.4, 0.8, 2.0, [0, 2.2, 0.2], 0.15),
  ]],
  ['red', [bx(5.4, 1.6, 0.5, [0, -1.2, 0.7], 0.1)]],
  ['frame', [cy(2.7, 0.3, 'z', [0, 0, -0.85], 28), cy(0.7, 4.2, 'x', [0, 2.2, 0], 16)]],
  ['ember', [bx(0.6, 0.15, 0.3, [[-1.6, -2.45, 0.6], [1.6, -2.45, 0.6]])]],
]);

// GUNS: two barrels side by side, their breeches in the mantlet.
part('guns', [
  ['frame', [bx(2.8, 1.4, 1.2, [0, 1.6, 0], 0.1)]],
  ['steel', [cy(0.28, MUZZLE - 1.4, 'y', [[-0.8, (MUZZLE + 1.4) / 2, 0], [0.8, (MUZZLE + 1.4) / 2, 0]], 14)]],
  ['char', [cy(0.4, 0.5, 'y', [[-0.8, MUZZLE - 0.35, 0], [0.8, MUZZLE - 0.35, 0]], 14)]],
  ['ember', [cy(0.2, 0.06, 'y', [[-0.8, MUZZLE + 0.01, 0], [0.8, MUZZLE + 0.01, 0]], 12)]],
]);

// MAST: a lattice pylon, four posts leaning in, braced, round a core, with a
// platform on top for the head.
{
  const B = MHX - 0.15, T = 0.75, posts = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const post = (sx, sy, z) => { const w = B + (T - B) * (z / MH); return [sx * w, sy * w, z]; };
  const braces = [];
  for (let z = 0; z < MH - 1; z += 2.5) {
    for (const [a, b] of [[[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]], [[-1, 1], [1, 1]]]) {
      braces.push(rd(post(a[0], a[1], z), post(b[0], b[1], z + 2.5), 0.07));
    }
  }
  part('mast', [
    ['char', [cy(0.55, MH, 'z', [0, 0, MH / 2], 14), bx(2 * MHX, 2 * MHS, 0.8, [0, 0, 0.4], 0.1), bx(2.4, 2.4, 0.4, [0, 0, MH - 0.2], 0.08)]],
    ['steel', [...posts.map(([sx, sy]) => rd(post(sx, sy, 0), post(sx, sy, MH - 0.3), 0.13)), ...braces]],
    ['red', [cy(0.62, 1.2, 'z', [[0, 0, 4.5], [0, 0, 10.5]], 14)]],
    ['ember', [bx(0.2, 0.2, 0.2, posts.map(([sx, sy]) => post(sx * 1.1, sy * 1.1, MH - 0.6)))]],
  ]);
}

// HEAD: the beam's head, a housing round a lens, about the point it turns on.
part('head', [
  ['char', [`sphere(${(1.0 * K).toFixed(4)}) | scale(1.1,1.4,1)`, bx(2.6, 0.9, 0.9, [0, -0.8, 0], 0.1)]],
  ['red', [cy(0.95, 0.5, 'y', [0, 0.65, 0], 20)]],
  ['frame', [cy(0.4, 1.0, 'x', [0, 0, 0], 12), cy(0.75, 0.4, 'y', [0, 1.1, 0], 20)]],
  ['eye', [cy(0.55, 0.1, 'y', [0, 1.33, 0], 20)]],
]);

// STUMP: what is left of a tower once it is destroyed, broken off ragged.
{
  const top = CFG.CAR_STUMP;
  const RAGGED = [[-THS, 0], [THS, 0], [THS, top - 0.3], [3.0, top + 0.5], [1.2, top - 0.6], [-0.8, top + 0.2], [-2.6, top - 0.4], [-THS, top + 0.3]];
  part('stump', [
    ['burnt', [`${prism(k(RAGGED), 'side', -THX * K, THX * K)} | intersect(${prism(k([[-THX, 0], [THX, 0], [THX, top + 1], [-THX, top + 1]]), 'front', -THS * K, THS * K)})`]],
    ['frame', [bx(0.3, 0.3, 1.6, [[2.4, 1.6, top + 0.4], [-2.8, -2.2, top + 0.2], [1.0, -3.4, top]])]],
    ['ember', [bx(1.4, 1.0, 0.1, [[-1.2, 1.0, top - 0.5], [2.0, -1.8, top - 0.2]])]],
  ]);
}
// STUB: what is left of the mast.
part('stub', [
  ['burnt', [prism(k([[-MHS, 0], [MHS, 0], [MHS, 1.8], [0.4, 2.6], [-0.5, 1.6], [-MHS, 2.2]]), 'side', -MHX * K, MHX * K)]],
  ['steel', [rd([1.2, 1.2, 0], [0.9, 1.3, 3.6], 0.13), rd([-1.2, -1.2, 0], [-1.0, -1.4, 2.8], 0.13)]],
  ['ember', [bx(1.0, 1.0, 0.1, [0, 0, 1.7])]],
]);

if (process.argv[1] && process.argv[1].endsWith('battlecar_model.mjs')) {
  process.exitCode = writeModel({
    model: 'battlecar',
    header: [
      '# battlecar.forma - WRITTEN BY tools/battlecar_model.mjs. Do not edit by hand:',
      '# change the shapes there and run it again. Each shape is a part of its own,',
      '# named <part>_<paint>_<n>; a model part is all of its shapes together.',
      '# The battle car of an armoured train, at one eighth of its size in the game.',
    ],
    parts, mats: MAT, exportIt: process.argv.includes('--export'),
  });
}
