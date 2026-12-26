// music.js — the music's sound, on Tone.js: the instruments (the chords,
// leads and drums are voices.js's, note by note on plain Web Audio), their
// effects and the mix, built once from the settings in score.js (RIG), and
// played from what score.js's sequencer hands over each frame. The notes, and
// when the music changes, are all score.js's; this file only makes them sound. It is
// given Tone (audio.js loads it) and the gain it plays into, and nothing
// else in the game knows Tone is there. Browser only.
//
// What sounds, and how it is wired:
//   pad (supersaw) → grit → low-pass (an LFO swinging it) → chorus ── pump → bus
//   bass (FM) → distortion → low-pass ─┬ pump → band → bus
//   sub (sine) → saturation ───────────┘
//   kick, snare, hats, ride, crash, boom, arp lead, tune, stabs ────── band → bus
//   bus (cut dead when the power goes) → mix → warmth → glue → limiter → duck → fader → level → out
//   the kick left in the dark → mix;  the drone → level
//   sends: one reverb and one delay, in time with the tempo, back into the bus
// The pump is the sidechain sound: on every beat the pad and bass drop and
// come back. The duck is the music pushed down for sounds that must be heard.
// The band is everything but the pad and the drone: under a cutscene it fades
// out (score.js says when), and the two carry on.

import { MUSIC } from './config.js';
import { RIG, KICK_HZ, BODY_HZ, createScore, hz, toneOf } from './score.js';
import { createVoices, createHits, createFilter, grind } from './voices.js';

// lite: a phone's share of the work: thinner pad, no chorus, a shorter reverb.
// joint(n): plays one of stage 5's wheels, which the score hands over with the
// notes. They are sfx.js's, and do not go by the music's own way out, whose
// two compressors each look 6 ms ahead: what goes through them is heard that
// much after its time. LATE is the two, and a wheel is held back by it, or it
// would be heard that much before the hat it goes with.
export const LATE = 0.012;

// Tone takes an ended note off the graph when the page is next idle. A phone
// drawing the game never is, and thousands pile up: so it is not left to wait.
const IDLE = 300;              // ms
function tidy() {
  const idle = window.requestIdleCallback;
  if (!idle || idle.hurried) return;
  window.requestIdleCallback = (fn, o) => idle.call(window, fn, { timeout: IDLE, ...o });
  window.requestIdleCallback.hurried = true;
}

export async function createMusic(Tone, out, { lite = false, joint = () => {} } = {}) {
  const MIX = MUSIC.MIX;
  const ctx = Tone.getContext();
  const score = createScore();
  const raw = ctx.rawContext;                   // the browser's own, which voices.js plays on
  const strip = ({ kind, voices, ...o }) => o;  // RIG's notes for the check are not Tone's
  // One into the next, Tone's nodes, voices.js's and the browser's own alike.
  const at = (n, way) => { while (n[way]) n = n[way]; return n; };
  const wire = (...nodes) => nodes.reduce((a, b) => { at(a, 'output').connect(at(b, 'input')); return b; });
  const filter = (o) => createFilter(raw, o);
  // A part's notes, or a drum, and what they go through: the first of the rest is what they play into.
  const chords = (part, o, ...way) => { if (way.length > 1) wire(...way); return createVoices(raw, at(way[0], 'input'), { ...RIG[part], ...o }); };
  const drum = (part, ...way) => { if (way.length > 1) wire(...way); return createHits(raw, at(way[0], 'input'), RIG[part]); };
  tidy();

  // --- The mix ------------------------------------------------------------------
  const level = new Tone.Gain(MUSIC.LEVEL).connect(out);
  const fader = new Tone.Gain(0).connect(level);
  const duck = new Tone.Gain(1).connect(fader);
  const limiter = new Tone.Limiter(-3).connect(duck);
  const glue = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.03, release: 0.25, knee: 6 }).connect(limiter);
  const mix = new Tone.Gain(1);
  // Warmth: a share of the mix through a soft clip (tanh, scaled so a quiet
  // passage goes through it unchanged), the rest dry. Only what is loud gains
  // harmonics, and the whole is no louder for it.
  const [hard, share] = MUSIC.WARMTH;
  if (share > 0) {
    const clip = new Tone.WaveShaper((x) => Math.tanh(hard * x) / hard, 4096);
    clip.oversample = lite ? 'none' : '2x';
    mix.connect(new Tone.Gain(1 - share).connect(glue));
    mix.chain(clip, new Tone.Gain(share).connect(glue));
  } else mix.connect(glue);
  const bus = new Tone.Gain(1).connect(mix);
  const band = new Tone.Gain(1).connect(bus);
  const pump = new Tone.Gain(1).connect(bus);           // the pad's
  const pumpBass = new Tone.Gain(1).connect(band);      // the bass's, moved with it
  const gain = (v, to) => new Tone.Gain(v).connect(to);

  const reverb = new Tone.Reverb({ decay: 2.5, preDelay: 0.012, wet: 1 }).connect(bus);
  const delay = new Tone.FeedbackDelay({ delayTime: 0.34, feedback: 0.3, wet: 1 });
  wire(delay, filter({ frequency: 2200 }), bus);
  const send = (from, verb = 0, echo = 0) => {
    if (verb) from.connect(gain(verb, reverb));
    if (echo) from.connect(gain(echo, delay));
    return from;
  };

  // --- The instruments ----------------------------------------------------------
  const grit = raw.createWaveShaper();
  const padFilter = filter({ frequency: 0, rolloff: -24, Q: 2.5 });       // all of its cutoff is the LFO's
  const padLfo = new Tone.LFO({ frequency: 0.3, min: 300, max: 1100 }).start();
  for (const cutoff of padFilter.cutoffs) at(padLfo, 'output').connect(cutoff);
  const chorus = lite ? [] : [new Tone.Chorus({ frequency: 0.5, delayTime: 3.5, depth: 0.35, spread: 180, wet: 0.35 }).start()];
  const pad = chords('pad', lite ? { oscillator: { ...RIG.pad.oscillator, count: 3 } } : {}, grit, padFilter, ...chorus, send(gain(MIX.pad, pump), MIX.verb.pad));

  const bass = new Tone.FMSynth(strip(RIG.bass));
  const bassDrive = raw.createWaveShaper();
  bassDrive.oversample = lite ? 'none' : '2x';
  const bassFilter = filter({ frequency: 900, rolloff: -24 });
  wire(bass, bassDrive, bassFilter, gain(MIX.bass, pumpBass));
  const sub = new Tone.Synth(strip(RIG.sub));
  sub.chain(new Tone.Chebyshev({ order: 2, wet: 0.3 }), gain(MIX.sub, pumpBass));

  // The kick is half itself and half ground down, at equal power.
  const kickIn = raw.createGain(), kickDrive = raw.createWaveShaper(), kickOut = gain(MIX.kick * Math.SQRT1_2, band);
  kickDrive.curve = grind(0.12);
  wire(kickIn, kickOut);
  const kick = drum('kick', kickIn, kickDrive, kickOut);
  const click = drum('click', filter({ type: 'highpass', frequency: 3000 }), gain(MIX.click, band));
  const street = drum('kick', gain(MIX.kick, mix));       // the kick left in the dark, around the bus
  const snare = drum('snare', filter({ type: 'bandpass', frequency: 1900, Q: 0.9 }), send(gain(MIX.snare, band), MIX.verb.snare));
  const body = drum('body', gain(MIX.body, band));
  const hats = filter({ type: 'highpass', frequency: 8000 });
  wire(hats, filter({ type: 'peaking', frequency: 10000, gain: 3, Q: 0.8 }), band);
  const hat = drum('hat', gain(MIX.hat, hats.input)), ohat = drum('ohat', gain(MIX.ohat, hats.input));
  const ride = drum('ride', filter({ type: 'highpass', frequency: 6500 }), gain(MIX.ride, band));
  const crash = drum('crash', filter({ type: 'highpass', frequency: 7000 }), send(gain(MIX.crash, band), 0.3));
  const boom = drum('boom', gain(MIX.boom, band));

  const arpFilter = filter({ frequency: 2500 });
  const arp = chords('arp', {}, arpFilter, send(gain(MIX.arp, band), MIX.verb.arp, MIX.echo.arp));
  const motif = chords('motif', {}, filter({ frequency: 3200 }), send(gain(MIX.motif, band), MIX.verb.motif, MIX.echo.motif));
  const stab = chords('stab', {}, filter({ frequency: 2600 }), send(gain(MIX.stab, band), MIX.verb.stab, MIX.echo.stab));

  // The drone: what is left when everything else stops. It plays into the
  // top, so a pause does not silence it.
  const droneFilter = filter({ frequency: 420, Q: 2 });
  const droneGain = new Tone.Gain(0).connect(level);
  wire(droneFilter, droneGain);
  const drone = RIG.drone.types.map((type, i) => ({
    o: new Tone.Oscillator({ type, frequency: hz(29) * RIG.drone.ratios[i] }).connect(droneFilter.input).start(),
    ratio: RIG.drone.ratios[i], tense: RIG.drone.tense[i],
  }));

  await reverb.ready;

  // --- Playing what the score hands over ------------------------------------------
  const pitches = (n) => [].concat(n).map(hz);
  function play(n) {
    const t = n.t;
    switch (n.part) {
      case 'kick': kick.play(t, n.v, KICK_HZ); click.play(t, n.v); break;
      case 'street': street.play(t, n.v, KICK_HZ); break;
      case 'snare': snare.play(t, n.v); body.play(t, n.v, BODY_HZ); break;
      case 'hat': ohat.choke(t); hat.play(t, n.v); break;    // a closed hat chokes the open one
      case 'ohat': ohat.play(t, n.v); break;
      case 'ride': ride.play(t, n.v); break;
      case 'crash': crash.play(t, n.v); break;
      case 'boom': boom.play(t, n.v, 30); break;
      case 'bass': bass.triggerAttackRelease(hz(n.n), n.d, t, n.v); sub.triggerAttackRelease(hz(n.n - 12), n.d, t, n.v); break;
      case 'pad': pad.play(pitches(n.n), n.d, t, n.v); break;
      case 'arp': arp.play(pitches(n.n), n.d, t, n.v); break;
      case 'motif': motif.play(pitches(n.n), n.d, t, n.v); break;
      case 'stab': stab.play(pitches(n.n), n.d, t, n.v); break;
      case 'joint': joint({ ...n, t: t + LATE }); break;
      case 'drone': for (const v of drone) v.o.frequency.setTargetAtTime(hz(n.n) * (n.tense ? v.tense : v.ratio), t, 0.08); break;
      // Down at the beat, smoothly enough not to click, and back over about a dotted sixteenth.
      case 'pump': for (const p of [pump, pumpBass]) { p.gain.setTargetAtTime(1 - n.v, t - 0.003, 0.002); p.gain.setTargetAtTime(1, t + 0.012, n.tau); } break;
      case 'bus': bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(n.v, t, n.tau); break;
      case 'band': band.gain.cancelScheduledValues(t); band.gain.setTargetAtTime(n.v, t, n.tau); break;
      case 'fader': fader.gain.cancelScheduledValues(t); fader.gain.setTargetAtTime(n.v, t, n.tau); break;
      default: break;
    }
  }
  function safely(n) {
    try { play(n); } catch (err) { console.warn('music:', n.part, err); }
  }

  // --- Each frame ------------------------------------------------------------------
  const move = (f, hz, t, tau) => { for (const c of f.cutoffs) c.setTargetAtTime(hz, t, tau); };
  let suite = null, bpm = 0, dist = -1, sound = null;
  function update(frame) {
    score.update(ctx.currentTime, frame, safely);
    const s = score.state, t = ctx.currentTime;
    droneGain.gain.setTargetAtTime(s.mode === 'idle' ? MIX.droneIdle : s.mode === 'tense' ? MIX.droneArena : MIX.drone, t, 0.6);
    move(droneFilter, s.mode === 'tense' ? 700 : 300 + (frame.drive || 1) * 160, t, 0.5);

    // A new track's sound: its reverb, its pad's grit, its stabs' envelope.
    if (s.tone !== sound) {
      sound = s.tone;
      const decay = lite ? Math.min(2, sound.reverb || 2.5) : sound.reverb || 2.5;
      if (reverb.decay !== decay) reverb.decay = decay;
      grit.curve = grind(sound.grit);
      Object.assign(stab.envelope, { attack: sound.stabAttack ?? RIG.stab.envelope.attack, release: sound.stabRelease ?? RIG.stab.envelope.release });
    }
    if (s.suite !== suite || s.bpm !== bpm) {
      suite = s.suite; bpm = s.bpm;
      delay.delayTime.setTargetAtTime(0.75 * 60 / bpm, t, 0.05);       // a dotted eighth
    }
    // Intensity and drive: the filters open, the bass bites.
    const k = toneOf(s.level, s.drive, s.tone, s.bpm);
    padLfo.min = k.padLo;
    padLfo.max = k.padHi;
    padLfo.frequency.setTargetAtTime(k.lfoHz, t, 0.5);
    move(bassFilter, k.bassCut, t, 0.1);
    bass.modulationIndex.setTargetAtTime(k.bassIndex, t, 0.1);
    move(arpFilter, k.arpCut, t, 0.1);
    if (Math.abs(k.bassDist - dist) > 0.02) { dist = k.bassDist; bassDrive.curve = grind(dist); }
  }

  // Sounds the player must not miss push the music down: a light push never
  // cuts a deeper one short.
  let duckTo = 1, duckUntil = 0;
  function consume(events) {
    score.consume(events);
    const t = ctx.currentTime;
    for (const e of events) {
      const d = MUSIC.DUCK[e.type];
      if (!d) continue;
      duckTo = t < duckUntil ? Math.min(duckTo, d[0]) : d[0];
      duckUntil = Math.max(duckUntil, t + d[1]);
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(duckTo, t, 0.015);
      duck.gain.setTargetAtTime(1, duckUntil, 0.15);
    }
  }

  return {
    update, consume,
    setIntensity: score.setIntensity,
    get state() { return score.state; },
  };
}
