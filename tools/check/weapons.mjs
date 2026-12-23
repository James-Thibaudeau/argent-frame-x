// weapons.mjs — the check's rules for the mech's weapons (levels and pickups,
// the trigger, the homing lasers, the blade), and for the mines and gunships
// they are used on.

import { CFG } from '../../src/config.js';
import { createSim, step, dropPickup } from '../../src/sim.js';
import { clearLine, locksOn } from '../../src/lasers.js';
import { inReach, wouldCut, bladePose } from '../../src/blade.js';
import { pilot } from '../../src/pilot.js';
import { controlText } from '../../src/controls.js';
import { baseParts, topMark, loadout } from '../../src/parts.js';
import { ok, run, clamp, DT, NONE, stage } from './kit.mjs';

// --- Weapon levels and pickups ----------------------------------------------
{
  const open = (weapon) => createSim(stage, { startS: 200, noEnemies: true, weapon });
  const pull = (sim, secs) => {
    const shots = [];
    for (let i = 0; i < Math.round(secs / DT); i++) {
      const before = new Set(sim.pShots);
      step(sim, { ...NONE, auto: true }, DT);
      for (const sh of sim.pShots) if (!before.has(sh)) shots.push({ ...sh });
      sim.events.length = 0;
    }
    return shots;
  };
  const dps = (shots, secs) => shots.reduce((n, sh) => n + sh.dmg, 0) / secs;
  const one = pull(open(1), 2), two = pull(open(2), 2), three = pull(open(3), 2);
  ok('the one rifle fires from the right hand, every time', one.length > 10 && one.every((sh) => sh.off === 1 && sh.kind === 'bolt'));
  ok('a rifle in each hand: both fire together', two.length % 2 === 0 && two.every((sh, i) => sh.off === (i % 2 ? 1 : -1)));
  ok('the third level adds a lance between the rifles', three.some((sh) => sh.kind === 'lance' && sh.off === 0 && sh.dmg === CFG.LANCE_DAMAGE));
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

// --- The trigger: a burst on a press, a charged shot on a hold -----------------
{
  const open = (weapon = 1, opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, weapon, ...opts }); sim.player.hull = 1e9; return sim; };
  // Play a list of [seconds, what is held], gathering the shots and events.
  const play = (sim, script) => {
    const shots = [], events = [];
    for (const [secs, input] of script) {
      for (let i = 0; i < Math.round(secs / DT); i++) {
        const before = new Set(sim.pShots);
        step(sim, { ...NONE, ...input }, DT);
        for (const sh of sim.pShots) if (!before.has(sh)) shots.push({ ...sh, t: sim.t });
        events.push(...sim.events);
        sim.events.length = 0;
      }
    }
    return { shots, events, count: (type) => events.filter((e) => e.type === type).length };
  };
  const HOLD = { fire: true }, OFF = {}, AUTO = { auto: true };
  const gap = 1 / CFG.FIRE_RATE[1], burstTime = CFG.BURST * gap;
  const charged = (r) => r.shots.filter((sh) => sh.kind === 'charged');

  let r = play(open(), [[0.05, HOLD], [1, OFF]]);
  ok('a press fires a burst of three, however briefly it is held', CFG.BURST === 3 && r.shots.length === CFG.BURST && r.shots.every((sh) => sh.kind === 'bolt'), `${r.shots.length} shots`);
  ok('...at the rifle\'s own rate', r.shots.every((sh, i) => i === 0 || Math.abs(sh.t - r.shots[i - 1].t - gap) < DT * 1.5));
  r = play(open(1, { startArena: true }), [[0.05, HOLD], [1, OFF]]);
  ok('...and in the arena too', r.shots.length === CFG.BURST);

  const taps = (every, secs) => { const script = []; for (let t = 0; t < secs - 1e-9; t += every) script.push([every / 2, HOLD], [every / 2, OFF]); return script; };
  r = play(open(), taps(burstTime, 3));
  ok('a tap for each burst keeps the rifle firing as fast as holding used to', Math.abs(r.shots.length - 3 * CFG.FIRE_RATE[1]) <= 1, `${r.shots.length} shots in 3 s`);
  ok('...and tapping never charges', r.count('charging') === 0 && charged(r).length === 0);
  r = play(open(), taps(burstTime / 2, 3));
  ok('tapping faster lines up the next burst, and fires no faster', Math.abs(r.shots.length - 3 * CFG.FIRE_RATE[1]) <= CFG.BURST, `${r.shots.length} shots in 3 s`);

  // Holding on: the burst, then quiet while the charge builds.
  let sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME / 2, HOLD]]);
  ok('held past the burst, a charge builds', r.shots.length === CFG.BURST && r.count('charging') === 1 && sim.player.charge > 0.4 && sim.player.charge < 0.6, `charge ${sim.player.charge.toFixed(2)}`);
  r = play(sim, [[CFG.CHARGE_TIME, HOLD]]);
  ok('...the rifle stays quiet, and the charge fills and stops', r.shots.length === 0 && sim.player.charge === 1 && r.count('charged') === 1);
  r = play(sim, [[0.05, OFF]]);
  let big = charged(r)[0];
  ok('letting go fires the charged shot, once', r.shots.length === 1 && !!big && r.count('chargefire') === 1 && sim.player.charge === 0);
  ok('a full charge does its whole damage, is wider than a bolt, and passes through', !!big && big.dmg === CFG.CHARGE_DAMAGE[1] && big.radius === CFG.CHARGE_RADIUS && Array.isArray(big.hit));
  r = play(sim, [[0.5, HOLD]]);
  ok('the rifle takes a moment to fire again after it', r.shots.length > 0 && r.shots[0].t - big.t >= CFG.CHARGE_RECOVER - DT * 1.5, `${(r.shots[0]?.t - big.t).toFixed(3)} s`);

  sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME * 0.7, HOLD], [0.05, OFF]]);
  const part = charged(r)[0];
  ok('let go early, the shot is weaker and stops at what it hits', !!part && part.dmg > 0 && part.dmg < CFG.CHARGE_DAMAGE[1] * 0.8 && part.radius < CFG.CHARGE_RADIUS && !part.hit, part ? `${part.dmg.toFixed(1)}` : 'none');
  sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME * CFG.CHARGE_MIN * 0.5, HOLD], [0.05, OFF]]);
  ok('let go too early, nothing is fired and the charge is gone', charged(r).length === 0 && r.count('chargedrop') === 1 && sim.player.charge === 0);

  // What it is worth, against one target that every shot reaches.
  const worth = [1, 2, 3].map((w) => {
    const pullDmg = play(open(w), [[0.01, HOLD], [0.02, OFF]]).shots.reduce((n, sh) => n + sh.dmg, 0);
    const tap = pullDmg * CFG.FIRE_RATE[w], burst = CFG.BURST / CFG.FIRE_RATE[w];
    const cycle = (k) => (pullDmg * CFG.BURST + CFG.CHARGE_DAMAGE[w] * k) / (burst + CFG.CHARGE_TIME * k + CFG.CHARGE_RECOVER);
    return { tap, full: cycle(1), least: cycle(CFG.CHARGE_MIN) };
  });
  ok('a full charge beats tapping against one target; the least charge does not', worth.every((v) => v.full > v.tap * 1.1 && v.full < v.tap * 1.5 && v.least < v.tap), JSON.stringify(worth));
  ok('the charged shot grows with the weapon level', CFG.CHARGE_DAMAGE[1] < CFG.CHARGE_DAMAGE[2] && CFG.CHARGE_DAMAGE[2] < CFG.CHARGE_DAMAGE[3]);

  // Two targets in a line: a full charge goes through the first to the second.
  const line = (hold) => {
    const sim = open(), p = sim.player;
    const dummy = (id, ds) => ({ id, type: 'turret', hp: 100, radius: CFG.TURRET_RADIUS, s: p.s + ds, x: p.x, y: p.y + 0.2, ps: p.s + ds, px: p.x, py: p.y + 0.2, vs: 0, vx: 0, vy: 0, fireCd: 1e9, flash: 0, pace: 1, salvage: 0 });
    sim.enemies.push(dummy(1, 190), dummy(2, 215));
    const r = play(sim, [[hold, HOLD], [0.6, OFF]]);
    return { near: 100 - sim.enemies[0].hp, far: 100 - sim.enemies[1].hp, heavy: r.events.filter((e) => e.type === 'hit' && e.heavy).length };
  };
  let l = line(burstTime + CFG.CHARGE_TIME + 0.1);
  ok('a full charge passes through one enemy into the next, and harms each once', l.near === CFG.BURST + CFG.CHARGE_DAMAGE[1] && l.far === CFG.CHARGE_DAMAGE[1] && l.heavy === 2, JSON.stringify(l));
  l = line(burstTime + CFG.CHARGE_TIME * 0.7);
  ok('a part charge stops at the first', l.near > CFG.BURST && l.far === 0 && l.heavy === 1, JSON.stringify(l));

  // The mech firing by itself: a touch screen, and the autopilot.
  r = play(open(), [[2, AUTO]]);
  ok('firing by itself is steady, at the rifle\'s rate, and never charges', Math.abs(r.shots.length - 2 * CFG.FIRE_RATE[1]) <= 1 && r.count('charging') === 0, `${r.shots.length} shots in 2 s`);
  sim = open();
  play(sim, [[0.5, AUTO]]);
  r = play(sim, [[gap + CFG.CHARGE_TIME + 0.05, { auto: true, fire: true }]]);
  ok('...and a hold then goes straight to charging, with no burst first', r.shots.length <= 1 && sim.player.charge === 1, `${r.shots.length} shots, charge ${sim.player.charge.toFixed(2)}`);
  r = play(sim, [[1, AUTO]]);
  ok('...and the rifle carries on by itself after the charged shot', charged(r).length === 1 && r.shots.length > 1 + 0.5 * CFG.FIRE_RATE[1]);
  const flown = createSim(stage), fought = createSim(stage, { startArena: true });
  run(fought, 3, NONE);
  ok('the autopilot leaves the rifle firing by itself, and never holds the trigger', [pilot(flown), pilot(fought)].every((i) => i.auto === true && i.fire === false));
  ok('every device is told how to charge a shot', [{ kind: 'keyboard' }, { kind: 'gamepad', pad: 'xbox' }, { kind: 'touch' }].every((d) => controlText(d).rows.some((row) => /charge/i.test(row.text))));
}

// --- The homing lasers: locks gather under the reticle, a press launches them ---
{
  const open = (opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, ...opts }); sim.player.hull = 1e9; return sim; };
  const racks = loadout({ ...baseParts(), shoulders: topMark('shoulders') });
  // A target that hangs in front of the mech, as a flyer does, and does nothing.
  const put = (sim, ahead, x, y, hp = CFG.FLYER_HP, type = 'flyer') => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type, hp, radius: 2, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1,
      rel: ahead, hold: ahead, t: 0, life: 1e9, bx: x, by: y, ax: 0, ay: 0, wx: 0, wy: 0, ph: 0 };
    sim.enemies.push(e);
    return e;
  };
  const play = (sim, secs, input = NONE) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT); i++) { step(sim, typeof input === 'function' ? input(sim) : input, DT); events.push(...sim.events); sim.events.length = 0; }
    return events;
  };
  const count = (events, type) => events.filter((e) => e.type === type).length;
  const GO = { ...NONE, lasers: true };

  // Gathering.
  let sim = open(), p = sim.player;
  ok('with nothing in sight there is nothing to lock', count(play(sim, 1), 'lock') === 0 && p.locks.length === 0);
  ok('...and a press launches nothing, and says so', count(play(sim, DT, GO), 'nolock') === 1 && sim.pShots.length === 0);
  for (const x of [-3, 0, 3]) put(sim, 70, x, 0);
  const wide = put(sim, 70, 14, 0);
  let ev = play(sim, 4 * CFG.LOCK_TIME + 0.02);
  ok('each target under the reticle is locked, once', count(ev, 'lock') === 3 && new Set(p.locks).size === 3, `${count(ev, 'lock')}`);
  ev = play(sim, 2);
  ok('a target takes no more locks than it needs, and one off to the side none', p.locks.length === 3 && locksOn(p, wide) === 0);
  play(sim, 1, (s) => ({ ...NONE, x: clamp((14 - s.player.x) / 2, -1, 1) }));
  ok('...until the reticle is swept over it, and the others keep theirs', locksOn(p, wide) === 1 && p.locks.length === 4);
  put(sim, 70, 14, 3);
  play(sim, 1);
  ok('there are only so many locks', p.laserMax === CFG.LASER_LOCKS[1] && p.locks.length === p.laserMax);
  const fallen = p.locks[0];
  fallen.hp = 0;
  play(sim, 2 * DT);
  ok('a lock goes with its target', !p.locks.includes(fallen));

  // Launching.
  sim = open(); p = sim.player;
  const flock = [-5, -2, 2, 5].map((x) => put(sim, 70, x, 0));
  play(sim, 1);
  ev = play(sim, DT, GO);
  const away = sim.pShots.filter((sh) => sh.kind === 'laser');
  ok('a press launches one laser for each lock, to both sides', count(ev, 'lasers') === 1 && away.length === 4 && p.locks.length === 0 && new Set(away.map((sh) => sh.home)).size === 4 && away.some((sh) => sh.vx > 10) && away.some((sh) => sh.vx < -10));
  ev = play(sim, 1.2, GO);
  ok('every laser finds its target', count(ev, 'kill') === 4 && flock.every((e) => e.hp <= 0) && sim.pShots.length === 0, `${count(ev, 'kill')} down`);
  ok('holding the button launches once', count(ev, 'lasers') === 0 && count(ev, 'nolock') === 0);

  sim = open(); p = sim.player;
  put(sim, 70, 0, 0, 1e6);
  play(sim, 0.5); play(sim, DT, GO);
  ev = play(sim, CFG.LASER_RECOVER - 0.05);
  ok('after a launch the locks take a while to start again', count(ev, 'lock') === 0);
  ev = play(sim, 0.3);
  ok('...and then they do', count(ev, 'lock') === 1);
  ev = play(sim, CFG.LOCK_AGAIN * 3.2);
  ok('one big target takes them one after another, slowly', count(ev, 'lock') === 3 && locksOn(p, sim.enemies[0]) === 4, `${count(ev, 'lock')}`);

  // Whatever the target is doing, it is hit: weaving, and at any throttle.
  let met = true;
  for (const mult of [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX]) for (const far of [25, 80, 200]) {
    const s = open({ loadout: racks });
    s.player.throttle = s.player.mult = mult;
    const e = put(s, far, 0, 0, 1e6);
    Object.assign(e, { ax: 6, ay: 4, wx: 1.6, wy: 2 });
    play(s, CFG.LOCK_TIME + 3 * CFG.LOCK_AGAIN + 0.6, (q) => ({ ...NONE, x: clamp(e.x - q.player.x, -1, 1), y: clamp(e.y - q.player.y, -1, 1) }));
    const n = s.player.locks.length, hp = e.hp;
    play(s, DT, GO); play(s, 2);
    if (!n || hp - e.hp !== n * CFG.LASER_DAMAGE) { met = false; console.log(`  missed: throttle ${mult}, range ${far}: ${n} locks, ${hp - e.hp} damage`); }
  }
  ok('a laser meets its target however it weaves, at any range and speed', met);

  // A target that falls first: its laser flies on and fades, and does not hang about.
  sim = open(); p = sim.player;
  const gone = put(sim, 70, 0, 0);
  play(sim, 0.3); play(sim, 0.1, GO);
  gone.hp = 0;
  play(sim, CFG.LASER_COAST + 0.05);
  ok('a laser whose target has gone fades', sim.pShots.length === 0);

  // In a tube the fan stays inside it.
  sim = createSim(stage, { startS: 4200, noEnemies: true, loadout: racks }); p = sim.player; p.hull = 1e9;
  for (const x of [-2, 0, 2]) put(sim, 60, x, 0, 12);
  sim.obstacles.length = 0;
  play(sim, 5);
  const sent = p.locks.length;
  let inside = true;
  play(sim, DT, GO);
  play(sim, 1, (s) => { for (const sh of s.pShots) if (Math.abs(sh.x) > stage.tubeHW(sh.ps) + 0.3 || Math.abs(sh.y) > stage.tubeHH(sh.ps) + 0.3) inside = false; return NONE; });
  ok('the fan does not leave through the walls', sent === 8 && inside, `${sent} sent`);

  // Walls: no lock without a clear line.
  const from = { s: 0, x: 0, y: 0 }, to = { s: 100, x: 10, y: 0 }, gap = (o) => o.gw;
  const box = { kind: 'box', s0: 48, s1: 52, x0: 3, x1: 8, y0: -5, y1: 5 }, gate = { kind: 'gate', s0: 48, s1: 52, gx: 5, gy: 0, gw: 3, gh: 2 };
  ok('a box on the line is in the way, and one beside it or beyond is not', !clearLine([box], from, to, gap) && clearLine([{ ...box, x0: 8, x1: 12 }], from, to, gap) && clearLine([{ ...box, s0: 120, s1: 125 }], from, to, gap));
  ok('a gate is clear through its gap and not through its wall', clearLine([gate], from, to, gap) && !clearLine([{ ...gate, gx: -5 }], from, to, gap) && !clearLine([{ ...gate, gy: 6 }], from, to, gap));
  const door = stage.obstacles.find((o) => o.kind === 'box');
  sim = createSim(stage, { startS: door.s0 - 40, noEnemies: true });
  sim.player.x = sim.player.px = (door.x0 + door.x1) / 2;
  const behind = put(sim, 80, sim.player.x, 0);
  play(sim, 0.4);
  ok('nothing is locked through a pillar', sim.player.locks.length === 0 && sim.enemies.includes(behind));

  // In the arena: the boss, one lock at a time, and a steady gain, not a better rifle.
  const fight = (parts, secs) => {
    const s = createSim(stage, { startArena: true, loadout: loadout({ ...baseParts(), shoulders: parts }) });
    s.player.hull = 1e9; s.boss.hp = s.boss.maxHp = 1e6; s.arenaObstacles = [];
    run(s, 3, NONE);
    const hp = s.boss.hp;
    run(s, secs, (q) => ({ ...NONE, lasers: q.player.locks.length === q.player.laserMax }));
    return (hp - s.boss.hp) / secs;
  };
  const four = fight(1, 60), eight = fight(2, 60), rifle = CFG.FIRE_RATE[1];
  ok('in the arena the lasers lock the boss and hit it', four > 1, `${four.toFixed(2)} a second`);
  ok('...which adds to the rifle and does not replace it', four < rifle * 0.4 && eight < rifle * 0.45, `${four.toFixed(1)} and ${eight.toFixed(1)} a second against ${rifle}`);
  ok('a better set of racks holds more locks', createSim(stage, { loadout: racks }).player.laserMax > createSim(stage).player.laserMax);

  // The stage, flown by a pilot that uses them as they fill.
  const swarmer = (s) => ({ ...pilot(s), lasers: s.player.locks.length >= 3 && !s.player.laserHeld });
  const fly = (with_) => {
    const s = createSim(stage);
    let sent = 0;
    for (let i = 0; i < 400 / DT && s.state === 'play'; i++) { step(s, with_ ? swarmer(s) : pilot(s), DT); for (const e of s.events) if (e.type === 'lasers') sent += e.n; s.events.length = 0; }
    return { s, sent };
  };
  const w = fly(true), w2 = fly(true), wo = fly(false);
  ok('a pilot using the lasers clears the stage, with no fewer shot down', w.s.state === 'clear' && w.s.kills >= wo.s.kills && w.sent > 20, `${w.s.state}, ${w.s.kills} against ${wo.s.kills}`);
  ok('...and it is the same every time', w.s.score === w2.s.score && w.s.t === w2.s.t);
  console.log(`lasers: pilot sent ${w.sent}, ${w.s.kills} kills against ${wo.s.kills} without, ${w.s.t.toFixed(1)}s against ${wo.s.t.toFixed(1)}s, score ${Math.round(w.s.score)} against ${Math.round(wo.s.score)};  boss ${four.toFixed(1)} and ${eight.toFixed(1)} damage a second`);
}

// --- The blade: a tap swings it, and it cuts what is in reach -------------------
{
  const open = (opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, ...opts }); sim.player.hull = 1e9; return sim; };
  const edge = (mark) => loadout({ ...baseParts(), blade: mark });
  // A target that keeps its place by the mech, as a flyer does, and does nothing.
  const put = (sim, ahead, x, y, hp = 1e6) => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type: 'flyer', hp, radius: 2, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1,
      rel: ahead, hold: ahead, t: 0, life: 1e9, bx: x, by: y, ax: 0, ay: 0, wx: 0, wy: 0, ph: 0 };
    sim.enemies.push(e);
    return e;
  };
  // Something bolted to the world, which the mech flies past.
  const bolt = (sim, ahead, x, y, hp = CFG.TURRET_HP) => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type: 'turret', where: 'floor', hp, radius: CFG.TURRET_RADIUS, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1 };
    sim.enemies.push(e);
    return e;
  };
  const play = (sim, secs, input = NONE) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT); i++) { step(sim, typeof input === 'function' ? input(sim, i) : input, DT); events.push(...sim.events); sim.events.length = 0; }
    return events;
  };
  const count = (events, type) => events.filter((e) => e.type === type).length;
  const TAP = { ...NONE, blade: true };
  const reach = CFG.BLADE_REACH[1], cut = CFG.BLADE_DAMAGE[1], R = 2;

  ok('the swing has time to cut, and then to fold away', CFG.BLADE_WINDUP > 0 && CFG.BLADE_CUT > 0 && CFG.BLADE_WINDUP + CFG.BLADE_CUT < CFG.BLADE_TIME);

  // A swing.
  let sim = open(), p = sim.player;
  ok('the blade starts folded away', p.bladeT === 0 && bladePose(p).out === 0 && bladePose(p).lit === 0);
  let ev = play(sim, DT, TAP);
  ok('a tap swings it, whatever is or is not there', count(ev, 'swing') === 1 && p.bladeT > 0);
  play(sim, CFG.BLADE_WINDUP + CFG.BLADE_CUT / 2, TAP);
  ok('...it is out and lit while it cuts', bladePose(p).out === 1 && bladePose(p).lit === 1 && Math.abs(bladePose(p).sweep) < 0.2);
  ev = play(sim, CFG.BLADE_TIME * 3, TAP);
  ok('holding the button swings once', count(ev, 'swing') === 0);
  ok('...and it folds away again', p.bladeT === 0 && bladePose(p).out === 0);
  play(sim, DT); play(sim, DT, TAP);
  ok('one swing goes one way and the next comes back', p.bladeN === 2 && bladePose(p).side === -1 && bladePose({ ...p, bladeN: 1 }).side === 1);

  // What it cuts.
  sim = open(); p = sim.player;
  const front = put(sim, reach + R - 0.5, 0, 0), beyond = put(sim, reach + R + 1, 0, 0), behind = put(sim, -(CFG.BLADE_BACK + 1), 0, 0);
  const beside = put(sim, 1, reach + R - 0.5, 0), above = put(sim, 1, 0, reach + R - 0.5), wide = put(sim, 1, -(reach + R + 1), 0);
  ok('what is in reach is known before the swing', [front, beside, above].every((e) => inReach(sim, e)) && [beyond, behind, wide].every((e) => !inReach(sim, e)));
  const when = [];
  play(sim, DT, TAP);
  for (let i = 1; i < Math.round(CFG.BLADE_TIME / DT) + 4; i++) { step(sim, NONE, DT); for (const e of sim.events) if (e.type === 'hit' && e.blade) when.push(i * DT); sim.events.length = 0; }
  ok('a swing cuts what is in front, beside and above, each once', [front, beside, above].every((e) => 1e6 - e.hp === cut) && when.length === 3, `${when.length} cuts, ${1e6 - front.hp}`);
  ok('...and not what is beyond its reach, or behind the mech', [beyond, behind, wide].every((e) => e.hp === 1e6));
  ok('it cuts only while it passes: not as it unfolds, nor as it folds away', when.every((at) => at >= CFG.BLADE_WINDUP - DT && at <= CFG.BLADE_WINDUP + CFG.BLADE_CUT + DT), when.map((v) => v.toFixed(3)).join(' '));

  // A press during a swing lines up the next.
  sim = open(); p = sim.player;
  let dummy = put(sim, reach, 0, 0);
  play(sim, DT, TAP); play(sim, 0.1); play(sim, DT, TAP);
  ev = play(sim, CFG.BLADE_TIME * 3);
  ok('a press during a swing lines up one more, and only one', count(ev, 'swing') === 1 && 1e6 - dummy.hp === 2 * cut, `${count(ev, 'swing')} more, ${1e6 - dummy.hp}`);
  const hp = dummy.hp;
  play(sim, 4.2, (s, i) => ({ ...NONE, blade: i % 12 < 6 }));
  const swings = (hp - dummy.hp) / cut;
  ok('tapping in time swings as fast as the blade can, and no faster', Math.abs(swings - 4.2 / CFG.BLADE_TIME) <= 1, `${swings} swings in 4.2 s`);

  // What it brings down scores more than a shot would.
  const felled = (byBlade) => {
    const s = open(), e = put(s, reach, 0, 0, CFG.FLYER_HP);
    if (!byBlade) e.hp = 0;
    return { events: [...play(s, DT, byBlade ? TAP : NONE), ...play(s, 1)], s };
  };
  const a = felled(true), b = felled(false);
  ok('the blade brings down a drone in one swing', a.s.kills === 1 && a.events.some((e) => e.type === 'kill' && e.blade) && b.events.some((e) => e.type === 'kill' && !e.blade));
  ok('...and that scores more than shooting it down', Math.round(a.s.score - b.s.score) === Math.round(CFG.KILL_SCORE * (CFG.BLADE_SCORE - 1)) && CFG.BLADE_SCORE > 1, `${(a.s.score - b.s.score).toFixed(1)}`);

  // A better blade.
  for (let mark = 2; mark <= topMark('blade'); mark++) {
    ok(`blade mark ${mark} reaches further and cuts deeper than the one before`, CFG.BLADE_REACH[mark] > CFG.BLADE_REACH[mark - 1] && CFG.BLADE_DAMAGE[mark] > CFG.BLADE_DAMAGE[mark - 1]
      && createSim(stage, { loadout: edge(mark) }).player.bladeReach === CFG.BLADE_REACH[mark] && createSim(stage, { loadout: edge(mark) }).player.bladeDamage === CFG.BLADE_DAMAGE[mark]);
  }
  const long = open({ loadout: edge(topMark('blade')) }), short = open();
  const farL = put(long, CFG.BLADE_REACH[topMark('blade')] + R - 0.5, 0, 0), farS = put(short, CFG.BLADE_REACH[topMark('blade')] + R - 0.5, 0, 0);
  for (const s of [long, short]) { play(s, DT, TAP); play(s, CFG.BLADE_TIME); }
  ok('the best blade cuts what the first cannot reach', 1e6 - farL.hp === CFG.BLADE_DAMAGE[topMark('blade')] && farS.hp === 1e6);

  // Swinging by itself (a touch screen): only when it would cut something.
  sim = open(); p = sim.player;
  const SELF = { ...NONE, autoBlade: true };
  ok('left to itself, the blade stays folded with nothing in reach', count(play(sim, 2, SELF), 'swing') === 0);
  put(sim, 60, 0, 0);
  ok('...and with something out ahead of it', count(play(sim, 2, SELF), 'swing') === 0);
  dummy = put(sim, reach, 0, 0);
  ev = play(sim, 2, SELF);
  ok('...and swings, again and again, at what is in reach', count(ev, 'swing') >= 4 && 1e6 - dummy.hp === count(ev, 'swing') * cut, `${count(ev, 'swing')} swings`);
  ok('...but not when it is told to hold', count(play(sim, 2, NONE), 'swing') <= 1);

  // On the path the level brings things to the blade. A swing begun when the
  // mark shows (wouldCut) cuts a turret flown past, at any speed.
  let pathOk = true, selfOk = true;
  for (const [mult, boost] of [[CFG.THROTTLE_MIN, false], [1, false], [CFG.THROTTLE_MAX, false], [CFG.THROTTLE_MAX, true]]) for (const self of [false, true]) {
    const s = open();
    s.player.throttle = s.player.mult = mult;
    const e = bolt(s, 160, s.player.x + 5, s.player.y - 3);
    play(s, 4.6, (q) => ({ ...NONE, dash: boost, autoBlade: self, blade: !self && q.enemies.some((k) => wouldCut(q, k)) }));
    if (s.kills !== 1 || e.hp > 0) { if (self) selfOk = false; else pathOk = false; console.log(`  missed: throttle ${mult}${boost ? ' boosting' : ''}${self ? ', by itself' : ''}: turret at ${e.hp}`); }
  }
  ok('a turret flown past is cut down by a swing begun when the mark shows, at any speed', pathOk);
  ok('...and by the blade swinging by itself', selfOk);
  sim = open(); p = sim.player;
  const passed = bolt(sim, 160, p.x + reach + CFG.TURRET_RADIUS + 2, p.y);
  play(sim, 4.6, SELF);
  ok('one that passes out of reach is left alone', passed.hp === CFG.TURRET_HP && p.bladeN === 0);

  // In the arena the mech can close with the boss, and there the blade is
  // worth more than the rifle: that is the reason to go in.
  const fight = (mark, how, secs = 20) => {
    const s = createSim(stage, { startArena: true, loadout: edge(mark) });
    s.player.hull = 1e9; s.boss.hp = s.boss.maxHp = 1e6; s.arenaObstacles = [];
    const close = (q) => ({ ...NONE, throttle: 1, y: clamp((q.boss.y - q.player.y) / 3, -1, 1) });
    run(s, 6, how === 'far' ? NONE : close);
    const before = s.boss.hp;
    run(s, secs, (q, i) => (how === 'far' ? { ...NONE, blade: i % 12 < 6 } : { ...close(q), blade: how !== 'rifle' && i % 12 < 6, auto: how === 'rifle' }));
    return { rate: (before - s.boss.hp) / secs, s };
  };
  const b1 = fight(1, 'blade'), b3 = fight(topMark('blade'), 'blade'), rifle = fight(1, 'rifle'), far = fight(1, 'far');
  ok('in the arena the blade cuts the boss, swing after swing, once the mech has closed with it', b1.rate > 0.9 * cut / CFG.BLADE_TIME, `${b1.rate.toFixed(1)} a second`);
  ok('...and does nothing from where the fight begins', far.rate === 0 && far.s.player.bladeN > 10);
  ok('up close it is worth more than the rifle, though not several times as much', b1.rate > rifle.rate * 1.2 && b1.rate < rifle.rate * 2, `${b1.rate.toFixed(1)} against ${rifle.rate.toFixed(1)} a second`);
  ok('a better blade does more', b3.rate > b1.rate * 1.5);
  const again = fight(1, 'blade');
  ok('a fight with the blade is the same every time', again.s.boss.hp === b1.s.boss.hp && again.s.player.s === b1.s.player.s);
  console.log(`blade: at the boss ${b1.rate.toFixed(1)} damage a second, ${b3.rate.toFixed(1)} with the best, against the rifle's ${rifle.rate.toFixed(1)}`);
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
      step(sim, { ...NONE, x: fire ? clamp((6 - sim.player.x) / 2, -1, 1) : 0, auto: fire }, DT);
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
