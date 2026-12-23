// controls.js — what each control is called on each device: the keyboard, a
// gamepad (by maker, since the same button carries a different letter on each)
// and the touch screen. Also which gamepad button does what, and the
// arithmetic of the touch stick and of the dash and lasers buttons' gauges. No DOM, so the
// check can run it.

import { CFG } from './config.js';

// Gamepad buttons by their place in the browser's standard layout. The left
// face button swings the blade. The top face button launches the homing lasers
// in play; on the cards it restarts from the pause card, and opens the hangar
// from the others. The camera button opens the stage menu from a card, and the
// left face button the options; the right face button leaves them. In the
// hangar the fire button fits a part, and in the stage menu it takes a stage.
// Pressing the right stick in moves the lock on, on a boss made of parts.
export const PAD = {
  FIRE: 0, DASH: 1, BLADE: 2, LASERS: 3, RESTART: 3,    // face buttons: bottom, right, left, top
  OPTIONS: 2, BACK: 1,                              // ...and what the left and right ones do on a card
  DASH_B: 4, FIRE_B: 5, SLOWER: 6, FASTER: 7,       // left bumper, right bumper, left trigger, right trigger
  CAMERA: 8, PAUSE: 9, LOCK: 11,                    // the last is the right stick, pressed in
  UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,            // the d-pad, for the hangar's list and the stage menu
};

// The label printed on each of those buttons, by maker.
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'],
  dualsense: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  dualshock: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'Left stick in', 'Right stick in'],
  generic: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'LS', 'RS'],
};
export const PAD_FAMILIES = Object.keys(NAMES);
const PAD_TITLES = {
  xbox: 'Xbox controller', dualsense: 'DualSense controller', dualshock: 'DualShock controller',
  switch: 'Switch controller', generic: 'Gamepad',
};

// Whose gamepad this is, from the id the browser reports. Browsers word the id
// differently, but the maker's USB number or the product name is always in it.
// One it cannot place is treated as laid out like an Xbox pad, as most are.
export function padFamily(id = '') {
  const s = String(id).toLowerCase();
  if (/057e|nintendo|pro controller|joy-?con|switch/.test(s)) return 'switch';
  if (/0ce6|0df2|dualsense/.test(s)) return 'dualsense';
  if (/054c|dualshock|playstation|ps[345]\b/.test(s)) return 'dualshock';
  if (/045e|xbox|x-box|xinput/.test(s)) return 'xbox';
  return 'generic';
}

// A gamepad's two triggers. Flying they are the throttle, and in the arena they
// climb and dive. Running the street they are the jump and the slide, the same
// way up: the right one jumps in both places. Pulling one there lets go of the
// other, so a jump straight out of a slide does not wait for the left one to
// come up. One that is still held as the street begins or ends does nothing
// until it is let go: a throttle is not a jump, nor a jump a throttle.
// running: is the mech running the street; faster, slower: how far the right and
// left are pulled, 0..1. Into out go y and throttle, each -1..1.
export function createTriggers() {
  const held = [false, false], spent = [false, false], out = { y: 0, throttle: 0 };
  let street = false, y = 0;
  return function read(running, faster, slower) {
    const turned = running !== street;
    if (turned) { street = running; y = 0; }
    [faster, slower].forEach((v, i) => {
      const was = held[i], way = i ? -1 : 1;
      held[i] = v > (was ? 0.35 : 0.5);
      if (held[i] && !was) y = way;
      else if (was && !held[i] && y === way) y = 0;
      spent[i] = v > 0.1 && (spent[i] || (turned && !running));
    });
    out.y = running ? y : 0;
    out.throttle = running ? 0 : (spent[0] ? 0 : faster) - (spent[1] ? 0 : slower);
    return out;
  };
}

// The touch stick: how far the thumb is from where it came down, as -1..1 on
// each axis with up positive. A small dead zone in the middle; full at `reach`.
export function stickVector(dx, dy, reach, out = { x: 0, y: 0 }, dead = 0.14) {
  const d = Math.hypot(dx, dy);
  const m = Math.min(1, Math.max(0, (d / reach - dead) / (1 - dead)));
  out.x = d > 0 ? (dx / d) * m : 0;
  out.y = d > 0 ? (-dy / d) * m : 0;
  return out;
}

const THROTTLE = "Throttle: sets the level's speed, and it stays there";
const FIRE = 'Fire: a burst for each press. Hold on to charge a shot, and let go to fire it';
const LASERS = 'Homing lasers: sweep the reticle over targets to lock them, then press to launch at them all';
const BLADE = 'Blade: a swing cuts whatever is in reach';
const LOCK = 'Lock: moves on to the next part of the target. Without it the lock goes to the nearest part left';
const JUMP = 'On its feet with the power out: jump';
const RUN = 'Running the street with the power out: jump · slide';
const DASH = 'With a direction: dash (passes through shots). With none: hold to boost';

// Everything the game says about its controls, for one device:
// { kind: 'keyboard' | 'gamepad' | 'touch', pad: one of PAD_FAMILIES }.
// In `rows`, `keys` is a list of key caps; 'or', '·' and '–' between them are
// plain words. A row with `label` instead has a heading in place of keys. One
// with `only` is for certain fights: 'parts', a boss made of parts; 'power',
// one that can put the mech's power out; 'foot', a stage with a section on
// foot; 'trial', something being tried by itself. `lock` is the first of those as a sentence.
// `takeAgain(name)` is the result card's line for a mech lost past one of the
// stage's places (stage 4's way out, stage 6's lift-off and core), which can
// take that again or the whole stage (escape.js); `downNote` what
// the relay hall says the first time its rival goes down (hall.js).
// `sceneNext` and `sceneSkip` are what a cutscene says of the two controls it
// takes (the fire control brings the next line, the dash control held skips
// it), and `sceneSkipSeen` of the second in a scene seen before, which one
// press skips.
// `jump` is what jumps when the mech's power is out, in an arena: the control
// that climbs, and so a function of whether that is swapped with the other, as
// `arena` is. `run` is what jumps and what slides in a section on foot, and `cuts`
// what swings the blade, as the start of a sentence: 'L or F cuts'.
export function controlText(device) {
  if (device.kind === 'gamepad') {
    const n = NAMES[device.pad] || NAMES.generic;
    const b = (i) => n[i];
    return {
      title: PAD_TITLES[device.pad] || PAD_TITLES.generic,
      rows: [
        { keys: ['Left stick'], text: 'Move up, left, down, right' },
        { keys: [b(PAD.FASTER), b(PAD.SLOWER), 'or', 'Right stick'], text: THROTTLE },
        { keys: [b(PAD.FIRE), 'or', b(PAD.FIRE_B)], text: FIRE },
        { keys: [b(PAD.LASERS)], text: LASERS },
        { keys: [b(PAD.BLADE)], text: BLADE },
        { keys: [b(PAD.DASH), 'or', b(PAD.DASH_B)], text: DASH },
        { keys: [b(PAD.LOCK)], text: `${LOCK}. It is the right stick, pressed in`, only: 'parts' },
        { label: 'In the arena', text: `Left stick forward, back, left and right. ${b(PAD.FASTER)} and ${b(PAD.SLOWER)} climb and dive. Dive onto the floor to land and run` },
        { keys: [b(PAD.FASTER)], text: JUMP, only: 'power' },
        { keys: [b(PAD.FASTER), '·', b(PAD.SLOWER)], text: `${RUN}. The right stick is the throttle there`, only: 'foot' },
        { keys: [b(PAD.CAMERA)], text: 'Chase or side-on camera' },
        { keys: [b(PAD.PAUSE), '·', b(PAD.RESTART)], text: 'Pause · restart, while paused' },
      ],
      start: 'Press any button',
      launch: 'Press any button to launch',
      resume: `Press ${b(PAD.PAUSE)} to carry on · ${b(PAD.RESTART)} to restart`,
      retry: `Press ${b(PAD.PAUSE)} to try again`,
      again: `Press ${b(PAD.PAUSE)} to fly it again`,
      takeAgain: (name) => `Press ${b(PAD.PAUSE)} to take ${name} again · ${b(PAD.FIRE)} for the whole stage`,
      downNote: `The rival is down: break a relay. ${b(PAD.DASH)}, with no direction, boosts at it`,
      hangar: `${b(PAD.RESTART)} opens the hangar`,
      hangarKeys: `Left stick chooses · ${b(PAD.FIRE)} fits it · ${b(PAD.PAUSE)} launches`,
      stages: `${b(PAD.CAMERA)} opens the stages`,
      stagesKeys: `Left stick chooses · ${b(PAD.FIRE)} takes it`,
      options: `${b(PAD.OPTIONS)} opens options`,
      optionsKeys: `Left stick chooses and changes · ${b(PAD.BACK)} goes back`,
      sideOn: `Side-on camera (${b(PAD.CAMERA)})`,
      autopilot: 'Autopilot (B key)',
      lock: `${b(PAD.LOCK)} moves it`,
      lockNote: `${b(PAD.LOCK)} moves the lock`,
      heldNote: 'Facing the car until it is beaten',
      doorHeld: 'Holding at the door until it is down',
      doorNote: 'The door takes two: put out one projector as the rival goes through the other',
      box: `Left stick moves · ${b(PAD.FASTER)} ${b(PAD.SLOWER)} nearer, further`,
      arena: () => `Left stick moves · ${b(PAD.FASTER)} ${b(PAD.SLOWER)} up, down`,
      jump: () => `${b(PAD.FASTER)} jumps`,
      run: `${b(PAD.FASTER)} jumps  ·  ${b(PAD.SLOWER)} slides`,
      cuts: `${b(PAD.BLADE)} cuts`,
      sceneNext: `${b(PAD.FIRE)}: next`,
      sceneSkip: `Hold ${b(PAD.DASH)} to skip`,
      sceneSkipSeen: `${b(PAD.DASH)} skips`,
    };
  }
  if (device.kind === 'touch') {
    return {
      title: 'Touch screen',
      rows: [
        { label: 'Left thumb', text: 'Drag anywhere on the left of the screen to move up, left, down, right' },
        { keys: ['▲', '▼'], text: THROTTLE },
        { keys: ['Dash'], text: 'While moving: dash that way (passes through shots). While still: hold to boost, for as long as the ring round it lasts' },
        { keys: ['Fire'], text: 'The mech fires on its own, and swings its blade at whatever comes in reach. Hold the button to charge a shot, and let go to fire it. A tap stops the firing and the blade; another starts them again' },
        { keys: ['Lasers'], text: 'Homing lasers: sweep the reticle over targets to lock them, then press to launch at them all. The ring round it shows the locks' },
        { keys: ['Lock'], text: LOCK, only: 'parts' },
        { label: 'In the arena', text: 'The left thumb moves forward, back, left and right. ▲ and ▼ climb and dive. Dive onto the floor to land and run' },
        { keys: ['▲'], text: JUMP, only: 'power' },
        { label: 'On the street', text: 'Running with the power out: the left thumb up jumps, down slides', only: 'foot' },
        { keys: ['Cam', '·', 'II'], text: 'Chase or side-on camera · pause' },
      ],
      start: 'Tap to start',
      launch: 'Tap to launch',
      resume: '', retry: '', again: '', takeAgain: () => '',   // the card has buttons instead
      downNote: 'The rival is down: break a relay. Dash, held still, boosts at it',
      hangar: '',
      hangarKeys: 'Tap a part to fit it',
      stages: '',
      stagesKeys: 'Tap a stage',
      options: '',
      optionsKeys: 'Tap a setting',
      sideOn: 'Side-on camera',
      autopilot: 'Autopilot',
      lock: 'The Lock button moves it',
      lockNote: '',                              // its button is there to see
      heldNote: 'Facing the car until it is beaten',
      doorHeld: 'Holding at the door until it is down',
      doorNote: 'The door takes two: put out one projector as the rival goes through the other',
      box: '',                                   // the rocker says nearer
      arena: () => '',                           // the buttons say what they do
      jump: () => '▲ jumps',
      run: 'Left thumb: up jumps, down slides',
      cuts: 'The blade cuts',                    // it swings by itself
      sceneNext: 'Tap: next',
      sceneSkip: '', sceneSkipSeen: '',          // there is a button for it
    };
  }
  return {
    title: 'Keyboard',
    rows: [
      { keys: ['W', 'A', 'S', 'D'], text: 'Move up, left, down, right' },
      { keys: ['↑', '↓', 'or', 'E', 'Q'], text: THROTTLE },
      { keys: ['Space', 'or', 'J'], text: FIRE },
      { keys: ['I', 'or', 'G'], text: LASERS },
      { keys: ['L', 'or', 'F'], text: BLADE },
      { keys: ['Shift', 'or', 'K'], text: DASH },
      { keys: ['Tab', 'or', 'U'], text: LOCK, only: 'parts' },
      { label: 'In the arena', text: 'W S forward and back, A D left and right, ↑ ↓ or E Q climb and dive. Dive onto the floor to land and run' },
      { keys: ['↑', 'or', 'E'], text: JUMP, only: 'power' },
      { keys: ['W', '·', 'S'], text: RUN, only: 'foot' },
      { keys: ['C'], text: 'Chase or side-on camera' },
      { keys: ['P', '·', 'R', '·', 'M'], text: 'Pause · restart, while paused · mute' },
      { keys: ['1', '–', '7', '·', '9'], text: 'Jump to a section (the last is the boss) · the next open stage' },
      { keys: ['V', '·', 'B'], text: "Swap the arena's climb and move keys · autopilot" },
      { keys: ['O'], text: "For trying it out: cuts the mech's power for a few seconds, or brings it back", only: 'trial' },
    ],
    start: 'Press any key',
    launch: 'Press any key to launch',
    resume: 'Press P to carry on · R to restart',
    retry: 'Press R to try again',
    again: 'Press R to fly it again',
    takeAgain: (name) => `Press R to take ${name} again · Space for the whole stage`,
    downNote: 'The rival is down: break a relay. Shift, with no direction, boosts at it',
    hangar: 'H opens the hangar',
    hangarKeys: 'W S choose · Space fits it · R launches',
    stages: 'T opens the stages',
    stagesKeys: 'W A S D choose · Space takes it',
    options: 'O opens options',
    optionsKeys: 'W S choose · A D change · O goes back',
    sideOn: 'Side-on camera (C)',
    autopilot: 'Autopilot (B)',
    lock: 'Tab moves it',
    lockNote: 'Tab moves the lock',
    heldNote: 'Facing the car until it is beaten',
    doorHeld: 'Holding at the door until it is down',
    doorNote: 'The door takes two: put out one projector as the rival goes through the other',
    box: 'W A S D move · ↑ ↓ nearer, further',
    arena: (swapped) => (swapped ? 'W S up, down · ↑ ↓ forward, back' : 'W S forward, back · ↑ ↓ up, down'),
    jump: (swapped) => (swapped ? 'W jumps' : '↑ jumps'),
    run: 'W jumps  ·  S slides',
    cuts: 'L or F cuts',
    sceneNext: 'Space: next',
    sceneSkip: 'Hold Shift to skip',
    sceneSkipSeen: 'Shift skips',
  };
}

// The words on the touch screen's rocker, which does a different job in each
// view: the throttle on the path, depth in the side-on view, height in the
// arena (and at a fight on the path, which has an arena's controls), the
// jump there while the power is out ('foot'), and nearer and further in the
// box in front of the hangar door ('box').
export function rockerLabel(view) {
  return view === 'arena' ? 'Climb' : view === 'foot' ? 'Jump' : view === 'side' ? 'Depth' : view === 'box' ? 'Nearer' : 'Speed';
}

// What the touch screen's dash button shows of the mech (sim.player), each
// 0..1: `ready`, how far the dash has recovered, and `boost`, what is left in
// the gauge. `low` is when that is too little to start a boost with.
export function dashGauge(p, out = {}) {
  out.ready = 1 - Math.min(1, Math.max(0, p.dashCd / p.dashCooldown));
  out.boost = Math.min(1, Math.max(0, p.boost));
  out.low = p.boost < CFG.BOOST_MIN_START;
  return out;
}

// What its lasers button shows: the locks held, the most there can be, whether
// that is all of them, and `ready`, 0..1, how far it has recovered from a launch.
export function lockGauge(p, out = {}) {
  out.locks = p.locks.length;
  out.max = p.laserMax;
  out.full = out.locks >= out.max;
  out.ready = 1 - Math.min(1, Math.max(0, p.laserCd / CFG.LASER_RECOVER));
  return out;
}

// The ring round that button, as a stroke-dasharray for a circle 100 round: n
// of `max` equal pieces drawn, with a gap after each, and the rest left out.
export function lockDashes(n, max, gap = 4) {
  const piece = 100 / max, parts = [];
  for (let i = 0; i < n; i++) parts.push(piece - gap, gap);
  parts.push(0, +(100 - n * piece).toFixed(3));
  return parts.join(' ');
}

// The fullscreen button carries a drawing, so this is its name for a screen reader.
export function fullscreenLabel(on) {
  return on ? 'Leave full screen' : 'Full screen';
}
