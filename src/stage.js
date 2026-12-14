// stage.js — the stages, as data. Each stage is one definition in STAGES: its
// name, the path's control points, the tube's cross-section by distance, its
// boss arena, and a layout of obstacles and of what spawns where.
// makeStage(n) builds stage n into the object the rest of the game is handed.
// That object carries the stage's own tube functions (tubeHW, tubeHH,
// sectionIndex, sectionValue): nothing outside this file may assume which
// stage it has. Plain data and math, no three.js.
//
// To add a stage: write a definition like STAGE_1 and put it at the end of
// STAGES. Its place in the list is its number. Its layout is handed the same
// tools as stage 1's (box, gate, flyerWave, gunship, mines, turret) and its
// own seeded rand, so add a tool there when a stage needs a new kind of
// thing. Then run node tools/check.mjs, which builds every stage in the list.

// How far the floor, walls and roof sit outside the flyable tube.
export const FLOOR_MARGIN = 1.5;
export const WALL_MARGIN = 2;

const BLEND = 160;            // distance over which one section's size eases into the next

// --- Stage 1: Station Meridian -------------------------------------------------
const STAGE_1 = {
  name: 'Station Meridian',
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

  layout({ box, gate, flyerWave, gunship, mines, turret, rand }) {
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

// Every stage, in order. A stage's number is its place here, counted from 1.
const STAGES = [STAGE_1];
export const STAGE_COUNT = STAGES.length;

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
  lead: 200, radius: 90, floorY: -8, shape: 'dome', look: 'deck', boss: 'rival',
  cover: [
    { s: 6, x: 54, hs: 20, hx: 8, h: 30, name: 'island' },
    { s: -26, x: -18, hs: 1.2, hx: 9, h: 7, name: 'deflector' },
    { s: 30, x: -34, hs: 1.2, hx: 9, h: 7, name: 'deflector' },
    { s: -8, x: -60, hs: 10, hx: 7, h: 8, name: 'craft' },
  ],
};
export const ARENAS = { deck: DECK };

// Cover for an arena, as its definition gives it: a list of boxes standing on
// the floor. Each is { s, x, hs, hx, h }: where its middle is, measured from
// the middle of the arena (s away from the gate, x to the right as you come
// in), half its length along s and half its width along x, and how tall it
// is. Leave `h` out and it reaches the roof. `name`, if it has one, is for
// the scenery.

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
// Exported so that an arena can be built and tried apart from a stage.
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
    // Solid boxes, in the arena's own coordinates, for everything that meets them.
    cover: def.cover.map((c) => ({
      kind: 'box', s0: cs + c.s - c.hs, s1: cs + c.s + c.hs, x0: cx + c.x - c.hx, x1: cx + c.x + c.hx,
      y0: def.floorY, y1: c.h === undefined ? topY : Math.min(topY, def.floorY + c.h),
      ...(c.name ? { name: c.name } : {}),
    })),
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
// name of one of ARENAS to end it with in place of its own; the stage it
// returns is then marked `trial`.
export function makeStage(number = 1, opts = {}) {
  const def = Number.isInteger(number) ? STAGES[number - 1] : undefined;
  if (!def) throw new RangeError(`there is no stage ${number}`);
  if (opts.arena !== undefined && !Object.hasOwn(ARENAS, opts.arena)) throw new RangeError(`there is no arena '${opts.arena}'`);
  const arenaDef = opts.arena === undefined ? def.arena : ARENAS[opts.arena];
  const rand = rng(def.seed);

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

  // The tools a stage's layout is written with.
  const box = (s, len, x0, x1, y0, y1) => obstacles.push({ kind: 'box', s0: s, s1: s + len, x0, x1, y0, y1 });
  const gate = (s, gx, gy, gw, gh, closing) => obstacles.push({ kind: 'gate', s0: s, s1: s + 4, gx, gy, gw, gh, closing: closing || null });

  const flyerWave = (at, n, alt = 0) => {
    for (let k = 0; k < n; k++) {
      spawns.push({
        at: at + k * 22, type: 'flyer',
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
      at, type: 'gunship', bx, by, hold: 80, drop,
      ax: 7 + rand() * 3, ay: 2.5 + rand() * 2, wx: 0.45 + rand() * 0.2, wy: 0.6 + rand() * 0.3,
      ph: rand() * 6.28, life: 19, fire: 1.6,
    });
  };
  // Mines hang in the way. Each is [x, y] across the tube at s.
  const mines = (s, spots, gap = 0) => {
    spots.forEach(([x, y], i) => spawns.push({ at: s + i * gap - 420, type: 'mine', s: s + i * gap, x, y }));
  };
  // where: 'floor' | 'roof' | 'left' | 'right'; along: position across that surface, -1..1
  const turret = (s, where, along = 0, drop) => {
    const hw = tubeHW(s), hh = tubeHH(s);
    let x, y;
    if (where === 'floor') { x = along * (hw - 2); y = -hh + 0.6; }
    else if (where === 'roof') { x = along * (hw - 2); y = hh - 0.6; }
    else if (where === 'left') { x = -hw + 0.6; y = along * (hh - 2); }
    else { x = hw - 0.6; y = along * (hh - 2); }
    spawns.push({ at: s - 420, type: 'turret', s, x, y, where, drop });
  };

  def.layout({ box, gate, flyerWave, gunship, mines, turret, rand });

  obstacles.sort((a, b) => a.s0 - b.s0);
  spawns.sort((a, b) => a.at - b.at);

  return {
    number, name: def.name,
    length: def.length,
    arena: makeArena(def.length, arenaDef),
    trial: opts.arena !== undefined,
    railPoints: def.path(),
    sections, ...tube,
    obstacles, spawns,
  };
}
