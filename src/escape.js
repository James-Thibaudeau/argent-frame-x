// escape.js — stage 4's way out: leaving the relay hall by its far door, the
// fire that comes up the ship's spine behind the mech, a run picked up at that
// door, and the rival flying the way out ahead of the mech (`sim.escort`).
// No three.js.
//
// The fire begins with the last relay (hall.js), and comes on at a steady speed
// whatever the mech does. Time spent in the hall is lead thrown away: once it
// reaches the far door a mech still inside burns. On the path it is a hand in
// the back: caught, the mech loses a hull and the throttle is put to full. It
// stops at the bay's mouth, the end of the ship.
//
// The rival is placed by distance, so it does the same every run: it cuts the
// jammed bulkhead's slot ahead of the mech; turns on the mech once, between the
// bulkheads (three shots from its lance, the second led, then a rush down the
// passage, which a dash gets off and the blade parries); fires its lance at the
// shut bulkhead, a plate (plate.js), with the mech; races the bay's door; and
// comes out beside the mech, holds there, and breaks away. Except while it is
// turned, nothing of the mech's takes any notice of it, and then hits on it
// pay score and do nothing else (`tally`, body.js).

import { CFG } from './config.js';
import { enemyFire, hurt, spawn } from './sim.js';
import { batteryAt, inBand } from './broadside.js';
import { enterArena } from './arena.js';
import { dishDown } from './dish.js';
import { stepCompanion } from './companion.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const fireSpeed = () => CFG.FIRE_SPEED * CFG.BASE_SPEED;

// The last relay has gone: the fire starts so far back that it is at the far
// door FIRE_DOOR seconds from now.
export function startFire(sim) {
  sim.fire = { s: sim.stage.arena.exitS - fireSpeed() * CFG.FIRE_DOOR, burnT: CFG.FIRE_BURN, caught: 0 };
}

export function stepFire(sim, dt) {
  const f = sim.fire;
  if (!f) return;
  const p = sim.player, a = sim.stage.arena, out = sim.stage.out;
  f.s = Math.min(f.s + fireSpeed() * dt, out.mouth);
  if (sim.state !== 'play') return;
  if (sim.mode === 'arena') {
    // Still in the hall when it gets to the door: a hull every so often.
    if (f.s < a.exitS) return;
    f.burnT -= dt;
    if (f.burnT <= 0) {
      f.burnT += CFG.FIRE_BURN;
      sim.events.push({ type: 'burn', s: p.s, x: p.x, y: p.y });
      if (p.inv <= 0) hurt(sim, 1, 'fire');
    }
    return;
  }
  // Out of the bay's mouth into the light; and a little further on, the
  // flagship going up behind (seen and heard: it does no harm).
  if (!f.daylight && p.s >= out.mouth) { f.daylight = true; sim.events.push({ type: 'daylight', s: p.s }); }
  if (f.daylight && !f.blast && p.s >= out.mouth + 90) { f.blast = true; sim.events.push({ type: 'flagship', s: out.mouth - 200 }); }
  if (p.s >= out.mouth || p.s - f.s >= CFG.FIRE_REACH || p.inv > 0) return;
  // Caught: a hull, the shield first, and thrown forward.
  hurt(sim, 1, 'fire');
  p.throttle = CFG.THROTTLE_MAX;
  p.mult = Math.max(p.mult, CFG.THROTTLE_MAX);
  p.speed = CFG.BASE_SPEED * p.mult;
  f.s = Math.min(f.s, p.s - CFG.FIRE_REACH - 1);
  f.caught++;
  sim.events.push({ type: 'caught', s: p.s, x: p.x, y: p.y });
}

// How far behind the mech the fire is, if it is coming at all.
export function fireBehind(sim) {
  const f = sim.fire;
  if (!f || sim.player.s >= sim.stage.out.mouth) return Infinity;
  return Math.max(0, (sim.mode === 'arena' ? sim.stage.arena.exitS : sim.player.s) - f.s);
}

// What the mech has as it first passes one of the stage's places (the `place`th
// of stage.places): what a run picked up there begins with.
export const keep = (sim, place) => {
  const p = sim.player;
  return { place, hull: p.hull, shield: p.shield, weapon: p.weapon, score: sim.score, salvage: sim.salvage, kills: sim.kills };
};
// The place at an arena's gate or past its way on, if it is one: its index in stage.places, or -1.
export const placeOf = (stage, arena, at) => stage.places.findIndex((q) => q.at === at && stage.arenas[q.arena] === arena);

function onward(sim) {
  const p = sim.player, st = sim.stage;
  // Doors on the way in that never closed on it are left shut behind it.
  for (const o of sim.obstacles) if (o.closing && o.closing.t0 < 0 && o.s1 < p.s) { o.closing.t0 = sim.t - o.closing.time; o.closing.k = 1; }
  // What would have come while the mech was in the hall: what stands still
  // and is still ahead of it is there.
  while (sim.spawnIdx < st.spawns.length && st.spawns[sim.spawnIdx].at < p.s) {
    const sp = st.spawns[sim.spawnIdx++];
    if ((sp.type === 'plate' || sp.type === 'turret') && sp.s > p.s + 20) spawn(sim, sp);
  }
  while (sim.barrageIdx < st.barrages.length && st.barrages[sim.barrageIdx].at < p.s) sim.barrageIdx++;
  while (sim.fallIdx < st.falls.length && st.falls[sim.fallIdx].s < p.s) sim.fallIdx++;
}

// Out of an arena by its way on: through the far door (the hall's) or over the
// far rim (the dish's). The level takes hold again. Its speed along the path
// becomes the throttle, at 1.0x at least. Over a rim it may be anywhere, and
// is drawn into the tube (sim.back). If the stage has another arena, that is
// the one it is coming to now; if not, it is on the way out (sim.outside),
// and the stage is clear at its end. The rival goes on with it: the hall's
// ahead, from where it was; the dish's down from above, where it went.
export function leaveArena(sim) {
  const p = sim.player, st = sim.stage, a = st.arena;
  const ace = sim.leaving && sim.leaving.ace;
  sim.mode = 'path';
  sim.boss = null; sim.leaving = null; sim.target = null; sim.beam = null; sim.cut = null;
  sim.lines = [];
  sim.enemies.length = 0; sim.eShots.length = 0; sim.pShots.length = 0; sim.pickups.length = 0; sim.guns.length = 0;
  p.throttle = clamp(p.vs / CFG.BASE_SPEED, 1, CFG.THROTTLE_MAX);
  p.mult = p.throttle;
  p.speed = CFG.BASE_SPEED * p.mult;
  p.vs = 0;
  p.face.s = 1; p.face.x = 0;
  p.grounded = false; p.riding = false; p.boosting = false; p.dashT = 0; p.locks = [];
  const hw = st.tubeHW(p.s) - CFG.PLAYER_RADIUS, hh = st.tubeHH(p.s) - CFG.PLAYER_RADIUS;
  if (Math.abs(p.x) > hw || Math.abs(p.y) > hh) sim.back = true;
  onward(sim);
  goOn(sim, a, keep(sim, placeOf(st, a, 'out')));
  sim.escort = ace ? makeEscort(sim, ace) : companion(sim);
  sim.events.push({ type: 'outside', s: p.s, x: p.x, y: p.y, rim: !!a.rim });
}

// Past arena a's way on, with `had` what the mech had there: on to the next
// arena, or out; and if that is one of the stage's places, it is kept.
function goOn(sim, a, had) {
  const st = sim.stage, next = st.arenas[st.arenas.indexOf(a) + 1];
  if (next) { st.arena = next; sim.exit = null; sim.arenaObstacles = next.cover; } else sim.outside = had;
  if (had.place >= 0) sim.kept = had;
}

// The rival beside the mech on a path it flies with it (stage.companion),
// coming down from above to its place ahead, or nothing.
function companion(sim) {
  const p = sim.player, from = sim.stage.companion;
  if (from === null || p.s < from) return null;
  return makeEscort(sim, { s: p.s + CFG.ESCORT_LEAD, x: CFG.ESCORT_SIDE, y: CFG.ESCORT_DROP });
}

// A run picked up at one of the stage's places (from.place, the first if it
// does not say): the mech as it was when it first passed it, its hull at
// least half, and what it had gathered.
// - Past an arena's way on, it begins there on the path (or at startS, if
//   that is further on), with the fight behind it as it was left: the hall's
//   relays gone, its door cut open, and the fire as far back as it is for a
//   mech that followed the rival straight out; the dish down. The rival goes
//   on with it.
// - At an arena's gate, it begins there, going in.
export function pickUp(sim, from, startS = 0) {
  const p = sim.player, st = sim.stage, place = st.places[from.place || 0], a = st.arenas[place.arena];
  st.arena = a;
  p.hull = Math.min(p.maxHull, Math.max(from.hull, Math.ceil(p.maxHull / 2)));
  p.shield = Math.min(from.shield, p.shieldMax);
  p.weapon = from.weapon;
  sim.score = from.score; sim.salvage = from.salvage; sim.kills = from.kills;
  sim.picked = true;
  if (place.at === 'gate') {
    p.s = p.ps = a.entryS;
    while (sim.spawnIdx < st.spawns.length && st.spawns[sim.spawnIdx].at < a.entryS) sim.spawnIdx++;
    enterArena(sim);
    sim.kept = { ...from, place: from.place || 0 };
    return;
  }
  sim.mode = 'path';
  p.s = p.ps = Math.max(a.exitS + 0.5, startS);
  // What was laid behind the door is not said or seen again (the radio's
  // calls on the way in, the scenery's cues).
  while (sim.cueIdx < st.cues.length && st.cues[sim.cueIdx].at < p.s) sim.cueIdx++;
  sim.arenaObstacles = a.cover;
  if (a.boss === 'hall') {
    sim.arenaObstacles = a.cover.filter((o) => o.relay === undefined);
    sim.exit = { open: 1 };
    sim.fire = { s: a.exitS - CFG.FIRE_GIVEN, burnT: CFG.FIRE_BURN, caught: 0 };
  }
  if (a.duel === 'dish') dishDown(sim);
  onward(sim);
  goOn(sim, a, { ...from, place: from.place || 0 });
  sim.escort = a.boss === 'hall' ? makeEscort(sim, null) : companion(sim);
}

// --- The rival on the way out ------------------------------------------------------
export function makeEscort(sim, ace) {
  const p = sim.player;
  const s = ace ? Math.max(ace.s, p.s + 12) : p.s + CFG.ESCORT_LEAD, x = ace ? ace.x : CFG.ESCORT_SIDE, y = ace ? ace.y : 1.5;
  return {
    id: sim.nextId++, type: 'rival', kind: 'rival', escort: true, radius: CFG.RIVAL_RADIUS, hp: 1e9, maxHp: 1e9,
    s, x, y, ps: s, px: x, py: y, vs: p.speed, vx: 0, vy: 0, speed: p.speed, rel: s - p.s,
    face: { s: 1, x: 0 }, yaw: 0, grounded: false, stride: 0, flash: 0, fireCd: 0,
    ai: 'roam', attack: null, charge: 0, phase: 2, aiT: 0,
    rushing: false, parried: false, reeling: false, struck: false,
    // 'lead' | 'turn' (on the mech, and its volley) | 'windup' | 'rush' |
    // 'thrown' (parried) | 'back' (missed: coming up again) | 'away' | 'gone'
    act: 'lead', turned: false, shots: 0, lances: 0, line: null, left: 0, cut: false, gone: false,
  };
}

// The plate it fires at, while that stands.
const plateAt = (sim, s) => sim.enemies.find((e) => e.type === 'plate' && Math.abs(e.s - s) < 1 && e.hp > 0);
const slotAt = (sim, s) => sim.obstacles.find((o) => o.kind === 'gate' && o.tilt && Math.abs(o.s0 - s) < 1);

function target(e) { if (e.act === 'turn' || e.act === 'windup' || e.act === 'rush') return true; return false; }

export function stepEscort(sim, dt) {
  const e = sim.escort;
  if (!e || e.gone) return;
  const p = sim.player, E = sim.stage.escort;
  e.ps = e.s; e.px = e.x; e.py = e.y;
  e.flash = Math.max(0, e.flash - dt);
  e.aiT -= dt;
  // Stage 6's: it fights beside the mech (companion.js).
  if (sim.stage.acts) {
    const w = stepCompanion(sim, e, dt);
    settle(sim, e, w.hold ? w.rel : e.rel, w.rel, w.x, w.y, w.yaw, w.hold ? 0 : w.rate, w.most, dt);
    if (w.hold) { e.x += (w.x - e.x) * ease(w.rate, dt); e.y += (w.y - e.y) * ease(w.rate, dt); }
    return;
  }
  const d = p.s;                            // the acts are said by where the mech is (stage.escort)
  let rel = e.rel;                          // where it was against the mech: the passage carries both
  // Where it means to be: ahead and to one side, facing the way it goes.
  let wantRel = CFG.ESCORT_LEAD, wantX = CFG.ESCORT_SIDE, wantY = 1.5, yaw = 0, rate = 2.2;
  e.charge = 0;
  e.ai = 'roam';

  if (E && e.act === 'lead') {
    const slot = slotAt(sim, E.cut);
    if (slot && !e.cut && d >= E.cut - 75 && d < E.cut - 26) {
      // At the jammed bulkhead: cutting the slot it goes through.
      wantRel = slot.s0 - 2.5 - p.s; wantX = slot.gx; wantY = slot.gy; rate = 6;
      e.charge = 1; e.ai = 'cut';
      if (Math.floor(sim.t * 8) !== Math.floor((sim.t - dt) * 8)) sim.events.push({ type: 'spark', s: slot.s0 - 0.5, x: slot.gx + (Math.sin(sim.t * 13) * 2), y: slot.gy + Math.cos(sim.t * 9) * 4 });
    } else if (slot && !e.cut && d >= E.cut - 26) {
      e.cut = true;
      sim.events.push({ type: 'slotcut', s: slot.s0, x: slot.gx, y: slot.gy });
    }
    if (e.cut && d < E.cut + 10 && slot) { wantX = slot.gx; wantY = slot.gy; rate = 5; }
    if (d >= E.turn && !e.turned) {
      e.turned = true; e.act = 'turn'; e.shots = 0;
      e.tally = CFG.ESCORT_HIT_SCORE;
      sim.enemies.push(e);
      sim.events.push({ type: 'turn', s: e.s, x: e.x, y: e.y });
    }
    // Its lance at the shut bulkhead, and the mech's with it; it leaves the
    // last of it to the mech, or to the mech flying into it.
    const plate = plateAt(sim, E.plate);
    if (plate && d >= E.lance) {
      // One every 30 along from its first, however late that is.
      if (e.lances === 0) e.lanceAt = d;
      if (d >= e.lanceAt + e.lances * 30) {
        e.lances++;
        if (plate.hp - CFG.ESCORT_LANCE > 4) { plate.hp -= CFG.ESCORT_LANCE; plate.flash = 0.08; }
        sim.events.push({ type: 'lance', s: e.s, x: e.x, y: e.y, to: plate.s });
        e.charge = 1;
      }
      wantRel = Math.min(wantRel, plate.s - 9 - p.s);
      wantX = CFG.ESCORT_SIDE; wantY = -1;
    }
    if (d >= E.bay && d < E.door) wantRel = 30;
    // Level with the mech by the time the flagship goes up (sunrise).
    if (d >= E.beside) { wantRel = 3; wantX = 9.5; wantY = 0; rate = 4; }
    if (d >= E.away) { e.act = 'away'; e.aiT = 0; sim.events.push({ type: 'away', s: e.s, x: e.x, y: e.y }); }
  }

  if (e.act === 'turn') {
    // Rolled over, flying backwards in front of the mech: three shots from
    // its lance, the second led, then the rush.
    yaw = Math.PI; wantRel = 38; wantX = clamp(p.x * 0.4, -5, 5); wantY = clamp(p.y, -4, 4); rate = 3;
    e.ai = 'attack'; e.attack = 'volley'; e.charge = 1;
    if (e.shots < 3 && d >= E.turn + 30 * (e.shots + 1)) {
      e.lead = e.shots === 1 ? 1 : 0.35;
      enemyFire(sim, e, p.speed - CFG.RIVAL_SHOT_SPEED);
      e.shots++;
    }
    if (d >= E.rush) {
      e.act = 'windup'; e.aiT = CFG.ESCORT_RUSH_AIM + CFG.ESCORT_RUSH_LOCK;
      e.line = { rs: rel, x: e.x, y: e.y, ds: -1, dx: 0, dy: 0, len: 0 };
      sim.beam = { s: e.s, x: e.x, y: e.y, ds: -1, dx: 0, dy: 0, len: 0, state: 'aim', rush: true, path: true };
      sim.events.push({ type: 'windup', attack: 'rush', time: e.aiT });
    }
  }
  if (e.act === 'windup') {
    yaw = Math.PI; rate = 0;
    e.ai = 'windup'; e.attack = 'rush';
    e.charge = 1 - Math.max(0, e.aiT) / (CFG.ESCORT_RUSH_AIM + CFG.ESCORT_RUSH_LOCK);
    const L = e.line, beam = sim.beam;
    if (e.aiT > CFG.ESCORT_RUSH_LOCK) {
      // The line runs down the passage from it to the mech, and follows it.
      const ds = -L.rs, dx = p.x - e.x, dy = p.y - e.y, dl = Math.hypot(ds, dx, dy) || 1;
      L.rs = rel; L.x = e.x; L.y = e.y; L.ds = ds / dl; L.dx = dx / dl; L.dy = dy / dl; L.len = dl + CFG.ESCORT_RUSH_PAST;
    } else if (beam.state === 'aim') { beam.state = 'lock'; sim.events.push({ type: 'beamlock' }); }
    beam.s = p.s + L.rs; beam.x = L.x; beam.y = L.y; beam.ds = L.ds; beam.dx = L.dx; beam.dy = L.dy; beam.len = L.len;
    if (e.aiT <= 0) {
      e.act = 'rush'; e.rushing = true; e.parried = false; e.struck = false; e.left = L.len;
      sim.events.push({ type: 'rush', s: e.s, x: e.x, y: e.y });
    }
  }
  if (e.act === 'rush') {
    yaw = Math.PI;
    const L = e.line, beam = sim.beam;
    if (e.parried) {
      // The blades meet. Neither is hurt: it is thrown on up the passage, and
      // the mech has lost nothing.
      p.inv = Math.max(p.inv, CFG.PARRY_INV);
      sim.events.push({ type: 'parry', s: (e.s + p.s) / 2, x: (e.x + p.x) / 2, y: (e.y + p.y) / 2 });
      done(sim, e, 'thrown');
    } else {
      // Down the line, in the mech's own frame: the passage carries them both.
      const go = Math.min(CFG.ESCORT_RUSH_SPEED * dt, e.left);
      const r0 = L.rs, x0 = e.x, y0 = e.y;
      L.rs += L.ds * go; e.x += L.dx * go; e.y += L.dy * go; e.left -= go;
      rel = L.rs;
      beam.s = p.s + L.rs; beam.x = e.x; beam.y = e.y; beam.len = e.left;
      // Its blades, as it passes.
      const ms = L.rs - r0, mx = e.x - x0, my = e.y - y0, mm = ms * ms + mx * mx + my * my;
      const ws = -r0, wx = p.x - x0, wy = p.y - y0, k = mm > 0 ? clamp((ws * ms + wx * mx + wy * my) / mm, 0, 1) : 0;
      const miss = Math.hypot(ws - ms * k, wx - mx * k, wy - my * k);
      if (!e.struck && p.inv <= 0 && p.dashInv <= 0 && miss < CFG.RIVAL_RUSH_RADIUS + CFG.PLAYER_HIT && sim.state === 'play') {
        e.struck = true;
        hurt(sim, CFG.RIVAL_RUSH_DAMAGE, 'rush');
      }
      e.rushing = true; e.ai = 'attack';
      if (e.left <= 1e-6) done(sim, e, 'back');
    }
  }
  if (e.act === 'thrown') { wantRel = 64; rate = 4; e.reeling = true; e.ai = 'open'; if (rel > 56) { e.act = 'lead'; e.reeling = false; } }
  if (e.act === 'back') {
    // Missed, it is behind the mech, at the edge of the fire: it comes up past
    // again flat out, as an interceptor does.
    const v = Math.max(CFG.ESCORT_BACK * CFG.BASE_SPEED, p.speed + 45);
    rel += (v - p.speed) * dt;
    rate = 0;
    wantX = CFG.ESCORT_SIDE; wantY = 2;
    if (rel >= CFG.ESCORT_LEAD - 4) e.act = 'lead';
  }
  if (e.act === 'away') {
    // It breaks away, up and out, and is gone.
    e.aiT += dt;
    rel += (30 + 90 * e.aiT) * dt;
    e.y += (6 + 14 * e.aiT) * dt; e.x += (8 + 10 * e.aiT) * dt;
    rate = 0;
    if (rel > 420) { e.gone = true; sim.events.push({ type: 'escortgone' }); }
  }

  settle(sim, e, rel, wantRel, wantX, wantY, yaw, rate, 90, dt);
  if (!target(e) && e.tally) {
    // No longer turned on the mech: nothing takes notice of it again.
    delete e.tally;
    const i = sim.enemies.indexOf(e);
    if (i >= 0) sim.enemies.splice(i, 1);
    if (sim.target === e) sim.target = null;
  }
}

// Ease it to where it means to be, against the mech (not along the rush, which
// moves it itself), at most `most` along the path a second, and kept in the tube.
function settle(sim, e, rel, wantRel, wantX, wantY, yaw, rate, most, dt) {
  const p = sim.player;
  if (rate > 0) {
    const k = ease(rate, dt), far = most * dt;
    rel += clamp((wantRel - rel) * k, -far, far);
    if (e.act !== 'rush') { e.x += (wantX - e.x) * k; e.y += (wantY - e.y) * k; }
  }
  if (e.act !== 'away' && e.act !== 'rush' && e.act !== 'windup') {
    const hw = sim.stage.tubeHW(p.s + rel) - 1.5, hh = sim.stage.tubeHH(p.s + rel) - 1.5;
    e.x = clamp(e.x, -hw, hw); e.y = clamp(e.y, -hh, hh);
  }
  e.s = p.s + rel;
  e.rel = rel;
  // Rolled over to fly backwards and back again, not turned on the spot.
  e.yaw += (yaw - e.yaw) * ease(5, dt);
  e.face.s = Math.cos(e.yaw); e.face.x = Math.sin(e.yaw) * 0.999 + 0.001;
  e.vs = (e.s - e.ps) / dt; e.vx = (e.x - e.px) / dt; e.vy = (e.y - e.py) / dt;
  e.speed = Math.hypot(e.vs, e.vx, e.vy);
}

// The rush is over, however it ended. It does not try twice.
function done(sim, e, next) {
  e.rushing = false; e.parried = false; e.act = next; e.charge = 0;
  sim.beam = null;
  if (next === 'back') sim.events.push({ type: 'open', s: e.s, x: e.x, y: e.y, parried: false });
}

// What the HUD's box says on stage 4's path, most pressing first, or null:
// { what, t (seconds), m (metres), safe }. 'rush': the rival's line on the way
// out; 'fire': close behind; 'curtain' or 'beam': the broadside, where the
// mech is going (safe: it will not be in it); 'plate' or 'breach': one to shoot down;
// 'behind': interceptors coming up.
export function pathWarning(sim) {
  const p = sim.player, b = sim.beam;
  if (b && b.rush && b.path) {
    const e = sim.escort, ws = p.s - b.s, wx = p.x - b.x, wy = p.y - b.y, k = Math.max(0, ws * b.ds + wx * b.dx + wy * b.dy);
    const off = Math.hypot(ws - b.ds * k, wx - b.dx * k, wy - b.dy * k);
    return { what: 'rush', t: e && e.act === 'windup' ? Math.max(0, e.aiT) : 0, safe: off > CFG.RIVAL_RUSH_RADIUS + CFG.PLAYER_HIT + 0.5 };
  }
  const behind = fireBehind(sim);
  if (behind < CFG.FIRE_WARN * 0.5) return { what: 'fire', m: behind, safe: false };
  const at = {};
  for (const q of sim.batteries) {
    if (q.t0 < 0 || q.s < p.s - CFG.BROADSIDE_DEPTH || q.s > p.s + 360) continue;
    const t = Math.max(0, (q.s - p.s) / Math.max(1, p.speed));
    const caught = inBand(q, p.y, CFG.PLAYER_HIT) && (batteryAt(q, sim.t + t, at).firing || batteryAt(q, sim.t + t + 0.12, at).firing);
    return { what: q.curtain ? 'curtain' : 'beam', t, safe: !caught };
  }
  const plate = sim.enemies.find((e) => e.type === 'plate' && e.hp > 0 && e.s > p.s);
  if (plate) return { what: plate.look === 'breach' ? 'breach' : 'plate', m: plate.s - p.s, t: (plate.s - p.s) / Math.max(1, p.speed), safe: false };
  const up = sim.enemies.filter((e) => e.from === 'behind' && e.chase === 'up');
  if (up.length) return { what: 'behind', m: Math.max(0, -Math.max(...up.map((e) => e.rel))), safe: false };
  if (behind < CFG.FIRE_WARN) return { what: 'fire', m: behind, safe: false };
  return null;
}
