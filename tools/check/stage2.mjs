// stage2.mjs — the check's rules for stage 2, and the test pilot's run of it.

import { CFG } from '../../src/config.js';
import { makeRail, makeFrame } from '../../src/rail.js';
import { makeStage } from '../../src/stage.js';
import { createSim, step, gapHalfWidth, gapHalfHeight, gapMidY, inObstacle, underBarrage } from '../../src/sim.js';
import { clearLine } from '../../src/lasers.js';
import { pilot } from '../../src/pilot.js';
import { baseParts, threat } from '../../src/parts.js';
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

  // --- The test pilot has to clear it, at the threat a second stage brings ---
  const level = threat(2, baseParts());
  const fly = (opts) => { const sim = createSim(coast, opts); const seen = { shells: 0, door: 0 }; run(sim, 600, (s) => { for (const e of s.events) if (e.type in seen) seen[e.type]++; return pilot(s); }); return { sim, seen }; };
  const a = fly({ threat: level }), b = fly({ threat: level });
  ok('the test pilot clears stage 2 and its duel', a.sim.state === 'clear', `${a.sim.state} at ${a.sim.player.s.toFixed(0)} with hull ${a.sim.player.hull}`);
  ok('...shooting things down on the way', a.sim.kills >= 40, `${a.sim.kills} kills`);
  ok('...and the same every time', a.sim.score === b.sim.score && a.sim.t === b.sim.t && a.sim.player.hull === b.sim.player.hull);
  const idle = createSim(coast, { threat: level });
  run(idle, 600, NONE);
  ok('doing nothing does not clear stage 2', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 2 test pilot: ${a.sim.state}, hull ${a.sim.player.hull}/${CFG.HULL}, ${a.sim.kills} kills, score ${Math.round(a.sim.score)}, ${a.sim.t.toFixed(1)}s;  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${coast.length}`);
}
