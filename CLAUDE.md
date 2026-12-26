# Argent Frame X

A fast 3D mech shooter for the browser: three.js as plain ES modules from a CDN
import map in `index.html`. **No build step, no package.json, nothing to
install.**

The repository is `James-Thibaudeau/argent-frame-x` on GitHub. GitHub Pages
serves its `main` branch as it is, at https://www.hugshelp.ca/argent-frame-x/,
so a push to `main` publishes the game: keep every path in the pages relative.

## Start here

- What is left to do, and then the design: `docs/PLAN.md`. Stages 2 to 6 are
  each a file of their own, `docs/plan/stage-<n>.md`: read only the one you
  are working on. Update them when the design changes, and take out of "What
  is left" what gets done.
- Which file does what, and the controls: `README.md`. Every source file opens
  with a comment saying what it owns.
- Tunable numbers live in `src/config.js`; stage layout in `src/stage.js`.
- Everything about how things look is in `src/art/`; `src/render.js` only
  places it. `gallery.html` shows the models on their own.
- The music: `docs/MUSIC.md`. Its notes are `src/score.js`, its sound
  `src/music.js` (Tone.js) and `src/voices.js` (its notes, on plain Web
  Audio); `jukebox.html` plays every track on its own.
- The sound effects: `src/sfx.js`. `jukebox.html` has a button for each.
- The story: `docs/plan/story.md`. Its words are
  `src/story.js`; `node tools/story.mjs` prints them in the game's order. A
  scene is tried with `?scene=<id>`.

## Check your work

```bash
node tools/check.mjs
```

Run it after every change. It needs no browser. If you change a rule on
purpose, change its check in the same edit. The checks are in areas, a file
each in `tools/check/` (`crab.mjs`, `stage5.mjs`, `sound.mjs`: the list is
`AREAS` in `tools/check.mjs`, which runs them side by side), so read only the
one you need. While working, `node tools/check.mjs crab stage5` runs those
alone, and `walker` all three of the walker's; run everything before you are
done. A new area is a file there, added to `AREAS`; what areas share is
`tools/check/kit.mjs`. The story's two areas are beside the runner:
`story` (`tools/check_story.mjs`, the words) and `scenes`
(`tools/check_scenes.mjs`, the radio, the scene player and each stage flown
with the story listening: `node tools/check_scenes.mjs 4` flies one stage
alone). `credits` runs the page itself, `src/main.js`, without a browser
(`tools/check/page_kit.mjs`): use that for a rule about the cards and the ways
between them. `names` reads every file, those that draw as well, for a name
used and not imported, or imported and not there; a global of the browser's
that it does not know goes in its list. The check cannot see the picture: after
changing anything drawn, photograph it:

```bash
node tools/pictures.mjs s6 s1-hull
```

It takes the same moments of every stage (`--list`; here, those with `s6` or
`s1-hull` in the name) as they were where the branch left `main` and as they
are now, says how much of each has changed, and times both on the high and low
tiers. Look at `pictures/sheet.jpg`, and at the pictures themselves in
`pictures/before/` and `after/`. `--no-times` is much quicker, for while you
work; all of it takes some minutes. Nothing else heavy should run while it
times. A new place or boss gets a moment in it (the check says so). What it
does not show (movement, the HUD, a moment it has not got) is
still to be looked at in the browser. A browser pane that is
hidden draws few frames or none: from its console `argent.advance(1 / 60)`
steps the game by one and `gallery.draw(1 / 60)` the gallery.

## Rules for one part of the game

These are in `.claude/rules/`. Each loads by itself when a file it is about is
read or edited, but the shared files (`src/stage.js`, `src/sim.js`,
`src/config.js`, `src/arena.js`, `src/main.js`, `src/hud.js`, `src/pilot.js`)
load none, so before changing one of those for a thing
listed here, read its file:

- `sound.md`: the music and the sound effects.
- `story.md`: the radio, the cutscenes, events made for them, and the credits.
- `picture.md`: the passes, moods, tiers, and what a material says to them.
- `models.md`: how the frames, enemies and bosses are modelled and exported.
- `held.md`: a fight on the path (stage 5's battle car, stage 6's door).
- `stage-3.md`: the street on foot, lancers, the walker, the city.
- `stage-4.md`: the relay hall and the way out.
- `stage-5.md`: the train, what stands by the track, the engine.
- `stage-6-dish.md`, `stage-6-core.md`, `stage-6-path.md`: the rival at the
  dish; the crab and the game's end; the drop, climb, companion, rockfall,
  burn and hangar door.

A new rule about one part goes in its file there, with the `paths` it is
about; one that holds everywhere goes below.

## Rules of the code

- `src/sim.js`, `src/arena.js`, `src/warden.js`, `src/rival.js`,
  `src/walker.js`, `src/fallen.js`, `src/body.js`, `src/power.js`, `src/run.js`, `src/lancer.js`, `src/lasers.js`,
  `src/blade.js`, `src/rail.js`, `src/stage.js`, `src/pilot.js`, `src/hall.js`,
  `src/escape.js`, `src/plate.js`, `src/broadside.js`, `src/loco.js`,
  `src/held.js`, `src/battlecar.js`, `src/track.js`, `src/crab.js`, `src/dish.js`, `src/fins.js`, `src/rockfall.js`, `src/burn.js`, `src/door.js`, `src/companion.js`, `src/controls.js`, `src/parts.js`, `src/save.js`, `src/score.js`, `src/voices.js`, `src/story.js`, `src/comms.js`, `src/scene.js`, `src/credits.js`, `src/camera.js`, `src/bay.js` and `src/config.js` must not import three.js or touch the DOM, so the check can
  run them in Node. (`src/art/rival.js` is the rival's rig, and does.)
- A boss is a file of its own (`src/warden.js`, `src/rival.js`,
  `src/walker.js`), listed in `BOSSES` in `src/arena.js` and named by the
  arena's definition in `src/stage.js`. One that is beaten but not destroyed is marked `leaves`
  and has a `leave` step as well; it is `sim.leaving` while it goes. So is one
  that is destroyed but lies there (`wreck`).
- A boss may be made of parts: enemies of their own, listed in `boss.parts`.
  The one locked is `sim.target`; use that, not `sim.boss`, for what the mech
  faces, aims at or is marked on. Its solid hull is `src/body.js`. If it has a
  `core`, that is what ends the fight. `walker.legs` is all four, always;
  `walker.parts` only what can be locked.
- The mech's power can be out (`sim.player.power`, `src/power.js`): anything
  new that needs power asks it, and a check says so.
- An enemy with a `range` takes less from shots fired far off: `bite()` in
  `src/body.js`, which is also when the walker's missiles come (`w.farT`,
  `w.salvo`). What homes on the mech, from any boss, is a shot in `sim.eShots`
  with `home` set, steered by `steerFoes()` in `src/lasers.js`.
- A stage is a definition in `STAGES` in `src/stage.js`, tried with
  `?stage=<n>`, which ignores the stage menu's lock (clearing a stage opens
  the next: `src/save.js`). One put together but not in the menu yet goes in
  `COMING` (none now), and is practice (`trial: 'stage'`).
- A stage's arenas are a list in order along the path (`stage.arenas`;
  `stage.arena` is the first). Each sim has a copy of the stage of its own,
  `sim.stage`, whose `arena` is the one the run is at, moved on to the next
  as the mech leaves one: in the rules, the HUD and the drawing, use
  `sim.stage.arena`. A place drawn for an arena (`world.js`) is handed the
  stage as if that arena were its only one, and is in it only while
  `sim.stage.arena` is that one. Its `look` says what draws it: the
  station is `src/art/station.js`, built by `src/art/world.js` itself, and any
  other place is a file of its own in
  `src/art/` that `world.js` hands over to (`coast.js` for stage 2, `city.js`
  for stage 3, `space.js` for stage 4, whose cruiser blown apart is
  `wreck.js`, `desert.js` for stage 5, `starfall.js` for stage 6's drop and
  climb, which builds `rock.js`'s seam). So is an arena that is a place of its
  own (`plaza.js`, stage 4's relay hall, `hall.js`, stage 5's storm,
  `storm.js`, and stage 6's dish and core, `dish.js` and `core.js`). Every obstacle a
  stage lays has a `look` its place's file draws, and the check holds it to that.
  Something that happens in the scenery as the mech passes a point is a cue,
  laid with `cue()`: the simulation makes it an event in `sim.events`.
- A flyer, gunship, turret or mine is drawn as one of its kind's looks
  (`FOE_LOOKS` in `src/stage.js`). A stage's `foes` says which it has, what it
  lays takes them in turn (a wave of flyers is all of one look), and the
  enemy carries it as `e.look`. It is drawing only: no rule asks it, and the
  check says so. An enemy made with none (the engine's drones, the door's
  fighters) is drawn as the first of its stage's.
- An arena with no stage of its own yet is in `ARENAS` in `src/stage.js`, and
  is tried with `?arena=<name>` (key 7 for the deck, 8 for the plaza). A path
  with no stage yet is in `PATHS`, and is tried with `?path=<name>` (key 0 for
  stage 3's practice street). `STAGES` is what puts a stage in the menu.
- Where a run lost late can be taken up again is a stage's `places`, from
  each arena's `pick` (`out`: just past its way on; `gate`: at its gate):
  stage 4's far door, stage 6's lift-off and the core's gate. `sim.kept` is
  what the mech had at the last one passed, and a run is begun from one with
  `opts.from` (`sim.picked`); the result card offers it (`src/main.js`).
- The simulation is handed a loadout and a threat rating (`src/parts.js`) and
  knows nothing of the save. Only `src/main.js` reads and writes the save.
- A change to what the save holds raises `SAVE_VERSION` and adds a step to
  `MIGRATIONS` in `src/save.js`, so nobody's progress is thrown away.
- The simulation works in path coordinates: `s` (distance along the path),
  `x` (lateral), `y` (vertical). Only `src/render.js` converts to world space.
  The path is cut off at the arena's gate and runs dead straight beyond it, so
  inside the arena the same three numbers are plain x, y, z.
- The simulation is deterministic: fixed step, seeded randomness, no
  `Math.random` or clock reads.
- Rendering reads the simulation and never changes it. One-off effects and
  sounds come from `sim.events`.
- The arena's camera (`src/camera.js`) is never inside anything solid. It is
  kept out of whatever is in `sim.arenaObstacles`, the boss's hull and the
  relays' wards: a new solid thing goes there, and the check (`camera`) flies
  every arena to see. What is drawn further out than its box, or is not solid
  but fills the picture, is added in `camera.js` (`drawn()`, `solids()`).
- The story is told by `src/main.js`, and the simulation knows nothing of
  it, as it knows nothing of the save. Its words are data in `src/story.js`
  (`CAST`, `ORDERS`, `CALLS`, `SCENES`); the script is settled in
  `docs/plan/story.md`, so a line is changed in both together, and the
  check holds each to its length, heading and count. No line names a control.
- The options menu's rows are `OPTIONS` in `src/save.js`: a new option is a
  thing the save holds, a row there, and what it does in `setOption()` in
  `src/main.js`.

## Design rules that are settled

- On the scrolling path the mech moves freely on all three axes. Forward and
  back are throttle: they set how fast the level goes by, between 0.6x and
  1.6x, the setting stays where it is left, and the level never stops.
- Dash with a direction is a dash; dash with none, held, is a boost.
- The side-on camera is a kept feature; in it the controls follow the screen.
  It is for the path only: arenas do not have it.
- Rival frame fights are arena fights, but not every arena boss is a rival
  frame. A mid-boss can be on the path.
- The player's mech holds its guns in its hands: one rifle to start, in the
  right hand as in the start-screen picture, and upgrades can add a second in
  the other hand. No gun is built onto the arms. The blade is an attachment
  that folds back when not in use: it rides under the left forearm, and its
  light is drawn in code.
- Stage bosses are open 3D arena fights with free movement, not scrolling.
  There W / S is forward and back, A / D left and right, and the throttle keys
  climb and dive. The mech can land on the floor and run, and take off again.
- Stages are measured in distance, not time.
- Keyboard, gamepad and touch all work, and whichever was used last is the one
  the game names the buttons of. Any text that names a control comes from
  `controlText()` in `src/controls.js`, never written into a card or the HUD.
  On touch the mech fires on its own.
- Art direction: early-2000s high-speed mech action, with original designs.
  Not cel-shaded. The player's mech is the one in the start screen's picture
  (`assets/ui/title.jpg`), and so are its guns: sleek, with long legs and a
  narrow waist, its grey and indigo armour in flat facets with a chamfer along
  every edge, horned shoulders, blocky wing binders. Mechs have real feet
  (heel and toe), not legs tapering to a point.

## To run it

`python3 tools/serve.py` (port 8173), or the `argent-frame-x` entry in
`.claude/launch.json`. Not plain `python3 -m http.server`: the browser then
keeps stale copies of modules that were not edited recently.
