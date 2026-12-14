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
// `leaves`) also has `leave(sim, boss, dt)`, which is stepped while it goes.
// A boss is an enemy like any other (type 'boss', with `kind` naming which),
// so shots, lasers and the blade need to know nothing more.
//
// The mech hovers where it is left. Fly down onto the floor, or onto a piece
// of cover, and it lands and runs; climb and it takes off again.

import { CFG } from './config.js';
import { gapHalfWidth, movePlayerShots, moveEnemyShots, reapEnemies, trigger, stepPickups, stepShield } from './sim.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';
import { warden } from './warden.js';
import { rival } from './rival.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The bosses, by the name an arena's definition gives.
export const BOSSES = { warden, rival };

// The mech flies through the gate: the scroll speed becomes its own velocity,
// and the boss makes its entrance.
export function enterArena(sim) {
  const p = sim.player, a = sim.stage.arena;
  sim.mode = 'arena';
  sim.enemies.length = 0;
  sim.pickups.length = 0;
  sim.door = null;
  p.vs = p.speed;
  p.mult = 1;
  p.boosting = false;
  p.dashT = 0;
  p.face.s = 1; p.face.x = 0;
  p.grounded = false; p.stride = 0;
  confine(p, a);
  const boss = BOSSES[a.boss].spawn(sim, a);
  sim.enemies.push(boss);
  sim.boss = boss;
  sim.target = boss;
  sim.events.push({ type: 'arena' });
}

// Keep the mech inside the arena. On the floor it stands on its feet, so its
// middle stops ARENA_STAND above it. A drum has a round wall and a flat roof;
// a dome is a half ball standing on the floor. The same for anything else
// that moves as the mech does.
export function confine(p, a) {
  const R = CFG.PLAYER_RADIUS;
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
  if (d > maxR) {
    const ns = ds / d, nx = dx / d;
    p.s = a.cs + ns * maxR; p.x = a.cx + nx * maxR;
    const out = p.vs * ns + p.vx * nx;
    if (out > 0) { p.vs -= out * ns; p.vx -= out * nx; }
  }
  const stand = a.floorY + CFG.ARENA_STAND;
  if (p.y < stand) { p.y = stand; if (p.vy < 0) p.vy = 0; }
  if (p.y > a.topY - R) { p.y = a.topY - R; if (p.vy > 0) p.vy = 0; }
}

// input: { x: strafe right, y: climb, throttle: towards the boss, fire, lasers, blade, dash, auto, autoBlade }
export function stepArena(sim, input, dt) {
  const p = sim.player, a = sim.stage.arena;
  sim.t += dt;
  p.ps = p.s; p.px = p.x; p.py = p.y;
  stepShield(sim, dt);

  // After the boss falls there is a moment to watch it go, then the stage is clear.
  if (!sim.boss) {
    sim.clearT -= dt;
    if (sim.clearT <= 0) { sim.state = 'clear'; sim.events.push({ type: 'clear' }); return; }
  }

  // --- Facing: the mech keeps turned towards the boss ------------------------
  const boss = sim.boss;
  if (boss) {
    const ds = boss.s - p.s, dx = boss.x - p.x, d = Math.hypot(ds, dx);
    if (d > 3) { p.face.s = ds / d; p.face.x = dx / d; }
  }
  const fs = p.face.s, fx = p.face.x;       // forward, flat
  const rs = -fx, rx = fs;                  // right, flat

  // --- What the stick is asking for, as a direction in the arena --------------
  // On the ground there is no further down to go.
  const ia = clamp(input.throttle || 0, -1, 1), ir = clamp(input.x || 0, -1, 1);
  const iu = clamp(input.y || 0, p.grounded ? 0 : -1, 1);
  let ws = fs * ia + rs * ir, wx = fx * ia + rx * ir, wy = iu;
  let il = Math.hypot(ws, wx, wy);
  if (il > 1) { ws /= il; wx /= il; wy /= il; il = 1; }

  // --- The dash button: with a direction it dashes, with none it boosts ------
  p.inv = Math.max(0, p.inv - dt);
  p.dashInv = Math.max(0, p.dashInv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  const pressed = input.dash && !p.dashHeld;
  p.dashHeld = !!input.dash;
  if (pressed && il > 0.2) {
    if (p.dashCd <= 0) {
      p.dashT = CFG.DASH_TIME;
      p.dashS = ws / il; p.dashX = wx / il; p.dashY = wy / il;
      p.dashCd = p.dashCooldown;
      p.dashInv = CFG.DASH_INV;
      sim.events.push({ type: 'dash' });
    }
  } else if (pressed && p.boost >= CFG.BOOST_MIN_START) {
    p.boosting = true;
    sim.events.push({ type: 'boost' });
  }
  if (p.boosting && (!input.dash || p.boost <= 0)) p.boosting = false;
  p.boost = clamp(p.boost + (p.boosting ? -p.boostDrain : p.boostRecharge) * dt, 0, 1);

  // --- Velocity ------------------------------------------------------------
  if (p.dashT > 0) {
    p.dashT -= dt;
    const v = p.dashT > 0 ? CFG.ARENA_DASH_SPEED : CFG.ARENA_SPEED;
    p.vs = p.dashS * v; p.vx = p.dashX * v; p.vy = p.dashY * v;
  } else {
    let top = CFG.ARENA_SPEED;
    if (p.boosting) {
      top *= CFG.ARENA_BOOST;
      // A boost with no direction held is a burst straight at the boss.
      if (il < 0.2) { ws = fs; wx = fx; wy = 0; }
    }
    let dvs = ws * top - p.vs, dvx = wx * top - p.vx, dvy = wy * top - p.vy;
    const dl = Math.hypot(dvs, dvx, dvy), maxDv = (p.grounded ? CFG.ARENA_RUN_ACCEL : CFG.ARENA_ACCEL) * dt;
    if (dl > maxDv) { dvs *= maxDv / dl; dvx *= maxDv / dl; dvy *= maxDv / dl; }
    p.vs += dvs; p.vx += dvx; p.vy += dvy;
  }
  p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt;

  // --- The boss itself; the arena's wall, floor and roof; cover ---------------
  // The boss first: it may be standing on the floor too, and must not push the
  // mech through it. (One that is rushing goes by like a blade, not a ram: it
  // does not carry the mech along in front of it.)
  const R = CFG.PLAYER_RADIUS;
  const fall = -p.vy;                       // how hard it is coming down, if it lands this step
  if (boss && !boss.rushing) {
    const ds = p.s - boss.s, dx = p.x - boss.x, dy = p.y - boss.y, d = Math.hypot(ds, dx, dy), min = boss.radius + R;
    if (d < min && d > 0.001) { p.s = boss.s + ds / d * min; p.x = boss.x + dx / d * min; p.y = boss.y + dy / d * min; }
  }
  confine(p, a);
  const ground = solid(p, a, sim.arenaObstacles);
  p.speed = Math.hypot(p.vs, p.vx, p.vy);

  // --- Landing, running, taking off ---------------------------------------------
  const down = ground !== null;
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && p.grounded) sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: p.groundY });
  p.grounded = down;
  if (down) {
    p.groundY = ground;
    const before = Math.floor(p.stride / CFG.ARENA_STRIDE);
    p.stride += Math.hypot(p.vs, p.vx) * dt;
    if (Math.floor(p.stride / CFG.ARENA_STRIDE) !== before) sim.events.push({ type: 'step', s: p.s, x: p.x, y: ground });
  }

  if (boss) BOSSES[boss.kind].step(sim, boss, dt);
  else if (sim.leaving) BOSSES[sim.leaving.kind].leave(sim, sim.leaving, dt);

  // --- The mech fires: every shot goes at the boss, led for its movement ------
  trigger(sim, input, dt, (off, dmg, kind) => {
    const sh = {
      s: p.s + fs * 1.5 + rs * off * 0.8, x: p.x + fx * 1.5 + rx * off * 0.8, y: p.y + 0.2,
      ps: 0, px: 0, py: 0, vs: fs * CFG.SHOT_SPEED, vx: fx * CFG.SHOT_SPEED, vy: 0, life: CFG.SHOT_LIFE, dmg, kind, off,
    };
    if (boss) {
      const t = Math.hypot(boss.s - sh.s, boss.x - sh.x, boss.y - sh.y) / CFG.SHOT_SPEED;
      const as = boss.s + boss.vs * t - sh.s, ax = boss.x + boss.vx * t - sh.x, ay = boss.y + boss.vy * t - sh.y;
      const al = Math.hypot(as, ax, ay) || 1;
      sh.vs = as / al * CFG.SHOT_SPEED; sh.vx = ax / al * CFG.SHOT_SPEED; sh.vy = ay / al * CFG.SHOT_SPEED;
    }
    sh.ps = sh.s; sh.px = sh.x; sh.py = sh.y;
    sim.pShots.push(sh);
    return sh;
  });

  stepLasers(sim, input, dt, sim.arenaObstacles, gapHalfWidth);
  stepBlade(sim, input, dt);
  movePlayerShots(sim, dt, sim.arenaObstacles);
  reapEnemies(sim);
  if (sim.boss && sim.boss.hp <= 0) {
    // The boss is down: its shots, its beam and the guns on its side go with
    // it. One that only breaks off is still there to be watched going.
    const beaten = !!sim.boss.leaves;
    if (beaten) sim.leaving = sim.boss;
    sim.boss = null;
    sim.beam = null;
    sim.eShots.length = 0;
    sim.guns.length = 0;
    sim.clearT = 2.2;
    sim.events.push({ type: 'bossdown', beaten });
  }
  const out = a.radius + 12;
  moveEnemyShots(sim, dt, sim.arenaObstacles, (sh) =>
    Math.hypot(sh.s - a.cs, sh.x - a.cx) > out || sh.y < a.floorY - 2 || sh.y > a.topY + 2);
  stepPickups(sim, dt);
}

// Cover is solid. A body that has got into a piece is put out through the
// nearest face and loses its speed into it. The top is a face too, and a floor
// like the arena's own: a body stands ARENA_STAND above it. (A piece that
// reaches the roof, near enough, has no top to stand on.) `body` is the mech
// or anything that moves as it does, already kept in the drum by confine().
// Returns the height of what is under its feet, the floor or a top, or null
// if it is in the air.
export function solid(body, a, obstacles) {
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, EPS = 1e-9;
  let ground = body.y <= a.floorY + STAND + EPS ? a.floorY : null;
  for (const o of obstacles) {
    const toS0 = body.s - (o.s0 - R), toS1 = (o.s1 + R) - body.s, toX0 = body.x - (o.x0 - R), toX1 = (o.x1 + R) - body.x;
    if (toS0 <= 0 || toS1 <= 0 || toX0 <= 0 || toX1 <= 0) continue;
    const toTop = o.y1 + STAND > a.topY - R ? Infinity : (o.y1 + STAND) - body.y;
    if (toTop < -EPS) continue;             // clear above it
    if (toTop > EPS) {
      const least = Math.min(toS0, toS1, toX0, toX1, toTop);
      if (least === toS0) { body.s = o.s0 - R; if (body.vs > 0) body.vs = 0; continue; }
      if (least === toS1) { body.s = o.s1 + R; if (body.vs < 0) body.vs = 0; continue; }
      if (least === toX0) { body.x = o.x0 - R; if (body.vx > 0) body.vx = 0; continue; }
      if (least === toX1) { body.x = o.x1 + R; if (body.vx < 0) body.vx = 0; continue; }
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
    grown = obstacles.map((o) => ({ s0: o.s0 - R, s1: o.s1 + R, x0: o.x0 - R, x1: o.x1 + R, y0: o.y0, y1: o.y1 + CFG.ARENA_STAND - 1e-3 }));
    GROWN.set(obstacles, grown);
  }
  return beamLength(grown, line, max);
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
