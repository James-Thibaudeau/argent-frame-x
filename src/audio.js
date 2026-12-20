// audio.js — sound, all synthesised: short sounds for shots, hits, kills,
// pickups, mines, damage, dash, the rifle's charge, the lasers, the blade, the
// mech's power going and coming back, the walker's tread and its attacks, stage
// 4's broadside, plates, relay hall and fire (whose roar is a sound that lasts,
// louder as it nears), stage 5's engine and the storm's wind (which lasts too),
// the alarms, and the story's lines (Helm's voice, and the radio's click). Starts on the first key press
// (browsers require that), and is silent while the page is hidden. The music
// is music.js, on Tone.js, which is fetched then too: until it has come, and
// for good if it cannot be had, there is no music and every sound here plays.

import { CFG, SOUND } from './config.js';
import { createMusic } from './music.js';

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

export function createAudio() {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false, music = null;
  const after = (ms, fn) => setTimeout(fn, ms);

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = createMaster(ctx);
    if (muted) master.gain.value = 0;

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Tone plays on this same context, into the same master, so mute and
    // the hidden page hold for the music as for everything else.
    window.TONE_SILENCE_LOGGING = true;
    import('tone')
      .then((Tone) => { Tone.setContext(ctx); return createMusic(Tone, master, { lite: window.matchMedia('(pointer: coarse)').matches }); })
      .then((m) => { music = m; })
      .catch((err) => console.warn('No music: Tone.js did not load.', err));

    // No frames are drawn while the page is hidden, so nothing would ever
    // change: stop the clock, and everything carries on from there on return.
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }

  function tone(type, f0, f1, dur, gain) {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, gain, f0, f1) {
    if (!ctx) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // The rifle's charge building: a note that rises for as long as a full charge
  // takes, and is cut short if the button is let go sooner.
  let rising = null;
  function chargeUp() {
    chargeEnd();
    const t = ctx.currentTime, dur = CFG.CHARGE_TIME, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(880, t + dur);
    g.gain.setValueAtTime(0.004, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.14);
    rising = { o, g };
  }
  function chargeEnd() {
    if (!rising) return;
    const t = ctx.currentTime, { o, g } = rising;
    rising = null;
    try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.02, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.04); o.stop(t + 0.06); } catch { /* it had already finished */ }
  }

  // The walker's pulse gathering: the loudest warning there is. A drone that
  // climbs two octaves for as long as it has, beating faster and faster. The
  // sweep's is the same, higher and not as loud, and so are those of its legs
  // once it is down. It is cut off when what it warns of comes, or when a leg or
  // the core is lost and it never does.
  let gathering = null;
  function gatherUp(dur, pitch, from, to) {
    gatherEnd();
    const t = ctx.currentTime, g = ctx.createGain(), beat = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), os = [];
    for (const [type, f, gain] of [['sawtooth', 55, 0.5], ['sawtooth', 55.7, 0.5], ['square', 110, 0.22], ['sine', 440, 0.3]]) {
      const o = ctx.createOscillator(), k = ctx.createGain();
      o.type = type; k.gain.value = gain;
      o.frequency.setValueAtTime(f * pitch, t); o.frequency.exponentialRampToValueAtTime(f * pitch * 4, t + dur);
      o.connect(k).connect(beat); os.push(o);
    }
    lfo.type = 'square'; lfo.frequency.setValueAtTime(2, t); lfo.frequency.exponentialRampToValueAtTime(16, t + dur);
    beat.gain.value = 0.6; depth.gain.value = 0.4; lfo.connect(depth).connect(beat.gain); os.push(lfo);
    g.gain.setValueAtTime(from, t); g.gain.exponentialRampToValueAtTime(to, t + dur);
    beat.connect(g).connect(master);
    for (const o of os) { o.start(t); o.stop(t + dur + 0.3); }
    gathering = { os, g };
  }
  function gatherEnd() {
    if (!gathering) return;
    const t = ctx.currentTime, { os, g } = gathering;
    gathering = null;
    try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.03); for (const o of os) o.stop(t + 0.2); } catch { /* it had already finished */ }
  }

  function consume(events) {
    if (!ctx) return;
    if (music) music.consume(events);
    for (const e of events) {
      // A line of the story beginning: Helm's voice, wherever it speaks; a
      // click for one on the radio; nothing for the rest of a scene's.
      if (e.type === 'line') { if (e.machine) helmVoice(ctx, master); else if (!e.scene) radioClick(ctx, master); }
      else if (e.type === 'fire') {
        tone('square', 1300, 500, 0.06, 0.05);
        if (e.weapon >= 2) tone('square', 1700, 700, 0.05, 0.03);
        if (e.weapon >= 3) { tone('sawtooth', 520, 140, 0.12, 0.07); noise(0.08, 0.06, 2400, 800); }
      }
      else if (e.type === 'charging') chargeUp();
      else if (e.type === 'chargedrop') chargeEnd();
      else if (e.type === 'charged') tone('sine', 1760, 1760, 0.14, 0.12);
      else if (e.type === 'chargefire') {
        chargeEnd();
        tone('sawtooth', 760, 90, 0.3, 0.1 + 0.12 * e.power);
        tone('sine', 170, 45, 0.32, 0.3 * e.power);
        noise(0.26, 0.18 + 0.2 * e.power, 3200, 300);
      }
      // Locks climb a scale, so how many there are can be heard; the last rings.
      else if (e.type === 'lock') { const hz = 1050 * Math.pow(2, Math.min(e.n, 8) * 2 / 12); tone('triangle', hz, hz, 0.06, 0.09); if (e.full) after(60, () => tone('triangle', hz * 1.5, hz * 1.5, 0.16, 0.09)); }
      else if (e.type === 'nolock') tone('square', 190, 150, 0.06, 0.05);
      else if (e.type === 'lasers') {
        for (let i = 0; i < Math.min(e.n, 6); i++) after(i * 28, () => tone('sawtooth', 2100 - i * 90, 320, 0.26, 0.045));
        noise(0.34, 0.2, 900, 5200);
      }
      else if (e.type === 'swing') { noise(0.17, 0.2, 1100, 5600); tone('sawtooth', 330, 990, 0.13, 0.045); }
      else if (e.type === 'pickup') {
        const f = e.kind === 'power' ? [660, 880, 1320] : [523, 659, 784];
        f.forEach((hz, i) => after(i * 70, () => tone('triangle', hz, hz, 0.16, 0.16)));
        if (e.kind === 'power' && !e.spare) after(210, () => { tone('sawtooth', 220, 880, 0.35, 0.1); noise(0.3, 0.12, 800, 5000); });
      }
      else if (e.type === 'drop') tone('sine', 1500, 2200, 0.12, 0.06);
      else if (e.type === 'pickuplost') tone('sine', 500, 220, 0.2, 0.06);
      else if (e.type === 'minearm') { tone('square', 1900, 1900, 0.05, 0.1); after(110, () => tone('square', 1900, 1900, 0.05, 0.1)); after(220, () => tone('square', 2500, 2500, 0.08, 0.1)); }
      else if (e.type === 'mineburst') { noise(0.3, 0.4, 1800, 150); tone('sine', 180, 40, 0.25, 0.3); }
      else if (e.type === 'deflect' || (e.type === 'hit' && e.weak)) { const hz = 1900 + 500 * Math.random(), big = e.heavy || e.laser; tone('triangle', hz, hz * 0.8, 0.07, big ? 0.12 : 0.035); if (big) noise(0.1, 0.14, 4200, 1500); }
      else if (e.type === 'hit') { if (e.blade) { noise(0.14, 0.34, 5200, 600); tone('square', 1040, 190, 0.13, 0.1); tone('sine', 150, 50, 0.16, 0.22); } else if (e.laser) { noise(0.1, 0.16, 4200, 900); tone('sine', 700, 180, 0.1, 0.09); } else if (e.heavy) { noise(0.16, 0.3, 2200, 300); tone('sine', 240, 70, 0.16, 0.2); } else noise(0.05, 0.12, 3000, 1500); }
      else if (e.type === 'kill' && e.beaten) { tone('square', 1320, 330, 0.3, 0.16); noise(0.3, 0.4, 5000, 500); tone('sine', 170, 45, 0.4, 0.4); }
      // A small stone of stage 6's rockfall breaking: a crack, and its pieces.
      else if (e.type === 'kill' && e.enemy === 'stone') { noise(0.22, 0.34, 1400, 90); tone('triangle', 150, 55, 0.2, 0.22); after(60, () => noise(0.3, 0.12, 2600, 400)); }
      else if (e.type === 'kill') { noise(0.35, 0.4, 1200, 120); tone('sine', 220, 50, 0.3, 0.3); }
      else if (e.type === 'hurt') { tone('sawtooth', 160, 40, 0.35, 0.4); noise(0.25, 0.35, 500, 100); }
      else if (e.type === 'shield') { tone('sine', 1400, 300, 0.3, 0.3); noise(0.2, 0.25, 4000, 900); }
      else if (e.type === 'shieldup') tone('sine', 500, 1500, 0.25, 0.12);
      // In the hangar: a part goes on, or there is not the salvage for it.
      else if (e.type === 'fitted') { [440, 660, 990].forEach((hz, i) => after(i * 60, () => tone('triangle', hz, hz, 0.14, 0.16))); after(180, () => noise(0.25, 0.14, 600, 4000)); }
      else if (e.type === 'refused') tone('square', 150, 110, 0.14, 0.1);
      else if (e.type === 'tick') tone('square', 900, 900, 0.03, 0.05);
      else if (e.type === 'dash') noise(0.2, 0.25, 600, 3500);
      else if (e.type === 'step') { noise(0.06, 0.16, 500, 120); tone('sine', 95, 50, 0.07, 0.2); }
      else if (e.type === 'land') { noise(0.22, 0.25 + 0.15 * e.hard, 700, 80); tone('sine', 120, 35, 0.25, 0.4); }
      // Down on one knee, metal along the street.
      else if (e.type === 'slide') { noise(0.5, 0.3, 4200, 1400); noise(0.3, 0.22, 700, 240); tone('sawtooth', 190, 120, 0.35, 0.04); }
      // Its systems come back one by one, each a little higher.
      else if (e.type === 'online') { const hz = { rifle: 440, lasers: 587, shield: 740 }[e.what]; tone('triangle', hz, hz, 0.09, 0.15); after(80, () => tone('triangle', hz * 1.5, hz * 1.5, 0.16, 0.14)); }
      // What was in the air, coming down.
      else if (e.type === 'fall') { tone('sawtooth', 700, 70, 0.8, 0.05); after(700, () => { noise(0.4, 0.24, 1100, 90); tone('sine', 120, 38, 0.35, 0.22); }); }
      // A lancer: the pike drawn back, the strip locked (two quick pips), the
      // thrust, one knocked aside by a cut, and one run down, or a shield.
      else if (e.type === 'lancewind') { tone('sawtooth', 170, 470, CFG.LANCER_WIND - CFG.LANCER_LOCK, 0.07); noise(0.12, 0.1, 3400, 900); }
      else if (e.type === 'lancelock') [0, 75].forEach((ms) => after(ms, () => tone('square', 1480, 1480, 0.05, 0.12)));
      else if (e.type === 'lancethrust') { noise(0.2, 0.34, 900, 6200); tone('sawtooth', 620, 140, 0.18, 0.1); }
      else if (e.type === 'reel') { tone('square', 620, 240, 0.16, 0.08); tone('triangle', 1760, 1500, 0.22, 0.07); }
      else if (e.type === 'barge') { noise(0.35, 0.42, 1500, 120); tone('sine', 130, 40, 0.3, 0.36); after(70, () => tone('square', 340, 120, 0.2, 0.07)); }
      // Wreckage: a whistle for as long as its circle is there, and the crash.
      else if (e.type === 'fallmark') { tone('sine', 2300, 420, CFG.RUN_FALL_FUSE, 0.06); tone('square', 880, 880, 0.09, 0.09); }
      else if (e.type === 'falldown') { const k = e.r / 8; noise(0.6, 0.3 + 0.25 * k, 1100, 60); tone('sine', 120, 28, 0.6, 0.3 + 0.2 * k); after(140, () => noise(0.3, 0.16, 3200, 500)); }
      else if (e.type === 'jump') { noise(0.1, 0.2, 900, 260); tone('sine', 110, 210, 0.12, 0.16); }
      else if (e.type === 'takeoff') noise(0.3, 0.2, 400, 2600);
      else if (e.type === 'boost') { noise(0.5, 0.3, 300, 4500); tone('sawtooth', 90, 260, 0.4, 0.15); }
      else if (e.type === 'efire') tone('triangle', 420, 260, 0.08, 0.05);
      // The rival's rush: a whine as it coils, the rush itself, its skid, the
      // blades meeting, and its going out through the shield.
      else if (e.type === 'windup' && e.attack === 'rush') { tone('sawtooth', 130, 1040, e.time, 0.1); tone('square', 65, 520, e.time, 0.05); }
      else if (e.type === 'rush') { noise(0.4, 0.45, 700, 6500); tone('sawtooth', 1040, 180, 0.35, 0.14); }
      else if ((e.type === 'open' && !e.parried) || e.type === 'skid') { noise(0.3, 0.2, 2600, 300); tone('sawtooth', 320, 80, 0.4, 0.07); }
      else if (e.type === 'parry') {
        noise(0.12, 0.55, 7000, 1800); tone('square', 1980, 990, 0.16, 0.18); tone('triangle', 2640, 2600, 0.6, 0.12);
        tone('triangle', 3520, 3480, 0.45, 0.06); tone('sine', 150, 45, 0.3, 0.45);
      }
      else if (e.type === 'shellpass') { tone('sine', 280, 1900, 0.5, 0.16); noise(0.7, 0.3, 900, 6000); }
      // The mech's power goes: everything winds down at once, and then nothing.
      // Fire is a dry click until it is back, in three steps up.
      else if (e.type === 'powerout') { chargeEnd(); tone('sawtooth', 520, 28, 0.9, 0.22); tone('sine', 190, 30, 0.7, 0.35); noise(0.12, 0.3, 5200, 700); }
      else if (e.type === 'powerback') { [220, 330, 660].forEach((hz, i) => after(i * 110, () => tone('triangle', hz, hz * 1.02, 0.22, 0.16))); after(220, () => noise(0.4, 0.16, 500, 4200)); }
      else if (e.type === 'dry') { noise(0.02, 0.16, 2600, 1800); after(38, () => noise(0.02, 0.09, 1700, 1200)); }
      // The walker: a foot lifted, a foot coming down (the nearer, the louder),
      // a shot turned aside by its hull, the lock moved on, a leg lost, and the
      // hull itself coming down.
      else if (e.type === 'footlift') tone('sawtooth', 46, 72, 0.6, 0.035);
      else if (e.type === 'footfall') { tone('sine', 78, 24, 0.5, 0.2 + 0.4 * e.near); noise(0.3, 0.08 + 0.26 * e.near, 340, 50); after(90, () => noise(0.12, 0.06 * e.near, 1800, 500)); }
      else if (e.type === 'relock') { tone('square', 880, 880, 0.03, 0.06); after(45, () => tone('square', 1320, 1320, 0.05, 0.06)); }
      else if (e.type === 'stagger') { gatherEnd(); tone('sawtooth', 96, 38, 0.9, 0.2); after(160, () => tone('sawtooth', 142, 52, 0.7, 0.1)); noise(0.6, 0.2, 700, 90); }
      else if (e.type === 'totter') { gatherEnd(); tone('sawtooth', 70, 190, CFG.WALKER_TOTTER, 0.16); tone('square', 48, 120, CFG.WALKER_TOTTER, 0.08); noise(0.5, 0.2, 900, 100); }
      else if (e.type === 'walkerdown') { tone('sine', 62, 20, 1.5, 0.75); noise(0.5, 0.6, 600, 45); after(120, () => noise(0.5, 0.35, 1500, 120)); after(420, () => noise(0.5, 0.2, 800, 60)); }
      // The rival's second phase: the swarm gathering, each wave leaving, their hold on
      // the mech broken; and the ship's guns, a shell called and landing.
      else if (e.type === 'windup' && e.attack === 'swarm') { for (let i = 0; i < 4; i++) after(i * e.time * 220, () => tone('triangle', 620 + i * 160, 680 + i * 170, 0.16, 0.12)); tone('sawtooth', 180, 420, e.time, 0.05); }
      else if (e.type === 'foelasers') { for (let i = 0; i < e.n; i++) after(i * 34, () => tone('sawtooth', 1300 - i * 70, 210, 0.3, 0.05)); noise(0.36, 0.22, 700, 3600); }
      else if (e.type === 'lockbreak') { tone('sine', 1900, 620, 0.16, 0.1); noise(0.12, 0.1, 5000, 1800); }
      else if (e.type === 'gunmark') tone('sine', 1500, 420, CFG.RIVAL_GUN_FUSE, 0.045);
      else if (e.type === 'gunland') { noise(0.5, 0.36, 900, 70); tone('sine', 120, 32, 0.45, 0.34); }
      // The walker's: its guns running up, the turret's whine, and the pulse; then
      // that leaving, and passing a mech that is behind something.
      // (Its missiles: an alarm that quickens, whatever else is sounding, and then the rush of them.)
      else if (e.type === 'windup' && e.attack === 'salvo') [0, 0.24, 0.44, 0.6, 0.73, 0.84, 0.93].forEach((k, i) => after(k * e.time * 1000, () => tone('square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.07, 0.09)));
      else if (e.type === 'salvo') { for (let i = 0; i < e.n; i++) after(i * 42, () => noise(0.4, 0.16, 500 + 130 * i, 4200)); tone('sawtooth', 190, 70, 0.5, 0.12); }
      else if (e.type === 'windup' && e.attack === 'sweep') gatherUp(e.time, 2, 0.08, 0.4);
      else if (e.type === 'windup' && e.attack === 'pulse') { gatherUp(e.time, 1, 0.2, 1.1); [0, 320, 640].forEach((ms) => after(ms, () => tone('square', 233, 233, 0.2, 0.12))); }
      else if (e.type === 'pulse') { gatherEnd(); tone('sine', 150, 22, 1.5, 0.7); tone('sawtooth', 880, 40, 0.9, 0.2); noise(0.5, 0.5, 5000, 120); after(160, () => noise(0.5, 0.3, 1800, 80)); }
      // Down: the armour splits and the core shows; a leg put down again as it
      // drags itself round; one raised over its mark (two pips as that stops), and
      // down; one laid beside its back, with a beat that quickens until it comes
      // across; and a mech caught by it.
      else if (e.type === 'coreopen') { noise(0.5, 0.4, 5200, 500); tone('sine', 70, 280, 0.9, 0.3); [0, 110, 220].forEach((ms, i) => after(ms + 260, () => tone('triangle', 440 * Math.pow(1.5, i), 440 * Math.pow(1.5, i), 0.3, 0.1))); }
      else if (e.type === 'drag') { noise(0.28, 0.12, 420, 60); tone('sine', 64, 30, 0.25, 0.14); }
      else if (e.type === 'windup' && e.attack === 'slam') gatherUp(e.time, 0.7, 0.08, 0.5);
      else if (e.type === 'slamlock') [0, 130].forEach((ms) => after(ms, () => tone('square', 1100, 1100, 0.09, 0.2)));
      else if (e.type === 'slam') { gatherEnd(); tone('sine', 92, 22, 0.7, 0.3 + 0.45 * e.near); noise(0.4, 0.2 + 0.35 * e.near, 700, 50); after(80, () => noise(0.25, 0.14 * e.near, 2600, 500)); }
      else if (e.type === 'windup' && e.attack === 'flail') { gatherUp(e.time, 1.5, 0.05, 0.3); tone('sawtooth', 150, 58, 0.7, 0.14); [1.4, 1, 0.68, 0.42, 0.22, 0.08].forEach((s, i) => after((e.time - s) * 1000, () => tone('square', 700 + 90 * i, 700 + 90 * i, 0.07, 0.2))); }
      else if (e.type === 'flail') { gatherEnd(); noise(0.5, 1.1, 320, 2600); tone('sawtooth', 70, 210, e.time, 0.3); tone('sine', 60, 120, e.time, 0.25); }
      else if (e.type === 'thrown') { noise(0.16, 0.4, 2600, 300); tone('square', 420, 90, 0.2, 0.12); }
      else if (e.type === 'pulsepass') { noise(0.45, 0.4, 300, 2600); tone('sine', 420, 90, 0.5, 0.16); }
      // The boss's wind-ups each have their own rising note.
      else if (e.type === 'windup') tone('sawtooth', e.attack === 'volley' ? 220 : e.attack === 'cross' ? 150 : 90, e.attack === 'beam' ? 700 : 520, e.attack === 'volley' ? 0.5 : e.attack === 'cross' ? 0.8 : 1.0, 0.12);
      else if (e.type === 'beamlock') { tone('square', 1320, 1320, 0.07, 0.14); setTimeout(() => tone('square', 1320, 1320, 0.07, 0.14), 120); }
      else if (e.type === 'beam') {
        gatherEnd();
        tone('sawtooth', 120, 60, 0.5, 0.4); noise(0.5, 0.45, 2500, 300);
        if (e.sweep) after(380, () => { tone('sawtooth', 100, 48, 0.6, 0.32); noise(0.5, 0.34, 1900, 220); });
      }
      else if (e.type === 'burst') noise(0.3, 0.3, 900, 200);
      else if (e.type === 'phase') { tone('sine', 110, 30, 0.9, 0.5); noise(0.6, 0.3, 400, 80); }
      // The walker's core: what it ran goes one after another, and then all the rest.
      else if (e.type === 'bossdown' && e.kind === 'walker') {
        gatherEnd();
        noise(0.5, 0.5, 4200, 200); tone('sine', 190, 40, 0.6, 0.45); tone('sawtooth', 420, 30, 1.5, 0.12);
        for (let i = 1; i < 9; i += 2) after(160 + i * 150, () => { noise(0.3, 0.26, 1300, 120); tone('sine', 130, 42, 0.28, 0.2); });
        after(1600, () => { noise(1.4, 0.6, 1600, 50); tone('sine', 120, 20, 1.6, 0.6); });
      }
      else if (e.type === 'bossdown' && e.held) { /* the car's own: carblows */ }
      else if (e.type === 'bossdown' && e.beaten) { after(CFG.RIVAL_REEL * 1000, () => { noise(0.9, 0.35, 400, 5000); tone('sawtooth', 110, 660, 0.8, 0.12); }); }
      else if (e.type === 'bossdown') { noise(1.4, 0.6, 1500, 60); tone('sine', 160, 25, 1.4, 0.5); }
      else if (e.type === 'arena') { for (let i = 0; i < 4; i++) after(i * 520, () => { tone('square', 620, 620, 0.2, 0.11); after(240, () => tone('square', 466, 466, 0.22, 0.11)); }); }
      // The barrage: shells whistling down for as long as the warning lasts, then landing.
      else if (e.type === 'barrage') { tone('sine', 2400, 520, CFG.BARRAGE_FUSE, 0.07); tone('square', 880, 880, 0.12, 0.1); after(160, () => tone('square', 880, 880, 0.12, 0.1)); }
      else if (e.type === 'shells') { noise(0.9, 0.5, 900, 60); tone('sine', 110, 28, 0.7, 0.45); }
      else if (e.type === 'door') { tone('square', 660, 660, 0.18, 0.12); setTimeout(() => tone('square', 495, 495, 0.25, 0.12), 200); }
      else if (e.type === 'clear') { tone('triangle', 523, 523, 0.15, 0.2); setTimeout(() => tone('triangle', 784, 784, 0.4, 0.2), 160); }
      // Stage 4. The broadside: the beams cross the tube, louder the nearer.
      else if (e.type === 'broadside') { const k = e.near ? 1 : 0.45; tone('sawtooth', 90, 38, 0.7, 0.3 * k); noise(0.6, 0.4 * k, 3000, 200); after(90, () => noise(0.4, 0.2 * k, 7000, 2500)); }
      // A plate going: torn metal, and the rush of the air behind it.
      else if (e.type === 'plate') { noise(0.8, 0.6, 1400, 70); tone('sine', 110, 30, 0.7, 0.5); after(120, () => noise(0.6, 0.3, 5000, 900)); tone('square', 260, 60, 0.5, 0.08); }
      // The relay hall: the rival down (its frame hitting the floor, and the
      // wards going out), and getting up (its thrusters winding up, the wards
      // coming back); a relay going; the fins aiming, locking, firing; the arcs.
      else if (e.type === 'acedown') { noise(0.5, 0.45, 700, 60); tone('sine', 140, 32, 0.6, 0.4); after(200, () => tone('triangle', 880, 220, 0.5, 0.1)); }
      else if (e.type === 'aceup') { tone('sawtooth', 110, 520, 0.7, 0.1); noise(0.5, 0.18, 400, 4000); after(500, () => tone('triangle', 440, 880, 0.3, 0.1)); }
      else if (e.type === 'relay') { noise(1.2, 0.7, 2200, 50); tone('sine', 90, 20, 1.3, 0.6); [0, 90, 210, 380].forEach((ms) => after(ms, () => tone('square', 1800 - ms * 2, 300, 0.12, 0.08))); }
      else if (e.type === 'finaim') tone('triangle', 1250, 1250, 0.05, 0.06);
      else if (e.type === 'finlock') [0, 90].forEach((ms) => after(ms, () => tone('square', 1660, 1660, 0.05, 0.1)));
      else if (e.type === 'finfire') { tone('sawtooth', 2400, 300, 0.14, 0.1); noise(0.12, 0.2, 6000, 2000); }
      else if (e.type === 'finland') noise(0.1, 0.12, 2600, 700);
      else if (e.type === 'arcmark') { tone('square', 140, 160, CFG.RIVAL_GUN_FUSE, 0.025); noise(CFG.RIVAL_GUN_FUSE, 0.04, 5200, 6000); }
      else if (e.type === 'arcland') { noise(0.3, 0.4, 7000, 900); tone('square', 220, 60, 0.25, 0.12); }
      // The dish: the great blade drawn back (a long ringing rise), its fan
      // locked (two pips, low), and the cut; a shot or a rush stopped by the
      // dish, a panel shaken loose (whistling for as long as its circle is
      // there) and landing; the feed arm breaking off and coming down; the
      // mount giving, the bowl's shadow, and the bowl coming down; the rival
      // going straight up, and the shield going out above.
      else if (e.type === 'windup' && e.attack === 'cut') { tone('sawtooth', 160, 640, e.time, 0.08); tone('triangle', 1320, 1980, e.time, 0.05); noise(e.time, 0.05, 2400, 7000); }
      else if (e.type === 'cutlock') [0, 110].forEach((ms) => after(ms, () => tone('square', 740, 740, 0.08, 0.16)));
      else if (e.type === 'cut') { noise(0.5, 0.6, 8000, 600); tone('sawtooth', 1500, 120, 0.4, 0.16); tone('triangle', 2960, 2900, 0.7, 0.07); tone('sine', 140, 40, 0.4, 0.3); }
      else if (e.type === 'dishshake') { tone('triangle', 430 + 60 * Math.random(), 380, 0.5, 0.08); noise(0.2, 0.18, 1600, 400); }
      else if (e.type === 'panelmark') tone('sine', 2100, 380, CFG.PANEL_FUSE, 0.05);
      else if (e.type === 'panelland') { noise(0.4, 0.34, 2600, 200); tone('square', 330, 90, 0.2, 0.1); tone('sine', 150, 45, 0.3, 0.2); }
      else if (e.type === 'armbreak') { tone('sawtooth', 240, 60, 0.9, 0.12); noise(0.5, 0.3, 3000, 400); tone('sine', 1500, 300, CFG.ARM_FUSE, 0.05); }
      else if (e.type === 'armdown') { noise(0.9, 0.55, 900, 50); tone('sine', 110, 26, 0.8, 0.5); after(150, () => noise(0.5, 0.25, 3200, 600)); }
      else if (e.type === 'mountgive') { tone('sawtooth', 80, 34, 1.2, 0.2); noise(1.0, 0.35, 500, 80); [0, 180, 420].forEach((ms) => after(ms, () => noise(0.15, 0.3, 5200, 1500))); }
      else if (e.type === 'dishmark') { tone('sine', 1300, 140, CFG.DISH_FALL, 0.07); noise(CFG.DISH_FALL, 0.12, 200, 1400); }
      else if (e.type === 'dishdown') {
        noise(2.2, 0.85, 700, 30); tone('sine', 70, 16, 2.4, 0.85); tone('sawtooth', 220, 40, 1.2, 0.12);
        for (let i = 0; i < 5; i++) after(250 + i * 220, () => noise(0.4, 0.3 - i * 0.04, 2400, 300));
      }
      else if (e.type === 'rivalgone') { tone('triangle', 1760, 220, 2.6, 0.08); noise(2.4, 0.12, 6000, 300); }
      // The far door cut open; the way out. The rival's lance at the bulkhead,
      // its cut through the slot; the fire catching the mech, and burning it.
      else if (e.type === 'dooropen' || e.type === 'slotcut') { noise(0.6, 0.4, 900, 4000); tone('sawtooth', 300, 900, 0.4, 0.08); }
      else if (e.type === 'spark') noise(0.05, 0.06, 6500, 3000);
      else if (e.type === 'lance') { tone('sawtooth', 900, 200, 0.2, 0.08); noise(0.14, 0.14, 3800, 900); }
      else if (e.type === 'caught' || e.type === 'burn') { noise(0.7, 0.6, 500, 3200); tone('sine', 90, 40, 0.5, 0.4); }
      else if (e.type === 'behind') { tone('square', 740, 740, 0.08, 0.07); after(120, () => tone('square', 990, 990, 0.08, 0.07)); }
      else if (e.type === 'turn') { tone('sawtooth', 260, 130, 0.4, 0.08); noise(0.3, 0.16, 600, 3000); }
      else if (e.type === 'away') { noise(0.9, 0.3, 300, 5000); tone('sawtooth', 120, 400, 0.8, 0.09); }
      else if (e.type === 'cruiser') {
        // Our ships' beams, then the cruiser going up, stern to bow.
        tone('sawtooth', 240, 960, 0.55, 0.06); noise(0.6, 0.14, 2600, 6000);
        after(600, () => { noise(2.8, 0.8, 800, 35); tone('sine', 52, 16, 3, 0.8); });
        for (let i = 0; i < 6; i++) after(780 + i * 230, () => noise(0.5, 0.32 - i * 0.04, 1500, 90));
      }
      // Stage 6's drop through the shield: a crackle, and a ringing fall.
      // The rival beside the mech on stage 6's climb (companion.js): its lance,
      // fire stopped on it, its roll to fly backwards, and its cut through what
      // is across the way, drawn back and then through.
      else if (e.type === 'rfire') { tone('sawtooth', 820, 240, 0.14, 0.045); noise(0.08, 0.06, 3600, 900); }
      else if (e.type === 'shrug') noise(0.05, 0.05, 5200, 2600);
      else if (e.type === 'roll') { noise(0.6, 0.18, 400, 3200); tone('sawtooth', 180, 90, 0.5, 0.05); }
      else if (e.type === 'cutwind') tone('triangle', 330, 990, e.look === 'split' ? 0.35 : 0.3, 0.06);
      // Stage 6's rockfall (rockfall.js): the stones beginning to come down, a
      // long low roar; and one flown into, breaking on the mech.
      else if (e.type === 'stonesfall') { noise(2.6, 0.28, 320, 40); tone('sine', 52, 30, 2.6, 0.3); }
      else if (e.type === 'stonebreak') { noise(0.3, 0.4, 1100, 80); tone('triangle', 120, 45, 0.25, 0.25); }
      else if (e.type === 'cleave') {
        noise(0.25, 0.45, 6000, 700); tone('square', 1100, 160, 0.22, 0.12);
        if (e.look === 'split') { tone('sine', 80, 28, 1.4, 0.5); after(180, () => noise(1.6, 0.45, 600, 60)); }
        else after(120, () => { noise(0.5, 0.25, 1800, 300); tone('triangle', 260, 140, 0.4, 0.08); });
      }
      // Stage 6's release, down the drop ship's chute: the clamps, a clank, and
      // the chute's rush, falling away.
      else if (e.type === 'launch') { tone('square', 140, 55, 0.18, 0.12); noise(0.12, 0.35, 2400, 600); after(90, () => { noise(1.4, 0.3, 900, 140); tone('sine', 70, 34, 1.2, 0.3); }); }
      // Stage 6's burn (burn.js): the heat costing a hull, a scorch and a
      // warble; and wreckage from behind, a clang and its rush going by.
      else if (e.type === 'overheat') { noise(0.6, 0.35, 3000, 400); tone('square', 880, 440, 0.3, 0.06); after(160, () => tone('square', 880, 440, 0.3, 0.06)); }
      else if (e.type === 'debrishit') { tone('triangle', 160, 50, 0.35, 0.3); noise(0.9, 0.35, 1400, 120); }
      else if (e.type === 'shieldskin') { noise(0.7, 0.4, 5200, 900); tone('triangle', 1760, 440, 1.4, 0.07); tone('sine', 220, 70, 0.9, 0.25); }
      else if (e.type === 'flagship') { noise(2.4, 0.7, 900, 40); tone('sine', 60, 18, 2.4, 0.7); after(300, () => noise(1.6, 0.4, 2600, 120)); }
      // Stage 5's engine. Its klaxon as a wing leaves the racks, and each drone
      // going; its hood (hydraulics, and a clank as it is right open); its main
      // gun aiming, locking, firing, and the shell bursting; its rake; its vents marked,
      // hissing louder, and scalding; the couplings letting go; and the end of it.
      else if (e.type === 'klaxon') [0, 520, 1040].forEach((ms) => after(ms, () => { tone('sawtooth', 280, 560, 0.42, 0.09); tone('square', 140, 280, 0.42, 0.04); }));
      else if (e.type === 'droneout') noise(0.3, 0.16, 500, 3200);
      else if (e.type === 'hoodopen') { noise(0.8, 0.2, 260, 900); tone('sawtooth', 62, 96, 0.8, 0.1); }
      else if (e.type === 'gunbare') { noise(0.14, 0.34, 2000, 400); tone('sine', 120, 70, 0.3, 0.25); }
      else if (e.type === 'gunaim') tone('triangle', 520, 560, 0.08, 0.07);
      else if (e.type === 'gunlock') [0, 110].forEach((ms) => after(ms, () => tone('square', 980, 980, 0.07, 0.12)));
      else if (e.type === 'gunfire') { noise(0.9, 0.8, 700, 45); tone('sine', 90, 20, 0.9, 0.75); after(50, () => noise(0.5, 0.3, 3200, 300)); }
      // The rake: the gun winding up as its sheet follows the mech, two low
      // blips as it stands, and the stream's roar for the whole way round.
      else if (e.type === 'rakeaim') { tone('sawtooth', 70, 300, CFG.LOCO_RAKE_AIM, 0.07); noise(CFG.LOCO_RAKE_AIM, 0.06, 400, 2400); }
      else if (e.type === 'rakelock') [0, 160].forEach((ms) => after(ms, () => tone('square', 620, 620, 0.09, 0.12)));
      else if (e.type === 'rake') { const long = 2 * Math.PI / CFG.LOCO_RAKE_TURN; noise(long, 0.55, 900, 260); tone('sawtooth', 120, 70, long, 0.12); tone('sine', 60, 40, long, 0.3); }
      else if (e.type === 'shellburst') { noise(0.5, 0.5, 1600, 80); tone('sine', 150, 34, 0.45, 0.4); tone('sawtooth', 1300, 420, 0.3, 0.04); }
      else if (e.type === 'ventmark') { noise(CFG.LOCO_VENT_WARN, 0.09, 1800, 7000); [0, 130].forEach((ms) => after(ms, () => tone('square', 1250, 1250, 0.06, 0.1))); }
      else if (e.type === 'vent') { noise(CFG.LOCO_VENT_TIME, 0.6, 6500, 1400); tone('sawtooth', 210, 80, 0.5, 0.06); }
      else if (e.type === 'uncouple') { noise(0.22, 0.5, 2200, 300); tone('square', 320, 110, 0.25, 0.12); after(240, () => { noise(0.4, 0.25, 600, 90); tone('sine', 110, 38, 0.5, 0.3); }); }
      else if (e.type === 'enginegoes') {
        for (let i = 0; i < 12; i += 2) after(i * 120, () => { noise(0.35, 0.3, 1400, 110); tone('sine', 130, 40, 0.3, 0.25); });
        after(1500, () => { noise(2.2, 0.8, 1200, 35); tone('sine', 70, 16, 2.4, 0.8); after(250, () => noise(1.4, 0.35, 3000, 150)); });
      }
      else if (e.type === 'flyoff') { noise(1.4, 0.3, 300, 4200); tone('sawtooth', 110, 420, 1.2, 0.08); }
      // Stage 5's battle car, fought on the path. The alarm as the mech turns
      // to face it; a port's guns whining round to aim; a rack's tubes ticking
      // as its salvo is aimed (the salvo is the walker's sound); a ram's plate
      // marked, the bang of its punch, the crash of it landing, the hiss of it
      // going back; a weapon going up; and its magazines, one after another.
      else if (e.type === 'hold') [0, 420, 840].forEach((ms) => after(ms, () => { tone('square', 740, 740, 0.18, 0.1); after(200, () => tone('square', 554, 554, 0.18, 0.1)); }));
      else if (e.type === 'caraim') tone('sawtooth', 140, 300, CFG.CAR_VOLLEY_AIM, 0.06);
      else if (e.type === 'rackaim') [0, 0.3, 0.55, 0.75, 0.9].forEach((k, i) => after(k * CFG.CAR_SALVO_AIM * 1000, () => tone('square', i % 2 ? 1180 : 940, i % 2 ? 1180 : 940, 0.06, 0.08)));
      else if (e.type === 'rammark') { tone('sawtooth', 70, 210, CFG.CAR_RAM_WARN, 0.09); [0, 0.4, 0.7, 0.9].forEach((k) => after(k * CFG.CAR_RAM_WARN * 1000, () => tone('square', 660, 660, 0.07, 0.1))); }
      else if (e.type === 'ram') { noise(0.25, 0.5, 900, 80); tone('sine', 110, 40, 0.3, 0.4); }
      else if (e.type === 'rammed') { noise(0.5, 0.6, 2400, 90); tone('sine', 90, 25, 0.5, 0.6); }
      else if (e.type === 'ramback') noise(0.5, 0.12, 400, 5000);
      else if (e.type === 'partdown') { noise(0.8, 0.6, 1400, 70); tone('sine', 140, 30, 0.8, 0.5); after(120, () => noise(0.4, 0.25, 3200, 300)); }
      else if (e.type === 'carblows') {
        for (let i = 0; i < 8; i += 2) after(i * 110, () => { noise(0.3, 0.3, 1500, 120); tone('sine', 140, 42, 0.28, 0.25); });
        after(900, () => { noise(1.8, 0.7, 1300, 40); tone('sine', 64, 18, 2, 0.7); });
      }
      // Stage 6's hangar door (door.js): the rival lining up and going through a
      // projector, the barrier going down and coming back, the door's guns, its
      // bar of fire, the shutter falling, and the lens.
      else if (e.type === 'lineup') { tone('sawtooth', 130, 1040, e.time, 0.1); tone('square', 65, 520, e.time, 0.05); }
      else if (e.type === 'cleave') { noise(0.3, 0.5, 2600, 500); tone('sawtooth', 1400, 200, 0.3, 0.12); }
      else if (e.type === 'projectorout') { noise(0.5, 0.45, 1800, 120); tone('triangle', 880, 110, 0.5, 0.14); }
      else if (e.type === 'projectorlit') tone('triangle', 220, 880, 0.3, 0.08);
      else if (e.type === 'barrierdown') { tone('sawtooth', 660, 70, 0.9, 0.12); noise(0.6, 0.25, 3000, 200); after(300, () => { tone('triangle', 784, 784, 0.12, 0.12); after(110, () => tone('triangle', 1175, 1175, 0.2, 0.12)); }); }
      else if (e.type === 'barrierup') tone('sawtooth', 70, 660, 0.5, 0.1);
      else if (e.type === 'batteryaim') tone('sawtooth', 160, 340, CFG.DOOR_VOLLEY_AIM, 0.06);
      else if (e.type === 'baraim') { tone('sawtooth', 90, 300, CFG.DOOR_BAR_COUNT, 0.05); [0, 0.35, 0.6, 0.8, 0.93].forEach((k) => after(k * CFG.DOOR_BAR_COUNT * 1000, () => tone('square', 880, 880, 0.06, 0.09))); }
      else if (e.type === 'barfire') { noise(CFG.DOOR_BAR_ON, 0.5, 900, 3000); tone('sawtooth', 220, 110, CFG.DOOR_BAR_ON, 0.12); }
      else if (e.type === 'fighters') [0, 150, 300].forEach((ms) => after(ms, () => noise(0.25, 0.2, 500, 3000)));
      else if (e.type === 'doorfalls') { noise(1.2, 0.6, 1500, 60); tone('sine', 120, 30, 1.2, 0.5); after(1300, () => { noise(0.8, 0.7, 2000, 70); tone('sine', 80, 25, 0.8, 0.6); }); }
      else if (e.type === 'gather' && e.door) gatherUp(e.time, 1.2, 0.1, 0.9);
      else if (e.type === 'greatlaser' && e.door) { gatherEnd(); noise(CFG.DOOR_BEAM_TIME, 0.45, 600, 2500); tone('sawtooth', 70, 60, CFG.DOOR_BEAM_TIME, 0.18); }
      else if (e.type === 'finfail') { noise(0.2, 0.3, 4000, 800); tone('triangle', 1600, 400, 0.25, 0.1); }
      else if (e.type === 'lensspent') tone('sine', 300, 40, 1.2, 0.3);
      else if (e.type === 'rivallost') { noise(0.9, 0.35, 400, 5000); tone('sawtooth', 660, 110, 0.8, 0.12); }
    }
  }

  // The fire on the way out: a roar that lasts, louder and brighter as it nears.
  let roar = null;
  function roaring(k) {
    if (!roar) {
      if (k <= 0.01) return;
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true;
      flt.type = 'lowpass'; flt.frequency.value = 300;
      g.gain.value = 0;
      src.connect(flt).connect(g).connect(master);
      src.start();
      roar = { src, flt, g };
    }
    const t = ctx.currentTime;
    roar.g.gain.setTargetAtTime(0.55 * k * k, t, 0.15);
    roar.flt.frequency.setTargetAtTime(220 + 1400 * k, t, 0.2);
    if (k <= 0.01) { try { roar.src.stop(t + 0.6); } catch { /* already */ } roar = null; }
  }

  // The storm's wind: a noise that lasts, with a slow swell in it, gone as the
  // mech comes up out of the top.
  let gale = null;
  function blowing(k) {
    if (!gale) {
      if (k <= 0.01) return;
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), swell = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true;
      flt.type = 'bandpass'; flt.frequency.value = 500; flt.Q.value = 0.7;
      lfo.frequency.value = 0.13; swell.gain.value = 260;
      lfo.connect(swell).connect(flt.frequency);
      g.gain.value = 0;
      src.connect(flt).connect(g).connect(master);
      src.start(); lfo.start();
      gale = { src, lfo, g };
    }
    const t = ctx.currentTime;
    gale.g.gain.setTargetAtTime(0.3 * k, t, 0.4);
    if (k <= 0.01) { try { gale.src.stop(t + 1.5); gale.lfo.stop(t + 1.5); } catch { /* already */ } gale = null; }
  }

  // Called every frame: mult is the speed multiplier, running is false when
  // paused or over; suite, track, chase and dark say what music the moment
  // wants (score.js's scene()); intensity, 0..1, is the mech's locks
  // (score.js's intensity()); fire, 0..1, how near the fire is; wind, 0..1,
  // the storm's; show, that a cutscene is up (not a pause: the music goes on
  // under it, as its drone and pad).
  function update({ mult, running, suite, track, chase = false, dark = false, show = false, intensity = 0, fire = 0, wind = 0 }) {
    if (!ctx) return;
    if (!running) gatherEnd();
    roaring(running ? fire : 0);
    blowing(running ? wind : 0);
    if (music) {
      music.setIntensity(intensity);
      music.update({ running, suite, track, chase, dark, show, drive: mult });
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : SOUND.MASTER;
    return muted;
  }

  return { start, consume, update, toggleMute, get music() { return music; } };
}
