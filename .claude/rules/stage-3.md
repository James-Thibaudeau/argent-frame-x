---
paths:
  - "src/{run,lancer,walker,fallen}.js"
  - "src/art/{city,towers,rooms,puddles,steam,cloth,plaza,walker,lancer,shock}.js"
  - "tools/check/{stage3,run,walker,walker_down,walker_bouts,plaza_kit}.mjs"
  - "docs/plan/stage-3.md"
---

# Stage 3: the street, the lancers and the walker

- A section of a path marked `foot` is gone through with the power out, running:
  `src/run.js`, and `sim.blackout` while it lasts, when nothing of the enemy's
  works either. What stands in the way there is one of three kinds, by height
  (`RUN_LOW`, `RUN_OVER`, `RUN_TALL`), and the check holds layouts to it.
- What else is in the way there is laid with `lancer()`, `roadblock()` and
  `fall()` in `src/stage.js`. Lancers are enemies of `type` `'lancer'`
  (`src/lancer.js`; `wall` is one of a roadblock). Wreckage coming down is in
  `sim.falls`, and once down it is one of `sim.obstacles` as well, so an
  obstacle's place in that list is not its place in the stage's: use `index`.
  `streetWarning()` is what the HUD's box says of all of it.
- The walker on its feet is `src/walker.js`, and down it is `src/fallen.js`,
  whose comment at the top says what its two last legs can be at.
- The walker's attacks on the ground are `sim.waves` (its steps' rings),
  `sim.pulse`, `sim.beam` with `sweep` set, and `walker.mark` (where a leg is
  about to come down, or across). They are drawn by
  `src/art/shock.js`, which finds cover's shadow with the same functions the
  rules use. `warning()` in `src/walker.js` is what the HUD's box says of them.
- A stage's `above` is how far the tube's floor is over the ground the city is
  drawn from (stage 3's roofs); `src/art/city.js` draws from `floorY - above`.
  The city's towers and their lit windows are `src/art/towers.js`.
- Whatever gives light in the city goes out with its block (`uCut`, `uGrid` on
  the plaza), and so must what it lights: the rooms (`src/art/rooms.js`), the
  signs' colours on the road (`src/art/puddles.js`). Steam (`src/art/steam.js`)
  and cloth and cables (`src/art/cloth.js`) are drawing only, and are kept out of
  where the mech can fly.
