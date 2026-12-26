// check.mjs — headless checks. No browser, no dependencies.
//
//   node tools/check.mjs               every area
//   node tools/check.mjs crab stage5   those areas only; `walker` is also
//                                      every walker_… there is
//
// An area is a file of rules, in tools/check/ or one of the story's two beside
// this one, and what they share is tools/check/kit.mjs. Each is run in a
// process of its own, a few at a time, and what they print comes out in the
// order of the list below, however they finish. This file loads nothing of the
// game's, so that a source file that does not parse is reported, and not its end.

import { fork } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const AREAS = ['syntax', 'names', 'sound', 'stages', 'stage2', 'stage3', 'stage4', 'stage5', 'flight', 'rival', 'power', 'run',
  'walker', 'walker_down', 'walker_bouts', 'engine', 'battlecar', 'door', 'dish', 'crab', 'stage6', 'weapons', 'models',
  'controls', 'progress', 'pilot', 'camera', 'bay', 'pictures', 'story', 'scenes', 'credits'];
// The long ones, longest first: begun before the rest, so none is left to run by itself at the end.
const LONG = ['stage5', 'walker_bouts', 'stage6', 'crab', 'walker_down', 'walker', 'syntax', 'run'];
const ELSEWHERE = { story: 'check_story.mjs', scenes: 'check_scenes.mjs' };
const JOBS = Math.max(1, Math.min(6, availableParallelism() - 2));

const here = path.dirname(fileURLToPath(import.meta.url));
const fileOf = (area) => path.join(here, ELSEWHERE[area] || `check/${area}.mjs`);

const asked = process.argv.slice(2);
const named = (area, name) => area === name || area.startsWith(`${name}_`);
const unknown = asked.filter((name) => !AREAS.some((area) => named(area, name)));
if (unknown.length) {
  console.log(`no such area: ${unknown.join(', ')}\nthe areas: ${AREAS.join(', ')}`);
  process.exit(2);
}
const areas = asked.length ? AREAS.filter((area) => asked.some((name) => named(area, name))) : AREAS;

let failed = 0, passed = 0;
const fail = (what) => { failed++; console.log(`FAIL  ${what}`); };

// A file of rules that is not in the list would never be run.
for (const f of readdirSync(path.join(here, 'check'))) {
  const area = f.replace(/\.mjs$/, '');
  if (area !== f && !area.endsWith('kit') && !AREAS.includes(area)) fail(`tools/check/${f} is not in the list of areas in tools/check.mjs`);
}

// Resolves to what the area printed, its count (null if it never came to its
// end) and how it ended.
function runArea(area) {
  return new Promise((resolve) => {
    const child = fork(fileOf(area), [], { silent: true });
    let text = '', count = null;
    for (const out of [child.stdout, child.stderr]) out.setEncoding('utf8').on('data', (s) => { text += s; });
    child.on('message', (m) => { count = m; });
    child.on('error', (e) => resolve({ text: `${text}${e.stack}\n`, count: null, how: 'not started' }));
    child.on('close', (code, signal) => resolve({ text, count, how: signal || `exit code ${code}`, code }));
  });
}

const rank = (area) => (LONG.includes(area) ? LONG.indexOf(area) : LONG.length);
const waiting = [...areas].sort((a, b) => rank(a) - rank(b)), done = new Map();
let shown = 0;
function show() {
  for (; shown < areas.length && done.has(areas[shown]); shown++) {
    const { text, count, how, code } = done.get(areas[shown]);
    process.stdout.write(text);
    if (count) { failed += count.failed; passed += count.passed; }
    if (!count || (code !== 0 && !count.failed)) fail(`${areas[shown]} did not come to its end (${how})`);
  }
}
async function worker() {
  while (waiting.length) {
    const area = waiting.shift();
    done.set(area, await runArea(area));
    show();
  }
}
await Promise.all(Array.from({ length: JOBS }, worker));

const which = asked.length ? ` (${areas.join(', ')})` : '';
console.log(failed ? `\n${failed} failed, ${passed} passed${which}` : `all ${passed} checks passed${which}`);
process.exitCode = failed ? 1 : 0;
