// pilot.js — a simple autopilot: aims at the nearest enemy, threads gates, goes
// round boxes, sidesteps shots about to hit, and opens the throttle for the
// blast door. In the arena it circles the boss at a distance, firing, and
// dashes when a shot is about to arrive or the beam has locked. Against the
// rival it also gets off the line of a rush, and turns back when a shot is
// coming that it cannot dash. It leaves the rifle firing by itself (`auto`),
// and never charges a shot, launches the lasers or swings the blade (so it
// never parries), so what it can clear can be cleared without them. The
// headless check uses it to prove the stage and the bosses can be beaten; in
// the game the B key hands it the controls.

import { CFG } from './config.js';
import { crossing, gapHalfWidth } from './sim.js';
import { approach } from './arena.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const near = { t: 0, miss: 0, s: 0, x: 0, y: 0 };

// slow: { reaction: seconds, seen: [] } makes it dodge on what it saw that
// long ago, like a person. Without it the autopilot reacts at once.
//
// What it has in mind from one step to the next, for each fight. Against the
// rival, whose lance is aimed where a mech that keeps circling will be: while
// a volley is coming and the dash is not ready, it turns back the way it
// came, and back again, as a person would. (Not against the warden, whose
// fight was judged without it.)
const MINDS = new WeakMap();
function arenaPilot(sim, slow) {
  const p = sim.player, boss = sim.boss;
  const input = { x: 0, y: 0, throttle: 0, fire: false, auto: false, dash: false };
  if (!boss) return input;
  input.auto = true;
  // Circle one way, then the other, at about 70 units (less where the arena
  // is small), bobbing with the boss.
  const range = Math.min(70, sim.stage.arena.radius * 0.5);
  input.x = Math.sin(sim.t * 0.45) > -0.3 ? 1 : -1;
  input.throttle = clamp((Math.hypot(boss.s - p.s, boss.x - p.x) - range) / 12, -1, 1);
  input.y = clamp((boss.y + 7 * Math.sin(sim.t * 1.1) - p.y) / 3, -1, 1);
  let threat = !!sim.beam && sim.beam.state !== 'aim';
  for (const sh of sim.eShots) {
    if (approach(sim, sh, near) && near.t < 0.22 + (slow ? slow.reaction : 0) && near.miss < 2) { threat = true; break; }
  }
  // The rival's volley is seen coming, as its wind-up is meant to be: from
  // the range it fires at, a shot alone is too quick to answer.
  if (boss.kind === 'rival' && boss.attack === 'volley' && boss.ai === 'attack') threat = true;
  if (slow) {
    slow.seen.push([sim.t, threat]);
    while (slow.seen.length > 1 && slow.seen[1][0] <= sim.t - slow.reaction) slow.seen.shift();
    threat = slow.seen[0][0] <= sim.t - slow.reaction && slow.seen[0][1];
  }
  input.dash = threat && p.dashCd <= 0 && !p.dashHeld;
  let mind = MINDS.get(sim);
  if (!mind) MINDS.set(sim, mind = { until: 0, way: 0, last: input.x });
  if (boss.kind === 'rival' && threat && !input.dash && sim.t >= mind.until) { mind.way = -mind.last; mind.until = sim.t + 0.6; }
  if (sim.t < mind.until) input.x = mind.way;
  mind.last = input.x;
  // A rush's line has locked: get off it, to whichever side the mech is
  // already on, and keep going that way until the rush is over. (Seen late,
  // like everything else, by a pilot with a reaction time.)
  if (threat && sim.beam && sim.beam.rush && sim.beam.state !== 'aim') {
    const b = sim.beam, ws = p.s - b.s, wx = p.x - b.x, k = ws * b.ds + wx * b.dx;
    const off = (ws - b.ds * k) * -p.face.x + (wx - b.dx * k) * p.face.s;      // how far to the right of the line the mech is
    if (Math.abs(off) > 0.5) input.x = off > 0 ? 1 : -1;
    input.throttle = 0;
  }
  return input;
}

// A pilot with a person's reaction time, for judging whether a boss is fair.
export function slowPilot(reaction) {
  const slow = { reaction, seen: [] };
  return (sim) => (sim.mode === 'arena' ? arenaPilot(sim, slow) : pilot(sim));
}

export function pilot(sim) {
  if (sim.mode === 'arena') return arenaPilot(sim);
  const p = sim.player, st = sim.stage;
  // Flat out for the door, back to base speed afterwards.
  const setting = sim.door ? CFG.THROTTLE_MAX : 1;
  const input = { x: 0, y: 0, throttle: clamp((setting - p.throttle) * 8, -1, 1), fire: false, auto: true, dash: false };
  let tx = p.x * 0.5, ty = p.y * 0.5;

  let aim = null;
  for (const e of sim.enemies) {
    const ds = e.s - p.s;
    if (ds > 12 && ds < 220 && (!aim || ds < aim.s - p.s)) aim = e;
  }
  if (aim) { tx = aim.x; ty = aim.y; }
  // Go and get anything that has been dropped, once it is close.
  for (const k of sim.pickups) {
    if (k.s - p.s > 0 && k.s - p.s < 70) { tx = k.x; ty = k.y; break; }
  }

  const look = p.speed * 1.5;
  for (const o of sim.obstacles) {
    if (o.s1 < p.s - 2) continue;
    if (o.s0 > p.s + look) break;
    if (o.kind === 'gate') {
      const gw = Math.max(0, gapHalfWidth(o) - 1.6), gh = Math.max(0, o.gh - 1.6);
      tx = clamp(tx, o.gx - gw, o.gx + gw); ty = clamp(ty, o.gy - gh, o.gy + gh);
    } else {
      const m = 2.4;
      if (tx > o.x0 - m && tx < o.x1 + m && ty > o.y0 - m && ty < o.y1 + m) {
        const hw = st.tubeHW(o.s0) - 1.2, hh = st.tubeHH(o.s0) - 1.2;
        const ways = [[o.x0 - m, ty], [o.x1 + m, ty], [tx, o.y0 - m], [tx, o.y1 + m]]
          .filter(([x, y]) => Math.abs(x) < hw && Math.abs(y) < hh)
          .sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
        if (ways.length) [tx, ty] = ways[0];
      }
    }
    break;                                    // only the next obstacle matters
  }

  const c = { t: 0, x: 0, y: 0 };
  let dodging = false;
  for (const sh of sim.eShots) {
    if (!crossing(sim, sh, c) || c.t > 0.55) continue;
    const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
    if (d > 2.6) continue;
    const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
    tx = p.x + ux * 6; ty = p.y + uy * 6;
    dodging = true;
  }
  input.x = clamp((tx - p.x) / 1.5, -1, 1);
  input.y = clamp((ty - p.y) / 1.5, -1, 1);
  input.dash = dodging && p.dashCd <= 0 && !p.dashHeld;
  return input;
}
