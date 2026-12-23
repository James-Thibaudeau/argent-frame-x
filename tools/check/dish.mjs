// dish.mjs — the check's rules for the shield station's dish (src/dish.js),
// where the rival is fought a third time.

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { beamLength } from '../../src/arena.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { DISH_ATTACKS, dishWarning, inFan, inMark, shake, underBowl } from '../../src/dish.js';
import { SUITES } from '../../src/score.js';
import { ok, DT, NONE } from './kit.mjs';

// --- The shield station's dish, and the rival a third time (src/dish.js) ------------
// Like the core, the dish is tried in stage 1's place as practice, until stage 6
// can be flown.
{
  const yard = makeStage(1, { arena: 'dish' }), A = yard.arena, EPS = 1e-6;
  const STAND = CFG.ARENA_STAND, FLOOR = A.floorY + STAND, M = CFG.DISH_MOUNT, B = CFG.DISH_BOWL;
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 100; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  // Where things are is said from the middle of the arena.
  const put = (body, s, x, y = FLOOR) => Object.assign(body, { s: A.cs + s, x: A.cx + x, y, ps: A.cs + s, px: A.cx + x, py: y, vs: 0, vx: 0, vy: 0 });
  const named = (list, name) => list.filter((o) => o.name === name);
  const span = (list, k) => Math.max(...list.map((o) => o[k + '1'])) - Math.min(...list.map((o) => o[k + '0']));
  const overlaps = (o, q) => o.s0 < q.s1 && q.s0 < o.s1 && o.x0 < q.x1 && q.x0 < o.x1 && o.y0 < q.y1 && q.y0 < o.y1;
  // The rival held still, waiting (or between attacks, about to begin `attack`
  // with nothing else of its own in the air), and nothing coming at the mech
  // but what is being tried.
  const waiting = (g) => Object.assign(g.boss, { ai: 'intro', aiT: 1e9, finT: 1e9 });
  const about = (g, attack) => { const b = g.boss; Object.assign(b, { ai: 'roam', aiT: 0, restT: 0, next: DISH_ATTACKS[b.phase].indexOf(attack), planT: 1e9, dodgeT: 1e9, finT: 1e9 }); return b; };
  const quiet = (g) => { g.eShots.length = 0; g.lines.length = 0; };
  const pinned = (g, at, mech) => (q) => {
    quiet(q);
    const b = q.boss;
    if (b && at) { put(b, at[0], at[1], at[2] ?? FLOOR); b.dashT = 0; b.grounded = (at[2] ?? FLOOR) === FLOOR; b.groundY = A.floorY; }
    if (mech) put(q.player, ...(typeof mech === 'function' ? mech(q) : mech));
    return NONE;
  };

  // --- The place
  const cover = A.cover, mount = named(cover, 'mount')[0], bowl = named(cover, 'bowl');
  ok('the dish is a dome 120 across the floor\'s radius, with the rival in it, tried as practice; only stage 6 comes to it, on its way', yard.trial === 'arena' && A.shape === 'dome' && A.radius === 120 && A.look === 'dish' && A.boss === 'rival' && A.duel === 'dish'
    && STAGE_NAMES.map((_, i) => makeStage(i + 1)).filter((st) => st.arenas.some((q) => q.duel === 'dish')).map((st) => st.number).join() === '6');
  ok('...its music is stage 6\'s, the mid-boss\'s track', A.music === 'starfall' && A.cue === 'mid' && !!SUITES.starfall && !!SUITES.starfall.mid);
  ok('the mount is 24 across and 34 high, a little off the middle, and the great blade does not go through it',
    !!mount && mount.s1 - mount.s0 === 24 && mount.x1 - mount.x0 === 24 && mount.y0 === A.floorY && mount.y1 - A.floorY === 34 && mount.heavy
    && Math.hypot((mount.s0 + mount.s1) / 2 - A.cs, (mount.x0 + mount.x1) / 2 - A.cx) > 5);
  ok('the bowl is 70 across, off the floor over the middle, heavy as well, and in nothing else', bowl.length > 20 && Math.abs(span(bowl, 'x') - 2 * B.radius) < 1.5
    && bowl.every((o) => o.heavy && o.y0 > A.floorY + 25 && o.y1 > o.y0 && !cover.some((q) => q.name !== 'bowl' && overlaps(o, q)))
    && underBowl({ arenaObstacles: cover }, A.cs, A.cx) !== null);
  {
    const lowest = (keep) => Math.min(...bowl.filter(keep).map((o) => o.y0));
    ok('...tipped back, its rim lower towards the gate than away from it', lowest((o) => o.s1 < A.cs + M.s - 20) < lowest((o) => o.s0 > A.cs + M.s + 20) - 15);
  }
  ok('the rest of the cover: two generators, a bunker and two small dishes, all standing on the floor and none of them heavy',
    named(cover, 'generator').length === 2 && named(cover, 'bunker').length === 1 && named(cover, 'minidish').length === 2
    && cover.filter((o) => o.name !== 'bowl').every((o) => o.y0 === A.floorY && o.y1 < A.topY) && cover.filter((o) => o.heavy).every((o) => o.name === 'mount' || o.name === 'bowl'));
  ok('the way from the gate to where the rival waits is clear, under the bowl', cover.every((o) => o.y0 > A.floorY + 20 || !(o.x0 < A.cx + 4 && o.x1 > A.cx - 4 && o.s0 < A.cs + CFG.DISH_START[0])));
  {
    // Under the bowl is room to fly: up into it, the mech is stopped by its underside.
    const g = duel(); waiting(g);
    put(g.player, -12, -4);
    const top = underBowl(g, g.player.s, g.player.x);
    let high = -Infinity, inside = 0;
    watch(g, 4, { ...NONE, y: 1 }, (q) => { high = Math.max(high, q.player.y); if (q.arenaObstacles.some((o) => o.name === 'bowl' && q.player.s > o.s0 && q.player.s < o.s1 && q.player.x > o.x0 && q.player.x < o.x1 && q.player.y > o.y0 && q.player.y < o.y1)) inside++; });
    ok('under the bowl there is room to fly, and its underside is solid', top !== null && top - A.floorY > 30 && high < top && high > top - 4 && inside === 0, `${high.toFixed(1)} under ${top}`);
    const h = duel(); waiting(h);
    put(h.boss, 70, -4); put(h.player, -20, -4);
    watch(h, 2, { ...NONE, throttle: 1 });
    ok('...and the mount is solid', h.player.s < mount.s0 && h.player.s > mount.s0 - CFG.PLAYER_RADIUS - 0.5);
  }

  // --- The rival as it comes back
  let g = duel(), b = g.boss;
  ok('the rival has the deck\'s hit points and a fifth more', b.kind === 'rival' && b.dish && b.hp === Math.round(CFG.RIVAL_HP * 1.2) && CFG.DISH_HP === 1.2 && duel({ threat: 12 }).boss.hp > b.hp * 1.3);
  ok('it waits at the mount\'s foot, its back to the gate', b.ai === 'intro' && b.s === A.cs + CFG.DISH_START[0] && b.x === A.cx + CFG.DISH_START[1] && b.face.s === 1 && b.fins.length === 4);
  {
    // The mech in the middle, doing nothing: what it does, half and half.
    const turns = [], flown = [0, 0, 0];
    g = duel(); b = g.boss; g.player.hull = 1e9;
    let all = watch(g, 40, pinned(g, null, [-30, 20]), (q) => { flown[q.boss.phase] = Math.max(flown[q.boss.phase], q.boss.fins.filter((f) => f.state !== 'home').length); });
    turns.push(...of(all, 'windup').map((e) => e.attack));
    const up = g.dish.arm === 'up' && !g.arenaObstacles.some((o) => o.name === 'arm');
    b.hp = Math.floor(b.maxHp / 2);
    all = watch(g, 40, pinned(g, null, [-30, 20]), (q) => { flown[q.boss.phase] = Math.max(flown[q.boss.phase], q.boss.fins.filter((f) => f.state !== 'home').length); });
    const later = of(all, 'windup').map((e) => e.attack);
    ok('its fins fly: two above half its hit points, all four below', flown[1] === 2 && flown[2] === 4 && b.phase === 2, flown.join(' '));
    ok('above half its hit points the feed arm stays up', up);
    ok('the cut is one of its attacks, in both halves', turns.includes('cut') && later.includes('cut') && later.includes('swarm') && turns.every((k) => ['volley', 'rush', 'cut'].includes(k)), `${turns.join(' ')} | ${later.join(' ')}`);
  }

  // --- The cut. The rival about to cut, held where it is, and the mech held too.
  const cutAt = (at, mech, opts = {}) => {
    const h = duel(); if (opts.phase2) { h.boss.phase = 2; h.boss.hp = Math.floor(h.boss.maxHp / 3); }
    about(h, 'cut');
    const left = h.player.hull;
    const hold = pinned(h, at, mech);
    const all = watch(h, opts.secs ?? CFG.RIVAL_WINDUP.cut + CFG.CUT_SWEEP + 0.3, (q, i) => { const input = hold(q, i); return opts.input ? opts.input(q, i) : input; }, opts.each);
    return { h, all, lost: left - h.player.hull, hurts: of(all, 'hurt').map((e) => e.kind) };
  };
  {
    const r = cutAt([-80, 0], [-68, 0]), w = of(r.all, 'windup')[0], lock = of(r.all, 'cutlock')[0], cut = of(r.all, 'cut')[0], open = of(r.all, 'open')[0];
    ok('the cut is announced, and its fan locks before the blade comes through', !!w && w.attack === 'cut' && !!lock && !!cut && Math.abs(cut.at - w.at - CFG.RIVAL_WINDUP.cut) < 1.5 * DT && Math.abs(cut.at - lock.at - CFG.CUT_LOCK) < 1.5 * DT && CFG.RIVAL_WINDUP.cut >= 1);
    ok('in the fan, at its height, the mech loses two hull', r.lost === CFG.CUT_DAMAGE && CFG.CUT_DAMAGE === 2 && r.hurts.join() === 'cut', `${r.lost}: ${r.hurts.join()}`);
    ok('...and after it the rival is open, for longer than after a rush', !!open && !open.parried && open.at - cut.at <= CFG.CUT_SWEEP + 1.5 * DT && r.h.boss.ai === 'open' && CFG.CUT_OPEN > CFG.RIVAL_OPEN);
  }
  ok('the fan is a third of a circle, 30 deep, and hurts within 6 of the blade\'s height', Math.abs(CFG.CUT_HALF * 2 - 2 * Math.PI / 3) < EPS && CFG.CUT_REACH === 30 && CFG.CUT_HIGH === 6);
  ok('over the blade\'s height, the mech loses nothing', cutAt([-80, 0], [-68, 0, FLOOR + CFG.CUT_HIGH + 2]).lost === 0);
  ok('...nor under it, when it is flown high', cutAt([-80, 0, FLOOR + CFG.CUT_HIGH + 8], [-68, 0]).lost === 0);
  ok('...nor out of its reach', cutAt([-80, 0], [-80 + CFG.CUT_REACH + 3, 0]).lost === 0);
  {
    // Moved aside once it has locked: the fan stays where it was.
    let locked = null;
    const r = cutAt([-80, 0], (q) => (locked !== null && q.t > locked ? [-80, -14] : [-68, 0]), { each: (q) => { if (locked === null && q.events.some((e) => e.type === 'cutlock')) locked = q.t; } });
    ok('...nor once it has left the fan after it locked', locked !== null && r.lost === 0);
  }
  {
    // Low cover is no help: behind a generator, at the floor.
    const gen = named(cover, 'generator').find((o) => o.x1 - o.x0 < o.s1 - o.s0), gs = (gen.s0 + gen.s1) / 2 - A.cs, gx = gen.x0 - A.cx;
    const at = [gs, gx - 12], mech = [gs, gen.x1 - A.cx + 4];
    const line = { s: A.cs + at[0], x: A.cx + at[1], y: FLOOR, ds: 0, dx: 1, dy: 0 }, d = mech[1] - at[1];
    const r = cutAt(at, mech);
    ok('low cover that stops a shot does not stop the cut', beamLength(cover, line, d) < d - 1 && d < CFG.CUT_REACH && r.lost === CFG.CUT_DAMAGE, `${r.lost}`);
  }
  {
    // The mount does: the rival at one corner of it, the mech past the other.
    const at = [mount.s0 - A.cs - 3, mount.x0 - A.cx + 6], mech = [(mount.s0 + mount.s1) / 2 - A.cs + 3, mount.x1 - A.cx + 4];
    let seen = false;
    const r = cutAt(at, mech, { each: (q) => { if (q.cut && q.cut.state === 'cut') seen = seen || inFan(q.cut, q.player); } });
    ok('the mount stops it', seen && r.lost === 0 && of(r.all, 'cut').length === 1);
  }
  {
    // The parry does not turn it.
    const r = cutAt([-80, 0], [-71, 0], { input: (q, i) => ({ ...NONE, blade: i % 12 < 6 }) });
    ok('swinging the blade at it does not parry it', r.lost === CFG.CUT_DAMAGE && !of(r.all, 'parry').length && of(r.all, 'cut').length === 1);
  }
  {
    // Below half, twice: the second on the way back, with a shorter warning.
    const r = cutAt([-80, 0], [-68, 0], { phase2: true, each: (q) => { q.player.inv = 0; }, secs: CFG.RIVAL_WINDUP.cut + CFG.CUT_SWEEP + CFG.CUT_AGAIN + CFG.CUT_SWEEP + 0.3 });
    const cuts = of(r.all, 'cut'), ups = of(r.all, 'windup');
    ok('below half it cuts twice, the second the other way, on a shorter warning', cuts.length === 2 && cuts[0].way === -cuts[1].way && ups.length === 2 && ups[1].again && ups[1].time === CFG.CUT_AGAIN && r.lost === 2 * CFG.CUT_DAMAGE, `${cuts.length} cuts, ${r.lost} lost`);
  }
  {
    // What the HUD's box says: the fan, and whether the mech is clear of it.
    const h = duel(); about(h, 'cut'); put(h.boss, -80, 0); put(h.player, -68, 0);
    watch(h, 0.2, pinned(h, [-80, 0], [-68, 0]));
    const inIt = dishWarning(h);
    put(h.player, -68, 0, FLOOR + CFG.CUT_HIGH + 2);
    const over = dishWarning(h);
    ok('the HUD\'s box tells of the cut, and whether the mech is clear of it', inIt && inIt.what === 'cut' && !inIt.safe && inIt.t > 0 && over && over.what === 'cut' && over.safe);
  }

  // --- Panels: what the dish stops shakes it
  {
    const h = duel(); waiting(h);
    put(h.player, -12, 12);
    const top = underBowl(h, h.player.s, h.player.x);
    shake(h, h.player.s - 30, h.player.x, FLOOR); shake(h, h.player.s - 30, h.player.x, FLOOR);
    const m = h.guns[0];
    ok('shaken, the dish lets a panel go, onto a circle marked under it, over the mech if the mech is under it', h.guns.length === 1 && m.panel === 0 && m.r === CFG.PANEL_RADIUS && m.fuse === CFG.PANEL_FUSE
      && inMark(m, h.player.s, h.player.x) && m.top === top && of(h.events, 'panelmark').length === 1 && of(h.events, 'dishshake').length === 2);
    h.events.length = 0;
    const left = h.player.hull, all = watch(h, CFG.PANEL_FUSE + 0.1, pinned(h, null, [-12, 12]));
    const land = of(all, 'panelland')[0];
    ok('...it lands PANEL_FUSE later, and the mech under it loses a hull', !!land && Math.abs(land.at - CFG.PANEL_FUSE) < 2 * DT && left - h.player.hull === CFG.PANEL_DAMAGE && of(all, 'hurt')[0].kind === 'panel');
    const k = duel(); waiting(k);
    put(k.player, -12, 12); shake(k, k.player.s - 30, k.player.x, FLOOR);
    const kept = k.player.hull;
    watch(k, CFG.PANEL_FUSE + 0.1, pinned(k, null, [-12, 12 + CFG.PANEL_RADIUS + 3]));
    ok('...and nothing out of its circle', k.player.hull === kept && k.guns.length === 0);
    const far = duel(); waiting(far);
    put(far.player, -80, 0); shake(far, A.cs + 30, A.cx + 25, FLOOR + 10);
    const n = far.guns[0];
    ok('...a mech not under it, it comes down under the bowl near where it was struck, not onto the mount', !!n && underBowl(far, n.s, n.x) !== null && !(n.s > mount.s0 && n.s < mount.s1 && n.x > mount.x0 && n.x < mount.x1) && !inMark(n, far.player.s, far.player.x));
  }
  {
    // Hiding behind the mount while it shoots: the dish pays for it.
    const h = duel();
    const all = watch(h, 40, (q) => { put(q.player, mount.s1 - A.cs + 3, (mount.x0 + mount.x1) / 2 - A.cx); return NONE; });
    const shakes = of(all, 'dishshake'), marks = of(all, 'panelmark');
    ok('a mech that hides behind the mount brings panels down', shakes.length > 3 && marks.length > 0 && marks.length <= shakes.length, `${shakes.length} shakes, ${marks.length} panels`);
  }

  // --- The arm: at half it comes down and lies there as cover
  {
    const ARM = CFG.DISH_ARM;
    // Brought to half, and then held waiting once it has changed.
    const half = () => { const h = duel(); Object.assign(h.boss, { ai: 'roam', aiT: 0, restT: 1e9, finT: 1e9, hp: Math.floor(h.boss.maxHp / 2) }); return h; };
    const after = (q) => { q.player.inv = 0; if (q.boss.phase === 2) waiting(q); };
    const h = half();
    let mark = null;
    const all = watch(h, CFG.RIVAL_SHIFT + CFG.ARM_FUSE + 0.5, pinned(h, null, [ARM.s, ARM.x]), (q) => { after(q); mark = mark || q.guns.find((m) => m.arm) || null; });
    const broke = of(all, 'armbreak')[0], down = of(all, 'armdown')[0], phase = of(all, 'phase')[0];
    const arm = h.arenaObstacles.find((o) => o.name === 'arm');
    ok('at half it breaks off as the rival changes, and comes down across a marked strip', !!phase && !!broke && broke.at - phase.at < 2 * DT && !!mark && inMark(mark, A.cs + ARM.s, A.cx + ARM.x) && !!down && Math.abs(down.at - broke.at - CFG.ARM_FUSE) < 2 * DT);
    ok('...a mech on the strip loses two hull', of(all, 'hurt').map((e) => e.kind).join() === 'arm' && CFG.ARM_DAMAGE === 2);
    ok('...and then it lies there, long and low, cover on the floor in the dome', !!arm && arm.y0 === A.floorY && arm.y1 - A.floorY === ARM.h && arm.x1 - arm.x0 > 5 * (arm.s1 - arm.s0)
      && [[arm.s0, arm.x0], [arm.s0, arm.x1], [arm.s1, arm.x0], [arm.s1, arm.x1]].every(([s, x]) => Math.hypot(s - A.cs, x - A.cx) < A.radius - 4)
      && !cover.some((o) => overlaps(o, arm)));
    const line = { s: (arm.s0 + arm.s1) / 2 - 20, x: (arm.x0 + arm.x1) / 2, y: A.floorY + 2, ds: 1, dx: 0, dy: 0 };
    ok('...that stops a shot', beamLength(h.arenaObstacles, line, 40) < 20 && beamLength(cover, line, 40) >= 40 - EPS);
    const k = half(), kept = k.player.hull;
    watch(k, CFG.RIVAL_SHIFT + CFG.ARM_FUSE + 0.5, pinned(k, null, [ARM.s - ARM.hs - 8, ARM.x]), after);
    ok('...and nothing off the strip', k.player.hull === kept && k.dish.arm === 'down');
  }

  // --- The end: thrown into the mount, the bowl comes down, the rival goes
  {
    ok('shot at for two minutes, down to its last few hit points, the rival leaves the dish standing', (() => {
      const h = duel(); h.player.hull = 1e9;
      watch(h, 120, (q) => { pinned(q, null, [-40, 30])(q); if (q.boss) q.boss.hp = Math.max(20, q.boss.hp); return { ...NONE, auto: true }; });
      return h.state === 'play' && h.dish.fall === 'up' && named(h.arenaObstacles, 'bowl').length === bowl.length && h.boss && h.boss.hp > 0;
    })());
    const [fs, fx, fr] = CFG.DISH_FALL_AT;
    const end = (mech) => {
      const h = duel(); watch(h, 3, pinned(h, null, [-60, 30]));
      h.boss.hp = 0;
      // (What it cost is counted as it lands: the repair in the wreck mends it.)
      let gone = null, open = null, lost = null;
      const left = h.player.hull;
      const all = watch(h, 30, pinned(h, null, mech), (q) => {
        for (const e of q.events) { if (e.type === 'rivalgone') gone = q.t; if (e.type === 'dishdown') lost = left - q.player.hull; }
        if (open === null && q.exit && q.exit.open >= 1) open = q.t;
      });
      return { h, all, gone, open, lost };
    };
    const r = end([fs, fx]), at = (type) => (of(r.all, type)[0] || { at: NaN }).at;
    const thrown = at('thrown'), give = at('mountgive'), mark = at('dishmark'), down = at('dishdown'), up = at('aceup');
    ok('beaten, the rival is thrown into the mount, the mount gives, and the bowl comes down on a marked circle',
      Math.abs(give - thrown - CFG.DISH_THROWN) < 2 * DT && Math.abs(mark - give - CFG.DISH_GIVE) < 2 * DT && Math.abs(down - mark - CFG.DISH_FALL) < 2 * DT && of(r.all, 'dishmark')[0].r === fr);
    ok('...the mech under it loses two hull', r.lost === CFG.DISH_FALL_DAMAGE && CFG.DISH_FALL_DAMAGE === 2 && of(r.all, 'hurt').every((e) => e.kind === 'dish'), `${r.lost}`);
    const obs = r.h.arenaObstacles, stump = named(obs, 'stump')[0], wreck = named(obs, 'wreck')[0];
    ok('...then the bowl lies there as cover, and the mount is a stump', !named(obs, 'bowl').length && !named(obs, 'mount').length && !!stump && stump.y1 - A.floorY === CFG.DISH_STUMP && !!wreck && wreck.y0 === A.floorY
      && Math.hypot((wreck.s0 + wreck.s1) / 2 - A.cs - fs, (wreck.x0 + wreck.x1) / 2 - A.cx - fx) < EPS);
    const drops = of(r.all, 'drop');
    ok('...with a repair in the wreck and a power pickup by it', r.h.pickups.some((u) => u.kind === 'repair') && r.h.pickups.some((u) => u.kind === 'power') || (drops.some((e) => e.kind === 'repair') && drops.some((e) => e.kind === 'power')),
      r.h.pickups.map((u) => u.kind).join());
    ok('the rival gets up out of it, looks up, and goes straight up', up - down > CFG.DISH_UP - 2 * DT && of(r.all, 'aceup')[0].away && r.gone !== null && r.gone - up > CFG.DISH_LOOK - DT && !r.h.boss);
    // Its dome is out, but the way on over the far rim (arena.js) is not open
    // until the rival has gone; and the mech that stays is still there.
    ok('...and the way on is not open until it has gone, nor is the fight over while the mech stays', r.open !== null && r.open >= r.gone && r.h.state === 'play' && r.h.mode === 'arena');
    const s = end([-60, 30]);
    ok('out from under it, the mech loses nothing', s.lost === 0 && s.h.exit && s.h.exit.open >= 1);
  }

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => {
    const h = createSim(yard, { startArena: true, ...opts });
    h.armed = 0;
    for (let i = 0; i < Math.round(300 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); for (const e of h.events) if (e.type === 'hit' && (e.blade || e.laser)) h.armed++; h.events.length = 0; }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear' && h.dish.fall === 'down' && h.armed === 0;
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot beats the rival at the dish, with the rifle alone, and the dish comes down', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => NONE, { seed }));
  ok('doing nothing loses it, and the dish stays up', idle.every((h) => h.state === 'dead' && h.dish.fall === 'up'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), twice = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === twice.t && one.score === twice.score && one.state === 'clear');
  console.log(`the dish against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}
