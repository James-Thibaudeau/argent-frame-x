---
paths:
  - "src/{hall,escape,fins}.js"
  - "src/art/{hall,space,wreck}.js"
  - "tools/check/stage4.mjs"
  - "docs/plan/stage-4.md"
---

# Stage 4: the relay hall and the way out

- An arena with a far door (`far` in its definition: stage 4's relay hall) is in
  the middle of the path, not at its end: `stage.out` is the way on from that
  door (`from`, `mouth` where the ship ends, `to` where the stage is clear).
  The hall's fight is `src/hall.js` (the boss is a wrapper, `kind: 'hall'`, with
  `ace`, `relays` and `fins`; a relay is only hurt through `harm()` in
  `src/body.js`), and the way out is `src/escape.js`: the fire behind
  (`sim.fire`), the rival flying ahead (`sim.escort`), what the mech had at the
  door (`sim.outside`), and a run picked up there (`opts.from`, `sim.picked`).
  `sim.lost` is how many tries were lost on the way out: it costs rank, and
  `payout(sim, banked)` keeps the two runs from paying more than one clear.
