// audio.js — sound, all synthesised: an engine tone that rises with the
// throttle, a low drone under it that turns tense in the boss's arena, and
// short sounds for shots, hits, kills, pickups, mines, damage, dash and the
// alarms. Starts on the first key press (browsers require that).

export function createAudio() {
  let ctx = null, master = null, engine = null, engineGain = null, engineFilter = null, noiseBuf = null;
  let muted = false, pad = null, padGain = null, padFilter = null;
  const after = (ms, fn) => setTimeout(fn, ms);

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(master);
    engine.start();

    // The drone: two low voices a fifth apart, slowly beating; the upper one
    // drops to a tritone in the arena.
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass'; padFilter.frequency.value = 420; padFilter.Q.value = 2;
    padGain = ctx.createGain();
    padGain.gain.value = 0;
    padFilter.connect(padGain).connect(master);
    pad = [55, 55.4, 82.4, 110.3].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      o.connect(padFilter); o.start();
      return o;
    });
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

  function consume(events) {
    if (!ctx) return;
    for (const e of events) {
      if (e.type === 'fire') {
        tone('square', 1300, 500, 0.06, 0.05);
        if (e.weapon >= 2) tone('square', 1700, 700, 0.05, 0.03);
        if (e.weapon >= 3) { tone('sawtooth', 520, 140, 0.12, 0.07); noise(0.08, 0.06, 2400, 800); }
      }
      else if (e.type === 'pickup') {
        const f = e.kind === 'power' ? [660, 880, 1320] : [523, 659, 784];
        f.forEach((hz, i) => after(i * 70, () => tone('triangle', hz, hz, 0.16, 0.16)));
        if (e.kind === 'power' && !e.spare) after(210, () => { tone('sawtooth', 220, 880, 0.35, 0.1); noise(0.3, 0.12, 800, 5000); });
      }
      else if (e.type === 'drop') tone('sine', 1500, 2200, 0.12, 0.06);
      else if (e.type === 'pickuplost') tone('sine', 500, 220, 0.2, 0.06);
      else if (e.type === 'minearm') { tone('square', 1900, 1900, 0.05, 0.1); after(110, () => tone('square', 1900, 1900, 0.05, 0.1)); after(220, () => tone('square', 2500, 2500, 0.08, 0.1)); }
      else if (e.type === 'mineburst') { noise(0.3, 0.4, 1800, 150); tone('sine', 180, 40, 0.25, 0.3); }
      else if (e.type === 'hit') noise(0.05, 0.12, 3000, 1500);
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
      else if (e.type === 'takeoff') noise(0.3, 0.2, 400, 2600);
      else if (e.type === 'boost') { noise(0.5, 0.3, 300, 4500); tone('sawtooth', 90, 260, 0.4, 0.15); }
      else if (e.type === 'efire') tone('triangle', 420, 260, 0.08, 0.05);
      // The boss's wind-ups each have their own rising note.
      else if (e.type === 'windup') tone('sawtooth', e.attack === 'volley' ? 220 : e.attack === 'cross' ? 150 : 90, e.attack === 'beam' ? 700 : 520, e.attack === 'volley' ? 0.5 : e.attack === 'cross' ? 0.8 : 1.0, 0.12);
      else if (e.type === 'beamlock') { tone('square', 1320, 1320, 0.07, 0.14); setTimeout(() => tone('square', 1320, 1320, 0.07, 0.14), 120); }
      else if (e.type === 'beam') { tone('sawtooth', 120, 60, 0.5, 0.4); noise(0.5, 0.45, 2500, 300); }
      else if (e.type === 'burst') noise(0.3, 0.3, 900, 200);
      else if (e.type === 'phase') { tone('sine', 110, 30, 0.9, 0.5); noise(0.6, 0.3, 400, 80); }
      else if (e.type === 'bossdown') { noise(1.4, 0.6, 1500, 60); tone('sine', 160, 25, 1.4, 0.5); }
      else if (e.type === 'arena') { for (let i = 0; i < 4; i++) after(i * 520, () => { tone('square', 620, 620, 0.2, 0.11); after(240, () => tone('square', 466, 466, 0.22, 0.11)); }); }
      else if (e.type === 'door') { tone('square', 660, 660, 0.18, 0.12); setTimeout(() => tone('square', 495, 495, 0.25, 0.12), 200); }
      else if (e.type === 'clear') { tone('triangle', 523, 523, 0.15, 0.2); setTimeout(() => tone('triangle', 784, 784, 0.4, 0.2), 160); }
    }
  }

  // Called every frame: mult is the throttle multiplier, running is false when
  // paused or over, tense is true in the boss's arena.
  function update(mult, running, tense) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engine.frequency.setTargetAtTime(38 + mult * 46, t, 0.08);
    engineFilter.frequency.setTargetAtTime(250 + mult * mult * 700, t, 0.08);
    engineGain.gain.setTargetAtTime(running ? 0.05 + mult * 0.04 : 0, t, 0.1);
    padGain.gain.setTargetAtTime(running ? (tense ? 0.07 : 0.045) : 0.02, t, 0.6);
    padFilter.frequency.setTargetAtTime(tense ? 700 : 300 + mult * 160, t, 0.5);
    pad[2].frequency.setTargetAtTime(tense ? 77.8 : 82.4, t, 0.3);
    pad[3].frequency.setTargetAtTime(tense ? 116.5 : 110.3, t, 0.3);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { start, consume, update, toggleMute };
}
