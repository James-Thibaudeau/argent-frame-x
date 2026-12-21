// rival_model.js — the shape of the rival ace's frame, written as numbers, in
// the same facets as the player's mech (mech_model.js) and by the same kit
// (hard.js).
//
// A peer of the player's mech, and its opposite in outline. Where the player's
// frame sweeps up and back, this one hangs and stabs: a beaked helm under one
// tall horn, a high gorget, shoulder cowls that hang to a point at the elbow
// under an outward spike, a blade down each forearm that runs past the fist, a
// spike at each knee, a tail blade, two-clawed feet with a heel spur, and four
// long vanes on the back set in an X. For stage 6 its two forearm blades lock
// into one, the great blade, held in its empty hand. Near-black and crimson
// armour, pale horn and spikes, amber lamps.
//
// Everything is in the makers' space: x to its right, y forward, z up, the
// soles at z = SOLE. Parts with a left and a right are made for the right
// side. Each part sits where it belongs on the standing frame, the forearm
// running forward from the elbow; the back vane is made about its own root,
// rising along z. What each turns about is in rival_joints.js: keep the two in
// step.

import { hull, face, plate, panel, vent, groove, studs, sym, slab, deck, wall, box, cyl, ball, rod, nozzle, carried, swell, partList } from './hard.js';
import { MECH_PARTS } from './mech_model.js';

const GRIP = [1.06, 1.15, -0.03], ELBOW = [1.06, 0, -0.02], HIP = [0.36, 0, -0.55], KNEE = [0.38, 0.04, -1.78], ANKLE = [0.38, -0.02, -3.22], SOLE = -3.52;

// Paints: night, crimson, bone and gun are armour; frame and steel the dark
// inner structure; amber and glare lamps (PAINT in materials.js).
const model = partList(), part = model.part;

// A blade: an outline ([along, across]) as a flat diamond, `t` thick at its
// ridge and thin at its edges. at(a, b, c) places a point: along, across, and
// off the flat.
const blade = (outline, t, at, k = 0.55, chamfer = 0.006) => {
  const m = [0, 1].map((i) => outline.reduce((s, p) => s + p[i], 0) / outline.length);
  return hull(outline.flatMap(([a, b]) => { const aa = m[0] + (a - m[0]) * 0.8, bb = m[1] + (b - m[1]) * k; return [at(a, b, 0.004), at(a, b, -0.004), at(aa, bb, t / 2), at(aa, bb, -t / 2)]; }), chamfer);
};
// The same block at two depths, for something as thick as it is flat.
const block = (outline, w, k = 0.7, chamfer = 0.012, x = GRIP[0]) => {
  const zs = outline.map((q) => q[1]), m = (Math.min(...zs) + Math.max(...zs)) / 2;
  return hull(outline.flatMap(([y, z]) => [[x - w * k, y, z], [x + w * k, y, z], [x - w, y, m + (z - m) * 0.5], [x + w, y, m + (z - m) * 0.5]]), chamfer);
};

// TORSO: a wasp waist under broad shoulders; two slanted breast plates either
// side of a hot core; a gorget standing in front of the chin.
{
  const p = part('torso');
  p.put('frame',
    hull([...deck(-0.3, -0.17, 0.17, -0.15, 0.14), ...deck(0.4, -0.24, 0.24, -0.2, 0.18)], 0.02),
    hull([...deck(0.3, -0.34, 0.34, -0.24, 0.22), ...deck(1.08, -0.5, 0.5, -0.26, 0.16)], 0.02),
    cyl(0.12, 0.34, 'z', [0, 0, 1.2], 24), cyl(0.18, 0.44, 'x', [[0.78, 0, 0.88], [-0.78, 0, 0.88]], 28));
  p.put('steel', cyl(0.205, 0.05, 'x', [[0.93, 0, 0.88], [-0.93, 0, 0.88]], 28));
  p.two('steel', rod([0.14, -0.16, 0.0], [0.2, -0.24, 0.36], 0.03));
  // The chest under the plates.
  p.put('night', hull(sym([[0.3, 0.3, 1.1], [0.6, 0.16, 1.06], [0.68, 0.18, 0.84], [0.5, 0.26, 0.56], [0.24, 0.3, 0.3], [0.12, 0.44, 0.98], [0.12, 0.46, 0.7], [0.3, -0.2, 1.12], [0.66, -0.18, 1.02], [0.66, -0.18, 0.72], [0.26, -0.18, 0.3]]), 0.022));
  // The breast plates: two blades laid down and in towards the core.
  const breast = p.two('crimson', hull([[0.13, 0.56, 0.99], [0.19, 0.6, 0.86], [0.2, 0.54, 0.62], [0.36, 0.44, 0.52], [0.62, 0.32, 0.7], [0.76, 0.2, 0.96], [0.72, 0.16, 1.1], [0.4, 0.28, 1.17], [0.12, 0.42, 1.14], [0.24, 0.12, 1.14], [0.3, 0.2, 0.56], [0.7, 0.02, 0.9], [0.7, 0.0, 1.08]], 0.022));
  const slope = face(breast, [0.4, 0.8, -0.3]);
  p.two('night', panel(slope, { w: 0.075, h: 0.02 }));
  p.two('steel', studs(face(breast, [0.3, 0.5, 0.8]), [[0.6, 0.1], [0.75, 0.1]], 0.014));
  // The gills under them.
  const rib = p.two('night', hull([[0.14, 0.4, 0.54], [0.14, 0.32, 0.28], [0.46, 0.24, 0.56], [0.34, 0.18, 0.24], [0.5, -0.12, 0.54], [0.36, -0.14, 0.24], [0.14, -0.1, 0.26]], 0.018));
  p.vent('crimson', vent(face(rib, [0.4, 0.9, -0.2]), [[-0.6, -0.5], [0.6, -0.55], [0.7, 0.5], [-0.65, 0.55]], { h: 0.03, t: 0.022, slats: 3 }), true, 'amber', 'frame');
  // The core: a six-sided ring with the lamp in it.
  p.put('frame', hull(sym([[0.14, 0.5, 0.98], [0.2, 0.5, 0.82], [0.12, 0.5, 0.62], [0.14, 0.2, 0.98], [0.2, 0.2, 0.62]]), 0.01));
  p.put('steel', cyl(0.135, 0.14, 'y', [0, 0.52, 0.82], 6), cyl(0.1, 0.17, 'y', [0, 0.52, 0.82], 28));
  p.put('glare', cyl(0.075, 0.03, 'y', [0, 0.603, 0.82], 28));
  p.two('bone', hull([[0.035, 0.52, 1.0], [0.03, 0.62, 0.98], [0.13, 0.6, 0.93], [0.03, 0.6, 1.07], [0.15, 0.5, 0.9], [0.12, 0.5, 1.03]], 0.008));
  // A pale blade down the breastbone, under the core.
  p.put('bone', hull(sym([[0.1, 0.52, 0.66], [0.06, 0.58, 0.64], [0.07, 0.5, 0.46], [0.02, 0.56, 0.52], [0.01, 0.42, 0.18], [0.08, 0.36, 0.44]]), 0.01));
  // The stomach, plate over plate, each coming to a point.
  for (const [z, w, y] of [[0.24, 0.2, 0.34], [0.1, 0.17, 0.3], [-0.04, 0.15, 0.26]]) {
    p.put(z === 0.1 ? 'crimson' : 'night', hull(sym([[0.02, y, z - 0.06], [0.03, y - 0.02, z + 0.08], [w, y - 0.1, z + 0.09], [w + 0.03, y - 0.14, z], [w - 0.02, y - 0.13, z - 0.06], [w, -0.02, z + 0.07], [w, -0.02, z - 0.05]]), 0.012));
  }
  // The gorget: a high collar, open behind, in two halves meeting before the chin.
  const gorget = p.two('crimson', hull([[0.0, 0.5, 1.08], [0.0, 0.56, 1.28], [0.08, 0.5, 1.33], [0.33, 0.36, 1.1], [0.38, 0.3, 1.46], [0.0, 0.47, 1.28], [0.28, 0.28, 1.4], [0.24, 0.3, 1.1]], 0.012));
  p.two('crimson', hull([[0.33, 0.35, 1.1], [0.385, 0.29, 1.46], [0.42, -0.1, 1.12], [0.47, -0.2, 1.58], [0.36, 0.3, 1.1], [0.32, 0.26, 1.42], [0.36, -0.08, 1.12], [0.42, -0.2, 1.54]], 0.012));
  p.two('night', groove(face(gorget, [0.4, 0.9, 0.1]), [[-0.5, 0.1], [0.4, 0.3]], 0.014));
  // The yokes the arms hang from.
  p.two('night', hull([[0.46, 0.2, 1.08], [0.46, -0.2, 1.08], [0.86, 0.17, 1.06], [0.86, -0.17, 1.06], [0.88, 0.2, 0.82], [0.88, -0.2, 0.82], [0.5, 0.2, 0.7], [0.5, -0.2, 0.7]], 0.022));
  // The pack, its spine, and the two bells.
  const pack = p.put('night', hull(sym([[0.32, -0.2, 1.14], [0.4, -0.22, 0.96], [0.32, -0.2, 0.34], [0.2, -0.46, 1.18], [0.3, -0.6, 1.0], [0.28, -0.62, 0.6], [0.16, -0.5, 0.28]]), 0.022));
  p.two('steel', studs(face(pack, [1, -0.3, 0]), [[-0.6, 0.5], [0.4, 0.6], [-0.6, -0.5]], 0.014));
  const spine = p.put('crimson', hull(sym([[0.08, -0.42, 1.28], [0.14, -0.56, 1.14], [0.13, -0.74, 0.96], [0.09, -0.76, 0.62], [0.02, -0.62, 0.26], [0.13, -0.5, 0.42]]), 0.018));
  p.vent('night', vent(face(spine, [0, -1, 0]), [[-0.5, -0.6], [0.5, -0.6], [0.6, 0.6], [-0.6, 0.6]], { h: 0.02, t: 0.018, slats: 3 }), false, 'amber', 'frame');
  const [bell, lamp] = nozzle([0.18, -0.54, 0.44], 0.3, 0.13, 22);
  p.two('steel', bell); p.two('amber', lamp);
  p.two('frame', box(0.18, 0.22, 0.2, [0.3, -0.52, 0.98], 0.03), box(0.16, 0.2, 0.18, [0.26, -0.5, 0.56], 0.03));
}

// PELVIS: a small hip block; a long pointed tasset before each thigh, short
// hip guards, and a tail blade sweeping down and back.
{
  const p = part('pelvis');
  p.put('frame', hull([...deck(-0.2, -0.25, 0.25, -0.2, 0.2), ...deck(-0.55, -0.22, 0.22, -0.19, 0.19), ...deck(-0.86, -0.09, 0.09, -0.12, 0.13)], 0.03),
    ball(0.19, HIP), ball(0.19, [-HIP[0], HIP[1], HIP[2]]), cyl(0.12, 0.92, 'x', [0, 0, HIP[2]], 24), box(0.16, 0.22, 0.24, [0, -0.24, -0.42], 0.03));
  p.put('steel', cyl(0.15, 0.04, 'x', [[0.58, 0, HIP[2]], [-0.58, 0, HIP[2]]], 28));
  p.put('night', hull(sym([[0.28, 0.22, -0.15], [0.35, 0.22, -0.26], [0.26, 0.24, -0.38], [0.28, -0.22, -0.15], [0.35, -0.22, -0.28], [0.26, -0.22, -0.38]]), 0.018));
  // The blade between the legs.
  const cod = p.put('crimson', hull(sym([[0.1, 0.24, -0.14], [0.17, 0.3, -0.26], [0.03, 0.42, -0.34], [0.13, 0.32, -0.6], [0.02, 0.4, -0.74], [0.005, 0.27, -1.28], [0.12, 0.18, -0.3], [0.08, 0.2, -0.8]]), 0.014));
  p.two('amber', panel(face(cod, [0.5, 1, 0], [0.08, 0.36, -0.5]), { on: [[-0.1, 0.25], [0.2, 0.25], [0.2, 0.5], [-0.1, 0.5]], h: 0.01, rim: 0.004 }));
  // The tassets: long, to a point before the thigh.
  const front = p.two('night', hull([[0.17, 0.3, -0.24], [0.56, 0.22, -0.22], [0.64, 0.27, -0.4], [0.62, 0.34, -0.72], [0.4, 0.44, -0.6], [0.2, 0.4, -0.66], [0.43, 0.36, -1.46], [0.18, 0.24, -0.3], [0.6, 0.2, -0.6], [0.42, 0.31, -1.3], [0.38, 0.42, -0.36]], 0.018));
  p.two('crimson', panel(face(front, [0.2, 1, -0.1], [0.44, 0.4, -0.9]), { w: 0.045, h: 0.02 }), panel(face(front, [-0.4, 1, -0.1], [0.3, 0.4, -0.9]), { w: 0.045, h: 0.02 }));
  // Short guards over the hips, flaring to a point.
  const hipg = p.two('crimson', hull([[0.62, 0.22, -0.2], [0.72, 0.18, -0.2], [0.8, 0.24, -0.46], [0.66, 0.26, -0.5], [0.62, -0.22, -0.2], [0.72, -0.18, -0.2], [0.8, -0.24, -0.46], [0.66, -0.26, -0.5], [0.9, -0.04, -0.98], [0.86, 0.04, -0.94], [0.76, 0.0, -0.8]], 0.018));
  p.vent('night', vent(face(hipg, [1, 0, 0.2]), [[-0.45, -0.1], [0.45, -0.1], [0.4, 0.5], [-0.4, 0.5]], { h: 0.022, t: 0.02, slats: 2 }), true, 'frame', 'steel');
  // Behind.
  p.two('night', hull([[0.14, -0.24, -0.22], [0.56, -0.22, -0.22], [0.6, -0.3, -0.42], [0.16, -0.36, -0.42], [0.46, -0.38, -1.02], [0.24, -0.38, -0.78], [0.44, -0.3, -0.94], [0.56, -0.2, -0.44]], 0.018));
  // The tail: three plates, each out from under the last, and a pale point.
  const tail = (a, w) => hull(a.flatMap(([y, z, k = 1]) => [[w * k, y, z], [-w * k, y, z]]), 0.012);
  p.put('night', tail([[-0.2, -0.3], [-0.34, -0.3], [-0.52, -0.64], [-0.36, -0.86], [-0.26, -0.7]], 0.075));
  p.put('crimson', tail([[-0.36, -0.52, 0.8], [-0.56, -0.62, 0.5], [-0.8, -1.2, 0.5], [-0.66, -1.34], [-0.38, -0.86]], 0.062));
  p.put('bone', tail([[-0.62, -1.1], [-0.78, -1.16, 0.4], [-1.02, -2.06, 0.1], [-0.68, -1.4, 0.4]], 0.045));
  p.two('amber', hull(slab([[-0.52, -0.84], [-0.68, -1.18], [-0.66, -1.22], [-0.5, -0.9]], 'side', 0.05, 0.068), 0));
}

// HEAD: a beaked helm that runs forward to a point, one eye slit down each
// side of the beak, a tall horn, and a fin sweeping back from each cheek.
{
  const p = part('head');
  p.put('frame', cyl(0.1, 0.24, 'z', [0, 0, 1.27], 24), hull(sym([[0.02, 0.44, 1.42], [0.16, 0.12, 1.56], [0.15, 0.08, 1.4], [0.02, 0.4, 1.36], [0.14, -0.2, 1.36], [0.15, -0.2, 1.6]]), 0.008));
  p.put('night', hull(sym([[0.185, 0.04, 1.62], [0.2, -0.1, 1.56], [0.15, -0.32, 1.62], [0.12, -0.36, 1.46], [0.16, -0.06, 1.36], [0.13, -0.24, 1.36], [0.12, -0.24, 1.76]]), 0.014));
  // The brow, down to the beak.
  p.put('crimson', hull(sym([[0.006, 0.6, 1.4], [0.012, 0.54, 1.47], [0.13, 0.26, 1.555], [0.205, 0.05, 1.625], [0.21, -0.12, 1.65], [0.05, 0.3, 1.66], [0.11, 0.12, 1.75], [0.12, -0.14, 1.8], [0.06, -0.32, 1.76], [0.16, -0.26, 1.66]]), 0.01));
  // The eyes.
  p.two('glare', hull([[0.02, 0.49, 1.405], [0.018, 0.5, 1.435], [0.13, 0.25, 1.49], [0.13, 0.255, 1.545], [0.195, 0.07, 1.565], [0.195, 0.08, 1.6], [0.05, 0.3, 1.45], [0.14, 0.05, 1.58]], 0));
  // The jaw, a shorter point under the beak.
  p.put('night', hull(sym([[0.008, 0.5, 1.37], [0.11, 0.25, 1.46], [0.1, 0.22, 1.32], [0.015, 0.38, 1.28], [0.18, 0.06, 1.53], [0.15, 0.04, 1.33]]), 0.01));
  // The horn: a socket, and a blade in two bends.
  p.put('night', hull(sym([[0.05, 0.3, 1.66], [0.065, 0.02, 1.78], [0.04, 0.26, 1.78], [0.05, 0.0, 1.9]]), 0.01));
  p.put('bone', hull([...sym([[0.032, 0.17, 1.72], [0.03, 0.0, 1.78], [0.02, -0.06, 2.12]]), [0, 0.25, 1.72], [0, 0.09, 2.08], [0, -0.09, 2.12]], 0.006),
    hull([...sym([[0.02, -0.01, 2.05]]), [0, 0.1, 2.05], [0, -0.09, 2.08], [0, -0.26, 2.58]], 0.004));
  // The cheek fins.
  p.two('crimson', hull([[0.17, 0.1, 1.42], [0.215, 0.02, 1.56], [0.17, -0.16, 1.36], [0.24, -0.2, 1.42], [0.24, -0.3, 1.64], [0.36, -0.62, 1.68], [0.4, -0.94, 1.92], [0.3, -0.5, 1.5]], 0.01));
  p.put('amber', box(0.05, 0.02, 0.08, [0, -0.365, 1.54], 0.006));
}

// UPPER ARM: a slim arm under a cowl that hangs to a point at the elbow; a
// spike stands out from the top of the shoulder.
{
  const p = part('upper', (s) => swell(s, 1.0, 1.05, 1.08));
  p.put('frame', cyl(0.12, 0.86, 'z', [1.04, 0, 0.4], 24), cyl(0.15, 0.32, 'x', ELBOW, 28), box(0.2, 0.24, 0.24, [1.06, 0, 0.04], 0.03), ball(0.24, [1.02, 0, 0.88]));
  p.put('steel', cyl(0.095, 0.38, 'x', ELBOW, 24), rod([1.05, -0.16, 0.5], [1.06, -0.13, 0.08], 0.03));
  const arm = p.put('night', hull([...deck(0.7, 0.88, 1.2, -0.16, 0.16), ...deck(0.4, 0.86, 1.24, -0.19, 0.2), ...deck(0.14, 0.91, 1.19, -0.15, 0.16)], 0.02));
  p.put('steel', studs(face(arm, [0, 1, 0]), [[-0.5, 0.3], [0.5, 0.3]], 0.014));
  // The cap of the shoulder.
  const cap = p.put('crimson', hull([[0.84, 0.22, 1.2], [0.84, -0.22, 1.2], [0.98, 0.18, 1.38], [0.98, -0.2, 1.38], [1.34, 0.22, 1.36], [1.34, -0.24, 1.36], [1.5, 0.3, 1.1], [1.5, -0.32, 1.1], [1.0, 0.38, 1.02], [1.0, -0.38, 1.02], [1.46, 0.36, 0.86], [1.46, -0.38, 0.86], [1.04, 0.32, 0.8], [1.04, -0.34, 0.8]], 0.024));
  p.put('night', panel(face(cap, [0, 0.3, 1]), { w: 0.06, h: 0.022 }));
  // The cowl: it hangs outside the arm, to a point.
  const cowl = p.put('crimson', hull([[1.36, 0.36, 1.1], [1.36, -0.38, 1.1], [1.6, 0.24, 1.06], [1.6, -0.26, 1.06], [1.68, 0.0, 0.86], [1.62, 0.2, 0.6], [1.62, -0.22, 0.6], [1.34, 0.38, 0.72], [1.34, -0.4, 0.72], [1.32, 0.24, 0.42], [1.32, -0.26, 0.42], [1.42, 0.0, -0.34], [1.34, 0.0, -0.2], [1.52, 0, 0.2]], 0.022));
  p.put('night', panel(face(cowl, [1, 0.6, -0.3], [1.55, 0.14, 0.3]), { w: 0.05, h: 0.02 }), panel(face(cowl, [1, -0.6, -0.3], [1.55, -0.14, 0.3]), { w: 0.05, h: 0.02 }));
  // A second plate before and behind it, shorter.
  for (const s of [1, -1]) p.put('night', hull([[1.08, 0.36 * s, 0.9], [1.42, 0.39 * s, 0.9], [1.42, 0.45 * s, 0.7], [1.14, 0.42 * s, 0.7], [1.36, 0.33 * s, 0.12], [1.3, 0.3 * s, 0.24], [1.4, 0.32 * s, 0.4], [1.14, 0.32 * s, 0.6]], 0.014));
  // The spike, out of a collar.
  p.put('steel', hull([[1.44, 0.13, 1.24], [1.44, -0.13, 1.24], [1.48, 0.15, 0.96], [1.48, -0.15, 0.96], [1.62, 0.08, 1.24], [1.62, -0.08, 1.24], [1.68, 0.09, 1.02], [1.68, -0.09, 1.02]], 0.014));
  p.put('bone', hull([[1.56, 0.07, 1.22], [1.56, -0.07, 1.22], [1.6, 0.075, 1.04], [1.6, -0.075, 1.04], [1.66, 0, 1.28], [1.72, 0, 1.03], [2.3, 0, 1.56]], 0.008));
  p.put('amber', hull(slab([[1.36, 0.36], [1.45, 0.5], [1.45, 0.42], [1.38, 0.22]], 'front', 0.3, 0.352), 0));
}

// FOREARM: runs forward from the elbow to a closed fist, with the holders of
// the blade down its outside.
{
  const p = part('fore');
  p.put('frame', cyl(0.095, 1.1, 'y', [1.06, 0.46, -0.02], 24), box(0.2, 0.22, 0.22, [1.06, 0, -0.02], 0.03), box(0.12, 0.16, 0.13, [1.21, 0.1, -0.02], 0.02), box(0.12, 0.14, 0.11, [1.21, 0.62, -0.02], 0.02));
  p.put('steel', cyl(0.115, 0.05, 'y', [1.06, 0.98, -0.02], 24));
  const arm = p.put('night', hull([...wall(0.12, 0.92, 1.19, -0.15, 0.1), ...wall(0.3, 0.89, 1.22, -0.2, 0.15), ...wall(0.7, 0.92, 1.2, -0.16, 0.13), ...wall(0.92, 0.95, 1.17, -0.12, 0.1)], 0.02));
  p.put('steel', studs(face(arm, [-1, 0, 0]), [[-0.6, 0], [0.6, 0]], 0.014));
  // Along the top, running back past the elbow to a point.
  const top = p.put('crimson', hull([[0.94, 0.2, 0.12], [1.18, 0.2, 0.12], [0.9, 0.3, 0.18], [1.21, 0.3, 0.18], [0.98, 0.32, 0.25], [1.13, 0.32, 0.25], [1.0, 0.86, 0.17], [1.12, 0.86, 0.17], [0.96, 0.82, 0.1], [1.16, 0.82, 0.1], [1.06, -0.3, 0.38], [1.03, -0.08, 0.22], [1.09, -0.08, 0.22]], 0.014));
  p.put('amber', panel(face(top, [0, 0.1, 1]), { on: [[-0.2, -0.5], [0.2, -0.5], [0.14, 0.5], [-0.14, 0.5]], h: 0.01, rim: 0.006 }));
  p.put('crimson', hull([...wall(0.74, 0.93, 1.19, -0.17, 0.12), ...wall(0.94, 0.96, 1.16, -0.13, 0.1)], 0.016));
  // The hand is the player's mech's, in its own paint.
  const paints = { light: 'night', indigo: 'crimson' };
  for (const [mat, s] of MECH_PARTS.hand) p.put(paints[mat] || mat, carried(s, [GRIP[0] - 1.0, GRIP[1] - 1.2, GRIP[2] + 0.01]));
}

// EDGE: the forearm's blade, a part of its own so that it can be taken off the
// arm: from behind the elbow to well past the fist, with a line of light down it.
{
  const p = part('edge'), at = (y, z, x) => [1.268 + x, y, z];
  p.put('steel', blade([[-0.62, -0.02], [-0.12, 0.14], [0.8, 0.13], [1.86, -0.05], [0.9, -0.19], [-0.1, -0.2]], 0.062, at));
  p.put('night', hull([[1.24, -0.2, 0.08], [1.24, -0.2, -0.12], [1.32, -0.12, 0.05], [1.32, -0.12, -0.09], [1.24, 0.86, 0.06], [1.24, 0.86, -0.1], [1.31, 0.74, 0.03], [1.31, 0.74, -0.07]], 0.012));
  p.put('amber', box(0.012, 0.7, 0.024, [1.322, 0.3, -0.02], 0.003), box(0.07, 0.62, 0.014, [1.268, 1.14, -0.035], 0.003));
}

// GREAT: the great blade, stage 6's: the two forearm blades locked together
// edge to edge into one, as long as the frame is tall, held in the fist. Made
// in the right hand, about the elbow, and carried in the left. Its flat lies
// level while the forearm does, so that a cut swung flat leads with an edge:
// two long halves either side of a seam that burns, a guard, and the two
// blades' roots swept back from it as prongs.
{
  const p = part('great'), [X, , Z] = GRIP;
  for (const [s, tip] of [[1, 5.95], [-1, 5.62]]) {
    const at = (y, x, z) => [X + s * x, y, Z + z];
    p.put('steel', blade([[1.36, 0.02], [1.44, 0.22], [2.1, 0.31], [2.6, 0.31], [2.7, 0.02]], 0.1, at, 0.6),
      blade([[2.62, 0.02], [2.66, 0.26], [4.6, 0.21], [tip - 0.4, 0.09], [tip, 0.02]], 0.085, at, 0.6));
    p.put('night', hull([[1.3, 0.05, 0.06], [1.3, 0.05, -0.06], [1.3, 0.24, 0.04], [1.3, 0.24, -0.04], [2.2, 0.05, 0.07], [2.2, 0.05, -0.07], [1.9, 0.18, 0.055], [1.9, 0.18, -0.055]].map(([y, x, z]) => at(y, x, z)), 0.01));
    // the prongs, swept back
    p.put('crimson', hull([[1.26, 0.18, 0.05], [1.26, 0.18, -0.05], [1.44, 0.3, 0.04], [1.44, 0.3, -0.04], [1.3, 0.4, 0.02], [1.3, 0.4, -0.02], [0.8, 0.46, 0.0], [1.1, 0.27, 0.02], [1.1, 0.27, -0.02]].map(([y, x, z]) => at(y, x, z)), 0.01));
  }
  p.put('frame', cyl(0.045, 0.56, 'y', [X, 1.1, Z], 16), box(0.44, 0.12, 0.15, [X, 1.34, Z], 0.02));
  p.put('steel', cyl(0.055, 0.03, 'y', [[X, 0.98, Z], [X, 1.26, Z]], 16));
  p.put('crimson', hull(slab([[X - 0.05, 0.86], [X + 0.05, 0.86], [X + 0.07, 0.8], [X, 0.68], [X - 0.07, 0.8]], 'top', Z - 0.05, Z + 0.05), 0.01));
  p.put('amber', box(0.032, 4.15, 0.06, [X, 3.5, Z], 0.004));
}

// WEAPON: a lance rifle held in the fist: a long dark body over the hand, a
// crimson cowl, two rails with the bore glowing between them, and a bayonet.
{
  const p = part('weapon'), [X, Y, Z] = GRIP, B = 0.2;
  p.put('frame', hull(slab([[Y - 0.08, B - 0.04], [Y + 0.05, B - 0.04], [Y + 0.03, Z - 0.17], [Y - 0.09, Z - 0.2]], 'side', X - 0.034, X + 0.034), 0.01));
  const rec = p.put('gun', block([[0.62, 0.1], [0.66, 0.3], [0.9, 0.36], [1.5, 0.34], [1.72, 0.27], [1.7, 0.12], [1.42, 0.07], [0.9, 0.09]], 0.095));
  p.put('crimson', block([[0.72, 0.31], [0.92, 0.41], [1.36, 0.4], [1.78, 0.29], [1.7, 0.26], [0.74, 0.27]], 0.082, 0.55, 0.01));
  p.vent('steel', vent(face(rec, [1, 0, 0]), [[0.1, -0.5], [0.7, -0.4], [0.7, 0.4], [0.1, 0.5]], { h: 0.016, t: 0.016, slats: 3, along: 'v' }), false, 'amber', 'frame');
  p.vent('steel', vent(face(rec, [-1, 0, 0]), [[-0.7, -0.4], [-0.1, -0.5], [-0.1, 0.5], [-0.7, 0.4]], { h: 0.016, t: 0.016, slats: 3, along: 'v' }), false, 'amber', 'frame');
  // the stock, back over the forearm
  p.put('gun', block([[0.66, 0.29], [0.64, 0.13], [0.44, 0.15], [0.12, 0.13], [0.06, 0.26], [0.3, 0.29]], 0.055, 0.7));
  // the rails, and the bore between them
  p.put('frame', cyl(0.036, 1.3, 'y', [X, 2.3, B], 20), cyl(0.06, 0.12, 'y', [X, 2.9, B], 6));
  p.put('gun', block([[1.6, B + 0.05], [1.62, B + 0.12], [2.3, B + 0.1], [2.72, B + 0.055], [2.7, B + 0.035]], 0.045, 0.6, 0.008), block([[1.6, B - 0.05], [1.62, B - 0.13], [2.3, B - 0.11], [2.72, B - 0.055], [2.7, B - 0.035]], 0.045, 0.6, 0.008));
  p.put('amber', box(0.082, 0.8, 0.018, [X, 2.16, B], 0.003));
  p.put('steel', cyl(0.05, 0.03, 'y', [[X, 2.76, B], [X, 2.8, B]], 20));
  // the bayonet
  p.put('steel', blade([[1.62, 0.06], [2.3, 0.1], [3.14, 0.12], [2.3, -0.04], [1.7, -0.06]], 0.04, (y, z, x) => [X + x, y, z]));
  p.put('bone', block([[1.5, 0.1], [1.52, -0.04], [1.72, -0.05], [1.78, 0.09]], 0.05, 0.7, 0.01));
}

// The legs are drawn slim below and filled out together here.
const leg = (s) => swell(s, 0.38, 1.16, 1.1);

// THIGH: a ridge down the front under a pointed plate.
{
  const p = part('thigh', leg);
  p.put('frame', cyl(0.125, 1.3, 'z', [0.37, 0.02, -1.16], 24), cyl(0.165, 0.32, 'x', KNEE, 28), box(0.2, 0.22, 0.24, [0.38, 0.04, -1.7], 0.03));
  p.put('steel', cyl(0.1, 0.38, 'x', KNEE, 24), rod([0.38, -0.21, -0.9], [0.38, -0.16, -1.6], 0.034));
  const thigh = p.put('night', hull([...deck(-0.6, 0.22, 0.52, -0.16, 0.16), [0.38, 0.24, -0.72], [0.16, 0.06, -0.98], [0.6, 0.06, -0.98], [0.38, 0.33, -1.0], [0.2, -0.2, -1.0], [0.56, -0.2, -1.0], [0.26, 0.2, -1.5], [0.5, 0.2, -1.5], ...deck(-1.62, 0.26, 0.5, -0.12, 0.17)], 0.022));
  p.put('crimson', hull([[0.36, 0.3, -0.7], [0.4, 0.3, -0.7], [0.24, 0.28, -0.92], [0.52, 0.28, -0.92], [0.38, 0.4, -1.02], [0.38, 0.29, -1.62], [0.27, 0.2, -1.0], [0.49, 0.2, -1.0], [0.38, 0.2, -1.5]], 0.014));
  const side = p.put('crimson', hull([[0.56, 0.14, -0.76], [0.56, -0.14, -0.78], [0.63, 0.1, -0.8], [0.63, -0.1, -0.82], [0.66, 0.08, -1.0], [0.66, -0.1, -1.0], [0.58, 0.0, -1.46], [0.54, 0.0, -1.4], [0.56, 0.16, -1.04], [0.56, -0.16, -1.04]], 0.014));
  p.vent('night', vent(face(side, [1, 0, 0]), [[-0.4, -0.7], [0.3, -0.7], [0.3, 0.7], [-0.4, 0.7]], { h: 0.014, t: 0.014, slats: 0 }), false, 'amber');
  p.put('steel', studs(face(thigh, [0, -1, 0]), [[-0.5, 0.5], [0.5, 0.5]], 0.014));
}

// SHIN: a blade down the front flaring to a hem over the ankle, a spike
// thrusting forward from the knee, a fin trailing from the calf.
{
  const p = part('shin', leg);
  p.put('frame', cyl(0.105, 1.5, 'z', [0.38, 0.0, -2.5], 24), box(0.2, 0.2, 0.26, [0.38, 0.02, -1.9], 0.03));
  p.put('steel', rod([0.38, -0.17, -2.9], [0.38, -0.14, -3.2], 0.028));
  // The calf, and the hem.
  const calf = p.put('night', hull([[0.24, 0.16, -1.92], [0.52, 0.16, -1.92], [0.26, -0.12, -1.9], [0.5, -0.12, -1.9], [0.18, 0.06, -2.2], [0.58, 0.06, -2.2], [0.22, -0.26, -2.2], [0.54, -0.26, -2.2], [0.24, -0.22, -2.56], [0.52, -0.22, -2.56], [0.28, -0.12, -2.9], [0.48, -0.12, -2.9], [0.28, 0.12, -2.9], [0.48, 0.12, -2.9]], 0.02));
  p.put('night', hull([...deck(-2.84, 0.27, 0.49, -0.14, 0.12), [0.38, 0.2, -2.84], [0.2, 0.1, -3.14], [0.56, 0.1, -3.14], [0.38, 0.26, -3.16], [0.22, -0.2, -3.12], [0.54, -0.2, -3.12]], 0.018));
  p.vent('crimson', vent(face(calf, [1, 0.1, 0], [0.58, 0, -2.3]), [[-0.4, -0.5], [0.4, -0.35], [0.4, 0.4], [-0.4, 0.5]], { h: 0.02, t: 0.018, slats: 3 }), false, 'amber', 'frame');
  // The blade down the front.
  const front = p.put('crimson', hull([[0.38, 0.32, -2.0], [0.24, 0.2, -2.02], [0.52, 0.2, -2.02], [0.2, 0.18, -2.26], [0.56, 0.18, -2.26], [0.38, 0.4, -2.28], [0.38, 0.25, -3.12], [0.28, 0.14, -2.76], [0.48, 0.14, -2.76]], 0.016));
  p.put('night', panel(face(front, [0.6, 1, -0.1], [0.45, 0.28, -2.6]), { w: 0.045, h: 0.014 }), panel(face(front, [-0.6, 1, -0.1], [0.31, 0.28, -2.6]), { w: 0.045, h: 0.014 }));
  // The knee: a cap, and the spike out of it.
  const cap = p.put('night', hull([[0.2, 0.18, -1.7], [0.56, 0.18, -1.7], [0.26, 0.2, -1.52], [0.5, 0.2, -1.52], [0.24, 0.3, -1.68], [0.52, 0.3, -1.68], [0.26, 0.3, -1.98], [0.5, 0.3, -1.98], [0.3, 0.12, -2.08], [0.46, 0.12, -2.08], [0.2, 0.08, -1.9], [0.56, 0.08, -1.9]], 0.018));
  p.put('steel', studs(face(cap, [1, 0.2, 0]), [[0, 0.3], [0, -0.3]], 0.016));
  p.put('bone', hull([[0.31, 0.24, -1.6], [0.45, 0.24, -1.6], [0.31, 0.26, -1.92], [0.45, 0.26, -1.92], [0.38, 0.34, -1.54], [0.34, 0.5, -1.62], [0.42, 0.5, -1.62], [0.38, 0.44, -1.84], [0.38, 0.52, -1.44]], 0.01),
    hull([[0.345, 0.4, -1.5], [0.415, 0.4, -1.5], [0.35, 0.44, -1.7], [0.41, 0.44, -1.7], [0.38, 0.82, -1.1], [0.38, 0.5, -1.4]], 0.006));
  // The calf fin, and the thruster over it.
  p.put('crimson', hull([[0.34, -0.14, -2.0], [0.42, -0.14, -2.0], [0.33, -0.2, -2.4], [0.43, -0.2, -2.4], [0.36, -0.44, -2.3], [0.4, -0.44, -2.3], [0.35, -0.3, -2.76], [0.41, -0.3, -2.76], [0.38, -0.78, -3.1]], 0.012));
  const [bell, lamp] = nozzle([0.38, -0.2, -2.1], 0.22, 0.1, 20);
  p.put('steel', bell); p.put('amber', lamp);
}

// FOOT: two long claws for a toe, an arch, and a heel with a spur.
{
  const p = part('foot', (s) => swell(s, 0.38, 1.14, 1.0));
  p.put('frame', ball(0.125, ANKLE), box(0.22, 0.3, 0.12, [0.38, 0.02, -3.38], 0.02)); p.put('steel', cyl(0.07, 0.32, 'x', ANKLE, 24));
  const arch = p.put('night', hull([[0.26, 0.1, -3.22], [0.5, 0.1, -3.22], [0.22, 0.06, -3.36], [0.54, 0.06, -3.36], [0.24, 0.5, -3.38], [0.52, 0.5, -3.38], [0.2, 0.46, SOLE], [0.56, 0.46, SOLE], [0.2, 0.02, SOLE], [0.56, 0.02, SOLE]], 0.016));
  p.put('crimson', panel(face(arch, [0, 0.4, 1]), { w: 0.035, h: 0.022 }));
  for (const s of [1, -1]) {
    const x = (v) => 0.38 + s * v;
    p.put('crimson', hull([[x(0.02), 0.44, -3.36], [x(0.17), 0.42, -3.38], [x(0.01), 0.42, SOLE], [x(0.2), 0.4, SOLE], [x(0.05), 0.76, -3.36], [x(0.15), 0.76, -3.38], [x(0.04), 0.82, SOLE], [x(0.18), 0.82, SOLE]], 0.012));
    p.put('bone', hull([[x(0.06), 0.72, -3.38], [x(0.14), 0.72, -3.39], [x(0.055), 0.72, SOLE], [x(0.16), 0.72, SOLE], [x(0.12), 0.94, -3.42], [x(0.15), 1.2, SOLE], [x(0.13), 1.14, SOLE + 0.02]], 0.006));
  }
  // The heel, and its spur.
  p.put('night', hull([[0.28, -0.1, -3.3], [0.48, -0.1, -3.3], [0.24, 0.0, SOLE], [0.52, 0.0, SOLE], [0.27, -0.34, -3.32], [0.49, -0.34, -3.32], [0.26, -0.38, SOLE], [0.5, -0.38, SOLE]], 0.014));
  p.put('bone', hull([[0.32, -0.3, -3.24], [0.44, -0.3, -3.24], [0.31, -0.34, -3.42], [0.45, -0.34, -3.42], [0.36, -0.46, -3.18], [0.4, -0.46, -3.18], [0.38, -0.8, -3.02], [0.38, -0.46, -3.38]], 0.008));
}

// BACK: one vane, made about its own root at the origin and rising along z: a
// long sabre with a short blade behind it and a thruster at the root. The frame
// carries four, set in an X. Its far end is where its light gathers.
{
  const p = part('back');
  const sab = (outline, t, y = 0, k = 0.55) => blade(outline.map(([x, z]) => [z, x]), t, (z, x, o) => [x, y + o, z], k, 0.008);
  const root = p.put('night', hull([[-0.14, 0.1, 0.02], [0.24, 0.1, 0.02], [-0.14, -0.1, 0.02], [0.24, -0.1, 0.02], [-0.1, 0.12, 0.36], [0.32, 0.1, 0.5], [-0.1, -0.12, 0.36], [0.32, -0.1, 0.5], [0.02, 0.07, 0.66], [0.02, -0.07, 0.66]], 0.018));
  p.vent('steel', vent(face(root, [0, 1, 0]), [[-0.4, -0.4], [0.3, -0.4], [0.4, 0.3], [-0.3, 0.2]], { h: 0.016, t: 0.016, slats: 2 }), false, 'amber', 'frame');
  p.vent('steel', vent(face(root, [0, -1, 0]), [[-0.3, -0.4], [0.4, -0.4], [0.3, 0.2], [-0.4, 0.3]], { h: 0.016, t: 0.016, slats: 2 }), false, 'amber', 'frame');
  // The sabre: two lengths, and a pale point.
  p.put('crimson', sab([[-0.08, 0.3], [0.3, 0.34], [0.38, 1.0], [0.36, 1.62], [0.1, 1.5], [0.02, 0.9]], 0.12), sab([[0.09, 1.38], [0.355, 1.5], [0.32, 2.2], [0.24, 2.66], [0.13, 2.5]], 0.088));
  p.put('bone', sab([[0.13, 2.42], [0.255, 2.5], [0.14, 3.12]], 0.056));
  p.put('amber', hull(slab([[0.17, 0.72], [0.215, 0.76], [0.225, 1.36], [0.19, 1.28]], 'front', -0.066, 0.066), 0));
  // The short blade behind it, set a step to one side.
  p.put('night', sab([[0.24, 0.16], [0.48, 0.5], [0.6, 1.1], [0.56, 2.0], [0.42, 1.3], [0.32, 0.6]], 0.075, -0.07));
  const [bell, lamp] = [cyl(0.115, 0.4, 'z', [0.08, -0.2, 0.26], 20), cyl(0.075, 0.02, 'z', [0.08, -0.2, 0.052], 20)];
  p.put('frame', bell, box(0.28, 0.22, 0.24, [0.03, 0, 0.02], 0.04)); p.put('amber', lamp);
  p.put('steel', cyl(0.085, 0.28, 'y', [0.03, 0, 0.04], 20), cyl(0.125, 0.03, 'z', [[0.08, -0.2, 0.16], [0.08, -0.2, 0.3]], 20));
}

export const RIVAL_PARTS = model.parts;
