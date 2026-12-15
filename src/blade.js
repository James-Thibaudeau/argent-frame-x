// blade.js — the energy blade: a tap swings it, and for a moment in the middle
// of the swing it cuts every enemy in reach, each once. The same on the path
// and in the arena. Reach is a ball about the mech's middle, less what is
// behind it; how far it goes and how deep it cuts come from the blade fitted
// (parts.js). A press during a swing lines up the next. No three.js.
//
// The parry: an enemy that is `rushing` (the rival, coming down its line with
// its own blades out) is not cut. The blades meet: it is marked `parried`,
// and what happens next is its own affair (rival.js).
//
// It is for what the mech can get close to: turrets it flies past, and the
// boss. What it brings down scores more than a shot would.

import { CFG } from './config.js';
import { harm, nearestOn } from './body.js';

// Is this enemy where the blade cuts? lead: that many seconds from now, if
// both carry on as they are going. One with limbs (body.js) is as near as the
// nearest point of those.
const NEAR = {};
export function inReach(sim, e, lead = 0) {
  const p = sim.player, vs = sim.mode === 'arena' ? p.vs : p.speed;
  if (e.limbs) {
    const at = { s: p.s + (vs - e.vs) * lead, x: p.x + (p.vx - e.vx) * lead, y: p.y + (p.vy - e.vy) * lead };
    nearestOn(e.limbs, at, NEAR);
    return NEAR.gap < p.bladeReach && (NEAR.s - at.s) * p.face.s + (NEAR.x - at.x) * p.face.x >= -CFG.BLADE_BACK;
  }
  const ds = e.s - p.s + (e.vs - vs) * lead, dx = e.x - p.x + (e.vx - p.vx) * lead, dy = e.y - p.y + (e.vy - p.vy) * lead;
  if (ds * p.face.s + dx * p.face.x < -CFG.BLADE_BACK) return false;
  const r = p.bladeReach + e.radius;
  return ds * ds + dx * dx + dy * dy < r * r;
}

// Would a swing begun now cut it? Looked at through the time the blade cuts,
// less a little at each end: something that would only just be caught is not
// promised.
export function wouldCut(sim, e) {
  for (let i = 0; i <= 4; i++) if (inReach(sim, e, CFG.BLADE_WINDUP + CFG.BLADE_CUT * (0.15 + 0.7 * i / 4))) return true;
  return false;
}

// Is this the moment for the blade to swing at it by itself? As soon as it
// would cut. Lancers (lancer.js) come several side by side, so for one of those
// it waits until half the cut is still to come as the first is in reach, and
// takes in the ones beside it.
const ripe = (sim, e) => (e.type === 'lancer' ? inReach(sim, e, CFG.BLADE_WINDUP + CFG.BLADE_CUT / 2) : wouldCut(sim, e));

// How the blade stands this moment, for whoever draws it: `out`, 0..1, how far
// it has unfolded; `sweep`, where the arm is, from -1 drawn back to 1 swung
// through, 0 at rest; `lit`, 0..1; `side`, which way this swing goes: 1 from
// the left across to the right, as the first does, and -1 back again.
export function bladePose(p, pose = {}) {
  const since = CFG.BLADE_TIME - p.bladeT, a = CFG.BLADE_WINDUP, b = a + CFG.BLADE_CUT;
  pose.side = p.bladeN % 2 ? 1 : -1;
  if (p.bladeT <= 0) { pose.out = pose.sweep = pose.lit = 0; return pose; }
  if (since < a) { pose.out = pose.lit = since / a; pose.sweep = -pose.out; }
  else if (since < b) { pose.out = pose.lit = 1; pose.sweep = -1 + 2 * (since - a) / (b - a); }
  else {
    const k = (since - b) / (CFG.BLADE_TIME - b);
    pose.out = 1 - k * k; pose.sweep = 1 - k; pose.lit = (1 - k) * (1 - k);
  }
  return pose;
}

// Once a step, after the enemies have moved and before they are counted.
// input.blade is the button; input.autoBlade is the mech swinging by itself
// when a swing would cut something (a touch screen).
export function stepBlade(sim, input, dt) {
  const p = sim.player;
  const pressed = !!input.blade && !p.bladeHeld;
  p.bladeHeld = !!input.blade;
  if (p.bladeT > 0) {
    p.bladeT = Math.max(0, p.bladeT - dt);
    if (pressed) p.bladeQueued = true;
  }
  if (p.bladeT <= 0) {
    // By itself the blade does not swing at a rush, which would parry every
    // one for nothing, unless the mech is being flown at whatever is rushing.
    const stands = (input.throttle || 0) > 0.5;
    const go = pressed || p.bladeQueued || (!!input.autoBlade && sim.enemies.some((e) => (!e.rushing || stands) && ripe(sim, e)));
    p.bladeQueued = false;
    if (!go) return;
    p.bladeT = CFG.BLADE_TIME;
    p.bladeN++;
    p.bladeHit = [];
    sim.events.push({ type: 'swing', n: p.bladeN });
  }
  const since = CFG.BLADE_TIME - p.bladeT;
  if (since < CFG.BLADE_WINDUP || since >= CFG.BLADE_WINDUP + CFG.BLADE_CUT) return;
  for (const e of sim.enemies) {
    if (p.bladeHit.includes(e.id) || !inReach(sim, e)) continue;
    p.bladeHit.push(e.id);
    if (e.rushing) { e.parried = true; continue; }
    const hurt = harm(sim, e, p.bladeDamage);
    if (hurt) e.flash = 0.08;
    if (e.hp <= 0) e.bladed = true;
    // The cut shows on the enemy's near side.
    const c = e.limbs ? nearestOn(e.limbs, p) : e, ds = p.s - c.s, dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(ds, dx, dy) || 1, k = (c.r || e.radius) * 0.8 / d;
    sim.events.push({ type: 'hit', s: c.s + ds * k, x: c.x + dx * k, y: c.y + dy * k, enemy: e.type, blade: true, warded: !hurt || undefined });
  }
}
