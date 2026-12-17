// lasers.js — the homing lasers: locks gather by themselves on what the reticle
// is swept over, and a press launches one laser at each. The same on the path
// and in the arena. A laser is one of the mech's shots (sim.pShots, kind
// 'laser') that carries its target in `home` and is steered here; sim.js moves
// it and works out what it hits. With the power out (power.js) none gather and
// none leave; those already on their way fly on. No three.js.
//
// The first lock on a target is quick and each further one on the same target
// slow, so the lasers are for crowds, not for one big machine. An enemy takes
// no more locks than it needs to bring it down, and a lock needs a clear line.
//
// What a boss sends that homes on the mech is steered here as well (steerFoes).

import { CFG } from './config.js';
import { hullBetween, hullOf, inFootprint } from './body.js';
import { online } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// How many of the locks are on this enemy.
export function locksOn(p, e) {
  let n = 0;
  for (const q of p.locks) if (q === e) n++;
  return n;
}

// Is there nothing solid on the straight line from a to b? gapOf: a gate's
// half-width now (gapHalfWidth in sim.js; a closing door's shrinks).
export function clearLine(obstacles, a, b, gapOf) {
  const ds = b.s - a.s, dx = b.x - a.x, dy = b.y - a.y;
  for (const o of obstacles) {
    if (o.s1 < Math.min(a.s, b.s) || o.s0 > Math.max(a.s, b.s)) continue;
    if (o.kind === 'gate') {
      // Where the gap's roof is coming down (sim.js, gapHalfHeight) it is lower.
      const fallen = o.closing && o.closing.drop ? o.closing.k : 0, gh = o.gh * (1 - fallen), gy = o.gy - o.gh * fallen;
      if (o.broken) continue;
      const c = Math.cos(o.tilt || 0), n = Math.sin(o.tilt || 0);
      for (const s of [o.s0, o.s1]) {
        const k = Math.abs(ds) > 1e-9 ? clamp((s - a.s) / ds, 0, 1) : 0;
        const u = a.x + dx * k - o.gx, v = a.y + dy * k - gy;      // turned with a slot cut at a slant
        if (Math.abs(u * c + v * n) > gapOf(o) || Math.abs(-u * n + v * c) > gh) return false;
      }
      continue;
    }
    // A box: the part of the line inside it on all three axes at once, if any.
    if (o.broken) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.s, ds, o.s0, o.s1], [a.x, dx, o.x0, o.x1], [a.y, dy, o.y0, o.y1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) t1 = -1; continue; }
      const u = (lo - p) / d, v = (hi - p) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 <= t1) return false;
  }
  return true;
}

// The enemy the next lock would go to: one under the reticle that can take
// another, those with none first, then the nearest the aim line. In the arena
// the mech always faces the boss, so that is always under the reticle; of a
// boss made of parts, the part it is locked on, and, where the boss has a
// `cone` (the engine's wings), every other part as near the line to that as
// the cone is wide, the nearest the line first.
function nextLock(sim, obstacles, gapOf) {
  const p = sim.player, arena = sim.mode !== 'path', hull = hullOf(sim), parts = arena && sim.boss && sim.boss.parts;
  const on = parts && sim.target, cone = on && sim.boss.cone;
  const os = on ? on.s - p.s : 0, ox = on ? on.x - p.x : 0, oy = on ? on.y - p.y : 0, ol = Math.hypot(os, ox, oy) || 1;
  let best = null, bestScore = Infinity;
  for (const e of sim.enemies) {
    if (e.proof) continue;
    let score = 0;
    if (parts && e !== sim.target) {
      if (!cone || !parts.includes(e)) continue;
      const es = e.s - p.s, ex = e.x - p.x, ey = e.y - p.y, el = Math.hypot(es, ex, ey) || 1;
      const off = Math.acos(clamp((es * os + ex * ox + ey * oy) / (el * ol), -1, 1));
      if (off > cone) continue;
      score = off / cone;
    }
    const ds = e.s - p.s, have = locksOn(p, e);
    if (have * CFG.LASER_DAMAGE >= e.hp) continue;
    if (!arena) {
      if (ds < CFG.ASSIST_NEAR || ds > (e.type === 'plate' ? CFG.PLATE_FAR : CFG.ASSIST_FAR)) continue;
      score = Math.hypot(e.x - p.x, e.y - p.y) / ((CFG.ASSIST_BASE + ds * CFG.ASSIST_SPREAD) * CFG.LOCK_WIDER);
      if (score > 1) continue;
    }
    if (have) score += 10;
    // What it is itself does not stand in the way of it: a plate's own
    // obstacle, a relay's own cover, a battle car's tower.
    const own = e.box !== undefined || e.type === 'relay' ? obstacles.filter((o) => !(e.box !== undefined ? o.index === e.box : o.relay === e.index)) : obstacles;
    if (score < bestScore && clearLine(own, p, e, gapOf) && !hullBetween(hull, p, e)) { bestScore = score; best = e; }
  }
  return best;
}

// One laser at each lock. They leave the shoulders fanned out to both sides,
// and arrive one after another.
function launch(sim) {
  const p = sim.player, n = p.locks.length, fs = p.face.s, fx = p.face.x;
  const arena = sim.mode !== 'path';
  const vs = arena ? p.vs : p.speed, perSide = Math.ceil(n / 2);
  p.locks.forEach((e, i) => {
    const side = i % 2 ? -1 : 1;
    const a = 0.35 + ((i >> 1) + 0.5) / perSide * 1.9;        // from nearly straight up, round to a little below level
    const out = side * Math.sin(a) * CFG.LASER_FAN, up = Math.cos(a) * CFG.LASER_FAN, on = CFG.LASER_FAN * 0.5;
    const s = p.s - fx * side, x = p.x + fs * side, y = p.y + 0.9;
    const flight = CFG.LASER_FLIGHT + Math.hypot(e.s - s, e.x - x, e.y - y) / CFG.LASER_SPEED + i * CFG.LASER_STAGGER;
    sim.pShots.push({
      s, x, y, ps: s, px: x, py: y,
      vs: vs + fs * on - fx * out, vx: p.vx + fx * on + fs * out, vy: p.vy + up,
      dmg: CFG.LASER_DAMAGE, kind: 'laser', off: side, home: e, flight, life: flight + CFG.LASER_COAST,
    });
  });
  sim.events.push({ type: 'lasers', n });
  p.locks = [];
  p.lockT = 0;
  p.laserCd = CFG.LASER_RECOVER;
}

// Turn a laser so that it meets `e` when its flight runs out: the steady push
// that gets it there from where it is now, worked out again every step. What
// homes on the mech is steered by this too (steerFoes(), below).
function homeIn(sh, e, dt) {
  const t = sh.flight, ds = e.s - sh.s, dx = e.x - sh.x, dy = e.y - sh.y;
  sh.flight -= dt;
  if (t <= dt * 1.5) { sh.vs = ds / dt; sh.vx = dx / dt; sh.vy = dy / dt; return false; }
  const k = 2 * dt / (t * t);
  sh.vs += k * (ds - (sh.vs - e.vs) * t);
  sh.vx += k * (dx - (sh.vx - e.vx) * t);
  sh.vy += k * (dy - (sh.vy - e.vy) * t);
  return true;                              // still on its way
}

// Each of the mech's, once a step. One whose target has gone flies straight
// on and fades.
function steer(sim, dt) {
  const arena = sim.mode === 'arena', held = sim.mode === 'held', a = sim.stage.arena, hull = hullOf(sim);
  for (const sh of sim.pShots) {
    if (sh.kind !== 'laser' || !sh.home) continue;
    const e = sh.home;
    if (!sim.enemies.includes(e)) { sh.home = null; sh.life = Math.min(sh.life, CFG.LASER_COAST); continue; }
    if (!homeIn(sh, e, dt) || held) continue;
    // The fan must not carry it out through the walls or the floor.
    const hw = arena ? Infinity : sim.stage.tubeHW(sh.s), hh = arena ? 0 : sim.stage.tubeHH(sh.s);
    const lo = arena ? a.floorY + 0.5 : -hh;
    let hi = arena ? a.topY - 0.5 : hh;
    // Nor up into the hull of a boss the mech is fighting from beneath.
    if (hull && sh.y < hull.y - hull.half[2] && inFootprint(hull, sh, 3)) hi = hull.y - hull.half[2] - 0.5;
    if (!arena) sh.vx = (clamp(sh.x + sh.vx * dt, -hw, hw) - sh.x) / dt;
    sh.vy = (clamp(sh.y + sh.vy * dt, lo, hi) - sh.y) / dt;
  }
}

// What a boss has in the air that homes on the mech: the rival's lasers, the
// walker's missiles and the battle car's, shots of sim.eShots with `home` set,
// and `coast`, how long one flies on once it has lost the mech. Once a step. A
// dash breaks them all as it begins; cover breaks each it comes between.
// cover: what can come between; room: the floor and roof that keep them in
// ({ floorY, topY }). Both are the arena's, unless the boss says (the battle car's
// fight is on the path, and nothing there is cover from its missiles).
export function steerFoes(sim, boss, dt, cover = sim.arenaObstacles, room = sim.stage.arena) {
  const p = sim.player, a = room;
  const dashed = p.dashT > boss.mechDash;
  boss.mechDash = p.dashT;
  let broken = 0;
  for (const sh of sim.eShots) {
    if (!sh.home) continue;
    if (dashed || !clearLine(cover, sh, p)) {
      sh.home = false; sh.life = sh.coast;
      broken++;
      continue;
    }
    // One that gets there and does no harm (the mech has just been hit) goes by.
    if (!homeIn(sh, p, dt)) { sh.home = false; sh.life = sh.coast; continue; }
    // The fan must not carry it out through the floor or the roof.
    sh.vy = (clamp(sh.y + sh.vy * dt, a.floorY + 0.5, a.topY - 0.5) - sh.y) / dt;
  }
  if (broken) sim.events.push({ type: 'lockbreak', n: broken, dash: dashed, s: p.s, x: p.x, y: p.y });
}

// Once a step, after the enemies have moved and before the shots do.
// obstacles: those near enough to matter.
export function stepLasers(sim, input, dt, obstacles, gapOf) {
  const p = sim.player, arena = sim.mode !== 'path';
  const pressed = !!input.lasers && !p.laserHeld;
  p.laserHeld = !!input.lasers;
  p.laserCd = Math.max(0, p.laserCd - dt);
  // A lock goes with its target, or when the mech has flown past it.
  p.locks = p.locks.filter((e) => sim.enemies.includes(e) && (arena || e.s > p.s + 2));

  if (pressed) {
    if (!online(p, 'lasers')) sim.events.push({ type: 'dry' });
    else if (p.locks.length) launch(sim);
    else sim.events.push({ type: 'nolock' });
  }
  if (online(p, 'lasers') && p.laserCd <= 0 && p.locks.length < p.laserMax) {
    const e = nextLock(sim, obstacles, gapOf);
    if (!e) p.lockT = 0;
    else {
      p.lockT += dt;
      if (p.lockT >= (locksOn(p, e) ? CFG.LOCK_AGAIN : CFG.LOCK_TIME)) {
        p.lockT = 0;
        p.locks.push(e);
        sim.events.push({ type: 'lock', n: p.locks.length, full: p.locks.length === p.laserMax, s: e.s, x: e.x, y: e.y });
      }
    }
  }
  steer(sim, dt);
}
