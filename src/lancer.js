// lancer.js — the lancers: ground machines that stand in the street while the
// power is out (run.js), each with a long pike, and the roadblocks they make.
// No three.js.
//
// They are fixed to the world, so the run brings the mech to them. One winds up
// as the mech comes near, so as to thrust just before it gets there: a strip of
// the street is marked from its feet towards where the mech will be, turns with
// it for a while, and then locks. The thrust hits whatever is on the strip and
// not well off the ground. So: cut it first, get off the strip, or jump it and
// the lancer too. A cut that does not bring one down still breaks its thrust,
// and it reels aside. Run into one that is on its feet and it is a crash, and
// the lancer is bowled over.
//
// A roadblock is a row of them behind tall shields, from wall to wall. They do
// not thrust and cannot be jumped: the blade opens a way, or the mech goes
// through the shields as it would through a wall.
//
// What one is doing is `act`: 'stand'; 'wind', with `t` the seconds left until
// the thrust; 'thrust'; 'spent', when it has missed or hit; and 'reel'. `dir`
// is the way its strip runs, flat and a unit long, and `locked` whether that
// has stopped turning. `wall` is one of a roadblock. `body` is what can be run
// into.

import { CFG } from './config.js';
import { hurt, slowest } from './sim.js';
import { STAND, streetY, strikes, underFall } from './run.js';

// One for the sim's list of enemies. sp: { s, x, wall }.
export function makeLancer(sim, sp) {
  const street = streetY(sim.stage, sp.s), [half, deep, tall] = sp.wall ? CFG.ROADBLOCK_BODY : CFG.LANCER_BODY, y = street + CFG.LANCER_MIDDLE;
  return {
    id: sim.nextId++, type: 'lancer', wall: !!sp.wall, hp: CFG.LANCER_HP, was: CFG.LANCER_HP, radius: CFG.LANCER_RADIUS, score: sp.wall ? CFG.ROADBLOCK_SCORE : CFG.LANCER_SCORE,
    s: sp.s, x: sp.x, y, ps: sp.s, px: sp.x, py: y, vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0,
    act: 'stand', t: 0, dir: { s: -1, x: 0 }, locked: false, lead: 0,
    body: { s0: sp.s - deep, s1: sp.s + deep, x0: sp.x - half, x1: sp.x + half, y0: street, y1: street + tall },
  };
}

// How long it is until one would thrust at the mech, at the pace that is going:
// a moment before their bodies meet.
const meeting = (sim, e) => (e.body.s0 - CFG.PLAYER_RADIUS - sim.player.s) / sim.player.speed - CFG.LANCER_EARLY;

// How long one takes to wind up: less with threat, less for an elite.
export const windUp = (e) => Math.max(CFG.LANCER_WIND_LEAST, CFG.LANCER_WIND * (e.pace || 1));

// Is (s, x), or the mech, on the strip this one is thrusting along?
export function onStrip(e, at) {
  const s = at.s - e.s, x = at.x - e.x, along = s * e.dir.s + x * e.dir.x;
  return along > 0 && along < CFG.LANCER_REACH && Math.abs(s * e.dir.x - x * e.dir.s) < CFG.LANCER_WIDE;
}

// Its strip runs to where the mech will be when it thrusts, `left` seconds from
// now. Never behind it: a mech that is already past is past.
function aim(sim, e, left) {
  const p = sim.player, hw = sim.stage.tubeHW(e.s);
  const s = Math.min(-1, p.s + p.speed * left - e.s), x = Math.max(-hw, Math.min(hw, p.x + p.vx * left * e.lead)) - e.x, d = Math.hypot(s, x);
  e.dir.s = s / d; e.dir.x = x / d;
}

// One step of one of them. True when it has been run down.
export function stepLancer(sim, e, dt) {
  const p = sim.player, tell = (type) => sim.events.push({ type, id: e.id, s: e.s, x: e.x, y: e.y, wall: e.wall });
  if (e.hp < e.was) {
    e.was = e.hp;
    e.act = 'reel'; e.t = 0;
    tell('reel');
  }
  if (e.act === 'stand' && !e.wall && !p.power) {
    const eta = meeting(sim, e), wind = windUp(e);
    // One that the mech comes into reach of too late lets it go by.
    if (eta <= wind && eta > wind * 0.7 && Math.abs(e.x - p.x) < CFG.LANCER_NEAR) { e.act = 'wind'; e.t = wind; aim(sim, e, wind); tell('lancewind'); }
  } else if (e.act === 'wind') {
    e.t -= dt;
    if (e.t > CFG.LANCER_LOCK) aim(sim, e, e.t);
    else if (!e.locked) { e.locked = true; tell('lancelock'); }
    if (e.t <= 0) { e.act = 'thrust'; e.t = CFG.LANCER_THRUST; tell('lancethrust'); }
  } else if (e.act === 'thrust') {
    e.t -= dt;
    if (p.inv <= 0 && p.dashInv <= 0 && onStrip(e, p) && p.y - STAND - streetY(sim.stage, p.s) < CFG.LANCER_HIGH) hurt(sim, CFG.LANCER_DAMAGE, 'pike');
    if (e.t <= 0) { e.act = 'spent'; e.t = 0; }
  }
  // Its body, or its shield. One that is reeling is only pushed past.
  if (p.power || sim.state !== 'play' || !strikes(p, e.body)) return false;
  if (e.act !== 'reel' && p.inv <= 0) {
    hurt(sim, 1, 'crash');
    p.mult = slowest(p);
  }
  tell('barge');
  return true;
}

// What the HUD says of them: the nearest thing of theirs that the mech is
// coming to. { what: 'shields' | 'pike', t: seconds, on: is it in the way }.
export function lancersAhead(sim) {
  const p = sim.player;
  if (p.power) return null;
  let best = null;
  for (const e of sim.enemies) {
    if (e.type !== 'lancer' || e.s <= p.s) continue;
    const t = (e.s - p.s) / p.speed;
    if (e.wall ? t > CFG.ROADBLOCK_TOLD || Math.abs(e.x - p.x) > CFG.ROADBLOCK_STEP / 2 : e.act !== 'wind') continue;
    if (!best || t < best.t) best = { what: e.wall ? 'shields' : 'pike', t, on: e.wall || onStrip(e, { s: e.s + Math.min(-1, p.s + p.speed * e.t - e.s), x: p.x }) };
  }
  return best;
}

// What the HUD's box says of the street: wreckage coming down where the mech
// will be at the pace it is going, before the lancers. What it says of them is
// lancersAhead()'s, and of wreckage { what: 'fall', t, on: true }.
export function streetWarning(sim) {
  const p = sim.player;
  if (p.power) return null;
  const f = sim.falls.find((q) => !q.down && underFall(q, p.s + p.speed * q.t, p.x));
  return f ? { what: 'fall', t: f.t, on: true } : lancersAhead(sim);
}
