// held.js — a fight on the path: the level is held at a place until a boss is
// beaten (stage 5's battle car, battlecar.js). The stage lays it (`holds`,
// stage.js): where the mech stops gaining (`s`), which boss (`boss`), and the
// sheet the mech is kept in while it is fought, from s0 to s1 along the path,
// x0 to x1 across it (both 0, for the battle car: the train's centre line) and
// y0 to y1 up. While it lasts sim.mode is 'held' and sim.hold is the one being
// fought. No three.js.
//
// To the player nothing stops: the train and the mech go on across the desert
// together (drawing only). What has stopped is the mech's gaining: no distance
// is added, spawns, cues and what is laid along the path wait, and the boss's
// parts are the only enemies. The throttle is left where it was, and does
// nothing. The mech moves in the sheet with the stick as the screen shows it
// (input.x along the path, to the right on the side-on screen; input.y up),
// and as the hold begins it is drawn in to it. It faces the part it is locked
// on, along the path, and fires at that, as in an arena. The lock control moves
// the lock along to the next part to the right, and from the last back to the
// first. What stands in the sheet is solid and its tops are ground (the car's
// roof, its towers): it lands there and runs.
//
// Beaten, the boss says what it leaves (`won`), the mech starts to gain again
// from where it is, and the path takes hold: sim.mode is 'path' once more.

import { CFG } from './config.js';
import { footfalls, gapHalfWidth, movePlayerShots, moveEnemyShots, reapEnemies, trigger, stepPickups, stepShield } from './sim.js';
import { BOSSES, lockOn, move, nearestPart, parts, shootAt, solid, turn } from './arena.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';
import { drop, jump, stepPower } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Called by the path's step once the mech has moved: true if it has come up on
// a hold, which then begins.
export function heldAt(sim) {
  const h = sim.holds.find((q) => q.state === 'ahead');
  if (!h || sim.player.s < h.s) return false;
  begin(sim, h);
  return true;
}

// What stands in the sheet: the boxes of the path that reach into it.
function boxesOf(sim, q) {
  return sim.obstacles.filter((o) => o.kind === 'box' && !o.broken && o.s1 > q.s0 - 5 && o.s0 < q.s1 + 5 && o.y1 > q.y0 - CFG.ARENA_STAND - 1);
}

function begin(sim, h) {
  const p = sim.player;
  sim.mode = 'held';
  sim.hold = h;
  h.state = 'on';
  h.foe = null;
  h.drawn = false;
  // What was flying with the mech is left behind; what was coming at it is gone.
  sim.enemies = sim.enemies.filter((e) => e.escort);
  sim.eShots.length = 0;
  sim.door = null;
  sim.target = null;
  p.locks = [];
  p.vs = 0;
  p.boosting = false;
  p.dashT = 0;
  p.face.s = 1; p.face.x = 0;
  p.grounded = false;
  h.boxes = boxesOf(sim, h.sheet);
  // Over sand: nothing under the sheet is ground but what stands in it.
  h.floor = { floorY: h.sheet.y0 - CFG.ARENA_STAND, topY: h.sheet.y1 + CFG.PLAYER_RADIUS + 1, sand: true };
  const boss = BOSSES[h.boss].spawn(sim, h);
  sim.enemies.push(...(boss.parts || [boss]));
  sim.boss = boss;
  h.foe = boss;
  sim.target = boss.parts ? nearestPart(sim) : boss;
  sim.events.push({ type: 'hold', boss: h.boss, s: p.s, x: p.x, y: p.y });
}

// Something in the sheet is not what it was (a part brought down to its stump):
// a new list, so that nothing worked out from the old one is kept (arena.js, reachLength).
export function changed(sim) {
  if (sim.hold) sim.hold.boxes = sim.hold.boxes.filter((o) => !o.broken);
}

// The lock moves on along the car, to the right as the screen shows it, and
// from the last back to the first. Once for each press.
function stepLock(sim, input) {
  const p = sim.player, pressed = !!input.lock && !p.lockHeld;
  p.lockHeld = !!input.lock;
  if (!sim.boss || !sim.boss.parts || !pressed || !sim.target) return;
  const all = parts(sim).slice().sort((a, b) => a.s - b.s);
  const to = all.find((e) => e.s > sim.target.s + 1e-6) || all[0];
  if (to && to !== sim.target) lockOn(sim, to);
}

// Kept in the sheet: drawn in to it across and from below as the hold begins,
// and stopped at its ends and its top.
function keep(p, h, dt) {
  const R = CFG.PLAYER_RADIUS, q = h.sheet;
  if (p.s < q.s0 + R) { p.s = q.s0 + R; if (p.vs < 0) p.vs = 0; }
  if (p.s > q.s1 - R) { p.s = q.s1 - R; if (p.vs > 0) p.vs = 0; }
  // Drawn in to it at first; once in, held there.
  const x = clamp(p.x, q.x0, q.x1);
  if (x !== p.x) { p.x += (x - p.x) * ease(CFG.SHEET_PULL, dt); if (Math.abs(p.x - x) < 0.01) p.x = x; }
  p.vx = 0;
  if (p.y >= q.y0) h.drawn = true;
  if (p.y < q.y0) {
    if (h.drawn) p.y = q.y0;
    else { p.y += (q.y0 - p.y) * ease(CFG.SHEET_PULL, dt); if (q.y0 - p.y < 0.01) { p.y = q.y0; h.drawn = true; } }
    if (p.vy < 0) p.vy = 0;
  }
  if (p.y > q.y1) { p.y = q.y1; if (p.vy > 0) p.vy = 0; }
}

// input: { x: along the path, to the right on screen; y: up (with the power
// out, jump); fire, lasers, blade, dash, auto, autoBlade, lock }. The throttle
// is not read.
export function stepHeld(sim, input, dt) {
  const p = sim.player, h = sim.hold, q = h.sheet;
  sim.t += dt;
  p.ps = p.s; p.px = p.x; p.py = p.y;
  stepPower(sim, dt);
  stepShield(sim, dt);
  stepLock(sim, input);

  // It turns to face what it is locked on, left or right.
  const boss = sim.boss, mark = boss && boss.parts ? sim.target || boss : boss;
  if (mark && Math.abs(mark.s - p.s) > 1.5) turn(p.face, Math.sign(mark.s - p.s), 0, CFG.WALKER_TURN * dt);

  // The stick, as the screen shows it. On the ground there is no further down.
  let ws = clamp(input.x || 0, -1, 1), wy = p.power ? clamp(input.y || 0, p.grounded ? 0 : -1, 1) : 0;
  const il = Math.hypot(ws, wy);
  if (il > 1) { ws /= il; wy /= il; }
  move(sim, input, ws, 0, wy, dt);
  if (!p.power) drop(p, dt);
  jump(sim, (input.y || 0) > 0.5, dt);
  p.s += p.vs * dt; p.y += p.vy * dt;

  // The sheet, and what stands in it.
  const fall = -p.vy;
  keep(p, h, dt);
  const ground = solid(p, h.floor, h.boxes);
  p.speed = Math.hypot(p.vs, p.vx, p.vy);
  const down = ground !== null;
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && p.grounded && p.power) sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: p.groundY });
  p.grounded = down;
  if (down) { p.groundY = ground; footfalls(sim, Math.abs(p.vs) * dt, ground); }

  if (boss) BOSSES[boss.kind].step(sim, boss, dt);
  if (sim.state !== 'play') return;

  trigger(sim, input, dt, (off, dmg, kind) => shootAt(sim, mark, off, dmg, kind));
  stepLasers(sim, input, dt, h.boxes, gapHalfWidth);
  stepBlade(sim, input, dt);
  movePlayerShots(sim, dt, h.boxes);
  reapEnemies(sim);
  if (sim.boss && sim.boss.parts && !sim.target && parts(sim).length) lockOn(sim, nearestPart(sim));
  if (sim.boss && sim.boss.hp <= 0) { end(sim); return; }
  const out = 30;
  moveEnemyShots(sim, dt, h.boxes, (sh) => sh.s < q.s0 - out || sh.s > q.s1 + out || sh.y < q.y0 - CFG.ARENA_STAND - 2 || sh.y > q.y1 + out);
  stepPickups(sim, dt);
}

// Beaten: what is left of it goes with it, it leaves what it leaves, and the
// mech starts to gain again from where it is.
function end(sim) {
  const h = sim.hold, boss = sim.boss, p = sim.player, left = boss.parts;
  if (left) sim.enemies = sim.enemies.filter((e) => !left.includes(e));
  sim.boss = null;
  sim.target = null;
  sim.beam = null;
  sim.eShots.length = 0;
  p.locks = [];
  h.state = 'won';
  h.wonAt = sim.t;
  const B = BOSSES[boss.kind];
  if (B.won) B.won(sim, boss, h);
  sim.mode = 'path';
  sim.hold = null;
  p.speed = CFG.BASE_SPEED * p.mult;
  p.grounded = false;
  sim.events.push({ type: 'bossdown', beaten: false, kind: boss.kind, held: true, s: p.s, x: p.x, y: p.y });
}
