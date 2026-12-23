// check.mjs — headless checks. No browser, no dependencies:  node tools/check.mjs
// Syntax of every source file, the path's geometry, the stage's data, and the
// simulation's rules (throttle, bounds, the blast door, the trigger, the
// homing lasers, the blade, the mech's power going out, the bosses (the dish's
// rival and the crab last), a test
// pilot that has to clear the stage), what the controls are called on each
// device, how the music is scheduled, and the progression: parts and what they
// do, salvage, the save, and threat.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { CFG, MUSIC, SOUND } from '../src/config.js';
import { MECH_PARTS } from '../src/art/mech_model.js';
import { RIVAL_PARTS } from '../src/art/rival_model.js';
import { makeRail, makeFrame } from '../src/rail.js';
import { makeStage, makeArena, ARENAS, PATHS, STAGE_COUNT, STAGE_LAST, STAGE_NAMES, FLOOR_MARGIN, carThings, FOE_LOOKS } from '../src/stage.js';
import { TRACK_KINDS, CLEARANCE, partsOf, sweepOf, fitTrack, trackClash, crashes, trackWarning, trainSpeed } from '../src/track.js';
import { createSim, step, gapHalfWidth, gapHalfHeight, gapMidY, inObstacle, underBarrage, dropPickup, spawn, movePlayerShots, reapEnemies } from '../src/sim.js';
import { companionAct, companionTarget, companionWarning, theMechs } from '../src/companion.js';
import { stoneWarning } from '../src/rockfall.js';
import { debrisWarning, heatWarning, scatter as burnScatter } from '../src/burn.js';
import { beamLength, BOSSES, nextPart } from '../src/arena.js';
import { cutPower, restorePower, online } from '../src/power.js';
import { STAND as RUN_STAND, onFoot, streetY, strikes } from '../src/run.js';
import { lancersAhead, streetWarning } from '../src/lancer.js';
import { bite, hullBetween, inFootprint, nearestOn, harm } from '../src/body.js';
import { standing, hallWarning } from '../src/hall.js';
import { fireBehind, pathWarning } from '../src/escape.js';
import { crosses } from '../src/plate.js';
import { batteryAt, inBand } from '../src/broadside.js';
import { kneeOf, offSweep, onHull, ringDue, sheltered, warning } from '../src/walker.js';
import { bears, flailDue, seesMech } from '../src/fallen.js';
import { underGun } from '../src/rival.js';
import { gunBears, locoWarning } from '../src/loco.js';
import { carWarning, pivotOf, ramFace, seen as seenFrom } from '../src/battlecar.js';
import { doorWarning, inBar, shaded } from '../src/door.js';
import { clearLine, locksOn } from '../src/lasers.js';
import { inReach, wouldCut, bladePose } from '../src/blade.js';
import { pilot, slowPilot } from '../src/pilot.js';
import { SCISSOR_CLEAR, bears as crabBears, crabWarning, lensOf, onShell } from '../src/crab.js';
import { DISH_ATTACKS, cutHits, dishWarning, inFan, inMark, shake, underBowl } from '../src/dish.js';
import { PAD, PAD_FAMILIES, padFamily, controlText, createTriggers, stickVector, rockerLabel, dashGauge, lockGauge, lockDashes, fullscreenLabel } from '../src/controls.js';
import { SLOTS, baseParts, topMark, nextMark, buy, loadout, threat, rank, payout } from '../src/parts.js';
import { SAVE_KEY, SAVE_VERSION, MIGRATIONS, freshSave, migrate, loadSave, storeSave, record, stageOpen, furthest, stageMenu, GRAPHICS, STORY, OPTIONS, nextChoice } from '../src/save.js';
import { SUITES, RIG, trackOf, notesAt, toneOf, createScore, intensity, scene } from '../src/score.js';
import { MOODS } from '../src/art/mood.js';
import { TIERS } from '../src/art/quality.js';
import { checkStory } from './check_story.mjs';
import { checkScenes } from './check_scenes.mjs';
import { MOMENTS } from './pictures.mjs';
import { SCENES } from '../src/story.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0, passed = 0;
function ok(name, cond, detail = '') {
  if (cond) { passed++; return; }
  failed++;
  console.log(`FAIL  ${name}${detail ? '  — ' + detail : ''}`);
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DT = CFG.STEP;
const NONE = { x: 0, y: 0, throttle: 0, fire: false, auto: false, lasers: false, blade: false, autoBlade: false, dash: false, lock: false };

// The box a turret stands on, if it stands on one: its base against the face
// its `where` says (a 'floor' one on top, a 'right' one on the left face, its
// base reaching right), within that face.
function seatOf(st, sp) {
  const near = (a, b) => Math.abs(a - b) < 0.01;
  return st.obstacles.find((o) => o.kind === 'box' && sp.s >= o.s0 && sp.s <= o.s1 && (
    sp.where === 'floor' ? near(sp.y, o.y1 + 0.6) && sp.x > o.x0 && sp.x < o.x1
      : sp.where === 'roof' ? near(sp.y, o.y0 - 0.6) && sp.x > o.x0 && sp.x < o.x1
        : sp.where === 'right' ? near(sp.x, o.x0 - 0.6) && sp.y > o.y0 && sp.y < o.y1
          : near(sp.x, o.x1 + 0.6) && sp.y > o.y0 && sp.y < o.y1)) || null;
}

function run(sim, seconds, input) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    step(sim, typeof input === 'function' ? input(sim, i) : input, DT);
    sim.events.length = 0;
  }
}

// --- Syntax ---------------------------------------------------------------
for (const dir of ['src', 'src/art', 'tools']) {
  let files = [];
  try { files = readdirSync(path.join(root, dir)); } catch { /* no such folder yet */ }
  for (const f of files) {
    if (!/\.m?js$/.test(f)) continue;
    try { execFileSync(process.execPath, ['--check', path.join(root, dir, f)], { stdio: 'pipe' }); passed++; }
    catch (e) { failed++; console.log(`FAIL  syntax ${dir}/${f}\n${e.stderr}`); }
  }
}

// --- The music ----------------------------------------------------------------
// score.js, run as the game runs it, with the notes it hands over written
// down. How it sounds has to be judged by ear: jukebox.html.
{
  const isNote = (n) => !['drone', 'pump', 'bus', 'band', 'fader'].includes(n.part);
  const mod12 = (n) => ((n % 12) + 12) % 12;
  const SETTINGS = [[0, 0, false], [0.5, 0.5, false], [1, 1, true], [1.5, 1, true]];

  // Every stage, practice arena and practice path names a suite, and has the
  // tracks it can call for: its path; a mid-boss's for a fight on the path or
  // an arena that says so; its boss's.
  const places = [
    ...Array.from({ length: STAGE_LAST }, (_, i) => [`stage ${i + 1}`, makeStage(i + 1)]),
    ...Object.keys(ARENAS).map((a) => [`arena ${a}`, makeStage(1, { arena: a })]),
    ...Object.keys(PATHS).map((p) => [`path ${p}`, makeStage(1, { path: p })]),
  ];
  const lacking = places.filter(([, st]) => !SUITES[st.music] || st.arenas.some((a) => !SUITES[a.music] || !SUITES[a.music][a.cue || 'boss'])
    || (st.holds.length && !SUITES[st.music].mid)
    || st.sections.some((q) => q.cue && q.cue !== 'drone' && !SUITES[st.music][q.cue]));
  ok('every stage, arena and path has the music it calls for', lacking.length === 0, lacking.map(([n]) => n).join(', '));
  const stageSuites = places.filter(([n]) => n.startsWith('stage')).map(([, st]) => st.music);
  ok('every stage has a suite of its own', new Set(stageSuites).size === stageSuites.length, stageSuites.join(', '));

  // Each stage's path has its own key and tempo (settled: the tempos vary by
  // stage), and every fight is faster than its stage's path.
  const paths = Object.keys(SUITES).map((s) => trackOf(s, 'path'));
  ok('each stage\'s path has a key and tempo of its own', new Set(paths.map((t) => `${t.key} ${t.bpm}`)).size === paths.length);
  ok('stage 1\'s path is 132 bpm in F minor', paths[0].bpm === 132 && paths[0].key === 'F aeolian');
  const slower = Object.keys(SUITES).filter((s) => ['mid', 'boss'].some((n) => SUITES[s][n] && trackOf(s, n).bpm < trackOf(s, 'path').bpm));
  ok('no fight is slower than its path', slower.length === 0, slower.join(', '));

  // Every track: eight bars; every note in its key; the loop comes round
  // without a seam; and its layers named as config has them.
  const tracks = Object.entries(SUITES).flatMap(([s, suite]) => Object.keys(suite).filter((n) => !['name', 'tone'].includes(n)).map((n) => trackOf(s, n)));
  const shape = [], outOfKey = [], seams = [], joins = [];
  for (const tr of tracks) {
    const id = `${tr.suite} ${tr.name}`;
    const lines = [...Object.values(tr.beat).flat().flatMap(([p]) => [].concat(p)), ...tr.bass.map((b) => b.line), ...(tr.broken ? [tr.broken] : [])];
    if (tr.chords.length !== 8 || lines.some((l) => l.length !== 16) || (tr.motif && tr.motif.length !== 8)) shape.push(id);
    if (tr.motif && tr.motif.some((bar) => bar.some(([at, , len]) => at + len > 16))) seams.push(id);
    const [first, last] = [tr.chords[0].root, tr.chords[7].root];
    if (![1, 2, 7, 10, 11].includes(mod12(last - first))) joins.push(id);
    try {
      for (const [drive, level, phase2] of SETTINGS) {
        for (let bar = 0; bar < 32; bar++) for (let i = 0; i < 16; i++) {
          for (const n of notesAt(tr, bar, i, { drive, level, phase2 })) {
            if ([].concat(n.n ?? []).some((p) => !tr.scale.has(mod12(p)))) outOfKey.push(`${id} ${n.part} bar ${bar}`);
            if (n.part === 'pad' && n.len > 16) seams.push(id);
          }
        }
      }
    } catch (e) { shape.push(`${id}: ${e.message}`); }
  }
  ok('every track is eight bars, its lines sixteen steps, its layers known', shape.length === 0, shape.join('; '));
  ok('every note is in its track\'s key, or one the track keeps', outOfKey.length === 0, outOfKey.slice(0, 5).join('; '));
  ok('no tune or chord runs past the end of its bar, so the loop has no seam', seams.length === 0, [...new Set(seams)].join(', '));
  ok('every track\'s last chord leads back to its first', joins.length === 0, joins.join(', '));

  // The instruments: no plain square or pulse wave, a sine only as an FM
  // carrier, a drum's body or the saturated sub; nothing slides.
  const oscs = [];
  const walk = (o, kind) => { for (const [k, v] of Object.entries(o)) { if (k === 'type' && typeof v === 'string') oscs.push([v, kind]); else if (v && typeof v === 'object') walk(v, kind); } };
  for (const [, part] of Object.entries(RIG)) { walk(part, part.kind); for (const t of part.types || []) oscs.push([t, part.kind]); }
  const plain = oscs.filter(([t, kind]) => /square|pulse/.test(t) || (t === 'sine' && !['fm', 'drum', 'saturated'].includes(kind)));
  ok('no instrument is a plain square, pulse or sine wave', plain.length === 0, plain.map(([t, k]) => `${t} (${k})`).join(', '));
  ok('no instrument slides between notes (a fight has no rising notes)', !JSON.stringify(RIG).includes('portamento'));

  // No note is dropped: at its busiest, no track asks a part for more notes at
  // once than it has voices, a note busy from when it is handed over until its
  // release is done.
  const crowded = [];
  for (const tr of tracks) {
    const release = (p) => (p === 'stab' && tr.tone.stabRelease) || RIG[p].envelope.release;
    for (const [drive, level, phase2] of SETTINGS) {
      const live = {};
      for (let bar = 0; bar < 16; bar++) for (let i = 0; i < 16; i++) {
        const t = (bar * 16 + i) * tr.step;
        for (const n of notesAt(tr, bar, i, { drive, level, phase2 })) {
          if (!RIG[n.part]?.voices) continue;
          const list = (live[n.part] ??= []);
          for (const p of [].concat(n.n)) list.push([t - MUSIC.AHEAD, t + n.len * tr.step + release(n.part) + 0.05]);
          const busy = list.filter(([a, b]) => a <= t && b > t).length;
          if (busy > RIG[n.part].voices) crowded.push(`${tr.suite} ${tr.name} ${n.part} ${busy}`);
        }
      }
    }
  }
  ok('no track asks a part for more notes at once than it has voices', crowded.length === 0, [...new Set(crowded)].slice(0, 5).join('; '));

  // Layers grow with drive and with intensity; the filters never close as it rises.
  const count = (tr, o) => { let c = 0; for (let bar = 0; bar < 32; bar++) for (let i = 0; i < 16; i++) c += notesAt(tr, bar, i, o).length; return c; };
  const thin = paths.filter((tr) => !(count(tr, { drive: 0 }) < count(tr, { drive: 0.5 }) && count(tr, { drive: 0.5 }) < count(tr, { drive: 1 }) && count(tr, { drive: 1 }) < count(tr, { drive: 1.3 })));
  ok('every path fills out with speed', thin.length === 0, thin.map((t) => t.suite).join(', '));
  const arpsAt = (tr, level) => { let c = 0; for (let bar = 0; bar < 8; bar++) for (let i = 0; i < 16; i++) c += notesAt(tr, bar, i, { drive: 1, level }).filter((n) => n.part === 'arp').length; return c; };
  const lead = tracks.filter((tr) => !(arpsAt(tr, 0) === 0 && arpsAt(tr, 0.2) === 0 && arpsAt(tr, 0.5) > 0 && arpsAt(tr, 1) > arpsAt(tr, 0.5) * 1.5));
  ok('the arp lead is silent at low intensity, and comes in and doubles with it', lead.length === 0, lead.map((t) => `${t.suite} ${t.name}`).join(', '));
  const tones = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => toneOf(k, 1, { lfoBars: 2 }));
  ok('intensity only opens the filters and sharpens the bass', ['padLo', 'padHi', 'bassCut', 'bassIndex', 'arpCut', 'lfoHz'].every((key) => tones.every((t, i) => i === 0 || t[key] >= tones[i - 1][key])) && tones[5].padHi > tones[0].padHi * 4);

  // Intensity is the mech's locks, out of what its emitters take.
  const mech = (locks, laserMax, power = true) => ({ player: { locks: new Array(locks).fill({}), laserMax, power } });
  ok('intensity is the share of the mech\'s locks', intensity(mech(0, 4)) === 0 && intensity(mech(2, 4)) === 0.5 && intensity(mech(4, 4)) === 1 && intensity(mech(0, 0)) === 0 && intensity(mech(3, 4, false)) === 0);

  // Which track the moment wants.
  const s3 = makeStage(3), s4 = makeStage(4), s5 = makeStage(5), deck = makeStage(1, { arena: 'deck' });
  const at = (st, o) => scene({ mode: 'path', boss: null, outside: null, blackout: false, player: { s: 100 }, ...o }, st);
  const want = (st, o) => { const w = at(st, o); return `${w.suite} ${w.track}${w.dark ? ' dark' : ''}${w.chase ? ' chase' : ''}`; };
  ok('the path wants its path track', want(s3, {}) === 'veyra path');
  ok('...the dark with the power out', want(s3, { blackout: true }) === 'veyra path dark');
  ok('...a fight on the path its mid-boss track', want(s5, { mode: 'held', boss: {} }) === 'sorrel mid');
  ok('...an arena its boss track', want(s3, { mode: 'arena', boss: {} }) === 'veyra boss' && want(deck, { mode: 'arena', boss: {} }) === 'ilmara boss');
  ok('...stage 4\'s way out its fight\'s track, at its busiest', want(s4, { outside: { s: s4.out.from }, player: { s: s4.out.from + 10 } }) === 'dawn boss chase'
    && want(s4, { outside: { s: s4.out.from }, player: { s: s4.out.mouth + 10 } }) === 'dawn path');

  // The sequencer, as the game runs it.
  const clock = { t: 0 }, made = [];
  const score = createScore();
  const emit = (n) => made.push({ ...n, asked: clock.t });
  const frameOf = (o) => ({ running: true, suite: 'meridian', track: 'path', drive: 1, ...o });
  const play = (seconds, o = {}) => { made.length = 0; for (let i = 0; i < seconds * 60; i++) { clock.t += 1 / 60; score.update(clock.t, frameOf(o), emit); } return made.slice(); };
  const notes = (list) => list.filter(isNote);
  const everything = [], keep = (list) => { everything.push(...list); return notes(list); };
  const path = trackOf('meridian', 'path'), song = 32 * 16 * path.step;

  ok('nothing plays before a run', notes(play(5, { running: false })).length === 0);
  const slow = keep(play(song, { drive: CFG.THROTTLE_MIN })).length, cruise = keep(play(song, { drive: 1 })).length;
  const fast = keep(play(song, { drive: CFG.THROTTLE_MAX })).length, boost = keep(play(song, { drive: CFG.THROTTLE_MAX + CFG.BOOST_ADD })).length;
  ok('the music fills out with speed', slow > 0 && cruise > slow * 1.2 && fast > cruise * 1.2 && boost > fast, `${slow}, ${cruise}, ${fast}, ${boost} sounds`);
  ok('no notes while paused', keep(play(10, { running: false })).length === 0);
  ok('the music comes back after a pause', keep(play(1)).length > 5);
  const usual = keep(play(2)).length;
  clock.t += 60;                            // a minute with no frames
  made.length = 0; score.update(clock.t, frameOf({}), emit);
  ok('no burst of missed notes after a gap', notes(made).length < usual / 2, `${notes(made).length} at once, against ${usual} in two seconds`);

  // Locks bring in the arp lead; it holds a bar after a launch before it falls.
  const bar = 16 * path.step;
  score.setIntensity(0); keep(play(6));
  const quiet = keep(play(bar * 4)).filter((n) => n.part === 'arp').length;
  score.setIntensity(1); keep(play(2));
  const locked = keep(play(bar * 4)).filter((n) => n.part === 'arp').length;
  score.setIntensity(0); keep(play(bar * 0.5));
  const held = score.state.level;
  keep(play(bar * 4));
  ok('locks bring in the arp lead', quiet === 0 && locked > 40, `${quiet} then ${locked}`);
  ok('...which holds a bar after a launch, then falls away', held > 0.9 && score.state.level < held * 0.5, `${held.toFixed(2)} then ${score.state.level.toFixed(2)}`);

  // The run in the dark: the track stops, but for a slow kick, and builds up
  // again over two bars.
  const bar4 = bar * 4, dark = (seconds, out) => keep(play(seconds, { drive: 0.6, dark: out }));
  dark(bar4, false);
  const lit = dark(bar4, false).length, out = dark(bar4, true);
  ok('with the power out on the path only a slow kick is left of the music', out.length >= 4 && out.length <= 9 && out.every((n) => n.part === 'street'), `${out.length} sounds in four bars, against ${lit}`);
  // By the bar the sequencer was in: the rest of the one the power came back
  // in is still the dark's; then the bass and arpeggio, then all of it.
  const lights = dark(bar * 6, false), byBar = [];
  for (const n of lights) { if (!byBar.length || byBar.at(-1)[0].bar !== n.bar) byBar.push([]); byBar.at(-1).push(n); }
  while (byBar.length && byBar[0].every((n) => n.part === 'street')) byBar.shift();
  const bars = byBar.map((b) => b.length);
  ok('...and it builds up again when the power is back', bars[0] > out.length / 4 * 5 && bars[0] < lit / 4 * 4 && bars[3] >= lit / 4 * 0.8 && bars[3] <= lit / 4 * 1.25, `${bars.join(', ')} a bar, against ${(lit / 4).toFixed(0)}`);

  // Into the arena: the lead-in, the tempo going over to the boss's, the drop.
  const boss = trackOf('meridian', 'boss'), leadIn = -boss.first * 16 * 15 / ((path.bpm + boss.bpm) / 2);
  score.consume([{ type: 'arena' }]);
  const intro = keep(play(leadIn, { track: 'boss', drive: 1 }));
  const calm = keep(play(leadIn * 4, { track: 'boss', drive: 0.6 })).length / 4;
  ok('a boss\'s track builds up, then drops', intro.length > 0 && calm > intro.length * 1.5 && everything.filter((n) => n.part === 'boom').length === 1, `${intro.length} sounds, then ${calm} in the same time`);
  const kicks = intro.filter((n) => n.part === 'kick' && n.v === 1).map((n) => n.t);
  const beats = kicks.slice(1).map((t, i) => t - kicks[i]);
  ok('...the tempo going over from the path\'s to the boss\'s in its lead-in', beats.length >= 2 && beats[0] > beats.at(-1) && Math.abs(beats[0] - 8 * path.step) < 0.02);
  score.consume([{ type: 'phase' }]);
  play(5, { track: 'boss', drive: 0.6 });
  const red = keep(play(leadIn * 4, { track: 'boss', drive: 0.6 })).length / 4;
  ok('the second phase is busier', red > calm * 1.1, `${calm} then ${red}`);
  score.consume([{ type: 'bossdown', kind: 'warden' }]);
  ok('only the drone once the boss is down', keep(play(MUSIC.REST - 0.5, { track: 'boss', drive: 0.6 })).length === 0);
  score.consume([{ type: 'clear' }]);
  play(1, { running: false });
  ok('another run starts the music again', keep(play(1)).length > 5);

  // A fight on the path: the mid-boss's track after a bar's lead-in; and when
  // it is won, a bar of the drone, then the path again from the top.
  const car = trackOf('sorrel', 'mid');
  keep(play(4, { suite: 'sorrel' }));
  score.consume([{ type: 'hold' }]);
  const into = keep(play(16 * car.step * 3, { suite: 'sorrel', track: 'mid' }));
  ok('a mid-boss\'s track comes in after a bar\'s lead-in, with a drop', into.filter((n) => n.part === 'boom').length === 1 && into.some((n) => n.part === 'stab'));
  score.consume([{ type: 'bossdown', kind: 'battlecar', held: true }]);
  const won = keep(play(16 * car.step * 0.9, { suite: 'sorrel' })), on = keep(play(16 * car.step * 1.5, { suite: 'sorrel' }));
  ok('...and once it is won, a bar of the drone, then the path from the top', won.length === 0 && on.some((n) => n.part === 'crash'));

  ok('notes are scheduled just ahead, never late', everything.filter(isNote).every((n) => n.t >= n.asked - 1e-6 && n.t <= n.asked + MUSIC.AHEAD + 0.1));
  ok('every note has an end', everything.filter(isNote).every((n) => n.d > 0 && n.d < 5));
  const bad = everything.filter((n) => [n.t, n.d ?? 0, n.v ?? 0, ...[].concat(n.n ?? [])].some((v) => !Number.isFinite(v)) || (n.v !== undefined && (n.v < 0 || n.v > 1)));
  ok('every number handed to the sound is usable', bad.length === 0, `${bad.length} are not`);

  // Under a cutscene: only the drone and the pad, in every suite and track;
  // and the build-up into a fight begins as the scene ends, not at the gate.
  const { UNDER, underScene } = await import('../src/score.js');
  const run = (suite = 'meridian') => {
    const c = { t: 0 }, sc = createScore(), out = [];
    const go = (seconds, o = {}) => { const from = out.length; for (let i = 0; i < seconds * 60; i++) { c.t += 1 / 60; sc.update(c.t, { running: true, suite, track: 'path', drive: 1, ...o }, (n) => out.push({ ...n, asked: c.t })); } return out.slice(from); };
    return { go, sc, now: () => c.t };
  };
  const parts = (list) => new Set(list.filter(isNote).map((n) => n.part));
  const quietUnder = [];
  for (const tr of tracks) {
    const r = run(tr.suite), heard = r.go(16 * tr.step * 4, { track: tr.name, show: true });
    const p = [...parts(heard)];
    if (p.some((x) => !UNDER.parts.includes(x)) || !p.includes('pad') || !heard.some((n) => n.part === 'drone')) quietUnder.push(`${tr.suite} ${tr.name}: ${p.join(' ')}`);
  }
  ok('under a scene every track is its drone and pad, and not silence', quietUnder.length === 0 && UNDER.parts.join() === 'pad', quietUnder.slice(0, 4).join('; '));
  ok('...which is what the score keeps of a bar of notes', underScene(notesAt(path, 0, 0, { drive: 1, level: 1 })).every((n) => n.part === 'pad') && underScene(notesAt(path, 0, 0, { drive: 1 })).length === 1);

  const booms = (list) => list.filter((n) => n.part === 'boom');
  const leadOf = (from, to) => [-boss.first * 16 * 15 / Math.max(from, to), -boss.first * 16 * 15 / Math.min(from, to)];
  const within = (dt, [a, b]) => dt > a * 0.95 && dt < b + 4 * 15 / Math.min(path.bpm, boss.bpm) + MUSIC.AHEAD;
  {
    // At the gate with no scene: the lead-in from the gate.
    const r = run(); r.go(4); r.sc.consume([{ type: 'arena' }]);
    const gate = r.now(), after = r.go(8, { track: 'boss' }), b = booms(after);
    ok('with no scene the build-up into a fight begins at the gate', b.length === 1 && within(b[0].t - gate, leadOf(path.bpm, boss.bpm)), b.map((n) => (n.t - gate).toFixed(2)).join());
  }
  {
    // A scene at the gate: over it the drone and pad; the lead-in once it ends.
    const r = run(); r.go(4); r.sc.consume([{ type: 'arena' }]);
    const during = r.go(6, { track: 'boss', show: true }), end = r.now(), after = r.go(8, { track: 'boss' }), b = booms(after);
    ok('a scene at a fight\'s gate plays over the drone and pad', [...parts(during.filter((n) => n.t > during[0].asked + 1.2))].every((x) => x === 'pad') && booms(during).length === 0
      && during.some((n) => n.part === 'band' && n.v === 0 && n.tau === UNDER.fade));
    ok('...and the build-up into the fight begins as the scene ends', b.length === 1 && within(b[0].t - end, leadOf(path.bpm, boss.bpm)) && after.some((n) => n.part === 'band' && n.v === 1), b.map((n) => (n.t - end).toFixed(2)).join());
  }
  {
    // The scene coming up a frame after the lead-in has begun: it begins again after.
    const r = run(); r.go(4); r.sc.consume([{ type: 'arena' }]);
    r.go(1 / 60, { track: 'boss' });
    const during = r.go(6, { track: 'boss', show: true }), end = r.now(), b = booms(r.go(8, { track: 'boss' }));
    ok('...even a frame after the gate, the lead-in starts over as it ends', booms(during).length === 0 && b.length === 1 && within(b[0].t - end, leadOf(boss.bpm, boss.bpm)), b.map((n) => (n.t - end).toFixed(2)).join());
  }
  {
    // A scene as a stage begins: the drone and pad, then the path from the top.
    const r = run(), during = r.go(5, { show: true }), end = r.now(), after = r.go(2);
    const crash = after.find((n) => n.part === 'crash');
    ok('a scene as a stage begins leads into the path\'s track from the top', [...parts(during)].every((x) => x === 'pad') && !!crash && crash.t - end < 4 * path.step + MUSIC.AHEAD + 0.05 && after.filter((n) => n.part === 'kick').length > 3);
  }
  {
    // A scene in the middle of a fight that goes on after it: back on the next beat, no second drop.
    const r = run(); r.go(2); r.sc.consume([{ type: 'arena' }]); r.go(8, { track: 'boss' });
    r.go(4, { track: 'boss', show: true });
    const end = r.now(), after = r.go(4, { track: 'boss' }), kick = after.find((n) => n.part === 'kick');
    ok('a scene in the middle of a fight lets it back in with no second build-up', booms(after).length === 0 && !!kick && kick.t - end < 4 * boss.step + MUSIC.AHEAD + 0.05);
  }
  {
    // A fight on the path: its bar of lead-in once the scene at it ends.
    const r = run('sorrel'); r.go(4); r.sc.consume([{ type: 'hold' }]);
    const during = r.go(5, { track: 'mid', show: true }), end = r.now(), b = booms(r.go(6, { track: 'mid' }));
    ok('...and so for a fight on the path', [...parts(during.filter((n) => n.t > during[0].asked + 1.2))].every((x) => x === 'pad') && b.length === 1 && b[0].t - end > 16 * car.step * 0.95 && b[0].t - end < 20 * car.step + MUSIC.AHEAD);
  }
  {
    // Paused in a scene, and played again: still under it, the track it held.
    const r = run(); r.go(4); r.sc.consume([{ type: 'arena' }]);
    r.go(2, { track: 'boss', show: true }); r.go(1, { track: 'boss', show: true, running: false });
    const back = r.go(3, { track: 'boss', show: true }), b = booms(r.go(8, { track: 'boss' }));
    ok('...a pause in a scene keeps it under, and the build-up for its end', [...parts(back.filter((n) => n.t > back[0].asked + 1.2))].every((x) => x === 'pad') && b.length === 1);
  }

  // Helm's voice: low, about a second, the same every time, and in no key: its
  // partials are a quarter-tone or so from any note, so no suite has them.
  const { HELM, RADIO } = await import('../src/audio.js');
  const cents = (f) => { const n = 12 * Math.log2(f / 440); return Math.abs(n - Math.round(n)) * 100; };
  ok('Helm\'s voice is low, about a second long, and in no key', HELM.partials[0][1] < 120 && HELM.dur >= 0.8 && HELM.dur <= 1.5
    && HELM.partials.every(([, f0, f1, , d]) => cents(f0) >= 25 && f1 < f0 && f0 / f1 < 2 ** (1 / 12) && d <= HELM.dur)
    && HELM.partials.some(([, a], i) => HELM.partials.some(([, b], j) => j !== i && Math.abs(a - b) > 1 && Math.abs(a - b) < 4)));
  ok('the radio\'s click is far under a rifle shot', RADIO.click[1] < 0.05 && RADIO.chirp[4] < 0.05 / 2 && RADIO.chirp[3] < 0.1);
}

// --- The sounds -------------------------------------------------------------
// sfx.js, played on a stand-in for the browser's audio that writes down every
// number it is handed. How they sound has to be judged by ear: jukebox.html.
{
  const { createSfx, SAMPLES, sampleName } = await import('../src/sfx.js');
  const NOW = 10, RATE = 48000;
  let said = [], sources = [];
  const playing = [];     // every source started and not yet ended
  const param = (name) => {
    const p = { value: 0, last: -Infinity };
    const note = (kind, late) => (v, t, c = 1) => { said.push({ name, kind, v, t, c, back: !late && t < p.last - 1e-9 }); if (!late) p.last = Math.max(p.last, t); };
    return Object.assign(p, { setValueAtTime: note('set'), exponentialRampToValueAtTime: note('exp'), linearRampToValueAtTime: note('lin'), setTargetAtTime: note('target', true), cancelScheduledValues: (t) => { p.last = -Infinity; said.push({ name, kind: 'cancel', v: 1, t, c: 1 }); } });
  };
  // What is wired to what is written down too: `ins` is what plays into a node.
  const made = () => {
    const n = { ins: new Set(), outs: new Set(), type: '', loop: false, buffer: null, curve: null, from: null, to: null, onended: null };
    n.connect = (to) => { n.outs.add(to); to.ins?.add(n); return to; };
    n.disconnect = () => { for (const to of n.outs) to.ins?.delete(n); n.outs.clear(); };
    for (const k of ['gain', 'frequency', 'detune', 'Q', 'pan']) n[k] = param(k);
    n.start = (t = NOW, off = 0) => { n.from = t; n.off = off; sources.push(n); playing.push(n); };
    n.stop = (t) => { n.to = t; };
    return n;
  };
  const ctx = { currentTime: NOW, sampleRate: RATE, destination: made(), createBuffer: (ch, len) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / RATE, getChannelData: (c) => d[c] }; } };
  const rooms = [];
  for (const k of ['Gain', 'Oscillator', 'BufferSource', 'BiquadFilter', 'WaveShaper', 'Convolver', 'StereoPanner']) ctx[`create${k}`] = made;
  ctx.createConvolver = () => { const n = made(); rooms.push(n); return n; };
  const band = made(), sfx = createSfx(ctx, ctx.destination, { music: band });
  // The bus is what plays into the destination, and with nothing sounding
  // only the two rooms' returns play into it. A sound ends when its sources
  // do: over() is the browser saying so.
  const [bus] = ctx.destination.ins, idle = bus.ins.size;
  const onBus = () => bus.ins.size - idle + rooms.reduce((n, r) => n + r.ins.size, 0);
  const over = () => { for (const n of playing.splice(0)) if (n.onended) n.onended(); };

  const all = Object.values(SAMPLES).flat(), sampled = new Set(all.map((e) => e.type));
  ok('every sound has a sample to be heard by, and every sample a sound', sfx.names.every((n) => sampled.has(n)) && all.every((e) => sfx.names.includes(e.type))
    && sfx.attacks.every((a) => all.some((e) => e.type === 'windup' && e.attack === a)), sfx.names.filter((n) => !sampled.has(n)).join());
  ok('...each under a name of its own', new Set(all.map(sampleName)).size === all.length);

  // Every number handed to the audio is one it can use: finite, at or after
  // now, a ramp never to nothing nor back in time, a pitch one that can be
  // heard, a source stopped after it starts.
  const bad = [], heavy = [], nodes = {}, left = [], off = [];
  let most = 0;
  for (const e of all) {
    said = []; sources = [];
    const before = sfx.made, name = sampleName(e);
    if (!sfx.play(e)) { bad.push(`${name} did not play`); continue; }
    nodes[name] = sfx.made - before;
    // While it sounds it is on the bus, and counted; ended, nothing of it is.
    if (sources.length && !(onBus() > 0 && sfx.live > 0)) off.push(name);
    most = Math.max(most, sfx.live);
    over();
    if (onBus() !== 0 || sfx.live !== 0) left.push(name);
    const wrong = said.find((x) => ![x.v, x.t, x.c].every(Number.isFinite) || x.t < NOW - 1e-9 || x.back || x.c <= 0 || (x.kind === 'exp' && x.v <= 0)
      || (x.name === 'frequency' && (x.v <= 0 || x.v > RATE / 2)) || (x.name === 'gain' && x.kind !== 'target' && x.v < 0) || (x.name === 'pan' && Math.abs(x.v) > 1));
    const src = sources.find((n) => !Number.isFinite(n.from) || n.from < NOW || !(n.to > n.from) || !Number.isFinite(n.off) || n.off < 0);
    if (wrong) bad.push(`${name}: ${wrong.name} ${wrong.kind} ${wrong.v} at ${wrong.t}`);
    else if (src) bad.push(`${name}: a source from ${src.from} to ${src.to}`);
    else if (!sources.length && !['chargedrop'].includes(e.type)) bad.push(`${name} is silent`);
    if (nodes[name] > 400) heavy.push(`${name} ${nodes[name]}`);
  }
  ok('every number handed to the audio is usable, for every sound', bad.length === 0, bad.slice(0, 4).join('; '));
  ok('no sound is more than the browser should be asked for at once', heavy.length === 0, heavy.join());
  // What has ended and is still wired in is not heard, and is still worked
  // out, every moment, until the browser clears it away: on a page hard at
  // work, minutes. By the thousand they stop the audio keeping up.
  ok('every sound is on the bus while it sounds', bus && idle === 2 && rooms.length === 2 && off.length === 0, off.slice(0, 4).join());
  ok('...and off it the moment its last source has ended', left.length === 0, left.slice(0, 4).join());
  sources = [];
  sfx.fire(1); sfx.wind(1);
  const lasting = onBus();
  sfx.fire(0); sfx.wind(0); over();
  ok('...as the fire\'s roar and the wind are, let go', lasting === 3 && onBus() === 0, `${lasting} wired in, then ${onBus()}`);
  ok('...and the commonest are light: a rifle shot, a hit, a step, an enemy\'s shot', ['fire 1', 'hit', 'step', 'efire'].every((n) => nodes[n] > 0 && nodes[n] <= 40), ['fire 1', 'hit', 'step', 'efire'].map((n) => `${n} ${nodes[n]}`).join(', '));

  // Of ten of one kind in a step, only a few are played.
  said = []; sources = [];
  sfx.consume(Array.from({ length: 10 }, () => ({ type: 'kill' })));
  const three = sources.length;
  sources = [];
  sfx.consume([{ type: 'kill' }]);
  ok('of many of one kind in a step only a few are played', three === sources.length * 3, `${three} sources for ten, ${sources.length} for one`);
  // Nor are more on the bus at once than the audio thread can be sure of
  // carrying: half way there one of a kind is enough, and there nothing new
  // begins until something ends.
  const one = sources.length, tenKills = () => { sources = []; sfx.consume(Array.from({ length: 10 }, () => ({ type: 'kill' }))); return sources.length; };
  over();
  const steps = (until) => { for (let n = 0; n < 5000 && sfx.live < until; n++) sfx.consume([all[n % all.length]]); return sfx.live; };
  const half = steps(SOUND.VOICES / 2), few = tenKills();
  const full = steps(SOUND.VOICES), none = tenKills(), top = steps(Infinity);
  over();
  ok('no more sounds are on the bus at once than the audio can carry', half >= SOUND.VOICES / 2 && few === one && full >= SOUND.VOICES && none === 0 && top === full && top < SOUND.VOICES + most && tenKills() === one * 3,
    `${few / one} of ten kills half way, ${none / one} at the top; ${top} on the bus at most, of ${SOUND.VOICES} and a sound's ${most}`);
  over();

  // What is cut short is: the charge by letting go, a gathering by what it warned of.
  const shuts = (first, then) => { sfx.play(first); said = []; sfx.play(then); return said.some((x) => x.kind === 'target' && x.name === 'gain' && x.v === 0); };
  ok('the rifle\'s charge is cut short by letting go, and a gathering by what it warned of',
    shuts({ type: 'charging' }, { type: 'chargedrop' }) && shuts({ type: 'windup', attack: 'pulse', time: 2 }, { type: 'pulse' }) && shuts({ type: 'windup', attack: 'sweep', time: 2 }, { type: 'stagger' })
    && !shuts({ type: 'chargedrop' }, { type: 'chargedrop' }));

  // The biggest sounds turn the music down, and let it come back; a rifle shot does not.
  const ducks = (e) => { said = []; band.gain.last = -Infinity; sfx.play(e); const g = said.filter((x) => x.name === 'gain' && x.kind === 'target' && x.v > 0); return g.some((x) => x.v < 1) && g[g.length - 1].v === 1; };
  ok('the music stands back for the biggest sounds and comes up again, and not for a shot', ducks({ type: 'bossdown', kind: 'warden' }) && ducks({ type: 'hurt' }) && !ducks({ type: 'fire', weapon: 1 }));

  // Everything is on the audio's own clock (a timer would go on while the
  // page is hidden and the audio stopped), and nothing is a bare square wave
  // but the beat of a gathering, which is not heard itself.
  const src = readFileSync(path.join(root, 'src/sfx.js'), 'utf8');
  ok('no sound waits on a timer', !/setTimeout|setInterval/.test(src) && !/setTimeout|after\(/.test(readFileSync(path.join(root, 'src/audio.js'), 'utf8')));
  ok('no sound is a bare square wave', (src.match(/'square'/g) || []).length === 1 && src.includes("lfo.type = 'square'"));
}

// --- The path ---------------------------------------------------------------
const stage = makeStage();
const rail = makeRail(stage.railPoints, 2, stage.arena.entryS);
{
  ok('the path ends at the arena gate', Math.abs(rail.length - stage.arena.entryS) < 2.01 && stage.arena.entryS > stage.length + 100, `path ${rail.length}, gate ${stage.arena.entryS}`);
  const f = makeFrame(), a = [0, 0, 0], b = [0, 0, 0];
  let worstFrame = 0, worstStep = 0, worstBend = 0;
  const g = makeFrame();
  for (let s = 0; s < stage.length; s += 5) {
    rail.frame(s, f);
    const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    worstFrame = Math.max(worstFrame, Math.abs(dot(f.t, f.r)), Math.abs(dot(f.t, f.u)), Math.abs(dot(f.r, f.u)),
      Math.abs(Math.hypot(...f.t) - 1), Math.abs(Math.hypot(...f.r) - 1), Math.abs(Math.hypot(...f.u) - 1));
    rail.toWorld(s, 0, 0, a); rail.toWorld(s + 1, 0, 0, b);
    worstStep = Math.max(worstStep, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) - 1));
    // How much the path turns per unit, times the tube's half-width: must be
    // small or path coordinates would fold over themselves on the inside of a bend.
    rail.frame(s + 5, g);
    const bend = Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) / 5;
    worstBend = Math.max(worstBend, bend * (stage.tubeHW(s) + 4));
  }
  ok('path frames are square', worstFrame < 0.02, `off by ${worstFrame.toFixed(4)}`);
  ok('one unit of distance is one unit of world', worstStep < 0.02, `off by ${worstStep.toFixed(4)}`);
  ok('bends are gentle for the tube width', worstBend < 0.15, `bend x half-width ${worstBend.toFixed(3)}`);
}

// --- The stage's data -------------------------------------------------------
{
  let jump = 0;
  for (let s = 0; s < stage.length; s += 1) jump = Math.max(jump, Math.abs(stage.tubeHW(s + 1) - stage.tubeHW(s)), Math.abs(stage.tubeHH(s + 1) - stage.tubeHH(s)));
  ok('tube size changes smoothly', jump < 0.2, `jump of ${jump.toFixed(3)} in one unit`);
  ok('spawns in order', stage.spawns.every((sp, i) => i === 0 || stage.spawns[i - 1].at <= sp.at));
  ok('obstacles in order', stage.obstacles.every((o, i) => i === 0 || stage.obstacles[i - 1].s0 <= o.s0));
  for (const o of stage.obstacles) {
    ok('obstacle inside the stage', o.s0 > 300 && o.s1 < stage.length - 100, `at ${o.s0}`);
    if (o.kind === 'gate') {
      const hw = stage.tubeHW(o.s0), hh = stage.tubeHH(o.s0);
      const roomX = Math.min(o.gx + o.gw, hw) - Math.max(o.gx - o.gw, -hw);
      const roomY = Math.min(o.gy + o.gh, hh) - Math.max(o.gy - o.gh, -hh);
      ok('gate gap fits the mech', roomX > CFG.PLAYER_RADIUS * 2 + 1.5 && roomY > CFG.PLAYER_RADIUS * 2 + 1.5, `gate at ${o.s0}: ${roomX.toFixed(1)} x ${roomY.toFixed(1)}`);
    }
  }
  for (const sp of stage.spawns) {
    if (sp.type !== 'turret') continue;
    ok('turret inside the tube', Math.abs(sp.x) < stage.tubeHW(sp.s) && Math.abs(sp.y) < stage.tubeHH(sp.s), `turret at ${sp.s}`);
    ok('turret not inside an obstacle', !stage.obstacles.some((o) => sp.s > o.s0 - 3 && sp.s < o.s1 + 3 && o.kind === 'box' && sp.x > o.x0 - 2 && sp.x < o.x1 + 2 && sp.y > o.y0 - 2 && sp.y < o.y1 + 2), `turret at ${sp.s}`);
  }
}

// --- The list of stages (src/stage.js) ---------------------------------------
// What must hold for every stage in the list, whatever is in it. The blocks
// around this one fly stage 1.
{
  const data = (st) => JSON.stringify(st);   // leaves out the functions
  const refuses = (n) => { try { makeStage(n); return false; } catch (err) { return err instanceof RangeError; } };
  ok('there is at least one stage', STAGE_COUNT >= 1);
  ok('asking for no stage in particular gives stage 1', stage.number === 1 && data(makeStage()) === data(makeStage(1)));
  ok('a stage that is not in the list is refused', refuses(0) && refuses(STAGE_LAST + 1) && refuses(1.5) && refuses('1'));
  // Stages not in the menu yet (stage 6) are held to the same.
  for (let n = 1; n <= STAGE_LAST; n++) {
    const st = makeStage(n), A = st.arena, Z = st.arenas.at(-1), at = `stage ${n}`;
    ok('a stage knows its number and name', st.number === n && typeof st.name === 'string' && st.name.length > 0, at);
    ok('a stage is built the same every time', data(makeStage(n)) === data(st), at);
    ok('a stage has everything the game reads from it', ['sectionIndex', 'sectionValue', 'tubeHW', 'tubeHH'].every((k) => typeof st[k] === 'function')
      && [st.railPoints, st.sections, st.obstacles, st.spawns, st.places, ...st.arenas.map((a) => a.cover)].every(Array.isArray) && st.length > 0, at);
    // Where the path goes on past the arena's far door (stage 4), the sections
    // of the way out (`out`) come after the rest, and are inside it.
    const way = st.out ? st.out.to : st.length;
    ok('sections start at 0 and run in order, inside the stage', st.sections[0].from === 0
      && st.sections.every((sec, i) => i === 0 || sec.from > st.sections[i - 1].from) && st.sections.at(-1).from <= way
      && st.sections.every((sec) => (sec.out ? !!st.out && sec.from >= st.out.from : sec.from <= st.length)), at);
    ok('a way out begins at the last arena\'s far door and ends past it', !st.out || (Z.exitS === Z.cs + Z.radius && st.out.from === Z.exitS
      && st.out.to > st.out.from + 300 && st.out.mouth > st.out.from && st.out.mouth <= st.out.to && Z.door.hw > 0 && Z.door.hh > 0), at);
    ok('every section has a kind, a size and a name', st.sections.every((sec) => ['open', 'canyon', 'tunnel'].includes(sec.kind)
      && sec.hw > 0 && sec.hh > 0 && sec.name && sec.open + sec.wall === 1 && sec.roof <= sec.wall), at);
    ok('the tube is the stage\'s own', st.sections.every((sec, i) => st.sectionIndex(sec.from) === i)
      && st.tubeHW(0) === st.sections[0].hw && st.tubeHH(0) === st.sections[0].hh && st.sectionValue(0, 'hw') === st.tubeHW(0), at);
    // An arena before the last is in the middle of the path, and is left by a
    // way on (over its far rim: stage 6's dish), before the next is come to.
    ok('the last arena is past the end of the stage, and each is round its middle', Z.entryS > st.length + 100
      && st.arenas.every((a) => a.cs === a.entryS + a.radius && a.topY > a.floorY), at);
    ok('an arena before the last has a way on, and the next is past it', st.arenas.every((a, i) => a === Z
      || (a.exitS === a.cs + a.radius && a.exitS < st.length && st.arenas[i + 1].entryS > a.exitS + 300)), at);
    ok('the path reaches the last arena\'s gate', Math.abs(makeRail(st.railPoints, 2, Z.entryS).length - Z.entryS) < 2.01, at);
    // Its middle is inside: the podium of a building on the plaza's edge stands against the wall, and into it.
    // At the dish the bowl is cover off the floor, as boxes.
    for (const A of st.arenas) ok('cover stands inside the arena, on its floor', A.cover.length > 0 && A.cover.every((p) =>
      Math.hypot((p.s0 + p.s1) / 2 - A.cs, (p.x0 + p.x1) / 2 - A.cx) < A.radius
      && p.kind === 'box' && p.s1 > p.s0 && p.x1 > p.x0 && (p.y0 === A.floorY || (A.duel === 'dish' && p.y0 > A.floorY)) && p.y1 > p.y0 && p.y1 <= A.topY), at);
    for (const A of st.arenas) ok('the arena names a boss there is', typeof A.boss === 'string' && Object.hasOwn(BOSSES, A.boss)
      && typeof BOSSES[A.boss].spawn === 'function' && typeof BOSSES[A.boss].step === 'function', `${at}: ${A.boss}`);
    ok('a stage is not shared between builds', makeStage(n).arena !== A && makeStage(n).sections !== st.sections, at);
  }
}

// --- Every later stage: its path and its data ----------------------------------
// The same rules the two blocks above hold stage 1 to; and every path that has
// no stage yet (PATHS), since it will be one or part of one.
const LATER = [...Array.from({ length: STAGE_LAST - 1 }, (_, i) => [`stage ${i + 2}`, makeStage(i + 2)]), ...Object.keys(PATHS).map((name) => [`?path=${name}`, makeStage(1, { path: name })])];
for (const [at, st] of LATER) {
  const track = makeRail(st.railPoints, 2, st.arenas.at(-1).entryS);
  const f = makeFrame(), g = makeFrame(), a = [0, 0, 0], b = [0, 0, 0];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  let worstFrame = 0, worstStep = 0, worstBend = 0, jump = 0;
  for (let s = 0; s < st.arena.entryS; s += 5) {
    track.frame(s, f); track.frame(s + 5, g);
    worstFrame = Math.max(worstFrame, Math.abs(dot(f.t, f.r)), Math.abs(dot(f.t, f.u)), Math.abs(dot(f.r, f.u)),
      Math.abs(Math.hypot(...f.t) - 1), Math.abs(Math.hypot(...f.r) - 1), Math.abs(Math.hypot(...f.u) - 1));
    track.toWorld(s, 0, 0, a); track.toWorld(s + 1, 0, 0, b);
    worstStep = Math.max(worstStep, Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) - 1));
    worstBend = Math.max(worstBend, Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) / 5 * (st.tubeHW(s) + 4));
  }
  for (let s = 0; s < (st.out ? st.out.to : st.length); s += 1) jump = Math.max(jump, Math.abs(st.tubeHW(s + 1) - st.tubeHW(s)), Math.abs(st.tubeHH(s + 1) - st.tubeHH(s)));
  ok('path frames are square', worstFrame < 0.02, `${at}: off by ${worstFrame.toFixed(4)}`);
  ok('one unit of distance is one unit of world', worstStep < 0.02, `${at}: off by ${worstStep.toFixed(4)}`);
  ok('bends are gentle for the tube width', worstBend < 0.15, `${at}: bend x half-width ${worstBend.toFixed(3)}`);
  ok('tube size changes smoothly', jump < 0.2, `${at}: jump of ${jump.toFixed(3)} in one unit`);
  // The arena's coordinates are plain x, y, z only if the path comes in level and straight.
  track.frame(st.arena.entryS - 60, f); track.frame(st.arena.entryS, g);
  ok('the path comes into the arena level and straight', Math.abs(g.t[1]) < 0.01 && Math.hypot(g.t[0] - f.t[0], g.t[1] - f.t[1], g.t[2] - f.t[2]) < 0.01, `${at}: ${g.t.map((v) => v.toFixed(3))}`);
  ok('spawns, obstacles, barrages and things by the track in order', [st.spawns.map((sp) => sp.at), st.obstacles.map((o) => o.s0), st.barrages.map((q) => q.at), st.track.map((q) => q.at)].every((list) => list.every((v, i) => i === 0 || list[i - 1] <= v)), at);
  for (const o of st.obstacles) {
    // A train's cars (stage 5's) run on through the arena's gate, as far as the
    // arena's own train does: they are the same cars, the cover in the drum.
    const trainEnd = st.arena.train ? Math.max(...st.arena.train.map((c) => c.s1)) : st.arena.entryS;
    ok('obstacle inside the stage', (o.s0 > 300 && o.s1 < (o.car === undefined ? st.length - 100 : trainEnd + 0.01)) || (!!st.out && o.s0 > st.out.from + 100 && o.s1 < st.out.to - 100), `${at}: at ${o.s0}`);
    if (o.kind !== 'gate') continue;
    const hw = st.tubeHW(o.s0), hh = st.tubeHH(o.s0);
    const roomX = Math.min(o.gx + o.gw, hw) - Math.max(o.gx - o.gw, -hw), roomY = Math.min(o.gy + o.gh, hh) - Math.max(o.gy - o.gh, -hh);
    ok('gate gap fits the mech', roomX > CFG.PLAYER_RADIUS * 2 + 1.5 && roomY > CFG.PLAYER_RADIUS * 2 + 1.5, `${at}: gate at ${o.s0}: ${roomX.toFixed(1)} x ${roomY.toFixed(1)}`);
  }
  for (const sp of st.spawns) {
    if (sp.type !== 'turret') continue;
    ok('turret inside the tube', Math.abs(sp.x) < st.tubeHW(sp.s) && Math.abs(sp.y) < st.tubeHH(sp.s), `${at}: turret at ${sp.s}`);
    // One may stand on a face of something in the way (the wreck's chunks), its base against it.
    const on = seatOf(st, sp);
    ok('turret not inside an obstacle', !st.obstacles.some((o) => o !== on && !(on && on.car !== undefined && o.car === on.car) && sp.s > o.s0 - 3 && sp.s < o.s1 + 3 && o.kind === 'box' && sp.x > o.x0 - 2 && sp.x < o.x1 + 2 && sp.y > o.y0 - 2 && sp.y < o.y1 + 2), `${at}: turret at ${sp.s}`);
    // 'left' and 'right' are walls, and 'roof' a roof: there must be one to bolt it to.
    ok('a turret is bolted to something there', !!on || sp.where === 'floor' || (sp.where === 'roof' ? st.sectionValue(sp.s, 'roof') : st.sectionValue(sp.s, 'wall')) === 1, `${at}: ${sp.where} turret at ${sp.s}`);
  }
}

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

// --- Stage 4: Dawn Line -----------------------------------------------------------
// Into the enemy flagship, its relay hall in the middle of the path, and out of
// the far door down its spine with the fire behind (src/hall.js, src/escape.js,
// src/plate.js, src/broadside.js). Everything in its way is drawn (src/art/space.js).
{
  const dawn = makeStage(4), A = dawn.arena, out = dawn.out, level = threat(4, baseParts());
  ok('stage 4 is the fourth in the menu, and is a stage, not a trial', !dawn.trial && STAGE_NAMES[3] === dawn.name && dawn.number === 4 && dawn.name === 'Dawn Line'
    && dawn.look === 'space' && typeof dawn.brief === 'string' && A.boss === 'hall' && A.look === 'hall');
  ok('its sections are the plan\'s', dawn.sections.map((q) => q.look).join() === 'line,wreck,crossfire,flank,breach,decks,spine,bay,out'
    && dawn.sections.filter((q) => q.out).map((q) => q.look).join() === 'spine,bay,out');
  ok('the way out is from the far door to past the ship\'s end, which is where the fire stops', out.from === A.exitS && out.mouth > out.from + 1000 && out.to > out.mouth
    && dawn.sections.find((q) => q.from === out.mouth).look === 'out' && !!dawn.escort && dawn.escort.cut > out.from && dawn.escort.away < out.to);
  const drawn = ['space', 'wreck'].map((f) => readFileSync(path.join(root, `src/art/${f}.js`), 'utf8')).join('\n');
  const looks = [...new Set(dawn.obstacles.map((o) => o.look))];
  ok('everything in its way is something the scenery draws', dawn.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`) || drawn.includes(` ${l}: [`)), looks.join());
  ok('...and every place it goes through', dawn.sections.every((q) => new RegExp(`\\b${q.look}: \\{ fog`).test(drawn)));
  // The HUD's box names a closing way by its look (src/hud.js, CLOSING): a door, or what comes down across it.
  const hudText = readFileSync(path.join(root, 'src/hud.js'), 'utf8');
  const closing = [...new Set(Array.from({ length: STAGE_COUNT }, (_, i) => i + 1).filter((n) => STAGE_NAMES[n - 1]).flatMap((n) => { try { return makeStage(n).obstacles; } catch { return []; } }).filter((o) => o.closing && o.look).map((o) => o.look))];
  ok('every closing door, and what comes down across a way, has its own name in the HUD', closing.length >= 5 && closing.every((l) => new RegExp(`\\b${l}: '`).test(hudText.slice(hudText.indexOf('const CLOSING')))), closing.join());
  // --- The wreck: a cruiser our ships blow apart ahead of the mech, and what is left of it in the way.
  {
    const wreck = dawn.sections.find((q) => q.look === 'wreck'), next = dawn.sections[dawn.sections.indexOf(wreck) + 1];
    const cruiser = dawn.cues.filter((c) => c.type === 'cruiser'), c = cruiser[0], fastest = (CFG.THROTTLE_MAX + CFG.BOOST_ADD) * CFG.BASE_SPEED;
    ok('the wreck is open: nothing walls the way in, and the cruiser\'s sides drift off', wreck.kind === 'open' && wreck.hw >= 22);
    ok('one cruiser lies along the wreck, its stern to the mech, and goes up while the mech is still well short of it', cruiser.length === 1 && c.s < wreck.from && c.to < next.from - 60 && c.s > dawn.sections[0].from + 600
      && (c.s - c.at) / fastest > 2.5, c && `${((c.s - c.at) / fastest).toFixed(2)} s at the fastest`);
    const heard = (startS) => { const sim = createSim(dawn, { startS, seed: 2, noEnemies: true }), got = []; for (let i = 0; i < 4 / DT && sim.state === 'play'; i++) { step(sim, NONE, DT); got.push(...sim.events.filter((e) => e.type === 'cruiser')); sim.events.length = 0; } return got; };
    const once = heard(c.at - 60), late = heard(c.at + 5);
    ok('...as the mech passes the cue, once, saying where it lies; a run begun past it hears nothing of it', once.length === 1 && once[0].s === c.s && once[0].to === c.to && late.length === 0, `${once.length}, ${late.length}`);
    // What was its middle, adrift in the way: three kinds, inside where it lay, and a way through every row.
    const bits = dawn.obstacles.filter((o) => o.s0 < next.from && o.s1 > wreck.from), r = CFG.PLAYER_RADIUS * 0.8 + 1;
    ok('what is in the wreck\'s way is its keel beams, chunks of its hull and plates of its armour, all of it between its stern and bow',
      bits.length >= 20 && bits.every((o) => o.kind === 'box' && ['girder', 'hulk', 'debris'].includes(o.look) && o.s0 > c.s + 100 && o.s1 < c.to - 30) && ['girder', 'hulk', 'debris'].every((l) => bits.filter((o) => o.look === l).length >= 6), bits.map((o) => o.look).join());
    const shut = [];
    for (let s = wreck.from; s < next.from; s += 0.5) {
      const here = bits.filter((o) => s > o.s0 - r && s < o.s1 + r);
      if (!here.length) continue;
      const hw = dawn.tubeHW(s) - r, hh = dawn.tubeHH(s) - r;
      let way = false;
      for (let x = -hw; x <= hw && !way; x += 0.5) for (let y = -hh; y <= hh && !way; y += 0.5) way = here.every((o) => x < o.x0 - r || x > o.x1 + r || y < o.y0 - r || y > o.y1 + r);
      if (!way) shut.push(s);
    }
    ok('...and there is always a way through it, with room to spare', shut.length === 0, shut.slice(0, 5).join());
    ok('...and as long as a row of it is, its pieces start together, so that each row is seen as one', bits.every((o) => bits.every((q) => q === o || q.s0 > o.s1 + 30 || o.s0 > q.s1 + 30 || (q.s0 <= o.s1 && o.s0 <= q.s1))));
    const sown = dawn.spawns.filter((q) => q.type === 'mine' && q.s > wreck.from && q.s < next.from);
    ok('no mine is sown in it', sown.length >= 6 && sown.every((q) => bits.every((o) => q.s < o.s0 - 4 || q.s > o.s1 + 4 || q.x < o.x0 - 4 || q.x > o.x1 + 4 || q.y < o.y0 - 4 || q.y > o.y1 + 4)));
    ok('its turrets still work, on chunks of it, and one of them leaves a repair', dawn.spawns.filter((q) => q.type === 'turret' && q.s > wreck.from && q.s < next.from).every((q) => !!seatOf(dawn, q))
      && dawn.spawns.some((q) => q.type === 'turret' && q.drop === 'repair' && q.s > wreck.from && q.s < next.from));
  }
  ok('its plates stand across the whole tube: the breach, and a bulkhead on the way out', dawn.obstacles.filter((o) => o.plate).map((o) => o.look).join() === 'breach,bulkhead'
    && dawn.obstacles.filter((o) => o.plate).every((o) => o.x0 < -dawn.tubeHW(o.s0) && o.x1 > dawn.tubeHW(o.s0) && o.y0 < -dawn.tubeHH(o.s0) && o.y1 > dawn.tubeHH(o.s0))
    && dawn.spawns.filter((q) => q.type === 'plate').length === 2);
  ok('the broadside fires across the crossfire only, on a clock of its own', dawn.batteries.length >= 6 && dawn.batteries.every((b) => dawn.sections[dawn.sectionIndex(b.s)].look === 'crossfire' && b.mark < b.s && b.on < b.period));

  // --- The broadside: on for `on` of each `period`, and the line it shows first
  {
    const b = dawn.batteries[0], q = { ...b, t0: 10 }, ons = [];
    for (let t = 10; t < 10 + b.period * 4; t += 0.01) ons.push(batteryAt(q, t).firing);
    const share = ons.filter(Boolean).length / ons.length;
    ok('a battery fires for its time in each period, and is dark the rest', Math.abs(share - b.on / b.period) < 0.02, share.toFixed(3));
    ok('...and is dark until the mech has passed its mark', !batteryAt({ ...b, t0: -1 }, 50).firing);
    const curtain = dawn.batteries.find((x) => x.curtain), bar = dawn.batteries.find((x) => !x.curtain);
    ok('a curtain is floor to roof; a beam is a bar, with room over or under it', inBand(curtain, 99) && inBand(curtain, -99) && !inBand(bar, bar.y1 + 3) && !inBand(bar, bar.y0 - 3)
      && (dawn.tubeHH(bar.s) - bar.y1 > CFG.PLAYER_HIT * 2 || bar.y0 + dawn.tubeHH(bar.s) > CFG.PLAYER_HIT * 2));
    // In its fire as it fires: hurt, dashing or not. Through it while dark: nothing.
    const at = (lit, dashing) => {
      const sim = createSim(dawn, { startS: curtain.s - 1, seed: 2, noEnemies: true }), B = sim.batteries.find((x) => x.s === curtain.s), p = sim.player;
      const dark = B.period - B.on;
      B.t0 = sim.t + B.phase - (lit ? dark + 0.05 : 0.05) + B.period * 10;      // a whole number of periods ago, and not before the start
      p.inv = 0; p.dashInv = dashing ? 1 : 0;
      const was = p.hull;
      step(sim, NONE, DT); sim.events.length = 0;
      return was - p.hull;
    };
    ok('in the broadside\'s fire as it fires the mech is hurt, dashing or not', at(true, false) === CFG.BROADSIDE_DAMAGE && at(true, true) === CFG.BROADSIDE_DAMAGE);
    ok('...and through it while it is dark, it is not', at(false, false) === 0);
  }

  // --- A plate: flown into, it costs, and the mech goes through it
  {
    const o = dawn.obstacles.find((q) => q.look === 'breach'), sim = createSim(dawn, { startS: o.s0 - 25, seed: 2, threat: level }), p = sim.player;
    let crash = false;
    for (let i = 0; i < 1.2 / DT; i++) { step(sim, NONE, DT); for (const e of sim.events) if (e.type === 'plate' && e.crash) crash = true; sim.events.length = 0; }
    ok('a plate still standing, flown into, costs its crash and is gone', crash && p.s > o.s1 && p.hull === p.maxHull - CFG.PLATE_CRASH && sim.obstacles.every((q) => !(q.plate && q.look === 'breach') || q.broken), `hull ${p.hull}`);
    ok('a shot meets a plate wherever it crosses it', crosses({ s: 100 }, { ps: 99.6, s: 100.4 }) && !crosses({ s: 100 }, { ps: 100.6, s: 101 }));
  }

  // --- The hall: its relays, the rival's guard, and the window
  {
    const sim = createSim(dawn, { startArena: true, seed: 3, threat: level }), h = sim.boss, ace = h.ace;
    ok('in the hall: the rival, three relays and four fins', h.kind === 'hall' && h.relays.length === 3 && h.fins.length === 4 && sim.enemies.includes(ace) && h.relays.every((r) => sim.enemies.includes(r)));
    const before = h.relays.map((r) => r.hp);
    const took = h.relays.map((r) => harm(sim, r, 20));
    ok('while the rival is up its relays are warded, and lose nothing', h.relays.every((r) => r.proof) && took.every((x) => !x) && h.relays.every((r, i) => r.hp === before[i]));
    ok('...and the rival is all there is to lock', BOSSES.hall.lockable(sim, h).length === 1 && BOSSES.hall.lockable(sim, h)[0] === ace);
    ace.hp = 0;
    step(sim, NONE, DT); sim.events.length = 0;
    const aceHp = ace.hp;
    ok('beaten, the rival goes down: the window opens, the wards go out, and the relays are what is locked', h.state === 'down' && h.relays.every((r) => !r.proof)
      && BOSSES.hall.lockable(sim, h).length === 3 && BOSSES.hall.lockable(sim, h).every((r) => r.type === 'relay'));
    ok('...and while it is down it loses nothing', !harm(sim, ace, 50) && ace.hp === aceHp);
    // Some of a second relay, then all of the first: the first goes, and the second keeps what it took.
    const [r0, r1, r2] = h.relays;
    harm(sim, r1, 10);
    const kept = r1.hp;
    harm(sim, r0, r0.hp);
    ok('once one relay is broken the others are warded at once', r1.proof && r2.proof && !harm(sim, r2, 10));
    run(sim, 2 * DT, NONE);
    ok('one relay a window: the one broken goes, and the rival gets up again', r0.gone && h.lost === 1 && h.state === 'rise' && standing(h).length === 2 && sim.state === 'play' && !!sim.boss);
    ok('a relay keeps the damage it took in a window that broke another', r1.hp === kept && kept < r1.maxHp);
    // The second, in the next window.
    run(sim, CFG.HALL_RISE + 0.1, NONE);
    ace.hp = 0; step(sim, NONE, DT);
    harm(sim, r1, r1.hp); run(sim, 2 * DT, NONE);
    ok('two relays gone, the fight goes on', r1.gone && h.lost === 2 && h.state !== 'end' && sim.boss === h && !sim.fire);
    run(sim, CFG.HALL_RISE + 0.1, NONE);
    ace.hp = 0; step(sim, NONE, DT);
    harm(sim, r2, r2.hp); run(sim, 2 * DT, NONE);
    ok('the fight ends with the third relay: the rival is beaten, and the fire starts', h.state === 'end' && !sim.boss && sim.leaving === h && !!sim.fire && sim.state === 'play');
    ok('...and the stage is not clear for it', sim.state === 'play' && sim.mode === 'arena');
    // Gone through the far door once it is open, the rest of the way: clear only at its end.
    let clearAt = null, mode = null;
    run(sim, 200, (s) => { if (s.state === 'play') mode = s.mode; return pilot(s); });
    clearAt = sim.player.s;
    ok('the stage is clear at the end of the way out, and no sooner', sim.state === 'clear' && mode === 'path' && clearAt >= out.to && clearAt < out.to + 5, `${sim.state} at ${clearAt.toFixed(0)}`);
  }

  // --- The window is not quiet: a relay under fire arcs back, and the fins fly
  {
    const sim = createSim(dawn, { startArena: true, seed: 3, threat: level }), h = sim.boss, p = sim.player;
    h.ace.hp = 0; step(sim, NONE, DT); sim.events.length = 0;
    const [r0] = h.relays;
    ok('in the window the wards go down, and the fins not warding go home to fly again', h.state === 'down' && h.fins.filter((f) => f.relay >= 0).every((f) => f.state === 'fall' || f.state === 'lie') && h.fins.filter((f) => f.relay < 0).every((f) => f.state === 'home'));
    p.s = r0.s - 25; p.x = r0.x; p.vs = p.vx = 0;
    harm(sim, r0, 5); step(sim, NONE, DT);
    const mark = sim.guns.find((m) => m.arc === r0.index);
    ok('a relay under fire arcs back at the mech: a circle on it', !!mark && underGun(mark, p.s, p.x) && sim.events.some((e) => e.type === 'surge'));
    const n = sim.guns.length;
    harm(sim, r0, 5); step(sim, NONE, DT);
    ok('...and not again until HALL_SURGE has gone by', sim.guns.length === n);
    sim.events.length = 0;
    let flew = false;
    for (let t = 0; t < CFG.HALL_DOWN - 0.2 && h.state === 'down'; t += DT) { step(sim, NONE, DT); sim.events.length = 0; if (sim.lines.length) flew = true; }
    ok('...and the fins not warding fly at the mech while the rival is down', flew);
  }

  // --- The fight over, the mech is flown out after the rival, with nothing held
  {
    const sim = createSim(dawn, { startArena: true, seed: 4, threat: level }), h = sim.boss, p = sim.player;
    for (const r of h.relays) { h.ace.hp = 0; step(sim, NONE, DT); harm(sim, r, r.hp); run(sim, 2 * DT, NONE); if (!r.gone) break; if (h.state !== 'end') run(sim, CFG.HALL_RISE + 0.1, NONE); }
    // From the far side of the hall from the door, low behind the cover.
    const a = dawn.arena;
    p.s = a.cs - a.radius + 10; p.x = a.cx; p.y = a.floorY + CFG.ARENA_STAND; p.vs = p.vx = p.vy = 0; p.face.s = -1; p.face.x = 0;
    sim.events.length = 0;
    let said = false, burnt = false, t = 0;
    while (sim.mode === 'arena' && sim.state === 'play' && t < 20) {
      if (hallWarning(sim)?.what === 'out') said = true;
      step(sim, NONE, DT); t += DT;
      for (const e of sim.events) if (e.type === 'burn' || (e.type === 'hurt' && e.kind === 'fire')) burnt = true;
      sim.events.length = 0;
    }
    ok('the fight over, the mech is flown out through the far door with nothing held, ahead of the fire', h.state === 'end' && sim.mode === 'path' && !burnt && p.s > a.exitS, `${sim.mode} after ${t.toFixed(1)} s`);
    ok('...and the box says where it is going', said);
  }

  // --- The fins: their lines follow the mech, lock, and are said
  {
    const sim = createSim(dawn, { startArena: true, seed: 5, threat: level });
    let n = 0;
    while (sim.state === 'play' && !sim.lines.some((L) => L.state === 'lock') && n++ < 40 / DT) { step(sim, NONE, DT); sim.events.length = 0; }
    const w = hallWarning(sim);
    ok('the rival\'s fins fly off its back, lock their lines on the mech, and the box says so', sim.lines.some((L) => L.state === 'lock') && !!w && w.what === 'fins' && !w.safe, JSON.stringify(w));
  }

  // --- The fire: caught, the mech is thrown forward and loses one hull
  {
    const door = { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 40, kills: 0 };
    const sim = createSim(dawn, { from: door, seed: 4, threat: level }), p = sim.player;
    ok('picked up at the door: past it, the rival ahead, the fire behind', p.s > out.from && p.s < out.from + 2 && !!sim.escort && !!sim.fire && sim.fire.s < p.s && sim.mode === 'path' && sim.picked);
    {
      const again = createSim(dawn, { from: door, seed: 4, threat: level, noEnemies: true });
      step(again, NONE, DT);
      const behind = again.events.filter((e) => e.type === 'say').map((e) => e.id);
      ok('...and nothing the radio says on the way in is said there', behind.length === 0, behind.join());
    }
    sim.fire.s = p.s - CFG.FIRE_REACH * 0.5; p.inv = 0; p.dashInv = 0;
    const was = p.hull;
    let caught = false;
    step(sim, NONE, DT);
    for (const e of sim.events) if (e.type === 'caught') caught = true;
    sim.events.length = 0;
    ok('caught by the fire, the mech loses one hull and is thrown forward, flat out', caught && p.hull === was - 1 && p.mult >= CFG.THROTTLE_MAX - 1e-9 && sim.fire.caught === 1);
    const lead = p.s - sim.fire.s;
    run(sim, 1, NONE);
    ok('...and pulls away from it again', p.s - sim.fire.s > lead + 10, `${lead.toFixed(1)} then ${(p.s - sim.fire.s).toFixed(1)}`);
    sim.fire.s = p.s - 40;
    ok('the fire close behind is what the box says, ahead of what is in front', fireBehind(sim) === 40 && pathWarning(sim).what === 'fire', JSON.stringify(pathWarning(sim)));
  }

  // --- Each door and frame on the way is the one the HUD's box tells of, not the first in the stage
  {
    const sim = createSim(dawn, { from: { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 }, seed: 4, threat: level, noEnemies: true });
    const told = [], ahead = [];
    run(sim, 60, (s) => {
      if (s.door && s.door.distance > 0) {
        const g = s.obstacles.find((o) => o.closing && o.closing.t0 >= 0 && s.player.s < o.s1 && Math.abs(o.s0 - s.player.s - s.door.distance) < 1e-6);
        if (!told.length || told[told.length - 1] !== s.door.look) { told.push(s.door.look); ahead.push(g && g.look === s.door.look && s.door.time === g.closing.time && s.door.open === (g.closing.drop ? g.gh : g.gw)); }
      }
      return pilot(s);
    });
    // The bay door starts to close before the gantry starts down, and is told of until then.
    ok('on the way out the box tells of each closing way in turn, the nearest ahead', told.join() === 'frame,blastdoor,baydoor,gantry,baydoor' && ahead.every(Boolean), told.join());
  }

  // --- The rival's rush on the way out: two hull on the line, nothing off it
  {
    const rush = (off) => {
      const door = { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 };
      const sim = createSim(dawn, { from: door, seed: 6, threat: level }), p = sim.player, e = sim.escort;
      // The pilot flies it until the line is locked.
      let n = 0;
      while (sim.state === 'play' && !(e.act === 'windup' && sim.beam && sim.beam.state === 'lock') && n++ < 30 * 120) { step(sim, pilot(sim), DT); sim.events.length = 0; }
      if (!(e.act === 'windup')) return null;
      sim.eShots.length = 0; p.inv = 0; p.dashInv = 0;
      if (off) { p.x += 7 * Math.sign(p.x || 1) * -1; p.px = p.x; }
      const was = p.hull;
      n = 0;
      while (sim.state === 'play' && (e.act === 'windup' || e.act === 'rush') && n++ < 5 * 120) { sim.eShots.length = 0; step(sim, NONE, DT); sim.events.length = 0; }
      return was - p.hull;
    };
    const on = rush(false), offLine = rush(true);
    ok('the rival\'s rush on the way out costs two hull on its line, and nothing off it', on === CFG.RIVAL_RUSH_DAMAGE && offLine === 0, `${on} on, ${offLine} off`);
  }

  // --- A run picked up at the far door: the same every time, can be cleared, and
  // never pays more than one clear.
  {
    const door = { hull: 3, shield: 0, weapon: 2, score: 5000, salvage: 120, kills: 30 };
    const fly = (seed) => { const sim = createSim(dawn, { from: door, seed, threat: level, lost: 1 }); run(sim, 120, pilot); return sim; };
    const a = fly(7), b = fly(7);
    ok('a run picked up at the far door is the same every time', a.state === b.state && a.player.s === b.player.s && a.score === b.score && a.player.hull === b.player.hull && a.salvage === b.salvage);
    ok('...starts with at least half its hull, and what it had at the door', createSim(dawn, { from: door, seed: 7 }).player.hull === Math.ceil(CFG.HULL / 2) && createSim(dawn, { from: door, seed: 7 }).salvage === door.salvage);
    ok('...and can be cleared', a.state === 'clear', `${a.state} at ${a.player.s.toFixed(0)}`);
    ok('a stage with a loss on it is never ranked S', rank(a) !== 'S' && rank({ score: 1e9, player: { hull: 6, maxHull: 6 }, lost: 1 }) !== 'S' && rank({ score: 1e9, player: { hull: 6, maxHull: 6 }, lost: 0 }) === 'S');
    // Lost on the way out: part of it is banked. Lost again: nothing more. Then cleared: the rest, and no more.
    const idle = createSim(dawn, { from: door, seed: 7, threat: level });
    run(idle, 400, NONE);
    ok('doing nothing from the far door does not clear it', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
    const first = payout(idle, 0), again = payout(idle, first.kept), done = payout(a, first.kept);
    ok('lost on the way out, part is kept; lost again, nothing more; cleared, the rest', first.kept === Math.floor(idle.salvage * CFG.SALVAGE_KEPT) && again.kept === 0
      && first.kept + again.kept + done.kept === a.salvage, `${first.kept} + ${again.kept} + ${done.kept} of ${a.salvage}`);
    ok('...which is never more than one clear pays', first.kept + again.kept + done.total <= payout(a, 0).total);
  }

  // --- The test pilot has to clear it, at the threat a fourth stage brings
  const tries = [1, 2, 3].map((seed) => { const sim = createSim(dawn, { seed, threat: level }); run(sim, 600, pilot); return sim; });
  ok('the test pilot clears stage 4: the way in, the hall, and the way out', tries.every((q) => q.state === 'clear' && q.player.s >= out.to), tries.map((q) => `${q.state} at ${q.player.s.toFixed(0)} hull ${q.player.hull}`).join(', '));
  ok('...shooting things down on the way', tries.every((q) => q.kills >= 60), tries.map((q) => q.kills).join());
  const idle = createSim(dawn, { threat: level });
  run(idle, 600, NONE);
  ok('doing nothing does not clear stage 4', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 4 test pilot: ${tries.map((q) => `${q.state}, hull ${q.player.hull}/${CFG.HULL}, ${q.kills} kills, ${q.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${dawn.length}`);
}

// --- Stage 5: Sorrel Flats ---------------------------------------------------------
// The approach is the ground, as everywhere; from the tail on, the level is the
// train: its cars down the middle of the tube, what is on them, and the battle
// car in the middle of it. Its two fights have blocks of their own, below.
{
  const flats = makeStage(5), A = flats.arena, cars = flats.cars, [H] = flats.holds, level = threat(5, baseParts());
  const STAGES_ROOFLESS = [1, 2, 3, 4];
  const sec = (name) => flats.sections.find((q) => q.name === name);
  const floor = (s) => -(flats.tubeHH(s) + FLOOR_MARGIN), EPS = 1e-6;
  const track = makeRail(flats.railPoints, 2, A.entryS), w = [0, 0, 0];
  const drawn = readFileSync(path.join(root, 'src/art/desert.js'), 'utf8'), looks = [...new Set(flats.obstacles.map((o) => o.look))];
  ok('stage 5 is the fifth in the menu: the desert, ending in the storm with the engine', !flats.trial && STAGE_NAMES[4] === flats.name && flats.number === 5
    && flats.name === 'Sorrel Flats' && flats.look === 'desert' && A.look === 'storm' && A.boss === 'loco' && A.sand);
  ok('every section of it says what it looks like', flats.sections.every((q) => typeof q.look === 'string'));
  ok('everything in its way is something the desert draws', flats.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());
  let off = 0;
  for (let s = 0; s < A.entryS; s += 5) off = Math.max(off, Math.abs(track.toWorld(s, 0, floor(s), w)[1]));
  // Where the tube grows over the battle car the path tips up, and its floor a little with it.
  ok('its floor is the sand, level all the way to the storm\'s', off < 0.15 && Math.abs(track.toWorld(A.entryS, 0, A.floorY, w)[1]) < 0.05, `off by ${off.toFixed(3)}`);

  // --- The train
  const plain = cars.filter((c) => c.name !== 'battle'), boxes = (c) => flats.obstacles.filter((o) => o.look === 'car' && o.car === c.car);
  ok('the train is its cars end to end down the middle of the tube, from the tail through the gate to the engine', cars.length > 100 && cars[0].s0 === sec('The tail').from
    && Math.abs(cars.at(-1).s1 - (A.cs + CFG.LOCO_AT - CFG.LOCO_HULL[0] - 6)) < EPS && cars.every((c, i) => c.car === i && c.s1 > c.s0 && c.hx > 0 && (i === 0 || Math.abs(c.s0 - cars[i - 1].s1 - 6) < EPS)));
  const theirs = A.train.slice().sort((a, b) => a.s0 - b.s0), mine = cars.slice(-theirs.length);
  ok('...unbroken into the arena\'s: its last cars are the storm\'s own, those outside its gate and those in the drum, and the gate is between two of them', theirs.length >= 4 && mine.every((c, i) => c.name === theirs[i].name
    && Math.abs(c.s0 - theirs[i].s0) < EPS && Math.abs(c.s1 - theirs[i].s1) < EPS && c.h === theirs[i].h && c.hx === theirs[i].hx)
    && theirs.some((c) => c.s1 <= A.entryS) && theirs.some((c) => c.s0 >= A.entryS) && !cars.some((c) => c.s0 < A.entryS && c.s1 > A.entryS));
  ok('each car is solid from end to end, standing on the floor as tall as it is, give or take a little where the tube grows', plain.every((c) => {
    const b = boxes(c);
    return b.length >= 1 && b[0].s0 === c.s0 && Math.abs(b.at(-1).s1 - c.s1) < EPS && b.every((o, i) => o.x0 === -c.hx && o.x1 === c.hx && (i === 0 || o.s0 === b[i - 1].s1)
      && [o.s0, o.s1].every((s) => o.y0 <= floor(s) + EPS && o.y1 >= floor(s) + c.h - EPS && o.y1 < floor(s) + c.h + 0.35));
  }));
  ok('...in one piece where the tube is the same size along it', plain.filter((c) => Math.abs(floor(c.s0) - floor(c.s1)) < EPS && Math.abs(floor((c.s0 + c.s1) / 2) - floor(c.s0)) < EPS).every((c) => boxes(c).length === 1));
  // The train is twice the size it was first built: a car 18 wide, a low one
  // up to 12 high and a tall one over 20.
  ok('the train is twice the size it was first built: a car 18 wide, the tallest 30 high', plain.every((c) => c.hx === 9) && Math.max(...plain.map((c) => c.h)) === 30);
  const tall = plain.filter((c) => c.h > 20), low = plain.filter((c) => c.h <= 12);
  const room = (c) => flats.tubeHH(c.s0) - Math.max(...boxes(c).map((o) => o.y1));
  ok('low cars leave the tube over them; a tall one only a slot, which the mech fits', low.length > 30 && tall.length > 15
    && low.every((c) => room(c) > 24) && tall.every((c) => room(c) > 4 * CFG.PLAYER_RADIUS && room(c) < 22), tall.map((c) => room(c).toFixed(1)).join());
  ok('...and most of the tall ones are in freight', tall.filter((c) => flats.sectionIndex(c.s0) === flats.sections.indexOf(sec('Freight'))).length > tall.length * 0.75);
  const roofs = flats.spawns.filter((sp) => sp.type === 'turret' && sp.where === 'floor' && sp.s > cars[0].s0), flanks = flats.spawns.filter((sp) => sp.type === 'turret' && (sp.where === 'left' || sp.where === 'right') && sp.s > cars[0].s0);
  ok('a gun car has its turrets on its roof, and a car marked so one on its flank', plain.every((c) => roofs.filter((sp) => sp.s > c.s0 && sp.s < c.s1).length === (c.guns || 0))
    && [...roofs, ...flanks].every((sp) => { const o = seatOf(flats, sp); return o && o.look === 'car'; }) && flanks.length === plain.filter((c) => c.side && c.name !== 'crane').length);
  const jibs = flats.obstacles.filter((o) => o.look === 'jib');
  ok('a crane car\'s jib reaches out over one side of it, at a height to go under or over', jibs.length === plain.filter((c) => c.name === 'crane').length && jibs.every((o) => {
    const c = cars[o.car], f = floor(o.s0);
    return o.s0 > c.s0 && o.s1 < c.s1 && (o.x0 === 0 || o.x1 === 0) && Math.max(Math.abs(o.x0), Math.abs(o.x1)) > c.hx + 16 && o.y0 - f > 4 * CFG.PLAYER_RADIUS && flats.tubeHH(o.s0) - o.y1 > 4 * CFG.PLAYER_RADIUS;
  }));
  ok('a carrier car lets drones go as it is come up on', plain.filter((c) => c.name === 'carrier').every((c) => flats.spawns.some((sp) => sp.type === 'flyer' && sp.at < c.s0 && sp.at > c.s0 - 260)));

  // --- What flies keeps over the train (sim.js, overTrain): the cars are twice
  // the size they were first built, and the flyers' and gunships' heights were
  // laid for the smaller ones. Never inside a car, a jib, a turret on one or the
  // battle car, flat out or slowest; and only a stage with a train has roofs.
  const TR = CFG.TURRET_RADIUS, onTrain = [...flats.obstacles.filter((o) => o.car !== undefined || o.hold !== undefined),
    ...flats.spawns.filter((sp) => sp.type === 'turret' && sp.s >= cars[0].s0).map((sp) => ({ s0: sp.s - TR, s1: sp.s + TR, x0: sp.x - TR, x1: sp.x + TR, y0: sp.y - TR, y1: sp.y + TR }))];
  const inTrain = (e) => onTrain.some((o) => {
    const ds = e.s - clamp(e.s, o.s0, o.s1), dx = e.x - clamp(e.x, o.x0, o.x1), dy = e.y - clamp(e.y, o.y0, o.y1);
    return ds * ds + dx * dx + dy * dy < (e.radius - 0.05) ** 2;
  });
  const overTrain = [1, -1].map((throttle) => {
    const sim = createSim(flats, { seed: 3, threat: level, startS: cars[0].s0 - 300 }), seen = { steps: 0, inside: 0, climbed: 0 };
    for (const hh of sim.holds) hh.state = 'won';
    for (let i = 0; i < 400 / DT && sim.state === 'play' && sim.mode === 'path'; i++) {
      sim.player.hull = sim.player.maxHull;
      step(sim, { ...NONE, throttle }, DT);
      sim.events.length = 0;
      for (const e of sim.enemies) if (e.type === 'flyer' || e.type === 'gunship') { seen.steps++; if (inTrain(e)) seen.inside++; if (e.lift > 1) seen.climbed++; }
    }
    return { ...seen, end: sim.player.s };
  });
  ok('the flyers and gunships over the train keep over what stands on it, flat out and slowest', overTrain.every((q) => q.end > A.entryS - 10 && q.steps > 50000 && q.inside === 0 && q.climbed > q.steps * 0.2),
    overTrain.map((q) => `${q.inside} of ${q.steps} inside, ${q.climbed} climbing`).join('; '));
  ok('...and only a stage with a train has anything for them to keep over', flats.roofs && flats.roofs.boxes.length === onTrain.length && STAGES_ROOFLESS.every((n) => makeStage(n).roofs === null));

  // --- The battle car, in the middle of it
  const battle = cars.find((c) => c.name === 'battle'), hull = flats.obstacles.find((o) => o.hold === H.index && o.part === 'hull'), q = H.room;
  ok('the battle car is in the middle of the train, the only fight on the path', flats.holds.length === 1 && H.boss === 'battlecar' && battle && H.car === battle.s0
    && hull.s1 === battle.s1 && battle.car > cars.length * 0.4 && battle.car < cars.length * 0.65 && flats.sectionIndex(H.car) === flats.sections.indexOf(sec('The battle car')));
  ok('...wider and taller than any other car, with the room beside it out on its right, the ground flat under it', battle.hx === CFG.CAR_HALF && plain.every((c) => c.hx < battle.hx && c.h < battle.h)
    && q.x0 > CFG.CAR_HALF && q.s0 < hull.s0 && q.s1 > hull.s1 && [q.s0, (q.s0 + q.s1) / 2, q.s1].every((s) => Math.abs(floor(s) - floor(H.car)) < EPS));
  ok('...with nothing standing in the room', flats.obstacles.every((o) => o.hold === H.index || o.s1 < q.s0 - 5 || o.s0 > q.s1 + 5 || o.x1 < q.x0 - CFG.PLAYER_RADIUS || o.x0 > q.x1 + CFG.PLAYER_RADIUS));
  ok('...and nothing laid to come while the level is held there, to come all at once after', flats.spawns.every((sp) => sp.at < H.s || sp.at > q.s1 + 60));

  // --- The ground going by, and the train on the approach
  const runin = sec('The run-in').from, tail = sec('The tail').from;
  ok('the ground is still on the approach, picks up the train\'s speed over the run-in, and goes by at it from the tail on', flats.ground(0) === 0 && flats.ground(runin) === 0
    && flats.ground(tail) === 1 && flats.ground(A.entryS) === 1 && [runin, runin + 100, runin + 200, runin + 300, tail].every((s, i, l) => i === 0 || flats.ground(s) > flats.ground(l[i - 1])));
  ok('...where nothing stands', flats.obstacles.every((o) => o.s1 < runin - 60 || o.s0 >= tail));
  let lagging = true;
  for (let s = 0; s < runin; s += 10) lagging &&= flats.lag(s) > flats.lag(s + 10) && flats.lag(s) - flats.lag(s + 10) < 10;
  ok('on the approach the train is drawn short of its place, going away along the line slower than the mech', flats.lag(0) > 500 && lagging);
  ok('...and where it is laid from the run-in on, before any of its guns come', [runin, tail, A.entryS].every((s) => flats.lag(s) === 0)
    && flats.spawns.every((sp) => sp.s === undefined || sp.s < tail || sp.at >= runin - 30));
  ok('...and never among what stands on the approach', flats.obstacles.filter((o) => o.s0 < runin).every((o) => o.s1 < tail - flats.lag(0)));
  ok('the cut is a canyon with a bend in it, and the line straight from the run-in on', sec('The cut').kind === 'canyon' && (() => {
    const fa = makeFrame(), fb = makeFrame(), fc = makeFrame();
    track.frame(sec('The cut').from, fa); track.frame(sec('The cut').from + 400, fb); track.frame(runin, fc);
    let straight = true;
    for (let s = runin; s < A.entryS; s += 50) { const f = makeFrame(); track.frame(s, f); straight &&= Math.abs(f.t[0]) < 1e-3 && f.t[2] < -0.99; }
    return Math.abs(fb.t[0] - fa.t[0]) > 0.1 && straight;
  })());

  // --- The things by the track (track.js): fixed to the ground, so they come
  // down the train at its speed on top of the level's, each with a line ahead of it.
  const T5 = flats.track, things = carThings(flats), armour = sec('Armour'), drawnSide = readFileSync(path.join(root, 'src/art/trackside.js'), 'utf8');
  const STAGES_TRACKLESS = [1, 2, 3, 4], CARS_LOW = Math.min(...plain.map((c) => c.h)), WIDE = Math.max(...cars.map((c) => c.hx));
  const kinds = (k) => T5.filter((q) => q.kind === k);
  ok('stage 5 has things by its track in the armour: signal gantries, water towers either side, and one bridge', kinds('gantry').length >= 2 && kinds('tower').length >= 2
    && kinds('bridge').length === 1 && new Set(kinds('tower').map((q) => q.side)).size === 2 && T5.every((q) => TRACK_KINDS.includes(q.kind) && q.at >= armour.from && q.at < sec('Into the storm').from)
    && STAGES_TRACKLESS.every((n) => makeStage(n).track.length === 0));
  ok('...each a thing trackside.js draws', TRACK_KINDS.every((k) => drawnSide.includes(`'${k}'`)));
  ok('...none come while the level is held at the battle car, or into the storm\'s fight', T5.every((q) => q.at > H.room.s1 + 60 && sweepOf(q.at, partsOf(q))[1] < A.entryS - 100));
  ok('...each clear of every car, and what is on one, anywhere it goes', T5.every((q) => !trackClash(q, things)), T5.map((q) => { const c = trackClash(q, things); return c ? `${q.kind} at ${q.at}: ${c.s0.toFixed(0)}` : ''; }).filter(Boolean).join());
  ok('...and no higher than that: a gantry\'s beam and the bridge\'s deck just clear the tallest roof they go over, so that a gantry sweeps the roofs', T5.every((q) => q.h === fitTrack(q, things))
    && T5.filter((q) => q.kind !== 'tower').every((q) => Math.abs(partsOf(q)[0].y0 - q.h - CLEARANCE[q.kind]) < EPS) && kinds('gantry').some((q) => partsOf(q)[0].y0 < 26));
  // Room past each, for the mech, wherever it is met: over it under the top of the tube, and under it over a low car.
  const span = (q) => { const [lo, hi] = sweepOf(q.at, partsOf(q)); return [Math.max(lo, armour.from), hi]; };
  const over = (q) => { const [lo, hi] = span(q); let room = Infinity; for (let s = lo; s < hi; s += 5) room = Math.min(room, flats.tubeHH(s) - (floor(s) + partsOf(q)[0].y1)); return room; };
  ok('...with room for the mech over a gantry and the bridge, and under them over a low car', T5.filter((q) => q.kind !== 'tower').every((q) => over(q) > 4 * CFG.PLAYER_RADIUS && partsOf(q)[0].y0 - CARS_LOW > 4 * CFG.PLAYER_RADIUS),
    T5.map((q) => `${q.kind} ${over(q).toFixed(1)}`).join());
  ok('...and beside the train past a tower, over or under its spout, and the bridge between its piers', kinds('tower').every((q) => {
    const [spout, tank] = partsOf({ ...q, side: 1 });
    return tank.x0 - WIDE > 4 * CFG.PLAYER_RADIUS && spout.y0 > 4 * CFG.PLAYER_RADIUS + FLOOR_MARGIN && spout.y1 < 2 * flats.tubeHH(q.at) + FLOOR_MARGIN - 4 * CFG.PLAYER_RADIUS;
  }) && kinds('bridge').every((q) => partsOf(q).slice(1).every((b) => Math.min(Math.abs(b.x0), Math.abs(b.x1)) > 34)));

  // In play: one laid with the mech on the train, at any throttle.
  const lay = (k, inputs, x = 0, y = 0) => {
    const q = T5.find((u) => u.kind === k), sim = createSim(flats, { seed: 1, startS: q.at - 1, noEnemies: true });
    for (const hh of sim.holds) hh.state = 'won';
    const p = sim.player, seen = { warned: null, met: null, hurt: 0, mult: null, vs: new Set() };
    p.x = x; p.y = y;
    for (let i = 0; i < 20 * 120 && sim.state === 'play'; i++) {
      const m = sim.movers[0];
      if (m && seen.warned === null) { const w = trackWarning(sim); if (w) seen.warned = m.s - p.s; }
      if (m && seen.met === null && m.s <= p.s) seen.met = sim.t;
      if (m) seen.vs.add(+m.vs.toFixed(6));
      const h = p.hull;
      step(sim, typeof inputs === 'function' ? inputs(sim) : inputs, DT);
      p.x = x; p.y = y;
      if (sim.movers.length) sim.trackIdx = T5.length;          // this one only
      if (p.hull < h) { seen.hurt++; seen.mult ??= p.mult; }
      sim.events.length = 0;
      if (!sim.movers.length && seen.met !== null) break;
    }
    return { sim, ...seen };
  };
  const g = kinds('gantry')[0], beam = partsOf(g)[0], fg = floor(g.at + 500), mid = fg + (beam.y0 + beam.y1) / 2;
  const slow = lay('gantry', { ...NONE, throttle: -1 }, 16, fg + beam.y0 - 2), fast = lay('gantry', { ...NONE, throttle: 1 }, 16, fg + beam.y0 - 2);
  ok('it comes in ahead as the mech passes where it is laid, and down the train at the train\'s speed whatever the throttle', slow.vs.size === 1 && fast.vs.size === 1
    && [...slow.vs][0] === -trainSpeed(flats, g.at) && [...fast.vs][0] === -CFG.SAND_SPEED * CFG.BASE_SPEED && slow.met > fast.met + 1);
  ok('...and is let go once it is behind', slow.sim.movers.length === 0 && fast.sim.movers.length === 0);
  ok('flying under a gantry\'s beam is clear of it', slow.hurt === 0 && fast.hurt === 0, `${slow.hurt}, ${fast.hurt}`);
  const into = lay('gantry', NONE, 16, mid);
  ok('...and into it is a crash, once, as into anything: down to the slowest', into.hurt === 1 && into.mult === CFG.THROTTLE_MIN, `${into.hurt}`);
  const t1 = kinds('tower')[0], tank = partsOf(t1)[1], ft = floor(t1.at + 500);
  ok('...as into a water tower\'s tank', lay('tower', NONE, t1.side * 40, ft + (tank.y0 + tank.y1) / 2).hurt === 1 && lay('tower', NONE, -t1.side * 20, ft + 28).hurt === 0);
  ok('its line reaches the mech TRACK_LINE ahead of it, and the HUD\'s box names it then', Math.abs(slow.warned - CFG.TRACK_LINE) < 3 && Math.abs(fast.warned - CFG.TRACK_LINE) < 3, `${slow.warned}, ${fast.warned}`);
  const told = (() => { const sim = createSim(flats, { seed: 1, startS: g.at - 1, noEnemies: true }); for (const hh of sim.holds) hh.state = 'won';
    while (!sim.movers.length) step(sim, NONE, DT);
    const m = sim.movers[0], p = sim.player; m.s = p.s + 120;
    p.x = 0; p.y = mid; const a = trackWarning(sim); p.y = fg + beam.y1 + 3; const b = trackWarning(sim); return [a, b]; })();
  ok('...saying how long until it is met, and whether the mech is clear of it where it is', told[0] && told[0].what === 'gantry' && !told[0].safe && told[1].safe && Math.abs(told[0].t - 120 / (60 + CFG.SAND_SPEED * CFG.BASE_SPEED)) < 0.05);
  const track5 = makeStage(5), once = lay('bridge', { ...NONE, throttle: 0.5 }, 0, 3), twice = lay('bridge', { ...NONE, throttle: 0.5 }, 0, 3);
  ok('...the same every time', once.met === twice.met && once.hurt === twice.hurt && track5.track.every((q, i) => q.h === T5[i].h));
  // The autopilot goes over, under or round each, from the armour on.
  const passes = [1, 2, 3].map((seed) => {
    const sim = createSim(flats, { seed, threat: level, startS: armour.from + 1 }), p = sim.player;
    for (const hh of sim.holds) hh.state = 'won';
    let hit = 0, met = 0;
    const gone = new Set();
    for (let i = 0; i < 70 * 120 && sim.state === 'play' && p.s < sec('Into the storm').from + 200; i++) {
      const h = p.hull;
      step(sim, pilot(sim), DT);
      if (p.hull < h && sim.movers.some((m) => crashes(sim, m))) hit++;
      for (const m of sim.movers) if (m.s < p.s && !gone.has(m.id)) { gone.add(m.id); met++; }
      sim.events.length = 0;
    }
    return { hit, met };
  });
  ok('the test pilot gets past every thing by the track without touching one', passes.every((q) => q.hit === 0 && q.met === T5.length), passes.map((q) => `${q.met} met, ${q.hit} hit`).join('; '));

  // --- The skies: their stars are one function (src/art/stars.js), a point on any lens.
  const ownStars = readdirSync(path.join(root, 'src/art')).filter((f) => f.endsWith('.js') && f !== 'stars.js' && /float\s+stars\w*\s*\(/.test(readFileSync(path.join(root, 'src/art', f), 'utf8')));
  ok('no sky has a star function of its own: they are square or a patch on a long lens', ownStars.length === 0, ownStars.join());

  // --- The heat haze (src/art/post.js): as strong as the desert's light says
  // where the mech is, and nothing is drawn so that the haze cannot tell it is near.
  const hazes = Object.fromEntries([...drawn.matchAll(/const (MORNING|DAY|NOON|DIM|STORM) = \{[^\n]*\bhaze: ([\d.]+) \};/g)].map((m) => [m[1], Number(m[2])]));
  ok('every light along the desert says how strong its heat haze is, between none and all', ['MORNING', 'DAY', 'NOON', 'DIM', 'STORM'].every((k) => hazes[k] >= 0 && hazes[k] <= 1), JSON.stringify(hazes));
  ok('...most at noon along the train, some in the morning, and none in the storm', hazes.NOON === 1 && hazes.MORNING > 0 && hazes.MORNING < hazes.DAY && hazes.DAY < hazes.NOON && hazes.STORM === 0);
  const blind = readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js') && /depthTest\s*[:=]\s*false/.test(readFileSync(path.join(root, 'src', f), 'utf8')));
  ok('nothing is drawn without its depth (what goes over everything is ON_TOP in render.js), so the haze leaves what is near still', blind.length === 0, blind.join());
  // A light that grows without end below a shape's foot (exp of minus a
  // varying) overflows the picture where multisampling works a pixel out just
  // past a sliver's edge, and the bloom spreads that one pixel into a black
  // frame (stage 6's dome did, on the way in to the dish). Clamp it first.
  const unbounded = readdirSync(path.join(root, 'src/art')).filter((f) => f.endsWith('.js') && /exp\(\s*-\s*v[A-Z]\w*\.[xyzw]\b/.test(readFileSync(path.join(root, 'src/art', f), 'utf8')));
  ok('no shader\'s light grows without end off the edge of what it is drawn on, to black the picture out', unbounded.length === 0, unbounded.join());

  // --- How the picture is made (src/art/post.js and what it uses)
  const placeLooks = new Set([...Array(STAGE_COUNT).keys()].flatMap((i) => { const st = makeStage(i + 1); return [st.look, st.arena && st.arena.look]; })
    .concat(Object.values(ARENAS).map((a) => a.look), Object.values(PATHS).map((q) => q.look)).filter(Boolean));
  ok('every place says how its light behaves (MOODS in src/art/mood.js)', [...placeLooks].every((l) => MOODS[l]), [...placeLooks].filter((l) => !MOODS[l]).join());
  const TIER = Object.values(TIERS);
  ok('each tier of the picture (src/art/quality.js) costs more than the last, and may draw smaller to keep up', TIER.length === 4
    && TIER.every((q, i) => q.scale[1] < q.scale[0] && (i === 0 || ['out', 'shadow', 'soft', 'ssr', 'air', 'blur', 'probe', 'bloom'].every((k) => q[k] >= TIER[i - 1][k]))));
  // The passes do these themselves: done by the renderer as well, they are done twice.
  const byItself = ['src/render.js', 'src/gallery.js'].filter((f) => /antialias: true|\.toneMapping =|shadowMap\.enabled = true|setPixelRatio\(/.test(readFileSync(path.join(root, f), 'utf8')));
  ok('the renderer leaves anti-aliasing, tone mapping, shadows and size to the passes', byItself.length === 0, byItself.join());

  // --- Through the gate the train runs on, and the mech comes in as it was:
  // over the cars, it keeps its place; just over a car's roof, too low to clear
  // it, it comes in at the roof; under a roof, in line, it is put out to the side.
  const comeIn = (over) => {
    const q = createSim(flats, { startS: A.entryS - 30, threat: level }), p = q.player;
    p.hull = p.maxHull = 1e9;
    let was = null;
    for (let i = 0; i < 300 && q.mode === 'path'; i++) { Object.assign(p, { x: 0, y: A.floorY + over, vx: 0, vy: 0 }); was = { x: p.x, y: p.y }; step(q, NONE, DT); q.events.length = 0; }
    return { mode: q.mode, x: p.x, dy: p.y - was.y, y: p.y - A.floorY };
  };
  const roof = Math.max(...A.cover.map((o) => o.y1 - A.floorY)), high = comeIn(roof + CFG.ARENA_STAND + 4), skim = comeIn(roof + 1), under = comeIn(roof - 8);
  ok('through the gate a mech over the train comes in where it was', high.mode === 'arena' && Math.abs(high.x) < 0.01 && Math.abs(high.dy) < 0.5, JSON.stringify(high));
  ok('...one just over a car\'s roof comes in at the roof, and one under it out to the side', skim.mode === 'arena' && Math.abs(skim.x) < 0.01 && Math.abs(skim.y - roof - CFG.ARENA_STAND) < 0.5
    && under.mode === 'arena' && Math.abs(under.x) > CFG.CAR_HALF, `${JSON.stringify(skim)} ${JSON.stringify(under)}`);

  // --- The test pilot has to clear it, at the threat a fifth stage brings
  const tries = [1, 2, 3].map((seed) => { const sim = createSim(flats, { seed, threat: level }); run(sim, 900, pilot); return sim; });
  ok('the test pilot clears stage 5: the approach, the train, the battle car and the engine', tries.every((q) => q.state === 'clear'), tries.map((q) => `${q.state} at ${q.player.s.toFixed(0)} hull ${q.player.hull}`).join(', '));
  ok('...shooting things down on the way', tries.every((q) => q.kills >= 60), tries.map((q) => q.kills).join());
  const idle = createSim(flats, { threat: level });
  run(idle, 900, NONE);
  ok('doing nothing does not clear stage 5', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 5 test pilot: ${tries.map((q) => `${q.state}, hull ${q.player.hull}/${CFG.HULL}, ${q.kills} kills, ${q.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${flats.length}`);
}

// --- Throttle: a setting that stays where it is left ------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  const p = sim.player, near = (v, w) => Math.abs(v - w) < 1e-9;
  run(sim, 1, NONE);
  ok('at rest the level runs at base speed', near(p.speed, CFG.BASE_SPEED) && Math.abs(p.s - CFG.BASE_SPEED) < 0.01);
  run(sim, 1, { ...NONE, throttle: 1 });
  ok('holding forward brings the level to top speed', near(p.mult, CFG.THROTTLE_MAX), `x${p.mult}`);
  run(sim, 1, NONE);
  ok('letting go keeps the speed', near(p.mult, CFG.THROTTLE_MAX) && near(p.throttle, CFG.THROTTLE_MAX), `x${p.mult}`);
  const s0 = p.s;
  run(sim, 1, NONE);
  ok('top speed covers the ground', Math.abs(p.s - s0 - CFG.BASE_SPEED * CFG.THROTTLE_MAX) < 0.01);
  run(sim, 2, { ...NONE, throttle: -1 });
  ok('back slows the level, never stops it', near(p.mult, CFG.THROTTLE_MIN), `x${p.mult}`);
  run(sim, 1, NONE);
  ok('and it stays slow when let go', near(p.mult, CFG.THROTTLE_MIN), `x${p.mult}`);
  run(sim, 0.2, { ...NONE, throttle: 1 });
  ok('a short press is a small change', p.throttle > CFG.THROTTLE_MIN + 0.1 && p.throttle < CFG.THROTTLE_MIN + 0.3, `x${p.throttle}`);
}

// --- Boost: dash with no direction, held ---------------------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  const p = sim.player;
  run(sim, 0.6, { ...NONE, dash: true });
  ok('dash with no direction boosts', p.boosting && Math.abs(p.mult - (1 + CFG.BOOST_ADD)) < 1e-9, `x${p.mult}`);
  ok('a boost is not a dash', p.dashCd === 0 && p.x === 0 && p.y === 0);
  ok('boosting drains the gauge', p.boost < 0.8);
  run(sim, 0.4, { ...NONE, dash: true, x: 1 });
  ok('you can steer while boosting', p.boosting && p.x > 3 && p.dashCd === 0, `x ${p.x.toFixed(1)}`);
  run(sim, 5, { ...NONE, dash: true });
  ok('a boost ends when the gauge is empty, even if held', !p.boosting && Math.abs(p.mult - 1) < 1e-9, `x${p.mult}`);
  ok('the throttle setting is untouched by a boost', p.throttle === 1);
  run(sim, 0.1, NONE);
  run(sim, 6, NONE);
  ok('the gauge refills', p.boost === 1, `${p.boost}`);
  run(sim, 0.3, { ...NONE, dash: true });
  run(sim, 0.3, NONE);
  ok('letting go ends a boost', !p.boosting && p.mult < 1 + CFG.BOOST_ADD);

  const sim2 = createSim(stage, { noEnemies: true });
  run(sim2, 0.1, { ...NONE, x: 1, dash: true });
  ok('dash with a direction is still a dash', sim2.player.dashCd > 0 && !sim2.player.boosting);
  run(sim2, 1.5, { ...NONE, dash: true });
  ok('holding on after a dash does not boost', !sim2.player.boosting);
}

// --- Random flailing: always inside the tube, always moving forward ---------
for (const seed of [1, 2, 3]) {
  let a = seed * 7919;
  const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const sim = createSim(stage, { seed });
  sim.player.hull = 1e9;                      // survive anything; this is about bounds
  let held = { ...NONE }, outside = 0, stalled = 0, last = sim.player.s;
  const n = Math.round(260 / DT);
  for (let i = 0; i < n && sim.state === 'play'; i++) {
    if (i % 30 === 0) held = { x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 2 - 1, fire: r() > 0.3, dash: r() > 0.6 };
    step(sim, held, DT);
    sim.events.length = 0;
    const p = sim.player;
    if (sim.mode === 'arena') {
      // In the arena: inside the drum, and never inside a piece of cover.
      const A = stage.arena, eps = 1e-6;
      if (Math.hypot(p.s - A.cs, p.x - A.cx) > A.radius - CFG.PLAYER_RADIUS + eps || p.y < A.floorY + CFG.ARENA_STAND - eps || p.y > A.topY - CFG.PLAYER_RADIUS + eps) outside++;
      if (A.cover.some((o) => p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1 && p.y < o.y1 + CFG.PLAYER_RADIUS)) outside++;
      continue;
    }
    if (Math.abs(p.x) > stage.tubeHW(p.s) - CFG.PLAYER_RADIUS + 1e-6 || Math.abs(p.y) > stage.tubeHH(p.s) - CFG.PLAYER_RADIUS + 1e-6) outside++;
    if (p.s - last < CFG.BASE_SPEED * CFG.THROTTLE_MIN * DT - 1e-9) stalled++;
    last = p.s;
  }
  ok(`flailing (seed ${seed}) stays inside the tube and the arena`, outside === 0, `${outside} steps outside`);
  ok(`flailing (seed ${seed}) never stalls the level`, stalled === 0, `${stalled} slow steps`);
  ok(`flailing (seed ${seed}) reaches the arena`, sim.mode === 'arena', sim.mode);
  ok(`flailing (seed ${seed}) leaves no runaway shot count`, sim.pShots.length < 60 && sim.eShots.length < 400, `${sim.pShots.length} / ${sim.eShots.length}`);
}

// --- Dash -----------------------------------------------------------------
{
  const sim = createSim(stage, { noEnemies: true });
  run(sim, 0.5, { ...NONE, x: 1 });
  const x0 = sim.player.x;
  run(sim, 0.2, { ...NONE, x: 1 });
  const plain = sim.player.x - x0;
  const sim2 = createSim(stage, { noEnemies: true });
  run(sim2, 0.5, { ...NONE, x: 1 });
  const x1 = sim2.player.x;
  run(sim2, 0.2, { ...NONE, x: 1, dash: true });
  ok('a dash covers more ground than flying', sim2.player.x - x1 > plain * 2, `${(sim2.player.x - x1).toFixed(1)} against ${plain.toFixed(1)}`);
  ok('a dash needs its cooldown', sim2.player.dashCd > 0);
}

// --- Flyers keep station whatever the speed; turrets do not ------------------
for (const throttle of [-1, 0, 1]) {
  const sim = createSim(stage);
  sim.player.hull = 1e9;
  run(sim, 2.4 / (1 + throttle * 0.4), NONE);     // far enough for the first wave to spawn
  run(sim, 5, { ...NONE, throttle });
  const fl = sim.enemies.filter((e) => e.type === 'flyer' && e.t > 3.5);   // ones that have had time to arrive
  ok(`flyers hold their distance at throttle ${throttle}`, fl.length > 0 && fl.every((e) => Math.abs(e.rel - e.hold) < 3), fl.map((e) => (e.rel - e.hold).toFixed(1)).join(' '));
}

// --- The blast door: flat out makes it, dawdling does not --------------------
{
  const door = stage.obstacles.find((o) => o.closing);
  ok('the stage has a blast door', !!door);
  const attempt = (setting, boost = false) => {
    const sim = createSim(stage, { noEnemies: true, startS: door.closing.trigger - 5 });
    sim.player.hull = 100;
    sim.player.throttle = sim.player.mult = setting;
    let gapAtDoor = -1;
    run(sim, 40, (s) => {
      if (gapAtDoor < 0 && s.player.s >= door.s0) gapAtDoor = gapHalfWidth(s.obstacles.find((o) => o.closing));
      return s.player.s > door.s1 + 20 ? (s.state = 'clear', NONE) : { ...NONE, dash: boost };
    });
    return { lost: 100 - sim.player.hull, gap: gapAtDoor };
  };
  const fast = attempt(CFG.THROTTLE_MAX), cruise = attempt(1), partial = attempt(1.3), boosted = attempt(1.15, true);
  ok('flat out clears the door', fast.lost === 0, `lost ${fast.lost}, gap ${fast.gap.toFixed(2)}`);
  ok('flat out clears the door with room to spare', fast.gap > CFG.PLAYER_RADIUS + 1.5, `half-gap ${fast.gap.toFixed(2)}`);
  ok('a 1.3 setting just makes the door', partial.lost === 0, `lost ${partial.lost}, gap ${partial.gap.toFixed(2)}`);
  ok('cruising does not make the door', cruise.lost === 2, `lost ${cruise.lost}`);
  ok('a boost rescues a slightly slow run', boosted.lost === 0, `lost ${boosted.lost}, gap ${boosted.gap.toFixed(2)}`);
}

// --- The arena ------------------------------------------------------------
{
  const A = stage.arena;
  const dist = (p, b) => Math.hypot(b.s - p.s, b.x - p.x);
  const fresh = () => { const sim = createSim(stage, { startArena: true }); sim.player.hull = 1e9; return sim; };

  ok('the gate is on the arena wall', Math.abs(Math.hypot(A.entryS - A.cs, 0 - A.cx) - A.radius) < 1e-9);
  ok('cover stands clear of the gate', A.cover.every((o) => Math.hypot((o.s0 + o.s1) / 2 - A.cs, (o.x0 + o.x1) / 2 - A.cx) < A.radius - 20 && !(o.x0 < 15 && o.x1 > -15 && o.s0 < A.cs)));

  // Coming in off the path: the scroll speed carries over, then the mech is free.
  const sim = createSim(stage, { startS: A.entryS - 30, noEnemies: true });
  run(sim, 0.6, NONE);
  ok('the path hands over to the arena at the gate', sim.mode === 'arena' && !!sim.boss, sim.mode);
  ok('the boss is the one the arena names', sim.boss.kind === A.boss && sim.boss.type === 'boss' && sim.enemies.includes(sim.boss) && sim.target === sim.boss, sim.boss.kind);
  ok('the mech carries its speed through the gate', sim.player.s > A.entryS + 1);
  run(sim, 1.5, NONE);
  ok('with nothing held the mech comes to rest: nothing scrolls', sim.player.speed < 0.01, `${sim.player.speed}`);

  // Each control does one thing.
  let a2 = fresh(); run(a2, 1, NONE);
  let p = a2.player, d0 = dist(p, a2.boss), y0 = p.y;
  run(a2, 1, { ...NONE, throttle: 1 });
  ok('forward closes on the boss', dist(p, a2.boss) < d0 - 20, `${d0.toFixed(0)} to ${dist(p, a2.boss).toFixed(0)}`);
  ok('forward does not climb', Math.abs(p.y - y0) < 0.01);
  d0 = dist(p, a2.boss);
  run(a2, 1, { ...NONE, y: 1 });
  ok('up climbs', p.y > y0 + 20, `${(p.y - y0).toFixed(1)}`);
  a2 = fresh(); run(a2, 3, NONE); p = a2.player;
  d0 = dist(p, a2.boss);
  const s0 = p.s, x0 = p.x;
  run(a2, 1.5, { ...NONE, x: 1 });
  ok('sideways circles the boss', Math.hypot(p.s - s0, p.x - x0) > 30 && Math.abs(dist(p, a2.boss) - d0) < 0.25 * d0, `moved ${Math.hypot(p.s - s0, p.x - x0).toFixed(0)}, range ${d0.toFixed(0)} to ${dist(p, a2.boss).toFixed(0)}`);

  // Landing and running. The mech hovers until it is flown down onto the floor.
  {
    const count = (s, secs, input) => {
      const seen = {};
      for (let i = 0; i < Math.round(secs / DT); i++) { step(s, input, DT); for (const e of s.events) seen[e.type] = (seen[e.type] || 0) + 1; s.events.length = 0; }
      return seen;
    };
    const g = fresh(), q = g.player, stand = A.floorY + CFG.ARENA_STAND;
    ok('the arena is fast: top speed is most of the level\'s own', CFG.ARENA_SPEED >= 0.75 * CFG.BASE_SPEED && CFG.ARENA_DASH_SPEED > CFG.ARENA_SPEED * CFG.ARENA_BOOST);
    run(g, 1, NONE);
    ok('the mech comes in flying, and hovers when left alone', !q.grounded && q.y > stand + 10 && Math.abs(q.vy) < 1e-9, `y ${q.y.toFixed(1)}`);
    let seen = count(g, 2, { ...NONE, y: -1 });
    ok('diving onto the floor lands, once', q.grounded && Math.abs(q.y - stand) < 1e-9 && seen.land === 1 && !seen.takeoff, JSON.stringify(seen));
    seen = count(g, 0.5, { ...NONE, y: -1 });
    ok('on the floor, down does nothing', q.grounded && q.speed < 0.01 && !seen.land && !seen.step, `speed ${q.speed}`);
    let s0 = q.s, x0 = q.x;
    seen = count(g, 1, { ...NONE, throttle: 1 });
    const ran = Math.hypot(q.s - s0, q.x - x0);
    ok('on the floor, forward runs: along the ground, with footfalls', q.grounded && Math.abs(q.y - stand) < 1e-9 && ran > CFG.ARENA_SPEED * 0.8 && Math.abs(seen.step - ran / CFG.ARENA_STRIDE) <= 1, `ran ${ran.toFixed(1)}, ${seen.step} steps`);
    seen = count(g, 0.3, { ...NONE, x: 1, dash: true });
    ok('a dash on the floor stays on the floor', q.grounded && q.dashCd > 0 && !seen.takeoff);
    seen = count(g, 0.5, { ...NONE, y: 1 });
    ok('climbing takes off', !q.grounded && q.y > stand + 5 && seen.takeoff === 1, JSON.stringify(seen));
    // Feet grip: from rest, a runner is up to speed sooner than a flyer.
    const air = fresh(), feet = fresh();
    run(air, 1, NONE); run(feet, 3, { ...NONE, y: -1 });
    run(air, 0.1, { ...NONE, x: 1 }); run(feet, 0.1, { ...NONE, x: 1 });
    ok('running starts quicker than flying', feet.player.grounded && feet.player.speed > air.player.speed + 5, `${feet.player.speed.toFixed(1)} against ${air.player.speed.toFixed(1)}`);
  }

  // Dash and boost.
  a2 = fresh(); run(a2, 1, NONE); p = a2.player;
  run(a2, 0.3, { ...NONE, x: 1, dash: true });
  ok('arena dash: goes, and is brief safety', p.dashCd > 0 && !p.boosting);
  a2 = fresh(); run(a2, 1, NONE); p = a2.player;
  d0 = dist(p, a2.boss);
  run(a2, 0.8, { ...NONE, dash: true });
  ok('arena boost with no direction is a burst at the boss', p.boosting && Math.abs(p.speed - CFG.ARENA_SPEED * CFG.ARENA_BOOST) < 0.01 && dist(p, a2.boss) < d0 - 30, `speed ${p.speed.toFixed(1)}`);
  run(a2, 0.5, { ...NONE, dash: true, x: 1 });
  ok('arena boost can be steered', p.boosting && p.speed > CFG.ARENA_SPEED * 1.5);
  run(a2, 5, { ...NONE, dash: true });
  ok('arena boost runs out', !p.boosting);

  // The mech cannot be pushed through the boss.
  a2 = fresh(); a2.player.hull = 1e9;
  let inside = 0;
  run(a2, 12, (s) => { if (s.boss && Math.hypot(s.boss.s - s.player.s, s.boss.x - s.player.x, s.boss.y - s.player.y) < s.boss.radius) inside++; return { ...NONE, throttle: 1, y: s.boss && s.boss.y > s.player.y ? 1 : -1 }; });
  ok('the mech cannot fly through the boss', inside === 0, `${inside} steps inside`);

  // Every attack is announced, and the beam locks before it fires.
  a2 = fresh();
  const log = [];
  for (let i = 0; i < Math.round(60 / DT) && a2.state === 'play'; i++) {
    step(a2, { ...NONE, x: 1 }, DT);
    for (const e of a2.events) if (['windup', 'beamlock', 'beam', 'burst'].includes(e.type)) log.push({ ...e, t: a2.t });
    a2.events.length = 0;
  }
  const kinds = new Set(log.filter((e) => e.type === 'windup').map((e) => e.attack));
  ok('the boss uses all three attacks', kinds.size === 3, [...kinds].join(' '));
  let fair = true, beams = 0;
  log.forEach((e, i) => {
    if (e.type !== 'beam') return;
    beams++;
    const lock = log.slice(0, i).reverse().find((q) => q.type === 'beamlock');
    const wind = log.slice(0, i).reverse().find((q) => q.type === 'windup');
    if (!lock || e.t - lock.t < CFG.BEAM_LOCK - 0.02 || !wind || e.t - wind.t < 0.7) fair = false;
  });
  ok('the beam is shown, then locks, then fires', beams > 2 && fair, `${beams} beams`);
  ok('a burst is always wound up first', log.every((e, i) => e.type !== 'burst' || log.slice(Math.max(0, i - 2), i).some((q) => q.type === 'windup' || q.type === 'burst')));

  // Pillars are cover from the beam.
  const pillar = A.cover[0], mid = { s: (pillar.s0 + pillar.s1) / 2, x: (pillar.x0 + pillar.x1) / 2 };
  const beam = { s: mid.s - 40, x: mid.x, y: 0, ds: 1, dx: 0, dy: 0 };
  ok('a pillar stops the beam', Math.abs(beamLength(A.cover, beam) - 35) < 1e-6, `${beamLength(A.cover, beam)}`);
  ok('a beam over open floor runs its full length', beamLength(A.cover, { ...beam, x: mid.x + 20 }) === 400);

  // Cover can be any size. A piece that stops short of the roof can be flown
  // over, and its top is a floor: the mech lands on it and runs, and off the
  // edge it is in the air again, where it hovers.
  {
    const STAND = CFG.ARENA_STAND, R = CFG.PLAYER_RADIUS;
    const box = makeArena(stage.length, { lead: 200, radius: 150, floorY: -30, topY: 60, boss: A.boss, cover: [{ s: -100, x: 0, hs: 10, hx: 8, h: 12 }] });
    const yard = { ...stage, arena: box, arenas: [box] };
    const Y = yard.arena, o = Y.cover[0], top = o.y1;
    ok('a piece of cover is as big as it is said to be', Y.cover.length === 1 && o.s0 === Y.cs - 110 && o.s1 === Y.cs - 90 && o.x0 === -8 && o.x1 === 8 && o.y0 === Y.floorY && top === Y.floorY + 12);
    ok('cover with no height given reaches the roof', A.cover.every((q) => q.y1 === A.topY));
    const at = (s, x, y) => { const g = createSim(yard, { startArena: true }); g.player.hull = 1e9; Object.assign(g.player, { s, x, y, vs: 0, vx: 0, vy: 0 }); return g; };
    const within = (q) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < top + STAND - 1e-6;
    const flown = (g, secs, input) => {
      const seen = { inside: 0, land: [], takeoff: [], step: [] };
      for (let i = 0; i < Math.round(secs / DT); i++) {
        step(g, input, DT);
        if (within(g.player)) seen.inside++;
        for (const e of g.events) if (seen[e.type]) seen[e.type].push(e.y);
        g.events.length = 0;
      }
      return seen;
    };

    // Down onto the top.
    let g = at((o.s0 + o.s1) / 2, 0, top + 12), q = g.player;
    let seen = flown(g, 1, { ...NONE, y: -1 });
    ok('the mech lands on top of cover', q.grounded && Math.abs(q.y - (top + STAND)) < 1e-9 && q.groundY === top && seen.land.length === 1 && seen.land[0] === top && seen.inside === 0, `y ${q.y}, top ${top}, ${seen.land.length} landings`);
    // Along it and off the end: the boss is ahead, so forward is towards the middle.
    seen = flown(g, 0.6, { ...NONE, throttle: 1 });
    ok('it runs along the top, and off the edge it is in the air', !q.grounded && q.s > o.s1 + R && Math.abs(q.y - (top + STAND)) < 1e-9
      && seen.step.length > 0 && seen.step.every((y) => y === top) && seen.takeoff.length === 1 && seen.takeoff[0] === top && seen.inside === 0,
      `s ${(q.s - o.s1).toFixed(1)} past the end, y ${q.y}, ${seen.step.length} steps, ${seen.takeoff.length} take-offs`);

    // Into its side, below the top: stopped. Above the top: over.
    g = at(o.s0 - 20, 0, Y.floorY + STAND + 3); q = g.player;
    seen = flown(g, 0.8, { ...NONE, throttle: 1 });
    ok('cover stops the mech that flies into its side', seen.inside === 0 && q.s <= o.s0 - R + 1e-9 && q.s > o.s0 - R - 0.5, `s ${(q.s - o.s0).toFixed(2)} from the face`);
    g = at(o.s0 - 20, 0, top + STAND + 3); q = g.player;
    seen = flown(g, 1.2, { ...NONE, throttle: 1 });
    ok('...and the mech that is above it flies over', seen.inside === 0 && q.s > o.s1 && !q.grounded, `s ${(q.s - o.s1).toFixed(1)} past it`);

    // The same for anything in a straight line.
    const ray = { s: o.s0 - 40, x: 0, y: top - 1, ds: 1, dx: 0, dy: 0 };
    ok('a beam below the top is stopped, and one above it is not', Math.abs(beamLength(Y.cover, ray) - 40) < 1e-6 && beamLength(Y.cover, { ...ray, y: top + 1 }) === 400);

    // A pillar to the roof has no top to be put onto.
    const pillar = A.cover[0];
    g = createSim(stage, { startArena: true }); q = g.player; q.hull = 1e9;
    Object.assign(q, { s: pillar.s0 - 6, x: (pillar.x0 + pillar.x1) / 2, y: A.topY - R, vs: 0, vx: 0, vy: 0 });
    let through = 0;
    for (let i = 0; i < Math.round(1.5 / DT); i++) {
      // Straight at the pillar, whichever way the boss is.
      step(g, { ...NONE, throttle: q.face.s, x: -q.face.x, y: 1 }, DT);
      if (q.s > pillar.s0 && q.s < pillar.s1 && q.x > pillar.x0 && q.x < pillar.x1) through++;
      g.events.length = 0;
    }
    ok('a pillar to the roof is a wall all the way up', through === 0 && q.y <= A.topY - R + 1e-9 && !q.grounded && q.s <= pillar.s0 - R + 1e-9, `${through} steps inside, s ${(q.s - pillar.s0).toFixed(2)} from the face`);
  }

  // The attacks are real: a mech that sits still is destroyed.
  const still = createSim(stage, { startArena: true });
  run(still, 120, NONE);
  ok('sitting still in the arena is fatal', still.state === 'dead', `${still.state}, hull ${still.player.hull}`);

  // And the boss can be beaten from a fresh start, by the autopilot.
  const fight = createSim(stage, { startArena: true });
  let sawPhase = false;
  for (let i = 0; i < Math.round(300 / DT) && fight.state === 'play'; i++) {
    step(fight, pilot(fight), DT);
    if (fight.events.some((e) => e.type === 'phase')) sawPhase = true;
    fight.events.length = 0;
  }
  ok('the autopilot beats the boss', fight.state === 'clear', `${fight.state}, boss ${fight.boss ? fight.boss.hp : 0}, hull ${fight.player.hull}`);
  ok('the boss changes phase at half hit points', sawPhase);
  console.log(`boss fight: ${fight.state}, hull ${fight.player.hull}/${CFG.HULL}, ${fight.t.toFixed(1)}s`);
}

// --- The carrier's deck, and the rival's frame as a body ------------------------
// The deck has no stage of its own yet: it is tried in place of stage 1's arena.
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena;
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6;
  const refused = (name) => { try { makeStage(1, { arena: name }); return false; } catch (err) { return err instanceof RangeError; } };
  ok('an arena can be tried in place of a stage\'s own', yard.trial === 'arena' && stage.trial === false && yard.number === 1 && yard.length === stage.length
    && D.entryS === stage.arena.entryS && D !== stage.arena);
  ok('an arena that is not in the list is refused', refused('nowhere') && refused('') && refused('toString'));
  ok('every arena waiting for its stage builds, with a boss there is', Object.keys(ARENAS).length > 0 && Object.keys(ARENAS).every((name) => {
    const a = makeStage(1, { arena: name }).arena;
    return Object.hasOwn(BOSSES, a.boss) && a.cover.length > 0 && a.topY > a.floorY && ['drum', 'dome'].includes(a.shape);
  }));
  ok('the deck is a dome with the rival in it', D.shape === 'dome' && D.look === 'deck' && D.boss === 'rival' && D.topY === D.floorY + D.radius
    && stage.arena.shape === 'drum' && stage.arena.look === 'drum');
  // Far enough inside the shell that the mech can stand anywhere on top of it.
  ok('the deck\'s cover stands inside the dome, with room to stand on it', D.cover.every((o) =>
    Math.hypot(Math.max(Math.abs(o.s0 - D.cs), Math.abs(o.s1 - D.cs)) + R, Math.max(Math.abs(o.x0 - D.cx), Math.abs(o.x1 - D.cx)) + R, o.y1 - D.floorY + STAND) < D.radius - R
    && o.y0 === D.floorY && o.y1 < D.topY && typeof o.name === 'string'));
  ok('the way from the gate to where the rival waits is clear', D.cover.every((o) => !(o.x0 < 4 && o.x1 > -4))
    && CFG.RIVAL_START > 0 && CFG.RIVAL_START < D.radius - 20);

  const inDome = (q) => Math.hypot(q.s - D.cs, q.x - D.cx, q.y - D.floorY) <= D.radius - R + EPS && q.y >= D.floorY + STAND - EPS;
  const inCover = (q) => D.cover.some((o) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < o.y1 + STAND - EPS);
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = 1e9; return g; };

  // Coming in: the rival is there, on its feet, and waits.
  let g = duel(), b = g.boss, q = g.player;
  ok('the rival is the deck\'s boss, the size of the mech', b.kind === 'rival' && b.type === 'boss' && g.target === b && b.radius < CFG.BOSS_RADIUS / 2 && b.hp === CFG.RIVAL_HP && inDome(q));
  const from = { s: b.s, x: b.x, y: b.y };
  run(g, CFG.RIVAL_INTRO - 0.1, NONE);
  ok('it waits where it stands while the mech comes in', b.ai === 'intro' && b.s === from.s && b.x === from.x && b.y === D.floorY + STAND && b.grounded
    && b.s === D.cs + CFG.RIVAL_START && b.face.s === -1, `${b.ai} at ${(b.s - D.cs).toFixed(1)}`);
  run(g, 1.5, NONE);
  ok('...and then it moves', b.ai !== 'intro' && Math.hypot(b.s - from.s, b.x - from.x) > 10);

  // Flailing: the mech and the rival both stay in the dome and out of the cover.
  for (const seed of [1, 2, 3]) {
    let a = seed * 104729;
    const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    g = duel({ seed }); b = g.boss; q = g.player;
    let held = { ...NONE }, lost = 0, lostRival = 0;
    for (let i = 0; i < Math.round(90 / DT) && g.state === 'play'; i++) {
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 2 - 1, dash: r() > 0.6 };
      step(g, held, DT);
      g.events.length = 0;
      if (!inDome(q) || inCover(q)) lost++;
      if (!inDome(b) || inCover(b)) lostRival++;
    }
    ok(`flailing on the deck (seed ${seed}) stays inside the dome and out of the cover`, lost === 0 && lostRival === 0, `mech ${lost} steps outside, rival ${lostRival}`);
  }

  // The rival's body, with the mech standing in the middle of the deck.
  g = duel(); b = g.boss; q = g.player;
  const seen = { foeland: 0, foetakeoff: 0, foestep: 0, foedash: 0 };
  let air = 0, feet = 0, afloat = 0, fast = 0, quick = 0, askew = 0, steps = 0, roaming = 0;
  const ranges = [];
  for (let i = 0; i < Math.round(120 / DT); i++) {
    Object.assign(q, { s: D.cs, x: D.cx, y: D.floorY + STAND, vs: 0, vx: 0, vy: 0 });
    step(g, NONE, DT);
    for (const e of g.events) if (e.type in seen) seen[e.type]++;
    g.events.length = 0;
    // Between attacks, and not just come out of one (it may have stopped on
    // top of the mech, which is held where it is here).
    roaming = b.ai === 'roam' ? roaming + DT : 0;
    if (roaming < 0.5) continue;
    steps++;
    b.grounded ? feet++ : air++;
    if (b.grounded && Math.abs(b.y - (b.groundY + STAND)) > EPS) afloat++;
    if (b.speed > CFG.ARENA_DASH_SPEED + EPS) fast++;
    if (b.dashT <= 0 && b.speed > CFG.ARENA_SPEED + EPS) quick++;
    const ds = q.s - b.s, dx = q.x - b.x, d = Math.hypot(ds, dx);
    if (d > 3 && (b.face.s * ds + b.face.x * dx) / d < 0.99) askew++;
    if (i % 20 === 0) ranges.push(d);
  }
  ranges.sort((u, v) => u - v);
  const mid = ranges[ranges.length >> 1];
  ok('the rival flies and runs by turns', air > steps * 0.2 && feet > steps * 0.2 && seen.foeland > 3 && seen.foetakeoff > 3 && seen.foestep > 50, `${air} steps in the air, ${feet} on its feet, ${seen.foeland} landings`);
  ok('on its feet it stands on the floor or on a piece of cover', afloat === 0, `${afloat} steps`);
  ok('it sidesteps, and moves no faster than the mech can', seen.foedash > 10 && fast === 0 && quick === 0, `${seen.foedash} sidesteps, ${fast + quick} steps too fast`);
  ok('it keeps turned towards the mech, and about its distance from it', askew === 0 && Math.abs(mid - CFG.RIVAL_RANGE) < 8, `${askew} steps turned away, ${mid.toFixed(1)} away at the middle`);

  // The same every time, and different with another seed.
  const where = (seed) => { const h = duel({ seed }); run(h, 30, NONE); return [h.boss.s, h.boss.x, h.boss.y].join(); };
  ok('the rival moves the same way every time', where(1) === where(1) && where(1) !== where(2));

  // It is in the way: the mech cannot be flown into it, nor pushed through the deck by it.
  g = duel(); b = g.boss; q = g.player;
  Object.assign(q, { s: b.s - 0.6, x: b.x + 0.3, y: b.y + 14, vs: 0, vx: 0, vy: 0 });
  let within = 0, under = 0;
  for (let i = 0; i < Math.round(2 / DT); i++) {
    step(g, { ...NONE, y: -1 }, DT);
    g.events.length = 0;
    if (Math.hypot(q.s - b.s, q.x - b.x, q.y - b.y) < b.radius) within++;
    if (q.y < D.floorY + STAND - EPS) under++;
  }
  ok('the mech cannot be flown into the rival, or through the deck beside it', b.ai === 'intro' && within === 0 && under === 0, `${within} steps inside it, ${under} under the deck`);

  // It can be cut. (It waits, so the mech can walk up to it.)
  g = duel(); b = g.boss; q = g.player;
  Object.assign(q, { s: b.s - (b.radius + R + 1), x: b.x, y: b.y, vs: 0, vx: 0, vy: 0 });
  step(g, NONE, DT);
  const whole = b.hp;
  ok('the rival is in reach of the blade from beside it', inReach(g, b) && wouldCut(g, b));
  run(g, 0.05, { ...NONE, blade: true }); run(g, CFG.BLADE_TIME, NONE);
  ok('...and a swing cuts it', b.hp === whole - q.bladeDamage, `${whole} to ${b.hp}`);

  // And it can be shot down, by the autopilot with the rifle alone.
  const fight = createSim(yard, { startArena: true });
  let hits = 0;
  for (let i = 0; i < Math.round(300 / DT) && fight.state === 'play'; i++) {
    step(fight, pilot(fight), DT);
    hits += fight.events.filter((e) => e.type === 'hit').length;
    fight.events.length = 0;
  }
  ok('the autopilot brings the rival down with the rifle', fight.state === 'clear' && hits > 50, `${fight.state}, rival ${fight.boss ? fight.boss.hp : 0}`);
  console.log(`duel (autopilot, rifle only): ${fight.state}, hull ${fight.player.hull}/${CFG.HULL}, ${fight.t.toFixed(1)}s, ${hits} hits`);
}

// --- The rival's attacks, the parry, and its breaking off -----------------------
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena;
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6, FLOOR = D.floorY + STAND;
  const inCover = (q) => D.cover.some((o) => q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1 && q.y < o.y1 + STAND - EPS);
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = 1e9; return g; };
  // Play it, keeping what happened and when. `input` may be a function of
  // the sim; `each` is called after every step.
  const play = (g, secs, input = NONE, each = null) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT) && g.state === 'play'; i++) {
      step(g, typeof input === 'function' ? input(g) : input, DT);
      for (const e of g.events) events.push({ ...e, t: g.t });
      g.events.length = 0;
      if (each) each(g, events);
    }
    return { events, of: (type) => events.filter((e) => e.type === type) };
  };
  const put = (body, s, x, y = FLOOR) => Object.assign(body, { s: D.cs + s, x: D.cx + x, y, ps: D.cs + s, px: D.cx + x, py: y, vs: 0, vx: 0, vy: 0 });
  // The rival about to attack, on its feet in the open, with the mech near
  // it: `led` is whether a rush will be aimed ahead of the mech.
  const about = (attack, led = 0, mech = [-20, 15]) => {
    const g = duel(), b = g.boss;
    Object.assign(b, { ai: 'roam', aiT: 0, restT: 0, next: attack === 'rush' ? 1 : 0, rushes: led, flying: false, planT: 1e9, dodgeT: 1e9 });
    put(b, 10, 10); put(g.player, mech[0], mech[1]);
    return g;
  };

  // Standing in the middle, doing nothing: what comes, and how it is announced.
  let g = duel(), b = g.boss, q = g.player;
  let r = play(g, 150, NONE, () => put(q, 0, 0));
  const windups = r.of('windup'), kinds = windups.map((e) => e.attack);
  const after = (e, type) => r.events.find((o) => o.type === type && o.t > e.t);
  ok('the rival attacks with its lance and with a rush, by turns', kinds.filter((k) => k === 'volley').length > 8 && kinds.filter((k) => k === 'rush').length > 8
    && kinds.every((k, i) => i === 0 || k === 'volley' || kinds[i - 1] === 'volley') && kinds.every((k) => k in CFG.RIVAL_WINDUP), kinds.join(' '));
  ok('it rests between one attack and the next', windups.every((e, i) => i === 0 || e.t - windups[i - 1].t > CFG.RIVAL_REST[0] + Math.min(...Object.values(CFG.RIVAL_WINDUP)) - DT));
  ok('a volley is announced before the first shot', windups.filter((e) => e.attack === 'volley').every((e) => { const f = after(e, 'efire'); return f && f.t - e.t >= CFG.RIVAL_WINDUP.volley - DT; }));
  ok('a rush is announced, and its line locks before it comes', windups.filter((e) => e.attack === 'rush').every((e) => {
    const lock = after(e, 'beamlock'), go = after(e, 'rush');
    return lock && go && Math.abs(go.t - e.t - CFG.RIVAL_WINDUP.rush) < DT * 1.5 && Math.abs(go.t - lock.t - CFG.RIVAL_RUSH_LOCK) < DT * 1.5;
  }) && CFG.RIVAL_RUSH_LOCK >= 0.3 && CFG.RIVAL_WINDUP.rush > CFG.RIVAL_RUSH_LOCK + 0.3);
  const hurts = r.of('hurt');
  ok('standing still is hit by both', hurts.some((e) => e.kind === 'shot') && hurts.some((e) => e.kind === 'rush'), hurts.map((e) => e.kind).join(' '));
  ok('the fight is the same every time, attacks and all', (() => { const h = duel(); const again = play(h, 150, NONE, () => put(h.player, 0, 0)); return again.events.length === r.events.length && h.boss.s === b.s && h.boss.x === b.x; })());

  // The volley: so many shots, after a sidestep, alternately led and not. The
  // mech is held where it is but "moving" across the rival's view, so the
  // lead can be told: how far to the side of the mech each shot is sent, as a
  // share of how far the mech would go in the time the shot takes.
  g = about('volley'); b = g.boss; q = g.player;
  const leads = [];
  let across = [0, 1], shots = 0;
  r = play(g, 3, NONE, (h) => {
    if (h.eShots.length > shots) {
      const sh = h.eShots[h.eShots.length - 1], t = Math.hypot(q.s - sh.s, q.x - sh.x, q.y - sh.y) / CFG.RIVAL_SHOT_SPEED, v = Math.hypot(q.vs, q.vx);
      leads.push(((sh.s + sh.vs * t - q.s) * across[0] + (sh.x + sh.vx * t - q.x) * across[1]) / (v * t));
    }
    shots = h.eShots.length;
    put(q, -20, 15);
    const d = Math.hypot(q.s - b.s, q.x - b.x);
    across = [-(q.x - b.x) / d, (q.s - b.s) / d];
    q.vs = across[0] * 30; q.vx = across[1] * 30;
  });
  const dashAt = r.of('foedash')[0], first = r.of('efire')[0];
  ok('a volley is so many shots from the lance, after a sidestep', leads.length === CFG.RIVAL_VOLLEY && r.of('windup').length === 1 && !!dashAt && dashAt.t < first.t, `${leads.length} shots`);
  ok('...alternately aimed ahead of the mech and nearly at it', leads.every((k, i) => (i % 2 ? k > 0.8 && k < 1.2 : k > 0.15 && k < 0.55)), leads.map((k) => k.toFixed(2)).join(' '));
  const circling = play(duel(), 120, { ...NONE, x: 1 }).of('hurt').filter((e) => e.kind === 'shot').length;
  ok('a mech that only circles is hit by the lance, again and again', circling >= 8, `${circling} times in two minutes`);
  const far9 = duel({ threat: 9 });
  ok('threat adds shots to the volley and hit points, and leaves the warnings alone', far9.boss.hp > CFG.RIVAL_HP && (() => {
    Object.assign(far9.boss, { ai: 'roam', aiT: 0, restT: 0, next: 0, planT: 1e9, dodgeT: 1e9 });
    const v = play(far9, 3, NONE, () => put(far9.player, 0, 0));
    return v.of('efire').length === CFG.RIVAL_VOLLEY + Math.floor(9 / CFG.THREAT_BOSS_VOLLEY) && v.of('efire')[0].t - v.of('windup')[0].t >= CFG.RIVAL_WINDUP.volley - DT;
  })());

  // The rush. Standing still: the line follows the mech, then locks.
  g = about('rush'); b = g.boss; q = g.player;
  const start = { s: b.s, x: b.x };
  let followed = true, wandered = 0, lockedDir = null, held = true, moved = 0, offLine = 0, speedy = true, lineLen = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 2.5, NONE, (h) => {
    const beam = h.beam;
    if (b.ai === 'windup') {
      wandered = Math.max(wandered, Math.hypot(b.s - start.s, b.x - start.x));
      // Half-way through the aim the mech is somewhere else: the line goes with it.
      if (beam.state === 'aim') { const d = Math.hypot(q.s - b.s, q.x - b.x); if ((beam.ds * (q.s - b.s) + beam.dx * (q.x - b.x)) / d < 0.9999) followed = false; }
      if (beam.state === 'aim' && b.aiT < 0.8 && b.aiT > CFG.RIVAL_RUSH_LOCK + 0.1) put(q, -20, 5);
      if (beam.state === 'lock') {
        if (!lockedDir) { lockedDir = [beam.ds, beam.dx, beam.dy]; lineLen = beam.len; put(q, -20, 16); }     // ...and steps off it once it has locked
        else if (beam.ds !== lockedDir[0] || beam.dx !== lockedDir[1]) held = false;
      }
    } else if (b.rushing && lockedDir) {
      const ms = b.s - b.ps, mx = b.x - b.px, m = Math.hypot(ms, mx, b.y - b.py);
      moved += m;
      if (m > EPS && (ms * lockedDir[0] + mx * lockedDir[1]) / m < 0.9999) offLine++;
      if (m > CFG.RIVAL_RUSH_SPEED * DT + EPS) speedy = false;
    }
  });
  ok('the rival holds still to rush, and its line follows the mech', b.attack === 'rush' && wandered < 2 && followed && r.of('windup').length === 1, `moved ${wandered.toFixed(2)}`);
  ok('...then locks, and does not follow any more', !!lockedDir && held && r.of('beamlock').length === 1);
  ok('it comes down the line, fast, and on past where it was aimed', offLine === 0 && speedy && Math.abs(moved - lineLen) < 0.01 && CFG.RIVAL_RUSH_SPEED > CFG.ARENA_DASH_SPEED
    && Math.abs(lineLen - (Math.hypot(30, 5) + CFG.RIVAL_RUSH_PAST)) < 0.01, `${moved.toFixed(2)} of ${lineLen.toFixed(2)}`);
  ok('a mech that has stepped off the line is not touched', r.of('hurt').length === 0 && r.of('open').length === 1 && !r.of('open')[0].parried);
  ok('the line never fires: it is only the warning', r.of('beam').length === 0 && g.beam === null);

  // Afterwards it is open: it stays where it stopped, slow to turn, and does nothing.
  g = about('rush'); b = g.boss; q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 0.6);
  const opened = r.of('open')[0];
  ok('standing on the line costs hull, once', r.of('hurt').length === 1 && r.of('hurt')[0].kind === 'rush' && q.hull === 1e9 - CFG.RIVAL_RUSH_DAMAGE && CFG.RIVAL_RUSH_DAMAGE > 1);
  const stopped = { s: b.s, x: b.x }, back = (b.face.s * (q.s - b.s) + b.face.x * (q.x - b.x)) / Math.hypot(q.s - b.s, q.x - b.x);
  const hp0 = b.hp, gap = Math.hypot(q.s - b.s, q.x - b.x);
  r = play(g, CFG.RIVAL_OPEN - (g.t - opened.t) - 0.05, (h) => ({ ...NONE, throttle: 1, blade: wouldCut(h, b) && h.player.bladeT <= 0 && !h.player.bladeHeld }));
  ok('it goes by the mech, and does not carry it along', gap > CFG.RIVAL_RUSH_PAST && gap < CFG.RIVAL_RUSH_PAST + 5, `${gap.toFixed(1)} past it`);
  ok('after a rush it is open: it stands where it stopped, with its back to the mech', !!opened && b.ai === 'open' && Math.hypot(b.s - stopped.s, b.x - stopped.x) < 0.5 && back < 0
    && r.of('windup').length === 0 && r.of('foedash').length === 0 && r.of('efire').length === 0, `facing ${back.toFixed(2)}`);
  ok('...and there is time to close and cut it', b.hp <= hp0 - q.bladeDamage && CFG.RIVAL_OPEN >= 0.8, `${hp0} to ${b.hp}`);
  r = play(g, 0.2 + CFG.RIVAL_REST[0] - 0.1);
  ok('...then it is away again, and rests before the next attack', b.ai === 'roam' && r.of('windup').length === 0);

  // A dash as it comes is the other way out.
  g = about('rush'); q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1, (h) => ({ ...NONE, x: 1, dash: !!h.boss.rushing }));
  ok('a dash across the line as the rush comes gets clear', r.of('dash').length === 1 && r.of('hurt').length === 0 && r.of('rush').length === 1);

  // Every other rush is aimed where a mech that keeps going will be.
  const strafed = (led, x) => { const h = about('rush', led); return play(h, CFG.RIVAL_WINDUP.rush + 1, { ...NONE, x }).of('hurt').filter((e) => e.kind === 'rush').length; };
  ok('a rush aimed at the mech misses one that keeps circling', strafed(0, 1) === 0 && strafed(0, -1) === 0);
  ok('...and the next is aimed where a circling mech will be', strafed(1, 1) === 1 && strafed(1, -1) === 1, `${strafed(1, 1)} and ${strafed(1, -1)}`);
  g = about('rush', 1); b = g.boss; q = g.player;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1, (h) => ({ ...NONE, x: h.beam && h.beam.state === 'lock' || h.boss.rushing ? -1 : 1 }));
  ok('...so turning back when the line locks is the answer to it', r.of('hurt').length === 0 && r.of('rush').length === 1);
  const pair = duel(); Object.assign(pair.boss, { ai: 'roam', restT: 0, next: 1 });
  r = play(pair, 60, NONE, () => put(pair.player, 0, 0));
  ok('the rushes are aimed at the mech and ahead of it by turns', pair.boss.rushes >= 4 && pair.boss.lead === (pair.boss.rushes - 1) % 2);

  // Cover: it does not rush at what it cannot see, and what gets behind cover
  // while it aims is safe there.
  const island = D.cover.find((o) => o.name === 'island');
  g = about('rush', 0, [6, 75]); b = g.boss; q = g.player;
  put(b, 6, 20);
  r = play(g, 0.1);
  ok('it does not rush a mech behind cover: that gets the lance', b.attack === 'volley' && island.x0 > b.x && island.x1 < q.x);
  g = about('rush', 0, [-30, 30]); b = g.boss; q = g.player;
  put(b, 6, 20);
  let short = true, inside = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 1.5, NONE, (h) => {
    if (b.ai === 'windup' && b.aiT < 0.8) put(q, 6, 75);
    if (h.beam && h.beam.state === 'lock' && h.beam.x + h.beam.dx * h.beam.len > island.x0 - R) short = false;
    if (inCover(b)) inside++;
  });
  ok('a rush stops at cover: the mech behind it is safe', b.attack === 'rush' && r.of('rush').length === 1 && short && inside === 0 && b.x < island.x0 && r.of('hurt').length === 0 && r.of('open').length === 1,
    `rival at ${(b.x - D.cx).toFixed(1)}, island from ${(island.x0 - D.cx).toFixed(1)}`);

  // --- The parry -----------------------------------------------------------------
  // The mech stands on the line and swings so many steps after the rush sets off.
  // `held`: what else is held, as a function of the sim. Also kept: how fast
  // each was going away from the other just after the blades met, and how far
  // apart they were then.
  const swingAt = (k, held = null) => {
    const h = about('rush', 0, [-24, 10]), hb = h.boss, hq = h.player;
    let since = -1, met = null;
    const res = play(h, CFG.RIVAL_WINDUP.rush + 0.8, () => {
      if (hb.rushing || since >= 0) since++;
      return { ...NONE, ...(held ? held(h) : null), blade: since === k };
    }, (hh, events) => {
      if (met || !events.some((e) => e.type === 'parry')) return;
      const d = Math.hypot(hq.s - hb.s, hq.x - hb.x), us = (hq.s - hb.s) / d, ux = (hq.x - hb.x) / d;
      met = { gap: d, mech: hq.vs * us + hq.vx * ux, rival: hb.vs * us + hb.vx * ux };
    });
    return { h, hb, hq, res, met, parried: res.of('parry').length, hurt: res.of('hurt').length };
  };
  const span = [];
  for (let k = 0; k < 40; k++) if (swingAt(k).parried) span.push(k);
  const window = span.length * DT;
  ok('a swing as the rush arrives parries it', span.length > 0 && span.every((k, i) => i === 0 || k === span[i - 1] + 1), `steps ${span[0]} to ${span[span.length - 1]}`);
  ok('...in a window a person can meet, and not by mashing', window >= 0.12 && window <= 0.3 && window < CFG.BLADE_TIME * 0.75, `${window.toFixed(3)} s`);
  ok('...too late, and the blades do not meet', swingAt(span[span.length - 1] + 6).parried === 0 && swingAt(span[span.length - 1] + 6).hurt === 1 && swingAt(-1).hurt === 1);
  const met = swingAt(span[span.length >> 1]);
  const pe = met.res.of('parry')[0], oe = met.res.of('open')[0];
  ok('a parry hurts neither', met.hurt === 0 && met.hq.hull === 1e9 && met.hb.hp === met.hb.maxHp && met.res.of('hit').length === 0 && met.res.of('shield').length === 0);
  const thrown = Math.hypot(met.hq.s - met.hb.s, met.hq.x - met.hb.x) - met.met.gap;
  ok('...and throws both back', !!pe && !!oe && oe.parried === true && met.met.mech > CFG.PARRY_PUSH * 0.9 && met.met.rival < -CFG.PARRY_PUSH * 0.9 && thrown > 8 && thrown < 30,
    `${thrown.toFixed(1)} further apart`);
  ok('...and leaves the rival open for longer', met.hb.ai === 'open' && met.hb.reeling && CFG.RIVAL_OPEN_PARRIED >= CFG.RIVAL_OPEN * 1.5
    && Math.abs(met.hb.aiT - (CFG.RIVAL_OPEN_PARRIED - (met.h.t - oe.t))) < DT * 1.5 && met.h.beam === null && !met.hb.rushing);
  // After the parry there is time to close and cut it.
  {
    const { h, hb, hq } = met;
    const hpBefore = hb.hp;
    const res = play(h, CFG.RIVAL_OPEN_PARRIED - (h.t - oe.t) - 0.05, (hh) => ({ ...NONE, throttle: 1, blade: wouldCut(hh, hb) && hh.player.bladeT <= 0 && !hh.player.bladeHeld }));
    ok('there is time after a parry to close and cut it, more than once', hb.ai === 'open' && hb.hp <= hpBefore - 2 * hq.bladeDamage && res.of('windup').length === 0, `${hpBefore} to ${hb.hp}`);
  }
  // The blade swinging by itself (a touch screen).
  const idle = swingAt(-2, (h) => ({ autoBlade: true, throttle: h.boss.ai === 'open' ? 1 : 0 }));
  const keen = swingAt(-2, (h) => ({ autoBlade: true, throttle: h.boss.rushing || (h.beam && h.beam.state === 'lock') ? 1 : 0 }));
  const before = (v, type) => v.res.of(type).filter((e) => e.t < v.res.of('open')[0].t).length;
  ok('the blade does not swing at a rush by itself', before(idle, 'swing') === 0 && idle.parried === 0 && idle.hurt === 1, `${before(idle, 'swing')} swings`);
  ok('...but it does cut the rival once that is open and the mech has closed with it', idle.res.of('swing').length > 0 && idle.hb.hp < idle.hb.maxHp);
  ok('...and flown at the rush, it parries', keen.parried === 1 && keen.hurt === 0, `${keen.res.of('swing').length} swings, ${keen.parried} parries`);
  ok('the autopilot never parries', (() => { const h = createSim(yard, { startArena: true }); return play(h, 300, pilot).of('swing').length === 0 && h.state === 'clear'; })());

  // --- Beaten, it breaks off -------------------------------------------------------
  g = duel(); b = g.boss; q = g.player;
  put(q, 0, 0);
  play(g, CFG.RIVAL_INTRO + 3, NONE, () => put(q, 0, 0));
  const score0 = g.score, salvage0 = g.salvage;
  b.hp = 0;
  let below = 0, risen = 0;
  r = play(g, 5, NONE, (h) => { if (h.leaving && b.y < FLOOR - EPS) below++; risen = Math.max(risen, Math.hypot(b.s - D.cs, b.x - D.cx, b.y - D.floorY)); });
  const kill = r.of('kill')[0], down = r.of('bossdown')[0], pass = r.of('shellpass')[0], clear = r.of('clear')[0];
  ok('beaten, the rival is not destroyed: it is still there, and the fight is won', !!kill && kill.beaten === true && kill.enemy === 'boss' && !!down && down.beaten === true
    && g.boss === null && g.leaving === b && !g.enemies.includes(b) && g.score === score0 + CFG.RIVAL_SCORE && g.salvage === salvage0 + CFG.SALVAGE.rival);
  ok('...it reels, then leaves through the shield before the stage is called clear', !!pass && !!clear && pass.t - down.t > CFG.RIVAL_REEL && pass.t < clear.t - 0.3
    && risen > D.radius + 20 && below === 0 && b.y > D.floorY + 40 && g.state === 'clear' && r.of('shellpass').length === 1, pass ? `out ${(pass.t - down.t).toFixed(2)} s after it is beaten` : 'never out');
  ok('...and nothing of its attacks is left behind', g.beam === null && g.eShots.length === 0 && r.of('efire').length === 0 && r.of('windup').length === 0 && r.of('hurt').length === 0 && !b.rushing);
  // (Stage 2's) Beaten in the air, it comes down onto the deck first, where
  // deck-part has it kneel: a foeland marked beaten, and only then it goes.
  g = duel(); b = g.boss; q = g.player;
  put(q, 0, 0);
  play(g, CFG.RIVAL_INTRO + 3, NONE, () => put(q, 0, 0));
  b.y = D.floorY + 14; b.vy = 0; b.grounded = false;
  b.hp = 0;
  r = play(g, 6, NONE);
  const fell = r.of('foeland').filter((e) => e.beaten), out = r.of('shellpass')[0], done = r.of('clear')[0];
  ok('beaten in the air on the deck, the rival comes down onto it before it leaves', fell.length === 1 && Math.abs(fell[0].y - D.floorY) < 0.5 && !!out && !!done
    && out.t - fell[0].t > CFG.RIVAL_REEL && done.t - out.t >= CFG.RIVAL_GONE - DT, fell.length ? `down ${(fell[0].t - r.of('bossdown')[0].t).toFixed(2)} s after it is beaten` : 'never down');
  g = about('rush'); b = g.boss;
  play(g, CFG.RIVAL_WINDUP.rush - 0.1);
  b.hp = 0;
  r = play(g, 1);
  ok('beaten while its rush is aimed, the line goes with it', g.beam === null && g.leaving === b && r.of('rush').length === 0 && r.of('hurt').length === 0);
  const wardenDown = createSim(stage, { startArena: true });
  wardenDown.player.hull = 1e9;
  play(wardenDown, 1);
  wardenDown.boss.hp = 0;
  r = play(wardenDown, 4);
  ok('the warden is destroyed, as before', r.of('kill')[0].beaten === false && r.of('bossdown')[0].beaten === false && wardenDown.leaving === null && wardenDown.state === 'clear');

  // --- The second phase ------------------------------------------------------------
  // The rival already in it and about to attack, as in about(), with the guns
  // silent unless asked for.
  const late = (attack, led = 0, mech = [-20, 15], guns = false) => {
    const h = about(attack, led, mech);
    Object.assign(h.boss, { phase: 2, hp: Math.floor(h.boss.maxHp / 2), next: ['swarm', 'rush', 'volley'].indexOf(attack), gunT: guns ? 0 : 1e9 });
    return h;
  };
  // How it changes: at half its hit points, once, and never part-way through
  // an attack or while it is open.
  g = about('rush'); b = g.boss; q = g.player;
  let changedFrom = null, was = b.ai, shifted = 0, shiftMoved = 0;
  r = play(g, CFG.RIVAL_WINDUP.rush + 12, NONE, (h) => {
    if (b.ai === 'windup' && b.phase === 1) b.hp = b.maxHp / 2;
    if (b.ai === 'shift' && was !== 'shift') { changedFrom = was; shifted = h.t; }
    if (b.ai === 'shift' && h.t - shifted > 0.3) shiftMoved = Math.max(shiftMoved, Math.hypot(b.vs, b.vx, b.vy));
    was = b.ai;
  });
  const turned = r.of('phase'), opened1 = r.of('open')[0];
  ok('at half its hit points the rival changes, once', turned.length === 1 && b.phase === 2 && b.hp <= b.maxHp / 2);
  ok('...after the rush it was making, and the time it is open for that', changedFrom === 'roam' && !!opened1 && turned[0].t - opened1.t >= CFG.RIVAL_OPEN - DT, `from ${changedFrom}`);
  ok('...standing for a moment, and attacking only after it', CFG.RIVAL_SHIFT >= 0.8 && shiftMoved < 0.5 && r.of('windup')[1].t - turned[0].t >= CFG.RIVAL_SHIFT
    && r.of('gunmark')[0].t - turned[0].t > CFG.RIVAL_SHIFT && r.of('windup')[1].attack === 'swarm');
  g = duel(); b = g.boss; b.hp = b.maxHp / 2 + 1;
  r = play(g, 60, NONE, () => { put(g.player, 0, 0); });
  ok('above half there are no guns, no swarm, and no second rush', b.phase === 1 && r.of('phase').length === 0 && r.of('gunmark').length === 0 && r.of('foelasers').length === 0
    && r.of('skid').length === 0 && r.of('windup').every((e) => !e.again));
  const long = (seed) => { const h = duel({ seed }); h.boss.hp = h.boss.maxHp / 2; const v = play(h, 60, NONE, () => put(h.player, 0, 0)); return { h, v, is: [h.boss.s, h.boss.x, v.events.length].join() }; };
  const second = long(1);
  ok('the second phase is the same every time too', second.is === long(1).is && second.is !== long(2).is);
  const kinds2 = [second, long(2), long(3)].flatMap((o) => o.v.of('windup').filter((e) => !e.again).map((e) => e.attack));
  ok('in it there are three attacks, the swarm among them', ['swarm', 'rush', 'volley'].every((k) => kinds2.filter((j) => j === k).length >= 9), kinds2.join(' '));
  ok('quicker is still fair: every warning is long enough to act on', CFG.RIVAL_WINDUP.rush * CFG.RIVAL_QUICK.windup >= CFG.RIVAL_RUSH_LOCK + 0.3 && CFG.RIVAL_AGAIN >= CFG.RIVAL_RUSH_LOCK + 0.3
    && CFG.RIVAL_WINDUP.volley * CFG.RIVAL_QUICK.windup >= 0.4 && CFG.RIVAL_GUN_FUSE >= 1.2);

  // The rush comes twice. (The mech steps off each line once it has locked.)
  const aside = (h) => ({ ...NONE, x: h.beam && h.beam.state === 'lock' || h.boss.rushing ? 1 : 0 });
  g = late('rush'); b = g.boss;
  r = play(g, 4.2, aside);
  const twice = r.of('rush'), locks2 = r.of('beamlock'), again = r.of('windup').find((e) => e.again);
  ok('the rush comes twice, then it is open', twice.length === 2 && r.of('skid').length === 1 && r.of('open').length === 1 && r.of('open')[0].t > twice[1].t, `${twice.length} rushes, ${r.of('open').length} open`);
  ok('...the second announced and locked like the first', !!again && locks2.length === 2 && Math.abs(twice[1].t - again.t - CFG.RIVAL_AGAIN) < DT * 1.5 && Math.abs(twice[1].t - locks2[1].t - CFG.RIVAL_RUSH_LOCK) < DT * 1.5);
  ok('...and stepping off both lines is not touched', r.of('hurt').length === 0);
  const struck2 = play(late('rush'), 4.2).of('hurt');
  ok('standing for both is hit', struck2.length >= 1 && struck2.every((e) => e.kind === 'rush'));
  {
    const h = late('rush', 0, [-24, 10]), hb = h.boss;
    let since = -1;
    const res = play(h, 4, () => { if (hb.rushing || since >= 0) since++; return { ...NONE, blade: since === span[span.length >> 1] }; });
    ok('a parry ends it: the second rush does not come', res.of('parry').length === 1 && res.of('open').length === 1 && res.of('open')[0].parried
      && res.of('windup').filter((e) => e.t < res.of('open')[0].t + CFG.RIVAL_OPEN_PARRIED).length === 1 && res.of('skid').length === 0);
  }
  g = late('rush', 0, [-30, 30]); b = g.boss; q = g.player;
  put(b, 6, 20);
  r = play(g, 2.6, NONE, () => { if ((b.ai === 'windup' && b.aiT < 0.6) || b.ai !== 'windup') put(q, 6, 75); });
  ok('...and neither does it at a mech that has got behind cover', r.of('rush').length === 1 && r.of('open').length === 1 && r.of('hurt').length === 0, `${r.of('rush').length} rushes`);

  // The swarm.
  const swarm = (input, each, secs = 6) => { const h = late('swarm'); return { h, res: play(h, secs, input, each) }; };
  let sw = swarm(NONE);
  const waves = sw.res.of('foelasers'), wound = sw.res.of('windup')[0];
  ok('the swarm is announced, and comes in waves', wound.attack === 'swarm' && waves.length === CFG.RIVAL_SWARM_WAVES && waves[0].t - wound.t >= CFG.RIVAL_WINDUP.swarm * CFG.RIVAL_QUICK.windup - DT
    && Math.abs(waves[1].t - waves[0].t - CFG.RIVAL_SWARM_GAP) < DT * 1.5 && waves.every((e) => e.n === CFG.RIVAL_SWARM));
  const byLaser = (v) => v.res.of('hurt').filter((e) => e.kind === 'laser');
  ok('standing still, each wave costs hull once', byLaser(sw).length === CFG.RIVAL_SWARM_WAVES && sw.res.of('lockbreak').length === 0, `${byLaser(sw).length} hits`);
  ok('...with time to see it coming', byLaser(sw)[0].t - waves[0].t > 0.9);
  for (const x of [1, -1]) { sw = swarm({ ...NONE, x }, null, 3.6); ok(`circling does not shake it off (${x})`, byLaser(sw).length >= 1, `${byLaser(sw).length} hits`); }
  // One dash for each wave, pressed when its first laser is nearly there.
  const dodge = (h) => ({ ...NONE, x: 1, dash: h.eShots.some((sh) => sh.home && sh.flight < 0.3) && h.player.dashCd <= 0 });
  sw = swarm(dodge, null, 3.6);
  ok('a dash breaks every lock in the air, and gets clear', byLaser(sw).length === 0 && sw.res.of('lockbreak').length >= 1 && sw.res.of('lockbreak')[0].dash === true && sw.res.of('lockbreak')[0].n === CFG.RIVAL_SWARM,
    `${byLaser(sw).length} hits, ${sw.res.of('dash').length} dashes`);
  ok('...and the dash is back before the next wave lands', CFG.RIVAL_SWARM_GAP > CFG.DASH_COOLDOWN);
  {
    const h = late('swarm', 0, [6, 75]), hb = h.boss;
    put(hb, 6, 0);
    const v = play(h, 6, NONE, () => { put(hb, 6, 0); put(h.player, 6, 75); hb.shotCd = 1e9; });
    const broke = v.of('lockbreak');
    ok('cover breaks it too', v.of('foelasers').length === CFG.RIVAL_SWARM_WAVES && v.of('hurt').length === 0 && broke.length > 0 && broke.every((e) => !e.dash), `${v.of('hurt').length} hits`);
  }
  let strays = 0;
  swarm(NONE, (h) => { for (const sh of h.eShots) if ((sh.home && sh.y < D.floorY - EPS) || ![sh.s, sh.x, sh.y].every(Number.isFinite)) strays++; });
  ok('no laser on its way to the mech goes through the deck', strays === 0);

  // The ship's guns. One circle, with the rival kept out of it.
  const shell = (input, mech) => {
    const h = late('volley', 0, [0, 0], true), hb = h.boss;
    h.boss.restT = 1e9;
    put(h.player, 0, 0, mech?.y ?? FLOOR);
    return play(h, CFG.RIVAL_GUN_FUSE + 0.1, input, () => { hb.restT = 1e9; if (mech?.hold) put(h.player, 0, 0, mech.y); });
  };
  let sh1 = shell(NONE);
  const landed = sh1.of('gunland')[0], marked = sh1.of('gunmark')[0];
  ok('the ship\'s guns mark a circle where the mech is, then hit it', !!marked && Math.hypot(marked.s - D.cs, marked.x - D.cx) < 0.5 && landed.s === marked.s && landed.x === marked.x
    && Math.abs(landed.t - marked.t - CFG.RIVAL_GUN_FUSE) < DT * 1.5 && sh1.of('hurt').length === 1 && sh1.of('hurt')[0].kind === 'shell');
  ok('...at any height', shell(NONE, { y: 30, hold: true }).of('hurt').length === 1);
  ok('...but a mech that leaves the circle is safe', shell((h) => ({ ...NONE, throttle: h.guns.length && underGun(h.guns[0], h.player.s, h.player.x) ? -1 : 0 })).of('hurt').length === 0);
  ok('...and a dash\'s safety does not save one inside it', (() => {
    const h = late('volley', 0, [0, 0], true);
    put(h.player, 0, 0);
    return play(h, CFG.RIVAL_GUN_FUSE + 0.1, NONE, () => { h.boss.restT = 1e9; put(h.player, 0, 0); h.player.dashInv = 0.2; }).of('hurt').length === 1;
  })());
  const marksAll = second.v.of('gunmark');
  ok('the guns go on firing, and every circle is on the deck', marksAll.length > 30 && marksAll.every((e) => Math.hypot(e.s - D.cs, e.x - D.cx) <= D.radius - 4 + EPS), `${marksAll.length} circles in a minute`);
  g = late('swarm', 0, [0, 0], true); b = g.boss;
  play(g, 2.2);
  const waiting = g.guns.length + g.eShots.length;
  b.hp = 0;
  r = play(g, 3);
  ok('beaten, its lasers and the ship\'s guns stop with it', waiting > 0 && g.guns.length === 0 && g.eShots.length === 0 && r.of('gunland').length === 0 && r.of('hurt').length === 0 && g.state === 'clear');

  // --- Is it fair? Pilots with a person's reactions, who never parry ---------------
  const bout = (reaction, seed) => { const h = createSim(yard, { startArena: true, seed }); run(h, 300, slowPilot(reaction)); return h; };
  const quick = [1, 2, 3].map((seed) => bout(0.25, seed)), slowish = [1, 2, 3].map((seed) => bout(0.4, seed));
  const tell = (list) => list.map((h) => `${h.state} hull ${h.player.hull} ${h.t.toFixed(1)}s`).join(', ');
  ok('a pilot with quarter-second reactions beats the rival', quick.every((h) => h.state === 'clear'), tell(quick));
  ok('slower reactions still get through it', slowish.every((h) => h.state === 'clear'), tell(slowish));
  console.log(`rival against 0.25 s reactions: ${tell(quick)};  0.4 s: ${tell(slowish)}`);
}

// --- The mech's power, out (src/power.js) ---------------------------------------
// Tried on the deck, whose boss is put to sleep, and on the path.
{
  const yard = makeStage(1, { arena: 'deck' }), D = yard.arena, STAND = CFG.ARENA_STAND;
  const full = loadout(Object.fromEntries(SLOTS.map((q) => [q.id, topMark(q.id)])));
  // Asleep: it neither moves nor attacks, and is out of the way.
  const at = (y, opts = {}) => {
    const g = createSim(yard, { startArena: true, loadout: full, ...opts });
    g.boss.ai = 'intro'; g.boss.aiT = 1e9;
    Object.assign(g.player, { s: D.cs - 30, x: 0, y: D.floorY + y, vs: 0, vx: 0, vy: 0, hull: 9 });
    return g;
  };
  // Every event of so many seconds.
  const watch = (g, seconds, input) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); g.events.length = 0; }
    return all;
  };
  const count = (all, type) => all.filter((e) => e.type === type).length;

  let g = at(40), p = g.player;
  ok('the mech starts with its power on', p.power === true && createSim(stage).player.power === true);
  watch(g, 0.5, NONE);
  ok('with it on, it hovers', !p.grounded && Math.abs(p.y - (D.floorY + 40)) < 1);
  g.events.length = 0;
  cutPower(g, 5); cutPower(g, 2);
  ok('the power goes out once, and cut again for less it stays out as long', !p.power && p.powerT === 5 && count(g.events, 'powerout') === 1);
  cutPower(g, 6);
  ok('...and for longer, it stays out longer', p.powerT === 6); p.powerT = 5;
  g.events.length = 0;
  let all = watch(g, 1.6, { ...NONE, y: 1 });
  ok('the mech drops and lands, whatever is held, and the fall does no harm', p.grounded && Math.abs(p.y - (D.floorY + STAND)) < 1e-6 && p.hull === 9 && count(all, 'land') === 1 && count(all, 'takeoff') === 0, `${(p.y - D.floorY).toFixed(1)} up`);
  watch(g, 3.3, { ...NONE, x: 1 });
  ok('...and it is still out just before its time', !p.power);
  all = watch(g, 0.2, NONE);
  ok('...and back on just after', p.power && count(all, 'powerback') === 1);
  watch(g, 0.6, { ...NONE, y: 1 });
  ok('...and then it flies again', !p.grounded && p.y > D.floorY + STAND + 10);

  g = at(STAND); p = g.player;
  watch(g, 0.1, NONE);
  cutPower(g);
  watch(g, 60, NONE);
  ok('cut with no time given, it stays out until something restores it', !p.power);
  restorePower(g);
  ok('...and then it is back', p.power && p.powerT === 0);

  // Nothing fires. A press clicks, once.
  g = at(STAND); p = g.player;
  watch(g, 1.5, { ...NONE, fire: true });
  ok('(a charge, and locks, are there to be lost)', p.charge > 0 && p.locks.length > 0, `${p.charge} ${p.locks.length}`);
  cutPower(g);
  ok('the charge, the burst and the locks go with the power', p.charge === 0 && p.burst === 0 && p.locks.length === 0 && count(g.events, 'chargedrop') === 1);
  watch(g, 0.1, NONE); g.pShots.length = 0;
  all = watch(g, 3, (q, i) => ({ ...NONE, fire: i % 60 < 30, lasers: i % 120 > 100, auto: false }));
  ok('with it out nothing leaves the rifle or the pods, and no lock gathers', g.pShots.length === 0 && p.locks.length === 0 && ['fire', 'chargefire', 'charging', 'lasers', 'lock'].every((k) => count(all, k) === 0));
  ok('...each press is one dry click', count(all, 'dry') === 6 + 3, `${count(all, 'dry')}`);
  all = watch(g, 2, { ...NONE, auto: true });
  ok('...and the mech firing by itself does not click', count(all, 'dry') === 0 && g.pShots.length === 0);
  watch(g, 1, { ...NONE, fire: true }); restorePower(g); g.events.length = 0;
  all = watch(g, 1.5, (q, i) => ({ ...NONE, fire: i > 12 && i < 24 }));
  ok('with it back the rifle fires', count(all, 'fire') === CFG.BURST);

  // On its legs: slower, no boost, no climb, and the dash a sidestep.
  const far = (power, input, secs) => {
    const h = at(STAND); watch(h, 0.2, NONE); if (!power) cutPower(h);
    const a0 = { s: h.player.s, x: h.player.x }; const ev = watch(h, secs, input);
    return { d: Math.hypot(h.player.s - a0.s, h.player.x - a0.x), ev, h };
  };
  const fly = far(true, { ...NONE, throttle: -1 }, 0.8), jog = far(false, { ...NONE, throttle: -1 }, 0.8);
  ok('with it out the mech runs, at a run\'s pace', jog.h.player.grounded && jog.h.player.stride > 10 && count(jog.ev, 'step') > 2 && Math.abs(jog.d / fly.d - CFG.POWER_RUN) < 0.08, `${jog.d.toFixed(1)} against ${fly.d.toFixed(1)}`);
  const d1 = far(true, { ...NONE, x: 1, dash: true }, 0.1), d0 = far(false, { ...NONE, x: 1, dash: true }, 0.1);
  ok('a dash is a sidestep: shorter, flat, and as safe', count(d0.ev, 'dash') === 1 && d0.d < d1.d * 0.85 && d0.d > 5 && d0.h.player.dashInv > 0 && d0.h.player.grounded, `${d0.d.toFixed(1)} against ${d1.d.toFixed(1)}`);
  g = at(40); p = g.player; cutPower(g); all = watch(g, 0.4, { ...NONE, x: 1, dash: true });
  ok('...and there is none in the air', count(all, 'dash') === 0 && !p.grounded);
  g = at(STAND); p = g.player; watch(g, 0.2, NONE); p.boost = 0.5; cutPower(g); all = watch(g, 1, { ...NONE, dash: true });
  ok('a dash with no direction does nothing: no boost starts, and the gauge stands still', count(all, 'boost') === 0 && !p.boosting && p.boost === 0.5);
  g = at(30); p = g.player; watch(g, 0.4, { ...NONE, dash: true }); ok('(a boost is there to be lost)', p.boosting); cutPower(g); ok('a boost under way stops', !p.boosting);

  // The energy shield: out with the rest, and charged when it comes back.
  const shot = (h) => { const q = h.player; q.inv = 0; h.eShots.push({ s: q.s + 3, x: q.x, y: q.y, ps: 0, px: 0, py: 0, vs: -90, vx: 0, vy: 0, life: 3 }); return watch(h, 0.2, NONE); };
  g = at(STAND); p = g.player; watch(g, 0.2, NONE); cutPower(g);
  all = shot(g);
  ok('with the power out a hit goes to the hull, not the shield', p.hull === 8 && p.shield === p.shieldMax && count(all, 'shield') === 0);
  p.shield = 0; watch(g, CFG.SHIELD_RECHARGE[3] * 2, NONE);
  ok('...and it wins nothing back', p.shield === 0);
  restorePower(g);
  ok('it comes back with the power, charged', p.shield === p.shieldMax && p.shield > 0);

  // The blade does not need it.
  g = at(STAND); p = g.player; cutPower(g);
  Object.assign(p, { s: g.boss.s - 6, x: g.boss.x, y: g.boss.y });
  const hp = g.boss.hp;
  watch(g, 0.4, (q, i) => ({ ...NONE, blade: i === 0 }));
  ok('the blade works with the power out', g.boss.hp === hp - p.bladeDamage, `${hp - g.boss.hp}`);

  // On the path: the same, and the level still never stops.
  g = createSim(stage, { startS: 200, noEnemies: true }); p = g.player;
  run(g, 1, { ...NONE, y: 1 });
  cutPower(g);
  const ev = watch(g, 1.4, { ...NONE, y: 1 }), floor = -(stage.tubeHH(p.s) - CFG.PLAYER_RADIUS);
  ok('on the path too it drops to the floor and runs', p.grounded && Math.abs(p.y - floor) < 0.05 && count(ev, 'land') === 1 && p.hull === CFG.HULL, `${p.y.toFixed(2)} of ${floor.toFixed(2)}`);
  let s0 = p.s; watch(g, 1, NONE);
  ok('...at a run\'s pace', Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN) < 0.02 && p.stride > 0, `${(p.s - s0).toFixed(1)}`);
  watch(g, 1.5, { ...NONE, throttle: -1 }); s0 = p.s; watch(g, 1, NONE);
  ok('...that the throttle still sets, and that never stops', p.throttle === CFG.THROTTLE_MIN && Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN * CFG.THROTTLE_MIN) < 0.02);
  restorePower(g); watch(g, 1.5, { ...NONE, y: 1, throttle: 1 });
  ok('...and when it is back the mech takes off and the level speeds up', !p.grounded && p.y > floor + 5 && p.mult > 1);
}

// --- Running on the path (src/run.js) -------------------------------------------
// The practice street: what it is laid out of, and the jump, slide and sidestep
// that get past it.
{
  const street = makeStage(1, { path: 'street' }), foot = street.sections.filter((q) => q.foot);
  const FROM = foot[0].from, TO = street.sections[street.sections.indexOf(foot[0]) + 1].from;
  ok('a path with no stage of its own can be tried, as practice', street.trial === 'path' && street.number === 3 && street.arena.boss === 'walker'
    && Object.keys(PATHS).every((name) => makeStage(1, { path: name }).sections.length > 0));
  let threw = false; try { makeStage(1, { path: 'nowhere' }); } catch (e) { threw = e instanceof RangeError; }
  ok('...and one that does not exist is refused', threw);
  ok('only a section marked for it is gone through on foot', foot.length === 1 && !onFoot(street, FROM - 1) && onFoot(street, FROM) && onFoot(street, TO - 1) && !onFoot(street, TO) && [1, 2].every((n) => makeStage(n).sections.every((q) => !q.foot)));
  {
    const r = makeRail(street.railPoints, 2, street.arena.entryS), a = [0, 0, 0];
    let lo = Infinity, hi = -Infinity;
    for (let s = 0; s < street.arena.entryS; s += 10) { r.toWorld(s, 0, streetY(street, s), a); lo = Math.min(lo, a[1]); hi = Math.max(hi, a[1]); }
    ok('the street lies level, and meets the plaza\'s paving', hi - lo < 0.4 && Math.abs(streetY(street, street.length) - street.arena.floorY) < 0.01, `${lo.toFixed(2)} to ${hi.toFixed(2)}`);
  }

  // --- Its layout: every wreck is plainly one of three kinds, and there is a way past each row.
  const wrecks = street.obstacles.filter((o) => o.s0 > FROM && o.s0 < TO), F = streetY(street, FROM + 200);
  const kind = (o) => (o.y1 - F <= CFG.RUN_LOW + 1e-6 ? 'low' : o.y0 - F >= CFG.RUN_OVER - 1e-6 ? 'over' : o.y0 <= F + 1e-6 && o.y1 - F >= CFG.RUN_TALL - 1e-6 ? 'tall' : '?');
  const n = { low: 0, over: 0, tall: 0, '?': 0 }; for (const o of wrecks) n[kind(o)]++;
  ok('every wreck on the street is one to jump, one to slide under or one to run round', n['?'] === 0 && n.low > 2 && n.over > 2 && n.tall > 2, JSON.stringify(n));
  ok('none is so long that a mech that has run into it is hurt by it twice', wrecks.every((o) => o.s1 - o.s0 + 2 < CFG.HIT_INV * CFG.BASE_SPEED * CFG.THROTTLE_MIN * CFG.POWER_RUN));
  ok('there is time to see the first one after landing, and to look up after the last', wrecks[0].s0 - FROM > 120 && TO - wrecks[wrecks.length - 1].s1 > 80);
  const HW = street.tubeHW(FROM + 300) - CFG.PLAYER_RADIUS;
  ok('what is too tall to pass never closes the street', wrecks.filter((o) => kind(o) === 'tall').every((o) => {
    const row = wrecks.filter((q) => kind(q) === 'tall' && q.s0 < o.s1 && q.s1 > o.s0);
    for (let x = -HW; x <= HW; x += 0.25) if (row.every((q) => x < q.x0 - 1.8 || x > q.x1 + 1.8) ) return true;
    return false;
  }));
  ok('nothing is sent up, and no shells are laid, while the power is out', street.spawns.every((q) => q.type === 'turret' || q.type === 'lancer' || q.at < FROM - 100 || q.at >= TO) && street.barrages.length === 0);

  // --- One kind of wreck at a time, on an empty street.
  const EMPTY = { obstacles: [], spawns: [], falls: [] };
  const bare = (list = [], opts = {}) => {
    const g = createSim({ ...street, ...EMPTY, obstacles: list }, { startS: FROM - 60, ...opts });
    run(g, 2.2, NONE); g.events.length = 0;
    return g;
  };
  const watch = (g, seconds, input, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); if (each) each(g); all.push(...g.events); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const box = (s, len, x0, x1, y0, y1) => ({ kind: 'box', s0: s, s1: s + len, x0, x1, y0: F + y0, y1: F + y1, closing: null });
  const LOW = (s, len = 5) => box(s, len, -15, 15, 0, CFG.RUN_LOW), OVER = (s, len = 5) => box(s, len, -15, 15, CFG.RUN_OVER, 8), TALL = (s, x0, x1) => box(s, 8, x0, x1, 0, CFG.RUN_TALL);
  const fast = [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX];

  // Going dark: from flight to its feet.
  {
    const g = createSim({ ...street, ...EMPTY }, { startS: FROM - 60 }), p = g.player;
    const ev = watch(g, 3, { ...NONE, y: 0.4 });
    ok('the power goes as the mech comes into the section, and it lands running, unharmed', g.blackout && !p.power && p.grounded && p.hull === p.maxHull && of(ev, 'blackout').length === 1 && of(ev, 'powerout').length === 1 && of(ev, 'land').length === 1 && Math.abs(p.y - F - RUN_STAND) < 1e-6);
    ok('...and stands on the street, not over it', Math.abs(RUN_STAND - CFG.PLAYER_RADIUS - FLOOR_MARGIN) < 1e-9 && Math.abs(p.groundY - F) < 1e-6);
    const s0 = p.s; watch(g, 1, NONE);
    ok('...at a run\'s pace', Math.abs((p.s - s0) / CFG.BASE_SPEED - CFG.POWER_RUN) < 0.02);
    const down = watch(g, 8, NONE);
    ok('running, it does not leave the ground', of(down, 'land').length === 0 && of(down, 'jump').length === 0 && of(down, 'step').length > 20);
  }
  // The street's floor rises and falls in the tube where sections meet: its feet keep to it.
  {
    const uneven = { ...street, ...EMPTY, tubeHH: (s) => 9 + 4 * Math.sin((s - FROM) / 60) };
    const g = createSim(uneven, { startS: FROM - 10 }), p = g.player; watch(g, 1.6, NONE);
    let off = 0; const ev = watch(g, 12, { ...NONE, throttle: 1 }, () => { off = Math.max(off, Math.abs(p.y - RUN_STAND - streetY(uneven, p.s))); });
    ok('its feet keep to a street that rises and falls', off < 1e-6 && of(ev, 'land').length === 0 && p.hull === p.maxHull, `${off}`);
  }

  // The jump.
  {
    const g = bare(), p = g.player; let top = 0;
    const ev = watch(g, 2, { ...NONE, y: 1 }, () => { top = Math.max(top, p.y - RUN_STAND - F); });
    ok('up is a jump, once for each press, and it comes down again', of(ev, 'jump').length === 1 && of(ev, 'land').length === 1 && p.grounded && top > CFG.RUN_LOW + 1 && top < CFG.RUN_TALL - 1, `${top.toFixed(1)} up`);
  }
  // How many seconds' worth of different moments to press does each wreck allow, at each pace?
  const window_ = (make, act, thr) => {
    let good = 0; const STEP = 1 / 40;
    for (let early = 0; early < 1.4; early += STEP) {
      const g = bare([make(FROM + 180)]), p = g.player; p.throttle = thr; p.mult = thr * CFG.POWER_RUN; p.hull = 9;
      watch(g, 12, (q) => { const t = (FROM + 180 - q.player.s) / (q.player.speed || 1); return t > 1.6 || q.player.s > FROM + 200 ? NONE : act(t, early); });
      if (p.hull === 9 && p.s > FROM + 190) good += STEP;
    }
    return good;
  };
  const tap = (y, hold) => (t, early) => ({ ...NONE, y: t <= early && t > early - hold ? y : 0 });
  for (const thr of fast) {
    const j = window_(LOW, tap(1, 0.1), thr), sl = window_(OVER, tap(-1, 0.1), thr), held = window_(OVER, tap(-1, 0.6), thr);
    ok(`a low wreck is jumped with time to spare, at ${thr}x`, j > 0.4, `${j.toFixed(2)} s of moments that work`);
    ok(`one that hangs is slid under, at ${thr}x`, sl > 0.2 && held > 0.6, `${sl.toFixed(2)} s tapped, ${held.toFixed(2)} s held`);
  }
  {
    const into = (o, input) => { const g = bare([o]); const ev = watch(g, 12, (q) => ((o.s0 - q.player.s) / q.player.speed < 0.3 ? input : NONE)); return { hurts: of(ev, 'hurt'), p: g.player, g }; };
    const L = LOW(FROM + 180), O = OVER(FROM + 180), T = TALL(FROM + 180, -15, 3);
    ok('run into, each of them costs one point of hull and some speed, and the mech runs on', [L, O, T].every((o) => { const r = into(o, NONE); return r.hurts.length === 1 && r.hurts[0].kind === 'crash' && r.p.hull === CFG.HULL - 1 && r.p.s > o.s1 + 50; }));
    ok('a low one cannot be slid under, nor one that hangs be jumped, nor a tall one either', into(L, { ...NONE, y: -1 }).hurts.length === 1 && into(O, { ...NONE, y: 1 }).hurts.length === 1 && into(T, { ...NONE, y: 1 }).hurts.length === 1 && into(T, { ...NONE, y: -1 }).hurts.length === 1);
    const g = bare([T]), ev = watch(g, 9, { ...NONE, x: 1 }); ok('a tall one is run round', of(ev, 'hurt').length === 0 && g.player.s > T.s1);
    // Come down on a low one and it is a floor.
    const tram = box(FROM + 180, 16, -4, 4, 0, CFG.RUN_LOW), h = bare([tram]); let on = 0;
    const ev2 = watch(h, 7, (q) => ({ ...NONE, y: tram.s0 - q.player.s < 12 && tram.s0 - q.player.s > 4 ? 1 : 0 }), (q) => { if (q.player.grounded && Math.abs(q.player.groundY - tram.y1) < 1e-6) on++; });
    ok('a long low one can be landed on and run along, and it drops off the end', on * DT > 0.05 && of(ev2, 'hurt').length === 0 && of(ev2, 'land').length === 2 && Math.abs(h.player.groundY - F) < 1e-6, `${(on * DT).toFixed(2)} s on it`);
  }

  // The slide.
  {
    const long = (input, list = []) => { const g = bare(list); let t = 0, most = 0; const ev = watch(g, 4, input, (q) => { t = q.player.slideT > 0 ? t + DT : 0; most = Math.max(most, t); }); return { most, ev, g }; };
    const tapped = long((g, i) => ({ ...NONE, y: i < 6 ? -1 : 0 })), kept = long({ ...NONE, y: -1 });
    ok('down is a slide: short for a tap, longer held, and no longer than that', of(tapped.ev, 'slide').length === 1 && Math.abs(tapped.most - CFG.RUN_SLIDE[0]) < 0.03 && of(kept.ev, 'slide').length === 1 && Math.abs(kept.most - CFG.RUN_SLIDE[1]) < 0.03 && kept.g.player.slideT === 0, `${tapped.most.toFixed(2)} and ${kept.most.toFixed(2)} s`);
    const roof = long((g, i) => ({ ...NONE, y: i > 60 && i < 70 ? -1 : 0 }), [OVER(FROM + 74, 60)]);
    ok('it never ends underneath something', of(roof.ev, 'hurt').length === 0 && roof.most > CFG.RUN_SLIDE[1] * 1.2 && roof.g.player.s > FROM + 136, `${roof.most.toFixed(2)} s`);
    const cut = long((g, i) => ({ ...NONE, y: i < 12 ? -1 : i < 40 ? 1 : 0 }));
    ok('a jump cuts it short', of(cut.ev, 'jump').length === 1 && cut.most < CFG.RUN_SLIDE[0] * 0.6);
    const wait = long((g) => { const s = g.player.s - (FROM + 74); return { ...NONE, y: s < -7 ? 0 : s < 1 ? -1 : 1 }; }, [OVER(FROM + 74, 20)]);
    ok('...but not up into what is over it: that waits until it is clear', of(wait.ev, 'hurt').length === 0 && of(wait.ev, 'jump').length === 1 && of(wait.ev, 'jump')[0].s > FROM + 93, `${JSON.stringify(of(wait.ev, 'jump'))}`);
    const air = (y) => { const g = bare(); watch(g, 0.2, { ...NONE, y: 1 }); let t = 0; const ev = watch(g, 1.5, (q) => ({ ...NONE, y }), (q) => { if (!q.player.grounded) t += DT; }); return { t, ev }; };
    const dive = air(-1), fall = air(0);
    ok('down in the air brings it down sooner, into a slide', dive.t < fall.t * 0.75 && of(dive.ev, 'slide').length === 1 && of(fall.ev, 'slide').length === 0, `${dive.t.toFixed(2)} against ${fall.t.toFixed(2)} s`);
  }

  // Across the street, and the sidestep.
  {
    const g = bare(), p = g.player, x0 = p.x; watch(g, 0.5, { ...NONE, x: 1 });
    ok('it runs from side to side, a little slower than it flies', p.x - x0 > CFG.RUN_ACROSS * 0.4 && CFG.RUN_ACROSS < CFG.MOVE_SPEED && p.grounded);
    const dashTo = (power) => { const h = power ? createSim({ ...street, ...EMPTY }, { startS: 300 }) : bare(); const q = h.player, a = q.x; const ev = watch(h, CFG.DASH_TIME, { ...NONE, x: 1, dash: true }); return { d: q.x - a, ev, q }; };
    const side = dashTo(false), air = dashTo(true);
    ok('a dash is a sidestep on its legs: not as far, flat, and as safe', of(side.ev, 'dash').length === 1 && side.d > 5 && side.d < air.d * 0.85 && side.q.grounded && side.q.dashInv > 0, `${side.d.toFixed(1)} against ${air.d.toFixed(1)}`);
    const h = bare(); ok('with no direction it does nothing', watch(h, 1, { ...NONE, dash: true }).every((e) => e.type === 'step') && !h.player.boosting);
    const u = bare(); ok('...and up or down is no direction for it', of(watch(u, 0.2, (q, i) => ({ ...NONE, y: -1, dash: i > 2 })), 'dash').length === 0);
  }

  // --- Nothing of theirs works either, and everything of the mech's is out to the end.
  {
    const full = loadout(Object.fromEntries(SLOTS.map((q) => [q.id, topMark(q.id)])));
    const g = createSim(street, { startS: FROM - 250, loadout: full }), p = g.player;
    p.hull = p.maxHull = 99;
    const before = watch(g, 3.5, (q) => ({ ...pilot(q), auto: false, throttle: 1 }));
    ok('(they were flying and firing up to then)', of(before, 'efire').length > 0);
    while (!g.blackout) watch(g, DT, pilot(g));
    ok('what was in the air comes down, and its shots with it', g.enemies.every((e) => e.type === 'turret' || e.type === 'lancer') && g.eShots.length === 0);
    let shots = 0, locks = 0, boosts = 0, aims = 0;
    const mash = (q, i) => ({ ...pilot(q), fire: i % 50 < 25, lasers: i % 70 < 20, auto: i % 400 < 200 });
    const seen = []; while (g.blackout) seen.push(...watch(g, DT, (q) => mash(q, Math.round(q.t / DT)), (q) => { shots += q.eShots.length + q.pShots.length; locks += p.locks.length; boosts += p.boosting ? 1 : 0; aims += q.target ? 1 : 0; }));
    ok('nothing shoots in the dark: not the mech, not the turrets', shots === 0 && of(seen, 'efire').length === 0 && of(seen, 'fire').length === 0 && locks === 0 && boosts === 0 && aims === 0, `${shots}, ${locks}, ${boosts}, ${aims}`);
    ok('...and the trigger clicks', of(seen, 'dry').length > 20);
    ok('the blade cuts the dead turrets it passes, and the lancers', ['turret', 'lancer'].every((k) => of(seen, 'kill').filter((e) => e.enemy === k).length > 1) && of(seen, 'kill').every((e) => e.blade), `${of(seen, 'kill').map((e) => e.enemy)}`);
    // Out at the end: the thrusters, and then the rest in turn.
    const back = [...seen.filter((e) => e.type === 'powerback')];
    const at = {}, t0 = g.t - DT; let high = -99;
    ok('the power is back at the end of it, in turn', back.length === 1 && back[0].inTurn && p.power && !online(p, 'rifle') && !online(p, 'lasers') && !online(p, 'shield'));
    const wake = watch(g, 2.6, (q) => ({ ...NONE, fire: Math.round(q.t / DT) % 30 < 15 }), (q) => { for (const k of ['rifle', 'lasers', 'shield']) if (at[k] === undefined && online(p, k)) at[k] = q.t - t0; if (q.t - t0 < 0.8) high = Math.max(high, p.y - streetY(street, p.s) - RUN_STAND); });
    ok('...the thrusters first, and it leaps off the street, with nothing held', high > 5 && of([...seen.slice(-40), ...wake], 'takeoff').length === 1 && !p.grounded, `${high.toFixed(1)} up in 0.8 s`);
    ok('...then the rifle, the lasers, and the shield, charged', Object.entries(CFG.POWER_WAKE).every(([k, t]) => Math.abs(at[k] - t) < 0.05) && of(wake, 'online').map((e) => e.what).join() === 'rifle,lasers,shield' && p.shield === p.shieldMax && of(wake, 'fire').length > 0, JSON.stringify(at));
    const none = createSim({ ...street, ...EMPTY }, { startS: TO - 30 }); ok('...which is not spoken of by a mech that has none', watch(none, 4, NONE).filter((e) => e.type === 'online').every((e) => e.what !== 'shield'));
  }

  // --- What is still coming down as the mech lands (stepFalls in src/run.js) ------
  ok('the first of the wreckage comes down before any is met lying there, on clear street', street.falls.length >= 3 && street.falls.every((f) => f.s > FROM + 40 && f.s + CFG.RUN_FALLS[f.kind].r < wrecks[0].s0) && street.falls.some((f) => f.x === undefined));
  ok('all of it is low enough to jump', Object.values(CFG.RUN_FALLS).every((f) => f.body[2] <= CFG.RUN_LOW));
  {
    const drop = (kind, input, thr = 1, x) => {
      const g = createSim({ ...street, ...EMPTY, falls: [{ s: FROM + 260, x, kind }] }, { startS: FROM - 60 }), p = g.player; p.throttle = thr; p.hull = 9;
      let marked = 0, left = 0, gone = 0, where = null, said = '';
      const ev = watch(g, 14, (q) => { const f = q.falls[0]; return p.s > FROM + 330 || !f ? NONE : typeof input === 'function' ? input(q, f) : input; }, (q) => { const f = q.falls[0], w = streetWarning(q); if (w && !said) said = `${w.what} ${w.t.toFixed(1)} ${f && !f.down}`; if (f && !f.down) { if (!marked) { marked = q.t; left = f.t; where = { s: f.s, x: f.x }; } } else if (f && !gone) gone = q.t - marked; });
      return { g, ev, hurts: of(ev, 'hurt').map((e) => e.kind).join(), gone, where, left, said };
    };
    for (const kind of Object.keys(CFG.RUN_FALLS)) for (const thr of fast) {
      const r = CFG.RUN_FALLS[kind].r, stay = drop(kind, NONE, thr);
      ok(`a falling ${kind} lands as the mech gets there, at ${thr}x, a second and a half after its circle appears`, stay.hurts === 'wreck' && Math.abs(stay.gone - CFG.RUN_FALL_FUSE) < 0.03 && of(stay.ev, 'fallmark').length === 1 && of(stay.ev, 'falldown').length === 1, `${stay.hurts}, ${stay.gone.toFixed(2)} s`);
      const late = (x) => drop(kind, (q, f) => (f.t < (r > 6 ? 1 : 0.8) && !f.down ? { ...NONE, x } : NONE), thr);
      ok('...and there is time to run out of it, either way', late(1).hurts === '' && late(-1).hurts === '', `${late(1).hurts} ${late(-1).hurts}`);
    }
    const brake = drop('flyer', (q, f) => ({ ...NONE, throttle: -1, y: f.down && f.s - q.player.s < 9 && f.s - q.player.s > 4 ? 1 : 0 })), sprint = drop('flyer', { ...NONE, throttle: 1 });
    ok('...or brake short of it and jump what lies there, or be past it', brake.hurts === '' && of(brake.ev, 'jump').length === 1 && sprint.hurts === '', `${brake.hurts} / ${sprint.hurts}`);
    ok('not jumped, it is run into', drop('flyer', { ...NONE, throttle: -1 }).hurts === 'crash');
    const h = brake.g; ok('...as one of the things in the way, in their order', h.obstacles.length === 1 && h.obstacles[0].s0 === FROM + 260 - CFG.RUN_FALLS.flyer.body[1]);
    ok('one with a place of its own comes down there, and one with none where the mech is', drop('flyer', NONE, 1, 8).where.x === 8 && Math.abs(drop('flyer', NONE).where.x) < 1e-6 && drop('flyer', NONE, 1, 8).hurts === '');
    ok('the HUD can say so to a mech that will be under it, from the first, and says nothing to one that will not', drop('flyer', NONE).said === `fall ${CFG.RUN_FALL_FUSE.toFixed(1)} true` && drop('flyer', NONE, 1, 8).said === '', `${drop('flyer', NONE).said} / ${drop('flyer', NONE, 1, 8).said}`);
    const full = createSim(street, { startS: FROM - 20 }); full.player.hull = 99; watch(full, 8, pilot);
    ok('what is in the way stays in order as more of it lands', full.obstacles.length === street.obstacles.length + street.falls.length && full.obstacles.every((o, i, l) => !i || l[i - 1].s0 <= o.s0));
  }

  // --- The lancers (src/lancer.js) ------------------------------------------------
  {
    const all = street.spawns.filter((q) => q.type === 'lancer'), lone = all.filter((q) => !q.wall), rows = [...new Set(all.filter((q) => q.wall).map((q) => q.s))].sort((a, b) => a - b);
    ok('lancers stand only where the mech is on foot, and not before the power goes', lone.length >= 6 && all.every((q) => onFoot(street, q.s) && q.at >= FROM && q.s - q.at > 60) && [1, 2].every((n) => makeStage(n).spawns.every((q) => q.type !== 'lancer')));
    ok('there are two or three roadblocks, the last at the end', rows.length >= 2 && rows.length <= 3 && TO - rows[rows.length - 1] < 80 && wrecks.every((o) => o.s1 < rows[rows.length - 1]), rows.join(', '));
    ok('every one stands clear of the wreckage, and each can be seen coming', all.every((q) => wrecks.every((o) => o.s1 < q.s - 18 || o.s0 > q.s + 14 || (q.x > o.x1 + 2 && o.s0 > q.s - 2) || (q.x < o.x0 - 2 && o.s0 > q.s - 2))), all.filter((q) => wrecks.some((o) => o.s1 >= q.s - 18 && o.s0 <= q.s + 14)).map((q) => q.s - FROM).join(', '));
    const shields = all.filter((q) => q.wall && q.s === rows[0]).map((q) => q.x).sort((a, b) => a - b), half = CFG.ROADBLOCK_BODY[0], gaps = shields.map((x, i) => (i ? x - shields[i - 1] : x - -street.tubeHW(rows[0]) - 2 + half) - 2 * half);
    ok('a roadblock leaves no gap a mech could get through', shields.length > 4 && gaps.every((w) => w < CFG.PLAYER_RADIUS * 1.6), gaps.map((w) => w.toFixed(1)).join(' '));

    // One of them, or a roadblock, on an empty street.
    const S = FROM + 200;
    const meet = (input, { x = 0, at = 0, thr = 1, wall = false, level = 1, variant, pace, each, secs = 13 } = {}) => {
      const spawns = wall ? all.filter((q) => q.s === rows[0]).map((q) => ({ ...q, s: S, at: FROM })) : [{ type: 'lancer', s: S, x, at: FROM }];
      const g = createSim({ ...street, ...EMPTY, spawns }, { startS: FROM - 60, loadout: loadout({ blade: level }) }), p = g.player; p.throttle = thr; p.hull = 9; p.x = at;
      let least = Infinity, e = null;
      const ev = watch(g, secs, (q) => {
        if (!e && q.enemies.length) { e = q.enemies[0]; if (variant) { e.variant = variant; const K = variant === 'elite' ? CFG.ELITE : CFG.ARMOURED; e.hp = e.was = Math.ceil(e.hp * K.hp); if (variant === 'elite') { e.pace = K.fire; e.lead = K.lead; } } if (pace) e.pace = pace; }
        return p.s > S + 12 || !q.blackout ? NONE : typeof input === 'function' ? input(q, e, (S - p.s) / p.speed) : input;
      }, (q) => { if (each) each(q, e); if (q.enemies.includes(e)) least = Math.min(least, e.hp); });
      return { g, ev, p, e, hurts: of(ev, 'hurt').map((h) => h.kind).join(), kills: of(ev, 'kill'), least };
    };
    const still = meet(NONE);
    ok('a lancer winds up as the mech comes, locks, thrusts, and that costs a point of hull', of(still.ev, 'lancewind').length === 1 && of(still.ev, 'lancelock').length === 1 && of(still.ev, 'lancethrust').length === 1 && still.hurts === 'pike' && still.p.hull === 9 - CFG.LANCER_DAMAGE && still.p.s > S + 50, still.hurts);
    for (const thr of fast) {
      const t = {}; let eta = 0; const r = meet(NONE, { thr, each: (g, e) => { if (e && e.act !== 'stand' && !t[e.act]) { t[e.act] = g.t; if (e.act === 'thrust') eta = (e.body.s0 - CFG.PLAYER_RADIUS - g.player.s) / g.player.speed; } if (e && e.locked && !t.lock) t.lock = g.t; } });
      ok(`...in its own time, just before the mech gets to it, at ${thr}x`, Math.abs(t.thrust - t.wind - CFG.LANCER_WIND) < 0.03 && Math.abs(t.thrust - t.lock - CFG.LANCER_LOCK) < 0.03 && Math.abs(eta - CFG.LANCER_EARLY) < 0.03 && r.hurts === 'pike', `${(t.thrust - t.wind).toFixed(2)} s, ${eta.toFixed(3)} s before`);
    }
    // How many seconds' worth of moments to press does each way past it allow?
    const moments = (act, o) => { let good = 0; const STEP = 1 / 60; for (let early = 0; early < 1; early += STEP) if (meet((q, e, t) => act(t, early), { secs: 9 / Math.min(1, o.thr || 1), ...o }).hurts === '') good += STEP; return good; };
    const swing = (t, early) => ({ ...NONE, blade: t <= early && t > early - 0.1 }), hop = (t, early) => ({ ...NONE, y: t <= early && t > early - 0.1 ? 1 : 0 }), slip = (t, early) => ({ ...NONE, x: t <= early && t > early - 0.1 ? 1 : 0, dash: t <= early && t > early - 0.1 });
    for (const thr of fast) {
      const cut = moments(swing, { thr }), over = moments(hop, { thr }), side = moments(slip, { thr }), row = moments(swing, { thr, wall: true });
      ok(`it is cut first, jumped, or sidestepped, with time to spare, at ${thr}x`, cut > 0.15 && over > 0.15 && side > 0.3, `${cut.toFixed(2)}, ${over.toFixed(2)} and ${side.toFixed(2)} s of moments that work`);
      ok(`...and so is a roadblock cut through, at ${thr}x`, row > 0.2, `${row.toFixed(2)} s`);
    }
    ok('but not slid under', meet((q, e, t) => ({ ...NONE, y: t < 0.4 ? -1 : 0 })).hurts === 'pike');
    const felled = meet((q, e, t) => swing(t, 0.3));
    ok('a plain one falls to one cut of the first blade, for score and salvage', felled.kills.length === 1 && felled.kills[0].blade && felled.kills[0].enemy === 'lancer' && felled.g.salvage === CFG.SALVAGE.lancer && of(felled.ev, 'swing').length === 1 && of(felled.ev, 'lancethrust').length === 0);

    // Off its strip: from the moment that locks, either way, wherever the mech is to it.
    {
      let bad = ''; for (const thr of fast) for (const at of [-5, -2.5, 0, 2.5, 5]) for (const x of [-1, 1]) { const r = meet((q, e) => ({ ...NONE, x: e && e.locked ? x : 0 }), { thr, at }); if (r.hurts) bad += ` ${thr}x from ${at} to ${x}`; if (!of(r.ev, 'lancethrust').length) bad += ' no thrust'; }
      ok('from the moment its strip locks there is time to run off it, either way', bad === '', bad);
      const follow = meet((q, e) => ({ ...NONE, x: e && e.act === 'wind' && !e.locked ? 0.6 : 0 })); ok('...and until then it turns with the mech', follow.hurts === 'pike' && follow.e.dir.x > 0.3, `${follow.hurts} ${follow.e.dir.x.toFixed(2)}`);
      const past = meet(NONE, { at: CFG.LANCER_NEAR + 1 }); ok('one that the mech passes wide of lets it by', of(past.ev, 'lancewind').length === 0 && past.hurts === '');
      ok('its pike reaches no further than the first blade does', CFG.LANCER_REACH <= CFG.BLADE_REACH[1] + CFG.LANCER_RADIUS);
    }
    // Run into.
    {
      const r = meet((q, e) => ({ ...NONE, dash: false, y: 0 }), { at: CFG.LANCER_WIDE + 0.05, each: (q, e) => { if (e) { e.act = 'spent'; } } });
      ok('one on its feet is a crash to run into, and is bowled over for nothing', r.hurts === (Math.abs(r.p.x) < CFG.LANCER_BODY[0] + CFG.PLAYER_RADIUS * 0.8 ? 'crash' : '') && of(r.ev, 'barge').length === (r.hurts ? 1 : 0) && r.kills.length === 0 && r.hurts === 'crash', r.hurts);
    }
    // Armoured and elite ones.
    for (const [variant, cuts] of [['armoured', [2, 2, 1]], ['elite', [2, 1, 1]]]) for (let level = 1; level <= 3; level++) {
      const r = meet((q, e, t) => swing(t, 0.3), { variant, level }), felled1 = r.kills.length === 1;
      ok(`${variant}: ${cuts[level - 1]} from blade ${level}, and the first breaks its thrust`, felled1 === (cuts[level - 1] === 1) && r.hurts === '' && of(r.ev, 'lancethrust').length === 0 && (felled1 || (of(r.ev, 'reel').length === 1 && Math.ceil(r.least / CFG.BLADE_DAMAGE[level]) === cuts[level - 1] - 1)), `${r.kills.length} felled, ${r.hurts}`);
    }
    ok('slowed right down, there is time to cut it twice', [0.65, 0.6, 0.55, 0.5].some((from) => meet((q, e, t) => ({ ...NONE, blade: t < from && Math.round(q.t / DT) % 12 < 6 }), { variant: 'armoured', thr: CFG.THROTTLE_MIN }).kills.length === 1));
    {
      const quick = (o) => { const t = {}; const r = meet(NONE, { ...o, each: (g, e) => { if (e && !t[e.act]) t[e.act] = g.t; } }); return { r, wind: t.thrust - t.wind }; };
      const elite = quick({ variant: 'elite' }), mad = quick({ variant: 'elite', pace: 0.1 });
      ok('an elite winds up sooner, and none quicker than can be answered', elite.wind < CFG.LANCER_WIND * 0.75 && mad.wind >= CFG.LANCER_WIND_LEAST - 0.02 && CFG.LANCER_WIND_LEAST > CFG.LANCER_LOCK + 0.1, `${elite.wind.toFixed(2)} and ${mad.wind.toFixed(2)} s`);
      const drift = (variant) => meet((q, e) => ({ ...NONE, x: e && e.act === 'wind' ? 0.5 : 0 }), { variant, at: -4 }).hurts; ok('...and leads a mech that keeps going one way', drift('elite') === 'pike' && drift() === '', `${drift('elite')} / ${drift()}`);
    }
    // A roadblock.
    {
      const tries = [['nothing', NONE], ['a jump', (q, e, t) => hop(t, 0.35)], ['a slide', (q, e, t) => ({ ...NONE, y: t < 0.4 ? -1 : 0 })], ['a sidestep', (q, e, t) => slip(t, 0.15)]];
      for (const [name, input] of tries) { const r = meet(input, { wall: true }); ok(`a roadblock met with ${name} is a wall: one crash, and through`, r.hurts === 'crash' && of(r.ev, 'barge').length >= 1 && r.kills.length === 0 && r.p.s > S + 50, `${r.hurts}, ${of(r.ev, 'barge').length} down`); }
      let bad = ''; for (const thr of fast) for (let at = -HW; at <= HW; at += HW / 11) for (const auto of [false, true]) { const r = meet((q, e, t) => (auto ? { ...NONE, autoBlade: true } : swing(t, thr > 1 ? 0.28 : 0.3)), { wall: true, at, thr }); if (r.hurts || of(r.ev, 'barge').length) bad += ` ${thr}x at ${at.toFixed(1)}${auto ? ' by itself' : ''}`; }
      ok('one swing opens a way through it, anywhere across the street, with the first blade', bad === '', bad);
      const there = [1, 2, 3, 4, 5, 6].flatMap((seed) => { const g = createSim(street, { startS: FROM - 20, threat: 16, seed }); g.player.hull = 99; watch(g, 8, pilot); return g.enemies.filter((e) => e.type === 'lancer'); }), row = there.filter((e) => e.wall), others = there.filter((e) => !e.wall);
      ok('...whatever the threat, though others come armoured', row.length > 4 && row.every((e) => !e.variant && e.hp <= CFG.BLADE_DAMAGE[1]) && others.some((e) => e.variant));
    }
    // What the HUD is told.
    {
      const says = {}; meet(NONE, { each: (g, e) => { const w = lancersAhead(g); if (w) says[e.act] = w; } }); const wide = meet(NONE, { at: 7.5, each: (g) => { if (lancersAhead(g)) says.wide = 1; } });
      ok('the HUD can say that one is winding up, and nothing of one that is not', says.wind && says.wind.what === 'pike' && says.wind.on && !says.stand && !says.wide && wide.hurts === '', JSON.stringify(says));
      let t0 = 0; meet(NONE, { wall: true, each: (g) => { const w = lancersAhead(g); if (w && !t0) t0 = w.t; if (w && w.what !== 'shields') t0 = -1; } }); ok('...and that a roadblock is coming, two seconds ahead', Math.abs(t0 - CFG.ROADBLOCK_TOLD) < 0.05, `${t0}`);
    }
  }

  // --- The whole of it, run by the autopilot at every pace: it can be done without a scratch.
  const through = (thr, opts, input = pilot) => {
    const g = createSim(street, { startS: FROM - 20, ...opts }), hits = []; let n = 0;
    while (g.state === 'play' && g.player.s < TO && n++ < 120 * 120) { const i = input(g, n); if (thr) i.throttle = clamp((thr - g.player.throttle) * 8, -1, 1); step(g, i, DT); for (const e of g.events) if (e.type === 'hurt') hits.push(`${e.kind} at ${Math.round(g.player.s - FROM)}`); g.events.length = 0; }
    return { g, hits, secs: n * DT };
  };
  for (const thr of [0.6, 0.8, 1, 1.2, 1.4, 1.6]) { const r = through(thr, {}); ok(`the street can be run without a scratch, at ${thr}x`, r.hits.length === 0 && r.g.player.s >= TO, r.hits.join(', ')); }
  for (const threat of [4, 10, 16]) {
    const hurts = []; let reeled = 0; for (const thr of [0.6, 1, 1.6]) for (let seed = 1; seed <= 4; seed++) { const r = through(thr, { threat, seed }); hurts.push(...r.hits.map((h) => `${thr}x: ${h}`)); if (r.g.player.s < TO) hurts.push('lost'); reeled += r.g.enemies.length; }
    ok(`...and at threat ${threat}, with the first blade, at any pace`, hurts.length === 0, hurts.join(', '));
  }
  const usual = through(1, {}).secs;
  ok('at the usual pace it takes about forty seconds', usual > 34 && usual < 46, `${usual.toFixed(1)} s`);
  ok('...and with the mech doing nothing it is not got through', through(0, {}, () => ({ ...NONE })).g.state === 'dead');
  // Hands all over the controls: never off the street, never through it, never stopped.
  {
    let bad = '', seed = 5; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < 6 && !bad; k++) {
      let held = { ...NONE };
      const g = createSim(street, { startS: FROM - 20, seed: k + 1 }), p = g.player; p.hull = 1e9;
      for (let i = 0; i < 70 / DT && p.s < TO + 60; i++) {
        if (i % 14 === 0) held = { ...NONE, x: Math.round(rnd() * 2 - 1), y: Math.round(rnd() * 2 - 1), throttle: Math.round(rnd() * 2 - 1), dash: rnd() < 0.3, blade: rnd() < 0.3, fire: rnd() < 0.5 };
        const s = p.s; step(g, held, DT); g.events.length = 0;
        if (!(p.s > s)) bad = 'stopped'; if (Math.abs(p.x) > street.tubeHW(p.s)) bad = 'off the side';
        if (p.y - RUN_STAND < streetY(street, p.s) - 0.02) bad = `under the street at ${p.s}`; if (![p.x, p.y, p.vx, p.vy].every(Number.isFinite)) bad = 'not a number';
        if (!p.power && p.grounded && Math.abs(p.y - RUN_STAND - p.groundY) > 1e-6) bad = 'off its feet';
      }
      if (p.s < TO) bad = bad || 'did not get there';
    }
    ok('whatever is held it stays on the street and goes on', !bad, bad);
  }
  // And the rest of the practice, to the plaza and the walker.
  {
    const g = createSim(street, { seed: 2 }); let n = 0; while (g.state === 'play' && g.mode === 'path' && n++ < 130 / DT) { step(g, pilot(g), DT); g.events.length = 0; }
    ok('the autopilot gets from the tunnel to the plaza, where the walker is', g.mode === 'arena' && g.boss && g.boss.kind === 'walker' && g.player.power, `${g.state} at ${Math.round(g.player.s)}`);
  }
}

// --- The plaza, and the walker (src/walker.js, src/body.js) -----------------------
// Stage 3 is not built: like the deck, the plaza is tried in stage 1's place.
{
  const yard = makeStage(1, { arena: 'plaza' }), A = yard.arena;
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-6;
  const bout = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y), out = (q) => Math.hypot(q.s - A.cs, q.x - A.cx);
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  // Holds the mech at a place, flat from the middle of the plaza and up from its floor.
  const put = (g, s, x, y) => Object.assign(g.player, { s: A.cs + s, x: A.cx + x, y: A.floorY + y, vs: 0, vx: 0, vy: 0 });

  ok('the plaza is a drum with the walker in it, as practice', yard.trial && A.shape === 'drum' && A.look === 'plaza' && A.boss === 'walker' && A.radius > stage.arena.radius);
  ok('stage 3 leads to it, and no other stage', STAGE_NAMES.map((_, i) => makeStage(i + 1).arena.look === 'plaza').join() === STAGE_NAMES.map((_, i) => i === 2).join());
  ok('its cover is low, but for the column: all of it can be stood on', A.cover.every((o) => o.y0 === A.floorY && o.y1 + STAND < A.topY - R) && A.cover.filter((o) => o.y1 - A.floorY > 10).length === 3);
  ok('the way in from the gate is clear', A.cover.every((o) => !(o.x0 < 6 && o.x1 > -6 && o.s0 < A.cs - 40)));

  // --- As it stands
  let g = bout(), w = g.boss, p = g.player;
  ok('the walker has four legs, and they are the enemies, not it', w.kind === 'walker' && w.parts.length === 4 && g.enemies.length === 4 && g.enemies.every((e) => w.parts.includes(e) && e.type === 'leg' && e.hp === CFG.WALKER_LEG_HP && e.name) && new Set(w.parts.map((e) => e.name)).size === 4);
  const under = () => w.y - CFG.WALKER_HULL[2] - A.floorY;
  ok('its hull is about 22 up, with room for the mech beneath', Math.abs(under() - 22) < 0.5 && CFG.WALKER_STANDS > STAND + R + 10);
  ok('the lock starts on the nearest leg', g.target && w.parts.every((e) => dist({ ...e, y: 0 }, { ...p, y: 0 }) >= dist({ ...g.target, y: 0 }, { ...p, y: 0 }) - EPS));
  const was = { s: w.s, x: w.x };
  watch(g, CFG.WALKER_INTRO - 0.1);
  ok('it waits while the mech comes in', w.s === was.s && w.x === was.x && w.ai === 'intro');

  // --- Its walk, through more than a whole circuit, and again on each three legs
  for (const lost of [-1, 0, 1, 2, 3]) {
    g = bout(); w = g.boss; w.actT = 1e9;        // its attacks, which it stands still for, are below
    watch(g, CFG.WALKER_INTRO + 1);
    if (lost >= 0) w.parts[lost].hp = 0;
    const stands = w.parts.filter((_, i) => i !== lost);
    let slid = 0, bent = 0, air = 0, hit = 0, low = 99, high = 0, under0 = 99, aimed = -99, hullHit = 0;
    const feet = new Map(), solid = (q, r) => A.cover.some((o) => q.s > o.s0 - r && q.s < o.s1 + r && q.x > o.x0 - r && q.x < o.x1 + r);
    const secs = 2 * Math.PI * CFG.WALKER_CIRCUIT / CFG.WALKER_PACE * (lost < 0 ? 1.1 : 0.5);
    const round0 = w.round;
    put(g, -150, 0, 10);
    const all = watch(g, secs, NONE, () => {
      put(g, -150, 0, 10); w.actT = 1e9;
      let up = 0;
      for (const e of stands) {
        bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN));
        low = Math.min(low, e.knee.y - e.hip.y);
        if (e.swing >= 0) up++;
        else {
          const last = feet.get(e.id);
          if (last) slid = Math.max(slid, dist(last, e.foot));
          if (solid(e.foot, CFG.WALKER_LIMB[2])) hit++;
          if (Math.abs(e.foot.y - A.floorY) > EPS) hit++;
        }
        feet.set(e.id, e.swing >= 0 ? null : { ...e.foot });
        aimed = Math.max(aimed, nearestOn(e.limbs, e).gap);
      }
      air = Math.max(air, up);
      under0 = Math.min(under0, under()); high = Math.max(high, under());
      if (A.cover.some((o) => o.y1 > w.y - CFG.WALKER_HULL[2] - 2 && [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].some(([i, j]) => { const q = { s: w.s + w.hull.hs * 16 * i - w.hull.hx * 10 * j, x: w.x + w.hull.hx * 16 * i + w.hull.hs * 10 * j }; return q.s > o.s0 && q.s < o.s1 && q.x > o.x0 && q.x < o.x1; }))) hullHit++;
    });
    const who = lost < 0 ? 'on four legs' : `without its ${['rear left', 'front left', 'rear right', 'front right'][lost]} leg`;
    const steps = of(all, 'footfall').length;
    ok(`${who}: it goes round the plaza, a foot at a time`, air === 1 && w.round - round0 > (lost < 0 ? 2 * Math.PI : 2.6) && Math.abs(steps - (secs - (lost < 0 ? 0 : CFG.WALKER_STAGGER)) / CFG.WALKER_STEP) < 3, `${steps} steps, ${air} up at once, round ${(w.round - round0).toFixed(1)}`);
    ok(`${who}: a foot that is down stays where it is`, slid < EPS, `${slid}`);
    ok(`${who}: its legs keep their length, with the knees up`, bent < 1e-6 && low > 5, `${bent}, knees ${low.toFixed(1)} over the hips`);
    ok(`${who}: its hull keeps its height`, under0 > 20 && high < 24, `${under0.toFixed(1)} to ${high.toFixed(1)}`);
    ok(`${who}: its feet and hull keep clear of the cover`, hit === 0 && hullHit === 0, `${hit}, ${hullHit}`);
    ok(`${who}: each leg is aimed at on the leg itself`, aimed < 0, `${aimed}`);
  }
  // Any two points a leg can span, and the knee is still its length from each.
  ok('a knee is found for a leg at full stretch, and for one folded up', [[0, 30], [10, 18], [58, 20], [24, 2]].every(([flat, down]) => {
    const hip = { s: 0, x: 0, y: 40 }, ankle = { s: flat, x: 0, y: 40 - down }, k = kneeOf(hip, ankle), d = Math.hypot(flat, down);
    return Number.isFinite(k.y) && Math.abs(dist(hip, k) - CFG.WALKER_THIGH) < 1e-6 && (d < CFG.WALKER_SHIN - CFG.WALKER_THIGH || d > CFG.WALKER_SHIN + CFG.WALKER_THIGH || Math.abs(dist(ankle, k) - CFG.WALKER_SHIN) < 1e-6);
  }));

  // --- The hull turns everything aside; the legs do not
  // The walker stood still, and the mech held where it is put.
  const stood = (opts) => { const h = bout(opts); h.boss.aiT = 1e9; return h; };
  // ...and one that walks but, its feet apart, never attacks.
  const calm = (h) => { h.boss.actT = 1e9; return h; };
  const local = (h, f, r, u) => [h.boss.s - A.cs + h.boss.hull.hs * f - h.boss.hull.hx * r, h.boss.x - A.cx + h.boss.hull.hx * f + h.boss.hull.hs * r, u];
  const fire = (h, spot, secs, input) => watch(h, secs, (q, i) => { put(q, ...spot); return typeof input === 'function' ? input(q, i) : input; });
  g = stood(); w = g.boss;
  g.target = w.parts.find((e) => e.name === 'Front left');
  // From high up on its other side the hull is in the way.
  let spot = local(g, -14, 40, 45);
  ok('(the hull is between them)', hullBetween(w.hull, { s: A.cs + spot[0], x: A.cx + spot[1], y: A.floorY + spot[2] }, g.target));
  let all = fire(g, spot, 2, { ...NONE, auto: true });
  ok('shots at the hull are turned aside, and harm nothing', of(all, 'deflect').length > 15 && of(all, 'hit').length === 0 && w.parts.every((e) => e.hp === e.maxHp) && w.hp === w.maxHp, `${of(all, 'deflect').length} turned, ${of(all, 'hit').length} hits`);
  ok('...and no laser locks through it', g.player.locks.length === 0);
  all = fire(g, spot, 2.4, (q, i) => ({ ...NONE, fire: i < 200 }));
  ok('...nor does a charged shot go through', of(all, 'chargefire').length === 1 && of(all, 'deflect').some((e) => e.heavy) && w.parts.every((e) => e.hp === e.maxHp));
  spot = local(g, 0, 36, 8);
  all = fire(g, spot, 2, { ...NONE, auto: true });
  ok('from low down the same shots go in under it and hurt a leg', of(all, 'hit').length > 10 && w.parts.reduce((n, e) => n + e.maxHp - e.hp, 0) === of(all, 'hit').length, `${of(all, 'hit').length} hits`);
  g = stood(); w = g.boss; g.target = w.parts.find((e) => e.name === 'Front left');
  fire(g, local(g, 20, -70, 10), 1.5, { ...NONE, auto: true });
  ok('a leg with nothing in front of it takes what is fired at it, and only it', g.target.hp < g.target.maxHp - 8 && w.parts.every((e) => e === g.target || e.hp === e.maxHp));

  // The lasers gather on the leg the lock is on, and find it from under the hull.
  g = stood(); w = g.boss; g.target = w.parts.find((e) => e.name === 'Rear right');
  all = fire(g, local(g, 4, 0, 9), 4, (q, i) => ({ ...NONE, lasers: i === Math.round(3 / DT) }));
  const gone = of(all, 'lasers')[0];
  ok('lasers lock on that leg alone, and find it from under the hull', gone && gone.n === g.player.laserMax && of(all, 'deflect').length === 0 && g.target.name === 'Rear right' && g.target.hp === g.target.maxHp - gone.n * CFG.LASER_DAMAGE
    && w.parts.every((e) => e === g.target || e.hp === e.maxHp), `${gone && gone.n} launched, ${g.target.maxHp - g.target.hp} done`);

  // The blade, on its feet beside a leg with the power out.
  g = stood(); w = g.boss; let leg = g.target = w.parts.find((e) => e.name === 'Front right');
  cutPower(g);
  spot = local(g, CFG.WALKER_FOOT[0], CFG.WALKER_FOOT[1] + 9, STAND);
  all = fire(g, spot, 1.2, (q, i) => ({ ...NONE, blade: i === 24 }));
  ok('the blade cuts the leg it is beside, with the power out', leg.hp === leg.maxHp - g.player.bladeDamage && w.parts.every((e) => e === leg || e.hp === e.maxHp), `${leg.maxHp - leg.hp}`);
  g = stood(); w = g.boss; g.target = w.parts[0];
  fire(g, local(g, 0, 60, 10), 1.2, (q, i) => ({ ...NONE, blade: i === 24 }));
  ok('...and not one out of reach', w.parts.every((e) => e.hp === e.maxHp));

  // --- It is solid
  const deep = (h, q) => Math.min(...h.faces.map(([nf, nr, nu, d]) => d - (nf * ((q.s - h.s) * h.hs + (q.x - h.x) * h.hx) + nr * ((q.x - h.x) * h.hs - (q.s - h.s) * h.hx) + nu * (q.y - h.y))));
  const ram = (from, dir) => {
    const h = stood(); const a = local(h, ...from), b = { s: h.boss.hull.hs * dir[0] - h.boss.hull.hx * dir[1], x: h.boss.hull.hx * dir[0] + h.boss.hull.hs * dir[1] };
    put(h, ...a);
    let worst = -99;
    // Flown by hand, straight at it, whatever the mech faces.
    for (let i = 0; i < Math.round(3 / DT); i++) { const q = h.player; q.vs = b.s * 85; q.vx = b.x * 85; q.vy = dir[2] * 85; step(h, NONE, DT); q.vs = b.s * 85; h.events.length = 0; worst = Math.max(worst, deep(h.boss.hull, q)); }
    return { worst, h };
  };
  const mid = CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const rams = { front: ram([60, 0, mid], [-1, 0, 0]), rear: ram([-60, 0, mid], [1, 0, 0]), left: ram([0, -60, mid], [0, 1, 0]), right: ram([0, 60, mid], [0, -1, 0]), above: ram([0, 0, 70], [0, 0, -1]), below: ram([0, 0, 8], [0, 0, 1]) };
  for (const [side, r] of Object.entries(rams)) ok(`the mech cannot fly into the hull from ${side}`, r.worst < 0, `${r.worst.toFixed(2)} in`);
  // Under it and between its legs, right through.
  g = stood(); put(g, ...local(g, -60, 0, 10)); p = g.player;
  let far = 0;
  watch(g, 2.4, NONE, () => { const h = g.boss.hull; p.vs = h.hs * 60; p.vx = h.hx * 60; p.y = A.floorY + 10; p.vy = 0; far = (p.s - h.s) * h.hs + (p.x - h.x) * h.hx; });
  ok('...but flies under it, and out the other side', far > 60, `${far.toFixed(0)}`);
  // A leg is in the way.
  g = stood(); w = g.boss; leg = w.parts[3]; put(g, ...local(g, CFG.WALKER_FOOT[0], 60, 12)); p = g.player;
  let into = 99;
  watch(g, 2, NONE, () => { const h = w.hull; p.vs = h.hx * 50; p.vx = -h.hs * 50; p.vy = 0; p.y = A.floorY + 12; into = Math.min(into, nearestOn(leg.limbs, p).gap); });
  ok('a leg is solid', into > R - 0.7, `${into.toFixed(2)} from its surface`);
  // On its back: it stands there, and is carried along.
  g = calm(bout()); w = g.boss; watch(g, CFG.WALKER_INTRO + 3);
  put(g, ...local(g, 0, 0, 60));
  all = watch(g, 1.5, { ...NONE, y: -1 });
  p = g.player;
  const top = () => w.y + CFG.WALKER_HULL[2] + STAND, rel = () => { const h = w.hull; return (p.s - h.s) * h.hs + (p.x - h.x) * h.hx; };
  ok('the mech can land on its back', p.grounded && p.riding && Math.abs(p.y - top()) < 0.05 && of(all, 'land').length === 1, `${(p.y - top()).toFixed(2)}`);
  const stoodAt = rel(); let off = 0;
  all = watch(g, 6, NONE, () => { if (!p.grounded) off++; });
  ok('...and is carried along, without being shaken off', off === 0 && Math.abs(rel() - stoodAt) < 2 && of(all, 'land').length + of(all, 'takeoff').length === 0, `${off} steps off it, moved ${(rel() - stoodAt).toFixed(2)}`);

  // --- The lock
  g = stood(); w = g.boss; p = g.player; spot = [-60, 12, 12];
  fire(g, spot, 0.5, NONE);
  const seen = [g.target], press = (h) => fire(h, spot, 0.2, (q, i) => ({ ...NONE, lock: i < 12 }));
  for (let i = 0; i < 4; i++) { all = press(g); ok('a press moves the lock on by one', of(all, 'relock').length === 1 && g.target !== seen[seen.length - 1]); seen.push(g.target); }
  ok('...round every leg, and back to the first', new Set(seen.slice(0, 4)).size === 4 && seen[4] === seen[0], seen.map((e) => e.name).join(', '));
  all = fire(g, spot, 1.5, { ...NONE, lock: true });
  ok('held down, it moves once', of(all, 'relock').length === 1);
  const b4 = g.target, nx = nextPart(g), bear = (e) => Math.atan2(e.x - p.x, e.s - p.s);
  const turnTo = (a, b) => { let t = bear(b) - bear(a); while (t <= 1e-6) t += 2 * Math.PI; return t; };
  ok('the next is the next one round to the right', w.parts.every((e) => e === b4 || turnTo(b4, e) >= turnTo(b4, nx) - EPS));
  press(g);
  // The mech turns to face it: quickly, and not at once.
  const face0 = { ...p.face }; let jump = 0, prev = { ...p.face };
  fire(g, spot, 1, (q, i) => { const c = clamp(p.face.s * prev.s + p.face.x * prev.x, -1, 1); jump = Math.max(jump, Math.acos(c)); prev = { ...p.face }; return { ...NONE, lock: i === 0 }; });
  const look = Math.hypot(g.target.s - p.s, g.target.x - p.x);
  ok('the mech turns to the leg it is locked on, without a jump', jump > 0 && jump <= CFG.WALKER_TURN * DT + 1e-6 && Math.abs((g.target.s - p.s) / look - p.face.s) < 0.02 && face0.s !== p.face.s, `${jump.toFixed(3)} a step`);
  // It goes by itself when the part is destroyed: to the nearest that is left.
  leg = g.target; leg.hp = 1; leg.hp = 0;
  all = fire(g, spot, 0.05, NONE);
  const left = w.parts.filter((e) => e !== leg), near = (e) => Math.hypot(e.s - p.s, e.x - p.x);
  ok('a leg destroyed is one enemy fewer, and the lock goes to the nearest left', g.enemies.length === 3 && g.kills === 1 && left.includes(g.target) && left.every((e) => near(e) >= near(g.target) - 0.5) && of(all, 'relock').length === 1 && of(all, 'stagger').length === 1);
  ok('...and the walker still stands', w.ai === 'stagger' && g.boss === w);
  // Nobody else has parts: the control does nothing there.
  for (const other of [stage, makeStage(1, { arena: 'deck' })]) { const h = createSim(other, { startArena: true }); const t0 = h.target; run(h, 0.3, (q, i) => ({ ...NONE, lock: i % 6 < 3 })); ok(`${other.arena.boss}: the lock has nowhere else to go`, h.target === t0 && t0 === h.boss); }

  // --- The fall: any two legs, at every threat
  for (const level of [0, 12]) for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    g = bout({ threat: level }); w = g.boss; watch(g, CFG.WALKER_INTRO + 4 + i);
    w.parts[i].hp = 0; watch(g, 5);
    const stillUp = g.boss === w && w.ai === 'walk' && g.enemies.length === 3;
    w.parts[j].hp = 0;
    let lowest = 99, stretched = 0, through = 0;
    all = watch(g, 12, NONE, () => {
      lowest = Math.min(lowest, under());
      for (const e of w.legs) if (!e.gone) { stretched = Math.max(stretched, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN)); if (A.cover.some((o) => e.foot.s > o.s0 && e.foot.s < o.s1 && e.foot.x > o.x0 && e.foot.x < o.x1)) through++; }
    });
    ok(`threat ${level}: it falls when its ${w.legs[i].name.toLowerCase()} and ${w.legs[j].name.toLowerCase()} legs are gone, and not before`, stillUp && of(all, 'totter').length === 1 && of(all, 'walkerdown').length === 1 && Math.abs(lowest) < 1e-6 && g.kills === 2, `${g.state}, ${lowest.toFixed(1)} up`);
    ok('...its other legs going out from under it', stretched < 1e-6 && through === 0, `${stretched}, ${through} steps in cover`);
    ok('...and the fight goes on: its core shows, the lock is on that, and the two legs left are still there to be hit', g.state === 'play' && g.boss === w && w.ai === 'down' && w.core && g.target === w.core && g.enemies.length === 3 && g.enemies.includes(w.core) && w.parts.length === 3 && w.parts.every((e) => g.enemies.includes(e) && e.hp > 0) && of(all, 'coreopen').length === 1);
  }
  // What is under it is crushed, once, and put out from beneath. Beside it, nothing.
  const fallOn = (f, r, opts = {}, y = STAND) => {
    const h = bout(opts); h.player.hull = 6; h.boss.aiT = 0.01; watch(h, 0.2);
    h.boss.parts[0].hp = 0; watch(h, 0.1); h.boss.parts[3].hp = 0; watch(h, 0.1);
    const warned = h.boss.ai === 'totter' ? h.boss.aiT : 0; let sunk = 0;
    put(h, ...local(h, f, r, y));
    const ev = watch(h, 4, NONE, () => { if (deep((h.boss || h.leaving).hull, h.player) > 0 && (h.boss || h.leaving).ai === 'down') sunk++; });
    return { hull: h.player.hull, ev, warned, sunk, h };
  };
  for (const [f, r] of [[0, 0], [12, 3], [-9, -6], [0, 8]]) {
    const f1 = fallOn(f, r);
    ok(`under the hull as it falls (${f}, ${r}) the mech is crushed, after a warning`, f1.warned > 1 && f1.hull === 6 - CFG.WALKER_CRUSH && of(f1.ev, 'hurt').length === 1 && of(f1.ev, 'hurt')[0].kind === 'crush', `hull ${f1.hull}`);
    ok('...and shoved out from under it', f1.sunk * DT < 0.35 && deep(f1.h.boss.hull, f1.h.player) < 0 && f1.h.player.y >= A.floorY + STAND - EPS, `${(f1.sunk * DT).toFixed(2)} s inside`);
  }
  ok('beside it, it is not', fallOn(0, 34).hull === 6 && fallOn(-40, 0).hull === 6);
  ok('a strong mech\'s energy shield takes it, as it takes any one hit', fallOn(0, 0, { loadout: loadout({ ...baseParts(), armour: 2 }) }).hull === 6);
  ok('threat gives the legs more hit points', bout({ threat: 12 }).boss.parts.every((e) => e.hp > CFG.WALKER_LEG_HP * 1.3 && e.maxHp === e.hp));

  // --- Flailing about, the power going and coming: never out of the plaza, in
  // the cover or stuck in the walker.
  for (const seed of [1, 2, 3, 4, 5]) {
    let a = seed * 104729;
    const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    g = bout({ seed, loadout: loadout({ ...baseParts(), blade: 3 }) }); p = g.player; w = g.boss;
    let held = { ...NONE }, lost = 0, inside = 0, longest = 0, bad = 0;
    for (let i = 0; i < Math.round(100 / DT) && g.state === 'play'; i++) {
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1, throttle: r() * 1.6 - 0.6, dash: r() > 0.6, fire: r() > 0.5, lasers: r() > 0.7, blade: r() > 0.5, lock: r() > 0.7 };
      if (i % 600 === 0 && r() > 0.5) cutPower(g, r() * 6);
      step(g, held, DT);
      g.events.length = 0;
      if (![p.s, p.x, p.y, p.vs, p.vx, p.vy, p.face.s, p.face.x].every(Number.isFinite)) { bad++; break; }
      if (out(p) > A.radius - R + EPS || p.y < A.floorY + STAND - EPS || p.y > A.topY - R + EPS || A.cover.some((o) => p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1 && p.y < o.y1 + STAND - EPS)) lost++;
      inside = deep(w.hull, p) > 0 ? inside + 1 : 0; longest = Math.max(longest, inside);
    }
    ok(`flailing round the plaza (seed ${seed}) stays in it, out of the cover and out of the walker`, lost === 0 && bad === 0 && longest * DT < 0.4, `${lost} steps outside, ${bad} broken, ${(longest * DT).toFixed(2)} s in the hull`);
  }

  // --- The jump, on foot with the power out: the climb's own control
  const onFoot = (x = 0) => { const h = calm(bout()); h.boss.aiT = 1e9; put(h, -150, x, STAND); cutPower(h); watch(h, 0.1); return h; };
  const hop = (input, secs, x) => {
    const h = onFoot(x), q = h.player; let peak = 0, clear = 0;
    const ev = watch(h, secs, input, () => { const feet = q.y - STAND - A.floorY; peak = Math.max(peak, feet); if (feet > CFG.WALKER_RING_HIGH) clear += DT; });
    return { h, q, ev, peak, clear, jumps: of(ev, 'jump').length, lands: of(ev, 'land').length };
  };
  let j = hop((h, i) => ({ ...NONE, y: i < 30 ? 1 : 0 }), 1);
  ok('with the power out the climb is a jump, that comes down again', j.jumps === 1 && j.lands === 1 && j.q.grounded && j.q.hull === 1e9 && of(j.ev, 'takeoff').length === 0, `${j.jumps}, ${j.lands}`);
  ok('...well clear of a ring, for long enough to pass over one', j.peak > CFG.WALKER_RING_HIGH * 2 && j.peak < 7 && j.clear > 0.45, `${j.peak.toFixed(1)} up, clear for ${j.clear.toFixed(2)} s`);
  ok('...once for each press', hop({ ...NONE, y: 1 }, 2.5).jumps === 1);
  ok('...not again in the air', hop((h, i) => ({ ...NONE, y: i % 24 < 12 && i < 60 ? 1 : 0 }), 0.7).jumps === 1);
  ok('a press just before it lands is kept', hop((h, i) => ({ ...NONE, y: i < 12 || (i > 74 && i < 80) ? 1 : 0 }), 1.2).jumps === 2);
  ok('the dive does not jump, nor does leaning on the stick', hop({ ...NONE, y: -1 }, 1).jumps === 0 && hop({ ...NONE, y: 0.4 }, 1).jumps === 0);
  g = calm(bout()); g.boss.aiT = 1e9; put(g, -150, 0, STAND); watch(g, 0.1);
  all = watch(g, 0.5, { ...NONE, y: 1 });
  ok('with its power on it takes off, as ever', of(all, 'jump').length === 0 && of(all, 'takeoff').length === 1 && g.player.y > A.floorY + 15);

  // --- Every step is an attack: the mark, and the ring that runs out from it
  const kindOf = (ev) => of(ev, 'hurt').map((e) => e.kind).join();
  // A walker about to lift a foot, with nothing else on its mind.
  const stepping = (opts) => { const h = calm(bout(opts)); h.boss.ai = 'walk'; h.boss.stepT = 0; h.player.hull = 6; return h; };
  // The mech held at a spot so far from where the first foot will land, until it has; then let go.
  const underFoot = (off, y, input = NONE, secs = 2, each) => {
    const h = stepping(); put(h, -150, 0, 10); watch(h, DT * 2);
    const e = h.boss.parts.find((q) => q.swing >= 0), to = { ...e.to };
    put(h, to.s - A.cs + off, to.x - A.cx, y); h.boss.stepT = 1e9;
    const ev = watch(h, secs, input, each);
    return { h, e, to, ev, kinds: kindOf(ev) };
  };
  {
    const h = stepping(); let marked = [], bad = 0, short = 9; const pend = new Map();
    put(h, -150, 0, 10);
    for (let i = 0; i < Math.round(14 / DT); i++) {
      put(h, -150, 0, 10); h.boss.actT = 1e9; step(h, NONE, DT);
      for (const e of h.boss.parts) if (e.swing >= 0 && !pend.has(e)) pend.set(e, { ...e.to, t: h.t });
      for (const ev of h.events) if (ev.type === 'footfall') { const [e, m] = [...pend].find(([q]) => Math.hypot(q.foot.s - ev.s, q.foot.x - ev.x) < 1e-6); if (Math.hypot(m.s - ev.s, m.x - ev.x) > 1e-6) bad++; short = Math.min(short, h.t - m.t); marked.push(m); pend.delete(e); }
      h.events.length = 0;
    }
    ok('every foot lands on its mark, which is there about a second before it', marked.length >= 8 && bad === 0 && short > 0.9, `${marked.length} steps, ${bad} off, ${short.toFixed(2)} s`);
  }
  let u = underFoot(0, STAND);
  ok('on the mark the mech is crushed, once', u.kinds === 'stamp' && u.h.player.hull === 6 - CFG.WALKER_STAMP_DAMAGE, u.kinds);
  ok('...so it is hovering low over it', underFoot(3, CFG.WALKER_STAMP_HIGH - 1).kinds === 'stamp');
  ok('...and over the top of the foot it is not', underFoot(0, 18).kinds === '');
  u = underFoot(CFG.WALKER_STAMP + 1.5, STAND);
  ok('off the mark it is not, but the ring is there at once', u.kinds === 'ring' && u.h.player.hull === 6 - CFG.WALKER_RING_DAMAGE, u.kinds);
  // From the moment it is lifted there is time to be off the mark, on foot.
  for (const way of [0, 1, 2, 3]) {
    const r = underFoot(0, STAND, (h) => { if (h.player.power) cutPower(h); return { ...NONE, x: [1, -1, 0, 0][way], throttle: [0, 0, 1, -1][way] }; }, 1.01);
    ok('on foot there is time to run off the mark', !r.kinds.includes('stamp'), r.kinds);
  }
  // The ring: at the far side of its reach, over it, behind something, on something.
  const ringAt = (s, x, y, from, input = NONE, dark = false) => {
    const h = calm(bout()); h.boss.aiT = 1e9; h.player.hull = 6; put(h, s, x, y); if (dark) cutPower(h);
    watch(h, 0.3); h.waves.push({ s: A.cs + from[0], x: A.cx + from[1], r: CFG.WALKER_LIMB[2], done: false });
    const ev = watch(h, 1.6, input); return { h, kinds: kindOf(ev), ev };
  };
  ok('a ring catches a mech standing on the paving', ringAt(-100, 40, STAND, [-60, 40]).kinds === 'ring' && ringAt(-100, 40, STAND, [-60, 40], NONE, true).kinds === 'ring');
  ok('...or hovering just over it', ringAt(-100, 40, STAND + CFG.WALKER_RING_HIGH - 0.5, [-60, 40]).kinds === 'ring');
  ok('...but not one flying', ringAt(-100, 40, 9, [-60, 40]).kinds === '');
  ok('...nor one out of its reach', ringAt(-100, 40, STAND, [-100 + CFG.WALKER_RING_REACH + 3, 40]).kinds === '' && ringAt(-100, 40, STAND, [-100 + CFG.WALKER_RING_REACH - 3, 40]).kinds === 'ring');
  ok('...nor one with cover between', ringAt(-5, 24 - 6, STAND, [-5, 50]).kinds === '' && ringAt(132 + 6, -16, STAND, [100, -16]).kinds === '' && ringAt(-5, 33, STAND, [-5, 60]).kinds === 'ring');
  ok('...nor one standing on cover', ringAt(-9, 0, 5 + STAND, [-45, 0]).kinds === '');
  ok('a dash goes through it, as through a shot', ringAt(-100, 40, STAND, [-75, 40], (h) => ({ ...NONE, x: 1, dash: ringDue(h, h.waves[0] || { done: true, s: 0, x: 0 }) < 0.1 })).kinds === '');
  // Jumped on foot: standing, and running every way, at it and away from it.
  for (let turn = 0; turn < 8; turn++) for (const run1 of [0, 1]) {
    const a = turn * Math.PI / 4;
    const r = ringAt(-100, 40, STAND, [-70, 40], (h) => { const q = h.player; return { ...NONE, throttle: run1 * Math.cos(a), x: run1 * Math.sin(a), y: h.waves.some((w1) => ringDue(h, w1) < 0.3) ? 1 : 0 }; }, true);
    ok(`on foot a ring is jumped ${run1 ? `running, ${turn * 45} degrees round` : 'standing'}`, r.kinds === '' && of(r.ev, 'jump').length === 1, `${r.kinds}, ${of(r.ev, 'jump').length} jumps`);
    if (!run1) break;
  }

  // --- The three that come in turn
  // The missiles come whatever else it does, for a mech that stays far off, as
  // it often does here: held back but where they are what is looked at.
  const held = (h) => { h.boss.salvo = { t: Infinity, k: 1, waves: 0 }; return h; };
  // One attack by itself: the walker stands where it is put, its feet still,
  // and the mech is held at a spot of the hull's own until `free` seconds.
  const alone = (kind, at0, { opts, secs = 4, input = NONE, hold = Infinity, dark = false, each, abs = false } = {}) => {
    const h = held(bout(opts)), b = h.boss, ev = [];
    Object.assign(b, { ai: 'walk', stepT: 1e9, actT: 0, turn: CFG.WALKER_ATTACKS.indexOf(kind) });
    h.player.hull = 6;
    const spot1 = abs ? at0 : local(h, ...at0);
    put(h, ...spot1); if (dark) cutPower(h);
    let t = 0, only = 0;
    for (let i = 0; i < Math.round(secs / DT) && h.state === 'play'; i++) {
      if (t < hold) put(h, ...spot1);
      step(h, typeof input === 'function' ? input(h, t) : input, DT); t += DT;
      for (const e of h.events) { ev.push({ ...e, t }); if (e.type === 'windup' && only++) { b.actT = 1e9; b.act = 'rest'; h.beam = h.pulse = null; ev.pop(); } }
      if (each) each(h, t);
      h.events.length = 0;
    }
    return { h, b, ev, kinds: kindOf(ev), at: (type) => { const e = ev.find((q) => q.type === type); return e ? e.t : NaN; } };
  };
  const attacksOf = (opts, secs) => { const h = held(bout(opts)), ev = []; watch(h, secs, NONE, (q) => { put(q, -150, 0, 10); q.eShots.length = 0; for (const e of q.events) ev.push({ ...e, t: q.t }); }); return ev; };
  for (const level of [0, 12]) {
    const ev = attacksOf({ threat: level }, 60), ups = of(ev, 'windup'), gaps = ups.slice(1).map((e, i) => e.t - ups[i].t - e.time);
    const order = ups.map((e) => e.attack);
    ok(`threat ${level}: its attacks come in turn, each with its warning`, ups.length > 8 && order.every((k, i) => k === CFG.WALKER_ATTACKS[i % CFG.WALKER_ATTACKS.length]) && ups.every((e) => e.time === CFG.WALKER_WINDUP[e.attack]), order.join(' '));
    const first = { volley: 'efire', sweep: 'beam', pulse: 'pulse' };
    ok(`threat ${level}: ...and none comes before its warning is up`, ups.slice(0, -1).every((e) => { const f = ev.find((q) => q.t > e.t && q.type === first[e.attack]); return f && f.t - e.t >= CFG.WALKER_WINDUP[e.attack] - DT * 1.5; }) && ['efire', 'beam', 'pulse'].every((k) => of(ev, k).every((q) => { const e = ups.filter((z) => z.t < q.t).pop(); return e && first[e.attack] === k; })));
  }
  const spans = (level) => { const ev = attacksOf({ threat: level }, 90), ups = of(ev, 'windup'); return ups.length; };
  ok('threat shortens its rests', spans(12) > spans(0), `${spans(12)} attacks against ${spans(0)}`);
  ok('the pulse has the longest warning, and the sweep stands still before it is fired', CFG.WALKER_WINDUP.pulse > 2 * CFG.WALKER_WINDUP.sweep - 1e-9 && CFG.WALKER_WINDUP.sweep > CFG.WALKER_WINDUP.volley && CFG.WALKER_SWEEP_LOCK >= CFG.BEAM_LOCK);

  // The volley.
  for (const [level, side] of [[0, 1], [0, -1], [9, 1]]) {
    const r = alone('volley', [5, 70 * side, 12], { opts: { threat: level }, secs: 3.5 }), shots = of(r.ev, 'efire'), n = CFG.WALKER_VOLLEY + Math.floor(level / CFG.THREAT_BOSS_VOLLEY);
    ok(`threat ${level}: a volley of ${n}, from the side the mech is on`, shots.length === n && r.b.side === side && shots.every((e) => ((e.x - r.b.hull.x) * r.b.hull.hs - (e.s - r.b.hull.s) * r.b.hull.hx) * side > 12), `${shots.length}, side ${r.b.side}`);
  }
  // Standing still one of every two hits or goes close; flying straight on, the other.
  const aimedAt = (vx) => { const miss = []; const h = bout(), b = h.boss; Object.assign(b, { ai: 'walk', stepT: 1e9, actT: 0, turn: 0 }); put(h, ...local(h, vx ? -65 : 0, 45, 14)); const dir = [b.hull.hs, b.hull.hx];
    watch(h, 2.6, NONE, (q) => { const m = q.player; m.vs = dir[0] * vx; m.vx = dir[1] * vx; m.vy = 0; m.y = A.floorY + 14; for (const sh of q.eShots) { sh.near = Math.min(sh.near ?? 99, dist(sh, m)); if (!miss.includes(sh)) miss.push(sh); } }); return miss.filter((sh) => sh.near < 2).length; };
  ok('its shots are led and not, in turn: some find a mech that keeps still, and some one that does not', aimedAt(0) >= 3 && aimedAt(40) >= 2, `${aimedAt(0)}, ${aimedAt(40)}`);
  {
    let steepest = 0, n = 0;
    for (const spot2 of [[0, 60, 10], [10, 40, 4], [0, 30, 25], [-20, 35, 3], [30, 30, 3], [0, 26, 30]]) {
      alone('volley', spot2, { secs: 2.2, hold: 0.7, input: { ...NONE, throttle: 1 }, each: (h) => { for (const sh of h.eShots) { n++; steepest = Math.max(steepest, -Math.atan2(sh.vy, Math.hypot(sh.vs, sh.vx))); } } });
    }
    ok('the guns never fire steeply down', n > 100 && steepest <= CFG.WALKER_GUN_DOWN + 1e-9 && steepest > CFG.WALKER_GUN_DOWN - 0.2, `${steepest.toFixed(2)} of ${CFG.WALKER_GUN_DOWN}`);
  }
  for (const spot2 of [[0, 0, 8], [-10, 6, 3], [12, 14, 4]]) ok('close in under them, or beneath the hull, it sweeps instead', of(alone('volley', spot2, { secs: 0.5 }).ev, 'windup')[0].attack === 'sweep');
  {
    const r = alone('volley', [-15, 0, STAND], { abs: true, secs: 3.5 });
    ok('a volley is stopped by cover', r.kinds === '' && of(r.ev, 'efire').length === CFG.WALKER_VOLLEY && alone('volley', [25, 0, STAND], { abs: true, secs: 3.5 }).kinds === 'shot', r.kinds);
  }

  // The sweep: its line, its lock, and the way off it.
  const SW = CFG.WALKER_WINDUP.sweep, LK = SW - CFG.WALKER_SWEEP_LOCK;
  {
    let turned = 0, moved = 0, was1 = null, reach0 = -99, reach1 = 99, off1 = 0;
    const r = alone('sweep', [60, 20, 10], { secs: SW + CFG.WALKER_SWEEP_TIME + 0.2, hold: LK, input: { ...NONE, x: 1 }, each: (h) => {
      const b = h.beam; if (!b || b.state === 'aim') return;
      if (was1) { turned = Math.max(turned, Math.abs(b.hs - was1.hs) + Math.abs(b.hx - was1.hx), Math.abs(b.far - was1.far)); moved = Math.max(moved, Math.hypot(b.s - was1.s, b.x - was1.x)); } else was1 = { ...b };
      if (b.state !== 'fire') return;
      const end = { s: b.s + b.ds * b.len, x: b.x + b.dx * b.len }, on = (end.s - b.s) * b.hs + (end.x - b.x) * b.hx;
      off1 = Math.max(off1, Math.abs((end.x - b.x) * b.hs - (end.s - b.s) * b.hx)); reach0 = Math.max(reach0, on); reach1 = Math.min(reach1, on);
    } });
    ok('the sweep is marked, locks, and is fired', Math.abs(r.at('beamlock') - r.at('windup') - LK) < 2 * DT && Math.abs(r.at('beam') - r.at('windup') - SW) < 2 * DT);
    ok('...down the very line that was marked, from far out to behind the turret', turned < 1e-9 && moved < 1e-9 && off1 < 1e-6 && reach0 > CFG.WALKER_SWEEP_FAR - 3 && reach1 < -CFG.WALKER_SWEEP_UNDER + 1.5, `turned ${turned}, ${reach0.toFixed(0)} to ${reach1.toFixed(0)}`);
    ok('...and nothing is left of it after', r.h.beam === null);
  }
  for (const spot2 of [[60, 10, STAND], [35, -8, STAND], [16, 1, STAND], [-2, 0, STAND], [0, 8, 9], [10, 60, STAND], [50, 10, 14], [-50, 15, 6]]) {
    const still = alone('sweep', spot2, { secs: SW + 1.4 });
    ok(`on its line the beam finds the mech, wherever that is (${spot2})`, still.kinds === 'beam' && still.h.player.hull === 6 - CFG.WALKER_SWEEP_DAMAGE, still.kinds);
    // The power out, so on foot; it goes square to the line, when that has locked and a quarter of a second more.
    if (spot2[2] !== STAND) continue;
    const ran = alone('sweep', spot2, { secs: SW + 1.4, hold: LK + 0.25, dark: true, input: (h) => { const b = h.beam, q = h.player; if (!b) return NONE; const way = offSweep(b, q) >= 0 ? 1 : -1, s = -b.hx * way, x = b.hs * way; return { ...NONE, throttle: s * q.face.s + x * q.face.x, x: x * q.face.s - s * q.face.x }; } });
    ok('...and there is time to run off it after it locks, on foot', ran.kinds === '', ran.kinds);
  }
  ok('...but for one flying high over it', alone('sweep', [40, 10, 45], { secs: SW + 1.4 }).kinds === '');
  {
    // Every piece low enough to hide behind: just past it from the turret the beam misses, and beside it does not.
    let hid = 0, n = 0;
    for (const o of A.cover.filter((q) => q.name !== 'column')) {
      const h0 = bout(), b = onHull(h0.boss.hull, CFG.WALKER_CHIN), cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 0.3;
      n++; if (alone('sweep', [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND], { abs: true, secs: SW + 1.4 }).kinds === '') hid++;
    }
    ok('cover stops the sweep, for a mech close behind it', hid === n, `${hid} of ${n}`);
  }

  // The pulse.
  const PU = CFG.WALKER_WINDUP.pulse;
  for (const [f, r0, y, why] of [[40, 30, STAND, 'on the paving'], [40, 30, 60, 'high in the air'], [2, 0, 8, 'under the hull'], [0, 0, CFG.WALKER_STANDS + 2 * CFG.WALKER_HULL[2] + STAND, 'on its back']]) {
    const r = alone('pulse', [f, r0, y], { secs: PU + 1, hold: PU + 0.7 });
    const due = r.at('windup') + PU + Math.hypot(f, r0) / CFG.WALKER_PULSE_SPEED;
    ok(`a pulse puts the mech's power out ${why}, and does nothing else to it`, of(r.ev, 'powerout').length === 1 && Math.abs(r.at('powerout') - due) < 0.05 && r.kinds === '' && !r.h.player.power && r.h.player.powerT > CFG.POWER_OUT - 1.1, `${of(r.ev, 'powerout').length} at ${r.at('powerout')}, due ${due.toFixed(2)}`);
  }
  ok('...dashing or not, and just hit or not', of(alone('pulse', [40, 30, 20], { secs: PU + 1, each: (h) => { h.player.dashInv = 1; h.player.inv = 1; } }).ev, 'powerout').length === 1);
  {
    const r = alone('pulse', [40, 30, STAND], { secs: PU + CFG.POWER_OUT + 1, dark: false, hold: PU + 0.7 });
    ok('...for about five seconds', Math.abs(r.at('powerback') - r.at('powerout') - CFG.POWER_OUT) < 0.05);
    let after1 = 0; const far1 = alone('pulse', [0, 0, 0], { secs: PU + 4, each: (h) => { if (h.pulse && h.pulse.out) after1 = Math.max(after1, h.pulse.r); } });
    ok('...and it goes to every wall, and is gone', after1 > A.radius + CFG.WALKER_CIRCUIT && far1.h.pulse === null);
  }
  {
    // All round the plaza: from anywhere in the open there is cover that can be
    // reached in time, at flight's pace and with half a second to think.
    let worst = 99, places = 0, few = 1e9;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6, q = { s: A.cs + Math.cos(a) * CFG.WALKER_CIRCUIT, x: A.cx + Math.sin(a) * CFG.WALKER_CIRCUIT }, hide = [];
      for (let s = -156; s <= 156; s += 3) for (let x = -156; x <= 156; x += 3) {
        const m = { s: A.cs + s, x: A.cx + x, y: A.floorY + STAND };
        if (Math.hypot(s, x) < 156 && !A.cover.some((o) => m.s > o.s0 - R && m.s < o.s1 + R && m.x > o.x0 - R && m.x < o.x1 + R) && sheltered(g, q, m)) hide.push(m);
      }
      few = Math.min(few, hide.length);
      for (let s = -150; s <= 150; s += 25) for (let x = -150; x <= 150; x += 25) if (Math.hypot(s, x) < 156) {
        places++;
        // Time left over when it gets there, at the best of them, before the ring does.
        let spare = -99;
        for (const m of hide) spare = Math.max(spare, PU + Math.hypot(m.s - q.s, m.x - q.x) / CFG.WALKER_PULSE_SPEED - Math.hypot(m.s - A.cs - s, m.x - A.cx - x) / CFG.ARENA_SPEED - 0.2);
        worst = Math.min(worst, spare);
      }
    }
    ok('from anywhere in the plaza there is cover from the pulse within reach of its warning', worst > 0.5 && few > 100, `${worst.toFixed(2)} s to spare at worst, of ${places} places`);
    // ...and what says it is cover is right: hidden there, it passes by.
    let passed1 = 0, n = 0;
    for (const o of A.cover.filter((q) => q.name !== 'column')) {
      const h0 = bout(), b = h0.boss, cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 3;
      const at1 = [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND];
      if (Math.hypot(at1[0], at1[1]) > A.radius - 2) continue;
      n++; const r = alone('pulse', at1, { abs: true, secs: PU + 2.2, each: (h, t) => { if (h.pulse && !h.pulse.done && !warning(h).safe) n += 100; } });
      if (of(r.ev, 'pulsepass').length === 1 && of(r.ev, 'powerout').length === 0 && r.h.player.power) passed1++;
    }
    ok('behind cover it passes the mech by', passed1 === n && n >= 7, `${passed1} of ${n}`);
    ok('...and not over the top of it', of(alone('pulse', [-5 + 0, 24 - 6, 20], { abs: true, secs: PU + 2 }).ev, 'powerout').length === 1);
  }
  // A leg lost takes with it whatever was being prepared.
  for (const kind of ['volley', 'sweep', 'pulse']) {
    const r = alone(kind, [60, 60, 12], { secs: 3, each: (h, t) => { if (t > 0.5 && t < 0.5 + DT * 1.5) h.boss.parts[1].hp = 0; } });
    ok(`a leg lost breaks off its ${kind}`, of(r.ev, 'stagger').length === 1 && !['efire', 'beam', 'pulse'].some((k) => of(r.ev, k).length) && r.h.beam === null && r.h.pulse === null);
  }
  {
    // ...and from the second going until it is down there is nothing more.
    const h = bout(); Object.assign(h.boss, { ai: 'walk', actT: 0, turn: 1 }); watch(h, 1.2); h.waves.push({ s: A.cs, x: A.cx, r: 5, done: false });
    h.boss.parts[0].hp = 0; h.boss.parts[1].hp = 0; const ev = []; for (let i = 0; i < 1200 && h.boss.ai !== 'down'; i++) ev.push(...watch(h, DT)); ev.push(...watch(h, CFG.WALKER_DOWN - 0.1));
    ok('while it comes down it attacks no more, and leaves nothing behind', h.boss.ai === 'down' && h.beam === null && h.pulse === null && h.waves.length === 0 && h.eShots.length === 0 && !['windup', 'beam', 'pulse', 'efire'].some((k) => of(ev, k).length));
  }
  // What the HUD is told.
  {
    const says = (kind, at1, t0, abs) => { let w1; alone(kind, at1, { secs: t0 + DT, abs, each: (h) => { w1 = warning(h); } }); return w1; };
    const p1 = says('pulse', [40, 30, 10], 1), s1 = says('sweep', [60, 10, 10], 1.2), v1 = says('volley', [0, 70, 10], 0.5);
    ok('the HUD is told of a pulse and a sweep, when, and that it is in the way', p1.what === 'pulse' && !p1.safe && Math.abs(p1.t - (PU - 1 + 50 / CFG.WALKER_PULSE_SPEED)) < 0.06 && s1.what === 'sweep' && !s1.safe && Math.abs(s1.t - 0.4) < 0.05 && v1 === null, JSON.stringify([p1, s1, v1]));
    let foot = null; underFoot(1, STAND, NONE, 0.5, (h) => { foot = warning(h); });
    ok('...and of a foot coming down on it', foot && foot.what === 'foot' && foot.t > 0.2 && foot.t < 0.6, JSON.stringify(foot));
  }

  // --- Once it is down (src/fallen.js) ---------------------------------------------------
  // A walker with two legs gone, lying on the paving, and the mech out of its way.
  const fallen = (i, j, opts = {}) => {
    const h = bout(opts), away = () => put(h, -150, 0, 20); h.boss.aiT = 0.01; away(); watch(h, 0.3, NONE, away);
    h.boss.legs[i].hp = 0; watch(h, 0.1, NONE, away); h.boss.legs[j].hp = 0;
    for (let n = 0; n < 600 && h.boss.ai !== 'down'; n++) { away(); watch(h, DT); }
    return held(h);
  };
  const pairs = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], DECK = 2 * CFG.WALKER_HULL[2], onDeck = DECK + STAND, coreAt = CFG.WALKER_CORE[0];
  const legsLeft = (w1) => w1.legs.filter((e) => !e.gone);
  // It does nothing, and lies as it fell, until it is told to do one thing.
  const still = (h) => { h.boss.act = 'rest'; h.boss.actT = 1e9; h.boss.aiT = 1e9; return h; };
  const told1 = (h, attack, arm = null) => { const b = h.boss; b.act = 'rest'; b.actT = 0; b.pulseT = 0; b.turn = Math.max(0, CFG.WALKER_DOWN_ATTACKS.indexOf(attack === 'slam' || attack === 'flail' ? 'arm' : attack)); b.arm = arm && legsLeft(b).find((e) => e !== arm) || null; return h; };
  const times = (h, secs, input, each) => { const ev = []; let t = 0; watch(h, secs, input, (q, i) => { t += DT; for (const e of q.events) ev.push({ ...e, t }); if (each) each(q, t, i); }); ev.at1 = (type) => { const e = ev.find((q) => q.type === type); return e ? e.t : NaN; }; return ev; };
  const run1 = (q, ds, dx) => { const l = Math.hypot(ds, dx) || 1; return { ...NONE, throttle: (ds * q.face.s + dx * q.face.x) / l, x: (dx * q.face.s - ds * q.face.x) / l }; };

  {
    // The core, and what ends the fight.
    const h = still(fallen(0, 3)), b = h.boss, c = b.core;
    watch(h, CFG.WALKER_CORE_OPEN + 0.1, NONE);
    ok('its core stands out of its back, where the armour has split', c.open === 1 && c.hp === CFG.WALKER_CORE_HP && c.y > b.y + CFG.WALKER_HULL[2] && c.y - c.radius < b.y + CFG.WALKER_HULL[2] && Math.abs(deep(b.hull, { ...c, y: b.y })) > 4);
    ok('threat gives it more hit points', fallen(0, 3, { threat: 12 }).boss.core.maxHp > CFG.WALKER_CORE_HP * 1.3);
    for (const e of legsLeft(b)) { e.hp = 0; watch(h, 0.2, NONE); }
    ok('the two legs left can be destroyed too, and that does not end it', h.state === 'play' && h.boss === b && h.kills === 4 && h.enemies.length === 1 && h.target === c && legsLeft(b).length === 0);
    const score0 = h.score, paid = h.salvage;
    c.hp = 0; const ev = watch(h, 0.1);
    const down = of(ev, 'bossdown')[0], kill = of(ev, 'kill')[0];
    ok('with the core gone it is: destroyed, unlike the rival', !!down && down.kind === 'walker' && !down.beaten && kill.enemy === 'core' && !kill.beaten && of(ev, 'relock').length === 0 && h.boss === null && h.target === null && h.enemies.length === 0);
    ok('...and pays for it', h.score === score0 + CFG.WALKER_CORE_SCORE && h.salvage === paid + CFG.SALVAGE.core && paid === 4 * CFG.SALVAGE.leg);
    ok('its wreck lies there, as solid as it was, until the stage is clear', h.leaving === b && h.state === 'play' && (put(h, ...local({ boss: b }, 0, 0, 30)), watch(h, 1.2, { ...NONE, y: -1 }), h.player.riding) && (watch(h, 2, NONE), h.state === 'clear'));
    // With its legs in the air, they come down, whatever they were at.
    for (const what of ['slam', 'flail']) {
      const q = fallen(0, 3), w1 = q.boss; still(q); put(q, ...local(q, ...(what === 'slam' ? [30, 34, STAND] : [-4, 0, onDeck]))); told1(q, what); watch(q, 1.1);
      const was1 = w1.attack; w1.core.hp = 0; watch(q, 2);
      ok(`destroyed in the middle of a ${what}, its leg comes down`, was1 === what && q.boss === null && q.waves.length === 0 && w1.legs.every((e) => e.gone || [A.floorY, A.floorY + DECK].some((y) => Math.abs(e.at.y - y) < 1e-6)));
    }
  }
  {
    // From the paving its own bulk is in the way; from above it is not.
    let seen1 = 0, n = 0, hidden = 0;
    const h = still(fallen(0, 3)), b = h.boss; watch(h, 1);
    for (let k = 0; k < 24; k++) for (const d of [25, 40, 55, 70]) {
      const q = { s: b.s + Math.cos(k / 24 * 2 * Math.PI) * d, x: b.x + Math.sin(k / 24 * 2 * Math.PI) * d };
      n++; if (hullBetween(b.hull, { ...q, y: A.floorY + STAND }, b.core)) hidden++;
      if (!hullBetween(b.hull, { ...q, y: A.floorY + 14 + 0.4 * d }, b.core)) seen1++;
    }
    ok('from the paving round about its hull hides the core, and from higher up it does not', hidden === n && seen1 === n, `${hidden} and ${seen1} of ${n}`);
    h.player.locks = [];
    const low = fire(h, local(h, 60, 0, STAND), 2, { ...NONE, auto: true });
    ok('...so shots from there are turned aside', of(low, 'deflect').length > 15 && b.core.hp === b.core.maxHp && h.player.locks.filter((e) => e === b.core).length === 0);
    const over = fire(h, local(h, 60, 0, 40), 2, { ...NONE, auto: true });
    ok('...and from up there they hit it, and it can be locked', of(over, 'hit').length > 15 && b.core.hp === b.core.maxHp - of(over, 'hit').length && h.player.locks.includes(b.core), `${of(over, 'hit').length} hits`);
    // The blade, on its back with the power out.
    const g1 = still(fallen(0, 3)), q = g1.player; watch(g1, 1); put(g1, ...local(g1, coreAt - 6, 0, 24)); cutPower(g1); watch(g1, 1);
    const hp0 = g1.boss.core.hp; watch(g1, 2, { ...NONE, autoBlade: true });
    ok('the blade reaches it from beside it on the deck, with the power out', q.riding && q.grounded && hp0 - g1.boss.core.hp >= 4 * q.bladeDamage, `${hp0 - g1.boss.core.hp} in 2 s`);
    const rifle = still(fallen(0, 3)), m = rifle.player; watch(rifle, 1); put(rifle, ...local(rifle, coreAt - 6, 0, 24)); watch(rifle, 1, { ...NONE, y: -1 }); const hp1 = rifle.boss.core.hp;
    watch(rifle, 2, { ...NONE, auto: true }); const shot = hp1 - rifle.boss.core.hp; watch(rifle, 2, { ...NONE, auto: true, autoBlade: true });
    ok('...and is the best thing to bring to it', m.riding && hp1 - shot - rifle.boss.core.hp > 1.8 * shot, `${shot} with the rifle, ${hp1 - shot - rifle.boss.core.hp} with the blade as well`);
    // The core is solid: it is stood beside, not in.
    let inside1 = 99; watch(rifle, 1.5, { ...NONE, throttle: 1 }, (z) => { inside1 = Math.min(inside1, Math.hypot(z.player.s - z.boss.core.s, z.player.x - z.boss.core.x)); });
    ok('the core is solid', inside1 > CFG.WALKER_CORE_SIZE + R - 0.7, inside1.toFixed(2));
  }
  // It turns where it lies, by the legs it has left.
  const turns = [];
  for (const [i, j] of pairs) {
    const h = fallen(i, j), b = h.boss; b.actT = 1e9; let moved = 0, bent = 0, low = 99, through = 0, fast = 0, slip = 0; const at0 = { s: b.s, x: b.x }, turned0 = b.turned;
    // Kept behind it all the time, it is dragged right round.
    const last = new Map();
    const ev = times(h, 24, (q) => { b.actT = 1e9; put(q, ...local(q, -70, 10, 30)); return NONE; }, () => {
      moved = Math.max(moved, Math.hypot(b.s - at0.s, b.x - at0.x)); fast = Math.max(fast, Math.abs(b.spin));
      for (const e of legsLeft(b)) {
        bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN), Math.abs(dist(e.ankle, e.foot) - CFG.WALKER_ANKLE)); low = Math.min(low, e.foot.y - A.floorY);
        if (e.mode === 'rest') { if (last.get(e)) slip = Math.max(slip, dist(last.get(e), e.foot)); if (A.cover.some((o) => e.foot.s > o.s0 - 4 && e.foot.s < o.s1 + 4 && e.foot.x > o.x0 - 4 && e.foot.x < o.x1 + 4)) through++; }
        last.set(e, e.mode === 'rest' ? { ...e.foot } : null);
      }
    });
    const went = Math.abs(b.turned - turned0); turns.push(went);
    ok(`without its ${b.legs[i].name.toLowerCase()} and ${b.legs[j].name.toLowerCase()} legs it drags itself round where it lies`, went > 2 * Math.PI && moved < 1e-9 && Math.abs(fast - CFG.WALKER_DRAG[2]) < 1e-6 && of(ev, 'drag').length > 12, `${went.toFixed(1)} radians, ${of(ev, 'drag').length} times put down`);
    ok('...its feet planted between, out of the cover, its legs their own length', slip < 1e-6 && through === 0 && bent < 1e-6 && low > -1e-6, `${slip}, ${through}, ${bent}`);
  }
  {
    const round1 = (gone) => { const h = fallen(0, 3), b = h.boss; for (const e of legsLeft(b).slice(0, gone)) e.hp = 0; watch(h, 0.1); const t0 = b.turned; watch(h, 8, (q) => { b.actT = 1e9; put(q, ...local(q, -70, 10, 30)); return NONE; }); return Math.abs(b.turned - t0); };
    const [two, one1, none] = [0, 1, 2].map(round1);
    ok('...more slowly for each leg it loses', two > one1 * 1.3 && one1 > none * 1.3 && none > 0.2, `${two.toFixed(2)}, ${one1.toFixed(2)}, ${none.toFixed(2)}`);
    // With the mech where its eye and a battery both bear, it lies still.
    const h = fallen(0, 3), b = h.boss; watch(h, 9, (q) => { b.actT = 1e9; put(q, -20, 0, 34); return NONE; }); const t1 = b.turned; let bear = 0;
    watch(h, 2, (q) => { b.actT = 1e9; put(q, -20, 0, 34); return NONE; }, (q) => { if (bears(b, q.player) && seesMech(b, q.player)) bear++; });
    ok('...until its eye and a battery both bear on the mech', Math.abs(b.turned - t1) < 0.01 && bear === Math.round(2 / DT));
    // Ridden, it takes the mech round with it. (It does not turn for one on its back: made to here.)
    const g1 = still(fallen(0, 3)), q = g1.player, w1 = g1.boss; w1.aiT = 0; put(g1, ...local(g1, -8, 4, 24)); watch(g1, 1, { ...NONE, y: -1 });
    const rel1 = () => [(q.s - w1.s) * w1.hull.hs + (q.x - w1.x) * w1.hull.hx, (q.x - w1.x) * w1.hull.hs - (q.s - w1.s) * w1.hull.hx], r0 = rel1(), head = w1.turned; let off1 = 0;
    ok('it does not turn under a mech on its back', q.riding && w1.spin === 0);
    watch(g1, 5, () => { w1.spin = 0.36; return NONE; }, () => { if (!q.grounded) off1++; });
    const r1 = rel1();
    ok('...but if it is turning still, the mech is carried round with it', Math.abs(w1.turned - head) > 1.5 && off1 === 0 && Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) < 1, `${(w1.turned - head).toFixed(2)} round, moved ${Math.hypot(r1[0] - r0[0], r1[1] - r0[1]).toFixed(2)}`);
  }

  // What it does from there: each in its turn, if it can reach, and never without its warning.
  const firsts = { volley: 'efire', sweep: 'beam', pulse: 'pulse', slam: 'slam', flail: 'flail' };
  for (const level of [0, 12]) for (const [where, f, r, y] of [['off its bow', 40, 55, 30], ['behind it', -60, 0, 30], ['on the paving by its flank', 0, 12, STAND], ['on its back', -6, 0, onDeck], ['just over its back', -6, 0, onDeck + 6]]) {
    const h = fallen(0, 3, { threat: level }), b = h.boss; let t = 0; const ev = [];
    watch(h, 50, (q) => { put(q, ...local(q, f, r, y)); return NONE; }, (q) => { t += DT; for (const e of q.events) ev.push({ ...e, t }); });
    const ups = of(ev, 'windup'), kinds1 = [...new Set(ups.map((e) => e.attack))].sort().join(' ');
    const fair = ups.slice(0, -1).every((e, i) => e.time >= (i && ups[i - 1].attack === 'sweep' && e.attack === 'sweep' ? CFG.WALKER_SWEEP_AGAIN : CFG.WALKER_WINDUP[e.attack]) - 1e-9 && (() => { const z = ev.find((q) => q.t > e.t && q.type === firsts[e.attack]), next = ups[i + 1]; return !z || z.t > next.t || z.t - e.t > e.time - 2 * DT; })());
    const expect = { 'off its bow': 'pulse sweep volley', 'behind it': null, 'on the paving by its flank': 'pulse slam', 'on its back': 'flail pulse', 'just over its back': 'pulse volley' }[where];
    ok(`threat ${level}: ${where}, what comes is what can reach there, after its warning`, ups.length > 8 && fair && (expect === null || kinds1 === expect), `${kinds1}: ${ups.length}`);
    const ps = of(ev, 'pulse'); ok('...and a pulse no sooner than it may', ps.length >= 2 && ps.slice(1).every((e, i) => e.t - ps[i].t >= CFG.WALKER_PULSE_EVERY + CFG.WALKER_WINDUP.pulse - 3 * DT), ps.map((e) => e.t.toFixed(0)).join(' '));
  }
  {
    const rate = (h, at1) => { let n = 0; const ev = watch(h, 100, (q) => { put(q, ...(at1 ? local(q, ...at1) : [-150, 0, 10])); return NONE; }); n = of(ev, 'pulse').length; return [n, of(ev, 'windup').length]; };
    const up1 = rate(held(bout())), down1 = rate(fallen(0, 3), [40, 55, 30]);
    ok('everything is quicker down there, and the pulse comes more often', down1[0] > up1[0] && down1[1] > up1[1], `${down1[0]} pulses of ${down1[1]} against ${up1[0]} of ${up1[1]}`);
    const h = still(fallen(0, 3)); put(h, ...local(h, 20, 70, 30)); told1(h, 'volley'); const ev = times(h, 4, (q) => { put(q, ...local(q, 20, 70, 30)); return NONE; }, (q) => { if (q.boss.act === 'rest') q.boss.actT = 1e9; });
    ok('its volley is longer', of(ev, 'efire').length === CFG.WALKER_VOLLEY + CFG.WALKER_DOWN_MORE, `${of(ev, 'efire').length}`);
    const hop1 = still(fallen(0, 3)); put(hop1, ...local(hop1, 0, 0, onDeck + 6)); told1(hop1, 'volley'); const ev1 = times(hop1, 3, (q, i) => { if (i * DT < 0.9) put(q, ...local(q, 0, 0, onDeck + 6)); return { ...NONE, y: -1 }; }, (q) => { if (q.boss.act === 'rest') q.boss.actT = 1e9; });
    ok('...and stops when the mech drops onto its back, out of the way of the guns', hop1.player.riding && of(ev1, 'efire').length >= 1 && of(ev1, 'efire').length < CFG.WALKER_VOLLEY, `${of(ev1, 'efire').length} fired`);
  }

  // The slam: where it is marked, when it stops, and getting off it.
  const slamOn = (pair, at1, { input = NONE, free = 0, dark = false, secs = 2.4, opts, each } = {}) => {
    const h = still(fallen(...pair, opts)); h.player.hull = 6; const spot1 = local(h, ...at1); put(h, ...spot1); if (dark) cutPower(h, 99); told1(h, 'slam');
    let lock = null, t = 0; const ev = times(h, secs, (q) => { t += DT; if (!lock || t < lock.t + free) put(q, ...spot1); return typeof input === 'function' && lock && t >= lock.t + free ? input(q) : NONE; }, (q, t1) => {
      const m = q.boss && q.boss.mark; if (m && m.locked && !lock) lock = { t: t1, s: m.s, x: m.x }; if (q.boss && q.boss.act === 'rest' && t1 > 0.1) q.boss.actT = 1e9; if (each) each(q, t1); });
    return { h, ev, lock, kinds: of(ev, 'hurt').map((e) => e.kind).join() };
  };
  {
    let all1 = 0, hits = 0, off1 = 0, warned = 9, clear1 = 0, ways = 0, ring1 = 0;
    for (const pair of pairs) for (const at1 of [[34, 34, STAND], [-34, 34, STAND], [34, -34, 18], [-34, -34, STAND], [5, 40, STAND], [46, 0, STAND]]) {
      const r = slamOn(pair, at1); if (!of(r.ev, 'slam').length) continue;
      const hit = of(r.ev, 'slam')[0], reached = Math.hypot(r.lock.s - r.h.player.s, r.lock.x - r.h.player.x) < CFG.WALKER_SLAM;
      all1++; if (Math.hypot(hit.s - r.lock.s, hit.x - r.lock.x) > 1e-6 || hit.t - r.lock.t > CFG.WALKER_SLAM_LOCK + CFG.WALKER_SLAM_TIME + 3 * DT) off1++; warned = Math.min(warned, hit.t - r.lock.t);
      if (!reached) continue;
      if (r.kinds.startsWith('slam') && r.h.player.hull <= 6 - CFG.WALKER_SLAM_DAMAGE) hits++; else off1++;
      if (at1[2] !== STAND) continue;
      // On foot, a quarter of a second after it has stopped: straight away from its middle, or any way if it is there.
      for (const way of [0, 1, 2, 3]) { ways++; const a = way * Math.PI / 2, z = slamOn(pair, at1, { dark: true, free: 0.25, input: (q) => run1(q.player, Math.cos(a), Math.sin(a)) }); if (!z.kinds.includes('slam')) clear1++; else if (inFootprint(z.h.boss.hull, z.h.player, 3)) ways--; }
      if (of(r.ev, 'slam').length) ring1++;
    }
    ok('a leg comes down on the circle it marked, where that stopped, and crushes what is there', all1 >= 16 && hits >= 14 && off1 === 0 && warned > 0.7, `${hits} of ${all1}, ${off1} off, ${warned.toFixed(2)} s`);
    ok('...and on foot there is time to run off it', ways > 30 && clear1 === ways, `${clear1} of ${ways}`);
    const high = slamOn([0, 3], [34, 34, 20]), over = slamOn([0, 3], [34, 34, 28], { free: 0, input: () => ({ ...NONE, y: 1 }) });
    ok('...in the air under it too, but not over it', high.kinds === 'slam' && over.kinds === '', `${high.kinds}, ${over.kinds}`);
    const by = slamOn([0, 3], [34, 34, STAND], { input: (q) => run1(q.player, q.player.s - q.boss.mark?.s || 1, 0.3), free: 0 });
    ok('...and a ring runs out from it, as from any footfall', by.h.waves.length + of(by.ev, 'hurt').filter((e) => e.kind === 'ring').length > 0);
    // It follows no faster than it may, and never into the hull or the cover.
    let fast = 0, bad = 0, n = 0;
    for (const pair of pairs) for (let k = 0; k < 6; k++) { let was1 = null; const a = k * Math.PI / 3; const h = still(fallen(...pair)); put(h, ...local(h, 34 * Math.cos(a), 34 * Math.sin(a), 12)); told1(h, 'slam'); let t = 0;
      watch(h, 2, (q) => { t += DT; put(q, ...local(q, 34 * Math.cos(a + 2 * t), 40 * Math.sin(a + 2 * t), 12)); return NONE; }, (q) => { const m = q.boss.mark; if (q.boss.act === 'rest') q.boss.actT = 1e9; if (m && m.kind === 'slam') { n++; if (was1) fast = Math.max(fast, Math.hypot(m.s - was1.s, m.x - was1.x) / DT); was1 = { s: m.s, x: m.x }; if (A.cover.some((o) => m.s > o.s0 - 2 && m.s < o.s1 + 2 && m.x > o.x0 - 2 && m.x < o.x1 + 2) || (m.locked && inFootprint(q.boss.hull, m, 2))) bad++; } }); }
    ok('...and its mark keeps out of the cover and the hull, and is no quicker than it may be', n > 1000 && bad === 0 && fast <= CFG.WALKER_SLAM_FOLLOW + 1e-6, `${n}, ${bad} bad, ${fast.toFixed(0)} units/s`);
  }

  // The flail: all over the deck, and over it.
  const flailAt = (pair, at1, { jumpAt = null, arm = 0, dark = true, y = onDeck, power = null, secs = 3.2, each } = {}) => {
    const h = still(fallen(...pair)), b = h.boss; h.player.hull = 6; put(h, ...local(h, at1[0], at1[1], y)); if (dark) cutPower(h, 99); told1(h, 'flail', legsLeft(b)[arm]); h.swept = [];
    const ev = times(h, secs, (q) => (power ? power(q) : { ...NONE, y: jumpAt !== null && flailDue(q) < jumpAt ? 1 : 0 }), (q, t) => { if (q.boss.act === 'rest' && t > 0.1) q.boss.actT = 1e9; if (each) each(q, t); });
    return { h, b, ev, kinds: of(ev, 'hurt').map((e) => e.kind).join() };
  };
  {
    let spots = 0, caught1 = 0, cleared = 0, thrown1 = 0, odd = '';
    for (const pair of pairs) for (const arm of [0, 1]) for (const [f, r] of [[-11, -5], [-11, 5], [-9, 0], [-4, -6], [-4, 6], [-2, 0], [5, 6], [5, -6], [10, 0], [10, -4], [10, 4]]) {
      spots++; const s1 = flailAt(pair, [f, r], { arm }); if (s1.kinds === 'flail' && s1.h.player.hull === 6 - CFG.WALKER_FLAIL_DAMAGE) caught1++; if (of(s1.ev, 'thrown').length === 1) thrown1++;
      if (flailAt(pair, [f, r], { arm, jumpAt: 0.24 }).kinds === '') cleared++; else odd += ` ${f},${r}`;
    }
    ok('a leg swept across its back finds the mech nearly anywhere on it, and throws it', caught1 >= spots * 0.95 && thrown1 === caught1, `${caught1} of ${spots}`);
    ok('...and on foot it can be jumped, nearly anywhere', cleared >= spots * 0.9, `${cleared} of ${spots}:${odd}`);
    // How good the timing has to be, beside the core.
    let wide1 = 9; for (const pair of pairs) for (const r of [6, -6]) { let n = 0; for (let j = 0.04; j < 0.6; j += 0.04) if (flailAt(pair, [coreAt - 1, r], { jumpAt: j }).kinds === '') n++; wide1 = Math.min(wide1, n * 0.04); }
    for (const pair of pairs) { let n = 0; for (let j = 0.04; j < 0.6; j += 0.04) if (flailAt(pair, [coreAt - 6, 0], { jumpAt: j }).kinds === '') n++; wide1 = Math.min(wide1, n * 0.04); }
    ok('...with time to spare beside the core', wide1 >= 0.2, `${wide1.toFixed(2)} s`);
    const thrown = flailAt([0, 3], [-2, 0]); ok('...off it, what it catches', !thrown.h.player.riding || Math.hypot(thrown.h.player.s - thrown.b.s, thrown.h.player.x - thrown.b.x) > 8);
    ok('with its power on the mech climbs over it', flailAt([0, 3], [-2, 0], { dark: false, power: () => ({ ...NONE, y: flailDue(g) < 1 ? 1 : 0.3 }) }).kinds === '');
    ok('...and beside the hull it has nothing to fear of it', [[0, 14], [0, -14], [20, 0], [-20, 0]].every((at1) => { const z = flailAt([0, 3], [-2, 0], { dark: false, each: (q, t) => { if (t > 0.5) put(q, ...local(q, ...at1, STAND)); } }); return of(z.ev, 'flail').length === 1 && z.kinds === ''; }));
    // Where it goes: over the deck and the core, from beside it to beside it, flat, and no other leg in the way.
    let lowest = 99, clash = 99, inCore = 0, bent = 0, n = 0, ducked = 0;
    for (const pair of pairs) for (const arm of [0, 1]) flailAt(pair, [-2, 0], { arm, jumpAt: 0.24, each: (q) => {
      const b = q.boss, e = b.arm, c = b.core; if (!e || !e.through) return;
      bent = Math.max(bent, Math.abs(dist(e.hip, e.knee) - CFG.WALKER_THIGH), Math.abs(dist(e.knee, e.ankle) - CFG.WALKER_SHIN));
      if (e.mode !== 'flail') return;
      n++; lowest = Math.min(lowest, e.knee.y - A.floorY - DECK, e.ankle.y - A.floorY - DECK);
      const shin = [e.limbs[1]], gap = nearestOn(shin, c).gap - c.radius; if (gap < -0.2) inCore++; if (c.y < b.y + 7 - 3) ducked++;
      for (const o of legsLeft(b)) if (o !== e) clash = Math.min(clash, ...[0.2, 0.5, 0.8, 1].map((k) => nearestOn(o.limbs, { s: e.knee.s + (e.foot.s - e.knee.s) * k, x: e.knee.x + (e.foot.x - e.knee.x) * k, y: e.knee.y + (e.foot.y - e.knee.y) * k }).gap));
    } });
    ok('...the leg goes flat over the deck, through nothing: the core draws down out of its way', n > 500 && lowest > 0.5 && lowest < 4 && inCore === 0 && ducked === n && bent < 1e-6, `${lowest.toFixed(1)} over it, ${inCore} in the core, ${ducked} of ${n} ducked`);
    ok('...and clear of the other leg', clash > 0, clash.toFixed(1));
    const after1 = flailAt([0, 3], [-2, 0], { jumpAt: 0.24, secs: 4.5 });
    ok('...and goes back to where it stood', after1.b.legs.every((e) => e.gone || (e.mode === 'rest' && !e.through && e.bend === 0 && Math.abs(e.foot.y - A.floorY) < 1e-6)) && after1.b.core.duck === 0 && after1.b.mark === null);
  }

  // The sweep, from its eye: twice, each marked, ahead of it only.
  {
    const SW2 = SW + CFG.WALKER_SWEEP_TIME + CFG.WALKER_SWEEP_AGAIN;
    const sweepAt = (at1, { secs = SW2 + 1.2, input = NONE, hold = Infinity, dark = false, each } = {}) => { const h = still(fallen(0, 3)); h.player.hull = 6; const spot1 = local(h, ...at1); put(h, ...spot1); if (dark) cutPower(h, 99); told1(h, 'sweep'); h.boss.look.s = h.boss.hull.hs; h.boss.look.x = h.boss.hull.hx; let t = 0;
      const ev = times(h, secs, (q) => { t += DT; if (t < hold) put(q, ...spot1); return typeof input === 'function' ? input(q, t) : input; }, (q, t1) => { if (q.boss.act === 'rest' && t1 > 0.1) q.boss.actT = 1e9; if (each) each(q, t1); }); return { h, ev, kinds: of(ev, 'hurt').map((e) => e.kind).join() }; };
    for (const at1 of [[45, 0, STAND], [60, 20, 20], [60, -40, 34], [30, 30, STAND], [40, 10, 50]]) {
      const r = sweepAt(at1), b1 = of(r.ev, 'beam'), l1 = of(r.ev, 'beamlock');
      ok(`down, it sweeps twice, each time after a lock (${at1}), and finds the mech there`, b1.length === 2 && l1.length === 2 && b1.every((e, i) => Math.abs(e.t - l1[i].t - CFG.WALKER_SWEEP_LOCK) < 3 * DT) && r.kinds === 'beam,beam', r.kinds);
      if (at1[2] !== STAND) continue;
      const ran = sweepAt(at1, { dark: true, hold: LK + 0.25, input: (q) => { const b = q.beam; if (!b || b.state === 'aim') return NONE; const way = offSweep(b, q.player) >= 0 ? 1 : -1; return run1(q.player, -b.hx * way, b.hs * way); } });
      ok('...and there is time to run off both lines, on foot', ran.kinds === '' && of(ran.ev, 'beam').length >= 1, `${ran.kinds}, ${of(ran.ev, 'beam').length} beams`);
    }
    let least = 99, behind = 0; const r = sweepAt([50, 12, 10], { each: (q) => { const b = q.beam, h = q.boss.hull; if (!b) return; least = Math.min(least, b.y - A.floorY); if ((b.hs * h.hs + b.hx * h.hx) < Math.cos(CFG.WALKER_EYE_ARC) - 1e-6 || (b.s - h.s) * h.hs + (b.x - h.x) * h.hx < CFG.WALKER_HULL[0]) behind++; } });
    ok('...out of its eye, over the paving, and only ahead of it', least > 3 && behind === 0 && r.kinds === 'beam,beam', `${least.toFixed(1)} up, ${behind}`);
    const moved1 = sweepAt([50, 12, 10], { hold: SW + 0.5, each: (q, t) => { if (t > SW + 0.5) put(q, ...local(q, -60, 0, 10)); } });
    ok('...and not a second time at one that has got behind it', of(moved1.ev, 'beam').length === 1);
  }
  {
    // On its back the pulse catches the mech like anywhere in the open, and the leg is all there is to mind after.
    const h = still(fallen(0, 3)); put(h, ...local(h, -4, 0, onDeck)); told1(h, 'pulse'); const ev = times(h, 4.2, NONE);
    ok('a pulse puts the power out on its back too', of(ev, 'powerout').length === 1 && h.player.riding && of(ev, 'hurt').length === 0 && Math.abs(ev.at1('powerout') - CFG.WALKER_WINDUP.pulse) < 0.1);
    // One leg gone is one attack fewer; both, and nothing reaches the mech there but the pulse.
    const kinds2 = (n, at1) => { const q = fallen(0, 3); for (const e of legsLeft(q.boss).slice(0, n)) e.hp = 0; const all1 = watch(q, 40, () => { put(q, ...local(q, ...at1)); return NONE; }); return of(all1, 'windup').map((e) => e.attack); };
    const deck0 = kinds2(0, [-4, 0, onDeck]), deck1 = kinds2(1, [-4, 0, onDeck]), deck2 = kinds2(2, [-4, 0, onDeck]);
    const n1 = (list, k) => list.filter((q) => q === k).length;
    ok('each leg destroyed is one attack fewer', n1(deck0, 'flail') > n1(deck1, 'flail') - 1 && n1(deck1, 'flail') > 3 && n1(deck2, 'flail') === 0 && deck2.every((k) => k === 'pulse') && n1(kinds2(2, [30, 40, STAND]), 'slam') === 0, `${n1(deck0, 'flail')}, ${n1(deck1, 'flail')}, ${n1(deck2, 'flail')}`);
    for (const what of ['slam', 'flail']) {
      const q = still(fallen(0, 3)), b = q.boss; put(q, ...local(q, ...(what === 'slam' ? [30, 34, STAND] : [-4, 0, onDeck]))); told1(q, what); watch(q, 0.6); const e = b.arm; const was1 = b.attack; e.hp = 0; const after2 = watch(q, 0.5);
      ok(`...and one destroyed in the middle of a ${what} does not finish it`, was1 === what && e.gone && b.mark === null && !of(after2, what === 'slam' ? 'slam' : 'flail').length && of(after2, 'hurt').length === 0 && b.ai === 'down');
    }
    // What the HUD is told of them.
    let s1 = null, f1 = null, f2 = null, out1 = 'x', p1 = null, p2 = null;
    for (const at1 of [[-4, 0, onDeck], [40, 30, 20]]) { const q = still(fallen(0, 3)); put(q, ...local(q, ...at1)); told1(q, 'pulse'); watch(q, 1, () => { put(q, ...local(q, ...at1)); return NONE; }); p2 = p1; p1 = warning(q); }
    ok('the HUD is told if the mech is on its back when a pulse is coming, which is the place to be', p2 && p2.what === 'pulse' && !p2.safe && p2.on && p1 && p1.what === 'pulse' && !p1.on);
    slamOn([0, 3], [34, 34, STAND], { secs: 1.2, each: (q) => { s1 = warning(q); } });
    flailAt([0, 3], [-2, 0], { secs: 1.2, each: (q) => { f1 = warning(q); } });
    flailAt([0, 3], [-2, 0], { dark: false, secs: 1.2, power: () => ({ ...NONE, y: 0.6 }), each: (q) => { f2 = warning(q); } });
    slamOn([0, 3], [34, 34, STAND], { secs: 1.2, each: (q) => { const keep = { ...q.player }; Object.assign(q.player, { s: A.cs - 150, x: A.cx }); out1 = warning(q); Object.assign(q.player, keep); } });
    ok('the HUD is told of a leg coming down on the mech, or across at it, and when', s1 && s1.what === 'slam' && !s1.safe && Math.abs(s1.t - (CFG.WALKER_WINDUP.slam + CFG.WALKER_SLAM_TIME - 1.2)) < 0.05 && f1 && f1.what === 'flail' && !f1.safe && f1.t > CFG.WALKER_WINDUP.flail - 1.25 && f1.t < CFG.WALKER_WINDUP.flail + 0.6 - 1.2 && (!f2 || f2.safe) && out1 === null, JSON.stringify([s1, f1, f2, out1]));
  }
  // --- Staying far off (bite() in src/body.js, and its missiles) ----------------------------
  {
    const [full, worn, least] = CFG.WALKER_RANGE, at1 = (d) => bite({ s: 0, x: 0, y: 0 }, { s: d * 0.8, x: 0, y: d * 0.6, range: CFG.WALKER_RANGE });
    ok('a shot has all its force to one distance, loses it evenly, and keeps a share of it', at1(0) === 1 && at1(full) === 1 && Math.abs(at1((full + worn) / 2) - (1 + least) / 2) < 1e-9 && Math.abs(at1(worn) - least) < 1e-9 && at1(500) === at1(worn) && least > 0.2 && least < 0.5);
    ok('...against the walker, and nothing else', bite({ s: 0, x: 0, y: 0 }, { s: 500, x: 0, y: 0 }) === 1 && bout().enemies.every((e) => e.range === CFG.WALKER_RANGE) && fallen(0, 3).enemies.every((e) => e.range === CFG.WALKER_RANGE)
      && [stage, makeStage(2)].every((st) => createSim(st, { startArena: true }).enemies.every((e) => !e.range)));
    ok('all of the fight up close is well inside it', full > CFG.WALKER_SLAM_REACH[1] + 15 && full > CFG.WALKER_RING_REACH + 15 && full < A.radius);
    // The same shots at the same leg, from near and from far; then at the core.
    const barrage = (h, spot1, input, secs = 2) => { const e = h.target, hp = e.hp, hits = of(fire(h, spot1, secs, input), 'hit'); return { hits, each: (hp - e.hp) / hits.length, flash: e.flash }; };
    const legAt = (d, opts) => { const h = held(stood(opts)), [e] = h.boss.legs.slice().sort((a, b) => out(a) - out(b)), turn1 = Math.atan2(A.cx - e.x, A.cs - e.s) + 0.45; h.target = e; return [h, [e.s - A.cs + Math.cos(turn1) * d, e.x - A.cx + Math.sin(turn1) * d, 12]]; };
    const rifle = { ...NONE, auto: true }, near1 = barrage(...legAt(50), rifle), far1 = barrage(...legAt(120), rifle);
    ok('a rifle shot from far off does a third of what one from near does, and shows it', near1.hits.length > 8 && far1.hits.length > 8 && Math.abs(near1.each - 1) < 1e-9 && Math.abs(far1.each - least) < 1e-9 && near1.hits.every((e) => !e.weak) && far1.hits.every((e) => e.weak) && far1.flash === 0, `${near1.each} and ${far1.each}`);
    const heavy = (q, i) => ({ ...NONE, fire: i < 200 }), n2 = barrage(...legAt(50), heavy, 2.6), f2 = barrage(...legAt(120), heavy, 2.6);
    ok('...and so it is with a charged one', f2.hits.some((e) => e.heavy) && n2.hits.some((e) => e.heavy) && Math.abs(f2.each / n2.each - least) < 0.05, `${n2.each} and ${f2.each}`);
    const racks = { loadout: loadout({ ...baseParts(), shoulders: topMark('shoulders') }) }, lasers = (q, i) => ({ ...NONE, lasers: i === 300 }), n3 = barrage(...legAt(50, racks), lasers, 4), f3 = barrage(...legAt(120, racks), lasers, 4);
    ok('...and the lasers', n3.hits.length > 1 && f3.hits.length > 1 && n3.hits.concat(f3.hits).every((e) => e.laser) && Math.abs(f3.each / n3.each - least) < 1e-6, `${n3.each} and ${f3.each}`);
    const coreAt1 = (d) => { const h = still(fallen(0, 3)); watch(h, 1, () => { put(h, -150, 0, 20); return NONE; }); h.target = h.boss.core; return [h, local(h, coreAt, d * 0.8, 10 + d * 0.5)]; };
    const n4 = barrage(...coreAt1(50), rifle), f4 = barrage(...coreAt1(110), rifle);
    ok('...and it is so with the core', n4.hits.length > 8 && f4.hits.length > 8 && Math.abs(n4.each - 1) < 1e-9 && Math.abs(f4.each - least) < 1e-9, `${n4.each} and ${f4.each}`);

    // The missiles. Nobody sees one who does not stay far off.
    const warn = CFG.WALKER_WINDUP.salvo, loose1 = (h) => { h.boss.ai = 'walk'; h.boss.stepT = 1e9; h.boss.actT = 1e9; h.boss.salvo = null; h.player.hull = 6; return h; };
    const salvo = (h, spot1, secs, input = NONE, each, hold = Infinity) => { let t = 0; if (spot1) put(h, ...spot1); return times(h, secs, (q, i) => { if (spot1 && t < hold) put(q, ...spot1); t += DT; return typeof input === 'function' ? input(q, i) : input; }, each); };
    const flying = (h) => h.eShots.filter((sh) => sh.home), FAR = [-150, 60, 30];
    for (const [name, h] of [['on its feet', loose1(bout())], ['down', (() => { const q = still(fallen(0, 3)); q.boss.salvo = null; q.boss.aiT = 0; q.player.hull = 6; return q; })()]]) {
      const close1 = held(h); close1.boss.salvo = null;
      ok(`${name}: no missiles for a mech within range`, of(salvo(close1, local(close1, 20, 55, 20), 8), 'windup').length === 0 && h.boss.farT === 0);
      const ev = salvo(h, FAR, 14), ups = of(ev, 'windup'), waves = of(ev, 'salvo'), hits = of(ev, 'hurt');
      ok(`${name}: one that stays far off is given them, after their warning`, ups.length >= 2 && ups.every((e) => e.attack === 'salvo' && e.time === warn) && Math.abs(ups[0].t - CFG.WALKER_FAR) < 0.05 && Math.abs(waves[0].t - ups[0].t - warn) < 0.05 && waves[0].n === CFG.WALKER_SALVO, `${ups.map((e) => e.t.toFixed(1))}; ${waves.map((e) => e.t.toFixed(1))}`);
      ok('...in waves, and again for as long as it stays', Math.abs(waves[1].t - waves[0].t - CFG.WALKER_SALVO_GAP) < 0.05 && waves.length >= 4 && Math.abs(ups[1].t - waves[CFG.WALKER_SALVO_WAVES - 1].t - CFG.WALKER_SALVO_EVERY) < 0.05);
      ok('...each of which costs a mech that does nothing hull, once', hits.length >= 3 && hits.every((e) => e.kind === 'missile') && waves.slice(0, 3).every((e, i) => hits.filter((q) => q.t > e.t && q.t < e.t + 2.6).length >= 1 && hits[i].t - e.t > CFG.WALKER_SALVO_FLIGHT), `${hits.map((e) => e.t.toFixed(2))} of ${waves.map((e) => e.t.toFixed(2))}: ${hits.map((e) => e.kind)}`);
    }
    ok('threat puts more in a wave, and takes nothing off the warning', (() => { const ev = salvo(loose1(bout({ threat: 12 })), FAR, 5); return of(ev, 'salvo')[0].n === CFG.WALKER_SALVO + 12 / CFG.THREAT_BOSS_VOLLEY && of(ev, 'salvo')[0].t - of(ev, 'windup')[0].t > warn - 0.02; })());
    // The ways out of them: a dash, on foot too, or cover.
    const evade = (q) => ({ ...NONE, x: 1, dash: q.eShots.some((sh) => sh.home && sh.flight < 0.3) && q.player.dashCd <= 0 });
    for (const [name, dark] of [['a dash', false], ['a sidestep, on foot,', true]]) {
      const h = loose1(bout()); put(h, -150, 0, STAND + 1); if (dark) cutPower(h, 30); watch(h, 0.5);
      const ev = salvo(h, null, 8, evade), off1 = of(ev, 'lockbreak');
      ok(`${name} shakes off every one in the air, wave after wave`, of(ev, 'salvo').length >= 2 && of(ev, 'hurt').length === 0 && off1.some((e) => e.dash), `${of(ev, 'hurt').length} hits, ${off1.length} of ${of(ev, 'salvo').length}`);
    }
    ok('...and it is back before the next wave is there', CFG.WALKER_SALVO_GAP > CFG.DASH_COOLDOWN + 0.2);
    let kept = 0, of1 = 0;
    for (const o of A.cover.filter((q) => q.name !== 'plinth')) for (const down1 of [false, true]) {
      const h = down1 ? still(fallen(0, 3)) : loose1(bout()), b = h.boss; if (down1) { b.salvo = null; b.aiT = 0; h.player.hull = 6; }
      const cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2, ds = cs - b.s, dx = cx - b.x, d = Math.hypot(ds, dx), along = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d))) + R + 1.5;
      const at2 = [cs + ds / d * along - A.cs, cx + dx / d * along - A.cx, STAND];
      if (Math.hypot(at2[0], at2[1]) > A.radius - 2 || Math.hypot(cs + ds / d * along - b.s, cx + dx / d * along - b.x) < full + 20) continue;
      const ev = salvo(h, at2, 8); of1++; if (of(ev, 'salvo').length >= 2 && of(ev, 'hurt').length === 0 && of(ev, 'lockbreak').some((e) => !e.dash)) kept++;
    }
    ok('close behind cover they lose the mech', kept === of1 && of1 >= 5, `${kept} of ${of1}`);
    // They fly where they can, and go when the walker is in no state to send them.
    { let bad = 0, most = 0; const h = loose1(bout({ threat: 12 })); h.player.hull = 1e9;
      salvo(h, null, 40, (q, i) => ({ ...NONE, x: Math.sin(i / 200), y: Math.sin(i / 90), throttle: -1 }), (q) => { most = Math.max(most, flying(q).length); for (const sh of q.eShots) if (![sh.s, sh.x, sh.y].every(Number.isFinite) || (sh.home && (sh.y < A.floorY || sh.y > A.topY))) bad++; });
      ok('they stay over the paving and under the roof', bad === 0 && most >= CFG.WALKER_SALVO, `${bad}, ${most} at once`); }
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + warn * 0.6); const was1 = !!h.boss.salvo; h.boss.legs[0].hp = 0; const ev = salvo(h, FAR, CFG.WALKER_STAGGER);
      const back = salvo(h, FAR, 6); ok('a leg lost calls them off, and it starts over once it is steady', was1 && of(ev, 'salvo').length === 0 && of(ev, 'windup').length === 0 && of(back, 'windup').find((e) => e.attack === 'salvo').t > CFG.WALKER_FAR - 0.05, JSON.stringify([was1, of(ev, 'windup').length, of(back, 'windup').map((e) => [e.attack, e.t])])); }
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + 0.3); const ev = salvo(h, local(h, 20, 50, 20), 8); ok('once announced they come, though the mech has closed in; and no more after', of(ev, 'salvo').length === CFG.WALKER_SALVO_WAVES && of(ev, 'windup').length === 0); }
    ok('they wait until it has come in from the gate', (() => { const h = bout(), ev = salvo(h, FAR, CFG.WALKER_INTRO + CFG.WALKER_FAR + warn + 0.5); return of(ev, 'salvo').length === 1 && of(ev, 'salvo')[0].t > CFG.WALKER_INTRO + CFG.WALKER_FAR + warn - 0.1; })());
    // What the HUD is told.
    { const h = loose1(bout()); salvo(h, FAR, CFG.WALKER_FAR + warn / 2); const a1 = warning(h); salvo(h, FAR, warn / 2 + 0.5); const b1 = warning(h); h.eShots.length = 0; h.boss.salvo = null; const c1 = warning(h);
      ok('the HUD is told that they are coming, then that they are in the air, and when', a1 && a1.what === 'salvo' && Math.abs(a1.t - warn / 2) < 0.05 && !a1.safe && b1 && b1.what === 'missiles' && b1.t > 1 && b1.t < 2.2 && !b1.safe && c1 === null, JSON.stringify([a1, b1, c1])); }
  }
  // Flailing about on and round it, the power going and coming: never in it, or lost.
  for (const seed of [1, 2, 3]) {
    let a = seed * 7919; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    const h = fallen(...pairs[seed], { seed, loadout: loadout({ ...baseParts(), blade: 1 }) }), b = h.boss, q = h.player; b.core.hp = b.core.maxHp = 1e9; for (const e of legsLeft(b)) e.hp = e.maxHp = 1e9;
    let held = { ...NONE }, lost = 0, inside = 0, longest = 0, rode = 0;
    for (let i = 0; i < Math.round(80 / DT) && h.state === 'play'; i++) {
      if (i % 300 === 0) put(h, ...local(h, r() * 20 - 10, r() * 10 - 5, 18));
      if (i % 30 === 0) held = { ...NONE, x: r() * 2 - 1, y: r() * 2 - 1.5, throttle: r() * 2 - 0.9, dash: r() > 0.8, auto: true, autoBlade: true, lock: r() > 0.8 };
      if (i % 600 === 0 && r() > 0.5) cutPower(h, r() * 6);
      step(h, held, DT); h.events.length = 0; if (q.riding) rode++;
      if (![q.s, q.x, q.y, q.vs, q.vx, q.vy, b.turned].every(Number.isFinite) || out(q) > A.radius - R + EPS || q.y < A.floorY + STAND - EPS || q.y > A.topY - R + EPS) lost++;
      inside = deep(b.hull, q) > 0 ? inside + 1 : 0; longest = Math.max(longest, inside);
    }
    ok(`flailing about on its back (seed ${seed}) the mech stays out of the hull and in the plaza`, lost === 0 && longest * DT < 0.4 && rode * DT > 5, `${lost} steps outside, ${(longest * DT).toFixed(2)} s in the hull, ${(rode * DT).toFixed(0)} s on it`);
  }

  // --- The pilots bring it down: at no threat and at full, whatever the seed
  const fly = (pl, opts = {}) => { const h = createSim(yard, { startArena: true, ...opts }); h.seen = []; for (let i = 0; i < Math.round(200 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); for (const e of h.events) if (e.type === 'walkerdown') h.fell = h.t; else if (e.type === 'powerout' || e.type === 'jump' || e.type === 'thrown' || e.type === 'windup') h.seen.push(e); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const seeds = [1, 2, 3, 4, 5], won = (h) => h.state === 'clear' && h.kills >= 3;       // two legs, and the core
  const runs = seeds.map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the walker down', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => h.t)).size === runs.length);
  for (const level of [0, 6, 12]) for (const reaction of [0.25, 0.4]) {
    const slowly = seeds.slice(0, 4).map((seed) => fly(slowPilot(reaction), { seed, threat: level }));
    ok(`threat ${level}: ...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const strong = seeds.map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  // That one lands on its back and cuts at the core. One that keeps its distance
  // and shoots wins too, and takes a good deal longer about it.
  const since = (hs) => hs.reduce((n, h) => n + h.t - h.fell, 0) / hs.length;
  ok('...on its back, over the legs that come across', runs.concat(strong).every((h) => of(h.seen, 'windup').filter((e) => e.attack === 'flail').length >= 2) && runs.concat(strong).reduce((n, h) => n + of(h.seen, 'thrown').length, 0) <= 8);
  for (const level of [0, 6, 12]) for (const reaction of [0.25, 0.4]) {
    const aloof = seeds.slice(0, 4).map((seed) => fly(slowPilot(reaction, true), { seed, threat: level }));
    ok(`threat ${level}: the core can be brought down from a distance (${reaction} s)`, aloof.every(won), told(aloof));
    if (level !== 6) ok('...more slowly than from its back', since(aloof) > 1.8 * since(level ? strong : runs), `${since(aloof).toFixed(0)} s against ${since(level ? strong : runs).toFixed(0)}`);
  }
  // There is no place to stand and shoot: not in the air, not on the paving, not under it.
  const lazy = { air: (h) => ({ ...NONE, auto: true }), paving: (h) => ({ ...NONE, auto: true, y: h.player.grounded ? 0 : -1 }),
    'under the hull': (h) => { const q = h.player, b = h.boss; if (!b) return NONE; const ds = b.s - q.s, dx = b.x - q.x, d = Math.max(1, Math.hypot(ds, dx)), k1 = Math.min(1, d / 10); return { ...NONE, auto: true, throttle: (ds * q.face.s + dx * q.face.x) / d * k1, x: (dx * q.face.s - ds * q.face.x) / d * k1, y: clamp((A.floorY + 12 - q.y) / 3, -1, 1) }; } };
  for (const [where, pl] of Object.entries(lazy)) { const hs = seeds.slice(0, 3).map((seed) => fly(pl, { seed })); ok(`a mech that only keeps its place (${where}) is lost`, hs.every((h) => h.state === 'dead'), told(hs)); }
  // Nor is staying far off a way through it: someone who keeps circling, one way
  // and then the other, is lost there, and who dashes from the missiles as well
  // gets nowhere. Nearer, the same flying does not take long.
  const roam = (far, dashes) => (h) => {
    const q = h.player, m = h.target || h.boss; if (!m) return NONE;
    return { ...NONE, auto: true, throttle: clamp((Math.hypot(m.s - q.s, m.x - q.x) - far) / 12, -1, 1), x: Math.floor(h.t / 1.2) % 2 ? -1 : 1, y: clamp((A.floorY + 28 - q.y) / 4, -1, 1), dash: dashes && q.dashCd <= 0 && h.eShots.some((sh) => sh.home && sh.flight < 0.25) };
  };
  for (const level of [0, 8]) {
    const hs = seeds.slice(0, 4).map((seed) => fly(roam(110, false), { seed, threat: level }));
    ok(`threat ${level}: a mech that stays far off and only weaves is lost before it is down`, hs.every((h) => h.state === 'dead' && h.boss.ai !== 'down'), told(hs));
    const long = (far) => seeds.slice(0, 4).map((seed) => { const h = createSim(yard, { startArena: true, seed, threat: level }); h.player.hull = h.player.maxHull = 1000; for (let i = 0; i < 400 / DT && !(h.boss && h.boss.core); i++) { step(h, roam(far, true)(h), DT); h.events.length = 0; } return { t: h.t, lost: 1000 - h.player.hull }; });
    const sum = (rs, k) => rs.reduce((n, q) => n + q[k], 0) / rs.length, far1 = long(110), near1 = long(60);
    ok(`threat ${level}: ...and one that dashes too is far longer about it, and loses more`, sum(far1, 't') > 2 * sum(near1, 't') && sum(far1, 'lost') > 1.5 * sum(near1, 'lost'), `${sum(far1, 't').toFixed(0)} s and ${sum(far1, 'lost').toFixed(1)} hull, against ${sum(near1, 't').toFixed(0)} s and ${sum(near1, 'lost').toFixed(1)}`);
  }
  // Nor when it is down, though the mech has all its hull again.
  const hold1 = (f, r, y) => (h) => { const q = h.player, w1 = h.boss, H = w1.hull, s = w1.s + H.hs * f - H.hx * r - q.s, x = w1.x + H.hx * f + H.hs * r - q.x, d = Math.max(5, Math.hypot(s, x)); return { ...NONE, auto: true, throttle: (s * q.face.s + x * q.face.x) / d, x: (x * q.face.s - s * q.face.x) / d, y: clamp((A.floorY + y - q.y) / 2, -1, 1) }; };
  const idle = { 'hanging in the air': () => ({ ...NONE, auto: true }), 'on the paving beside it': hold1(0, 40, STAND), 'against its flank': hold1(0, 12, STAND), 'in front of it': hold1(60, 0, 34), 'right above it': hold1(0, 0, 40), 'at the end of its back': hold1(-11, 0, 12), 'at a corner of its back': hold1(9, 5, 12) };
  for (const [where, pl] of Object.entries(idle)) {
    const hs = seeds.slice(0, 3).map((seed) => { const first = slowPilot(0.25); let full = false; return fly((h) => { if (!h.boss || !h.boss.core) return first(h); if (!full) { full = true; h.player.hull = h.player.maxHull; } return pl(h); }, { seed }); });
    ok(`...nor is there one once it is down (${where})`, hs.every((h) => h.state === 'dead'), told(hs));
  }
  // Caught by every pulse, by taking no notice of it: on foot for five seconds
  // each time, and it is still won. One that runs in at the leg as well, and
  // cuts, wins it sooner.
  const heedless = (pl) => (h) => { const q = h.pulse; h.pulse = null; const i = pl(h); h.pulse = q; return i; };
  const brawler = (pl) => (h) => {
    const i = heedless(pl)(h), q = h.player, m = h.target;
    if (q.power || !m) return i;
    const marked = h.boss.legs.some((e) => !e.gone && e.swing >= 0 && Math.hypot(q.s - e.to.s, q.x - e.to.x) < CFG.WALKER_STAMP + 3);
    i.autoBlade = true;
    if (!marked && !i.dash) { i.throttle = clamp((Math.hypot(m.s - q.s, m.x - q.x) - 9) / 3, -1, 1); i.x = 0; }
    return i;
  };
  for (const level of [0, 8]) {
    const caught = seeds.map((seed) => fly(heedless(slowPilot(0.3)), { seed, threat: level })), close = seeds.map((seed) => fly(brawler(slowPilot(0.3)), { seed, threat: level }));
    const outs = (hs) => hs.reduce((n, h) => n + of(h.seen, 'powerout').length, 0);
    ok(`threat ${level}: caught by the pulse again and again, it is survived on foot`, caught.every(won) && outs(caught) >= 6, `${outs(caught)} times: ${told(caught)}`);
    ok(`threat ${level}: ...and beside a leg, with the blade`, close.every(won) && outs(close) >= 6 && of(close.flatMap((h) => h.seen), 'jump').length > 3, `${outs(close)} times: ${told(close)}`);
    const mean = (hs) => hs.reduce((n, h) => n + h.fell, 0) / hs.length;
    ok(`threat ${level}: ...which brings it down sooner than running about`, mean(close) < mean(caught), `${mean(close).toFixed(1)} against ${mean(caught).toFixed(1)}`);
  }
  const one = fly(pilot, { seed: 9, threat: 8 }), two = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === two.t && one.score === two.score && one.state === 'clear');
  const beaten = payout(one);
  ok('(what it would pay counts the legs, and the core)', one.salvage === (one.kills - 1) * CFG.SALVAGE.leg + CFG.SALVAGE.core && beaten.clear);
  console.log(`the walker against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}

// --- The storm, and the engine (src/loco.js) -----------------------------------------
// Like the plaza, the storm is tried in stage 1's place as practice. It and the
// engine are twice the size they were first built, as the train is.
{
  const yard = makeStage(1, { arena: 'storm' }), A = yard.arena;
  const [HF, HR, HU] = CFG.LOCO_HULL, EPS = 1e-6;
  const bout = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  // Holds the mech at a place on the engine's own terms: forward, to the right
  // and up from its middle.
  const at = (g, f, r, u) => { const h = g.boss.hull; return { s: h.s + h.hs * f - h.hx * r, x: h.x + h.hx * f + h.hs * r, y: h.y + u }; };
  const put = (g, q) => Object.assign(g.player, q, { vs: 0, vx: 0, vy: 0 });
  // No wing for now: the hood open, and the window going on.
  const bare = (g) => { const b = g.boss; b.state = 'window'; b.stateT = 1e9; b.hood = 1; b.gun.proof = false; return b; };

  ok('the storm is a drum with the engine in it, as practice', yard.trial === 'arena' && A.shape === 'drum' && A.look === 'storm' && A.boss === 'loco' && A.sand);
  ok('stage 5 leads to it, and no other', STAGE_NAMES.every((_, i) => (makeStage(i + 1).arena.look === 'storm') === (i === 4)));
  const back = A.cs + CFG.LOCO_AT - HF;
  ok('the train is in a line behind the engine, each car on the sand', A.train.length >= 4 && A.train.every((c, i) => c.s1 < (i ? A.train[i - 1].s0 : back) && c.y0 === A.floorY && c.y1 > c.y0 && c.hx > 0));
  ok('...and its cover is those cars of it inside the drum, low enough to stand on', A.cover.length === A.train.filter((c) => c.s1 > A.cs - A.radius).length && A.cover.length >= 3
    && A.cover.every((o) => A.train[o.car].s0 === o.s0 && A.train[o.car].y1 === o.y1 && o.y1 + CFG.ARENA_STAND < A.topY));

  // --- As it stands
  let g = bout(), b = g.boss, p = g.player;
  ok('the engine is one boss, and what can be hurt is its gun', b.kind === 'loco' && b.core === b.gun && b.parts.length === 1 && g.enemies.length === 1 && g.enemies[0] === b.gun && g.target === b.gun && b.wreck);
  ok('it is about 160 long, 28 wide and 32 high, standing on the sand: twice the size it was first built, as the train is', Math.abs(b.hull.y - HU - A.floorY) < EPS && 2 * HF === 160 && 2 * HR === 28 && 2 * HU === 32);
  ok('its gun starts under the hood, and can be locked but not hurt', b.gun.proof && b.hood === 0 && !harm(g, b.gun, 50) && b.gun.hp === b.gun.maxHp);
  let all = watch(g, CFG.LOCO_INTRO - 0.1);
  ok('it waits while the mech comes in', b.state === 'intro' && !of(all, 'gunaim').length && !of(all, 'klaxon').length);
  // The engine's scene (story.js, engine-meet) is shown 0.7 of a second after the first klaxon.
  all = all.concat(watch(g, 0.1 + 0.8));
  ok('...then the first wing\'s klaxon, and two drones are off the racks before anything of the engine\'s has fired or aimed',
    of(all, 'klaxon').length === 1 && of(all, 'klaxon')[0].first && of(all, 'droneout').length >= 2 && !['gunaim', 'rakeaim', 'efire', 'gunfire'].some((t) => of(all, t).length));

  // --- The sand is not ground; the train and the engine's back are
  g = bout(); put(g, { s: A.cs - 60, x: A.cx + 70, y: A.floorY + 1 });
  let low = Infinity, landed = false;
  watch(g, 2, { ...NONE, y: -1 }, (q) => { low = Math.min(low, q.player.y); landed = landed || q.player.grounded; });
  ok('the mech will not come down onto the sand: it holds over it', !landed && Math.abs(low - A.floorY - CFG.SAND_HOVER) < 0.01, `${(low - A.floorY).toFixed(2)} over it`);
  const box = A.cover.find((o) => o.name === 'box');
  g = bout(); put(g, { s: (box.s0 + box.s1) / 2, x: A.cx, y: box.y1 + 5 }); watch(g, 1.5, { ...NONE, y: -1 });
  ok('...but on a car\'s roof it lands, and stands', g.player.grounded && Math.abs(g.player.groundY - box.y1) < EPS);
  g = bout(); put(g, at(g, -20, 0, HU + 5)); watch(g, 1.5, { ...NONE, y: -1 });
  ok('...and on the engine\'s back', g.player.grounded && Math.abs(g.player.y - (g.boss.hull.y + HU + CFG.ARENA_STAND)) < 0.05);

  // --- The gun's reach, and its line
  g = bout(); b = bare(g); put(g, at(g, 24, 0, HU + 12));
  all = watch(g, 4, NONE, (q) => q.boss && q.player.s === q.player.s);
  ok('the gun cannot be brought down onto its own back', !of(all, 'gunaim').length);
  g = bout(); b = bare(g); put(g, at(g, 0, HR + 4, -HU + CFG.SAND_HOVER));
  all = watch(g, 4);
  ok('...nor onto a mech low beside the hull', !of(all, 'gunaim').length);
  g = bout(); b = bare(g); put(g, { s: A.cs + 120, x: A.cx + 40, y: A.floorY + 30 });
  let line = null;
  all = watch(g, 3, NONE, (q) => { line = line || q.lines.find((L) => L.gun); });
  const fired = of(all, 'gunfire')[0];
  ok('out in front, a line comes, locks and is fired down', line && of(all, 'gunlock').length && fired && of(all, 'hurt').length === 1);
  ok('...the line ending a little past the mech', fired && Math.abs(fired.len - (Math.hypot(A.cs + 120 - fired.s, A.cx + 40 - fired.x, A.floorY + 30 - fired.y) + CFG.LOCO_PAST)) < 1, fired && fired.len.toFixed(1));
  g = bout(); b = bare(g); put(g, { s: A.cs + 120, x: A.cx + 40, y: A.floorY + 30 });
  let ring = 0;
  all = watch(g, 4, (q) => ({ ...NONE, x: 1, y: clamp((A.floorY + 30 - q.player.y) / 3, -1, 1) }), (q) => { if (q.events.some((e) => e.type === 'shellburst')) ring = q.eShots.filter((sh) => !sh.kind && sh.vy === 0 && sh.life > CFG.LOCO_RING_LIFE - 1.5 * DT).length; });
  ok('...and a shell that misses bursts into a flat ring where its line ends', of(all, 'shellburst').length && ring === CFG.LOCO_RING && !of(all, 'hurt').length);
  // Low behind the engine, beside its train, its own bulk is between: the gun waits.
  g = bout(); b = bare(g); put(g, { s: (box.s0 + box.s1) / 2, x: A.cx + box.x1 + 1.5, y: A.floorY + CFG.SAND_HOVER });
  ok('low behind the engine, beside its train, the gun waits: its own bulk is between', !of(watch(g, 4), 'gunaim').length);
  // A car stops a drone's shot: one over the far side of the train does not fire.
  g = bout(); b = g.boss;
  until(g, (q) => q.boss.state === 'shut');
  const pin = (side) => (q) => { put(q, { s: (box.s0 + box.s1) / 2, x: A.cx + box.x1 + 1.5, y: A.floorY + CFG.SAND_HOVER }); q.boss.drones.forEach((e, i) => Object.assign(e, { s: q.player.s - 10 + 7 * i, x: A.cx + side * 30, y: A.floorY + CFG.LOCO_DRONE_HIGH, bs: 0, bx: 0, by: 0 })); };
  const hid = of(watch(g, 3, NONE, pin(-1)), 'efire').length, seen = of(watch(g, 3, NONE, pin(1)), 'efire').length;
  ok('a car between stops the drones\' shots: they hold them', hid === 0 && seen >= 3, `${hid} against ${seen}`);

  // --- The wings, the hood and the window, through the whole fight
  g = bout({ seed: 2 }); b = g.boss;
  const fight = { shutOk: true, openOk: true, kept: true, wings: [], opened: [], lastDown: null, late: 0, bare: 0, ended: null };
  let hp = b.gun.hp;
  all = watch(g, 240, pilot, (q) => {
    const L = q.boss || q.leaving, up = L.drones.filter((e) => q.enemies.includes(e)).length;
    if ((up || L.state === 'launch') && (!L.gun.proof || L.state === 'window')) fight.shutOk = false;
    if (L.state === 'window' && L.hood >= 1 && L.gun.proof && q.boss) fight.openOk = false;
    if (L.gun.hp > hp + EPS) fight.kept = false;
    if (L.gun.hp < hp - EPS && L.gun.proof) fight.bare++;
    hp = L.gun.hp;
    for (const e of q.events) {
      if (e.type === 'klaxon') fight.wings.push(e.n);
      if (e.type === 'hoodopen') fight.opened.push(q.t);
      if (e.type === 'bossdown') fight.ended = { t: q.t, hp: L.gun.hp };
    }
  });
  ok('wings of four, then six, then eight', fight.wings.length >= 4 && fight.wings.slice(0, 4).join() === '4,6,8,8', fight.wings.join());
  ok('the hood is shut while any drone is up, or a wing is going up', fight.shutOk);
  ok('...and open when the last is down: then, and only then, the gun is hurt', fight.openOk && fight.bare === 0 && fight.opened.length >= 3);
  ok('the gun keeps the damage it has taken', fight.kept);
  ok('the fight ends only with the gun', fight.ended && fight.ended.hp <= 0 && of(all, 'kill').filter((e) => e.enemy === 'flyer').length >= 4 + 6 + 8);
  ok('it takes the rifle about four windows', fight.opened.length >= 3 && fight.opened.length <= 5, `${fight.opened.length}`);
  ok('it uncouples once, on the way', of(all, 'uncouple').length === 1);
  ok('the engine goes up with its gun, a wreck', of(all, 'enginegoes').length === 1 && g.leaving && g.leaving.kind === 'loco' && g.state === 'clear');

  // --- Each drone is a part, joining as it leaves
  g = bout(); b = g.boss;
  until(g, (q) => q.boss.state === 'shut');
  const wing = b.drones.slice();
  ok('each drone of a wing is a part, an enemy of its own, that can be locked', wing.length === 4 && wing.every((e) => b.parts.includes(e) && g.enemies.includes(e) && e.name && e.hp === CFG.LOCO_DRONE_HP && e.type === 'flyer'));
  ok('...and the lock goes to the nearest', wing.includes(g.target) && wing.every((e) => Math.hypot(e.s - g.player.s, e.x - g.player.x, e.y - g.player.y) >= Math.hypot(g.target.s - g.player.s, g.target.x - g.player.x, g.target.y - g.player.y) - EPS));
  ok('...and moves on by itself as each is shot down', (() => { const first = g.target; first.hp = 0; watch(g, DT); return g.target && g.target !== first && wing.includes(g.target); })());
  // They keep their distance, out of the cars and the engine, and never fire more than two a second between them.
  g = bout({ seed: 5 }); b = g.boss; p = g.player;
  until(g, (q) => q.boss.state === 'shut');
  let shots = [], far = [], high = Infinity, turn = 0;
  // The mech going round the drum, quickly.
  const lap = (q) => { turn += 0.2 * DT; const r = 160, v = 0.2 * r; Object.assign(q.player, { s: A.cs + Math.cos(turn) * r, x: A.cx + Math.sin(turn) * r, y: A.floorY + 50, vs: -Math.sin(turn) * v, vx: Math.cos(turn) * v, vy: 0 }); return NONE; };
  watch(g, 6, lap, (q) => {
    for (const e of q.events) if (e.type === 'efire') shots.push(q.t);
    for (const e of q.boss.drones) if (e.state === 'fly') { if (e.t > 3) far.push(Math.hypot(e.s - q.player.s, e.x - q.player.x)); high = Math.min(high, e.y - A.floorY); }
  });
  const mean = far.reduce((n, d) => n + d, 0) / far.length;
  ok('the wing keeps 30 to 50 off the mech, and over everything on the train', far.length && mean > CFG.LOCO_DRONE_RANGE[0] - 5 && mean < CFG.LOCO_DRONE_RANGE[1] + 5 && high >= CFG.LOCO_DRONE_HIGH - EPS, `${mean.toFixed(1)} away, ${high.toFixed(1)} up`);
  ok('...and fires one shot at a time, no more than one every LOCO_DRONE_EVERY', shots.length >= 4 && shots.every((t, i) => !i || t - shots[i - 1] >= CFG.LOCO_DRONE_EVERY * g.pace - EPS), `${shots.length}`);

  // --- The lasers' locks gather on the drones near the line to the one locked
  g = bout(); b = g.boss; p = g.player;
  until(g, (q) => q.boss.state === 'shut');
  put(g, { s: A.cs - 60, x: A.cx + 80, y: A.floorY + 40 });
  p.locks.length = 0; p.lockT = 0;
  const aim = (e, turn, d) => { const ys = 0; Object.assign(e, { s: p.s + Math.cos(turn) * d, x: p.x + Math.sin(turn) * d, y: p.y + ys, vs: 0, vx: 0, vy: 0 }); };
  const hold = (q) => { const [e0, e1, e2, e3] = q.boss.drones; aim(e0, 0, 40); aim(e1, 0.2, 50); aim(e2, 0.8, 40); aim(e3, Math.PI, 40); q.target = e0; };
  hold(g);
  watch(g, 3, NONE, hold);
  const [d0, d1, d2, d3] = b.drones;
  ok('the lasers\' locks gather on drones near the line to the one locked...', locksOn(p, d0) > 0 && locksOn(p, d1) > 0);
  ok('...and not on those well off it', locksOn(p, d2) === 0 && locksOn(p, d3) === 0 && !p.locks.includes(b.gun));

  // --- Blind, it fires at where the mech was: a mech that keeps moving is not hit, one that stands is
  for (const seed of [1, 2, 3]) {
    g = createSim(yard, { startArena: true, seed }); b = bare(g); p = g.player; p.hull = p.maxHull = 1e9;
    put(g, { s: A.cs + 160, x: A.cx - 80, y: A.floorY + 52 });
    all = watch(g, 9, (q) => ({ ...NONE, auto: true, x: 1, y: clamp((A.floorY + 52 - q.player.y) / 3, -1, 1) }));
    ok(`blind, the gun's shells do not hit a mech that keeps moving (seed ${seed})`, !of(all, 'hurt').filter((e) => e.kind !== 'rake').length && of(all, 'gunfire').length >= 2);
    g = createSim(yard, { startArena: true, seed }); b = bare(g); p = g.player; p.hull = p.maxHull = 1e9;
    put(g, { s: A.cs + 160, x: A.cx - 80, y: A.floorY + 52 });
    all = watch(g, 9, { ...NONE, auto: true });
    ok(`...and does hit one that stands to pour fire in (seed ${seed})`, of(all, 'hurt').length >= 1);
  }

  // --- The rake: every third turn, a stream swung all the way round, at the mech's height
  {
    const raked = (seen) => of(seen, 'hurt').filter((e) => e.kind === 'rake').length;
    // Going round the gun, out in front, at one height; or climbing off the sheet once it stands.
    const round = (h, climb = 0) => { let turn = 0.6; return (q) => {
      turn += 0.3 * DT;
      const gun = q.boss.gun, r = 110, v = 0.3 * r, up = q.boss.rake && q.boss.rake.state !== 'aim' ? climb : 0;
      Object.assign(q.player, { s: gun.s + Math.cos(turn) * r, x: gun.x + Math.sin(turn) * r, y: A.floorY + h + up, vs: -Math.sin(turn) * v, vx: Math.cos(turn) * v, vy: 0 });
      return NONE;
    }; };
    g = bout({ seed: 4 }); b = bare(g);
    const turns = [], ways = [];
    all = watch(g, 24, round(50), (q) => { for (const e of q.events) { if (e.type === 'gunaim' || e.type === 'rakeaim') turns.push(e.type === 'rakeaim' ? 'rake' : 'shell'); if (e.type === 'rake') ways.push(e.way); } });
    ok('every third turn of the gun is a rake, each the other way round from the last', turns.length >= 6 && turns.every((t, i) => (t === 'rake') === ((i + 1) % CFG.LOCO_RAKE_EVERY === 0))
      && ways.length >= 2 && ways.every((w, i) => !i || w === -ways[i - 1]), `${turns.join()} ${ways.join()}`);
    ok('...and going round does not get out of it: it costs a mech that keeps its height once a time round', raked(all) === ways.length && ways.length >= 2, `${raked(all)} of ${ways.length}`);
    g = bout({ seed: 4 }); b = bare(g);
    all = watch(g, 24, round(50, 8));
    ok('...but one that climbs off its sheet once it stands is not caught', of(all, 'rake').length >= 2 && raked(all) === 0, `${raked(all)} of ${of(all, 'rake').length}`);
    g = bout({ seed: 4 }); b = bare(g);
    all = watch(g, 24, round(50, -8));
    ok('...nor one that dives under it', of(all, 'rake').length >= 2 && raked(all) === 0, `${raked(all)} of ${of(all, 'rake').length}`);
    // Behind the box car, in line with the train: the gun can be turned on it, but the car stops the stream.
    g = bout({ seed: 4 }); b = bare(g);
    const behind = { s: box.s0 - 3, x: A.cx, y: A.floorY + 14 };
    all = watch(g, 24, (q) => { put(q, behind); return NONE; });
    ok('...nor one with a car between', of(all, 'rake').length >= 2 && raked(all) === 0 && gunBears(b, behind), `${raked(all)} of ${of(all, 'rake').length}`);
    // The HUD's box: the sheet marked, and the mech on it or off it.
    g = bout({ seed: 4 }); b = bare(g);
    let onIt = null, offIt = null;
    watch(g, 24, round(50, 8), (q) => {
      const r = q.boss.rake, w = locoWarning(q);
      if (r && r.state === 'aim' && w && w.what === 'rake' && !onIt) onIt = w;
      if (r && r.state === 'fire' && w && w.what === 'rake' && !offIt) offIt = w;
    });
    ok('...and the HUD\'s box says it is coming, and when the mech is off it', onIt && !onIt.safe && onIt.t > 0 && offIt && offIt.safe);
    // Second phase: it comes round twice, aimed again, the other way.
    g = bout({ seed: 4 }); b = bare(g); b.phase = 2;
    const twice = [];
    watch(g, 16, round(50), (q) => { for (const e of q.events) if (e.type === 'rake') twice.push({ t: q.t, way: e.way }); });
    const gap = CFG.LOCO_RAKE_AIM + CFG.LOCO_RAKE_LOCK + 2 * Math.PI / CFG.LOCO_RAKE_TURN;
    ok('in the second phase it rakes twice, aimed again and the other way round', twice.length >= 2 && Math.abs(twice[1].t - twice[0].t - gap) < 0.1 && twice[1].way === -twice[0].way, twice.map((q) => `${q.t.toFixed(2)} ${q.way}`).join(', '));
  }

  // --- The vents: inside its reach for long, the strip the mech is in is marked and scalded
  const ventsOn = (f, r, u, then) => {
    const q = bout(); bare(q); put(q, at(q, f, r, u));
    const seen = watch(q, CFG.LOCO_VENT_AFTER + CFG.LOCO_VENT_WARN + CFG.LOCO_VENT_TIME + 1, (h) => { if (then && h.boss.vent && h.boss.vent.state === 'mark' && h.boss.vent.k > 0.5) put(h, then(h)); return NONE; });
    return seen;
  };
  const scalds = (seen) => of(seen, 'hurt').filter((e) => e.kind === 'vent').length;
  all = ventsOn(8, 0, HU + CFG.ARENA_STAND + 0.5);
  ok('on the engine\'s back by the turret, its back is marked and scalded', of(all, 'ventmark').length === 1 && of(all, 'ventmark')[0].side === 0 && scalds(all) === 1);
  all = ventsOn(0, HR + 4, -HU + CFG.SAND_HOVER);
  ok('...low beside it, its flank', of(all, 'ventmark').length === 1 && of(all, 'ventmark')[0].side === 1 && scalds(all) === 1);
  all = ventsOn(0, -HR - 4, -HU + CFG.SAND_HOVER, (h) => at(h, 0, HR + 4, -HU + CFG.SAND_HOVER));
  ok('...and across to the other side, it is not caught', of(all, 'ventmark').length >= 1 && of(all, 'ventmark')[0].side === -1 && scalds(all) === 0);
  all = ventsOn(8, 0, HU + CFG.ARENA_STAND + 0.5, (h) => ({ s: h.player.s, x: h.player.x + 50, y: A.floorY + 20 }));
  ok('...nor off the engine', of(all, 'ventmark').length === 1 && scalds(all) === 0);
  g = bout(); bare(g); put(g, { s: A.cs - 160, x: A.cx + 120, y: A.floorY + 50 });
  ok('out in the open there are no vents', !of(watch(g, 6), 'ventmark').length);

  // --- Its second phase: it sheds its train, and leaves a repair on its back
  g = bout(); b = bare(g); p = g.player;
  const tender = A.cover.find((o) => o.name === 'tender');
  put(g, { s: (tender.s0 + tender.s1) / 2, x: A.cx, y: tender.y1 + CFG.ARENA_STAND });
  watch(g, 0.3);
  const from = p.s;
  b.gun.hp = b.gun.maxHp / 2;
  all = watch(g, 1);
  const repair = g.pickups.find((k) => k.kind === 'repair');
  ok('at half the gun, between shells, it uncouples', of(all, 'uncouple').length === 1 && b.phase === 2);
  ok('...and the car under the mech takes it along', p.grounded && p.s < from - 1 && g.arenaObstacles.some((o) => o.car === tender.car && Math.abs(p.groundY - o.y1) < EPS), `${(from - p.s).toFixed(1)} back`);
  ok('...leaving a repair on its back', repair && inFootprint(b.hull, repair) && repair.y > b.hull.y + HU);
  put(g, { s: A.cs + 120, x: A.cx + 180, y: A.floorY + 60 });
  watch(g, 15);
  ok('the cars drop back out of the drum, and there is no cover left', g.arenaObstacles.length === 0 && b.shed > A.radius);
  ok('...but the repair is still there on its back', g.pickups.includes(repair) && Math.abs(repair.y - (b.hull.y + HU + 2)) < 0.05);
  g = bout(); b = bare(g); b.phase = 2; put(g, { s: A.cs + 180, x: A.cx + 60, y: A.floorY + 50 });
  const times = [];
  watch(g, 5, NONE, (q) => { for (const e of q.events) if (e.type === 'gunfire') times.push(q.t); });
  ok('...the gun fires two lines a turn, the second a little behind the first', times.length >= 2 && Math.abs(times[1] - times[0] - CFG.LOCO_TWICE) < 2 * DT, times.map((t) => t.toFixed(2)).join());

  // --- The end: the wreck stops, the mech flies off by itself, and only then is the stage clear
  g = bout(); b = bare(g); p = g.player; put(g, { s: A.cs + 180, x: A.cx + 60, y: A.floorY + 50 });
  b.gun.hp = 1; watch(g, 0.1); g.boss.gun.hp = 0;
  let clearAt = null, stopped = null, flew = false, last = 0;
  all = watch(g, 40, NONE, (q) => {
    for (const e of q.events) { if (e.type === 'flyoff') stopped = q.t; if (e.type === 'clear') clearAt = { t: q.t, y: q.player.y }; }
    if (q.leaving && q.leaving.away && q.player.y > last) flew = true;
    last = q.player.y;
  });
  ok('with its gun gone the engine goes, and is a wreck', of(all, 'bossdown').length === 1 && of(all, 'enginegoes').length === 1 && g.leaving === b);
  ok('the sand under it comes to a stop', b.sand === 0 && stopped !== null);
  ok('then the mech flies off by itself, up out of the storm', flew && clearAt && clearAt.y > A.topY + CFG.LOCO_AWAY - 1);
  ok('...and the stage is not clear until it has gone', clearAt && clearAt.t > stopped + 0.5 && g.state === 'clear');

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => { const h = createSim(yard, { startArena: true, ...opts }); for (let i = 0; i < Math.round(240 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the engine down, with the rifle alone', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), again = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && one.state === 'clear');
  console.log(`the engine against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}

// --- A fight on the path, and the battle car (src/held.js, src/battlecar.js) --------------
// Tried at the end of a short straight path along the train (?path=train),
// which goes on into the storm, as it is in the middle of stage 5's. The mech
// fights it from beside it, out on its right, facing it.
{
  const train = makeStage(1, { path: 'train' }), [H] = train.holds, q = H.room, EPS = 1e-6, R = CFG.PLAYER_RADIUS;
  const hull = train.obstacles.find((o) => o.hold === H.index && o.part === 'hull'), floor = -(train.tubeHH(H.car) + FLOOR_MARGIN);
  const drawn = readFileSync(path.join(root, 'src/art/desert.js'), 'utf8');
  ok('the battle car is tried at the end of a path along the train, as practice', train.trial === 'path' && train.number === 5 && train.look === 'desert'
    && train.arena.boss === 'loco' && train.holds.length === 1 && H.boss === 'battlecar' && BOSSES.battlecar && typeof BOSSES.battlecar.spawn === 'function');
  ok('the stages with a fight on the path are stage 5, with this one, and stage 6, with the hangar door', Array.from({ length: STAGE_COUNT }, (_, i) => makeStage(i + 1)).every((st) => st.holds.length === (st.number === 5 || st.number === 6 ? 1 : 0))
    && makeStage(5).holds[0].boss === H.boss && makeStage(6).holds[0].boss === 'door');
  ok('its hull is one box on the sand down the middle of the tube, as long as the plan says', hull && hull.s0 === H.car && hull.s1 - hull.s0 === CFG.CAR_LONG
    && hull.x0 === -CFG.CAR_HALF && hull.x1 === CFG.CAR_HALF && hull.y0 === floor && hull.y1 === H.roof && H.roof === floor + CFG.CAR_ROOF && H.sand === floor
    && train.obstacles.filter((o) => o.hold === H.index).length === 1);
  ok('...wider and taller than any other car in the train, or the storm\'s', train.cars.every((c) => c.name === 'battle' || (c.hx < CFG.CAR_HALF && c.h < CFG.CAR_ROOF))
    && ARENAS.storm.train.every((c) => c.h < CFG.CAR_ROOF));
  const [past, near, far, over] = CFG.CAR_ROOM;
  ok('the room it is fought in is out on its right, a little longer than the car, from over the sand to over its roof', q.s0 === hull.s0 - past && q.s1 === hull.s1 + past
    && q.x0 === CFG.CAR_HALF + near && q.x1 === far && q.x1 - q.x0 > 60 && q.y0 === floor + CFG.SAND_HOVER && q.y1 === H.roof + over && over > 4 * R);
  ok('...with nothing standing in it, the ground flat under it', train.obstacles.every((o) => o.hold === H.index || o.s1 < q.s0 - R || o.s0 > q.s1 + R || o.x1 < q.x0 - R || o.x0 > q.x1 + R || o.y0 > q.y1 + R)
    && [q.s0, (q.s0 + q.s1) / 2, q.s1].every((s) => Math.abs(-(train.tubeHH(s) + FLOOR_MARGIN) - floor) < EPS));
  ok('the level is held short of the car, with nothing laid to come near it', H.s === H.car - CFG.HOLD_BEHIND && H.s > q.s0
    && train.spawns.every((sp) => sp.at < H.s - 100 || sp.at > q.s1 + 60));
  const looks = [...new Set(train.obstacles.map((o) => o.look))];
  ok('everything laid there is something the desert draws', train.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());

  const DTn = (secs) => Math.round(secs / DT);
  const bout = (opts = {}) => { const g = createSim(train, { startS: H.s - 30, noEnemies: true, seed: 3, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < DTn(seconds) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  const put = (g, at) => Object.assign(g.player, at, { vs: 0, vx: 0, vy: 0, dashT: 0 });
  // Held at the car, drawn out into the room, and its weapons out.
  const held = (opts) => { const g = bout(opts); until(g, (h) => h.mode === 'held' && h.hold.drawn && h.boss.state !== 'intro', 8); return g; };
  // Nothing of the car's attacks, until it is asked for; its rams too.
  const calm = (g, rams = true) => { g.boss.state = 'rest'; g.boss.stateT = 1e9; if (rams) for (const e of g.boss.rams) { e.state = 'wait'; e.stateT = 1e9; } return g.boss; };
  const sees = (g, e) => seenFrom(g, g.boss, e);

  // --- Coming up on it
  let g = bout(), p = g.player;
  p.x = -9; p.y = floor + 3;                      // low down, on its far side
  let all = watch(g, 0.6);
  const car0 = g.boss;
  ok('coming up on the car the level is held there, and its fight begins', g.mode === 'held' && g.hold === g.holds[0] && g.holds[0].state === 'on' && of(all, 'hold').length === 1
    && car0 && car0.kind === 'battlecar' && car0.parts.length === 7 && g.enemies.length === 7 && car0.parts.every((e) => g.enemies.includes(e)));
  ok('...its weapons are three ports in its side, two rams between them, and two missile racks on its roof, in that order along it', car0.parts.map((e) => e.type).join() === 'rack,port,ram,port,ram,port,rack'
    && car0.parts.every((e, i) => e.s > hull.s0 && e.s < hull.s1 && (i === 0 || e.s > car0.parts[i - 1].s))
    && [...car0.ports, ...car0.rams].every((e) => e.y > floor && e.y < H.roof && e.x > 0) && car0.racks.every((e) => e.x < CFG.CAR_HALF && e.y >= H.roof));
  ok('...all shut up in it, and none of them to be hurt yet', car0.parts.every((e) => e.out === 0 && e.proof && e.hp === e.maxHp && e.hp > 0));
  let deep = 0, high = -Infinity;
  watch(g, 3, NONE, (h) => { const m = h.player; high = Math.max(high, m.y); if (h.hold.boxes.some((o) => inObstacle(o, m.s, m.x, m.y, R - 0.05))) deep++; });
  ok('the mech is drawn out into the room, up over the train first from its far side', g.hold.drawn && p.x >= q.x0 - EPS && p.x <= q.x1 && p.y >= q.y0 - EPS && p.y <= q.y1 + EPS && deep === 0
    && high > Math.max(...g.hold.boxes.filter((o) => o.s0 < H.s + 2 * R && o.s1 > H.s - 2 * R).map((o) => o.y1)), `${p.s.toFixed(1)} ${p.x.toFixed(2)} ${p.y.toFixed(2)}, ${deep} steps in the train`);
  const ready = car0.parts.filter((e) => sees(g, e) && (e.type !== 'ram' || !e.proof)), d0 = (e) => Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y);
  ok('...and locked on the nearest of its weapons it can see that is not a ram shut in its plate', ready.length > 0 && g.target === ready.reduce((a, b) => (d0(b) < d0(a) ? b : a)), g.target && g.target.name);
  ok('...as its ports\' guns run out and its racks rise, and can be hurt once they are out', car0.state !== 'intro' && [...car0.ports, ...car0.racks].every((e) => e.out === 1 && !e.proof) && car0.rams.every((e) => e.proof));

  // --- In the room
  g = held(); p = g.player; let car = calm(g);
  const setting = p.throttle, mult = p.mult, spawned = g.spawnIdx, cued = g.cueIdx;
  let outside = 0;
  deep = 0;
  const wander = (h, i) => ({ ...NONE, x: Math.sin(i / 97) * 1.3, y: Math.cos(i / 61) * 1.2, throttle: Math.sin(i / 40) > 0 ? 1 : -1, dash: i % 150 < 3 });
  watch(g, 40, wander, (h) => {
    const m = h.player;
    if (m.s < q.s0 + R - EPS || m.s > q.s1 - R + EPS || m.x < q.x0 - EPS || m.x > q.x1 - R + EPS || m.y < q.y0 - EPS || m.y > q.y1 + EPS) outside++;
    if (h.hold.boxes.some((o) => inObstacle(o, m.s, m.x, m.y, R - 0.05))) deep++;
  });
  ok('in the fight the mech stays in the room, whatever is asked of it', outside === 0 && g.mode === 'held', `${outside} steps out`);
  ok('...and never in the train', deep === 0, `${deep} steps in`);
  ok('...and the throttle changes nothing: the setting stays where it was left', p.throttle === setting && p.mult === mult);
  ok('...and the level waits: nothing further along it comes', g.spawnIdx === spawned && g.cueIdx === cued && g.enemies.every((e) => car.parts.includes(e)));
  const from0 = { s: hull.s0 + 50, x: 50, y: H.roof };
  const moved = (input) => { put(g, from0); watch(g, 0.4, { ...NONE, ...input }); return { s: p.s - from0.s, x: p.x - from0.x, y: p.y - from0.y }; };
  const fwd = moved({ throttle: 1 }), aft = moved({ throttle: -1 }), right = moved({ x: 1 }), climb = moved({ y: 1 });
  ok('the stick moves it as the screen shows it, facing the car: forward towards it, back away, right along it to its front, and the climb up', fwd.x < -6 && aft.x > 6 && right.s > 6 && climb.y > 3
    && [fwd, aft].every((m) => Math.abs(m.s) < 0.5 && Math.abs(m.y) < 0.5) && Math.abs(right.x) < 0.5 && Math.abs(climb.s) < 0.5 && Math.abs(climb.x) < 0.5, JSON.stringify({ fwd, right, climb }));
  put(g, { s: hull.s0 + 50, x: 50, y: q.y0 + 3 });
  all = watch(g, 1, { ...NONE, y: -1 });
  ok('the sand is not ground: flown down, the mech holds a little over it', !p.grounded && Math.abs(p.y - q.y0) < EPS && of(all, 'land').length === 0);
  const r0 = car.rams[0];
  Object.assign(r0, { state: 'out', stateT: 1e9, k: 1 });
  watch(g, DT);
  put(g, { s: r0.s - 20, x: ramFace(car, r0) - CFG.CAR_RAM_HEAD, y: r0.y });
  watch(g, 1.5, { ...NONE, x: 1 });
  ok('a ram out of the car is solid: flown into along the car, it stops the mech', p.s < r0.s - CFG.CAR_RAM_HEAD && p.s > r0.s - 20 + 5, `${(p.s - r0.s).toFixed(2)}`);

  // --- The lock
  g = held(); p = g.player; car = calm(g);
  g.target = car.parts[0];
  const press = (h) => { watch(h, DT, { ...NONE, lock: true }); watch(h, DT); };
  const order = [g.target.part];
  for (let i = 0; i < 7; i++) { press(g); order.push(g.target.part); }
  ok('the lock control moves the lock along the car to the right, and from the last back to the first', order.join() === 'rack0,port0,ram0,port1,ram1,port2,rack1,rack0', order.join());
  const port1 = car.ports[1];
  put(g, { s: port1.s - 30, x: 60, y: port1.y + 4 });
  g.target = port1;
  watch(g, 0.8);
  const toward = (e) => { const ds = e.s - p.s, dx = e.x - p.x, d = Math.hypot(ds, dx); return p.face.s * ds / d + p.face.x * dx / d; };
  ok('the mech turns to face what it is locked on', toward(port1) > 0.999, toward(port1).toFixed(4));
  let shots = [];
  watch(g, 0.6, { ...NONE, fire: true }, (h) => { for (const sh of h.pShots) if (!shots.includes(sh)) shots.push(sh); });
  const at1 = (sh) => { const ds = port1.s - sh.ps, dx = port1.x - sh.px, dy = port1.y - sh.py, d = Math.hypot(ds, dx, dy), v = Math.hypot(sh.vs, sh.vx, sh.vy); return (ds * sh.vs + dx * sh.vx + dy * sh.vy) / d / v; };
  ok('...and its shots go to that', shots.length > 0 && shots.every((sh) => at1(sh) > 0.98), shots.map((sh) => at1(sh).toFixed(3)).join());
  ok('...and hurt it', port1.hp < port1.maxHp);
  port1.hp = 1;
  watch(g, DT);
  watch(g, 1, (h, i) => ({ ...NONE, fire: i % 24 < 12 }));
  ok('a weapon destroyed is gone: the lock moves on by itself to another', port1.gone && !g.enemies.includes(port1) && g.target && g.target !== port1 && g.mode === 'held' && car.parts.includes(g.target));

  // --- Out of the car, and not
  g = bout(); p = g.player;
  until(g, (h) => h.mode === 'held' && h.hold.drawn, 6);
  car = g.boss;
  const early = car.ports[0], early0 = early.hp;
  put(g, { s: early.s, x: 50, y: early.y });
  g.target = early;
  const proofWhile = car.state === 'intro' && early.proof;
  watch(g, 0.4, { ...NONE, fire: true });
  ok('its weapons cannot be hurt as they come out of it', proofWhile && early.hp === early0 && early.out < 1, `${early.out.toFixed(2)} out`);
  g = held(); p = g.player; car = calm(g, false);
  const shut = car.rams[1];
  put(g, { s: shut.s, x: q.x1 - 10, y: shut.y });
  g.target = shut;
  watch(g, 0.8, { ...NONE, fire: true });
  ok('...nor a ram shut in its plate', shut.state === 'shut' && shut.hp === shut.maxHp);
  const rack = car.racks[0];
  put(g, { s: rack.s, x: 30, y: floor + 6 });
  const low = !sees(g, rack);
  g.target = rack;
  watch(g, 0.8, { ...NONE, fire: true });
  const lowHp = rack.hp;
  watch(g, DT);                                   // let go first: held, the trigger charges
  put(g, { s: rack.s, x: 30, y: H.roof + 14 });
  const upHigh = sees(g, rack);
  watch(g, 0.8, { ...NONE, fire: true });
  ok('from low down beside it the roof is between the mech and a rack: it is hit only from up over the roof\'s height', low && upHigh && lowHp === rack.maxHp && rack.hp < lowHp);

  // --- The volley
  g = held(); p = g.player; car = calm(g);
  put(g, { s: car.ports[1].s, x: 60, y: car.ports[1].y + 10 });
  car.stateT = 0; car.next = 0;
  let fired = [];
  const aimed = watch(g, DT);
  const first = car.from, warned = carWarning(g);
  all = watch(g, 3, NONE, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, s: sh.s, x: sh.x, y: sh.y }); });
  const pivot1 = first && pivotOf(car, first);
  ok('a volley: a port\'s guns turn on the mech, and fire the volley at it', first && first.type === 'port' && of(aimed, 'caraim').length === 1 && fired.length === CFG.CAR_VOLLEY
    && fired.every((f) => Math.abs(Math.hypot(f.s - pivot1.s, f.x - pivot1.x, f.y - pivot1.y) - CFG.CAR_MUZZLE) < 0.5 + CFG.CAR_SHOT_SPEED * DT && f.sh.vx > 0));
  ok('...and the HUD says so as they turn', warned && warned.what === 'volley' && !warned.safe);
  const from = [];
  watch(g, 30, (h) => { if (h.boss.state === 'volley' && h.boss.from && from[from.length - 1] !== h.boss.from.part) from.push(h.boss.from.part); return NONE; });
  ok('...the three ports by turns', new Set(from).size === 3 && from.every((f, i) => i === 0 || f !== from[i - 1]) && from[0] !== first.part, from.join());
  // Led and not, in turn: against a mech going steadily along the car, every other shot is aimed ahead of it.
  g = held(); p = g.player; car = calm(g);
  put(g, { s: car.ports[0].s - 30, x: 60, y: car.ports[0].y + 8 });
  car.stateT = 0; car.next = 0; car.volleyFrom = 1;
  fired = [];
  watch(g, CFG.CAR_VOLLEY_AIM + CFG.CAR_VOLLEY * CFG.CAR_VOLLEY_EVERY + 0.1, { ...NONE, x: 1 }, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, at: { s: h.player.s, x: h.player.x, y: h.player.y } }); });
  const gun = pivotOf(car, car.ports[1]);
  const aims = fired.map((f) => { const ds = f.at.s - gun.s, dx = f.at.x - gun.x, dy = f.at.y - gun.y, d = Math.hypot(ds, dx, dy), v = Math.hypot(f.sh.vs, f.sh.vx, f.sh.vy); return Math.acos(clamp((ds * f.sh.vs + dx * f.sh.vx + dy * f.sh.vy) / d / v, -1, 1)); });
  ok('...shots alternately led and not', fired.length >= 4 && aims.every((a, i) => (i % 2 === 0 ? a < 0.02 : a > 0.05)), aims.map((a) => a.toFixed(3)).join(' '));
  const more = held({ threat: (5 - 1) * CFG.THREAT_PER_STAGE + 12 }).boss;
  ok('threat gives its weapons more hit points and its volleys more shots', more.parts.every((e, i) => e.maxHp > car.parts[i].maxHp) && Math.round(CFG.CAR_VOLLEY + CFG.CAR_VOLLEY_MORE * 12) > CFG.CAR_VOLLEY);

  // --- The salvo
  const salvoed = (input = NONE) => {
    const h = held(), c = calm(h);
    put(h, { s: c.ports[1].s, x: 60, y: H.roof + 6 });
    c.stateT = 0; c.next = 1;
    const hull0 = h.player.hull, aim = watch(h, DT), by = c.from, warn = carWarning(h);
    const flying = [];
    const ev = [...aim, ...watch(h, CFG.CAR_SALVO_AIM + 0.05, NONE, (k) => { for (const sh of k.eShots) if (sh.kind === 'missile' && !flying.some((f) => f.sh === sh)) flying.push({ sh, s: sh.s, x: sh.x, y: sh.y, home: sh.home }); })];
    const later = watch(h, 4, input);
    return { h, ev, later, by, warn, flying, lost: hull0 - h.player.hull };
  };
  const sat = salvoed();
  ok('a salvo: a rack\'s tubes warm, and its missiles go up out of it', sat.by && sat.by.type === 'rack' && of(sat.ev, 'rackaim').length === 1 && of(sat.ev, 'salvo').length === 1
    && sat.flying.length === CFG.CAR_SALVO && sat.flying.every((f) => f.home && Math.hypot(f.s - sat.by.s, f.x - sat.by.x) < 2 && f.y > H.roof + CFG.CAR_RACK_UP - 1));
  ok('...and the HUD says so as they warm', sat.warn && sat.warn.what === 'salvo');
  ok('...and come down on a mech that stays where it is', sat.lost >= 1, `lost ${sat.lost}`);
  const shook = salvoed((h) => ({ ...NONE, x: h.player.s < (q.s0 + q.s1) / 2 ? 1 : -1, dash: h.eShots.some((sh) => sh.home && Math.hypot(sh.s - h.player.s, sh.x - h.player.x, sh.y - h.player.y) < 14) && !h.player.dashHeld }));
  ok('...but a dash as they come in shakes them off', shook.lost === 0 && of(shook.later, 'dash').length >= 1, `lost ${shook.lost}`);
  const racksBy = [];
  { const h = held(), c = h.boss; put(h, { s: c.ports[1].s, x: q.x1 - 5, y: H.roof + 6 }); watch(h, 40, (k) => { if (k.boss.state === 'salvo' && racksBy[racksBy.length - 1] !== k.boss.from.part) racksBy.push(k.boss.from.part); k.player.hull = 1e9; return NONE; }); }
  ok('...the two racks by turns, with the volleys between', racksBy.length >= 2 && racksBy.every((f, i) => i === 0 || f !== racksBy[i - 1]), racksBy.join());

  // --- The rams
  // A mech put in front of one, this far out from the car's side, and what it
  // does while the ram works: the ram's states as they come, and the events.
  const rammed = (out, input = NONE, along = 0) => {
    const h = held(), c = calm(h, false), e = c.rams[0];
    Object.assign(c.rams[1], { state: 'wait', stateT: 1e9 });
    put(h, { s: e.s + along, x: CFG.CAR_HALF + out, y: e.y });
    const hull0 = h.player.hull, states = [e.state];
    let warn = null;
    const ev = watch(h, CFG.CAR_RAM_WARN + CFG.CAR_RAM_PUNCH + 0.4, input, (k) => { if (states[states.length - 1] !== e.state) states.push(e.state); if (e.state === 'mark' && !warn) warn = carWarning(k); });
    return { h, c, e, ev, states: states.join(), lost: hull0 - h.player.hull, warn };
  };
  const hit = rammed(14);
  ok('a ram: a mech in front of it, within its reach, and its plate is marked; then it punches out', hit.states.startsWith('shut,mark,punch,out') && of(hit.ev, 'rammark').length === 1 && of(hit.ev, 'ram').length === 1, hit.states);
  ok('...and the HUD says so', hit.warn && hit.warn.what === 'ram' && !hit.warn.safe);
  ok('...its head hits a mech still in front of it, and throws it back from the car past its reach', of(hit.ev, 'rammed').length === 1 && hit.lost === CFG.CAR_RAM_DAMAGE && hit.h.player.x > CFG.CAR_HALF + CFG.CAR_RAM_REACH + R, `lost ${hit.lost}, at ${hit.h.player.x.toFixed(1)}`);
  const missed = rammed(14, (k) => ({ ...NONE, x: k.boss.rams[0].state === 'shut' ? 0 : 1 }));
  ok('...but not one that gets out from in front of it once it is marked', missed.states.startsWith('shut,mark,punch,out') && of(missed.ev, 'rammed').length === 0 && missed.lost === 0, missed.states);
  const aside = rammed(14, NONE, CFG.CAR_RAM_LANE[0] + 2), beyond = rammed(CFG.CAR_RAM_REACH + R + 2);
  ok('...and it is not marked for one off to the side of it, or out of its reach', aside.states === 'shut' && beyond.states === 'shut', `${aside.states} | ${beyond.states}`);
  // Out, it can be cut; shots from further off than the blade reaches do little to it.
  const e1 = missed.e, h1 = missed.h;
  put(h1, { s: e1.s - CFG.CAR_RAM_HEAD - 3, x: e1.x, y: e1.y });
  ok('out, it can be hurt, and the HUD says it is the blade\'s moment', e1.state === 'out' && !e1.proof && carWarning(h1) && carWarning(h1).what === 'cut');
  ok('...but shots from further off do little to it', bite({ s: e1.s, x: e1.x + 40, y: e1.y }, e1) < 0.2 && bite({ s: e1.s, x: e1.x + 8, y: e1.y }, e1) === 1 && CFG.CAR_RAM_RANGE[0] >= CFG.BLADE_REACH[1]);
  const cut0 = e1.hp;
  h1.target = e1;
  const swung = watch(h1, 0.5, (k, i) => ({ ...NONE, blade: i < 2 }));
  ok('...and the blade cuts it', e1.hp < cut0 && of(swung, 'swing').length >= 1, `${cut0} → ${e1.hp}`);
  watch(h1, CFG.CAR_RAM_HANG + CFG.CAR_RAM_BACK);
  ok('then it draws back into its plate, and waits before it can be marked again', e1.state === 'wait' && e1.proof && e1.out === 0);

  // --- Any order, each weapon gone shortens the rests
  const rests = (gone) => {
    const h = held(), c = h.boss;
    for (const i of gone) c.parts[i].hp = 0;
    watch(h, 2 * DT);
    put(h, { s: c.at + CFG.CAR_LONG / 2, x: q.x1 - 5, y: H.roof + 10 });
    const made = new Set(), restT = [];
    let was = c.state;
    watch(h, 40, (k) => { k.player.hull = 1e9; if (k.boss.state !== 'rest' && k.boss.state !== 'intro') made.add(k.boss.state); if (k.boss.state === 'rest' && was !== 'rest') restT.push(k.boss.stateT); was = k.boss.state; return NONE; });
    const k = h.pace * (1 - CFG.CAR_QUICKER * gone.length);
    return { made: [...made].sort().join(), rests: restT.length, within: restT.every((t) => t >= CFG.CAR_REST[0] * k - EPS && t <= CFG.CAR_REST[1] * k + EPS) };
  };
  const whole = rests([]), noPorts = rests([1, 3, 5]), noRacks = rests([0, 6]), ramsOnly = rests([0, 1, 3, 5, 6]);
  ok('with all its weapons it makes both attacks, by turns', whole.made === 'salvo,volley', whole.made);
  ok('...and only those it has weapons left for', noPorts.made === 'salvo' && noRacks.made === 'volley' && ramsOnly.made === '', `${noPorts.made} | ${noRacks.made} | ${ramsOnly.made}`);
  ok('...resting less between them for each weapon gone', [whole, noPorts, noRacks].every((r) => r.rests >= 3 && r.within));

  // --- Beaten
  g = held(); p = g.player; car = g.boss;
  for (const e of car.parts.slice(0, 6)) e.hp = 0;
  watch(g, 3);
  ok('six weapons gone, the fight goes on', g.mode === 'held' && g.boss === car && g.target === car.parts[6]);
  const score0 = g.score, salvage0 = g.salvage, at0 = p.s;
  p.throttle = 1.4;
  car.parts[6].hp = 0;
  all = watch(g, 0.2);
  ok('it ends only with the last: its magazines go, and the level is no longer held', g.mode === 'path' && !g.boss && g.holds[0].state === 'won' && of(all, 'carblows').length === 1
    && of(all, 'bossdown').length === 1 && of(all, 'bossdown')[0].held && g.enemies.length === 0 && car.blown);
  ok('...it pays as a mid-boss, more than a gunship and less than a boss, and leaves a repair', g.score >= score0 + CFG.CAR_SCORE + CFG.CAR_PART_SCORE && g.salvage === salvage0 + CFG.SALVAGE.car + CFG.SALVAGE.tower
    && CFG.CAR_SCORE > CFG.GUNSHIP_SCORE && CFG.CAR_SCORE < CFG.BOSS_SCORE && of(all, 'drop').some((e) => e.kind === 'repair'));
  ok('...and its hull is left in the train', !g.obstacles.find((o) => o.hold === H.index && o.part === 'hull').broken);
  ok('...and the mech turns back along the path', p.face.s === 1 && p.face.x === 0, JSON.stringify(p.face));
  watch(g, 2.5);
  ok('...is drawn back into the tube, and gains again from where it is, with the throttle where it was left', p.s > at0 + 30 && p.throttle === 1.4 && g.mode === 'path' && !g.back
    && Math.abs(p.x) < train.tubeHW(p.s) && Math.abs(p.y) < train.tubeHH(p.s), `${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  const left = watch(g, 3);
  ok('...and does not come up on it again', of(left, 'hold').length === 0 && g.mode === 'path');

  // --- A run begun past it
  g = bout({ startS: q.s1 + 20 });
  all = watch(g, 2);
  ok('a run begun past it does not come back to it', g.holds[0].state === 'past' && g.mode === 'path' && of(all, 'hold').length === 0 && !g.boss);

  // --- Doing nothing does not get past it
  g = bout();
  watch(g, 90);
  ok('doing nothing, the level waits at the car for ever', g.mode === 'held' && g.boss && g.player.s < q.s1 && g.boss.parts.every((e) => e.hp === e.maxHp));

  // --- The pilots win it; hanging there shooting loses it
  const fly = (pl, opts = {}) => {
    const h = createSim(train, { startS: H.s - 60, noEnemies: true, ...opts });
    let t0 = 0;
    h.cut = 0;
    for (let i = 0; i < DTn(240) && h.state === 'play'; i++) {
      step(h, pl(h, i), DT);
      for (const e of h.events) { if (e.type === 'hold') t0 = h.t; if (e.type === 'bossdown' && e.held) h.fought = h.t - t0; }
      h.events.length = 0;
      if (h.fought) break;
    }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.fought ? 'won' : h.state} ${h.player.hull}/${h.player.maxHull} ${(h.fought || 0).toFixed(1)}s`).join(', ');
  const won = (h) => !!h.fought && h.state === 'play';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the battle car down, with the rifle and the blade', runs.every(won), told(runs));
  ok('...in under a minute: it is the stage\'s mid-boss, easier than the engine', runs.every((h) => h.fought > 30 && h.fought < 60), told(runs));
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: (5 - 1) * CFG.THREAT_PER_STAGE + 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: (5 - 1) * CFG.THREAT_PER_STAGE + 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9 }), again = fly(pilot, { seed: 9 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && won(one));
  console.log(`the battle car against the test pilot: ${told(runs)};  at full threat: ${told(strong)}`);
}

// --- The hangar door (src/held.js, src/door.js) ------------------------------------------
// Tried at the end of a short way along the seam with the rival beside the mech
// (?path=door), which goes on through the bay into the core, as it will be in
// stage 6. A fight on the path in front of the mech: the box, the barrier that
// takes two, and the lens with the rival as the cover.
{
  const seam = makeStage(1, { path: 'door' }), [H] = seam.holds, q = H.room, EPS = 1e-6, R = CFG.PLAYER_RADIUS;
  const [NEAR, FAR, HW, HH] = CFG.DOOR_BOX;
  ok('the hangar door is tried at the end of a path along the seam, as practice, and the path goes on to the core', seam.trial === 'path' && seam.number === 6 && seam.look === 'rock'
    && seam.arena.boss === 'crab' && seam.holds.length === 1 && H.boss === 'door' && BOSSES.door && typeof BOSSES.door.spawn === 'function' && seam.companion === 0
    && H.door < seam.length && seam.length - H.door === 600 && seam.sections.at(-1).cue === 'drone');
  ok('the box is in front of the door, facing it: 70 wide, 40 high, and from 20 to 140 short of its wall', H.box && H.face.s === 1 && H.face.x === 0
    && q.s0 === H.door - FAR && q.s1 === H.door - NEAR && q.x1 - q.x0 === 70 && q.y1 - q.y0 === 40 && q.x0 === -HW && q.y0 === -HH && FAR === 140 && NEAR === 20);
  ok('...the level is held as the mech comes into it, with nothing laid to come near it, and nothing in the way', H.s === H.door - CFG.DOOR_HOLD && H.s > q.s0 && H.s < q.s1
    && seam.spawns.every((sp) => sp.at < q.s0 - 150 || sp.at > H.door + 60) && seam.obstacles.every((o) => o.s1 < q.s0 - R || o.s0 > H.door));
  ok('...and the door is wide and high enough for the tube to go on through it', [0, 30].every((ds) => seam.tubeHW(H.door + ds) + R < CFG.DOOR_W / 2 && seam.tubeHH(H.door + ds) + R < CFG.DOOR_H / 2));
  ok('...and it has its own track: the rival\'s motif in the major', H.cue === 'door' && !!SUITES[seam.music].door);

  const DTn = (secs) => Math.round(secs / DT);
  const bout = (opts = {}) => { const g = createSim(seam, { startS: H.s - 40, noEnemies: true, seed: 3, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < DTn(seconds) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  const put = (g, at) => Object.assign(g.player, at, { vs: 0, vx: 0, vy: 0, dashT: 0 });
  const held = (opts) => { const g = bout(opts); until(g, (h) => h.mode === 'held' && h.hold.drawn, 8); return g; };
  // Nothing of its defences, nor the rival's rush, until asked for.
  const calm = (g, rival = true) => { const d = g.boss; d.state = 'rest'; d.stateT = 1e9; if (rival) d.rushT = 1e9; return d; };

  // --- The rival on the way, and coming up on the door
  let g = createSim(seam, { seed: 3, noEnemies: true }), p = g.player;
  const ahead0 = g.escort && g.escort.s - p.s, side0 = g.escort && Math.abs(g.escort.x);
  let behind = Infinity;
  watch(g, 3, NONE, (h) => { behind = Math.min(behind, h.escort.s - h.player.s); });
  ok('the rival flies the seam beside the mech from the start, a little ahead of it, and to one side', !!g.escort && !g.escort.gone && ahead0 > 20 && side0 > 3 && behind > 20, `${behind.toFixed(1)} ahead at least`);
  g = bout(); p = g.player;
  let all = watch(g, 1.5);
  let d = g.boss;
  ok('coming up on the door the level is held there, and its fight begins', g.mode === 'held' && g.hold === g.holds[0] && of(all, 'hold').length === 1 && d && d.kind === 'door');
  ok('...it is three parts, across it from left to right: a projector, the door, a projector', d.parts.map((e) => e.type).join() === 'projector,shutter,projector'
    && d.parts[0].x < d.parts[1].x && d.parts[1].x < d.parts[2].x && d.parts.every((e) => g.enemies.includes(e)) && d.parts.every((e) => Math.abs(e.s - H.door) < 3));
  ok('...the projectors lit and the barrier up: the door cannot be hurt', d.projectors.every((e) => e.lit && !e.proof && e.hp === e.maxHp) && d.shutter.proof && d.window === 0);
  ok('...the lock on the projector nearer the mech across the box', d.projectors.includes(g.target) && Math.abs(g.target.x - p.x) <= Math.min(...d.projectors.map((e) => Math.abs(e.x - p.x))));
  ok('...and the rival there with it, taken into the fight', d.ace === g.escort && !g.escort.gone && !g.enemies.includes(d.ace));

  // --- In the box
  g = held(); p = g.player; d = calm(g);
  const setting = p.throttle, mult = p.mult, spawned = g.spawnIdx;
  let outside = 0;
  const wander = (h, i) => ({ ...NONE, x: Math.sin(i / 97) * 1.3, y: Math.cos(i / 61) * 1.2, throttle: Math.sin(i / 40) > 0 ? 1 : -1, dash: i % 150 < 3 });
  watch(g, 30, wander, (h) => { const m = h.player; if (m.s < q.s0 - EPS || m.s > q.s1 + EPS || m.x < q.x0 - EPS || m.x > q.x1 + EPS || m.y < q.y0 - EPS || m.y > q.y1 + EPS) outside++; });
  ok('in the fight the mech stays in the box, whatever is asked of it', outside === 0 && g.mode === 'held', `${outside} steps out`);
  ok('...and the throttle changes nothing: the setting stays where it was left, and the level waits', p.throttle === setting && p.mult === mult && g.spawnIdx === spawned);
  const from0 = { s: H.door - 80, x: 0, y: 0 };
  const moved = (input) => { put(g, from0); watch(g, 0.4, { ...NONE, ...input }); return { s: p.s - from0.s, x: p.x - from0.x, y: p.y - from0.y }; };
  const fwd = moved({ throttle: 1 }), aft = moved({ throttle: -1 }), right = moved({ x: 1 }), climb = moved({ y: 1 });
  ok('the stick moves it as the screen shows it, seen from behind: the throttle nearer the door and further, right to the right, and up', fwd.s > 6 && aft.s < -6 && right.x > 6 && climb.y > 6
    && [fwd, aft].every((m) => Math.abs(m.x) < 0.5 && Math.abs(m.y) < 0.5) && Math.abs(right.s) < 0.5 && Math.abs(climb.s) < 0.5, JSON.stringify({ fwd, right, climb }));
  g.target = d.parts[0];
  const press = (h) => { watch(h, DT, { ...NONE, lock: true }); watch(h, DT); };
  const order = [g.target.name];
  for (let i = 0; i < 3; i++) { press(g); order.push(g.target.name); }
  ok('the lock control moves the lock across it to the right, and from the last back to the first', order.join() === 'Left projector,Shutter,Right projector,Left projector', order.join());
  put(g, { s: H.door - 60, x: 0, y: 0 });
  g.target = d.shutter;
  const door0 = d.shutter.hp;
  all = watch(g, 2, { ...NONE, auto: true });
  ok('the door loses nothing under its barrier', d.shutter.hp === door0 && of(all, 'hit').some((e) => e.warded));

  // --- The projectors and the window
  g = held(); p = g.player; d = calm(g);
  const [L, Rt] = d.projectors;
  put(g, { s: H.door - 70, x: -10, y: 0 });
  g.target = L;
  all = watch(g, 3, { ...NONE, auto: true }, (h) => { if (!L.lit) h.target = null; });
  ok('a projector can be put out: it goes dark, and cannot be hurt while it is', !L.lit && L.proof && of(all, 'projectorout').length === 1 && of(all, 'projectorout')[0].alone);
  const dark = of(all, 'projectorout')[0].at;
  all = watch(g, CFG.DOOR_RELIGHT + 0.2);
  const relit = of(all, 'projectorlit')[0];
  ok('...one put out alone is lit again by the other, whole, as long after as the plan says', L.lit && !L.proof && L.hp === L.maxHp && relit && Math.abs(relit.at - dark - CFG.DOOR_RELIGHT) < 0.05 && d.shutter.proof && d.window === 0, relit && (relit.at - dark).toFixed(2));
  ok('...it is never reaped: dark or lit, it is a part', g.enemies.includes(L) && g.enemies.includes(Rt));
  // Both, within the time.
  L.hp = 0;
  watch(g, 1);
  Rt.hp = 0;
  all = watch(g, DT * 2);
  ok('both out together, the barrier comes down: the lock goes to the door by itself, and the window pays', d.window > 0 && !d.shutter.proof && g.target === d.shutter && of(all, 'barrierdown').length === 1 && d.windows === 1);
  const hp0 = d.shutter.hp;
  put(g, { s: H.door - 50, x: 0, y: 0 });
  all = watch(g, CFG.DOOR_WINDOW - 1.2, { ...NONE, auto: true });
  ok('...everything hurts it, the rival\'s lance as well', d.shutter.hp < hp0 && of(all, 'lance').length > 0 && of(all, 'lance').every((e) => e.door));
  all = watch(g, 1.4);
  const hp1 = d.shutter.hp;
  ok('...and when the window shuts both projectors are whole again, and the barrier up', d.window <= 0 && d.projectors.every((e) => e.lit && e.hp === e.maxHp) && d.shutter.proof && of(all, 'barrierup').length === 1
    && d.projectors.includes(g.target));
  g.target = d.shutter;
  watch(g, 2, { ...NONE, auto: true });
  ok('...the door keeps what it lost, and loses nothing again under the barrier', d.shutter.hp === hp1 && hp1 < d.shutter.maxHp);

  // --- The rival's rush
  g = held(); p = g.player; d = calm(g, false);
  d.rushT = 0.5;
  put(g, { s: H.door - 80, x: -15, y: 0 });
  g.target = d.projectors[0];
  const seen = [];
  all = watch(g, 4, NONE, (h) => { const a = h.boss.ace; if (seen.at(-1) !== a.act) seen.push(a.act); });
  const lineup = of(all, 'lineup')[0], rush = of(all, 'rush')[0], cleave = of(all, 'cleave')[0];
  ok('the rival lines up on the projector the mech is not locked on, as it used to on the mech: its line follows, locks and blinks, and it goes', lineup && lineup.part === 'right' && seen.join().startsWith('station,line,blink,rush,back')
    && rush && Math.abs(rush.at - lineup.at - CFG.DOOR_RUSH_AIM - CFG.DOOR_RUSH_LOCK) < 0.05 && of(all, 'beamlock').length === 1, seen.join());
  ok('...and goes through it with the great blade: it is out', cleave && cleave.part === 'right' && !d.projectors[1].lit && of(all, 'projectorout').length === 1);
  ok('...the barrier stays up: the mech\'s was not out', d.shutter.proof && d.window === 0);
  const lineups = of(watch(g, 3 * CFG.DOOR_RUSH_EVERY + 0.1), 'lineup');
  ok('...and it lines up again every ten seconds', lineups.length === 3 && lineups.every((e, i) => i === 0 || Math.abs(e.at - lineups[i - 1].at - CFG.DOOR_RUSH_EVERY) < 0.05), lineups.map((e) => e.at.toFixed(2)).join(' '));
  // The rifle, begun at the blink, is in time; one full charge from the second rifle does it alone.
  const inTime = (lead, weapon = 1) => {
    const h = held({ weapon }), dd = calm(h, false);
    dd.rushT = 0.2;
    put(h, { s: H.door - 70, x: -12, y: 0 });
    h.target = dd.projectors[0];
    let fire = false;
    const ev = watch(h, 1 + CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK + 5, (k) => { const a = k.boss.ace; if (a.act === 'blink' && a.aiT <= CFG.DOOR_RUSH_LOCK - lead) fire = true; return { ...NONE, auto: fire && dd.projectors[0].lit }; });
    return { opened: of(ev, 'barrierdown').length === 1, ev };
  };
  ok('the rifle, begun at the blink, puts the mech\'s projector out in time: the barrier comes down', inTime(0).opened);
  ok('...one full charge from the second rifle does it alone, and the first rifle alone cannot do both in the time', CFG.CHARGE_DAMAGE[2] >= CFG.DOOR_PROJECTOR_HP
    && 2 * CFG.DOOR_PROJECTOR_HP / CFG.FIRE_RATE[1] > CFG.DOOR_RELIGHT);
  // Late: its own put out more than the relight's time after the rush does nothing.
  { const h = held(), dd = calm(h, false); dd.rushT = 0.2; watch(h, 1.5 + CFG.DOOR_RELIGHT + 0.3); dd.projectors[0].hp = 0; const ev = watch(h, 0.2);
    ok('...but not one put out after the rival\'s is lit again', of(ev, 'barrierdown').length === 0 && dd.window === 0 && dd.projectors[1].lit); }

  // --- Its defences
  g = held(); p = g.player; d = calm(g);
  put(g, { s: H.door - 90, x: -30, y: 4 });
  d.stateT = 0; d.next = 0; d.volleys = 0;
  let fired = [];
  const batteryAim = watch(g, DT);
  const warnedV = doorWarning(g);
  watch(g, CFG.DOOR_VOLLEY_AIM + CFG.DOOR_VOLLEY * CFG.DOOR_VOLLEY_EVERY + 0.1, { ...NONE, x: 0.5 }, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, at: { s: h.player.s, x: h.player.x, y: h.player.y } }); });
  const bat = d.batteries[0];
  const aims = fired.map((f) => { const ds = f.at.s - bat.s, dx = f.at.x - bat.x, dy = f.at.y - bat.y, dl = Math.hypot(ds, dx, dy), v = Math.hypot(f.sh.vs, f.sh.vx, f.sh.vy); return Math.acos(clamp((ds * f.sh.vs + dx * f.sh.vx + dy * f.sh.vy) / dl / v, -1, 1)); });
  ok('a volley: a battery turns on the mech, and fires, shots alternately led and not', of(batteryAim, 'batteryaim').length === 1 && fired.length === CFG.DOOR_VOLLEY
    && aims.every((a, i) => (i % 2 === 0 ? a < 0.02 : a > 0.03)), aims.map((a) => a.toFixed(3)).join(' '));
  ok('...and the HUD says so as it turns', warnedV && warnedV.what === 'volley' && !warnedV.safe);
  const aimed = of(watch(g, 40, NONE, (h) => { h.player.hull = 1e9; }), 'batteryaim');
  ok('...by turns at the mech and at the rival, from above the door and below', aimed.length >= 3 && aimed.every((e, i) => i === 0 || (e.at !== aimed[i - 1].at && Math.sign(e.y) !== Math.sign(aimed[i - 1].y))),
    aimed.map((e) => `${e.at} ${e.y}`).join(', '));
  // While the rival is lined up every gun is on it.
  g = held(); p = g.player; d = calm(g, false);
  d.rushT = 0.1; d.stateT = 0.3; d.next = 0; d.volleys = 0;
  fired = [];
  const lined = (h) => ['line', 'blink', 'rush'].includes(h.boss.ace.act);
  watch(g, 1 + CFG.DOOR_RUSH_AIM + CFG.DOOR_RUSH_LOCK, NONE, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, lined: lined(h) }); });
  const whileLined = fired.filter((f) => f.lined);
  ok('while the rival is lined up for its rush, every gun is on it, and the mech is let alone', whileLined.length > 0 && whileLined.every((f) => f.sh.at === 'rival'), `${whileLined.length} shots, ${whileLined.filter((f) => f.sh.at !== 'rival').length} at the mech`);
  // The bar.
  const barred = (dodge, upright = false) => {
    const h = held(), dd = calm(h);
    put(h, { s: H.door - 80, x: 5, y: 3 });
    dd.barN = upright ? 1 : 0;
    dd.stateT = 0; dd.next = 1;
    const hull0 = h.player.hull, ev = watch(h, DT);
    const warn = doorWarning(h), bar = { ...dd.bar };
    const later = watch(h, CFG.DOOR_BAR_COUNT + CFG.DOOR_BAR_ON + 0.2, (k) => ({ ...NONE, ...(dodge ? (upright ? { x: 1 } : { y: 1 }) : {}), dash: !dodge && k.boss.bar && k.boss.bar.t > CFG.DOOR_BAR_COUNT - 0.05 && !k.player.dashHeld }));
    return { lost: hull0 - h.player.hull, ev: [...ev, ...later], warn, bar };
  };
  const flatIn = barred(false), flatOut = barred(true), upIn = barred(false, true), upOut = barred(true, true);
  ok('the bar: a line at the mech\'s height, or upright at its side, then fire', of(flatIn.ev, 'baraim').length === 1 && !flatIn.bar.upright && Math.abs(flatIn.bar.at - 3) < 0.2 && upIn.bar.upright && Math.abs(upIn.bar.at - 5) < 0.2 && of(flatIn.ev, 'barfire').length === 1);
  ok('...what is in it loses two hull, dashing or not', flatIn.lost === CFG.DOOR_BAR_DAMAGE && upIn.lost === CFG.DOOR_BAR_DAMAGE && CFG.DOOR_BAR_DAMAGE === 2, `${flatIn.lost} ${upIn.lost}`);
  ok('...and over it, under it or round it loses nothing', flatOut.lost === 0 && upOut.lost === 0);
  ok('...and the HUD says so', flatIn.warn && flatIn.warn.what === 'bar' && !flatIn.warn.safe);
  // The fighters.
  g = held(); p = g.player; d = calm(g);
  d.stateT = 0; d.next = 2;
  all = watch(g, DT * 2);
  d.stateT = 1e9;
  const out = d.fighters.slice();
  ok('fighters: three out of the side bays, enemies to be shot down', of(all, 'fighters').length === 1 && out.length === CFG.DOOR_FIGHTERS && out.every((e) => g.enemies.includes(e) && e.type === 'flyer' && Math.abs(Math.abs(e.x) - CFG.DOOR_W / 2) > 5));
  all = watch(g, CFG.DOOR_FIGHTER_LIFE + 6, NONE, (h) => { h.player.hull = 1e9; });
  ok('...which fire at the mech, and go back when their time is up', of(all, 'fighterback').length === CFG.DOOR_FIGHTERS && d.fighters.length === 0 && out.every((e) => !g.enemies.includes(e)));
  // Quicker after each window.
  const restsAfter = (windows) => { const h = held(), dd = h.boss; dd.rushT = 1e9; dd.windows = windows; const r = []; let was = dd.state; watch(h, 30, NONE, (k) => { k.player.hull = 1e9; if (k.boss.state === 'rest' && was !== 'rest') r.push(k.boss.stateT); was = k.boss.state; }); return r; };
  const r0 = restsAfter(0), r2 = restsAfter(2), k2 = Math.pow(1 - CFG.DOOR_QUICKER, 2);
  ok('its rests shorten by a third after each window', r0.length >= 3 && r2.length > r0.length && r0.every((t) => t >= CFG.DOOR_REST[0] - EPS && t <= CFG.DOOR_REST[1] + EPS)
    && r2.every((t) => t >= CFG.DOOR_REST[0] * k2 - EPS && t <= CFG.DOOR_REST[1] * k2 + EPS));
  const more = held({ threat: (6 - 1) * CFG.THREAT_PER_STAGE + 12 }).boss;
  ok('threat gives the door and its projectors more hit points, and its volleys more shots', more.parts.every((e, i) => e.maxHp > d.parts[i].maxHp) && Math.round(CFG.DOOR_VOLLEY + CFG.DOOR_VOLLEY_MORE * 12) > CFG.DOOR_VOLLEY);

  // --- Broken: the lens, and the rival's shadow
  const broken = (opts) => {
    const h = held(opts), dd = calm(h);
    put(h, { s: H.door - 80, x: 6, y: -2 });
    h.player.hull = h.player.maxHull = 20;
    const before = h.score;
    dd.shutter.hp = 0;
    return { h, dd, before, ev: watch(h, DT * 2) };
  };
  let b = broken();
  ok('the door destroyed, it falls away and behind it is a lens, gathering; the lock is off, and the door paid as a mid-boss', b.dd.broken && b.dd.lens && b.dd.lens.state === 'gather' && of(b.ev, 'doorfalls').length === 1
    && !b.h.target && !b.h.enemies.includes(b.dd.shutter) && b.dd.projectors.every((e) => !b.h.enemies.includes(e)) && of(b.ev, 'kill').some((e) => e.enemy === 'shutter'));
  const lensT = [];
  all = watch(b.h, CFG.DOOR_GATHER - 0.2, NONE, (h) => { lensT.push(h.boss.ace.act); });
  ok('...the rival\'s line appears, not on the mech: it comes across and stops between the two, its fins out in front of it', of(all, 'lineup').some((e) => e.cover) && b.dd.ace.act === 'ward'
    && b.dd.fins.every((f) => f.state === 'shield') && of(all, 'finsout').some((e) => e.ward) && shaded(b.h) && doorWarning(b.h).what === 'lens' && doorWarning(b.h).safe);
  const r = b.h.player, A = b.dd.ace;
  ok('...a little in front of the mech, on the line from the lens', Math.abs(Math.hypot(A.s - r.s, A.x - r.x, A.y - r.y) - CFG.DOOR_COVER) < 0.6);
  const lost = (move) => {
    const k = broken(), h = k.h, hull0 = h.player.hull;
    h.player.shield = h.player.shieldMax;
    const ev = watch(h, CFG.DOOR_GATHER + CFG.DOOR_BEAM_TIME + CFG.DOOR_THROWN + 0.5, (z) => ({ ...NONE, ...(z.boss && z.boss.lens && z.boss.lens.state === 'fire' ? move(z) : {}) }));
    return { lost: hull0 - h.player.hull, ev: [...k.ev, ...ev], h, before: k.before };
  };
  const still = lost(() => ({})), away = lost(() => ({ x: 1 })), dashing = lost((z) => ({ x: -1, dash: !z.player.dashHeld && z.t % 0.7 < DT }));
  ok('a mech in the rival\'s shadow loses nothing to the lens', still.lost === 0 && of(still.ev, 'greatlaser').length === 1, `lost ${still.lost}`);
  ok('...a mech that leaves it loses three hull, once, dashing or not, shield or not', away.lost === CFG.DOOR_BEAM_DAMAGE && dashing.lost === CFG.DOOR_BEAM_DAMAGE && CFG.DOOR_BEAM_DAMAGE === 3, `${away.lost} ${dashing.lost}`);
  ok('...the fins fail one at a time, and the rival is lost: thrown back past the mech and down, dark', of(still.ev, 'finfail').length === 4 && of(still.ev, 'rivallost').length === 1
    && of(still.ev, 'finfail').every((e, i, l) => i === 0 || e.at > l[i - 1].at + 0.5));
  ok('...and the level takes hold again: it is won, and the rival gone', still.h.mode === 'path' && still.h.holds[0].state === 'won' && still.h.escort && still.h.escort.gone && !still.h.boss
    && of(still.ev, 'bossdown').some((e) => e.held && e.kind === 'door'));
  ok('...it pays as a mid-boss, more than the battle car, less than a boss, and leaves a repair and a power pickup', still.h.score - still.before >= CFG.DOOR_SCORE && CFG.DOOR_SCORE > CFG.CAR_SCORE && CFG.DOOR_SCORE < CFG.BOSS_SCORE
    && ['repair', 'power'].every((kind) => of(still.ev, 'drop').some((e) => e.kind === kind)));
  watch(still.h, 3);
  ok('...the mech is drawn back into the tube and goes on through the door', still.h.mode === 'path' && !still.h.back && still.h.player.s > H.door + 20 && Math.abs(still.h.player.x) < seam.tubeHW(still.h.player.s));

  // --- A run begun past it, and doing nothing
  g = bout({ startS: q.s1 + 30 });
  all = watch(g, 2);
  ok('a run begun past it does not come back to it, and the rival is not there', g.holds[0].state === 'past' && g.mode === 'path' && of(all, 'hold').length === 0 && !g.escort);
  g = bout();
  watch(g, 90);
  ok('doing nothing, the level waits at the door for ever, and the door loses nothing', g.mode === 'held' && g.boss && g.boss.shutter.hp === g.boss.shutter.maxHp && !g.boss.broken);

  // --- The pilots win it with the rifle alone
  const fly = (pl, opts = {}) => {
    const h = createSim(seam, { startS: H.s - 60, noEnemies: true, ...opts });
    let t0 = 0;
    for (let i = 0; i < DTn(240) && h.state === 'play'; i++) {
      step(h, pl(h, i), DT);
      for (const e of h.events) { if (e.type === 'hold') t0 = h.t; if (e.type === 'bossdown' && e.held) h.fought = h.t - t0; if (e.type === 'barrierdown') h.windows = (h.windows || 0) + 1; }
      h.events.length = 0;
      if (h.fought) break;
    }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.fought ? 'won' : h.state} ${h.player.hull}/${h.player.maxHull} ${(h.fought || 0).toFixed(1)}s ${h.windows || 0}w`).join(', ');
  const won = (h) => !!h.fought && h.state === 'play';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot breaks the door with the rifle alone, in three windows', runs.every((h) => won(h) && h.windows === 3), told(runs));
  ok('...in under a minute', runs.every((h) => h.fought > 30 && h.fought < 60), told(runs));
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: (6 - 1) * CFG.THREAT_PER_STAGE + 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: (6 - 1) * CFG.THREAT_PER_STAGE + 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const one = fly(pilot, { seed: 9 }), again = fly(pilot, { seed: 9 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && won(one));
  console.log(`the hangar door against the test pilot: ${told(runs)};  at full threat: ${told(strong)}`);
}

// --- The shield station's dish, and the rival a third time (src/dish.js) ------------
// Like the core, the dish is tried in stage 1's place as practice, until stage 6
// can be flown.
{
  const yard = makeStage(1, { arena: 'dish' }), A = yard.arena, EPS = 1e-6;
  const STAND = CFG.ARENA_STAND, FLOOR = A.floorY + STAND, M = CFG.DISH_MOUNT, B = CFG.DISH_BOWL;
  const duel = (opts = {}) => { const g = createSim(yard, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 100; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  // Where things are is said from the middle of the arena.
  const put = (body, s, x, y = FLOOR) => Object.assign(body, { s: A.cs + s, x: A.cx + x, y, ps: A.cs + s, px: A.cx + x, py: y, vs: 0, vx: 0, vy: 0 });
  const named = (list, name) => list.filter((o) => o.name === name);
  const span = (list, k) => Math.max(...list.map((o) => o[k + '1'])) - Math.min(...list.map((o) => o[k + '0']));
  const overlaps = (o, q) => o.s0 < q.s1 && q.s0 < o.s1 && o.x0 < q.x1 && q.x0 < o.x1 && o.y0 < q.y1 && q.y0 < o.y1;
  // The rival held still, waiting (or between attacks, about to begin `attack`
  // with nothing else of its own in the air), and nothing coming at the mech
  // but what is being tried.
  const waiting = (g) => Object.assign(g.boss, { ai: 'intro', aiT: 1e9, finT: 1e9 });
  const about = (g, attack) => { const b = g.boss; Object.assign(b, { ai: 'roam', aiT: 0, restT: 0, next: DISH_ATTACKS[b.phase].indexOf(attack), planT: 1e9, dodgeT: 1e9, finT: 1e9 }); return b; };
  const quiet = (g) => { g.eShots.length = 0; g.lines.length = 0; };
  const pinned = (g, at, mech) => (q) => {
    quiet(q);
    const b = q.boss;
    if (b && at) { put(b, at[0], at[1], at[2] ?? FLOOR); b.dashT = 0; b.grounded = (at[2] ?? FLOOR) === FLOOR; b.groundY = A.floorY; }
    if (mech) put(q.player, ...(typeof mech === 'function' ? mech(q) : mech));
    return NONE;
  };

  // --- The place
  const cover = A.cover, mount = named(cover, 'mount')[0], bowl = named(cover, 'bowl');
  ok('the dish is a dome 120 across the floor\'s radius, with the rival in it, tried as practice; only stage 6 comes to it, on its way', yard.trial === 'arena' && A.shape === 'dome' && A.radius === 120 && A.look === 'dish' && A.boss === 'rival' && A.duel === 'dish'
    && STAGE_NAMES.map((_, i) => makeStage(i + 1)).filter((st) => st.arenas.some((q) => q.duel === 'dish')).map((st) => st.number).join() === '6');
  ok('...its music is stage 6\'s, the mid-boss\'s track', A.music === 'starfall' && A.cue === 'mid' && !!SUITES.starfall && !!SUITES.starfall.mid);
  ok('the mount is 24 across and 34 high, a little off the middle, and the great blade does not go through it',
    !!mount && mount.s1 - mount.s0 === 24 && mount.x1 - mount.x0 === 24 && mount.y0 === A.floorY && mount.y1 - A.floorY === 34 && mount.heavy
    && Math.hypot((mount.s0 + mount.s1) / 2 - A.cs, (mount.x0 + mount.x1) / 2 - A.cx) > 5);
  ok('the bowl is 70 across, off the floor over the middle, heavy as well, and in nothing else', bowl.length > 20 && Math.abs(span(bowl, 'x') - 2 * B.radius) < 1.5
    && bowl.every((o) => o.heavy && o.y0 > A.floorY + 25 && o.y1 > o.y0 && !cover.some((q) => q.name !== 'bowl' && overlaps(o, q)))
    && underBowl({ arenaObstacles: cover }, A.cs, A.cx) !== null);
  {
    const lowest = (keep) => Math.min(...bowl.filter(keep).map((o) => o.y0));
    ok('...tipped back, its rim lower towards the gate than away from it', lowest((o) => o.s1 < A.cs + M.s - 20) < lowest((o) => o.s0 > A.cs + M.s + 20) - 15);
  }
  ok('the rest of the cover: two generators, a bunker and two small dishes, all standing on the floor and none of them heavy',
    named(cover, 'generator').length === 2 && named(cover, 'bunker').length === 1 && named(cover, 'minidish').length === 2
    && cover.filter((o) => o.name !== 'bowl').every((o) => o.y0 === A.floorY && o.y1 < A.topY) && cover.filter((o) => o.heavy).every((o) => o.name === 'mount' || o.name === 'bowl'));
  ok('the way from the gate to where the rival waits is clear, under the bowl', cover.every((o) => o.y0 > A.floorY + 20 || !(o.x0 < A.cx + 4 && o.x1 > A.cx - 4 && o.s0 < A.cs + CFG.DISH_START[0])));
  {
    // Under the bowl is room to fly: up into it, the mech is stopped by its underside.
    const g = duel(); waiting(g);
    put(g.player, -12, -4);
    const top = underBowl(g, g.player.s, g.player.x);
    let high = -Infinity, inside = 0;
    watch(g, 4, { ...NONE, y: 1 }, (q) => { high = Math.max(high, q.player.y); if (q.arenaObstacles.some((o) => o.name === 'bowl' && q.player.s > o.s0 && q.player.s < o.s1 && q.player.x > o.x0 && q.player.x < o.x1 && q.player.y > o.y0 && q.player.y < o.y1)) inside++; });
    ok('under the bowl there is room to fly, and its underside is solid', top !== null && top - A.floorY > 30 && high < top && high > top - 4 && inside === 0, `${high.toFixed(1)} under ${top}`);
    const h = duel(); waiting(h);
    put(h.boss, 70, -4); put(h.player, -20, -4);
    watch(h, 2, { ...NONE, throttle: 1 });
    ok('...and the mount is solid', h.player.s < mount.s0 && h.player.s > mount.s0 - CFG.PLAYER_RADIUS - 0.5);
  }

  // --- The rival as it comes back
  let g = duel(), b = g.boss;
  ok('the rival has the deck\'s hit points and a fifth more', b.kind === 'rival' && b.dish && b.hp === Math.round(CFG.RIVAL_HP * 1.2) && CFG.DISH_HP === 1.2 && duel({ threat: 12 }).boss.hp > b.hp * 1.3);
  ok('it waits at the mount\'s foot, its back to the gate', b.ai === 'intro' && b.s === A.cs + CFG.DISH_START[0] && b.x === A.cx + CFG.DISH_START[1] && b.face.s === 1 && b.fins.length === 4);
  {
    // The mech in the middle, doing nothing: what it does, half and half.
    const turns = [], flown = [0, 0, 0];
    g = duel(); b = g.boss; g.player.hull = 1e9;
    let all = watch(g, 40, pinned(g, null, [-30, 20]), (q) => { flown[q.boss.phase] = Math.max(flown[q.boss.phase], q.boss.fins.filter((f) => f.state !== 'home').length); });
    turns.push(...of(all, 'windup').map((e) => e.attack));
    const up = g.dish.arm === 'up' && !g.arenaObstacles.some((o) => o.name === 'arm');
    b.hp = Math.floor(b.maxHp / 2);
    all = watch(g, 40, pinned(g, null, [-30, 20]), (q) => { flown[q.boss.phase] = Math.max(flown[q.boss.phase], q.boss.fins.filter((f) => f.state !== 'home').length); });
    const later = of(all, 'windup').map((e) => e.attack);
    ok('its fins fly: two above half its hit points, all four below', flown[1] === 2 && flown[2] === 4 && b.phase === 2, flown.join(' '));
    ok('above half its hit points the feed arm stays up', up);
    ok('the cut is one of its attacks, in both halves', turns.includes('cut') && later.includes('cut') && later.includes('swarm') && turns.every((k) => ['volley', 'rush', 'cut'].includes(k)), `${turns.join(' ')} | ${later.join(' ')}`);
  }

  // --- The cut. The rival about to cut, held where it is, and the mech held too.
  const cutAt = (at, mech, opts = {}) => {
    const h = duel(); if (opts.phase2) { h.boss.phase = 2; h.boss.hp = Math.floor(h.boss.maxHp / 3); }
    about(h, 'cut');
    const left = h.player.hull;
    const hold = pinned(h, at, mech);
    const all = watch(h, opts.secs ?? CFG.RIVAL_WINDUP.cut + CFG.CUT_SWEEP + 0.3, (q, i) => { const input = hold(q, i); return opts.input ? opts.input(q, i) : input; }, opts.each);
    return { h, all, lost: left - h.player.hull, hurts: of(all, 'hurt').map((e) => e.kind) };
  };
  {
    const r = cutAt([-80, 0], [-68, 0]), w = of(r.all, 'windup')[0], lock = of(r.all, 'cutlock')[0], cut = of(r.all, 'cut')[0], open = of(r.all, 'open')[0];
    ok('the cut is announced, and its fan locks before the blade comes through', !!w && w.attack === 'cut' && !!lock && !!cut && Math.abs(cut.at - w.at - CFG.RIVAL_WINDUP.cut) < 1.5 * DT && Math.abs(cut.at - lock.at - CFG.CUT_LOCK) < 1.5 * DT && CFG.RIVAL_WINDUP.cut >= 1);
    ok('in the fan, at its height, the mech loses two hull', r.lost === CFG.CUT_DAMAGE && CFG.CUT_DAMAGE === 2 && r.hurts.join() === 'cut', `${r.lost}: ${r.hurts.join()}`);
    ok('...and after it the rival is open, for longer than after a rush', !!open && !open.parried && open.at - cut.at <= CFG.CUT_SWEEP + 1.5 * DT && r.h.boss.ai === 'open' && CFG.CUT_OPEN > CFG.RIVAL_OPEN);
  }
  ok('the fan is a third of a circle, 30 deep, and hurts within 6 of the blade\'s height', Math.abs(CFG.CUT_HALF * 2 - 2 * Math.PI / 3) < EPS && CFG.CUT_REACH === 30 && CFG.CUT_HIGH === 6);
  ok('over the blade\'s height, the mech loses nothing', cutAt([-80, 0], [-68, 0, FLOOR + CFG.CUT_HIGH + 2]).lost === 0);
  ok('...nor under it, when it is flown high', cutAt([-80, 0, FLOOR + CFG.CUT_HIGH + 8], [-68, 0]).lost === 0);
  ok('...nor out of its reach', cutAt([-80, 0], [-80 + CFG.CUT_REACH + 3, 0]).lost === 0);
  {
    // Moved aside once it has locked: the fan stays where it was.
    let locked = null;
    const r = cutAt([-80, 0], (q) => (locked !== null && q.t > locked ? [-80, -14] : [-68, 0]), { each: (q) => { if (locked === null && q.events.some((e) => e.type === 'cutlock')) locked = q.t; } });
    ok('...nor once it has left the fan after it locked', locked !== null && r.lost === 0);
  }
  {
    // Low cover is no help: behind a generator, at the floor.
    const gen = named(cover, 'generator').find((o) => o.x1 - o.x0 < o.s1 - o.s0), gs = (gen.s0 + gen.s1) / 2 - A.cs, gx = gen.x0 - A.cx;
    const at = [gs, gx - 12], mech = [gs, gen.x1 - A.cx + 4];
    const line = { s: A.cs + at[0], x: A.cx + at[1], y: FLOOR, ds: 0, dx: 1, dy: 0 }, d = mech[1] - at[1];
    const r = cutAt(at, mech);
    ok('low cover that stops a shot does not stop the cut', beamLength(cover, line, d) < d - 1 && d < CFG.CUT_REACH && r.lost === CFG.CUT_DAMAGE, `${r.lost}`);
  }
  {
    // The mount does: the rival at one corner of it, the mech past the other.
    const at = [mount.s0 - A.cs - 3, mount.x0 - A.cx + 6], mech = [(mount.s0 + mount.s1) / 2 - A.cs + 3, mount.x1 - A.cx + 4];
    let seen = false;
    const r = cutAt(at, mech, { each: (q) => { if (q.cut && q.cut.state === 'cut') seen = seen || inFan(q.cut, q.player); } });
    ok('the mount stops it', seen && r.lost === 0 && of(r.all, 'cut').length === 1);
  }
  {
    // The parry does not turn it.
    const r = cutAt([-80, 0], [-71, 0], { input: (q, i) => ({ ...NONE, blade: i % 12 < 6 }) });
    ok('swinging the blade at it does not parry it', r.lost === CFG.CUT_DAMAGE && !of(r.all, 'parry').length && of(r.all, 'cut').length === 1);
  }
  {
    // Below half, twice: the second on the way back, with a shorter warning.
    const r = cutAt([-80, 0], [-68, 0], { phase2: true, each: (q) => { q.player.inv = 0; }, secs: CFG.RIVAL_WINDUP.cut + CFG.CUT_SWEEP + CFG.CUT_AGAIN + CFG.CUT_SWEEP + 0.3 });
    const cuts = of(r.all, 'cut'), ups = of(r.all, 'windup');
    ok('below half it cuts twice, the second the other way, on a shorter warning', cuts.length === 2 && cuts[0].way === -cuts[1].way && ups.length === 2 && ups[1].again && ups[1].time === CFG.CUT_AGAIN && r.lost === 2 * CFG.CUT_DAMAGE, `${cuts.length} cuts, ${r.lost} lost`);
  }
  {
    // What the HUD's box says: the fan, and whether the mech is clear of it.
    const h = duel(); about(h, 'cut'); put(h.boss, -80, 0); put(h.player, -68, 0);
    watch(h, 0.2, pinned(h, [-80, 0], [-68, 0]));
    const inIt = dishWarning(h);
    put(h.player, -68, 0, FLOOR + CFG.CUT_HIGH + 2);
    const over = dishWarning(h);
    ok('the HUD\'s box tells of the cut, and whether the mech is clear of it', inIt && inIt.what === 'cut' && !inIt.safe && inIt.t > 0 && over && over.what === 'cut' && over.safe);
  }

  // --- Panels: what the dish stops shakes it
  {
    const h = duel(); waiting(h);
    put(h.player, -12, 12);
    const top = underBowl(h, h.player.s, h.player.x);
    shake(h, h.player.s - 30, h.player.x, FLOOR); shake(h, h.player.s - 30, h.player.x, FLOOR);
    const m = h.guns[0];
    ok('shaken, the dish lets a panel go, onto a circle marked under it, over the mech if the mech is under it', h.guns.length === 1 && m.panel === 0 && m.r === CFG.PANEL_RADIUS && m.fuse === CFG.PANEL_FUSE
      && inMark(m, h.player.s, h.player.x) && m.top === top && of(h.events, 'panelmark').length === 1 && of(h.events, 'dishshake').length === 2);
    h.events.length = 0;
    const left = h.player.hull, all = watch(h, CFG.PANEL_FUSE + 0.1, pinned(h, null, [-12, 12]));
    const land = of(all, 'panelland')[0];
    ok('...it lands PANEL_FUSE later, and the mech under it loses a hull', !!land && Math.abs(land.at - CFG.PANEL_FUSE) < 2 * DT && left - h.player.hull === CFG.PANEL_DAMAGE && of(all, 'hurt')[0].kind === 'panel');
    const k = duel(); waiting(k);
    put(k.player, -12, 12); shake(k, k.player.s - 30, k.player.x, FLOOR);
    const kept = k.player.hull;
    watch(k, CFG.PANEL_FUSE + 0.1, pinned(k, null, [-12, 12 + CFG.PANEL_RADIUS + 3]));
    ok('...and nothing out of its circle', k.player.hull === kept && k.guns.length === 0);
    const far = duel(); waiting(far);
    put(far.player, -80, 0); shake(far, A.cs + 30, A.cx + 25, FLOOR + 10);
    const n = far.guns[0];
    ok('...a mech not under it, it comes down under the bowl near where it was struck, not onto the mount', !!n && underBowl(far, n.s, n.x) !== null && !(n.s > mount.s0 && n.s < mount.s1 && n.x > mount.x0 && n.x < mount.x1) && !inMark(n, far.player.s, far.player.x));
  }
  {
    // Hiding behind the mount while it shoots: the dish pays for it.
    const h = duel();
    const all = watch(h, 40, (q) => { put(q.player, mount.s1 - A.cs + 3, (mount.x0 + mount.x1) / 2 - A.cx); return NONE; });
    const shakes = of(all, 'dishshake'), marks = of(all, 'panelmark');
    ok('a mech that hides behind the mount brings panels down', shakes.length > 3 && marks.length > 0 && marks.length <= shakes.length, `${shakes.length} shakes, ${marks.length} panels`);
  }

  // --- The arm: at half it comes down and lies there as cover
  {
    const ARM = CFG.DISH_ARM;
    // Brought to half, and then held waiting once it has changed.
    const half = () => { const h = duel(); Object.assign(h.boss, { ai: 'roam', aiT: 0, restT: 1e9, finT: 1e9, hp: Math.floor(h.boss.maxHp / 2) }); return h; };
    const after = (q) => { q.player.inv = 0; if (q.boss.phase === 2) waiting(q); };
    const h = half();
    let mark = null;
    const all = watch(h, CFG.RIVAL_SHIFT + CFG.ARM_FUSE + 0.5, pinned(h, null, [ARM.s, ARM.x]), (q) => { after(q); mark = mark || q.guns.find((m) => m.arm) || null; });
    const broke = of(all, 'armbreak')[0], down = of(all, 'armdown')[0], phase = of(all, 'phase')[0];
    const arm = h.arenaObstacles.find((o) => o.name === 'arm');
    ok('at half it breaks off as the rival changes, and comes down across a marked strip', !!phase && !!broke && broke.at - phase.at < 2 * DT && !!mark && inMark(mark, A.cs + ARM.s, A.cx + ARM.x) && !!down && Math.abs(down.at - broke.at - CFG.ARM_FUSE) < 2 * DT);
    ok('...a mech on the strip loses two hull', of(all, 'hurt').map((e) => e.kind).join() === 'arm' && CFG.ARM_DAMAGE === 2);
    ok('...and then it lies there, long and low, cover on the floor in the dome', !!arm && arm.y0 === A.floorY && arm.y1 - A.floorY === ARM.h && arm.x1 - arm.x0 > 5 * (arm.s1 - arm.s0)
      && [[arm.s0, arm.x0], [arm.s0, arm.x1], [arm.s1, arm.x0], [arm.s1, arm.x1]].every(([s, x]) => Math.hypot(s - A.cs, x - A.cx) < A.radius - 4)
      && !cover.some((o) => overlaps(o, arm)));
    const line = { s: (arm.s0 + arm.s1) / 2 - 20, x: (arm.x0 + arm.x1) / 2, y: A.floorY + 2, ds: 1, dx: 0, dy: 0 };
    ok('...that stops a shot', beamLength(h.arenaObstacles, line, 40) < 20 && beamLength(cover, line, 40) >= 40 - EPS);
    const k = half(), kept = k.player.hull;
    watch(k, CFG.RIVAL_SHIFT + CFG.ARM_FUSE + 0.5, pinned(k, null, [ARM.s - ARM.hs - 8, ARM.x]), after);
    ok('...and nothing off the strip', k.player.hull === kept && k.dish.arm === 'down');
  }

  // --- The end: thrown into the mount, the bowl comes down, the rival goes
  {
    ok('shot at for two minutes, down to its last few hit points, the rival leaves the dish standing', (() => {
      const h = duel(); h.player.hull = 1e9;
      watch(h, 120, (q) => { pinned(q, null, [-40, 30])(q); if (q.boss) q.boss.hp = Math.max(20, q.boss.hp); return { ...NONE, auto: true }; });
      return h.state === 'play' && h.dish.fall === 'up' && named(h.arenaObstacles, 'bowl').length === bowl.length && h.boss && h.boss.hp > 0;
    })());
    const [fs, fx, fr] = CFG.DISH_FALL_AT;
    const end = (mech) => {
      const h = duel(); watch(h, 3, pinned(h, null, [-60, 30]));
      h.boss.hp = 0;
      // (What it cost is counted as it lands: the repair in the wreck mends it.)
      let gone = null, open = null, lost = null;
      const left = h.player.hull;
      const all = watch(h, 30, pinned(h, null, mech), (q) => {
        for (const e of q.events) { if (e.type === 'rivalgone') gone = q.t; if (e.type === 'dishdown') lost = left - q.player.hull; }
        if (open === null && q.exit && q.exit.open >= 1) open = q.t;
      });
      return { h, all, gone, open, lost };
    };
    const r = end([fs, fx]), at = (type) => (of(r.all, type)[0] || { at: NaN }).at;
    const thrown = at('thrown'), give = at('mountgive'), mark = at('dishmark'), down = at('dishdown'), up = at('aceup');
    ok('beaten, the rival is thrown into the mount, the mount gives, and the bowl comes down on a marked circle',
      Math.abs(give - thrown - CFG.DISH_THROWN) < 2 * DT && Math.abs(mark - give - CFG.DISH_GIVE) < 2 * DT && Math.abs(down - mark - CFG.DISH_FALL) < 2 * DT && of(r.all, 'dishmark')[0].r === fr);
    ok('...the mech under it loses two hull', r.lost === CFG.DISH_FALL_DAMAGE && CFG.DISH_FALL_DAMAGE === 2 && of(r.all, 'hurt').every((e) => e.kind === 'dish'), `${r.lost}`);
    const obs = r.h.arenaObstacles, stump = named(obs, 'stump')[0], wreck = named(obs, 'wreck')[0];
    ok('...then the bowl lies there as cover, and the mount is a stump', !named(obs, 'bowl').length && !named(obs, 'mount').length && !!stump && stump.y1 - A.floorY === CFG.DISH_STUMP && !!wreck && wreck.y0 === A.floorY
      && Math.hypot((wreck.s0 + wreck.s1) / 2 - A.cs - fs, (wreck.x0 + wreck.x1) / 2 - A.cx - fx) < EPS);
    const drops = of(r.all, 'drop');
    ok('...with a repair in the wreck and a power pickup by it', r.h.pickups.some((u) => u.kind === 'repair') && r.h.pickups.some((u) => u.kind === 'power') || (drops.some((e) => e.kind === 'repair') && drops.some((e) => e.kind === 'power')),
      r.h.pickups.map((u) => u.kind).join());
    ok('the rival gets up out of it, looks up, and goes straight up', up - down > CFG.DISH_UP - 2 * DT && of(r.all, 'aceup')[0].away && r.gone !== null && r.gone - up > CFG.DISH_LOOK - DT && !r.h.boss);
    // Its dome is out, but the way on over the far rim (arena.js) is not open
    // until the rival has gone; and the mech that stays is still there.
    ok('...and the way on is not open until it has gone, nor is the fight over while the mech stays', r.open !== null && r.open >= r.gone && r.h.state === 'play' && r.h.mode === 'arena');
    const s = end([-60, 30]);
    ok('out from under it, the mech loses nothing', s.lost === 0 && s.h.exit && s.h.exit.open >= 1);
  }

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => {
    const h = createSim(yard, { startArena: true, ...opts });
    h.armed = 0;
    for (let i = 0; i < Math.round(300 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); for (const e of h.events) if (e.type === 'hit' && (e.blade || e.laser)) h.armed++; h.events.length = 0; }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear' && h.dish.fall === 'down' && h.armed === 0;
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot beats the rival at the dish, with the rifle alone, and the dish comes down', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => NONE, { seed }));
  ok('doing nothing loses it, and the dish stays up', idle.every((h) => h.state === 'dead' && h.dish.fall === 'up'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), twice = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === twice.t && one.score === twice.score && one.state === 'clear');
  console.log(`the dish against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}

// --- The core, and the crab (src/crab.js) -------------------------------------------
// Like the plaza and the storm, the core is tried in stage 1's place as
// practice, until stage 6 can be flown.
{
  const core = makeStage(1, { arena: 'core' }), A = core.arena, EPS = 1e-6;
  const [HF, HR, HU] = CFG.CRAB_HULL, STAND = CFG.ARENA_STAND;
  const bout = (opts = {}) => { const g = createSim(core, { startArena: true, ...opts }); g.player.hull = g.player.maxHull = 100; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < Math.round(seconds / DT) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events.map((e) => ({ ...e, at: g.t }))); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, NONE, DT); g.events.length = 0; } return cond(g); };
  const put = (g, q) => Object.assign(g.player, { s: q.s, x: q.x, y: q.y, vs: 0, vx: 0, vy: 0 });
  const dist = (a, b) => Math.hypot(a.s - b.s, a.x - b.x, a.y - b.y);
  const flat = (a, b) => Math.hypot(a.s - b.s, a.x - b.x);
  const mid = (o) => ({ s: (o.s0 + o.s1) / 2, x: (o.x0 + o.x1) / 2 });
  // Held at a place (a function of the fight, or fixed), nothing shot at it but
  // what is being tried: no mites, no small shots.
  const hold = (where, more = {}) => (q) => {
    if (where) put(q, typeof where === 'function' ? where(q) : where);
    if (more.quiet !== false) { q.eShots.length = 0; const c = q.boss; if (c) { q.enemies = q.enemies.filter((e) => !e.mite); c.mites = []; c.queue = []; c.parts = c.parts.filter((e) => !e.mite); c.miteT = 1e9; } }
    if (more.dash) q.player.dashInv = CFG.DASH_INV;
    return NONE;
  };
  // Is anything in the room's cover between these two? Worked out here, not
  // with the rules' own test.
  const hidden = (cover, a, b) => cover.some((o) => {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.s, b.s - a.s, o.s0, o.s1], [a.x, b.x - a.x, o.x0, o.x1], [a.y, b.y - a.y, o.y0, o.y1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
      let u = (lo - p) / d, v = (hi - p) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    }
    return t0 < t1;
  });
  // The next attack in turn is `attack`, now.
  const next = (g, attack) => { const c = g.boss, list = c.phase === 2 ? CFG.CRAB_FACE_ATTACKS : CFG.CRAB_ATTACKS; c.act = 'rest'; c.actT = 0; c.turn = list.indexOf(attack); };
  const fighting = (opts) => { const g = bout(opts); until(g, (q) => q.boss.ai === 'fight'); return g; };
  // Both claws gone and its face open.
  const faced = (opts) => { const g = fighting(opts); for (const e of g.boss.claws) e.hp = 0; until(g, (q) => q.boss.ai === 'face' && !q.boss.thrown.length, 30); return g; };

  ok('the core is a drum with the crab in it, as practice', core.trial === 'arena' && A.shape === 'drum' && A.look === 'core' && A.boss === 'crab' && !!BOSSES.crab);
  ok('only stage 6 comes to it, at its end', STAGE_NAMES.map((_, i) => makeStage(i + 1)).filter((st) => st.arenas.some((q) => q.boss === 'crab')).map((st) => st.number).join() === '6'
    && makeStage(6).arenas.at(-1).boss === 'crab');
  const rods = A.cover;
  ok('its cover is six rods in a ring, standing on the floor, taller than the crab', rods.length === 6 && rods.every((o, i) => o.name === 'rod' && o.rod === i && o.y0 === A.floorY && o.y1 - A.floorY > 2 * HU + CFG.CRAB_LIFT + 10)
    && rods.every((o) => Math.abs(flat(mid(o), { s: A.cs, x: A.cx }) - rods.reduce((t, q) => t + flat(mid(q), { s: A.cs, x: A.cx }), 0) / 6) < 1));

  // --- As it stands
  let g = bout(), c = g.boss, p = g.player, all;
  ok('the crab is one boss: two claws, and a face shut behind them', c.kind === 'crab' && c.claws.length === 2 && c.face && !c.core && c.wreck);
  ok('...the claws are what can be locked, and the lock starts on the nearer', g.enemies.length === 2 && g.enemies.every((e) => e.type === 'claw' && c.parts.includes(e)) && c.claws.includes(g.target) && c.claws.every((e) => dist(e, p) >= dist(g.target, p) - EPS));
  const hung = c.hull.y - A.floorY;
  all = watch(g, CFG.CRAB_INTRO - 2 * DT);
  ok('it hangs over the well, lets go and lands there, and waits while the mech comes in', hung > 2 * HU + 20 && of(all, 'crabland').length === 1 && !of(all, 'windup').length && c.ai === 'intro' && Math.hypot(c.hull.s - A.cs, c.hull.x - A.cx) < EPS);
  ok('its shell is 44 wide and 30 from front to back, and the block of it reaches the floor: there is no room under it', 2 * HR === 44 && 2 * HF === 30 && Math.abs(c.hull.y - HU - A.floorY) < EPS);

  // --- How it goes: sideways quickly, forward and back slowly, slow to turn
  ok('along its width it is a little slower than the mech flies; forward and back, slow; a quarter of the way round takes two seconds', CFG.CRAB_SIDE < CFG.ARENA_SPEED && CFG.CRAB_SIDE > 0.7 * CFG.ARENA_SPEED && CFG.CRAB_FORE < CFG.CRAB_SIDE / 3 && Math.abs(CFG.CRAB_TURN * 2 - Math.PI / 2) < EPS);
  {
    g = fighting(); c = g.boss;
    let side = 0, fore = 0, spin = 0, out = 0, inCover = 0, behindFired = 0;
    let head = Math.atan2(c.hull.hx, c.hull.hs);
    // Round it, at 45 from its middle, at the mech's own speed.
    all = watch(g, 30, (q, i) => { const a = i * DT * CFG.ARENA_SPEED / 45; put(q, { s: q.boss.hull.s + Math.cos(a) * 45, x: q.boss.hull.x + Math.sin(a) * 45, y: A.floorY + 12 }); return NONE; }, (q) => {
      const h = q.boss.hull, now = Math.atan2(h.hx, h.hs);
      side = Math.max(side, Math.abs(q.boss.rv)); fore = Math.max(fore, Math.abs(q.boss.lv));
      if (!q.boss.laser) spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(now - head), Math.cos(now - head))) / DT);
      head = now;
      if (Math.hypot(h.s - A.cs, h.x - A.cx) > A.radius - CFG.CRAB_BODY) out++;
      if (q.arenaObstacles.some((o) => h.s > o.s0 - 1 && h.s < o.s1 + 1 && h.x > o.x0 - 1 && h.x < o.x1 + 1)) inCover++;
      for (const e of q.events) if (e.type === 'windup' && !crabBears(q.boss, q.player)) behindFired++;
    });
    ok('it walks no faster than that, and turns no faster', side <= CFG.CRAB_SIDE + EPS && fore <= CFG.CRAB_FORE + EPS && spin <= CFG.CRAB_TURN + EPS && side > CFG.CRAB_SIDE * 0.5, `${side.toFixed(1)} sideways, ${fore.toFixed(1)} forward, ${spin.toFixed(2)} rad/s`);
    ok('...so a mech going round it gets behind it, and from behind its claws do not begin on it', behindFired === 0 && of(all, 'windup').length < 30 * 0.4);
    ok('it stays in the room and out of the rods', out === 0 && inCover === 0);
  }
  // Behind it, nothing of the mech's hurts it.
  {
    g = fighting(); c = g.boss;
    const hs = c.hull.hs, hx = c.hull.hx, claw = g.target, hp = claw.hp;
    all = watch(g, 4, (q) => { q.boss.hull.hs = hs; q.boss.hull.hx = hx; hold(onShell(q.boss.hull, [-HF - 25, 0, 2]))(q); return { ...NONE, auto: true }; });
    ok('behind it, shots at a claw are turned aside by its shell', claw.hp === hp && of(all, 'deflect').length > 5);
  }

  // --- The claws' attacks
  // Lasers: two lines, a third of a second apart; one at the mech, one where it will be.
  const front = (q) => onShell(q.boss.hull, [70, 0, 0]);
  g = fighting(); next(g, 'lasers');
  let lines = 0, aimed = [];
  all = watch(g, 3, hold(front), (q) => { lines = Math.max(lines, q.lines.filter((L) => L.claw && L.kind === 'laser').length); });
  const fires = of(all, 'clawfire');
  ok('claw lasers: a line from each claw, locked and fired a third of a second apart', lines === 2 && of(all, 'clawlock').length === 2 && fires.length === 2 && Math.abs(fires[1].at - fires[0].at - CFG.CRAB_LASER_AGAIN) < 2 * DT);
  ok('...a mech that holds still in their way loses a hull', g.player.hull === 100 - CFG.CRAB_LASER_DAMAGE && of(all, 'hurt').length === 1, `${100 - g.player.hull}`);
  g = fighting(); next(g, 'lasers');
  all = watch(g, 3, hold(front, { dash: true }));
  ok('...and nothing dashing through them', g.player.hull === 100 && of(all, 'clawfire').length === 2);
  // Behind a rod, from the claws: the rod stops the lines.
  {
    g = fighting(); c = g.boss;
    const o = rods.reduce((m, q) => (flat(mid(q), c.hull) < flat(mid(m), c.hull) ? q : m)), m = mid(o), d = flat(m, c.hull);
    const behind = { s: m.s + (m.s - c.hull.s) / d * 6, x: m.x + (m.x - c.hull.x) / d * 6, y: A.floorY + STAND };
    next(g, 'lasers');
    all = watch(g, 4, hold(behind));
    ok('...nor behind a rod: cover stops a line', g.player.hull === 100 && of(all, 'clawfire').length >= 1);
  }
  // Scissors: both claws, flat at the mech's height, closing on it.
  g = fighting(); next(g, 'scissors');
  let flatLines = true, two = 0;
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME + 0.3, hold(front), (q) => { const ls = q.lines.filter((L) => L.kind === 'scissor'); two = Math.max(two, ls.length); if (ls.some((L) => L.dy !== 0 || Math.abs(L.y - q.player.y) > EPS)) flatLines = false; });
  ok('scissors: both claws fire flat at the mech\'s height, and close on a mech that stays in their plane', two === 2 && flatLines && of(all, 'scissors').length === 1 && g.player.hull === 100 - CFG.CRAB_SCISSOR_DAMAGE);
  g = fighting(); next(g, 'scissors');
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME + 0.3, hold((q) => { const f = front(q); if (q.boss.cut && q.boss.cut.locked) f.y += SCISSOR_CLEAR + 1; return f; }));
  ok('...and not on one that climbs out of it once it is locked', g.player.hull === 100 && of(all, 'scissorlock').length === 1);
  // One claw left: a single beam sweeping across.
  g = fighting(); c = g.boss; c.claws[0].hp = 0; watch(g, DT); next(g, 'scissors');
  two = 9;
  all = watch(g, CFG.CRAB_WINDUP.scissors + CFG.CRAB_SCISSOR_TIME * 1.5, hold(front), (q) => { const n = q.lines.filter((L) => L.kind === 'scissor').length; if (n) two = Math.min(two, n); });
  ok('...with one claw, a single beam sweeps across', two === 1 && of(all, 'scissors').length === 1);
  // The snap: for a mech in close to a claw.
  {
    g = fighting(); c = g.boss;
    const e = c.claws[1], near = (q) => { const t = q.boss.claws[1].tip; return { s: t.s + q.boss.hull.hs * 10, x: t.x + q.boss.hull.hx * 10, y: t.y }; };
    next(g, 'lasers');
    let spot = null;
    all = watch(g, CFG.CRAB_WINDUP.snap + 0.3, (q) => { if (!spot || !q.boss.mark || !q.boss.mark.locked) spot = near(q); return hold(spot)(q); });
    ok('the snap: within reach of a claw it draws back, the space is marked, and it snaps shut there: two hull', of(all, 'snaplock').length === 1 && of(all, 'snap').length === 1 && !of(all, 'clawfire').length && g.player.hull === 100 - CFG.CRAB_SNAP_DAMAGE && of(all, 'hurt')[0].kind === 'snap');
    ok('...and the claw is stuck where it snapped for a second', e.stuck > CFG.CRAB_SNAP_STUCK - 0.35 && dist(e.tip, of(all, 'snap')[0]) < EPS);
    const tip = { ...e.tip }, h0 = { ...c.hull };
    watch(g, CFG.CRAB_SNAP_STUCK - 0.35, hold({ s: A.cs - 120, x: A.cx, y: A.floorY + 20 }));
    ok('...not moving, whatever the mech does, and the crab pinned by it: it neither turns nor walks', dist(e.tip, tip) < EPS && c.hull.hs === h0.hs && c.hull.hx === h0.hx && flat(c.hull, h0) < 0.5);
    g = fighting(); next(g, 'lasers'); spot = null;
    all = watch(g, CFG.CRAB_WINDUP.snap + 0.3, (q) => { if (!spot || !q.boss.mark) spot = near(q); const at = q.boss.mark && q.boss.mark.locked ? { ...spot, y: spot.y + CFG.CRAB_SNAP_RADIUS + 2 } : spot; return hold(at)(q); });
    ok('...and a mech that gets off the mark once it locks loses nothing', g.player.hull === 100 && of(all, 'snap').length === 1);
  }

  // --- A claw destroyed
  {
    g = fighting(); c = g.boss; p = g.player;
    const gone = g.target, other = c.claws.find((e) => e !== gone), from = { s: c.hull.s, x: c.hull.x };
    gone.hp = 0;
    all = watch(g, DT, hold(null));
    const q = c.thrown[0];
    ok('a claw destroyed is one enemy fewer, and the lock moves on to the other', g.target === other && g.enemies.length === 1 && g.kills === 1 && of(all, 'clawoff').length === 1 && c.parts.every((e) => e !== gone));
    ok('...and the crab fights on', c.ai === 'fight' && g.boss === c && c.phase === 1);
    const o = q.box, m = mid(o), r = flat(m, from), wall = [[o.s0, o.x0], [o.s0, o.x1], [o.s1, o.x0], [o.s1, o.x1]].every(([s, x]) => Math.hypot(s - A.cs, x - A.cx) < A.radius - 1);
    ok('it is thrown clear: 50 to 70 from the crab, clear of the wall, the rods and the well', r >= CFG.CRAB_THROW[0] - EPS && r <= CFG.CRAB_THROW[1] + EPS && wall && Math.hypot(m.s - A.cs, m.x - A.cx) > 25 + 10
      && rods.every((k) => o.s0 > k.s1 + 2 || o.s1 < k.s0 - 2 || o.x0 > k.x1 + 2 || o.x1 < k.x0 - 2), `${r.toFixed(1)} away`);
    ok('...a block about 20 long, 10 wide and 12 high', Math.abs(Math.max(o.s1 - o.s0, o.x1 - o.x0) - 20) < EPS && Math.abs(Math.min(o.s1 - o.s0, o.x1 - o.x0) - 10) < EPS && Math.abs(o.y1 - o.y0 - 12) < EPS && o.y0 === A.floorY);
    const before = g.pickups.length;
    all = watch(g, CFG.CRAB_THROW_TIME + 0.1, hold({ s: A.cs - 120, x: A.cx, y: A.floorY + 20 }));
    ok('...and lands where it was marked, and lies there: cover, with a repair on it', of(all, 'clawland').length === 1 && c.fallen.includes(o) && g.arenaObstacles.includes(o) && g.pickups.length === before + 1 && g.pickups.at(-1).kind === 'repair');
    // Under it, and beside it.
    const under = (off) => { const h = fighting(); h.boss.claws[0].hp = 0; watch(h, DT, hold(null)); const b = h.boss.thrown[0].box, w = mid(b), ev = watch(h, CFG.CRAB_THROW_TIME + 0.2, hold({ s: w.s + off, x: w.x, y: A.floorY + STAND })); return of(ev, 'hurt').filter((e) => e.kind === 'crush').length * CFG.CRAB_FALL_DAMAGE; };
    ok('what is under it as it comes down loses two hull; beside it, nothing', under(0) === 2 && under(18) === 0);
  }

  // --- The mites
  {
    g = bout({ seed: 3 }); c = g.boss; g.player.hull = 1e9;
    let most = 0, shots = [], locked = false, gathering = 0, hatched = [];
    all = watch(g, 150, pilot, (q) => {
      const L = q.boss || q.leaving;
      most = Math.max(most, L.mites.length);
      if (q.target && q.target.mite) locked = true;
      for (const e of q.events) {
        if (e.type === 'efire' && e.mite) { shots.push(q.t); if (L.laser && L.laser.state === 'gather') gathering++; }
        if (e.type === 'hatches') hatched.push(e.n);
      }
    });
    const gap = Math.min(...shots.slice(1).map((t, i) => t - shots[i]));
    ok('mites come out three at a time, and there are never more than six', most === CFG.CRAB_MITES_MOST && hatched.length >= 2 && hatched.every((n) => n >= 1 && n <= 3), `${most} at most`);
    ok('...they fire one shot at a time, no more than one from all of them in a second', shots.length > 10 && gap >= 1 - EPS, `${shots.length} shots, ${gap.toFixed(2)} s apart at least`);
    ok('...none while the lens gathers', gathering === 0);
    ok('...and the lock never goes to one by itself', !locked);
    g = fighting(); c = g.boss;
    until(g, (q) => q.boss.mites.length === 3 && q.boss.mites.every((e) => e.state === 'fly'), 15);
    ok('each is a part while it lives, an enemy of its own that can be locked', c.mites.length === 3 && c.mites.every((e) => c.parts.includes(e) && g.enemies.includes(e) && e.type === 'flyer'));
    let reached = false;
    for (let i = 0; i < 6 && !reached; i++) { g.target = nextPart(g); reached = g.target.mite; }
    ok('...that the lock control comes round to', reached);
    const m = c.mites[0]; m.hp = 0; watch(g, 2 * DT);
    ok('...and when one is shot down it is gone from the parts', !c.parts.includes(m) && !c.mites.includes(m));
    g = createSim(core, { startArena: true, seed: 3, threat: 12 }); g.player.hull = 1e9; shots = [];
    watch(g, 120, pilot, (q) => { for (const e of q.events) if (e.type === 'efire' && e.mite) shots.push(q.t); });
    ok('...at every threat', shots.length > 10 && shots.slice(1).every((t, i) => t - shots[i] >= 1 - EPS));
  }

  // --- The face: nothing while a claw is left
  {
    g = fighting(); c = g.boss; g.player.hull = 1e9;
    c.claws[0].hp = 0; c.claws[1].hp = c.claws[1].maxHp = 1e9;
    all = watch(g, 30, (q) => ({ ...pilot(q), lasers: true, fire: true }));
    ok('the face loses nothing while a claw is left: it is no part, and no enemy', c.face.hp === c.face.maxHp && !g.enemies.includes(c.face) && !c.parts.includes(c.face) && c.phase === 1);
    g = fighting(); c = g.boss;
    for (const e of c.claws) e.hp = 0;
    let atWell = null;
    all = watch(g, 12, hold(null), (q) => { if (!atWell && q.boss.ai === 'cables') atWell = Math.hypot(q.boss.hull.s - A.cs, q.boss.hull.x - A.cx); });
    ok('with both claws gone it backs onto the well, the cables take hold of it, and its face opens', of(all, 'crabshift').length === 1 && atWell !== null && atWell < 0.5 && of(all, 'cables').length === 1 && of(all, 'faceopen').length === 1 && c.ai === 'face');
    ok('...and the face is the fight: the boss\'s core, an enemy, locked', c.core === c.face && g.enemies.includes(c.face) && g.target === c.face && c.phase === 2 && c.parts[0] === c.face);
    ok('...the HUD has a bar for each claw, and the face\'s', c.bars.length === 3 && c.bars[2] === c.face);
  }

  // --- The great laser: nothing saves the mech from it but cover
  // Ready for it now, held at `where`; what it cost, and what came of it.
  const beam = (g, where, more = {}) => {
    const c = g.boss, h0 = g.player.hull, sh0 = g.player.shield;
    next(g, 'beam');
    let open = 0, shut = 0, safeSaid = 0, unsafeSaid = 0, lit = 0;
    const all = watch(g, CFG.CRAB_GATHER + CFG.CRAB_BEAM_TIME + 0.2, hold(where, more), (q) => {
      const z = q.boss && q.boss.laser;
      if (!z) return;
      const hid = hidden(q.arenaObstacles, lensOf(q.boss), q.player);
      if (z.state === 'fire') { if (hid) shut++; else open++; }
      const w = crabWarning(q);
      if (w && w.what === 'beam') { if (w.safe === hid) safeSaid++; else unsafeSaid++; }
      if (z.state === 'gather' && q.boss.face.amp > 1) lit++;
    });
    return { lost: h0 - g.player.hull, shield: sh0 - g.player.shield, all, open, shut, said: unsafeSaid === 0 && safeSaid > 0, lit };
  };
  {
    g = faced(); c = g.boss;
    const fallen = c.fallen.slice();
    ok('the claws lie where they fell, and are cover', fallen.length === 2 && fallen.every((o) => g.arenaObstacles.includes(o)));
    // Out in the open, everywhere: round the room, near and far, high and low.
    let places = 0, wrong = [];
    for (let k = 0; k < 12; k++) for (const r of [45, 80, 125]) for (const up of [STAND, 18, 40]) {
      const a = (k + 0.5) * Math.PI / 6, q = { s: A.cs + Math.cos(a) * r, x: A.cx + Math.sin(a) * r, y: A.floorY + up };
      const h = faced(); if (h.arenaObstacles.some((o) => q.s > o.s0 - 4 && q.s < o.s1 + 4 && q.x > o.x0 - 4 && q.x < o.x1 + 4)) continue;
      const b = beam(h, q);
      if (b.shut) continue;           // in some cover's shadow from where the lens fired
      places++;
      if (b.lost !== CFG.CRAB_BEAM_DAMAGE || !b.open || !b.said) wrong.push(`${k * 30 + 15}° at ${r}, ${up} up: lost ${b.lost}`);
    }
    ok('a mech in the open loses three hull to the great laser, anywhere in the room, near or far, high or low', places > 60 && !wrong.length, wrong.slice(0, 3).join('; ') || `${places} places`);
    const shielded = faced({ loadout: loadout({ ...baseParts(), armour: 2 }) }), open = { s: A.cs + 70, x: A.cx + 20, y: A.floorY + 18 };
    shielded.player.hull = 100;
    const sb = beam(shielded, open);
    ok('...shield or not: the energy shield does not take it', shielded.player.shieldMax > 0 && sb.lost === CFG.CRAB_BEAM_DAMAGE && sb.shield === 0);
    const db = beam(faced(), open, { dash: true });
    ok('...dashing or not', db.lost === CFG.CRAB_BEAM_DAMAGE);
    ok('...once to a beam', of(db.all, 'hurt').length === 1 && db.open > 30);
    // Behind it, at the start: it turns to face the mech as it gathers.
    const bb = (() => { const h = faced(); return beam(h, onShell(h.boss.hull, [-HF - 20, 0, 5])); })();
    ok('...behind the crab included: while it gathers it keeps its face on the mech', bb.lost === CFG.CRAB_BEAM_DAMAGE);
    // On its shell: thrown off, a hull, and then the beam.
    {
      const h = faced(); put(h, onShell(h.boss.hull, [-4, 0, HU + STAND])); h.player.grounded = true;
      watch(h, 0.2, hold(null));
      const sb2 = beam(h, null);
      ok('...on its shell included: it is live, and throws the mech off with a hull lost', of(sb2.all, 'shellthrow').length >= 1 && of(sb2.all, 'hurt').some((e) => e.kind === 'shell') && (sb2.open ? sb2.lost === CFG.CRAB_SHELL_DAMAGE + CFG.CRAB_BEAM_DAMAGE : true), `lost ${sb2.lost}`);
    }
    // Behind each rod and each claw, from the lens: nothing.
    const behind = (o) => (q) => {
      const L = lensOf(q.boss), m = mid(o), ds = m.s - L.s, dx = m.x - L.x, d = Math.hypot(ds, dx);
      const out = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d)));
      return { s: m.s + ds / d * (out + 3), x: m.x + dx / d * (out + 3), y: A.floorY + STAND };
    };
    const hid = [...g.arenaObstacles].map((o) => { const h = faced(), k = h.arenaObstacles.find((q) => q.s0 === o.s0 && q.x0 === o.x0); return { o: k, h, b: beam(h, behind(k)) }; });
    ok('a mech behind a rod or a claw loses nothing', hid.length === 8 && hid.every(({ b }) => b.lost === 0 && b.shut > 30 && !b.open && b.said), hid.map(({ o, b }) => `${o.name} ${b.lost}`).join(', '));
    ok('...and while it gathers, the face takes half as much again from everything', hid.every(({ b }) => b.lit > 0) && (() => { const h = faced(); const f = h.boss.face, hp = f.hp; harm(h, f, 10); return Math.abs(hp - f.hp - 10) < EPS; })());
    const rodHid = hid.filter(({ o }) => o.name === 'rod'), clawHid = hid.filter(({ o }) => o.name === 'claw');
    ok('a rod stands one beam: the one the mech hid behind falls as it ends', rodHid.every(({ o, h, b }) => of(b.all, 'rodfall').length === 1 && of(b.all, 'rodfall')[0].rod === o.rod && !h.arenaObstacles.includes(o)));
    const again = rodHid[0], spot = behind(again.o)(again.h);
    ok('...and the next beam finds the mech there', beam(again.h, spot).lost === CFG.CRAB_BEAM_DAMAGE);
    const cl = clawHid[0];
    const more = [1, 2, 3].map(() => beam(cl.h, behind(cl.o)));
    ok('a claw stands every beam', more.every((b) => b.lost === 0 && !of(b.all, 'rodfall').length) && cl.h.arenaObstacles.includes(cl.o));
    // Leaving the shadow while it burns is being seen.
    {
      const h = faced(), o = h.arenaObstacles.find((q) => q.name === 'claw');
      let t0 = null;
      const b = beam(h, (q) => { const at = behind(o)(q); if (q.boss.laser && q.boss.laser.state === 'fire') { t0 = t0 ?? q.t; if (q.t > t0 + 1) at.y += 30; } return at; });
      ok('...but leaving the shadow while it burns is being seen', b.lost === CFG.CRAB_BEAM_DAMAGE);
    }
  }
  // Below a third, twice.
  {
    g = faced(); c = g.boss; c.face.hp = c.face.maxHp * CFG.CRAB_TWICE - 1;
    all = watch(g, CFG.CRAB_GATHER + CFG.CRAB_BEAM_TIME + CFG.CRAB_TWICE_SCUTTLE + CFG.CRAB_TWICE_GATHER + CFG.CRAB_BEAM_TIME + 0.5, (q, i) => { if (i === 0) next(q, 'beam'); return hold({ s: A.cs + 100, x: A.cx, y: A.floorY + 40 })(q); });
    const gathers = of(all, 'gather'), fired = of(all, 'greatlaser');
    ok('below a third of the face, the beam comes twice: it scuttles and gathers again, in two seconds', gathers.length === 2 && fired.length === 2 && gathers[1].again && gathers[1].time === CFG.CRAB_TWICE_GATHER
      && fired[1].at - fired[0].at <= CFG.CRAB_BEAM_TIME + CFG.CRAB_TWICE_SCUTTLE + CFG.CRAB_TWICE_GATHER + 0.1 && of(all, 'scuttle').length >= 1, fired.map((e) => e.at.toFixed(1)).join(', '));
    // What the story is told of it (story.js): each beam as it ends, and the
    // face down to a third, once; here it is there while the lens is lit, so
    // that is told as the lens goes dark, after the beam.
    const done = of(all, 'laserdone'), third = of(all, 'facethird');
    ok('each beam is told as it ends, whether it saw the mech and how many rods stood it', done.length === 2 && done.every((e, i) => e.seen === true && e.rods === 0 && Math.abs(e.at - fired[i].at - CFG.CRAB_BEAM_TIME) < 2 * DT),
      JSON.stringify(done.map((e) => [e.seen, e.rods, e.at])));
    ok('...and the face down to a third once: if the lens is lit then, as it goes dark, after the beam is told', third.length === 1 && third[0].at === done[0].at && all.indexOf(third[0]) > all.indexOf(done[0]));
    const h = faced(), t0 = h.t;
    h.boss.face.hp = h.boss.face.maxHp * CFG.CRAB_TWICE - 1;
    const ev = watch(h, 1, hold({ s: A.cs + 100, x: A.cx, y: A.floorY + 40 }));
    ok('...and if it is dark, there and then', !h.boss.laser && of(ev, 'facethird').length === 1 && of(ev, 'facethird')[0].at - t0 < 2 * DT);
  }
  // Threat: more hit points, never a shorter wind-up, and the same room.
  {
    const strong = bout({ threat: 12 }), weak = bout();
    ok('threat gives the claws and the face more hit points', strong.boss.claws.every((e) => e.hp > weak.boss.claws[0].hp * 1.3) && strong.boss.face.hp > weak.boss.face.hp * 1.3);
    const h = faced({ threat: 12 }), b = beam(h, { s: A.cs + 70, x: A.cx + 20, y: A.floorY + 18 });
    ok('...but no wind-up shortens, the gathering least of all; and the beam still costs three hull', of(b.all, 'gather')[0].time === CFG.CRAB_GATHER && b.lost === CFG.CRAB_BEAM_DAMAGE && h.arenaObstacles.filter((o) => o.name === 'rod').length === 6);
    const w = fighting({ threat: 12 }); w.player.hull = 1e9;
    const ups = of(watch(w, 30, pilot), 'windup');
    ok('...of the claws\' either', ups.length > 3 && ups.every((e) => e.time === CFG.CRAB_WINDUP[e.attack]));
  }

  // --- The end: the face destroyed, it goes down the well
  {
    g = faced(); c = g.boss;
    c.face.hp = 0;
    let gone = null, clear = null, off = null, out = null, at = null, hurts = 0;
    all = watch(g, 24, hold(null), (q) => {
      for (const e of q.events) {
        if (e.type === 'crabgone') gone = q.t;
        if (e.type === 'flyoff') off = q.t;
        if (e.type === 'outofcore') out = q.t;
        if (e.type === 'hurt' && off !== null) hurts++;
        if (e.type === 'clear') { clear = q.t; at = { s: q.player.s, x: q.player.x, y: q.player.y }; }
      }
    });
    ok('with its face destroyed it goes down through the well', of(all, 'crabdown').length === 1 && of(all, 'crabsink').length === 1 && gone !== null && g.leaving === c && !g.boss);
    ok('...and the fight is not won until it has gone', g.state === 'clear' && clear > gone);
    ok('...then the mech turns and flies itself out the way it came in, through the gate, and the stage is clear once it is up the way in',
      off > gone && out > off && clear >= out && !!at && at.s < A.entryS - CFG.CRAB_OUT && Math.abs(at.x) < core.tubeHW(A.entryS) && Math.abs(at.y) < core.tubeHH(A.entryS) && hurts === 0,
      `gone ${gone}, off ${off}, out ${out}, clear ${clear}, at ${JSON.stringify(at)}`);
  }

  // --- The pilots win it, with the rifle alone; doing nothing loses it
  const fly = (pl, opts = {}) => { const h = createSim(core, { startArena: true, ...opts }); for (let i = 0; i < Math.round(300 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const won = (h) => h.state === 'clear';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the crab down, with the rifle alone', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => `${h.t} ${h.player.s} ${h.player.x} ${h.score}`)).size === runs.length);
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9, threat: 8 }), twice = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === twice.t && one.score === twice.score && one.state === 'clear');
  console.log(`the crab against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}

// --- Stage 6 put together: the dish on the way, the core at the end ---------------
// In the menu, the last stage. The dish is an arena in the middle
// of the path, left over its far rim once its dome is out; the core is at the
// end. A mech lost past the rim, or in the core, can take it up again from the
// lift-off or the core's gate (stage.places, sim.kept, opts.from in escape.js).
{
  const st = makeStage(6), [D, C] = st.arenas, level = threat(6, baseParts());
  ok('stage 6 is in the menu, the last stage, and is no longer practice', STAGE_LAST === 6 && STAGE_COUNT === 6 && STAGE_NAMES[5] === 'Starfall' && st.number === 6 && st.trial === false);
  // The end of the game: once it is clear, the last picture (art/ending.js),
  // in the dish's place, by itself for a while and then with the result over
  // it (main.js). Drawing it reads nothing of the run.
  const ends = Array.from({ length: STAGE_COUNT }, (_, i) => makeStage(i + 1)).filter((q) => q.ending);
  ok('the game ends with stage 6 alone, the last in the menu: once it is clear, the last picture', ends.length === 1 && ends[0].number === STAGE_COUNT && st.ending === true);
  ok('...drawn in its dish\'s place, after the mech has gone out of the core by the way in', st.arenas.some((a) => a.look === 'dish') && st.arenas.at(-1).boss === 'crab' && BOSSES.crab.out === 'gate');
  ok('...and not after a practice of the core, which has no dish', makeStage(1, { arena: 'core' }).ending === false);
  ok('...up by itself for a while before the result, which a press can bring sooner but not at once', CFG.END_SKIP >= 1 && CFG.END_SKIP < CFG.END_CARD && CFG.END_CARD <= 12);
  const endDrawn = readFileSync(path.join(root, 'src/art/ending.js'), 'utf8');
  ok('...its falling stars made up as it is drawn, from a seeded generator, and nothing of the run read', !/Math\.random|\bsim\b/.test(endDrawn) && /seeded\(/.test(endDrawn));
  ok('...its arenas are the dish on the way and the core at the end', st.arenas.length === 2 && st.arena === D && D.duel === 'dish' && D.rim && D.boss === 'rival'
    && C.boss === 'crab' && C.look === 'core' && !C.exitS && !st.out && D.exitS < st.sections.find((q) => q.look === 'seam').from);
  const lift = st.sections.find((q) => q.name === 'Lift-off');
  ok('...the lift-off begins at its far rim, where the rival comes to fly beside', !!lift && lift.from === D.exitS && st.companion === D.exitS);

  // The path stands on end: 60 degrees down from the release to the cloud's
  // floor, level over the plateau and across the station, 60 degrees up from
  // past the rim to the seam, and level along it. Up across the tube is still
  // up in the world, and the path never turns aside.
  {
    const track = makeRail(st.railPoints, 2, C.entryS), f = makeFrame(), w = [0, 0, 0];
    const sec = (name) => st.sections.find((q) => q.name === name), seam = st.sections.find((q) => q.look === 'seam');
    const pitchAt = (s) => Math.asin(track.frame(s, f).t[1]) * 180 / Math.PI;
    const over = (a, b, test) => { for (let s = a; s <= b; s += 5) if (!test(pitchAt(s), s)) return s; return null; };
    const steep = (sign) => (deg) => Math.abs(deg - sign * 60) < 0.5;
    const flat = (deg) => Math.abs(deg) < 0.2;
    const bad = [
      ['down on end', over(0, sec('Cloud').from + 400, steep(-1))],
      ['level from the plateau across the station', over(D.entryS - 300, D.exitS + 30, flat)],
      ['up on end', over(sec('Rockfall').from, seam.from - 420, steep(1))],
      ['level along the seam', over(seam.from, C.entryS, flat)],
    ].filter(([, s]) => s !== null);
    ok('stage 6\'s path stands on end: down through the drop, level across the station, up through the climb, level along the seam', !bad.length,
      bad.map(([what, s]) => `${what} at ${s}: ${pitchAt(s).toFixed(1)} degrees`).join('; '));
    let upMost = 1, aside = 0;
    for (let s = 0; s < C.entryS; s += 5) { track.frame(s, f); upMost = Math.min(upMost, f.u[1]); aside = Math.max(aside, Math.abs(f.t[0]), Math.abs(f.r[1])); }
    ok('...up across the tube is up in the world all along it, and it never turns aside', upMost > 0.49 && aside < 1e-6, `up ${upMost.toFixed(3)}, aside ${aside}`);
    // The plateau is where the drop levels out: the tube's floor is on it
    // over the station, and higher everywhere before and after.
    const floorAt = (s) => track.toWorld(s, 0, -(st.tubeHH(s) + FLOOR_MARGIN), w)[1];
    let low = Infinity;
    for (let s = 0; s < C.entryS; s += 5) if (s < D.entryS - 260 || s > D.exitS) low = Math.min(low, floorAt(s) - D.floorY);
    ok('...the tube\'s floor lies on the plateau over the station, and above it everywhere else', Math.abs(floorAt(D.entryS) - D.floorY) < 0.01 && low > -0.01
      && track.toWorld(0, 0, 0, w)[1] > 2000, `${floorAt(D.entryS).toFixed(2)}; lowest ${low.toFixed(2)}; starts ${w[1].toFixed(0)} up`);
    ok('...the station\'s place draws the pull-out and the lift-off, the sky the rest of the drop and the climb', st.sections.every((q) => (q.from >= sec('Pull-out').from && q.from < sec('Rockfall').from) === (q.look === 'dish')));
  }
  // Everything in its way is something its places draw: the drop and the climb
  // (art/starfall.js), the plateau (art/dish.js) and the seam (art/rock.js);
  // every part of the way has its light in one of them; and the drop goes
  // through the shield where the place shows it.
  {
    const files = ['starfall', 'dish', 'rock'].map((n) => readFileSync(path.join(root, `src/art/${n}.js`), 'utf8')), drawn = files.join('\n');
    const looks = [...new Set(st.obstacles.map((o) => o.look))];
    ok('stage 6: everything in its way is something its places draw', st.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());
    ok('...and every part of the way is lit by one of them', st.look === 'starfall' && st.sections.every((q) => new RegExp(`\\b${q.look}: \\{ fog`).test(drawn) || (q.look === 'dish' && files[1].includes("look === 'dish'"))),
      st.sections.map((q) => q.look).join());
    const skin = st.cues.filter((c) => c.type === 'shieldskin'), shield = st.sections.find((q) => q.look === 'shield');
    const after = st.sections[st.sections.indexOf(shield) + 1];
    ok('...the drop goes through the shield once, in its stretch, and the place shows it', skin.length === 1 && skin[0].at >= shield.from && skin[0].at < after.from && files[0].includes("'shieldskin'"));
    // It begins in the drop ship's chute (art/dropship.js): bigger than the
    // tube there, so the mech is never outside it, and with nothing laid in it.
    const ship = readFileSync(path.join(root, 'src/art/dropship.js'), 'utf8'), num = (name) => Number((ship.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)) || [])[1]);
    const release = st.sections[0], mouth = num('MOUTH'), inChute = (s) => s < mouth + 10;
    const dir = (i) => { const [a, b] = [st.railPoints[i], st.railPoints[i + 1]], d = [0, 1, 2].map((j) => b[j] - a[j]), l = Math.hypot(...d); return d.map((v) => v / l); };
    const straight = [0, 1, 2].every((j) => Math.abs(dir(0)[j] - dir(Math.ceil((mouth + 40) / 20))[j]) < 1e-9);
    ok('...and begins down the drop ship\'s chute, which the tube fits inside, with nothing laid in it, the clamps letting go as it starts',
      files[0].includes('buildDropship') && num('CW') > release.hw + 2 && num('CH') > release.hh + 2 && num('BACK') < -(8.5 + 6 + 3.5) && mouth > 60 && mouth < release.from + 200
      && !st.obstacles.some((o) => inChute(o.s0)) && !st.spawns.some((q) => inChute(q.at ?? q.s)) && straight
      && st.cues.filter((c) => c.type === 'launch').map((c) => c.at).join() === '0' && readFileSync(path.join(root, 'src/sfx.js'), 'utf8').includes('launch(e, t)'),
      `chute ${num('CW')} x ${num('CH')} to ${mouth}`);
  }
  ok('...a run can be taken up again at the lift-off and at the core\'s gate', JSON.stringify(st.places) === JSON.stringify([
    { arena: 0, at: 'out', s: D.exitS, name: 'the lift-off' }, { arena: 1, at: 'gate', s: C.entryS, name: 'the core' }]), JSON.stringify(st.places));

  // The test pilot flies it all. What it goes through, in order: the mode and
  // the arena it is in, each time either changes.
  const fly = (seed, opts = {}) => {
    const sim = createSim(st, { seed, threat: level, ...opts }), went = [], kept = [];
    let was = '', rim = null, way = null;
    for (let i = 0; i < 700 / DT && sim.state === 'play'; i++) {
      step(sim, pilot(sim), DT);
      for (const e of sim.events) if (e.type === 'outside') rim = { s: sim.player.s, mode: sim.mode, arena: sim.stage.arena, rim: e.rim };
      sim.events.length = 0;
      const now = `${sim.mode === 'held' ? 'held' : sim.mode}:${sim.stage.arena.boss}`;
      if (now !== was) { went.push(now); was = now; }
      const k = sim.kept ? sim.kept.place : -1;
      if (kept.at(-1) !== k) kept.push(k);
      if (!way && sim.mode === 'arena' && !sim.boss && sim.exit && sim.exit.open >= 1) way = dishWarning(sim);
    }
    return { sim, went: went.join(' '), kept: kept.join(), rim, way };
  };
  const tries = [1, 2, 3].map((seed) => fly(seed));
  ok('the test pilot clears stage 6: the dish, over its rim, the seam, the hangar door and the core', tries.every((q) => q.sim.state === 'clear'
    && q.went === 'path:rival arena:rival path:crab held:crab path:crab arena:crab'), tries.map((q) => `${q.sim.state}: ${q.went}`).join('; '));
  ok('...the level is taken up again only once the mech is over the rim, and the core is next', tries.every((q) => q.rim && q.rim.rim && q.rim.mode === 'path' && q.rim.s >= D.exitS && q.rim.arena === C));
  ok('...where it would be taken up again: nowhere before the rim, then the lift-off, then the core', tries.every((q) => q.kept === '-1,0,1'), tries.map((q) => q.kept).join('; '));
  ok('...and once the dome is out the box says the way on is over the far rim', tries.every((q) => q.way && q.way.what === 'out' && q.way.m > 0 && q.way.m <= 2 * D.radius), JSON.stringify(tries.map((q) => q.way)));
  // Neither the way out nor the dish's fall is the player's: from the moment
  // the rival is beaten the mech is flown (flownDish), from wherever it was
  // and facing anywhere, whatever is held. Back, clear of the mount and of
  // where the bowl comes down, to watch; and as the rival takes off, over
  // what the wreck left and out over the rim. Smoothly: it changes its speed
  // and turns only so fast, and once it is going out it does not stop.
  const toEnd = () => {
    const sim = createSim(st, { seed: 2, threat: level });
    for (let i = 0; i < 700 / DT && sim.state === 'play' && !(sim.mode === 'arena' && !sim.boss && sim.leaving); i++) { step(sim, pilot(sim), DT); sim.events.length = 0; }
    return sim;
  };
  // at: from the middle, and how high over the floor (on it, if not given).
  const outFrom = ([ds, dx, dy], face, held) => {
    const sim = toEnd(), p = sim.player, at = sim.t, l = Math.hypot(...face), y = D.floorY + (dy ?? CFG.ARENA_STAND), hull = p.hull;
    Object.assign(p, { s: D.cs + ds, x: D.cx + dx, y, ps: D.cs + ds, px: D.cx + dx, py: y, vs: 0, vx: 0, vy: 0, grounded: dy === undefined, groundY: D.floorY, dashT: 0, boosting: false });
    Object.assign(p.face, { s: face[0] / l, x: face[1] / l });
    let wrong = false, accel = 0, turned = 0, slow = Infinity, goT = null, v = [0, 0, 0], f = Math.atan2(p.face.x, p.face.s), lying = '', open = null;
    const took = [];
    for (let i = 0; i < 30 / DT && sim.state === 'play' && sim.mode === 'arena'; i++) {
      step(sim, held, DT);
      for (const e of sim.events) {
        if (e.type === 'pickup') took.push(e.kind);
        if (e.type === 'dishdown') lying = sim.pickups.map((u) => u.kind).concat(took).sort().join();
        if (e.type === 'foetakeoff') goT = sim.t;
        if (e.type === 'rivalgone') open = sim.t - at;
      }
      sim.events.length = 0;
      if (sim.mode !== 'arena') break;
      if (Math.hypot(p.s - D.cs, p.x - D.cx) > D.radius + 40) wrong = true;
      accel = Math.max(accel, Math.hypot(p.vs - v[0], p.vx - v[1], p.vy - v[2]) / DT);
      v = [p.vs, p.vx, p.vy];
      const g = Math.atan2(p.face.x, p.face.s);
      turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(g - f), Math.cos(g - f))) / DT);
      f = g;
      if (goT !== null && sim.t > goT + 1) slow = Math.min(slow, Math.hypot(p.vs, p.vx));
    }
    return { mode: sim.mode, s: p.s, x: p.x, took: sim.t - at, open, wrong, lost: hull - Math.min(hull, p.hull), accel, turned, slow, lying, picked: took.sort().join() };
  };
  const HELD = { ...NONE, throttle: -1, x: 1, y: -1, fire: true };
  // On the floor at the gate, at the side, by the far rim and across the
  // arena; where the bowl comes down; beyond the mount, under the bowl; on
  // the bowl; and in the air beside it.
  const onBowl = D.cover.find((o) => o.name === 'bowl' && D.cs + 2 > o.s0 && D.cs + 2 < o.s1 && D.cx - 4 > o.x0 && D.cx - 4 < o.x1);
  const [fallS, fallX] = CFG.DISH_FALL_AT;
  const outs = [[[-90, 0], [-1, 0]], [[0, 100], [0, 1]], [[95, -10], [-1, 0]], [[-40, -90], [-0.6, -0.8]], [[fallS, fallX], [1, 0]], [[30, 0], [0, -1]],
    [[2, -4, onBowl.y1 - D.floorY + CFG.ARENA_STAND], [1, 0]], [[60, 30, 40], [1, 0]]].map(([at, face]) => outFrom(at, face, HELD));
  const free = outFrom([-90, 0], [-1, 0], NONE);
  ok('from the moment the rival is beaten the mech is flown, and out over the rim onto the path once the way is open: from anywhere, facing anywhere, whatever is held',
    outs.every((q) => q.mode === 'path' && q.s >= D.exitS && Math.abs(q.x - D.cx) < 4 && q.open !== null && q.took > q.open && q.took < q.open + 6 && !q.wrong)
    && free.s === outs[0].s && free.x === outs[0].x && free.took === outs[0].took,
    outs.map((q) => `${q.mode} at ${(q.s - D.exitS).toFixed(0)} after ${q.took.toFixed(1)}s`).join('; '));
  ok('...the dish coming down costs it nothing: it is clear of the bowl before it lands, wherever it was', outs.every((q) => q.lost === 0), outs.map((q) => q.lost).join());
  ok('...taking on the way what the wreck left lying: the repair on it and the power by it', outs.every((q) => q.lying === 'power,repair' && q.picked === 'power,repair'), outs.map((q) => `${q.lying} -> ${q.picked}`).join('; '));
  ok('...and it is flown smoothly: its speed changes no faster than DISH_OUT_ACCEL, it turns no faster than DISH_OUT_TURN, and once it goes out it does not stop on the way',
    outs.every((q) => q.accel <= CFG.DISH_OUT_ACCEL + 1e-6 && q.turned <= CFG.DISH_OUT_TURN + 1e-6 && q.slow > CFG.ARENA_SPEED * CFG.DISH_OUT_PACE[1] * 0.9)
    && CFG.DISH_OUT_ACCEL < CFG.ARENA_ACCEL / 2,
    outs.map((q) => `${q.accel.toFixed(0)}, ${q.turned.toFixed(2)}, ${q.slow.toFixed(0)}`).join('; '));
  const idle = createSim(st, { threat: level });
  run(idle, 700, NONE);
  ok('doing nothing does not clear stage 6', idle.state === 'dead' && idle.player.s < D.entryS, `${idle.state} at ${idle.player.s.toFixed(0)}`);

  // Taken up again at each place: the same every time, cleared, never paying more than one clear.
  const had = { hull: 3, shield: 0, weapon: 2, score: 5000, salvage: 120, kills: 30 };
  for (const [place, name] of [[0, 'the lift-off'], [1, 'the core']]) {
    const from = { ...had, place }, start = createSim(st, { from, seed: 7, threat: level }), p = start.player;
    ok(`a run taken up at ${name} starts there, with at least half its hull and what it had`, start.picked && start.stage.arena === C && start.kept.place === place
      && p.hull === Math.ceil(CFG.HULL / 2) && start.salvage === had.salvage
      && (place === 0 ? start.mode === 'path' && p.s > D.exitS && p.s < D.exitS + 2 && !!start.escort && !!start.dish && start.dish.fall === 'down'
        : start.mode === 'arena' && !!start.boss && start.boss.kind === 'crab'), `${start.mode} at ${p.s.toFixed(1)}`);
    const a = fly(7, { from, lost: 1 }), b = fly(7, { from, lost: 1 });
    ok('...is the same every time', a.sim.state === b.sim.state && a.sim.t === b.sim.t && a.sim.score === b.sim.score && a.sim.player.hull === b.sim.player.hull);
    ok('...and can be cleared', a.sim.state === 'clear' && a.went.endsWith('arena:crab'), `${a.sim.state}: ${a.went}`);
    const lost = createSim(st, { from, seed: 7, threat: level });
    run(lost, 700, NONE);
    const first = payout(lost, 0), done = payout(a.sim, first.kept);
    ok('...doing nothing from there does not, and the two never pay more than one clear', lost.state === 'dead' && first.kept + done.total <= payout(a.sim, 0).total, `${lost.state}; ${first.kept} + ${done.total}`);
  }
  console.log(`stage 6 test pilot: ${tries.map((q) => `${q.sim.state}, hull ${q.sim.player.hull}/${CFG.HULL}, ${q.sim.kills} kills, ${q.sim.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${st.length}`);
}

// --- The rival beside the mech on stage 6's climb (companion.js) -------------------
// From the far rim it flies beside the mech and fights: its lance at what the
// mech is not shooting (on the lift-off, whatever is on its own line), shots
// that harm and pay the mech nothing, one wave in three aimed at it, the stone
// across the rockfall and the seam's frames cut open ahead of the mech, and
// under the asteroid it rolls over for what comes up from behind.
{
  const st = makeStage(6), [D] = st.arenas, level = threat(6, baseParts()), A = st.acts;
  const from = { place: 0, hull: CFG.HULL, shield: 0, weapon: 2, score: 0, salvage: 0, kills: 0 };
  ok('stage 6 says what the rival does beside the mech: it helps from short of the rockfall, rolls over under the asteroid, and leads along the seam',
    !!A && A.help < st.sections.find((q) => q.look === 'rockfall').from && A.help > D.exitS
    && A.roll[0] > st.sections.find((q) => q.look === 'under').from && A.roll[1] < st.sections.find((q) => q.look === 'seam').from && A.seam < st.sections.find((q) => q.look === 'seam').from
    && !!PATHS.door && makeStage(1, { path: 'door' }).acts && makeStage(1).acts === null && makeStage(6, { arena: 'dish' }).acts === null);

  // What it picks, set out by hand: one enemy on the mech's aim (and its
  // target), one well off it, one on the rival's own line that is near the
  // mech's aim too, and one coming up from behind.
  {
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), p = g.player, r = g.escort;
    Object.assign(p, { x: 0, y: 0 });
    Object.assign(r, { s: p.s + 42, x: 7, y: 1.5, rel: 42 });
    const foe = (ds, x, y, more = {}) => ({ id: g.nextId++, type: 'flyer', hp: 3, radius: CFG.FLYER_RADIUS, s: p.s + ds, x, y, ps: p.s + ds, px: x, py: y, vs: p.speed, vx: 0, vy: 0, flash: 0, ...more });
    const onAim = foe(100, 0, 0), off = foe(90, -14, 8), itsLine = foe(120, 7, 1.5), behind = foe(-60, 4, 2, { from: 'behind', chase: 'up', rel: -60 });
    g.enemies.push(onAim, off, itsLine, behind);
    g.target = onAim;
    ok('the rival\'s lance: on the lift-off whatever is nearest on its own line, the mech\'s target or not', companionTarget(g, r, 'lift') === onAim);
    ok('...after that, the nearest of what the mech is not shooting: not its target, nor anything near its aim', companionTarget(g, r, 'help') === off
      && theMechs(g, onAim) && theMechs(g, itsLine) && !theMechs(g, off));
    p.locks = [off];
    ok('...nor what it has locked', companionTarget(g, r, 'help') === null);
    ok('...and rolled over, what is behind it', companionTarget(g, r, 'roll') === behind);
  }

  // Its shots are real, and what they bring down pays the mech nothing.
  {
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), p = g.player;
    const mk = (y) => ({ id: g.nextId++, type: 'flyer', hp: CFG.FLYER_HP, radius: CFG.FLYER_RADIUS, s: p.s + 30, x: 0, y, ps: p.s + 30, px: 0, py: y, vs: 0, vx: 0, vy: 0, flash: 0, salvage: CFG.SALVAGE.flyer });
    const shot = (e, rival) => ({ s: e.s - 4, x: e.x, y: e.y, ps: e.s - 4, px: e.x, py: e.y, vs: 300, vx: 0, vy: 0, life: 1, dmg: rival ? CFG.COMPANION_DAMAGE : CFG.FLYER_HP, ...(rival ? { rival: true, kind: 'rival' } : {}) });
    const theirs = mk(5), mine = mk(-5);
    g.enemies.push(theirs, mine);
    g.pShots.push(shot(theirs, true), shot(mine, false));
    const was = { score: g.score, salvage: g.salvage, kills: g.kills };
    movePlayerShots(g, 1 / 30, []);
    const ofTheirs = theirs.hp <= 0 && theirs.taken === true && mine.hp <= 0 && mine.taken === false;
    g.score = was.score; g.salvage = was.salvage; g.kills = was.kills;
    g.events.length = 0;
    g.enemies = [theirs];
    reapEnemies(g);
    const kill = g.events.find((e) => e.type === 'kill');
    ok('what the rival\'s lance brings down is its, and pays the mech no score, no salvage and no kill', ofTheirs && g.score === was.score && g.salvage === was.salvage && g.kills === was.kills
      && !g.enemies.includes(theirs) && !!kill && kill.taken === true);
    g.enemies = [mine]; reapEnemies(g);
    ok('...and what the mech\'s brings down still pays', g.kills === was.kills + 1 && g.salvage === was.salvage + CFG.SALVAGE.flyer && g.score > was.score);
  }

  // One wave in three, by the seed, is aimed at it: every three waves laid, one.
  {
    const aimed = (seed, stage) => {
      const g = createSim(stage, { seed, threat: level }), by = new Map();
      for (const sp of stage.spawns) {
        if (sp.wave === undefined) continue;
        spawn(g, sp);
        const e = g.enemies.at(-1);
        if (by.has(sp.wave) && by.get(sp.wave) !== !!e.atRival) return null;
        by.set(sp.wave, !!e.atRival);
      }
      return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    };
    const a = aimed(1, st), b = aimed(2, st), threes = (list) => list && list.every((v, i) => i - (i % 3) + 3 > list.length || list.slice(i - (i % 3), i - (i % 3) + 3).filter(Boolean).length === 1);
    ok('one wave in each three is aimed at the rival beside the mech, which one by the seed', threes(a) && threes(b) && a.join() !== b.join() && a.length > 30, `${a && a.filter(Boolean).length} of ${a && a.length}`);
    ok('...and none where it does not fly beside the mech', aimed(1, makeStage(4)).every((v) => !v));
  }

  // Flown from the lift-off: what it does, and the cuts, at the speeds the mech can go.
  const fly = (seed, how = 'pilot', opts = {}) => {
    const g = createSim(st, { from, seed, threat: level, ...opts }), o = { sim: g, rfire: 0, back: 0, shrug: 0, taken: 0, mine: 0, hurtR: false, listed: false, targeted: false, crashes: [], cuts: [], at: [], rolled: [], through: [], fast: 0, warn: new Set() };
    const cut = g.obstacles.filter((q) => q.cut);
    const reached = new Set();
    for (let i = 0; i < 400 / DT && g.state === 'play' && g.mode !== 'held'; i++) {
      const input = pilot(g);
      if (how === 'fast') { input.throttle = 1; input.dash = g.player.boost > 0.3; input.fire = true; }
      if (how === 'slow') input.throttle = -1;
      step(g, input, DT);
      const p = g.player, r = g.escort;
      o.fast = Math.max(o.fast, p.speed);
      for (const e of g.events) {
        if (e.type === 'rfire') { o.rfire++; if (e.back) o.back++; }
        if (e.type === 'shrug') o.shrug++;
        if (e.type === 'kill') e.taken ? o.taken++ : o.mine++;
        if (e.type === 'hurt' && e.kind === 'crash' && cut.some((q) => p.s > q.s0 - 3 && p.s < q.s1 + 3)) o.crashes.push(Math.round(p.s));
        if (e.type === 'cleave') o.cuts.push({ look: e.look, s: e.s, ahead: e.s - p.s, t: g.t });
        if (e.type === 'throughcut') o.through.push({ look: e.look, after: o.cuts.some((c) => c.look === e.look), past: p.s >= cut.find((q) => q.index === e.index).s1 });
      }
      g.events.length = 0;
      if (r && (r.hp !== 1e9)) o.hurtR = true;
      if (r && g.enemies.includes(r)) o.listed = true;
      if (r && g.target === r) o.targeted = true;
      for (const q of cut) if (!reached.has(q) && p.s >= q.s0) { reached.add(q); o.at.push({ look: q.look, k: q.cut.k }); }
      if (r && !r.job) o.rolled.push([p.s, companionAct(g), r.yaw]);
      const w = companionWarning(g);
      if (w) o.warn.add(w.what);
    }
    return o;
  };
  const tries = [1, 2].map((seed) => fly(seed)), [t1] = tries;
  ok('flown from the lift-off, the rival\'s lance fires and brings things down that pay the mech nothing, and the mech\'s own still pay', tries.every((q) => q.rfire > 20 && q.taken > 5 && q.mine > q.taken && q.sim.kills === q.mine),
    tries.map((q) => `${q.rfire} shots, ${q.taken} its, ${q.mine} the mech's`).join('; '));
  ok('...fire aimed at it stops on it, and it is never hurt, never one of the enemies, and never the mech\'s target', tries.every((q) => q.shrug > 0 && !q.hurtR && !q.listed && !q.targeted));
  ok('...it cuts the stone across the rockfall and the seam\'s frames, each ahead of the mech, and each is open as the mech comes to it',
    tries.every((q) => q.cuts.map((c) => c.look).join() === 'split,girder,girder' && q.cuts.every((c) => c.ahead > 20) && q.at.length === 3 && q.at.every((a) => a.k === 1) && !q.crashes.length),
    tries.map((q) => `${q.cuts.map((c) => `${c.look} ${c.ahead.toFixed(0)} ahead`).join(', ')}; crashes ${q.crashes.join()}`).join(' | '));
  ok('...and the mech through each, past its far side once it is cut, is an event (throughcut)', tries.every((q) => q.through.map((c) => c.look).join() === 'split,girder,girder' && q.through.every((c) => c.after && c.past)),
    tries.map((q) => q.through.map((c) => c.look).join()).join(' | '));
  const backAt = t1.rolled.filter(([, act]) => act === 'roll'), foreAt = t1.rolled.filter(([s, act]) => act !== 'roll' && s > D.exitS + 50);
  ok('...under the asteroid it rolls over to fly backwards and shoots behind, and otherwise faces the way it goes',
    backAt.length > 60 && backAt.filter(([, , yaw]) => yaw > 3).length > backAt.length * 0.7 && t1.back > 2 && foreAt.filter(([, , yaw]) => yaw < 0.2).length > foreAt.length * 0.9,
    `${backAt.length} steps rolled, ${t1.back} shots behind`);
  ok('...and the box says so: the stone and the frames before and after the cut, and what comes from behind', ['split', 'splitCut', 'girder', 'girderCut', 'behind'].every((w) => t1.warn.has(w)), [...t1.warn].join());
  const again = fly(1);
  ok('...the same every time', again.sim.score === t1.sim.score && again.sim.t === t1.sim.t && again.taken === t1.taken && again.rfire === t1.rfire);
  const fast = fly(4, 'fast'), slow = fly(4, 'slow');
  ok('...flat out and boosting, and at the slowest, the cuts are still open as the mech comes to them',
    [fast, slow].every((q) => q.at.length === 3 && q.at.every((a) => a.k === 1) && !q.crashes.length) && fast.fast > CFG.BASE_SPEED * (CFG.THROTTLE_MAX + 0.2),
    `fast ${fast.fast.toFixed(0)}: ${fast.at.map((a) => a.k.toFixed(2))} crashes ${fast.crashes}; slow: ${slow.at.map((a) => a.k.toFixed(2))} crashes ${slow.crashes}`);
  // The stone is shut until the rival's cut: the mech cannot go round it, nor through it before.
  {
    const o = st.obstacles.find((q) => q.look === 'split'), sec = st.sections[st.sectionIndex(o.s0)];
    const g = createSim(st, { from, seed: 3, threat: level, noEnemies: true }), q = g.obstacles.find((x) => x.look === 'split');
    let shut = true;
    for (let x = -sec.hw; x <= sec.hw; x += 0.5) for (let y = -sec.hh; y <= sec.hh; y += 0.5) if (!inObstacle(q, (q.s0 + q.s1) / 2, x, y, 0)) shut = false;
    ok('...the stone fills the tube until it is cut, and then it parts on a slant as wide as a way through', shut && o.cut.gw0 === 0 && o.tilt > 0.2 && gapHalfWidth({ ...q, cut: { ...q.cut, k: 1 } }) > CFG.PLAYER_RADIUS * 3);
  }
  console.log(`the rival beside the mech: ${tries.map((q) => `${q.rfire} shots, ${q.taken} brought down (the mech ${q.mine}), ${q.shrug} stopped on it`).join(';  ')};  flat out ${fast.fast.toFixed(0)}, cuts ${fast.cuts.map((c) => `${c.look} ${c.ahead.toFixed(0)} ahead`).join(', ')}`);
}

// --- Stage 6's rockfall (rockfall.js) ---------------------------------------------------
// The stones are fixed to nothing: from short of the rockfall everything laid
// in it comes down the tube together, at a speed of its own on top of the
// level's. Each is laid where the mech meets it at 1.0: faster, it is met
// further on, slower, nearer. Nothing among it meets anything else, ever. The
// small stones break to the rifle, a full charge goes through a file of them,
// and one flown into is a crash. The HUD's box says so once the mech is in
// the way of one whose line has reached it.
{
  const st = makeStage(6), F = st.rockfall, k = CFG.STONE_SPEED, V = k * CFG.BASE_SPEED;
  const rock = st.sections.find((q) => q.look === 'rockfall'), under = st.sections.find((q) => q.look === 'under');
  const inField = st.obstacles.filter((o) => o.rockfall), lo = Math.min(...inField.map((o) => o.s0)), hi = Math.max(...inField.map((o) => o.s1));
  const small = F.spawns.filter((q) => q.type === 'stone'), guns = F.spawns.filter((q) => q.type === 'turret'), mines = F.spawns.filter((q) => q.type === 'mine');
  ok('stage 6 has a rockfall: from short of its stretch, everything in it comes down the tube together at a speed of its own',
    !!F && F.at < rock.from && F.at > st.arenas[0].exitS && F.speed === k && k > 0.3 && k < 0.8 && !makeStage(5).rockfall);
  ok('...the stones in it, big and small, the stone the rival cuts, the guns on stones and mines among them',
    st.obstacles.filter((o) => o.look === 'stone').every((o) => o.rockfall) && inField.some((o) => o.look === 'split')
    && small.length >= 12 && guns.length >= 5 && mines.length >= 4 && F.spawns.every((q) => ['stone', 'turret', 'mine'].includes(q.type)));
  const files = new Map();
  for (const q of small) files.set(`${q.x},${q.y}`, (files.get(`${q.x},${q.y}`) || 0) + 1);
  ok('...the small ones in files along their way, one of them four or more long', [...files.values()].some((n) => n >= 4) && [...files.values()].filter((n) => n >= 2).length >= 4, [...files.values()].join());
  ok('...nothing that stands still lies among it, from where it begins to come down', st.obstacles.every((o) => o.rockfall || o.s1 < F.at || o.s0 > hi));
  ok('...each gun is on a stone of it, against its face', guns.every((q) => { const on = seatOf(st, q); return !!on && on.rockfall && on.look === 'stone'; }));
  // They all move together, so where they are laid is where they are against each other, always.
  const box = (what, s, x, y, r) => ({ what, s0: s - r, s1: s + r, x0: x - r, x1: x + r, y0: y - r, y1: y + r });
  const things = [
    ...inField.map((o) => (o.kind === 'box' ? { what: o.look, s0: o.s0, s1: o.s1, x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1 } : { what: o.look, s0: o.s0, s1: o.s1, x0: -99, x1: 99, y0: -99, y1: 99 })),
    ...small.map((q) => box('small', q.s, q.x, q.y, q.r)), ...mines.map((q) => box('mine', q.s, q.x, q.y, CFG.MINE_RADIUS)),
  ];
  const meet = (a, b, m) => a.s1 + m > b.s0 && b.s1 + m > a.s0 && a.x1 + m > b.x0 && b.x1 + m > a.x0 && a.y1 + m > b.y0 && b.y1 + m > a.y0;
  const clash = [];
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) if (meet(things[i], things[j], 1)) clash.push(`${things[i].what} at ${things[i].s0.toFixed(0)}, ${things[j].what} at ${things[j].s0.toFixed(0)}`);
  ok('...and nothing in it is in anything else of it', !clash.length, clash.join('; '));

  // Still until the mech comes to where it begins; then down the tube at its own speed.
  {
    const g = createSim(st, { startS: F.at - 30, seed: 1, noEnemies: true }), q = g.obstacles.find((o) => o.rockfall && o.look === 'stone'), was = q.s0;
    run(g, 0.3, NONE);
    const before = !g.rockfall.on && q.s0 === was;
    while (!g.rockfall.on) { step(g, NONE, DT); g.events.length = 0; }
    const at = q.s0;
    run(g, 1, NONE);
    ok('...still until the mech comes to where it begins, and then coming down the tube at its own speed', before && Math.abs(at - q.s0 - V) < V * DT * 1.5 && q.vs === -V, `${(at - q.s0).toFixed(2)} in a second`);
    const h = createSim(st, { startS: F.at + 300, seed: 1 });
    step(h, NONE, DT);
    const riding = h.enemies.filter((e) => e.rockfall);
    ok('...a run begun part-way finds it where it would be at 1.0, and what is on it and among it with it', h.rockfall.on && Math.abs(h.rockfall.off - 300 * k - V * DT) < 1e-6
      && riding.length > 10 && riding.every((e) => e.vs === -V && e.s > h.player.s - 12));
  }
  // Flown through at a setting, hands off and unhurt: where the middle of each big stone is met.
  const metAt = (setting) => {
    const g = createSim(st, { startS: F.at - 100, seed: 1, noEnemies: true }), live = g.obstacles.filter((o) => o.rockfall && o.look === 'stone'), met = new Map();
    g.player.throttle = g.player.mult = setting;
    for (let i = 0; i < 120 / DT && g.player.s < under.from + 600; i++) {
      g.player.inv = 1;
      step(g, NONE, DT);
      g.events.length = 0;
      for (const o of live) if (!met.has(o) && g.player.s >= (o.s0 + o.s1) / 2) met.set(o, g.player.s);
    }
    return live.map((o) => ({ index: o.index, s: met.get(o) }));
  };
  const one = metAt(1), fast = metAt(CFG.THROTTLE_MAX), slow = metAt(CFG.THROTTLE_MIN);
  const laid = one.map((m) => { const q = st.obstacles[m.index]; return F.at + ((q.s0 + q.s1) / 2 - F.at) / (1 + k); });
  const worst = Math.max(...one.map((m, i) => Math.abs(m.s - laid[i])));
  ok('...at 1.0 each stone is met where it was laid to be', one.every((m) => m.s !== undefined) && worst < 1, `off by ${worst.toFixed(2)}`);
  ok('...flat out each is met further on, and at the slowest nearer', one.every((m, i) => fast[i].s > m.s + 1 && slow[i].s < m.s - 1));

  // The guns on stones, the mines and the small stones go down with them.
  {
    const g = createSim(st, { startS: F.at - 10, seed: 2, threat: 4 }), pairs = [];
    let ridden = true;
    for (let i = 0; i < 20 / DT && g.state === 'play'; i++) {
      step(g, pilot(g), DT);
      g.events.length = 0;
      if (!pairs.length && g.rockfall.on) {
        for (const e of g.enemies.filter((q) => q.type === 'turret' && q.rockfall)) {
          const o = g.obstacles.find((q) => q.rockfall && q.look === 'stone' && e.s >= q.s0 && e.s <= q.s1);
          pairs.push([e, o, o ? e.s - o.s0 : NaN]);
        }
      }
      for (const [e, o, d] of pairs) if (g.enemies.includes(e) && !(Math.abs(e.s - o.s0 - d) < 1e-6)) ridden = false;
    }
    ok('...the guns on stones go down with them, and the mines and small stones as fast', pairs.length === guns.length && ridden
      && g.enemies.filter((e) => e.rockfall).every((e) => e.vs === -V), `${pairs.length} of ${guns.length}`);
  }

  // By hand, in the rockfall with nothing else about: small stones on the mech's line.
  const lone = (list, x = 0) => {
    const g = createSim(st, { startS: rock.from + 40, seed: 1, noEnemies: true, weapon: 1 });
    step(g, NONE, DT);
    g.obstacles = g.obstacles.filter((o) => !o.rockfall); g.rockfall.list.length = 0;
    g.events.length = 0;
    for (const [ds, r] of list) { spawn(g, { type: 'stone', s: g.player.s + ds, x, y: 0, r }); Object.assign(g.enemies.at(-1), { rockfall: true, vs: -V }); }
    return g;
  };
  const tally = (g, seconds, input) => {
    const o = { broke: 0, into: 0, hurt: 0, charged: 0 };
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      step(g, typeof input === 'function' ? input(g, i) : input, DT);
      for (const e of g.events) {
        if (e.type === 'kill' && e.enemy === 'stone') o.broke++;
        if (e.type === 'stonebreak') { o.into++; o.mult = g.player.mult; }
        if (e.type === 'hurt') o.hurt++;
        if (e.type === 'chargefire') o.charged++;
      }
      g.events.length = 0;
    }
    return o;
  };
  {
    const g = lone([[150, 2]]), w = stoneWarning(g), shot = tally(g, 2.5, { ...NONE, auto: true });
    ok('a small stone on the mech\'s line breaks to the rifle, a long way off', shot.broke === 1 && shot.hurt === 0 && !g.enemies.length && g.salvage === CFG.SALVAGE.stone && g.score > 0, JSON.stringify(shot));
    ok('...and before it does, the box says the mech is in its way, and how long until it is met', !!w && w.what === 'small' && Math.abs(w.t - 148 / (CFG.BASE_SPEED + V)) < 0.05, JSON.stringify(w));
    const aside = lone([[150, 2]], 8);
    ok('...and nothing when the mech is out of its way', stoneWarning(aside) === null && stoneWarning(createSim(st, { startS: F.at - 50, seed: 1 })) === null);
  }
  {
    const g = lone([]);
    tally(g, 2.2, { ...NONE, fire: true });
    const full = g.player.charge >= 1;
    for (const [ds, r] of [[60, 2], [75, 2.2], [90, 1.8], [105, 2]]) { spawn(g, { type: 'stone', s: g.player.s + ds, x: 0, y: 0, r }); Object.assign(g.enemies.at(-1), { rockfall: true, vs: -V }); }
    const shot = tally(g, 1, NONE);
    ok('...and a full charge goes through a file of them', full && shot.charged === 1 && shot.broke === 4 && shot.hurt === 0 && !g.enemies.length, JSON.stringify(shot));
  }
  {
    const g = lone([[40, 2]]), into = tally(g, 1, NONE);
    ok('...one flown into breaks, and it is a crash, as into anything: down to the slowest', into.into === 1 && into.hurt === 1 && g.player.hull === CFG.HULL - 1 && into.mult === CFG.THROTTLE_MIN && !g.enemies.length, JSON.stringify(into));
  }
  {
    const g = lone([]), p = g.player, o = { kind: 'box', s0: p.s + 120, s1: p.s + 130, x0: -5, x1: 5, y0: -5, y1: 5, look: 'stone', rockfall: true, vs: -V };
    g.obstacles.push(o); g.rockfall.list.push(o);
    const w = stoneWarning(g);
    p.x = 9;
    ok('...and of a big one the box says the mech is in its way, until it is out of it', !!w && w.what === 'stone' && w.t > 1 && w.t < 1.5 && stoneWarning(g) === null, JSON.stringify(w));
  }

  // The test pilot through it, from the lift-off: at 1.0, flat out, and at the slowest.
  const through = (seed, how) => {
    const from = { place: 0, hull: CFG.HULL, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 };
    const g = createSim(st, { from, seed, threat: threat(6, baseParts()) }), o = { into: 0, broke: 0, taken: 0, crashed: 0, warned: new Set() };
    for (let i = 0; i < 200 / DT && g.state === 'play' && g.player.s < under.from + 300; i++) {
      const input = pilot(g);
      if (how === 'fast') { input.throttle = 1; input.dash = input.dash || g.player.boost > 0.3; }
      if (how === 'slow') input.throttle = -1;
      step(g, input, DT);
      for (const e of g.events) {
        if (e.type === 'stonebreak') o.into++;
        if (e.type === 'kill' && e.enemy === 'stone') { if (e.taken) o.taken++; else o.broke++; }
        if (e.type === 'hurt' && e.kind === 'crash' && g.obstacles.some((q) => q.rockfall && q.look === 'stone' && inObstacle(q, g.player.s, g.player.x, g.player.y, CFG.PLAYER_RADIUS))) o.crashed++;
      }
      g.events.length = 0;
      const w = stoneWarning(g);
      if (w) o.warned.add(w.what);
    }
    o.state = g.state;
    return o;
  };
  const runs = [through(1), through(2), through(3, 'fast'), through(3, 'slow')];
  ok('the test pilot goes round the big stones and breaks or leaves the small ones, flat out and at the slowest too', runs.every((q) => q.state === 'play' && !q.into && !q.crashed && q.broke >= 6),
    runs.map((q) => `${q.state}: ${q.broke} broken, ${q.taken} by the rival, ${q.into} flown into, ${q.crashed} crashes`).join('; '));
  ok('...and on the way the box says so, of big ones and of small', runs.some((q) => q.warned.has('stone')) && runs.some((q) => q.warned.has('small')));
  console.log(`the rockfall: ${inField.length} things to go round or through, ${small.length} small stones, ${guns.length} guns, ${mines.length} mines; the pilot ${runs.map((q) => `${q.broke}+${q.taken}`).join(', ')} broken (its own + the rival's)`);
}

// --- Stage 6's burn (burn.js) -------------------------------------------------------------
// In the burn speed is heat: above 1.0x it fills, and full costs a hull and
// falls to half. What makes slow dangerous is the wreckage coming down behind
// at 1.15x: flat out nothing catches the mech, at the slowest everything does.
// Shots fired through it scatter a little, by numbers of their own.
{
  const st = makeStage(6), B = st.burn, sec = st.sections.find((q) => q.look === 'burn'), next = st.sections[st.sections.indexOf(sec) + 1];
  ok('stage 6 has a burn, the section of that name, and no other stage has one or anything coming from behind in one',
    !!B && B.from === sec.from && B.to === next.from && [1, 2, 3, 4, 5].every((n) => { const o = makeStage(n); return !o.burn && !o.debris.length; }));
  const D = st.debris, r = CFG.PLAYER_RADIUS + 1;
  ok('...its wreckage is laid in it, one piece at a time, each leaving a way past it',
    D.length >= 6 && D.every((d, i) => d.at >= B.from && d.at < B.to - 60 && (!i || d.at - D[i - 1].at >= 80)
      && (d.x0 + st.tubeHW(d.at) > 2 * r || st.tubeHW(d.at) - d.x1 > 2 * r || d.y0 + st.tubeHH(d.at) > 2 * r || st.tubeHH(d.at) - d.y1 > 2 * r)));
  ok('...and it comes faster than the level at 1.0 and slower than it flat out, from behind the camera',
    CFG.DEBRIS_SPEED > 1 && CFG.DEBRIS_SPEED < CFG.THROTTLE_MAX && CFG.DEBRIS_BEHIND > 30 && CFG.DEBRIS_LINE > CFG.DEBRIS_BEHIND);

  // Held at a setting through the burn, hands off and unhurt by anything but
  // the heat and the wreckage, in the middle of the tube.
  const through = (setting, o = {}) => {
    const g = createSim(st, { startS: B.from - 60, seed: 3, noEnemies: true });
    g.player.throttle = g.player.mult = setting;
    const out = { heat: 0, hit: 0, first: -1, passed: new Set(), warned: 0, late: 0, max: 0, left: -1, g };
    let warnT = -1, t = 0;
    for (let i = 0; i < 80 / DT && g.state === 'play' && g.player.s < B.to + 500; i++, t += DT) {
      const input = o.pilot ? pilot(g) : { ...NONE };
      input.throttle = 0; g.player.throttle = setting;
      if (o.boost) input.dash = true;
      step(g, input, DT);
      for (const e of g.events) {
        if (e.type === 'overheat') { out.heat++; if (out.first < 0) out.first = t; }
        if (e.type === 'debrishit') { out.hit++; if (warnT < 0 || t - warnT < 0.8) out.late++; }
      }
      g.events.length = 0;
      if (debrisWarning(g)) { out.warned++; if (warnT < 0) warnT = t; } else warnT = -1;
      out.max = Math.max(out.max, g.player.heat);
      for (const q of g.debris) if (q.s0 > g.player.s) out.passed.add(q.id);
      if (g.player.s > B.to + 400 && out.left < 0) out.left = g.debris.filter((q) => q.s0 < g.player.s).length;
    }
    out.state = g.state; out.heatEnd = g.player.heat;
    return out;
  };
  const fast = through(CFG.THROTTLE_MAX), even = through(1), slow = through(CFG.THROTTLE_MIN), boost = through(CFG.THROTTLE_MAX, { boost: true });
  const into = B.from - 60;   // where the runs begin: the time to the first toll counts from the burn
  const t60 = (B.from - into) / (CFG.THROTTLE_MAX * CFG.BASE_SPEED);
  ok('heat costs a mech held flat out through the burn and not one held at 1.0x', fast.heat >= 2 && even.heat === 0 && even.max < 0.05 && slow.max === 0,
    `flat out ${fast.heat} tolls, 1.0x ${even.heat} (most ${even.max.toFixed(2)}), slowest most ${slow.max.toFixed(2)}`);
  // A boost lasts less than it takes to fill: how fast it rises in one, inside the burn.
  const boosted = (() => {
    const g = createSim(st, { startS: B.from + 100, seed: 3, noEnemies: true });
    g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    let h0 = 0;
    for (let i = 0; i < 1.5 / DT; i++) { if (i === Math.round(0.5 / DT)) h0 = g.player.heat; step(g, { ...NONE, dash: true }, DT); g.events.length = 0; }
    return (g.player.heat - h0) / 1;
  })();
  ok('...flat out it is full in about six seconds, and a boost fills it about twice as fast (three seconds)', Math.abs(fast.first - t60 - 6) < 0.8 && Math.abs(1 / boosted - 3.25) < 0.6,
    `${(fast.first - t60).toFixed(1)} s, boosting ${(1 / boosted).toFixed(1)} s`);
  ok('...and once out of the burn it cools', fast.heatEnd === 0);
  {
    const g = createSim(st, { startS: B.from + 10, seed: 1, noEnemies: true });
    g.player.shield = g.player.shieldMax = 1; g.player.heat = 0.999; g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    const shield = g.player.shield, hull = g.player.hull;
    step(g, NONE, DT);
    const took = g.player.shield === shield - 1 && g.player.hull === hull && g.player.heat === CFG.HEAT_TOLL;
    g.player.shield = g.player.shieldMax = 0; g.player.heat = 0.999; g.player.inv = 0;
    step(g, NONE, DT);
    ok('...full, it takes the shield\'s charge first, then a hull, and falls to half', took && g.player.hull === hull - 1 && CFG.HEAT_TOLL === 0.5);
    g.player.heat = 0.8; g.player.throttle = g.player.mult = CFG.THROTTLE_MAX;
    step(g, NONE, DT);
    const warn = heatWarning(g);
    g.player.throttle = g.player.mult = 1;
    step(g, NONE, DT);
    ok('...and the box says so as it nears full while it is still rising', !!warn && warn.what === 'heat' && warn.t > 0 && !heatWarning(g));
  }
  ok('flat out the wreckage never catches the mech; at the slowest every piece does', fast.hit === 0 && fast.passed.size === 0 && slow.passed.size === D.length,
    `flat out ${fast.passed.size} came by, at the slowest ${slow.passed.size} of ${D.length}`);
  ok('...held in the middle at the slowest, what comes across the middle hits it, and the box said so first', slow.hit >= 2 && slow.late === 0 && slow.warned > 0,
    `${slow.hit} hits, ${slow.late} without a second's warning`);
  ok('...and what has not caught the mech by the end of the burn is gone', [fast, even, slow].every((q) => q.left === 0), [fast, even, slow].map((q) => q.left).join());
  const flown = [CFG.THROTTLE_MIN, 0.8, 1].map((s) => through(s, { pilot: true }));
  ok('the test pilot lets the wreckage by, at the slowest and at 1.0', flown.every((q) => q.hit === 0 && q.state === 'play' && q.passed.size >= 4),
    flown.map((q) => `${q.hit} hits, ${q.passed.size} came by`).join('; '));
  {
    const a = through(CFG.THROTTLE_MIN), b = createSim(st, { startS: B.from + 450, seed: 3, noEnemies: true });
    ok('...the same every time, and a run begun part-way begins none it has passed', a.hit === slow.hit && a.passed.size === slow.passed.size
      && b.debrisIdx === D.filter((d) => d.at < B.from + 450).length);
  }

  // The scatter: in the burn, off the line by a little; out of it, on it.
  {
    // Every shot the mech fires in two seconds, as it leaves the gun.
    const shots = (startS) => {
      const g = createSim(st, { startS, seed: 4, noEnemies: true }), seen = new Map();
      for (let i = 0; i < 2 / DT; i++) {
        step(g, { ...NONE, fire: i % 16 < 8 }, DT); g.events.length = 0;      // tapped: held, it charges
        for (const sh of g.pShots) if (!seen.has(sh)) seen.set(sh, Math.hypot(sh.vx, sh.vy) / Math.abs(sh.vs - g.player.speed));
      }
      return [...seen.values()];
    };
    const inB = shots(B.from + 200), outB = shots(B.to + 300), most = Math.max(...inB);
    ok('shots fired in the burn are thrown a little off their line, and out of it they are not', inB.length > 3 && inB.every((off) => off > 0) && most <= CFG.BURN_SCATTER + 1e-9
      && outB.length > 3 && outB.every((off) => off === 0), `${inB.length} and ${outB.length} shots, at most ${most.toFixed(3)}`);
    const a = createSim(st, { startS: B.from + 200, seed: 4 }), b = createSim(st, { startS: B.from + 200, seed: 4 });
    for (let i = 0; i < 50; i++) burnScatter(a, { vs: 200, vx: 0, vy: 0 }, B.from + 200);
    ok('...by numbers of their own, which move nothing else the seed decides', a.rand() === b.rand() && a.scattered === 50);
  }
  console.log(`the burn: flat out ${fast.heat} tolls of heat and none of ${D.length} pieces of wreckage come by; at the slowest ${slow.passed.size} come by and ${slow.hit} hit a mech held in the middle; the pilot ${flown.map((q) => q.hit).join('/')} hits`);
}

// --- Weapon levels and pickups ----------------------------------------------
{
  const open = (weapon) => createSim(stage, { startS: 200, noEnemies: true, weapon });
  const pull = (sim, secs) => {
    const shots = [];
    for (let i = 0; i < Math.round(secs / DT); i++) {
      const before = new Set(sim.pShots);
      step(sim, { ...NONE, auto: true }, DT);
      for (const sh of sim.pShots) if (!before.has(sh)) shots.push({ ...sh });
      sim.events.length = 0;
    }
    return shots;
  };
  const dps = (shots, secs) => shots.reduce((n, sh) => n + sh.dmg, 0) / secs;
  const one = pull(open(1), 2), two = pull(open(2), 2), three = pull(open(3), 2);
  ok('the one rifle fires from the right hand, every time', one.length > 10 && one.every((sh) => sh.off === 1 && sh.kind === 'bolt'));
  ok('a rifle in each hand: both fire together', two.length % 2 === 0 && two.every((sh, i) => sh.off === (i % 2 ? 1 : -1)));
  ok('the third level adds a lance between the rifles', three.some((sh) => sh.kind === 'lance' && sh.off === 0 && sh.dmg === CFG.LANCE_DAMAGE));
  ok('each weapon level hits harder than the last', dps(one, 2) < dps(two, 2) * 0.8 && dps(two, 2) < dps(three, 2) * 0.8, `${dps(one, 2)} ${dps(two, 2)} ${dps(three, 2)}`);

  // Taking a pickup.
  const take = (kind, setup) => {
    const sim = open(1), p = sim.player;
    if (setup) setup(p);
    dropPickup(sim, kind, p.s + 40, p.x + 6, p.y - 3, 0);
    const score0 = sim.score;
    let got = null;
    for (let i = 0; i < Math.round(2 / DT); i++) { step(sim, NONE, DT); got = sim.events.find((e) => e.type === 'pickup') || got; sim.events.length = 0; }
    return { sim, p, got, gain: sim.score - score0 };
  };
  let r = take('power');
  ok('a power pickup near the mech\'s line is drawn in and raises the weapon', !!r.got && r.p.weapon === 2 && r.sim.pickups.length === 0);
  r = take('power', (p) => { p.weapon = CFG.WEAPON_MAX; });
  ok('a spare power pickup is worth points instead', r.p.weapon === CFG.WEAPON_MAX && r.got && r.got.spare && r.gain >= CFG.POWER_SPARE_SCORE);
  r = take('repair', (p) => { p.hull = 3; });
  ok('a repair mends hull', r.p.hull === 3 + CFG.REPAIR_AMOUNT);
  r = take('repair', (p) => { p.hull = CFG.HULL - 1; });
  ok('a repair never overfills the hull', r.p.hull === CFG.HULL);
  const far = open(1);
  dropPickup(far, 'power', far.player.s + 40, far.player.x + CFG.PICKUP_PULL_RANGE + 6, far.player.y, 0);
  let lost = false;
  for (let i = 0; i < Math.round(2 / DT); i++) { step(far, NONE, DT); lost = lost || far.events.some((e) => e.type === 'pickuplost'); far.events.length = 0; }
  ok('a pickup flown past is lost', lost && far.player.weapon === 1 && far.pickups.length === 0);
}

// --- The trigger: a burst on a press, a charged shot on a hold -----------------
{
  const open = (weapon = 1, opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, weapon, ...opts }); sim.player.hull = 1e9; return sim; };
  // Play a list of [seconds, what is held], gathering the shots and events.
  const play = (sim, script) => {
    const shots = [], events = [];
    for (const [secs, input] of script) {
      for (let i = 0; i < Math.round(secs / DT); i++) {
        const before = new Set(sim.pShots);
        step(sim, { ...NONE, ...input }, DT);
        for (const sh of sim.pShots) if (!before.has(sh)) shots.push({ ...sh, t: sim.t });
        events.push(...sim.events);
        sim.events.length = 0;
      }
    }
    return { shots, events, count: (type) => events.filter((e) => e.type === type).length };
  };
  const HOLD = { fire: true }, OFF = {}, AUTO = { auto: true };
  const gap = 1 / CFG.FIRE_RATE[1], burstTime = CFG.BURST * gap;
  const charged = (r) => r.shots.filter((sh) => sh.kind === 'charged');

  let r = play(open(), [[0.05, HOLD], [1, OFF]]);
  ok('a press fires a burst of three, however briefly it is held', CFG.BURST === 3 && r.shots.length === CFG.BURST && r.shots.every((sh) => sh.kind === 'bolt'), `${r.shots.length} shots`);
  ok('...at the rifle\'s own rate', r.shots.every((sh, i) => i === 0 || Math.abs(sh.t - r.shots[i - 1].t - gap) < DT * 1.5));
  r = play(open(1, { startArena: true }), [[0.05, HOLD], [1, OFF]]);
  ok('...and in the arena too', r.shots.length === CFG.BURST);

  const taps = (every, secs) => { const script = []; for (let t = 0; t < secs - 1e-9; t += every) script.push([every / 2, HOLD], [every / 2, OFF]); return script; };
  r = play(open(), taps(burstTime, 3));
  ok('a tap for each burst keeps the rifle firing as fast as holding used to', Math.abs(r.shots.length - 3 * CFG.FIRE_RATE[1]) <= 1, `${r.shots.length} shots in 3 s`);
  ok('...and tapping never charges', r.count('charging') === 0 && charged(r).length === 0);
  r = play(open(), taps(burstTime / 2, 3));
  ok('tapping faster lines up the next burst, and fires no faster', Math.abs(r.shots.length - 3 * CFG.FIRE_RATE[1]) <= CFG.BURST, `${r.shots.length} shots in 3 s`);

  // Holding on: the burst, then quiet while the charge builds.
  let sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME / 2, HOLD]]);
  ok('held past the burst, a charge builds', r.shots.length === CFG.BURST && r.count('charging') === 1 && sim.player.charge > 0.4 && sim.player.charge < 0.6, `charge ${sim.player.charge.toFixed(2)}`);
  r = play(sim, [[CFG.CHARGE_TIME, HOLD]]);
  ok('...the rifle stays quiet, and the charge fills and stops', r.shots.length === 0 && sim.player.charge === 1 && r.count('charged') === 1);
  r = play(sim, [[0.05, OFF]]);
  let big = charged(r)[0];
  ok('letting go fires the charged shot, once', r.shots.length === 1 && !!big && r.count('chargefire') === 1 && sim.player.charge === 0);
  ok('a full charge does its whole damage, is wider than a bolt, and passes through', !!big && big.dmg === CFG.CHARGE_DAMAGE[1] && big.radius === CFG.CHARGE_RADIUS && Array.isArray(big.hit));
  r = play(sim, [[0.5, HOLD]]);
  ok('the rifle takes a moment to fire again after it', r.shots.length > 0 && r.shots[0].t - big.t >= CFG.CHARGE_RECOVER - DT * 1.5, `${(r.shots[0]?.t - big.t).toFixed(3)} s`);

  sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME * 0.7, HOLD], [0.05, OFF]]);
  const part = charged(r)[0];
  ok('let go early, the shot is weaker and stops at what it hits', !!part && part.dmg > 0 && part.dmg < CFG.CHARGE_DAMAGE[1] * 0.8 && part.radius < CFG.CHARGE_RADIUS && !part.hit, part ? `${part.dmg.toFixed(1)}` : 'none');
  sim = open();
  r = play(sim, [[burstTime + CFG.CHARGE_TIME * CFG.CHARGE_MIN * 0.5, HOLD], [0.05, OFF]]);
  ok('let go too early, nothing is fired and the charge is gone', charged(r).length === 0 && r.count('chargedrop') === 1 && sim.player.charge === 0);

  // What it is worth, against one target that every shot reaches.
  const worth = [1, 2, 3].map((w) => {
    const pullDmg = play(open(w), [[0.01, HOLD], [0.02, OFF]]).shots.reduce((n, sh) => n + sh.dmg, 0);
    const tap = pullDmg * CFG.FIRE_RATE[w], burst = CFG.BURST / CFG.FIRE_RATE[w];
    const cycle = (k) => (pullDmg * CFG.BURST + CFG.CHARGE_DAMAGE[w] * k) / (burst + CFG.CHARGE_TIME * k + CFG.CHARGE_RECOVER);
    return { tap, full: cycle(1), least: cycle(CFG.CHARGE_MIN) };
  });
  ok('a full charge beats tapping against one target; the least charge does not', worth.every((v) => v.full > v.tap * 1.1 && v.full < v.tap * 1.5 && v.least < v.tap), JSON.stringify(worth));
  ok('the charged shot grows with the weapon level', CFG.CHARGE_DAMAGE[1] < CFG.CHARGE_DAMAGE[2] && CFG.CHARGE_DAMAGE[2] < CFG.CHARGE_DAMAGE[3]);

  // Two targets in a line: a full charge goes through the first to the second.
  const line = (hold) => {
    const sim = open(), p = sim.player;
    const dummy = (id, ds) => ({ id, type: 'turret', hp: 100, radius: CFG.TURRET_RADIUS, s: p.s + ds, x: p.x, y: p.y + 0.2, ps: p.s + ds, px: p.x, py: p.y + 0.2, vs: 0, vx: 0, vy: 0, fireCd: 1e9, flash: 0, pace: 1, salvage: 0 });
    sim.enemies.push(dummy(1, 190), dummy(2, 215));
    const r = play(sim, [[hold, HOLD], [0.6, OFF]]);
    return { near: 100 - sim.enemies[0].hp, far: 100 - sim.enemies[1].hp, heavy: r.events.filter((e) => e.type === 'hit' && e.heavy).length };
  };
  let l = line(burstTime + CFG.CHARGE_TIME + 0.1);
  ok('a full charge passes through one enemy into the next, and harms each once', l.near === CFG.BURST + CFG.CHARGE_DAMAGE[1] && l.far === CFG.CHARGE_DAMAGE[1] && l.heavy === 2, JSON.stringify(l));
  l = line(burstTime + CFG.CHARGE_TIME * 0.7);
  ok('a part charge stops at the first', l.near > CFG.BURST && l.far === 0 && l.heavy === 1, JSON.stringify(l));

  // The mech firing by itself: a touch screen, and the autopilot.
  r = play(open(), [[2, AUTO]]);
  ok('firing by itself is steady, at the rifle\'s rate, and never charges', Math.abs(r.shots.length - 2 * CFG.FIRE_RATE[1]) <= 1 && r.count('charging') === 0, `${r.shots.length} shots in 2 s`);
  sim = open();
  play(sim, [[0.5, AUTO]]);
  r = play(sim, [[gap + CFG.CHARGE_TIME + 0.05, { auto: true, fire: true }]]);
  ok('...and a hold then goes straight to charging, with no burst first', r.shots.length <= 1 && sim.player.charge === 1, `${r.shots.length} shots, charge ${sim.player.charge.toFixed(2)}`);
  r = play(sim, [[1, AUTO]]);
  ok('...and the rifle carries on by itself after the charged shot', charged(r).length === 1 && r.shots.length > 1 + 0.5 * CFG.FIRE_RATE[1]);
  const flown = createSim(stage), fought = createSim(stage, { startArena: true });
  run(fought, 3, NONE);
  ok('the autopilot leaves the rifle firing by itself, and never holds the trigger', [pilot(flown), pilot(fought)].every((i) => i.auto === true && i.fire === false));
  ok('every device is told how to charge a shot', [{ kind: 'keyboard' }, { kind: 'gamepad', pad: 'xbox' }, { kind: 'touch' }].every((d) => controlText(d).rows.some((row) => /charge/i.test(row.text))));
}

// --- The homing lasers: locks gather under the reticle, a press launches them ---
{
  const open = (opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, ...opts }); sim.player.hull = 1e9; return sim; };
  const racks = loadout({ ...baseParts(), shoulders: topMark('shoulders') });
  // A target that hangs in front of the mech, as a flyer does, and does nothing.
  const put = (sim, ahead, x, y, hp = CFG.FLYER_HP, type = 'flyer') => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type, hp, radius: 2, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1,
      rel: ahead, hold: ahead, t: 0, life: 1e9, bx: x, by: y, ax: 0, ay: 0, wx: 0, wy: 0, ph: 0 };
    sim.enemies.push(e);
    return e;
  };
  const play = (sim, secs, input = NONE) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT); i++) { step(sim, typeof input === 'function' ? input(sim) : input, DT); events.push(...sim.events); sim.events.length = 0; }
    return events;
  };
  const count = (events, type) => events.filter((e) => e.type === type).length;
  const GO = { ...NONE, lasers: true };

  // Gathering.
  let sim = open(), p = sim.player;
  ok('with nothing in sight there is nothing to lock', count(play(sim, 1), 'lock') === 0 && p.locks.length === 0);
  ok('...and a press launches nothing, and says so', count(play(sim, DT, GO), 'nolock') === 1 && sim.pShots.length === 0);
  for (const x of [-3, 0, 3]) put(sim, 70, x, 0);
  const wide = put(sim, 70, 14, 0);
  let ev = play(sim, 4 * CFG.LOCK_TIME + 0.02);
  ok('each target under the reticle is locked, once', count(ev, 'lock') === 3 && new Set(p.locks).size === 3, `${count(ev, 'lock')}`);
  ev = play(sim, 2);
  ok('a target takes no more locks than it needs, and one off to the side none', p.locks.length === 3 && locksOn(p, wide) === 0);
  play(sim, 1, (s) => ({ ...NONE, x: clamp((14 - s.player.x) / 2, -1, 1) }));
  ok('...until the reticle is swept over it, and the others keep theirs', locksOn(p, wide) === 1 && p.locks.length === 4);
  put(sim, 70, 14, 3);
  play(sim, 1);
  ok('there are only so many locks', p.laserMax === CFG.LASER_LOCKS[1] && p.locks.length === p.laserMax);
  const fallen = p.locks[0];
  fallen.hp = 0;
  play(sim, 2 * DT);
  ok('a lock goes with its target', !p.locks.includes(fallen));

  // Launching.
  sim = open(); p = sim.player;
  const flock = [-5, -2, 2, 5].map((x) => put(sim, 70, x, 0));
  play(sim, 1);
  ev = play(sim, DT, GO);
  const away = sim.pShots.filter((sh) => sh.kind === 'laser');
  ok('a press launches one laser for each lock, to both sides', count(ev, 'lasers') === 1 && away.length === 4 && p.locks.length === 0 && new Set(away.map((sh) => sh.home)).size === 4 && away.some((sh) => sh.vx > 10) && away.some((sh) => sh.vx < -10));
  ev = play(sim, 1.2, GO);
  ok('every laser finds its target', count(ev, 'kill') === 4 && flock.every((e) => e.hp <= 0) && sim.pShots.length === 0, `${count(ev, 'kill')} down`);
  ok('holding the button launches once', count(ev, 'lasers') === 0 && count(ev, 'nolock') === 0);

  sim = open(); p = sim.player;
  put(sim, 70, 0, 0, 1e6);
  play(sim, 0.5); play(sim, DT, GO);
  ev = play(sim, CFG.LASER_RECOVER - 0.05);
  ok('after a launch the locks take a while to start again', count(ev, 'lock') === 0);
  ev = play(sim, 0.3);
  ok('...and then they do', count(ev, 'lock') === 1);
  ev = play(sim, CFG.LOCK_AGAIN * 3.2);
  ok('one big target takes them one after another, slowly', count(ev, 'lock') === 3 && locksOn(p, sim.enemies[0]) === 4, `${count(ev, 'lock')}`);

  // Whatever the target is doing, it is hit: weaving, and at any throttle.
  let met = true;
  for (const mult of [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX]) for (const far of [25, 80, 200]) {
    const s = open({ loadout: racks });
    s.player.throttle = s.player.mult = mult;
    const e = put(s, far, 0, 0, 1e6);
    Object.assign(e, { ax: 6, ay: 4, wx: 1.6, wy: 2 });
    play(s, CFG.LOCK_TIME + 3 * CFG.LOCK_AGAIN + 0.6, (q) => ({ ...NONE, x: clamp(e.x - q.player.x, -1, 1), y: clamp(e.y - q.player.y, -1, 1) }));
    const n = s.player.locks.length, hp = e.hp;
    play(s, DT, GO); play(s, 2);
    if (!n || hp - e.hp !== n * CFG.LASER_DAMAGE) { met = false; console.log(`  missed: throttle ${mult}, range ${far}: ${n} locks, ${hp - e.hp} damage`); }
  }
  ok('a laser meets its target however it weaves, at any range and speed', met);

  // A target that falls first: its laser flies on and fades, and does not hang about.
  sim = open(); p = sim.player;
  const gone = put(sim, 70, 0, 0);
  play(sim, 0.3); play(sim, 0.1, GO);
  gone.hp = 0;
  play(sim, CFG.LASER_COAST + 0.05);
  ok('a laser whose target has gone fades', sim.pShots.length === 0);

  // In a tube the fan stays inside it.
  sim = createSim(stage, { startS: 4200, noEnemies: true, loadout: racks }); p = sim.player; p.hull = 1e9;
  for (const x of [-2, 0, 2]) put(sim, 60, x, 0, 12);
  sim.obstacles.length = 0;
  play(sim, 5);
  const sent = p.locks.length;
  let inside = true;
  play(sim, DT, GO);
  play(sim, 1, (s) => { for (const sh of s.pShots) if (Math.abs(sh.x) > stage.tubeHW(sh.ps) + 0.3 || Math.abs(sh.y) > stage.tubeHH(sh.ps) + 0.3) inside = false; return NONE; });
  ok('the fan does not leave through the walls', sent === 8 && inside, `${sent} sent`);

  // Walls: no lock without a clear line.
  const from = { s: 0, x: 0, y: 0 }, to = { s: 100, x: 10, y: 0 }, gap = (o) => o.gw;
  const box = { kind: 'box', s0: 48, s1: 52, x0: 3, x1: 8, y0: -5, y1: 5 }, gate = { kind: 'gate', s0: 48, s1: 52, gx: 5, gy: 0, gw: 3, gh: 2 };
  ok('a box on the line is in the way, and one beside it or beyond is not', !clearLine([box], from, to, gap) && clearLine([{ ...box, x0: 8, x1: 12 }], from, to, gap) && clearLine([{ ...box, s0: 120, s1: 125 }], from, to, gap));
  ok('a gate is clear through its gap and not through its wall', clearLine([gate], from, to, gap) && !clearLine([{ ...gate, gx: -5 }], from, to, gap) && !clearLine([{ ...gate, gy: 6 }], from, to, gap));
  const door = stage.obstacles.find((o) => o.kind === 'box');
  sim = createSim(stage, { startS: door.s0 - 40, noEnemies: true });
  sim.player.x = sim.player.px = (door.x0 + door.x1) / 2;
  const behind = put(sim, 80, sim.player.x, 0);
  play(sim, 0.4);
  ok('nothing is locked through a pillar', sim.player.locks.length === 0 && sim.enemies.includes(behind));

  // In the arena: the boss, one lock at a time, and a steady gain, not a better rifle.
  const fight = (parts, secs) => {
    const s = createSim(stage, { startArena: true, loadout: loadout({ ...baseParts(), shoulders: parts }) });
    s.player.hull = 1e9; s.boss.hp = s.boss.maxHp = 1e6; s.arenaObstacles = [];
    run(s, 3, NONE);
    const hp = s.boss.hp;
    run(s, secs, (q) => ({ ...NONE, lasers: q.player.locks.length === q.player.laserMax }));
    return (hp - s.boss.hp) / secs;
  };
  const four = fight(1, 60), eight = fight(2, 60), rifle = CFG.FIRE_RATE[1];
  ok('in the arena the lasers lock the boss and hit it', four > 1, `${four.toFixed(2)} a second`);
  ok('...which adds to the rifle and does not replace it', four < rifle * 0.4 && eight < rifle * 0.45, `${four.toFixed(1)} and ${eight.toFixed(1)} a second against ${rifle}`);
  ok('a better set of racks holds more locks', createSim(stage, { loadout: racks }).player.laserMax > createSim(stage).player.laserMax);

  // The stage, flown by a pilot that uses them as they fill.
  const swarmer = (s) => ({ ...pilot(s), lasers: s.player.locks.length >= 3 && !s.player.laserHeld });
  const fly = (with_) => {
    const s = createSim(stage);
    let sent = 0;
    for (let i = 0; i < 400 / DT && s.state === 'play'; i++) { step(s, with_ ? swarmer(s) : pilot(s), DT); for (const e of s.events) if (e.type === 'lasers') sent += e.n; s.events.length = 0; }
    return { s, sent };
  };
  const w = fly(true), w2 = fly(true), wo = fly(false);
  ok('a pilot using the lasers clears the stage, with no fewer shot down', w.s.state === 'clear' && w.s.kills >= wo.s.kills && w.sent > 20, `${w.s.state}, ${w.s.kills} against ${wo.s.kills}`);
  ok('...and it is the same every time', w.s.score === w2.s.score && w.s.t === w2.s.t);
  console.log(`lasers: pilot sent ${w.sent}, ${w.s.kills} kills against ${wo.s.kills} without, ${w.s.t.toFixed(1)}s against ${wo.s.t.toFixed(1)}s, score ${Math.round(w.s.score)} against ${Math.round(wo.s.score)};  boss ${four.toFixed(1)} and ${eight.toFixed(1)} damage a second`);
}

// --- The blade: a tap swings it, and it cuts what is in reach -------------------
{
  const open = (opts = {}) => { const sim = createSim(stage, { startS: 200, noEnemies: true, ...opts }); sim.player.hull = 1e9; return sim; };
  const edge = (mark) => loadout({ ...baseParts(), blade: mark });
  // A target that keeps its place by the mech, as a flyer does, and does nothing.
  const put = (sim, ahead, x, y, hp = 1e6) => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type: 'flyer', hp, radius: 2, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1,
      rel: ahead, hold: ahead, t: 0, life: 1e9, bx: x, by: y, ax: 0, ay: 0, wx: 0, wy: 0, ph: 0 };
    sim.enemies.push(e);
    return e;
  };
  // Something bolted to the world, which the mech flies past.
  const bolt = (sim, ahead, x, y, hp = CFG.TURRET_HP) => {
    const s = sim.player.s + ahead;
    const e = { id: sim.nextId++, type: 'turret', where: 'floor', hp, radius: CFG.TURRET_RADIUS, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 1e9, pace: 1, salvage: 1 };
    sim.enemies.push(e);
    return e;
  };
  const play = (sim, secs, input = NONE) => {
    const events = [];
    for (let i = 0; i < Math.round(secs / DT); i++) { step(sim, typeof input === 'function' ? input(sim, i) : input, DT); events.push(...sim.events); sim.events.length = 0; }
    return events;
  };
  const count = (events, type) => events.filter((e) => e.type === type).length;
  const TAP = { ...NONE, blade: true };
  const reach = CFG.BLADE_REACH[1], cut = CFG.BLADE_DAMAGE[1], R = 2;

  ok('the swing has time to cut, and then to fold away', CFG.BLADE_WINDUP > 0 && CFG.BLADE_CUT > 0 && CFG.BLADE_WINDUP + CFG.BLADE_CUT < CFG.BLADE_TIME);

  // A swing.
  let sim = open(), p = sim.player;
  ok('the blade starts folded away', p.bladeT === 0 && bladePose(p).out === 0 && bladePose(p).lit === 0);
  let ev = play(sim, DT, TAP);
  ok('a tap swings it, whatever is or is not there', count(ev, 'swing') === 1 && p.bladeT > 0);
  play(sim, CFG.BLADE_WINDUP + CFG.BLADE_CUT / 2, TAP);
  ok('...it is out and lit while it cuts', bladePose(p).out === 1 && bladePose(p).lit === 1 && Math.abs(bladePose(p).sweep) < 0.2);
  ev = play(sim, CFG.BLADE_TIME * 3, TAP);
  ok('holding the button swings once', count(ev, 'swing') === 0);
  ok('...and it folds away again', p.bladeT === 0 && bladePose(p).out === 0);
  play(sim, DT); play(sim, DT, TAP);
  ok('one swing goes one way and the next comes back', p.bladeN === 2 && bladePose(p).side === -1 && bladePose({ ...p, bladeN: 1 }).side === 1);

  // What it cuts.
  sim = open(); p = sim.player;
  const front = put(sim, reach + R - 0.5, 0, 0), beyond = put(sim, reach + R + 1, 0, 0), behind = put(sim, -(CFG.BLADE_BACK + 1), 0, 0);
  const beside = put(sim, 1, reach + R - 0.5, 0), above = put(sim, 1, 0, reach + R - 0.5), wide = put(sim, 1, -(reach + R + 1), 0);
  ok('what is in reach is known before the swing', [front, beside, above].every((e) => inReach(sim, e)) && [beyond, behind, wide].every((e) => !inReach(sim, e)));
  const when = [];
  play(sim, DT, TAP);
  for (let i = 1; i < Math.round(CFG.BLADE_TIME / DT) + 4; i++) { step(sim, NONE, DT); for (const e of sim.events) if (e.type === 'hit' && e.blade) when.push(i * DT); sim.events.length = 0; }
  ok('a swing cuts what is in front, beside and above, each once', [front, beside, above].every((e) => 1e6 - e.hp === cut) && when.length === 3, `${when.length} cuts, ${1e6 - front.hp}`);
  ok('...and not what is beyond its reach, or behind the mech', [beyond, behind, wide].every((e) => e.hp === 1e6));
  ok('it cuts only while it passes: not as it unfolds, nor as it folds away', when.every((at) => at >= CFG.BLADE_WINDUP - DT && at <= CFG.BLADE_WINDUP + CFG.BLADE_CUT + DT), when.map((v) => v.toFixed(3)).join(' '));

  // A press during a swing lines up the next.
  sim = open(); p = sim.player;
  let dummy = put(sim, reach, 0, 0);
  play(sim, DT, TAP); play(sim, 0.1); play(sim, DT, TAP);
  ev = play(sim, CFG.BLADE_TIME * 3);
  ok('a press during a swing lines up one more, and only one', count(ev, 'swing') === 1 && 1e6 - dummy.hp === 2 * cut, `${count(ev, 'swing')} more, ${1e6 - dummy.hp}`);
  const hp = dummy.hp;
  play(sim, 4.2, (s, i) => ({ ...NONE, blade: i % 12 < 6 }));
  const swings = (hp - dummy.hp) / cut;
  ok('tapping in time swings as fast as the blade can, and no faster', Math.abs(swings - 4.2 / CFG.BLADE_TIME) <= 1, `${swings} swings in 4.2 s`);

  // What it brings down scores more than a shot would.
  const felled = (byBlade) => {
    const s = open(), e = put(s, reach, 0, 0, CFG.FLYER_HP);
    if (!byBlade) e.hp = 0;
    return { events: [...play(s, DT, byBlade ? TAP : NONE), ...play(s, 1)], s };
  };
  const a = felled(true), b = felled(false);
  ok('the blade brings down a drone in one swing', a.s.kills === 1 && a.events.some((e) => e.type === 'kill' && e.blade) && b.events.some((e) => e.type === 'kill' && !e.blade));
  ok('...and that scores more than shooting it down', Math.round(a.s.score - b.s.score) === Math.round(CFG.KILL_SCORE * (CFG.BLADE_SCORE - 1)) && CFG.BLADE_SCORE > 1, `${(a.s.score - b.s.score).toFixed(1)}`);

  // A better blade.
  for (let mark = 2; mark <= topMark('blade'); mark++) {
    ok(`blade mark ${mark} reaches further and cuts deeper than the one before`, CFG.BLADE_REACH[mark] > CFG.BLADE_REACH[mark - 1] && CFG.BLADE_DAMAGE[mark] > CFG.BLADE_DAMAGE[mark - 1]
      && createSim(stage, { loadout: edge(mark) }).player.bladeReach === CFG.BLADE_REACH[mark] && createSim(stage, { loadout: edge(mark) }).player.bladeDamage === CFG.BLADE_DAMAGE[mark]);
  }
  const long = open({ loadout: edge(topMark('blade')) }), short = open();
  const farL = put(long, CFG.BLADE_REACH[topMark('blade')] + R - 0.5, 0, 0), farS = put(short, CFG.BLADE_REACH[topMark('blade')] + R - 0.5, 0, 0);
  for (const s of [long, short]) { play(s, DT, TAP); play(s, CFG.BLADE_TIME); }
  ok('the best blade cuts what the first cannot reach', 1e6 - farL.hp === CFG.BLADE_DAMAGE[topMark('blade')] && farS.hp === 1e6);

  // Swinging by itself (a touch screen): only when it would cut something.
  sim = open(); p = sim.player;
  const SELF = { ...NONE, autoBlade: true };
  ok('left to itself, the blade stays folded with nothing in reach', count(play(sim, 2, SELF), 'swing') === 0);
  put(sim, 60, 0, 0);
  ok('...and with something out ahead of it', count(play(sim, 2, SELF), 'swing') === 0);
  dummy = put(sim, reach, 0, 0);
  ev = play(sim, 2, SELF);
  ok('...and swings, again and again, at what is in reach', count(ev, 'swing') >= 4 && 1e6 - dummy.hp === count(ev, 'swing') * cut, `${count(ev, 'swing')} swings`);
  ok('...but not when it is told to hold', count(play(sim, 2, NONE), 'swing') <= 1);

  // On the path the level brings things to the blade. A swing begun when the
  // mark shows (wouldCut) cuts a turret flown past, at any speed.
  let pathOk = true, selfOk = true;
  for (const [mult, boost] of [[CFG.THROTTLE_MIN, false], [1, false], [CFG.THROTTLE_MAX, false], [CFG.THROTTLE_MAX, true]]) for (const self of [false, true]) {
    const s = open();
    s.player.throttle = s.player.mult = mult;
    const e = bolt(s, 160, s.player.x + 5, s.player.y - 3);
    play(s, 4.6, (q) => ({ ...NONE, dash: boost, autoBlade: self, blade: !self && q.enemies.some((k) => wouldCut(q, k)) }));
    if (s.kills !== 1 || e.hp > 0) { if (self) selfOk = false; else pathOk = false; console.log(`  missed: throttle ${mult}${boost ? ' boosting' : ''}${self ? ', by itself' : ''}: turret at ${e.hp}`); }
  }
  ok('a turret flown past is cut down by a swing begun when the mark shows, at any speed', pathOk);
  ok('...and by the blade swinging by itself', selfOk);
  sim = open(); p = sim.player;
  const passed = bolt(sim, 160, p.x + reach + CFG.TURRET_RADIUS + 2, p.y);
  play(sim, 4.6, SELF);
  ok('one that passes out of reach is left alone', passed.hp === CFG.TURRET_HP && p.bladeN === 0);

  // In the arena the mech can close with the boss, and there the blade is
  // worth more than the rifle: that is the reason to go in.
  const fight = (mark, how, secs = 20) => {
    const s = createSim(stage, { startArena: true, loadout: edge(mark) });
    s.player.hull = 1e9; s.boss.hp = s.boss.maxHp = 1e6; s.arenaObstacles = [];
    const close = (q) => ({ ...NONE, throttle: 1, y: clamp((q.boss.y - q.player.y) / 3, -1, 1) });
    run(s, 6, how === 'far' ? NONE : close);
    const before = s.boss.hp;
    run(s, secs, (q, i) => (how === 'far' ? { ...NONE, blade: i % 12 < 6 } : { ...close(q), blade: how !== 'rifle' && i % 12 < 6, auto: how === 'rifle' }));
    return { rate: (before - s.boss.hp) / secs, s };
  };
  const b1 = fight(1, 'blade'), b3 = fight(topMark('blade'), 'blade'), rifle = fight(1, 'rifle'), far = fight(1, 'far');
  ok('in the arena the blade cuts the boss, swing after swing, once the mech has closed with it', b1.rate > 0.9 * cut / CFG.BLADE_TIME, `${b1.rate.toFixed(1)} a second`);
  ok('...and does nothing from where the fight begins', far.rate === 0 && far.s.player.bladeN > 10);
  ok('up close it is worth more than the rifle, though not several times as much', b1.rate > rifle.rate * 1.2 && b1.rate < rifle.rate * 2, `${b1.rate.toFixed(1)} against ${rifle.rate.toFixed(1)} a second`);
  ok('a better blade does more', b3.rate > b1.rate * 1.5);
  const again = fight(1, 'blade');
  ok('a fight with the blade is the same every time', again.s.boss.hp === b1.s.boss.hp && again.s.player.s === b1.s.player.s);
  console.log(`blade: at the boss ${b1.rate.toFixed(1)} damage a second, ${b3.rate.toFixed(1)} with the best, against the rifle's ${rifle.rate.toFixed(1)}`);
}

// --- What the enemy's small machines are drawn as ------------------------------
{
  const kinds = Object.keys(FOE_LOOKS), all = Object.values(FOE_LOOKS).flat();
  const have = new Set(readdirSync(path.join(root, 'assets/models')));
  const art = readFileSync(path.join(root, 'src/art/foes.js'), 'utf8'), written = readFileSync(path.join(root, 'tools/foes_model.mjs'), 'utf8');
  ok('flyers, gunships, turrets and mines each have more than one look, and no look is of two kinds', kinds.join() === 'flyer,gunship,turret,mine' && kinds.every((k) => FOE_LOOKS[k].length >= 3) && new Set(all).size === all.length);
  ok('every look has a model, written by tools/foes_model.mjs, and a size to be drawn at; a turret has its post',
    all.every((l) => have.has(`foe_${l}.glb`) && written.includes(`part('${l}', [`) && new RegExp(`\\b${l}: \\{ size: [0-9.]+ \\}`).test(art)) && have.has('foe_post.glb'),
    all.filter((l) => !have.has(`foe_${l}.glb`)).join());
  // Every stage, and every practice path: what it lays is of its own looks.
  const built = [...Array.from({ length: STAGE_LAST }, (_, i) => makeStage(i + 1)), ...Object.keys(PATHS).map((name) => makeStage(1, { path: name }))];
  const laid = (st) => [...st.spawns, ...(st.rockfall ? st.rockfall.spawns : [])].filter((q) => kinds.includes(q.type));
  ok('every stage says which looks it has, of every kind', built.every((st) => kinds.every((k) => Array.isArray(st.foes[k]) && st.foes[k].length >= 1 && st.foes[k].every((l) => FOE_LOOKS[k].includes(l)))
    && (st.foes.interceptor || []).every((l) => FOE_LOOKS.flyer.includes(l))));
  ok('everything a stage lays has one of its looks', built.every((st) => laid(st).every((q) => (q.from === 'behind' && st.foes.interceptor ? st.foes.interceptor : st.foes[q.type]).includes(q.look))),
    built.flatMap((st) => laid(st).filter((q) => !q.look).map((q) => `${st.name} ${q.type}`)).slice(0, 4).join());
  ok('a wave of flyers is all of one look, and so is a field of mines laid together', built.every((st) => {
    const waves = new Map();
    for (const q of st.spawns) if (q.type === 'flyer' && q.wave !== undefined) { if (!waves.has(q.wave)) waves.set(q.wave, q.look); else if (waves.get(q.wave) !== q.look) return false; }
    return true;
  }));
  const menu = built.slice(0, STAGE_COUNT), flown = (st) => [...new Set(laid(st).filter((q) => q.type === 'flyer').map((q) => q.look))].sort();
  ok('every stage in the menu flies at least two looks of flyer, and no two stages the same ones', menu.every((st) => flown(st).length >= 2) && new Set(menu.map((st) => flown(st).join())).size === menu.length,
    menu.map((st) => flown(st).join('+')).join(' '));
  ok('...and every look a stage names it lays, and every look there is some stage has', menu.every((st) => kinds.every((k) => st.foes[k].every((l) => laid(st).some((q) => q.type === k && q.look === l))))
    && all.every((l) => menu.some((st) => laid(st).some((q) => q.look === l))), all.filter((l) => !menu.some((st) => laid(st).some((q) => q.look === l))).join());
  ok('a stage and the stage before it do not share their gunship, their turret and their mine all three', menu.every((st, i) => i === 0 || ['gunship', 'turret', 'mine'].some((k) => st.foes[k][0] !== menu[i - 1].foes[k][0])));
  // The simulation carries the look, and asks nothing of it.
  const st = built[1], sim = createSim(st, { seed: 1 });
  for (const k of kinds) spawn(sim, st.spawns.find((q) => q.type === k));
  ok('an enemy is made with its spawn\'s look', sim.enemies.length === 4 && sim.enemies.every((e, i) => e.look === st.spawns.find((q) => q.type === kinds[i]).look && FOE_LOOKS[e.type].includes(e.look)));
  const use = ['sim', 'arena', 'pilot', 'lasers', 'blade', 'held', 'loco', 'door'].map((f) => readFileSync(path.join(root, `src/${f}.js`), 'utf8')).join('\n');
  ok('...and no rule asks what an enemy looks like', !/\b(e|en|tg|foe|enemy|target)\.look\b/.test(use.replace('e.look = sp.look', '')));
}

// --- Mines and gunships -----------------------------------------------------
{
  const at = (type) => stage.spawns.find((sp) => sp.type === type);
  const kinds = new Set(stage.spawns.map((sp) => sp.type));
  ok('the stage has four kinds of enemy', ['flyer', 'turret', 'mine', 'gunship'].every((k) => kinds.has(k)), [...kinds].join(' '));
  const drops = stage.spawns.filter((sp) => sp.drop).map((sp) => sp.drop);
  ok('the stage carries enough power to reach the top weapon, and some repairs', drops.filter((d) => d === 'power').length >= CFG.WEAPON_MAX - 1 && drops.filter((d) => d === 'repair').length >= 2, drops.join(' '));

  // A mine: left alone it arms and bursts; shot in time it just dies.
  const mine = at('mine');
  const tally = (fire) => {
    const sim = createSim(stage, { startS: mine.s - 200 });
    sim.enemies.length = 0; sim.spawnIdx = stage.spawns.length;       // only this mine
    sim.enemies.push({ id: 1, type: 'mine', hp: CFG.MINE_HP, radius: CFG.MINE_RADIUS, score: CFG.MINE_SCORE, s: mine.s, x: fire ? 6 : 14, y: 0, ps: mine.s, px: fire ? 6 : 14, py: 0, vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0, fuse: -1 });
    sim.player.hull = 1e9;
    const seen = {};
    let ring = 0, armedAt = -1, burstAt = -1;
    for (let i = 0; i < Math.round(4.5 / DT); i++) {
      step(sim, { ...NONE, x: fire ? clamp((6 - sim.player.x) / 2, -1, 1) : 0, auto: fire }, DT);
      for (const e of sim.events) { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'minearm') armedAt = sim.t; if (e.type === 'mineburst') { burstAt = sim.t; ring = sim.eShots.length; } }
      sim.events.length = 0;
    }
    return { seen, ring, fuse: burstAt - armedAt, sim };
  };
  let m = tally(false);
  ok('a mine left alone arms, then bursts into a ring', m.seen.minearm === 1 && m.seen.mineburst === 1 && m.ring === CFG.MINE_RING_COUNT && Math.abs(m.fuse - CFG.MINE_FUSE) < 0.02, JSON.stringify(m.seen));
  ok('a mine given a wide berth does no harm: its ring spreads slowly', m.sim.player.hull === 1e9);
  m = tally(true);
  ok('a mine shot in time just dies', m.seen.kill === 1 && !m.seen.mineburst && m.ring === 0, JSON.stringify(m.seen));

  // A gunship: holds off, fires fans, and leaves its cargo when shot down.
  const g = at('gunship');
  const sim = createSim(stage, { startS: g.at - 5 });
  sim.player.hull = 1e9;
  let fans = 0, most = 0, dropped = null, nearest = 1e9;
  for (let i = 0; i < Math.round(9 / DT); i++) {
    step(sim, NONE, DT);
    const n = sim.events.filter((e) => e.type === 'efire').length;
    most = Math.max(most, n);
    const ship = sim.enemies.find((e) => e.type === 'gunship');
    if (ship && ship.t > 3) nearest = Math.min(nearest, ship.s - sim.player.s);
    sim.events.length = 0;
  }
  ok('a gunship fires fans of shots', most >= CFG.GUNSHIP_FAN, `${most} at once`);
  ok('a gunship holds further off than a flyer', nearest > 70, `${nearest.toFixed(0)}`);
  const ship = sim.enemies.find((e) => e.type === 'gunship');
  ship.hp = 0;
  step(sim, NONE, DT);
  dropped = sim.events.find((e) => e.type === 'drop');
  ok('a gunship leaves its cargo when shot down', !!dropped && dropped.kind === g.drop && sim.pickups.length === 1);
}

// --- Controls: every device names its own buttons ------------------------------
{
  // The ids are as browsers report them: Chrome, then Firefox or Safari.
  const ids = {
    switch: ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', '057e-2009-Pro Controller', 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)'],
    dualsense: ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', '054c-0ce6-DualSense Wireless Controller', 'DualSense Wireless Controller Extended Gamepad'],
    dualshock: ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'DUALSHOCK 4 Wireless Controller Extended Gamepad'],
    xbox: ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', '045e-02ea-Microsoft X-Box One S pad'],
    generic: ['USB Gamepad (Vendor: 0079 Product: 0011)', '', undefined],
  };
  for (const [family, list] of Object.entries(ids)) {
    for (const id of list) ok(`a gamepad is recognised as ${family}`, padFamily(id) === family, `${id} -> ${padFamily(id)}`);
  }
  ok('every family of gamepad can be recognised', PAD_FAMILIES.every((f) => ids[f]));

  const devices = [{ kind: 'keyboard', pad: 'generic' }, { kind: 'touch', pad: 'generic' }, ...PAD_FAMILIES.map((pad) => ({ kind: 'gamepad', pad }))];
  // A gamepad's buttons by the names printed on them, from the rows that name them.
  const NAMES_OF = (pad) => {
    const rows = controlText({ kind: 'gamepad', pad }).rows;
    return { fire: rows[2].keys[0], dash: rows.find((r) => /^With a direction: dash/.test(r.text)).keys[0], pause: rows.find((r) => /^Pause/.test(r.text)).keys[0] };
  };
  for (const d of devices) {
    const t = controlText(d), who = d.kind === 'gamepad' ? d.pad : d.kind;
    const said = [t.title, t.start, t.launch, t.resume, t.retry, t.again, t.hangar, t.hangarKeys, t.stages, t.stagesKeys, t.options, t.optionsKeys, t.sideOn, t.autopilot, t.arena(false), t.arena(true),
      ...t.rows.flatMap((r) => [r.text, r.label || '', ...(r.keys || [])])];
    ok(`${who}: nothing it says about the controls is missing`, said.every((v) => typeof v === 'string' && !/undefined|null/.test(v)));
    ok(`${who}: every row has keys or a heading, and says what they do`, t.rows.length >= 5 && t.rows.every((r) => (r.label || r.keys.length) && r.text));
    // A touch screen's cards have buttons, so they need no "press this" line.
    ok(`${who}: it says how to start, carry on and go again`, !!t.start && !!t.launch && (d.kind === 'touch' ? !t.resume && !t.retry : !!t.resume && !!t.retry && !!t.again));
    // A mech lost past one of a stage's places (stage 4's way out): that again is the
    // restart control (the pause card's), the whole stage the one that takes what is chosen in a list.
    const restartKey = d.kind === 'gamepad' ? NAMES_OF(d.pad).pause : 'R', wholeKey = d.kind === 'gamepad' ? NAMES_OF(d.pad).fire : 'Space';
    const took = t.takeAgain('the way out');
    ok(`${who}: it says how to take the way out again, or the whole stage`, d.kind === 'touch' ? took === ''
      : took.includes(`${restartKey} to take the way out again`) && took.includes(`${wholeKey} for the whole stage`), took);
    ok(`${who}: it says what to do when the hall's rival is down, and the button that boosts`, /relay/.test(t.downNote)
      && (d.kind === 'touch' ? /Dash/.test(t.downNote) : t.downNote.includes(d.kind === 'gamepad' ? NAMES_OF(d.pad).dash : 'Shift')), t.downNote);
    ok(`${who}: it says how to reach the hangar and how to use it`, !!t.hangarKeys && (d.kind === 'touch' ? !t.hangar : !!t.hangar));
    ok(`${who}: ...and the stage menu`, !!t.stagesKeys && (d.kind === 'touch' ? !t.stages : !!t.stages) && t.stages !== t.hangar || d.kind === 'touch');
    ok(`${who}: ...and the options, and the way back from them`, !!t.optionsKeys && (d.kind === 'touch' ? !t.options : !!t.options && !t.optionsKeys.includes('undefined') && new Set([t.options, t.stages, t.hangar]).size === 3));
  }
  // The same button, by the name printed on it.
  const fire = (pad) => controlText({ kind: 'gamepad', pad }).rows[2].keys[0];
  const pauseLine = (pad) => controlText({ kind: 'gamepad', pad }).resume;
  ok('the bottom face button fires, whatever it is called', fire('xbox') === 'A' && fire('switch') === 'B' && fire('dualsense') === '✕');
  ok('pause is named as on the pad in hand', /Menu/.test(pauseLine('xbox')) && /\+/.test(pauseLine('switch')) && /Options/.test(pauseLine('dualshock')));
  // The top face button launches the lasers in play and works the cards.
  // So do the left and right ones: they open the options and leave them.
  const { RESTART, OPTIONS: OPENS, BACK, ...inPlay } = PAD;
  ok('no gamepad button has two jobs at once', new Set(Object.values(inPlay)).size === Object.keys(inPlay).length && RESTART === PAD.LASERS && OPENS === PAD.BLADE && BACK === PAD.DASH);
  ok('...nor on a card', new Set([PAD.FIRE, RESTART, OPENS, BACK, PAD.CAMERA, PAD.PAUSE]).size === 6);
  for (const d of devices) ok(`${d.kind === 'gamepad' ? d.pad : d.kind}: it says how to launch the lasers`, controlText(d).rows.some((r) => /lasers/i.test(r.text) && r.keys));
  // The blade: its own key and button; on a touch screen it swings by itself, with the firing.
  for (const d of devices) ok(`${d.kind === 'gamepad' ? d.pad : d.kind}: it says how the blade is swung`, controlText(d).rows.some((r) => /blade/i.test(r.text) && r.keys));
  const rowOf = (pad, word) => controlText({ kind: 'gamepad', pad }).rows.find((r) => r.keys && new RegExp(word, 'i').test(r.text));
  ok('the left face button swings the blade, whatever it is called', PAD.BLADE === 2 && rowOf('xbox', '^blade').keys.join() === 'X' && rowOf('switch', '^blade').keys.join() === 'Y' && rowOf('dualsense', '^blade').keys.join() === '□');
  ok('...and no longer dashes: that is the right face button and the left bumper', rowOf('xbox', 'dash').keys.join(' ') === 'B or LB');
  ok('on the keyboard L or F swings it', controlText({ kind: 'keyboard' }).rows.find((r) => /^blade/i.test(r.text)).keys.join(' ') === 'L or F');
  ok('a touch screen has no key for it: the fire button\'s row says it swings by itself', /blade/i.test(controlText({ kind: 'touch' }).rows.find((r) => r.keys && r.keys[0] === 'Fire').text));
  // The lock on a boss made of parts: there on every device, and marked as only for that fight.
  for (const d of devices) {
    const t = controlText(d), row = t.rows.find((r) => r.only === 'parts'), who = d.kind === 'gamepad' ? d.pad : d.kind;
    ok(`${who}: it says how the lock is moved`, row && row.keys.length && /lock/i.test(row.text) && t.lock.includes(row.keys[0]) && (d.kind === 'touch' ? t.lockNote === '' : t.lockNote.includes(row.keys[0])), JSON.stringify(row));
  }
  // The jump, when the power is out, is the control that climbs; it is named with the arena's others.
  for (const d of devices) {
    const t = controlText(d), arena = t.rows.find((r) => r.label === 'In the arena').text, row = t.rows.find((r) => r.only === 'power'), who = d.kind === 'gamepad' ? d.pad : d.kind, key = t.jump(false).split(' ')[0];
    ok(`${who}: it says what jumps, and that is what climbs`, / jumps$/.test(t.jump(false)) && row && / jump$/.test(row.text) && row.keys[0] === key && arena.includes(key) && (d.kind !== 'gamepad' || key === t.rows[1].keys[0]), `${t.jump(false)} / ${JSON.stringify(row)}`);
    ok(`${who}: ...and only where the power can go out`, t.rows.every((r) => r.only === 'power' || r.only === 'foot' || !/power out/.test(r.text)));
    const foot = t.rows.find((r) => r.only === 'foot');
    ok(`${who}: it says what jumps and what slides on the street, only where there is a street to run`, /jumps.*slides/.test(t.run) && foot && /jump.*slide/.test(foot.text) && (foot.label || foot.keys.every((k) => k === '·' || t.run.toLowerCase().includes(k.toLowerCase().replace('left stick up', 'left stick')))), `${t.run} / ${JSON.stringify(foot)}`);
  }
  // What swings the blade, as the HUD's box says it of a lancer or a roadblock.
  for (const d of devices) {
    const t = controlText(d), who = d.kind === 'gamepad' ? d.pad : d.kind, row = t.rows.find((r) => r.keys && /^blade/i.test(r.text));
    ok(`${who}: it says what cuts, with the key or button the blade is on`, t.cuts === (d.kind === 'touch' ? 'The blade cuts' : `${row.keys.join(' ')} cuts`), t.cuts);
  }
  // Running the street on a gamepad: the trigger that jumps in the arena jumps there too.
  for (const pad of PAD_FAMILIES) { const t = controlText({ kind: 'gamepad', pad }); ok(`${pad}: the same trigger jumps on the street and in the arena, and the other slides`, t.run.startsWith(t.jump(false)) && t.run.includes(`${t.rows[1].keys[1]} slides`), `${t.run} / ${t.jump(false)}`); }
  {
    const pull = createTriggers(), at = (running, r, l) => { const o = pull(running, r, l); return `${o.y} ${o.throttle}`; };
    ok('flying, the triggers are the throttle, by as much as they are pulled', at(false, 0.4, 0) === '0 0.4' && at(false, 0, 1) === '0 -1' && at(false, 0, 0) === '0 0');
    at(false, 1, 0);
    ok('one held for speed as the power goes is not a jump, until it is pulled again', at(true, 1, 0) === '0 0' && at(true, 0, 0) === '0 0' && at(true, 1, 0) === '1 0');
    ok('a light touch of one is nothing', at(true, 0, 0) === '0 0' && at(true, 0.4, 0) === '0 0' && at(true, 0, 0.4) === '0 0');
    ok('pulling one lets go of the other: a jump out of a slide, with the left still held', at(true, 0, 1) === '-1 0' && at(true, 1, 1) === '1 0' && at(true, 0, 1) === '0 0' && at(true, 0, 0) === '0 0');
    ok('...and a slide with the right still held', at(true, 1, 0) === '1 0' && at(true, 1, 1) === '-1 0' && at(true, 1, 0) === '0 0');
    ok('one held for a jump as the power comes back does not open the throttle, until it is pulled again', at(false, 1, 0) === '0 0' && at(false, 0.6, 0) === '0 0' && at(false, 0, 0) === '0 0' && at(false, 1, 0) === '0 1');
  }
  ok('...and on the keyboard it moves with the climb when that is swapped', /^W /.test(controlText({ kind: 'keyboard' }).jump(true)) && /^W S up/.test(controlText({ kind: 'keyboard' }).arena(true)));
  ok('pressing the right stick in moves it, whatever that is called', PAD.LOCK === 11 && controlText({ kind: 'gamepad', pad: 'xbox' }).rows.find((r) => r.only).keys.join() === 'RS' && controlText({ kind: 'gamepad', pad: 'dualsense' }).rows.find((r) => r.only).keys.join() === 'R3');
  ok('only the keyboard has the key for trying the power out', devices.filter((d) => controlText(d).rows.some((r) => r.only === 'trial')).map((d) => d.kind).join() === 'keyboard');
  // With the blade on F, R restarts only from a card, and the keyboard says so.
  ok('the keyboard says that R restarts from the pause card', / R /.test(controlText({ kind: 'keyboard' }).resume) && /while paused/.test(controlText({ kind: 'keyboard' }).rows.find((r) => r.keys && r.keys.includes('R')).text));
  ok('the hangar is opened by the button named for it', /^Y /.test(controlText({ kind: 'gamepad', pad: 'xbox' }).hangar) && /^X /.test(controlText({ kind: 'gamepad', pad: 'switch' }).hangar) && /^H /.test(controlText({ kind: 'keyboard' }).hangar));

  const v = { x: 0, y: 0 };
  ok('the touch stick is at rest in the middle', stickVector(0, 0, 50, v).x === 0 && v.y === 0 && stickVector(4, -3, 50, v).x === 0 && v.y === 0);
  stickVector(50, 0, 50, v);
  ok('...full at its edge', Math.abs(v.x - 1) < 1e-9 && Math.abs(v.y) < 1e-9);
  stickVector(0, -200, 50, v);
  ok('...no more than full beyond it, and up the screen is up', Math.abs(v.y - 1) < 1e-9 && v.x === 0);
  stickVector(-30, 30, 50, v);
  ok('...and in between, part way, down and to the left', v.x < 0 && v.y < 0 && Math.abs(v.x - v.y) < 1e-9 && Math.hypot(v.x, v.y) > 0.5 && Math.hypot(v.x, v.y) < 1);
  ok("the rocker is named for its job in each view", rockerLabel('path') === 'Speed' && rockerLabel('side') === 'Depth' && rockerLabel('arena') === 'Climb' && rockerLabel('foot') === 'Jump');
  ok('the fullscreen button is named for what it will do', fullscreenLabel(false) && fullscreenLabel(true) && fullscreenLabel(false) !== fullscreenLabel(true));
}

// --- The gauge on the touch screen's dash button ------------------------------
for (const where of ['path', 'arena']) {
  const fresh = () => createSim(stage, where === 'arena' ? { startArena: true } : {});
  const dash = fresh();
  let g = dashGauge(dash.player);
  ok(`${where}: the dash button starts ready, its ring full`, g.ready === 1 && g.boost === 1 && !g.low);
  run(dash, DT, { ...NONE, x: 1, dash: true });
  ok(`${where}: a dash empties the sweep and leaves the ring`, dashGauge(dash.player).ready < 0.05 && dashGauge(dash.player).boost === 1);
  run(dash, CFG.DASH_COOLDOWN / 2, NONE);
  g = dashGauge(dash.player);
  ok(`${where}: ...it sweeps back as the dash recovers`, g.ready > 0.4 && g.ready < 0.6, `${g.ready}`);
  run(dash, CFG.DASH_COOLDOWN, NONE);
  ok(`${where}: ...and is full when the dash is ready`, dashGauge(dash.player).ready === 1);

  // A better back unit shortens the cooldown, and the sweep must keep to it.
  const tuned = createSim(stage, { startArena: where === 'arena', loadout: loadout({ ...baseParts(), back: topMark('back') }) });
  run(tuned, DT, { ...NONE, x: 1, dash: true });
  ok(`${where}: the sweep keeps to the mech's own cooldown`, tuned.player.dashCooldown < CFG.DASH_COOLDOWN && dashGauge(tuned.player).ready < 0.05, `${dashGauge(tuned.player).ready}`);

  const boost = fresh();
  run(boost, 1, { ...NONE, dash: true });
  g = dashGauge(boost.player);
  ok(`${where}: a boost drains the ring and leaves the sweep`, g.ready === 1 && Math.abs(g.boost - (1 - CFG.BOOST_DRAIN)) < 0.02 && !g.low, `${g.boost}`);
  run(boost, 1.1, { ...NONE, dash: true });
  ok(`${where}: ...and it says when there is too little to start another`, dashGauge(boost.player).low && dashGauge(boost.player).boost >= 0);
}

// --- The gauge on its lasers button ---------------------------------------------
{
  const p = { locks: [], laserMax: 4, laserCd: 0 };
  let g = lockGauge(p);
  ok('the lasers button starts empty and ready to gather', g.locks === 0 && g.max === 4 && g.ready === 1 && !g.full);
  p.locks = [1, 2, 3, 4];
  ok('...is full when every lock is taken', lockGauge(p).full);
  p.locks = []; p.laserCd = CFG.LASER_RECOVER / 2;
  g = lockGauge(p);
  ok('...and sweeps back after a launch', g.ready === 0.5 && !g.full);
  // Its ring is a run of equal pieces, one for each lock, of a circle 100 round.
  const sum = (n, max) => lockDashes(n, max).split(' ').map(Number).reduce((a, b) => a + b, 0);
  ok('its ring has a piece for each lock', lockDashes(3, 4).split(' ').length === 8 && lockDashes(4, 8).split(' ').length === 10);
  ok('...and always goes once round', [[0, 4], [2, 4], [4, 4], [5, 8], [8, 8]].every(([n, max]) => Math.abs(sum(n, max) - 100) < 0.01), [[0, 4], [2, 4], [8, 8]].map(([n, m]) => lockDashes(n, m)).join(' | '));
}

// --- The two frames' models: built in the page from lists of corners ----------
{
  const rigs = { mech: MECH_PARTS, rival: RIVAL_PARTS }, art = (f) => readFileSync(new URL(`../src/art/${f}.js`, import.meta.url), 'utf8');
  const paints = art('materials'), bad = [], unpainted = new Set();
  for (const [who, parts] of Object.entries(rigs)) for (const [name, list] of Object.entries(parts)) list.forEach(([paint, shape], i) => {
    // A closed surface's faces, each as an arrow as long as the face is large, add up to nothing.
    const sum = [0, 0, 0];
    for (const { pts } of shape.polys) for (let k = 1; k + 1 < pts.length; k++) {
      const [a, b, c] = [pts[0], pts[k], pts[k + 1]], u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]);
      sum[0] += u[1] * w[2] - u[2] * w[1]; sum[1] += u[2] * w[0] - u[0] * w[2]; sum[2] += u[0] * w[1] - u[1] * w[0];
    }
    if (!shape.polys.length || !(Math.hypot(...sum) < 5e-4)) bad.push(`${who}_${name} ${paint} ${i}`);
    if (!['armor_', 'glow_', 'frame_'].some((k) => paints.includes(`${k}${paint}:`)) && paint !== 'frame') unpainted.add(paint);
  });
  ok("every shape of the mech and the rival's frame is closed", !bad.length, bad.slice(0, 6).join(', '));
  ok('...and is in a paint there is', !unpainted.size, [...unpainted].join(', '));
  const rig = art('mech'), used = (n) => rig.includes(`'${n}'`) || rig.includes(`P.${n}`);
  ok("every part of the mech's model is hung on its rig", Object.keys(MECH_PARTS).every(used), Object.keys(MECH_PARTS).filter((n) => !used(n)).join());
}

// --- Parts: the catalogue, buying, and what each does -------------------------
const fullParts = () => Object.fromEntries(SLOTS.map((s) => [s.id, topMark(s.id)]));
{
  const ids = SLOTS.map((s) => s.id);
  ok('every slot has a price list as long as its marks', ids.every((id) => CFG.PART_COST[id] && CFG.PART_COST[id].length === topMark(id) + 1));
  ok('every mark has a name and says what it gives', SLOTS.every((s) => s.name && s.marks.every((m) => m.name && m.does)));
  ok('a better mark costs more than the one before', ids.every((id) => CFG.PART_COST[id].slice(2).every((c, i, a) => c > 0 && (i === 0 || c > a[i - 1]))));
  ok('the primary has a mark for each weapon level', topMark('primary') === CFG.WEAPON_MAX);
  for (const [key, id] of [['FRAME_HULL', 'frame'], ['BACK_RECHARGE', 'back'], ['BACK_DRAIN', 'back'], ['BACK_DASH_COOLDOWN', 'back'], ['SHIELD_CHARGES', 'armour'], ['SHIELD_RECHARGE', 'armour'], ['LASER_LOCKS', 'shoulders'], ['BLADE_REACH', 'blade'], ['BLADE_DAMAGE', 'blade']]) {
    ok(`${key} has a number for every mark`, CFG[key].length === topMark(id) + 1 && CFG[key].every((v) => Number.isFinite(v)));
  }

  // Buying.
  const owner = { salvage: CFG.PART_COST.frame[2] + 5, parts: baseParts() };
  ok('the hangar offers the next mark and its price', nextMark(owner.parts, 'frame').mark === 2 && nextMark(owner.parts, 'frame').cost === CFG.PART_COST.frame[2]);
  ok('a part that can be afforded is fitted and paid for', buy(owner, 'frame') && owner.parts.frame === 2 && owner.salvage === 5);
  ok('a part that cannot be afforded is not', !buy(owner, 'primary') && owner.parts.primary === 1 && owner.salvage === 5);
  const rich = { salvage: 1e6, parts: baseParts() };
  let bought = 0;
  for (const id of ids) while (buy(rich, id)) bought++;
  const total = ids.reduce((n, id) => n + CFG.PART_COST[id].reduce((a, b) => a + b, 0), 0);
  ok('every mark can be bought, once, and no further', bought === ids.reduce((n, id) => n + topMark(id) - 1, 0) && ids.every((id) => rich.parts[id] === topMark(id) && !nextMark(rich.parts, id)) && rich.salvage === 1e6 - total);

  // What they do.
  const base = loadout(), full = loadout(fullParts());
  const plain = createSim(stage, { noEnemies: true });
  ok('with no parts fitted the mech is as it always was', plain.player.maxHull === CFG.HULL && plain.player.hull === CFG.HULL && plain.player.weapon === 1 && plain.player.shieldMax === 0
    && base.boostRecharge === CFG.BOOST_RECHARGE && base.boostDrain === CFG.BOOST_DRAIN && base.dashCooldown === CFG.DASH_COOLDOWN && plain.threat === 0 && plain.pace === 1);
  for (let mark = 2; mark <= topMark('frame'); mark++) {
    const sim = createSim(stage, { loadout: loadout({ ...baseParts(), frame: mark }) });
    ok(`frame mark ${mark} has more hull than the one before`, sim.player.hull === CFG.HULL + mark - 1 && sim.player.maxHull === sim.player.hull);
  }
  ok('the primary fitted is the weapon the mech launches with', [1, 2, 3].every((m) => createSim(stage, { loadout: loadout({ ...baseParts(), primary: m }) }).player.weapon === m));

  // The back unit: a quicker refill, then a longer boost and a readier dash.
  const boostFor = (back) => {
    const sim = createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), back }) });
    // Hold a boost until the gauge is empty, then let go and watch it refill.
    let held = 0;
    run(sim, 8, (s) => { if (s.player.boosting) held += DT; return { ...NONE, dash: held === 0 || s.player.boosting }; });
    sim.player.boost = 0;
    run(sim, 2, NONE);
    return { held, refill: sim.player.boost, sim };
  };
  const b1 = boostFor(1), b2 = boostFor(2), b3 = boostFor(3);
  ok('the second back unit refills the boost gauge faster', b2.refill > b1.refill * 1.3 && Math.abs(b2.held - b1.held) < 0.05, `${b1.refill.toFixed(2)} to ${b2.refill.toFixed(2)}`);
  ok('the third back unit boosts for longer', b3.held > b2.held * 1.2, `${b2.held.toFixed(2)} s to ${b3.held.toFixed(2)} s`);
  const dashFor = (back) => { const sim = createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), back }) }); run(sim, 0.05, { ...NONE, x: 1, dash: true }); return sim.player.dashCd; };
  ok('...and its dash is ready sooner', dashFor(3) < dashFor(1) - 0.05);

  // Repairs fill the bigger hull, and no further.
  const big = createSim(stage, { startS: 200, noEnemies: true, loadout: full });
  big.player.hull = big.player.maxHull - 1;
  dropPickup(big, 'repair', big.player.s + 40, big.player.x, big.player.y, 0);
  run(big, 2, NONE);
  ok('a repair fills a bigger hull to its own top', big.player.hull === big.player.maxHull && big.player.maxHull === CFG.HULL + CFG.FRAME_HULL[topMark('frame')]);
}

// --- The energy shield --------------------------------------------------------
{
  // A turret's shot, straight at a mech that does not move.
  const shoot = (sim) => { const p = sim.player; sim.eShots.push({ s: p.s + 30, x: p.x, y: p.y, ps: p.s + 30, px: p.x, py: p.y, vs: -40, vx: 0, vy: 0, life: 5 }); };
  const watch = (sim, secs) => {
    const seen = {};
    for (let i = 0; i < Math.round(secs / DT) && sim.state === 'play'; i++) { step(sim, NONE, DT); for (const e of sim.events) seen[e.type] = (seen[e.type] || 0) + 1; sim.events.length = 0; }
    return seen;
  };
  // From the start of the stage: nothing to fly into for the first 1,400 units.
  const armed = (armour) => createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), armour }) });

  let sim = armed(1); shoot(sim);
  let seen = watch(sim, 1);
  ok('without a shield a hit costs hull', sim.player.hull === CFG.HULL - 1 && seen.hurt === 1 && !seen.shield);

  sim = armed(2); shoot(sim);
  seen = watch(sim, 1);
  ok('the energy shield takes a hit for the hull', sim.player.hull === CFG.HULL && sim.player.shield === 0 && seen.shield === 1 && !seen.hurt);
  shoot(sim);
  seen = watch(sim, 0.5);
  ok('with the shield down the next hit costs hull', sim.player.hull === CFG.HULL - 1 && seen.hurt === 1);
  seen = watch(sim, CFG.SHIELD_RECHARGE[2] - 1);
  ok('the shield is still down a moment before its time', sim.player.shield === 0 && !seen.shieldup);
  seen = watch(sim, 1.2);
  ok('left alone, the shield comes back', sim.player.shield === 1 && seen.shieldup === 1);
  seen = watch(sim, 4);
  ok('...and holds no more than it was built for', sim.player.shield === 1 && !seen.shieldup);

  sim = armed(3); shoot(sim);
  watch(sim, 1.5); shoot(sim);
  seen = watch(sim, 1.5);
  ok('the twin shield takes two', sim.player.hull === CFG.HULL && sim.player.shield === 0);
  watch(sim, CFG.SHIELD_RECHARGE[3] * 2 + 0.5);
  ok('...and wins both back, sooner', sim.player.shield === 2 && CFG.SHIELD_RECHARGE[3] < CFG.SHIELD_RECHARGE[2]);

  // The boss's beam is one hit, however hard: the shield takes all of it.
  sim = createSim(stage, { startArena: true, loadout: loadout({ ...baseParts(), armour: 2 }) });
  run(sim, 120, (s) => (s.player.shield === 0 ? (s.state = 'clear', NONE) : NONE));
  ok('in the arena the shield takes the first hit there too', sim.player.hull === CFG.HULL && sim.player.shield === 0);
}

// --- Salvage: what a run pays ---------------------------------------------------
{
  ok('every kind of enemy is worth salvage', ['flyer', 'turret', 'mine', 'gunship', 'boss'].every((k) => CFG.SALVAGE[k] > 0));
  const won = createSim(stage); run(won, 400, pilot);
  const pay = payout(won);
  ok('a cleared run pays everything gathered, and more for its rank', won.state === 'clear' && pay.clear && pay.gathered === won.salvage && pay.kept === pay.gathered && pay.bonus === CFG.SALVAGE_RANK[rank(won)] && pay.total === pay.kept + pay.bonus, JSON.stringify(pay));
  ok('salvage is gathered from what is shot down', won.salvage >= won.kills * Math.min(...Object.values(CFG.SALVAGE)) && won.salvage >= CFG.SALVAGE.boss + 60, `${won.salvage} from ${won.kills} kills`);
  const lost = createSim(stage, { startS: 5700 }); run(lost, 6, (s) => ({ ...pilot(s), dash: false })); lost.player.hull = 1;
  run(lost, 400, { ...NONE, auto: true });
  const pay2 = payout(lost);
  ok('a lost mech keeps part of what it gathered, and no bonus', lost.state === 'dead' && !pay2.clear && pay2.bonus === 0 && pay2.kept === Math.floor(lost.salvage * CFG.SALVAGE_KEPT) && pay2.total === pay2.kept && pay2.rank === null, JSON.stringify(pay2));
  const cheapest = Math.min(...SLOTS.map((s) => CFG.PART_COST[s.id][2]));
  const dearest = SLOTS.reduce((n, s) => n + CFG.PART_COST[s.id].reduce((a, b) => a + b, 0), 0);
  ok('one cleared run buys at least one part', pay.total >= cheapest, `${pay.total} against ${cheapest}`);
  ok('fitting everything takes several runs, not dozens', dearest > pay.total * 3 && dearest < pay.total * 12, `${dearest} against ${pay.total} a run`);
  const a = { score: 1, player: { hull: 6, maxHull: 6 } };
  ok('rank goes by score', ['C', 'B', 'A', 'S'].every((r, i) => { a.score = [7000, 9000, 12000, 16000][i]; return rank(a) === r; }));
  console.log(`salvage: ${pay.total} for a clear (rank ${pay.rank}); every part costs ${dearest}`);
}

// --- The save -----------------------------------------------------------------
{
  const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };
  const fresh = freshSave();
  ok('a new save has nothing in the bank and every part at its first mark', fresh.v === SAVE_VERSION && fresh.salvage === 0 && SLOTS.every((s) => fresh.parts[s.id] === 1));
  const box = store();
  ok('with nothing stored, the game starts fresh', JSON.stringify(loadSave(box)) === JSON.stringify(fresh));
  const mine = freshSave();
  mine.salvage = 345; mine.parts.primary = 2; mine.parts.frame = 3; mine.runs = 4; mine.clears = 2; mine.stages[0].best = 15999;
  ok('a save is written', storeSave(box, mine) && box.m.has(SAVE_KEY));
  ok('...and read back as it was', JSON.stringify(loadSave(box)) === JSON.stringify(mine));
  for (const junk of ['', 'not json', '[]', 'null', '42', '{"v":"x"}']) {
    box.m.set(SAVE_KEY, junk);
    const got = loadSave(box);
    ok(`rubbish in storage (${junk || 'empty'}) gives a fresh save`, got.salvage === 0 && SLOTS.every((s) => got.parts[s.id] === 1));
  }
  const bent = migrate({ v: SAVE_VERSION, salvage: -50, parts: { frame: 99, primary: 0, back: 2.5, armour: 'x' }, runs: 'many' });
  ok('numbers out of range are brought back into it', bent.salvage === 0 && bent.parts.frame === topMark('frame') && bent.parts.primary === 1 && bent.parts.back === 1 && bent.parts.armour === 1 && bent.runs === 0);
  ok('a save keeps only what the game knows', Object.keys(migrate({ v: SAVE_VERSION, extra: 1, salvage: 7 })).join() === Object.keys(fresh).join());
  // Migrations: an older save is brought up a version at a time.
  const steps = { 1: (d) => ({ ...d, salvage: d.scrap }), 2: (d) => ({ ...d, salvage: d.salvage * 10 }) };
  const old = migrate({ v: 1, scrap: 12, parts: { primary: 2 } }, steps, 3);
  ok('an older save is migrated a version at a time', old.salvage === 120 && old.parts.primary === 2);
  const v1 = migrate({ v: 1, salvage: 345, parts: { frame: 3, primary: 2, back: 1, armour: 2 }, runs: 4, clears: 2, best: 15999 });
  ok('a save from before the shoulders slot keeps everything, and gains it', v1.v === SAVE_VERSION && v1.salvage === 345 && v1.parts.frame === 3 && v1.parts.armour === 2 && v1.parts.shoulders === 1 && v1.parts.blade === 1 && v1.stages[0].best === 15999);
  const v2 = migrate({ v: 2, salvage: 90, parts: { frame: 2, primary: 3, back: 1, armour: 1, shoulders: 2 }, runs: 7, clears: 3, best: 16500 });
  ok('a save from before the blade slot keeps everything, and gains it', v2.v === SAVE_VERSION && v2.salvage === 90 && v2.parts.frame === 2 && v2.parts.primary === 3 && v2.parts.shoulders === 2 && v2.parts.blade === 1 && v2.clears === 3 && v2.stages[0].best === 16500);
  ok('there is a migration from every version to the next', Array.from({ length: SAVE_VERSION - 1 }, (_, i) => i + 1).every((v) => typeof MIGRATIONS[v] === 'function'));
  ok('a save too old to read gives a fresh one', migrate({ v: 0, salvage: 500 }, steps, 3).salvage === 0);
  ok('storage that refuses is survived', storeSave({ setItem() { throw new Error('full'); } }, mine) === false && storeSave(null, mine) === false && loadSave({ getItem() { throw new Error('no'); } }).salvage === 0 && loadSave(null).salvage === 0);
}

// --- The options ----------------------------------------------------------------
{
  const fresh = freshSave(), [graphics, story] = ['graphics', 'story'].map((id) => OPTIONS.find((o) => o.id === id));
  ok('every option is a thing the save holds, with a word on each choice', OPTIONS.length === 2 && OPTIONS.every((o) => o.name && o.choices.includes(fresh[o.id]) && o.choices.every((c) => o.does[c]) && Object.keys(o.does).length === o.choices.length));
  ok('the picture\'s quality is what suits the device, or any tier there is', GRAPHICS.join() === ['auto', ...Object.keys(TIERS)].join() && graphics.choices === GRAPHICS && fresh.graphics === 'auto' && story.choices === STORY);
  ok('a choice is kept, and one that is not known goes back to what it was at first', GRAPHICS.every((g) => migrate({ v: SAVE_VERSION, graphics: g }).graphics === g) && ['best', 3, null, 'constructor'].every((g) => migrate({ v: SAVE_VERSION, graphics: g }).graphics === 'auto'));
  const v5 = migrate({ v: 5, salvage: 70, parts: { frame: 2 }, runs: 3, clears: 1, stages: [{ clears: 1, best: 900 }], seen: ['deck-meet'], story: 'radio' });
  ok('a save from before the options keeps everything, and gains them', v5.v === SAVE_VERSION && v5.salvage === 70 && v5.parts.frame === 2 && v5.stages[0].best === 900 && v5.seen.join() === 'deck-meet' && v5.story === 'radio' && v5.graphics === 'auto');
  const at = (g) => ({ ...fresh, graphics: g });
  ok('left and right go along the choices and stop at the ends', nextChoice(at('auto'), graphics, 1) === 'low' && nextChoice(at('high'), graphics, -1) === 'medium' && nextChoice(at('auto'), graphics, -1) === 'auto' && nextChoice(at('ultra'), graphics, 1) === 'ultra');
  ok('...and the fire button goes round them', nextChoice(at('ultra'), graphics, 1, true) === 'auto' && nextChoice(at('low'), graphics, 1, true) === 'medium');
  // A tier is changed while the game runs: what is made to a tier's measure is
  // made in build() and let go of there, and nowhere else.
  const post = readFileSync(path.join(root, 'src/art/post.js'), 'utf8'), from = post.indexOf('  function build(next) {'), to = post.indexOf('\n  }\n', from);
  const sized = /(?:CORNERS|MIRROR|AIR|JOIN|BLUR)\(q\)|create(?:Probe|Shadows|Pace)\(/g;
  ok('all that hangs on the tier is made anew when another is chosen', from > 0 && (post.slice(from, to).match(sized) || []).length === 8 && !sized.test(post.slice(0, from) + post.slice(to))
    && ['probe', 'shadows', 'pace'].every((k) => post.slice(from, to).includes(`${k}.dispose()`)));
}

// --- Which stages are open ------------------------------------------------------
{
  const N = CFG.STAGE_SLOTS, states = (s, names = STAGE_NAMES) => stageMenu(s, names).map((t) => t.state).join(' ');
  ok('every stage in the game has a name and a place in the menu', STAGE_NAMES.length === STAGE_COUNT && STAGE_COUNT <= N && STAGE_NAMES.every((n, i) => n === makeStage(i + 1).name));
  const s = freshSave();
  ok('at first only stage 1 is open', stageOpen(s, 1) && Array.from({ length: N - 1 }, (_, i) => i + 2).every((n) => !stageOpen(s, n)) && furthest(s, STAGE_COUNT) === 1);
  ok('...the next is locked, and those not in the game yet are still to come', states(s) === ['open', ...Array(STAGE_COUNT - 1).fill('locked'), ...Array(N - STAGE_COUNT).fill('coming')].join(' '), states(s));
  ok('a stage that is not open does not give its name away', stageMenu(s, STAGE_NAMES).every((t) => (t.state === 'open') === (t.name !== null)));
  ok('losing a run opens nothing, but its score counts', record(s, 1, { clear: false, score: 4000.4 }) === false && !stageOpen(s, 2) && s.stages[0].best === 4000 && s.runs === 1 && s.clears === 0);
  ok('clearing stage 1 opens stage 2, and only that', record(s, 1, { clear: true, score: 3000 }) === true && stageOpen(s, 2) && !stageOpen(s, 3) && furthest(s, STAGE_COUNT) === 2 && s.clears === 1);
  ok('...and a lower score does not lower the best', s.stages[0].best === 4000);
  ok('clearing it again opens nothing new', record(s, 1, { clear: true, score: 9000 }) === false && s.stages[0].best === 9000 && s.stages[0].clears === 2 && !stageOpen(s, 3));
  record(s, 2, { clear: true, score: 100 });
  ok('each stage keeps its own best', s.stages[1].best === 100 && s.stages[0].best === 9000);
  ok('a stage that is not in the game stays shut however much is cleared', states(s, ['a', 'b']) === 'open open coming coming coming coming' && furthest(s, 2) === 2);
  ok('...and is open as soon as it is added, if the one before it was cleared', states(s, ['a', 'b', 'c', 'd']) === 'open open open locked coming coming' && furthest(s, 4) === 3);
  const had = (clears) => migrate({ v: 3, salvage: 10, parts: baseParts(), runs: 6, clears, best: 15000 });
  ok('an older save that has cleared the game finds stage 2 open', stageOpen(had(2), 2) && !stageOpen(had(2), 3) && had(2).stages[0].best === 15000 && had(2).runs === 6);
  ok('...and one that has not, does not', !stageOpen(had(0), 2) && had(0).stages[0].best === 15000);
  const odd = migrate({ v: SAVE_VERSION, stages: [{ clears: -3, best: 'x' }, null, 7] });
  ok('a save with nonsense for its stages is put right', odd.stages.length === N && odd.stages.every((t) => t.clears === 0 && t.best === 0) && migrate({ v: SAVE_VERSION, stages: 'x' }).stages.length === N);
}

// --- Threat: better parts bring worse company -----------------------------------
{
  const full = fullParts(), top = threat(1, full);
  ok('with no parts fitted, stage 1 has no threat', threat(1, baseParts()) === 0);
  ok('every part fitted raises the threat', SLOTS.every((s) => threat(1, { ...baseParts(), [s.id]: 2 }) === 1) && top === SLOTS.reduce((n, s) => n + topMark(s.id) - 1, 0));
  ok('a later stage starts higher', threat(2, baseParts()) === CFG.THREAT_PER_STAGE);

  // What arrives, by threat.
  const census = (level) => {
    const sim = createSim(stage, { threat: level });
    sim.player.hull = 1e9;
    const seen = new Map();
    let shots = 0;
    for (let i = 0; i < Math.round(60 / DT) && sim.mode === 'path'; i++) {
      step(sim, NONE, DT);
      for (const e of sim.enemies) seen.set(e.id, e);
      shots += sim.events.filter((e) => e.type === 'efire').length;
      sim.events.length = 0;
    }
    const all = [...seen.values()];
    return { all, shots, armoured: all.filter((e) => e.variant === 'armoured'), elite: all.filter((e) => e.variant === 'elite') };
  };
  const calm = census(0), low = census(2), high = census(top);
  ok('with no threat every enemy is the plain kind', calm.all.length > 20 && calm.armoured.length === 0 && calm.elite.length === 0);
  ok('a little threat brings armoured variants, and no elites yet', low.armoured.length > 0 && low.elite.length === 0, `${low.armoured.length} armoured, ${low.elite.length} elite`);
  ok('high threat brings more of them, and elites', high.armoured.length > low.armoured.length && high.elite.length > 0, `${high.armoured.length} armoured, ${high.elite.length} elite of ${high.all.length}`);
  ok('...but most are still plain grunts', high.armoured.length + high.elite.length < high.all.length * 0.85);
  ok('the same enemies arrive, whatever they turn out to be', high.all.length === calm.all.length && high.all.every((e, i) => e.type === calm.all[i].type));
  ok('mines are never variants', high.all.every((e) => e.type !== 'mine' || !e.variant));
  const plainHp = { flyer: CFG.FLYER_HP, turret: CFG.TURRET_HP, gunship: CFG.GUNSHIP_HP };
  ok('a variant takes more to bring down and is worth more', [...high.armoured, ...high.elite].every((e) => e.hp > plainHp[e.type] && e.salvage > CFG.SALVAGE[e.type] && e.score > CFG.KILL_SCORE));
  ok('an elite fires sooner than its kind, and leads the mech fully', high.elite.every((e) => e.pace < high.all.find((q) => !q.variant).pace && e.lead === CFG.ELITE.lead));
  ok('with threat everything fires more often', high.shots > calm.shots * 1.15, `${calm.shots} shots to ${high.shots}`);

  const bossAt = (level) => createSim(stage, { startArena: true, threat: level }).boss;
  ok('the boss takes more to bring down with threat', bossAt(0).hp === CFG.BOSS_HP && bossAt(top).hp > CFG.BOSS_HP * 1.2 && bossAt(top).maxHp === bossAt(top).hp);

  // Still fair: the autopilot, with everything fitted, clears the stage at the
  // threat that brings; and it is a harder run than the same mech with none.
  const fly = (level) => { const sim = createSim(stage, { loadout: loadout(full), threat: level }); run(sim, 400, pilot); return sim; };
  const hard = fly(top), easy = fly(0);
  ok('fully fitted, at full threat, the stage can still be cleared', hard.state === 'clear', `${hard.state} at ${hard.player.s.toFixed(0)}, hull ${hard.player.hull}`);
  ok('threat makes the same run slower or costlier', hard.t > easy.t + 1 || hard.player.hull < easy.player.hull, `${easy.t.toFixed(1)} s hull ${easy.player.hull} against ${hard.t.toFixed(1)} s hull ${hard.player.hull}`);
  ok('...and it pays more', hard.salvage > easy.salvage, `${easy.salvage} against ${hard.salvage}`);
  const again = fly(top);
  ok('a run with threat is the same every time', again.score === hard.score && again.t === hard.t && again.salvage === hard.salvage);
  console.log(`full loadout: no threat ${easy.state}, hull ${easy.player.hull}/${easy.player.maxHull}, ${easy.t.toFixed(1)}s, salvage ${easy.salvage};  threat ${top} ${hard.state}, hull ${hard.player.hull}/${hard.player.maxHull}, ${hard.t.toFixed(1)}s, salvage ${hard.salvage}`);

  // And a person's reactions get through the boss at full threat.
  const bout = createSim(stage, { startArena: true, loadout: loadout(full), threat: top });
  run(bout, 300, slowPilot(0.3));
  ok('a pilot with a person\'s reactions beats the boss at full threat', bout.state === 'clear', `${bout.state}, hull ${bout.player.hull}`);
}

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

// --- The story: its words (check_story.mjs), and how it is told (check_scenes.mjs) ---
checkStory(ok);
checkScenes(ok);

console.log(failed ? `\n${failed} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
