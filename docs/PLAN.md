# Argent Frame X — game plan

A fast mech shooter for the browser. The level always scrolls along a path;
the mech flies freely in 3D inside it, and pushing forward makes the level
itself go faster.

## What is left

The game is built from end to end: six stages, their bosses, the hangar, the
music and sounds, and the story. The rest of this file is the design of what
is there, but for stages 2 to 6 and the story, which are files of their own in
`docs/plan/` (listed under The six stages). This section is what is not done, or not decided. When something
here is finished, take it out and put what was settled in its own section.

### To build

- **Performance** on real phones: the picture has a tier for them (`?gfx=low`)
  and draws smaller when frames come late, but it has only been timed on a Mac.

### The picture

How the picture is made is done (Art direction, Light; `src/art/post.js`):
light from the place itself, shadows, reflections, air, anti-aliasing, motion
blur. So is the list of what it showed that was weakest, made on 23 December
2026 from every stage looked at and timed: nothing is left in it. What was done
is written where it belongs: the mech in flight, hits and explosions, stage 1's
hull, the bosses close up and the hangar in Art direction, and what each other
stage looks like in its own file in `docs/plan/`. What is not decided is under
Open questions.

**Rules for whatever comes next**

- Shots, marks and the reticle read first. Nothing here may hide one, and what
  is new is looked at in a fight, at 1.6x.
- The simulation is not touched: a place's boxes stay where they are, and what
  is drawn fills them, so that cover looks like cover.
- It is judged by `node tools/pictures.mjs`: the same moments of every stage
  before and after, side by side, and timed. What a step is about and is not
  among its moments is added to them first.
- It pays its way: the high tier under 10 ms a frame at 1440x810, and the low
  tier under 9 ms on a high-density screen, on the Mac timed so far. Nothing is
  over that now: the slowest is stage 5, the front of its train on high (5.6)
  and its flats on low (4.4). The same frames have measured twice that on the
  same Mac, so a time is only ever set beside one from the same run. Each new
  effect says what the low tier does instead.
- Big, then middling, then small: a place wants a few large shapes, some
  between, and fine detail only here and there. Most places have the first and
  the last.

### To try by hand

Nearly every number was set by the test pilot, not by a person.

- **Phones and real devices:** touch and gamepad, the story's box and its
  place and size, stage 2, and the music's `lite` rig.
- **By ear,** in `jukebox.html` and in the stages: every suite and every sound
  effect (`docs/MUSIC.md`, Still to do), and how loud stage 5's wheels are, in
  the storm above all.
- **The arenas' camera,** now that it comes in close when something is behind
  the mech: stage 6's core and stage 1's boss, where it does so most.
- **Progression:** the charged shot's, the lasers' and the blade's numbers,
  prices, and threat.
- **Stage 2:** the barrage at a high threat, with its second salvo; the rival's
  attacks in both phases; the camera as a rush goes by; whether 34 is the right
  distance for it to keep, since at that range a machine the mech's size is
  small on the screen.
- **Stage 3:** the run's pace and the blackout's length.
- **Stage 4:** the numbers in `config.js` (`HALL_`, `FIN_`, `ARC_`, `FIRE_`,
  `ESCORT_`, `PLATE_`, `BROADSIDE_`), and the look of each place.
- **Stage 5:** the train's speed; whether shots read in daylight; whether its
  47 turrets want trimming.
- **Stage 6:** the whole of it, the core, the dish and the door included.
  Whether the burn's heat and its wreckage ask the right thing of the
  throttle; whether the rival's share of the kills is fun, and its waiting at
  the stone reads; whether the stones come too fast flat out, and their lines
  read without cluttering the picture; whether the last picture is up long
  enough, and the mech's light in it reads as the mech.

### Open questions

**The whole game**

- The names of the stages and places: all working names.
- Whether the blade should also cut enemy shots, which would give it more to
  do on the path; whether a kill with it should pay more salvage as well as
  score.
- Whether salvage should be seen during a run (it is only on the result card
  now); whether a part should be able to be taken off again to lower the
  threat.
- Whether the ground in an arena should give more, such as a faster boost
  recharge, so that landing is a choice with a reason.

**The picture**

- Whether everything stays made in code. Photographed rock, bark and sand, free
  to use, would better stages 2 and 6 soonest, but they are files to load and
  another look beside the drawn ones. Proposed: stay in code: the forest, which
  was to be the test of it, came out well without.
- Whether enemy shots should keep their plain pink ball, which reads well.
  Proposed: keep the colour and size, and give only the big ones a shape.

**Stage 2**

- Whether dashing should save the mech from the barrage's shells.
- Whether the rival should leave a repair as it changes phase, as the warden
  does.
- Whether the touch rule for the parry is right, or a touch screen wants a
  button; whether a parry should score.
- Whether a rush that comes down from the air should carry on along the deck
  (it stops where it meets it).
- Whether the sea beyond the deck's edge should be lower ground the fight can
  drop to, rather than the deck filling the dome.

**Stage 3**

- Whether the walker makes the shockwave, or something else does.
- Whether anything should shoot in the blackout after all, which goes with
  whether the blade cuts enemy shots.
- Whether the walker should fire its sweep beam down the boulevard on the way
  in; whether it should crush cover it walks over (so far it meets none).
- Whether the city and its tower are the title picture's.

**Stage 4**

- Whether a relay should be hurt at all through its ward; whether a second
  should be allowed in one window for a loadout that can do it; whether it
  should leave a repair; whether three rounds is one too many.
- Whether the fins can be shot down.
- On the way out: where the rival turns on the mech, and whether once is
  enough; whether enough hits on it then should make it break off before the
  rush; whether a parry there should pay; whether anything of the ship's
  should shoot.
- Whether a mech picked up at the far door should be given back hull, and how
  much; what a lost mech should cost the rank; whether a mech lost in the hall
  should get the same choice, from the first gate.
- Whether the flagship's hull should be the floor of the flank, not a wall;
  whether the interceptors earn their place; whether the fleet on the mech's
  side is anything more than scenery.

**Stage 5**

- Whether the level should wait at the battle car at all, or the fight be had
  while still gaining slowly along a longer car; whether a mech lost to the
  engine should start again from the battle car.
- Whether the gun should be hurt a little through its hood; whether the drones
  should do more than shoot; whether the sand should cost a hull, not just
  refuse the mech.
- Whether the engine should move along the track during the fight; whether
  shedding the train is right for the second phase, or the cars should stay as
  ground.
- Whether the things by the track earn their place, and whether one should
  come through either fight.
- Whether the mech's flying off should be flown by the player.

**Stage 6**

- The drop: whether it should be steeper, or straight down; whether the
  side-on camera should keep the world's up on a path that stands on end;
  whether the burn earns its place.
- The dish: whether its ruin should be decided by what hits it and not staged;
  whether the cut should be parried after all.
- The climb: whether the rival's kills should pay nothing, half, or as the
  mech's; whether it should be able to be hurt, and have to be kept alive.
- The door: whether it should have a clock, with the planet as its face;
  whether a mech quick enough to break the lens could save the rival, and what
  that would change.
- The crab: whether the beam should burn the mites it catches; whether a rod
  should stand two beams; whether a fallen claw can be landed on, and whether
  that is a place the beam can see; whether it should put out the mech's
  power, as stage 3's walker does; whether its parts should have a range, as
  the walker's do; whether three hull is right for a light that cannot be
  dodged.
- Whether the stage is too long, and which of its fights would go first;
  whether the mech's leaving should be flown, as an escape from the asteroid.

**The story**

- **The names:** Ondine, the Directorate, Helm, Lantern, Mika Soren, Sena
  Dray. All working names. Rook is the owner's (2026-12-20).
- **Whether the pilot speaks.** Here the pilot does, briefly. The other way
  is a pilot who never does, with Lantern and Rook carrying every
  conversation; the rival's scenes lose most by it.
- **Whether the rival lives.** Here it does, as a lamp and one line. If not,
  `starfall-home` ends on Lantern's second line.
- **What a cleared game opens:** the credits, in the options, and so far
  nothing more (the stage menu's scenes to watch again, a harder threat).
- **What the rust means.** The crab is rust, and here that is Helm's age: the
  Directorate's first war machine, forty-one wars old, never painted. That it
  came up out of a sea is why a crab and why rust, and no line says it; it can
  be said, or dropped, or be another story. The other ways to read the colour:
  the stone's own iron, grown over it on the way; or nothing, a colour only,
  and `core-meet`'s fourth and fifth lines go back to what they were. Whether
  rust should be seen before the core (the hull of the ship in the stone, the
  frame of the hangar door) so that it is a step of the reveal and not only
  its end.
- **How evil.** Helm here is cold, not cruel: it never gloats, and what it
  does is the worse for that. If it should be more of a villain it can talk
  sooner and more, at the cost of the reveal.
- **Whether stage 5's soldiers are too much.** The player stops the train
  and so strands eleven thousand people under the stone, and that is what
  turns the rival. It gives the last stage its weight. It can be softened
  (the train carries machines, and the soldiers are elsewhere) if it sits
  badly.
- **The box's place and size,** on a phone above all; whether lines in a
  scene should move on by themselves; whether the radio should have a sound
  for each speaker.
- **Whether a scene seen before should play at all** on a later visit, or
  wait to be asked for.

## Build and assets

- three.js as plain ES modules from a CDN import map. No build step, no
  package.json. Deploys as static files.
- Enemies and bosses are modelled in Forma and exported as GLB into
  `assets/models`, with the Forma sources beside them in `assets/models/src`.
  The player's mech and the rival's frame are not files: the page builds them
  itself from lists of corners (`src/art/hard.js`, `mech_model.js`,
  `rival_model.js`), because Forma rounded their corners off and failed on
  joins between their plates.
  The mech is separate parts joined at pivots in code, so an upgrade is a part
  swapped or added. The game repaints models by material name.
- Scenery, textures, effects and sound are made in code.
- Add a bundler only if assets grow large (the models are about 5 MB now).

## Movement: full 3D with throttle

- Three axes, all analogue and combinable: left/right, up/down, forward/back.
- Forward is throttle. Holding forward raises the level's speed, holding back
  lowers it, and it stays where it is left. Range 0.6x to 1.6x; it never stops.
- Boost: pressing dash with no direction, and holding it, surges the level
  half a multiplier faster than the setting (up to 2.1x) until the gauge runs
  out or the button is let go. The mech can steer during a boost. The gauge
  refills on its own.
- The play volume is a tube around the level's path. Its cross-section changes
  by section: wide in open sky, tight in a canyon or tunnel. Terrain is solid.
- Camera sits behind and slightly above the mech, pulling back and widening
  with speed. It follows the mech only part of the way across, so that the mech
  moves on the screen; near the side of a wide tube, or low down in any, it goes
  with it, so that the mech never leaves a window of any shape
  (`src/camera.js`). It sinks with the mech and does not tip down after it: the
  horizon stays where it is on the screen, and level flight looks as it did.
  At the slowest throttle the mech's feet are below the picture even in level
  flight, since the camera is close behind; its middle never is. Low down
  beside stage 5's train the camera is beside the train as well, not in it.
- A side-on camera is a kept feature, switchable at any time on the path. In
  it the controls follow the screen: left and right are the throttle, and the
  throttle keys move the mech away from and towards the camera. It stands still
  but where the mech would leave the picture: it backs off before a mech that
  comes far out towards it, goes up or down with one that is near the top or
  the bottom, and looks less far ahead in a narrow window. It belongs to
  the path only; arenas do not have it. In one place it waits: while stage
  5's battle car is fought, the normal camera turns with the mech to face the
  car's side, and the camera control does nothing (see Stage 5: Sorrel
  Flats).

## What throttle does to the design

- Stages are measured in distance, not time. Spawns trigger by distance.
- Two kinds of enemy: flyers hold formation relative to the player; turrets,
  mines and obstacles are fixed to the world and arrive faster at speed.
- Speed raises the score multiplier and shortens time under fire. Braking buys
  time on big targets and tight gaps.
- Set pieces: closing blast doors to race, a mid-boss to catch, pursuers to
  outrun.

## Controls on every device

Keyboard, gamepad and touch screen all fly the same mech through the same
seven controls: two axes of movement, the throttle, fire, dash, the lasers
and the blade. An eighth, the lock, is only of use against a boss made of
parts.

- **Fire is a press, and a hold.** Each press fires a burst of three; a press
  during a burst lines up the next, so tapping in time fires as fast as the
  rifle can. Held on past the burst, the rifle goes quiet and a charge builds
  for a little under a second; letting go fires it. See Core loop.

- **Whichever was used last is the one in use.** A key, a gamepad button or
  stick, or a touch on the screen switches over at once, mid-game included.
  The briefing, the pause and result cards and the HUD's notes name that
  device's controls. A phone or tablet starts on touch, anything else on keys.
- **Gamepad:** buttons are assigned by where they are on the pad, and named by
  what is printed on them. The maker is read from the id the browser reports
  (Xbox, DualSense, DualShock, Switch); an unknown pad is treated as an Xbox
  layout. Start pauses, and goes again from a result card; the top face button
  launches the lasers in play and restarts from the pause card; the left face
  button swings the blade, and dash is the right face button or the left
  bumper. With several pads, the one last touched flies.
- **Keyboard:** R restarts only from a card (pause, a result) and launches
  from the hangar. In play it does nothing: it is next to the blade's F.
- **Touch:** the left half of the screen is the stick, centred wherever the
  thumb lands and dragged along if the thumb overshoots. By the right thumb:
  a rocker for the throttle (climb and dive in the arena, depth in the side-on
  view; it is labelled with its job), a dash button, a lasers button, and a
  fire latch. Firing
  is automatic on touch, because one thumb cannot hold fire and also reach
  dash and the throttle; a tap on the latch turns it off. Holding the latch
  charges a shot, and lifting fires it. The blade has no button: while the
  latch is on, the mech swings it at whatever comes in reach. Camera and pause buttons sit
  under the score. The cards have buttons instead of "press a key" lines.
- **The dash button is its own gauge.** It dims when a dash is spent and a
  sweep fills it again as the dash recovers. The ring round it, outside the
  thumb, is the boost gauge: it drains during a boost, refills, and turns red
  when there is too little to start one.
- **The lasers button is its own gauge** too. The ring round it has a piece for
  each lock the mech can hold, filling as they gather, and it dims while the
  emitters recover.
- **The lock**, against a boss made of parts (stage 3's walker), is on one of
  them at a time. A press moves it to the next: Tab or U, the right stick
  pressed in, or a Lock button beside the lasers' on touch. When the part
  it is on is destroyed it moves on by itself. The briefing and the HUD's note
  say so in that fight only, and the touch button is only there then.
- **With the mech's power out** (stage 3) the gauges and the buttons of what
  has gone with it go dark, on the HUD and on the touch screen. In the arena
  the control that climbs is the **jump** while it is out: ↑ or E, RT, or ▲,
  which then says so. Once for each press. The HUD's box and the briefing name
  it, the briefing only in a fight that can put the power out. Running the
  street, W jumps and S slides, or the thumb up and down, as they would have
  flown up and down; the throttle keeps its own controls. On a gamepad it is the
  triggers, RT to jump and LT to slide, so that the same one jumps as in the
  arena: the throttle is the right stick's there, and the left only steers. (Up
  on the stick was tried first and felt wrong.) Pulling one trigger lets go of
  the other, and one held as the street begins or ends does nothing until it is
  let go. The box says which is which as the power goes and again after a crash,
  and is otherwise out of the way.
- **What a boss is about to do** can be told in the HUD's box as well as drawn:
  against the walker it names the attack, counts down to it and says what to
  do, in red, and turns the HUD's own blue once the mech is out of its way.
- **Fullscreen:** a button beside camera and pause, only where the browser
  offers it (Android phones do; iPhones do not, and never show it). It also
  asks for the screen to be held on its side, and carries on if refused.
- The touch controls are laid out for a phone on its side, and still work
  upright. The HUD keeps clear of the notch and home bar.
- Keys that exist for development (section jumps, the arena swap, autopilot,
  mute) stay on the keyboard only.
- **The hangar** opens from the stage menu, the briefing and a result card: H on the
  keyboard, the top face button on a gamepad, a button on the card on touch.
  Its list is worked with up and down and the fire button, or by tapping or
  clicking a row. It is left by launching, or for the stage menu.
- **The stage menu** comes up after the start screen, and opens from any card:
  T on the keyboard, the camera button on a gamepad, a button on the card on
  touch. A stage is chosen with the four directions and the fire button, or by
  tapping or clicking it.
- **The options** open from any card and go back to that card: O on the
  keyboard, the left face button on a gamepad (the right one goes back), a
  button on the card on touch. Up and down choose a row, left and right change
  it, and any choice can be tapped or clicked. There are two: the picture's
  quality (what suits the device, or one of the four tiers) and the story. A
  choice works at once and is kept in the save. The card stands to the right,
  so that the picture it changes is in view; a paused run stays where it is.
  A tier chosen by hand still draws smaller when frames come late, within its
  own limits: only `?gfx=` holds it at full size.

## Making 3D readable

- Aiming: a two-ring reticle projected ahead of the mech. Shots converge
  slightly on targets near it. Homing lasers lock on to what it sweeps over.
- Incoming fire: large glowing shots, plus a small ring showing where each will
  cross the player's depth.
- Position: a drop-line and shadow onto the floor; edge warnings for anything
  arriving from behind.

## Core loop

- Stages that end with a boss in an open arena, and can have a mid-boss on
  the scrolling path, written as data.
- Moves: primary fire, the charged shot, homing-laser swarm, boost dash with
  brief invulnerability, energy blade.
- The charged shot is one heavy shot from the rifle, or from both. Its damage
  grows with the charge and with the weapon level; below a least charge
  nothing is fired. A full charge is wider and passes through what it hits,
  harming each enemy once. Against one target a full charge is worth about a
  fifth more than tapping for the same time, if it lands; a part charge is
  worth less than tapping. The reticle's near ring closes in as it builds (in
  the arena a ring closes on the boss), and a light gathers at the muzzle. It
  is for armoured variants, gunships and bosses; the lasers are for crowds.
- The homing lasers. Locks gather by themselves as the reticle sweeps over
  targets, and a tap launches one laser at each lock. The first lock on a
  target takes a moment and each further one on it much longer, and no target
  takes more than it needs to bring it down, so a sweep across a formation
  pays and staring at one big machine does not: against the boss they add
  about a third of the rifle's damage. A lock needs a clear line and is lost
  when its target is passed. The lasers fan out from the shoulders, curve in
  and always reach a target that is still there, unless something solid is in
  the way. After a launch the emitters rest before locks gather again. In the
  arena the boss is always under the reticle, so locks on it simply build.
  Keyboard I or G, the top face button on a gamepad, a button on touch. Locks
  show as wedges round the target and as a row in the HUD. The autopilot never
  uses them, so the check still proves a stage can be cleared without.
- The blade. A tap swings it: it unfolds, cuts for a moment as it passes, and
  folds away, a little under half a second in all. Everything in reach while
  it cuts is cut once: reach is a ball about the mech, less what is behind it.
  A press during a swing lines up the next, so tapping in time swings as fast
  as it can; swings alternate, one across and one back. It cuts harder than
  any shot, and what it brings down scores half as much again. Three still
  wedges mark whatever a swing begun now would cut. On the path the mech
  cannot close with anything, so the blade is for what the level brings to it:
  a turret flown close by, and later a mid-boss, enemies from behind, and
  stage 3's blackout, where it is all the mech has. Flyers hold off out of
  reach, and a mine has burst before the mech arrives. In the arena it is the
  reason to close with the boss: up close it does about half as much again as
  the rifle, and the two can be used together. Keyboard L or F, the left face
  button on a gamepad. On touch it swings by itself when a swing would cut
  something, and the fire latch holds it back with the rifle. The autopilot
  never uses it.
- The mech holds its guns in its hands. It starts with one rifle, carried in
  the right hand as in the start-screen picture. Nothing that shoots is built
  onto the arms. The hand turns at the wrist and closes round a grip, the guns
  are models of their own hung from it, and shots, flashes and the charge's
  light leave from their muzzles. With two guns, a charged shot and the lance
  array's heavy shot leave both muzzles and run together into one.
- The blade is an attachment on the mech, not something it carries. It folds
  back out of the way when not in use and swings out to strike. A gun in the
  left hand rolls over to the outside for the swing, clear of the blade, and
  the right arm swings its own gun out of the way.
- In-stage pickups raise weapon level for the run.
- Hangar between stages: spend salvage on permanent frame parts.

## Progression: salvage, parts, threat

- **Salvage** is what a run pays. Everything shot down is worth some: a
  gunship several times a drone, the boss most of all, and variants more than
  the plain kind. Clearing the stage banks all of it plus a bonus for the
  rank; losing the mech banks half. A run begun part-way with a section key,
  or flown by the autopilot, is practice and pays nothing. A mech lost on
  stage 4's way out can take the way out again, and bank the rest by clearing
  it (see Stage 4: Dawn Line). Stage 6 has two such places (see Stage 6:
  Starfall).
- **The hangar** spends it. The mech hangs there, wearing what is fitted, with
  the list of slots beside it: the mark fitted, the next one, what that gives
  and what it costs. Marks are bought in order and kept for good. It hangs in
  a bay of its own, the same whatever stage is chosen (see Art direction).
- **Parts decide the loadout.** The frame sets the hull. The primary is the
  weapon the mech launches with; power pickups still raise it for the run.
  The back unit sets how the boost and dash behave. The armour is the energy
  shield.
- **The energy shield** takes a whole hit for the hull, whatever the hit, and
  wins a charge back after a spell without being hit.
- **Threat** is the stage's number and every mark fitted above the first. With
  it some drones, turrets and gunships arrive as variants: armoured ones take
  more to bring down; elites, from a little higher, also fire sooner and lead
  the mech fully. Everything fires more often, and the boss has more hit
  points, rests less and fires a longer volley. Its wind-ups, which are the
  warning, do not shorten. Which enemy turns out a variant is fixed by the
  seed, so a run is still the same every time.
- **The save** is one object in the browser's storage: salvage, parts, runs,
  clears, best score. It carries a version number, and an older save is
  brought up to date a step at a time. A browser that refuses storage just
  plays without it.

## Boss fights: open arenas

Stage bosses are not fought on the scrolling path. They are open 3D battles
where the mech moves freely in every direction.

- **Getting there:** at the end of a stage the path flies into an arena and
  the scrolling stops. After the boss falls, the path picks up again; an
  escape run at speed is a natural way out. (Stage 4's way out is the first.)
- **Movement:** free on all three axes, relative to the camera, which faces
  the boss. There is no throttle here. It is fast: top speed is close to the
  speed the level scrolls at, boost adds most of that again, and a dash is
  quicker still. Dash works in any direction; boost with no direction held is
  a burst straight at the boss.
- **Landing and running:** the mech hovers wherever it is left. Fly it down
  onto the floor and it lands and runs; climb and it takes off. On its feet it
  starts, stops and turns more sharply than in the air, and its thrusters
  idle.
- **Controls:** W A S D moves the mech over the ground as seen from behind:
  W / S forward and back, which is towards and away from the boss, A / D left
  and right, which circles it. The throttle keys climb and dive. The prototype
  has a toggle for the other arrangement (W / S climb and dive, throttle keys
  forward and back).
- **Camera:** behind the mech, keeping the boss in frame (a soft lock-on). With
  more than one target, a key cycles the lock.
- **Weapons:** unchanged. Shots go to the locked target, homing lasers lock as
  before, and the blade matters more because you can close the distance.
- **Reading danger:** there is no single depth to cross in the open. A ring
  shows where a shot will pass closest to the mech, if that is close; an
  edge-of-screen arrow points at the boss when it is out of view; a line marks
  where a beam is about to land; and every attack has a wind-up you can see
  and hear.
- **The arena:** bounded by a wall or dome, with cover or hazards that suit the
  boss.
- **Scaling:** bosses gain phases and patterns with the threat rating, like
  everything else.
- **How it is built:** a second movement mode in the same simulation, in plain
  x, y, z. Shots, collisions, enemies and upgrades are shared; only movement,
  camera and danger markers differ.

Settled:

- Fights with a rival frame are arena fights. Not every arena boss is a rival
  frame; the others are machines of their own kind, like the prototype boss.
  The rival is the boss of stages 2 and 4 of six, and the mid-boss of stage
  6, in an arena of its own in the middle of that stage. The game's last
  boss is a machine.
- A mid-boss can be fought on the scrolling path. The first is stage 5's
  battle car, and for it the level waits and the mech and the camera turn to
  face the car's side. The second
  is stage 6's hangar door, where the level waits and the view does not
  change.
- The side-on camera has no place in an arena. It is switched off there.
- The camera is never inside anything solid (`src/camera.js`). Clear of things
  it stands behind the mech, on the line from the boss. With something behind
  the mech it comes in along that line and over the mech's head, with a wider
  lens, so that steering still matches the screen. It does not go round, which
  would leave the thing between the two, but for the ward of a relay, which it
  is kept out of as well and the mech can stand in.
- The mech never leaves the top or bottom of an arena's picture (nor its sides,
  but in a window taller than it is wide), wherever the camera has been put:
  over its head, or close behind it with the arena's own wall at its back. The
  lens widens to hold both it and what it is fighting. When even the widest
  does not, the mech is the one kept, for a tenth of a second or so: there is
  an arrow to what is out of the picture, and none to the mech.

The prototype boss, as a pattern for later ones: it circles the middle and
works through three attacks in turn. A volley of aimed shots, alternately led
and not, so neither standing still nor flying straight is safe. A cross burst:
two rings of shots, one flat and one upright, crossing at the mech. A beam: a
thin line tracks the mech, locks, then fires along where it locked, and
pillars block it. Below half hit points everything is quicker and the cross
and beam come twice.

## Upgrades you can see

| Slot | Progression | Visual change |
|---|---|---|
| Frame | Mk I to Mk IV | Bigger silhouette, more and brighter energy lines, new head crest |
| Primary | One rifle, a rifle in each hand, beam rifle | The gun in the hand changes, a second appears in the other hand, muzzle effects change |
| Blade | Folding blade, longer and brighter blades | Folded back when stowed, swings out and lights to strike |
| Shoulders | Laser emitters, swarm racks | Emitters bolt on and open when firing |
| Back unit | Vanes, floating fin units, energy wings | Thruster ribbons multiply |
| Armour | Energy shield over breakable plates | Shield flickers out, then plates come off |

The marks there are, with the models there are:

| Slot | Marks | Gives | Shows as |
|---|---|---|---|
| Frame | Mk I to Mk IV | A point of hull for each mark | Stands a little taller, a bigger head, brighter lamps; a comb on the helm, then a V before it, then a tall lit pair behind |
| Primary | Pulse rifle, twin rifles, lance array | The weapon level it launches with | A long rifle in the right hand, one in each hand, then a long beam lance in each; carried low in the hangar, level in flight |
| Back unit | Vanes, twin vanes, fin units, energy wings | A faster boost refill; then a longer boost and a readier dash; then more of all three | A second pair of binders; then floating fins; then arms in place of the lower binders that throw wings of light, long in a boost |
| Armour | Plate, energy shield, twin shield | One hit taken for the hull, then two, recharging sooner | A thin outline round the mech while charged, a flare when hit |
| Shoulders | Laser emitters, swarm racks | Four locks at once, then eight | A pod on each shoulder, then two; the lids open while anything is locked |
| Blade | Folding blade, long blade, great blade | A longer reach and a deeper cut with each | Folded back under the left forearm; it turns out and lights to strike, and a better one is longer |

The plates break off with the hull, whatever armour is fitted: six of them, on
the shoulders, thighs and knees, go one after another as the hull goes down
(which it only does with the shield out), tumble away behind, and leave the
bare frame showing. A repair brings them back. It is drawing only: the rules
know nothing of them.

## Enemies that scale

- A threat rating from stage plus loadout swaps grunts for armoured and elite
  variants and tightens bullet patterns. See Progression, above. Armoured
  variants are steel blue, elites amber, and both are a little larger than the
  plain kind.
- A rival ace in a rival frame is fought in stages 2, 4 and 6 (see The six
  stages), each time with upgrades mirroring the player's. Those fights are in
  arenas. It does not appear in the other stages. Its first is stage 2's, on
  the carrier's deck; its second is stage 4's, inside the enemy's flagship
  (see Stage 4: Dawn Line); its third is stage 6's, under the shield station's
  dish, as that stage's mid-boss, after which it fights beside the mech (see
  Stage 6: Starfall). The frame is modelled and jointed (`src/art/rival.js`,
  seen in the gallery), and is in the game with both its phases (see Stage 2,
  The duel in detail): charcoal and red, a beaked helm under one tall horn,
  shoulder cowls that hang to a point, a blade down each forearm (at the dish
  the two are locked into one great blade, carried in the left hand), a tail,
  clawed feet, four vanes on the back set in an X, and a lance rifle in the
  right hand.

## The six stages

The game is six stages (settled). The rival ace is in every second one:
stages 2, 4 and 6. It is the boss of 2 and 4, and the mid-boss of 6. The
others end in a machine of their own kind, and so does stage 6; the rival is
not seen in stages 1, 3 and 5.

| Stage | Name | Boss |
|---|---|---|
| 1 | Station Meridian | The prototype boss, a machine of the station's |
| 2 | Ilmara Coast | The rival, for the first time, on the carrier's deck |
| 3 | Veyra by night | The four-legged walker |
| 4 | Dawn Line | The rival, a second time, in the enemy flagship's relay hall. The fight is for the relays, not the rival |
| 5 | Sorrel Flats | The engine of the enemy's armoured train, in a sandstorm. A battle car half-way up the train is the mid-boss, fought from beside it |
| 6 | Starfall | A mechanical crab, the mind that steers an asteroid at the planet, in its core engine room. The rival, for the last time, is the mid-boss, under the shield station's dish, and the asteroid's hangar door is fought on the path with the rival on the mech's side. The game ends with it |

- The rival breaks off and leaves at the end of the fights in stages 2 and
  4. In stage 6 it is beaten outright, goes on with the mech, and is taken
  out at the hangar door, not by the mech.
- Each time it comes back with more, as the player's mech has: a frame part
  or a weapon that shows on it, and an attack that goes with it. For stage 4
  (proposed): its four vanes fly by themselves as fin units, which guard the
  hall's relays and fire beside it. For stage 6 (proposed): its two forearm
  blades lock into one great blade, and it keeps the fins.
- In stage 4 it is not fought to be beaten. The fight is won by breaking the
  ship's relays, and the rival and the mech both get out before the ship
  goes up.
- Stage 6's duel is not the end of the game (settled): the climb, the door
  and the crab follow it.

Each stage after the first has its design in a file of its own:

- [Stage 2: Ilmara Coast](plan/stage-2.md)
- [Stage 3: Veyra by night](plan/stage-3.md)
- [Stage 4: Dawn Line](plan/stage-4.md)
- [Stage 5: Sorrel Flats](plan/stage-5.md)
- [Stage 6: Starfall](plan/stage-6.md)

What the six stages add up to, who the rival is, and how the game tells it
are in [Story and cutscenes](plan/story.md).

## Art direction

Original designs in the spirit of early-2000s high-speed mech action games.

- Silhouette: sleek and long-limbed, after the mech in the start screen's
  picture (`assets/ui/title.jpg`), which is the reference for the player's
  mech and its guns. Armour in flat facets with a bright chamfer along every
  edge, plate over plate with the dark frame showing between: a chest that
  comes forward to a prow between louvred intakes, broad shoulders with a horn
  out and up, a slim segmented waist, light plates over the hips and long side
  skirts, tall knee guards with louvred pods beside them, a small helm between
  two blades, blocky wing binders on the back. The rival's frame is made the
  same way, near-black and crimson, with pale horn and spikes. Hovers in flight. A long rifle held
  in the right hand; the forearms are clean armour, with no guns built on.
- The player's colours: mid grey armour, dusty indigo panels, light grey
  inserts, small orange accents, a green-cyan visor. Enemies are charcoal and
  red with amber lamps; the station's own machines, and the boss, glow violet.
  The crab is the one enemy that is neither: rust, with violet lamps.
- The enemy's small machines have a look for each stage: each kind (flyer,
  gunship, turret, mine) has several models, all charcoal and red, and what
  tells them apart is the outline. The station has darts and ring sentries,
  the coast lift-fan hornets and a twin-boom barge, the city flat kites and a
  tall gunship with its wings swept down, the fleet needle interceptors, the
  desert vultures, and the drop blunt-shielded cinders. Their armour has the
  mech's panel seams, laid on broader and fainter. A look changes nothing of
  how a thing flies or fights.
- Feet: every mech has real feet, a heel-and-toe foot on an ankle, not legs
  tapering to a point. They can stand and land on them, and the feet trail
  behind in the flying pose.
- Surfaces: painted metal with clean highlights and little grime. The
  two frames' plates are modelled, so what is drawn over them is only small
  and far apart: part seams, slots, studs, stencils, scuffs. The enemy's
  machines are covered in panel seams.
- Ground and rock: their relief is drawn from tiling pictures, but never laid
  tile after tile, which shows as rows where the light is low: it is cut into
  patches with soft edges, each from another place in the picture (`dress()`
  in `src/art/surface.js`). Where light comes along a floor its relief is faint.
- Stars: one function for every sky (`src/art/stars.js`). A star is a point on
  any lens, about a pixel across, never a square and never a patch.
- Lamps: small and few on the mechs (visor, shoulder lights, thrusters);
  cyan/teal for the player, a contrasting colour for enemies.
- Light: physically based, from the place itself: its surroundings caught live
  are the light and the reflections on everything, with shadows, dark corners,
  air that thickens with distance and a film tone curve over it. Bloom is
  subtle: only what is brighter than white spills. Motion blur is on the world,
  never on the player's mech, the shots or the reticle.
- Effects: lens flares, long thruster ribbons, curving laser
  swarms, translucent shields and blades.
- A thing blown up (`explosion()` in `src/art/fx.js`): a white flash and a
  ring, then a knot of fire with a few arms thrown out of it, unlike on every
  side, which goes dark from the outside in and hangs as smoke for a second or
  two. The smoke (`src/art/smoke.js`) covers what is behind it, so that a kill
  shows on sky and sand as well as at night, and is lit by the place and by the
  fire. It is billows with an edge to them to the last: it is eaten away from
  its hollows out and never fades to a blur. A bigger blast has more billows,
  not bigger ones.
- Three sizes of it: a flyer (over in a second or so), a gunship (more fire,
  more plates, a shake), and a boss, whose hull goes up in a string of blasts
  and then one that fills the arena's middle.
- What is thrown out of it (`src/art/debris.js`) is cut from the model of the
  thing itself: a few of its own plates, tumbling, with shadows, some of them
  burning and trailing smoke. They bounce and lie, or go into the sea.
- Smoke never hides what has to be read. Shots, marks, locks and the reticle
  are drawn over it, and it thins out to nothing before the camera and the
  mech.
- A blast, a muzzle and a passing shot light what is near them
  (`src/art/lamps.js`): the eight strongest at once, on whatever is solid, its
  colour and roughness kept. They cast no shadows.
- A blast close to a wall or the ground, and a shot that hits one, leaves it
  burnt (`src/art/marks.js`): soot with a hot middle that cools, gone in some
  seconds. Never on water.
- The low tier has all of it, with less of each: fewer and slightly bigger
  puffs, half the plates, four lights, sixteen marks.
- A scene and the hangar are photographed, and play never is. What the shot
  looks at is sharp, all through if it is a frame and a long way if it is a
  view; the rest goes softly out of focus, and bright lamps become discs. A
  shot whose subject is not in the picture (a look past the rival, up at the
  asteroid) is a view too, and all sharp. It is gone by the time the camera is
  back behind the mech. The low tier has it too, from 12 samples where high
  has 32.
- The hangar is a place of its own and no part of any stage: a long closed bay
  with a shutter at each end (the way out ahead, in cold light; the one behind
  shut, in red), a walkway along each wall, warm lamps, crates and tanks, and a
  crane across the roof. From the crane hangs a gantry that has the mech by its
  back, at the waist and between the shoulders, with its cables. The mech comes
  first, so the walls are dull and out of focus, the bright things are small,
  and the key light is on the mech's front. The camera swings from one shoulder
  round the front to the other and never goes behind, as far one way as the
  other however wide the card is; nothing stands near the mech but the gantry,
  narrow, all of it behind the mech's back. Its thrusters idle. The picture
  cuts to the bay and from it, with no fade: a launch is at once in the stage.
  The low tier has the whole bay, with four of its eight lamps, and without the
  reflections in the floor and the haze in the light.
- Whoever speaks in a scene, if they are there to be seen, has a soft light on
  them from the camera's side, high and towards the place's own light. It keeps
  the colour of their paint, opens their shadows, and is on one speaker at a
  time. Every tier has it whole, and with the focus it costs about half a
  millisecond.
- Nothing is drawn for the first time in play: all a stage has is drawn once
  behind its launch card, so that a first kill never stops the picture. It
  makes the card stand up to two seconds longer the first time a stage is
  opened on the low tier.
- The thrusters' light (`src/art/trail.js`): a ribbon from each nozzle of the
  calves and the back, never beads. It is white hot at the nozzle and blue
  behind, longer and wider in a boost, and bursts on a dash, and a turn is a
  curve in it. On the path it is carried along with the mech for most of its
  speed, so that it ends before the camera; in an arena it stays where it was
  left. It covers a little of what is behind it, so that it shows by day. The
  energy wings' own light is apart from it, and the wing binders leave none:
  theirs crossed the mech.
- The air wavers behind the thrusters, but nothing that is itself light does:
  shots, marks and the ribbons stay as they are. The low tier does without.
- The mech stands out from the place by the light of the sky behind it, along
  its edges and most from above (`rim` in `src/art/mood.js`): strongest in the
  desert, the storm and over the sea, and weakest in the white core, where it is
  dark on light already and a bright edge would lose it.
- Speed is seen by what is in the air of the place (`src/art/drift.js`): leaves
  over the canopy, spray over the sea, rain in the city, sand, embers in the
  burn, cloud, snow, and dust or motes everywhere else. They are soft, as long
  as the speed, fainter in the middle of the picture, and never lines of one
  colour everywhere.
- The big machines look used, close up (`src/art/wear.js`): paint rubbed to bare
  metal along the edges that stand out and round the joints, and steel turned
  by heat round the vents. A boss's damage is on the part that took it: its
  paint burns off as it is hurt, and one destroyed is black, with bare metal
  and a few dull cracks, and burns what it hung from. It stays darker than any
  shot, mark or lamp, so what can be locked is still seen first. The warden,
  the walker, the engine and the crab have it. The rivals' frames do not (small
  plates, already worn), nor the battle car and the hangar door, whose weapons
  and shutter come away as they go.
- World: cold, luminous science fiction: orbital colonies, planet surfaces,
  ship interiors.
- HUD: thin, bright vector-style lines.
- Start screen: the title picture (`assets/ui/title.jpg`) with a live prompt,
  shown while the models load. Then the stage menu, and a launch briefing naming the stage and
  listing the controls, over the level drifting by. The picture is
  generated: its mech wears the game's grey and indigo but is not the game's
  model, and its city is not the game's setting. A touch screen held upright
  gets a tall picture of the same mech instead (`assets/ui/title_mobile.jpg`);
  on its side, the wide one.
- The world is panelled hull: plating, vents, hatches and lamp strips drawn
  into tiling textures, with lines of light that make speed visible.
- Stage 1 is a working port, and each thing on its skyline says what it is
  from its outline: a spine down either side with towers on it, docks with
  ships in them, tanks, hammerhead cranes, lattice masts, and great ribs over
  the path. Nothing there is a plain box. Its surface is not a tiling texture:
  plates in three sizes are worked out in the shader (`src/art/station.js`),
  most of them large and plain, with patches of middling and small ones
  between. Only what can be hit keeps the busy panelling and the orange lines,
  so that it stands out at speed. Lamps and lit windows are few and warm, and
  go on into the distance. A line of light along an edge is a strip at least
  two pixels wide (`src/art/edges.js`), never the graphics card's own line,
  which comes out as saw teeth. Green is the way through and is seen first:
  its strip is wider than any orange, near and far, and no orange lies on it
  or just inside it. A small picture, as on the low tier, has no smallest
  plates, and its rungs, pipes and lamps are drawn less far off.

## Music

Synthesised on Tone.js, and always under the rest of the sound: the player
has to hear shots, hits and alarms first. The whole design is
`docs/MUSIC.md`; `jukebox.html` plays every track on its own.

- **A suite for each stage:** its path, its mid-boss where it has one, and its
  boss, in a key and tempo of its own. Stage 1's path is the reference, 132
  bpm in F minor; the paths run from 124 to 144, faster towards the end of the
  game, and every boss is faster than its path (settled: not every stage at
  one tempo). Every track is an eight-bar loop with no seam, played round in
  four passes.
- **The sound:** a detuned supersaw pad through a low-pass an LFO moves; an
  FM bass with a sub under it, distorted, and pumped down on every quarter
  note; hi-hats of filtered noise with accents; a kick and snare made in
  code; a high arpeggio lead; the drone. No plain sine or square wave is
  heard dry.
- **Path:** the tempo never follows the throttle; speed is heard as layers
  coming in, from a half-time kick, bass and pad at 0.6x to full drums at
  1.6x, with a ride cymbal only in a boost.
- **The mech's locks** are its intensity: they open the filters and bring in
  the arpeggio lead, in eighths, then sixteenths, then doubled an octave up.
  It holds a bar after a launch. A fight puts a floor under it.
- **Fights:** two bars of build-up as the mech flies into an arena (one into
  a mid-boss), the tempo ramping from the path's, then the drop. No rising
  notes or pips, which belong to the boss's warnings. Busier in the
  second phase; only the drone once the boss is down.
- Pausing fades it out, and it carries on from the top of that bar. Without
  a network the first time (Tone.js comes from the CDN) the game plays with
  its sound effects and no music.

## Sound effects

Synthesised too, on plain Web Audio (`src/sfx.js`), and over the music. They
are meant to sound like things, not like a sound chip (`jukebox.html` has a
button for every one).

- **Made of layers, not of a note or a hiss.** An explosion is a thump whose
  pitch drops, a body of noise closing down, a crack, and what flies off
  afterwards; a shot of the rifle a snap, a report, the bolt leaving and a
  kick; metal struck is its strike and the six pitches a plate rings at; a
  thruster or a blade is air, swelling and passing. Anything that is energy
  (a laser, a shield, a beam) is one oscillator bending another's pitch, never
  a bare saw or square. Machines (a wind-up, a servo, a horn) are two saws a
  little apart behind a filter that follows them.
- **Dense where it should be.** Blasts, heavy landings and beams go through
  an overdrive, so they are thick and not merely loud; the biggest are around
  half as loud again as the single notes they replaced, the small ones about
  as loud as before.
- **In a place.** Two rooms made in code, a near one and a far one: every
  sound sends a little to the near one, and the bigger it is the more goes to
  the far one, so a boss going up rings on. Small sounds (hits, the enemy's
  shots, a second barrel) are a little to one side or the other.
- **Never the same twice:** pitch and place vary a little each time, and the
  noise never starts at the same point.
- **The music stands back** for the biggest of them (a boss going up, the
  mech hit, a parry), by a little and for under a second.
- What the cockpit says (locks, warnings before an attack, alarms) is still
  tones, since it is an instrument speaking: but rounded ones, and the alarms
  are horns. The scale the locks climb, the count of pips before each attack
  and every length that follows the rules (a fuse, a wind-up) are as they
  were.
- Of many of one kind in one step, three are played.
- **Off the bus when it ends.** A sound is unwired the moment its last source
  stops, and no more than ninety-six are wired in at once (the game plays a
  dozen or so). Left for the browser to clear away, ended sounds piled up
  whenever the page was hard at work, by the thousand, until the audio could
  not keep up and broke up: that was the sound going at stage 2's beach.
- Helm's voice and the radio's click are the story's, and were left alone.

## Architecture

- The simulation is plain JavaScript with no three.js, fixed timestep, and
  seeded randomness, so it runs headless under `node tools/check.mjs`.
- On the path, positions are path coordinates: distance along it, lateral
  offset, vertical offset. Collision is swept because of the speeds. Arenas use
  plain x, y, z with the same shots and collisions.
- Rendering uses instanced meshes and pools. Target: 60 fps, 500+ shots.
- Keyboard, gamepad and touch are all read into one plain set of controls
  before the simulation sees them. Fire is the button held or not; the
  simulation works out presses, bursts and the charge from that, so it stays
  the same every time. A touch screen and the autopilot instead ask for the
  rifle to fire by itself. Saves in localStorage with migrations.
- Parts and the save are plain rules too (`src/parts.js`, `src/save.js`), run
  by the check. The simulation is handed a loadout and a threat rating; it
  does not know about the save.
- A stage is one definition in the `STAGES` list in `src/stage.js`: its name,
  path, sections, arena and layout. Its place in the list is its number.
  `makeStage(n)` builds it, and what it returns carries that stage's own tube
  and section functions, so nothing else may assume which stage it was given.
  To add a stage, add a definition to the end of the list; the check builds
  every stage in it, checks its path and data, and flies it. The definition
  also says what the stage looks like (`look`, and a `look` for each section
  and obstacle): the station is drawn by `src/art/world.js`, and any other
  look by a file of its own that `world.js` hands over to (the coast is
  `src/art/coast.js`, the city `src/art/city.js`). A place that changes as it goes, as the coast's light
  does, is given a `frame` step that the renderer calls once a picture.
- The stage menu comes up after the start screen and opens from any card. It
  has a place for all six stages (`CFG.STAGE_SLOTS`). Stage 1 is always open,
  and clearing a stage opens the next; one that is not open, or is not in the
  game yet, is a greyed-out question mark that does not give its name away.
  Adding a stage to `STAGES` is all it takes for it to show, already open to
  anyone who has cleared the one before. Practice opens nothing. The rules are
  in `src/save.js`, which keeps clears and a best score for each stage.
- The page builds one stage when it loads, so taking another loads the page
  again at that stage's briefing. With nothing in the address it builds the
  furthest stage that is open. `?stage=<n>` ignores the lock, for development.
- The arena's definition names its boss and lists its cover. A boss is a
  file of its own (`src/warden.js` is stage 1's, `src/rival.js` the rival's
  frame) with two functions, one that makes it as it enters and one that
  steps it; `src/arena.js` keeps the list and runs the fight. Cover is boxes
  of any size standing on the floor. One that stops short of the roof can be
  flown over, and its top is a floor the mech lands and runs on.
- A boss may be made of parts. Each is an enemy with hit points of its own,
  and `boss.parts` lists them; `sim.target` is the one locked, which is what
  the mech faces and the camera keeps in sight. Such a boss may have a solid
  hull (`src/body.js`): a block with its edges cut off, which moves, stops
  shots and the mech, and carries a mech that lands on it.
- The mech's power is a state of the simulation (`src/power.js`), on or out,
  and anything may cut it. What needs it asks `player.power`; the drawing, the
  HUD and the touch buttons read it and go dark.
- An arena is a drum (a round wall and a flat roof) or a dome (a half ball
  standing on the floor). An arena written before its stage is kept in
  `ARENAS` in `src/stage.js`, and `makeStage(n, { arena })` builds a stage
  that ends in it, for trying it: the page does so for `?arena=deck` and `?arena=plaza`.
- The story is outside the simulation, as the save is: its words are plain
  data, a line on the radio is begun by an event the simulation already makes,
  and a cutscene is a mode of the page beside pause, in which the simulation
  is not stepped. See `docs/plan/story.md`, How it is built.
