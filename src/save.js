// save.js — what is kept between visits: salvage, the parts fitted, what has
// been done on each stage, a few totals, which of the story's scenes have been
// seen, and the options: how good the picture is to be, how much of the story
// is wanted, and whether a cutscene's lines wait to be moved on. Also which
// stages that opens: the first is always open, and clearing one opens the
// next. It is one JSON object under one key, with a version number and a list
// of migrations that bring an older save up to date. No three.js and no DOM:
// the storage (the browser's localStorage, or a stand-in) is passed in, so the
// check can run it.

import { CFG } from './config.js';
import { SLOTS, baseParts, topMark } from './parts.js';

export const SAVE_KEY = 'argent-frame-x.save';
export const SAVE_VERSION = 7;
// How much of the story is told: all of it, the radio only (no scenes), or
// neither. Orders on the briefing are always shown.
export const STORY = ['full', 'radio', 'off'];
// How good the picture is: what suits the device, or always one of the tiers
// (TIERS in src/art/quality.js, by name).
export const GRAPHICS = ['auto', 'low', 'medium', 'high', 'ultra'];
// Whether a line in a cutscene waits for the player, or moves on by itself.
export const LINES = ['wait', 'auto'];

// MIGRATIONS[n] turns a version n save into a version n + 1 save. A change to
// the format adds its step here and raises SAVE_VERSION.
export const MIGRATIONS = {
  // Version 2 has the shoulders slot, at its first mark.
  1: (d) => ({ ...d, parts: { ...d.parts, shoulders: 1 } }),
  // Version 3 has the blade slot, at its first mark.
  2: (d) => ({ ...d, parts: { ...d.parts, blade: 1 } }),
  // Version 4 keeps clears and the best score for each stage. Until then there
  // was one of each for the whole game, and stage 2 was only to be had by its
  // address or a development key, so they are taken to be stage 1's.
  3: ({ best, ...d }) => ({ ...d, stages: [{ clears: d.clears, best }] }),
  // Version 5 keeps the scenes that have been seen (none yet), and how much of
  // the story is wanted (all of it).
  4: (d) => ({ ...d, seen: [], story: 'full' }),
  // Version 6 keeps the picture's quality (what suits the device, as it was).
  5: (d) => ({ ...d, graphics: 'auto' }),
  // Version 7 keeps whether a cutscene's lines wait (as they always had).
  6: (d) => ({ ...d, lines: 'wait' }),
};

export function freshSave() {
  return { v: SAVE_VERSION, salvage: 0, parts: baseParts(), runs: 0, clears: 0, stages: Array.from({ length: CFG.STAGE_SLOTS }, () => ({ clears: 0, best: 0 })), seen: [], story: 'full', graphics: 'auto', lines: 'wait' };
}

const whole = (v, max = 1e9) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

// Bring whatever was stored up to date and into shape. Anything that is not
// a save gives a fresh one; a number out of range is brought back into it.
export function migrate(data, migrations = MIGRATIONS, version = SAVE_VERSION) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return freshSave();
  let d = { ...data }, v = Number.isInteger(d.v) ? d.v : 0;
  while (v < version) {
    const step = migrations[v];
    if (!step) return freshSave();           // too old to know how to read
    d = step(d);
    d.v = ++v;
  }
  const save = freshSave();
  save.salvage = whole(d.salvage);
  save.runs = whole(d.runs);
  save.clears = whole(d.clears);
  save.stages.forEach((st, i) => {
    const had = Array.isArray(d.stages) && d.stages[i] || {};
    st.clears = whole(had.clears);
    st.best = whole(had.best);
  });
  for (const s of SLOTS) {
    const mark = d.parts && Number.isInteger(d.parts[s.id]) ? d.parts[s.id] : 1;
    save.parts[s.id] = Math.min(topMark(s.id), Math.max(1, mark));
  }
  save.seen = Array.isArray(d.seen) ? [...new Set(d.seen.filter((id) => typeof id === 'string' && id.length <= 40))].slice(0, 200) : [];
  save.story = STORY.includes(d.story) ? d.story : 'full';
  save.graphics = GRAPHICS.includes(d.graphics) ? d.graphics : 'auto';
  save.lines = LINES.includes(d.lines) ? d.lines : 'wait';
  return save;
}

// storage: something with getItem and setItem, or nothing (then the save
// lasts only as long as the page).
export function loadSave(storage) {
  try {
    const text = storage && storage.getItem(SAVE_KEY);
    return migrate(text ? JSON.parse(text) : null);
  } catch { return freshSave(); }           // unreadable, or storage is not allowed
}

export function storeSave(storage, save) {
  try { if (storage) storage.setItem(SAVE_KEY, JSON.stringify(save)); return !!storage; }
  catch { return false; }                    // full, or not allowed: play on without it
}

// --- Which stages are open ------------------------------------------------------
// Stage n, counted from 1: the first always, and any other once the one before
// it has been cleared (or it has itself).
export function stageOpen(save, n) {
  return n === 1 || !!save.stages[n - 2]?.clears || !!save.stages[n - 1]?.clears;
}

// The furthest stage that is both open and in the game (there are `count`).
export function furthest(save, count) {
  let n = 1;
  for (let i = 2; i <= count; i++) if (stageOpen(save, i)) n = i;
  return n;
}

// A run of stage n is over. Practice is not to be recorded. Returns true if
// this is the first time the stage has been cleared.
export function record(save, n, { clear, score }) {
  const st = save.stages[n - 1];
  save.runs++;
  st.best = Math.max(st.best, Math.round(score));
  if (!clear) return false;
  save.clears++;
  return st.clears++ === 0;
}

// The stage menu: a place for every stage the game will have. names: of those
// that are in it so far. state: 'open' | 'locked' (in the game, and not opened
// yet) | 'coming' (not in the game yet). Only an open one gives its name away.
export function stageMenu(save, names) {
  return save.stages.map((st, i) => {
    const state = i >= names.length ? 'coming' : stageOpen(save, i + 1) ? 'open' : 'locked';
    return { n: i + 1, state, name: state === 'open' ? names[i] : null, best: state === 'open' ? st.best : 0, cleared: state === 'open' && st.clears > 0 };
  });
}

// --- The story ------------------------------------------------------------------
// A scene has been played. Returns true if that is the first time.
export function sawScene(save, id) {
  if (save.seen.includes(id)) return false;
  save.seen.push(id);
  return true;
}

// --- The options ----------------------------------------------------------------
// The options menu's rows, each a thing the save holds: what it is called, what
// it can be, and what each of those means.
export const OPTIONS = [
  { id: 'graphics', name: 'Graphics', choices: GRAPHICS, does: {
    auto: 'What suits this device.',
    low: 'For phones and older machines: a smaller picture, no reflections.',
    medium: 'Reflections and light in the air, drawn lightly.',
    high: 'Finer shadows and reflections, for a good graphics card.',
    ultra: 'Everything at its finest, for a fast graphics card.',
  } },
  { id: 'story', name: 'Story', choices: STORY, does: {
    full: 'Cutscenes, and the radio in flight.',
    radio: 'The radio only: no cutscenes.',
    off: 'Neither. The orders are still on the briefing.',
  } },
  { id: 'lines', name: 'Cutscene lines', choices: LINES, does: {
    wait: 'Each line stays up until you take the next.',
    auto: 'Each line moves on by itself, with time to read it.',
  } },
];

// The choice `step` places along from the one that is set, or itself at the
// end; or, going round, from the last to the first.
export function nextChoice(save, option, step, round = false) {
  const n = option.choices.length, i = option.choices.indexOf(save[option.id]) + step;
  return option.choices[round ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
}
