// controls.mjs — the check's rules for what the controls are called on each
// device (src/controls.js), and for the gauges on the touch screen's buttons.

import { CFG } from '../../src/config.js';
import { createSim } from '../../src/sim.js';
import { PAD, PAD_FAMILIES, padFamily, controlText, createTriggers, stickVector, rockerLabel, dashGauge, lockGauge, lockDashes, fullscreenLabel } from '../../src/controls.js';
import { baseParts, topMark, loadout } from '../../src/parts.js';
import { ok, run, DT, NONE, stage } from './kit.mjs';

// --- Controls: every device names its own buttons ------------------------------
{
  // The ids are as browsers report them: Chrome, then Firefox or Safari.
  const ids = {
    switch: ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', '057e-2009-Pro Controller', 'Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)'],
    dualsense: ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', '054c-0ce6-DualSense Wireless Controller', 'DualSense Wireless Controller Extended Gamepad'],
    dualshock: ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'DUALSHOCK 4 Wireless Controller Extended Gamepad'],
    xbox: ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', '045e-02ea-Microsoft X-Box One S pad'],
    generic: ['USB Gamepad (Vendor: 0079 Product: 0011)', '', undefined],
  };
  for (const [family, list] of Object.entries(ids)) {
    for (const id of list) ok(`a gamepad is recognised as ${family}`, padFamily(id) === family, `${id} -> ${padFamily(id)}`);
  }
  ok('every family of gamepad can be recognised', PAD_FAMILIES.every((f) => ids[f]));

  const devices = [{ kind: 'keyboard', pad: 'generic' }, { kind: 'touch', pad: 'generic' }, ...PAD_FAMILIES.map((pad) => ({ kind: 'gamepad', pad }))];
  // A gamepad's buttons by the names printed on them, from the rows that name them.
  const NAMES_OF = (pad) => {
    const rows = controlText({ kind: 'gamepad', pad }).rows;
    return { fire: rows[2].keys[0], dash: rows.find((r) => /^With a direction: dash/.test(r.text)).keys[0], pause: rows.find((r) => /^Pause/.test(r.text)).keys[0] };
  };
  for (const d of devices) {
    const t = controlText(d), who = d.kind === 'gamepad' ? d.pad : d.kind;
    const said = [t.title, t.start, t.launch, t.resume, t.retry, t.again, t.hangar, t.hangarKeys, t.stages, t.stagesKeys, t.options, t.optionsKeys, t.sideOn, t.autopilot, t.arena(false), t.arena(true),
      ...t.rows.flatMap((r) => [r.text, r.label || '', ...(r.keys || [])])];
    ok(`${who}: nothing it says about the controls is missing`, said.every((v) => typeof v === 'string' && !/undefined|null/.test(v)));
    ok(`${who}: every row has keys or a heading, and says what they do`, t.rows.length >= 5 && t.rows.every((r) => (r.label || r.keys.length) && r.text));
    // A touch screen's cards have buttons, so they need no "press this" line.
    ok(`${who}: it says how to start, carry on and go again`, !!t.start && !!t.launch && (d.kind === 'touch' ? !t.resume && !t.retry : !!t.resume && !!t.retry && !!t.again));
    // A mech lost past one of a stage's places (stage 4's way out): that again is the
    // restart control (the pause card's), the whole stage the one that takes what is chosen in a list.
    const restartKey = d.kind === 'gamepad' ? NAMES_OF(d.pad).pause : 'R', wholeKey = d.kind === 'gamepad' ? NAMES_OF(d.pad).fire : 'Space';
    const took = t.takeAgain('the way out');
    ok(`${who}: it says how to take the way out again, or the whole stage`, d.kind === 'touch' ? took === ''
      : took.includes(`${restartKey} to take the way out again`) && took.includes(`${wholeKey} for the whole stage`), took);
    ok(`${who}: it says what to do when the hall's rival is down, and the button that boosts`, /relay/.test(t.downNote)
      && (d.kind === 'touch' ? /Dash/.test(t.downNote) : t.downNote.includes(d.kind === 'gamepad' ? NAMES_OF(d.pad).dash : 'Shift')), t.downNote);
    ok(`${who}: it says how to reach the hangar and how to use it`, !!t.hangarKeys && (d.kind === 'touch' ? !t.hangar : !!t.hangar));
    ok(`${who}: ...and the stage menu`, !!t.stagesKeys && (d.kind === 'touch' ? !t.stages : !!t.stages) && t.stages !== t.hangar || d.kind === 'touch');
    ok(`${who}: ...and the options, and the way back from them`, !!t.optionsKeys && (d.kind === 'touch' ? !t.options : !!t.options && !t.optionsKeys.includes('undefined') && new Set([t.options, t.stages, t.hangar]).size === 3));
  }
  // The same button, by the name printed on it.
  const fire = (pad) => controlText({ kind: 'gamepad', pad }).rows[2].keys[0];
  const pauseLine = (pad) => controlText({ kind: 'gamepad', pad }).resume;
  ok('the bottom face button fires, whatever it is called', fire('xbox') === 'A' && fire('switch') === 'B' && fire('dualsense') === '✕');
  ok('pause is named as on the pad in hand', /Menu/.test(pauseLine('xbox')) && /\+/.test(pauseLine('switch')) && /Options/.test(pauseLine('dualshock')));
  // The top face button launches the lasers in play and works the cards.
  // So do the left and right ones: they open the options and leave them.
  const { RESTART, OPTIONS: OPENS, BACK, ...inPlay } = PAD;
  ok('no gamepad button has two jobs at once', new Set(Object.values(inPlay)).size === Object.keys(inPlay).length && RESTART === PAD.LASERS && OPENS === PAD.BLADE && BACK === PAD.DASH);
  ok('...nor on a card', new Set([PAD.FIRE, RESTART, OPENS, BACK, PAD.CAMERA, PAD.PAUSE]).size === 6);
  for (const d of devices) ok(`${d.kind === 'gamepad' ? d.pad : d.kind}: it says how to launch the lasers`, controlText(d).rows.some((r) => /lasers/i.test(r.text) && r.keys));
  // The blade: its own key and button; on a touch screen it swings by itself, with the firing.
  for (const d of devices) ok(`${d.kind === 'gamepad' ? d.pad : d.kind}: it says how the blade is swung`, controlText(d).rows.some((r) => /blade/i.test(r.text) && r.keys));
  const rowOf = (pad, word) => controlText({ kind: 'gamepad', pad }).rows.find((r) => r.keys && new RegExp(word, 'i').test(r.text));
  ok('the left face button swings the blade, whatever it is called', PAD.BLADE === 2 && rowOf('xbox', '^blade').keys.join() === 'X' && rowOf('switch', '^blade').keys.join() === 'Y' && rowOf('dualsense', '^blade').keys.join() === '□');
  ok('...and no longer dashes: that is the right face button and the left bumper', rowOf('xbox', 'dash').keys.join(' ') === 'B or LB');
  ok('on the keyboard L or F swings it', controlText({ kind: 'keyboard' }).rows.find((r) => /^blade/i.test(r.text)).keys.join(' ') === 'L or F');
  ok('a touch screen has no key for it: the fire button\'s row says it swings by itself', /blade/i.test(controlText({ kind: 'touch' }).rows.find((r) => r.keys && r.keys[0] === 'Fire').text));
  // The lock on a boss made of parts: there on every device, and marked as only for that fight.
  for (const d of devices) {
    const t = controlText(d), row = t.rows.find((r) => r.only === 'parts'), who = d.kind === 'gamepad' ? d.pad : d.kind;
    ok(`${who}: it says how the lock is moved`, row && row.keys.length && /lock/i.test(row.text) && t.lock.includes(row.keys[0]) && (d.kind === 'touch' ? t.lockNote === '' : t.lockNote.includes(row.keys[0])), JSON.stringify(row));
  }
  // The jump, when the power is out, is the control that climbs; it is named with the arena's others.
  for (const d of devices) {
    const t = controlText(d), arena = t.rows.find((r) => r.label === 'In the arena').text, row = t.rows.find((r) => r.only === 'power'), who = d.kind === 'gamepad' ? d.pad : d.kind, key = t.jump(false).split(' ')[0];
    ok(`${who}: it says what jumps, and that is what climbs`, / jumps$/.test(t.jump(false)) && row && / jump$/.test(row.text) && row.keys[0] === key && arena.includes(key) && (d.kind !== 'gamepad' || key === t.rows[1].keys[0]), `${t.jump(false)} / ${JSON.stringify(row)}`);
    ok(`${who}: ...and only where the power can go out`, t.rows.every((r) => r.only === 'power' || r.only === 'foot' || !/power out/.test(r.text)));
    const foot = t.rows.find((r) => r.only === 'foot');
    ok(`${who}: it says what jumps and what slides on the street, only where there is a street to run`, /jumps.*slides/.test(t.run) && foot && /jump.*slide/.test(foot.text) && (foot.label || foot.keys.every((k) => k === '·' || t.run.toLowerCase().includes(k.toLowerCase().replace('left stick up', 'left stick')))), `${t.run} / ${JSON.stringify(foot)}`);
  }
  // What swings the blade, as the HUD's box says it of a lancer or a roadblock.
  for (const d of devices) {
    const t = controlText(d), who = d.kind === 'gamepad' ? d.pad : d.kind, row = t.rows.find((r) => r.keys && /^blade/i.test(r.text));
    ok(`${who}: it says what cuts, with the key or button the blade is on`, t.cuts === (d.kind === 'touch' ? 'The blade cuts' : `${row.keys.join(' ')} cuts`), t.cuts);
  }
  // Running the street on a gamepad: the trigger that jumps in the arena jumps there too.
  for (const pad of PAD_FAMILIES) { const t = controlText({ kind: 'gamepad', pad }); ok(`${pad}: the same trigger jumps on the street and in the arena, and the other slides`, t.run.startsWith(t.jump(false)) && t.run.includes(`${t.rows[1].keys[1]} slides`), `${t.run} / ${t.jump(false)}`); }
  {
    const pull = createTriggers(), at = (running, r, l) => { const o = pull(running, r, l); return `${o.y} ${o.throttle}`; };
    ok('flying, the triggers are the throttle, by as much as they are pulled', at(false, 0.4, 0) === '0 0.4' && at(false, 0, 1) === '0 -1' && at(false, 0, 0) === '0 0');
    at(false, 1, 0);
    ok('one held for speed as the power goes is not a jump, until it is pulled again', at(true, 1, 0) === '0 0' && at(true, 0, 0) === '0 0' && at(true, 1, 0) === '1 0');
    ok('a light touch of one is nothing', at(true, 0, 0) === '0 0' && at(true, 0.4, 0) === '0 0' && at(true, 0, 0.4) === '0 0');
    ok('pulling one lets go of the other: a jump out of a slide, with the left still held', at(true, 0, 1) === '-1 0' && at(true, 1, 1) === '1 0' && at(true, 0, 1) === '0 0' && at(true, 0, 0) === '0 0');
    ok('...and a slide with the right still held', at(true, 1, 0) === '1 0' && at(true, 1, 1) === '-1 0' && at(true, 1, 0) === '0 0');
    ok('one held for a jump as the power comes back does not open the throttle, until it is pulled again', at(false, 1, 0) === '0 0' && at(false, 0.6, 0) === '0 0' && at(false, 0, 0) === '0 0' && at(false, 1, 0) === '0 1');
  }
  ok('...and on the keyboard it moves with the climb when that is swapped', /^W /.test(controlText({ kind: 'keyboard' }).jump(true)) && /^W S up/.test(controlText({ kind: 'keyboard' }).arena(true)));
  ok('pressing the right stick in moves it, whatever that is called', PAD.LOCK === 11 && controlText({ kind: 'gamepad', pad: 'xbox' }).rows.find((r) => r.only).keys.join() === 'RS' && controlText({ kind: 'gamepad', pad: 'dualsense' }).rows.find((r) => r.only).keys.join() === 'R3');
  ok('only the keyboard has the key for trying the power out', devices.filter((d) => controlText(d).rows.some((r) => r.only === 'trial')).map((d) => d.kind).join() === 'keyboard');
  // With the blade on F, R restarts only from a card, and the keyboard says so.
  ok('the keyboard says that R restarts from the pause card', / R /.test(controlText({ kind: 'keyboard' }).resume) && /while paused/.test(controlText({ kind: 'keyboard' }).rows.find((r) => r.keys && r.keys.includes('R')).text));
  ok('the hangar is opened by the button named for it', /^Y /.test(controlText({ kind: 'gamepad', pad: 'xbox' }).hangar) && /^X /.test(controlText({ kind: 'gamepad', pad: 'switch' }).hangar) && /^H /.test(controlText({ kind: 'keyboard' }).hangar));

  const v = { x: 0, y: 0 };
  ok('the touch stick is at rest in the middle', stickVector(0, 0, 50, v).x === 0 && v.y === 0 && stickVector(4, -3, 50, v).x === 0 && v.y === 0);
  stickVector(50, 0, 50, v);
  ok('...full at its edge', Math.abs(v.x - 1) < 1e-9 && Math.abs(v.y) < 1e-9);
  stickVector(0, -200, 50, v);
  ok('...no more than full beyond it, and up the screen is up', Math.abs(v.y - 1) < 1e-9 && v.x === 0);
  stickVector(-30, 30, 50, v);
  ok('...and in between, part way, down and to the left', v.x < 0 && v.y < 0 && Math.abs(v.x - v.y) < 1e-9 && Math.hypot(v.x, v.y) > 0.5 && Math.hypot(v.x, v.y) < 1);
  ok("the rocker is named for its job in each view", rockerLabel('path') === 'Speed' && rockerLabel('side') === 'Depth' && rockerLabel('arena') === 'Climb' && rockerLabel('foot') === 'Jump');
  ok('the fullscreen button is named for what it will do', fullscreenLabel(false) && fullscreenLabel(true) && fullscreenLabel(false) !== fullscreenLabel(true));
}

// --- The gauge on the touch screen's dash button ------------------------------
for (const where of ['path', 'arena']) {
  const fresh = () => createSim(stage, where === 'arena' ? { startArena: true } : {});
  const dash = fresh();
  let g = dashGauge(dash.player);
  ok(`${where}: the dash button starts ready, its ring full`, g.ready === 1 && g.boost === 1 && !g.low);
  run(dash, DT, { ...NONE, x: 1, dash: true });
  ok(`${where}: a dash empties the sweep and leaves the ring`, dashGauge(dash.player).ready < 0.05 && dashGauge(dash.player).boost === 1);
  run(dash, CFG.DASH_COOLDOWN / 2, NONE);
  g = dashGauge(dash.player);
  ok(`${where}: ...it sweeps back as the dash recovers`, g.ready > 0.4 && g.ready < 0.6, `${g.ready}`);
  run(dash, CFG.DASH_COOLDOWN, NONE);
  ok(`${where}: ...and is full when the dash is ready`, dashGauge(dash.player).ready === 1);

  // A better back unit shortens the cooldown, and the sweep must keep to it.
  const tuned = createSim(stage, { startArena: where === 'arena', loadout: loadout({ ...baseParts(), back: topMark('back') }) });
  run(tuned, DT, { ...NONE, x: 1, dash: true });
  ok(`${where}: the sweep keeps to the mech's own cooldown`, tuned.player.dashCooldown < CFG.DASH_COOLDOWN && dashGauge(tuned.player).ready < 0.05, `${dashGauge(tuned.player).ready}`);

  const boost = fresh();
  run(boost, 1, { ...NONE, dash: true });
  g = dashGauge(boost.player);
  ok(`${where}: a boost drains the ring and leaves the sweep`, g.ready === 1 && Math.abs(g.boost - (1 - CFG.BOOST_DRAIN)) < 0.02 && !g.low, `${g.boost}`);
  run(boost, 1.1, { ...NONE, dash: true });
  ok(`${where}: ...and it says when there is too little to start another`, dashGauge(boost.player).low && dashGauge(boost.player).boost >= 0);
}

// --- The gauge on its lasers button ---------------------------------------------
{
  const p = { locks: [], laserMax: 4, laserCd: 0 };
  let g = lockGauge(p);
  ok('the lasers button starts empty and ready to gather', g.locks === 0 && g.max === 4 && g.ready === 1 && !g.full);
  p.locks = [1, 2, 3, 4];
  ok('...is full when every lock is taken', lockGauge(p).full);
  p.locks = []; p.laserCd = CFG.LASER_RECOVER / 2;
  g = lockGauge(p);
  ok('...and sweeps back after a launch', g.ready === 0.5 && !g.full);
  // Its ring is a run of equal pieces, one for each lock, of a circle 100 round.
  const sum = (n, max) => lockDashes(n, max).split(' ').map(Number).reduce((a, b) => a + b, 0);
  ok('its ring has a piece for each lock', lockDashes(3, 4).split(' ').length === 8 && lockDashes(4, 8).split(' ').length === 10);
  ok('...and always goes once round', [[0, 4], [2, 4], [4, 4], [5, 8], [8, 8]].every(([n, max]) => Math.abs(sum(n, max) - 100) < 0.01), [[0, 4], [2, 4], [8, 8]].map(([n, m]) => lockDashes(n, m)).join(' | '));
}
