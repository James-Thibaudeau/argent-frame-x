# Argent Frame X

**Play it: https://www.hugshelp.ca/argent-frame-x/**

A fast mech shooter for the browser. The level always scrolls along a path;
the mech flies freely in 3D inside it, and pushing forward makes the level
itself go faster. Each stage ends in an open arena, where the scrolling stops
and you fight a boss with free movement. The full plan is in
[docs/PLAN.md](docs/PLAN.md), with a file for each stage in `docs/plan/`.

This is the **vertical slice**: stage 1 from launch to its boss, with the
first mech, four kinds of enemy, pickups, weapon levels, the HUD and sound.
On top of it is the first pass of **progression**: runs pay salvage, a hangar
spends it on parts that stay fitted, and better parts bring tougher enemies.

## Run it

No build step and nothing to install. Serve the folder and open it:

```bash
python3 tools/serve.py
```

Then open http://localhost:8173. Use this server, not Python's plain
`http.server`: it stops the browser keeping old copies of edited files. It
needs a network connection the first time, to fetch three.js from the CDN,
and Tone.js for the music (fetched on the first key press; without it the
game plays with its sound effects and no music).
The models are loaded with `fetch`, so opening `index.html` straight from disk
does not work.

`http://localhost:8173/jukebox.html` plays the music on its own, every
stage's tracks (its path, its mid-boss where it has one, its boss), with the
throttle and the mech's locks as sliders and buttons for what the game does to
it (a boss's second phase, the power out, the boss down, stage 4's way out).
`?suite=dawn&track=boss&throttle=1.2&locks=0.5` sets it. The music is judged
by ear there: see `docs/MUSIC.md`. Under the music it has a button for every
sound effect of the game, by where it is heard, and a slider for each of the
two that last (the fire, the storm's wind): they are judged by ear there too.

`http://localhost:8173/gallery.html` shows the models on their own, under the
game's lighting: the mech in each pose, weapon level, back unit, frame mark,
set of laser pods and blade (X swings it; standing, A brings the guns up), the enemies, the boss and the
pickups. `?show=foes` is every look of flyer, gunship, turret and mine at
once; each has a page of its own by its name (`?show=dart`, `?show=barge`). `?show=rival` is
the rival ace's frame, standing; add `&pose=fly` or `&pose=run` for how it
moves in the duel, and `&pose=wind`, `rush`, `open`, `reel`, `shift` or `swarm` for its
attacks, and `&boost=1` for its second phase. `?show=walker` is stage 3's
walker, with `&pose=walk`, `&pose=fall` (down, and then destroyed) or
`&pose=down`. `?show=engine` is stage 5's engine, its gun turning and its hood
opening and shutting; `&pose=stand` holds it shut, `&pose=open` open,
`&pose=fly` scalds its vents, and `&boost=1` makes it the wreck.
`?show=battlecar` is stage 5's battle car with its weapons out, its ports' guns
turning after something moving along its side, its rams marked and punching
by turns and its racks' tubes warming; `&pose=stand` shows it shut up,
`&pose=down` with its weapons gone and burning, and `&boost=1` makes it the
wreck. `?show=crab` is stage 6's crab, let down onto the floor and stepping
round after something going round it; `&pose=stand` holds it still and
`&pose=open` takes its claws off and opens its face. `&scene=<name>` puts the
mech or the rival in one of its cutscene poses (`?show=rival&scene=kneel`,
`?show=mech&scene=hang`), taken up and let go over and over; `&scene=all` goes
through them in turn and `&hold=1` keeps one. It is laid over `&pose=`.

For the story: `?scene=<id>` flies a stage on the autopilot, unseen, to one
scene's moment and plays it there (`?scene=deck-meet`; the ids are in
`src/story.js`). `?story=radio` tells the story on the radio only, with no
cutscenes, `?story=off` tells none of it but the orders, and `?story=full`
puts it back; the choice is kept in the save, and is in the options too. `node tools/story.mjs` prints
the whole script in the order the game says it (`node tools/story.mjs 4` for
one stage).

## Controls

Keyboard, gamepad and touch screen all work, and can be swapped at any time:
the game names the buttons of whichever was used last, on the briefing, the
pause and result cards and in the HUD's notes.

| Key | Does |
|---|---|
| W A S D | Move up, left, down, right |
| ↑ / ↓ or E / Q | Throttle: hold to raise or lower the level's speed; it stays where you leave it |
| Space or J | Fire: a burst of three for each press. Hold on past the burst to charge a shot, and let go to fire it |
| I or G | Homing lasers: sweep the reticle over targets to lock them, then press to launch one at each lock |
| L or F | Blade: a swing cuts whatever is in reach |
| Shift or K | With a direction held: dash that way (passes through shots). With none: hold to boost |
| C | Chase or side-on camera. Side-on, A / D is the throttle and ↑ / ↓ moves away from and towards the camera |
| P | Pause |
| R | Restart, from the pause card or a result card; launch, from the hangar |
| H | Open the hangar, from the stage menu, the briefing or a result card |
| T | Open the stage menu, from any card |
| O | Open the options, from any card, and go back |
| W / S, Space | In the hangar: choose a part, fit it |
| W A S D, Space | In the stage menu: choose a stage, take it |
| W / S, A / D | In the options: choose a row, change it |
| 1 – 8 | Jump to a section (the boss arena is the last: 6 on stage 1, 7 on stages 2 and 3). On stage 4 the relay hall comes after 6, and 7 or 8 is a practice run of the way out, picked up at the hall's far door. On stage 6 a section past the dish's rim is a practice run picked up at the lift-off |
| Tab or U | Against the walker: move the lock on to its next leg, or its core. At the battle car and the hangar door: on to its next part |
| 7 | On stage 1: load the duel with the rival on the carrier's deck by itself, or leave it (`?arena=deck`). Practice: it pays nothing |
| 8 | On stage 1: the same for the fight with the walker in the plaza (`?arena=plaza`) |
| 0 | On stage 1: the same for stage 3's run through the blackout, on a practice street that leads to the plaza (`?path=street`) |
| W / S | At the hangar door: nearer to it and further off (`?path=door`) |
| ↑ or E | Against the walker, with the mech's power out: jump (W, if V has swapped them) |
| W / S | Running the street with the power out: jump, slide |
| O | In those three, for trying it out: cut the mech's power for a few seconds, or bring it back |
| 9 | The next stage that is open, and round to the first |
| V | In the arena: swap what W / S and ↑ / ↓ do |
| B | Autopilot on or off |
| M | Mute |

**Gamepad.** The game works out whose it is from what the browser reports
(Xbox, DualSense, DualShock, Switch; anything else is treated as laid out like
an Xbox pad) and uses the names printed on its buttons.

| Does | Xbox | PlayStation | Switch |
|---|---|---|---|
| Move | Left stick | Left stick | Left stick |
| Throttle (climb and dive in the arena) | RT / LT, or right stick | R2 / L2, or right stick | ZR / ZL, or right stick |
| Fire: a burst for each press; hold to charge a shot | A or RB | ✕ or R1 | B or R |
| Homing lasers: launch at everything locked | Y | △ | X |
| Blade: a swing cuts whatever is in reach | X | □ | Y |
| Dash or boost | B or LB | ○ or L1 | A or L |
| Against the walker: move the lock on to its next leg | RS | R3 | Right stick in |
| Against the walker, with the mech's power out: jump | RT | R2 | ZR |
| Running the street with the power out: jump, slide (the right stick is the throttle) | RT, LT | R2, L2 | ZR, ZL |
| Camera | View | Create (Share) | − |
| Pause, go again from a result, launch from the hangar | Menu | Options | + |
| Restart, while paused; the hangar, from the stage menu, the briefing or a result | Y | △ | X |
| The stage menu, from any card | View | Create (Share) | − |
| The options, from any card; back from them | X; B | □; ○ | Y; A |
| In the stage menu: choose a stage, take it | Left stick or d-pad, A | Left stick or d-pad, ✕ | Left stick or d-pad, B |
| In the hangar: choose a part, fit it | Left stick or d-pad, A | Left stick or d-pad, ✕ | Left stick or d-pad, B |

**Touch screen.** On a phone or tablet the controls are on the screen during
play, and come up on any device the moment its screen is touched:

- Drag anywhere on the left half to move: a stick appears under the thumb.
  Running the street with the power out, up jumps and down slides.
- **▲ ▼** by the right thumb is the throttle, with the speed gauge beside it.
  In the arena it climbs and dives, and with the power out ▲ jumps, and it says so.
- **Dash**: while moving, a dash that way; while still, hold to boost. The
  button dims and sweeps back as the dash recovers, and the ring round it is
  the boost gauge, red when there is too little to start one.
- **Lasers**: a tap launches at everything locked. The ring round it fills a
  piece for each lock, and the button dims while the emitters recover.
- **Fire**: the mech fires on its own, and swings its blade at whatever comes
  in reach. Hold the button to charge a shot, and let go to fire it. A tap
  stops the firing and the blade, and another starts them again.
- **Lock**, only there against the walker: moves the lock on to its next leg.
- The corner brackets at the top right fill the screen with the game, and turn
  it on its side where the browser allows. Only where the browser can: not on
  an iPhone.
- **Cam** and **II** (pause) are at the top right. The pause and result cards
  have buttons to press, the cards have one for the hangar, one for the stage
  menu and one for the options, in the hangar a tap on a part fits it, and in the stage menu a
  tap on a stage takes it.

It plays with the phone either way up, but is laid out for it on its side.

In a cutscene the fire control finishes the line that is coming up and then
takes the next, and the dash control, held for half a second, skips the
scene; one press skips a scene seen before. On a touch screen a tap anywhere
is the fire control and there is a Skip button. Pause works there as in play.
The scene's own bar names the controls of the device in hand.

## What is in the slice

- **A start screen:** the title picture, which also covers the loading. Any
  key, button or tap brings up the stage menu. Taking a stage there brings up
  its launch briefing, with the controls of the device in hand, over the level
  drifting by; another press launches.
- **A story,** told three ways (the design and every line are in
  `docs/plan/story.md`). **Orders** on the launch briefing:
  two or three sentences on where the mech is going and why. **The radio:**
  lines in a strip across the top of the picture while the mech is flown,
  said at places on the path and at moments in a fight; the level never stops
  for one, it needs the mech's power (the blackout is silent), a line that
  has waited too long is dropped, and the pause card lists the last six.
  **Cutscenes,** in the game's own engine, where the mech is not flown anyway:
  as a stage begins, as the mech comes into an arena, when a boss is beaten,
  and when a stage is clear. The simulation is stopped as it is by the pause
  card, the camera is directed, the mech and the rival take poses, and the
  conversation is text read at the player's pace (or, as an option, each line
  moves on by itself). A scene is shown once a visit, and never in practice.
- **An options menu** (O, from any card): how good the picture is (Auto, Low,
  Medium, High, Ultra; Auto is what suits the device), how much of the story
  is told, and whether a cutscene's lines wait or move on by themselves. A
  choice works at once, over whatever is behind the menu, and is kept. Beside
  the way back are the credits, once the game has been finished.
  Within a quality the game still draws a little smaller by itself if frames
  come late. `?gfx=low` (or `medium`, `high`, `ultra`) fixes one, at its full
  size, for trying it out.
- **A stage menu** with a place for each of the six stages, all of them in
  the game. Clearing one opens the next. Those not open yet are greyed-out
  question marks. Practice runs open nothing. For development, `?stage=2` in
  the address flies a stage whether it is open or not.
- **Stage 1, Station Meridian:** a curving path over a station's hull, down a
  service trench, through a blast-door race and a roofed conduit, out across
  the inner ring and through a gate into the reactor.
- **Stage 2, Ilmara Coast** (opened by clearing stage 1): over a jungle's canopy, down a trench between
  giant trunks and under a tree as it is felled, through the dark of the deep
  wood, along a beach at sundown, across open water under the carrier's
  barrage, and up its wake at night onto the flight deck. A barrage is a
  line of shells laid where the mech will be at the speed it is flying:
  change speed, or use the gap.
- **Stage 3, Veyra by night** (opened by clearing stage 2): over a city's roofs
  at night in the rain, between towers that stand up through them; down into
  an avenue under skybridges, either side of a raised rail line; through a
  road tunnel with barriers to thread; out into the shockwave that puts out
  the city's lights and the mech's power, and a run through the dark street
  on foot with only the blade; then the lights back, the boulevard under
  searchlights, and the walker in its plaza.
- **Stage 4, Dawn Line** (opened by clearing stage 3): a battle in orbit over a
  planet's night side. Out from among our own ships with fighters and flak all
  round; through a cruiser broken in two, over and under its frames; between two
  ships of the line trading broadsides across the way (a line shows where each
  battery will fire, and brightens through its count: go over or under a bar,
  and cross a curtain while it is dark); along the enemy flagship's flank; at a
  cracked plate in its hull (shoot it down, or crash through for 2 hull); through
  its decks as they seal; and into the **relay hall**, in the middle of the path.
  There the rival frame wards three relays with its fins: bring it down and the
  wards go out for a few seconds, enough for one relay. Each relay that goes
  makes it angrier, and its stump throws arcs. With the third, the fire starts,
  and the rival cuts the far door: **the way out** is down the ship's spine with
  the fire behind (caught, it throws the mech forward for 1 hull), the rival
  ahead cutting the way and turning on the mech once, a bulkhead to shoot down,
  the launch bay's doors coming down, and out into the sunrise as the flagship
  goes up. Lost on the way out, R takes the way out again from the far door
  (with at least half the hull), and Space the whole stage; the two never pay
  more than one clear, and a loss costs a letter of the rank.
- **Stage 5, Sorrel Flats** (opened by clearing stage 4): a desert by day, and
  a war train to catch. Over dunes of sand glowing in the sun, with rock stacks standing in it, the train's
  dust rising at the end of the line; through a canyon cut in a mesa, under
  arches, between spires and under an old trestle; out onto the plain beside
  its last car, with the far end of the desert wavering in the noon heat. From
  there the train is the level: its cars go by below as
  the mech gains on it, flat cars to fly low over, box cars, tankers and
  stacked containers standing tall with a slot over them, gun cars and guns
  on the cars' flanks, cranes swinging their jibs out over the side, drone
  carriers letting their drones go, and the desert going by underneath at the
  train's own speed. Halfway up the **battle car**, then armour, where the
  line's own furniture comes down the train at it at the train's speed:
  signal gantries to go under, loading towers to go round on the left or the
  right, and walled bridges to go over. Each fills the way but for one gap and
  points at it, with lit blue arrows, on the sand and in the HUD; red is shut.
  Then into the storm ahead, a brown wall across the sky, and the engine
  in it.
- **Throttle** from 0.6x to 1.6x, plus a boost of half a multiplier on a gauge.
  Flyers hold formation relative to the mech; turrets, mines and obstacles
  are fixed to the world and arrive sooner at speed.
- **Four enemies:** drones that weave and fire, turrets bolted to floors, walls
  and roofs, mines that arm when you come near and burst into a ring of
  shots, and gunships that take a beating and fire spreads. Each kind has
  several looks, and every stage has its own: darts and ring sentries over
  the station, lift-fan hornets on the coast, flat kites in the city, needle
  interceptors in the fleet, vultures over the desert, shielded cinders
  coming down through the burn. A look is drawing only: every look of a kind
  flies and fights alike.
- **Pickups:** some enemies drop a green crystal (raises the weapon a level) or
  a blue cross (mends hull). They drift towards the mech when it passes near.
  One you do not need is worth points.
- **Three weapon levels, each visible in the mech's hands:** one pulse rifle,
  in the right hand; twin rifles, one in each; and the lance array, a long beam
  lance in each, which adds a heavy shot from the pair.
- **A trigger with two uses:** each press fires a burst of three, so a steady
  tapping keeps the rifle going. Held on past the burst, the rifle goes quiet
  and a charge builds, shown by the reticle closing in and a light at the
  muzzle; letting go fires one heavy shot. A full charge passes through what
  it hits. It is the answer to armoured enemies, gunships and the boss.
- **Homing lasers:** sweeping the reticle over targets locks them, shown by
  wedges round each and a row of pips in the HUD; one press sends a curving
  laser at every lock. Further locks on the same target are slow, so they are
  for crowds. A lock needs a clear line.
- **The blade:** folded back under the left forearm until a tap swings it. It
  cuts everything in reach as it passes, harder than any shot, and what it
  brings down scores half as much again. Three wedges mark what a swing begun
  now would cut. On the path that is a turret flown close by; in the arena it
  is the boss, once you have closed with it.
- **A blast door** that starts closing as you enter its run. Cruising speed
  does not make it; about 1.3x and up does, and a boost can rescue a slow run.
- **Reading 3D:** a two-ring reticle with aim assist, danger rings showing
  where each incoming shot will cross the mech's depth, a drop-line and ring
  on the floor below.
- **The boss arena:** W / S moves forward and back (towards and away from the
  boss), A / D left and right (circling it), and ↑ / ↓ or E / Q climbs and
  dives. Dash works in any direction; boost with no direction is a burst at
  the boss. The mech hovers where it is left; dive onto the floor and it lands
  and runs, climb to take off.
- **The reactor warden:** three attacks, each announced by its eye and its halo
  of blades: an aimed volley, a cross of two shot rings, and a beam that
  tracks, locks, then fires. Pillars are cover. Below half hit points it turns
  red and everything is quicker.
- **The walker,** stage 3's boss (by itself: `?arena=plaza`). A four-legged machine as tall as the buildings
  round it walks a circuit of a city plaza, at night in the rain. Its hull
  turns every shot aside, and is solid: fly under it, or land on its back and
  ride. Each leg has hit points of its own and the lock is on one at a time.
  Destroy two and it comes down, on whatever is under the red mark.
- **The walker's attacks,** each marked before it comes: every step crushes
  what is under the foot and sends a low ring over the paving (fly, or jump);
  a volley from the flank that faces the mech; a beam that comes down a marked
  line and in under the hull; and a pulse through the whole plaza that only
  cover stops. The paving lights up as it gathers, and stays dark where it is safe.
- **Stay within 75 m of it.** From further off shots glance off its armour and do
  as little as a third of their damage, and it answers with homing missiles
  for as long as you stay there. Dash, or take cover, to shake them off.
- **The walker once it is down:** its core shows in its back, and only that ends
  the fight. The hull hides it from the paving, so shoot from above, or land on
  the hull and bring the blade. It drags itself round to face the mech, and its
  last two legs are arms: one comes down on a marked circle, or sweeps across
  its back (jump it). Either can be destroyed. The volley is longer, the beam
  comes twice and the pulse more often.
- **The engine,** stage 5's boss (by itself: `?arena=storm`). A war train's engine running flat out
  through a sandstorm, its cars behind it. The sand is no floor: the mech
  hovers over it, and can land only on the train. Only its main gun ends the
  fight, and its hood is shut over the gun while a wing of drones is up: shoot
  them down and it opens for a while. The gun leads the mech down a line, locks
  and fires a shell that bursts in a ring at the line's end; its own hull and
  the cars are cover. Close to its hull its vents scald. Every third turn it
  rakes: a red sheet at the mech's height, then a stream of fire all the way
  round it, which circling does not escape but climbing or diving off the
  sheet does. At half its gun's hit points it lets its cars go, fires two
  lines at a time and rakes twice. Then the mech flies up out of the storm.
  The train runs on unbroken from the path into its fight.
- **The battle car,** stage 5's mid-boss, fought on the path (by itself:
  `?path=train`). One armoured box car, wider and taller than the rest of the
  train. Coming up on it the level is held: the mech is drawn out beside it,
  on its right, and turns to face its side with the camera behind it, so the
  train runs left to right across the screen while the desert goes by under
  both. W / S go towards the car and away, A / D along it, and the throttle
  keys up and down, until the car is destroyed. What it fights with comes out
  of it, and each is locked one at a time: three gun ports in its side, whose
  hatches drop and whose guns fire volleys by turns, every other shot led; two
  rams between them, shut in their plates until the mech is in front of one
  and close, when the plate is marked and it punches out, throws the mech
  back, and hangs out to be cut with the blade (shots from far off glance off
  it); and two missile racks that rise out of its roof and send salvos up and
  over to home on the mech, a dash shaking them off, which only a mech up over
  the roof's height can hit. Each weapon gone shortens its rests. Beaten, its
  magazines go and it rolls on burning, and the mech turns back along the path
  and starts to gain again.
- **The rival at the dish,** stage 6's mid-boss (by itself, as practice that
  pays nothing: `?arena=dish`). On a plateau among the peaks at dusk, under
  the shield station's great dish: its mount is the largest cover, and its
  bowl is a roof over the middle of the ground. The rival has the deck's
  attacks and the hall's fins (two flying, four below half), and a great
  blade, its two forearm blades locked into one. With it comes the cut: a fan
  a third of a circle and 30 deep is marked in front of it, follows the mech,
  and locks, and the blade goes through it flat at the rival's height, for 2
  hull to anything within 6 of that height. Climb over it, drop under it, be
  out of its reach, or behind the mount; low cover does not stop it, and the
  blade will not parry it. Afterwards the rival is open. Below half it cuts
  twice. Every shot or rush the dish stops shakes a panel loose onto a marked
  circle (1 hull); at half the feed arm comes down across a marked strip (2
  hull) and lies there as cover. Beaten, the rival is thrown into the mount,
  the bowl comes down on its shadow, the rival gets up and goes straight up,
  and the planet's shield goes dark until the asteroid shows. From the moment
  it is beaten the mech flies itself: back, clear of the bowl, to watch, and
  then after the rival, over what the wreck left and out over the far rim.
- **The hangar door,** stage 6's set piece before the ship (by itself, as
  practice that pays nothing: `?path=door`). Along the seam where the ship is
  built into the rock, with the rival flying beside the mech, to a wall of
  plating with a shutter in it. The level is held in a box before the wall,
  seen from behind: W / S nearer and further, A / D and the throttle keys
  across and up, and the lock moved between the door's three parts. Two
  projectors hold a barrier over it; one put out alone is lit again by the
  other three seconds later. About every ten seconds the rival lines up on
  its projector and goes through it: put the other out within three seconds
  of that and the barrier is down for six, and everything hurts the shutter.
  The door's batteries fire volleys, a bar of light comes across the box
  flat or upright, and fighters come from its bays. The shutter falls in the
  third window, and behind it is a lens. The rival comes between it and the
  mech, its fins make a ward, and the mech is safe only in the shadow behind
  it; out of it, three hull. The fins fail one by one, the rival is thrown
  back dark towards the planet, and the mech goes on in.
- **The crab,** stage 6's last boss (by itself, as practice that pays
  nothing: `?arena=core`). A machine
  like a crab in the room that drives the asteroid, white and violet, with six
  rods round a lit well. Its shell turns everything aside; it goes sideways
  quickly and turns slowly, and behind it nothing of its own or of the mech's
  reaches. First its two claws, each locked and destroyed on its own: lines
  that lock and fire a third of a second apart, the scissors (two beams flat
  at the mech's height that close on it: climb or dive out of their plane),
  and the snap for a mech that comes close, after which the claw is stuck for a
  second. Its mites come out of its back. A claw destroyed is thrown onto a
  marked circle and lies there as cover. Then the face: held in its cables, it
  opens on a lens, and the great laser gathers for 3.8 seconds, lighting the
  floor from the lens with what cover shadows left dark. A mech it can see
  loses three hull, shield or dash or not; only cover saves it. A rod it burns
  drops into the floor; a claw stands every beam. Below a third the beam
  comes twice. Destroyed, it drops down the well, and the mech turns and
  flies itself out the way it came in: the stage is clear once it has gone,
  and the game ends on the last picture and the credits.
- **Stage 6, Starfall,** the last: out of a drop ship's launch chute and
  down at the planet, nose first, on a path stood on end. Through the burn,
  where speed is heat (a gauge fills above 1.0x, and full costs a hull) and
  wreckage comes down behind the mech faster than 1.0x: let it by to one side,
  or keep ahead of it and cook. Through the shield and the storm to the
  plateau, the dish and the duel there; once the rival has gone and the dome
  is out, over the dish's far rim and up on end, with the rival coming down to
  fly beside the mech, through the rockfall and under the asteroid; along the
  seam to the hangar door, and through it to the crab in the core. Lost past
  the rim, R takes the lift-off again, and lost to the crab, the core again
  (with at least half the hull), and Space the whole stage. Cleared, the
  game ends on the last picture: the plateau by night and the whole sky full
  of falling stars, the asteroid burning up, with the mech's light coming
  home among them. After nine seconds (or a press, after two and a half) the
  credits roll at the side of it, and then the result comes up there, and the
  stars go on falling behind it.
- **The credits:** the title, who the game is by, the cast, the six stages and
  what the game is made with, up the side of the last picture in 30 to 60
  seconds, whatever the window. They are skipped as a cutscene is, and come up
  each time the game's end is reached, but not in practice. Once it has been
  reached they can be seen again from the options.
- **Power, on or out:** caught by the pulse, the mech has no flight, rifle,
  lasers, boost or shield for five seconds. It drops, lands and runs, with its
  blade, and can jump. In a practice fight the O key does the same.
- **Music, made in code:** on the path, a track whose drums, bass, arpeggio and
  tune fill in as the level speeds up; in the arena, a faster, darker one that
  builds as the mech flies in and gets busier when the boss turns red. Warnings
  and hits push it down for a moment.
- A results card with a rank at the end, and the salvage the run paid.

## Progression

- **Salvage:** everything shot down is worth some. Clearing the stage banks
  all of it and a bonus for the rank; losing the mech banks half. A run begun
  with a section key or flown by the autopilot is practice and pays nothing.
- **The hangar** (H, from the stage menu, the briefing or a result card) shows the mech in
  a bay of its own, held by a gantry, with what is fitted, and sells the next mark of each of six slots:

  | Slot | Marks | Gives |
  |---|---|---|
  | Frame | Mk I to Mk IV | A point of hull for each mark |
  | Primary | Pulse rifle, twin rifles, lance array | The weapon the mech launches with |
  | Back unit | Vanes, twin vanes, fin units, energy wings | A faster boost refill; then a longer boost and a readier dash; then more of all three |
  | Armour | Plate, energy shield, twin shield | A shield that takes one hit for the hull, then two, and recharges |
  | Shoulders | Laser emitters, swarm racks | Four laser locks at once, then eight |
  | Blade | Folding blade, long blade, great blade | A longer reach and a deeper cut with each |

- **Threat:** every mark fitted above the first raises it. With threat some
  drones, turrets and gunships arrive armoured (steel blue) or as elites
  (amber: they also fire sooner and lead you), everything fires more often,
  and the boss is tougher. They are worth more salvage.
- **The save** is kept in the browser's storage. To start again, clear this
  site's data, or run `localStorage.removeItem('argent-frame-x.save')` in the
  browser's console.

## Check it

```bash
node tools/check.mjs
```

No browser needed. The checks are in areas, each a file in `tools/check/` run
in a process of its own, up to six at once. To run some alone, name them:
`node tools/check.mjs crab stage5` (`walker` is all three of the walker's; a
name it does not know prints the list). It checks syntax, that every name a
source file uses is declared or imported and every import is there to be had
(all but what is in three.js and Tone.js), the path's geometry, the stage's data,
the throttle and boost rules, that the mech stays inside the tube and the
arena, the blast door's timing, the trigger's bursts and charged shot, the
homing lasers' locks and flight, the blade's reach and timing, weapon levels, pickups, mines and gunships,
the arena's controls, the mech's power going out and coming back, the
walker's walk, its legs, its hull and its fall, and the lock on them, its
attacks, the way out of each and the jump, its core and what it does once it is
down, its armour and its missiles against a mech that stays far off, that it
can be beaten over several seeds and threats, from its back or from a distance,
caught by every pulse or not, and not by staying far off, that
every boss attack is announced, that every device
names its own buttons, the music (every stage has the tracks it calls for,
every note in its key, the loops without a seam, layers that come in with
speed and with the mech's locks, the power out and back, a fight's lead-in,
and how it is scheduled), and that an autopilot can
clear the stage and beat the boss. On stage 4: the broadside's timing, the
plates, the relays' wards and the window (one relay a window, damage kept, the
fight over only with the third), the fins' lines, the fire, the rival's rush on
the way out, that a run picked up at the far door is the same every time and
never pays more than one clear, and that the test pilot clears the stage. On
stage 5: the storm (no landing on the sand, landing on the train), the engine's
gun (its lines, what blocks them, its shells and their rings, the blind gun in a
window, the rake and what gets out of it), its wings and their lock, the hood, the vents, the cars let go, the
end and the flight out, and that the test pilot beats it; and the fight on
the path with the battle car: the level held, the mech drawn out into the room
beside it and kept there, the controls facing it, the lock, what can be hurt
when, the volley, the salvo and the dash that shakes it, the rams' marks,
punches and cuts, the weapons in any order, the end and the way back into
the tube, and that the test pilots beat it and doing nothing does not; and the stage itself: the train laid end to end from its
tail through the gate to the engine's tender, the mech going in as it was, each car's boxes on a level floor, the
room over low cars and the slot over tall ones, the guns on gun cars and
flanks, the cranes' jibs, the battle car in the middle with its room clear
beside it, the ground going by only from the run-in, the train drawn short of its
place on the approach and nothing in its way there, the things by the track
(clear of every car they go over and no higher, room past each, coming at the
train's speed whatever the throttle, a crash to fly into, their lines and what
the HUD says, and the test pilot past them all untouched), the heat haze
(strongest at noon, none in the storm, and nothing drawn without its depth),
and that the test pilot clears it and doing nothing does not. On stage 6: that
it is in the menu, the last, its two arenas in order on its path, the dish left only over its rim once the rival has gone, the places a
run is taken up again (the lift-off and the core's gate) and that such a run
is the same every time, can be cleared and never pays more than one clear,
and that the test pilot flies it all and doing nothing does not. In the burn: that heat costs a mech held flat out and not one held at 1.0x, that wreckage never catches a mech flat out and every piece catches one at the slowest, that the test pilot lets it all by, and that shots scatter there and nowhere else. That stage 6 alone ends the game, with the last picture, drawn in its dish's place, up by itself for a while before the result, and made up as it is drawn without reading the run. At the dish: the mount and the bowl over the
ground (with room under it, and its underside solid), the rival's hit points
and fins, the cut (what it costs in the fan and at its height, and nothing
over it, under it, out of its reach, out of a fan that has locked, or behind
the mount, while low cover is no help and the blade does not parry it, and
twice below half), the panels, the arm at half, and the end (the dish falls
only then, its shadow, the wreck, and the way on not open until the rival has
gone), and that the test pilots win it with the rifle and doing nothing does
not. In the core, the crab: its shell and claws, that it is slow to turn
and harmless from behind, its lines, scissors and snap and what saves the mech
from each, a claw thrown clear and lying as cover, the mites, the face, and
the great laser over the whole floor (three hull anywhere it can see, nothing
behind a rod or a claw, a rod gone after one beam), and that the test pilots
beat it and doing nothing does not. It flies the camera through every arena
as well: never inside anything solid or a relay's ward, never jumping, never
left behind, the mech in the picture, and exactly where it always stood when
nothing is near. It also checks the progression: what each
part costs and does, the energy shield, what a run pays, that a save survives
rubbish and old versions, which stages are open, what threat brings, and that the stage can still be
cleared with everything fitted at full threat. And the story
(`tools/check_story.mjs` and `tools/check_scenes.mjs`, which it runs; each
runs alone too, the second with a stage's number to fly only that one): that
every heading is one of the cast and Helm is not named before it should be,
every line within its length and every scene and stage within its count, every
line laid on a path once, far enough from the next to be read at the fastest
the level goes, and not where the power is out; that no line names a control;
the radio's rules (one line at a time, the stale dropped, nothing with the
power out, a fight's line waiting while the warning box is red, an urgent call
said in time, a call a scene comes up over said in the scene); the scene
player's (next, skip, a control held as a scene begins); that the test
pilot's clear of each stage makes every scene's and fight line's moment and
that every line is really said in it; that every camera stands inside the
arena and out of its cover; that every scene ends on the pose the simulation
has; and that a run with its scenes played is the same run as one without. And
the credits: that they name the cast, the stages and the libraries the page
loads, take their 30 to 60 seconds in any window and move evenly in it, and,
with the page itself run to the game's end (`tools/check/page_kit.mjs`), that
they come between the last picture and the result, can be skipped, and change
neither the result nor the save. It cannot see the picture or hear the sound:
look at those in the browser.

```bash
node tools/pictures.mjs
```

This one is for the picture. It needs Chrome, and flies the game in it, unseen,
to the same sixty or so moments of every stage: as the game was where the
branch left `main`, and as it is now. `pictures/index.html` then has the two of
each side by side, with how much of the picture has changed and what a frame
of it takes on the high and the low tier. Words after it choose moments by
their names (`s6 s1-hull`), and `--against <commit>` sets them beside another
version. The comment at the top of the file has the rest.

## Files

| File | Owns |
|---|---|
| `src/config.js` | Every tunable number |
| `src/rail.js` | The path, and path coordinates to world positions |
| `src/stage.js` | The stages as data, one definition each: path points, tube size, arenas (each its boss and its cover; most stages have one, stage 6 two), the places a run can be taken up again, obstacles, spawns, cues (something that happens in the scenery as the mech passes a point, `cue()`, which the simulation turns into an event), and where the radio's lines are said on the path (`say()`, an event the same way) |
| `src/sim.js` | The scrolling stage's rules, and what it shares with the arena; no three.js |
| `src/arena.js` | The boss fight: free movement, cover, and which boss the arena names; no three.js |
| `src/warden.js` | The stage 1 boss, the reactor warden: its entrance, movement and attacks; no three.js |
| `src/rival.js` | The rival's frame as a boss: a body that moves by the mech's rules, its lance volley and blade rush, what a parry does to it, its second phase (a second rush, a laser swarm, and the ship's guns on marked circles), and its breaking off when beaten; no three.js |
| `src/walker.js` | Stage 3's boss, the walker: its four legs and where its feet and knees are, its walk round the plaza, its attacks (the steps and their rings, the volley, the sweep, the pulse, the missiles), and its fall when two legs are gone; no three.js |
| `src/hall.js` | Stage 4's relay hall: the rival and its three relays as one fight, its guard, its going down and the window, the fins (their wards and their lines), the arcs off a broken relay and a relay under fire, its going through the far door, and the mech flown out after it; no three.js |
| `src/escape.js` | Leaving an arena for the path (by a far door or over a far rim) and on to the next arena; the places a run is taken up again (stage 4's far door, stage 6's lift-off and the core's gate) and what the mech had there; stage 4's way out: the fire behind, the rival flying ahead (its cut, its turn and its rush, and its lance at the bulkhead), and what the HUD says of it all; and the rival flying beside on stage 6's path (handed to companion.js while the stage has `acts`); no three.js |
| `src/burn.js` | Stage 6's burn: the heat that the throttle fills and its toll, the wreckage coming down behind the mech (which catches it only if it is slower) and what the HUD's box says of both, and the scatter of shots fired in it; no three.js |
| `src/rockfall.js` | Stage 6's rockfall: everything laid in it still until the mech comes to where it begins, then coming down the tube together at a speed of its own; the small stones, which break to the rifle and are a crash to fly into; and what the HUD's box says once the mech is in the way of one; no three.js |
| `src/companion.js` | The rival beside the mech on stage 6's climb and along the seam: its lance at what the mech is not shooting (on the lift-off, at what is on its own line), what it brings down paying the mech nothing, the stone and the frames it cuts open ahead of the mech, its roll to fly backwards under the asteroid, and what the HUD's box says of it; no three.js |
| `src/plate.js` | A plate across the whole tube: an obstacle and an enemy at once, shot down or crashed through; no three.js |
| `src/broadside.js` | The broadside's batteries: each on a clock of its own, its fire across the tube, and what it does to the mech; no three.js |
| `src/loco.js` | Stage 5's boss, the engine: its main gun (its lines, its shells and their rings, its rake), its hood and the windows when it is open, its wings of drones, its vents, its second phase (the cars let go), and its end and the mech flying off; no three.js |
| `src/dish.js` | Stage 6's mid-boss, the rival at the dish: what it comes back with (the cut, and its fins), what the fight does to the dish (the panels, the feed arm, the fall), its end and going, the mech flown back to watch it and out over the rim after, and what the HUD says of it; rival.js still steps its frame; no three.js |
| `src/door.js` | Stage 6's hangar door, a fight held on the path: its three parts (the projectors and the shutter), the barrier and the bar of light, the rival's rush on its projector and the window, the volleys, the bar and the fighters, the lens behind the shutter, the rival's ward and the shadow it throws, the fins failing, the rival lost, and what the HUD says of it; no three.js |
| `src/fins.js` | The rival's fins, flown off its back: their flights, lines and wards, in the relay hall and at the dish; no three.js |
| `src/crab.js` | Stage 6's last boss, the crab: its shell and sideways walk, its claws (their lines, the scissors and the snap) and a claw thrown clear to lie as cover, its mites, its face in its cables, the great laser and what can see the mech, a rod falling, its end down the well, and what the HUD says of it; no three.js |
| `src/held.js` | A fight on the path: the level held at a place until its boss is beaten, the mech drawn out into the room beside it (or kept in a box in front of it, facing it, for a `box` hold), turned to face it and moved towards it, along it and up, the lock moved along it, and the end; no three.js |
| `src/battlecar.js` | Stage 5's mid-boss, the battle car: its ports, rams and racks coming out of it, the volley, the salvo, the rams' punches, what can be hurt when, its end, and what the HUD says of it; no three.js |
| `src/fallen.js` | The walker once it is down: its core, how it turns where it lies, what it does next from there, and the two legs it has left as arms (the slam, and the sweep across its own back); no three.js |
| `src/body.js` | A boss's solid hull: a block with its edges cut off that moves, stops shots and the mech, and can be stood on; and what armour takes off a shot from far away; no three.js |
| `src/power.js` | The mech's power, on or out: cutting it, bringing it back, and how the mech drops, runs and jumps without it; no three.js |
| `src/track.js` | Stage 5's things by the track: what each is made of, how high each must be to clear the cars it goes over, laying them, moving them at the train's speed, flying into them, the one way past each and how the autopilot and the flyers take it, and what the HUD says of them; no three.js |
| `src/run.js` | Running on the path with the power out: where the power goes and comes back, the jump, the slide and the sidestep, what can be landed on, and what the mech's body is on its feet; no three.js |
| `src/lancer.js` | What stands in the street while the power is out: the lancers (the wind-up, the strip, the thrust, what a cut or a crash does to one), the roadblocks, and what the HUD says of them; no three.js |
| `src/lasers.js` | The homing lasers: locks, launching and steering, on the path and in the arena (the rival's swarm and the walker's missiles are steered by it too); no three.js |
| `src/blade.js` | The blade: the swing, what is in reach and what it cuts, on the path and in the arena, and what it parries; no three.js |
| `src/pilot.js` | The autopilot used by the check and the B key. It finds its way round what is in the way, to its target |
| `src/parts.js` | The mech's parts: the hangar's catalogue, what a set of parts does, threat, what a run pays; no three.js |
| `src/save.js` | What is kept between visits (salvage, parts, stages cleared, the scenes seen and the options), its version and migrations, and which stages that opens; no DOM (the storage is passed in) |
| `src/story.js` | The story's words, as data: the cast, each stage's orders, every radio line and every scene with its shots, poses and moves. It imports nothing |
| `src/comms.js` | The radio: what is being said, what waits and what was said, from the simulation's events and the mech's power, and whether an event is a line's or a scene's moment; no three.js or DOM |
| `src/scene.js` | The cutscene player: which scene a moment calls for, its beats stepped with the controls and the clock, and where its camera stands (kept inside the arena and out of cover). It reads the simulation and never changes it; no three.js or DOM |
| `src/credits.js` | The credits: what they say, as data (`MAKER` is who the game is by), and how they roll; no three.js or DOM |
| `src/camera.js` | The arena's camera: what it watches, where it stands behind the mech, and how it is kept out of cover, rods and the relays' wards (it comes in closer, or goes over or round). On the path, what keeps the mech in the picture, from behind and side-on, and the camera out of stage 5's train; no three.js |
| `src/bay.js` | The hangar's bay in plain numbers: its size, the gantry's blocks, and the camera's swing round the mech; no three.js |
| `src/render.js` | Puts each frame together from the simulation, and runs the cameras (the path's is its own) |
| `src/art/models.js` | Loads the GLB models and sorts their faces into armour, frame and lamps |
| `src/art/materials.js` | The palette, the paint for each model material, shared materials |
| `src/art/asteroid.js` | Stage 6's asteroid, wherever it is in the sky (over the dish, in its scene, up the climb): the broken rock burnt through at the front, the ship built into it, its fire, smoke and pieces, and the thin cloud before it over the dish |
| `src/art/stars.js` | The stars of every sky: one function for their shaders, a point on any lens |
| `src/art/surface.js` | The fine surface of the mech's armour: panel seams, studs, wear, drawn in code; and the relief and roughness of stone, sand, rock, metal and leaves for everything else |
| `src/art/wear.js` | What use and fire have done to the big bosses close up: bare metal along edges and round joints, steel turned by heat round vents, and burnt paint that spreads on each part as it is hurt |
| `src/art/mech.js` | The player's mech: its joints, poses, how the parts fitted show, thrusters, and the poses a cutscene gives it (`POSES`, `pose()`) |
| `src/art/foes.js` | Enemies (instanced, a pool for each look a stage has: `FOE_LOOKS` in `src/stage.js`), the boss and its tells, the pickups |
| `src/art/world.js` | Sky, planet, the path's lines of light, obstacles and their textures, the arena (stage 1's drum, or the carrier's deck; the plaza is a file of its own). Hands over to a file of its own for a stage that is not the station |
| `src/art/station.js` | Stage 1's station: the hull's floor, walls and roof, the spine, docks and ships, towers, tanks, cranes, masts and ribs that stand on it, and the plates in three sizes that its one material draws |
| `src/art/edges.js` | The lines of light along the edges of a box (obstacles, cover), made of strips that are never thinner than a couple of pixels |
| `src/art/coast.js` | Stage 2's place: where the jungle's trees and undergrowth stand, the trench through it, the beach, the carrier's hull, the sky and the light from afternoon to night (and how dark enemies are drawn against it), the sun through the trees, the felled tree and the barrage |
| `src/art/forest.js` | How stage 2's crowns and undergrowth are drawn: a crown's body, the leaf cards over it, chosen for each picture by how far off it is, the plants, and the wind in them |
| `src/art/leaves.js` | The leaves, painted in code: sprays cut out for the cards, leaves that tile for a crown's body, and the forest from above for land far off |
| `src/art/shore.js` | Stage 2's sea and its edge: the open water, the waves that break and run up the sand, the foam, the wet strip, the ripples and the stones |
| `src/art/plumes.js` | The smoke that stands over stage 2's beachhead |
| `src/art/city.js` | Stage 3's city: the roofs with the streets glowing below, the towers, the avenue's fronts, skybridges and rail line, the road tunnel, the wet road and the signs' colours on it, street lamps, steam, cables and banners, searchlights, the wreckage with its hot edges and fires, and the city's lights going out and coming back block by block |
| `src/art/towers.js` | The city's towers: boxes with lit windows drawn by a shader, in a few styles, with rooms behind the glass, whose floors go out with the city's grid |
| `src/art/rooms.js` | The rooms behind stage 3's windows, worked out in the shader and not modelled: how deep a room is seen, its walls, lamp, blinds and furniture, the shops at street level, and the plain lit pane it goes back to far off and on the low tier |
| `src/art/puddles.js` | The rain on stage 3's ground: rings in the puddles, splashes, and the table of which signs throw their colour on the wet road, and where |
| `src/art/steam.js` | The steam from the grates in stage 3's street and plaza |
| `src/art/cloth.js` | What hangs in stage 3's wind: banners, flags, awnings and cables, painted in code and moved in the shader |
| `src/art/space.js` | Stage 4's place: where its ships stand and what flies between them, fighters round the way, the edge shown where the mech nears it, the batteries' guns and fire, the breach's plates, the decks, the spine, the bay, and the light that turns orange as the fire nears |
| `src/art/planet.js` | Stage 4's sky: stars, the planet's night side with its lit shores, cities and roads, and the sun coming up over it |
| `src/art/armour.js` | What stage 4's warships are made of: the one material they wear (plates, decks of windows, works), drawn in the shader, and the heap of faces they are built with |
| `src/art/fleet.js` | The warships of both sides in stage 4, near and far, the two ships of the line, and the plumes behind their engines |
| `src/art/flagship.js` | Stage 4's flagship from without: its bow, the flank with its trenches and gun decks, the well over its back, the main hull with its bridge, wings and engines, and its running lights |
| `src/art/wreck.js` | Stage 4's cruiser, blown apart ahead of the mech: our beams on it, its middle going up section by section from stern to bow, its two sides drifting off torn open, the fragments, and what was its middle in the way (keel beams, chunks of hull, plates of armour) |
| `src/art/hall.js` | The relay hall: the drum, the reactor well and its column, the relays with their wards and what is left of them, the conduits and gantry, and the far door cut open |
| `src/art/dish.js` | Stage 6's shield station: the dusk sky and the shield's lattice (going dark at the end, when the asteroid is behind it and becomes the light), the cloud below the plateau, the cliff at its edge and the ridges of the pull-out going down into it, the station's dome, its generators, bunker and small dishes, and the great dish: its mount, its bowl with panels that come off and fall, the feed arm, the column of light, and its fall; and all of it by night for the last picture, the dish down, the cloud dark with the cities glowing through it, the stars and the galaxy |
| `src/art/peaks.js` | The mountains round the dish's plateau, two ranges of them, and the noise and the broken rock that the plateau's snow and ridges are made with |
| `src/art/snow.js` | The snow on the dish's plateau: laid on what faces up, drifted against the buildings and behind outcrops, and blowing over the ground |
| `src/art/ending.js` | The last picture, built into the dish's place: the falling stars from where the asteroid was (more and more of them), the fireballs that break up, flare, light the plateau and leave trains, the mech's light coming home, and where the camera stands; drawn far off, past the peaks |
| `src/art/starfall.js` | Stage 6's drop and climb, the path on end: the planet under the drop (its cloud, seas and cities, worked out per point), the shield's cells and the ring where the mech goes through, the drop ship (dropship.js), the dish's column of light, the burn's sheath and embers (hotter with the mech's heat), the flyers burning in it and the wreckage coming down behind with its lines, the flak, the storm's walls and gun platforms, and its lightning; the climb's sky with the asteroid in it (asteroid.js), the asteroid swelling under it until it is all there is, the smoke at the top that it is lost in; and the seam (rock.js), kept out of sight until then and brought out of smoke of its own |
| `src/art/stormbank.js` | The banks of cloud across the way in the storm: billows with a torn veil over them, lit through by the sun and by the lightning |
| `src/art/stones.js` | The stones coming down the tube (the big ones moved as one, the small ones each where it is): broken rock red hot at the front, the ragged fire and the pieces off the back, the line that runs ahead of each, and the stone that fills the tube, its halves parting where the rival cuts it |
| `src/art/dropship.js` | Stage 6's drop ship, made in code: the launch chute through its belly that the drop begins in, lit along its length and red round its mouth, and the hull round it with its engines lit, which only the side-on camera sees once the mech is out |
| `src/art/rock.js` | Stage 6's seam and the way in: the trench where the ship is built into the rock (bare rock down one side, plating with red lamps down the other, the weld between), the ship's side, the wall the door is in, the throat and the white bay, the frames across the seam and their leaves swinging open where the rival cuts them, the asteroid's sky with the planet behind, and the light going from red outside to white in |
| `src/art/door.js` | The hangar door, made in code: the shutter and its fall, the projectors and the barrier's cells, the batteries turning to aim, the bays and their hatches, the bar of light (a line flat or upright, then a bar of fire), and the lens: gathering, its shaft to the rival's ward, the light streaming round the shadow, the shadow's edge, the mark where the mech is, and the lens sinking when spent |
| `src/art/cut.js` | The rival's cut at the dish: its fan at the blade's height and on the ground, the wall at its reach, and the sheet of light behind the blade |
| `src/art/core.js` | Stage 6's core: the white drum with its roof, the shaft in it with a lamp round its mouth, the well and its grating (which opens at the end), the six rods and their sockets, a rod burning and dropping into the floor, the room's lamps going down as the lens gathers, and the floor lit from the lens with every shadow cover throws |
| `src/art/crab.js` | The crab put together from its models: its legs stepping by themselves, its claws reaching where the simulation has them, a claw lost, thrown and lying, the face's shutters, the cables, its mites (its own shape, small), and its beams and marks: the claws' lines, the scissors and their height round the wall, the snap's mark, the circle a claw comes down on, and the great laser gathering and burning |
| `src/art/fire.js` | The fire behind on the way out: its wall of flame, its light, its embers |
| `src/art/plaza.js` | The walker's arena: the building fronts with their lit windows, signs and banners, the wet paving and what it reflects, the steam and the cables, the great tower, the cover, the rain, the cloud and searchlights, and the lights going out with the mech's power |
| `src/art/storm.js` | Stage 5's arena: the sandstorm the engine is fought in, the sand and the track going by, the storm's wall and its lid with the sun in it (coming out of the dust as the mech goes in), the top of the storm, the train's cars, the sand in the air and the plume under the mech |
| `src/art/desert.js` | Stage 5's place: the light along it from morning to the storm, the sky with the sun and mesas, the dunes (worked out on the GPU) and the sand's glow in the sun, the mesa and its canyon, the rock stacks, spires, arches and trestle, the sand and the track going by at the train's speed, the poles along the line, the train's cars (seen through between the camera and the mech), the things by the track and their lines on the sand, and how strong the heat haze is |
| `src/art/blown.js` | Stage 5's sand and dust on the wind: off the dunes' crests, over the train's cars and off their edges, along the train's foot, and the plume over its last car |
| `src/art/stormfront.js` | The look of stage 5's storm: cloud in lobes that roll, the lightning in it, its front ahead of the train, and the sand in the air of it. storm.js draws the walls and the lid with it |
| `src/art/trackside.js` | The things by stage 5's track, made in code: the signal gantry with its boards, the loading tower and the walled bridge, with the lit arrows that point the way past each |
| `src/art/cars.js` | The train's plain cars, made in code, for both desert.js and storm.js: flat cars and their loads, box cars, tankers, stacked containers, gun cars, drone carriers and crane cars, what each has on its roof, the worn paint and sand on them, and where their wheels go |
| `src/art/battlecar.js` | The battle car, made in code: its hull and wheels, the ports' hatches and guns, the rams on their pistons and their marked plates, the racks rising out of the roof, a weapon gone, and the wreck |
| `src/art/loco.js` | The engine put together from its models: its wheels, the gun's turret, barrel, hood and sight, its headlamps, its vents, the rake's sheet and stream, and the wreck; and standing, seen from the path before the gate |
| `src/art/walker.js` | The walker put together from its models, from where the simulation says its joints are; the turret under its chin, its damage, its fall, the mark under it, its core and the torn plates round that, and the fires of the wreck |
| `src/art/shock.js` | What the walker's attacks do to the paving: the marks under its feet, their rings, the sweep's line, the pulse and the shadows it leaves behind cover, the circle a leg comes down on and the way one goes across its back; and what lights up on the walker as each is prepared |
| `src/art/lancer.js` | The lancers and their shields put together from their models, how they stand, aim, thrust and reel, the strip each marks, and the pieces of one that is down |
| `src/art/falls.js` | What was flying over the street when the power went: the burning machine on its way down, and the wreck of it |
| `src/art/circles.js` | A circle on the ground where something is about to come down |
| `src/art/guns.js` | The carrier's guns in the duel: a circle for each shell, and the shells coming down; in the relay hall, the arcs off a broken relay; at the dish, the circles and strip of what comes down off it |
| `src/art/fx.js` | Particles of light: flashes, sparks, rings, dust, halos; what an explosion is made of; and the ribbons, which are the lasers' trails and the thrusters' |
| `src/art/smoke.js` | Fire and smoke: puffs that cover what is behind them, lit by the place and by the blast, soft where they meet things; and how a thing blown up is made of them |
| `src/art/debris.js` | The pieces of what is blown up: plates cut from its own model, tumbling, bouncing and burning |
| `src/art/bay.js` | The bay the mech hangs in while the hangar is open: floor, walls, walkways, shutters, crane and gantry, its lamps, and its light in place of the stage's for the one picture |
| `src/art/lens.js` | How a cutscene and the hangar are photographed: what is in focus, and the soft light on whoever is speaking. Never in play |
| `src/art/lamps.js` | The light of blasts, muzzles and shots on what is near them: the eight strongest, worked out from the solid pass |
| `src/art/marks.js` | What is left burnt on a wall or the ground |
| `src/art/trail.js` | The light the mech's thrusters leave: a ribbon from each nozzle with its hot core, the boost, the burst on a dash, and where the air behind wavers |
| `src/art/drift.js` | What is in the air of each place and streams past with speed: leaves, spray, rain, sand, embers, cloud, snow, dust, motes; and which place has which (`DRIFTS`) |
| `src/art/lighting.js` | Lights and the reflection environment |
| `src/art/post.js` | How the picture is made, pass by pass: shadows, ambient occlusion and contact shadows, reflections, light in the air, temporal anti-aliasing, motion blur, bloom, the eye's adapting, the film tone curve and colour, fades; and the heat haze where a place asks for it (stage 5's desert): far-off things by the horizon waver and the sky shows under it as a mirage, found by the picture's depth; what is out of focus in a cutscene and the hangar; the air wavering behind the mech's thrusters; and the light along the mech's edges |
| `src/art/gbuffer.js` | What the solid pass keeps of every opaque thing for those passes: normal, roughness, what light it had from where, and how it moved |
| `src/art/probe.js` | The surroundings caught in high dynamic range, live, as the light and reflections on everything |
| `src/art/shadows.js` | The key light's two shadow maps, close by and wide |
| `src/art/mood.js` | How much of each effect belongs in each place |
| `src/art/quality.js` | The four tiers of quality, which one a device gets if none is chosen, and drawing smaller by itself when frames come late |
| `src/art/screen.js` | Helpers for a pass over the whole screen |
| `src/art/kit.js` | Helpers for building shapes in code (used for the pickups) |
| `src/input.js` | Keyboard, gamepad and touch read into one set of controls, and which device is in use |
| `src/controls.js` | What each control is called on each device, and whose gamepad it is; no DOM |
| `src/touch.js` | The touch screen's stick and buttons |
| `src/hud.js` | The HUD, its pop-ups, the start screen, the stage menu / options / briefing / pause / result / hangar cards, the radio's strip, a cutscene's bars and box, and the credits |
| `src/audio.js` | Synthesised sound: the audio's context, the master everything plays into, with a limiter after it, and the story's lines (Helm's voice, the radio's click) |
| `src/sfx.js` | Every sound effect, synthesised: a kit of layers (pitched, FM, noise in four kinds, overdrive, two rooms made in code) and of instruments built from them (`boom()`, `thud()`, `clang()`, `shot()`, `zap()`, `whoosh()`, `whine()`...), what each event plays (`SOUNDS`), the two sounds that last, and one of each to be heard by (`SAMPLES`). Levels are `SOUND` in `config.js` |
| `src/score.js` | The music's notes: a suite of tracks for each stage, the instruments' settings, the sequencer, which track the moment wants (`scene`) and how hard the fighting is (`intensity`). No Tone.js or DOM. Levels and layers are `MUSIC` in `config.js`; the design is `docs/MUSIC.md` |
| `src/music.js` | The music's sound, on Tone.js: the instruments and the mix, playing what `score.js` hands over |
| `src/voices.js` | The music's chords, leads and drums, a note at a time on plain Web Audio, and its filters: what a phone could not keep up with when they were Tone's |
| `src/main.js` | Boot, the main loop, the save, the way in and out of the hangar, the story's telling (the radio stepped, a scene's mode beside pause), and at the end of the game the last picture and the credits before the result |
| `src/gallery.js`, `gallery.html` | The model viewer |
| `src/jukebox.js`, `jukebox.html` | The music player: every stage's tracks on their own, and a button for every sound effect |
| `assets/ui/title.jpg` | The start screen's picture. `assets/ui/src/title_original.jpg` is the picture as it was generated, before its baked-in prompt, credit line and version number were painted out |
| `assets/ui/title_mobile.jpg` | The tall picture a phone or tablet held upright gets instead (`style.css` picks it). `assets/ui/src/title_mobile_original.jpg` is it as generated, with the same three things still in it |
| `assets/models/*.glb` | The models the game loads |
| `assets/models/src/*.forma` | Their sources, for the Forma modelling tool |
| `src/art/hard.js` | The kit the two frames are built with, in the page: faceted blocks from lists of corners, with chamfers, panels, vents and bolts |
| `src/art/mech_model.js` | The shape of the player's mech and its guns, as numbers |
| `src/art/rival_model.js` | The shape of the rival's frame and its weapons, as numbers |
| `tools/mech_model.mjs`, `tools/rival_model.mjs` | The two frames as they were made in Forma before (`mech_*.glb`, `rival_*.glb`). No longer used by the game |
| `tools/walker_model.mjs` | The walker as numbers; writes `walker.forma` and exports its GLBs |
| `tools/loco_model.mjs` | The engine as numbers; writes `loco.forma` and exports its GLBs |
| `tools/crab_model.mjs` | The crab as numbers; writes `crab.forma` and exports its GLBs |
| `tools/lancer_model.mjs` | The lancer and its shield as numbers; writes `lancer.forma` and exports its GLBs |
| `tools/model_kit.mjs` | The shell, plate and blade helpers the Forma scripts are written with |
| `src/art/rival.js`, `src/art/rival_joints.js` | The rival's frame jointed into a rig, its poses (standing, flying, running, and its attacks, the great blade's cut among them), the poses a cutscene gives it (`POSES`, `pose()`), and where its joints are |
| `tools/forma.mjs` | Runs a Forma source through Forma and exports parts from it |
| `tools/check.mjs` | Runs the headless checks: the list of areas, all of them or those named, several at a time |
| `tools/check/` | The checks themselves, a file for each area; `kit.mjs` is what they share, `plaza_kit.mjs` what the walker's three share, `page_kit.mjs` the page itself (`src/main.js`) run without a browser, `names_kit.mjs` which names a file uses, imports and exports, read with the parser inside Node |
| `tools/check_story.mjs`, `tools/check_scenes.mjs` | The story's two areas (`story`, `scenes`), run by `check.mjs` and each alone: the words and where they are laid, and the radio, the scene player and each stage flown with the story listening |
| `tools/pictures.mjs` | Photographs the same moments of every stage before a change and after it, side by side, and times them |
| `tools/story.mjs` | Prints the script in the order the game says it |
| `tools/serve.py` | A local server that never lets the browser cache, and takes all the page's requests at once |

## Models

The enemies and the bosses are modelled in Forma and exported as GLB
(the scripts are in `assets/models/src`). A model's material names decide how
the game treats each face: names starting `glow` are lamps, `frame` is the
dark inner structure, and anything else is armour. The colours come from
`PAINT` in `src/art/materials.js`, by material name, so repainting needs no
re-export. Forma is Z-up with the front at +y; the exported GLB is Y-up,
facing −Z. The mech is separate parts (torso, thigh, shin and so
on); `src/art/mech.js` holds the joint positions that assemble them. Its guns
(`rifle`, `lance`) are modelled about their own grips and hang from
the grip in each hand, so they follow the arm; `MUZZLE` there says where each
one's shots leave from, and must be kept in step with the model.

The player's mech and the rival's frame have no files. The page builds them as
it loads, from `src/art/mech_model.js` and `src/art/rival_model.js`: lists of
corners, each made into a faceted block with a chamfer along every edge, with
panels, vents and bolts laid on its faces (`src/art/hard.js`). To change one,
edit its file and load `gallery.html` again; there is nothing to export. The
numbers are in the same axes as Forma's: x to the right, y forward, z up. The
joints are in `src/art/mech.js` and `src/art/rival_joints.js`, and must be kept
in step. The check builds every shape and makes sure it is closed.

The enemy's flyers, gunships, turrets and mines are written by one script: `node tools/foes_model.mjs --export` rewrites
`assets/models/src/foe.forma` and exports a `foe_<look>.glb` for each look
(and `foe_post.glb`, the foot every turret stands on). Exporting needs Forma's
`forma-3d-mcp` on PATH, or its full path in the `FORMA_MCP` environment variable. To add a look: write
its part there, name it in `FOE_LOOKS` in `src/stage.js` and give it a size
in `LOOKS` in `src/art/foes.js`, then put it in a stage's `foes`.

The blade down each of the rival's forearms is a part of its own (`edge`), so
that at the dish it can be put away for the great blade (`great`, the two
locked into one, held in the left fist).

The walker is made in Forma too: `node tools/walker_model.mjs --export` rewrites
`assets/models/src/walker.forma` and exports `walker_*.glb`, at a sixth of the
size it has in the game. Its hull is cut from the same block as the rules use
(`WALKER_HULL` and `WALKER_CUTS` in `src/config.js`), so what is seen is what
stops a shot: change it there, and export again.

And the lancer: `node tools/lancer_model.mjs --export` rewrites
`assets/models/src/lancer.forma` and exports `lancer_*.glb`. Its waist and its
grip on the pike are in `src/art/lancer.js` too, and the two must agree.

And the engine: `node tools/loco_model.mjs --export` rewrites
`assets/models/src/loco.forma` and exports `loco_*.glb`, at an eighth of its
size. Its hull is cut from the block the rules use (`LOCO_HULL` and
`LOCO_CUTS` in `src/config.js`), and its gun is modelled about the point it
turns on (`LOCO_TURRET`): after changing those, export again.

And the crab: `node tools/crab_model.mjs --export` rewrites
`assets/models/src/crab.forma` and exports `crab_*.glb`, at a sixth of its
size. Its shell is cut to the block the rules use (`CRAB_HULL` and
`CRAB_CUTS` in `src/config.js`); the lengths of its legs and arms, where its
hips are and the jaw's hinge are in `src/art/crab.js` too, and the two must
agree.

The models have no texture coordinates. The mech's panel seams, studs and
wear are two tiling textures drawn in code (`src/art/surface.js`) and laid on
from three sides in each part's own space, so they stay put as the part moves.
