// stages.mjs — the check's rules for every stage in the list (src/stage.js):
// its path (src/rail.js), its data and what the game reads from it. What is
// one stage's own is in a file of its own (stage2.mjs to stage6.mjs).

import { CFG } from '../../src/config.js';
import { makeRail, makeFrame } from '../../src/rail.js';
import { makeStage, PATHS, STAGE_COUNT, STAGE_LAST } from '../../src/stage.js';
import { BOSSES } from '../../src/arena.js';
import { ok, seatOf } from './kit.mjs';

// --- The path ---------------------------------------------------------------
const stage = makeStage();
const rail = makeRail(stage.railPoints, 2, stage.arena.entryS);
{
  ok('the path ends at the arena gate', Math.abs(rail.length - stage.arena.entryS) < 2.01 && stage.arena.entryS > stage.length + 100, `path ${rail.length}, gate ${stage.arena.entryS}`);
  const f = makeFrame(), a = [0, 0, 0], b = [0, 0, 0];
  let worstFrame = 0, worstStep = 0, worstBend = 0;
  const g = makeFrame();
  for (let s = 0; s < stage.length; s += 5) {
    rail.frame(s, f);
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    worstFrame = Math.max(worstFrame, Math.abs(dot(f.t, f.r)), Math.abs(dot(f.t, f.u)), Math.abs(dot(f.r, f.u)),
      Math.abs(Math.hypot(...f.t) - 1), Math.abs(Math.hypot(...f.r) - 1), Math.abs(Math.hypot(...f.u) - 1));
    rail.toWorld(s, 0, 0, a); rail.toWorld(s + 1, 0, 0, b);
    worstStep = Math.max(worstStep, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) - 1));
    // How much the path turns per unit, times the tube's half-width: must be
    // small or path coordinates would fold over themselves on the inside of a bend.
    rail.frame(s + 5, g);
    const bend = Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) / 5;
    worstBend = Math.max(worstBend, bend * (stage.tubeHW(s) + 4));
  }
  ok('path frames are square', worstFrame < 0.02, `off by ${worstFrame.toFixed(4)}`);
  ok('one unit of distance is one unit of world', worstStep < 0.02, `off by ${worstStep.toFixed(4)}`);
  ok('bends are gentle for the tube width', worstBend < 0.15, `bend x half-width ${worstBend.toFixed(3)}`);
}

// --- The stage's data -------------------------------------------------------
{
  let jump = 0;
  for (let s = 0; s < stage.length; s += 1) jump = Math.max(jump, Math.abs(stage.tubeHW(s + 1) - stage.tubeHW(s)), Math.abs(stage.tubeHH(s + 1) - stage.tubeHH(s)));
  ok('tube size changes smoothly', jump < 0.2, `jump of ${jump.toFixed(3)} in one unit`);
  ok('spawns in order', stage.spawns.every((sp, i) => i === 0 || stage.spawns[i - 1].at <= sp.at));
  ok('obstacles in order', stage.obstacles.every((o, i) => i === 0 || stage.obstacles[i - 1].s0 <= o.s0));
  for (const o of stage.obstacles) {
    ok('obstacle inside the stage', o.s0 > 300 && o.s1 < stage.length - 100, `at ${o.s0}`);
    if (o.kind === 'gate') {
      const hw = stage.tubeHW(o.s0), hh = stage.tubeHH(o.s0);
      const roomX = Math.min(o.gx + o.gw, hw) - Math.max(o.gx - o.gw, -hw);
      const roomY = Math.min(o.gy + o.gh, hh) - Math.max(o.gy - o.gh, -hh);
      ok('gate gap fits the mech', roomX > CFG.PLAYER_RADIUS * 2 + 1.5 && roomY > CFG.PLAYER_RADIUS * 2 + 1.5, `gate at ${o.s0}: ${roomX.toFixed(1)} x ${roomY.toFixed(1)}`);
    }
  }
  for (const sp of stage.spawns) {
    if (sp.type !== 'turret') continue;
    ok('turret inside the tube', Math.abs(sp.x) < stage.tubeHW(sp.s) && Math.abs(sp.y) < stage.tubeHH(sp.s), `turret at ${sp.s}`);
    ok('turret not inside an obstacle', !stage.obstacles.some((o) => sp.s > o.s0 - 3 && sp.s < o.s1 + 3 && o.kind === 'box' && sp.x > o.x0 - 2 && sp.x < o.x1 + 2 && sp.y > o.y0 - 2 && sp.y < o.y1 + 2), `turret at ${sp.s}`);
  }
}

// --- The list of stages (src/stage.js) ---------------------------------------
// What must hold for every stage in the list, whatever is in it. The blocks
// around this one fly stage 1.
{
  const data = (st) => JSON.stringify(st);   // leaves out the functions
  const refuses = (n) => { try { makeStage(n); return false; } catch (err) { return err instanceof RangeError; } };
  ok('there is at least one stage', STAGE_COUNT >= 1);
  ok('asking for no stage in particular gives stage 1', stage.number === 1 && data(makeStage()) === data(makeStage(1)));
  ok('a stage that is not in the list is refused', refuses(0) && refuses(STAGE_LAST + 1) && refuses(1.5) && refuses('1'));
  // Stages not in the menu yet (stage 6) are held to the same.
  for (let n = 1; n <= STAGE_LAST; n++) {
    const st = makeStage(n), A = st.arena, Z = st.arenas.at(-1), at = `stage ${n}`;
    ok('a stage knows its number and name', st.number === n && typeof st.name === 'string' && st.name.length > 0, at);
    ok('a stage is built the same every time', data(makeStage(n)) === data(st), at);
    ok('a stage has everything the game reads from it', ['sectionIndex', 'sectionValue', 'tubeHW', 'tubeHH'].every((k) => typeof st[k] === 'function')
      && [st.railPoints, st.sections, st.obstacles, st.spawns, st.places, ...st.arenas.map((a) => a.cover)].every(Array.isArray) && st.length > 0, at);
    // Where the path goes on past the arena's far door (stage 4), the sections
    // of the way out (`out`) come after the rest, and are inside it.
    const way = st.out ? st.out.to : st.length;
    ok('sections start at 0 and run in order, inside the stage', st.sections[0].from === 0
      && st.sections.every((sec, i) => i === 0 || sec.from > st.sections[i - 1].from) && st.sections.at(-1).from <= way
      && st.sections.every((sec) => (sec.out ? !!st.out && sec.from >= st.out.from : sec.from <= st.length)), at);
    ok('a way out begins at the last arena\'s far door and ends past it', !st.out || (Z.exitS === Z.cs + Z.radius && st.out.from === Z.exitS
      && st.out.to > st.out.from + 300 && st.out.mouth > st.out.from && st.out.mouth <= st.out.to && Z.door.hw > 0 && Z.door.hh > 0), at);
    ok('every section has a kind, a size and a name', st.sections.every((sec) => ['open', 'canyon', 'tunnel'].includes(sec.kind)
      && sec.hw > 0 && sec.hh > 0 && sec.name && sec.open + sec.wall === 1 && sec.roof <= sec.wall), at);
    ok('the tube is the stage\'s own', st.sections.every((sec, i) => st.sectionIndex(sec.from) === i)
      && st.tubeHW(0) === st.sections[0].hw && st.tubeHH(0) === st.sections[0].hh && st.sectionValue(0, 'hw') === st.tubeHW(0), at);
    // An arena before the last is in the middle of the path, and is left by a
    // way on (over its far rim: stage 6's dish), before the next is come to.
    ok('the last arena is past the end of the stage, and each is round its middle', Z.entryS > st.length + 100
      && st.arenas.every((a) => a.cs === a.entryS + a.radius && a.topY > a.floorY), at);
    ok('an arena before the last has a way on, and the next is past it', st.arenas.every((a, i) => a === Z
      || (a.exitS === a.cs + a.radius && a.exitS < st.length && st.arenas[i + 1].entryS > a.exitS + 300)), at);
    ok('the path reaches the last arena\'s gate', Math.abs(makeRail(st.railPoints, 2, Z.entryS).length - Z.entryS) < 2.01, at);
    // Its middle is inside: the podium of a building on the plaza's edge stands against the wall, and into it.
    // At the dish the bowl is cover off the floor, as boxes.
    for (const A of st.arenas) ok('cover stands inside the arena, on its floor', A.cover.length > 0 && A.cover.every((p) =>
      Math.hypot((p.s0 + p.s1) / 2 - A.cs, (p.x0 + p.x1) / 2 - A.cx) < A.radius
      && p.kind === 'box' && p.s1 > p.s0 && p.x1 > p.x0 && (p.y0 === A.floorY || (A.duel === 'dish' && p.y0 > A.floorY)) && p.y1 > p.y0 && p.y1 <= A.topY), at);
    for (const A of st.arenas) ok('the arena names a boss there is', typeof A.boss === 'string' && Object.hasOwn(BOSSES, A.boss)
      && typeof BOSSES[A.boss].spawn === 'function' && typeof BOSSES[A.boss].step === 'function', `${at}: ${A.boss}`);
    ok('a stage is not shared between builds', makeStage(n).arena !== A && makeStage(n).sections !== st.sections, at);
  }
}

// --- Every later stage: its path and its data ----------------------------------
// The same rules the two blocks above hold stage 1 to; and every path that has
// no stage yet (PATHS), since it will be one or part of one.
const LATER = [...Array.from({ length: STAGE_LAST - 1 }, (_, i) => [`stage ${i + 2}`, makeStage(i + 2)]), ...Object.keys(PATHS).map((name) => [`?path=${name}`, makeStage(1, { path: name })])];
for (const [at, st] of LATER) {
  const track = makeRail(st.railPoints, 2, st.arenas.at(-1).entryS);
  const f = makeFrame(), g = makeFrame(), a = [0, 0, 0], b = [0, 0, 0];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  let worstFrame = 0, worstStep = 0, worstBend = 0, jump = 0;
  for (let s = 0; s < st.arena.entryS; s += 5) {
    track.frame(s, f); track.frame(s + 5, g);
    worstFrame = Math.max(worstFrame, Math.abs(dot(f.t, f.r)), Math.abs(dot(f.t, f.u)), Math.abs(dot(f.r, f.u)),
      Math.abs(Math.hypot(...f.t) - 1), Math.abs(Math.hypot(...f.r) - 1), Math.abs(Math.hypot(...f.u) - 1));
    track.toWorld(s, 0, 0, a); track.toWorld(s + 1, 0, 0, b);
    worstStep = Math.max(worstStep, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) - 1));
    worstBend = Math.max(worstBend, Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) / 5 * (st.tubeHW(s) + 4));
  }
  for (let s = 0; s < (st.out ? st.out.to : st.length); s += 1) jump = Math.max(jump, Math.abs(st.tubeHW(s + 1) - st.tubeHW(s)), Math.abs(st.tubeHH(s + 1) - st.tubeHH(s)));
  ok('path frames are square', worstFrame < 0.02, `${at}: off by ${worstFrame.toFixed(4)}`);
  ok('one unit of distance is one unit of world', worstStep < 0.02, `${at}: off by ${worstStep.toFixed(4)}`);
  ok('bends are gentle for the tube width', worstBend < 0.15, `${at}: bend x half-width ${worstBend.toFixed(3)}`);
  ok('tube size changes smoothly', jump < 0.2, `${at}: jump of ${jump.toFixed(3)} in one unit`);
  // The arena's coordinates are plain x, y, z only if the path comes in level and straight.
  track.frame(st.arena.entryS - 60, f); track.frame(st.arena.entryS, g);
  ok('the path comes into the arena level and straight', Math.abs(g.t[1]) < 0.01 && Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) < 0.01, `${at}: ${g.t.map((v) => v.toFixed(3))}`);
  ok('spawns, obstacles, barrages and things by the track in order', [st.spawns.map((sp) => sp.at), st.obstacles.map((o) => o.s0), st.barrages.map((q) => q.at), st.track.map((q) => q.at)].every((list) => list.every((v, i) => i === 0 || list[i - 1] <= v)), at);
  for (const o of st.obstacles) {
    // A train's cars (stage 5's) run on through the arena's gate, as far as the
    // arena's own train does: they are the same cars, the cover in the drum.
    const trainEnd = st.arena.train ? Math.max(...st.arena.train.map((c) => c.s1)) : st.arena.entryS;
    ok('obstacle inside the stage', (o.s0 > 300 && o.s1 < (o.car === undefined ? st.length - 100 : trainEnd + 0.01)) || (!!st.out && o.s0 > st.out.from + 100 && o.s1 < st.out.to - 100), `${at}: at ${o.s0}`);
    if (o.kind !== 'gate') continue;
    const hw = st.tubeHW(o.s0), hh = st.tubeHH(o.s0);
    const roomX = Math.min(o.gx + o.gw, hw) - Math.max(o.gx - o.gw, -hw), roomY = Math.min(o.gy + o.gh, hh) - Math.max(o.gy - o.gh, -hh);
    ok('gate gap fits the mech', roomX > CFG.PLAYER_RADIUS * 2 + 1.5 && roomY > CFG.PLAYER_RADIUS * 2 + 1.5, `${at}: gate at ${o.s0}: ${roomX.toFixed(1)} x ${roomY.toFixed(1)}`);
  }
  for (const sp of st.spawns) {
    if (sp.type !== 'turret') continue;
    ok('turret inside the tube', Math.abs(sp.x) < st.tubeHW(sp.s) && Math.abs(sp.y) < st.tubeHH(sp.s), `${at}: turret at ${sp.s}`);
    // One may stand on a face of something in the way (the wreck's chunks), its base against it.
    const on = seatOf(st, sp);
    ok('turret not inside an obstacle', !st.obstacles.some((o) => o !== on && !(on && on.car !== undefined && o.car === on.car) && sp.s > o.s0 - 3 && sp.s < o.s1 + 3 && o.kind === 'box' && sp.x > o.x0 - 2 && sp.x < o.x1 + 2 && sp.y > o.y0 - 2 && sp.y < o.y1 + 2), `${at}: turret at ${sp.s}`);
    // 'left' and 'right' are walls, and 'roof' a roof: there must be one to bolt it to.
    ok('a turret is bolted to something there', !!on || sp.where === 'floor' || (sp.where === 'roof' ? st.sectionValue(sp.s, 'roof') : st.sectionValue(sp.s, 'wall')) === 1, `${at}: ${sp.where} turret at ${sp.s}`);
  }
}
