// power.js — the mech's power, on or out (sim.player.power). With it out there
// is no flight, rifle, charge, laser, boost or energy shield: the mech drops,
// lands and runs, and the blade still works. The same on the path and in the
// arena. No three.js.
//
// Anything may cut it: cutPower(sim, seconds), or with no time, until
// restorePower(sim) is called (a section of the path that is fought dark). The
// systems themselves ask `p.power`: the trigger, the shield and the boost in
// sim.js, the lasers in lasers.js, flight in arena.js. The scenery reads it
// too, to put its own lights out.
//
// What goes out comes back together, or on the path one system after another
// (online()), and the energy shield comes back charged.
//
// On its feet with the power out the mech can still jump: the control that
// would climb, once for each press. Running on the path is run.js.

import { CFG } from './config.js';

// Cut again while it is out, it stays out for whichever is longer.
export function cutPower(sim, seconds = Infinity) {
  const p = sim.player;
  if (!p.power) { p.powerT = Math.max(p.powerT, seconds); return; }
  p.power = false;
  p.powerT = seconds;
  // Whatever was running stops where it is: a burst, a charge, the locks, a
  // boost, a dash on its thrusters.
  if (p.charge > 0) sim.events.push({ type: 'chargedrop' });
  p.burst = 0; p.queued = false; p.charge = 0;
  p.locks = []; p.lockT = 0;
  p.boosting = false;
  p.dashT = 0;
  sim.events.push({ type: 'powerout', s: p.s, x: p.x, y: p.y, seconds });
}

// inTurn: the thrusters now, and the rest after them, in POWER_WAKE's order.
export function restorePower(sim, inTurn = false) {
  const p = sim.player;
  if (p.power) return;
  p.power = true;
  p.powerT = 0;
  p.slideT = 0;
  p.wakeT = inTurn ? 0 : Infinity;
  if (!inTurn) recharge(p);
  sim.events.push({ type: 'powerback', s: p.s, x: p.x, y: p.y, inTurn });
}
function recharge(p) { p.shield = p.shieldMax; p.shieldT = p.shieldRecharge; }

// Is this system working: 'rifle', 'lasers' or 'shield'? (Flight and the boost
// go by p.power itself.)
export const online = (p, what) => p.power && p.wakeT >= CFG.POWER_WAKE[what];

// Once a step, before anything that asks about it.
export function stepPower(sim, dt) {
  const p = sim.player;
  if (p.power) {
    if (p.wakeT === Infinity) return;
    const was = p.wakeT;
    p.wakeT += dt;
    for (const [what, at] of Object.entries(CFG.POWER_WAKE)) {
      if (was >= at || p.wakeT < at) continue;
      if (what === 'shield') recharge(p);
      if (what !== 'shield' || p.shieldMax) sim.events.push({ type: 'online', what });
    }
    if (Object.values(CFG.POWER_WAKE).every((at) => p.wakeT >= at)) p.wakeT = Infinity;
    return;
  }
  p.powerT -= dt;
  if (p.powerT <= 0) restorePower(sim);
}

// Nothing holds it up: one step of falling.
export function drop(p, dt) {
  p.vy = Math.max(-CFG.POWER_FALL_MAX, p.vy - CFG.POWER_FALL * dt);
}

// The jump. up: is the control for it held? It goes once for each press, when
// the mech is standing on something; a press just before it lands is kept.
export function jump(sim, up, dt) {
  const p = sim.player, pressed = up && !p.jumpHeld;
  p.jumpHeld = up;
  p.jumpT = pressed ? CFG.POWER_JUMP_EARLY : Math.max(0, p.jumpT - dt);
  if (p.power || !p.grounded || p.jumpT <= 0 || p.dashT > 0) return;
  p.jumpT = 0;
  p.vy = CFG.POWER_JUMP;
  p.grounded = false;
  sim.events.push({ type: 'jump', s: p.s, x: p.x, y: p.groundY });
}

// On its feet: the flat part of one step's velocity, towards (ws, wx), each
// -1..1, at a run's pace. In the air it can only lean a little.
export function run(p, ws, wx, dt) {
  const top = CFG.ARENA_SPEED * CFG.POWER_RUN, most = (p.grounded ? CFG.ARENA_RUN_ACCEL : CFG.POWER_STEER) * dt;
  let dvs = ws * top - p.vs, dvx = wx * top - p.vx;
  const dl = Math.hypot(dvs, dvx);
  if (dl > most) { dvs *= most / dl; dvx *= most / dl; }
  p.vs += dvs; p.vx += dvx;
}
