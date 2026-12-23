// pictures.mjs — the check's rules for what tools/pictures.mjs photographs. (It
// opens no browser here: that is for the tool, run by hand.)

import { makeStage, STAGE_LAST } from '../../src/stage.js';
import { SCENES } from '../../src/story.js';
import { MOMENTS } from '../pictures.mjs';
import { ok } from './kit.mjs';

// --- What tools/pictures.mjs photographs: places and scenes the game has, and none left out ---
{
  const name = (list) => list.map((m) => m.name).join(', '), flown = MOMENTS.filter((m) => m.at !== undefined), acted = MOMENTS.filter((m) => m.scene);
  const at = Array.from({ length: STAGE_LAST }, (_, i) => makeStage(i + 1));
  ok('every moment photographed has a name of its own, fit for a file', new Set(MOMENTS.map((m) => m.name)).size === MOMENTS.length && MOMENTS.every((m) => /^[a-z0-9-]+$/.test(m.name)));
  const off = flown.filter((m) => !at[m.stage - 1] || m.at < 0 || m.at >= Math.max(at[m.stage - 1].arenas.at(-1).entryS, at[m.stage - 1].out ? at[m.stage - 1].out.to : 0));
  ok('...those flown to begin on their stage\'s path', off.length === 0, name(off));
  const unseen = acted.filter((m) => { const s = SCENES.find((q) => q.id === m.scene); return !s || s.stage !== m.stage || !s.beats[m.beat] || !s.beats[m.beat].shot || m.secs > s.beats[m.beat].shot.time; });
  ok('...those in a scene are of a shot it has, while it lasts', unseen.length === 0, name(unseen));
  const missed = at.flatMap((s, i) => {
    const near = (from) => flown.some((m) => m.stage === i + 1 && m.at < from && m.at > from - 120);
    return [...s.arenas.filter((a) => !near(a.entryS)).map((a) => `stage ${i + 1}'s ${a.look}`), ...(s.holds || []).filter((h) => !near(h.s)).map((h) => `stage ${i + 1}'s ${h.boss}`), ...(acted.some((m) => m.stage === i + 1) ? [] : [`a scene of stage ${i + 1}`])];
  });
  ok('...and every boss is among them, and a scene of every stage', missed.length === 0, missed.join(', '));
}
