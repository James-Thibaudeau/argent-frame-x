// crab.mjs — the check's rules for the core and the crab in it (src/crab.js),
// and the test pilot's fights with it.

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { BOSSES, nextPart } from '../../src/arena.js';
import { harm } from '../../src/body.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { SCISSOR_CLEAR, bears as crabBears, crabWarning, lensOf, onShell } from '../../src/crab.js';
import { baseParts, loadout } from '../../src/parts.js';
import { ok, DT, NONE } from './kit.mjs';

// --- The core, and the crab (src/crab.js) -------------------------------------------
// Like the plaza and the storm, the core is tried in stage 1's place as
// practice, until stage 6 can be flown.
{
  const core = makeStage(1, { arena: 'core' }), A = core.arena, EPS = 1e-6;
  const [HF, HR, HU] = CFG.CRAB_HULL, STAND = CFG.ARENA_STAND;
  const bout = (opts = {}) => { const g = createSim(core, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 100; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, NONE, DT); g.events.length = 0; } return cond(g); };
  const put = (g, q) => Object.assign(g.player, { s: q.s, x: q.x, y: q.y, vs: 0, vx: 0, vy: 0 });
  const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y);
  const flat = (a, b) => Math.hypot(a.s - b.s, a.x - b.x);
  const mid = (o) => ({ s: (o.s0 + o.s1) / 2, x: (o.x0 + o.x1) / 2 });
  // Held at a place (a function of the fight, or fixed), nothing shot at it but
  // what is being tried: no mites, no small shots.
  const hold = (where, more = {}) => (q) => {
    if (where) put(q, typeof where === 'function' ? where(q) : where);
    if (more.quiet !== false) { q.eShots.length = 0; const c = q.boss; if (c) { q.enemies = q.enemies.filter((e) => !e.mite); c.mites = []; c.queue = []; c.parts = c.parts.filter((e) => !e.mite); c.miteT = 1e9; } }
    if (more.dash) q.player.dashInv = CFG.DASH_INV;
    return NONE;
  };
  // Is anything in the room's cover between these two? Worked out here, not
  // with the rules' own test.
  const hidden = (cover, a, b) => cover.some((o) => {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.s, b.s - a.s, o.s0, o.s1], [a.x, b.x - a.x, o.x0, o.x1], [a.y, b.y - a.y, o.y0, o.y1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
      let u = (lo - p) / d, v = (hi - p) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    return t0 < t1;
  });
  // The next attack in turn is `attack`, now.
  const next = (g, attack) => { const c = g.boss, list = c.phase === 2 ? CFG.CRAB_FACE_ATTACKS : CFG.CRAB_ATTACKS; c.act = 'rest'; c.actT = 0; c.turn = list.indexOf(attack); };
  const fighting = (opts) => { const g = bout(opts); until(g, (q) => q.boss.ai === 'fight'); return g; };
  // Both claws gone and its face open.
  const faced = (opts) => { const g = fighting(opts); for (const e of g.boss.claws) e.hp = 0; until(g, (q) => q.boss.ai === 'face' && !q.boss.thrown.length, 30); return g; };

  ok('the core is a drum with the crab in it, as practice', core.trial === 'arena' && A.shape === 'drum' && A.look === 'core' && A.boss === 'crab' && !!BOSSES.crab);
  ok('only stage 6 comes to it, at its end', STAGE_NAMES.map((_, i) => makeStage(i + 1)).filter((st) => st.arenas.some((q) => q.boss === 'crab')).map((st) => st.number).join() === '6'
    && makeStage(6).arenas.at(-1).boss === 'crab');
  const rods = A.cover;
  ok('its cover is six rods in a ring, standing on the floor, taller than the crab', rods.length === 6 && rods.every((o, i) => o.name === 'rod' && o.rod === i && o.y0 === A.floorY && o.y1 - A.floorY > 2 * HU + CFG.CRAB_LIFT + 10)
    && rods.every((o) => Math.abs(flat(mid(o), { s: A.cs, x: A.cx }) - rods.reduce((t, q) => t + flat(mid(q), { s: A.cs, x: A.cx }), 0) / 6) < 1));

  // --- As it stands
  let g = bout(), c = g.boss, p = g.player, all;
  ok('the crab is one boss: two claws, and a face shut behind them', c.kind === 'crab' && c.claws.length === 2 && c.face && !c.core && c.wreck);
  ok('...the claws are what can be locked, and the lock starts on the nearer', g.enemies.length === 2 && g.enemies.every((e) => e.type === 'claw' && c.parts.includes(e)) && c.claws.includes(g.target) && c.claws.every((e) => dist(e, p) >= dist(g.target, p) - EPS));
  const hung = c.hull.y - A.floorY;
  all = watch(g, CFG.CRAB_INTRO - 2 * DT);
  ok('it hangs over the well, lets go and lands there, and waits while the mech comes in', hung > 2 * HU + 20 && of(all, 'crabland').length === 1 && !of(all, 'windup').length && c.ai === 'intro' && Math.hypot(c.hull.s - A.cs, c.hull.x - A.cx) < EPS);
  ok('its shell is 44 wide and 30 from front to back, and the block of it reaches the floor: there is no room under it', 2 * HR === 44 && 2 * HF === 30 && Math.abs(c.hull.y - HU - A.floorY) < EPS);

  // --- How it goes: sideways quickly, forward and back slowly, slow to turn
  ok('along its width it is a little slower than the mech flies; forward and back, slow; a quarter of the way round takes two seconds', CFG.CRAB_SIDE < CFG.ARENA_SPEED && CFG.CRAB_SIDE > 0.7 * CFG.ARENA_SPEED && CFG.CRAB_FORE < CFG.CRAB_SIDE / 3 && Math.abs(CFG.CRAB_TURN * 2 - Math.PI / 2) < EPS);
  {
    g = fighting(); c = g.boss;
    let side = 0, fore = 0, spin = 0, out = 0, inCover = 0, behindFired = 0;
    let head = Math.atan2(c.hull.hx, c.hull.hs);
    // Round it, at 45 from its middle, at the mech's own speed.
    all = watch(g, 30, (q, i) => { const a = i * DT * CFG.ARENA_SPEED / 45; put(q, { s: q.boss.hull.s + Math.cos(a) * 45, x: q.boss.hull.x + Math.sin(a) * 45, y: A.floorY + 12 }); return NONE; }, (q) => {
      const h = q.boss.hull, now = Math.atan2(h.hx, h.hs);
      side = Math.max(side, Math.abs(q.boss.rv)); fore = Math.max(fore, Math.abs(q.boss.lv));
      if (!q.boss.laser) spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(now - head), Math.cos(now - head))) / DT);
      head = now;
      if (Math.hypot(h.s - A.cs, h.x - A.cx) > A.radius - CFG.CRAB_BODY) out++;
      if (q.arenaObstacles.some((o) => h.s > o.s0 - 1 && h.s < o.s1 + 1 && h.x > o.x0 - 1 && h.x < o.x1 + 1)) inCover++;
      for (const e of q.events) if (e.type === 'windup' && !crabBears(q.boss, q.player)) behindFired++;
    });
    ok('it walks no faster than that, and turns no faster', side <= CFG.CRAB_SIDE + EPS && fore <= CFG.CRAB_FORE + EPS && spin <= CFG.CRAB_TURN + EPS && side > CFG.CRAB_SIDE * 0.5, `${side.toFixed(1)} sideways, ${fore.toFixed(1)} forward, ${spin.toFixed(2)} rad/s`);
    ok('...so a mech going round it gets behind it, and from behind its claws do not begin on it', behindFired === 0 && of(all, 'windup').length < 30 * 0.4);
    ok('it stays in the room and out of the rods', out === 0 && inCover === 0);
  }
  // Behind it, nothing of the mech's hurts it.
  {
    g = fighting(); c = g.boss;
    const hs = c.hull.hs, hx = c.hull.hx, claw = g.target, hp = claw.hp;
    all = watch(g, 4, (q) => { q.boss.hull.hs = hs; q.boss.hull.hx = hx; hold(onShell(q.boss.hull, [-HF - 25, 0, 2]))(q); return { ...NONE, auto: true }; });
    ok('behind it, shots at a claw are turned aside by its shell', claw.hp === hp && of(all, 'deflect').length > 5);
  }

  // --- The claws' attacks
  // Lasers: two lines, a third of a second apart; one at the mech, one where it will be.
  const front = (q) => onShell(q.boss.hull, [70, 0, 0]);
  g = fighting(); next(g, 'lasers');
  let lines = 0, aimed = [];
  all = watch(g, 3, hold(front), (q) => { lines = Math.max(lines, q.lines.filter((L) => L.claw && L.kind === 'laser').length); });
  const fires = of(all, 'clawfire');
  ok('claw lasers: a line from each claw, locked and fired a third of a second apart', lines === 2 && of(all, 'clawlock').length === 2 && fires.length === 2 && Math.abs(fires[1].at - fires[0].at - CFG.CRAB_LASER_AGAIN) < 2 * DT);
  ok('...a mech that holds still in their way loses a hull', g.player.hull === 100 - CFG.CRAB_LASER_DAMAGE && of(all, 'hurt').length === 1, `${100 - g.player.hull}`);
  g = fighting(); next(g, 'lasers');
  all = watch(g, 3, hold(front, { dash: true }));
  ok('...and nothing dashing through them', g.player.hull === 100 && of(all, 'clawfire').length === 2);
  // Behind a rod, from the claws: the rod stops the lines.
  {
    g = fighting(); c = g.boss;
    const o = rods.reduce((m, q) => (flat(mid(q), c.hull) < flat(mid(m), c.hull) ? q : m)), m = mid(o), d = flat(m, c.hull);
    const behind = { s: m.s + (m.s - c.hull.s) / d * 6, x: m.x + (m.x - c.hull.x) / d * 6, y: A.floorY + STAND };
    next(g, 'lasers');
    all = watch(g, 4, hold(behind));
    ok('...nor behind a rod: cover stops a line', g.player.hull === 100 && of(all, 'clawfire').length >= 1);
  }
  // Scissors: both claws, flat at the mech's height, closing on it.
  g = fighting(); next(g, 'scissors');
  let flatLines = true, two = 0;
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME + 0.3, hold(front), (q) => { const ls = q.lines.filter((L) => L.kind === 'scissor'); two = Math.max(two, ls.length); if (ls.some((L) => L.dy !== 0 || Math.abs(L.y - q.player.y) > EPS)) flatLines = false; });
  ok('scissors: both claws fire flat at the mech\'s height, and close on a mech that stays in their plane', two === 2 && flatLines && of(all, 'scissors').length === 1 && g.player.hull === 100 - CFG.CRAB_SCISSOR_DAMAGE);
  g = fighting(); next(g, 'scissors');
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME + 0.3, hold((q) => { const f = front(q); if (q.boss.cut && q.boss.cut.locked) f.y += SCISSOR_CLEAR + 1; return f; }));
  ok('...and not on one that climbs out of it once it is locked', g.player.hull === 100 && of(all, 'scissorlock').length === 1);
  // One claw left: a single beam sweeping across.
  g = fighting(); c = g.boss; c.claws[0].hp = 0; watch(g, DT); next(g, 'scissors');
  two = 9;
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME * 1.5, hold(front), (q) => { const n = q.lines.filter((L) => L.kind === 'scissor').length; if (n) two = Math.min(two, n); });
  ok('...with one claw, a single beam sweeps across', two === 1 && of(all, 'scissors').length === 1);
  // The snap: for a mech in close to a claw.
  {
    g = fighting(); c = g.boss;
    const e = c.claws[1], near = (q) => { const t = q.boss.claws[1].tip; return { s: t.s + q.boss.hull.hs * 10, x: t.x + q.boss.hull.hx * 10, y: t.y }; };
    next(g, 'lasers');
    let spot = null;
    all = watch(g, CFG.CRAB_WINDUP.snap + 0.3, (q) => { if (!spot || !q.boss.mark || !q.boss.mark.locked) spot = near(q); return hold(spot)(q); });
    ok('the snap: within reach of a claw it draws back, the space is marked, and it snaps shut there: two hull', of(all, 'snaplock').length === 1 && of(all, 'snap').length === 1 && !of(all, 'clawfire').length && g.player.hull === 100 - CFG.CRAB_SNAP_DAMAGE && of(all, 'hurt')[0].kind === 'snap');
    ok('...and the claw is stuck where it snapped for a second', e.stuck > CFG.CRAB_SNAP_STUCK - 0.35 && dist(e.tip, of(all, 'snap')[0]) < EPS);
    const tip = { ...e.tip }, h0 = { ...c.hull };
    watch(g, CFG.CRAB_SNAP_STUCK - 0.35, hold({ s: A.cs - 120, x: A.cx, y: A.floorY + 20 }));
    ok('...not moving, whatever the mech does, and the crab pinned by it: it neither turns nor walks', dist(e.tip, tip) < EPS && c.hull.hs === h0.hs && c.hull.hx === h0.hx && flat(c.hull, h0) < 0.5);
    g = fighting(); next(g, 'lasers'); spot = null;
    all = watch(g, CFG.CRAB_WINDUP.snap + 0.3, (q) => { if (!spot || !q.boss.mark) spot = near(q); const at = q.boss.mark && q.boss.mark.locked ? { ...spot, y: spot.y + CFG.CRAB_SNAP_RADIUS + 2 } : spot; return hold(at)(q); });
    ok('...and a mech that gets off the mark once it locks loses nothing', g.player.hull === 100 && of(all, 'snap').length === 1);
  }

  // --- A claw destroyed
  {
    g = fighting(); c = g.boss; p = g.player;
    const gone = g.target, other = c.claws.find((e) => e !== gone), from = { s: c.hull.s, x: c.hull.x };
    gone.hp = 0;
    all = watch(g, DT, hold(null));
    const q = c.thrown[0];
    ok('a claw destroyed is one enemy fewer, and the lock moves on to the other', g.target === other && g.enemies.length === 1 && g.kills === 1 && of(all, 'clawoff').length === 1 && c.parts.every((e) => e !== gone));
    ok('...and the crab fights on', c.ai === 'fight' && g.boss === c && c.phase === 1);
    const o = q.box, m = mid(o), r = flat(m, from), wall = [[o.s0, o.x0], [o.s0, o.x1], [o.s1, o.x0], [o.s1, o.x1]].every(([s, x]) => Math.hypot(s - A.cs, x - A.cx) < A.radius - 1);
    ok('it is thrown clear: 50 to 70 from the crab, clear of the wall, the rods and the well', r >= CFG.CRAB_THROW[0] - EPS && r <= CFG.CRAB_THROW[1] + EPS && wall && Math.hypot(m.s - A.cs, m.x - A.cx) > 25 + 10
      && rods.every((k) => o.s0 > k.s1 + 2 || o.s1 < k.s0 - 2 || o.x0 > k.x1 + 2 || o.x1 < k.x0 - 2), `${r.toFixed(1)} away`);
    ok('...a block about 20 long, 10 wide and 12 high', Math.abs(Math.max(o.s1 - o.s0, o.x1 - o.x0) - 20) < EPS && Math.abs(Math.min(o.s1 - o.s0, o.x1 - o.x0) - 10) < EPS && Math.abs(o.y1 - o.y0 - 12) < EPS && o.y0 === A.floorY);
    const before = g.pickups.length;
    all = watch(g, CFG.CRAB_THROW_TIME + 0.1, hold({ s: A.cs - 120, x: A.cx, y: A.floorY + 20 }));
    ok('...and lands where it was marked, and lies there: cover, with a repair on it', of(all, 'clawland').length === 1 && c.fallen.includes(o) && g.arenaObstacles.includes(o) && g.pickups.length === before + 1 && g.pickups.at(-1).kind === 'repair');
    // Under it, and beside it.
    const under = (off) => { const h = fighting(); h.boss.claws[0].hp = 0; watch(h, DT, hold(null)); const b = h.boss.thrown[0].box, w = mid(b), ev = watch(h, CFG.CRAB_THROW_TIME + 0.2, hold({ s: w.s + off, x: w.x, y: A.floorY + STAND })); return of(ev, 'hurt').filter((e) => e.kind === 'crush').length * CFG.CRAB_FALL_DAMAGE; };
    ok('what is under it as it comes down loses two hull; beside it, nothing', under(0) === 2 && under(18) === 0);
  }

  // --- The mites
  {
    g = bout({ seed: 3 }); c = g.boss; g.player.hull = 1e9;
    let most = 0, shots = [], locked = false, gathering = 0, hatched = [];
    all = watch(g, 150, pilot, (q) => {
      const L = q.boss || q.leaving;
      most = Math.max(most, L.mites.length);
      if (q.target && q.target.mite) locked = true;
      for (const e of q.events) {
        if (e.type === 'efire' && e.mite) { shots.push(q.t); if (L.laser && L.laser.state === 'gather') gathering++; }
        if (e.type === 'hatches') hatched.push(e.n);
      }
    });
    const gap = Math.min(...shots.slice(1).map((t, i) => t - shots[i]));
    ok('mites come out three at a time, and there are never more than six', most === CFG.CRAB_MITES_MOST && hatched.length >= 2 && hatched.every((n) => n >= 1 && n <= 3), `${most} at most`);
    ok('...they fire one shot at a time, no more than one from all of them in a second', shots.length > 10 && gap >= 1 - EPS, `${shots.length} shots, ${gap.toFixed(2)} s apart at least`);
    ok('...none while the lens gathers', gathering === 0);
    ok('...and the lock never goes to one by itself', !locked);
    g = fighting(); c = g.boss;
    until(g, (q) => q.boss.mites.length === 3 && q.boss.mites.every((e) => e.state === 'fly'), 15);
    ok('each is a part while it lives, an enemy of its own that can be locked', c.mites.length === 3 && c.mites.every((e) => c.parts.includes(e) && g.enemies.includes(e) && e.type === 'flyer'));
    let reached = false;
    for (let i = 0; i < 6 && !reached; i++) { g.target = nextPart(g); reached = g.target.mite; }
    ok('...that the lock control comes round to', reached);
    const m = c.mites[0]; m.hp = 0; watch(g, 2 * DT);
    ok('...and when one is shot down it is gone from the parts', !c.parts.includes(m) && !c.mites.includes(m));
    g = createSim(core, { startArena: true, seed: 3, threat: 12 }); g.player.hull = 1e9; shots = [];
    watch(g, 120, pilot, (q) => { for (const e of q.events) if (e.type === 'efire' && e.mite) shots.push(q.t); });
    ok('...at every threat', shots.length > 10 && shots.slice(1).every((t, i) => t - shots[i] >= 1 - EPS));
  }

  // --- The face: nothing while a claw is left
  {
    g = fighting(); c = g.boss; g.player.hull = 1e9;
    c.claws[0].hp = 0; c.claws[1].hp = c.claws[1].maxHp = 1e9;
    all = watch(g, 30, (q) => ({ ...pilot(q), lasers: true, fire: true }));
    ok('the face loses nothing while a claw is left: it is no part, and no enemy', c.face.hp === c.face.maxHp && !g.enemies.includes(c.face) && !c.parts.includes(c.face) && c.phase === 1);
    g = fighting(); c = g.boss;
    for (const e of c.claws) e.hp = 0;
    let atWell = null;
    all = watch(g, 12, hold(null), (q) => { if (!atWell && q.boss.ai === 'cables') atWell = Math.hypot(q.boss.hull.s - A.cs, q.boss.hull.x - A.cx); });
    ok('with both claws gone it backs onto the well, the cables take hold of it, and its face opens', of(all, 'crabshift').length === 1 && atWell !== null && atWell < 0.5 && of(all, 'cables').length === 1 && of(all, 'faceopen').length === 1 && c.ai === 'face');
    ok('...and the face is the fight: the boss\'s core, an enemy, locked', c.core === c.face && g.enemies.includes(c.face) && g.target === c.face && c.phase === 2 && c.parts[0] === c.face);
    ok('...the HUD has a bar for each claw, and the face\'s', c.bars.length === 3 && c.bars[2] === c.face);
  }

  // --- The great laser: nothing saves the mech from it but cover
  // Ready for it now, held at `where`; what it cost, and what came of it.
  const beam = (g, where, more = {}) => {
    const c = g.boss, h0 = g.player.hull, sh0 = g.player.shield;
    next(g, 'beam');
    let open = 0, shut = 0, safeSaid = 0, unsafeSaid = 0, lit = 0;
    const all = watch(g, CFG.CRAB_GATHER + CFG.CRAB_BEAM_TIME + 0.2, hold(where, more), (q) => {
      const z = q.boss && q.boss.laser;
      if (!z) return;
      const hid = hidden(q.arenaObstacles, lensOf(q.boss), q.player);
      if (z.state === 'fire') { if (hid) shut++; else open++; }
      const w = crabWarning(q);
      if (w && w.what === 'beam') { if (w.safe === hid) safeSaid++; else unsafeSaid++; }
      if (z.state === 'gather' && q.boss.face.amp > 1) lit++;
    });
    return { lost: h0 - g.player.hull, shield: sh0 - g.player.shield, all, open, shut, said: unsafeSaid === 0 && safeSaid > 0, lit };
  };
  {
    g = faced(); c = g.boss;
    const fallen = c.fallen.slice();
    ok('the claws lie where they fell, and are cover', fallen.length === 2 && fallen.every((o) => g.arenaObstacles.includes(o)));
    // Out in the open, everywhere: round the room, near and far, high and low.
    let places = 0, wrong = [];
    for (let k = 0; k < 12; k++) for (const r of [45, 80, 125]) for (const up of [STAND, 18, 40]) {
      const a = (k + 0.5) * Math.PI / 6, q = { s: A.cs + Math.cos(a) * r, x: A.cx + Math.sin(a) * r, y: A.floorY + up };
      const h = faced(); if (h.arenaObstacles.some((o) => q.s > o.s0 - 4 && q.s < o.s1 + 4 && q.x > o.x0 - 4 && q.x < o.x1 + 4)) continue;
      const b = beam(h, q);
      if (b.shut) continue;           // in some cover's shadow from where the lens fired
      places++;
      if (b.lost !== CFG.CRAB_BEAM_DAMAGE || !b.open || !b.said) wrong.push(`${k * 30 + 15}° at ${r}, ${up} up: lost ${b.lost}`);
    }
    ok('a mech in the open loses three hull to the great laser, anywhere in the room, near or far, high or low', places > 60 && !wrong.length, wrong.slice(0, 3).join('; ') || `${places} places`);
    const shielded = faced({ loadout: loadout({ ...baseParts(), armour: 2 }) }), open = { s: A.cs + 70, x: A.cx + 20, y: A.floorY + 18 };
    shielded.player.hull = 100;
    const sb = beam(shielded, open);
    ok('...shield or not: the energy shield does not take it', shielded.player.shieldMax > 0 && sb.lost === CFG.CRAB_BEAM_DAMAGE && sb.shield === 0);
    const db = beam(faced(), open, { dash: true });
    ok('...dashing or not', db.lost === CFG.CRAB_BEAM_DAMAGE);
    ok('...once to a beam', of(db.all, 'hurt').length === 1 && db.open > 30);
    // Behind it, at the start: it turns to face the mech as it gathers.
    const bb = (() => { const h = faced(); return beam(h, onShell(h.boss.hull, [-HF - 20, 0, 5])); })();
    ok('...behind the crab included: while it gathers it keeps its face on the mech', bb.lost === CFG.CRAB_BEAM_DAMAGE);
    // On its shell: thrown off, a hull, and then the beam.
    {
      const h = faced(); put(h, onShell(h.boss.hull, [-4, 0, HU + STAND])); h.player.grounded = true;
      watch(h, 0.2, hold(null));
      const sb2 = beam(h, null);
      ok('...on its shell included: it is live, and throws the mech off with a hull lost', of(sb2.all, 'shellthrow').length >= 1 && of(sb2.all, 'hurt').some((e) => e.kind === 'shell') && (sb2.open ? sb2.lost === CFG.CRAB_SHELL_DAMAGE + CFG.CRAB_BEAM_DAMAGE : true), `lost ${sb2.lost}`);
    }
    // Behind each rod and each claw, from the lens: nothing.
    const behind = (o) => (q) => {
      const L = lensOf(q.boss), m = mid(o), ds = m.s - L.s, dx = m.x - L.x, d = Math.hypot(ds, dx);
      const out = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d)));
      return { s: m.s + ds / d * (out + 3), x: m.x + dx / d * (out + 3), y: A.floorY + STAND };
    };
    const hid = [...g.arenaObstacles].map((o) => { const h = faced(), k = h.arenaObstacles.find((q) => q.s0 === o.s0 && q.x0 === o.x0); return { o: k, h, b: beam(h, behind(k)) }; });
    ok('a mech behind a rod or a claw loses nothing', hid.length === 8 && hid.every(({ b }) => b.lost === 0 && b.shut > 30 && !b.open && b.said), hid.map(({ o, b }) => `${o.name} ${b.lost}`).join(', '));
    ok('...and while it gathers, the face takes half as much again from everything', hid.every(({ b }) => b.lit > 0) && (() => { const h = faced(); const f = h.boss.face, hp = f.hp; harm(h, f, 10); return Math.abs(hp - f.hp - 10) < EPS; })());
    const rodHid = hid.filter(({ o }) => o.name === 'rod'), clawHid = hid.filter(({ o }) => o.name === 'claw');
    ok('a rod stands one beam: the one the mech hid behind falls as it ends', rodHid.every(({ o, h, b }) => of(b.all, 'rodfall').length === 1 && of(b.all, 'rodfall')[0].rod === o.rod && !h.arenaObstacles.includes(o)));
    const again = rodHid[0], spot = behind(again.o)(again.h);
    ok('...and the next beam finds the mech there', beam(again.h, spot).lost === CFG.CRAB_BEAM_DAMAGE);
    const cl = clawHid[0];
    const more = [1, 2, 3].map(() => beam(cl.h, behind(cl.o)));
    ok('a claw stands every beam', more.every((b) => b.lost === 0 && !of(b.all, 'rodfall').length) && cl.h.arenaObstacles.includes(cl.o));
    // Leaving the shadow while it burns is being seen.
    {
      const h = faced(), o = h.arenaObstacles.find((q) => q.name === 'claw');
      let t0 = null;
      const b = beam(h, (q) => { const at = behind(o)(q); if (q.boss.laser && q.boss.laser.state === 'fire') { t0 = t0 ?? q.t; if (q.t > t0 + 1) at.y += 30; } return at; });
      ok('...but leaving the shadow while it burns is being seen', b.lost === CFG.CRAB_BEAM_DAMAGE);
    }
  }
  // Below a third, twice.
  {
    g = faced(); c = g.boss; c.face.hp = c.face.maxHp * CFG.CRAB_TWICE - 1;
    all = watch(g, CFG.CRAB_GATHER + CFG.CRAB_BEAM_TIME + CFG.CRAB_TWICE_SCUTTLE + CFG.CRAB_TWICE_GATHER + CFG.CRAB_BEAM_TIME + 0.5, (q, i) => { if (i === 0) next(q, 'beam'); return hold({ s: A.cs + 100, x: A.cx, y: A.floorY + 40 })(q); });
    const gathers = of(all, 'gather'), fired = of(all, 'greatlaser');
    ok('below a third of the face, the beam comes twice: it scuttles and gathers again, in two seconds', gathers.length === 2 && fired.length === 2 && gathers[1].again && gathers[1].time === CFG.CRAB_TWICE_GATHER
      && fired[1].at - fired[0].at <= CFG.CRAB_BEAM_TIME + CFG.CRAB_TWICE_SCUTTLE + CFG.CRAB_TWICE_GATHER + 0.1 && of(all, 'scuttle').length >= 1, fired.map((e) => e.at.toFixed(1)).join(', '));
    // What the story is told of it (story.js): each beam as it ends, and the
    // face down to a third, once; here it is there while the lens is lit, so
    // that is told as the lens goes dark, after the beam.
    const done = of(all, 'laserdone'), third = of(all, 'facethird');
    ok('each beam is told as it ends, whether it saw the mech and how many rods stood it', done.length === 2 && done.every((e, i) => e.seen === true && e.rods === 0 && Math.abs(e.at - fired[i].at - CFG.CRAB_BEAM_TIME) < 2 * DT),
      JSON.stringify(done.map((e) => [e.seen, e.rods, e.at])));
    ok('...and the face down to a third once: if the lens is lit then, as it goes dark, after the beam is told', third.length === 1 && third[0].at === done[0].at && all.indexOf(third[0]) > all.indexOf(done[0]));
    const h = faced(), t0 = h.t;
    h.boss.face.hp = h.boss.face.maxHp * CFG.CRAB_TWICE - 1;
    const ev = watch(h, 1, hold({ s: A.cs + 100, x: A.cx, y: A.floorY + 40 }));
    ok('...and if it is dark, there and then', !h.boss.laser && of(ev, 'facethird').length === 1 && of(ev, 'facethird')[0].at - t0 < 2 * DT);
  }
  // Threat: more hit points, never a shorter wind-up, and the same room.
  {
    const strong = bout({ threat: 12 }), weak = bout();
    ok('threat gives the claws and the face more hit points', strong.boss.claws.every((e) => e.hp > weak.boss.claws[0].hp * 1.3) && strong.boss.face.hp > weak.boss.face.hp * 1.3);
    const h = faced({ threat: 12 }), b = beam(h, { s: A.cs + 70, x: A.cx + 20, y: A.floorY + 18 });
    ok('...but no wind-up shortens, the gathering least of all; and the beam still costs three hull', of(b.all, 'gather')[0].time === CFG.CRAB_GATHER && b.lost === CFG.CRAB_BEAM_DAMAGE && h.arenaObstacles.filter((o) => o.name === 'rod').length === 6);
    const w = fighting({ threat: 12 }); w.player.hull = 1e9;
    const ups = of(watch(w, 30, pilot), 'windup');
    ok('...of the claws\' either', ups.length > 3 && ups.every((e) => e.time === CFG.CRAB_WINDUP[e.attack]));
  }

  // --- The end: the face destroyed, it goes down the well
  {
    g = faced(); c = g.boss;
    c.face.hp = 0;
    let gone = null, clear = null, off = null, out = null, at = null, hurts = 0;
    all = watch(g, 24, hold(null), (q) => {
      for (const e of q.events) {
        if (e.type === 'crabgone') gone = q.t;
        if (e.type === 'flyoff') off = q.t;
        if (e.type === 'outofcore') out = q.t;
        if (e.type === 'hurt' && off !== null) hurts++;
        if (e.type === 'clear') { clear = q.t; at = { s: q.player.s, x: q.player.x, y: q.player.y }; }
      }
    });
    ok('with its face destroyed it goes down through the well', of(all, 'crabdown').length === 1 && of(all, 'crabsink').length === 1 && gone !== null && g.leaving === c && !g.boss);
    ok('...and the fight is not won until it has gone', g.state === 'clear' && clear > gone);
    ok('...then the mech turns and flies itself out the way it came in, through the gate, and the stage is clear once it is up the way in',
      off > gone && out > off && clear >= out && !!at && at.s < A.entryS - CFG.CRAB_OUT && Math.abs(at.x) < core.tubeHW(A.entryS) && Math.abs(at.y) < core.tubeHH(A.entryS) && hurts === 0,
      `gone ${gone}, off ${off}, out ${out}, clear ${clear}, at ${JSON.stringify(at)}`);
  }

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => { const h = createSim(core, { startArena: true, ...opts }); for (let i = 0; i < Math.round(300 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the crab down, with the rifle alone', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), twice = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === twice.t && one.score === twice.score && one.state === 'clear');
  console.log(`the crab against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}
