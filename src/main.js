// main.js — boots the game and runs the loop: read input, step the
// simulation at a fixed rate, hand its events to the view, sound and HUD.
// The view loads its models first; until then the start screen says so. A
// key on the start screen brings up the stage menu; taking a stage there brings
// up its launch briefing; and a key there launches.
// Whichever of keyboard, gamepad and touch screen was used last is the one
// the cards and notes name the buttons of.
//
// It also keeps the save (src/save.js): a run pays salvage, the hangar spends
// it on parts, and the parts fitted decide the mech's loadout and the threat
// rating of the next run. The hangar is reached from the briefing, the stage
// menu and a result card, and left by launching. Clearing a stage opens the
// next one in the stage menu, which can be reached from any card.

import { CFG } from './config.js';
import { makeRail } from './rail.js';
import { makeStage, ARENAS, PATHS, STAGE_COUNT, STAGE_LAST, STAGE_NAMES } from './stage.js';
import { createSim, step } from './sim.js';
import { cutPower, restorePower } from './power.js';
import { fireBehind } from './escape.js';
import { SLOTS, buy, loadout, threat, payout } from './parts.js';
import { loadSave, storeSave, record, stageOpen, furthest, stageMenu } from './save.js';
import { pilot } from './pilot.js';
import { createView } from './render.js';
import { createInput } from './input.js';
import { controlText } from './controls.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { intensity, scene } from './score.js';

// For development: ?arena=deck (or plaza) ends the stage with one of the
// arenas that has no stage of its own yet, and a run begins inside it. Keys 7
// and 8 go to those two and come back. ?path=street (key 0) is the same for a
// stretch of path that has no stage yet. Such a run is practice, and key O cuts
// the mech's power there, to try what that is like.
//
// The page builds one stage, and loads again to change it. Which one: the
// furthest that is open (save.js), unless the address says otherwise. The
// stage menu (and key 9, the next open one) loads the page with ?stage=2&brief,
// which comes up at that stage's briefing. ?stage=2 by itself is also for
// development: it asks nothing about what is open. It also reaches a stage put
// together and not in the menu yet (?stage=6), which is practice.
const query = new URLSearchParams(window.location.search);
const trialArena = query.get('arena'), trialPath = query.get('path'), asked = Number(query.get('stage'));
// The browser may refuse storage altogether (some private windows do); then
// the save lasts as long as the page.
let storage = null;
try { storage = window.localStorage; } catch { /* not allowed */ }
const save = loadSave(storage);
const STAGE_NUMBER = Number.isInteger(asked) && asked >= 1 && asked <= STAGE_LAST ? asked : trialArena || trialPath ? 1 : furthest(save, STAGE_COUNT);
const stage = makeStage(STAGE_NUMBER, Object.hasOwn(PATHS, trialPath || '') ? { path: trialPath } : Object.hasOwn(ARENAS, trialArena || '') ? { arena: trialArena } : {});
const intoStorm = stage.sections.find((q) => q.look === 'storm');   // where the path goes into a storm, if it does
const rail = makeRail(stage.railPoints, 2, stage.arenas.at(-1).entryS);   // the path ends at the last arena's gate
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

// What the parts fitted make of the next run.
const kit = () => ({ loadout: loadout(save.parts), threat: threat(STAGE_NUMBER, save.parts) });

let sim = createSim(stage, kit());
let mode = 'splash';         // 'splash' | 'stages' | 'title' | 'play' | 'pause' | 'ending' | 'over' | 'hangar'
let quietUntil = 0;          // until then a card takes no press: the one that brought it up was for something else
// The end of the game (a stage with an `ending`): the last picture is up by
// itself until cardAt, or a press after skipAt, and then the result comes up
// over it (result: what hud.card is to be handed).
let cardAt = 0, skipAt = 0, result = null;
let sideOn = false;
let autopilot = false;
let arenaSwap = false;       // arena controls: false = W/S forward and back, throttle keys climb; true = the other way
let practice = false;        // a run begun part-way, or flown by the autopilot, pays no salvage
let stageAt = STAGE_NUMBER;  // the stage chosen in the stage menu
let cursor = 0;              // the row chosen in the hangar; the one after the last slot is Launch
// A mech lost past one of the stage's places (stage 4's far door, stage 6's
// lift-off and the core's gate) may take it again from there (escape.js).
// What it had at the place, what the lost run banked, how many have been
// lost, and whether it was practice. Kept by the page only: the hangar, the
// stage menu or the whole stage again gives it up.
let again = null;

// more: { from, lost } for a run picked up at a place; practice, to make it
// pay nothing whatever it is.
function begin(startS = 0, more = {}) {
  sim = createSim(stage, { startS, startArena: stage.trial === 'arena', ...kit(), ...more });
  practice = (startS > 0 && !more.from) || autopilot || stage.trial || !!more.practice;
  if (!more.from || more.practice) again = null;
  mode = 'play';
  hud.reset();
  hud.card(null);
}
function takeAgain() { begin(0, { from: again.from, lost: again.lost, practice: again.practice }); }

// From a card only (pause, a result, the hangar): in play its key is too near
// the blade's to be allowed to throw a run away. From a mech lost past a place,
// it takes that again; from the pause card it begins what is being flown.
function restart() {
  if (mode === 'over' && performance.now() < quietUntil) return;     // the press that brought the result up
  if ((mode === 'over' && again) || (mode === 'pause' && sim.picked && again)) takeAgain();
  else if (mode === 'pause' || mode === 'over' || mode === 'hangar') begin();
}
function pause() {
  if (mode === 'play') { mode = 'pause'; hud.card('pause'); }
  else if (mode === 'pause') { mode = 'play'; hud.card(null); }
}

// A run has ended: bank what it paid, and show the result.
function settle() {
  const pay = payout(sim, sim.picked && again ? again.banked : 0);
  if (practice) pay.total = pay.kept = pay.bonus = 0;
  pay.practice = practice;
  save.salvage += pay.total;
  // Lost past a place: it can be taken again from there (as practice, if this was).
  if (sim.state === 'dead' && sim.kept && !autopilot) again = { from: sim.kept, banked: pay.banked + pay.kept, lost: sim.lost + 1, practice };
  else again = null;
  // Practice opens nothing, and sets no best.
  const first = !practice && record(save, STAGE_NUMBER, { clear: pay.clear, score: sim.score });
  storeSave(storage, save);
  // The stage menu comes up on the one this has opened, if it is in the game.
  const opened = first && STAGE_NUMBER < STAGE_COUNT ? STAGE_NAMES[STAGE_NUMBER] : null;
  stageAt = opened ? STAGE_NUMBER + 1 : STAGE_NUMBER;
  result = [sim.state, sim, { payout: pay, salvage: save.salvage, opened, again: again && stage.places[again.from.place].name }];
  // The game's end: the last picture first, by itself (render.js draws it).
  if (sim.state === 'clear' && stage.ending) {
    mode = 'ending';
    const now = performance.now();
    cardAt = now + CFG.END_CARD * 1000; skipAt = now + CFG.END_SKIP * 1000;
    hud.card('ending');
  } else showResult();
}
function showResult() {
  mode = 'over';
  quietUntil = performance.now() + 700;   // a last press for the lasers must not open the hangar
  hud.card(...result);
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
// The hangar opens from the briefing, the stage menu and a result. True if it did.
function openHangar() {
  if ((mode !== 'title' && mode !== 'over' && mode !== 'stages') || performance.now() < quietUntil) return false;
  audio.start();
  again = null;
  mode = 'hangar';
  cursor = SLOTS.length;
  dress();
  showHangar();
  return true;
}
function menu(step) {
  if (mode === 'stages') { moveStage(step * hud.stageColumns()); return; }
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

// --- The stage menu -------------------------------------------------------------
function showStages() { hud.card('stages', null, { menu: stageMenu(save, STAGE_NAMES), cursor: stageAt }); }
function briefing() {
  mode = 'title';
  hud.card('title', null, { threat: sim.threat });
  quietUntil = performance.now() + 450;
}
// It comes up after the start screen, and opens from any card. Opened from the
// pause card it leaves the run. True if it did.
function openStages() {
  if (mode === 'splash' || mode === 'play' || mode === 'ending' || mode === 'stages' || performance.now() < quietUntil) return false;
  audio.start();
  // The trial of a fight is not a stage: leave it.
  if (stage.trial) { window.location.replace(window.location.pathname); return true; }
  if (mode === 'title') stageAt = STAGE_NUMBER;
  again = null;
  mode = 'stages';
  dress();
  showStages();
  return true;
}
// Along the tiles; a step that would leave them is not taken.
function moveStage(step) {
  if (mode !== 'stages' || performance.now() < quietUntil) return;
  const to = stageAt + step;
  if (to < 1 || to > save.stages.length) return;
  stageAt = to;
  audio.consume([{ type: 'tick' }]);
  showStages();
}
function loadStage(n) { window.location.replace(`${window.location.pathname}?stage=${n}&brief`); }
// Take a stage: its briefing, if it is open.
function choose(n) {
  if (mode !== 'stages' || performance.now() < quietUntil) return;
  stageAt = n;
  showStages();
  if (n > STAGE_COUNT || !stageOpen(save, n)) { audio.consume([{ type: 'refused' }]); hud.refuse(n); }
  else if (n === STAGE_NUMBER) briefing();
  else loadStage(n);
}

let text;                    // what the controls are called on the device in use
const input = createInput({
  any() {
    audio.start();
    if (mode === 'splash') {
      if (stage.trial) { briefing(); return; }
      mode = 'stages';
      showStages();
      quietUntil = performance.now() + 450;
    } else if (mode === 'title' && performance.now() >= quietUntil) begin();
    else if (mode === 'ending' && performance.now() >= skipAt) showResult();
  },
  hangar: openHangar,
  stages: openStages,
  menu,
  side: moveStage,
  // On the card of a mech lost past a place, the whole stage again.
  confirm() {
    if (mode === 'stages') choose(stageAt);
    else if (mode === 'over' && again) { if (performance.now() >= quietUntil) begin(); }
    else pick(cursor);
  },
  gesture() { audio.start(); },
  // Held at a fight on the path the stage has the camera, until it is over.
  camera() { if (sim.mode !== 'held') sideOn = !sideOn; },
  restart,
  pause,
  // A gamepad's start button: pause and carry on, go again from a result, or
  // launch from the hangar.
  start() {
    if (mode === 'over' && performance.now() < quietUntil) return;
    if (mode === 'over' && again) takeAgain(); else if (mode === 'over' || mode === 'hangar') begin(); else pause();
  },
  // ...and its top face button, which only works from a card: it restarts
  // from the pause card, and opens the hangar from the briefing or a result.
  menuRestart() { if (mode === 'pause') { begin(); return true; } return openHangar(); },
  device(d) { text = controlText(d); hud.controls(d, text); },
  mute() { audio.toggleMute(); },
  autopilot() { autopilot = !autopilot; if (autopilot) practice = true; },
  arenaSwap() { arenaSwap = !arenaSwap; },
  power() {
    if (mode !== 'play' || !stage.trial) return;
    if (sim.player.power) cutPower(sim, CFG.POWER_OUT); else restorePower(sim);
  },
  // Number keys start at the beginning of a section (a little before it).
  // On stage 1, or a trial, the ones after the last section load the arenas that can be
  // tried by themselves, the carrier's deck and then the plaza, or leave the
  // one that is up; and 0 does the same for the street. 9 is the next stage
  // that is open, round to the first.
  jump(i) {
    if (i === 8) {
      let n = STAGE_NUMBER;
      do n = n % STAGE_COUNT + 1; while (!stageOpen(save, n));
      if (n !== STAGE_NUMBER) loadStage(n);
    } else if (mode === 'stages' || mode === 'hangar' || mode === 'ending') return;      // a list or the last picture is up: nothing to jump about in
    else if ((stage.trial || STAGE_NUMBER === 1) && !stage.sections[i] && Object.keys(ARENAS)[i - 6]) {
      const to = Object.keys(ARENAS)[i - 6];
      window.location.search = to === trialArena ? '' : `?arena=${to}`;
    }
    else if ((stage.trial || STAGE_NUMBER === 1) && i === -1) window.location.search = stage.trial === 'path' ? '' : `?path=${Object.keys(PATHS)[0]}`;
    // Past one of the stage's places (stage 4's far door, stage 6's far rim),
    // as a run picked up at the last of them before it.
    else if (stage.sections[i] && stage.trial !== 'arena' && stage.places.some((q) => q.s <= stage.sections[i].from)) {
      const p = sim.player, place = stage.places.findLastIndex((q) => q.s <= stage.sections[i].from);
      begin(stage.sections[i].from - 120, { from: { place, hull: p.maxHull, shield: p.shieldMax, weapon: p.weapon, score: 0, salvage: 0, kills: 0 }, practice: true });
    }
    else if (stage.sections[i] && stage.trial !== 'arena') begin(Math.max(0, stage.sections[i].from - 120));
  },
});

text = controlText(input.device);
hud.controls(input.device, text);
hud.actions({ resume: pause, restart, whole: () => { if (mode === 'over') begin(); }, hangar: openHangar, stages: openStages, pick, choose });
// Chosen in the stage menu, it goes straight to its briefing; and the address
// is put back, so that loading the page again starts as usual.
if (query.has('brief')) { window.history.replaceState(null, '', window.location.pathname); briefing(); } else hud.card('splash');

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
  advance(dt);
}
// The game and its picture, dt seconds on.
function advance(dt) {
  if (mode === 'play') {
    acc += dt;
    const raw = input.read();
    while (acc >= CFG.STEP) {
      // Re-mapped every step: the arena can begin part-way through a frame.
      // Held at a fight on the path the controls are an arena's, turned to
      // face the boss as the mech is: W / S towards it and away, A / D along
      // it, and the throttle keys climb and dive.
      // In the box before the hangar door they are the path's: the throttle
      // keys are nearer and further there.
      const boxed = sim.mode === 'held' && sim.hold.box;
      const want = boxed ? raw : sim.mode === 'arena' || sim.mode === 'held' ? arenaControls(raw) : sideOn ? sideOnControls(raw) : raw;
      step(sim, autopilot ? pilot(sim) : want, CFG.STEP);
      acc -= CFG.STEP;
      if (sim.events.length) {
        view.consume(sim.events, sim);
        audio.consume(sim.events);
        hud.consume(sim.events, sim);
        sim.events.length = 0;
      }
      if (sim.state !== 'play') { settle(); break; }
    }
  } else {
    input.read();            // keeps gamepad buttons working on the cards
    acc = 0;
    if (mode === 'ending' && performance.now() >= cardAt) showResult();
  }
  input.setPlaying(mode === 'play');
  input.setParts(!!(sim.boss && sim.boss.parts));
  input.setRunning(sim.mode === 'path' && !sim.player.power);
  const boxed = sim.mode === 'held' && sim.hold.box;
  input.setView(boxed ? 'box' : sim.mode === 'arena' || sim.mode === 'held' ? (sim.player.power ? 'arena' : 'foot') : sideOn ? 'side' : 'path');

  const notes = [];
  const arenaNote = boxed ? text.box : (sim.mode === 'arena' || sim.mode === 'held') && text.arena(arenaSwap);
  if (arenaNote) notes.push(arenaNote);
  // The first time at the hangar door, until its barrier first comes down: it takes two.
  if (boxed && sim.boss && sim.boss.windows === 0 && !sim.boss.broken) notes.unshift(text.doorNote);
  if (arenaNote && sim.boss && sim.boss.parts && text.lockNote) notes.push(text.lockNote);
  // The first time the hall's rival goes down, what to do about it.
  if (sim.boss && sim.boss.kind === 'hall' && sim.boss.state === 'down' && sim.boss.downs === 1) notes.push(text.downNote);
  if (sim.mode === 'held') notes.unshift(boxed ? text.doorHeld : text.heldNote);
  if (sideOn && sim.mode === 'path') notes.push(text.sideOn);
  if (autopilot) notes.push(text.autopilot);
  hud.update(sim, notes, view.bossScreen, sim.mode === 'arena' || sim.mode === 'held' ? text.jump(arenaSwap) : text.run);
  input.showPlayer(sim.player);
  const behind = fireBehind(sim);
  // In the storm the wind blows, until the mech is up out of it; and on the
  // way into it (a section whose look is 'storm'), rising as it goes in.
  const wind = sim.stage.arena.sand && sim.mode === 'arena' ? Math.max(0, Math.min(1, (sim.stage.arena.topY + 6 - sim.player.y) / 12))
    : intoStorm && sim.mode === 'path' ? 0.8 * Math.max(0, Math.min(1, (sim.player.s - intoStorm.from + 150) / 250)) : 0;
  // The music: which of the stage's tracks the moment wants, how fast, and
  // how many locks the mech has (score.js).
  audio.update({
    mult: sim.mode !== 'path' ? (sim.player.grounded ? 0.45 : 0.6 + sim.player.speed / 90) : sim.player.mult,
    running: mode === 'play', ...scene(sim, sim.stage), intensity: intensity(sim),
    fire: Number.isFinite(behind) ? Math.max(0, 1 - behind / (CFG.FIRE_WARN * 2.5)) : 0, wind,
  });
  // Behind the start screen and the launch briefing the level drifts by.
  // In the hangar the mech hangs still, and the camera comes in close.
  const front = mode === 'splash' || mode === 'title' || mode === 'stages';
  if (front) { sim.player.s = (sim.player.s + 25 * dt) % 1100; }
  view.render(sim, mode === 'pause' ? 0 : dt, sideOn, mode === 'hangar' ? 'hangar' : front ? 'title' : false, mode === 'hangar' ? hud.clear() : 0);
}
requestAnimationFrame(frame);

// For poking at from the console, and for automated play-testing.
window.argent = {
  get sim() { return sim; },
  stage, rail, view, CFG, input, save,
  begin, openHangar, openStages, pick, choose, restart,
  get again() { return again; },
  cutPower(seconds) { cutPower(sim, seconds); }, restorePower() { restorePower(sim); },
  get mode() { return mode; },
  get music() { return audio.music; },   // once Tone has loaded: its state (score.js)
  set autopilot(v) { autopilot = !!v; if (autopilot) practice = true; },
  set sideOn(v) { sideOn = !!v; },
  advance,                   // step it by hand, where the page is given no frames of its own
};
