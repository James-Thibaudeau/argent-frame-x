// kit.mjs — what the check's areas share: ok(), which every rule goes through,
// run() and the few constants. An area is a file that states its rules as it
// is loaded, so it runs alone too: node tools/check/<area>.mjs. When it is
// done the kit says how it went: to tools/check.mjs, if that started it, or
// on the console.

import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeStage } from '../../src/stage.js';
import { step } from '../../src/sim.js';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

let failed = 0, passed = 0, told = false;
export function ok(name, cond, detail = '') {
  if (cond) { passed++; return; }
  failed++;
  console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`);
}

// Only when the area has come to its end: one that throws never gets here, and
// tools/check.mjs takes an area it has heard nothing from as failed.
process.on('beforeExit', () => {
  if (told) return;
  told = true;
  if (failed) process.exitCode = 1;
  if (process.send) process.send({ failed, passed });
  else console.log(failed ? `\n${failed} failed, ${passed} passed` : `all ${passed} checks passed`);
});

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const DT = CFG.STEP;
export const NONE = { x: 0, y: 0, throttle: 0, fire: false, auto: false, lasers: false, blade: false, autoBlade: false, dash: false, lock: false };
export const stage = makeStage();       // stage 1, to try things in

// The box a turret stands on, if it stands on one: its base against the face
// its `where` says (a 'floor' one on top, a 'right' one on the left face, its
// base reaching right), within that face.
export function seatOf(st, sp) {
  const near = (a, b) => Math.abs(a - b) < 0.01;
  return st.obstacles.find((o) => o.kind === 'box' && sp.s >= o.s0 && sp.s <= o.s1 && (
    sp.where === 'floor' ? near(sp.y, o.y1 + 0.6) && sp.x > o.x0 && sp.x < o.x1
      : sp.where === 'roof' ? near(sp.y, o.y0 - 0.6) && sp.x > o.x0 && sp.x < o.x1
        : sp.where === 'right' ? near(sp.x, o.x0 - 0.6) && sp.y > o.y0 && sp.y < o.y1
          : near(sp.x, o.x1 + 0.6) && sp.y > o.y0 && sp.y < o.y1)) || null;
}

export function run(sim, seconds, input) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    step(sim, typeof input === 'function' ? input(sim, i) : input, DT);
    sim.events.length = 0;
  }
}
