// walker.mjs — the check's rules for the walker on its feet (src/walker.js,
// src/body.js): its walk, its hull and legs, the lock on them, its fall, the
// mech's jump, and its attacks. Down is walker_down.mjs, and the pilots'
// fights with it walker_bouts.mjs.

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { nextPart } from '../../src/arena.js';
import { cutPower } from '../../src/power.js';
import { hullBetween, nearestOn } from '../../src/body.js';
import { kneeOf, offSweep, onHull, ringDue, sheltered, warning } from '../../src/walker.js';
import { baseParts, loadout } from '../../src/parts.js';
import { ok, run, clamp, DT, NONE, stage } from './kit.mjs';
import { yard, A, R, STAND, EPS, bout, dist, out, watch, of, put, stood, calm, local, fire, deep, held, SW, LK } from './plaza_kit.mjs';

// --- The plaza, and the walker (src/walker.js, src/body.js) -----------------------
// Stage 3 is not built: like the deck, the plaza is tried in stage 1's place.
{
  ok('the plaza is a drum with the walker in it, as practice', yard.trial && A.shape === 'drum' && A.look === 'plaza' && A.boss === 'walker' && A.radius > stage.arena.radius);
  ok('stage 3 leads to it, and no other stage', STAGE_NAMES.map((_, i) => makeStage(i + 1).arena.look === 'plaza').join() === STAGE_NAMES.map((_, i) => i === 2).join());
  ok('its cover is low, but for the column: all of it can be stood on', A.cover.every((o) => o.y0 === A.floorY && o.y1 + STAND < A.topY - R) && A.cover.filter((o) => o.y1 - A.floorY > 10).length === 3);
  ok('the way in from the gate is clear', A.cover.every((o) => !(o.x0 < 6 && o.x1 > -6 && o.s0 < A.cs - 40)));

  // --- As it stands
  let g = bout(), w = g.boss, p = g.player;
  ok('the walker has four legs, and they are the enemies, not it', w.kind === 'walker' && w.parts.length === 4 && g.enemies.length === 4 && g.enemies.every((e) => w.parts.includes(e) && e.type === 'leg' && e.hp === CFG.WALKER_LEG_HP && e.name) && new Set(w.parts.map((e) => e.name)).size === 4);
  const under = () => w.y - CFG.WALKER_HULL[2] - A.floorY;
  ok('its hull is about 22 up, with room for the mech beneath', Math.abs(under() - 22) < 0.5 && CFG.WALKER_STANDS > STAND + R + 10);
  ok('the lock starts on the nearest leg', g.target && w.parts.every((e) => dist({ ...e, y: 0 }, { ...p, y: 0 }) >= dist({ ...g.target, y: 0 }, { ...p, y: 0 }) - EPS));
  const was = { s: w.s, x: w.x };
  watch(g, CFG.WALKER_INTRO - 0.1);
  ok('it waits while the mech comes in', w.s === was.s && w.x === was.x && w.ai === 'intro');

  // --- Its walk, through more than a whole circuit, and again on each three legs
  for (const lost of [-1, 0, 1, 2, 3]) {
    g = bout(); w = g.boss; w.actT = 1e9;        // its attacks, which it stands still for, are below
    watch(g, CFG.WALKER_INTRO + 1);
    if (lost >= 0) w.parts[lost].hp = 0;
    const stands = w.parts.filter((_, i) => i !== lost);
    let slid = 0, bent = 0, air = 0, hit = 0, low = 99, high = 0, under0 = 99, aimed = -99, hullHit = 0;
    const feet = new Map(), solid = (q, r) => A.cover.some((o) => q.s > o.s0 - r && q.s < o.s1 + r && q.x > o.x0 - r && q.x < o.x1 + r);
    const secs = 2 * Math.PI * CFG.WALKER_CIRCUIT / CFG.WALKER_PACE * (lost < 0 ? 1.1 : 0.5);
    const round0 = w.round;
    put(g, -150, 0, 10);
    const all = watch(g, secs, NONE, () => {
      put(g, -150, 0, 10); w.actT = 1e9;
      let up = 0;
      for (const e of stands) {
        bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN));
        low = Math.min(low, e.knee.y - e.hip.y);
        if (e.swing >= 0) up++;
        else {
          const last = feet.get(e.id);
          if (last) slid = Math.max(slid, dist(last, e.foot));
          if (solid(e.foot, CFG.WALKER_LIMB[2])) hit++;
          if (Math.abs(e.foot.y - A.floorY) > EPS) hit++;
        }
        feet.set(e.id, e.swing >= 0 ? null : { ...e.foot });
        aimed = Math.max(aimed, nearestOn(e.limbs, e).gap);
      }
      air = Math.max(air, up);
      under0 = Math.min(under0, under()); high = Math.max(high, under());
      if (A.cover.some((o) => o.y1 > w.y - CFG.WALKER_HULL[2] - 2 && [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].some(([i, j]) => { const q = { s: w.s + w.hull.hs * 16 * i - w.hull.hx * 10 * j, x: w.x + w.hull.hx * 16 * i + w.hull.hs * 10 * j }; return q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1; }))) hullHit++;
    });
    const who = lost < 0 ? 'on four legs' : `without its ${['rear left', 'front left', 'rear right', 'front right'][lost]} leg`;
    const steps = of(all, 'footfall').length;
    ok(`${who}: it goes round the plaza, a foot at a time`, air === 1 && w.round - round0 > (lost < 0 ? 2 * Math.PI : 2.6) && Math.abs(steps - (secs - (lost < 0 ? 0 : CFG.WALKER_STAGGER)) / CFG.WALKER_STEP) < 3, `${steps} steps, ${air} up at once, round ${(w.round - round0).toFixed(1)}`);
    ok(`${who}: a foot that is down stays where it is`, slid < EPS, `${slid}`);
    ok(`${who}: its legs keep their length, with the knees up`, bent < 1e-6 && low > 5, `${bent}, knees ${low.toFixed(1)} over the hips`);
    ok(`${who}: its hull keeps its height`, under0 > 20 && high < 24, `${under0.toFixed(1)} to ${high.toFixed(1)}`);
    ok(`${who}: its feet and hull keep clear of the cover`, hit === 0 && hullHit === 0, `${hit}, ${hullHit}`);
    ok(`${who}: each leg is aimed at on the leg itself`, aimed < 0, `${aimed}`);
  }
  // Any two points a leg can span, and the knee is still its length from each.
  ok('a knee is found for a leg at full stretch, and for one folded up', [[0, 30], [10, 18], [58, 20], [24, 2]].every(([flat, down]) => {
    const hip = { s: 0, x: 0, y: 40 }, ankle = { s: flat, x: 0, y: 40 - down }, k = kneeOf(hip, ankle), d = Math.hypot(flat, down);
    return Number.isFinite(k.y) && Math.abs(dist(hip, k) - CFG.WALKER_THIGH) < 1e-6 && (d < CFG.WALKER_SHIN - CFG.WALKER_THIGH || d > CFG.WALKER_SHIN + CFG.WALKER_THIGH || Math.abs(dist(ankle, k) - CFG.WALKER_SHIN) < 1e-6);
  }));

  // --- The hull turns everything aside; the legs do not
  g = stood(); w = g.boss;
  g.target = w.parts.find((e) => e.name === 'Front left');
  // From high up on its other side the hull is in the way.
  let spot = local(g, -14, 40, 45);
  ok('(the hull is between them)', hullBetween(w.hull, { s: A.cs + spot[0], x: A.cx + spot[1], y: A.floorY + spot[2] }, g.target));
  let all = fire(g, spot, 2, { ...NONE, auto: true });
  ok('shots at the hull are turned aside, and harm nothing', of(all, 'deflect').length > 15 && of(all, 'hit').length === 0 && w.parts.every((e) => e.hp === e.maxHp) && w.hp === w.maxHp, `${of(all, 'deflect').length} turned, ${of(all, 'hit').length} hits`);
  ok('...and no laser locks through it', g.player.locks.length === 0);
  all = fire(g, spot, 2.4, (q, i) => ({ ...NONE, fire: i < 200 }));
  ok('...nor does a charged shot go through', of(all, 'chargefire').length === 1 && of(all, 'deflect').some((e) => e.heavy) && w.parts.every((e) => e.hp === e.maxHp));
  spot = local(g, 0, 36, 8);
  all = fire(g, spot, 2, { ...NONE, auto: true });
  ok('from low down the same shots go in under it and hurt a leg', of(all, 'hit').length > 10 && w.parts.reduce((n, e) => n + e.maxHp - e.hp, 0) === of(all, 'hit').length, `${of(all, 'hit').length} hits`);
  g = stood(); w = g.boss; g.target = w.parts.find((e) => e.name === 'Front left');
  fire(g, local(g, 20, -70, 10), 1.5, { ...NONE, auto: true });
  ok('a leg with nothing in front of it takes what is fired at it, and only it', g.target.hp < g.target.maxHp - 8 && w.parts.every((e) => e === g.target || e.hp === e.maxHp));

  // The lasers gather on the leg the lock is on, and find it from under the hull.
  g = stood(); w = g.boss; g.target = w.parts.find((e) => e.name === 'Rear right');
  all = fire(g, local(g, 4, 0, 9), 4, (q, i) => ({ ...NONE, lasers: i === Math.round(3 / DT) }));
  const gone = of(all, 'lasers')[0];
  ok('lasers lock on that leg alone, and find it from under the hull', gone && gone.n === g.player.laserMax && of(all, 'deflect').length === 0 && g.target.name === 'Rear right' && g.target.hp === g.target.maxHp - gone.n * CFG.LASER_DAMAGE
    && w.parts.every((e) => e === g.target || e.hp === e.maxHp), `${gone && gone.n} launched, ${g.target.maxHp - g.target.hp} done`);

  // The blade, on its feet beside a leg with the power out.
  g = stood(); w = g.boss; let leg = g.target = w.parts.find((e) => e.name === 'Front right');
  cutPower(g);
  spot = local(g, CFG.WALKER_FOOT[0], CFG.WALKER_FOOT[1] + 9, STAND);
  all = fire(g, spot, 1.2, (q, i) => ({ ...NONE, blade: i === 24 }));
  ok('the blade cuts the leg it is beside, with the power out', leg.hp === leg.maxHp - g.player.bladeDamage && w.parts.every((e) => e === leg || e.hp === e.maxHp), `${leg.maxHp - leg.hp}`);
  g = stood(); w = g.boss; g.target = w.parts[0];
  fire(g, local(g, 0, 60, 10), 1.2, (q, i) => ({ ...NONE, blade: i === 24 }));
  ok('...and not one out of reach', w.parts.every((e) => e.hp === e.maxHp));

  // --- It is solid
  const ram = (from, dir) => {
    const h = stood(); const a = local(h, ...from), b = { s: h.boss.hull.hs * dir[0] - h.boss.hull.hx * dir[1], x: h.boss.hull.hx * dir[0] + h.boss.hull.hs * dir[1] };
    put(h, ...a);
    let worst = -99;
    // Flown by hand, straight at it, whatever the mech faces.
    for (let i = 0; i < Math.round(3 / DT); i++) { const q = h.player; q.vs = b.s * 85; q.vx = b.x * 85; q.vy = dir[2] * 85; step(h, NONE, DT); q.vs = b.s * 85; h.events.length = 0; worst = Math.max(worst, deep(h.boss.hull, q)); }
    return { worst, h };
  };
  const mid = CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const rams = { front: ram([60, 0, mid], [-1, 0, 0]), rear: ram([-60, 0, mid], [1, 0, 0]), left: ram([0, -60, mid], [0, 1, 0]), right: ram([0, 60, mid], [0, -1, 0]), above: ram([0, 0, 70], [0, 0, -1]), below: ram([0, 0, 8], [0, 0, 1]) };
  for (const [side, r] of Object.entries(rams)) ok(`the mech cannot fly into the hull from ${side}`, r.worst < 0, `${r.worst.toFixed(2)} in`);
  // Under it and between its legs, right through.
  g = stood(); put(g, ...local(g, -60, 0, 10)); p = g.player;
  let far = 0;
  watch(g, 2.4, NONE, () => { const h = g.boss.hull; p.vs = h.hs * 60; p.vx = h.hx * 60; p.y = A.floorY + 10; p.vy = 0; far = (p.s - h.s) * h.hs + (p.x - h.x) * h.hx; });
  ok('...but flies under it, and out the other side', far > 60, `${far.toFixed(0)}`);
  // A leg is in the way.
  g = stood(); w = g.boss; leg = w.parts[3]; put(g, ...local(g, CFG.WALKER_FOOT[0], 60, 12)); p = g.player;
  let into = 99;
  watch(g, 2, NONE, () => { const h = w.hull; p.vs = h.hx * 50; p.vx = -h.hs * 50; p.vy = 0; p.y = A.floorY + 12; into = Math.min(into, nearestOn(leg.limbs, p).gap); });
  ok('a leg is solid', into > R - 0.7, `${into.toFixed(2)} from its surface`);
  // On its back: it stands there, and is carried along.
  g = calm(bout()); w = g.boss; watch(g, CFG.WALKER_INTRO + 3);
  put(g, ...local(g, 0, 0, 60));
  all = watch(g, 1.5, { ...NONE, y: -1 });
  p = g.player;
  const top = () => w.y + CFG.WALKER_HULL[2] + STAND, rel = () => { const h = w.hull; return (p.s - h.s) * h.hs + (p.x - h.x) * h.hx; };
  ok('the mech can land on its back', p.grounded && p.riding && Math.abs(p.y - top()) < 0.05 && of(all, 'land').length === 1, `${(p.y - top()).toFixed(2)}`);
  const stoodAt = rel(); let off = 0;
  all = watch(g, 6, NONE, () => { if (!p.grounded) off++; });
  ok('...and is carried along, without being shaken off', off === 0 && Math.abs(rel() - stoodAt) < 2 && of(all, 'land').length + of(all, 'takeoff').length === 0, `${off} steps off it, moved ${(rel() - stoodAt).toFixed(2)}`);

  // --- The lock
  g = stood(); w = g.boss; p = g.player; spot = [-60, 12, 12];
  fire(g, spot, 0.5, NONE);
  const seen = [g.target], press = (h) => fire(h, spot, 0.2, (q, i) => ({ ...NONE, lock: i < 12 }));
  for (let i = 0; i < 4; i++) { all = press(g); ok('a press moves the lock on by one', of(all, 'relock').length === 1 && g.target !== seen[seen.length - 1]); seen.push(g.target); }
  ok('...round every leg, and back to the first', new Set(seen.slice(0, 4)).size === 4 && seen[4] === seen[0], seen.map((e) => e.name).join(', '));
  all = fire(g, spot, 1.5, { ...NONE, lock: true });
  ok('held down, it moves once', of(all, 'relock').length === 1);
  const b4 = g.target, nx = nextPart(g), bear = (e) => Math.atan2(e.x - p.x, e.s - p.s);
  const turnTo = (a, b) => { let t = bear(b) - bear(a); while (t <= 1e-6) t += 2 * Math.PI; return t; };
  ok('the next is the next one round to the right', w.parts.every((e) => e === b4 || turnTo(b4, e) >= turnTo(b4, nx) - EPS));
  press(g);
  // The mech turns to face it: quickly, and not at once.
  const face0 = { ...p.face }; let jump = 0, prev = { ...p.face };
  fire(g, spot, 1, (q, i) => { const c = clamp(p.face.s * prev.s + p.face.x * prev.x, -1, 1); jump = Math.max(jump, Math.acos(c)); prev = { ...p.face }; return { ...NONE, lock: i === 0 }; });
  const look = Math.hypot(g.target.s - p.s, g.target.x - p.x);
  ok('the mech turns to the leg it is locked on, without a jump', jump > 0 && jump <= CFG.WALKER_TURN * DT + 1e-6 && Math.abs((g.target.s - p.s) / look - p.face.s) < 0.02 && face0.s !== p.face.s, `${jump.toFixed(3)} a step`);
  // It goes by itself when the part is destroyed: to the nearest that is left.
  leg = g.target; leg.hp = 1; leg.hp = 0;
  all = fire(g, spot, 0.05, NONE);
  const left = w.parts.filter((e) => e !== leg), near = (e) => Math.hypot(e.s - p.s, e.x - p.x);
  ok('a leg destroyed is one enemy fewer, and the lock goes to the nearest left', g.enemies.length === 3 && g.kills === 1 && left.includes(g.target) && left.every((e) => near(e) >= near(g.target) - 0.5) && of(all, 'relock').length === 1 && of(all, 'stagger').length === 1);
  ok('...and the walker still stands', w.ai === 'stagger' && g.boss === w);
  // Nobody else has parts: the control does nothing there.
  for (const other of [stage, makeStage(1, { arena: 'deck' })]) { const h = createSim(other, { startArena: true }); const t0 = h.target; run(h, 0.3, (q, i) => ({ ...NONE, lock: i % 6 < 3 })); ok(`${other.arena.boss}: the lock has nowhere else to go`, h.target === t0 && t0 === h.boss); }

  // --- The fall: any two legs, at every threat
  for (const level of [0, 12]) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    g = bout({ threat: level }); w = g.boss; watch(g, CFG.WALKER_INTRO + 4 + i);
    w.parts[i].hp = 0; watch(g, 5);
    const stillUp = g.boss === w && w.ai === 'walk' && g.enemies.length === 3;
    w.parts[j].hp = 0;
    let lowest = 99, stretched = 0, through = 0;
    all = watch(g, 12, NONE, () => {
      lowest = Math.min(lowest, under());
      for (const e of w.legs) if (!e.gone) { stretched = Math.max(stretched, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN)); if (A.cover.some((o) => e.foot.s > o.s0 && e.foot.s < o.s1 && e.foot.x > o.x0 && e.foot.x < o.x1)) through++; }
    });
    ok(`threat ${level}: it falls when its ${w.legs[i].name.toLowerCase()} and ${w.legs[j].name.toLowerCase()} legs are gone, and not before`, stillUp && of(all, 'totter').length === 1 && of(all, 'walkerdown').length === 1 && Math.abs(lowest) < 1e-6 && g.kills === 2, `${g.state}, ${lowest.toFixed(1)} up`);
    ok('...its other legs going out from under it', stretched < 1e-6 && through === 0, `${stretched}, ${through} steps in cover`);
    ok('...and the fight goes on: its core shows, the lock is on that, and the two legs left are still there to be hit', g.state === 'play' && g.boss === w && w.ai === 'down' && w.core && g.target === w.core && g.enemies.length === 3 && g.enemies.includes(w.core) && w.parts.length === 3 && w.parts.every((e) => g.enemies.includes(e) && e.hp > 0) && of(all, 'coreopen').length === 1);
  }
  // What is under it is crushed, once, and put out from beneath. Beside it, nothing.
  const fallOn = (f, r, opts = {}, y = STAND) => {
    const h = bout(opts); h.player.hull = 6; h.boss.aiT = 0.01; watch(h, 0.2);
    h.boss.parts[0].hp = 0; watch(h, 0.1); h.boss.parts[3].hp = 0; watch(h, 0.1);
    const warned = h.boss.ai === 'totter' ? h.boss.aiT : 0; let sunk = 0;
    put(h, ...local(h, f, r, y));
    const ev = watch(h, 4, NONE, () => { if (deep((h.boss || h.leaving).hull, h.player) > 0 && (h.boss || h.leaving).ai === 'down') sunk++; });
    return { hull: h.player.hull, ev, warned, sunk, h };
  };
  for (const [f, r] of [[0, 0], [12, 3], [-9, -6], [0, 8]]) {
    const f1 = fallOn(f, r);
    ok(`under the hull as it falls (${f}, ${r}) the mech is crushed, after a warning`, f1.warned > 1 && f1.hull === 6 - CFG.WALKER_CRUSH && of(f1.ev, 'hurt').length === 1 && of(f1.ev, 'hurt')[0].kind === 'crush', `hull ${f1.hull}`);
    ok('...and shoved out from under it', f1.sunk * DT < 0.35 && deep(f1.h.boss.hull, f1.h.player) < 0 && f1.h.player.y >= A.floorY + STAND - EPS, `${(f1.sunk * DT).toFixed(2)} s inside`);
  }
  ok('beside it, it is not', fallOn(0, 34).hull === 6 && fallOn(-40, 0).hull === 6);
  ok('a strong mech\'s energy shield takes it, as it takes any one hit', fallOn(0, 0, { loadout: loadout({ ...baseParts(), armour: 2 }) }).hull === 6);
  ok('threat gives the legs more hit points', bout({ threat: 12 }).boss.parts.every((e) => e.hp > CFG.WALKER_LEG_HP * 1.3 && e.maxHp === e.hp));

  // --- Flailing about, the power going and coming: never out of the plaza, in
  // the cover or stuck in the walker.
  for (const seed of [1, 2, 3, 4, 5]) {
    let a = seed * 104729;
    const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    g = bout({ seed, loadout: loadout({ ...baseParts(), blade: 3 }) }); p = g.player; w = g.boss;
    let held = { ...NONE }, lost = 0, inside = 0, longest = 0, bad = 0;
    for (let i = 0; i < Math.round(100 / DT) && g.state === 'play'; i++) {
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 1.6 - 0.6, dash: r() > 0.6, fire: r() > 0.5, lasers: r() > 0.7, blade: r() > 0.5, lock: r() > 0.7 };
      if (i % 600 === 0 && r() > 0.5) cutPower(g, r() * 6);
      step(g, held, DT);
      g.events.length = 0;
      if (![p.s, p.x, p.y, p.vs, p.vx, p.vy, p.face.s, p.face.x].every(Number.isFinite)) { bad++; break; }
      if (out(p) > A.radius - R + EPS || p.y < A.floorY + STAND - EPS || p.y > A.topY - R + EPS || A.cover.some((o) => p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1 && p.y < o.y1 + STAND - EPS)) lost++;
      inside = deep(w.hull, p) > 0 ? inside + 1 : 0; longest = Math.max(longest, inside);
    }
    ok(`flailing round the plaza (seed ${seed}) stays in it, out of the cover and out of the walker`, lost === 0 && bad === 0 && longest * DT < 0.4, `${lost} steps outside, ${bad} broken, ${(longest * DT).toFixed(2)} s in the hull`);
  }

  // --- The jump, on foot with the power out: the climb's own control
  const onFoot = (x = 0) => { const h = calm(bout()); h.boss.aiT = 1e9; put(h, -150, x, STAND); cutPower(h); watch(h, 0.1); return h; };
  const hop = (input, secs, x) => {
    const h = onFoot(x), q = h.player; let peak = 0, clear = 0;
    const ev = watch(h, secs, input, () => { const feet = q.y - STAND - A.floorY; peak = Math.max(peak, feet); if (feet > CFG.WALKER_RING_HIGH) clear += DT; });
    return { h, q, ev, peak, clear, jumps: of(ev, 'jump').length, lands: of(ev, 'land').length };
  };
  let j = hop((h, i) => ({ ...NONE, y: i < 30 ? 1 : 0 }), 1);
  ok('with the power out the climb is a jump, that comes down again', j.jumps === 1 && j.lands === 1 && j.q.grounded && j.q.hull === 1e9 && of(j.ev, 'takeoff').length === 0, `${j.jumps}, ${j.lands}`);
  ok('...well clear of a ring, for long enough to pass over one', j.peak > CFG.WALKER_RING_HIGH * 2 && j.peak < 7 && j.clear > 0.45, `${j.peak.toFixed(1)} up, clear for ${j.clear.toFixed(2)} s`);
  ok('...once for each press', hop({ ...NONE, y: 1 }, 2.5).jumps === 1);
  ok('...not again in the air', hop((h, i) => ({ ...NONE, y: i % 24 < 12 && i < 60 ? 1 : 0 }), 0.7).jumps === 1);
  ok('a press just before it lands is kept', hop((h, i) => ({ ...NONE, y: i < 12 || (i > 74 && i < 80) ? 1 : 0 }), 1.2).jumps === 2);
  ok('the dive does not jump, nor does leaning on the stick', hop({ ...NONE, y: -1 }, 1).jumps === 0 && hop({ ...NONE, y: 0.4 }, 1).jumps === 0);
  g = calm(bout()); g.boss.aiT = 1e9; put(g, -150, 0, STAND); watch(g, 0.1);
  all = watch(g, 0.5, { ...NONE, y: 1 });
  ok('with its power on it takes off, as ever', of(all, 'jump').length === 0 && of(all, 'takeoff').length === 1 && g.player.y > A.floorY + 15);

  // --- Every step is an attack: the mark, and the ring that runs out from it
  const kindOf = (ev) => of(ev, 'hurt').map((e) => e.kind).join();
  // A walker about to lift a foot, with nothing else on its mind.
  const stepping = (opts) => { const h = calm(bout(opts)); h.boss.ai = 'walk'; h.boss.stepT = 0; h.player.hull = 6; return h; };
  // The mech held at a spot so far from where the first foot will land, until it has; then let go.
  const underFoot = (off, y, input = NONE, secs = 2, each) => {
    const h = stepping(); put(h, -150, 0, 10); watch(h, DT * 2);
    const e = h.boss.parts.find((q) => q.swing >= 0), to = { ...e.to };
    put(h, to.s - A.cs + off, to.x - A.cx, y); h.boss.stepT = 1e9;
    const ev = watch(h, secs, input, each);
    return { h, e, to, ev, kinds: kindOf(ev) };
  };
  {
    const h = stepping(); let marked = [], bad = 0, short = 9; const pend = new Map();
    put(h, -150, 0, 10);
    for (let i = 0; i < Math.round(14 / DT); i++) {
      put(h, -150, 0, 10); h.boss.actT = 1e9; step(h, NONE, DT);
      for (const e of h.boss.parts) if (e.swing >= 0 && !pend.has(e)) pend.set(e, { ...e.to, t: h.t });
      for (const ev of h.events) if (ev.type === 'footfall') { const [e, m] = [...pend].find(([q]) => Math.hypot(q.foot.s - ev.s, q.foot.x - ev.x) < 1e-6); if (Math.hypot(m.s - ev.s, m.x - ev.x) > 1e-6) bad++; short = Math.min(short, h.t - m.t); marked.push(m); pend.delete(e); }
      h.events.length = 0;
    }
    ok('every foot lands on its mark, which is there about a second before it', marked.length >= 8 && bad === 0 && short > 0.9, `${marked.length} steps, ${bad} off, ${short.toFixed(2)} s`);
  }
  let u = underFoot(0, STAND);
  ok('on the mark the mech is crushed, once', u.kinds === 'stamp' && u.h.player.hull === 6 - CFG.WALKER_STAMP_DAMAGE, u.kinds);
  ok('...so it is hovering low over it', underFoot(3, CFG.WALKER_STAMP_HIGH - 1).kinds === 'stamp');
  ok('...and over the top of the foot it is not', underFoot(0, 18).kinds === '');
  u = underFoot(CFG.WALKER_STAMP + 1.5, STAND);
  ok('off the mark it is not, but the ring is there at once', u.kinds === 'ring' && u.h.player.hull === 6 - CFG.WALKER_RING_DAMAGE, u.kinds);
  // From the moment it is lifted there is time to be off the mark, on foot.
  for (const way of [0, 1, 2, 3]) {
    const r = underFoot(0, STAND, (h) => { if (h.player.power) cutPower(h); return { ...NONE, x: [1, -1, 0, 0][way], throttle: [0, 0, 1, -1][way] }; }, 1.01);
    ok('on foot there is time to run off the mark', !r.kinds.includes('stamp'), r.kinds);
  }
  // The ring: at the far side of its reach, over it, behind something, on something.
  const ringAt = (s, x, y, from, input = NONE, dark = false) => {
    const h = calm(bout()); h.boss.aiT = 1e9; h.player.hull = 6; put(h, s, x, y); if (dark) cutPower(h);
    watch(h, 0.3); h.waves.push({ s: A.cs + from[0], x: A.cx + from[1], r: CFG.WALKER_LIMB[2], done: false });
    const ev = watch(h, 1.6, input); return { h, kinds: kindOf(ev), ev };
  };
  ok('a ring catches a mech standing on the paving', ringAt(-100, 40, STAND, [-60, 40]).kinds === 'ring' && ringAt(-100, 40, STAND, [-60, 40], NONE, true).kinds === 'ring');
  ok('...or hovering just over it', ringAt(-100, 40, STAND + CFG.WALKER_RING_HIGH - 0.5, [-60, 40]).kinds === 'ring');
  ok('...but not one flying', ringAt(-100, 40, 9, [-60, 40]).kinds === '');
  ok('...nor one out of its reach', ringAt(-100, 40, STAND, [-100 + CFG.WALKER_RING_REACH + 3, 40]).kinds === '' && ringAt(-100, 40, STAND, [-100 + CFG.WALKER_RING_REACH - 3, 40]).kinds === 'ring');
  ok('...nor one with cover between', ringAt(-5, 24 - 6, STAND, [-5, 50]).kinds === '' && ringAt(132 + 6, -16, STAND, [100, -16]).kinds === '' && ringAt(-5, 33, STAND, [-5, 60]).kinds === 'ring');
  ok('...nor one standing on cover', ringAt(-9, 0, 5 + STAND, [-45, 0]).kinds === '');
  ok('a dash goes through it, as through a shot', ringAt(-100, 40, STAND, [-75, 40], (h) => ({ ...NONE, x: 1, dash: ringDue(h, h.waves[0] || { done: true, s: 0, x: 0 }) < 0.1 })).kinds === '');
  // Jumped on foot: standing, and running every way, at it and away from it.
  for (let turn = 0; turn < 8; turn++) for (const run1 of [0, 1]) {
    const a = turn * Math.PI / 4;
    const r = ringAt(-100, 40, STAND, [-70, 40], (h) => { const q = h.player; return { ...NONE, throttle: run1 * Math.cos(a), x: run1 * Math.sin(a), y: h.waves.some((w1) => ringDue(h, w1) < 0.3) ? 1 : 0 }; }, true);
    ok(`on foot a ring is jumped ${run1 ? `running, ${turn * 45} degrees round` : 'standing'}`, r.kinds === '' && of(r.ev, 'jump').length === 1, `${r.kinds}, ${of(r.ev, 'jump').length} jumps`);
    if (!run1) break;
  }

  // --- The three that come in turn
  // One attack by itself: the walker stands where it is put, its feet still,
  // and the mech is held at a spot of the hull's own until `free` seconds.
  const alone = (kind, at0, { opts, secs = 4, input = NONE, hold = Infinity, dark = false, each, abs = false } = {}) => {
    const h = held(bout(opts)), b = h.boss, ev = [];
    Object.assign(b, { ai: 'walk', stepT: 1e9, actT: 0, turn: CFG.WALKER_ATTACKS.indexOf(kind) });
    h.player.hull = 6;
    const spot1 = abs ? at0 : local(h, ...at0);
    put(h, ...spot1); if (dark) cutPower(h);
    let t = 0, only = 0;
    for (let i = 0; i < Math.round(secs / DT) && h.state === 'play'; i++) {
      if (t < hold) put(h, ...spot1);
      step(h, typeof input === 'function' ? input(h, t) : input, DT); t += DT;
      for (const e of h.events) { ev.push({ ...e, t }); if (e.type === 'windup' && only++) { b.actT = 1e9; b.act = 'rest'; h.beam = h.pulse = null; ev.pop(); } }
      if (each) each(h, t);
      h.events.length = 0;
    }
    return { h, b, ev, kinds: kindOf(ev), at: (type) => { const e = ev.find((q) => q.type === type); return e ? e.t : NaN; } };
  };
  const attacksOf = (opts, secs) => { const h = held(bout(opts)), ev = []; watch(h, secs, NONE, (q) => { put(q, -150, 0, 10); q.eShots.length = 0; for (const e of q.events) ev.push({ ...e, t: q.t }); }); return ev; };
  for (const level of [0, 12]) {
    const ev = attacksOf({ threat: level }, 60), ups = of(ev, 'windup'), gaps = ups.slice(1).map((e, i) => e.t - ups[i].t - e.time);
    const order = ups.map((e) => e.attack);
    ok(`threat ${level}: its attacks come in turn, each with its warning`, ups.length > 8 && order.every((k, i) => k === CFG.WALKER_ATTACKS[i % CFG.WALKER_ATTACKS.length]) && ups.every((e) => e.time === CFG.WALKER_WINDUP[e.attack]), order.join(' '));
    const first = { volley: 'efire', sweep: 'beam', pulse: 'pulse' };
    ok(`threat ${level}: ...and none comes before its warning is up`, ups.slice(0, -1).every((e) => { const f = ev.find((q) => q.t > e.t && q.type === first[e.attack]); return f && f.t - e.t >= CFG.WALKER_WINDUP[e.attack] - DT * 1.5; }) && ['efire', 'beam', 'pulse'].every((k) => of(ev, k).every((q) => { const e = ups.filter((z) => z.t < q.t).pop(); return e && first[e.attack] === k; })));
  }
  const spans = (level) => { const ev = attacksOf({ threat: level }, 90), ups = of(ev, 'windup'); return ups.length; };
  ok('threat shortens its rests', spans(12) > spans(0), `${spans(12)} attacks against ${spans(0)}`);
  ok('the pulse has the longest warning, and the sweep stands still before it is fired', CFG.WALKER_WINDUP.pulse > 2 * CFG.WALKER_WINDUP.sweep - 1e-9 && CFG.WALKER_WINDUP.sweep > CFG.WALKER_WINDUP.volley && CFG.WALKER_SWEEP_LOCK >= CFG.BEAM_LOCK);

  // The volley.
  for (const [level, side] of [[0, 1], [0, -1], [9, 1]]) {
    const r = alone('volley', [5, 70 * side, 12], { opts: { threat: level }, secs: 3.5 }), shots = of(r.ev, 'efire'), n = CFG.WALKER_VOLLEY + Math.floor(level / CFG.THREAT_BOSS_VOLLEY);
    ok(`threat ${level}: a volley of ${n}, from the side the mech is on`, shots.length === n && r.b.side === side && shots.every((e) => ((e.x - r.b.hull.x) * r.b.hull.hs - (e.s - r.b.hull.s) * r.b.hull.hx) * side > 12), `${shots.length}, side ${r.b.side}`);
  }
  // Standing still one of every two hits or goes close; flying straight on, the other.
  const aimedAt = (vx) => { const miss = []; const h = bout(), b = h.boss; Object.assign(b, { ai: 'walk', stepT: 1e9, actT: 0, turn: 0 }); put(h, ...local(h, vx ? -65 : 0, 45, 14)); const dir = [b.hull.hs, b.hull.hx];
    watch(h, 2.6, NONE, (q) => { const m = q.player; m.vs = dir[0] * vx; m.vx = dir[1] * vx; m.vy = 0; m.y = A.floorY + 14; for (const sh of q.eShots) { sh.near = Math.min(sh.near ?? 99, dist(sh, m)); if (!miss.includes(sh)) miss.push(sh); } }); return miss.filter((sh) => sh.near < 2).length; };
  ok('its shots are led and not, in turn: some find a mech that keeps still, and some one that does not', aimedAt(0) >= 3 && aimedAt(40) >= 2, `${aimedAt(0)}, ${aimedAt(40)}`);
  {
    let steepest = 0, n = 0;
    for (const spot2 of [[0, 60, 10], [10, 40, 4], [0, 30, 25], [-20, 35, 3], [30, 30, 3], [0, 26, 30]]) {
      alone('volley', spot2, { secs: 2.2, hold: 0.7, input: { ...NONE, throttle: 1 }, each: (h) => { for (const sh of h.eShots) { n++; steepest = Math.max(steepest, -Math.atan2(sh.vy, Math.hypot(sh.vs, sh.vx))); } } });
    }
    ok('the guns never fire steeply down', n > 100 && steepest <= CFG.WALKER_GUN_DOWN + 1e-9 && steepest > CFG.WALKER_GUN_DOWN - 0.2, `${steepest.toFixed(2)} of ${CFG.WALKER_GUN_DOWN}`);
  }
  for (const spot2 of [[0, 0, 8], [-10, 6, 3], [12, 14, 4]]) ok('close in under them, or beneath the hull, it sweeps instead', of(alone('volley', spot2, { secs: 0.5 }).ev, 'windup')[0].attack === 'sweep');
  {
    const r = alone('volley', [-15, 0, STAND], { abs: true, secs: 3.5 });
    ok('a volley is stopped by cover', r.kinds === '' && of(r.ev, 'efire').length === CFG.WALKER_VOLLEY && alone('volley', [25, 0, STAND], { abs: true, secs: 3.5 }).kinds === 'shot', r.kinds);
  }

  // The sweep: its line, its lock, and the way off it.
  {
    let turned = 0, moved = 0, was1 = null, reach0 = -99, reach1 = 99, off1 = 0;
    const r = alone('sweep', [60, 20, 10], { secs: SW + CFG.WALKER_SWEEP_TIME + 0.2, hold: LK, input: { ...NONE, x: 1 }, each: (h) => {
      const b = h.beam; if (!b || b.state === 'aim') return;
      if (was1) { turned = Math.max(turned, Math.abs(b.hs - was1.hs) + Math.abs(b.hx - was1.hx), Math.abs(b.far - was1.far)); moved = Math.max(moved, Math.hypot(b.s - was1.s, b.x - was1.x)); } else was1 = { ...b };
      if (b.state !== 'fire') return;
      const end = { s: b.s + b.ds * b.len, x: b.x + b.dx * b.len }, on = (end.s - b.s) * b.hs + (end.x - b.x) * b.hx;
      off1 = Math.max(off1, Math.abs((end.x - b.x) * b.hs - (end.s - b.s) * b.hx)); reach0 = Math.max(reach0, on); reach1 = Math.min(reach1, on);
    } });
    ok('the sweep is marked, locks, and is fired', Math.abs(r.at('beamlock') - r.at('windup') - LK) < 2 * DT && Math.abs(r.at('beam') - r.at('windup') - SW) < 2 * DT);
    ok('...down the very line that was marked, from far out to behind the turret', turned < 1e-9 && moved < 1e-9 && off1 < 1e-6 && reach0 > CFG.WALKER_SWEEP_FAR - 3 && reach1 < -CFG.WALKER_SWEEP_UNDER + 1.5, `turned ${turned}, ${reach0.toFixed(0)} to ${reach1.toFixed(0)}`);
    ok('...and nothing is left of it after', r.h.beam === null);
  }
  for (const spot2 of [[60, 10, STAND], [35, -8, STAND], [16, 1, STAND], [-2, 0, STAND], [0, 8, 9], [10, 60, STAND], [50, 10, 14], [-50, 15, 6]]) {
    const still = alone('sweep', spot2, { secs: SW + 1.4 });
    ok(`on its line the beam finds the mech, wherever that is (${spot2})`, still.kinds === 'beam' && still.h.player.hull === 6 - CFG.WALKER_SWEEP_DAMAGE, still.kinds);
    // The power out, so on foot; it goes square to the line, when that has locked and a quarter of a second more.
    if (spot2[2] !== STAND) continue;
    const ran = alone('sweep', spot2, { secs: SW + 1.4, hold: LK + 0.25, dark: true, input: (h) => { const b = h.beam, q = h.player; if (!b) return NONE; const way = offSweep(b, q) >= 0 ? 1 : -1, s = -b.hx * way, x = b.hs * way; return { ...NONE, throttle: s * q.face.s + x * q.face.x, x: x * q.face.s - s * q.face.x }; } });
    ok('...and there is time to run off it after it locks, on foot', ran.kinds === '', ran.kinds);
  }
  ok('...but for one flying high over it', alone('sweep', [40, 10, 45], { secs: SW + 1.4 }).kinds === '');
  {
    // Every piece low enough to hide behind: just past it from the turret the beam misses, and beside it does not.
    let hid = 0, n = 0;
    for (const o of A.cover.filter((q) => q.name !== 'column')) {
      const h0 = bout(), b = onHull(h0.boss.hull, CFG.WALKER_CHIN), cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 0.3;
      n++; if (alone('sweep', [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND], { abs: true, secs: SW + 1.4 }).kinds === '') hid++;
    }
    ok('cover stops the sweep, for a mech close behind it', hid === n, `${hid} of ${n}`);
  }

  // The pulse.
  const PU = CFG.WALKER_WINDUP.pulse;
  for (const [f, r0, y, why] of [[40, 30, STAND, 'on the paving'], [40, 30, 60, 'high in the air'], [2, 0, 8, 'under the hull'], [0, 0, CFG.WALKER_STANDS + 2 * CFG.WALKER_HULL[2] + STAND, 'on its back']]) {
    const r = alone('pulse', [f, r0, y], { secs: PU + 1, hold: PU + 0.7 });
    const due = r.at('windup') + PU + Math.hypot(f, r0) / CFG.WALKER_PULSE_SPEED;
    ok(`a pulse puts the mech's power out ${why}, and does nothing else to it`, of(r.ev, 'powerout').length === 1 && Math.abs(r.at('powerout') - due) < 0.05 && r.kinds === '' && !r.h.player.power && r.h.player.powerT > CFG.POWER_OUT - 1.1, `${of(r.ev, 'powerout').length} at ${r.at('powerout')}, due ${due.toFixed(2)}`);
  }
  ok('...dashing or not, and just hit or not', of(alone('pulse', [40, 30, 20], { secs: PU + 1, each: (h) => { h.player.dashInv = 1; h.player.inv = 1; } }).ev, 'powerout').length === 1);
  {
    const r = alone('pulse', [40, 30, STAND], { secs: PU + CFG.POWER_OUT + 1, dark: false, hold: PU + 0.7 });
    ok('...for about five seconds', Math.abs(r.at('powerback') - r.at('powerout') - CFG.POWER_OUT) < 0.05);
    let after1 = 0; const far1 = alone('pulse', [0, 0, 0], { secs: PU + 4, each: (h) => { if (h.pulse && h.pulse.out) after1 = Math.max(after1, h.pulse.r); } });
    ok('...and it goes to every wall, and is gone', after1 > A.radius + CFG.WALKER_CIRCUIT && far1.h.pulse === null);
  }
  {
    // All round the plaza: from anywhere in the open there is cover that can be
    // reached in time, at flight's pace and with half a second to think.
    let worst = 99, places = 0, few = 1e9;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6, q = { s: A.cs + Math.cos(a) * CFG.WALKER_CIRCUIT, x: A.cx + Math.sin(a) * CFG.WALKER_CIRCUIT }, hide = [];
      for (let s = -156; s <= 156; s += 3) for (let x = -156; x <= 156; x += 3) {
        const m = { s: A.cs + s, x: A.cx + x, y: A.floorY + STAND };
        if (Math.hypot(s, x) < 156 && !A.cover.some((o) => m.s > o.s0 - R && m.s < o.s1 + R && m.x > o.x0 - R && m.x < o.x1 + R) && sheltered(g, q, m)) hide.push(m);
      }
      few = Math.min(few, hide.length);
      for (let s = -150; s <= 150; s += 25) for (let x = -150; x <= 150; x += 25) if (Math.hypot(s, x) < 156) {
        places++;
        // Time left over when it gets there, at the best of them, before the ring does.
        let spare = -99;
        for (const m of hide) spare = Math.max(spare, PU + Math.hypot(m.s - q.s, m.x - q.x) / CFG.WALKER_PULSE_SPEED - Math.hypot(m.s - A.cs - s, m.x - A.cx - x) / CFG.ARENA_SPEED - 0.2);
        worst = Math.min(worst, spare);
      }
    }
    ok('from anywhere in the plaza there is cover from the pulse within reach of its warning', worst > 0.5 && few > 100, `${worst.toFixed(2)} s to spare at worst, of ${places} places`);
    // ...and what says it is cover is right: hidden there, it passes by.
    let passed1 = 0, n = 0;
    for (const o of A.cover.filter((q) => q.name !== 'column')) {
      const h0 = bout(), b = h0.boss, cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 3;
      const at1 = [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND];
      if (Math.hypot(at1[0], at1[1]) > A.radius - 2) continue;
      n++; const r = alone('pulse', at1, { abs: true, secs: PU + 2.2, each: (h, t) => { if (h.pulse && !h.pulse.done && !warning(h).safe) n += 100; } });
      if (of(r.ev, 'pulsepass').length === 1 && of(r.ev, 'powerout').length === 0 && r.h.player.power) passed1++;
    }
    ok('behind cover it passes the mech by', passed1 === n && n >= 7, `${passed1} of ${n}`);
    ok('...and not over the top of it', of(alone('pulse', [-5 + 0, 24 - 6, 20], { abs: true, secs: PU + 2 }).ev, 'powerout').length === 1);
  }
  // A leg lost takes with it whatever was being prepared.
  for (const kind of ['volley', 'sweep', 'pulse']) {
    const r = alone(kind, [60, 60, 12], { secs: 3, each: (h, t) => { if (t > 0.5 && t < 0.5 + DT * 1.5) h.boss.parts[1].hp = 0; } });
    ok(`a leg lost breaks off its ${kind}`, of(r.ev, 'stagger').length === 1 && !['efire', 'beam', 'pulse'].some((k) => of(r.ev, k).length) && r.h.beam === null && r.h.pulse === null);
  }
  {
    // ...and from the second going until it is down there is nothing more.
    const h = bout(); Object.assign(h.boss, { ai: 'walk', actT: 0, turn: 1 }); watch(h, 1.2); h.waves.push({ s: A.cs, x: A.cx, r: 5, done: false });
    h.boss.parts[0].hp = 0; h.boss.parts[1].hp = 0; const ev = []; for (let i = 0; i < 1200 && h.boss.ai !== 'down'; i++) ev.push(...watch(h, DT)); ev.push(...watch(h, CFG.WALKER_DOWN - 0.1));
    ok('while it comes down it attacks no more, and leaves nothing behind', h.boss.ai === 'down' && h.beam === null && h.pulse === null && h.waves.length === 0 && h.eShots.length === 0 && !['windup', 'beam', 'pulse', 'efire'].some((k) => of(ev, k).length));
  }
  // What the HUD is told.
  {
    const says = (kind, at1, t0, abs) => { let w1; alone(kind, at1, { secs: t0 + DT, abs, each: (h) => { w1 = warning(h); } }); return w1; };
    const p1 = says('pulse', [40, 30, 10], 1), s1 = says('sweep', [60, 10, 10], 1.2), v1 = says('volley', [0, 70, 10], 0.5);
    ok('the HUD is told of a pulse and a sweep, when, and that it is in the way', p1.what === 'pulse' && !p1.safe && Math.abs(p1.t - (PU - 1 + 50 / CFG.WALKER_PULSE_SPEED)) < 0.06 && s1.what === 'sweep' && !s1.safe && Math.abs(s1.t - 0.4) < 0.05 && v1 === null, JSON.stringify([p1, s1, v1]));
    let foot = null; underFoot(1, STAND, NONE, 0.5, (h) => { foot = warning(h); });
    ok('...and of a foot coming down on it', foot && foot.what === 'foot' && foot.t > 0.2 && foot.t < 0.6, JSON.stringify(foot));
  }
}
