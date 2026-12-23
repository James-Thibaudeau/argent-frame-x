// pilot.mjs — stage 1 flown: a pilot with a person's reactions against its
// boss, and the test pilot (src/pilot.js) from beginning to end.

import { CFG } from '../../src/config.js';
import { createSim } from '../../src/sim.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { ok, run, NONE, stage } from './kit.mjs';

// --- Is the boss fair? A pilot with a person's reactions takes it on ---------
{
  const bout = (reaction, weapon) => {
    const sim = createSim(stage, { startArena: true, weapon });
    run(sim, 300, slowPilot(reaction));
    return sim;
  };
  const quick = bout(0.25, 2), slowish = bout(0.4, 2);
  ok('a pilot with quarter-second reactions beats the boss', quick.state === 'clear', `${quick.state}, hull ${quick.player.hull}`);
  ok('...but not unhurt: the boss lands hits on a person', quick.player.hull < CFG.HULL, `hull ${quick.player.hull}`);
  ok('slower reactions still get through it', slowish.state === 'clear', `${slowish.state}, hull ${slowish.player.hull}`);
  console.log(`boss against 0.25 s reactions: ${quick.state}, hull ${quick.player.hull}/${CFG.HULL}, ${quick.t.toFixed(1)}s;  0.4 s: ${slowish.state}, hull ${slowish.player.hull}/${CFG.HULL}, ${slowish.t.toFixed(1)}s`);
}

// --- The test pilot (src/pilot.js) has to clear the stage --------------------
{
  const fly = () => { const sim = createSim(stage); run(sim, 400, pilot); return sim; };
  const a = fly(), b = fly();
  ok('the test pilot clears the stage and its boss', a.state === 'clear', `${a.state} at ${a.player.s.toFixed(0)} with hull ${a.player.hull}`);
  ok('the test pilot shoots things down', a.kills >= 20, `${a.kills} kills`);
  ok('the same inputs give the same game', a.score === b.score && a.t === b.t && a.player.hull === b.player.hull);
  console.log(`test pilot: ${a.state}, hull ${a.player.hull}/${CFG.HULL}, ${a.kills} kills, score ${Math.round(a.score)}, ${a.t.toFixed(1)}s`);

  const idle = createSim(stage);
  run(idle, 400, NONE);
  console.log(`doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${stage.length}`);
  ok('doing nothing does not clear the stage', idle.state === 'dead');
}
