// voices.js — the music's notes one at a time, on plain Web Audio: the chords
// and leads (pad, arp, tune, stabs), and everything struck (the drums). Each
// is a few nodes, made when the note is handed over and off the graph the
// moment it ends, as every sound effect is (sfx.js). The settings are
// score.js's (RIG), and they mean what they mean to Tone.js, whose instruments
// these were: the same waves, levels and envelopes. Tone's own are not used
// because each voice is some twenty nodes that run whether it sounds or not,
// and those were most of what the music cost: in a fight a phone could not
// make the sound in time. music.js wires these to the rest of the mix. This
// file is handed the audio context, and touches nothing else of the browser.

const DYING = Math.log(200);
// A fall that takes `s` seconds, as the time constant Tone makes of it.
export const fall = (s) => Math.log(s + 1) / DYING;
const TAIL = 0.02;             // seconds a note is left on after its release

// A saw begun part of the way through its cycle: several started together in
// step would hit as one, far louder than they go on.
function saw(ctx, turn, harmonics = 2048) {
  const re = new Float32Array(harmonics), im = new Float32Array(harmonics);
  for (let n = 1; n < harmonics; n++) {
    const b = (2 / (n * Math.PI)) * (n & 1 ? 1 : -1), a = 2 * Math.PI * turn * n;
    re[n] = -b * Math.sin(a);
    im[n] = b * Math.cos(a);
  }
  return ctx.createPeriodicWave(re, im);
}

// One part's notes, played into `to`. play() takes the pitches in hertz, how
// long they are held and when they begin, in seconds, and how hard they are
// struck. `envelope` can be changed: the next note has it.
export function createVoices(ctx, to, { voices, oscillator, envelope, filter = null, filterEnvelope = null }) {
  const { count, spread } = oscillator;
  const waves = Array.from({ length: count }, (_, i) => saw(ctx, i / count));
  const bend = waves.map((_, i) => 2 ** ((count > 1 ? spread * (i / (count - 1) - 0.5) : 0) / 1200));
  const level = 10 ** ((-6 - 1.1 * count) / 20);     // each saw's, so more of them are thicker and not louder
  const env = { ...envelope };
  let ends = [];               // when each note not yet over will be

  // Up in a straight line, down to what is held, and away when let go. A note
  // let go before it is all the way up goes from where it has got to.
  function shape(p, t, off, e, lo, hi, held, k = 1) {
    const up = Math.min(1, (off - t) / e.attack);
    p.setValueAtTime(lo, t);
    p.linearRampToValueAtTime(lo + (hi - lo) * up, t + e.attack * up);
    if (up === 1) p.setTargetAtTime(held, t + e.attack, fall(e.decay) * k);
    p.setTargetAtTime(lo, off, fall(e.release) * k);
  }

  function note(hz, dur, t, v) {
    const off = t + dur, end = off + env.release + TAIL, peak = v * level;
    const amp = ctx.createGain(), made = [amp];
    shape(amp.gain, t, off, env, 0, peak, peak * env.sustain);
    let into = amp;
    if (filter) {
      // How far it opens goes by the square of its envelope, which falls
      // sooner than the envelope does: k is by how much.
      const { baseFrequency: lo, octaves, sustain } = filterEnvelope, wide = lo * 2 ** octaves - lo;
      for (let i = 0; i < -filter.rolloff / 12; i++) {
        const f = ctx.createBiquadFilter();
        f.type = filter.type;
        f.Q.value = filter.Q;
        f.frequency.automationRate = 'k-rate';       // worked out once a block, not once a sample
        shape(f.frequency, t, off, filterEnvelope, lo, lo + wide, lo + wide * sustain ** 2, 0.7);
        f.connect(into);
        into = f;
        made.push(f);
      }
    }
    waves.forEach((wave, i) => {
      const o = ctx.createOscillator();
      o.setPeriodicWave(wave);
      o.frequency.value = hz * bend[i];
      o.connect(into);
      o.start(t);
      o.stop(end);
      made.push(o);
      if (i === count - 1) o.onended = () => { for (const n of made) n.disconnect(); };
    });
    amp.connect(to);
    return end;
  }

  function play(pitches, dur, t, v = 1) {
    ends = ends.filter((end) => end > t);
    for (const hz of pitches) if (ends.length < voices) ends.push(note(hz, dur, t, v));
  }
  return { play, envelope: env };
}

// Something struck: noise (kind 'noise'), or a tone falling to its pitch from
// `octaves` times it (kind 'drum'). It dies away by itself, and a new blow
// cuts what is left of the last, as on one drum. play() takes the time, how
// hard, and the pitch in hertz a drum falls to.
let hiss = null;              // two channels of it, so it is as wide as the speakers
function noise(ctx) {
  if (hiss?.ctx === ctx) return hiss.buf;
  const buf = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  hiss = { ctx, buf };
  return buf;
}
const CUT = 0.002;            // how fast one is cut, as a time constant
export function createHits(ctx, to, { kind, oscillator, envelope, octaves, pitchDecay }) {
  let last = null;
  // What is still sounding of the last at t, let go over `s` seconds.
  function choke(t, tau = fall(envelope.release)) {
    if (!last || last.t >= t || last.end <= t) return;
    last.gain.setTargetAtTime(0, t, tau);
  }
  function play(t, v = 1, hz = 0) {
    choke(t, CUT);
    const { attack, decay } = envelope, end = t + attack + decay;
    const amp = ctx.createGain(), src = kind === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(v, t + attack);
    amp.gain.setTargetAtTime(0, t + attack, fall(decay));
    if (kind === 'noise') {
      src.buffer = noise(ctx);
      src.loop = true;
      src.start(t, Math.random() * 2.9);
    } else {
      src.type = oscillator.type;
      src.frequency.setValueAtTime(hz * octaves, t);
      src.frequency.exponentialRampToValueAtTime(hz, t + pitchDecay);
      src.start(t);
    }
    src.stop(end);
    src.onended = () => { src.disconnect(); amp.disconnect(); };
    src.connect(amp);
    amp.connect(to);
    last = { t, end, gain: amp.gain };
  }
  return { play, choke };
}

// A low-pass, high-pass or other filter that nothing but the clock moves:
// `poles` of them one after another for a steeper one. What it hands back is
// where the sound goes in and out, and the cutoffs to move.
export function createFilter(ctx, { type = 'lowpass', frequency, Q = 1, gain = 0, rolloff = -12 }) {
  const made = Array.from({ length: -rolloff / 12 }, () => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = frequency; f.Q.value = Q; f.gain.value = gain;
    f.frequency.automationRate = 'k-rate';
    return f;
  });
  made.reduce((a, b) => a.connect(b));
  return { input: made[0], output: made.at(-1), cutoffs: made.map((f) => f.frequency) };
}

// The bend of Tone.Distortion, for a WaveShaper: none at 0.
export function grind(amount) {
  if (!amount) return null;
  const c = new Float32Array(4096), k = amount * 100;
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 2 - 1;
    c[i] = Math.abs(x) < 0.001 ? 0 : ((3 + k) * x * Math.PI / 9) / (Math.PI + k * Math.abs(x));
  }
  return c;
}
