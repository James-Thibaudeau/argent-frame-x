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
- A side-on camera is a kept feature, switchable at any time. In it the
  controls follow the screen: left and right are the throttle, and the throttle
  keys move the mech away from and towards the camera.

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
five controls: two axes of movement, the throttle, fire and dash.

- **Whichever was used last is the one in use.** A key, a gamepad button or
  stick, or a touch on the screen switches over at once, mid-game included.
  The briefing, the pause and result cards and the HUD's notes name that
  device's controls. A phone or tablet starts on touch, anything else on keys.
- **Gamepad:** buttons are assigned by where they are on the pad, and named by
  what is printed on them. The maker is read from the id the browser reports
  (Xbox, DualSense, DualShock, Switch); an unknown pad is treated as an Xbox
  layout. Start pauses, and goes again from a result card; the top face button
  restarts from the pause card. With several pads, the one last touched flies.
- **Touch:** the left half of the screen is the stick, centred wherever the
  thumb lands and dragged along if the thumb overshoots. By the right thumb:
  a rocker for the throttle (climb and dive in the arena, depth in the side-on
  view; it is labelled with its job), a dash button, and a fire latch. Firing
  is automatic on touch, because one thumb cannot hold fire and also reach
  dash and the throttle; the latch turns it off. Camera and pause buttons sit
  under the score. The cards have buttons instead of "press a key" lines.
- The touch controls are laid out for a phone on its side, and still work
  upright. The HUD keeps clear of the notch and home bar.
- Keys that exist for development (section jumps, the arena swap, autopilot,
  mute) stay on the keyboard only.

Open: a fullscreen button for touch (phones on Android can; iPhones cannot),
and whether the dash button should show its cooldown and the boost gauge.

## Making 3D readable

- Aiming: a two-ring reticle projected ahead of the mech. Shots converge
  slightly on targets near it. Homing lasers lock on to what it sweeps over.
- Incoming fire: large glowing shots, plus a small ring showing where each will
  cross the player's depth.
- Position: a drop-line and shadow onto the floor; edge warnings for anything
  arriving from behind.

## Core loop

- Stages with a mid-boss on the scrolling path and a boss in an open arena,
  written as data.
- Moves: primary fire, homing-laser swarm, boost dash with brief
  invulnerability, energy blade, overdrive gauge filled by near-misses.
- In-stage pickups raise weapon level for the run.
- Hangar between stages: spend salvage on permanent frame parts.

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

Assumed, to confirm: mid-bosses stay on the scrolling path; duels with the
rival ace are arena fights.

Open: whether the side-on camera has any place in an arena (the prototype
turns it off there).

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
| Primary | Rifle, twin rifle, beam | Gun model and muzzle effects change |
| Shoulders | Laser emitters, swarm racks | Emitters bolt on and open when firing |
| Back unit | Vanes, floating fin units, energy wings | Thruster ribbons multiply |
| Armour | Energy shield over breakable plates | Shield flickers out, then plates come off |

## Enemies that scale

- A threat rating from stage plus loadout swaps grunts for armoured and elite
  variants and tightens bullet patterns.
- A rival ace returns each stage with upgrades mirroring the player's.

## Art direction

Original designs in the spirit of early-2000s high-speed mech action games.

- Silhouette: sleek and long-limbed, not boxy. Curved armour with sharp
  ridges: a chest that comes forward to a prow, shoulder shields that sweep up
  and out to a point, a slim segmented waist, long pointed side skirts, legs
  with a blade down the shin and a calf that swells for its thruster, a
  crested helm, wing binders on the back. Hovers in flight.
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
  shown while the models load. Then a launch briefing naming the stage and
  listing the controls, over the level drifting by. The picture is
  generated: its mech wears the game's grey and indigo but is not the game's
  model, and its city is not the game's setting. A touch screen held upright
  gets a tall picture of the same mech instead (`assets/ui/title_mobile.jpg`);
  on its side, the wide one.
- The world is panelled hull: plating, vents, hatches and lamp strips drawn
  into tiling textures, with lines of light that make speed visible.

## Architecture

- The simulation is plain JavaScript with no three.js, fixed timestep, and
  seeded randomness, so it runs headless under `node tools/check.mjs`.
- On the path, positions are path coordinates: distance along it, lateral
  offset, vertical offset. Collision is swept because of the speeds. Arenas use
  plain x, y, z with the same shots and collisions.
- Rendering uses instanced meshes and pools. Target: 60 fps, 500+ shots.
- Keyboard, gamepad and touch are all read into one plain set of controls
  before the simulation sees them. Saves in localStorage with migrations.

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
   mech, HUD, audio.
   **Controls (built, to try on real devices):** gamepad and touch alongside
   the keyboard, with prompts that follow the device in use. Brought forward
   from Polish.
4. **Progression:** hangar, parts, visual tiers, saves, threat scaling.
5. **Content:** stages 2 to 4, bosses, rival ace, speed set pieces.
6. **Polish:** options, performance (phones included), deploy.

## Not in the slice yet

Homing lasers, blade, overdrive, the hangar and permanent upgrades, armour
that breaks off, enemies from behind and their edge warnings, the path
picking up again after a boss, music beyond a drone, saves.
