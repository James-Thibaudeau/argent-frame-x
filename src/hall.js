// hall.js — stage 4's fight, in the relay hall: the rival a second time, and
// not there to be beaten. It flies, runs and attacks as it did on the deck
// (rival.js steps its frame, marked `hall`); this file owns what is new: the
// relays, its guard, its going down, the window, its fins and the arcs. No
// three.js.
//
// The boss is the fight, not the rival (type 'boss', kind 'hall'). Its parts
// are the rival (`ace`) and the three relays; it is beaten when the last relay
// goes, and its hit points are only that. The lock is on the rival while it is
// up (lockable), and only a relay can be locked while it is down.
//
//   The guard — the rival's hit points here, a share of the deck's. At none it
//     is down: it drops where it is and kneels dark for HALL_DOWN seconds, the
//     window. Nothing hurts it then (`proof`), and the lock goes to the nearest
//     relay. Then, or as soon as a relay goes, it gets up with its guard whole.
//   The ward — a fin hangs over each relay with a barrier round it, while the
//     rival is up. A warded relay (`proof`) loses nothing. So a relay can only be
//     hurt in a window, and keeps what it has lost; one goes up in each window
//     at most, since the window ends with it.
//   The fins — its four vanes, flown off its back. Those not warding fight: they
//     take station round the mech, each shows a line to it (sim.lines), the
//     lines follow and lock as the rush's does, and the fins fire down them one
//     after another. A dash goes through, and cover stops a line. While they are
//     out the rival begins nothing of its own (`hold`).
//   The arcs — a broken relay's stump arcs to the plating: circles marked round
//     it (sim.guns, marked `arc`) that are struck 1.6 seconds later, the deck
//     guns' rule. They do not hurt the rival. A relay under fire in the window
//     surges, and arcs back at the mech the same way, every HALL_SURGE seconds
//     while it is being hit: it cannot be shot from one place for long.
//   In the window the wards go out, but the fins not warding fight on without
//     it: the more relays have gone, the more of them there are.
// Rounds, by relays standing: three, it fights as in the deck's first phase
// with one fin; two, as in its second, with two; one, the same, with three.
//
// When the last relay goes it is down, as it always is then. It gets up, looks
// at the mech, cuts the far door open and goes through (leave); the fire has
// begun its count behind them (escape.js). The mech is flown after it, to wait
// at the door while it is cut and then through (toDoor): there is nothing left
// to fight, and the way out is not to be looked for.

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { between, beamLength, beamDistance, confine, draw, lockOn, solid } from './arena.js';
import { rival, underGun } from './rival.js';
import { startFire } from './escape.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// The relays still standing.
export const standing = (h) => h.relays.filter((r) => !r.gone);
// The fins not holding a ward: those with the rival.
const free = (h) => h.fins.filter((f) => f.relay < 0 && f.state !== 'gone');
// Threat above what the stage itself has: the guard and the relays grow with that.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);

function spawn(sim, a) {
  const ace = rival.spawn(sim, a), more = 1 + CFG.THREAT_BOSS_HP * over(sim);
  const guard = Math.round(CFG.RIVAL_HP * CFG.HALL_GUARD * more);
  // Standing over the well in the middle, facing the gate.
  Object.assign(ace, {
    hp: guard, maxHp: guard, s: a.cs, x: a.cx, y: a.floorY + CFG.ARENA_STAND,
    guard: true, hall: true, hold: false, proof: false, salvage: 0,
  });
  ace.ps = ace.s; ace.px = ace.x; ace.py = ace.y;
  delete ace.leaves;
  const relays = a.cover.filter((o) => o.relay !== undefined).sort((p, q) => p.relay - q.relay).map((o) => {
    const s = (o.s0 + o.s1) / 2, x = (o.x0 + o.x1) / 2, hp = Math.round(CFG.HALL_RELAY_HP * more);
    return {
      id: sim.nextId++, type: 'relay', index: o.relay, name: `Relay ${'ABC'[o.relay]}`,
      hp, maxHp: hp, radius: CFG.HALL_RELAY_RADIUS, score: CFG.HALL_RELAY_SCORE, salvage: CFG.SALVAGE.relay, drop: 'repair',
      s, x, y: (o.y0 + o.y1) / 2, ps: s, px: x, py: (o.y0 + o.y1) / 2, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      top: o.y1, foot: o.y0, proof: true, gone: false, arcT: 0,
      limbs: [{ a: { s, x, y: o.y0 }, b: { s, x, y: o.y1 }, r: CFG.HALL_RELAY_RADIUS }],
    };
  });
  // Fin i wards relay i; the last is with the rival.
  const fins = [0, 1, 2, 3].map((i) => {
    const r = relays[i];
    const s = r ? r.s : ace.s, x = r ? r.x : ace.x, y = r ? r.top + CFG.FIN_WARD : ace.y + 1.5;
    return { i, relay: r ? i : -1, state: r ? 'ward' : 'home', docked: !r, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, t: i * 1.7, k: 0, station: 0 };
  });
  const hall = {
    id: sim.nextId++, type: 'boss', kind: 'hall', hp: 1, maxHp: 1, leaves: true, radius: ace.radius,
    s: ace.s, x: ace.x, y: ace.y, ps: ace.s, px: ace.x, py: ace.y, vs: 0, vx: 0, vy: 0, flash: 0,
    ace, relays, fins, parts: [ace, ...relays],
    // 'up' | 'down' (the window) | 'rise' (getting up again) | 'end' (the last relay has gone)
    state: 'up', windowT: 0, riseT: 0, downs: 0, lost: 0,
    finT: 3, finsOut: false, volley: 0,         // fin fire: seconds to the next, whether they are out, how many have fired
    arcs: [],                                   // circles still to be marked: { relay, t, onMech }
    endT: 0, cut: 0,                            // leaving: seconds since the last relay, how far the far door is cut
    seed: (Math.imul(sim.seed | 0, 0x85EBCA6B) + 4099) >>> 0,
  };
  sim.lines = [];
  sim.exit = { open: 0 };
  return hall;
}

// What the lock can be on: the rival while it is up, and the relays while it is down.
function lockable(sim, hall) {
  if (hall.state === 'down') return standing(hall).filter((r) => sim.enemies.includes(r));
  return sim.enemies.includes(hall.ace) ? [hall.ace] : [];
}

function nearestRelay(sim, hall) {
  const p = sim.player;
  let best = null, least = Infinity;
  for (const r of standing(hall)) {
    const d = Math.hypot(r.s - p.s, r.x - p.x);
    if (d < least) { least = d; best = r; }
  }
  return best;
}

// --- Down, the window, and up again ------------------------------------------------
function goDown(sim, hall) {
  const ace = hall.ace, p = sim.player;
  hall.state = 'down';
  hall.windowT = CFG.HALL_DOWN;
  hall.downs++;
  Object.assign(ace, { hp: 0, proof: true, rushing: false, parried: false, reeling: false, charge: 0, ai: 'down', dashT: 0, hold: false, attack: null });
  if (sim.beam && sim.beam.rush) sim.beam = null;
  sim.lines.length = 0;
  hall.finsOut = false;
  // The wards drop with it; its own fins come home, and fly again in the window.
  for (const f of hall.fins) {
    if (f.state === 'gone') continue;
    f.line = null; f.docked = false;
    f.state = f.relay >= 0 ? 'fall' : 'home';
  }
  hall.finT = CFG.HALL_FINS_DOWN * sim.pace;
  for (const r of standing(hall)) { r.proof = false; r.seenHp = r.hp; r.surgeT = 0; }
  sim.score += Math.round(CFG.HALL_DOWN_SCORE * Math.max(1, p.mult));
  sim.events.push({ type: 'acedown', s: ace.s, x: ace.x, y: ace.y, first: hall.downs === 1 });
  lockOn(sim, nearestRelay(sim, hall));
}

// The window is over: its time has run out, or a relay has gone and the surge
// wakes it. The wards come back over what is left.
function wake(sim, hall) {
  const ace = hall.ace;
  hall.state = 'rise';
  hall.riseT = CFG.HALL_RISE;
  Object.assign(ace, { ai: 'rise', hp: ace.maxHp, proof: true, phase: hall.lost >= 1 ? 2 : 1 });
  for (const r of standing(hall)) r.proof = true;
  // The wards go back over what is left; a fin of its own in flight finishes
  // what it began, and one lying where it fell gets up.
  for (const f of hall.fins) {
    if (f.state === 'gone') continue;
    if (f.relay >= 0) { if (f.line) sim.lines.splice(sim.lines.indexOf(f.line), 1); f.line = null; f.state = 'ward'; f.docked = false; }
    else if (f.state === 'fall' || f.state === 'lie') { f.state = 'home'; f.docked = false; }
  }
  sim.events.push({ type: 'aceup', s: ace.s, x: ace.x, y: ace.y, phase: ace.phase });
  lockOn(sim, ace);
}

// The last relay has gone: the fight is over, and it is paid for now.
function end(sim, hall) {
  const ace = hall.ace, p = sim.player;
  hall.state = 'end';
  hall.hp = 0;
  hall.endT = 0;
  Object.assign(ace, { ai: 'down', proof: true, hp: 0, rushing: false, hold: false, charge: 0 });
  for (const f of hall.fins) if (f.state !== 'gone') { f.state = 'fall'; f.docked = false; f.line = null; }
  hall.finsOut = false;
  hall.arcs.length = 0;
  sim.guns.length = 0;
  sim.lines.length = 0;
  sim.score += Math.round(CFG.RIVAL_SCORE * Math.max(1, p.mult));
  sim.salvage += CFG.SALVAGE.rival;
  sim.kills++;
  startFire(sim);
  sim.events.push({ type: 'hallend', s: ace.s, x: ace.x, y: ace.y });
}

// A relay has gone up (reapEnemies took it, and paid for it). It throws the
// mech back and does it no harm; its cover goes with it; its stump starts to
// arc; its fin is free to join the rival.
function relayGone(sim, hall, r) {
  const p = sim.player;
  r.gone = true;
  hall.lost++;
  sim.arenaObstacles = sim.arenaObstacles.filter((o) => o.relay !== r.index);
  const ds = p.s - r.s, dx = p.x - r.x, d = Math.hypot(ds, dx);
  if (d < CFG.HALL_BLAST && d > 0.01) {
    p.vs += ds / d * CFG.HALL_BLAST_PUSH; p.vx += dx / d * CFG.HALL_BLAST_PUSH; p.vy += CFG.HALL_BLAST_PUSH * 0.2;
    p.dashT = 0; p.boosting = false;
  }
  r.arcT = 1.2;
  for (const f of hall.fins) if (f.relay === r.index) f.relay = -1;
  sim.events.push({ type: 'relay', s: r.s, x: r.x, y: r.y, name: r.name, left: standing(hall).length, near: d < CFG.HALL_BLAST });
  if (!standing(hall).length) end(sim, hall);
  else if (hall.state === 'down') wake(sim, hall);
}

// It kneels where it fell: down onto the floor, or onto the cover under it.
function lie(sim, ace, a, dt) {
  ace.ps = ace.s; ace.px = ace.x; ace.py = ace.y;
  ace.vs *= 1 - ease(6, dt); ace.vx *= 1 - ease(6, dt);
  ace.vy = ace.grounded ? 0 : Math.max(ace.vy - 60 * dt, -45);
  ace.s += ace.vs * dt; ace.x += ace.vx * dt; ace.y += ace.vy * dt;
  confine(ace, a);
  const ground = solid(ace, a, sim.arenaObstacles);
  if (ground !== null && !ace.grounded) sim.events.push({ type: 'foeland', s: ace.s, x: ace.x, y: ground, hard: 1.5 });
  ace.grounded = ground !== null;
  if (ace.grounded) ace.groundY = ground;
  ace.speed = Math.hypot(ace.vs, ace.vx, ace.vy);
}

function faceMech(sim, ace, dt) {
  const p = sim.player, ds = p.s - ace.s, dx = p.x - ace.x, d = Math.hypot(ds, dx);
  if (d < 1) return;
  const k = ease(8, dt);
  ace.face.s += (ds / d - ace.face.s) * k; ace.face.x += (dx / d - ace.face.x) * k;
  const l = Math.hypot(ace.face.s, ace.face.x) || 1;
  ace.face.s /= l; ace.face.x /= l;
}

// --- The fins ------------------------------------------------------------------------
// Where fin k of n takes station round the mech: spread so that they do not all
// come from one side.
const SPREAD = [null, [1.6], [1.9, -1.9], [1.6, Math.PI, -1.6]];
function station(sim, hall, k, n, out) {
  const p = sim.player, a = sim.stage.arena, ace = hall.ace;
  const base = Math.atan2(ace.x - p.x, ace.s - p.s), turn = base + SPREAD[Math.min(3, Math.max(1, n))][k % 3];
  let s = p.s + Math.cos(turn) * CFG.FIN_RANGE, x = p.x + Math.sin(turn) * CFG.FIN_RANGE;
  const cs = s - a.cs, cx = x - a.cx, cd = Math.hypot(cs, cx), most = a.radius - 8;
  if (cd > most) { s = a.cs + cs / cd * most; x = a.cx + cx / cd * most; }
  out.s = s; out.x = x;
  out.y = clamp(p.y + [7, -1, 11][k % 3], a.floorY + 3, a.topY - 4);
  return out;
}
const AT = { s: 0, x: 0, y: 0 };

// Fly a fin towards a point; true once it is there.
function flyTo(f, s, x, y, dt, speed = CFG.FIN_SPEED) {
  const ds = s - f.s, dx = x - f.x, dy = y - f.y, d = Math.hypot(ds, dx, dy);
  const go = Math.min(d, speed * dt);
  if (d > 1e-6) { f.s += ds / d * go; f.x += dx / d * go; f.y += dy / d * go; }
  return d - go < 0.6;
}

function launchFins(sim, hall) {
  const out = free(hall);
  hall.finsOut = true;
  hall.volley = 0;
  out.forEach((f, k) => { f.state = 'out'; f.docked = false; f.station = k; f.t = 0; });
  hall.ace.hold = true;
  sim.events.push({ type: 'finsout', n: out.length, s: hall.ace.s, x: hall.ace.x, y: hall.ace.y });
}

// The line from a fin to the mech, as far as cover lets it go.
function aimLine(sim, f, line) {
  const p = sim.player, ds = p.s - f.s, dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(ds, dx, dy) || 1;
  line.s = f.s; line.x = f.x; line.y = f.y;
  line.ds = ds / d; line.dx = dx / d; line.dy = dy / d;
  line.len = beamLength(sim.arenaObstacles, line, d + 40);
}

function stepFins(sim, hall, dt) {
  const p = sim.player, a = sim.stage.arena, ace = hall.ace;
  const out = hall.fins.filter((f) => f.state === 'out' || f.state === 'aim' || f.state === 'lock');
  for (const f of hall.fins) {
    f.ps = f.s; f.px = f.x; f.py = f.y;
    f.t += dt;
    if (f.state === 'ward') {
      const r = hall.relays[f.relay];
      f.docked = flyTo(f, r.s + Math.sin(f.t * 0.9) * 1.5, r.x + Math.cos(f.t * 0.9) * 1.5, r.top + CFG.FIN_WARD + Math.sin(f.t * 1.7) * 0.6, dt);
    } else if (f.state === 'home') {
      // To its place on the rival's back, and it rides there.
      const bs = ace.s - ace.face.s * 0.6, bx = ace.x - ace.face.x * 0.6, by = ace.y + 1.2;
      if (f.docked) { f.s = bs; f.x = bx; f.y = by; } else f.docked = flyTo(f, bs, bx, by, dt, CFG.FIN_SPEED * 1.3);
    } else if (f.state === 'out') {
      station(sim, hall, f.station, out.length, AT);
      const there = flyTo(f, AT.s, AT.x, AT.y, dt);
      if (there || f.t > 1.4) {
        f.state = 'aim'; f.t = 0;
        f.line = { fin: f.i, s: f.s, x: f.x, y: f.y, ds: 1, dx: 0, dy: 0, len: 0, state: 'aim' };
        aimLine(sim, f, f.line);
        sim.lines.push(f.line);
        sim.events.push({ type: 'finaim', s: f.s, x: f.x, y: f.y });
      }
    } else if (f.state === 'aim') {
      // The line follows the mech, from a station that follows it too...
      station(sim, hall, f.station, out.length, AT);
      flyTo(f, AT.s, AT.x, AT.y, dt, CFG.FIN_SPEED * 0.5);
      aimLine(sim, f, f.line);
      if (f.t >= CFG.FIN_AIM) {
        f.state = 'lock'; f.t = 0; f.line.state = 'lock';
        if (out.every((g) => g === f || g.state !== 'aim')) sim.events.push({ type: 'finlock' });
      }
    } else if (f.state === 'lock') {
      // ...then stands, blinking, until its turn comes.
      if (f.t >= CFG.FIN_LOCK + f.station * CFG.FIN_GAP) {
        const line = f.line;
        line.state = 'fire'; line.t = CFG.FIN_FLASH;
        f.state = 'fired'; f.t = 0;
        hall.volley++;
        sim.events.push({ type: 'finfire', s: line.s, x: line.x, y: line.y, ds: line.ds, dx: line.dx, dy: line.dy, len: line.len });
        if (sim.state === 'play' && p.inv <= 0 && p.dashInv <= 0 && beamDistance(line, p) < CFG.FIN_RADIUS + CFG.PLAYER_HIT) hurt(sim, CFG.FIN_DAMAGE, 'fin');
      }
    } else if (f.state === 'fired') {
      if (f.line) { f.line.t -= dt; if (f.line.t <= 0) { sim.lines.splice(sim.lines.indexOf(f.line), 1); f.line = null; } }
      if (f.t > 0.25) { f.state = 'home'; f.docked = false; }
    } else if (f.state === 'fall' || f.state === 'lie') {
      // Dropped: it falls to whatever is under it, and lies there.
      if (f.state === 'fall') {
        f.vy = Math.max(f.vy - 50 * dt, -40);
        f.y += f.vy * dt;
        let floor = a.floorY + 0.4;
        for (const o of sim.arenaObstacles) if (f.s > o.s0 && f.s < o.s1 && f.x > o.x0 && f.x < o.x1 && f.y >= o.y1 - 0.5) floor = Math.max(floor, o.y1 + 0.4);
        if (f.y <= floor) { f.y = floor; f.vy = 0; f.state = 'lie'; sim.events.push({ type: 'finland', s: f.s, x: f.x, y: f.y }); }
      }
    }
  }
  // All back: the rival is free to begin something of its own again.
  if (hall.finsOut && free(hall).every((f) => f.state === 'home' && f.docked)) {
    hall.finsOut = false;
    ace.hold = false;
    hall.finT = between(hall, CFG.FIN_REST) * sim.pace;
  }
}

// --- The arcs ------------------------------------------------------------------------
function stepArcs(sim, hall, dt) {
  const p = sim.player, a = sim.stage.arena;
  // A relay under fire in the window surges back at the mech.
  for (const r of hall.relays) {
    if (r.gone || r.proof) continue;
    r.surgeT = Math.max(0, (r.surgeT || 0) - dt);
    const hit = r.seenHp !== undefined && r.hp < r.seenHp;
    r.seenHp = r.hp;
    if (!hit || r.surgeT > 0 || r.hp <= 0) continue;
    r.surgeT = CFG.HALL_SURGE * sim.pace;
    hall.arcs.push({ relay: r.index, t: 0, onMech: true, reach: CFG.HALL_SURGE_REACH });
    sim.events.push({ type: 'surge', s: r.s, x: r.x, y: r.top });
  }
  for (const r of hall.relays) {
    if (!r.gone) continue;
    r.arcT -= dt;
    if (r.arcT > 0) continue;
    r.arcT += CFG.ARC_EVERY * sim.pace;
    for (let k = 0; k < CFG.ARC_COUNT; k++) hall.arcs.push({ relay: r.index, t: k * CFG.ARC_GAP, onMech: k === 0 });
  }
  for (let i = hall.arcs.length - 1; i >= 0; i--) {
    const q = hall.arcs[i];
    q.t -= dt;
    if (q.t > 0) continue;
    hall.arcs.splice(i, 1);
    const r = hall.relays[q.relay];
    let s, x;
    if (q.onMech && Math.hypot(p.s - r.s, p.x - r.x) < (q.reach || CFG.ARC_REACH)) { s = p.s; x = p.x; }
    else {
      const turn = draw(hall) * 2 * Math.PI, far = CFG.ARC_REACH * Math.sqrt(draw(hall));
      s = r.s + Math.cos(turn) * far; x = r.x + Math.sin(turn) * far;
    }
    const ds = s - a.cs, dx = x - a.cx, k = Math.min(1, (a.radius - 4) / (Math.hypot(ds, dx) || 1));
    const m = { id: sim.nextId++, s: a.cs + ds * k, x: a.cx + dx * k, t: CFG.RIVAL_GUN_FUSE, arc: r.index, fs: r.s, fx: r.x };
    sim.guns.push(m);
    sim.events.push({ type: 'arcmark', s: m.s, x: m.x, fs: r.s, fx: r.x });
  }
  for (let i = sim.guns.length - 1; i >= 0; i--) {
    const m = sim.guns[i];
    m.t -= dt;
    if (m.t > 0) continue;
    sim.guns.splice(i, 1);
    sim.events.push({ type: 'arcland', s: m.s, x: m.x, fs: m.fs, fx: m.fx });
    if (underGun(m, p.s, p.x) && p.inv <= 0 && sim.state === 'play') hurt(sim, CFG.RIVAL_GUN_DAMAGE, 'arc');
  }
}

// --- The fight -------------------------------------------------------------------------
function step(sim, hall, dt) {
  const a = sim.stage.arena, ace = hall.ace;
  hall.ps = hall.s; hall.px = hall.x; hall.py = hall.y;
  for (const r of hall.relays) if (!r.gone && !sim.enemies.includes(r)) relayGone(sim, hall, r);
  if (hall.state === 'end') { follow(hall); return; }
  stepFins(sim, hall, dt);
  stepArcs(sim, hall, dt);

  if (hall.state === 'up') {
    if (ace.hp <= 0) goDown(sim, hall);
    else {
      rival.step(sim, ace, dt);
      // Its fins fly when it is between attacks of its own.
      if (!hall.finsOut && ace.ai === 'roam') {
        hall.finT -= dt;
        const ready = free(hall);
        if (hall.finT <= 0 && ready.length && ready.every((f) => f.state === 'home' && f.docked)) launchFins(sim, hall);
      }
    }
  }
  if (hall.state === 'down') {
    hall.windowT -= dt;
    ace.flash = 0;
    lie(sim, ace, a, dt);
    if (!hall.finsOut) {
      hall.finT -= dt;
      const ready = free(hall);
      if (hall.finT <= 0 && ready.length && ready.every((f) => f.state === 'home' && f.docked)) launchFins(sim, hall);
    }
    if (hall.windowT <= 0) wake(sim, hall);
  } else if (hall.state === 'rise') {
    hall.riseT -= dt;
    lie(sim, ace, a, dt);
    faceMech(sim, ace, dt);
    if (hall.riseT <= 0) {
      hall.state = 'up';
      Object.assign(ace, { ai: 'roam', proof: false, restT: 0.6, aiT: 0 });
    }
  }
  follow(hall);
}

// The fight's own position is the rival's, for whatever shows where it is.
function follow(hall) {
  const ace = hall.ace;
  hall.s = ace.s; hall.x = ace.x; hall.y = ace.y; hall.vs = ace.vs; hall.vx = ace.vx; hall.vy = ace.vy;
}

// Over: it lies a moment, gets up, looks at the mech, and goes for the far
// door, which it cuts open; then it waits a little way down the spine.
function leave(sim, hall, dt) {
  const a = sim.stage.arena, ace = hall.ace, p = sim.player;
  hall.ps = hall.s; hall.px = hall.x; hall.py = hall.y;
  hall.endT += dt;
  stepFins(sim, hall, dt);
  ace.ps = ace.s; ace.px = ace.x; ace.py = ace.y;
  const t = hall.endT, DOWN = CFG.HALL_END_DOWN, LOOK = DOWN + CFG.HALL_END_LOOK;
  if (t < DOWN) lie(sim, ace, a, dt);
  else if (t < LOOK) {
    if (ace.ai !== 'rise') { ace.ai = 'rise'; sim.events.push({ type: 'aceup', s: ace.s, x: ace.x, y: ace.y, last: true }); }
    lie(sim, ace, a, dt);
    faceMech(sim, ace, dt);
  } else {
    // Into the air, across to the door, and through once it is open.
    const doorS = a.exitS, cut = hall.cut >= 1;
    const ts = cut ? doorS + 40 : doorS - 6, ty = cut ? a.floorY + CFG.ARENA_STAND + 2 : a.floorY + CFG.ARENA_STAND + 3;
    const ds = ts - ace.s, dx = a.cx - ace.x, dy = ty - ace.y, d = Math.hypot(ds, dx, dy);
    const speed = Math.min(CFG.HALL_END_SPEED, d * 3);
    const k = ease(5, dt);
    const ws = d > 0.01 ? ds / d * speed : 0, wx = d > 0.01 ? dx / d * speed : 0, wy = d > 0.01 ? dy / d * speed : 0;
    ace.vs += (ws - ace.vs) * k; ace.vx += (wx - ace.vx) * k; ace.vy += (wy - ace.vy) * k;
    ace.s += ace.vs * dt; ace.x += ace.vx * dt; ace.y += ace.vy * dt;
    ace.grounded = false;
    ace.ai = cut ? 'roam' : d < 4 ? 'cut' : 'roam';
    ace.speed = Math.hypot(ace.vs, ace.vx, ace.vy);
    if (Math.hypot(ace.vs, ace.vx) > 5 || cut) { const l = Math.hypot(ace.vs, ace.vx) || 1; ace.face.s = cut ? 1 : ace.vs / l; ace.face.x = cut ? 0 : ace.vx / l; }
    if (!cut && d < 4) {
      // Its lance and its blades through the door.
      ace.charge = 1;
      hall.cut = Math.min(1, hall.cut + dt / CFG.HALL_END_CUT);
      sim.exit.open = hall.cut;
      if (hall.cut >= 1) sim.events.push({ type: 'dooropen', s: doorS, x: a.cx, y: 0 });
      else if (Math.floor((hall.cut - dt / CFG.HALL_END_CUT) * 6) !== Math.floor(hall.cut * 6)) sim.events.push({ type: 'spark', s: doorS - 1, x: a.cx + (draw(hall) - 0.5) * 8, y: draw(hall) * 10 - 5 });
    } else ace.charge = 0;
  }
  follow(hall);
  void p;
}

// The fight is over: the mech is flown to wait off the far door while the rival
// cuts it, then through after it. High over the floor's cover while it is far
// off, level with the door near it. What it asks for, as input does, and where
// it faces (the door).
const DOOR = { s: 0, x: 0, y: 0 };
export function toDoor(sim, hall) {
  const p = sim.player, a = sim.stage.arena, open = sim.exit && sim.exit.open >= 1;
  DOOR.s = open ? a.exitS + 30 : a.exitS - CFG.HALL_OUT_WAIT;
  DOOR.x = a.cx + (open ? 0 : CFG.HALL_OUT_ASIDE);
  const ds = DOOR.s - p.s, dx = DOOR.x - p.x, flat = Math.hypot(ds, dx);
  DOOR.y = flat > 50 ? CFG.HALL_OUT_HIGH : 0;
  if (flat > 0.5) { p.face.s = ds / flat; p.face.x = dx / flat; }
  else { p.face.s = 1; p.face.x = 0; }
  return { throttle: open ? 1 : clamp(flat / 14, 0, 1), x: 0, y: clamp((DOOR.y - p.y) / 4, -1, 1) };
}

export const hall = { spawn, step, leave, lockable, flown: toDoor };

// What the HUD's box says of the hall's dangers, most pressing first, or null:
// { what: 'out' (the fight is over: m to the far door) | 'fins' (a line locked on the mech) | 'aim' (lines following it) |
// 'arc' (a circle it is in), t: seconds until it comes, safe: clear of it }.
export function hallWarning(sim) {
  const p = sim.player, R = CFG.FIN_RADIUS + CFG.PLAYER_HIT;
  if (!sim.boss && sim.leaving && sim.leaving.kind === 'hall') return { what: 'out', m: Math.max(0, sim.stage.arena.exitS - p.s), safe: false };
  const locked = sim.lines.filter((L) => L.state === 'lock');
  if (locked.length) return { what: 'fins', t: 0, safe: !locked.some((L) => beamDistance(L, p) < R + 0.5) };
  const arc = sim.guns.filter((m) => m.arc !== undefined && underGun(m, p.s, p.x)).sort((u, v) => u.t - v.t)[0];
  if (arc) return { what: 'arc', t: arc.t, safe: false };
  if (sim.lines.some((L) => L.state === 'aim')) return { what: 'aim', t: 0, safe: false };
  return null;
}
