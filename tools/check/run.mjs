// run.mjs — the check's rules for the street on foot (src/run.js) and the
// lancers on it (src/lancer.js).

import { CFG } from '../../src/config.js';
import { makeRail } from '../../src/rail.js';
import { makeStage, PATHS, FLOOR_MARGIN } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { online } from '../../src/power.js';
import { STAND as RUN_STAND, onFoot, streetY } from '../../src/run.js';
import { lancersAhead, streetWarning } from '../../src/lancer.js';
import { pilot } from '../../src/pilot.js';
import { SLOTS, topMark, loadout } from '../../src/parts.js';
import { ok, run, clamp, DT, NONE } from './kit.mjs';

// --- Running on the path (src/run.js) -------------------------------------------
// The practice street: what it is laid out of, and the jump, slide and sidestep
// that get past it.
{
  const street = makeStage(1, { path: 'street' }), foot = street.sections.filter((q) => q.foot);
  const FROM = foot[0].from, TO = street.sections[street.sections.indexOf(foot[0]) + 1].from;
  ok('a path with no stage of its own can be tried, as practice', street.trial === 'path' && street.number === 3 && street.arena.boss === 'walker'
    && Object.keys(PATHS).every((name) => makeStage(1, { path: name }).sections.length > 0));
  let threw = false; try { makeStage(1, { path: 'nowhere' }); } catch (e) { threw = e instanceof RangeError; }
  ok('...and one that does not exist is refused', threw);
  ok('only a section marked for it is gone through on foot', foot.length === 1 && !onFoot(street, FROM - 1) && onFoot(street, FROM) && onFoot(street, TO - 1) && !onFoot(street, TO) && [1, 2].every((n) => makeStage(n).sections.every((q) => !q.foot)));
  {
    const r = makeRail(street.railPoints, 2, street.arena.entryS), a = [0, 0, 0];
    let lo = Infinity, hi = -Infinity;
    for (let s = 0; s < street.arena.entryS; s += 10) { r.toWorld(s, 0, streetY(street, s), a); lo = Math.min(lo, a[1]); hi = Math.max(hi, a[1]); }
    ok('the street lies level, and meets the plaza\'s paving', hi - lo < 0.4 && Math.abs(streetY(street, street.length) - street.arena.floorY) < 0.01, `${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  }

  // --- Its layout: every wreck is plainly one of three kinds, and there is a way past each row.
  const wrecks = street.obstacles.filter((o) => o.s0 > FROM && o.s0 < TO), F = streetY(street, FROM + 200);
  const kind = (o) => (o.y1 - F <= CFG.RUN_LOW + 1e-6 ? 'low' : o.y0 - F >= CFG.RUN_OVER - 1e-6 ? 'over' : o.y0 <= F + 1e-6 && o.y1 - F >= CFG.RUN_TALL - 1e-6 ? 'tall' : '?');
  const n = { low: 0, over: 0, tall: 0, '?': 0 }; for (const o of wrecks) n[kind(o)]++;
  ok('every wreck on the street is one to jump, one to slide under or one to run round', n['?'] === 0 && n.low > 2 && n.over > 2 && n.tall > 2, JSON.stringify(n));
  ok('none is so long that a mech that has run into it is hurt by it twice', wrecks.every((o) => o.s1 - o.s0 + 2 < CFG.HIT_INV * CFG.BASE_SPEED * CFG.THROTTLE_MIN * CFG.POWER_RUN));
  ok('there is time to see the first one after landing, and to look up after the last', wrecks[0].s0 - FROM > 120 && TO - wrecks[wrecks.length - 1].s1 > 80);
  const HW = street.tubeHW(FROM + 300) - CFG.PLAYER_RADIUS;
  ok('what is too tall to pass never closes the street', wrecks.filter((o) => kind(o) === 'tall').every((o) => {
    const row = wrecks.filter((q) => kind(q) === 'tall' && q.s0 < o.s1 && q.s1 > o.s0);
    for (let x = -HW; x <= HW; x += 0.25) if (row.every((q) => x < q.x0 - 1.8 || x > q.x1 + 1.8) ) return true;
    return false;
  }));
  ok('nothing is sent up, and no shells are laid, while the power is out', street.spawns.every((q) => q.type === 'turret' || q.type === 'lancer' || q.at < FROM - 100 || q.at >= TO) && street.barrages.length === 0);

  // --- One kind of wreck at a time, on an empty street.
  const EMPTY = { obstacles: [], spawns: [], falls: [] };
  const bare = (list = [], opts = {}) => {
    const g = createSim({ ...street, ...EMPTY, obstacles: list }, { startS: FROM - 60, ...opts });
    run(g, 2.2, NONE); g.events.length = 0;
    return g;
  };
  const watch = (g, seconds, input, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); if (each) each(g); all.push(...g.events); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const box = (s, len, x0, x1, y0, y1) => ({ kind: 'box', s0: s, s1: s + len, x0, x1, y0: F + y0, y1: F + y1, closing: null });
  const LOW = (s, len = 5) => box(s, len, -15, 15, 0, CFG.RUN_LOW), OVER = (s, len = 5) => box(s, len, -15, 15, CFG.RUN_OVER, 8), TALL = (s, x0, x1) => box(s, 8, x0, x1, 0, CFG.RUN_TALL);
  const fast = [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX];

  // Going dark: from flight to its feet.
  {
    const g = createSim({ ...street, ...EMPTY }, { startS: FROM - 60 }), p = g.player;
    const ev = watch(g, 3, { ...NONE, y: 0.4 });
    ok('the power goes as the mech comes into the section, and it lands running, unharmed', g.blackout && !p.power && p.grounded && p.hull === p.maxHull && of(ev, 'blackout').length === 1 && of(ev, 'powerout').length === 1 && of(ev, 'land').length === 1 && Math.abs(p.y - F - RUN_STAND) < 1e-6);
    ok('...and stands on the street, not over it', Math.abs(RUN_STAND - CFG.PLAYER_RADIUS - FLOOR_MARGIN) < 1e-9 && Math.abs(p.groundY - F) < 1e-6);
    const s0 = p.s; watch(g, 1, NONE);
    ok('...at a run\'s pace', Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN) < 0.02);
    const down = watch(g, 8, NONE);
    ok('running, it does not leave the ground', of(down, 'land').length === 0 && of(down, 'jump').length === 0 && of(down, 'step').length > 20);
  }
  // The street's floor rises and falls in the tube where sections meet: its feet keep to it.
  {
    const uneven = { ...street, ...EMPTY, tubeHH: (s) => 9 + 4 * Math.sin((s - FROM) / 60) };
    const g = createSim(uneven, { startS: FROM - 10 }), p = g.player; watch(g, 1.6, NONE);
    let off = 0; const ev = watch(g, 12, { ...NONE, throttle: 1 }, () => { off = Math.max(off, Math.abs(p.y - RUN_STAND - streetY(uneven, p.s))); });
    ok('its feet keep to a street that rises and falls', off < 1e-6 && of(ev, 'land').length === 0 && p.hull === p.maxHull, `${off}`);
  }

  // The jump.
  {
    const g = bare(), p = g.player; let top = 0;
    const ev = watch(g, 2, { ...NONE, y: 1 }, () => { top = Math.max(top, p.y - RUN_STAND - F); });
    ok('up is a jump, once for each press, and it comes down again', of(ev, 'jump').length === 1 && of(ev, 'land').length === 1 && p.grounded && top > CFG.RUN_LOW + 1 && top < CFG.RUN_TALL - 1, `${top.toFixed(1)} up`);
  }
  // How many seconds' worth of different moments to press does each wreck allow, at each pace?
  const window_ = (make, act, thr) => {
    let good = 0; const STEP = 1 / 40;
    for (let early = 0; early < 1.4; early += STEP) {
      const g = bare([make(FROM + 180)]), p = g.player; p.throttle = thr; p.mult = thr * CFG.POWER_RUN; p.hull = 9;
      watch(g, 12, (q) => { const t = (FROM + 180 - q.player.s) / (q.player.speed || 1); return t > 1.6 || q.player.s > FROM + 200 ? NONE : act(t, early); });
      if (p.hull === 9 && p.s > FROM + 190) good += STEP;
    }
    return good;
  };
  const tap = (y, hold) => (t, early) => ({ ...NONE, y: t <= early && t > early - hold ? y : 0 });
  for (const thr of fast) {
    const j = window_(LOW, tap(1, 0.1), thr), sl = window_(OVER, tap(-1, 0.1), thr), held = window_(OVER, tap(-1, 0.6), thr);
    ok(`a low wreck is jumped with time to spare, at ${thr}x`, j > 0.4, `${j.toFixed(2)} s of moments that work`);
    ok(`one that hangs is slid under, at ${thr}x`, sl > 0.2 && held > 0.6, `${sl.toFixed(2)} s tapped, ${held.toFixed(2)} s held`);
  }
  {
    const into = (o, input) => { const g = bare([o]); const ev = watch(g, 12, (q) => ((o.s0 - q.player.s) / q.player.speed < 0.3 ? input : NONE)); return { hurts: of(ev, 'hurt'), p: g.player, g }; };
    const L = LOW(FROM + 180), O = OVER(FROM + 180), T = TALL(FROM + 180, -15, 3);
    ok('run into, each of them costs one point of hull and some speed, and the mech runs on', [L, O, T].every((o) => { const r = into(o, NONE); return r.hurts.length === 1 && r.hurts[0].kind === 'crash' && r.p.hull === CFG.HULL - 1 && r.p.s > o.s1 + 50; }));
    ok('a low one cannot be slid under, nor one that hangs be jumped, nor a tall one either', into(L, { ...NONE, y: -1 }).hurts.length === 1 && into(O, { ...NONE, y: 1 }).hurts.length === 1 && into(T, { ...NONE, y: 1 }).hurts.length === 1 && into(T, { ...NONE, y: -1 }).hurts.length === 1);
    const g = bare([T]), ev = watch(g, 9, { ...NONE, x: 1 }); ok('a tall one is run round', of(ev, 'hurt').length === 0 && g.player.s > T.s1);
    // Come down on a low one and it is a floor.
    const tram = box(FROM + 180, 16, -4, 4, 0, CFG.RUN_LOW), h = bare([tram]); let on = 0;
    const ev2 = watch(h, 7, (q) => ({ ...NONE, y: tram.s0 - q.player.s < 12 && tram.s0 - q.player.s > 4 ? 1 : 0 }), (q) => { if (q.player.grounded && Math.abs(q.player.groundY - tram.y1) < 1e-6) on++; });
    ok('a long low one can be landed on and run along, and it drops off the end', on * DT > 0.05 && of(ev2, 'hurt').length === 0 && of(ev2, 'land').length === 2 && Math.abs(h.player.groundY - F) < 1e-6, `${(on * DT).toFixed(2)} s on it`);
  }

  // The slide.
  {
    const long = (input, list = []) => { const g = bare(list); let t = 0, most = 0; const ev = watch(g, 4, input, (q) => { t = q.player.slideT > 0 ? t + DT : 0; most = Math.max(most, t); }); return { most, ev, g }; };
    const tapped = long((g, i) => ({ ...NONE, y: i < 6 ? -1 : 0 })), kept = long({ ...NONE, y: -1 });
    ok('down is a slide: short for a tap, longer held, and no longer than that', of(tapped.ev, 'slide').length === 1 && Math.abs(tapped.most - CFG.RUN_SLIDE[0]) < 0.03 && of(kept.ev, 'slide').length === 1 && Math.abs(kept.most - CFG.RUN_SLIDE[1]) < 0.03 && kept.g.player.slideT === 0, `${tapped.most.toFixed(2)} and ${kept.most.toFixed(2)} s`);
    const roof = long((g, i) => ({ ...NONE, y: i > 60 && i < 70 ? -1 : 0 }), [OVER(FROM + 74, 60)]);
    ok('it never ends underneath something', of(roof.ev, 'hurt').length === 0 && roof.most > CFG.RUN_SLIDE[1] * 1.2 && roof.g.player.s > FROM + 136, `${roof.most.toFixed(2)} s`);
    const cut = long((g, i) => ({ ...NONE, y: i < 12 ? -1 : i < 40 ? 1 : 0 }));
    ok('a jump cuts it short', of(cut.ev, 'jump').length === 1 && cut.most < CFG.RUN_SLIDE[0] * 0.6);
    const wait = long((g) => { const s = g.player.s - (FROM + 74); return { ...NONE, y: s < -7 ? 0 : s < 1 ? -1 : 1 }; }, [OVER(FROM + 74, 20)]);
    ok('...but not up into what is over it: that waits until it is clear', of(wait.ev, 'hurt').length === 0 && of(wait.ev, 'jump').length === 1 && of(wait.ev, 'jump')[0].s > FROM + 93, `${JSON.stringify(of(wait.ev, 'jump'))}`);
    const air = (y) => { const g = bare(); watch(g, 0.2, { ...NONE, y: 1 }); let t = 0; const ev = watch(g, 1.5, (q) => ({ ...NONE, y }), (q) => { if (!q.player.grounded) t += DT; }); return { t, ev }; };
    const dive = air(-1), fall = air(0);
    ok('down in the air brings it down sooner, into a slide', dive.t < fall.t * 0.75 && of(dive.ev, 'slide').length === 1 && of(fall.ev, 'slide').length === 0, `${dive.t.toFixed(2)} against ${fall.t.toFixed(2)} s`);
  }

  // Across the street, and the sidestep.
  {
    const g = bare(), p = g.player, x0 = p.x; watch(g, 0.5, { ...NONE, x: 1 });
    ok('it runs from side to side, a little slower than it flies', p.x - x0 > CFG.RUN_ACROSS * 0.4 && CFG.RUN_ACROSS < CFG.MOVE_SPEED && p.grounded);
    const dashTo = (power) => { const h = power ? createSim({ ...street, ...EMPTY }, { startS: 300 }) : bare(); const q = h.player, a = q.x; const ev = watch(h, CFG.DASH_TIME, { ...NONE, x: 1, dash: true }); return { d: q.x - a, ev, q }; };
    const side = dashTo(false), air = dashTo(true);
    ok('a dash is a sidestep on its legs: not as far, flat, and as safe', of(side.ev, 'dash').length === 1 && side.d > 5 && side.d < air.d * 0.85 && side.q.grounded && side.q.dashInv > 0, `${side.d.toFixed(1)} against ${air.d.toFixed(1)}`);
    const h = bare(); ok('with no direction it does nothing', watch(h, 1, { ...NONE, dash: true }).every((e) => e.type === 'step') && !h.player.boosting);
    const u = bare(); ok('...and up or down is no direction for it', of(watch(u, 0.2, (q, i) => ({ ...NONE, y: -1, dash: i > 2 })), 'dash').length === 0);
  }

  // --- Nothing of theirs works either, and everything of the mech's is out to the end.
  {
    const full = loadout(Object.fromEntries(SLOTS.map((q) => [q.id, topMark(q.id)])));
    const g = createSim(street, { startS: FROM - 250, loadout: full }), p = g.player;
    p.hull = p.maxHull = 99;
    const before = watch(g, 3.5, (q) => ({ ...pilot(q), auto: false, throttle: 1 }));
    ok('(they were flying and firing up to then)', of(before, 'efire').length > 0);
    while (!g.blackout) watch(g, DT, pilot(g));
    ok('what was in the air comes down, and its shots with it', g.enemies.every((e) => e.type === 'turret' || e.type === 'lancer') && g.eShots.length === 0);
    let shots = 0, locks = 0, boosts = 0, aims = 0;
    const mash = (q, i) => ({ ...pilot(q), fire: i % 50 < 25, lasers: i % 70 < 20, auto: i % 400 < 200 });
    const seen = []; while (g.blackout) seen.push(...watch(g, DT, (q) => mash(q, Math.round(q.t / DT)), (q) => { shots += q.eShots.length + q.pShots.length; locks += p.locks.length; boosts += p.boosting ? 1 : 0; aims += q.target ? 1 : 0; }));
    ok('nothing shoots in the dark: not the mech, not the turrets', shots === 0 && of(seen, 'efire').length === 0 && of(seen, 'fire').length === 0 && locks === 0 && boosts === 0 && aims === 0, `${shots}, ${locks}, ${boosts}, ${aims}`);
    ok('...and the trigger clicks', of(seen, 'dry').length > 20);
    ok('the blade cuts the dead turrets it passes, and the lancers', ['turret', 'lancer'].every((k) => of(seen, 'kill').filter((e) => e.enemy === k).length > 1) && of(seen, 'kill').every((e) => e.blade), `${of(seen, 'kill').map((e) => e.enemy)}`);
    // Out at the end: the thrusters, and then the rest in turn.
    const back = [...seen.filter((e) => e.type === 'powerback')];
    const at = {}, t0 = g.t - DT; let high = -99;
    ok('the power is back at the end of it, in turn', back.length === 1 && back[0].inTurn && p.power && !online(p, 'rifle') && !online(p, 'lasers') && !online(p, 'shield'));
    const wake = watch(g, 2.6, (q) => ({ ...NONE, fire: Math.round(q.t / DT) % 30 < 15 }), (q) => { for (const k of ['rifle', 'lasers', 'shield']) if (at[k] === undefined && online(p, k)) at[k] = q.t - t0; if (q.t - t0 < 0.8) high = Math.max(high, p.y - streetY(street, p.s) - RUN_STAND); });
    ok('...the thrusters first, and it leaps off the street, with nothing held', high > 5 && of([...seen.slice(-40), ...wake], 'takeoff').length === 1 && !p.grounded, `${high.toFixed(1)} up in 0.8 s`);
    ok('...then the rifle, the lasers, and the shield, charged', Object.entries(CFG.POWER_WAKE).every(([k, t]) => Math.abs(at[k] - t) < 0.05) && of(wake, 'online').map((e) => e.what).join() === 'rifle,lasers,shield' && p.shield === p.shieldMax && of(wake, 'fire').length > 0, JSON.stringify(at));
    const none = createSim({ ...street, ...EMPTY }, { startS: TO - 30 }); ok('...which is not spoken of by a mech that has none', watch(none, 4, NONE).filter((e) => e.type === 'online').every((e) => e.what !== 'shield'));
  }

  // --- What is still coming down as the mech lands (stepFalls in src/run.js) ------
  ok('the first of the wreckage comes down before any is met lying there, on clear street', street.falls.length >= 3 && street.falls.every((f) => f.s > FROM + 40 && f.s + CFG.RUN_FALLS[f.kind].r < wrecks[0].s0) && street.falls.some((f) => f.x === undefined));
  ok('all of it is low enough to jump', Object.values(CFG.RUN_FALLS).every((f) => f.body[2] <= CFG.RUN_LOW));
  {
    const drop = (kind, input, thr = 1, x) => {
      const g = createSim({ ...street, ...EMPTY, falls: [{ s: FROM + 260, x, kind }] }, { startS: FROM - 60 }), p = g.player; p.throttle = thr; p.hull = 9;
      let marked = 0, left = 0, gone = 0, where = null, said = '';
      const ev = watch(g, 14, (q) => { const f = q.falls[0]; return p.s > FROM + 330 || !f ? NONE : typeof input === 'function' ? input(q, f) : input; }, (q) => { const f = q.falls[0], w = streetWarning(q); if (w && !said) said = `${w.what} ${w.t.toFixed(1)} ${f && !f.down}`; if (f && !f.down) { if (!marked) { marked = q.t; left = f.t; where = { s: f.s, x: f.x }; } } else if (f && !gone) gone = q.t - marked; });
      return { g, ev, hurts: of(ev, 'hurt').map((e) => e.kind).join(), gone, where, left, said };
    };
    for (const kind of Object.keys(CFG.RUN_FALLS)) for (const thr of fast) {
      const r = CFG.RUN_FALLS[kind].r, stay = drop(kind, NONE, thr);
      ok(`a falling ${kind} lands as the mech gets there, at ${thr}x, a second and a half after its circle appears`, stay.hurts === 'wreck' && Math.abs(stay.gone - CFG.RUN_FALL_FUSE) < 0.03 && of(stay.ev, 'fallmark').length === 1 && of(stay.ev, 'falldown').length === 1, `${stay.hurts}, ${stay.gone.toFixed(2)} s`);
      const late = (x) => drop(kind, (q, f) => (f.t < (r > 6 ? 1 : 0.8) && !f.down ? { ...NONE, x } : NONE), thr);
      ok('...and there is time to run out of it, either way', late(1).hurts === '' && late(-1).hurts === '', `${late(1).hurts} ${late(-1).hurts}`);
    }
    const brake = drop('flyer', (q, f) => ({ ...NONE, throttle: -1, y: f.down && f.s - q.player.s < 9 && f.s - q.player.s > 4 ? 1 : 0 })), sprint = drop('flyer', { ...NONE, throttle: 1 });
    ok('...or brake short of it and jump what lies there, or be past it', brake.hurts === '' && of(brake.ev, 'jump').length === 1 && sprint.hurts === '', `${brake.hurts} / ${sprint.hurts}`);
    ok('not jumped, it is run into', drop('flyer', { ...NONE, throttle: -1 }).hurts === 'crash');
    const h = brake.g; ok('...as one of the things in the way, in their order', h.obstacles.length === 1 && h.obstacles[0].s0 === FROM + 260 - CFG.RUN_FALLS.flyer.body[1]);
    ok('one with a place of its own comes down there, and one with none where the mech is', drop('flyer', NONE, 1, 8).where.x === 8 && Math.abs(drop('flyer', NONE).where.x) < 1e-6 && drop('flyer', NONE, 1, 8).hurts === '');
    ok('the HUD can say so to a mech that will be under it, from the first, and says nothing to one that will not', drop('flyer', NONE).said === `fall ${CFG.RUN_FALL_FUSE.toFixed(1)} true` && drop('flyer', NONE, 1, 8).said === '', `${drop('flyer', NONE).said} / ${drop('flyer', NONE, 1, 8).said}`);
    const full = createSim(street, { startS: FROM - 20 }); full.player.hull = 99; watch(full, 8, pilot);
    ok('what is in the way stays in order as more of it lands', full.obstacles.length === street.obstacles.length + street.falls.length && full.obstacles.every((o, i, l) => !i || l[i - 1].s0 <= o.s0));
  }

  // --- The lancers (src/lancer.js) ------------------------------------------------
  {
    const all = street.spawns.filter((q) => q.type === 'lancer'), lone = all.filter((q) => !q.wall), rows = [...new Set(all.filter((q) => q.wall).map((q) => q.s))].sort((a, b) => a - b);
    ok('lancers stand only where the mech is on foot, and not before the power goes', lone.length >= 6 && all.every((q) => onFoot(street, q.s) && q.at >= FROM && q.s - q.at > 60) && [1, 2].every((n) => makeStage(n).spawns.every((q) => q.type !== 'lancer')));
    ok('there are two or three roadblocks, the last at the end', rows.length >= 2 && rows.length <= 3 && TO - rows[rows.length - 1] < 80 && wrecks.every((o) => o.s1 < rows[rows.length - 1]), rows.join(', '));
    ok('every one stands clear of the wreckage, and each can be seen coming', all.every((q) => wrecks.every((o) => o.s1 < q.s - 18 || o.s0 > q.s + 14 || (q.x > o.x1 + 2 && o.s0 > q.s - 2) || (q.x < o.x0 - 2 && o.s0 > q.s - 2))), all.filter((q) => wrecks.some((o) => o.s1 >= q.s - 18 && o.s0 <= q.s + 14)).map((q) => q.s - FROM).join(', '));
    const shields = all.filter((q) => q.wall && q.s === rows[0]).map((q) => q.x).sort((a, b) => a - b), half = CFG.ROADBLOCK_BODY[0], gaps = shields.map((x, i) => (i ? x - shields[i - 1] : x - -street.tubeHW(rows[0]) - 2 + half) - 2 * half);
    ok('a roadblock leaves no gap a mech could get through', shields.length > 4 && gaps.every((w) => w < CFG.PLAYER_RADIUS * 1.6), gaps.map((w) => w.toFixed(1)).join(' '));

    // One of them, or a roadblock, on an empty street.
    const S = FROM + 200;
    const meet = (input, { x = 0, at = 0, thr = 1, wall = false, level = 1, variant, pace, each, secs = 13 } = {}) => {
      const spawns = wall ? all.filter((q) => q.s === rows[0]).map((q) => ({ ...q, s: S, at: FROM })) : [{ type: 'lancer', s: S, x, at: FROM }];
      const g = createSim({ ...street, ...EMPTY, spawns }, { startS: FROM - 60, loadout: loadout({ blade: level }) }), p = g.player; p.throttle = thr; p.hull = 9; p.x = at;
      let least = Infinity, e = null;
      const ev = watch(g, secs, (q) => {
        if (!e && q.enemies.length) { e = q.enemies[0]; if (variant) { e.variant = variant; const K = variant === 'elite' ? CFG.ELITE : CFG.ARMOURED; e.hp = e.was = Math.ceil(e.hp * K.hp); if (variant === 'elite') { e.pace = K.fire; e.lead = K.lead; } } if (pace) e.pace = pace; }
        return p.s > S + 12 || !q.blackout ? NONE : typeof input === 'function' ? input(q, e, (S - p.s) / p.speed) : input;
      }, (q) => { if (each) each(q, e); if (q.enemies.includes(e)) least = Math.min(least, e.hp); });
      return { g, ev, p, e, hurts: of(ev, 'hurt').map((h) => h.kind).join(), kills: of(ev, 'kill'), least };
    };
    const still = meet(NONE);
    ok('a lancer winds up as the mech comes, locks, thrusts, and that costs a point of hull', of(still.ev, 'lancewind').length === 1 && of(still.ev, 'lancelock').length === 1 && of(still.ev, 'lancethrust').length === 1 && still.hurts === 'pike' && still.p.hull === 9 - CFG.LANCER_DAMAGE && still.p.s > S + 50, still.hurts);
    for (const thr of fast) {
      const t = {}; let eta = 0; const r = meet(NONE, { thr, each: (g, e) => { if (e && e.act !== 'stand' && !t[e.act]) { t[e.act] = g.t; if (e.act === 'thrust') eta = (e.body.s0 - CFG.PLAYER_RADIUS - g.player.s) / g.player.speed; } if (e && e.locked && !t.lock) t.lock = g.t; } });
      ok(`...in its own time, just before the mech gets to it, at ${thr}x`, Math.abs(t.thrust - t.wind - CFG.LANCER_WIND) < 0.03 && Math.abs(t.thrust - t.lock - CFG.LANCER_LOCK) < 0.03 && Math.abs(eta - CFG.LANCER_EARLY) < 0.03 && r.hurts === 'pike', `${(t.thrust - t.wind).toFixed(2)} s, ${eta.toFixed(3)} s before`);
    }
    // How many seconds' worth of moments to press does each way past it allow?
    const moments = (act, o) => { let good = 0; const STEP = 1 / 60; for (let early = 0; early < 1; early += STEP) if (meet((q, e, t) => act(t, early), { secs: 9 / Math.min(1, o.thr || 1), ...o }).hurts === '') good += STEP; return good; };
    const swing = (t, early) => ({ ...NONE, blade: t <= early && t > early - 0.1 }), hop = (t, early) => ({ ...NONE, y: t <= early && t > early - 0.1 ? 1 : 0 }), slip = (t, early) => ({ ...NONE, x: t <= early && t > early - 0.1 ? 1 : 0, dash: t <= early && t > early - 0.1 });
    for (const thr of fast) {
      const cut = moments(swing, { thr }), over = moments(hop, { thr }), side = moments(slip, { thr }), row = moments(swing, { thr, wall: true });
      ok(`it is cut first, jumped, or sidestepped, with time to spare, at ${thr}x`, cut > 0.15 && over > 0.15 && side > 0.3, `${cut.toFixed(2)}, ${over.toFixed(2)} and ${side.toFixed(2)} s of moments that work`);
      ok(`...and so is a roadblock cut through, at ${thr}x`, row > 0.2, `${row.toFixed(2)} s`);
    }
    ok('but not slid under', meet((q, e, t) => ({ ...NONE, y: t < 0.4 ? -1 : 0 })).hurts === 'pike');
    const felled = meet((q, e, t) => swing(t, 0.3));
    ok('a plain one falls to one cut of the first blade, for score and salvage', felled.kills.length === 1 && felled.kills[0].blade && felled.kills[0].enemy === 'lancer' && felled.g.salvage === CFG.SALVAGE.lancer && of(felled.ev, 'swing').length === 1 && of(felled.ev, 'lancethrust').length === 0);

    // Off its strip: from the moment that locks, either way, wherever the mech is to it.
    {
      let bad = ''; for (const thr of fast) for (const at of [-5, -2.5, 0, 2.5, 5]) for (const x of [-1, 1]) { const r = meet((q, e) => ({ ...NONE, x: e && e.locked ? x : 0 }), { thr, at }); if (r.hurts) bad += ` ${thr}x from ${at} to ${x}`; if (!of(r.ev, 'lancethrust').length) bad += ' no thrust'; }
      ok('from the moment its strip locks there is time to run off it, either way', bad === '', bad);
      const follow = meet((q, e) => ({ ...NONE, x: e && e.act === 'wind' && !e.locked ? 0.6 : 0 })); ok('...and until then it turns with the mech', follow.hurts === 'pike' && follow.e.dir.x > 0.3, `${follow.hurts} ${follow.e.dir.x.toFixed(2)}`);
      const past = meet(NONE, { at: CFG.LANCER_NEAR + 1 }); ok('one that the mech passes wide of lets it by', of(past.ev, 'lancewind').length === 0 && past.hurts === '');
      ok('its pike reaches no further than the first blade does', CFG.LANCER_REACH <= CFG.BLADE_REACH[1] + CFG.LANCER_RADIUS);
    }
    // Run into.
    {
      const r = meet((q, e) => ({ ...NONE, dash: false, y: 0 }), { at: CFG.LANCER_WIDE + 0.05, each: (q, e) => { if (e) { e.act = 'spent'; } } });
      ok('one on its feet is a crash to run into, and is bowled over for nothing', r.hurts === (Math.abs(r.p.x) < CFG.LANCER_BODY[0] + CFG.PLAYER_RADIUS * 0.8 ? 'crash' : '') && of(r.ev, 'barge').length === (r.hurts ? 1 : 0) && r.kills.length === 0 && r.hurts === 'crash', r.hurts);
    }
    // Armoured and elite ones.
    for (const [variant, cuts] of [['armoured', [2, 2, 1]], ['elite', [2, 1, 1]]]) for (let level = 1; level <= 3; level++) {
      const r = meet((q, e, t) => swing(t, 0.3), { variant, level }), felled1 = r.kills.length === 1;
      ok(`${variant}: ${cuts[level - 1]} from blade ${level}, and the first breaks its thrust`, felled1 === (cuts[level - 1] === 1) && r.hurts === '' && of(r.ev, 'lancethrust').length === 0 && (felled1 || (of(r.ev, 'reel').length === 1 && Math.ceil(r.least / CFG.BLADE_DAMAGE[level]) === cuts[level - 1] - 1)), `${r.kills.length} felled, ${r.hurts}`);
    }
    ok('slowed right down, there is time to cut it twice', [0.65, 0.6, 0.55, 0.5].some((from) => meet((q, e, t) => ({ ...NONE, blade: t < from && Math.round(q.t / DT) % 12 < 6 }), { variant: 'armoured', thr: CFG.THROTTLE_MIN }).kills.length === 1));
    {
      const quick = (o) => { const t = {}; const r = meet(NONE, { ...o, each: (g, e) => { if (e && !t[e.act]) t[e.act] = g.t; } }); return { r, wind: t.thrust - t.wind }; };
      const elite = quick({ variant: 'elite' }), mad = quick({ variant: 'elite', pace: 0.1 });
      ok('an elite winds up sooner, and none quicker than can be answered', elite.wind < CFG.LANCER_WIND * 0.75 && mad.wind >= CFG.LANCER_WIND_LEAST - 0.02 && CFG.LANCER_WIND_LEAST > CFG.LANCER_LOCK + 0.1, `${elite.wind.toFixed(2)} and ${mad.wind.toFixed(2)} s`);
      const drift = (variant) => meet((q, e) => ({ ...NONE, x: e && e.act === 'wind' ? 0.5 : 0 }), { variant, at: -4 }).hurts; ok('...and leads a mech that keeps going one way', drift('elite') === 'pike' && drift() === '', `${drift('elite')} / ${drift()}`);
    }
    // A roadblock.
    {
      const tries = [['nothing', NONE], ['a jump', (q, e, t) => hop(t, 0.35)], ['a slide', (q, e, t) => ({ ...NONE, y: t < 0.4 ? -1 : 0 })], ['a sidestep', (q, e, t) => slip(t, 0.15)]];
      for (const [name, input] of tries) { const r = meet(input, { wall: true }); ok(`a roadblock met with ${name} is a wall: one crash, and through`, r.hurts === 'crash' && of(r.ev, 'barge').length >= 1 && r.kills.length === 0 && r.p.s > S + 50, `${r.hurts}, ${of(r.ev, 'barge').length} down`); }
      let bad = ''; for (const thr of fast) for (let at = -HW; at <= HW; at += HW / 11) for (const auto of [false, true]) { const r = meet((q, e, t) => (auto ? { ...NONE, autoBlade: true } : swing(t, thr > 1 ? 0.28 : 0.3)), { wall: true, at, thr }); if (r.hurts || of(r.ev, 'barge').length) bad += ` ${thr}x at ${at.toFixed(1)}${auto ? ' by itself' : ''}`; }
      ok('one swing opens a way through it, anywhere across the street, with the first blade', bad === '', bad);
      const there = [1, 2, 3, 4, 5, 6].flatMap((seed) => { const g = createSim(street, { startS: FROM - 20, threat: 16, seed }); g.player.hull = 99; watch(g, 8, pilot); return g.enemies.filter((e) => e.type === 'lancer'); }), row = there.filter((e) => e.wall), others = there.filter((e) => !e.wall);
      ok('...whatever the threat, though others come armoured', row.length > 4 && row.every((e) => !e.variant && e.hp <= CFG.BLADE_DAMAGE[1]) && others.some((e) => e.variant));
    }
    // What the HUD is told.
    {
      const says = {}; meet(NONE, { each: (g, e) => { const w = lancersAhead(g); if (w) says[e.act] = w; } }); const wide = meet(NONE, { at: 7.5, each: (g) => { if (lancersAhead(g)) says.wide = 1; } });
      ok('the HUD can say that one is winding up, and nothing of one that is not', says.wind && says.wind.what === 'pike' && says.wind.on && !says.stand && !says.wide && wide.hurts === '', JSON.stringify(says));
      let t0 = 0; meet(NONE, { wall: true, each: (g) => { const w = lancersAhead(g); if (w && !t0) t0 = w.t; if (w && w.what !== 'shields') t0 = -1; } }); ok('...and that a roadblock is coming, two seconds ahead', Math.abs(t0 - CFG.ROADBLOCK_TOLD) < 0.05, `${t0}`);
    }
  }

  // --- The whole of it, run by the autopilot at every pace: it can be done without a scratch.
  const through = (thr, opts, input = pilot) => {
    const g = createSim(street, { startS: FROM - 20, ...opts }), hits = []; let n = 0;
    while (g.state === 'play' && g.player.s < TO && n++ < 120 * 120) { const i = input(g, n); if (thr) i.throttle = clamp((thr - g.player.throttle) * 8, -1, 1); step(g, i, DT); for (const e of g.events) if (e.type === 'hurt') hits.push(`${e.kind} at ${Math.round(g.player.s - FROM)}`); g.events.length = 0; }
    return { g, hits, secs: n * DT };
  };
  for (const thr of [0.6, 0.8, 1, 1.2, 1.4, 1.6]) { const r = through(thr, {}); ok(`the street can be run without a scratch, at ${thr}x`, r.hits.length === 0 && r.g.player.s >= TO, r.hits.join(', ')); }
  for (const threat of [4, 10, 16]) {
    const hurts = []; let reeled = 0; for (const thr of [0.6, 1, 1.6]) for (let seed = 1; seed <= 4; seed++) { const r = through(thr, { threat, seed }); hurts.push(...r.hits.map((h) => `${thr}x: ${h}`)); if (r.g.player.s < TO) hurts.push('lost'); reeled += r.g.enemies.length; }
    ok(`...and at threat ${threat}, with the first blade, at any pace`, hurts.length === 0, hurts.join(', '));
  }
  const usual = through(1, {}).secs;
  ok('at the usual pace it takes about forty seconds', usual > 34 && usual < 46, `${usual.toFixed(1)} s`);
  ok('...and with the mech doing nothing it is not got through', through(0, {}, () => ({ ...NONE })).g.state === 'dead');
  // Hands all over the controls: never off the street, never through it, never stopped.
  {
    let bad = '', seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < 6 && !bad; k++) {
      let held = { ...NONE };
      const g = createSim(street, { startS: FROM - 20, seed: k + 1 }), p = g.player; p.hull = 1e9;
      for (let i = 0; i < 70 / DT && p.s < TO + 60; i++) {
        if (i % 14 === 0) held = { ...NONE, x: Math.round(rnd() * 2 - 1), y: Math.round(rnd() * 2 - 1), throttle: Math.round(rnd() * 2 - 1), dash: rnd() < 0.3, blade: rnd() < 0.3, fire: rnd() < 0.5 };
        const s = p.s; step(g, held, DT); g.events.length = 0;
        if (!(p.s > s)) bad = 'stopped'; if (Math.abs(p.x) > street.tubeHW(p.s)) bad = 'off the side';
        if (p.y - RUN_STAND < streetY(street, p.s) - 0.02) bad = `under the street at ${p.s}`; if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite)) bad = 'not a number';
        if (!p.power && p.grounded && Math.abs(p.y - RUN_STAND - p.groundY) > 1e-6) bad = 'off its feet';
      }
      if (p.s < TO) bad = bad || 'did not get there';
    }
    ok('whatever is held it stays on the street and goes on', !bad, bad);
  }
  // And the rest of the practice, to the plaza and the walker.
  {
    const g = createSim(street, { seed: 2 }); let n = 0; while (g.state === 'play' && g.mode === 'path' && n++ < 130 / DT) { step(g, pilot(g), DT); g.events.length = 0; }
    ok('the autopilot gets from the tunnel to the plaza, where the walker is', g.mode === 'arena' && g.boss && g.boss.kind === 'walker' && g.player.power, `${g.state} at ${Math.round(g.player.s)}`);
  }
}
