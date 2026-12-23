// door.mjs — the check's rules for stage 6's hangar door (src/door.js), the
// other fight on the path.

import { CFG } from '../../src/config.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { BOSSES } from '../../src/arena.js';
import { doorWarning, shaded } from '../../src/door.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { SUITES } from '../../src/score.js';
import { ok, clamp, DT, NONE } from './kit.mjs';

// --- The hangar door (src/held.js, src/door.js) ------------------------------------------
// Tried at the end of a short way along the seam with the rival beside the mech
// (?path=door), which goes on through the bay into the core, as it will be in
// stage 6. A fight on the path in front of the mech: the box, the barrier that
// takes two, and the lens with the rival as the cover.
{
  const seam = makeStage(1, { path: 'door' }), [H] = seam.holds, q = H.room, EPS = 1e-6, R = CFG.PLAYER_RADIUS;
  const [NEAR, FAR, HW, HH] = CFG.DOOR_BOX;
  ok('the hangar door is tried at the end of a path along the seam, as practice, and the path goes on to the core', seam.trial === 'path' && seam.number === 6 && seam.look === 'rock'
    && seam.arena.boss === 'crab' && seam.holds.length === 1 && H.boss === 'door' && BOSSES.door && typeof BOSSES.door.spawn === 'function' && seam.companion === 0
    && H.door < seam.length && seam.length - H.door === 600 && seam.sections.at(-1).cue === 'drone');
  ok('the box is in front of the door, facing it: 70 wide, 40 high, and from 20 to 140 short of its wall', H.box && H.face.s === 1 && H.face.x === 0
    && q.s0 === H.door - FAR && q.s1 === H.door - NEAR && q.x1 - q.x0 === 70 && q.y1 - q.y0 === 40 && q.x0 === -HW && q.y0 === -HH && FAR === 140 && NEAR === 20);
  ok('...the level is held as the mech comes into it, with nothing laid to come near it, and nothing in the way', H.s === H.door - CFG.DOOR_HOLD && H.s > q.s0 && H.s < q.s1
    && seam.spawns.every((sp) => sp.at < q.s0 - 150 || sp.at > H.door + 60) && seam.obstacles.every((o) => o.s1 < q.s0 - R || o.s0 > H.door));
  ok('...and the door is wide and high enough for the tube to go on through it', [0, 30].every((ds) => seam.tubeHW(H.door + ds) + R < CFG.DOOR_W / 2 && seam.tubeHH(H.door + ds) + R < CFG.DOOR_H / 2));
  ok('...and it has its own track: the rival\'s motif in the major', H.cue === 'door' && !!SUITES[seam.music].door);

  const DTn = (secs) => Math.round(secs / DT);
  const bout = (opts = {}) => { const g = createSim(seam, { startS: H.s - 40, noEnemies: true, seed: 3, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < DTn(seconds) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  const put = (g, at) => Object.assign(g.player, at, { vs: 0, vx: 0, vy: 0, dashT: 0 });
  const held = (opts) => { const g = bout(opts); until(g, (h) => h.mode === 'held' && h.hold.drawn, 8); return g; };
  // Nothing of its defences, nor the rival's rush, until asked for.
  const calm = (g, rival = true) => { const d = g.boss; d.state = 'rest'; d.stateT = 1e9; if (rival) d.rushT = 1e9; return d; };

  // --- The rival on the way, and coming up on the door
  let g = createSim(seam, { seed: 3, noEnemies: true }), p = g.player;
  const ahead0 = g.escort && g.escort.s - p.s, side0 = g.escort && Math.abs(g.escort.x);
  let behind = Infinity;
  watch(g, 3, NONE, (h) => { behind = Math.min(behind, h.escort.s - h.player.s); });
  ok('the rival flies the seam beside the mech from the start, a little ahead of it, and to one side', !!g.escort && !g.escort.gone && ahead0 > 20 && side0 > 3 && behind > 20, `${behind.toFixed(1)} ahead at least`);
  g = bout(); p = g.player;
  let all = watch(g, 1.5);
  let d = g.boss;
  ok('coming up on the door the level is held there, and its fight begins', g.mode === 'held' && g.hold === g.holds[0] && of(all, 'hold').length === 1 && d && d.kind === 'door');
  ok('...it is three parts, across it from left to right: a projector, the door, a projector', d.parts.map((e) => e.type).join() === 'projector,shutter,projector'
    && d.parts[0].x < d.parts[1].x && d.parts[1].x < d.parts[2].x && d.parts.every((e) => g.enemies.includes(e)) && d.parts.every((e) => Math.abs(e.s - H.door) < 3));
  ok('...the projectors lit and the barrier up: the door cannot be hurt', d.projectors.every((e) => e.lit && !e.proof && e.hp === e.maxHp) && d.shutter.proof && d.window === 0);
  ok('...the lock on the projector nearer the mech across the box', d.projectors.includes(g.target) && Math.abs(g.target.x - p.x) <= Math.min(...d.projectors.map((e) => Math.abs(e.x - p.x))));
  ok('...and the rival there with it, taken into the fight', d.ace === g.escort && !g.escort.gone && !g.enemies.includes(d.ace));

  // --- In the box
  g = held(); p = g.player; d = calm(g);
  const setting = p.throttle, mult = p.mult, spawned = g.spawnIdx;
  let outside = 0;
  const wander = (h, i) => ({ ...NONE, x: Math.sin(i / 97) * 1.3, y: Math.cos(i / 61) * 1.2, throttle: Math.sin(i / 40) > 0 ? 1 : -1, dash: i % 150 < 3 });
  watch(g, 30, wander, (h) => { const m = h.player; if (m.s < q.s0 - EPS || m.s > q.s1 + EPS || m.x < q.x0 - EPS || m.x > q.x1 + EPS || m.y < q.y0 - EPS || m.y > q.y1 + EPS) outside++; });
  ok('in the fight the mech stays in the box, whatever is asked of it', outside === 0 && g.mode === 'held', `${outside} steps out`);
  ok('...and the throttle changes nothing: the setting stays where it was left, and the level waits', p.throttle === setting && p.mult === mult && g.spawnIdx === spawned);
  const from0 = { s: H.door - 80, x: 0, y: 0 };
  const moved = (input) => { put(g, from0); watch(g, 0.4, { ...NONE, ...input }); return { s: p.s - from0.s, x: p.x - from0.x, y: p.y - from0.y }; };
  const fwd = moved({ throttle: 1 }), aft = moved({ throttle: -1 }), right = moved({ x: 1 }), climb = moved({ y: 1 });
  ok('the stick moves it as the screen shows it, seen from behind: the throttle nearer the door and further, right to the right, and up', fwd.s > 6 && aft.s < -6 && right.x > 6 && climb.y > 6
    && [fwd, aft].every((m) => Math.abs(m.x) < 0.5 && Math.abs(m.y) < 0.5) && Math.abs(right.s) < 0.5 && Math.abs(climb.s) < 0.5, JSON.stringify({ fwd, right, climb }));
  g.target = d.parts[0];
  const press = (h) => { watch(h, DT, { ...NONE, lock: true }); watch(h, DT); };
  const order = [g.target.name];
  for (let i = 0; i < 3; i++) { press(g); order.push(g.target.name); }
  ok('the lock control moves the lock across it to the right, and from the last back to the first', order.join() === 'Left projector,Shutter,Right projector,Left projector', order.join());
  put(g, { s: H.door - 60, x: 0, y: 0 });
  g.target = d.shutter;
  const door0 = d.shutter.hp;
  all = watch(g, 2, { ...NONE, auto: true });
  ok('the door loses nothing under its barrier', d.shutter.hp === door0 && of(all, 'hit').some((e) => e.warded));

  // --- The projectors and the window
  g = held(); p = g.player; d = calm(g);
  const [L, Rt] = d.projectors;
  put(g, { s: H.door - 70, x: -10, y: 0 });
  g.target = L;
  all = watch(g, 3, { ...NONE, auto: true }, (h) => { if (!L.lit) h.target = null; });
  ok('a projector can be put out: it goes dark, and cannot be hurt while it is', !L.lit && L.proof && of(all, 'projectorout').length === 1 && of(all, 'projectorout')[0].alone);
  const dark = of(all, 'projectorout')[0].at;
  all = watch(g, CFG.DOOR_RELIGHT + 0.2);
  const relit = of(all, 'projectorlit')[0];
  ok('...one put out alone is lit again by the other, whole, as long after as the plan says', L.lit && !L.proof && L.hp === L.maxHp && relit && Math.abs(relit.at - dark - CFG.DOOR_RELIGHT) < 0.05 && d.shutter.proof && d.window === 0, relit && (relit.at - dark).toFixed(2));
  ok('...it is never reaped: dark or lit, it is a part', g.enemies.includes(L) && g.enemies.includes(Rt));
  // Both, within the time.
  L.hp = 0;
  watch(g, 1);
  Rt.hp = 0;
  all = watch(g, DT * 2);
  ok('both out together, the barrier comes down: the lock goes to the door by itself, and the window pays', d.window > 0 && !d.shutter.proof && g.target === d.shutter && of(all, 'barrierdown').length === 1 && d.windows === 1);
  const hp0 = d.shutter.hp;
  put(g, { s: H.door - 50, x: 0, y: 0 });
  all = watch(g, CFG.DOOR_WINDOW - 1.2, { ...NONE, auto: true });
  ok('...everything hurts it, the rival\'s lance as well', d.shutter.hp < hp0 && of(all, 'lance').length > 0 && of(all, 'lance').every((e) => e.door));
  all = watch(g, 1.4);
  const hp1 = d.shutter.hp;
  ok('...and when the window shuts both projectors are whole again, and the barrier up', d.window <= 0 && d.projectors.every((e) => e.lit && e.hp === e.maxHp) && d.shutter.proof && of(all, 'barrierup').length === 1
    && d.projectors.includes(g.target));
  g.target = d.shutter;
  watch(g, 2, { ...NONE, auto: true });
  ok('...the door keeps what it lost, and loses nothing again under the barrier', d.shutter.hp === hp1 && hp1 < d.shutter.maxHp);

  // --- The rival's rush
  g = held(); p = g.player; d = calm(g, false);
  d.rushT = 0.5;
  put(g, { s: H.door - 80, x: -15, y: 0 });
  g.target = d.projectors[0];
  const seen = [];
  all = watch(g, 4, NONE, (h) => { const a = h.boss.ace; if (seen.at(-1) !== a.act) seen.push(a.act); });
  const lineup = of(all, 'lineup')[0], rush = of(all, 'rush')[0], cleave = of(all, 'cleave')[0];
  ok('the rival lines up on the projector the mech is not locked on, as it used to on the mech: its line follows, locks and blinks, and it goes', lineup && lineup.part === 'right' && seen.join().startsWith('station,line,blink,rush,back')
    && rush && Math.abs(rush.at - lineup.at - CFG.DOOR_RUSH_AIM - CFG.DOOR_RUSH_LOCK) < 0.05 && of(all, 'beamlock').length === 1, seen.join());
  ok('...and goes through it with the great blade: it is out', cleave && cleave.part === 'right' && !d.projectors[1].lit && of(all, 'projectorout').length === 1);
  ok('...the barrier stays up: the mech\'s was not out', d.shutter.proof && d.window === 0);
  const lineups = of(watch(g, 3 * CFG.DOOR_RUSH_EVERY + 0.1), 'lineup');
  ok('...and it lines up again every ten seconds', lineups.length === 3 && lineups.every((e, i) => i === 0 || Math.abs(e.at - lineups[i - 1].at - CFG.DOOR_RUSH_EVERY) < 0.05), lineups.map((e) => e.at.toFixed(2)).join(' '));
  // The rifle, begun at the blink, is in time; one full charge from the second rifle does it alone.
  const inTime = (lead, weapon = 1) => {
    const h = held({ weapon }), dd = calm(h, false);
    dd.rushT = 0.2;
    put(h, { s: H.door - 70, x: -12, y: 0 });
    h.target = dd.projectors[0];
    let fire = false;
    const ev = watch(h, 1 + CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK + 5, (k) => { const a = k.boss.ace; if (a.act === 'blink' && a.aiT <= CFG.DOOR_RUSH_LOCK - lead) fire = true; return { ...NONE, auto: fire && dd.projectors[0].lit }; });
    return { opened: of(ev, 'barrierdown').length === 1, ev };
  };
  ok('the rifle, begun at the blink, puts the mech\'s projector out in time: the barrier comes down', inTime(0).opened);
  ok('...one full charge from the second rifle does it alone, and the first rifle alone cannot do both in the time', CFG.CHARGE_DAMAGE[2] >= CFG.DOOR_PROJECTOR_HP
    && 2 * CFG.DOOR_PROJECTOR_HP / CFG.FIRE_RATE[1] > CFG.DOOR_RELIGHT);
  // Late: its own put out more than the relight's time after the rush does nothing.
  { const h = held(), dd = calm(h, false); dd.rushT = 0.2; watch(h, 1.5 + CFG.DOOR_RELIGHT + 0.3); dd.projectors[0].hp = 0; const ev = watch(h, 0.2);
    ok('...but not one put out after the rival\'s is lit again', of(ev, 'barrierdown').length === 0 && dd.window === 0 && dd.projectors[1].lit); }

  // --- Its defences
  g = held(); p = g.player; d = calm(g);
  put(g, { s: H.door - 90, x: -30, y: 4 });
  d.stateT = 0; d.next = 0; d.volleys = 0;
  let fired = [];
  const batteryAim = watch(g, DT);
  const warnedV = doorWarning(g);
  watch(g, CFG.DOOR_VOLLEY_AIM + CFG.DOOR_VOLLEY * CFG.DOOR_VOLLEY_EVERY + 0.1, { ...NONE, x: 0.5 }, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, at: { s: h.player.s, x: h.player.x, y: h.player.y } }); });
  const bat = d.batteries[0];
  const aims = fired.map((f) => { const ds = f.at.s - bat.s, dx = f.at.x - bat.x, dy = f.at.y - bat.y, dl = Math.hypot(ds, dx, dy), v = Math.hypot(f.sh.vs, f.sh.vx, f.sh.vy); return Math.acos(clamp((ds * f.sh.vs + dx * f.sh.vx + dy * f.sh.vy) / dl / v, -1, 1)); });
  ok('a volley: a battery turns on the mech, and fires, shots alternately led and not', of(batteryAim, 'batteryaim').length === 1 && fired.length === CFG.DOOR_VOLLEY
    && aims.every((a, i) => (i % 2 === 0 ? a < 0.02 : a > 0.03)), aims.map((a) => a.toFixed(3)).join(' '));
  ok('...and the HUD says so as it turns', warnedV && warnedV.what === 'volley' && !warnedV.safe);
  const aimed = of(watch(g, 40, NONE, (h) => { h.player.hull = 1e9; }), 'batteryaim');
  ok('...by turns at the mech and at the rival, from above the door and below', aimed.length >= 3 && aimed.every((e, i) => i === 0 || (e.at !== aimed[i - 1].at && Math.sign(e.y) !== Math.sign(aimed[i - 1].y))),
    aimed.map((e) => `${e.at} ${e.y}`).join(', '));
  // While the rival is lined up every gun is on it.
  g = held(); p = g.player; d = calm(g, false);
  d.rushT = 0.1; d.stateT = 0.3; d.next = 0; d.volleys = 0;
  fired = [];
  const lined = (h) => ['line', 'blink', 'rush'].includes(h.boss.ace.act);
  watch(g, 1 + CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK, NONE, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, lined: lined(h) }); });
  const whileLined = fired.filter((f) => f.lined);
  ok('while the rival is lined up for its rush, every gun is on it, and the mech is let alone', whileLined.length > 0 && whileLined.every((f) => f.sh.at === 'rival'), `${whileLined.length} shots, ${whileLined.filter((f) => f.sh.at !== 'rival').length} at the mech`);
  // The bar.
  const barred = (dodge, upright = false) => {
    const h = held(), dd = calm(h);
    put(h, { s: H.door - 80, x: 5, y: 3 });
    dd.barN = upright ? 1 : 0;
    dd.stateT = 0; dd.next = 1;
    const hull0 = h.player.hull, ev = watch(h, DT);
    const warn = doorWarning(h), bar = { ...dd.bar };
    const later = watch(h, CFG.DOOR_BAR_COUNT + CFG.DOOR_BAR_ON + 0.2, (k) => ({ ...NONE, ...(dodge ? (upright ? { x: 1 } : { y: 1 }) : {}), dash: !dodge && k.boss.bar && k.boss.bar.t > CFG.DOOR_BAR_COUNT - 0.05 && !k.player.dashHeld }));
    return { lost: hull0 - h.player.hull, ev: [...ev, ...later], warn, bar };
  };
  const flatIn = barred(false), flatOut = barred(true), upIn = barred(false, true), upOut = barred(true, true);
  ok('the bar: a line at the mech\'s height, or upright at its side, then fire', of(flatIn.ev, 'baraim').length === 1 && !flatIn.bar.upright && Math.abs(flatIn.bar.at - 3) < 0.2 && upIn.bar.upright && Math.abs(upIn.bar.at - 5) < 0.2 && of(flatIn.ev, 'barfire').length === 1);
  ok('...what is in it loses two hull, dashing or not', flatIn.lost === CFG.DOOR_BAR_DAMAGE && upIn.lost === CFG.DOOR_BAR_DAMAGE && CFG.DOOR_BAR_DAMAGE === 2, `${flatIn.lost} ${upIn.lost}`);
  ok('...and over it, under it or round it loses nothing', flatOut.lost === 0 && upOut.lost === 0);
  ok('...and the HUD says so', flatIn.warn && flatIn.warn.what === 'bar' && !flatIn.warn.safe);
  // The fighters.
  g = held(); p = g.player; d = calm(g);
  d.stateT = 0; d.next = 2;
  all = watch(g, DT * 2);
  d.stateT = 1e9;
  const out = d.fighters.slice();
  ok('fighters: three out of the side bays, enemies to be shot down', of(all, 'fighters').length === 1 && out.length === CFG.DOOR_FIGHTERS && out.every((e) => g.enemies.includes(e) && e.type === 'flyer' && Math.abs(Math.abs(e.x) - CFG.DOOR_W / 2) > 5));
  all = watch(g, CFG.DOOR_FIGHTER_LIFE + 6, NONE, (h) => { h.player.hull = 1e9; });
  ok('...which fire at the mech, and go back when their time is up', of(all, 'fighterback').length === CFG.DOOR_FIGHTERS && d.fighters.length === 0 && out.every((e) => !g.enemies.includes(e)));
  // Quicker after each window.
  const restsAfter = (windows) => { const h = held(), dd = h.boss; dd.rushT = 1e9; dd.windows = windows; const r = []; let was = dd.state; watch(h, 30, NONE, (k) => { k.player.hull = 1e9; if (k.boss.state === 'rest' && was !== 'rest') r.push(k.boss.stateT); was = k.boss.state; }); return r; };
  const r0 = restsAfter(0), r2 = restsAfter(2), k2 = Math.pow(1 - CFG.DOOR_QUICKER, 2);
  ok('its rests shorten by a third after each window', r0.length >= 3 && r2.length > r0.length && r0.every((t) => t >= CFG.DOOR_REST[0] - EPS && t <= CFG.DOOR_REST[1] + EPS)
    && r2.every((t) => t >= CFG.DOOR_REST[0] * k2 - EPS && t <= CFG.DOOR_REST[1] * k2 + EPS));
  const more = held({ threat: (6 - 1) * CFG.THREAT_PER_STAGE + 12 }).boss;
  ok('threat gives the door and its projectors more hit points, and its volleys more shots', more.parts.every((e, i) => e.maxHp > d.parts[i].maxHp) && Math.round(CFG.DOOR_VOLLEY + CFG.DOOR_VOLLEY_MORE * 12) > CFG.DOOR_VOLLEY);

  // --- Broken: the lens, and the rival's shadow
  const broken = (opts) => {
    const h = held(opts), dd = calm(h);
    put(h, { s: H.door - 80, x: 6, y: -2 });
    h.player.hull = h.player.maxHull = 20;
    const before = h.score;
    dd.shutter.hp = 0;
    return { h, dd, before, ev: watch(h, DT * 2) };
  };
  let b = broken();
  ok('the door destroyed, it falls away and behind it is a lens, gathering; the lock is off, and the door paid as a mid-boss', b.dd.broken && b.dd.lens && b.dd.lens.state === 'gather' && of(b.ev, 'doorfalls').length === 1
    && !b.h.target && !b.h.enemies.includes(b.dd.shutter) && b.dd.projectors.every((e) => !b.h.enemies.includes(e)) && of(b.ev, 'kill').some((e) => e.enemy === 'shutter'));
  const lensT = [];
  all = watch(b.h, CFG.DOOR_GATHER - 0.2, NONE, (h) => { lensT.push(h.boss.ace.act); });
  ok('...the rival\'s line appears, not on the mech: it comes across and stops between the two, its fins out in front of it', of(all, 'lineup').some((e) => e.cover) && b.dd.ace.act === 'ward'
    && b.dd.fins.every((f) => f.state === 'shield') && of(all, 'finsout').some((e) => e.ward) && shaded(b.h) && doorWarning(b.h).what === 'lens' && doorWarning(b.h).safe);
  const r = b.h.player, A = b.dd.ace;
  ok('...a little in front of the mech, on the line from the lens', Math.abs(Math.hypot(A.s - r.s, A.x - r.x, A.y - r.y) - CFG.DOOR_COVER) < 0.6);
  const lost = (move) => {
    const k = broken(), h = k.h, hull0 = h.player.hull;
    h.player.shield = h.player.shieldMax;
    const ev = watch(h, CFG.DOOR_GATHER + CFG.DOOR_BEAM_TIME + CFG.DOOR_THROWN + 0.5, (z) => ({ ...NONE, ...(z.boss && z.boss.lens && z.boss.lens.state === 'fire' ? move(z) : {}) }));
    return { lost: hull0 - h.player.hull, ev: [...k.ev, ...ev], h, before: k.before };
  };
  const still = lost(() => ({})), away = lost(() => ({ x: 1 })), dashing = lost((z) => ({ x: -1, dash: !z.player.dashHeld && z.t % 0.7 < DT }));
  ok('a mech in the rival\'s shadow loses nothing to the lens', still.lost === 0 && of(still.ev, 'greatlaser').length === 1, `lost ${still.lost}`);
  ok('...a mech that leaves it loses three hull, once, dashing or not, shield or not', away.lost === CFG.DOOR_BEAM_DAMAGE && dashing.lost === CFG.DOOR_BEAM_DAMAGE && CFG.DOOR_BEAM_DAMAGE === 3, `${away.lost} ${dashing.lost}`);
  ok('...the fins fail one at a time, and the rival is lost: thrown back past the mech and down, dark', of(still.ev, 'finfail').length === 4 && of(still.ev, 'rivallost').length === 1
    && of(still.ev, 'finfail').every((e, i, l) => i === 0 || e.at > l[i - 1].at + 0.5));
  ok('...and the level takes hold again: it is won, and the rival gone', still.h.mode === 'path' && still.h.holds[0].state === 'won' && still.h.escort && still.h.escort.gone && !still.h.boss
    && of(still.ev, 'bossdown').some((e) => e.held && e.kind === 'door'));
  ok('...it pays as a mid-boss, more than the battle car, less than a boss, and leaves a repair and a power pickup', still.h.score - still.before >= CFG.DOOR_SCORE && CFG.DOOR_SCORE > CFG.CAR_SCORE && CFG.DOOR_SCORE < CFG.BOSS_SCORE
    && ['repair', 'power'].every((kind) => of(still.ev, 'drop').some((e) => e.kind === kind)));
  watch(still.h, 3);
  ok('...the mech is drawn back into the tube and goes on through the door', still.h.mode === 'path' && !still.h.back && still.h.player.s > H.door + 20 && Math.abs(still.h.player.x) < seam.tubeHW(still.h.player.s));

  // --- A run begun past it, and doing nothing
  g = bout({ startS: q.s1 + 30 });
  all = watch(g, 2);
  ok('a run begun past it does not come back to it, and the rival is not there', g.holds[0].state === 'past' && g.mode === 'path' && of(all, 'hold').length === 0 && !g.escort);
  g = bout();
  watch(g, 90);
  ok('doing nothing, the level waits at the door for ever, and the door loses nothing', g.mode === 'held' && g.boss && g.boss.shutter.hp === g.boss.shutter.maxHp && !g.boss.broken);

  // --- The pilots win it with the rifle alone
  const fly = (pl, opts = {}) => {
    const h = createSim(seam, { startS: H.s - 60, noEnemies: true, ...opts });
    let t0 = 0;
    for (let i = 0; i < DTn(240) && h.state === 'play'; i++) {
      step(h, pl(h, i), DT);
      for (const e of h.events) { if (e.type === 'hold') t0 = h.t; if (e.type === 'bossdown' && e.held) h.fought = h.t - t0; if (e.type === 'barrierdown') h.windows = (h.windows || 0) + 1; }
      h.events.length = 0;
      if (h.fought) break;
    }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.fought ? 'won' : h.state} ${h.player.hull}/${h.player.maxHull} ${(h.fought || 0).toFixed(1)}s ${h.windows || 0}w`).join(', ');
  const won = (h) => !!h.fought && h.state === 'play';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot breaks the door with the rifle alone, in three windows', runs.every((h) => won(h) && h.windows === 3), told(runs));
  ok('...in under a minute', runs.every((h) => h.fought > 30 && h.fought < 60), told(runs));
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: (6 - 1) * CFG.THREAT_PER_STAGE + 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: (6 - 1) * CFG.THREAT_PER_STAGE + 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const one = fly(pilot, { seed: 9 }), again = fly(pilot, { seed: 9 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && won(one));
  console.log(`the hangar door against the test pilot: ${told(runs)};  at full threat: ${told(strong)}`);
}
