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
  the path only; arenas do not have it. In one place the stage takes it:
  stage 5's battle car is fought side-on, whichever camera was in use (see
  Stage 5: Sorrel Flats).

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
  or flown by the autopilot, is practice and pays nothing. (Planned: a mech
  lost on stage 4's way out can take the way out again, and bank the rest by
  clearing it. See Stage 4: Dawn Line.)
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
  at speed is a natural way out. (Not built. Stage 4's way out is the first.)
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
  The rival is the boss of stages 2, 4 and 6 of six.
- A mid-boss can be fought on the scrolling path. The first is stage 5's
  battle car, and for it the level waits and the view is side-on.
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
- A rival ace in a rival frame is the boss of stages 2, 4 and 6 (see The
  six stages), each time with upgrades mirroring the player's. Those fights
  are in arenas. It does not appear in the other stages. Its first is stage
  2's, on the carrier's deck; its second is stage 4's, inside the enemy's
  flagship (see Stage 4: Dawn Line). The frame is modelled and jointed
  (`src/art/rival.js`, seen in the gallery), and is in the game with both
  its phases (see Stage 2, What it needs built): charcoal
  and red, a beaked helm under one tall horn, shoulder cowls that hang to a
  point, a blade down each forearm, a tail, clawed feet, four vanes on the
  back set in an X, and a lance rifle in the right hand.

## The six stages

The game is six stages (settled). The rival ace is the boss of every second
one: stages 2, 4 and 6. The others end in a machine of their own kind, and
the rival is not seen in them.

| Stage | Name | Boss | State |
|---|---|---|---|
| 1 | Station Meridian | The prototype boss, a machine of the station's | Built |
| 2 | Ilmara Coast | The rival, for the first time, on the carrier's deck | Built, to be tuned by hand |
| 3 | Veyra by night | The four-legged walker | Planned |
| 4 | Dawn Line | The rival, a second time, in the enemy flagship's relay hall. The fight is for the relays, not the rival | Planned |
| 5 | Sorrel Flats | The engine of the enemy's armoured train, in a sandstorm. A battle car half-way up the train is the mid-boss, fought side-on | Planned |
| 6 | Not planned yet | The rival, for the last time | |

- The rival breaks off and leaves at the end of the fights in stages 2 and
  4, and is destroyed only in stage 6.
- Each time it comes back with more, as the player's mech has: a frame part
  or a weapon that shows on it, and an attack that goes with it. For stage 4
  (proposed): its four vanes fly by themselves as fin units, which guard the
  hall's relays and fire beside it.
- In stage 4 it is not fought to be beaten. The fight is won by breaking the
  ship's relays, and the rival and the mech both get out before the ship
  goes up.

Open: what stage 6 is, and whether stage 5's train is on its way there;
what the rival gains for stage 6; whether stage 6's duel is the end of the
game or something follows it.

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
should save the mech from shells; music for the stage; a look at it on a
phone.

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

## Stage 4: Dawn Line (planned, not built)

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
| 1300 | The wreck | canyon, 15 x 11 | Fires inside the hull, sparks | A cruiser broken in two lies across the way. Between its halves, then in through its open ribs: frames to go over or under, drifting plates to go round, mines sown through it, turrets that still work. A repair near the end. |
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
  Only the wreck and the decks have a floor of their own. Proposed for the
  rest: the mech's own navigation plane, a faint grid of vector lines at the
  tube's floor, drawn as the HUD is. The drop-line lands on it and its lines
  go by at the level's speed. Dust and debris streaking past do the rest.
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
parry. But its hit points here are a guard, about two fifths of what it had
on the deck, and when they are gone it is not beaten. It is down. It drops
where it is, onto the floor or the cover under it, and kneels there dark. Its
fins fall and the barriers go out, for 7 seconds.

**The window.** While it is down:

- The lock goes by itself to the nearest relay still standing. The control
  that moves the lock, built for stage 3's walker (see Controls on every
  device), moves it to another.
- A boost with no direction held is a burst straight at what is locked, as
  it always is in an arena. So the dash button takes the mech to the relay.
- A relay takes everything: the rifle, the charge, several of the lasers'
  locks, and the blade most of all. It is sized so that the rifle alone,
  held on it for the whole window, just breaks it, and a mech that spends
  its charge, lasers and blade has time over.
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
through. The mech follows, and through that door the level takes hold again.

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
  fleets, their beams and flak, fighters as scenery, the wreck, the
  flagship's flank and its inside, the planet's dark side and the sunrise,
  and the navigation plane.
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
not a wall; the navigation plane, which has to be seen before it is believed;
whether the interceptors earn their place; whether the fleet on the mech's
side is anything more than scenery; all the numbers; the names. (What the
dawn means for stage 5 is taken up there: it is the first stage in full
daylight.)

## Stage 5: Sorrel Flats (planned, not built)

The desert, by day, on the morning stage 4 ends in. What the enemy has left
on the ground is pulling out across the flats by rail (proposed), on an
armoured train some six thousand long. The mech comes up on it from behind,
over a dry lake and through a canyon, reaches its last car, and works forward
along it car by car. Half-way up is a battle car, and there the view turns
side-on and the mech fights it flying alongside. Past it the train runs into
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

Everything else here is proposed.

About 8600 long: a little under two and a half minutes at 1.0x. The battle
car's fight is on top of that. It is held at one place, and takes about a
minute.

**The first stage in full daylight.** Light is set by distance, as on the
coast: morning and long shadows on the flats, sun on one wall of the canyon,
noon glare along the train, then the storm, brown and dark, with the sun a
dull disc in it. Every stage before this one is dark or going dark, and shots
and lamps have had the dark to show against. Here the ground is a deep
red-brown, not pale, and the sky high and blue, not white, so that the
enemy's amber still reads. `world.foe`, which stage 2's sunset needed, is
there if it does not.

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
- **The train runs down the middle of the tube,** a ridge 8 wide, as stage
  3's rail line does in the avenue. Its cars are of several heights. A low
  one is flown over. A tall one leaves only a slot above it, so a side is
  picked. The sand either side is the tube's floor.
- **In the side-on camera** a mech on the far side of a tall car would be
  hidden, so a car that comes between the camera and the mech is drawn
  faint, as the walker's leg is.

| From | Section | Tube | Light | What is there |
|---|---|---|---|---|
| 0 | The flats | open, 30 x 14 | Morning, long shadows | A dry lake bed, cracked and flat. The track is a straight line across it and the train a plume of dust at the end of the line. Its outriders come back to meet the mech: flyer waves, and the first gunship. Rock stacks to go round. |
| 1000 | The cut | canyon, 15 x 11 | Red rock, sun on one wall | The track goes through a mesa by a canyon, and the mech follows it in. Arches to go under or over, spires to weave between, a trestle to go under, turrets on the ledges, mines strung across. A repair near the end. |
| 2000 | The run-in | open, 28 x 13 | Full day | Out onto the plain, and the train is there, close. Nothing stands here. The ground picks up the train's speed, and the flak car at the tail opens fire. |
| 2400 | The tail | open, 22 x 12 | Noon glare, heat haze | From here the level is the train. Its rearguard: the flak car, gun cars, gunships lifting off flat cars. Low cars, flown over. |
| 3600 | Freight | open, 22 x 12 | The same | Tall cars: tankers, box cars and stacked loads, with a slot over them. A side is picked and kept for a stretch, with turrets on the car sides and mines hung out on booms. Carrier cars let drones go. A power pickup, and a repair before the battle car. |
| 5200 | The battle car | held, side-on | The same | The mid-boss (below). The mech keeps pace with the car, the desert still going by, until it is beaten. |
| 5400 | Armour | open, 22 x 12 | The storm ahead, a brown wall across the sky | The forward half, and what the train is carrying out: machines lashed down under covers, gun cars two and three together, gunships. The things by the track. A repair. |
| 7400 | Into the storm | open, 16 x 10 | Brown dark, lamps | Through the storm's front. The tube closes to what can be seen. Cars and enemies arrive as lamps before they are shapes, as the carrier does. A turret on every car, the last escorts, the engine's lamps ahead, and in at the gate beside its tender. Short. |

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
  scenery, made in code. The battle car and the engine are models.

### The battle car

This stage's set piece, as the blast door, the barrage, the blackout and the
way out are the others'. It is the one where the stage takes the camera. It
is also the first mid-boss on a path, which the plan has meant to have from
the start (see What throttle does to the design).

- **The car** is three cars long, about 150, and half as tall again as the
  tallest of them: an armoured hull in the enemy's charcoal and red, with a
  gun tower at each end and a beam mast between them.
- **Coming up on it,** at 5200, the view swings round to side-on over about
  a second, whichever camera was in use, and the mech stops gaining. It
  holds level with the car.
- **To the player nothing stops.** The train and the mech are going flat
  out across the desert together: the ground streaks by at the train's
  speed, the wheels turn, the dust and the track's furniture go past. All
  that has stopped is the mech's gaining on the train, so the battle car
  stays beside it for as long as the fight takes. "The level waits" is
  only how the game counts it: distance along the train is not added to
  until the car is beaten. It is the one place on a path where that
  happens.
- **The camera is where the side-on camera always is,** off to the right,
  looking across. So the train runs across the screen with the engine away
  to the right. It stands further back than on the path, far enough to show
  the mech and the nearest gun either side of it, and follows the mech
  along the car. The camera control does nothing until the fight is over.
- **The fight is flat.** The mech is held over the train's centre line, and
  depth is put away. It is free along the car and up and down: a sheet
  about 190 long, a little more than the car at each end, and 28 high from
  the car's roof.
- **Controls follow the screen,** as the side-on camera's do. The stick or
  the movement keys move the mech in the plane of the picture: left and
  right along the car, up and down. The throttle keys do nothing, because
  there is no throttle and no depth. Dash with a direction is a dash in the
  sheet. Dash with none held is a burst straight at what is locked, as in
  an arena.
- **Aim is by the lock,** as in an arena, not by the reticle. The car is
  three parts, each with hit points of its own: the fore tower, the aft
  tower and the mast. The lock starts on the nearest, the lock control
  moves it (see Controls on every device), and it moves on by itself when a
  part is destroyed. The mech turns to face what is locked, left or right.
  Shots go to it, the lasers' locks build on it, and the blade cuts what is
  in reach.
- **The roof is ground.** Fly down onto it and the mech lands and runs
  along the car, as in an arena, and the blade is the best thing to bring
  to a tower. The towers and the mast are solid: they are cover, and they
  are flown over, not through.
- **Tower guns:** a volley from a tower, shots alternately led and not, the
  two towers by turns.
- **The rake:** a tower drops its guns level with the roof. The strip of
  roof from it to the mast is marked, and then raked. Be in the air, or on
  the other half of the car. It is what keeps the roof from being a place
  to stay.
- **The beam:** from the head of the mast. A thin line from it follows the
  mech, locks and blinks, then fires and swings on through a quarter turn,
  the way the mech was going when it locked. A tower stops it, and a dash
  goes through it. With the whole sheet in view it is a hand going round a
  clock: the mech gets behind a tower, or turns back under it as it fires.
- **Any order.** Each part destroyed is one attack fewer, and what is left
  rests a third less for each part gone. The wind-ups do not shorten. The
  last part standing fights alone and at its quickest.
- **Beaten,** its magazines go. The towers and the upper works are blown
  off, and what is left rolls on in the train, burning. The view goes back
  to the camera that was in use, and the mech starts to gain again, with the
  throttle where it was left. It is destroyed, not driven off.
- **What it pays:** each part pays, and the car pays as a mid-boss when the
  last goes: more than a gunship, less than a boss. It leaves a repair.
- **Threat** gives the parts more hit points, shortens the rests and
  lengthens the volleys, as everywhere. It is three parts at every threat.
- **The HUD** shows the three parts' hit points, as it does the walker's
  legs. A note says the view is the stage's doing and names the lock's
  control, from `controlText()`.
- **On a touch screen** the stick is the whole of the moving. The rocker is
  put away for the fight, and the Lock button that stage 3's fight has is
  there. Firing is automatic, at what is locked, and the blade swings by
  itself.
- **The autopilot** fights it with the rifle alone: it leaves the roof for a
  rake, puts a tower between itself and the beam, and sidesteps the volleys.
- **A mech lost here** starts the stage again, as anywhere.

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
  shots one at a time: no more than two from the whole wing in any second,
  so a wing is a crowd that can be read.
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

**Second phase: it sheds its train.** At half the gun's hit points, once it
has finished what it was doing, the engine uncouples. The tender and the
cars drop back along the floor and out through the wall, and the arena has
no cover left: only the engine's own back is ground. This is cover taken
away during a fight, which stage 4's relays need first. From then on:

- A wing leaves from both flanks at once, half each side, so it comes at
  the mech from two ways.
- The gun fires twice to a turn, the second line 0.6 of a second behind the
  first, one of them led and one not.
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
  beaten. The sheet: the mech kept over the centre line and inside a box,
  moved along the level by the stick, not by the throttle. Aim by the lock
  on the path, where it has only been by the reticle. Landing and running
  on a roof on the path. The stage taking the side-on camera and giving it
  back. The battle car is a boss file of its own (`src/battlecar.js`), made
  of parts, and the stage's definition says where on the path it stands.
- **The battle car:** its model, its three parts, the volley, the rake and
  the beam.
- **The engine:** a boss file of its own (`src/loco.js`), listed in
  `BOSSES`. Its hull is `src/body.js`'s. Parts that join a fight after it
  has begun, which the wings are: `boss.parts` has only been a fixed list.
  Enemies that fly free in an arena. The hood and the window, the blind
  gun, the lasers' cone, the vents, the uncoupling.
- **An arena that travels:** a floor that is not ground, and a place of its
  own in `src/art/` that draws the storm and the sand going by. Kept in
  `ARENAS` and tried with `?arena=storm` until the stage can be flown.
- **The mech leaving** at the end of a stage, by itself.
- **Models:** the engine and the battle car, written by scripts as the
  walker's is, at a fraction of their size, with the engine's hull shape in
  `src/config.js` beside the walker's. The plain cars are made in code.
- **The desert,** in code, in a file of its own in `src/art/`: the lake
  bed, the canyon, the plain, the track, the train's cars, the dust it
  raises, the heat haze, and the storm from outside and from in it.
- **Sound:** the wheels on the rail joints (proposed: in time with the
  path's tune, since the tempo never changes), the main gun, the klaxon,
  the hood, the vents, the couplings going, the storm's wind.
- **The check's new rules:** along the train the stage can be cleared and
  doing nothing does not clear it; the level does not go on past the battle
  car until its last part is gone; in that fight the mech stays in the
  sheet and the throttle changes nothing; a rake costs a mech on the marked
  roof and not one in the air; the fight ends only with the third part; the
  gun under its hood loses nothing; the hood is shut while any drone is up
  and open when the last is down; the gun keeps its damage; the blind gun
  does not hit a mech that keeps moving; the mech does not land on the
  sand; the engine's fight ends only with the gun, and can be won with the
  rifle alone; the stage is not clear until the mech has gone.

The engine is built first, before the path, as the duel and the walker are.
In this order: the arena in the storm with a floor that is not ground, the
train in it as cover, and a gun that can be shot and destroyed; the wings,
the hood and the window; the vents, the second phase, the end and the
flying off. Then the fight on the path, tried on the battle car at the end
of a short straight path: the sheet and the camera first, then its three
attacks. Then the train as the level, the approach, and the desert. The
things by the track come last, if at all. The stage goes into `STAGES` only
when it can be flown.

Open: whether the level should wait at the battle car at all, or the fight
should be had while still gaining slowly along a longer car; whether depth
should stay in that fight as a narrow band; whether the camera should show
the whole car at once; whether the car should be fought from beside the
train, with the roof out of reach, not from over it; whether a mech lost to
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
and what it carries, which is stage 6's question; all the numbers; the
names.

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

Synthesised like the rest of the sound, and always under it: the player has to
hear shots, hits and alarms first.

- **Path:** 150 bpm in A minor, forty bars round. The tempo never changes;
  speed is heard as layers coming in and tone opening up, from a half-time
  kick, bass and arpeggio at 0.6x to full drums at 1.6x, with a ride cymbal
  and the tune doubled an octave up only in a boost.
- **Arena:** 162 bpm on A with the flat second and tritone. Two bars of build-up
  as the mech flies in, then the drop. No rising notes or square waves, which
  belong to the boss's warnings. Busier in the second phase; only the drone
  once the boss is down.
- Pausing fades it out, and it carries on from the top of that bar.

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
   stage 2: see Stage 3: Veyra by night. Stage 4 is planned: see
   Stage 4: Dawn Line. Stage 5 is planned: see Stage 5: Sorrel Flats.
6. **Polish:** options, performance (phones included), deploy.

## Not in the slice yet

Overdrive, armour that breaks off, enemies from behind
and their edge warnings, the path picking up again after a boss. The last
two are planned for stage 4. A mid-boss on the path, which is planned for
stage 5.
