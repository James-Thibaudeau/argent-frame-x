---
paths:
  - "src/{dish,fins,rival}.js"
  - "src/art/{dish,peaks,snow,asteroid,cut}.js"
  - "tools/check/{dish,rival}.mjs"
  - "docs/plan/stage-6.md"
---

# Stage 6: the rival at the dish

- Stage 6's mid-boss is the rival a third time, at the dish (`ARENAS.dish`,
  tried with `?arena=dish`; drawn by `src/art/dish.js`, the cut by
  `src/art/cut.js`). It is still the rival (`src/rival.js`, `kind: 'rival'`),
  with `dish` set because the arena's definition has `duel: 'dish'`;
  `src/dish.js` owns what is new: the cut (`sim.cut`), and what the fight does
  to the dish (`sim.dish`). Its fins are `src/fins.js`, shared with the hall.
  Cover can be off the floor (`lift`: the bowl, as boxes) and `heavy` (what
  the cut does not go through); `sim.stops` is what cover stopped of the
  enemy's shots last step. What comes down off the dish is marked in
  `sim.guns` (`panel`, `arm`, `bowl`). The dish falls only at the end, and
  the same way every time, not by what hits it. From the moment the rival is
  beaten the mech is flown (`flownDish()`, the `DISH_OUT_*` numbers): back
  clear of the bowl to watch, and out over the rim after the rival, with no
  stops; the check holds it to how fast it may change speed and turn. The arena has `rim`: once
  the rival has gone the way on opens (`sim.exit`) over its far rim
  (`exitS`), and the mech crossing it is handed to the path.
