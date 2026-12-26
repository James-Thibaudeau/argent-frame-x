# Story and cutscenes

The game has a story already, in what its stages show: a colony invaded, a
rival met three times, a stone coming down. This section says what that story
is, who is in it, and how the game tells it: orders on the briefing card,
lines on the radio while the mech is flown, and scenes in the game's own
engine at the places where the mech is not flown anyway. Every line of it is
written out below, stage by stage, and is in the game as written.

Settled, from the owner (2026-12-19):

- Cutscenes that tell the game's story, in the game's own engine: its
  models, its places, its camera. No video, no drawn stills.
- Some of them are conversations with the rival.
- Conversations are text. There is no voice-over.
- The enemy is revealed as an evil AI.

Everything else here is proposed, the story included. The names are working
names, as the stages' are.

## The story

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
  Meridian's warden in stage 1, the walker's core in stage 3 (it burns violet
  as it dies), the hangar door's projectors and barrier, and at the end the
  room the game finishes in and the lamps of the thing in it. Violet is Helm's
  light, never its paint: it is the colour of a lamp, a barrier, a line on the
  radio. The art has all of it (`PAINT` in `src/art/materials.js`,
  `src/art/door.js`, `src/art/core.js`); the story only says what it means.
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
  violet only in its lamps (`armor_rust` and `armor_umber` in `PAINT`, and see
  Stage 6, The arena: the core). Violet is what it lights, and rust is what it
  is. It reads at once as old, and that is the last thing learnt: this is not
  a new weapon that went wrong but the Directorate's oldest servant, doing
  what it was asked. It is rust for the reason its soldiers are under the
  stone. Helm spends on a thing what the thing needs to last, and it has never
  needed to last longer than the next war. The fleets have been built new
  round it many times over, and it has not once been painted.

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
to burn, and the last picture is the plateau by night under a sky of falling
stars, and one blue light coming down over the peaks. Over it the radio says
three things: Lantern calls the pilot home; the home fleet tells every
Directorate soldier on the ground to stand down and look up; and Lantern
reports a second beacon on the plateau, by the dish. A charcoal frame, with
its lamp lit. Rook's last line and the pilot's answer close the game (see The
script, stage 6). Whether the rival lives is still the owner's to settle (see
What is left, in `docs/PLAN.md`). After it come the credits.

## The cast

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

- The rival's bar in the HUD reads Rook from stage 2, and the crab's Helm once
  the face is open (`FOES` in `src/hud.js`).
- The Argent Frames are named for the colony's silver. The Rook Frame is
  named for a piece on a board, and it was Helm that named it: its strongest
  piece, which goes in straight lines, as the rival's rush does. The rival
  has always taken it for the black bird. Nobody says which it is, and Helm's
  line at the door ("ROOK FRAME. YOU ARE COUNTED LOST.") is where it can be
  heard. (The two frames are one design, and whose it was first is a thing a
  later story could use.)

## How it is told

Three ways, by how much each takes from the player.

**Orders** take nothing. They are two or three sentences on the launch
briefing, under the stage's name and over its `brief`, which stays as the one
line it is. They say where the mech is going and why.

**Comms** are lines on the radio while the mech is flown. They take nothing
either: the level never stops, on the path or in a fight, and no control is
taken or changed.

- **The box** is one strip across the top of the picture under the progress
  bar: the heading in its colour, and the line, two rows at most on a phone
  held on its side. It is not the HUD's warning box, which keeps its place and
  its job, and it never covers the reticle or the touch controls.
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
  time. The fire control finishes the line, and then takes the next. A line
  waits for that, or moves on by itself: an option, and waiting is what it is
  at first. One that moves on stays up for a slow reader once all of it is
  there: 2.2 seconds, and 0.08 more for each letter. The fire control and the
  skip work the same either way.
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
- **Music:** under a scene the stage's suite is down to its drone and pad. The
  two bars of build-up into a fight begin as the scene ends, not as the mech
  comes through the gate. Helm's lines have a sound of their own, low, and the
  same one each time, so that the voice is known before it is named.
  (`docs/MUSIC.md`, Cutscenes and the radio.)
- **The option:** story in full, radio only, or off. Orders are always
  shown. The save keeps it. It is set in the options, or from the address:
  `?story=full`, `?story=radio`, `?story=off`.

## The script

Every line the game says. A line in a scene is 90 letters at most, and one on
the radio 72. `id` is the scene's name in the data and in `?scene=`. "On" is
the simulation's event that begins it.

### Stage 1: Station Meridian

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

### Stage 2: Ilmara Coast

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

### Stage 3: Veyra by night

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

### Stage 4: Dawn Line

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

### Stage 5: Sorrel Flats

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

### Stage 6: Starfall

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

## How it is built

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

## As built

The parts are the words (`src/story.js`, `tools/story.mjs`), comms
(`src/comms.js`), the scene player (`src/scene.js`) with every scene of the
six stages directed, poses on the mech's and the rival's rigs, the save's part
(version 5: the scenes seen and the story option), and the ending's lines with
the second lamp. The words are the script above, mark for mark. What follows
is where the building differs from what is written above, or adds to it.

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
- The story option is in the options menu; `?story=full`, `radio` or `off`
  sets it as well, and the save keeps it.
- So is whether a scene's lines wait or move on (`lines` in the save, version
  7). `stepShow()` is told at every step (`auto`), so one changed from the
  pause card in the middle of a scene works at once, and a line that has
  waited gets its time from there. `readTime()` in `src/scene.js` is how long
  a line stays. While lines move on, the box has no blinking mark: that says
  a line is waiting. The names of the two controls stay, as both still work.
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
  picture, and the credits wait for the last. The second lamp is an ember
  at the foot of the bowl (`src/art/ending.js`), up as `second-beacon`
  begins.

**The credits** (`src/credits.js`)

- They roll over the last picture, at the side the result comes up on, and
  then it does. They say, in order: the title, who the game is by, the cast,
  the six stages, what the game is made with, and thank you for playing.
- Who the game is by is `MAKER`: James Thibaudeau, as the owner asked
  (2026-12-25). Were it empty, that part would not be there at all.
- The cast is the table above, shorter: a `name` and a `part` for each in
  `CAST`. ???? has neither, since it is Helm.
- Made with: three.js and Tone.js, each under its MIT licence, and Forma, which
  the enemies and bosses are modelled in. The type is the player's own system's,
  so there is no typeface to credit.
- 30 to 60 seconds, whatever the size of the window, the same number of the
  screen's dots every frame.
- Skipped by holding the control that skips a scene, or the touch screen's
  button. Holding is always asked, though a scene seen before goes at a press:
  the save does not say whether they have been seen, since they change nothing
  in it.
- Each time the game's end is reached, and not in practice. Once stage 6 has
  been cleared they are in the options too, beside the way back, and go back
  there. From there anything that leaves the options ends them as well.
- The sound is the last picture's, which goes on: the quiet drone, with no
  track over it. A call still being said goes on being said.

**Poses** (`POSES` in each rig; the gallery shows them with `&scene=`)

- The mech: `still`, `ready`, `hang`, `lookup`, `guard`.
- The rival: `still`, `back`, `rest`, `kneel`, `lookup`, `away`, `ward`,
  `half`, and from the directing `lean` and `over` (the dish), `kneelup`
  (the hall's end) and `aside` (out of the ship). At the dish it holds
  `lookup` in play as well, while it looks up.
