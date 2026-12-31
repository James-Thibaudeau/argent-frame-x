// config.js — every tunable number of the game, in one place.
// Units: distance in metres-ish "units", time in seconds.

export const CFG = {
  STEP: 1 / 120,            // fixed simulation step
  STAGE_SLOTS: 6,           // stages the whole game will have: the stage menu has a place for each, built or not

  // Scrolling
  BASE_SPEED: 60,           // units/s along the path at throttle 1.0
  THROTTLE_MIN: 0.6,
  THROTTLE_MAX: 1.6,
  THROTTLE_LEVER_RATE: 0.9, // how fast holding forward or back moves the throttle setting, per second
  THROTTLE_RATE: 1.5,       // how fast the actual speed chases the setting, per second

  // Boost: press dash with no direction held, and keep it held
  BOOST_ADD: 0.5,           // added to the throttle setting while boosting
  BOOST_RATE: 3.5,          // how fast the speed surges up to it
  BOOST_DRAIN: 0.45,        // of the gauge per second (a full gauge lasts about 2.2 s)
  BOOST_RECHARGE: 0.22,
  BOOST_MIN_START: 0.15,    // gauge needed to start a boost

  // Mech movement across the tube
  MOVE_SPEED: 24,
  MOVE_ACCEL: 170,
  PLAYER_RADIUS: 1.1,       // against walls and obstacles
  PLAYER_HIT: 0.7,          // against enemy shots (smaller than it looks)
  HULL: 6,
  HIT_INV: 0.9,             // seconds of safety after taking a hit

  // Dash
  DASH_SPEED: 78,
  DASH_TIME: 0.16,
  DASH_INV: 0.3,
  DASH_COOLDOWN: 0.65,

  // Player shots. The weapon has three levels, raised by power pickups:
  // one rifle (in the right hand), a rifle in each hand, both with a lance between.
  WEAPON_MAX: 3,
  FIRE_RATE: [0, 10, 8, 8],   // pulls of the trigger per second, by weapon level
  BURST: 3,                 // pulls fired by one press of the button
  LANCE_DAMAGE: 1.5,
  // The charged shot: hold the button on past the burst, and let go
  CHARGE_TIME: 0.65,        // seconds from the end of the burst to a full charge
  CHARGE_MIN: 0.4,          // let go with less charge than this and nothing is fired
  CHARGE_DAMAGE: [0, 12, 18, 32],   // of a full charge, by weapon level; less charge does that much less
  CHARGE_RADIUS: 1.3,       // of a full charge; a full one also passes through what it hits
  CHARGE_RECOVER: 0.25,     // seconds before the rifle fires again after one
  // Homing lasers: locks gather under the reticle, and a press launches one at each
  LASER_DAMAGE: 3,          // each; enough for a plain drone
  LOCK_TIME: 0.12,          // seconds under the reticle for a target's first lock
  LOCK_AGAIN: 0.8,          // ...and for each further one on the same target
  LOCK_WIDER: 1.35,         // the cone that locks, against the aim assist's (ASSIST_BASE and so on)
  LASER_RECOVER: 1.6,       // seconds after a launch before locks gather again
  LASER_FLIGHT: 0.5,        // seconds to reach a target at no distance...
  LASER_SPEED: 380,         // ...and a second more for each this many units away
  LASER_STAGGER: 0.035,     // each arrives this long after the one before
  LASER_FAN: 46,            // how fast they spread from the shoulders
  LASER_COAST: 0.3,         // seconds one flies on with its target gone
  // The blade: a tap swings it, and it cuts whatever is in reach while it passes
  BLADE_TIME: 0.42,         // seconds from the tap until it is folded away and can swing again
  BLADE_WINDUP: 0.06,       // of that, before it cuts...
  BLADE_CUT: 0.14,          // ...and while it does
  BLADE_BACK: 2,            // it reaches this far behind the mech's middle, and ahead as far as the part fitted says
  BLADE_SCORE: 1.5,         // what is brought down by the blade scores this many times over
  SHOT_SPEED: 280,          // relative to the mech
  SHOT_LIFE: 0.95,
  SHOT_RADIUS: 0.5,
  ASSIST_BASE: 2.6,         // how far off the aim line a target may be, at zero range
  ASSIST_SPREAD: 0.04,      // ...plus this much per unit of range
  ASSIST_NEAR: 8,
  ASSIST_FAR: 230,

  // Enemies
  FLYER_HP: 3,
  FLYER_RADIUS: 2.0,
  FLYER_SHOT_CLOSING: 72,   // closing speed of a flyer's shot at the moment it fires
  FLYER_OVER: 1.2,          // on a train, what flies keeps this far over what stands on it...
  FLYER_LOOK: 0.7,          // ...climbing to what will be under it this many seconds on...
  FLYER_CLIMB: 7,           // ...this fast (how much of the way, each second)...
  FLYER_SETTLE: 1.2,        // ...and coming down again this slowly
  TURRET_HP: 4,
  TURRET_RADIUS: 2.0,
  TURRET_SHOT_SPEED: 34,    // world speed of a turret's shot, towards the player
  TURRET_RANGE_NEAR: 45,
  TURRET_RANGE_FAR: 250,
  MINE_HP: 2,
  MINE_RADIUS: 1.8,
  MINE_SCORE: 150,
  MINE_TRIGGER: 0.95,       // a mine arms when the mech is this many seconds from reaching it
  MINE_FUSE: 0.5,           // ...and bursts this long after arming, unless shot first
  MINE_RING_COUNT: 10,
  MINE_RING_SPEED: 15,      // how fast its ring of shots spreads across the tube
  GUNSHIP_HP: 16,
  GUNSHIP_RADIUS: 3.2,
  GUNSHIP_SCORE: 600,
  GUNSHIP_FAN: 5,           // shots in each fan
  GUNSHIP_FAN_SPREAD: 4.2,  // how far apart they land, in units
  GUNSHIP_FIRE_EVERY: 2.3,
  ENEMY_LEAD: 0.4,          // how much of the mech's sideways motion a shot leads
  ENEMY_SHOT_LAT_MAX: 26,
  ENEMY_SHOT_RADIUS: 0.6,

  // The barrage (stage 2): a line of shells laid across the tube, aimed at
  // where the mech will be when they land
  BARRAGE_FUSE: 2.0,        // seconds from the line appearing to the shells landing
  BARRAGE_DEPTH: 22,        // they catch the mech this far either side of the line: a touch on the throttle is not enough
  BARRAGE_DAMAGE: 2,
  BARRAGE_WALL: 0.6,        // seconds the water they throw up stands, solid
  BARRAGE_GAP: 15,          // how much of the tube's width a line with a gap leaves clear
  BARRAGE_BRACKET: [40, 64],   // a pair lands this far short of where the mech will be, and this far beyond:
                            // further beyond, so that its water is down before a mech at full throttle reaches it
  BARRAGE_REACT: 0.3,       // a pair is aimed so that leaving the throttle, opening it or braking gets out, begun this long after it shows
  // It grows with the threat over what its stage starts with:
  BARRAGE_THREAT_MAX: 8,    // ...as far as this many points over, and no further
  BARRAGE_THREAT_GAP: 0.5,  // a gap is this much narrower, per point
  BARRAGE_THREAT_AGAIN: 4,  // for every this many points the guns fire again after one more of the lines
  BARRAGE_AGAIN: 2.2,       // ...this many seconds after it: just after its shells land. Later, and there are
                            // ways of dodging the second that the stage's next line catches

  // Pickups: 'power' raises the weapon level, 'repair' mends hull
  PICKUP_RADIUS: 3.2,       // how near the mech must pass
  PICKUP_PULL_RANGE: 13,    // within this it is drawn in
  PICKUP_PULL_SPEED: 34,
  PICKUP_DRIFT: 0.5,        // dropped by a flyer, it keeps this much of the level's speed
  REPAIR_AMOUNT: 2,
  POWER_SPARE_SCORE: 1000,  // for a power pickup at full weapon level
  REPAIR_SPARE_SCORE: 500,  // for a repair at full hull

  // Arena: free movement, no scrolling
  ARENA_SPEED: 50,
  ARENA_ACCEL: 280,
  ARENA_BOOST: 1.7,         // boosting multiplies top speed by this
  ARENA_DASH_SPEED: 115,
  ARENA_STAND: 2.5,         // how far the mech's middle is above the floor when it stands on it
  ARENA_RUN_ACCEL: 460,     // feet grip: on the ground it starts, stops and turns quicker than in the air
  ARENA_STRIDE: 4.5,        // ground covered per footfall when running

  BODY_SHOVE: 110,          // the fastest a boss's solid body pushes the mech out of it, units/s

  // Power (power.js): with it out there is no flight, rifle, laser, boost or
  // energy shield, and the mech drops to its feet and runs
  POWER_OUT: 5,             // seconds it is out for, where nothing else says
  POWER_FALL: 70,           // how fast it falls with its thrusters dead, units/s each second...
  POWER_FALL_MAX: 75,       // ...and at most
  POWER_STEER: 55,          // how much it can change course on the way down
  POWER_RUN: 0.6,           // of flight's pace: a run
  POWER_SIDESTEP: 85,       // the dash, on its legs: as long and as safe as the other, not as far
  POWER_JUMP: 26,           // how fast it leaves the ground when it jumps: about 4.8 up, and down again in 0.75 s
  POWER_JUMP_EARLY: 0.15,   // pressed this long before its feet are down, it jumps as they land
  // On the path it comes back a system at a time: the thrusters, and this many
  // seconds after them the rest
  POWER_WAKE: { rifle: 0.6, lasers: 1.2, shield: 1.8 },

  // Running on the path (run.js), in a section on foot
  RUN_BEAT: 0.15,           // seconds between footfalls, at least: going faster than that its strides are longer
  RUN_ACROSS: 20,           // how fast it goes from side to side
  RUN_SIDESTEP: 58,         // the dash, on its legs
  RUN_BODY: [0.6, 4.4, 2.0],   // what of it can run into things, up from the ground: from its shins, to its head, or to its shoulders in a slide
  RUN_STEP: 0.7,            // it steps up onto what is only this much higher than its feet
  RUN_SLIDE: [0.45, 1.1],   // seconds a slide lasts, let go at once and held on
  RUN_SLIDE_STEER: 0.5,     // of RUN_ACROSS, while it slides
  RUN_DIVE: 110,            // how much faster it falls with the slide held in the air, units/s each second
  RUN_LEAP: 0.4,            // seconds its thrusters carry it up off the street as they come back
  // What stands in the way of a run, by how it is passed
  RUN_LOW: 3.2,             // jumped: at most this high
  RUN_OVER: 2.7,            // slid under: at least this far off the ground
  RUN_TALL: 7,              // run round: at least this high
  // What was in the air when the power went, coming down on a marked circle
  RUN_FALL_FUSE: 1.5,       // seconds from the circle appearing to its landing, which is as the mech gets there at the pace it is going
  // The circle's radius; and what is left lying there: half as wide, half as long, and as high. All of them are low enough to jump.
  RUN_FALLS: { flyer: { r: 5, body: [3.2, 2.5, 2.4] }, gunship: { r: 8, body: [4.6, 3.6, 3] } },
  RUN_FALL_DAMAGE: 1,

  // The lancers (lancer.js), which stand in the way of a run
  LANCER_HP: 6,             // one cut from the first blade
  LANCER_RADIUS: 1.7,       // to the blade, about its middle...
  LANCER_MIDDLE: 2.1,       // ...which is this high off the street
  LANCER_BODY: [1.1, 0.9, 3.2],   // to run into: half as wide, half as deep, and as high. It can be jumped
  LANCER_SCORE: 200,
  LANCER_NEAR: 6,           // it goes for a mech that will pass within this of it, to one side or the other
  LANCER_WIND: 0.95,        // seconds it winds up...
  LANCER_WIND_LEAST: 0.6,   // ...and at the least, whatever the threat
  LANCER_LOCK: 0.4,         // for the last of which its strip no longer turns
  LANCER_EARLY: 0.05,       // it thrusts this long before the mech would run into it
  LANCER_THRUST: 0.12,      // seconds the pike is out
  LANCER_REACH: 8.6,        // how long its strip is: no further than the first blade reaches one...
  LANCER_WIDE: 1.8,         // ...and how far either side of the middle of it
  LANCER_HIGH: 2.8,         // with its feet this high, the mech is over the pike
  LANCER_DAMAGE: 1,
  ROADBLOCK_STEP: 4.3,      // from one shield of a roadblock to the next
  ROADBLOCK_BODY: [1.6, 0.7, 6],  // too high to jump
  ROADBLOCK_SCORE: 80,      // for each that is cut down
  ROADBLOCK_TOLD: 2,        // seconds ahead of one that the HUD says so

  // The stage 1 boss
  BOSS_HP: 520,
  BOSS_RADIUS: 7,
  BOSS_SCORE: 5000,
  BOSS_WINDUP: { volley: 0.6, cross: 0.9, beam: 1.2 },   // seconds of warning before each attack
  BOSS_SHOT_SPEED: 95,
  BOSS_RING_SPEED: 60,
  BOSS_RING_COUNT: 36,      // shots in each ring of the cross burst

  // The rival's frame: the size of the mech, and moving by the mech's own rules
  // (ARENA_SPEED and the rest, above)
  RIVAL_HP: 420,
  RIVAL_RADIUS: 2.2,        // against shots and the blade; against walls it is the mech's own size
  RIVAL_SCORE: 8000,
  RIVAL_START: 45,          // it waits this far past the middle of the deck, facing the gate
  RIVAL_INTRO: 2.4,         // ...for this long, once the mech is through
  RIVAL_RANGE: 34,          // how far from the mech it likes to be
  RIVAL_TURN: [2.5, 5],     // seconds it circles one way before it may go the other (least, most)
  RIVAL_DODGE: [1.6, 3],    // seconds between its sidesteps
  RIVAL_GROUND: [4, 7],     // seconds it stays on its feet before it takes off
  RIVAL_AIR: [3, 6],        // ...and in the air before it lands
  RIVAL_HEIGHT: [7, 18],    // how high over the floor it flies
  // Its attacks. The wind-ups are the warning, and threat does not shorten them
  RIVAL_REST: [1.3, 2.4],   // seconds between one attack and the next (least, most)
  RIVAL_WINDUP: { volley: 0.55, rush: 1.0, swarm: 1.0, cut: 1.25 },   // the swarm is the second phase's; the cut, the great blade's, only at the dish
  RIVAL_VOLLEY: 5,          // shots in a lance volley
  RIVAL_SHOT_SPEED: 100,
  RIVAL_SHOT_GAP: 0.16,     // seconds between them
  RIVAL_RUSH_LOCK: 0.4,     // the rush's line stops following the mech this long before it comes
  RIVAL_RUSH_SPEED: 130,
  RIVAL_RUSH_PAST: 14,      // it carries on this far past where it was aimed
  RIVAL_RUSH_SKID: 40,      // ...and is still going this fast when the rush is spent: it skids a little further
  RIVAL_RUSH_RANGE: [10, 80],   // it rushes only from this far off (least, most)
  RIVAL_RUSH_RADIUS: 2.6,   // its blades hurt what they pass this near
  RIVAL_RUSH_DAMAGE: 2,
  RIVAL_FACE: 14,           // how fast it can turn to face the mech, radians a second...
  RIVAL_OPEN_FACE: 4,       // ...and after a rush, while it is open: the mech has its back for a moment
  RIVAL_OPEN: 1.0,          // seconds it is open after a rush...
  RIVAL_OPEN_PARRIED: 2.0,  // ...and after one that was parried
  PARRY_PUSH: 65,           // the speed both are thrown back at when the blades meet
  PARRY_INV: 0.5,           // seconds of safety a parry gives the mech
  // Its second phase, below half its hit points. Everything is quicker: each of
  // these multiplies the first phase's number
  RIVAL_SHIFT: 1.0,         // seconds it stands, its vanes opening, as the phase changes
  RIVAL_QUICK: { windup: 0.8, rest: 0.6, dodge: 0.7, gap: 0.8 },
  RIVAL_QUICK_SHOTS: 2,     // ...and its volley has this many more shots
  RIVAL_WHEEL: 0.3,         // between the two rushes it skids round for this long
  RIVAL_AGAIN: 0.75,        // ...and the second one's warning is this long, RIVAL_RUSH_LOCK of it locked
  // The laser swarm: so many waves of so many, each homing until the mech
  // dashes or gets behind cover
  RIVAL_SWARM: 5,           // lasers in a wave
  RIVAL_SWARM_WAVES: 2,
  RIVAL_SWARM_GAP: 1.0,     // seconds between waves: longer than a dash takes to come back
  RIVAL_SWARM_FLIGHT: 1.0,  // seconds to reach the mech at no distance...
  RIVAL_SWARM_SPEED: 150,   // ...and a second more for each this many units away
  RIVAL_SWARM_STAGGER: 0.05,// each arrives this long after the one before
  RIVAL_SWARM_FAN: 42,      // how fast they spread from its back
  RIVAL_SWARM_COAST: 0.5,   // seconds one flies on once it has lost the mech
  // The ship's guns: shells straight down onto marked circles
  RIVAL_GUNS: 3,            // circles in a salvo
  RIVAL_GUN_GAP: 0.35,      // seconds between them
  RIVAL_GUN_EVERY: 3.2,     // ...and from one salvo to the next
  RIVAL_GUN_FUSE: 1.6,      // seconds from a circle appearing to its shell landing
  RIVAL_GUN_RADIUS: 10,
  RIVAL_GUN_DAMAGE: 1,
  RIVAL_FALL: 60,           // beaten in the air on the deck, it comes down this fast (a second, each second)
  RIVAL_REEL: 0.6,          // ...and once down it reels for this long, then leaves
  RIVAL_GONE: 0.5,          // the stage is called clear no sooner than this after it is through the shield
  RIVAL_LEAVE_SPEED: 150,
  // Stage 3's boss: a walker on four legs. Its hull turns everything aside, and
  // it falls when two of its legs are destroyed. Where it is measured from:
  // half sizes from the middle of the hull, [forward, right, up]
  WALKER_HULL: [16, 10, 7],
  // The edges taken off that block: which way each cut looks [forward, right,
  // up], and a point on it. tools/walker_model.mjs has the same shape.
  WALKER_CUTS: [
    [1, 1, 0, [16, 5, 0]],      // the corners, seen from above
    [0, 6, 3, [0, 7, 7]],       // the shoulders
    [0, 6, -4, [0, 10, -1]],    // the flanks, in towards the belly
    [6, 0, 4, [16, 0, 1]],      // the brow
    [5, 0, -4, [16, 0, -2]],    // the chin
  ],
  WALKER_STANDS: 22,        // how far the underside of the hull is above the floor
  WALKER_HIP: [12, 9, -1],  // where each leg is hung, from the hull's middle (forward and right either way)
  WALKER_FOOT: [26, 23],    // where each foot stands at rest, the same way
  WALKER_THIGH: 21,         // hip to knee...
  WALKER_SHIN: 40,          // ...and knee to ankle
  WALKER_ANKLE: 3.5,        // how high the ankle is over the sole
  WALKER_LIMB: [2.8, 2.4, 4.2],   // how thick the thigh, the shin and the foot are, half across
  WALKER_LEG_HP: 180,
  WALKER_LEG_SCORE: 2500,
  WALKER_FALLS_AT: 2,       // legs destroyed
  WALKER_AIM: [5, 26],      // how high over the floor a leg is aimed at (least, most): level with the mech, if it can be
  // Its armour is too thick for shots from far off: from a mech further than the
  // first of these from what it hits, a shot loses force, until at the second it
  // has only this share of it left. Beyond the first is also where it answers
  // with missiles
  WALKER_RANGE: [75, 100, 0.35],
  WALKER_INTRO: 2.4,        // seconds it stands, once the mech is through the gate
  WALKER_CIRCUIT: 78,       // it walks round the middle of the plaza, this far out
  WALKER_PACE: 4.5,         // units/s
  WALKER_STEP: 1.5,         // seconds from one foot lifting to the next
  WALKER_SWING: 1.0,        // ...and how long each is in the air
  WALKER_LIFT: 7.5,         // how high it is picked up
  WALKER_STAGGER: 1.5,      // seconds it stands reeling when the first leg goes
  WALKER_TOTTER: 1.3,       // ...and before it comes down when the second does, its shadow marking where
  WALKER_FALL: 50,          // how fast it comes down, units/s each second
  WALKER_SPLAY: 34,         // how far out from its hips the feet it has left slide as it does, if there is room
  WALKER_CRUSH: 2,          // damage, to what is under it
  WALKER_DOWN: 1.6,         // seconds it lies still once it is down, before it starts again
  WALKER_TURN: 9,           // how fast the mech turns to face the part it is locked on, radians a second
  // What it does to the mech. Every attack is announced, and threat takes
  // nothing off the warnings: it lengthens the volley (THREAT_BOSS_VOLLEY) and
  // shortens the rests. A step is an attack whatever else it is doing.
  WALKER_STAMP: 6.5,        // a foot crushes what is this near where it lands: the mark on the paving
  WALKER_STAMP_HIGH: 6,     // ...and no higher than this
  WALKER_STAMP_DAMAGE: 2,
  WALKER_RING_SPEED: 42,    // the ring that runs out over the paving from there
  WALKER_RING_REACH: 55,    // how far it gets
  WALKER_RING_HIGH: 2.2,    // how far off the paving the mech's feet have to be to clear it
  WALKER_RING_WIDE: 1,      // half across
  WALKER_RING_DAMAGE: 1,
  WALKER_ATTACKS: ['volley', 'sweep', 'volley', 'pulse'],    // in turn
  WALKER_WINDUP: { volley: 0.8, salvo: 1.3, sweep: 1.6, pulse: 3.8, slam: 1.4, flail: 1.7 },    // seconds of warning (the last two once it is down)
  WALKER_REST: [1.3, 2.3],  // seconds between one attack and the next, at the least and the most
  WALKER_GUNS: [[2, 14.6, -0.5], [0, 14.6, -0.5], [-2, 14.6, -0.5]],   // a battery's muzzles, from the hull's middle [forward, out, up]
  WALKER_GUN_DOWN: 0.9,     // the steepest they can fire downwards, radians: about 52 degrees
  WALKER_VOLLEY: 6,         // shots
  WALKER_VOLLEY_GAP: 0.15,  // seconds between them
  WALKER_SHOT_SPEED: 90,
  // Its missiles, for a mech that stays out of range of what it is locked on,
  // whatever else it is doing. As with the rival's lasers, a dash shakes them
  // off, and so does cover
  WALKER_FAR: 2,            // seconds out of range before the first of them are announced...
  WALKER_SALVO_EVERY: 4,    // ...and from the last of those to the next, while it stays there
  WALKER_RACKS: [[-3, 8.9, 7], [-7, 8.9, 7]],   // the racks on its rear shoulders, from the hull's middle [forward, out, up], and the same on the left
  WALKER_SALVO: 6,          // missiles in a wave, and one more for each THREAT_BOSS_VOLLEY
  WALKER_SALVO_WAVES: 2,
  WALKER_SALVO_GAP: 1.7,    // seconds between waves: about as long as one is in the air, so that each has to be answered
  WALKER_SALVO_FLIGHT: 1.0, // seconds to reach the mech at no distance...
  WALKER_SALVO_SPEED: 150,  // ...and a second more for each this many units away
  WALKER_SALVO_STAGGER: 0.05,     // each arrives this long after the one before
  WALKER_SALVO_FAN: 72,     // how fast they spread...
  WALKER_SALVO_RISE: 26,    // ...and climb, off its back: out to the sides, where they are seen coming round
  WALKER_SALVO_COAST: 0.5,  // seconds one flies on once it has lost the mech
  WALKER_CHIN: [10.2, 0, -9],       // the turret under the chin, from the hull's middle the same way
  WALKER_SWEEP_TURN: 3.2,   // how fast it comes round after the mech, and its line with it, radians a second
  WALKER_SWEEP_LOCK: 0.6,   // the line stops following it this long before the beam is fired
  WALKER_SWEEP_TIME: 1.0,   // seconds the beam takes down the line
  WALKER_SWEEP_FAR: 60,     // it starts at least this far out along the paving...
  WALKER_SWEEP_OVER: 0.12,  // ...and at least this far over the mech, in radians, so that flying is no way out of it
  WALKER_SWEEP_UP: 1.75,    // the highest it can be turned, from straight down: a little over level
  WALKER_SWEEP_UNDER: 14,   // and ends this far behind the turret, under the hull
  WALKER_SWEEP_RADIUS: 2.4,
  WALKER_SWEEP_DAMAGE: 2,
  WALKER_PULSE_SPEED: 110,
  WALKER_PULSE_FROM: 4,     // how high over the paving it runs out from: lower than anything that shelters from it
  WALKER_PULSE_REST: 1.2,   // seconds more rest after one, for a mech that has it to get over
  // The walker once it is down (fallen.js). Places on it are from the middle of
  // its hull, [forward, right, up]; the deck it can be stood on is 7 up.
  WALKER_CORE: [4.5, 0, 8.2],       // the core, where the armour over its back has split...
  WALKER_CORE_SIZE: 3,              // ...half across
  WALKER_CORE_HP: 320,
  WALKER_CORE_SCORE: 6000,
  WALKER_CORE_OPEN: 0.8,    // seconds it takes to show
  WALKER_CORE_DUCK: 6,      // how far it draws down into the hull while a leg comes across above it
  WALKER_DRAG: [0.12, 0.24, 0.36],    // how fast it can turn where it lies, radians a second, with none, one and two legs to drag itself by
  WALKER_DRAG_STEP: 8,      // how far a foot is left behind before it is picked up and put down again
  WALKER_DOWN_ATTACKS: ['arm', 'volley', 'pulse', 'arm', 'sweep', 'pulse'],   // in turn; what cannot reach the mech gives way to what can
  WALKER_DOWN_REST: [0.7, 1.3],     // everything is quicker: shorter rests...
  WALKER_DOWN_MORE: 4,      // ...this many more shots in a volley...
  WALKER_SWEEP_AGAIN: 1.2,  // ...and the sweep comes twice, this many seconds of warning before the second
  WALKER_PULSE_EVERY: 7,    // seconds at the least from one pulse to the next beginning to gather
  WALKER_GUN_ARC: 1.2,      // how far round from straight out of its flank a battery can be turned, radians
  WALKER_EYE: [16.6, 0, -0.5],      // its turret is crushed under it: the sweep comes out of its eye
  WALKER_EYE_ARC: 1.25,     // ...no further round than this from straight ahead...
  WALKER_EYE_UP: 2.7,       // ...and as high as this, from straight down
  WALKER_EYE_NEAR: 3,       // the line ends this far in front of it
  // A leg coming down on a marked circle
  WALKER_SLAM: 8,           // how far from the middle of the mark it crushes
  WALKER_SLAM_DAMAGE: 2,
  WALKER_SLAM_REACH: [22, 52],      // from its hip, the least and the most
  WALKER_SLAM_FOLLOW: 45,   // how fast the mark follows the mech, units/s...
  WALKER_SLAM_LOCK: 0.55,   // ...until this long before it falls
  WALKER_SLAM_UP: 30,       // the foot hangs this high over it
  WALKER_SLAM_TIME: 0.25,   // seconds it takes to fall
  WALKER_SLAM_STUCK: 0.8,   // ...and it is held in the paving, after
  // A leg swept across its own back
  WALKER_FLAIL_SPEED: 3.2,  // how fast it goes round, radians a second: quick enough to be jumped close to the hip
  WALKER_FLAIL_HIGH: 2.7,   // how far off the deck the mech's feet have to be to clear it
  WALKER_FLAIL_DAMAGE: 1,
  WALKER_FLAIL_THROW: [46, 18],     // what it catches is thrown off: how fast, along and up
  WALKER_FLAIL_OUT: 21.6,   // how far from the hip the ankle is as it goes, and how high over the hull's middle: the shin lies flat
  WALKER_FLAIL_UP: 9.2,
  WALKER_FLAIL_ARC: [-0.1, 1.68, 0.25, 1.22],       // from where to where, from lengthwise to across and a little over; less far if another leg stands that way
  BEAM_LOCK: 0.45,          // the beam stops tracking this long before it fires
  BEAM_TIME: 0.5,
  BEAM_RADIUS: 2.2,
  BEAM_DAMAGE: 2,

  // Stage 4's fight in the relay hall (hall.js): the rival again, made to be
  // put down, not beaten. Its hit points are a guard, a share of the deck's.
  HALL_GUARD: 0.45,         // of RIVAL_HP
  HALL_DOWN: 6.5,           // seconds it is down, the window: threat does not shorten it
  HALL_RISE: 1.0,           // seconds it stands as it gets up again
  HALL_PARRY_GUARD: 0.25,   // of its guard that a parry takes off
  HALL_DOWN_SCORE: 1500,    // each time it is put down
  HALL_RELAY_HP: 100,       // most of a window for two rifles, firing as it dodges; two for the rifle alone
  HALL_RELAY_RADIUS: 4.4,   // what shots and the blade meet: a pillar this thick up the middle of it
  HALL_RELAY_SCORE: 3000,
  HALL_BLAST: 32,           // a relay going up throws back what is this near...
  HALL_BLAST_PUSH: 70,      // ...at this speed, and harms nothing
  HALL_SURGE: 3,            // seconds between a relay under fire arcing back at the mech...
  HALL_SURGE_REACH: 90,     // ...on it, from this far off; further, round the relay
  HALL_FINS_DOWN: 2.5,      // seconds into the window before the fins not warding fly again
  // The fins, flown off its back: one hangs over each relay with a ward round
  // it, and the rest fight. Each takes station round the mech and fires down a
  // line it shows first, as the rush's line is shown.
  FIN_RANGE: 30,            // how far from the mech they take station
  FIN_SPEED: 110,
  FIN_AIM: 0.9,             // seconds the lines follow the mech...
  FIN_LOCK: 0.4,            // ...and stand still, blinking, before the first fires
  FIN_GAP: 0.25,            // seconds between one fin firing and the next
  FIN_FLASH: 0.15,          // how long a line shows once it has fired
  FIN_RADIUS: 0.9,          // it hurts what it passes this near
  FIN_DAMAGE: 1,
  FIN_REST: [4, 5.8],       // seconds between one flight of them and the next (least, most)
  FIN_WARD: 9,              // how high over a relay's top its fin hangs
  // The arcs: circles marked round a broken relay's stump, by the deck guns' rule
  ARC_EVERY: 3.2,           // seconds between strikes round one stump
  ARC_REACH: 45,            // how far from it they fall
  ARC_COUNT: 2,             // circles in a strike, one of them on the mech if it is that near
  ARC_GAP: 0.3,             // seconds between them
  // The rival's leaving, once the last relay has gone: it lies, gets up, looks
  // at the mech, and goes for the far door.
  HALL_END_DOWN: 0.7,
  HALL_END_LOOK: 0.6,
  HALL_END_SPEED: 150,
  HALL_END_CUT: 0.5,        // seconds it takes to cut the far door open
  // The mech, flown out after it (hall.js, toDoor): it waits this far short of
  // the door and to one side while the door is cut, crossing the hall this high.
  HALL_OUT_WAIT: 26,
  HALL_OUT_ASIDE: 7,
  HALL_OUT_HIGH: 10,

  // The way out (escape.js). The fire comes up the spine at a steady speed,
  // from the moment the last relay goes, and reaches the far door so long after.
  FIRE_SPEED: 1.25,         // times BASE_SPEED
  FIRE_DOOR: 8,             // seconds from the last relay to its reaching the far door
  FIRE_GIVEN: 300,          // how far behind the far door it is, for a run picked up there
  FIRE_BURN: 2,             // seconds between hull lost, for a mech still in the hall when it gets there
  FIRE_REACH: 1.5,          // it has caught the mech when it is this near behind it
  FIRE_WARN: 160,           // the HUD's bar shows it from this far behind
  // The rival on the way out, ahead of the mech
  ESCORT_LEAD: 42,          // how far ahead it flies
  ESCORT_SIDE: 7,           // ...and to which side
  ESCORT_DROP: 70,          // how high above that it comes down from, joining the mech off the dish's rim (stage 6)
  ESCORT_LANCE: 6,          // what each shot of its lance does to a plate
  ESCORT_HIT_SCORE: 20,     // a hit on it while it is turned on the mech pays this, and does nothing else
  ESCORT_RUSH_AIM: 0.6,     // its rush's line follows the mech this long...
  ESCORT_RUSH_LOCK: 0.4,    // ...and stands, blinking, this long before it comes
  ESCORT_RUSH_SPEED: 130,   // relative to the mech
  ESCORT_RUSH_PAST: 30,     // it carries on this far past it
  ESCORT_BACK: 1.3,         // missed, it comes back up past the mech at this much of BASE_SPEED, as an interceptor
  // The rival beside the mech on stage 6's climb and in the seam (companion.js)
  COMPANION_FIRE: 0.9,      // seconds between shots of its lance
  COMPANION_DAMAGE: 3,      // what each does: a flyer's worth
  COMPANION_REACH: 220,     // how far ahead of itself it shoots (behind, rolled over)
  COMPANION_CONE: 0.12,     // on the lift-off only what is this near its own line, by the range (and 4 more)
  COMPANION_NEAR: 1.6,      // after that, nothing within this much of the mech's aim (as the assist cone measures)
  COMPANION_LEAD: 70,       // how far ahead it flies in the seam
  CLEAVE_REACH: 300,        // the mech is this far short of what is to be cut when the rival goes to it...
  CLEAVE_RUSH: 170,         // ...at this speed, against the mech's
  CLEAVE_LATE: 1.8,         // it waits at the face until the mech is this many seconds from it
  CLEAVE_WIND: 0.35,        // then draws the great blade back this long
  CLEAVE_SWING: 0.14,       // and through
  CLEAVE_OPEN: 0.6,         // the cut parting, from shut to as wide as it goes
  // Stage 6's rockfall (rockfall.js): the stones coming down the tube, all together.
  STONE_SPEED: 0.5,         // times BASE_SPEED, towards the mech, on top of the level's
  STONE_LINE: 220,          // how far its line runs on ahead of each
  STONE_HP: 3,              // a small one: it breaks to the rifle
  STONE_SCORE: 60,
  // Stage 6's burn (burn.js): speed is heat, and what is behind is coming.
  HEAT_FILL: 3.6,           // heat fills at (speed / BASE_SPEED - 1) / this a second: six seconds flat out, about three in a boost
  HEAT_TOLL: 0.5,           // full, it costs a hull and falls to this
  HEAT_COOL: 0.5,           // out of the burn it cools this much a second
  BURN_SCATTER: 0.025,      // shots fired in the burn are thrown off their line by up to this, in radians
  DEBRIS_SPEED: 1.15,       // wreckage comes down at this of BASE_SPEED, whatever the throttle
  DEBRIS_BEHIND: 70,        // starting this far behind the mech as it passes where it was laid
  DEBRIS_LINE: 150,         // its line runs this far ahead of it down the tube

  // Stage 4's way in: a plate across the tube, the broadside's batteries and interceptors
  PLATE_HP: 70,             // the breach: ten seconds of fire at 1.0x, from 600 away
  PLATE_SCORE: 2500,
  PLATE_FAR: 620,           // it can be aimed at and locked from this far off
  PLATE_CRASH: 2,           // what flying into one still standing costs
  BROADSIDE_DEPTH: 3,       // how deep along the path a battery's fire is
  BROADSIDE_DAMAGE: 2,      // to what is in it as it fires, dashing or not
  BROADSIDE_SHOWN: 420,     // its line shows from this far off
  INTERCEPT_SPEED: 1.3,     // times BASE_SPEED, whatever the throttle
  INTERCEPT_FROM: 170,      // how far behind it comes from
  INTERCEPT_HOLD: 3.2,      // seconds it flies beside the mech, firing across the tube
  INTERCEPT_SETTLE: 22,     // it settles beside the mech only if it is coming up no faster than this
  INTERCEPT_FIRE: 0.7,      // seconds between its shots
  INTERCEPT_SHOT: 34,       // their speed across the tube

  // Stage 5's boss (loco.js): the engine of the enemy's train, in the storm. The
  // arena travels with it, and the sand going by under it is not ground.
  SAND_HOVER: 3.4,          // the mech holds this high over sand going by: it will not come down onto it
  SAND_SPEED: 1.0,          // how fast the sand goes by, of BASE_SPEED (and the things by the track)
  // The things by the track (track.js).
  TRACK_AHEAD: 1000,        // how far ahead of the mech one comes in
  TRACK_BEHIND: 40,         // and how far behind it is let go
  TRACK_LINE: 480,          // how far its line on the sand runs on ahead of it: the HUD says which way from then
  // Its hull, as the walker's is measured: half sizes from its middle,
  // [forward, right, up], and the edges taken off. tools/loco_model.mjs has the
  // same shape. It stands on the floor, its middle LOCO_AT past the arena's.
  // Twice the size it was first built, as the train's cars are.
  LOCO_HULL: [80, 14, 16],
  LOCO_CUTS: [
    [1, 0, 1, [80, 0, 6]],      // the nose, sloping back to the cab
    [1, 1, 0, [80, 7, 0]],      // its corners, seen from above
    [0, 3, 2, [0, 14, 10]],     // the shoulders along its back
    [-1, 0, 1, [-80, 0, 12]],   // the back end, over the coupling
  ],
  LOCO_AT: 20,
  LOCO_TURRET: [24, 0, 25],         // where the main gun turns, from the hull's middle [forward, right, up]
  LOCO_GUN_DOWN: 0.55,      // it can be turned no further down than this, radians: not into its own back
  LOCO_BARREL: 15,          // from there to the muzzle
  LOCO_GUN_RADIUS: 6.4,     // what shots and the blade meet
  LOCO_GUN_HP: 300,         // four windows for the rifle alone; two or three with the charge and the blade
  LOCO_GUN_SCORE: 9000,
  LOCO_GUN_NEAR: 40,        // within this far of the turret, flat, and not well over it...
  LOCO_GUN_OVER: 14,        // ...(this far over the muzzle), the gun cannot be brought to bear: inside its reach
  LOCO_AIM: 0.8,            // seconds its line follows the mech...
  LOCO_LOCK: 0.5,           // ...and then stands, locked and blinking, before the shell goes down it
  LOCO_GUN_REST: [0.9, 1.5],        // seconds from one shell to the next line, at the least and the most
  LOCO_TWICE: 0.6,          // second phase: the second line this long behind the first
  LOCO_SHELL_SPEED: 175,
  LOCO_PAST: 6,             // its line ends this far past what it is aimed at, unless something stops it first
  LOCO_SHELL_RADIUS: 1.2,
  LOCO_RING: 16,            // where a shell ends it bursts into a flat ring of this many shots...
  LOCO_RING_SPEED: 30,      // ...going out this fast...
  LOCO_RING_LIFE: 1.5,      // ...for this long
  LOCO_BLIND: 1.0,          // blind, it fires at where the mech was this long ago
  LOCO_WINGS: [4, 6, 8],    // drones in each wing, and the last for every one after
  LOCO_LAUNCH: 2,           // seconds a wing takes to leave the racks
  LOCO_WINDOW: 9,           // seconds from the last drone down to the next wing: the hood is open
  LOCO_HOOD: 0.6,           // seconds the hood takes to open or shut
  LOCO_DRONE_RANGE: [30, 50],       // drones keep this far from the mech...
  LOCO_DRONE_HIGH: 40,      // ...and at least this high over the sand: over everything on the train
  LOCO_DRONE_SPEED: 58,      // faster than the mech, so a wing keeps up with it
  LOCO_DRONE_WEAVE: [3, 4],         // and weaves across that, this far each way, this fast (radians a second)
  LOCO_DRONE_HP: 8,         // more than the path's drone has: a wing is a part of the fight, not a moment of it
  LOCO_DRONE_ROUND: 0.3,    // how fast a wing goes round the mech, radians a second
  LOCO_DRONE_EVERY: 0.4,    // seconds from one drone's shot to the next's, across the whole wing
  LOCO_DRONE_SHOT: 88,
  LOCO_CONE: 0.44,          // the lasers' locks gather on drones this near the line to the one locked, radians (25 degrees)
  LOCO_VENT_AFTER: 1.2,     // seconds a mech is inside the gun's reach before the vents answer
  LOCO_VENT_WARN: 1.5,      // seconds a strip is marked...
  LOCO_VENT_TIME: 0.9,      // ...and scalded
  LOCO_VENT_EVERY: 4.5,     // seconds at the least from one to the next
  LOCO_VENT_REACH: 9,       // how far the scald reaches off the back, or out from a flank
  LOCO_VENT_DAMAGE: 1,
  // The rake: every so often, in place of a shell, the gun swings a stream of
  // fire all the way round at the mech's height (loco.js).
  LOCO_RAKE_EVERY: 3,       // every third turn of the gun is a rake
  LOCO_RAKE_AIM: 0.9,       // seconds its sheet follows the mech's height, as the turret swings round to where it starts...
  LOCO_RAKE_LOCK: 0.5,      // ...and then stands, marked, before the stream comes
  LOCO_RAKE_FROM: 1.4,      // it starts this far round from the mech, radians, behind it the way it turns
  LOCO_RAKE_TURN: 2.2,      // radians a second it swings round: all the way, once
  LOCO_RAKE_RADIUS: 2.4,    // how thick the stream is
  LOCO_RAKE_DAMAGE: 1,
  LOCO_PHASE_REST: 0.6,     // second phase: the gun's rests and the vents' wait take this much of their time
  LOCO_SHED_ACCEL: 7,       // the cars it sheds drop back faster by this, units/s each second...
  LOCO_SHED_SPEED: 26,      // ...up to this
  LOCO_INTRO: 2.5,          // seconds before the first wing, once the mech is through the gate
  LOCO_BLOW: 1.6,           // seconds from the gun destroyed to the engine going up with it
  LOCO_STOP: 5,             // seconds the wreck takes to come to a stop, and the sand with it
  LOCO_AWAY: 30,            // the mech flies off: this far up through the storm's lid, and the stage is clear

  // A fight on the path (held.js): the level held at a place until a boss is
  // beaten, the mech drawn out of the tube into a room beside the boss, turned
  // to face it.
  HOLD_PULL: 4,             // how quickly it is drawn out into the room as the hold begins, and back into the tube after
  HOLD_BEHIND: 10,          // the level is held this far short of the battle car's back end
  // Stage 5's mid-boss (battlecar.js): the battle car, half-way up the train,
  // one armoured box car with its weapons inside it. Its measures are along it
  // from its back end, across from its centre line, and up from the sand.
  CAR_LONG: 200,
  CAR_HALF: 11,             // half its width
  CAR_ROOF: 34,             // how high its roof is: higher than any car in the train
  CAR_ROOM: [20, 8, 90, 24],   // the room it is fought from: past each end of it, from its side, out to, and over its roof
  CAR_INTRO: 2.6,           // seconds from the hold to its first attack, while the view swings round...
  CAR_OUT: 1.4,             // ...the last this long of it for its guns to run out and its racks to rise
  CAR_PART_SCORE: 700,      // each weapon
  CAR_SCORE: 2500,          // when the last goes: more than a gunship, less than a boss
  CAR_REST: [2.2, 3.0],     // seconds between attacks, at the least and the most, with every weapon there...
  CAR_QUICKER: 0.1,         // ...and a tenth less for each weapon gone
  CAR_ATTACKS: ['volley', 'salvo'],   // in turn, leaving out what has no weapon left to make it
  // Its gun ports, low along its side: twin guns run out of them, and fire
  // volleys at the mech by turns.
  CAR_PORTS: [34, 100, 166],
  CAR_PORT_UP: 13,          // how high over the sand
  CAR_PORT_OUT: 3.2,        // how far the guns run out of the side
  CAR_PORT_RADIUS: 3.2,     // what shots and the blade meet
  CAR_PORT_HP: 70,
  CAR_VOLLEY_AIM: 1.1,      // a port's guns turn on the mech this long...
  CAR_VOLLEY: 4,            // ...and fire this many shots, alternately led and not...
  CAR_VOLLEY_MORE: 0.15,    // ...and this many more for each point of threat over the stage's own
  CAR_VOLLEY_EVERY: 0.2,    // seconds apart
  CAR_SHOT_SPEED: 65,
  CAR_MUZZLE: 6.4,          // from where its guns turn out to their muzzles
  // Its rams, between the ports: plates in the side that punch out at a mech
  // in front of one.
  CAR_RAMS: [67, 133],
  CAR_RAM_UP: 19,           // how high over the sand
  CAR_RAM_LANE: [7, 7],     // a mech this near the line it punches along, along the car and up, is in front of it...
  CAR_RAM_REACH: 30,        // ...and one this near the car's side sets it off; it punches as far
  CAR_RAM_WARN: 1.0,        // the plate is marked this long...
  CAR_RAM_PUNCH: 0.18,      // ...it punches out in this long...
  CAR_RAM_HANG: 1.7,        // ...hangs out this long...
  CAR_RAM_BACK: 0.6,        // ...draws back in this long...
  CAR_RAM_AGAIN: 1.0,       // ...and waits this long before it can again
  CAR_RAM_HEAD: 5,          // half the size of its head, and of the plate it is in the side...
  CAR_RAM_ROD: 1.4,         // ...and its piston's radius
  CAR_RAM_DAMAGE: 1,
  CAR_RAM_THROW: 60,        // the mech it hits is thrown back at this speed
  CAR_RAM_HP: 50,
  CAR_RAM_RANGE: [12, 24, 0.12],   // shots from further off than the blade reaches do less (body.js, bite())
  // Its missile racks, on the roof at its ends: they rise out of hatches.
  CAR_RACKS: [16, 184],
  CAR_RACK_X: -3,           // across the roof from its middle: towards the far side, so that the roof hides them from low down
  CAR_RACK_UP: 3.5,         // how high they rise
  CAR_RACK_RADIUS: 3,
  CAR_RACK_HP: 60,
  CAR_SALVO_AIM: 1.0,       // a rack's lamps flash this long...
  CAR_SALVO: 3,             // ...and it sends this many, and one more for each THREAT_BOSS_VOLLEY over the stage's own...
  CAR_SALVO_FLIGHT: 1.7,    // ...which take this long to reach the mech from nowhere...
  CAR_SALVO_SPEED: 110,     // ...and a second more for each this many units away...
  CAR_SALVO_STAGGER: 0.14,  // ...each arriving this long after the one before
  CAR_SALVO_FAN: 26,        // how fast they spread along the car...
  CAR_SALVO_RISE: 34,       // ...and climb, as they leave
  CAR_SALVO_COAST: 0.5,     // seconds one flies on once it has lost the mech

  // Stage 6's hangar door (door.js): a fight on the path, in front of the
  // mech. Its measures are along the path back from the wall it is in, across
  // from the tube's middle, and up from it.
  DOOR_W: 60,               // the shutter: how wide...
  DOOR_H: 30,               // ...and how high
  DOOR_BOX: [20, 140, 35, 20],   // the box the mech is kept in: from the wall, nearest and furthest; half its width; half its height
  DOOR_HOLD: 125,           // the level is held this far short of the wall
  DOOR_INTRO: 2.5,          // seconds from the hold to its first attack
  DOOR_HP: 230,             // three windows with the rifle alone; two with the charge, the lasers and the blade
  DOOR_RADIUS: 13,          // what a shot meets of it, round its middle
  DOOR_SCORE: 3000,         // when it goes: a mid-boss
  DOOR_WINDOW_SCORE: 400,   // each window
  // Its two projectors, one each side of it, which hold the barrier over it.
  DOOR_PROJECTOR_X: 37,     // how far out from the middle
  DOOR_PROJECTOR_RADIUS: 3.2,
  DOOR_PROJECTOR_HP: 18,    // a full charge from the second rifle; about two seconds of the first...
  DOOR_PROJECTOR_THREAT: 0.5,   // ...and half as much more for threat as the door, so the rifle begun at the blink is still in time
  DOOR_RELIGHT: 3,          // one put out alone is lit again by the other this long after
  DOOR_WINDOW: 6,           // both out together: the barrier is down this long
  // The rival, beside the mech: its rush on its own projector.
  DOOR_FIRST: 5,            // seconds from the hold to its first line-up...
  DOOR_RUSH_EVERY: 10,      // ...and from one rush to the next
  DOOR_RUSH_AIM: 0.6,       // its line follows this long...
  DOOR_RUSH_LOCK: 0.4,      // ...and stands, blinking, this long before it goes
  DOOR_RUSH_SPEED: 140,
  DOOR_STATION: [62, 22, 4],   // where it waits: back from the wall, out to its projector's side, up
  DOOR_LANCE: 3,            // what each shot of its lance does to the door in a window...
  DOOR_LANCE_EVERY: 0.45,   // ...this often
  // Its defences, in turn (DOOR_ATTACKS), with a rest between that shortens
  // by a third after each window.
  DOOR_ATTACKS: ['volley', 'bar', 'fighters'],
  DOOR_REST: [2.2, 3.2],
  DOOR_QUICKER: 1 / 3,
  DOOR_BATTERY_Y: 21,       // its batteries, above it and below
  DOOR_VOLLEY_AIM: 0.8,     // a battery turns on the mech this long...
  DOOR_VOLLEY: 6,           // ...and fires this many, alternately led and not, by turns at the mech and the rival...
  DOOR_VOLLEY_MORE: 0.2,    // ...and this many more for each point of threat over the stage's own
  DOOR_VOLLEY_EVERY: 0.2,
  DOOR_SHOT_SPEED: 85,
  DOOR_BAR_COUNT: 1.5,      // the bar: its line brightens this long...
  DOOR_BAR_ON: 0.5,         // ...and it is fire this long...
  DOOR_BAR_HALF: 2,         // ...this far each side of its line
  DOOR_BAR_DAMAGE: 2,       // to what is in it, dashing or not
  DOOR_FIGHTERS: 3,         // out of the side bays at a time
  DOOR_FIGHTER_NEAR: [30, 55],   // they keep this far in front of the mech
  DOOR_FIGHTER_LIFE: 9,     // seconds before they go back
  DOOR_FIGHTER_FIRE: [1.5, 2.2],   // seconds between each one's shots
  DOOR_FIGHTER_SHOT: 70,
  // Broken: the lens behind it, and the rival between it and the mech.
  DOOR_GATHER: 3.8,         // the lens gathers this long...
  DOOR_BEAM_TIME: 5,        // ...and burns this long...
  DOOR_BEAM_DAMAGE: 3,      // ...and what it sees loses this, once
  DOOR_COVER: 18,           // the rival stops this far in front of the mech, on the line to the lens...
  DOOR_COVER_AIM: 0.6,      // ...its line following this long, and blinking DOOR_RUSH_LOCK
  DOOR_WARD: 5,             // its fins' ward: this far out from its middle, so the shadow is 10 across at its back
  DOOR_THROWN: 2.2,         // seconds it is seen thrown back past the mech before the level takes hold

  // Stage 6's mid-boss (dish.js): the rival a third and last time, at the
  // shield station, under its great dish, with its fins and a great blade.
  DISH_HP: 1.2,             // of RIVAL_HP: the deck's and a fifth more
  DISH_SCORE: 12000,
  DISH_START: [-4.5, -4],   // where it stands as the mech comes in, from the middle: at the mount's foot, facing it
  DISH_FINS: 4.5,           // seconds into the fight before its fins first fly
  // The dish: its mount, a block standing a little off the middle of the
  // arena (`s`, `x`, half its width, and how tall), and its bowl on top,
  // tipped back to face the sky and the gate. The bowl is measured from the
  // lowest point of its face (`vertex`, over the middle of the mount, this
  // high); `tilt` is in radians; the rules have it as a grid of boxes `cell`
  // across, off the floor. src/art/dish.js draws it from the same numbers.
  DISH_MOUNT: { s: 12, x: -4, half: 12, h: 34 },
  DISH_BOWL: { radius: 35, depth: 9, tilt: 0.42, vertex: 41, thick: 1.6, cell: 10 },
  // The cut, with the great blade: it lunges in, draws the blade back with a
  // fan marked in front of it, and cuts flat through the fan at its own height.
  CUT_RANGE: 46,            // it cuts at a mech no further off than this, flat...
  CUT_CLOSE: 18,            // ...and lunges in first if it is further than this
  CUT_LOCK: 0.45,           // the fan stops following the mech this long before the cut
  CUT_SWEEP: 0.2,           // seconds the blade takes through the fan
  CUT_REACH: 30,            // how deep the fan is
  CUT_HALF: Math.PI / 3,    // half its width: the fan is a third of a circle
  CUT_HIGH: 6,              // it hurts what is this near its height, above or below
  CUT_DAMAGE: 2,
  CUT_OPEN: 1.6,            // seconds it is open after: slow to recover, as from a rush
  CUT_AGAIN: 0.75,          // the second phase's second cut, on the way back: its warning, CUT_LOCK of it locked
  // The dish is hurt by the fight: every lance shot and every rush the mount
  // or the bowl stops brings a panel down off the bowl, onto a marked circle.
  PANEL_FUSE: 1.6,
  PANEL_RADIUS: 7,
  PANEL_DAMAGE: 1,
  PANEL_GAP: 0.3,           // what shakes it within this long of the last brings down nothing more
  // At half its hit points the feed arm over the bowl breaks and comes down
  // across the ground on a marked strip, and lies there as cover.
  DISH_ARM: { s: 6, x: -64, hs: 2.5, hx: 22, h: 5 },   // where it lies, from the middle: long and low
  ARM_FUSE: 1.8,
  ARM_DAMAGE: 2,
  // The end. Beaten, the rival is thrown back into the mount, the mount gives,
  // and the bowl comes down on a marked circle, then lies there.
  DISH_THROWN: 1.0,         // seconds it is carried to the mount
  DISH_GIVE: 0.9,           // ...the mount giving
  DISH_FALL: 2.4,           // ...the bowl's circle, before it lands
  DISH_FALL_AT: [46, -4, 34],       // where the bowl comes down, from the middle, and the circle's radius
  DISH_FALL_DAMAGE: 2,
  DISH_WRECK: [27, 27, 9],  // what the bowl lies there as: half long, half wide, and tall
  DISH_STUMP: 12,           // ...and how tall the mount is after
  DISH_UP: 1.8,             // seconds after it lands before the rival gets up out of the wreck...
  DISH_LOOK: 2.6,           // ...and looks up at the sky, before it goes
  // Beaten, the mech is flown (flownDish): back to watch the dish come down, and out after the rival.
  DISH_OUT_WATCH: [-24, 25],        // where it watches from, from the middle: on the gate's side, in line with what the wreck will leave
  DISH_OUT_CLEAR: 4,        // it keeps this far out from the mount and from where the bowl comes down, until it is down
  DISH_OUT_Y: 16,           // how high over the floor it goes: over the wreck, the stump and all the station's cover
  DISH_OUT_PACE: [0.8, 0.5, 1],     // of its top speed: back to its place, over what is lying (slow enough for it to be drawn up), and out over the rim
  DISH_OUT_SLOW: 24,        // it is slowing into a place from this far off, times its pace
  DISH_OUT_EASE: 3,         // what it asks for comes round to what it wants at this rate, a second...
  DISH_OUT_ACCEL: 100,      // ...and by no more than this, a second: half the top speed in a quarter of one
  DISH_OUT_TURN: 2.4,       // ...and it turns no faster than this, radians a second

  // Stage 6's last boss (crab.js): a machine like a crab, the mind that steers
  // the asteroid, in the room that drives it. Its shell is measured as the
  // walker's hull is: half sizes from its middle, [forward, right, up], and the
  // edges taken off. The block the rules have reaches the floor, where its legs
  // are: there is no room under it. tools/crab_model.mjs has the same shape.
  CRAB_HULL: [15, 22, 10],
  CRAB_CUTS: [
    [1, 1, 0, [15, 14, 0]],     // its corners, seen from above
    [0, 2, 3, [0, 22, 3]],      // the rim of its carapace, along each side
    [3, 0, 2, [15, 0, 5]],      // the brow over its face, and the same over its back
    [0, 1, -1, [0, 22, -4]],    // in towards its belly, where the legs are
    [1, 0, -1, [15, 0, -4]],    // and under its face and its back
  ],
  CRAB_LIFT: 3,             // it stands this much higher on the tips of its legs as the great laser gathers: still no room under it
  CRAB_BODY: 27,            // what of the room it takes up, round, against the wall and the cover
  CRAB_SIDE: 40,            // how fast it goes along its width: a little slower than the mech flies
  CRAB_FORE: 9,             // ...and forward and back
  CRAB_GRIP: 90,            // how quickly it gets up to either, units/s each second
  CRAB_TURN: Math.PI / 4,   // radians a second: a quarter of the way round in two seconds
  CRAB_RANGE: [60, 90],     // how far from the mech it likes to be, at the least and the most: its claws' reach is for a mech that comes in
  CRAB_ARC: 1.75,           // how far round from straight ahead its claws and its guns can be turned, radians
  CRAB_ROAM: 95,            // how far from the middle of the room its middle goes, at the most
  CRAB_INTRO: 2.8,          // seconds it hangs and lands, once the mech is through the gate
  // Its claws, one each side of its face, held up in front of it. Each is
  // measured from the shell's middle: where it is hung, and where its tip is at
  // rest. It is hit on the line between and the pincer at the end.
  CRAB_SHOULDER: [11, 17, 1],
  CRAB_TIP: [33, 6, 2],
  CRAB_CLAW_THICK: [3.6, 4.6],      // half across, at the shoulder and at the pincer
  CRAB_CLAW_HP: 200,
  CRAB_CLAW_SCORE: 3000,
  CRAB_ATTACKS: ['lasers', 'scissors', 'lasers', 'lasers', 'scissors'],    // in turn, while it has a claw
  CRAB_REST: [1.4, 2.4],    // seconds between one attack and the next, at the least and the most...
  CRAB_ONE_CLAW: 2 / 3,     // ...and this much of that with one claw gone
  CRAB_WINDUP: { lasers: 0.9, scissors: 1.3, snap: 0.9, volley: 0.8 },     // seconds of warning
  // The claw lasers: a line from each claw follows the mech, locks, and the
  // beam goes down where it locked. The second claw fires a little after the
  // first, at where the mech will be.
  CRAB_LASER_LOCK: 0.4,     // of the warning, the last this long locked
  CRAB_LASER_AGAIN: 0.33,   // the second claw this long after the first
  CRAB_LASER_TIME: 0.25,    // seconds each burns
  CRAB_LASER_RADIUS: 1.6,
  CRAB_LASER_DAMAGE: 1,
  // The scissors: both claws open wide and fire flat at the mech's height, far
  // out to each side, and the beams close on it from left and right; with one
  // claw, a single beam sweeps across. Out of their plane is clear of them.
  CRAB_SCISSOR_OPEN: 1.25,  // radians out from the line to the mech, each side, where they start
  CRAB_SCISSOR_TIME: 1.1,   // seconds they take to close
  CRAB_SCISSOR_RADIUS: 2.2,
  CRAB_SCISSOR_DAMAGE: 2,
  CRAB_SCISSOR_REACH: 220,  // they go on to the wall
  // The snap: for a mech near a claw. The claw draws back, the space in front
  // of it is marked, and it snaps shut there; then it is stuck shut a while.
  CRAB_SNAP_NEAR: 25,       // from the claw's tip
  CRAB_SNAP_REACH: 30,      // how far from its shoulder it snaps, at the most
  CRAB_SNAP_LOCK: 0.35,     // the mark follows the mech until this long before it snaps
  CRAB_SNAP_RADIUS: 6.5,
  CRAB_SNAP_DAMAGE: 2,
  CRAB_SNAP_STUCK: 1.0,
  // A claw destroyed is thrown clear, onto a marked circle, and lies there for
  // the rest of the fight as cover. It leaves a repair.
  CRAB_THROW: [50, 70],     // how far from the crab it lands, at the least and the most
  CRAB_THROW_TIME: 1.6,     // seconds from the circle appearing to its landing
  CRAB_THROW_HIGH: 34,      // how high it goes on the way
  CRAB_FALLEN: [10, 5, 12], // what it lies there as: half long, half wide, and tall
  CRAB_FALL_DAMAGE: 2,
  // The mites: its small enemies, out of hatches along its back, three at a
  // time and never more than six.
  CRAB_MITES: 3,
  CRAB_MITES_MOST: 6,
  CRAB_MITE_EVERY: 9,       // seconds from one flight of them to the next, with the claws
  CRAB_MITE_HP: 5,
  CRAB_MITE_RANGE: [30, 50],        // they keep this far from the mech...
  CRAB_MITE_SPEED: 55,      // ...and fly this fast at the most
  CRAB_MITE_ROUND: 0.35,    // radians a second round the mech
  CRAB_MITE_GAP: 1.0,       // one shot from all of them in any second, no more
  CRAB_MITE_SHOT: 75,
  CRAB_HATCHES: [[-9, -8, 9], [-9, 8, 9], [-12, 0, 8.5]],   // on its back, from the shell's middle
  // Its face: the lens that was behind the hangar door, and from the second
  // claw gone, the boss's hit points.
  CRAB_LENS: [16, 0, 1.5],          // the middle of the lens, from the shell's middle: just proud of its front
  CRAB_FACE_HP: 520,
  CRAB_FACE_SCORE: 9000,
  CRAB_FACE_RADIUS: 6,      // what shots and the blade meet
  CRAB_BACK: 22,            // how fast it backs onto the well when its second claw goes...
  CRAB_CABLES: 1.6,         // ...the seconds the cables take to come down and take hold of it...
  CRAB_OPEN: 0.9,           // ...and its face to open
  CRAB_FACE_ATTACKS: ['volley', 'mites', 'scuttle', 'beam'],    // in turn, beginning with the volley
  CRAB_FACE_REST: [0.9, 1.5],
  // The great laser. It gathers as the walker's pulse does, and nothing saves
  // the mech from it but cover: a mech it can see loses three hull.
  CRAB_GATHER: 3.8,
  CRAB_GATHER_TURN: 4,      // while it gathers its face follows the mech, radians a second
  CRAB_BEAM_TIME: 2,        // seconds it burns, following the mech
  CRAB_BEAM_RADIUS: 13,     // 26 across
  CRAB_BEAM_DAMAGE: 3,      // once to a beam; the shield does not take it, nor does a dash save it
  CRAB_LIT: 1.5,            // while the lens is lit the face takes this much of everything
  CRAB_SHELL_DAMAGE: 1,     // what the live shell does to a mech that lands on it...
  CRAB_SHELL_THROW: [40, 22],       // ...and how hard it is thrown off, out and up
  CRAB_TWICE: 1 / 3,        // with this much of the face left, the beam comes twice:
  CRAB_TWICE_SCUTTLE: 3,    // ...it scuttles for this long after the first...
  CRAB_TWICE_GATHER: 2,     // ...and gathers again in this long
  CRAB_SCUTTLE: [70, 110],  // a scuttle goes this far round, at the least and the most...
  CRAB_SCUTTLE_TIME: 3.5,   // ...or for this long, whichever is first
  CRAB_VOLLEY: 8,           // shots, from the small guns round the lens
  CRAB_VOLLEY_GAP: 0.14,
  CRAB_SHOT_SPEED: 90,
  CRAB_GUNS: [[15.2, -5.5, 4.5], [15.2, 5.5, 4.5], [15.2, -6.5, -1.5], [15.2, 6.5, -1.5]],
  CRAB_HAUL: 40,            // destroyed, the cables draw it back over the well this fast...
  CRAB_SINK: 14,            // ...and it drops through, at this many units/s each second
  CRAB_WAIT: 1.6,           // gone, a moment to watch the well; then the mech turns and leaves by itself...
  CRAB_LEAVE_Y: 6,          // ...as high as this, over the rods and through the middle of the way in...
  CRAB_OUT: 60,             // ...and the stage is clear once it is this far up the way in past the wall
  // The end of the game, once the stage is clear (main.js; drawn by
  // src/art/ending.js): the last picture by itself, for this many seconds, or
  // until a press after the second number; then the result comes up over it.
  END_CARD: 9,
  END_SKIP: 2.5,
  CRAB_CLAW_SPEED: 70,      // how fast the tip of a claw goes where it is wanted...
  CRAB_CLAW_SNAP: 320,      // ...and as it snaps

  // Score
  KILL_SCORE: 100,

  // Parts (the catalogue is in parts.js). Each list is indexed by the part's
  // mark, from 1; index 0 is unused.
  PART_COST: {
    frame: [0, 0, 120, 260, 480],
    primary: [0, 0, 180, 420],
    back: [0, 0, 150, 340, 620],
    armour: [0, 0, 200, 440],
    shoulders: [0, 0, 280],
    blade: [0, 0, 220, 460],
  },
  FRAME_HULL: [0, 0, 1, 2, 3],          // hull added to HULL
  BACK_RECHARGE: [0, 1, 1.5, 1.5, 1.8], // multiplies BOOST_RECHARGE
  BACK_DRAIN: [0, 1, 1, 0.72, 0.62],    // multiplies BOOST_DRAIN
  BACK_DASH_COOLDOWN: [0, 1, 1, 0.8, 0.7], // multiplies DASH_COOLDOWN
  SHIELD_CHARGES: [0, 0, 1, 2],         // hits the energy shield takes for the hull
  SHIELD_RECHARGE: [0, 0, 14, 10],      // seconds without being hit before a charge comes back
  LASER_LOCKS: [0, 4, 8],               // the most locks held at once
  BLADE_REACH: [0, 7, 9, 11],           // how far from the mech's middle the blade cuts
  BLADE_DAMAGE: [0, 6, 9, 13],          // what one swing does to each thing it cuts

  // Salvage: what a run pays, to spend in the hangar
  SALVAGE: { flyer: 3, turret: 3, mine: 2, stone: 1, gunship: 14, lancer: 5, shield: 2, boss: 80, rival: 120, dish: 150, leg: 30, core: 90, relay: 40, plate: 20, engine: 160, tower: 15, car: 50, claw: 45, face: 200, door: 60 },
  SALVAGE_RANK: { S: 120, A: 70, B: 30, C: 0 },   // added for clearing the stage
  SALVAGE_KEPT: 0.5,        // of what was gathered, if the mech is lost
  RANK_SCORE: { S: 15000, A: 11000, B: 7500 },

  // Threat: a rating from the stage and the parts fitted. With it some grunts
  // arrive as armoured or elite variants, and everything fires more often.
  THREAT_PER_STAGE: 4,
  THREAT_ARMOURED: 0.08,    // share of grunts that are armoured, per point of threat
  THREAT_ARMOURED_MAX: 0.5,
  THREAT_ELITE_FROM: 3,     // no elites below this
  THREAT_ELITE: 0.05,       // share that are elite, per point above that
  THREAT_ELITE_MAX: 0.3,
  ARMOURED: { hp: 1.75, score: 1.5, salvage: 1.5 },
  ELITE: { hp: 1.5, score: 2.5, salvage: 2.5, fire: 0.6, lead: 1 },   // fire: its time between shots; lead: how fully it leads the mech
  THREAT_FIRE: 0.035,       // every enemy fires this much more often, per point
  THREAT_BOSS_HP: 0.05,     // the boss's hit points grow by this, per point
  THREAT_BOSS_VOLLEY: 3,    // ...and its volley gains a shot for every this many points
};

// Everything heard goes through one master: the one-shot sounds in audio.js
// and the music. After it, a limiter that does nothing until the two
// together would clip, and then holds them just under.
export const SOUND = {
  MASTER: 0.5,              // the master's gain; mute sets it to 0
  LIMIT: -1,                // dB under full scale where the limiter takes hold
  LIMIT_RELEASE: 0.15,      // seconds it takes to let go
  // The one-shot sounds (sfx.js): their level into the master, how much comes
  // back from the near room and the far one, how far the music stands back
  // for the biggest of them (0: not at all), how many of one kind are played
  // in one step, and how many sounds may be on the bus at once (half that on
  // a phone): the game plays a dozen or so, a fast machine carries three
  // hundred, and past what a machine can carry everything breaks up.
  SFX: 1,
  ROOM: 0.5,
  HALL: 0.4,
  DUCK: 0.45,
  AT_ONCE: 3,
  VOICES: 96,
};

// The music. The notes, keys and tempos are score.js's, a suite for each
// stage; music.js plays them on Tone.js. Levels in MIX are gains after each
// instrument, under a limiter, on the same master as the one-shot sounds in
// audio.js, where a rifle shot is 0.05.
export const MUSIC = {
  LEVEL: 0.6,               // the whole of the music, drone included; 0 turns it off
  // Warmth over the whole mix, before the glue: a share of it through a soft
  // clip, the rest dry. [how hard it clips, its share]; a share of 0 for none.
  // Measured: harmonics 35 dB under a boss's music, 40 under a calm path, and
  // the whole 0.1 to 0.2 dB quieter (the mix peaks about 0.13 to 0.26 there).
  WARMTH: [10, 0.15],
  AHEAD: 0.2,               // seconds of notes scheduled ahead of the clock, no more
  LEAD_IN: 2,               // bars of build-up when the mech flies into a boss's arena (a mid-boss's: one)
  REST: 5,                  // seconds of drone alone once the boss is down (the card comes first)
  FADE: 0.12,               // how fast it dies away on a pause or a result card

  // How quickly drive follows the level's speed, as time constants in seconds
  DRIVE_RISE: 0.25,
  DRIVE_FALL: 1.1,
  ARENA_DRIVE_TIME: 1.8,    // slower in a fight, where the mech's speed jumps about
  ARENA_PHASE_2: 0.4,       // added to drive in a boss's second phase

  // Layers that come in with drive (the throttle): [drive where it starts to
  // come in, drive where it is all there]. A track names them in its patterns.
  PATH_LAYERS: {
    four: [0.1, 0.3],       // a kick on every beat, not every other one
    snare: [0.1, 0.3],
    hat: [0.0, 0.3],        // between the beats
    lead: [0.2, 0.45],      // the tune
    roll: [0.25, 0.6],      // the bass on every sixteenth
    run: [0.45, 0.8],       // hats on every sixteenth
    break: [0.75, 1.0],     // extra snare and kick hits between the main ones
    surge: [1.05, 1.3],     // boost only: a ride cymbal
  },
  FIGHT_LAYERS: {
    run: [0.1, 0.6],        // hats on every sixteenth
    break: [0.5, 0.8],
    surge: [0.65, 1.0],     // a kick on every beat and the ride: mostly the second phase
  },

  // Intensity: how hard the fighting is, 0..1 (score.js's intensity(), from
  // the mech's locks, over a floor in a fight). Layers that come in with it:
  LEVEL_LAYERS: {
    arp: [0.25, 0.5],       // the arpeggio lead, in eighths
    open: [0.4, 0.7],       // an open hat off the beat
    arp16: [0.6, 0.8],      // ...the lead in sixteenths
    arpUp: [0.85, 1.0],     // ...and doubled an octave up
  },
  FLOORS: { path: 0, mid: 0.35, boss: 0.4, phase2: 0.6, chase: 0.9 },
  INTENSITY_RISE: 0.25,     // time constants, in seconds
  INTENSITY_FALL: 2.5,      // ...after a bar's hold once it starts to fall
  // What it does to the sound: [at none, at full], followed exponentially.
  TONE: {
    padLo: [300, 1200], padHi: [1100, 6000],   // where the pad's filter swings between
    bassCut: [500, 3000], bassIndex: [5, 14],  // the bass's filter, and its FM index
    bassDrive: [0, 0.25],   // added to the suite's distortion
    arpCut: [1500, 7000],
  },
  PUMP: [0.35, 0.7],        // how far the pad and bass drop on each beat, with no drive and with full

  MIX: {
    kick: 0.09, click: 0.015, snare: 0.18, body: 0.035, hat: 0.025, ohat: 0.02, ride: 0.02, crash: 0.035, boom: 0.15,
    bass: 0.06, sub: 0.028, pad: 0.015, arp: 0.021, motif: 0.028, stab: 0.05,
    verb: { pad: 0.35, snare: 0.12, arp: 0.3, motif: 0.35, stab: 0.3 },   // to the reverb
    echo: { arp: 0.4, motif: 0.25, stab: 0.3 },                          // to the delay
    drone: 0.04, droneArena: 0.067, droneIdle: 0.033,
  },

  // Sounds the player must not miss push the music down: [to this, for this many seconds]
  DUCK: {
    windup: [0.5, 0.8], beamlock: [0.4, 0.35], beam: [0.5, 0.5], phase: [0.35, 0.8],
    minearm: [0.45, 0.4], mineburst: [0.65, 0.25], hurt: [0.4, 0.4], kill: [0.75, 0.2],
    door: [0.5, 0.5], arena: [0.6, 2.1], pickup: [0.65, 0.35],
    pulse: [0.2, 1.6], powerout: [0.25, 1.4], totter: [0.45, 1.6], walkerdown: [0.3, 1.2],
    coreopen: [0.4, 0.9], slam: [0.55, 0.45], slamlock: [0.6, 0.3], flail: [0.6, 0.4],
    lancelock: [0.65, 0.25], barge: [0.5, 0.3], falldown: [0.5, 0.5],
  },
};
