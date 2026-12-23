// stage4.mjs — the check's rules for stage 4 (the broadside, the relay hall,
// the way out), and the test pilot's run of it.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeStage, STAGE_COUNT, STAGE_NAMES } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { BOSSES } from '../../src/arena.js';
import { harm } from '../../src/body.js';
import { standing, hallWarning } from '../../src/hall.js';
import { fireBehind, pathWarning } from '../../src/escape.js';
import { crosses } from '../../src/plate.js';
import { batteryAt, inBand } from '../../src/broadside.js';
import { underGun } from '../../src/rival.js';
import { pilot } from '../../src/pilot.js';
import { baseParts, threat, rank, payout } from '../../src/parts.js';
import { ok, run, seatOf, DT, NONE, root } from './kit.mjs';

// --- Stage 4: Dawn Line -----------------------------------------------------------
// Into the enemy flagship, its relay hall in the middle of the path, and out of
// the far door down its spine with the fire behind (src/hall.js, src/escape.js,
// src/plate.js, src/broadside.js). Everything in its way is drawn (src/art/space.js).
{
  const dawn = makeStage(4), A = dawn.arena, out = dawn.out, level = threat(4, baseParts());
  ok('stage 4 is the fourth in the menu, and is a stage, not a trial', !dawn.trial && STAGE_NAMES[3] === dawn.name && dawn.number === 4 && dawn.name === 'Dawn Line'
    && dawn.look === 'space' && typeof dawn.brief === 'string' && A.boss === 'hall' && A.look === 'hall');
  ok('its sections are the plan\'s', dawn.sections.map((q) => q.look).join() === 'line,wreck,crossfire,flank,breach,decks,spine,bay,out'
    && dawn.sections.filter((q) => q.out).map((q) => q.look).join() === 'spine,bay,out');
  ok('the way out is from the far door to past the ship\'s end, which is where the fire stops', out.from === A.exitS && out.mouth > out.from + 1000 && out.to > out.mouth
    && dawn.sections.find((q) => q.from === out.mouth).look === 'out' && !!dawn.escort && dawn.escort.cut > out.from && dawn.escort.away < out.to);
  const drawn = ['space', 'wreck'].map((f) => readFileSync(path.join(root, `src/art/${f}.js`), 'utf8')).join('\n');
  const looks = [...new Set(dawn.obstacles.map((o) => o.look))];
  ok('everything in its way is something the scenery draws', dawn.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`) || drawn.includes(` ${l}: [`)), looks.join());
  ok('...and every place it goes through', dawn.sections.every((q) => new RegExp(`\\b${q.look}: \\{ fog`).test(drawn)));
  // The HUD's box names a closing way by its look (src/hud.js, CLOSING): a door, or what comes down across it.
  const hudText = readFileSync(path.join(root, 'src/hud.js'), 'utf8');
  const closing = [...new Set(Array.from({ length: STAGE_COUNT }, (_, i) => i + 1).filter((n) => STAGE_NAMES[n - 1]).flatMap((n) => { try { return makeStage(n).obstacles; } catch { return []; } }).filter((o) => o.closing && o.look).map((o) => o.look))];
  ok('every closing door, and what comes down across a way, has its own name in the HUD', closing.length >= 5 && closing.every((l) => new RegExp(`\\b${l}: '`).test(hudText.slice(hudText.indexOf('const CLOSING')))), closing.join());
  // --- The wreck: a cruiser our ships blow apart ahead of the mech, and what is left of it in the way.
  {
    const wreck = dawn.sections.find((q) => q.look === 'wreck'), next = dawn.sections[dawn.sections.indexOf(wreck) + 1];
    const cruiser = dawn.cues.filter((c) => c.type === 'cruiser'), c = cruiser[0], fastest = (CFG.THROTTLE_MAX + CFG.BOOST_ADD) * CFG.BASE_SPEED;
    ok('the wreck is open: nothing walls the way in, and the cruiser\'s sides drift off', wreck.kind === 'open' && wreck.hw >= 22);
    ok('one cruiser lies along the wreck, its stern to the mech, and goes up while the mech is still well short of it', cruiser.length === 1 && c.s < wreck.from && c.to < next.from - 60 && c.s > dawn.sections[0].from + 600
      && (c.s - c.at) / fastest > 2.5, c && `${((c.s - c.at) / fastest).toFixed(2)} s at the fastest`);
    const heard = (startS) => { const sim = createSim(dawn, { startS, seed: 2, noEnemies: true }), got = []; for (let i = 0; i < 4 / DT && sim.state === 'play'; i++) { step(sim, NONE, DT); got.push(...sim.events.filter((e) => e.type === 'cruiser')); sim.events.length = 0; } return got; };
    const once = heard(c.at - 60), late = heard(c.at + 5);
    ok('...as the mech passes the cue, once, saying where it lies; a run begun past it hears nothing of it', once.length === 1 && once[0].s === c.s && once[0].to === c.to && late.length === 0, `${once.length}, ${late.length}`);
    // What was its middle, adrift in the way: three kinds, inside where it lay, and a way through every row.
    const bits = dawn.obstacles.filter((o) => o.s0 < next.from && o.s1 > wreck.from), r = CFG.PLAYER_RADIUS * 0.8 + 1;
    ok('what is in the wreck\'s way is its keel beams, chunks of its hull and plates of its armour, all of it between its stern and bow',
      bits.length >= 20 && bits.every((o) => o.kind === 'box' && ['girder', 'hulk', 'debris'].includes(o.look) && o.s0 > c.s + 100 && o.s1 < c.to - 30) && ['girder', 'hulk', 'debris'].every((l) => bits.filter((o) => o.look === l).length >= 6), bits.map((o) => o.look).join());
    const shut = [];
    for (let s = wreck.from; s < next.from; s += 0.5) {
      const here = bits.filter((o) => s > o.s0 - r && s < o.s1 + r);
      if (!here.length) continue;
      const hw = dawn.tubeHW(s) - r, hh = dawn.tubeHH(s) - r;
      let way = false;
      for (let x = -hw; x <= hw && !way; x += 0.5) for (let y = -hh; y <= hh && !way; y += 0.5) way = here.every((o) => x < o.x0 - r || x > o.x1 + r || y < o.y0 - r || y > o.y1 + r);
      if (!way) shut.push(s);
    }
    ok('...and there is always a way through it, with room to spare', shut.length === 0, shut.slice(0, 5).join());
    ok('...and as long as a row of it is, its pieces start together, so that each row is seen as one', bits.every((o) => bits.every((q) => q === o || q.s0 > o.s1 + 30 || o.s0 > q.s1 + 30 || (q.s0 <= o.s1 && o.s0 <= q.s1))));
    const sown = dawn.spawns.filter((q) => q.type === 'mine' && q.s > wreck.from && q.s < next.from);
    ok('no mine is sown in it', sown.length >= 6 && sown.every((q) => bits.every((o) => q.s < o.s0 - 4 || q.s > o.s1 + 4 || q.x < o.x0 - 4 || q.x > o.x1 + 4 || q.y < o.y0 - 4 || q.y > o.y1 + 4)));
    ok('its turrets still work, on chunks of it, and one of them leaves a repair', dawn.spawns.filter((q) => q.type === 'turret' && q.s > wreck.from && q.s < next.from).every((q) => !!seatOf(dawn, q))
      && dawn.spawns.some((q) => q.type === 'turret' && q.drop === 'repair' && q.s > wreck.from && q.s < next.from));
  }
  ok('its plates stand across the whole tube: the breach, and a bulkhead on the way out', dawn.obstacles.filter((o) => o.plate).map((o) => o.look).join() === 'breach,bulkhead'
    && dawn.obstacles.filter((o) => o.plate).every((o) => o.x0 < -dawn.tubeHW(o.s0) && o.x1 > dawn.tubeHW(o.s0) && o.y0 < -dawn.tubeHH(o.s0) && o.y1 > dawn.tubeHH(o.s0))
    && dawn.spawns.filter((q) => q.type === 'plate').length === 2);
  ok('the broadside fires across the crossfire only, on a clock of its own', dawn.batteries.length >= 6 && dawn.batteries.every((b) => dawn.sections[dawn.sectionIndex(b.s)].look === 'crossfire' && b.mark < b.s && b.on < b.period));

  // --- The broadside: on for `on` of each `period`, and the line it shows first
  {
    const b = dawn.batteries[0], q = { ...b, t0: 10 }, ons = [];
    for (let t = 10; t < 10 + b.period * 4; t += 0.01) ons.push(batteryAt(q, t).firing);
    const share = ons.filter(Boolean).length / ons.length;
    ok('a battery fires for its time in each period, and is dark the rest', Math.abs(share - b.on / b.period) < 0.02, share.toFixed(3));
    ok('...and is dark until the mech has passed its mark', !batteryAt({ ...b, t0: -1 }, 50).firing);
    const curtain = dawn.batteries.find((x) => x.curtain), bar = dawn.batteries.find((x) => !x.curtain);
    ok('a curtain is floor to roof; a beam is a bar, with room over or under it', inBand(curtain, 99) && inBand(curtain, -99) && !inBand(bar, bar.y1 + 3) && !inBand(bar, bar.y0 - 3)
      && (dawn.tubeHH(bar.s) - bar.y1 > CFG.PLAYER_HIT * 2 || bar.y0 + dawn.tubeHH(bar.s) > CFG.PLAYER_HIT * 2));
    // In its fire as it fires: hurt, dashing or not. Through it while dark: nothing.
    const at = (lit, dashing) => {
      const sim = createSim(dawn, { startS: curtain.s - 1, seed: 2, noEnemies: true }), B = sim.batteries.find((x) => x.s === curtain.s), p = sim.player;
      const dark = B.period - B.on;
      B.t0 = sim.t + B.phase - (lit ? dark + 0.05 : 0.05) + B.period * 10;      // a whole number of periods ago, and not before the start
      p.inv = 0; p.dashInv = dashing ? 1 : 0;
      const was = p.hull;
      step(sim, NONE, DT); sim.events.length = 0;
      return was - p.hull;
    };
    ok('in the broadside\'s fire as it fires the mech is hurt, dashing or not', at(true, false) === CFG.BROADSIDE_DAMAGE && at(true, true) === CFG.BROADSIDE_DAMAGE);
    ok('...and through it while it is dark, it is not', at(false, false) === 0);
  }

  // --- A plate: flown into, it costs, and the mech goes through it
  {
    const o = dawn.obstacles.find((q) => q.look === 'breach'), sim = createSim(dawn, { startS: o.s0 - 25, seed: 2, threat: level }), p = sim.player;
    let crash = false;
    for (let i = 0; i < 1.2 / DT; i++) { step(sim, NONE, DT); for (const e of sim.events) if (e.type === 'plate' && e.crash) crash = true; sim.events.length = 0; }
    ok('a plate still standing, flown into, costs its crash and is gone', crash && p.s > o.s1 && p.hull === p.maxHull - CFG.PLATE_CRASH && sim.obstacles.every((q) => !(q.plate && q.look === 'breach') || q.broken), `hull ${p.hull}`);
    ok('a shot meets a plate wherever it crosses it', crosses({ s: 100 }, { ps: 99.6, s: 100.4 }) && !crosses({ s: 100 }, { ps: 100.6, s: 101 }));
  }

  // --- The hall: its relays, the rival's guard, and the window
  {
    const sim = createSim(dawn, { startArena: true, seed: 3, threat: level }), h = sim.boss, ace = h.ace;
    ok('in the hall: the rival, three relays and four fins', h.kind === 'hall' && h.relays.length === 3 && h.fins.length === 4 && sim.enemies.includes(ace) && h.relays.every((r) => sim.enemies.includes(r)));
    const before = h.relays.map((r) => r.hp);
    const took = h.relays.map((r) => harm(sim, r, 20));
    ok('while the rival is up its relays are warded, and lose nothing', h.relays.every((r) => r.proof) && took.every((x) => !x) && h.relays.every((r, i) => r.hp === before[i]));
    ok('...and the rival is all there is to lock', BOSSES.hall.lockable(sim, h).length === 1 && BOSSES.hall.lockable(sim, h)[0] === ace);
    ace.hp = 0;
    step(sim, NONE, DT); sim.events.length = 0;
    const aceHp = ace.hp;
    ok('beaten, the rival goes down: the window opens, the wards go out, and the relays are what is locked', h.state === 'down' && h.relays.every((r) => !r.proof)
      && BOSSES.hall.lockable(sim, h).length === 3 && BOSSES.hall.lockable(sim, h).every((r) => r.type === 'relay'));
    ok('...and while it is down it loses nothing', !harm(sim, ace, 50) && ace.hp === aceHp);
    // Some of a second relay, then all of the first: the first goes, and the second keeps what it took.
    const [r0, r1, r2] = h.relays;
    harm(sim, r1, 10);
    const kept = r1.hp;
    harm(sim, r0, r0.hp);
    ok('once one relay is broken the others are warded at once', r1.proof && r2.proof && !harm(sim, r2, 10));
    run(sim, 2 * DT, NONE);
    ok('one relay a window: the one broken goes, and the rival gets up again', r0.gone && h.lost === 1 && h.state === 'rise' && standing(h).length === 2 && sim.state === 'play' && !!sim.boss);
    ok('a relay keeps the damage it took in a window that broke another', r1.hp === kept && kept < r1.maxHp);
    // The second, in the next window.
    run(sim, CFG.HALL_RISE + 0.1, NONE);
    ace.hp = 0; step(sim, NONE, DT);
    harm(sim, r1, r1.hp); run(sim, 2 * DT, NONE);
    ok('two relays gone, the fight goes on', r1.gone && h.lost === 2 && h.state !== 'end' && sim.boss === h && !sim.fire);
    run(sim, CFG.HALL_RISE + 0.1, NONE);
    ace.hp = 0; step(sim, NONE, DT);
    harm(sim, r2, r2.hp); run(sim, 2 * DT, NONE);
    ok('the fight ends with the third relay: the rival is beaten, and the fire starts', h.state === 'end' && !sim.boss && sim.leaving === h && !!sim.fire && sim.state === 'play');
    ok('...and the stage is not clear for it', sim.state === 'play' && sim.mode === 'arena');
    // Gone through the far door once it is open, the rest of the way: clear only at its end.
    let clearAt = null, mode = null;
    run(sim, 200, (s) => { if (s.state === 'play') mode = s.mode; return pilot(s); });
    clearAt = sim.player.s;
    ok('the stage is clear at the end of the way out, and no sooner', sim.state === 'clear' && mode === 'path' && clearAt >= out.to && clearAt < out.to + 5, `${sim.state} at ${clearAt.toFixed(0)}`);
  }

  // --- The window is not quiet: a relay under fire arcs back, and the fins fly
  {
    const sim = createSim(dawn, { startArena: true, seed: 3, threat: level }), h = sim.boss, p = sim.player;
    h.ace.hp = 0; step(sim, NONE, DT); sim.events.length = 0;
    const [r0] = h.relays;
    ok('in the window the wards go down, and the fins not warding go home to fly again', h.state === 'down' && h.fins.filter((f) => f.relay >= 0).every((f) => f.state === 'fall' || f.state === 'lie') && h.fins.filter((f) => f.relay < 0).every((f) => f.state === 'home'));
    p.s = r0.s - 25; p.x = r0.x; p.vs = p.vx = 0;
    harm(sim, r0, 5); step(sim, NONE, DT);
    const mark = sim.guns.find((m) => m.arc === r0.index);
    ok('a relay under fire arcs back at the mech: a circle on it', !!mark && underGun(mark, p.s, p.x) && sim.events.some((e) => e.type === 'surge'));
    const n = sim.guns.length;
    harm(sim, r0, 5); step(sim, NONE, DT);
    ok('...and not again until HALL_SURGE has gone by', sim.guns.length === n);
    sim.events.length = 0;
    let flew = false;
    for (let t = 0; t < CFG.HALL_DOWN - 0.2 && h.state === 'down'; t += DT) { step(sim, NONE, DT); sim.events.length = 0; if (sim.lines.length) flew = true; }
    ok('...and the fins not warding fly at the mech while the rival is down', flew);
  }

  // --- The fight over, the mech is flown out after the rival, with nothing held
  {
    const sim = createSim(dawn, { startArena: true, seed: 4, threat: level }), h = sim.boss, p = sim.player;
    for (const r of h.relays) { h.ace.hp = 0; step(sim, NONE, DT); harm(sim, r, r.hp); run(sim, 2 * DT, NONE); if (!r.gone) break; if (h.state !== 'end') run(sim, CFG.HALL_RISE + 0.1, NONE); }
    // From the far side of the hall from the door, low behind the cover.
    const a = dawn.arena;
    p.s = a.cs - a.radius + 10; p.x = a.cx; p.y = a.floorY + CFG.ARENA_STAND; p.vs = p.vx = p.vy = 0; p.face.s = -1; p.face.x = 0;
    sim.events.length = 0;
    let said = false, burnt = false, t = 0;
    while (sim.mode === 'arena' && sim.state === 'play' && t < 20) {
      if (hallWarning(sim)?.what === 'out') said = true;
      step(sim, NONE, DT); t += DT;
      for (const e of sim.events) if (e.type === 'burn' || (e.type === 'hurt' && e.kind === 'fire')) burnt = true;
      sim.events.length = 0;
    }
    ok('the fight over, the mech is flown out through the far door with nothing held, ahead of the fire', h.state === 'end' && sim.mode === 'path' && !burnt && p.s > a.exitS, `${sim.mode} after ${t.toFixed(1)} s`);
    ok('...and the box says where it is going', said);
  }

  // --- The fins: their lines follow the mech, lock, and are said
  {
    const sim = createSim(dawn, { startArena: true, seed: 5, threat: level });
    let n = 0;
    while (sim.state === 'play' && !sim.lines.some((L) => L.state === 'lock') && n++ < 40 / DT) { step(sim, NONE, DT); sim.events.length = 0; }
    const w = hallWarning(sim);
    ok('the rival\'s fins fly off its back, lock their lines on the mech, and the box says so', sim.lines.some((L) => L.state === 'lock') && !!w && w.what === 'fins' && !w.safe, JSON.stringify(w));
  }

  // --- The fire: caught, the mech is thrown forward and loses one hull
  {
    const door = { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 40, kills: 0 };
    const sim = createSim(dawn, { from: door, seed: 4, threat: level }), p = sim.player;
    ok('picked up at the door: past it, the rival ahead, the fire behind', p.s > out.from && p.s < out.from + 2 && !!sim.escort && !!sim.fire && sim.fire.s < p.s && sim.mode === 'path' && sim.picked);
    {
      const again = createSim(dawn, { from: door, seed: 4, threat: level, noEnemies: true });
      step(again, NONE, DT);
      const behind = again.events.filter((e) => e.type === 'say').map((e) => e.id);
      ok('...and nothing the radio says on the way in is said there', behind.length === 0, behind.join());
    }
    sim.fire.s = p.s - CFG.FIRE_REACH * 0.5; p.inv = 0; p.dashInv = 0;
    const was = p.hull;
    let caught = false;
    step(sim, NONE, DT);
    for (const e of sim.events) if (e.type === 'caught') caught = true;
    sim.events.length = 0;
    ok('caught by the fire, the mech loses one hull and is thrown forward, flat out', caught && p.hull === was - 1 && p.mult >= CFG.THROTTLE_MAX - 1e-9 && sim.fire.caught === 1);
    const lead = p.s - sim.fire.s;
    run(sim, 1, NONE);
    ok('...and pulls away from it again', p.s - sim.fire.s > lead + 10, `${lead.toFixed(1)} then ${(p.s - sim.fire.s).toFixed(1)}`);
    sim.fire.s = p.s - 40;
    ok('the fire close behind is what the box says, ahead of what is in front', fireBehind(sim) === 40 && pathWarning(sim).what === 'fire', JSON.stringify(pathWarning(sim)));
  }

  // --- Each door and frame on the way is the one the HUD's box tells of, not the first in the stage
  {
    const sim = createSim(dawn, { from: { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 }, seed: 4, threat: level, noEnemies: true });
    const told = [], ahead = [];
    run(sim, 60, (s) => {
      if (s.door && s.door.distance > 0) {
        const g = s.obstacles.find((o) => o.closing && o.closing.t0 >= 0 && s.player.s < o.s1 && Math.abs(o.s0 - s.player.s - s.door.distance) < 1e-6);
        if (!told.length || told[told.length - 1] !== s.door.look) { told.push(s.door.look); ahead.push(g && g.look === s.door.look && s.door.time === g.closing.time && s.door.open === (g.closing.drop ? g.gh : g.gw)); }
      }
      return pilot(s);
    });
    // The bay door starts to close before the gantry starts down, and is told of until then.
    ok('on the way out the box tells of each closing way in turn, the nearest ahead', told.join() === 'frame,blastdoor,baydoor,gantry,baydoor' && ahead.every(Boolean), told.join());
  }

  // --- The rival's rush on the way out: two hull on the line, nothing off it
  {
    const rush = (off) => {
      const door = { hull: 6, shield: 0, weapon: 1, score: 0, salvage: 0, kills: 0 };
      const sim = createSim(dawn, { from: door, seed: 6, threat: level }), p = sim.player, e = sim.escort;
      // The pilot flies it until the line is locked.
      let n = 0;
      while (sim.state === 'play' && !(e.act === 'windup' && sim.beam && sim.beam.state === 'lock') && n++ < 30 * 120) { step(sim, pilot(sim), DT); sim.events.length = 0; }
      if (!(e.act === 'windup')) return null;
      sim.eShots.length = 0; p.inv = 0; p.dashInv = 0;
      if (off) { p.x += 7 * Math.sign(p.x || 1) * -1; p.px = p.x; }
      const was = p.hull;
      n = 0;
      while (sim.state === 'play' && (e.act === 'windup' || e.act === 'rush') && n++ < 5 * 120) { sim.eShots.length = 0; step(sim, NONE, DT); sim.events.length = 0; }
      return was - p.hull;
    };
    const on = rush(false), offLine = rush(true);
    ok('the rival\'s rush on the way out costs two hull on its line, and nothing off it', on === CFG.RIVAL_RUSH_DAMAGE && offLine === 0, `${on} on, ${offLine} off`);
  }

  // --- A run picked up at the far door: the same every time, can be cleared, and
  // never pays more than one clear.
  {
    const door = { hull: 3, shield: 0, weapon: 2, score: 5000, salvage: 120, kills: 30 };
    const fly = (seed) => { const sim = createSim(dawn, { from: door, seed, threat: level, lost: 1 }); run(sim, 120, pilot); return sim; };
    const a = fly(7), b = fly(7);
    ok('a run picked up at the far door is the same every time', a.state === b.state && a.player.s === b.player.s && a.score === b.score && a.player.hull === b.player.hull && a.salvage === b.salvage);
    ok('...starts with at least half its hull, and what it had at the door', createSim(dawn, { from: door, seed: 7 }).player.hull === Math.ceil(CFG.HULL / 2) && createSim(dawn, { from: door, seed: 7 }).salvage === door.salvage);
    ok('...and can be cleared', a.state === 'clear', `${a.state} at ${a.player.s.toFixed(0)}`);
    ok('a stage with a loss on it is never ranked S', rank(a) !== 'S' && rank({ score: 1e9, player: { hull: 6, maxHull: 6 }, lost: 1 }) !== 'S' && rank({ score: 1e9, player: { hull: 6, maxHull: 6 }, lost: 0 }) === 'S');
    // Lost on the way out: part of it is banked. Lost again: nothing more. Then cleared: the rest, and no more.
    const idle = createSim(dawn, { from: door, seed: 7, threat: level });
    run(idle, 400, NONE);
    ok('doing nothing from the far door does not clear it', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
    const first = payout(idle, 0), again = payout(idle, first.kept), done = payout(a, first.kept);
    ok('lost on the way out, part is kept; lost again, nothing more; cleared, the rest', first.kept === Math.floor(idle.salvage * CFG.SALVAGE_KEPT) && again.kept === 0
      && first.kept + again.kept + done.kept === a.salvage, `${first.kept} + ${again.kept} + ${done.kept} of ${a.salvage}`);
    ok('...which is never more than one clear pays', first.kept + again.kept + done.total <= payout(a, 0).total);
  }

  // --- The test pilot has to clear it, at the threat a fourth stage brings
  const tries = [1, 2, 3].map((seed) => { const sim = createSim(dawn, { seed, threat: level }); run(sim, 600, pilot); return sim; });
  ok('the test pilot clears stage 4: the way in, the hall, and the way out', tries.every((q) => q.state === 'clear' && q.player.s >= out.to), tries.map((q) => `${q.state} at ${q.player.s.toFixed(0)} hull ${q.player.hull}`).join(', '));
  ok('...shooting things down on the way', tries.every((q) => q.kills >= 60), tries.map((q) => q.kills).join());
  const idle = createSim(dawn, { threat: level });
  run(idle, 600, NONE);
  ok('doing nothing does not clear stage 4', idle.state === 'dead', `${idle.state} at ${idle.player.s.toFixed(0)}`);
  console.log(`stage 4 test pilot: ${tries.map((q) => `${q.state}, hull ${q.player.hull}/${CFG.HULL}, ${q.kills} kills, ${q.t.toFixed(1)}s`).join(';  ')};  doing nothing: ${idle.state} at ${idle.player.s.toFixed(0)} of ${dawn.length}`);
}
