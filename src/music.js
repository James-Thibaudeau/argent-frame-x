// music.js — the music's sound, on Tone.js: the instruments, their effects
// and the mix, built once from the settings in score.js (RIG), and played from
// what score.js's sequencer hands over each frame. The notes, and when the
// music changes, are all score.js's; this file only makes them sound. It is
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

// lite: a phone's share of the work: thinner pad, no chorus, a shorter reverb.
// joint(n): plays one of stage 5's wheels, which the score hands over with the
// notes. They are sfx.js's, and do not go by the music's own way out, whose
// two compressors each look 6 ms ahead: what goes through them is heard that
// much after its time. LATE is the two, and a wheel is held back by it, or it
// would be heard that much before the hat it goes with.
export const LATE = 0.012;
export async function createMusic(Tone, out, { lite = false, joint = () => {} } = {}) {
  const MIX = MUSIC.MIX;
  const ctx = Tone.getContext();
  const score = createScore();
  const strip = ({ kind, voices, ...o }) => o;  // RIG's notes for the check are not Tone's
  const poly = (voice, part, o = {}) => new Tone.PolySynth({ voice, maxPolyphony: RIG[part].voices, options: { ...strip(RIG[part]), ...o } });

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
  delay.chain(new Tone.Filter(2200, 'lowpass'), bus);
  const send = (from, verb = 0, echo = 0) => {
    if (verb) from.connect(gain(verb, reverb));
    if (echo) from.connect(gain(echo, delay));
    return from;
  };

  // --- The instruments ----------------------------------------------------------
  const pad = poly(Tone.Synth, 'pad', lite ? { oscillator: { ...RIG.pad.oscillator, count: 3 } } : {});
  const grit = new Tone.Distortion({ distortion: 0, wet: 0 });
  const padFilter = new Tone.Filter({ type: 'lowpass', frequency: 900, rolloff: -24, Q: 2.5 });
  const padLfo = new Tone.LFO({ frequency: 0.3, min: 300, max: 1100 }).connect(padFilter.frequency).start();
  const padOut = send(gain(MIX.pad, pump), MIX.verb.pad);
  if (lite) pad.chain(grit, padFilter, padOut);
  else pad.chain(grit, padFilter, new Tone.Chorus({ frequency: 0.5, delayTime: 3.5, depth: 0.35, spread: 180, wet: 0.35 }).start(), padOut);

  const bass = new Tone.FMSynth(strip(RIG.bass));
  const bassDrive = new Tone.Distortion({ distortion: 0.35, oversample: '2x' });
  const bassFilter = new Tone.Filter({ type: 'lowpass', frequency: 900, rolloff: -24, Q: 1 });
  bass.chain(bassDrive, bassFilter, gain(MIX.bass, pumpBass));
  const sub = new Tone.Synth(strip(RIG.sub));
  sub.chain(new Tone.Chebyshev({ order: 2, wet: 0.3 }), gain(MIX.sub, pumpBass));

  const kick = new Tone.MembraneSynth(strip(RIG.kick));
  kick.chain(new Tone.Distortion({ distortion: 0.12, wet: 0.5 }), gain(MIX.kick, band));
  const click = new Tone.NoiseSynth(strip(RIG.click));
  click.chain(new Tone.Filter(3000, 'highpass'), gain(MIX.click, band));
  const street = new Tone.MembraneSynth(strip(RIG.kick));       // the kick left in the dark, around the bus
  street.chain(gain(MIX.kick, mix));
  const snare = new Tone.NoiseSynth(strip(RIG.snare));
  snare.chain(new Tone.Filter({ type: 'bandpass', frequency: 1900, Q: 0.9 }), send(gain(MIX.snare, band), MIX.verb.snare));
  const body = new Tone.MembraneSynth(strip(RIG.body));
  body.chain(gain(MIX.body, band));
  const hats = new Tone.Filter(8000, 'highpass');
  hats.chain(new Tone.Filter({ type: 'peaking', frequency: 10000, gain: 3, Q: 0.8 }), band);
  const hat = new Tone.NoiseSynth(strip(RIG.hat)), ohat = new Tone.NoiseSynth(strip(RIG.ohat));
  hat.chain(gain(MIX.hat, hats));
  ohat.chain(gain(MIX.ohat, hats));
  const ride = new Tone.NoiseSynth(strip(RIG.ride));
  ride.chain(new Tone.Filter(6500, 'highpass'), gain(MIX.ride, band));
  const crash = new Tone.NoiseSynth(strip(RIG.crash));
  crash.chain(new Tone.Filter(7000, 'highpass'), send(gain(MIX.crash, band), 0.3));
  const boom = new Tone.MembraneSynth(strip(RIG.boom));
  boom.chain(gain(MIX.boom, band));

  const arp = poly(Tone.MonoSynth, 'arp');
  const arpFilter = new Tone.Filter({ type: 'lowpass', frequency: 2500, rolloff: -12 });
  arp.chain(arpFilter, send(gain(MIX.arp, band), MIX.verb.arp, MIX.echo.arp));
  const motif = poly(Tone.Synth, 'motif');
  motif.chain(new Tone.Filter({ type: 'lowpass', frequency: 3200, rolloff: -12 }), send(gain(MIX.motif, band), MIX.verb.motif, MIX.echo.motif));
  const stab = poly(Tone.Synth, 'stab');
  stab.chain(new Tone.Filter({ type: 'lowpass', frequency: 2600, rolloff: -12 }), send(gain(MIX.stab, band), MIX.verb.stab, MIX.echo.stab));

  // The drone: what is left when everything else stops. It plays into the
  // top, so a pause does not silence it.
  const droneFilter = new Tone.Filter({ type: 'lowpass', frequency: 420, Q: 2 });
  const droneGain = new Tone.Gain(0).connect(level);
  droneFilter.connect(droneGain);
  const drone = RIG.drone.types.map((type, i) => ({
    o: new Tone.Oscillator({ type, frequency: hz(29) * RIG.drone.ratios[i] }).connect(droneFilter).start(),
    ratio: RIG.drone.ratios[i], tense: RIG.drone.tense[i],
  }));

  await reverb.ready;

  // --- Playing what the score hands over ------------------------------------------
  const pitches = (n) => [].concat(n).map(hz);
  function play(n) {
    const t = n.t;
    switch (n.part) {
      case 'kick': kick.triggerAttackRelease(KICK_HZ, 0.4, t, n.v); click.triggerAttackRelease(0.006, t, n.v); break;
      case 'street': street.triggerAttackRelease(KICK_HZ, 0.4, t, n.v); break;
      case 'snare': snare.triggerAttackRelease(0.17, t, n.v); body.triggerAttackRelease(BODY_HZ, 0.12, t, n.v); break;
      case 'hat': ohat.triggerRelease(t); hat.triggerAttackRelease(0.035, t, n.v); break;    // a closed hat chokes the open one
      case 'ohat': ohat.triggerAttackRelease(0.22, t, n.v); break;
      case 'ride': ride.triggerAttackRelease(0.18, t, n.v); break;
      case 'crash': crash.triggerAttackRelease(1.4, t, n.v); break;
      case 'boom': boom.triggerAttackRelease(30, 1.2, t, n.v); break;
      case 'bass': bass.triggerAttackRelease(hz(n.n), n.d, t, n.v); sub.triggerAttackRelease(hz(n.n - 12), n.d, t, n.v); break;
      case 'pad': pad.triggerAttackRelease(pitches(n.n), n.d, t, n.v); break;
      case 'arp': arp.triggerAttackRelease(pitches(n.n), n.d, t, n.v); break;
      case 'motif': motif.triggerAttackRelease(pitches(n.n), n.d, t, n.v); break;
      case 'stab': stab.triggerAttackRelease(pitches(n.n), n.d, t, n.v); break;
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
  let suite = null, bpm = 0, dist = -1, sound = null;
  function update(frame) {
    score.update(ctx.currentTime, frame, safely);
    const s = score.state, t = ctx.currentTime;
    droneGain.gain.setTargetAtTime(s.mode === 'idle' ? MIX.droneIdle : s.mode === 'tense' ? MIX.droneArena : MIX.drone, t, 0.6);
    droneFilter.frequency.setTargetAtTime(s.mode === 'tense' ? 700 : 300 + (frame.drive || 1) * 160, t, 0.5);

    // A new track's sound: its reverb, its pad's grit, its stabs' envelope.
    if (s.tone !== sound) {
      sound = s.tone;
      const decay = lite ? Math.min(2, sound.reverb || 2.5) : sound.reverb || 2.5;
      if (reverb.decay !== decay) reverb.decay = decay;
      grit.distortion = sound.grit || 0;
      grit.wet.value = sound.grit ? 1 : 0;
      stab.set({ envelope: { attack: sound.stabAttack ?? RIG.stab.envelope.attack, release: sound.stabRelease ?? RIG.stab.envelope.release } });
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
    bassFilter.frequency.setTargetAtTime(k.bassCut, t, 0.1);
    bass.modulationIndex.setTargetAtTime(k.bassIndex, t, 0.1);
    arpFilter.frequency.setTargetAtTime(k.arpCut, t, 0.1);
    if (Math.abs(k.bassDist - dist) > 0.02) { dist = k.bassDist; bassDrive.distortion = dist; }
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
