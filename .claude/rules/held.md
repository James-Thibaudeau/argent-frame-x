---
paths:
  - "src/{held,battlecar,door}.js"
  - "src/art/{battlecar,door}.js"
  - "tools/check/{battlecar,door}.mjs"
---

# A fight on the path

- A fight on the path: a stage's `holds`, laid with `battlecar()` in
  `src/stage.js`. Coming up on one the level is held there until its boss is
  beaten (`src/held.js`): `sim.mode` is `'held'` and `sim.hold` is the one
  being fought (one behind where a run begins is `'past'`). The mech is drawn
  out into its `room` (beside the boss, on its right), turned to face it, and
  moved as in an arena: forward towards it, along it, and up; the boxes about
  the room stop shots (`hold.boxes`). Beaten, `sim.back` while the mech is
  drawn back into the tube. The boss is in `BOSSES` like an arena's; stage
  5's battle car is `src/battlecar.js`, one box on the path (marked `hold`)
  with its weapons parts that come out of it, drawn in code by
  `src/art/battlecar.js`. `render.js` stands the camera behind the mech, facing
  the car, while it lasts; `carWarning()` is what the HUD's box says. It is
  tried with `?path=train`.
