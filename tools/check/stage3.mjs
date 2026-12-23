// stage3.mjs — the check's rules for stage 3, and the test pilot's run of it.
// Its street on foot is run.mjs, its boss walker.mjs.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeRail } from '../../src/rail.js';
import { makeStage, STAGE_NAMES, FLOOR_MARGIN } from '../../src/stage.js';
import { createSim } from '../../src/sim.js';
import { streetY } from '../../src/run.js';
import { pilot } from '../../src/pilot.js';
import { baseParts, threat } from '../../src/parts.js';
import { ok, run, NONE, root } from './kit.mjs';

// --- Stage 3: Veyra by night -------------------------------------------------------
// The third in the menu, opened by clearing stage 2. Its floor is the roofs, then
// the street; its run is the practice street's; everything in its way is drawn.
{
  const city = makeStage(3), street = makeStage(1, { path: 'street' }), A = city.arena;
  const track = makeRail(city.railPoints, 2, A.entryS), w = [0, 0, 0];
  ok('stage 3 is the third in the menu, and is a stage, not a trial', !city.trial && STAGE_NAMES[2] === city.name && city.number === 3 && city.name === 'Veyra by night' && city.look === 'city'
    && typeof city.brief === 'string' && A.boss === 'walker' && A.look === 'plaza' && city.length === 8800);
  ok('its sections are the plan\'s', city.sections.map((q) => q.name).join() === 'Rooftops,Avenue,Underpass,High street,Blackout,Power back,Boulevard'
    && city.sections.map((q) => q.look).join() === 'roofs,avenue,underpass,street,street,street,boulevard');
  let up = true, prev = Infinity;
  for (let s = 0; s <= A.entryS; s += 10) { const h = city.above(s); up = up && h >= 0 && h <= prev + 1e-9 && (s >= 1300 || h > 40) && (s < 1900 || h < 1e-6); prev = h; }
  ok('its floor is the roofs, and comes down between the towers to the street', up);
  let lo = Infinity, hi = -Infinity;
  for (let s = 1900; s < A.entryS; s += 10) { track.toWorld(s, 0, streetY(city, s), w); lo = Math.min(lo, w[1]); hi = Math.max(hi, w[1]); }
  ok('...which lies level from the avenue to the plaza, and meets its paving', hi - lo < 0.4 && Math.abs(streetY(city, city.length) - A.floorY) < 0.01, `${lo.toFixed(2)} to ${hi.toFixed(2)}`);

  // The run: the practice street's, moved to where the power goes here.
  const span = (st) => { const i = st.sections.findIndex((q) => q.foot); return [st.sections[i].from, st.sections[i + 1].from]; };
  const [F, T] = span(city), [f, t] = span(street);
  const moved = (st, [a, b]) => JSON.stringify({
    obstacles: st.obstacles.filter((o) => o.s0 >= a && o.s0 < b).map((o) => ({ ...o, s0: o.s0 - a, s1: o.s1 - a })),
    spawns: st.spawns.filter((q) => q.s >= a && q.s < b).map((q) => ({ ...q, s: q.s - a, at: q.at - a })),
    falls: st.falls.map((q) => ({ ...q, s: q.s - a })),
  });
  ok('its run is the practice street\'s, where the power goes', T - F === t - f && city.sections.filter((q) => q.foot).length === 1 && moved(city, [F, T]) === moved(street, [f, t]));

  // What is in the way, and how it stands.
  const drawn = readFileSync(path.join(root, 'src/art/city.js'), 'utf8');
  const looks = [...new Set(city.obstacles.map((o) => o.look))];
  ok('everything in its way is something the city draws', city.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());
  const roofs = city.sections[1].from, sec = (s) => city.sections[city.sectionIndex(s)].look;
  ok('towers stand over the roofs only, from the roofs up out of the tube', city.obstacles.filter((o) => o.look === 'tower').every((o) => o.s1 < roofs && o.y0 === -(city.tubeHH(o.s0) + FLOOR_MARGIN) && o.y1 > city.tubeHH(o.s0))
    && city.obstacles.filter((o) => o.look === 'tower').length >= 5);
  const room = CFG.PLAYER_RADIUS * 2 + 1.5;
  ok('a skybridge reaches from wall to wall, with room over it and under it', city.obstacles.filter((o) => o.look === 'skybridge').every((o) => {
    const hw = city.tubeHW(o.s0), hh = city.tubeHH(o.s0);
    return o.x0 <= -hw && o.x1 >= hw && o.y0 + hh > room && hh - o.y1 > room;
  }));
  const rail = city.obstacles.find((o) => o.look === 'rail'), piers = city.obstacles.filter((o) => o.look === 'pier');
  ok('the raised line runs down the middle of the avenue, on piers, with room either side', !!rail && sec(rail.s0) === 'avenue' && sec(rail.s1) === 'avenue'
    && city.tubeHW(rail.s0) + rail.x0 > room * 2 && city.tubeHW(rail.s0) - rail.x1 > room * 2 && piers.length > 5
    && piers.every((q) => q.s0 > rail.s0 && q.s1 < rail.s1 && q.x0 > rail.x0 && q.x1 < rail.x1 && q.y1 === rail.y0));
  ok('barriers and columns stand in the underpass', city.obstacles.filter((o) => o.look === 'barrier' || o.look === 'column').every((o) => sec(o.s0) === 'underpass' && sec(o.s1) === 'underpass'));

  // The test pilot has to clear it, at the threat a third stage brings.
  const level = threat(3, baseParts()), tries = [1, 2, 3].map((seed) => { const sim = createSim(city, { seed, threat: level }); run(sim, 600, pilot); return sim; });
  ok('the test pilot clears stage 3 and its walker', tries.every((q) => q.state === 'clear'), tries.map((q) => `${q.state} at ${q.player.s.toFixed(0)} hull ${q.player.hull}`).join(', '));
  ok('...shooting things down on the way', tries.every((q) => q.kills >= 100), tries.map((q) => q.kills).join());
  const idle = createSim(city, { threat: level });
  run(idle, 600, NONE);
  ok('doing nothing does not clear stage 3', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 3 test pilot: ${tries.map((q) => `${q.state}, hull ${q.player.hull}/${CFG.HULL}, ${q.kills} kills, ${q.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${city.length}`);
}
