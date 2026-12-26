// sound.mjs — the check's rules for the music (src/score.js: the suites, the
// rig, what plays when) and for the sound effects (src/sfx.js).

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG, MUSIC, SOUND } from '../../src/config.js';
import { makeStage, ARENAS, PATHS, STAGE_LAST } from '../../src/stage.js';
import { SUITES, RIG, JOINTS, trackOf, notesAt, toneOf, createScore, intensity, scene, rails } from '../../src/score.js';
import { ok, root } from './kit.mjs';

// --- The music ----------------------------------------------------------------
// score.js, run as the game runs it, with the notes it hands over written
// down. How it sounds has to be judged by ear: jukebox.html.
{
  const isNote = (n) => !['drone', 'pump', 'bus', 'band', 'fader', 'joint'].includes(n.part);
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
  const { UNDER, underScene } = await import('../../src/score.js');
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
  const { HELM, RADIO } = await import('../../src/audio.js');
  const cents = (f) => { const n = 12 * Math.log2(f / 440); return Math.abs(n - Math.round(n)) * 100; };
  ok('Helm\'s voice is low, about a second long, and in no key', HELM.partials[0][1] < 120 && HELM.dur >= 0.8 && HELM.dur <= 1.5
    && HELM.partials.every(([, f0, f1, , d]) => cents(f0) >= 25 && f1 < f0 && f0 / f1 < 2 ** (1 / 12) && d <= HELM.dur)
    && HELM.partials.some(([, a], i) => HELM.partials.some(([, b], j) => j !== i && Math.abs(a - b) > 1 && Math.abs(a - b) < 4)));
  ok('the radio\'s click is far under a rifle shot', RADIO.click[1] < 0.05 && RADIO.chirp[4] < 0.05 / 2 && RADIO.chirp[3] < 0.1);
}

// --- Stage 5's wheels -----------------------------------------------------------
// The wheels on the rail joints: when each is played is score.js's, with the
// notes (JOINTS), and where they are heard from (rails()).
{
  const near = { near: 1, pan: 0, roll: 1 }, sorrel = ['path', 'mid', 'boss'].map((n) => trackOf('sorrel', n));
  // The game's frames, `dt` apart, on a clock; what is handed over is kept.
  const run = (dt = 1 / 60) => {
    const c = { t: 0 }, sc = createScore(), out = [];
    const go = (seconds, o = {}) => { const from = out.length; for (let i = 0; i < Math.round(seconds / dt); i++) { c.t += dt; sc.update(c.t, { running: true, suite: 'sorrel', track: 'path', drive: 1, train: near, ...o }, (n) => out.push({ ...n, asked: c.t })); } return out.slice(from); };
    return { c, sc, go };
  };
  const wheels = (list) => list.filter((n) => n.part === 'joint'), gaps = (list) => list.slice(1).map((n, i) => n.t - list[i].t);
  // Every gap between two is the figure's own: 3, 1, 4, 3, 1, 4 sixteenths.
  const figure = (list, step) => list.length > 5 && gaps(list).every((g) => [1, 3, 4].some((n) => Math.abs(g - n * step) < 1e-6));

  // With the hats: the same sixteenths, at the same moments, whatever the speed.
  const hats = [...'0123456789abcdef'].map((_, i) => i).filter((i) => '.' !== JOINTS[i]);
  const apart = sorrel.filter((tr) => !hats.every((i) => notesAt(tr, 4, i, { drive: 1.6, level: 0 }).some((n) => n.part === 'hat')));
  ok('the wheels go over the joints on the hats\' own sixteenths, in all of stage 5\'s tracks', JOINTS.length === 16 && hats.join() === '0,3,4,8,11,12' && apart.length === 0, apart.map((t) => t.name).join(', '));
  const loose = [];
  for (const tr of sorrel) {
    const r = run(); r.go(tr.step * 16 * 3, { track: tr.name, drive: 1.6 });
    const all = r.go(tr.step * 16 * 4, { track: tr.name, drive: 1.6 }), hat = all.filter((n) => n.part === 'hat').map((n) => n.t), w = wheels(all);
    const off = Math.max(...w.map((n) => Math.min(...hat.map((t) => Math.abs(t - n.t)))));
    if (!figure(w, tr.step) || off > 1e-9) loose.push(`${tr.name}: ${w.length}, ${(off * 1000).toFixed(2)} ms`);
  }
  ok('...at the same moments to the last digit, so the two cannot flam', loose.length === 0, loose.join('; '));
  const tr = sorrel[0], bar = tr.step * 16;
  const speeds = [CFG.THROTTLE_MIN, 1, CFG.THROTTLE_MAX].map((drive) => wheels(run().go(bar * 8, { drive })).map((n) => n.t.toFixed(6)).join());
  const { LATE } = await import('../../src/music.js');
  const way = readFileSync(path.join(root, 'src/music.js'), 'utf8').match(/new Tone\.(Compressor|Limiter)\(/g) || [];
  ok('...and held back as the music is, 6 ms by each compressor it goes through', Math.abs(LATE - 0.006 * way.length) < 1e-9, `${LATE} for ${way.length}`);
  ok('...and at every speed, the tune\'s tempo being the one they keep', new Set(speeds).size === 1);
  // Under a scene and in the dark the tune thins; the train does not stop.
  const thin = [{ show: true }, { dark: true }].map((o) => { const r = run(); r.go(1); return wheels(r.go(bar * 4, o)); });
  ok('...under a scene and in the dark too, where there are no hats', thin.every((w) => figure(w, tr.step)), thin.map((w) => w.length).join());

  // None without a train, none while paused or once it is lost, and no burst
  // of those that were missed: they are gone, and the next is the figure's.
  const none = run(); none.go(2);
  ok('with no train to hear there are no wheels', wheels(none.go(4, { train: null })).length === 0 && wheels(none.go(bar)).length > 0);
  const held = run(); held.go(2);
  const shut = wheels(held.go(5, { running: false })).length, again = wheels(held.go(bar));
  ok('...none while paused, or after the run', shut === 0 && again.length > 0 && again.length <= 7, `${shut}, then ${again.length} in a bar`);
  const gap = run(); gap.go(2); gap.c.t += 60;
  const burst = wheels(gap.go(1 / 60));
  ok('...and no burst of missed ones after a gap', burst.length <= 2 && gaps(burst).every((g) => g > tr.step * 0.99) && figure(wheels(gap.go(bar * 2)), tr.step), `${burst.length} at once`);
  // A page hard at work: each is still asked for before it is due.
  const slow = run(0.09), late = wheels(slow.go(bar * 16));
  ok('a frame of 90 ms does not make them stumble', figure(late, tr.step) && late.every((n) => n.t > n.asked), `${late.filter((n) => n.t <= n.asked).length} late of ${late.length}`);

  // After a boss the tune rests; the train does not, until it has run down.
  const rest = run(); rest.go(3, { track: 'mid' });
  rest.sc.consume([{ type: 'bossdown', kind: 'battlecar', held: true }]);
  const on = rest.go(bar * 3), first = on.find((n) => n.part === 'crash'), w = wheels(on), ahead = w.filter((n) => first && n.t < first.t - 1e-6);
  ok('the wheels go on through the rest after the battle car', figure(ahead, tr.step), `${ahead.length} of ${w.length}`);
  ok('...and the tune comes back on their beat', !!first && w.some((n) => Math.abs(n.t - first.t) < 1e-6) && gaps(w).every((g) => g > tr.step * 0.99));
  const down = run(); down.go(3, { track: 'boss' });
  down.sc.consume([{ type: 'bossdown', kind: 'loco' }]);
  const run1 = gaps(wheels(down.go(2, { track: 'boss' }))), run2 = gaps(wheels(down.go(2, { track: 'boss', train: { ...near, roll: 0.4 } })));
  ok('...and they slow down with the engine\'s wreck', run1.length > 2 && run2.length > 1 && Math.max(...run2) > Math.max(...run1) * 2, `${Math.max(...run1).toFixed(2)} s, then ${Math.max(...run2).toFixed(2)}`);

  const end = down.go(4, { track: 'path', train: { ...near, roll: 0.3 } });
  ok('...and no tune comes back before it is stopped', wheels(end).length > 1 && end.every((n) => n.part === 'joint' || n.part === 'drone'), [...new Set(end.map((n) => n.part))].join(' '));

  // Where they are heard from, along the stage.
  const st = makeStage(5), face = { s: 1, x: 0 };
  const at = (s, x = 0, y = 0, more = {}) => rails({ mode: 'path', player: { s, x, y, face }, ...more }, st);
  const car = (kind) => st.cars.find((c) => c.kind === kind), low = (s) => -st.tubeHH(s) + 2;
  ok('on the flats there is no train to hear', [0, 600, 1200].every((s) => at(s) === null));
  const come = []; for (let s = 1500; s <= st.cars[0].s0; s += 50) come.push(at(s)?.near ?? 0);
  ok('...and it comes up as it is caught', come[0] < 0.05 && come.at(-1) > 0.4 && come.every((n, i) => i === 0 || n >= come[i - 1] - 0.05), come.filter((_, i) => i % 4 === 0).map((n) => n.toFixed(2)).join(' '));
  const quiet = []; for (let s = st.cars[0].s0; s < st.arena.cs - 50; s += 100) if (!(at(s)?.near > 0.35 && at(s, 0, low(s)).near > at(s).near)) quiet.push(s);
  ok('along the whole train the wheels are heard, and more the lower the mech is', quiet.length === 0, quiet.slice(0, 5).join());
  const mid = st.cars[70].s0;
  ok('...and more the nearer it is, on the side the train is', at(mid, 30).near < at(mid).near && at(mid, 30).pan < -0.2 && at(mid, -30).pan > 0.2 && Math.abs(at(mid).pan) < 0.01);
  ok('...by the way it faces: a fight held beside the train has it ahead', Math.abs(at(mid, 50, 0, { mode: 'held', player: { s: mid, x: 50, y: 0, face: { s: 0, x: -1 } } }).pan) < 0.1);
  const a = st.arena, boss = { kind: 'loco', hull: { s: a.cs, x: 0, y: a.floorY + 10 }, shed: 0, sand: 1 };
  const storm = (b, ds = -150) => rails({ mode: 'arena', boss: b, player: { s: a.cs + ds, x: 20, y: 0, face } }, st);
  ok('in the storm the wheels are the engine\'s and its cars\'', storm(boss).near > 0.3 && storm({ ...boss, shed: 2000 }).near < storm(boss).near && storm({ ...boss, shed: 2000 }, 0).near > 0.3);
  ok('...going as the wreck runs down, and gone when it has stopped', storm({ ...boss, sand: 0.5 }).near < storm(boss).near * 0.6 && storm({ ...boss, sand: 0.5 }).roll === 0.5 && storm({ ...boss, sand: 0 }) === null);
  const rest6 = [1, 2, 3, 4, 6].filter((n) => { const s = makeStage(n); return rails({ mode: 'path', player: { s: 3000, x: 0, y: 0, face } }, s) || rails({ mode: 'arena', player: { s: s.arena.cs, x: 0, y: 0, face } }, s); });
  ok('no other stage has a train to hear', rest6.length === 0, rest6.join());
}

// --- The sounds -------------------------------------------------------------
// sfx.js, played on a stand-in for the browser's audio that writes down every
// number it is handed. How they sound has to be judged by ear: jukebox.html.
{
  const { createSfx, SAMPLES, sampleName } = await import('../../src/sfx.js');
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

  // Stage 5's wheels: a sound each, all of them by one way to the bus.
  const levels = () => said.filter((x) => x.name === 'gain' && x.kind === 'target').map((x) => x.v);
  sfx.joint({ t: NOW + 0.1, v: 1 });
  const early = onBus();
  sfx.wheels(0.8, 0.3, 0.5);
  const idleWay = onBus(), before = sfx.made;
  sfx.joint({ t: NOW + 0.1, v: 1 });
  const one1 = sfx.made - before;
  sfx.joint({ t: NOW + 0.1 + 0.02, v: 1 });
  const flam = sfx.made - before - one1;
  sfx.joint({ t: NOW + 0.1 + 0.115, v: 0.35 });
  const two = sfx.live;
  over();
  ok('a wheel is heard only with a train, is light, and never doubled', early === 0 && one1 > 0 && one1 <= 16 && flam === 0 && two === 2, `${one1} nodes, ${flam} more on top of it, ${two} sounding`);
  ok('...and leaves nothing behind it', sfx.live === 0 && onBus() === idleWay, `${onBus()} on the bus, ${idleWay} before`);
  const stays = (e) => { ctx.currentTime += 3; said = []; sfx.wheels(0.8); said = []; sfx.play(e); const low = levels().some((v) => v > 0.2 && v < 0.6); over(); return !low; };
  const over1 = ['lock', 'klaxon', 'windup', 'gunaim', 'gunlock', 'caraim', 'rammark', 'hurt', 'bossdown'].filter((t) => stays(all.find((e) => e.type === t)));
  ok('the wheels stand back for a warning, a lock and a blow to the mech, and not for each shot', over1.length === 0 && stays({ type: 'fire', weapon: 1 }) && stays({ type: 'hit' }) && stays({ type: 'joint' }), over1.join());
  said = []; sfx.wheels(0);
  const closed = levels().includes(0);
  sfx.joint({ t: ctx.currentTime + 0.1, v: 1 });
  const after = sfx.live;
  ctx.currentTime += MUSIC.AHEAD + 0.3; sfx.wheels(0); sfx.wheels(0);
  ok('...and with no train, or paused, are shut off at once and taken off the bus', closed && after === 0 && onBus() === 0, `${onBus()} left`);
  ctx.currentTime = NOW;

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
  // The music's own notes (voices.js), on the same stand-in: each off the
  // graph when it ends, no number it cannot use, and no more at once than its
  // part has. Left wired in, or on Tone's voices, they are what a phone's
  // audio could not keep up with.
  {
    const { createVoices, createHits, createFilter, grind } = await import('../../src/voices.js');
    ctx.createPeriodicWave = () => ({});
    const voiced = () => { const n = made(); n.setPeriodicWave = () => {}; return n; };
    ctx.createOscillator = voiced;
    const stuck = [], wrong = [], many = [], cut = [];
    for (const [part, r] of Object.entries(RIG)) {
      const chord = ['pad', 'arp', 'motif', 'stab'].includes(part);
      if (!chord && r.kind !== 'noise' && r.kind !== 'drum') continue;
      const to = made(), p = (chord ? createVoices : createHits)(ctx, to, r);
      over(); said = []; sources = [];
      const hit = (t) => (chord ? p.play([220, 330], 0.05, t, 0.7) : p.play(t, 0.7, r.kind === 'drum' ? 60 : 0));
      for (let i = 0; i < 40; i++) hit(NOW + i * 0.0001);       // faster than any of them ends
      if (chord && to.ins.size !== r.voices) many.push(`${part} ${to.ins.size}`);
      if (!chord && said.filter((x) => x.kind === 'target' && x.v === 0).length !== 79) cut.push(part);     // each dies away, and all but the last are cut
      if (said.some((x) => !Number.isFinite(x.v) || !Number.isFinite(x.t) || !(x.c > 0) || x.t < NOW || (x.kind === 'exp' && x.v <= 0)) || sources.some((n) => !(n.to > n.from))) wrong.push(part);
      over();
      if (to.ins.size) stuck.push(`${part} ${to.ins.size}`);
      hit(NOW + 60);
      if (!to.ins.size) many.push(`${part} silent after`);
      over();
    }
    ok('every note of the music is off the graph when it ends', stuck.length === 0, stuck.join(', '));
    ok('...hands the audio nothing it cannot use', wrong.length === 0, wrong.join(', '));
    ok('...with no more at once than its part has, and more once those are over', many.length === 0, many.join(', '));
    ok('...and a drum struck again cuts what is left of the last', cut.length === 0, cut.join(', '));
    const steep = createFilter(ctx, { frequency: 900, rolloff: -24 });
    ok('a steep filter is two, one into the other', steep.cutoffs.length === 2 && steep.output.ins.has(steep.input));
    const c = grind(0.4);
    ok('the grit bends evenly both ways, and is none at 0', grind(0) === null && c.every((y, i) => Number.isFinite(y) && Math.abs(y + c[c.length - 1 - i]) < 1e-6));
    const music = readFileSync(path.join(root, 'src/music.js'), 'utf8');
    ok('no part of the music is back on Tone\'s voices, whose nodes never rest', !/Tone\.(PolySynth|MembraneSynth|NoiseSynth|Filter|Distortion)\b/.test(music));
    ok('the context Tone comes with is closed', ['audio', 'jukebox'].every((f) => readFileSync(path.join(root, `src/${f}.js`), 'utf8').includes('Tone.setContext(ctx, true)')));
  }
  ok('no sound is a bare square wave', (src.match(/'square'/g) || []).length === 1 && src.includes("lfo.type = 'square'"));
}
