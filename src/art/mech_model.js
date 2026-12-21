// mech_model.js — the shape of the player's mech, written as numbers. It is the
// mech of the start screen's picture (assets/ui/title.jpg): armour in flat
// facets with a chamfer along every edge, plate over plate with the dark frame
// showing between them. A prow chest with a louvred intake either side,
// shoulders whose horns sweep out and up, a small faceted helm between two
// blades, light plates over the hips and long indigo ones down the sides, tall
// indigo knees with louvred pods beside them, a banded ankle over a wedge of a
// foot, and blocky wings.
//
// Nearly every shape is a hull(): a list of corners (hard.js). Everything is
// in the makers' space: x to the mech's right, y forward, z up, the soles at
// z = SOLE. Parts with a left and a right are made for the right side. Each
// part sits where it belongs on the standing mech; the joints it turns about
// are in src/art/mech.js and must be kept in step with the numbers here.

import { hull, face, plate, panel, vent, groove, studs, sym, slab, deck, wall, box, cyl, ball, rod, bars, nozzle, swing, swell, partList } from './hard.js';

// ---- joints (the same numbers as src/art/mech.js, in the makers' axes) ----------
const HIP = [0.4, 0, -0.55], KNEE = [0.4, 0.02, -1.72], ANKLE = [0.4, 0, -3.12], SOLE = -3.4;
const ELBOW = [1.0, 0, 0];
const WRIST = [1.0, 1.03, 0], GRIP = [1.0, 1.2, -0.01];   // GRIP is the middle of the fist: a gun's own origin goes there

// Paints: grey, light, indigo, orange and gun are armour; frame and steel the
// dark inner structure; cyan and visor lamps (PAINT in materials.js).

const model = partList(), part = model.part;
const SQ = (a = 0.75, b = a) => [[-a, -b], [a, -b], [a, b], [-a, b]];   // an opening as wide and tall as this on its face

// TORSO: a prow between two louvred breasts, a stomach of overlapping plates,
// light collar plates, and a pack behind with two bells.
{
  const p = part('torso');
  // The frame it hangs on.
  p.put('frame',
    hull([...deck(-0.3, -0.18, 0.18, -0.16, 0.15), ...deck(0.4, -0.3, 0.3, -0.22, 0.18)], 0.02),
    hull([...deck(0.3, -0.42, 0.42, -0.24, 0.2), ...deck(1.06, -0.5, 0.5, -0.26, 0.16)], 0.02),
    cyl(0.115, 0.34, 'z', [0, 0, 1.2], 24), cyl(0.2, 0.4, 'x', [[0.76, 0, 0.85], [-0.76, 0, 0.85]], 28));
  p.put('steel', cyl(0.135, 0.03, 'z', [[0, 0, 1.12], [0, 0, 1.2]], 24), cyl(0.225, 0.05, 'x', [[0.86, 0, 0.85], [-0.86, 0, 0.85]], 28));
  p.two('steel', rod([0.1, 0.1, 1.0], [0.07, 0.09, 1.3], 0.022), rod([0.24, -0.12, -0.05], [0.28, -0.16, 0.36], 0.03));
  // The prow.
  const prow = p.put('indigo', hull(sym([[0.15, 0.2, 1.12], [0.23, 0.36, 1.02], [0.24, 0.5, 0.86], [0.06, 0.74, 0.76], [0.05, 0.71, 0.7], [0.21, 0.45, 0.56], [0.06, 0.35, 0.16], [0.1, 0.1, 0.18], [0.22, 0.05, 0.9]]), 0.022));
  // The light plate at the throat, and the keel's little shield under it.
  p.put('light', panel(face(prow, [0, 0.7, 0.75]), { on: [[-0.5, 0.9], [0.5, 0.9], [0.62, 0.15], [0.3, -0.35], [-0.3, -0.35], [-0.62, 0.15]], h: 0.03, rim: 0.02 }));
  p.two('orange', panel(face(prow, [0.6, 0.7, -0.35]), { on: [[-0.1, -0.05], [0.25, 0.16], [0.25, 0.26], [-0.1, 0.05]], h: 0.012, rim: 0.004 }));
  // The breasts, with their intakes.
  const breast = p.two('indigo', hull([[0.16, 0.24, 1.12], [0.2, 0.5, 0.95], [0.21, 0.53, 0.78], [0.24, 0.36, 0.47], [0.54, 0.14, 1.09], [0.68, 0.27, 0.86], [0.7, 0.25, 0.72], [0.6, 0.14, 0.54], [0.58, -0.18, 1.07], [0.71, -0.16, 0.86], [0.72, -0.16, 0.72], [0.6, -0.16, 0.54], [0.16, -0.18, 1.11], [0.2, -0.16, 0.46]], 0.022));
  const intake = p.two('indigo', plate([[0.2, 0.57, 0.8], [0.5, 0.41, 0.83], [0.7, 0.29, 0.76], [0.62, 0.24, 0.56], [0.24, 0.45, 0.5]], 0.2, 0.018));
  p.vent('light', vent(face(intake, intake.n), [[-0.78, 0.66], [0.3, 0.7], [0.82, 0.3], [0.6, -0.42], [-0.62, -0.62]], { h: 0.045, t: 0.024, slats: 3 }), true);
  // Over each a mantle sloping to the front, with a small lamp let into it.
  const mantle = p.two('indigo', plate([[0.21, 0.24, 1.16], [0.55, 0.14, 1.13], [0.68, 0.3, 0.9], [0.6, 0.37, 0.86], [0.25, 0.53, 0.93]], 0.09, 0.016)), top = face(mantle, mantle.n);
  p.two('frame', groove(top, [[-0.5, -0.8], [-0.4, 0.1], [0.1, 0.4], [0.2, 0.9]], 0.01));
  p.vent('light', vent(top, [[0.3, -0.15], [0.62, -0.15], [0.62, 0.3], [0.3, 0.3]], { h: 0.022, t: 0.018, slats: 0 }), true, 'cyan');
  p.two('steel', studs(face(breast, [1, 0.2, 0]), [[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.6], [0.6, -0.6]]));
  // Under the breasts: a rib with a square port in it.
  const rib = p.two('indigo', hull([[0.16, 0.32, 0.56], [0.16, 0.26, 0.3], [0.52, 0.2, 0.56], [0.4, 0.14, 0.24], [0.55, -0.14, 0.56], [0.42, -0.14, 0.24], [0.16, -0.1, 0.26]], 0.02));
  p.vent('grey', vent(face(rib, [0.35, 0.9, -0.25]), SQ(0.42, 0.4), { h: 0.025, t: 0.022, slats: 1 }), true, 'orange', 'frame');
  // The stomach: a column of indigo plates, grey ones lapping them each side.
  p.put('indigo',
    hull(sym([[0.1, 0.29, 0.3], [0.13, 0.27, 0.18], [0.07, 0.25, 0.08], [0.12, 0.05, 0.3], [0.1, 0.05, 0.08]]), 0.016),
    hull(sym([[0.08, 0.25, 0.1], [0.13, 0.24, 0.0], [0.09, 0.22, -0.12], [0.12, 0.02, 0.08], [0.1, 0.02, -0.12]]), 0.016));
  p.two('grey',
    hull([[0.1, 0.25, 0.29], [0.3, 0.19, 0.33], [0.36, 0.12, 0.2], [0.3, 0.13, 0.07], [0.14, 0.23, 0.08], [0.33, -0.08, 0.3], [0.3, -0.08, 0.07], [0.12, -0.02, 0.1]], 0.016),
    hull([[0.11, 0.22, 0.09], [0.26, 0.17, 0.09], [0.3, 0.1, -0.02], [0.25, 0.13, -0.14], [0.12, 0.2, -0.13], [0.27, -0.1, 0.08], [0.24, -0.1, -0.14], [0.1, -0.04, -0.1]], 0.016));
    // The collar: a light plate standing either side of the neck, and one behind it.
  const collar = p.two('light', hull([[0.17, 0.26, 1.07], [0.3, 0.22, 1.09], [0.24, 0.06, 1.24], [0.36, 0.02, 1.2], [0.27, -0.2, 1.36], [0.42, -0.2, 1.26], [0.2, -0.24, 1.04], [0.46, -0.22, 1.06], [0.34, 0.16, 1.04]], 0.016));
  p.two('frame', groove(face(collar, [0.7, 0.3, 0.7]), [[-0.7, -0.2], [0.2, -0.2], [0.5, 0.3]]));
  p.put('grey', hull(sym([[0.2, -0.22, 1.05], [0.24, -0.24, 1.34], [0.18, -0.36, 1.4], [0.22, -0.42, 1.05], [0.1, -0.2, 1.3]]), 0.018));
  // The pack.
  const pack = p.put('grey', hull(sym([[0.36, -0.22, 1.1], [0.4, -0.22, 0.42], [0.28, -0.22, 0.24], [0.26, -0.5, 1.12], [0.32, -0.66, 0.94], [0.33, -0.68, 0.62], [0.24, -0.56, 0.32]]), 0.024));
  const spine = p.put('indigo', hull(sym([[0.1, -0.44, 1.2], [0.16, -0.56, 1.1], [0.14, -0.78, 0.9], [0.11, -0.8, 0.62], [0.06, -0.62, 0.36], [0.16, -0.5, 0.4]]), 0.02));
  p.vent('grey', vent(face(spine, [0, -1, 0]), [[-0.6, -0.7], [0.6, -0.7], [0.62, 0.7], [-0.62, 0.7]], { h: 0.02, t: 0.02, slats: 4 }));
  p.two('indigo', panel(face(pack, [0.9, -0.4, 0.05]), { on: [[-0.7, -0.6], [0.75, -0.7], [0.75, 0.6], [-0.5, 0.75]], h: 0.024 }));
  p.two('light', panel(face(pack, [0.3, -0.6, 0.6]), { w: 0.05, h: 0.02 }));
  const [bell, lamp] = nozzle([0.2, -0.62, 0.46], 0.28, 0.14, 14);
  p.two('steel', bell); p.two('cyan', lamp);
  p.two('grey', hull([[0.07, -0.5, 0.56], [0.35, -0.5, 0.56], [0.37, -0.76, 0.52], [0.05, -0.76, 0.52], [0.09, -0.5, 0.36], [0.33, -0.5, 0.36], [0.06, -0.7, 0.44], [0.36, -0.7, 0.44]], 0.014));
  // Where the wings are hung.
  p.two('frame', cyl(0.11, 0.26, 'x', [0.46, -0.62, 0.98], 24), box(0.16, 0.2, 0.18, [0.4, -0.52, 0.96], 0.03), box(0.14, 0.2, 0.16, [0.38, -0.5, 0.58], 0.03));
}

// PELVIS: a light centre block with a port at its foot, light plates over the
// hips, long indigo ones down the sides, dark ones behind.
{
  const p = part('pelvis');
  const [bell, lamp] = nozzle([0, -0.32, -0.46], 0.16, 0.085, 35);
  p.put('frame',
    hull([...deck(-0.2, -0.26, 0.26, -0.22, 0.2), ...deck(-0.55, -0.24, 0.24, -0.2, 0.2), ...deck(-0.84, -0.09, 0.09, -0.12, 0.14)], 0.03),
    ball(0.2, HIP), ball(0.2, [-HIP[0], HIP[1], HIP[2]]), cyl(0.13, 0.95, 'x', [0, 0, HIP[2]], 24), bell);
  p.put('cyan', lamp);
  p.put('steel', cyl(0.16, 0.04, 'x', [[0.6, 0, HIP[2]], [-0.6, 0, HIP[2]]], 28), cyl(0.24, 0.04, 'z', [0, 0, -0.15], 28));
  // The belt, and the block at its centre.
  p.put('grey', hull(sym([[0.3, 0.2, -0.17], [0.33, 0.24, -0.27], [0.28, 0.2, -0.38], [0.32, -0.2, -0.17], [0.34, -0.22, -0.3], [0.28, -0.2, -0.38]]), 0.018));
  const cod = p.put('grey', hull(sym([[0.13, 0.3, -0.2], [0.16, 0.4, -0.36], [0.1, 0.42, -0.74], [0.08, 0.36, -0.86], [0.15, 0.1, -0.2], [0.17, 0.12, -0.42], [0.09, 0.14, -0.86]]), 0.02));
  p.put('light', hull(sym([[0.15, 0.36, -0.3], [0.165, 0.43, -0.37], [0.155, 0.43, -0.42], [0.17, 0.24, -0.32], [0.17, 0.26, -0.42]]), 0.012));
  p.put('indigo', hull(sym([[0.1, 0.24, -0.12], [0.13, 0.34, -0.2], [0.1, 0.42, -0.34], [0.14, 0.2, -0.3]]), 0.016));
  p.vent('light', vent(face(cod, [0, 1, -0.1]), [[-0.5, -0.92], [0.5, -0.92], [0.6, -0.42], [-0.6, -0.42]], { h: 0.045, t: 0.02, slats: 0 }), false, 'orange');
  // Over the hips.
  const front = p.two('light', hull([[0.17, 0.3, -0.2], [0.55, 0.24, -0.18], [0.6, 0.3, -0.26], [0.57, 0.34, -0.4], [0.33, 0.4, -0.55], [0.22, 0.4, -0.64], [0.18, 0.38, -0.34], [0.2, 0.2, -0.24], [0.56, 0.18, -0.3], [0.24, 0.32, -0.6]], 0.018));
  p.two('grey', panel(face(front, [0, 1, 0.1], [0.3, 0.4, -0.5]), { on: [[-0.6, -0.7], [-0.15, -0.35], [0.05, 0.0], [-0.55, -0.05]], h: 0.014, rim: 0.012 }));
  p.two('orange', panel(face(front, [0.1, 1, 0.2], [0.4, 0.36, -0.3]), { on: [[0.3, 0.3], [0.75, 0.36], [0.72, 0.46], [0.28, 0.38]], h: 0.01, rim: 0.004 }));
  p.two('steel', studs(face(front, [0.1, 1, 0.2], [0.4, 0.36, -0.3]), [[-0.72, 0.6], [0.72, 0.0]], 0.014));
  // Down the sides: a hinge block, and the long plate from it, turned out at its foot.
  const hinge = p.two('indigo', hull([[0.58, 0.24, -0.14], [0.7, 0.22, -0.16], [0.8, 0.2, -0.36], [0.8, 0.18, -0.52], [0.62, 0.26, -0.48], [0.58, -0.24, -0.14], [0.7, -0.22, -0.16], [0.8, -0.2, -0.36], [0.8, -0.18, -0.52], [0.62, -0.26, -0.48]], 0.02));
  p.vent('grey', vent(face(hinge, [1, 0, 0]), SQ(0.55, 0.6), { h: 0.024, t: 0.022, slats: 2 }), true);
  const side = p.two('indigo', hull([[0.66, 0.26, -0.42], [0.82, 0.2, -0.44], [0.9, 0.22, -0.74], [0.76, 0.29, -0.76], [1.0, 0.09, -1.34], [0.92, 0.12, -1.36], [0.98, -0.06, -1.46], [0.66, -0.26, -0.42], [0.82, -0.22, -0.44], [0.91, -0.24, -0.8], [0.76, -0.3, -0.8]], 0.02));
  p.two('indigo', panel(face(side, [1, 0, 0.1], [0.85, 0, -0.9]), { w: 0.05, h: 0.018 }));
  p.two('orange', panel(face(side, [0.3, 1, 0], [0.76, 0.24, -0.6]), { on: [[-0.3, 0.1], [0.3, 0.1], [0.3, 0.35], [-0.3, 0.35]], h: 0.01, rim: 0.004 }));
  // Behind.
  const rear = p.two('indigo', hull([[0.14, -0.26, -0.2], [0.54, -0.22, -0.2], [0.58, -0.3, -0.36], [0.16, -0.36, -0.36], [0.52, -0.4, -0.86], [0.3, -0.44, -1.12], [0.18, -0.42, -0.8], [0.5, -0.32, -0.84], [0.28, -0.38, -1.08], [0.18, -0.24, -0.4], [0.56, -0.2, -0.4]], 0.02));
  p.two('grey', panel(face(rear, [0, -1, 0.1], [0.35, -0.4, -0.6]), { w: 0.07, h: 0.018 }));
}

// HEAD: a small faceted helm: a brow that comes down to a point over a broad V
// of visor, a light block over the crown, a mask with a sharp chin, and a tall
// blade standing off each ear.
{
  const p = part('head');
  p.put('frame', cyl(0.1, 0.18, 'z', [0, 0, 1.26], 24),
    hull(sym([[0.14, 0.2, 1.62], [0.16, 0.16, 1.4], [0.02, 0.29, 1.56], [0.02, 0.28, 1.4], [0.16, -0.16, 1.62], [0.13, -0.14, 1.3]]), 0.01));
  const dome = p.put('grey', hull(sym([[0.2, 0.12, 1.62], [0.215, -0.06, 1.62], [0.17, -0.27, 1.58], [0.08, 0.27, 1.7], [0.17, 0.14, 1.76], [0.18, -0.08, 1.78], [0.13, -0.28, 1.74], [0.06, 0.17, 1.85], [0.1, 0.02, 1.9], [0.09, -0.16, 1.9], [0.06, -0.26, 1.84]]), 0.014));
  p.put('grey', hull(sym([[0.17, -0.02, 1.62], [0.15, -0.27, 1.6], [0.1, -0.28, 1.38], [0.15, -0.1, 1.34]]), 0.014));
  // The brow.
  p.put('indigo', hull(sym([[0.0, 0.36, 1.575], [0.1, 0.27, 1.62], [0.205, 0.13, 1.67], [0.225, 0.0, 1.69], [0.04, 0.29, 1.72], [0.14, 0.17, 1.76], [0.19, 0.0, 1.76], [0.03, 0.2, 1.6], [0.17, 0.0, 1.66]]), 0.01));
  // The light block over the crown, its front end open.
  const crown = p.put('light', hull(sym([[0.05, 0.3, 1.72], [0.065, 0.2, 1.86], [0.06, 0.02, 1.95], [0.04, -0.14, 1.95], [0.05, -0.24, 1.86], [0.08, 0.1, 1.8], [0.08, -0.16, 1.84]]), 0.01));
  p.vent('light', vent(face(crown, [0, 0.8, 0.6]), SQ(0.62, 0.5), { h: 0.012, t: 0.012, slats: 0 }));
  // The visor: a broad V, narrowing to its outer ends.
  p.two('visor', hull([[0.0, 0.325, 1.5], [0.0, 0.33, 1.548], [0.1, 0.262, 1.548], [0.09, 0.262, 1.598], [0.185, 0.14, 1.622], [0.18, 0.15, 1.642], [0.0, 0.26, 1.52], [0.16, 0.1, 1.62], [0.09, 0.2, 1.57]], 0));
  // The mask, and the chin.
  const mask = p.put('light', hull(sym([[0.0, 0.33, 1.49], [0.012, 0.34, 1.4], [0.11, 0.25, 1.53], [0.1, 0.24, 1.38], [0.05, 0.28, 1.3], [0.17, 0.12, 1.58], [0.15, 0.1, 1.38], [0.02, 0.2, 1.3]]), 0.008));
  p.two('frame', groove(face(mask, [0.6, 0.8, 0]), [[-0.4, -0.3], [0.5, -0.05]], 0.014), groove(face(mask, [0.6, 0.8, 0]), [[-0.4, -0.6], [0.4, -0.38]], 0.014));
  p.put('indigo', hull(sym([[0.012, 0.35, 1.35], [0.0, 0.3, 1.22], [0.05, 0.28, 1.34], [0.04, 0.24, 1.24], [0.03, 0.18, 1.3]]), 0.006));
  // The jaw, and the ear with its lamp.
  p.two('indigo', hull([[0.11, 0.21, 1.42], [0.18, 0.12, 1.5], [0.19, -0.08, 1.48], [0.09, 0.22, 1.29], [0.15, 0.08, 1.27], [0.16, -0.12, 1.34], [0.1, 0.0, 1.3]], 0.01));
  const ear = p.two('grey', hull([[0.17, 0.1, 1.58], [0.245, 0.06, 1.6], [0.255, -0.1, 1.62], [0.18, -0.17, 1.6], [0.17, 0.08, 1.4], [0.235, 0.03, 1.42], [0.24, -0.1, 1.42], [0.18, -0.16, 1.44], [0.24, -0.06, 1.72], [0.19, -0.12, 1.72], [0.2, 0.02, 1.7]], 0.01));
  p.vent('light', vent(face(ear, [1, 0.1, 0]), SQ(0.42, 0.5), { h: 0.012, t: 0.014, slats: 0 }), true, 'orange');
  // The blades.
  const blade = p.two('indigo', hull([[0.2, 0.07, 1.6], [0.25, 0.05, 1.61], [0.2, -0.16, 1.6], [0.25, -0.16, 1.61], [0.24, 0.05, 1.74], [0.29, 0.01, 1.76], [0.25, -0.21, 1.8], [0.3, -0.22, 1.82], [0.375, -0.33, 2.12], [0.385, -0.37, 2.13]], 0.008));
  p.two('grey', panel(face(blade, [1, 0, -0.4], [0.3, -0.1, 1.9]), { w: 0.02, h: 0.008, rim: 0.008 }));
  p.put('cyan', box(0.05, 0.02, 0.05, [0, -0.285, 1.5]));
  p.put('steel', box(0.1, 0.03, 0.09, [0, -0.272, 1.5], 0.01));
}

// THE CRESTS a better frame wears on its helm: a comb from Mk II, the V from
// Mk III, and from Mk IV a second, taller pair behind it.
{
  const comb = part('comb');
  comb.put('indigo', hull(sym([[0.022, 0.16, 1.88], [0.03, 0.04, 1.92], [0.012, 0.02, 2.02], [0.012, -0.3, 2.16], [0.03, -0.26, 1.86], [0.006, -0.44, 2.18]]), 0.006));
  comb.put('visor', hull(sym([[0.034, 0.1, 1.935], [0.034, -0.2, 1.96], [0.034, -0.2, 1.978], [0.034, 0.1, 1.95]]), 0));
  const v = part('crest');
  const gem = v.put('indigo', hull(sym([[0.03, 0.38, 1.66], [0.05, 0.33, 1.78], [0.0, 0.385, 1.76], [0.055, 0.28, 1.62], [0.05, 0.26, 1.78], [0.0, 0.36, 1.6]]), 0.006));
  v.put('visor', panel(face(gem, [0, 1, 0]), { w: 0.018, h: 0.012, rim: 0.006 }));
  v.two('light', hull([[0.03, 0.35, 1.72], [0.035, 0.31, 1.79], [0.03, 0.29, 1.7], [0.2, 0.24, 1.9], [0.22, 0.22, 1.98], [0.2, 0.2, 1.9], [0.46, 0.1, 2.26], [0.465, 0.09, 2.28]], 0.006));
  v.two('orange', hull([[0.05, 0.345, 1.69], [0.06, 0.31, 1.71], [0.05, 0.29, 1.67], [0.27, 0.22, 1.86], [0.28, 0.21, 1.87], [0.27, 0.2, 1.86]], 0.004));
  const crown = part('crown');
  const tall = crown.two('indigo', hull([[0.13, 0.0, 1.8], [0.17, -0.02, 1.8], [0.12, -0.22, 1.82], [0.16, -0.24, 1.82], [0.19, -0.14, 2.06], [0.2, -0.34, 2.1], [0.23, -0.2, 2.08], [0.25, -0.52, 2.5], [0.255, -0.56, 2.51]], 0.008));
  crown.two('visor', panel(face(tall, [1, 0.2, 0]), { on: [[-0.1, -0.7], [0.06, -0.7], [-0.32, 0.4], [-0.38, 0.4]], h: 0.012, rim: 0.004 }));
  crown.two('light', hull([[0.17, 0.05, 1.77], [0.22, 0.0, 1.76], [0.2, -0.2, 1.77], [0.14, -0.24, 1.78], [0.15, 0.02, 1.86], [0.19, -0.02, 1.87], [0.17, -0.2, 1.88]], 0.008));
}

// UPPER ARM: a slab-sided arm under a broad shoulder: a light cap next to the
// collar, a deep front with a lamp across it (its plate is `pauldron`, below),
// a horn sweeping out and up, and a blade hanging outside the arm.
{
  const p = part('upper');
  p.put('frame', cyl(0.125, 0.5, 'z', [1.0, 0, 0.36], 24), cyl(0.16, 0.24, 'x', ELBOW, 28), box(0.12, 0.2, 0.2, [1.0, 0, 0.12], 0.03),
    hull([...slab([[-0.24, 0.58], [0.26, 0.58], [0.32, 0.84], [0.22, 1.1], [-0.22, 1.1], [-0.3, 0.84]], 'side', 0.82, 1.3)], 0.02));
  p.put('steel', cyl(0.11, 0.33, 'x', ELBOW, 24), cyl(0.05, 0.36, 'x', ELBOW, 16), rod([1.0, -0.15, 0.4], [1.0, -0.14, 0.06], 0.03), rod([1.0, 0.14, 0.4], [1.0, 0.12, 0.08], 0.025));
  const arm = p.put('grey', hull([...deck(0.62, 0.85, 1.15, -0.15, 0.17), ...deck(0.3, 0.82, 1.18, -0.18, 0.2), [0.86, 0.16, 0.13], [1.14, 0.16, 0.13], [0.86, -0.17, 0.18], [1.14, -0.17, 0.18]], 0.024));
  p.put('light', panel(face(arm, [0, 1, 0]), { on: [[-0.62, -0.72], [0.62, -0.72], [0.66, 0.2], [-0.66, 0.2]], h: 0.018 }));
  p.put('grey', panel(face(arm, [1, 0, 0]), { w: 0.05, h: 0.02 }));
  p.put('steel', studs(face(arm, [1, 0, 0]), [[-0.7, -0.3], [0.7, -0.3], [0.7, 0.75], [-0.7, 0.75]], 0.015, 0.012));
  // The cap.
  const cap = p.put('light', hull([[0.72, 0.26, 1.02], [0.76, 0.18, 1.24], [1.0, 0.2, 1.28], [1.06, 0.3, 1.08], [0.72, -0.28, 1.02], [0.76, -0.2, 1.24], [1.0, -0.22, 1.28], [1.06, -0.3, 1.08], [0.76, 0.3, 0.9], [1.04, 0.34, 0.92], [0.76, -0.3, 0.9], [1.04, -0.34, 0.92]], 0.02));
  p.vent('light', vent(face(cap, [-1, 0, 0.2]), SQ(0.6, 0.5), { h: 0.016, t: 0.02, slats: 2 }));
  p.put('frame', groove(face(cap, [0, 0, 1]), [[-0.9, 0.3], [-0.2, 0.3], [0.1, -0.2], [0.9, -0.2]]));
  // The body of the shoulder: top, back and outside.
  const body = p.put('indigo', hull([[0.98, 0.28, 1.16], [1.34, 0.26, 1.2], [1.42, 0.3, 0.98], [1.38, 0.24, 0.66], [1.0, 0.3, 0.9], [0.98, -0.3, 1.16], [1.34, -0.28, 1.2], [1.42, -0.32, 0.98], [1.36, -0.26, 0.6], [0.88, -0.38, 1.0], [0.86, -0.34, 0.58], [1.1, -0.42, 0.96], [1.1, -0.38, 0.56], [1.2, 0.2, 0.6]], 0.022));
  p.put('indigo', panel(face(body, [0.1, -1, 0]), { w: 0.06, h: 0.022 }));
  // The horn: a heavy root, a dark cleft, and the blade beyond it, cut off square.
  const root = p.put('indigo', hull([[1.22, 0.32, 1.22], [1.2, 0.36, 0.86], [1.6, 0.26, 1.34], [1.62, 0.3, 1.04], [1.22, -0.32, 1.22], [1.2, -0.36, 0.86], [1.6, -0.24, 1.34], [1.62, -0.28, 1.04], [1.3, 0.1, 1.32], [1.58, 0.06, 1.42], [1.3, -0.12, 1.32], [1.58, -0.08, 1.42], [1.36, 0.0, 0.8]], 0.02));
  // an orange line along the foot of the horn's face
  p.put('orange', hull([[1.3, 0.335, 0.92], [1.3, 0.32, 0.95], [1.58, 0.31, 1.06], [1.58, 0.3, 1.09], [1.3, 0.37, 0.91], [1.3, 0.36, 0.94], [1.58, 0.32, 1.06], [1.58, 0.315, 1.09]], 0));
  p.put('frame', hull([[1.56, 0.2, 1.34], [1.56, 0.22, 1.1], [1.74, 0.16, 1.4], [1.76, 0.18, 1.16], [1.56, -0.18, 1.34], [1.56, -0.2, 1.1], [1.74, -0.14, 1.4], [1.76, -0.16, 1.16]], 0.01));
  const tip = p.put('indigo', hull([[1.66, 0.22, 1.42], [1.68, 0.24, 1.08], [2.02, 0.1, 1.6], [2.0, 0.12, 1.38], [1.66, -0.2, 1.42], [1.68, -0.22, 1.08], [2.02, -0.1, 1.6], [2.0, -0.12, 1.38], [1.7, 0.02, 1.5], [2.04, 0.0, 1.64]], 0.016));
  p.put('light', panel(face(tip, [0.1, 1, 0]), { on: [[0.0, -0.4], [0.86, 0.1], [0.92, 0.72], [0.2, 0.52]], h: 0.014, rim: 0.012 }));
  p.put('light', panel(face(tip, [0.1, -1, 0]), { on: [[0.0, -0.4], [-0.86, 0.1], [-0.92, 0.72], [-0.2, 0.52]], h: 0.014, rim: 0.012 }));
  // The blade that hangs outside the arm.
  const flap = p.put('indigo', hull([[1.36, 0.2, 0.96], [1.46, 0.18, 0.96], [1.36, -0.24, 0.96], [1.46, -0.22, 0.96], [1.42, 0.2, 0.64], [1.54, 0.16, 0.62], [1.42, -0.22, 0.64], [1.54, -0.18, 0.62], [1.58, 0.06, 0.18], [1.62, 0.03, 0.18], [1.58, -0.06, 0.16]], 0.016));
  p.put('grey', panel(face(flap, [1, 0, 0.1], [1.56, 0, 0.5]), { w: 0.05, h: 0.016 }));
}

// PAULDRON: the shoulder's front plate, one of those that break away (see
// PLATES in src/art/mech.js), worn over the frame above.
{
  const p = part('pauldron', (s) => swell(s, 0.95, 1.12, 1.14));
  const front = p.put('indigo', hull([[0.78, 0.36, 1.08], [1.18, 0.38, 1.12], [1.3, 0.36, 0.98], [1.26, 0.42, 0.72], [1.02, 0.44, 0.5], [0.8, 0.42, 0.66], [0.8, 0.46, 0.94], [1.2, 0.48, 0.96], [0.8, 0.24, 1.0], [1.24, 0.24, 0.96], [1.02, 0.26, 0.54], [0.82, 0.26, 0.68]], 0.02));
  const f = face(front, [0, 1, -0.15]);
  p.vent('light', vent(f, [[-0.86, 0.42], [0.2, 0.62], [0.2, 0.78], [-0.86, 0.6]], { h: 0.02, t: 0.012, slats: 0 }), false, 'visor');
  p.put('orange', panel(f, { on: [[0.3, -0.3], [0.78, 0.26], [0.7, 0.34], [0.24, -0.18]], h: 0.01, rim: 0.004 }));
  p.put('light', panel(face(front, [0, 0.6, 0.8]), { on: [[-0.8, -0.5], [0.1, -0.5], [0.0, 0.5], [-0.8, 0.5]], h: 0.012 }));
  p.put('steel', studs(f, [[-0.75, -0.05], [0.0, -0.75]], 0.014));
}

// FOREARM: runs forward from the elbow to the wrist: a block with a light cuff,
// and a guard that stands up behind the elbow.
{
  const p = part('fore');
  p.put('frame', cyl(0.1, 1.1, 'y', [1.0, 0.48, 0], 24), box(0.2, 0.22, 0.22, [1.0, 0.0, 0], 0.03));
  p.put('steel', cyl(0.12, 0.05, 'y', [1.0, 1.0, 0], 24), cyl(0.075, 0.42, 'x', [1.0, 0, 0], 20));
  const arm = p.put('grey', hull([...wall(0.12, 0.85, 1.15, -0.13, 0.14), ...wall(0.3, 0.82, 1.19, -0.18, 0.18), ...wall(0.62, 0.84, 1.17, -0.16, 0.16)], 0.022));
  p.put('light', panel(face(arm, [0, 0, 1]), { on: [[-0.62, -0.8], [0.62, -0.8], [0.6, 0.6], [0.2, 0.86], [-0.2, 0.86], [-0.6, 0.6]], h: 0.022 }));
  p.put('orange', panel(face(arm, [0, 0, 1]), { on: [[-0.4, -0.5], [0.1, -0.5], [0.2, -0.38], [-0.4, -0.38]], h: 0.03, rim: 0.004 }));
  // The cuff.
  const cuff = p.put('light', hull([...wall(0.58, 0.82, 1.19, -0.15, 0.15), ...wall(0.7, 0.8, 1.21, -0.18, 0.18), ...wall(0.92, 0.83, 1.18, -0.16, 0.16)], 0.02));
  p.put('frame', groove(face(cuff, [0, 0, 1]), [[-0.95, 0.4], [-0.3, 0.4], [-0.1, 0.0], [0.95, 0.0]]), box(0.2, 0.06, 0.2, [1.0, 0.94, 0], 0.02));
  p.put('steel', studs(face(cuff, [0, 0, 1]), [[-0.7, -0.6], [0.7, -0.6]], 0.014));
  // The outside: a raised indigo spine with a lamp, running back past the elbow.
  const guard = p.put('indigo', hull([[1.14, 0.78, 0.1], [1.14, 0.78, -0.12], [1.24, 0.66, 0.08], [1.24, 0.66, -0.1], [1.14, 0.0, 0.2], [1.14, 0.06, -0.18], [1.28, 0.1, 0.16], [1.28, 0.14, -0.14], [1.16, -0.28, 0.32], [1.22, -0.26, 0.3], [1.15, -0.2, 0.0], [1.24, -0.16, 0.02]], 0.018));
  const out = face(guard, [1, 0.1, 0]);
  p.vent('grey', vent(out, [[0.0, -0.3], [0.62, -0.3], [0.62, 0.3], [0.0, 0.3]].map(([u, v]) => [u, v]), { h: 0.02, t: 0.016, slats: 0 }), false, 'cyan');
  p.put('grey', hull([[0.86, 0.26, 0.17], [1.12, 0.26, 0.17], [0.86, 0.04, 0.24], [1.12, 0.04, 0.24], [0.92, -0.12, 0.34], [1.06, -0.12, 0.34], [0.88, 0.18, 0.12], [1.1, 0.18, 0.12], [0.94, -0.06, 0.24], [1.04, -0.06, 0.24]], 0.014));
}

// HAND: turns on the wrist. The palm is on the outside, and the fingers go
// round the front of whatever it holds and back along the inside, the thumb
// over them. What it holds stands upright through the fist at GRIP. With
// nothing in it, it is a loosely closed hand.
{
  const p = part('hand');
  const [gx, gy, gz] = GRIP;
  const at = (x, y) => [gx + x, gy + y];
  const rows = [0.096, 0.032, -0.032, -0.096].map((z) => gz + z);
  // the joints of a finger, from its knuckle to its tip
  const J1 = at(0.1, 0.085), J2 = at(0.04, 0.125), J3 = at(-0.05, 0.1), J4 = at(-0.078, 0.01), J5 = at(-0.05, -0.045);
  const pins = (j, r) => cyl(r, 0.05, 'z', rows.map((z) => [...j, z]), 16);
  p.put('frame',
    cyl(0.08, 0.14, 'y', [WRIST[0], WRIST[1] + 0.02, WRIST[2]], 24),
    hull(slab([[gy - 0.13, -0.09], [gy - 0.13, 0.08], [gy - 0.04, 0.13], [gy + 0.1, 0.125], [gy + 0.115, 0], [gy + 0.09, -0.14], [gy - 0.06, -0.135]], 'side', gx + 0.046, gx + 0.115), 0.012),
    box(0.13, 0.085, 0.19, [gx + 0.03, gy - 0.095, gz], 0.025),
    bars(J2, J3, 0.05, 0.056, rows, 0.01), bars(J4, J5, 0.042, 0.052, rows, 0.01),
    bars(at(0.0, -0.1), at(-0.095, -0.065), 0.055, 0.06, [gz + 0.07], 0.012));
  p.put('steel',
    pins(J1, 0.034), pins(J2, 0.031), pins(J3, 0.03), pins(J4, 0.027),
    bars(J1, J2, 0.054, 0.058, rows, 0.012), bars(J3, J4, 0.046, 0.054, rows, 0.01),
    bars(at(-0.09, -0.075), at(-0.118, 0.035), 0.045, 0.056, [gz + 0.07], 0.012),
    cyl(0.095, 0.03, 'y', [WRIST[0], WRIST[1] + 0.005, WRIST[2]], 24));
  // the back of the hand
  const back = p.put('light', hull([[gx + 0.07, gy - 0.14, gz - 0.07], [gx + 0.07, gy - 0.14, gz + 0.07], [gx + 0.12, gy - 0.12, gz + 0.06], [gx + 0.12, gy - 0.12, gz - 0.06], [gx + 0.09, gy + 0.09, gz - 0.14], [gx + 0.09, gy + 0.09, gz + 0.14], [gx + 0.15, gy + 0.05, gz + 0.11], [gx + 0.15, gy + 0.05, gz - 0.11], [gx + 0.09, gy - 0.03, gz + 0.14], [gx + 0.09, gy - 0.03, gz - 0.14]], 0.012));
  p.put('indigo', panel(face(back, [1, 0, 0]), { w: 0.03, h: 0.012, rim: 0.01 }), box(0.016, 0.07, 0.048, rows.map((z) => [gx + 0.102, gy + 0.128, z]), 0.006));
}

// THE GUNS, each held in a hand: modelled about the grip at the origin, the
// way it points along +y, its bore BORE above the middle of the fist. The
// stock runs back over the forearm, so nothing behind the hand may come lower
// than about z = 0.27, which also clears the forearm's guard when the left
// hand rolls over for the blade. Both hands carry the same gun; the muzzles are MUZZLE
// in src/art/mech.js.
const BORE = 0.25;
// Something held upright in the fist, raked a little.
const grip = hull(slab([[-0.075, 0.2], [0.06, 0.2], [0.028, -0.16], [0.03, -0.2], [-0.085, -0.2], [-0.07, -0.16]], 'side', -0.036, 0.036), 0.012);
// A block of a gun: an outline from the side, as wide as `w`, its upper and
// lower edges drawn in to `k` of that.
const body = (outline, w, k = 0.7, chamfer = 0.012) => {
  const zs = outline.map((q) => q[1]), m = (Math.min(...zs) + Math.max(...zs)) / 2, h = (Math.max(...zs) - Math.min(...zs)) / 2;
  return hull([...outline.flatMap(([y, z]) => [[-w * k, y, z], [w * k, y, z]]), ...outline.flatMap(([y, z]) => { const zz = m + (z - m) * 0.55; return [[-w, y, zz], [w, y, zz]]; }), [0, outline[0][0], m + h * 0]], chamfer);
};

// RIFLE: the pulse rifle of the start screen's picture: dark, long and heavy.
// A stock over the forearm, a square sight with a lit lens, a deep receiver
// with a curved magazine ahead of the grip and a guard round the hand, a long
// slab-sided handguard with a bright edge along its top, and a slim muzzle.
{
  const p = part('rifle', (s) => swell(s, 1, 1.22));
  // The stock: two blocks and the butt.
  p.put('gun', body([[-0.12, 0.42], [-0.12, 0.25], [-0.44, 0.28], [-0.5, 0.42]], 0.07));
  const butt = p.put('gun', body([[-0.42, 0.45], [-0.4, 0.3], [-0.74, 0.29], [-0.82, 0.33], [-0.82, 0.44], [-0.76, 0.47]], 0.085));
  p.put('steel', body([[-0.8, 0.46], [-0.8, 0.29], [-0.86, 0.31], [-0.86, 0.45]], 0.075, 0.8, 0.008));
  p.put('indigo', panel(face(butt, [1, 0, 0]), { w: 0.03, h: 0.012, rim: 0.01 }), panel(face(butt, [-1, 0, 0]), { w: 0.03, h: 0.012, rim: 0.01 }));
  // The receiver.
  p.put('frame', grip, body([[-0.2, 0.36], [-0.14, 0.17], [0.72, 0.13], [0.9, 0.2], [0.9, 0.36]], 0.078, 0.8));
  const rec = p.put('gun', body([[-0.16, 0.44], [-0.1, 0.28], [0.36, 0.2], [0.62, 0.24], [0.66, 0.36], [0.56, 0.44]], 0.105));
  for (const s of [1, -1]) {
    p.put('indigo', panel(face(rec, [s, 0, 0]), { on: [[-0.72 * s, -0.5], [0.42 * s, -0.8], [0.72 * s, 0.1], [0.3 * s, 0.76], [-0.66 * s, 0.76]].map(([u, v]) => [u, v]), h: 0.014, rim: 0.012 }));
    p.put('steel', studs(face(rec, [s, 0, 0]), [[-0.86 * s, 0.3], [0.86 * s, 0.3]], 0.016, 0.014));
  }
  p.put('cyan', box(0.236, 0.15, 0.018, [0, 0.36, 0.3]));
  // The magazine, swept forward, and its shoe.
  p.put('frame', hull([[0.05, 0.36, 0.2], [-0.05, 0.36, 0.2], [0.05, 0.62, 0.2], [-0.05, 0.62, 0.2], [0.05, 0.4, 0.04], [-0.05, 0.4, 0.04], [0.05, 0.65, 0.06], [-0.05, 0.65, 0.06]], 0.012));
  const mag = p.put('gun', hull(slab([[0.4, 0.06], [0.62, 0.08], [0.74, -0.27], [0.53, -0.32]], 'side', -0.046, 0.046), 0.012));
  p.put('orange', panel(face(mag, [1, 0, 0]), { on: [[-0.7, -0.8], [-0.35, -0.8], [-0.35, 0.8], [-0.7, 0.8]], h: 0.008, rim: 0.004 }), panel(face(mag, [-1, 0, 0]), { on: [[0.7, -0.8], [0.35, -0.8], [0.35, 0.8], [0.7, 0.8]], h: 0.008, rim: 0.004 }));
  p.put('steel', hull(slab([[0.5, -0.3], [0.77, -0.235], [0.785, -0.28], [0.505, -0.35]], 'side', -0.058, 0.058), 0.008));
  // Round the hand.
  p.put('gun', hull(slab([[0.3, 0.14], [0.38, 0.14], [0.3, -0.17], [0.24, -0.17]], 'side', -0.028, 0.028), 0.008), hull(slab([[-0.02, -0.14], [0.29, -0.13], [0.26, -0.19], [-0.04, -0.2]], 'side', -0.028, 0.028), 0.008));
  // The sight.
  p.put('frame', box(0.05, 0.1, 0.12, [[0, 0.06, 0.47], [0, 0.42, 0.47]], 0.01));
  const sight = p.put('gun', body([[-0.12, 0.62], [-0.12, 0.52], [0.5, 0.49], [0.56, 0.52], [0.56, 0.64], [0.5, 0.66], [0.0, 0.66]], 0.072, 0.72));
  p.put('steel', body([[0.14, 0.675], [0.14, 0.48], [0.2, 0.48], [0.2, 0.675]], 0.08, 0.72, 0.006));
  p.put('gun', body([[0.44, 0.685], [0.44, 0.47], [0.62, 0.48], [0.62, 0.68]], 0.086, 0.76));
  p.put('cyan', box(0.11, 0.02, 0.12, [0, 0.62, 0.58]), box(0.178, 0.06, 0.05, [0, 0.56, 0.58]));
  // The handguard: a dark core, slabs down its sides, a bright rail along its top.
  p.put('frame', body([[0.6, 0.4], [0.6, 0.14], [1.76, 0.16], [1.82, 0.22], [1.82, 0.34], [1.78, 0.38]], 0.07, 0.8));
  const slabs = p.put('gun', body([[0.72, 0.43], [0.7, 0.26], [1.68, 0.24], [1.76, 0.3], [1.74, 0.39]], 0.098, 0.6));
  const under = p.put('gun', body([[0.78, 0.22], [0.86, 0.06], [1.24, 0.06], [1.34, 0.1], [1.66, 0.11], [1.72, 0.2]], 0.082, 0.7));
  p.put('steel', hull([...wall(0.7, -0.03, 0.03, 0.42, 0.455), ...wall(1.76, -0.026, 0.026, 0.38, 0.412)], 0.006));
  for (const s of [1, -1]) {
    p.put('light', panel(face(slabs, [s, 0, 0.6]), { on: [[-0.95, -0.1], [0.95, -0.1], [0.95, 0.72], [-0.95, 0.72]], h: 0.008, rim: 0.006 }));
    p.put('frame', panel(face(slabs, [s, 0, 0]), { on: [[0.3 * s, -0.5], [0.44 * s, -0.5], [0.48 * s, 0.4], [0.34 * s, 0.4]], h: 0.006, rim: 0.003 }), panel(face(slabs, [s, 0, 0]), { on: [[0.56 * s, -0.5], [0.7 * s, -0.5], [0.74 * s, 0.4], [0.6 * s, 0.4]], h: 0.006, rim: 0.003 }));
    p.put('cyan', panel(face(slabs, [s, 0, 0]), { on: [[-0.86 * s, -0.12], [-0.6 * s, -0.12], [-0.58 * s, 0.24], [-0.84 * s, 0.24]], h: 0.006, rim: 0.003 }));
    p.put('steel', studs(face(under, [s, 0, 0]), [[-0.7 * s, 0], [0.0, 0], [0.7 * s, 0]], 0.014, 0.01));
  }
  // The barrel, a tube under it, and the muzzle.
  p.put('gun', body([[1.74, 0.36], [1.74, 0.15], [1.9, 0.18], [1.9, 0.32]], 0.075, 0.6));
  p.put('steel', cyl(0.042, 0.34, 'y', [0, 1.96, BORE], 24), cyl(0.034, 0.16, 'y', [0, 1.86, 0.14], 20), cyl(0.068, 0.03, 'y', [[0, 2.02, BORE], [0, 2.07, BORE]], 24));
  p.put('frame', cyl(0.06, 0.24, 'y', [0, 2.18, BORE], 24), cyl(0.026, 0.02, 'y', [0, 1.945, 0.14], 16));
  p.put('steel', cyl(0.064, 0.02, 'y', [[0, 2.14, BORE], [0, 2.29, BORE]], 24));
  p.put('cyan', cyl(0.03, 0.014, 'y', [0, 2.305, BORE], 16));
}

// LANCE: the beam rifle of the lance array, out of the same shop: a deep
// receiver with a cell in it, drawn out into two long blades, one over the
// other, with the beam's light running between them.
{
  const p = part('lance', (s) => swell(s, 1, 1.15));
  p.put('frame', grip, cyl(0.028, 1.75, 'y', [0, 1.95, BORE], 20), body([[-0.2, 0.36], [-0.14, 0.17], [1.1, 0.16], [1.2, 0.22], [1.2, 0.33], [1.1, 0.36]], 0.07, 0.8));
  // stock
  const butt = p.put('gun', body([[-0.12, 0.42], [-0.12, 0.25], [-0.66, 0.29], [-0.8, 0.32], [-0.8, 0.42], [-0.6, 0.45]], 0.066));
  p.put('indigo', hull([[0.02, 0.3, 0.42], [-0.02, 0.3, 0.42], [0.02, -0.3, 0.42], [-0.02, -0.3, 0.42], [0.016, -0.12, 0.56], [-0.016, -0.12, 0.56], [0.008, -0.72, 0.64], [-0.008, -0.72, 0.64]], 0.006));
  // receiver
  const rec = p.put('gun', body([[-0.16, 0.44], [-0.1, 0.24], [0.3, 0.12], [0.86, 0.12], [1.06, 0.2], [1.06, 0.36], [0.8, 0.46]], 0.108));
  for (const s of [1, -1]) {
    p.put('indigo', panel(face(rec, [s, 0, 0]), { on: [[-0.9 * s, 0.1], [-0.3 * s, -0.4], [0.2 * s, -0.4], [0.86 * s, 0.1], [0.6 * s, 0.76], [-0.8 * s, 0.76]], h: 0.014, rim: 0.012 }));
    p.put('light', panel(face(butt, [s, 0, 0]), { w: 0.034, h: 0.01, rim: 0.01 }));
  }
  p.put('steel', cyl(0.125, 0.12, 'x', [0, 0.46, 0.06], 28), cyl(0.07, 0.2, 'x', [0, 0.46, 0.06], 24), box(0.2, 0.05, 0.3, [0, 1.1, BORE + 0.01], 0.014));
  p.put('cyan', cyl(0.045, 0.215, 'x', [0, 0.46, 0.06], 20), box(0.246, 0.26, 0.018, [0, 0.62, 0.3]));
  // the blades
  const over = p.put('gun', hull([[0.05, 0.94, 0.33], [-0.05, 0.94, 0.33], [0.06, 1.0, 0.42], [-0.06, 1.0, 0.42], [0.02, 1.16, 0.5], [-0.02, 1.16, 0.5], [0.052, 1.9, 0.36], [-0.052, 1.9, 0.36], [0.016, 1.9, 0.45], [-0.016, 1.9, 0.45], [0.04, 2.3, 0.3], [-0.04, 2.3, 0.3], [0.006, 2.92, 0.29], [-0.006, 2.92, 0.29]], 0.01));
  const under = p.put('gun', hull([[0.05, 0.94, 0.18], [-0.05, 0.94, 0.18], [0.06, 1.02, 0.09], [-0.06, 1.02, 0.09], [0.02, 1.16, 0.0], [-0.02, 1.16, 0.0], [0.05, 1.8, 0.14], [-0.05, 1.8, 0.14], [0.016, 1.8, 0.06], [-0.016, 1.8, 0.06], [0.04, 2.1, 0.205], [-0.04, 2.1, 0.205], [0.006, 2.62, 0.21], [-0.006, 2.62, 0.21]], 0.01));
  for (const s of [1, -1]) {
    p.put('light', panel(face(over, [s, 0, 0.4], [0, 1.5, 0.44]), { w: 0.02, h: 0.01, rim: 0.006 }), panel(face(under, [s, 0, -0.4], [0, 1.4, 0.06]), { w: 0.02, h: 0.01, rim: 0.006 }));
  }
  p.put('steel', box(0.05, 0.06, 0.22, [[0, 1.42, BORE], [0, 1.9, BORE]], 0.012));
  p.put('orange', box(0.13, 0.05, 0.03, [0, 1.02, 0.45], 0.006));
  p.put('cyan', box(0.022, 1.5, 0.06, [0, 1.98, BORE]), cyl(0.034, 0.02, 'y', [0, 2.8, BORE], 16));
}

// The legs are drawn a little too slim below, and filled out together here.
const leg = (s) => swell(s, 0.42, 1.2, 1.12), sole = (s) => swell(s, 0.41, 1.22, 1.04);

// THIGH: a deep faceted block, cut away at the top for the hip and at the
// front of its foot for the knee, coming to a point either side of the joint.
// Its front plate is `cuisse`, below.
{
  const p = part('thigh', leg);
  p.put('frame', cyl(0.15, 1.1, 'z', [0.4, 0.01, -1.15], 24), cyl(0.18, 0.4, 'x', KNEE, 28),
    hull([...deck(-0.66, 0.28, 0.54, 0.08, 0.22), ...deck(-1.5, 0.3, 0.52, 0.06, 0.2)], 0.02));
  p.put('steel', cyl(0.125, 0.47, 'x', KNEE, 24), cyl(0.2, 0.05, 'x', [[0.58, 0.02, -1.72], [0.22, 0.02, -1.72]], 28), cyl(0.05, 0.5, 'x', KNEE, 16), box(0.2, 0.06, 0.08, [[0.4, 0.2, -0.72], [0.4, 0.22, -0.62]], 0.016), rod([0.4, -0.16, -1.2], [0.4, -0.15, -1.66], 0.04));
  // each side: outer and inner
  const out = p.put('grey', hull([[0.52, 0.2, -0.66], [0.52, -0.2, -0.62], [0.62, 0.16, -0.72], [0.62, -0.18, -0.7], [0.68, 0.22, -1.0], [0.69, -0.2, -1.0], [0.52, 0.27, -1.0], [0.52, -0.26, -1.0], [0.52, 0.22, -1.42], [0.66, 0.16, -1.36], [0.66, -0.16, -1.36], [0.52, -0.2, -1.46], [0.55, 0.06, -1.74], [0.62, 0.04, -1.7], [0.56, -0.08, -1.72]], 0.022));
  const inn = p.put('grey', hull([[0.28, 0.2, -0.76], [0.28, -0.2, -0.76], [0.21, 0.14, -0.84], [0.21, -0.16, -0.84], [0.17, 0.18, -1.06], [0.17, -0.18, -1.06], [0.28, 0.27, -1.02], [0.28, -0.26, -1.02], [0.28, 0.22, -1.42], [0.18, 0.14, -1.36], [0.18, -0.16, -1.36], [0.28, -0.2, -1.46], [0.24, 0.06, -1.72], [0.19, 0.0, -1.68], [0.24, -0.08, -1.7]], 0.022));
  p.put('grey', hull([[0.26, -0.18, -0.64], [0.54, -0.18, -0.64], [0.26, -0.28, -1.0], [0.54, -0.28, -1.0], [0.28, -0.24, -1.34], [0.52, -0.24, -1.34], [0.28, -0.1, -0.7], [0.52, -0.1, -0.7], [0.28, -0.1, -1.4], [0.52, -0.1, -1.4]], 0.02));
  const side = face(out, [1, 0, 0]);
  p.put('indigo', panel(side, { w: 0.05, h: 0.022 }));
  p.put('steel', studs(face(out, [1, 0.1, 0.4]), [[-0.6, 0], [0.6, 0]], 0.016));
  p.put('frame', groove(face(inn, [-1, 0, 0]), [[-0.9, 0.3], [0, 0.3], [0.3, -0.1], [0.9, -0.1]]));
}
// CUISSE: the thigh's front plate, one that breaks away.
{
  const p = part('cuisse', leg);
  const f = p.put('light', hull([[0.27, 0.2, -0.64], [0.33, 0.26, -0.68], [0.33, 0.2, -0.7], [0.23, 0.22, -0.8], [0.26, 0.3, -0.84], [0.53, 0.2, -0.64], [0.48, 0.26, -0.68], [0.57, 0.22, -0.8], [0.54, 0.3, -0.84], [0.22, 0.27, -1.1], [0.27, 0.34, -1.1], [0.58, 0.27, -1.1], [0.53, 0.34, -1.1], [0.27, 0.24, -1.44], [0.3, 0.3, -1.42], [0.53, 0.24, -1.44], [0.5, 0.3, -1.42]], 0.018));
  const low = face(f, [0, 1, -0.1], [0.4, 0.3, -1.25]), up = face(f, [0, 1, 0.1], [0.4, 0.3, -0.95]);
  p.put('grey', panel(low, { w: 0.045, h: 0.016 }), panel(up, { w: 0.045, h: 0.016 }));
  p.put('steel', studs(up, [[-0.7, 0.62], [0.7, 0.62]], 0.014, 0.02), studs(low, [[-0.7, -0.7], [0.7, -0.7]], 0.014, 0.02));
}

// SHIN: narrow above the ankle and flaring to a hem over it, with a pod either
// side of the calf: an intake in its front, a bell behind. The tall knee is
// `greave`, below.
{
  const p = part('shin', leg);
  p.put('frame', cyl(0.12, 1.4, 'z', [0.4, 0, -2.4], 24), box(0.22, 0.24, 0.22, [0.4, 0.04, -1.78], 0.03),
    hull([[0.27, 0.22, -1.62], [0.53, 0.22, -1.62], [0.25, 0.28, -1.9], [0.55, 0.28, -1.9], [0.29, 0.2, -2.42], [0.51, 0.2, -2.42], [0.28, 0.0, -1.66], [0.52, 0.0, -1.66], [0.28, 0.0, -2.42], [0.52, 0.0, -2.42]], 0.02));
  p.put('steel', rod([0.4, -0.15, -2.8], [0.4, -0.13, -3.12], 0.035), box(0.18, 0.03, 0.04, [[0.4, 0.27, -1.8], [0.4, 0.285, -1.92], [0.4, 0.28, -2.04]], 0.008));
  // the leg itself
  const calf = p.put('grey', hull([[0.26, 0.2, -2.1], [0.54, 0.2, -2.1], [0.2, 0.05, -2.1], [0.6, 0.05, -2.1], [0.24, -0.24, -2.1], [0.56, -0.24, -2.1], [0.31, 0.19, -2.62], [0.49, 0.19, -2.62], [0.24, 0.04, -2.6], [0.56, 0.04, -2.6], [0.29, -0.18, -2.62], [0.51, -0.18, -2.62]], 0.02));
  const hem = p.put('grey', hull([[0.31, 0.2, -2.56], [0.49, 0.2, -2.56], [0.24, 0.04, -2.56], [0.56, 0.04, -2.56], [0.29, -0.18, -2.56], [0.51, -0.18, -2.56], [0.29, 0.27, -2.94], [0.51, 0.27, -2.94], [0.2, 0.08, -2.94], [0.6, 0.08, -2.94], [0.27, -0.2, -2.92], [0.53, -0.2, -2.92], [0.33, 0.23, -3.04], [0.47, 0.23, -3.04]], 0.02));
  p.put('light', panel(face(hem, [0, 1, 0.1]), { on: [[-0.7, -0.8], [0.7, -0.8], [0.62, 0.62], [0.0, 0.9], [-0.62, 0.62]], h: 0.018 }));
  p.put('frame', groove(face(hem, [0.8, 0.6, 0.1]), [[-0.5, 0.9], [-0.3, 0.1], [0.4, -0.2], [0.5, -0.9]]), groove(face(calf, [0, -1, 0]), [[-0.9, -0.3], [0.9, -0.3]]));
  p.put('orange', panel(face(hem, [0, 1, 0.1]), { on: [[-0.3, -0.66], [0.3, -0.66], [0.28, -0.58], [-0.28, -0.58]], h: 0.026, rim: 0.003 }));
  // the pods
  for (const s of [1, -1]) {
    const x = (v) => 0.4 + s * v, pt = (v, y, z) => [x(v), y, z];
    const pod = p.put('indigo', hull([pt(0.14, 0.12, -1.86), pt(0.24, 0.06, -1.8), pt(0.3, -0.12, -1.78), pt(0.2, -0.34, -1.82), pt(0.14, 0.2, -2.06), pt(0.3, 0.13, -2.06), pt(0.38, -0.1, -2.06), pt(0.24, -0.42, -2.08), pt(0.14, 0.17, -2.36), pt(0.29, 0.1, -2.34), pt(0.34, -0.12, -2.36), pt(0.22, -0.36, -2.4), pt(0.13, 0.02, -2.62), pt(0.21, -0.06, -2.64), pt(0.14, -0.24, -2.62), pt(0.02, -0.1, -1.9), pt(0.02, -0.3, -2.3)], 0.022));
    const f = face(pod, [s * 0.35, 1, 0]);
    p.vent('light', vent(f, [[-0.66, 0.86], [0.66, 0.86], [0.66, -0.7], [-0.66, -0.82]], { h: 0.035, t: 0.026, slats: 4 }));
    p.put('indigo', panel(face(pod, [s, -0.35, 0.1]), { w: 0.05, h: 0.018 }));
    p.put('orange', panel(face(pod, [s, 0.4, 0], pt(0.35, 0, -2.2)), { on: [[-0.5, -0.2], [0.5, -0.2], [0.5, 0.06], [-0.5, 0.06]], h: 0.01, rim: 0.004 }));
  }
  // the bell between them, under a fin
  const [bell, lamp] = nozzle([0.4, -0.27, -2.2], 0.24, 0.13, 20);
  p.put('steel', bell); p.put('cyan', lamp);
  const fin = p.put('indigo', hull([[0.36, -0.28, -1.9], [0.44, -0.28, -1.9], [0.35, -0.44, -2.02], [0.45, -0.44, -2.02], [0.38, -0.64, -2.02], [0.42, -0.64, -2.02], [0.36, -0.3, -2.06], [0.44, -0.3, -2.06], [0.39, -0.78, -2.3], [0.41, -0.78, -2.3]], 0.012));
  p.put('light', panel(face(fin, [0, -0.3, 1]), { w: 0.02, h: 0.01, rim: 0.006 }));
}
// GREAVE: the tall knee, one that breaks away: from well above the joint to
// half way down the shin, a grey plate let into its top and a slot at its foot.
{
  const p = part('greave', leg);
  const top = p.put('indigo', hull([[0.31, 0.24, -1.24], [0.49, 0.24, -1.24], [0.29, 0.38, -1.3], [0.51, 0.38, -1.3], [0.25, 0.46, -1.76], [0.55, 0.46, -1.76], [0.2, 0.34, -1.72], [0.6, 0.34, -1.72], [0.21, 0.2, -1.64], [0.59, 0.2, -1.64], [0.21, 0.24, -1.86], [0.59, 0.24, -1.86], [0.27, 0.42, -1.9], [0.53, 0.42, -1.9]], 0.02));
  const low = p.put('indigo', hull([[0.25, 0.46, -1.74], [0.55, 0.46, -1.74], [0.2, 0.34, -1.74], [0.6, 0.34, -1.74], [0.21, 0.2, -1.8], [0.59, 0.2, -1.8], [0.27, 0.4, -2.2], [0.53, 0.4, -2.2], [0.22, 0.3, -2.12], [0.58, 0.3, -2.12], [0.31, 0.3, -2.46], [0.49, 0.3, -2.46], [0.4, 0.27, -2.54], [0.28, 0.2, -2.36], [0.52, 0.2, -2.36]], 0.02));
  p.vent('light', vent(face(top, [0, 1, 0.25]), [[-0.66, -0.3], [0.66, -0.3], [0.68, 0.9], [-0.68, 0.9]], { h: 0.02, t: 0.024, slats: 0 }), false, 'grey');
  p.put('frame', groove(face(top, [0, 1, 0.25]), [[-0.4, 0.5], [0.4, 0.5]], 0.012));
  p.vent('light', vent(face(low, [0, 1, -0.35]), [[-0.28, -0.62], [0.28, -0.62], [0.32, 0.56], [-0.32, 0.56]], { h: 0.03, t: 0.02, slats: 0 }));
  p.put('orange', panel(face(top, [0.7, 0.7, 0]), { on: [[-0.2, -0.5], [0.3, -0.5], [0.3, -0.4], [-0.2, -0.4]], h: 0.01, rim: 0.003 }));
}

// FOOT: a light band round the ankle with a wing either side, over a wedge: a
// light instep, an indigo toe cut off square, and a heel block of its own.
{
  const p = part('foot', sole);
  p.put('frame', ball(0.14, ANKLE), hull([[0.27, 0.3, -3.2], [0.53, 0.3, -3.2], [0.27, -0.26, -3.16], [0.53, -0.26, -3.16], [0.25, 0.5, -3.38], [0.55, 0.5, -3.38], [0.25, -0.34, -3.38], [0.55, -0.34, -3.38]], 0.014));
  p.put('steel', cyl(0.075, 0.42, 'x', ANKLE, 20), box(0.1, 0.05, 0.12, [0.4, 0.24, -3.1], 0.012));
  // the band
  const band = p.put('light', hull([[0.26, 0.25, -2.98], [0.54, 0.25, -2.98], [0.2, 0.3, -3.12], [0.6, 0.3, -3.12], [0.27, 0.32, -3.2], [0.53, 0.32, -3.2], [0.18, 0.06, -3.0], [0.62, 0.06, -3.0], [0.17, 0.04, -3.18], [0.63, 0.04, -3.18]], 0.016));
  p.put('steel', studs(face(band, [0, 1, 0]), [[-0.62, 0.0], [0.62, 0.0]], 0.014));
  for (const s of [1, -1]) {
    const q = (v, y, z) => [0.4 + s * v, y, z];
    const wing = p.put('grey', hull([q(0.2, 0.12, -3.0), q(0.27, 0.08, -3.02), q(0.2, 0.08, -3.24), q(0.27, 0.05, -3.22), q(0.19, -0.14, -2.86), q(0.27, -0.14, -2.86), q(0.19, -0.2, -3.18), q(0.27, -0.18, -3.16), q(0.2, -0.32, -2.7), q(0.25, -0.32, -2.7), q(0.2, -0.36, -2.9), q(0.24, -0.35, -2.9)], 0.014));
    p.put('light', panel(face(wing, [s, 0, 0]), { w: 0.035, h: 0.014, rim: 0.012 }));
  }
  p.put('grey', hull([[0.24, -0.16, -3.02], [0.56, -0.16, -3.02], [0.26, -0.27, -3.0], [0.54, -0.27, -3.0], [0.24, -0.18, -3.18], [0.56, -0.18, -3.18], [0.28, -0.29, -3.16], [0.52, -0.29, -3.16]], 0.014));
  // the wedge
  const step = p.put('light', hull([[0.31, 0.2, -3.13], [0.49, 0.2, -3.13], [0.27, 0.14, -3.18], [0.53, 0.14, -3.18], [0.33, 0.74, -3.3], [0.47, 0.74, -3.3], [0.29, 0.72, -3.33], [0.51, 0.72, -3.33], [0.27, 0.14, -3.36], [0.53, 0.14, -3.36]], 0.012));
  p.vent('light', vent(face(step, [0, 0.3, 1]), [[-0.42, -0.62], [0.42, -0.62], [0.36, -0.2], [-0.36, -0.2]], { h: 0.012, t: 0.014, slats: 1 }));
  p.put('indigo', hull([[0.29, 0.6, -3.24], [0.51, 0.6, -3.24], [0.29, 0.9, -3.31], [0.51, 0.9, -3.31], [0.23, 0.56, -3.31], [0.57, 0.56, -3.31], [0.22, 0.54, SOLE], [0.58, 0.54, SOLE], [0.27, 0.95, SOLE], [0.53, 0.95, SOLE]], 0.014));
  p.put('frame', box(0.11, 0.06, 0.05, [0.4, 0.92, -3.365], 0.008));
  for (const s of [1, -1]) {
    const q = (v, y, z) => [0.4 + s * v, y, z];
    p.put('indigo', hull([q(0.12, 0.14, -3.17), q(0.17, 0.1, -3.2), q(0.13, -0.1, -3.18), q(0.2, 0.14, -3.32), q(0.2, 0.14, SOLE), q(0.18, -0.12, SOLE), q(0.1, 0.66, -3.31), q(0.17, 0.62, -3.34), q(0.175, 0.62, SOLE), q(0.1, 0.62, SOLE), q(0.1, -0.12, SOLE)], 0.014));
  }
  const heel = p.put('indigo', hull([[0.29, -0.2, -3.2], [0.51, -0.2, -3.2], [0.27, -0.22, SOLE], [0.53, -0.22, SOLE], [0.31, -0.44, -3.14], [0.49, -0.44, -3.14], [0.29, -0.54, SOLE], [0.51, -0.54, SOLE]], 0.016));
  p.put('grey', panel(face(heel, [0, -1, 0.2]), { w: 0.035, h: 0.012 }));
}

// BINDER: a wing, made about its own root at the origin and rising along z: a
// louvred housing, a long blade out of it with a light tip, and a second,
// shorter one standing further out.
{
  const p = part('binder');
  p.put('frame', cyl(0.13, 0.42, 'z', [0.1, -0.17, 0.3], 24), box(0.3, 0.24, 0.3, [0.04, 0, 0.06], 0.05),
    hull([[0.1, 0.06, 0.8], [0.4, 0.06, 0.86], [0.1, -0.06, 0.8], [0.4, -0.06, 0.86], [0.18, 0.05, 1.16], [0.46, 0.05, 1.12], [0.18, -0.05, 1.16], [0.46, -0.05, 1.12]], 0.01));
  p.put('steel', cyl(0.09, 0.3, 'y', [0.04, 0, 0.06], 20), cyl(0.15, 0.04, 'z', [[0.1, -0.17, 0.16], [0.1, -0.17, 0.3]], 24));
  p.put('cyan', cyl(0.09, 0.02, 'z', [0.1, -0.17, 0.08], 20));
  const house = p.put('grey', hull([[-0.12, 0.1, 0.08], [0.24, 0.1, 0.02], [-0.16, 0.12, 0.36], [0.4, 0.12, 0.34], [-0.04, 0.09, 0.84], [0.42, 0.09, 0.96], [0.14, 0.07, 1.02], [-0.12, -0.12, 0.08], [0.24, -0.12, 0.02], [-0.16, -0.14, 0.36], [0.4, -0.14, 0.34], [-0.04, -0.1, 0.84], [0.42, -0.1, 0.96], [0.14, -0.08, 1.02]], 0.02));
  for (const d of [1, -1]) p.vent('light', vent(face(house, [0, d, 0]), [[-0.7, -0.1], [-0.02, -0.1], [-0.02, 0.62], [-0.5, 0.62]].map(([u, v]) => [u * -d, v]), { h: 0.024, t: 0.024, slats: 4 }));
  const blade = p.put('indigo', hull([[0.08, 0.055, 0.98], [0.48, 0.055, 0.92], [0.2, 0.05, 1.46], [0.62, 0.05, 1.4], [0.46, 0.03, 2.14], [0.66, 0.03, 2.02], [0.08, -0.055, 0.98], [0.48, -0.055, 0.92], [0.2, -0.05, 1.46], [0.62, -0.05, 1.4], [0.46, -0.03, 2.14], [0.66, -0.03, 2.02]], 0.014));
  p.put('light', hull([[0.44, 0.045, 1.9], [0.67, 0.045, 1.84], [0.54, 0.024, 2.42], [0.66, 0.024, 2.32], [0.44, -0.045, 1.9], [0.67, -0.045, 1.84], [0.54, -0.024, 2.42], [0.66, -0.024, 2.32]], 0.012));
  for (const d of [1, -1]) {
    p.put('grey', panel(face(blade, [0, d, 0], [0.45, 0, 1.6]), { w: 0.05, h: 0.012 }));
    p.put('orange', hull([[0.6, d * 0.04, 1.3], [0.635, d * 0.04, 1.42], [0.65, d * 0.04, 1.7], [0.62, d * 0.04, 1.42], [0.6, d * 0.06, 1.32], [0.63, d * 0.06, 1.44], [0.642, d * 0.056, 1.66], [0.615, d * 0.06, 1.44]], 0));
  }
  const second = p.put('indigo', hull([[0.3, -0.02, 0.24], [0.44, -0.02, 0.2], [0.34, -0.03, 0.6], [0.66, -0.03, 0.44], [0.92, -0.05, 1.18], [1.04, -0.05, 1.04], [0.3, -0.12, 0.24], [0.44, -0.12, 0.2], [0.34, -0.13, 0.6], [0.66, -0.13, 0.44], [0.92, -0.1, 1.18], [1.04, -0.1, 1.04]], 0.014));
  p.put('light', hull([[0.84, -0.035, 1.0], [0.98, -0.035, 0.86], [1.08, -0.06, 1.44], [1.16, -0.06, 1.3], [0.84, -0.115, 1.0], [0.98, -0.115, 0.86], [1.08, -0.09, 1.44], [1.16, -0.09, 1.3]], 0.012));
  for (const d of [1, -1]) p.put('grey', panel(face(second, [0, d, 0]), { w: 0.05, h: 0.012 }));
  p.put('cyan', swing(box(0.02, 0.25, 0.3, [-0.07, 0, 0.6]), 0.24, [-0.07, 0, 0.6]));
}

// WING: what an energy wing is thrown from: a slim arm of its own, hung where
// the lower binder is, with three slots along it. Made about its root, rising
// along z. The light is drawn in code (src/art/mech.js), from WING_SLOTS there.
{
  const p = part('wing');
  p.put('frame', box(0.24, 0.24, 0.26, [0.02, 0, 0.04], 0.04), hull(slab([[0.0, 0.1], [0.2, 0.1], [0.62, 1.3], [0.52, 1.3]], 'front', -0.05, 0.05), 0.01));
  p.put('steel', cyl(0.1, 0.3, 'y', [0.02, 0, 0.04], 24));
  const arm = p.put('indigo', hull([[-0.1, 0.09, 0.14], [0.12, 0.09, 0.1], [0.0, 0.1, 0.5], [0.22, 0.1, 0.42], [0.42, 0.05, 1.42], [0.52, 0.05, 1.38], [0.56, 0.02, 1.72], [-0.1, -0.09, 0.14], [0.12, -0.09, 0.1], [0.0, -0.1, 0.5], [0.22, -0.1, 0.42], [0.42, -0.05, 1.42], [0.52, -0.05, 1.38], [0.56, -0.02, 1.72]], 0.016));
  for (const d of [1, -1]) p.put('light', panel(face(arm, [0, d, 0], [0.3, 0, 1]), { w: 0.03, h: 0.014, rim: 0.012 }));
  for (const [x, z] of [[0.2, 0.36], [0.35, 0.78], [0.5, 1.2]]) {
    p.put('grey', hull([[x - 0.06, 0.08, z - 0.12], [x + 0.14, 0.05, z - 0.04], [x + 0.02, 0.08, z + 0.14], [x + 0.2, 0.04, z + 0.12], [x - 0.06, -0.08, z - 0.12], [x + 0.14, -0.05, z - 0.04], [x + 0.02, -0.08, z + 0.14], [x + 0.2, -0.04, z + 0.12]], 0.01));
    p.put('cyan', hull([[x + 0.12, 0.03, z - 0.02], [x + 0.18, 0.03, z + 0.1], [x + 0.15, 0.03, z - 0.02], [x + 0.21, 0.03, z + 0.1], [x + 0.12, -0.03, z - 0.02], [x + 0.18, -0.03, z + 0.1], [x + 0.15, -0.03, z - 0.02], [x + 0.21, -0.03, z + 0.1]], 0));
  }
}

// BIT: a floating blade.
{
  const p = part('bit');
  const blade = p.put('indigo', hull([[0.08, 0.05, 0.0], [-0.08, 0.05, 0.0], [0.08, -0.05, 0.0], [-0.08, -0.05, 0.0], [0.18, 0.02, 0.42], [-0.18, 0.02, 0.42], [0.18, -0.02, 0.42], [-0.18, -0.02, 0.42], [0.0, 0.075, 0.46], [0.0, -0.075, 0.46], [0.015, 0.008, 1.4], [-0.015, -0.008, 1.4]], 0.01));
  for (const s of [1, -1]) for (const d of [1, -1]) p.put('light', panel(face(blade, [s * 0.4, d, 0.05], [s * 0.08, 0, 0.8]), { w: 0.024, h: 0.01, rim: 0.008 }));
  p.put('cyan', box(0.02, 0.13, 0.42, [0, 0, 0.62]), cyl(0.05, 0.02, 'z', [0, 0, -0.025], 16));
  p.put('frame', cyl(0.075, 0.08, 'z', [0, 0, 0.02], 16));
}

// EMITTER: the homing lasers' pod, which rides between the collar and the
// shoulder shield, and its lid, hinged at the back. Both are about the hinge,
// at the pod's back edge, top. Under the lid is a row of four cells.
{
  const p = part('emitter');
  const pod = p.put('grey', hull([...wall(-0.1, -0.09, 0.09, -0.16, -0.04), ...wall(0.06, -0.13, 0.13, -0.19, -0.015), ...wall(0.62, -0.13, 0.13, -0.18, -0.015), ...wall(0.8, -0.085, 0.085, -0.15, -0.06)], 0.014));
  p.put('indigo', panel(face(pod, [1, 0, 0]), { w: 0.035, h: 0.014 }), panel(face(pod, [-1, 0, 0]), { w: 0.035, h: 0.014 }));
  p.put('frame', box(0.2, 0.56, 0.05, [0, 0.34, -0.012], 0.01), box(0.09, 0.2, 0.2, [0, 0.28, -0.22], 0.02), cyl(0.04, 0.24, 'x', [0, 0, -0.01], 20));
  p.put('steel', cyl(0.055, 0.05, 'y', [0, 0.79, -0.105], 20), cyl(0.05, 0.14, 'x', [0, 0.28, -0.3], 20));
  p.put('cyan', box(0.13, 0.085, 0.02, [[0, 0.16, 0.014], [0, 0.29, 0.014], [0, 0.42, 0.014], [0, 0.55, 0.014]]), cyl(0.036, 0.02, 'y', [0, 0.815, -0.105], 20));
  const lid = part('lid');
  const top = lid.put('light', hull([...wall(-0.08, -0.1, 0.1, 0.02, 0.05), ...wall(0.06, -0.125, 0.125, 0.02, 0.07), ...wall(0.52, -0.125, 0.125, 0.02, 0.07), ...wall(0.7, -0.09, 0.09, 0.018, 0.03), [-0.07, 0.12, 0.1], [0.07, 0.12, 0.1], [-0.07, 0.46, 0.1], [0.07, 0.46, 0.1]], 0.01));
  lid.put('indigo', panel(face(top, [0, 0, 1]), { w: 0.02, h: 0.012, rim: 0.01 }));
  lid.put('orange', box(0.256, 0.04, 0.02, [0, 0.12, 0.05]));
}

// BLADE: the folding blade, which rides under the left forearm. It is made
// unfolded, pointing forward, about its hinge at the origin; folded, it is
// turned right over to lie back along the arm (src/art/mech.js). The hinge is
// round, so it looks the same either way. The back of the blade is low where
// it passes under the fist and rises beyond it: a broad shield of a thing, as
// in the picture, with a lit edge and lit seams. The light it cuts with is
// drawn in code.
{
  const p = part('blade');
  p.put('frame', cyl(0.1, 0.045, 'x', [[0.07, 0, 0], [-0.07, 0, 0]], 24), box(0.07, 0.3, 0.08, [0, 0.12, 0.005], 0.02), hull([[0.03, 0.3, 0.05], [-0.03, 0.3, 0.05], [0.03, 0.3, -0.05], [-0.03, 0.3, -0.05], [0.03, 1.2, 0.07], [-0.03, 1.2, 0.07], [0.03, 1.2, -0.02], [-0.03, 1.2, -0.02]], 0.008));
  p.put('steel', cyl(0.07, 0.2, 'x', [0, 0, 0], 24));
  const spine = p.put('indigo', hull([[0.036, 0.2, 0.055], [-0.036, 0.2, 0.055], [0.04, 0.24, -0.02], [-0.04, 0.24, -0.02], [0.034, 0.66, 0.06], [-0.034, 0.66, 0.06], [0.04, 0.68, -0.02], [-0.04, 0.68, -0.02]], 0.01));
  const fore = p.put('grey', hull([[0.03, 0.66, 0.07], [-0.03, 0.66, 0.07], [0.044, 0.66, 0.0], [-0.044, 0.66, 0.0], [0.024, 0.84, 0.2], [-0.024, 0.84, 0.2], [0.044, 0.9, 0.08], [-0.044, 0.9, 0.08], [0.016, 1.36, 0.16], [-0.016, 1.36, 0.16], [0.03, 1.36, 0.05], [-0.03, 1.36, 0.05], [0.005, 1.84, 0.03], [-0.005, 1.84, 0.03], [0.03, 0.7, -0.02], [-0.03, 0.7, -0.02], [0.02, 1.4, 0.0], [-0.02, 1.4, 0.0]], 0.01));
  for (const s of [1, -1]) {
    p.put('indigo', panel(face(fore, [s, 0, 0.3]), { w: 0.024, h: 0.01, rim: 0.008 }));
    p.put('light', panel(face(spine, [s, 0, 0.1]), { w: 0.014, h: 0.008, rim: 0.006 }));
    p.put('orange', panel(face(fore, [s, 0, 0.1], [0, 0.8, 0]), { on: [[-0.2, -0.1], [0.0, -0.1], [0.0, 0.1], [-0.2, 0.1]], h: 0.012, rim: 0.004 }));
  }
  p.put('cyan', hull([[0.014, 0.24, -0.02], [-0.014, 0.24, -0.02], [0.014, 1.4, -0.0], [-0.014, 1.4, -0.0], [0.004, 0.3, -0.055], [-0.004, 0.3, -0.055], [0.004, 1.42, -0.035], [-0.004, 1.42, -0.035], [0.002, 1.86, 0.024], [-0.002, 1.86, 0.024]], 0));
}

export const MECH_PARTS = model.parts;
