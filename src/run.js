// run.js — running on the path, with the mech's power out (power.js): the jump,
// the slide, the sidestep, and what its body is when it is on its feet. No
// three.js.
//
// A stage marks a section `foot: true` (stage.js). The power goes as the mech
// comes into it and is back as it leaves, and for as long as it lasts nothing
// of the enemy's works either (sim.blackout): what was in the air comes down,
// and the turrets along the way are dead. The level still never stops, and the
// throttle still sets how fast it goes by, at a run's pace.
//
// Up is a jump and down is a slide. A slide goes on while down is held, for so
// long and no longer, and never ends underneath something. Down in the air
// brings the mech down sooner, into a slide. So the way past a wreck is over
// it, under it or round it, and a low one can be landed on and run along.
//
// Some of the wreckage is still on its way down (sim.falls): a circle on the
// street marks where, and it lands as the mech gets there at the pace it is
// going. Out to one side, quicker or slower, and it misses; and then it lies
// there, low enough to jump.
//
// In flight the mech is a ball to what is in its way. On its feet it is as
// tall as it is: from its shins to its head, or to its shoulders in a slide.

import { CFG } from './config.js';
import { FLOOR_MARGIN } from './stage.js';
import { hurt } from './sim.js';
import { cutPower, restorePower, drop, jump } from './power.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// How far the mech's middle is above what it stands on, on the path.
export const STAND = FLOOR_MARGIN + CFG.PLAYER_RADIUS;
// How wide it is, either side of its middle, to what it might run into.
const HALF = CFG.PLAYER_RADIUS * 0.8;

// How high the street is at s.
export const streetY = (stage, s) => -(stage.tubeHH(s) + FLOOR_MARGIN);
// Is the mech to go on foot there?
export const onFoot = (stage, s) => !!stage.sections[stage.sectionIndex(s)].foot;

// Into a section on foot, or out of it. Once a step, before anything asks
// about the power.
export function stepBlackout(sim) {
  const p = sim.player, dark = onFoot(sim.stage, p.s);
  if (dark === sim.blackout) return;
  sim.blackout = dark;
  if (!dark) {
    // The thrusters come first, and it leaps off the street on them.
    if (!p.power) p.leapT = CFG.RUN_LEAP;
    restorePower(sim, true);
    return;
  }
  cutPower(sim);
  sim.events.push({ type: 'blackout', s: p.s });
  sim.eShots.length = 0;
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    if (e.type === 'turret') { e.dead = onFoot(sim.stage, e.s); continue; }
    if (e.type === 'lancer') continue;                // they stand in the street, and have legs and a pike
    sim.enemies.splice(i, 1);
    sim.events.push({ type: 'fall', enemy: e.type, s: e.s, x: e.x, y: e.y });
  }
  sim.target = null;
}

// Is (s, x) in the circle that f is coming down on?
export const underFall = (f, s, x) => Math.hypot(s - f.s, x - f.x) < f.r;

// Wreckage coming down. One with no place across the street of its own comes
// down where the mech is running.
export function stepFalls(sim, dt) {
  const p = sim.player, list = sim.stage.falls;
  while (sim.fallIdx < list.length && sim.blackout && list[sim.fallIdx].s - p.s <= p.speed * CFG.RUN_FALL_FUSE) {
    const { s, x = p.x, kind } = list[sim.fallIdx++];
    if (s < p.s) continue;
    sim.falls.push({ id: sim.nextId++, kind, s, x, r: CFG.RUN_FALLS[kind].r, t: CFG.RUN_FALL_FUSE, down: false });
    sim.events.push({ type: 'fallmark', s, x, kind });
  }
  for (let i = sim.falls.length - 1; i >= 0; i--) {
    const f = sim.falls[i];
    if (f.down) { if (f.s < p.s - 40) sim.falls.splice(i, 1); continue; }
    f.t -= dt;
    if (f.t > 0) continue;
    f.t = 0; f.down = true;
    const y = streetY(sim.stage, f.s), [half, long, tall] = CFG.RUN_FALLS[f.kind].body;
    sim.events.push({ type: 'falldown', s: f.s, x: f.x, y, kind: f.kind, r: f.r });
    if (underFall(f, p.s, p.x) && p.inv <= 0 && p.dashInv <= 0 && sim.state === 'play') hurt(sim, CFG.RUN_FALL_DAMAGE, 'wreck');
    // From now on it is in the way like any other.
    const o = { kind: 'box', s0: f.s - long, s1: f.s + long, x0: f.x - half, x1: f.x + half, y0: y, y1: y + tall, closing: null, look: 'fallen' };
    const at = sim.obstacles.findIndex((q) => q.s0 > o.s0);
    sim.obstacles.splice(at < 0 ? sim.obstacles.length : at, 0, o);
  }
}

// The parts of the stage near enough to touch.
function* close(sim) {
  const p = sim.player;
  for (const o of sim.obstacles) {
    if (o.s0 > p.s + 3) return;
    if (o.s1 > p.s - 3 && o.kind === 'box') yield o;
  }
}

// What is under its feet: the street, or the top of something it has come down on.
function groundUnder(sim) {
  const p = sim.player, feet = p.y - STAND;
  let y = streetY(sim.stage, p.s);
  for (const o of close(sim)) {
    if (p.s > o.s0 - HALF && p.s < o.s1 + HALF && p.x > o.x0 - HALF && p.x < o.x1 + HALF && feet > o.y1 - CFG.RUN_STEP) y = Math.max(y, o.y1);
  }
  return y;
}

// Does the running mech's body meet box o? tall: how far up from its feet it goes.
export function strikes(p, o, tall = CFG.RUN_BODY[p.slideT > 0 ? 2 : 1]) {
  const feet = p.y - STAND;
  return p.s > o.s0 - HALF && p.s < o.s1 + HALF && p.x > o.x0 - HALF && p.x < o.x1 + HALF
    && feet + CFG.RUN_BODY[0] < o.y1 && feet + tall > o.y0;
}

// One step on its feet, or on the way down to them. ix, iy: which way is held.
export function stepRun(sim, ix, iy, dt) {
  const p = sim.player, up = iy > 0.5, low = iy < -0.5;

  // --- The slide. A press just before its feet are down is kept, and so is one
  // held all the way down.
  if (low && (!p.duckHeld || !p.grounded)) p.duckT = CFG.POWER_JUMP_EARLY;
  else p.duckT = Math.max(0, p.duckT - dt);
  p.duckHeld = low;
  let pinned = false;                       // there is something over it that it cannot stand up into
  if (p.slideT > 0) {
    p.slideT += dt;
    for (const o of close(sim)) pinned = pinned || (!strikes(p, o) && strikes(p, o, CFG.RUN_BODY[1]));
    const done = up || p.slideT > CFG.RUN_SLIDE[low ? 1 : 0];
    if (!p.grounded || (done && !pinned)) p.slideT = 0;
  } else if (p.grounded && p.duckT > 0) {
    p.duckT = 0;
    p.slideT = dt;
    sim.events.push({ type: 'slide', s: p.s, x: p.x, y: p.groundY });
  }
  // --- The jump, out of a slide too, but not up into what is over it.
  jump(sim, up && !pinned, dt);

  // --- Across the street: surely on its feet, less so sliding, hardly in the air.
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dashX * (p.dashT > 0 ? CFG.RUN_SIDESTEP : CFG.RUN_ACROSS);
  } else {
    const want = ix * CFG.RUN_ACROSS * (p.slideT > 0 ? CFG.RUN_SLIDE_STEER : 1), most = (p.grounded ? CFG.MOVE_ACCEL : CFG.POWER_STEER) * dt;
    p.vx += clamp(want - p.vx, -most, most);
  }
  drop(p, dt);
  if (low && !p.grounded) p.vy = Math.max(-CFG.POWER_FALL_MAX, p.vy - CFG.RUN_DIVE * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  const hw = sim.stage.tubeHW(p.s) - CFG.PLAYER_RADIUS;
  if (Math.abs(p.x) > hw) { p.x = Math.sign(p.x) * hw; if (p.vx * p.x > 0) p.vx = 0; }

  // --- Its feet. Running, it keeps to the ground where that falls away a
  // little; off the end of something, it drops.
  const ground = groundUnder(sim), gap = p.y - STAND - ground, fall = -p.vy;
  const down = gap <= 1e-9 || (p.grounded && p.vy <= 0 && gap < CFG.RUN_STEP);
  if (down) { p.y = ground + STAND; p.vy = 0; p.groundY = ground; }
  if (down && !p.grounded) sim.events.push({ type: 'land', s: p.s, x: p.x, y: ground, hard: clamp(fall / CFG.ARENA_SPEED, 0, 2) });
  p.grounded = down;
}
