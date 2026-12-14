// walker.js — stage 3's boss, the first made of parts: a giant machine on four
// legs that walks a slow circuit of the plaza, its hull so high that the mech
// flies under it and between its legs. arena.js runs the fight and hands each
// step to this file. No three.js.
//
// The hull's armour turns everything aside, and is solid (body.js). The legs
// are the targets: each is an enemy in sim.enemies like any other, with hit
// points of its own and the `limbs` it is hit on, and `boss.parts` is the list
// of them all, standing or not. When WALKER_FALLS_AT of them have been
// destroyed it comes down where it stands, on whatever is under it.
//
// It walks a foot at a time. This file places the feet, and works out where
// the knees are from them; the scenery (art/walker.js) only draws the pieces
// between the points it is given: each leg's `hip`, `knee`, `ankle` and
// `foot`, the sole.
//
// So far it only walks and falls: its attacks, and the fight once it is down,
// are still to come (docs/PLAN.md). Until then the fight is over when it is
// down, and it is left lying there (`leaves`, as arena.js has it).

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { inFootprint, makeHull } from './body.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Its legs, in the order their feet are lifted: a walk, one corner at a time.
// end: 1 the front, -1 the rear; side: 1 its right, -1 its left.
const LEGS = [
  { name: 'Rear left', end: -1, side: -1 },
  { name: 'Front left', end: 1, side: -1 },
  { name: 'Rear right', end: -1, side: 1 },
  { name: 'Front right', end: 1, side: 1 },
];

const pt = () => ({ s: 0, x: 0, y: 0 });

// Where the knee is, given the hip and the ankle: the leg bends in the upright
// plane through both, with the knee on the upper side.
export function kneeOf(hip, ankle, out = pt()) {
  const A = CFG.WALKER_THIGH, B = CFG.WALKER_SHIN;
  const ds = ankle.s - hip.s, dx = ankle.x - hip.x, dy = ankle.y - hip.y;
  const far = Math.hypot(ds, dx, dy) || 1e-6, L = clamp(far, Math.abs(B - A) + 0.01, A + B - 0.01);
  const es = ds / far, ex = dx / far, ey = dy / far;
  const c = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1), k = Math.sqrt(1 - c * c);
  // Straight up, less what of it lies along the leg.
  let us = -ey * es, ux = -ey * ex, uy = 1 - ey * ey;
  const u = Math.hypot(us, ux, uy);
  if (u > 1e-6) { us /= u; ux /= u; uy /= u; } else us = 1;      // hanging straight down, it may bend any way
  out.s = hip.s + A * (es * c + us * k); out.x = hip.x + A * (ex * c + ux * k); out.y = hip.y + A * (ey * c + uy * k);
  return out;
}

// A point of the walker's own, forward and to the right of its middle, when it
// is `round` the circuit by that angle.
function spot(w, a, round, forward, right, out) {
  const c = Math.cos(round), n = Math.sin(round);
  // Facing along the circuit: round is measured from straight ahead of the
  // gate, and grows to the right.
  const hs = -n, hx = c;
  out.s = a.cs + c * CFG.WALKER_CIRCUIT + hs * forward - hx * right;
  out.x = a.cx + n * CFG.WALKER_CIRCUIT + hx * forward + hs * right;
  return out;
}

const sound = (leg) => leg.hp > 0;
const FLOOR = (a) => a.floorY;

// It stands across the plaza from the gate, side on.
function spawn(sim, a) {
  const hp = Math.round(CFG.WALKER_LEG_HP * (1 + CFG.THREAT_BOSS_HP * sim.threat));
  const y = FLOOR(a) + CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const w = {
    id: sim.nextId++, type: 'boss', kind: 'walker', hp: 1, maxHp: 1, radius: CFG.WALKER_HULL[1], flash: 0,
    s: a.cs, x: a.cx, y, ps: a.cs, px: a.cx, py: y, vs: 0, vx: 0, vy: 0,
    leaves: true,             // it lies where it fell
    hull: makeHull(CFG.WALKER_HULL, CFG.WALKER_CUTS),
    parts: [],
    t: 0, round: 0, pace: 0,
    ai: 'intro',              // 'intro' | 'walk' | 'stagger' | 'totter' | 'fall' | 'down'
    aiT: CFG.WALKER_INTRO,
    stepT: 0, next: 0,        // until the next foot is lifted, and which is after that
    dip: 0, dipV: 0,          // how far the hull has sunk on its legs: each footfall jolts it
    crushed: false,           // what was under it when it came down has been
  };
  for (const L of LEGS) {
    const e = {
      id: sim.nextId++, type: 'leg', ...L, hp, maxHp: hp, radius: CFG.WALKER_LIMB[1], score: CFG.WALKER_LEG_SCORE, salvage: CFG.SALVAGE.leg,
      s: 0, x: 0, y: 0, ps: 0, px: 0, py: 0, vs: 0, vx: 0, vy: 0, flash: 0, fireCd: 0,
      hip: pt(), knee: pt(), ankle: pt(), foot: pt(), from: pt(), to: pt(),
      swing: -1,              // 0..1 while the foot is in the air
      gone: false, goneT: 0,  // destroyed, and for how long
    };
    // What it is hit on.
    e.limbs = [
      { a: e.hip, b: e.knee, r: CFG.WALKER_LIMB[0] },
      { a: e.knee, b: e.ankle, r: CFG.WALKER_LIMB[1] },
      { a: e.ankle, b: e.foot, r: CFG.WALKER_LIMB[2] },
    ];
    spot(w, a, 0, L.end * CFG.WALKER_FOOT[0], L.side * CFG.WALKER_FOOT[1], e.foot);
    e.foot.y = FLOOR(a);
    w.parts.push(e);
  }
  place(sim, w, 0);
  for (const e of w.parts) { e.ps = e.s; e.px = e.x; e.py = e.y; }
  return w;
}

// Everything that follows from where the hull and the feet are.
function place(sim, w, dt) {
  const a = sim.stage.arena, h = w.hull, at = { s: w.s, x: w.x };
  spot(w, a, w.round, 0, 0, at);
  w.s = at.s; w.x = at.x;
  h.s = w.s; h.x = w.x; h.y = w.y;
  h.hs = -Math.sin(w.round); h.hx = Math.cos(w.round);
  if (dt > 0) { w.vs = (w.s - w.ps) / dt; w.vx = (w.x - w.px) / dt; w.vy = (w.y - w.py) / dt; }
  h.vs = w.vs; h.vx = w.vx; h.vy = w.vy;
  for (const e of w.parts) {
    if (e.gone) continue;
    const wasA = { ...e.ankle }, wasK = { ...e.knee };
    const [hf, hr, hu] = CFG.WALKER_HIP;
    spot(w, a, w.round, e.end * hf, e.side * hr, e.hip);
    e.hip.y = w.y + hu;
    e.ankle.s = e.foot.s; e.ankle.x = e.foot.x; e.ankle.y = e.foot.y + CFG.WALKER_ANKLE;
    kneeOf(e.hip, e.ankle, e.knee);
    // Aimed at on the shin, as near level with the mech as it can be. Its
    // speed is the shin's own there, not that of the aim sliding up and down.
    const up = FLOOR(a) + clamp(sim.player.y - FLOOR(a), CFG.WALKER_AIM[0], CFG.WALKER_AIM[1]);
    const k = clamp((up - e.ankle.y) / Math.max(1, e.knee.y - e.ankle.y), 0, 1), on = (q, i) => q.a[i] + (q.b[i] - q.a[i]) * k;
    const now = { a: e.ankle, b: e.knee }, was = { a: wasA, b: wasK };
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.s = on(now, 's'); e.x = on(now, 'x'); e.y = on(now, 'y');
    if (dt > 0) { e.vs = (e.s - on(was, 's')) / dt; e.vx = (e.x - on(was, 'x')) / dt; e.vy = (e.y - on(was, 'y')) / dt; }
  }
}

// A foot is picked up, and put down where it will be standing at rest when the
// hull is half-way over it: so far ahead of the hull that it trails behind as
// much as it leads.
function lift(sim, w) {
  const a = sim.stage.arena, up = w.parts.filter(sound);
  let e = null;
  for (let i = 0; i < w.parts.length && !e; i++) {
    const q = w.parts[w.next++ % w.parts.length];
    if (sound(q)) e = q;
  }
  if (!e) return;
  const stance = up.length * CFG.WALKER_STEP - CFG.WALKER_SWING;
  const ahead = CFG.WALKER_PACE / CFG.WALKER_CIRCUIT * (CFG.WALKER_SWING + stance / 2);
  Object.assign(e.from, e.foot);
  spot(w, a, w.round + ahead, e.end * CFG.WALKER_FOOT[0], e.side * CFG.WALKER_FOOT[1], e.to);
  e.to.y = FLOOR(a);
  e.swing = 0;
  sim.events.push({ type: 'footlift', s: e.foot.s, x: e.foot.x, y: e.foot.y });
}

// Those in the air go on to where they are going, whatever else happens.
function swing(sim, w, dt) {
  const p = sim.player;
  for (const e of w.parts) {
    if (e.swing < 0 || e.gone) continue;
    e.swing = Math.min(1, e.swing + dt / CFG.WALKER_SWING);
    const k = smooth(e.swing / 0.88);         // it is over its mark a moment before it lands
    e.foot.s = e.from.s + (e.to.s - e.from.s) * k; e.foot.x = e.from.x + (e.to.x - e.from.x) * k;
    e.foot.y = e.to.y + CFG.WALKER_LIFT * Math.sin(Math.PI * Math.pow(e.swing, 1.5));
    if (e.swing < 1) continue;
    e.swing = -1; e.foot.y = e.to.y;
    w.dipV += 3.2;
    sim.events.push({ type: 'footfall', s: e.foot.s, x: e.foot.x, y: e.foot.y, near: 1 / (1 + Math.hypot(e.foot.s - p.s, e.foot.x - p.x) / 45) });
  }
}

// Its legs go. Each foot it has left will slide out from its hip, WALKER_SPLAY
// at most, and not into anything that stands there.
function buckle(sim, w) {
  w.ai = 'fall'; w.drop = 0;
  for (const e of w.parts) {
    if (e.gone) continue;
    e.swing = -1;
    Object.assign(e.from, e.foot);
    const ds = e.foot.s - e.hip.s, dx = e.foot.x - e.hip.x, d = Math.hypot(ds, dx) || 1, r = CFG.WALKER_LIMB[2];
    const blocked = (out) => sim.arenaObstacles.some((o) => {
      const s = e.hip.s + ds / d * out, x = e.hip.x + dx / d * out;
      return s > o.s0 - r && s < o.s1 + r && x > o.x0 - r && x < o.x1 + r;
    });
    e.splay = CFG.WALKER_SPLAY;
    while (e.splay > CFG.WALKER_SHIN - CFG.WALKER_THIGH + 4 && blocked(e.splay)) e.splay -= 1;
  }
}

function step(sim, w, dt) {
  const a = sim.stage.arena, p = sim.player;
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt; w.aiT -= dt;

  // A leg that has just gone.
  for (const e of w.parts) {
    e.flash = Math.max(0, e.flash - dt);
    if (e.gone) { e.goneT += dt; continue; }
    if (sound(e)) continue;
    e.gone = true; e.flash = 0;
    const left = w.parts.filter(sound).length;
    const falls = w.parts.length - left >= CFG.WALKER_FALLS_AT;
    w.dipV += 9;
    w.ai = falls ? 'totter' : 'stagger';
    w.aiT = falls ? CFG.WALKER_TOTTER : CFG.WALKER_STAGGER;
    sim.events.push({ type: falls ? 'totter' : 'stagger', s: e.s, x: e.x, y: e.y, left });
    if (falls) {
      // It is coming down, and nothing more can be done to it.
      sim.enemies = sim.enemies.filter((q) => !w.parts.includes(q) || !sound(q));
      sim.target = null;
    }
  }

  // How fast it is going round: it sets off and stops like the weight it is.
  const want = w.ai === 'walk' ? CFG.WALKER_PACE : 0;
  w.pace += clamp(want - w.pace, -6 * dt, 3 * dt);
  w.round += w.pace / CFG.WALKER_CIRCUIT * dt;
  // The hull on its legs: a weight on springs.
  w.dipV += (-60 * w.dip - 9 * w.dipV) * dt;
  w.dip += w.dipV * dt;

  const stands = FLOOR(a) + CFG.WALKER_STANDS + CFG.WALKER_HULL[2];
  const lies = FLOOR(a) + CFG.WALKER_HULL[2];
  if (w.ai === 'intro' || w.ai === 'stagger') {
    if (w.aiT <= 0) { w.ai = 'walk'; w.stepT = 0.2; }
  } else if (w.ai === 'walk') {
    w.stepT -= dt;
    if (w.stepT <= 0) { w.stepT += CFG.WALKER_STEP; lift(sim, w); }
  } else if (w.ai === 'totter') {
    if (w.aiT <= 0) buckle(sim, w);
  }
  swing(sim, w, dt);

  if (w.ai === 'fall') {
    w.drop += CFG.WALKER_FALL * dt;
    w.y = Math.max(lies, w.y - w.drop * dt);
    // The feet it has left go out from under it.
    const k = smooth((stands - w.y) / (stands - lies));
    for (const e of w.parts) {
      if (e.gone) continue;
      const ds = e.from.s - e.hip.s, dx = e.from.x - e.hip.x, d = Math.hypot(ds, dx) || 1;
      const out = d + (e.splay - d) * k;
      e.foot.s = e.hip.s + ds / d * out; e.foot.x = e.hip.x + dx / d * out;
      e.foot.y = FLOOR(a) + Math.max(0, e.from.y - FLOOR(a)) * (1 - k);
    }
    // What is under it is crushed, and shoved out from beneath (arena.js).
    if (!w.crushed && p.y < w.y && w.y - CFG.WALKER_HULL[2] <= p.y + CFG.PLAYER_RADIUS && inFootprint(w.hull, p)) {
      w.crushed = true;
      if (p.inv <= 0) hurt(sim, CFG.WALKER_CRUSH, 'crush');
    }
    if (w.y <= lies) {
      w.ai = 'down'; w.aiT = CFG.WALKER_DOWN;
      sim.events.push({ type: 'walkerdown', s: w.s, x: w.x, y: FLOOR(a) });
    }
  } else if (w.ai !== 'down') w.y = stands - w.dip;
  place(sim, w, dt);
  // Down: it does not walk again, and for now that is the end of it.
  if (w.ai === 'down' && w.aiT <= 0) w.hp = 0;
}

// Beaten, it lies there until the fight's last moments are over.
function leave(sim, w, dt) {
  w.ps = w.s; w.px = w.x; w.py = w.y;
  w.t += dt;
  for (const e of w.parts) if (e.gone) e.goneT += dt;
  place(sim, w, dt);
}

export const walker = { spawn, step, leave };
