// lancer_model.mjs — the shape of stage 3's lancer, written as numbers, and the
// writer of its Forma source. Run it to rewrite assets/models/src/lancer.forma:
//
//   node tools/lancer_model.mjs            write lancer.forma
//   node tools/lancer_model.mjs --export   ... and export every part's GLB with Forma
//
// A ground machine a little smaller than the mech: braced on two legs, one
// before and one behind, on real feet; hunched, under a low helm with one
// lamp across it and a crest swept back; and a pike along its right side, held
// in both hands. Charcoal and red, as the enemy's machines are, the crest and
// the pike's head pale, its lamps amber. For a roadblock it has a shield
// taller than it is, which locks with the next one's at both edges.
//
// It is made at its own size in the game, its front at +y, in pieces that
// src/art/lancer.js puts together:
//
//   legs    with the pelvis, standing on z = 0
//   torso   with the head and both arms, about the waist, which is WAIST up
//   pike    along y, about where the right hand holds it, GRIP from the waist
//   shield  standing on z = 0, its face at +y
//
// The helpers are tools/model_kit.mjs; x is to the right, y forward, z up.

import { tube, plate, fin, smooth, box, cyl, rod, mx, both, writeModel } from './model_kit.mjs';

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
// Many are drawn at once, so its shells are made of fewer pieces than the mechs'.
const shell = (keys, o = {}) => tube(keys, { n: 18, segs: 20, count: 5, p: 3, ...o });
// A joint: a ball, but a coarse one.
const ball = (r, at) => `revolve([${[-1, -0.7, 0, 0.7, 1].map((c) => `(${(r * Math.sqrt(Math.max(0, 1 - c * c))).toFixed(3)},${(r * c).toFixed(3)})`).join(',')}], segs=12) | move(${at.join(',')})`;
const skin = (keys, o) => plate(keys, { n: 20, segs: 20, count: 5, p: 3, ...o });

// LEGS. The left is forward, its knee bent over its foot; the right is behind.
{
  const thighL = [[1.72, -0.32, 0.02, 0.2, 0.2, 0.24, 0.24], [1.42, -0.42, 0.28, 0.23, 0.2, 0.3, 0.26, 0.04], [1.1, -0.5, 0.56, 0.17, 0.17, 0.22, 0.22, 0.02]];
  const shinL = [[1.2, -0.5, 0.6, 0.15, 0.15, 0.18, 0.18, 0.04], [0.8, -0.53, 0.54, 0.2, 0.2, 0.22, 0.28, 0.08], [0.26, -0.54, 0.42, 0.11, 0.11, 0.13, 0.15, 0.02]];
  const thighR = [[1.72, 0.32, -0.02, 0.2, 0.2, 0.24, 0.24], [1.4, 0.46, -0.06, 0.2, 0.23, 0.28, 0.28, 0.04], [1.08, 0.56, -0.12, 0.17, 0.17, 0.2, 0.22, 0.02]];
  const shinR = [[1.2, 0.56, -0.1, 0.15, 0.15, 0.18, 0.18, 0.04], [0.76, 0.62, -0.48, 0.2, 0.2, 0.24, 0.28, 0.08], [0.26, 0.66, -0.84, 0.11, 0.11, 0.14, 0.15, 0.02]];
  // A foot about its own ankle: a heel, a broad sole, two toes.
  const foot = (x, y) => [
    shell([[y - 0.34, x, 0.13, 0.09, 0.09, 0.1, 0.12], [y, x, 0.18, 0.17, 0.17, 0.16, 0.17], [y + 0.34, x, 0.14, 0.2, 0.2, 0.12, 0.13]], { axis: 'y', p: 3.4, capBot: 0.04 }),
    ...[-0.11, 0.11].map((d) => shell([[y + 0.3, x + d, 0.12, 0.095, 0.095, 0.1, 0.11], [y + 0.56, x + d * 1.2, 0.09, 0.085, 0.085, 0.07, 0.08], [y + 0.78, x + d * 1.35, 0.045, 0.04, 0.04, 0.035, 0.04]], { axis: 'y', p: 3.2, count: 3, n: 14, segs: 14 })),
  ];
  part('legs', [
    ['char', [
      shell([[1.52, 0, 0, 0.22, 0.22, 0.18, 0.18], [1.72, 0, 0.02, 0.36, 0.36, 0.28, 0.26, 0.04], [1.88, 0, 0.02, 0.3, 0.3, 0.24, 0.22]], { p: 3.4 }),
      shell(thighL), shell(thighR), shell(shinL), shell(shinR), ...foot(-0.54, 0.42), ...foot(0.66, -0.84),
    ]],
    ['red', [
      skin(shinL, { grow: 0.03, t: 0.05, view: 'front', a: 0.5, b: 1.1, outline: [[-0.53, 1.18], [-0.36, 1.02], [-0.4, 0.5], [-0.54, 0.34], [-0.68, 0.5], [-0.7, 1.02]] }),
      skin(shinR, { grow: 0.03, t: 0.05, view: 'front', a: -0.55, b: 0.3, outline: [[0.6, 1.18], [0.78, 1.0], [0.82, 0.62], [0.64, 0.5], [0.46, 0.62], [0.42, 1.0]] }),
      // a guard down the front of the pelvis, and one over each hip
      fin([[-0.17, 1.84], [0.17, 1.84], [0.13, 1.5], [0, 1.22], [-0.13, 1.5]], 'front', 0.27, 0.34, 0.02),
      ...[-1, 1].map((e) => fin(smooth([[-0.24, 1.86, 'c'], [0.22, 1.86, 'c'], [0.26, 1.6], [0.02, 1.2, 'c'], [-0.22, 1.56]], 2), 'side', ...(e > 0 ? [0.56, 0.62] : [-0.62, -0.56]), 0.02)),
    ]],
    ['bone', [
      // a spike at each knee
      fin([[0.66, 1.02], [0.9, 1.2], [0.74, 1.52], [0.64, 1.28]], 'side', -0.56, -0.46, 0.02),
      fin([[0.0, 1.02], [0.22, 1.18], [0.06, 1.46], [-0.04, 1.26]], 'side', 0.53, 0.63, 0.02),
    ]],
    ['frame', [
      ball(0.17, [-0.5, 0.56, 1.14]), ball(0.17, [0.56, -0.12, 1.14]), ball(0.11, [-0.54, 0.42, 0.26]), ball(0.11, [0.66, -0.84, 0.26]),
      cyl(0.15, 0.9, 'x', [0, 0, 1.66], 16), cyl(0.18, 0.2, 'z', [0, 0, 1.94], 18),
    ]],
    ['steel', [rod([-0.42, 0.14, 1.3], [-0.5, 0.36, 0.72], 0.035), rod([0.5, -0.34, 1.3], [0.62, -0.72, 0.66], 0.035)]],
    ['ember', [box(0.025, 0.2, 0.05, [[-0.745, 0.52, 0.8], [0.825, -0.46, 0.8]])]],
  ]);
}

// TORSO: hunched, leaning into it. The arms reach the pike at its right hip.
{
  const chest = [[0.02, 0, 0.0, 0.24, 0.24, 0.2, 0.2], [0.34, 0, 0.08, 0.4, 0.4, 0.3, 0.26, 0.04], [0.72, 0, 0.17, 0.6, 0.6, 0.4, 0.36, 0.1], [0.98, 0, 0.14, 0.46, 0.46, 0.28, 0.36, 0.05]];
  const pack = [[0.3, 0, -0.22, 0.2, 0.2, 0.14, 0.14], [0.66, 0, -0.26, 0.34, 0.34, 0.16, 0.26, 0.02], [1.04, 0, -0.2, 0.24, 0.24, 0.14, 0.2]];
  const helm = [[-0.22, 0, 1.2, 0.1, 0.1, 0.09, 0.1], [0.02, 0, 1.22, 0.2, 0.2, 0.17, 0.17, 0.05], [0.3, 0, 1.17, 0.17, 0.17, 0.13, 0.14, 0.04], [0.56, 0, 1.07, 0.04, 0.04, 0.04, 0.05, 0.01]];
  const H = { axis: 'y', p: 2.6, keelW: 0.6 };
  // an arm through its shoulder, elbow and fist
  const arm = (a, b, c) => {
    const at = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    return { frame: [rod(a, b, 0.1), ball(0.14, b), rod(b, c, 0.085)], char: [rod(at(a, b, 0.2), at(a, b, 0.8), 0.15), rod(at(b, c, 0.22), at(b, c, 0.78), 0.155)], red: [rod(at(b, c, 0.34), at(b, c, 0.66), 0.175)], fist: ball(0.15, c) };
  };
  const right = arm([0.72, 0.1, 0.82], [0.86, -0.42, 0.42], [0.5, 0.06, 0.3]), left = arm([-0.7, 0.12, 0.82], [-0.5, 0.62, 0.36], [0.42, 1.02, 0.3]);
  part('torso', [
    ['char', [
      shell(chest, { capTop: 0.08, keelW: 0.7, count: 7 }), shell(pack, { spine: 0.06, capTop: 0.05, capBot: 0.04 }), shell(helm, { ...H, count: 6, capBot: 0.04 }),
      mx(shell([[0.5, 0, 0.86, 0.22, 0.2, 0.22, 0.2, 0.04], [0.78, 0.02, 0.9, 0.3, 0.28, 0.28, 0.24, 0.07], [1.0, 0.02, 0.84, 0.22, 0.2, 0.2, 0.26, 0.04]], { axis: 'x' })),
      ...right.char, ...left.char,
    ]],
    ['red', [
      ...both(skin(chest, { grow: 0.03, t: 0.05, count: 7, keelW: 0.7, view: 'front', a: 0.1, b: 1, outline: [[0.04, 0.3], [0.3, 0.42], [0.56, 0.7], [0.4, 0.98], [0.06, 0.9]] })),
      // a fin over each shoulder, the left the bigger: that is the side it turns to what comes
      fin(smooth([[-0.36, 0.62, 'c'], [-0.5, 1.0], [-0.34, 1.42, 'c'], [0.1, 1.24], [0.4, 0.9, 'c'], [0.2, 0.5], [-0.1, 0.36, 'c']], 2), 'side', -1.1, -1.02, 0.025),
      fin(smooth([[-0.3, 0.7, 'c'], [-0.34, 1.0], [-0.12, 1.22, 'c'], [0.28, 0.96, 'c'], [0.14, 0.62]], 2), 'side', 1.02, 1.1, 0.025),
      skin(helm, { ...H, count: 6, grow: 0.025, t: 0.05, view: 'top', a: 1.2, b: 1.6, outline: [[0, 0.5], [0.13, 0.26], [0.21, 0.0], [0.14, -0.24], [-0.14, -0.24], [-0.21, 0.0], [-0.13, 0.26]] }),
      ...right.red, ...left.red,
    ]],
    ['bone', [
      // the crest
      fin(smooth([[0.34, 1.28, 'c'], [0.12, 1.56], [-0.3, 1.86], [-0.78, 1.96, 'c'], [-0.38, 1.6], [-0.14, 1.34, 'c']], 2), 'side', -0.03, 0.03, 0.018),
    ]],
    ['frame', [
      shell([[-0.12, 0, 0, 0.17, 0.17, 0.15, 0.15], [0.2, 0, 0.04, 0.22, 0.22, 0.19, 0.18]], { count: 3 }),
      cyl(0.12, 0.34, 'z', [0, 0.06, 1.08], 14), cyl(0.15, 1.5, 'x', [0, 0.12, 0.84], 16),
      // the dark slot the lamp is in
      skin(helm, { ...H, count: 6, grow: 0.008, t: 0.03, view: 'side', a: -0.3, b: 0.3, outline: [[0.06, 1.1], [0.56, 1.0], [0.58, 1.12], [0.06, 1.2]] }),
      ...right.frame, ...left.frame, right.fist, left.fist,
      ...both(cyl(0.08, 0.22, 'y', [0.17, -0.52, 0.52], 14)),
    ]],
    ['steel', [cyl(0.13, 0.05, 'x', [[0.9, -0.42, 0.42], [-0.6, 0.62, 0.36]], 14)]],
    ['eye', [
      skin(helm, { ...H, count: 6, grow: 0.02, t: 0.03, view: 'side', a: -0.3, b: 0.3, outline: [[0.12, 1.135], [0.52, 1.05], [0.53, 1.085], [0.12, 1.175]] }),
    ]],
    ['ember', [...both(box(0.04, 0.04, 0.2, [0.3, 0.5, 0.56])), ...both(cyl(0.055, 0.03, 'y', [0.17, -0.635, 0.52], 12))]],
  ]);
}

// PIKE: a shaft, a long leaf of a blade lit along its edges, and a weight behind.
{
  const leaf = [[0, 4.1], [0.17, 3.35], [0.2, 2.95], [0.09, 2.55], [-0.09, 2.55], [-0.2, 2.95], [-0.17, 3.35]];
  part('pike', [
    ['frame', [cyl(0.065, 4.2, 'y', [0, 0.5, 0], 12)]],
    ['steel', [cyl(0.1, 0.16, 'y', [[0, 2.5, 0], [0, 1.5, 0], [0, 0.52, 0], [0, -0.5, 0]], 14)]],
    ['char', [shell([[-1.9, 0, 0, 0.03, 0.03, 0.03, 0.03], [-1.6, 0, 0, 0.12, 0.12, 0.12, 0.12], [-1.25, 0, 0, 0.09, 0.09, 0.09, 0.09]], { axis: 'y', p: 2.4, n: 12, segs: 12, count: 3 })]],
    ['red', [shell([[2.1, 0, 0, 0.08, 0.08, 0.08, 0.08], [2.42, 0, 0, 0.15, 0.15, 0.15, 0.15], [2.62, 0, 0, 0.1, 0.1, 0.1, 0.1]], { axis: 'y', p: 2.6, n: 12, segs: 12, count: 3 })]],
    ['bone', [fin(leaf.map(([x, y]) => [x * 0.72, 2.55 + (y - 2.55) * 0.93]), 'top', -0.045, 0.045, 0.03)]],
    ['ember', [fin(leaf, 'top', -0.02, 0.02, 0)]],
  ]);
}

// SHIELD: one leaf of a wall. Its two edges are stepped, so that it locks with
// the next; three lamps are let into its face, and it stands on two spikes.
{
  const W = 2.12, slab = [[-W, 0.35], [-1.5, 0.05], [1.5, 0.05], [W, 0.35], [W, 5.7], [1.35, 6.05], [0.6, 6.05], [0, 6.35], [-0.6, 6.05], [-1.35, 6.05], [-W, 5.7]];
  part('shield', [
    ['char', [
      fin(slab, 'front', -0.1, 0.12, 0.05),
      // the ribs down it
      ...both(fin([[1.5, 0.5], [1.85, 0.8], [1.85, 5.3], [1.5, 5.6], [1.32, 5.3], [1.32, 0.8]], 'front', 0.1, 0.26, 0.05)),
    ]],
    ['red', [
      fin([[0, 5.85], [0.95, 5.4], [1.08, 3.9], [0.6, 3.55], [-0.6, 3.55], [-1.08, 3.9], [-0.95, 5.4]], 'front', 0.1, 0.3, 0.07),
      fin([[0.6, 3.25], [1.08, 2.9], [0.95, 1.3], [0, 0.55], [-0.95, 1.3], [-1.08, 2.9], [-0.6, 3.25]], 'front', 0.1, 0.3, 0.07),
    ]],
    ['bone', [fin([[0, 5.5], [0.2, 4.6], [0.13, 2.1], [0, 1.2], [-0.13, 2.1], [-0.2, 4.6]], 'front', 0.28, 0.4, 0.04)]],
    ['frame', [
      box(2.3, 0.22, 0.2, [0, 0.14, 3.4], 0.03),
      box(0.3, 0.3, 4.6, [[0.8, -0.2, 2.9], [-0.8, -0.2, 2.9]], 0.04), box(1.9, 0.22, 0.24, [[0, -0.24, 2.2], [0, -0.24, 3.9]], 0.04),
      // what locks it to the next
      box(0.34, 0.34, 0.5, [[2.1, 0.02, 1.3], [2.1, 0.02, 3.4], [2.1, 0.02, 5.1]], 0.05),
      ...both(fin([[1.0, 0.4], [1.3, 0.4], [1.15, -0.35]], 'front', -0.12, 0.1, 0.02)),
    ]],
    ['steel', [cyl(0.1, 0.4, 'y', [[2.1, 0.02, 1.3], [2.1, 0.02, 3.4], [2.1, 0.02, 5.1]], 12)]],
    ['ember', [...both(box(0.09, 0.05, 1.5, [1.585, 0.27, 4.2])), ...both(box(0.09, 0.05, 0.9, [1.585, 0.27, 1.7])), box(1.7, 0.05, 0.07, [0, 0.26, 3.4])]],
  ]);
}

process.exitCode = writeModel({
  model: 'lancer',
  header: [
    '# lancer.forma - WRITTEN BY tools/lancer_model.mjs. Do not edit by hand: change',
    '# the shapes there and run it again. Each shape is a part of its own, named',
    '# <part>_<paint>_<n>; a model part is all of its shapes together.',
    '# A ground machine with a pike, and the shield it has in a roadblock.',
  ],
  parts, mats: MAT, exportIt: process.argv.includes('--export'),
});
