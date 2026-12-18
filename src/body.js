// body.js — bodies made of solid shapes that move, for a boss that is not one
// ball. Two kinds of shape: a limb, a straight piece with round ends
// { a, b, r } between two points; and a hull, a many-sided block that can turn
// on the flat. Here is what shots, the blade, the lasers and the mech itself
// need to know of them: what a shot meets, what is nearest, and how something
// that has got inside is put out. Everything is in path coordinates (s, x, y).
// No three.js.
//
// An enemy with `limbs` is hit anywhere on them, not in a ball about its
// middle (which is still where it is aimed at). A boss with a `hull` is solid,
// and turns aside whatever hits it there. An enemy with a `range` is armoured
// against shots from far off (bite()).

import { CFG } from './config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const EPS = 1e-9;

// The boss's hull, if there is one: while it fights, and while it goes.
export function hullOf(sim) {
  const b = sim.boss || sim.leaving;
  return (b && b.hull) || null;
}

// How much of its force a shot of the mech's still has where this enemy is, 0..1:
// all of it, but for one armoured against shots from far off. `range`: [how far
// off the mech can be and lose nothing, how far off it has lost what it can, what
// is left then].
export function bite(p, e) {
  if (!e.range) return 1;
  const [near, far, least] = e.range, d = Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y);
  return 1 - (1 - least) * clamp((d - near) / (far - near), 0, 1);
}

// What a hit of the mech's does to an enemy. One that nothing can hurt (`proof`:
// a relay under its ward, the rival while it is down) takes nothing; one that
// only counts hits (`tally`: the rival turned on the mech on the way out) pays
// that much score and takes nothing; anything else loses the hit points, and
// one that is open just now (`amp`: the crab's face while its lens is lit) more
// than that. The first relay to go in a window ends the window for the rest at
// once (hall.js). True if it was hurt.
export function harm(sim, e, amount) {
  if (e.proof) return false;
  if (e.tally) { sim.score += e.tally; return true; }
  e.hp -= amount * (e.amp || 1);
  if (e.hp <= 0 && e.type === 'relay') for (const q of sim.enemies) if (q.type === 'relay' && q !== e) q.proof = true;
  return true;
}

// Is it so far off that it has to be said? (Not for the first few units, or it
// would come and go.)
export const tooFar = (p, e) => bite(p, e) < 0.95;

// --- Limbs ---------------------------------------------------------------------

// Where on a list of limbs is nearest to a point: the point on the limb's
// middle line, its thickness r there, and how far off its surface is.
export function nearestOn(limbs, p, out = {}) {
  out.gap = Infinity;
  for (const l of limbs) {
    const { a, b } = l, ds = b.s - a.s, dx = b.x - a.x, dy = b.y - a.y, dd = ds * ds + dx * dx + dy * dy;
    const k = dd > 0 ? clamp(((p.s - a.s) * ds + (p.x - a.x) * dx + (p.y - a.y) * dy) / dd, 0, 1) : 0;
    const s = a.s + ds * k, x = a.x + dx * k, y = a.y + dy * k;
    const gap = Math.hypot(p.s - s, p.x - x, p.y - y) - l.r;
    if (gap < out.gap) { out.gap = gap; out.s = s; out.x = x; out.y = y; out.r = l.r; }
  }
  return out;
}

// How far along its step (0..1) a shot of this radius meets one of the limbs,
// or -1 if it does not.
export function meetsLimb(limbs, sh, radius) {
  let first = -1;
  const us = sh.s - sh.ps, ux = sh.x - sh.px, uy = sh.y - sh.py, uu = us * us + ux * ux + uy * uy;
  for (const l of limbs) {
    const { a, b } = l, vs = b.s - a.s, vx = b.x - a.x, vy = b.y - a.y, vv = vs * vs + vx * vx + vy * vy;
    const ws = sh.ps - a.s, wx = sh.px - a.x, wy = sh.py - a.y;
    const uv = us * vs + ux * vx + uy * vy, uw = us * ws + ux * wx + uy * wy, vw = vs * ws + vx * wx + vy * wy;
    // The nearest points of the two lines, held to their lengths.
    const den = uu * vv - uv * uv;
    let i = den > EPS ? clamp((uv * vw - vv * uw) / den, 0, 1) : 0;
    const j = vv > 0 ? clamp((uv * i + vw) / vv, 0, 1) : 0;
    i = uu > 0 ? clamp((uv * j - uw) / uu, 0, 1) : 0;
    const gs = ws + us * i - vs * j, gx = wx + ux * i - vx * j, gy = wy + uy * i - vy * j;
    const d2 = gs * gs + gx * gx + gy * gy, r = l.r + radius;
    if (d2 >= r * r) continue;
    const enter = uu > 0 ? Math.max(0, i - Math.sqrt((r * r - d2) / uu)) : 0;
    if (first < 0 || enter < first) first = enter;
  }
  return first;
}

// The mech has run into them: put out sideways, since they stand upright, and
// its speed into them lost. It is never jerked, only pushed (BODY_SHOVE). A
// limb that is held out level (`free`: the crab's claws) puts it out whichever
// way is nearest, over and under too.
export function pushFromLimbs(limbs, m, dt) {
  const q = pushFromLimbs.q || (pushFromLimbs.q = {});
  for (const l of limbs) {
    nearestOn([l], m, q);
    const deep = CFG.PLAYER_RADIUS - q.gap;
    if (deep <= 0) continue;
    const ds = m.s - q.s, dx = m.x - q.x, dy = l.free ? m.y - q.y : 0, d = Math.hypot(ds, dx, dy);
    if (d < 1e-3) continue;
    const go = Math.min(deep * Math.hypot(ds, dx, m.y - q.y) / d, CFG.BODY_SHOVE * dt);
    m.s += ds / d * go; m.x += dx / d * go; m.y += dy / d * go;
    const into = (m.vs * ds + m.vx * dx + m.vy * dy) / d;
    if (into < 0) { m.vs -= into * ds / d; m.vx -= into * dx / d; m.vy -= into * dy / d; }
  }
}

// --- The hull ---------------------------------------------------------------------

// { s, x, y: its middle; hs, hx: which way it faces, flat; vs, vx, vy; spin:
// how fast it is turning, to the right, radians a second; half: [forward,
// right, up], its size each way from the middle; faces: [f, r, u, d]
// for each, which way it looks and how far out it is }. The one that looks
// straight up is ground to stand on.
export function makeHull(half, cuts) {
  const [f, r, u] = half;
  const faces = [[0, 0, 1, u], [0, 0, -1, u], [1, 0, 0, f], [-1, 0, 0, f], [0, 1, 0, r], [0, -1, 0, r]];
  // A cut takes an edge off: through two points, each [forward, right, up].
  for (const [nf, nr, nu, on] of cuts) {
    const n = Math.hypot(nf, nr, nu);
    for (const a of nf ? [1, -1] : [0]) for (const b of nr ? [1, -1] : [0]) {
      faces.push([nf * a / n, nr * b / n, nu / n, (nf * on[0] + nr * on[1] + nu * on[2]) / n]);
    }
  }
  return { s: 0, x: 0, y: 0, hs: 1, hx: 0, vs: 0, vx: 0, vy: 0, spin: 0, half, faces };
}

// How far along the straight line from a to b (0..1) it first meets the hull,
// 0 if it starts inside, or -1 if it misses.
export function meetsHull(h, as, ax, ay, bs, bx, by) {
  const f0 = (as - h.s) * h.hs + (ax - h.x) * h.hx, r0 = (ax - h.x) * h.hs - (as - h.s) * h.hx, u0 = ay - h.y;
  const df = (bs - as) * h.hs + (bx - ax) * h.hx, dr = (bx - ax) * h.hs - (bs - as) * h.hx, du = by - ay;
  let t0 = 0, t1 = 1;
  for (const [nf, nr, nu, d] of h.faces) {
    const out = nf * f0 + nr * r0 + nu * u0 - d, going = nf * df + nr * dr + nu * du;
    if (Math.abs(going) < EPS) { if (out > 0) return -1; continue; }
    const t = -out / going;
    if (going < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return -1;
  }
  return t0;
}

// Is there hull on the straight line between these two?
export function hullBetween(h, a, b) {
  return !!h && meetsHull(h, a.s, a.x, a.y, b.s, b.x, b.y) >= 0;
}

// Is a point above or below the hull, within `pad` of its outline?
export function inFootprint(h, p, pad = 0) {
  const f = (p.s - h.s) * h.hs + (p.x - h.x) * h.hx, r = (p.x - h.x) * h.hs - (p.s - h.s) * h.hx;
  return h.faces.every(([nf, nr, nu, d]) => nu !== 0 || nf * f + nr * r < d + pad);
}

// The mech and the hull: one that has got inside is put out through the
// nearest face and loses its speed into it. The top is a floor like any other:
// it stands ARENA_STAND above it, and is carried along, and round (`m.riding`). There is
// no way out downwards where there is no room to stand beneath. Returns how
// high the top is if it is standing there, or null.
export function pushFromHull(h, m, floorY, dt) {
  const R = CFG.PLAYER_RADIUS, STAND = CFG.ARENA_STAND, top = h.y + h.half[2];
  if (m.riding) {
    m.s += h.vs * dt; m.x += h.vx * dt;
    if (h.spin) {
      const c = Math.cos(h.spin * dt), n = Math.sin(h.spin * dt), ds = m.s - h.s, dx = m.x - h.x;
      m.s = h.s + ds * c - dx * n; m.x = h.x + dx * c + ds * n;
    }
    // It keeps its feet on as the hull dips under it, unless it is climbing.
    if (m.vy <= 0 && m.y - (top + STAND) < 0.6 && m.y > top) m.y = Math.min(m.y, top + STAND);
  }
  m.riding = false;
  const f = (m.s - h.s) * h.hs + (m.x - h.x) * h.hx, r = (m.x - h.x) * h.hs - (m.s - h.s) * h.hx, u = m.y - h.y;
  const room = h.y - h.half[2] - floorY >= STAND + R;
  let least = Infinity, way = null;
  for (const face of h.faces) {
    const [nf, nr, nu, d] = face, flat = Math.hypot(nf, nr), up = nu === 1;
    const deep = d + (up ? STAND : R) - (nf * f + nr * r + nu * u);
    if (up ? deep < -EPS : deep <= 0) return null;
    if (nu < 0 && !room) {
      if (flat < 0.01) continue;
      if (deep / flat < least) { least = deep / flat; way = [nf / flat, nr / flat, 0]; }
    } else if (deep < least) { least = deep; way = face; }
  }
  if (!way) return null;
  const [nf, nr, nu] = way, ns = nf * h.hs - nr * h.hx, nx = nf * h.hx + nr * h.hs;
  const go = Math.min(least, CFG.BODY_SHOVE * dt);
  m.s += ns * go; m.x += nx * go; m.y += nu * go;
  const into = m.vs * ns + m.vx * nx + m.vy * nu;
  if (into < 0) { m.vs -= into * ns; m.vx -= into * nx; m.vy -= into * nu; }
  if (nu !== 1 || go < least) return null;
  m.riding = true;
  return top;
}
