---
paths:
  - "src/{companion,rockfall,burn,door}.js"
  - "src/art/{starfall,stormbank,stones,asteroid,rock,dropship,door}.js"
  - "tools/check/{stage6,door}.mjs"
  - "docs/plan/stage-6.md"
---

# Stage 6: the drop, the climb and the hangar door

- Stage 6 is the last stage (`STAGE_6` in `src/stage.js`): the dish in the
  middle of the path, the hangar door held on it and the core at the end. The
  pull-out and the lift-off are drawn by the dish's place (sections with
  `look: 'dish'`), the rest of the drop and the climb by
  `src/art/starfall.js`, the asteroid in the sky of both by
  `src/art/asteroid.js`, the storm's banks by `src/art/stormbank.js` and the
  rockfall's stones by `src/art/stones.js` (both built by starfall.js), the
  seam by `src/art/rock.js` from its first section with `look: 'seam'`. The
  drop begins in the drop ship's launch chute (`src/art/dropship.js`, built by
  starfall.js), laid along the path from where the mech is let go: it must
  stay bigger than the tube there, with nothing laid in it, and the check
  holds it to that.
- The rival flies beside the mech from `stage.companion` (the lift-off; on
  `?path=door`, from the start), and fights there: `src/companion.js`, by
  where the mech is (`stage.acts`). Its shots are `sim.pShots` with `rival`
  set, and what they bring down is `taken`, which pays the mech nothing
  (`reapEnemies()` in `src/sim.js`). An enemy with `atRival` (one wave in
  three) fires at it, and those shots (`at`) stop on it. What it cuts open
  ahead of the mech is a gate with `cut` (laid with `cut()` in
  `src/stage.js`: the rockfall's stone, `split`, and the seam's frames,
  `girder`), whose gap grows from `cut.gw0` to `gw` as `cut.k` goes from 0
  to 1; `gapHalfWidth()` says so. `companionWarning()` is what the HUD's box
  says of it.
- Stage 6's rockfall moves (`src/rockfall.js`): what is laid inside
  `rockfall()` in `src/stage.js` (its stones, the stone the rival cuts, the
  guns on stones, mines, and small stones laid with `stones()`) is still until
  the mech passes `stage.rockfall.at`, and then all of it comes down the tube
  together at `STONE_SPEED`, so nothing in it ever meets anything else, and
  the check holds that nothing that stands still lies among it. Its obstacles
  stay in `sim.obstacles`, marked `rockfall`, their `s0` and `s1` moving and
  `vs` set; its enemies are marked `rockfall` too, and move by their `vs`.
  Each is laid with s where the mech meets it at 1.0 (`far()`). Anything that
  times an obstacle by the mech's speed must use the closing speed
  (`p.speed - o.vs`); the autopilot sees them where it will meet them
  (`metAt()`). A small stone is an enemy of `type` `'stone'`, drawn by
  `src/art/stones.js`, not `render.js`. `sim.rockfall.off` is how far they
  have come, which is how the big ones are drawn. `stoneWarning()` is what the
  HUD's box says.
- Stage 6's burn is `src/burn.js`, over `stage.burn` (from..to). In it speed
  is heat: `p.heat` fills above 1.0x, and full costs a hull (the shield first).
  Wreckage laid with `wreckage()` in `src/stage.js` comes down behind the mech
  at `DEBRIS_SPEED`: `sim.debris`, not obstacles, so `sim.obstacles` keeps its
  order; the autopilot lets it by (`debrisBehind()`). Every shot fired in the
  burn, the mech's and the enemy's, goes through `scatter()`, which has numbers
  of its own so that nothing else the seed decides moves; the lasers do not.
  `debrisWarning()` and `heatWarning()` are what the HUD's box says.
- Stage 6's hangar door is a fight on the path (`.claude/rules/held.md`) in a box: `hangar()` in
  `src/stage.js` lays it with `box` and `face` set, so the mech is kept in
  front of the door, facing it, with the chase camera, and W / S are nearer
  and further. It is tried with `?path=door` (`PATHS.door`, along the seam,
  `look: 'rock'`, drawn by `src/art/rock.js`; the door itself by
  `src/art/door.js`). The rules are `src/door.js` (`kind: 'door'`): its parts
  are the two projectors and the shutter, the barrier is up while either
  projector is, and the rival beside the mech (`companion` on the path, so
  `sim.escort`) puts out one of them on its rush. The great laser behind the
  shutter is `boss.lens`; whether the mech is in the rival's shadow is
  `shaded()`, which the drawing asks too. `doorWarning()` is what the HUD's
  box says of it.
