// main.js — boots the game and runs the loop: read input, step the
// simulation at a fixed rate, hand its events to the view, sound and HUD.
// The view loads its models first; until then the start screen says so. A
// key on the start screen brings up the launch briefing; a key there launches.
// Whichever of keyboard, gamepad and touch screen was used last is the one
// the cards and notes name the buttons of.

import { CFG } from './config.js';
import { makeRail } from './rail.js';
import { makeStage } from './stage.js';
import { createSim, step } from './sim.js';
import { pilot } from './pilot.js';
import { createView } from './render.js';
import { createInput } from './input.js';
import { controlText } from './controls.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';

const stage = makeStage();
const rail = makeRail(stage.railPoints, 2, stage.arena.entryS);   // the path ends at the arena's gate
const hud = createHud(stage);
hud.card('loading');
const audio = createAudio();
let view;
try {
  view = await createView(document.getElementById('game'), stage, rail);
} catch (err) {
  hud.card('failed');
  throw err;
}

let sim = createSim(stage);
let mode = 'splash';         // 'splash' | 'title' | 'play' | 'pause' | 'over'
let quietUntil = 0;          // the press that leaves the start screen must not also launch
let sideOn = false;
let autopilot = false;
let arenaSwap = false;       // arena controls: false = W/S forward and back, throttle keys climb; true = the other way

function begin(startS = 0) {
  sim = createSim(stage, { startS });
  mode = 'play';
  hud.reset();
  hud.card(null);
}

function restart() { if (mode !== 'splash' && mode !== 'title') begin(); }
function pause() {
  if (mode === 'play') { mode = 'pause'; hud.card('pause'); }
  else if (mode === 'pause') { mode = 'play'; hud.card(null); }
}

let text;                    // what the controls are called on the device in use
const input = createInput({
  any() {
    audio.start();
    if (mode === 'splash') {
      mode = 'title';
      hud.card('title');
      quietUntil = performance.now() + 450;
    } else if (mode === 'title' && performance.now() >= quietUntil) begin();
  },
  gesture() { audio.start(); },
  camera() { sideOn = !sideOn; },
  restart,
  pause,
  // A gamepad's start button: pause and carry on, or go again from a result.
  start() { if (mode === 'over') begin(); else pause(); },
  // ...and its restart button, which only works from a card.
  menuRestart() { if (mode === 'pause' || mode === 'over') begin(); },
  device(d) { text = controlText(d); hud.controls(d, text); },
  mute() { audio.toggleMute(); },
  autopilot() { autopilot = !autopilot; },
  arenaSwap() { arenaSwap = !arenaSwap; },
  // Number keys start at the beginning of a section (a little before it).
  jump(i) { if (stage.sections[i]) begin(Math.max(0, stage.sections[i].from - 120)); },
});

text = controlText(input.device);
hud.controls(input.device, text);
hud.actions({ resume: pause, restart });
hud.card('splash');

// Side-on, the keys follow the screen: left/right is along the level (the
// throttle), and the throttle keys move the mech away from and towards the
// camera. Up and down are the same in both views.
const mapped = { x: 0, y: 0, throttle: 0, fire: false, dash: false };
function sideOnControls(held) {
  mapped.x = -held.throttle;          // forward key = away from the camera
  mapped.y = held.y;
  mapped.throttle = held.x;
  mapped.fire = held.fire; mapped.dash = held.dash;
  return mapped;
}

// In the arena W A S D moves the mech over the ground, as seen from behind it:
// W / S forward and back (towards and away from the boss), A / D left and
// right (which circles it). The throttle keys climb and dive; diving onto the
// floor lands. V swaps the two pairs, for comparison.
function arenaControls(held) {
  mapped.x = held.x;
  mapped.y = arenaSwap ? held.y : held.throttle;
  mapped.throttle = arenaSwap ? held.throttle : held.y;
  mapped.fire = held.fire; mapped.dash = held.dash;
  return mapped;
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (mode === 'play') {
    acc += dt;
    const raw = input.read();
    while (acc >= CFG.STEP) {
      // Re-mapped every step: the arena can begin part-way through a frame.
      const held = sim.mode === 'arena' ? arenaControls(raw) : sideOn ? sideOnControls(raw) : raw;
      step(sim, autopilot ? pilot(sim) : held, CFG.STEP);
      acc -= CFG.STEP;
      if (sim.events.length) {
        view.consume(sim.events, sim);
        audio.consume(sim.events);
        hud.consume(sim.events);
        sim.events.length = 0;
      }
      if (sim.state !== 'play') {
        mode = 'over';
        hud.card(sim.state, sim);
        break;
      }
    }
  } else {
    input.read();            // keeps gamepad buttons working on the cards
    acc = 0;
  }
  input.setPlaying(mode === 'play');
  input.setView(sim.mode === 'arena' ? 'arena' : sideOn ? 'side' : 'path');

  const notes = [];
  const arenaNote = sim.mode === 'arena' && text.arena(arenaSwap);
  if (arenaNote) notes.push(arenaNote);
  if (sideOn && sim.mode !== 'arena') notes.push(text.sideOn);
  if (autopilot) notes.push(text.autopilot);
  hud.update(sim, notes, view.bossScreen);
  audio.update(sim.mode === 'arena' ? (sim.player.grounded ? 0.45 : 0.6 + sim.player.speed / 90) : sim.player.mult, mode === 'play', sim.mode === 'arena' && !!sim.boss);
  // Behind the start screen and the launch briefing the level drifts by.
  const front = mode === 'splash' || mode === 'title';
  if (front) { sim.player.s = (sim.player.s + 25 * dt) % 1100; }
  view.render(sim, mode === 'pause' ? 0 : dt, sideOn, front);
}
requestAnimationFrame(frame);

// For poking at from the console, and for automated play-testing.
window.argent = {
  get sim() { return sim; },
  stage, rail, view, CFG, input,
  begin,
  get mode() { return mode; },
  set autopilot(v) { autopilot = !!v; },
  set sideOn(v) { sideOn = !!v; },
};
