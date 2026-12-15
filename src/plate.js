// plate.js — a plate across the whole tube: stage 4's breach in the flagship's
// flank, and the shut bulkhead on the way out. It is two things at once: an
// obstacle the size of the tube (`plate` set, laid by plate() in stage.js), and
// an enemy fixed to the world with hit points (type 'plate'), which the level
// brings the mech to. A shot meets it wherever it crosses it, and it is aimed
// at and locked from much further off than anything else (PLATE_FAR). Where it
// is across the tube is where the mech is: straight ahead of it. Broken, it is
// blown out of the way and the obstacle goes with it. Flown into while it
// stands, it is a crash, and the mech goes through the pieces. No three.js.

import { CFG } from './config.js';

export function makePlate(sim, sp) {
  const o = sim.obstacles.find((q) => q.plate && Math.abs(q.s0 - sp.s) < 1e-6);
  const p = sim.player;
  return {
    id: sim.nextId++, type: 'plate', hp: sp.hp, maxHp: sp.hp, radius: 6, score: CFG.PLATE_SCORE, look: sp.look,
    s: sp.s, x: p.x, y: p.y, ps: sp.s, px: p.x, py: p.y, vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0, box: o.index,
  };
}

// Once a step: it stays where it is, and what of it is aimed at is what is
// in front of the mech. Gone once the mech is past it.
export function stepPlate(sim, e) {
  const p = sim.player;
  e.x = p.x; e.y = p.y; e.px = p.px; e.py = p.py; e.vx = p.vx; e.vy = p.vy;
  return e.s < p.s - 12;
}

// Did a shot cross it this step?
export const crosses = (e, sh) => sh.ps < e.s + 0.5 && sh.s >= e.s;

// It is broken: by what was fired at it (blown), or by the mech flying into it.
export function breakPlate(sim, e, crash) {
  const o = sim.obstacles.find((q) => q.index === e.box);
  if (o) o.broken = true;
  sim.events.push({ type: 'plate', s: e.s, x: sim.player.x, y: sim.player.y, crash, look: e.look });
}

// The mech has flown into a plate still standing: through the pieces.
export function crashThrough(sim, o) {
  o.broken = true;
  const i = sim.enemies.findIndex((e) => e.type === 'plate' && e.box === o.index);
  if (i >= 0) { const e = sim.enemies[i]; sim.enemies.splice(i, 1); if (sim.target === e) sim.target = null; }
  sim.events.push({ type: 'plate', s: o.s0, x: sim.player.x, y: sim.player.y, crash: true, look: o.look });
}
