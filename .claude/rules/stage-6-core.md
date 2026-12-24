---
paths:
  - "src/crab.js"
  - "src/art/{crab,core,ending}.js"
  - "tools/check/crab.mjs"
  - "docs/plan/stage-6.md"
---

# Stage 6: the crab, the core and the game's end

- Stage 6's last boss is the crab (`src/crab.js`, `kind: 'crab'`), fought in
  the core (`ARENAS.core`, tried with `?arena=core`; drawn by
  `src/art/core.js`, the crab itself and its beams by `src/art/crab.js`). Its
  parts are its two claws (`c.claws`, `type` `'claw'`), its mites while they
  live (`mite` set), and from the second claw gone its face (`c.face`, the
  `core`); `c.bars` is what the HUD shows bars for. The claws' lines are
  `sim.lines` with `claw` set. The great laser is `c.laser`, and whether the
  lens can see the mech is `seen()`: the rules, the HUD's box and the floor's
  light and shadows all ask it (the floor works it out per point on the GPU
  the same way, against the same boxes). The room's rods are cover with `rod`
  set; one the beam burnt goes in `c.felled` and out of
  `sim.arenaObstacles`. A claw destroyed is `c.thrown` while it flies and then
  a box in `c.fallen` and in `sim.arenaObstacles`, with `claw` set.
  `crabWarning()` is what the HUD's box says of it. Once it has gone down the
  well the mech is flown out (`flown`, as the engine's is): back through the
  gate it came in by (`out: 'gate'`, which `confine()` lets it through) and
  up the way in, and the stage is clear once it is `CRAB_OUT` past the wall.
- The game ends with stage 6 (`ending` in its definition): once it is clear,
  the last picture, which is drawing only. `main.js` holds the result back
  (`mode` `'ending'`, `END_CARD`, `END_SKIP`, and then `'credits'`, which are
  in `story.md`), `render.js` fades into it and
  draws nothing but the dish's place, which `src/art/dish.js` draws by night,
  and the falling stars, the trains and the mech's light coming home are
  `src/art/ending.js`, which also says where the camera stands (`VIEW`).
