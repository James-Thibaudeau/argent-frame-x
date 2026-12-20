// check_story.mjs — the check's rules for the words of the story (src/story.js)
// and where the radio's lines are laid (say() in src/stage.js). tools/check.mjs
// calls checkStory(ok) with its own reporter; `node tools/check_story.mjs` runs
// these alone. The rules that need a flown run are check.mjs's.

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import { CFG } from '../src/config.js';
import { makeStage, PATHS } from '../src/stage.js';
import { controlText, PAD_FAMILIES } from '../src/controls.js';
import { CAST, LIMITS, ORDERS, CALLS, SCENES, SEQUENCE, LINE_TIME, lineTime } from '../src/story.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STAGES = [1, 2, 3, 4, 5, 6];
const len = (text) => [...text].length;

// Every line of the story: { who, text, stage, id, scene }.
function allLines() {
  const out = [];
  for (const c of CALLS) for (const [who, text] of c.lines) out.push({ who, text, stage: c.stage, id: c.id, scene: false });
  for (const s of SCENES) for (const b of s.beats) if (b.say) out.push({ who: b.say[0], text: b.say[1], stage: s.stage, id: s.id, scene: true });
  return out;
}

// The names of the controls, on every device: the key caps of controlText()'s
// rows. 'or', '·' and '–' between caps are plain words (controls.js).
function controlCaps() {
  const devices = [{ kind: 'keyboard' }, { kind: 'touch' }, ...PAD_FAMILIES.map((pad) => ({ kind: 'gamepad', pad }))];
  const caps = new Set();
  for (const d of devices) for (const row of controlText(d).rows) for (const k of row.keys || []) if (!['or', '·', '–'].includes(k)) caps.add(k);
  return [...caps];
}

// Caps that are also ordinary words the script uses, and are let through:
// 'Start' is a generic gamepad's button, and stage 5's "Start at the back."
const ORDINARY = ['Start'];

// Does the line name the cap? Caps of two letters or more are matched as whole
// words, with their capital; a cap with no letter or digit in it (an arrow, a
// face button's mark) anywhere. Single letters and digits are left: they are
// every word's.
function names(text, cap) {
  if (!/[\p{L}\p{N}]/u.test(cap)) return text.includes(cap);
  if (len(cap) < 2) return false;
  const esc = cap.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'u').test(text);
}

export function checkStory(ok) {
  // --- The file -------------------------------------------------------------------
  const src = readFileSync(path.join(root, 'src/story.js'), 'utf8');
  ok('story: src/story.js imports nothing', !/^\s*import\b/m.test(src) && !/\bimport\s*\(/.test(src) && !/\brequire\s*\(/.test(src));
  ok('story: every stage has its orders', STAGES.every((n) => typeof ORDERS[n] === 'string' && ORDERS[n].length > 0) && Object.keys(ORDERS).length === STAGES.length);
  ok('story: a line stays up 2.2 s and 0.045 s a letter', LINE_TIME[0] === 2.2 && LINE_TIME[1] === 0.045 && Math.abs(lineTime('abcd') - 2.38) < 1e-9);

  // --- Who speaks ------------------------------------------------------------------
  const lines = allLines();
  const strangers = lines.filter((l) => !CAST[l.who]);
  ok('story: every line is said by one of the cast', strangers.length === 0, strangers.map((l) => `${l.id}: ${l.who}`).join(', '));
  const early = lines.filter((l) => l.who === 'helm' && l.stage < 6), late = lines.filter((l) => l.who === 'unknown' && l.stage >= 6);
  ok("story: the machine is ???? before stage 6 and HELM in it", early.length === 0 && late.length === 0, [...early, ...late].map((l) => l.id).join(', '));
  const rook = lines.filter((l) => l.who === 'rook' && [1, 3, 5].includes(l.stage));
  ok('story: the rival says nothing in stages 1, 3 and 5', rook.length === 0, rook.map((l) => l.id).join(', '));

  // --- How long --------------------------------------------------------------------
  const long = lines.filter((l) => len(l.text) > (l.scene ? LIMITS.scene : LIMITS.radio));
  ok(`story: a line in a scene is ${LIMITS.scene} letters at most, and one on the radio ${LIMITS.radio}`, long.length === 0, long.map((l) => `${l.id} (${len(l.text)})`).join(', '));
  const count = (s) => s.beats.filter((b) => b.say || b.beat).length;
  const full = SCENES.filter((s) => count(s) > LIMITS.beats);
  ok(`story: a scene has ${LIMITS.beats} lines at most`, full.length === 0, full.map((s) => `${s.id} (${count(s)})`).join(', '));
  const over = STAGES.filter((n) => SCENES.filter((s) => s.stage === n).reduce((t, s) => t + count(s), 0) > (n === 6 ? LIMITS.last : LIMITS.stage));
  ok(`story: a stage's scenes come to ${LIMITS.stage} lines at most, and the last stage's ${LIMITS.last}`, over.length === 0, over.join(', '));
  const empty = [...CALLS.filter((c) => !c.lines.length), ...SCENES.filter((s) => !count(s))];
  ok('story: every call and scene has something to say', empty.length === 0, empty.map((e) => e.id).join(', '));

  // --- Ids and order -----------------------------------------------------------------
  const ids = [...CALLS, ...SCENES].map((e) => e.id);
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  ok('story: ids are unique across calls and scenes', twice.length === 0, twice.join(', '));
  const astray = [...CALLS, ...SCENES].filter((e) => !STAGES.includes(e.stage));
  ok('story: every call and scene is of a stage', astray.length === 0, astray.map((e) => e.id).join(', '));
  const badSeq = STAGES.filter((n) => {
    const want = [...CALLS, ...SCENES].filter((e) => e.stage === n).map((e) => e.id).sort().join();
    const have = SEQUENCE[n] || [];
    return have.slice().sort().join() !== want || new Set(have).size !== have.length;
  });
  ok("story: SEQUENCE has every id of each stage once, and no other", badSeq.length === 0 && Object.keys(SEQUENCE).length === STAGES.length, badSeq.join(', '));
  const opens = STAGES.filter((n) => {
    const o = SCENES.filter((s) => s.stage === n && s.on === 'begin');
    return o.length !== 1 || !o[0].caption || SEQUENCE[n][0] !== o[0].id;
  });
  ok('story: each stage opens on one scene, with its caption', opens.length === 0, opens.join(', '));
  const unmoored = SCENES.filter((s) => typeof s.on !== 'string');
  ok('story: every scene has its moment', unmoored.length === 0, unmoored.map((s) => s.id).join(', '));

  // --- Where the radio's lines are laid ----------------------------------------------
  const fastest = (CFG.THROTTLE_MAX + CFG.BOOST_ADD) * CFG.BASE_SPEED;
  const callTime = (c) => c.lines.reduce((t, [, text]) => t + lineTime(text), 0);
  const byId = new Map(CALLS.map((c) => [c.id, c]));
  for (const n of STAGES) {
    const st = makeStage(n), says = st.cues.filter((q) => q.type === 'say');
    const path = CALLS.filter((c) => c.stage === n && c.on === undefined);
    const laid = path.filter((c) => says.filter((q) => q.id === c.id).length === 1);
    ok(`story: stage ${n}: every call on its path is laid by one say()`, laid.length === path.length, path.filter((c) => !laid.includes(c)).map((c) => c.id).join(', '));
    const wrong = says.filter((q) => { const c = byId.get(q.id); return !c || c.stage !== n || c.on !== undefined; });
    ok(`story: stage ${n}: say() names only that stage's calls on the path`, wrong.length === 0, wrong.map((q) => q.id).join(', '));

    // Where the level stops going by: an arena (from its gate, where the path
    // stops, to its way on, if it has one), or a fight on the path. A call laid
    // in an arena would be said all at once on the way out; time in one or in a
    // hold covers no distance, so lines either side of one need no room between.
    const arenas = (st.arenas || []).map((a) => ({ from: a.entryS, to: a.exitS !== undefined ? a.exitS : Infinity }));
    const stops = [...arenas.map((a) => a.from), ...st.holds.map((h) => h.s)];
    const inside = says.filter((q) => arenas.some((a) => q.at >= a.from && q.at < a.to));
    ok(`story: stage ${n}: no call is laid in an arena`, inside.length === 0, inside.map((q) => `${q.id} at ${q.at}`).join(', '));

    // Each laid call is over, at the fastest, before the next is laid. The
    // power coming back after a section on foot says its call there.
    const foot = st.sections.map((q, i) => ({ q, to: i + 1 < st.sections.length ? st.sections[i + 1].from : Infinity })).filter((f) => f.q.foot);
    const placed = says.map((q) => ({ id: q.id, at: q.at, time: callTime(byId.get(q.id) || { lines: [] }) }));
    const back = CALLS.find((c) => c.stage === n && c.on === 'powerback');
    if (back && foot.length) placed.push({ id: back.id, at: foot[0].to, time: callTime(back) });
    placed.sort((a, b) => a.at - b.at);
    const close = [];
    for (let i = 0; i + 1 < placed.length; i++) {
      const a = placed[i], b = placed[i + 1];
      if (stops.some((s) => s > a.at && s <= b.at)) continue;
      if (b.at - a.at < a.time * fastest) close.push(`${a.id} at ${a.at} and ${b.id} at ${b.at}: ${Math.round(a.time * fastest)} wanted`);
    }
    ok(`story: stage ${n}: laid lines are far enough apart to be read at the fastest`, close.length === 0, close.join('; '));

    // None where the power is out, nor still up there at the fastest.
    const dark = says.filter((q) => foot.some((f) => (q.at >= f.q.from && q.at < f.to)
      || (q.at < f.q.from && q.at + callTime(byId.get(q.id) || { lines: [] }) * fastest > f.q.from)));
    ok(`story: stage ${n}: no call is laid where the power is out, or so near it that it is still up there`, dark.length === 0, dark.map((q) => `${q.id} at ${q.at}`).join(', '));
  }
  const pathSays = Object.keys(PATHS).filter((name) => makeStage(1, { path: name }).cues.some((q) => q.type === 'say'));
  ok('story: the paths tried on their own lay no calls', pathSays.length === 0, pathSays.join(', '));
  const laidOn = CALLS.filter((c) => c.on !== undefined && STAGES.some((n) => makeStage(n).cues.some((q) => q.type === 'say' && q.id === c.id)));
  ok('story: no call said at a moment is laid as well', laidOn.length === 0, laidOn.map((c) => c.id).join(', '));

  // --- No line names a control ---------------------------------------------------------
  const caps = controlCaps().filter((k) => !ORDINARY.includes(k));
  const named = lines.flatMap((l) => caps.filter((k) => names(l.text, k)).map((k) => `${l.id}: '${k}'`));
  ok('story: no line names a control on any device', named.length === 0, named.join(', '));
  ok("story: ...and the caps let through as ordinary words are caps", ORDINARY.every((k) => controlCaps().includes(k)));
  ok('story: ...the rule sees a cap of each kind', names('Hold Shift.', 'Shift') && names('Press LB', 'LB') && names('tap ▲', '▲') && !names('Shifty', 'Shift') && !names('A line', 'A'));

  // --- The counts the script ends on -----------------------------------------------------
  const said = (phrase) => lines.filter((l) => l.text.toLowerCase().includes(phrase.toLowerCase()));
  const cost = said('cost accepted'), by = (list, ...who) => list.filter((l) => who.includes(l.who)).length;
  ok('story: "Cost accepted" is said eight times: six by the machine, once by the rival, once by the pilot',
    cost.length === 8 && by(cost, 'unknown', 'helm') === 6 && by(cost, 'rook') === 1 && by(cost, 'argent') === 1, `${cost.length}`);
  const more = said('Next time, bring more');
  ok('story: "Next time, bring more" is said twice, by the rival and by the pilot', more.length === 2 && by(more, 'rook') === 1 && by(more, 'argent') === 1, `${more.length}`);
}

// Run on its own: a reporter of its own.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let passed = 0, failed = 0;
  checkStory((name, cond, detail = '') => {
    if (cond) { passed++; return; }
    failed++;
    console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`);
  });
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
