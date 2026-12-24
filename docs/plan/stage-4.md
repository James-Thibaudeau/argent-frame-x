# Stage 4: Dawn Line

The fins are the rival's own vanes, drawn off its rig; they have no model of
their own. The flagship is drawn whole, in `src/art/flagship.js`: its bow down
the flank, the well over its back at the breach, and ahead of both the main
hull. That hull has a cut-back face with lit decks and trenches across it,
tiers stepping up and back to a wide, low bridge with masts, wings with guns
and engines, and red running lights and strobes, with the sunrise on its
edges. Its doors, the falling frame and the gantry each have a name of their
own in the HUD's box.

How big it all is, settled:

- A window is one size on every ship (`src/art/armour.js`), as big as a person
  needs. That is what says how big a ship is, so nothing is ever scaled up
  with its windows on it. Plates of armour come in three sizes, and between
  the busy ones there are large plain ones.
- The two fleets are told apart by shape before colour (`src/art/fleet.js`).
  Ours are long and slim, with a raked prow, decks stepping up to a tower aft,
  and blue plumes. Theirs are blunt, with a hammer of a head, fins over and
  under the stern, and red plumes. Red is theirs alone.
- The flank is a belt of armour, which is the wall of the way, with a trench
  over it and one under, and gun decks standing out past them. The trenches
  hold pipes, guns and hangars. Nothing near the way stands out past the belt,
  because the camera is there; and nothing stands on the deck just before the
  hole, whose frame must show whole.
- The flagship's stern has the same depth as its face, in much darker paint,
  because the sun rises straight on to it and the two mechs must stand out
  against it. Nothing of it stands in the bay's mouth, and its engines burn
  until it goes up.
- The cruiser blown apart is one of theirs, of the same make: whole, then two
  sides torn open on their decks and rooms. A chunk in the way is a piece of
  its hull with rooms in it, a plate a piece of its armour. Edges just torn
  glow orange, so that what is in the way shows against the dark. No room in
  the way is lit red, which is for what shoots.
- The planet's night side (`src/art/planet.js`) is one map of light: lit
  shores, a few great cities down to thousands of villages, and roads between
  them, thick to thin. Close to, the map is broken up into sharp points.
- The low tier draws the map alone, with no points and no cloud, and leaves
  the smallest plates off the ships.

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
- **The broadside** is the crossfire's set piece. The two ships are firing at
  each other, and the tube is in between. Each battery has a place on the path
  and a rhythm of its own. A thin line across the tube shows where one fires,
  and brightens through its count; then for a moment the fire is there. First
  single beams: a bar of light across the tube at one height, to go over or
  under. Then curtains: a whole battery at once, a sheet from the tube's floor
  to its roof. Nothing steers round a curtain. It is crossed by arriving while
  it is dark, which is the throttle's job, and its rhythm can be read from
  well short of it. Last, two curtains close together and out of step, where
  only one stretch of speeds gets through both. It is not the barrage again:
  the barrage is aimed at the mech, so any change of speed gets clear of it; a
  curtain keeps its own time, so the right speed has to be found. What is in
  one when it fires loses two hull, dashing or not, as under the barrage.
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
  on the wreck and the flagship are the turret; mines are the mine. The ships
  of both fleets, their beams and flak, the fighters that are only scenery,
  the wreck and the planet are made in code. In the crossfire the two lines of
  battle are ship after ship, some 440 apart hull to hull, as capital ships
  trading fire at long range would be, with the way open between them.

## The arena: the relay hall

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
  that moves the lock, built for stage 3's walker (`docs/PLAN.md`, Controls on every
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

## The way out

The first time the path picks up again after a boss, which the plan has
meant to have from the start (see Boss fights in `docs/PLAN.md`). It is this stage's set piece,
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
