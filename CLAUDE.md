# Argent Frame X

A fast 3D mech shooter for the browser: three.js as plain ES modules from a CDN
import map in `index.html`. **No build step, no package.json, nothing to
install.**

The repository is `James-Thibaudeau/argent-frame-x` on GitHub. GitHub Pages
serves its `main` branch as it is, at https://www.hugshelp.ca/argent-frame-x/,
so a push to `main` publishes the game: keep every path in the pages relative.

## Start here

- What is left to do, and then the design: `docs/PLAN.md`. Update it when the
  design changes, and take out of "What is left" what gets done.
- Which file does what, and the controls: `README.md`. Every source file opens
  with a comment saying what it owns.
- Tunable numbers live in `src/config.js`; stage layout in `src/stage.js`.
- Everything about how things look is in `src/art/`; `src/render.js` only
  places it. `gallery.html` shows the models on their own.
- The music: `docs/MUSIC.md`. Its notes are `src/score.js`, its sound
  `src/music.js` (Tone.js); `jukebox.html` plays every track on its own.
- The sound effects: `src/sfx.js`. `jukebox.html` has a button for each.
- The story: `docs/PLAN.md`, "Story and cutscenes". Its words are
  `src/story.js`; `node tools/story.mjs` prints them in the game's order. A
  scene is tried with `?scene=<id>`.

## Check your work

```bash
node tools/check.mjs
```

Run it after every change. It needs no browser. If you change a rule on
purpose, change its check in the same edit. The story's checks are files of
their own that it runs (`tools/check_story.mjs`, the words;
`tools/check_scenes.mjs`, the radio, the scene player and each stage flown
with the story listening: `node tools/check_scenes.mjs 4` flies one stage
alone). It cannot see the picture: after
changing anything drawn, look at it in the browser too. A browser pane that is
hidden draws few frames or none: from its console `argent.advance(1 / 60)`
steps the game by one and `gallery.draw(1 / 60)` the gallery.

## Rules of the code

- `src/sim.js`, `src/arena.js`, `src/warden.js`, `src/rival.js`,
  `src/walker.js`, `src/fallen.js`, `src/body.js`, `src/power.js`, `src/run.js`, `src/lancer.js`, `src/lasers.js`,
  `src/blade.js`, `src/rail.js`, `src/stage.js`, `src/pilot.js`, `src/hall.js`,
  `src/escape.js`, `src/plate.js`, `src/broadside.js`, `src/loco.js`,
  `src/held.js`, `src/battlecar.js`, `src/track.js`, `src/crab.js`, `src/dish.js`, `src/fins.js`, `src/rockfall.js`, `src/burn.js`, `src/door.js`, `src/companion.js`, `src/controls.js`, `src/parts.js`, `src/save.js`, `src/score.js`, `src/story.js`, `src/comms.js`, `src/scene.js` and `src/config.js` must not import three.js or touch the DOM, so the check can
  run them in Node. (`src/art/rival.js` is the rival's rig, and does.)
- Only `src/music.js` uses Tone.js, and it is handed it: `src/audio.js` loads
  it on the first key press, and the game goes on without music if it
  cannot. Every stage, practice path and arena names its suite (`music`);
  every suite has the tracks its stages call for, every note is in its
  track's key, and the check holds them to it. Each stage has a key and tempo
  of its own (settled).
- Every sound that is not the music or a line of the story is `src/sfx.js`,
  on plain Web Audio. What an event sounds like is its entry in `SOUNDS`
  there, made of the kit's instruments (`boom()`, `thud()`, `clang()`,
  `zap()`, `whoosh()`, `whine()`, `pip()` and the rest), never a bare
  oscillator or a hiss, and timed on the audio's clock (`t + seconds`), never
  with a timer. A new sound gets one of itself in `SAMPLES`: the jukebox's
  button for it, and what the check plays. Levels are `SOUND` in
  `src/config.js`; a sound's own loudness is its `g`. In the kit a source is
  stopped with `ends()`, never `stop()`, and a sound's way to the bus is `strip()`:
  that is how it is taken off the bus the moment it ends, and counted while
  it sounds (`SOUND.VOICES` is the most at once). Left wired in, ended sounds
  pile up on a busy page until the audio cannot keep up; the check holds
  every sound to it.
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
  station is `src/art/world.js`, and any other place is a file of its own in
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
  (`mode` `'ending'`, `END_CARD`, `END_SKIP`), `render.js` fades into it and
  draws nothing but the dish's place, which `src/art/dish.js` draws by night,
  and the falling stars, the trains and the mech's light coming home are
  `src/art/ending.js`, which also says where the camera stands (`VIEW`).
- Stage 6 is the last stage (`STAGE_6` in `src/stage.js`): the
  dish in the middle of the path, the hangar door held on it and the core at
  the end. The pull-out and the lift-off are drawn by the dish's place
  (sections with `look: 'dish'`), the rest of the drop and the climb by
  `src/art/starfall.js`, the seam by `src/art/rock.js` from its first
  section with `look: 'seam'`. The drop begins in the drop ship's launch
  chute (`src/art/dropship.js`, built by starfall.js), laid along the path
  from where the mech is let go: it must stay bigger than the tube there,
  with nothing laid in it, and the check holds it to that.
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
  `src/art/starfall.js`, not `render.js`. `sim.rockfall.off` is how far they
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
- Stage 6's hangar door is a fight on the path (below) in a box: `hangar()` in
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
- What stands by stage 5's track and comes down the train at its speed (a
  gantry, a water tower, the bridge) is `src/track.js`, laid with
  `bytrack()`: `stage.track`, and `sim.movers` while one is in play. It goes
  over the cars, so its height comes from them (`fitTrack()`, `h`), and the
  check holds it clear of every car, jib and turret it passes. The autopilot
  sees it where it will be met (`trackAhead()`); `trackWarning()` is what the
  HUD's box says. Its looks are `src/art/trackside.js`.
- A stage's `above` is how far the tube's floor is over the ground the city is
  drawn from (stage 3's roofs); `src/art/city.js` draws from `floorY - above`.
  The city's towers and their lit windows are `src/art/towers.js`.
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
- The heat haze (stage 5) is in `src/art/post.js`, and tells what is near by
  the picture's depth: anything drawn over everything uses `ON_TOP` in
  `src/render.js`, not `depthTest: false`, and the check says so.
- The picture is made in `src/art/post.js`, whose comment at the top lists its
  passes in order; the renderer itself does no anti-aliasing, tone mapping or
  shadows of its own. What a thing in the scene says of itself to the passes:
  - Any material that is opaque goes in the solid pass by itself, with its
    depth, normal, roughness and motion (`src/art/gbuffer.js`): light,
    shadow, reflection and blur come from that, so a shader of a place's own
    needs none of its own. What is transparent is drawn after, as light; so is
    an opaque material with `userData.late` (shots: they are never smeared).
  - `userData.sharp` on an object keeps it and all in it out of the motion
    blur (the player's mech). `userData.slide`, a vector, is how far a mesh's
    picture moved since the last frame where the mesh did not (the desert's
    ground, the sea): without it the anti-aliasing smears it.
  - `material.userData.finish` is the wear a standard material is given
    (`FINISH` in `src/art/surface.js`; false for none), and `flat` keeps it from
    casting a shadow.
  - Noise in a shader that is to look smooth changes each frame (`gTick`);
    dots fixed to the screen's pixels stay dots.
- How much of each effect a place has is `MOODS` in `src/art/mood.js`, one for
  every `look` (the check holds them to it). What a device can afford is `TIERS`
  in `src/art/quality.js`: the options menu chooses one, or leaves it to the
  device, and `?gfx=low|medium|high|ultra` fixes one until something is chosen.
  It changes while the game runs (`post.choose()`): anything made to a tier's
  measure is made in `build()` in `post.js`, and the check says so. To see one
  of the buffers, `argent.view.post.show = 'swift'` (or `far`, `surface`,
  `corners`, `mirror`, `air`, `lit`, `light`, `settled`, `near`, `env`).
- The image light is caught live from the place about the mech
  (`src/art/probe.js`), not from a picture in a file: there is no `.hdr` to load.
- Rendering reads the simulation and never changes it. One-off effects and
  sounds come from `sim.events`.
- The story is told by `src/main.js`, and the simulation knows nothing of
  it, as it knows nothing of the save. Its words are data in `src/story.js`
  (`CAST`, `ORDERS`, `CALLS`, `SCENES`); the script is settled in
  `docs/PLAN.md`, so a line is changed there and here together, and the
  check holds each to its length, heading and count. No line names a control.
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
- The save holds the scenes seen and how much of the story is told
  (`story`: `full`, `radio` or `off`; set in the options, or with `?story=`).
- The options menu's rows are `OPTIONS` in `src/save.js`: a new option is a
  thing the save holds, a row there, and what it does in `setOption()` in
  `src/main.js`.

## Models

- The player's mech and the rival's frame are built in the page from lists of
  corners: `src/art/mech_model.js` and `src/art/rival_model.js`, with the kit in
  `src/art/hard.js` (none of the three imports three.js, so the check can build
  them). Change a number and load `gallery.html` again; there is no export. The
  mech's guns and blade, the upgrades' parts and the rival's weapons are there
  too. `models.js` turns them into geometry and lightens their chamfers.
- What breaks off the mech as its hull goes is `PLATES` in `src/art/mech.js`:
  drawing only. The energy wings' light leaves from `WING_SLOTS` there.
- The enemies and the bosses are modelled in Forma: sources in
  `assets/models/src/*.forma`, exports in `assets/models/*.glb`. Change the
  source and re-export; do not edit a GLB by hand.
- Forma is Z-up with the front at +y. The GLB comes out Y-up facing -Z.
- Material names matter: `glow*` is a lamp, `frame*` the dark inner structure,
  anything else armour. Colours come from `PAINT` in `src/art/materials.js`.
- Both frames are separate parts; the joint positions are in `src/art/mech.js`
  and `src/art/rival_joints.js` and must be kept in step with the models.
- `tools/mech_model.mjs`, `tools/rival_model.mjs`, their `.forma` files and
  `mech_*.glb` and `rival_*.glb` are the frames as they were in Forma, and are
  not used by the game.
- The walker's `.forma` is written by a script, `tools/walker_model.mjs`: change
  the shapes there and run it with `--export` (needs Forma's `forma-3d-mcp` on
  PATH or in `FORMA_MCP`). It exports each shape on its own and merges them per
  part, because Forma's joins fail on overlapping shells; do not add joins
  back. It is made at a
  sixth of its size. Its hull has the shape in `WALKER_HULL` and `WALKER_CUTS`
  in `src/config.js`: after changing those, export again. The turret under its
  chin is a part of its own, made about the point it turns on (`WALKER_CHIN`).
- The engine's is too, by `tools/loco_model.mjs` (`--export` as above), at an
  eighth of its size. Its hull has the shape in `LOCO_HULL` and `LOCO_CUTS`,
  and its gun is made about the point it turns on (`LOCO_TURRET`): after
  changing those, export again. The wheels' size and the hood's hinges are in
  `src/art/loco.js` as well; keep the two in step.
- The crab's is too, by `tools/crab_model.mjs` (`--export` as above), at a
  sixth of its size. Its shell is cut to `CRAB_HULL` and `CRAB_CUTS` in
  `src/config.js`: after changing those, export again. The lengths of its legs
  and arms, its hips and its jaw's hinge are in `src/art/crab.js` as well;
  keep the two in step.
- The lancer's is too, by `tools/lancer_model.mjs` (`--export` as above). Its
  waist and grip are in `src/art/lancer.js` as well; keep the two in step.
- The flyers, gunships, turrets and mines are too, all by
  `tools/foes_model.mjs` (`--export` as above): one part for each look, and
  `post`, the foot a turret stands on, which is one unit tall. Their sizes are
  `LOOKS` in `src/art/foes.js`.
- Panel seams and wear are drawn in code (`src/art/surface.js`), not stored in
  the models: `kind: 'fine'` for the two frames, whose plates are modelled, and
  `'plates'` for everything else.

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
