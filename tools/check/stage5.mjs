// stage5.mjs — the check's rules for stage 5 (the train, what stands by the
// track, how it is drawn), and the test pilot's run of it. Its two fights are
// battlecar.mjs and engine.mjs.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeRail, makeFrame } from '../../src/rail.js';
import { makeStage, ARENAS, PATHS, STAGE_COUNT, STAGE_NAMES, FLOOR_MARGIN, carThings } from '../../src/stage.js';
import { TRACK_KINDS, CLEARANCE, WALL, boxesOf, partsOf, wayOf, sweepOf, fitTrack, trackClash, crashes, trackWarning, trainSpeed } from '../../src/track.js';
import { createSim, step } from '../../src/sim.js';
import { pilot } from '../../src/pilot.js';
import { baseParts, threat } from '../../src/parts.js';
import { MOODS } from '../../src/art/mood.js';
import { TIERS } from '../../src/art/quality.js';
import { ok, run, seatOf, clamp, DT, NONE, root } from './kit.mjs';

// --- Stage 5: Sorrel Flats ---------------------------------------------------------
// The approach is the ground, as everywhere; from the tail on, the level is the
// train: its cars down the middle of the tube, what is on them, and the battle
// car in the middle of it. Its two fights have blocks of their own, below.
{
  const flats = makeStage(5), A = flats.arena, cars = flats.cars, [H] = flats.holds, level = threat(5, baseParts());
  const STAGES_ROOFLESS = [1, 2, 3, 4];
  const sec = (name) => flats.sections.find((q) => q.name === name);
  const floor = (s) => -(flats.tubeHH(s) + FLOOR_MARGIN), EPS = 1e-6;
  const track = makeRail(flats.railPoints, 2, A.entryS), w = [0, 0, 0];
  const drawn = readFileSync(path.join(root, 'src/art/desert.js'), 'utf8'), looks = [...new Set(flats.obstacles.map((o) => o.look))];
  ok('stage 5 is the fifth in the menu: the desert, ending in the storm with the engine', !flats.trial && STAGE_NAMES[4] === flats.name && flats.number === 5
    && flats.name === 'Sorrel Flats' && flats.look === 'desert' && A.look === 'storm' && A.boss === 'loco' && A.sand);
  ok('every section of it says what it looks like', flats.sections.every((q) => typeof q.look === 'string'));
  ok('everything in its way is something the desert draws', flats.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());
  let off = 0;
  for (let s = 0; s < A.entryS; s += 5) off = Math.max(off, Math.abs(track.toWorld(s, 0, floor(s), w)[1]));
  // Where the tube grows over the battle car the path tips up, and its floor a little with it.
  ok('its floor is the sand, level all the way to the storm\'s', off < 0.15 && Math.abs(track.toWorld(A.entryS, 0, A.floorY, w)[1]) < 0.05, `off by ${off.toFixed(3)}`);

  // --- The train
  const plain = cars.filter((c) => c.name !== 'battle'), boxes = (c) => flats.obstacles.filter((o) => o.look === 'car' && o.car === c.car);
  ok('the train is its cars end to end down the middle of the tube, from the tail through the gate to the engine', cars.length > 100 && cars[0].s0 === sec('The tail').from
    && Math.abs(cars.at(-1).s1 - (A.cs + CFG.LOCO_AT - CFG.LOCO_HULL[0] - 6)) < EPS && cars.every((c, i) => c.car === i && c.s1 > c.s0 && c.hx > 0 && (i === 0 || Math.abs(c.s0 - cars[i - 1].s1 - 6) < EPS)));
  const theirs = A.train.slice().sort((a, b) => a.s0 - b.s0), mine = cars.slice(-theirs.length);
  ok('...unbroken into the arena\'s: its last cars are the storm\'s own, those outside its gate and those in the drum, and the gate is between two of them', theirs.length >= 4 && mine.every((c, i) => c.name === theirs[i].name
    && Math.abs(c.s0 - theirs[i].s0) < EPS && Math.abs(c.s1 - theirs[i].s1) < EPS && c.h === theirs[i].h && c.hx === theirs[i].hx)
    && theirs.some((c) => c.s1 <= A.entryS) && theirs.some((c) => c.s0 >= A.entryS) && !cars.some((c) => c.s0 < A.entryS && c.s1 > A.entryS));
  ok('each car is solid from end to end, standing on the floor as tall as it is, give or take a little where the tube grows', plain.every((c) => {
    const b = boxes(c);
    return b.length >= 1 && b[0].s0 === c.s0 && Math.abs(b.at(-1).s1 - c.s1) < EPS && b.every((o, i) => o.x0 === -c.hx && o.x1 === c.hx && (i === 0 || o.s0 === b[i - 1].s1)
      && [o.s0, o.s1].every((s) => o.y0 <= floor(s) + EPS && o.y1 >= floor(s) + c.h - EPS && o.y1 < floor(s) + c.h + 0.35));
  }));
  ok('...in one piece where the tube is the same size along it', plain.filter((c) => Math.abs(floor(c.s0) - floor(c.s1)) < EPS && Math.abs(floor((c.s0 + c.s1) / 2) - floor(c.s0)) < EPS).every((c) => boxes(c).length === 1));
  // The train is twice the size it was first built: a car 18 wide, a low one
  // up to 12 high and a tall one over 20.
  ok('the train is twice the size it was first built: a car 18 wide, the tallest 30 high', plain.every((c) => c.hx === 9) && Math.max(...plain.map((c) => c.h)) === 30);
  const tall = plain.filter((c) => c.h > 20), low = plain.filter((c) => c.h <= 12);
  const room = (c) => flats.tubeHH(c.s0) - Math.max(...boxes(c).map((o) => o.y1));
  ok('low cars leave the tube over them; a tall one only a slot, which the mech fits', low.length > 30 && tall.length > 15
    && low.every((c) => room(c) > 24) && tall.every((c) => room(c) > 4 * CFG.PLAYER_RADIUS && room(c) < 22), tall.map((c) => room(c).toFixed(1)).join());
  ok('...and most of the tall ones are in freight', tall.filter((c) => flats.sectionIndex(c.s0) === flats.sections.indexOf(sec('Freight'))).length > tall.length * 0.75);
  const roofs = flats.spawns.filter((sp) => sp.type === 'turret' && sp.where === 'floor' && sp.s > cars[0].s0), flanks = flats.spawns.filter((sp) => sp.type === 'turret' && (sp.where === 'left' || sp.where === 'right') && sp.s > cars[0].s0);
  ok('a gun car has its turrets on its roof, and a car marked so one on its flank', plain.every((c) => roofs.filter((sp) => sp.s > c.s0 && sp.s < c.s1).length === (c.guns || 0))
    && [...roofs, ...flanks].every((sp) => { const o = seatOf(flats, sp); return o && o.look === 'car'; }) && flanks.length === plain.filter((c) => c.side && c.name !== 'crane').length);
  const jibs = flats.obstacles.filter((o) => o.look === 'jib');
  ok('a crane car\'s jib reaches out over one side of it, at a height to go under or over', jibs.length === plain.filter((c) => c.name === 'crane').length && jibs.every((o) => {
    const c = cars[o.car], f = floor(o.s0);
    return o.s0 > c.s0 && o.s1 < c.s1 && (o.x0 === 0 || o.x1 === 0) && Math.max(Math.abs(o.x0), Math.abs(o.x1)) > c.hx + 16 && o.y0 - f > 4 * CFG.PLAYER_RADIUS && flats.tubeHH(o.s0) - o.y1 > 4 * CFG.PLAYER_RADIUS;
  }));
  ok('a carrier car lets drones go as it is come up on', plain.filter((c) => c.name === 'carrier').every((c) => flats.spawns.some((sp) => sp.type === 'flyer' && sp.at < c.s0 && sp.at > c.s0 - 260)));

  // --- What flies keeps over the train (sim.js, overTrain): the cars are twice
  // the size they were first built, and the flyers' and gunships' heights were
  // laid for the smaller ones. Never inside a car, a jib, a turret on one or the
  // battle car, flat out or slowest; and only a stage with a train has roofs.
  const TR = CFG.TURRET_RADIUS, onTrain = [...flats.obstacles.filter((o) => o.car !== undefined || o.hold !== undefined),
    ...flats.spawns.filter((sp) => sp.type === 'turret' && sp.s >= cars[0].s0).map((sp) => ({ s0: sp.s - TR, s1: sp.s + TR, x0: sp.x - TR, x1: sp.x + TR, y0: sp.y - TR, y1: sp.y + TR }))];
  const inTrain = (e) => onTrain.some((o) => {
    const ds = e.s - clamp(e.s, o.s0, o.s1), dx = e.x - clamp(e.x, o.x0, o.x1), dy = e.y - clamp(e.y, o.y0, o.y1);
    return ds * ds + dx * dx + dy * dy < (e.radius - 0.05) ** 2;
  });
  const overTrain = [1, -1].map((throttle) => {
    const sim = createSim(flats, { seed: 3, threat: level, startS: cars[0].s0 - 300 }), seen = { steps: 0, inside: 0, climbed: 0 };
    for (const hh of sim.holds) hh.state = 'won';
    for (let i = 0; i < 400 / DT && sim.state === 'play' && sim.mode === 'path'; i++) {
      sim.player.hull = sim.player.maxHull;
      step(sim, { ...NONE, throttle }, DT);
      sim.events.length = 0;
      for (const e of sim.enemies) if (e.type === 'flyer' || e.type === 'gunship') { seen.steps++; if (inTrain(e)) seen.inside++; if (e.lift > 1) seen.climbed++; }
    }
    return { ...seen, end: sim.player.s };
  });
  ok('the flyers and gunships over the train keep over what stands on it, flat out and slowest', overTrain.every((q) => q.end > A.entryS - 10 && q.steps > 50000 && q.inside === 0 && q.climbed > q.steps * 0.2),
    overTrain.map((q) => `${q.inside} of ${q.steps} inside, ${q.climbed} climbing`).join('; '));
  ok('...and only a stage with a train has anything for them to keep over', flats.roofs && flats.roofs.boxes.length === onTrain.length && STAGES_ROOFLESS.every((n) => makeStage(n).roofs === null));

  // --- The battle car, in the middle of it
  const battle = cars.find((c) => c.name === 'battle'), hull = flats.obstacles.find((o) => o.hold === H.index && o.part === 'hull'), q = H.room;
  ok('the battle car is in the middle of the train, the only fight on the path', flats.holds.length === 1 && H.boss === 'battlecar' && battle && H.car === battle.s0
    && hull.s1 === battle.s1 && battle.car > cars.length * 0.4 && battle.car < cars.length * 0.65 && flats.sectionIndex(H.car) === flats.sections.indexOf(sec('The battle car')));
  ok('...wider and taller than any other car, with the room beside it out on its right, the ground flat under it', battle.hx === CFG.CAR_HALF && plain.every((c) => c.hx < battle.hx && c.h < battle.h)
    && q.x0 > CFG.CAR_HALF && q.s0 < hull.s0 && q.s1 > hull.s1 && [q.s0, (q.s0 + q.s1) / 2, q.s1].every((s) => Math.abs(floor(s) - floor(H.car)) < EPS));
  ok('...with nothing standing in the room', flats.obstacles.every((o) => o.hold === H.index || o.s1 < q.s0 - 5 || o.s0 > q.s1 + 5 || o.x1 < q.x0 - CFG.PLAYER_RADIUS || o.x0 > q.x1 + CFG.PLAYER_RADIUS));
  ok('...and nothing laid to come while the level is held there, to come all at once after', flats.spawns.every((sp) => sp.at < H.s || sp.at > q.s1 + 60));

  // --- The ground going by, and the train on the approach
  const runin = sec('The run-in').from, tail = sec('The tail').from;
  ok('the ground is still on the approach, picks up the train\'s speed over the run-in, and goes by at it from the tail on', flats.ground(0) === 0 && flats.ground(runin) === 0
    && flats.ground(tail) === 1 && flats.ground(A.entryS) === 1 && [runin, runin + 100, runin + 200, runin + 300, tail].every((s, i, l) => i === 0 || flats.ground(s) > flats.ground(l[i - 1])));
  ok('...where nothing stands', flats.obstacles.every((o) => o.s1 < runin - 60 || o.s0 >= tail));
  let lagging = true;
  for (let s = 0; s < runin; s += 10) lagging &&= flats.lag(s) > flats.lag(s + 10) && flats.lag(s) - flats.lag(s + 10) < 10;
  ok('on the approach the train is drawn short of its place, going away along the line slower than the mech', flats.lag(0) > 500 && lagging);
  ok('...and where it is laid from the run-in on, before any of its guns come', [runin, tail, A.entryS].every((s) => flats.lag(s) === 0)
    && flats.spawns.every((sp) => sp.s === undefined || sp.s < tail || sp.at >= runin - 30));
  ok('...and never among what stands on the approach', flats.obstacles.filter((o) => o.s0 < runin).every((o) => o.s1 < tail - flats.lag(0)));
  ok('the cut is a canyon with a bend in it, and the line straight from the run-in on', sec('The cut').kind === 'canyon' && (() => {
    const fa = makeFrame(), fb = makeFrame(), fc = makeFrame();
    track.frame(sec('The cut').from, fa); track.frame(sec('The cut').from + 400, fb); track.frame(runin, fc);
    let straight = true;
    for (let s = runin; s < A.entryS; s += 50) { const f = makeFrame(); track.frame(s, f); straight &&= Math.abs(f.t[0]) < 1e-3 && f.t[2] < -0.99; }
    return Math.abs(fb.t[0] - fa.t[0]) > 0.1 && straight;
  })());

  // --- The things by the track (track.js): fixed to the ground, so they come
  // down the train at its speed on top of the level's, each with a line ahead of it.
  const T5 = flats.track, things = carThings(flats), armour = sec('Armour'), drawnSide = readFileSync(path.join(root, 'src/art/trackside.js'), 'utf8');
  const STAGES_TRACKLESS = [1, 2, 3, 4], R = CFG.PLAYER_RADIUS;
  const kinds = (k) => T5.filter((q) => q.kind === k), ways = T5.map((q) => wayOf(q));
  ok('stage 5 has things by its track in the armour: signal gantries, loading towers on either side, and bridges', kinds('gantry').length >= 2 && kinds('tower').length >= 2
    && kinds('bridge').length >= 1 && new Set(kinds('tower').map((q) => q.side)).size === 2 && T5.every((q) => TRACK_KINDS.includes(q.kind) && q.at >= armour.from && q.at < sec('Into the storm').from)
    && STAGES_TRACKLESS.every((n) => makeStage(n).track.length === 0));
  ok('...each a thing trackside.js draws', TRACK_KINDS.every((k) => drawnSide.includes(`'${k}'`)));
  ok('...none come while the level is held at the battle car, or into the storm\'s fight', T5.every((q) => q.at > H.room.s1 + 60 && sweepOf(q.at, partsOf(q))[1] < A.entryS - 100));
  ok('...each clear of every car, and what is on one, anywhere it goes', T5.every((q) => !trackClash(q, things)), T5.map((q) => { const c = trackClash(q, things); return c ? `${q.kind} at ${q.at}: ${c.s0.toFixed(0)}` : ''; }).filter(Boolean).join());
  ok('...and no higher than that: a gantry\'s boards and a bridge\'s deck just clear the tallest roof they go over, so that a gantry sweeps the roofs', T5.every((q) => q.h === fitTrack(q, things))
    && T5.filter((q) => q.kind !== 'tower').every((q) => Math.abs(partsOf(q)[0].y0 - q.h - CLEARANCE[q.kind]) < EPS) && kinds('gantry').every((q) => partsOf(q)[0].y0 < 26));
  // One way past each, and it is where wayOf() says. Everywhere the mech can be
  // in the tube at the armour, a unit apart, up from the sand: what is clear there.
  const hw = flats.tubeHW(armour.from + 1000) - R, top = 2 * flats.tubeHH(armour.from + 1000) + FLOOR_MARGIN - R, spots = [];
  for (let x = -Math.floor(hw); x <= hw; x++) for (let y = FLOOR_MARGIN + R; y <= top; y++) spots.push([x, y]);
  const misses = (b, [x, y]) => x < b.x0 - R || x > b.x1 + R || y < b.y0 - R || y > b.y1 + R;
  const clear = T5.map((q) => { const parts = partsOf(q); return spots.map((at) => parts.every((b) => misses(b, at))); });
  const inWay = (w, [x, y]) => x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1;
  const deckOf = (q) => partsOf(q).find((b) => b.x0 < 0 && b.x1 > 0).y0;
  // Two gaps are left besides: along the train under what goes over it, where a
  // low car is, and the strip of sand out past a gantry's leg, under its boards too.
  ok('...each gone past the way it says: nothing else beside the train or over it is clear', T5.every((q, i) => spots.every((at, k) => !clear[i][k] || inWay(ways[i], at)
    || (at[1] < deckOf(q) && (Math.abs(at[0]) < WALL || (q.kind === 'gantry' && Math.abs(at[0]) > 39 && Math.sign(at[0]) !== q.side))))));
  ok('...with room for the mech in it, clear of the cars', ways.every((w) => Math.min(w.x1, hw) - Math.max(w.x0, -hw) > 20 * R && Math.min(w.y1, top) - w.y0 > 14 * R) && WALL > Math.max(...plain.map((c) => c.hx)),
    ways.map((w) => `${w.name} ${(Math.min(w.x1, hw) - Math.max(w.x0, -hw)).toFixed(0)} by ${(Math.min(w.y1, top) - w.y0).toFixed(0)}`).join());
  ok('...so that only a bridge is flown over: at the top of the tube, anywhere over the train, everything else is flown into', T5.every((q, i) => (q.kind === 'bridge') === spots.some(([x, y], k) => Math.abs(x) < WALL && y > top - 1 && clear[i][k])));
  // The cars that come by under a line flown straight, from the first of three met to the last.
  const straight3 = T5.slice(2).map((q, i) => { const by = things.filter((c) => c.s1 > T5[i].at + CFG.TRACK_AHEAD * 0.4 && c.s0 < q.at + CFG.TRACK_AHEAD * 0.6);
    return spots.filter((at, k) => clear[i][k] && clear[i + 1][k] && clear[i + 2][k] && by.every((c) => misses({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 }, at))).length; });
  ok('...and no line flown straight is past three of them running, high, low or along the roofs, nor are any two running gone past the same way', straight3.every((n) => n === 0) && ways.every((w, i) => !i || w.name !== ways[i - 1].name) && new Set(ways.map((w) => w.name)).size >= 5,
    `${straight3.join(' ')}: ${ways.map((w) => w.name).join()}`);
  // Time to do it in: from the farthest a mech can be from the way, at its own speed, flat out.
  const flatOut = CFG.BASE_SPEED * (CFG.THROTTLE_MAX + CFG.SAND_SPEED), told0 = CFG.TRACK_LINE / flatOut;
  const far = ways.map((w) => Math.max(w.x0 + R + hw, hw - w.x1 + R, w.y0 + R - FLOOR_MARGIN, top - w.y1 + R) / CFG.MOVE_SPEED);
  ok('...told of in time to get there from anywhere, flat out, with half a second to see it', far.every((t) => told0 > t + 0.5), `${told0.toFixed(1)} s; ${far.map((t) => t.toFixed(1)).join()}`);
  ok('...and one at a time: its line does not reach the mech until the last is behind', T5.every((q, i) => !i || q.at - T5[i - 1].at > CFG.TRACK_LINE * CFG.THROTTLE_MAX / (CFG.THROTTLE_MAX + CFG.SAND_SPEED) + 24), T5.map((q, i) => (i ? (q.at - T5[i - 1].at).toFixed(0) : '')).join(' '));
  // What points the way: the HUD's words and arrow for each, and the lit arrows on the thing.
  const hudJs = readFileSync(path.join(root, 'src/hud.js'), 'utf8'), all = ['low', 'high', 'left', 'right', 'low-left', 'low-right'];
  const words = (name) => hudJs.slice(hudJs.indexOf(`const ${name} = {`), hudJs.indexOf('};', hudJs.indexOf(`const ${name} = {`)));
  ok('...the HUD has words and an arrow for every way, others side-on, and what is drawn has arrows of its own', all.every((w) => new RegExp(`(^|[\\s'])${w}'?: \\['go `, 'm').test(words('WAYS'))) && ['left', 'right', 'low-left', 'low-right'].every((w) => new RegExp(`[\\s']${w}'?: \\['go [^']*(far|near) side`).test(words('WAYS_SIDE')))
    && TRACK_KINDS.every((k) => new RegExp(`\\b${k}: '`).test(words('TRACK'))) && drawnSide.split("t.kind === '").slice(1).every((part) => part.includes('arrow(')));

  // In play: one laid with the mech on the train, at any throttle.
  const lay = (k, inputs, x = 0, y = 0) => {
    const q = T5.find((u) => u.kind === k), sim = createSim(flats, { seed: 1, startS: q.at - 1, noEnemies: true });
    for (const hh of sim.holds) hh.state = 'won';
    const p = sim.player, seen = { warned: null, met: null, hurt: 0, mult: null, vs: new Set() };
    p.x = x; p.y = y;
    for (let i = 0; i < 20 * 120 && sim.state === 'play'; i++) {
      const m = sim.movers[0];
      if (m && seen.warned === null) { const w = trackWarning(sim); if (w) seen.warned = m.s - p.s; }
      if (m && seen.met === null && m.s <= p.s) seen.met = sim.t;
      if (m) seen.vs.add(+m.vs.toFixed(6));
      const h = p.hull;
      step(sim, typeof inputs === 'function' ? inputs(sim) : inputs, DT);
      p.x = x; p.y = y;
      if (sim.movers.length) sim.trackIdx = T5.length;          // this one only
      if (p.hull < h) { seen.hurt++; seen.mult ??= p.mult; }
      sim.events.length = 0;
      if (!sim.movers.length && seen.met !== null) break;
    }
    return { sim, ...seen };
  };
  const g = kinds('gantry')[0], beam = partsOf(g)[0], fg = floor(g.at + 500), mid = fg + (beam.y0 + 48) / 2;
  const slow = lay('gantry', { ...NONE, throttle: -1 }, 16, fg + beam.y0 - 2), fast = lay('gantry', { ...NONE, throttle: 1 }, 16, fg + beam.y0 - 2);
  ok('it comes in ahead as the mech passes where it is laid, and down the train at the train\'s speed whatever the throttle', slow.vs.size === 1 && fast.vs.size === 1
    && [...slow.vs][0] === -trainSpeed(flats, g.at) && [...fast.vs][0] === -CFG.SAND_SPEED * CFG.BASE_SPEED && slow.met > fast.met + 1);
  ok('...and is let go once it is behind', slow.sim.movers.length === 0 && fast.sim.movers.length === 0);
  ok('flying under a gantry\'s boards is clear of it', slow.hurt === 0 && fast.hurt === 0, `${slow.hurt}, ${fast.hurt}`);
  const into = lay('gantry', NONE, 16, mid);
  ok('...and into them is a crash, once, as into anything: down to the slowest', into.hurt === 1 && into.mult === CFG.THROTTLE_MIN, `${into.hurt}`);
  ok('...and as high as the mech can go is into them too', lay('gantry', NONE, 16, 99).hurt === 1 && lay('gantry', NONE, 0, 99).hurt === 1);
  const t1 = kinds('tower')[0], ft = floor(t1.at + 500), b1 = partsOf(kinds('bridge')[0])[0];
  ok('a loading tower is gone round on its open side, and is flown into on the other and over the train', lay('tower', NONE, -t1.side * 24, ft + 28).hurt === 0 && lay('tower', NONE, t1.side * 40, ft + 28).hurt === 1 && lay('tower', NONE, 0, 99).hurt === 1);
  ok('a bridge is gone over, and is flown into beside the train', lay('bridge', NONE, 20, ft + b1.y1 + 4).hurt === 0 && lay('bridge', NONE, 24, ft + 12).hurt === 1 && lay('bridge', NONE, -24, ft + 12).hurt === 1);
  ok('its line reaches the mech TRACK_LINE ahead of it, and the HUD\'s box names it then', Math.abs(slow.warned - CFG.TRACK_LINE) < 3 && Math.abs(fast.warned - CFG.TRACK_LINE) < 3, `${slow.warned}, ${fast.warned}`);
  const told = (() => { const sim = createSim(flats, { seed: 1, startS: g.at - 1, noEnemies: true }); for (const hh of sim.holds) hh.state = 'won';
    while (!sim.movers.length) step(sim, NONE, DT);
    const m = sim.movers[0], p = sim.player; m.s = p.s + 120;
    p.x = 24; p.y = mid; const a = trackWarning(sim); p.y = fg + beam.y0 - 4; const b = trackWarning(sim); return [a, b]; })();
  ok('...saying how long until it is met, which way is past it, and whether the mech is clear of it where it is', told[0]?.way === 'low' && told[0].what === 'gantry' && !told[0].safe && told[1].safe && Math.abs(told[0].t - 120 / (60 + CFG.SAND_SPEED * CFG.BASE_SPEED)) < 0.05);
  const track5 = makeStage(5), once = lay('bridge', { ...NONE, throttle: 0.5 }, 0, 3), twice = lay('bridge', { ...NONE, throttle: 0.5 }, 0, 3);
  ok('...the same every time', once.met === twice.met && once.hurt === twice.hurt && track5.track.every((q, i) => q.h === T5[i].h));
  // The autopilot goes past each the way it is told to, from the armour on, with
  // something to shoot at all the way; and what flies there goes past them too.
  const flown = Array.from({ length: 6 }, (_, i) => {
    const sim = createSim(flats, { seed: i + 1, threat: level, startS: armour.from + 1 }), p = sim.player, gone = new Set(), foes = new Set();
    for (const hh of sim.holds) hh.state = 'won';
    let hit = 0, met = 0, quiet = 0, worst = 0, through = 0, soon = 0;
    for (let k = 0; k < 90 * 120 && sim.state === 'play' && p.s < sec('Into the storm').from; k++) {
      const h = p.hull;
      step(sim, pilot(sim), DT);
      if (p.hull < h && sim.movers.some((m) => crashes(sim, m))) hit++;
      for (const m of sim.movers) if (m.s < p.s && !gone.has(m.id)) { gone.add(m.id); met++; }
      quiet = sim.enemies.some((e) => e.s > p.s && e.s < p.s + 420) ? 0 : quiet + DT; worst = Math.max(worst, quiet);
      for (const e of sim.enemies) foes.add(e);
      if (p.s < armour.from + 700) soon = foes.size;
      const boxes = sim.movers.flatMap((m) => boxesOf(flats, m));
      for (const e of sim.enemies) if ((e.type === 'flyer' || e.type === 'gunship') && boxes.some((b) => e.s > b.s0 && e.s < b.s1 && e.x > b.x0 && e.x < b.x1 && e.y > b.y0 && e.y < b.y1)) through++;
      sim.events.length = 0;
    }
    return { hit, met, worst, through, soon };
  });
  ok('the test pilot gets past the things by the track, touching one at the very most', flown.every((q) => q.hit <= 1 && q.met >= T5.length - 1) && flown.filter((q) => q.hit === 0).length >= 4, flown.map((q) => `${q.met} met, ${q.hit} hit`).join('; '));
  ok('from the battle car on there is always something to shoot at: a dozen of them in the first 700, and never two seconds with none ahead', flown.every((q) => q.soon >= 12 && q.worst < 2), flown.map((q) => `${q.soon}, ${q.worst.toFixed(1)} s`).join('; '));
  ok('the flyers and gunships go past the things by the track as the mech does, and through none', flown.every((q) => q.through === 0), flown.map((q) => q.through).join());

  // --- The skies: their stars are one function (src/art/stars.js), a point on any lens.
  const ownStars = readdirSync(path.join(root, 'src/art')).filter((f) => f.endsWith('.js') && f !== 'stars.js' && /float\s+stars\w*\s*\(/.test(readFileSync(path.join(root, 'src/art', f), 'utf8')));
  ok('no sky has a star function of its own: they are square or a patch on a long lens', ownStars.length === 0, ownStars.join());

  // --- The heat haze (src/art/post.js): as strong as the desert's light says
  // where the mech is, and nothing is drawn so that the haze cannot tell it is near.
  const hazes = Object.fromEntries([...drawn.matchAll(/const (MORNING|DAY|NOON|DIM|STORM) = \{[^\n]*\bhaze: ([\d.]+) \};/g)].map((m) => [m[1], Number(m[2])]));
  ok('every light along the desert says how strong its heat haze is, between none and all', ['MORNING', 'DAY', 'NOON', 'DIM', 'STORM'].every((k) => hazes[k] >= 0 && hazes[k] <= 1), JSON.stringify(hazes));
  ok('...most at noon along the train, some in the morning, and none in the storm', hazes.NOON === 1 && hazes.MORNING > 0 && hazes.MORNING < hazes.DAY && hazes.DAY < hazes.NOON && hazes.STORM === 0);
  const blind = readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js') && /depthTest\s*[:=]\s*false/.test(readFileSync(path.join(root, 'src', f), 'utf8')));
  ok('nothing is drawn without its depth (what goes over everything is ON_TOP in render.js), so the haze leaves what is near still', blind.length === 0, blind.join());
  // A light that grows without end below a shape's foot (exp of minus a
  // varying) overflows the picture where multisampling works a pixel out just
  // past a sliver's edge, and the bloom spreads that one pixel into a black
  // frame (stage 6's dome did, on the way in to the dish). Clamp it first.
  const unbounded = readdirSync(path.join(root, 'src/art')).filter((f) => f.endsWith('.js') && /exp\(\s*-\s*v[A-Z]\w*\.[xyzw]\b/.test(readFileSync(path.join(root, 'src/art', f), 'utf8')));
  ok('no shader\'s light grows without end off the edge of what it is drawn on, to black the picture out', unbounded.length === 0, unbounded.join());

  // --- How the picture is made (src/art/post.js and what it uses)
  const placeLooks = new Set([...Array(STAGE_COUNT).keys()].flatMap((i) => { const st = makeStage(i + 1); return [st.look, st.arena && st.arena.look]; })
    .concat(Object.values(ARENAS).map((a) => a.look), Object.values(PATHS).map((q) => q.look)).filter(Boolean));
  ok('every place says how its light behaves (MOODS in src/art/mood.js)', [...placeLooks].every((l) => MOODS[l]), [...placeLooks].filter((l) => !MOODS[l]).join());
  ok('...and how strongly the mech\'s edges are lit from behind there', Object.values(MOODS).every((m) => m.rim >= 1 && m.rim <= 6), Object.entries(MOODS).filter(([, m]) => !(m.rim >= 1 && m.rim <= 6)).map(([k]) => k).join());
  // The first frame can be stamped before the page read its clock (main.js draws, so it is read as text too).
  ok('a frame\'s time never runs backwards (frame() in src/main.js)', /const dt = Math\.max\(0, Math\.min\(0\.1, \(now - last\) \/ 1000\)\);/.test(readFileSync(path.join(root, 'src/main.js'), 'utf8')));
  // What streams past with speed: read as text, since drift.js draws and so needs three.js.
  const drift = readFileSync(path.join(root, 'src/art/drift.js'), 'utf8'), table = (name) => (drift.match(new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`)) || ['', ''])[1];
  const airKinds = new Set([...table('KINDS').matchAll(/^ {2}(\w+):/gm)].map((m) => m[1])), drifts = Object.fromEntries([...table('DRIFTS').matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
  const airs = new Set([...placeLooks, ...[...Array(STAGE_COUNT).keys()].flatMap((i) => makeStage(i + 1).arenas.map((a) => a.look))]);
  ok('every place says what is in its air and streams past with speed (DRIFTS in src/art/drift.js)', airKinds.size > 0 && [...airs].every((l) => drifts[l]), [...airs].filter((l) => !drifts[l]).join());
  ok('...each a kind there is, and no kind that no place has', Object.values(drifts).every((k) => airKinds.has(k)) && [...airKinds].every((k) => Object.values(drifts).includes(k)), JSON.stringify(drifts));
  const TIER = Object.values(TIERS);
  ok('the air wavers behind the mech\'s thrusters on every tier but the low one', !TIERS.low.waver && TIER.slice(1).every((q) => q.waver === true));
  ok('each tier of the picture (src/art/quality.js) costs more than the last, and may draw smaller to keep up', TIER.length === 4
    && TIER.every((q, i) => q.scale[1] < q.scale[0] && (i === 0 || ['out', 'shadow', 'soft', 'ssr', 'air', 'blur', 'probe', 'bloom'].every((k) => q[k] >= TIER[i - 1][k]))));
  // The passes do these themselves: done by the renderer as well, they are done twice.
  const byItself = ['src/render.js', 'src/gallery.js'].filter((f) => /antialias: true|\.toneMapping =|shadowMap\.enabled = true|setPixelRatio\(/.test(readFileSync(path.join(root, f), 'utf8')));
  ok('the renderer leaves anti-aliasing, tone mapping, shadows and size to the passes', byItself.length === 0, byItself.join());

  // --- Through the gate the train runs on, and the mech comes in as it was:
  // over the cars, it keeps its place; just over a car's roof, too low to clear
  // it, it comes in at the roof; under a roof, in line, it is put out to the side.
  const comeIn = (over) => {
    const q = createSim(flats, { startS: A.entryS - 30, threat: level }), p = q.player;
    p.hull = p.maxHull = 1e9;
    let was = null;
    for (let i = 0; i < 300 && q.mode === 'path'; i++) { Object.assign(p, { x: 0, y: A.floorY + over, vx: 0, vy: 0 }); was = { x: p.x, y: p.y }; step(q, NONE, DT); q.events.length = 0; }
    return { mode: q.mode, x: p.x, dy: p.y - was.y, y: p.y - A.floorY };
  };
  const roof = Math.max(...A.cover.map((o) => o.y1 - A.floorY)), high = comeIn(roof + CFG.ARENA_STAND + 4), skim = comeIn(roof + 1), under = comeIn(roof - 8);
  ok('through the gate a mech over the train comes in where it was', high.mode === 'arena' && Math.abs(high.x) < 0.01 && Math.abs(high.dy) < 0.5, JSON.stringify(high));
  ok('...one just over a car\'s roof comes in at the roof, and one under it out to the side', skim.mode === 'arena' && Math.abs(skim.x) < 0.01 && Math.abs(skim.y - roof - CFG.ARENA_STAND) < 0.5
    && under.mode === 'arena' && Math.abs(under.x) > CFG.CAR_HALF, `${JSON.stringify(skim)} ${JSON.stringify(under)}`);

  // --- The test pilot has to clear it, at the threat a fifth stage brings
  const tries = [1, 2, 3].map((seed) => { const sim = createSim(flats, { seed, threat: level }); run(sim, 900, pilot); return sim; });
  ok('the test pilot clears stage 5: the approach, the train, the battle car and the engine', tries.every((q) => q.state === 'clear'), tries.map((q) => `${q.state} at ${q.player.s.toFixed(0)} hull ${q.player.hull}`).join(', '));
  ok('...shooting things down on the way', tries.every((q) => q.kills >= 60), tries.map((q) => q.kills).join());
  const idle = createSim(flats, { threat: level });
  run(idle, 900, NONE);
  ok('doing nothing does not clear stage 5', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 5 test pilot: ${tries.map((q) => `${q.state}, hull ${q.player.hull}/${CFG.HULL}, ${q.kills} kills, ${q.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${flats.length}`);
}
