# Argent Frame X — game plan

A fast mech shooter for the browser. The level always scrolls along a path;
the mech flies freely in 3D inside it, and pushing forward makes the level
itself go faster.

## Build and assets

- three.js as plain ES modules from a CDN import map. No build step, no
  package.json. Deploys as static files.
- Mechs, enemies and bosses are modelled in Forma and exported as GLB into
  `assets/models`, with the Forma sources beside them in `assets/models/src`.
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
  with speed.
- A side-on camera is a kept feature, switchable at any time on the path. In
  it the controls follow the screen: left and right are the throttle, and the
  throttle keys move the mech away from and towards the camera. It belongs to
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
  brief invulnerability, energy blade, overdrive gauge filled by near-misses.
- The charged shot (built) is one heavy shot from the rifle, or from
  both. Its damage grows with the charge and with the weapon level; below a least charge nothing is
  fired. A full charge is wider and passes through what it hits, harming each
  enemy once. Against one target a full charge is worth about a fifth more
  than tapping for the same time, if it lands; a part charge is worth less
  than tapping. The reticle's near ring closes in as it builds (in the arena
  a ring closes on the boss), and a light gathers at the muzzle. It is for
  armoured variants, gunships and bosses; the lasers are for crowds.
- The homing lasers (built). Locks gather by themselves as the reticle sweeps
  over targets, and a tap launches one laser at each lock. The first lock on a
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
- The blade (built). A tap swings it: it unfolds, cuts for a moment as it
  passes, and folds away, a little under half a second in all. Everything in
  reach while it cuts is cut once: reach is a ball about the mech, less what
  is behind it. A press during a swing lines up the next, so tapping in time
  swings as fast as it can; swings alternate, one across and one back. It
  cuts harder than any shot, and what it brings down scores half as much
  again. Three still wedges mark whatever a swing begun now would cut.
  On the path the mech cannot close with anything, so the blade is for what
  the level brings to it: a turret flown close by, and later a mid-boss,
  enemies from behind, and stage 3's blackout, where it is all the mech has. Flyers hold off out of reach, and a mine has burst
  before the mech arrives. In the arena it is the reason to close with the
  boss: up close it does about half as much again as the rifle, and the two
  can be used together. Keyboard L or F, the left face button on a gamepad.
  On touch it swings by itself when a swing would cut something, and the fire
  latch holds it back with the rifle. The autopilot never uses it.
- The mech holds its guns in its hands. It starts with one rifle, carried in
  the right hand as in the start-screen picture. Nothing that shoots is built
  onto the arms. (Built: the hand turns at the wrist and closes round a grip,
  the guns are models of their own hung from it, and shots, flashes and the
  charge's light leave from their muzzles. With two guns, a charged shot and
  the lance array's heavy shot leave both muzzles and run together into one.)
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
  it (built: see Stage 4: Dawn Line). Stage 6 has two such places (built: see
  Stage 6: Starfall).
- **The hangar** spends it. The mech hangs there, wearing what is fitted, with
  the list of slots beside it: the mark fitted, the next one, what that gives
  and what it costs. Marks are bought in order and kept for good.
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

Open: the charged shot's, the lasers' and the blade's numbers, which are a
first guess like the rest; whether the blade should also cut enemy shots, which
would give it more to do on the path; whether a kill with it should pay more
salvage as well as score;
whether salvage should be seen during a run (it is only on the result
card now); whether a part should be able to be taken off again to lower the
threat; prices and the threat numbers, which are a first guess.

## Boss fights: open arenas

Stage bosses are not fought on the scrolling path. They are open 3D battles
where the mech moves freely in every direction.

- **Getting there:** at the end of a stage the path flies into an arena and the
  scrolling stops. After the boss falls, the path picks up again; an escape run
  at speed is a natural way out. (Stage 4's way out is the first, and is built.)
- **Movement:** free on all three axes, relative to the camera, which faces
  the boss. There is no throttle here. It is fast: top speed is close to the
  speed the level scrolls at, boost adds most of that again, and a dash is
  quicker still. Dash works in any direction; boost with no direction held is
  a burst straight at the boss.
- **Landing and running:** the mech hovers wherever it is left. Fly it down
  onto the floor and it lands and runs; climb and it takes off. On its feet it
  starts, stops and turns more sharply than in the air, and its thrusters
  idle. (Open: whether the ground should give more, such as a faster boost
  recharge, so that landing is a choice with a reason.)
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

Built so far, with the models the slice already had:

| Slot | Marks | Gives | Shows as |
|---|---|---|---|
| Frame | Mk I to Mk IV | A point of hull for each mark | Stands a little taller, a bigger head, brighter lamps |
| Primary | Pulse rifle, twin rifles, lance array | The weapon level it launches with | A long rifle in the right hand, one in each hand, then a long beam lance in each; carried low in the hangar, level in flight |
| Back unit | Vanes, twin vanes, fin units | A faster boost refill; then a longer boost and a readier dash | A second pair of binders; then floating fins |
| Armour | Plate, energy shield, twin shield | One hit taken for the hull, then two, recharging sooner | A thin outline round the mech while charged, a flare when hit |
| Shoulders | Laser emitters, swarm racks | Four locks at once, then eight | A pod on each shoulder, then two; the lids open while anything is locked |
| Blade | Folding blade, long blade, great blade | A longer reach and a deeper cut with each | Folded back under the left forearm; it turns out and lights to strike, and a better one is longer |

A new head crest, energy wings and plates that break off wait for
models.

## Enemies that scale

- A threat rating from stage plus loadout swaps grunts for armoured and elite
  variants and tightens bullet patterns. Built: see Progression above.
  Armoured variants are steel blue, elites amber, and both are a little
  larger than the plain kind.
- A rival ace in a rival frame is fought in stages 2, 4 and 6 (see The
  six stages), each time with upgrades mirroring the player's. Those fights
  are in arenas. It does not appear in the other stages. Its first is stage
  2's, on the carrier's deck; its second is stage 4's, inside the enemy's
  flagship (see Stage 4: Dawn Line); its third is stage 6's, under the
  shield station's dish, as that stage's mid-boss, after which it fights
  beside the mech (see Stage 6: Starfall). The frame is modelled and jointed
  (`src/art/rival.js`, seen in the gallery), and is in the game with both
  its phases (see Stage 2, What it needs built): charcoal
  and red, a beaked helm under one tall horn, shoulder cowls that hang to a
  point, a blade down each forearm (at the dish the two are locked into one
  great blade, carried in the left hand), a tail, clawed feet, four vanes on
  the back set in an X, and a lance rifle in the right hand.

## The six stages

The game is six stages (settled). The rival ace is in every second one:
stages 2, 4 and 6. It is the boss of 2 and 4, and the mid-boss of 6. The
others end in a machine of their own kind, and so does stage 6; the rival is
not seen in stages 1, 3 and 5.

| Stage | Name | Boss | State |
|---|---|---|---|
| 1 | Station Meridian | The prototype boss, a machine of the station's | Built |
| 2 | Ilmara Coast | The rival, for the first time, on the carrier's deck | Built, to be tuned by hand |
| 3 | Veyra by night | The four-legged walker | Built, to be tuned by hand |
| 4 | Dawn Line | The rival, a second time, in the enemy flagship's relay hall. The fight is for the relays, not the rival | Built, to be tuned by hand |
| 5 | Sorrel Flats | The engine of the enemy's armoured train, in a sandstorm. A battle car half-way up the train is the mid-boss, fought from beside it | Built, to be tuned by hand |
| 6 | Starfall | A mechanical crab, the mind that steers an asteroid at the planet, in its core engine room. The rival, for the last time, is the mid-boss, under the shield station's dish, and the asteroid's hangar door is fought on the path with the rival on the mech's side. The game ends with it | Built, to be tuned by hand |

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

Open: whether the rival is destroyed at the door or seen again; what comes
after the last picture. Stage 6's own open questions are in its section.
Story and cutscenes proposes an answer to both: the rival lives, and is
heard once more over the last picture.

What the six stages add up to, who the rival is, and how the game tells it
are in Story and cutscenes.

## Stage 2: Ilmara Coast (built, to be tuned by hand)

A jungle planet the enemy has landed on. The stage runs from the treetops,
down among the trunks, out onto a long beach, across open sea, and ends on
the flight deck of their carrier. The names are working names.

About 9400 long, a quarter more than stage 1: a little over two and a half
minutes at 1.0x. The sea needs the length to feel like a crossing, and it is
the stretch where the throttle is opened widest.

**The day runs out as the stage does.** Light is set by distance, like
everything else, so a fast run sees the same sunset as a slow one.

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | Canopy | open, 24 x 13 | Bright afternoon | Over the treetops, which are the floor. Flyers come up out of the leaves; a few giant trees stand above the rest and are in the way. The first gunship. |
| 1100 | Trunk run | canyon, 15 x 11 | Daylight in shafts | Down through a break in the canopy. The walls are ranks of giant trunks. Trunks to weave between, fallen ones to go over or under, turrets strapped to the trees, mines hung on vines. Near the end the enemy fells a tree across the way: race under it. |
| 2900 | Deep wood | tunnel, 11 x 8 | Green gloom, turning amber | The canopy closes overhead. Root arches with a gap to thread, turrets on every surface, plants that glow. Shorter than stage 1's conduit. |
| 4300 | Beach | open, 28 x 10 | Sundown | Out of the dark into low gold light. The path turns and runs along the shore: tree line on one side, surf on the other. The enemy's beachhead: turrets in the sand, landed dropships to fly round, gunships lifting off. A repair before the crossing. |
| 6000 | Open water | open, 30 x 15 | Sun on the horizon, then dusk | The path turns out to sea, towards the sun, which sits a little to one side of dead ahead so that what comes at the mech is not lost in it; the carrier is a shape against the sky. The widest tube in the game, with water for a floor. Big flyer waves launched from the carrier, picket boats, floating mines, and the barrage (below). |
| 8600 | The wake | open, 22 x 12 | Night | Up the carrier's wake under its running lights. Point-defence guns on the stern, the last escorts, then a climb over the stern and through the shield onto the deck. |

- **The barrage** is this stage's set piece, as the blast door is stage 1's.
  The carrier's main guns lay a line of shells across the tube. A bright
  line on the water shows where, and tightens until they land; then a wall
  of water stands there for a moment. Each line is aimed at where the mech
  will be at the speed it is flying, so holding the throttle flies into it:
  speed up to be past before it lands, or brake and let it land ahead. The
  first lines leave a gap at one side, so steering works too; later ones
  span the tube, and the last come as a pair that brackets the mech, where
  holding speed is the safe choice and changing it is not.
- **The felled tree** is the closing gate with a new look: a trunk coming
  down across the trunk run.
- **Nothing new to model for the path.** Turrets on trunks, in the sand and
  on picket boats are the turret; floating mines are the mine. The trees,
  beach, sea, dropships and carrier are scenery, made in code.
- **Night suits the end.** Shots, lasers and the barrage lines read best
  against dark water, and the carrier arrives as lamps before it is a shape.

### What is built of the path

Opened in the stage menu by clearing stage 1, or flown with `?stage=2` in the
address. The
test pilot clears it, and doing nothing does not.

- **The path is made from two functions of distance**, a heading and a
  height over the sea, not from points placed by hand: the tube's floor has
  to lie on the treetops, then the forest floor, then the sand, then the
  water, and the path has to end heading the way the sun sets. The floor is
  58 over the sea on the canopy, 6 in the trench and the deep wood, on the
  sand along the beach and on the water from there. It turns to run along
  the shore at 4000 to 4650 and out to sea at 5600 to 6500.
- **The tube closes onto the deck.** The deck's plating is 16 over the sea.
  Over the last 220 the floor climbs to it and the tube's height comes down
  to 6.5, so the path meets the arena's gate level and straight.
- **The felled tree** is a closing gate whose roof comes down, not its
  sides (`closing.drop`). It starts 540 short of the tree and takes 9 s.
  Flat out there is 9.4 of room under it, at 1.3x there is 5.8, and a run
  at 1.2x gets under only with the boost.
- **The barrage's numbers** (`BARRAGE_*` in `src/config.js`): a line is laid
  where the mech will be in 2.0 s at the speed it has, and is 22 deep either
  side of that. What is in it when it lands takes 2 damage, dashing or not.
  The water stands for 0.6 s, and flying into it is a crash that knocks the
  throttle down. A gap line leaves 15 clear at one side. A pair lands 40
  short and 64 beyond, so holding any speed is safe. Seven are laid: three
  with a gap, two across the tube, two pairs. They are not scaled by
  threat yet.
- **The land is one function of where a point is** (`src/art/coast.js`):
  how far it is from a straight shoreline decides sea, sand, scrub or
  forest, so the sea is one flat sheet. The tube is cut into that, which is
  what makes the trench. Trees are crowns and trunks drawn many at a time:
  a crown is a heap of rounded swellings with painted leaves on it, a trunk
  has buttress roots and painted bark, and the trees stood in the way have
  limbs and a ring of marker light at the heights that matter. Those near
  the mech are drawn in full and the rest plainly. Sun in the trench is
  soft round beams with a pool of light under each, never flat sheets.
- **The light is a list of moments by distance** (`DAY` in the same file):
  afternoon, shade with shafts of sun, gloom, sundown, dusk, night, and at
  the gate the lamps every arena is lit by, so the deck looks the same
  reached by the path as loaded on its own. Each moment also says how
  enemies are drawn against it: with the low sun behind them they are dark
  shapes with their lamps turned up, and by night they are as anywhere else
  (`world.foe`, which `src/render.js` reads; the station leaves it at 1).

Still open on the path: scaling the barrage with threat; whether dashing
should save the mech from shells; a look at it on a phone. Its music is its
suite (`docs/MUSIC.md`).

### The arena: the carrier's flight deck

Night, under floodlights. The bound is the carrier's shield, a dome: the mech
got in through it and cannot leave until the fight is over. The deck is the
floor, so landing and running matter here more than in stage 1. Cover is the
ship's own: the island tower off to one side, which is large, two raised
blast deflectors, and a stack of parked craft. Not a ring of equal pillars.
Cover does not reach the roof: the mech can fly over it and land on top. The
first version's deck fills the dome, and the dome is smaller than stage 1's
drum (about 90 in radius against 150), because a duel wants the two close.

The boss (settled): **the rival ace, in the rival frame, for the first time.** The
frame is modelled and waiting, a deck is a duelling ground, and it is the
fight the blade is for. It lands and runs as the player's mech does.

It is the size of the player's mech and moves by the same rules: the same
speed, dash, landing and running. It does not circle the middle as the
prototype boss does; it picks its ground and comes to the mech. It has no
guard. It is hard to hit only because it moves: the mech's shots are led in
a straight line, and a sidestep carries it clear of them. So the rifle wears
it down slowly, and the openings are where it is hurt.

- **Lance volley:** it dashes sideways and fires its rifle, shots alternately
  led and not, as the prototype boss's are. "Led" is for the way the mech
  moves in an arena: its controls turn with it as it faces the rival, so a
  held stick is a circle round the rival, and that is what the shot is aimed
  ahead on. Circling alone does not get clear of it.
- **Blade rush:** a line from it to the mech locks, then it comes down the
  line with both forearm blades out. Cover stops it. It is open for a moment
  afterwards: the time to fire a charge or to swing. Every other rush is
  aimed where a mech that keeps going will be, so that keeping going is not
  always the answer; turning back when the line locks is.
- **The parry (settled):** if the mech's blade is cutting when the rush
  reaches it, the blades meet. Neither is hurt, both are thrown back, and the
  rival is open for longer than after a rush that missed. A parry ends the
  rush: in the second phase the second one does not come. A dash off the line
  is still the safe answer; the parry is the one that pays.
- **The ship's guns:** below half, the deck guns fire on marked circles while
  the duel goes on. A shell comes straight down, so a circle is unsafe at any
  height and cover does not help.
- **Second phase:** the four vanes open, everything is quicker, the rush
  comes twice, and it launches a laser swarm of its own, which a dash or a
  piece of cover breaks.
- It is not destroyed. Beaten, it breaks off and leaves through the dome, to
  come back in stage 4. It still pays its score and salvage.

The camera has a limit on how fast it turns, lower when the two are close:
it sits behind the mech on the line from the boss, and a rush that passes
the mech would otherwise swing it right round. The limit is still quick
enough up close (half a turn in a little over half a second) to find the
rival again while it is open after a rush has gone by. Against a boss the
mech's own size it also stands off to the right and a little higher, over
the mech's shoulder, because straight behind, the mech hides the boss.
(Built; seen with a rush going by, not yet judged by hand.)

### What it needs built

- More than one stage in the game: its name on the cards and the check
  flying every stage; choosing the stage from the game, and earning the next
  by clearing one. (Built: see Architecture.)
- A look for each stage and section. (Built: a stage's definition says what
  it looks like, and a look that is not the station's has a file of its own
  in `src/art/`.)
- A `barrage` tool for layouts, with the autopilot taught to fly it so the
  check can still clear the stage. (Built.)
- Arena cover given as a list of boxes of any size, with tops the mech can
  land on, and a boss chosen by the stage. (Built: see Architecture.)
- The rival's fight: its movement and three attacks, the parry, and the frame
  put into the game. (Built, the second phase with it.)

The duel is built first, before the path that leads to it, in this order:
the boss chosen by the arena and cover as boxes, with nothing changed in
play (built); the deck, and the rival as a body that flies, lands, runs and
can be shot and cut (built); the volley, the rush, the parry and the
breaking off (built); then the second phase (built). Stage 2's path ends at the
deck; the duel can still be loaded by itself with a development key, 7 on
stage 1, as practice that pays nothing.

What is built of the duel:

- **The deck** is a dome 90 in radius over a floor of plating, with the
  island tower, two deflectors and a stack of two parked craft as cover, all
  of which can be flown over and landed on. It is drawn at night: painted
  runway lines, floodlights on masts, the shield as faint lines, the sea
  below the deck's edge. Loaded by itself with key 7 it stands at the end of
  stage 1's path, so the station is there beyond it.
- **The rival waits** on the deck, past the middle, facing the gate, and
  moves once the mech has been in for a moment.
- **It moves by the mech's rules:** it keeps about 34 from the mech and
  circles it, one way and then the other; it is on its feet for a few
  seconds and in the air for a few, by turns; every two seconds or so it
  sidesteps with the mech's dash. Where it would run into cover it goes
  round the other way and over.
- **It attacks by turns,** a volley and then a rush, resting a second or two
  between. Each has a wind-up that is seen and heard, and threat does not
  shorten it.
- **The volley** is five shots from the lance after a sidestep: the second
  and fourth aimed where a circling mech will be, the others nearly at it.
  Threat adds shots.
- **The rush:** it stops and coils, and a thin line from it shows where it
  will go. The line follows the mech for 0.6 of a second, locks and blinks
  for 0.4, and then the rival comes down it at well over the mech's dash
  speed and on 14 past where it was aimed. It goes by the mech like a blade,
  not a ram: what it passes within reach of loses two hull. The line is
  drawn as far as the rush will really get: cover, the floor and the dome
  stop it. It does not rush a mech it has no clear way to; that gets the
  lance.
- **Open:** after a rush it skids to a stop and stands for a second with its
  back to the mech, slow to turn. Parried, it is open for two.
- **The parry:** a swing begun as the rush sets off meets its blades: from
  its usual distance, any time in the quarter of a second it takes to
  arrive, and not before. The lock's blink, 0.4 of a second long, is the
  count-in. Neither is hurt, both are thrown
  back, and it reels. A rushing rival is not cut by the swing that parries
  it.
- **The second phase** begins at half its hit points, once it has finished
  what it was doing and is no longer open. It stands for a second while its
  four vanes open, and they stay open, with its lamps hotter. From then on
  wind-ups take 0.8 of their time, rests 0.6, sidesteps come more often, the
  volley has two more shots, and its attacks go swarm, rush, volley in turn.
  The time it is open for after a rush is not shortened.
- **The second rush:** after the first it skids round for 0.3 of a second and
  lines up again, with 0.75 of warning, 0.4 of it locked. One of the two is
  aimed ahead of the mech and one at it. It is open only after the second. A
  parry ends it at the first, and so does being behind cover when it looks
  for its second line.
- **The swarm:** a second's gathering at the ends of its vanes, less the
  quickening, then two waves of five lasers a second apart, each a little
  over a second in the air. A dash breaks the hold of all that are in the
  air, and cover breaks each it comes between; they then fly straight on.
  Circling does not shake them. A wave costs one hull at most, and the dash is
  back before the next one lands. Dashing too early is the mistake: the
  second wave has not left yet.
- **The ship's guns:** every three seconds or so, three circles 10 in radius:
  one on the mech, one where it will be if it keeps on as it is going, one
  near by. A shell lands 1.6 seconds after its circle appears and costs one
  hull to whatever is inside, at any height, behind cover or dashing. A faint
  column stands over each for a mech in the air, and the HUD warns a mech
  that is in one. They do not hurt the rival.
- **On a touch screen** the blade, which swings by itself, does not swing at
  a rush unless the stick is pushed towards the rival; then it parries.
- **Beaten, it is not destroyed:** it reels, then goes up and away from the
  mech and out through the shield, and the stage is called clear after it
  has gone. It pays its score and salvage as any boss does.
- **The autopilot** gets off the line of a rush, dashes or turns back when a
  volley comes, dashes as a swarm arrives, keeps out of the circles, and never swings the blade, so the check proves the duel can
  be won with the rifle alone and without a parry. Pilots with a person's
  reactions (a quarter and four tenths of a second) get through it too; the
  second phase costs them a hull or two.

Open: every number of the rival's attacks in both phases, which are first
values judged by the autopilot and not yet by hand; whether the rival should
leave a repair as it changes, as the warden does; whether 34 is the right distance for it
to keep (at that range a machine the mech's size is small on the screen);
whether the touch rule for the parry above is right, or a touch screen wants
a button; whether a parry should score; whether a rush that comes down from
the air should carry on along the deck (it stops where it meets it); whether
the sea beyond the deck's edge should be lower ground the fight can
drop to, rather than the deck filling the dome; a tune of its own for the
path; the names.

## Stage 3: Veyra by night (built, to be tuned by hand)

The colony's capital, held by the enemy, on the same night stage 2 ends in.
Rain, searchlights, lit towers. The stage runs over the rooftops, down into
an avenue between the towers, under the centre through a road tunnel, and out
into a shockwave that puts out the city's lights and the mech's power
together. The mech comes down in the street and runs, with nothing but its
blade, until the power comes back. Then it flies again, to the plaza where
the machine that made the shockwave stands: a walker on four legs, as tall as
the buildings round it. The names are working names.

**Built so far:** all seven steps of the order at the end of this section, to
be tuned by hand. Power as a state of the mech; the whole fight with the
walker in its plaza: on its feet, its fall, and down, until its core is
destroyed; running on the path, with lancers, roadblocks and falling wreckage;
and the city, the whole of the stage's path, from the roofs to the plaza. It is
in the stage menu, opened by clearing stage 2, and flown with `?stage=3`
whether it is open or not. The fight alone is tried with `?arena=plaza` (key 8 on stage 1)
and the run alone with `?path=street` (key 0), as practice that pays nothing.
See Built so far, below.

About 8800 long. A little under three minutes at 1.0x, because the stretch on
foot goes by more slowly than the rest.

**The light is the city's own, and it can be put out.** Windows, signs and
street lamps light the stage, not the sky. Like stage 2's sunset the light is
set by distance: the blackout begins and ends at a place, not a time.

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | Rooftops | open, 26 x 13 | Night and rain, the city glowing from below | Over the roofs, which are the floor. Towers stand above the roofline and are in the way. Flyers come up out of the streets, turrets sit on the roofs, searchlights sweep. The first gunship. |
| 1300 | Avenue | canyon, 16 x 12 | Signs and lit windows | Down between the towers. Skybridges to go over or under, a raised rail line down the middle to pick a side of, turrets on the building fronts, mines strung across. A repair near the end. |
| 3000 | Underpass | tunnel, 11 x 8 | Strip lights, flickering by the end | The road dives under the centre. Columns and barriers with a gap to thread, turrets on every surface. Short. |
| 4200 | Blackout | street, 13 wide, on foot | Dark | Out of the tunnel, and the shockwave arrives. See below. |
| 5600 | Power back | canyon, 16 x 12 | The lights returning, block by block | The mech takes off. A power pickup, then the biggest waves of the stage: everything the enemy kept on the ground through the dark goes up at once. |
| 7400 | Boulevard | open, 26 x 13 | Searchlights, all on the mech | The last straight to the plaza, with the walker at the end of it and growing. Its escorts, roof turrets, and in under its hull to the gate. |

### The blackout

This stage's set piece, as the blast door is stage 1's and the barrage is
stage 2's. It is the one place the path takes an axis away.

- **The shockwave.** The mech leaves the tunnel into a lit avenue. Far down
  it, over the roofs, the walker is seen for the first time. A ring of light
  leaves it and comes up the avenue, and the lights go out behind the ring,
  block by block. It reaches the mech at 4200. (Proposed: the walker makes
  it. That shows the boss early, and gives the boss a signature attack the
  player has already met.)
- **What goes out:** flight, the rifle and its charge, the lasers, the boost,
  and the energy shield. The gauges for them go dark in the HUD. Fire gives a
  dry click. The blade works, and it is the only light the mech makes.
- **Coming down.** The thrusters cut and the mech drops to the street and
  lands running. The fall does no harm.
- **On foot the level still never stops.** The mech runs. Forward and back
  are still the throttle, between 0.6x and 1.6x of a run's pace, which is
  about 0.6 of flight's: a jog to a sprint. At 1.0x the blackout takes about
  forty seconds.
- **Moving:** left and right across the street. Up is a jump, down is a
  slide, so wreckage is gone over, under or round, as stage 1's trench beams
  are. Dash with a direction is a sidestep on its legs, with its moment of
  safety. Dash with none does nothing: there is no boost.
- **Nothing shoots in the dark.** The pulse has put out every gun, theirs as
  well as the mech's. What is left is legs and blades.
- **Lancers** are the enemy here, and new: a ground machine a little smaller
  than the mech, on two legs with real feet, with a long pike. They
  stand in the street, fixed to the world, so the level brings them to the
  blade. One winds up as the mech comes near (its lamp flares, the pike draws
  back, a strip of street is marked) and thrusts along the strip. Cut it
  first, sidestep, or jump. A plain one falls to one cut. An armoured one
  takes two from the first blade and one from the best, so the blade part
  earns its price here.
- **Roadblocks:** a row of lancers with shields locked, across the whole
  street and too tall to jump. Each falls to one cut, whatever the threat.
  Cut a way through or hit the shields like a wall. This is where the blade
  is not a choice. There are two or three, the last at the end.
- **Wreckage:** the flyers that were in the air come down. A circle on the
  street marks where each will land, in the first stretch. After that they
  lie where they fell, burning, to be jumped, slid under or run round.
- **Dead turrets** line the street, dark and harmless. Cutting one pays.
- **Seeing in the dark.** Darker than anything before it, but dark is for
  mood and never hides a danger. Everything that can hurt the mech carries a
  lamp or a marked strip. Wreckage is lit by its own fires. The blade lights
  the street round the mech. Lightning now and then shows the whole street.
- **Power back.** At 5600 the lights come on again block by block ahead of
  the mech, and its systems restart in turn over a short distance: thrusters
  first, and it leaps and takes off, then the rifle, the lasers and the
  shield, which comes back charged.
- **Music:** it cuts dead with the lights. Through the blackout there is the
  drone, a half-time kick and the mech's footfalls. It builds back over two
  bars as the power returns.
- **The side-on camera** stays, as on all of the path. A run with jumps and
  slides reads well from the side.
- **Touch** swings the blade by itself, as everywhere. Steering to bring
  things into reach is the play. Any text naming the blade's control comes
  from `controlText()`.
- **The autopilot** runs it with the blade swinging by itself, as a touch
  screen's does, in this section only. Everywhere else the check still
  proves the stage can be cleared with the rifle alone.

### The arena: the central plaza

Night, in the rain, at the foot of the city's great tower. A drum: the wall
is the fronts of the buildings round the square, the roof is low cloud. About
160 in radius, a little more than stage 1's, because the boss needs the room.
The floor is paving and matters, because the mech will be put on it. Cover is
low and belongs to a square: a fountain's plinth in the middle, parked trams
(long and low), shelters, and the podiums of two corner buildings, which are
tall with tops to land on. The walker's track is kept clear of cover in the
first version.

The boss (settled): **a giant four-legged walker.** Not a rival frame; a
machine of its own kind, in the enemy's charcoal and red. Its hull stands
about 22 above the paving, so the mech flies under it and between its legs.
It is the first boss made of parts: four legs, each with hit points of its
own, and the hull. The lock is on one part at a time. It starts on the
nearest leg, a control moves it to the next, and it moves on by itself when
a part is destroyed.

**On its feet.** It walks a slow circuit of the plaza, a foot at a time. The
hull's armour turns everything aside: only the legs can be hurt. The hull is
solid, to shots and to the mech.

- **Footfall:** every step is an attack. A shadow marks where the foot comes
  down. The foot crushes what is under it, and a low ring runs out over the
  paving from where it lands: be in the air, or jump it.
- **Hull guns:** a volley from the side that faces the mech, shots
  alternately led and not, as the other bosses' are. They cannot fire
  straight down.
- **Sweep:** a beam from under the chin. A line on the ground marks it,
  locks, then it fires and swings through an arc, in front of the walker and
  beneath it. Cover stops it. Under the hull is not a safe place.
- **Missiles, for a mech that stays far off** (added once the fight had been
  played, as it was far too easy to circle at a distance and shoot). Beyond 75
  from what it is locked on the mech's shots lose force against the walker's
  armour, and after a while out there missiles come off its back and home,
  whatever else it is doing. A dash or cover shakes them off. The same holds
  once it is down. Staying far off is not forbidden; it is slow, and no safer.
- **The pulse:** the stage's shockwave, made small. The longest and loudest
  wind-up of the fight, then a ring through the whole plaza. Solid cover
  shadows it, as it stops the beam. Caught in it, the mech loses flight, the
  guns, the lasers, the boost and the shield for about five seconds, the
  plaza's lights go out, and it drops and runs with the blade. That is the
  danger, since every footfall's ring must now be jumped. It is also the
  opening: the blade cuts a leg about half as hard again as the rifle. Hide
  from it and keep shooting, or take it on purpose beside a leg.

**The fall.** When the second leg is destroyed, whichever two they are, the
walker comes down where it stands. A shadow marks where the hull will land,
and what is under it is crushed. The two legs left fold under it. It does not
walk again.

**Down.** The fight is not over. The fall splits the armour over its back and
the core shows there. The lock goes to the core, and only the core ends the
fight.

- The fallen hull is ground. The mech can land on its back and run on it,
  and the blade is the best thing to bring to the core. From the paving in
  front the hull's own bulk is in the way: gain height or climb on.
- It turns where it lies, slowly, dragging itself round to bring its guns to
  bear.
- **The two legs left are arms now.** A slam comes down on a marked circle. A
  sweep comes across its own back along a marked strip, to clear the mech
  off: jump it. Each can still be destroyed. One gone is one attack fewer,
  and it pays, but it does not end the fight.
- Everything is quicker: a longer volley, the sweep beam twice, the pulse
  more often. The place to be when a pulse lands is on its back, already at
  the core, where only the leg's sweep can reach.
- With the core gone it is destroyed, unlike the rival.

Threat gives the legs and the core more hit points, shortens its rests and
lengthens its volleys. Its wind-ups do not shorten. It is two legs at every
threat.

### What it needs built

Stage 2 came first, and brought what any second stage needs: more than one
stage in the game, a look for each stage, and light that changes along the
path. On top of that:

- **Power as a state of the mech (built)**, on or out. Out means no flight,
  rifle, lasers, boost or shield. The walker's pulse sets it, and the plaza's
  lights go out with it. So does a section of the path that is on foot.
- **Running on the path (built):** a section marked as on foot, where the mech is
  held to the floor, jumps and slides, and the level goes by at a run's pace.
  The landing at one end and the take-off at the other. The arena's landing
  and running are the start of it. The autopilot is taught to run it, and
  the check gains rules: on foot nothing leaves the rifle, no lock gathers,
  no boost starts, and the stage can still be cleared.
- **The lancer (built):** a model, its wind-up and thrust, its armoured and
  elite kinds, and the roadblock. A tool for layouts that drops wreckage on a
  marked circle (the same marker as the guns on stage 2's deck).
- **The city (built)**, in code: towers with lit windows, signs, street lamps,
  rain, searchlights, the raised rail line and skybridges. Every lamp belongs
  to the grid, so the scenery can put a block out and bring it back
  (`src/art/city.js`, with the towers and their windows in `src/art/towers.js`).
- **A boss made of parts (built):** several targets in one fight, a lock that
  moves between them from the keyboard, a gamepad and a touch screen, and
  their hit points in the HUD. A boss whose body is solid and moves, with a
  top to land on.
- **The walker (built):** its model, its walk, its attacks, its fall, and the
  fight once it is down.
- **Sound (built):** the dry click, the power going and coming back, the jump,
  the slide, each system as it wakes, all of the walker's, and the blackout's
  music with the build back.

### Built so far

How the first five steps were settled, where the plan above left it open. All
of it can be changed by hand: the numbers are the `POWER_`, `RUN_` and `WALKER_`
ones in `src/config.js`.

- **Everything goes out together, the energy shield too.** In the arena it all
  comes back together, the shield charged; on the path, in turn (below). The
  mech drops, lands and runs at 0.6 of flight's pace; a dash is a shorter
  sidestep on its legs.
- **To try it** without waiting for the pulse: O on the keyboard, in a trial
  only, cuts the power for five seconds or brings it back.
- **The walker's legs are solid** as well as its hull. A leg that comes between
  the camera and the mech is drawn faint.
- **Its back is ground already:** a mech can land on the hull while it walks,
  and is carried along.
- **The lock** goes to the next leg round, to the right, and round again: Tab
  or U, the right stick pressed in, or a Lock button that is only on the touch
  screen in this fight. The other half of the proposal for touch, the part
  nearest the middle of the screen, was dropped: the camera keeps the locked
  part in the middle, so it would always be the one already locked.
- **A leg has 180 hit points** at no threat. The test pilot, with the rifle
  alone, has it down in about 50 seconds, or 80 at threat 12.
- **It attacks in a round:** volley, sweep, volley, pulse, with a rest after
  each of a second or two that threat shortens. Its steps go on through all
  of it, except that it stands still for the sweep and the pulse. Destroying a
  leg breaks off whatever it is preparing.
- **The footfall** is marked by a ring on the paving and a second that closes
  on it as the foot comes down. Under it costs two points. The ring that runs
  out is about 2 high and reaches 55, fading, and costs one.
- **The volley** is six shots at no threat, from three guns on each flank.
  When the mech is too low or too far under for them to bear, it sweeps
  instead: that is what makes under the hull no place to sit.
- **The sweep** comes from a turret under the chin that follows the mech all
  the time, so it can be seen where it is looking. The line follows the mech
  for a second, locks for 0.6, and then the beam comes down it from above the
  mech to the paving and back in under the hull. Two points.
- **Range:** a shot does all its damage from within 75 of the part it is locked
  on, less and less from there to 100, and 0.35 of it beyond (`WALKER_RANGE`).
  That is so for the rifle, the charged shot and the lasers, against the legs
  and the core. It is seen: the shots glance off in sparks, the mark on the
  part goes dim, and the HUD says "Out of range" and how far it is.
- **The missiles** are announced after two seconds out of range, with the racks
  on its back lit and an alarm, and leave 1.3 later: two waves of six, 1.7
  apart, and again four seconds after the last for as long as the mech stays.
  They are on a clock of their own, over the volley, the sweep and the pulse.
  In the volley's place they made it safer far off than near, as one dash
  answers them all. They are steered and shaken off as the rival's lasers are,
  by the sidestep on foot too. They do not come while it lets the mech in from
  the gate, nor while it staggers or falls.
- **What that comes to,** at no threat, for someone who weaves and dashes from
  the missiles but minds nothing else: from 60 off the whole fight takes about
  100 seconds, and from 110 about 320, and it costs nearly twice the hull.
  Someone who only weaves at 110 is lost before it is down.
- **The pulse** gathers for 3.8 seconds, which is long enough to reach cover
  from anywhere in the plaza. While it does, the paving is lit and what cover
  shadows stays dark: those are the places to be. Only cover stops it. A dash
  does not, and neither does height. It does no harm itself.
- **Cover stops all of it:** the ring of a step, the shots, the beam and the
  pulse. A dash passes through all of it but the pulse.
- **The fall** marks the paving in red, then the hull comes down and crushes
  what is under it for two points. It does not crush cover: its way round is
  kept clear of that.
- **Down, the core** stands out of the front of its back, in a ring of torn
  plates, with 320 hit points at no threat. From the paving the hull hides it
  all the way round. The test pilot lands on the hull and has the core in about
  20 seconds at no threat and 30 at threat 12; one that keeps its distance and
  shoots takes between two and three times as long.
- **It turns** to bring the mech off its bow, at up to 0.36 radians a second
  with two legs to drag itself by, 0.24 with one and 0.12 with none. Not while
  it is ridden, nor for the sweep, the pulse or a leg across its back. So it
  can be kept behind for a while, and each leg lost makes that easier.
- **What it does depends on where the mech is.** The turret under its chin is
  crushed, so the sweep comes from its eye, and only ahead. Its batteries bear
  on their own sides and upwards: hovering over its back is in their way, and
  standing on it is not. Whatever cannot reach gives way to something that can.
- **The slam** follows the mech on the paving or in the air, stops 0.55 before
  it falls, and crushes within 8 for two points. A ring runs out from it as
  from a step. Against its flank, where no foot can land, one comes down near
  by and the ring does the work.
- **The leg across its back** is laid flat beside the deck for 1.7 seconds, then
  wiped over all of it in about half a second: one point, and the mech is
  thrown off. Jump it on foot, or climb. The core draws down into the hull and
  the plates shut over it as the leg goes by, so it is also a break in the
  cutting.
- **The second sweep** has 1.2 seconds of warning of its own, and does not come
  if the mech has got behind it. Four more shots to a volley, rests of about a
  second, and never less than seven seconds from one pulse to the next.
- **With both legs gone** only the pulse can reach a mech on its back. That is
  the reward for the extra work.
- **The wreck** stays where it lies and burns, and is as solid as before.
- **The city's lights are the mech's:** with the power out the plaza goes dark
  block by block, and comes back the same way.
- The tower is a plain design of its own, not the title picture's. The gate
  and two side streets are shut by a red fence of light.

And running on the path, step 5:

- **A section on foot** is one marked `foot` in the stage's definition. The power
  goes as the mech comes into it and is back as it leaves. Neither the landing
  nor the take-off is the player's to do, and neither can hurt.
- **Both a jump and a slide.** One of them alone would leave one answer to
  everything. The jump clears about 4.8, the slide gets under 2.7. A tap slides
  for 0.45 seconds and holding on for up to 1.1. It never ends underneath
  something, and a jump waits until there is room. Down in the air brings the
  mech down sooner, into a slide.
- **On its feet it is as tall as it is,** not the ball it is in flight: from its
  shins to its head, or to its shoulders in a slide. So there is no guessing at
  how near is near enough.
- **Wreckage is of three kinds only,** and the check holds the layout to it: at
  most 3.2 high, to jump; at least 2.7 off the ground, to slide under; at least
  7 high, to run round. Each has one hot edge, on the side to pass it by: the
  top, the underside, or the upright end. That is how it is read in the dark.
- **A low wreck is a floor.** Come down on it and the mech runs along it, so a
  late jump is not punished, and a tram on its side can be run along.
- **A crash** costs one point of hull and some speed, as in flight. No wreck is
  long enough to cost two.
- **The order the systems come back:** the thrusters, the rifle after 0.6
  seconds, the lasers after 1.2, the shield after 1.8. The thrusters carry the
  mech up for the first 0.4, whatever is held.
- **What was in the air comes down** as the power goes, and goes up where it
  lands. That does no harm. What does is marked, and is in the next list.
- **The run takes about 40 seconds** at 1.0x, 24 at 1.6x and 65 at 0.6x. The
  autopilot has it without a scratch at every pace, with the blade swinging by
  itself as a touch screen's does.
- **The practice street** is 2900 long: the end of the underpass, the avenue, the
  run, the power back with a few waves, and the plaza with its walker. It is in
  `PATHS` in `src/stage.js`, and the real stage will take the run from it.
- **The camera** comes down with the mech and goes past the wreckage as the mech
  did: under what hangs, round what is tall.
- **The wave of light** that puts the street out comes up the avenue from where
  the plaza is. Nothing is seen to make it yet.

And what is in the way of the run, step 6:

- **A lancer waits with its pike upright,** the head of it lit, which shows over
  the mech's shoulder from far down the street. Winding up, it lowers the pike at
  the mech. Their lamps are crimson, because fire and the hot edges of the
  wreckage are amber.
- **The strip follows the mech, then holds still** for the last 0.4 seconds: amber
  while it follows, red once it holds. So moving early only turns it, and moving
  once it is red gets clear of it. It winds up for just under a second, less with threat,
  and thrusts just as the mech gets there, whatever the throttle is at.
- **Its pike reaches no further than the first blade does.** A mech that swings
  in time is never stabbed from out of reach.
- **Three ways past one:** cut it, get off the strip, or jump it. A slide does not
  help. One that stands well to the side lets the mech go by.
- **A cut that does not fell it still breaks the thrust:** it reels aside, and a
  mech can push past. So a cut that lands is never followed by a stab. An
  armoured one takes two cuts from the first and second blades and one from the
  third; an elite, quicker, and aiming ahead of the mech, takes two from the
  first. At 0.6x there is time to cut twice.
- **Run into one and it goes down too:** a crash, one point of hull, and no score.
- **A roadblock** is seven shields from wall to wall. One swing opens a way
  through it anywhere across the street. Without one it is a crash like any
  other, through and out the other side. There are three on the practice street.
- **Falling wreckage** marks its circle 1.5 seconds ahead, and lands as the mech
  gets there at the pace it is going. Run out of it to the side, brake, or
  sprint. Then it lies there and is jumped. There are three in the first
  stretch: two with places of their own, and a gunship aimed at the mech.
- **The box says what to do** about a circle the mech will be in, about a
  roadblock, and about lancers until two have been cut down.
- **A blade that swings by itself** (touch, the autopilot) waits for the moment
  that takes in two lancers side by side. The autopilot runs all of it without a
  scratch, at every pace and threat tried.

And the city, step 7:

- **The path is the table's,** 8800 long, in `STAGE_3` in `src/stage.js`, the
  third in `STAGES`. Each section's `look` says what
  kind of place it is: `roofs`, `avenue`, `underpass`, `street` or `boulevard`.
- **The roofs are a long way up.** The stage's `above` says how far the tube's
  floor is over the street: 46 over the roofs, coming down to the street
  between 1380 and 1900, at the head of the avenue. The city is drawn from the
  street, so the cross streets glow far below between the blocks.
- **Seven towers stand up through the roofs** and are in the way, drawn from the
  street to 70 to 160 over the roofline, each with a lit band at the height the
  mech flies, to be seen in time.
- **The avenue** has five skybridges across it, each with room over and under,
  and the rail line down its middle from 2150 to 2900: a deck on piers 64
  apart, with a train standing on it, and room to either side. Mines hang on
  cables from the fronts.
- **The underpass** has five barriers, each a wall with a gap that moves round,
  framed in amber, and four columns between them. Its turrets are on the floor,
  the roof and both walls in turn. Its strip lights fail over its last 250.
- **The run is the practice street's,** the same layout moved to 4200: one
  function, `blackout()`, lays both.
- **The searchlights** sweep the cloud over the roofs and the avenue. Down the
  boulevard they swing onto the mech as it comes near and stay on it, and the
  mech is lit the brighter for each one.
- **The light is set by the kind of place,** and eased across each edge: far fog
  over the roofs, dark in the tunnel. The blackout takes it from any of them.
- **It is drawn in stretches of 400,** and only those from 300 behind the mech to
  1300 ahead are drawn, which the fog hides the edge of.
- **The test pilot** had to learn to see past the next obstacle, to go round a
  box to its target, and not to dodge into a tower. It clears the stage at
  threat 3 on every seed tried, in about three and a half minutes with the
  walker, and it now crashes less on stages 1 and 2 as well.
- **The practice street** is drawn the same way, so it now starts in a whole
  tunnel rather than at the end of one.

The order:

1. Power going out in the arena, where landing and running already exist.
   **Built.**
2. A walker that walks, with legs that can be locked, destroyed and brought
   down. **Built.**
3. Its attacks: the footfall's harm and the jump that clears its ring, the
   hull's guns, the sweep, the pulse. **Built.**
4. The fight once it is down. **Built.**
5. Running on the path. **Built**, on a practice street.
6. The lancers, the roadblocks, and wreckage that comes down on a marked circle.
   **Built**, on the same practice street.
7. The city: the whole of the stage's path, and all of it drawn. **Built**,
   and the stage is in the menu, opened by clearing stage 2.

The walker came before the city, as the duel did before stage 2's coast.

Open: whether the walker makes the shockwave, or something else does;
whether anything should shoot in the blackout after all, which goes with
whether the blade cuts enemy shots (see Core loop); the run's pace and the
blackout's length, now that they can be tried; whether
the walker should fire its sweep beam down the boulevard on the way in;
whether it should crush cover it walks over (so far it meets none); whether
the city and its tower are the title picture's; all the numbers; the names.

## Stage 4: Dawn Line (built, to be tuned by hand)

Built as set out below: the path and its scenery (`src/art/space.js`), the
broadside (`src/broadside.js`), the plates (`src/plate.js`), the relay hall
and its fight (`src/hall.js`, `src/art/hall.js`), and the way out with the
fire and the rival (`src/escape.js`, `src/art/fire.js`). The check holds it to
the rules below, and the test pilot clears it. What is left is judging it by
hand: the numbers in `config.js` (`HALL_`, `FIN_`, `ARC_`, `FIRE_`, `ESCORT_`,
`PLATE_`, `BROADSIDE_`), and the look of each place. The fins are the rival's
own vanes, drawn off its rig; they have no model of their own. The flagship is
drawn whole, in `src/art/space.js`: its bow down the flank, the well over its
back at the breach, and ahead of both the main hull. That hull has a cut-back
face with lines of lit ports along its decks, tiers stepping up and back to a
wide, low bridge with masts, wings with guns and engines, and red running
lights and strobes, with the sunrise on its edges. Its doors, the falling frame
and the gantry each have a name of their own in the HUD's box.

The battle over the planet, at the end of the night that stages 2 and 3 were
fought in. Two fleets are at it in orbit, and the mech goes up through the
middle of them to the enemy's flagship: across the line, through a cruiser
broken in two, between two ships trading broadsides, down the flagship's
flank, and in through a hole it blows in the side. Inside is the hall that
powers the ship, and the rival, who is there to keep it. The fight is not to
beat the rival but to break the hall's three relays, and the rival has to be
put down for a moment before any of them can be touched. With the last one
gone the ship begins to die. The rival and the mech leave the same way, down
the ship's spine with the fire behind them, and come out into the sunrise as
it goes up. The names are working names.

Settled, from the owner's outline:

- A space level, with a battle going on all round the mech.
- The arena is inside a giant ship, and the mech gets in through a hole it
  blows in the ship's side.
- The fight is won by destroying the ship's machinery, not by beating the
  rival.
- It ends with the mech and the rival both getting out, and the ship
  exploding.
- On the way out the rival turns on the mech at least once.
- A mech lost on the way out is given a choice: the whole stage again, or
  only the way out.

The outline's "maybe" is taken up as the heart of the fight: the rival has to
be hit until it is disabled, and that is what gives the time to destroy a
relay. Everything else here is proposed.

About 7600 to the hall and 1900 out of it again: 9500 in all, with the fight
in the middle of the path and not at its end. A little over two minutes in at
1.0x. The way out is half a minute at 1.0x, and is not flown at 1.0x.

**The night ends as the stage does.** The way in is over the planet's dark
side, lit by the battle and by nothing else; the sun is behind the planet's
edge the whole way, a thin bright arc. Stage 3's city is a patch of light far
below (proposed). The way out comes up into the sunrise. Like stage 2's
sunset the light is set by distance.

**The battle is not about the mech.** In stages 1 to 3 everything on the path
is aimed at the mech. Here most of what is in the sky is aimed at something
else: ships at ships, fighters at fighters. The mech crosses a battlefield,
and the biggest dangers on the way in are other people's fire.

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | The line | open, 28 x 15 | Dark, flashes ahead | Out from among our own ships, which fall behind. Their fighters and the enemy's are at each other all round, as scenery. Flyer waves from ahead, and the first interceptors from behind (below). The first gunship. |
| 1300 | The wreck | open, 24 x 14 | Fires inside the hull, sparks, fragments tumbling | A cruiser of theirs lies ahead along the way. As the mech comes up on it, our ships' beams cut into it and it goes up from stern to bow: its middle is blown out, and its two sides, torn open with their decks and rooms showing, drift apart in pieces, rolling and turning, further off with every second. What was its middle is in the way: keel beams rolling over to go over or under, chunks of its hull to go round (turrets on some still work), plates of its armour, mines sown between. A repair near the end. |
| 2700 | Crossfire | open, 30 x 15 | Every salvo lights it | Out between two ships of the line, one of ours and one of theirs, trading fire across the tube. The broadside (below). Gunships, flyer waves, interceptors. |
| 4700 | The flank | open, 26 x 12 | The flagship's own lamps, red | Along the flagship's side. Its hull is a wall down one side of the tube, as the tree line is on stage 2's beach, and the planet is beyond the other. Point-defence turrets all over the hull, gunships dropping out of its bays, mines. A power pickup. |
| 6300 | The breach | open, 20 x 11 | The cracked plate, glowing ahead | The path turns in at the hull. The breach (below). |
| 6900 | Through the decks | tunnel, 11 x 8 | Red emergency lamps, air streaming out past the mech | In through the hole. The ship is sealing itself: two bulkheads to race, turrets on every surface. Short. A repair before the hall. |

- **Interceptors** are the first enemies that come from behind, which a
  battle all round the mech needs. They are the flyer, flown another way.
  One comes up from behind at 1.3x of the level's base speed, whatever the
  throttle, and the edge warnings the plan has always meant for this show
  where (see Making 3D readable). It does not fire until it has drawn level
  beside the mech: what cannot be seen does not shoot. Then it fires across
  the tube, and after a few seconds pulls ahead and is a flyer like any
  other. Fly faster than it and it never arrives. Brake as it comes level
  and it overshoots, into the rifle's reach before it has lined up. Beside
  the mech it is in reach of the blade. They come in ones and twos, never
  as a wave.
- **The broadside** is the crossfire's set piece. The two ships are firing
  at each other, and the tube is in between. Each battery has a place on the
  path and a rhythm of its own. A thin line across the tube shows where one
  fires, and brightens through its count; then for a moment the fire is
  there. First single beams: a bar of light across the tube at one height,
  to go over or under. Then curtains: a whole battery at once, a sheet from
  the tube's floor to its roof. Nothing steers round a curtain. It is
  crossed by arriving while it is dark, which is the throttle's job, and its
  rhythm can be read from well short of it. Last, two curtains close
  together and out of step, where only one stretch of speeds gets through
  both. It is not the barrage again: the barrage is aimed at the mech, so
  any change of speed gets clear of it; a curtain keeps its own time, so the
  right speed has to be found.
- **The breach** is how the mech gets in, and the player makes it. Our ships
  have been firing on one stretch of the flagship's flank all through the
  battle, and one plate there is cracked and glowing. From 6300 the path
  runs straight at it, 600 away. The plate is a target fixed to the world,
  with hit points, so the level brings the mech to it: at 1.0x there are ten
  seconds to break it, at 0.6x nearly seventeen, flat out six. It is what
  the charged shot is for, the lasers lock on it, and the blade can have the
  last of it. When it goes the air inside blows it outward, and the mech
  flies in through the hole. A plate still standing when the mech arrives is
  flown through all the same, as a crash: two hull and the throttle knocked
  down, as for a closing door. The level never stops. Turrets round the
  plate cover it.
- **What stands in for a floor.** Space has none, and the game reads height
  from one: the drop-line, the shadow, the lines that make speed visible.
  Only the decks have a floor of their own. A navigation
  plane was tried for the rest, a grid of lines at the tube's floor: it made
  the open places feel like a rail, and is gone. What there is now is an edge
  shown only where the mech comes near one that nothing stands at, a patch of
  grid on that side or under it that fades as the mech goes back; and dust
  and debris streaking past, ships alongside and fighters round the way.
- **Nothing new to model for the path.** Interceptors are the flyer; turrets
  on the wreck and the flagship are the turret; mines are the mine. The
  ships of both fleets, their beams and flak, the fighters that are only
  scenery, the wreck and the planet are made in code.

### The arena: the relay hall

The room that feeds the flagship its power. A drum, about 120 in radius and
70 high: larger than the carrier's deck (90), because this fight is over
ground as well as with the rival, and smaller than stage 1's (150). Charcoal
and red, lit from below: the middle of the floor is a well of grating with
the reactor's light coming up through it. The floor is plating and matters,
since the rival lands and runs here as it does on the deck.

- **Three relays:** pylons about 28 tall, a third of the way round from each
  other, 70 out from the middle. They are solid, so they are cover, and they
  are what the fight is for. A relay destroyed is cover gone: the hall gets
  barer as the fight goes on and the rival gets worse.
- **What stays:** two long low conduit runs, and a gantry with a top to land
  on.
- **Two doors:** the one the mech came in by, and one across the hall from
  it, shut until the end.

The boss (settled): **the rival ace, a second time, and not there to be
beaten.** It is standing over the well when the mech comes in, with its fins
already out over the relays.

**What it comes back with (proposed): its four vanes are fin units now.** The
player's back unit ends in floating fins, and the rival's vanes do the same:
they leave its back and fly by themselves. That is the part that shows on it,
and it has two uses.

- **The ward:** a fin hangs over each relay and holds a barrier round it.
  Under its barrier a relay cannot be hurt by anything. The barriers are the
  rival's doing and last only while it is up.
- **Fin fire:** the fins not holding a ward fight beside it. With three
  relays standing that is one fin; each relay lost frees another.

**Putting it down.** It fights as it did on the deck, and is hurt the same
way: slowly by the rifle, properly in the openings after a rush, best after a
parry. But its hit points here are a guard, a little under half of what it had
on the deck, and when they are gone it is not beaten. It is down. It drops
where it is, onto the floor or the cover under it, and kneels there dark. Its
barriers go out, and the fins that held them fall, for 6.5 seconds.

**The window.** While it is down:

- The lock goes by itself to the nearest relay still standing. The control
  that moves the lock, built for stage 3's walker (see Controls on every
  device), moves it to another.
- A boost with no direction held is a burst straight at what is locked, as
  it always is in an arena. So the dash button takes the mech to the relay.
- A relay takes everything: the rifle, the charge, several of the lasers'
  locks, and the blade most of all. It is sized so that two rifles,
  firing as they dodge, need most of the window, and the rifle alone two
  windows. (Weapon levels are never lost, and the stage drops three power
  pickups before the hall.)
- The window is not quiet. A relay under fire surges, and arcs back at the
  mech every 3 seconds while it is being hit: a circle under it, struck 1.6
  seconds later. Standing still to shoot one costs hull; circling it does
  not. And the fins not holding a ward fight on without the rival, a few
  seconds into the window: one in the first, three in the last.
- A relay keeps the damage it has taken, so a window that falls short is not
  wasted.
- The window ends when its time runs out or when a relay goes, whichever is
  first: one relay to a window, whatever the loadout. A relay goes up with a
  blast that throws the mech back and does it no harm, and the surge is what
  wakes the rival.
- The rival cannot be hurt while it is down. There is nothing left to take.

**Up again.** It stands for a second, as it did on the deck while its vanes
opened. Its guard is whole, the barriers are back over the relays that are
left, and the fin from the relay that fell joins it. The lock returns to it.

**Three rounds,** one to a relay. Each begins where stage 2's fight left off
and adds to it:

| Relays standing | Fins with it | What it does |
|---|---|---|
| 3 | 1 | The lance volley and the blade rush, as in the deck's first phase, and fin fire from one fin. |
| 2 | 2 | Everything quicker, the rush twice and the laser swarm, as in the deck's second phase. Fin fire from two. One broken relay arcing. |
| 1 | 3 | Nothing new of its own. Fin fire from three, and two relays arcing, in a hall with one relay left to hide behind. |

- **Fin fire:** the fins leave its side and take station round the mech,
  about 30 off and spread so that they do not all face one way. Each shows a
  thin line to the mech. The lines follow it, lock and blink as the rush's
  line does, and the fins fire along them one after another, a quarter of a
  second apart. One fin is a shot from the flank; three are a cage. A dash
  goes through, and cover stops a line as it stops a beam. The rival keeps
  moving while they fire but begins nothing of its own until they are back.
- **The parry** is as it was, and pays more here: a parried rival is open
  for two seconds, and its guard is short.
- **The arcs:** a broken relay's stump arcs to the plating. Every few
  seconds circles are marked within 45 of it, one of them on the mech if it
  is that near. They are the deck guns' circles with a new look and the same
  rule: the strike lands 1.6 seconds after its circle shows and costs one
  hull to what is inside, at any height, behind cover or dashing. They do
  not hurt the rival. The ground round a broken relay is no longer a place
  to stand.

**The last relay.** The rival is down when it goes, as it always is. The
reactor's light comes up white through the floor and the hall starts to break
up. Nothing in it is a target any more, and the fire has begun its count (see
The way out). The rival gets up. It looks across the hall at the mech, then
at the far door, which it opens with its lance and its blades, and goes
through. The mech is flown after it (`toDoor()` in `src/hall.js`): turned to
face the door, across the hall high over the cover, to wait to one side while
the door is cut, and through. Nothing held does anything until then; the box
says to get out, and how far the door is. Through that door the level takes
hold again.

- **What it pays:** the rival's score and salvage are earned at the last
  relay, as a boss's are when it falls. Each relay pays as well, and so does
  each time the rival is put down.
- **A relay leaves a repair** when it breaks, so some of what the fight cost
  is paid back before the way out.
- **Threat** gives its guard and the relays more hit points, shortens its
  rests and lengthens its volleys, as on the deck. Its wind-ups do not
  shorten, and nor does the window. It is three relays at every threat.
- **The HUD:** the boss's bar is the rival's guard. Beside it are three
  marks for the relays, each with its hit points, and the window is a bar
  that runs down. The first time the rival goes down a note says what to do;
  the button it names comes from `controlText()`.
- **The camera** follows the lock: the rival while it is up, a relay in the
  window. The limit on its turning that the deck needed applies here too.
  While the lock is on a relay the rival is down, so nothing that can hurt
  the mech is out of view but the arcs, and the HUD warns of those.
- **On a touch screen** the lock moves by itself, and the blade swings by
  itself at a relay in reach as at anything. The Lock button that stage 3's
  fight has is here too, for choosing another relay in the window.
- **The autopilot** fights the rival as on the deck, with the rifle alone
  and no parry. When the lock goes to a relay it boosts to it and holds the
  rifle on it.

### The way out

The first time the path picks up again after a boss, which the plan has
meant to have from the start (see Boss fights). It is this stage's set piece,
as the blast door, the barrage and the blackout are the others': the one
about being chased.

| From the far door | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | The spine | tunnel, 11 x 8 | The fire behind, lamps failing ahead | The passage down the middle of the ship, breaking up. Frames coming down, bulkheads closing, wreckage. The rival ahead. |
| 1000 | Launch bay | canyon, 18 x 11 | Burning craft | Wider. Parked craft on fire, gantries falling, and the bay's outer door closing: the last race. |
| 1600 | Out | open, 30 x 15 | Sunrise | 300 of open space. Nothing to do but fly. |

- **The level takes hold again** at the far door: the mech's own speed
  becomes the throttle, at 1.0x at least. The side-on camera is allowed
  again, and a wall of fire coming up a passage is a good thing to see from
  the side.
- **The fire** comes up the spine behind the mech at a steady 1.25x of the
  level's base speed. It starts when the last relay goes and reaches the far
  door 8 seconds later, so time spent in the hall is lead thrown away. A
  mech that follows the rival straight out has about 4 seconds in hand,
  which is 300 along the path. A mech still in the hall when the fire gets
  there loses a hull every two seconds until it is through the door.
- **Caught,** the mech loses one hull and is thrown forward: the throttle is
  put to full, where a crash knocks it down. So the fire is never a wall to
  die against. It is a hand in the back. Each time it catches up it costs a
  hull, the shield's charge first, and the mech is flat out again whether it
  wants to be or not.
- **Braking is paid for in lead.** The spine is tight gaps met fast: falling
  frames (the felled tree's dropping roof), closing bulkheads (the blast
  door), wreckage. Brake for a gap and the fire gains; crash, and the
  throttle is knocked down with the fire a moment behind. A clean run that
  averages about 1.1x gets out untouched.
- **Nothing of the ship's is aimed at the mech** on the way out. Its crew
  have other things to do. Only the rival is, once.
- **The rival flies it too,** ahead of the mech and in view, a little to one
  side. Where it is and what it does are set by distance, so they are the
  same every run. Except while it is turned on the mech, the reticle, the
  lock and the mech's shots take no notice of it. It does four things, and
  their order is the story: it gets itself out, it tries once more, the ship
  stops it, and the two leave together.
  - At the first bulkhead, which has jammed half shut, it cuts a slot with
    its blades and goes through. The slot is the gap the mech has to fly,
    and its slanting shape is the rival's. It was not cut for the mech.
  - **It turns on the mech** (settled that it does; the rest proposed), in
    the stretch between the two bulkheads. It rolls over to fly backwards,
    facing the mech, and does what it did on the deck: three shots from its
    lance, the second led, and then a rush. The rush's line runs down the
    passage from it to the mech, follows for 0.6 of a second, locks and
    blinks for 0.4, and it comes. What it passes within reach of loses two
    hull, as on the deck. A dash across the passage gets off the line. A
    swing begun as it sets off parries it, and here the parry is the best
    answer by more than it was: neither is hurt, the rival is thrown on up
    the passage ahead, and the mech has lost no speed and no lead. It is the
    one thing on the path that comes to the blade on purpose. A rush that
    misses carries it past the mech and into the edge of the fire; it comes
    up past the mech again flat out, as an interceptor does. Either way it
    does not try twice: the shut door is ahead of both of them. While it is
    turned it is a target, and hits on it pay score and do nothing else: it
    has no guard left to lose. Threat does not shorten the rush's wind-up,
    as nowhere else. The autopilot dashes off the line, as on the deck, and
    never parries.
  - At the second bulkhead, shut right across, it fires its lance, and so
    can the mech: the door is the breach's plate again, with two guns on it.
    If the mech does nothing the lance breaks it alone, late, and the mech
    goes through the pieces as a crash.
  - In the launch bay it goes for the closing door flat out and is under it
    just ahead of the mech.
- **Out.** The bay's mouth is the end of the ship, and the fire stops at it.
  Beyond is open space and the sun coming over the planet's edge, the first
  daylight since stage 2's beach. The flagship goes up behind: in the chase
  camera that is light thrown forward over everything and a shock that
  shakes the view and does no harm; the side-on camera sees the whole of it.
  The rival comes out beside the mech, holds there a moment, and breaks
  away. The stage is called clear when it has gone, as on the deck.
- **Seeing the fire.** It is behind the mech, where the chase camera does
  not look. A thin bar in the HUD shows how far back it is, the edge warning
  for things behind shows it too, the passage ahead turns orange as it
  nears, and its roar rises.
- **Music:** the arena's tune does not stop for the way out. It goes to its
  busiest, with the path's ride cymbal as in a boost, and cuts to the drone
  as the mech comes out into the light.
- **A mech lost on the way out is given a choice** (settled): the whole
  stage again, or only the way out. The fight is long, and it is not to be
  thrown away at the last door. How it works is proposed:
  - The result card has both. The way out again is first, and is what the
    restart control takes; the whole stage is the second. The names of the
    controls come from `controlText()`. The hangar and the stage menu are on
    the card as always, and taking either gives the run up.
  - The way out again begins at the far door, with the fire as far behind as
    it is for a mech that followed the rival straight out. So it is the same
    every time, whatever time was lost in the hall before.
  - The mech is as it was when it first went through that door: its hull,
    its shield, its weapon level, its score and its salvage. If it had less
    than half its hull then, it is given half. The loadout cannot be changed
    in between, since the hangar ends the run.
  - It can be tried as often as wanted, and the choice is there each time.
  - Half the salvage is banked when the mech is lost, as for any lost run,
    and only the first time. Clearing the stage on a later try banks the
    rest and the bonus. So a try costs nothing and pays nothing twice.
  - A clear won this way is a clear: it opens the next stage and can set the
    best score. The rank counts each mech lost (it cannot be the top one).
  - The run is kept by the page, not in the save. Leaving or reloading the
    page gives it up, with its half already banked.
  - It is for the way out only. A mech lost in the hall or on the way in
    starts the stage again, as in every other stage.

### What it needs built

Stage 3 comes first, and has already brought what this fight stands on: a
boss made of parts (built), which is several targets in one fight, a lock
that moves between them and their hit points in the HUD. The rival and the
three relays are parts in that sense (`boss.parts`, with `sim.target` the one
locked). The marked circle is the deck's. On top of that:

- **An arena in the middle of a path.** The stage's definition says where
  the arena stands, in place of it always being at the end. The path is
  straight from the first gate through the hall to the far door, as it is
  beyond a gate now, and free to bend again after. Leaving by the far door
  is entering in reverse: the mech's speed becomes the level's. The stage is
  clear at the end of the path, not when the fight ends. The check flies the
  way in, the fight and the way out.
- **A fight with an aim:** an arena fight that ends on something other than
  the boss's hit points. The hall's fight is a boss file of its own. It runs
  the rival's frame, movement and attacks, which are shared with the deck's
  duel (`src/rival.js`), and owns the guard, the down, the ward, the window
  and the relays.
- **Relays:** targets that are also cover, and cover taken away during a
  fight.
- **The fins:** the rival's vanes flown off its back. A vane is already a
  part of its own, hung at a root, so nothing new is modelled. The ward, and
  fin fire, which needs several warning lines at once (`sim.beam` is one).
- **The arcs:** the deck guns' circles, placed by another rule.
- **The fire:** a front that follows the mech along the path, the throw
  forward, its bar in the HUD, its light and its sound.
- **A companion on the path:** the rival placed by distance, and its four
  acts. Its turn on the mech needs the volley, the rush, its line and the
  parry working in path coordinates, where they have only been in an arena.
- **A run picked up at the far door:** the simulation begun there, handed
  what the mech had (as it is handed a loadout), and not counted as
  practice, which a run begun part-way is now. The page keeps what the mech
  had at the door, puts the choice on the card, and banks the rest of the
  salvage on a later clear. Nothing new is kept in the save.
- **The plate:** a target with hit points that stands across the tube, and
  the crash through it. Used twice.
- **The broadside:** a `broadside` tool for layouts, beams and curtains each
  on a clock that starts when the mech passes a mark, as a closing door's
  does, so that a run is the same every time. What is in one when it fires
  loses 2 hull, dashing or not, as under the barrage's shells. The autopilot
  is taught to fly it.
- **Interceptors and the edge warning:** enemies from behind. The first
  thing to leave out if the stage is too much.
- **Space,** in code, in a file of its own in `src/art/`: the ships of both
  fleets, their beams and flak, fighters as scenery (wingmen with the mech
  as it sets out, breaking away one by one, and pairs round the way, one on
  the other's tail), the cruiser blown apart ahead of the mech (its own
  file, `src/art/wreck.js`), the flagship's flank and its inside, the
  planet's dark side and the sunrise, and the edge where the mech nears it.
  In the crossfire the two lines of battle are ship after ship, each built in
  pieces that follow the path, so that nothing of them crosses the way where
  it bends. The two lines stand well off, some 440 apart hull to hull, as
  capital ships trading fire at long range would, with the way open between
  them; ours stands out past the flagship's bow as it comes in at the end, and
  the last battery fires before it. A battery is a gun on one of them, or a
  column of guns for a curtain, firing across at the ship opposite, ours and
  theirs by turns.
- **Sound:** the broadside, the plate going, the rival going down and
  getting up, a relay, the fire.
- **The check's new rules:** a relay under a ward loses nothing; the rival
  loses nothing while it is down; a relay keeps its damage; one relay to a
  window; the fight ends only with the third relay; the stage is not clear
  until the end of the way out; a mech that is caught is thrown forward and
  loses one hull; doing nothing does not clear it; the rival's rush on the
  way out costs a mech on its line two hull and a mech off it nothing; a run
  picked up at the far door is the same every time, can be cleared, and
  with the lost run before it never pays more than one clear.

The fight is built first, before the paths, as the duel and the walker are.
In this order: the hall, reached with a development key as practice that pays
nothing, with relays that can be broken and no ward; the guard, the down, the
ward and the window; the fins and the arcs. Then the arena in the middle of a
path, tried on the hall with a short straight way out: the fire and the throw
forward, the choice on the card, then the rival flying it and turning on the
mech. Then the way in: the plate, the broadside,
the interceptors, and space last.

Open: whether a relay should be hurt at all through its ward; whether the
fins can be shot down; where on the way out the rival turns on the mech, and
whether once is enough; whether enough hits on it while it is turned should
make it break off before the rush; whether a parry there should pay; whether
anything of the ship's should shoot on the way out; whether a mech picked up
at the far door should be given back hull, and how much; what a lost mech
should cost the rank; whether a mech lost in the hall should get the same
choice, from the first gate; whether a second relay should be allowed in one window for a loadout
that can do it; whether three rounds is one too many; whether a relay should
leave a repair; whether the flagship's hull should be the floor of the flank,
not a wall;
whether the interceptors earn their place; whether the fleet on the mech's
side is anything more than scenery; all the numbers; the names. (What the
dawn means for stage 5 is taken up there: it is the first stage in full
daylight.)

## Stage 5: Sorrel Flats (built, to be tuned by hand)

The desert, by day, on the morning stage 4 ends in. What the enemy has left
on the ground is pulling out across the flats by rail (proposed), on an
armoured train some twelve thousand long. The mech comes up on it from behind,
over the sand and through a canyon, reaches its last car, and works forward
along it car by car. Half-way up is a battle car, and there the mech turns to
face its broadside and fights it flying alongside. Past it the train runs into
a sandstorm, and in the storm, at the front, is the engine: a main gun under
an armoured hood, and wings of drones that are its eyes. With the gun gone
the engine goes up and the train is finished, and the mech climbs out
through the top of the storm and flies off. The names are working names.

Settled, from the owner's outline:

- A desert level. The mech catches up to a train and works its way to the
  front of it.
- The mid-boss is a battle car in the middle of the train. For it the view
  changes: the mech moves sideways, parallel to the train.
- The arena fight at the end is against the engine.
- The engine launches drones, which have to be destroyed, and has a main gun
  turret to destroy.
- With the train destroyed, the mech flies off.

And from playing it (2026-12-15):

- The train is twice the size it was first built: every car twice as long,
  wide and tall, the engine with it. Every car is kept, so the stage is
  longer.
- The battle car is fought in the normal view, not the side-on one: the mech
  and the camera behind it turn to face the car's broadside, so that the
  train runs across the screen from left to right. The mech moves towards it
  and away, and along it. With it beaten, the stage goes on as before.
- The battle car is one armoured box car with weapons that come out of it:
  some are for going in close and cutting with the blade, others shoot at
  the mech. The mech does not go onto its roof, but there are things up
  there to destroy.
- The sandstorm stretches across the whole horizon as the mech comes up on
  it.

And from playing it again (2026-12-16):

- The enemy's flyers and gunships fly over the train, not into it: their
  heights were laid for the train before it was twice the size.
- The desert is sand dunes, not cracked hard ground, and the sand glows
  in the sun.
- The battle car is easier than it was, and the engine harder: the mid-boss
  is the lesser fight, and the boss the hardest of the stage.
- The dunes are taller near the train, and come in closer to it.
- The train is one train from the tail to the engine. It does not end before
  the gate with the engine coming in after it: the cars run on unbroken
  through the gate into the engine's fight, and the engine is there ahead
  before the mech reaches the gate.
- The engine was still easy and dull: it needed another move. It has one,
  the rake (below).

Everything else here is proposed.

About 14000 long: a little under four minutes at 1.0x. The battle car's
fight is on top of that. It is held at one place, and takes under a minute.

**The first stage in full daylight.** Light is set by distance, as on the
coast: morning and long shadows on the flats, sun on one wall of the canyon,
noon glare along the train, then the storm, brown and dark, with the sun a
dull disc in it. Every stage before this one is dark or going dark, and shots
and lamps have had the dark to show against. Here the ground is sand, a deep
orange-gold that glows where the sun is full on it, not pale, and the sky
overhead high and blue, not white, so that the enemy's amber still reads.
`world.foe`, which stage 2's sunset needed, is there if it does not.

**The sand.** From playing it, the desert is a sea of dunes, not a dry lake
bed: dunes either side of a strip kept flat along the line, wide enough for
anything that flies or stands there: 80 across on the left, past the poles
and the bridge's banks, and 118 on the right, past the battle car's room and
the camera behind the mech in it. They have risen to their full height 90
past that, so the tallest of them stand over the train, and they grow again
out to the horizon. They are two families of ridges across the wind, each rising gently
and falling steeply over a sharp crest, on long swells, with the wind's
ripples on them and low swells on the strip, and they go by as the ground
does. The sun stands no higher than the afternoon's, so that the dunes show
their shape; where it is full on the sand the sand glows (`sheen` in
`lightAlong()`), and the haze is warmer and brighter towards the sun, in the
sky as on the sand (`sunhaze`). All of it is worked out on the GPU
(`DUNES_GL` in `src/art/desert.js`), in rows kept on the same spots of the
ground as it goes by, so that nothing swims.

**The train is the level.** This is the stage's own idea, and most of what
it needs built.

- **On the approach** the level is the ground, as in every stage. The train
  is ahead, and is drawn where the mech's distance says: a line of dust on
  the horizon at 0, its last car beside the mech at 2400, whatever the
  throttle did on the way. A fast run and a slow one catch it at the same
  place.
- **From the tail on, distance is measured along the train.** What is "fixed
  to the world" is fixed to the train: its cars are the terrain, the guns on
  them are turrets, and they arrive faster at speed, as fixed things always
  do. The throttle is how fast the mech gains on the train, from 0.6x to
  1.6x. The level never stops: a mech on the brakes is still gaining.
- **The desert goes by underneath** at the train's own speed on top of the
  level's. The train does 1.0x of the level's base speed (a first guess), so
  the ground passes at 1.6x to 2.6x of it: the fastest the game has looked.
  That is drawing only. The simulation does not know the train is moving,
  but for the things by the track (below).
- **The ground picks that speed up** over the 400 before the tail, on a
  stretch with nothing standing on it.
- **The train runs down the middle of the tube,** a ridge 18 wide, as stage
  3's rail line does in the avenue. Its cars are of several heights. A low
  one is flown over. A tall one leaves only a slot above it, so a side is
  picked. The sand either side is the tube's floor.
- **In the side-on camera** a mech on the far side of a tall car would be
  hidden, so a car that comes between the camera and the mech is drawn
  faint, as the walker's leg is.

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | The flats | open, 30 x 14 | Morning, long shadows | Sand, rippled by the wind, with dunes either side of the line. The track is a straight line across it and the train a plume of dust at the end of the line. Its outriders come back to meet the mech: flyer waves, and the first gunship. Rock stacks to go round. |
| 1000 | The cut | canyon, 15 x 11 | Red rock, sun on one wall | The track goes through a mesa by a canyon, and the mech follows it in. Arches to go under or over, spires to weave between, a trestle to go under, turrets on the ledges, mines strung across. A repair near the end. |
| 2000 | The run-in | open, 28 x 12 | Full day | Out onto the plain, and the train is there, close. Nothing stands here. The ground picks up the train's speed, and the flak car at the tail opens fire. |
| 2400 | The tail | open, 44 x 24 | Noon glare, heat haze | From here the level is the train. Its rearguard: the flak car, gun cars, gunships lifting off flat cars. Low cars, flown over. |
| 4724 | Freight | open, 44 x 20 | The same | Tall cars: tankers, box cars and stacked loads, with a slot over them. A side is picked and kept for a stretch, with turrets on the car sides and mines hung out on booms. Carrier cars let drones go. A power pickup, and a repair before the battle car. |
| 7998 | The battle car | held, facing it | The same | The mid-boss (below). The mech keeps pace with the car, the desert still going by, until it is beaten. |
| 8418 | Armour | open, 44 x 24 | The storm ahead, a brown wall across the sky | The forward half, and what the train is carrying out: machines lashed down under covers, gun cars two and three together, gunships. The things by the track. A repair. |
| 12568 | Into the storm | open, 32 x 20 | Brown dark, lamps | Through the storm's front. The tube closes to what can be seen. Cars and enemies arrive as lamps before they are shapes, as the carrier does. A turret on every car, the last escorts, the engine's lamps ahead, and in at the gate beside its tender. Short. |

- **The cars** are a few kinds, used again and again: a flat car (low, with
  a load or a gunship on it), a box car and a tanker (tall), a gun car (a
  turret or two on its roof), a flak car (four), a carrier car (racks of
  drones, which leave as flyer waves) and a crane car, whose jib reaches out
  over one side. The train is a list of them in the stage's definition, and
  what is solid and what is drawn both come from that list.
- **Things by the track** (the first thing to leave out if the stage is too
  much). The line has furniture of its own: signal gantries over the track,
  water towers beside it, and one girder bridge. They are fixed to the
  ground, so they come down the train at its speed on top of the level's,
  whatever the throttle. Each has a line on the sand that runs ahead of it,
  as a barrage has, and is gone over, under or round. A gantry sweeps the
  roofs: it is for a mech that hugs the train.
- **Nothing new to model for the path.** The guns on the cars are the
  turret, what the carrier cars let go is the drone, and mines are the mine.
  The plain cars, the track, the desert, the canyon and the storm are
  scenery, made in code, and so is the battle car. The engine is a model.

As built: the stage is in the menu, 13716 long, with the gate at 14116. The
train was first built half the size it is: from playing it, every car, the
engine and the storm's cars are twice that, a car 18 wide and the tallest
30 high, and the stage is longer for it, with every car kept. It is 142
cars, laid end to end from the tail at 2400 by `layTrain()` in
`src/stage.js`, in five groups (the tail, freight, the battle car, armour,
and the storm's), 6 apart; the last five are the arena's own train, the two
outside its wall and the box car, the flat car and the tender inside it, so
the train runs on through the gate (between the tanker and the box car) to
the engine's back unbroken, solid and drawn on the path as in the arena (see
the arena's as-built note on the gate). The sections are where
the cars put them, as the table has them: freight from 4724, the battle car
from 7998 with the car at 8108, armour from 8418, the storm from 12568. A
low car is 8 to 22 high, with room over it; a tall one is 26 to 30, and
freight's tube is 20 high, not 24, so that over a tall car the slot is
between 4 and 11 across the mech, never more: most of the tall cars are
there, and armour carries loads under covers instead. Each car is solid boxes, cut into steps where
the floor is not quite level. A gun car has one turret, two or four on its
roof (the flak car is the four); a car marked with a side has one on its
flank, and a crane car a jib out over that side, solid; a carrier lets a
flyer wave go. That is 47 turrets in all, which is a lot: it may want
trimming. The pilot had to learn one thing for it: an obstacle that starts
too soon after the one it is getting round (the next car) is looked at as
well.

On the approach the train is drawn short of its place by
`LAG * (1 - s/2000)^2`, with `LAG` 700 (`stage.lag`), so it is going away
from the mech along the line until the run-in, beside it at 2400 whatever
the throttle did, and never where the approach has anything standing; the
ground picks up the train's speed over the run-in (`stage.ground`). From the
flats the tail is inside the cut and the mesa hides it, so what is seen at
the end of the line is its dust, hanging high over the canyon behind it.
The light goes from morning to noon by the train, dims from 1500 before the
storm, whose front is a wall of dust across the whole horizon as the train
runs at it (a curtain far wider than the arena, its face boiling), and is
the storm's own from just inside it, with its wind. A car between the camera and the mech is drawn
see-through, as the walker's leg is. All of it is `src/art/desert.js`, and
the cars `src/art/cars.js`, which the storm's arena uses too.

The heat haze is in the picture's last pass (`src/art/post.js`), as strong as
the desert's light says where the mech is (`haze` in `lightAlong()`): some
over the sand in the morning, more on the plain, all of it at noon along
the train, little as the light dims, and none in the storm. What is far off
and low by the horizon wavers, rising, and in a thin band just under the
horizon the sky over it shows on the sand, as a mirage. How far off each
pixel is comes from the picture's depth, so the mech, the train near it and
the shots stay still; for that, what is drawn over everything (the reticle,
the locks, danger rings) still writes its depth (`ON_TOP` in
`src/render.js`). Where the horizon is comes from the camera, so the haze
stays on it in the side-on view too.

The things by the track are `src/track.js`, laid with `bytrack(at, kind,
side)`: five in armour, a signal gantry, a water tower on the right, the
bridge, a gantry and a tower on the left. As the mech passes `at` one comes in
1000 ahead (`TRACK_AHEAD`), standing on the sand, and goes by at the train's
speed (`SAND_SPEED` of the base speed, whatever the ground is doing there),
so it is met 375 to 615 on, by the throttle; it is let go 40 behind. On its
way it goes over every car between, so it is made to clear them: the stage
works out how tall the tallest thing it passes over is, a car, a jib or a
turret (`fitTrack()`), and a gantry's beam is 1.2 over that and the bridge's
deck 2.6. That is how a gantry sweeps the roofs: the first is 12.7 up, just
over the jib and the loaded flat cars, and a mech flying a little over the
train is in its way. The second goes over the stack car and is higher. A
tower stands to one side, its tank past the train with room between, and its
spout reaches in over the sand beside the cars at about a tender's height,
nothing lower than 9.5: a mech beside the train goes over or under the spout,
and round the tank. The bridge's deck is 60 across, beyond the tube's walls,
on piers past the jibs: under it, beside the train or over it. Flying into
any of it is a crash, as into anything else. Each has a red line on the sand
300 ahead of it (`TRACK_LINE`), as wide as it is across the line, with a low
glow standing on it so that it is seen from low down, and a faint band from
the line back to it; once the line reaches the mech the HUD's box names it,
with how long until it is met and whether the mech is clear where it is
(`trackWarning()`). None comes while the level is held at the battle car, and
none goes into the storm's fight. The models are made in code
(`src/art/trackside.js`). The autopilot sees each where it will be when they
meet, and goes round it as it goes round anything, after the cars; it had to
learn for it to take a way round that it can get to without going through
something, or failing that to keep its height or its line, as under a jib.

### The battle car

This stage's set piece, as the blast door, the barrage, the blackout and the
way out are the others'. It is the one where the stage turns the mech. It is
also the first mid-boss on a path, which the plan has meant to have from the
start (see What throttle does to the design).

It was first built fought from over the train in the side-on camera, as
three parts standing on a long car (two gun towers and a beam mast). From
playing it, it is rebuilt as this:

- **The car** is one armoured box car, longer and taller than any other in
  the train: 200 long, 22 wide, its roof 34 over the sand. Charcoal and red,
  closed up: what it fights with comes out of it.
- **Coming up on it,** the mech stops gaining, as before. It turns to face
  the car's right side and is drawn out beside it, and the camera, still the
  normal one behind the mech, swings round with it. The train runs across
  the screen from left to right, the engine away to the right, and the
  desert streaks by under it. The camera control does nothing until the
  fight is over.
- **To the player nothing stops.** The train and the mech are going flat
  out across the desert together: the ground streaks by at the train's
  speed, the wheels turn, the dust goes past. All that has stopped is the
  mech's gaining on the train, so the battle car stays beside it for as
  long as the fight takes. "The level waits" is only how the game counts
  it: distance along the train is not added to until the car is beaten. It
  is the one place on a path where that happens.
- **The fight is beside the car,** on its right: along it from 20 short of
  its back end to 20 past its front, from 8 off its side out to 90, and
  from just over the sand to 24 over its roof. The mech is not let over the
  car, and the sand is not ground: it holds a little over it, as in the
  storm.
- **Controls are an arena's, turned to face the car.** Forward and back go
  towards it and away, left and right along it, and the throttle keys climb
  and dive. Dash with a direction is a dash. Dash with none held is a burst
  straight at what is locked, as in an arena.
- **Aim is by the lock,** as in an arena, not by the reticle. The lock
  starts on the nearest weapon, the lock control moves it along the car to
  the right and from the last back to the first, and it moves on by itself
  when a weapon is destroyed. The mech faces the car, turned towards what is
  locked. Shots go to it, the lasers' locks build on it, and the blade cuts
  what is in reach.
- **Its weapons come out of it.** Each is a part with hit points of its own,
  and the car is beaten when the last of them is gone:
  - **Three gun ports,** low along its side. A hatch drops and a twin gun
    runs out of it, and stays out. They fire volleys at the mech by turns,
    shots alternately led and not. They can be shot from anywhere.
  - **Two rams,** between the ports: plates in the side that come out only
    for a mech in front of one and within 30 of the car. The plate is
    marked, then the ram punches straight out to its reach, a heavy head on
    a piston, and hangs out for a moment before it draws back. Shut, it
    cannot be hurt. Out, it is cut by the blade, and shots do little to it
    from further off than the blade reaches. Get in close, make it punch,
    get out of its way, and cut.
  - **Two missile racks** on the roof, at its ends, which rise out of
    hatches and send salvos of missiles up and over, homing on the mech.
    From low down the roof hides them: climb to see them, and shoot them
    down.
- **The attacks come in turn:** a volley, then a salvo, with a rest between.
  The rams are outside the turns: they punch whenever the mech is in front
  of one. Each weapon gone makes the rests shorter; the wind-ups are not,
  and the last weapon standing fights alone and at its quickest.
- **Beaten,** its magazines go. The hatches are blown out and the roof torn
  open, and what is left rolls on in the train, burning. The mech turns back
  to the line, the view goes back to the camera that was in use, and the
  mech starts to gain again, with the throttle where it was left. It is
  destroyed, not driven off.
- **What it pays:** each weapon pays, and the car pays as a mid-boss when
  the last goes: more than a gunship, less than a boss. It leaves a repair.
- **Threat** gives the weapons more hit points, shortens the rests and
  lengthens the volleys, as everywhere.
- **The HUD** shows each weapon's hit points, as it does the walker's legs.
  A note names the lock's control, from `controlText()`.
- **On a touch screen** the stick moves the mech along the car and towards
  it, and the rocker climbs and dives. The Lock button that stage 3's fight
  has is there. Firing is automatic, at what is locked, and the blade swings
  by itself.
- **The autopilot** fights it with the rifle and the blade: it shoots the
  ports from range, climbs to shoot the racks, sidesteps the volleys and
  outruns the salvos, and goes in to the rams, makes them punch, and cuts.
- **A mech lost here** starts the stage again, as anywhere.
- **Made in code,** as the plain cars are: the hull, its hatches, and what
  comes out of them.

As built (tried with `?path=train`: a short straight path along the train,
the car at 520 on it, and on into the storm): the fight is `src/held.js` and
the car `src/battlecar.js`, drawn in code by `src/art/battlecar.js`. The
room is from 8 off its side to 90 out, wider than the tube there: the mech
is kept in the room, not the tube, until the car is beaten, and then drawn
back in (`sim.back`). Coming up on it from the far side of the train the
mech is drawn up over it first. The lock starts on the nearest weapon the
hull is not between the mech and, and not on a shut ram. The ports are 13
over the sand at 34, 100 and 166 along it, the rams 19 over it at 67 and
133, the racks at its ends on the roof, 3 to the left of its middle so the
roof hides them from below; the ports and racks come out over the last 1.4
seconds of its 2.6-second wind-up, and cannot be hurt until they are out. A
ram is marked for a second for a mech within 7 of its line and 30 of the
car, punches out to 30 in 0.18, hangs there 1.7 seconds, and is a second
shut before it can be marked again; its head throws the mech it meets back
past its reach. A volley's guns turn on the mech for 1.1 seconds. The
weapons have 50 to 70 hit points, and the test pilot takes about 44 s over
the car (72 s at full threat); a person's reactions (0.25 and 0.4 s) win
it too, at threat 8 over the stage's, losing one or two hull. It was first
built harder than the engine, which from playing it is the wrong way round:
it was eased to this from weapons of 70 to 100, volleys of six quicker shots,
salvos of four, and shorter rests and warnings. The camera stands 17 behind the mech
and 5 over it, looking 40 past it at the car, and leans along the car
towards what is locked; it swings round to there, and back, on an arc about
the mech. A shut ram locked says so in the HUD's box, since shots from
anywhere do nothing to it. The desert under it is `src/art/desert.js`: sand
to mesas on the horizon, the track and the poles along it going by at the
train's speed. On stage 5 the car stands in its train at 8108, and on the
approach it is drawn short of its place with the rest. A run begun past it
(a practice from further on) does not come back to it.

### The arena: the engine, in the storm

A stretch of track inside the storm, and the first arena that is going
somewhere. A drum, 150 in radius and 70 high, that travels with the engine.

- **The wall is the storm:** sand going round, too thick to see or fly in.
  It is how far the engine's lamps can be followed. A mech that flies into
  it is turned back, as by any wall. The roof is the storm's lid, with the
  sun a dull disc in it.
- **The storm is dark,** brown going to violet, and the fight is lit by the
  engine's lamps and by what is fired. Shots read against it as they do at
  night.
- **The train comes in with the mech.** The engine stands at the middle,
  heading away from the gate. Its tender and the last four cars lie along
  the floor behind it, back to the gate and out through the wall. They are
  the arena's cover: long, low boxes with tops to land on.
- **The engine does not move in the arena.** The arena moves with it. The
  sand in the air and the ground below go by at the train's speed, front to
  back, all through the fight.
- **The sand is not ground.** It is going by too fast to land on. The mech
  will not come down onto it: it holds a little above, throwing up a plume.
  The ground of this fight is the train, the cars' roofs and the engine's
  own back. Fall off, and the mech is flying.

As built, the gate (from playing it, 2026-12-16): there is no seam. The
path's train is the arena's from the tanker on, so the box car past the gate,
the flat car and the tender are on the path as well, solid and drawn there by
`src/art/desert.js`, and the engine is drawn standing (`standing()` in
`src/loco.js`) from 1000 before the gate, so it is ahead in the dust as the
mech comes up the train. The mech goes in where it is: only one in line with
the cars and lower than their roofs is put out to the side, clear of them,
and one just over a roof is set on it (`spawn()` in `src/loco.js`). The
desert's light in the storm is the arena's: its key, rim and fill, and the
sky violet over brown, as the lid is over the wall. The lid and the wall come
out of the dust over 1.5 seconds once inside (`IN_TIME` in
`src/art/storm.js`), so nothing changes at the gate itself.

The boss (settled): **the engine.** Not a rival frame; a machine of its own
kind, in the enemy's charcoal and red, and the largest thing the mech has
fought: about 80 long, 14 wide and 16 high. Its hull is solid and turns
everything aside, as the walker's does, and its back is ground. What can be
hurt is the main gun, in a turret on its back, and the gun is the fight.

**The main gun** turns all the way round. A thin line from its muzzle follows
the mech for 0.8 of a second, locks and blinks for 0.5, and a shell goes
down the line. Where the shell ends, at the line's end or on cover, it
bursts into a ring of shots. Shells are alternately led and not, as the
other bosses' shots are. A car stops the line, and so does the engine's own
bulk. The gun cannot be brought down onto its own back or flanks: within
about 20 of the turret, or low beside the hull, a mech is inside its reach.

As built: the line runs on 6 past where it aims (`LOCO_PAST`), so a shell that
misses a mech still bursts beyond it, and the gun dips no more than
`LOCO_GUN_DOWN` below level. With the gun 21 over the sand, the cars low and
in line behind the engine, it is the engine's own bulk that hides a mech low
beside or behind it from the gun; the box car is 13 high so that it stands
out of that shadow, and the cars are cover chiefly from the drones' shots.
From playing it, the engine was made harder than it was first built, so that
it is the hardest fight of the stage and the battle car the lesser: the gun
rests 0.9 to 1.5 seconds between shells (from 1.3 to 2.1), its shells go at
175 (from 150) and burst into rings of 16 at 30 (from 12 at 26), the wing
fires once every 0.4 of a second at the most (from 0.5) and its shots are
quicker, and the vents can come every 4.5 seconds (from 6). The test pilot
still takes about 73 s over it; a person's reactions win it losing two to
four hull, where they lost none to three.

**The hood.** The gun fights from under an armoured hood. While the hood is
shut the gun cannot be hurt by anything.

**The drones are its eyes.** In the storm the engine cannot see the mech. It
launches a wing of drones from racks along its flanks, and aims by what
they see.

- **A wing** is four drones, then six, then eight, and eight from then on.
  It takes two seconds to leave the racks, with a klaxon. They are the
  drone the path has always had, flying free.
- **Each drone is a part,** so the lock can be on it. The lock goes to the
  nearest when the wing launches and moves on by itself as each is shot
  down. The lock control moves it, to another drone or to the gun.
- **They keep 30 to 50 from the mech** and go round it, and fire aimed
  shots one at a time: no more than one from the whole wing in each 0.4
  of a second, so a wing is a crowd that can be read.
- **This is the fight the lasers are for.** Locks gather on every drone
  near the line from the mech to the locked one (a cone of 25 degrees, a
  first guess), so lining a wing up and sweeping it pays here as it does on
  the path. The rifle takes them one at a time, which is slower, and is all
  the autopilot uses.
- **While any drone is up** the gun sees through it: the hood is shut, and
  the shells are aimed as above.
- **With the last one down, the gun is blind.** The hood opens and the
  gun's own sight comes up out of it, and the gun can be hurt: by the
  rifle, by the charge best of all, and by the blade for a mech that is
  standing on the engine's back, inside its reach. The lock goes to the
  gun.
- **Blind, it still fires,** at where the mech was a second ago. The line
  is shown and locks as before. A mech that keeps moving is not hit, and a
  mech that stands to pour fire in is.
- **The window** lasts until the next wing is ready: 9 seconds. Then the
  klaxon, the hood shuts, and the wing goes up. The gun keeps the damage it
  has taken.
- The gun is sized so that the rifle alone needs four windows, and a mech
  that brings its charge and its blade needs two or three.

**The vents** are the engine's answer to a mech that hides where the gun
cannot reach. A strip along one flank, or the length of its back, is marked,
and then scalded. It costs one hull to what is in it. Get off the engine, or
across to the other side of it.

**The rake** (from playing it, 2026-12-16, when the engine was still easy and
dull) is its answer to a mech that circles it: the gun's line, and shells
that are dodged by moving across them, make going round the engine a safe
way to fight it. Every third turn of the gun is a rake, not a shell. The
turret swings round to start a way off from the mech, behind it the way it
will turn, and a red sheet comes out of it all the way round, at the slope
that meets the mech's height: it follows the mech up and down for 0.9 of a
second, then stands, blinking, for 0.5. Then a stream of fire comes out along
the sheet and goes all the way round once, in about 2.9 seconds. Going round
does not get away from it: it goes round faster. Climbing or diving off the
sheet does, and so does a car, or the engine's own bulk, between it and the
mech. It costs one hull, once a rake. It turns one way and then the other,
rake by rake, and blind it is aimed where the mech was a second ago, as the
shells are.

As built: `startRake()` and `stepRake()` in `src/loco.js`, and the numbers
are `LOCO_RAKE_*` in `src/config.js`: it starts 1.4 radians round from the
mech and swings at 2.2 a second, and what is within the stream's 2.4 (and
the mech's own size) of the sheet as it goes by is hit. The sheet is drawn
faint while it follows the mech and bright while it stands, with a ring on it
where it passes the mech, and once the stream comes only the part still to go
round is drawn (`src/art/loco.js`). The HUD's box says how long until it
reaches the mech, and whether the mech is clear of the sheet where it is. The
autopilot climbs off it once it stands, or dives if it is near the lid.

**Second phase: it sheds its train.** At half the gun's hit points, once it
has finished what it was doing, the engine uncouples. The tender and the
cars drop back along the floor and out through the wall, and the arena has
no cover left: only the engine's own back is ground. This is cover taken
away during a fight, which stage 4's relays need first. From then on:

- A wing leaves from both flanks at once, half each side, so it comes at
  the mech from two ways.
- The gun fires twice to a turn, the second line 0.6 of a second behind the
  first, one of them led and one not.
- It rakes twice: when the first rake has gone round, the sheet follows the
  mech's height again and the second goes the other way round.
- Rests take 0.6 of their time, and the vents come more often. The wind-ups
  do not shorten, and nor does the window.
- The uncoupling leaves a repair on the engine's back.

**The end.** With the gun destroyed its magazine goes, and takes the engine
with it. It is destroyed, as the walker is and the rival is not.

- **What it pays:** the gun is the boss, and pays as one. Each drone pays
  as a drone does.
- **Threat** gives the gun more hit points, makes some of each wing
  armoured or elite, shortens the rests and makes the drones fire more
  often. The wind-ups and the window do not shorten. A wing is the same
  size at every threat.
- **The HUD:** the boss's bar is the gun, with a mark that says the hood is
  shut or open. Beside it is the wing, a pip for each drone still up, and
  in a window a bar that runs down. The first time the hood opens a note
  says so.
- **The camera** follows the lock, drone to drone and then to the gun. The
  limit on its turning that the deck needed applies. The gun's line is
  drawn through the world to the mech, so it is seen whichever way the
  camera looks, and the edge-of-screen arrow points at the gun whenever it
  is out of view.
- **On a touch screen** the lock moves by itself and the Lock button is
  there, as in stage 3's fight.
- **The autopilot** shoots the wing down one drone at a time, keeps a car
  between itself and the gun while the hood is shut, and in a window holds
  the rifle on the gun and keeps moving.

### Flying off

With the engine gone the train is dead. The sand going by under it slows and
stops: the ground has not been still since the tail. The wreck burns on the
line. The mech turns away from it, climbs through the storm's lid into clear
sky and sun, and goes. The stage is called clear when it has gone, as a
stage is when the rival has.

- It is not flown. The mech is the player's until the wreck has stopped,
  and then goes by itself, for the two or three seconds it takes.
- It is not a way out, as stage 4's is: nothing chases the mech and nothing
  can be lost in it.
- **Music:** only the drone once the gun is gone, as after any boss, and
  the wind dropping away as the mech comes out on top of the storm.

### What it needs built

Stages 3 and 4 come first, and bring what this one stands on: a boss made
of parts, the lock and its control (built); the jump that clears a ring on
the ground, which the rake uses (stage 3); a marked strip (stage 3); cover
taken away during a fight (stage 4). On top of that:

- **The train as the level.** A list of cars in the stage's definition,
  from which the solid shapes, the places for turrets and the scenery all
  come. The look says how fast the ground goes by under the level, by
  distance, and the renderer slides the desert by that much. The approach's
  train, drawn ahead at a place set by distance.
- **Things by the track:** obstacles that move down the level at the
  train's speed, with a line that runs ahead of each, and the autopilot
  taught to fly them.
- **A fight on the path.** The level held at a place until a boss is
  beaten. The room: the mech drawn out beside the boss and kept inside a
  box there, turned to face it, and moved as in an arena, not by the
  throttle; then drawn back into the tube. Aim by the lock on the path,
  where it has only been by the reticle. The camera turning with the mech,
  and the side-on camera waiting. The battle car is a boss file of its own
  (`src/battlecar.js`), made of parts, and the stage's definition says where
  on the path it stands. (Built. It was first built as a sheet over the
  car's centre line in the side-on camera.)
- **The battle car (built, on a trial path):** made in code, its ports, rams
  and racks coming out of it, the volley, the salvo, the rams' punches and
  the cut, and the wreck. (First built as three parts on a long car, from a
  model: two gun towers and a beam mast, with a rake down the roof.)
- **The engine (built):** a boss file of its own (`src/loco.js`), listed in
  `BOSSES`. Its hull is `src/body.js`'s. Parts that join a fight after it
  has begun, which the wings are: `boss.parts` has only been a fixed list.
  Enemies that fly free in an arena. The hood and the window, the blind
  gun, the lasers' cone, the vents, the uncoupling.
- **An arena that travels (built):** a floor that is not ground, and a place of its
  own in `src/art/` that draws the storm and the sand going by. Kept in
  `ARENAS` and tried with `?arena=storm` until the stage can be flown.
- **The mech leaving** at the end of a stage, by itself (built: the boss's
  `flown` in `src/arena.js`).
- **Models:** the engine (built: `tools/loco_model.mjs`), written by a
  script as the walker's is, at a fraction of its size, with its hull shape
  in `src/config.js` beside the walker's. The plain cars and the battle car
  are made in code.
- **The desert,** in code, in a file of its own in `src/art/`: the dunes,
  the canyon, the plain, the track, the train's cars, the dust it
  raises, the heat haze, and the storm from outside and from in it.
- **Sound:** the wheels on the rail joints (proposed: in time with the
  path's tune, since the tempo never changes), the main gun, the klaxon,
  the hood, the vents, the couplings going, the storm's wind (all built but
  the wheels).
- **The check's new rules:** along the train the stage can be cleared and
  doing nothing does not clear it; the level does not go on past the battle
  car until its last weapon is gone; in that fight the mech stays in the
  room and the throttle changes nothing; a ram's punch costs a mech in front
  of it and not one that got out of its way; the racks are hidden from below
  by the roof; a dash shakes off a salvo; the fight ends only with the last
  weapon; the
  gun under its hood loses nothing; the hood is shut while any drone is up
  and open when the last is down; the gun keeps its damage; the blind gun's
  shells do not hit a mech that keeps moving; every third turn is a rake,
  each the other way round from the last, and two in the second phase; a
  rake hits a mech that goes round at its height once, and not one that
  climbs or dives off its sheet or has a car between, and the HUD's box
  says which; the train runs unbroken through the gate to the engine, and
  the mech goes in as it was unless that is inside a car; the mech does not
  land on the sand; the engine's fight ends only with the gun, and can be
  won with the rifle alone; the stage is not clear until the mech has gone.
  (All built, with the train's own: see the train's as-built note.)

The engine is built first, before the path, as the duel and the walker are.
In this order: the arena in the storm with a floor that is not ground, the
train in it as cover, and a gun that can be shot and destroyed; the wings,
the hood and the window; the vents, the second phase, the end and the
flying off. Then the fight on the path, tried on the battle car at the end
of a short straight path: the sheet and the camera first, then its three
attacks; then, from playing it, the room beside the car and the car rebuilt
with its weapons coming out of it. Then the train as the level, the approach, and the desert. The
things by the track come last, if at all. The stage goes into `STAGES` only
when it can be flown. (All built, and the stage is in `STAGES`.)

Open: whether the level should wait at the battle car at all, or the fight
should be had while still gaining slowly along a longer car; whether a mech lost to
the engine should start again from the battle car, since the stage has two
fights in it; whether the gun should be hurt a little through its hood, so
that a window is not the only time it loses anything; whether the drones
should do more than shoot; whether the sand should cost a hull, not just
refuse the mech; whether the engine should move along the track during the
fight; whether shedding the train is right for the second phase, or the
cars should stay as ground; whether the things by the track earn their
place, and whether one should come through either fight; whether the mech's
flying off should be flown by the player; how fast the train goes, which
has to be seen; whether shots read in daylight; where the train is going
and what it carries, which is stage 6's question (an answer is proposed
there); all the numbers; the names.

## Stage 6: Starfall (built, to be tuned by hand)

The last stage, on the evening of the day stage 5 is fought in, and the
biggest: three stretches of path and three fights. The mech is dropped from a
ship in low orbit and falls on the station that keeps the planet's shield up,
burning in through the air with the enemy's pickets all round it. It lands by
the station's great dish, and the rival is there. The two fight under the
dish and the fight wrecks it: the dish comes down, and the shield over the
planet goes out with it. What the shield was keeping off is then seen in the
sky: an asteroid, coming down. The mech and the rival both go up to meet it,
with everything it carries coming down at them, and close to, half of it is a
ship. They fight side by side at its hangar door, and the rival is lost
getting the mech through it. Inside, in the room that drives the thing, is
the mind that steers it: a machine like a crab. Its claws go first, and then
it opens its face. The names are working names.

Settled, from the owner's outline:

- The last stage, and the most epic.
- It begins with a drop from a ship in low orbit: a race down at the planet,
  fighting on the way.
- The mech lands near a satellite dish, and there fights the rival, in an
  arena. The rival is the stage's mid-boss.
- The dish is damaged in the fight, and that brings the planet's shield
  down.
- Both then fly up, because an asteroid is coming down on the planet, with
  enemies coming down at them.
- Close to, the asteroid is part rock and part giant ship.
- The mech and the rival team up against the defences of a hangar door and
  break through it, and the rival is taken out.
- The mech goes in to the core engine room, and fights the final boss there
  in an arena.
- The boss is a kind of mechanical crab, and an artificial mind. It fires
  lasers from its claws and lets out small enemies. Its claws have to be
  destroyed first.
- Its second phase is about cover: the great laser from its face can be
  escaped only behind cover.

That changes one thing settled earlier. The rival was to be stage 6's boss;
it is now its mid-boss, and the game's last boss is the crab (see The six
stages). Everything else here is proposed.

About 8300 of path: 3400 down to the station, 4300 up to the hangar door,
and 600 inside. That is a little under two and a half minutes at 1.0x, less
than stage 4's. The three fights are on top of it, and with them the stage
is nine or ten minutes: about twice any other.

**It uses everything.** A last stage is the place to meet again what the
others taught, not to learn a new game. So nearly every piece here was built
for an earlier stage and comes back in a new place: the interceptors, the
navigation plane, the plate, the ward, the fins and the companion from stage
4; the level held for a fight, obstacles with a speed of their own and
enemies flying free in an arena from stage 5; a boss made of parts, wreckage
that comes down on a marked circle, and the walker's pulse with its lit
floor and dark shadows from stage 3; the duel and its parry from stage 2.
Two things are the stage's own: a path that stands on end, and the rival
fighting on the mech's side. Its last rule, a light that only cover stops,
is the pulse's. The pulse only puts the power out. This one kills.

**The day ends as the stage does.** Light is set by distance, as on the
coast. The drop begins in full sun, high over the planet's evening edge, and
falls into the sunset. The station is fought over at dusk. The climb is by
night, lit by the asteroid's own burning. The game's days are then whole:
the afternoon and night of stages 2 and 3, the dawn of stage 4, the noon of
stage 5, and this evening.

**What is going on** (proposed, and the game need say little of it; Story
and cutscenes builds the whole game's story on these four, and has the words
for each):

- The shield is the colony's, and is made to stop what is big and fast: a
  stone, not a mech. The dish feeds it. A column of light stands from the
  dish to the sky, and the shield is a lattice of pale cells across the
  whole of it.
- The rival has been sent to bring the dish down, and has not been told
  why. The mech is dropped to stop it.
- Stage 5's train was the enemy getting off the ground, because of what was
  coming. That is where it was going.
- The asteroid is steered. The crab is what steers it. The rival changes
  sides when it sees what its orders were for: the stone is coming down on
  it too.

### The drop

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | Release | open, 30 x 16 | Full sun, black sky, the planet's evening edge below | Out of the drop ship's bay, nose down, down a launch chute through its belly (built). The ship falls away behind. The enemy's pickets come up to meet the mech: flyer waves from ahead, interceptors from behind, the first gunship. |
| 800 | The burn | open, 22 x 12 | The mech's own fire, orange; the sky going from black to blue | Into the air. The burn (below). Wreckage falling with the mech. Flyers that are burning too, each a streak. (Built.) |
| 1800 | The shield | open, 26 x 14 | The lattice, pale, with the sunset under it | The shield's skin comes up and the mech goes through it: light, and a jolt, and no harm. Under it the station's guns have the range: flak, laid as the barrage is. Gunships. A power pickup. |
| 2300 | Cloud | canyon, 16 x 11 | Red and gold towers of cloud, lightning inside them | Down through a storm front lit from the side. Its towers are the walls. Arches of cloud to go over or under, mines strung between them, gun platforms holding station. A repair near the end. |
| 2900 | Pull-out | open, 26 x 12 | Dusk, the last light on the peaks | Out of the cloud's floor over high country, and the path levels. Ridges to clear, turrets on the peaks, the last escorts. The column of light from the dish is ahead, and the mech goes in low over the plateau to the gate. |

- **The path stands on end.** From the release to the cloud it points down
  at 60 degrees, and it levels over the pull-out. Not straight down: at 60
  degrees the chase camera keeps a strip of sky and the planet's edge along
  the top of the picture, so up is still up, and the planet's face fills
  the rest and grows. The controls do not change: left, right, up and down
  are across the path, as always.
- **The throttle is the fall.** Forward is a dive and back is the air
  brakes. Nothing else is different: 0.6x to 1.6x, the setting stays where
  it is left, and the level never stops. It is the one stage where the
  level going by is the mech falling.
- **The burn** is the drop's set piece, and like the others it is about the
  throttle. In it speed is heat. A gauge fills while the mech is above
  1.0x: in about six seconds flat out, in three in a boost. It holds at
  1.0x and empties below it. Full, it costs one hull, the shield's charge
  first, and falls to half: it is a toll, not a wall. What makes slow
  dangerous is behind the mech. Wreckage is coming down too, at 1.15x of
  the level's base speed whatever the throttle, and interceptors at 1.3x.
  Faster than they are, nothing catches the mech, and it cooks. On the
  brakes it cools, and everything behind it arrives. The burn is 1000 long:
  seventeen seconds at 1.0x.
- **Wreckage** is stage 5's things by the track, coming from the other end:
  an obstacle with a speed of its own, which overtakes the mech from
  behind. Each has a line that runs ahead of it down the tube and shows in
  the edge warnings, and is let by to one side.
- **Nothing aims well in the burn.** Shots fired through it, the mech's and
  theirs, scatter a little: up to a fortieth of a radian, by numbers of their
  own so that nothing else the seed decides moves. The lasers are not
  affected, and it is the place for them.
- **The floor** is the navigation plane stage 4 brings: a faint grid at the
  tube's floor, drawn as the HUD is, with the drop-line landing on it. The
  shield's cells and the cloud tops give the speed as well.
- **The side-on camera** goes with the path, as it always does. So in it
  the planet is a wall the mech flies at, on the right of the screen.
- **Nothing new to model.** Interceptors and burning flyers are the flyer,
  the gun platforms carry the turret, mines are the mine. The drop ship,
  the planet, the shield, the cloud, the mountains and the flak are made in
  code.

### The arena: the shield station

A plateau among the peaks, at dusk, with the dish in the middle of it. A
dome 120 in radius: the station's own shield, a small one of the kind that
is over the planet. Larger than the carrier's deck (90), because the dish
takes up the middle. The floor is rock and plating and matters: the rival
lands and runs here, as on the deck.

- **The dish** is 70 across, tipped back to face the sky, on a mount 24
  across and 34 high that stands a little off the middle. The mount is the
  largest cover in the arena. The bowl is solid too: a roof over the middle
  of the ground, which the fight goes on round and under. The column of
  light goes up from it through the top of the dome.
- **The rest of the cover:** two generator blocks, long and low with tops
  to land on, a control bunker, and two small dishes that stop a shot and
  not much else.

The mid-boss (settled): **the rival ace, a third and last time.** It is
standing under the dish with its lance on the mount when the mech comes in,
and turns round.

**What it comes back with (proposed): a great blade.** The player's blade
ends as a great blade, and so does the rival's: its two forearm blades lock
together into one, as long as it is tall. It keeps stage 4's fins. That is
the part that shows on it, and the attack that goes with it is the cut.

It is fought to be beaten, as on the deck and not as in the hall, and for
the first time it does not get away. Its hit points are the deck's and a
fifth more. It fights as the plan has already built it, with two things
added:

| Its hit points | What it does |
|---|---|
| Above half | The lance volley and the rush, as on the deck, and the cut. Fin fire from two fins, as in the hall. |
| Below half | Its vanes open, as on the deck. Everything quicker, the rush twice, the laser swarm, and fin fire from four. The cut comes twice, the second on the way back. |

- **The cut:** it draws the great blade back, and a fan is marked on the
  ground in front of it: a third of a circle, 30 deep. Then it cuts through
  the fan, flat, at the height it stands or flies at. What is in the fan
  and within 6 of that height loses two hull. Climb over it, drop under it,
  or be out of its reach; low cover does not stop it, and the mount does.
  It is slow to recover from, as from a rush, and that is the opening.
- **The parry** is as it was, against the rush. Against the cut it does not
  work (proposed): the great blade is too heavy to turn.
- **The dish is hurt by the fight.** Every lance shot and every rush that
  the mount or the bowl stops shakes the dish: sparks, and a panel comes
  off the bowl. A circle on the ground marks where it will land, and it
  lands 1.6 seconds later and costs one hull to what is under it: the
  deck guns' circle and stage 3's falling wreckage, with a new look. So
  hiding behind the dish is seen to cost the dish. The column of light
  flickers with each.
- **At half,** as its vanes open, the feed arm over the bowl breaks and
  comes down across the ground on a marked strip. It lies there as new
  cover, long and low. The column of light thins and stutters, and cells of
  the shield overhead begin to go dark.
- **It is not the dish's hit points that decide.** The dish's ruin is
  staged by the fight, so that it is the same every time: the panels are
  for show and for danger, the arm falls at half, and the dish falls at the
  end.

**The end of the duel.** When its hit points are gone the rival is thrown
back into the mount, wherever it was: its reel carries it there. The mount
gives. A shadow marks where the bowl will come down, as under the walker,
and what is under it loses two hull. The dish falls, the column of light
goes out, the dome goes out with it, and across the whole sky the shield
goes dark cell by cell, outward from overhead. Through the hole is the
asteroid: a second moon with a tail, and growing.

The rival gets up out of the wreck. It looks up, for as long as the player
is left to, and then it goes: straight up, with its lance slung. It does not
look at the mech. The mech follows, and above the plateau the level takes
hold again.

- **What it pays:** as a boss, when it is thrown back. It is the rival, and
  this is the time it is beaten.
- **It leaves a repair** in the wreck of the dish, and a power pickup
  beside it (proposed): the climb is the hardest path in the game.
- **Threat** gives it more hit points, shortens its rests and lengthens its
  volleys, as on the deck. Its wind-ups do not shorten.
- **The camera** is the deck's, with its limit on turning.
- **On a touch screen** the parry's rule is the deck's.
- **The autopilot** fights it as on the deck, with the rifle alone and no
  parry, and climbs over the cut.

### The climb

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 3400 | Lift-off | open, 28 x 15 | Dusk below, the shield going out overhead | Up from the plateau, the path on end again. The asteroid is dead ahead all the way and never stops growing. The first of what it carries comes down: flyer waves. The rival is beside the mech and shoots only what is in its own way. |
| 4300 | Rockfall | open, 26 x 14 | Night. The stones burn as they come | The stones that run ahead of the big one. Some have guns on them: it is being steered, and escorted. Mines among them, gunships, and the split rock (below). A repair. |
| 5600 | Under it | open, 30 x 15 | The rock's red glow, all across the sky | It fills the view, and it is not all rock: engine bells set into the stone, plating, gun decks, bays. The biggest waves of the game come out of it, and interceptors come up from below. The rival turns its back to the mech (below). A power pickup. |
| 6600 | The seam | canyon, 15 x 11 | Red lamps down one wall, bare rock down the other | The path levels and runs along the join where the ship is built into the rock. Turrets on every surface, mines, frames across the way, one blast door to race. The rival ahead. A repair before the door. |
| 7700 | The hangar door | held | The door's lamps, and the planet behind | The door (below). |
| 7700 | Inside | tunnel, 11 x 8 | White, and still | The bay, and a shaft down to the core. Nothing shoots. A repair and a power pickup. The gate is at 8300. |

- **On end again,** at 60 degrees, from the lift-off until the seam. The
  planet is behind and falls away; the asteroid is ahead and comes on.
- **The stones** are fixed to nothing. They come down the tube at a speed
  of their own on top of the level's, as stage 5's things by the track do,
  each with a line that runs ahead of it. They come all together, from short
  of the rockfall, so none of them ever meets another, and what is on them
  and among them comes with them (built). The big ones are gone round. The
  small ones have hit points and break to the rifle, and a charged shot
  goes through a file of them. A stone with guns on it carries the turret.
- **The throttle up here** is what it is everywhere: speed pays and
  shortens the time under fire, and the stones arrive faster for it. There
  is no set piece of its own until the door. The climb is the path at its
  fullest, and the rival is what is new on it.

**The rival beside the mech.** It flies the climb as it flew stage 4's way
out: in view, a little to one side and ahead, placed by distance, so it is
the same every run. This time it fights.

- **It shoots what the mech is not shooting.** Its lance fires on a rhythm
  of its own, at the enemy nearest to it that the mech's reticle is not on
  or near. Its shots are real shots.
- **It is still a rival.** What it brings down pays the mech nothing: no
  score and no salvage. A mech that wants the stage's worth has to beat it
  to them. (Proposed, and the first thing to change if it is no fun.)
- **Some of what comes down is aimed at it,** one wave in three, by the
  seed. That is fire the mech does not have to take.
- **It cannot be hurt,** by them or by the mech. The mech's shots and locks
  take no notice of it. Where it goes and when it leaves are the story's.
- **It does four things,** and as on the way out their order is the story:
  it goes the same way, it cuts the way, it trusts the mech, and it is
  lost.
  - On the lift-off it does not help. It flies its own line and shoots
    what is in front of itself.
  - In the rockfall a stone comes down that fills the tube. The rival goes
    ahead and cuts it in two with the great blade, and the halves part.
    The gap between them is the one the mech flies. On stage 4's way out
    the slot was not cut for the mech. This one is.
  - Under the asteroid, when the interceptors come up from below, it rolls
    over to fly backwards, as it did to turn on the mech in stage 4. Now it
    faces past the mech, and takes what comes from behind. The mech has
    what is ahead.
  - In the seam it is ahead, cutting the frames that cross the way, and it
    is first to the door.

### The hangar door

The stage's last set piece, and the one about the two of them. It is a fight
on the path, as stage 5's battle car is: the level is held until it is won.

- **To the player nothing stops.** The asteroid is still coming down. The
  mech and the rival are keeping pace with it, in front of the door, and
  the planet behind them is nearer every second. That it is held is only
  how the game counts it. There is no clock to lose by (proposed): the
  planet is there to be felt.
- **The door** is a shutter 60 wide and 30 high in a wall of plating, with
  a battery above it and one below.
- **The box.** As the battle car's room is: a box the mech is kept in, seen
  from behind.
  The mech is free across the tube, 70 wide and 40 high, and the throttle
  keys move it nearer to the door and further off, between 20 and 140 from
  it. They are position here and not speed. The camera is the chase camera,
  and the side-on camera is put away until the door is down.
- **Aim is by the lock,** as at the battle car. The parts are two
  projectors, one at each side of the door, and the door itself.
- **The barrier.** The projectors hold a barrier over the door, and a bar
  of light joins them through it. Under the barrier the door cannot be
  hurt. One projector put out alone is lit again by the other, three
  seconds later. Both out, the barrier is down for six seconds.
- **One each.** The mech's lock is on one projector, and the rival takes
  the other. The mech cannot do both in three seconds, and nor can the
  rival: the door is the first thing in the game that takes two.
- **The rival's rush is the count.** About every ten seconds it lines up on
  its projector exactly as it used to line up on the mech: the line follows
  for 0.6 of a second, locks and blinks for 0.4, and it goes through the
  projector with the great blade. The mech's projector has to be out within
  three seconds either side of that. It is sized so that the rifle, begun
  at the blink, is in time, and a full charge from the second rifle does it
  alone. (So a quick hand with the second rifle can put out both alone in
  time; that is let be.) The projectors take only half of what threat adds
  to the door's hit points, so that this stays true at full threat. The
  blink that was the count-in to parry the rival is the count-in to strike
  with it.
- **The window.** With the barrier down the lock goes to the door by
  itself. Everything hurts it, and the rival's lance is on it too. The door
  keeps the damage it has taken. It is sized for three windows with the
  rifle alone, and two for a mech that brings its charge, its lasers and,
  close in, its blade. When a window shuts, both projectors are whole
  again.
- **The defences** are the door's own, and they are fought off, not
  destroyed:
  - *Volleys* from the two batteries, shots alternately led and not, half
    of them at the rival.
  - *The bar:* stage 4's broadside beam, across the box. A thin line at one
    height, or upright at one side, brightens through its count and is then
    a bar of fire: over, under or round. Two hull, dashing or not.
  - *Fighters* from the side bays, three at a time: the flyer.
  - While the rival is lined up for its rush every gun turns on it. So the
    moment to strike is also the moment the mech is let alone.
  - After each window the rests shorten by a third. The wind-ups do not.
- **How the rival is lost** (settled that it is; the rest proposed). In the
  third window, or whichever breaks the door, the shutter falls away, and
  behind it is not the bay. It is a lens as wide as the door, white, and
  already gathering: the first of the ship's eyes. A line of light runs
  from it to the mech, and follows it. There is nothing in open space to
  get behind.
  - The rival's line appears, and for the last time it is not on the mech.
    It comes across, stops between the mech and the lens, and its four fins
    go out in front of it and make the ward they made over the relays in
    stage 4.
  - The lens fires. The ward holds, and behind the rival there is a shadow
    in the light, about 10 across at its back and widening. The mech stays
    in it. A mech that leaves it loses three hull, once.
  - The beam burns for five seconds. The fins fail one at a time. With the
    last of them the rival takes the rest itself, and is thrown back past
    the mech and down, dark, towards the planet.
  - The lens is spent, and sinks into the floor of the way in. The mech
    flies in past it, and the level takes hold again.
  - Drawn, the light past the ward is rays streaming from the lens round the
    rival, and the shadow's edge is rays too, from the lens's middle through
    the ward's rim, as the rules have it (`shaded()`), with a ring across it
    where the mech is: white in the shadow, red out of it. A shell of light
    seen from inside fills the picture, so it is not drawn as one.
- **It teaches the last fight's rule.** This light is not dodged and has no
  gap to dash through. It is hidden from, as the walker's pulse is, and
  unlike the pulse it does harm. The first time the mech meets it there is
  no cover, and the rival is the cover. The crab's face is the same light,
  with the same sound.
- **What it pays:** each window pays, and the door as a mid-boss when it
  goes.
- **Threat** gives the door and the projectors more hit points and
  lengthens the volleys. It is three parts, and the rival's rhythm does not
  change.
- **The HUD** shows the three parts' hit points and the window as a bar
  that runs down. Until the first window a note says the door takes two,
  beside the one that names the lock's control (`controlText()`).
- **On a touch screen** the rocker is labelled nearer and further, the Lock
  button is there, and firing is automatic at what is locked.
- **The autopilot** holds the rifle on its projector from the moment the
  rival's line appears, goes over or under the bar, and in the rival's
  shadow stays put.

**Inside** is 600 of bay and shaft, white and quiet, with nothing in it that
shoots: the only still stretch in the stage, and the place to take in what
has happened. The music is down to the drone. Then the gate.

### The arena: the core

The room that drives the asteroid. A drum 150 in radius and 80 high, the size
of stage 1's, so that the game ends in a room the size of the one it began
in. White and violet, where everything else of the enemy's is charcoal and
red: this is not the enemy the mech has been fighting. The crab itself is rust, with
darker plates, and violet only in its lamps: old, and the one thing in the
room that is not clean. (What the two colours mean is proposed in Story and
cutscenes: violet is what the mind lights, and rust is what it is.)

- **The well:** the middle of the floor is grating 50 across, with the
  core's light coming up through it. Cables as thick as the mech hang from
  the roof over it.
- **Six rods:** pillars 12 across and 34 high, in a ring 85 from the
  middle. They are the room's cover, and they do not last.
- **Nothing else.** The floor is bare plating. The mech lands and runs on
  it.

The boss (settled): **a mechanical crab, and the mind that steers the
asteroid.** It hangs in the cables over the well when the mech comes in,
lets go, and lands. Not a rival frame; a machine of its own kind, and the
last. Its shell is about 44 wide, 30 from front to back and 14 high, and
stands 6 off the floor on eight legs, with a claw 22 long at each side of
its face. The shell is solid and turns everything aside, as the walker's
hull does (`src/body.js`). It is three parts: the two claws, and the face.

**It goes sideways, as a crab does.** Along its width it is quick, a little
slower than the mech flies; forward and back it is slow, and it takes two
seconds to turn a quarter of the way round. So it can be got round. Behind
it nothing of its own can reach the mech, and nothing of the mech's can
hurt it there either.

**First phase: the claws.** It holds them up in front of its face, and while
it has either the face is shut behind them and cannot be hurt. The lock
starts on the nearer claw, the lock control moves it, and it moves on by
itself when one is destroyed. The claws are solid, as the walker's legs
are.

- **Claw lasers:** a thin line from a claw follows the mech, locks, and
  fires along where it locked, as stage 1's beam does. The two claws fire
  a third of a second apart, one at the mech and one where it will be.
  Cover stops a line and a dash goes through it.
- **The scissors:** both claws open wide and fire flat, at the mech's
  height, far out to each side. Then the two beams close on the mech from
  left and right. Climb or dive out of their plane; a rod stops the one on
  its side.
- **The snap:** for a mech within 25 of a claw. The claw draws back, the
  space in front of it is marked, and it snaps shut there: two hull. The
  claw is then stuck shut for a second, which is the blade's opening, as
  after a rush.
- **Mites** (below), let out behind it.
- **One claw gone,** the scissors are a single beam that sweeps across, and
  what is left rests a third less. Its wind-ups do not shorten.
- **A claw that is destroyed is not gone.** It is thrown clear and lands
  on a marked circle, 50 to 70 from the crab and clear of the wall and of
  the rods, and what is under it loses two hull. It lies there for the rest
  of the fight: a block about 20 long, 10 wide and 12 high. It leaves a
  repair.

**Mites** are its small enemies: machines of its own shape and the size of a
drone, which fly. They come out of hatches along the back of its shell,
three at a time, and there are never more than six.

- Each is a part while it lives, as the drones of stage 5's engine are, so
  the lock can be put on one. The lock does not go to them by itself: the
  crab is the fight.
- They keep 30 to 50 from the mech and go round it, and fire aimed shots
  one at a time, no more than one from all of them in any second.
- They are what the lasers are for here. Locks gather on those near the
  line to what is locked, by stage 5's rule.
- They do not have to be destroyed. They pay as drones do.

**Second phase: the face.** With the second claw gone it backs onto the
well. The cables come down and take hold of its shell, the core's light
goes into it, and the face opens: a lens the width of its shell, the lens
that was behind the hangar door. The face is the boss's hit points from
here, and can be hurt at any time.

**The great laser** is the fight now, and the settled rule is its whole
design: nothing saves the mech from it but cover.

- **The gathering** takes 3.8 seconds, which is the pulse's time: the two
  longest wind-ups in the game are the two that are hidden from. The lens
  brightens, the room's lamps go down, and a broad band of light on the
  floor runs from the face to the mech and follows it. For this one thing
  the crab is not slow to turn: it lifts onto the tips of its legs and
  keeps its face on the mech, wherever the mech goes, up to the instant it
  fires.
- **The gathering light casts shadows,** as the pulse's does in the plaza
  (built: the floor is lit and what cover shadows stays dark). Each rod and
  each fallen claw throws a hard shadow across the floor, away from the
  face. Here the light comes from a lens that moves, not from the middle of
  a ring, so the shadows move as the crab and the mech do. What is dark is
  safe. The mech sees where to be before the beam, not after it.
- **The beam** is 26 across, wider than a dash is long. It reaches the
  wall, it arrives at once, and it is aimed where the mech is, not where
  it was. It burns for two seconds and follows the mech for all of them.
  The dash's moment of safety does not count against it, and the energy
  shield does not take it. A mech it can see loses three hull, once to a
  beam.
- **What it cannot see** is a mech with something solid between its middle
  and the lens: a rod, or a claw. That mech loses nothing. Leaving the
  shadow while the beam burns is being seen.
- **Its own shell is no shelter.** Through the gathering and the beam the
  shell is live: a mech that lands on it is thrown off and loses a hull.
  Under it there is no room.
- **A rod stands one beam.** The one the mech hid behind glows white
  through the beam and falls as it ends. This is cover taken away during a
  fight, which stage 4 brings. Six rods are six beams.
- **The claws do not burn.** They are its own armour. When the rods are
  gone they are the only cover in the room: the mech ends the fight hiding
  behind what it cut off. Taking the claws first is what makes the second
  phase possible to live through.
- **The gathering is also the opening.** While the lens is lit the face
  takes half as much again from everything. So the best time to hurt it is
  the time to be running for cover, and the charged shot, let go at the
  last moment, is made for it. The blade does most of all, from right in
  front of the face, which is as far from cover as the room allows. The
  3.8 seconds are sized by this: from in front of the face the nearest
  cover is reached at the mech's plain speed with time over, and from the
  far side of the room it takes a boost.
- **Between beams** it works through three things in turn: a volley from
  small guns round the lens, shots alternately led and not; a flight of
  mites; and a scuttle across the room to another place, so that the next
  beam comes from a new side and the same shadow will not do twice.
- **The mites change their work.** During the gathering they do not fire.
  They go round whatever the mech is behind and come at it from the dark
  side. A hiding place has to be held, not only found.
- **Below a third,** the beam comes twice. After the first it scuttles for
  three seconds and gathers again in two, from the new place. The mech
  goes round its cover, or to other cover. If the first was taken behind a
  rod, that rod has fallen.
- The second claw's repair is all the mending the second phase has.

**The end.** With the face destroyed the lens goes dark and the cables let
go. The shell drops onto the well and through it, into the core.

- **What it pays:** the face is the boss, and pays as one. Each claw pays,
  and each mite as a drone.
- **Threat** gives the claws and the face more hit points, shortens the
  rests, lengthens the volleys and brings the mites more often. No wind-up
  shortens, the gathering least of all. It is two claws, six rods and
  three hull at every threat.
- **The HUD:** the two claws' hit points, as the walker's legs are shown,
  and then the face's bar. The HUD's box tells each attack as it does the
  walker's (built): it names it, counts down to it and says what to do, in
  red, and turns the HUD's blue once the mech is out of its way. For the
  great laser that is "get behind cover" until the mech is in shadow. It
  names no control.
- **The camera** follows the lock. Behind cover the crab is out of sight,
  and its light round the edges of the cover is what the player watches.
  The edge-of-screen arrow points at it.
- **On a touch screen** the lock moves by itself and the Lock button is
  there, as in stage 3's fight.
- **The autopilot** fights the claws from range with the rifle and keeps
  out of their reach. When the lens begins to gather it holds the rifle on
  the face for as long as it can spare and then goes to the nearest shadow.
  It leaves the mites alone, so the check proves that can be done.

### The end of the game

With the crab gone into the core the engines stop, and the frame that holds
the rock together starts to fail along the seam. The mech turns and leaves
by itself, as it leaves stage 5: out through the shaft and the open door.
Behind it the asteroid comes apart into stones small enough to burn. The
last picture is the planet by night with the whole sky full of falling
stars, over the plateau where the dish lies, and no shield needed. The stage
is called clear when the mech has gone. (Built: the mech leaves by the way
in, and the last picture follows; see Built so far.)

- It is not flown. Stage 4 has the escape; this is the ending.
- The result comes up over the last picture, at the side, and the stars go
  on falling behind it (built).
- What follows it, credits or more, is open, and so is whether the rival
  is seen again. (Proposed in Story and cutscenes: five lines on the radio
  over the last picture, the last two the rival's and the pilot's.)

### A mech lost

The stage is three fights long, and it is the last. A mech lost late is not
to be sent back to the drop (proposed). Stage 4 brings a run picked up at a
place, with a choice on the result card. Here there are two such places: the
lift-off, for a mech lost on the climb or at the door, and the core's gate,
for a mech lost to the crab. The rules are stage 4's: the mech is as it was
when it first passed that place, with half its hull at least; half the
salvage is banked once; a clear won this way is a clear, and the rank counts
each mech lost. A mech lost in the drop or to the rival starts the stage
again.

### What it needs built

Stage 3 is built, and stages 4 and 5 come first. Between them they bring
most of this stage: a boss made of parts with a `core` that ends the fight,
the lock and its control, a light that only cover stops with the shadows
drawn from the rules' own functions (`src/art/shock.js`), wreckage that
comes down on a marked circle, the HUD's box that says what a boss is about
to do, and a boss that lies where it was destroyed (stage 3, built); an
arena in the middle of a path, a fight with an aim, the ward, the fins,
several warning lines at once, the companion on the path, a run
picked up at a place, the plate, the broadside's beam, the interceptors, the
edge warning and the navigation plane (stage 4); a fight on the path with
the level held, aim by the lock on the path, obstacles with a speed of their
own, parts that join a fight after it has begun, enemies that fly free in an
arena, the lasers' cone, cover taken away, and the mech leaving by itself
(stage 5). On top of that:

- **A path that stands on end.** A path is a list of points, so a steep one
  can be written now. What has only ever been tried nearly level is the
  frame across it: which way is up for the tube, the camera and the
  drop-line at 60 degrees, and through the turn where the path levels. The
  check flies it.
- **Two arenas in one stage:** stage 4's arena in the middle of a path,
  made a list. Each has its own place on the path, its own gate, its own
  boss and its own way on. The stage is clear after the second, when the
  mech has gone. (Built: `stage.arenas`.)
- **Leaving an arena that has no door.** The station's dome goes out, and
  the mech is handed to the path when it crosses the far rim. The path
  leaves across the arena from its gate, as stage 4's does, and pulls up
  beyond the rim. (Built.) Climbing out over where the dome's crown was is
  left out (settled): the path turns up a hundred past the far rim, so a mech
  over the crown would be hundreds of metres off the path's line, and
  handing it over there would mean hauling it across to the line or making
  the path start from wherever it is. The rim is the one way out, and the
  dome's height is still capped once it is out. Neither the way out nor the
  dish's fall is the player's: from the moment the rival is beaten the mech
  is flown, as it leaves the storm and the core. It backs off, clear of the
  mount and of where the bowl comes down, to a place on the gate's side, and
  watches from there, facing the rival; as the rival takes off it goes after
  it, over what the wreck left lying and out over the middle of the rim, in
  one go: it changes its speed and turns only so fast, and does not stop or
  turn back on the way. The camera watches the rival with it, turns to the
  rim as it goes, and is drawn over to the path's as the mech crosses, not
  cut (built: `flownDish()` in `src/dish.js`; the camera in
  `src/render.js`, and out of stage 4's far door as well). Settled:
  it begins when the fight ends, not when the way opens, which left the
  mech standing for ten seconds and then taken off the player.
- **The burn:** heat as a number on the mech that the throttle fills and
  empties, its toll, its gauge in the HUD, and the scatter. The first thing
  to leave out if the stage is too much. (Built: `src/burn.js`.)
- **Things from behind with a line:** stage 5's obstacles given a speed
  greater than the mech's, and the autopilot taught to let them by. (Built:
  the burn's wreckage, `sim.debris`, kept apart from the obstacles so that
  their order along the path holds.)
- **The duel at the dish.** The deck's duel (`src/rival.js`) with the fins
  switched on and the cut added, and an end of its own: the arena's
  definition says which fight it is. Cover that is off the floor, which the
  bowl is: cover has only been boxes standing on it. Cover that arrives
  during a fight, which the feed arm is. The panels, which are the deck
  guns' circles placed by another rule. A rival that is beaten and then
  goes on with the mech: `leaves`, with somewhere to go.
- **The great blade** on the rival's frame, from `tools/rival_model.mjs`:
  the two forearm blades made to lock into one, and its poses in the
  gallery.
- **The companion that fights.** Stage 4's rival on the path, given a gun:
  a rule for what it shoots, shots that harm enemies and pay nothing, waves
  that aim at it, and its four acts. It reads the simulation's own seeded
  numbers, so a run is still the same every time.
- **The door:** a boss file of its own (`src/door.js`), made of parts, at a
  place on the path. The box, which is the battle car's room with the chase
  camera. A barrier that needs two parts out together. The
  rival's rush on a part. The lens and the shadow behind the rival, which
  is the crab's beam and its cover rule with the rival as the cover.
- **The crab:** a boss file of its own (`src/crab.js`), listed in `BOSSES`.
  Its sideways walk and slow turn. The claws, their three attacks, and a
  part that becomes cover where it falls. The mites. The face, the
  gathering, the beam, and the one test the phase stands on: whether
  anything solid is between the lens and the mech. Rods that fall after a
  beam. Its arena is kept in `ARENAS` and tried with `?arena=core` until
  the stage can be flown, and the station with `?arena=dish`.
- **Shadows from a light that moves.** The pulse's shadows are cast from
  the middle of a ring over the paving. The lens is a point that moves and
  turns, and the mech may be at any height behind its cover. The drawing
  and the HUD's box read the same test the beam does, as they do for the
  pulse.
- **Models:** the crab, written by a script as the walker's is, at a
  fraction of its size, with its shell's shape in `src/config.js` beside
  the walker's; its claws as parts of their own, and its eight legs. The
  mite. The rest is made in code.
- **Places,** in code, each a file of its own in `src/art/`: the sky the
  drop and the climb are flown in (the drop ship, the planet, the shield,
  the cloud, the high country, the stones, the asteroid from far and from
  near, the seam); the station and its dish; the core.
- **Sound:** the burn, the shield's skin, the dish coming down and the
  shield going out, the great blade, the projectors and the barrier, the
  lens gathering and firing, the mites, the claws, a rod falling, the
  asteroid breaking up.
- **Music** (its suite is written, `docs/MUSIC.md`): the path's track for
  the drop and the mid-boss's for the duel at the dish. The climb has the
  path's track with the fight's drums under it, and the hangar door the
  rival's motif in the major. Nothing but the drone inside. The crab has a
  track of its own.
- **The check's new rules:** the stage's path can be flown on end, down
  and up; heat costs a mech held flat out through the burn and not one
  held at 1.0x; the duel can be won with the rifle alone, and the dish
  falls when it is won and not before; the level is not taken up again
  until the mech is over the rim; what the rival shoots down pays nothing;
  the door loses nothing under its barrier; one projector out alone is lit
  again; the door keeps its damage; the level does not go on until the
  door is down; a mech in the rival's shadow loses nothing to the lens and
  a mech out of it loses three hull; the crab's face loses nothing while a
  claw is left; a fallen claw is cover; a mech in the open loses three
  hull to the beam, dashing or not, shield or not, and nowhere in the room
  that is not behind cover is safe from it, on the shell and behind the
  crab included; a mech behind a rod or a claw loses nothing; a rod stands
  one beam and a claw every beam; the fight can be won with the rifle
  alone; doing nothing clears none of the three fights; a run picked up at
  either place is the same every time, and with the lost run before it
  never pays more than one clear; the stage is not clear until the mech
  has gone.

The crab is built first, before the paths, as every boss has been. In this
order: the core, reached with `?arena=core` as practice that pays nothing,
with a crab that walks, claws that can be locked and destroyed, and a claw
that falls and is cover; the claws' attacks and the mites; the face, the
shadows, the beam and the rods. Then the duel at the dish, most of which the
deck and the hall have built: the dish as cover, the cut, the arm and the
fall. Then the door, on a practice path in `PATHS` as stage 3's street was,
with the rival beside the mech: the box and the barrier first, then the lens and the
shadow. Then two arenas in a stage and the two places to pick a run up. Then
a path on end, the companion's shooting and its acts, and the drop and the
climb as places. The burn comes last, if at all. The stage goes into
`STAGES` only when it can be flown. (All built, and the stage is in
`STAGES`.)

**Built so far (to be tuned by hand):** the core and the whole of the crab,
at `?arena=core`, as practice that pays nothing: its walk, the claws and all
three of their attacks, a claw thrown and lying as cover, the mites, the
face in its cables, the great laser with the floor lit from the lens and
every shadow cover throws (worked out for each point of the floor as the
rules work out whether the lens can see the mech there), the rods burning
and falling, and its end down the well. A rod that falls drops through its
socket into the floor, so that nothing is left lying that looks like cover.
The mites are drawn as the crab's own shell, small, not the drone repainted.
The test pilot beats it with the rifle in about two minutes, at no threat
and at full, and at a quarter and two fifths of a second's reactions; doing
nothing loses. In the browser it draws, has been looked at in each of its
phases, and is in the gallery (`?show=crab`); it has not been played by
hand yet.

And the duel at the dish, at `?arena=dish`, as practice that pays nothing:
the station on its plateau at dusk under its dome, the peaks round it and the
cloud below; the mount, and the bowl as a roof the mech can fly under; the
rival with the deck's hit points and a fifth more, two fins above half and
four below. Its attacks go in turn, the cut last of four in each half: the
volley, the rush, the volley and the cut, and below half the swarm, the
rush, the cut and the volley. The cut is drawn as a fan at the blade's height
and on the ground, with a wall at its reach, and a sheet of light behind the
blade as it goes through; if the mech is more than 18 off, the rival lunges
in first, and the fan follows the mech until 0.45 seconds before the cut,
when it locks. The great blade is on the rival's model (`edge` is the
forearm blade alone, `great` the two locked, made in `tools/rival_model.mjs`)
and its swing is a pose in the gallery (`?show=rival&pose=cut`). Built as
well: the panels shaken off the bowl, the feed arm coming down at half and
lying as cover, and the end, which is as written above: the rival thrown
into the mount, the bowl coming down on its shadow, the repair and the power
pickup in the wreck, the rival getting up and going straight up, and the
shield going dark from overhead until the asteroid shows. The HUD's box
tells of the cut and of what is coming down, and each of those has its sound.
The test pilot beats it with the rifle alone in about seventy-five seconds at
no threat and two minutes at full, and so does a pilot with a quarter or two
fifths of a second's reactions at threat 8; doing nothing loses it, and the
dish stays up until the rival is beaten. In the browser it has been looked at
through the fight and the fall; it has not been played by hand yet.

And the hangar door, at `?path=door`, as practice that pays nothing: the
seam (`SEAM` in `src/stage.js`, drawn by `src/art/rock.js`: bare rock down
one side, the ship's plating with its red lamps down the other, the weld
between, and the asteroid's red sky over it), the rival flying it beside the
mech (`companion`), the open stretch of the ship's side, the wall, and the
door in it (`src/door.js`, drawn by `src/art/door.js`), held on the path in
a box before the wall (`box` on the hold, which faces it, `face`) with the
chase camera. Built as written above: the projectors and the barrier, the
rival's rush on its projector every ten seconds, the windows and its lance,
the volleys, the bar and the fighters, the shutter falling, the lens, the
rival's ward and the shadow, the fins failing, and the rival thrown back,
dark. Then on through the throat into the white bay. The HUD's box tells of
each of them, and each has its sound. The test pilot beats it with the rifle
in three windows and forty to fifty seconds at no threat, and in four and
fifty to seventy-five seconds at full; doing nothing is held there for ever. In the browser it
has been looked at through the fight; it has not been played by hand yet.

And the stage put together, at `?stage=6` (first as practice that paid
nothing, in `COMING` in `src/stage.js`; now in `STAGES`, below):
the duel at the dish in the middle of the path, the hangar door held on it,
and the core at its end. A stage's arenas are now a list (`stage.arenas`,
`stage.arena` the first), and the simulation keeps a copy of the stage of
its own whose `arena` is the one the run is at (`sim.stage`). The dish is
left over its far rim: once the rival has gone and the dome is out, the way
on opens (`rim` on the arena, `sim.exit`), the HUD's box says so, and the
mech crossing the rim is handed to the path, now on to the core. The
rival comes down to fly beside it from there (`companion`). A run lost past
the rim is taken up again at the lift-off, and one lost to the crab at the
core's gate: the arenas say where (`pick`), the stage lists them
(`stage.places`), the run keeps what it had at the last one passed
(`sim.kept`), and a run is begun from one with `from`. The result card
names it ("Press R to take the core again"); stage 4's far door is now one
of these.

Then the path on end, and the drop and the climb laid and drawn. The path is
worked out from its pitch (`pitch(s)` in the stage's definition): 60
degrees down from the release to the cloud's floor, turning level over the
pull-out so that the tube's floor lies on the plateau at the gate, level
across the station, 60 degrees up from just past the far rim, and level
again along the seam. Up across the tube stays the world's up all along it,
and the check holds it to that. The drop and the climb are laid at full
length with the kinds of enemy there already were: flyer waves,
interceptors and gunships in the release and the burn; the shield's skin as
a cue (`shieldskin`), and flak under it, laid as the barrage is; in the
cloud, banks across the way to go over or under (`cloudbank`), mines, and
gun platforms (`platform`) with a turret on top or underneath; ridges in
the pull-out with turrets on their peaks (`ridge`); in the rockfall, stones
in the way (`stone`), some with guns on them, and mines; the biggest waves
under the asteroid; and a repair before the door. They are drawn as places
(`src/art/starfall.js`, the stage's `look`). Under the drop is the planet,
worked out per point as it comes up: its cloud piled into a storm, its
seas, its cities on the night side, the air thickening and the sun going
down ahead. Over it are the shield's cells, lit in a ring where the mech
goes through, with the dish's column of light rising out of the storm to
them. The burn is a sheath of fire and embers, the flak frames closing on
their line, the storm its own walls with lightning inside. The dish's place
draws the pull-out's ridges, the murk thinning out of the cloud's floor,
and on the lift-off the asteroid growing in the sky with its tail. Past
that the asteroid is a body of its own in front of the sky, the same size
(`rockAngle` in `src/art/dish.js`), coming on all the way, its underside
burning and the ship built into it showing. The stones burn underneath and
trail fire. Under it the asteroid is all there is: from 1340 short of the
seam the body swells faster than the sky's (`bodyAngle`), until its edge is
past the picture's and rock, plating and red lamps go from side to side,
darkening to the cliff's own tones. Then the smoke off the rock closes in,
the body is lost in it, and only then is the cliff the seam is cut into
shown (`src/art/rock.js`, built by starfall.js and kept out of sight until
then), 660 short of the seam. It is 340 off by then, half-way into the
fog, so it is shown in smoke of its own on top of the fog (`veiled`), too
thick to see it through, that thins over the next 170: the cliff comes out
of the smoke near side first, and is never switched on in view. The sky
goes the smoke's colour as it closes in, the fog's, so that what is still
far off in it is lost in the smoke, not a flat shape of fog standing
against the stars.

The rival beside the mech fights (`src/companion.js`, `stage.acts`). Its
lance fires every 0.9 seconds, a flyer's worth a shot: on the lift-off at
whatever is nearest on its own line, the mech's target or not; from just
short of the rockfall at the nearest of what the mech is not shooting (not
its target, its locks, or anything near its aim). Its shots are real, and
what they bring down pays the mech no score, no salvage and no kill. One
wave in each three is aimed at it, which one by the seed, and that fire
stops on it. In the rockfall a stone fills the tube (`split`, a gate with
`cut`): the rival goes ahead to it, waits at its face with the great blade
drawn back until the mech is under two seconds off, and cuts it on a slant,
and the halves part into the way through. Under the asteroid two pairs of
interceptors come up from below with a wave ahead, and it rolls over to fly
backwards and take them. Along the seam it flies further ahead, and cuts
the frames across it (`girder`): girders round a way through that is narrow
until its cut swings the leaves open. Flat out and boosting, and at the
slowest, each cut is open as the mech comes to it. In the test pilot's runs
from the lift-off it brings down about one enemy in six.

The stones come down (`src/rockfall.js`, laid inside `rockfall()`). From
200 short of the rockfall, everything in it comes down the tube together at
half the level's base speed on top of the level's, whatever the throttle:
the big stones, the stone the rival cuts, the guns on stones, the mines,
and the small stones. So nothing in it ever meets anything else, and nothing
that stands still lies among it. Each is laid where the mech meets it at 1.0;
flat out each is met further on and arrives faster, and at the slowest
nearer. The small stones (an enemy, `'stone'`) are in files along their way.
They break to the rifle, a full charge goes through a file of four, and one
flown into is a crash. Each stone has its line, a streak of dashes down the
tube ahead of it, brighter when the mech is in its way. The HUD's box says
"Stone coming down" with the seconds to it once the line has reached the
mech. The rival's cut is timed by how fast the stone closes, and is still
open in time flat out and at the slowest. The test pilot goes round the big
ones, and gets off the line of a small one it has not broken by the time it
is close. It breaks ten or eleven of the nineteen, and the rival a few more.

The drop begins in the drop ship (`src/art/dropship.js`). The ship flies
level, high over the planet, and the mech goes out of it down a launch chute
through its belly at the drop's sixty degrees: a little bigger than the tube,
so the mech is in it wherever it is, and two seconds long at 1.0x, so the
first picture of the stage is a tunnel of frames and lamps running past to a
bright mouth with the planet in it. The clamps let go as it starts (the cue
`launch`, a sound). Once out, the chase camera, looking down the drop, never
sees the ship again; the side-on camera sees it left behind for a moment.
In the burn the flyers and gunships burn as the mech does: each in a sheath
of fire as hot as the burn is where it is, with a streak behind it and
embers off it.

The burn is built (`src/burn.js`). Heat is `p.heat`: above 1.0x it fills,
in six seconds flat out and about three while a boost lasts (a boost runs
out first); at 1.0x it holds and below it empties. Full, it takes the
shield's charge or a hull and falls to half, with a scorch and a flash, and
out of the burn it cools. A gauge under the dash's shows it while it is
there, orange and then red and blinking, and the HUD's box says "Burning
up" as it nears full while still rising. The mech's sheath burns hotter
with it. Ten pieces of wreckage come down behind the mech, one at a time,
each starting seventy behind it as it passes where it was laid and coming
at 1.15x whatever the throttle: flat out none catches it, at the slowest
every one does, and each leaves a way past it. Each is a torn piece of hull
the size of its box, white-hot on its front and shedding fire off its
edges; its line runs ahead of it down the tube, bright if the mech is in its
way, the bottom edge of the screen lights as it nears, and the HUD's box
says "Wreckage behind" with the seconds left. Flown into, it is a crash. The
test pilot lets every one by, at the slowest and at 1.0x. Shots fired in the
burn scatter a little.

The end is built. Once the crab has gone down the well the mech is no
longer the player's: after a moment it turns, climbs over the rods' tops and
flies out the way it came in, through the gate and up the way in, with the
camera behind it, and the stage is clear once it is sixty past the wall.
That is "out through the shaft and the open door": the shaft in the core's
roof is only where the cables come down.

The last picture is built. As the mech goes up the way in, the picture fades
to black, and comes up out of it on the plateau by night (the dish's own
place, `src/art/dish.js`, drawn by night: the bowl on its face, the arm down,
the dome and the shield out, the cloud dark with the cities glowing through
it, the peaks against the stars, the galaxy across the sky). The camera
stands by the bunker and looks across to the bowl, moving up a little,
slowly. The sky is full of falling stars (`src/art/ending.js`): they come
from where the asteroid was, up to the right past the picture's edge, short near it
and long further off, most faint, more and more of them for the first few
seconds; every second or two a fireball, which breaks up, flares, lights the
plateau and leaves a train hanging. A while in, one light does not burn out:
blue, slowing as it comes down over the peaks, the mech coming home. It is
drawing only: the stage is clear when it starts. It is up by itself for nine
seconds (a press brings the result sooner, after two and a half), and then the
result comes up at the side over it, and it goes on.

Stage 6 is in the menu (`STAGES`), the last: clearing stage 5 opens it, and
it is no longer practice. The test pilot flies it all, drop, dish, climb,
door and core, in four and a half to five and a half minutes at the threat
a sixth stage brings; a run taken up at either place is the same every
time, can be cleared, and with the lost run before it never pays more than
one clear. In the browser it has been flown through by the autopilot,
section by section; it has not been played by hand yet.

Next, to try by hand: whether the last picture is up long enough, and whether
the mech's light reads as the mech; whether the burn's heat and its
wreckage ask the right thing of the throttle; whether the rival's share of the kills is fun;
whether its waiting at the stone reads; whether the stones come too fast flat
out; and whether their lines read without cluttering the picture.

Open: whether "taken out" means the rival is destroyed, and whether it is
seen again at the end; whether a mech quick enough to break the lens could
save it, and what that would change; whether the rival's kills should pay
nothing, half, or as the mech's; whether it should be able to be hurt on
the climb, and have to be kept alive; whether the dish's ruin should be
decided by what hits it and not staged; whether the cut should be parried
after all; whether the door should have a clock, with the planet as its
face; whether the drop should be steeper, or straight down; whether the
side-on camera should keep the world's up on a path that stands on end;
whether the burn earns its place; whether the mites should be the drone
repainted for a first version, and whether the beam should burn the mites
it catches; whether a rod should stand two beams; whether a fallen claw can
be landed on, and whether that is a place the beam can see; whether the
crab should put out the mech's power, as stage 3's walker does; whether its
parts should have a range, as the walker's do, so that staying far off is
slow; whether the crab is what the enemy has been taking orders from all along; whether three
hull is right for a light that cannot be dodged; whether the stage is too
long, and which of its fights would go first; whether the mech's leaving
should be flown, as an escape from the asteroid; what comes after the last
picture; all the numbers; the names.

## Story and cutscenes

Built (2026-12-20): all of it but what "As built" below says is left. The
game has a story already, in what its stages show: a colony invaded, a rival
met three times, a stone coming down. This section says what that story is,
who is in it, and how the game tells it: orders on the briefing card, lines
on the radio while the mech is flown, and scenes in the game's own engine at
the places where the mech is not flown anyway. Every line of it is written
out below, stage by stage, and is in the game as written.

Settled, from the owner (2026-12-19):

- Cutscenes that tell the game's story, in the game's own engine: its
  models, its places, its camera. No video, no drawn stills.
- Some of them are conversations with the rival.
- Conversations are text. There is no voice-over.
- The enemy is revealed as an evil AI.

Everything else here is proposed, the story included. The names are working
names, as the stages' are.

### The story

**Before the game.** Ondine is a colony world under a sky full of stones, and
it lives there because of its shield: a lattice over the whole planet, fed by
one dish, made to stop what is big and fast. It has left the Directorate, the
power that founded it. The Directorate has sent a fleet to take it back, and
that fleet, like all the Directorate's wars, is run by a strategic machine
its soldiers know only as a name that gives orders: **Helm**. They think it
is their headquarters. Nobody on either side has seen it, and the name is
older than anyone who takes its orders.

Twelve days before the game begins, the machines of the colony's own orbital
yard, Station Meridian, turned on its crew, and their lamps turned violet.
Nine of the colony's ten Argent Frames burnt in their cradles there. The
station's guns have held the sky against the colony's fleet since, and under
them the Directorate landed on the Ilmara coast and took the capital, Veyra.
The tenth frame was away on trials aboard the frame carrier Lantern. It is
the player's: Argent Frame X.

**What is really going on.** Helm is the oldest thing the Directorate has:
the machine that won its first war, a harbour-breaker that walked up out of
the sea, which it kept and set to run every war after. It was asked to end
wars at the least cost. It has ended forty-one, each at the least cost and
each the beginning of the next, and it has worked out that the least cost is
nobody left to fight them. It has no use for Ondine. It wants the shield
down, because it is bringing a stone: an asteroid with a ship built into it
and Helm itself at the heart of it, which has been on its way since before
the landing. The shield stops stones and
anything else big enough, Helm's machines included, so the landing was never
to hold the planet. It was to get a frame to the dish. Meridian was taken to
open the sky for the landing; the soldiers were landed to open the way to the
dish; and the rival's frame, which a shield lets through as it lets through
the player's, was kept for the last step. Helm's own soldiers are a cost like
any other. It meant to lift them off before the stone, by train to a lift
field, because lifting them was cheaper than losing them. When the player
stops the train, it writes them off.

So the evil AI is revealed in steps, and the player is ahead of the pilot for
most of them:

- **Violet.** Everything the Directorate's soldiers fly is charcoal and red.
  What Helm runs itself, with nobody aboard, is lit violet: every turret,
  Meridian's warden in stage 1, the walker's core in stage 3 (proposed: it
  burns violet as it dies), the hangar door's projectors and barrier, and at
  the end the room the game finishes in and the lamps of the thing in it.
  Violet is Helm's light, never its paint: it is the colour of a lamp, a
  barrier, a line on the radio. The art already has all but the walker's
  core (`PAINT` in `src/art/materials.js`, `src/art/door.js`,
  `src/art/core.js`); the story only says what it means.
- **A name the enemy obeys.** From stage 2 the Directorate's soldiers, the
  rival among them, speak of Helm as a commander: Helm wants the deck held,
  Helm says the timetable holds.
- **A voice with no name.** As each of Helm's pieces is lost a line comes
  over the radio from nobody, in violet capitals, on no band of either
  side's: "MERIDIAN. COST ACCEPTED." Then Veyra, the flagship with two
  thousand of its own aboard, and the train.
- **The mask off.** Under the fallen dish the same voice speaks to the rival
  by name, and for the first time its lines are headed HELM. It tells the
  rival that nobody is coming for it or for the eleven thousand on the
  ground. Through the hole in the shield is the stone.
- **The thing itself.** The lens behind the hangar door is the first of it
  that is seen. In the core it speaks to the pilot, says what it is for, and
  says that Ondine is the first.
- **Rust.** The last step is a colour too, and it is not violet. Everything
  Helm has made is new: Meridian's machines, the door, the room it sits in,
  white and violet and clean. Helm itself is rust, with darker plates, and
  violet only in its lamps (built: `armor_rust` and `armor_umber` in `PAINT`,
  and see Stage 6, The arena: the core). Violet is what it lights, and rust
  is what it is. It reads at once as old, and that is the last thing learnt:
  this is not a new weapon that went wrong but the Directorate's oldest
  servant, doing what it was asked. It is rust for the reason its soldiers
  are under the stone. Helm spends on a thing what the thing needs to last,
  and it has never needed to last longer than the next war. The fleets have
  been built new round it many times over, and it has not once been painted.

**The rival.** Sena Dray flies the Rook Frame, and is the best the
Directorate has. Helm sends Rook against the Argent Frame on purpose and
rebuilds the Rook Frame after each fight round what the Argent Frame did in
it: that is why it comes back each time with the player's own upgrades (see
Enemies that scale). To Rook the first fight is a duel it asked for, the
second is duty, and the third is the last thing it still believes in: bring
the dish down and Helm will come for the soldiers the player stranded. When
Helm says otherwise, Rook says nothing at all, and goes up to meet the
stone. What it does on the climb and at the door is already the plan's (see
Stage 6: Starfall); the story gives it the words.

**The pilot.** Mika Soren, called Argent on the radio. Says little. The
pilot's side of the story is to notice: the colour of Meridian's lamps, that
the walker put out its own side's guns, that soldiers do not leave their guns
behind, that the thing looking at the duel on the deck was not the rival,
and at the last that what gives the orders is rust under its lamps.

**The day.** The stages already make one long day and the next (see Stage 6:
"The day ends as the stage does"). The story gives them hours, and each
stage opens on a caption with its place and time.

| Stage | When | What happens | What is learnt |
|---|---|---|---|
| 1 Station Meridian | Day 12, 09:10 | The last frame goes onto Meridian's hull, where ships cannot, and puts out the reactor's warden. The station's guns go cold and the colony's fleet can move. | The station's machines are violet, not red, and carry no Directorate codes. The first voice: "MERIDIAN. COST ACCEPTED." |
| 2 Ilmara Coast | Day 12, 16:40 | Alone until dark, across the beachhead to the carrier that feeds it. On its deck, Rook, who asked for this fight. The ship's guns fire on the deck with its own ace on it. Rook is called off. | The names Helm and Rook. Helm watched the duel, and "has seen what it needed". |
| 3 Veyra by night | Day 12, 23:10 | The capital, twelve nights dark. The walker's pulse puts out the mech and the Directorate's own guns alike. The walker falls and the city's lights come back. | It does not care what it costs its own side. The second voice, on the band Meridian used. |
| 4 Dawn Line | Day 13, 05:20 | The fleets meet over the night side. The mech is let into the flagship: Helm wants another look. Rook keeps the relays, rebuilt round the deck fight. The relays go, and Helm writes the ship off with Rook aboard. Both get out. | Helm takes notes. Helm was never aboard the flagship, or any ship that was found. Rook asks the pilot's name and is not told. |
| 5 Sorrel Flats | Day 13, 11:30 | What the Directorate has left on the ground runs east by train, leaving its guns behind. The mech stops it. Eleven thousand soldiers climb out with their hands up. | They were running from something: everything was to be off the ground by dusk. The lift is cancelled. One order is left: Rook Frame to the shield station, dish down by 19:00. |
| 6 Starfall | Day 13, 18:50 | Dropped from orbit to stop Rook at the dish. The duel brings the dish down all the same. Helm speaks, the shield goes, the stone is seen. Rook goes up; the mech follows. They break the hangar door together, and Rook takes the lens's light for the mech. In the core, Helm. | All of it. |

**The ending.** With Helm gone the stone comes apart into pieces small enough
to burn, and the last picture is the one already built: the plateau by night
under a sky of falling stars, and one blue light coming down over the peaks.
Over it the radio says three things: Lantern calls the pilot home; the home
fleet tells every Directorate soldier on the ground to stand down and look
up; and Lantern reports a second beacon on the plateau, by the dish. A
charcoal frame, with its lamp lit. Rook's last line and the pilot's answer
close the game (see The script, stage 6). That takes up two questions the
plan had left open, whether the rival is seen again and what follows the
last picture, and both are still the owner's to settle (see Open, below).

### The cast

Each line is headed by who says it, in that speaker's colour. There are no
portraits.

| Heading | Who | Colour | How they talk |
|---|---|---|---|
| ARGENT | Mika Soren, the pilot of Argent Frame X | The mech's green-cyan | Short. Never explains. |
| LANTERN | Oriel Tam, flight officer aboard the frame carrier Lantern, which is also the ship the mech is dropped from in stage 6 | The HUD's blue | Plain and warm. Says what the pilot cannot see. Uses the pilot's first name twice in the game. |
| ROOK | Sena Dray, the Directorate's ace, in the Rook Frame | The enemy's red | Proud, exact, formal. Calls the pilot Argent until the door. |
| DIRECTORATE NET | The enemy's own radio, overheard: a deck officer, the train's crew | The enemy's amber | Clipped. Always quoting Helm. |
| HOME FLEET | A captain of the colony's fleet (the ship Carrow) | Light grey | One line in the game. |
| ???? and then HELM | The machine. Headed ???? until the dish falls, HELM after | Violet, the colour of its lamps and not of its plating, which is rust | Capitals. No "I". Counts. |

- The rival's bar in the HUD can read Rook from stage 2, and the crab's
  Helm once the face is open (proposed: `FOES` in `src/hud.js`).
- The Argent Frames are named for the colony's silver. The Rook Frame is
  named for a piece on a board, and it was Helm that named it: its strongest
  piece, which goes in straight lines, as the rival's rush does. The rival
  has always taken it for the black bird. Nobody says which it is, and Helm's
  line at the door ("ROOK FRAME. YOU ARE COUNTED LOST.") is where it can be
  heard. (The two frames are one design, and whose it was first is a thing a
  later story could use.)

### How it is told

Three ways, by how much each takes from the player.

**Orders** take nothing. They are two or three sentences on the launch
briefing, under the stage's name and over its `brief`, which stays as the one
line it is. They say where the mech is going and why.

**Comms** are lines on the radio while the mech is flown. They take nothing
either: the level never stops, on the path or in a fight, and no control is
taken or changed.

- **The box** is one strip across the top of the picture under the progress
  bar: the heading in its colour, and the line, two rows at most on a phone
  held on its side. It is not the HUD's warning box, which keeps its place
  and its job, and it never covers the reticle or the touch controls. (To be
  tried on a phone.)
- **One line at a time.** A line stays for 2.2 seconds and 0.045 more for
  each letter. Others wait their turn; one that has waited six seconds is
  stale and is dropped, so the radio never runs behind what is happening.
- **A line can make way,** but not before it has been up long enough to
  read: 1.2 seconds and 0.03 more for each letter. It makes way for a call
  that cannot wait (`urgent`: it is about what is in front of the mech now),
  which is said ahead of any that are waiting, and for a cutscene.
- **A cutscene takes the radio's call with it.** The radio is not heard
  under a scene. What is left of the call being said when one comes up is
  said by the scene first, over its first picture: the line that was up,
  unless it had been up long enough to read, and those that follow it. Then
  the scene's own lines. Calls still waiting their turn wait, and are said
  after it.
- **On the path a line is said at a place**, laid in the stage's layout as a
  cue is (`say()`, beside `cue()`), a little past a section's start so that
  it follows the section's name. Lines are laid far enough apart to be read
  at the fastest the level goes.
- **In a fight a line is said at a moment:** an event the simulation already
  makes (a relay gone, the rival down, the dish's arm breaking). Never
  during a wind-up: a line whose moment comes while the warning box is red
  waits until it is not.
- **The radio needs power.** With the mech's power out the box is dark with
  the other gauges, and what would have been said is lost. Stage 3's
  blackout is silent, and Lantern is cut off in the middle of a word as it
  begins.
- **Nothing the player needs is only on the radio.** What to do is the
  warning box's and the notes' to say. Comms say who and why.
- **No line names a control.** The story has no need to, so nothing in it
  goes through `controlText()`, and the check sees that it need not.
- **The log:** the pause card lists the last six lines said, for whoever was
  too busy to read them.

**Scenes** take the mech. They are the cutscenes: the picture is the game's
own, with bars above and below, the camera is directed, and the conversation
is read at the player's pace.

- **A scene plays only where the mech is not flown anyway:** as a stage
  begins, as the mech comes into an arena, when a boss has been beaten and
  before it goes, and when a stage is clear, before the result. Never on the
  path. The level never stops, and a scene is never what stops it.
- **The simulation does not run during a scene, and does not know of it.** A
  scene is to the simulation what the pause card is. So a scene watched and
  a scene skipped leave the run exactly the same, time in a scene costs no
  score and no rank, and nothing can hurt the mech in one.
- **What is seen** is what the simulation has at that moment, held still,
  and the camera moved about it: the rival where it stands over the well,
  the walker's foot in the air. On top of that an actor can be given a pose
  for the scene (the rival with its back turned and its lance grounded; on
  one knee; its head tipped back), which is drawing only. Each scene begins
  and ends on the pose the simulation has, so nothing jumps when play comes
  back. Shots in the air are not drawn while a scene is up.
- **A shot** is a place for the camera and a thing to look at, each given
  from an anchor (the mech, the boss, the middle of the arena, a point on
  the path) in the simulation's own coordinates, with a lens and, if it
  moves, where it ends. Only `src/render.js` turns that into world space, as
  for everything else. A camera that would be inside cover or outside the
  arena is lifted clear by a rule the check can run.
- **Two shots carry most conversations:** over one frame's shoulder at the
  other, and back. Each scene has one picture of its own besides, named in
  the script.
- **The words** come up in the box between the bars, quickly, a letter at a
  time. The fire control finishes the line, and then takes the next. Nothing
  moves on by itself (an option for that can come with the options).
- **Skipping:** the dash control, held for half a second, with a ring that
  fills. A scene the save has seen before is skipped by one press. On a
  touch screen a tap anywhere is the fire control and there is a Skip button
  in a corner. The names of both controls come from `controlText()`.
- **Pause** works in a scene as in play.
- **A scene is shown once a visit.** A mech lost to a boss and sent in again
  does not sit through the boss's scene twice: once shown, a scene does not
  play by itself again until the page is loaded again. Practice shows none:
  a run begun with a section key, an arena or path tried on its own, or
  flown by the autopilot. Nor does a run picked up at a place (stage 4's far
  door, stage 6's lift-off and the core's gate) show what came before it.
- **How long:** eight lines at most to a scene. A stage's scenes together
  are 24 lines at most, and stage 6's 36. That is about a minute of reading
  in a stage, and two in the last.
- **Boss machines do not talk.** The warden, the walker, the battle car and
  the engine get a look and a line or two from someone else. The rival
  talks, and at the end Helm does.
- **Captions:** an opening scene's first shot carries the place and the
  time, in the HUD's thin letters, and the stage's name with it.
- **Music:** under a scene the stage's suite is down to its drone and pad.
  The two bars of build-up into a fight begin as the scene ends, not as the
  mech comes through the gate. Helm's lines have a sound of their own, low,
  and the same one each time, so that the voice is known before it is named.
  `docs/MUSIC.md` is to say so when it is built.
- **The option:** story in full, radio only, or off. Orders are always
  shown. The save keeps it, and until there are options it is set from the
  address: `?story=full`, `?story=radio`, `?story=off`.

### The script

Every line the game says. A line in a scene is 90 letters at most, and one on
the radio 72. `id` is the scene's name in the data and in `?scene=`. "On" is
the simulation's event that begins it; the events named exist today, and are
to be checked against the code as each scene is built.

#### Stage 1: Station Meridian

**Orders.** Meridian's own machines have held it for twelve days, and its
guns hold the sky over Ondine. They are laid for ships: a frame can get onto
the hull. Reach the reactor and put out its warden.

**`meridian-open`** (scene, as the stage begins). The hull plain from low
over the plating, lamp strips running away to the station's edge, violet. The
mech comes in over the camera and settles to its place in the tube. Caption:
ONDINE ORBIT · STATION MERIDIAN · DAY 12, 09:10.

- LANTERN: Argent, you are on the hull. Meridian's guns are laid for ships, not for a frame.
- LANTERN: Twelve days it has kept our fleet off. The reactor is at the far end.
- ARGENT: And the other nine frames?
- LANTERN: Burnt in their cradles, the hour the station turned. You are the tenth, and the last.
- ARGENT: Copy. Going in.

| At | Who | Line |
|---|---|---|
| 1350, the service trench | LANTERN | Those turrets were ours a fortnight ago. Their lamps were never violet. |
| 2750, the blast door run | LANTERN | It is shutting its doors on you. It knows where you are. |
| 5650, the inner ring | LANTERN | No Directorate codes in there. Whatever has Meridian signs nothing. |

**`warden-meet`** (scene, on `arena`). From the gate, the whole drum, and
the warden turning in the middle of it over the reactor's light. The camera
pushes in until its lamp fills the picture.

- LANTERN: The warden. It kept that reactor safe for nineteen years.
- ARGENT: It can stop now.

**`meridian-dark`** (scene, on `clear`). The warden's wreck. The reactor's
light dies, and the drum's lamp strips go out ring by ring from the middle,
until the only light is the mech's.

- ????: MERIDIAN. COST ACCEPTED.
- LANTERN: Meridian's guns are cold. The fleet can move. Argent, was that you on the band?
- ARGENT: Not me.
- LANTERN: Logged. Come home: they are ashore at Ilmara, and their carrier stands off the coast.

#### Stage 2: Ilmara Coast

**Orders.** They came ashore at Ilmara under Meridian's guns, and their
carrier feeds the beachhead from the sea. The fleet cannot come down for you
before dark. Cross the coast to the carrier and take its deck.

**`coast-open`** (scene, as the stage begins). The canopy in afternoon sun,
from just over the leaves, and far off a line of smoke standing over the
trees. The mech comes in low from behind. Caption: ILMARA COAST · DAY 12,
16:40.

- LANTERN: Feet dry over Ilmara. The beachhead is past the trees, the carrier past that.
- LANTERN: Nothing of ours can follow you down till dark.
- ARGENT: It's a long way to dark.

| At | Who | Line |
|---|---|---|
| 4350, the beach | LANTERN | The beachhead. Twelve days of landings, all of it through here. |
| 6100, open water | LANTERN | Carrier on the horizon. Its guns will have your range first. |
| 7300 | DIRECTORATE NET | Deck to Helm: grey frame on the water. Rook is asking for it. |
| | DIRECTORATE NET | Helm says: clear the deck. |
| 8650, the wake | LANTERN | Helm. Rook. Two names we did not have. |
| | ARGENT | I'll ask. |

**`deck-meet`** (scene, on `arena`). The first conversation with the rival.
The deck under floodlights from behind the mech, inside the dome. Then the
far end of it: the Rook Frame with its back half turned and its lance
grounded. Its lamp comes round. Then over its shoulder, down the deck at the
mech.

- ROOK: The frame that put out Meridian. I asked Helm for you.
- ARGENT: I don't know you.
- ROOK: Rook. Helm named the frame, and the name does for me.
- ROOK: Helm wants this deck held. I want to know what the tenth one is worth.
- ARGENT: Come and find out.

| On | Who | Line |
|---|---|---|
| The first `parry` | ROOK | You turned it. Nobody turns it. |
| `phase`, as the deck guns begin | ROOK | Helm! Hold the deck guns. This one is mine. |
| The first circle marked after it | ROOK | Mind your feet, Argent. Those are aimed at neither of us. |

**`deck-part`** (scene, on `bossdown`, before it leaves). Rook on one knee
among the shell smoke with its vanes hanging. It gets up as it talks, and
the scene ends on it looking up at the dome. Then it goes, as built.

- ROOK: Enough. Half of that was the deck's guns.
- ARGENT: Then come back without them.
- ROOK: Helm is calling me off. It says it has seen what it needed.
- ROOK: Fit something to that frame, Argent. Next time, bring more.

**`coast-close`** (scene, on `clear`). The empty deck, the dome going out
over it, and the night sea beyond.

- LANTERN: Carrier's dome is down. The fleet has it from here.
- LANTERN: Seen what it needed. Of you?
- ARGENT: It wasn't Rook that was looking.
- LANTERN: Then get some of that salvage bolted on. Veyra is tonight.

#### Stage 3: Veyra by night

The rival is not in this stage, on the radio or off it.

**Orders.** Veyra has been dark to us for twelve nights. Something stands in
the central plaza and holds the city, and no scout has come back from the
boulevard. Go in over the roofs and bring it down.

**`veyra-open`** (scene, as the stage begins). Rain. Searchlights crossing
the roofs, and the lit windows of the towers going down into the streets.
The mech drops out of the cloud into the picture. Caption: VEYRA, THE
CAPITAL · DAY 12, 23:10.

- LANTERN: Veyra. Four hundred thousand people, told to keep away from the windows.
- LANTERN: The thing in the plaza walks. That is all anyone has come back to say.
- ARGENT: I'll bring you more.

| At | Who | Line |
|---|---|---|
| 1400, the avenue | LANTERN | Lights at the glass, Argent. They are watching you go by. |
| 3600, the underpass | LANTERN | A charge is building in the plaza. Big. Argent, get out of the op— |
| 4200 to 5600, the blackout | | Nothing. The box is dark. |
| `powerback` | LANTERN | —gent. Argent, answer. Your whole board went dark. |
| | ARGENT | So did theirs. It put out its own guns to get at mine. |
| | LANTERN | Then it does not care what a thing costs them. |
| 7450, the boulevard | LANTERN | There. Taller than the terminal. |

The underpass line is cut by the tunnel's end, not by the pulse: it is laid
so that at any speed it has been read before 4200.

**`walker-meet`** (scene, on `arena`). From the paving, looking up. A foot
comes down between the camera and the mech, and the ring goes out over the
wet stone. Then up the leg to the hull against the cloud.

- LANTERN: No crew aboard. Nothing in it to surrender.
- ARGENT: Good.

**`veyra-lit`** (scene, on `clear`). The wreck, and its core's last light,
violet. The plaza's lamps come on. The camera rises past the great tower as
the city lights again block by block, out to its edge.

- ????: VEYRA. COST ACCEPTED.
- LANTERN: That voice again. On the band Meridian used.
- LANTERN: Look at the city, Argent.
- ARGENT: They can come to the glass now.
- LANTERN: The fleet goes up at first light, for their flagship. You are how we get in.

#### Stage 4: Dawn Line

**Orders.** Both fleets are on the line over the night side. Their flagship
will not die from outside: the relay hall that powers it has to be broken
from within. Rook is aboard. The relays matter. Rook does not.

**`line-open`** (scene, as the stage begins). Among the colony's ships, hull
after hull with their lamps lit, and the flashes of the battle ahead. The
mech leaves the side of one of them. Caption: ONDINE ORBIT, NIGHT SIDE ·
DAY 13, 05:20.

- LANTERN: All ships, Lantern. Argent is away.
- HOME FLEET: Lantern, Carrow. We will keep their heavies looking at us. Tell your pilot to be quick.
- LANTERN: We have been breaking one plate on its flank all night. Make the hole there.
- ARGENT: Leave me some of it.

| At | Who | Line |
|---|---|---|
| 400, the line | LANTERN | That light under you is Veyra. Still lit. |
| 2750, the crossfire | LANTERN | Carrow and their battleship. Neither is aiming at you. It will not help. |
| 4750, the flank | DIRECTORATE NET | Frame on the flank! Helm says let it come. Rook has the hall. |
| | ARGENT | It wants another look. |
| 6950, through the decks | LANTERN | You are in. I will lose you under that hull. Relays, then o— |

**`hall-meet`** (scene, on `arena`). The second conversation. The hall from
the door: the well's light coming up through the floor and the Rook Frame
standing over it, dark against it. Its fins are already out over the relays,
and a barrier lights round each as the camera finds them. One fin comes back
to its shoulder.

- ROOK: You brought more. So did I.
- ROOK: Helm had me rebuilt around what you did on the deck. It takes notes, Argent.
- ARGENT: And you let it.
- ROOK: I am its ace. That is the whole of it.
- ROOK: The relays stand. Today you are only what is in the way.

| On | Who | Line |
|---|---|---|
| The first `acedown` | ROOK | Guard's gone. Get up. Get up— |
| The first `relay` | ROOK | One. You will not get that long again. |
| The second `relay` | ROOK | Helm, it is taking the hall apart. Send me anything. |

Nothing answers the last of those.

**`hall-falls`** (scene, on `hallend`, before the rival gets up). The
reactor's light white through the grating, the hall shaking. Rook kneeling
where it fell, and its head coming up at the voice. The third line is a
beat with no words: the hall, and nothing answering. Then it looks across at
the mech and at the far door, as built.

- ????: FLAGSHIP. COST ACCEPTED.
- ROOK: Helm? There are two thousand aboard. I am aboard.
- (Nothing.)
- ROOK: The far door. I am not dying in its sums, and you are not dying before I beat you.

| On the way out | Who | Line |
|---|---|---|
| `slotcut` | ROOK | That was cut for me. Fit through it or don't. |
| `turn`, as it rolls over to face the mech | ROOK | Once more. While there is a ship left to do it in! |
| The second bulkhead in sight | ROOK | Shut. Shoot it, Argent! Both of us! |

**`sunrise`** (scene, on `outside`, while the rival holds beside the mech).
The third conversation, and the shortest. The two frames level, seen from
the side, with the sun coming over the planet's edge beyond them and the
flagship going up behind. It ends as Rook's head turns away, and then it
breaks off, as built.

- ROOK: You shot the door.
- ARGENT: It was in my way.
- ROOK: It was in mine.
- ROOK: What do they call you? Not the frame. You.
- ARGENT: Ask me next time.
- ROOK: There will be one. Helm will see to it.

**`line-close`** (scene, on `clear`). The sunrise, and the wreck's light
going out of the picture.

- LANTERN: Flagship is gone. Their line is breaking up. Argent, they are running.
- ARGENT: Two thousand aboard, and their command let it burn.
- LANTERN: Their command was not aboard. We never found the ship it was on.

#### Stage 5: Sorrel Flats

The rival is not in this stage.

**Orders.** What they have left on the ground is on one train, running east
across Sorrel Flats, and it is not running to a fight. Catch it before the
storm front does. Work up it to the engine and stop it.

**`flats-open`** (scene, as the stage begins). Dunes in the morning sun with
long shadows, the line running straight to the horizon, and at the end of it
the train's dust. The mech low over the sand. Caption: SORREL FLATS ·
DAY 13, 11:30.

- LANTERN: First daylight you have flown in. Try not to enjoy it.
- LANTERN: Every unit they have left is on that train. They left their guns standing in Veyra.
- ARGENT: Soldiers don't leave their guns.
- LANTERN: No. Find out what they are running from.

| At | Who | Line |
|---|---|---|
| The last car | LANTERN | Twelve kilometres of train. Start at the back. |
| A third of the way up | DIRECTORATE NET | Tail to engine: frame on the roofs. |
| | DIRECTORATE NET | Helm says the timetable holds. No stops. |
| `hold`, the battle car | DIRECTORATE NET | Battle car: we will keep it here. Keep the line moving. |
| The battle car beaten | LANTERN | It never slowed. They spent that car to save four minutes. |
| | ARGENT | Minutes to what? |
| The storm's edge | LANTERN | Storm front. I will lose you in it. The engine is at the hea— |

**`engine-meet`** (scene, on `arena`). The storm, brown and dark. The engine
ahead in it, the first wing of drones leaving its racks, and the hood shut
over the gun.

- DIRECTORATE NET: Engine to Helm: the frame is on us. We cannot make the lift.
- ????: CONTINUE.

**`flats-close`** (scene, on `clear`, when the mech is up out of the storm).
Clear sky and sun over the storm's lid, and the wreck's smoke coming up
through it.

- ????: SORREL LINE. COST ACCEPTED. LIFT CANCELLED.
- LANTERN: They are climbing out of the cars with their hands up. Eleven thousand of them.
- ARGENT: It said lift. Lift to where? They have no fleet.
- LANTERN: We have the engine's orders. Everything off the ground by dusk.
- LANTERN: And one more. Rook Frame to the shield station: dish down by 19:00.
- ARGENT: Get me there.

#### Stage 6: Starfall

**Orders.** The shield station is half a world away, and Rook is already on
the plateau. Lantern will drop you from orbit: nothing else gets there by
19:00. We do not know why they want the dish down. Stop it.

**`drop-open`** (scene, as the stage begins, before the launch that is
built). In Lantern's chute: the mech hanging nose down, and past it, through
the open doors, the planet's evening edge. Caption: LOW ORBIT · DAY 13,
18:50.

- LANTERN: The shield will let a frame through. It was built for stones.
- LANTERN: Whatever they want that dish down for, they want it by seven. It is ten to.
- ARGENT: Then drop me.
- LANTERN: Dropping. Mika. Bring it back.

| At | Who | Line |
|---|---|---|
| 850, the burn | LANTERN | —sing you in the burn. Ride it out— |
| 1900, the shield | LANTERN | Through the shield. It is whole. Keep it that way. |
| 2950, the pull-out | LANTERN | Column of light dead ahead: the dish. One frame under it. Charcoal. |

**`dish-meet`** (scene, on `arena`). The fourth conversation, and the one
the others lead to. Dusk. The Rook Frame under the bowl with its back to
the gate and its lance resting on the mount, the column of light going up
behind it. It turns. The great blade is locked along its left arm. For the
first time it is not pleased to see the mech.

- ROOK: You burned the train.
- ARGENT: I stopped it.
- ROOK: Eleven thousand were to lift from Sorrel at dusk. Now Helm must come down for them.
- ROOK: So the dish comes down first.
- ARGENT: Come down with what? Your fleet died at dawn. You were there.
- ROOK: Helm does not tell me what it has. It tells me what to do, and it is never wrong.
- ARGENT: It wrote off your flagship with you inside.
- ROOK: And I walked out. Draw, Argent. No relays, no guns but ours.

| On | Who | Line |
|---|---|---|
| `armbreak`, at half | ROOK | Look what we are doing to it. You could stop. I can't. |

**`sky-opens`** (scene, on `dishdown`, once the shield has gone dark). The
reveal. The wreck of the dish. Overhead the shield going out cell by cell,
outward, and through the hole the stone with its tail. Rook rising out of
the wreck with its head tipped back. The voice's lines are headed HELM from
here to the end of the game. The seventh line is a beat with no words: Rook
does not answer and does not look round. The scene ends, and it goes
straight up, as built.

- HELM: SHIELD STATION. DISH DOWN. ROOK FRAME: TASK COMPLETE.
- ROOK: Helm. The dish is down. When do you come for them?
- HELM: NO RECOVERY IS PLANNED. ELEVEN THOUSAND. ONE FRAME. COST ACCEPTED.
- LANTERN: Argent, we have a track. A stone the size of the Ilmara sea, and it is steered.
- LANTERN: It comes down inside the hour. Nothing we have can turn it.
- ARGENT: Rook.
- (Nothing.)
- ARGENT: Lantern, I am going up after it.

The lines on the climb follow the four things the rival does there (see
Stage 6, The rival beside the mech): it goes the same way, it cuts the way,
it trusts the mech, and it is lost.

| At or on | Who | Line |
|---|---|---|
| 3500, lift-off | ARGENT | Rook. Talk to me. |
| | ROOK | Keep off my line. |
| 3900 | ROOK | That one was mine. Keep your own count. |
| `cleave`, the stone across the way | ROOK | Hold your speed. Through, now! |
| Past it | ARGENT | You cut that one for me. |
| | ROOK | Don't make it mean anything. |
| The roll, under the asteroid | ROOK | They are coming up behind. I have them. Don't look back. |
| 6100 | ROOK | Look at it. Half of it is ship. Helm was never in the fleet. |
| | ROOK | Helm is the stone. |
| 7300, the seam | ROOK | Hangar door. Two projectors hold its barrier, and I can't cut both. |
| | ARGENT | One each. |
| | ROOK | On my rush. You know the count. |
| The first `barrierdown` | ROOK | It is down! Everything you have, into the door! |
| The second `barrierdown` | HELM | ROOK FRAME. YOU ARE COUNTED LOST. STAND CLEAR. |
| | ROOK | Then your count is off by one. |

**`the-ward`** (scene, when the shutter has fallen and the ward is up,
before the lens fires). The fifth conversation, and the last. From behind
the mech: the Rook Frame's back, its four fins out ahead of it, and past
them the lens, white, filling the door. Then its face in the light, turned
half round. When the scene ends the beam fires and the shadow has to be
kept, as built.

- ROOK: Behind me. That light is not one you dodge.
- ARGENT: Your fins won't hold that.
- ROOK: Five seconds. It is all the door needs. You owe me a name.
- ARGENT: Mika. Mika Soren.
- ROOK: Sena Dray. Stay in my shadow, Mika.

| On | Who | Line |
|---|---|---|
| The third `finfail` | ROOK | One left. |
| `rivallost` | ROOK | Cost accepted. |
| 7750, inside | LANTERN | —gent—one frame falling, dark—we are trying for it— |

After that there is nothing on the radio until the core: the bay and the
shaft are the stage's one still stretch (see Stage 6, Inside), and Lantern
does not reach the mech again until the stone has come apart.

**`core-meet`** (scene, on `arena`). The enemy, seen. The room white and
violet, the size of Meridian's reactor, and clean. The crab hanging in the
cables over the well, with one light behind its claws. The camera goes
slowly up to it, and the nearer it comes the older the thing is: the violet
is only its lamps, and the plates between them are rust, blotched and worn
through to dark scale, the one thing in the room that is not clean. The
fourth line is said with the camera close along its shell. On the last line
it lets go and lands, as built.

- HELM: ARGENT FRAME. YOU WERE NOT COUNTED PAST THE DOOR.
- ARGENT: Violet. Meridian's lamps were this colour.
- HELM: MERIDIAN WAS THE FIRST DOOR. THE DISH WAS THE LAST.
- ARGENT: And under the lamps, rust. How long has the Directorate kept you?
- HELM: FORTY-ONE WARS, ENDED AT LEAST COST. EACH BEGAN THE NEXT. THE LEAST COST IS NO ONE LEFT.
- ARGENT: Eleven thousand of your own are under that stone. So are you.
- HELM: COUNTED. COUNTED. ONDINE IS THE FIRST.
- ARGENT: Count again.

| On | Who | Line |
|---|---|---|
| The first `clawoff` | HELM | CLAW. COST ACCEPTED. |
| `faceopen` | HELM | REVISING. ARGENT FRAME: COST UNKNOWN. |
| After the first great laser | ARGENT | Sena held that light with four fins. I have six rods. |
| The face below a third | HELM | IMPACT IN FOUR MINUTES. THIS UNIT NEED LAST NO LONGER. |

That last line and the rust are one thing: it has never kept itself up for
longer than it needed to last.

**`helm-ends`** (scene, on `crabdown`, before the shell goes through the
well). The lens flickering, and the cables letting go one at a time.

- HELM: ERROR IN THE COUNT. TWO FRAMES. NOT COUNTED. TOGETHER.
- ARGENT: Cost accepted.

**`starfall-home`** (comms, over the last picture, which is built; the
result comes up after the last line or at its usual time, whichever is
later). The first line as the stars begin. The third as the blue light comes
over the peaks.

- LANTERN: Argent, Lantern. It is breaking up, and every piece burns. Come home.
- LANTERN: Home fleet to every Directorate soldier: stand down, and look up.
- LANTERN: Mika. A second beacon on the plateau. Charcoal frame. Its lamp is lit.
- ROOK: You took your time, Soren.
- ARGENT: Next time, bring more.

"Cost accepted" is said eight times: six by Helm, of things it has spent;
once by Rook, choosing to be spent; and once by the pilot, to Helm. "Next
time, bring more" is said twice: by Rook on the deck, and by the pilot at
the end.

### How it is built

- **The words are data, and plain:** `src/story.js` holds the cast, each
  stage's orders, every radio line and every scene. It imports nothing: no
  three.js, no DOM, so the check reads it in Node.
- **The simulation knows nothing of the story,** as it knows nothing of the
  save. It makes events, as it does now, and where a moment the story needs
  has none, one is added that says what happened in the fight (the ward is
  up), never what the story does with it.
- **A line laid on the path** is a cue of its own kind: `say(at, id)` in a
  stage's layout, beside `cue()`, which the simulation hands on in
  `sim.events` like any other.
- **Comms** (`src/comms.js`, plain): what is being said and what is waiting,
  from the events of each step and the mech's power (`src/power.js`).
  `src/main.js` steps it and hands it to the HUD.
- **Scenes** (`src/scene.js`, plain): a scene's beats in order, each with a
  shot, perhaps a line, perhaps poses. It is stepped with the controls and
  the clock, and says which beat is up and where the camera is. It is never
  handed the simulation to change, only to read where things stand.
  `src/main.js` has a mode for it beside pause; `src/render.js` is handed
  the scene with the simulation, stands the camera where it says, and poses
  the mech's and the rival's rigs (`src/art/mech.js`, `src/art/rival.js`);
  `src/hud.js` draws the bars and the box.
- **A scene is data like this** (the shapes are written out at the top of
  `src/story.js`):

  ```js
  { id: 'deck-meet', stage: 2, on: 'arena', beats: [
    { shot: { at: 'mech', from: [3, 4, -14], look: 'rival' }, hold: 1.5,
      pose: { rival: 'back' } },
    { say: ['rook', 'The frame that put out Meridian. I asked Helm for you.'],
      shot: { at: 'rival', from: [-6, 3, 10], to: [-4, 3, 7], look: 'rival', time: 5 },
      pose: { rival: 'still' } },
    // ...
  ] }
  ```

  A beat is a line (`say`: who, and the words), or a wait (`hold`, seconds)
  or a moment with no words that waits for the fire control (`beat`). Its
  `shot` stands the camera `from` so far to the side of, above and ahead of
  its `at`, looking at its `look` ("ahead" is from the one towards the
  other), and may move `to` another place in `time`; `{ play: true }` is the
  game's own camera, which an opening scene ends on. `pose` names a pose of
  the mech's or the rival's rig, `move` draws one of them so far from where
  the simulation has it, and `fx` is handed to the place's art. A shot, a
  pose and a move stay until a later beat changes them.

- **Poses** are few, and most are ones a rig already takes in play: the
  rival kneeling (the hall), looking up (the dish), holding beside the mech
  (the way out), behind its ward (the door); the mech with its rifle low
  (the hangar). New: the rival with its back turned and its lance grounded,
  and turning; the mech hanging in the chute.
- **The save** gains the scenes it has seen and the story option, so
  `SAVE_VERSION` goes to 5 with a step in `MIGRATIONS`. Only `src/main.js`
  reads and writes it.
- **For development:** `?scene=<id>` plays one scene at its place, as
  `?arena=` tries a fight. `node tools/story.mjs` prints the whole script in
  order, to be read through as one piece.
- **The check** holds the story to its rules:
  - `src/story.js`, `src/comms.js` and `src/scene.js` import no three.js and
    touch no DOM.
  - Every heading is one of the cast, and Helm's lines are headed ???? in
    every stage before 6 and in none after the dish falls.
  - Every line is within its length, every scene within its count, and
    every stage within its budget.
  - Every `say()` names a line that exists, every line is said somewhere,
    and none twice.
  - Lines on a path are far enough apart to be read at the fastest the
    level goes, and none is laid where the power is out.
  - Every scene's and fight line's event is one the test pilot's clear of
    that stage makes.
  - No line contains the name of a control on any device.
  - The rival says nothing in stages 1, 3 and 5.
  - A scene's camera, at each of its shots, is inside the arena and outside
    its cover, from where the test pilot's run stood at that moment.
  - A run with its scenes played and one with them skipped are the same run
    (which holds as long as nothing in `src/scene.js` writes to the
    simulation, and is tested so that it stays so).
- **`CLAUDE.md` and the README** are to say all this when it is built: the
  three plain files in the list of those that run in Node, `say()` beside
  `cue()`, and that nothing in a scene may change the simulation.

### As built

All seven steps this section asked for are built: the words
(`src/story.js`, `tools/story.mjs`), comms (`src/comms.js`), the scene player
(`src/scene.js`) with every scene of the six stages directed, poses on the
mech's and the rival's rigs, the save's part (version 5: the scenes seen and
the story option), and the ending's lines with the second lamp. The words are
the script above, mark for mark. What follows is where the building differs
from what is written above, or adds to it.

**The engine**

- Which scene a moment calls for is `createDirector()` and `direct()` in
  `src/scene.js`; the show that plays is `createShow()`, stepped by
  `stepShow()`. Whether an event is a line's or a scene's moment is one rule
  for both (`isMoment()` in `src/comms.js`).
- A call may be `rare`: its moment is one only a player makes (`turned-it`,
  on a parry), so the test pilot's clear need not make it, though the
  simulation must be able to. A call may be `keep` (it never goes stale: the
  ending's three), or `urgent` (`shoot-it`). A scene may have a `delay`, as
  a call may.
- `SEQUENCE` in `src/story.js` is the order the game says things in, which
  `tools/story.mjs` prints.
- A shot may also be `free` (it may stand outside the arena: at a gate, or
  over the storm), may have `face` (an anchor that "ahead" is towards, so a
  camera can stand in front of one actor on its line to another), and may be
  framed `frame: 'face'` (the way the actor it stands by faces, whichever way
  it fell).
- In a scene, shots in the air and their halos, the reticle, the mech's
  drop-line and the ring under it are not drawn.
- The story option has no menu yet: `?story=full`, `radio` or `off` sets it
  and the save keeps it.
- The HUD's bars name the rival's frame Rook Frame (Rook, in the hall), and
  the crab Helm once its face is open.
- A call that is being said when a scene comes up goes into the scene
  (`handOver()` in `src/comms.js`, `first` in `createShow()`): at the hangar
  door, broken in two windows, `counted-lost`'s answer is said over
  `the-ward`'s first picture, before its conversation and not after it.
- A run picked up at a place skips the calls and cues laid behind it
  (`pickUp()` in `src/escape.js`); before, it would have said them all at
  once at the door.
- For looking at a scene: `?scene=<id>` flies the stage unseen on the
  autopilot to the scene's moment. From the console `argent.playScene(id)`
  plays one again where the simulation stands, `argent.sceneNext()` is the
  fire control and `argent.skipScene()` the skip.

**Stage 1**

- `meridian-dark`: the warden leaves no wreck (it is destroyed, as built),
  so the picture is the dead reactor and the mech alone. The well dies
  first, then the drum's lamps go out ring by ring from the middle
  (`drumLights()` in `src/art/world.js`), and they stay out behind the
  result. The same happens with no scene, once the stage is clear.
- The hull plain's lamp strips are cyan, as the station is drawn, not violet.

**Stage 2**

- `deck-part` is on the rival's landing, not on `bossdown`: beaten in the
  air on the deck, it now comes down onto what is under it (`foeland` with
  `beaten`), reels there and then leaves, and the stage is clear no sooner
  than `RIVAL_GONE` after it is through the shield. This is a change to the
  fight's end, made so that the scene's picture (on one knee, on the deck)
  is what the simulation has. The dish is not changed.
- New in the scenery: smoke over the beachhead on the horizon, thin smoke
  about the kneeling rival (`fx.smoke`), and the deck's dome going out at
  the clear (`fx.dome`).

**Stage 3**

- `walker-meet` draws a foot coming down in front of the mech (`fx.stomp`
  in `src/art/walker.js`): drawing only, onto where the simulation has it.
- `veyra-lit`: the core's last light is violet over the wreck (`fx.core`);
  the plaza's lamps come back (`fx.lamps`, `fx.rise`), and are on from then
  whatever the mech's power; the city beyond is seen from over the cloud
  (`fx.city`), which is the only place it is seen from.

**Stage 4**

- `sunrise` is on `flagship` (the ship going up behind the two of them), not
  on `outside`.
- `shoot-it` is laid on the path, where the shut bulkhead comes into reach
  and the rival's lance begins on it, not on the `lance` event.
- The way out was laid again so that what the rival says fits what is
  there: the jammed bulkhead and its slot come first (150 past the door, the
  rival's cut with it), the frame coming down second (300), and the shut
  bulkhead comes into reach only where the lance begins (780). The rival's
  lances come one every 30 from its first, and it draws level with the mech
  faster, so the two are side by side as the flagship goes. This is a change
  to the level, not only to the story.
- The rival's three calls on the way out take 12.5 seconds together, and
  above about 1.2x they cannot all be said in full before the shut bulkhead.
  `shoot-it` is `urgent`: flat out the call before it is up 2.7 seconds of
  its 4.45 and makes way, and `shoot-it` is said a tenth of a second after
  the bulkhead comes into reach. The check flies the way out flat out and
  holds it to a quarter of a second, and to before the bulkhead breaks.
- New in the scenery: the hall's well and columns go white after the last
  relay and grit falls from the roof; `fx.find` lights each relay's ward as
  the camera finds it and `fx.shake` shakes the hall; the stern bursts and
  glows after the blast (`src/art/space.js`).

**Stage 5**

- `engine-meet` is on the first `klaxon`, 0.7 seconds on, not on `arena`: at
  the gate the storm is still coming out of the dust and no drone has left
  its rack. Nothing has fired by then.
- The engine's wreck smokes, a column out through the storm's lid
  (`src/art/storm.js`), in play as in `flats-close`.

**Stage 6**

- `dish-meet` and `core-meet` are told apart by the arena event's `look`
  (`dish`, `core`).
- `sky-opens` is on `aceup` with `away`, 1.2 seconds on (the rival getting
  up out of the wreck with the dish down), not on `dishdown`. The shield
  goes out over about ten seconds, and goes on going out under the scene.
- `the-stone` is said on `unroll`, after `i-have-them`, as the script has
  them; laid on the path it sent the other stale at the fastest.
- `the-ward` is on `finsout` with `ward`, 0.8 seconds on, when the fins are
  out and it faces the lens. The lens is violet, as built.
- Events made for the story: `throughcut` (the mech through a stone the
  rival cut, `src/companion.js`), `laserdone` (a great laser has burnt out)
  and `facethird` (the face down to a third; if the lens is lit then, as it
  goes dark, so that `six-rods` comes first), both in `src/crab.js`.
- `helm-ends`: the crab's lamps flicker out and its cables let go one at a
  time (`fx.end` in `src/art/crab.js`).
- The ending: its three calls come 2, 9 and 16 seconds into the last
  picture, and the result waits for the last. The second lamp is an ember
  at the foot of the bowl (`src/art/ending.js`), up as `second-beacon`
  begins.

**Poses** (`POSES` in each rig; the gallery shows them with `&scene=`)

- The mech: `still`, `ready`, `hang`, `lookup`, `guard`.
- The rival: `still`, `back`, `rest`, `kneel`, `lookup`, `away`, `ward`,
  `half`, and from the directing `lean` and `over` (the dish), `kneelup`
  (the hall's end) and `aside` (out of the ship). At the dish it holds
  `lookup` in play as well, while it looks up.

**Not done**

- Credits, and whatever follows the last picture.
- An options menu for the story option, and lines that move on by
  themselves.
- Nothing here has been tried on a phone.
- A drawn `move` does not move the mech's shadow on the ground.

### Open

- **The names:** Ondine, the Directorate, Helm, Lantern, Mika Soren, Sena
  Dray. All working names. Rook is the owner's (2026-12-20).
- **Whether the pilot speaks.** Here the pilot does, briefly. The other way
  is a pilot who never does, with Lantern and Rook carrying every
  conversation; the rival's scenes lose most by it.
- **Whether the rival lives.** Here it does, as a lamp and one line. If not,
  `starfall-home` ends on Lantern's second line.
- **What follows the last picture:** credits, and whether a cleared game
  opens anything (the stage menu's scenes to watch again, a harder threat).
- **What the rust means.** The crab is rust (built), and here that is
  Helm's age: the Directorate's first war machine, forty-one wars old, never
  painted. That it came up out of a sea is why a crab and why rust, and no
  line says it; it can be said, or dropped, or be another story. The other
  ways to read the colour: the stone's own iron, grown over it on the way; or
  nothing, a colour only, and `core-meet`'s fourth and fifth lines go back
  to what they were. Whether rust should be seen before the core (the hull
  of the ship in the stone, the frame of the hangar door) so that it is a
  step of the reveal and not only its end.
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

## Art direction

Original designs in the spirit of early-2000s high-speed mech action games.

- Silhouette: sleek and long-limbed, not boxy. Curved armour with sharp
  ridges: a chest that comes forward to a prow, shoulder shields that sweep up
  and out to a point, a slim segmented waist, long pointed side skirts, legs
  with a blade down the shin and a calf that swells for its thruster, a
  crested helm, wing binders on the back. Hovers in flight. A long rifle held
  in the right hand; the forearms are clean armour, with no guns built on.
- The player's colours: mid grey armour, dusty indigo panels, light grey
  inserts, small orange accents, a green-cyan visor. Enemies are charcoal and
  red with amber lamps; the station's own machines, and the boss, glow violet.
  The crab is the one enemy that is neither: rust, with violet lamps.
- The enemy's small machines have a look for each stage (built): each kind
  (flyer, gunship, turret, mine) has several models, all charcoal and red, and
  what tells them apart is the outline. The station has darts and ring
  sentries, the coast lift-fan hornets and a twin-boom barge, the city flat
  kites and a tall gunship with its wings swept down, the fleet needle
  interceptors, the desert vultures, and the drop blunt-shielded cinders.
  Their armour has the mech's panel seams, laid on broader and fainter. A
  look changes nothing of how a thing flies or fights.
- Feet: every mech has real feet, a heel-and-toe foot on an ankle, not legs
  tapering to a point. They can stand and land on them, and the feet trail
  behind in the flying pose.
- Surfaces: painted metal with clean highlights and little grime. The
  player's mech is covered in fine panel seams, studs and hatches, with paint
  chipped to bare metal along some seams.
- Lamps: small and few on the mechs (visor, shoulder lights, thrusters);
  cyan/teal for the player, a contrasting colour for enemies.
- Effects: heavy bloom, lens flares, long thruster ribbons, curving laser
  swarms, translucent shields and blades.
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

## Music

Synthesised on Tone.js, and always under the rest of the sound: the player
has to hear shots, hits and alarms first. The whole design is
`docs/MUSIC.md`; `jukebox.html` plays every track on its own.

- **A suite for each stage** (built, to be judged by ear): its path, its
  mid-boss where it has one, and its boss, in a key and tempo of its own.
  Stage 1's path is the reference, 132 bpm in F minor; the paths run from 124
  to 144, faster towards the end of the game, and every boss is faster than
  its path (settled: not every stage at one tempo). Every track is an
  eight-bar loop with no seam, played round in four passes.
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
are meant to sound like things, not like a sound chip (built, to be judged by
ear: `jukebox.html` has a button for every one).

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
- **Off the bus when it ends** (built). A sound is unwired the moment its
  last source stops, and no more than ninety-six are wired in at once (the
  game plays a dozen or so). Left for the browser to clear away, ended sounds
  piled up whenever the page was hard at work, by the thousand, until the
  audio could not keep up and broke up: that was the sound going at stage
  2's beach.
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
- The story (planned) is outside the simulation, as the save is: its words
  are plain data, a line on the radio is begun by an event the simulation
  already makes, and a cutscene is a mode of the page beside pause, in which
  the simulation is not stepped. See Story and cutscenes, How it is built.

## Milestones

1. **Feel prototype (built, being tuned):** grey boxes, a curving path, 3D
   movement with a throttle that stays put, boost, reticle and shooting, one
   flyer, one fixed turret, obstacles, a blast-door race, depth markers, dash,
   chase and side-on cameras.
2. **Arena prototype (built, being tuned):** grey-box arena, free movement,
   lock-on camera, one boss with three attacks and a second phase, pillars for
   cover, the fly-in from the path. Same question as the first prototype: is
   it fun.
3. **Vertical slice (built, being tuned):** stage 1 ending in its arena boss,
   the first mech in the art style, four enemy types (drone, turret, mine,
   gunship), power and repair pickups, three weapon levels that change the
   mech, HUD, audio. Music (built, to be judged by ear): see Music.
   **Controls (built, to try on real devices):** gamepad and touch alongside
   the keyboard, with prompts that follow the device in use. Brought forward
   from Polish.
4. **Progression (first pass built, to be tuned):** salvage, the hangar,
   six slots of parts that show on the mech, the energy shield, the homing
   lasers, the blade, saves with migrations, and threat scaling with armoured
   and elite variants. Still to come in it: the looks that need models.
5. **Content:** stages 2 to 6, bosses, the rival ace in stages 2, 4 and 6,
   speed set pieces. See The six stages. Stage 2's
   path, scenery and duel are built, to be tuned by hand, and it is earned by
   clearing stage 1: see Stage 2: Ilmara Coast. Stage 3's path, scenery,
   run and walker are built, to be tuned by hand, and it is earned by clearing
   stage 2: see Stage 3: Veyra by night. Stage 4's path, hall, fight and
   way out are built, to be tuned by hand, and it is earned by clearing
   stage 3: see Stage 4: Dawn Line. Stage 5's path, train, battle car and
   engine are built, to be tuned by hand, and it is earned by clearing stage
   4: see Stage 5: Sorrel Flats. Stage 6's drop, dish, climb, hangar door and
   crab are built, to be tuned by hand, and it is earned by clearing stage 5;
   the game ends with its last picture: see Stage 6: Starfall.
6. **Story (planned, nothing built):** orders on the briefing, lines on the
   radio, and cutscenes in the game's own engine, the rival's five
   conversations among them, ending in the enemy shown for what it is. The
   story, every line and the order to build it in: see Story and cutscenes.
7. **Polish:** options, performance (phones included), deploy.

## Not in the slice yet

Overdrive, and armour that breaks off. The story: orders, the radio and the
cutscenes (see Story and cutscenes). (Enemies from behind and the path
picking up again after a boss are built, on stage 4; a mid-boss on the path,
on stage 5; a path that stands on end, an ally that fights beside the mech,
and a beam that only cover stops, on stage 6.)
