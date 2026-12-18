// held.js — a fight on the path: the level is held at a place until a boss is
// beaten (stage 5's battle car, battlecar.js). The stage lays it (`holds`,
// stage.js): where the mech stops gaining (`s`), which boss (`boss`), and the
// room it is fought in (`room`): from s0 to s1 along the path, x0 to x1 across
// it and y0 to y1 up, beside the boss on its right, and bigger than the tube
// there. While it lasts sim.mode is 'held' and sim.hold is the one being
// fought. No three.js.
//
// A hold may face another way (`face`, in s and x): the hangar door (door.js)
// is ahead of the mech, and its room is a box in front of the door (`box`:
// the room is then the bounds of the mech's middle, and there is no ground
// under it). Forward is then towards the door and right is +x; the throttle
// keys, which are forward and back there, move it nearer and further.
//
// To the player nothing stops: the train and the mech go on across the desert
// together (drawing only). What has stopped is the mech's gaining: no distance
// is added, spawns, cues and what is laid along the path wait, and the boss's
// parts are the only enemies. The throttle is left where it was, and does
// nothing. As the hold begins the mech is drawn out into the room (up over
// the train first, from its far side), and turned to face the boss, as the
// camera is (render.js). Its controls are an arena's turned that way: forward
// and back (input.throttle) towards the boss and away, which is -x; left and
// right (input.x) along it, right +s; input.y climbs and dives. It faces the
// part it is locked on and fires at that, as in an arena. The lock control
// moves the lock along to the next part to the right, and from the last back
// to the first. The sand is not ground: it holds a little over it.
//
// Beaten, the boss says what it leaves (`won`), and the mech turns back along
// the path and starts to gain again from where it is: sim.mode is 'path' once
// more, and sim.back while it is drawn back into the tube (sim.js).

import { CFG } from './config.js';
import { footfalls, gapHalfWidth, movePlayerShots, moveEnemyShots, reapEnemies, trigger, stepPickups, stepShield } from './sim.js';
import { BOSSES, lockOn, move, nearestPart, parts, shootAt, solid, turn } from './arena.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';
import { drop, jump, stepPower } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
// Which way the mech faces in a hold: the battle car's, across the path at its
// side, unless the hold says.
const SIDE = { s: 0, x: -1 };
export const facing = (h) => h.face || SIDE;

// Called by the path's step once the mech has moved: true if it has come up on
// a hold, which then begins.
export function heldAt(sim) {
  const h = sim.holds.find((q) => q.state === 'ahead');
  if (!h || sim.player.s < h.s) return false;
  begin(sim, h);
  return true;
}

// What stands about the room: the boxes of the path along it. The mech never
// comes to them (the room is clear of the train), but they stop shots, and
// the lasers' locks.
const boxesOf = (sim, q) => sim.obstacles.filter((o) => o.kind === 'box' && !o.broken && o.s1 > q.s0 - 5 && o.s0 < q.s1 + 5);

// Where the lock goes: where the boss says, or the nearest part.
const relock = (sim) => { const B = BOSSES[sim.boss.kind]; return B.relock ? B.relock(sim, sim.boss) : nearestPart(sim); };

function begin(sim, h) {
  const p = sim.player, R = CFG.PLAYER_RADIUS;
  sim.mode = 'held';
  sim.hold = h;
  h.state = 'on';
  h.foe = null;
  h.drawn = false;
  h.chosen = false;
  // What was flying with the mech is left behind; what was coming at it is gone.
  sim.enemies = sim.enemies.filter((e) => e.escort);
  sim.eShots.length = 0;
  sim.door = null;
  sim.target = null;
  p.locks = [];
  p.vs = 0;
  p.boosting = false;
  p.dashT = 0;
  p.grounded = false;
  h.boxes = boxesOf(sim, h.room);
  // What it has to go over, from the far side: the train where it is.
  const by = sim.obstacles.filter((o) => o.kind === 'box' && o.s0 < p.s + 2 * R && o.s1 > p.s - 2 * R);
  h.over = by.length ? Math.max(...by.map((o) => o.y1)) + R + 1 : -Infinity;
  h.clear = by.length ? Math.max(...by.map((o) => Math.max(-o.x0, o.x1))) + R : 0;
  // Over sand, or nothing: nothing under the room is ground.
  h.floor = { floorY: h.box ? -Infinity : h.sand, topY: h.room.y1 + R + 1, sand: true };
  const boss = BOSSES[h.boss].spawn(sim, h);
  sim.enemies.push(...(boss.parts || [boss]));
  sim.boss = boss;
  h.foe = boss;
  sim.target = boss.parts ? relock(sim) : boss;
  sim.events.push({ type: 'hold', boss: h.boss, s: p.s, x: p.x, y: p.y });
}

// The lock moves on along the boss, to the right as the screen shows it, and
// from the last back to the first. Once for each press.
function stepLock(sim, input) {
  const p = sim.player, pressed = !!input.lock && !p.lockHeld;
  p.lockHeld = !!input.lock;
  if (!sim.boss || !sim.boss.parts || !pressed || !sim.target) return;
  const f = facing(sim.hold), right = (e) => -f.x * e.s + f.s * e.x;
  const all = parts(sim).slice().sort((a, b) => right(a) - right(b));
  const to = all.find((e) => right(e) > right(sim.target) + 1e-6) || all[0];
  sim.hold.chosen = true;
  if (to && to !== sim.target) lockOn(sim, to);
}

// Kept in the room: drawn out into it as the hold begins, and once in it,
// stopped at its sides. True the step it is first in it.
function keep(p, h, dt) {
  const R = h.box ? 0 : CFG.PLAYER_RADIUS, q = h.room;
  if (p.s < q.s0 + R) { p.s = q.s0 + R; if (p.vs < 0) p.vs = 0; }
  if (p.s > q.s1 - R) { p.s = q.s1 - R; if (p.vs > 0) p.vs = 0; }
  let x = clamp(p.x, q.x0, q.x1 - R), y = clamp(p.y, q.y0, q.y1);
  if (!h.drawn) {
    // From the far side of the train, or over it, up over it first.
    if (p.x < h.clear && p.y < h.over) { y = Math.max(y, h.over + 0.5); if (p.x < -h.clear) x = p.x; }
    const k = ease(CFG.HOLD_PULL, dt);
    p.x += (x - p.x) * k; p.y += (y - p.y) * k;
    p.vx = 0; p.vy = 0;
    const tx = clamp(p.x, q.x0, q.x1 - R), ty = clamp(p.y, q.y0, q.y1);
    if (Math.abs(tx - p.x) < 0.05 && Math.abs(ty - p.y) < 0.05) { p.x = tx; p.y = ty; h.drawn = true; return true; }
    return false;
  }
  if (p.x !== x) { p.x = x; p.vx = 0; }
  if (p.y !== y) { p.y = y; p.vy = 0; }
  return false;
}

// input: { throttle: towards the boss and away; x: along it, to the right on
// screen; y: climb and dive (with the power out, jump); fire, lasers, blade,
// dash, auto, autoBlade, lock }, as main.js maps an arena's.
export function stepHeld(sim, input, dt) {
  const p = sim.player, h = sim.hold, q = h.room;
  sim.t += dt;
  p.ps = p.s; p.px = p.x; p.py = p.y;
  stepPower(sim, dt);
  stepShield(sim, dt);
  stepLock(sim, input);

  // It turns to face what it is locked on.
  const boss = sim.boss, mark = boss && boss.parts ? sim.target || boss : boss;
  if (mark) {
    const ds = mark.s - p.s, dx = mark.x - p.x, d = Math.hypot(ds, dx);
    if (d > 3) turn(p.face, ds / d, dx / d, CFG.WALKER_TURN * dt);
  }

  // The stick, as the screen shows it: forward is towards the boss, right is
  // along it to the right. On the ground there is no further down.
  const ia = clamp(input.throttle || 0, -1, 1), ir = clamp(input.x || 0, -1, 1), f = facing(h);
  let ws = ia * f.s - ir * f.x, wx = ia * f.x + ir * f.s, wy = p.power ? clamp(input.y || 0, p.grounded ? 0 : -1, 1) : 0;
  const il = Math.hypot(ws, wx, wy);
  if (il > 1) { ws /= il; wx /= il; wy /= il; }
  move(sim, input, ws, wx, wy, dt);
  if (!p.power) drop(p, dt);
  jump(sim, (input.y || 0) > 0.5, dt);
  p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt;

  // The room, and what stands about it.
  const fall = -p.vy;
  // In the room, the lock goes where it would have from there, unless it has been moved.
  if (keep(p, h, dt) && sim.boss && sim.boss.parts && !h.chosen) lockOn(sim, relock(sim));
  const ground = solid(p, h.floor, h.boxes);
  p.speed = Math.hypot(p.vs, p.vx, p.vy);
  const down = ground !== null;
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  else if (!down && p.grounded && p.power) sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: p.groundY });
  p.grounded = down;
  if (down) { p.groundY = ground; footfalls(sim, Math.hypot(p.vs, p.vx) * dt, ground); }

  if (boss) BOSSES[boss.kind].step(sim, boss, dt);
  if (sim.state !== 'play') return;

  trigger(sim, input, dt, (off, dmg, kind) => shootAt(sim, mark, off, dmg, kind));
  stepLasers(sim, input, dt, h.boxes, gapHalfWidth);
  stepBlade(sim, input, dt);
  movePlayerShots(sim, dt, h.boxes);
  reapEnemies(sim);
  if (sim.boss && sim.boss.parts && !sim.target && parts(sim).length) lockOn(sim, relock(sim));
  if (sim.boss && sim.boss.hp <= 0) { end(sim); return; }
  const out = 40;
  const low = h.box ? q.y0 - out : h.sand - 2, left = h.box ? q.x0 - out : -q.x1;
  moveEnemyShots(sim, dt, h.boxes, (sh) => sh.s < q.s0 - out || sh.s > q.s1 + out || sh.x > q.x1 + out || sh.x < left || sh.y < low || sh.y > q.y1 + out);
  stepPickups(sim, dt);
}

// Beaten: what is left of it goes with it, it leaves what it leaves, and the
// mech turns back along the path and starts to gain again from where it is.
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
  sim.back = true;
  p.face.s = 1; p.face.x = 0;
  p.vs = 0;
  p.speed = CFG.BASE_SPEED * p.mult;
  p.grounded = false;
  sim.events.push({ type: 'bossdown', beaten: false, kind: boss.kind, held: true, s: p.s, x: p.x, y: p.y });
}
