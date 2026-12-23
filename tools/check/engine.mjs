// engine.mjs — the check's rules for the storm and stage 5's boss, the engine
// (src/loco.js), and the test pilot's fights with it.

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { inFootprint, harm } from '../../src/body.js';
import { gunBears, locoWarning } from '../../src/loco.js';
import { locksOn } from '../../src/lasers.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { ok, clamp, DT, NONE } from './kit.mjs';

// --- The storm, and the engine (src/loco.js) -----------------------------------------
// Like the plaza, the storm is tried in stage 1's place as practice. It and the
// engine are twice the size they were first built, as the train is.
{
  const yard = makeStage(1, { arena: 'storm' }), A = yard.arena;
  const [HF, HR, HU] = CFG.LOCO_HULL, EPS = 1e-6;
  const bout = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  // Holds the mech at a place on the engine's own terms: forward, to the right
  // and up from its middle.
  const at = (g, f, r, u) => { const h = g.boss.hull; return { s: h.s + h.hs * f - h.hx * r, x: h.x + h.hx * f + h.hs * r, y: h.y + u }; };
  const put = (g, q) => Object.assign(g.player, q, { vs: 0, vx: 0, vy: 0 });
  // No wing for now: the hood open, and the window going on.
  const bare = (g) => { const b = g.boss; b.state = 'window'; b.stateT = 1e9; b.hood = 1; b.gun.proof = false; return b; };

  ok('the storm is a drum with the engine in it, as practice', yard.trial === 'arena' && A.shape === 'drum' && A.look === 'storm' && A.boss === 'loco' && A.sand);
  ok('stage 5 leads to it, and no other', STAGE_NAMES.every((_, i) => (makeStage(i + 1).arena.look === 'storm') === (i === 4)));
  const back = A.cs + CFG.LOCO_AT - HF;
  ok('the train is in a line behind the engine, each car on the sand', A.train.length >= 4 && A.train.every((c, i) => c.s1 < (i ? A.train[i - 1].s0 : back) && c.y0 === A.floorY && c.y1 > c.y0 && c.hx > 0));
  ok('...and its cover is those cars of it inside the drum, low enough to stand on', A.cover.length === A.train.filter((c) => c.s1 > A.cs - A.radius).length && A.cover.length >= 3
    && A.cover.every((o) => A.train[o.car].s0 === o.s0 && A.train[o.car].y1 === o.y1 && o.y1 + CFG.ARENA_STAND < A.topY));

  // --- As it stands
  let g = bout(), b = g.boss, p = g.player;
  ok('the engine is one boss, and what can be hurt is its gun', b.kind === 'loco' && b.core === b.gun && b.parts.length === 1 && g.enemies.length === 1 && g.enemies[0] === b.gun && g.target === b.gun && b.wreck);
  ok('it is about 160 long, 28 wide and 32 high, standing on the sand: twice the size it was first built, as the train is', Math.abs(b.hull.y - HU - A.floorY) < EPS && 2 * HF === 160 && 2 * HR === 28 && 2 * HU === 32);
  ok('its gun starts under the hood, and can be locked but not hurt', b.gun.proof && b.hood === 0 && !harm(g, b.gun, 50) && b.gun.hp === b.gun.maxHp);
  let all = watch(g, CFG.LOCO_INTRO - 0.1);
  ok('it waits while the mech comes in', b.state === 'intro' && !of(all, 'gunaim').length && !of(all, 'klaxon').length);
  // The engine's scene (story.js, engine-meet) is shown 0.7 of a second after the first klaxon.
  all = all.concat(watch(g, 0.1 + 0.8));
  ok('...then the first wing\'s klaxon, and two drones are off the racks before anything of the engine\'s has fired or aimed',
    of(all, 'klaxon').length === 1 && of(all, 'klaxon')[0].first && of(all, 'droneout').length >= 2 && !['gunaim', 'rakeaim', 'efire', 'gunfire'].some((t) => of(all, t).length));

  // --- The sand is not ground; the train and the engine's back are
  g = bout(); put(g, { s: A.cs - 60, x: A.cx + 70, y: A.floorY + 1 });
  let low = Infinity, landed = false;
  watch(g, 2, { ...NONE, y: -1 }, (q) => { low = Math.min(low, q.player.y); landed = landed || q.player.grounded; });
  ok('the mech will not come down onto the sand: it holds over it', !landed && Math.abs(low - A.floorY - CFG.SAND_HOVER) < 0.01, `${(low - A.floorY).toFixed(2)} over it`);
  const box = A.cover.find((o) => o.name === 'box');
  g = bout(); put(g, { s: (box.s0 + box.s1) / 2, x: A.cx, y: box.y1 + 5 }); watch(g, 1.5, { ...NONE, y: -1 });
  ok('...but on a car\'s roof it lands, and stands', g.player.grounded && Math.abs(g.player.groundY - box.y1) < EPS);
  g = bout(); put(g, at(g, -20, 0, HU + 5)); watch(g, 1.5, { ...NONE, y: -1 });
  ok('...and on the engine\'s back', g.player.grounded && Math.abs(g.player.y - (g.boss.hull.y + HU + CFG.ARENA_STAND)) < 0.05);

  // --- The gun's reach, and its line
  g = bout(); b = bare(g); put(g, at(g, 24, 0, HU + 12));
  all = watch(g, 4, NONE, (q) => q.boss && q.player.s === q.player.s);
  ok('the gun cannot be brought down onto its own back', !of(all, 'gunaim').length);
  g = bout(); b = bare(g); put(g, at(g, 0, HR + 4, -HU + CFG.SAND_HOVER));
  all = watch(g, 4);
  ok('...nor onto a mech low beside the hull', !of(all, 'gunaim').length);
  g = bout(); b = bare(g); put(g, { s: A.cs + 120, x: A.cx + 40, y: A.floorY + 30 });
  let line = null;
  all = watch(g, 3, NONE, (q) => { line = line || q.lines.find((L) => L.gun); });
  const fired = of(all, 'gunfire')[0];
  ok('out in front, a line comes, locks and is fired down', line && of(all, 'gunlock').length && fired && of(all, 'hurt').length === 1);
  ok('...the line ending a little past the mech', fired && Math.abs(fired.len - (Math.hypot(A.cs + 120 - fired.s, A.cx + 40 - fired.x, A.floorY + 30 - fired.y) + CFG.LOCO_PAST)) < 1, fired && fired.len.toFixed(1));
  g = bout(); b = bare(g); put(g, { s: A.cs + 120, x: A.cx + 40, y: A.floorY + 30 });
  let ring = 0;
  all = watch(g, 4, (q) => ({ ...NONE, x: 1, y: clamp((A.floorY + 30 - q.player.y) / 3, -1, 1) }), (q) => { if (q.events.some((e) => e.type === 'shellburst')) ring = q.eShots.filter((sh) => !sh.kind && sh.vy === 0 && sh.life > CFG.LOCO_RING_LIFE - 1.5 * DT).length; });
  ok('...and a shell that misses bursts into a flat ring where its line ends', of(all, 'shellburst').length && ring === CFG.LOCO_RING && !of(all, 'hurt').length);
  // Low behind the engine, beside its train, its own bulk is between: the gun waits.
  g = bout(); b = bare(g); put(g, { s: (box.s0 + box.s1) / 2, x: A.cx + box.x1 + 1.5, y: A.floorY + CFG.SAND_HOVER });
  ok('low behind the engine, beside its train, the gun waits: its own bulk is between', !of(watch(g, 4), 'gunaim').length);
  // A car stops a drone's shot: one over the far side of the train does not fire.
  g = bout(); b = g.boss;
  until(g, (q) => q.boss.state === 'shut');
  const pin = (side) => (q) => { put(q, { s: (box.s0 + box.s1) / 2, x: A.cx + box.x1 + 1.5, y: A.floorY + CFG.SAND_HOVER }); q.boss.drones.forEach((e, i) => Object.assign(e, { s: q.player.s - 10 + 7 * i, x: A.cx + side * 30, y: A.floorY + CFG.LOCO_DRONE_HIGH, bs: 0, bx: 0, by: 0 })); };
  const hid = of(watch(g, 3, NONE, pin(-1)), 'efire').length, seen = of(watch(g, 3, NONE, pin(1)), 'efire').length;
  ok('a car between stops the drones\' shots: they hold them', hid === 0 && seen >= 3, `${hid} against ${seen}`);

  // --- The wings, the hood and the window, through the whole fight
  g = bout({ seed: 2 }); b = g.boss;
  const fight = { shutOk: true, openOk: true, kept: true, wings: [], opened: [], lastDown: null, late: 0, bare: 0, ended: null };
  let hp = b.gun.hp;
  all = watch(g, 240, pilot, (q) => {
    const L = q.boss || q.leaving, up = L.drones.filter((e) => q.enemies.includes(e)).length;
    if ((up || L.state === 'launch') && (!L.gun.proof || L.state === 'window')) fight.shutOk = false;
    if (L.state === 'window' && L.hood >= 1 && L.gun.proof && q.boss) fight.openOk = false;
    if (L.gun.hp > hp + EPS) fight.kept = false;
    if (L.gun.hp < hp - EPS && L.gun.proof) fight.bare++;
    hp = L.gun.hp;
    for (const e of q.events) {
      if (e.type === 'klaxon') fight.wings.push(e.n);
      if (e.type === 'hoodopen') fight.opened.push(q.t);
      if (e.type === 'bossdown') fight.ended = { t: q.t, hp: L.gun.hp };
    }
  });
  ok('wings of four, then six, then eight', fight.wings.length >= 4 && fight.wings.slice(0, 4).join() === '4,6,8,8', fight.wings.join());
  ok('the hood is shut while any drone is up, or a wing is going up', fight.shutOk);
  ok('...and open when the last is down: then, and only then, the gun is hurt', fight.openOk && fight.bare === 0 && fight.opened.length >= 3);
  ok('the gun keeps the damage it has taken', fight.kept);
  ok('the fight ends only with the gun', fight.ended && fight.ended.hp <= 0 && of(all, 'kill').filter((e) => e.enemy === 'flyer').length >= 4 + 6 + 8);
  ok('it takes the rifle about four windows', fight.opened.length >= 3 && fight.opened.length <= 5, `${fight.opened.length}`);
  ok('it uncouples once, on the way', of(all, 'uncouple').length === 1);
  ok('the engine goes up with its gun, a wreck', of(all, 'enginegoes').length === 1 && g.leaving && g.leaving.kind === 'loco' && g.state === 'clear');

  // --- Each drone is a part, joining as it leaves
  g = bout(); b = g.boss;
  until(g, (q) => q.boss.state === 'shut');
  const wing = b.drones.slice();
  ok('each drone of a wing is a part, an enemy of its own, that can be locked', wing.length === 4 && wing.every((e) => b.parts.includes(e) && g.enemies.includes(e) && e.name && e.hp === CFG.LOCO_DRONE_HP && e.type === 'flyer'));
  ok('...and the lock goes to the nearest', wing.includes(g.target) && wing.every((e) => Math.hypot(e.s - g.player.s, e.x - g.player.x, e.y - g.player.y) >= Math.hypot(g.target.s - g.player.s, g.target.x - g.player.x, g.target.y - g.player.y) - EPS));
  ok('...and moves on by itself as each is shot down', (() => { const first = g.target; first.hp = 0; watch(g, DT); return g.target && g.target !== first && wing.includes(g.target); })());
  // They keep their distance, out of the cars and the engine, and never fire more than two a second between them.
  g = bout({ seed: 5 }); b = g.boss; p = g.player;
  until(g, (q) => q.boss.state === 'shut');
  let shots = [], far = [], high = Infinity, turn = 0;
  // The mech going round the drum, quickly.
  const lap = (q) => { turn += 0.2 * DT; const r = 160, v = 0.2 * r; Object.assign(q.player, { s: A.cs + Math.cos(turn) * r, x: A.cx + Math.sin(turn) * r, y: A.floorY + 50, vs: -Math.sin(turn) * v, vx: Math.cos(turn) * v, vy: 0 }); return NONE; };
  watch(g, 6, lap, (q) => {
    for (const e of q.events) if (e.type === 'efire') shots.push(q.t);
    for (const e of q.boss.drones) if (e.state === 'fly') { if (e.t > 3) far.push(Math.hypot(e.s - q.player.s, e.x - q.player.x)); high = Math.min(high, e.y - A.floorY); }
  });
  const mean = far.reduce((n, d) => n + d, 0) / far.length;
  ok('the wing keeps 30 to 50 off the mech, and over everything on the train', far.length && mean > CFG.LOCO_DRONE_RANGE[0] - 5 && mean < CFG.LOCO_DRONE_RANGE[1] + 5 && high >= CFG.LOCO_DRONE_HIGH - EPS, `${mean.toFixed(1)} away, ${high.toFixed(1)} up`);
  ok('...and fires one shot at a time, no more than one every LOCO_DRONE_EVERY', shots.length >= 4 && shots.every((t, i) => !i || t - shots[i - 1] >= CFG.LOCO_DRONE_EVERY * g.pace - EPS), `${shots.length}`);

  // --- The lasers' locks gather on the drones near the line to the one locked
  g = bout(); b = g.boss; p = g.player;
  until(g, (q) => q.boss.state === 'shut');
  put(g, { s: A.cs - 60, x: A.cx + 80, y: A.floorY + 40 });
  p.locks.length = 0; p.lockT = 0;
  const aim = (e, turn, d) => { const ys = 0; Object.assign(e, { s: p.s + Math.cos(turn) * d, x: p.x + Math.sin(turn) * d, y: p.y + ys, vs: 0, vx: 0, vy: 0 }); };
  const hold = (q) => { const [e0, e1, e2, e3] = q.boss.drones; aim(e0, 0, 40); aim(e1, 0.2, 50); aim(e2, 0.8, 40); aim(e3, Math.PI, 40); q.target = e0; };
  hold(g);
  watch(g, 3, NONE, hold);
  const [d0, d1, d2, d3] = b.drones;
  ok('the lasers\' locks gather on drones near the line to the one locked...', locksOn(p, d0) > 0 && locksOn(p, d1) > 0);
  ok('...and not on those well off it', locksOn(p, d2) === 0 && locksOn(p, d3) === 0 && !p.locks.includes(b.gun));

  // --- Blind, it fires at where the mech was: a mech that keeps moving is not hit, one that stands is
  for (const seed of [1, 2, 3]) {
    g = createSim(yard, { startArena: true, seed }); b = bare(g); p = g.player; p.hull = p.maxHull = 1e9;
    put(g, { s: A.cs + 160, x: A.cx - 80, y: A.floorY + 52 });
    all = watch(g, 9, (q) => ({ ...NONE, auto: true, x: 1, y: clamp((A.floorY + 52 - q.player.y) / 3, -1, 1) }));
    ok(`blind, the gun's shells do not hit a mech that keeps moving (seed ${seed})`, !of(all, 'hurt').filter((e) => e.kind !== 'rake').length && of(all, 'gunfire').length >= 2);
    g = createSim(yard, { startArena: true, seed }); b = bare(g); p = g.player; p.hull = p.maxHull = 1e9;
    put(g, { s: A.cs + 160, x: A.cx - 80, y: A.floorY + 52 });
    all = watch(g, 9, { ...NONE, auto: true });
    ok(`...and does hit one that stands to pour fire in (seed ${seed})`, of(all, 'hurt').length >= 1);
  }

  // --- The rake: every third turn, a stream swung all the way round, at the mech's height
  {
    const raked = (seen) => of(seen, 'hurt').filter((e) => e.kind === 'rake').length;
    // Going round the gun, out in front, at one height; or climbing off the sheet once it stands.
    const round = (h, climb = 0) => { let turn = 0.6; return (q) => {
      turn += 0.3 * DT;
      const gun = q.boss.gun, r = 110, v = 0.3 * r, up = q.boss.rake && q.boss.rake.state !== 'aim' ? climb : 0;
      Object.assign(q.player, { s: gun.s + Math.cos(turn) * r, x: gun.x + Math.sin(turn) * r, y: A.floorY + h + up, vs: -Math.sin(turn) * v, vx: Math.cos(turn) * v, vy: 0 });
      return NONE;
    }; };
    g = bout({ seed: 4 }); b = bare(g);
    const turns = [], ways = [];
    all = watch(g, 24, round(50), (q) => { for (const e of q.events) { if (e.type === 'gunaim' || e.type === 'rakeaim') turns.push(e.type === 'rakeaim' ? 'rake' : 'shell'); if (e.type === 'rake') ways.push(e.way); } });
    ok('every third turn of the gun is a rake, each the other way round from the last', turns.length >= 6 && turns.every((t, i) => (t === 'rake') === ((i + 1) % CFG.LOCO_RAKE_EVERY === 0))
      && ways.length >= 2 && ways.every((w, i) => !i || w === -ways[i - 1]), `${turns.join()} ${ways.join()}`);
    ok('...and going round does not get out of it: it costs a mech that keeps its height once a time round', raked(all) === ways.length && ways.length >= 2, `${raked(all)} of ${ways.length}`);
    g = bout({ seed: 4 }); b = bare(g);
    all = watch(g, 24, round(50, 8));
    ok('...but one that climbs off its sheet once it stands is not caught', of(all, 'rake').length >= 2 && raked(all) === 0, `${raked(all)} of ${of(all, 'rake').length}`);
    g = bout({ seed: 4 }); b = bare(g);
    all = watch(g, 24, round(50, -8));
    ok('...nor one that dives under it', of(all, 'rake').length >= 2 && raked(all) === 0, `${raked(all)} of ${of(all, 'rake').length}`);
    // Behind the box car, in line with the train: the gun can be turned on it, but the car stops the stream.
    g = bout({ seed: 4 }); b = bare(g);
    const behind = { s: box.s0 - 3, x: A.cx, y: A.floorY + 14 };
    all = watch(g, 24, (q) => { put(q, behind); return NONE; });
    ok('...nor one with a car between', of(all, 'rake').length >= 2 && raked(all) === 0 && gunBears(b, behind), `${raked(all)} of ${of(all, 'rake').length}`);
    // The HUD's box: the sheet marked, and the mech on it or off it.
    g = bout({ seed: 4 }); b = bare(g);
    let onIt = null, offIt = null;
    watch(g, 24, round(50, 8), (q) => {
      const r = q.boss.rake, w = locoWarning(q);
      if (r && r.state === 'aim' && w && w.what === 'rake' && !onIt) onIt = w;
      if (r && r.state === 'fire' && w && w.what === 'rake' && !offIt) offIt = w;
    });
    ok('...and the HUD\'s box says it is coming, and when the mech is off it', onIt && !onIt.safe && onIt.t > 0 && offIt && offIt.safe);
    // Second phase: it comes round twice, aimed again, the other way.
    g = bout({ seed: 4 }); b = bare(g); b.phase = 2;
    const twice = [];
    watch(g, 16, round(50), (q) => { for (const e of q.events) if (e.type === 'rake') twice.push({ t: q.t, way: e.way }); });
    const gap = CFG.LOCO_RAKE_AIM + CFG.LOCO_RAKE_LOCK + 2 * Math.PI / CFG.LOCO_RAKE_TURN;
    ok('in the second phase it rakes twice, aimed again and the other way round', twice.length >= 2 && Math.abs(twice[1].t - twice[0].t - gap) < 0.1 && twice[1].way === -twice[0].way, twice.map((q) => `${q.t.toFixed(2)} ${q.way}`).join(', '));
  }

  // --- The vents: inside its reach for long, the strip the mech is in is marked and scalded
  const ventsOn = (f, r, u, then) => {
    const q = bout(); bare(q); put(q, at(q, f, r, u));
    const seen = watch(q, CFG.LOCO_VENT_AFTER + CFG.LOCO_VENT_WARN + CFG.LOCO_VENT_TIME + 1, (h) => { if (then && h.boss.vent && h.boss.vent.state === 'mark' && h.boss.vent.k > 0.5) put(h, then(h)); return NONE; });
    return seen;
  };
  const scalds = (seen) => of(seen, 'hurt').filter((e) => e.kind === 'vent').length;
  all = ventsOn(8, 0, HU + CFG.ARENA_STAND + 0.5);
  ok('on the engine\'s back by the turret, its back is marked and scalded', of(all, 'ventmark').length === 1 && of(all, 'ventmark')[0].side === 0 && scalds(all) === 1);
  all = ventsOn(0, HR + 4, -HU + CFG.SAND_HOVER);
  ok('...low beside it, its flank', of(all, 'ventmark').length === 1 && of(all, 'ventmark')[0].side === 1 && scalds(all) === 1);
  all = ventsOn(0, -HR - 4, -HU + CFG.SAND_HOVER, (h) => at(h, 0, HR + 4, -HU + CFG.SAND_HOVER));
  ok('...and across to the other side, it is not caught', of(all, 'ventmark').length >= 1 && of(all, 'ventmark')[0].side === -1 && scalds(all) === 0);
  all = ventsOn(8, 0, HU + CFG.ARENA_STAND + 0.5, (h) => ({ s: h.player.s, x: h.player.x + 50, y: A.floorY + 20 }));
  ok('...nor off the engine', of(all, 'ventmark').length === 1 && scalds(all) === 0);
  g = bout(); bare(g); put(g, { s: A.cs - 160, x: A.cx + 120, y: A.floorY + 50 });
  ok('out in the open there are no vents', !of(watch(g, 6), 'ventmark').length);

  // --- Its second phase: it sheds its train, and leaves a repair on its back
  g = bout(); b = bare(g); p = g.player;
  const tender = A.cover.find((o) => o.name === 'tender');
  put(g, { s: (tender.s0 + tender.s1) / 2, x: A.cx, y: tender.y1 + CFG.ARENA_STAND });
  watch(g, 0.3);
  const from = p.s;
  b.gun.hp = b.gun.maxHp / 2;
  all = watch(g, 1);
  const repair = g.pickups.find((k) => k.kind === 'repair');
  ok('at half the gun, between shells, it uncouples', of(all, 'uncouple').length === 1 && b.phase === 2);
  ok('...and the car under the mech takes it along', p.grounded && p.s < from - 1 && g.arenaObstacles.some((o) => o.car === tender.car && Math.abs(p.groundY - o.y1) < EPS), `${(from - p.s).toFixed(1)} back`);
  ok('...leaving a repair on its back', repair && inFootprint(b.hull, repair) && repair.y > b.hull.y + HU);
  put(g, { s: A.cs + 120, x: A.cx + 180, y: A.floorY + 60 });
  watch(g, 15);
  ok('the cars drop back out of the drum, and there is no cover left', g.arenaObstacles.length === 0 && b.shed > A.radius);
  ok('...but the repair is still there on its back', g.pickups.includes(repair) && Math.abs(repair.y - (b.hull.y + HU + 2)) < 0.05);
  g = bout(); b = bare(g); b.phase = 2; put(g, { s: A.cs + 180, x: A.cx + 60, y: A.floorY + 50 });
  const times = [];
  watch(g, 5, NONE, (q) => { for (const e of q.events) if (e.type === 'gunfire') times.push(q.t); });
  ok('...the gun fires two lines a turn, the second a little behind the first', times.length >= 2 && Math.abs(times[1] - times[0] - CFG.LOCO_TWICE) < 2 * DT, times.map((t) => t.toFixed(2)).join());

  // --- The end: the wreck stops, the mech flies off by itself, and only then is the stage clear
  g = bout(); b = bare(g); p = g.player; put(g, { s: A.cs + 180, x: A.cx + 60, y: A.floorY + 50 });
  b.gun.hp = 1; watch(g, 0.1); g.boss.gun.hp = 0;
  let clearAt = null, stopped = null, flew = false, last = 0;
  all = watch(g, 40, NONE, (q) => {
    for (const e of q.events) { if (e.type === 'flyoff') stopped = q.t; if (e.type === 'clear') clearAt = { t: q.t, y: q.player.y }; }
    if (q.leaving && q.leaving.away && q.player.y > last) flew = true;
    last = q.player.y;
  });
  ok('with its gun gone the engine goes, and is a wreck', of(all, 'bossdown').length === 1 && of(all, 'enginegoes').length === 1 && g.leaving === b);
  ok('the sand under it comes to a stop', b.sand === 0 && stopped !== null);
  ok('then the mech flies off by itself, up out of the storm', flew && clearAt && clearAt.y > A.topY + CFG.LOCO_AWAY - 1);
  ok('...and the stage is not clear until it has gone', clearAt && clearAt.t > stopped + 0.5 && g.state === 'clear');

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => { const h = createSim(yard, { startArena: true, ...opts }); for (let i = 0; i < Math.round(240 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the engine down, with the rifle alone', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), again = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && one.state === 'clear');
  console.log(`the engine against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}
