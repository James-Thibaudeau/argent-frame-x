# Stage 5: Sorrel Flats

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

**The train is the level.** This is the stage's own idea.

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
- **Its wheels are heard on the rail joints,** in time with the tune: a double
  clack on the hats' own accents. They come up over the run-in, are louder the
  nearer the mech is to the cars and on the side they are on, go on beside
  the battle car and in the storm, dulled, and run down with the wreck. They
  are never over the music or a warning. How they keep time is in
  `docs/MUSIC.md`.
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
| 8418 | Armour | open, 44 x 24 | The storm ahead, a brown wall across the sky | The forward half, and what the train is carrying out: machines lashed down under covers, gun cars two and three together, with flyers and gunships from the first of it. The things by the track, each gone past the one way it points. A repair. |
| 12532 | Into the storm | open, 32 x 20 | Brown dark, lamps | Through the storm's front. The tube closes to what can be seen. Cars and enemies arrive as lamps before they are shapes, as the carrier does. A turret on every car, the last escorts, the engine's lamps ahead, and in at the gate beside its tender. Short. |

- **The cars** are a few kinds, used again and again: a flat car (low, with
  a load or a gunship on it), a box car and a tanker (tall), a gun car (a
  turret or two on its roof), a flak car (four), a carrier car (racks of
  drones, which leave as flyer waves) and a crane car, whose jib reaches out
  over one side. The train is a list of them in the stage's definition, and
  what is solid and what is drawn both come from that list.
- **Things by the track.** The line has furniture of its own: signal gantries
  over the track, loading towers beside it, and bridges. They are fixed to the
  ground, so they come down the train at its speed on top of the level's,
  whatever the throttle. Each fills the tube but for one way past, and says
  which: low, high, left, right, or low on one side. Flying high is no way
  past them all, and no two running are gone past the same way.
- **Nothing new to model for the path.** The guns on the cars are the
  turret, what the carrier cars let go is the drone, and mines are the mine.
  The plain cars, the track, the desert, the canyon and the storm are
  scenery, made in code, and so is the battle car. The engine is a model.

As built: the stage is 13680 long, with the gate at 14080. The train was first
built half the size it is: from playing it, every car, the engine and the
storm's cars are twice that, a car 18 wide and the tallest 30 high, and the
stage is longer for it, with every car kept. It is 142 cars, laid end to end
from the tail at 2400 by `layTrain()` in `src/stage.js`, in five groups (the
tail, freight, the battle car, armour, and the storm's), 6 apart; the last
five are the arena's own train, the two outside its wall and the box car, the
flat car and the tender inside it, so the train runs on through the gate
(between the tanker and the box car) to the engine's back unbroken, solid and
drawn on the path as in the arena (see the arena's as-built note on the gate).
The sections are where the cars put them, as the table has them: freight from
4724, the battle car from 7998 with the car at 8108, armour from 8418, the
storm from 12532. A low car is 8 to 22 high, with room over it; a tall one is
26 to 30, and freight's tube is 20 high, not 24, so that over a tall car the
slot is between 4 and 11 across the mech, never more: most of the tall cars
are there, and armour carries loads under covers instead. Each car is solid
boxes, cut into steps where the floor is not quite level. A gun car has one
turret, two or four on its roof (the flak car is the four); a car marked with
a side has one on its flank, and a crane car a jib out over that side, solid;
a carrier lets a flyer wave go. That is 52 turrets in all. The pilot had to
learn one thing for it: an obstacle that starts too soon after the one it is
getting round (the next car) is looked at as well.

On the approach the train is drawn short of its place by
`LAG * (1 - s/2000)^2`, with `LAG` 700 (`stage.lag`), so it is going away
from the mech along the line until the run-in, beside it at 2400 whatever
the throttle did, and never where the approach has anything standing; the
ground picks up the train's speed over the run-in (`stage.ground`). From the
flats the tail is inside the cut and the mesa hides it, so what is seen at
the end of the line is its dust, hanging high over the canyon behind it.
The light goes from morning to noon by the train, dims from 1500 before the
storm, whose front is a wall of dust across the whole horizon as the train
runs at it (a curtain far wider than the arena, below), and is
the storm's own from just inside it, with its wind. A car between the camera
and the mech is cut away about the mech, with a clean edge and no wider than
that however near the camera it is: the rest of it stays whole. All of it is
`src/art/desert.js`, and the cars `src/art/cars.js`, which the storm's arena
uses too.

The cars are flown over, so it is their tops that are worth looking at. No two
near each other are the same: which of its kind a car is comes from its place
in the train (`numbered()` in `src/art/cars.js`), and says what it carries, its
paint, and its number, painted on the roof to be read from behind and above.
Paint is worn through at the edges, sand lies on what faces up, and dust goes
up the sides. All of it is inside the box the rules have for the car. A gun
car's roof is kept plain and dark, with an ochre ring round each gun: loads and
bright paint near a turret hide it.

The sand on the wind is `src/art/blown.js`: sheets of it off the dunes' crests,
over the cars and off their edges, more of it and faster by the throttle, dust
along the train's foot, and the plume over the last car as seen from the
approach. Three things were found in making it. Sand is thin streaks and dust
is thick puffs, and either drawn as the other looks wrong. By day both must
cover what is behind them: drawn as light they are lost on the sand. And they
are drawn before any shot or mark, so that none is lost in them.

The storm is `src/art/stormfront.js`, from the path and from inside: round
heads of cloud of three or four sizes, each its own size of tile, angle and
speed, so that no tile shows and it rolls. Folds in place of round heads look
like bark. Lightning is in it, not on it: a stroke lights the cloud about it
from behind, thick parts less than thin, and is a light in the shader, so it
throws none on the train. From far off the small heads are taken out of its
outline, which is a long low bank, or it looks like a line of trees; its foot
thins out into the sand close to. The sand in the air of it is drawn out along
the way it goes: as round dots it was snow.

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
side)`: nine in armour, about 410 apart. They were first a beam, a tank on
legs and a deck on piers, five of them, and nearly all could be flown over;
from playing it, each now fills the tube but for one way past, which `wayOf()`
names:

- A signal gantry has boards from just over the roofs to past the top of the
  tube: go low, beside the train. With a `side` it is walled to the sand on
  that side as well: go low on the other.
- A loading tower fills one side of the line, and its floor reaches over the
  train: go round on the other side, at any height.
- A bridge is walled in to the train on both sides: go high, over its deck.

As the mech passes `at` one comes in 1000 ahead (`TRACK_AHEAD`), standing on
the sand, and goes by at the train's speed (`SAND_SPEED` of the base speed,
whatever the ground is doing there), so it is met 375 to 615 on, by the
throttle; it is let go 40 behind. On its way it goes over every car between,
so what is over the train is made to clear them: the stage works out how tall
the tallest thing it passes over is, a car, a jib or a turret (`fitTrack()`),
and a gantry's boards are 1.2 over that, a tower's floor 1 and a bridge's deck
2.6. Where a low car is under it that leaves a gap along the roofs, which the
tall cars shut: it can be threaded, and no line flown straight goes through
three of them running. What stands beside the train comes in to 10.4 of the
line (`WALL`), so none is laid where it would pass the crane's jib. Flying
into any of it is a crash, as into anything else.

Which way to go is said two ways: the sand glows red where it is shut, and the
HUD's box has the words ("go low, on the left"). Nothing marks the safe way:
it had lit blue arrows, on the thing, on the sand and in the box, which were
too much, since the red was enough. Where it is shut there is a red line on the
sand 480 ahead of it (`TRACK_LINE`), with a low glow standing on it so that it
is seen from low down, and a faint band from the line back to it. Once the
line reaches the mech the box names the thing, with how long until it is met,
which way is past it, and whether the mech is clear where it is
(`trackWarning()`); 480 is long enough to get there from anywhere in the tube,
flat out. In the side-on camera left and right are the far side and the near.
None comes while the level is held at the battle car, and
none goes into the storm's fight. The models are made in code
(`src/art/trackside.js`). The autopilot sees each where it will be when they
meet, and goes round it as it goes round anything, after the cars; it had to
learn for it to take a way round that it can get to without going through
something, or failing that to keep its height or its line, as under a jib. For
these it now goes by the way past (`wayAhead()`), from 3.2 seconds out, and
does not dodge a shot back out of it. The flyers and gunships go past each the
same way (`flyPast()`), or they would be seen to fly through it.

Armour was quiet for its first stretch, just after the battle car, which is
the wrong place for it. Flyers and a gunship are now there as the level lets
go, the cars are loads and gun cars sooner, and the check holds it to a dozen
enemies in the first 700 and never two seconds with none ahead.

## The battle car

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

## The arena: the engine, in the storm

A stretch of track inside the storm, and the first arena that is going
somewhere. A drum, 150 in radius and 70 high, that travels with the engine.

- **The wall is the storm:** sand going round, too thick to see or fly in.
  It is how far the engine's lamps can be followed. A mech that flies into
  it is turned back, as by any wall. The roof is the storm's lid, with the
  sun a dull disc in it, and lightning goes off in both.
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

## Flying off

With the engine gone the train is dead. The sand going by under it slows and
stops: the ground has not been still since the tail. The wreck burns on the
line. The mech turns away from it, climbs through the storm's lid into clear
sky and sun, and goes. The stage is called clear when it has gone, as a
stage is when the rival has.

- It is not flown. The mech is the player's until the wreck has stopped,
  and then goes by itself, for the two or three seconds it takes.
- It is not a way out, as stage 4's is: nothing chases the mech and nothing
  can be lost in it.
- **Music:** only the drone once the gun is gone, as after any boss, the
  wheels slowing until the wreck has stopped, and the wind dropping away as the mech comes out on top of the storm.
