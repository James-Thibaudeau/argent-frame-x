// hud.js — the DOM heads-up display (hull, shield, weapon level, laser locks, score,
// progress or the boss's bar, speed), the things that pop up over it (section
// names, the boss warning, pickup messages), the start screen (the title
// picture, which also covers the loading) and the cards: launch briefing,
// pause, result, the stage menu, the options, and the hangar with its list of parts.
// The cards name the controls of whichever device is in use (controls()).
// The story's part of it: the orders on the launch briefing, the radio's line
// in its strip (comms()) and its log on the pause card, and a cutscene's bars,
// caption and words (scene()).

import { CFG } from './config.js';
import { ahead, underBarrage } from './sim.js';
import { underGun } from './rival.js';
import { warning } from './walker.js';
import { hallWarning } from './hall.js';
import { locoWarning } from './loco.js';
import { carWarning } from './battlecar.js';
import { crabWarning } from './crab.js';
import { doorWarning } from './door.js';
import { dishWarning } from './dish.js';
import { fireBehind, pathWarning } from './escape.js';
import { streetWarning } from './lancer.js';
import { trackWarning } from './track.js';
import { stoneWarning } from './rockfall.js';
import { debrisBehind, debrisWarning, heatWarning, inBurn } from './burn.js';
import { companionWarning } from './companion.js';
import { tooFar } from './body.js';
import { online } from './power.js';
import { SLOTS, nextMark, rank } from './parts.js';
import { CAST, ORDERS } from './story.js';
import { credits } from './credits.js';

const $ = (id) => document.getElementById(id);

// What each boss is called on the bar, the warning and the cards. parts: it is
// made of them; power: it can put the mech's out.
const FOES = {
  warden: { name: 'Reactor warden', short: 'Boss', end: 'destroyed', where: 'the reactor' },
  rival: { name: 'Rook Frame', short: 'Rook', end: 'beaten', where: 'the duel', down: 'Rook breaks off' },
  walker: { name: 'Walker', short: 'Walker', end: 'destroyed', where: 'the plaza', down: 'Walker destroyed', core: 'It is down: go for the core', parts: true, power: true },
  // Stage 4's: the rival, guarding the flagship's relays. The fight ends with
  // the third, and the stage at the end of the way out (`clear`).
  hall: { name: 'Rook Frame', short: 'Rook', end: 'outrun', where: 'the relay hall', down: 'Last relay gone: get out', clear: 'Out of the flagship, ahead of the fire', parts: true },
  // Stage 5's: the engine, fought for its main gun; the stage is clear once the
  // mech is up out of the storm.
  loco: { name: 'Engine', short: 'Engine', end: 'destroyed', where: 'the storm', down: 'Main gun destroyed', clear: 'Engine destroyed, and out of the storm', parts: true },
  // And its mid-boss, fought on the path (held.js): not an arena's.
  battlecar: { name: 'Battle car', short: 'Battle car', end: 'destroyed', where: 'the battle car', down: 'Battle car destroyed', parts: true },
  // Stage 6's hangar door, fought on the path with the rival (door.js): its
  // projectors and its shutter, and then the lens behind.
  door: { name: 'Hangar door', short: 'Door', end: 'broken', where: 'the hangar door', down: 'Into the ship', parts: true },
  // Stage 6's, in the core: its claws, then its face. Once the face is open
  // its bar has its name (`named`).
  crab: { name: 'Crab', short: 'Crab', end: 'destroyed', where: 'the core', down: 'Into the core', core: 'The face is open: hit the lens', parts: true, named: 'Helm' },
};

// What the box says of the hall's dangers (hall.js, hallWarning()) and of those
// on stage 4's path (escape.js, pathWarning()): as DANGERS.
const HALL = {
  fins: ['Fins locked on', 'dash off the line', 'clear of the lines'],
  aim: ['Fins aiming', 'keep moving'],
  arc: ['Arc coming down', 'leave the circle'],
  out: ['Get out', 'through the far door, ahead of the fire'],
};
// And of the engine's (loco.js, locoWarning()).
const ENGINE = {
  vent: ['Vents', 'get off that side of it'],
  rake: ['Main gun raking', 'climb or dive off the red sheet', 'clear of its sheet'],
  gun: ['Main gun locked on', 'dash off the line', 'clear of the line'],
  wing: ['Klaxon', 'drones coming: the hood is shutting'],
  aim: ['Main gun aiming', 'keep moving', 'clear of the line'],
};
// And of the battle car's (battlecar.js, carWarning()).
const CAR = {
  ram: ['Ram', 'get out of its way', 'clear of it'],
  cut: ['Ram out', 'cut it with the blade'],
  salvo: ['Missile rack', 'dash as they come down'],
  volley: ['Guns turning', 'be ready to dash'],
};
// And of the hangar door's (door.js, doorWarning()): the lens's two ways
// (gathering, burning) and the bar's (flat, upright) are told apart.
const DOOR = {
  lens: ['Lens gathering', 'get into the rival\'s shadow', 'in its shadow: stay there'],
  beam: ['Great laser', 'get into the rival\'s shadow', 'in its shadow: stay there'],
  bar: ['Bar of fire', 'climb or dive off the line', 'clear of it'],
  upright: ['Bar of fire', 'get off the line to one side', 'clear of it'],
  rush: ['Rival lining up', 'take out the other projector', 'yours has to go with it'],
  window: ['Barrier down', 'everything on the shutter'],
  volley: ['Battery turning', 'be ready to dash'],
  two: ['The door takes two', 'one projector is yours, one the rival\'s'],
};
// And of the crab's (crab.js, crabWarning()).
const CRAB = {
  beam: ['Great laser', 'get behind cover', 'in its shadow: stay there'],
  fall: ['Claw coming down', 'get out from under it'],
  snap: ['Claw snapping', 'get off the mark', 'clear of it'],
  scissors: ['Scissors', 'get over or under the cut', 'clear of the cut'],
  lasers: ['Claws locked on', 'dash off the line', 'clear of the lines'],
  aim: ['Claws aiming', 'keep moving'],
  volley: ['Guns round the lens', 'be ready to dash'],
};
// And of the rival's at the dish (dish.js, dishWarning()). What comes down off
// the dish is told as the deck's guns are, by its circle (FALLING).
const DISH = {
  cut: ['Great blade', 'over the cut, under it, or out of its reach', 'clear of the cut'],
  fins: ['Fins locked on', 'dash off the line', 'clear of the lines'],
  aim: ['Fins aiming', 'keep moving'],
  out: ['Way on', 'over the far rim'],
};
const FALLING = { panel: ['Panel falling', 'leave the circle'], arm: ['Feed arm coming down', 'get off the strip'], bowl: ['The dish is coming down', 'get out from under it'] };

// And of the rival's acts beside the mech on stage 6's climb (companion.js,
// companionWarning()): what is across the way, before and after its cut.
const CLIMB = {
  split: ['Stone across the way', 'the rival is going to cut it'],
  splitCut: ['Stone cut in two', 'through the gap'],
  girder: ['Frame across the way', 'the rival is going to cut it'],
  girderCut: ['Frame cut open', 'through the gap'],
  behind: ['From behind', 'the rival has them: take what is ahead'],
};

// And of the stones coming down stage 6's climb at the mech (rockfall.js,
// stoneWarning()), once it is in the way of one and its line has reached it.
const STONES = {
  stone: ['Stone coming down', 'off its line'],
  small: ['Stones coming down', 'break them, or off their line'],
};

// And of stage 6's burn (burn.js): wreckage that will catch the mech, once it
// is in its way and its line has reached it; and the heat, near full.
const BURN = {
  debris: ['Wreckage behind', 'off its line'],
  heat: ['Burning up', 'slow down to cool'],
};

// And of what comes down stage 5's train by the track (track.js, trackWarning()).
// Each is gone past one way only (its wayOf()): the words for it, and where
// the box's arrow points, in degrees round from up. Side-on, left and right are
// away from the camera and towards it, which no arrow on the screen can say.
const TRACK = { gantry: 'Signal gantry', tower: 'Loading tower', bridge: 'Bridge' };
const WAYS = {
  low: ['go low', 180], high: ['go high', 0], left: ['go left', 270], right: ['go right', 90],
  'low-left': ['go low, on the left', 225], 'low-right': ['go low, on the right', 135],
};
const WAYS_SIDE = {
  ...WAYS, left: ['go to the far side', null], right: ['go to the near side', null],
  'low-left': ['go low, on the far side', 180], 'low-right': ['go low, on the near side', 180],
};
// What the HUD's box calls a way that is closing, by its look: a door, or
// something coming down across it (stage 1's door has no look).
const CLOSING = { tree: 'Tree coming down', frame: 'Frame coming down', gantry: 'Gantry coming down', blastdoor: 'Blast door closing', baydoor: 'Bay door closing' };
const OUTSIDE = {
  rush: ['Rival rushing', 'dash off the line', 'clear of the line'],
  fire: ['Fire behind', 'throttle up'],
  curtain: ['Broadside', 'in its fire as you get there: change speed', 'dark as you get there'],
  beam: ['Broadside', 'go over or under it', 'clear of it'],
  plate: ['Bulkhead', 'shoot it down, or crash through'],
  breach: ['Cracked hull plate', 'shoot it down, or crash through'],
  behind: ['From behind', 'they fire once level'],
};

// What the box says of the walker's attacks (walker.js, warning()): its name,
// what to do about it, what it says once the mech is clear, and what there is to
// do about it on the walker's back, if that is something else.
const DANGERS = {
  foot: ['Foot coming down', 'get off the mark'],
  sweep: ['Sweep beam', 'get off the line', 'clear of the line'],
  pulse: ['Pulse', 'get behind cover', 'in cover: stay there', 'stay on its back'],
  salvo: ['Missiles coming', 'be ready to dash, or take cover', 'in cover: stay there'],
  missiles: ['Missiles homing', 'dash, or take cover'],
  slam: ['Leg coming down', 'get off the mark'],
  flail: ['Leg coming across', 'jump it', 'clear of it'],
};

// And of what is in the way in a section on foot (lancer.js, streetWarning()).
// names: controlText(). Of a lancer it speaks until this many have been cut down.
const STREET = {
  fall: ['Wreckage coming down', () => 'get out of the circle'],
  shields: ['Roadblock', (names) => `${names.cuts} a way through`],
  pike: ['Lancer', (names) => `${names.cuts} it, or sidestep`],
};
const LANCERS_TOLD = 2;

// The briefing for what is being tried by itself, an arena by the boss in it or
// a path: where it is, and what there is to know. names: controlText().
const TRIALS = {
  path: (names) => ['Blackout', `A trial of stage 3's run. The power goes, yours and theirs: run the street until it is back. ${names.run}. Orange edges say which way past a wreck. ${names.cuts} down lancers, and a way through roadblocks. Get out of the circles: wreckage is coming down. The walker is at the end. It pays nothing.`],
  rival: () => ['Carrier deck', 'A trial of the fight with the rival ace. A swing of the blade as its rush arrives turns it aside. It pays nothing.'],
  hall: (names) => ['Relay hall', `A trial of the fight in the flagship. The rival guards three relays, and while it stands they are warded. Break its guard to put it down, then break a relay before it gets up. ${names.lock}. Then out through the far door, ahead of the fire. It pays nothing.`],
  door: (names) => ['Starfall', `A trial of the hangar door, at the end of the seam, with the rival beside you. The mech holds in front of the door until it is down: you move as in an arena. A barrier over the shutter is held by two projectors, and it falls only while both are out: as the rival lines up on one, put out the other. ${names.lock}. Then everything on the shutter, until the barrier is back. Its batteries fire by turns, at you and at the rival; get off the line of a bar of fire; shoot down its fighters. Behind the shutter is a lens: get into the rival's shadow before it fires. It pays nothing.`],
  battlecar: (names) => ['Sorrel Flats', `A trial of the fight on the path, with the battle car. Coming up on it the mech turns to face its side, and holds beside it until it is beaten: you move towards it and away, along it, and up and down. What it fights with comes out of it: three gun ports in its side that fire by turns, two rams that punch out at you, and two missile racks up on its roof. ${names.lock}. Get out from in front of a ram when its plate is marked, then cut it with the blade while it hangs out; get up over the roof's height to hit the racks. Then on into the storm. It pays nothing.`],
  loco: (names) => ['Sorrel Flats', `A trial of the fight with the engine, in the storm. Only its main gun ends it, and the hood over the gun is shut while its drones are up: shoot down the wing, and it opens for a while. The lock is on one part at a time. ${names.lock}. The gun leads you: change course once its line locks. Its shells burst in a ring at the line's end. Every third turn it rakes all the way round at your height: climb or dive off the red sheet, or put a car between. Its vents scald what is close to its hull. The sand is no floor: there is nowhere to land but the train. It pays nothing.`],
  crab: (names) => ['The core', `A trial of the fight with the crab, under the rock. It is quick sideways and slow to turn: get round it. Destroy its two claws first; each one lost is thrown, and lies where it lands as cover. The lock is on one part at a time. ${names.lock}. Then its face opens. While the lens gathers it takes more from everything, but get behind cover before it fires: the great laser goes through the shield, and a rod stands only one of them. It pays nothing.`],
  walker: (names) => ['Central plaza', `A trial of the fight with the walker. Its hull turns all shots aside: destroy two legs, then the core in its back. The lock is on one part at a time. ${names.lock}. Every step sends out a ring. Its pulse puts your power out: take cover, or run and jump. Stay within ${CFG.WALKER_RANGE[0]} m, or your shots glance off and missiles come. It pays nothing.`],
};

export function createHud(stage) {
  // The boss of the arena the run is at (a stage may have two: stage.arenas).
  const foeOf = (sim) => FOES[(sim ? sim.stage : stage).arena.boss] || FOES.warden;
  let foe = foeOf(null);
  $('warningName').textContent = foe.name;
  const stageNo = String(stage.number).padStart(2, '0');
  $('splashRight').textContent = `Stage ${stageNo} · ${stage.name}`;
  const el = {
    hull: $('hull'), score: $('score'), mult: $('mult'), progress: $('progressFill'), section: $('section'),
    throttle: $('throttleFill'), setting: $('throttleSet'), speed: $('speed'), dash: $('dashFill'),
    boost: $('boostFill'), boostBar: $('boost'), throttleBox: $('throttleBox'),
    heat: $('heatFill'), heatBar: $('heat'), heatLabel: $('heatLabel'),
    progressBox: $('progressBox'), foeParts: $('foeParts'), arrow: $('bossArrow'), fire: $('fire'), fireFill: $('fireFill'), behind: $('behind'), whole: $('actWhole'),
    door: $('door'), doorWay: $('doorWay'), doorTitle: $('doorTitle'), doorInfo: $('doorInfo'), note: $('note'), flash: $('flash'),
    overlay: $('overlay'), title: $('title'), subtitle: $('subtitle'), prompt: $('prompt'), help: $('help'),
    kicker: $('kicker'), results: $('results'), rank: $('rank'), stats: $('stats'),
    keys: $('keys'), device: $('deviceName'), actions: $('actions'), resume: $('actResume'), restart: $('actRestart'),
    toHangar: $('actHangar'), parts: $('parts'), stages: $('stages'), toStages: $('actStages'), options: $('options'), toOptions: $('actOptions'), hint: $('hint'), shield: $('shield'),
    splash: $('splash'), splashPrompt: $('splashPrompt'), splashNote: $('splashNote'),
    hud: $('hud'), status: $('statusBox'), weapon: $('weapon'), weaponName: $('weaponName'), locks: $('locks'),
    banner: $('banner'), bannerIndex: $('bannerIndex'), bannerName: $('bannerName'), warning: $('warning'), toasts: $('toasts'),
    orders: $('orders'), log: $('log'), comms: $('comms'), commsWho: $('commsWho'), commsText: $('commsText'),
    show: $('show'), showCaption: $('showCaption'), showStage: $('showStage'), showPlace: $('showPlace'), showBox: $('showBox'), showWho: $('showWho'),
    showUp: $('showUp'), showRest: $('showRest'), showNext: $('showNext'), showKeys: $('showKeys'), showSkip: $('showSkip'), showRing: $('showRingFill'), showSkipBtn: $('showSkipBtn'),
    credits: $('credits'), creditsView: $('creditsView'), creditsText: $('creditsText'), creditsSkip: $('creditsSkip'), creditsRing: $('creditsRingFill'), creditsSkipBtn: $('creditsSkipBtn'),
  };
  // Enough pips for the best frame and shield; the ones not fitted stay hidden.
  for (let i = 0; i < CFG.HULL + Math.max(...CFG.FRAME_HULL); i++) el.hull.appendChild(document.createElement('i'));
  for (let i = 0; i < Math.max(...CFG.SHIELD_CHARGES); i++) el.shield.appendChild(document.createElement('i'));
  for (let i = 0; i < CFG.WEAPON_MAX; i++) el.weapon.appendChild(document.createElement('i'));
  for (let i = 0; i < Math.max(...CFG.LASER_LOCKS); i++) el.locks.appendChild(document.createElement('i'));
  const WEAPONS = ['', ...SLOTS.find((s) => s.id === 'primary').marks.map((m) => m.name)];
  // Showing an element again from the start of its animation.
  const replay = (node) => { node.hidden = true; void node.offsetWidth; node.hidden = false; };
  function toast(text, kind) {
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
    setTimeout(() => d.remove(), 1700);
  }
  // The gauge runs from the slowest setting up to a full boost at top throttle.
  const range = CFG.THROTTLE_MAX + CFG.BOOST_ADD - CFG.THROTTLE_MIN;

  const last = {};
  const set = (key, value, apply) => { if (last[key] !== value) { last[key] = value; apply(value); } };

  // jump: what jumps now, in words, where the mech could, and on the path what slides.
  // sideOn: whether the path is seen from the side.
  function update(sim, notes, bossScreen, jump = '', sideOn = false) {
    const p = sim.player;
    foe = foeOf(sim);
    const arena = sim.mode === 'arena';
    // Held at a fight on the path, the HUD is a boss fight's, but the boss is
    // the path's own, not the arena's.
    const held = sim.mode === 'held', fight = arena || held, whose = held && sim.boss ? FOES[sim.boss.kind] || foe : foe;
    // The crab's bar has its name once its face is open.
    const here = whose.named && sim.boss && sim.boss.core ? { ...whose, short: whose.named } : whose;
    set('maxHull', p.maxHull, (v) => { [...el.hull.children].forEach((c, i) => { c.hidden = i >= v; }); });
    set('hull', p.hull, (v) => {
      [...el.hull.children].forEach((c, i) => c.classList.toggle('on', i < v));
      el.hull.classList.toggle('low', v <= 2);
    });
    set('shieldMax', p.shieldMax, (v) => { [...el.shield.children].forEach((c, i) => { c.hidden = i >= v; }); });
    set('shield', p.shield, (v) => { [...el.shield.children].forEach((c, i) => c.classList.toggle('on', i < v)); });
    set('weapon', p.weapon, (v) => {
      [...el.weapon.children].forEach((c, i) => c.classList.toggle('on', i < v));
      el.weaponName.textContent = WEAPONS[v];
    });
    set('lockMax', p.laserMax, (v) => { [...el.locks.children].forEach((c, i) => { c.hidden = i >= v; }); });
    set('locks', p.locks.length, (v) => { [...el.locks.children].forEach((c, i) => c.classList.toggle('on', i < v)); });
    set('lockFull', p.locks.length >= p.laserMax, (v) => { el.locks.classList.toggle('full', v); });
    set('lockWait', p.laserCd > 0, (v) => { el.locks.classList.toggle('wait', v); });
    // A section's name comes up as you cross into it.
    if (!fight && sim.state === 'play') {
      set('sectionIndex', stage.sectionIndex(p.s), (v) => {
        el.bannerIndex.textContent = String(v + 1).padStart(2, '0');
        el.bannerName.textContent = stage.sections[v].name;
        replay(el.banner);
      });
    }
    set('score', Math.round(sim.score), (v) => { el.score.textContent = v.toLocaleString('en-US'); });
    set('mult', p.mult.toFixed(1), (v) => { el.mult.textContent = `x${v}`; });
    // In the arena the bar along the top is the boss's hit points, and the
    // speed gauge shows the mech's own speed (there is no throttle there).
    set('arena', fight, (v) => { el.progressBox.classList.toggle('boss', v); el.throttleBox.classList.toggle('arena', v); });
    const boss = sim.boss, out = !arena && stage.out && p.s > stage.out.from;
    const bar = fight ? (boss ? boss.hp / boss.maxHp : 0) : out ? Math.min(1, (p.s - stage.out.from) / (stage.out.to - stage.out.from)) : Math.min(1, p.s / stage.length);
    set('progress', Math.round(bar * 1000), (v) => { el.progress.style.width = `${v / 10}%`; });
    // One made of parts has a bar for each of them, the one it is locked on
    // brighter, in place of the one bar: the part that ends it, if it has one,
    // the widest.
    const parts = fight && boss && (boss.bars || boss.parts);
    set('parts', parts ? parts.map((e) => (e === boss.core || e === boss.ace || e === boss.shutter ? 'main' : 'part')).join(' ') : '', (v) => {
      el.foeParts.hidden = !v; $('progress').hidden = !!v;
      el.foeParts.textContent = '';
      forgetParts();
      if (v) for (const name of v.split(' ')) {
        const bar = el.foeParts.appendChild(document.createElement('span'));
        bar.className = name;
        bar.appendChild(document.createElement('i'));
        if (name === 'main') bar.appendChild(document.createElement('b'));        // the engine's window, running down
      }
    });
    // The hall's: the rival's guard, and while it is down the window, running
    // down; and the relays, dim under their ward.
    const down = boss && boss.kind === 'hall' && boss.state === 'down';
    if (parts) parts.forEach((e, i) => {
      const bar = el.foeParts.children[i];
      const k = e === boss.ace && down ? boss.windowT / CFG.HALL_DOWN : e.gone ? 0 : e.hp / e.maxHp;
      set(`part${i}`, Math.round(Math.max(0, k) * 100), (v) => { bar.firstChild.style.width = `${v}%`; bar.classList.toggle('gone', v <= 0 && !(e === boss.ace && down)); });
      set(`partOn${i}`, sim.target === e, (v) => { bar.classList.toggle('on', v); });
      set(`partWard${i}`, !!e.proof && (e.type === 'relay' || e.type === 'gun' || e.type === 'shutter'), (v) => { bar.classList.toggle('ward', v); });
      set(`partWindow${i}`, e === boss.ace && down, (v) => { bar.classList.toggle('window', v); });
      // The engine's hood is open, or the door's barrier down: under the gun's
      // bar or the shutter's, how long for.
      const open = (e.type === 'gun' && boss.state === 'window') || (e.type === 'shutter' && boss.window > 0);
      const run = e.type === 'shutter' ? boss.window / CFG.DOOR_WINDOW : boss.stateT / CFG.LOCO_WINDOW;
      set(`partRun${i}`, open ? Math.round(Math.max(0, run) * 100) : -1, (v) => { bar.classList.toggle('running', v >= 0); if (v >= 0) bar.lastChild.style.width = `${v}%`; });
    });
    const on = parts && sim.target && sim.target.name;
    const name = on ? `${here.short} · ${sim.target.type === 'leg' ? `${on} leg` : sim.target.type === 'relay' ? on : on.toLowerCase()}` : here.short;
    const label = fight ? (boss ? (boss.kind === 'door' && boss.broken ? `${here.short} · the lens` : down ? `${on || here.short} · the rival is down` : boss.phase === 2 || (boss.kind === 'hall' && boss.ace.phase === 2) ? `${name} · second phase` : name) : `${here.short} ${here.end}`) : stage.sections[stage.sectionIndex(p.s)].name;
    set('section', label, (v) => { el.section.textContent = v; });
    const fill = fight ? Math.min(1, p.speed / (CFG.ARENA_SPEED * CFG.ARENA_BOOST)) : (p.mult - CFG.THROTTLE_MIN) / range;
    set('throttle', Math.round(fill * 200), (v) => { el.throttle.style.height = `${v / 2}%`; });
    set('setting', Math.round(((p.throttle - CFG.THROTTLE_MIN) / range) * 200), (v) => { el.setting.style.bottom = `${v / 2}%`; });
    set('speed', Math.round(p.speed), (v) => { el.speed.textContent = v; });
    set('boost', Math.round(p.boost * 50), (v) => { el.boost.style.width = `${v * 2}%`; });
    set('boosting', p.boosting, (v) => { el.boostBar.classList.toggle('on', v); });
    set('power', online(p, 'rifle'), (v) => { el.hud.classList.toggle('dark', !v); });
    set('dash', Math.round((1 - p.dashCd / p.dashCooldown) * 50), (v) => { el.dash.style.width = `${v * 2}%`; });
    // Stage 6's burn (burn.js): the heat, while the mech is in it or still hot.
    const hot = !fight && (inBurn(sim, p.s) || p.heat > 0.01);
    set('heatOn', hot, (v) => { el.heatBar.hidden = el.heatLabel.hidden = !v; });
    if (hot) {
      set('heat', Math.round(p.heat * 50), (v) => { el.heat.style.width = `${v * 2}%`; });
      set('heatHigh', p.heat > 0.75, (v) => { el.heatBar.classList.toggle('high', v); });
    }

    // The same box warns of a closing door, a falling tree and a barrage; and
    // in the duel, of the ship's guns (only to a mech in a circle) and lasers,
    // and at the dish of what comes down off it (only to a mech under it);
    // and of what the walker is about to do.
    const door = sim.door && sim.door.distance > 0 ? sim.door : null;
    const shells = !fight && !door && sim.barrages.find((b) => b.t > 0);
    const hallDanger = arena && ((boss && boss.kind === 'hall') || (!boss && sim.leaving && sim.leaving.kind === 'hall')) ? hallWarning(sim) : null;
    const engineDanger = arena && boss && boss.kind === 'loco' ? locoWarning(sim) : null;
    const crabDanger = arena && boss && boss.kind === 'crab' ? crabWarning(sim) : null;
    // At the dish, the way on once the rival has gone, unless something is coming down on the mech.
    const falling = arena && sim.guns.some((m) => underGun(m, p.s, p.x) && !(m.top < p.y));
    const dishDanger = arena && ((boss && boss.dish) || (!boss && !falling && sim.exit && sim.stage.arena.rim)) ? dishWarning(sim) : null;
    const outside = !fight && stage.out ? pathWarning(sim) : null;
    const carDanger = held ? carWarning(sim) : null;
    const doorDanger = held && boss && boss.kind === 'door' ? doorWarning(sim) : null;
    const trackDanger = !fight && sim.movers.length ? trackWarning(sim) : null;
    const climbDanger = !fight && sim.stage.acts ? companionWarning(sim) : null;
    const stoneDanger = !fight && sim.rockfall && sim.rockfall.on ? stoneWarning(sim) : null;
    const burnDanger = !fight && sim.stage.burn ? debrisWarning(sim) || heatWarning(sim) : null;
    const danger = arena && (hallDanger || engineDanger || crabDanger || dishDanger || warning(sim)) || carDanger || doorDanger || (!door && !shells && (outside || trackDanger || stoneDanger || burnDanger || climbDanger));
    const circle = arena && !hallDanger && sim.guns.find((m) => underGun(m, p.s, p.x) && !(m.top < p.y)), homing = fight && !circle && !danger && sim.eShots.some((sh) => sh.home);
    // Running the street it is out for a long while, and the box is in the way
    // of seeing ahead: it says its piece, and says it again after a crash.
    if (again) { tell = sim.t + again; again = 0; }
    let street = !fight && names && streetWarning(sim);
    if (street && street.what === 'pike' && (felled >= LANCERS_TOLD || !street.on)) street = null;
    const dark = !p.power && (arena || sim.t < tell) && !door && !shells && !circle && !homing && !danger && !street;
    // With nothing worse to tell: what it is locked on is too far off to be hurt much.
    // Locked on one of the battle car's rams shut in its plate: nothing hurts
    // it from anywhere until it punches.
    const shut = held && !circle && !homing && !danger && !dark && sim.target && sim.target.of === 'battlecar' && sim.target.type === 'ram' && sim.target.proof;
    const far = fight && !circle && !homing && !danger && !dark && !shut && boss && boss.ai !== 'intro' && sim.target && tooFar(p, sim.target);
    set('doorOn', !!door || !!shells || !!circle || homing || !!danger || !!street || dark || !!far || !!shut, (v) => { el.door.hidden = !v; });
    if (door) {
      // Will the mech get there before the gap is too small, at this speed?
      const left = door.time * (1 - door.k) * (1 - (CFG.PLAYER_RADIUS + 0.5) / door.open);
      const eta = door.distance / p.speed;
      const text = `${Math.round(door.distance)} m  ·  ${eta < left ? 'on course' : 'too slow: throttle up'}`;
      set('doorTitle', CLOSING[door.look] || (door.drop ? 'Tree coming down' : 'Blast door closing'), (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', text, (v) => { el.doorInfo.textContent = v; });
    } else if (shells) {
      // Is the mech flying into them, with the throttle (and the boost) as it is and where it is across the tube?
      const caught = sim.barrages.some((b) => b.t > 0 && underBarrage(b, p.s + ahead(p, p.throttle, b.t, 0, p.boosting ? p.boost / p.boostDrain : 0), p.x));
      set('doorTitle', 'Barrage incoming', (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', `${shells.t.toFixed(1)} s  ·  ${caught ? 'in the line: change speed' : 'clear'}`, (v) => { el.doorInfo.textContent = v; });
    }
    if (circle || homing) {
      const missiles = !circle && sim.eShots.some((sh) => sh.home && sh.kind === 'missile');
      const fell = circle && FALLING[circle.panel !== undefined ? 'panel' : circle.arm ? 'arm' : circle.bowl ? 'bowl' : ''];
      set('doorTitle', fell ? fell[0] : circle ? 'Deck guns' : missiles ? 'Missiles homing' : 'Lasers homing', (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', circle ? `${circle.t.toFixed(1)} s  ·  ${fell ? fell[1] : 'leave the circle'}` : held ? 'dash as they come in' : 'dash, or get behind cover', (v) => { el.doorInfo.textContent = v; });
    }
    // The way past what comes down the track, in words and as an arrow.
    const way = danger && danger === trackDanger ? (sideOn ? WAYS_SIDE : WAYS)[danger.way] : null;
    set('doorWay', way ? way[1] : null, (v) => { el.doorWay.toggleAttribute('hidden', v === null); if (v !== null) el.doorWay.style.transform = `rotate(${v}deg)`; });
    if (danger) {
      const what = danger === doorDanger ? (danger.what === 'lens' && danger.fire ? 'beam' : danger.what === 'bar' && danger.upright ? 'upright' : danger.what) : danger.what;
      const [title, act, clear, riding] = way ? [TRACK[what], way[0], 'clear: hold there'] : (danger === hallDanger ? HALL : danger === engineDanger ? ENGINE : danger === crabDanger ? CRAB : danger === dishDanger ? DISH : danger === carDanger ? CAR : danger === doorDanger ? DOOR : danger === outside ? OUTSIDE : danger === stoneDanger ? STONES : danger === burnDanger ? BURN : danger === climbDanger ? CLIMB : DANGERS)[what];
      const lead = danger.m !== undefined ? `${Math.round(danger.m)} m  ·  ` : danger.t > 0 ? `${danger.t.toFixed(1)} s  ·  ` : '';
      set('doorTitle', title, (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', `${lead}${danger.safe ? clear || act : danger.on ? riding : act}`, (v) => { el.doorInfo.textContent = v; });
    }
    // The fire on the way out: a thin bar for how far back it is, and the
    // bottom edge of the screen alight as it nears; the edge for interceptors
    // coming up from behind too.
    const behind = fireBehind(sim);
    set('fireOn', Number.isFinite(behind), (v) => { el.fire.hidden = !v; });
    if (Number.isFinite(behind)) set('fireFill', Math.round(Math.max(0, 1 - behind / (CFG.FIRE_WARN * 3)) * 100), (v) => { el.fireFill.style.width = `${v}%`; el.fire.classList.toggle('near', v > 66); });
    const chasers = !fight && sim.enemies.some((e) => e.from === 'behind' && e.chase === 'up');
    // Stage 6's wreckage behind, coming (burn.js): the nearer, the brighter.
    const soonest = fight ? Infinity : Math.min(Infinity, ...debrisBehind(sim).map((q) => q.t));
    const edge = Math.max(Number.isFinite(behind) ? 1 - behind / CFG.FIRE_WARN : 0, chasers ? 0.55 : 0, Number.isFinite(soonest) ? 0.85 - 0.12 * Math.min(4, soonest) : 0);
    set('behind', Math.round(Math.max(0, Math.min(1, edge)) * 20), (v) => { el.behind.hidden = !v; el.behind.style.opacity = (v / 20).toFixed(2); });
    if (street) {
      const [title, act] = STREET[street.what];
      set('doorTitle', title, (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', `${street.t.toFixed(1)} s  ·  ${act(names)}`, (v) => { el.doorInfo.textContent = v; });
    }
    set('doorFoe', !!danger || !!street || (arena && dark), (v) => { el.door.classList.toggle('foe', v); });
    set('doorFar', !!far, (v) => { el.door.classList.toggle('far', v); });
    set('doorSafe', !!danger && !!danger.safe, (v) => { el.door.classList.toggle('safe', v); });
    if (dark) {
      set('doorTitle', 'Power out', (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', `${Number.isFinite(p.powerT) ? `${p.powerT.toFixed(1)} s  ·  ` : ''}${jump || 'the blade still works'}`, (v) => { el.doorInfo.textContent = v; });
    }
    if (shut) {
      set('doorTitle', 'Ram shut', (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', 'get in front of it to draw it out', (v) => { el.doorInfo.textContent = v; });
    }
    if (far) {
      const t = sim.target;
      set('doorTitle', 'Out of range', (v) => { el.doorTitle.textContent = v; });
      set('doorInfo', `${Math.round(Math.hypot(t.s - p.s, t.x - p.x, t.y - p.y))} m  ·  shots glance off: get within ${t.range[0]}`, (v) => { el.doorInfo.textContent = v; });
    }
    // An arrow at the edge of the screen when the boss is out of view.
    const show = !!(bossScreen && bossScreen.show);
    set('arrowOn', show, (v) => { el.arrow.hidden = !v; });
    if (show) {
      const w = window.innerWidth, h = window.innerHeight, reach = Math.min(w, h) * 0.42;
      el.arrow.style.transform = `translate(${(bossScreen.x * reach).toFixed(0)}px, ${(-bossScreen.y * reach).toFixed(0)}px) rotate(${(-Math.atan2(bossScreen.y, bossScreen.x)).toFixed(3)}rad)`;
    }
    set('note', notes.join('\n'), (v) => { el.note.innerHTML = v.split('\n').join('<br>'); });
  }

  // Is the warning box up and red: something of the enemy's is winding up
  // (the radio's lines in a fight wait for it: comms.js).
  const red = () => !!last.doorOn && !!last.doorFoe && !last.doorSafe;

  // --- The story --------------------------------------------------------------
  const TONES = [...new Set(Object.values(CAST).map((c) => c.tone))];
  const tone = (node, t) => { for (const k of TONES) node.classList.toggle(`tone-${k}`, k === t); };
  // The radio's line (comms.now in comms.js), or null: who, in their colour,
  // and what they say.
  let said = null;
  function comms(now) {
    if (now === said) return;
    said = now;
    el.comms.hidden = !now;
    if (!now) return;
    tone(el.comms, now.tone);
    el.commsWho.textContent = now.heading;
    el.commsText.textContent = now.text;
    el.comms.classList.remove('in'); void el.comms.offsetWidth; el.comms.classList.add('in');
  }
  // The cutscene that is up (a show: scene.js), or null. Bars above and below
  // the picture; a caption as an opening scene begins; the line that is up,
  // as far as it has come, in a box, with a mark once it is waiting to be moved
  // on (which one that moves on by itself never is); and what the two controls do.
  let showing = null;
  function scene(show) {
    set('showOn', !!show, (v) => { el.show.hidden = !v; el.hud.classList.toggle('scene', v); });
    if (!show) { showing = null; return; }
    if (show !== showing) {
      showing = show;
      el.showStage.textContent = show.caption ? stage.name : '';
      el.showPlace.textContent = show.caption;
      el.showCaption.classList.remove('on'); void el.showCaption.offsetWidth;
      if (show.caption) el.showCaption.classList.add('on');
      delete last.showLine; delete last.showUp;
    }
    const line = show.line;
    set('showLine', line ? `${show.i}` : '', (v) => {
      el.showBox.hidden = !v;
      if (line) { tone(el.showBox, line.tone); el.showWho.textContent = line.heading; }
    });
    if (line) set('showUp', `${show.i}:${Math.floor(line.shown)}`, () => {
      const n = Math.floor(line.shown);
      el.showUp.textContent = line.text.slice(0, n);
      el.showRest.textContent = line.text.slice(n);
    });
    set('showNext', !!line && line.full && !show.auto, (v) => { el.showNext.hidden = !v; });
    set('showKeys', names ? names.sceneNext : '', (v) => { el.showKeys.textContent = v; });
    set('showSkip', names ? (show.seen ? names.sceneSkipSeen : names.sceneSkip) : '', (v) => { el.showSkip.textContent = v; });
    set('showRing', show.seen ? 0 : Math.round(show.skip * 100), (v) => { el.showRing.style.strokeDasharray = `${v} 100`; });
  }
  // The credits, while they roll (credits.js); null: they are not up. Their
  // words are laid out as they come up, and then only moved.
  let rolling = null;
  function creditsRoll(roll) {
    if (roll && roll !== rolling) creditsList();
    rolling = roll;
    set('creditsOn', !!roll, (v) => { el.credits.classList.toggle('on', v); el.comms.classList.toggle('over', v); });
    if (!roll) return;
    set('creditsY', roll.y, (v) => { el.creditsText.style.transform = `translate3d(0, ${-v}px, 0)`; });
    set('creditsSkip', names ? names.sceneSkip : '', (v) => { el.creditsSkip.textContent = v; });
    set('creditsRing', Math.round(roll.skip * 100), (v) => { el.creditsRing.style.strokeDasharray = `${v} 100`; });
  }
  function creditsList() {
    el.creditsText.textContent = '';
    delete last.creditsSize;
    const add = (parent, tag, cls, text = '') => { const node = parent.appendChild(document.createElement(tag)); node.className = cls; node.textContent = text; return node; };
    for (const part of credits()) {
      const box = add(el.creditsText, 'section', part.kind);
      add(box, 'h2', '', part.heading);
      for (const row of part.rows) {
        const p = add(box, 'p', row.lead ? 'led' : '');
        if (row.lead) add(p, 'b', row.tone ? `tone-${row.tone}` : '', row.lead);
        if (row.name) add(p, 'span', 'name', row.name);
        if (row.note) add(p, 'span', 'note', row.note);
      }
    }
  }
  // How high the credits' window and their words are, and the screen's dots to
  // a pixel, for fitRoll(): measured again only when the page changes size.
  let creditsAre = null;
  function creditsSize() {
    set('creditsSize', `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio}`, () => {
      creditsAre = { view: el.creditsView.clientHeight, text: el.creditsText.offsetHeight, dots: window.devicePixelRatio || 1 };
    });
    return creditsAre;
  }
  // The pause card's log: the last few lines the radio said (comms.log).
  function logList(lines) {
    el.log.textContent = '';
    for (const l of lines) {
      const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
      b.className = `tone-${l.tone}`; b.textContent = l.heading; s.textContent = l.text;
      li.append(b, s);
      el.log.appendChild(li);
    }
  }

  // On the path with the power out, until when the box says what to do, and how
  // much longer it is to from now.
  let tell = 0, again = 0, felled = 0;       // felled: lancers cut down in this run

  // Events from the simulation that have something to say.
  function consume(events, sim) {
    if (sim) foe = foeOf(sim);
    for (const e of events) {
      if (e.type === 'hurt') { flash(); again = Math.max(again, 4); }
      else if (e.type === 'blackout') again = 9;
      else if (e.type === 'kill' && e.enemy === 'lancer') { if (!e.wall) felled++; }
      else if (e.type === 'shield') toast(e.left ? 'Shield hit' : 'Shield down', 'shield');
      else if (e.type === 'shieldup') toast('Shield up', 'shield');
      else if (e.type === 'arena') { $('warningName').textContent = foe.name; el.banner.hidden = true; replay(el.warning); }
      else if (e.type === 'hold') { $('warningName').textContent = (FOES[e.boss] || foe).name; el.banner.hidden = true; replay(el.warning); }
      else if (e.type === 'partdown' && e.left > 0) toast(`${{ aft: 'Aft tower', mast: 'Mast', fore: 'Fore tower' }[e.part] || 'Part'} destroyed`, 'phase');
      else if (e.type === 'phase') toast('Second phase', 'phase');
      else if (e.type === 'parry') toast('Parried', 'shield');
      else if (e.type === 'lockbreak' && e.dash) toast('Lock broken', 'shield');
      else if (e.type === 'coreopen' && foe.core) toast(foe.core, 'phase');
      else if (e.type === 'hoodopen' && e.first) toast('The hood is open: hit the gun', 'phase');
      else if (e.type === 'uncouple') toast('It lets its cars go', 'phase');
      else if (e.type === 'outofstorm') toast('Out of the storm', 'phase');
      else if (e.type === 'acedown') toast('Rival down', 'phase');
      else if (e.type === 'aceup') toast(e.last ? 'It is going: follow it' : e.away ? 'It is getting up' : 'Rival up', 'phase');
      else if (e.type === 'rivalgone') toast('The shield is down', 'phase');
      else if (e.type === 'relay') toast(`${e.name} destroyed`, 'phase');
      else if (e.type === 'clawoff') toast(`${e.name} destroyed`, 'phase');
      else if (e.type === 'faceopen' && foe.core) toast(foe.core, 'phase');
      else if (e.type === 'caught') toast('Caught by the fire', 'shield');
      else if (e.type === 'plate') toast(e.crash ? 'Crashed through' : e.look === 'breach' ? 'Hull breached' : 'Bulkhead down', 'phase');
      else if (e.type === 'outside') toast(e.rim ? 'Over the rim' : 'Through the far door', 'phase');
      else if (e.type === 'bossdown' && e.held) toast((FOES[e.kind] || foe).down, 'phase');
      else if (e.type === 'bossdown' && foe.down) toast(foe.down, 'phase');
      else if (e.type === 'powerback') toast(e.inTurn ? 'Thrusters back' : 'Power back', 'power');
      else if (e.type === 'online') toast(`${{ rifle: 'Rifle', lasers: 'Lasers', shield: 'Shield' }[e.what]} back`, e.what === 'shield' ? 'shield' : 'power');
      else if (e.type === 'pickup') {
        if (e.kind === 'power') toast(e.spare ? `Bonus ${CFG.POWER_SPARE_SCORE}` : `Arms up · ${WEAPONS[e.weapon]}`, 'power');
        else toast(e.spare ? `Bonus ${CFG.REPAIR_SPARE_SCORE}` : 'Hull mended', 'repair');
        el.status.classList.remove('gain'); void el.status.offsetWidth; el.status.classList.add('gain');
      }
    }
  }
  // Called when a run starts: nothing left over from the last one.
  function reset() {
    el.banner.hidden = el.warning.hidden = true;
    el.toasts.textContent = '';
    delete last.sectionIndex;
    tell = again = felled = 0;
    forgetParts();
    delete last.parts;
  }
  function forgetParts() { for (let i = 0; i < 12; i++) for (const k of ['part', 'partOn', 'partWard', 'partWindow', 'partRun']) delete last[`${k}${i}`]; }

  function flash() {
    el.flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => el.flash.classList.remove('on')));
  }

  // What the controls are called on the device in use (controlText() in
  // controls.js). Called again when the player picks up another device: the
  // list of controls is redrawn, and so is whichever card is up.
  const WORDS = new Set(['or', '·', '–']);
  let names = null, touch = false, shown = null, shownSim = null, shownMore = null;
  function controls(device, words) {
    names = words; touch = device.kind === 'touch';
    el.device.textContent = words.title;
    el.keys.textContent = '';
    for (const row of words.rows) {
      const any = (k) => stage.arenas.some((a) => (FOES[a.boss] || FOES.warden)[k]);
      if ((row.only === 'parts' && !any('parts')) || (row.only === 'power' && !any('power')) || (row.only === 'trial' && !stage.trial) || (row.only === 'foot' && !stage.sections.some((q) => q.foot))) continue;
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      if (row.label) { dt.textContent = row.label; dt.className = 'plain'; }
      else for (const k of row.keys) {
        const node = document.createElement(WORDS.has(k) ? 'span' : 'kbd');
        node.textContent = k;
        dt.appendChild(node);
      }
      dd.textContent = row.text;
      el.keys.append(dt, dd);
    }
    card(shown, shownSim, shownMore);
  }
  // The cards' own buttons: { resume, restart, hangar, stages, options } for a
  // touch screen; and pick(i) for a row of the hangar's list, choose(n) for a
  // stage, and setOption(i, choice) and back() for the options, which a mouse can press too.
  let pick = () => {}, choose = () => {}, setOption = () => {}, back = () => {}, openCredits = () => {};
  function actions(handlers) {
    el.resume.addEventListener('click', () => handlers.resume());
    el.restart.addEventListener('click', () => handlers.restart());
    el.toHangar.addEventListener('click', () => handlers.hangar());
    el.whole.addEventListener('click', () => handlers.whole());
    el.toStages.addEventListener('click', () => handlers.stages());
    // On the briefing a touch anywhere launches; one on these buttons must not.
    el.toOptions.addEventListener('click', () => handlers.options());
    for (const b of [el.toHangar, el.toStages, el.toOptions]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
    // A cutscene's Skip button, on a touch screen: a touch on it is not a tap for the next line.
    // Nor on the credits' own.
    for (const b of [el.showSkipBtn, el.creditsSkipBtn]) {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => handlers.skip());
    }
    pick = handlers.pick; choose = handlers.choose; setOption = handlers.setOption; back = handlers.back; openCredits = handlers.credits;
  }

  // The hangar's list: a row for each slot, then the way out. A row shows the
  // mark fitted, the next one, what that gives and what it costs.
  // more: { salvage, parts, cursor }.
  function partsList(more) {
    el.parts.textContent = '';
    const row = (i, cls, cells) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      b.className = `part ${cls}${i === more.cursor ? ' sel' : ''}`;
      for (const [c, text] of cells) {
        const s = document.createElement('span');
        s.className = c; s.textContent = text;
        b.appendChild(s);
      }
      b.addEventListener('click', () => pick(i));
      li.appendChild(b);
      el.parts.appendChild(li);
    };
    SLOTS.forEach((slot, i) => {
      const have = slot.marks[more.parts[slot.id] - 1], next = nextMark(more.parts, slot.id);
      if (!next) row(i, 'top', [['slot', slot.name], ['mark', have.name], ['cost', 'Fitted'], ['does', have.does]]);
      else row(i, next.cost > more.salvage ? 'dear' : '', [['slot', slot.name], ['mark', `${have.name}  ▸  ${next.name}`], ['cost', String(next.cost)], ['does', next.does]]);
    });
    row(SLOTS.length, 'go', [['slot', 'Launch']]);
  }

  // The stage menu: a tile for every stage the game will have. One that is not
  // open is a question mark. more: { menu (stageMenu() in save.js), cursor
  // (the stage chosen) }.
  function stageTiles(more) {
    el.stages.textContent = '';
    for (const st of more.menu) {
      const li = document.createElement('li'), b = document.createElement('button'), no = String(st.n).padStart(2, '0');
      const note = st.state === 'locked' ? `Clear stage ${st.n - 1} to open` : st.state === 'coming' ? 'Still to come'
        : st.best ? `${st.cleared ? 'Cleared · best' : 'Best'} ${st.best.toLocaleString('en-US')}` : 'Not flown yet';
      b.type = 'button';
      b.className = `stage ${st.state}${st.cleared ? ' cleared' : ''}${st.n === more.cursor ? ' sel' : ''}`;
      if (st.state !== 'open') b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-label', `Stage ${st.n}, ${st.name || (st.state === 'locked' ? 'locked' : 'not in the game yet')}. ${note}`);
      for (const [c, text] of [['no', no], ['name', st.name || '?'], ['note', note]]) {
        const s = document.createElement('span');
        s.className = c; s.textContent = text;
        b.appendChild(s);
      }
      b.addEventListener('click', () => choose(st.n));
      li.appendChild(b);
      el.stages.appendChild(li);
    }
  }
  // How many tiles stand side by side, as the window has laid them out.
  function stageColumns() {
    const tiles = [...el.stages.children], top = tiles[0] ? tiles[0].offsetTop : 0;
    return Math.max(1, tiles.filter((t) => t.offsetTop === top).length);
  }
  // A stage that cannot be taken shakes its head.
  function refuse(n) {
    const tile = el.stages.children[n - 1]?.firstChild;
    if (!tile) return;
    tile.classList.remove('no-go'); void tile.offsetWidth; tile.classList.add('no-go');
  }

  // The options: a row for each (OPTIONS in save.js) with all it can be side by
  // side, and the way back; beside that the credits, once the game has been
  // finished. more: { options, save, cursor (the row chosen: the way back comes
  // after the last, and then the credits), drawn (the tier the picture has now,
  // by name), credits (whether they are there) }.
  function optionsList(more) {
    el.options.textContent = '';
    const add = (parent, tag, cls, text = '') => { const node = parent.appendChild(document.createElement(tag)); node.className = cls; node.textContent = text; return node; };
    more.options.forEach((o, i) => {
      const li = add(el.options, 'li', `option${i === more.cursor ? ' sel' : ''}`), at = more.save[o.id];
      add(li, 'span', 'slot', o.name);
      const set = add(li, 'div', 'choices');
      set.setAttribute('role', 'group'); set.setAttribute('aria-label', o.name);
      for (const c of o.choices) {
        const b = add(set, 'button', 'choice', c);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(c === at));
        b.addEventListener('click', () => setOption(i, c));
      }
      add(li, 'span', 'does', o.does[at] + (o.id === 'graphics' && more.drawn !== at ? ` Now: ${more.drawn}.` : ''));
    });
    const foot = add(el.options, 'li', 'ways');
    const way = (i, name, go) => {
      const b = add(foot, 'button', `part go${more.cursor === more.options.length + i ? ' sel' : ''}`);
      b.type = 'button';
      add(b, 'span', 'slot', name);
      b.addEventListener('click', () => go());
    };
    way(0, 'Back', back);
    if (more.credits) way(1, 'Credits', openCredits);
  }

  // kind: 'loading' | 'failed' | 'splash' | 'title' | 'pause' | 'dead' | 'clear' | 'hangar' | 'stages' | 'options' | 'ending' | 'credits' | null (hidden)
  // The first three are the start screen: the title picture with a line under
  // it. 'title' is the launch briefing, with the controls, over the level.
  // 'ending' is the last picture by itself, with no card and no HUD; the
  // result that comes up after it is at the side, and the picture goes on.
  // 'credits' is no card either: creditsRoll() has them.
  // more: for 'title', { threat }; for 'pause', { log } (what the radio last
  // said: comms.js); for a result, { payout, salvage } (what the
  // run paid and what is banked) and opened (the name of the stage that clearing
  // this one has opened, if it has); for 'hangar', { salvage, threat, parts,
  // cursor }; for 'stages', { menu, cursor }; for 'options', see optionsList().
  function card(kind, sim, more) {
    shown = kind; shownSim = sim; shownMore = more;
    const splash = kind === 'loading' || kind === 'failed' || kind === 'splash';
    el.splash.classList.toggle('off', !splash);
    const bare = kind === 'ending' || kind === 'credits', end = bare || (kind === 'clear' && stage.ending);
    el.overlay.hidden = !kind || splash || bare;
    el.hud.classList.toggle('off', splash || end || kind === 'title' || kind === 'hangar' || kind === 'stages' || kind === 'options');
    if (splash) {
      el.splashPrompt.hidden = kind === 'failed';
      // The models can fail before the controls have been named.
      el.splashPrompt.textContent = kind === 'loading' ? 'Loading' : names ? names.start : '';
      el.splashPrompt.classList.toggle('wait', kind === 'loading');
      el.splashNote.textContent = kind === 'failed' ? 'The models did not load. Run it with python3 tools/serve.py.' : '';
      return;
    }
    if (!kind || bare) return;
    foe = foeOf(sim);
    const front = kind === 'title', over = kind === 'dead' || kind === 'clear', hangar = kind === 'hangar', stages = kind === 'stages', options = kind === 'options';
    const threat = more && more.threat ? ` · Threat ${more.threat}` : '';
    const text = {
      hangar: ['Hangar', more ? `Salvage ${more.salvage}${threat || ' · Threat 0'}` : '', names.hangarKeys],
      stages: ['Stages', '', names.stagesKeys],
      options: ['Options', '', names.optionsKeys],
      title: stage.trial === 'stage' ? [stage.name, `${stage.brief} It is still being put together: it pays nothing.`, names.launch]
        : stage.trial ? [...TRIALS[stage.trial === 'path' ? (stage.holds.length ? stage.holds[0].boss : 'path') : stage.arena.boss](names), names.launch]
        : [stage.name, stage.brief, names.launch],
      pause: ['Paused', '', names.resume],
      dead: ['Mech lost', sim ? `Down in ${sim.mode === 'arena' ? foe.where : stage.sections[stage.sectionIndex(sim.player.s)].name}` : '', more && more.again ? names.takeAgain(more.again) : names.retry],
      clear: ['Stage clear', `${foe.clear || `${foe.name} ${foe.end}`}${more && more.opened ? ` · ${more.opened} is open` : ''}`, names.again],
    }[kind];
    el.overlay.classList.toggle('title', front);
    el.overlay.classList.toggle('trial', !!stage.trial);
    el.overlay.classList.toggle('hangar', hangar);
    el.overlay.classList.toggle('stages', stages);
    el.overlay.classList.toggle('options', options);
    el.overlay.classList.toggle('ending', end);
    el.kicker.textContent = `Stage ${stageNo}${threat}`;
    el.parts.hidden = !hangar;
    if (hangar && more) partsList(more);
    el.stages.hidden = !stages;
    if (stages && more) stageTiles(more);
    el.options.hidden = !options;
    if (options && more) optionsList(more);
    // The stage's orders (story.js), on its launch briefing: not on a trial's.
    const orders = front && !stage.trial ? ORDERS[stage.number] : '';
    el.orders.hidden = !orders;
    el.orders.textContent = orders || '';
    const log = kind === 'pause' && more && more.log && more.log.length ? more.log : null;
    el.log.hidden = !log;
    if (log) logList(log);
    // The hangar, the stage menu and the options are one press away from any
    // other card (but for the hangar from the pause card, where its button
    // restarts), and the options go back to the card they were opened from.
    el.hint.textContent = options ? '' : [kind !== 'pause' && !hangar && names.hangar, !stages && names.stages, names.options].filter(Boolean).join(' · ');
    el.hint.hidden = !el.hint.textContent;
    el.prompt.classList.toggle('still', hangar || stages || options);
    el.title.textContent = text[0];
    el.subtitle.textContent = text[1];
    el.prompt.textContent = text[2];
    // On a touch screen the cards have buttons to press.
    el.prompt.hidden = !text[2];
    el.actions.hidden = !touch || options;
    el.resume.hidden = kind !== 'pause';
    el.restart.hidden = front || stages || hangar;
    el.toStages.hidden = stages;
    el.toHangar.hidden = kind === 'pause' || hangar;
    // Lost past one of the stage's places: that place again, or the whole stage.
    const place = kind === 'dead' && more && more.again;
    el.whole.hidden = !place;
    const named = place && place.replace(/^the /, '');
    el.restart.textContent = kind === 'pause' ? 'Restart' : place ? `${named[0].toUpperCase()}${named.slice(1)} again` : kind === 'dead' ? 'Try again' : 'Fly it again';
    el.kicker.hidden = !front;
    el.help.hidden = over || hangar || stages || options;
    el.results.hidden = !over;
    if (over && sim) {
      el.rank.textContent = kind === 'clear' ? rank(sim) : '–';
      const rows = [['Score', Math.round(sim.score).toLocaleString('en-US')], ['Shot down', sim.kills],
        ['Hull', `${sim.player.hull} / ${sim.player.maxHull}`], ['Time', `${sim.t.toFixed(1)} s`]];
      if (more && more.payout) {
        const pay = more.payout;
        if (pay.practice) rows.push(['Salvage', 'Practice run']);
        // (What a lost run before this one banked is a row of its own: in a
        // value it made the row too long for the box.)
        else if (pay.clear) rows.push(['Salvage', `+${pay.kept}`], ...(pay.banked ? [['Banked before', pay.banked]] : []), [`Rank ${pay.rank} bonus`, `+${pay.bonus}`]);
        else if (pay.banked) rows.push(['Salvage kept', '+0'], ['Banked before', pay.banked]);
        else rows.push(['Salvage kept', `+${pay.kept} of ${pay.gathered}`]);
        rows.push(['Banked', more.salvage]);
      }
      el.stats.textContent = '';
      for (const [k, v] of rows) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = k; dd.textContent = v;
        el.stats.append(dt, dd);
      }
    }
  }

  // How much of the window's width, from the left, the card leaves clear.
  // The hangar's camera puts the mech there.
  function clear() { return Math.max(0, $('card').getBoundingClientRect().left / window.innerWidth); }

  return { update, consume, reset, flash, card, controls, actions, clear, stageColumns, refuse, comms, scene, credits: creditsRoll, creditsSize, red };
}
