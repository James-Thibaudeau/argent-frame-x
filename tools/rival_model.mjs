// rival_model.mjs — the shape of the rival ace's frame, written as numbers, and
// the writer of its Forma source. Run it to rewrite assets/models/src/rival.forma
// and src/art/rival_joints.js:
//
//   node tools/rival_model.mjs            write rival.forma and the joints
//   node tools/rival_model.mjs --export   ... and export every part's GLB with Forma
//
// A peer of the player's mech, and its opposite in outline. Where the player's
// frame sweeps up and back (prow chest, shoulder shields rising to points,
// wings), this one hangs and stabs: a beaked helm under one tall horn, a high
// gorget, shoulder cowls that hang to a point at the elbow under an outward
// spike, a blade down each forearm that runs past the fist, a spike at each
// knee, a tail blade, two-clawed feet with a heel spur, and four long vanes on
// the back set in an X. For stage 6 its two forearm blades lock into one, the
// great blade, held in its empty hand. Charcoal and red armour, pale horn and spikes, amber
// lamps.
//
// The helpers are tools/model_kit.mjs. Everything is in Forma's space: x to the
// mech's right, y forward, z up, the soles at z = SOLE. Parts with a left and a
// right are made for the right side. Each part sits where it belongs on the
// standing mech, the forearm running forward from the elbow; the back vane is
// made about its own root, rising along z.

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, tube, plate, fin, smooth, box, cyl, ball, rod, mx, both, nozzle, writeModel } from './model_kit.mjs';

// ---- joints, in Forma's axes ----------------------------------------------------
// What each part turns about. src/art/rival_joints.js is written from these.
const J = {
  WAIST: [0, 0, -0.1],            // torso on pelvis
  NECK: [0, 0.02, 1.22],          // head on torso
  SHOULDER: [1.0, 0, 0.88],       // upper arm on torso
  ELBOW: [1.06, 0, -0.02],        // forearm on upper arm
  GRIP: [1.06, 1.15, -0.03],      // the middle of the fist: where a weapon is held
  MUZZLE: [1.06, 2.97, 0.2],      // the lance's muzzle, held
  HIP: [0.36, 0, -0.55],          // thigh on pelvis
  KNEE: [0.38, 0.04, -1.78],      // shin on thigh
  ANKLE: [0.38, -0.02, -3.22],    // foot on shin
  BACK_HIGH: [0.3, -0.58, 0.98],  // the upper vane's root on the torso
  BACK_LOW: [0.26, -0.56, 0.56],  // the lower vane's root on the torso
};
const SOLE = -3.52;
const { SHOULDER, ELBOW, GRIP, HIP, KNEE, ANKLE } = J;

// ---- materials: the game repaints these by name; the colours are for previews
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

// TORSO: a wasp waist under broad shoulders; two slanted breast plates either
// side of a round core lamp; a gorget standing in front of the chin.
{
  const chest = [
    [0.24, 0, 0.0, 0.23, 0.23, 0.18, 0.17, 0.02],
    [0.5, 0, 0.03, 0.36, 0.36, 0.27, 0.24, 0.05],
    [0.8, 0, 0.06, 0.6, 0.6, 0.36, 0.3, 0.09],
    [1.0, 0, 0.03, 0.62, 0.62, 0.31, 0.3, 0.06],
    [1.14, 0, -0.02, 0.4, 0.4, 0.2, 0.25, 0.02],
  ];
  const C = { p: 3.2, keelW: 0.7 };
  const pack = [
    [0.3, 0, -0.36, 0.18, 0.18, 0.12, 0.14, 0],
    [0.6, 0, -0.4, 0.3, 0.3, 0.14, 0.24, 0],
    [0.92, 0, -0.42, 0.36, 0.36, 0.14, 0.28, 0],
    [1.12, 0, -0.38, 0.24, 0.24, 0.12, 0.18, 0],
  ];
  const K = { p: 3.2, spine: 0.08, spineW: 0.4 };
  const collar = [
    [0.95, 0, 0.0, 0.3, 0.3, 0.3, 0.28, 0.04],
    [1.15, 0, 0.02, 0.33, 0.33, 0.36, 0.3, 0.06],
    [1.4, 0, 0.05, 0.36, 0.36, 0.42, 0.3, 0.08],
  ];
  const [bellR, lampR] = nozzle([0.18, -0.58, 0.5], 0.26, 0.12, 18);
  part('torso', [
    ['char', [
      tube(chest, { ...C, capTop: 0.05, count: 11 }),
      tube(pack, { ...K, capTop: 0.06, capBot: 0.05 }),
      // the plates of the stomach, one over the next
      tube([[-0.02, 0, 0.09, 0.16, 0.16, 0.1, 0.1, 0.03], [0.13, 0, 0.11, 0.2, 0.2, 0.12, 0.1, 0.05]], { p: 3.4, count: 2 }),
      tube([[0.15, 0, 0.11, 0.185, 0.185, 0.11, 0.1, 0.04], [0.31, 0, 0.14, 0.25, 0.25, 0.15, 0.1, 0.06]], { p: 3.4, count: 2 }),
      // the yokes the arms hang from
      mx(tube([[0.5, 0, 0.9, 0.2, 0.2, 0.17, 0.17, 0.03], [0.74, 0, 0.9, 0.2, 0.2, 0.18, 0.18, 0.04], [0.93, 0, 0.89, 0.15, 0.15, 0.14, 0.14, 0.02]], { axis: 'x', p: 3.2, count: 5, segs: 28 })),
    ]],
    ['frame', [
      tube([[-0.3, 0, 0, 0.18, 0.18, 0.16, 0.16, 0], [0.1, 0, 0, 0.21, 0.21, 0.18, 0.18, 0], [0.45, 0, 0, 0.24, 0.24, 0.2, 0.2, 0]], { p: 2.4, count: 4, segs: 24 }),
      cyl(0.24, 0.045, 'z', [[0, 0, -0.16], [0, 0, -0.08]], 24),
      cyl(0.12, 0.3, 'z', [0, 0, 1.2]),
      cyl(0.18, 0.4, 'x', [[0.78, 0, 0.88], [-0.78, 0, 0.88]], 20),
      mx(bellR),
      // the gills under the breast plates
      ...both(box(0.16, 0.1, 0.12, [0.2, 0.24, 0.47], 0.02)),
      // where the vanes are hung
      ...both(box(0.16, 0.2, 0.18, [0.3, -0.52, 0.98], 0.03)),
      ...both(box(0.14, 0.18, 0.16, [0.26, -0.5, 0.56], 0.03)),
    ]],
    ['steel', [
      // the ring the core lamp sits in
      cyl(0.11, 0.1, 'y', [0, 0.455, 0.82], 24),
      cyl(0.2, 0.05, 'x', [[0.95, 0, 0.88], [-0.95, 0, 0.88]], 20),
      ...both(box(0.16, 0.012, 0.014, [[0.2, 0.295, 0.44], [0.2, 0.295, 0.47], [0.2, 0.295, 0.5]])),
      ...both(rod([0.14, -0.18, 0.06], [0.18, -0.28, 0.34], 0.028)),
    ]],
    ['red', [
      // the breast plates
      ...both(plate(chest, { ...C, grow: 0.03, t: 0.06, count: 11, view: 'front', a: 0.02, b: 0.9, outline: [[0.17, 0.66], [0.44, 0.58], [0.67, 0.8], [0.63, 1.02], [0.4, 1.1], [0.1, 1.07], [0.2, 0.86]] })),
      // the gorget
      plate(collar, { p: 2.8, keelW: 0.6, grow: 0, t: 0.05, view: 'side', a: -0.7, b: 0.7, outline: [[-0.04, 1.02], [0.7, 1.02], [0.7, 1.3], [0.36, 1.3], [0.1, 1.18], [-0.04, 1.1]] }),
      plate(pack, { ...K, grow: 0.025, t: 0.05, view: 'front', a: -0.9, b: -0.4, outline: [[0, 0.44], [0.16, 0.56], [0.2, 0.95], [0.1, 1.12], [-0.1, 1.12], [-0.2, 0.95], [-0.16, 0.56]] }),
    ]],
    ['bone', [
      // a narrow blade down the breastbone, under the core
      plate(chest, { ...C, grow: 0.035, t: 0.05, count: 11, view: 'front', a: 0, b: 0.9, outline: [[0, 0.3], [0.08, 0.44], [0.1, 0.64], [0, 0.6], [-0.1, 0.64], [-0.08, 0.44]] }),
    ]],
    ['eye', [cyl(0.06, 0.03, 'y', [0, 0.51, 0.82], 24)]],
    ['ember', [mx(lampR)]],
  ]);
}

// PELVIS: a small hip block; a long pointed tasset before each thigh, short
// hip guards, and a tail blade sweeping down and back.
{
  const S = { p: 2.8 };
  const hipR = [
    [-0.18, 0.36, 0.0, 0.3, 0.32, 0.32, 0.3, 0.02],
    [-0.55, 0.38, 0.02, 0.34, 0.36, 0.4, 0.34, 0.04],
    [-1.0, 0.38, 0.04, 0.31, 0.32, 0.37, 0.3, 0.03],
    [-1.5, 0.38, 0.04, 0.26, 0.28, 0.3, 0.26, 0.02],
  ];
  const cod = [
    [-1.2, 0, 0.2, 0.025, 0.025, 0.025, 0.025, 0.01],
    [-0.62, 0, 0.25, 0.11, 0.11, 0.11, 0.11, 0.07],
    [-0.22, 0, 0.2, 0.16, 0.16, 0.1, 0.1, 0.05],
  ];
  part('pelvis', [
    ['frame', [
      tube([[-0.86, 0, 0, 0.11, 0.11, 0.15, 0.15, 0], [-0.5, 0, 0, 0.24, 0.24, 0.2, 0.2, 0], [-0.2, 0, 0, 0.28, 0.28, 0.21, 0.2, 0]], { p: 3, count: 5, segs: 24 }),
      ball(0.19, HIP), ball(0.19, [-HIP[0], HIP[1], HIP[2]]),
      cyl(0.11, 0.9, 'x', [0, 0, HIP[2]]),
      box(0.14, 0.2, 0.22, [0, -0.24, -0.42], 0.03),
    ]],
    ['steel', [cyl(0.14, 0.04, 'x', [[0.57, 0, HIP[2]], [-0.57, 0, HIP[2]]], 20)]],
    ['char', [
      tube([[-0.32, 0, 0.0, 0.33, 0.33, 0.26, 0.24, 0.04], [-0.16, 0, 0.0, 0.3, 0.3, 0.24, 0.22, 0.03]], { p: 3.4, count: 2 }),
      // the tassets: long, to a point before the thigh
      ...both(plate(hipR, { ...S, t: 0.05, view: 'front', a: 0.05, b: 0.7, outline: smooth([[0.15, -0.3, 'c'], [0.56, -0.3, 'c'], [0.6, -0.62], [0.42, -1.34, 'c'], [0.24, -0.8]], 2) })),
      ...both(plate(hipR, { ...S, t: 0.05, view: 'front', a: -0.7, b: -0.05, outline: smooth([[0.12, -0.3, 'c'], [0.56, -0.3, 'c'], [0.58, -0.6], [0.4, -0.94, 'c'], [0.2, -0.66]], 2) })),
    ]],
    ['red', [
      tube(cod, { p: 2.6, keelW: 0.6 }),
      // short guards over the hips
      ...both(plate(hipR, { ...S, grow: 0.03, t: 0.055, view: 'side', a: 0.4, b: 1.0, outline: smooth([[-0.25, -0.26, 'c'], [0.23, -0.26, 'c'], [0.25, -0.5], [0.0, -0.86, 'c'], [-0.23, -0.5]], 2) })),
      ...both(plate(hipR, { ...S, grow: 0.02, t: 0.03, view: 'front', a: 0.05, b: 0.7, outline: [[0.32, -0.42], [0.47, -0.42], [0.43, -1.0], [0.38, -1.0]] })),
      // the tail
      fin(smooth([[-0.14, -0.28, 'c'], [-0.32, -0.3], [-0.64, -0.9], [-1.0, -1.98, 'c'], [-0.5, -1.1], [-0.2, -0.62, 'c']], 2), 'side', -0.035, 0.035, 0.02),
    ]],
    ['ember', [
      box(0.14, 0.02, 0.025, [0, 0.245, -0.24]),
      fin([[-0.5, -0.82], [-0.82, -1.56], [-0.54, -0.96]], 'side', -0.042, 0.042, 0),
    ]],
  ]);
}

// HEAD: a beaked helm that runs forward to a point, one eye slit down each
// side of the beak, a tall horn, and a fin sweeping back from each cheek.
{
  const helm = [
    [-0.36, 0, 1.53, 0.08, 0.08, 0.08, 0.09, 0.02],
    [-0.2, 0, 1.52, 0.17, 0.17, 0.17, 0.19, 0.05],
    [0.0, 0, 1.5, 0.2, 0.2, 0.19, 0.21, 0.06],
    [0.2, 0, 1.46, 0.16, 0.16, 0.14, 0.17, 0.05],
    [0.42, 0, 1.4, 0.035, 0.035, 0.035, 0.05, 0.012],
  ];
  const H = { axis: 'y', p: 2.5, keelW: 0.6 };
  const cheek = smooth([[0.02, 1.42, 'c'], [-0.2, 1.5], [-0.5, 1.56], [-0.9, 1.74, 'c'], [-0.5, 1.42], [-0.2, 1.34, 'c']], 2);
  part('head', [
    ['char', [tube(helm, { ...H, count: 9, capBot: 0.05 })]],
    ['frame', [
      cyl(0.1, 0.22, 'z', [0, 0, 1.26]),
      // the dark slot the eye sits in
      plate(helm, { ...H, count: 9, grow: 0.006, t: 0.03, view: 'side', a: -0.3, b: 0.3, outline: [[-0.1, 1.425], [0.4, 1.378], [0.425, 1.435], [-0.1, 1.522]] }),
    ]],
    ['red', [
      // the crown
      plate(helm, { ...H, count: 9, grow: 0.025, t: 0.05, view: 'top', a: 1.53, b: 1.95, outline: [[0, 0.47], [0.13, 0.22], [0.22, 0.0], [0.16, -0.3], [-0.16, -0.3], [-0.22, 0.0], [-0.13, 0.22]] }),
      fin(cheek, 'side', 0.165, 0.2, 0.012, ' | rot(0,0,-12)'),
      fin(cheek, 'side', -0.2, -0.165, 0.012, ' | rot(0,0,12)'),
    ]],
    ['bone', [
      // the horn
      fin(smooth([[0.3, 1.55, 'c'], [0.2, 1.78], [0.06, 2.02], [-0.16, 2.44, 'c'], [-0.07, 1.97], [-0.04, 1.68, 'c']], 2), 'side', -0.028, 0.028, 0.018),
    ]],
    ['eye', [
      plate(helm, { ...H, count: 9, grow: 0.014, t: 0.03, view: 'side', a: -0.3, b: 0.3, outline: [[-0.02, 1.452], [0.38, 1.398], [0.4, 1.424], [-0.02, 1.498]] }),
    ]],
    ['ember', [box(0.05, 0.02, 0.06, [0, -0.4, 1.52])]],
  ]);
}

// UPPER ARM: a slim arm under a cowl that hangs to a point at the elbow; a
// spike stands out from the top of the shoulder.
{
  const dome = [
    [0.58, 1.14, 0, 0.26, 0.26, 0.25, 0.27, 0],
    [0.84, 1.15, 0, 0.33, 0.3, 0.29, 0.31, 0],
    [1.06, 1.13, 0, 0.3, 0.28, 0.25, 0.28, 0],
    [1.2, 1.1, 0, 0.2, 0.2, 0.17, 0.2, 0],
  ];
  const D = { p: 2.7, edge: 0.04, edgeW: 0.6 };
  const cowl = [
    [-0.24, 1.08, 0, 0.12, 0.3, 0.1, 0.12, 0],
    [0.2, 1.1, 0, 0.22, 0.3, 0.2, 0.22, 0],
    [0.6, 1.14, 0, 0.36, 0.3, 0.31, 0.34, 0],
    [0.95, 1.16, 0, 0.44, 0.3, 0.38, 0.4, 0],
    [1.22, 1.12, 0, 0.38, 0.3, 0.31, 0.35, 0],
    [1.36, 1.08, 0, 0.24, 0.3, 0.19, 0.23, 0],
  ];
  const CW = { p: 2.3, edge: 0.14, edgeW: 0.5 };
  part('upper', [
    ['frame', [
      tube([[-0.06, 1.06, 0, 0.115, 0.115, 0.115, 0.115, 0], [0.82, 1.02, 0, 0.125, 0.125, 0.125, 0.125, 0]], { p: 2.2, count: 2, segs: 20 }),
      cyl(0.15, 0.3, 'x', ELBOW, 20),
    ]],
    ['steel', [cyl(0.095, 0.35, 'x', ELBOW), rod([1.05, -0.13, 0.5], [1.06, -0.11, 0.08], 0.028)]],
    ['char', [
      tube(dome, { ...D, capTop: 0.08 }),
      tube([[0.1, 1.05, 0, 0.14, 0.13, 0.15, 0.14, 0.02], [0.36, 1.05, 0.01, 0.17, 0.15, 0.18, 0.16, 0.03], [0.62, 1.04, 0, 0.15, 0.14, 0.15, 0.15, 0.02]], { p: 2.8, edge: 0.03, count: 6, segs: 32 }),
    ]],
    ['red', [
      plate(cowl, { ...CW, grow: 0, t: 0.055, count: 11, view: 'front', a: -0.7, b: 0.7, outline: smooth([[1.12, 1.33, 'c'], [1.5, 1.33, 'c'], [1.82, 1.0], [1.74, 0.6], [1.52, 0.15], [1.33, -0.22, 'c'], [1.27, 0.2], [1.2, 0.62], [1.08, 0.95, 'c']], 2) }),
    ]],
    ['bone', [
      fin([[1.3, 1.16], [1.56, 1.24], [2.12, 1.46], [1.64, 1.06], [1.36, 0.98]], 'front', -0.035, 0.035, 0.02),
    ]],
    ['ember', [plate(cowl, { ...CW, grow: 0.012, t: 0.03, count: 11, view: 'front', a: -0.7, b: 0.7, outline: [[1.42, 0.1], [1.47, 0.24], [1.37, -0.08]] })]],
  ]);
}

// FOREARM: runs forward from the elbow to a closed fist; a blade stands off
// its outside, from behind the elbow to well past the hand.
{
  const fore = [
    [-0.14, 1.06, -0.02, 0.13, 0.125, 0.135, 0.135, 0.01],
    [0.22, 1.07, -0.02, 0.17, 0.145, 0.16, 0.16, 0.03],
    [0.68, 1.06, -0.02, 0.145, 0.13, 0.135, 0.13, 0.02],
    [0.98, 1.06, -0.02, 0.115, 0.11, 0.11, 0.11, 0.01],
  ];
  const F = { p: 2.5, axis: 'y', edge: 0.04, edgeW: 0.6 };
  part('fore', [
    ['frame', [
      tube([[-0.1, 1.06, -0.02, 0.1, 0.1, 0.1, 0.1, 0], [1.04, 1.06, -0.02, 0.09, 0.09, 0.09, 0.09, 0]], { p: 2.2, axis: 'y', count: 2, segs: 20 }),
      // the hand: a closed fist
      tube([[1.02, 1.06, -0.03, 0.09, 0.09, 0.09, 0.1, 0], [1.14, 1.06, -0.03, 0.115, 0.11, 0.11, 0.12, 0], [1.27, 1.06, -0.04, 0.1, 0.1, 0.09, 0.11, 0]], { p: 4, axis: 'y', count: 4, segs: 24, capTop: 0.04 }),
      // what holds the blade
      box(0.1, 0.16, 0.12, [1.2, 0.1, -0.02], 0.02), box(0.1, 0.14, 0.1, [1.2, 0.62, -0.02], 0.02),
    ]],
    ['steel', [cyl(0.11, 0.05, 'y', [1.06, 1.02, -0.02], 20)]],
    ['char', [tube(fore, { ...F, capBot: 0.06, count: 8 })]],
    ['red', [
      plate(fore, { ...F, grow: 0.03, t: 0.05, count: 8, view: 'top', a: -0.02, b: 0.4, outline: [[0.95, 0.0], [1.17, 0.0], [1.19, 0.5], [1.06, 0.96], [0.93, 0.5]] }),
      // knuckle plate
      tube([[1.1, 1.06, -0.02, 0.13, 0.12, 0.125, 0.06, 0.01], [1.3, 1.06, -0.03, 0.11, 0.1, 0.1, 0.05, 0.01]], { p: 3.4, axis: 'y', count: 3, segs: 24, capTop: 0.03 }),
    ]],
  ]);
}

// EDGE: the forearm's blade, a part of its own so that it can be taken off
// the arm: from behind the elbow to well past the fist, standing off the
// outside of the forearm in the holders above, with a line of light down it.
part('edge', [
  ['steel', [fin(smooth([[-0.62, -0.02, 'c'], [-0.1, 0.13], [0.6, 0.12], [1.2, 0.06], [1.86, -0.04, 'c'], [1.2, -0.13], [0.6, -0.17], [-0.1, -0.17]], 2), 'side', 1.235, 1.265, 0.012)]],
  ['ember', [box(0.012, 1.1, 0.02, [1.268, 0.7, -0.03])]],
]);

// GREAT: the great blade, stage 6's: the two forearm blades locked together
// edge to edge into one, as long as the frame is tall, held in the fist. Made
// in the right hand, about the elbow, and carried in the left. Its flat lies
// level while the forearm does, so that a cut swung flat leads with an edge:
// two long halves either side of a seam that burns, a guard, and the two
// blades' roots swept back from it as prongs.
{
  const X = GRIP[0], Z = GRIP[2];
  const half = (tip) => smooth([[X + 0.005, 1.36, 'c'], [X + 0.2, 1.44], [X + 0.29, 2.2], [X + 0.28, 3.5], [X + 0.2, 4.7], [X + 0.08, tip - 0.35], [X + 0.005, tip, 'c']], 2);
  const outer = half(5.95), inner = half(5.7).map(([x, y, c]) => (c ? [2 * X - x, y, c] : [2 * X - x, y]));
  part('great', [
    ['steel', [
      fin(outer, 'top', Z - 0.05, Z + 0.04, 0.03),
      fin(inner, 'top', Z - 0.05, Z + 0.04, 0.03),
    ]],
    ['frame', [
      cyl(0.045, 0.5, 'y', [X, 1.12, Z], 12),                        // the grip, through the fist
      box(0.5, 0.1, 0.13, [X, 1.34, Z], 0.02),                       // the guard
    ]],
    ['red', [
      ball(0.06, [X, 0.86, Z]),                                       // the pommel
      fin([[X + 0.22, 1.3], [X + 0.32, 1.38], [X + 0.4, 1.0], [X + 0.3, 1.04]], 'top', Z - 0.04, Z + 0.03, 0.012),
      fin([[X - 0.22, 1.3], [X - 0.32, 1.38], [X - 0.4, 1.0], [X - 0.3, 1.04]], 'top', Z - 0.04, Z + 0.03, 0.012),
    ]],
    ['ember', [box(0.025, 4.0, 0.11, [X, 3.45, Z - 0.005])]],
  ]);
}

// WEAPON: a lance rifle held in the fist, its body over the hand, a bayonet
// under the barrel.
{
  const G = { axis: 'y', p: 3.4 };
  part('weapon', [
    ['frame', [
      box(0.06, 0.09, 0.3, [GRIP[0], GRIP[1] - 0.01, GRIP[2] + 0.04], 0.015),
      tube([[0.62, 1.06, 0.2, 0.06, 0.06, 0.07, 0.07, 0.01], [0.8, 1.06, 0.2, 0.08, 0.08, 0.09, 0.09, 0.02], [1.6, 1.06, 0.2, 0.08, 0.08, 0.085, 0.085, 0.02], [1.9, 1.06, 0.2, 0.05, 0.05, 0.055, 0.055, 0.01]], { ...G, count: 6, segs: 28 }),
      cyl(0.035, 1.1, 'y', [1.06, 2.4, 0.2], 12), cyl(0.055, 0.14, 'y', [1.06, 2.9, 0.2], 12),
    ]],
    ['steel', [
      cyl(0.046, 0.03, 'y', [[1.06, 2.05, 0.2], [1.06, 2.2, 0.2], [1.06, 2.35, 0.2]], 12),
      fin(smooth([[1.5, 0.12, 'c'], [2.2, 0.13], [3.1, 0.17, 'c'], [2.2, 0.05], [1.55, 0.0, 'c']], 2), 'side', 1.045, 1.075, 0.012),
    ]],
    ['red', [tube([[0.7, 1.06, 0.29, 0.06, 0.06, 0.035, 0.03, 0.01], [1.2, 1.06, 0.29, 0.095, 0.095, 0.05, 0.03, 0.025], [1.8, 1.06, 0.28, 0.045, 0.045, 0.03, 0.03, 0.01]], { ...G, p: 3, count: 6, segs: 28 })]],
    ['char', [fin([[0.64, 0.27], [0.64, 0.13], [0.3, 0.02], [0.2, 0.1], [0.3, 0.22]], 'side', 1.03, 1.09, 0.02)]],
    ['ember', [box(0.012, 0.5, 0.025, [[1.143, 1.2, 0.2], [0.977, 1.2, 0.2]]), cyl(0.028, 0.014, 'y', [1.06, 1.81, 0.29], 10)]],
  ]);
}

// THIGH: slim, a ridge down the front under a pointed plate.
{
  const thigh = [
    [-1.7, 0.38, 0.05, 0.14, 0.135, 0.15, 0.13, 0.03],
    [-1.34, 0.38, 0.04, 0.18, 0.16, 0.2, 0.16, 0.05],
    [-0.94, 0.38, 0.02, 0.23, 0.19, 0.25, 0.19, 0.06],
    [-0.64, 0.37, 0.0, 0.19, 0.17, 0.19, 0.16, 0.02],
  ];
  const T = { p: 2.8, keelW: 0.45 };
  part('thigh', [
    ['frame', [
      tube([[-1.82, 0.38, 0.04, 0.115, 0.115, 0.115, 0.115, 0], [-0.5, 0.36, 0, 0.135, 0.135, 0.135, 0.135, 0]], { p: 2.2, count: 2, segs: 20 }),
      cyl(0.165, 0.34, 'x', KNEE, 20),
    ]],
    ['steel', [cyl(0.1, 0.4, 'x', KNEE), rod([0.38, -0.19, -0.88], [0.38, -0.15, -1.6], 0.032)]],
    ['char', [tube(thigh, { ...T, capTop: 0.1, count: 9 })]],
    ['red', [
      plate(thigh, { ...T, grow: 0.024, t: 0.05, capTop: 0.1, view: 'front', a: 0.06, b: 0.6, outline: smooth([[0.25, -0.7, 'c'], [0.5, -0.7, 'c'], [0.55, -1.0], [0.38, -1.64, 'c'], [0.23, -1.0]], 2) }),
      plate(thigh, { ...T, grow: 0.026, t: 0.05, capTop: 0.1, view: 'side', a: 0.42, b: 0.9, outline: smooth([[-0.13, -0.74, 'c'], [0.1, -0.7, 'c'], [0.13, -0.98], [-0.02, -1.4, 'c'], [-0.12, -1.04]], 2) }),
    ]],
    ['ember', [plate(thigh, { ...T, grow: 0.04, t: 0.03, capTop: 0.1, view: 'side', a: 0.42, b: 0.9, outline: [[-0.03, -0.86], [-0.014, -0.86], [-0.024, -1.16], [-0.035, -1.16]] })]],
  ]);
}

// SHIN: a blade down the front flaring to a hem over the ankle, a spike
// thrusting forward from the knee, a fin trailing from the calf.
{
  const shin = [
    [-3.16, 0.38, -0.02, 0.165, 0.165, 0.2, 0.19, 0.04],
    [-2.92, 0.38, -0.02, 0.13, 0.13, 0.15, 0.16, 0.05],
    [-2.5, 0.38, 0.0, 0.16, 0.15, 0.17, 0.22, 0.08],
    [-2.14, 0.38, 0.02, 0.19, 0.17, 0.22, 0.24, 0.1],
    [-1.86, 0.38, 0.04, 0.16, 0.15, 0.19, 0.15, 0.05],
  ];
  const N = { p: 2.7, keelW: 0.45 };
  const [bell, lamp] = nozzle([0.38, -0.22, -2.28], 0.22, 0.11, 25);
  part('shin', [
    ['frame', [
      tube([[-3.26, 0.38, -0.02, 0.1, 0.1, 0.1, 0.1, 0], [-1.76, 0.38, 0.04, 0.12, 0.12, 0.12, 0.12, 0]], { p: 2.2, count: 2, segs: 20 }),
      bell,
    ]],
    ['steel', [rod([0.38, -0.17, -2.94], [0.38, -0.14, -3.2], 0.026)]],
    ['char', [
      tube(shin, { ...N, count: 11 }),
      // the knee cap
      tube([[-1.98, 0.38, 0.06, 0.17, 0.17, 0.2, 0.1, 0.05], [-1.76, 0.38, 0.08, 0.2, 0.2, 0.26, 0.1, 0.07], [-1.56, 0.38, 0.06, 0.15, 0.15, 0.18, 0.1, 0.04]], { p: 2.6, keelW: 0.6, count: 5, segs: 28, capTop: 0.06 }),
    ]],
    ['red', [
      plate(shin, { ...N, grow: 0.024, t: 0.05, count: 11, view: 'front', a: 0.02, b: 0.6, outline: smooth([[0.38, -2.02, 'c'], [0.51, -2.2], [0.47, -2.6], [0.38, -3.1, 'c'], [0.29, -2.6], [0.25, -2.2]], 2) }),
      // the calf fin
      fin(smooth([[-0.12, -2.0, 'c'], [-0.3, -2.06], [-0.5, -2.5], [-0.74, -3.06, 'c'], [-0.34, -2.74], [-0.12, -2.62, 'c']], 2), 'side', 0.35, 0.41, 0.02),
    ]],
    ['bone', [
      // the knee spike
      fin([[0.18, -1.62], [0.32, -1.58], [0.5, -1.42], [0.88, -1.12], [0.54, -1.68], [0.32, -1.96], [0.2, -1.94]], 'side', 0.34, 0.42, 0.025),
    ]],
    ['ember', [lamp, plate(shin, { ...N, grow: 0.04, t: 0.03, count: 11, view: 'side', a: 0.42, b: 0.9, outline: [[-0.02, -2.3], [-0.004, -2.3], [-0.022, -2.7], [-0.034, -2.7]] })]],
  ]);
}

// FOOT: two long claws for a toe, an arch, and a heel with a spur.
{
  const F = { axis: 'y', p: 3, keelW: 0.6 };
  const up = (cz) => cz - SOLE;
  const body = [
    [-0.3, 0.38, -3.42, 0.11, 0.11, 0.08, up(-3.42), 0.01],
    [-0.06, 0.38, -3.36, 0.155, 0.155, 0.16, up(-3.36), 0.03],
    [0.24, 0.38, -3.38, 0.17, 0.17, 0.12, up(-3.38) - 0.05, 0.04],
    [0.5, 0.38, -3.42, 0.175, 0.175, 0.08, up(-3.42), 0.03],
    [0.68, 0.38, -3.45, 0.15, 0.15, 0.05, up(-3.45), 0.02],
  ];
  const claw = (x0, x1) => tube([
    [0.46, x0, -3.43, 0.085, 0.085, 0.075, up(-3.43), 0.02],
    [0.82, (x0 + x1) / 2, -3.46, 0.07, 0.07, 0.045, up(-3.46), 0.02],
    [1.14, x1, -3.5, 0.02, 0.02, 0.012, up(-3.5), 0.005],
  ], { ...F, count: 6, segs: 28 });
  part('foot', [
    ['char', [
      tube(body, { ...F, count: 9 }),
      fin([[-0.56, SOLE], [-0.2, SOLE], [-0.16, -3.3], [-0.34, -3.2], [-0.72, -3.06], [-0.5, -3.3]], 'side', 0.28, 0.48, 0.04),
    ]],
    ['red', [
      claw(0.47, 0.5), claw(0.29, 0.26),
      plate(body, { ...F, grow: 0.02, t: 0.04, count: 9, view: 'top', a: -3.36, b: -2.9, outline: [[0.38, -0.14], [0.48, 0.0], [0.46, 0.34], [0.38, 0.5], [0.3, 0.34], [0.28, 0.0]] }),
    ]],
    ['frame', [ball(0.125, ANKLE), box(0.22, 0.16, 0.14, [0.38, -0.18, -3.32], 0.03)]],
    ['steel', [cyl(0.065, 0.3, 'x', ANKLE)]],
  ]);
}

// BACK: one vane, made about its own root at the origin and rising along z: a
// long sabre with a short blade behind it and a thruster at the root. The frame
// carries four, set in an X.
{
  const main = smooth([[-0.1, 0, 'c'], [0.16, 0, 'c'], [0.3, 0.5], [0.34, 1.3], [0.26, 2.3], [0.14, 3.1, 'c'], [0.12, 2.2], [0.06, 1.2], [-0.06, 0.5]], 2);
  const second = smooth([[0.2, 0.1, 'c'], [0.44, 0.4], [0.56, 1.1], [0.52, 1.9, 'c'], [0.4, 1.2], [0.3, 0.5]], 2);
  part('back', [
    ['red', [fin(main, 'front', -0.055, 0.055, 0.04)]],
    ['char', [fin(second, 'front', -0.04, 0.04, 0.028, ' | move(0,-0.09,0)')]],
    ['ember', [
      fin(smooth([[0.315, 0.9, 'c'], [0.335, 1.3], [0.29, 2.0, 'c'], [0.272, 2.0, 'c'], [0.316, 1.3], [0.297, 0.91, 'c']], 2), 'front', -0.066, 0.066, 0),
      cyl(0.075, 0.02, 'z', [0.08, -0.16, 0.07], 12),
    ]],
    ['frame', [cyl(0.11, 0.4, 'z', [0.08, -0.16, 0.28], 14), box(0.28, 0.22, 0.3, [0.03, 0, 0.06], 0.05)]],
    ['steel', [cyl(0.085, 0.28, 'y', [0.03, 0, 0.06], 14), cyl(0.12, 0.03, 'z', [[0.08, -0.16, 0.2], [0.08, -0.16, 0.32]], 14)]],
  ]);
}

// ---- the joints, for the rig ------------------------------------------------------
// Body space is the GLB's: y up, facing -z. Forma's (x, y, z) is body (x, z, -y).
const body = (p) => `[${[p[0], p[2], -p[1]].map((v) => (Object.is(v, -0) ? 0 : v)).join(', ')}]`;
const jointLines = Object.entries(J).map(([name, p]) => `  ${name}: ${body(p)},`);
writeFileSync(join(ROOT, 'src/art/rival_joints.js'), [
  '// rival_joints.js — where the rival frame\'s parts turn, in body space: y up,',
  '// facing -z, the soles at y = SOLE. Parts for the left side are the right\'s',
  '// with x flipped. WRITTEN BY tools/rival_model.mjs, which shapes the parts',
  '// about these same points: change them there and run it again.',
  '',
  'export const RIVAL_JOINTS = {',
  ...jointLines,
  `  SOLE: ${SOLE},`,
  '};',
  '',
].join('\n'));

const status = writeModel({
  model: 'rival',
  header: [
    '# rival.forma — the rival ace\'s frame, one group of shapes per rigid piece of its rig.',
    '# WRITTEN BY tools/rival_model.mjs: change the shapes there and run it again;',
    '# edits made here are lost. Front towards +y, up +z. Each shape sits where it',
    '# belongs on the standing mech (the back vane about its own root). The game',
    '# repaints by material name, so the colours here only serve previews.',
    '#',
    '# Joints, in these axes (x right, y forward, z up); the soles are at z = ' + SOLE + '.',
    '# The same points in the game\'s axes are in src/art/rival_joints.js.',
    ...Object.entries(J).map(([name, p]) => `#   ${name.padEnd(10)} (${p.join(', ')})`),
  ],
  parts,
  mats: MAT,
  exportIt: process.argv.includes('--export'),
});
process.exit(status);
