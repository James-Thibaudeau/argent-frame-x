// rival.js — the rival ace's frame, as a boss: a machine the size of the
// player's mech that moves by the mech's own rules. It flies at the mech's
// speed, lands on the floor or on a piece of cover and runs, takes off again,
// and sidesteps with the mech's dash. It does not circle the middle of its
// arena as the warden does: it keeps its distance from the mech, circles it,
// and comes after it. arena.js runs the fight; this file is the rival's
// entrance, its movement, its attacks and its leaving. No three.js.
//
// It is hard to hit only because it moves. The mech's shots are led in a
// straight line, and a sidestep takes it out of their way.
//
// Two attacks to begin with, in turn, each with a wind-up that can be seen and heard:
//   volley — a sidestep, then shots from its lance, alternately led and not,
//            so neither standing still nor flying straight is safe;
//   rush   — it stops, and a line from it to the mech is shown. The line
//            follows the mech, then locks, then the rival comes down it with
//            its blades out, and carries on a little past. Every other rush
//            is aimed at where the mech will be if it keeps going, so that
//            keeping going is not always the answer. Cover stops the line and
//            the rush. Afterwards it is open for a moment: it skids to a
//            stop and stands there, slow to turn.
// The line is sim.beam, as the warden's beam is, marked `rush`; it never fires.
//
// The parry: the mech's blade cutting as the rush comes into its reach meets
// the rival's (blade.js marks it `parried`). Neither is hurt, both are thrown
// back, and the rival is open for longer.
//
// The second phase, from half its hit points down. It finishes what it is
// doing, stands for a moment while its vanes open, and from then on everything
// is quicker, and:
//   rush   — comes twice: it skids round and a second line follows the first.
//            A parry ends it, and so does getting behind cover, where the
//            second has no clear line;
//   swarm  — a new attack: waves of homing lasers from its back. A dash breaks
//            the hold of every one in the air, and cover that of each it comes
//            between; they then fly straight on;
//   guns   — all the while, the ship's guns drop shells onto circles marked
//            on the deck (sim.guns). A shell comes straight down, so height,
//            cover and a dash's safety are no help: be out of the circle.
//
// It is not destroyed. With no hit points left it reels, then leaves through
// the shield (it is marked `leaves`; see arena.js).
//
// Stage 4's hall fight (hall.js) runs this same frame, marked `hall`: there its
// phase is the hall's to set, it has no guns, and it holds off while its fins
// are out (`hold`).
//
// Stage 6's duel at the dish runs it too, marked `dish` (dish.js): its fins
// fly as in the hall, it has no guns, its turns of attacks include the cut
// (the great blade), and beaten it does not reel off through the shield but
// is thrown into the dish's mount (leaveDish).

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { between, confine, draw, solid, reachLength } from './arena.js';
import { steerFoes } from './lasers.js';
import { DISH_ATTACKS, atDish, beginCut, flownDish, leaveDish, rushStopped, stepDish, swingCut, windCut } from './dish.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ATTACKS = [null, ['volley', 'rush'], ['swarm', 'rush', 'volley']];     // by phase, in turn

// It is waiting on the deck, past the middle, facing the gate.
function spawn(sim, a) {
  const hp = Math.round(CFG.RIVAL_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  const s = a.cs + CFG.RIVAL_START, x = a.cx, y = a.floorY + CFG.ARENA_STAND;
  const boss = {
    id: sim.nextId++, type: 'boss', kind: 'rival', hp, maxHp: hp, radius: CFG.RIVAL_RADIUS, score: CFG.RIVAL_SCORE, salvage: CFG.SALVAGE.rival,
    leaves: true,             // beaten, it is not destroyed
    s, x, y, ps: s, px: x, py: y,
    vs: 0, vx: 0, vy: 0, speed: 0, flash: 0, fireCd: 0,
    face: { s: -1, x: 0 },    // which way it faces, flat: at the mech
    grounded: true, groundY: a.floorY, stride: 0,
    dashT: 0, dashS: 0, dashX: 0, dashY: 0,
    t: 0, phase: 1,
    // 'intro' (it stands and waits) | 'roam' | 'windup' | 'attack' | 'recover'
    // | 'open' (after a rush) | 'shift' (its vanes opening, into the second
    // phase) | 'wheel' (between two rushes) | 'gone' (beaten, and leaving)
    ai: 'intro',
    aiT: CFG.RIVAL_INTRO, attack: null, next: 0, charge: 0, windup: 1,
    restT: 1,                 // seconds until its next attack
    shotsLeft: 0, shotCd: 0,
    rushes: 0,                // how many it has made: every other one is led
    lead: 0, rushLeft: 0,     // this rush: led or not, and how far it has still to go
    again: false,             // ...and whether another follows it
    waves: 0, waveT: 0,       // the swarm: waves still to come, and seconds until the next
    mechDash: 0,              // how much was left of the mech's dash a step ago, to see one begin
    salvo: 0, gunT: 0,        // the ship's guns: shells called so far, and seconds until the next
    rushing: false,           // it is coming down its line (blade.js reads this)
    parried: false,           // ...and the mech's blade has met it (blade.js sets this)
    struck: false,            // this rush has hurt the mech
    reeling: false,           // open because it was parried
    seed: (Math.imul(sim.seed | 0, 0x9E3779B1) + 97) >>> 0,
    turn: 1,                  // which way round the mech it is circling: 1 or -1
    turnT: 0,                 // seconds until it may go the other way
    dodgeT: 0,                // ...until its next sidestep
    flying: false,            // what it means to be doing: in the air, or on its feet
    planT: 0,                 // ...and for how much longer
    height: 0,                // how high over the floor it means to fly
    stuck: 0,                 // seconds it has been getting nowhere
    shell: false,             // leaving: it is through the shield
  };
  boss.turn = draw(boss) < 0.5 ? 1 : -1;
  boss.turnT = between(boss, CFG.RIVAL_TURN);
  boss.dodgeT = between(boss, CFG.RIVAL_DODGE);
  boss.planT = between(boss, CFG.RIVAL_GROUND) * 0.5;
  boss.height = between(boss, CFG.RIVAL_HEIGHT);
  // At the dish it is the third fight's (dish.js).
  if (a.duel === 'dish') atDish(sim, a, boss);
  return boss;
}

// A sidestep: the mech's own dash, across the line between the two.
function sidestep(sim, boss) {
  boss.dashT = CFG.DASH_TIME;
  boss.dashS = -boss.face.x * boss.turn; boss.dashX = boss.face.s * boss.turn; boss.dashY = 0;
  sim.events.push({ type: 'foedash', s: boss.s, x: boss.x, y: boss.y });
}

// How much of a first phase's time something takes now.
const quick = (boss, what) => (boss.phase === 2 ? CFG.RIVAL_QUICK[what] : 1);

// again: this is the second of two rushes (or cuts), and its warning is shorter.
function beginWindup(sim, boss, attack, again = false) {
  boss.ai = 'windup';
  boss.attack = attack;
  boss.aiT = boss.windup = again ? (attack === 'cut' ? CFG.CUT_AGAIN : CFG.RIVAL_AGAIN) : CFG.RIVAL_WINDUP[attack] * quick(boss, 'windup');
  sim.events.push({ type: 'windup', attack, time: boss.windup, again });
  if (attack === 'cut') beginCut(sim, boss, again);
  if (attack === 'rush') {
    boss.again = boss.phase === 2 && !again;
    boss.lead = boss.rushes++ % 2;
    sim.beam = { s: boss.s, x: boss.x, y: boss.y, ds: boss.face.s, dx: boss.face.x, dy: 0, len: 0, state: 'aim', rush: true };
    aimRush(sim, boss);
  }
}

// Where the mech will be when a rush gets to it, if it keeps on as it is
// going. The mech's controls turn with it as it faces the rival, so "as it is
// going" is round the rival and in or out, not a straight line: a held strafe
// is a circle, and one that tightens as the rival comes. So the meeting is
// played forward, a few times over, each time with the rush aimed at where
// the last one found the mech.
function meeting(sim, boss, wait, out) {
  const p = sim.player, H = 1 / 60;
  const es = p.s - boss.s, ex = p.x - boss.x, flat = Math.hypot(es, ex) || 1;
  const away = (p.vs * es + p.vx * ex) / flat, round = (p.vx * es - p.vs * ex) / flat;
  out.s = p.s; out.x = p.x; out.y = p.y;
  for (let pass = 0; pass < 4; pass++) {
    const ts = out.s - boss.s, tx = out.x - boss.x, ty = out.y - boss.y, tl = Math.hypot(ts, tx, ty) || 1;
    let ms = p.s, mx = p.x, my = p.y, best = Infinity;
    for (let t = 0; t < wait + 1.2; t += H) {
      const gone = CFG.RIVAL_RUSH_SPEED * Math.max(0, t - wait);
      const rs = boss.s + ts / tl * gone, rx = boss.x + tx / tl * gone, ry = boss.y + ty / tl * gone;
      const us = ms - rs, ux = mx - rx, ul = Math.hypot(us, ux), d = Math.hypot(us, ux, my - ry);
      if (d < best) { best = d; out.s = ms; out.x = mx; out.y = my; }
      if (gone > tl + CFG.RIVAL_RUSH_PAST) break;
      if (ul > 0.5) { ms += (us * away - ux * round) / ul * H; mx += (ux * away + us * round) / ul * H; }
      my += p.vy * H;
    }
  }
  return out;
}
const MEET = { s: 0, x: 0, y: 0 };

// Point the rush's line: at the mech, or (a led rush) at where it will be.
// The line stops short of the first piece of cover in the way, of the floor,
// and of the arena's edge.
function aimRush(sim, boss) {
  const p = sim.player, a = sim.stage.arena, beam = sim.beam, R = CFG.PLAYER_RADIUS;
  beam.s = boss.s; beam.x = boss.x; beam.y = boss.y;
  const at = boss.lead ? meeting(sim, boss, Math.max(0, boss.aiT), MEET) : p;
  const ds = at.s - boss.s, dx = at.x - boss.x;
  const dy = Math.max(a.floorY + CFG.ARENA_STAND, at.y) - boss.y, d = Math.hypot(ds, dx, dy);
  if (d < 1) return;
  beam.ds = ds / d; beam.dx = dx / d; beam.dy = dy / d;
  let len = Math.min(d + CFG.RIVAL_RUSH_PAST, reachLength(sim.arenaObstacles, beam) - 0.05);
  if (beam.dy < -1e-6) len = Math.min(len, (boss.y - (a.floorY + CFG.ARENA_STAND)) / -beam.dy);
  // As far as the edge: where the line leaves a ball (or, for a drum, a tube) a little inside it.
  const os = boss.s - a.cs, ox = boss.x - a.cx, oy = a.shape === 'dome' ? boss.y - a.floorY : 0, ey = a.shape === 'dome' ? beam.dy : 0;
  const A2 = beam.ds * beam.ds + beam.dx * beam.dx + ey * ey, B = os * beam.ds + ox * beam.dx + oy * ey;
  const C = os * os + ox * ox + oy * oy - (a.radius - R - 1) ** 2;
  if (A2 > 1e-9) len = Math.min(len, (-B + Math.sqrt(Math.max(0, B * B - A2 * C))) / A2);
  beam.len = Math.max(0, len);
}

// The rush (or the cut) is over, however it ended: it is open, for `time`.
function open(sim, boss, parried, time = parried ? CFG.RIVAL_OPEN_PARRIED : CFG.RIVAL_OPEN) {
  boss.rushing = false; boss.parried = false; boss.again = false;
  boss.reeling = parried;
  boss.ai = 'open';
  boss.aiT = time;
  boss.charge = 0;
  sim.beam = null;
  sim.cut = null;
  sim.events.push({ type: 'open', s: boss.s, x: boss.x, y: boss.y, parried });
}

// How near a point comes to the way the rival moved this step.
function passed(boss, q) {
  const ms = boss.s - boss.ps, mx = boss.x - boss.px, my = boss.y - boss.py, mm = ms * ms + mx * mx + my * my;
  const ws = q.s - boss.ps, wx = q.x - boss.px, wy = q.y - boss.py;
  const k = mm > 0 ? clamp((ws * ms + wx * mx + wy * my) / mm, 0, 1) : 0;
  return Math.hypot(ws - ms * k, wx - mx * k, wy - my * k);
}

// Turn a flat facing towards another, by no more than `most` radians.
function turnTo(face, s, x, most) {
  const ang = Math.atan2(face.s * x - face.x * s, face.s * s + face.x * x);
  if (Math.abs(ang) <= most) { face.s = s; face.x = x; return; }
  const c = Math.cos(Math.sign(ang) * most), n = Math.sin(Math.sign(ang) * most), fs = face.s, fx = face.x;
  face.s = fs * c - fx * n; face.x = fx * c + fs * n;
}

// Where the mech will be so many seconds on, if both keep on as they are
// going: the mech round the rival and in or out (see meeting, above), and the
// rival, which it is going round, in a straight line.
function ahead(boss, p, t, out) {
  const es = p.s - boss.s, ex = p.x - boss.x, flat = Math.hypot(es, ex) || 1;
  const away = (p.vs * es + p.vx * ex) / flat, round = (p.vx * es - p.vs * ex) / flat;
  const n = Math.max(1, Math.ceil(t * 60)), H = t / n;
  let ms = p.s, mx = p.x, rs = boss.s, rx = boss.x;
  for (let i = 0; i < n; i++) {
    const us = ms - rs, ux = mx - rx, ul = Math.hypot(us, ux);
    if (ul > 0.5) { ms += (us * away - ux * round) / ul * H; mx += (ux * away + us * round) / ul * H; }
    rs += boss.vs * H; rx += boss.vx * H;
  }
  out.s = ms; out.x = mx; out.y = p.y + p.vy * t;
  return out;
}

// One shot from the lance at where the mech will be; lead 1 allows fully for
// its movement.
function fireLance(sim, boss, lead) {
  const p = sim.player, speed = CFG.RIVAL_SHOT_SPEED;
  const s = boss.s + boss.face.s * 2.4 - boss.face.x * 0.9, x = boss.x + boss.face.x * 2.4 + boss.face.s * 0.9, y = boss.y + 0.3;
  // The time the shot takes is to where the mech will be, not to where it is.
  const at = MEET;
  at.s = p.s; at.x = p.x; at.y = p.y;
  for (let pass = 0; pass < 3; pass++) ahead(boss, p, Math.hypot(at.s - s, at.x - x, at.y - y) / speed * lead, at);
  const ds = at.s - s, dx = at.x - x, dy = at.y - y, d = Math.hypot(ds, dx, dy) || 1;
  sim.eShots.push({ s, x, y, ps: s, px: x, py: y, vs: ds / d * speed, vx: dx / d * speed, vy: dy / d * speed, life: 4, rival: true });
  sim.events.push({ type: 'efire', s, x, y });
}

// --- The swarm ------------------------------------------------------------------
// One wave: they leave its back fanned out to both sides, and arrive one after
// another, as the mech's own do.
function launchWave(sim, boss) {
  const p = sim.player, n = CFG.RIVAL_SWARM, fs = boss.face.s, fx = boss.face.x;
  const far = Math.hypot(p.s - boss.s, p.x - boss.x, p.y - boss.y);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n * 2 - 1) * 1.7;                  // from one side, over the top, to the other
    const out = Math.sin(a) * CFG.RIVAL_SWARM_FAN, up = Math.cos(a) * CFG.RIVAL_SWARM_FAN, back = CFG.RIVAL_SWARM_FAN * 0.3;
    const s = boss.s - fs, x = boss.x - fx, y = boss.y + 0.8;
    const flight = CFG.RIVAL_SWARM_FLIGHT + far / CFG.RIVAL_SWARM_SPEED + i * CFG.RIVAL_SWARM_STAGGER;
    sim.eShots.push({
      s, x, y, ps: s, px: x, py: y, vs: boss.vs - fs * back - fx * out, vx: boss.vx - fx * back + fs * out, vy: boss.vy + up,
      kind: 'laser', home: true, flight, life: flight + CFG.RIVAL_SWARM_COAST, coast: CFG.RIVAL_SWARM_COAST,
    });
  }
  sim.events.push({ type: 'foelasers', n, s: boss.s, x: boss.x, y: boss.y });
}

// --- The ship's guns --------------------------------------------------------------
// Is something at (s, x) in this circle?
// What else comes down on a circle has its own radius (`r`); a strip is s0..x1.
export function underGun(m, s, x) {
  if (m.x0 !== undefined) return s > m.s0 && s < m.s1 && x > m.x0 && x < m.x1;
  return Math.hypot(s - m.s, x - m.x) < (m.r || CFG.RIVAL_GUN_RADIUS);
}

// A salvo is one circle where the mech is, one where it will be if it keeps on
// as it is going, and one somewhere near.
function markShell(sim, boss) {
  const p = sim.player, a = sim.stage.arena, nth = boss.salvo++ % CFG.RIVAL_GUNS, at = MEET;
  at.s = p.s; at.x = p.x;
  if (nth === 1) ahead(boss, p, CFG.RIVAL_GUN_FUSE, at);
  else if (nth > 1) {
    const turn = draw(boss) * 2 * Math.PI, far = CFG.RIVAL_GUN_RADIUS * (1.2 + 1.2 * draw(boss));
    at.s += Math.cos(turn) * far; at.x += Math.sin(turn) * far;
  }
  // On the deck, not over its edge.
  const ds = at.s - a.cs, dx = at.x - a.cx, k = Math.min(1, (a.radius - 4) / (Math.hypot(ds, dx) || 1));
  const m = { id: sim.nextId++, s: a.cs + ds * k, x: a.cx + dx * k, t: CFG.RIVAL_GUN_FUSE };
  sim.guns.push(m);
  sim.events.push({ type: 'gunmark', s: m.s, x: m.x });
}

function stepGuns(sim, boss, dt) {
  const p = sim.player;
  if (boss.phase === 2) {
    boss.gunT -= dt;
    if (boss.gunT <= 0) {
      markShell(sim, boss);
      boss.gunT += boss.salvo % CFG.RIVAL_GUNS ? CFG.RIVAL_GUN_GAP : CFG.RIVAL_GUN_EVERY * sim.pace;
    }
  }
  for (let i = sim.guns.length - 1; i >= 0; i--) {
    const m = sim.guns[i];
    m.t -= dt;
    if (m.t > 0) continue;
    sim.guns.splice(i, 1);
    sim.events.push({ type: 'gunland', s: m.s, x: m.x });
    if (underGun(m, p.s, p.x) && p.inv <= 0 && sim.state === 'play') hurt(sim, CFG.RIVAL_GUN_DAMAGE, 'shell');
  }
}

function step(sim, boss, dt) {
  const p = sim.player, a = sim.stage.arena;
  boss.ps = boss.s; boss.px = boss.x; boss.py = boss.y;
  boss.flash = Math.max(0, boss.flash - dt);
  boss.t += dt;
  boss.aiT -= dt;
  steerFoes(sim, boss, dt);
  if (boss.dish) stepDish(sim, boss, dt);       // its fins, and what comes down off the dish
  else if (!boss.hall) stepGuns(sim, boss, dt); // the hall has no guns: its arcs are hall.js's

  // It keeps turned towards the mech, except down its line once that has
  // locked. After a rush it is slow to come round: the mech has its back.
  const ds = p.s - boss.s, dx = p.x - boss.x, flat = Math.hypot(ds, dx);
  // Down its fan, too, once that has locked. At the dish it waits facing the
  // mount, and turns round only as it moves.
  const along = boss.attack === 'rush' && (boss.ai === 'attack' || (boss.ai === 'windup' && sim.beam && sim.beam.state === 'lock'));
  const cutting = boss.attack === 'cut' && sim.cut && sim.cut.state !== 'aim' && (boss.ai === 'windup' || boss.ai === 'attack');
  if (along) { const l = Math.hypot(sim.beam.ds, sim.beam.dx); if (l > 0.05) turnTo(boss.face, sim.beam.ds / l, sim.beam.dx / l, CFG.RIVAL_FACE * dt); }
  else if (cutting) turnTo(boss.face, sim.cut.ds, sim.cut.dx, CFG.RIVAL_FACE * dt);
  else if (boss.dish && boss.ai === 'intro' && boss.aiT > 0.5) { /* its back to the mech */ }
  else if (flat > 3) turnTo(boss.face, ds / flat, dx / flat, (boss.ai === 'open' && !boss.reeling ? CFG.RIVAL_OPEN_FACE : CFG.RIVAL_FACE) * dt);
  const fs = boss.face.s, fx = boss.face.x;      // forward, flat
  const rs = -fx, rx = fs;                       // right, flat

  // --- What it is doing -------------------------------------------------------
  // moving: it goes about as it does between attacks. Otherwise it holds still.
  let moving = false;
  if (boss.ai === 'intro') {
    if (boss.aiT <= 0) { boss.ai = 'roam'; boss.restT = 1; }
  } else if (boss.ai === 'roam' && boss.phase === 1 && !boss.hall && boss.hp <= boss.maxHp / 2) {
    // Between attacks, never in the middle of one, nor while it is open.
    boss.phase = 2;
    boss.ai = 'shift'; boss.aiT = CFG.RIVAL_SHIFT;
    boss.dashT = 0; boss.next = 0; boss.charge = 0;
    boss.gunT = CFG.RIVAL_SHIFT + 1;
    sim.events.push({ type: 'phase', s: boss.s, x: boss.x, y: boss.y });
  } else if (boss.ai === 'shift') {
    if (boss.aiT <= 0) { boss.ai = 'roam'; boss.restT = 0.3; }
  } else if (boss.ai === 'wheel') {
    // Round to face the mech, and down a second line if there is a clear one.
    if (boss.aiT <= 0) {
      const far = Math.hypot(ds, dx, p.y - boss.y) || 1;
      const line = { s: boss.s, x: boss.x, y: boss.y, ds: ds / far, dx: dx / far, dy: (p.y - boss.y) / far };
      if (far > CFG.RIVAL_RUSH_RANGE[1] || reachLength(sim.arenaObstacles, line) < far - 0.5) open(sim, boss, false);
      else beginWindup(sim, boss, 'rush', true);
    }
  } else if (boss.ai === 'roam') {
    moving = true;
    boss.charge = 0;
    // `hold`: something of its own is still out (the hall's fins), and it
    // begins nothing until that is back.
    if (!boss.hold) boss.restT -= dt;
    if (boss.restT <= 0 && boss.dashT <= 0 && !boss.hold) {
      // In turn; but a rush needs room, and a line that reaches the mech.
      const turns = (boss.dish ? DISH_ATTACKS : ATTACKS)[boss.phase];
      let attack = turns[boss.next++ % turns.length];
      const far = Math.hypot(ds, dx, p.y - boss.y);
      if (attack === 'cut' && flat > CFG.CUT_RANGE) attack = 'volley';
      if (attack === 'rush') {
        const line = { s: boss.s, x: boss.x, y: boss.y, ds: ds / (far || 1), dx: dx / (far || 1), dy: (p.y - boss.y) / (far || 1) };
        if (far < CFG.RIVAL_RUSH_RANGE[0] || far > CFG.RIVAL_RUSH_RANGE[1] || reachLength(sim.arenaObstacles, line) < far - 0.5) attack = 'volley';
      }
      beginWindup(sim, boss, attack);
    }
  } else if (boss.ai === 'windup') {
    boss.charge = 1 - Math.max(0, boss.aiT) / boss.windup;
    if (boss.attack === 'volley') {
      moving = true;
      if (boss.aiT <= 0) {
        boss.ai = 'attack';
        boss.shotsLeft = CFG.RIVAL_VOLLEY + (boss.phase === 2 ? CFG.RIVAL_QUICK_SHOTS : 0) + Math.floor(sim.threat / CFG.THREAT_BOSS_VOLLEY);
        boss.shotCd = CFG.DASH_TIME + 0.05;
        sidestep(sim, boss);
      }
    } else if (boss.attack === 'swarm') {
      moving = true;
      if (boss.aiT <= 0) { boss.ai = 'attack'; boss.waves = CFG.RIVAL_SWARM_WAVES; boss.waveT = 0; }
    } else if (boss.attack === 'cut') {
      // The great blade drawn back, still, the fan marked (dish.js).
      if (windCut(sim, boss)) boss.ai = 'attack';
    } else {
      const beam = sim.beam;
      if (boss.aiT > CFG.RIVAL_RUSH_LOCK) aimRush(sim, boss);
      else if (beam.state === 'aim') { beam.state = 'lock'; sim.events.push({ type: 'beamlock' }); }
      if (boss.aiT <= 0) {
        boss.ai = 'attack';
        boss.rushLeft = beam.len;
        boss.rushing = true; boss.parried = false; boss.struck = false;
        sim.events.push({ type: 'rush', s: boss.s, x: boss.x, y: boss.y });
      }
    }
  } else if (boss.ai === 'attack' && boss.attack === 'volley') {
    moving = true;
    boss.charge = 1;
    boss.shotCd -= dt;
    if (boss.shotCd <= 0) {
      // Even shots lead the mech fully, odd ones barely.
      fireLance(sim, boss, boss.shotsLeft % 2 === 0 ? 1 : 0.35);
      boss.shotsLeft--;
      boss.shotCd = CFG.RIVAL_SHOT_GAP * quick(boss, 'gap');
    }
    if (boss.shotsLeft <= 0) { boss.ai = 'recover'; boss.aiT = 0.3; }
  } else if (boss.ai === 'attack' && boss.attack === 'swarm') {
    moving = true;
    boss.charge = 1;
    boss.waveT -= dt;
    if (boss.waves > 0 && boss.waveT <= 0) { launchWave(sim, boss); boss.waves--; boss.waveT = CFG.RIVAL_SWARM_GAP; }
    // It waits for the last of them before it thinks of anything else.
    if (boss.waves <= 0 && !sim.eShots.some((sh) => sh.home)) { boss.ai = 'recover'; boss.aiT = 0.3; }
  } else if (boss.ai === 'attack' && boss.attack === 'cut') {
    // Through the fan; in the second phase back through it again.
    boss.charge = 1;
    if (swingCut(sim, boss, dt)) {
      if (boss.phase === 2 && !sim.cut.again) beginWindup(sim, boss, 'cut', true);
      else open(sim, boss, false, CFG.CUT_OPEN);
    }
  } else if (boss.ai === 'recover') {
    moving = true;
    boss.charge = 0;
    if (boss.aiT <= 0) { boss.ai = 'roam'; boss.restT = between(boss, CFG.RIVAL_REST) * quick(boss, 'rest') * sim.pace; }
  } else if (boss.ai === 'open') {
    if (boss.aiT <= 0) { boss.ai = 'roam'; boss.reeling = false; boss.restT = between(boss, CFG.RIVAL_REST) * quick(boss, 'rest') * sim.pace; }
  }

  // --- The rush: down the line, whatever else it might want ---------------------
  if (boss.ai === 'attack' && boss.attack === 'rush') {
    const beam = sim.beam;
    boss.charge = 1;
    if (boss.parried) {
      // The blades meet. Neither is hurt, and both are thrown back.
      const ms = (boss.s + p.s) / 2, mx = (boss.x + p.x) / 2, my = (boss.y + p.y) / 2;
      p.vs += beam.ds * CFG.PARRY_PUSH; p.vx += beam.dx * CFG.PARRY_PUSH; p.vy += beam.dy * CFG.PARRY_PUSH;
      p.inv = Math.max(p.inv, CFG.PARRY_INV);
      boss.vs = -beam.ds * CFG.PARRY_PUSH; boss.vx = -beam.dx * CFG.PARRY_PUSH; boss.vy = -beam.dy * CFG.PARRY_PUSH;
      sim.events.push({ type: 'parry', s: ms, x: mx, y: my });
      open(sim, boss, true);
      // In the hall a parry takes some of its guard as well.
      if (boss.hall) boss.hp -= boss.maxHp * CFG.HALL_PARRY_GUARD;
    } else {
      const go = Math.min(CFG.RIVAL_RUSH_SPEED * dt, boss.rushLeft);
      boss.vs = beam.ds * CFG.RIVAL_RUSH_SPEED; boss.vx = beam.dx * CFG.RIVAL_RUSH_SPEED; boss.vy = beam.dy * CFG.RIVAL_RUSH_SPEED;
      boss.s += beam.ds * go; boss.x += beam.dx * go; boss.y += beam.dy * go;
      boss.rushLeft -= go;
      const ws = boss.s, wx = boss.x, wy = boss.y;
      confine(boss, a);
      const ground = solid(boss, a, sim.arenaObstacles);
      const blocked = Math.hypot(boss.s - ws, boss.x - wx, boss.y - wy) > 1e-6;
      boss.grounded = ground !== null;
      if (boss.grounded) boss.groundY = ground;
      beam.s = boss.s; beam.x = boss.x; beam.y = boss.y; beam.len = boss.rushLeft;
      // Its blades, as it passes.
      if (!boss.struck && p.inv <= 0 && p.dashInv <= 0 && passed(boss, p) < CFG.RIVAL_RUSH_RADIUS + CFG.PLAYER_HIT) {
        boss.struck = true;
        hurt(sim, CFG.RIVAL_RUSH_DAMAGE, 'rush');
      }
      if (blocked || boss.rushLeft <= 1e-6) {
        // Spent: it keeps a little of its speed, and skids to a stop. Against
        // cover or the arena's edge it keeps none.
        const keep = blocked ? 0 : CFG.RIVAL_RUSH_SKID;
        boss.vs = beam.ds * keep; boss.vx = beam.dx * keep; boss.vy = beam.dy * keep;
        if (blocked) sim.events.push({ type: 'spark', s: boss.s, x: boss.x, y: boss.y });
        if (blocked && boss.dish) rushStopped(sim, boss);
        if (boss.again) {
          boss.rushing = false; boss.charge = 0;
          boss.ai = 'wheel'; boss.aiT = CFG.RIVAL_WHEEL;
          sim.beam = null;
          sim.events.push({ type: 'skid', s: boss.s, x: boss.x, y: boss.y });
        } else open(sim, boss, false);
      }
    }
    boss.speed = Math.hypot(boss.vs, boss.vx, boss.vy);
    return;
  }

  // --- What it wants: a direction, as the mech's stick would give it ----------
  let ws = 0, wx = 0, wy = 0;
  if (moving) {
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

    // A sidestep now and then, between attacks.
    boss.dodgeT -= dt;
    if (boss.dodgeT <= 0 && boss.dashT <= 0 && boss.ai === 'roam') {
      boss.dodgeT = between(boss, CFG.RIVAL_DODGE) * quick(boss, 'dodge');
      // More often the way it is going than back the way it came.
      if (draw(boss) < 0.3) { boss.turn = -boss.turn; boss.turnT = between(boss, CFG.RIVAL_TURN); }
      sidestep(sim, boss);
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

// Beaten: it comes down onto whatever is under it (the deck, or the top of a
// piece of cover) and reels there, then goes, up and away from the mech and
// out through the shield. Nothing holds it in any more. The stage is not
// called clear until it is through.
function leave(sim, boss, dt) {
  if (boss.dish) { leaveDish(sim, boss, dt); return; }
  const p = sim.player, a = sim.stage.arena;
  boss.ps = boss.s; boss.px = boss.x; boss.py = boss.y;
  boss.flash = Math.max(0, boss.flash - dt);
  if (boss.ai !== 'gone') { boss.ai = 'gone'; boss.aiT = CFG.RIVAL_REEL; boss.rushing = false; boss.charge = 0; boss.down = false; }
  if (!boss.shell) sim.clearT = Math.max(sim.clearT, CFG.RIVAL_GONE);
  if (!boss.down) {
    // Down, its way across bleeding off: the deck's guns and the fight are over.
    const keep = Math.exp(-4 * dt);
    boss.vs *= keep; boss.vx *= keep;
    boss.vy = boss.grounded ? 0 : Math.max(Math.min(boss.vy, 0) - CFG.RIVAL_FALL * dt, -45);
    boss.s += boss.vs * dt; boss.x += boss.vx * dt; boss.y += boss.vy * dt;
    boss.speed = Math.hypot(boss.vs, boss.vx, boss.vy);
    confine(boss, a);
    const ground = solid(boss, a, sim.arenaObstacles);
    if (ground === null) { boss.grounded = false; return; }
    // On its feet, or on one knee: down, beaten (a scene may stand on this).
    boss.down = true; boss.grounded = true; boss.groundY = ground;
    boss.vs = boss.vx = boss.vy = boss.speed = 0;
    sim.events.push({ type: 'foeland', s: boss.s, x: boss.x, y: ground, hard: 1.5, beaten: true });
    return;
  }
  boss.aiT -= dt;
  if (boss.aiT <= 0) boss.grounded = false;
  let ws = 0, wx = 0, wy = 0;
  if (boss.aiT <= 0) {
    const ds = boss.s - p.s, dx = boss.x - p.x, d = Math.hypot(ds, dx) || 1;
    ws = ds / d * 0.45; wx = dx / d * 0.45; wy = 0.9;
    const l = Math.hypot(ws, wx, wy);
    ws /= l; wx /= l; wy /= l;
    boss.face.s = ws / Math.hypot(ws, wx); boss.face.x = wx / Math.hypot(ws, wx);
  }
  const top = CFG.RIVAL_LEAVE_SPEED;
  let dvs = ws * top - boss.vs, dvx = wx * top - boss.vx, dvy = wy * top - boss.vy;
  const dl = Math.hypot(dvs, dvx, dvy), maxDv = CFG.ARENA_ACCEL * dt;
  if (dl > maxDv) { dvs *= maxDv / dl; dvx *= maxDv / dl; dvy *= maxDv / dl; }
  boss.vs += dvs; boss.vx += dvx; boss.vy += dvy;
  boss.s += boss.vs * dt; boss.x += boss.vx * dt; boss.y += boss.vy * dt;
  boss.speed = Math.hypot(boss.vs, boss.vx, boss.vy);
  if (boss.aiT > 0) { confine(boss, a); solid(boss, a, sim.arenaObstacles); }
  const out = a.shape === 'dome' ? Math.hypot(boss.s - a.cs, boss.x - a.cx, boss.y - a.floorY) > a.radius : boss.y > a.topY;
  if (out && !boss.shell) { boss.shell = true; sim.events.push({ type: 'shellpass', s: boss.s, x: boss.x, y: boss.y }); }
}

// The fight is over: at the dish the mech is flown from then on, back to
// watch the dish come down and out over the far rim after the rival
// (dish.js). On the deck the stage is clear, and the mech stays the player's.
function flown(sim, boss) { return boss.dish ? flownDish(sim, boss) : null; }

export const rival = { spawn, step, leave, flown };
