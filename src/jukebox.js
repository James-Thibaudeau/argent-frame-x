// jukebox.js — every track of the music on its own, to be judged by ear, as
// gallery.js shows the models. Open jukebox.html and press Play. Pick a stage's
// suite and one of its tracks; the throttle is drive (drums and bass come in
// with it), the locks are intensity (the filters open and the arp lead comes
// in); the buttons are what the game sends (a boss's second phase, the power
// out, the boss down, the way out, a cutscene up). Helm and Radio play the
// sounds of the story's lines. Under the music, every sound of the game has a
// button (sfx.js's SAMPLES), and the two that last a slider each. So have
// stage 5's wheels, in time with the track that is playing, or on their own.
// The address can set it all: ?suite=dawn&track=boss&throttle=1.2&locks=0.5&scene
// window.jukebox has the music, the sounds and a meter, for the console.

import { CFG } from './config.js';
import { SUITES, createScore, trackOf } from './score.js';
import { createMusic } from './music.js';
import { createMaster, helmVoice, radioClick } from './audio.js';
import { createSfx, SAMPLES, sampleName } from './sfx.js';

const query = new URLSearchParams(window.location.search);
const STAGES = { meridian: '1 Station Meridian', ilmara: '2 Ilmara Coast', veyra: '3 Veyra by night', dawn: '4 Dawn Line', sorrel: '5 Sorrel Flats', starfall: '6 Starfall' };
const NAMES = { path: 'Path', mid: 'Mid-boss', boss: 'Boss', climb: 'Climb', door: 'Hangar door' };
const set = {
  suite: SUITES[query.get('suite')] ? query.get('suite') : 'meridian',
  track: query.get('track') || 'path',
  throttle: Number(query.get('throttle')) || 1,
  locks: Number(query.get('locks')) || 0,
  running: false, dark: false, chase: false, show: query.has('scene'),
};
const timer = createScore();                     // the wheels' time while no music plays, as audio.js keeps it
let ctx = null, music = null, analyser = null, buf = null, master = null, sfx = null, band = null;

const $ = (id) => document.getElementById(id);
function button(text, on, cls = '') {
  const b = document.createElement('button');
  b.textContent = text;
  if (cls) b.className = cls;
  b.addEventListener('click', on);
  return b;
}
function draw() {
  const suites = $('suites');
  suites.replaceChildren(...Object.keys(SUITES).map((s) => button(STAGES[s], () => { set.suite = s; if (!SUITES[s][set.track]) set.track = 'path'; draw(); }, s === set.suite ? 'on' : '')));
  const suite = SUITES[set.suite];
  const tracks = Object.keys(NAMES).filter((t) => suite[t]);
  $('tracks').replaceChildren(...tracks.map((t) => {
    const tr = trackOf(set.suite, t);
    return button(`${NAMES[t]} · ${tr.key} · ${tr.bpm}`, () => { set.track = t; draw(); }, t === set.track ? 'on' : '');
  }));
  $('play').textContent = set.running ? 'Pause' : 'Play';
  $('dark').classList.toggle('on', set.dark);
  $('chase').classList.toggle('on', set.chase);
  $('scene').classList.toggle('on', set.show);
  const url = `?suite=${set.suite}&track=${set.track}&throttle=${set.throttle}&locks=${set.locks}${set.show ? '&scene' : ''}`;
  window.history.replaceState(null, '', url);
}

async function start() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  buf = new Float32Array(analyser.fftSize);
  analyser.connect(ctx.destination);
  master = createMaster(ctx, analyser);          // as audio.js's, limiter and all
  band = ctx.createGain();                       // the music's way in, which the biggest sounds turn down
  band.connect(master);
  sfx = createSfx(ctx, master, { music: band, lite: query.has('lite') });
  window.jukebox.sfx = sfx;
  window.TONE_SILENCE_LOGGING = true;
  $('status').textContent = 'Loading Tone.js…';
  const Tone = await import('tone');
  Tone.setContext(ctx, true);          // and close the one it came with
  music = await createMusic(Tone, band, { lite: query.has('lite'), joint: (n) => sfx.joint(n) });
  window.jukebox.music = music;
  $('status').textContent = '';
}

// The meter: the loudest sample and the level over the last frame's worth.
function meter() {
  if (!analyser) return { peak: 0, rms: 0 };
  analyser.getFloatTimeDomainData(buf);
  let peak = 0, sum = 0;
  for (const v of buf) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / buf.length) };
}

function tick() {
  if (!sfx) return;
  const near = Number($('wheels').value), train = near > 0 ? { near, pan: 0, roll: 1 } : null;
  sfx.wheels(near, 0, Number($('wind').value));
  timer.update(ctx.currentTime, { running: !!train && !(music && set.running), suite: 'sorrel', track: 'path', train }, (n) => { if (n.part === 'joint') sfx.joint(n); });
  if (!music) return;
  music.setIntensity(set.locks);
  music.update({ running: set.running, suite: set.suite, track: set.track, chase: set.chase, dark: set.dark && set.track !== 'boss' && set.track !== 'mid', show: set.show, train, drive: set.throttle });
  const s = music.state, m = meter();
  $('readout').textContent = `bar ${s.bar}   drive ${s.drive.toFixed(2)}   intensity ${s.level.toFixed(2)}${s.phase2 ? '   second phase' : ''}${s.under ? '   under a scene' : ''}   peak ${m.peak.toFixed(2)}   rms ${m.rms.toFixed(3)}`;
}
function frame() { requestAnimationFrame(frame); tick(); }
requestAnimationFrame(frame);
setInterval(tick, 50);                        // a hidden page draws no frames

$('play').addEventListener('click', async () => { await start(); set.running = !set.running; draw(); });
const throttle = $('throttle'), locks = $('locks');
throttle.min = CFG.THROTTLE_MIN; throttle.max = CFG.THROTTLE_MAX + CFG.BOOST_ADD; throttle.step = 0.05; throttle.value = set.throttle;
locks.value = set.locks;
const show = () => { $('throttleV').textContent = `${Number(set.throttle).toFixed(2)}x${set.throttle > CFG.THROTTLE_MAX ? ' boost' : ''}`; $('locksV').textContent = Number(set.locks).toFixed(2); };
throttle.addEventListener('input', () => { set.throttle = Number(throttle.value); show(); draw(); });
locks.addEventListener('input', () => { set.locks = Number(locks.value); show(); draw(); });
const send = (type, more = {}) => { if (music) music.consume([{ type, ...more }]); };
$('phase').addEventListener('click', () => send('phase'));
$('fresh').addEventListener('click', () => send('arena'));
$('down').addEventListener('click', () => send('bossdown', { kind: 'warden' }));
$('again').addEventListener('click', () => send('clear'));
$('dark').addEventListener('click', () => { set.dark = !set.dark; draw(); });
$('chase').addEventListener('click', () => { set.chase = !set.chase; draw(); });
$('scene').addEventListener('click', () => { set.show = !set.show; draw(); });
// The story's two sounds, which need no music: Tone need not have loaded.
// (start() has made the context and master before it waits for Tone.)
$('helm').addEventListener('click', () => { start(); helmVoice(ctx, master); });
$('radio').addEventListener('click', () => { start(); radioClick(ctx, master); });
// Every sound of the game, which need no music either.
$('sounds').replaceChildren(...Object.entries(SAMPLES).map(([group, list]) => {
  const row = document.createElement('div'), label = document.createElement('span'), buttons = document.createElement('span');
  row.className = 'group';
  label.className = 'label';
  label.textContent = group;
  buttons.className = 'row';
  buttons.append(...list.map((e) => button(sampleName(e), () => { start(); sfx.play(e); })));
  row.append(label, buttons);
  return row;
}));
$('wheels').addEventListener('input', () => { start(); });      // tick() plays them
for (const id of ['fire', 'wind']) $(id).addEventListener('input', () => { start(); sfx[id](Number($(id).value)); });
show();
draw();

window.jukebox = { set, meter, music: null, sfx: null, get ctx() { return ctx; }, start, tick };
