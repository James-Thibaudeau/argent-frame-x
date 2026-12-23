// rival.mjs — the check's rules for the rival on the carrier's deck
// (src/rival.js): its frame, its attacks, the parry, and its breaking off.

import { CFG } from '../../src/config.js';
import { makeStage, ARENAS } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { BOSSES } from '../../src/arena.js';
import { underGun } from '../../src/rival.js';
import { inReach, wouldCut } from '../../src/blade.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { ok, run, DT, NONE, stage } from './kit.mjs';

// --- The carrier's deck, and the rival's frame as a body ------------------------
// The deck has no stage of its own yet: it is tried in place of stage 1's arena.
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena;
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6;
  const refused = (name) => { try { makeStage(1, { arena: name }); return false; } catch (err) { return err instanceof RangeError; } };
  ok('an arena can be tried in place of a stage\'s own', yard.trial === 'arena' && stage.trial === false && yard.number === 1 && yard.length === stage.length
    && D.entryS === stage.arena.entryS && D !== stage.arena);
  ok('an arena that is not in the list is refused', refused('nowhere') && refused('') && refused('toString'));
  ok('every arena waiting for its stage builds, with a boss there is', Object.keys(ARENAS).length > 0 && Object.keys(ARENAS).every((name) => {
    const a = makeStage(1, { arena: name }).arena;
    return Object.hasOwn(BOSSES, a.boss) && a.cover.length > 0 && a.topY > a.floorY && ['drum', 'dome'].includes(a.shape);
  }));
  ok('the deck is a dome with the rival in it', D.shape === 'dome' && D.look === 'deck' && D.boss === 'rival' && D.topY === D.floorY + D.radius
    && stage.arena.shape === 'drum' && stage.arena.look === 'drum');
  // Far enough inside the shell that the mech can stand anywhere on top of it.
  ok('the deck\'s cover stands inside the dome, with room to stand on it', D.cover.every((o) =>
    Math.hypot(Math.max(Math.abs(o.s0 - D.cs), Math.abs(o.s1 - D.cs)) + R, Math.max(Math.abs(o.x0 - D.cx), Math.abs(o.x1 - D.cx)) + R, o.y1 - D.floorY + STAND) < D.radius - R
    && o.y0 === D.floorY && o.y1 < D.topY && typeof o.name === 'string'));
  ok('the way from the gate to where the rival waits is clear', D.cover.every((o) => !(o.x0 < 4 && o.x1 > -4))
    && CFG.RIVAL_START > 0 && CFG.RIVAL_START < D.radius - 20);

  const inDome = (q) => Math.hypot(q.s - D.cs, q.x - D.cx, q.y - D.floorY) <= D.radius - R + EPS && q.y >= D.floorY + STAND - EPS;
  const inCover = (q) => D.cover.some((o) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < o.y1 + STAND - EPS);
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = 1e9; return g; };

  // Coming in: the rival is there, on its feet, and waits.
  let g = duel(), b = g.boss, q = g.player;
  ok('the rival is the deck\'s boss, the size of the mech', b.kind === 'rival' && b.type === 'boss' && g.target === b && b.radius < CFG.BOSS_RADIUS / 2 && b.hp === CFG.RIVAL_HP && inDome(q));
  const from = { s: b.s, x: b.x, y: b.y };
  run(g, CFG.RIVAL_INTRO - 0.1, NONE);
  ok('it waits where it stands while the mech comes in', b.ai === 'intro' && b.s === from.s && b.x === from.x && b.y === D.floorY + STAND && b.grounded
    && b.s === D.cs + CFG.RIVAL_START && b.face.s === -1, `${b.ai} at ${(b.s - D.cs).toFixed(1)}`);
  run(g, 1.5, NONE);
  ok('...and then it moves', b.ai !== 'intro' && Math.hypot(b.s - from.s, b.x - from.x) > 10);

  // Flailing: the mech and the rival both stay in the dome and out of the cover.
  for (const seed of [1, 2, 3]) {
    let a = seed * 104729;
    const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    g = duel({ seed }); b = g.boss; q = g.player;
    let held = { ...NONE }, lost = 0, lostRival = 0;
    for (let i = 0; i < Math.round(90 / DT) && g.state === 'play'; i++) {
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 2 - 1, dash: r() > 0.6 };
      step(g, held, DT);
      g.events.length = 0;
      if (!inDome(q) || inCover(q)) lost++;
      if (!inDome(b) || inCover(b)) lostRival++;
    }
    ok(`flailing on the deck (seed ${seed}) stays inside the dome and out of the cover`, lost === 0 && lostRival === 0, `mech ${lost} steps outside, rival ${lostRival}`);
  }

  // The rival's body, with the mech standing in the middle of the deck.
  g = duel(); b = g.boss; q = g.player;
  const seen = { foeland: 0, foetakeoff: 0, foestep: 0, foedash: 0 };
  let air = 0, feet = 0, afloat = 0, fast = 0, quick = 0, askew = 0, steps = 0, roaming = 0;
  const ranges = [];
  for (let i = 0; i < Math.round(120 / DT); i++) {
    Object.assign(q, { s: D.cs, x: D.cx, y: D.floorY + STAND, vs: 0, vx: 0, vy: 0 });
    step(g, NONE, DT);
    for (const e of g.events) if (e.type in seen) seen[e.type]++;
    g.events.length = 0;
    // Between attacks, and not just come out of one (it may have stopped on
    // top of the mech, which is held where it is here).
    roaming = b.ai === 'roam' ? roaming + DT : 0;
    if (roaming < 0.5) continue;
    steps++;
    b.grounded ? feet++ : air++;
    if (b.grounded && Math.abs(b.y - (b.groundY + STAND)) > EPS) afloat++;
    if (b.speed > CFG.ARENA_DASH_SPEED + EPS) fast++;
    if (b.dashT <= 0 && b.speed > CFG.ARENA_SPEED + EPS) quick++;
    const ds = q.s - b.s, dx = q.x - b.x, d = Math.hypot(ds, dx);
    if (d > 3 && (b.face.s * ds + b.face.x * dx) / d < 0.99) askew++;
    if (i % 20 === 0) ranges.push(d);
  }
  ranges.sort((u, v) => u - v);
  const mid = ranges[ranges.length >> 1];
  ok('the rival flies and runs by turns', air > steps * 0.2 && feet > steps * 0.2 && seen.foeland > 3 && seen.foetakeoff > 3 && seen.foestep > 50, `${air} steps in the air, ${feet} on its feet, ${seen.foeland} landings`);
  ok('on its feet it stands on the floor or on a piece of cover', afloat === 0, `${afloat} steps`);
  ok('it sidesteps, and moves no faster than the mech can', seen.foedash > 10 && fast === 0 && quick === 0, `${seen.foedash} sidesteps, ${fast + quick} steps too fast`);
  ok('it keeps turned towards the mech, and about its distance from it', askew === 0 && Math.abs(mid - CFG.RIVAL_RANGE) < 8, `${askew} steps turned away, ${mid.toFixed(1)} away at the middle`);

  // The same every time, and different with another seed.
  const where = (seed) => { const h = duel({ seed }); run(h, 30, NONE); return [h.boss.s, h.boss.x, h.boss.y].join(); };
  ok('the rival moves the same way every time', where(1) === where(1) && where(1) !== where(2));

  // It is in the way: the mech cannot be flown into it, nor pushed through the deck by it.
  g = duel(); b = g.boss; q = g.player;
  Object.assign(q, { s: b.s - 0.6, x: b.x + 0.3, y: b.y + 14, vs: 0, vx: 0, vy: 0 });
  let within = 0, under = 0;
  for (let i = 0; i < Math.round(2 / DT); i++) {
    step(g, { ...NONE, y: -1 }, DT);
    g.events.length = 0;
    if (Math.hypot(q.s - b.s, q.x - b.x, q.y - b.y) < b.radius) within++;
    if (q.y < D.floorY + STAND - EPS) under++;
  }
  ok('the mech cannot be flown into the rival, or through the deck beside it', b.ai === 'intro' && within === 0 && under === 0, `${within} steps inside it, ${under} under the deck`);

  // It can be cut. (It waits, so the mech can walk up to it.)
  g = duel(); b = g.boss; q = g.player;
  Object.assign(q, { s: b.s - (b.radius + R + 1), x: b.x, y: b.y, vs: 0, vx: 0, vy: 0 });
  step(g, NONE, DT);
  const whole = b.hp;
  ok('the rival is in reach of the blade from beside it', inReach(g, b) && wouldCut(g, b));
  run(g, 0.05, { ...NONE, blade: true }); run(g, CFG.BLADE_TIME, NONE);
  ok('...and a swing cuts it', b.hp === whole - q.bladeDamage, `${whole} to ${b.hp}`);

  // And it can be shot down, by the autopilot with the rifle alone.
  const fight = createSim(yard, { startArena: true });
  let hits = 0;
  for (let i = 0; i < Math.round(300 / DT) && fight.state === 'play'; i++) {
    step(fight, pilot(fight), DT);
    hits += fight.events.filter((e) => e.type === 'hit').length;
    fight.events.length = 0;
  }
  ok('the autopilot brings the rival down with the rifle', fight.state === 'clear' && hits > 50, `${fight.state}, rival ${fight.boss ? fight.boss.hp : 0}`);
  console.log(`duel (autopilot, rifle only): ${fight.state}, hull ${fight.player.hull}/${CFG.HULL}, ${fight.t.toFixed(1)}s, ${hits} hits`);
}

// --- The rival's attacks, the parry, and its breaking off -----------------------
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena;
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6, FLOOR = D.floorY + STAND;
  const inCover = (q) => D.cover.some((o) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < o.y1 + STAND - EPS);
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = 1e9; return g; };
  // Play it, keeping what happened and when. `input` may be a function of
  // the sim; `each` is called after every step.
  const play = (g, secs, input = NONE, each = null) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT) && g.state === 'play'; i++) {
      step(g, typeof input === 'function' ? input(g) : input, DT);
      for (const e of g.events) events.push({ ...e, t: g.t });
      g.events.length = 0;
      if (each) each(g, events);
    }
    return { events, of: (type) => events.filter((e) => e.type === type) };
  };
  const put = (body, s, x, y = FLOOR) => Object.assign(body, { s: D.cs + s, x: D.cx + x, y, ps: D.cs + s, px: D.cx + x, py: y, vs: 0, vx: 0, vy: 0 });
  // The rival about to attack, on its feet in the open, with the mech near
  // it: `led` is whether a rush will be aimed ahead of the mech.
  const about = (attack, led = 0, mech = [-20, 15]) => {
    const g = duel(), b = g.boss;
    Object.assign(b, { ai: 'roam', aiT: 0, restT: 0, next: attack === 'rush' ? 1 : 0, rushes: led, flying: false, planT: 1e9, dodgeT: 1e9 });
    put(b, 10, 10); put(g.player, mech[0], mech[1]);
    return g;
  };

  // Standing in the middle, doing nothing: what comes, and how it is announced.
  let g = duel(), b = g.boss, q = g.player;
  let r = play(g, 150, NONE, () => put(q, 0, 0));
  const windups = r.of('windup'), kinds = windups.map((e) => e.attack);
  const after = (e, type) => r.events.find((o) => o.type === type && o.t > e.t);
  ok('the rival attacks with its lance and with a rush, by turns', kinds.filter((k) => k === 'volley').length > 8 && kinds.filter((k) => k === 'rush').length > 8
    && kinds.every((k, i) => i === 0 || k === 'volley' || kinds[i - 1] === 'volley') && kinds.every((k) => k in CFG.RIVAL_WINDUP), kinds.join(' '));
  ok('it rests between one attack and the next', windups.every((e, i) => i === 0 || e.t - windups[i - 1].t > CFG.RIVAL_REST[0] + Math.min(...Object.values(CFG.RIVAL_WINDUP)) - DT));
  ok('a volley is announced before the first shot', windups.filter((e) => e.attack === 'volley').every((e) => { const f = after(e, 'efire'); return f && f.t - e.t >= CFG.RIVAL_WINDUP.volley - DT; }));
  ok('a rush is announced, and its line locks before it comes', windups.filter((e) => e.attack === 'rush').every((e) => {
    const lock = after(e, 'beamlock'), go = after(e, 'rush');
    return lock && go && Math.abs(go.t - e.t - CFG.RIVAL_WINDUP.rush) < DT * 1.5 && Math.abs(go.t - lock.t - CFG.RIVAL_RUSH_LOCK) < DT * 1.5;
  }) && CFG.RIVAL_RUSH_LOCK >= 0.3 && CFG.RIVAL_WINDUP.rush > CFG.RIVAL_RUSH_LOCK + 0.3);
  const hurts = r.of('hurt');
  ok('standing still is hit by both', hurts.some((e) => e.kind === 'shot') && hurts.some((e) => e.kind === 'rush'), hurts.map((e) => e.kind).join(' '));
  ok('the fight is the same every time, attacks and all', (() => { const h = duel(); const again = play(h, 150, NONE, () => put(h.player, 0, 0)); return again.events.length === r.events.length && h.boss.s === b.s && h.boss.x === b.x; })());

  // The volley: so many shots, after a sidestep, alternately led and not. The
  // mech is held where it is but "moving" across the rival's view, so the
  // lead can be told: how far to the side of the mech each shot is sent, as a
  // share of how far the mech would go in the time the shot takes.
  g = about('volley'); b = g.boss; q = g.player;
  const leads = [];
  let across = [0, 1], shots = 0;
  r = play(g, 3, NONE, (h) => {
    if (h.eShots.length > shots) {
      const sh = h.eShots[h.eShots.length - 1], t = Math.hypot(q.s - sh.s, q.x - sh.x, q.y - sh.y) / CFG.RIVAL_SHOT_SPEED, v = Math.hypot(q.vs, q.vx);
      leads.push(((sh.s + sh.vs * t - q.s) * across[0] + (sh.x + sh.vx * t - q.x) * across[1]) / (v * t));
    }
    shots = h.eShots.length;
    put(q, -20, 15);
    const d = Math.hypot(q.s - b.s, q.x - b.x);
    across = [-(q.x - b.x) / d, (q.s - b.s) / d];
    q.vs = across[0] * 30; q.vx = across[1] * 30;
  });
  const dashAt = r.of('foedash')[0], first = r.of('efire')[0];
  ok('a volley is so many shots from the lance, after a sidestep', leads.length === CFG.RIVAL_VOLLEY && r.of('windup').length === 1 && !!dashAt && dashAt.t < first.t, `${leads.length} shots`);
  ok('...alternately aimed ahead of the mech and nearly at it', leads.every((k, i) => (i % 2 ? k > 0.8 && k < 1.2 : k > 0.15 && k < 0.55)), leads.map((k) => k.toFixed(2)).join(' '));
  const circling = play(duel(), 120, { ...NONE, x: 1 }).of('hurt').filter((e) => e.kind === 'shot').length;
  ok('a mech that only circles is hit by the lance, again and again', circling >= 8, `${circling} times in two minutes`);
  const far9 = duel({ threat: 9 });
  ok('threat adds shots to the volley and hit points, and leaves the warnings alone', far9.boss.hp > CFG.RIVAL_HP && (() => {
    Object.assign(far9.boss, { ai: 'roam', aiT: 0, restT: 0, next: 0, planT: 1e9, dodgeT: 1e9 });
    const v = play(far9, 3, NONE, () => put(far9.player, 0, 0));
    return v.of('efire').length === CFG.RIVAL_VOLLEY + Math.floor(9 / CFG.THREAT_BOSS_VOLLEY) && v.of('efire')[0].t - v.of('windup')[0].t >= CFG.RIVAL_WINDUP.volley - DT;
  })());

  // The rush. Standing still: the line follows the mech, then locks.
  g = about('rush'); b = g.boss; q = g.player;
  const start = { s: b.s, x: b.x };
  let followed = true, wandered = 0, lockedDir = null, held = true, moved = 0, offLine = 0, speedy = true, lineLen = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 2.5, NONE, (h) => {
    const beam = h.beam;
    if (b.ai === 'windup') {
      wandered = Math.max(wandered, Math.hypot(b.s - start.s, b.x - start.x));
      // Half-way through the aim the mech is somewhere else: the line goes with it.
      if (beam.state === 'aim') { const d = Math.hypot(q.s - b.s, q.x - b.x); if ((beam.ds * (q.s - b.s) + beam.dx * (q.x - b.x)) / d < 0.9999) followed = false; }
      if (beam.state === 'aim' && b.aiT < 0.8 && b.aiT > CFG.RIVAL_RUSH_LOCK + 0.1) put(q, -20, 5);
      if (beam.state === 'lock') {
        if (!lockedDir) { lockedDir = [beam.ds, beam.dx, beam.dy]; lineLen = beam.len; put(q, -20, 16); }     // ...and steps off it once it has locked
        else if (beam.ds !== lockedDir[0] || beam.dx !== lockedDir[1]) held = false;
      }
    } else if (b.rushing && lockedDir) {
      const ms = b.s - b.ps, mx = b.x - b.px, m = Math.hypot(ms, mx, b.y - b.py);
      moved += m;
      if (m > EPS && (ms * lockedDir[0] + mx * lockedDir[1]) / m < 0.9999) offLine++;
      if (m > CFG.RIVAL_RUSH_SPEED * DT + EPS) speedy = false;
    }
  });
  ok('the rival holds still to rush, and its line follows the mech', b.attack === 'rush' && wandered < 2 && followed && r.of('windup').length === 1, `moved ${wandered.toFixed(2)}`);
  ok('...then locks, and does not follow any more', !!lockedDir && held && r.of('beamlock').length === 1);
  ok('it comes down the line, fast, and on past where it was aimed', offLine === 0 && speedy && Math.abs(moved - lineLen) < 0.01 && CFG.RIVAL_RUSH_SPEED > CFG.ARENA_DASH_SPEED
    && Math.abs(lineLen - (Math.hypot(30, 5) + CFG.RIVAL_RUSH_PAST)) < 0.01, `${moved.toFixed(2)} of ${lineLen.toFixed(2)}`);
  ok('a mech that has stepped off the line is not touched', r.of('hurt').length === 0 && r.of('open').length === 1 && !r.of('open')[0].parried);
  ok('the line never fires: it is only the warning', r.of('beam').length === 0 && g.beam === null);

  // Afterwards it is open: it stays where it stopped, slow to turn, and does nothing.
  g = about('rush'); b = g.boss; q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 0.6);
  const opened = r.of('open')[0];
  ok('standing on the line costs hull, once', r.of('hurt').length === 1 && r.of('hurt')[0].kind === 'rush' && q.hull === 1e9 - CFG.RIVAL_RUSH_DAMAGE && CFG.RIVAL_RUSH_DAMAGE > 1);
  const stopped = { s: b.s, x: b.x }, back = (b.face.s * (q.s - b.s) + b.face.x * (q.x - b.x)) / Math.hypot(q.s - b.s, q.x - b.x);
  const hp0 = b.hp, gap = Math.hypot(q.s - b.s, q.x - b.x);
  r = play(g, CFG.RIVAL_OPEN - (g.t - opened.t) - 0.05, (h) => ({ ...NONE, throttle: 1, blade: wouldCut(h, b) && h.player.bladeT <= 0 && !h.player.bladeHeld }));
  ok('it goes by the mech, and does not carry it along', gap > CFG.RIVAL_RUSH_PAST && gap < CFG.RIVAL_RUSH_PAST + 5, `${gap.toFixed(1)} past it`);
  ok('after a rush it is open: it stands where it stopped, with its back to the mech', !!opened && b.ai === 'open' && Math.hypot(b.s - stopped.s, b.x - stopped.x) < 0.5 && back < 0
    && r.of('windup').length === 0 && r.of('foedash').length === 0 && r.of('efire').length === 0, `facing ${back.toFixed(2)}`);
  ok('...and there is time to close and cut it', b.hp <= hp0 - q.bladeDamage && CFG.RIVAL_OPEN >= 0.8, `${hp0} to ${b.hp}`);
  r = play(g, 0.2 + CFG.RIVAL_REST[0] - 0.1);
  ok('...then it is away again, and rests before the next attack', b.ai === 'roam' && r.of('windup').length === 0);

  // A dash as it comes is the other way out.
  g = about('rush'); q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1, (h) => ({ ...NONE, x: 1, dash: !!h.boss.rushing }));
  ok('a dash across the line as the rush comes gets clear', r.of('dash').length === 1 && r.of('hurt').length === 0 && r.of('rush').length === 1);

  // Every other rush is aimed where a mech that keeps going will be.
  const strafed = (led, x) => { const h = about('rush', led); return play(h, CFG.RIVAL_WINDUP.rush + 1, { ...NONE, x }).of('hurt').filter((e) => e.kind === 'rush').length; };
  ok('a rush aimed at the mech misses one that keeps circling', strafed(0, 1) === 0 && strafed(0, -1) === 0);
  ok('...and the next is aimed where a circling mech will be', strafed(1, 1) === 1 && strafed(1, -1) === 1, `${strafed(1, 1)} and ${strafed(1, -1)}`);
  g = about('rush', 1); b = g.boss; q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1, (h) => ({ ...NONE, x: h.beam && h.beam.state === 'lock' || h.boss.rushing ? -1 : 1 }));
  ok('...so turning back when the line locks is the answer to it', r.of('hurt').length === 0 && r.of('rush').length === 1);
  const pair = duel(); Object.assign(pair.boss, { ai: 'roam', restT: 0, next: 1 });
  r = play(pair, 60, NONE, () => put(pair.player, 0, 0));
  ok('the rushes are aimed at the mech and ahead of it by turns', pair.boss.rushes >= 4 && pair.boss.lead === (pair.boss.rushes - 1) % 2);

  // Cover: it does not rush at what it cannot see, and what gets behind cover
  // while it aims is safe there.
  const island = D.cover.find((o) => o.name === 'island');
  g = about('rush', 0, [6, 75]); b = g.boss; q = g.player;
  put(b, 6, 20);
  r = play(g, 0.1);
  ok('it does not rush a mech behind cover: that gets the lance', b.attack === 'volley' && island.x0 > b.x && island.x1 < q.x);
  g = about('rush', 0, [-30, 30]); b = g.boss; q = g.player;
  put(b, 6, 20);
  let short = true, inside = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1.5, NONE, (h) => {
    if (b.ai === 'windup' && b.aiT < 0.8) put(q, 6, 75);
    if (h.beam && h.beam.state === 'lock' && h.beam.x + h.beam.dx * h.beam.len > island.x0 - R) short = false;
    if (inCover(b)) inside++;
  });
  ok('a rush stops at cover: the mech behind it is safe', b.attack === 'rush' && r.of('rush').length === 1 && short && inside === 0 && b.x < island.x0 && r.of('hurt').length === 0 && r.of('open').length === 1,
    `rival at ${(b.x - D.cx).toFixed(1)}, island from ${(island.x0 - D.cx).toFixed(1)}`);

  // --- The parry -----------------------------------------------------------------
  // The mech stands on the line and swings so many steps after the rush sets off.
  // `held`: what else is held, as a function of the sim. Also kept: how fast
  // each was going away from the other just after the blades met, and how far
  // apart they were then.
  const swingAt = (k, held = null) => {
    const h = about('rush', 0, [-24, 10]), hb = h.boss, hq = h.player;
    let since = -1, met = null;
    const res = play(h, CFG.RIVAL_WINDUP.rush + 0.8, () => {
      if (hb.rushing || since >= 0) since++;
      return { ...NONE, ...(held ? held(h) : null), blade: since === k };
    }, (hh, events) => {
      if (met || !events.some((e) => e.type === 'parry')) return;
      const d = Math.hypot(hq.s - hb.s, hq.x - hb.x), us = (hq.s - hb.s) / d, ux = (hq.x - hb.x) / d;
      met = { gap: d, mech: hq.vs * us + hq.vx * ux, rival: hb.vs * us + hb.vx * ux };
    });
    return { h, hb, hq, res, met, parried: res.of('parry').length, hurt: res.of('hurt').length };
  };
  const span = [];
  for (let k = 0; k < 40; k++) if (swingAt(k).parried) span.push(k);
  const window = span.length * DT;
  ok('a swing as the rush arrives parries it', span.length > 0 && span.every((k, i) => i === 0 || k === span[i - 1] + 1), `steps ${span[0]} to ${span[span.length - 1]}`);
  ok('...in a window a person can meet, and not by mashing', window >= 0.12 && window <= 0.3 && window < CFG.BLADE_TIME * 0.75, `${window.toFixed(3)} s`);
  ok('...too late, and the blades do not meet', swingAt(span[span.length - 1] + 6).parried === 0 && swingAt(span[span.length - 1] + 6).hurt === 1 && swingAt(-1).hurt === 1);
  const met = swingAt(span[span.length >> 1]);
  const pe = met.res.of('parry')[0], oe = met.res.of('open')[0];
  ok('a parry hurts neither', met.hurt === 0 && met.hq.hull === 1e9 && met.hb.hp === met.hb.maxHp && met.res.of('hit').length === 0 && met.res.of('shield').length === 0);
  const thrown = Math.hypot(met.hq.s - met.hb.s, met.hq.x - met.hb.x) - met.met.gap;
  ok('...and throws both back', !!pe && !!oe && oe.parried === true && met.met.mech > CFG.PARRY_PUSH * 0.9 && met.met.rival < -CFG.PARRY_PUSH * 0.9 && thrown > 8 && thrown < 30,
    `${thrown.toFixed(1)} further apart`);
  ok('...and leaves the rival open for longer', met.hb.ai === 'open' && met.hb.reeling && CFG.RIVAL_OPEN_PARRIED >= CFG.RIVAL_OPEN * 1.5
    && Math.abs(met.hb.aiT - (CFG.RIVAL_OPEN_PARRIED - (met.h.t - oe.t))) < DT * 1.5 && met.h.beam === null && !met.hb.rushing);
  // After the parry there is time to close and cut it.
  {
    const { h, hb, hq } = met;
    const hpBefore = hb.hp;
    const res = play(h, CFG.RIVAL_OPEN_PARRIED - (h.t - oe.t) - 0.05, (hh) => ({ ...NONE, throttle: 1, blade: wouldCut(hh, hb) && hh.player.bladeT <= 0 && !hh.player.bladeHeld }));
    ok('there is time after a parry to close and cut it, more than once', hb.ai === 'open' && hb.hp <= hpBefore - 2 * hq.bladeDamage && res.of('windup').length === 0, `${hpBefore} to ${hb.hp}`);
  }
  // The blade swinging by itself (a touch screen).
  const idle = swingAt(-2, (h) => ({ autoBlade: true, throttle: h.boss.ai === 'open' ? 1 : 0 }));
  const keen = swingAt(-2, (h) => ({ autoBlade: true, throttle: h.boss.rushing || (h.beam && h.beam.state === 'lock') ? 1 : 0 }));
  const before = (v, type) => v.res.of(type).filter((e) => e.t < v.res.of('open')[0].t).length;
  ok('the blade does not swing at a rush by itself', before(idle, 'swing') === 0 && idle.parried === 0 && idle.hurt === 1, `${before(idle, 'swing')} swings`);
  ok('...but it does cut the rival once that is open and the mech has closed with it', idle.res.of('swing').length > 0 && idle.hb.hp < idle.hb.maxHp);
  ok('...and flown at the rush, it parries', keen.parried === 1 && keen.hurt === 0, `${keen.res.of('swing').length} swings, ${keen.parried} parries`);
  ok('the autopilot never parries', (() => { const h = createSim(yard, { startArena: true }); return play(h, 300, pilot).of('swing').length === 0 && h.state === 'clear'; })());

  // --- Beaten, it breaks off -------------------------------------------------------
  g = duel(); b = g.boss; q = g.player;
  put(q, 0, 0);
  play(g, CFG.RIVAL_INTRO + 3, NONE, () => put(q, 0, 0));
  const score0 = g.score, salvage0 = g.salvage;
  b.hp = 0;
  let below = 0, risen = 0;
  r = play(g, 5, NONE, (h) => { if (h.leaving && b.y < FLOOR - EPS) below++; risen = Math.max(risen, Math.hypot(b.s - D.cs, b.x - D.cx, b.y - D.floorY)); });
  const kill = r.of('kill')[0], down = r.of('bossdown')[0], pass = r.of('shellpass')[0], clear = r.of('clear')[0];
  ok('beaten, the rival is not destroyed: it is still there, and the fight is won', !!kill && kill.beaten === true && kill.enemy === 'boss' && !!down && down.beaten === true
    && g.boss === null && g.leaving === b && !g.enemies.includes(b) && g.score === score0 + CFG.RIVAL_SCORE && g.salvage === salvage0 + CFG.SALVAGE.rival);
  ok('...it reels, then leaves through the shield before the stage is called clear', !!pass && !!clear && pass.t - down.t > CFG.RIVAL_REEL && pass.t < clear.t - 0.3
    && risen > D.radius + 20 && below === 0 && b.y > D.floorY + 40 && g.state === 'clear' && r.of('shellpass').length === 1, pass ? `out ${(pass.t - down.t).toFixed(2)} s after it is beaten` : 'never out');
  ok('...and nothing of its attacks is left behind', g.beam === null && g.eShots.length === 0 && r.of('efire').length === 0 && r.of('windup').length === 0 && r.of('hurt').length === 0 && !b.rushing);
  // (Stage 2's) Beaten in the air, it comes down onto the deck first, where
  // deck-part has it kneel: a foeland marked beaten, and only then it goes.
  g = duel(); b = g.boss; q = g.player;
  put(q, 0, 0);
  play(g, CFG.RIVAL_INTRO + 3, NONE, () => put(q, 0, 0));
  b.y = D.floorY + 14; b.vy = 0; b.grounded = false;
  b.hp = 0;
  r = play(g, 6, NONE);
  const fell = r.of('foeland').filter((e) => e.beaten), out = r.of('shellpass')[0], done = r.of('clear')[0];
  ok('beaten in the air on the deck, the rival comes down onto it before it leaves', fell.length === 1 && Math.abs(fell[0].y - D.floorY) < 0.5 && !!out && !!done
    && out.t - fell[0].t > CFG.RIVAL_REEL && done.t - out.t >= CFG.RIVAL_GONE - DT, fell.length ? `down ${(fell[0].t - r.of('bossdown')[0].t).toFixed(2)} s after it is beaten` : 'never down');
  g = about('rush'); b = g.boss;
  play(g, CFG.RIVAL_WINDUP.rush - 0.1);
  b.hp = 0;
  r = play(g, 1);
  ok('beaten while its rush is aimed, the line goes with it', g.beam === null && g.leaving === b && r.of('rush').length === 0 && r.of('hurt').length === 0);
  const wardenDown = createSim(stage, { startArena: true });
  wardenDown.player.hull = 1e9;
  play(wardenDown, 1);
  wardenDown.boss.hp = 0;
  r = play(wardenDown, 4);
  ok('the warden is destroyed, as before', r.of('kill')[0].beaten === false && r.of('bossdown')[0].beaten === false && wardenDown.leaving === null && wardenDown.state === 'clear');

  // --- The second phase ------------------------------------------------------------
  // The rival already in it and about to attack, as in about(), with the guns
  // silent unless asked for.
  const late = (attack, led = 0, mech = [-20, 15], guns = false) => {
    const h = about(attack, led, mech);
    Object.assign(h.boss, { phase: 2, hp: Math.floor(h.boss.maxHp / 2), next: ['swarm', 'rush', 'volley'].indexOf(attack), gunT: guns ? 0 : 1e9 });
    return h;
  };
  // How it changes: at half its hit points, once, and never part-way through
  // an attack or while it is open.
  g = about('rush'); b = g.boss; q = g.player;
  let changedFrom = null, was = b.ai, shifted = 0, shiftMoved = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 12, NONE, (h) => {
    if (b.ai === 'windup' && b.phase === 1) b.hp = b.maxHp / 2;
    if (b.ai === 'shift' && was !== 'shift') { changedFrom = was; shifted = h.t; }
    if (b.ai === 'shift' && h.t - shifted > 0.3) shiftMoved = Math.max(shiftMoved, Math.hypot(b.vs, b.vx, b.vy));
    was = b.ai;
  });
  const turned = r.of('phase'), opened1 = r.of('open')[0];
  ok('at half its hit points the rival changes, once', turned.length === 1 && b.phase === 2 && b.hp <= b.maxHp / 2);
  ok('...after the rush it was making, and the time it is open for that', changedFrom === 'roam' && !!opened1 && turned[0].t - opened1.t >= CFG.RIVAL_OPEN - DT, `from ${changedFrom}`);
  ok('...standing for a moment, and attacking only after it', CFG.RIVAL_SHIFT >= 0.8 && shiftMoved < 0.5 && r.of('windup')[1].t - turned[0].t >= CFG.RIVAL_SHIFT
    && r.of('gunmark')[0].t - turned[0].t > CFG.RIVAL_SHIFT && r.of('windup')[1].attack === 'swarm');
  g = duel(); b = g.boss; b.hp = b.maxHp / 2 + 1;
  r = play(g, 60, NONE, () => { put(g.player, 0, 0); });
  ok('above half there are no guns, no swarm, and no second rush', b.phase === 1 && r.of('phase').length === 0 && r.of('gunmark').length === 0 && r.of('foelasers').length === 0
    && r.of('skid').length === 0 && r.of('windup').every((e) => !e.again));
  const long = (seed) => { const h = duel({ seed }); h.boss.hp = h.boss.maxHp / 2; const v = play(h, 60, NONE, () => put(h.player, 0, 0)); return { h, v, is: [h.boss.s, h.boss.x, v.events.length].join() }; };
  const second = long(1);
  ok('the second phase is the same every time too', second.is === long(1).is && second.is !== long(2).is);
  const kinds2 = [second, long(2), long(3)].flatMap((o) => o.v.of('windup').filter((e) => !e.again).map((e) => e.attack));
  ok('in it there are three attacks, the swarm among them', ['swarm', 'rush', 'volley'].every((k) => kinds2.filter((j) => j === k).length >= 9), kinds2.join(' '));
  ok('quicker is still fair: every warning is long enough to act on', CFG.RIVAL_WINDUP.rush * CFG.RIVAL_QUICK.windup >= CFG.RIVAL_RUSH_LOCK + 0.3 && CFG.RIVAL_AGAIN >= CFG.RIVAL_RUSH_LOCK + 0.3
    && CFG.RIVAL_WINDUP.volley * CFG.RIVAL_QUICK.windup >= 0.4 && CFG.RIVAL_GUN_FUSE >= 1.2);

  // The rush comes twice. (The mech steps off each line once it has locked.)
  const aside = (h) => ({ ...NONE, x: h.beam && h.beam.state === 'lock' || h.boss.rushing ? 1 : 0 });
  g = late('rush'); b = g.boss;
  r = play(g, 4.2, aside);
  const twice = r.of('rush'), locks2 = r.of('beamlock'), again = r.of('windup').find((e) => e.again);
  ok('the rush comes twice, then it is open', twice.length === 2 && r.of('skid').length === 1 && r.of('open').length === 1 && r.of('open')[0].t > twice[1].t, `${twice.length} rushes, ${r.of('open').length} open`);
  ok('...the second announced and locked like the first', !!again && locks2.length === 2 && Math.abs(twice[1].t - again.t - CFG.RIVAL_AGAIN) < DT * 1.5 && Math.abs(twice[1].t - locks2[1].t - CFG.RIVAL_RUSH_LOCK) < DT * 1.5);
  ok('...and stepping off both lines is not touched', r.of('hurt').length === 0);
  const struck2 = play(late('rush'), 4.2).of('hurt');
  ok('standing for both is hit', struck2.length >= 1 && struck2.every((e) => e.kind === 'rush'));
  {
    const h = late('rush', 0, [-24, 10]), hb = h.boss;
    let since = -1;
    const res = play(h, 4, () => { if (hb.rushing || since >= 0) since++; return { ...NONE, blade: since === span[span.length >> 1] }; });
    ok('a parry ends it: the second rush does not come', res.of('parry').length === 1 && res.of('open').length === 1 && res.of('open')[0].parried
      && res.of('windup').filter((e) => e.t < res.of('open')[0].t + CFG.RIVAL_OPEN_PARRIED).length === 1 && res.of('skid').length === 0);
  }
  g = late('rush', 0, [-30, 30]); b = g.boss; q = g.player;
  put(b, 6, 20);
  r = play(g, 2.6, NONE, () => { if ((b.ai === 'windup' && b.aiT < 0.6) || b.ai !== 'windup') put(q, 6, 75); });
  ok('...and neither does it at a mech that has got behind cover', r.of('rush').length === 1 && r.of('open').length === 1 && r.of('hurt').length === 0, `${r.of('rush').length} rushes`);

  // The swarm.
  const swarm = (input, each, secs = 6) => { const h = late('swarm'); return { h, res: play(h, secs, input, each) }; };
  let sw = swarm(NONE);
  const waves = sw.res.of('foelasers'), wound = sw.res.of('windup')[0];
  ok('the swarm is announced, and comes in waves', wound.attack === 'swarm' && waves.length === CFG.RIVAL_SWARM_WAVES && waves[0].t - wound.t >= CFG.RIVAL_WINDUP.swarm * CFG.RIVAL_QUICK.windup - DT
    && Math.abs(waves[1].t - waves[0].t - CFG.RIVAL_SWARM_GAP) < DT * 1.5 && waves.every((e) => e.n === CFG.RIVAL_SWARM));
  const byLaser = (v) => v.res.of('hurt').filter((e) => e.kind === 'laser');
  ok('standing still, each wave costs hull once', byLaser(sw).length === CFG.RIVAL_SWARM_WAVES && sw.res.of('lockbreak').length === 0, `${byLaser(sw).length} hits`);
  ok('...with time to see it coming', byLaser(sw)[0].t - waves[0].t > 0.9);
  for (const x of [1, -1]) { sw = swarm({ ...NONE, x }, null, 3.6); ok(`circling does not shake it off (${x})`, byLaser(sw).length >= 1, `${byLaser(sw).length} hits`); }
  // One dash for each wave, pressed when its first laser is nearly there.
  const dodge = (h) => ({ ...NONE, x: 1, dash: h.eShots.some((sh) => sh.home && sh.flight < 0.3) && h.player.dashCd <= 0 });
  sw = swarm(dodge, null, 3.6);
  ok('a dash breaks every lock in the air, and gets clear', byLaser(sw).length === 0 && sw.res.of('lockbreak').length >= 1 && sw.res.of('lockbreak')[0].dash === true && sw.res.of('lockbreak')[0].n === CFG.RIVAL_SWARM,
    `${byLaser(sw).length} hits, ${sw.res.of('dash').length} dashes`);
  ok('...and the dash is back before the next wave lands', CFG.RIVAL_SWARM_GAP > CFG.DASH_COOLDOWN);
  {
    const h = late('swarm', 0, [6, 75]), hb = h.boss;
    put(hb, 6, 0);
    const v = play(h, 6, NONE, () => { put(hb, 6, 0); put(h.player, 6, 75); hb.shotCd = 1e9; });
    const broke = v.of('lockbreak');
    ok('cover breaks it too', v.of('foelasers').length === CFG.RIVAL_SWARM_WAVES && v.of('hurt').length === 0 && broke.length > 0 && broke.every((e) => !e.dash), `${v.of('hurt').length} hits`);
  }
  let strays = 0;
  swarm(NONE, (h) => { for (const sh of h.eShots) if ((sh.home && sh.y < D.floorY - EPS) || ![sh.s, sh.x, sh.y].every(Number.isFinite)) strays++; });
  ok('no laser on its way to the mech goes through the deck', strays === 0);

  // The ship's guns. One circle, with the rival kept out of it.
  const shell = (input, mech) => {
    const h = late('volley', 0, [0, 0], true), hb = h.boss;
    h.boss.restT = 1e9;
    put(h.player, 0, 0, mech?.y ?? FLOOR);
    return play(h, CFG.RIVAL_GUN_FUSE + 0.1, input, () => { hb.restT = 1e9; if (mech?.hold) put(h.player, 0, 0, mech.y); });
  };
  let sh1 = shell(NONE);
  const landed = sh1.of('gunland')[0], marked = sh1.of('gunmark')[0];
  ok('the ship\'s guns mark a circle where the mech is, then hit it', !!marked && Math.hypot(marked.s - D.cs, marked.x - D.cx) < 0.5 && landed.s === marked.s && landed.x === marked.x
    && Math.abs(landed.t - marked.t - CFG.RIVAL_GUN_FUSE) < DT * 1.5 && sh1.of('hurt').length === 1 && sh1.of('hurt')[0].kind === 'shell');
  ok('...at any height', shell(NONE, { y: 30, hold: true }).of('hurt').length === 1);
  ok('...but a mech that leaves the circle is safe', shell((h) => ({ ...NONE, throttle: h.guns.length && underGun(h.guns[0], h.player.s, h.player.x) ? -1 : 0 })).of('hurt').length === 0);
  ok('...and a dash\'s safety does not save one inside it', (() => {
    const h = late('volley', 0, [0, 0], true);
    put(h.player, 0, 0);
    return play(h, CFG.RIVAL_GUN_FUSE + 0.1, NONE, () => { h.boss.restT = 1e9; put(h.player, 0, 0); h.player.dashInv = 0.2; }).of('hurt').length === 1;
  })());
  const marksAll = second.v.of('gunmark');
  ok('the guns go on firing, and every circle is on the deck', marksAll.length > 30 && marksAll.every((e) => Math.hypot(e.s - D.cs, e.x - D.cx) <= D.radius - 4 + EPS), `${marksAll.length} circles in a minute`);
  g = late('swarm', 0, [0, 0], true); b = g.boss;
  play(g, 2.2);
  const waiting = g.guns.length + g.eShots.length;
  b.hp = 0;
  r = play(g, 3);
  ok('beaten, its lasers and the ship\'s guns stop with it', waiting > 0 && g.guns.length === 0 && g.eShots.length === 0 && r.of('gunland').length === 0 && r.of('hurt').length === 0 && g.state === 'clear');

  // --- Is it fair? Pilots with a person's reactions, who never parry ---------------
  const bout = (reaction, seed) => { const h = createSim(yard, { startArena: true, seed }); run(h, 300, slowPilot(reaction)); return h; };
  const quick = [1, 2, 3].map((seed) => bout(0.25, seed)), slowish = [1, 2, 3].map((seed) => bout(0.4, seed));
  const tell = (list) => list.map((h) => `${h.state} hull ${h.player.hull} ${h.t.toFixed(1)}s`).join(', ');
  ok('a pilot with quarter-second reactions beats the rival', quick.every((h) => h.state === 'clear'), tell(quick));
  ok('slower reactions still get through it', slowish.every((h) => h.state === 'clear'), tell(slowish));
  console.log(`rival against 0.25 s reactions: ${tell(quick)};  0.4 s: ${tell(slowish)}`);
}
