// power.mjs — the check's rules for the mech's power going out and coming
// back (src/power.js).

import { CFG } from '../../src/config.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { cutPower, restorePower } from '../../src/power.js';
import { SLOTS, topMark, loadout } from '../../src/parts.js';
import { ok, run, DT, NONE, stage } from './kit.mjs';

// --- The mech's power, out (src/power.js) ---------------------------------------
// Tried on the deck, whose boss is put to sleep, and on the path.
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena, STAND = CFG.ARENA_STAND;
  const full = loadout(Object.fromEntries(SLOTS.map((q) => [q.id, topMark(q.id)])));
  // Asleep: it neither moves nor attacks, and is out of the way.
  const at = (y, opts = {}) => {
    const g = createSim(yard, { startArena: true, loadout: full, ...opts });
    g.boss.ai = 'intro'; g.boss.aiT = 1e9;
    Object.assign(g.player, { s: D.cs - 30, x: 0, y: D.floorY + y, vs: 0, vx: 0, vy: 0, hull: 9 });
    return g;
  };
  // Every event of so many seconds.
  const watch = (g, seconds, input) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); g.events.length = 0; }
    return all;
  };
  const count = (all, type) => all.filter((e) => e.type === type).length;

  let g = at(40), p = g.player;
  ok('the mech starts with its power on', p.power === true && createSim(stage).player.power === true);
  watch(g, 0.5, NONE);
  ok('with it on, it hovers', !p.grounded && Math.abs(p.y - (D.floorY + 40)) < 1);
  g.events.length = 0;
  cutPower(g, 5); cutPower(g, 2);
  ok('the power goes out once, and cut again for less it stays out as long', !p.power && p.powerT === 5 && count(g.events, 'powerout') === 1);
  cutPower(g, 6);
  ok('...and for longer, it stays out longer', p.powerT === 6); p.powerT = 5;
  g.events.length = 0;
  let all = watch(g, 1.6, { ...NONE, y: 1 });
  ok('the mech drops and lands, whatever is held, and the fall does no harm', p.grounded && Math.abs(p.y - (D.floorY + STAND)) < 1e-6 && p.hull === 9 && count(all, 'land') === 1 && count(all, 'takeoff') === 0, `${(p.y - D.floorY).toFixed(1)} up`);
  watch(g, 3.3, { ...NONE, x: 1 });
  ok('...and it is still out just before its time', !p.power);
  all = watch(g, 0.2, NONE);
  ok('...and back on just after', p.power && count(all, 'powerback') === 1);
  watch(g, 0.6, { ...NONE, y: 1 });
  ok('...and then it flies again', !p.grounded && p.y > D.floorY + STAND + 10);

  g = at(STAND); p = g.player;
  watch(g, 0.1, NONE);
  cutPower(g);
  watch(g, 60, NONE);
  ok('cut with no time given, it stays out until something restores it', !p.power);
  restorePower(g);
  ok('...and then it is back', p.power && p.powerT === 0);

  // Nothing fires. A press clicks, once.
  g = at(STAND); p = g.player;
  watch(g, 1.5, { ...NONE, fire: true });
  ok('(a charge, and locks, are there to be lost)', p.charge > 0 && p.locks.length > 0, `${p.charge} ${p.locks.length}`);
  cutPower(g);
  ok('the charge, the burst and the locks go with the power', p.charge === 0 && p.burst === 0 && p.locks.length === 0 && count(g.events, 'chargedrop') === 1);
  watch(g, 0.1, NONE); g.pShots.length = 0;
  all = watch(g, 3, (q, i) => ({ ...NONE, fire: i % 60 < 30, lasers: i % 120 > 100, auto: false }));
  ok('with it out nothing leaves the rifle or the pods, and no lock gathers', g.pShots.length === 0 && p.locks.length === 0 && ['fire', 'chargefire', 'charging', 'lasers', 'lock'].every((k) => count(all, k) === 0));
  ok('...each press is one dry click', count(all, 'dry') === 6 + 3, `${count(all, 'dry')}`);
  all = watch(g, 2, { ...NONE, auto: true });
  ok('...and the mech firing by itself does not click', count(all, 'dry') === 0 && g.pShots.length === 0);
  watch(g, 1, { ...NONE, fire: true }); restorePower(g); g.events.length = 0;
  all = watch(g, 1.5, (q, i) => ({ ...NONE, fire: i > 12 && i < 24 }));
  ok('with it back the rifle fires', count(all, 'fire') === CFG.BURST);

  // On its legs: slower, no boost, no climb, and the dash a sidestep.
  const far = (power, input, secs) => {
    const h = at(STAND); watch(h, 0.2, NONE); if (!power) cutPower(h);
    const a0 = { s: h.player.s, x: h.player.x }; const ev = watch(h, secs, input);
    return { d: Math.hypot(h.player.s - a0.s, h.player.x - a0.x), ev, h };
  };
  const fly = far(true, { ...NONE, throttle: -1 }, 0.8), jog = far(false, { ...NONE, throttle: -1 }, 0.8);
  ok('with it out the mech runs, at a run\'s pace', jog.h.player.grounded && jog.h.player.stride > 10 && count(jog.ev, 'step') > 2 && Math.abs(jog.d / fly.d - CFG.POWER_RUN) < 0.08, `${jog.d.toFixed(1)} against ${fly.d.toFixed(1)}`);
  const d1 = far(true, { ...NONE, x: 1, dash: true }, 0.1), d0 = far(false, { ...NONE, x: 1, dash: true }, 0.1);
  ok('a dash is a sidestep: shorter, flat, and as safe', count(d0.ev, 'dash') === 1 && d0.d < d1.d * 0.85 && d0.d > 5 && d0.h.player.dashInv > 0 && d0.h.player.grounded, `${d0.d.toFixed(1)} against ${d1.d.toFixed(1)}`);
  g = at(40); p = g.player; cutPower(g); all = watch(g, 0.4, { ...NONE, x: 1, dash: true });
  ok('...and there is none in the air', count(all, 'dash') === 0 && !p.grounded);
  g = at(STAND); p = g.player; watch(g, 0.2, NONE); p.boost = 0.5; cutPower(g); all = watch(g, 1, { ...NONE, dash: true });
  ok('a dash with no direction does nothing: no boost starts, and the gauge stands still', count(all, 'boost') === 0 && !p.boosting && p.boost === 0.5);
  g = at(30); p = g.player; watch(g, 0.4, { ...NONE, dash: true }); ok('(a boost is there to be lost)', p.boosting); cutPower(g); ok('a boost under way stops', !p.boosting);

  // The energy shield: out with the rest, and charged when it comes back.
  const shot = (h) => { const q = h.player; q.inv = 0; h.eShots.push({ s: q.s + 3, x: q.x, y: q.y, ps: 0, px: 0, py: 0, vs: -90, vx: 0, vy: 0, life: 3 }); return watch(h, 0.2, NONE); };
  g = at(STAND); p = g.player; watch(g, 0.2, NONE); cutPower(g);
  all = shot(g);
  ok('with the power out a hit goes to the hull, not the shield', p.hull === 8 && p.shield === p.shieldMax && count(all, 'shield') === 0);
  p.shield = 0; watch(g, CFG.SHIELD_RECHARGE[3] * 2, NONE);
  ok('...and it wins nothing back', p.shield === 0);
  restorePower(g);
  ok('it comes back with the power, charged', p.shield === p.shieldMax && p.shield > 0);

  // The blade does not need it.
  g = at(STAND); p = g.player; cutPower(g);
  Object.assign(p, { s: g.boss.s - 6, x: g.boss.x, y: g.boss.y });
  const hp = g.boss.hp;
  watch(g, 0.4, (q, i) => ({ ...NONE, blade: i === 0 }));
  ok('the blade works with the power out', g.boss.hp === hp - p.bladeDamage, `${hp - g.boss.hp}`);

  // On the path: the same, and the level still never stops.
  g = createSim(stage, { startS: 200, noEnemies: true }); p = g.player;
  run(g, 1, { ...NONE, y: 1 });
  cutPower(g);
  const ev = watch(g, 1.4, { ...NONE, y: 1 }), floor = -(stage.tubeHH(p.s) - CFG.PLAYER_RADIUS);
  ok('on the path too it drops to the floor and runs', p.grounded && Math.abs(p.y - floor) < 0.05 && count(ev, 'land') === 1 && p.hull === CFG.HULL, `${p.y.toFixed(2)} of ${floor.toFixed(2)}`);
  let s0 = p.s; watch(g, 1, NONE);
  ok('...at a run\'s pace', Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN) < 0.02 && p.stride > 0, `${(p.s - s0).toFixed(1)}`);
  watch(g, 1.5, { ...NONE, throttle: -1 }); s0 = p.s; watch(g, 1, NONE);
  ok('...that the throttle still sets, and that never stops', p.throttle === CFG.THROTTLE_MIN && Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN * CFG.THROTTLE_MIN) < 0.02);
  restorePower(g); watch(g, 1.5, { ...NONE, y: 1, throttle: 1 });
  ok('...and when it is back the mech takes off and the level speeds up', !p.grounded && p.y > floor + 5 && p.mult > 1);
}
