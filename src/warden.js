// warden.js — the stage 1 boss: the station's own machine, which hangs in the
// air over the middle of its drum and never lands. arena.js runs the fight and
// hands each step to whichever boss the arena names; this file is that boss's
// entrance, its movement and its attacks. No three.js.

import { CFG } from './config.js';
import { hurt, dropPickup } from './sim.js';
import { beamLength } from './arena.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ATTACKS = ['volley', 'cross', 'beam'];

// It comes down from the roof. With threat it takes more to bring down.
function spawn(sim, a) {
  const hp = Math.round(CFG.BOSS_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  return {
    id: sim.nextId++, type: 'boss', kind: 'warden', hp, maxHp: hp, radius: CFG.BOSS_RADIUS, score: CFG.BOSS_SCORE, salvage: CFG.SALVAGE.boss,
    s: a.cs, x: a.cx, y: a.topY - 12, ps: a.cs, px: a.cx, py: a.topY - 12,
    vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
    t: 0, orbit: Math.PI,     // starts on the gate's side of the middle
    phase: 1,
    ai: 'intro',              // 'intro' | 'idle' | 'windup' | 'attack' | 'recover'
    aiT: 2.2, attack: null, next: 0, windup: 1, charge: 0, wave: 0, shotsLeft: 0, shotCd: 0,
  };
}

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

export const warden = { spawn, step: stepBoss };
