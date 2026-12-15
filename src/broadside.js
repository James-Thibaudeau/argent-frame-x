// broadside.js — stage 4's crossfire: two ships of the line trading fire across
// the tube, and the mech in between. Each battery (laid by broadside() in
// stage.js) has a place on the path and a rhythm of its own, and its clock
// starts when the mech passes its mark, as a closing door's does, so that a run
// is the same every time. A thin line across the tube shows where it fires,
// brightening through its count; then for a moment the fire is there. A single
// beam is a bar across the tube at one height, to go over or under; a curtain
// is the whole tube, and is crossed by arriving while it is dark, which is the
// throttle's work. It is not the barrage: that is aimed at the mech, and this
// keeps its own time. What is in it as it fires loses BROADSIDE_DAMAGE hull,
// dashing or not. No three.js.

import { CFG } from './config.js';
import { hurt } from './sim.js';

// Where a battery is in its rhythm at time t: `firing`, and `k`, 0..1 through
// the count before the next firing (1 while it fires). Not started: dark.
export function batteryAt(b, t, out = {}) {
  if (b.t0 < 0) { out.firing = false; out.k = 0; out.next = Infinity; return out; }
  const since = t - b.t0 + b.phase, c = ((since % b.period) + b.period) % b.period, dark = b.period - b.on;
  out.firing = c >= dark;
  out.k = out.firing ? 1 : c / dark;
  out.next = out.firing ? 0 : dark - c;      // seconds until it next fires
  return out;
}

// Would a body of radius r at height y be in its fire, if it were at its depth?
export const inBand = (b, y, r = 0) => !!b.curtain || (y > b.y0 - r && y < b.y1 + r);

const NOW = {};
export function stepBatteries(sim, dt) {
  const p = sim.player;
  for (const b of sim.batteries) {
    if (b.s < p.s - 80) continue;
    if (b.t0 < 0) { if (p.s < b.mark) continue; b.t0 = sim.t; }
    batteryAt(b, sim.t, NOW);
    const was = b.firing;
    b.firing = NOW.firing; b.k = NOW.k;
    if (b.firing && !was && Math.abs(b.s - p.s) < CFG.BROADSIDE_SHOWN) sim.events.push({ type: 'broadside', s: b.s, curtain: !!b.curtain, y0: b.y0, y1: b.y1, near: Math.abs(b.s - p.s) < 120 });
    // In it as it fires: at its depth this step, and within its band.
    const D = CFG.BROADSIDE_DEPTH + CFG.PLAYER_HIT;
    if (b.firing && sim.state === 'play' && p.inv <= 0 && p.s > b.s - D && p.ps < b.s + D && inBand(b, p.y, CFG.PLAYER_HIT)) hurt(sim, CFG.BROADSIDE_DAMAGE, 'broadside');
  }
}
