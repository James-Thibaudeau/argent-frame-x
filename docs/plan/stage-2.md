# Stage 2: Ilmara Coast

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

## The path in detail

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
  with a gap, two across the tube, two pairs.
- **It grows with threat** (`BARRAGE_THREAT_*`), by the points over the 4 a
  new mech has here. The guns fire again after the line at 7350 from threat
  8, and after the one at 7000 as well from 12: a line of its own, 2.2 s
  after the first is laid and so just after it lands, aimed at the speed
  the mech has by then. After a line with a gap it leaves the other side
  clear. A gap is half a unit narrower for each point, down to 11. It stops
  at threat 12; the shop goes to 17. The warning, the depth, the water and
  the pairs never change, and at threat 4 it is as it always was.
- **There is always a way out of it with the throttle alone.** The check
  works the lever every way through each line and the next, and wherever a
  line is laid there has to be a way out. That is what settled where the guns
  fire again and when: at 2.6 s, with the water down, there were ways of
  dodging the second that the next line caught.
- **A pair is moved for a mech that would have no plain way out.** Holding
  speed is what is safe in one, and a mech just off a boost (or a crash)
  cannot: its speed is still on its way to its throttle's setting. So as a
  pair is laid, the simulation works out whether leaving the throttle, opening
  it or braking gets clear, begun 0.3 s after it shows (`BARRAGE_REACT`) and
  whenever up to then a boost is let go. If none does, the pair is laid about
  where the mech will be with the boost let go and the throttle left alone, so
  doing nothing is safe. Any other mech gets it where it always was. The HUD's
  "in the line" goes by where the mech will be, not by its speed at that
  moment. Stage 6's flak pair is laid by the same rule.
- **The land is one function of where a point is** (`src/art/coast.js`):
  how far it is from a straight shoreline decides sea, sand, scrub or
  forest, so the sea is one flat sheet. The tube is cut into that, which is
  what makes the trench. Trunks have buttress roots and painted bark, and the
  trees stood in the way have limbs and a ring of marker light at the heights
  that matter. Sun in the trench is soft round beams with a pool of light
  under each, never flat sheets; those of the deep wood come through gaps in
  its roof, a few together, all leaning the one way.
- **A crown is a body and leaves on it** (`src/art/forest.js`). The body is
  one closed skin over a heap of boughs, and casts the shadow. On it lie
  small cards with a spray of leaves cut out of each: many on a crown close
  by, fewer and larger further off, none far away, where the skin's painted
  leaves are enough. A card shrinks to nothing before it goes, so nothing is
  seen to change. The cards are chosen again for every picture, crown by
  crown, and only for what is in sight: that is what makes the forest cost
  less than the plain one did. The trees that are obstacles stand where their
  boxes are.
- **The ground between is grown over:** ferns and broad leaves on the floor of
  the trench, low in the middle where the mech flies and tall along the walls,
  heads for the trunks at the top, boughs through the deep wood's roof. They
  are only close by, and only drawing: nothing here is in the way.
- **The leaves are painted in code** (`src/art/leaves.js`) as shade and tilt,
  not colour, so the light falls on each leaf and each tree has a green of its
  own. The wind moves the cards and the plants, not the bodies.
- **The shore** (`src/art/shore.js`) is one sheet from the bank to where the
  water lies flat, so sand and sea have no seam. The water's edge wanders about
  the straight shoreline. Waves come in, break and run up the sand and back,
  leaving it wet and dark; above that are ripples, a line of what the sea left,
  and stones. The waves are one formula of place and time, for the shape and
  the colour both. They stand up out of the sea, so what must know water from
  sand (a burnt mark) asks where the water's edge is (`EDGE_GLSL`), not how
  high a point is.
- **The beachhead's smoke** (`src/art/plumes.js`) is columns of puffs that rise,
  swell and lean with the wind, lit on the sun's side and by the fire below.
  They are always behind a kill's smoke, and say so (`userData.behind`).
- **The light is a list of moments by distance** (`DAY` in the same file):
  afternoon, shade with shafts of sun, gloom, sundown, dusk, night, and at
  the gate the lamps every arena is lit by, so the deck looks the same
  reached by the path as loaded on its own. Each moment also says how
  enemies are drawn against it: with the low sun behind them they are dark
  shapes with their lamps turned up, and by night they are as anywhere else
  (`world.foe`, which `src/render.js` reads; the station leaves it at 1).

Its music is its suite (`docs/MUSIC.md`).

## The arena: the carrier's flight deck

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

## The duel in detail

The duel can be loaded by itself with a development key, 7 on stage 1, as
practice that pays nothing.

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
