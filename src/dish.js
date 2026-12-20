// dish.js — stage 6's mid-boss: the rival a third and last time, at the shield
// station, under the great dish that feeds the planet's shield. rival.js still
// steps its frame, as on the deck (the arena's definition marks the fight
// `duel: 'dish'`, and the rival `dish`); this file owns what is new here: what
// the rival comes back with, and what the fight does to the dish. No three.js.
//
// What it comes back with:
//   The great blade — its two forearm blades locked into one, as long as it is
//     tall, carried in its empty hand (art/rival.js, wield). With it comes the cut: it lunges in if the mech is not close, draws
//     the blade back, and a fan is marked in front of it, a third of a circle
//     CUT_REACH deep (sim.cut). The fan follows the mech, then locks; then the
//     blade goes through it, flat, at the height the rival stands or flies at.
//     What is in the fan and within CUT_HIGH of that height loses two hull.
//     Climb over it, drop under it, or be out of its reach. Low cover does not
//     stop it; the mount and the bowl (`heavy`) do. The parry does not turn it:
//     the blade is too heavy. It is slow to recover from, which is the opening.
//     In the second phase it comes twice, the second on the way back.
//   Its fins (fins.js), as in the hall, none of them warding: two fly above
//     half its hit points, and all four below.
//
// What the fight does to the dish (sim.dish). It is staged, the same every
// time, not decided by hit points:
//   Panels — every lance shot and every rush the mount or the bowl stops shakes
//     it, and a panel comes off the bowl onto a circle marked under it (sim.guns,
//     marked `panel`): over the mech if it is under the bowl, or else under
//     where it was struck. It lands PANEL_FUSE later and costs what is under it
//     a hull. Hiding behind the dish is seen to cost the dish.
//   The arm — at half, as the rival's vanes open, the feed arm over the bowl
//     breaks and comes down across the ground on a marked strip (marked `arm`),
//     and lies there as cover, long and low.
//   The fall — beaten, the rival is thrown back into the mount, wherever it
//     was; the mount gives, and the bowl comes down on a marked circle (marked
//     `bowl`). Then it lies there, the mount a stump beside it, with a repair
//     in the wreck and a power pickup by it. The rival gets up out of the
//     wreck, its fins coming back to it, looks up at the sky for a while, and
//     goes straight up. Once it has gone, where the path goes on from the
//     station (stage 6's), the way on over the far rim is open (sim.exit).
//     From the moment the rival is beaten the mech is flown (flownDish): back
//     to watch the dish come down, and out over the rim after the rival.

import { CFG } from './config.js';
import { dropPickup, hurt } from './sim.js';
import { beamDistance, beamLength, draw, turn } from './arena.js';
import { launchFins, makeFins, ready, stepFins } from './fins.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
// Threat above what the stage itself has.
const over = (sim) => Math.max(0, sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE);

// What it attacks with, by phase, in turn.
export const DISH_ATTACKS = [null, ['volley', 'rush', 'volley', 'cut'], ['swarm', 'rush', 'cut', 'volley']];

// The rival as it is here: called by rival.spawn once it has made the deck's.
// It stands at the mount's foot, facing it, with its lance on it.
export function atDish(sim, a, boss) {
  const hp = Math.round(CFG.RIVAL_HP * CFG.DISH_HP * (1 + CFG.THREAT_BOSS_HP * over(sim)));
  const [ds, dx] = CFG.DISH_START;
  Object.assign(boss, {
    hp, maxHp: hp, score: CFG.DISH_SCORE, salvage: CFG.SALVAGE.dish, dish: true,
    s: a.cs + ds, x: a.cx + dx, ps: a.cs + ds, px: a.cx + dx,
    face: { s: 1, x: 0 },
    fins: makeFins(boss), finsOut: false, volley: 0, finT: CFG.DISH_FINS, flown: 2,
    cuts: 0, end: null,
  });
  boss.fins.forEach((f) => { f.s = boss.s; f.x = boss.x; f.y = boss.y + 1.5; f.ps = f.s; f.px = f.x; f.py = f.y; });
  sim.lines = [];
  sim.stops = [];
  sim.arenaObstacles = a.cover.slice();
  sim.dish = {
    t: 0,
    panels: 0,                // how many have come off the bowl
    shookT: -1e9,             // when it last let one go
    arm: 'up',                // the feed arm: 'up' | 'falling' | 'down'
    fall: 'up',               // the dish: 'up' | 'thrown' (the rival into the mount) | 'give' | 'falling' | 'down'
    downT: -1,                // when it came down, by sim.t
    seed: (Math.imul(sim.seed | 0, 0x27D4EB2F) + 1201) >>> 0,
  };
  return boss;
}

// The dish as the fight leaves it, for a run picked up past it (escape.js): the
// arm down, the bowl down long since, and the dome out.
export function dishDown(sim) {
  sim.dish = { t: 0, panels: 0, shookT: -1e9, arm: 'down', fall: 'down', downT: sim.t - 60, seed: 0 };
  sim.exit = { open: 1 };
}

// --- Where the bowl is over the ground ----------------------------------------------
const bowls = (sim) => sim.arenaObstacles.filter((o) => o.name === 'bowl');
const mountOf = (sim) => sim.arenaObstacles.find((o) => o.name === 'mount');
// How high the bowl's underside is over (s, x), or null if it is not over it.
export function underBowl(sim, s, x) {
  let y = null;
  for (const o of sim.arenaObstacles) if (o.name === 'bowl' && s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1) y = y === null ? o.y0 : Math.min(y, o.y0);
  return y;
}

// --- The dish shaken: a panel comes off the bowl ------------------------------------
export function shake(sim, s, x, y) {
  const d = sim.dish;
  if (!d || d.fall !== 'up') return;
  sim.events.push({ type: 'dishshake', s, x, y });
  if (d.t - d.shookT < CFG.PANEL_GAP) return;
  d.shookT = d.t;
  const p = sim.player, m = mountOf(sim);
  const top = underBowl(sim, p.s, p.x);
  let ps, px;
  if (top !== null && p.y < top && !inBox(m, p.s, p.x, 0)) { ps = p.s; px = p.x; }
  else {
    // Under the bowl, near where it was struck, and not over the mount.
    let best = null, least = Infinity;
    for (const o of bowls(sim)) {
      const cs = (o.s0 + o.s1) / 2, cx = (o.x0 + o.x1) / 2;
      if (inBox(m, cs, cx, CFG.PANEL_RADIUS * 0.5)) continue;
      const far = Math.hypot(cs - s, cx - x);
      if (far < least) { least = far; best = o; }
    }
    if (!best) return;
    ps = best.s0 + (best.s1 - best.s0) * draw(d); px = best.x0 + (best.x1 - best.x0) * draw(d);
  }
  const under = underBowl(sim, ps, px), a = sim.stage.arena;
  const mark = { id: sim.nextId++, s: ps, x: px, t: CFG.PANEL_FUSE, fuse: CFG.PANEL_FUSE, r: CFG.PANEL_RADIUS, top: under === null ? a.floorY + CFG.DISH_BOWL.vertex : under, panel: d.panels++ };
  sim.guns.push(mark);
  sim.events.push({ type: 'panelmark', s: mark.s, x: mark.x, y: mark.top, panel: mark.panel });
}
const inBox = (o, s, x, grow) => !!o && s > o.s0 - grow && s < o.s1 + grow && x > o.x0 - grow && x < o.x1 + grow;

// A rush that has come to a stop against the mount or the bowl shakes it.
export function rushStopped(sim, boss) {
  const R = CFG.PLAYER_RADIUS + 0.3;
  for (const o of sim.arenaObstacles) {
    if (!o.heavy) continue;
    if (boss.s > o.s0 - R && boss.s < o.s1 + R && boss.x > o.x0 - R && boss.x < o.x1 + R && boss.y > o.y0 - R && boss.y < o.y1 + CFG.ARENA_STAND + 0.3) {
      shake(sim, boss.s, boss.x, boss.y);
      return;
    }
  }
}

// --- What comes down: panels, the arm and the bowl ------------------------------------
function markArm(sim) {
  const a = sim.stage.arena, A = CFG.DISH_ARM, R = CFG.PLAYER_RADIUS;
  const s = a.cs + A.s, x = a.cx + A.x;
  sim.guns.push({
    id: sim.nextId++, arm: true, s, x, s0: s - A.hs - R, s1: s + A.hs + R, x0: x - A.hx - R, x1: x + A.hx + R,
    t: CFG.ARM_FUSE, fuse: CFG.ARM_FUSE, top: a.floorY + CFG.DISH_BOWL.vertex + 20,
  });
  sim.dish.arm = 'falling';
  sim.events.push({ type: 'armbreak', s, x, y: a.floorY + CFG.DISH_BOWL.vertex + 20 });
}

function markFall(sim) {
  const a = sim.stage.arena, [fs, fx, r] = CFG.DISH_FALL_AT;
  sim.guns.push({ id: sim.nextId++, bowl: true, s: a.cs + fs, x: a.cx + fx, t: CFG.DISH_FALL, fuse: CFG.DISH_FALL, r, top: a.topY });
  sim.dish.fall = 'falling';
  sim.events.push({ type: 'dishmark', s: a.cs + fs, x: a.cx + fx, r });
}

// Is (s, x) in what is marked?
export const inMark = (m, s, x) => (m.x0 !== undefined ? s > m.s0 && s < m.s1 && x > m.x0 && x < m.x1 : Math.hypot(s - m.s, x - m.x) < m.r);

function stepMarks(sim, dt) {
  for (let i = sim.guns.length - 1; i >= 0; i--) {
    const m = sim.guns[i];
    m.t -= dt;
    if (m.t > 0) continue;
    sim.guns.splice(i, 1);
    land(sim, m);
  }
}

function land(sim, m) {
  const p = sim.player, a = sim.stage.arena, d = sim.dish;
  const caught = inMark(m, p.s, p.x) && p.y < m.top && p.inv <= 0 && sim.state === 'play';
  if (m.arm) {
    const A = CFG.DISH_ARM, s = a.cs + A.s, x = a.cx + A.x;
    sim.arenaObstacles = [...sim.arenaObstacles, { kind: 'box', s0: s - A.hs, s1: s + A.hs, x0: x - A.hx, x1: x + A.hx, y0: a.floorY, y1: a.floorY + A.h, name: 'arm' }];
    d.arm = 'down';
    sim.events.push({ type: 'armdown', s, x, y: a.floorY });
    if (caught) hurt(sim, CFG.ARM_DAMAGE, 'arm');
  } else if (m.bowl) {
    // The bowl lies where it fell, the mount a stump beside it.
    const [hs, hx, h] = CFG.DISH_WRECK;
    sim.arenaObstacles = sim.arenaObstacles.filter((o) => o.name !== 'bowl').map((o) => (o.name === 'mount' ? { ...o, y1: a.floorY + CFG.DISH_STUMP, name: 'stump' } : o));
    sim.arenaObstacles.push({ kind: 'box', s0: m.s - hs, s1: m.s + hs, x0: m.x - hx, x1: m.x + hx, y0: a.floorY, y1: a.floorY + h, name: 'wreck' });
    d.fall = 'down';
    d.downT = sim.t;
    sim.events.push({ type: 'dishdown', s: m.s, x: m.x, y: a.floorY });
    if (caught) hurt(sim, CFG.DISH_FALL_DAMAGE, 'dish');
    // Something to mend with, in the wreck, and power by it: the climb is hard.
    dropPickup(sim, 'repair', m.s, m.x, a.floorY + h + 3, 0);
    dropPickup(sim, 'power', m.s - hs - 6, m.x + hx * 0.5, a.floorY + 4, 0);
  } else {
    sim.events.push({ type: 'panelland', s: m.s, x: m.x, y: a.floorY, panel: m.panel });
    if (caught) hurt(sim, CFG.PANEL_DAMAGE, 'panel');
  }
}

// --- The fight, each step, before the rival's own ----------------------------------------
export function stepDish(sim, boss, dt) {
  const d = sim.dish;
  d.t += dt;
  // Two fins fly, and from half all four; they fly when it is between attacks.
  boss.flown = boss.phase === 2 ? 4 : 2;
  stepFins(sim, boss, boss, dt);
  if (!boss.finsOut && boss.ai === 'roam' && !sim.cut) {
    boss.finT -= dt;
    if (boss.finT <= 0 && ready(boss)) launchFins(sim, boss, boss);
  }
  // What the mount and the bowl stopped of its lance, last step.
  for (const { sh, o } of sim.stops) if (sh.rival && o.heavy) shake(sim, sh.s, sh.x, sh.y);
  sim.stops.length = 0;
  // At half, the arm.
  if (boss.phase === 2 && d.arm === 'up') markArm(sim);
  stepMarks(sim, dt);
}

// --- The cut ----------------------------------------------------------------------------
// Begun (rival.js, beginWindup): it lunges in first if the mech is not near.
// again: the second, on the way back.
export function beginCut(sim, boss, again) {
  const p = sim.player, ds = p.s - boss.s, dx = p.x - boss.x, flat = Math.hypot(ds, dx) || 1;
  if (!again && flat > CFG.CUT_CLOSE) {
    boss.dashT = CFG.DASH_TIME;
    boss.dashS = ds / flat; boss.dashX = dx / flat; boss.dashY = 0;
    sim.events.push({ type: 'foedash', s: boss.s, x: boss.x, y: boss.y });
  }
  sim.cut = { s: boss.s, x: boss.x, y: boss.y, ds: ds / flat, dx: dx / flat, reach: CFG.CUT_REACH, half: CFG.CUT_HALF, state: 'aim', k: 0, way: again ? -1 : 1, again: !!again, struck: false };
  boss.cuts++;
}

// The blade drawn back: the fan follows the mech from where the rival is, then locks.
export function windCut(sim, boss) {
  const cut = sim.cut, p = sim.player;
  if (cut.state === 'aim') {
    cut.s = boss.s; cut.x = boss.x; cut.y = boss.y;
    const ds = p.s - boss.s, dx = p.x - boss.x, flat = Math.hypot(ds, dx);
    if (flat > 0.5) { cut.ds = ds / flat; cut.dx = dx / flat; }
    if (boss.aiT <= CFG.CUT_LOCK) { cut.state = 'lock'; sim.events.push({ type: 'cutlock', s: cut.s, x: cut.x, y: cut.y }); }
  }
  if (boss.aiT <= 0) {
    cut.state = 'cut'; cut.k = 0;
    sim.events.push({ type: 'cut', s: cut.s, x: cut.x, y: cut.y, ds: cut.ds, dx: cut.dx, way: cut.way });
    return true;
  }
  return false;
}

// Through the fan. True once the blade is through.
export function swingCut(sim, boss, dt) {
  const cut = sim.cut, p = sim.player;
  const k0 = cut.k;
  cut.k = Math.min(1, cut.k + dt / CFG.CUT_SWEEP);
  const a0 = cut.way * (2 * k0 - 1) * cut.half, a1 = cut.way * (2 * cut.k - 1) * cut.half;
  if (!cut.struck && sim.state === 'play' && p.inv <= 0 && p.dashInv <= 0 && cutHits(sim, cut, p, Math.min(a0, a1), Math.max(a0, a1))) {
    cut.struck = true;
    hurt(sim, CFG.CUT_DAMAGE, 'cut');
  }
  return cut.k >= 1;
}

// Where in the fan a point is: its angle round from the middle (to the right
// is positive), how far it is, flat, and how far off its height. The blade
// itself is at `bladeAngle`.
export function fanAngle(cut, q) {
  const ws = q.s - cut.s, wx = q.x - cut.x;
  return Math.atan2(cut.ds * wx - cut.dx * ws, cut.ds * ws + cut.dx * wx);
}
export const bladeAngle = (cut) => cut.way * (2 * cut.k - 1) * cut.half;

// Is the mech (or anything its size) in the fan, between the angles lo and
// hi, at the blade's height, in its reach?
export function inFan(cut, q, lo = -cut.half, hi = cut.half) {
  if (Math.abs(q.y - cut.y) > CFG.CUT_HIGH) return false;
  const d = Math.hypot(q.s - cut.s, q.x - cut.x);
  if (d > cut.reach + CFG.PLAYER_HIT) return false;
  if (d < CFG.PLAYER_HIT + 0.5) return true;
  const ang = fanAngle(cut, q), w = Math.asin(Math.min(1, CFG.PLAYER_HIT / d));
  return ang + w >= lo && ang - w <= hi;
}

// ...and is nothing heavy in the way, flat at the blade's height?
const LINE = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0 };
export function cutHits(sim, cut, q, lo = -cut.half, hi = cut.half) {
  if (!inFan(cut, q, lo, hi)) return false;
  const ws = q.s - cut.s, wx = q.x - cut.x, d = Math.hypot(ws, wx);
  if (d < 1e-3) return true;
  LINE.s = cut.s; LINE.x = cut.x; LINE.y = cut.y; LINE.ds = ws / d; LINE.dx = wx / d; LINE.dy = 0;
  return beamLength(sim.arenaObstacles.filter((o) => o.heavy), LINE, d) >= d - 1e-6;
}

// --- The end ------------------------------------------------------------------------------
// Beaten: thrown back into the mount, which gives; the bowl comes down; it gets
// up out of the wreck, looks up, and goes, straight up. (rival.leave hands over.)
export function leaveDish(sim, boss, dt) {
  const a = sim.stage.arena, d = sim.dish, STAND = CFG.ARENA_STAND;
  boss.ps = boss.s; boss.px = boss.x; boss.py = boss.y;
  boss.flash = Math.max(0, boss.flash - dt);
  if (!boss.end) {
    // Where it strikes the mount: the nearest of its faces, at its height.
    const m = mountOf(sim), R = CFG.PLAYER_RADIUS + 0.2;
    let ts = clamp(boss.s, m.s0 - R, m.s1 + R), tx = clamp(boss.x, m.x0 - R, m.x1 + R);
    if (ts > m.s0 - R && ts < m.s1 + R && tx > m.x0 - R && tx < m.x1 + R) {
      const out = [[m.s0 - R - ts, 's'], [m.s1 + R - ts, 's'], [m.x0 - R - tx, 'x'], [m.x1 + R - tx, 'x']].sort((u, v) => Math.abs(u[0]) - Math.abs(v[0]))[0];
      if (out[1] === 's') ts += out[0]; else tx += out[0];
    }
    const ty = clamp(boss.y, a.floorY + STAND + 2, m.y1 - 6);
    boss.end = { t: 0, from: { s: boss.s, x: boss.x, y: boss.y }, to: { s: ts, x: tx, y: ty }, rose: false };
    Object.assign(boss, { ai: 'gone', aiT: 1, rushing: false, parried: false, charge: 0, hold: false, dashT: 0, attack: null, grounded: false });
    for (const f of boss.fins) if (f.state !== 'gone') { f.state = 'fall'; f.docked = false; f.line = null; f.vy = 0; }
    boss.finsOut = false;
    sim.lines.length = 0;
    sim.cut = null;
    d.fall = 'thrown';
    sim.events.push({ type: 'thrown', s: boss.s, x: boss.x, y: boss.y });
  }
  const E = boss.end;
  E.t += dt;
  stepFins(sim, boss, boss, dt);
  stepMarks(sim, dt);

  if (d.fall === 'thrown') {
    // Carried back by its reel, its back to the mount, in an arc.
    const k = Math.min(1, E.t / CFG.DISH_THROWN), e = 1 - (1 - k) * (1 - k);
    const ds = E.to.s - E.from.s, dx = E.to.x - E.from.x;
    boss.s = E.from.s + ds * e; boss.x = E.from.x + dx * e;
    boss.y = E.from.y + (E.to.y - E.from.y) * e + Math.sin(k * Math.PI) * 4;
    const l = Math.hypot(ds, dx);
    if (l > 0.5) { boss.face.s = -ds / l; boss.face.x = -dx / l; }
    if (k >= 1) {
      d.fall = 'give';
      E.giveT = E.t;
      boss.ai = 'down';
      sim.events.push({ type: 'mountgive', s: boss.s, x: boss.x, y: boss.y });
    }
  } else {
    if (d.fall === 'give' && E.t - E.giveT >= CFG.DISH_GIVE) markFall(sim);
    if (d.fall !== 'down' || sim.t - d.downT < CFG.DISH_UP) {
      // It lies at the mount's foot, down onto the floor.
      boss.vy = boss.grounded ? 0 : Math.max(boss.vy - 60 * dt, -45);
      boss.y = Math.max(a.floorY + STAND, boss.y + boss.vy * dt);
      if (boss.y <= a.floorY + STAND + 1e-6 && !boss.grounded) { boss.grounded = true; boss.groundY = a.floorY; sim.events.push({ type: 'foeland', s: boss.s, x: boss.x, y: a.floorY, hard: 1.5 }); }
    } else if (sim.t - d.downT < CFG.DISH_UP + CFG.DISH_LOOK) {
      // Up out of the wreck, onto what is under it, and it looks up.
      if (!E.rose) {
        E.rose = true; boss.ai = 'look';
        for (const f of boss.fins) if (f.state === 'fall' || f.state === 'lie') { f.state = 'home'; f.docked = false; }
        sim.events.push({ type: 'aceup', s: boss.s, x: boss.x, y: boss.y, away: true });
      }
      let ground = a.floorY;
      for (const o of sim.arenaObstacles) if (boss.s > o.s0 - 1 && boss.s < o.s1 + 1 && boss.x > o.x0 - 1 && boss.x < o.x1 + 1 && o.y0 <= a.floorY + 1e-6) ground = Math.max(ground, o.y1);
      boss.y += (ground + STAND - boss.y) * ease(4, dt);
      boss.groundY = ground; boss.grounded = true;
    } else {
      // Straight up, with its lance slung, and it does not look at the mech.
      if (boss.act !== 'away') { boss.act = 'away'; boss.ai = 'gone'; boss.aiT = 0; boss.grounded = false; sim.events.push({ type: 'foetakeoff', s: boss.s, x: boss.x, y: boss.y }); }
      boss.vy = Math.min(CFG.RIVAL_LEAVE_SPEED, boss.vy + CFG.ARENA_ACCEL * dt);
      boss.y += boss.vy * dt;
      if (boss.y > a.topY + 40 && !boss.gone) {
        boss.gone = true;
        sim.events.push({ type: 'rivalgone', s: boss.s, x: boss.x, y: boss.y });
        // Where the path goes on from the station, the way on is open: over the far rim (arena.js).
        if (a.exitS) sim.exit = { open: 1 };
      }
    }
    boss.vs = 0; boss.vx = 0;
  }
  boss.speed = Math.hypot(boss.vs, boss.vx, boss.vy);
  if (!boss.gone) sim.clearT = Math.max(sim.clearT, 0.6);
}

// --- The way on ---------------------------------------------------------------------------
// From the moment the rival is beaten the mech is no longer the player's
// (rival.flown): the dish is coming down, and there is one way on. It is flown
// in one go, with no stops and no turning back:
//   Back, to watch — away from the mount and from under the bowl, round them
//     if they are in the way (one circle about the two, until the bowl is
//     down), to a place on the gate's side in line with what the wreck will
//     leave (DISH_OUT_WATCH), slowing into it. It faces the rival all the
//     while, as it did in the fight, so it backs off looking at it.
//   Out — as the rival takes off it goes after it: over what the wreck left
//     lying, the nearest the gate first (the power by it and the repair on
//     it), slowly enough for each to be drawn up to it, and then faster, out
//     over the middle of the far rim, where the path takes it (arena.js).
//     What it has gone by it does not go back for.
// It asks for a velocity, and what it asks for changes only so fast
// (DISH_OUT_EASE, DISH_OUT_ACCEL), from what the mech was doing when the fight ended; and it
// turns no faster than DISH_OUT_TURN, slower the nearer it is to facing right.
// So it neither starts nor stops nor turns in a moment. boss.out is what it
// asks for, as parts of the mech's top speed.
export function flownDish(sim, boss) {
  const p = sim.player, a = sim.stage.arena, d = sim.dish, top = CFG.ARENA_SPEED, high = a.floorY + CFG.DISH_OUT_Y;
  const [toWatch, overPick, away] = CFG.DISH_OUT_PACE;
  if (!boss.out) {
    const v = Math.max(1, Math.hypot(p.vs, p.vx, p.vy) / top);
    boss.out = { s: p.vs / top / v, x: p.vx / top / v, y: p.vy / top / v };
  }
  const out = boss.out;
  let ts, tx, ty = high, pace, ls, lx;        // where to, how fast, and what it faces
  if (boss.act !== 'away') {
    ts = a.cs + CFG.DISH_OUT_WATCH[0]; tx = a.cx + CFG.DISH_OUT_WATCH[1];
    ls = boss.s; lx = boss.x;
    pace = Math.min(toWatch, Math.hypot(ts - p.s, tx - p.x) / CFG.DISH_OUT_SLOW);
    if (d.fall !== 'down') {
      // The mount, and where the bowl comes down: one circle about the two.
      const M = CFG.DISH_MOUNT, [fs, fx, fr] = CFG.DISH_FALL_AT, mr = M.half * Math.SQRT2, gap = Math.hypot(fs - M.s, fx - M.x);
      const r = (gap + mr + fr) / 2, k = (r - mr) / gap, R = r + CFG.DISH_OUT_CLEAR;
      const zs = a.cs + M.s + (fs - M.s) * k, zx = a.cx + M.x + (fx - M.x) * k;
      const cs = zs - p.s, cx = zx - p.x, cd = Math.hypot(cs, cx);
      if (cd < R) {
        // In it: out as fast as it goes. Straight to its place if the mount
        // is not in the way, and if it is, straight away from the mount.
        const ms = p.s - (a.cs + M.s), mx = p.x - (a.cx + M.x), ml = Math.hypot(ms, mx);
        const ws = ts - p.s, wx = tx - p.x, wl = Math.hypot(ws, wx) || 1, along = -(ms * ws + mx * wx) / wl;
        if (along > 0 && along < wl && Math.abs(ms * wx - mx * ws) / wl < mr + CFG.DISH_OUT_CLEAR) { ts = p.s + (ml > 0.5 ? ms / ml : -1) * 40; tx = p.x + (ml > 0.5 ? mx / ml : 0) * 40; }
        pace = 1;
      } else {
        // Out of it, with it in the way: round it, on the side the place is.
        const ws = ts - p.s, wx = tx - p.x, wl = ws * ws + wx * wx, u = wl > 0 ? clamp((cs * ws + cx * wx) / wl, 0, 1) : 0;
        if (Math.hypot(cs - ws * u, cx - wx * u) < R) {
          const side = cs * wx - cx * ws < 0 ? -1 : 1, to = Math.atan2(cx, cs) + side * Math.asin(Math.min(1, (R + 2) / cd));
          ts = p.s + Math.cos(to) * 40; tx = p.x + Math.sin(to) * 40;
          pace = toWatch;
        }
      }
      // On the bowl, or up beside it: over the top of all of it first, and then away.
      let crest = -Infinity, by = false, under = false;
      for (const o of sim.arenaObstacles) {
        if (o.name !== 'bowl') continue;
        crest = Math.max(crest, o.y1);
        if (p.s > o.s0 - 3 && p.s < o.s1 + 3 && p.x > o.x0 - 3 && p.x < o.x1 + 3) { if (o.y0 > p.y) under = true; else by = true; }
      }
      if (by && !under && p.y > high + 4) { ty = crest + CFG.ARENA_STAND + 3; if (p.y < ty - 2) pace = 0; }
    }
  } else {
    // What is lying ahead, the nearest the gate first; then the rim, once it is open.
    let pick = null;
    for (const u of sim.pickups) if (u.s > p.s - 1 && Math.hypot(u.s - a.cs, u.x - a.cx) < a.radius && (!pick || u.s < pick.s)) pick = u;
    const open = !!sim.exit && sim.exit.open >= 1;
    if (pick) { ts = pick.s; tx = pick.x; pace = overPick; }
    else if (open) { ts = a.exitS + 20; tx = a.cx; pace = away; }
    else { ts = a.exitS - 40; tx = a.cx; pace = Math.min(toWatch, Math.max(0, ts - p.s) / CFG.DISH_OUT_SLOW); }
    ls = ts; lx = tx;
  }
  // It turns to what it faces: quicker the further off it is, and no quicker than DISH_OUT_TURN.
  const fs = ls - p.s, fx = lx - p.x, fl = Math.hypot(fs, fx);
  if (fl > 3) {
    const off = Math.abs(Math.atan2(p.face.s * fx - p.face.x * fs, p.face.s * fs + p.face.x * fx));
    turn(p.face, fs / fl, fx / fl, Math.min(CFG.DISH_OUT_TURN, off * CFG.DISH_OUT_EASE) * CFG.STEP);
  }
  // What it asks for comes round to what it wants, and is handed over as the stick would be: along its facing and across it.
  // (Right over what it is taking, it keeps the way it is going: that is coming up to it.)
  let ds = ts - p.s, dx = tx - p.x, dl = Math.hypot(ds, dx);
  if (boss.act === 'away' && dl < 8) { ds = out.s; dx = out.x; dl = Math.hypot(ds, dx); }
  dl = dl || 1;
  const as = ds / dl * pace - out.s, ax = dx / dl * pace - out.x, ay = clamp((ty - p.y) / 10, -0.6, 0.6) - out.y;
  const k = Math.min(ease(CFG.DISH_OUT_EASE, CFG.STEP), CFG.DISH_OUT_ACCEL / top * CFG.STEP / (Math.hypot(as, ax, ay) || 1));
  out.s += as * k; out.x += ax * k; out.y += ay * k;
  return { throttle: out.s * p.face.s + out.x * p.face.x, x: out.x * p.face.s - out.s * p.face.x, y: out.y };
}

// --- What the HUD's box says of it --------------------------------------------------------
// The most pressing first, or null: { what: 'cut' (the fan is marked: t, the
// seconds to the cut) | 'fins' (a line locked on the mech) | 'aim' (lines
// following it), safe: clear of it }. The circles and the strip it has with
// the deck's guns' (sim.guns, under the names the marks have).
export function dishWarning(sim) {
  const p = sim.player, boss = sim.boss;
  // The rival gone and the dome out: the way on is over the far rim.
  if (!boss && sim.exit && sim.stage.arena.rim) return { what: 'out', m: Math.max(0, sim.stage.arena.exitS - p.s), safe: false };
  const cut = sim.cut;
  if (cut && boss) {
    const t = cut.state === 'cut' ? 0 : Math.max(0, boss.aiT);
    return { what: 'cut', t, safe: !cutHits(sim, cut, p) };
  }
  const R = CFG.FIN_RADIUS + CFG.PLAYER_HIT;
  const locked = sim.lines.filter((L) => L.state === 'lock');
  if (locked.length) return { what: 'fins', t: 0, safe: !locked.some((L) => beamDistance(L, p) < R + 0.5) };
  if (sim.lines.some((L) => L.state === 'aim')) return { what: 'aim', t: 0, safe: false };
  return null;
}
