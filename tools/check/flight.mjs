// flight.mjs — the check's rules for flying: the throttle, the boost, the dash,
// the tube, the blast door, and the arena's controls with stage 1's boss in it.

import { CFG } from '../../src/config.js';
import { makeArena } from '../../src/stage.js';
import { createSim, step, gapHalfWidth } from '../../src/sim.js';
import { beamLength } from '../../src/arena.js';
import { pilot } from '../../src/pilot.js';
import { ok, run, DT, NONE, stage } from './kit.mjs';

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
      // In the arena: inside the drum, and never inside a piece of cover.
      const A = stage.arena, eps = 1e-6;
      if (Math.hypot(p.s - A.cs, p.x - A.cx) > A.radius - CFG.PLAYER_RADIUS + eps || p.y < A.floorY + CFG.ARENA_STAND - eps || p.y > A.topY - CFG.PLAYER_RADIUS + eps) outside++;
      if (A.cover.some((o) => p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1 && p.y < o.y1 + CFG.PLAYER_RADIUS)) outside++;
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
  ok('cover stands clear of the gate', A.cover.every((o) => Math.hypot((o.s0 + o.s1) / 2 - A.cs, (o.x0 + o.x1) / 2 - A.cx) < A.radius - 20 && !(o.x0 < 15 && o.x1 > -15 && o.s0 < A.cs)));

  // Coming in off the path: the scroll speed carries over, then the mech is free.
  const sim = createSim(stage, { startS: A.entryS - 30, noEnemies: true });
  run(sim, 0.6, NONE);
  ok('the path hands over to the arena at the gate', sim.mode === 'arena' && !!sim.boss, sim.mode);
  ok('the boss is the one the arena names', sim.boss.kind === A.boss && sim.boss.type === 'boss' && sim.enemies.includes(sim.boss) && sim.target === sim.boss, sim.boss.kind);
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
  const pillar = A.cover[0], mid = { s: (pillar.s0 + pillar.s1) / 2, x: (pillar.x0 + pillar.x1) / 2 };
  const beam = { s: mid.s - 40, x: mid.x, y: 0, ds: 1, dx: 0, dy: 0 };
  ok('a pillar stops the beam', Math.abs(beamLength(A.cover, beam) - 35) < 1e-6, `${beamLength(A.cover, beam)}`);
  ok('a beam over open floor runs its full length', beamLength(A.cover, { ...beam, x: mid.x + 20 }) === 400);

  // Cover can be any size. A piece that stops short of the roof can be flown
  // over, and its top is a floor: the mech lands on it and runs, and off the
  // edge it is in the air again, where it hovers.
  {
    const STAND = CFG.ARENA_STAND, R = CFG.PLAYER_RADIUS;
    const box = makeArena(stage.length, { lead: 200, radius: 150, floorY: -30, topY: 60, boss: A.boss, cover: [{ s: -100, x: 0, hs: 10, hx: 8, h: 12 }] });
    const yard = { ...stage, arena: box, arenas: [box] };
    const Y = yard.arena, o = Y.cover[0], top = o.y1;
    ok('a piece of cover is as big as it is said to be', Y.cover.length === 1 && o.s0 === Y.cs - 110 && o.s1 === Y.cs - 90 && o.x0 === -8 && o.x1 === 8 && o.y0 === Y.floorY && top === Y.floorY + 12);
    ok('cover with no height given reaches the roof', A.cover.every((q) => q.y1 === A.topY));
    const at = (s, x, y) => { const g = createSim(yard, { startArena: true }); g.player.hull = 1e9; Object.assign(g.player, { s, x, y, vs: 0, vx: 0, vy: 0 }); return g; };
    const within = (q) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < top + STAND - 1e-6;
    const flown = (g, secs, input) => {
      const seen = { inside: 0, land: [], takeoff: [], step: [] };
      for (let i = 0; i < Math.round(secs / DT); i++) {
        step(g, input, DT);
        if (within(g.player)) seen.inside++;
        for (const e of g.events) if (seen[e.type]) seen[e.type].push(e.y);
        g.events.length = 0;
      }
      return seen;
    };

    // Down onto the top.
    let g = at((o.s0 + o.s1) / 2, 0, top + 12), q = g.player;
    let seen = flown(g, 1, { ...NONE, y: -1 });
    ok('the mech lands on top of cover', q.grounded && Math.abs(q.y - (top + STAND)) < 1e-9 && q.groundY === top && seen.land.length === 1 && seen.land[0] === top && seen.inside === 0, `y ${q.y}, top ${top}, ${seen.land.length} landings`);
    // Along it and off the end: the boss is ahead, so forward is towards the middle.
    seen = flown(g, 0.6, { ...NONE, throttle: 1 });
    ok('it runs along the top, and off the edge it is in the air', !q.grounded && q.s > o.s1 + R && Math.abs(q.y - (top + STAND)) < 1e-9
      && seen.step.length > 0 && seen.step.every((y) => y === top) && seen.takeoff.length === 1 && seen.takeoff[0] === top && seen.inside === 0,
      `s ${(q.s - o.s1).toFixed(1)} past the end, y ${q.y}, ${seen.step.length} steps, ${seen.takeoff.length} take-offs`);

    // Into its side, below the top: stopped. Above the top: over.
    g = at(o.s0 - 20, 0, Y.floorY + STAND + 3); q = g.player;
    seen = flown(g, 0.8, { ...NONE, throttle: 1 });
    ok('cover stops the mech that flies into its side', seen.inside === 0 && q.s <= o.s0 - R + 1e-9 && q.s > o.s0 - R - 0.5, `s ${(q.s - o.s0).toFixed(2)} from the face`);
    g = at(o.s0 - 20, 0, top + STAND + 3); q = g.player;
    seen = flown(g, 1.2, { ...NONE, throttle: 1 });
    ok('...and the mech that is above it flies over', seen.inside === 0 && q.s > o.s1 && !q.grounded, `s ${(q.s - o.s1).toFixed(1)} past it`);

    // The same for anything in a straight line.
    const ray = { s: o.s0 - 40, x: 0, y: top - 1, ds: 1, dx: 0, dy: 0 };
    ok('a beam below the top is stopped, and one above it is not', Math.abs(beamLength(Y.cover, ray) - 40) < 1e-6 && beamLength(Y.cover, { ...ray, y: top + 1 }) === 400);

    // A pillar to the roof has no top to be put onto.
    const pillar = A.cover[0];
    g = createSim(stage, { startArena: true }); q = g.player; q.hull = 1e9;
    Object.assign(q, { s: pillar.s0 - 6, x: (pillar.x0 + pillar.x1) / 2, y: A.topY - R, vs: 0, vx: 0, vy: 0 });
    let through = 0;
    for (let i = 0; i < Math.round(1.5 / DT); i++) {
      // Straight at the pillar, whichever way the boss is.
      step(g, { ...NONE, throttle: q.face.s, x: -q.face.x, y: 1 }, DT);
      if (q.s > pillar.s0 && q.s < pillar.s1 && q.x > pillar.x0 && q.x < pillar.x1) through++;
      g.events.length = 0;
    }
    ok('a pillar to the roof is a wall all the way up', through === 0 && q.y <= A.topY - R + 1e-9 && !q.grounded && q.s <= pillar.s0 - R + 1e-9, `${through} steps inside, s ${(q.s - pillar.s0).toFixed(2)} from the face`);
  }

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
