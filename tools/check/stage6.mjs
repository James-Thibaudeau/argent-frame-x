// stage6.mjs — the check's rules for stage 6 put together, the test pilot's run
// of it, and what is on its path: the rival beside the mech
// (src/companion.js), the rockfall (src/rockfall.js) and the burn
// (src/burn.js). Its fights are dish.mjs, door.mjs and crab.mjs.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeRail, makeFrame } from '../../src/rail.js';
import { makeStage, PATHS, STAGE_COUNT, STAGE_LAST, STAGE_NAMES, FLOOR_MARGIN } from '../../src/stage.js';
import { createSim, step, gapHalfWidth, inObstacle, spawn, movePlayerShots, reapEnemies } from '../../src/sim.js';
import { companionAct, companionTarget, companionWarning, theMechs } from '../../src/companion.js';
import { stoneWarning } from '../../src/rockfall.js';
import { debrisWarning, heatWarning, scatter as burnScatter } from '../../src/burn.js';
import { BOSSES } from '../../src/arena.js';
import { pilot } from '../../src/pilot.js';
import { dishWarning } from '../../src/dish.js';
import { baseParts, threat, payout } from '../../src/parts.js';
import { ok, run, seatOf, DT, NONE, root } from './kit.mjs';

// --- Stage 6 put together: the dish on the way, the core at the end ---------------
// In the menu, the last stage. The dish is an arena in the middle
// of the path, left over its far rim once its dome is out; the core is at the
// end. A mech lost past the rim, or in the core, can take it up again from the
// lift-off or the core's gate (stage.places, sim.kept, opts.from in escape.js).
{
  const st = makeStage(6), [D, C] = st.arenas, level = threat(6, baseParts());
  ok('stage 6 is in the menu, the last stage, and is no longer practice', STAGE_LAST === 6 && STAGE_COUNT === 6 && STAGE_NAMES[5] === 'Starfall' && st.number === 6 && st.trial === false);
  // The end of the game: once it is clear, the last picture (art/ending.js),
  // in the dish's place, by itself for a while and then with the result over
  // it (main.js). Drawing it reads nothing of the run.
  const ends = Array.from({ length: STAGE_COUNT }, (_, i) => makeStage(i + 1)).filter((q) => q.ending);
  ok('the game ends with stage 6 alone, the last in the menu: once it is clear, the last picture', ends.length === 1 && ends[0].number === STAGE_COUNT && st.ending === true);
  ok('...drawn in its dish\'s place, after the mech has gone out of the core by the way in', st.arenas.some((a) => a.look === 'dish') && st.arenas.at(-1).boss === 'crab' && BOSSES.crab.out === 'gate');
  ok('...and not after a practice of the core, which has no dish', makeStage(1, { arena: 'core' }).ending === false);
  ok('...up by itself for a while before the result, which a press can bring sooner but not at once', CFG.END_SKIP >= 1 && CFG.END_SKIP < CFG.END_CARD && CFG.END_CARD <= 12);
  const endDrawn = readFileSync(path.join(root, 'src/art/ending.js'), 'utf8');
  ok('...its falling stars made up as it is drawn, from a seeded generator, and nothing of the run read', !/Math\.random|\bsim\b/.test(endDrawn) && /seeded\(/.test(endDrawn));
  ok('...its arenas are the dish on the way and the core at the end', st.arenas.length === 2 && st.arena === D && D.duel === 'dish' && D.rim && D.boss === 'rival'
    && C.boss === 'crab' && C.look === 'core' && !C.exitS && !st.out && D.exitS < st.sections.find((q) => q.look === 'seam').from);
  const lift = st.sections.find((q) => q.name === 'Lift-off');
  ok('...the lift-off begins at its far rim, where the rival comes to fly beside', !!lift && lift.from === D.exitS && st.companion === D.exitS);

  // The path stands on end: 60 degrees down from the release to the cloud's
  // floor, level over the plateau and across the station, 60 degrees up from
  // past the rim to the seam, and level along it. Up across the tube is still
  // up in the world, and the path never turns aside.
  {
    const track = makeRail(st.railPoints, 2, C.entryS), f = makeFrame(), w = [0, 0, 0];
    const sec = (name) => st.sections.find((q) => q.name === name), seam = st.sections.find((q) => q.look === 'seam');
    const pitchAt = (s) => Math.asin(track.frame(s, f).t[1]) * 180 / Math.PI;
    const over = (a, b, test) => { for (let s = a; s <= b; s += 5) if (!test(pitchAt(s), s)) return s; return null; };
    const steep = (sign) => (deg) => Math.abs(deg - sign * 60) < 0.5;
    const flat = (deg) => Math.abs(deg) < 0.2;
    const bad = [
      ['down on end', over(0, sec('Cloud').from + 400, steep(-1))],
      ['level from the plateau across the station', over(D.entryS - 300, D.exitS + 30, flat)],
      ['up on end', over(sec('Rockfall').from, seam.from - 420, steep(1))],
      ['level along the seam', over(seam.from, C.entryS, flat)],
    ].filter(([, s]) => s !== null);
    ok('stage 6\'s path stands on end: down through the drop, level across the station, up through the climb, level along the seam', !bad.length,
      bad.map(([what, s]) => `${what} at ${s}: ${pitchAt(s).toFixed(1)} degrees`).join('; '));
    let upMost = 1, aside = 0;
    for (let s = 0; s < C.entryS; s += 5) { track.frame(s, f); upMost = Math.min(upMost, f.u[1]); aside = Math.max(aside, Math.abs(f.t[0]), Math.abs(f.r[1])); }
    ok('...up across the tube is up in the world all along it, and it never turns aside', upMost > 0.49 && aside < 1e-6, `up ${upMost.toFixed(3)}, aside ${aside}`);
    // The plateau is where the drop levels out: the tube's floor is on it
    // over the station, and higher everywhere before and after.
    const floorAt = (s) => track.toWorld(s, 0, -(st.tubeHH(s) + FLOOR_MARGIN), w)[1];
    let low = Infinity;
    for (let s = 0; s < C.entryS; s += 5) if (s < D.entryS - 260 || s > D.exitS) low = Math.min(low, floorAt(s) - D.floorY);
    ok('...the tube\'s floor lies on the plateau over the station, and above it everywhere else', Math.abs(floorAt(D.entryS) - D.floorY) < 0.01 && low > -0.01
      && track.toWorld(0, 0, 0, w)[1] > 2000, `${floorAt(D.entryS).toFixed(2)}; lowest ${low.toFixed(2)}; starts ${w[1].toFixed(0)} up`);
    ok('...the station\'s place draws the pull-out and the lift-off, the sky the rest of the drop and the climb', st.sections.every((q) => (q.from >= sec('Pull-out').from && q.from < sec('Rockfall').from) === (q.look === 'dish')));
  }
  // Everything in its way is something its places draw: the drop and the climb
  // (art/starfall.js, its stones and its banks in files of their own), the
  // plateau (art/dish.js) and the seam (art/rock.js); every part of the way has
  // its light in one of them; and the drop goes through the shield where the
  // place shows it.
  {
    const files = ['starfall', 'dish', 'rock', 'stones', 'stormbank'].map((n) => readFileSync(path.join(root, `src/art/${n}.js`), 'utf8')), drawn = files.join('\n');
    const looks = [...new Set(st.obstacles.map((o) => o.look))];
    ok('stage 6: everything in its way is something its places draw', st.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());
    ok('...and every part of the way is lit by one of them', st.look === 'starfall' && st.sections.every((q) => new RegExp(`\\b${q.look}: \\{ fog`).test(drawn) || (q.look === 'dish' && files[1].includes("look === 'dish'"))),
      st.sections.map((q) => q.look).join());
    const skin = st.cues.filter((c) => c.type === 'shieldskin'), shield = st.sections.find((q) => q.look === 'shield');
    const after = st.sections[st.sections.indexOf(shield) + 1];
    ok('...the drop goes through the shield once, in its stretch, and the place shows it', skin.length === 1 && skin[0].at >= shield.from && skin[0].at < after.from && files[0].includes("'shieldskin'"));
    // It begins in the drop ship's chute (art/dropship.js): bigger than the
    // tube there, so the mech is never outside it, and with nothing laid in it.
    const ship = readFileSync(path.join(root, 'src/art/dropship.js'), 'utf8'), num = (name) => Number((ship.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)) || [])[1]);
    const release = st.sections[0], mouth = num('MOUTH'), inChute = (s) => s < mouth + 10;
    const dir = (i) => { const [a, b] = [st.railPoints[i], st.railPoints[i + 1]], d = [0, 1, 2].map((j) => b[j] - a[j]), l = Math.hypot(...d); return d.map((v) => v / l); };
    const straight = [0, 1, 2].every((j) => Math.abs(dir(0)[j] - dir(Math.ceil((mouth + 40) / 20))[j]) < 1e-9);
    ok('...and begins down the drop ship\'s chute, which the tube fits inside, with nothing laid in it, the clamps letting go as it starts',
      files[0].includes('buildDropship') && num('CW') > release.hw + 2 && num('CH') > release.hh + 2 && num('BACK') < -(8.5 + 6 + 3.5) && mouth > 60 && mouth < release.from + 200
      && !st.obstacles.some((o) => inChute(o.s0)) && !st.spawns.some((q) => inChute(q.at ?? q.s)) && straight
      && st.cues.filter((c) => c.type === 'launch').map((c) => c.at).join() === '0' && readFileSync(path.join(root, 'src/sfx.js'), 'utf8').includes('launch(e, t)'),
      `chute ${num('CW')} x ${num('CH')} to ${mouth}`);
  }
  ok('...a run can be taken up again at the lift-off and at the core\'s gate', JSON.stringify(st.places) === JSON.stringify([
    { arena: 0, at: 'out', s: D.exitS, name: 'the lift-off' }, { arena: 1, at: 'gate', s: C.entryS, name: 'the core' }]), JSON.stringify(st.places));

  // The test pilot flies it all. What it goes through, in order: the mode and
  // the arena it is in, each time either changes.
  const fly = (seed, opts = {}) => {
    const sim = createSim(st, { seed, threat: level, ...opts }), went = [], kept = [];
    let was = '', rim = null, way = null;
    for (let i = 0; i < 700 / DT && sim.state === 'play'; i++) {
      step(sim, pilot(sim), DT);
      for (const e of sim.events) if (e.type === 'outside') rim = { s: sim.player.s, mode: sim.mode, arena: sim.stage.arena, rim: e.rim };
      sim.events.length = 0;
      const now = `${sim.mode === 'held' ? 'held' : sim.mode}:${sim.stage.arena.boss}`;
      if (now !== was) { went.push(now); was = now; }
      const k = sim.kept ? sim.kept.place : -1;
      if (kept.at(-1) !== k) kept.push(k);
      if (!way && sim.mode === 'arena' && !sim.boss && sim.exit && sim.exit.open >= 1) way = dishWarning(sim);
    }
    return { sim, went: went.join(' '), kept: kept.join(), rim, way };
  };
  const tries = [1, 2, 3].map((seed) => fly(seed));
  ok('the test pilot clears stage 6: the dish, over its rim, the seam, the hangar door and the core', tries.every((q) => q.sim.state === 'clear'
    && q.went === 'path:rival arena:rival path:crab held:crab path:crab arena:crab'), tries.map((q) => `${q.sim.state}: ${q.went}`).join('; '));
  ok('...the level is taken up again only once the mech is over the rim, and the core is next', tries.every((q) => q.rim && q.rim.rim && q.rim.mode === 'path' && q.rim.s >= D.exitS && q.rim.arena === C));
  ok('...where it would be taken up again: nowhere before the rim, then the lift-off, then the core', tries.every((q) => q.kept === '-1,0,1'), tries.map((q) => q.kept).join('; '));
  ok('...and once the dome is out the box says the way on is over the far rim', tries.every((q) => q.way && q.way.what === 'out' && q.way.m > 0 && q.way.m <= 2 * D.radius), JSON.stringify(tries.map((q) => q.way)));
  // Neither the way out nor the dish's fall is the player's: from the moment
  // the rival is beaten the mech is flown (flownDish), from wherever it was
  // and facing anywhere, whatever is held. Back, clear of the mount and of
  // where the bowl comes down, to watch; and as the rival takes off, over
  // what the wreck left and out over the rim. Smoothly: it changes its speed
  // and turns only so fast, and once it is going out it does not stop.
  const toEnd = () => {
    const sim = createSim(st, { seed: 2, threat: level });
    for (let i = 0; i < 700 / DT && sim.state === 'play' && !(sim.mode === 'arena' && !sim.boss && sim.leaving); i++) { step(sim, pilot(sim), DT); sim.events.length = 0; }
    return sim;
  };
  // at: from the middle, and how high over the floor (on it, if not given).
  const outFrom = ([ds, dx, dy], face, held) => {
    const sim = toEnd(), p = sim.player, at = sim.t, l = Math.hypot(...face), y = D.floorY + (dy ?? CFG.ARENA_STAND), hull = p.hull;
    Object.assign(p, { s: D.cs + ds, x: D.cx + dx, y, ps: D.cs + ds, px: D.cx + dx, py: y, vs: 0, vx: 0, vy: 0, grounded: dy === undefined, groundY: D.floorY, dashT: 0, boosting: false });
    Object.assign(p.face, { s: face[0] / l, x: face[1] / l });
    let wrong = false, accel = 0, turned = 0, slow = Infinity, goT = null, v = [0, 0, 0], f = Math.atan2(p.face.x, p.face.s), lying = '', open = null;
    const took = [];
    for (let i = 0; i < 30 / DT && sim.state === 'play' && sim.mode === 'arena'; i++) {
      step(sim, held, DT);
      for (const e of sim.events) {
        if (e.type === 'pickup') took.push(e.kind);
        if (e.type === 'dishdown') lying = sim.pickups.map((u) => u.kind).concat(took).sort().join();
        if (e.type === 'foetakeoff') goT = sim.t;
        if (e.type === 'rivalgone') open = sim.t - at;
      }
      sim.events.length = 0;
      if (sim.mode !== 'arena') break;
      if (Math.hypot(p.s - D.cs, p.x - D.cx) > D.radius + 40) wrong = true;
      accel = Math.max(accel, Math.hypot(p.vs - v[0], p.vx - v[1], p.vy - v[2]) / DT);
      v = [p.vs, p.vx, p.vy];
      const g = Math.atan2(p.face.x, p.face.s);
      turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(g - f), Math.cos(g - f))) / DT);
      f = g;
      if (goT !== null && sim.t > goT + 1) slow = Math.min(slow, Math.hypot(p.vs, p.vx));
    }
    return { mode: sim.mode, s: p.s, x: p.x, took: sim.t - at, open, wrong, lost: hull - Math.min(hull, p.hull), accel, turned, slow, lying, picked: took.sort().join() };
  };
  const HELD = { ...NONE, throttle: -1, x: 1, y: -1, fire: true };
  // On the floor at the gate, at the side, by the far rim and across the
  // arena; where the bowl comes down; beyond the mount, under the bowl; on
  // the bowl; and in the air beside it.
  const onBowl = D.cover.find((o) => o.name === 'bowl' && D.cs + 2 > o.s0 && D.cs + 2 < o.s1 && D.cx - 4 > o.x0 && D.cx - 4 < o.x1);
  const [fallS, fallX] = CFG.DISH_FALL_AT;
  const outs = [[[-90, 0], [-1, 0]], [[0, 100], [0, 1]], [[95, -10], [-1, 0]], [[-40, -90], [-0.6, -0.8]], [[fallS, fallX], [1, 0]], [[30, 0], [0, -1]],
    [[2, -4, onBowl.y1 - D.floorY + CFG.ARENA_STAND], [1, 0]], [[60, 30, 40], [1, 0]]].map(([at, face]) => outFrom(at, face, HELD));
  const free = outFrom([-90, 0], [-1, 0], NONE);
  ok('from the moment the rival is beaten the mech is flown, and out over the rim onto the path once the way is open: from anywhere, facing anywhere, whatever is held',
    outs.every((q) => q.mode === 'path' && q.s >= D.exitS && Math.abs(q.x - D.cx) < 4 && q.open !== null && q.took > q.open && q.took < q.open + 6 && !q.wrong)
    && free.s === outs[0].s && free.x === outs[0].x && free.took === outs[0].took,
    outs.map((q) => `${q.mode} at ${(q.s - D.exitS).toFixed(0)} after ${q.took.toFixed(1)}s`).join('; '));
  ok('...the dish coming down costs it nothing: it is clear of the bowl before it lands, wherever it was', outs.every((q) => q.lost === 0), outs.map((q) => q.lost).join());
  ok('...taking on the way what the wreck left lying: the repair on it and the power by it', outs.every((q) => q.lying === 'power,repair' && q.picked === 'power,repair'), outs.map((q) => `${q.lying} -> ${q.picked}`).join('; '));
  ok('...and it is flown smoothly: its speed changes no faster than DISH_OUT_ACCEL, it turns no faster than DISH_OUT_TURN, and once it goes out it does not stop on the way',
    outs.every((q) => q.accel <= CFG.DISH_OUT_ACCEL + 1e-6 && q.turned <= CFG.DISH_OUT_TURN + 1e-6 && q.slow > CFG.ARENA_SPEED * CFG.DISH_OUT_PACE[1] * 0.9)
    && CFG.DISH_OUT_ACCEL < CFG.ARENA_ACCEL / 2,
    outs.map((q) => `${q.accel.toFixed(0)}, ${q.turned.toFixed(2)}, ${q.slow.toFixed(0)}`).join('; '));
  const idle = createSim(st, { threat: level });
  run(idle, 700, NONE);
  ok('doing nothing does not clear stage 6', idle.state === 'dead' && idle.player.s < D.entryS, `${idle.state} at ${idle.player.s.toFixed(0)}`);

  // Taken up again at each place: the same every time, cleared, never paying more than one clear.
  const had = { hull: 3, shield: 0, weapon: 2, score: 5000, salvage: 120, kills: 30 };
  for (const [place, name] of [[0, 'the lift-off'], [1, 'the core']]) {
    const from = { ...had, place }, start = createSim(st, { from, seed: 7, threat: level }), p = start.player;
    ok(`a run taken up at ${name} starts there, with at least half its hull and what it had`, start.picked && start.stage.arena === C && start.kept.place === place
      && p.hull === Math.ceil(CFG.HULL / 2) && start.salvage === had.salvage
      && (place === 0 ? start.mode === 'path' && p.s > D.exitS && p.s < D.exitS + 2 && !!start.escort && !!start.dish && start.dish.fall === 'down'
        : start.mode === 'arena' && !!start.boss && start.boss.kind === 'crab'), `${start.mode} at ${p.s.toFixed(1)}`);
    const a = fly(7, { from, lost: 1 }), b = fly(7, { from, lost: 1 });
    ok('...is the same every time', a.sim.state === b.sim.state && a.sim.t === b.sim.t && a.sim.score === b.sim.score && a.sim.player.hull === b.sim.player.hull);
    ok('...and can be cleared', a.sim.state === 'clear' && a.went.endsWith('arena:crab'), `${a.sim.state}: ${a.went}`);
    const lost = createSim(st, { from, seed: 7, threat: level });
    run(lost, 700, NONE);
    const first = payout(lost, 0), done = payout(a.sim, first.kept);
    ok('...doing nothing from there does not, and the two never pay more than one clear', lost.state === 'dead' && first.kept + done.total <= payout(a.sim, 0).total, `${lost.state}; ${first.kept} + ${done.total}`);
  }
  console.log(`stage 6 test pilot: ${tries.map((q) => `${q.sim.state}, hull ${q.sim.player.hull}/${CFG.HULL}, ${q.sim.kills} kills, ${q.sim.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${st.length}`);
}

// --- The rival beside the mech on stage 6's climb (companion.js) -------------------
// From the far rim it flies beside the mech and fights: its lance at what the
// mech is not shooting (on the lift-off, whatever is on its own line), shots
// that harm and pay the mech nothing, one wave in three aimed at it, the stone
// across the rockfall and the seam's frames cut open ahead of the mech, and
// under the asteroid it rolls over for what comes up from behind.
{
  const st = makeStage(6), [D] = st.arenas, level = threat(6, baseParts()), A = st.acts;
  const from = { place: 0, hull: CFG.HULL, shield: 0, weapon: 2, score: 0, salvage: 0, kills: 0 };
  ok('stage 6 says what the rival does beside the mech: it helps from short of the rockfall, rolls over under the asteroid, and leads along the seam',
    !!A && A.help < st.sections.find((q) => q.look === 'rockfall').from && A.help > D.exitS
    && A.roll[0] > st.sections.find((q) => q.look === 'under').from && A.roll[1] < st.sections.find((q) => q.look === 'seam').from && A.seam < st.sections.find((q) => q.look === 'seam').from
    && !!PATHS.door && makeStage(1, { path: 'door' }).acts && makeStage(1).acts === null && makeStage(6, { arena: 'dish' }).acts === null);

  // What it picks, set out by hand: one enemy on the mech's aim (and its
  // target), one well off it, one on the rival's own line that is near the
  // mech's aim too, and one coming up from behind.
  {
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), p = g.player, r = g.escort;
    Object.assign(p, { x: 0, y: 0 });
    Object.assign(r, { s: p.s + 42, x: 7, y: 1.5, rel: 42 });
    const foe = (ds, x, y, more = {}) => ({ id: g.nextId++, type: 'flyer', hp: 3, radius: CFG.FLYER_RADIUS, s: p.s + ds, x, y, ps: p.s + ds, px: x, py: y, vs: p.speed, vx: 0, vy: 0, flash: 0, ...more });
    const onAim = foe(100, 0, 0), off = foe(90, -14, 8), itsLine = foe(120, 7, 1.5), behind = foe(-60, 4, 2, { from: 'behind', chase: 'up', rel: -60 });
    g.enemies.push(onAim, off, itsLine, behind);
    g.target = onAim;
    ok('the rival\'s lance: on the lift-off whatever is nearest on its own line, the mech\'s target or not', companionTarget(g, r, 'lift') === onAim);
    ok('...after that, the nearest of what the mech is not shooting: not its target, nor anything near its aim', companionTarget(g, r, 'help') === off
      && theMechs(g, onAim) && theMechs(g, itsLine) && !theMechs(g, off));
    p.locks = [off];
    ok('...nor what it has locked', companionTarget(g, r, 'help') === null);
    ok('...and rolled over, what is behind it', companionTarget(g, r, 'roll') === behind);
  }

  // Its shots are real, and what they bring down pays the mech nothing.
  {
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), p = g.player;
    const mk = (y) => ({ id: g.nextId++, type: 'flyer', hp: CFG.FLYER_HP, radius: CFG.FLYER_RADIUS, s: p.s + 30, x: 0, y, ps: p.s + 30, px: 0, py: y, vs: 0, vx: 0, vy: 0, flash: 0, salvage: CFG.SALVAGE.flyer });
    const shot = (e, rival) => ({ s: e.s - 4, x: e.x, y: e.y, ps: e.s - 4, px: e.x, py: e.y, vs: 300, vx: 0, vy: 0, life: 1, dmg: rival ? CFG.COMPANION_DAMAGE : CFG.FLYER_HP, ...(rival ? { rival: true, kind: 'rival' } : {}) });
    const theirs = mk(5), mine = mk(-5);
    g.enemies.push(theirs, mine);
    g.pShots.push(shot(theirs, true), shot(mine, false));
    const was = { score: g.score, salvage: g.salvage, kills: g.kills };
    movePlayerShots(g, 1 / 30, []);
    const ofTheirs = theirs.hp <= 0 && theirs.taken === true && mine.hp <= 0 && mine.taken === false;
    g.score = was.score; g.salvage = was.salvage; g.kills = was.kills;
    g.events.length = 0;
    g.enemies = [theirs];
    reapEnemies(g);
    const kill = g.events.find((e) => e.type === 'kill');
    ok('what the rival\'s lance brings down is its, and pays the mech no score, no salvage and no kill', ofTheirs && g.score === was.score && g.salvage === was.salvage && g.kills === was.kills
      && !g.enemies.includes(theirs) && !!kill && kill.taken === true);
    g.enemies = [mine]; reapEnemies(g);
    ok('...and what the mech\'s brings down still pays', g.kills === was.kills + 1 && g.salvage === was.salvage + CFG.SALVAGE.flyer && g.score > was.score);
  }

  // One wave in three, by the seed, is aimed at it: every three waves laid, one.
  {
    const aimed = (seed, stage) => {
      const g = createSim(stage, { seed, threat: level }), by = new Map();
      for (const sp of stage.spawns) {
        if (sp.wave === undefined) continue;
        spawn(g, sp);
        const e = g.enemies.at(-1);
        if (by.has(sp.wave) && by.get(sp.wave) !== !!e.atRival) return null;
        by.set(sp.wave, !!e.atRival);
      }
      return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    };
    const a = aimed(1, st), b = aimed(2, st), threes = (list) => list && list.every((v, i) => i - (i % 3) + 3 > list.length || list.slice(i - (i % 3), i - (i % 3) + 3).filter(Boolean).length === 1);
    ok('one wave in each three is aimed at the rival beside the mech, which one by the seed', threes(a) && threes(b) && a.join() !== b.join() && a.length > 30, `${a && a.filter(Boolean).length} of ${a && a.length}`);
    ok('...and none where it does not fly beside the mech', aimed(1, makeStage(4)).every((v) => !v));
  }

  // Flown from the lift-off: what it does, and the cuts, at the speeds the mech can go.
  const fly = (seed, how = 'pilot', opts = {}) => {
    const g = createSim(st, { from, seed, threat: level, ...opts }), o = { sim: g, rfire: 0, back: 0, shrug: 0, taken: 0, mine: 0, hurtR: false, listed: false, targeted: false, crashes: [], cuts: [], at: [], rolled: [], through: [], fast: 0, warn: new Set() };
    const cut = g.obstacles.filter((q) => q.cut);
    const reached = new Set();
    for (let i = 0; i < 400 / DT && g.state === 'play' && g.mode !== 'held'; i++) {
      const input = pilot(g);
      if (how === 'fast') { input.throttle = 1; input.dash = g.player.boost > 0.3; input.fire = true; }
      if (how === 'slow') input.throttle = -1;
      step(g, input, DT);
      const p = g.player, r = g.escort;
      o.fast = Math.max(o.fast, p.speed);
      for (const e of g.events) {
        if (e.type === 'rfire') { o.rfire++; if (e.back) o.back++; }
        if (e.type === 'shrug') o.shrug++;
        if (e.type === 'kill') e.taken ? o.taken++ : o.mine++;
        if (e.type === 'hurt' && e.kind === 'crash' && cut.some((q) => p.s > q.s0 - 3 && p.s < q.s1 + 3)) o.crashes.push(Math.round(p.s));
        if (e.type === 'cleave') o.cuts.push({ look: e.look, s: e.s, ahead: e.s - p.s, t: g.t });
        if (e.type === 'throughcut') o.through.push({ look: e.look, after: o.cuts.some((c) => c.look === e.look), past: p.s >= cut.find((q) => q.index === e.index).s1 });
      }
      g.events.length = 0;
      if (r && (r.hp !== 1e9)) o.hurtR = true;
      if (r && g.enemies.includes(r)) o.listed = true;
      if (r && g.target === r) o.targeted = true;
      for (const q of cut) if (!reached.has(q) && p.s >= q.s0) { reached.add(q); o.at.push({ look: q.look, k: q.cut.k }); }
      if (r && !r.job) o.rolled.push([p.s, companionAct(g), r.yaw]);
      const w = companionWarning(g);
      if (w) o.warn.add(w.what);
    }
    return o;
  };
  const tries = [1, 2].map((seed) => fly(seed)), [t1] = tries;
  ok('flown from the lift-off, the rival\'s lance fires and brings things down that pay the mech nothing, and the mech\'s own still pay', tries.every((q) => q.rfire > 20 && q.taken > 5 && q.mine > q.taken && q.sim.kills === q.mine),
    tries.map((q) => `${q.rfire} shots, ${q.taken} its, ${q.mine} the mech's`).join('; '));
  ok('...fire aimed at it stops on it, and it is never hurt, never one of the enemies, and never the mech\'s target', tries.every((q) => q.shrug > 0 && !q.hurtR && !q.listed && !q.targeted));
  ok('...it cuts the stone across the rockfall and the seam\'s frames, each ahead of the mech, and each is open as the mech comes to it',
    tries.every((q) => q.cuts.map((c) => c.look).join() === 'split,girder,girder' && q.cuts.every((c) => c.ahead > 20) && q.at.length === 3 && q.at.every((a) => a.k === 1) && !q.crashes.length),
    tries.map((q) => `${q.cuts.map((c) => `${c.look} ${c.ahead.toFixed(0)} ahead`).join(', ')}; crashes ${q.crashes.join()}`).join(' | '));
  ok('...and the mech through each, past its far side once it is cut, is an event (throughcut)', tries.every((q) => q.through.map((c) => c.look).join() === 'split,girder,girder' && q.through.every((c) => c.after && c.past)),
    tries.map((q) => q.through.map((c) => c.look).join()).join(' | '));
  const backAt = t1.rolled.filter(([, act]) => act === 'roll'), foreAt = t1.rolled.filter(([s, act]) => act !== 'roll' && s > D.exitS + 50);
  ok('...under the asteroid it rolls over to fly backwards and shoots behind, and otherwise faces the way it goes',
    backAt.length > 60 && backAt.filter(([, , yaw]) => yaw > 3).length > backAt.length * 0.7 && t1.back > 2 && foreAt.filter(([, , yaw]) => yaw < 0.2).length > foreAt.length * 0.9,
    `${backAt.length} steps rolled, ${t1.back} shots behind`);
  ok('...and the box says so: the stone and the frames before and after the cut, and what comes from behind', ['split', 'splitCut', 'girder', 'girderCut', 'behind'].every((w) => t1.warn.has(w)), [...t1.warn].join());
  const again = fly(1);
  ok('...the same every time', again.sim.score === t1.sim.score && again.sim.t === t1.sim.t && again.taken === t1.taken && again.rfire === t1.rfire);
  const fast = fly(4, 'fast'), slow = fly(4, 'slow');
  ok('...flat out and boosting, and at the slowest, the cuts are still open as the mech comes to them',
    [fast, slow].every((q) => q.at.length === 3 && q.at.every((a) => a.k === 1) && !q.crashes.length) && fast.fast > CFG.BASE_SPEED * (CFG.THROTTLE_MAX + 0.2),
    `fast ${fast.fast.toFixed(0)}: ${fast.at.map((a) => a.k.toFixed(2))} crashes ${fast.crashes}; slow: ${slow.at.map((a) => a.k.toFixed(2))} crashes ${slow.crashes}`);
  // The stone is shut until the rival's cut: the mech cannot go round it, nor through it before.
  {
    const o = st.obstacles.find((q) => q.look === 'split'), sec = st.sections[st.sectionIndex(o.s0)];
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), q = g.obstacles.find((x) => x.look === 'split');
    let shut = true;
    for (let x = -sec.hw; x <= sec.hw; x += 0.5) for (let y = -sec.hh; y <= sec.hh; y += 0.5) if (!inObstacle(q, (q.s0 + q.s1) / 2, x, y, 0)) shut = false;
    ok('...the stone fills the tube until it is cut, and then it parts on a slant as wide as a way through', shut && o.cut.gw0 === 0 && o.tilt > 0.2 && gapHalfWidth({ ...q, cut: { ...q.cut, k: 1 } }) > CFG.PLAYER_RADIUS * 3);
  }
  console.log(`the rival beside the mech: ${tries.map((q) => `${q.rfire} shots, ${q.taken} brought down (the mech ${q.mine}), ${q.shrug} stopped on it`).join(';  ')};  flat out ${fast.fast.toFixed(0)}, cuts ${fast.cuts.map((c) => `${c.look} ${c.ahead.toFixed(0)} ahead`).join(', ')}`);
}

// --- Stage 6's rockfall (rockfall.js) ---------------------------------------------------
// The stones are fixed to nothing: from short of the rockfall everything laid
// in it comes down the tube together, at a speed of its own on top of the
// level's. Each is laid where the mech meets it at 1.0: faster, it is met
// further on, slower, nearer. Nothing among it meets anything else, ever. The
// small stones break to the rifle, a full charge goes through a file of them,
// and one flown into is a crash. The HUD's box says so once the mech is in
// the way of one whose line has reached it.
{
  const st = makeStage(6), F = st.rockfall, k = CFG.STONE_SPEED, V = k * CFG.BASE_SPEED;
  const rock = st.sections.find((q) => q.look === 'rockfall'), under = st.sections.find((q) => q.look === 'under');
  const inField = st.obstacles.filter((o) => o.rockfall), lo = Math.min(...inField.map((o) => o.s0)), hi = Math.max(...inField.map((o) => o.s1));
  const small = F.spawns.filter((q) => q.type === 'stone'), guns = F.spawns.filter((q) => q.type === 'turret'), mines = F.spawns.filter((q) => q.type === 'mine');
  ok('stage 6 has a rockfall: from short of its stretch, everything in it comes down the tube together at a speed of its own',
    !!F && F.at < rock.from && F.at > st.arenas[0].exitS && F.speed === k && k > 0.3 && k < 0.8 && !makeStage(5).rockfall);
  ok('...the stones in it, big and small, the stone the rival cuts, the guns on stones and mines among them',
    st.obstacles.filter((o) => o.look === 'stone').every((o) => o.rockfall) && inField.some((o) => o.look === 'split')
    && small.length >= 12 && guns.length >= 5 && mines.length >= 4 && F.spawns.every((q) => ['stone', 'turret', 'mine'].includes(q.type)));
  const files = new Map();
  for (const q of small) files.set(`${q.x},${q.y}`, (files.get(`${q.x},${q.y}`) || 0) + 1);
  ok('...the small ones in files along their way, one of them four or more long', [...files.values()].some((n) => n >= 4) && [...files.values()].filter((n) => n >= 2).length >= 4, [...files.values()].join());
  ok('...nothing that stands still lies among it, from where it begins to come down', st.obstacles.every((o) => o.rockfall || o.s1 < F.at || o.s0 > hi));
  ok('...each gun is on a stone of it, against its face', guns.every((q) => { const on = seatOf(st, q); return !!on && on.rockfall && on.look === 'stone'; }));
  // They all move together, so where they are laid is where they are against each other, always.
  const box = (what, s, x, y, r) => ({ what, s0: s - r, s1: s + r, x0: x - r, x1: x + r, y0: y - r, y1: y + r });
  const things = [
    ...inField.map((o) => (o.kind === 'box' ? { what: o.look, s0: o.s0, s1: o.s1, x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1 } : { what: o.look, s0: o.s0, s1: o.s1, x0: -99, x1: 99, y0: -99, y1: 99 })),
    ...small.map((q) => box('small', q.s, q.x, q.y, q.r)), ...mines.map((q) => box('mine', q.s, q.x, q.y, CFG.MINE_RADIUS)),
  ];
  const meet = (a, b, m) => a.s1 + m > b.s0 && b.s1 + m > a.s0 && a.x1 + m > b.x0 && b.x1 + m > a.x0 && a.y1 + m > b.y0 && b.y1 + m > a.y0;
  const clash = [];
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) if (meet(things[i], things[j], 1)) clash.push(`${things[i].what} at ${things[i].s0.toFixed(0)}, ${things[j].what} at ${things[j].s0.toFixed(0)}`);
  ok('...and nothing in it is in anything else of it', !clash.length, clash.join('; '));

  // Still until the mech comes to where it begins; then down the tube at its own speed.
  {
    const g = createSim(st, { startS: F.at - 30, seed: 1, noEnemies: true }), q = g.obstacles.find((o) => o.rockfall && o.look === 'stone'), was = q.s0;
    run(g, 0.3, NONE);
    const before = !g.rockfall.on && q.s0 === was;
    while (!g.rockfall.on) { step(g, NONE, DT); g.events.length = 0; }
    const at = q.s0;
    run(g, 1, NONE);
    ok('...still until the mech comes to where it begins, and then coming down the tube at its own speed', before && Math.abs(at - q.s0 - V) < V * DT * 1.5 && q.vs === -V, `${(at - q.s0).toFixed(2)} in a second`);
    const h = createSim(st, { startS: F.at + 300, seed: 1 });
    step(h, NONE, DT);
    const riding = h.enemies.filter((e) => e.rockfall);
    ok('...a run begun part-way finds it where it would be at 1.0, and what is on it and among it with it', h.rockfall.on && Math.abs(h.rockfall.off - 300 * k - V * DT) < 1e-6
      && riding.length > 10 && riding.every((e) => e.vs === -V && e.s > h.player.s - 12));
  }
  // Flown through at a setting, hands off and unhurt: where the middle of each big stone is met.
  const metAt = (setting) => {
    const g = createSim(st, { startS: F.at - 100, seed: 1, noEnemies: true }), live = g.obstacles.filter((o) => o.rockfall && o.look === 'stone'), met = new Map();
    g.player.throttle = g.player.mult = setting;
    for (let i = 0; i < 120 / DT && g.player.s < under.from + 600; i++) {
      g.player.inv = 1;
      step(g, NONE, DT);
      g.events.length = 0;
      for (const o of live) if (!met.has(o) && g.player.s >= (o.s0 + o.s1) / 2) met.set(o, g.player.s);
    }
    return live.map((o) => ({ index: o.index, s: met.get(o) }));
  };
  const one = metAt(1), fast = metAt(CFG.THROTTLE_MAX), slow = metAt(CFG.THROTTLE_MIN);
  const laid = one.map((m) => { const q = st.obstacles[m.index]; return F.at + ((q.s0 + q.s1) / 2 - F.at) / (1 + k); });
  const worst = Math.max(...one.map((m, i) => Math.abs(m.s - laid[i])));
  ok('...at 1.0 each stone is met where it was laid to be', one.every((m) => m.s !== undefined) && worst < 1, `off by ${worst.toFixed(2)}`);
  ok('...flat out each is met further on, and at the slowest nearer', one.every((m, i) => fast[i].s > m.s + 1 && slow[i].s < m.s - 1));

  // The guns on stones, the mines and the small stones go down with them.
  {
    const g = createSim(st, { startS: F.at - 10, seed: 2, threat: 4 }), pairs = [];
    let ridden = true;
    for (let i = 0; i < 20 / DT && g.state === 'play'; i++) {
      step(g, pilot(g), DT);
      g.events.length = 0;
      if (!pairs.length && g.rockfall.on) {
        for (const e of g.enemies.filter((q) => q.type === 'turret' && q.rockfall)) {
          const o = g.obstacles.find((q) => q.rockfall && q.look === 'stone' && e.s >= q.s0 && e.s <= q.s1);
          pairs.push([e, o, o ? e.s - o.s0 : NaN]);
        }
      }
      for (const [e, o, d] of pairs) if (g.enemies.includes(e) && !(Math.abs(e.s - o.s0 - d) < 1e-6)) ridden = false;
    }
    ok('...the guns on stones go down with them, and the mines and small stones as fast', pairs.length === guns.length && ridden
      && g.enemies.filter((e) => e.rockfall).every((e) => e.vs === -V), `${pairs.length} of ${guns.length}`);
  }

  // By hand, in the rockfall with nothing else about: small stones on the mech's line.
  const lone = (list, x = 0) => {
    const g = createSim(st, { startS: rock.from + 40, seed: 1, noEnemies: true, weapon: 1 });
    step(g, NONE, DT);
    g.obstacles = g.obstacles.filter((o) => !o.rockfall); g.rockfall.list.length = 0;
    g.events.length = 0;
    for (const [ds, r] of list) { spawn(g, { type: 'stone', s: g.player.s + ds, x, y: 0, r }); Object.assign(g.enemies.at(-1), { rockfall: true, vs: -V }); }
    return g;
  };
  const tally = (g, seconds, input) => {
    const o = { broke: 0, into: 0, hurt: 0, charged: 0 };
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      step(g, typeof input === 'function' ? input(g, i) : input, DT);
      for (const e of g.events) {
        if (e.type === 'kill' && e.enemy === 'stone') o.broke++;
        if (e.type === 'stonebreak') { o.into++; o.mult = g.player.mult; }
        if (e.type === 'hurt') o.hurt++;
        if (e.type === 'chargefire') o.charged++;
      }
      g.events.length = 0;
    }
    return o;
  };
  {
    const g = lone([[150, 2]]), w = stoneWarning(g), shot = tally(g, 2.5, { ...NONE, auto: true });
    ok('a small stone on the mech\'s line breaks to the rifle, a long way off', shot.broke === 1 && shot.hurt === 0 && !g.enemies.length && g.salvage === CFG.SALVAGE.stone && g.score > 0, JSON.stringify(shot));
    ok('...and before it does, the box says the mech is in its way, and how long until it is met', !!w && w.what === 'small' && Math.abs(w.t - 148 / (CFG.BASE_SPEED + V)) < 0.05, JSON.stringify(w));
    const aside = lone([[150, 2]], 8);
    ok('...and nothing when the mech is out of its way', stoneWarning(aside) === null && stoneWarning(createSim(st, { startS: F.at - 50, seed: 1 })) === null);
  }
  {
    const g = lone([]);
    tally(g, 2.2, { ...NONE, fire: true });
    const full = g.player.charge >= 1;
    for (const [ds, r] of [[60, 2], [75, 2.2], [90, 1.8], [105, 2]]) { spawn(g, { type: 'stone', s: g.player.s + ds, x: 0, y: 0, r }); Object.assign(g.enemies.at(-1), { rockfall: true, vs: -V }); }
    const shot = tally(g, 1, NONE);
    ok('...and a full charge goes through a file of them', full && shot.charged === 1 && shot.broke === 4 && shot.hurt === 0 && !g.enemies.length, JSON.stringify(shot));
  }
  {
    const g = lone([[40, 2]]), into = tally(g, 1, NONE);
    ok('...one flown into breaks, and it is a crash, as into anything: down to the slowest', into.into === 1 && into.hurt === 1 && g.player.hull === CFG.HULL - 1 && into.mult === CFG.THROTTLE_MIN && !g.enemies.length, JSON.stringify(into));
  }
  {
    const g = lone([]), p = g.player, o = { kind: 'box', s0: p.s + 120, s1: p.s + 130, x0: -5, x1: 5, y0: -5, y1: 5, look: 'stone', rockfall: true, vs: -V };
    g.obstacles.push(o); g.rockfall.list.push(o);
    const w = stoneWarning(g);
    p.x = 9;
    ok('...and of a big one the box says the mech is in its way, until it is out of it', !!w && w.what === 'stone' && w.t > 1 && w.t < 1.5 && stoneWarning(g) === null, JSON.stringify(w));
  }

  // The test pilot through it, from the lift-off: at 1.0, flat out, and at the slowest.
  const through = (seed, how) => {
    const from = { place: 0, hull: CFG.HULL, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 };
    const g = createSim(st, { from, seed, threat: threat(6, baseParts()) }), o = { into: 0, broke: 0, taken: 0, crashed: 0, warned: new Set() };
    for (let i = 0; i < 200 / DT && g.state === 'play' && g.player.s < under.from + 300; i++) {
      const input = pilot(g);
      if (how === 'fast') { input.throttle = 1; input.dash = input.dash || g.player.boost > 0.3; }
      if (how === 'slow') input.throttle = -1;
      step(g, input, DT);
      for (const e of g.events) {
        if (e.type === 'stonebreak') o.into++;
        if (e.type === 'kill' && e.enemy === 'stone') { if (e.taken) o.taken++; else o.broke++; }
        if (e.type === 'hurt' && e.kind === 'crash' && g.obstacles.some((q) => q.rockfall && q.look === 'stone' && inObstacle(q, g.player.s, g.player.x, g.player.y, CFG.PLAYER_RADIUS))) o.crashed++;
      }
      g.events.length = 0;
      const w = stoneWarning(g);
      if (w) o.warned.add(w.what);
    }
    o.state = g.state;
    return o;
  };
  const runs = [through(1), through(2), through(3, 'fast'), through(3, 'slow')];
  ok('the test pilot goes round the big stones and breaks or leaves the small ones, flat out and at the slowest too', runs.every((q) => q.state === 'play' && !q.into && !q.crashed && q.broke >= 6),
    runs.map((q) => `${q.state}: ${q.broke} broken, ${q.taken} by the rival, ${q.into} flown into, ${q.crashed} crashes`).join('; '));
  ok('...and on the way the box says so, of big ones and of small', runs.some((q) => q.warned.has('stone')) && runs.some((q) => q.warned.has('small')));
  console.log(`the rockfall: ${inField.length} things to go round or through, ${small.length} small stones, ${guns.length} guns, ${mines.length} mines; the pilot ${runs.map((q) => `${q.broke}+${q.taken}`).join(', ')} broken (its own + the rival's)`);
}

// --- Stage 6's burn (burn.js) -------------------------------------------------------------
// In the burn speed is heat: above 1.0x it fills, and full costs a hull and
// falls to half. What makes slow dangerous is the wreckage coming down behind
// at 1.15x: flat out nothing catches the mech, at the slowest everything does.
// Shots fired through it scatter a little, by numbers of their own.
{
  const st = makeStage(6), B = st.burn, sec = st.sections.find((q) => q.look === 'burn'), next = st.sections[st.sections.indexOf(sec) + 1];
  ok('stage 6 has a burn, the section of that name, and no other stage has one or anything coming from behind in one',
    !!B && B.from === sec.from && B.to === next.from && [1, 2, 3, 4, 5].every((n) => { const o = makeStage(n); return !o.burn && !o.debris.length; }));
  const D = st.debris, r = CFG.PLAYER_RADIUS + 1;
  ok('...its wreckage is laid in it, one piece at a time, each leaving a way past it',
    D.length >= 6 && D.every((d, i) => d.at >= B.from && d.at < B.to - 60 && (!i || d.at - D[i - 1].at >= 80)
      && (d.x0 + st.tubeHW(d.at) > 2 * r || st.tubeHW(d.at) - d.x1 > 2 * r || d.y0 + st.tubeHH(d.at) > 2 * r || st.tubeHH(d.at) - d.y1 > 2 * r)));
  ok('...and it comes faster than the level at 1.0 and slower than it flat out, from behind the camera',
    CFG.DEBRIS_SPEED > 1 && CFG.DEBRIS_SPEED < CFG.THROTTLE_MAX && CFG.DEBRIS_BEHIND > 30 && CFG.DEBRIS_LINE > CFG.DEBRIS_BEHIND);

  // Held at a setting through the burn, hands off and unhurt by anything but
  // the heat and the wreckage, in the middle of the tube.
  const through = (setting, o = {}) => {
    const g = createSim(st, { startS: B.from - 60, seed: 3, noEnemies: true });
    g.player.throttle = g.player.mult = setting;
    const out = { heat: 0, hit: 0, first: -1, passed: new Set(), warned: 0, late: 0, max: 0, left: -1, g };
    let warnT = -1, t = 0;
    for (let i = 0; i < 80 / DT && g.state === 'play' && g.player.s < B.to + 500; i++, t += DT) {
      const input = o.pilot ? pilot(g) : { ...NONE };
      input.throttle = 0; g.player.throttle = setting;
      if (o.boost) input.dash = true;
      step(g, input, DT);
      for (const e of g.events) {
        if (e.type === 'overheat') { out.heat++; if (out.first < 0) out.first = t; }
        if (e.type === 'debrishit') { out.hit++; if (warnT < 0 || t - warnT < 0.8) out.late++; }
      }
      g.events.length = 0;
      if (debrisWarning(g)) { out.warned++; if (warnT < 0) warnT = t; } else warnT = -1;
      out.max = Math.max(out.max, g.player.heat);
      for (const q of g.debris) if (q.s0 > g.player.s) out.passed.add(q.id);
      if (g.player.s > B.to + 400 && out.left < 0) out.left = g.debris.filter((q) => q.s0 < g.player.s).length;
    }
    out.state = g.state; out.heatEnd = g.player.heat;
    return out;
  };
  const fast = through(CFG.THROTTLE_MAX), even = through(1), slow = through(CFG.THROTTLE_MIN), boost = through(CFG.THROTTLE_MAX, { boost: true });
  const into = B.from - 60;   // where the runs begin: the time to the first toll counts from the burn
  const t60 = (B.from - into) / (CFG.THROTTLE_MAX * CFG.BASE_SPEED);
  ok('heat costs a mech held flat out through the burn and not one held at 1.0x', fast.heat >= 2 && even.heat === 0 && even.max < 0.05 && slow.max === 0,
    `flat out ${fast.heat} tolls, 1.0x ${even.heat} (most ${even.max.toFixed(2)}), slowest most ${slow.max.toFixed(2)}`);
  // A boost lasts less than it takes to fill: how fast it rises in one, inside the burn.
  const boosted = (() => {
    const g = createSim(st, { startS: B.from + 100, seed: 3, noEnemies: true });
    g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    let h0 = 0;
    for (let i = 0; i < 1.5 / DT; i++) { if (i === Math.round(0.5 / DT)) h0 = g.player.heat; step(g, { ...NONE, dash: true }, DT); g.events.length = 0; }
    return (g.player.heat - h0) / 1;
  })();
  ok('...flat out it is full in about six seconds, and a boost fills it about twice as fast (three seconds)', Math.abs(fast.first - t60 - 6) < 0.8 && Math.abs(1 / boosted - 3.25) < 0.6,
    `${(fast.first - t60).toFixed(1)} s, boosting ${(1 / boosted).toFixed(1)} s`);
  ok('...and once out of the burn it cools', fast.heatEnd === 0);
  {
    const g = createSim(st, { startS: B.from + 10, seed: 1, noEnemies: true });
    g.player.shield = g.player.shieldMax = 1; g.player.heat = 0.999; g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    const shield = g.player.shield, hull = g.player.hull;
    step(g, NONE, DT);
    const took = g.player.shield === shield - 1 && g.player.hull === hull && g.player.heat === CFG.HEAT_TOLL;
    g.player.shield = g.player.shieldMax = 0; g.player.heat = 0.999; g.player.inv = 0;
    step(g, NONE, DT);
    ok('...full, it takes the shield\'s charge first, then a hull, and falls to half', took && g.player.hull === hull - 1 && CFG.HEAT_TOLL === 0.5);
    g.player.heat = 0.8; g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    step(g, NONE, DT);
    const warn = heatWarning(g);
    g.player.throttle = g.player.mult = 1;
    step(g, NONE, DT);
    ok('...and the box says so as it nears full while it is still rising', !!warn && warn.what === 'heat' && warn.t > 0 && !heatWarning(g));
  }
  ok('flat out the wreckage never catches the mech; at the slowest every piece does', fast.hit === 0 && fast.passed.size === 0 && slow.passed.size === D.length,
    `flat out ${fast.passed.size} came by, at the slowest ${slow.passed.size} of ${D.length}`);
  ok('...held in the middle at the slowest, what comes across the middle hits it, and the box said so first', slow.hit >= 2 && slow.late === 0 && slow.warned > 0,
    `${slow.hit} hits, ${slow.late} without a second's warning`);
  ok('...and what has not caught the mech by the end of the burn is gone', [fast, even, slow].every((q) => q.left === 0), [fast, even, slow].map((q) => q.left).join());
  const flown = [CFG.THROTTLE_MIN, 0.8, 1].map((s) => through(s, { pilot: true }));
  ok('the test pilot lets the wreckage by, at the slowest and at 1.0', flown.every((q) => q.hit === 0 && q.state === 'play' && q.passed.size >= 4),
    flown.map((q) => `${q.hit} hits, ${q.passed.size} came by`).join('; '));
  {
    const a = through(CFG.THROTTLE_MIN), b = createSim(st, { startS: B.from + 450, seed: 3, noEnemies: true });
    ok('...the same every time, and a run begun part-way begins none it has passed', a.hit === slow.hit && a.passed.size === slow.passed.size
      && b.debrisIdx === D.filter((d) => d.at < B.from + 450).length);
  }

  // The scatter: in the burn, off the line by a little; out of it, on it.
  {
    // Every shot the mech fires in two seconds, as it leaves the gun.
    const shots = (startS) => {
      const g = createSim(st, { startS, seed: 4, noEnemies: true }), seen = new Map();
      for (let i = 0; i < 2 / DT; i++) {
        step(g, { ...NONE, fire: i % 16 < 8 }, DT); g.events.length = 0;      // tapped: held, it charges
        for (const sh of g.pShots) if (!seen.has(sh)) seen.set(sh, Math.hypot(sh.vx, sh.vy) / Math.abs(sh.vs - g.player.speed));
      }
      return [...seen.values()];
    };
    const inB = shots(B.from + 200), outB = shots(B.to + 300), most = Math.max(...inB);
    ok('shots fired in the burn are thrown a little off their line, and out of it they are not', inB.length > 3 && inB.every((off) => off > 0) && most <= CFG.BURN_SCATTER + 1e-9
      && outB.length > 3 && outB.every((off) => off === 0), `${inB.length} and ${outB.length} shots, at most ${most.toFixed(3)}`);
    const a = createSim(st, { startS: B.from + 200, seed: 4 }), b = createSim(st, { startS: B.from + 200, seed: 4 });
    for (let i = 0; i < 50; i++) burnScatter(a, { vs: 200, vx: 0, vy: 0 }, B.from + 200);
    ok('...by numbers of their own, which move nothing else the seed decides', a.rand() === b.rand() && a.scattered === 50);
  }
  console.log(`the burn: flat out ${fast.heat} tolls of heat and none of ${D.length} pieces of wreckage come by; at the slowest ${slow.passed.size} come by and ${slow.hit} hit a mech held in the middle; the pilot ${flown.map((q) => q.hit).join('/')} hits`);
}
