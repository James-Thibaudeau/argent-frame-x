// check.mjs — headless checks. No browser, no dependencies:  node tools/check.mjs
// Syntax of every source file, the path's geometry, the stage's data, and the
// simulation's rules (throttle, bounds, the blast door, a test pilot that has
// to clear the stage), and what the controls are called on each device.

import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { CFG } from '../src/config.js';
import { makeRail, makeFrame } from '../src/rail.js';
import { makeStage } from '../src/stage.js';
import { createSim, step, gapHalfWidth, dropPickup } from '../src/sim.js';
import { beamLength } from '../src/arena.js';
import { pilot, slowPilot } from '../src/pilot.js';
import { PAD, PAD_FAMILIES, padFamily, controlText, stickVector, rockerLabel } from '../src/controls.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0, passed = 0;
function ok(name, cond, detail = '') {
  if (cond) { passed++; return; }
  failed++;
  console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`);
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DT = CFG.STEP;
const NONE = { x: 0, y: 0, throttle: 0, fire: false, dash: false };

function run(sim, seconds, input) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    step(sim, typeof input === 'function' ? input(sim, i) : input, DT);
    sim.events.length = 0;
  }
}

// --- Syntax ---------------------------------------------------------------
for (const dir of ['src', 'src/art', 'tools']) {
  let files = [];
  try { files = readdirSync(path.join(root, dir)); } catch { /* no such folder yet */ }
  for (const f of files) {
    if (!/\.m?js$/.test(f)) continue;
    try { execFileSync(process.execPath, ['--check', path.join(root, dir, f)], { stdio: 'pipe' }); passed++; }
    catch (e) { failed++; console.log(`FAIL  syntax ${dir}/${f}\n${e.stderr}`); }
  }
}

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

// --- Throttle: a setting that stays where it is left ------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  const p = sim.player, near = (v, w) => Math.abs(v - w) < 1e-9;
  run(sim, 1, NONE);
  ok('at rest the level runs at base speed', near(p.speed, CFG.BASE_SPEED) && Math.abs(p.s - CFG.BASE_SPEED) < 0.01);
  run(sim, 1, { ...NONE, throttle: 1 });
  ok('holding forward brings the level to top speed', near(p.mult, CFG.THROTTLE_MAX), `x${p.mult}`);
  run(sim, 1, NONE);
  ok('letting go keeps the speed', near(p.mult, CFG.THROTTLE_MAX) && near(p.throttle, CFG.THROTTLE_MAX), `x${p.mult}`);
  const s0 = p.s;
  run(sim, 1, NONE);
  ok('top speed covers the ground', Math.abs(p.s - s0 - CFG.BASE_SPEED * CFG.THROTTLE_MAX) < 0.01);
  run(sim, 2, { ...NONE, throttle: -1 });
  ok('back slows the level, never stops it', near(p.mult, CFG.THROTTLE_MIN), `x${p.mult}`);
  run(sim, 1, NONE);
  ok('and it stays slow when let go', near(p.mult, CFG.THROTTLE_MIN), `x${p.mult}`);
  run(sim, 0.2, { ...NONE, throttle: 1 });
  ok('a short press is a small change', p.throttle > CFG.THROTTLE_MIN + 0.1 && p.throttle < CFG.THROTTLE_MIN + 0.3, `x${p.throttle}`);
}

// --- Boost: dash with no direction, held ---------------------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  const p = sim.player;
  run(sim, 0.6, { ...NONE, dash: true });
  ok('dash with no direction boosts', p.boosting && Math.abs(p.mult - (1 + CFG.BOOST_ADD)) < 1e-9, `x${p.mult}`);
  ok('a boost is not a dash', p.dashCd === 0 && p.x === 0 && p.y === 0);
  ok('boosting drains the gauge', p.boost < 0.8);
  run(sim, 0.4, { ...NONE, dash: true, x: 1 });
  ok('you can steer while boosting', p.boosting && p.x > 3 && p.dashCd === 0, `x ${p.x.toFixed(1)}`);
  run(sim, 5, { ...NONE, dash: true });
  ok('a boost ends when the gauge is empty, even if held', !p.boosting && Math.abs(p.mult - 1) < 1e-9, `x${p.mult}`);
  ok('the throttle setting is untouched by a boost', p.throttle === 1);
  run(sim, 0.1, NONE);
  run(sim, 6, NONE);
  ok('the gauge refills', p.boost === 1, `${p.boost}`);
  run(sim, 0.3, { ...NONE, dash: true });
  run(sim, 0.3, NONE);
  ok('letting go ends a boost', !p.boosting && p.mult < 1 + CFG.BOOST_ADD);

  const sim2 = createSim(stage, { noEnemies: true });
  run(sim2, 0.1, { ...NONE, x: 1, dash: true });
  ok('dash with a direction is still a dash', sim2.player.dashCd > 0 && !sim2.player.boosting);
  run(sim2, 1.5, { ...NONE, dash: true });
  ok('holding on after a dash does not boost', !sim2.player.boosting);
}

// --- Random flailing: always inside the tube, always moving forward ---------
for (const seed of [1, 2, 3]) {
  let a = seed * 7919;
  const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const sim = createSim(stage, { seed });
  sim.player.hull = 1e9;                      // survive anything; this is about bounds
  let held = { ...NONE }, outside = 0, stalled = 0, last = sim.player.s;
  const n = Math.round(260 / DT);
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    if (i % 30 === 0) held = { x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 2 - 1, fire: r() > 0.3, dash: r() > 0.6 };
    step(sim, held, DT);
    sim.events.length = 0;
    const p = sim.player;
    if (sim.mode === 'arena') {
      // In the arena: inside the drum, and never inside a pillar.
      const A = stage.arena, eps = 1e-6;
      if (Math.hypot(p.s - A.cs, p.x - A.cx) > A.radius - CFG.PLAYER_RADIUS + eps || p.y < A.floorY + CFG.ARENA_STAND - eps || p.y > A.topY - CFG.PLAYER_RADIUS + eps) outside++;
      if (A.pillars.some((o) => p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1)) outside++;
      continue;
    }
    if (Math.abs(p.x) > stage.tubeHW(p.s) - CFG.PLAYER_RADIUS + 1e-6 || Math.abs(p.y) > stage.tubeHH(p.s) - CFG.PLAYER_RADIUS + 1e-6) outside++;
    if (p.s - last < CFG.BASE_SPEED * CFG.THROTTLE_MIN * DT - 1e-9) stalled++;
    last = p.s;
  }
  ok(`flailing (seed ${seed}) stays inside the tube and the arena`, outside === 0, `${outside} steps outside`);
  ok(`flailing (seed ${seed}) never stalls the level`, stalled === 0, `${stalled} slow steps`);
  ok(`flailing (seed ${seed}) reaches the arena`, sim.mode === 'arena', sim.mode);
  ok(`flailing (seed ${seed}) leaves no runaway shot count`, sim.pShots.length < 60 && sim.eShots.length < 400, `${sim.pShots.length} / ${sim.eShots.length}`);
}

// --- Dash -----------------------------------------------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  run(sim, 0.5, { ...NONE, x: 1 });
  const x0 = sim.player.x;
  run(sim, 0.2, { ...NONE, x: 1 });
  const plain = sim.player.x - x0;
  const sim2 = createSim(stage, { noEnemies: true });
  run(sim2, 0.5, { ...NONE, x: 1 });
  const x1 = sim2.player.x;
  run(sim2, 0.2, { ...NONE, x: 1, dash: true });
  ok('a dash covers more ground than flying', sim2.player.x - x1 > plain * 2, `${(sim2.player.x - x1).toFixed(1)} against ${plain.toFixed(1)}`);
  ok('a dash needs its cooldown', sim2.player.dashCd > 0);
}

// --- Flyers keep station whatever the speed; turrets do not ------------------
for (const throttle of [-1, 0, 1]) {
  const sim = createSim(stage);
  sim.player.hull = 1e9;
  run(sim, 2.4 / (1 + throttle * 0.4), NONE);     // far enough for the first wave to spawn
  run(sim, 5, { ...NONE, throttle });
  const fl = sim.enemies.filter((e) => e.type === 'flyer' && e.t > 3.5);   // ones that have had time to arrive
  ok(`flyers hold their distance at throttle ${throttle}`, fl.length > 0 && fl.every((e) => Math.abs(e.rel - e.hold) < 3), fl.map((e) => (e.rel - e.hold).toFixed(1)).join(' '));
}

// --- The blast door: flat out makes it, dawdling does not --------------------
{
  const door = stage.obstacles.find((o) => o.closing);
  ok('the stage has a blast door', !!door);
  const attempt = (setting, boost = false) => {
    const sim = createSim(stage, { noEnemies: true, startS: door.closing.trigger - 5 });
    sim.player.hull = 100;
    sim.player.throttle = sim.player.mult = setting;
    let gapAtDoor = -1;
    run(sim, 40, (s) => {
      if (gapAtDoor < 0 && s.player.s >= door.s0) gapAtDoor = gapHalfWidth(s.obstacles.find((o) => o.closing));
      return s.player.s > door.s1 + 20 ? (s.state = 'clear', NONE) : { ...NONE, dash: boost };
    });
    return { lost: 100 - sim.player.hull, gap: gapAtDoor };
  };
  const fast = attempt(CFG.THROTTLE_MAX), cruise = attempt(1), partial = attempt(1.3), boosted = attempt(1.15, true);
  ok('flat out clears the door', fast.lost === 0, `lost ${fast.lost}, gap ${fast.gap.toFixed(2)}`);
  ok('flat out clears the door with room to spare', fast.gap > CFG.PLAYER_RADIUS + 1.5, `half-gap ${fast.gap.toFixed(2)}`);
  ok('a 1.3 setting just makes the door', partial.lost === 0, `lost ${partial.lost}, gap ${partial.gap.toFixed(2)}`);
  ok('cruising does not make the door', cruise.lost === 2, `lost ${cruise.lost}`);
  ok('a boost rescues a slightly slow run', boosted.lost === 0, `lost ${boosted.lost}, gap ${boosted.gap.toFixed(2)}`);
}

// --- The arena ------------------------------------------------------------
{
  const A = stage.arena;
  const dist = (p, b) => Math.hypot(b.s - p.s, b.x - p.x);
  const fresh = () => { const sim = createSim(stage, { startArena: true }); sim.player.hull = 1e9; return sim; };

  ok('the gate is on the arena wall', Math.abs(Math.hypot(A.entryS - A.cs, 0 - A.cx) - A.radius) < 1e-9);
  ok('pillars stand inside the arena, clear of the gate', A.pillars.every((o) => Math.hypot((o.s0 + o.s1) / 2 - A.cs, (o.x0 + o.x1) / 2 - A.cx) < A.radius - 20 && !(o.x0 < 15 && o.x1 > -15 && o.s0 < A.cs)));

  // Coming in off the path: the scroll speed carries over, then the mech is free.
  const sim = createSim(stage, { startS: A.entryS - 30, noEnemies: true });
  run(sim, 0.6, NONE);
  ok('the path hands over to the arena at the gate', sim.mode === 'arena' && !!sim.boss, sim.mode);
  ok('the mech carries its speed through the gate', sim.player.s > A.entryS + 1);
  run(sim, 1.5, NONE);
  ok('with nothing held the mech comes to rest: nothing scrolls', sim.player.speed < 0.01, `${sim.player.speed}`);

  // Each control does one thing.
  let a2 = fresh(); run(a2, 1, NONE);
  let p = a2.player, d0 = dist(p, a2.boss), y0 = p.y;
  run(a2, 1, { ...NONE, throttle: 1 });
  ok('forward closes on the boss', dist(p, a2.boss) < d0 - 20, `${d0.toFixed(0)} to ${dist(p, a2.boss).toFixed(0)}`);
  ok('forward does not climb', Math.abs(p.y - y0) < 0.01);
  d0 = dist(p, a2.boss);
  run(a2, 1, { ...NONE, y: 1 });
  ok('up climbs', p.y > y0 + 20, `${(p.y - y0).toFixed(1)}`);
  a2 = fresh(); run(a2, 3, NONE); p = a2.player;
  d0 = dist(p, a2.boss);
  const s0 = p.s, x0 = p.x;
  run(a2, 1.5, { ...NONE, x: 1 });
  ok('sideways circles the boss', Math.hypot(p.s - s0, p.x - x0) > 30 && Math.abs(dist(p, a2.boss) - d0) < 0.25 * d0, `moved ${Math.hypot(p.s - s0, p.x - x0).toFixed(0)}, range ${d0.toFixed(0)} to ${dist(p, a2.boss).toFixed(0)}`);

  // Landing and running. The mech hovers until it is flown down onto the floor.
  {
    const count = (s, secs, input) => {
      const seen = {};
      for (let i = 0; i < Math.round(secs / DT); i++) { step(s, input, DT); for (const e of s.events) seen[e.type] = (seen[e.type] || 0) + 1; s.events.length = 0; }
      return seen;
    };
    const g = fresh(), q = g.player, stand = A.floorY + CFG.ARENA_STAND;
    ok('the arena is fast: top speed is most of the level\'s own', CFG.ARENA_SPEED >= 0.75 * CFG.BASE_SPEED && CFG.ARENA_DASH_SPEED > CFG.ARENA_SPEED * CFG.ARENA_BOOST);
    run(g, 1, NONE);
    ok('the mech comes in flying, and hovers when left alone', !q.grounded && q.y > stand + 10 && Math.abs(q.vy) < 1e-9, `y ${q.y.toFixed(1)}`);
    let seen = count(g, 2, { ...NONE, y: -1 });
    ok('diving onto the floor lands, once', q.grounded && Math.abs(q.y - stand) < 1e-9 && seen.land === 1 && !seen.takeoff, JSON.stringify(seen));
    seen = count(g, 0.5, { ...NONE, y: -1 });
    ok('on the floor, down does nothing', q.grounded && q.speed < 0.01 && !seen.land && !seen.step, `speed ${q.speed}`);
    let s0 = q.s, x0 = q.x;
    seen = count(g, 1, { ...NONE, throttle: 1 });
    const ran = Math.hypot(q.s - s0, q.x - x0);
    ok('on the floor, forward runs: along the ground, with footfalls', q.grounded && Math.abs(q.y - stand) < 1e-9 && ran > CFG.ARENA_SPEED * 0.8 && Math.abs(seen.step - ran / CFG.ARENA_STRIDE) <= 1, `ran ${ran.toFixed(1)}, ${seen.step} steps`);
    seen = count(g, 0.3, { ...NONE, x: 1, dash: true });
    ok('a dash on the floor stays on the floor', q.grounded && q.dashCd > 0 && !seen.takeoff);
    seen = count(g, 0.5, { ...NONE, y: 1 });
    ok('climbing takes off', !q.grounded && q.y > stand + 5 && seen.takeoff === 1, JSON.stringify(seen));
    // Feet grip: from rest, a runner is up to speed sooner than a flyer.
    const air = fresh(), feet = fresh();
    run(air, 1, NONE); run(feet, 3, { ...NONE, y: -1 });
    run(air, 0.1, { ...NONE, x: 1 }); run(feet, 0.1, { ...NONE, x: 1 });
    ok('running starts quicker than flying', feet.player.grounded && feet.player.speed > air.player.speed + 5, `${feet.player.speed.toFixed(1)} against ${air.player.speed.toFixed(1)}`);
  }

  // Dash and boost.
  a2 = fresh(); run(a2, 1, NONE); p = a2.player;
  run(a2, 0.3, { ...NONE, x: 1, dash: true });
  ok('arena dash: goes, and is brief safety', p.dashCd > 0 && !p.boosting);
  a2 = fresh(); run(a2, 1, NONE); p = a2.player;
  d0 = dist(p, a2.boss);
  run(a2, 0.8, { ...NONE, dash: true });
  ok('arena boost with no direction is a burst at the boss', p.boosting && Math.abs(p.speed - CFG.ARENA_SPEED * CFG.ARENA_BOOST) < 0.01 && dist(p, a2.boss) < d0 - 30, `speed ${p.speed.toFixed(1)}`);
  run(a2, 0.5, { ...NONE, dash: true, x: 1 });
  ok('arena boost can be steered', p.boosting && p.speed > CFG.ARENA_SPEED * 1.5);
  run(a2, 5, { ...NONE, dash: true });
  ok('arena boost runs out', !p.boosting);

  // The mech cannot be pushed through the boss.
  a2 = fresh(); a2.player.hull = 1e9;
  let inside = 0;
  run(a2, 12, (s) => { if (s.boss && Math.hypot(s.boss.s - s.player.s, s.boss.x - s.player.x, s.boss.y - s.player.y) < s.boss.radius) inside++; return { ...NONE, throttle: 1, y: s.boss && s.boss.y > s.player.y ? 1 : -1 }; });
  ok('the mech cannot fly through the boss', inside === 0, `${inside} steps inside`);

  // Every attack is announced, and the beam locks before it fires.
  a2 = fresh();
  const log = [];
  for (let i = 0; i < Math.round(60 / DT) && a2.state === 'play'; i++) {
    step(a2, { ...NONE, x: 1 }, DT);
    for (const e of a2.events) if (['windup', 'beamlock', 'beam', 'burst'].includes(e.type)) log.push({ ...e, t: a2.t });
    a2.events.length = 0;
  }
  const kinds = new Set(log.filter((e) => e.type === 'windup').map((e) => e.attack));
  ok('the boss uses all three attacks', kinds.size === 3, [...kinds].join(' '));
  let fair = true, beams = 0;
  log.forEach((e, i) => {
    if (e.type !== 'beam') return;
    beams++;
    const lock = log.slice(0, i).reverse().find((q) => q.type === 'beamlock');
    const wind = log.slice(0, i).reverse().find((q) => q.type === 'windup');
    if (!lock || e.t - lock.t < CFG.BEAM_LOCK - 0.02 || !wind || e.t - wind.t < 0.7) fair = false;
  });
  ok('the beam is shown, then locks, then fires', beams > 2 && fair, `${beams} beams`);
  ok('a burst is always wound up first', log.every((e, i) => e.type !== 'burst' || log.slice(Math.max(0, i - 2), i).some((q) => q.type === 'windup' || q.type === 'burst')));

  // Pillars are cover from the beam.
  const pillar = A.pillars[0], mid = { s: (pillar.s0 + pillar.s1) / 2, x: (pillar.x0 + pillar.x1) / 2 };
  const beam = { s: mid.s - 40, x: mid.x, y: 0, ds: 1, dx: 0, dy: 0 };
  ok('a pillar stops the beam', Math.abs(beamLength(A.pillars, beam) - 35) < 1e-6, `${beamLength(A.pillars, beam)}`);
  ok('a beam over open floor runs its full length', beamLength(A.pillars, { ...beam, x: mid.x + 20 }) === 400);

  // The attacks are real: a mech that sits still is destroyed.
  const still = createSim(stage, { startArena: true });
  run(still, 120, NONE);
  ok('sitting still in the arena is fatal', still.state === 'dead', `${still.state}, hull ${still.player.hull}`);

  // And the boss can be beaten from a fresh start, by the autopilot.
  const fight = createSim(stage, { startArena: true });
  let sawPhase = false;
  for (let i = 0; i < Math.round(300 / DT) && fight.state === 'play'; i++) {
    step(fight, pilot(fight), DT);
    if (fight.events.some((e) => e.type === 'phase')) sawPhase = true;
    fight.events.length = 0;
  }
  ok('the autopilot beats the boss', fight.state === 'clear', `${fight.state}, boss ${fight.boss ? fight.boss.hp : 0}, hull ${fight.player.hull}`);
  ok('the boss changes phase at half hit points', sawPhase);
  console.log(`boss fight: ${fight.state}, hull ${fight.player.hull}/${CFG.HULL}, ${fight.t.toFixed(1)}s`);
}

// --- Weapon levels and pickups ----------------------------------------------
{
  const open = (weapon) => createSim(stage, { startS: 200, noEnemies: true, weapon });
  const pull = (sim, secs) => {
    const shots = [];
    for (let i = 0; i < Math.round(secs / DT); i++) {
      const before = new Set(sim.pShots);
      step(sim, { ...NONE, fire: true }, DT);
      for (const sh of sim.pShots) if (!before.has(sh)) shots.push({ ...sh });
      sim.events.length = 0;
    }
    return shots;
  };
  const dps = (shots, secs) => shots.reduce((n, sh) => n + sh.dmg, 0) / secs;
  const one = pull(open(1), 2), two = pull(open(2), 2), three = pull(open(3), 2);
  ok('the rifle fires one barrel at a time, turn about', one.every((sh, i) => i === 0 || sh.off === -one[i - 1].off) && one.every((sh) => sh.kind === 'bolt'));
  ok('the twin rifle fires both barrels together', two.length % 2 === 0 && two.every((sh, i) => sh.off === (i % 2 ? 1 : -1)));
  ok('the third level adds a lance between the barrels', three.some((sh) => sh.kind === 'lance' && sh.off === 0 && sh.dmg === CFG.LANCE_DAMAGE));
  ok('each weapon level hits harder than the last', dps(one, 2) < dps(two, 2) * 0.8 && dps(two, 2) < dps(three, 2) * 0.8, `${dps(one, 2)} ${dps(two, 2)} ${dps(three, 2)}`);

  // Taking a pickup.
  const take = (kind, setup) => {
    const sim = open(1), p = sim.player;
    if (setup) setup(p);
    dropPickup(sim, kind, p.s + 40, p.x + 6, p.y - 3, 0);
    const score0 = sim.score;
    let got = null;
    for (let i = 0; i < Math.round(2 / DT); i++) { step(sim, NONE, DT); got = sim.events.find((e) => e.type === 'pickup') || got; sim.events.length = 0; }
    return { sim, p, got, gain: sim.score - score0 };
  };
  let r = take('power');
  ok('a power pickup near the mech\'s line is drawn in and raises the weapon', !!r.got && r.p.weapon === 2 && r.sim.pickups.length === 0);
  r = take('power', (p) => { p.weapon = CFG.WEAPON_MAX; });
  ok('a spare power pickup is worth points instead', r.p.weapon === CFG.WEAPON_MAX && r.got && r.got.spare && r.gain >= CFG.POWER_SPARE_SCORE);
  r = take('repair', (p) => { p.hull = 3; });
  ok('a repair mends hull', r.p.hull === 3 + CFG.REPAIR_AMOUNT);
  r = take('repair', (p) => { p.hull = CFG.HULL - 1; });
  ok('a repair never overfills the hull', r.p.hull === CFG.HULL);
  const far = open(1);
  dropPickup(far, 'power', far.player.s + 40, far.player.x + CFG.PICKUP_PULL_RANGE + 6, far.player.y, 0);
  let lost = false;
  for (let i = 0; i < Math.round(2 / DT); i++) { step(far, NONE, DT); lost = lost || far.events.some((e) => e.type === 'pickuplost'); far.events.length = 0; }
  ok('a pickup flown past is lost', lost && far.player.weapon === 1 && far.pickups.length === 0);
}

// --- Mines and gunships -----------------------------------------------------
{
  const at = (type) => stage.spawns.find((sp) => sp.type === type);
  const kinds = new Set(stage.spawns.map((sp) => sp.type));
  ok('the stage has four kinds of enemy', ['flyer', 'turret', 'mine', 'gunship'].every((k) => kinds.has(k)), [...kinds].join(' '));
  const drops = stage.spawns.filter((sp) => sp.drop).map((sp) => sp.drop);
  ok('the stage carries enough power to reach the top weapon, and some repairs', drops.filter((d) => d === 'power').length >= CFG.WEAPON_MAX - 1 && drops.filter((d) => d === 'repair').length >= 2, drops.join(' '));

  // A mine: left alone it arms and bursts; shot in time it just dies.
  const mine = at('mine');
  const tally = (fire) => {
    const sim = createSim(stage, { startS: mine.s - 200 });
    sim.enemies.length = 0; sim.spawnIdx = stage.spawns.length;       // only this mine
    sim.enemies.push({ id: 1, type: 'mine', hp: CFG.MINE_HP, radius: CFG.MINE_RADIUS, score: CFG.MINE_SCORE, s: mine.s, x: fire ? 6 : 14, y: 0, ps: mine.s, px: fire ? 6 : 14, py: 0, vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0, fuse: -1 });
    sim.player.hull = 1e9;
    const seen = {};
    let ring = 0, armedAt = -1, burstAt = -1;
    for (let i = 0; i < Math.round(4.5 / DT); i++) {
      step(sim, { ...NONE, x: fire ? clamp((6 - sim.player.x) / 2, -1, 1) : 0, fire }, DT);
      for (const e of sim.events) { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'minearm') armedAt = sim.t; if (e.type === 'mineburst') { burstAt = sim.t; ring = sim.eShots.length; } }
      sim.events.length = 0;
    }
    return { seen, ring, fuse: burstAt - armedAt, sim };
  };
  let m = tally(false);
  ok('a mine left alone arms, then bursts into a ring', m.seen.minearm === 1 && m.seen.mineburst === 1 && m.ring === CFG.MINE_RING_COUNT && Math.abs(m.fuse - CFG.MINE_FUSE) < 0.02, JSON.stringify(m.seen));
  ok('a mine given a wide berth does no harm: its ring spreads slowly', m.sim.player.hull === 1e9);
  m = tally(true);
  ok('a mine shot in time just dies', m.seen.kill === 1 && !m.seen.mineburst && m.ring === 0, JSON.stringify(m.seen));

  // A gunship: holds off, fires fans, and leaves its cargo when shot down.
  const g = at('gunship');
  const sim = createSim(stage, { startS: g.at - 5 });
  sim.player.hull = 1e9;
  let fans = 0, most = 0, dropped = null, nearest = 1e9;
  for (let i = 0; i < Math.round(9 / DT); i++) {
    step(sim, NONE, DT);
    const n = sim.events.filter((e) => e.type === 'efire').length;
    most = Math.max(most, n);
    const ship = sim.enemies.find((e) => e.type === 'gunship');
    if (ship && ship.t > 3) nearest = Math.min(nearest, ship.s - sim.player.s);
    sim.events.length = 0;
  }
  ok('a gunship fires fans of shots', most >= CFG.GUNSHIP_FAN, `${most} at once`);
  ok('a gunship holds further off than a flyer', nearest > 70, `${nearest.toFixed(0)}`);
  const ship = sim.enemies.find((e) => e.type === 'gunship');
  ship.hp = 0;
  step(sim, NONE, DT);
  dropped = sim.events.find((e) => e.type === 'drop');
  ok('a gunship leaves its cargo when shot down', !!dropped && dropped.kind === g.drop && sim.pickups.length === 1);
}

// --- Controls: every device names its own buttons ------------------------------
{
  // The ids are as browsers report them: Chrome, then Firefox or Safari.
  const ids = {
    switch: ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', '057e-2009-Pro Controller', 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)'],
    dualsense: ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', '054c-0ce6-DualSense Wireless Controller', 'DualSense Wireless Controller Extended Gamepad'],
    dualshock: ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'DUALSHOCK 4 Wireless Controller Extended Gamepad'],
    xbox: ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', '045e-02ea-Microsoft X-Box One S pad'],
    generic: ['USB Gamepad (Vendor: 0079 Product: 0011)', '', undefined],
  };
  for (const [family, list] of Object.entries(ids)) {
    for (const id of list) ok(`a gamepad is recognised as ${family}`, padFamily(id) === family, `${id} -> ${padFamily(id)}`);
  }
  ok('every family of gamepad can be recognised', PAD_FAMILIES.every((f) => ids[f]));

  const devices = [{ kind: 'keyboard', pad: 'generic' }, { kind: 'touch', pad: 'generic' }, ...PAD_FAMILIES.map((pad) => ({ kind: 'gamepad', pad }))];
  for (const d of devices) {
    const t = controlText(d), who = d.kind === 'gamepad' ? d.pad : d.kind;
    const said = [t.title, t.start, t.launch, t.resume, t.retry, t.again, t.sideOn, t.autopilot, t.arena(false), t.arena(true),
      ...t.rows.flatMap((r) => [r.text, r.label || '', ...(r.keys || [])])];
    ok(`${who}: nothing it says about the controls is missing`, said.every((v) => typeof v === 'string' && !/undefined|null/.test(v)));
    ok(`${who}: every row has keys or a heading, and says what they do`, t.rows.length >= 5 && t.rows.every((r) => (r.label || r.keys.length) && r.text));
    // A touch screen's cards have buttons, so they need no "press this" line.
    ok(`${who}: it says how to start, carry on and go again`, !!t.start && !!t.launch && (d.kind === 'touch' ? !t.resume && !t.retry : !!t.resume && !!t.retry && !!t.again));
  }
  // The same button, by the name printed on it.
  const fire = (pad) => controlText({ kind: 'gamepad', pad }).rows[2].keys[0];
  const pauseLine = (pad) => controlText({ kind: 'gamepad', pad }).resume;
  ok('the bottom face button fires, whatever it is called', fire('xbox') === 'A' && fire('switch') === 'B' && fire('dualsense') === '✕');
  ok('pause is named as on the pad in hand', /Menu/.test(pauseLine('xbox')) && /\+/.test(pauseLine('switch')) && /Options/.test(pauseLine('dualshock')));
  ok('no gamepad button has two jobs', new Set(Object.values(PAD)).size === Object.keys(PAD).length);

  const v = { x: 0, y: 0 };
  ok('the touch stick is at rest in the middle', stickVector(0, 0, 50, v).x === 0 && v.y === 0 && stickVector(4, -3, 50, v).x === 0 && v.y === 0);
  stickVector(50, 0, 50, v);
  ok('...full at its edge', Math.abs(v.x - 1) < 1e-9 && Math.abs(v.y) < 1e-9);
  stickVector(0, -200, 50, v);
  ok('...no more than full beyond it, and up the screen is up', Math.abs(v.y - 1) < 1e-9 && v.x === 0);
  stickVector(-30, 30, 50, v);
  ok('...and in between, part way, down and to the left', v.x < 0 && v.y < 0 && Math.abs(v.x - v.y) < 1e-9 && Math.hypot(v.x, v.y) > 0.5 && Math.hypot(v.x, v.y) < 1);
  ok("the rocker is named for its job in each view", rockerLabel('path') === 'Speed' && rockerLabel('side') === 'Depth' && rockerLabel('arena') === 'Climb');
}

// --- Is the boss fair? A pilot with a person's reactions takes it on ---------
{
  const bout = (reaction, weapon) => {
    const sim = createSim(stage, { startArena: true, weapon });
    run(sim, 300, slowPilot(reaction));
    return sim;
  };
  const quick = bout(0.25, 2), slowish = bout(0.4, 2);
  ok('a pilot with quarter-second reactions beats the boss', quick.state === 'clear', `${quick.state}, hull ${quick.player.hull}`);
  ok('...but not unhurt: the boss lands hits on a person', quick.player.hull < CFG.HULL, `hull ${quick.player.hull}`);
  ok('slower reactions still get through it', slowish.state === 'clear', `${slowish.state}, hull ${slowish.player.hull}`);
  console.log(`boss against 0.25 s reactions: ${quick.state}, hull ${quick.player.hull}/${CFG.HULL}, ${quick.t.toFixed(1)}s;  0.4 s: ${slowish.state}, hull ${slowish.player.hull}/${CFG.HULL}, ${slowish.t.toFixed(1)}s`);
}

// --- The test pilot (src/pilot.js) has to clear the stage --------------------
{
  const fly = () => { const sim = createSim(stage); run(sim, 400, pilot); return sim; };
  const a = fly(), b = fly();
  ok('the test pilot clears the stage and its boss', a.state === 'clear', `${a.state} at ${a.player.s.toFixed(0)} with hull ${a.player.hull}`);
  ok('the test pilot shoots things down', a.kills >= 20, `${a.kills} kills`);
  ok('the same inputs give the same game', a.score === b.score && a.t === b.t && a.player.hull === b.player.hull);
  console.log(`test pilot: ${a.state}, hull ${a.player.hull}/${CFG.HULL}, ${a.kills} kills, score ${Math.round(a.score)}, ${a.t.toFixed(1)}s`);

  const idle = createSim(stage);
  run(idle, 400, NONE);
  console.log(`doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${stage.length}`);
  ok('doing nothing does not clear the stage', idle.state === 'dead');
}

console.log(failed ? `\n${failed} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
