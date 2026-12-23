// walker_down.mjs — the check's rules for the walker once two of its legs are
// gone (src/fallen.js), and for staying far off from it (bite() in src/body.js,
// and its missiles).

import { CFG } from '../../src/config.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { cutPower } from '../../src/power.js';
import { bite, hullBetween, inFootprint, nearestOn } from '../../src/body.js';
import { offSweep, warning } from '../../src/walker.js';
import { bears, flailDue, seesMech } from '../../src/fallen.js';
import { baseParts, topMark, loadout } from '../../src/parts.js';
import { ok, DT, NONE, stage } from './kit.mjs';
import { A, R, STAND, EPS, bout, dist, out, watch, of, put, stood, local, fire, deep, held, SW, LK } from './plaza_kit.mjs';

{
  // --- Once it is down (src/fallen.js) ---------------------------------------------------
  // A walker with two legs gone, lying on the paving, and the mech out of its way.
  const fallen = (i, j, opts = {}) => {
    const h = bout(opts), away = () => put(h, -150, 0, 20); h.boss.aiT = 0.01; away(); watch(h, 0.3, NONE, away);
    h.boss.legs[i].hp = 0; watch(h, 0.1, NONE, away); h.boss.legs[j].hp = 0;
    for (let n = 0; n < 600 && h.boss.ai !== 'down'; n++) { away(); watch(h, DT); }
    return held(h);
  };
  const pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], DECK = 2 * CFG.WALKER_HULL[2], onDeck = DECK + STAND, coreAt = CFG.WALKER_CORE[0];
  const legsLeft = (w1) => w1.legs.filter((e) => !e.gone);
  // It does nothing, and lies as it fell, until it is told to do one thing.
  const still = (h) => { h.boss.act = 'rest'; h.boss.actT = 1e9; h.boss.aiT = 1e9; return h; };
  const told1 = (h, attack, arm = null) => { const b = h.boss; b.act = 'rest'; b.actT = 0; b.pulseT = 0; b.turn = Math.max(0, CFG.WALKER_DOWN_ATTACKS.indexOf(attack === 'slam' || attack === 'flail' ? 'arm' : attack)); b.arm = arm && legsLeft(b).find((e) => e !== arm) || null; return h; };
  const times = (h, secs, input, each) => { const ev = []; let t = 0; watch(h, secs, input, (q, i) => { t += DT; for (const e of q.events) ev.push({ ...e, t }); if (each) each(q, t, i); }); ev.at1 = (type) => { const e = ev.find((q) => q.type === type); return e ? e.t : NaN; }; return ev; };
  const run1 = (q, ds, dx) => { const l = Math.hypot(ds, dx) || 1; return { ...NONE, throttle: (ds * q.face.s + dx * q.face.x) / l, x: (dx * q.face.s - ds * q.face.x) / l }; };

  {
    // The core, and what ends the fight.
    const h = still(fallen(0, 3)), b = h.boss, c = b.core;
    watch(h, CFG.WALKER_CORE_OPEN + 0.1, NONE);
    ok('its core stands out of its back, where the armour has split', c.open === 1 && c.hp === CFG.WALKER_CORE_HP && c.y > b.y + CFG.WALKER_HULL[2] && c.y - c.radius < b.y + CFG.WALKER_HULL[2] && Math.abs(deep(b.hull, { ...c, y: b.y })) > 4);
    ok('threat gives it more hit points', fallen(0, 3, { threat: 12 }).boss.core.maxHp > CFG.WALKER_CORE_HP * 1.3);
    for (const e of legsLeft(b)) { e.hp = 0; watch(h, 0.2, NONE); }
    ok('the two legs left can be destroyed too, and that does not end it', h.state === 'play' && h.boss === b && h.kills === 4 && h.enemies.length === 1 && h.target === c && legsLeft(b).length === 0);
    const score0 = h.score, paid = h.salvage;
    c.hp = 0; const ev = watch(h, 0.1);
    const down = of(ev, 'bossdown')[0], kill = of(ev, 'kill')[0];
    ok('with the core gone it is: destroyed, unlike the rival', !!down && down.kind === 'walker' && !down.beaten && kill.enemy === 'core' && !kill.beaten && of(ev, 'relock').length === 0 && h.boss === null && h.target === null && h.enemies.length === 0);
    ok('...and pays for it', h.score === score0 + CFG.WALKER_CORE_SCORE && h.salvage === paid + CFG.SALVAGE.core && paid === 4 * CFG.SALVAGE.leg);
    ok('its wreck lies there, as solid as it was, until the stage is clear', h.leaving === b && h.state === 'play' && (put(h, ...local({ boss: b }, 0, 0, 30)), watch(h, 1.2, { ...NONE, y: -1 }), h.player.riding) && (watch(h, 2, NONE), h.state === 'clear'));
    // With its legs in the air, they come down, whatever they were at.
    for (const what of ['slam', 'flail']) {
      const q = fallen(0, 3), w1 = q.boss; still(q); put(q, ...local(q, ...(what === 'slam' ? [30, 34, STAND] : [-4, 0, onDeck]))); told1(q, what); watch(q, 1.1);
      const was1 = w1.attack; w1.core.hp = 0; watch(q, 2);
      ok(`destroyed in the middle of a ${what}, its leg comes down`, was1 === what && q.boss === null && q.waves.length === 0 && w1.legs.every((e) => e.gone || [A.floorY, A.floorY + DECK].some((y) => Math.abs(e.at.y - y) < 1e-6)));
    }
  }
  {
    // From the paving its own bulk is in the way; from above it is not.
    let seen1 = 0, n = 0, hidden = 0;
    const h = still(fallen(0, 3)), b = h.boss; watch(h, 1);
    for (let k = 0; k < 24; k++) for (const d of [25, 40, 55, 70]) {
      const q = { s: b.s + Math.cos(k / 24 * 2 * Math.PI) * d, x: b.x + Math.sin(k / 24 * 2 * Math.PI) * d };
      n++; if (hullBetween(b.hull, { ...q, y: A.floorY + STAND }, b.core)) hidden++;
      if (!hullBetween(b.hull, { ...q, y: A.floorY + 14 + 0.4 * d }, b.core)) seen1++;
    }
    ok('from the paving round about its hull hides the core, and from higher up it does not', hidden === n && seen1 === n, `${hidden} and ${seen1} of ${n}`);
    h.player.locks = [];
    const low = fire(h, local(h, 60, 0, STAND), 2, { ...NONE, auto: true });
    ok('...so shots from there are turned aside', of(low, 'deflect').length > 15 && b.core.hp === b.core.maxHp && h.player.locks.filter((e) => e === b.core).length === 0);
    const over = fire(h, local(h, 60, 0, 40), 2, { ...NONE, auto: true });
    ok('...and from up there they hit it, and it can be locked', of(over, 'hit').length > 15 && b.core.hp === b.core.maxHp - of(over, 'hit').length && h.player.locks.includes(b.core), `${of(over, 'hit').length} hits`);
    // The blade, on its back with the power out.
    const g1 = still(fallen(0, 3)), q = g1.player; watch(g1, 1); put(g1, ...local(g1, coreAt - 6, 0, 24)); cutPower(g1); watch(g1, 1);
    const hp0 = g1.boss.core.hp; watch(g1, 2, { ...NONE, autoBlade: true });
    ok('the blade reaches it from beside it on the deck, with the power out', q.riding && q.grounded && hp0 - g1.boss.core.hp >= 4 * q.bladeDamage, `${hp0 - g1.boss.core.hp} in 2 s`);
    const rifle = still(fallen(0, 3)), m = rifle.player; watch(rifle, 1); put(rifle, ...local(rifle, coreAt - 6, 0, 24)); watch(rifle, 1, { ...NONE, y: -1 }); const hp1 = rifle.boss.core.hp;
    watch(rifle, 2, { ...NONE, auto: true }); const shot = hp1 - rifle.boss.core.hp; watch(rifle, 2, { ...NONE, auto: true, autoBlade: true });
    ok('...and is the best thing to bring to it', m.riding && hp1 - shot - rifle.boss.core.hp > 1.8 * shot, `${shot} with the rifle, ${hp1 - shot - rifle.boss.core.hp} with the blade as well`);
    // The core is solid: it is stood beside, not in.
    let inside1 = 99; watch(rifle, 1.5, { ...NONE, throttle: 1 }, (z) => { inside1 = Math.min(inside1, Math.hypot(z.player.s - z.boss.core.s, z.player.x - z.boss.core.x)); });
    ok('the core is solid', inside1 > CFG.WALKER_CORE_SIZE + R - 0.7, inside1.toFixed(2));
  }
  // It turns where it lies, by the legs it has left.
  const turns = [];
  for (const [i, j] of pairs) {
    const h = fallen(i, j), b = h.boss; b.actT = 1e9; let moved = 0, bent = 0, low = 99, through = 0, fast = 0, slip = 0; const at0 = { s: b.s, x: b.x }, turned0 = b.turned;
    // Kept behind it all the time, it is dragged right round.
    const last = new Map();
    const ev = times(h, 24, (q) => { b.actT = 1e9; put(q, ...local(q, -70, 10, 30)); return NONE; }, () => {
      moved = Math.max(moved, Math.hypot(b.s - at0.s, b.x - at0.x)); fast = Math.max(fast, Math.abs(b.spin));
      for (const e of legsLeft(b)) {
        bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN), Math.abs(dist(e.ankle, e.foot) - CFG.WALKER_ANKLE)); low = Math.min(low, e.foot.y - A.floorY);
        if (e.mode === 'rest') { if (last.get(e)) slip = Math.max(slip, dist(last.get(e), e.foot)); if (A.cover.some((o) => e.foot.s > o.s0 - 4 && e.foot.s < o.s1 + 4 && e.foot.x > o.x0 - 4 && e.foot.x < o.x1 + 4)) through++; }
        last.set(e, e.mode === 'rest' ? { ...e.foot } : null);
      }
    });
    const went = Math.abs(b.turned - turned0); turns.push(went);
    ok(`without its ${b.legs[i].name.toLowerCase()} and ${b.legs[j].name.toLowerCase()} legs it drags itself round where it lies`, went > 2 * Math.PI && moved < 1e-9 && Math.abs(fast - CFG.WALKER_DRAG[2]) < 1e-6 && of(ev, 'drag').length > 12, `${went.toFixed(1)} radians, ${of(ev, 'drag').length} times put down`);
    ok('...its feet planted between, out of the cover, its legs their own length', slip < 1e-6 && through === 0 && bent < 1e-6 && low > -1e-6, `${slip}, ${through}, ${bent}`);
  }
  {
    const round1 = (gone) => { const h = fallen(0, 3), b = h.boss; for (const e of legsLeft(b).slice(0, gone)) e.hp = 0; watch(h, 0.1); const t0 = b.turned; watch(h, 8, (q) => { b.actT = 1e9; put(q, ...local(q, -70, 10, 30)); return NONE; }); return Math.abs(b.turned - t0); };
    const [two, one1, none] = [0, 1, 2].map(round1);
    ok('...more slowly for each leg it loses', two > one1 * 1.3 && one1 > none * 1.3 && none > 0.2, `${two.toFixed(2)}, ${one1.toFixed(2)}, ${none.toFixed(2)}`);
    // With the mech where its eye and a battery both bear, it lies still.
    const h = fallen(0, 3), b = h.boss; watch(h, 9, (q) => { b.actT = 1e9; put(q, -20, 0, 34); return NONE; }); const t1 = b.turned; let bear = 0;
    watch(h, 2, (q) => { b.actT = 1e9; put(q, -20, 0, 34); return NONE; }, (q) => { if (bears(b, q.player) && seesMech(b, q.player)) bear++; });
    ok('...until its eye and a battery both bear on the mech', Math.abs(b.turned - t1) < 0.01 && bear === Math.round(2 / DT));
    // Ridden, it takes the mech round with it. (It does not turn for one on its back: made to here.)
    const g1 = still(fallen(0, 3)), q = g1.player, w1 = g1.boss; w1.aiT = 0; put(g1, ...local(g1, -8, 4, 24)); watch(g1, 1, { ...NONE, y: -1 });
    const rel1 = () => [(q.s - w1.s) * w1.hull.hs + (q.x - w1.x) * w1.hull.hx, (q.x - w1.x) * w1.hull.hs - (q.s - w1.s) * w1.hull.hx], r0 = rel1(), head = w1.turned; let off1 = 0;
    ok('it does not turn under a mech on its back', q.riding && w1.spin === 0);
    watch(g1, 5, () => { w1.spin = 0.36; return NONE; }, () => { if (!q.grounded) off1++; });
    const r1 = rel1();
    ok('...but if it is turning still, the mech is carried round with it', Math.abs(w1.turned - head) > 1.5 && off1 === 0 && Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) < 1, `${(w1.turned - head).toFixed(2)} round, moved ${Math.hypot(r1[0] - r0[0], r1[1] - r0[1]).toFixed(2)}`);
  }

  // What it does from there: each in its turn, if it can reach, and never without its warning.
  const firsts = { volley: 'efire', sweep: 'beam', pulse: 'pulse', slam: 'slam', flail: 'flail' };
  for (const level of [0, 12]) for (const [where, f, r, y] of [['off its bow', 40, 55, 30], ['behind it', -60, 0, 30], ['on the paving by its flank', 0, 12, STAND], ['on its back', -6, 0, onDeck], ['just over its back', -6, 0, onDeck + 6]]) {
    const h = fallen(0, 3, { threat: level }), b = h.boss; let t = 0; const ev = [];
    watch(h, 50, (q) => { put(q, ...local(q, f, r, y)); return NONE; }, (q) => { t += DT; for (const e of q.events) ev.push({ ...e, t }); });
    const ups = of(ev, 'windup'), kinds1 = [...new Set(ups.map((e) => e.attack))].sort().join(' ');
    const fair = ups.slice(0, -1).every((e, i) => e.time >= (i && ups[i - 1].attack === 'sweep' && e.attack === 'sweep' ? CFG.WALKER_SWEEP_AGAIN : CFG.WALKER_WINDUP[e.attack]) - 1e-9 && (() => { const z = ev.find((q) => q.t > e.t && q.type === firsts[e.attack]), next = ups[i + 1]; return !z || z.t > next.t || z.t - e.t > e.time - 2 * DT; })());
    const expect = { 'off its bow': 'pulse sweep volley', 'behind it': null, 'on the paving by its flank': 'pulse slam', 'on its back': 'flail pulse', 'just over its back': 'pulse volley' }[where];
    ok(`threat ${level}: ${where}, what comes is what can reach there, after its warning`, ups.length > 8 && fair && (expect === null || kinds1 === expect), `${kinds1}: ${ups.length}`);
    const ps = of(ev, 'pulse'); ok('...and a pulse no sooner than it may', ps.length >= 2 && ps.slice(1).every((e, i) => e.t - ps[i].t >= CFG.WALKER_PULSE_EVERY + CFG.WALKER_WINDUP.pulse - 3 * DT), ps.map((e) => e.t.toFixed(0)).join(' '));
  }
  {
    const rate = (h, at1) => { let n = 0; const ev = watch(h, 100, (q) => { put(q, ...(at1 ? local(q, ...at1) : [-150, 0, 10])); return NONE; }); n = of(ev, 'pulse').length; return [n, of(ev, 'windup').length]; };
    const up1 = rate(held(bout())), down1 = rate(fallen(0, 3), [40, 55, 30]);
    ok('everything is quicker down there, and the pulse comes more often', down1[0] > up1[0] && down1[1] > up1[1], `${down1[0]} pulses of ${down1[1]} against ${up1[0]} of ${up1[1]}`);
    const h = still(fallen(0, 3)); put(h, ...local(h, 20, 70, 30)); told1(h, 'volley'); const ev = times(h, 4, (q) => { put(q, ...local(q, 20, 70, 30)); return NONE; }, (q) => { if (q.boss.act === 'rest') q.boss.actT = 1e9; });
    ok('its volley is longer', of(ev, 'efire').length === CFG.WALKER_VOLLEY + CFG.WALKER_DOWN_MORE, `${of(ev, 'efire').length}`);
    const hop1 = still(fallen(0, 3)); put(hop1, ...local(hop1, 0, 0, onDeck + 6)); told1(hop1, 'volley'); const ev1 = times(hop1, 3, (q, i) => { if (i * DT < 0.9) put(q, ...local(q, 0, 0, onDeck + 6)); return { ...NONE, y: -1 }; }, (q) => { if (q.boss.act === 'rest') q.boss.actT = 1e9; });
    ok('...and stops when the mech drops onto its back, out of the way of the guns', hop1.player.riding && of(ev1, 'efire').length >= 1 && of(ev1, 'efire').length < CFG.WALKER_VOLLEY, `${of(ev1, 'efire').length} fired`);
  }

  // The slam: where it is marked, when it stops, and getting off it.
  const slamOn = (pair, at1, { input = NONE, free = 0, dark = false, secs = 2.4, opts, each } = {}) => {
    const h = still(fallen(...pair, opts)); h.player.hull = 6; const spot1 = local(h, ...at1); put(h, ...spot1); if (dark) cutPower(h, 99); told1(h, 'slam');
    let lock = null, t = 0; const ev = times(h, secs, (q) => { t += DT; if (!lock || t < lock.t + free) put(q, ...spot1); return typeof input === 'function' && lock && t >= lock.t + free ? input(q) : NONE; }, (q, t1) => {
      const m = q.boss && q.boss.mark; if (m && m.locked && !lock) lock = { t: t1, s: m.s, x: m.x }; if (q.boss && q.boss.act === 'rest' && t1 > 0.1) q.boss.actT = 1e9; if (each) each(q, t1); });
    return { h, ev, lock, kinds: of(ev, 'hurt').map((e) => e.kind).join() };
  };
  {
    let all1 = 0, hits = 0, off1 = 0, warned = 9, clear1 = 0, ways = 0, ring1 = 0;
    for (const pair of pairs) for (const at1 of [[34, 34, STAND], [-34, 34, STAND], [34, -34, 18], [-34, -34, STAND], [5, 40, STAND], [46, 0, STAND]]) {
      const r = slamOn(pair, at1); if (!of(r.ev, 'slam').length) continue;
      const hit = of(r.ev, 'slam')[0], reached = Math.hypot(r.lock.s - r.h.player.s, r.lock.x - r.h.player.x) < CFG.WALKER_SLAM;
      all1++; if (Math.hypot(hit.s - r.lock.s, hit.x - r.lock.x) > 1e-6 || hit.t - r.lock.t > CFG.WALKER_SLAM_LOCK + CFG.WALKER_SLAM_TIME + 3 * DT) off1++; warned = Math.min(warned, hit.t - r.lock.t);
      if (!reached) continue;
      if (r.kinds.startsWith('slam') && r.h.player.hull <= 6 - CFG.WALKER_SLAM_DAMAGE) hits++; else off1++;
      if (at1[2] !== STAND) continue;
      // On foot, a quarter of a second after it has stopped: straight away from its middle, or any way if it is there.
      for (const way of [0, 1, 2, 3]) { ways++; const a = way * Math.PI / 2, z = slamOn(pair, at1, { dark: true, free: 0.25, input: (q) => run1(q.player, Math.cos(a), Math.sin(a)) }); if (!z.kinds.includes('slam')) clear1++; else if (inFootprint(z.h.boss.hull, z.h.player, 3)) ways--; }
      if (of(r.ev, 'slam').length) ring1++;
    }
    ok('a leg comes down on the circle it marked, where that stopped, and crushes what is there', all1 >= 16 && hits >= 14 && off1 === 0 && warned > 0.7, `${hits} of ${all1}, ${off1} off, ${warned.toFixed(2)} s`);
    ok('...and on foot there is time to run off it', ways > 30 && clear1 === ways, `${clear1} of ${ways}`);
    const high = slamOn([0, 3], [34, 34, 20]), over = slamOn([0, 3], [34, 34, 28], { free: 0, input: () => ({ ...NONE, y: 1 }) });
    ok('...in the air under it too, but not over it', high.kinds === 'slam' && over.kinds === '', `${high.kinds}, ${over.kinds}`);
    const by = slamOn([0, 3], [34, 34, STAND], { input: (q) => run1(q.player, q.player.s - q.boss.mark?.s || 1, 0.3), free: 0 });
    ok('...and a ring runs out from it, as from any footfall', by.h.waves.length + of(by.ev, 'hurt').filter((e) => e.kind === 'ring').length > 0);
    // It follows no faster than it may, and never into the hull or the cover.
    let fast = 0, bad = 0, n = 0;
    for (const pair of pairs) for (let k = 0; k < 6; k++) { let was1 = null; const a = k * Math.PI / 3; const h = still(fallen(...pair)); put(h, ...local(h, 34 * Math.cos(a), 34 * Math.sin(a), 12)); told1(h, 'slam'); let t = 0;
      watch(h, 2, (q) => { t += DT; put(q, ...local(q, 34 * Math.cos(a + 2 * t), 40 * Math.sin(a + 2 * t), 12)); return NONE; }, (q) => { const m = q.boss.mark; if (q.boss.act === 'rest') q.boss.actT = 1e9; if (m && m.kind === 'slam') { n++; if (was1) fast = Math.max(fast, Math.hypot(m.s - was1.s, m.x - was1.x) / DT); was1 = { s: m.s, x: m.x }; if (A.cover.some((o) => m.s > o.s0 - 2 && m.s < o.s1 + 2 && m.x > o.x0 - 2 && m.x < o.x1 + 2) || (m.locked && inFootprint(q.boss.hull, m, 2))) bad++; } }); }
    ok('...and its mark keeps out of the cover and the hull, and is no quicker than it may be', n > 1000 && bad === 0 && fast <= CFG.WALKER_SLAM_FOLLOW + 1e-6, `${n}, ${bad} bad, ${fast.toFixed(0)} units/s`);
  }

  // The flail: all over the deck, and over it.
  const flailAt = (pair, at1, { jumpAt = null, arm = 0, dark = true, y = onDeck, power = null, secs = 3.2, each } = {}) => {
    const h = still(fallen(...pair)), b = h.boss; h.player.hull = 6; put(h, ...local(h, at1[0], at1[1], y)); if (dark) cutPower(h, 99); told1(h, 'flail', legsLeft(b)[arm]); h.swept = [];
    const ev = times(h, secs, (q) => (power ? power(q) : { ...NONE, y: jumpAt !== null && flailDue(q) < jumpAt ? 1 : 0 }), (q, t) => { if (q.boss.act === 'rest' && t > 0.1) q.boss.actT = 1e9; if (each) each(q, t); });
    return { h, b, ev, kinds: of(ev, 'hurt').map((e) => e.kind).join() };
  };
  {
    let spots = 0, caught1 = 0, cleared = 0, thrown1 = 0, odd = '';
    for (const pair of pairs) for (const arm of [0, 1]) for (const [f, r] of [[-11, -5], [-11, 5], [-9, 0], [-4, -6], [-4, 6], [-2, 0], [5, 6], [5, -6], [10, 0], [10, -4], [10, 4]]) {
      spots++; const s1 = flailAt(pair, [f, r], { arm }); if (s1.kinds === 'flail' && s1.h.player.hull === 6 - CFG.WALKER_FLAIL_DAMAGE) caught1++; if (of(s1.ev, 'thrown').length === 1) thrown1++;
      if (flailAt(pair, [f, r], { arm, jumpAt: 0.24 }).kinds === '') cleared++; else odd += ` ${f},${r}`;
    }
    ok('a leg swept across its back finds the mech nearly anywhere on it, and throws it', caught1 >= spots * 0.95 && thrown1 === caught1, `${caught1} of ${spots}`);
    ok('...and on foot it can be jumped, nearly anywhere', cleared >= spots * 0.9, `${cleared} of ${spots}:${odd}`);
    // How good the timing has to be, beside the core.
    let wide1 = 9; for (const pair of pairs) for (const r of [6, -6]) { let n = 0; for (let j = 0.04; j < 0.6; j += 0.04) if (flailAt(pair, [coreAt - 1, r], { jumpAt: j }).kinds === '') n++; wide1 = Math.min(wide1, n * 0.04); }
    for (const pair of pairs) { let n = 0; for (let j = 0.04; j < 0.6; j += 0.04) if (flailAt(pair, [coreAt - 6, 0], { jumpAt: j }).kinds === '') n++; wide1 = Math.min(wide1, n * 0.04); }
    ok('...with time to spare beside the core', wide1 >= 0.2, `${wide1.toFixed(2)} s`);
    const thrown = flailAt([0, 3], [-2, 0]); ok('...off it, what it catches', !thrown.h.player.riding || Math.hypot(thrown.h.player.s - thrown.b.s, thrown.h.player.x - thrown.b.x) > 8);
    ok('with its power on the mech climbs over it', flailAt([0, 3], [-2, 0], { dark: false, power: (q) => ({ ...NONE, y: flailDue(q) < 1 ? 1 : 0.3 }) }).kinds === '');
    ok('...and beside the hull it has nothing to fear of it', [[0, 14], [0, -14], [20, 0], [-20, 0]].every((at1) => { const z = flailAt([0, 3], [-2, 0], { dark: false, each: (q, t) => { if (t > 0.5) put(q, ...local(q, ...at1, STAND)); } }); return of(z.ev, 'flail').length === 1 && z.kinds === ''; }));
    // Where it goes: over the deck and the core, from beside it to beside it, flat, and no other leg in the way.
    let lowest = 99, clash = 99, inCore = 0, bent = 0, n = 0, ducked = 0;
    for (const pair of pairs) for (const arm of [0, 1]) flailAt(pair, [-2, 0], { arm, jumpAt: 0.24, each: (q) => {
      const b = q.boss, e = b.arm, c = b.core; if (!e || !e.through) return;
      bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN));
      if (e.mode !== 'flail') return;
      n++; lowest = Math.min(lowest, e.knee.y - A.floorY - DECK, e.ankle.y - A.floorY - DECK);
      const shin = [e.limbs[1]], gap = nearestOn(shin, c).gap - c.radius; if (gap < -0.2) inCore++; if (c.y < b.y + 7 - 3) ducked++;
      for (const o of legsLeft(b)) if (o !== e) clash = Math.min(clash, ...[0.2, 0.5, 0.8, 1].map((k) => nearestOn(o.limbs, { s: e.knee.s + (e.foot.s - e.knee.s) * k, x: e.knee.x + (e.foot.x - e.knee.x) * k, y: e.knee.y + (e.foot.y - e.knee.y) * k }).gap));
    } });
    ok('...the leg goes flat over the deck, through nothing: the core draws down out of its way', n > 500 && lowest > 0.5 && lowest < 4 && inCore === 0 && ducked === n && bent < 1e-6, `${lowest.toFixed(1)} over it, ${inCore} in the core, ${ducked} of ${n} ducked`);
    ok('...and clear of the other leg', clash > 0, clash.toFixed(1));
    const after1 = flailAt([0, 3], [-2, 0], { jumpAt: 0.24, secs: 4.5 });
    ok('...and goes back to where it stood', after1.b.legs.every((e) => e.gone || (e.mode === 'rest' && !e.through && e.bend === 0 && Math.abs(e.foot.y - A.floorY) < 1e-6)) && after1.b.core.duck === 0 && after1.b.mark === null);
  }

  // The sweep, from its eye: twice, each marked, ahead of it only.
  {
    const SW2 = SW + CFG.WALKER_SWEEP_TIME + CFG.WALKER_SWEEP_AGAIN;
    const sweepAt = (at1, { secs = SW2 + 1.2, input = NONE, hold = Infinity, dark = false, each } = {}) => { const h = still(fallen(0, 3)); h.player.hull = 6; const spot1 = local(h, ...at1); put(h, ...spot1); if (dark) cutPower(h, 99); told1(h, 'sweep'); h.boss.look.s = h.boss.hull.hs; h.boss.look.x = h.boss.hull.hx; let t = 0;
      const ev = times(h, secs, (q) => { t += DT; if (t < hold) put(q, ...spot1); return typeof input === 'function' ? input(q, t) : input; }, (q, t1) => { if (q.boss.act === 'rest' && t1 > 0.1) q.boss.actT = 1e9; if (each) each(q, t1); }); return { h, ev, kinds: of(ev, 'hurt').map((e) => e.kind).join() }; };
    for (const at1 of [[45, 0, STAND], [60, 20, 20], [60, -40, 34], [30, 30, STAND], [40, 10, 50]]) {
      const r = sweepAt(at1), b1 = of(r.ev, 'beam'), l1 = of(r.ev, 'beamlock');
      ok(`down, it sweeps twice, each time after a lock (${at1}), and finds the mech there`, b1.length === 2 && l1.length === 2 && b1.every((e, i) => Math.abs(e.t - l1[i].t - CFG.WALKER_SWEEP_LOCK) < 3 * DT) && r.kinds === 'beam,beam', r.kinds);
      if (at1[2] !== STAND) continue;
      const ran = sweepAt(at1, { dark: true, hold: LK + 0.25, input: (q) => { const b = q.beam; if (!b || b.state === 'aim') return NONE; const way = offSweep(b, q.player) >= 0 ? 1 : -1; return run1(q.player, -b.hx * way, b.hs * way); } });
      ok('...and there is time to run off both lines, on foot', ran.kinds === '' && of(ran.ev, 'beam').length >= 1, `${ran.kinds}, ${of(ran.ev, 'beam').length} beams`);
    }
    let least = 99, behind = 0; const r = sweepAt([50, 12, 10], { each: (q) => { const b = q.beam, h = q.boss.hull; if (!b) return; least = Math.min(least, b.y - A.floorY); if ((b.hs * h.hs + b.hx * h.hx) < Math.cos(CFG.WALKER_EYE_ARC) - 1e-6 || (b.s - h.s) * h.hs + (b.x - h.x) * h.hx < CFG.WALKER_HULL[0]) behind++; } });
    ok('...out of its eye, over the paving, and only ahead of it', least > 3 && behind === 0 && r.kinds === 'beam,beam', `${least.toFixed(1)} up, ${behind}`);
    const moved1 = sweepAt([50, 12, 10], { hold: SW + 0.5, each: (q, t) => { if (t > SW + 0.5) put(q, ...local(q, -60, 0, 10)); } });
    ok('...and not a second time at one that has got behind it', of(moved1.ev, 'beam').length === 1);
  }
  {
    // On its back the pulse catches the mech like anywhere in the open, and the leg is all there is to mind after.
    const h = still(fallen(0, 3)); put(h, ...local(h, -4, 0, onDeck)); told1(h, 'pulse'); const ev = times(h, 4.2, NONE);
    ok('a pulse puts the power out on its back too', of(ev, 'powerout').length === 1 && h.player.riding && of(ev, 'hurt').length === 0 && Math.abs(ev.at1('powerout') - CFG.WALKER_WINDUP.pulse) < 0.1);
    // One leg gone is one attack fewer; both, and nothing reaches the mech there but the pulse.
    const kinds2 = (n, at1) => { const q = fallen(0, 3); for (const e of legsLeft(q.boss).slice(0, n)) e.hp = 0; const all1 = watch(q, 40, () => { put(q, ...local(q, ...at1)); return NONE; }); return of(all1, 'windup').map((e) => e.attack); };
    const deck0 = kinds2(0, [-4, 0, onDeck]), deck1 = kinds2(1, [-4, 0, onDeck]), deck2 = kinds2(2, [-4, 0, onDeck]);
    const n1 = (list, k) => list.filter((q) => q === k).length;
    ok('each leg destroyed is one attack fewer', n1(deck0, 'flail') > n1(deck1, 'flail') - 1 && n1(deck1, 'flail') > 3 && n1(deck2, 'flail') === 0 && deck2.every((k) => k === 'pulse') && n1(kinds2(2, [30, 40, STAND]), 'slam') === 0, `${n1(deck0, 'flail')}, ${n1(deck1, 'flail')}, ${n1(deck2, 'flail')}`);
    for (const what of ['slam', 'flail']) {
      const q = still(fallen(0, 3)), b = q.boss; put(q, ...local(q, ...(what === 'slam' ? [30, 34, STAND] : [-4, 0, onDeck]))); told1(q, what); watch(q, 0.6); const e = b.arm; const was1 = b.attack; e.hp = 0; const after2 = watch(q, 0.5);
      ok(`...and one destroyed in the middle of a ${what} does not finish it`, was1 === what && e.gone && b.mark === null && !of(after2, what === 'slam' ? 'slam' : 'flail').length && of(after2, 'hurt').length === 0 && b.ai === 'down');
    }
    // What the HUD is told of them.
    let s1 = null, f1 = null, f2 = null, out1 = 'x', p1 = null, p2 = null;
    for (const at1 of [[-4, 0, onDeck], [40, 30, 20]]) { const q = still(fallen(0, 3)); put(q, ...local(q, ...at1)); told1(q, 'pulse'); watch(q, 1, () => { put(q, ...local(q, ...at1)); return NONE; }); p2 = p1; p1 = warning(q); }
    ok('the HUD is told if the mech is on its back when a pulse is coming, which is the place to be', p2 && p2.what === 'pulse' && !p2.safe && p2.on && p1 && p1.what === 'pulse' && !p1.on);
    slamOn([0, 3], [34, 34, STAND], { secs: 1.2, each: (q) => { s1 = warning(q); } });
    flailAt([0, 3], [-2, 0], { secs: 1.2, each: (q) => { f1 = warning(q); } });
    flailAt([0, 3], [-2, 0], { dark: false, secs: 1.2, power: () => ({ ...NONE, y: 0.6 }), each: (q) => { f2 = warning(q); } });
    slamOn([0, 3], [34, 34, STAND], { secs: 1.2, each: (q) => { const keep = { ...q.player }; Object.assign(q.player, { s: A.cs - 150, x: A.cx }); out1 = warning(q); Object.assign(q.player, keep); } });
    ok('the HUD is told of a leg coming down on the mech, or across at it, and when', s1 && s1.what === 'slam' && !s1.safe && Math.abs(s1.t - (CFG.WALKER_WINDUP.slam + CFG.WALKER_SLAM_TIME - 1.2)) < 0.05 && f1 && f1.what === 'flail' && !f1.safe && f1.t > CFG.WALKER_WINDUP.flail - 1.25 && f1.t < CFG.WALKER_WINDUP.flail + 0.6 - 1.2 && (!f2 || f2.safe) && out1 === null, JSON.stringify([s1, f1, f2, out1]));
  }
  // --- Staying far off (bite() in src/body.js, and its missiles) ----------------------------
  {
    const [full, worn, least] = CFG.WALKER_RANGE, at1 = (d) => bite({ s: 0, x: 0, y: 0 }, { s: d * 0.8, x: 0, y: d * 0.6, range: CFG.WALKER_RANGE });
    ok('a shot has all its force to one distance, loses it evenly, and keeps a share of it', at1(0) === 1 && at1(full) === 1 && Math.abs(at1((full + worn) / 2) - (1 + least) / 2) < 1e-9 && Math.abs(at1(worn) - least) < 1e-9 && at1(500) === at1(worn) && least > 0.2 && least < 0.5);
    ok('...against the walker, and nothing else', bite({ s: 0, x: 0, y: 0 }, { s: 500, x: 0, y: 0 }) === 1 && bout().enemies.every((e) => e.range === CFG.WALKER_RANGE) && fallen(0, 3).enemies.every((e) => e.range === CFG.WALKER_RANGE)
      && [stage, makeStage(2)].every((st) => createSim(st, { startArena: true }).enemies.every((e) => !e.range)));
    ok('all of the fight up close is well inside it', full > CFG.WALKER_SLAM_REACH[1] + 15 && full > CFG.WALKER_RING_REACH + 15 && full < A.radius);
    // The same shots at the same leg, from near and from far; then at the core.
    const barrage = (h, spot1, input, secs = 2) => { const e = h.target, hp = e.hp, hits = of(fire(h, spot1, secs, input), 'hit'); return { hits, each: (hp - e.hp) / hits.length, flash: e.flash }; };
    const legAt = (d, opts) => { const h = held(stood(opts)), [e] = h.boss.legs.slice().sort((a, b) => out(a) - out(b)), turn1 = Math.atan2(A.cx - e.x, A.cs - e.s) + 0.45; h.target = e; return [h, [e.s - A.cs + Math.cos(turn1) * d, e.x - A.cx + Math.sin(turn1) * d, 12]]; };
    const rifle = { ...NONE, auto: true }, near1 = barrage(...legAt(50), rifle), far1 = barrage(...legAt(120), rifle);
    ok('a rifle shot from far off does a third of what one from near does, and shows it', near1.hits.length > 8 && far1.hits.length > 8 && Math.abs(near1.each - 1) < 1e-9 && Math.abs(far1.each - least) < 1e-9 && near1.hits.every((e) => !e.weak) && far1.hits.every((e) => e.weak) && far1.flash === 0, `${near1.each} and ${far1.each}`);
    const heavy = (q, i) => ({ ...NONE, fire: i < 200 }), n2 = barrage(...legAt(50), heavy, 2.6), f2 = barrage(...legAt(120), heavy, 2.6);
    ok('...and so it is with a charged one', f2.hits.some((e) => e.heavy) && n2.hits.some((e) => e.heavy) && Math.abs(f2.each / n2.each - least) < 0.05, `${n2.each} and ${f2.each}`);
    const racks = { loadout: loadout({ ...baseParts(), shoulders: topMark('shoulders') }) }, lasers = (q, i) => ({ ...NONE, lasers: i === 300 }), n3 = barrage(...legAt(50, racks), lasers, 4), f3 = barrage(...legAt(120, racks), lasers, 4);
    ok('...and the lasers', n3.hits.length > 1 && f3.hits.length > 1 && n3.hits.concat(f3.hits).every((e) => e.laser) && Math.abs(f3.each / n3.each - least) < 1e-6, `${n3.each} and ${f3.each}`);
    const coreAt1 = (d) => { const h = still(fallen(0, 3)); watch(h, 1, () => { put(h, -150, 0, 20); return NONE; }); h.target = h.boss.core; return [h, local(h, coreAt, d * 0.8, 10 + d * 0.5)]; };
    const n4 = barrage(...coreAt1(50), rifle), f4 = barrage(...coreAt1(110), rifle);
    ok('...and it is so with the core', n4.hits.length > 8 && f4.hits.length > 8 && Math.abs(n4.each - 1) < 1e-9 && Math.abs(f4.each - least) < 1e-9, `${n4.each} and ${f4.each}`);

    // The missiles. Nobody sees one who does not stay far off.
    const warn = CFG.WALKER_WINDUP.salvo, loose1 = (h) => { h.boss.ai = 'walk'; h.boss.stepT = 1e9; h.boss.actT = 1e9; h.boss.salvo = null; h.player.hull = 6; return h; };
    const salvo = (h, spot1, secs, input = NONE, each, hold = Infinity) => { let t = 0; if (spot1) put(h, ...spot1); return times(h, secs, (q, i) => { if (spot1 && t < hold) put(q, ...spot1); t += DT; return typeof input === 'function' ? input(q, i) : input; }, each); };
    const flying = (h) => h.eShots.filter((sh) => sh.home), FAR = [-150, 60, 30];
    for (const [name, h] of [['on its feet', loose1(bout())], ['down', (() => { const q = still(fallen(0, 3)); q.boss.salvo = null; q.boss.aiT = 0; q.player.hull = 6; return q; })()]]) {
      const close1 = held(h); close1.boss.salvo = null;
      ok(`${name}: no missiles for a mech within range`, of(salvo(close1, local(close1, 20, 55, 20), 8), 'windup').length === 0 && h.boss.farT === 0);
      const ev = salvo(h, FAR, 14), ups = of(ev, 'windup'), waves = of(ev, 'salvo'), hits = of(ev, 'hurt');
      ok(`${name}: one that stays far off is given them, after their warning`, ups.length >= 2 && ups.every((e) => e.attack === 'salvo' && e.time === warn) && Math.abs(ups[0].t - CFG.WALKER_FAR) < 0.05 && Math.abs(waves[0].t - ups[0].t - warn) < 0.05 && waves[0].n === CFG.WALKER_SALVO, `${ups.map((e) => e.t.toFixed(1))}; ${waves.map((e) => e.t.toFixed(1))}`);
      ok('...in waves, and again for as long as it stays', Math.abs(waves[1].t - waves[0].t - CFG.WALKER_SALVO_GAP) < 0.05 && waves.length >= 4 && Math.abs(ups[1].t - waves[CFG.WALKER_SALVO_WAVES - 1].t - CFG.WALKER_SALVO_EVERY) < 0.05);
      ok('...each of which costs a mech that does nothing hull, once', hits.length >= 3 && hits.every((e) => e.kind === 'missile') && waves.slice(0, 3).every((e, i) => hits.filter((q) => q.t > e.t && q.t < e.t + 2.6).length >= 1 && hits[i].t - e.t > CFG.WALKER_SALVO_FLIGHT), `${hits.map((e) => e.t.toFixed(2))} of ${waves.map((e) => e.t.toFixed(2))}: ${hits.map((e) => e.kind)}`);
    }
    ok('threat puts more in a wave, and takes nothing off the warning', (() => { const ev = salvo(loose1(bout({ threat: 12 })), FAR, 5); return of(ev, 'salvo')[0].n === CFG.WALKER_SALVO + 12 / CFG.THREAT_BOSS_VOLLEY && of(ev, 'salvo')[0].t - of(ev, 'windup')[0].t > warn - 0.02; })());
    // The ways out of them: a dash, on foot too, or cover.
    const evade = (q) => ({ ...NONE, x: 1, dash: q.eShots.some((sh) => sh.home && sh.flight < 0.3) && q.player.dashCd <= 0 });
    for (const [name, dark] of [['a dash', false], ['a sidestep, on foot,', true]]) {
      const h = loose1(bout()); put(h, -150, 0, STAND + 1); if (dark) cutPower(h, 30); watch(h, 0.5);
      const ev = salvo(h, null, 8, evade), off1 = of(ev, 'lockbreak');
      ok(`${name} shakes off every one in the air, wave after wave`, of(ev, 'salvo').length >= 2 && of(ev, 'hurt').length === 0 && off1.some((e) => e.dash), `${of(ev, 'hurt').length} hits, ${off1.length} of ${of(ev, 'salvo').length}`);
    }
    ok('...and it is back before the next wave is there', CFG.WALKER_SALVO_GAP > CFG.DASH_COOLDOWN + 0.2);
    let kept = 0, of1 = 0;
    for (const o of A.cover.filter((q) => q.name !== 'plinth')) for (const down1 of [false, true]) {
      const h = down1 ? still(fallen(0, 3)) : loose1(bout()), b = h.boss; if (down1) { b.salvo = null; b.aiT = 0; h.player.hull = 6; }
      const cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 1.5;
      const at2 = [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND];
      if (Math.hypot(at2[0], at2[1]) > A.radius - 2 || Math.hypot(cs + ds / d * along - b.s, cx + dx / d * along - b.x) < full + 20) continue;
      const ev = salvo(h, at2, 8); of1++; if (of(ev, 'salvo').length >= 2 && of(ev, 'hurt').length === 0 && of(ev, 'lockbreak').some((e) => !e.dash)) kept++;
    }
    ok('close behind cover they lose the mech', kept === of1 && of1 >= 5, `${kept} of ${of1}`);
    // They fly where they can, and go when the walker is in no state to send them.
    { let bad = 0, most = 0; const h = loose1(bout({ threat: 12 })); h.player.hull = 1e9;
      salvo(h, null, 40, (q, i) => ({ ...NONE, x: Math.sin(i / 200), y: Math.sin(i / 90), throttle: -1 }), (q) => { most = Math.max(most, flying(q).length); for (const sh of q.eShots) if (![sh.s, sh.x, sh.y].every(Number.isFinite) || (sh.home && (sh.y < A.floorY || sh.y > A.topY))) bad++; });
      ok('they stay over the paving and under the roof', bad === 0 && most >= CFG.WALKER_SALVO, `${bad}, ${most} at once`); }
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + warn * 0.6); const was1 = !!h.boss.salvo; h.boss.legs[0].hp = 0; const ev = salvo(h, FAR, CFG.WALKER_STAGGER);
      const back = salvo(h, FAR, 6); ok('a leg lost calls them off, and it starts over once it is steady', was1 && of(ev, 'salvo').length === 0 && of(ev, 'windup').length === 0 && of(back, 'windup').find((e) => e.attack === 'salvo').t > CFG.WALKER_FAR - 0.05, JSON.stringify([was1, of(ev, 'windup').length, of(back, 'windup').map((e) => [e.attack, e.t])])); }
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + 0.3); const ev = salvo(h, local(h, 20, 50, 20), 8); ok('once announced they come, though the mech has closed in; and no more after', of(ev, 'salvo').length === CFG.WALKER_SALVO_WAVES && of(ev, 'windup').length === 0); }
    ok('they wait until it has come in from the gate', (() => { const h = bout(), ev = salvo(h, FAR, CFG.WALKER_INTRO + CFG.WALKER_FAR + warn + 0.5); return of(ev, 'salvo').length === 1 && of(ev, 'salvo')[0].t > CFG.WALKER_INTRO + CFG.WALKER_FAR + warn - 0.1; })());
    // What the HUD is told.
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + warn / 2); const a1 = warning(h); salvo(h, FAR, warn / 2 + 0.5); const b1 = warning(h); h.eShots.length = 0; h.boss.salvo = null; const c1 = warning(h);
      ok('the HUD is told that they are coming, then that they are in the air, and when', a1 && a1.what === 'salvo' && Math.abs(a1.t - warn / 2) < 0.05 && !a1.safe && b1 && b1.what === 'missiles' && b1.t > 1 && b1.t < 2.2 && !b1.safe && c1 === null, JSON.stringify([a1, b1, c1])); }
  }
  // Flailing about on and round it, the power going and coming: never in it, or lost.
  for (const seed of [1, 2, 3]) {
    let a = seed * 7919; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    const h = fallen(...pairs[seed], { seed, loadout: loadout({ ...baseParts(), blade: 1 }) }), b = h.boss, q = h.player; b.core.hp = b.core.maxHp = 1e9; for (const e of legsLeft(b)) e.hp = e.maxHp = 1e9;
    let held = { ...NONE }, lost = 0, inside = 0, longest = 0, rode = 0;
    for (let i = 0; i < Math.round(80 / DT) && h.state === 'play'; i++) {
      if (i % 300 === 0) put(h, ...local(h, r() * 20 - 10, r() * 10 - 5, 18));
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1.5, throttle: r() * 2 - 0.9, dash: r() > 0.8, auto: true, autoBlade: true, lock: r() > 0.8 };
      if (i % 600 === 0 && r() > 0.5) cutPower(h, r() * 6);
      step(h, held, DT); h.events.length = 0; if (q.riding) rode++;
      if (![q.s, q.x, q.y, q.vs, q.vx, q.vy, b.turned].every(Number.isFinite) || out(q) > A.radius - R + EPS || q.y < A.floorY + STAND - EPS || q.y > A.topY - R + EPS) lost++;
      inside = deep(b.hull, q) > 0 ? inside + 1 : 0; longest = Math.max(longest, inside);
    }
    ok(`flailing about on its back (seed ${seed}) the mech stays out of the hull and in the plaza`, lost === 0 && longest * DT < 0.4 && rode * DT > 5, `${lost} steps outside, ${(longest * DT).toFixed(2)} s in the hull, ${(rode * DT).toFixed(0)} s on it`);
  }
}
