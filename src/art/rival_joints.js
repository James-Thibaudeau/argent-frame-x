// rival_joints.js — where the rival frame's parts turn, in body space: y up,
// facing -z, the soles at y = SOLE. Parts for the left side are the right's
// with x flipped. WRITTEN BY tools/rival_model.mjs, which shapes the parts
// about these same points: change them there and run it again.

export const RIVAL_JOINTS = {
  WAIST: [0, -0.1, 0],
  NECK: [0, 1.22, -0.02],
  SHOULDER: [1, 0.88, 0],
  ELBOW: [1.06, -0.02, 0],
  GRIP: [1.06, -0.03, -1.15],
  MUZZLE: [1.06, 0.2, -2.97],
  HIP: [0.36, -0.55, 0],
  KNEE: [0.38, -1.78, -0.04],
  ANKLE: [0.38, -3.22, 0.02],
  BACK_HIGH: [0.3, 0.98, 0.58],
  BACK_LOW: [0.26, 0.56, 0.56],
  SOLE: -3.52,
};
