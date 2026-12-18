// loco.js — stage 5's boss: the engine of the enemy's armoured train, in the
// sandstorm, and the largest thing the mech has fought. Not a rival frame; a
// machine of its own kind. arena.js runs the fight and hands each step to this
// file. No three.js.
//
// The arena travels with it: the engine stands still in it, and the sand goes
// by under both, front to back (drawing only; `sand` says how fast, 1 at full
// speed, and the sand is not ground: arena.js). Its hull is solid and turns
// everything aside (body.js), and its back is ground. What can be hurt is its
// main gun (`gun`, the boss's `core`), in a turret on its back, and the gun is
// the fight.
//
//   The gun — it turns all the way round. A line from its muzzle (sim.lines,
//     marked `gun`) follows the mech for LOCO_AIM seconds, locks and blinks for
//     LOCO_LOCK, and a shell goes down it. The line ends LOCO_PAST beyond what
//     it is aimed at, or on whatever stops it first (cover, the engine, the
//     sand, the storm's wall), and there the shell bursts into a flat ring of
//     shots. Shells are alternately led and not. It cannot be brought down onto
//     its own back, nor past its own bulk: a mech within LOCO_GUN_NEAR of the
//     turret, or low beside the hull, is inside its reach, and it waits.
//   The rake — every third turn the gun swings a stream of fire all the way
//     round instead (loco.rake), at the slope that takes it through the mech:
//     its sheet is marked, following the mech's height, then stands, and then
//     the stream comes round. Going round does not get out of it: climbing or
//     diving off the sheet does, or a car or the engine between.
//   The hood — the gun fights from under an armoured hood, and while that is
//     shut nothing can hurt it (`proof`).
//   The wings — in the storm the engine cannot see the mech, and its drones are
//     its eyes. A wing leaves the racks along its flanks, with a klaxon, over
//     LOCO_LAUNCH seconds: four drones, then six, then eight, and eight from then
//     on. Each is a part, joining the fight as it leaves: an enemy that can be
//     locked, the drone of the path flying free. They keep 30 to 50 from the
//     mech and go round it, and fire one shot at a time, no more than two a
//     second from the whole wing. The lasers' locks gather on every drone near
//     the line to the one locked (`cone`, lasers.js).
//   The window — with the last drone of a wing down the gun is blind: the hood
//     opens, the gun can be hurt, and the lock goes to it. Blind, it fires at
//     where the mech was LOCO_BLIND seconds ago. LOCO_WINDOW seconds after the
//     last went down the klaxon sounds, the hood shuts and the next wing goes up.
//     The gun keeps the damage it has taken.
//   The vents — its answer to a mech that hides where the gun cannot reach, on
//     or beside the engine: a strip along one flank, or the length of its back,
//     is marked, and then scalded. Get off the engine, or across to its other side.
//   Its second phase — at half the gun's hit points, once the gun is between
//     shells, it uncouples: the tender and the cars drop back along the floor and
//     out through the wall, and the arena has no cover left. A wing leaves from
//     both flanks at once, half each side; the gun fires two lines a turn,
//     LOCO_TWICE apart, one led and one not, and rakes twice, the second time
//     aimed again and the other way round; the gun's rests and the vents' waits
//     are shorter. The wind-ups and the window are not. It leaves a repair on its
//     back.
// With the gun destroyed its magazine goes, and takes the engine with it: a
// wreck that lies on the line (leave), coming to a stop with the sand under it.
// Then the mech flies off by itself, up through the storm's lid (flown), and the
// stage is clear once it has gone.

import { CFG } from './config.js';
import { dropPickup, hurt, variant } from './sim.js';
import { beamLength, beamDistance, between, draw, lockOn } from './arena.js';
import { hullBetween, makeHull, meetsHull } from './body.js';
import { clearLine } from './lasers.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const TAU = Math.PI * 2;
const [HF, HR, HU] = CFG.LOCO_HULL;

// Threat above what the stage itself has: the gun grows with that.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);
// The second phase is quicker between attacks, not in them.
const quick = (loco) => (loco.phase === 2 ? CFG.LOCO_PHASE_REST : 1);

// A point of the hull's own in the arena: forward, to the right and up from its
// middle. And the other way: where a point of the arena is in the hull's terms.
export function onHull(h, [f, r, u], out = { s: 0, x: 0, y: 0 }) {
  out.s = h.s + h.hs * f - h.hx * r; out.x = h.x + h.hx * f + h.hs * r; out.y = h.y + u;
  return out;
}
function local(h, q, out) {
  const ds = q.s - h.s, dx = q.x - h.x;
  out[0] = ds * h.hs + dx * h.hx; out[1] = dx * h.hs - ds * h.hx; out[2] = q.y - h.y;
  return out;
}
const LOCAL = [0, 0, 0];

// Where the racks are along each flank, forward from the hull's middle: a
// wing's drones leave them one after another.
export const RACKS = [-54, -38, -22, -6, 42, 58];
export const RACK_UP = 3;

// Its hull, standing where it does in the arena a: at the middle, LOCO_AT on.
function hullIn(a) {
  const hull = makeHull(CFG.LOCO_HULL, CFG.LOCO_CUTS);
  hull.s = a.cs + CFG.LOCO_AT; hull.x = a.cx; hull.y = a.floorY + HU;
  hull.still = true;                        // it never moves: what is dropped on it stays there (sim.js)
  return hull;
}

// The engine as it stands before the fight, for drawing it from the path as the
// mech comes up on it, its train running on from the path's into the storm's:
// where spawn puts it, at full speed, its hood shut and its gun turned back
// along the train, as the fight begins. Nothing of the fight's.
export function standing(a) {
  const hull = hullIn(a), at = onHull(hull, CFG.LOCO_TURRET);
  return {
    kind: 'loco', hull, gun: { s: at.s, x: at.x, y: at.y, hp: 1, flash: 0, proof: true },
    state: 'intro', look: { s: -1, x: 0 }, pitch: 0, hood: 0, turn: [], vent: null, rake: null, sand: 1, blown: false,
  };
}

function spawn(sim, a) {
  const more = 1 + CFG.THREAT_BOSS_HP * over(sim), hull = hullIn(a);
  const at = onHull(hull, CFG.LOCO_TURRET), hp = Math.round(CFG.LOCO_GUN_HP * more);
  const gun = {
    id: sim.nextId++, type: 'gun', name: 'Main gun', hp, maxHp: hp, radius: CFG.LOCO_GUN_RADIUS,
    score: CFG.LOCO_GUN_SCORE, salvage: CFG.SALVAGE.engine, proof: true,
    s: at.s, x: at.x, y: at.y, ps: at.s, px: at.x, py: at.y, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
  };
  const loco = {
    id: sim.nextId++, type: 'boss', kind: 'loco', hp: 1, maxHp: 1, radius: HR, flash: 0,
    s: hull.s, x: hull.x, y: hull.y, ps: hull.s, px: hull.x, py: hull.y, vs: 0, vx: 0, vy: 0,
    wreck: true,              // destroyed, it lies on the line (arena.js)
    hull, gun, core: gun, parts: [gun], drones: [], cone: CFG.LOCO_CONE,
    seed: (Math.imul(sim.seed | 0, 0x27D4EB2F) + 7919) >>> 0,
    t: 0, phase: 1,
    // 'intro' | 'launch' (a wing leaving the racks) | 'shut' (drones up) | 'window' (the hood open)
    state: 'intro', stateT: CFG.LOCO_INTRO, hood: 0, opened: 0,
    wings: 0, queue: [], launchT: 0, round: 0, way: 1, bearing: 0, droneT: 0, droneN: 0,
    // The gun: which way it is turned (flat, and up from level), what it is
    // doing ('rest' | 'fire'), its lines this turn, and how many turns it has had.
    look: { s: -1, x: 0 }, pitch: 0, act: 'rest', actT: 1.2, turn: [], turns: 0, rake: null,
    trail: [],                // where the mech has been lately: what the blind gun fires at
    insideT: 0, vent: null, ventT: 0,
    shed: 0, shedV: 0, shedding: false,      // how far back the cars it has let go have dropped
    sand: 1, endT: 0, blown: false, stopped: false, away: false, gone: false,
  };
  sim.lines = [];
  sim.arenaObstacles = a.cover.slice();
  // The train runs on through the gate, and the mech comes in as it was, over
  // the cars or beside them. One just over the roof of a car in the drum, in
  // line with the train, too low to clear it, comes in standing on it; one
  // under its roof (as a practice begins, at the middle of the gate) is put out
  // to the side.
  const p = sim.player, R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, by = Math.max(...a.cover.map((c) => Math.max(Math.abs(c.x0 - a.cx), Math.abs(c.x1 - a.cx)))) + 6;
  const roof = Math.max(-Infinity, ...a.cover.filter((c) => p.x > c.x0 - R && p.x < c.x1 + R).map((c) => c.y1));
  if (p.y < roof) p.x = a.cx + (p.x < a.cx ? -by : by);
  else if (p.y < roof + STAND) p.y = roof + STAND;
  return loco;
}

// --- The gun's reach ------------------------------------------------------------------

// Can the gun be brought to bear on q? Not near its own turret, unless well over
// it, nor past its own bulk.
export function gunBears(loco, q) {
  const g = loco.gun;
  if (Math.hypot(q.s - g.s, q.x - g.x) < CFG.LOCO_GUN_NEAR && q.y < g.y + CFG.LOCO_GUN_OVER) return false;
  return !hullBetween(loco.hull, g, q);
}

// Which of the vents' strips a point is in, if any: 0 the length of the back,
// 1 or -1 along the right or the left flank.
export function stripOf(loco, q) {
  const [f, r, u] = local(loco.hull, q, LOCAL), reach = CFG.LOCO_VENT_REACH;
  if (Math.abs(f) > HF + 1) return null;
  if (Math.abs(r) <= HR + 0.5 && u >= HU - 1 && u <= HU + reach) return 0;
  if (Math.abs(r) >= HR - 0.5 && Math.abs(r) <= HR + reach && u <= HU + 2) return Math.sign(r);
  return null;
}
export const inStrip = (loco, side, q) => stripOf(loco, q) === side;

// --- The gun's lines and its shells ------------------------------------------------

// The line from the muzzle that way, to a little past what it is aimed at, or
// as far as something stops it first: cover, the engine itself, the sand, the
// storm's lid or its wall. The gun turns with it.
function lay(sim, loco, line, ds, dx, dy) {
  reachOf(sim, loco, line, ds, dx, dy, Math.hypot(ds, dx, dy) - CFG.LOCO_BARREL + CFG.LOCO_PAST);
  loco.look.s = line.ds / Math.hypot(line.ds, line.dx); loco.look.x = line.dx / Math.hypot(line.ds, line.dx);
  loco.pitch = Math.asin(clamp(line.dy, -1, 1));
}
// The same, out to `far` from the muzzle; the gun is not turned.
function reachOf(sim, loco, line, ds, dx, dy, far) {
  const a = sim.stage.arena, g = loco.gun;
  // It can be turned only so far down.
  const flat = Math.hypot(ds, dx) || 1e-6;
  dy = Math.max(dy, -flat * Math.tan(CFG.LOCO_GUN_DOWN));
  const d = Math.hypot(ds, dx, dy) || 1;
  line.ds = ds / d; line.dx = dx / d; line.dy = dy / d;
  line.s = g.s + line.ds * CFG.LOCO_BARREL; line.x = g.x + line.dx * CFG.LOCO_BARREL; line.y = g.y + line.dy * CFG.LOCO_BARREL;
  let len = Math.max(CFG.LOCO_PAST, far);
  if (line.dy < -1e-6) len = Math.min(len, (a.floorY - line.y) / line.dy);
  if (line.dy > 1e-6) len = Math.min(len, (a.topY - line.y) / line.dy);
  const ws = line.s - a.cs, wx = line.x - a.cx, f2 = line.ds * line.ds + line.dx * line.dx;
  if (f2 > 1e-9) {
    const b = ws * line.ds + wx * line.dx, c = ws * ws + wx * wx - a.radius * a.radius;
    len = Math.min(len, (-b + Math.sqrt(Math.max(0, b * b - f2 * c))) / f2);
  }
  len = beamLength(sim.arenaObstacles, line, Math.max(0, len));
  const k = meetsHull(loco.hull, line.s, line.x, line.y, line.s + line.ds * len, line.x + line.dx * len, line.y + line.dy * len);
  line.len = Math.max(0, k >= 0 ? len * k : len);
}

// Where the mech was `ago` seconds back, as near as the trail has it.
function was(loco, t) {
  let q = loco.trail[0];
  for (const e of loco.trail) { if (e.t > t) break; q = e; }
  return q;
}

// A line follows its mark: the mech, led for the time the shell will take to get
// there if this one is led; or, blind, where the mech was a moment ago. While
// that is inside the gun's reach the line is held where it was.
const AT = { s: 0, x: 0, y: 0 };
function aim(sim, loco, L, first) {
  const p = sim.player, g = loco.gun;
  if (loco.state === 'window') Object.assign(AT, was(loco, sim.t - CFG.LOCO_BLIND));
  else {
    const left = Math.max(0, CFG.LOCO_AIM - L.t) + CFG.LOCO_LOCK, k = L.led ? 1 : 0;
    let t = left + Math.hypot(p.s - g.s, p.x - g.x, p.y - g.y) / CFG.LOCO_SHELL_SPEED;
    t = left + Math.hypot(p.s + p.vs * t * k - g.s, p.x + p.vx * t * k - g.x, p.y + p.vy * t * k - g.y) / CFG.LOCO_SHELL_SPEED;
    AT.s = p.s + p.vs * t * k; AT.x = p.x + p.vx * t * k; AT.y = p.y + p.vy * t * k;
  }
  if (!first && !gunBears(loco, AT)) return;
  lay(sim, loco, L.line, AT.s - g.s, AT.x - g.x, AT.y - g.y);
}

function fire(sim, loco, L) {
  const line = L.line, v = CFG.LOCO_SHELL_SPEED, fuse = line.len / v;
  const sh = {
    s: line.s, x: line.x, y: line.y, ps: line.s, px: line.x, py: line.y, vs: line.ds * v, vx: line.dx * v, vy: line.dy * v,
    kind: 'shell', bursts: true, radius: CFG.LOCO_SHELL_RADIUS, fuse, life: fuse + 0.5,
    end: { s: line.s + line.ds * line.len, x: line.x + line.dx * line.len, y: line.y + line.dy * line.len },
  };
  sim.eShots.push(sh);
  line.state = 'shell'; line.shell = sh; line.t = 0;
  L.done = true;
  sim.events.push({ type: 'gunfire', s: line.s, x: line.x, y: line.y, ds: line.ds, dx: line.dx, dy: line.dy, len: line.len });
}

function stepGun(sim, loco, dt) {
  const p = sim.player;
  if (loco.state === 'intro') { face(loco, p, dt); return; }
  loco.actT -= dt;
  if (loco.act === 'rake') { stepRake(sim, loco, dt); return; }
  if (loco.act === 'rest') {
    face(loco, p, dt);
    if (loco.actT > 0) return;
    if (!gunBears(loco, p)) { loco.actT = 0.25; return; }      // inside its reach: it waits
    const led = loco.turns++ % 2 === 0;
    // Every so often a turn is a rake, each the other way round from the last.
    if (loco.turns % CFG.LOCO_RAKE_EVERY === 0) { startRake(sim, loco, 1, (loco.turns / CFG.LOCO_RAKE_EVERY) % 2 ? 1 : -1); return; }
    loco.act = 'fire';
    loco.turn = (loco.phase === 2 ? [0, CFG.LOCO_TWICE] : [0]).map((wait, i) => ({ wait, t: 0, led: i ? !led : led, line: null, done: false }));
    return;
  }
  for (const L of loco.turn) {
    if (L.done) continue;
    if (L.wait > 0) { L.wait -= dt; if (L.wait > 0) continue; }
    if (!L.line) {
      L.line = { gun: true, s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0, len: 0, state: 'aim', t: 0 };
      sim.lines.push(L.line);
      aim(sim, loco, L, true);
      sim.events.push({ type: 'gunaim', s: L.line.s, x: L.line.x, y: L.line.y, blind: loco.state === 'window' });
    }
    L.t += dt;
    L.line.t = Math.max(0, CFG.LOCO_AIM + CFG.LOCO_LOCK - L.t);      // until it fires
    if (L.t < CFG.LOCO_AIM) aim(sim, loco, L, false);
    else if (L.line.state === 'aim') { L.line.state = 'lock'; sim.events.push({ type: 'gunlock' }); }
    if (L.t >= CFG.LOCO_AIM + CFG.LOCO_LOCK) fire(sim, loco, L);
  }
  if (loco.turn.every((L) => L.done)) {
    loco.act = 'rest';
    loco.turn = [];
    loco.actT = between(loco, CFG.LOCO_GUN_REST) * sim.pace * quick(loco);
  }
}

// --- The rake ------------------------------------------------------------------------
// In place of a shell, every LOCO_RAKE_EVERY turns: a stream of fire from the
// muzzle, swung all the way round once, at the slope that takes it through the
// mech (blind, through where the mech was a moment ago). For LOCO_RAKE_AIM its
// sheet, the cone the stream will sweep, follows the mech's height as the
// turret swings round to where it starts, LOCO_RAKE_FROM behind the mech the
// way it will turn; then the sheet stands, marked, for LOCO_RAKE_LOCK; then
// the stream comes round, at LOCO_RAKE_TURN, and costs a mech it passes
// through. Going round does not get out of it: climbing or diving off the sheet
// does, or a car or the engine's own bulk between, which the stream stops on.
// In the second phase it comes round twice, the second time aimed again and
// the other way round.
const bearing = (g, q) => Math.atan2(q.x - g.x, q.s - g.s);
const wrap = (a) => a - TAU * Math.round(a / TAU);

function startRake(sim, loco, pass, way) {
  const g = loco.gun;
  loco.act = 'rake';
  loco.rake = { state: 'aim', t: 0, pass, way, pitch: loco.pitch, from: bearing(g, sim.player), at: 0, left: TAU, hit: false, line: { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0, len: 0 } };
  sim.events.push({ type: 'rakeaim', s: g.s, x: g.x, y: g.y, blind: loco.state === 'window' });
}

// What it rakes at: the mech, or blind, where the mech was a moment ago.
const rakeMark = (sim, loco) => (loco.state === 'window' ? was(loco, sim.t - CFG.LOCO_BLIND) : sim.player);

// The stream's line at a bearing, at the rake's slope, out to whatever stops it.
function streamAt(sim, loco, r, at, line) {
  const c = Math.cos(r.pitch);
  reachOf(sim, loco, line, c * Math.cos(at), c * Math.sin(at), Math.sin(r.pitch), 2 * sim.stage.arena.radius);
  return line;
}

// Where q is against the rake's sheet, at q's own bearing: how far over it (under
// it, less than nothing), and whether the stream gets that far before something
// stops it.
const ACROSS = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0, len: 0 };
export function offRake(sim, loco, q) {
  const r = loco.rake, line = streamAt(sim, loco, r, bearing(loco.gun, q), ACROSS);
  const ws = q.s - line.s, wx = q.x - line.x, wy = q.y - line.y, along = ws * line.ds + wx * line.dx + wy * line.dy;
  const flat = Math.hypot(line.ds, line.dx) || 1;
  // Up off the sheet, square to it: (-dy along the flat, and its flat length up).
  const off = -(ws * line.ds + wx * line.dx) / flat * line.dy + wy * flat;
  return { off, reaches: along > 0 && along < line.len + CFG.PLAYER_HIT };
}
export const RAKE_CLEAR = CFG.LOCO_RAKE_RADIUS + CFG.PLAYER_HIT;

// Seconds until the stream comes round to q, or 0 once it is past.
export function rakeDue(loco, q) {
  const r = loco.rake, start = r.state === 'fire' ? r.at : r.from;
  const ahead = ((r.way * (bearing(loco.gun, q) - start)) % TAU + TAU) % TAU;
  if (r.state === 'fire' && ahead > r.left) return 0;
  const wait = r.state === 'aim' ? CFG.LOCO_RAKE_AIM - r.t + CFG.LOCO_RAKE_LOCK : r.state === 'lock' ? CFG.LOCO_RAKE_LOCK - r.t : 0;
  return Math.max(0, wait) + ahead / CFG.LOCO_RAKE_TURN;
}

// The turret swings round to a bearing, quickly, and the barrel to a slope.
function swing(loco, toward, pitch, dt) {
  const now = Math.atan2(loco.look.x, loco.look.s), most = 5 * dt, a = now + clamp(wrap(toward - now), -most, most);
  loco.look.s = Math.cos(a); loco.look.x = Math.sin(a);
  loco.pitch += (pitch - loco.pitch) * ease(8, dt);
}

function stepRake(sim, loco, dt) {
  const r = loco.rake, g = loco.gun, p = sim.player;
  r.t += dt;
  if (r.state !== 'fire') {
    if (r.state === 'aim') {
      const q = rakeMark(sim, loco), d = Math.hypot(q.s - g.s, q.x - g.x);
      r.pitch = clamp(Math.atan2(q.y - g.y, Math.max(d, 1)), -CFG.LOCO_GUN_DOWN, 1.2);
      r.from = bearing(g, q) - r.way * CFG.LOCO_RAKE_FROM;
    }
    swing(loco, r.from, r.pitch, dt);
    if (r.state === 'aim' && r.t >= CFG.LOCO_RAKE_AIM) { r.state = 'lock'; r.t = 0; sim.events.push({ type: 'rakelock' }); }
    else if (r.state === 'lock' && r.t >= CFG.LOCO_RAKE_LOCK) {
      r.state = 'fire'; r.t = 0; r.at = r.from; r.left = TAU; r.hit = false;
      streamAt(sim, loco, r, r.at, r.line);
      sim.events.push({ type: 'rake', s: r.line.s, x: r.line.x, y: r.line.y, way: r.way });
    }
    return;
  }
  // The stream swings round, all the way once, and costs the mech as it passes
  // through it, once.
  const turn = Math.min(r.left, CFG.LOCO_RAKE_TURN * dt), from = r.at;
  r.at += r.way * turn; r.left -= turn;
  streamAt(sim, loco, r, r.at, r.line);
  loco.look.s = Math.cos(r.at); loco.look.x = Math.sin(r.at); loco.pitch = r.pitch;
  const m = bearing(g, p), d0 = wrap(m - from), d1 = wrap(m - r.at);
  if (!r.hit && p.inv <= 0 && sim.state === 'play' && d0 * d1 <= 0 && Math.abs(d0) + Math.abs(d1) < 1) {
    const q = offRake(sim, loco, p);
    if (q.reaches && Math.abs(q.off) < RAKE_CLEAR) { r.hit = true; hurt(sim, CFG.LOCO_RAKE_DAMAGE, 'rake'); }
  }
  if (r.left > 0) return;
  sim.events.push({ type: 'rakeend' });
  if (loco.phase === 2 && r.pass === 1) { startRake(sim, loco, 2, -r.way); return; }
  loco.rake = null;
  loco.act = 'rest';
  loco.actT = between(loco, CFG.LOCO_GUN_REST) * sim.pace * quick(loco);
}

// Between lines the turret comes round after the mech.
function face(loco, p, dt) {
  const g = loco.gun, ds = p.s - g.s, dx = p.x - g.x, d = Math.hypot(ds, dx);
  if (d < 1) return;
  const k = ease(3, dt);
  loco.look.s += (ds / d - loco.look.s) * k; loco.look.x += (dx / d - loco.look.x) * k;
  const l = Math.hypot(loco.look.s, loco.look.x) || 1;
  loco.look.s /= l; loco.look.x /= l;
  loco.pitch += (clamp(Math.atan2(p.y - g.y, d), -CFG.LOCO_GUN_DOWN, 1.2) - loco.pitch) * k;
}

// A shell goes on to the end of its line and bursts there, into a flat ring a
// little over whatever it met. Its line goes with it.
function stepShells(sim, loco, dt) {
  const a = sim.stage.arena;
  for (let i = sim.eShots.length - 1; i >= 0; i--) {
    const sh = sim.eShots[i];
    if (sh.kind !== 'shell') continue;
    sh.fuse -= dt;
    if (sh.fuse > 0) continue;
    sim.eShots.splice(i, 1);
    const back = Math.min(0.3, Math.hypot(sh.end.s - sh.ps, sh.end.x - sh.px, sh.end.y - sh.py)), l = Math.hypot(sh.vs, sh.vx, sh.vy) || 1;
    const s = sh.end.s - sh.vs / l * back, x = sh.end.x - sh.vx / l * back, y = Math.max(a.floorY + 2.4, sh.end.y - sh.vy / l * back);
    const n = CFG.LOCO_RING, turn = draw(loco) * TAU;
    for (let k = 0; k < n; k++) {
      const q = turn + (k / n) * TAU;
      sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: Math.cos(q) * CFG.LOCO_RING_SPEED, vx: Math.sin(q) * CFG.LOCO_RING_SPEED, vy: 0, life: CFG.LOCO_RING_LIFE });
    }
    sim.events.push({ type: 'shellburst', s, x, y, sand: y <= a.floorY + 2.5 });
  }
  for (let i = sim.lines.length - 1; i >= 0; i--) {
    const L = sim.lines[i];
    if (L.state === 'shell') { L.t += dt; if (!sim.eShots.includes(L.shell)) sim.lines.splice(i, 1); }
  }
}

// --- The wings, the hood and the window ---------------------------------------------

// The klaxon: the hood shuts, and a wing goes up from the racks on the flank
// the mech is on, or in the second phase from both, half each side.
function launchWing(sim, loco) {
  const p = sim.player, h = loco.hull, n = CFG.LOCO_WINGS[Math.min(loco.wings, CFG.LOCO_WINGS.length - 1)];
  const r = (p.x - h.x) * h.hs - (p.s - h.s) * h.hx, side = r >= 0 ? 1 : -1, both = loco.phase === 2;
  loco.wings++;
  loco.state = 'launch';
  loco.launchT = 0;
  loco.way = loco.wings % 2 ? 1 : -1;
  // The wing takes station from the side it came out of: its bearing from the mech.
  const from = onHull(h, [0, side * (HR + 40), 0]);
  loco.bearing = Math.atan2(from.x - p.x, from.s - p.s);
  loco.round = 0;
  loco.gun.proof = true;
  loco.queue = Array.from({ length: n }, (_, k) => {
    const flank = both ? (k % 2 ? -side : side) : side, j = both ? k >> 1 : k;
    return { k, n, side: flank, rack: RACKS[j % RACKS.length], at: (k / n) * CFG.LOCO_LAUNCH };
  });
  sim.events.push({ type: 'klaxon', n, both, s: h.s, x: h.x, y: h.y + HU, first: loco.wings === 1 });
}

// One leaves its rack, out from the flank and up.
function loose(sim, loco, q) {
  const h = loco.hull, at = onHull(h, [q.rack, q.side * (HR + 0.8), RACK_UP]);
  const rs = -h.hx * q.side, rx = h.hs * q.side;           // out from that flank
  const e = {
    id: sim.nextId++, type: 'flyer', wing: true, name: `Drone ${q.k + 1}`, hp: CFG.LOCO_DRONE_HP, radius: CFG.FLYER_RADIUS,
    score: CFG.KILL_SCORE, salvage: CFG.SALVAGE.flyer, pace: sim.pace,
    s: at.s, x: at.x, y: at.y, ps: at.s, px: at.x, py: at.y, vs: rs * 34, vx: rx * 34, vy: 16, flash: 0, fireCd: 0,
    bs: rs * 34, bx: rx * 34, by: 16,          // how it is flying, before its weave
    slot: q.k, of: q.n, side: q.side, state: 'out', t: 0,
    keep: CFG.LOCO_DRONE_RANGE[0] + (CFG.LOCO_DRONE_RANGE[1] - CFG.LOCO_DRONE_RANGE[0]) * draw(loco), lift: draw(loco), ph: draw(loco) * TAU,
  };
  variant(sim, e);
  e.maxHp = e.hp;
  sim.enemies.push(e);
  loco.drones.push(e);
  loco.parts.push(e);
  sim.events.push({ type: 'droneout', s: e.s, x: e.x, y: e.y, side: q.side });
  if (!sim.target || sim.target === loco.gun) lockOn(sim, nearestDrone(sim, loco));
}

function nearestDrone(sim, loco) {
  const p = sim.player;
  let best = null, least = Infinity;
  for (const e of loco.drones) {
    const d = Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y);
    if (d < least && e.hp > 0 && sim.enemies.includes(e)) { least = d; best = e; }
  }
  return best;
}

function openWindow(sim, loco) {
  loco.state = 'window';
  loco.stateT = CFG.LOCO_WINDOW;
  loco.opened++;
  sim.events.push({ type: 'hoodopen', s: loco.gun.s, x: loco.gun.x, y: loco.gun.y, first: loco.opened === 1 });
  lockOn(sim, loco.gun);
}

function stepWing(sim, loco, dt) {
  // Those shot down are gone from the wing.
  if (loco.drones.some((e) => !sim.enemies.includes(e))) {
    loco.drones = loco.drones.filter((e) => sim.enemies.includes(e));
    loco.parts = [loco.gun, ...loco.drones];
  }
  loco.stateT -= dt;
  if (loco.state === 'intro') { if (loco.stateT <= 0) launchWing(sim, loco); }
  else if (loco.state === 'launch') {
    loco.launchT += dt;
    while (loco.queue.length && loco.queue[0].at <= loco.launchT) loose(sim, loco, loco.queue.shift());
    if (!loco.queue.length) {
      loco.state = 'shut';
      if (sim.target === loco.gun && loco.drones.length) lockOn(sim, nearestDrone(sim, loco));
    }
  } else if (loco.state === 'shut') { if (!loco.drones.length) openWindow(sim, loco); }
  else if (loco.state === 'window' && loco.stateT <= 0) launchWing(sim, loco);
  // The hood: open in a window, and only then can the gun be hurt.
  const open = loco.state === 'window';
  loco.hood = clamp(loco.hood + (open ? dt : -dt) / CFG.LOCO_HOOD, 0, 1);
  if (open && loco.hood >= 1 && loco.gun.proof) { loco.gun.proof = false; sim.events.push({ type: 'gunbare', s: loco.gun.s, x: loco.gun.x, y: loco.gun.y }); }
  if (!open) loco.gun.proof = true;
}

// The drones: each takes station round the mech, where its wing has it, and
// they fire one at a time, each in turn that can see the mech.
function stepDrones(sim, loco, dt) {
  const p = sim.player, a = sim.stage.arena, h = loco.hull;
  loco.round += loco.way * CFG.LOCO_DRONE_ROUND * dt;
  const lo = a.floorY + CFG.LOCO_DRONE_HIGH, hi = a.topY - 6, most = a.radius - 8;
  for (const e of loco.drones) {
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    if (e.state === 'out') {
      // Out of the rack: on as it was launched, slowing and climbing.
      e.bs *= 1 - ease(1.6, dt); e.bx *= 1 - ease(1.6, dt); e.by += (18 - e.by) * ease(2, dt);
      if (e.t > 0.8) e.state = 'fly';
    } else {
      // Spread across the side it came from; in the second phase, in two halves
      // either side of the mech.
      const two = loco.phase === 2, n = two ? Math.ceil(e.of / 2) : e.of, k = two ? e.slot >> 1 : e.slot;
      const turn = loco.bearing + loco.round + (two && e.slot % 2 ? Math.PI : 0) + (k - (n - 1) / 2) * (two ? 0.5 : 0.42);
      let ts = p.s + Math.cos(turn) * e.keep, tx = p.x + Math.sin(turn) * e.keep;
      const cs = ts - a.cs, cx = tx - a.cx, cd = Math.hypot(cs, cx);
      if (cd > most) { ts = a.cs + cs / cd * most; tx = a.cx + cx / cd * most; }
      const ty = clamp(p.y + 5 + 9 * e.lift + 3 * Math.sin(e.t * 0.9 + e.ph), lo, hi);
      let ws = (ts - e.s) * 1.5, wx = (tx - e.x) * 1.5, wy = (ty - e.y) * 1.5;
      const wl = Math.hypot(ws, wx, wy), top = CFG.LOCO_DRONE_SPEED;
      if (wl > top) { ws *= top / wl; wx *= top / wl; wy *= top / wl; }
      const k2 = ease(2.6, dt);
      e.bs += (ws - e.bs) * k2; e.bx += (wx - e.bx) * k2; e.by += (wy - e.by) * k2;
    }
    // On its way it weaves, across the line to the mech and up and down, so it is
    // not shot down as easily as one that flies smooth.
    const [A, w] = CFG.LOCO_DRONE_WEAVE, on = e.state === 'fly' ? Math.min(1, e.t - 0.8) : 0;
    const ls = p.s - e.s, lx = p.x - e.x, ll = Math.hypot(ls, lx) || 1, side = A * w * on * Math.cos(w * e.t + e.ph), up = 0.5 * A * w * on * Math.cos(0.7 * w * e.t + 2 * e.ph);
    e.vs = e.bs - lx / ll * side; e.vx = e.bx + ls / ll * side; e.vy = e.by + up;
    e.s += e.vs * dt; e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.state === 'fly' && e.y < lo) { e.y = lo; if (e.by < 0) e.by = 0; }
    e.y = Math.min(e.y, hi);
  }
  // One shot at a time, across the whole wing.
  loco.droneT -= dt;
  if (loco.droneT > 0 || !loco.drones.length) return;
  const n = loco.drones.length;
  for (let i = 0; i < n; i++) {
    const e = loco.drones[(loco.droneN + i) % n];
    if (e.state !== 'fly' || Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y) > 90 || hullBetween(h, e, p) || !clearLine(sim.arenaObstacles, e, p)) continue;
    loco.droneN = (loco.droneN + i + 1) % n;
    droneFire(sim, e);
    loco.droneT = CFG.LOCO_DRONE_EVERY * e.pace;
    return;
  }
  loco.droneT = 0.15;
}

function droneFire(sim, e) {
  const p = sim.player, v = CFG.LOCO_DRONE_SHOT, lead = e.lead ?? 0.5;
  let t = Math.hypot(p.s - e.s, p.x - e.x, p.y - e.y) / v;
  t = Math.hypot(p.s + p.vs * t * lead - e.s, p.x + p.vx * t * lead - e.x, p.y + p.vy * t * lead - e.y) / v;
  const ds = p.s + p.vs * t * lead - e.s, dx = p.x + p.vx * t * lead - e.x, dy = p.y + p.vy * t * lead - e.y, d = Math.hypot(ds, dx, dy) || 1;
  sim.eShots.push({ s: e.s, x: e.x, y: e.y, ps: e.s, px: e.x, py: e.y, vs: ds / d * v, vx: dx / d * v, vy: dy / d * v, life: 3 });
  sim.events.push({ type: 'efire', s: e.s, x: e.x, y: e.y });
}

// --- The vents -----------------------------------------------------------------------------
function stepVents(sim, loco, dt) {
  const p = sim.player;
  loco.ventT = Math.max(0, loco.ventT - dt);
  const strip = loco.state !== 'intro' && !gunBears(loco, p) ? stripOf(loco, p) : null;
  loco.insideT = strip !== null ? loco.insideT + dt : 0;
  const v = loco.vent;
  if (!v) {
    if (strip !== null && loco.insideT >= CFG.LOCO_VENT_AFTER && loco.ventT <= 0) {
      loco.vent = { side: strip, t: CFG.LOCO_VENT_WARN, state: 'mark', k: 0, hit: false };
      sim.events.push({ type: 'ventmark', side: strip, s: loco.hull.s, x: loco.hull.x, y: loco.hull.y });
    }
    return;
  }
  v.t -= dt;
  if (v.state === 'mark') {
    v.k = clamp(1 - v.t / CFG.LOCO_VENT_WARN, 0, 1);
    if (v.t <= 0) { v.state = 'scald'; v.t = CFG.LOCO_VENT_TIME; sim.events.push({ type: 'vent', side: v.side, s: loco.hull.s, x: loco.hull.x, y: loco.hull.y }); }
    return;
  }
  if (!v.hit && p.inv <= 0 && sim.state === 'play' && inStrip(loco, v.side, p)) { v.hit = true; hurt(sim, CFG.LOCO_VENT_DAMAGE, 'vent'); }
  if (v.t > 0) return;
  loco.vent = null;
  loco.insideT = 0;
  loco.ventT = CFG.LOCO_VENT_EVERY * sim.pace * quick(loco);
}

// --- The second phase: it sheds its train ---------------------------------------------
function uncouple(sim, loco) {
  const h = loco.hull, at = onHull(h, [-HF + 18, 0, HU + 2]);
  loco.phase = 2;
  loco.shedding = true;
  dropPickup(sim, 'repair', at.s, at.x, at.y, 0);
  const c = onHull(h, [-HF - 3, 0, -HU + 6]);
  sim.events.push({ type: 'uncouple', s: c.s, x: c.x, y: c.y });
}

function stepShed(sim, loco, dt) {
  if (!loco.shedding) return;
  const p = sim.player, a = sim.stage.arena, R = CFG.PLAYER_RADIUS;
  loco.shedV = Math.min(CFG.LOCO_SHED_SPEED, loco.shedV + CFG.LOCO_SHED_ACCEL * dt);
  const go = loco.shedV * dt;
  loco.shed += go;
  // What the mech is standing on takes it along.
  const under = p.grounded && sim.arenaObstacles.find((o) => o.car !== undefined && Math.abs(p.groundY - o.y1) < 1e-6
    && p.s > o.s0 - R && p.s < o.s1 + R && p.x > o.x0 - R && p.x < o.x1 + R);
  if (under) p.s -= go;
  // A new list each step, not the old boxes moved: what is worked out from a list is kept with it (arena.js, reachLength).
  sim.arenaObstacles = sim.arenaObstacles
    .map((o) => (o.car === undefined ? o : { ...o, s0: o.s0 - go, s1: o.s1 - go }))
    .filter((o) => o.car === undefined || o.s1 > a.cs - a.radius - 2);
  if (loco.shed > a.radius * 3) loco.shedding = false;
}

// --- The fight ---------------------------------------------------------------------------
function step(sim, loco, dt) {
  const p = sim.player, g = loco.gun;
  loco.t += dt;
  loco.trail.push({ t: sim.t, s: p.s, x: p.x, y: p.y });
  while (loco.trail.length > 2 && loco.trail[1].t < sim.t - CFG.LOCO_BLIND - 0.3) loco.trail.shift();
  g.ps = g.s; g.px = g.x; g.py = g.y;
  g.flash = Math.max(0, g.flash - dt);
  stepWing(sim, loco, dt);
  stepDrones(sim, loco, dt);
  stepGun(sim, loco, dt);
  stepShells(sim, loco, dt);
  stepVents(sim, loco, dt);
  if (loco.phase === 1 && g.hp <= g.maxHp / 2 && loco.act === 'rest') uncouple(sim, loco);
  stepShed(sim, loco, dt);
}

// What the lock can be on: the gun, and every drone that is up.
const lockable = (sim, loco) => [loco.gun, ...loco.drones].filter((e) => sim.enemies.includes(e));
// The part it was on has gone: the nearest drone, and with none up, the gun.
const relock = (sim, loco) => nearestDrone(sim, loco) || (sim.enemies.includes(loco.gun) ? loco.gun : null);

// Destroyed: its magazine goes, and takes the engine with it. The wreck runs on,
// burning, and comes to a stop on the line with the sand under it; then the mech
// flies off, and the stage is clear once it has gone.
function leave(sim, loco, dt) {
  const a = sim.stage.arena;
  loco.rake = null;
  loco.t += dt;
  loco.endT += dt;
  stepShed(sim, loco, dt);
  if (!loco.blown && loco.endT >= CFG.LOCO_BLOW) {
    loco.blown = true;
    sim.events.push({ type: 'enginegoes', s: loco.hull.s, x: loco.hull.x, y: loco.hull.y + HU });
  }
  if (loco.blown) loco.sand = Math.max(0, loco.sand - dt / CFG.LOCO_STOP);
  if (loco.sand <= 0 && !loco.stopped) { loco.stopped = true; loco.away = true; sim.events.push({ type: 'flyoff', s: sim.player.s, x: sim.player.x, y: sim.player.y }); }
  if (loco.away && !loco.gone && sim.player.y > a.topY + CFG.LOCO_AWAY) { loco.gone = true; sim.events.push({ type: 'outofstorm' }); }
  if (!loco.gone) sim.clearT = Math.max(sim.clearT, 0.6);
}

// Once the wreck has stopped the mech is no longer the player's: it turns its
// back on the wreck and climbs out through the storm's lid.
function flown(sim, loco) {
  if (!loco.away) return null;
  const p = sim.player, h = loco.hull, ds = p.s - h.s, dx = p.x - h.x, d = Math.hypot(ds, dx);
  if (d > 1) { p.face.s += (ds / d - p.face.s) * 0.08; p.face.x += (dx / d - p.face.x) * 0.08; const l = Math.hypot(p.face.s, p.face.x) || 1; p.face.s /= l; p.face.x /= l; }
  return { throttle: 0.45, x: 0, y: 1 };
}

export const loco = { spawn, step, leave, lockable, relock, flown };

// What the HUD's box says of the engine's dangers, most pressing first, or null:
// { what: 'vent' (the strip the mech is in is marked, or scalding) | 'rake'
// (its sheet marked, and the stream not yet past the mech) | 'gun' (a line
// locked) | 'wing' (the klaxon: the hood is shutting) | 'aim' (a line
// following it), t: seconds until it comes, safe: clear of it }.
export const SHELL_CLEAR = CFG.LOCO_SHELL_RADIUS + CFG.PLAYER_HIT + 1;
export function locoWarning(sim) {
  const p = sim.player, b = sim.boss;
  if (!b || b.kind !== 'loco') return null;
  const v = b.vent;
  if (v && inStrip(b, v.side, p)) return { what: 'vent', t: v.state === 'mark' ? v.t : 0, safe: false };
  const r = b.rake, due = r && rakeDue(b, p);
  if (r && (r.state !== 'fire' || due > 0)) { const q = offRake(sim, b, p); return { what: 'rake', t: due, safe: !q.reaches || Math.abs(q.off) >= RAKE_CLEAR + 1 }; }
  const locked = sim.lines.filter((L) => L.gun && L.state === 'lock');
  if (locked.length) return { what: 'gun', t: Math.min(...locked.map((L) => L.t)), safe: !locked.some((L) => beamDistance(L, p) < SHELL_CLEAR) };
  if (b.state === 'launch') return { what: 'wing', t: 0, safe: false };
  const aiming = sim.lines.filter((L) => L.gun && L.state === 'aim');
  if (aiming.length) return { what: 'aim', t: Math.min(...aiming.map((L) => L.t)), safe: !aiming.some((L) => beamDistance(L, p) < SHELL_CLEAR) };
  return null;
}
