# Stage 3: Veyra by night

The colony's capital, held by the enemy, on the same night stage 2 ends in.
Rain, searchlights, lit towers. The stage runs over the rooftops, down into
an avenue between the towers, under the centre through a road tunnel, and out
into a shockwave that puts out the city's lights and the mech's power
together. The mech comes down in the street and runs, with nothing but its
blade, until the power comes back. Then it flies again, to the plaza where
the machine that made the shockwave stands: a walker on four legs, as tall as
the buildings round it. The names are working names.

The fight alone is tried with `?arena=plaza` (key 8 on stage 1) and the run
alone with `?path=street` (key 0), as practice that pays nothing.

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

## The blackout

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

## The arena: the central plaza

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
a part is destroyed. Each leg shows its own damage: its red burns away as it
is hurt, and one destroyed is a black stump, with the hull burnt round its hip
(Art direction in `docs/PLAN.md`).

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

## In detail

How it was settled, where the design above left it open. The numbers are the
`POWER_`, `RUN_` and `WALKER_` ones in `src/config.js`.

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

And running on the path:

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
- **The practice street** is 2900 long: the end of the underpass, the avenue,
  the run, the power back with a few waves, and the plaza with its walker. It
  is in `PATHS` in `src/stage.js`, and the stage lays the same run.
- **The camera** comes down with the mech and goes past the wreckage as the mech
  did: under what hangs, round what is tall.
- **The wave of light** that puts the street out comes up the avenue from where
  the plaza is. Nothing is seen to make it yet.

And what is in the way of the run:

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

And the city:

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
- **There are rooms behind the lit windows** (`src/art/rooms.js`), worked out in
  the shader from where the eye is, with nothing modelled: an office, a flat or
  a shop, with its lamp, its back wall, furniture, blinds and now and then
  somebody standing. A window only a few pixels across is the plain patch of
  light it always was, so that far towers do not shimmer. A room is lit by the
  same rule as its window, so it goes out and comes back with its floor.
- **The road takes the signs' colours** (`src/art/puddles.js`): a table along the
  path says which signs hang where and whether they are lit, and each point of
  the road works out which of them it shows. The water in the hollows has the
  rain's rings in it, which bend what it shows, and drops splash round the mech.
  Neither shows by a light that is out: in the blackout the road is dark.
- **Steam stands over the grates** in the pavement (`src/art/steam.js`), all of
  them outside what the mech can fly in, so that it never comes between the
  camera and a lancer, a mark or the way.
- **Cloth and cables move in the wind** (`src/art/cloth.js`): flags and poles on
  the roofs, the enemy's banners down the avenue and round the plaza, awnings,
  and cables from lamp to lamp and across the street. They are drawing only and
  hang clear of the way. They say how they moved in `gSway`, or they smear.
- **The low tier** has the windows as plain patches of light with a shape or two
  in them, one set of rings, fewer cables, and none of the furniture. It is told
  by the size of the picture (`tellFine()` in `src/art/rooms.js`).
