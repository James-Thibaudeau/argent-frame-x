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
  ending's three). A scene may have a `delay`, as a call may.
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
- A call that is being said when a scene comes up waits under it and goes on
  after: `counted-lost`'s answer can come after `the-ward` when the door is
  broken in two windows. Open: whether a scene should cut the radio instead.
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
- Still short: flat out, `shoot-it` is said about half a second after the
  bulkhead breaks. The rival's three calls on the way out take 12.5 seconds
  together, and above about 1.2x they cannot all come before it.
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
  notes or square waves, which belong to the boss's warnings. Busier in the
  second phase; only the drone once the boss is down.
- Pausing fades it out, and it carries on from the top of that bar. Without
  a network the first time (Tone.js comes from the CDN) the game plays with
  its sound effects and no music.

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
