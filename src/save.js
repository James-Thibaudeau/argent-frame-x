// save.js — what is kept between visits: salvage, the parts fitted, and a
// few totals. It is one JSON object under one key, with a version number and
// a list of migrations that bring an older save up to date. No three.js and
// no DOM: the storage (the browser's localStorage, or a stand-in) is passed
// in, so the check can run it.

import { SLOTS, baseParts, topMark } from './parts.js';

export const SAVE_KEY = 'argent-frame-x.save';
export const SAVE_VERSION = 3;

// MIGRATIONS[n] turns a version n save into a version n + 1 save. A change to
// the format adds its step here and raises SAVE_VERSION.
export const MIGRATIONS = {
  // Version 2 has the shoulders slot, at its first mark.
  1: (d) => ({ ...d, parts: { ...d.parts, shoulders: 1 } }),
  // Version 3 has the blade slot, at its first mark.
  2: (d) => ({ ...d, parts: { ...d.parts, blade: 1 } }),
};

export function freshSave() {
  return { v: SAVE_VERSION, salvage: 0, parts: baseParts(), runs: 0, clears: 0, best: 0 };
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
  save.best = whole(d.best);
  for (const s of SLOTS) {
    const mark = d.parts && Number.isInteger(d.parts[s.id]) ? d.parts[s.id] : 1;
    save.parts[s.id] = Math.min(topMark(s.id), Math.max(1, mark));
  }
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
