// credits.mjs — the check's rules for the credits: what they say (src/credits.js),
// how they roll, and where they come on the page (src/main.js, run here with
// page_kit.mjs): between the last picture and the result, changing neither the
// save nor the result, and again from the options.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { CAST } from '../../src/story.js';
import { STAGE_NAMES } from '../../src/stage.js';
import { SAVE_KEY, OPTIONS, freshSave } from '../../src/save.js';
import { SKIP_HOLD } from '../../src/scene.js';
import { pilot } from '../../src/pilot.js';
import { MAKER, MADE_WITH, ROLL_LEAST, ROLL_MOST, credits, createRoll, fitRoll, rollTime, stepRoll } from '../../src/credits.js';
import { openPage } from './page_kit.mjs';
import { ok, root, DT } from './kit.mjs';

const read = (f) => readFileSync(path.join(root, f), 'utf8');

// --- What they say -----------------------------------------------------------------
{
  const parts = credits(''), of = (kind) => parts.find((q) => q.kind === kind);
  ok('the credits open on the title and end on thanks', parts[0].kind === 'title' && parts[0].heading === 'Argent Frame X' && parts.at(-1).kind === 'end');
  ok('every part has a heading, and every row something to read', parts.every((q) => q.heading && q.rows.every((r) => r.name || r.note)));

  const cast = of('cast').rows, told = Object.values(CAST).filter((c) => c.part);
  ok('the cast is everyone on the radio, by their own heading and colour', cast.length === told.length && cast.every((r, i) => r.lead === told[i].heading && r.tone === told[i].tone && r.note === told[i].part && r.name === told[i].name));
  ok('...but for ????, which is Helm before anyone knows it', Object.keys(CAST).filter((who) => !CAST[who].part).join() === 'unknown');
  // The cast's table in the script says who each is.
  const table = read('docs/plan/story.md').split('\n').filter((l) => /^\| [A-Z?]/.test(l));
  const astray = cast.filter((r) => r.name && !table.some((l) => l.startsWith(`| ${r.lead} | ${r.name},`))).map((r) => r.lead);
  ok("...each named as the script's table of the cast names them", astray.length === 0, astray.join(', '));

  ok("the stages are the game's, numbered in order", of('stages').rows.map((r) => `${r.lead} ${r.name}`).join() === STAGE_NAMES.map((n, i) => `0${i + 1} ${n}`).join());

  // What the page loads from elsewhere is what is credited: no more and no less.
  const loads = Object.values(JSON.parse(read('index.html').match(/<script type="importmap">([^<]*)</)[1]).imports).map((url) => url.match(/npm\/([a-z.-]+)@/)[1]);
  const plain = (name) => name.toLowerCase().replace(/\.js$/, '');
  const libraries = MADE_WITH.filter((m) => /licence/.test(m.note)).map((m) => plain(m.name)).sort();
  ok('the libraries credited are those the page loads', libraries.join() === [...new Set(loads)].sort().join(), libraries.join());
  ok('the page loads no typeface, so none is credited', !/@font-face|fonts\.g/.test(read('style.css') + read('index.html')));

  // Whoever made the game is named as they ask to be, and until then not at all.
  ok('with no maker named there is nothing in its place', !of('maker') && !credits('  ').some((q) => q.kind === 'maker'));
  const named = credits('Somebody');
  ok('...and a maker named comes under the title', named[1].kind === 'maker' && named[1].rows[0].name === 'Somebody' && named.length === parts.length + 1);
  ok('...as the game has it', credits().some((q) => q.kind === 'maker') === !!MAKER.trim());
}

// --- The roll ----------------------------------------------------------------------
// To its end at one length of frame, or until stop(roll).
function rolled(size, dt = 1 / 60, stop = () => false) {
  const roll = createRoll(), ys = [];
  fitRoll(roll, size);
  while (!roll.done && ys.length < 1e5 && !stop(roll)) { stepRoll(roll, {}, dt); ys.push(roll.y); }
  return { roll, ys };
}
{
  // From a small phone on its side to a very large screen, at every density.
  const slow = [], uneven = [], between = [];
  for (const view of [200, 270, 340, 440, 700, 900, 1300, 2000]) for (const text of [900, 1200, 1600, 2400]) for (const dots of [1, 1.25, 1.5, 2, 2.625, 3]) {
    const { roll, ys } = rolled({ view, text, dots }), name = `${view} + ${text} at ${dots}`;
    if (roll.t < ROLL_LEAST - 0.1 || roll.t > ROLL_MOST + 0.1) slow.push(`${name}: ${roll.t.toFixed(1)} s`);
    const at = ys.slice(0, -1).map((y) => y * dots), steps = at.slice(1).map((y, i) => Math.round((y - at[i]) * 1000) / 1000);
    if (at.some((y) => Math.abs(y - Math.round(y)) > 1e-6)) between.push(name);
    // One dot now and then, or the same number of them every frame.
    const most = Math.max(...steps), rests = roll.step < 1 ? Math.round(1 / roll.step) : 1;
    if (most !== Math.max(1, roll.step) || steps.some((s, i) => (roll.step < 1 ? s > 0 && i + rests < steps.length && steps[i + rests] !== s : s !== most))) uneven.push(name);
  }
  ok(`the credits take ${ROLL_LEAST} to ${ROLL_MOST} seconds in any window`, slow.length === 0, slow.slice(0, 4).join('; '));
  ok("...always on the screen's own dots, so nothing is blurred", between.length === 0, between.slice(0, 4).join('; '));
  ok('...and as far in one frame as in the next', uneven.length === 0, uneven.slice(0, 4).join('; '));

  const size = { view: 700, text: 1300, dots: 2 };
  const { roll, ys } = rolled(size);
  ok('they roll from below the window until the last of them is out of it', ys[0] < 4 && roll.y === size.view + size.text && roll.done);
  ok('...in the same time whatever the frame rate', [1 / 144, 1 / 30, 0.1].every((dt) => Math.abs(rolled(size, dt).roll.t - roll.t) <= 0.11));
  // A frame a little early or late still lands on its dot.
  const shaken = createRoll();
  fitRoll(shaken, size);
  let steady = true;
  for (let i = 0, was = 0; i < 1200; i++) {
    stepRoll(shaken, {}, 1 / 60 + (i % 2 ? 1 : -1) * 0.0012);
    if (i > 1 && Math.abs((shaken.y - was) * size.dots - shaken.step) > 1e-6) steady = false;
    was = shaken.y;
  }
  ok('...and evenly though the frames come a little early and late', steady);

  const idle = createRoll();
  for (let i = 0; i < 600; i++) stepRoll(idle, {}, 0.1);
  ok('nothing rolls until its window has been measured', idle.y === 0 && !idle.done);
  fitRoll(idle, { view: 0, text: 0, dots: 1 });
  ok('...nor by a window with no size', idle.way === 0);

  const half = rolled(size, 1 / 60, (r) => r.y >= 1000).roll, gone = half.y / half.way;
  fitRoll(half, { view: 300, text: 1500, dots: 3 });
  ok('a window that changes size leaves them as far on as they were', Math.abs(half.y / half.way - gone) < 0.01 && Math.abs(rollTime(half) - 45) <= 15);
  const y = half.y;
  fitRoll(half, { view: 300, text: 1500, dots: 3 });
  ok('...and one that does not changes nothing', half.y === y);
}

// --- Skipped, as a scene is -----------------------------------------------------------
{
  const held = (seconds, roll) => { for (let t = 0; t < seconds - 1e-9 && !roll.done; t += DT) stepRoll(roll, { dash: true }, DT); return roll; };
  const fresh = () => { const r = createRoll(); fitRoll(r, { view: 700, text: 1300, dots: 1 }); return r; };
  ok('a dash held from before they came up does not skip them', !held(3, fresh()).done);
  const r = fresh();
  stepRoll(r, {}, DT);
  held(SKIP_HOLD * 0.7, r);
  ok('let go too soon they roll on', !r.done && r.skip > 0);
  for (let i = 0; i < 60; i++) stepRoll(r, {}, DT);
  ok('...and the ring empties again', !r.done && r.skip === 0);
  held(SKIP_HOLD + 2 * DT, r);
  ok('held for as long as a scene asks, they are skipped', r.done && r.t < 5);
}

// --- On the page --------------------------------------------------------------------------
// Stage 6 taken up at the core's gate and flown to the game's end, for keeps or
// as practice, and then whatever the rule does. The save is one that has
// come as far as stage 6, with the radio but no scenes, unless it says.
const saveOf = (more = {}) => { const data = { ...freshSave(), story: 'radio', ...more }; data.stages.forEach((q, i) => { q.clears = i < 5 ? 1 : data.stages[i].clears; }); return { key: SAVE_KEY, data }; };
const DASH = { x: 0, y: 0, throttle: 0, dash: true };
async function finish({ practice = false, more = {} } = {}) {
  const page = await openPage({ search: '?stage=6', save: saveOf(more) }), { game } = page;
  // The pilot flies the simulation: main.js turns an arena's controls round first.
  let press = false;
  page.held = (sim) => { press = !press; if (game.mode !== 'play') return { fire: press }; const w = pilot(sim); return sim.mode === 'arena' ? { ...w, y: w.throttle, throttle: w.y } : w; };
  const p = game.sim.player;
  game.begin(0, { practice, from: { place: game.stage.places.length - 1, hull: p.maxHull, shield: p.shieldMax, weapon: p.weapon, score: 0, salvage: 0, kills: 0 } });
  page.go(400, () => game.mode === 'ending' || game.sim.state === 'dead');
  page.held = () => ({});
  return page;
}
const run = (page) => JSON.stringify(page.game.sim.player) + page.game.sim.score;
{
  const page = await finish(), { game } = page;
  ok("the game's end comes up on its last picture", game.mode === 'ending' && page.cards.at(-1) === 'ending');
  const kept = page.kept(), was = run(page), quiet = page.sound;
  page.go(CFG.END_CARD - 1, () => game.mode !== 'ending');
  ok('...which has its time by itself', game.mode === 'ending');
  page.go(60, () => game.mode !== 'ending');
  ok('the credits come after it, and not the result', game.mode === 'credits' && page.cards.at(-1) === 'credits' && !page.result && !!page.roll);
  // Nothing but the way to skip does anything.
  const { press } = page;
  for (const does of ['any', 'confirm', 'pause', 'restart', 'hangar', 'stages', 'options', 'back', 'start', 'menuRestart', 'tap']) press[does]();
  press.jump(0); press.menu(1); press.side(1);
  page.go(5);
  ok('...and no other control takes them down', game.mode === 'credits' && page.roll.y > 0);
  ok('...the sound goes on as it was over the last picture', page.sound.running === quiet.running && page.sound.track === quiet.track && page.sound.intensity === quiet.intensity);
  const t = page.roll.t;
  page.go(ROLL_MOST + 1, () => game.mode !== 'credits');
  ok('...they roll to their end, and then the result comes up', t < 6 && game.mode === 'over' && page.cards.at(-1) === 'clear' && page.roll === null);
  ok('...once', page.cards.filter((c) => c === 'credits').length === 1);
  ok('the credits change nothing in the save', page.kept() === kept && JSON.stringify(game.save) === kept);
  ok('...nor in the run', run(page) === was);
  const whole = JSON.stringify(page.result);

  const cut = await finish();
  cut.go(CFG.END_SKIP + 0.1);
  cut.press.any();
  ok('a press takes the last picture to the credits', cut.game.mode === 'credits');
  cut.go(1);
  cut.held = () => DASH;
  cut.go(SKIP_HOLD + 0.1, () => cut.game.mode !== 'credits');
  ok('...the dash held takes them to the result', cut.game.mode === 'over' && cut.cards.at(-1) === 'clear');
  ok('skipped or not, the result and the save are the same', JSON.stringify(cut.result) === whole && cut.kept() === kept);

  const tapped = await finish();
  tapped.go(60, () => tapped.game.mode === 'credits');
  tapped.buttons.skip();
  ok("the touch screen's button skips them too", tapped.game.mode === 'over' && JSON.stringify(tapped.result) === whole);
  // The end reached again rolls them again.
  const g = tapped.game;
  tapped.go(1);
  tapped.held = (sim) => { const w = pilot(sim); return sim.mode === 'arena' ? { ...w, y: w.throttle, throttle: w.y } : w; };
  const p = g.sim.player;
  g.begin(0, { from: { place: g.stage.places.length - 1, hull: p.maxHull, shield: p.shieldMax, weapon: p.weapon, score: 0, salvage: 0, kills: 0 } });
  tapped.go(500, () => g.mode === 'credits' || g.sim.state === 'dead');
  ok('they come up each time the end is reached', g.mode === 'credits' && g.save.stages[5].clears === 2);

  const told = await finish({ more: { story: 'full', lines: 'auto' } });
  told.go(60, () => told.game.mode !== 'ending');
  ok('...with the scenes told as well', told.game.mode === 'credits' && told.game.save.seen.length > 0);

  const practice = await finish({ practice: true });
  const before = practice.kept();
  practice.go(60, () => practice.game.mode !== 'ending');
  ok('practice has its last picture and then its result, with no credits', practice.game.mode === 'over' && !practice.cards.includes('credits') && practice.result.payout.practice && practice.kept() === before);
}
{
  // Another stage has no such end.
  const page = await openPage({ search: '?stage=1', save: saveOf() });
  page.game.begin();
  page.game.sim.state = 'clear';
  page.go(1);
  ok('a stage with no ending goes straight to its result', page.game.mode === 'over' && !page.cards.includes('ending') && !page.cards.includes('credits'));

  // Again, from the options.
  page.press.options();
  ok('before the game is finished the options do not have them', page.game.mode === 'options' && page.options.credits === false);
  page.press.menu(-1);
  ok('...and the way back is the last row', page.options.cursor === OPTIONS.length);
  page.press.side(1);
  page.game.openCredits();
  ok('...nor can they be opened', page.game.mode === 'options' && page.options.cursor === OPTIONS.length);
}
{
  const data = freshSave();
  for (const q of data.stages) q.clears = 1;
  const page = await openPage({ search: '?stage=1', save: { key: SAVE_KEY, data } }), { game, press } = page;
  press.any();
  page.go(1);
  const open = () => { press.options(); press.menu(-1); press.confirm(); page.go(1); };
  open();
  const kept = page.kept();
  ok('once it has been finished they are the last of the options', game.mode === 'credits' && page.options.credits === true && page.options.cursor === OPTIONS.length + 1);
  page.go(ROLL_MOST + 1, () => game.mode !== 'credits');
  ok('...they go back to the options when they are done', game.mode === 'options' && page.options.cursor === OPTIONS.length + 1 && page.kept() === kept && !page.result);
  press.side(-1);
  ok('...beside the way back', page.options.cursor === OPTIONS.length);
  press.side(1);
  const away = [];
  for (const does of ['pause', 'back', 'options', 'start']) {
    press.confirm();
    page.go(0.5);
    const up = game.mode === 'credits';
    press[does]();
    if (!up || game.mode !== 'options') away.push(does);
  }
  ok('...and whatever leaves the options leaves them', away.length === 0, away.join(', '));
  press.confirm(); page.go(0.5);
  page.held = () => DASH;
  page.go(SKIP_HOLD + 0.1);
  ok('...or the dash held, as at the end', game.mode === 'options');
  page.held = () => ({});
  press.back();
  ok('...and the options go back to the card they were opened from', game.mode === 'stages');
}
