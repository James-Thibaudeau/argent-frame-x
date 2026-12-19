// arena.js — the boss fight: an open arena where nothing scrolls and the mech
// moves freely in every direction. Past the gate the path is dead straight, so
// path coordinates are plain x, y, z here: s is "north", x is "east", y is up.
// Shots, hits and obstacles are the same code as the scrolling stage (sim.js);
// this file owns arena movement and the run of the fight. No three.js.
//
// Which boss is fought is the arena's to say (`boss` in its definition in
// stage.js). Each boss is a file of its own, listed in BOSSES: `spawn(sim,
// arena)` makes it as it enters, and `step(sim, boss, dt)` moves it and works
// its attacks. One that is not destroyed when it is beaten (it is marked
// `leaves`) also has `leave(sim, boss, dt)`, which is stepped while it goes;
// so has one that is destroyed but too big to vanish (`wreck`).
// A boss is an enemy like any other (type 'boss', with `kind` naming which),
// so shots, lasers and the blade need to know nothing more.
//
// One made of parts is not itself a target. It has `parts`, each an enemy
// with hit points of its own, and it decides for itself when it is beaten.
// The mech is locked on one part at a time (sim.target): the nearest to begin
// with, then whichever the lock control moves it to, and when that part is
// destroyed the nearest of those left. One with a `core` is beaten when that
// is destroyed, and the lock comes back to it. It may also have a `hull`, which
// is solid and turns shots aside (body.js).
//
// A boss may also say where the lock goes when the part it was on has gone
// (`relock`: the engine's, to the nearest drone, and only then to its gun),
// and fly the mech itself once the fight is over (`flown`: what it asks for,
// as input does, or nothing yet).
//
// The mech hovers where it is left. Fly down onto the floor, or onto a piece
// of cover, and it lands and runs; climb and it takes off again. With its
// power out (power.js) it cannot hover: it falls, and runs, until that is back,
// and the climb control is a jump. A floor of sand going by (the storm's,
// `sand`) is not ground: it holds a little over it, and lands only on what
// stands there.

import { CFG } from './config.js';
import { footfalls, gapHalfWidth, movePlayerShots, moveEnemyShots, reapEnemies, trigger, stepPickups, stepShield } from './sim.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';
import { warden } from './warden.js';
import { rival } from './rival.js';
import { walker } from './walker.js';
import { hall } from './hall.js';
import { loco } from './loco.js';
import { battlecar } from './battlecar.js';
import { crab } from './crab.js';
import { door } from './door.js';
import { keep, leaveArena, placeOf, stepFire } from './escape.js';
import { hullOf, pushFromHull, pushFromLimbs } from './body.js';
import { drop, jump, run, stepPower } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The bosses, by the name an arena's definition gives (or a stage's, for one
// fought on the path: the battle car and the hangar door, held.js).
export const BOSSES = { warden, rival, walker, hall, loco, battlecar, crab, door };

// A boss's own run of random numbers (`seed`), begun from the simulation's, so
// that a fight is the same every time whatever else has drawn numbers before it.
export function draw(boss) {
  boss.seed = (Math.imul(boss.seed, 1664525) + 1013904223) >>> 0;
  return boss.seed / 4294967296;
}
export const between = (boss, [least, most]) => least + (most - least) * draw(boss);

// The mech flies through the gate: the scroll speed becomes its own velocity,
// and the boss makes its entrance. If the gate is one of the stage's places
// (the core's, on stage 6), what the mech has is kept there.
export function enterArena(sim) {
  const p = sim.player, a = sim.stage.arena;
  sim.mode = 'arena';
  sim.enemies.length = 0;
  sim.pickups.length = 0;
  sim.door = null;
  sim.exit = null;
  sim.arenaObstacles = a.cover;
  const place = placeOf(sim.stage, a, 'gate');
  if (place >= 0) sim.kept = keep(sim, place);
  p.vs = p.speed;
  p.mult = 1;
  p.boosting = false;
  p.dashT = 0;
  p.face.s = 1; p.face.x = 0;
  p.grounded = false; p.stride = 0;
  confine(p, a);
  const boss = BOSSES[a.boss].spawn(sim, a);
  sim.enemies.push(...(boss.parts || [boss]));
  sim.boss = boss;
  sim.target = boss.parts ? nearestPart(sim) : boss;
  sim.events.push({ type: 'arena' });
}

// --- The lock, on a boss made of parts ----------------------------------------
// The parts still standing are the enemies there are; a boss may say which of
// those can be locked just now (`lockable`: the hall's).
export const parts = (sim) => (BOSSES[sim.boss.kind].lockable ? BOSSES[sim.boss.kind].lockable(sim, sim.boss) : sim.enemies.filter((e) => sim.boss.parts.includes(e)));

export function nearestPart(sim) {
  const p = sim.player;
  let best = null, least = Infinity;
  for (const e of parts(sim)) {
    const d = Math.hypot(e.s - p.s, e.x - p.x);
    if (d < least) { least = d; best = e; }
  }
  return best;
}

// The next one round to the right of the one it is on, as the mech sees them,
// and from the last of them back to the first on the left.
export function nextPart(sim) {
  const p = sim.player, on = sim.target;
  if (!on) return nearestPart(sim);
  const fs = on.s - p.s, fx = on.x - p.x;
  let best = on, least = Infinity;
  for (const e of parts(sim)) {
    if (e === on) continue;
    const ds = e.s - p.s, dx = e.x - p.x;
    let turn = Math.atan2(dx * fs - ds * fx, ds * fs + dx * fx);      // to the right is positive
    if (turn <= 1e-6) turn += 2 * Math.PI;
    if (turn < least) { least = turn; best = e; }
  }
  return best;
}

// The control that moves it on: once for each press.
function stepLock(sim, input) {
  const p = sim.player, pressed = !!input.lock && !p.lockHeld;
  p.lockHeld = !!input.lock;
  if (!sim.boss || !sim.boss.parts || !pressed || !sim.target) return;
  const to = nextPart(sim);
  if (to !== sim.target) lockOn(sim, to);
}

export function lockOn(sim, e) {
  sim.target = e;
  if (e) sim.events.push({ type: 'relock', s: e.s, x: e.x, y: e.y, name: e.name });
}

// Keep the mech inside the arena. On the floor it stands on its feet, so its
// middle stops ARENA_STAND above it. A drum has a round wall and a flat roof;
// a dome is a half ball standing on the floor. The same for anything else
// that moves as the mech does. through: the way on is open: the far door,
// and what is in its frame goes on through the wall; or a dome with a rim
// (the dish's) has gone out, and only its footing is left on the near side
// of it: on the far side the mech goes as it likes, no further out to either
// side than the rim and no higher than the crown was. lid: the roof is open
// (the storm's, as the mech flies off), and nothing stops it going up. gate:
// the way in is open behind (the core's, as the mech leaves): { hw, hh }, the
// tube's half-width and half-height at the gate, which the mech goes through.
export function confine(p, a, through = false, lid = false, gate = null) {
  const R = CFG.PLAYER_RADIUS;
  if (a.shape === 'dome' && through && a.rim) {
    const stand = a.floorY + CFG.ARENA_STAND;
    if (p.y < stand) { p.y = stand; if (p.vy < 0) p.vy = 0; }
    if (p.y > a.topY - R) { p.y = a.topY - R; if (p.vy > 0) p.vy = 0; }
    const ds = p.s - a.cs, dx = p.x - a.cx, d = Math.hypot(ds, dx), maxR = a.radius - R;
    if (ds <= 0 && d > maxR) {
      const ns = ds / d, nx = dx / d, out = p.vs * ns + p.vx * nx;
      p.s = a.cs + ns * maxR; p.x = a.cx + nx * maxR;
      if (out > 0) { p.vs -= out * ns; p.vx -= out * nx; }
    }
    if (Math.abs(dx) > maxR) { p.x = a.cx + Math.sign(dx) * maxR; if (p.vx * dx > 0) p.vx = 0; }
    return;
  }
  if (a.shape === 'dome') {
    const stand = a.floorY + CFG.ARENA_STAND;
    if (p.y < stand) { p.y = stand; if (p.vy < 0) p.vy = 0; }
    const ds = p.s - a.cs, dx = p.x - a.cx, dy = p.y - a.floorY, d = Math.hypot(ds, dx, dy), maxR = a.radius - R;
    if (d > maxR) {
      // Lose the speed out through the shell, and come in level to where it is.
      const out = (p.vs * ds + p.vx * dx + p.vy * dy) / d;
      if (out > 0) { p.vs -= out * ds / d; p.vx -= out * dx / d; p.vy -= out * dy / d; }
      if (dy >= maxR) { p.s = a.cs; p.x = a.cx; p.y = a.floorY + maxR; }
      else { const k = Math.sqrt(maxR * maxR - dy * dy) / Math.hypot(ds, dx); p.s = a.cs + ds * k; p.x = a.cx + dx * k; }
      if (p.y <= stand && p.vy < 0) p.vy = 0;
    }
    return;
  }
  const ds = p.s - a.cs, dx = p.x - a.cx, d = Math.hypot(ds, dx), maxR = a.radius - R;
  const door = (through && a.door && ds > 0 && Math.abs(dx) < a.door.hw - R && p.y < a.door.hh - R)
    || (gate && ds < 0 && Math.abs(dx) < gate.hw - R && Math.abs(p.y) < gate.hh - R);
  if (d > maxR && !door) {
    const ns = ds / d, nx = dx / d;
    p.s = a.cs + ns * maxR; p.x = a.cx + nx * maxR;
    const out = p.vs * ns + p.vx * nx;
    if (out > 0) { p.vs -= out * ns; p.vx -= out * nx; }
  }
  const stand = a.floorY + (a.sand ? CFG.SAND_HOVER : CFG.ARENA_STAND);
  if (p.y < stand) { p.y = stand; if (p.vy < 0) p.vy = 0; }
  if (p.y > a.topY - R && !lid) { p.y = a.topY - R; if (p.vy > 0) p.vy = 0; }
}

// input: { x: strafe right, y: climb (with the power out, jump), throttle: towards the boss, fire, lasers, blade, dash, auto, autoBlade,
// lock: on to the next part of a boss that has them }
export function stepArena(sim, input, dt) {
  const p = sim.player, a = sim.stage.arena;
  sim.t += dt;
  p.ps = p.s; p.px = p.x; p.py = p.y;
  stepPower(sim, dt);
  stepShield(sim, dt);
  stepLock(sim, input);

  // After the boss falls there is a moment to watch it go, then the stage is
  // clear. Not where the path goes on past a far door or a rim: there is the
  // way on to fly, and the stage is clear at the end of the way out.
  stepFire(sim, dt);
  if (sim.state !== 'play') return;
  if (!sim.boss && !a.exitS) {
    sim.clearT -= dt;
    if (sim.clearT <= 0) { sim.state = 'clear'; sim.events.push({ type: 'clear' }); return; }
  }
  // The fight is over and the boss flies the mech: out after the rival
  // (hall.js), or off, up through the storm (loco.js).
  const flies = !sim.boss && sim.leaving && BOSSES[sim.leaving.kind].flown;
  if (flies) input = flies(sim, sim.leaving) || input;

  // --- Facing: the mech keeps turned towards the boss ------------------------
  // `mark` is what it faces and fires at: the boss, or the part it is locked
  // on. It has to turn from one part to another, and does not jump to it.
  const boss = sim.boss, mark = boss && boss.parts ? sim.target || boss : boss;
  if (mark) {
    const ds = mark.s - p.s, dx = mark.x - p.x, d = Math.hypot(ds, dx);
    if (d > 3) {
      // Round to a part, not at once; but the rival of the hall is followed as on the deck.
      if (boss.parts && mark !== boss.ace) turn(p.face, ds / d, dx / d, CFG.WALKER_TURN * dt);
      else { p.face.s = ds / d; p.face.x = dx / d; }
    }
  } else if (!flies && a.rim && sim.exit && sim.exit.open >= 1) {
    // Nothing left to face, and the way on is over the far rim (the dish's),
    // flown by the player: the mech turns to it, along the path, so that
    // forward is out and the camera behind it looks where to go. Facing what
    // was left of the fight it could only have gone out backwards.
    turn(p.face, 1, 0, CFG.ARENA_WAY_TURN * dt);
  }
  const fs = p.face.s, fx = p.face.x;       // forward, flat
  const rs = -fx, rx = fs;                  // right, flat

  // --- What the stick is asking for, as a direction in the arena --------------
  // On the ground there is no further down to go. With the power out there is
  // no up or down at all.
  const ia = clamp(input.throttle || 0, -1, 1), ir = clamp(input.x || 0, -1, 1);
  const iu = p.power ? clamp(input.y || 0, p.grounded ? 0 : -1, 1) : 0;
  let ws = fs * ia + rs * ir, wx = fx * ia + rx * ir, wy = iu;
  let il = Math.hypot(ws, wx, wy);
  if (il > 1) { ws /= il; wx /= il; wy /= il; il = 1; }

  move(sim, input, ws, wx, wy, dt);
  if (!p.power) drop(p, dt);
  jump(sim, (input.y || 0) > 0.5, dt);
  p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt;

  // --- The boss itself; the arena's wall, floor and roof; cover ---------------
  // The boss first: it may be standing on the floor too, and must not push the
  // mech through it. (One that is rushing goes by like a blade, not a ram: it
  // does not carry the mech along in front of it.)
  const R = CFG.PLAYER_RADIUS;
  const fall = -p.vy;                       // how hard it is coming down, if it lands this step
  const hull = hullOf(sim);
  let back = null;                          // how high the hull's top is, if it is standing on that
  if (hull) {
    back = pushFromHull(hull, p, a.floorY, dt);
    for (const e of (boss || sim.leaving).parts) if (e.limbs && !e.gone && !e.through) pushFromLimbs(e.limbs, p, dt);
  } else if (boss && !(boss.ace || boss).rushing) {
    const body = boss.ace || boss;
    const ds = p.s - body.s, dx = p.x - body.x, dy = p.y - body.y, d = Math.hypot(ds, dx, dy), min = body.radius + R;
    if (d < min && d > 0.001) { p.s = body.s + ds / d * min; p.x = body.x + dx / d * min; p.y = body.y + dy / d * min; }
  }
  // Flown off at the end: up through the roof (the engine's), or back out
  // through the gate it came in by and up the way in (the crab's).
  const away = !!(sim.leaving && sim.leaving.away), gate = away && BOSSES[sim.leaving.kind].out === 'gate';
  confine(p, a, !!(sim.exit && sim.exit.open >= 1), away && !gate, gate ? { hw: sim.stage.tubeHW(a.entryS), hh: sim.stage.tubeHH(a.entryS) } : null);
  // Out through the far door, or over the far rim: the path takes hold again (escape.js).
  if (a.exitS && p.s >= a.exitS) { leaveArena(sim); return; }
  const ground = solid(p, a, sim.arenaObstacles) ?? back;
  p.speed = Math.hypot(p.vs, p.vx, p.vy);

  // --- Landing, running, taking off ---------------------------------------------
  const down = ground !== null;
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && p.grounded && p.power) sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: p.groundY });
  p.grounded = down;
  if (down) {
    p.groundY = ground;
    footfalls(sim, Math.hypot(p.vs, p.vx) * dt, ground);
  }

  if (boss) BOSSES[boss.kind].step(sim, boss, dt);
  else if (sim.leaving) BOSSES[sim.leaving.kind].leave(sim, sim.leaving, dt);

  // --- The mech fires: every shot goes at its mark, led for its movement -------
  trigger(sim, input, dt, (off, dmg, kind) => shootAt(sim, mark, off, dmg, kind));

  stepLasers(sim, input, dt, sim.arenaObstacles, gapHalfWidth);
  stepBlade(sim, input, dt);
  movePlayerShots(sim, dt, sim.arenaObstacles);
  reapEnemies(sim);
  const core = sim.boss && sim.boss.core;
  if (core && core.hp <= 0) sim.boss.hp = 0;
  // The part it was on has gone: on to the core, or the nearest of the rest,
  // or where the boss says.
  else if (sim.boss && sim.boss.parts && !sim.target && parts(sim).length) {
    const B = BOSSES[sim.boss.kind];
    lockOn(sim, B.relock ? B.relock(sim, sim.boss) : core || nearestPart(sim));
  }
  if (sim.boss && sim.boss.hp <= 0) {
    // The boss is down: its shots, its beam and the guns on its side go with
    // it, and so does what is left of its parts. One that only breaks off is
    // still there to be watched going, and so is a wreck.
    const beaten = !!sim.boss.leaves, kind = sim.boss.kind, left = sim.boss.parts;
    if (beaten || sim.boss.wreck) sim.leaving = sim.boss;
    if (left) { sim.enemies = sim.enemies.filter((e) => !left.includes(e)); sim.target = null; }
    sim.boss = null;
    sim.beam = null;
    sim.cut = null;
    sim.lines.length = 0;
    sim.eShots.length = 0;
    sim.guns.length = 0;
    sim.waves.length = 0;
    sim.pulse = null;
    sim.clearT = 2.2;
    sim.events.push({ type: 'bossdown', beaten, kind });
  }
  const out = a.radius + 12;
  moveEnemyShots(sim, dt, sim.arenaObstacles, (sh) =>
    Math.hypot(sh.s - a.cs, sh.x - a.cx) > out || sh.y < a.floorY - 2 || sh.y > a.topY + 2);
  stepPickups(sim, dt);
}

// The dash button, and how the mech moves this step: (ws, wx, wy) is the way
// the stick asks for, 0..1 long, as a direction in the arena (or the sheet,
// held.js). With a direction the button dashes; with none it boosts, and a
// boost with no direction held is a burst straight the way the mech faces, at
// what it is fighting. With the power out the dash is a sidestep, from its
// feet, there is no boost, and it runs.
export function move(sim, input, ws, wx, wy, dt) {
  const p = sim.player, il = Math.hypot(ws, wx, wy);
  p.inv = Math.max(0, p.inv - dt);
  p.dashInv = Math.max(0, p.dashInv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  const pressed = input.dash && !p.dashHeld;
  p.dashHeld = !!input.dash;
  if (pressed && il > 0.2) {
    if (p.dashCd <= 0 && (p.power || p.grounded)) {
      p.dashT = CFG.DASH_TIME;
      p.dashS = ws / il; p.dashX = wx / il; p.dashY = wy / il;
      p.dashCd = p.dashCooldown;
      p.dashInv = CFG.DASH_INV;
      sim.events.push({ type: 'dash' });
    }
  } else if (pressed && p.power && p.boost >= CFG.BOOST_MIN_START) {
    p.boosting = true;
    sim.events.push({ type: 'boost' });
  }
  if (p.boosting && (!input.dash || p.boost <= 0)) p.boosting = false;
  if (p.power) p.boost = clamp(p.boost + (p.boosting ? -p.boostDrain : p.boostRecharge) * dt, 0, 1);

  if (p.dashT > 0) {
    p.dashT -= dt;
    const v = p.dashT > 0 ? (p.power ? CFG.ARENA_DASH_SPEED : CFG.POWER_SIDESTEP) : CFG.ARENA_SPEED * (p.power ? 1 : CFG.POWER_RUN);
    p.vs = p.dashS * v; p.vx = p.dashX * v; p.vy = p.dashY * v;
  } else if (!p.power) run(p, ws, wx, dt);
  else {
    let top = CFG.ARENA_SPEED;
    if (p.boosting) {
      top *= CFG.ARENA_BOOST;
      if (il < 0.2) { ws = p.face.s; wx = p.face.x; wy = 0; }
    }
    let dvs = ws * top - p.vs, dvx = wx * top - p.vx, dvy = wy * top - p.vy;
    const dl = Math.hypot(dvs, dvx, dvy), maxDv = (p.grounded ? CFG.ARENA_RUN_ACCEL : CFG.ARENA_ACCEL) * dt;
    if (dl > maxDv) { dvs *= maxDv / dl; dvx *= maxDv / dl; dvy *= maxDv / dl; }
    p.vs += dvs; p.vx += dvx; p.vy += dvy;
  }
}

// One of the mech's shots, from the hand `off` (one side or the other of it),
// at `mark` and led for its movement, or straight ahead with none.
export function shootAt(sim, mark, off, dmg, kind) {
  const p = sim.player, fs = p.face.s, fx = p.face.x, rs = -fx, rx = fs;
  const sh = {
    s: p.s + fs * 1.5 + rs * off * 0.8, x: p.x + fx * 1.5 + rx * off * 0.8, y: p.y + 0.2,
    ps: 0, px: 0, py: 0, vs: fs * CFG.SHOT_SPEED, vx: fx * CFG.SHOT_SPEED, vy: 0, life: CFG.SHOT_LIFE, dmg, kind, off,
  };
  if (mark) {
    const t = Math.hypot(mark.s - sh.s, mark.x - sh.x, mark.y - sh.y) / CFG.SHOT_SPEED;
    const as = mark.s + mark.vs * t - sh.s, ax = mark.x + mark.vx * t - sh.x, ay = mark.y + mark.vy * t - sh.y;
    const al = Math.hypot(as, ax, ay) || 1;
    sh.vs = as / al * CFG.SHOT_SPEED; sh.vx = ax / al * CFG.SHOT_SPEED; sh.vy = ay / al * CFG.SHOT_SPEED;
  }
  sh.ps = sh.s; sh.px = sh.x; sh.py = sh.y;
  sim.pShots.push(sh);
  return sh;
}

// Turn a flat heading towards a direction, no further than `most` radians.
export function turn(face, s, x, most) {
  const off = Math.atan2(face.s * x - face.x * s, face.s * s + face.x * x);
  if (Math.abs(off) <= most) { const l = Math.hypot(s, x); face.s = s / l; face.x = x / l; return; }
  const c = Math.cos(most), n = Math.sin(most) * Math.sign(off), fs = face.s;
  face.s = fs * c - face.x * n; face.x = face.x * c + fs * n;
}

// Cover is solid. A body that has got into a piece is put out through the
// nearest face and loses its speed into it. The top is a face too, and a floor
// like the arena's own: a body stands ARENA_STAND above it. (A piece that
// reaches the roof, near enough, has no top to stand on.) A piece off the
// floor (the dish's bowl) has an underside as well, and there is room under
// it: a body's middle stays its radius below that. `body` is the mech
// or anything that moves as it does, already kept in the drum by confine().
// Returns the height of what is under its feet, the floor or a top, or null
// if it is in the air.
export function solid(body, a, obstacles) {
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-9;
  let ground = !a.sand && body.y <= a.floorY + STAND + EPS ? a.floorY : null;
  for (const o of obstacles) {
    const toS0 = body.s - (o.s0 - R), toS1 = (o.s1 + R) - body.s, toX0 = body.x - (o.x0 - R), toX1 = (o.x1 + R) - body.x;
    if (toS0 <= 0 || toS1 <= 0 || toX0 <= 0 || toX1 <= 0) continue;
    const toTop = o.y1 + STAND > a.topY - R ? Infinity : (o.y1 + STAND) - body.y;
    if (toTop < -EPS) continue;             // clear above it
    const toBottom = o.y0 > a.floorY + EPS ? body.y - (o.y0 - R) : Infinity;
    if (toBottom < -EPS) continue;          // clear under it
    if (toTop > EPS) {
      const least = Math.min(toS0, toS1, toX0, toX1, toTop, toBottom);
      if (least === toS0) { body.s = o.s0 - R; if (body.vs > 0) body.vs = 0; continue; }
      if (least === toS1) { body.s = o.s1 + R; if (body.vs < 0) body.vs = 0; continue; }
      if (least === toX0) { body.x = o.x0 - R; if (body.vx > 0) body.vx = 0; continue; }
      if (least === toX1) { body.x = o.x1 + R; if (body.vx < 0) body.vx = 0; continue; }
      if (least === toBottom) { body.y = o.y0 - R; if (body.vy > 0) body.vy = 0; continue; }
      body.y = o.y1 + STAND; if (body.vy < 0) body.vy = 0;
    }
    ground = o.y1;
  }
  return ground;
}

// How far a beam gets before a box stops it (ray against each box, slab by slab).
export function beamLength(obstacles, beam, max = 400) {
  let len = max;
  const o3 = [beam.s, beam.x, beam.y], d3 = [beam.ds, beam.dx, beam.dy];
  for (const o of obstacles) {
    const lo = [o.s0, o.x0, o.y0], hi = [o.s1, o.x1, o.y1];
    let t0 = 0, t1 = len, hit = true;
    for (let i = 0; i < 3 && hit; i++) {
      if (Math.abs(d3[i]) < 1e-9) { hit = o3[i] >= lo[i] && o3[i] <= hi[i]; continue; }
      let a = (lo[i] - o3[i]) / d3[i], b = (hi[i] - o3[i]) / d3[i];
      if (a > b) { const c = a; a = b; b = c; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      hit = t0 <= t1;
    }
    if (hit) len = Math.min(len, t0);
  }
  return len;
}

// How far a body the mech's size gets along a line before cover stops it: the
// same, against each box grown by the room such a body takes up (see solid),
// less a hair, so that one standing against a box or on it is not inside.
const GROWN = new WeakMap();
export function reachLength(obstacles, line, max = 400) {
  let grown = GROWN.get(obstacles);
  if (!grown) {
    const R = CFG.PLAYER_RADIUS - 1e-3;
    grown = obstacles.map((o) => ({ s0: o.s0 - R, s1: o.s1 + R, x0: o.x0 - R, x1: o.x1 + R, y0: o.y0 - R, y1: o.y1 + CFG.ARENA_STAND - 1e-3 }));
    GROWN.set(obstacles, grown);
  }
  return beamLength(grown, line, max);
}

// Distance from a point to a beam's line, within its length.
export function beamDistance(beam, q) {
  const ws = q.s - beam.s, wx = q.x - beam.x, wy = q.y - beam.y;
  const t = clamp(ws * beam.ds + wx * beam.dx + wy * beam.dy, 0, beam.len);
  return Math.hypot(ws - beam.ds * t, wx - beam.dx * t, wy - beam.dy * t);
}

// When and where an enemy shot will pass closest to the mech, at current
// velocities. out: t (seconds), s/x/y (the shot's position then), miss
// (distance). False if it is already going away. Used for the danger rings.
export function approach(sim, sh, out) {
  const p = sim.player;
  const rs = sh.s - p.s, rx = sh.x - p.x, ry = sh.y - p.y;
  const vs = sh.vs - p.vs, vx = sh.vx - p.vx, vy = sh.vy - p.vy;
  const vv = vs * vs + vx * vx + vy * vy;
  if (vv < 1) return false;
  const t = -(rs * vs + rx * vx + ry * vy) / vv;
  if (!(t > 0)) return false;
  const ms = rs + vs * t, mx = rx + vx * t, my = ry + vy * t;
  out.t = t; out.miss = Math.hypot(ms, mx, my);
  out.s = p.s + ms; out.x = p.x + mx; out.y = p.y + my;
  return true;
}
