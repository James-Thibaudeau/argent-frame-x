// music.js — the music, all synthesised: a driving track for the scrolling
// path whose layers come and go with the level's speed, a tenser one for the
// boss's arena, and the low drone under both. Where the path is run in the dark
// (run.js) the track stops dead and leaves the drone and a slow kick; as the
// power comes back it builds up again over two bars. This file holds the notes and
// the sequencer; tempo, levels and layer thresholds are MUSIC in config.js.
//
// Notes are handed to WebAudio a fraction of a second ahead, from update(),
// which the game calls every frame: if the frames stop, so does the music.
// It is given its AudioContext and touches no DOM, so the check can run it.

import { CFG, MUSIC } from './config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hz = (note) => 440 * 2 ** ((note - 69) / 12);       // notes are MIDI numbers: 69 is A4, 440 Hz
const A1 = 33;

// --- The path's track, in A minor -------------------------------------------
// A chord is its bass note and the notes the arpeggio runs over.
const CHORDS = {
  Am: { root: 33, tones: [57, 64, 71, 72] },
  F:  { root: 29, tones: [53, 60, 64, 69] },
  Dm: { root: 38, tones: [57, 62, 64, 65] },
  Em: { root: 28, tones: [55, 59, 62, 64] },
  G:  { root: 31, tones: [55, 59, 62, 69] },
  C:  { root: 36, tones: [55, 60, 64, 71] },
};
// Melodies: one line per bar, as [sixteenth it starts on, note, sixteenths long].
const TUNE_A = [
  [[0, 64, 6], [6, 62, 4], [10, 60, 6]],
  [[0, 59, 8], [8, 60, 4], [12, 62, 4]],
  [[0, 64, 10], [10, 69, 6]],
  [[0, 67, 6], [6, 64, 10]],
  [[0, 65, 6], [6, 64, 4], [10, 62, 6]],
  [[0, 57, 8], [8, 62, 4], [12, 65, 4]],
  [[0, 64, 12], [12, 62, 4]],
  [[0, 59, 10]],
];
const TUNE_B = [
  [[0, 69, 6], [6, 67, 4], [10, 65, 6]],
  [[0, 67, 6], [6, 62, 10]],
  [[0, 64, 6], [6, 60, 4], [10, 64, 6]],
  [[0, 69, 16]],
  [[0, 72, 6], [6, 71, 4], [10, 69, 6]],
  [[0, 71, 6], [6, 67, 4], [10, 62, 6]],
  [[0, 64, 6], [6, 67, 10]],
  [[0, 67, 4], [4, 64, 4], [8, 59, 8]],
];
const VERSE = ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'Em', 'Em'];
const CHORUS = ['F', 'G', 'Am', 'Am', 'F', 'G', 'C', 'Em'];
const BRIDGE = ['Dm', 'Dm', 'Am', 'Am', 'F', 'F', 'Em', 'Em'];
// The whole piece, in blocks of eight bars; then it goes round again.
const PATH_FORM = [
  { chords: VERSE },
  { chords: VERSE, tune: TUNE_A },
  { chords: CHORUS, tune: TUNE_B },
  { chords: BRIDGE, broken: true },            // no tune, and the drums break up
  { chords: CHORUS, tune: TUNE_B },
];
const ARP = [0, 1, 2, 3, 2, 1];                // six long against sixteen, so it keeps shifting

// --- The arena's track: A, with the flat second and the tritone -------------
// The bass note of each bar, sixteen bars round.
const ARENA_ROOTS = [33, 33, 33, 34, 33, 33, 36, 34, 38, 38, 39, 39, 33, 33, 34, 39];
const ARENA_BASS = [0, null, 0, 0, 12, null, 0, 1, 0, null, 0, 0, 6, null, 3, 1];   // above the root, by sixteenths
const ARENA_ARP = [0, 6, 13, 0, 6, 13, 0, 6, 13, 0, 6, 13, 18, 13, 6, 1];

// Drums, one character per sixteenth: X hard, x soft.
const BEAT = {
  half:   'X.......X.......',
  four:   '....X.......X...',                  // the beats `half` leaves out
  broken: 'X.....X...X.....',
  snare:  '....X.......X...',
  ghost:  '.......x.x.....x',
  kicks:  '..........x..x..',
  arena:  'X.....X...X.....',
  arena2: 'X..X......X..x..',
  beats:  '....x...x...x...',
  pulse:  'X..x....X..x....',                  // the lead-in: a heartbeat
  street: 'X.........x.....',                  // the run in the dark: half as often again
};
const hit = (beat, i) => (beat[i] === 'X' ? 1 : beat[i] === 'x' ? 0.5 : 0);

export function createMusic(ctx, dest, noiseBuf) {
  const MIX = MUSIC.MIX;

  // Everything goes through `out` (faded by pauses); the tracks also through
  // `duck`, which important sounds push down, and a fader of their own each.
  const out = gainNode(MUSIC.LEVEL, dest);
  const duck = gainNode(1, out);
  const fader = gainNode(0, duck);
  const street = gainNode(1, fader);           // what is left of the path's track in the dark
  const tracks = {
    path: { name: 'path', step: 15 / MUSIC.PATH_BPM, first: 0, play: pathStep },
    arena: { name: 'arena', step: 15 / MUSIC.ARENA_BPM, first: -MUSIC.LEAD_IN, play: arenaStep },
  };
  for (const tr of Object.values(tracks)) {
    tr.bus = gainNode(0, fader);
    // An echo three sixteenths behind, each repeat duller than the last.
    const delay = ctx.createDelay(1), dull = ctx.createBiquadFilter();
    delay.delayTime.value = tr.step * 3;
    dull.type = 'lowpass'; dull.frequency.value = 1800;
    tr.echo = gainNode(MIX.echo, delay);
    delay.connect(dull).connect(tr.bus);
    dull.connect(gainNode(0.4, delay));
  }

  // The drone: two low voices slightly apart, a fifth and an octave above.
  // On the path it follows the bass; in the arena the fifth drops to a tritone.
  const droneFilter = ctx.createBiquadFilter(), droneGain = gainNode(0, out);
  droneFilter.type = 'lowpass'; droneFilter.frequency.value = 420; droneFilter.Q.value = 2;
  droneFilter.connect(droneGain);
  const drone = [1, 1.007, 1.498, 2.005].map((ratio, i) => {
    const o = ctx.createOscillator();
    o.type = i < 2 ? 'sawtooth' : 'triangle';
    o.frequency.value = hz(A1) * ratio;
    o.connect(droneFilter); o.start();
    return { o, ratio, tense: [1, 1.007, 1.414, 2.118][i] };
  });
  function tuneDrone(root, tense, t) {
    for (const v of drone) v.o.frequency.setTargetAtTime(hz(root) * (tense ? v.tense : v.ratio), t, 0.08);
  }

  function gainNode(value, to) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  // A gain is 1 until its first scheduled value, and a note falls between two
  // samples: without this, one sample gets through at full level, as a click.
  function silent() {
    const g = ctx.createGain();
    g.gain.value = 0;
    return g;
  }

  // --- Instruments ------------------------------------------------------------
  // One note: an oscillator through a low-pass that closes from c0 to c1.
  // `swell` is how long it takes to come in; `hold` keeps it level until near
  // its end, instead of dying away from the start.
  function note(to, type, f, t, dur, gain, c0, c1, { swell = 0.004, hold = false, detune = 0, q = 1 } = {}) {
    if (gain < 0.0005) return;
    const o = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = silent();
    o.type = type; o.frequency.value = f; o.detune.value = detune;
    flt.type = 'lowpass'; flt.Q.value = q;
    flt.frequency.setValueAtTime(c0, t);
    flt.frequency.exponentialRampToValueAtTime(c1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + swell);
    if (hold) g.gain.setValueAtTime(gain, t + Math.max(swell, dur * 0.75));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt).connect(g);
    for (const d of Array.isArray(to) ? to : [to]) g.connect(d);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // A drum: a sine that drops in pitch.
  function thump(to, t, f0, f1, dur, gain) {
    if (gain < 0.0005) return;
    const o = ctx.createOscillator(), g = silent();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.5);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(to);
    o.start(t); o.stop(t + dur + 0.02);
  }
  let grain = 0;               // where in the noise the next hit starts, so no two are alike
  function hiss(to, t, kind, f0, f1, dur, gain) {
    if (gain < 0.0005) return;
    const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = silent();
    src.buffer = noiseBuf; src.loop = true;
    flt.type = kind;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(to);
    grain = (grain + 0.137) % 0.4;
    src.start(t, grain); src.stop(t + dur + 0.02);
  }
  const kick = (to, t, v) => thump(to, t, 160, 46, 0.22, MIX.kick * v);
  const snare = (to, t, v) => { hiss(to, t, 'bandpass', 1900, 1100, 0.14, MIX.snare * 1.4 * v); thump(to, t, 230, 150, 0.1, MIX.snare * 0.7 * v); };
  const hat = (to, t, v, dur = 0.04) => hiss(to, t, 'highpass', 8000, 9000, dur, MIX.hat * v);
  const ride = (to, t, v) => hiss(to, t, 'highpass', 6500, 7500, 0.16, MIX.ride * v);
  const crash = (to, t, v) => hiss(to, t, 'highpass', 7000, 3500, 1.4, MIX.crash * v);

  // --- The two tracks: what sounds on each sixteenth ----------------------------
  const layer = (range) => { const k = clamp((drive - range[0]) / (range[1] - range[0]), 0, 1); return k * k * (3 - 2 * k); };

  function pathStep(tr, bar, i, t) {
    const L = MUSIC.PATH_LAYERS, dur = tr.step, to = tr.bus, wet = [tr.bus, tr.echo];
    if (dark) {
      kick(street, t, hit(BEAT.street, i));
      if (i === 0) tuneDrone(A1, false, t);
      return;
    }
    // The power is just back: from the top of the next bar the bass and the
    // arpeggio, then a roll on the snare into all of it.
    if (back >= 0) {
      if (i === 0) back++;
      if (back === 0) { kick(street, t, hit(BEAT.street, i)); return; }
      if (back === 1 && i === 0) { to.gain.cancelScheduledValues(t); to.gain.setTargetAtTime(1, t - 0.02, 0.004); }
      if (back > 2) back = -1;
      else {
        const k = back - 1 + i / 16;
        kick(to, t, hit(BEAT.half, i));
        if (back === 2) snare(to, t, (0.15 + i * 0.05) * (i < 8 ? 1 - i % 2 : 1));
        note(to, 'sawtooth', hz(A1 + (i % 4 === 2 ? 12 : 0)), t, dur * 0.95, MIX.bass * (i % 2 ? 0.5 * k : 0.6 + 0.2 * k), 260 + k * 420, 140, { q: 4 });
        note(wet, 'sawtooth', hz(CHORDS.Am.tones[ARP[(back * 16 + i) % ARP.length]] + 12), t, dur * 1.6, MIX.arp * 0.6 * k, 500 + k * 1100, 400, { q: 1.5 });
        // ...which starts a block of eight bars of its own, so it comes in with a crash.
        if (back === 2 && i === 15) bar = Math.ceil((bar + 1) / 8) * 8 - 1;
        return;
      }
    }
    const block = PATH_FORM[Math.floor(bar / 8) % PATH_FORM.length], inBlock = bar % 8;
    const chord = CHORDS[block.chords[inBlock]], odd = i % 2 === 1;
    const push = Math.min(1, drive), run = layer(L.run), surge = layer(L.surge), broken = layer(L.break);

    // Drums
    if (block.broken) kick(to, t, hit(BEAT.broken, i));
    else kick(to, t, hit(BEAT.half, i) + hit(BEAT.four, i) * layer(L.four) + hit(BEAT.kicks, i) * broken);
    const fill = inBlock === 7 && i >= 12 ? 0.35 + (i - 12) * 0.15 : 0;        // into the next block
    snare(to, t, Math.max(hit(BEAT.snare, i), hit(BEAT.ghost, i) * (block.broken ? 1 : broken), fill) * layer(L.snare));
    if (i % 4 === 2) hat(to, t, layer(L.hat), 0.07);
    else hat(to, t, run * (odd ? 0.45 : 0.6));
    if (!odd) ride(to, t, surge);
    if (i === 0 && inBlock === 0) crash(to, t, 0.5 + push * 0.5);

    // Bass: eighths, jumping an octave between the beats; sixteenths at speed
    const open = 320 + push * 900;
    note(to, 'sawtooth', hz(chord.root + (i % 4 === 2 ? 12 : 0)), t, dur * 0.95, MIX.bass * (odd ? 0.7 * layer(L.roll) : 1), open, 140, { q: 4 });

    // Arpeggio
    const n = bar * 16 + i;
    note(wet, 'sawtooth', hz(chord.tones[ARP[n % ARP.length]] + 12), t, dur * 1.6, MIX.arp * (odd ? run : 1) * (0.7 + push * 0.3), 900 + push * 1700, 500, { q: 1.5 });

    // Chords held under it, and the drone moving with the bass
    if (i === 0) {
      for (const c of chord.tones) note(to, 'sawtooth', hz(c), t, dur * 16, MIX.pad, 700 + push * 500, 600, { swell: dur * 3, hold: true });
      tuneDrone(chord.root, false, t);
    }

    // Tune
    if (block.tune) for (const [at, pitch, len] of block.tune[inBlock]) {
      if (at !== i) continue;
      const v = MIX.lead * layer(L.lead), o = { swell: 0.02, hold: true };
      note(wet, 'sawtooth', hz(pitch), t, dur * len, v, 1500, 900, { ...o, detune: -7 });
      note(wet, 'sawtooth', hz(pitch), t, dur * len, v, 1500, 900, { ...o, detune: 7 });
      note(wet, 'sawtooth', hz(pitch + 12), t, dur * len, v * 0.7 * surge, 2000, 1200, o);
    }
  }

  // Kept clear of the boss's own sounds: no rising notes and no square waves,
  // which are what its wind-ups and the beam's lock are made of.
  function arenaStep(tr, bar, i, t) {
    const L = MUSIC.ARENA_LAYERS, dur = tr.step, to = tr.bus, wet = [tr.bus, tr.echo];
    if (i === 0 && (bar === tr.first || bar === 0)) {       // through the gate, and the drop
      thump(to, t, 110, 30, 1.2, MIX.boom);
      crash(to, t, 1);
      tuneDrone(A1, true, t);
    }
    if (bar < 0) {
      kick(to, t, hit(BEAT.pulse, i));
      if (bar === -1 && i >= 8) snare(to, t, 0.2 + (i - 8) * 0.08);
      if (i % 4 === 0) note(wet, 'sawtooth', hz(A1 + 12), t, dur * 3, MIX.bass * 0.5, 500, 120, { q: 4 });
      return;
    }
    const root = ARENA_ROOTS[bar % 16], run = layer(L.run), broken = layer(L.break), surge = layer(L.surge), odd = i % 2 === 1;

    kick(to, t, Math.max(hit(bar % 2 ? BEAT.arena2 : BEAT.arena, i), hit(BEAT.beats, i) * surge));
    const fill = bar % 8 === 7 && i >= 10 ? 0.3 + (i - 10) * 0.1 : 0;
    snare(to, t, Math.max(hit(BEAT.snare, i), hit(BEAT.ghost, i) * (0.4 + broken * 0.6), fill));
    hat(to, t, odd ? run * 0.5 : 0.8, i % 4 === 2 ? 0.07 : 0.04);
    if (!odd) ride(to, t, surge);
    if (i === 0 && bar % 8 === 0 && bar) crash(to, t, 0.8);

    const up = ARENA_BASS[i];
    if (up !== null) note(to, 'sawtooth', hz(root + up), t, dur * 0.95, MIX.bass, 700 + drive * 700, 150, { q: 5 });
    note(wet, 'sawtooth', hz(root + 36 + ARENA_ARP[i]), t, dur * 1.3, MIX.arp * (odd ? run : 1), 1200 + drive * 1400, 400, { q: 3 });

    // Stabs: a tritone with a fourth on top, off the beat, every other bar
    if (bar % 2 === 1 && (i === 3 || i === 6 || i === 11)) {
      for (const n of [24, 30, 35]) note(wet, 'sawtooth', hz(root + n), t, dur * 2.5, MIX.stab, 1800, 300, { q: 2 });
    }
  }

  // --- The sequencer ------------------------------------------------------------
  let track = null;            // the one playing, or the one a pause interrupted
  let playing = false;
  let bar = 0, step = 0, next = 0;      // the next sixteenth to schedule, and when it falls
  let fromTop = true;          // after a result the piece starts again; after a pause it carries on
  let drive = 0, phase2 = false;
  let rest = 0;                // seconds of drone still to go after the boss falls
  let dark = false, back = -1; // the path is being run in the dark; and since, how many bars the track has built for, or -1
  let last = ctx.currentTime;
  let duckTo = 1, duckUntil = 0;

  function cue(tr, at) {
    if (track && track !== tr) track.bus.gain.setTargetAtTime(0, at, 0.04);
    tr.bus.gain.cancelScheduledValues(at);
    tr.bus.gain.setTargetAtTime(1, at - 0.02, 0.004);
    track = tr;
    bar = tr.first; step = 0; next = at; back = -1;
    fromTop = false;
  }

  // Called every frame: mult is the speed multiplier, running is false when
  // paused or on a card, tense is true while there is a boss in the arena, and
  // noPower while the path is run with the power out. chase: stage 4's way out,
  // where the arena's tune goes on at its busiest, with the ride as in a boost.
  function update(mult, running, tense, noPower = false, chase = false) {
    const t = ctx.currentTime, dt = t - last;
    last = t;
    if (running && rest > 0) rest -= dt;

    let want = clamp((mult - CFG.THROTTLE_MIN) / (CFG.THROTTLE_MAX - CFG.THROTTLE_MIN), 0, 1.5);
    if (tense) want = chase ? 1.5 : Math.min(1, want * 0.6 + (phase2 ? MUSIC.ARENA_PHASE_2 : 0));
    const time = tense ? MUSIC.ARENA_DRIVE_TIME : want > drive ? MUSIC.DRIVE_RISE : MUSIC.DRIVE_FALL;
    drive += (want - drive) * (1 - Math.exp(-dt / time));

    droneGain.gain.setTargetAtTime(!running ? MIX.droneIdle : tense || dark ? MIX.droneArena : MIX.drone, t, 0.6);
    droneFilter.frequency.setTargetAtTime(tense ? 700 : 300 + mult * 160, t, 0.5);

    if (!running || rest > 0) {
      if (playing) {
        playing = false;
        fader.gain.setTargetAtTime(0, t, MUSIC.FADE);
        if (rest > 0) tuneDrone(A1, false, t);
      }
      return;
    }
    if (noPower !== dark) {
      dark = noPower;
      back = dark ? -1 : 0;
      // It stops dead, with the notes already handed over.
      if (dark) { tracks.path.bus.gain.cancelScheduledValues(t); tracks.path.bus.gain.setTargetAtTime(0, t, 0.025); }
    }
    const tr = tense ? tracks.arena : tracks.path;
    if (!playing) {
      playing = true;
      fader.gain.setTargetAtTime(1, t, 0.02);
      if (fromTop || track !== tr) cue(tr, t + 0.08);
      else { step = 0; next = t + 0.08; }           // from the top of the bar it stopped in
    } else if (track !== tr) {
      cue(tr, Math.max(t + 0.03, next + (4 - step % 4) % 4 * track.step));    // on the old track's next beat
    }

    // If frames were missed, skip what should have sounded and stay on the beat.
    while (next < t) advance();
    while (next < t + MUSIC.AHEAD) { track.play(track, bar, step, next); advance(); }
  }
  function advance() {
    next += track.step;
    if (++step === 16) { step = 0; bar++; }
  }

  function consume(events) {
    const t = ctx.currentTime;
    for (const e of events) {
      const d = MUSIC.DUCK[e.type];
      if (d) {
        // A light push never cuts a deeper one short.
        const deeper = t < duckUntil ? Math.min(duckTo, d[0]) : d[0];
        duckUntil = Math.max(duckUntil, t + d[1]); duckTo = deeper;
        duck.gain.cancelScheduledValues(t);
        duck.gain.setTargetAtTime(duckTo, t, 0.015);
        duck.gain.setTargetAtTime(1, duckUntil, 0.15);
      }
      if (e.type === 'arena') phase2 = false;
      else if (e.type === 'phase') phase2 = true;
      // The hall's fight ends with the way out still to go: the tune goes on.
      else if (e.type === 'bossdown' && e.kind !== 'hall') { rest = MUSIC.REST; fromTop = true; }
      // ...until the mech is out in the light, where there is only the drone.
      else if (e.type === 'daylight') { rest = 1e9; fromTop = true; }
      else if (e.type === 'dead' || e.type === 'clear') { rest = 0; fromTop = true; }
    }
  }

  return { update, consume };
}
