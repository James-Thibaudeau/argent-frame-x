// rival.js — the rival ace's frame, as a boss: a machine the size of the
// player's mech that moves by the mech's own rules. It flies at the mech's
// speed, lands on the floor or on a piece of cover and runs, takes off again,
// and sidesteps with the mech's dash. It does not circle the middle of its
// arena as the warden does: it keeps its distance from the mech, circles it,
// and comes after it. arena.js runs the fight; this file is the rival's
// entrance and its movement. Its attacks are still to be written. No three.js.
//
// It is hard to hit only because it moves. The mech's shots are led in a
// straight line, and a sidestep takes it out of their way.

import { CFG } from './config.js';
import { confine, solid } from './arena.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Its own run of random numbers, begun from the simulation's seed, so that a
// fight is the same every time whatever else has drawn numbers before it.
function draw(boss) {
  boss.seed = (Math.imul(boss.seed, 1664525) + 1013904223) >>> 0;
  return boss.seed / 4294967296;
}
const between = (boss, [least, most]) => least + (most - least) * draw(boss);

// It is waiting on the deck, past the middle, facing the gate.
function spawn(sim, a) {
  const hp = Math.round(CFG.RIVAL_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  const s = a.cs + CFG.RIVAL_START, x = a.cx, y = a.floorY + CFG.ARENA_STAND;
  const boss = {
    id: sim.nextId++, type: 'boss', kind: 'rival', hp, maxHp: hp, radius: CFG.RIVAL_RADIUS, score: CFG.RIVAL_SCORE, salvage: CFG.SALVAGE.rival,
    s, x, y, ps: s, px: x, py: y,
    vs: 0, vx: 0, vy: 0, speed: 0, flash: 0, fireCd: 0,
    face: { s: -1, x: 0 },    // which way it faces, flat: at the mech
    grounded: true, groundY: a.floorY, stride: 0,
    dashT: 0, dashS: 0, dashX: 0, dashY: 0,
    t: 0, phase: 1,
    ai: 'intro',              // 'intro' (it stands and waits) | 'roam'
    aiT: CFG.RIVAL_INTRO, attack: null, charge: 0, windup: 1,
    seed: (Math.imul(sim.seed | 0, 0x9E3779B1) + 97) >>> 0,
    turn: 1,                  // which way round the mech it is circling: 1 or -1
    turnT: 0,                 // seconds until it may go the other way
    dodgeT: 0,                // ...until its next sidestep
    flying: false,            // what it means to be doing: in the air, or on its feet
    planT: 0,                 // ...and for how much longer
    height: 0,                // how high over the floor it means to fly
    stuck: 0,                 // seconds it has been getting nowhere
  };
  boss.turn = draw(boss) < 0.5 ? 1 : -1;
  boss.turnT = between(boss, CFG.RIVAL_TURN);
  boss.dodgeT = between(boss, CFG.RIVAL_DODGE);
  boss.planT = between(boss, CFG.RIVAL_GROUND) * 0.5;
  boss.height = between(boss, CFG.RIVAL_HEIGHT);
  return boss;
}

function step(sim, boss, dt) {
  const p = sim.player, a = sim.stage.arena;
  boss.ps = boss.s; boss.px = boss.x; boss.py = boss.y;
  boss.flash = Math.max(0, boss.flash - dt);
  boss.t += dt;

  // It keeps turned towards the mech.
  const ds = p.s - boss.s, dx = p.x - boss.x, flat = Math.hypot(ds, dx);
  if (flat > 3) { boss.face.s = ds / flat; boss.face.x = dx / flat; }
  const fs = boss.face.s, fx = boss.face.x;      // forward, flat
  const rs = -fx, rx = fs;                       // right, flat

  // --- What it wants: a direction, as the mech's stick would give it ----------
  let ws = 0, wx = 0, wy = 0;
  boss.aiT -= dt;
  if (boss.ai === 'intro') {
    if (boss.aiT <= 0) boss.ai = 'roam';
  } else {
    // In the air for a while, then on its feet for a while.
    boss.planT -= dt;
    if (boss.planT <= 0) {
      boss.flying = !boss.flying;
      boss.planT = between(boss, boss.flying ? CFG.RIVAL_AIR : CFG.RIVAL_GROUND);
      if (boss.flying) boss.height = between(boss, CFG.RIVAL_HEIGHT);
    }
    // Round the mech one way, then the other.
    boss.turnT -= dt;
    if (boss.turnT <= 0) { boss.turn = -boss.turn; boss.turnT = between(boss, CFG.RIVAL_TURN); }
    // In to its distance or out to it, and round.
    const near = clamp((flat - CFG.RIVAL_RANGE) / 10, -1, 1);
    ws = fs * near + rs * boss.turn * 0.9; wx = fx * near + rx * boss.turn * 0.9;
    // Not along the edge of the arena: it turns in before it gets there.
    const cs = boss.s - a.cs, cx = boss.x - a.cx, cd = Math.hypot(cs, cx), edge = clamp((cd - (a.radius - 22)) / 12, 0, 1);
    if (edge > 0) { ws -= cs / cd * edge * 1.5; wx -= cx / cd * edge * 1.5; }
    // Up to its height, or down onto whatever is under it.
    wy = boss.flying ? clamp((a.floorY + boss.height - boss.y) / 4, -1, 1) : boss.grounded ? 0 : -1;
    const wl = Math.hypot(ws, wx, wy);
    if (wl > 1) { ws /= wl; wx /= wl; wy /= wl; }

    // A sidestep: the mech's own dash, across the line between them.
    boss.dodgeT -= dt;
    if (boss.dodgeT <= 0 && boss.dashT <= 0) {
      boss.dodgeT = between(boss, CFG.RIVAL_DODGE);
      // More often the way it is going than back the way it came.
      if (draw(boss) < 0.3) { boss.turn = -boss.turn; boss.turnT = between(boss, CFG.RIVAL_TURN); }
      boss.dashT = CFG.DASH_TIME;
      boss.dashS = rs * boss.turn; boss.dashX = rx * boss.turn; boss.dashY = 0;
      sim.events.push({ type: 'foedash', s: boss.s, x: boss.x, y: boss.y });
    }
  }

  // --- Velocity: the mech's rules -----------------------------------------------
  if (boss.dashT > 0) {
    boss.dashT -= dt;
    const v = boss.dashT > 0 ? CFG.ARENA_DASH_SPEED : CFG.ARENA_SPEED;
    boss.vs = boss.dashS * v; boss.vx = boss.dashX * v; boss.vy = boss.dashY * v;
  } else {
    const top = CFG.ARENA_SPEED;
    let dvs = ws * top - boss.vs, dvx = wx * top - boss.vx, dvy = wy * top - boss.vy;
    const dl = Math.hypot(dvs, dvx, dvy), maxDv = (boss.grounded ? CFG.ARENA_RUN_ACCEL : CFG.ARENA_ACCEL) * dt;
    if (dl > maxDv) { dvs *= maxDv / dl; dvx *= maxDv / dl; dvy *= maxDv / dl; }
    boss.vs += dvs; boss.vx += dvx; boss.vy += dvy;
  }
  boss.s += boss.vs * dt; boss.x += boss.vx * dt; boss.y += boss.vy * dt;

  // --- The arena's shell and floor; cover -----------------------------------------
  const fall = -boss.vy;
  confine(boss, a);
  const ground = solid(boss, a, sim.arenaObstacles);
  boss.speed = Math.hypot(boss.vs, boss.vx, boss.vy);

  // Getting nowhere against a piece of cover: go round the other way, and over it.
  const wanted = Math.hypot(ws, wx);
  boss.stuck = wanted > 0.5 && Math.hypot(boss.vs, boss.vx) < CFG.ARENA_SPEED * 0.3 ? boss.stuck + dt : 0;
  if (boss.stuck > 0.35) {
    boss.stuck = 0;
    boss.turn = -boss.turn; boss.turnT = between(boss, CFG.RIVAL_TURN);
    if (!boss.flying) { boss.flying = true; boss.planT = between(boss, CFG.RIVAL_AIR); boss.height = between(boss, CFG.RIVAL_HEIGHT); }
  }

  // --- Landing, running, taking off ----------------------------------------------
  const down = ground !== null;
  if (down && !boss.grounded) sim.events.push({ type: 'foeland', s: boss.s, x: boss.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && boss.grounded) sim.events.push({ type: 'foetakeoff', s: boss.s, x: boss.x, y: boss.groundY });
  boss.grounded = down;
  if (down) {
    boss.groundY = ground;
    const before = Math.floor(boss.stride / CFG.ARENA_STRIDE);
    boss.stride += Math.hypot(boss.vs, boss.vx) * dt;
    if (Math.floor(boss.stride / CFG.ARENA_STRIDE) !== before) sim.events.push({ type: 'foestep', s: boss.s, x: boss.x, y: ground });
  }
}

export const rival = { spawn, step };
