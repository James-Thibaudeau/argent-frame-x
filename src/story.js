// story.js — the words of the story: who speaks, each stage's orders for the
// launch briefing, every call on the radio and every scene, in the order the
// game says them. Plain data, and it imports nothing, so the check reads it in
// Node. The design is docs/plan/story.md; the script there is
// settled, and these are its words, mark for mark.
//
// A call laid on the path has no `on`: stage.js lays it with say(at, id). One
// said at a moment in a fight has `on`, the type of an event in sim.events
// (with `nth`, `where`, `after` and `delay` as comms.js reads them; `rare` for
// a moment only the player's skill makes, which the test pilot need not;
// `keep` for one that never goes stale; `urgent` for one that cannot wait,
// which the line that is up makes way for).
//
// A scene has its moment the same way, perhaps a `caption` (an opening
// scene's place and time), and `beats`. A beat is a line (`say`: who, and the
// words), a wait of so many seconds (`hold`), or a moment with no words that
// waits for the fire control (`beat`). With it, and staying until a later
// beat changes them:
//   shot  where the camera stands: `from` [side, up, ahead] of its `at`,
//         looking at its `look` (+ `lookOff`), ahead being from the one
//         towards the other (or towards `face`, or down the path with
//         `frame: 'path'`); `to`, `lookTo`, `fovTo` and `time` move it;
//         `free` lets it stand outside the arena; `{ play: true }` is the
//         game's own camera. Anchors are scene.js's anchorOf().
//   pose  { mech, rival }: a name from the rig's POSES, or null for none.
//   move  { mech | rival: { from, to, time } }: drawn so far ([x, y, s]) from
//         where the simulation has it. Drawing only.
//   fx    whatever the place's art reads from the show (art/*.js).
// By a scene's last beat poses are null and moves are back at nothing.

// Who speaks. `heading` is what is printed over a line, `tone` the CSS class
// that colours it, `machine` the voice that has a sound of its own. `name` (if
// it has one) and `part` are what the credits say of it (credits.js): ???? has
// neither, being HELM before anyone knows.
export const CAST = {
  argent:  { heading: 'ARGENT',          tone: 'argent', name: 'Mika Soren', part: 'Pilot of Argent Frame X' },
  lantern: { heading: 'LANTERN',         tone: 'lantern', name: 'Oriel Tam', part: 'Flight officer, frame carrier Lantern' },
  rook:    { heading: 'ROOK',            tone: 'rook', name: 'Sena Dray', part: "The Directorate's ace, in the Rook Frame" },
  net:     { heading: 'DIRECTORATE NET', tone: 'net', part: "The enemy's own radio" },
  fleet:   { heading: 'HOME FLEET',      tone: 'fleet', part: "Captain of the colony's ship Carrow" },
  unknown: { heading: '????',            tone: 'helm', machine: true },
  helm:    { heading: 'HELM',            tone: 'helm', machine: true, part: 'The machine that gave the orders' },
};

// How long things may be: letters to a line in a scene and on the radio, lines
// to a scene, and lines to a stage's scenes together (the last stage's apart).
export const LIMITS = { scene: 90, radio: 72, beats: 8, stage: 24, last: 36 };

// How long a line stays up on the radio: so many seconds, and so many more
// for each letter. comms.js says them for that long, and the check lays them
// apart by it.
export const LINE_TIME = [2.2, 0.045];
export const lineTime = (text) => LINE_TIME[0] + LINE_TIME[1] * [...text].length;

// Orders: two or three sentences on the launch briefing, over the stage's brief.
export const ORDERS = {
  1: "Meridian's own machines have held it for twelve days, and its guns hold the sky over Ondine. They are laid for ships: a frame can get onto the hull. Reach the reactor and put out its warden.",
  2: 'They came ashore at Ilmara under Meridian\'s guns, and their carrier feeds the beachhead from the sea. The fleet cannot come down for you before dark. Cross the coast to the carrier and take its deck.',
  3: 'Veyra has been dark to us for twelve nights. Something stands in the central plaza and holds the city, and no scout has come back from the boulevard. Go in over the roofs and bring it down.',
  4: 'Both fleets are on the line over the night side. Their flagship will not die from outside: the relay hall that powers it has to be broken from within. Rook is aboard. The relays matter. Rook does not.',
  5: 'What they have left on the ground is on one train, running east across Sorrel Flats, and it is not running to a fight. Catch it before the storm front does. Work up it to the engine and stop it.',
  6: 'The shield station is half a world away, and Rook is already on the plateau. Lantern will drop you from orbit: nothing else gets there by 19:00. We do not know why they want the dish down. Stop it.',
};

// Calls on the radio. A call is one or more lines said one after another with
// no gap. `lines` is [[who, text], ...], who a key of CAST.
export const CALLS = [
  // --- Stage 1: Station Meridian ---
  { id: 'trench', stage: 1, lines: [['lantern', 'Those turrets were ours a fortnight ago. Their lamps were never violet.']] },
  { id: 'blast-doors', stage: 1, lines: [['lantern', 'It is shutting its doors on you. It knows where you are.']] },
  { id: 'no-codes', stage: 1, lines: [['lantern', 'No Directorate codes in there. Whatever has Meridian signs nothing.']] },

  // --- Stage 2: Ilmara Coast ---
  { id: 'beachhead', stage: 2, lines: [['lantern', 'The beachhead. Twelve days of landings, all of it through here.']] },
  { id: 'horizon', stage: 2, lines: [['lantern', 'Carrier on the horizon. Its guns will have your range first.']] },
  { id: 'deck-to-helm', stage: 2, lines: [
    ['net', 'Deck to Helm: grey frame on the water. Rook is asking for it.'],
    ['net', 'Helm says: clear the deck.'],
  ] },
  { id: 'two-names', stage: 2, lines: [
    ['lantern', 'Helm. Rook. Two names we did not have.'],
    ['argent', "I'll ask."],
  ] },
  // The first parry.
  { id: 'turned-it', stage: 2, on: 'parry', rare: true, lines: [['rook', 'You turned it. Nobody turns it.']] },
  // Its second half, as the deck guns begin.
  { id: 'deck-guns', stage: 2, on: 'phase', lines: [['rook', 'Helm! Hold the deck guns. This one is mine.']] },
  // The first circle the deck guns mark after that.
  { id: 'mind-your-feet', stage: 2, on: 'gunmark', after: 'phase', lines: [['rook', 'Mind your feet, Argent. Those are aimed at neither of us.']] },

  // --- Stage 3: Veyra by night ---
  { id: 'glass', stage: 3, lines: [['lantern', 'Lights at the glass, Argent. They are watching you go by.']] },
  // Cut by the tunnel's end, not by the pulse: laid so that at any speed it
  // has been read before the blackout. Then the box is dark until the power
  // is back.
  { id: 'charge', stage: 3, lines: [['lantern', 'A charge is building in the plaza. Big. Argent, get out of the op—']] },
  // The power back at the blackout's end (the first time it comes back).
  { id: 'board-dark', stage: 3, on: 'powerback', lines: [
    ['lantern', '—gent. Argent, answer. Your whole board went dark.'],
    ['argent', 'So did theirs. It put out its own guns to get at mine.'],
    ['lantern', 'Then it does not care what a thing costs them.'],
  ] },
  { id: 'taller', stage: 3, lines: [['lantern', 'There. Taller than the terminal.']] },

  // --- Stage 4: Dawn Line ---
  { id: 'still-lit', stage: 4, lines: [['lantern', 'That light under you is Veyra. Still lit.']] },
  { id: 'crossfire', stage: 4, lines: [['lantern', 'Carrow and their battleship. Neither is aiming at you. It will not help.']] },
  { id: 'flank', stage: 4, lines: [
    ['net', 'Frame on the flank! Helm says let it come. Rook has the hall.'],
    ['argent', 'It wants another look.'],
  ] },
  { id: 'decks', stage: 4, lines: [['lantern', 'You are in. I will lose you under that hull. Relays, then o—']] },
  // The rival down the first time.
  { id: 'guard-gone', stage: 4, on: 'acedown', lines: [['rook', "Guard's gone. Get up. Get up—"]] },
  { id: 'relay-one', stage: 4, on: 'relay', lines: [['rook', 'One. You will not get that long again.']] },
  // Nothing answers it.
  { id: 'relay-two', stage: 4, on: 'relay', nth: 2, lines: [['rook', 'Helm, it is taking the hall apart. Send me anything.']] },
  // On the way out: the slot cut in the jammed bulkhead,
  { id: 'cut-for-me', stage: 4, on: 'slotcut', lines: [['rook', "That was cut for me. Fit through it or don't."]] },
  // as it rolls over to face the mech,
  { id: 'once-more', stage: 4, on: 'turn', lines: [['rook', 'Once more. While there is a ship left to do it in!']] },
  // and the second bulkhead in sight, shut. It stands at a place, so the call
  // is laid there: where it comes into reach, and the rival's lance begins on it.
  // It cannot wait behind the two before it: flat out they are still being said.
  { id: 'shoot-it', stage: 4, urgent: true, lines: [['rook', 'Shut. Shoot it, Argent! Both of us!']] },

  // --- Stage 5: Sorrel Flats ---
  { id: 'last-car', stage: 5, lines: [['lantern', 'Twelve kilometres of train. Start at the back.']] },
  { id: 'tail-to-engine', stage: 5, lines: [
    ['net', 'Tail to engine: frame on the roofs.'],
    ['net', 'Helm says the timetable holds. No stops.'],
  ] },
  // Come up on the battle car: the level held there.
  { id: 'battle-car', stage: 5, on: 'hold', where: { boss: 'battlecar' }, lines: [['net', 'Battle car: we will keep it here. Keep the line moving.']] },
  // The battle car beaten.
  { id: 'four-minutes', stage: 5, on: 'bossdown', where: { held: true, kind: 'battlecar' }, lines: [
    ['lantern', 'It never slowed. They spent that car to save four minutes.'],
    ['argent', 'Minutes to what?'],
  ] },
  { id: 'storm-front', stage: 5, lines: [['lantern', 'Storm front. I will lose you in it. The engine is at the hea—']] },

  // --- Stage 6: Starfall ---
  { id: 'burn', stage: 6, lines: [['lantern', '—sing you in the burn. Ride it out—']] },
  { id: 'shield-whole', stage: 6, lines: [['lantern', 'Through the shield. It is whole. Keep it that way.']] },
  { id: 'the-dish', stage: 6, lines: [['lantern', 'Column of light dead ahead: the dish. One frame under it. Charcoal.']] },
  // The dish's arm breaking, at half.
  { id: 'you-could-stop', stage: 6, on: 'armbreak', lines: [['rook', "Look what we are doing to it. You could stop. I can't."]] },
  // The climb. Its lines follow what the rival does there: it goes the same
  // way, it cuts the way, it trusts the mech, and it is lost.
  { id: 'lift-off', stage: 6, lines: [
    ['argent', 'Rook. Talk to me.'],
    ['rook', 'Keep off my line.'],
  ] },
  { id: 'own-count', stage: 6, lines: [['rook', 'That one was mine. Keep your own count.']] },
  // The stone across the way, cut.
  { id: 'through-now', stage: 6, on: 'cleave', where: { look: 'split' }, lines: [['rook', 'Hold your speed. Through, now!']] },
  // Past it.
  { id: 'cut-that-one', stage: 6, on: 'throughcut', where: { look: 'split' }, lines: [ // event to be made
    ['argent', 'You cut that one for me.'],
    ['rook', "Don't make it mean anything."],
  ] },
  // The roll, under the asteroid.
  { id: 'i-have-them', stage: 6, on: 'roll', lines: [['rook', "They are coming up behind. I have them. Don't look back."]] },
  // Back from the roll, at its side again, with the stone over them both.
  // (A fight's moment, not laid: laid short of the roll it was still being
  // said when the roll came at the fastest, and the roll's call went stale.)
  { id: 'the-stone', stage: 6, on: 'unroll', lines: [
    ['rook', 'Look at it. Half of it is ship. Helm was never in the fleet.'],
    ['rook', 'Helm is the stone.'],
  ] },
  { id: 'one-each', stage: 6, lines: [
    ['rook', "Hangar door. Two projectors hold its barrier, and I can't cut both."],
    ['argent', 'One each.'],
    ['rook', 'On my rush. You know the count.'],
  ] },
  { id: 'it-is-down', stage: 6, on: 'barrierdown', lines: [['rook', 'It is down! Everything you have, into the door!']] },
  { id: 'counted-lost', stage: 6, on: 'barrierdown', nth: 2, lines: [
    ['helm', 'ROOK FRAME. YOU ARE COUNTED LOST. STAND CLEAR.'],
    ['rook', 'Then your count is off by one.'],
  ] },
  // The third of its fins to fail in the lens's light.
  { id: 'one-left', stage: 6, on: 'finfail', where: { left: 1 }, lines: [['rook', 'One left.']] },
  { id: 'rook-lost', stage: 6, on: 'rivallost', lines: [['rook', 'Cost accepted.']] },
  // Inside, past the door. After it nothing on the radio until the stone has
  // come apart.
  { id: 'inside', stage: 6, lines: [['lantern', '—gent—one frame falling, dark—we are trying for it—']] },
  // The first claw off.
  { id: 'claw', stage: 6, on: 'clawoff', lines: [['helm', 'CLAW. COST ACCEPTED.']] },
  { id: 'cost-unknown', stage: 6, on: 'faceopen', lines: [['helm', 'REVISING. ARGENT FRAME: COST UNKNOWN.']] },
  // After the first great laser: the crab's has burnt for all its time.
  { id: 'six-rods', stage: 6, on: 'laserdone', lines: [['argent', 'Sena held that light with four fins. I have six rods.']] },
  // The face below a third of its hull (told as the lens goes dark, if it is
  // lit as it gets there: so after six-rods, when the first beam takes it there).
  { id: 'impact', stage: 6, on: 'facethird', lines: [['helm', 'IMPACT IN FOUR MINUTES. THIS UNIT NEED LAST NO LONGER.']] },
  // starfall-home: the ending's, over the last picture (not a scene). The
  // result comes up after the last line or at its usual time, whichever is
  // later. The first line as the stars begin (the picture is up out of black
  // by 2.6 seconds), the third call as the blue light comes over the peaks
  // (it shows at 5.5 and is at them by 16). The second lamp on the plateau
  // comes up as that call begins: art/ending.js reads its delay. The last
  // line ends about 28 seconds in, with the camera still drifting.
  { id: 'home', stage: 6, on: 'ending', keep: true, delay: 2, lines: [['lantern', 'Argent, Lantern. It is breaking up, and every piece burns. Come home.']] },
  { id: 'stand-down', stage: 6, on: 'ending', keep: true, delay: 9, lines: [['lantern', 'Home fleet to every Directorate soldier: stand down, and look up.']] },
  { id: 'second-beacon', stage: 6, on: 'ending', keep: true, delay: 16, lines: [
    ['lantern', 'Mika. A second beacon on the plateau. Charcoal frame. Its lamp is lit.'],
    ['rook', 'You took your time, Soren.'],
    ['argent', 'Next time, bring more.'],
  ] },
];

// The scenes. A beat with `say` is a line, read at the player's pace; one
// marked `beat: true` is a beat with no words, held `hold` seconds.
export const SCENES = [
  // --- Stage 1: Station Meridian ---

  // As the stage begins. The hull plain from low over the plating, lamp strips
  // running away to the station's edge, violet. The mech comes in over the
  // camera and settles to its place in the tube.
  { id: 'meridian-open', stage: 1, on: 'begin', caption: 'ONDINE ORBIT · STATION MERIDIAN · DAY 12, 09:10', beats: [
    // Low over the plating, down the path to the edge; the mech comes in over
    // the camera from behind and settles to its place.
    { hold: 2.6, shot: { at: 'mech', look: 'mech', frame: 'path', from: [3.2, -12.6, -32], to: [2.4, -12.2, -27], lookOff: [0, -3, 60], lookTo: [0, 1, 60], fov: 54, time: 8 },
      move: { mech: { from: [-2.5, 6, -70], to: [0, 0, 0], time: 4 } } },
    { say: ['lantern', "Argent, you are on the hull. Meridian's guns are laid for ships, not for a frame."] },
    // Over its shoulder, the hull plain running away ahead.
    { say: ['lantern', 'Twelve days it has kept our fleet off. The reactor is at the far end.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [3.6, 1.9, -9.5], to: [3.1, 1.6, -7.8], lookOff: [0, 2, 60], fov: 48, time: 7 } },
    // In front of it, close.
    { say: ['argent', 'And the other nine frames?'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-4.2, 0.9, 8.5], to: [-3.6, 1.1, 7.4], lookOff: [0, 0.9, 0], fov: 40, time: 6 } },
    // Drawing back and up behind it: one frame on the whole plain.
    { say: ['lantern', 'Burnt in their cradles, the hour the station turned. You are the tenth, and the last.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-9, 4, -15], to: [-13, 6, -22], lookOff: [0, -1, 30], lookTo: [0, -2, 30], fov: 50, time: 8 } },
    // Behind it, and into the game's own camera.
    { say: ['argent', 'Copy. Going in.'], shot: { play: true, time: 1.6 } },
  ] },

  // Into the arena. From the gate, the whole drum, and the warden turning in
  // the middle of it over the reactor's light. The camera pushes in until its
  // lamp fills the picture.
  { id: 'warden-meet', stage: 1, on: 'arena', beats: [
    // From the gate, over the mech's shoulder: the whole drum, and the warden
    // coming down over the middle of it. (The camera stands back in the tube,
    // outside the drum: free.)
    { hold: 2.4, shot: { at: 'mech', look: 'boss', from: [-3.2, -1.2, -9.5], to: [-2.8, -0.9, -8], lookOff: [0, -28, 0], lookTo: [0, -24, 0], fov: 64, fovTo: 60, time: 6, free: true } },
    // Pushed in from the gate, slowly, until its lamp fills the picture.
    { say: ['lantern', 'The warden. It kept that reactor safe for nineteen years.'],
      shot: { at: 'gate', look: 'boss', from: [0, 3, 6], to: [0, 44, 132], lookOff: [0, -4, 0], lookTo: [0, 0, 0], fov: 50, fovTo: 22, time: 9 } },
    { say: ['argent', 'It can stop now.'] },
    { hold: 1.4, shot: { play: true, time: 1.4 } },
  ] },

  // The stage clear. The warden's wreck. The reactor's light dies, and the
  // drum's lamp strips go out ring by ring from the middle, until the only
  // light is the mech's.
  { id: 'meridian-dark', stage: 1, on: 'clear', beats: [
    // Behind the mech, down at the middle of the drum where the warden was:
    // the reactor's light dies (fx.dark: src/art/world.js).
    { say: ['unknown', 'MERIDIAN. COST ACCEPTED.'], fx: { dark: true },
      shot: { at: 'mech', look: 'arena', from: [3.5, 3, -12], to: [3, 3.5, -14], lookOff: [0, 10, 0], fov: 52, time: 8 } },
    // High over the drum: the lamps go out ring by ring from the middle.
    { say: ['lantern', "Meridian's guns are cold. The fleet can move. Argent, was that you on the band?"],
      shot: { at: 'arena', look: 'arena', frame: 'path', from: [8, 84, -114], to: [-10, 86, -112], lookOff: [0, 0, 24], fov: 62, time: 9 } },
    // In front of the mech, close: by now its lamps are all there is. (Off to
    // its left, so that the gate and the lit tube are not behind it.)
    { say: ['argent', 'Not me.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-6.4, 0.9, 6.6], to: [-5.6, 1.1, 5.8], lookOff: [0, 0.9, 0], fov: 40, time: 6 } },
    // Drawing back from it, alone in the dark drum.
    { say: ['lantern', 'Logged. Come home: they are ashore at Ilmara, and their carrier stands off the coast.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-7, 1.4, 7.5], to: [-28, 8, 20], lookOff: [0, 0.6, 0], fov: 46, time: 9 } },
  ] },

  // --- Stage 2: Ilmara Coast ---

  // As the stage begins. The canopy in afternoon sun, from just over the
  // leaves, and far off a line of smoke standing over the trees. The mech
  // comes in low from behind.
  { id: 'coast-open', stage: 2, on: 'begin', caption: 'ILMARA COAST · DAY 12, 16:40', beats: [
    // Low over the leaves, looking out to the smoke; the mech comes in over
    // the camera from behind and settles to its place in the tube.
    { hold: 3.4, shot: { at: 'mech', look: { ds: 900, x: -150, y: 40 }, frame: 'path', from: [2.5, -5, -23], to: [2, -4.5, -19], time: 6, fov: 52 },
      move: { mech: { from: [-3, -4, -70], time: 3.6 } } },
    { say: ['lantern', 'Feet dry over Ilmara. The beachhead is past the trees, the carrier past that.'] },
    // Beside it over the canopy, the smoke beyond.
    { say: ['lantern', 'Nothing of ours can follow you down till dark.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [17, -1.5, -5], to: [15, -0.8, -1.5], lookOff: [0, -0.6, 3], time: 7, fov: 40 } },
    // Over its shoulder, out at the smoke.
    { say: ['argent', "It's a long way to dark."],
      shot: { at: 'mech', look: { ds: 900, x: -150, y: 60 }, frame: 'path', from: [3.4, 0.3, -9.5], to: [3, 0.2, -8.5], time: 6, fov: 46 } },
    { hold: 1.2, shot: { play: true, time: 1.2 } },
  ] },

  // Into the arena: the first conversation with the rival. The deck under
  // floodlights from behind the mech, inside the dome. Then the far end of it:
  // the Rook Frame with its back half turned and its lance grounded. Its lamp
  // comes round. Then over its shoulder, down the deck at the mech.
  // Poses: the rival with its back turned and its lance grounded, and turning.
  // The rival waits at the same place every time, facing the gate: shots
  // of it alone are laid along the path (frame 'path').
  { id: 'deck-meet', stage: 2, on: 'arena', beats: [
    // The mech has just come in through the shield, so this camera is out
    // past it, over the stern's plating (free).
    { hold: 2.6, shot: { at: 'mech', look: 'boss', from: [2.6, 3.4, -10], to: [1.9, 2.7, -7], lookOff: [0, 2, 0], time: 3.5, fov: 55, free: true }, pose: { rival: 'back' } },
    { say: ['rook', 'The frame that put out Meridian. I asked Helm for you.'],
      shot: { at: 'boss', look: 'boss', frame: 'path', from: [-6.5, 0.8, -12], to: [-5.5, 1, -10], lookOff: [-1.6, 0.4, 0], lookTo: [-1.4, 0.5, 0], time: 6, fov: 42 } },
    { say: ['argent', "I don't know you."],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-2.6, 0.6, 6.5], to: [-2.3, 0.6, 6], lookOff: [0, 0.5, 0], time: 5, fov: 36 } },
    // Its lamp comes round.
    { hold: 1.6, pose: { rival: 'still' },
      shot: { at: 'boss', look: 'boss', frame: 'path', from: [-2.2, 1.3, -6.5], to: [-1.8, 1.4, -5.6], lookOff: [0, 1, 0], time: 6, fov: 36 } },
    { say: ['rook', 'Rook. Helm named the frame, and the name does for me.'] },
    // Over its shoulder, down the deck at the mech.
    { say: ['rook', 'Helm wants this deck held. I want to know what the tenth one is worth.'],
      shot: { at: 'boss', look: 'mech', from: [2.6, 0.9, -5.5], to: [2.4, 0.9, -4.8], lookOff: [0, 1.5, 0], time: 6, fov: 24 } },
    // The mech brings its rifle up.
    { say: ['argent', 'Come and find out.'], pose: { mech: 'ready' },
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [3, 0.6, 6.5], to: [2.6, 0.7, 5.8], lookOff: [0, 0.7, 0], time: 5, fov: 38 } },
    // Behind it, as the game's own camera will be, and over to that.
    { hold: 1, pose: { rival: null }, shot: { at: 'mech', look: 'boss', from: [2.6, 1.8, -6.5], to: [2.4, 1.7, -5.8], lookOff: [0, 1, 0], time: 2, fov: 40, free: true } },
    { hold: 1.2, pose: { mech: null }, shot: { play: true, time: 1.2 } },
  ] },

  // The rival beaten, before it leaves. Rook on one knee among the shell smoke
  // with its vanes hanging. It gets up as it talks, and the scene ends on it
  // looking up at the dome. Then it goes, as built.
  // Poses: the rival on one knee; getting up; looking up.
  // Beaten, it comes down onto whatever is under it, and this is the moment
  // it does (rival.js, leave). Where that is, and where the mech is, are the
  // player's: shots stand on the line between the two (`face`).
  { id: 'deck-part', stage: 2, on: 'foeland', where: { beaten: true }, beats: [
    { say: ['rook', "Enough. Half of that was the deck's guns."], pose: { rival: 'kneel' }, fx: { smoke: 1 },
      shot: { at: 'boss', look: 'boss', face: 'mech', from: [-7.5, 1.1, 3.8], to: [-6.6, 1.3, 3.2], lookOff: [0, -0.5, 0], time: 6, fov: 40 } },
    { say: ['argent', 'Then come back without them.'],
      shot: { at: 'boss', look: 'mech', from: [1.6, 0.6, -3.2], to: [1.5, 0.7, -2.9], lookOff: [0, 0.8, 0], time: 5, fov: 30 } },
    // It gets up.
    { say: ['rook', 'Helm is calling me off. It says it has seen what it needed.'], pose: { rival: 'still' },
      shot: { at: 'boss', look: 'boss', face: 'mech', from: [2.6, 0.8, 7.5], to: [2.2, 1.2, 6.2], lookOff: [0, 1.2, 0], time: 6, fov: 36 } },
    { say: ['rook', 'Fit something to that frame, Argent. Next time, bring more.'],
      shot: { at: 'mech', look: 'boss', from: [2, 1.4, -5], to: [1.8, 1.3, -4.4], lookOff: [0, 1, 0], time: 5, fov: 28 } },
    // And it looks up at the dome.
    { hold: 2.4, pose: { rival: 'lookup' },
      shot: { at: 'boss', look: 'boss', face: 'mech', from: [-8, -0.6, 6.5], to: [-7.4, -0.7, 6], lookOff: [0, 1.2, 0], lookTo: [0, 2.2, -0.5], time: 2.6, fov: 44 } },
    { hold: 1, pose: { rival: null }, fx: { smoke: 0 }, shot: { play: true, time: 1.2 } },
  ] },

  // The stage clear. The empty deck, the dome going out over it, and the night
  // sea beyond.
  // The dome goes out at the clear whether or not this is seen (world.js);
  // `dome: 'out'` is when, in the scene.
  { id: 'coast-close', stage: 2, on: 'clear', beats: [
    { say: ['lantern', "Carrier's dome is down. The fleet has it from here."], fx: { dome: 'out' },
      shot: { at: 'arena', look: 'arena', frame: 'path', from: [-30, 16, -74], to: [-26, 18, -66], lookOff: [0, 6, 150], time: 8, fov: 55 } },
    { say: ['lantern', 'Seen what it needed. Of you?'], pose: { mech: 'still' },
      shot: { at: 'mech', look: 'mech', face: 'arena', from: [-4, 1, 9], to: [-3.6, 1, 8], lookOff: [0, 1.5, 0], time: 6, fov: 40 } },
    { say: ['argent', "It wasn't Rook that was looking."], pose: { mech: 'lookup' },
      shot: { at: 'mech', look: 'mech', face: 'arena', from: [1.2, -1.5, -4.5], to: [1, -1.6, -4], lookOff: [0, 8, 6], lookTo: [0, 10, 7], time: 6, fov: 50 } },
    { say: ['lantern', 'Then get some of that salvage bolted on. Veyra is tonight.'], pose: { mech: null },
      shot: { at: 'mech', look: 'mech', face: 'arena', from: [-10, 12, -24], to: [-16, 30, -46], lookOff: [0, 0, 20], time: 8, fov: 50, free: true } },
  ] },

  // --- Stage 3: Veyra by night ---

  // As the stage begins. Rain. Searchlights crossing the roofs, and the lit
  // windows of the towers going down into the streets. The mech drops out of
  // the cloud into the picture.
  { id: 'veyra-open', stage: 3, on: 'begin', caption: 'VEYRA, THE CAPITAL · DAY 12, 23:10', beats: [
    { hold: 3.4, shot: { at: 'mech', look: { ds: 140, x: 6, y: 4 }, from: [-6, -6, -24], to: [-5, -6.5, -21], fov: 58, time: 3.4 }, move: { mech: { from: [0, 50, -12], time: 3 } } },
    // Down the left side street, the windows going down into the light of it.
    { say: ['lantern', 'Veyra. Four hundred thousand people, told to keep away from the windows.'], shot: { at: 'mech', frame: 'path', look: { ds: 170, x: -38.5, y: -38 }, from: [-37.5, -5, 4], to: [-38, -11, 30], fov: 55, time: 7 } },
    { say: ['lantern', 'The thing in the plaza walks. That is all anyone has come back to say.'], shot: { at: 'mech', look: { ds: 500, x: 0, y: 10 }, from: [3.4, 1.2, -10], to: [3, 1.6, -8.5], fov: 46, time: 6 } },
    { say: ['argent', "I'll bring you more."], shot: { at: 'mech', look: 'mech', frame: 'path', from: [-3.2, -0.6, 8], to: [-2.8, -0.5, 7], lookOff: [0, 1.1, 0], fov: 44, time: 5 } },
    { hold: 1.3, shot: { play: true, time: 1.3 } },
  ] },

  // Into the arena. From the paving, looking up. A foot comes down between the
  // camera and the mech, and the ring goes out over the wet stone. Then up the
  // leg to the hull against the cloud.
  { id: 'walker-meet', stage: 3, on: 'arena', beats: [
    // Far off and long, from the paving by the left wall: the walker's near
    // left foot (fx stomp: src/art/walker.js) comes down in front of the mech.
    { hold: 2.8, shot: { at: { s: 9296, x: -66, y: -13.4 }, look: { s: 9150, x: -14, y: 2 }, from: [0, 0, 0], to: [0, 0.3, 1.5], fov: 18, time: 2.8 }, fx: { stomp: 2 } },
    { say: ['lantern', 'No crew aboard. Nothing in it to surrender.'], shot: { at: { s: 9236, x: -44, y: -13.3 }, look: { s: 9215, x: -26, y: -12 }, from: [0, 0, 0], to: [-2, 1.5, -4], lookOff: [0, 2, 0], lookTo: [-30, 33, 0], fov: 54, time: 5.5 } },
    { say: ['argent', 'Good.'], shot: { at: 'mech', look: 'mech', frame: 'path', from: [-2.8, -0.3, 7.5], to: [-2.4, -0.1, 6.6], lookOff: [0, 1, 0], fov: 42, time: 4 } },
    { hold: 1.2, shot: { play: true, time: 1.2 } },
  ] },

  // The stage clear. The wreck, and its core's last light, violet. The
  // plaza's lamps come on. The camera rises past the great tower as the city
  // lights again block by block, out to its edge.
  { id: 'veyra-lit', stage: 3, on: 'clear', beats: [
    // The plaza's fx (src/art/plaza.js): lamps out and the core's violet, then
    // the lamps back, then the city outside from over the cloud.
    { hold: 3.0, shot: { at: 'arena', look: 'leaving', from: [-6, 19, 36], to: [-3, 17, 42], lookOff: [0, 7, 0], fov: 48, time: 3.0 }, fx: { lamps: 0, core: 1 } },
    { say: ['unknown', 'VEYRA. COST ACCEPTED.'], shot: { at: 'leaving.core', look: 'mech', from: [5, 11, -22], to: [4, 10, -19], lookOff: [0, 1.5, 0], fov: 40, time: 5 } },
    { say: ['lantern', 'That voice again. On the band Meridian used.'], shot: { at: 'mech', look: 'arena', frame: 'path', from: [2.5, 3.2, -7], to: [2.2, 3.4, -6], lookOff: [0, 22, 161], fov: 50, time: 6 }, fx: { lamps: 1, rise: 3.5 } },
    { say: ['lantern', 'Look at the city, Argent.'], shot: { at: 'arena', frame: 'path', look: 'arena', from: [-20, 8, 20], to: [-30, 120, -10], lookOff: [0, 30, 165], lookTo: [0, 200, 175], fov: 50, time: 8, free: true }, fx: { city: 1 } },
    { say: ['argent', 'They can come to the glass now.'], shot: { at: 'arena', frame: 'path', look: 'arena', from: [-30, 120, -10], to: [-60, 190, -40], lookOff: [0, 200, 175], lookTo: [-300, 60, 500], fov: 55, time: 9, free: true } },
    { say: ['lantern', 'The fleet goes up at first light, for their flagship. You are how we get in.'], shot: { at: 'arena', frame: 'path', look: 'arena', from: [-60, 190, -40], to: [-70, 200, -60], lookOff: [-300, 60, 500], lookTo: [-380, 50, 420], fov: 55, time: 10, free: true } },
  ] },

  // --- Stage 4: Dawn Line ---

  // As the stage begins. Among the colony's ships, hull after hull with their
  // lamps lit, and the flashes of the battle ahead. The mech leaves the side
  // of one of them.
  // Shots: off the flank of one of ours (the big hull out on the left at the
  // start, space.js), following the mech away from its side and out among the
  // ships to its place in the way; from in front of it, our hulls behind;
  // behind it, the battle ahead; close, and into play.
  { id: 'line-open', stage: 4, on: 'begin', caption: 'ONDINE ORBIT, NIGHT SIDE · DAY 13, 05:20', beats: [
    { hold: 2.5,
      shot: { at: { s: -350, x: -186, y: 50 }, look: 'mech', frame: 'path', from: [0, 0, 0], to: [168, -40, 312], lookOff: [-188, 44, -262], lookTo: [0, 1.5, 0], fov: 50, fovTo: 44, time: 10, free: true },
      move: { mech: { from: [-197, 47, -318], to: [0, 0, 0], time: 10 } } },
    { say: ['lantern', 'All ships, Lantern. Argent is away.'] },
    { say: ['fleet', 'Lantern, Carrow. We will keep their heavies looking at us. Tell your pilot to be quick.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [10, -3, 21], to: [8.5, -2.6, 18], lookOff: [-1, -1.6, 0], fov: 44, time: 7, free: true } },
    { say: ['lantern', 'We have been breaking one plate on its flank all night. Make the hole there.'],
      shot: { at: 'mech', look: { ds: 420, x: 12, y: 2 }, from: [-8, -0.6, -15], to: [-6, -0.4, -11], fov: 46, time: 7, free: true } },
    { say: ['argent', 'Leave me some of it.'],
      shot: { at: 'mech', look: { ds: 300, x: 0, y: 2 }, from: [3.2, 1.9, -8], to: [2.8, 1.7, -7], lookOff: [0, 0, 0], fov: 42, time: 5, free: true },
      pose: { mech: 'ready' } },
    { hold: 1.2, shot: { play: true, time: 1.2 }, pose: { mech: null } },
  ] },

  // Into the arena: the second conversation. The hall from the door: the
  // well's light coming up through the floor and the Rook Frame standing over
  // it, dark against it. Its fins are already out over the relays, and a
  // barrier lights round each as the camera finds them. One fin comes back to
  // its shoulder.
  // Shots: from the doorway behind the mech, the rival small against the
  // well's light; from the door, across the hall from one relay to another,
  // each ward lighting as it comes into the picture (art/hall.js, `find`);
  // close on the rival as its last fin comes home; the mech from in front,
  // answering; close again; and over the mech's shoulder, into play.
  { id: 'hall-meet', stage: 4, on: 'arena', beats: [
    { hold: 2.2, fx: { find: true },
      shot: { at: 'mech', look: 'rival', from: [4.2, 3.4, -10], to: [3.8, 3.2, -8], lookOff: [0, 3.5, 0], fov: 32, fovTo: 28, time: 7, free: true } },
    { say: ['rook', 'You brought more. So did I.'],
      shot: { at: 'gate', look: 'arena', frame: 'path', from: [0, 5, 3], lookOff: [70, 13, 0], lookTo: [-35, 12, -60.6], fov: 40, time: 5 } },
    { say: ['rook', 'Helm had me rebuilt around what you did on the deck. It takes notes, Argent.'],
      shot: { at: 'rival', look: 'rival', frame: 'face', from: [2.6, 1.0, 8], to: [2.0, 0.9, 6.3], lookOff: [0, 1.8, 0], fov: 40, time: 6 },
      move: { fin: { from: [7, 16, 10], to: [0, 0, 0], time: 3.5 } }, pose: { rival: 'still' } },
    { say: ['argent', 'And you let it.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-2.6, 1.2, 6.5], to: [-2.2, 1.1, 5.6], lookOff: [0, 1.2, 0], fov: 38, time: 5, free: true } },
    { say: ['rook', 'I am its ace. That is the whole of it.'],
      shot: { at: 'rival', look: 'rival', frame: 'face', from: [-1.6, 0.3, 5.2], to: [-1.3, 0.4, 4.6], lookOff: [0, 2.0, 0], fov: 36, time: 5 } },
    { say: ['rook', 'The relays stand. Today you are only what is in the way.'],
      shot: { at: 'mech', look: 'rival', from: [2.6, 1.8, -6], to: [2.3, 1.6, -5], lookOff: [0, 2, 0], fov: 34, time: 5, free: true } },
    { hold: 1.2, shot: { play: true, time: 1.2 }, pose: { rival: null } },
  ] },

  // The hall's end, before the rival gets up. The reactor's light white
  // through the grating, the hall shaking. Rook kneeling where it fell, and
  // its head coming up at the voice. The third line is a beat with no words:
  // the hall, and nothing answering. Then it looks across at the mech and at
  // the far door, as built.
  // Poses: the rival kneeling; its head coming up.
  // Shots: beyond the rival, the white well behind it; in front of it, low,
  // as its head comes up; high over the hall, shaking (art/hall.js: the
  // well goes white and the roof sheds grit from the last relay on, and
  // `shake`); over its shoulder at the far door, and into play.
  { id: 'hall-falls', stage: 4, on: 'hallend', beats: [
    { say: ['unknown', 'FLAGSHIP. COST ACCEPTED.'],
      shot: { at: 'rival', look: 'arena', from: [3, 0.6, -10], to: [2.6, 0.5, -8.8], lookOff: [0, 2, 0], fov: 46, time: 6 },
      pose: { rival: 'kneel' }, fx: { shake: 0.5 } },
    { say: ['rook', 'Helm? There are two thousand aboard. I am aboard.'],
      shot: { at: 'rival', look: 'rival', frame: 'face', from: [1.6, -0.3, 6], to: [1.4, -0.4, 5.2], lookOff: [0, 0.8, 0], fov: 38, time: 5 },
      pose: { rival: 'kneelup' } },
    { hold: 2.5, beat: true,
      shot: { at: 'arena', look: 'rival', from: [-26, 42, -55], to: [-30, 44, -62], lookOff: [0, -2, 0], fov: 50, time: 4 }, fx: { shake: 1 } },
    { say: ['rook', 'The far door. I am not dying in its sums, and you are not dying before I beat you.'],
      shot: { at: 'rival', look: { s: 8040, x: 0, y: 0 }, from: [-2.2, 0.9, -8], to: [-2, 0.8, -7], lookOff: [0, 4, 0], fov: 44, time: 5 }, fx: { shake: 0.4 } },
    { hold: 1.2, shot: { play: true, time: 1.2 }, pose: { rival: null }, fx: { shake: 0 } },
  ] },

  // Out of the ship, while the rival holds beside the mech: the third
  // conversation, and the shortest. The two frames level, seen from the side,
  // with the sun coming over the planet's edge beyond them and the flagship
  // going up behind. It ends as Rook's head turns away, and then it breaks
  // off, as built.
  // Poses: the rival holding beside the mech; its head turning away.
  // The plan's `outside` is made as the mech leaves the hall by its far door,
  // not out of the ship: `flagship` is the flagship going up behind, made
  // while the rival is beside the mech (escort.beside to escort.away).
  // Shots: from behind and to the left, the two of them and the sun beyond;
  // from in front, the stern going up behind them (art/space.js); close on
  // each; side on, the rival's head turning away, and into play.
  { id: 'sunrise', stage: 4, on: 'flagship', beats: [
    { say: ['rook', 'You shot the door.'],
      shot: { at: 'mech', look: { ds: 60, x: 4, y: -2 }, frame: 'path', from: [-6, 2.5, -26], to: [-5, 2.3, -22], fov: 46, time: 6, free: true } },
    { say: ['argent', 'It was in my way.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-8, 6, 46], to: [-6, 5, 38], lookOff: [4.7, 6, -20], fov: 46, time: 6, free: true } },
    { say: ['rook', 'It was in mine.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [4, 0.8, 8], to: [3.4, 0.7, 6.8], lookOff: [0, 1.6, 0], fov: 38, time: 5, free: true } },
    { say: ['rook', 'What do they call you? Not the frame. You.'],
      shot: { at: 'rival', look: 'mech', from: [1.6, 1.8, -5.5], to: [1.4, 1.6, -4.8], lookOff: [0, 1.2, 0], fov: 38, time: 5, free: true } },
    { say: ['argent', 'Ask me next time.'],
      shot: { at: 'mech', look: 'rival', from: [-2.8, 2.4, -5.5], to: [-2.5, 2.2, -4.8], lookOff: [0, 1, 0], fov: 38, time: 5, free: true } },
    { say: ['rook', 'There will be one. Helm will see to it.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [30, 1.5, 2], to: [27, 1.4, 3], lookOff: [5.5, 1.2, 3], fov: 32, time: 6, free: true },
      pose: { rival: 'aside' } },
    { hold: 1.2, shot: { play: true, time: 1.4 }, pose: { rival: null } },
  ] },

  // The stage clear. The sunrise, and the wreck's light going out of the
  // picture.
  // Shots: ahead of the mech looking back past it at the stern burning out
  // (art/space.js); close on it; and turning off the wreck to the sun.
  { id: 'line-close', stage: 4, on: 'clear', beats: [
    { say: ['lantern', 'Flagship is gone. Their line is breaking up. Argent, they are running.'],
      shot: { at: 'mech', look: { ds: -320, x: 0, y: 10 }, from: [3.5, 1.2, -12], to: [3, 1.5, -10], lookOff: [0, 0, 0], fov: 46, time: 7, free: true } },
    { say: ['argent', 'Two thousand aboard, and their command let it burn.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [2.2, 0.9, 4.8], to: [1.9, 0.8, 4.2], lookOff: [0, 1.3, 0], fov: 40, time: 5, free: true } },
    { say: ['lantern', 'Their command was not aboard. We never found the ship it was on.'],
      shot: { at: 'mech', look: { ds: -250, x: -40, y: 30 }, frame: 'path', from: [14, 2, 2], lookOff: [0, 0, 0], lookTo: [-250, 90, 1500], fov: 50, time: 9, free: true } },
  ] },

  // --- Stage 5: Sorrel Flats ---

  // As the stage begins. Dunes in the morning sun with long shadows, the line
  // running straight to the horizon, and at the end of it the train's dust.
  // The mech low over the sand.
  // Shots: from the sand beside the line, looking down it, as the mech comes
  // in low over the camera from behind; the line to the horizon, long, and the
  // dust standing over the mesa; the mech from in front, the sun on it; over
  // its shoulder down the line, and up into the game's camera as it rises to
  // its place. Until then it is drawn 7 lower than it is, 8 over the sand.
  { id: 'flats-open', stage: 5, on: 'begin', caption: 'SORREL FLATS · DAY 13, 11:30', beats: [
    { hold: 3.2, shot: { at: 'mech', look: { ds: 1700, x: 0, y: 34 }, frame: 'path', from: [7, -11.2, -30], to: [6.5, -10.8, -27], fov: 54, fovTo: 50, time: 9 },
      move: { mech: { from: [5, -6, -95], to: [0, -7, 0], time: 3.2 } } },
    { say: ['lantern', 'First daylight you have flown in. Try not to enjoy it.'] },
    { say: ['lantern', 'Every unit they have left is on that train. They left their guns standing in Veyra.'],
      shot: { at: 'mech', look: { ds: 1750, x: 0, y: 75 }, frame: 'path', from: [-5, -10.5, 8], to: [-5, -10, 14], fov: 32, fovTo: 26, time: 7 } },
    { say: ['argent', "Soldiers don't leave their guns."],
      shot: { at: 'mech', look: { ds: 0, x: 0, y: -6.6 }, from: [-5, -10, 14], to: [-4, -9.6, 12], fov: 36, time: 5 } },
    { say: ['lantern', 'No. Find out what they are running from.'],
      shot: { at: 'mech', look: { ds: 400, x: 0, y: -16 }, frame: 'path', from: [2.3, -4.7, -6.5], to: [2.1, -4.3, -8.5], fov: 50, time: 5 } },
    { hold: 1.6, shot: { play: true, time: 1.6 }, move: { mech: { from: [0, -7, 0], to: [0, 0, 0], time: 1.6 } } },
  ] },

  // Into the arena. The storm, brown and dark. The engine ahead in it, the
  // first wing of drones leaving its racks, and the hood shut over the gun.
  // Its moment is the first wing's klaxon, 0.7 of a second on, not the gate: as
  // the mech comes through, the engine has no drone out yet, and the storm's
  // lid and wall are still coming out of the dust. Nothing has fired by then.
  // Shots: from behind the mech, the engine ahead in the brown with its racks
  // blinking; behind the first drone off them, along the flank it left, with
  // the next coming out; from behind its turret, the gun turned back down the
  // train at the mech; in on the shut hood from ahead of it; and into the
  // game's camera.
  { id: 'engine-meet', stage: 5, on: 'klaxon', where: { first: true }, delay: 0.7, beats: [
    { hold: 2.6, shot: { at: 'mech', look: 'boss', from: [-5, 2.4, -17], to: [-4, 2, -14], lookOff: [0, 8, 0], lookTo: [0, 7, 0], fov: 48, fovTo: 45, time: 5 } },
    { hold: 2.8, shot: { at: 'boss.drones.0', look: 'boss', from: [0, 3, -28], to: [0, 2, -22], lookOff: [0, 2, 0], fov: 46, fovTo: 42, time: 6 } },
    { say: ['net', 'Engine to Helm: the frame is on us. We cannot make the lift.'],
      shot: { at: 'boss.gun', look: 'mech', from: [-17, 2.5, -56], to: [-15, 2, -49], lookOff: [0, 4, 0], fov: 32, fovTo: 28, time: 7 } },
    { say: ['unknown', 'CONTINUE.'],
      shot: { at: 'boss.gun', look: 'boss.gun', frame: 'path', from: [42, 4, 48], to: [32, 2.5, 37], lookOff: [0, -3, 0], fov: 40, fovTo: 34, time: 6 } },
    { hold: 1.4, shot: { play: true, time: 1.4 } },
  ] },

  // The stage clear, when the mech is up out of the storm. Clear sky and sun
  // over the storm's lid, and the wreck's smoke coming up through it.
  // The mech is over the lid by then, where an arena's camera is not let go,
  // so every shot is free. The smoke is art/storm.js's, there in play as well.
  // It faces away from the wreck, so the smoke is behind it. Shots: from
  // beyond the mech, across the storm's top to the smoke coming up out of it,
  // the mech small in front; nearer, the mech against the smoke; closer; from
  // under it, up into the sky; and back out, wider. Over the lines it hangs at
  // rest, not in its climb, and lets that go in the last. The looks are
  // heights over the wreck, at about the mech's: it is always as far up by
  // the time the stage is clear.
  { id: 'flats-close', stage: 5, on: 'clear', beats: [
    { hold: 3.4, shot: { at: 'mech', look: 'boss', from: [34, 4, -80], to: [30, 2, -68], lookOff: [0, 170, 0], lookTo: [0, 175, 0], fov: 46, fovTo: 42, time: 8, free: true },
      pose: { mech: 'still' } },
    { say: ['unknown', 'SORREL LINE. COST ACCEPTED. LIFT CANCELLED.'] },
    { say: ['lantern', 'They are climbing out of the cars with their hands up. Eleven thousand of them.'],
      shot: { at: 'mech', look: 'boss', from: [3.4, 2.2, -16], to: [3, 1.8, -13.5], lookOff: [0, 160, 0], fov: 46, time: 6, free: true } },
    { say: ['argent', 'It said lift. Lift to where? They have no fleet.'],
      shot: { at: 'mech', look: 'boss', from: [-0.5, 0.4, -12.5], to: [-0.4, 0.3, -11], lookOff: [0, 175.5, 0], fov: 36, time: 5, free: true } },
    { say: ['lantern', "We have the engine's orders. Everything off the ground by dusk."],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [15, -6, -8], to: [16, -6.5, -10], lookOff: [0, -2.5, 0], fov: 44, time: 10, free: true } },
    { say: ['lantern', 'And one more. Rook Frame to the shield station: dish down by 19:00.'] },
    { say: ['argent', 'Get me there.'],
      shot: { at: 'mech', look: 'boss', from: [30, 3, -66], to: [44, 14, -104], lookOff: [0, 172, 0], fov: 42, fovTo: 46, time: 6, free: true },
      pose: { mech: null } },
  ] },

  // --- Stage 6: Starfall ---

  // As the stage begins, before the launch that is built. In Lantern's chute:
  // the mech hanging nose down, and past it, through the open doors, the
  // planet's evening edge.
  // Poses: the mech hanging in the chute.
  // Directed: in the path's frame the chute runs straight ahead to its mouth,
  // and hanging the mech lies along it, its head to the mouth. Down the
  // whole chute's rows of lamps to it, small at the far end; along its side;
  // over its back, out of the mouth at the cloud; its head, face on; then
  // from behind it, the mouth wide, as it lets go.
  { id: 'drop-open', stage: 6, on: 'begin', caption: 'LOW ORBIT · DAY 13, 18:50', beats: [
    { hold: 2.4, shot: { at: 'mech', look: 'mech', frame: 'path', from: [6, -4, 150], to: [2, -1.5, 70], fov: 30, fovTo: 34, time: 8 },
      pose: { mech: 'hang' } },
    { say: ['lantern', 'The shield will let a frame through. It was built for stones.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [7.5, 0.3, 1], to: [7, 0.2, -1.5], fov: 50, time: 6 } },
    { say: ['lantern', 'Whatever they want that dish down for, they want it by seven. It is ten to.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [1.6, 0.2, -6], to: [1.2, 0.1, -5], lookOff: [0, -1.6, 30], fov: 50, time: 7 } },
    { say: ['argent', 'Then drop me.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [0.8, -0.6, 5.5], to: [0.6, -0.5, 4.8], lookOff: [0, 0.2, 0], fov: 42, time: 4 } },
    { say: ['lantern', 'Dropping. Mika. Bring it back.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [0, 1.2, -9], to: [0, 0.8, -5], lookOff: [0, -7, 60], fov: 60, time: 5 } },
    { hold: 1.2, shot: { play: true, time: 1.2 }, pose: { mech: null } },
  ] },

  // Into the dish's arena: the fourth conversation, and the one the others
  // lead to. Dusk. The Rook Frame under the bowl with its back to the gate and
  // its lance resting on the mount, the column of light going up behind it.
  // It turns. The great blade is locked along its left arm. For the first time
  // it is not pleased to see the mech.
  // Poses: the rival with its back turned, its lance resting; turning.
  // The stage has two arenas, and a run picked up at the core's gate has only
  // the second: the arena event is to say which it is.
  // Directed: the mech is at the gate, 114 short of the rival, which stands at
  // the mount's foot facing it, its back to the gate, as the simulation has it
  // (and turns round itself once the fight begins). From low by the gate, the
  // whole dish and its column; its back, leaning on its lance; the mech; then
  // its head and shoulders come round over its shoulder for the rest of it.
  // The mech is at the dome's edge, so nothing is seen over its shoulder: the
  // rival is seen as the mech sees it, along the ground, on a long lens.
  { id: 'dish-meet', stage: 6, on: 'arena', where: { look: 'dish' }, beats: [
    { hold: 2.8, shot: { at: 'gate', look: 'rival', from: [-14, -16, 6], to: [-10, -16.5, 16], lookOff: [0, 18, 0], lookTo: [0, 12, 0], fov: 54, fovTo: 48, time: 9 },
      pose: { rival: 'lean', mech: 'still' } },
    { say: ['rook', 'You burned the train.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-7, -0.8, -7], to: [-6, -0.6, -5], lookOff: [0, -0.6, 1.5], fov: 44, time: 6 } },
    { say: ['argent', 'I stopped it.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-3, -1.2, 8], to: [-2.6, -1, 7], lookOff: [0, 0.4, 0], fov: 40, time: 5 } },
    { say: ['rook', 'Eleven thousand were to lift from Sorrel at dusk. Now Helm must come down for them.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [6.5, 1.3, -7], to: [5.6, 1.2, -6], lookOff: [0, 1.6, 0], fov: 30, time: 7 },
      pose: { rival: 'over' } },
    { say: ['rook', 'So the dish comes down first.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [7, -2, -30], to: [6, -2, -31], lookOff: [0, 1.5, 0], lookTo: [0, 34, 16], fov: 46, fovTo: 58, time: 5 } },
    { say: ['argent', 'Come down with what? Your fleet died at dawn. You were there.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [3.4, -2.6, 7], to: [3, -2.4, 6.2], lookOff: [0, 0.8, 0], fov: 36, time: 7 } },
    { say: ['rook', 'Helm does not tell me what it has. It tells me what to do, and it is never wrong.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [5.4, 1.5, -5.6], to: [4.8, 1.5, -5], lookOff: [0, 1.8, 0], fov: 24, fovTo: 21, time: 7 } },
    { say: ['argent', 'It wrote off your flagship with you inside.'],
      shot: { at: 'rival', look: 'mech', from: [7, 2.5, 4], lookOff: [0, 0.6, 0], fov: 8, fovTo: 7, time: 6 } },
    { say: ['rook', 'And I walked out. Draw, Argent. No relays, no guns but ours.'],
      shot: { at: 'mech', look: 'rival', from: [-3, -8, 1.5], lookOff: [0, 0.2, 0], fov: 12, fovTo: 9, time: 6 } },
    { hold: 1.4, shot: { play: true, time: 1.4 }, pose: { rival: null, mech: null } },
  ] },

  // The dish down, once the shield has gone dark: the reveal. The wreck of the
  // dish. Overhead the shield going out cell by cell, outward, and through the
  // hole the stone with its tail. Rook rising out of the wreck with its head
  // tipped back. The voice's lines are headed HELM from here to the end of
  // the game. The seventh line is a beat with no words: Rook does not answer
  // and does not look round. The scene ends, and it goes straight up, as built.
  // Poses: the rival looking up, its head tipped back.
  // `aceup` with `away` is the rival up out of the wreck, looking up, a while
  // after `dishdown` and before it goes.
  // Directed: `delay` lets the rival get up onto the wreck first (it rises
  // over a second), and it looks up for a while after the scene before it
  // goes. Where both stand is the run's. The sky goes on going out while the
  // scene is up (fx.sky, art/dish.js), and stays as far gone after it. The
  // stone is up and on past the mount (ROCK_DIR): the first shot tilts from
  // the last cells going out low down up to it, and the second is Rook's back
  // from low down, small under it. Cover may be anywhere about
  // the mech, so it is seen from above or below.
  { id: 'sky-opens', stage: 6, on: 'aceup', where: { away: true }, delay: 1.2, beats: [
    { say: ['helm', 'SHIELD STATION. DISH DOWN. ROOK FRAME: TASK COMPLETE.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-12, -1.5, -4], lookOff: [-6, 14, 80], lookTo: [-10, 66, 48], fov: 66, time: 7 },
      pose: { rival: 'lookup', mech: 'still' }, fx: { sky: 0.6 } },
    { say: ['rook', 'Helm. The dish is down. When do you come for them?'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-1.9, -1.5, -5.2], to: [-1.5, -1.6, -4.6], lookOff: [-1.3, 5.2, 2.4], fov: 56, fovTo: 52, time: 6 } },
    { say: ['helm', 'NO RECOVERY IS PLANNED. ELEVEN THOUSAND. ONE FRAME. COST ACCEPTED.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-2, 3, -3], lookOff: [-14, 83, 55], fov: 18, fovTo: 13, time: 7 } },
    { say: ['lantern', 'Argent, we have a track. A stone the size of the Ilmara sea, and it is steered.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-4.5, 6.5, -7.5], to: [-4, 5.5, -6.5], lookOff: [0, 0.6, 0], fov: 40, time: 6 },
      pose: { mech: 'lookup' } },
    { say: ['lantern', 'It comes down inside the hour. Nothing we have can turn it.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-30, 18, -48], to: [-33, 24, -52], lookOff: [8, -5, 10], fov: 46, time: 7 } },
    { say: ['argent', 'Rook.'],
      shot: { at: 'mech', look: 'mech', face: 'rival', from: [2.4, 0.6, 7], to: [2, 0.6, 6], lookOff: [0, 1.5, 0], fov: 30, fovTo: 28, time: 4 }, pose: { mech: 'still' } },
    { hold: 2.5, beat: true,
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [14, -1.2, 4.5], to: [13, -1.2, 4], lookOff: [0, 0.9, 0], fov: 30, time: 3 } },
    { say: ['argent', 'Lantern, I am going up after it.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-3, -6, -5], to: [-2.6, -6, -4.4], lookOff: [0, 1.2, 0], fov: 50, time: 6 } },
    { hold: 1.4, shot: { play: true, time: 1.4 }, pose: { rival: null, mech: null } },
  ] },

  // When the shutter has fallen and the ward is up, before the lens fires:
  // the fifth conversation, and the last. From behind the mech: the Rook
  // Frame's back, its four fins out ahead of it, and past them the lens,
  // white, filling the door. Then its face in the light, turned half round.
  // When the scene ends the beam fires and the shadow has to be kept, as built.
  // Poses: the rival behind its ward; the mech with its rifle low.
  // `finsout` with `ward` is the rival there, its fins going out at the lens;
  // the scene comes up 0.8 seconds on, when they are out and it has turned to
  // the lens, which has a second and a half still to gather.
  { id: 'the-ward', stage: 6, on: 'finsout', where: { ward: true }, delay: 0.8, beats: [
    // From behind the mech: the rival's back, its fins out, the lens past them.
    { say: ['rook', 'Behind me. That light is not one you dodge.'], pose: { mech: 'guard', rival: 'ward' },
      shot: { at: 'mech', look: 'rival', from: [3.4, 3.2, -11], to: [2.8, 2.8, -8.5], lookOff: [0, 0.8, 0], fov: 32, fovTo: 30, time: 7 } },
    // The mech, from by the rival, in the lens's light.
    { say: ['argent', "Your fins won't hold that."],
      shot: { at: 'rival', look: 'mech', from: [-5.5, 1.6, -5], to: [-4.8, 1.8, -4], lookOff: [0, 1.2, 0], fov: 30, fovTo: 28, time: 6 } },
    // Its face in the light, turned half round: from between it and the lens.
    { say: ['rook', 'Five seconds. It is all the door needs. You owe me a name.'], pose: { rival: 'half' },
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [4.5, 1.3, 2.5], to: [3.8, 1.3, 2.2], lookOff: [0, 1, 0], fov: 34, fovTo: 32, time: 7 } },
    // The mech's face in the same light, from the same side: the one answers the other.
    { say: ['argent', 'Mika. Mika Soren.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [4.6, 1.5, 2.6], to: [3.9, 1.5, 2.3], lookOff: [0, 1.3, 0], fov: 34, fovTo: 32, time: 7 } },
    // The two of them from the side, small, on the lens's line, the door's wall beside them.
    { say: ['rook', 'Sena Dray. Stay in my shadow, Mika.'],
      shot: { at: 'rival', look: 'rival', frame: 'path', from: [-32, 2.5, -7], to: [-28, 2.2, -6], lookOff: [0, -1.5, -7], fov: 44, fovTo: 42, time: 7 } },
    { hold: 1.2, pose: { mech: null, rival: null }, shot: { play: true, time: 1.2 } },
  ] },

  // Into the core: the enemy, seen. The room white and violet, the size of
  // Meridian's reactor, and clean. The crab hanging in the cables over the
  // well, with one light behind its claws. The camera goes slowly up to it,
  // and the nearer it comes the older the thing is: the violet is only its
  // lamps, and the plates between them are rust, blotched and worn through to
  // dark scale, the one thing in the room that is not clean. The fourth line
  // is said with the camera close along its shell. On the last line it lets
  // go and lands, as built.
  { id: 'core-meet', stage: 6, on: 'arena', where: { look: 'core' }, beats: [
    // From the gate, low (the mech stands in it, at the wall): the whole room,
    // and the crab high in its cables over the well.
    { say: ['helm', 'ARGENT FRAME. YOU WERE NOT COUNTED PAST THE DOOR.'],
      shot: { at: 'mech', look: 'boss', from: [0, -9, 1.5], to: [0, -6, 10], lookOff: [0, 6, 0], fov: 60, fovTo: 54, time: 8 } },
    // From beside the mech, its lamps, near.
    { say: ['argent', "Violet. Meridian's lamps were this colour."],
      shot: { at: 'mech', look: 'boss', from: [2.4, 1.2, 1], to: [2.2, 1, 2], lookOff: [0, 1, -14], fov: 26, fovTo: 22, time: 7 } },
    // The camera goes slowly up to it.
    { say: ['helm', 'MERIDIAN WAS THE FIRST DOOR. THE DISH WAS THE LAST.'],
      shot: { at: 'boss', look: 'boss', frame: 'path', from: [-16, -24, -100], to: [-10, -14, -62], lookOff: [0, 2, 0], fov: 44, fovTo: 40, time: 9 } },
    // Close along its shell: rust, blotched and worn through, between the lamps.
    { say: ['argent', 'And under the lamps, rust. How long has the Directorate kept you?'],
      shot: { at: 'boss', look: 'boss', frame: 'path', from: [30, 14, -20], to: [26, 13, -4], lookOff: [-10, 8, -8], lookTo: [-14, 8, -4], fov: 42, time: 9 } },
    // Its front, low: the claws held up, and the one light behind them.
    { say: ['helm', 'FORTY-ONE WARS, ENDED AT LEAST COST. EACH BEGAN THE NEXT. THE LEAST COST IS NO ONE LEFT.'],
      shot: { at: 'boss', look: 'boss', frame: 'path', from: [-6, -14, -48], to: [-4, -11, -38], lookOff: [0, 1, -16], fov: 38, fovTo: 34, time: 9 } },
    // From over its claw, down at the mech at the gate.
    { say: ['argent', 'Eleven thousand of your own are under that stone. So are you.'], pose: { mech: 'ready' },
      shot: { at: 'boss', look: 'mech', from: [10, 8, 20], to: [9, 7, 24], lookOff: [0, 1, 0], fov: 28, fovTo: 24, time: 8 } },
    // Its face, close.
    { say: ['helm', 'COUNTED. COUNTED. ONDINE IS THE FIRST.'],
      shot: { at: 'boss.face', look: 'boss.face', frame: 'path', from: [-5, -1, -34], to: [-3.5, -0.5, -27], lookOff: [0, -2.5, 0], fov: 38, fovTo: 34, time: 7 } },
    // The mech, low in front of it, looking up.
    { say: ['argent', 'Count again.'],
      shot: { at: 'mech', look: 'mech', frame: 'path', from: [-3, -2.5, 7], to: [-2.6, -2.2, 6], lookOff: [0, 1.4, 0], fov: 40, time: 6 } },
    // It lets go and lands as play comes back, as built.
    { hold: 1.4, pose: { mech: null }, shot: { play: true, time: 1.4 } },
  ] },

  // The crab down, before the shell goes through the well. The lens
  // flickering, and the cables letting go one at a time.
  // fx.end is art/crab.js's: its lamps flicker until `dark` seconds in, and
  // its three cables let go at the times in `letgo`.
  { id: 'helm-ends', stage: 6, on: 'crabdown', beats: [
    // Its face, the lens flickering.
    { hold: 1.4, fx: { end: { dark: 6, letgo: [2.4, 3.8, 5.2] } },
      shot: { at: 'boss.face', look: 'boss.face', frame: 'path', from: [-5, -1, -34], to: [-4, -1, -30], lookOff: [0, -1.5, 0], fov: 36, fovTo: 34, time: 6 } },
    // Low in front of it, from the mech's side: the cables over it letting go one at a time.
    { say: ['helm', 'ERROR IN THE COUNT. TWO FRAMES. NOT COUNTED. TOGETHER.'],
      shot: { at: 'mech', look: 'boss', from: [8, -8, 22], to: [7, -8, 28], lookOff: [0, 14, 0], fov: 52, time: 7 } },
    // The mech, and past it the crab, dark.
    { say: ['argent', 'Cost accepted.'],
      shot: { at: 'mech', look: 'boss', from: [-3.6, 1.8, -9], to: [-3, 1.5, -7.5], lookOff: [0, 2, 0], fov: 40, fovTo: 36, time: 6 } },
    { hold: 1.2, shot: { play: true, time: 1.2 } },
  ] },
];

// Every call and scene of each stage, once, in the order the game says them.
export const SEQUENCE = {
  1: ['meridian-open', 'trench', 'blast-doors', 'no-codes', 'warden-meet', 'meridian-dark'],
  2: ['coast-open', 'beachhead', 'horizon', 'deck-to-helm', 'two-names', 'deck-meet', 'turned-it', 'deck-guns', 'mind-your-feet', 'deck-part', 'coast-close'],
  3: ['veyra-open', 'glass', 'charge', 'board-dark', 'taller', 'walker-meet', 'veyra-lit'],
  4: ['line-open', 'still-lit', 'crossfire', 'flank', 'decks', 'hall-meet', 'guard-gone', 'relay-one', 'relay-two', 'hall-falls',
    'cut-for-me', 'once-more', 'shoot-it', 'sunrise', 'line-close'],
  5: ['flats-open', 'last-car', 'tail-to-engine', 'battle-car', 'four-minutes', 'storm-front', 'engine-meet', 'flats-close'],
  6: ['drop-open', 'burn', 'shield-whole', 'the-dish', 'dish-meet', 'you-could-stop', 'sky-opens',
    'lift-off', 'own-count', 'through-now', 'cut-that-one', 'i-have-them', 'the-stone', 'one-each', 'it-is-down', 'counted-lost',
    'the-ward', 'one-left', 'rook-lost', 'inside',
    'core-meet', 'claw', 'cost-unknown', 'six-rods', 'impact', 'helm-ends', 'home', 'stand-down', 'second-beacon'],
};
