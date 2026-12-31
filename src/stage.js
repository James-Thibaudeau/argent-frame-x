// stage.js — the stages, as data. Each stage is one definition in STAGES: its
// name, the path's control points, the tube's cross-section by distance, its
// boss arena (or `arenas`, a list in order along the path: stage 6 fights at
// its dish on the way and in its core at the end), and a layout of obstacles
// and of what spawns where. The places a run lost late can be taken up again
// are `places`, from each arena's `pick`.
// makeStage(n) builds stage n into the object the rest of the game is handed.
// That object carries the stage's own tube functions (tubeHW, tubeHH,
// sectionIndex, sectionValue): nothing outside this file may assume which
// stage it has. Plain data and math, no three.js.
//
// To add a stage: write a definition like STAGE_1 and put it at the end of
// STAGES. Its place in the list is its number. One put together that is not
// to be in the menu yet goes in COMING, after them, and is built as practice. Its layout is handed the same
// tools as stage 1's (box, gate, flyerWave, gunship, mines, turret, barrage, and
// low, over, tall, lancer, roadblock and fall for what is in the way of a run) and its own seeded rand,
// so add a tool there when a stage needs a new kind of thing. Then run
// node tools/check.mjs, which builds every stage in the list.
//
// A section with foot: true is gone through on foot, with the power out (run.js).

import { CFG } from './config.js';
import { fitTrack } from './track.js';

// How far the floor, walls and roof sit outside the flyable tube.
export const FLOOR_MARGIN = 1.5;
export const WALL_MARGIN = 2;

const BLEND = 160;            // distance over which one section's size eases into the next

// What the enemy's small machines can be drawn as, kind by kind: each name is a
// look, with a model of its own (tools/foes_model.mjs, src/art/foes.js). A
// stage says which of them it has (`foes`), and what it lays takes them in
// turn: flyers wave by wave, the rest one by one. An interceptor is the first
// of its `interceptor`, or of its flyers. It is drawing only: every look of a
// kind flies and fights alike.
export const FOE_LOOKS = {
  flyer: ['dart', 'hoop', 'hornet', 'kite', 'spike', 'vulture', 'cinder'],
  gunship: ['hammer', 'barge', 'talon'],
  turret: ['twin', 'lance', 'flak'],
  mine: ['urchin', 'buoy', 'cage'],
};
const STATION_FOES = { flyer: ['dart', 'hoop', 'dart'], gunship: ['hammer'], turret: ['twin'], mine: ['urchin'] };
const COAST_FOES = { flyer: ['hornet', 'dart', 'hornet'], gunship: ['barge'], turret: ['lance'], mine: ['buoy'] };
const CITY_FOES = { flyer: ['kite', 'hoop', 'kite'], gunship: ['talon'], turret: ['flak', 'twin'], mine: ['cage'] };
const SPACE_FOES = { flyer: ['spike', 'dart', 'kite'], interceptor: ['spike'], gunship: ['hammer', 'talon'], turret: ['twin', 'flak'], mine: ['urchin', 'cage'] };
const DESERT_FOES = { flyer: ['vulture', 'hornet', 'vulture'], gunship: ['barge'], turret: ['lance'], mine: ['buoy'] };
const STARFALL_FOES = { flyer: ['cinder', 'spike', 'cinder', 'kite'], interceptor: ['spike'], gunship: ['talon', 'hammer'], turret: ['flak', 'lance'], mine: ['cage', 'urchin'] };

// --- Stage 1: Station Meridian -------------------------------------------------
const STAGE_1 = {
  name: 'Station Meridian',
  music: 'meridian',          // its suite of tracks (score.js)
  brief: 'Reach the reactor. Destroy its warden.',
  look: 'station',            // what the scenery builds it as (src/art)
  foes: STATION_FOES,         // what the enemy flies and stands here (FOE_LOOKS)
  seed: 7,                    // for the layout's random numbers
  length: 7600,               // where the scrolling stage's content ends

  // Each section sets the tube's half-width and half-height from `from` onwards.
  // kind: 'open' (floor only), 'canyon' (floor and walls), 'tunnel' (roofed).
  sections: [
    { from: 0,    kind: 'open',   hw: 24, hh: 13,  name: 'Hull plain' },
    { from: 1300, kind: 'canyon', hw: 15, hh: 11,  name: 'Service trench' },
    { from: 2700, kind: 'canyon', hw: 13, hh: 10,  name: 'Blast door run' },
    { from: 3800, kind: 'tunnel', hw: 10, hh: 7.5, name: 'Conduit' },
    { from: 5600, kind: 'open',   hw: 24, hh: 13,  name: 'Inner ring' },
    { from: 7600, kind: 'open',   hw: 24, hh: 13,  name: 'Reactor approach' },
  ],

  // The boss arena, a drum: a round wall, a floor and a roof. Its gate is
  // `lead` past the end of the stage. boss: which one is fought here, a name
  // from BOSSES in arena.js. cover: see makeArena. Here it is six pillars to
  // the roof, in a ring 80 from the middle.
  arena: { lead: 200, radius: 150, floorY: -30, topY: 60, boss: 'warden', cover: ring(6, 80, 5, 30) },

  // The path: mostly heading down -Z, swinging side to side and up and down.
  path() {
    const points = [];
    for (let i = 0; i <= 30; i++) {
      points.push([
        160 * Math.sin(i * 0.55) + 60 * Math.sin(i * 1.3 + 1),
        50 * Math.sin(i * 0.4 + 2),
        -i * 300,
      ]);
    }
    return points;
  },

  layout({ box, gate, flyerWave, gunship, mines, turret, say, rand }) {
    // --- Open sky: flyers, and the first turrets -------------------------------
    flyerWave(140, 2);
    flyerWave(430, 3, 2);
    flyerWave(760, 3, -2);
    turret(900, 'floor', 0);
    flyerWave(1020, 2, 3);
    gunship(1040, 0, 1, 'power');
    turret(1180, 'floor', -0.5);
    turret(1260, 'floor', 0.5);

    // --- Canyon: pillars and beams to weave through, turrets between -----------
    say(1350, 'trench');
    {
      const hh = 11, lo = -(hh + FLOOR_MARGIN), hi = hh + 3;
      const hw = 15 + WALL_MARGIN;
      const pattern = [
        ['pillar', -6], ['pillar', 5], ['low'], ['pillar', 0], ['high'],
        ['pillar', -9], ['pillar', 8], ['pillar', -2], ['low'], ['pillar', 4],
      ];
      pattern.forEach(([kind, cx], i) => {
        const s = 1480 + i * 118;
        if (kind === 'pillar') box(s, 5, cx - 2.5, cx + 2.5, lo, hi);
        else if (kind === 'low') box(s, 5, -hw, hw, lo, -1);
        else box(s, 5, -hw, hw, 1, hi);
      });
      turret(1540, 'floor', 0.5);
      turret(1780, 'left', 0.3);
      turret(2010, 'floor', -0.6);
      turret(2250, 'right', -0.2);
      turret(2480, 'floor', 0.1, 'repair');
      turret(2620, 'left', 0);
      // Mines between the pillars, where the way through already narrows.
      mines(1657, [[6, 3], [-7, -2]]);
      mines(1893, [[-8, 4], [0, -5], [8, 2]]);
      mines(2129, [[-3, 5], [9, -3]]);
      mines(2365, [[-9, 0], [1, 5], [7, -5]]);
    }

    // --- Blast door run: the door starts closing as you enter; race it ---------
    say(2750, 'blast-doors');
    flyerWave(2790, 3, 1);
    turret(3000, 'floor', -0.6);
    flyerWave(3150, 2, -2);
    turret(3300, 'floor', 0.6);
    turret(3480, 'right', 0.2);
    gate(3650, 0, 0, 12, 40, { trigger: 2750, time: 13.5 });

    // --- Tunnel: gates with a gap to thread, turrets on every surface ----------
    {
      const gaps = [[-4, 2], [4, -2], [0, 3], [-5, -3], [5, 3], [0, -3.5], [-3, 0], [4, 2]];
      const where = ['floor', 'roof', 'left', 'right'];
      gaps.forEach(([gx, gy], i) => {
        const s = 3990 + i * 195;
        gate(s, gx, gy, 3.7, 2.9);
        turret(s + 100, where[i % 4], (i % 3 - 1) * 0.5);
        // A mine in the middle of every other stretch, off the line between gaps.
        if (i % 2 === 1 && i < gaps.length - 1) mines(s + 60, [[-gx * 0.8, -gy]]);
      });
    }

    // --- Open sky again: bigger waves, floating blocks, floor turrets ----------
    say(5650, 'no-codes');
    flyerWave(5720, 3, 0);
    gunship(5800, -6, 2, 'power');
    flyerWave(6000, 4, 3);
    turret(6200, 'floor', 0.3);
    mines(6290, [[-12, 4], [-4, -6], [5, 6], [13, -3]], 14);
    flyerWave(6380, 4, -3);
    turret(6600, 'floor', -0.4);
    flyerWave(6780, 5, 1);
    gunship(6860, 5, -1, 'repair');
    mines(6950, [[10, 5], [0, -7], [-11, 2]], 16);
    turret(7000, 'floor', 0);
    flyerWave(7150, 3, 0);
    for (let i = 0; i < 9; i++) {
      const s = 5850 + i * 185, cx = (rand() * 2 - 1) * 15, cy = (rand() * 2 - 1) * 7;
      box(s, 6, cx - 3, cx + 3, cy - 3, cy + 3);
    }
  },
};

// --- Stage 2: Ilmara Coast -------------------------------------------------------
// From the treetops, down among the trunks, out onto a beach, across open sea
// and up the wake of the enemy's carrier, to a duel on its flight deck. The
// day runs out as the stage does: the scenery sets the light by distance.
const STAGE_2 = {
  name: 'Ilmara Coast',
  music: 'ilmara',
  brief: 'Cross the coast to their carrier. Face its ace on the deck.',
  look: 'coast',
  foes: COAST_FOES,
  seed: 11,
  length: 9400,

  // look: what the scenery makes of each section.
  sections: [
    { from: 0,    kind: 'open',   hw: 24, hh: 13, name: 'Canopy',        look: 'canopy' },
    { from: 1100, kind: 'canyon', hw: 15, hh: 11, name: 'Trunk run',     look: 'trunks' },
    { from: 2900, kind: 'tunnel', hw: 11, hh: 8,  name: 'Deep wood',     look: 'deepwood' },
    { from: 4300, kind: 'open',   hw: 28, hh: 10, name: 'Beach',         look: 'beach' },
    { from: 6000, kind: 'open',   hw: 30, hh: 15, name: 'Open water',    look: 'sea' },
    { from: 8600, kind: 'open',   hw: 22, hh: 12, name: 'The wake',      look: 'sea' },
    { from: 9400, kind: 'open',   hw: 22, hh: 6.5, name: 'Carrier stern', look: 'sea' },
  ],

  // The carrier's flight deck (DECK, below). Its plating is 8 under the gate
  // and the sea 16 under that. Over the stern the tube's floor climbs those 16
  // and the tube closes down to meet it, so the mech comes in over the plating.
  get arena() { return DECK; },

  // How high the tube's floor is over the sea, by distance: the treetops, the
  // forest floor, the sand, the water, and the climb onto the carrier's stern.
  // The scenery's sea is flat, so the path is laid to keep its floor on this.
  sea: 0,
  floor(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    return 58 - 52 * ease(700, 1350) - 5.4 * ease(4150, 4500) - 0.6 * ease(5850, 6100) + 16 * ease(9280, 9500);
  },
  // Which way the path heads, in radians to the right of where it ends up. It
  // weaves through the forest, swings left to run along the shore with the
  // sea on its right, then turns right, out to sea and into the setting sun.
  heading(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    const weave = 0.24 * Math.sin(s / 170) * (1 - ease(3900, 4300)) + 0.1 * Math.sin(s / 330) * ease(6500, 6900) * (1 - ease(8300, 8900));
    return weave - 0.9 * ease(4000, 4650) + 0.9 * ease(5600, 6500);
  },
  path() {
    const hh = makeTube(this.sections).tubeHH, STEP = 60;
    const y = (s) => this.sea + this.floor(s) + hh(s) + FLOOR_MARGIN;
    const points = [];
    let x = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([x, y(s), z]);
      const dy = y(s + STEP) - y(s), flat = Math.sqrt(STEP * STEP - dy * dy), a = this.heading(s + STEP / 2);
      x += Math.sin(a) * flat; z -= Math.cos(a) * flat;
    }
    return points;
  },

  layout({ box, gate, flyerWave, gunship, mines, turret, barrage, say }) {
    // --- Canopy: flyers up out of the leaves, giant trees standing in the way ---
    {
      const lo = -(13 + FLOOR_MARGIN), hi = 13 + 3;
      flyerWave(150, 3);
      flyerWave(400, 3, 3);
      for (const [s, cx] of [[470, -10], [590, 8], [730, -3], [820, 13], [930, -13], [1010, 4]]) box(s, 6, cx - 3, cx + 3, lo, hi, 'tree');
      flyerWave(640, 4, -2);
      turret(700, 'floor', 0.6);
      turret(880, 'floor', -0.5);
      flyerWave(900, 3, 3);
      gunship(940, 0, 1, 'power');
    }

    // --- Trunk run: trunks to weave between, fallen ones to go over or under ----
    {
      const hh = 11, lo = -(hh + FLOOR_MARGIN), hi = hh + 3, hw = 15 + WALL_MARGIN;
      const pattern = [['trunk', 6], ['trunk', -5], ['over'], ['trunk', 1], ['trunk', -9], ['under'], ['trunk', 8], ['trunk', -3], ['over'], ['trunk', 5]];
      pattern.forEach(([kind, cx], i) => {
        const s = 1300 + i * 105;
        if (kind === 'trunk') box(s, 6, cx - 3, cx + 3, lo, hi, 'trunk');
        else if (kind === 'over') box(s, 6, -hw, hw, lo, -1.5, 'log');
        else box(s, 6, -hw, hw, 1.5, hi, 'log');
      });
      turret(1350, 'left', 0.3);
      turret(1560, 'floor', 0.5);
      turret(1770, 'right', -0.2);
      turret(1980, 'floor', -0.6, 'repair');
      turret(2190, 'left', 0);
      // Mines hung on vines, between the trunks.
      mines(1457, [[-7, 3], [6, -3]]);
      mines(1667, [[-8, -4], [0, 5], [8, 2]]);
      mines(1877, [[9, 4], [-2, -5]]);
      mines(2087, [[-9, 0], [2, 5], [8, -5]]);

      // The enemy fells a tree across the way: race under it. It is a closing
      // gate whose roof comes down, not one whose sides come in.
      flyerWave(2300, 3, 1);
      turret(2450, 'floor', -0.5);
      turret(2600, 'right', 0.2);
      turret(2700, 'floor', 0.5);
      gate(2790, 0, 0, hw + 1, hh + FLOOR_MARGIN, { trigger: 2250, time: 9, drop: true }, 'tree');
    }

    // --- Deep wood: root arches with a gap to thread, turrets on every surface --
    {
      const gaps = [[-4, 2], [4, -2.5], [0, 3], [-5, -3], [5, 2], [0, -3.5]];
      const where = ['floor', 'left', 'roof', 'right'];
      gaps.forEach(([gx, gy], i) => {
        const s = 3090 + i * 190;
        gate(s, gx, gy, 4, 3.1, null, 'roots');
        turret(s + 100, where[i % 4], (i % 3 - 1) * 0.5);
        if (i % 2 === 0) mines(s + 55, [[gx ? -gx * 0.8 : 5, -gy]]);
      });
    }

    // --- Beach: the beachhead. Turrets in the sand, landed dropships to fly
    // round or over, gunships lifting off, and a repair before the crossing.
    say(4350, 'beachhead');
    {
      const lo = -(10 + FLOOR_MARGIN);
      const ship = (s, cx) => box(s, 16, cx - 6, cx + 6, lo, lo + 7.5, 'dropship');
      flyerWave(4420, 4, 1);
      turret(4600, 'floor', -0.5);
      turret(4680, 'floor', 0.1);
      ship(4760, -12);
      flyerWave(4850, 3, 3);
      gunship(4960, 4, 2, 'power');
      ship(5080, -1);
      turret(5150, 'floor', -0.75);
      ship(5290, -18);
      flyerWave(5380, 4, -1);
      turret(5500, 'floor', 0.15);
      turret(5560, 'floor', -0.4);
      gunship(5640, -6, 1, 'repair');
      ship(5720, -7);
      flyerWave(5830, 3, 2);
    }

    // --- Open water: big waves off the carrier, picket boats, floating mines,
    // and the barrage. The first lines leave a gap at one side; then they span
    // the tube; the last come as a pair that brackets the mech. With threat
    // the guns fire again after the two that have the most room before the
    // next line: with less, one way of dodging the second could be a trap (the
    // check works the throttle every way through them).
    say(6100, 'horizon');
    say(7300, 'deck-to-helm');
    flyerWave(6120, 5, 0);
    gunship(6260, 0, 2, 'power');
    turret(6420, 'floor', -0.4);
    mines(6480, [[-14, -11], [-3, -13], [8, -10], [18, -13]], 12);
    flyerWave(6560, 5, 3);
    barrage(6700, { gap: 1, narrows: true });
    turret(6900, 'floor', 0.5);
    barrage(7000, { gap: -1, narrows: true, again: 2 });
    flyerWave(7100, 6, -2);
    mines(7240, [[16, -12], [4, -10], [-9, -13]], 10);
    barrage(7350, { again: 1 });
    turret(7520, 'floor', -0.2);
    turret(7580, 'floor', 0.6);
    flyerWave(7640, 5, 2);
    barrage(7700);
    gunship(7850, 6, 0, 'repair');
    barrage(7960, { gap: 1, narrows: true });
    flyerWave(8080, 6, 0);
    barrage(8180, { pair: true });
    turret(8290, 'floor', 0.3);
    barrage(8400, { pair: true });

    // --- The wake: the last escorts, under the carrier's running lights ---------
    say(8650, 'two-names');
    flyerWave(8700, 4, 1);
    turret(8840, 'floor', -0.5);
    turret(8900, 'floor', 0.5);
    flyerWave(8980, 5, -1);
    gunship(9060, 0, 2, 'repair');
    turret(9180, 'floor', 0);
    flyerWave(9200, 3, 2);
  },
};

// --- Stage 3: Veyra by night ---------------------------------------------------------
// The capital at night, in the rain. Over its roofs, down into an avenue between
// its towers, under the centre by a road tunnel, and out into the shockwave
// that puts out the city's lights and the mech's power together: the mech runs
// the street until they are back (blackout, below). Then it flies the last of
// the avenue and the boulevard to the plaza, where the walker stands.
// The city's streets are its ground, and the path is laid over them: its floor
// is the roofs at first, and comes down between the towers to the street.
const STAGE_3 = {
  number: 3,
  name: 'Veyra by night',
  music: 'veyra',
  brief: 'Take back the capital. Bring down the walker in its plaza.',
  look: 'city',
  foes: CITY_FOES,
  seed: 31,
  length: 8800,

  // look: what the scenery makes of each section.
  sections: [
    { from: 0,    kind: 'open',   hw: 26, hh: 13, name: 'Rooftops',    look: 'roofs' },
    { from: 1300, kind: 'canyon', hw: 16, hh: 12, name: 'Avenue',      look: 'avenue' },
    { from: 3000, kind: 'tunnel', hw: 11, hh: 8,  name: 'Underpass',   look: 'underpass' },
    { from: 3900, kind: 'canyon', hw: 13, hh: 9,  name: 'High street', look: 'street' },
    { from: 4200, kind: 'canyon', hw: 13, hh: 9,  name: 'Blackout',    look: 'street', foot: true },
    { from: 5600, kind: 'canyon', hw: 16, hh: 12, name: 'Power back',  look: 'street' },
    { from: 7400, kind: 'open',   hw: 26, hh: 13, name: 'Boulevard',   look: 'boulevard' },
  ],
  get arena() { return PLAZA; },

  // How far the tube's floor is above the street: over the roofs, and then down
  // into the avenue. From there on the floor is the street.
  above(s) { return 46 * (1 - smooth((s - 1380) / 520)); },
  // Which way the path heads, as stage 2's does. It weaves over the roofs,
  // bends once in the avenue, turns under the centre, bends in the run as the
  // practice street does, and runs dead straight down the boulevard.
  heading(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    const weave = 0.16 * Math.sin(s / 240) * (1 - ease(1100, 1500));
    return weave + 0.35 * ease(2150, 2650) - 0.55 * ease(3250, 3750) + 0.3 * ease(4790, 5140) - 0.45 * ease(6100, 6800);
  },
  path() {
    const hh = makeTube(this.sections).tubeHH, STEP = 60, y = (s) => this.above(s) + hh(s) + FLOOR_MARGIN;
    const points = [];
    let x = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([x, y(s), z]);
      const dy = y(s + STEP) - y(s), flat = Math.sqrt(STEP * STEP - dy * dy), a = this.heading(s + STEP / 2);
      x += Math.sin(a) * flat; z -= Math.cos(a) * flat;
    }
    return points;
  },

  layout(tools) {
    const { box, gate, flyerWave, gunship, mines, turret, say } = tools;
    // A box across the tube from wall to wall, to go over or under: a skybridge.
    const across = (s, hw, y0, y1) => box(s, 7, -hw, hw, y0, y1, 'skybridge');

    // --- Rooftops: flyers up out of the streets, towers standing in the way,
    // turrets on the roofs, and the first gunship.
    {
      const lo = -(13 + FLOOR_MARGIN), hi = 13 + 3;
      const tower = (s, cx, half = 5, len = 10) => box(s, len, cx - half, cx + half, lo, hi, 'tower');
      flyerWave(140, 3);
      flyerWave(380, 3, 2);
      for (const [s, cx, half, len] of [[460, -11], [570, 10, 6, 12], [690, -1, 4, 9], [800, 15], [905, -15, 5, 11], [1010, 4], [1150, -8, 6]]) tower(s, cx, half, len);
      flyerWave(620, 4, -2);
      turret(720, 'floor', 0.6);
      turret(860, 'floor', -0.5);
      flyerWave(920, 3, 3);
      gunship(980, 0, 1, 'power');
      turret(1100, 'floor', 0.3);
      flyerWave(1230, 3, 0);
    }

    // --- Avenue: down between the towers. Skybridges to go over or under, the
    say(1400, 'glass');
    // raised line down the middle to pick a side of, turrets on the fronts,
    // mines strung across, and a repair near the end.
    {
      const hh = 12, lo = -(hh + FLOOR_MARGIN), hw = 16 + WALL_MARGIN;
      flyerWave(1420, 4, 1);
      turret(1600, 'left', 0.4);
      turret(1720, 'right', 0.2);
      flyerWave(1800, 3, -1);
      across(1960, hw, 2, 6.5);
      turret(2010, 'left', -0.3);
      across(2070, hw, -4, 0.5);
      // The line: its deck on piers, and a train stood on it.
      const RAIL = [2150, 2900], DECK = [-5.5, -4];
      box(RAIL[0], RAIL[1] - RAIL[0], -3.2, 3.2, DECK[0], DECK[1], 'rail');
      for (let s = RAIL[0] + 18; s < RAIL[1] - 6; s += 64) box(s, 3, -1.4, 1.4, lo, DECK[0], 'pier');
      box(2420, 44, -2.6, 2.6, DECK[1], DECK[1] + 4.2, 'train');
      flyerWave(2200, 4, 2);
      turret(2250, 'right', 0.3);
      mines(2300, [[10, -2], [12.5, 3.5]]);
      across(2340, hw, 3, 7.5);
      turret(2480, 'left', 0.5);
      mines(2530, [[-10, 1], [-7, -7]]);
      across(2580, hw, -1.5, 3);
      flyerWave(2620, 4, -2);
      turret(2680, 'right', -0.4);
      mines(2720, [[8, -8], [11, 0], [-10, 5]]);
      across(2780, hw, 3.5, 8);
      gunship(2840, -7, 2, 'repair');
    }

    // --- Underpass: barriers with a gap to thread, the columns that hold up
    // the centre between them, and turrets on every surface. Lantern's call is
    // laid so that at the fastest it has been read before the blackout.
    say(3540, 'charge');
    {
      const gaps = [[-4, 1.5], [3.5, -2], [0, 2.5], [-4.5, -2.5], [4, 2]];
      const where = ['floor', 'roof', 'left', 'right'];
      gaps.forEach(([gx, gy], i) => {
        const s = 3170 + i * 150;
        gate(s, gx, gy, 3.7, 2.9, null, 'barrier');
        turret(s + 80, where[i % 4], (i % 3 - 1) * 0.5);
      });
      for (const [s, cx] of [[3245, 5], [3395, -5.5], [3545, 4.5], [3695, -3]]) box(s, 3, cx - 1.6, cx + 1.6, -(8 + FLOOR_MARGIN), 8 + FLOOR_MARGIN, 'column');
      mines(3470, [[4, -3]]);
    }

    // --- Out into a lit street, and the shockwave.
    flyerWave(3950, 4, 1);
    turret(3990, 'left', 0.2);
    turret(4130, 'right', 0.2);
    blackout(tools, 4200);

    // --- The power back: everything the enemy kept on the ground through the
    // dark goes up at once.
    {
      const hw = 16 + WALL_MARGIN;
      flyerWave(5660, 4, 1);
      gunship(5710, 0, 2, 'power');
      flyerWave(5850, 6, -1);
      turret(5900, 'left', 0);
      turret(5960, 'right', 0.1);
      flyerWave(6050, 6, 2);
      gunship(6150, -6, 1);
      turret(6250, 'floor', -0.5);
      flyerWave(6350, 5, -2);
      across(6480, hw, 2.5, 7);
      mines(6600, [[-9, -3], [0, 5], [9, -1]]);
      flyerWave(6700, 6, 0);
      gunship(6780, 5, 2, 'repair');
      turret(6850, 'left', 0.3);
      across(6920, hw, -2, 2.5);
      turret(7000, 'right', -0.3);
      flyerWave(7100, 5, 1);
      turret(7250, 'floor', 0.5);
    }

    // --- Boulevard: the last straight to the plaza, under the searchlights.
    say(7450, 'taller');
    flyerWave(7480, 5, 2);
    turret(7600, 'floor', -0.85);
    turret(7640, 'floor', 0.85);
    gunship(7750, -8, 2);
    flyerWave(7850, 6, -1);
    turret(8000, 'floor', 0.85);
    turret(8060, 'floor', -0.85);
    flyerWave(8200, 5, 1);
    gunship(8300, 6, 1, 'repair');
    turret(8450, 'floor', -0.6);
    flyerWave(8550, 4, 0);
  },
};

// --- Stage 4: Dawn Line --------------------------------------------------------------
// A battle in orbit over the planet's dark side. Across the battle line,
// through a broken cruiser, between two ships trading broadsides, along the
// enemy flagship's flank and in through a plate the mech breaks itself, to
// the relay hall that feeds the flagship its power. The hall is in the middle
// of the path, not at its end: past its far door the path runs on down the
// ship's spine, with the fire behind, and out into the sunrise. The light is
// set by distance, as stage 2's is.
const HALL_AT = 7600;                       // where the way in ends: the hall's gate is HALL.lead past it
const OUT = HALL_AT + 200 + 2 * 120;        // the far door: the gate, and the hall's width (HALL, below)
const STAGE_4 = {
  number: 4,
  name: 'Dawn Line',
  music: 'dawn',
  brief: 'Break into their flagship. Wreck its relays, and get out.',
  look: 'space',
  foes: SPACE_FOES,
  seed: 43,
  length: HALL_AT,
  way: 1900,                                // the way out, from the far door to the end of the path

  // look: what the scenery makes of each section. Those marked out are the way
  // out, from the far door. The flank's hull is a wall down its left side only
  // (side), the planet beyond the other.
  sections: [
    { from: 0,          kind: 'open',   hw: 28, hh: 15, name: 'The line',          look: 'line' },
    { from: 1300,       kind: 'open',   hw: 24, hh: 14, name: 'The wreck',         look: 'wreck' },
    { from: 2700,       kind: 'open',   hw: 30, hh: 15, name: 'Crossfire',         look: 'crossfire' },
    { from: 4700,       kind: 'canyon', hw: 26, hh: 12, name: 'The flank',         look: 'flank', side: -1 },
    { from: 6300,       kind: 'open',   hw: 20, hh: 11, name: 'The breach',        look: 'breach' },
    { from: 6900,       kind: 'tunnel', hw: 11, hh: 8,  name: 'Through the decks', look: 'decks' },
    { from: OUT,        kind: 'tunnel', hw: 11, hh: 8,  name: 'The spine',         look: 'spine', out: true },
    { from: OUT + 1000, kind: 'canyon', hw: 18, hh: 11, name: 'Launch bay',        look: 'bay', out: true },
    { from: OUT + 1600, kind: 'open',   hw: 30, hh: 15, name: 'Out',               look: 'out', out: true },
  ],
  get arena() { return HALL; },

  // What the rival does on the way out, by how far the mech is past the far
  // door (escape.js): it cuts the jammed bulkhead's slot; turns on the mech;
  // fires its lance at the shut one, a plate; races the bay's door; comes out
  // beside the mech, and breaks away.
  escort: { cut: 150, turn: 380, rush: 500, plate: 900, lance: 780, bay: 1000, door: 1560, mouth: 1600, beside: 1640, away: 1730 },

  // Which way the path heads, as stage 3's does, and how high it is: it weaves
  // across the line, swings through the wreck and the crossfire, comes round
  // along the flagship's flank, and runs dead straight from the breach on.
  heading(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    const weave = 0.16 * Math.sin(s / 360) * (1 - ease(1100, 1400));
    return weave + 0.3 * ease(1700, 2300) - 0.55 * ease(3200, 3900) + 0.2 * ease(4500, 5000) + 0.05 * ease(5600, 6200);
  },
  height(s) { return 36 * Math.sin(s / 800) * (1 - smooth((s - 5600) / 600)); },
  path() {
    const STEP = 60, points = [];
    let x = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([x, this.height(s), z]);
      const dy = this.height(s + STEP) - this.height(s), flat = Math.sqrt(STEP * STEP - dy * dy), a = this.heading(s + STEP / 2);
      x += Math.sin(a) * flat; z -= Math.cos(a) * flat;
    }
    return points;
  },

  layout(tools) {
    const { box, gate, flyerWave, gunship, mines, turret, plate, broadside, interceptor, cue, say } = tools;

    // --- The line: out from among our own ships. Flyers from ahead, the first
    // interceptors from behind, the first gunship.
    say(400, 'still-lit');
    flyerWave(150, 3);
    flyerWave(420, 3, 3);
    interceptor(560, 1);
    flyerWave(720, 4, -2);
    gunship(880, 0, 1, 'power');
    mines(1000, [[-10, 4], [9, -5]], 14);
    interceptor(1060, -1, 2);
    flyerWave(1160, 3, 2);

    // --- The wreck: an enemy cruiser lying along the way, its stern to the
    // mech. Our ships' beams find it as the mech comes up, and it goes up from
    // stern to bow (the cue; the scenery has the rest): its middle blown out
    // into what drifts in the way, its two sides apart and drifting off. Keel
    // beams to go over, under or round the end of; chunks of the hull to go
    // round, some with turrets that still work on them; plates of armour; mines
    // sown among them; a repair near the end.
    {
      const STERN = 1240, BOW = 2560, edge = 24 + WALL_MARGIN + 4;     // a beam out past the way's edge is torn off there
      cue(STERN - 380, 'cruiser', { s: STERN, to: BOW });
      const beam = (s, y, x0, x1) => box(s, 4, Math.max(x0, -edge), Math.min(x1, edge), y - 1.6, y + 1.6, 'girder');
      const chunk = (s, x, y, w, h, len) => { box(s, len, x - w / 2, x + w / 2, y - h / 2, y + h / 2, 'hulk'); return { s: s + len / 2, x, y, x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 }; };
      const shard = (s, x, y) => box(s, 3, x - 4, x + 4, y - 3, y + 3, 'debris');
      // A turret on a chunk: on its top ('floor'), or on its left or right face
      // (on a face to its right it is a 'right' one: its base reaches that way).
      const gunOn = (c, where, drop) => turret(c.s, where, where === 'floor' ? [c.x, c.y1 + 0.6] : where === 'right' ? [c.x0 - 0.6, c.y] : [c.x1 + 0.6, c.y], drop);
      flyerWave(1360, 3, 1);
      beam(1420, -2, -edge, 7);
      chunk(1490, -11, 5, 12, 10, 10); shard(1494, 11, -6);
      beam(1560, 6, -6, edge);
      mines(1600, [[6, 3], [-7, -3]]);
      gunOn(chunk(1630, 9, -5, 14, 10, 12), 'floor'); shard(1636, -12, 7);
      chunk(1700, -15, -2, 10, 14, 8); shard(1702, -3, -9); shard(1704, 7, 8);
      beam(1780, -6, -edge, edge); chunk(1778, -12, 8, 12, 8, 8);
      gunOn(chunk(1860, 10, 6, 12, 12, 10), 'right'); shard(1864, -8, -7);
      mines(1905, [[-9, 4], [0, -5], [8, 2]]);
      beam(1940, 2, -edge, -2); beam(1942, -8, 4, edge);
      flyerWave(2000, 3, -1);
      gunOn(chunk(2020, -2, -6, 16, 10, 14), 'floor'); shard(2026, 14, 8);
      beam(2100, 9, -edge, 12); shard(2102, -10, -4);
      gunOn(chunk(2180, -12, 0, 12, 18, 10), 'left'); chunk(2184, 13, -7, 10, 8, 8);
      beam(2260, -1, -10, edge); gunOn(chunk(2256, -16, 9, 10, 8, 8), 'floor');
      mines(2300, [[-3, 5], [9, -3]]);
      shard(2338, -14, -8); shard(2339, -6, 5); shard(2340, 8, -3); shard(2341, 16, 9);
      beam(2420, 4, -edge, edge); beam(2424, -9, -edge, 0);
      mines(2465, [[-9, 0], [7, -5]]);
      gunOn(chunk(2500, 4, 4, 14, 12, 12), 'floor', 'repair'); shard(2504, -12, -6);
    }

    // --- Crossfire: between two ships of the line, trading fire across the
    // tube. Single beams first, a bar at one height to go over or under; then
    // curtains, floor to roof, to be crossed while dark; last two curtains
    // close together and out of step.
    say(2750, 'crossfire');
    flyerWave(2760, 3, 0);
    gunship(2820, 6, 2);
    broadside(2980, { y0: -4.5, y1: 0.5, period: 2.2, on: 0.55 });
    broadside(3160, { y0: 3, y1: 8.5, period: 2.4, on: 0.55, phase: 0.8 });
    flyerWave(3200, 4, -3);
    broadside(3340, { y0: -12, y1: -6, period: 2.0, on: 0.5, phase: 0.4 });
    interceptor(3400, 1, 3);
    interceptor(3430, -1, -3);
    broadside(3500, { y0: -2, y1: 3.5, period: 2.3, on: 0.55, phase: 1.3 });
    gunship(3600, -6, -1, 'power');
    broadside(3780, { period: 2.6, on: 0.7 });
    flyerWave(3880, 4, 2);
    broadside(4040, { period: 2.3, on: 0.65, phase: 1.1 });
    interceptor(4150, -1);
    // The last two before the flagship's bow comes in at 4380, between the way
    // and our line: nothing fires across past it.
    broadside(4300, { period: 2.5, on: 0.7, phase: 0.3 });
    broadside(4370, { period: 2.5, on: 0.7, phase: 1.55 });
    flyerWave(4520, 4, 0);

    // --- The flank: along the flagship's side, its hull a wall down the left.
    // Point-defence turrets all over it, gunships out of its bays, mines, and
    // a power pickup.
    say(4750, 'flank');
    turret(4820, 'left', 0.3);
    flyerWave(4880, 4, 1);
    turret(4980, 'left', -0.4);
    gunship(5040, 8, 2, 'power');
    turret(5150, 'left', 0.6);
    mines(5240, [[-12, 4], [-2, -6], [9, 5]], 12);
    turret(5330, 'left', -0.2);
    interceptor(5380, 1, 2);
    turret(5520, 'left', 0.5);
    gunship(5600, -4, -2);
    flyerWave(5700, 5, -1);
    turret(5780, 'left', 0);
    mines(5880, [[-14, -3], [0, 5], [12, -2]], 14);
    turret(5990, 'left', -0.5);
    flyerWave(6080, 4, 2);
    turret(6180, 'left', 0.4);

    // --- The breach: the path runs straight at the cracked plate, 600 away,
    // with turrets round it.
    flyerWave(6360, 3, 1);
    gunship(6460, 0, 2);
    plate(6900, CFG.PLATE_HP, 'breach');
    turret(6860, 'floor', -0.75);
    turret(6860, 'floor', 0.75);
    turret(6820, 'floor', 0);
    flyerWave(6640, 3, -2);

    // --- Through the decks: the ship sealing itself. Two bulkheads to race,
    // turrets on every surface, a repair before the hall.
    say(6950, 'decks');
    gate(7140, 0, 0, 11, 40, { trigger: 6960, time: 3.4 }, 'blastdoor');
    turret(7010, 'roof', 0.3);
    turret(7060, 'left', -0.2);
    turret(7230, 'floor', 0.4);
    turret(7280, 'right', 0.3);
    gate(7420, 0, 0, 11, 40, { trigger: 7200, time: 3.9 }, 'blastdoor');
    turret(7360, 'roof', -0.4);
    turret(7470, 'floor', 0, 'repair');

    // --- The way out, from the far door. Nothing of the ship's aims at the
    // mech: frames coming down, bulkheads closing, wreckage.
    {
      const lo = -(8 + FLOOR_MARGIN), bay = -(11 + FLOOR_MARGIN);
      // The jammed bulkhead first, near the door, so that what the rival says of
      // its slot is over before it turns on the mech.
      gate(OUT + 150, 2.5, 0.5, 2.8, 6.2, null, 'slot', 0.45);        // the jammed bulkhead, and the rival's cut through it
      gate(OUT + 300, 0, 0, 11, 8, { trigger: OUT + 190, time: 2.6, drop: true }, 'frame');
      box(OUT + 470, 8, -11 - WALL_MARGIN, -3, lo, lo + 4, 'wreckage');
      box(OUT + 560, 6, 2, 11 + WALL_MARGIN, 3, 8 + FLOOR_MARGIN, 'wreckage');
      gate(OUT + 760, 0, 0, 11, 40, { trigger: OUT + 600, time: 3.1 }, 'blastdoor');
      // The shut bulkhead comes into reach only past the blast door, once the
      // rival has done with the mech (its rush is over by then at any speed),
      // where its lance begins on it: so the two break it together.
      plate(OUT + 900, 30, 'bulkhead', 900 - this.escort.lance);
      say(OUT + this.escort.lance, 'shoot-it');                       // in sight, and in reach
      box(OUT + 980, 6, -4, 11 + WALL_MARGIN, lo, lo + 5, 'wreckage');
      // Launch bay: parked craft on fire, a gantry coming down, and the outer
      // door closing.
      box(OUT + 1100, 20, -18 - WALL_MARGIN, -8, bay, bay + 5.5, 'craft');
      gate(OUT + 1220, 0, 0, 18, 11, { trigger: OUT + 1090, time: 2.5, drop: true }, 'gantry');
      box(OUT + 1310, 24, 6, 18 + WALL_MARGIN, bay, bay + 6, 'craft');
      box(OUT + 1430, 18, -15, -3, bay, bay + 5, 'craft');
      gate(OUT + 1560, 0, 0, 18, 40, { trigger: OUT + 1000, time: 10.5 }, 'baydoor');
    }
  },
};

// --- The run through the blackout --------------------------------------------------
// Stage 3's, laid out from where the power goes, `from`: what was in the air
// comes down, then wreckage of the three kinds, lancers and roadblocks, and the
// enemy's turrets dead at the kerbs. The practice street (below) is the same.
// The street is 13 wide, and lies level.
function blackout({ turret, low, over, tall, lancer, roadblock, fall }, from) {
  const W = 13 + WALL_MARGIN;                    // from wall to wall
  const at = (d) => from + d;
  // First what was in the air comes down, the last of it on the mech.
  fall(at(78), -7);
  fall(at(108), 7);
  fall(at(140), undefined, 'gunship');
  // Then each kind of wreck by itself, with time to see it, and a lancer.
  low(at(185), 5, -W, W, 'girder');
  over(at(252), 5, -W, W, 'gantry');
  tall(at(318), 9, -W, 1, 'hulk');
  lancer(at(385), 5);
  tall(at(440), 9, -2, W, 'hulk');
  lancer(at(505), -6); lancer(at(530), 3);
  low(at(578), 5, -W, W, 'girder');
  over(at(628), 5, -W, W, 'gantry');
  roadblock(at(692));
  // Closer together, and side by side. Whichever way round, there is one waiting.
  tall(at(752), 8, -6, 6, 'hulk');
  lancer(at(800), -9); lancer(at(800), 9);
  tall(at(848), 8, -W, 3, 'tram'); low(at(850), 5, 3, W, 'car');
  tall(at(908), 8, 0, W, 'tram'); over(at(909), 5, -W, 0, 'gantry');
  low(at(968), 16, -5, 3, 'tramcar');            // long enough to run along
  lancer(at(1012), -1);
  tall(at(1056), 8, -W, -4.5, 'hulk'); tall(at(1056), 8, 4.5, W, 'hulk');
  lancer(at(1088), 0);
  roadblock(at(1140));
  // Over one side, or under the other.
  over(at(1192), 5, -W, 0, 'gantry'); low(at(1192), 5, 0, W, 'car');
  low(at(1240), 5, -W, W, 'girder');
  lancer(at(1290), -9.5); lancer(at(1290), 0); lancer(at(1290), 9.5);
  roadblock(at(1348));
  // Its turrets, dead where they stand, at the kerbs. One has a repair in it.
  for (const [d, along, drop] of [[120, -1], [225, 1], [460, -1], [600, 1], [655, 1], [825, -1], [1030, 1, 'repair'], [1105, 1], [1215, 1], [1320, -1]]) turret(at(d), 'floor', along, drop);
}

// --- Paths waiting for their stage ------------------------------------------------
// A stretch written before the stage it will be part of. makeStage(n, { path:
// 'street' }) builds that and nothing of stage n. It is laid out as a stage is,
// and says which one it is for.

// The blackout, stage 3's: out of the road tunnel into a lit avenue, the power
// goes, and the mech runs the street until it is back. Then a short way in the
// air to the plaza and its walker. The street lies level: the path is laid to
// keep the tube's floor on it, whatever the tube does.
const RUN = 560, BACK = 1960;        // where the power goes, and where it comes back
const STREET = {
  number: 3,
  name: 'Veyra by night',
  music: 'veyra',
  look: 'city',
  foes: CITY_FOES,
  seed: 23,
  length: 2900,

  sections: [
    { from: 0,    kind: 'tunnel', hw: 11, hh: 8,  name: 'Underpass' },
    { from: 260,  kind: 'canyon', hw: 13, hh: 9,  name: 'Avenue' },
    { from: RUN,  kind: 'canyon', hw: 13, hh: 9,  name: 'Blackout', foot: true },
    { from: BACK, kind: 'canyon', hw: 16, hh: 13, name: 'Power back' },
    { from: 2500, kind: 'canyon', hw: 20, hh: 13, name: 'Boulevard', look: 'boulevard' },
  ],
  get arena() { return PLAZA; },

  // Which way the path heads, as stage 2's does.
  heading(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    return 0.5 * ease(40, 300) + 0.3 * ease(1150, 1500) - 0.5 * ease(1950, 2500);
  },
  path() {
    const hh = makeTube(this.sections).tubeHH, STEP = 60, y = (s) => hh(s) + FLOOR_MARGIN;
    const points = [];
    let x = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([x, y(s), z]);
      const dy = y(s + STEP) - y(s), flat = Math.sqrt(STEP * STEP - dy * dy), a = this.heading(s + STEP / 2);
      x += Math.sin(a) * flat; z -= Math.cos(a) * flat;
    }
    return points;
  },

  layout(tools) {
    const { flyerWave, gunship, turret } = tools;
    flyerWave(60, 3);
    turret(330, 'left', 0.2);
    flyerWave(300, 4, 1);
    turret(470, 'right', 0.2);
    blackout(tools, RUN);

    // --- The power is back, for everyone.
    flyerWave(BACK + 60, 4, 1);
    gunship(BACK + 110, 0, 2, 'power');
    turret(2250, 'left', 0);
    turret(2310, 'right', 0.1);
    flyerWave(2330, 5, -1);
    turret(2480, 'floor', -0.5);
    flyerWave(2520, 5, 2);
    gunship(2600, 4, 2, 'repair');
    turret(2740, 'floor', 0.5);
  },
};
// Stage 5's battle car, at the end of a short straight run along the train,
// and then on into the storm. The tube is as it is on stage 5's, and the path
// is laid to keep the floor level: the train runs on the sand.
const CAR_AT = 520;
const TRAIN = {
  number: 5,
  name: 'Sorrel Flats',
  music: 'sorrel',
  look: 'desert',
  foes: DESERT_FOES,
  seed: 31,
  length: 1300,

  sections: [
    { from: 0,    kind: 'open', hw: 44, hh: 24, name: 'The tail',       look: 'train' },
    { from: CAR_AT - 110, kind: 'open', hw: 44, hh: 24, name: 'The battle car', look: 'train' },
    { from: CAR_AT + CFG.CAR_LONG + 110, kind: 'open', hw: 44, hh: 24, name: 'Armour', look: 'train' },
  ],
  get arena() { return STORM; },

  path() {
    const hh = makeTube(this.sections).tubeHH, STEP = 60, y = (s) => hh(s) + FLOOR_MARGIN, points = [];
    let z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([0, y(s), z]);
      const dy = y(s + STEP) - y(s);
      z -= Math.sqrt(STEP * STEP - dy * dy);
    }
    return points;
  },

  layout(tools) {
    const { flyerWave, battlecar } = tools;
    flyerWave(120, 3);
    flyerWave(300, 4, 2);
    battlecar(CAR_AT);
    flyerWave(CAR_AT + CFG.CAR_LONG + 120, 4, 1);
    flyerWave(CAR_AT + CFG.CAR_LONG + 320, 5, -1);
  },
};
// Stage 6's hangar door, at the end of the seam, where the ship is built into
// the rock: the rival flies it with the mech, and is first to the door. Then
// the bay and the shaft down to the core, where nothing shoots, and the crab.
// The path runs straight and level. Its sections and its layout begin at
// `at`, so that stage 6 lays the same seam where its climb ends.
const DOOR_AT = 760;
const seamSections = (at) => [
  { from: at,               kind: 'canyon', hw: 15, hh: 11, name: 'The seam',        cue: 'climb', look: 'seam' },
  { from: at + DOOR_AT - 300, kind: 'open', hw: 30, hh: 18, name: 'The hangar door', cue: 'climb', look: 'seam' },
  { from: at + DOOR_AT - 60, kind: 'tunnel', hw: 12, hh: 9, name: 'Inside',          cue: 'drone', look: 'bay' },
];
function seamLayout({ flyerWave, turret, mines, hangar, cut }, at) {
  flyerWave(at + 90, 3);
  // Frames across the way: a way through each, narrow, until the rival
  // cuts it wide ahead of the mech (companion.js).
  turret(at + 240, 'left', 0.3);
  turret(at + 300, 'right', -0.3);
  flyerWave(at + 280, 4, 2);
  cut(at + 320, 3, 0, 0, 7, 5.5, 'girder', 0, 2.4, 2.2);
  mines(at + 400, [[-6, 2], [5, -3], [0, 5]], 7);
  turret(at + 430, 'floor', 0.4, 'repair');      // a repair before the door
  flyerWave(at + 420, 3, -2);
  cut(at + 445, 3, 2, 1, 7, 5.5, 'girder', 0, 2.4, 2.2);
  hangar(at + DOOR_AT);
}
// A path that runs straight and level, from 0 to past its end.
function straight() {
  const points = [];
  for (let s = 0; s <= this.length + 900; s += 60) points.push([0, 0, -s]);
  return points;
}
const SEAM = {
  number: 6,
  name: 'Starfall',
  music: 'starfall',
  look: 'rock',
  foes: STARFALL_FOES,
  seed: 37,
  length: DOOR_AT + 600,
  companion: 0,               // from where the rival flies it beside the mech (escape.js)
  acts: { help: 0, seam: 0 }, // and what it does there (companion.js)

  sections: seamSections(0),
  get arena() { return CORE; },
  path: straight,
  layout(tools) { seamLayout(tools, 0); },
};
// Paths with no stage of their own, tried with ?path=<name>: stage 3's run, by
// itself, stage 5's battle car, and stage 6's hangar door.
export const PATHS = { street: STREET, train: TRAIN, door: SEAM };

// --- Stage 6: Starfall, the last -------------------------------------------------------
// Its two fights and the hangar door between them, on one path that stands on
// end. The drop: out of a ship in low orbit and down at the planet, nose first,
// through the shield's skin and a storm front, levelling out of the cloud's
// floor over the high country to the station and its dish (DISH, below), an
// arena in the middle of the path with its far rim the way on. The climb: up
// again from the rim, on end, through the stones that run ahead of the
// asteroid and under it, levelling into the seam; then the door and the bay, as
// on ?path=door, and the core at the end. The rival is the station's fight,
// and from its far rim it flies beside the mech. A run lost past the far rim
// can be picked up there, and one lost to the crab at the core's gate (`pick`
// on each arena: escape.js). Over the plateau the tube's floor is the ground
// (PLATEAU_HH).
//
// look: 'release', 'burn', 'shield', 'cloud', 'rockfall' and 'under' are
// the sky's (src/art/starfall.js); 'dish', the station's place
// (src/art/dish.js); 'seam' and 'bay', the rock's (src/art/rock.js).
const PULL_OUT = 3500;                        // where the drop ends: the station's gate is DISH.lead past it
const LIFT_OFF = PULL_OUT + 200 + 2 * 120;    // its far rim: the gate, and the station's width (DISH, below)
const ROCKFALL = LIFT_OFF + 900, UNDER = LIFT_OFF + 2200;
const SEAM_6 = LIFT_OFF + 3200;               // where the seam begins, and the climb is level again
const PLATEAU_HH = 8.5;                       // the tube's half-height over the plateau, which puts its floor on it
// The path on end: STEEP radians from level, down through the drop and up
// through the climb. Each turn between that and level takes TURN, eased: the
// drop's ends where the plateau begins, and the climb's begins just past the rim.
const STEEP = Math.PI / 3, TURN = 400, LEVEL_6 = 3260, CLIMB_6 = LIFT_OFF + 40;
const STAGE_6 = {
  number: 6,
  name: 'Starfall',
  music: 'starfall',
  brief: 'Stop the rival at the shield station. Then up, to meet what is coming down.',
  look: 'starfall',
  foes: STARFALL_FOES,
  seed: 37,
  length: SEAM_6 + DOOR_AT + 600,
  companion: LIFT_OFF,
  // What the rival does beside the mech (companion.js): from `help` it shoots
  // what the mech is not, while `roll` it flies backwards and takes what comes
  // from behind, and from `seam` it is further ahead.
  acts: { help: ROCKFALL - 60, roll: [UNDER + 240, UNDER + 640], seam: SEAM_6 - 200 },

  // The burn (burn.js): from where the air begins to where the shield is.
  burn: { from: 800, to: 1800 },
  // The end of the game: once the stage is clear, the last picture, drawn in
  // the dish's place (src/art/ending.js) before the result comes up over it.
  ending: true,
  sections: [
    { from: 0,        kind: 'open',   hw: 30, hh: 16, name: 'Release',    look: 'release' },
    { from: 800,      kind: 'open',   hw: 22, hh: 12, name: 'The burn',   look: 'burn' },
    { from: 1800,     kind: 'open',   hw: 26, hh: 14, name: 'The shield', look: 'shield' },
    { from: 2300,     kind: 'canyon', hw: 16, hh: 11, name: 'Cloud',      look: 'cloud' },
    { from: 2900,     kind: 'open',   hw: 26, hh: PLATEAU_HH, name: 'Pull-out', look: 'dish' },
    { from: LIFT_OFF, kind: 'open',   hw: 28, hh: PLATEAU_HH, name: 'Lift-off', cue: 'climb', look: 'dish' },
    { from: ROCKFALL, kind: 'open',   hw: 26, hh: 14, name: 'Rockfall',   cue: 'climb', look: 'rockfall' },
    { from: UNDER,    kind: 'open',   hw: 30, hh: 15, name: 'Under it',   cue: 'climb', look: 'under' },
    ...seamSections(SEAM_6),
  ],
  get arenas() { return [{ ...DISH, at: PULL_OUT }, CORE]; },

  // How steep the path is at s, in radians up from level: down on end to the
  // pull-out, level over the plateau and across the station, up on end from
  // just past its far rim, and level again into the seam.
  pitch(s) {
    const ease = (a) => smooth((s - a) / TURN);
    return STEEP * (-1 + ease(LEVEL_6 - TURN) + ease(CLIMB_6) - ease(SEAM_6 - TURN));
  },
  // Straight ahead all the way, and as high as it goes: the plateau is level
  // with the path where it crosses the station.
  path() {
    const STEP = 20, points = [];
    let y = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([0, y, z]);
      const a = this.pitch(s + STEP / 2);
      y += Math.sin(a) * STEP; z -= Math.cos(a) * STEP;
    }
    const level = points[(PULL_OUT + 200) / STEP][1];
    return points.map(([x, py, pz]) => [x, py - level, pz]);
  },

  layout(tools) {
    const { box, cut, flyerWave, gunship, interceptor, mines, turret, barrage, cue, say, rockfall, stones, wreckage } = tools;
    // --- Release: out of the drop ship's bay, nose down at the planet. The
    // station's pickets come up to meet the mech: flyers from ahead,
    // interceptors from behind, the first gunship. The ship is the place's
    // (art/dropship.js); the cue is the clamps letting go.
    cue(0, 'launch');
    flyerWave(160, 3);
    flyerWave(330, 3, 3);
    interceptor(450, 1, 2);
    flyerWave(560, 3, -3);
    gunship(690, 0, 2);

    // --- The burn: into the air, the sky going from black to blue. Flyers
    // from ahead, more interceptors from behind, and wreckage coming down
    // behind the mech (burn.js): slower than it, it is caught up; faster, it
    // cooks. Each piece leaves a way past it, and none comes with another.
    say(850, 'burn');
    wreckage(830, -22, -6, -12, -2, 7);          // a plate low on the left
    wreckage(930, 4, 22, -3, 5, 5);              // a beam across the right
    wreckage(1030, -4, 4, -12, 12, 6);           // a frame upright in the middle
    wreckage(1120, -22, 2, 4, 12, 8);            // a plate high on the left
    wreckage(1220, 8, 18, -12, 12, 6);           // upright on the right
    wreckage(1310, -14, 14, -12, -4, 7);         // a plate along the floor
    wreckage(1410, -22, -10, -6, 12, 6);         // upright on the left
    wreckage(1500, -6, 22, 3, 12, 8);            // a plate high on the right
    wreckage(1600, -10, 10, -4, 4, 6);           // a chunk in the middle
    wreckage(1690, 6, 22, -12, 0, 7);            // low on the right
    flyerWave(920, 3, -1);
    interceptor(1060, -1);
    flyerWave(1220, 3, -2);
    interceptor(1380, 1, 3);
    flyerWave(1520, 4, 0);
    gunship(1660, -6, 1);

    // --- The shield: its skin comes up and the mech goes through it (the cue:
    // light, and a jolt, and no harm). Under it the station's guns have the
    // range: flak, laid as the carrier's barrage is. Gunships; a power pickup.
    cue(1850, 'shieldskin', { s: 1850 });
    say(1900, 'shield-whole');
    flyerWave(1860, 3, 3);
    gunship(1900, 6, 2, 'power');
    barrage(2010, { gap: 1 });
    barrage(2200, { pair: true });

    // --- Cloud: down through a storm front, its towers the walls. Banks of
    // cloud across the way to go over or under, mines strung between them,
    // gun platforms holding station. A repair near the end.
    {
      const edge = 16 + WALL_MARGIN + 6;
      const bank = (s, y0, y1) => box(s, 8, -edge, edge, y0, y1, 'cloudbank');
      // A gun platform: a deck with a turret on top, or one under it as well.
      const platform = (s, x, y, under, drop) => {
        box(s, 10, x - 5, x + 5, y - 2, y + 2, 'platform');
        turret(s + 5, 'floor', [x, y + 2.6], drop);
        if (under) turret(s + 5, 'roof', [x, y - 2.6]);
      };
      bank(2380, -3, 1.5);
      flyerWave(2400, 3, 2);
      platform(2460, -8, 5, false);
      mines(2500, [[-9, -6], [0, 6], [9, -2]], 10);
      bank(2560, 2, 11 + FLOOR_MARGIN + 2);
      platform(2610, 8, -4, true);
      bank(2660, -11 - FLOOR_MARGIN - 2, -3);
      mines(2690, [[-6, 5], [7, 3]], 12);
      platform(2740, -7, -1, true);
      bank(2780, -2, 3);
      platform(2830, 6, 6, false, 'repair');
    }

    // --- Pull-out: out of the cloud's floor over the high country, and the
    // path levels. Ridges to clear, turrets on the peaks, the last escorts;
    // the column of light from the dish ahead, and in low over the plateau to
    // the station's gate.
    say(2950, 'the-dish');
    {
      const f = -(PLATEAU_HH + FLOOR_MARGIN), edge = 26 + WALL_MARGIN + 10;
      const ridge = (s, len, x0, x1, top) => { box(s, len, x0, x1, f - 60, f + top, 'ridge'); return { s: s + len / 2, top: f + top }; };
      const peak = (r, x) => turret(r.s, 'floor', [x, r.top + 0.6]);
      flyerWave(2950, 3, 2);
      peak(ridge(3090, 16, -edge, 6, 5), -12);
      gunship(3110, 4, 3);
      ridge(3150, 14, -4, edge, 6.5);
      peak(ridge(3205, 18, -edge, edge, 4), 10);
      flyerWave(3240, 4, 1);
    }

    // --- Lift-off: up from the plateau, the path on end again, with the rival
    // beside the mech. The first of what the stone carries comes down. The
    // rival's second call is laid where the first has been read at the fastest.
    say(LIFT_OFF + 50, 'lift-off');
    say(LIFT_OFF + 800, 'own-count');
    flyerWave(LIFT_OFF + 140, 4);
    flyerWave(LIFT_OFF + 340, 3, -2);
    flyerWave(LIFT_OFF + 560, 4, 3);
    gunship(LIFT_OFF + 720, 0, 1);

    // --- Rockfall: the stones that run ahead of the big one, burning. They
    // are fixed to nothing: from short of it they all come down the tube
    // together, at a speed of their own (rockfall.js), and everything here is
    // laid where the mech meets it at 1.0. The big ones are gone round; some
    // have guns on them. The small ones, in files along their way, break to
    // the rifle, and a full charge goes through a file. Mines among them,
    // gunships, and a repair.
    {
      const R = ROCKFALL;
      const stone = (s, x, y, r, len = 2 * r) => { box(s, len, x - r, x + r, y - r, y + r, 'stone'); return { s: s + len / 2, x, y, r }; };
      // A turret on a stone: on its top, or on its left or right face.
      const gunOn = (q, where, drop) => turret(q.s, where, where === 'floor' ? [q.x, q.y + q.r + 0.6] : where === 'right' ? [q.x - q.r - 0.6, q.y] : [q.x + q.r + 0.6, q.y], drop);
      flyerWave(R - 20, 3, 4);
      rockfall(R - 200, CFG.STONE_SPEED, () => {
        stone(R + 120, -12, 4, 7);
        stones(R + 150, 0, -1, 4, 12);
        stone(R + 200, 11, -5, 6);
        gunOn(stone(R + 270, -4, -9, 4), 'floor');
        mines(R + 300, [[-8, 5], [6, 8]], 10);
        gunOn(stone(R + 360, -14, 0, 8), 'left');
        stone(R + 380, 12, 7, 5);
        stones(R + 400, 3, 4, 3, 12, 1.8);
        gunship(R + 420, 0, 3);
        stone(R + 480, 2, 1, 6);
        stones(R + 515, -6, 6, 2, 16, 2.2);
        stone(R + 540, -16, -8, 5);
        gunOn(stone(R + 570, 14, -2, 7), 'right');
        // A stone that fills the tube. The rival goes ahead and cuts it in two,
        // at a slant, and the halves part: the gap is the mech's way through.
        cut(R + 650, 16, 2, 0, 4.6, 60, 'split', 0.38);
        flyerWave(R + 680, 4, -3);
        mines(R + 700, [[-6, -6], [0, 7], [7, -3]], 9);
        gunOn(stone(R + 760, 7, -8, 5), 'floor');
        stone(R + 770, -11, 6, 6);
        stones(R + 800, -2, -1, 5, 11);
        stone(R + 840, 17, 4, 6);
        stone(R + 900, -3, -3, 8);
        flyerWave(R + 960, 3, 4);
        stones(R + 975, 9, -6, 3, 13);
        gunOn(stone(R + 1010, -13, 5, 6), 'left');
        stone(R + 1060, 10, 2, 6);
        mines(R + 1110, [[-4, -7], [5, 6]], 10);
        stones(R + 1140, -7, 1, 2, 14, 2.2);
        gunOn(stone(R + 1170, 1, -7, 6), 'floor', 'repair');
        stone(R + 1220, -15, -6, 5);
      });
    }

    // --- Under it: it fills the sky, and it is not all rock. The biggest
    // waves of the game come out of it, and interceptors up from below. A
    // power pickup. The rival's call about the stone comes once it is back
    // from the roll (on 'unroll', in src/story.js).
    const U = UNDER;
    flyerWave(U + 60, 4, 2);
    flyerWave(U + 200, 4, -3);
    // Interceptors up from below, and the rival rolls over to take them; the
    // mech has what is ahead.
    interceptor(U + 290, 1, 3);
    interceptor(U + 300, -1, -3);
    flyerWave(U + 310, 4, 0);
    interceptor(U + 340, 1, -2);
    interceptor(U + 350, -1, 4);
    flyerWave(U + 420, 5, 1);
    gunship(U + 540, 0, 2, 'power');
    flyerWave(U + 730, 4, 3);

    seamLayout(tools, SEAM_6);
    // The seam's calls are this stage's, not the door path's: the plan for the
    // door, and Lantern's last before the core, inside past the door. The plan
    // is three lines long (11 seconds), and laid early enough in the seam that
    // its last is said before the rival's first rush even at the fastest.
    say(SEAM_6 + 80, 'one-each');
    say(SEAM_6 + DOOR_AT + 20, 'inside');
  },
};

const smooth = (k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };

// The tube of one stage: which section s is in, and the tube's size there.
function makeTube(sections) {
  const sectionIndex = (s) => {
    let i = 0;
    while (i < sections.length - 1 && s >= sections[i + 1].from) i++;
    return i;
  };
  // A section's number (hw, hh, open, wall, roof) at s, eased across boundaries.
  const sectionValue = (s, key) => {
    const i = sectionIndex(s);
    const cur = sections[i], next = sections[i + 1], prev = sections[i - 1];
    if (next && s > next.from - BLEND / 2) {
      return cur[key] + (next[key] - cur[key]) * smooth((s - (next.from - BLEND / 2)) / BLEND);
    }
    if (prev && s < cur.from + BLEND / 2) {
      return prev[key] + (cur[key] - prev[key]) * smooth((s - (cur.from - BLEND / 2)) / BLEND);
    }
    return cur[key];
  };
  return { sectionIndex, sectionValue, tubeHW: (s) => sectionValue(s, 'hw'), tubeHH: (s) => sectionValue(s, 'hh') };
}

// --- Arenas waiting for their stage ---------------------------------------------
// An arena written before the stage that will lead to it. makeStage(n, { arena:
// 'deck' }) builds stage n with one of these in place of its own, so that the
// fight can be tried by itself.

// The carrier's flight deck, stage 2's: night, under floodlights, inside the
// ship's shield. shape 'dome': the bound is a half ball standing on the floor,
// not a drum. look: what the scenery draws it as. The cover is the ship's
// own, and each piece's name says what it is drawn as: the island tower off
// to one side, two raised blast deflectors, a stack of parked craft.
const DECK = {
  lead: 200, radius: 90, floorY: -8, shape: 'dome', look: 'deck', boss: 'rival', music: 'ilmara',
  cover: [
    { s: 6, x: 54, hs: 20, hx: 8, h: 30, name: 'island' },
    { s: -26, x: -18, hs: 1.2, hx: 9, h: 7, name: 'deflector' },
    { s: 30, x: -34, hs: 1.2, hx: 9, h: 7, name: 'deflector' },
    { s: -8, x: -60, hs: 10, hx: 7, h: 8, name: 'craft' },
  ],
};

// The central plaza, stage 3's: night and rain, at the foot of the city's great
// tower. A drum, as stage 1's: its wall is the fronts of the buildings round
// the square and its roof is low cloud. The cover is low, and the square's
// own: the fountain in the middle (a plinth and its column), parked trams,
// shelters, and the podiums of two corner buildings, tall and flat-topped.
// The walker's way round, from 40 to 118 out from the middle, is kept clear.
const PLAZA = {
  lead: 200, radius: 160, floorY: -14.5, topY: 66, look: 'plaza', boss: 'walker', music: 'veyra',
  cover: [
    { s: 0, x: 0, hs: 12, hx: 12, h: 5, name: 'plinth' },
    { s: 0, x: 0, hs: 3, hx: 3, h: 17, name: 'column' },
    { s: -5, x: 24, hs: 15, hx: 3.2, h: 6.5, name: 'tram' },
    { s: 6, x: -24, hs: 15, hx: 3.2, h: 6.5, name: 'tram' },
    { s: 132, x: -16, hs: 3.2, hx: 18, h: 6.5, name: 'tram' },
    { s: -50, x: 130, hs: 7, hx: 2.2, h: 6.5, name: 'shelter' },
    { s: 34, x: 133, hs: 7, hx: 2.2, h: 6.5, name: 'shelter' },
    { s: -22, x: -133, hs: 7, hx: 2.2, h: 6.5, name: 'shelter' },
    { s: 101, x: 101, hs: 15, hx: 15, h: 25, name: 'podium' },
    { s: -101, x: -101, hs: 15, hx: 15, h: 25, name: 'podium' },
  ],
};

// The relay hall, stage 4's: the room inside the flagship that feeds it its
// power. A drum, charcoal and red, lit from below through the grating of the
// reactor's well in the middle of its floor. Three relays stand a third of the
// way round from each other, 70 out: pylons, cover while they last (relay: which
// one, for hall.js). What stays: two long low conduit runs, and a gantry with a
// top to land on. far: a door across the hall from the gate, the size of the
// tube it opens onto, shut until the fight is over; past it the path goes on.
// pick: a run lost past its far door can be picked up there (escape.js), and
// this is what that is called.
const HALL = {
  lead: 200, radius: 120, floorY: -9.5, topY: 60.5, look: 'hall', boss: 'hall', music: 'dawn',
  far: { hw: 11, hh: 8 }, pick: { out: 'the way out' },
  cover: [
    { s: 0, x: 70, hs: 3.2, hx: 3.2, h: 28, name: 'relay', relay: 0 },
    { s: -60.6, x: -35, hs: 3.2, hx: 3.2, h: 28, name: 'relay', relay: 1 },
    { s: 60.6, x: -35, hs: 3.2, hx: 3.2, h: 28, name: 'relay', relay: 2 },
    { s: -8, x: 36, hs: 30, hx: 1.6, h: 3.2, name: 'conduit' },
    { s: -14, x: -66, hs: 28, hx: 1.6, h: 3.2, name: 'conduit' },
    { s: -74, x: 52, hs: 9, hx: 5, h: 15, name: 'gantry' },
  ],
};
// The storm, stage 5's: a stretch of track inside the sandstorm, and an arena
// that travels with the engine. A drum: its wall is the storm, sand going round
// too thick to see or fly into, and its roof is the storm's lid. Its floor is
// the sand going by under the train, too fast to land on (`sand`: the mech
// holds a little over it). The engine stands at the middle, heading away from
// the gate: its hull is the boss's own (loco.js), not cover. Its tender and
// the last of its cars lie along the floor behind it, back to the gate and out
// through the wall (`train`, from the engine back, each `car` long and `h`
// tall, with a gap between): those inside are the cover, long low boxes with
// tops to land on, which it sheds in its second phase.
const STORM_CARS = [
  { name: 'tender', len: 56, h: 16 },
  { name: 'flat', len: 80, h: 12 },
  { name: 'box', len: 80, h: 26 },
  { name: 'tanker', len: 80, h: 15 },
  { name: 'flat', len: 80, h: 10 },
];
// The train's cars (both the path's and the storm's) are twice the size they
// were first built, the engine with them: a car is 18 wide.
const CAR_GAP = 6, CAR_HALF = 9;
const STORM_TRAIN = (() => {
  let s1 = CFG.LOCO_AT - CFG.LOCO_HULL[0] - CAR_GAP;
  return STORM_CARS.map((c, car) => { const q = { ...c, car, s0: s1 - c.len, s1, hx: CAR_HALF }; s1 -= c.len + CAR_GAP; return q; });
})();
const STORM = {
  lead: 400, radius: 300, floorY: -21.5, topY: 118.5, look: 'storm', boss: 'loco', sand: true, music: 'sorrel',
  train: STORM_TRAIN,
  cover: STORM_TRAIN.filter((c) => c.s1 > -300).map((c) => ({ s: (c.s0 + c.s1) / 2, x: 0, hs: c.len / 2, hx: CAR_HALF, h: c.h, name: c.name, car: c.car })),
};
// The core, stage 6's last: the room that drives the asteroid, where the crab
// is. A drum the size of stage 1's, so that the game ends in a room the size
// of the one it began in. White and violet. The middle of its floor is a well
// of grating 50 across with the core's light coming up through it (drawing
// only: it is floor), and cables as thick as the mech hang from the roof over
// it. Its cover is six rods in a ring, 12 across and 34 high (rod: which one,
// for crab.js), which do not last: each stands one of the great laser's beams.
// Nothing else; the claws the crab loses lie where they fall, and are cover too.
// pick: on a stage that comes to it from another fight, a run lost here can be
// picked up at its gate (escape.js).
const CORE = {
  lead: 200, radius: 150, floorY: -30, topY: 50, look: 'core', boss: 'crab', music: 'starfall', pick: { gate: 'the core' },
  cover: ring(6, 85, 6, 30).map((c, rod) => ({ ...c, h: 34, name: 'rod', rod })),
};
// The shield station, stage 6's mid-boss's: a plateau among the peaks at dusk,
// under the station's own small shield, a dome. In the middle stands the great
// dish that feeds the planet's shield: its mount, a block a little off the
// middle, the largest cover there is, and on top of that its bowl, tipped back
// to face the sky, which is solid too: a roof over the middle of the ground,
// in boxes off the floor (bowlCover, below; `lift` is how high one's
// underside is). The rest of the cover is the station's: two generator blocks,
// long and low with tops to land on, a control bunker, and two small dishes
// that stop a shot and not much else. `heavy`: what the great blade does not
// cut through. duel: which of the rival's fights this is (dish.js). rim: it
// has no door; once the dome is out (when the rival has gone) the way on is
// over its far rim, and a run lost past that can be picked up there (pick).
const DISH = {
  lead: 200, radius: 120, floorY: -10, shape: 'dome', look: 'dish', boss: 'rival', duel: 'dish', music: 'starfall', cue: 'mid',
  rim: true, pick: { out: 'the lift-off' },
  cover: [
    { s: CFG.DISH_MOUNT.s, x: CFG.DISH_MOUNT.x, hs: CFG.DISH_MOUNT.half, hx: CFG.DISH_MOUNT.half, h: CFG.DISH_MOUNT.h, name: 'mount', heavy: true },
    ...bowlCover(),
    { s: -46, x: 56, hs: 16, hx: 5, h: 8, name: 'generator' },
    { s: 82, x: -30, hs: 5, hx: 18, h: 8, name: 'generator' },
    { s: 58, x: 52, hs: 10, hx: 9, h: 10, name: 'bunker' },
    { s: -62, x: -50, hs: 2, hx: 2, h: 12, name: 'minidish' },
    { s: 26, x: 74, hs: 2, hx: 2, h: 12, name: 'minidish' },
  ],
};
export const ARENAS = { deck: DECK, plaza: PLAZA, hall: HALL, storm: STORM, core: CORE, dish: DISH };

// A point of the dish's bowl, from the middle of the arena and up from its
// floor: `u` along it away from the gate and `v` across it, both from its
// vertex, and `h` off its face towards the sky (0 is the face itself, minus
// its thickness the underside). The face is a paraboloid DISH_BOWL.depth deep
// at its rim; the whole is tipped back by `tilt`, towards the gate.
export function bowlAt(u, v, h, out = { s: 0, x: 0, y: 0 }) {
  const B = CFG.DISH_BOWL, M = CFG.DISH_MOUNT, c = Math.cos(B.tilt), n = Math.sin(B.tilt);
  const lift = B.depth * (u * u + v * v) / (B.radius * B.radius) + h;
  out.s = M.s + u * c - lift * n; out.x = M.x + v; out.y = B.vertex + u * n + lift * c;
  return out;
}

// The bowl as the rules have it: a grid of boxes, each as deep as the shell is
// where it is, from its underside to its face.
function bowlCover() {
  const B = CFG.DISH_BOWL, M = CFG.DISH_MOUNT, cells = new Map(), P = { s: 0, x: 0, y: 0 };
  for (let u = -B.radius; u <= B.radius + 1e-9; u += 0.5) {
    for (let v = -B.radius; v <= B.radius + 1e-9; v += 0.5) {
      if (u * u + v * v > B.radius * B.radius) continue;
      for (const h of [0, -B.thick]) {
        bowlAt(u, v, h, P);
        const i = Math.round((P.s - M.s) / B.cell), k = Math.round((P.x - M.x) / B.cell), key = `${i},${k}`;
        let c = cells.get(key);
        if (!c) cells.set(key, c = { s0: Infinity, s1: -Infinity, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
        c.s0 = Math.min(c.s0, P.s); c.s1 = Math.max(c.s1, P.s); c.x0 = Math.min(c.x0, P.x); c.x1 = Math.max(c.x1, P.x);
        c.y0 = Math.min(c.y0, P.y); c.y1 = Math.max(c.y1, P.y);
      }
    }
  }
  return [...cells.values()].filter((c) => c.s1 - c.s0 > 0.4 && c.x1 - c.x0 > 0.4).map((c) => ({
    s: (c.s0 + c.s1) / 2, x: (c.x0 + c.x1) / 2, hs: (c.s1 - c.s0) / 2, hx: (c.x1 - c.x0) / 2, lift: c.y0, h: Math.max(c.y1, c.y0 + B.thick), name: 'bowl', heavy: true,
  }));
}

// --- Stage 5: Sorrel Flats ---------------------------------------------------------
// The desert, by day. The mech comes up on the train from behind, across the
// sand and through a canyon cut through a mesa, reaches its last car, and works
// forward along it car by car to the engine, in the storm.
//
// The train is a list of cars, from its tail forward, laid end to end down the
// middle of the tube from TAIL (layTrain). Each is the name of one of CARS,
// marked < or > for something on that side of it (a turret on its flank; for a
// crane car, which way its jib reaches), or a car of its own ({ name, len, h }:
// the last five are the storm's, the arena's train, out to its tender at the
// engine's back, so that the path's train runs on into the arena's unbroken,
// and what is in the drum is seen and gone round from the way in as well).
// What is solid and what is drawn both come from it.
// h: how tall a car stands from the sand; guns: how many turrets on its roof.
// name: what the scenery builds it as (art/cars.js): a load is a flat car with
// a machine lashed down on it under a cover, as the storm's flat cars are.
// Where a gun car's turrets stand on its roof, by how many it has: [along
// from its middle, across].
export const GUN_SPOTS = { 1: [[0, 0]], 2: [[-16, 0], [16, 0]], 4: [[-24, -4.4], [-8, 4.4], [8, -4.4], [24, 4.4]] };
const CARS = {
  flat: { len: 80, h: 8 },
  load: { name: 'flat', len: 80, h: 18 },
  gun: { len: 68, h: 12, guns: 1 },
  guns: { name: 'gun', len: 68, h: 12, guns: 2 },
  flak: { name: 'gun', len: 68, h: 12, guns: 4 },
  box: { len: 80, h: 26 },
  tanker: { len: 76, h: 22 },
  stack: { len: 80, h: 30 },
  carrier: { len: 80, h: 20 },
  crane: { len: 80, h: 12 },
  battle: { len: CFG.CAR_LONG, h: CFG.CAR_ROOF, hx: CFG.CAR_HALF },
};
// Lays groups of cars in turn from `tail`: { cars, from (where each group
// starts, by its name), end (the front of the last car) }. Each car is
// { name, car (its place from the tail), s0, s1, h, hx, guns, side }.
function layTrain(tail, groups) {
  const cars = [], from = {};
  let s = tail;
  for (const [group, list] of Object.entries(groups)) {
    from[group] = s;
    for (const c of list) {
      const kind = typeof c === 'string' ? c.replace(/[<>]/g, '') : null;
      const q = kind ? { ...CARS[kind], name: CARS[kind].name || kind } : { name: c.name, len: c.len, h: c.h };
      if (kind && !CARS[kind]) throw new Error(`there is no car '${kind}'`);
      q.side = kind ? (c.includes('<') ? -1 : 0) + (c.includes('>') ? 1 : 0) + (c.includes('<') && c.includes('>') ? 2 : 0) : 0;
      Object.assign(q, { car: cars.length, s0: s, s1: s + q.len, hx: q.hx || CAR_HALF });
      cars.push(q);
      s = q.s1 + CAR_GAP;
    }
  }
  return { cars, from, end: s - CAR_GAP };
}
const RUNIN = 2000, TAIL = 2400;
const TRAIN_5 = layTrain(TAIL, {
  // The rearguard: the flak car at the very end, gun cars, carriers, and low
  // cars, all flown over.
  tail: ['flak', 'flat', 'gun', 'flat', 'load', 'flat', 'gun', 'flat', 'carrier', 'flat', 'flat', 'gun', 'load', 'flat', 'flat',
    'gun', 'flat', 'load', 'flat', 'carrier', 'flat', 'gun', 'flat', 'load', 'flat', 'flat', 'gun', 'flat'],
  // Tall cars, a slot over them: a side is picked and kept for a stretch.
  freight: ['box', 'box>', 'tanker', 'tanker', 'flat', 'stack', 'stack<', 'box', 'flat', 'carrier', 'tanker', 'tanker>', 'tanker', 'flat',
    'gun', 'box<', 'box', 'stack', 'stack', 'flat', 'crane>', 'flat', 'box', 'box>', 'tanker', 'carrier', 'stack<', 'stack', 'box', 'flat',
    'gun', 'tanker', 'tanker<', 'box', 'flat', 'flat', 'flat', 'flat', 'flat', 'flat'],
  // The battle car, low cars after it, and then guns and drones again.
  battle: ['battle', 'flat', 'flat', 'flat', 'flat', 'flat', 'load', 'guns', 'flat', 'load', 'gun', 'flat', 'carrier', 'load', 'guns', 'load'],
  // What the train is carrying out: machines under covers, gun cars two and
  // three together.
  armour: ['guns', 'gun', 'flat', 'load', 'crane<', 'load', 'flat', 'gun', 'guns', 'flat', 'load', 'load', 'flat', 'carrier', 'load', 'load', 'flat', 'load',
    'guns', 'guns', 'flat', 'load', 'load', 'crane>', 'flat', 'gun', 'guns', 'gun', 'flat', 'load', 'load', 'load', 'flat', 'guns', 'guns', 'load'],
  // In the storm, a turret on every other car, and then the storm's own.
  storm: ['gun', 'box>', 'flat', 'gun', 'tanker<', 'load', 'gun', 'box<', 'flat', 'gun', 'tanker>', 'load', 'gun', 'flat', 'box', 'gun', 'load',
    ...STORM_TRAIN.slice().reverse().map(({ name, len, h }) => ({ name, len, h }))],
});
// The gate is in the storm's wall, where it crosses the line: the front of the
// train is its tender's, at the engine's back, inside the drum.
const GATE_5 = TRAIN_5.end - STORM_TRAIN[0].s1 - STORM.radius;
const BATTLE_5 = TRAIN_5.from.battle, LAG = 700;
const STAGE_5 = {
  number: 5,
  name: 'Sorrel Flats',
  music: 'sorrel',
  brief: 'Catch their train. Work up it to the engine, and stop it.',
  look: 'desert',
  foes: DESERT_FOES,
  seed: 53,
  length: GATE_5 - STORM.lead,

  // look: what the scenery makes of each section. The approach is the ground,
  // as in every stage; from the tail on, the level is the train.
  sections: [
    { from: 0,             kind: 'open',   hw: 30, hh: 14, name: 'The flats',      look: 'flats' },
    { from: 1000,          kind: 'canyon', hw: 15, hh: 11, name: 'The cut',        look: 'cut' },
    { from: RUNIN,         kind: 'open',   hw: 28, hh: 12, name: 'The run-in',     look: 'runin' },
    { from: TAIL,          kind: 'open',   hw: 44, hh: 24, name: 'The tail',       look: 'train' },
    { from: TRAIN_5.from.freight, kind: 'open', hw: 44, hh: 20, name: 'Freight',   look: 'train' },
    { from: BATTLE_5 - 110, kind: 'open',  hw: 44, hh: 24, name: 'The battle car', look: 'train' },
    { from: BATTLE_5 + CFG.CAR_LONG + 110, kind: 'open', hw: 44, hh: 24, name: 'Armour', look: 'train' },
    { from: TRAIN_5.from.storm, kind: 'open', hw: 32, hh: 20, name: 'Into the storm', look: 'storm' },
  ],
  get arena() { return STORM; },

  // How fast the ground goes by under the level, of the train's speed: still on
  // the approach, picking it up over the run-in, and the train's from the tail
  // on (drawing only). The train is drawn LAG short of its place at the start,
  // going away along the line more slowly than the mech, and where it is laid
  // from the run-in on: a fast run and a slow one catch it at the same place.
  ground(s) { return smooth((s - RUNIN) / (TAIL - RUNIN)); },
  lag(s) { return s >= RUNIN ? 0 : LAG * (1 - Math.max(0, s) / RUNIN) ** 2; },
  // Which way the track heads: straight across the flats, a bend one way and
  // back the other through the cut, and straight from there on.
  heading(s) {
    const ease = (a, b) => smooth((s - a) / (b - a));
    return 0.2 * ease(1090, 1300) - 0.4 * ease(1370, 1640) + 0.2 * ease(1700, 1910);
  },
  // Close-set points, so that the floor stays on the sand where the tube grows.
  path() {
    const hh = makeTube(this.sections).tubeHH, STEP = 20, y = (s) => hh(s) + FLOOR_MARGIN;
    const points = [];
    let x = 0, z = 0;
    for (let s = 0; s <= this.length + 900; s += STEP) {
      points.push([x, y(s), z]);
      const dy = y(s + STEP) - y(s), flat = Math.sqrt(STEP * STEP - dy * dy), a = this.heading(s + STEP / 2);
      x += Math.sin(a) * flat; z -= Math.cos(a) * flat;
    }
    return points;
  },

  layout(tools) {
    const { lies, flyerWave, gunship, mines, turret, train, bytrack, say } = tools;
    // --- The flats: rock stacks standing in the sand, off the line.
    const butte = (s, x, r, h) => lies(s - r, 2 * r, x - r, x + r, 0, h, 'butte');
    flyerWave(140, 3);
    butte(330, -16, 6, 42);
    flyerWave(380, 4, 2);
    butte(450, 15, 7, 50);
    butte(560, -10, 4, 34);
    gunship(600, 5, 3);
    butte(660, 19, 6, 38);
    butte(760, -20, 8, 56);
    flyerWave(790, 5, -1);
    butte(860, 10, 4, 30);

    // --- The cut: arches across it to go under or over, spires to weave
    // between, a trestle to go under, turrets on its ledges, mines strung across.
    // Heights are from the canyon's floor; what spans it reaches into its walls.
    const arch = (s, y0, y1) => lies(s, 14, -26, 26, y0, y1, 'arch');
    const spire = (s, x, r = 2.6) => lies(s - r, 2 * r, x - r, x + r, 0, 60, 'spire');
    flyerWave(1040, 3, 1);
    arch(1160, 13, 17.5);
    turret(1230, 'left', 0.3);
    spire(1270, -9); spire(1305, 8); spire(1340, -10); spire(1372, 9); spire(1405, -7);
    turret(1390, 'right', -0.4);
    arch(1470, 8, 12.5);
    flyerWave(1500, 4, 1);
    lies(1580, 10, -26, 26, 17, 40, 'trestle');
    for (const x of [-8, 8]) lies(1583, 4, x - 1, x + 1, 0, 17, 'trestle');
    turret(1650, 'left', 0.5);
    turret(1710, 'right', 0);
    mines(1770, [[-10, -5], [-5, 1], [5, -3], [10, 3], [0, 7]], 9);
    turret(1860, 'left', -0.3, 'repair');
    flyerWave(1900, 4, -1);

    // --- The run-in: nothing stands here. The flak car opens fire.
    gunship(2150, -7, 3);

    // --- The train. Its cars are twice as long as they were first built, so
    // what is laid along it is spread twice as far, with more between.
    train(TRAIN_5.cars);
    // The tail: gunships lift off its flat cars. On the radio: at the last car,
    // and a third of the way up the train.
    say(TAIL + 50, 'last-car');
    say(TAIL + Math.round((TRAIN_5.end - TAIL) / 3), 'tail-to-engine');
    flyerWave(2720, 4, 2);
    gunship(3000, 8, 3);
    flyerWave(3250, 4, 1);
    flyerWave(3500, 4, -1);
    gunship(3850, 6, 4);
    gunship(4100, -8, 3);
    flyerWave(4300, 4, -2);
    flyerWave(4500, 5, 1);
    // Freight: mines hung out beside the tall cars, a power pickup, and a repair
    // before the battle car.
    const F = TRAIN_5.from.freight;
    flyerWave(F + 160, 4, 3);
    mines(F + 520, [[-20, 4], [22, -4], [-18, -8]], 52);
    flyerWave(F + 820, 4, -1);
    gunship(F + 1120, 0, 4, 'power');
    gunship(F + 1500, -8, 3);
    mines(F + 1800, [[20, 6], [-22, 0], [20, -6]], 60);
    flyerWave(F + 2100, 4, 2);
    flyerWave(F + 2500, 5, -1);
    gunship(BATTLE_5 - 600, 6, 3, 'repair');
    // Armour: the things by the track, coming down the train from the moment
    // the battle car is behind (track.js), each met about 500 on at 1.0x and
    // gone past one way only. No two in a row are gone past the same way, so
    // there is no line to hold: under, over, left, right, under on the left,
    // over, right, under on the left, right. About 7 seconds from one to the
    // next at 1.0x, and 4 flat out. Which side a wall can stand on is where
    // the two cranes' jibs are not.
    const A = TRAIN_5.from.armour;
    bytrack(A - 1140, 'gantry');
    bytrack(A - 720, 'bridge');
    bytrack(A - 310, 'tower', 1);
    bytrack(A + 100, 'tower', -1);
    bytrack(A + 510, 'gantry', 1);
    bytrack(A + 900, 'bridge');
    bytrack(A + 1310, 'tower', -1);
    bytrack(A + 1720, 'gantry', 1);
    bytrack(A + 2130, 'tower', -1);
    // With flyers and gunships all the way along it, and two repairs.
    flyerWave(A - 1160, 5, 1);
    gunship(A - 960, 7, 4);
    flyerWave(A - 760, 4, -1);
    gunship(A - 330, -7, 3, 'repair');
    flyerWave(A - 120, 4, 1);
    flyerWave(A + 120, 4, 2);
    gunship(A + 600, -8, 4);
    flyerWave(A + 900, 4, 1);
    flyerWave(A + 1240, 5, 1);
    flyerWave(A + 1500, 4, -2);
    gunship(A + 1800, 8, 3, 'repair');
    gunship(A + 2050, -6, 3);
    flyerWave(A + 2300, 4, -1);
    gunship(A + 2700, -6, 4);
    // Into the storm: the last escorts, and Lantern lost at its edge.
    const S = TRAIN_5.from.storm;
    say(S + 50, 'storm-front');
    flyerWave(S + 240, 4, 1);
    flyerWave(S + 540, 4, 2);
    flyerWave(S + 840, 4, -1);
  },
};

// What stands still on a train, for what goes over it (track.js): each car's
// boxes, a jib, a turret, as { s0, s1, x0, x1, y0, y1 } with y up from the sand.
export function carThings(stage) {
  const floor = (s) => -(stage.tubeHH(s) + FLOOR_MARGIN), r = CFG.TURRET_RADIUS;
  return [
    ...stage.obstacles.filter((o) => o.car !== undefined || o.hold !== undefined).map((o) => {
      const f = floor((o.s0 + o.s1) / 2);
      return { s0: o.s0, s1: o.s1, x0: o.x0, x1: o.x1, y0: o.y0 - f, y1: o.y1 - f };
    }),
    ...stage.spawns.filter((q) => q.type === 'turret').map((q) => {
      const f = floor(q.s);
      return { s0: q.s - r, s1: q.s + r, x0: q.x - r, x1: q.x + r, y0: q.y - r - f, y1: q.y + r - f };
    }),
  ];
}

// What stands on a train, in the path's own terms, for what flies over it
// (sim.js): each car's boxes, a jib, the battle car's hull and the turrets on
// the cars, as { s0, s1, x0, x1, y1 } in order along it, and how long the
// longest is. Null for a stage with no train.
export function trainRoofs(stage) {
  if (!stage.cars.length) return null;
  const r = CFG.TURRET_RADIUS, from = stage.cars[0].s0;
  const boxes = [
    ...stage.obstacles.filter((o) => o.car !== undefined || o.hold !== undefined).map(({ s0, s1, x0, x1, y1 }) => ({ s0, s1, x0, x1, y1 })),
    ...stage.spawns.filter((q) => q.type === 'turret' && q.s >= from).map((q) => ({ s0: q.s - r, s1: q.s + r, x0: q.x - r, x1: q.x + r, y1: q.y + r })),
  ].sort((a, b) => a.s0 - b.s0);
  return { boxes, longest: Math.max(...boxes.map((o) => o.s1 - o.s0)) };
}
// The top of whatever of those stands within s0..s1 and x0..x1, or -Infinity.
export function roofOver(roofs, s0, s1, x0, x1) {
  const list = roofs.boxes, from = s0 - roofs.longest;
  let lo = 0, hi = list.length, top = -Infinity;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].s0 < from) lo = m + 1; else hi = m; }
  for (let i = lo; i < list.length && list[i].s0 <= s1; i++) {
    const o = list[i];
    if (o.s1 >= s0 && o.x1 >= x0 && o.x0 <= x1 && o.y1 > top) top = o.y1;
  }
  return top;
}

// Every stage in the menu, in order. A stage's number is its place here,
// counted from 1. After them, those put together but not in the menu yet
// (COMING): each can be flown with ?stage=<n>, as practice that pays nothing
// (it is built `trial: 'stage'`).
const STAGES = [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5, STAGE_6];
const COMING = [];
export const STAGE_COUNT = STAGES.length;
export const STAGE_LAST = STAGES.length + COMING.length;
export const STAGE_NAMES = STAGES.map((def) => def.name);

// Cover for an arena, as its definition gives it: a list of boxes standing on
// the floor. Each is { s, x, hs, hx, h }: where its middle is, measured from
// the middle of the arena (s away from the gate, x to the right as you come
// in), half its length along s and half its width along x, and how tall it
// is. Leave `h` out and it reaches the roof. `name`, if it has one, is for
// the scenery. `lift`, if it has one, is how far its underside is off the
// floor: something that stands over the ground (the dish's bowl) rather than
// on it.

// `count` square pillars to the roof, in a ring `radius` from the middle, each
// `half` wide either way, the first `turn` degrees round from straight ahead.
function ring(count, radius, half, turn = 0) {
  const cover = [];
  for (let i = 0; i < count; i++) {
    const a = (i * 360 / count + turn) * Math.PI / 180;
    cover.push({ s: Math.cos(a) * radius, x: Math.sin(a) * radius, hs: half, hx: half });
  }
  return cover;
}

// The path is cut off at entryS and carries on dead straight past it, so in the
// arena path coordinates are plain x, y, z: s is "north", x is "east", y is up.
// (An arena in the middle of the path, with a way on, has the path laid
// straight and level across it instead.) Exported so that an arena can be
// built and tried apart from a stage. `length`: where the way in to it ends.
//
// shape: 'drum' (a round wall, a floor and a flat roof at topY) or 'dome' (a
// half ball of the arena's radius standing on the floor, so topY is the crown).
export function makeArena(length, def) {
  const entryS = length + def.lead;    // the gate; scrolling stops here
  const cs = entryS + def.radius, cx = 0;
  const shape = def.shape || 'drum', topY = shape === 'dome' ? def.floorY + def.radius : def.topY;
  return {
    entryS,
    cs, cx, cy: 0,                     // the middle
    radius: def.radius,
    floorY: def.floorY,
    topY,
    shape,
    look: def.look || 'drum',
    boss: def.boss,
    ...(def.duel ? { duel: def.duel } : {}),
    // Solid boxes, in the arena's own coordinates, for everything that meets them.
    cover: def.cover.map((c) => ({
      kind: 'box', s0: cs + c.s - c.hs, s1: cs + c.s + c.hs, x0: cx + c.x - c.hx, x1: cx + c.x + c.hx,
      y0: def.floorY + (c.lift || 0), y1: c.h === undefined ? topY : Math.min(topY, def.floorY + c.h),
      ...(c.name ? { name: c.name } : {}),
      ...(c.heavy ? { heavy: true } : {}),
      ...(c.relay === undefined ? {} : { relay: c.relay }),
      ...(c.rod === undefined ? {} : { rod: c.rod }),
      ...(c.car === undefined ? {} : { car: c.car }),
    })),
    // A floor that is not ground (the storm's sand, going by): nothing lands on it.
    ...(def.sand ? { sand: true } : {}),
    // The whole of a train lying in it, cars outside the wall too: { name, car, s0, s1, hx, h }, in the arena's own coordinates.
    ...(def.train ? { train: def.train.map((c) => ({ ...c, s0: cs + c.s0, s1: cs + c.s1, y0: def.floorY, y1: def.floorY + c.h })) } : {}),
    // The far door, if it has one: in the wall straight across from the gate,
    // where the path goes on (exitS), as wide and as tall as the tube there.
    ...(def.far ? { exitS: cs + def.radius, door: { hw: def.far.hw, hh: def.far.hh } } : {}),
    // Or no door, and the way on is over the far rim once the arena is open
    // (`rim`: the dish's, whose dome goes out): the path goes on from there.
    ...(def.rim ? { exitS: cs + def.radius, rim: true } : {}),
    // What a run picked up here is called: at its gate, or past its way on.
    ...(def.pick ? { pick: { ...def.pick } } : {}),
  };
}

function rng(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Builds stage `number` (counted from 1) from its definition. opts.arena: the
// name of one of ARENAS to end it with in place of its own; opts.path: the
// name of one of PATHS to build instead. What it returns is then marked
// `trial`, 'arena' or 'path'; one put together and not in the menu yet
// (COMING), 'stage'.
export function makeStage(number = 1, opts = {}) {
  if (opts.path !== undefined && !Object.hasOwn(PATHS, opts.path)) throw new RangeError(`there is no path '${opts.path}'`);
  const coming = opts.path === undefined && Number.isInteger(number) && number > STAGES.length;
  const def = opts.path !== undefined ? PATHS[opts.path] : Number.isInteger(number) ? (coming ? COMING[number - STAGES.length - 1] : STAGES[number - 1]) : undefined;
  if (!def) throw new RangeError(`there is no stage ${number}`);
  if (opts.arena !== undefined && !Object.hasOwn(ARENAS, opts.arena)) throw new RangeError(`there is no arena '${opts.arena}'`);
  // Its arenas, in order along the path, each with where its way in ends
  // (`at`). Most stages have one, at the end; stage 6 has two. An arena tried
  // by itself is the one there is.
  const arenaDefs = opts.arena !== undefined ? [{ ...ARENAS[opts.arena], at: def.length }]
    : def.arenas ? def.arenas.map((a) => ({ at: def.length, ...a })) : [{ ...def.arena, at: def.length }];
  const rand = rng(def.seed);
  // Which look the next of a kind takes: the stage's, in turn.
  const foes = def.foes, taken = {};
  const lookOf = (kind) => { const list = foes[kind] || foes.flyer; taken[kind] = (taken[kind] || 0) + 1; return list[(taken[kind] - 1) % list.length]; };

  // Numeric versions of `kind`, so the scenery can ease between kinds too.
  const sections = def.sections.map((sec) => ({
    ...sec,
    open: sec.kind === 'open' ? 1 : 0,
    wall: sec.kind === 'open' ? 0 : 1,
    roof: sec.kind === 'tunnel' ? 1 : 0,
  }));
  const tube = makeTube(sections), { tubeHW, tubeHH } = tube;

  const obstacles = [];
  const spawns = [];

  // Stones fixed to nothing (rockfall.js): what `lay` lays (stones, a stone to
  // be cut, turrets on them, mines, small stones) begins to come down the
  // tube as the mech passes `at`, all of it together at `speed` of BASE_SPEED
  // on top of the level's. Each is laid with s where the mech meets it at the
  // throttle's 1.0, and goes in as far ahead of that as it takes (far()): the
  // middle of a box or a gate, the spot of anything else. A stage has one.
  let rocks = null, field = null;
  const rockfall = (at, speed, lay) => { rocks = { at, speed, spawns: [] }; field = rocks; lay(); field = null; };
  const far = (s) => (field ? field.at + (s - field.at) * (1 + field.speed) : s);
  const into = (s, len) => (field ? far(s + len / 2) - len / 2 : s);
  const ofField = () => (field ? { rockfall: true } : {});

  // The tools a stage's layout is written with. look, on a box or a gate, is
  // what the scenery draws it as; the rules take no notice of it.
  const box = (s, len, x0, x1, y0, y1, look) => { s = into(s, len); obstacles.push({ kind: 'box', s0: s, s1: s + len, x0, x1, y0, y1, ...(look ? { look } : {}), ...ofField() }); };
  // closing: { trigger, time } is a door whose sides come in once the mech
  // passes `trigger`, shut `time` seconds later. With drop: true it is the
  // roof of the gap that comes down to its floor instead.
  // tilt: a gap turned that many radians from upright (a slot cut at a slant).
  const gate = (s, gx, gy, gw, gh, closing, look, tilt) => { s = into(s, 4); obstacles.push({ kind: 'gate', s0: s, s1: s + 4, gx, gy, gw, gh, closing: closing || null, ...(look ? { look } : {}), ...(tilt ? { tilt } : {}), ...ofField() }); };
  // Something the rival cuts open ahead of the mech (companion.js): a gate
  // len deep whose gap is gw0 by gh0 (nothing, for a stone that fills the
  // tube) until it is cut, and gw by gh once the cut has parted.
  const cut = (s, len, gx, gy, gw, gh, look, tilt = 0, gw0 = 0, gh0 = 0) => { s = into(s, len); obstacles.push({
    kind: 'gate', s0: s, s1: s + len, gx, gy, gw, gh, closing: null, look, ...(tilt ? { tilt } : {}), cut: { gw0, gh0 }, ...ofField(),
  }); };
  // A plate across the whole tube at s, with hit points (plate.js): a target
  // fixed to the world, which comes into reach PLATE_FAR before it (or `far`).
  // Flown into while it stands it is a crash, and it breaks.
  const plate = (s, hp, look, far = CFG.PLATE_FAR) => {
    obstacles.push({ kind: 'box', s0: s, s1: s + 4, x0: -60, x1: 60, y0: -40, y1: 40, plate: true, ...(look ? { look } : {}) });
    spawns.push({ at: s - far, type: 'plate', s, hp: Math.round(hp), look });
  };
  // A battery of the broadside (broadside.js), firing across the tube at s on a
  // clock of its own, which starts when the mech passes `lead` short of it.
  // y0, y1: a single beam, a bar across the tube between those heights; left
  // out, a curtain from floor to roof. period: seconds from one firing to the
  // next; on: how long each lasts; phase: seconds into the first count it starts.
  const batteries = [];
  const broadside = (s, o = {}) => batteries.push({
    s, mark: s - (o.lead || 700), period: o.period || 2.4, on: o.on || 0.6, phase: o.phase || 0,
    ...(o.y0 === undefined ? { curtain: true } : { y0: o.y0, y1: o.y1 }),
  });
  // An interceptor: a flyer that comes up from behind, at `side` of the tube.
  const interceptor = (at, side = 1, alt = 0) => spawns.push({
    at, type: 'flyer', look: lookOf('interceptor'), from: 'behind', side, bx: side * (9 + rand() * 4), by: alt, hold: 50 + rand() * 14,
    ax: 3 + rand() * 2, ay: 1.5 + rand() * 2, wx: 0.9 + rand() * 0.6, wy: 1.1 + rand() * 0.7,
    ph: rand() * 6.28, life: 11, fire: CFG.INTERCEPT_FIRE,
  });

  // What lies in the street for a run to get past (run.js), from x0 to x1: low,
  // to jump; over, hanging above it, to slide under; tall, to run round.
  const lies = (s, len, x0, x1, y0, y1, look) => { const f = -(tubeHH(s) + FLOOR_MARGIN); box(s, len, x0, x1, f + y0, f + y1, look); };
  const low = (s, len, x0, x1, look) => lies(s, len, x0, x1, 0, CFG.RUN_LOW, look);
  const over = (s, len, x0, x1, look) => lies(s, len, x0, x1, CFG.RUN_OVER, CFG.RUN_TALL + 1, look);
  const tall = (s, len, x0, x1, look) => lies(s, len, x0, x1, 0, CFG.RUN_TALL, look);

  // Waves are numbered in the order they are laid (a gunship is one): which
  // of them are aimed at the rival beside the mech is by that (sim.js).
  let waves = 0;
  const flyerWave = (at, n, alt = 0) => {
    const wave = waves++, look = lookOf('flyer');
    for (let k = 0; k < n; k++) {
      spawns.push({
        at: at + k * 22, type: 'flyer', look, wave,
        bx: (k - (n - 1) / 2) * 8, by: alt + (k % 2 ? 3 : -2),
        hold: 54 + 14 * (k % 3),
        ax: 4 + rand() * 3, ay: 2 + rand() * 2.5,
        wx: 0.9 + rand() * 0.7, wy: 1.2 + rand() * 0.8,
        ph: rand() * 6.28, life: 11 + rand() * 3,
        fire: 0.8 + rand() * 1.2,
      });
    }
  };
  // A heavy flyer. drop: what it leaves when shot down.
  const gunship = (at, bx, by, drop) => {
    spawns.push({
      at, type: 'gunship', look: lookOf('gunship'), wave: waves++, bx, by, hold: 80, drop,
      ax: 7 + rand() * 3, ay: 2.5 + rand() * 2, wx: 0.45 + rand() * 0.2, wy: 0.6 + rand() * 0.3,
      ph: rand() * 6.28, life: 19, fire: 1.6,
    });
  };
  // Mines hang in the way. Each is [x, y] across the tube at s.
  const mines = (s, spots, gap = 0) => {
    const look = lookOf('mine');         // a field of them is all of one look
    spots.forEach(([x, y], i) => (field ? field.spawns.push({ type: 'mine', look, s: far(s + i * gap), x, y }) : spawns.push({ at: s + i * gap - 420, type: 'mine', look, s: s + i * gap, x, y })));
  };
  // Small stones in the rockfall, which break to the rifle: n of them in a
  // file from s, gap apart as the mech meets them at 1.0, each r across.
  const stones = (s, x, y, n = 1, gap = 14, r = 2) => {
    if (!field) throw new Error('small stones are laid in a rockfall');
    for (let i = 0; i < n; i++) field.spawns.push({ type: 'stone', s: far(s + i * gap), x, y, r });
  };
  // where: 'floor' | 'roof' | 'left' | 'right': the surface it sits on, and
  // which way its base reaches. along: where across that surface, -1..1; or
  // [x, y], for one on something standing in the way (a chunk of the wreck).
  const turret = (s, where, along = 0, drop) => {
    const hw = tubeHW(s), hh = tubeHH(s);
    let x, y;
    if (Array.isArray(along)) [x, y] = along;
    else if (where === 'floor') { x = along * (hw - 2); y = -hh + 0.6; }
    else if (where === 'roof') { x = along * (hw - 2); y = hh - 0.6; }
    else if (where === 'left') { x = -hw + 0.6; y = along * (hh - 2); }
    else { x = hw - 0.6; y = along * (hh - 2); }
    const look = lookOf('turret');
    if (field) field.spawns.push({ type: 'turret', look, s: far(s), x, y, where, drop });
    else spawns.push({ at: s - 420, type: 'turret', look, s, x, y, where, drop });
  };

  // A line of shells laid across the tube once the mech passes `at` (sim.js
  // has the rules). gap: 1 or -1 leaves that side of the tube clear; pair:
  // two lines, one short of where the mech will be and one beyond it. With
  // threat: narrows, its gap does; again: 1 or 2, the guns fire a second time
  // after it, 1 for the first line that gets this as threat grows.
  const barrages = [];
  const barrage = (at, o = {}) => barrages.push({ at, gap: o.gap || 0, pair: !!o.pair, narrows: !!o.narrows, again: o.again || 0 });

  // What stands in the street of a section on foot (lancer.js), from the moment
  // the power goes: a lancer, or a roadblock of them from wall to wall.
  const darkAt = (s) => sections.reduce((from, sec) => (sec.from <= s ? sec.from : from), 0);
  const lancer = (s, x, wall = false) => spawns.push({ at: Math.max(s - 420, darkAt(s)), type: 'lancer', s, x, wall });
  const roadblock = (s) => {
    const n = Math.ceil(2 * (tubeHW(s) + WALL_MARGIN) / CFG.ROADBLOCK_STEP - 0.4);
    for (let i = 0; i < n; i++) lancer(s, (i - (n - 1) / 2) * CFG.ROADBLOCK_STEP, true);
  };
  // What comes down on the street there, on a marked circle (run.js): a 'flyer'
  // or a 'gunship', at x across it, or where the mech is if that is left out.
  const falls = [];
  const fall = (s, x, kind = 'flyer') => falls.push({ s, x, kind });
  // Something that happens once, as the mech passes `at`: the simulation says
  // so in an event of that type, with the rest (a ship going up, ahead).
  const cues = [];
  const cue = (at, type, o = {}) => cues.push({ at, type, ...o });
  // A call on the radio, said as the mech passes `at` (the story: story.js has
  // the words under that id, and comms.js says them). A cue of its own kind:
  // the simulation hands it on like any other and knows nothing more of it.
  const say = (at, id) => cues.push({ at, type: 'say', id });
  // Wreckage coming down the burn behind the mech (burn.js): as the mech passes
  // `at` it starts DEBRIS_BEHIND behind it, filling x0..x1 and y0..y1 across
  // the tube and `len` along it, and overtakes the mech if the mech is slower.
  const debris = [];
  const wreckage = (at, x0, x1, y0, y1, len = 6, look = 'debris') => debris.push({ at, x0, x1, y0, y1, len, look });
  // Something by the track (track.js), fixed to the ground, that comes down the
  // level at the train's speed: as the mech passes `at` it comes in ahead. kind:
  // 'gantry', 'tower' or 'bridge'; side: which side a tower stands on, or a
  // gantry is walled on, 1 the right (0: neither).
  const track = [];
  const bytrack = (at, kind, side = 0) => track.push({ at, kind, side });
  // A fight on the path (held.js): the level is held where the mech comes up on
  // it until its boss is beaten. The battle car (battlecar.js) lies from `at`,
  // its back end, forward along the middle of the tube on its floor: its hull
  // is a box (`hold`: which fight it is part of, `part`: 'hull'), and its
  // weapons are inside it. The level is held HOLD_BEHIND short of it, and the
  // mech fights it from the room beside it on its right (CAR_ROOM), out over
  // the sand and up over its roof, further than the tube goes.
  const holds = [];
  const battlecar = (at) => {
    const index = holds.length, sand = -(tubeHH(at) + FLOOR_MARGIN), roof = sand + CFG.CAR_ROOF, w = CFG.CAR_HALF, [past, near, far, over] = CFG.CAR_ROOM;
    obstacles.push({ kind: 'box', s0: at, s1: at + CFG.CAR_LONG, x0: -w, x1: w, y0: sand, y1: roof, look: 'carhull', hold: index, part: 'hull' });
    holds.push({
      index, s: at - CFG.HOLD_BEHIND, boss: 'battlecar', car: at, sand, roof,
      room: { s0: at - past, s1: at + CFG.CAR_LONG + past, x0: w + near, x1: far, y0: sand + CFG.SAND_HOVER, y1: roof + over },
    });
  };

  // The hangar door (door.js), in a wall of plating across the path at `at`: a
  // fight on the path as the battle car's, but in front of the mech. The mech
  // is kept in a box before the wall (DOOR_BOX: `box`, so the room is the
  // bounds of its middle), facing it, and the level is held DOOR_HOLD short of
  // it. The wall itself is scenery: the box ends short of it, and the tube is
  // through the door by the time the mech goes on.
  const hangar = (at) => {
    const [near, far, hw, hh] = CFG.DOOR_BOX;
    holds.push({
      index: holds.length, s: at - CFG.DOOR_HOLD, boss: 'door', door: at, box: true, face: { s: 1, x: 0 }, cue: 'door',
      room: { s0: at - far, s1: at - near, x0: -hw, x1: hw, y0: -hh, y1: hh },
    });
  };

  // A train (stage 5's), as layTrain lays it: each car a box standing on the
  // floor down the middle of the tube (look 'car', `car`: which of the stage's
  // cars it is), in steps where the floor is not level in the tube under it,
  // as where the tube grows taller over the battle car (the train runs on the
  // sand). What is on a car comes with it: the turrets on a gun car's roof, one
  // on a flank marked so, a crane car's jib out over its side, and the drones a
  // carrier lets go. The battle car is battlecar()'s.
  const cars = [];
  const train = (list) => {
    for (const c of list) {
      cars.push(c);
      if (c.name === 'battle') { battlecar(c.s0); continue; }
      const floor = (s) => -(tubeHH(s) + FLOOR_MARGIN);
      let steep = 0;
      for (let s = c.s0; s < c.s1; s += 1) steep = Math.max(steep, Math.abs(floor(Math.min(s + 1, c.s1)) - floor(s)));
      const steps = Math.max(1, Math.ceil(steep * (c.s1 - c.s0) / 0.25));
      const boxes = [];
      for (let i = 0; i < steps; i++) {
        const a = c.s0 + (c.s1 - c.s0) * i / steps, b = c.s0 + (c.s1 - c.s0) * (i + 1) / steps;
        const f = [a, (a + b) / 2, b].map(floor);
        obstacles.push({ kind: 'box', s0: a, s1: b, x0: -c.hx, x1: c.hx, y0: Math.min(...f), y1: Math.max(...f) + c.h, look: 'car', car: c.car });
        boxes.push(obstacles.at(-1));
      }
      const on = (s) => boxes.find((o) => s >= o.s0 && s <= o.s1), mid = (c.s0 + c.s1) / 2;
      for (const [ds, x] of GUN_SPOTS[c.guns || 0] || []) turret(mid + ds, 'floor', [x, on(mid + ds).y1 + 0.6]);
      if (c.name === 'crane' && c.side) {
        const f = on(mid).y0, out = c.hx + 24;
        obstacles.push({ kind: 'box', s0: mid - 6, s1: mid + 6, x0: c.side > 0 ? 0 : -out, x1: c.side > 0 ? out : 0, y0: f + 18, y1: f + 23, look: 'jib', car: c.car });
      } else if (c.side) {
        for (const side of c.side === 2 ? [-1, 1] : [c.side]) turret(mid, side < 0 ? 'right' : 'left', [side * (c.hx + 0.6), on(mid).y0 + c.h * 0.55]);
      }
      if (c.name === 'carrier') flyerWave(c.s0 - 200, 4, 2);
    }
  };

  def.layout({ box, gate, cut, lies, low, over, tall, flyerWave, gunship, mines, turret, barrage, lancer, roadblock, fall, plate, broadside, interceptor, cue, say, battlecar, hangar, train, bytrack, rockfall, stones, wreckage, rand });
  if (rocks) rocks.spawns.sort((a, b) => a.s - b.s);

  obstacles.sort((a, b) => a.s0 - b.s0);
  spawns.sort((a, b) => a.at - b.at);
  barrages.sort((a, b) => a.at - b.at);
  falls.sort((a, b) => a.s - b.s);
  batteries.sort((a, b) => a.s - b.s);
  cues.sort((a, b) => a.at - b.at);
  track.sort((a, b) => a.at - b.at);
  // How high each thing by the track must be to clear the cars it goes over.
  if (track.length) {
    const things = carThings({ obstacles, spawns, tubeHH });
    for (const t of track) t.h = fitTrack(t, things);
  }

  // An arena with a far door, or a rim, is in the middle of the path, which
  // goes on past it. Past the last, that is the way out, `way` long (a short
  // straight one, for an arena tried by itself), and the stage is clear at the
  // end of it. Past any other, it is the way on to the next arena's gate.
  // What the rival does on the way out is said by distance past the door.
  const arenas = arenaDefs.map((d) => {
    const a = makeArena(d.at, d);
    // Its music: the suite of the stage it is from, and which of its tracks
    // the fight takes, if not the boss's (score.js).
    a.music = d.music || def.music;
    if (d.cue) a.cue = d.cue;
    return a;
  });
  const arena = arenas[0], last = arenas.at(-1);
  // mouth: where the ship ends, and the fire stops (escape.js): the first open
  // section of the way out, or its end.
  const out = last.exitS ? { from: last.exitS, to: last.exitS + (opts.arena === undefined && def.way ? def.way : 600) } : null;
  if (out) out.mouth = opts.arena === undefined ? (sections.find((q) => q.out && q.kind === 'open') || { from: out.to }).from : out.to;
  const escort = out && opts.arena === undefined && def.escort
    ? Object.fromEntries(Object.entries(def.escort).map(([k, v]) => [k, out.from + v])) : null;
  // Where a run lost further on can be picked up (escape.js), in order along
  // the path: past an arena's way on, or at the gate of one the stage comes to
  // from another fight. `arena`: which; `at`: 'out' or 'gate'; `name`: what
  // the result card calls taking it again.
  const places = [];
  arenas.forEach((a, i) => {
    if (a.pick && a.pick.gate && i > 0) places.push({ arena: i, at: 'gate', s: a.entryS, name: a.pick.gate });
    if (a.pick && a.pick.out && a.exitS) places.push({ arena: i, at: 'out', s: a.exitS, name: a.pick.out });
  });

  return {
    number: def.number || number, name: def.name, brief: def.brief, look: def.look, music: def.music,
    foes,                                                   // the looks its enemies have, kind by kind (FOE_LOOKS)
    length: def.length,
    ...(def.sea === undefined ? {} : { sea: def.sea }),     // how high its sea lies, if it has one
    ...(def.above ? { above: (s) => def.above(s) } : {}),   // how far its floor is above the ground there, if not on it
    // How fast the ground goes by under it, of a train's speed, and how far
    // short of its place its train is drawn, with the mech at s (drawing only).
    ...(def.ground ? { ground: (s) => def.ground(s), lag: (s) => def.lag(s) } : {}),
    cars,                                                   // its train, if it has one, as layTrain laid it
    // From where the rival flies its path beside the mech (escape.js), or null.
    companion: opts.arena === undefined && typeof def.companion === 'number' ? def.companion : null,
    acts: opts.arena === undefined && typeof def.companion === 'number' && def.acts ? def.acts : null,
    roofs: trainRoofs({ cars, obstacles, spawns }),         // what stands on it, for what flies over it (sim.js)
    // The first arena, and all of them. A simulation keeps its own copy of the
    // stage whose `arena` is the one it is in or coming to (sim.js).
    arena, arenas, out, escort, places,
    trial: opts.path !== undefined ? 'path' : opts.arena !== undefined ? 'arena' : coming ? 'stage' : false,
    railPoints: def.path(),
    sections, ...tube,
    obstacles, spawns, barrages, falls, batteries, cues, holds, track,
    rockfall: rocks,                                        // its rockfall, if it has one (rockfall.js): { at, speed, spawns }
    burn: def.burn || null,                                 // its burn, if it has one (burn.js): { from, to }
    ending: !!def.ending,                                   // the game ends with it: the last picture (art/ending.js)
    debris: debris.sort((a, b) => a.at - b.at),             // the wreckage coming down behind the mech there
  };
}
