---
paths:
  - "src/{loco,track,battlecar}.js"
  - "src/art/{loco,storm,stormfront,desert,blown,cars,trackside,battlecar}.js"
  - "tools/check/{stage5,engine,battlecar}.mjs"
  - "docs/plan/stage-5.md"
---

# Stage 5: the train and the engine

- Stage 5's boss is the engine (`src/loco.js`, `kind: 'loco'`), fought in the
  storm (`ARENAS.storm` in `src/stage.js`, drawn by `src/art/storm.js`; the
  engine itself by `src/art/loco.js`). Its arena has `sand`: no floor to land
  on, the mech hovers `SAND_HOVER` over it (`confine()` in `src/arena.js`);
  only the train can be stood on. Its hull is `still` (what is dropped on it
  stays). Only its `gun` ends the fight, and it is `proof` while the hood is
  shut. The gun's lines are `sim.lines` with `gun` set; its shells are
  `sim.eShots` of `kind` `'shell'` that `bursts` into a ring at the line's
  end. The cars let go are drawn moved back by `loco.shed`, and are a new
  `sim.arenaObstacles` array each step while they go. `locoWarning()` is
  what the HUD's box says of it.
- Stage 5's path is laid along its train: `layTrain()` in `src/stage.js` makes
  the list of cars end to end, `train()` in the layout makes each car's boxes
  (cut into steps where the floor is not level), its turrets and a crane's
  jib, and `stage.cars` is the list, which `src/art/desert.js` draws with
  `src/art/cars.js` (as `src/art/storm.js` draws the storm's last cars, which
  are the same cars). The train runs on into the storm's arena: its cars may
  go up to the gate, and the last of them are the storm's. `stage.ground(s)`
  is how much of the train's speed the ground goes by at (0 on the approach,
  1 on the train), and `stage.lag(s)` how far short of its place the train is
  drawn on the approach. Both are drawing only. Rock and other things that
  lie on the ground are laid with `lies()`. What stands on the train (each
  car's boxes, a jib, the turrets on the cars, the battle car) is
  `stage.roofs`, and the flyers and gunships keep over it (`overTrain()` in
  `src/sim.js`, `roofOver()` in `src/stage.js`): the check holds them to it.
  The desert's dunes are worked out on the GPU (`DUNES_GL` in
  `src/art/desert.js`), and are kept off a strip along the line
  (`FLAT_LEFT`, `FLAT_RIGHT`) wide enough for the poles and the bridge's
  banks on the left, and the battle car's room and the camera in it on the right.
- Which of its kind a car is (load, paint, number) comes from its place in the
  train: `numbered()` in `src/art/cars.js`, drawing only. A gun car's roof stays
  plain and dark, or its turrets are lost on it. Sand and dust on the wind are
  `src/art/blown.js`; the storm's cloud, its lightning and its flying sand, from
  the path and from inside, are `src/art/stormfront.js`.
- What stands by stage 5's track and comes down the train at its speed (a
  gantry, a loading tower, a bridge) is `src/track.js`, laid with
  `bytrack(at, kind, side)`: `stage.track`, and `sim.movers` while one is in
  play. Each fills the tube but for one way past, which `wayOf()` names (`low`,
  `high`, `left`, `right`, `low-left`, `low-right`): none but a bridge can be
  flown over, and no two running are gone past the same way. What is
  shut is red on the sand (`src/art/desert.js`), and the HUD's box says which
  way to go (`WAYS`, and `WAYS_SIDE` for the side-on camera). Nothing marks
  the safe way, in the scene or the box: no arrows, no blue (the user's
  call, from playing it). It goes
  over the cars, so its height comes from them (`fitTrack()`, `h`), and the
  check holds it clear of every car, jib and turret it passes. The autopilot
  sees it where it will be met (`trackAhead()`) and goes by `wayAhead()`; the
  flyers and gunships go past it by `flyPast()`. `trackWarning()` is what the
  HUD's box says. Its looks are `src/art/trackside.js`.
