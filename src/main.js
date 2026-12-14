// main.js — boots the game and runs the loop: read input, step the
// simulation at a fixed rate, hand its events to the view, sound and HUD.
// The view loads its models first; until then the start screen says so. A
// key on the start screen brings up the launch briefing; a key there launches.
// Whichever of keyboard, gamepad and touch screen was used last is the one
// the cards and notes name the buttons of.
//
// It also keeps the save (src/save.js): a run pays salvage, the hangar spends
// it on parts, and the parts fitted decide the mech's loadout and the threat
// rating of the next run. The hangar is reached from the briefing and from a
// result card, and left by launching.

import { CFG } from './config.js';
import { makeRail } from './rail.js';
import { makeStage, ARENAS, STAGE_COUNT } from './stage.js';
import { createSim, step } from './sim.js';
import { SLOTS, buy, loadout, threat, payout } from './parts.js';
import { loadSave, storeSave } from './save.js';
import { pilot } from './pilot.js';
import { createView } from './render.js';
import { createInput } from './input.js';
import { controlText } from './controls.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';

// For development: ?arena=deck ends the stage with one of the arenas that has
// no stage of its own yet, and a run begins inside it. Key 7 goes there and
// comes back. Such a run is practice.
//
// Which stage is flown is in the address too, for now: ?stage=2. Key 9 goes
// to the next one, round to the first. (Choosing a stage from the game, and
// earning the next by clearing one, is still to come.)
const query = new URLSearchParams(window.location.search);
const trialArena = query.get('arena'), asked = Number(query.get('stage'));
const STAGE_NUMBER = Number.isInteger(asked) && asked >= 1 && asked <= STAGE_COUNT ? asked : 1;
const stage = makeStage(STAGE_NUMBER, Object.hasOwn(ARENAS, trialArena || '') ? { arena: trialArena } : {});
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

// The browser may refuse storage altogether (some private windows do); then
// the save lasts as long as the page.
let storage = null;
try { storage = window.localStorage; } catch { /* not allowed */ }
const save = loadSave(storage);
// What the parts fitted make of the next run.
const kit = () => ({ loadout: loadout(save.parts), threat: threat(STAGE_NUMBER, save.parts) });

let sim = createSim(stage, kit());
let mode = 'splash';         // 'splash' | 'title' | 'play' | 'pause' | 'over' | 'hangar'
let quietUntil = 0;          // until then a card takes no press: the one that brought it up was for something else
let sideOn = false;
let autopilot = false;
let arenaSwap = false;       // arena controls: false = W/S forward and back, throttle keys climb; true = the other way
let practice = false;        // a run begun part-way, or flown by the autopilot, pays no salvage
let cursor = 0;              // the row chosen in the hangar; the one after the last slot is Launch

function begin(startS = 0) {
  sim = createSim(stage, { startS, startArena: stage.trial, ...kit() });
  practice = startS > 0 || autopilot || stage.trial;
  mode = 'play';
  hud.reset();
  hud.card(null);
}

// From a card only (pause, a result, the hangar): in play its key is too near
// the blade's to be allowed to throw a run away.
function restart() { if (mode === 'pause' || mode === 'over' || mode === 'hangar') begin(); }
function pause() {
  if (mode === 'play') { mode = 'pause'; hud.card('pause'); }
  else if (mode === 'pause') { mode = 'play'; hud.card(null); }
}

// A run has ended: bank what it paid, and show the result.
function settle() {
  const pay = payout(sim);
  if (practice) pay.total = pay.kept = pay.bonus = 0;
  pay.practice = practice;
  save.salvage += pay.total;
  save.runs++;
  if (pay.clear) save.clears++;
  save.best = Math.max(save.best, Math.round(sim.score));
  storeSave(storage, save);
  mode = 'over';
  quietUntil = performance.now() + 700;   // a last press for the lasers must not open the hangar
  hud.card(sim.state, sim, { payout: pay, salvage: save.salvage });
}

// --- The hangar ---------------------------------------------------------------
// The mech hangs where it was, wearing what is fitted, with the list beside it.
function showHangar() {
  hud.card('hangar', null, { salvage: save.salvage, threat: threat(STAGE_NUMBER, save.parts), parts: save.parts, cursor });
}
function dress() {
  const s = sim.player.s;
  sim = createSim(stage, kit());
  sim.player.s = sim.player.ps = Math.min(s, 1100);
}
// The hangar opens from the briefing and from a result. True if it did.
function openHangar() {
  if ((mode !== 'title' && mode !== 'over') || performance.now() < quietUntil) return false;
  audio.start();
  mode = 'hangar';
  cursor = SLOTS.length;
  dress();
  showHangar();
  return true;
}
function menu(step) {
  if (mode !== 'hangar') return;
  cursor = (cursor + step + SLOTS.length + 1) % (SLOTS.length + 1);
  audio.consume([{ type: 'tick' }]);
  showHangar();
}
// Take a row of the list: fit that slot's next mark, or launch.
function pick(i) {
  if (mode !== 'hangar') return;
  cursor = i;
  if (i >= SLOTS.length) { begin(); return; }
  if (buy(save, SLOTS[i].id)) {
    storeSave(storage, save);
    dress();
    const fitted = [{ type: 'fitted' }, { type: 'pickup', kind: 'power' }];
    view.consume(fitted, sim);
    audio.consume(fitted.slice(0, 1));
  } else audio.consume([{ type: 'refused' }]);
  showHangar();
}

let text;                    // what the controls are called on the device in use
const input = createInput({
  any() {
    audio.start();
    if (mode === 'splash') {
      mode = 'title';
      hud.card('title', null, { threat: sim.threat });
      quietUntil = performance.now() + 450;
    } else if (mode === 'title' && performance.now() >= quietUntil) begin();
  },
  hangar: openHangar,
  menu,
  confirm() { pick(cursor); },
  gesture() { audio.start(); },
  camera() { sideOn = !sideOn; },
  restart,
  pause,
  // A gamepad's start button: pause and carry on, go again from a result, or
  // launch from the hangar.
  start() { if (mode === 'over' || mode === 'hangar') begin(); else pause(); },
  // ...and its top face button, which only works from a card: it restarts
  // from the pause card, and opens the hangar from the briefing or a result.
  menuRestart() { if (mode === 'pause') { begin(); return true; } return openHangar(); },
  device(d) { text = controlText(d); hud.controls(d, text); },
  mute() { audio.toggleMute(); },
  autopilot() { autopilot = !autopilot; if (autopilot) practice = true; },
  arenaSwap() { arenaSwap = !arenaSwap; },
  // Number keys start at the beginning of a section (a little before it).
  // On stage 1 the one after the last section loads the duel on the carrier's
  // deck by itself, or leaves it. 9 is the next stage.
  jump(i) {
    if (i === 8) window.location.search = `?stage=${STAGE_NUMBER % STAGE_COUNT + 1}`;
    else if (stage.trial) { if (i === 6) window.location.search = ''; }
    else if (i === stage.sections.length && STAGE_NUMBER === 1) window.location.search = '?arena=deck';
    else if (stage.sections[i] && !stage.trial) begin(Math.max(0, stage.sections[i].from - 120));
  },
});

text = controlText(input.device);
hud.controls(input.device, text);
hud.actions({ resume: pause, restart, hangar: openHangar, pick });
hud.card('splash');

// Side-on, the keys follow the screen: left/right is along the level (the
// throttle), and the throttle keys move the mech away from and towards the
// camera. Up and down are the same in both views.
const mapped = {};
function sideOnControls(held) {
  Object.assign(mapped, held);        // the buttons are the same in every view
  mapped.x = -held.throttle;          // forward key = away from the camera
  mapped.y = held.y;
  mapped.throttle = held.x;
  return mapped;
}

// In the arena W A S D moves the mech over the ground, as seen from behind it:
// W / S forward and back (towards and away from the boss), A / D left and
// right (which circles it). The throttle keys climb and dive; diving onto the
// floor lands. V swaps the two pairs, for comparison.
function arenaControls(held) {
  Object.assign(mapped, held);
  mapped.y = arenaSwap ? held.y : held.throttle;
  mapped.throttle = arenaSwap ? held.throttle : held.y;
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
      if (sim.state !== 'play') { settle(); break; }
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
  input.showPlayer(sim.player);
  audio.update(sim.mode === 'arena' ? (sim.player.grounded ? 0.45 : 0.6 + sim.player.speed / 90) : sim.player.mult, mode === 'play', sim.mode === 'arena' && !!sim.boss);
  // Behind the start screen and the launch briefing the level drifts by.
  // In the hangar the mech hangs still, and the camera comes in close.
  const front = mode === 'splash' || mode === 'title';
  if (front) { sim.player.s = (sim.player.s + 25 * dt) % 1100; }
  view.render(sim, mode === 'pause' ? 0 : dt, sideOn, mode === 'hangar' ? 'hangar' : front ? 'title' : false, mode === 'hangar' ? hud.clear() : 0);
}
requestAnimationFrame(frame);

// For poking at from the console, and for automated play-testing.
window.argent = {
  get sim() { return sim; },
  stage, rail, view, CFG, input, save,
  begin, openHangar, pick,
  get mode() { return mode; },
  set autopilot(v) { autopilot = !!v; if (autopilot) practice = true; },
  set sideOn(v) { sideOn = !!v; },
};
