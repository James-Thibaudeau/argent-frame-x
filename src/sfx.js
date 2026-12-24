// sfx.js — every sound the game makes that is not its music or the story's
// lines, synthesised on the Web Audio context it is handed (audio.js's, the
// jukebox's, or one that renders to a buffer). Nothing is a bare oscillator
// or a hiss: each sound is layers (a thump, a body, a crack, what flies off),
// driven where it should be dense, placed left or right, and sent to one of
// two rooms made here, a near one and a far one. The kit is at the top
// (layers, then instruments such as boom(), zap(), clang(), whoosh()); SOUNDS
// below says which instruments an event of the simulation's plays, and
// SAMPLES is one of every sound, for the jukebox and the check. Every part of
// a sound is scheduled on the context's clock, never with a timer.

import { CFG, MUSIC, SOUND } from './config.js';

const rnd = (a, b) => a + (b - a) * Math.random();
const vary = (v, by = 0.05) => v * (1 + rnd(-by, by));
const side = (i, by = 0.35) => (i % 2 ? by : -by);

// Shapes of loudness, as [seconds, level] points joined by exponential
// ramps: struck and dying away; swelling to its end; held; a pass (up, then
// away).
const hit = (dur, a = 0.003) => [[0, 0], [a, 1], [Math.max(a + 0.005, dur), 0]];
const swell = (dur, from = 0.12, tail = 0.07) => [[0, from], [dur, 1], [dur + tail, 0]];
const hold = (dur, a = 0.02, r = 0.15) => { const up = Math.min(a, dur * 0.25), down = Math.min(r, dur * 0.5); return [[0, 0], [up, 1], [dur - down, 1], [dur, 0]]; };
const arc = (dur, peak = 0.35) => [[0, 0.03], [Math.max(0.004, dur * peak), 1], [dur, 0]];
const span = (e) => e[e.length - 1][0];

// How a struck piece of metal rings, as [times its lowest pitch, level, share
// of its length]: a plate (armour, a hull), and a bell (what the HUD chimes).
const PLATE = [[1, 1, 1], [1.58, 0.7, 0.8], [2.24, 0.55, 0.62], [2.92, 0.4, 0.5], [4.16, 0.3, 0.36], [5.43, 0.2, 0.26]];
const TAIL = 0.05;     // seconds a source runs on past its envelope's end

// Stage 5's wheels stand back, to UNDER of their level, for every sound but
// these: the small ones there is no end of, which would keep them down for
// good, and which they are kept under by being quiet.
const SMALL = ['joint', 'fire', 'efire', 'hit', 'deflect', 'step', 'jump', 'land', 'slide', 'dash', 'takeoff', 'boost'];
const WHEELS = {
  UNDER: 0.4, HOLD: 1.5,      // ...for as long as the sound lasts, but no more seconds than this
  DULL: [700, 5000],          // what gets through of them, in hertz: from far off, and with an ear to the rail
  DUST: 0.55, LIFT: 3,        // how much of that the storm takes off; and how much louder they are in it, or its wind would cover them
  GAP: 0.06,                  // seconds between two of them, at the least: no two at once, whatever starts again
};

export function createSfx(ctx, out, { music = null, lite = false } = {}) {
  const SR = ctx.sampleRate, TOP = SR / 2 - 400;
  const hz = (f) => Math.min(TOP, Math.max(20, f));

  // --- What everything is made from ---------------------------------------
  // Noise, in four kinds, each two seconds that loop without a seam: white
  // (hiss, cracks), pink (air, bodies), brown (rumble), and crackle (sparse
  // ticks: debris, sparks, fire).
  function loop(seconds, next) {
    const n = Math.floor(SR * seconds), fade = Math.floor(SR * 0.05), raw = new Float32Array(n + fade);
    let peak = 0;
    for (let i = 0; i < raw.length; i++) { raw[i] = next(); peak = Math.max(peak, Math.abs(raw[i])); }
    const b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i]) * 0.98 / peak;
    return b;
  }
  const w = () => Math.random() * 2 - 1;
  const white = loop(2, w);
  let p0 = 0, p1 = 0, p2 = 0, br = 0, ck = 0;
  const pink = loop(2, () => { const x = w(); p0 = 0.99765 * p0 + x * 0.099046; p1 = 0.963 * p1 + x * 0.2965164; p2 = 0.57 * p2 + x * 1.0526913; return p0 + p1 + p2 + x * 0.1848; });
  const brown = loop(2, () => { br = (br + 0.02 * w()) / 1.02; return br; });
  const crackle = loop(2, () => { ck *= 0.8; if (Math.random() < 140 / SR) ck += w() * Math.random(); return ck; });

  // A room: seconds of noise dying away and growing duller as it goes, a
  // different one in each ear, after a short gap so that what is struck
  // stays sharp.
  function space(seconds, dark, gap) {
    const n = Math.floor(SR * seconds), g0 = Math.floor(SR * gap), b = ctx.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = g0; i < n; i++) { const k = (i - g0) / (n - g0); y += (w() - y) * (1 - dark * (0.35 + 0.65 * Math.sqrt(k))); d[i] = y * (1 - k) * (1 - k) * Math.exp(-4 * k); }
    }
    const conv = ctx.createConvolver(), back = ctx.createGain();
    conv.buffer = b;
    conv.connect(back).connect(dry);
    return { conv, back };
  }
  const dry = ctx.createGain();
  dry.gain.value = SOUND.SFX;
  dry.connect(out);
  const room = space(0.5, 0.55, 0.004), hall = space(lite ? 1.4 : 2.8, 0.82, 0.018);
  room.back.gain.value = SOUND.ROOM;
  hall.back.gain.value = SOUND.HALL;

  // Where a sound goes: left or right, and how much of it to each room.
  let made = 0;     // nodes made, for the check
  const node = (n) => { made++; return n; };
  const gainNode = (v = 1) => { const g = node(ctx.createGain()); g.gain.value = v; return g; };
  // A sound is taken off the bus when the last of it has ended, and not left
  // for the browser to clear away. What has ended but is still wired in costs
  // the audio thread a little every moment, and a page hard at work clears
  // nothing away for minutes: thousands of them, and the thread cannot keep
  // up, and everything breaks up. `making` is the sound being made: what of
  // it is wired to the bus, and which of its sources ends last. `live` is how
  // many strips are on the bus now.
  let live = 0, making = null;
  function strip({ g = 1, pan = 0, room: r = 0.15, hall: h = 0, to: bus = dry } = {}) {
    const inp = gainNode(g);
    let last = inp;
    if (pan && ctx.createStereoPanner) { const p = node(ctx.createStereoPanner()); p.pan.value = Math.max(-1, Math.min(1, pan)); inp.connect(p); last = p; }
    const wired = [last];
    last.connect(bus);
    for (const [k, to] of [[r, room.conv], [h, hall.conv]]) if (k) { const send = gainNode(k); last.connect(send).connect(to); wired.push(send); }
    if (making) { making.wired.push(...wired); making.strips++; live++; }
    return inp;
  }
  // A source's end, which is its sound's end if it is the last of them.
  function ends(src, at) {
    src.stop(at);
    if (making && at > making.end) { making.end = at; making.last = src; }
  }
  function whole(fn) {
    const m = making = { wired: [], strips: 0, last: null, end: 0 };
    const off = () => { for (const n of m.wired) n.disconnect(); live -= m.strips; };
    try { fn(); }
    finally {
      making = null;
      if (m.last) m.last.onended = off; else off();
    }
    return m.end;
  }

  function points(param, t, pts, k = 1, floor = 1e-4) {
    let at = -1;
    for (const [dt, v] of pts) {
      const val = Math.max(floor, v * k);
      if (at < 0) param.setValueAtTime(val, t + dt); else param.exponentialRampToValueAtTime(val, t + Math.max(dt, at + 1e-3));
      at = Math.max(dt, at + 1e-3);
    }
  }
  // A pitch: one number, [from, to] over the sound's length, or points.
  const path = (f, dur) => (typeof f === 'number' ? [[0, f]] : Array.isArray(f[0]) ? f : [[0, f[0]], [dur, f[1]]]);
  function glide(param, t, f, dur, k = 1) { points(param, t, path(f, dur).map(([dt, v]) => [dt, hz(v * k)]), 1, 20); }

  // The layers. Each takes where it plays into, when, and: f its pitch, dur
  // its length, e its shape (struck, if not said), g how loud.
  function osc(to, t, { type = 'sine', f, dur, g = 1, e = hit(dur), detune = 0 }) {
    const o = node(ctx.createOscillator()), v = gainNode(0);
    o.type = type;
    if (detune) o.detune.value = detune;
    glide(o.frequency, t, f, dur);
    points(v.gain, t, e, g);
    o.connect(v).connect(to);
    o.start(t); ends(o, t + span(e) + TAIL);
  }
  // One oscillator bending another's pitch: the sound of anything that is
  // energy and not air or metal. index is how far, in times its own pitch.
  function fm(to, t, { f, dur, g = 1, e = hit(dur), ratio = 2, index = 2 }) {
    const car = node(ctx.createOscillator()), mod = node(ctx.createOscillator()), dev = gainNode(0), v = gainNode(0);
    const way = path(f, dur), [ia, ib] = typeof index === 'number' ? [index, index] : index;
    glide(car.frequency, t, f, dur);
    glide(mod.frequency, t, f, dur, ratio);
    points(dev.gain, t, [[0, ia * way[0][1]], [dur, ib * way[way.length - 1][1]]], 1, 0.01);
    mod.connect(dev).connect(car.frequency);
    points(v.gain, t, e, g);
    car.connect(v).connect(to);
    const end = t + span(e) + TAIL;
    car.start(t); mod.start(t); ends(mod, end); ends(car, end);
  }
  function filter(to, t, type, f, q = 0.7, dur = 0) {
    const flt = node(ctx.createBiquadFilter());
    flt.type = type; flt.Q.value = q;
    glide(flt.frequency, t, f, dur);
    flt.connect(to);
    return flt;
  }
  function nz(to, t, { buf = white, type = 'bandpass', f, q = 0.7, dur, g = 1, e = hit(dur) }) {
    const src = node(ctx.createBufferSource()), v = gainNode(0);
    src.buffer = buf; src.loop = true;
    points(v.gain, t, e, g);
    src.connect(filter(v, t, type, f, q, dur));
    v.connect(to);
    src.start(t, Math.random() * 1.9); ends(src, t + span(e) + TAIL);
  }
  // Overdrive: what goes in near full scale comes out dense, as a blast is.
  const curves = new Map();
  function drive(to, amount = 3) {
    if (!curves.has(amount)) {
      const c = new Float32Array(1025), top = Math.tanh(amount);
      for (let i = 0; i < c.length; i++) c[i] = Math.tanh(amount * (i / 512 - 1)) / top;
      curves.set(amount, c);
    }
    const ws = node(ctx.createWaveShaper());
    ws.curve = curves.get(amount);
    ws.oversample = lite ? 'none' : '2x';
    ws.connect(to);
    return ws;
  }
  function ring(to, t, { f, dur, g = 1, n = 5, bend = 1 }) {
    for (let i = 0; i < Math.min(n, PLATE.length); i++) {
      const [r, lv, share] = PLATE[i], at = f * r * vary(1, 0.006);
      osc(to, t, { f: bend === 1 ? at : [at, at * bend], dur: dur * share, g: g * lv, e: hit(dur * share, 0.001) });
    }
  }

  // The music stands back for the biggest sounds, and comes up again.
  function duck(depth, secs = 0.6, at = ctx.currentTime) {
    if (!music) return;
    const g = music.gain, to = 1 - Math.min(1, depth) * SOUND.DUCK;
    g.setTargetAtTime(to, at, 0.015);
    g.setTargetAtTime(1, at + 0.12, secs / 3);
  }

  // --- The instruments ----------------------------------------------------
  // An explosion. size is 0.2 (a shot landing) to 2.6 (a ship going up): its
  // length, its depth and how much of the far room it fills go with it.
  function boom(t, { size = 0.5, g = 0.4, bright = 1, crack = 1, debris = 1, pan = 0 } = {}) {
    const dur = 0.22 + 0.8 * size, f0 = vary(150 / (0.55 + 0.55 * size), 0.08);
    const o = strip({ g: g * 0.8, pan, room: 0.15, hall: 0.1 + 0.2 * Math.min(1.6, size) }), d = drive(o, 3);
    osc(d, t, { f: [[0, f0 * 1.9], [0.03, f0], [dur, Math.max(22, f0 * 0.28)]], dur, g: 0.6, e: hit(dur * 1.15, 0.004) });
    nz(d, t, { buf: pink, type: 'lowpass', f: [[0, 6000 * bright], [dur * 0.2, 1800 * bright], [dur, 180]], q: 0.5, dur, g: 1.5, e: hit(dur, 0.005) });
    nz(d, t, { buf: brown, type: 'lowpass', f: [600, 80], dur, g: 0.6 });
    nz(o, t, { buf: pink, f: [1800 * bright, 400], q: 0.5, dur: dur * 0.7, g: 0.6 });
    if (crack) nz(o, t, { type: 'highpass', f: 1800, dur: 0.05, g: 0.45 * crack, e: hit(0.05, 0.001) });
    if (debris) nz(o, t + 0.05, { buf: crackle, f: [2800, 600], q: 0.5, dur: dur * 1.6, g: 0.5 * debris, e: [[0, 0], [0.05, 1], [dur * 1.6, 0]] });
    if (size >= 0.9) duck(0.3 + 0.3 * Math.min(1, size - 0.9), 0.4 + 0.5 * size, t);
  }
  // Something heavy meeting something: a mech's foot, a hull, a leg.
  function thud(t, { f = 90, dur = 0.2, g = 0.3, grit = 0.6, pan = 0, hall: h = 0.08 } = {}) {
    const o = strip({ g, pan, room: 0.2, hall: h }), d = drive(o, 2);
    osc(d, t, { f: [[0, f * 2.2], [0.02, f], [dur, f * 0.4]], dur, g: 1 });
    nz(d, t, { buf: brown, type: 'lowpass', f: [1600, 200], dur: dur * 0.8, g: grit });
    nz(o, t, { buf: pink, f: [1800, 600], dur: 0.06, g: grit * 0.6, e: hit(0.06, 0.001) });
  }
  // Metal struck: the strike, and its ring.
  function clang(t, { f = 600, dur = 0.4, g = 0.2, n = 5, bend = 1, pan = 0, hall: h = 0.15 } = {}) {
    const o = strip({ g, pan, room: 0.3, hall: h });
    ring(o, t, { f: vary(f, 0.04), dur, g: 0.5, n, bend });
    nz(o, t, { f: [Math.min(9000, f * 6), f * 2], q: 0.6, dur: 0.03, g: 0.8, e: hit(0.03, 0.0005) });
  }
  // A shot of the mech's rifle: the snap, the report, the bolt leaving, the kick.
  function shot(t, { g = 0.06, pan = 0, pitch = 1, heavy = 0 } = {}) {
    const p = pitch * vary(1, 0.05), len = 0.07 + 0.06 * heavy, o = strip({ g, pan, room: 0.14, hall: 0.04 });
    nz(o, t, { type: 'highpass', f: 3500, dur: 0.018, g: 0.6, e: hit(0.018, 0.0005) });
    nz(o, t, { buf: pink, f: [2200 * p, 500 * p], q: 0.8, dur: len, g: 1 });
    fm(o, t, { f: [1100 * p, 170 * p], dur: 0.07, ratio: 1.5, index: [3, 0.3], g: 0.45 });
    osc(o, t, { f: [190 * p, 55], dur: len, g: 0.9 });
  }
  // A bolt or a beam of energy let go: two voices a little apart, and its sizzle.
  function zap(t, { f0, f1, dur, g, index = 3, ratio = 2.01, sizzle = 0.5, pan = 0, hall: h = 0.08 }) {
    const o = strip({ g: g * 1.5, pan, room: 0.15, hall: h }), i = f0 > 1500 ? Math.min(index, 1.8) : index;
    fm(o, t, { f: [f0, f1], dur, ratio, index: [i, i * 0.2], g: 0.6 });
    fm(o, t, { f: [f0 * 1.007, f1 * 0.993], dur, ratio: ratio * 0.5, index: [i * 0.6, 0.1], g: 0.4 });
    if (sizzle) nz(o, t, { type: 'highpass', f: [Math.max(1500, f0 * 1.5), Math.max(900, f1 * 2)], dur: dur * 0.7, g: sizzle * 0.5 });
  }
  // Air moved: a pass, a thruster, a blade. peak is where in its length it is loudest.
  function whoosh(t, { f0, f1, dur, g, peak = 0.35, q = 1.2, buf = white, pan = 0, e = arc(dur, peak), hall: h = 0.1 }) {
    const o = strip({ g: g * 1.4, pan, room: 0.12, hall: h });
    nz(o, t, { buf, f: [f0, f1], q, dur, e, g: 1 });
    nz(o, t, { buf: pink, type: 'lowpass', f: [f0 * 0.6, f1 * 0.6], q: 0.5, dur, e, g: 0.5 });
  }
  const hiss = (t, { dur, g, f0 = 6500, f1 = 1400, e = hold(dur, 0.03, dur * 0.5), pan = 0 }) => whoosh(t, { f0, f1, dur, g, q: 0.6, e, pan, hall: 0.05 });
  // A machine winding: two saws a little apart behind a filter that follows
  // them, as a motor or a turbine whines. Up (swelling) unless told its shape.
  function whine(t, { f0, f1, dur, g, e = swell(dur), bright = 1, pan = 0, hall: h = 0.06 }) {
    const o = strip({ g, pan, room: 0.15, hall: h }), lp = filter(o, t, 'lowpass', [f0 * 3.5 * bright, f1 * 3.5 * bright], 3, dur);
    osc(lp, t, { type: 'sawtooth', f: [f0, f1], dur, e, g: 0.5, detune: -9 });
    osc(lp, t, { type: 'sawtooth', f: [f0, f1], dur, e, g: 0.5, detune: 9 });
    osc(o, t, { f: [f0 * 2, f1 * 2], dur, e, g: 0.2 });
    nz(o, t, { f: [f0 * 5, f1 * 5], q: 2.5, dur, e, g: 0.25 });
  }
  const rise = whine;
  const drop = (t, o) => whine(t, { e: hit(o.dur, 0.012), ...o });
  const servo = (t, o) => { whine(t, { e: hold(o.dur, 0.02, 0.06), ...o }); hiss(t, { dur: o.dur, g: o.g * 0.35, f0: 2600, f1: 4200 }); };
  // Something coming down from far off: its whistle, louder as it nears.
  function whistle(t, { f0, f1, dur, g, pan = 0 }) {
    const o = strip({ g, pan, room: 0.1, hall: 0.2 }), e = [[0, 0.1], [dur * 0.85, 1], [dur, 0.4], [dur + 0.05, 0]];
    osc(o, t, { f: [f0, f1], dur, e, g: 0.45 });
    nz(o, t, { f: [f0, f1], q: 9, dur, e, g: 2.2 });
  }
  // What the cockpit says: a pip (a note with two soft partials over it), a
  // run of them, a chime, a horn (the alarms), a click.
  function pip(t, { f, f1 = f, dur = 0.06, g = 0.1, pan = 0 }) {
    const o = strip({ g, pan, room: 0.2 }), e = [[0, 0], [0.004, 1], [Math.max(0.008, dur - 0.015), 0.7], [dur, 0]];
    osc(o, t, { f: [f, f1], dur, e, g: 1 });
    osc(o, t, { f: [f * 2, f1 * 2], dur, e, g: 0.28 });
    osc(o, t, { f: [f * 3, f1 * 3], dur, e, g: 0.1 });
  }
  const pips = (t, f, at, o = {}) => at.forEach((s, i) => pip(t + s, { f: typeof f === 'function' ? f(i) : f, ...o }));
  function bell(t, { f, dur = 0.35, g = 0.12, pan = 0, hall: h = 0.25 }) {
    const o = strip({ g, pan, room: 0.2, hall: h });
    fm(o, t, { f, dur, ratio: 3.5, index: [1.1, 0.05], g: 0.8, e: hit(dur, 0.002) });
    osc(o, t, { f: f * 2, dur: dur * 0.6, g: 0.22 });
  }
  function horn(t, { f, f1 = f, dur, g }) {
    const o = strip({ g, room: 0.3, hall: 0.12 }), e = hold(dur, 0.012, 0.04), lp = filter(drive(o, 2), t, 'lowpass', [f * 5, f1 * 5], 1.5, dur);
    osc(lp, t, { type: 'sawtooth', f: [f, f1], dur, e, g: 0.5, detune: -7 });
    osc(lp, t, { type: 'sawtooth', f: [f, f1], dur, e, g: 0.5, detune: 7 });
    osc(lp, t, { type: 'sawtooth', f: [f * 0.5, f1 * 0.5], dur, e, g: 0.3 });
  }
  function click(t, { g = 0.05, f = 2800, pan = 0 } = {}) {
    const o = strip({ g, pan, room: 0.25 });
    nz(o, t, { f, q: 1.4, dur: 0.012, e: hit(0.012, 0.0005), g: 1 });
    osc(o, t, { f: [f * 0.45, f * 0.3], dur: 0.02, g: 0.5 });
  }
  // A light rising: a shield coming back, a blade drawn.
  function glow(t, { f0, f1, dur, g, e = swell(dur, 0.2, 0.12), hall: h = 0.2 }) {
    const o = strip({ g, room: 0.2, hall: h });
    fm(o, t, { f: [f0, f1], dur, ratio: 2, index: [0.2, 1.1], e, g: 0.7 });
    osc(o, t, { f: [f0 * 1.5, f1 * 1.5], dur, e, g: 0.2 });
    nz(o, t, { f: [f0 * 4, f1 * 4], q: 3, dur, e, g: 0.4 });
  }
  // A small shot landing on armour.
  function impact(t, { g = 0.1, pan = 0 } = {}) {
    const o = strip({ g, pan, room: 0.15 });
    nz(o, t, { type: 'highpass', f: 2500, dur: 0.035, g: 0.8, e: hit(0.035, 0.0005) });
    nz(o, t, { buf: pink, f: [1500, 500], q: 0.9, dur: 0.06, g: 0.9 });
    osc(o, t, { f: vary(2600, 0.2), dur: 0.05, g: 0.22 });
    osc(o, t, { f: [260, 120], dur: 0.05, g: 0.8 });
  }
  // A wheel over a joint of the rail, a car's weight on it: dull steel, over
  // before it can ring. v is how hard; the lighter, the higher.
  function clack(t, { v = 1, g = 0.17, to = dry } = {}) {
    const k = vary(1.15 - 0.15 * v, 0.025), o = strip({ g: g * v, room: 0, to });
    osc(o, t, { f: [[0, 260 * k], [0.012, 165 * k], [0.08, 80 * k]], dur: 0.08, g: 0.8 });
    nz(o, t, { buf: pink, f: [950 * k, 430 * k], q: 1.1, dur: 0.05, g: 1.4, e: hit(0.05, 0.001) });
    osc(o, t, { f: [450 * k, 425 * k], dur: 0.06, g: 0.38, e: hit(0.06, 0.001) });
    osc(o, t, { f: 690 * k, dur: 0.04, g: 0.28, e: hit(0.04, 0.001) });
    nz(o, t, { f: 1600 * k, q: 1.5, dur: 0.014, g: 0.7, e: hit(0.014, 0.0008) });
  }
  // Rock breaking: no ring to it, a crack and what is left of it rolling.
  function rock(t, { size = 0.5, g = 0.35, pan = 0 } = {}) {
    const dur = 0.2 + 0.4 * size, o = strip({ g, pan, room: 0.25, hall: 0.15 }), d = drive(o, 2);
    nz(d, t, { buf: pink, f: [1400, 260], q: 0.8, dur: dur * 0.6, g: 1.2, e: hit(dur * 0.6, 0.001) });
    osc(d, t, { f: [vary(140), 50], dur, g: 0.8 });
    nz(o, t + 0.05, { buf: crackle, type: 'lowpass', f: [2600, 400], q: 0.5, dur: dur * 1.8, g: 0.9, e: [[0, 0], [0.04, 1], [dur * 1.8, 0]] });
  }
  const rubble = (t, { dur, g, pan = 0 }) => { const o = strip({ g, pan, room: 0.2, hall: 0.15 }); nz(o, t, { buf: crackle, type: 'lowpass', f: [3000, 500], q: 0.5, dur, g: 1, e: arc(dur, 0.15) }); nz(o, t, { buf: brown, type: 'lowpass', f: [500, 120], dur, g: 0.6, e: arc(dur, 0.15) }); };
  function rumble(t, { dur, g, f = 300, f1 = 60, e = hold(dur, dur * 0.15, dur * 0.6) }) {
    const o = strip({ g, room: 0.1, hall: 0.25 }), d = drive(o, 2);
    nz(d, t, { buf: brown, type: 'lowpass', f: [f, f1], q: 0.6, dur, e, g: 1.2 });
    osc(d, t, { f: [52, 30], dur, e, g: 0.5 });
  }
  // Metal dragged over something: three narrow bands of noise, as it sings.
  function scrape(t, { dur, g, f = 1800, pan = 0 }) {
    const o = strip({ g, pan, room: 0.25, hall: 0.1 }), e = arc(dur, 0.12);
    for (const [r, lv] of [[1, 1], [1.47, 0.7], [2.09, 0.5]]) nz(o, t, { f: [f * r * vary(1, 0.1), f * r * 0.6], q: 7, dur, e, g: lv * 2 });
    nz(o, t, { buf: pink, type: 'lowpass', f: [f * 0.5, f * 0.15], dur, e, g: 0.7 });
    nz(o, t, { buf: crackle, type: 'highpass', f: 2000, dur, e, g: 0.5 });
  }
  // A great weight of metal giving: low, and it creaks.
  function groan(t, { f0, f1, dur, g, e = hit(dur, 0.03) }) {
    const o = strip({ g, room: 0.3, hall: 0.25 }), lp = filter(drive(o, 2.5), t, 'lowpass', [[0, f0 * 4], [dur * 0.5, f0 * 7], [dur, f1 * 3]], 6, dur);
    osc(lp, t, { type: 'sawtooth', f: [f0, f1], dur, e, g: 0.5, detune: -16 });
    osc(lp, t, { type: 'sawtooth', f: [f0 * 1.01, f1 * 0.98], dur, e, g: 0.5, detune: 16 });
    nz(o, t, { f: [f0 * 9, f1 * 7], q: 8, dur, e, g: 1.2 });
  }
  // Electricity loose: sparks, and the buzz under them.
  function arcs(t, dur, g, pan = 0) {
    const o = strip({ g, pan, room: 0.2, hall: 0.1 }), e = hold(dur, 0.004, dur * 0.6);
    nz(o, t, { buf: crackle, type: 'highpass', f: 2600, dur, e, g: 1.6 });
    nz(o, t, { type: 'highpass', f: 6000, dur, e, g: 0.25 });
    osc(filter(o, t, 'highpass', 700), t, { type: 'sawtooth', f: vary(118, 0.04), dur, e, g: 0.3 });
  }
  // A beam held on: its body, driven; what it burns; the sparks off it.
  function beam(t, { dur, g, f = 110, f1 = f * 0.55, bright = 1 }) {
    const o = strip({ g, room: 0.2, hall: 0.2 }), e = hold(dur, 0.02, Math.min(0.3, dur * 0.4)), lp = filter(o, t, 'lowpass', 2200 * bright, 0.7), d = drive(lp, 3);
    osc(d, t, { type: 'sawtooth', f: [f, f1], dur, e, g: 0.45, detune: -14 });
    osc(d, t, { type: 'sawtooth', f: [f, f1], dur, e, g: 0.45, detune: 14 });
    fm(d, t, { f: [f * 4, f1 * 4], dur, ratio: 1.41, index: 3, e, g: 0.3 });
    nz(o, t, { buf: pink, f: [2500 * bright, 500], q: 0.6, dur, e, g: 0.9 });
    nz(o, t, { buf: crackle, type: 'highpass', f: 2500, dur, e, g: 0.5 });
  }

  // Sounds that are cut short by what comes next: the rifle's charge, and a
  // great attack gathering. Each is a gain of its own that can be shut.
  const held = {};
  function cut(name) {
    const h = held[name];
    if (!h) return;
    held[name] = null;
    const t = ctx.currentTime;
    h.gain.cancelScheduledValues(t);
    h.gain.setTargetAtTime(0, t, 0.025);
  }
  function keep(name, o) { cut(name); const g = gainNode(1); g.connect(strip(o)); held[name] = g; return g; }
  // The rifle's charge building, for as long as a full charge takes.
  function charge(t, dur) {
    const o = keep('charge', { g: 0.075, room: 0.15 }), e = [[0, 0.06], [dur, 1], [dur + 0.12, 0]], lp = filter(o, t, 'lowpass', [500, 5200], 5, dur);
    osc(lp, t, { type: 'sawtooth', f: [150, 600], dur, e, g: 0.5, detune: -11 });
    osc(lp, t, { type: 'sawtooth', f: [150, 600], dur, e, g: 0.5, detune: 11 });
    fm(o, t, { f: [600, 2400], dur, ratio: 0.5, index: [0.5, 2], e, g: 0.35 });
    nz(o, t, { f: [1500, 7000], q: 3, dur, e, g: 0.3 });
  }
  // The walker's pulse gathering, the loudest warning there is: a drone that
  // climbs two octaves for as long as it has, beating faster and faster. The
  // sweep's is the same, higher and not as loud, and so are those of its legs
  // once it is down, and the door's lens. It is cut off when what it warns of
  // comes, or when a leg or the core is lost and it never does.
  function gather(t, dur, pitch, from, to) {
    const o = keep('gather', { g: 0.55, room: 0.2, hall: 0.2 }), level = gainNode(0), beat = gainNode(0.6), lfo = node(ctx.createOscillator()), depth = gainNode(0.4);
    points(level.gain, t, [[0, from], [dur, to], [dur + 0.3, 0]]);
    lfo.type = 'square';
    points(lfo.frequency, t, [[0, 2], [dur, 16]]);
    lfo.connect(filter(depth, t, 'lowpass', 45)); depth.connect(beat.gain);      // rounded off, so that the beat does not click
    lfo.start(t); ends(lfo, t + dur + 0.35);
    beat.connect(level).connect(o);
    const e = [[0, 1], [dur + 0.3, 1]], f = (v) => [v * pitch, v * pitch * 4], lp = filter(drive(beat, 2.5), t, 'lowpass', [420 * pitch, 4400 * pitch], 4, dur);
    osc(lp, t, { type: 'sawtooth', f: f(55), dur, e, g: 0.5 });
    osc(lp, t, { type: 'sawtooth', f: f(55.7), dur, e, g: 0.5 });
    osc(beat, t, { f: f(27.5), dur, e, g: 0.35 });
    fm(beat, t, { f: f(220), dur, ratio: 2, index: [0.3, 2.5], e, g: 0.2 });
    nz(beat, t, { f: f(700), q: 2, dur, e, g: 0.25 });
  }

  // --- What each event sounds like ----------------------------------------
  const blast = (t, n, gap, big, o = {}) => { for (let i = 0; i < n; i++) boom(t + i * gap, { size: 0.3, g: 0.32, pan: side(i, 0.4), ...o }); if (big) boom(t + big.at, big); };
  function ricochet(e, t) {
    const big = e.heavy || e.laser, pan = rnd(-0.4, 0.4);
    clang(t, { f: rnd(1900, 2400), dur: big ? 0.3 : 0.14, g: big ? 0.1 : 0.05, n: 3, bend: 0.8, pan, hall: 0.1 });
    if (big) whoosh(t, { f0: 4200, f1: 1500, dur: 0.1, g: 0.1, peak: 0.05, pan });
  }
  const WINDUPS = {
    // The rival's rush: a whine as it coils.
    rush: (e, t) => rise(t, { f0: 130, f1: 1040, dur: e.time, g: 0.11 }),
    // Its second phase: the swarm gathering.
    swarm: (e, t) => { pips(t, (i) => 620 + i * 160, [0, 1, 2, 3].map((i) => i * e.time * 0.22), { dur: 0.16, g: 0.1 }); rise(t, { f0: 180, f1: 420, dur: e.time, g: 0.05 }); },
    // The walker's missiles: an alarm that quickens, whatever else is sounding.
    salvo: (e, t) => pips(t, (i) => (i % 2 ? 1180 : 940), [0, 0.24, 0.44, 0.6, 0.73, 0.84, 0.93].map((k) => k * e.time), { dur: 0.07, g: 0.085 }),
    sweep: (e, t) => gather(t, e.time, 2, 0.08, 0.4),
    pulse: (e, t) => { gather(t, e.time, 1, 0.2, 1.1); [0, 0.32, 0.64].forEach((s) => horn(t + s, { f: 233, dur: 0.2, g: 0.12 })); },
    // Down: a leg raised over its mark; one laid beside its back, with a beat
    // that quickens until it comes across.
    slam: (e, t) => gather(t, e.time, 0.7, 0.08, 0.5),
    flail: (e, t) => { gather(t, e.time, 1.5, 0.05, 0.3); drop(t, { f0: 150, f1: 58, dur: 0.7, g: 0.12 }); pips(t, (i) => 700 + 90 * i, [1.4, 1, 0.68, 0.42, 0.22, 0.08].map((s) => Math.max(0, e.time - s)), { dur: 0.07, g: 0.16 }); },
    // The dish: the great blade drawn back, a long ringing rise.
    cut: (e, t) => { rise(t, { f0: 160, f1: 640, dur: e.time, g: 0.08 }); glow(t, { f0: 1320, f1: 1980, dur: e.time, g: 0.06 }); },
  };
  // The first boss's wind-ups each have their own rising note.
  const windup = (e, t) => rise(t, { f0: e.attack === 'volley' ? 220 : e.attack === 'cross' ? 150 : 90, f1: e.attack === 'beam' ? 700 : 520, dur: e.attack === 'volley' ? 0.5 : e.attack === 'cross' ? 0.8 : 1.0, g: 0.12 });

  const SOUNDS = {
    // The mech's rifle: a second barrel with the second level, weight with the
    // third; its charge, building, ready, let go, or dropped.
    fire(e, t) {
      const lv = e.weapon || 1;
      shot(t, { g: 0.11, pan: lv >= 2 ? 0.22 : 0.06 });
      if (lv >= 2) shot(t + 0.022, { g: 0.08, pan: -0.22, pitch: 1.12 });
      if (lv >= 3) shot(t, { g: 0.09, pitch: 0.6, heavy: 1 });
    },
    charging(e, t) { charge(t, CFG.CHARGE_TIME); },
    chargedrop() { cut('charge'); },
    charged(e, t) { bell(t, { f: 1760, dur: 0.3, g: 0.09 }); },
    chargefire(e, t) {
      cut('charge');
      const p = e.power ?? 1;
      zap(t, { f0: 900, f1: 80, dur: 0.34, g: 0.1 + 0.1 * p, index: 5, hall: 0.25 });
      boom(t, { size: 0.3 + 0.3 * p, g: 0.16 + 0.22 * p, bright: 1.6, debris: 0 });
      whoosh(t, { f0: 4200, f1: 500, dur: 0.3, g: 0.1 + 0.1 * p, peak: 0.05 });
    },
    // Locks climb a scale, so how many there are can be heard; the last rings.
    lock(e, t) { const f = 1050 * 2 ** (Math.min(e.n, 8) * 2 / 12); pip(t, { f, dur: 0.07, g: 0.055 }); if (e.full) bell(t + 0.06, { f: f * 1.5, dur: 0.4, g: 0.09 }); },
    nolock(e, t) { horn(t, { f: 180, f1: 150, dur: 0.07, g: 0.06 }); },
    lasers(e, t) {
      for (let i = 0; i < Math.min(e.n, 6); i++) zap(t + i * 0.028, { f0: 2100 - i * 90, f1: 320, dur: 0.26, g: 0.05, pan: side(i), hall: 0.2 });
      whoosh(t, { f0: 900, f1: 5200, dur: 0.34, g: 0.16, peak: 0.3 });
      thud(t, { f: 120, dur: 0.12, g: 0.1, grit: 0.3 });
    },
    swing(e, t) { whoosh(t, { f0: 1100, f1: 5600, dur: 0.18, g: 0.22, q: 1.6, peak: 0.45 }); glow(t, { f0: 330, f1: 990, dur: 0.13, g: 0.04, e: arc(0.14, 0.5) }); },
    // What is picked up, dropped, or lost.
    pickup(e, t) {
      (e.kind === 'power' ? [660, 880, 1320] : [523, 659, 784]).forEach((f, i) => bell(t + i * 0.07, { f, dur: 0.32, g: 0.13 }));
      if (e.kind === 'power' && !e.spare) { rise(t + 0.21, { f0: 220, f1: 880, dur: 0.35, g: 0.07 }); whoosh(t + 0.21, { f0: 800, f1: 5000, dur: 0.35, g: 0.1 }); }
    },
    drop(e, t) { pip(t, { f: 1500, f1: 2200, dur: 0.12, g: 0.05 }); },
    pickuplost(e, t) { pip(t, { f: 500, f1: 220, dur: 0.2, g: 0.055 }); },
    minearm(e, t) { pips(t, (i) => (i < 2 ? 1900 : 2500), [0, 0.11, 0.22], { dur: 0.06, g: 0.08 }); },
    mineburst(e, t) { boom(t, { size: 0.35, g: 0.42, bright: 1.3, pan: rnd(-0.3, 0.3) }); },
    // A shot turned aside, one that lands (a blade's, a laser's, a charged
    // one's, the rifle's), and what it lands on going up.
    deflect: ricochet,
    hit(e, t) {
      if (e.weak) return ricochet(e, t);
      const pan = rnd(-0.35, 0.35);
      if (e.blade) { whoosh(t, { f0: 5200, f1: 600, dur: 0.14, g: 0.3, peak: 0.04 }); clang(t, { f: 520, dur: 0.3, g: 0.12 }); thud(t, { f: 110, dur: 0.18, g: 0.25 }); }
      else if (e.laser) { whoosh(t, { f0: 4200, f1: 900, dur: 0.1, g: 0.14, peak: 0.05, pan }); zap(t, { f0: 900, f1: 180, dur: 0.1, g: 0.07, index: 2, pan }); }
      else if (e.heavy) { boom(t, { size: 0.2, g: 0.3, bright: 1.2, debris: 0.4, pan }); clang(t, { f: 380, dur: 0.2, g: 0.06, n: 3, pan }); }
      else impact(t, { g: 0.15, pan });
    },
    kill(e, t) {
      const pan = rnd(-0.3, 0.3);
      // One beaten that leaves; a small stone of stage 6's rockfall (a crack,
      // and its pieces); and the rest.
      if (e.beaten) { clang(t, { f: 660, dur: 0.5, g: 0.14, n: 6 }); boom(t, { size: 0.45, g: 0.45, bright: 1.5 }); zap(t, { f0: 1320, f1: 330, dur: 0.3, g: 0.08, index: 2 }); }
      else if (e.enemy === 'stone') rock(t, { size: 0.5, g: 0.36, pan });
      else boom(t, { size: 0.4, g: 0.45, pan });
    },
    // The mech hit, its shield taking one and coming back.
    hurt(e, t) { thud(t, { f: 70, dur: 0.4, g: 0.32, grit: 1, hall: 0.2 }); clang(t, { f: 210, dur: 0.35, g: 0.12 }); drop(t, { f0: 160, f1: 40, dur: 0.35, g: 0.16 }); arcs(t, 0.25, 0.1); duck(0.6, 0.6, t); },
    shield(e, t) { zap(t, { f0: 1400, f1: 300, dur: 0.3, g: 0.16, ratio: 1.41, index: 2, hall: 0.3 }); whoosh(t, { f0: 4000, f1: 900, dur: 0.2, g: 0.2, peak: 0.04 }); thud(t, { f: 100, dur: 0.2, g: 0.2 }); duck(0.3, 0.4, t); },
    shieldup(e, t) { glow(t, { f0: 500, f1: 1500, dur: 0.25, g: 0.1 }); },
    // In the hangar: a part goes on, or there is not the salvage for it.
    fitted(e, t) { servo(t, { f0: 300, f1: 520, dur: 0.16, g: 0.05 }); clang(t + 0.16, { f: 240, dur: 0.25, g: 0.12, n: 4 }); thud(t + 0.16, { f: 90, dur: 0.12, g: 0.15 }); [440, 660, 990].forEach((f, i) => bell(t + 0.2 + i * 0.06, { f, dur: 0.25, g: 0.1 })); hiss(t + 0.3, { dur: 0.25, g: 0.08 }); },
    refused(e, t) { horn(t, { f: 150, f1: 120, dur: 0.07, g: 0.09 }); horn(t + 0.1, { f: 150, f1: 115, dur: 0.09, g: 0.09 }); },
    tick(e, t) { click(t, { g: 0.14 }); },
    // The mech moving: a dash, a step, a landing, a slide on one knee, a jump,
    // taking off, the boost.
    dash(e, t) { whoosh(t, { f0: 500, f1: 3800, dur: 0.24, g: 0.26, peak: 0.12 }); thud(t, { f: 110, dur: 0.12, g: 0.1, grit: 0.4 }); },
    step(e, t) { thud(t, { f: vary(85), dur: 0.09, g: 0.2, grit: 0.8, hall: 0.05 }); },
    land(e, t) { const hard = e.hard ?? 0; thud(t, { f: 75, dur: 0.3, g: 0.28 + 0.12 * hard, grit: 1, hall: 0.15 }); whoosh(t, { buf: pink, f0: 900, f1: 150, dur: 0.25, g: 0.1 + 0.1 * hard, peak: 0.05 }); },
    slide(e, t) { scrape(t, { dur: 0.5, g: 0.2 }); },
    jump(e, t) { whoosh(t, { f0: 700, f1: 300, dur: 0.12, g: 0.16, peak: 0.1 }); thud(t, { f: 130, dur: 0.1, g: 0.14, grit: 0.3 }); },
    takeoff(e, t) { whoosh(t, { f0: 400, f1: 2600, dur: 0.32, g: 0.2, peak: 0.3 }); },
    boost(e, t) { whoosh(t, { f0: 300, f1: 4500, dur: 0.55, g: 0.3, peak: 0.2 }); boom(t, { size: 0.25, g: 0.16, crack: 0.4, debris: 0 }); rise(t, { f0: 90, f1: 260, dur: 0.4, g: 0.08 }); },
    // Its power goes: everything winds down at once, and then nothing. Fire
    // is a dry click until it is back, in three steps up; and its systems
    // come back one by one, each a little higher.
    powerout(e, t) { cut('charge'); drop(t, { f0: 520, f1: 28, dur: 0.9, g: 0.22 }); thud(t, { f: 95, dur: 0.6, g: 0.3, grit: 0.3 }); click(t, { g: 0.2, f: 1800 }); arcs(t, 0.15, 0.12); },
    powerback(e, t) { [220, 330, 660].forEach((f, i) => { horn(t + i * 0.11, { f, f1: f * 1.02, dur: 0.2, g: 0.09 }); click(t + i * 0.11, { g: 0.1, f: 2200 }); }); whoosh(t + 0.22, { f0: 500, f1: 4200, dur: 0.4, g: 0.14 }); },
    dry(e, t) { click(t, { g: 0.14, f: 2600 }); click(t + 0.038, { g: 0.08, f: 1700 }); },
    online(e, t) { const f = { rifle: 440, lasers: 587, shield: 740 }[e.what] || 440; pip(t, { f, dur: 0.09, g: 0.1 }); bell(t + 0.08, { f: f * 1.5, dur: 0.25, g: 0.1 }); },
    // What was in the air, coming down.
    fall(e, t) { whistle(t, { f0: 900, f1: 200, dur: 0.7, g: 0.05 }); boom(t + 0.7, { size: 0.35, g: 0.3 }); },
    // A lancer: the pike drawn back, the strip locked (two quick pips), the
    // thrust, one knocked aside by a cut, and one run down, or a shield.
    lancewind(e, t) { rise(t, { f0: 170, f1: 470, dur: Math.max(0.1, CFG.LANCER_WIND - CFG.LANCER_LOCK), g: 0.07 }); click(t, { g: 0.1, f: 3400 }); },
    lancelock(e, t) { pips(t, 1480, [0, 0.075], { dur: 0.05, g: 0.1 }); },
    lancethrust(e, t) { whoosh(t, { f0: 900, f1: 6200, dur: 0.2, g: 0.3, peak: 0.25, q: 1.5 }); zap(t, { f0: 620, f1: 140, dur: 0.18, g: 0.08, index: 2 }); },
    reel(e, t) { clang(t, { f: 620, dur: 0.3, g: 0.14 }); clang(t, { f: 1760, dur: 0.25, g: 0.05, n: 2, bend: 0.85 }); },
    barge(e, t) { boom(t, { size: 0.4, g: 0.42, bright: 0.8 }); clang(t + 0.02, { f: 300, dur: 0.3, g: 0.12 }); },
    // Wreckage: a whistle for as long as its circle is there, and the crash.
    fallmark(e, t) { whistle(t, { f0: 2300, f1: 420, dur: CFG.RUN_FALL_FUSE, g: 0.06 }); pip(t, { f: 880, dur: 0.09, g: 0.08 }); },
    falldown(e, t) { const k = (e.r ?? 4) / 8; boom(t, { size: 0.5 + 0.5 * k, g: 0.4 + 0.3 * k }); rubble(t + 0.14, { dur: 0.5, g: 0.2 }); },
    efire(e, t) { zap(t, { f0: vary(520, 0.1), f1: 230, dur: 0.09, g: 0.05, index: 1.5, ratio: 1.5, sizzle: 0.6, pan: rnd(-0.5, 0.5), hall: 0.05 }); },
    windup(e, t) { (WINDUPS[e.attack] || windup)(e, t); },
    // The rival's rush itself, its skid, the blades meeting, and its going
    // out through the shield.
    rush(e, t) { whoosh(t, { f0: 700, f1: 6500, dur: 0.4, g: 0.4, peak: 0.25 }); zap(t, { f0: 1040, f1: 180, dur: 0.35, g: 0.1 }); thud(t, { f: 100, dur: 0.2, g: 0.2, grit: 0.3 }); },
    open(e, t) { if (!e.parried) SOUNDS.skid(e, t); },
    skid(e, t) { scrape(t, { dur: 0.35, g: 0.14 }); drop(t, { f0: 320, f1: 80, dur: 0.4, g: 0.06 }); },
    parry(e, t) { clang(t, { f: 1320, dur: 0.7, g: 0.22, n: 6, hall: 0.35 }); clang(t, { f: 1980, dur: 0.5, g: 0.1, n: 3 }); whoosh(t, { f0: 7000, f1: 1800, dur: 0.12, g: 0.4, peak: 0.03 }); thud(t, { f: 110, dur: 0.3, g: 0.4 }); duck(0.5, 0.5, t); },
    shellpass(e, t) { whoosh(t, { f0: 900, f1: 6000, dur: 0.7, g: 0.3, peak: 0.5 }); glow(t, { f0: 280, f1: 1900, dur: 0.5, g: 0.1 }); },
    // The walker: a foot lifted, a foot coming down (the nearer, the louder),
    // the lock moved on, a leg lost, and the hull itself coming down.
    footlift(e, t) { groan(t, { f0: 46, f1: 72, dur: 0.6, g: 0.07 }); hiss(t, { dur: 0.5, g: 0.025, f0: 3000, f1: 5000 }); },
    footfall(e, t) { const n = e.near ?? 0.5; thud(t, { f: 62, dur: 0.6, g: 0.2 + 0.4 * n, grit: 1, hall: 0.3 }); if (n > 0.15) rubble(t + 0.09, { dur: 0.4, g: 0.12 * n }); duck(0.4 * n, 0.5, t); },
    relock(e, t) { pip(t, { f: 880, dur: 0.035, g: 0.05 }); pip(t + 0.045, { f: 1320, dur: 0.05, g: 0.05 }); },
    stagger(e, t) { cut('gather'); groan(t, { f0: 96, f1: 38, dur: 0.9, g: 0.22 }); groan(t + 0.16, { f0: 142, f1: 52, dur: 0.7, g: 0.1 }); rumble(t, { dur: 0.6, g: 0.18, f: 700 }); },
    totter(e, t) { cut('gather'); groan(t, { f0: 70, f1: 190, dur: CFG.WALKER_TOTTER, g: 0.2, e: swell(CFG.WALKER_TOTTER, 0.3) }); rumble(t, { dur: 0.5, g: 0.18, f: 900 }); },
    walkerdown(e, t) { boom(t, { size: 1.8, g: 1, bright: 0.7 }); boom(t + 0.12, { size: 0.8, g: 0.4 }); clang(t, { f: 110, dur: 1.4, g: 0.16, hall: 0.4 }); rubble(t + 0.42, { dur: 0.9, g: 0.25 }); },
    // The rival's second phase: each wave leaving, their hold on the mech
    // broken; and the ship's guns, a shell called and landing.
    foelasers(e, t) { for (let i = 0; i < Math.min(e.n, 8); i++) zap(t + i * 0.034, { f0: 1300 - i * 70, f1: 210, dur: 0.3, g: 0.05, pan: side(i), hall: 0.15 }); whoosh(t, { f0: 700, f1: 3600, dur: 0.36, g: 0.18 }); },
    lockbreak(e, t) { zap(t, { f0: 1900, f1: 620, dur: 0.16, g: 0.08, index: 1.5 }); whoosh(t, { f0: 5000, f1: 1800, dur: 0.12, g: 0.1, peak: 0.04 }); },
    gunmark(e, t) { whistle(t, { f0: 1500, f1: 420, dur: CFG.RIVAL_GUN_FUSE, g: 0.045 }); },
    gunland(e, t) { boom(t, { size: 0.6, g: 0.5 }); },
    // The walker's: its missiles leaving, the pulse, that passing a mech that
    // is behind something.
    salvo(e, t) { for (let i = 0; i < Math.min(e.n, 8); i++) whoosh(t + i * 0.042, { f0: 500 + 130 * i, f1: 4200, dur: 0.4, g: 0.13, peak: 0.15, pan: side(i, 0.5) }); thud(t, { f: 90, dur: 0.3, g: 0.12 }); },
    pulse(e, t) { cut('gather'); boom(t, { size: 1.5, g: 0.95, bright: 1.4 }); zap(t, { f0: 880, f1: 40, dur: 0.9, g: 0.18, index: 4, hall: 0.4 }); whoosh(t, { f0: 5000, f1: 120, dur: 0.5, g: 0.35, peak: 0.03 }); },
    pulsepass(e, t) { whoosh(t, { f0: 300, f1: 2600, dur: 0.45, g: 0.36, peak: 0.4 }); drop(t, { f0: 420, f1: 90, dur: 0.5, g: 0.1 }); },
    // Down: the armour splits and the core shows; a leg put down again as it
    // drags itself round; one over its mark (two pips as that stops), and
    // down; one coming across; and a mech caught by it.
    coreopen(e, t) { scrape(t, { dur: 0.5, g: 0.22, f: 2400 }); clang(t, { f: 180, dur: 0.6, g: 0.2 }); glow(t, { f0: 70, f1: 280, dur: 0.9, g: 0.2 }); [0, 1, 2].forEach((i) => bell(t + 0.26 + i * 0.11, { f: 440 * 1.5 ** i, dur: 0.4, g: 0.09 })); },
    drag(e, t) { scrape(t, { dur: 0.28, g: 0.08, f: 500 }); thud(t, { f: 64, dur: 0.25, g: 0.14 }); },
    slamlock(e, t) { pips(t, 1100, [0, 0.13], { dur: 0.09, g: 0.16 }); },
    slam(e, t) { cut('gather'); const n = e.near ?? 0.5; thud(t, { f: 80, dur: 0.7, g: 0.3 + 0.4 * n, grit: 1, hall: 0.3 }); boom(t, { size: 0.6, g: 0.15 + 0.35 * n, bright: 0.8 }); duck(0.5 * n, 0.6, t); },
    flail(e, t) { cut('gather'); whoosh(t, { buf: pink, f0: 320, f1: 2600, dur: 0.5, g: 0.8, peak: 0.3 }); rise(t, { f0: 70, f1: 210, dur: e.time, g: 0.25 }); },
    thrown(e, t) { thud(t, { f: 110, dur: 0.2, g: 0.3 }); clang(t, { f: 420, dur: 0.2, g: 0.1 }); },
    // The first boss: its beam locked and let go, a burst, its second phase.
    beamlock(e, t) { pips(t, 1320, [0, 0.12], { dur: 0.07, g: 0.12 }); },
    beam(e, t) { cut('gather'); beam(t, { dur: 0.5, g: 0.42, f: 120 }); if (e.sweep) beam(t + 0.38, { dur: 0.6, g: 0.34, f: 100 }); },
    burst(e, t) { boom(t, { size: 0.25, g: 0.28, crack: 0.5, debris: 0.3 }); },
    phase(e, t) { thud(t, { f: 100, dur: 0.9, g: 0.5, hall: 0.4 }); rumble(t, { dur: 0.7, g: 0.25, f: 400 }); duck(0.5, 0.8, t); },
    bossdown(e, t) {
      // The walker's core: what it ran goes one after another, and then all
      // the rest. A fight on the path has its own (carblows). One beaten
      // that leaves goes when it has reeled. And the rest go up.
      if (e.kind === 'walker') { cut('gather'); boom(t, { size: 0.6, g: 0.55, bright: 1.6 }); drop(t, { f0: 420, f1: 30, dur: 1.5, g: 0.12 }); blast(t + 0.31, 4, 0.3, { at: 1.29, size: 2, g: 1 }); }
      else if (e.held) return;
      else if (e.beaten) { whoosh(t + CFG.RIVAL_REEL, { f0: 400, f1: 5000, dur: 0.9, g: 0.32, peak: 0.4 }); rise(t + CFG.RIVAL_REEL, { f0: 110, f1: 660, dur: 0.8, g: 0.1 }); }
      else { boom(t, { size: 1.6, g: 0.95 }); boom(t + 0.18, { size: 0.6, g: 0.35, pan: -0.4, bright: 1.4 }); boom(t + 0.4, { size: 0.7, g: 0.3, pan: 0.4 }); }
    },
    // The alarms: an arena's, a door on the path, the stage cleared.
    arena(e, t) { for (let i = 0; i < 4; i++) { horn(t + i * 0.52, { f: 620, dur: 0.2, g: 0.1 }); horn(t + i * 0.52 + 0.24, { f: 466, dur: 0.22, g: 0.1 }); } },
    door(e, t) { horn(t, { f: 660, dur: 0.18, g: 0.11 }); horn(t + 0.2, { f: 495, dur: 0.25, g: 0.11 }); },
    clear(e, t) { bell(t, { f: 523, dur: 0.4, g: 0.18 }); bell(t + 0.16, { f: 784, dur: 0.9, g: 0.18, hall: 0.4 }); },
    // The barrage: shells whistling down for as long as the warning lasts, then landing.
    barrage(e, t) { whistle(t, { f0: 2400, f1: 520, dur: CFG.BARRAGE_FUSE, g: 0.07 }); pips(t, 880, [0, 0.16], { dur: 0.12, g: 0.09 }); },
    shells(e, t) { boom(t, { size: 0.9, g: 0.7 }); boom(t + 0.07, { size: 0.5, g: 0.35, pan: -0.4 }); boom(t + 0.15, { size: 0.6, g: 0.35, pan: 0.4 }); },
    // Stage 4. The broadside: the beams cross the tube, louder the nearer.
    broadside(e, t) { const k = e.near ? 1 : 0.45; beam(t, { dur: 0.7, g: 0.5 * k, f: 90, bright: 1.6 }); whoosh(t + 0.09, { f0: 7000, f1: 2500, dur: 0.4, g: 0.16 * k, peak: 0.1 }); if (e.near) duck(0.4, 0.6, t); },
    // A plate going: torn metal, and the rush of the air behind it.
    plate(e, t) { boom(t, { size: 0.8, g: 0.7, bright: 0.9 }); scrape(t, { dur: 0.5, g: 0.16, f: 1400 }); whoosh(t + 0.12, { f0: 5000, f1: 900, dur: 0.7, g: 0.28, peak: 0.15 }); },
    // The relay hall: the rival down (its frame hitting the floor, and the
    // wards going out), and getting up (its thrusters winding up, the wards
    // coming back); a relay going; the fins aiming, locking, firing; the arcs.
    acedown(e, t) { thud(t, { f: 80, dur: 0.6, g: 0.45, hall: 0.25 }); clang(t, { f: 260, dur: 0.4, g: 0.12 }); drop(t + 0.2, { f0: 880, f1: 220, dur: 0.5, g: 0.08 }); },
    aceup(e, t) { rise(t, { f0: 110, f1: 520, dur: 0.7, g: 0.1 }); whoosh(t, { f0: 400, f1: 4000, dur: 0.5, g: 0.16 }); glow(t + 0.5, { f0: 440, f1: 880, dur: 0.3, g: 0.08 }); },
    relay(e, t) { boom(t, { size: 1.3, g: 0.9, bright: 1.3 }); [0, 0.09, 0.21, 0.38].forEach((s, i) => zap(t + s, { f0: 1800 - s * 2000, f1: 300, dur: 0.12, g: 0.07, pan: side(i, 0.5) })); arcs(t, 0.8, 0.2); },
    finaim(e, t) { pip(t, { f: 1250, dur: 0.05, g: 0.05 }); },
    finlock(e, t) { pips(t, 1660, [0, 0.09], { dur: 0.05, g: 0.085 }); },
    finfire(e, t) { zap(t, { f0: 2400, f1: 300, dur: 0.14, g: 0.1, sizzle: 0.9, pan: rnd(-0.4, 0.4) }); },
    finland(e, t) { whoosh(t, { f0: 2600, f1: 700, dur: 0.1, g: 0.1, peak: 0.05, pan: rnd(-0.4, 0.4) }); },
    arcmark(e, t) { arcs(t, CFG.RIVAL_GUN_FUSE, 0.045); },
    arcland(e, t) { arcs(t, 0.3, 0.4); whoosh(t, { f0: 7000, f1: 900, dur: 0.3, g: 0.35, peak: 0.02 }); thud(t, { f: 140, dur: 0.25, g: 0.2 }); },
    // The dish: its fan locked (two pips, low), and the cut; a shot or a rush
    // stopped by the dish, a panel shaken loose (whistling for as long as
    // its circle is there) and landing; the feed arm breaking off and coming
    // down; the mount giving, the bowl's shadow, and the bowl coming down;
    // the rival going straight up, and the shield going out above.
    cutlock(e, t) { pips(t, 740, [0, 0.11], { dur: 0.08, g: 0.14 }); },
    cut(e, t) { whoosh(t, { f0: 8000, f1: 600, dur: 0.5, g: 0.5, peak: 0.06 }); zap(t, { f0: 1500, f1: 120, dur: 0.4, g: 0.14 }); clang(t, { f: 2960, dur: 0.7, g: 0.07, n: 3 }); thud(t, { f: 100, dur: 0.4, g: 0.35 }); duck(0.5, 0.5, t); },
    dishshake(e, t) { clang(t, { f: rnd(430, 490), dur: 0.5, g: 0.1, bend: 0.9 }); whoosh(t, { f0: 1600, f1: 400, dur: 0.2, g: 0.14, peak: 0.05 }); },
    panelmark(e, t) { whistle(t, { f0: 2100, f1: 380, dur: CFG.PANEL_FUSE, g: 0.05 }); },
    panelland(e, t) { clang(t, { f: 330, dur: 0.35, g: 0.14 }); thud(t, { f: 100, dur: 0.3, g: 0.3 }); rubble(t + 0.05, { dur: 0.3, g: 0.12 }); },
    armbreak(e, t) { clang(t, { f: 240, dur: 0.5, g: 0.14 }); groan(t, { f0: 240, f1: 60, dur: 0.9, g: 0.14 }); boom(t, { size: 0.25, g: 0.25, bright: 1.6 }); whistle(t, { f0: 1500, f1: 300, dur: CFG.ARM_FUSE, g: 0.05 }); },
    armdown(e, t) { boom(t, { size: 0.9, g: 0.75 }); clang(t + 0.05, { f: 160, dur: 0.8, g: 0.14 }); rubble(t + 0.15, { dur: 0.5, g: 0.2 }); },
    mountgive(e, t) { groan(t, { f0: 80, f1: 34, dur: 1.2, g: 0.24 }); rumble(t, { dur: 1, g: 0.3, f: 500 }); [0, 0.18, 0.42].forEach((s, i) => { clang(t + s, { f: rnd(700, 1100), dur: 0.15, g: 0.14, n: 3, pan: side(i, 0.4) }); click(t + s, { g: 0.3, f: 5200 }); }); },
    dishmark(e, t) { whistle(t, { f0: 1300, f1: 140, dur: CFG.DISH_FALL, g: 0.07 }); whoosh(t, { buf: brown, f0: 200, f1: 1400, dur: CFG.DISH_FALL, g: 0.2, peak: 0.95 }); },
    dishdown(e, t) { boom(t, { size: 2.4, g: 1.1, bright: 0.7 }); clang(t, { f: 90, dur: 2.2, g: 0.2, n: 6, hall: 0.5 }); for (let i = 0; i < 5; i++) boom(t + 0.25 + i * 0.22, { size: 0.4, g: 0.32 - i * 0.04, pan: side(i, 0.5) }); },
    rivalgone(e, t) { drop(t, { f0: 1760, f1: 220, dur: 2.6, g: 0.07, hall: 0.3 }); whoosh(t, { f0: 6000, f1: 300, dur: 2.4, g: 0.12, peak: 0.05 }); },
    // The far door cut open; the way out. The rival's lance at the bulkhead,
    // its cut through the slot; the fire catching the mech, and burning it.
    dooropen(e, t) { whoosh(t, { f0: 900, f1: 4000, dur: 0.6, g: 0.35, peak: 0.3 }); arcs(t, 0.5, 0.2); rise(t, { f0: 300, f1: 900, dur: 0.4, g: 0.07 }); },
    slotcut(e, t) { SOUNDS.dooropen(e, t); },
    spark(e, t) { arcs(t, 0.06, 0.12, rnd(-0.5, 0.5)); },
    lance(e, t) { zap(t, { f0: 900, f1: 200, dur: 0.2, g: 0.08, index: 2.5 }); },
    caught(e, t) { whoosh(t, { buf: pink, f0: 500, f1: 3200, dur: 0.7, g: 0.5, peak: 0.3 }); thud(t, { f: 90, dur: 0.5, g: 0.35 }); arcs(t, 0.5, 0.15); duck(0.5, 0.7, t); },
    burn(e, t) { SOUNDS.caught(e, t); },
    behind(e, t) { pip(t, { f: 740, dur: 0.08, g: 0.07 }); pip(t + 0.12, { f: 990, dur: 0.08, g: 0.07 }); },
    turn(e, t) { drop(t, { f0: 260, f1: 130, dur: 0.4, g: 0.07 }); whoosh(t, { f0: 600, f1: 3000, dur: 0.3, g: 0.15 }); },
    away(e, t) { whoosh(t, { f0: 300, f1: 5000, dur: 0.9, g: 0.28, peak: 0.4 }); rise(t, { f0: 120, f1: 400, dur: 0.8, g: 0.08 }); },
    // Our ships' beams, then the cruiser going up, stern to bow.
    cruiser(e, t) { rise(t, { f0: 240, f1: 960, dur: 0.55, g: 0.06 }); whoosh(t, { f0: 2600, f1: 6000, dur: 0.6, g: 0.12 }); boom(t + 0.6, { size: 2.6, g: 1.05, bright: 0.7 }); for (let i = 0; i < 6; i++) boom(t + 0.78 + i * 0.23, { size: 0.5, g: 0.32 - i * 0.04, pan: side(i, 0.5) }); },
    // The rival beside the mech on stage 6's climb (companion.js): its lance,
    // fire stopped on it, its roll to fly backwards, and its cut through what
    // is across the way, drawn back and then through.
    rfire(e, t) { zap(t, { f0: 820, f1: 240, dur: 0.14, g: 0.045, index: 2, pan: rnd(-0.3, 0.3) }); },
    shrug(e, t) { impact(t, { g: 0.07, pan: rnd(-0.4, 0.4) }); },
    roll(e, t) { whoosh(t, { f0: 400, f1: 3200, dur: 0.6, g: 0.18, peak: 0.5 }); drop(t, { f0: 180, f1: 90, dur: 0.5, g: 0.05 }); },
    cutwind(e, t) { glow(t, { f0: 330, f1: 990, dur: e.look === 'split' ? 0.35 : 0.3, g: 0.07 }); },
    cleave(e, t) {
      whoosh(t, { f0: 6000, f1: 700, dur: 0.25, g: 0.4, peak: 0.05 }); zap(t, { f0: 1100, f1: 160, dur: 0.22, g: 0.1 });
      if (e.look === 'split') { thud(t, { f: 80, dur: 1.4, g: 0.5, hall: 0.4 }); rumble(t + 0.18, { dur: 1.6, g: 0.4, f: 600 }); duck(0.5, 1, t); }
      else { boom(t + 0.12, { size: 0.4, g: 0.3 }); clang(t + 0.12, { f: 260, dur: 0.4, g: 0.08 }); }
    },
    // Stage 6's rockfall (rockfall.js): the stones beginning to come down, a
    // long low roar; and one flown into, breaking on the mech.
    stonesfall(e, t) { rumble(t, { dur: 2.6, g: 0.4, f: 320, f1: 40 }); rubble(t, { dur: 2.4, g: 0.12 }); },
    stonebreak(e, t) { rock(t, { size: 0.6, g: 0.42 }); },
    // Stage 6's release, down the drop ship's chute: the clamps, a clank, and
    // the chute's rush, falling away.
    launch(e, t) { clang(t, { f: 140, dur: 0.3, g: 0.16 }); thud(t, { f: 90, dur: 0.18, g: 0.25 }); whoosh(t, { f0: 2400, f1: 600, dur: 0.12, g: 0.3, peak: 0.05 }); rumble(t + 0.09, { dur: 1.4, g: 0.3, f: 900, f1: 140, e: hit(1.4, 0.03) }); },
    // Stage 6's burn (burn.js): the heat costing a hull, a scorch and a
    // warble; and wreckage from behind, a clang and its rush going by.
    overheat(e, t) { hiss(t, { dur: 0.6, g: 0.3, f0: 3000, f1: 400 }); horn(t, { f: 880, f1: 440, dur: 0.3, g: 0.06 }); horn(t + 0.16, { f: 880, f1: 440, dur: 0.3, g: 0.06 }); },
    debrishit(e, t) { clang(t, { f: 160, dur: 0.4, g: 0.2 }); thud(t, { f: 90, dur: 0.3, g: 0.3 }); whoosh(t, { f0: 1400, f1: 120, dur: 0.9, g: 0.3, peak: 0.1 }); },
    // Stage 6's drop through the shield: a crackle, and a ringing fall.
    shieldskin(e, t) { arcs(t, 0.7, 0.3); zap(t, { f0: 1760, f1: 440, dur: 1.4, g: 0.07, index: 1, hall: 0.3 }); thud(t, { f: 110, dur: 0.9, g: 0.25 }); },
    flagship(e, t) { boom(t, { size: 2.4, g: 1 }); boom(t + 0.3, { size: 1.2, g: 0.45, bright: 1.5 }); },
    // Stage 5's engine. Its klaxon as a wing leaves the racks, and each drone
    // going; its hood (hydraulics, and a clank as it is right open); its main
    // gun aiming, locking, firing, and the shell bursting; its rake (the gun
    // winding up as its sheet follows the mech, two low blips as it stands,
    // and the stream's roar for the whole way round); its vents marked,
    // hissing louder, and scalding; the couplings letting go; and its end.
    // The wheels on the rail joints: not an event, but played by the score (joint(), below).
    joint(e, t) { clack(t, { v: e.v ?? 1, to: line ? line.way : dry }); },
    klaxon(e, t) { [0, 0.52, 1.04].forEach((s) => horn(t + s, { f: 280, f1: 560, dur: 0.42, g: 0.11 })); },
    droneout(e, t) { whoosh(t, { f0: 500, f1: 3200, dur: 0.3, g: 0.16, peak: 0.3, pan: rnd(-0.5, 0.5) }); },
    hoodopen(e, t) { servo(t, { f0: 62, f1: 96, dur: 0.8, g: 0.12 }); },
    gunbare(e, t) { clang(t, { f: 200, dur: 0.35, g: 0.2 }); thud(t, { f: 95, dur: 0.3, g: 0.3 }); },
    gunaim(e, t) { servo(t, { f0: 520, f1: 560, dur: 0.08, g: 0.06 }); },
    gunlock(e, t) { pips(t, 980, [0, 0.11], { dur: 0.07, g: 0.1 }); },
    gunfire(e, t) { boom(t, { size: 1, g: 0.95, bright: 1.3, crack: 1.5 }); whoosh(t + 0.05, { f0: 3200, f1: 300, dur: 0.5, g: 0.25, peak: 0.05 }); },
    rakeaim(e, t) { rise(t, { f0: 70, f1: 300, dur: CFG.LOCO_RAKE_AIM, g: 0.09 }); },
    rakelock(e, t) { pips(t, 620, [0, 0.16], { dur: 0.09, g: 0.1 }); },
    rake(e, t) { beam(t, { dur: 2 * Math.PI / CFG.LOCO_RAKE_TURN, g: 0.45, f: 100, f1: 70 }); },
    shellburst(e, t) { boom(t, { size: 0.5, g: 0.5, bright: 1.4 }); zap(t, { f0: 1300, f1: 420, dur: 0.3, g: 0.04, index: 1 }); },
    ventmark(e, t) { hiss(t, { dur: CFG.LOCO_VENT_WARN, g: 0.09, f0: 1800, f1: 7000, e: swell(CFG.LOCO_VENT_WARN) }); pips(t, 1250, [0, 0.13], { dur: 0.06, g: 0.085 }); },
    vent(e, t) { hiss(t, { dur: CFG.LOCO_VENT_TIME, g: 0.4 }); drop(t, { f0: 210, f1: 80, dur: 0.5, g: 0.05 }); },
    uncouple(e, t) { clang(t, { f: 320, dur: 0.3, g: 0.2 }); whoosh(t, { f0: 2200, f1: 300, dur: 0.22, g: 0.3, peak: 0.04 }); thud(t + 0.24, { f: 80, dur: 0.5, g: 0.3, grit: 1 }); },
    enginegoes(e, t) { blast(t, 6, 0.24, { at: 1.5, size: 2.2, g: 1.05 }); boom(t + 1.75, { size: 1, g: 0.4, bright: 1.6 }); },
    flyoff(e, t) { whoosh(t, { f0: 300, f1: 4200, dur: 1.4, g: 0.28, peak: 0.4 }); rise(t, { f0: 110, f1: 420, dur: 1.2, g: 0.08 }); },
    // Stage 5's battle car, fought on the path. The alarm as the mech turns
    // to face it; a port's guns whining round to aim; a rack's tubes ticking
    // as its salvo is aimed (the salvo is the walker's sound); a ram's plate
    // marked, the bang of its punch, the crash of it landing, the hiss of it
    // going back; a weapon going up; and its magazines, one after another.
    hold(e, t) { [0, 0.42, 0.84].forEach((s) => { horn(t + s, { f: 740, dur: 0.18, g: 0.1 }); horn(t + s + 0.2, { f: 554, dur: 0.18, g: 0.1 }); }); },
    caraim(e, t) { servo(t, { f0: 140, f1: 300, dur: CFG.CAR_VOLLEY_AIM, g: 0.06, e: swell(CFG.CAR_VOLLEY_AIM, 0.3) }); },
    rackaim(e, t) { pips(t, (i) => (i % 2 ? 1180 : 940), [0, 0.3, 0.55, 0.75, 0.9].map((k) => k * CFG.CAR_SALVO_AIM), { dur: 0.06, g: 0.075 }); },
    rammark(e, t) { rise(t, { f0: 70, f1: 210, dur: CFG.CAR_RAM_WARN, g: 0.1 }); pips(t, 660, [0, 0.4, 0.7, 0.9].map((k) => k * CFG.CAR_RAM_WARN), { dur: 0.07, g: 0.09 }); },
    ram(e, t) { boom(t, { size: 0.3, g: 0.45, bright: 0.8, debris: 0 }); hiss(t, { dur: 0.2, g: 0.15 }); },
    rammed(e, t) { boom(t, { size: 0.6, g: 0.6 }); clang(t, { f: 240, dur: 0.4, g: 0.15 }); duck(0.5, 0.5, t); },
    ramback(e, t) { hiss(t, { dur: 0.5, g: 0.12, f0: 400, f1: 5000 }); },
    partdown(e, t) { boom(t, { size: 0.8, g: 0.65 }); clang(t + 0.12, { f: 300, dur: 0.4, g: 0.1 }); },
    carblows(e, t) { blast(t, 4, 0.22, { at: 0.9, size: 1.8, g: 0.95 }); },
    // Stage 6's hangar door (door.js): the rival lining up and going through a
    // projector, the barrier going down and coming back, the door's guns, its
    // bar of fire, the shutter falling, and the lens.
    lineup(e, t) { rise(t, { f0: 130, f1: 1040, dur: e.time, g: 0.11 }); },
    projectorout(e, t) { boom(t, { size: 0.35, g: 0.4, bright: 1.6 }); zap(t, { f0: 880, f1: 110, dur: 0.5, g: 0.1, index: 2 }); arcs(t, 0.3, 0.12); },
    projectorlit(e, t) { glow(t, { f0: 220, f1: 880, dur: 0.3, g: 0.08 }); },
    barrierdown(e, t) { drop(t, { f0: 660, f1: 70, dur: 0.9, g: 0.12 }); whoosh(t, { f0: 3000, f1: 200, dur: 0.6, g: 0.2, peak: 0.05 }); bell(t + 0.3, { f: 784, dur: 0.2, g: 0.1 }); bell(t + 0.41, { f: 1175, dur: 0.4, g: 0.1 }); },
    barrierup(e, t) { rise(t, { f0: 70, f1: 660, dur: 0.5, g: 0.1 }); },
    batteryaim(e, t) { servo(t, { f0: 160, f1: 340, dur: CFG.DOOR_VOLLEY_AIM, g: 0.06, e: swell(CFG.DOOR_VOLLEY_AIM, 0.3) }); },
    baraim(e, t) { rise(t, { f0: 90, f1: 300, dur: CFG.DOOR_BAR_COUNT, g: 0.06 }); pips(t, 880, [0, 0.35, 0.6, 0.8, 0.93].map((k) => k * CFG.DOOR_BAR_COUNT), { dur: 0.06, g: 0.08 }); },
    barfire(e, t) { beam(t, { dur: CFG.DOOR_BAR_ON, g: 0.42, f: 220, f1: 110, bright: 1.3 }); },
    fighters(e, t) { [0, 1, 2].forEach((i) => whoosh(t + i * 0.15, { f0: 500, f1: 3000, dur: 0.25, g: 0.2, peak: 0.5, pan: (i - 1) * 0.6 })); },
    doorfalls(e, t) { boom(t, { size: 1.2, g: 0.75 }); groan(t + 0.2, { f0: 120, f1: 40, dur: 1.1, g: 0.14 }); boom(t + 1.3, { size: 1.5, g: 0.9, bright: 0.7 }); },
    gather(e, t) { if (e.door) gather(t, e.time, 1.2, 0.1, 0.9); },
    greatlaser(e, t) { if (e.door) { cut('gather'); beam(t, { dur: CFG.DOOR_BEAM_TIME, g: 0.4, f: 70, f1: 60 }); } },
    finfail(e, t) { zap(t, { f0: 1600, f1: 400, dur: 0.25, g: 0.1, index: 2 }); arcs(t, 0.2, 0.25); },
    lensspent(e, t) { drop(t, { f0: 300, f1: 40, dur: 1.2, g: 0.2 }); thud(t, { f: 70, dur: 0.8, g: 0.2, grit: 0.2 }); },
    rivallost(e, t) { whoosh(t, { f0: 400, f1: 5000, dur: 0.9, g: 0.32, peak: 0.4 }); drop(t, { f0: 660, f1: 110, dur: 0.8, g: 0.1 }); },
  };

  // An event of the simulation's, played: at most a few of a kind at once,
  // since ten of the same thing in one step are no louder to the ear than
  // three, only muddier.
  const failed = new Set();
  function play(e, t = ctx.currentTime + 0.004) {
    const fn = SOUNDS[e.type];
    if (!fn) return false;
    try { const end = whole(() => fn(e, t)); if (line && !SMALL.includes(e.type)) under(end); }
    catch (err) { if (!failed.has(e.type)) { failed.add(e.type); console.warn(`No sound for ${e.type}:`, err); } return false; }
    return true;
  }
  // Nor more on the bus at once than the audio thread can be sure of
  // carrying: half way to that, one of a kind is enough, and at it nothing
  // new begins until something has ended.
  const voices = lite ? SOUND.VOICES / 2 : SOUND.VOICES;
  function consume(events) {
    const count = {};
    for (const e of events) {
      if (!SOUNDS[e.type]) continue;
      count[e.type] = (count[e.type] || 0) + 1;
      if (count[e.type] <= (live >= voices ? 0 : live >= voices / 2 ? 1 : SOUND.AT_ONCE)) play(e);
    }
  }

  // --- The sounds that last -------------------------------------------------
  // The fire on the way out: a roar, louder and brighter as it nears, with
  // the flames' flutter in it and their crackle over it.
  const loopOf = (buf) => { const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; return src; };
  let roar = null;
  function fire(k) {
    const t = ctx.currentTime;
    if (!roar) {
      if (k <= 0.01) return;
      const g = ctx.createGain(), low = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), flutter = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), hi = ctx.createBiquadFilter(), spit = ctx.createGain();
      const srcs = [loopOf(brown), loopOf(pink), loopOf(crackle), lfo];
      g.gain.value = 0; g.connect(dry); g.connect(hall.conv);
      low.type = 'lowpass'; low.frequency.value = 300;
      mid.type = 'bandpass'; mid.frequency.value = 700; mid.Q.value = 0.6;
      lfo.frequency.value = 6.3; depth.gain.value = 0.35; flutter.gain.value = 0.6; lfo.connect(depth).connect(flutter.gain);
      hi.type = 'highpass'; hi.frequency.value = 1800; spit.gain.value = 0;
      srcs[0].connect(low).connect(g);
      srcs[1].connect(mid).connect(flutter).connect(g);
      srcs[2].connect(hi).connect(spit).connect(g);
      for (const s of srcs) s.start();
      roar = { g, low, mid, spit, srcs };
    }
    roar.g.gain.setTargetAtTime(0.6 * k * k, t, 0.15);
    roar.low.frequency.setTargetAtTime(220 + 1400 * k, t, 0.2);
    roar.mid.frequency.setTargetAtTime(500 + 1600 * k, t, 0.2);
    roar.spit.gain.setTargetAtTime(1.5 * k, t, 0.2);
    if (k <= 0.01) { const { g, srcs } = roar; srcs[0].onended = () => g.disconnect(); for (const s of srcs) s.stop(t + 0.6); roar = null; }
  }

  // The storm's wind: air with a slow swell in it, a thin whistle that comes
  // and goes over it, and the weight of it under; gone as the mech comes up
  // out of the top.
  let gale = null;
  function wind(k) {
    const t = ctx.currentTime;
    if (!gale) {
      if (k <= 0.01) return;
      const g = ctx.createGain(), body = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), swell = ctx.createGain(), thin = ctx.createBiquadFilter(), lfo2 = ctx.createOscillator(), wander = ctx.createGain(), thinG = ctx.createGain(), under = ctx.createBiquadFilter();
      const srcs = [loopOf(pink), loopOf(white), loopOf(brown), lfo, lfo2];
      g.gain.value = 0; g.connect(dry);
      body.type = 'bandpass'; body.frequency.value = 500; body.Q.value = 0.7;
      lfo.frequency.value = 0.13; swell.gain.value = 260; lfo.connect(swell).connect(body.frequency);
      thin.type = 'bandpass'; thin.frequency.value = 1700; thin.Q.value = 7; thinG.gain.value = 0.5;
      lfo2.frequency.value = 0.21; wander.gain.value = 600; lfo2.connect(wander).connect(thin.frequency);
      under.type = 'lowpass'; under.frequency.value = 170;
      srcs[0].connect(body).connect(g);
      srcs[1].connect(thin).connect(thinG).connect(g);
      srcs[2].connect(under).connect(g);
      for (const s of srcs) s.start();
      gale = { g, srcs };
    }
    gale.g.gain.setTargetAtTime(0.42 * k, t, 0.4);
    if (k <= 0.01) { const { g, srcs } = gale; srcs[0].onended = () => g.disconnect(); for (const s of srcs) s.stop(t + 1.5); gale = null; }
  }

  // Stage 5's wheels. Each clack is a sound of its own, `joint`, which the
  // score hands over as it does the notes, up to MUSIC.AHEAD before it is due
  // (score.js, JOINTS), so that a slow frame is not heard in them. They all
  // go one way to the bus, which wheels(), called every frame, sets by where
  // the train is (score.js's rails()): near, 0..1, how loud, and how much of
  // the top is left; pan, its side; dust, 0..1, the storm between. With no
  // train, or paused, the way is shut on what was already handed over, and
  // taken off the bus once that has run out.
  let line = null;
  function wheels(near = 0, pan = 0, dust = 0) {
    const t = ctx.currentTime, on = near > 0.01;
    if (!line) {
      if (!on) return;
      const way = ctx.createBiquadFilter(), g = ctx.createGain(), back = ctx.createGain(), far = ctx.createGain(), to = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      way.type = 'lowpass'; way.Q.value = 0.5; way.frequency.value = WHEELS.DULL[0];
      g.gain.value = 0; far.gain.value = 0.2;
      if (to) { to.pan.value = pan; way.connect(to).connect(g); } else way.connect(g);
      g.connect(back).connect(dry);
      back.connect(far).connect(room.conv);
      line = { way, g, back, far, to, until: 0, last: -1, shut: 0 };
    }
    line.g.gain.setTargetAtTime(on ? near * (1 + WHEELS.LIFT * dust) : 0, t, on ? 0.08 : 0.012);
    if (on) {
      const [a, b] = WHEELS.DULL, down = t < line.until;
      line.way.frequency.setTargetAtTime(a * (b / a) ** near * (1 - WHEELS.DUST * dust), t, 0.15);
      if (line.to) line.to.pan.setTargetAtTime(pan, t, 0.1);
      if (!down) line.back.gain.setTargetAtTime(1, t, 0.2);
      line.shut = 0;
    } else if (!line.shut) line.shut = t;
    else if (t > line.shut + MUSIC.AHEAD + 0.2) { line.back.disconnect(); line.far.disconnect(); line = null; }
  }
  // One of them, from the score: t, when, and v, how hard.
  function joint({ t, v }) {
    if (!line || line.shut || live >= voices || t < line.last + WHEELS.GAP) return;
    line.last = t;
    play({ type: 'joint', v }, t);
  }
  // Something else to be heard, until `end`.
  function under(end) {
    const t = ctx.currentTime;
    line.until = Math.max(line.until, Math.min(end, t + WHEELS.HOLD));
    line.back.gain.setTargetAtTime(WHEELS.UNDER, t, 0.012);
  }

  return {
    play, consume, fire, wind, wheels, joint,
    hush() { cut('gather'); },                    // paused, or over: nothing is gathering any more
    get made() { return made; },
    get live() { return live; },                  // strips on the bus now
    names: Object.keys(SOUNDS),
    attacks: Object.keys(WINDUPS),
  };
}

// One of every sound, by where it is heard: what the jukebox has a button
// for, and what the check plays. An event with more than one sound is here
// once for each.
const bosses = ['volley', 'cross', 'beam', 'rush', 'swarm', 'salvo', 'sweep', 'pulse', 'slam', 'flail', 'cut'].map((attack) => ({ type: 'windup', attack, time: attack === 'flail' ? 1.6 : 1.2 }));
export const SAMPLES = {
  'The mech': [
    { type: 'fire', weapon: 1 }, { type: 'fire', weapon: 2 }, { type: 'fire', weapon: 3 }, { type: 'charging' }, { type: 'chargedrop' }, { type: 'charged' }, { type: 'chargefire', power: 1 },
    { type: 'lock', n: 1 }, { type: 'lock', n: 4 }, { type: 'lock', n: 6, full: true }, { type: 'nolock' }, { type: 'lasers', n: 6 }, { type: 'swing' },
    { type: 'dash' }, { type: 'boost' }, { type: 'step' }, { type: 'land', hard: 1 }, { type: 'jump' }, { type: 'takeoff' }, { type: 'slide' },
    { type: 'hurt' }, { type: 'shield' }, { type: 'shieldup' }, { type: 'powerout' }, { type: 'dry' }, { type: 'powerback' }, { type: 'online', what: 'rifle' }, { type: 'online', what: 'shield' },
  ],
  'Hits and kills': [
    { type: 'hit' }, { type: 'hit', heavy: true }, { type: 'hit', laser: true }, { type: 'hit', blade: true }, { type: 'hit', weak: true }, { type: 'deflect' }, { type: 'deflect', heavy: true },
    { type: 'kill' }, { type: 'kill', beaten: true }, { type: 'kill', enemy: 'stone' }, { type: 'efire' }, { type: 'minearm' }, { type: 'mineburst' }, { type: 'burst' },
  ],
  'Pickups and the hangar': [
    { type: 'pickup', kind: 'repair' }, { type: 'pickup', kind: 'power' }, { type: 'pickup', kind: 'power', spare: true }, { type: 'drop' }, { type: 'pickuplost' },
    { type: 'fitted' }, { type: 'refused' }, { type: 'tick' }, { type: 'clear' }, { type: 'door' }, { type: 'arena' }, { type: 'hold' }, { type: 'behind' },
  ],
  'Bosses': [
    ...bosses, { type: 'beamlock' }, { type: 'beam' }, { type: 'beam', sweep: true }, { type: 'phase' }, { type: 'bossdown', kind: 'warden' }, { type: 'bossdown', kind: 'rival', beaten: true }, { type: 'bossdown', kind: 'walker' },
    { type: 'barrage' }, { type: 'shells' }, { type: 'rush' }, { type: 'skid' }, { type: 'open' }, { type: 'parry' }, { type: 'shellpass' }, { type: 'foelasers', n: 6 }, { type: 'lockbreak' }, { type: 'gunmark' }, { type: 'gunland' },
  ],
  'The walker': [
    { type: 'footlift' }, { type: 'footfall', near: 1 }, { type: 'footfall', near: 0.3 }, { type: 'relock' }, { type: 'salvo', n: 6 }, { type: 'pulse' }, { type: 'pulsepass' }, { type: 'stagger' }, { type: 'totter' }, { type: 'walkerdown' },
    { type: 'coreopen' }, { type: 'drag' }, { type: 'slamlock' }, { type: 'slam', near: 1 }, { type: 'flail', time: 0.6 }, { type: 'thrown' },
  ],
  'The street': [
    { type: 'fall' }, { type: 'lancewind' }, { type: 'lancelock' }, { type: 'lancethrust' }, { type: 'reel' }, { type: 'barge' }, { type: 'fallmark' }, { type: 'falldown', r: 6 },
  ],
  'Dawn Line': [
    { type: 'broadside', near: true }, { type: 'broadside' }, { type: 'plate' }, { type: 'acedown' }, { type: 'aceup' }, { type: 'relay' }, { type: 'finaim' }, { type: 'finlock' }, { type: 'finfire' }, { type: 'finland' }, { type: 'arcmark' }, { type: 'arcland' },
    { type: 'dooropen' }, { type: 'slotcut' }, { type: 'spark' }, { type: 'lance' }, { type: 'caught' }, { type: 'burn' }, { type: 'turn' }, { type: 'away' }, { type: 'cruiser' },
  ],
  'Sorrel Flats': [
    { type: 'joint' }, { type: 'joint', v: 0.6 },
    { type: 'klaxon' }, { type: 'droneout' }, { type: 'hoodopen' }, { type: 'gunbare' }, { type: 'gunaim' }, { type: 'gunlock' }, { type: 'gunfire' }, { type: 'shellburst' }, { type: 'rakeaim' }, { type: 'rakelock' }, { type: 'rake' },
    { type: 'ventmark' }, { type: 'vent' }, { type: 'uncouple' }, { type: 'enginegoes' }, { type: 'flyoff' },
    { type: 'caraim' }, { type: 'rackaim' }, { type: 'rammark' }, { type: 'ram' }, { type: 'rammed' }, { type: 'ramback' }, { type: 'partdown' }, { type: 'carblows' },
  ],
  'Starfall': [
    { type: 'launch' }, { type: 'shieldskin' }, { type: 'overheat' }, { type: 'debrishit' }, { type: 'flagship' }, { type: 'stonesfall' }, { type: 'stonebreak' },
    { type: 'rfire' }, { type: 'shrug' }, { type: 'roll' }, { type: 'cutwind' }, { type: 'cleave' }, { type: 'cleave', look: 'split' },
    { type: 'lineup', time: 1 }, { type: 'projectorout' }, { type: 'projectorlit' }, { type: 'barrierdown' }, { type: 'barrierup' }, { type: 'batteryaim' }, { type: 'baraim' }, { type: 'barfire' }, { type: 'fighters' }, { type: 'doorfalls' },
    { type: 'gather', door: true, time: 2 }, { type: 'greatlaser', door: true }, { type: 'finfail' }, { type: 'lensspent' }, { type: 'rivallost' },
    { type: 'cutlock' }, { type: 'cut' }, { type: 'dishshake' }, { type: 'panelmark' }, { type: 'panelland' }, { type: 'armbreak' }, { type: 'armdown' }, { type: 'mountgive' }, { type: 'dishmark' }, { type: 'dishdown' }, { type: 'rivalgone' },
  ],
};
// A sample's name: its event's type, and what sets it apart from the others of that type.
export const sampleName = (e) => [e.type, ...Object.entries(e).filter(([k]) => !['type', 'time', 'n', 'r'].includes(k) || (k === 'n' && e.type === 'lock')).map(([k, v]) => (v === true ? k : v))].join(' ');
