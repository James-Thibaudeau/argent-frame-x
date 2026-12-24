// score.js — the music's notes: a suite for each stage (its path, its
// mid-boss where it has one, its boss), the settings of the instruments that
// play them, and the sequencer that says what sounds on each sixteenth. It
// also says which track a moment of the game wants (scene), how hard the
// fighting is (intensity), and where stage 5's train is heard from (rails),
// whose wheels it keeps in time with the tune. music.js turns what this says into sound with
// Tone.js. No Tone, no three.js and no DOM here, so the check runs it.
// Tunable numbers are MUSIC in config.js; the notes are here.
//
// Every track is an eight-bar loop, played round in passes of eight that
// differ a little (the tune in, the kick broken up). Two numbers move it:
// drive, the throttle (drums and bass come in with speed), and intensity
// (the filters open and the arpeggio lead comes in as the mech's locks
// gather). Notes are handed over a fraction of a second ahead, from update(),
// which the game calls every frame: if the frames stop, so does the music.
// Times are the AudioContext's, in seconds; pitches are MIDI numbers (69 is
// A4, 440 Hz).

import { CFG, MUSIC } from './config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const expLerp = ([a, b], k) => a * (b / a) ** clamp(k, 0, 1);
export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// --- Notes, scales and chords ---------------------------------------------------
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 };
export const MODES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],      // minor with a major sixth: brighter
  phrygian: [0, 1, 3, 5, 7, 8, 10],    // minor with a flat second: the bosses'
  locrian: [0, 1, 3, 5, 6, 8, 10],     // ...and a flat fifth too: the last boss's
  harmonic: [0, 2, 3, 5, 7, 8, 11],    // minor with a major seventh
  major: [0, 2, 4, 5, 7, 9, 11],
};
// A note by name, as 'Ab4'. (A note at the edge of an octave is written B, not Cb.)
export function note(name) {
  const m = /^([A-G][b#]?)(\d)$/.exec(name);
  if (!m || PC[m[1]] === undefined) throw new RangeError(`no note '${name}'`);
  return (Number(m[2]) + 1) * 12 + PC[m[1]];
}
// A chord by name: 'Fm' minor, 'Db' major, 'Fo' diminished. Its bass note is
// between B1 and Bb2. Its tones, which the pad holds and the arp runs over:
// its three notes as close together as they go from A3 up, and the lowest
// again an octave up.
export function chord(name) {
  const m = /^([A-G][b#]?)(m|o)?$/.exec(name);
  if (!m || PC[m[1]] === undefined) throw new RangeError(`no chord '${name}'`);
  const pc = PC[m[1]], third = m[2] ? 3 : 4, fifth = m[2] === 'o' ? 6 : 7;
  const tones = [0, third, fifth].map((iv) => 57 + mod(pc + iv - 57, 12)).sort((a, b) => a - b);
  return { name, root: 35 + mod(pc - 35, 12), third, fifth, tones: [...tones, tones[0] + 12] };
}
// k steps of the scale up (or down, k < 0) from n.
function stepFrom(n, k, scale) {
  let m = n;
  for (let c = 0; c < Math.abs(k);) { m += Math.sign(k); if (scale.has(mod(m, 12))) c++; }
  return m;
}

// --- The instruments --------------------------------------------------------------
// Their settings, as Tone.js takes them; music.js builds them, once. No voice
// is a plain square, pulse or sine wave: a sine is only the carrier of the FM
// bass, the body of a drum, or the sub, which goes through saturation.
// voices: how many notes a part can sound at once, its releases included,
// counted from when a note is handed over (MUSIC.AHEAD early). Past it Tone
// drops the note; the check holds every track to it.
export const RIG = {
  pad: { kind: 'supersaw', voices: 12, oscillator: { type: 'fatsawtooth', count: 7, spread: 35 }, envelope: { attack: 0.5, decay: 0.4, sustain: 0.85, release: 1.6 } },
  bass: {
    kind: 'fm', harmonicity: 1, modulationIndex: 8,
    oscillator: { type: 'sine' }, modulation: { type: 'triangle' },
    envelope: { attack: 0.003, decay: 0.25, sustain: 0.7, release: 0.06 },
    modulationEnvelope: { attack: 0.002, decay: 0.09, sustain: 0.2, release: 0.06 },   // the punch is the index dying away
  },
  sub: { kind: 'saturated', oscillator: { type: 'sine' }, envelope: { attack: 0.004, decay: 0.1, sustain: 0.9, release: 0.06 } },
  kick: { kind: 'drum', pitchDecay: 0.045, octaves: 4, oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.42, sustain: 0, release: 0.05 } },
  click: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.0005, decay: 0.006, sustain: 0 } },
  snare: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 } },
  body: { kind: 'drum', pitchDecay: 0.04, octaves: 1, oscillator: { type: 'triangle' }, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.03 } },
  hat: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0 } },
  ohat: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.22, sustain: 0, release: 0.04 } },
  ride: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.18, sustain: 0 } },
  crash: { kind: 'noise', noise: { type: 'white' }, envelope: { attack: 0.002, decay: 1.4, sustain: 0 } },
  boom: { kind: 'drum', pitchDecay: 0.5, octaves: 2, oscillator: { type: 'sine' }, envelope: { attack: 0.002, decay: 1.2, sustain: 0, release: 0.1 } },
  arp: {
    kind: 'lead', voices: 10, oscillator: { type: 'fatsawtooth', count: 3, spread: 20 },
    filter: { type: 'lowpass', Q: 2, rolloff: -24 },
    envelope: { attack: 0.003, decay: 0.14, sustain: 0.35, release: 0.18 },
    filterEnvelope: { attack: 0.001, decay: 0.12, sustain: 0.25, release: 0.2, baseFrequency: 700, octaves: 3 },
  },
  motif: { kind: 'lead', voices: 12, oscillator: { type: 'fatsawtooth', count: 2, spread: 14 }, envelope: { attack: 0.02, decay: 0.3, sustain: 0.7, release: 0.45 } },
  stab: { kind: 'lead', voices: 12, oscillator: { type: 'fatsawtooth', count: 3, spread: 25 }, envelope: { attack: 0.004, decay: 0.25, sustain: 0.15, release: 0.3 } },
  // Two low saws slightly apart, a triangle a fifth up and one an octave up; in
  // a fight the fifth goes to a tritone.
  drone: { kind: 'drone', types: ['sawtooth', 'sawtooth', 'triangle', 'triangle'], ratios: [1, 1.007, 1.498, 2.005], tense: [1, 1.007, 1.414, 2.118] },
};
export const KICK_HZ = 47;     // where the kick falls to
export const BODY_HZ = 196;    // the snare's body

// --- Tracks -------------------------------------------------------------------------
// A track: its tempo (bpm), key ('F aeolian') and the notes outside the key
// that are its own (keep); eight chords, one a bar, the last leading back to
// the first; drums, as lines of sixteen steps (X hard, x normal, - soft, .
// nothing), each with the layer that brings it in (none: always there; a line
// given as two patterns alternates by bar); the bass, the same way, a letter a
// step: r the chord's root, o its octave, f its fifth, t its third, n the next
// note of the scale up from the root, p the next down; the arp's order over
// the chord's tones, and how many octaves up; a tune (motif), [sixteenth,
// note, sixteenths long] a bar, played on the passes that say so, with a
// second voice `harm` steps of the scale away if it has one; stabs; and passes,
// what each time round the eight bars does differently. phase2: what changes
// in a boss's second phase. tone: settings of the sound (music.js).
const PATH = {
  beat: {
    kick: [['X.......X.......'], ['....X.......X...', 'four'], ['..........x..x..', 'break']],
    snare: [['....X.......X...', 'snare'], ['.......x.x.....x', 'break']],
    hat: [['..X...X...X...X.', 'hat'], ['x-.-x-.-x-.-x-.-', 'run']],
    ohat: [['..X...X...X...X.', 'open']],
    ride: [['x.x.x.x.x.x.x.x.', 'surge']],
  },
  broken: 'X.....X...X.....',              // the kick on a pass that breaks up
  bass: [['r.o.r.o.r.o.r.o.'], ['.r.r.r.r.r.r.r.r', 'roll']],
  arp: { order: [0, 1, 2, 3, 2, 1], oct: 1 },   // six long against sixteen, so it keeps shifting
  passes: [{}, { motif: true }, { motif: true }, { broken: true }],
  fill: 12, swing: 0,
};
// A fight's. Kept clear of the boss's own sounds: no rising notes and no square
// waves, which are what its wind-ups and locks are made of.
const FIGHT = {
  beat: {
    kick: [[['X.....X...X.....', 'X..X......X..x..']], ['....x...x...x...', 'surge']],
    snare: [['....X.......X...'], ['.......-.-.....-'], ['.......x.x.....x', 'break']],
    hat: [['x.x.x.x.x.x.x.x.'], ['.-.-.-.-.-.-.-.-', 'run']],
    ohat: [['..X...X...X...X.', 'open']],
    ride: [['x.x.x.x.x.x.x.x.', 'surge']],
  },
  bass: [['r.rro.rnr.rrf.tn']],
  arp: { order: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 3, 2, 1, 0], oct: 1 },
  passes: [{}, {}, { motif: true }, { motif: true }],
  fill: 10, swing: 0,
};

// --- The suites -------------------------------------------------------------------
// One a stage. tone: reverb (seconds), lfoBars (bars to one swing of the pad's
// filter at no intensity), dist (the bass's distortion), grit (the pad's),
// padMax (the most the pad's filter opens to), stabAttack and stabRelease.

// The rival's motif: the root, the flat second, the fifth, the flat sixth and
// the fifth again. It is in each of the rival's fights with more to it.
const rival = (r, b2, f, b6) => [[0, r, 4], [4, b2, 4], [8, f, 6], [14, b6, 2]];

// Stage 1, Station Meridian: the reference. Clean and mechanical.
const MERIDIAN = {
  name: 'meridian',
  tone: { reverb: 2, lfoBars: 2, dist: 0.35 },
  path: {
    bpm: 132, key: 'F aeolian', keep: ['E'],
    chords: ['Fm', 'Fm', 'Db', 'Db', 'Ab', 'Ab', 'Eb', 'C'],
    motif: [
      [[0, 'C5', 6], [6, 'Ab4', 4], [10, 'G4', 6]],
      [[0, 'F4', 8], [8, 'G4', 4], [12, 'Ab4', 4]],
      [[0, 'F5', 10], [10, 'Eb5', 6]],
      [[0, 'Db5', 6], [6, 'C5', 10]],
      [[0, 'Eb5', 6], [6, 'C5', 4], [10, 'Ab4', 6]],
      [[0, 'Bb4', 8], [8, 'C5', 4], [12, 'Eb5', 4]],
      [[0, 'G5', 6], [6, 'F5', 4], [10, 'Eb5', 6]],
      [[0, 'E5', 10], [10, 'G4', 6]],
    ],
  },
  // The warden: a tritone with a fourth on top, off the beat.
  boss: {
    bpm: 140, key: 'F phrygian', keep: ['B', 'E'],
    chords: ['Fm', 'Fm', 'Gb', 'Fm', 'Fm', 'Db', 'Cb', 'Gb'],
    stab: { notes: ['F4', 'B4', 'E5'] },
    phase2: { stabEvery: 1 },
  },
};

// Stage 2, Ilmara Coast: daylight and the open sea, swung; the rival's first fight.
const ILMARA = {
  name: 'ilmara',
  tone: { reverb: 3.5, lfoBars: 4, dist: 0.25 },
  path: {
    bpm: 128, key: 'C dorian', swing: 0.15,
    chords: ['Cm', 'Cm', 'F', 'F', 'Eb', 'Bb', 'F', 'Gm'],
    beat: {
      kick: [['X.........X.....'], ['...X..X.........', 'four'], ['.............x..', 'break']],
      snare: [['....X.......X...', 'snare'], ['..-....x..-....x', 'break']],
    },
    broken: 'X..X......X..X..',
    bass: [['r.....r...f...o.'], ['...r.......r....', 'roll']],
    arp: { order: [0, 2, 3, 1, 2, 3], oct: 1 },
    motif: [
      [[0, 'G4', 4], [4, 'C5', 4], [8, 'D5', 6], [14, 'Eb5', 2]],
      [[0, 'D5', 12], [12, 'C5', 4]],
      [[0, 'A4', 6], [6, 'C5', 4], [10, 'F5', 6]],
      [[0, 'Eb5', 8], [8, 'D5', 8]],
      [[0, 'G5', 6], [6, 'F5', 4], [10, 'Eb5', 6]],
      [[0, 'D5', 8], [8, 'Bb4', 8]],
      [[0, 'C5', 6], [6, 'A4', 4], [10, 'C5', 6]],
      [[0, 'D5', 12], [12, 'Bb4', 4]],
    ],
  },
  boss: {
    bpm: 144, key: 'C phrygian',
    chords: ['Cm', 'Cm', 'Db', 'Cm', 'Cm', 'Ab', 'Bbm', 'Db'],
    stab: { notes: ['C4', 'G4', 'Db5'] },
    motif: [
      rival('C5', 'Db5', 'G5', 'Ab5'), [[0, 'G5', 12]], [], [[8, 'Eb5', 4], [12, 'Db5', 4]],
      rival('C5', 'Db5', 'G5', 'Ab5'), [[0, 'G5', 8], [8, 'F5', 4], [12, 'Eb5', 4]], [[0, 'F5', 8], [8, 'Db5', 8]], [[0, 'C5', 12]],
    ],
    phase2: { motifUp: true },
  },
};

// Stage 3, Veyra by night: rain and lit windows, half-time; the walker.
const VEYRA = {
  name: 'veyra',
  tone: { reverb: 3, lfoBars: 1, dist: 0.6, padMax: 3500 },
  path: {
    bpm: 124, key: 'Bb aeolian', keep: ['A'], rolls: true,
    chords: ['Bbm', 'Bbm', 'Gb', 'Gb', 'Ebm', 'Ebm', 'F', 'F'],
    beat: {
      kick: [['X.........X.....'], ['......x.......x.', 'four'], ['.......x.....x..', 'break']],
      snare: [['........X.......', 'snare'], ['....X.......X...', 'break']],     // at full drive, double time
    },
    broken: 'X.......X.x.....',
    bass: [['r.......r.r.....'], ['..o...o.....o.p.', 'roll']],
    arp: { order: [0, 1, 3, 2, 1, 3, 0, 2], oct: 1 },
    motif: [
      [[0, 'F5', 8], [8, 'Db5', 8]],
      [[0, 'C5', 4], [4, 'Db5', 4], [8, 'Bb4', 8]],
      [[0, 'Gb5', 8], [8, 'F5', 4], [12, 'Db5', 4]],
      [[0, 'Bb4', 16]],
      [[0, 'Eb5', 8], [8, 'Gb5', 8]],
      [[0, 'F5', 4], [4, 'Eb5', 4], [8, 'Db5', 8]],
      [[0, 'C5', 8], [8, 'A4', 8]],
      [[0, 'C5', 4], [4, 'Db5', 4], [8, 'C5', 8]],
    ],
  },
  // The walker: half-time and heavy while it stands; down on its last legs, double time.
  boss: {
    bpm: 132, key: 'Bb phrygian',
    chords: ['Bbm', 'Bbm', 'Cb', 'Bbm', 'Gb', 'Gb', 'Cb', 'Abm'],
    beat: {
      kick: [['X.........X.....'], ['......x.......x.', 'surge']],
      snare: [['........X.......'], ['...........-....'], ['.......x.......x', 'break']],
    },
    bass: [['r.......r.r...n.']],
    stab: { notes: ['Bb3', 'B3', 'F4'], steps: [6, 14] },
    phase2: {
      beat: {
        kick: [['X.....X...X.....'], ['....x...x...x...', 'surge']],
        snare: [['....X.......X...'], ['.......-.-.....-'], ['.......x.x.....x', 'break']],
      },
      stabEvery: 1,
    },
  },
};

// Stage 4, Dawn Line: the battle line in space. Big and slow-swelling, a brass stab for the fleet.
const DAWN = {
  name: 'dawn',
  tone: { reverb: 5, lfoBars: 4, dist: 0.3, stabAttack: 0.09, stabRelease: 0.8 },
  path: {
    bpm: 136, key: 'D aeolian', keep: ['C#'],
    chords: ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'],
    beat: {
      kick: [['X.......X.......'], ['....X.......X...', 'four'], ['......x.......x.', 'break']],
      hat: [['..X...X...X...X.', 'hat'], ['x...x...x...x...', 'run']],
      ride: [['x.x.x.x.x.x.x.x.', 'run'], ['.x.x.x.x.x.x.x.x', 'surge']],     // the ride in sixteenths in a boost
    },
    bass: [['r.r.r.r.r.r.r.r.'], ['.o.o.o.o.o.o.o.o', 'roll']],
    arp: { order: [0, 1, 2, 3], oct: 1 },
    stab: { bars: [0, 4], steps: [0], len: 14 },      // the chord itself
    motif: [
      [[0, 'A4', 8], [8, 'D5', 8]],
      [[0, 'F5', 12], [12, 'D5', 4]],
      [[0, 'C5', 8], [8, 'F5', 8]],
      [[0, 'E5', 16]],
      [[0, 'A5', 8], [8, 'F5', 8]],
      [[0, 'D5', 12], [12, 'F5', 4]],
      [[0, 'G5', 8], [8, 'Bb5', 8]],
      [[0, 'A5', 8], [8, 'E5', 8]],
    ],
  },
  // The relay hall: the rival's motif again, now with a second voice a fourth under.
  boss: {
    bpm: 148, key: 'D phrygian', harm: -3,
    tone: { stabAttack: 0.004, stabRelease: 0.3 },
    chords: ['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Bb', 'Eb', 'Cm'],
    stab: { notes: ['D4', 'A4', 'Eb5'] },
    motif: [
      rival('D5', 'Eb5', 'A5', 'Bb5'), [[0, 'A5', 12]], [[0, 'G5', 6], [6, 'F5', 4], [10, 'Eb5', 6]], [[0, 'D5', 16]],
      rival('D5', 'Eb5', 'A5', 'Bb5'), [[0, 'A5', 12]], [[0, 'G5', 6], [6, 'F5', 4], [10, 'Eb5', 6]], [[0, 'D5', 8], [8, 'Eb5', 4], [12, 'F5', 4]],
    ],
    passes: [{}, { motif: true }, { motif: true }, {}],
    phase2: { motifUp: true, stabEvery: 1 },
  },
};

// Stage 5, Sorrel Flats: the train across the desert. The hats are the wheels
// on the rail joints, the kick and bass gallop. The wheels themselves are a
// sound (sfx.js), on the same sixteenths as the hats of all three tracks: the
// second of each pair is the heavy one.
export const JOINTS = 'x..xX...x..xX...';
const SORREL_BEAT = {
  kick: [['X......xX.......'], ['....X.......X...', 'four'], ['..............x.', 'break']],
  snare: [['....X.......X...', 'snare'], ['..x.......x..x..', 'break']],
  hat: [['X..XX...X..XX...', 'hat'], ['.-x..-x..-x..-x.', 'run']],
};
const SORREL = {
  name: 'sorrel',
  tone: { reverb: 2.5, lfoBars: 2, dist: 0.4, grit: 0.25 },
  path: {
    bpm: 140, key: 'G harmonic',
    chords: ['Gm', 'Gm', 'Eb', 'Eb', 'Cm', 'Cm', 'D', 'D'],
    beat: SORREL_BEAT,
    bass: [['r.o.r.o.r.o.r.o.'], ['.r...r...r...r..', 'roll']],
    arp: { order: [0, 2, 1, 3, 1, 2, 0, 3], oct: 1 },
    motif: [
      [[0, 'D5', 6], [6, 'Bb4', 4], [10, 'A4', 6]],
      [[0, 'G4', 10], [10, 'A4', 3], [13, 'Bb4', 3]],
      [[0, 'G5', 6], [6, 'F#5', 4], [10, 'Eb5', 6]],
      [[0, 'D5', 8], [8, 'Eb5', 4], [12, 'G5', 4]],
      [[0, 'Eb5', 6], [6, 'D5', 4], [10, 'C5', 6]],
      [[0, 'G4', 8], [8, 'C5', 4], [12, 'Eb5', 4]],
      [[0, 'F#5', 10], [10, 'A5', 6]],
      [[0, 'D5', 6], [6, 'C5', 4], [10, 'A4', 6]],
    ],
  },
  // The battle car, fought beside the train: the same key and tempo, so it
  // comes in with nothing to change but the parts. Stabs in threes.
  mid: {
    bpm: 140, key: 'G harmonic',
    chords: ['Gm', 'Gm', 'Cm', 'D', 'Gm', 'Eb', 'Cm', 'D'],
    beat: { hat: [['X..XX...X..XX...'], ['.-x..-x..-x..-x.', 'run']] },   // the wheels, all the way through
    bass: [['r.o.r.orrr.o.r.o']],
    stab: { notes: ['G4', 'Bb4', 'D5'], steps: [10, 12, 14], every: 1, len: 1.5 },
    motif: [
      [[0, 'G5', 2], [2, 'F#5', 2], [4, 'G5', 4], [8, 'D5', 8]],
      [[0, 'Bb5', 4], [4, 'A5', 4], [8, 'G5', 8]],
      [[0, 'Eb5', 2], [2, 'D5', 2], [4, 'Eb5', 4], [8, 'C5', 8]],
      [[0, 'F#5', 8], [8, 'A5', 8]],
      [[0, 'G5', 2], [2, 'F#5', 2], [4, 'G5', 4], [8, 'D5', 8]],
      [[0, 'Bb5', 4], [4, 'G5', 4], [8, 'Eb5', 8]],
      [[0, 'C5', 4], [4, 'Eb5', 4], [8, 'G5', 8]],
      [[0, 'F#5', 4], [4, 'A5', 4], [8, 'D5', 8]],
    ],
    passes: [{}, { motif: true }, {}, { motif: true }],
  },
  // The engine in the storm. The wind is a sound of its own: the pad keeps under it.
  boss: {
    bpm: 150, key: 'G phrygian',
    tone: { padMax: 2000 },
    chords: ['Gm', 'Gm', 'Ab', 'Gm', 'Eb', 'Eb', 'Ab', 'Fm'],
    beat: { hat: [['X.xXX.x.X.xXX.x.'], ['.-...-...-...-..', 'run']] },
    stab: { notes: ['G3', 'Ab3', 'D4'] },
    phase2: { stabEvery: 1 },
  },
};

// Stage 6, Starfall: back in F minor, faster, everything in. Not built yet: the
// jukebox plays it, and its sections will name the climb, door and drone.
const STARFALL_PATH = {
  bpm: 144, key: 'F aeolian', keep: ['E', 'Gb'],
  chords: ['Fm', 'Db', 'Bbm', 'C', 'Fm', 'Db', 'Gb', 'C'],
  beat: { kick: [['X...X...X...X...'], ['..........x..x..', 'break']] },
  bass: [['rrorrrorrrorrror']],
  arp: { order: [0, 1, 2, 3, 2, 1], oct: 1 },
  motif: [
    [[0, 'C5', 6], [6, 'Ab4', 4], [10, 'G4', 6]],        // Meridian's, come back
    [[0, 'F4', 8], [8, 'G4', 4], [12, 'Ab4', 4]],
    [[0, 'Db5', 6], [6, 'C5', 4], [10, 'Bb4', 6]],
    [[0, 'E5', 10], [10, 'G5', 6]],
    [[0, 'Ab5', 6], [6, 'G5', 4], [10, 'F5', 6]],
    [[0, 'F5', 8], [8, 'Eb5', 4], [12, 'Db5', 4]],
    [[0, 'Db5', 6], [6, 'Bb4', 4], [10, 'Gb4', 6]],
    [[0, 'G4', 8], [8, 'E4', 8]],
  ],
};
const STARFALL = {
  name: 'starfall',
  tone: { reverb: 3, lfoBars: 1, dist: 0.45 },
  path: STARFALL_PATH,
  // The climb: the path with the fight's drums under it.
  climb: { ...STARFALL_PATH, beat: FIGHT.beat },
  // The hangar door, the rival on the mech's side: its motif in the major.
  door: {
    bpm: 144, key: 'F major',
    chords: ['F', 'F', 'Bb', 'F', 'Dm', 'Bb', 'Gm', 'C'],
    beat: STARFALL_PATH.beat,
    motif: [
      rival('F4', 'G4', 'C5', 'D5'), [[0, 'C5', 12]], [[0, 'E5', 6], [6, 'D5', 4], [10, 'C5', 6]], [[0, 'A4', 16]],
      rival('F4', 'G4', 'C5', 'D5'), [[0, 'C5', 8], [8, 'D5', 4], [12, 'E5', 4]], [[0, 'F5', 8], [8, 'E5', 8]], [[0, 'G5', 16]],
    ],
    passes: [{ motif: true }, { motif: true }, { motif: true }, { motif: true }],
  },
  // The rival, the last time, at the dish: its motif whole, a fifth under it for the great blade.
  mid: {
    bpm: 148, key: 'F phrygian', harm: -4,
    chords: ['Fm', 'Fm', 'Gb', 'Fm', 'Db', 'Db', 'Gb', 'Ebm'],
    stab: { notes: ['F4', 'C5', 'Gb5'] },
    motif: [
      rival('F4', 'Gb4', 'C5', 'Db5'), [[0, 'C5', 12]], [[0, 'Eb5', 6], [6, 'Db5', 4], [10, 'C5', 6]], [[0, 'Ab4', 16]],
      rival('F4', 'Gb4', 'C5', 'Db5'), [[0, 'C5', 8], [8, 'Db5', 4], [12, 'Eb5', 4]], [[0, 'F5', 8], [8, 'Eb5', 8]], [[0, 'Db5', 8], [8, 'C5', 8]],
    ],
    passes: [{ motif: true }, { motif: true }, {}, { motif: true }],
    phase2: { motifUp: true, stabEvery: 1 },
  },
  // The crab: the last fight.
  boss: {
    bpm: 156, key: 'F locrian',
    chords: ['Fo', 'Fo', 'Gb', 'Fo', 'Db', 'Cb', 'Gb', 'Ebm'],
    stab: { notes: ['F4', 'B4', 'Gb5'] },
    phase2: { stabEvery: 1 },
  },
};

export const SUITES = { meridian: MERIDIAN, ilmara: ILMARA, veyra: VEYRA, dawn: DAWN, sorrel: SORREL, starfall: STARFALL };
const ROLE = { boss: 'boss', mid: 'mid' };      // any other track is a path's

// A track ready to play: its chords made, its notes named, what it lacks
// filled from PATH or FIGHT, and its scale. The same object each time, so
// it can be compared.
const made = new Map();
function compile(suite, name) {
  const src = suite[name];
  const role = ROLE[name] || 'path', kind = role === 'path' ? 'path' : 'fight', base = kind === 'path' ? PATH : FIGHT;
  const t = { ...base, ...src, beat: { ...base.beat, ...src.beat }, tone: { ...suite.tone, ...src.tone } };
  const [tonic, mode] = t.key.split(' ');
  const modeScale = new Set(MODES[mode].map((i) => mod(PC[tonic] + i, 12)));
  const named = (list) => list.map(note);
  return {
    ...t, name, role, kind, suite: suite.name,
    modeScale, scale: new Set([...modeScale, ...(t.keep || []).map((k) => PC[k])]),
    chords: t.chords.map(chord),
    step: 15 / t.bpm,                           // seconds a sixteenth
    first: kind === 'path' ? 0 : role === 'mid' ? -1 : -MUSIC.LEAD_IN,   // the bar it starts on: a fight's lead-in is before 0
    beat2: t.phase2 && t.phase2.beat ? { ...t.beat, ...t.phase2.beat } : null,
    bass: t.bass.map(([line, layer]) => ({ line, layer: layer || null, gaps: [...line].map((_, i) => { let g = 1; while (g < 16 && line[(i + g) % 16] === '.') g++; return g; }) })),
    motif: t.motif ? t.motif.map((bar) => bar.map(([at, n, len]) => [at, note(n), len])) : null,
    stab: t.stab ? { every: 2, steps: [3, 6, 11], len: 2.5, ...t.stab, notes: t.stab.notes ? named(t.stab.notes) : null } : null,
  };
}
// A suite's track by name; a mid-boss's falls back on the boss's, and the
// climb and door on the path's. null for 'drone', which is no track at all.
export function trackOf(suiteName, name) {
  const suite = SUITES[suiteName] || SUITES.meridian;
  const have = name === 'drone' ? null : suite[name] ? name : name === 'mid' ? 'boss' : 'path';
  if (!have) return null;
  const key = `${suite.name}/${have}`;
  if (!made.has(key)) made.set(key, compile(suite, have));
  return made.get(key);
}

// --- What sounds when -----------------------------------------------------------
const W = { X: 1, x: 0.6, '-': 0.35 };
// How far in a layer is, by drive or by intensity.
function layerOf(kind, name, drive, level) {
  if (!name) return 1;
  const lv = MUSIC.LEVEL_LAYERS[name];
  if (lv) return smooth((level - lv[0]) / (lv[1] - lv[0]));
  const L = (kind === 'path' ? MUSIC.PATH_LAYERS : MUSIC.FIGHT_LAYERS)[name];
  if (!L) throw new RangeError(`no layer '${name}'`);
  return smooth((drive - L[0]) / (L[1] - L[0]));
}
function bassNote(c, ch, tr) {
  switch (c) {
    case 'r': return ch.root;
    case 'o': return ch.root + 12;
    case 'f': return ch.root + ch.fifth;
    case 't': return ch.root + ch.third;
    case 'n': return stepFrom(ch.root, 1, tr.modeScale);
    case 'p': return stepFrom(ch.root, -1, tr.modeScale);
    default: throw new RangeError(`no bass step '${c}'`);
  }
}

// What sounds on sixteenth i of bar `bar` (from 0) of a track, at this drive,
// intensity (level) and phase. Each note: its instrument (part), its pitch or
// pitches (n), how long in sixteenths (len), how loud, 0..1 (v), and how far
// into its sixteenth it falls (at). The lead-in, the drop, and the power going
// and coming back are the sequencer's (createScore).
export function notesAt(tr, bar, i, { drive = 0, level = 0, phase2 = false } = {}) {
  const lay = (name) => layerOf(tr.kind, name, drive, level);
  const out = [];
  const add = (part, v, more) => { if (v > 0.0005) out.push({ part, v: Math.min(1, v), len: 1, at: 0, ...more }); };
  const inLoop = mod(bar, 8), pass = tr.passes[mod(Math.floor(bar / 8), tr.passes.length)] || {};
  const beat = phase2 && tr.beat2 ? tr.beat2 : tr.beat;
  const ch = tr.chords[inLoop], odd = i % 2 === 1, swing = odd ? tr.swing : 0;
  const hit = (lines) => lines.reduce((v, [p, name]) => {
    const w = W[(Array.isArray(p) ? p[mod(bar, p.length)] : p)[i]] || 0;
    return w ? Math.max(v, w * lay(name)) : v;
  }, 0);

  // Drums. A fill on the snare into the next eight bars; an open hat takes the
  // closed one's place.
  add('kick', hit(pass.broken && tr.broken ? [[tr.broken]] : beat.kick));
  const fill = inLoop === 7 && i >= tr.fill ? 0.35 + (i - tr.fill) * 0.15 : 0;
  add('snare', Math.max(hit(beat.snare), fill), { at: swing });
  const open = hit(beat.ohat);
  add('ohat', open, { at: swing });
  add('hat', open >= 0.5 ? 0 : hit(beat.hat), { at: swing });
  if (tr.rolls && inLoop % 4 === 3 && i >= 12) add('hat', 0.5 * lay(tr.kind === 'path' ? 'hat' : null), { at: 0.5 });
  add('ride', hit(beat.ride), { at: swing });
  if (i === 0 && inLoop === 0 && !(bar === 0 && tr.first < 0)) add('crash', tr.kind === 'path' ? 0.5 + Math.min(1, drive) * 0.5 : 0.8);

  // Bass: the first line with a note on this step.
  for (const b of tr.bass) {
    if (b.line[i] === '.') continue;
    const v = lay(b.layer);
    if (v <= 0.0005) continue;
    add('bass', (b.layer ? 0.75 : 1) * v, { n: bassNote(b.line[i], ch, tr), len: Math.min(4, b.gaps[i]) * 0.92, at: swing });
    break;
  }

  // The pad holds the chord for the bar.
  if (i === 0) add('pad', 1, { n: ch.tones, len: 16 * 0.98 });

  // The arp lead, which intensity brings in: eighths, then sixteenths, then
  // doubled an octave up.
  const a = lay('arp') * (odd ? lay('arp16') : 1);
  if (a > 0.0005) {
    const n = ch.tones[tr.arp.order[mod(bar * 16 + i, tr.arp.order.length)]] + 12 * tr.arp.oct;
    add('arp', a, { n: [n], len: 1.6, at: swing });
    add('arp', a * lay('arpUp') * 0.7, { n: [n + 12], len: 1.6, at: swing });
  }

  // The tune, on the passes that have it; on the path it comes in with drive.
// (Under a scene only the pad of all this is played: UNDER.)
  if (tr.motif && pass.motif) {
    const v = tr.kind === 'path' ? lay('lead') : 1, up = phase2 && tr.phase2 && tr.phase2.motifUp;
    for (const [at, n, len] of tr.motif[inLoop]) {
      if (at !== i) continue;
      add('motif', v, { n: tr.harm ? [n, stepFrom(n, tr.harm, tr.modeScale)] : [n], len });
      if (up) add('motif', v * 0.7, { n: [n + 12], len });
    }
  }

  // Stabs: on the bars they are on (every other one, unless the track says).
  if (tr.stab) {
    const s = tr.stab, every = (phase2 && tr.phase2 && tr.phase2.stabEvery) || s.every;
    const on = s.bars ? s.bars.includes(inLoop) : mod(bar, every) === every - 1;
    if (on && s.steps.includes(i)) add('stab', 1, { n: s.notes || ch.tones, len: s.len });
  }
  return out;
}

// What intensity and drive do to the sound: where the pad's filter swings
// between and how fast (lfoHz), the bass's filter, FM index and distortion,
// the arp's filter. tone: the track's settings.
export function toneOf(level, drive, tone = {}, bpm = 132) {
  const T = MUSIC.TONE, k = clamp(level, 0, 1);
  const bars = tone.lfoBars || 2, cycles = 1 / bars + (1 - 1 / bars) * k;    // a swing in lfoBars bars, down to one bar
  const padHi = Math.min(expLerp(T.padHi, k), tone.padMax || Infinity);
  return {
    padLo: Math.min(expLerp(T.padLo, k), padHi * 0.8), padHi,
    lfoHz: cycles * bpm / 240,
    bassCut: expLerp(T.bassCut, k),
    bassIndex: T.bassIndex[0] + (T.bassIndex[1] - T.bassIndex[0]) * k,
    bassDist: clamp((tone.dist ?? 0.35) + T.bassDrive[0] + (T.bassDrive[1] - T.bassDrive[0]) * k, 0, 0.9),
    arpCut: expLerp(T.arpCut, k),
    pump: MUSIC.PUMP[0] + (MUSIC.PUMP[1] - MUSIC.PUMP[0]) * clamp(drive, 0, 1),
  };
}

// --- Under a scene ----------------------------------------------------------------
// While a cutscene is up the suite is down to its drone and pad: parts is what
// of a track's notes still plays (the drone is the sequencer's own), and fade
// the time constant, in seconds, of the rest going (so about a second).
export const UNDER = { parts: ['pad'], fade: 0.3 };
export const underScene = (notes) => notes.filter((n) => UNDER.parts.includes(n.part));

// --- The sequencer ----------------------------------------------------------------
const PHASES = ['phase', 'walkerdown', 'relay', 'hoodopen'];   // what starts a boss's second phase: the warden's and rival's, the walker's, the hall's, the engine's
const STREET = 'X.........x.....';                            // the run in the dark: the kick, half as often again
const HEART = 'X..x....X..x....';                             // the lead-in: a heartbeat

// update(now, frame, emit) is called every frame. frame: { running (false
// when paused or on a card), suite, track ('path', 'mid', 'boss', 'climb',
// 'door', or 'drone' for none), chase (stage 4's way out: the fight's track at
// its busiest), dark (the path run with the power out), show (a cutscene is
// up), drive (the speed multiplier, as main.js works it out), train (rails():
// where the train is heard from, or null) }. emit(note) is
// handed each note as it is scheduled, with t (when) and d (how long) in
// seconds, and these besides: 'drone' (n: its pitch, tense), 'pump' (v: how
// far the pad and bass drop, tau), 'bus' (v: the track's level, tau; to 0
// when the power goes), 'band' (v, tau: everything but the pad and drone, to
// 0 under a scene) and 'fader' (v, tau). consume(events) takes the
// simulation's events.
//
// While there is a train its wheels are handed over too, as 'joint' (v: how
// hard): no instrument's, but sfx.js's. They are stepped with the notes, so
// the two cannot come apart, and go on where the notes do not: under a scene,
// in a fight's lead-in, and through the rest after a boss, when the tune
// comes back on their next beat, and they slow down with the train.
//
// Under a scene the track that was playing goes on as its pad and the drone
// only, and does not change, whatever the moment wants. As the scene ends
// what is wanted comes in afresh on the next beat: a fight's track with its
// lead-in, a path's from the top. So the build-up into a fight begins as a
// scene at its gate ends, not at the gate. A scene in the middle of a track
// that is still wanted after it lets the track back in from the top of its
// loop, with no second lead-in.
// setIntensity(x): the mech's locks, 0..1 (intensity()); a fight's floor is
// added here. state: what music.js sets the sound by each frame.
export function createScore() {
  let suiteName = 'meridian';
  let track = null;            // the one playing, or the one a pause interrupted
  let playing = false;
  let bar = 0, step = 0, next = 0;      // the next sixteenth to schedule, and when it falls
  let fromTop = true;          // after a result the piece starts again; after a pause it carries on
  let leadFrom = 0;            // the tempo a lead-in ramps from: the last track's
  let drive = 0, level = 0, input = 0, holdUntil = 0, phase2 = false;
  let rest = 0;                // seconds of drone still to go after the boss falls
  let dark = false, back = -1; // the path is being run in the dark; and since, how many bars the track has built for, or -1
  let under = false;           // a scene is up: the drone and pad only
  let heldFrom = null;         // the track that was playing in full when the scene came up, if any
  let last = null;
  let train = null, rolling = false;   // where the train is heard from; and its wheels are going on through a rest
  const state = { level: 0, drive: 0, bpm: 132, suite: suiteName, tone: MERIDIAN.tone, mode: 'idle', playing: false, phase2: false, under: false, track: null, bar: 0 };

  // A lead-in ramps the tempo from the last track's to this one's.
  function stepTime() {
    if (bar < 0 && leadFrom) {
      const k = ((bar - track.first) * 16 + step) / (-track.first * 16);
      return 15 / (leadFrom + (track.bpm - leadFrom) * k);
    }
    return track.step;
  }
  function advance(k = 1) {            // k: how fast, of its own tempo (the train slowing down)
    next += stepTime() / k;
    if (++step === 16) { step = 0; bar++; }
  }
  function cue(tr, at, emit) {
    leadFrom = track ? track.bpm : 0;
    track = tr;
    bar = tr.first; step = 0; next = at; back = -1;
    fromTop = false;
    emit({ part: 'bus', t: at, v: 1, tau: 0.004 });
    emit({ part: 'band', t: at, v: under ? 0 : 1, tau: 0.004 });
  }
  const droneTo = (emit, t, n, tense) => emit({ part: 'drone', t, n: n - 12, tense });

  // The wheels on this sixteenth, if there is a train.
  function joint(t, hand, k = 1) {
    const v = W[JOINTS[step]];
    if (train && v) hand({ part: 'joint', bar, t, d: stepTime() / k, v });
  }

  function playStep(t, hand) {
    const tr = track, i = step, dur = stepTime();
    const emit = (n) => hand({ bar, ...n });         // which bar each is in, for the check
    const send = (n) => emit({ ...n, t: t + n.at * dur, d: n.len * dur });
    const street = () => { const v = W[STREET[i]]; if (v) emit({ part: 'street', t, d: dur, v }); };
    joint(t, hand);
    // Under a scene: the pad through the track's chords, and the drone. No
    // pump, with no kick to pump to.
    if (under) {
      const b = Math.max(0, bar);
      for (const n of underScene(notesAt(tr, b, i, { drive, level, phase2 }))) send(n);
      if (i === 0) droneTo(emit, t, tr.chords[mod(b, 8)].root, tr.kind === 'fight');
      return;
    }
    if (tr.kind === 'path' && dark) {
      street();
      if (i === 0) droneTo(emit, t, tr.chords[0].root, false);
      return;
    }
    // The beat pushes the pad and bass down.
    if (i % 4 === 0 && back !== 0) emit({ part: 'pump', t, v: toneOf(level, drive).pump, tau: dur * 0.8 });

    // The power is just back: from the top of the next bar the bass and the
    // arpeggio, then a roll on the snare into all of it.
    if (tr.kind === 'path' && back >= 0) {
      if (i === 0) back++;
      if (back === 0) { street(); return; }
      if (back === 1 && i === 0) emit({ part: 'bus', t: t - 0.02, v: 1, tau: 0.004 });
      if (back > 2) back = -1;
      else {
        const k = back - 1 + i / 16, ch = tr.chords[mod(bar, 8)], odd = i % 2 === 1;
        if (W[PATH.beat.kick[0][0][i]]) emit({ part: 'kick', t, d: dur, v: 1 });
        if (back === 2) { const v = (0.15 + i * 0.05) * (i < 8 ? 1 - i % 2 : 1); if (v > 0) emit({ part: 'snare', t, d: dur, v }); }
        emit({ part: 'bass', t, d: dur * 0.95, v: odd ? 0.5 * k : 0.6 + 0.2 * k, n: ch.root + (i % 4 === 2 ? 12 : 0) });
        emit({ part: 'arp', t, d: dur * 1.6, v: 0.5 * k, n: [ch.tones[tr.arp.order[mod(bar * 16 + i, tr.arp.order.length)]] + 12 * tr.arp.oct] });
        if (i === 0) droneTo(emit, t, ch.root, false);
        // ...which starts a block of eight bars of its own, so it comes in with a crash.
        if (back === 2 && i === 15) bar = Math.ceil((bar + 1) / 8) * 8 - 1;
        return;
      }
    }

    // A fight's lead-in: a heartbeat, the bass pulsing, the snare building in its last bar.
    if (bar < 0) {
      const ch = tr.chords[0];
      if (i === 0 && bar === tr.first) droneTo(emit, t, ch.root, true);
      if (W[HEART[i]]) emit({ part: 'kick', t, d: dur, v: W[HEART[i]] });
      if (bar === -1 && i >= 8) emit({ part: 'snare', t, d: dur, v: 0.2 + (i - 8) * 0.08 });
      if (i % 4 === 0) emit({ part: 'bass', t, d: dur * 3, v: 0.5, n: ch.root + 12 });
      return;
    }
    // ...and the drop.
    if (bar === 0 && i === 0 && tr.first < 0) {
      emit({ part: 'boom', t, d: 1.2, v: 1 });
      emit({ part: 'crash', t, d: 1.4, v: 1 });
    }
    for (const n of notesAt(tr, bar, i, { drive, level, phase2 })) send(n);
    if (i === 0) droneTo(emit, t, tr.chords[mod(bar, 8)].root, tr.kind === 'fight');
  }

  function update(now, f, emit) {
    const dt = last === null ? 0 : Math.max(0, now - last);
    last = now;
    const running = !!f.running;
    train = f.train || null;
    // Not over while the engine's wreck still slows: the tune would come back
    // for a bar, and take the wheels up to its tempo, before it is stopped.
    if (running && rest > 0) rest = Math.max(train && train.roll < 1 ? 0.01 : 0, rest - dt);
    if (f.suite && SUITES[f.suite]) suiteName = f.suite;
    const tr = trackOf(suiteName, f.track || 'path');
    const fight = !!tr && tr.kind === 'fight';

    let want = clamp(((f.drive ?? 1) - CFG.THROTTLE_MIN) / (CFG.THROTTLE_MAX - CFG.THROTTLE_MIN), 0, 1.5);
    if (fight) want = f.chase ? 1.5 : Math.min(1, want * 0.6 + (phase2 ? MUSIC.ARENA_PHASE_2 : 0));
    const time = fight ? MUSIC.ARENA_DRIVE_TIME : want > drive ? MUSIC.DRIVE_RISE : MUSIC.DRIVE_FALL;
    if (dt > 0) drive += (want - drive) * (1 - Math.exp(-dt / time));

    // Intensity: over the fight's floor; it holds a bar at its height before it falls.
    const F = MUSIC.FLOORS;
    const floor = !tr || f.dark ? 0 : f.chase ? F.chase : tr.role === 'boss' ? (phase2 ? F.phase2 : F.boss) : tr.role === 'mid' ? F.mid : F.path;
    const aim = f.dark ? 0 : floor + (1 - floor) * input;
    if (aim >= level) { if (dt > 0) level += (aim - level) * (1 - Math.exp(-dt / MUSIC.INTENSITY_RISE)); holdUntil = now + 16 * (track || tr || { step: 15 / 132 }).step; }
    else if (now >= holdUntil && dt > 0) level += (aim - level) * (1 - Math.exp(-dt / MUSIC.INTENSITY_FALL));

    // A scene coming up, or going. What was playing in full is kept, so that
    // the end of the scene knows whether a new track is wanted.
    const show = !!f.show;
    let ended = false;
    if (show !== under) {
      under = show;
      if (show) {
        heldFrom = playing && track && bar >= 0 ? track : null;
        if (playing) emit({ part: 'band', t: now, v: 0, tau: UNDER.fade });
      } else ended = true;
    }

    const playingTrack = track || tr;
    const heard = under && track ? track : tr;     // under a scene, the one held
    Object.assign(state, {
      level, drive, phase2, suite: suiteName, under,
      bpm: playingTrack ? playingTrack.bpm : 132,
      tone: playingTrack ? playingTrack.tone : SUITES[suiteName].tone,
      mode: !running ? 'idle' : (heard && heard.kind === 'fight') || f.dark ? 'tense' : 'path',
    });

    if (!running || rest > 0 || !tr) {
      if (playing) {
        playing = false;
        emit({ part: 'fader', t: now, v: 0, tau: MUSIC.FADE });
        if (rest > 0 || !tr) droneTo(emit, now, (playingTrack || trackOf(suiteName, 'path')).chords[0].root, false);
      }
      state.playing = false;
      // Through a rest the train rolls on, and its wheels with it.
      rolling = running && rest > 0 && !!train && !!track;
      if (rolling) {
        const k = clamp(train.roll ?? 1, 0.2, 1);
        while (next < now) advance(k);
        while (next < now + MUSIC.AHEAD) { joint(next, emit, k); advance(k); }
      }
      return;
    }
    if (!!f.dark !== dark) {
      dark = !!f.dark;
      back = dark ? -1 : 0;
      // It stops dead, with the notes already handed over.
      if (dark) emit({ part: 'bus', t: now, v: 0, tau: 0.025 });
    }
    const nextBeat = () => Math.max(now + 0.03, next + mod(4 - step % 4, 4) * stepTime());
    if (!playing) {
      playing = true;
      emit({ part: 'fader', t: now, v: 1, tau: 0.02 });
      if (fromTop || !track || (track !== tr && !under)) cue(tr, rolling ? nextBeat() : now + 0.08, emit);
      else {                                           // from the top of the bar it stopped in
        step = 0; next = now + 0.08;
        emit({ part: 'band', t: now, v: under ? 0 : 1, tau: 0.004 });
      }
    } else if (ended) {
      // Out of a scene: the same track goes on from the top of its loop, and
      // anything else comes in afresh (a fight's with its lead-in).
      // (A fight's from bar 8, which is its bar 0 with a crash but no drop.)
      if (tr === heldFrom && track === tr) {
        const at = nextBeat();
        bar = tr.first < 0 ? 8 : 0; step = 0; next = at;
        emit({ part: 'band', t: at, v: 1, tau: 0.004 });
      } else cue(tr, nextBeat(), emit);
    } else if (track !== tr && !under) {
      cue(tr, nextBeat(), emit);    // on the old track's next beat
    }
    if (ended) heldFrom = null;
    rolling = false;

    // If frames were missed, skip what should have sounded and stay on the beat.
    while (next < now) advance();
    while (next < now + MUSIC.AHEAD) { playStep(next, emit); advance(); }
    Object.assign(state, { playing: true, track: track.name, bar });
  }

  function consume(events) {
    for (const e of events) {
      if (e.type === 'arena' || e.type === 'hold') phase2 = false;
      else if (PHASES.includes(e.type)) phase2 = true;
      // A mid-boss down: a bar of the drone, then the path again from the top.
      else if (e.type === 'bossdown' && e.held) { rest = 16 * (track ? track.step : 15 / 132); fromTop = true; }
      // The hall's fight ends with the way out still to go: the tune goes on.
      else if (e.type === 'bossdown' && e.kind !== 'hall') { rest = MUSIC.REST; fromTop = true; }
      // ...until the mech is out in the light, where there is only the drone; and the engine's fly-off.
      else if (e.type === 'daylight' || e.type === 'flyoff') { rest = 1e9; fromTop = true; }
      else if (e.type === 'dead' || e.type === 'clear') { rest = 0; fromTop = true; phase2 = false; }
    }
  }

  return {
    update, consume, state,
    setIntensity(x) { input = clamp(Number(x) || 0, 0, 1); },
  };
}

// --- What the game wants --------------------------------------------------------
// The mech's locks, 0..1, out of as many as its emitters take: what
// setIntensity is given. With the power out none gather.
export function intensity(sim) {
  const p = sim.player;
  if (!p || !p.power || !(p.laserMax > 0)) return 0;
  return clamp(p.locks.length / p.laserMax, 0, 1);
}
// Which suite and track the moment wants. A fight on the path is the
// stage's mid-boss, unless it names a track of its own (`cue`: the hangar
// door's); an arena's is its `cue` (a boss, unless it says mid);
// stage 4's way out is its fight's track, at its busiest; a section of the
// path may name a track of its own (`cue`: 'climb', 'door', 'drone').
export function scene(sim, stage) {
  const arena = sim.mode === 'arena', chase = !!(sim.outside && stage.out && sim.player.s < stage.out.mouth);
  const suite = (arena || chase ? stage.arena.music : stage.music) || stage.music || 'meridian';
  let track = 'path';
  if (sim.mode === 'held') track = (sim.hold && sim.hold.cue) || 'mid';
  else if (arena && sim.boss) track = stage.arena.cue || 'boss';
  else if (chase) track = 'boss';
  else {
    let sec = null;
    for (const q of stage.sections || []) if (q.from <= sim.player.s) sec = q;
    if (sec && sec.cue) track = sec.cue;
  }
  return { suite, track, chase, dark: sim.mode === 'path' && !!sim.blackout, train: rails(sim, stage) };
}
// Where stage 5's train is heard from: null with none to hear, or { near
// (0..1, how loud: 1 with an ear to the rail, 0 at FAR), pan (-1..1, which
// side of the mech, by the way it faces), roll (0..1, its speed) }. It is one
// long thing, heard from the nearest of its wheels: on the path from its last
// car, as far short of its place as it is drawn (stage.lag), to its first; in
// the storm its cars, as far back as they have dropped once let go, and the
// engine, until the wreck has come to a stop.
const HEARD = { HALF: 60, FAR: 400, PAN: 0.6, WIDE: 20 };     // units: where it is half as loud, and gone; most to one side, and how near is all round
export function rails(sim, stage) {
  const p = sim.player, arena = sim.mode === 'arena' && stage.arena;
  const cars = (arena ? arena.train : stage.cars) || [];
  if (!p || !cars.length) return null;
  const last = cars.reduce((m, c) => Math.min(m, c.s0), Infinity), first = cars.reduce((m, c) => Math.max(m, c.s1), -Infinity);
  const engine = arena && [sim.boss, sim.leaving].find((b) => b && b.kind === 'loco');
  const back = engine ? engine.shed : !arena && stage.lag ? stage.lag(p.s) : 0;
  const spans = [[last - back, first - back]], roll = engine ? engine.sand : 1;
  if (engine) spans.push([engine.hull.s - CFG.LOCO_HULL[0], engine.hull.s + CFG.LOCO_HULL[0]]);
  if (roll <= 0) return null;
  const x = (engine ? engine.hull.x : 0) - p.x, up = Math.max(0, p.y - (arena ? arena.floorY : -(stage.tubeHH(p.s) + 1.5)));
  const across = Math.sign(x) * Math.max(0, Math.abs(x) - cars[0].hx);
  let d = Infinity, along = 0;
  for (const [a, b] of spans) {
    const ds = clamp(p.s, a, b) - p.s, l = Math.hypot(ds, across, up);
    if (l < d) { d = l; along = ds; }
  }
  if (d >= HEARD.FAR) return null;
  const fall = (l) => 1 / (1 + l / HEARD.HALF), end = fall(HEARD.FAR), f = p.face || { s: 1, x: 0 };
  return {
    near: roll * (fall(d) - end) / (1 - end),
    pan: clamp((f.s * across - f.x * along) / Math.max(d, HEARD.WIDE), -1, 1) * HEARD.PAN,
    roll,
  };
}
