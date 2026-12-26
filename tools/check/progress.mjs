// progress.mjs — the check's rules for what is kept between runs: parts and
// what they do, the energy shield, salvage, the save, the options, which stages
// are open, and threat.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_COUNT, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step, dropPickup } from '../../src/sim.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { SLOTS, baseParts, topMark, nextMark, buy, loadout, threat, rank, payout } from '../../src/parts.js';
import { SAVE_KEY, SAVE_VERSION, MIGRATIONS, freshSave, migrate, loadSave, storeSave, record, stageOpen, furthest, stageMenu, GRAPHICS, STORY, LINES, OPTIONS, nextChoice } from '../../src/save.js';
import { TIERS } from '../../src/art/quality.js';
import { ok, run, DT, NONE, stage, root } from './kit.mjs';

// --- Parts: the catalogue, buying, and what each does -------------------------
const fullParts = () => Object.fromEntries(SLOTS.map((s) => [s.id, topMark(s.id)]));
{
  const ids = SLOTS.map((s) => s.id);
  ok('every slot has a price list as long as its marks', ids.every((id) => CFG.PART_COST[id] && CFG.PART_COST[id].length === topMark(id) + 1));
  ok('every mark has a name and says what it gives', SLOTS.every((s) => s.name && s.marks.every((m) => m.name && m.does)));
  ok('a better mark costs more than the one before', ids.every((id) => CFG.PART_COST[id].slice(2).every((c, i, a) => c > 0 && (i === 0 || c > a[i - 1]))));
  ok('the primary has a mark for each weapon level', topMark('primary') === CFG.WEAPON_MAX);
  for (const [key, id] of [['FRAME_HULL', 'frame'], ['BACK_RECHARGE', 'back'], ['BACK_DRAIN', 'back'], ['BACK_DASH_COOLDOWN', 'back'], ['SHIELD_CHARGES', 'armour'], ['SHIELD_RECHARGE', 'armour'], ['LASER_LOCKS', 'shoulders'], ['BLADE_REACH', 'blade'], ['BLADE_DAMAGE', 'blade']]) {
    ok(`${key} has a number for every mark`, CFG[key].length === topMark(id) + 1 && CFG[key].every((v) => Number.isFinite(v)));
  }

  // Buying.
  const owner = { salvage: CFG.PART_COST.frame[2] + 5, parts: baseParts() };
  ok('the hangar offers the next mark and its price', nextMark(owner.parts, 'frame').mark === 2 && nextMark(owner.parts, 'frame').cost === CFG.PART_COST.frame[2]);
  ok('a part that can be afforded is fitted and paid for', buy(owner, 'frame') && owner.parts.frame === 2 && owner.salvage === 5);
  ok('a part that cannot be afforded is not', !buy(owner, 'primary') && owner.parts.primary === 1 && owner.salvage === 5);
  const rich = { salvage: 1e6, parts: baseParts() };
  let bought = 0;
  for (const id of ids) while (buy(rich, id)) bought++;
  const total = ids.reduce((n, id) => n + CFG.PART_COST[id].reduce((a, b) => a + b, 0), 0);
  ok('every mark can be bought, once, and no further', bought === ids.reduce((n, id) => n + topMark(id) - 1, 0) && ids.every((id) => rich.parts[id] === topMark(id) && !nextMark(rich.parts, id)) && rich.salvage === 1e6 - total);

  // What they do.
  const base = loadout(), full = loadout(fullParts());
  const plain = createSim(stage, { noEnemies: true });
  ok('with no parts fitted the mech is as it always was', plain.player.maxHull === CFG.HULL && plain.player.hull === CFG.HULL && plain.player.weapon === 1 && plain.player.shieldMax === 0
    && base.boostRecharge === CFG.BOOST_RECHARGE && base.boostDrain === CFG.BOOST_DRAIN && base.dashCooldown === CFG.DASH_COOLDOWN && plain.threat === 0 && plain.pace === 1);
  for (let mark = 2; mark <= topMark('frame'); mark++) {
    const sim = createSim(stage, { loadout: loadout({ ...baseParts(), frame: mark }) });
    ok(`frame mark ${mark} has more hull than the one before`, sim.player.hull === CFG.HULL + mark - 1 && sim.player.maxHull === sim.player.hull);
  }
  ok('the primary fitted is the weapon the mech launches with', [1, 2, 3].every((m) => createSim(stage, { loadout: loadout({ ...baseParts(), primary: m }) }).player.weapon === m));

  // The back unit: a quicker refill, then a longer boost and a readier dash.
  const boostFor = (back) => {
    const sim = createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), back }) });
    // Hold a boost until the gauge is empty, then let go and watch it refill.
    let held = 0;
    run(sim, 8, (s) => { if (s.player.boosting) held += DT; return { ...NONE, dash: held === 0 || s.player.boosting }; });
    sim.player.boost = 0;
    run(sim, 2, NONE);
    return { held, refill: sim.player.boost, sim };
  };
  const b1 = boostFor(1), b2 = boostFor(2), b3 = boostFor(3);
  ok('the second back unit refills the boost gauge faster', b2.refill > b1.refill * 1.3 && Math.abs(b2.held - b1.held) < 0.05, `${b1.refill.toFixed(2)} to ${b2.refill.toFixed(2)}`);
  ok('the third back unit boosts for longer', b3.held > b2.held * 1.2, `${b2.held.toFixed(2)} s to ${b3.held.toFixed(2)} s`);
  const dashFor = (back) => { const sim = createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), back }) }); run(sim, 0.05, { ...NONE, x: 1, dash: true }); return sim.player.dashCd; };
  ok('...and its dash is ready sooner', dashFor(3) < dashFor(1) - 0.05);

  // Repairs fill the bigger hull, and no further.
  const big = createSim(stage, { startS: 200, noEnemies: true, loadout: full });
  big.player.hull = big.player.maxHull - 1;
  dropPickup(big, 'repair', big.player.s + 40, big.player.x, big.player.y, 0);
  run(big, 2, NONE);
  ok('a repair fills a bigger hull to its own top', big.player.hull === big.player.maxHull && big.player.maxHull === CFG.HULL + CFG.FRAME_HULL[topMark('frame')]);
}

// --- The energy shield --------------------------------------------------------
{
  // A turret's shot, straight at a mech that does not move.
  const shoot = (sim) => { const p = sim.player; sim.eShots.push({ s: p.s + 30, x: p.x, y: p.y, ps: p.s + 30, px: p.x, py: p.y, vs: -40, vx: 0, vy: 0, life: 5 }); };
  const watch = (sim, secs) => {
    const seen = {};
    for (let i = 0; i < Math.round(secs / DT) && sim.state === 'play'; i++) { step(sim, NONE, DT); for (const e of sim.events) seen[e.type] = (seen[e.type] || 0) + 1; sim.events.length = 0; }
    return seen;
  };
  // From the start of the stage: nothing to fly into for the first 1,400 units.
  const armed = (armour) => createSim(stage, { noEnemies: true, loadout: loadout({ ...baseParts(), armour }) });

  let sim = armed(1); shoot(sim);
  let seen = watch(sim, 1);
  ok('without a shield a hit costs hull', sim.player.hull === CFG.HULL - 1 && seen.hurt === 1 && !seen.shield);

  sim = armed(2); shoot(sim);
  seen = watch(sim, 1);
  ok('the energy shield takes a hit for the hull', sim.player.hull === CFG.HULL && sim.player.shield === 0 && seen.shield === 1 && !seen.hurt);
  shoot(sim);
  seen = watch(sim, 0.5);
  ok('with the shield down the next hit costs hull', sim.player.hull === CFG.HULL - 1 && seen.hurt === 1);
  seen = watch(sim, CFG.SHIELD_RECHARGE[2] - 1);
  ok('the shield is still down a moment before its time', sim.player.shield === 0 && !seen.shieldup);
  seen = watch(sim, 1.2);
  ok('left alone, the shield comes back', sim.player.shield === 1 && seen.shieldup === 1);
  seen = watch(sim, 4);
  ok('...and holds no more than it was built for', sim.player.shield === 1 && !seen.shieldup);

  sim = armed(3); shoot(sim);
  watch(sim, 1.5); shoot(sim);
  seen = watch(sim, 1.5);
  ok('the twin shield takes two', sim.player.hull === CFG.HULL && sim.player.shield === 0);
  watch(sim, CFG.SHIELD_RECHARGE[3] * 2 + 0.5);
  ok('...and wins both back, sooner', sim.player.shield === 2 && CFG.SHIELD_RECHARGE[3] < CFG.SHIELD_RECHARGE[2]);

  // The boss's beam is one hit, however hard: the shield takes all of it.
  sim = createSim(stage, { startArena: true, loadout: loadout({ ...baseParts(), armour: 2 }) });
  run(sim, 120, (s) => (s.player.shield === 0 ? (s.state = 'clear', NONE) : NONE));
  ok('in the arena the shield takes the first hit there too', sim.player.hull === CFG.HULL && sim.player.shield === 0);
}

// --- Salvage: what a run pays ---------------------------------------------------
{
  ok('every kind of enemy is worth salvage', ['flyer', 'turret', 'mine', 'gunship', 'boss'].every((k) => CFG.SALVAGE[k] > 0));
  const won = createSim(stage); run(won, 400, pilot);
  const pay = payout(won);
  ok('a cleared run pays everything gathered, and more for its rank', won.state === 'clear' && pay.clear && pay.gathered === won.salvage && pay.kept === pay.gathered && pay.bonus === CFG.SALVAGE_RANK[rank(won)] && pay.total === pay.kept + pay.bonus, JSON.stringify(pay));
  ok('salvage is gathered from what is shot down', won.salvage >= won.kills * Math.min(...Object.values(CFG.SALVAGE)) && won.salvage >= CFG.SALVAGE.boss + 60, `${won.salvage} from ${won.kills} kills`);
  const lost = createSim(stage, { startS: 5700 }); run(lost, 6, (s) => ({ ...pilot(s), dash: false })); lost.player.hull = 1;
  run(lost, 400, { ...NONE, auto: true });
  const pay2 = payout(lost);
  ok('a lost mech keeps part of what it gathered, and no bonus', lost.state === 'dead' && !pay2.clear && pay2.bonus === 0 && pay2.kept === Math.floor(lost.salvage * CFG.SALVAGE_KEPT) && pay2.total === pay2.kept && pay2.rank === null, JSON.stringify(pay2));
  const cheapest = Math.min(...SLOTS.map((s) => CFG.PART_COST[s.id][2]));
  const dearest = SLOTS.reduce((n, s) => n + CFG.PART_COST[s.id].reduce((a, b) => a + b, 0), 0);
  ok('one cleared run buys at least one part', pay.total >= cheapest, `${pay.total} against ${cheapest}`);
  ok('fitting everything takes several runs, not dozens', dearest > pay.total * 3 && dearest < pay.total * 12, `${dearest} against ${pay.total} a run`);
  const a = { score: 1, player: { hull: 6, maxHull: 6 } };
  ok('rank goes by score', ['C', 'B', 'A', 'S'].every((r, i) => { a.score = [7000, 9000, 12000, 16000][i]; return rank(a) === r; }));
  console.log(`salvage: ${pay.total} for a clear (rank ${pay.rank}); every part costs ${dearest}`);
}

// --- The save -----------------------------------------------------------------
{
  const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };
  const fresh = freshSave();
  ok('a new save has nothing in the bank and every part at its first mark', fresh.v === SAVE_VERSION && fresh.salvage === 0 && SLOTS.every((s) => fresh.parts[s.id] === 1));
  const box = store();
  ok('with nothing stored, the game starts fresh', JSON.stringify(loadSave(box)) === JSON.stringify(fresh));
  const mine = freshSave();
  mine.salvage = 345; mine.parts.primary = 2; mine.parts.frame = 3; mine.runs = 4; mine.clears = 2; mine.stages[0].best = 15999;
  ok('a save is written', storeSave(box, mine) && box.m.has(SAVE_KEY));
  ok('...and read back as it was', JSON.stringify(loadSave(box)) === JSON.stringify(mine));
  for (const junk of ['', 'not json', '[]', 'null', '42', '{"v":"x"}']) {
    box.m.set(SAVE_KEY, junk);
    const got = loadSave(box);
    ok(`rubbish in storage (${junk || 'empty'}) gives a fresh save`, got.salvage === 0 && SLOTS.every((s) => got.parts[s.id] === 1));
  }
  const bent = migrate({ v: SAVE_VERSION, salvage: -50, parts: { frame: 99, primary: 0, back: 2.5, armour: 'x' }, runs: 'many' });
  ok('numbers out of range are brought back into it', bent.salvage === 0 && bent.parts.frame === topMark('frame') && bent.parts.primary === 1 && bent.parts.back === 1 && bent.parts.armour === 1 && bent.runs === 0);
  ok('a save keeps only what the game knows', Object.keys(migrate({ v: SAVE_VERSION, extra: 1, salvage: 7 })).join() === Object.keys(fresh).join());
  // Migrations: an older save is brought up a version at a time.
  const steps = { 1: (d) => ({ ...d, salvage: d.scrap }), 2: (d) => ({ ...d, salvage: d.salvage * 10 }) };
  const old = migrate({ v: 1, scrap: 12, parts: { primary: 2 } }, steps, 3);
  ok('an older save is migrated a version at a time', old.salvage === 120 && old.parts.primary === 2);
  const v1 = migrate({ v: 1, salvage: 345, parts: { frame: 3, primary: 2, back: 1, armour: 2 }, runs: 4, clears: 2, best: 15999 });
  ok('a save from before the shoulders slot keeps everything, and gains it', v1.v === SAVE_VERSION && v1.salvage === 345 && v1.parts.frame === 3 && v1.parts.armour === 2 && v1.parts.shoulders === 1 && v1.parts.blade === 1 && v1.stages[0].best === 15999);
  const v2 = migrate({ v: 2, salvage: 90, parts: { frame: 2, primary: 3, back: 1, armour: 1, shoulders: 2 }, runs: 7, clears: 3, best: 16500 });
  ok('a save from before the blade slot keeps everything, and gains it', v2.v === SAVE_VERSION && v2.salvage === 90 && v2.parts.frame === 2 && v2.parts.primary === 3 && v2.parts.shoulders === 2 && v2.parts.blade === 1 && v2.clears === 3 && v2.stages[0].best === 16500);
  ok('there is a migration from every version to the next', Array.from({ length: SAVE_VERSION - 1 }, (_, i) => i + 1).every((v) => typeof MIGRATIONS[v] === 'function'));
  ok('a save too old to read gives a fresh one', migrate({ v: 0, salvage: 500 }, steps, 3).salvage === 0);
  ok('storage that refuses is survived', storeSave({ setItem() { throw new Error('full'); } }, mine) === false && storeSave(null, mine) === false && loadSave({ getItem() { throw new Error('no'); } }).salvage === 0 && loadSave(null).salvage === 0);
}

// --- The options ----------------------------------------------------------------
{
  const fresh = freshSave(), [graphics, story, lines] = ['graphics', 'story', 'lines'].map((id) => OPTIONS.find((o) => o.id === id));
  ok('every option is a thing the save holds, with a word on each choice', OPTIONS.length === 3 && OPTIONS.every((o) => o.name && o.choices.includes(fresh[o.id]) && o.choices.every((c) => o.does[c]) && Object.keys(o.does).length === o.choices.length));
  ok('the picture\'s quality is what suits the device, or any tier there is', GRAPHICS.join() === ['auto', ...Object.keys(TIERS)].join() && graphics.choices === GRAPHICS && fresh.graphics === 'auto' && story.choices === STORY);
  ok('a choice is kept, and one that is not known goes back to what it was at first', GRAPHICS.every((g) => migrate({ v: SAVE_VERSION, graphics: g }).graphics === g) && ['best', 3, null, 'constructor'].every((g) => migrate({ v: SAVE_VERSION, graphics: g }).graphics === 'auto'));
  const v5 = migrate({ v: 5, salvage: 70, parts: { frame: 2 }, runs: 3, clears: 1, stages: [{ clears: 1, best: 900 }], seen: ['deck-meet'], story: 'radio' });
  ok('a save from before the options keeps everything, and gains them', v5.v === SAVE_VERSION && v5.salvage === 70 && v5.parts.frame === 2 && v5.stages[0].best === 900 && v5.seen.join() === 'deck-meet' && v5.story === 'radio' && v5.graphics === 'auto');
  ok('a cutscene\'s lines wait, until they are asked to move on by themselves', lines.choices === LINES && LINES.join() === 'wait,auto' && fresh.lines === 'wait' && nextChoice(fresh, lines, 1) === 'auto' && LINES.every((l) => migrate({ v: SAVE_VERSION, lines: l }).lines === l) && ['no', 1, null, 'constructor'].every((l) => migrate({ v: SAVE_VERSION, lines: l }).lines === 'wait'));
  const before = { v: 6, salvage: 70, parts: { frame: 2, blade: 3 }, runs: 3, clears: 1, stages: [{ clears: 1, best: 900 }], seen: ['deck-meet'], story: 'off', graphics: 'low' }, v6 = migrate(before);
  ok('a save from before that option keeps everything, the other options too, and gains it', v6.v === SAVE_VERSION && ['salvage', 'runs', 'clears', 'story', 'graphics'].every((k) => v6[k] === before[k]) && v6.parts.frame === 2 && v6.parts.blade === 3 && v6.stages[0].best === 900 && v6.stages[0].clears === 1 && v6.seen.join() === 'deck-meet' && v6.lines === 'wait');
  const at = (g) => ({ ...fresh, graphics: g });
  ok('left and right go along the choices and stop at the ends', nextChoice(at('auto'), graphics, 1) === 'low' && nextChoice(at('high'), graphics, -1) === 'medium' && nextChoice(at('auto'), graphics, -1) === 'auto' && nextChoice(at('ultra'), graphics, 1) === 'ultra');
  ok('...and the fire button goes round them', nextChoice(at('ultra'), graphics, 1, true) === 'auto' && nextChoice(at('low'), graphics, 1, true) === 'medium');
  // A tier is changed while the game runs: what is made to a tier's measure is
  // made in build() and let go of there, and nowhere else.
  const post = readFileSync(path.join(root, 'src/art/post.js'), 'utf8'), from = post.indexOf('  function build(next) {'), to = post.indexOf('\n  }\n', from);
  const sized = /(?:CORNERS|MIRROR|AIR|JOIN|BLUR|THROUGH)\(q\)|create(?:Probe|Shadows|Pace)\(/g;
  ok('all that hangs on the tier is made anew when another is chosen', from > 0 && (post.slice(from, to).match(sized) || []).length === 9 && !sized.test(post.slice(0, from) + post.slice(to))
    && ['probe', 'shadows', 'pace'].every((k) => post.slice(from, to).includes(`${k}.dispose()`)));
}

// --- Which stages are open ------------------------------------------------------
{
  const N = CFG.STAGE_SLOTS, states = (s, names = STAGE_NAMES) => stageMenu(s, names).map((t) => t.state).join(' ');
  ok('every stage in the game has a name and a place in the menu', STAGE_NAMES.length === STAGE_COUNT && STAGE_COUNT <= N && STAGE_NAMES.every((n, i) => n === makeStage(i + 1).name));
  const s = freshSave();
  ok('at first only stage 1 is open', stageOpen(s, 1) && Array.from({ length: N - 1 }, (_, i) => i + 2).every((n) => !stageOpen(s, n)) && furthest(s, STAGE_COUNT) === 1);
  ok('...the next is locked, and those not in the game yet are still to come', states(s) === ['open', ...Array(STAGE_COUNT - 1).fill('locked'), ...Array(N - STAGE_COUNT).fill('coming')].join(' '), states(s));
  ok('a stage that is not open does not give its name away', stageMenu(s, STAGE_NAMES).every((t) => (t.state === 'open') === (t.name !== null)));
  ok('losing a run opens nothing, but its score counts', record(s, 1, { clear: false, score: 4000.4 }) === false && !stageOpen(s, 2) && s.stages[0].best === 4000 && s.runs === 1 && s.clears === 0);
  ok('clearing stage 1 opens stage 2, and only that', record(s, 1, { clear: true, score: 3000 }) === true && stageOpen(s, 2) && !stageOpen(s, 3) && furthest(s, STAGE_COUNT) === 2 && s.clears === 1);
  ok('...and a lower score does not lower the best', s.stages[0].best === 4000);
  ok('clearing it again opens nothing new', record(s, 1, { clear: true, score: 9000 }) === false && s.stages[0].best === 9000 && s.stages[0].clears === 2 && !stageOpen(s, 3));
  record(s, 2, { clear: true, score: 100 });
  ok('each stage keeps its own best', s.stages[1].best === 100 && s.stages[0].best === 9000);
  ok('a stage that is not in the game stays shut however much is cleared', states(s, ['a', 'b']) === 'open open coming coming coming coming' && furthest(s, 2) === 2);
  ok('...and is open as soon as it is added, if the one before it was cleared', states(s, ['a', 'b', 'c', 'd']) === 'open open open locked coming coming' && furthest(s, 4) === 3);
  const had = (clears) => migrate({ v: 3, salvage: 10, parts: baseParts(), runs: 6, clears, best: 15000 });
  ok('an older save that has cleared the game finds stage 2 open', stageOpen(had(2), 2) && !stageOpen(had(2), 3) && had(2).stages[0].best === 15000 && had(2).runs === 6);
  ok('...and one that has not, does not', !stageOpen(had(0), 2) && had(0).stages[0].best === 15000);
  const odd = migrate({ v: SAVE_VERSION, stages: [{ clears: -3, best: 'x' }, null, 7] });
  ok('a save with nonsense for its stages is put right', odd.stages.length === N && odd.stages.every((t) => t.clears === 0 && t.best === 0) && migrate({ v: SAVE_VERSION, stages: 'x' }).stages.length === N);
}

// --- Threat: better parts bring worse company -----------------------------------
{
  const full = fullParts(), top = threat(1, full);
  ok('with no parts fitted, stage 1 has no threat', threat(1, baseParts()) === 0);
  ok('every part fitted raises the threat', SLOTS.every((s) => threat(1, { ...baseParts(), [s.id]: 2 }) === 1) && top === SLOTS.reduce((n, s) => n + topMark(s.id) - 1, 0));
  ok('a later stage starts higher', threat(2, baseParts()) === CFG.THREAT_PER_STAGE);

  // What arrives, by threat.
  const census = (level) => {
    const sim = createSim(stage, { threat: level });
    sim.player.hull = 1e9;
    const seen = new Map();
    let shots = 0;
    for (let i = 0; i < Math.round(60 / DT) && sim.mode === 'path'; i++) {
      step(sim, NONE, DT);
      for (const e of sim.enemies) seen.set(e.id, e);
      shots += sim.events.filter((e) => e.type === 'efire').length;
      sim.events.length = 0;
    }
    const all = [...seen.values()];
    return { all, shots, armoured: all.filter((e) => e.variant === 'armoured'), elite: all.filter((e) => e.variant === 'elite') };
  };
  const calm = census(0), low = census(2), high = census(top);
  ok('with no threat every enemy is the plain kind', calm.all.length > 20 && calm.armoured.length === 0 && calm.elite.length === 0);
  ok('a little threat brings armoured variants, and no elites yet', low.armoured.length > 0 && low.elite.length === 0, `${low.armoured.length} armoured, ${low.elite.length} elite`);
  ok('high threat brings more of them, and elites', high.armoured.length > low.armoured.length && high.elite.length > 0, `${high.armoured.length} armoured, ${high.elite.length} elite of ${high.all.length}`);
  ok('...but most are still plain grunts', high.armoured.length + high.elite.length < high.all.length * 0.85);
  ok('the same enemies arrive, whatever they turn out to be', high.all.length === calm.all.length && high.all.every((e, i) => e.type === calm.all[i].type));
  ok('mines are never variants', high.all.every((e) => e.type !== 'mine' || !e.variant));
  const plainHp = { flyer: CFG.FLYER_HP, turret: CFG.TURRET_HP, gunship: CFG.GUNSHIP_HP };
  ok('a variant takes more to bring down and is worth more', [...high.armoured, ...high.elite].every((e) => e.hp > plainHp[e.type] && e.salvage > CFG.SALVAGE[e.type] && e.score > CFG.KILL_SCORE));
  ok('an elite fires sooner than its kind, and leads the mech fully', high.elite.every((e) => e.pace < high.all.find((q) => !q.variant).pace && e.lead === CFG.ELITE.lead));
  ok('with threat everything fires more often', high.shots > calm.shots * 1.15, `${calm.shots} shots to ${high.shots}`);

  const bossAt = (level) => createSim(stage, { startArena: true, threat: level }).boss;
  ok('the boss takes more to bring down with threat', bossAt(0).hp === CFG.BOSS_HP && bossAt(top).hp > CFG.BOSS_HP * 1.2 && bossAt(top).maxHp === bossAt(top).hp);

  // Still fair: the autopilot, with everything fitted, clears the stage at the
  // threat that brings; and it is a harder run than the same mech with none.
  const fly = (level) => { const sim = createSim(stage, { loadout: loadout(full), threat: level }); run(sim, 400, pilot); return sim; };
  const hard = fly(top), easy = fly(0);
  ok('fully fitted, at full threat, the stage can still be cleared', hard.state === 'clear', `${hard.state} at ${hard.player.s.toFixed(0)}, hull ${hard.player.hull}`);
  ok('threat makes the same run slower or costlier', hard.t > easy.t + 1 || hard.player.hull < easy.player.hull, `${easy.t.toFixed(1)} s hull ${easy.player.hull} against ${hard.t.toFixed(1)} s hull ${hard.player.hull}`);
  ok('...and it pays more', hard.salvage > easy.salvage, `${easy.salvage} against ${hard.salvage}`);
  const again = fly(top);
  ok('a run with threat is the same every time', again.score === hard.score && again.t === hard.t && again.salvage === hard.salvage);
  console.log(`full loadout: no threat ${easy.state}, hull ${easy.player.hull}/${easy.player.maxHull}, ${easy.t.toFixed(1)}s, salvage ${easy.salvage};  threat ${top} ${hard.state}, hull ${hard.player.hull}/${hard.player.maxHull}, ${hard.t.toFixed(1)}s, salvage ${hard.salvage}`);

  // And a person's reactions get through the boss at full threat.
  const bout = createSim(stage, { startArena: true, loadout: loadout(full), threat: top });
  run(bout, 300, slowPilot(0.3));
  ok('a pilot with a person\'s reactions beats the boss at full threat', bout.state === 'clear', `${bout.state}, hull ${bout.player.hull}`);
}
