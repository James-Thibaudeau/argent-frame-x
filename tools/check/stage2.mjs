// stage2.mjs — the check's rules for stage 2, and the test pilot's run of it.

import { CFG } from '../../src/config.js';
import { makeRail, makeFrame } from '../../src/rail.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step, gapHalfWidth, gapHalfHeight, gapMidY, inObstacle, underBarrage } from '../../src/sim.js';
import { clearLine } from '../../src/lasers.js';
import { pilot } from '../../src/pilot.js';
import { baseParts, loadout, SLOTS, threat, topMark } from '../../src/parts.js';
import { ok, run, DT, NONE, stage } from './kit.mjs';

// --- Stage 2: Ilmara Coast -----------------------------------------------------
// Its sea is flat, a tree is felled across the trunk run, and the carrier's
// guns lay a barrage across the open water.
{
  const coast = makeStage(2), track = makeRail(coast.railPoints, 2, coast.arena.entryS), w = [0, 0, 0];
  const floorAt = (s) => track.toWorld(s, 0, -(coast.tubeHH(s) + 1.5), w)[1];      // 1.5: FLOOR_MARGIN in stage.js
  const sec = (name) => coast.sections.find((q) => q.name === name);
  ok('stage 2 is the coast, and ends on the carrier\'s deck with the rival', coast.name === 'Ilmara Coast' && coast.look === 'coast' && coast.arena.look === 'deck'
    && coast.arena.boss === 'rival' && coast.arena.shape === 'dome' && coast.trial === false && makeStage(1).look === 'station');
  ok('every section of it says what it looks like', coast.sections.every((q) => typeof q.look === 'string'));
  ok('it is about a quarter longer than stage 1', coast.length > stage.length * 1.15 && coast.length < stage.length * 1.35, `${coast.length} against ${stage.length}`);

  // The scenery's sea is one flat sheet, so over the water the tube's floor must lie on it.
  let off = 0, sand = [Infinity, -Infinity], top = Infinity;
  for (let s = sec('Open water').from + 120; s < sec('Carrier stern').from - 120; s += 10) off = Math.max(off, Math.abs(floorAt(s) - coast.sea));
  for (let s = sec('Beach').from + 220; s < sec('Open water').from - 160; s += 10) { sand[0] = Math.min(sand[0], floorAt(s)); sand[1] = Math.max(sand[1], floorAt(s)); }
  for (let s = 0; s < 600; s += 10) top = Math.min(top, floorAt(s));
  ok('over the sea the tube\'s floor is the water, and flat', off < 0.3, `off by ${off.toFixed(2)}`);
  ok('the beach is level, just above the water', sand[0] > coast.sea + 0.2 && sand[1] < coast.sea + 1.2 && sand[1] - sand[0] < 0.3, `${sand.map((v) => v.toFixed(2))}`);
  ok('the canopy is high over the forest floor', top - floorAt(2000) > 40 && floorAt(2000) > coast.sea + 2, `${top.toFixed(1)} over ${floorAt(2000).toFixed(1)}`);
  // The deck art puts the sea 16 below the plating.
  ok('the path climbs to the deck: the plating stands 16 over the sea', Math.abs(track.toWorld(coast.arena.entryS, 0, coast.arena.floorY, w)[1] - 16 - coast.sea) < 0.4, `${w[1].toFixed(2)}`);
  // Along the beach the sea is on the right, and at the end the path heads out
  // over it: it has turned right between the two.
  const fa = makeFrame(), fb = makeFrame();
  track.frame(sec('Beach').from + 700, fa); track.frame(sec('The wake').from, fb);
  ok('the path turns right off the beach and out to sea', fa.r[0] * fb.t[0] + fa.r[2] * fb.t[2] > 0.6, `${(fa.r[0] * fb.t[0] + fa.r[2] * fb.t[2]).toFixed(2)}`);

  // --- The felled tree: a closing gate whose roof comes down ---
  const tree = coast.obstacles.find((o) => o.closing), door = stage.obstacles.find((o) => o.closing);
  ok('the trunk run has a tree felled across it', !!tree && tree.closing.drop === true && tree.look === 'tree' && coast.sectionIndex(tree.s0) === 1);
  {
    const half = { ...tree, closing: { ...tree.closing, k: 0.5 } }, shut = { ...tree, closing: { ...tree.closing, k: 1 } }, open = { ...tree, closing: { ...tree.closing, k: 0 } };
    const floor = (o) => gapMidY(o) - gapHalfHeight(o);
    ok('as it falls the gap\'s roof comes down and its floor and sides stay', gapHalfHeight(half) === tree.gh / 2 && gapHalfHeight(shut) === 0 && gapHalfHeight(open) === tree.gh
      && Math.abs(floor(half) - floor(open)) < 1e-9 && Math.abs(floor(shut) - floor(open)) < 1e-9 && gapHalfWidth(half) === tree.gw && gapHalfWidth(shut) === tree.gw);
    ok('...so it is flown under: low gets through where high does not', !inObstacle(half, tree.s0 + 1, 0, floor(half) + 3, 0.9) && inObstacle(half, tree.s0 + 1, 0, floor(half) + tree.gh + 2, 0.9));
    const slid = { ...door, closing: { ...door.closing, k: 0.5 } };
    ok('a door that slides still closes from the sides', gapHalfWidth(slid) === door.gw / 2 && gapHalfHeight(slid) === door.gh && gapMidY(slid) === door.gy);
    const under = { s: tree.s0 - 20, x: 0, y: floor(half) + 2 }, over = { s: tree.s0 - 20, x: 0, y: floor(half) + tree.gh + 3 };
    ok('a lock needs a line under the falling trunk', clearLine([half], under, { ...under, s: tree.s1 + 20 }, gapHalfWidth) && !clearLine([half], over, { ...over, s: tree.s1 + 20 }, gapHalfWidth));
  }
  const attempt = (setting, boost = false) => {
    const sim = createSim(coast, { noEnemies: true, startS: tree.closing.trigger - 5 });
    sim.player.hull = 100;
    sim.player.throttle = sim.player.mult = setting;
    let room = -1;
    run(sim, 40, (s) => {
      if (room < 0 && s.player.s >= tree.s0) room = 2 * gapHalfHeight(s.obstacles.find((o) => o.closing));
      // Down on the deck, where the way under lasts longest.
      return s.player.s > tree.s1 + 20 ? (s.state = 'clear', NONE) : { ...NONE, y: -1, dash: boost };
    });
    return { lost: 100 - sim.player.hull, room };
  };
  const fast = attempt(CFG.THROTTLE_MAX), cruise = attempt(1), partial = attempt(1.3), boosted = attempt(1.2, true);
  ok('flat out gets under the tree', fast.lost === 0, `lost ${fast.lost}, room ${fast.room.toFixed(2)}`);
  ok('flat out gets under it with room to spare', fast.room > 2 * CFG.PLAYER_RADIUS + 3, `room ${fast.room.toFixed(2)}`);
  ok('a 1.3 setting just gets under', partial.lost === 0 && partial.room < fast.room, `lost ${partial.lost}, room ${partial.room.toFixed(2)}`);
  ok('cruising does not', cruise.lost === 2, `lost ${cruise.lost}`);
  ok('a boost rescues a slightly slow run at the tree', boosted.lost === 0, `lost ${boosted.lost}, room ${boosted.room.toFixed(2)}`);
  console.log(`felled tree: room under it flat out ${fast.room.toFixed(1)}, at 1.3 ${partial.room.toFixed(1)}, boosted from 1.2 ${boosted.room.toFixed(1)}`);

  // --- The barrage ---
  const B = coast.barrages, sea = sec('Open water'), wake = sec('The wake');
  ok('stage 1 has no barrage, and the coast\'s is all over open water', stage.barrages.length === 0 && B.length >= 5
    && B.every((q) => q.at > sea.from + 300 && q.at + CFG.BASE_SPEED * CFG.THROTTLE_MAX * CFG.BARRAGE_FUSE + CFG.BARRAGE_BRACKET[1] < wake.from + 80));
  const kinds = B.map((q) => (q.pair ? 'pair' : q.gap ? 'gap' : 'full'));
  ok('the first lines leave a side clear, then they span the tube, and the last are pairs', kinds[0] === 'gap' && kinds.at(-1) === 'pair'
    && kinds.indexOf('full') > kinds.indexOf('gap') && kinds.indexOf('pair') > kinds.lastIndexOf('full') && kinds.indexOf('pair') > kinds.lastIndexOf('gap'), kinds.join(' '));
  ok('lines come one at a time, with room to get the speed back between', B.every((q, i) => i === 0 || q.at - B[i - 1].at > 200));

  // One line, met at a throttle setting, and what is done about it once it shows.
  const meet = (which, setting, act, x = 0) => {
    const q = B[which], sim = createSim(coast, { noEnemies: true, startS: q.at - 30 });
    const p = sim.player;
    p.hull = 100; p.throttle = p.mult = setting; p.x = p.px = x;
    let laid = null, aimed = 0, landed = null, miss = Infinity;
    for (let i = 0; i < 8 * 120 && !(landed && !sim.barrages.length); i++) {
      step(sim, sim.barrages.length || landed ? act(sim) : NONE, DT);
      for (const e of sim.events) {
        if (e.type === 'barrage') { laid = sim.barrages.map((b) => ({ ...b })); aimed = e.s - (p.s + p.speed * CFG.BARRAGE_FUSE); }
        if (e.type === 'shells') { landed = { t: sim.t }; miss = Math.min(miss, Math.abs(p.s - e.s)); }
      }
      sim.events.length = 0;
    }
    return { sim, laid, aimed, landed, miss, lost: 100 - p.hull };
  };
  const hold = () => NONE, floorIt = () => ({ ...NONE, throttle: 1 }), brake = () => ({ ...NONE, throttle: -1 }), boostIt = () => ({ ...NONE, dash: true });
  const full = kinds.indexOf('full'), gap = kinds.indexOf('gap'), pair = kinds.indexOf('pair');
  for (const setting of [CFG.THROTTLE_MIN, 1, 1.3, CFG.THROTTLE_MAX]) {
    const r = meet(full, setting, hold);
    ok(`a line is aimed at where the mech will be, at throttle ${setting}`, r.laid && r.laid.length === 1 && Math.abs(r.aimed) < 1 && r.miss < 1, `aimed ${r.aimed.toFixed(2)} off, landed ${r.miss.toFixed(2)} away`);
    ok(`...so holding the throttle flies into it, at ${setting}`, r.lost === CFG.BARRAGE_DAMAGE, `lost ${r.lost}`);
  }
  const line = meet(full, 1, hold).laid[0];
  ok('a line gives its warning, spans the tube, and is gone a moment after it lands', Math.abs(line.t - CFG.BARRAGE_FUSE) < 2 * DT && line.x0 < -coast.tubeHW(line.s) && line.x1 > coast.tubeHW(line.s)
    && meet(full, 1, hold).sim.barrages.length === 0);
  const sped = meet(full, 1, floorIt), braked = meet(full, 1, brake), touch = (v) => { let n = 0; return () => (n++ < 0.25 / DT ? { ...NONE, throttle: v } : NONE); };
  const eased = meet(full, 1, touch(-1)), nudged = meet(full, 1, touch(0.5));
  ok('opening the throttle gets past before it lands', sped.lost === 0 && sped.sim.player.s > line.s, `lost ${sped.lost}, ${sped.miss.toFixed(1)} clear`);
  ok('braking lets it land ahead, and its water is down before the mech arrives', braked.lost === 0 && braked.miss > CFG.BARRAGE_DEPTH, `lost ${braked.lost}, ${braked.miss.toFixed(1)} short`);
  ok('a touch on the brake is not enough: the water is still standing', eased.lost > 0, `lost ${eased.lost}, ${eased.miss.toFixed(1)} short`);
  ok('nor is a nudge on the throttle', nudged.lost === CFG.BARRAGE_DAMAGE, `lost ${nudged.lost}, ${nudged.miss.toFixed(1)} on`);
  ok('from flat out there is still the brake, and a boost', meet(full, CFG.THROTTLE_MAX, brake).lost === 0 && meet(full, CFG.THROTTLE_MAX, boostIt).lost === 0);
  ok('from the slowest setting there is still the throttle', meet(full, CFG.THROTTLE_MIN, floorIt).lost === 0);
  // The water: a mech that stops short of the line by less than it travels while the water stands.
  {
    const q = B[full], sim = createSim(coast, { noEnemies: true, startS: q.at - 30 });
    sim.player.hull = 100;
    run(sim, 0.6, NONE);
    const b = sim.barrages[0];
    b.s = sim.player.s + sim.player.speed * b.t + CFG.BARRAGE_DEPTH + 1;       // it will land just ahead
    let slowed = false;
    run(sim, b.t + CFG.BARRAGE_WALL + 0.2, (s) => { slowed = slowed || s.player.mult < 0.7; return NONE; });
    ok('flying into the water where shells have just landed is a crash', sim.player.hull === 99 && slowed && sim.barrages.length === 0, `hull ${sim.player.hull}`);
  }
  // A line with a gap.
  const side = B[gap].gap, wide = meet(gap, 1, hold).laid[0], hw = coast.tubeHW(wide.s);
  ok('a line with a gap leaves one side of the tube clear', (side > 0 ? wide.x1 < hw - CFG.PLAYER_RADIUS - 6 && wide.x0 < -hw : wide.x0 > -hw + CFG.PLAYER_RADIUS + 6 && wide.x1 > hw)
    && underBarrage(wide, wide.s, 0) && !underBarrage(wide, wide.s, side * (hw - 2)) && !underBarrage(wide, wide.s + CFG.BARRAGE_DEPTH + 1, 0));
  ok('holding speed in the gap is safe, and on the other side is not', meet(gap, 1, hold, side * (hw - 3)).lost === 0 && meet(gap, 1, hold, -side * (hw - 3)).lost === CFG.BARRAGE_DAMAGE);
  ok('the gap can be reached from the middle of the tube in the time given', meet(gap, 1, () => ({ ...NONE, x: side })).lost === 0);
  // A pair.
  const two = meet(pair, 1, hold);
  ok('a pair brackets where the mech will be', two.laid.length === 2 && two.laid[0].s < two.laid[1].s && two.laid.every((b) => b.x0 < -coast.tubeHW(b.s) && b.x1 > coast.tubeHW(b.s))
    && two.laid[0].s + CFG.BARRAGE_DEPTH < two.laid[1].s - CFG.BARRAGE_DEPTH - 20);
  ok('against a pair, holding speed is safe at any setting', [CFG.THROTTLE_MIN, 1, 1.3, CFG.THROTTLE_MAX].every((v) => meet(pair, v, hold).lost === 0));
  ok('...and changing it is not: the throttle flies into the far line, the brake into the near one', meet(pair, 1, floorIt).lost > 0 && meet(pair, 1, brake).lost > 0,
    `lost ${meet(pair, 1, floorIt).lost} and ${meet(pair, 1, brake).lost}`);
  ok('the barrage does not wait on the enemies', meet(full, 1, hold).sim.noEnemies === true);
  const once = meet(pair, 1.2, floorIt), twice = meet(pair, 1.2, floorIt);
  ok('a barrage is the same every time', once.lost === twice.lost && once.sim.player.s === twice.sim.player.s && once.miss === twice.miss);

  // --- What threat adds to it ---
  // Every salvo of the open water at a threat, with the throttle left alone.
  const level = threat(2, baseParts()), worst = threat(2, Object.fromEntries(SLOTS.map((s) => [s.id, topMark(s.id)])));
  const salvos = (at, enemies = false) => {
    const sim = createSim(coast, { noEnemies: !enemies, startS: B[0].at - 30, threat: at }), p = sim.player, laid = [], trail = [], met = new Map();
    let most = 0;
    while (p.s < wake.from + 100) {
      p.hull = 1e9; p.x = 0;
      step(sim, NONE, DT);
      if (sim.events.some((e) => e.type === 'barrage')) laid.push({ t: sim.t, s: p.s, lines: sim.barrages.filter((b) => b.t > CFG.BARRAGE_FUSE - 1.5 * DT).map((b) => ({ ...b, clear: 2 * coast.tubeHW(p.s) + 6 - (b.x1 - b.x0) })) });
      most = Math.max(most, sim.barrages.length);
      for (const e of sim.enemies) met.set(e.id, `${e.type} ${e.variant || ''}`);
      trail.push(p.s, sim.barrages.length, sim.events.length);
      sim.events.length = 0;
    }
    return { laid, most, second: laid.filter((q) => q.lines[0].id < 0), trail: trail.join(), met: JSON.stringify([...met]) };
  };
  const by = Array.from({ length: worst + 4 }, (_, i) => salvos(i)), plain = by[level], most = by[worst], peak = level + CFG.BARRAGE_THREAT_MAX;
  ok('with a new mech\'s threat the barrage is the stage\'s own lines and nothing else', plain.laid.length === B.length && plain.second.length === 0
    && plain.laid.every((q, i) => q.s - B[i].at >= 0 && q.s - B[i].at < 1 && q.lines.length === (B[i].pair ? 2 : 1) && q.lines.every((b) => Math.abs(b.clear - (B[i].gap ? 15 : 0)) < 0.01)), plain.laid.flatMap((q) => q.lines.map((b) => b.clear.toFixed(3))).join(' '));
  ok('...each where it always was', plain.laid.flatMap((q) => q.lines.map((b) => Math.round(b.s - q.s))).join() === '120,120,120,120,120,80,184,80,184', plain.laid.flatMap((q) => q.lines.map((b) => Math.round(b.s - q.s))).join());
  ok('...and is no less with less', by.slice(0, level).every((q) => q.trail === plain.trail && JSON.stringify(q.laid) === JSON.stringify(plain.laid)));
  ok('with threat the guns fire again after some lines, one more for every few points', by.every((q, i) => q.second.length === Math.min(2, Math.floor(Math.max(0, i - level) / CFG.BARRAGE_THREAT_AGAIN))) && most.second.length === 2, by.map((q) => q.second.length).join(' '));
  const width = by.map((q) => Math.min(...q.laid.flatMap((r) => r.lines).map((b) => +b.clear.toFixed(2)).filter((v) => v > 0)));
  ok('...and a gap is narrower, a little for every point', width.every((v, i) => i === 0 || (i > level && i <= peak ? v < width[i - 1] : v === width[i - 1])) && width[worst] > 10, width.join(' '));
  ok('it stops growing, at a threat the shop goes past', peak < worst && by.slice(peak).every((q) => JSON.stringify(q.laid) === JSON.stringify(by[peak].laid)) && JSON.stringify(by[peak - 1].laid) !== JSON.stringify(by[peak].laid));
  ok('no threat shortens the warning, or the time the water stands', by.every((q) => q.laid.every((r) => r.lines.every((b) => Math.abs(b.t - CFG.BARRAGE_FUSE) < 2 * DT))) && CFG.BARRAGE_FUSE === 2 && CFG.BARRAGE_WALL === 0.6);
  ok('the guns fire again only once the shells of the first have landed', CFG.BARRAGE_AGAIN > CFG.BARRAGE_FUSE);
  ok('after a line with a gap the second leaves the other side clear', most.second[0].lines[0].x0 === -33 && most.laid[1].lines[0].x1 === 33 && most.second[0].lines[0].x1 === -most.laid[1].lines[0].x0, JSON.stringify(most.second[0].lines));
  ok('there are never more lines at once than the four there are marks for', by.every((q) => q.most <= 4), by.map((q) => q.most).join(' '));
  {
    // What else the seed decides, with the growth and without it.
    const grown = salvos(worst, true), max = CFG.BARRAGE_THREAT_MAX;
    CFG.BARRAGE_THREAT_MAX = 0;
    const flat = salvos(worst, true);
    CFG.BARRAGE_THREAT_MAX = max;
    ok('the growth changes nothing about the enemies that come', grown.second.length === 2 && flat.second.length === 0 && grown.met === flat.met && grown.met.includes('elite'));
  }
  const flak = makeStage(6);
  ok('only stage 2\'s barrage grows', flak.barrages.length > 0 && flak.barrages.every((q) => !q.narrows && !q.again));

  // There is a way out of it at every threat, worked out and not flown, and
  // with the throttle alone: in the middle of the tube, where every line
  // reaches, so a gap to move over to is one way more.
  const LEVER = [0, 1, -1].map((v) => ({ ...NONE, throttle: v }));
  // One: a line by itself, whatever the throttle and the speed are when it is
  // laid (after a boost, or a crash): opening or braking is out of it, begun
  // 0.3 s after it shows.
  {
    const caught = [];
    for (let th = CFG.THROTTLE_MIN; th < CFG.THROTTLE_MAX + 0.01; th += 0.1) for (let m = CFG.THROTTLE_MIN; m < CFG.THROTTLE_MAX + CFG.BOOST_ADD + 0.01; m += 0.1) {
      const out = LEVER.some((a) => {
        const sim = createSim(coast, { noEnemies: true, startS: B[full].at - 1 }), p = sim.player;
        sim.barrageIdx = 1e9; p.hull = 100; p.throttle = th; p.mult = m; p.speed = CFG.BASE_SPEED * m;
        sim.barrages.push({ id: 1, s: p.s + p.speed * CFG.BARRAGE_FUSE, x0: -33, x1: 33, t: CFG.BARRAGE_FUSE, wall: 0 });
        for (let t = 0; sim.barrages.length && p.hull === 100; t += DT) step(sim, t < 0.3 ? NONE : a, DT);
        return p.hull === 100;
      });
      if (!out) caught.push(`${th.toFixed(1)} going ${m.toFixed(1)}`);
    }
    ok('a line can be got out of with the throttle, whatever it and the speed are, 0.3 s after it shows', caught.length === 0, `not from ${caught.join('; ')}`);
  }
  // A pair, where holding speed is what is safe: so a mech whose speed is not
  // yet its throttle's setting (a boost still on, just ended or some way back,
  // or a crash) cannot simply hold it. One plain move, kept at, gets out all the
  // same, begun 0.3 s after it shows: leaving the throttle, opening it or
  // braking. A boost may be let go at any moment up to then. And a pair that
  // had a way out where it is always laid, about the speed at that moment, is
  // laid there still.
  {
    const pairs = B.map((q, i) => i).filter((i) => B[i].pair), REACT = Math.round(0.3 / DT);
    const copy = (s) => ({ ...s, player: { ...s.player }, barrages: s.barrages.map((b) => ({ ...b })), again: null, barrageIdx: 1e9, events: [] });
    const out = (from, off) => LEVER.some((a) => {
      const s = copy(from);
      for (let i = 0; s.barrages.length && s.player.hull === 100; i++) { step(s, { ...(i < REACT ? NONE : a), dash: i < off }, DT); s.events.length = 0; }
      return s.player.hull === 100;
    });
    const r = { tried: 0, moved: 0, boosting: 0, traps: [], shifted: [] }, seen = new Set();
    // `sim` is one step short of having the pair laid; `dash` is whether it boosts through that step.
    const judge = (sim, dash, where) => {
      const p = sim.player;
      step(sim, { ...NONE, dash }, DT);
      const e = sim.events.find((q) => q.type === 'barrage'), id = [p.throttle, p.mult, p.boosting ? p.boost : 2, ...sim.barrages.flatMap((b) => [(b.s - p.s) / 60, b.t - b.wall])].map((v) => v.toFixed(2)).join();
      if (!e || !e.pair || seen.has(id)) return;
      seen.add(id);
      const usual = p.s + p.speed * CFG.BARRAGE_FUSE, moved = Math.abs(e.s - usual) > 0.01, before = copy(sim), old = copy(sim);
      before.barrages.splice(-2);                    // without the pair, and with it where it is always laid
      old.barrages.slice(-2).forEach((b) => { b.s += usual - e.s; });
      const offs = (p.boosting ? [0, 0.25, 0.5, 0.75, 1] : [0]).map((v) => Math.round(v * REACT)).filter((off) => out(before, off));
      if (!offs.length) return;                      // what was there already has it, by plain moves
      const say = `${where}, set ${p.throttle.toFixed(1)} going ${p.mult.toFixed(2)}${p.boosting ? ' boosting' : ''}`;
      r.tried++; r.moved += moved; r.boosting += p.boosting;
      if (!offs.every((off) => out(sim, off))) r.traps.push(say);
      if (moved && offs.every((off) => out(old, off))) r.shifted.push(say);
    };
    for (const at of [level, 12, worst]) for (const k of pairs) {
      const ready = (startS, idx, th, m) => {
        const sim = createSim(coast, { noEnemies: true, startS, threat: at }), p = sim.player;
        sim.barrageIdx = idx; p.hull = 100; p.throttle = th; p.mult = m; p.speed = CFG.BASE_SPEED * m;
        return sim;
      };
      for (let i = 0; i <= 10; i++) {
        const th = CFG.THROTTLE_MIN + i * 0.1;
        // By itself, at every speed a boost or a crash can leave the mech going.
        for (let m = CFG.THROTTLE_MIN; m < th + CFG.BOOST_ADD + 0.01; m += 0.1) for (const gauge of [0, 0.1, 1]) {
          const sim = ready(B[k].at - 0.01, k, th, m);
          if (gauge) { sim.player.boosting = true; sim.player.boost = gauge; }
          judge(sim, gauge > 0, `${B[k].at} at threat ${at}`);
        }
        // Flown into, from before the line that comes first, with one boost on the way.
        for (let on = 0; on < 4; on += 0.25) for (const long of [0.3, 0.7, 1.2, 2.2]) {
          const sim = ready(B[k - 1].at - 1, k - 1, th, th), p = sim.player, dash = (t) => t >= on && t < on + long;
          let t = 0;
          for (; p.s + p.speed * DT * 1.1 < B[k].at && p.hull === 100; t += DT) { step(sim, { ...NONE, dash: dash(t) }, DT); sim.events.length = 0; }
          for (let left = 4; left && p.hull === 100 && sim.barrageIdx === k; left--, t += DT) { sim.events.length = 0; judge(sim, dash(t), `${B[k].at} at threat ${at}, flown`); }
        }
      }
    }
    ok('a pair can be got out of with the throttle too, whatever it and the speed are, boosting or just off a boost', r.tried > 500 && r.boosting > 100 && r.traps.length === 0, `${r.traps.length} of ${r.tried} caught (${r.boosting} boosting): ${r.traps.slice(0, 4).join('; ')}`);
    ok('...and one that could be got out of where it is always laid is laid there', r.shifted.length === 0, `${r.shifted.length}: ${r.shifted.slice(0, 4).join('; ')}`);
    ok('...so only a few are laid elsewhere', r.moved > 0 && r.moved < r.tried / 4, `${r.moved} of ${r.tried}`);
    console.log(`pairs: ${r.tried} ways into one tried (${r.boosting} still boosting), ${r.moved} laid where the throttle left alone will take the mech`);
  }
  // The gap is a way out as well, however narrow, from the middle of the tube.
  {
    const late = [];
    for (const k of [0, 1, 4]) for (const v of [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX]) {
      const sim = createSim(coast, { noEnemies: true, startS: B[k].at - 1, threat: worst }), p = sim.player;
      sim.barrageIdx = k; p.hull = 100; p.throttle = p.mult = v; p.speed = CFG.BASE_SPEED * v;
      for (let t = 0; t < 2.9; t += DT) step(sim, { ...NONE, x: t < 0.4 ? 0 : B[k].gap }, DT);
      if (p.hull < 100) late.push(`${B[k].at} at ${v}x`);
    }
    ok('a gap can still be reached from the middle of the tube at the most threat, at any throttle', late.length === 0, late.join('; '));
  }
  // Two: one laid while another is on its way or its water is standing. Every
  // way of working the lever, a quarter of a second at a time, from settings
  // all the way up, through each line until the air is clear: whenever
  // something is laid, if what was there before could be got out of, all of it
  // still can, and what could after 0.3 s of doing nothing still can after that.
  // (States that come to nearly the same are tried once.) At the most threat,
  // as what comes at less is some of the same lines.
  const FINE = 6;                                   // how near is the same: units along, and twentieths of the throttle
  const ways = (k, at) => {
    const copy = (s) => ({ ...s, player: { ...s.player }, barrages: s.barrages.map((b) => ({ ...b })), again: s.again && { ...s.again }, events: [] });
    const N = Math.round(0.25 / DT), fresh = (b) => b.t > CFG.BARRAGE_FUSE - 1.5 * DT;
    const key = (s, fine) => [s.player.s / fine, s.player.throttle * 20 / fine, s.player.mult * 20 / fine, ...s.barrages.flatMap((b) => [b.s / fine, (b.t - b.wall) * 20 / fine]), s.again ? 1 : 0].map(Math.round).join();
    const go = (s, a, n, laid) => { for (let i = 1; i <= n; i++) { step(s, a, DT); if (s.player.hull < 100) return -1; const e = laid && s.events.some((q) => q.type === 'barrage'); s.events.length = 0; if (e) return i; } return n; };
    const wayOut = (from, wait = 0) => {
      const start = copy(from), seen = new Set();
      start.barrageIdx = 1e9; start.again = null;
      if (wait && go(start, NONE, Math.round(wait / DT)) < 0) return false;
      const on = (s, last) => !s.barrages.length || [last, ...LEVER.filter((a) => a !== last)].some((a) => { const c = copy(s); if (go(c, a, N) < 0 || seen.has(key(c, 1))) return false; seen.add(key(c, 1)); return on(c, a); });
      return LEVER.some((a) => on(start, a));
    };
    // Could the next line be laid before all this is over? If not, it comes by itself.
    const soon = (s) => {
      const left = s.again ? s.again.t + CFG.BARRAGE_FUSE + CFG.BARRAGE_WALL : Math.max(0, ...s.barrages.map((b) => (b.t > 0 ? b.t + CFG.BARRAGE_WALL : b.wall)));
      return s.barrageIdx < k + 2 && (s.barrageIdx === k || s.player.s + left * CFG.BASE_SPEED * CFG.THROTTLE_MAX > B[k + 1].at);
    };
    const r = { tried: 0, traps: [], together: 0 }, done = new Map();
    let layer = [CFG.THROTTLE_MIN, 0.8, 1, 1.2, 1.4, CFG.THROTTLE_MAX].map((v) => {
      const s = createSim(coast, { noEnemies: true, startS: B[k].at - 1, threat: at });
      s.barrageIdx = k; s.player.hull = 100; s.player.throttle = s.player.mult = v;
      return s;
    });
    while (layer.length) {
      const next = new Map();
      for (const s of layer) for (const a of LEVER) {
        const c = copy(s);
        let left = N;
        while (left > 0) {
          const n = go(c, a, left, true);
          if (n < 0) { left = -1; break; }
          left -= n;
          if (!c.barrages.some(fresh)) continue;
          const id = key(c, FINE);
          if (!done.has(id)) {
            const before = copy(c);
            before.barrages = before.barrages.filter((b) => !fresh(b));
            done.set(id, wayOut(before));
            if (done.get(id)) { r.tried++; r.together = Math.max(r.together, c.barrages.length); if (!wayOut(c) || (wayOut(before, 0.3) && !wayOut(c, 0.3))) r.traps.push(`${c.player.s.toFixed(0)} at ${c.player.mult.toFixed(2)}, set ${c.player.throttle.toFixed(2)}, with ${c.barrages.map((b) => `${(b.s - c.player.s).toFixed(0)} in ${b.t.toFixed(2)}`).join(' and ')}`); }
          }
          if (!done.get(id)) { left = -1; break; }
        }
        if (left === 0 && soon(c)) next.set(key(c, FINE), c);
      }
      layer = [...next.values()];
    }
    return r;
  };
  {
    const through = B.slice(0, -1).map((_, k) => ways(k, worst)), tried = through.reduce((n, r) => n + r.tried, 0);
    ok('no way of flying one line leaves the next, or a second salvo, with no way out', through.every((r) => r.tried > 5 && r.traps.length === 0) && tried > 2000, through.map((r, k) => `${B[k].at}: ${r.traps.length} of ${r.tried}, ${r.traps.slice(0, 2).join('; ')}`).join(' | '));
    ok('...and that is with two in the air after both lines that have a second', B.every((q, k) => !q.again || through[k].together === 2));
    console.log(`barrage: ${[level, 8, 12, worst].map((i) => `threat ${i} ${by[i].laid.length} salvos, a gap of ${width[i]}`).join(';  ')};  ${tried} ways into a line tried, none with no way out`);
  }

  // --- The test pilot has to clear it, at the threat a second stage brings ---
  const fly = (opts) => { const sim = createSim(coast, opts); const seen = { shells: 0, door: 0 }; run(sim, 600, (s) => { for (const e of s.events) if (e.type in seen) seen[e.type]++; return pilot(s); }); return { sim, seen }; };
  const a = fly({ threat: level }), b = fly({ threat: level });
  ok('the test pilot clears stage 2 and its duel', a.sim.state === 'clear', `${a.sim.state} at ${a.sim.player.s.toFixed(0)} with hull ${a.sim.player.hull}`);
  ok('...shooting things down on the way', a.sim.kills >= 40, `${a.sim.kills} kills`);
  ok('...and the same every time', a.sim.score === b.sim.score && a.sim.t === b.sim.t && a.sim.player.hull === b.sim.player.hull);
  // ...and at the most threat the shop can bring, with the parts that bring it.
  const fitted = loadout(Object.fromEntries(SLOTS.map((s) => [s.id, topMark(s.id)]))), hard = [1, 2, 3].map((seed) => fly({ threat: worst, loadout: fitted, seed }).sim);
  ok('fully fitted, at full threat, the test pilot clears stage 2', hard.every((s) => s.state === 'clear'), hard.map((s) => `${s.state} at ${s.player.s.toFixed(0)}, hull ${s.player.hull}`).join('; '));
  const idle = createSim(coast, { threat: level });
  run(idle, 600, NONE);
  ok('doing nothing does not clear stage 2', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 2 test pilot: ${a.sim.state}, hull ${a.sim.player.hull}/${CFG.HULL}, ${a.sim.kills} kills, score ${Math.round(a.sim.score)}, ${a.sim.t.toFixed(1)}s;  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${coast.length}`);
}
