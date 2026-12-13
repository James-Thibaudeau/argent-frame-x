// arena.js — the boss fight: an open arena where nothing scrolls and the mech
// moves freely in every direction. Past the gate the path is dead straight, so
// path coordinates are plain x, y, z here: s is "north", x is "east", y is up.
// Shots, hits and obstacles are the same code as the scrolling stage (sim.js);
// this file owns arena movement, the boss, and its attacks. No three.js.
//
// The mech hovers where it is left. Fly down onto the floor and it lands and
// runs; climb and it takes off again.

import { CFG } from './config.js';
import { hurt, gapHalfWidth, movePlayerShots, moveEnemyShots, reapEnemies, trigger, stepPickups, stepShield, dropPickup } from './sim.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ATTACKS = ['volley', 'cross', 'beam'];

// The mech flies through the gate: the scroll speed becomes its own velocity,
// and the boss comes down from the roof.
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
  // With threat the boss takes more to bring down.
  const hp = Math.round(CFG.BOSS_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  const boss = {
    id: sim.nextId++, type: 'boss', hp, maxHp: hp, radius: CFG.BOSS_RADIUS, score: CFG.BOSS_SCORE, salvage: CFG.SALVAGE.boss,
    s: a.cs, x: a.cx, y: a.topY - 12, ps: a.cs, px: a.cx, py: a.topY - 12,
    vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
    t: 0, orbit: Math.PI,     // starts on the gate's side of the middle
    phase: 1,
    ai: 'intro',              // 'intro' | 'idle' | 'windup' | 'attack' | 'recover'
    aiT: 2.2, attack: null, next: 0, windup: 1, charge: 0, wave: 0, shotsLeft: 0, shotCd: 0,
  };
  sim.enemies.push(boss);
  sim.boss = boss;
  sim.target = boss;
  sim.events.push({ type: 'arena' });
}

// Keep the mech inside the drum: round wall, floor, roof. On the floor it
// stands on its feet, so its middle stops ARENA_STAND above it.
function confine(p, a) {
  const R = CFG.PLAYER_RADIUS;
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

  // --- The arena's wall, floor and roof; pillars; the boss itself -------------
  const R = CFG.PLAYER_RADIUS;
  const fall = -p.vy;                       // how hard it is coming down, if it lands this step
  confine(p, a);
  for (const o of sim.arenaObstacles) {
    // Solid: push out through the nearest face, and lose the speed into it.
    if (p.y < o.y0 - R || p.y > o.y1 + R) continue;
    const toS0 = p.s - (o.s0 - R), toS1 = (o.s1 + R) - p.s, toX0 = p.x - (o.x0 - R), toX1 = (o.x1 + R) - p.x;
    if (toS0 <= 0 || toS1 <= 0 || toX0 <= 0 || toX1 <= 0) continue;
    const least = Math.min(toS0, toS1, toX0, toX1);
    if (least === toS0) { p.s = o.s0 - R; if (p.vs > 0) p.vs = 0; }
    else if (least === toS1) { p.s = o.s1 + R; if (p.vs < 0) p.vs = 0; }
    else if (least === toX0) { p.x = o.x0 - R; if (p.vx > 0) p.vx = 0; }
    else { p.x = o.x1 + R; if (p.vx < 0) p.vx = 0; }
  }
  if (boss) {
    const ds = p.s - boss.s, dx = p.x - boss.x, dy = p.y - boss.y, d = Math.hypot(ds, dx, dy), min = boss.radius + R;
    if (d < min && d > 0.001) { p.s = boss.s + ds / d * min; p.x = boss.x + dx / d * min; p.y = boss.y + dy / d * min; }
  }
  p.speed = Math.hypot(p.vs, p.vx, p.vy);

  // --- Landing, running, taking off ---------------------------------------------
  const down = p.y <= a.floorY + CFG.ARENA_STAND + 1e-9;
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: a.floorY, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && p.grounded) sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: a.floorY });
  p.grounded = down;
  if (down) {
    const before = Math.floor(p.stride / CFG.ARENA_STRIDE);
    p.stride += Math.hypot(p.vs, p.vx) * dt;
    if (Math.floor(p.stride / CFG.ARENA_STRIDE) !== before) sim.events.push({ type: 'step', s: p.s, x: p.x, y: a.floorY });
  }

  if (boss) stepBoss(sim, boss, dt);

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
    // The boss is down: its shots and beam go with it.
    sim.boss = null;
    sim.beam = null;
    sim.eShots.length = 0;
    sim.clearT = 2.2;
    sim.events.push({ type: 'bossdown' });
  }
  const out = a.radius + 12;
  moveEnemyShots(sim, dt, sim.arenaObstacles, (sh) =>
    Math.hypot(sh.s - a.cs, sh.x - a.cx) > out || sh.y < a.floorY - 2 || sh.y > a.topY + 2);
  stepPickups(sim, dt);
}

// --- The boss --------------------------------------------------------------
// It circles the middle of the arena and works through three attacks in turn,
// each with a wind-up you can see and hear:
//   volley — a burst of aimed shots, alternately led and not, so neither
//            standing still nor flying straight is safe;
//   cross  — two rings of shots, one flat and one upright, crossing at the mech;
//   beam   — a thin line tracks the mech, locks, then fires along where it locked.
// Below half hit points everything is quicker, and the cross and beam come twice.
// With threat it rests less between attacks and its volley is longer; the
// wind-ups, which are the warning, stay as they are.
function stepBoss(sim, boss, dt) {
  const p = sim.player, a = sim.stage.arena;
  boss.ps = boss.s; boss.px = boss.x; boss.py = boss.y;
  boss.flash = Math.max(0, boss.flash - dt);
  boss.t += dt;
  if (boss.phase === 1 && boss.hp <= boss.maxHp / 2) {
    boss.phase = 2;
    sim.events.push({ type: 'phase', s: boss.s, x: boss.x, y: boss.y });
    // Its armour comes away, and something useful with it.
    dropPickup(sim, 'repair', boss.s, boss.x, boss.y - boss.radius, 0);
  }
  const quick = boss.phase === 2;

  // Hover. It holds still while the beam is aiming or firing, so the line you
  // are shown is the line it fires along.
  const holding = boss.attack === 'beam' && (boss.ai === 'windup' || boss.ai === 'attack');
  if (!holding) boss.orbit += dt * (quick ? 0.42 : 0.28);
  const ts = a.cs + Math.cos(boss.orbit) * 28, tx = a.cx + Math.sin(boss.orbit) * 28;
  const ty = a.cy + 6 + 9 * Math.sin(boss.orbit * 1.7);
  if (!holding) {
    const k = 1 - Math.exp(-dt * 1.4);
    boss.s += (ts - boss.s) * k; boss.x += (tx - boss.x) * k; boss.y += (ty - boss.y) * k;
  }
  boss.vs = (boss.s - boss.ps) / dt; boss.vx = (boss.x - boss.px) / dt; boss.vy = (boss.y - boss.py) / dt;

  boss.aiT -= dt;
  if (boss.ai === 'intro' || boss.ai === 'idle' || boss.ai === 'recover') {
    boss.charge = 0;
    if (boss.aiT > 0) return;
    if (boss.ai !== 'idle') { boss.ai = 'idle'; boss.aiT = (quick ? 0.45 : 0.9) * sim.pace; return; }
    boss.attack = ATTACKS[boss.next++ % ATTACKS.length];
    boss.wave = 0;
    beginWindup(sim, boss, CFG.BOSS_WINDUP[boss.attack] * (quick ? 0.8 : 1));
    return;
  }

  if (boss.ai === 'windup') {
    boss.charge = 1 - Math.max(0, boss.aiT) / boss.windup;
    if (boss.attack === 'beam') {
      const beam = sim.beam;
      beam.s = boss.s; beam.x = boss.x; beam.y = boss.y;
      if (boss.aiT > CFG.BEAM_LOCK) aimBeam(sim, beam);
      else if (beam.state === 'aim') { beam.state = 'lock'; sim.events.push({ type: 'beamlock' }); }
    }
    if (boss.aiT > 0) return;
    boss.ai = 'attack';
    if (boss.attack === 'volley') { boss.shotsLeft = (quick ? 9 : 6) + Math.floor(sim.threat / CFG.THREAT_BOSS_VOLLEY); boss.shotCd = 0; }
    else if (boss.attack === 'cross') { fireCross(sim, boss, 0); boss.aiT = 0.4; }
    else { sim.beam.state = 'fire'; boss.aiT = CFG.BEAM_TIME; sim.events.push({ type: 'beam' }); }
    return;
  }

  // Attacking.
  boss.charge = 1;
  if (boss.attack === 'volley') {
    boss.shotCd -= dt;
    if (boss.shotCd <= 0) {
      // Even shots lead the mech fully, odd ones barely.
      fireAimed(sim, boss, quick ? 90 : CFG.BOSS_SHOT_SPEED, boss.shotsLeft % 2 === 0 ? 1 : 0.35);
      boss.shotsLeft--;
      boss.shotCd = quick ? 0.11 : 0.14;
    }
    if (boss.shotsLeft <= 0) recover(boss);
  } else if (boss.attack === 'cross') {
    if (boss.aiT > 0) return;
    if (quick && boss.wave === 0) { boss.wave = 1; fireCross(sim, boss, Math.PI / 4); boss.aiT = 0.3; }
    else recover(boss);
  } else {
    const beam = sim.beam;
    beam.s = boss.s; beam.x = boss.x; beam.y = boss.y;
    if (p.inv <= 0 && p.dashInv <= 0 && beamDistance(beam, p) < CFG.BEAM_RADIUS + CFG.PLAYER_HIT) hurt(sim, CFG.BEAM_DAMAGE, 'beam');
    if (boss.aiT > 0) return;
    sim.beam = null;
    if (quick && boss.wave === 0) { boss.wave = 1; beginWindup(sim, boss, 0.8); }
    else recover(boss);
  }
}

function beginWindup(sim, boss, time) {
  boss.ai = 'windup';
  boss.aiT = boss.windup = time;
  sim.events.push({ type: 'windup', attack: boss.attack });
  if (boss.attack === 'beam') {
    sim.beam = { s: boss.s, x: boss.x, y: boss.y, ds: 1, dx: 0, dy: 0, len: 400, state: 'aim' };
    aimBeam(sim, sim.beam);
  }
}

function recover(boss) {
  boss.ai = 'recover';
  boss.aiT = boss.phase === 2 ? 0.3 : 0.55;
}

// Point the beam at the mech; it stops at the first pillar in the way.
function aimBeam(sim, beam) {
  const p = sim.player;
  const ds = p.s - beam.s, dx = p.x - beam.x, dy = p.y - beam.y, d = Math.hypot(ds, dx, dy) || 1;
  beam.ds = ds / d; beam.dx = dx / d; beam.dy = dy / d;
  beam.len = beamLength(sim.arenaObstacles, beam);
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

// Distance from a point to the beam's line, within its length.
function beamDistance(beam, q) {
  const ws = q.s - beam.s, wx = q.x - beam.x, wy = q.y - beam.y;
  const t = clamp(ws * beam.ds + wx * beam.dx + wy * beam.dy, 0, beam.len);
  return Math.hypot(ws - beam.ds * t, wx - beam.dx * t, wy - beam.dy * t);
}

function bossShot(sim, boss, ds, dx, dy, speed) {
  const r = boss.radius * 0.8;
  const s = boss.s + ds * r, x = boss.x + dx * r, y = boss.y + dy * r;
  sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: ds * speed, vx: dx * speed, vy: dy * speed, life: 7 });
}

// One shot at where the mech will be; lead 1 allows fully for its movement.
function fireAimed(sim, boss, speed, lead) {
  const p = sim.player;
  const t = Math.hypot(p.s - boss.s, p.x - boss.x, p.y - boss.y) / speed;
  const ds = p.s + p.vs * t * lead - boss.s, dx = p.x + p.vx * t * lead - boss.x, dy = p.y + p.vy * t * lead - boss.y;
  const d = Math.hypot(ds, dx, dy) || 1;
  bossShot(sim, boss, ds / d, dx / d, dy / d, speed);
  sim.events.push({ type: 'efire', s: boss.s, x: boss.x, y: boss.y });
}

// Two rings of shots whose planes cross on the line to the mech: one flat, one
// upright (both turned by `roll`). Slipping between shots, or leaving both
// planes on a diagonal, gets you clear.
function fireCross(sim, boss, roll) {
  const p = sim.player;
  let ds = p.s - boss.s, dx = p.x - boss.x, dy = p.y - boss.y;
  const d = Math.hypot(ds, dx, dy) || 1;
  ds /= d; dx /= d; dy /= d;
  // u: flat and square to the line; w: square to both.
  let us = dx, ux = -ds, uy = 0;
  const ul = Math.hypot(us, ux);
  if (ul < 1e-3) { us = 1; ux = 0; } else { us /= ul; ux /= ul; }
  const w0s = dx * uy - dy * ux, w0x = dy * us - ds * uy, w0y = ds * ux - dx * us;
  const c = Math.cos(roll), sn = Math.sin(roll);
  const planes = [
    [us * c + w0s * sn, ux * c + w0x * sn, uy * c + w0y * sn],
    [-us * sn + w0s * c, -ux * sn + w0x * c, -uy * sn + w0y * c],
  ];
  const n = CFG.BOSS_RING_COUNT;
  planes.forEach(([as, ax, ay], ring) => {
    for (let i = 0; i < n; i++) {
      // The second ring skips the two shots it would share with the first.
      if (ring === 1 && (i === 0 || i * 2 === n)) continue;
      const th = (i / n) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
      bossShot(sim, boss, ds * ct + as * st, dx * ct + ax * st, dy * ct + ay * st, CFG.BOSS_RING_SPEED);
    }
  });
  sim.events.push({ type: 'burst', s: boss.s, x: boss.x, y: boss.y });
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
