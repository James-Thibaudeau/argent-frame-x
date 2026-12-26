// audio.js — sound, all synthesised: the context and the master everything
// plays into, and the story's lines (Helm's voice, and the radio's click).
// What each event of the game sounds like, and the sounds that last (the fire
// on the way out, the storm's wind), are sfx.js, which plays into the master
// here. Starts on the first key press (browsers require that), and is silent
// while the page is hidden. The music is music.js, on Tone.js, which is
// fetched then too: until it has come, and for good if it cannot be had,
// there is no music and every sound plays. It goes through a gain of its own
// on the way to the master, which sfx.js turns down for a moment under the
// biggest sounds. Stage 5's wheels are sfx.js's sound on the music's time: its
// score hands them over with the notes, and with no music a score of their
// own does, here.

import { CFG, SOUND } from './config.js';
import { createMusic } from './music.js';
import { createScore } from './score.js';
import { createSfx } from './sfx.js';

// The master everything plays into, and the limiter after it. A browser's
// limiter (a DynamicsCompressorNode) raises everything by a fixed gain of its
// own, worked out from its settings as the Web Audio spec says: the trim takes
// that back off, so what stays under the limit comes out as loud as before.
// The jukebox builds the same, so its meter reads what the game plays.
export function createMaster(ctx, to = ctx.destination) {
  const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor(), trim = ctx.createGain();
  master.gain.value = SOUND.MASTER;
  limiter.threshold.value = SOUND.LIMIT;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = SOUND.LIMIT_RELEASE;
  const fullScale = SOUND.LIMIT - SOUND.LIMIT / 20;    // dB out of the curve for a full-scale input
  trim.gain.value = 10 ** (0.6 * fullScale / 20);
  master.connect(limiter).connect(trim).connect(to);
  return master;
}

// The story's lines. Helm's voice (a line with `machine` set, headed ???? or
// HELM): a low struck tone, a little flat as it dies, with a partial a few
// hertz from its twin so that it beats slowly, and a glint on top that goes
// first. Fixed in pitch, length and shape, and in no suite's key, so that it
// is the same in stage 1 as in stage 6 and the voice is known before it is
// named. Each partial: [wave, hz at the strike, hz at the end, peak gain,
// seconds to die away].
export const HELM = {
  dur: 1.15,
  partials: [
    ['triangle', 79.9, 78.6, 0.2, 1.15],     // the body: between D#2 and E2, sagging
    ['sine', 226.1, 222.4, 0.06, 1.05],      // 2.83 times it, and its twin 2.3 Hz up: the beat
    ['sine', 228.4, 224.7, 0.06, 1.05],
    ['sine', 431.5, 424.5, 0.025, 0.4],      // the glint, 5.4 times it
  ],
  attack: 0.008,
};
// A radio line beginning (not Helm's, and not in a scene): a click and a
// short chirp, far under everything else.
export const RADIO = { click: [0.012, 0.03, 3200], chirp: ['triangle', 1900, 2300, 0.045, 0.012], second: 0.07 };

// Helm's voice, played into `out` on `ctx` (the jukebox plays it too).
export function helmVoice(ctx, out) {
  const t = ctx.currentTime + 0.01;
  for (const [type, f0, f1, peak, dur] of HELM.partials) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + HELM.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }
}
// The radio's click, made of its own few milliseconds of noise.
export function radioClick(ctx, out) {
  const t = ctx.currentTime + 0.01, [len, gain, hz] = RADIO.click;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  for (const [at, k] of [[0, 1], [RADIO.second, 0.6]]) {
    const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf;
    flt.type = 'bandpass'; flt.frequency.value = hz; flt.Q.value = 1.2;
    g.gain.value = gain * k;
    src.connect(flt).connect(g).connect(out);
    src.start(t + at);
  }
  const [type, f0, f1, dur, peak] = RADIO.chirp, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}

const STALL = 2;     // seconds the audio's clock may stand still before it is started again

export function createAudio() {
  let ctx = null, master = null, sfx = null;
  let muted = false, music = null;
  const timer = createScore(), joint = (n) => sfx.joint(n);     // what keeps the wheels' time until there is music

  // A phone can stop the sound without the page being hidden: a call, another
  // app, an output that could not keep up. It is asked for again when that is
  // said (`statechange`), and at every press.
  function wake() {
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  }
  // Or it says it is running and its clock stands still: then it is stopped
  // and started, and given as long again before that is tried once more.
  let clock = -1, moved = 0;
  function watch(now) {
    if (ctx.currentTime !== clock || ctx.state !== 'running') { clock = ctx.currentTime; moved = now; return; }
    if (now - moved < STALL * 1000) return;
    moved = now;
    ctx.suspend().then(wake, wake);
  }

  function start() {
    if (ctx) { wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = createMaster(ctx);
    if (muted) master.gain.value = 0;

    const lite = window.matchMedia('(pointer: coarse)').matches, band = ctx.createGain();
    band.connect(master);
    sfx = createSfx(ctx, master, { music: band, lite });

    // Tone plays on this same context, into the same master, so mute and
    // the hidden page hold for the music as for everything else. It comes
    // with a context of its own, running beside this one: `true` closes it.
    window.TONE_SILENCE_LOGGING = true;
    import('tone')
      .then((Tone) => { Tone.setContext(ctx, true); return createMusic(Tone, band, { lite, joint }); })
      .then((m) => { music = m; })
      .catch((err) => console.warn('No music: Tone.js did not load.', err));

    // No frames are drawn while the page is hidden, so nothing would ever
    // change: stop the clock, and everything carries on from there on return.
    document.addEventListener('visibilitychange', () => { clock = -1; if (document.hidden) ctx.suspend(); else wake(); });
    ctx.addEventListener('statechange', wake);
  }

  function consume(events) {
    if (!ctx) return;
    (music || timer).consume(events);
    // A line of the story beginning: Helm's voice, wherever it speaks; a
    // click for one on the radio; nothing for the rest of a scene's.
    for (const e of events) if (e.type === 'line') { if (e.machine) helmVoice(ctx, master); else if (!e.scene) radioClick(ctx, master); }
    sfx.consume(events);
  }

  // Called every frame: mult is the speed multiplier, running is false when
  // paused or over; suite, track, chase and dark say what music the moment
  // wants (score.js's scene()); intensity, 0..1, is the mech's locks
  // (score.js's intensity()); fire, 0..1, how near the fire is; wind, 0..1,
  // the storm's; show, that a cutscene is up (not a pause: the music goes on
  // under it, as its drone and pad); train, where stage 5's is heard from
  // (score.js's rails()), or null.
  function update({ mult, running, suite, track, chase = false, dark = false, show = false, train = null, intensity = 0, fire = 0, wind = 0 }) {
    if (!ctx) return;
    watch(performance.now());
    if (!running) sfx.hush();
    sfx.fire(running ? fire : 0);
    sfx.wind(running ? wind : 0);
    if (running && train) sfx.wheels(train.near * (show ? 0.5 : 1), train.pan, wind);
    else sfx.wheels(0);
    const frame = { running, suite, track, chase, dark, show, train, drive: mult };
    if (music) {
      music.setIntensity(intensity);
      music.update(frame);
    } else timer.update(ctx.currentTime, frame, (n) => { if (n.part === 'joint') joint(n); });
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : SOUND.MASTER;
    return muted;
  }

  return { start, consume, update, toggleMute, get music() { return music; }, get sfx() { return sfx; } };
}
