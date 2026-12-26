// check_scenes.mjs — the check's rules for how the story is told: the radio
// (src/comms.js), the scene player and its cameras (src/scene.js), the save's
// part of it, and each stage flown by the test pilot with the story listening:
// every scene and every line on the radio has to have its moment in that run,
// every camera has to stand clear, and a scene has to leave the run as it
// found it. One of the areas of tools/check.mjs, which runs it; the rules for
// the words themselves are tools/check_story.mjs.
//
// On its own: node tools/check_scenes.mjs        (all of it)
//             node tools/check_scenes.mjs 4      (the flown run of stage 4 only)

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { makeStage, STAGE_LAST } from '../src/stage.js';
import { createSim, step } from '../src/sim.js';
import { pilot } from '../src/pilot.js';
import { CALLS, SCENES, CAST, lineTime } from '../src/story.js';
import { createComms, hear, stepComms, idle, handOver, giveTime, GIVE, STALE, LOG, createTally, isMoment, note } from '../src/comms.js';
import { createDirector, direct, next, createShow, stepShow, cameraOf, focusOf, speakerOf, shotCamera, clearCamera, cameraBlocked, moveOf, anchorOf, sceneById, LETTERS, SKIP_HOLD, HOLD, CLEAR, readTime } from '../src/scene.js';
import { SAVE_VERSION, STORY, MIGRATIONS, migrate, freshSave, sawScene } from '../src/save.js';
import { controlText, PAD_FAMILIES } from '../src/controls.js';
import { ok, root, DT } from './check/kit.mjs';

// Everything in the simulation that can be counted, as one number: a scene
// must leave it as it was. The stage is left out (it does not change), and
// anything met twice is counted once.
function digest(sim) {
  const seen = new WeakSet();
  let sum = 0, n = 0;
  const walk = (v, depth) => {
    if (typeof v === 'number') { if (Number.isFinite(v)) sum = (sum * 1.000001 + v * (1 + (n++ % 97))) % 1e15; return; }
    if (typeof v === 'boolean') { sum += v ? 1 + (n++ % 13) : 0; return; }
    if (typeof v === 'string') { sum += v.length * (1 + (n++ % 7)); return; }
    if (!v || typeof v !== 'object' || seen.has(v) || depth > 12) return;
    seen.add(v);
    if (Array.isArray(v)) { sum += v.length; for (const q of v) walk(q, depth + 1); return; }
    if (v instanceof Map || v instanceof Set) { sum += v.size; for (const q of v.values()) walk(q, depth + 1); return; }
    for (const k of Object.keys(v)) if (k !== 'stage') walk(v[k], depth + 1);
  };
  walk(sim, 0);
  return sum;
}

// Does anything in src/ make an event of this type?
let sources = null;
function made(type) {
  if (!sources) sources = readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
  return new RegExp(`type: '${type}'`).test(sources);
}

// One stage, flown from its beginning by the test pilot with the radio and
// the director listening, as the page has them. Each scene that comes up is
// played through there and then, pressing the fire control whenever a line is
// up, with its camera looked at on every frame.
function fly(n) {
  const stage = makeStage(n), sim = createSim(stage);
  const comms = createComms(n), director = createDirector(n);
  const begun = new Set(), played = [], blocked = [], changed = [], unsettled = [], blurred = new Set();
  const taken = new Map(), resumed = [];   // the calls a scene came up over, and any the radio went on with after it
  const said = (line) => { if (!line) return; begun.add(line.call.id); if (taken.has(line.call.id)) resumed.push(`${line.call.id} after ${taken.get(line.call.id)}`); };
  const cam = { pos: [0, 0, 0], look: [0, 0, 0], fov: 50, play: 0 };
  const watch = (scene) => {
    // What the radio was in the middle of saying, the scene says first.
    const open = comms.now && comms.now.call.id, first = handOver(comms);
    if (open) taken.set(open, scene.id);
    const before = digest(sim), show = createShow(scene, { first });
    let frames = 0, press = false, lines = 0;
    while (!show.done && frames++ < 60 * 240) {
      // Press and let go by turns, as a thumb does.
      press = !press && !!show.line && show.line.full;
      lines += stepShow(show, { fire: press, dash: false }, 1 / 60).filter((e) => e.type === 'line').length;
      if (show.done) break;
      cameraOf(show, sim, cam);
      const at = focusOf(show, sim), lit = speakerOf(show, sim);
      if (![at.s, at.x, at.y].every(Number.isFinite) || !(at.hold >= 3)) blurred.add(`${scene.id} beat ${show.i}: no focus`);
      if (lit && !show.line) blurred.add(`${scene.id} beat ${show.i}: ${lit} lit with nothing said`);
      const shot = show.shot;
      if (shot && !shot.free && !shot.play) {
        const why = cameraBlocked(sim, cam.pos);
        if (why && !blocked.some((b) => b.id === scene.id && b.i === show.i)) blocked.push({ id: scene.id, i: show.i, why, at: cam.pos.map((v) => v.toFixed(1)).join(', ') });
      }
      if (!cam.pos.concat(cam.look, [cam.fov]).every(Number.isFinite)) blocked.push({ id: scene.id, i: show.i, why: 'not a number', at: '' });
    }
    // It ends on what the simulation has: no pose held, nothing drawn out of place.
    const posed = Object.entries(show.pose).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
    const moved = Object.keys(show.move).filter((who) => moveOf({ move: { [who]: { ...show.move[who], t: 1e9 } } }, who).some((v) => Math.abs(v) > 1e-9));
    if (posed.length || moved.length) unsettled.push(`${scene.id} (${[...posed, ...moved.map((w) => `${w} moved`)].join(', ')})`);
    if (!show.done) unsettled.push(`${scene.id} (never ends)`);
    const own = scene.beats.filter((b) => b.say).length;
    if (lines !== own + first.length) unsettled.push(`${scene.id} (${lines} lines said, not its ${own} and the radio's ${first.length})`);
    if (digest(sim) !== before) changed.push(scene.id);
    played.push(scene.id);
  };
  const stage_ = (events, dt) => { let q = direct(director, events, dt); while (q) { watch(q); q = next(director); } };
  stage_([{ type: 'begin' }], 0);
  for (let i = 0; i < 900 / DT && sim.state === 'play'; i++) {
    step(sim, pilot(sim), DT);
    hear(comms, sim.events, sim);
    stage_(sim.events, DT);
    sim.events.length = 0;
    // The HUD's box is red while something of the enemy's winds up: stood in
    // for here by any line or mark that is up in a fight.
    const red = sim.mode !== 'path' && ((sim.beam && sim.beam.state !== 'fire') || sim.lines?.length > 0 || sim.guns?.some((g) => g.t > 0));
    said(stepComms(comms, DT, { power: sim.player.power, red: !!red }));
  }
  // The game's end: what the radio says over the last picture.
  if (sim.state === 'clear' && stage.ending) hear(comms, [{ type: 'ending' }], sim);
  for (let i = 0; i < 120 / DT && !idle(comms); i++) said(stepComms(comms, DT, { power: true, red: false }));

  const name = `stage ${n}`;
  ok(`${name}: the test pilot clears it with the story listening`, sim.state === 'clear', `${sim.state} at ${sim.player.s.toFixed(0)}, hull ${sim.player.hull}`);
  const scenes = SCENES.filter((q) => q.stage === n), calls = CALLS.filter((c) => c.stage === n);
  const unmet = scenes.filter((q) => !played.includes(q.id)).map((q) => `${q.id} (on ${q.on})`);
  ok(`${name}: every scene's moment comes in the test pilot's run`, unmet.length === 0, unmet.join(', '));
  // A call marked `rare` waits on something the player may never do (a parry):
  // the pilot's run need not make its event, but the simulation must be able to.
  const unheard = calls.filter((c) => !comms.said.has(c.id) && !c.rare).map((c) => `${c.id} (${c.on ? `on ${c.on}` : 'laid'})`);
  ok(`${name}: every call's moment comes in it`, unheard.length === 0, unheard.join(', '));
  const never = calls.filter((c) => c.rare && !made(c.on)).map((c) => `${c.id} (on ${c.on})`);
  ok(`${name}: ...and a rare one's is an event the simulation makes`, never.length === 0, never.join(', '));
  const lost = calls.filter((c) => comms.said.has(c.id) && !begun.has(c.id)).map((c) => c.id);
  ok(`${name}: ...and each is said, not left to go stale behind another`, lost.length === 0, lost.join(', '));
  ok(`${name}: a call a scene came up over is gone on with in the scene, not after it`, resumed.length === 0 && comms.now === null, resumed.join(', '));
  ok(`${name}: every scene's camera stands inside the arena and outside cover`, blocked.length === 0, blocked.map((b) => `${b.id} beat ${b.i}: ${b.why} at ${b.at}`).join('; '));
  ok(`${name}: every shot has something in focus, and only a speaker is lit`, blurred.size === 0, [...blurred].join('; '));
  ok(`${name}: every scene ends on what the simulation has`, unsettled.length === 0, unsettled.join(', '));
  ok(`${name}: a scene played leaves the run as it was`, changed.length === 0, changed.join(', '));
  return sim;
}

function checkScenes(only) {
  if (only) { fly(only); return; }

  // --- How a scene is photographed --------------------------------------------------
  {
    const read = (f) => readFileSync(path.join(root, 'src', f), 'utf8'), lens = read('art/lens.js'), render = read('render.js'), post = read('art/post.js');
    ok('nothing is out of focus in play, and no speaker is lit: only in a scene and the hangar',
      /if \(!show\) \{\s*on = shot = null; lit = 0;\s*return hangar > 0 \? set\(.*\) : null;\s*\}/.test(lens) && lens.indexOf('lens.talk = null;') < lens.indexOf('if (!show)')
      && /picture\.focus = last \? null : lens\.frame\(sim, dt, show, SHOT\.play, title \? cam\.hangar : 0,/.test(render) && /picture\.talk = last \? null : lens\.talk;/.test(render)
      && /focus = null, talk = null \}/.test(post) && (render.match(/focus: \{ near/g) || []).length === 1);
    const show = createShow(sceneById('deck-meet')), rival = { kind: 'rival', s: 9, x: 1, y: 2, radius: 2 }, crab = { kind: 'crab', s: 9, x: 1, y: 2, radius: 9 };
    const lit = (who, boss) => speakerOf({ ...show, line: who && { who } }, { boss, player: { s: 0, x: 0, y: 0 } });
    ok('the light is on whoever speaks, if they are there to be seen', lit('argent', rival) === 'mech' && lit('rook', rival) === 'rival' && lit('helm', crab) === 'boss'
      && lit('helm', rival) === null && lit('rook', crab) === null && lit(null, rival) === null);
  }

  // --- The four plain files ------------------------------------------------------
  for (const f of ['story.js', 'comms.js', 'scene.js', 'credits.js']) {
    const text = readFileSync(path.join(root, 'src', f), 'utf8');
    const imports = [...text.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
    ok(`src/${f} imports no three.js and touches no DOM`, !/\bdocument\.|\bwindow\.|\blocalStorage\b|\bperformance\./.test(text) && imports.every((i) => ['./story.js', './comms.js', './scene.js', './stage.js'].includes(i)), imports.join(', '));
    ok(`src/${f} has no randomness and reads no clock`, !/Math\.random|Date\.now/.test(text));
  }

  // --- The save's part -------------------------------------------------------------
  {
    const fresh = freshSave();
    ok('a new save has seen no scene, and wants the story in full', Array.isArray(fresh.seen) && fresh.seen.length === 0 && fresh.story === 'full' && STORY[0] === 'full');
    const v4 = migrate({ v: 4, salvage: 77, parts: fresh.parts, runs: 3, clears: 1, stages: [{ clears: 1, best: 900 }] });
    ok('a save from before the story keeps everything, and gains it', v4.v === SAVE_VERSION && SAVE_VERSION >= 5 && typeof MIGRATIONS[4] === 'function' && v4.salvage === 77 && v4.stages[0].best === 900 && v4.seen.length === 0 && v4.story === 'full');
    const odd = migrate({ v: SAVE_VERSION, seen: ['deck-meet', 7, 'deck-meet', null, 'x'.repeat(99)], story: 'loud' });
    ok('nonsense in the list of scenes seen, or for how much story is wanted, is put right', odd.seen.join() === 'deck-meet' && odd.story === 'full' && migrate({ v: SAVE_VERSION, seen: 'all' }).seen.length === 0);
    ok('...and what is wanted is kept', STORY.every((s) => migrate({ v: SAVE_VERSION, story: s }).story === s));
    const s = freshSave();
    ok('a scene is seen for the first time once', sawScene(s, 'deck-meet') === true && sawScene(s, 'deck-meet') === false && s.seen.length === 1 && migrate(JSON.parse(JSON.stringify(s))).seen.join() === 'deck-meet');
  }

  // --- What a scene says of its two controls --------------------------------------
  {
    const devices = [{ kind: 'keyboard' }, { kind: 'touch' }, ...PAD_FAMILIES.map((pad) => ({ kind: 'gamepad', pad }))];
    const texts = devices.map((d) => controlText(d));
    ok('every device names the control that brings the next line', texts.every((t) => typeof t.sceneNext === 'string' && t.sceneNext.length > 0));
    ok('...and the one that skips, but for the touch screen, which has a button', texts.every((t, i) => (devices[i].kind === 'touch') === (t.sceneSkip === '') && (devices[i].kind === 'touch') === (t.sceneSkipSeen === '')));
  }

  // --- Moments ---------------------------------------------------------------------
  {
    const t = createTally(), hits = [];
    const entries = [
      { id: 'first', on: 'relay' }, { id: 'second', on: 'relay', nth: 2 }, { id: 'held', on: 'bossdown', where: { held: true } },
      { id: 'later', on: 'gun', after: 'phase' },
    ];
    for (const e of [{ type: 'gun' }, { type: 'relay' }, { type: 'bossdown' }, { type: 'phase' }, { type: 'relay' }, { type: 'gun' }, { type: 'bossdown', held: true }, { type: 'gun' }, { type: 'relay' }]) {
      for (const q of entries) if (isMoment(t, q, e)) hits.push(q.id);
      note(t, e);
    }
    ok('a moment is the nth event of its kind, with the fields it asks for, after the one it waits on', hits.join() === 'first,second,later,held', hits.join());
  }

  // --- The radio -------------------------------------------------------------------
  {
    const path_ = { mode: 'path', player: { power: true } }, fight = { mode: 'arena', player: { power: true } }, dark = { mode: 'path', player: { power: false } };
    const laid = CALLS.filter((c) => !c.on), stageOf = (c) => c.stage;
    const byStage = (n) => laid.filter((c) => c.stage === n);
    const three = [1, 2, 3, 4, 5, 6].map(byStage).find((l) => l.length >= 3) || [];
    const forSecs = (comms, secs, opts) => { const began = []; for (let i = 0; i < Math.round(secs / DT); i++) { const l = stepComms(comms, DT, opts); if (l) began.push(l.text); } return began; };
    const one = three[0];
    ok('there are calls laid on a path to try the radio with', three.length >= 3);
    if (one) {
      let c = createComms(stageOf(one));
      ok('the radio says nothing until it is told to', idle(c) && c.now === null && stepComms(c, DT) === null);
      hear(c, [{ type: 'say', id: one.id }], path_);
      const first = stepComms(c, DT);
      ok('a call laid on the path is said as the mech passes it, by its speaker', !!first && first.text === one.lines[0][1] && first.heading === CAST[one.lines[0][0]].heading && c.now === first);
      const total = one.lines.reduce((t, l) => t + lineTime(l[1]), 0);
      forSecs(c, total - 0.2);
      const still = !!c.now;
      forSecs(c, 0.4);
      ok('a line stays up 2.2 seconds and 0.045 more a letter, and then the radio is quiet', still && idle(c) && Math.abs(lineTime('x'.repeat(40)) - (2.2 + 0.045 * 40)) < 1e-9);
      hear(c, [{ type: 'say', id: one.id }], path_);
      ok('a call is said once', idle(c));

      // One at a time; the rest wait, and what has waited too long is dropped.
      c = createComms(stageOf(one));
      hear(c, three.slice(0, 3).map((q) => ({ type: 'say', id: q.id })), path_);
      const began = forSecs(c, 60);
      const waits = [0, total, total + three[1].lines.reduce((t, l) => t + lineTime(l[1]), 0)];
      const due = three.slice(0, 3).filter((q, i) => waits[i] <= STALE).flatMap((q) => q.lines.map((l) => l[1]));
      ok('one line at a time: the others wait their turn, and one that has waited six seconds is dropped', began.join('|') === due.join('|') && due.length < three.slice(0, 3).flatMap((q) => q.lines).length && STALE === 6, `${began.length} said of ${due.length} due`);
      ok('the pause card\'s log is the last six lines said', c.log.length === Math.min(LOG, began.length) && LOG === 6 && c.log.at(-1).text === began.at(-1));

      // The radio needs power.
      c = createComms(stageOf(one));
      hear(c, [{ type: 'say', id: one.id }], dark);
      ok('with the power out what would have been said is lost', idle(c) && forSecs(c, 3, { power: false }).length === 0 && forSecs(c, 3).length === 0);
      c = createComms(stageOf(one));
      hear(c, [{ type: 'say', id: three[0].id }, { type: 'say', id: three[1].id }], path_);
      forSecs(c, 0.5);
      const cut = !!c.now && stepComms(c, DT, { power: false }) === null && c.now === null;
      ok('...and a line being said is cut off, with whatever was waiting', cut && idle(c) && forSecs(c, 10).length === 0);
    }

    // An exchange, and a moment in a fight.
    const exchange = CALLS.find((q) => q.lines.length >= 2);
    ok('there is an exchange to try the radio with', !!exchange);
    if (exchange) {
      const c = createComms(exchange.stage);
      hear(c, [exchange.on ? { type: exchange.on, ...(exchange.where || {}) } : { type: 'say', id: exchange.id }], path_);
      for (let i = 0; i < (exchange.nth || 1) - 1; i++) hear(c, [{ type: exchange.on, ...(exchange.where || {}) }], path_);
      if (exchange.after) { hear(c, [{ type: exchange.after }], path_); for (let i = 0; i < (exchange.nth || 1); i++) hear(c, [{ type: exchange.on, ...(exchange.where || {}) }], path_); }
      const began = [];
      for (let i = 0; i < 120 / DT && !(idle(c) && began.length); i++) { const l = stepComms(c, DT); if (l) began.push([l.who, l.text, c.tally ? i : 0]); }
      const gaps = began.slice(1).map((b, i) => (b[2] - began[i][2]) * DT - lineTime(began[i][1]));
      ok('the lines of an exchange follow one another with no gap, however long it is', began.length === exchange.lines.length && began.every((b, i) => b[0] === exchange.lines[i][0] && b[1] === exchange.lines[i][1]) && gaps.every((g) => Math.abs(g) < 2 * DT), `${began.length} of ${exchange.lines.length}`);
    }
    const moment = CALLS.find((q) => q.on && q.on !== 'ending' && !q.after && !q.delay && (q.nth || 1) === 1);
    ok('there is a call said at a moment in a fight to try the radio with', !!moment);
    if (moment) {
      const c = createComms(moment.stage), e = { type: moment.on, ...(moment.where || {}) };
      hear(c, [e], fight);
      const held = [];
      for (let i = 0; i < (STALE + 3) / DT; i++) { const l = stepComms(c, DT, { red: true }); if (l) held.push(l); }
      ok('a line whose moment comes while the warning box is red waits, and does not go stale', held.length === 0 && !idle(c));
      const l = stepComms(c, DT, { red: false });
      ok('...and is said as soon as it is not', !!l && l.text === moment.lines[0][1]);
      hear(c, [e, e], fight);
      for (let i = 0; i < 30 / DT; i++) stepComms(c, DT);
      ok('a moment\'s call is said once however often the moment comes again', idle(c) && c.log.filter((q) => q.text === moment.lines[0][1]).length === 1);
    }

    // A call that cannot wait, and a scene coming up over the radio. Tried
    // with calls made up here, so that the words can change.
    {
      const long = 'A line of fifty letters, which is as long as most.', give = giveTime(long);
      const made = () => {
        const c = createComms(1);
        for (const q of [
          { id: 'a', lines: [['lantern', long], ['argent', 'And its answer.']] },
          { id: 'b', lines: [['lantern', 'One that can wait its turn.']] },
          { id: 'u', urgent: true, lines: [['rook', 'Now!']] },
          { id: 'v', urgent: true, lines: [['rook', 'And now!']] },
        ]) c.byId.set(q.id, { stage: 1, ...q });
        return c;
      };
      const say = (c, id, sim = path_) => hear(c, [{ type: 'say', id }], sim);
      const until = (c, secs, opts) => { for (let i = 0; i < Math.round(secs / DT); i++) { const l = stepComms(c, DT, opts); if (l) return [l, (i + 1) * DT]; } return [null, secs]; };
      ok('a line has to be up 1.2 seconds and 0.03 more a letter before it makes way, which is less than its time', GIVE[0] === 1.2 && GIVE[1] === 0.03 && Math.abs(give - 2.7) < 1e-9 && CALLS.every((q) => q.lines.every((l) => giveTime(l[1]) < lineTime(l[1]))));
      let c = made();
      say(c, 'a'); stepComms(c, DT); say(c, 'b'); until(c, 0.5); say(c, 'u');
      let [l, t] = until(c, 20);
      ok('an urgent call is said as soon as the line that is up has been up long enough to read', !!l && l.text === 'Now!' && Math.abs(0.5 + DT + t - give) < 3 * DT, `${l && l.text} after ${(0.5 + t).toFixed(2)} s, not ${give.toFixed(2)}`);
      [l] = until(c, 20);
      ok('...ahead of what was waiting, which follows it, and the rest of the exchange it cut is lost', !!l && l.text === 'One that can wait its turn.' && until(c, 20)[0] === null && idle(c));
      c = made();
      say(c, 'a'); stepComms(c, DT); until(c, give + 0.3); say(c, 'u');
      [l, t] = until(c, 20);
      ok('...and at once if it has been already', !!l && l.text === 'Now!' && t <= 2 * DT);
      c = made();
      say(c, 'b'); stepComms(c, DT); say(c, 'a'); say(c, 'u'); say(c, 'v');
      const order = []; for (let i = 0; i < 4; i++) { const [q] = until(c, 20); if (q) order.push(q.call.id + q.i); }
      ok('urgent calls keep their own order, and a call that is not urgent cuts nothing short', order.join() === 'u0,v0,a0,a1' && c.log.length === 5, order.join());
      c = made();
      say(c, 'a', fight); stepComms(c, DT); say(c, 'u', fight);
      ok('an urgent call made in a fight still waits while the warning box is red', until(c, lineTime(long) - 2 * DT, { red: true })[0] === null && c.now.text === long);

      const left = (secs, more = 0) => { const q = made(); say(q, 'a'); stepComms(q, DT); until(q, secs); if (more) until(q, more); const lines = handOver(q); return [lines.map((x) => x[1]).join('|'), q]; };
      ok('a scene coming up over the radio is handed what is left of the call: the line that is up, if it has not been up long enough to read', left(give - 0.3)[0] === `${long}|And its answer.` && left(give - 0.3)[1].now === null);
      ok('...only what follows it, if it has', left(give + 0.3)[0] === 'And its answer.');
      ok('...and nothing when the last line has been read, or nothing was being said', left(lineTime(long), giveTime('And its answer.') + 0.2)[0] === '' && handOver(made()).length === 0);
      c = made();
      say(c, 'a'); stepComms(c, DT); say(c, 'b'); until(c, 0.5);
      const kept = c.queue.length === 1 && handOver(c).length === 2 && c.queue.length === 1 && c.queue[0].waited < 1;
      ok('...and what was waiting its turn still is, and is said after the scene', kept && until(c, 1)[0].text === 'One that can wait its turn.');
    }
  }

  // --- A scene being played ---------------------------------------------------------
  {
    const scene = { id: 'try', stage: 1, on: 'begin', caption: 'SOMEWHERE', beats: [
      { hold: 2, shot: { at: 'mech', look: 'boss', from: [2, 1, -6] }, pose: { rival: 'back' }, move: { mech: { from: [0, 4, -20], time: 2 } }, fx: { lamps: 1 } },
      { say: ['lantern', 'A line of forty letters, to count them by.'] },
      { say: ['unknown', 'COST ACCEPTED.'], pose: { rival: null }, fx: { lamps: 0 } },
      { hold: 1, shot: { play: true, time: 1 } },
    ] };
    const lastWords = [['lantern', 'Said on the radio as the scene came up.']];
    const run = (show, secs, held = {}) => { const all = []; for (let i = 0; i < Math.round(secs * 60); i++) all.push(...stepShow(show, held, 1 / 60).map((e) => e.type)); return all; };
    let show = createShow(scene);
    ok('a scene opens on its first beat, with its caption', show.i === 0 && show.caption === 'SOMEWHERE' && show.line === null && !show.done);
    ok('...and what a beat asks of the actors and the place is up from its start', show.pose.rival === 'back' && show.fx.lamps === 1 && moveOf(show, 'mech').join() === '0,4,-20' && moveOf(show, 'rival').join() === '0,0,0');
    run(show, 1);
    const mid = moveOf(show, 'mech');
    ok('an actor drawn out of place goes to where it is over the time given', mid[1] > 0.5 && mid[1] < 3.5 && mid[2] < -2 && show.i === 0);
    const events = run(show, 1.1);
    ok('a beat with no line lasts as long as it says, and then the next is up', events.includes('beat') && show.i === 1 && moveOf(show, 'mech').every((v) => Math.abs(v) < 1e-9) && HOLD > 0);
    ok('what a beat asked carries on until another changes it', show.pose.rival === 'back' && show.fx.lamps === 1);
    const before = show.line.shown;
    events.push(...run(show, 0.25));
    ok('a line comes up a letter at a time, and is told of as it begins', events.filter((e) => e === 'line').length === 1 && show.line.heading === 'LANTERN' && Math.abs(show.line.shown - before - 0.25 * LETTERS) < 1.5 && !show.line.full);
    run(show, 5);
    ok('a line that is up waits for the fire control, unless it is asked not to', show.i === 1 && show.line.full && show.line.shown === show.line.text.length);
    run(show, 1 / 60, { fire: true });
    ok('the fire control takes the next line', show.i === 2 && show.line.machine === true && show.line.heading === '????' && show.pose.rival === null && show.fx.lamps === 0);
    run(show, 0.2, { fire: true });
    ok('...held down, it is one press', show.i === 2 && !show.line.full);
    run(show, 1 / 60); run(show, 1 / 60, { fire: true });
    ok('...and pressed while a line is still coming up, it finishes the line', show.i === 2 && show.line.full);
    run(show, 1 / 60); run(show, 1 / 60, { fire: true });
    ok('a `play` shot goes over to the game\'s own camera', show.i === 3 && cameraOfTry(show, 0).play === 0 && cameraOfTry(show, 0.5).play > 0.2 && cameraOfTry(show, 2).play === 1);
    ok('the last beat over, the scene is done', run(show, 1.1).includes('end') && show.done && run(show, 1).length === 0);

    show = createShow(scene);
    run(show, 0.05);
    run(show, SKIP_HOLD * 0.6, { dash: true });
    const part = show.skip;
    run(show, 0.5);
    ok('the dash control held fills a ring, which empties if it is let go', part > 0.4 && part < 0.8 && show.skip === 0 && !show.done);
    ok('...and held for half a second it skips the scene', run(show, SKIP_HOLD + 0.05, { dash: true }).includes('end') && show.done && SKIP_HOLD === 0.5);
    show = createShow(scene, { seen: true });
    run(show, 0.1);
    ok('a scene the save has seen is skipped by one press', run(show, 1 / 60, { dash: true }).includes('end') && show.done);
    show = createShow(scene);
    run(show, 1, { fire: true, dash: true });
    ok('a control held as a scene begins is neither a press nor a hold', show.i === 0 && !show.done && show.skip === 0);

    // Lines that move on by themselves: an option, and what `auto` asks for.
    const AUTO = { auto: true };
    show = createShow(scene);
    run(show, 2.05, AUTO);
    const text = show.line.text, whole = text.length / LETTERS;
    run(show, whole + readTime(text) - 0.2, AUTO);
    ok('told to, a line moves on by itself, but not before there has been time to read it', show.i === 1 && show.line.full && show.auto && run(show, 0.4, AUTO).includes('line') && show.i === 2);
    ok('...and so does the last, to the end of the scene', run(show, 15, AUTO).includes('end') && show.done);
    show = createShow(scene);
    run(show, 2.05, AUTO); run(show, 1 / 60, { fire: true, auto: true });
    const finished = show.i === 1 && show.line.full;
    run(show, 1 / 60, AUTO); run(show, 1 / 60, { fire: true, auto: true });
    ok('...the fire control finishes a line and takes the next all the same', finished && show.i === 2);
    ok('...and the dash control, held, skips the scene', run(show, SKIP_HOLD + 0.05, { dash: true, auto: true }).includes('end') && show.done);
    show = createShow(scene);
    run(show, 2.05); run(show, 60);
    const waited = show.i === 1;
    run(show, readTime(text) - 0.2, AUTO);
    ok('...asked for in the middle of a line that has waited, it gives that line its time from there', waited && show.i === 1 && run(show, 0.4, AUTO).includes('line') && show.i === 2);

    // Every scene there is, with no control touched. A slow reader is one who
    // takes two words a second.
    const watched = SCENES.map((q) => {
      const said = [...lastWords, ...q.beats.filter((b) => b.say).map((b) => b.say)], up = [];
      const s = createShow(q, { first: lastWords });
      let secs = 0, was = -1;
      while (!s.done && secs < 300) {
        if (s.i !== was && s.line) { up.push({ text: s.line.text, secs: 0 }); was = s.i; }
        const line = s.line;
        stepShow(s, AUTO, 1 / 60); secs += 1 / 60;
        if (line) up[up.length - 1].secs += 1 / 60;
      }
      return { id: q.id, done: s.done, secs, all: up.length === said.length && up.every((l, i) => l.text === said[i][1]), quick: up.filter((l) => l.secs < l.text.split(/\s+/).length / 2 || l.secs < lineTime(l.text)) };
    });
    ok('every scene in the game plays to its end with no control touched, every line of it said', watched.length === SCENES.length && watched.every((w) => w.done && w.all), watched.filter((w) => !w.done || !w.all).map((w) => w.id).join(' '));
    ok('...and no line of any is up for less time than a slow reader takes, or than the radio gives it', watched.every((w) => w.quick.length === 0), watched.flatMap((w) => w.quick.map((l) => `${w.id}: ${l.text}`)).join(' | '));
    ok('...while none of them ends by itself if its lines are to wait', SCENES.filter((q) => q.beats.some((b) => b.say)).every((q) => { const s = createShow(q); run(s, 200); return !s.done && s.line && s.line.full; }));

    // What the radio was saying when the scene came up is said first.
    const radio = [['helm', 'STAND CLEAR.'], ['rook', 'No.']];
    show = createShow(scene, { first: radio });
    ok('lines handed over by the radio are the scene\'s first, over its first picture, with what its first beat asks', show.lead === 2 && show.i === 0 && show.line.text === 'STAND CLEAR.' && show.line.machine && show.shot === scene.beats[0].shot && show.pose.rival === 'back' && show.fx.lamps === 1 && moveOf(show, 'mech').join() === '0,4,-20' && show.caption === 'SOMEWHERE' && show.id === 'try');
    run(show, 1); run(show, 1 / 60, { fire: true }); run(show, 1);
    ok('...one after another on the fire control', show.i === 1 && show.line.text === 'No.' && show.line.heading === 'ROOK');
    const shotT = show.shotT;
    run(show, 1 / 60); run(show, 1 / 60, { fire: true });
    ok('...and then the scene\'s own first beat, its picture going on and nothing begun again', show.i === 2 && show.line === null && show.shot === scene.beats[0].shot && show.shotT > shotT && moveOf(show, 'mech').every((v) => Math.abs(v) < 1e-9));
    run(show, 2.1);
    ok('...and the rest of it as it is written', show.i === 3 && show.line.heading === 'LANTERN' && createShow(scene, { first: [] }).scene === scene && scene.beats.length === 4);
  }

  // --- Which scene, when -------------------------------------------------------------
  {
    const first = SCENES.find((q) => q.on === 'begin');
    ok('there is a scene for a stage\'s beginning', !!first);
    if (first) {
      const d = createDirector(first.stage);
      ok('a run from the stage\'s beginning opens on its scene, once', direct(d, [{ type: 'begin' }]) === first && direct(d, [{ type: 'begin' }]) === null && sceneById(first.id) === first);
      ok('...and no other stage\'s', createDirector(first.stage === 1 ? 2 : 1).scenes.every((q) => q.stage !== first.stage));
    }
    ok('a scene that waits after its moment comes up when the wait is over', (() => {
      const d = createDirector(1), q = { id: 'late', stage: 1, on: 'x', delay: 1, beats: [{ hold: 1 }] };
      d.scenes = [q];
      return direct(d, [{ type: 'x' }], DT) === null && direct(d, [], 0.5) === null && direct(d, [], 0.6) === q && direct(d, [{ type: 'x' }], DT) === null;
    })());
  }

  // --- The camera ------------------------------------------------------------------
  {
    const stage = makeStage(1), sim = createSim(stage, { noEnemies: true });
    const p = sim.player;
    const out = { pos: [0, 0, 0], look: [0, 0, 0], fov: 0, play: 0 };
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
    shotCamera({ at: 'mech', look: { ds: 40, x: p.x, y: p.y }, from: [2, 1, -6], free: true }, 0, sim, out);
    ok('a shot stands the camera to the side of, above and ahead of what it is by, facing what it looks at', near(out.pos, [p.s - 6, p.x + 2, p.y + 1]) && near(out.look, [p.s + 40, p.x, p.y]) && out.fov === 50);
    shotCamera({ at: 'mech', look: { ds: 0, x: p.x + 30, y: p.y }, from: [2, 1, -6], free: true }, 0, sim, out);
    ok('...whichever way that is', near(out.pos, [p.s - 2, p.x - 6, p.y + 1]));
    shotCamera({ at: 'mech', look: { ds: 0, x: p.x + 30, y: p.y }, from: [2, 1, -6], frame: 'path', free: true }, 0, sim, out);
    ok('...or along the path, if it says so', near(out.pos, [p.s - 6, p.x + 2, p.y + 1]));
    const move = { at: 'mech', look: { ds: 40, x: 0, y: 0 }, from: [0, 0, -10], to: [0, 4, -4], lookOff: [0, 0, 0], lookTo: [0, 2, 0], fov: 60, fovTo: 40, time: 4, free: true };
    shotCamera(move, 2, sim, out);
    const half = [...out.pos], halfFov = out.fov;
    shotCamera(move, 99, sim, out);
    ok('a camera that moves is half-way at half its time, and stays where it ends', near(half, [p.s - 7, p.x, p.y + 2]) && halfFov === 50 && near(out.pos, [p.s - 4, p.x, p.y + 4]) && out.fov === 40 && Math.abs(out.look[2] - 2) < 1e-6);
    ok('an anchor that is not there is a point ahead of the mech', anchorOf(sim, 'boss').s === p.s + 40 && anchorOf(sim, 'boss.core').s === p.s + 40 && anchorOf(sim, 'mech').s === p.s);

    // Kept out of cover and inside the arena: every arena of every stage.
    let arenas = 0, bad = [];
    for (let n = 1; n <= STAGE_LAST; n++) {
      const st = makeStage(n);
      st.arenas.forEach((A, k) => {
        arenas++;
        const fake = { mode: 'arena', stage: { ...st, arena: A }, arenaObstacles: A.cover, obstacles: [], player: { s: A.cs, x: A.cx, y: A.cy } };
        const spots = [[A.cs + A.radius + 30, A.cx, A.floorY - 5], [A.cs, A.cx + A.radius * 2, A.floorY + 400], [A.cs, A.cx, A.floorY]];
        for (const c of A.cover) for (const f of [0.1, 0.5, 0.9]) spots.push([(c.s0 + c.s1) / 2, (c.x0 + c.x1) / 2, c.y0 + (c.y1 - c.y0) * f], [c.s0 + 0.1, c.x1 - 0.1, c.y0 + (c.y1 - c.y0) * f]);
        for (const at of spots) {
          const pos = clearCamera(fake, [...at]);
          const why = cameraBlocked(fake, pos);
          if (why) bad.push(`stage ${n} arena ${k}: ${why} from ${at.map((v) => v.toFixed(0)).join(', ')}`);
        }
      });
    }
    ok('a camera put outside an arena, or inside its cover, is brought to where it can stand', arenas >= STAGE_LAST && bad.length === 0 && CLEAR > 0, bad.slice(0, 4).join('; '));
    const box = stage.obstacles.find((o) => o.kind === 'box');
    if (box) {
      const g = createSim(stage, { startS: Math.max(0, box.s0 - 100), noEnemies: true });
      const at = [(box.s0 + box.s1) / 2, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
      ok('...and on the path, out of what stands in the tube', cameraBlocked(g, at) === 'cover' && cameraBlocked(g, clearCamera(g, [...at])) === null);
    }
  }

  // --- Stage 4's way out: what the rival says there, at every speed ---------------------
  // Three calls in 656 of path. Flat out the first two are still being said
  // where the shut bulkhead comes into reach, and the third is about that.
  {
    const dawn = makeStage(4), E = dawn.escort;
    const door = { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 };
    const late = [], short = [], after = [], unsaid = [];
    for (const throttle of [0, 1]) {         // as it was left, and held open
      const sim = createSim(dawn, { from: door, seed: 4 }), comms = createComms(4), began = {};
      let t = 0, due = null, broke = null, last = null, lastT = 0;
      while (sim.state === 'play' && sim.player.s < E.bay && t < 60) {
        step(sim, { ...pilot(sim), throttle }, DT); t += DT;
        for (const e of sim.events) {
          if (e.type === 'say' && e.id === 'shoot-it') due = t;
          if (e.type === 'plate' && e.look === 'bulkhead') broke = t;
        }
        hear(comms, sim.events, sim); sim.events.length = 0;
        const line = stepComms(comms, DT, { power: sim.player.power, red: false });
        if (line) began[line.call.id] = t;
        if (last && comms.now !== last && lastT < giveTime(last.text) - 2 * DT) short.push(`${last.call.id} up ${lastT.toFixed(2)} s at ${throttle}`);
        last = comms.now; lastT = last ? last.t : 0;
      }
      const at = began['shoot-it'];
      for (const id of ['cut-for-me', 'once-more', 'shoot-it']) if (began[id] === undefined) unsaid.push(`${id} at ${throttle}`);
      if (due === null || at === undefined || at - due > 0.25) late.push(`${at === undefined || due === null ? 'never' : (at - due).toFixed(2) + ' s late'} at ${throttle}`);
      if (broke !== null && at !== undefined && at >= broke) after.push(`${(at - broke).toFixed(2)} s after it broke at ${throttle}`);
    }
    ok('stage 4, the way out: the rival\'s three calls are all said, with the throttle as it was left and flat out', unsaid.length === 0, unsaid.join(', '));
    ok('...and "Shoot it" within a quarter of a second of the shut bulkhead coming into reach, however fast', late.length === 0 && CALLS.find((q) => q.id === 'shoot-it').urgent === true, late.join(', '));
    ok('...before the bulkhead breaks, not after', after.length === 0, after.join(', '));
    ok('...and no line there is up for less than it takes to read', short.length === 0, short.join(', '));
  }

  // --- Each stage flown, with the story listening -------------------------------------
  for (let n = 1; n <= STAGE_LAST; n++) fly(n);
}

function cameraOfTry(show, t) {
  const sim = createSim(makeStage(1), { noEnemies: true });
  const was = show.shotT;
  show.shotT = t;
  const c = cameraOf(show, sim);
  show.shotT = was;
  return c;
}

checkScenes(Number(process.argv[2]) || 0);
