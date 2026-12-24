---
paths:
  - "src/{story,comms,scene}.js"
  - "tools/{story,check_story,check_scenes}.mjs"
  - "docs/plan/story.md"
---

# The story: radio and cutscenes

- A radio line (`CALLS`, `src/comms.js`) is said at a place, laid in a
  stage's layout with `say(at, id)` beside `cue()`, or at a moment: an event
  the simulation makes (`on`, with `nth`, `where`, `after`, `delay`). An
  event says what happened in the fight, never what the story does with it,
  and it must be one the test pilot's clear of the stage makes (`rare` marks
  a line for a moment only a player makes, a parry). The radio needs the
  mech's power, and no line is laid where it is out or inside an arena.
  A call that cannot wait behind others is `urgent`: the line that is up
  makes way for it once it has been up long enough to read (`giveTime()`).
  A cutscene coming up takes what is left of the call being said and says it
  first (`handOver()`, and `first` in `createShow()`): nothing begun on the
  radio is gone on with after a scene.
- A cutscene (`SCENES`, `src/scene.js`) plays with the simulation stopped, as
  the pause card stops it, and nothing in a scene may change the simulation:
  a run with its scenes played and one without are the same run, and the
  check flies both. A scene is beats, each with perhaps a line (`say`), a
  shot, poses and moves. A shot is given from anchors in the simulation's
  coordinates (`anchorOf()`); only `src/render.js` turns it into world
  space, and `clearCamera()` keeps it inside the arena and out of cover.
  Poses are the rigs' (`POSES` and `pose()` in `src/art/mech.js` and
  `src/art/rival.js`) and moves are drawing only; both are back to nothing
  by a scene's last beat, so nothing jumps when play comes back. What a
  scene does to a place is drawn by the place's own art, which is handed the
  show (`frame(sim, dt, camera, fx, show)`). Scenes play only where the mech
  is not flown anyway, once a visit, and never in practice.
- Events made for the story say what happened, like any other: `foeland`
  with `beaten` (the rival, beaten on the deck, has come down onto it, and
  only then reels and leaves; the stage is clear `RIVAL_GONE` after),
  `throughcut` (the mech through a stone the rival cut, `src/companion.js`),
  `laserdone` and `facethird` (`src/crab.js`), and the arena event's `look`.
- What a scene asks of a place is its `fx`, read by that place's art and by
  nothing else: `dark` (the station's drum, `world.js`), `dome` and `smoke`
  (the deck), `stomp` (`walker.js`), `lamps`, `rise`, `core` and `city`
  (`plaza.js`), `find` and `shake` (`hall.js`), `sky` (`dish.js`), `end`
  (`crab.js`). Whatever one changes is either what the game shows afterwards
  or put back as the scene ends.
- The save holds the scenes seen, how much of the story is told (`story`:
  `full`, `radio` or `off`; set in the options, or with `?story=`), and whether
  a scene's lines wait for the player or move on by themselves (`lines`: `wait`
  or `auto`; `stepShow()` is told as `auto`, and `readTime()` is how long).
