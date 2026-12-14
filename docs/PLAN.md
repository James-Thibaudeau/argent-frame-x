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
  the path only; arenas do not have it.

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
  it, the briefing only in a fight that can put the power out.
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
  or flown by the autopilot, is practice and pays nothing.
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
  at speed is a natural way out.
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
- A mid-boss can be fought on the scrolling path.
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
  2's, on the carrier's deck. The frame is modelled and jointed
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
| 4 | Not planned yet | The rival, a second time | |
| 5 | Not planned yet | A machine of its own kind | |
| 6 | Not planned yet | The rival, for the last time | |

- The rival breaks off and leaves at the end of the fights in stages 2 and
  4, and is destroyed only in stage 6.
- Each time it comes back with more, as the player's mech has: a frame part
  or a weapon that shows on it, and an attack that goes with it.

Open: what stages 4, 5 and 6 are; what the rival gains for each return;
whether stage 6's duel is the end of the game or something follows it.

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

## Stage 3: Veyra by night (being built: the walker first)

The colony's capital, held by the enemy, on the same night stage 2 ends in.
Rain, searchlights, lit towers. The stage runs over the rooftops, down into
an avenue between the towers, under the centre through a road tunnel, and out
into a shockwave that puts out the city's lights and the mech's power
together. The mech comes down in the street and runs, with nothing but its
blade, until the power comes back. Then it flies again, to the plaza where
the machine that made the shockwave stands: a walker on four legs, as tall as
the buildings round it. The names are working names.

**Built so far:** the first three steps of the order at the end of this section,
to be tuned by hand. Power as a state of the mech, and the plaza with a walker
that walks, attacks, can be locked leg by leg, and is brought down. It is tried
with `?arena=plaza` (key 8 on stage 1), as practice that pays nothing. The
fight is over once it is down. The stage itself is not in
the game: nothing of it shows in the stage menu. See Built so far, below.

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
  than the mech, on two legs with real feet, with a pike for an arm. They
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
  lights go out with it. Still to come: the section of the path that does.
- **Running on the path:** a section marked as on foot, where the mech is
  held to the floor, jumps and slides, and the level goes by at a run's pace.
  The landing at one end and the take-off at the other. The arena's landing
  and running are the start of it. The autopilot is taught to run it, and
  the check gains rules: on foot nothing leaves the rifle, no lock gathers,
  no boost starts, and the stage can still be cleared.
- **The lancer:** a model, its wind-up and thrust, its armoured and elite
  kinds, and the roadblock. A tool for layouts that drops wreckage on a
  marked circle (the same marker as the guns on stage 2's deck).
- **The city**, in code: towers with lit windows, signs, street lamps, rain,
  searchlights, the raised rail line and skybridges. Every lamp belongs to
  the grid, so the scenery can put a block out and bring it back.
- **A boss made of parts (built):** several targets in one fight, a lock that
  moves between them from the keyboard, a gamepad and a touch screen, and
  their hit points in the HUD. A boss whose body is solid and moves, with a
  top to land on.
- **The walker:** its model, its walk, its four attacks and its fall are built.
  The fight once it is down is to come.
- **Sound:** the dry click, the power going and coming back, the jump, and the
  walker's tread, attacks and fall are built. The blackout's music and the
  build back are to come.

### Built so far

How the first three steps were settled, where the plan above left it open. All
of it can be changed by hand: the numbers are the `POWER_` and `WALKER_` ones
in `src/config.js`.

- **Everything goes out together, the energy shield too,** and it all comes
  back together, the shield charged. In the arena the mech drops, lands and
  runs at 0.6 of flight's pace; a dash is a shorter sidestep on its legs. On
  the path it does the same and the level goes by at a run's pace. The jump is
  the arena's only: the path's, and the slide, go with running on the path.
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
- **The pulse** gathers for 3.8 seconds, which is long enough to reach cover
  from anywhere in the plaza. While it does, the paving is lit and what cover
  shadows stays dark: those are the places to be. Only cover stops it. A dash
  does not, and neither does height. It does no harm itself.
- **Cover stops all of it:** the ring of a step, the shots, the beam and the
  pulse. A dash passes through all of it but the pulse.
- **The fall** marks the paving in red, then the hull comes down and crushes
  what is under it for two points. It does not crush cover: its way round is
  kept clear of that.
- **The city's lights are the mech's:** with the power out the plaza goes dark
  block by block, and comes back the same way.
- The tower is a plain design of its own, not the title picture's. The gate
  and two side streets are shut by a red fence of light.

The order:

1. Power going out in the arena, where landing and running already exist.
   **Built.**
2. A walker that walks, with legs that can be locked, destroyed and brought
   down. **Built.**
3. Its attacks: the footfall's harm and the jump that clears its ring, the
   hull's guns, the sweep, the pulse. **Built.**
4. The fight once it is down.
5. Running on the path.
6. The lancers.
7. The city.

The walker comes before the city, as the duel did before stage 2's coast.
Until stage 3's path exists it is reached as the duel is, as practice that
pays nothing. The stage goes into `STAGES` only when it can be flown: that
list is what puts it in the menu.

Open: whether the walker makes the shockwave, or something else does;
whether anything should shoot in the blackout after all, which goes with
whether the blade cuts enemy shots (see Core loop); whether running needs
both a jump and a slide; the run's pace and the blackout's length; whether
the walker should fire its sweep beam down the boulevard on the way in;
whether it should crush cover it walks over (so far it meets none); whether
the city and its tower are the title picture's; all the numbers; the names.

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
  `src/art/coast.js`). A place that changes as it goes, as the coast's light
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
   clearing stage 1: see Stage 2: Ilmara Coast. Stage 3 is
   begun, with its boss: see Stage 3: Veyra by night.
6. **Polish:** options, performance (phones included), deploy.

## Not in the slice yet

Overdrive, armour that breaks off, enemies from behind
and their edge warnings, the path picking up again after a boss.
