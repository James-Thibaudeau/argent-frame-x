// bay.js — the hangar's bay in plain numbers: how big it is, what stands in it
// close to the mech, and the camera's swing round it. `src/art/bay.js` builds
// it, `src/render.js` flies the camera by it, and the check holds the one to
// the other: nothing the camera could meet, or that would come between it and
// the mech.
//
// The mech is at the middle, facing -z; x is to its right, y up.

export const BAY = {
  WIDE: 17.5, LONG: 25,            // half its width and its length
  FLOOR: -4.6, ROOF: 14,
  KEPT: 13.2,                      // nothing that stands along the walls is nearer the middle than this
  WALK: { x: 13.6, y: 2.6 },       // the walkways: their edge, and how high
  SHUT: { w: 9.5, h: 13 },         // the shutters: half their width, and their height
};

// The gantry that has the mech by its back, with the crane it hangs from:
// blocks, each its middle, its size and its paint.
const BACK = 0.55, FACE = 3.4, FOOT = -3.6, TOP = 5.6, HIGH = TOP - FOOT + 1.2, MID = (TOP + 1.2 + FOOT) / 2;
export const CRANE = { y: TOP, z: 9 };
export const SPINE = { back: BACK, face: FACE, half: 1.35, foot: FOOT };
const both = (x, ...rest) => [[-x, ...rest], [x, ...rest]];
export const GANTRY = [
  [0, MID, FACE + 0.6, 1.8, HIGH, 0.7, 'dark'],                                               // the spine
  ...both(1.13, MID, FACE + 0.5, 0.44, HIGH, 0.9, 'grey'),
  ...[0, 1, 2, 3, 4, 5].map((k) => [0, -2.7 + k * 1.6, FACE + 0.2, 1.2, 0.5, 0.3, k & 1 ? 'indigo' : 'grey']),
  ...both(0.42, -0.1, (FACE + BACK) / 2 + 0.1, 0.2, 0.28, FACE - BACK, 'yellow'),            // its arms, to the mech's waist
  [0, -0.1, BACK + 0.12, 1.2, 0.42, 0.24, 'dark'],                                           // and the clamp there
  [0, 1.35, (FACE + 1.1) / 2 + 0.1, 0.3, 0.3, FACE - 1.1, 'yellow'],                         // another arm, higher
  [0, 1.35, 1.2, 0.56, 0.56, 0.24, 'dark'],                                                  // its clamp, between the shoulders
  [0, FOOT, FACE + 1.7, 2.7, 0.24, 3.4, 'grey'], [0, (FOOT + BAY.FLOOR) / 2, FACE + 1.7, 0.8, FOOT - BAY.FLOOR, 0.8, 'dark'],      // a stand to work from
  [0, TOP, (FACE + CRANE.z) / 2 + 0.7, 1.7, 1.1, CRANE.z - FACE, 'yellow'],                  // the boom it hangs by
  [0, TOP + 0.1, CRANE.z, 3.6, 2.1, 2.6, 'pale'],                                            // what runs along the crane
  ...[-0.95, 0.95].map((d) => [0, TOP, CRANE.z + d, 2 * BAY.WIDE - 2.6, 1.3, 0.5, 'yellow']),
];

// The camera: `out` from the mech, swinging `turn` either side of dead ahead.
export const SWING = { out: 10, turn: 2.2, low: -0.6, bob: 0.8, fov: 44 };
// Where it is at a time, from the mech: ahead (s), to the side (x), up (y).
// aside: how far it is moved to its own right, to leave the hangar's card its
// room. That takes it round the mech too, so the swing is begun that much
// short, or it would come round behind on one side.
export function swing(clock, aside = 0) {
  const a = Math.PI + SWING.turn * Math.sin(clock * 0.16) - Math.atan(aside / SWING.out), r = SWING.out;
  return { s: -Math.cos(a) * r, x: Math.sin(a) * r, y: SWING.low + SWING.bob * Math.sin(clock * 0.13) };
}
