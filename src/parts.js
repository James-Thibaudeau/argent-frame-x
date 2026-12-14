// parts.js — the mech's parts: the catalogue the hangar sells from, what a
// set of parts does to the mech (its loadout), what it costs, the threat
// rating it brings, and what a run pays in salvage. Plain rules, no three.js
// and no DOM, so the check can run them. The numbers are in config.js.
//
// A set of parts is { frame, primary, back, armour, shoulders, blade }, each a
// mark from 1.

import { CFG } from './config.js';

// Each slot's marks, from mark 1. `does` is what fitting that mark gives.
export const SLOTS = [
  { id: 'frame', name: 'Frame', marks: [
    { name: 'Mk I', does: 'The frame as issued' },
    { name: 'Mk II', does: 'One more point of hull' },
    { name: 'Mk III', does: 'Two more points of hull' },
    { name: 'Mk IV', does: 'Three more points of hull' },
  ] },
  { id: 'primary', name: 'Primary', marks: [
    { name: 'Pulse rifle', does: 'One rifle, in the right hand' },
    { name: 'Twin rifles', does: 'A rifle in each hand, firing together' },
    { name: 'Lance array', does: 'A long lance in each hand, and a heavy shot from the pair' },
  ] },
  { id: 'back', name: 'Back unit', marks: [
    { name: 'Vanes', does: 'One pair of wing binders' },
    { name: 'Twin vanes', does: 'A second pair: the boost gauge refills faster' },
    { name: 'Fin units', does: 'Floating fins: a longer boost, and a dash is ready sooner' },
  ] },
  { id: 'armour', name: 'Armour', marks: [
    { name: 'Plate', does: 'Armour plate alone' },
    { name: 'Energy shield', does: 'Takes one hit for the hull, then recharges' },
    { name: 'Twin shield', does: 'Takes two hits, and recharges sooner' },
  ] },
  { id: 'shoulders', name: 'Shoulders', marks: [
    { name: 'Laser emitters', does: 'Homing lasers: four locks at once' },
    { name: 'Swarm racks', does: 'Eight locks at once' },
  ] },
  { id: 'blade', name: 'Blade', marks: [
    { name: 'Folding blade', does: 'An energy blade on the left arm: a swing cuts what is in reach' },
    { name: 'Long blade', does: 'A longer reach, and a deeper cut' },
    { name: 'Great blade', does: 'The longest reach, and the deepest cut' },
  ] },
];

export const slot = (id) => SLOTS.find((s) => s.id === id);
export const baseParts = () => Object.fromEntries(SLOTS.map((s) => [s.id, 1]));
export const topMark = (id) => slot(id).marks.length;

// The next mark of a slot and what it costs, or null at the top mark.
export function nextMark(parts, id) {
  const mark = parts[id] + 1;
  if (mark > topMark(id)) return null;
  return { mark, cost: CFG.PART_COST[id][mark], ...slot(id).marks[mark - 1] };
}

// Fit the next mark of a slot, paying for it. `owner` is { salvage, parts }
// and is changed in place. Returns true if it was bought.
export function buy(owner, id) {
  const next = nextMark(owner.parts, id);
  if (!next || owner.salvage < next.cost) return false;
  owner.salvage -= next.cost;
  owner.parts[id] = next.mark;
  return true;
}

// What a set of parts does to the mech, as the simulation wants it.
export function loadout(parts = baseParts()) {
  return {
    parts: { ...parts },
    hull: CFG.HULL + CFG.FRAME_HULL[parts.frame],
    weapon: parts.primary,
    boostRecharge: CFG.BOOST_RECHARGE * CFG.BACK_RECHARGE[parts.back],
    boostDrain: CFG.BOOST_DRAIN * CFG.BACK_DRAIN[parts.back],
    dashCooldown: CFG.DASH_COOLDOWN * CFG.BACK_DASH_COOLDOWN[parts.back],
    shield: CFG.SHIELD_CHARGES[parts.armour],
    shieldRecharge: CFG.SHIELD_RECHARGE[parts.armour],
    lasers: CFG.LASER_LOCKS[parts.shoulders],
    bladeReach: CFG.BLADE_REACH[parts.blade],
    bladeDamage: CFG.BLADE_DAMAGE[parts.blade],
  };
}

// The threat rating: the stage's number, and every mark fitted above the first.
export function threat(stageNumber, parts) {
  let t = (stageNumber - 1) * CFG.THREAT_PER_STAGE;
  for (const s of SLOTS) t += parts[s.id] - 1;
  return t;
}

// A letter for a run: the score, with something off for hull lost.
export function rank(sim) {
  const v = sim.score * (0.7 + 0.3 * sim.player.hull / sim.player.maxHull);
  return v > CFG.RANK_SCORE.S ? 'S' : v > CFG.RANK_SCORE.A ? 'A' : v > CFG.RANK_SCORE.B ? 'B' : 'C';
}

// What a finished run pays. Cleared: everything gathered, and more for the
// rank. Lost: part of what was gathered.
export function payout(sim) {
  const clear = sim.state === 'clear';
  const letter = clear ? rank(sim) : null;
  const bonus = clear ? CFG.SALVAGE_RANK[letter] : 0;
  const kept = clear ? sim.salvage : Math.floor(sim.salvage * CFG.SALVAGE_KEPT);
  return { clear, rank: letter, gathered: sim.salvage, kept, bonus, total: kept + bonus };
}
