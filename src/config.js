// config.js — every tunable number of the game, in one place.
// Units: distance in metres-ish "units", time in seconds.

export const CFG = {
  STEP: 1 / 120,            // fixed simulation step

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
  LANCE_DAMAGE: 1.5,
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

  // The stage 1 boss
  BOSS_HP: 520,
  BOSS_RADIUS: 7,
  BOSS_SCORE: 5000,
  BOSS_WINDUP: { volley: 0.6, cross: 0.9, beam: 1.2 },   // seconds of warning before each attack
  BOSS_SHOT_SPEED: 95,
  BOSS_RING_SPEED: 60,
  BOSS_RING_COUNT: 36,      // shots in each ring of the cross burst
  BEAM_LOCK: 0.45,          // the beam stops tracking this long before it fires
  BEAM_TIME: 0.5,
  BEAM_RADIUS: 2.2,
  BEAM_DAMAGE: 2,

  // Score
  KILL_SCORE: 100,

  // Parts (the catalogue is in parts.js). Each list is indexed by the part's
  // mark, from 1; index 0 is unused.
  PART_COST: {
    frame: [0, 0, 120, 260, 480],
    primary: [0, 0, 180, 420],
    back: [0, 0, 150, 340],
    armour: [0, 0, 200, 440],
  },
  FRAME_HULL: [0, 0, 1, 2, 3],          // hull added to HULL
  BACK_RECHARGE: [0, 1, 1.5, 1.5],      // multiplies BOOST_RECHARGE
  BACK_DRAIN: [0, 1, 1, 0.72],          // multiplies BOOST_DRAIN
  BACK_DASH_COOLDOWN: [0, 1, 1, 0.8],   // multiplies DASH_COOLDOWN
  SHIELD_CHARGES: [0, 0, 1, 2],         // hits the energy shield takes for the hull
  SHIELD_RECHARGE: [0, 0, 14, 10],      // seconds without being hit before a charge comes back

  // Salvage: what a run pays, to spend in the hangar
  SALVAGE: { flyer: 3, turret: 3, mine: 2, gunship: 14, boss: 80 },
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
