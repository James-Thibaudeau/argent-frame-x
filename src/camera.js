// camera.js — where the camera stands in an arena: what it watches (watch()),
// and where it is and what it looks at (arenaCamera()). The path's camera is
// render.js's own, but for what keeps the mech in the picture and the camera out
// of the train (keepIn(), keepUp(), pastCars() and sideOf(), at the end), and a
// cutscene's is scene.js's. Everything here is in path coordinates (s, x, y);
// only render.js turns them into world space. It reads the simulation and never
// changes it. No three.js, so the check can fly it.
//
// Away from anything solid the camera stands behind the mech, on the line from
// what it is fighting (stand()). That place takes no account of what is there,
// so it is only where the camera *wants* to be. The camera itself is a thing
// that moves, and is kept out of what is solid (follow()):
//
//   - What it has no room for behind the mech it comes in for, along its own
//     line, so it goes on looking straight at what is in front, and steering
//     means what it did (comeIn()). It looks a moment ahead of the mech, and
//     has begun before it has to. Very near, it rises: with the mech's back to
//     a wall it looks over its head. Its lens widens as it comes.
//   - What is low it goes over.
//   - Only the wards of the hall's relays make it go round (goRound()). They
//     are not solid to the mech, which can stand in one, and then there is no
//     room behind it at all.
//   - Whatever that leaves, it slows as it closes on a thing and never touches
//     it (follow()). It is free to slide along it, or round its corner.
//
// Going round a pillar instead would leave the pillar between it and the mech.
// Close in, over the mech's head, the mech and what it is fighting share the
// picture (tiltOf()). If all the same it is left behind something the mech has
// gone round, it is put straight in its place (cam.cut: once in half an hour).
//
// Clear of things it is exactly in its place, and it eases back there after.

import { CFG } from './config.js';
import { hullOf, inFootprint } from './body.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Against a rival it stands to one side of the mech, and a little up: the
// right of what is on the screen.
const SHOULDER = [3.6, 1.3];
// How fast it swings round (radians a second): close to the rival, and far off.
// Quick enough to find the rival again while it is still open after a rush has gone by.
const TURN = [5.5, 8];

export const ROOM = 1;           // how far it is kept from what is solid: the corners of its near plane are 0.8 off
export const SHAKEN = 0.6;        // ...and at the very least, however it is shaken
const SLOW = 0.1;                // seconds: it closes on a thing no faster than would take it there in this time
const APART = 5.5;               // how near it comes to the mech's middle
const BACK = 5;                  // how fast it goes back to its place
const IN = 24, OUT = 9;          // how quickly its arm shortens when it must, and lengthens after
const LOST = 12;                 // this far off its place, with something between it and the mech, it is left behind
const SHIFT = 60;                // how fast the way out of a thing may change from one side of it to another
const SQUEEZED = 10;             // how fast it may be pushed aside between the mech and a thing, beyond how they move
const STEP = 0.8;                // the furthest it goes in one go, near things
const SEE = 12;                  // how near a thing is before it is asked about
// The ward of a relay in the hall, as art/hall.js draws it: how far out it is
// at its foot, and how far above the relay's top it goes.
export const WARD = { r: 8.3, over: 5 };
const WARD_UP = 6;               // how fast its room is taken when it comes up round the camera (so 1/6 s)
const AHEAD = 0.3;              // seconds: how far on it looks for what it will have to come in for
const LOOKS = 6;                 // ...and in how many looks
const FAST = 60;                 // ...the mech going no faster than this (a dash is soon over)
const OVER = 4;                  // it goes over a thing if that takes it no further up than this
const ROUND = 6;                 // how near the ward the mech is when the camera begins to go round
const RISE = 13;                 // it begins to rise this near the mech
const TOP = 8;                   // ...and is this high over its middle with none of its arm left
const WIDE = 22;                 // how much wider its lens would be with all of its arm gone (degrees)
const WIDEST = 96;               // ...and if that will not hold both the mech and what it is fighting, no wider than this
const DIP = 50;                  // how quickly it does that, and looks down to the mech
const LOW = 0.7, HIGH = 0.9;    // how far down the picture the mech may then be, and how far up it the other (of half its height)
const KEEP = 0.96;               // ...and how far either may be while it is still on its way there
const CATCH = 5;                 // radians a second: what it is hurried by, to keep the mech in
const AIM = 0.5;                 // when it is off its place, the mech is kept within this of the middle (radians)

// How much further out than its box a thing is drawn.
const drawn = (o) => (o.relay !== undefined ? 1.4 : o.rod !== undefined ? 0.3 : 0);
// What is left of a relay when it has gone is drawn, though nothing stops at it.
const STUMP = [3.4, 9.6];

// --- What it watches -----------------------------------------------------------
// The boss, the part of it that is locked, or once the fight is over whatever
// goes on after it. f: { s, x, y, on }.
export function watch(f, sim, dt) {
  const boss = sim.boss, A = sim.stage.arena, arena = sim.mode === 'arena', gone = !boss && arena ? sim.leaving : null;
  const go = (s, x, y, k) => { f.s = lerp(f.s, s, k); f.x = lerp(f.x, x, k); f.y = lerp(f.y, y, k); };
  if (boss && boss.parts) {
    // A boss made of parts is looked at where it is locked on, but a little up
    // towards its hull; and the eye is drawn, not thrown, from part to part.
    const part = sim.target, to = part || boss;
    go(to.s, to.x, part && boss.kind === 'walker' ? lerp(part.y, boss.y + CFG.WALKER_HULL[2], 0.35) : to.y, f.on ? ease(5, dt) : 1);
    f.on = true;
  } else if (boss) { f.s = boss.s; f.x = boss.x; f.y = boss.y; }
  // Once the hall's fight is over it is the rival, going for the far door.
  else if (gone && gone.ace) go(gone.ace.s, gone.ace.x, gone.ace.y, ease(3, dt));
  // Once the crab has gone, the mech leaves by itself: the way out ahead of it.
  else if (gone && gone.kind === 'crab' && gone.away) go(A.entryS - 300, A.cx, 0, ease(2, dt));
  // Once the dish's fight is over the mech is flown (dish.js): the rival is
  // watched, thrown into the mount and getting up out of the wreck, and
  // when it takes off the eye goes to the far rim, ahead of the mech.
  else if (dishAway(sim)) go(A.exitS + 200, A.cx, A.floorY + CFG.DISH_OUT_Y, ease(1.6, dt));
  else if (gone && gone.kind === 'rival' && gone.dish) go(gone.s, gone.x, gone.y, ease(3, dt));
  else f.on = false;
}
const dishAway = (sim) => { const g = !sim.boss && sim.mode === 'arena' && sim.leaving; return !!g && g.kind === 'rival' && !!g.dish && g.act === 'away'; };

// --- Where it wants to be ------------------------------------------------------
// Swung round behind the mech, seen from what it watches (f), whatever is
// there. cam keeps what is eased from frame to frame. Sets cam.place.
export function stand(cam, sim, f, dt) {
  const p = sim.player, A = sim.stage.arena, boss = sim.boss;
  if (cam.ds === undefined) { cam.ds = -1; cam.dx = 0; }
  cam.ground = lerp(cam.ground || 0, p.grounded ? 1 : 0, ease(14, dt));
  // It swings round behind the mech, no faster than a quick look over the
  // shoulder: when a rival rushes past it is not to be thrown.
  const bs = p.s - f.s, bx = p.x - f.x, bd = Math.hypot(bs, bx);
  if (bd > 2) {
    const have = Math.atan2(cam.dx, cam.ds), want = Math.atan2(bx, bs);
    let turn = Math.atan2(Math.sin(want - have), Math.cos(want - have));
    const most = (TURN[0] + (TURN[1] - TURN[0]) * clamp((bd - 6) / 34, 0, 1)) * dt;
    turn = clamp(turn * ease(6, dt), -most, most);
    cam.ds = Math.cos(have + turn); cam.dx = Math.sin(have + turn);
  }
  cam.boost = lerp(cam.boost || 0, clamp(p.speed / CFG.ARENA_SPEED, 0, CFG.ARENA_BOOST) / CFG.ARENA_BOOST, ease(4, dt));
  const back = 10.5 + 5 * cam.boost + 3 * cam.ground;      // further off on the ground, to see it run
  // Off the shoulder from a boss that is a mech.
  // (Flown out after it, the camera comes back in behind the mech.)
  if (boss) cam.shoulder = lerp(cam.shoulder || 0, boss.radius < 4 ? 1 : 0, ease(3, dt));
  else if (dishAway(sim)) cam.shoulder = lerp(cam.shoulder || 0, 0, ease(1.6, dt));
  const off = cam.shoulder || 0, at = cam.place || (cam.place = [0, 0, 0]);
  at[0] = p.s + cam.ds * back + cam.dx * SHOULDER[0] * off;
  at[1] = p.x + cam.dx * back - cam.ds * SHOULDER[0] * off;
  inWall(at, A);
  at[2] = Math.min(p.y + 3.2 - cam.ground + SHOULDER[1] * off, lidOf(sim));
  // Over or under a hull it would be in.
  const h = hullOf(sim);
  let clear = 0;
  if (h && inFootprint(h, { s: at[0], x: at[1] }, 1.5)) {
    const over = h.y + h.half[2] + 1.6 - at[2], below = h.y - h.half[2] - 1.2 - at[2];
    if (over > 0 && below < 0) clear = over < -below ? over : below;
  }
  cam.clear = lerp(cam.clear || 0, clear, ease(7, dt));
  at[2] += cam.clear;
  return bd;
}
// (After the train there is no lid: the mech goes up and away.)
const lidOf = (sim) => (sim.leaving && sim.leaving.kind === 'loco' && sim.leaving.away ? Infinity : sim.stage.arena.topY - 1);
function inWall(at, A) {
  const d = Math.hypot(at[0] - A.cs, at[1] - A.cx), most = A.radius + 1;
  if (d > most) { at[0] = A.cs + (at[0] - A.cs) / d * most; at[1] = A.cx + (at[1] - A.cx) / d * most; }
}

// --- What it is kept out of ----------------------------------------------------
// Everything solid within `reach` of a point, into `out`: how far off its
// surface is (d, less than nothing inside it), which way is out of it (n),
// and how fast it is itself moving (v). The surface is `room` out from the
// thing as it is drawn. `up`: how far each ward has come up (cam.wards).
function solids(sim, at, room, reach, up, out) {
  out.length = 0;
  for (const o of sim.arenaObstacles) box(at, o.s0, o.s1, o.x0, o.x1, o.y0, o.y1, drawn(o), room, reach, out);
  for (const r of relaysOf(sim)) {
    if (r.gone) box(at, r.s - STUMP[0], r.s + STUMP[0], r.x - STUMP[0], r.x + STUMP[0], r.foot, r.foot + STUMP[1], 0, room, reach, out);
    const k = up ? up[r.index] || 0 : r.proof && !r.gone ? 1 : 0;
    if (k <= 0) continue;
    // A ward: a round shell, open to nothing but the sky.
    const ds = at[0] - r.s, dx = at[1] - r.x, l = Math.hypot(ds, dx), side = l - (WARD.r + room) * k, over = at[2] - (r.top + WARD.over + room);
    if (side > reach || over > reach) continue;
    if (over > side) out.push({ d: over, n: [0, 0, 1], v: null });
    else out.push({ d: side, n: l > 1e-6 ? [ds / l, dx / l, 0] : [1, 0, 0], v: null });
  }
  const h = hullOf(sim);
  if (h) {
    const f = (at[0] - h.s) * h.hs + (at[1] - h.x) * h.hx, r = (at[1] - h.x) * h.hs - (at[0] - h.s) * h.hx, u = at[2] - h.y;
    let d = -Infinity, face = null;
    for (const q of h.faces) { const e = q[0] * f + q[1] * r + q[2] * u - q[3] - room; if (e > d) { d = e; face = q; } }
    if (d < reach) out.push({ d, n: [face[0] * h.hs - face[1] * h.hx, face[0] * h.hx + face[1] * h.hs, face[2]], v: h });
  }
  return out;
}
function box(at, s0, s1, x0, x1, y0, y1, more, room, reach, out) {
  s0 -= more; s1 += more; x0 -= more; x1 += more; y0 -= more; y1 += more;
  const far = room + reach;
  if (at[0] < s0 - far || at[0] > s1 + far || at[1] < x0 - far || at[1] > x1 + far || at[2] < y0 - far || at[2] > y1 + far) return;
  const cs = clamp(at[0], s0, s1), cx = clamp(at[1], x0, x1), cy = clamp(at[2], y0, y1);
  const ds = at[0] - cs, dx = at[1] - cx, dy = at[2] - cy, l = Math.hypot(ds, dx, dy);
  if (l > 1e-6) { if (l - room < reach) out.push({ d: l - room, n: [ds / l, dx / l, dy / l], v: null }); return; }
  // Inside: out by the nearest side, but never down into the floor it stands on.
  const by = [at[0] - s0, s1 - at[0], at[1] - x0, x1 - at[1], at[2] - y0, y1 - at[2]];
  let i = 0;
  for (let k = 1; k < 6; k++) if (k !== 4 && by[k] < by[i]) i = k;
  const n = [0, 0, 0];
  n[i >> 1] = i & 1 ? 1 : -1;
  out.push({ d: -by[i] - room, n, v: null });
}
const NO_RELAYS = [];
const relaysOf = (sim) => (sim.boss && sim.boss.relays) || (sim.leaving && sim.leaving.relays) || NO_RELAYS;

const found = [];
// Is a point within `room` of anything the camera is kept out of?
// (`up`: how far each ward has come up round the camera; without it, those that
// are up are all the way up.)
export function within(sim, at, room = 0, up = null) {
  return solids(sim, at, room, 0, up, found).some((q) => q.d < -1e-6);
}

// Put a point out of whatever it is in, at once. For what has come down where
// the camera is, and for a camera that has been shaken. Changes `at`.
export function putOut(sim, at, room = SHAKEN, up = null) {
  // More than once: getting out of one thing may be into the next.
  for (let pass = 0; pass < 6; pass++) {
    let worst = null;
    for (const q of solids(sim, at, room, 0, up, found)) if (q.d < -1e-6 && (!worst || q.d < worst.d)) worst = q;
    if (!worst) break;
    for (let i = 0; i < 3; i++) at[i] -= worst.n[i] * worst.d;
  }
  return at;
}

// --- Going there ---------------------------------------------------------------
// How far round the mech it has to go to be out of a ward, once there is no
// room for it between the two: turns the place it wants to be, about the mech.
function goRound(cam, sim, dt) {
  const p = sim.player, at = cam.place, as = at[0] - p.s, ax = at[1] - p.x, arm = Math.hypot(as, ax);
  let to = 0;
  for (const r of relaysOf(sim)) {
    if (!cam.wards[r.index] || arm < 1) continue;
    const rs = r.s - p.s, rx = r.x - p.x, far = Math.hypot(rs, rx), R = WARD.r + ROOM + 0.5;
    if (far > R + ROUND || far < 0.5) continue;
    const near = Math.min(arm, Math.hypot(far, R)), c = (far * far + near * near - R * R) / (2 * far * near);
    const past = Math.atan2(as * rx - ax * rs, as * rs + ax * rx);          // where the relay is, round from the arm
    // The way it has begun to go round, or else the shorter.
    const way = Math.abs(cam.round) > 0.1 ? Math.sign(cam.round) : past > 0 ? -1 : 1;
    const need = (c >= 1 ? 0 : Math.acos(Math.max(c, -1))) + past * way;
    if (need > 0) to = way * need * smooth((R + ROUND - far) / ROUND);
  }
  cam.round = Math.abs(cam.round) < 1e-3 && !to ? 0 : lerp(cam.round, to, ease(5, dt));
  if (!cam.round) return;
  const c = Math.cos(cam.round), n = Math.sin(cam.round);
  at[0] = p.s + as * c - ax * n; at[1] = p.x + as * n + ax * c;
  inWall(at, sim.stage.arena);
}

// How high above the mech the camera is with `k` (0..1) of its arm, when with
// all of it, `arm` back, it would be `up`: over the mech's head as it comes in.
// (What the arena's own wall has already taken of the arm does not count.)
const risen = (k, arm, up) => (up <= 0 ? up : up + high(k * arm, up) - high(arm, up));
const high = (b, up) => up + Math.max(0, TOP - up) * smooth(1 - b / RISE);

// How much of its arm (0..1) the camera has before it is in something, with
// the mech at (s, x) and the arm (as, ax) long. Low things it goes over: how
// far up that takes it goes in cam.over.
function room(cam, sim, s, x, as, ax, w) {
  const p = sim.player, up = cam.place[2] - p.y, y = cam.place[2], arm = Math.hypot(as, ax);
  let least = 1;
  for (const o of sim.arenaObstacles) {
    // (No nearer the mech than it is: beside a thing, it is only what is behind it that counts.)
    const m = Math.min(drawn(o) + ROOM, Math.max(o.s0 - s, s - o.s1, o.x0 - x, x - o.x1) - 0.01);
    const t = cuts(s, x, as, ax, o.s0 - m, o.s1 + m, o.x0 - m, o.x1 + m);
    if (t < 0 || t >= least) continue;
    const h = p.y + risen(t, arm, up);
    if (h >= o.y1 + m || h <= o.y0 - m) continue;
    if (o.y1 + m - y < OVER) { cam.over = Math.max(cam.over, (o.y1 + m - y) * w); continue; }
    least = t;
  }
  for (const r of relaysOf(sim)) {
    const R = (WARD.r + ROOM) * (cam.wards[r.index] || 0);
    if (!R || Math.hypot(s + as - r.s, x + ax - r.x) >= R) continue;
    // Its place is in the ward: in along the arm to where that begins.
    const ds = s - r.s, dx = x - r.x, far = ds * ds + dx * dx - R * R;
    if (far <= 0) continue;
    const l = as * as + ax * ax, h = ds * as + dx * ax;
    least = Math.min(least, clamp((-h - Math.sqrt(Math.max(0, h * h - l * far))) / l, 0, 1));
  }
  return least;
}
// Where a line on the flat first comes to a box, 0..1; -1 if it does not.
function cuts(s, x, ds, dx, s0, s1, x0, x1) {
  let t0 = 0, t1 = 1;
  if (Math.abs(ds) < 1e-9) { if (s <= s0 || s >= s1) return -1; }
  else { const a = (s0 - s) / ds, b = (s1 - s) / ds; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (Math.abs(dx) < 1e-9) { if (x <= x0 || x >= x1) return -1; }
  else { const a = (x0 - x) / dx, b = (x1 - x) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t0 < t1 ? t0 : -1;
}

// Bring its place in along the arm, as much as it must and as much as it is
// about to have to: it looks AHEAD of the mech, as the mech is going, and what
// is further off counts for less, so that it has begun before it needs to.
function comeIn(cam, sim, dt) {
  const p = sim.player, at = cam.place, as = at[0] - p.s, ax = at[1] - p.x, up = at[2] - p.y;
  const v = Math.hypot(p.vs, p.vx), k = v > FAST ? FAST / v : 1, turn = dt ? clamp(Math.atan2(cam.as * ax - cam.ax * as, cam.as * as + cam.ax * ax) / dt, -3, 3) : 0;
  cam.as = as; cam.ax = ax;
  cam.turn = lerp(cam.turn, turn, ease(12, dt));
  // (No further on than the first thing that will stop it.)
  const vs = p.vs * k * AHEAD, vx = p.vx * k * AHEAD;
  let least = 1, free = 1; cam.over = 0;
  for (const o of sim.arenaObstacles) {
    if (p.y > o.y1 + 1 || p.y < o.y0 - 1) continue;
    const t = cuts(p.s, p.x, vs, vx, o.s0 - 1, o.s1 + 1, o.x0 - 1, o.x1 + 1);
    if (t >= 0 && t < free) free = t;
  }
  for (let i = 0; i <= LOOKS; i++) {
    const on = Math.min(free, i / LOOKS), t = i / LOOKS * AHEAD, w = 1 - smooth(i / (LOOKS + 1)), c = Math.cos(cam.turn * t), n = Math.sin(cam.turn * t);
    least = Math.min(least, 1 - w * (1 - room(cam, sim, p.s + vs * on, p.x + vx * on, as * c - ax * n, as * n + ax * c, w)));
  }
  draw(cam, 'arm', least, dt, least < cam.arm ? IN : OUT);
  draw(cam, 'lift', cam.over, dt, cam.over > cam.lift ? IN : OUT);
  cam.arm = Math.min(cam.arm, 1);
  if (cam.arm < 1) {
    at[0] = p.s + as * cam.arm; at[1] = p.x + ax * cam.arm;
    at[2] = Math.min(p.y + risen(cam.arm, Math.hypot(as, ax), up), Math.max(at[2], lidOf(sim)));
  }
  at[2] += cam.lift;
  // Where the mech is itself nearer to a thing than the camera may be, or the
  // arm is still on its way in: out to where there is room. That may be now
  // this side of a thing and now that, so it changes no faster than SHIFT.
  const to = putOut(sim, at.slice(), ROOM, cam.wards), out = cam.shift, by = to.map((v, i) => v - at[i] - out[i]), far = Math.hypot(...by), part = dt && far > SHIFT * dt ? SHIFT * dt / far : 1;
  for (let i = 0; i < 3; i++) at[i] += out[i] += by[i] * part;
}

// Draw one of cam's numbers to where it is to be, as a spring with no bounce
// does, so that it never starts or stops short. w: how quickly.
function draw(cam, name, to, dt, w) {
  const speed = name + 'V', x = cam[name] - to, v = cam[speed] || 0, e = Math.exp(-w * dt), t = (v + w * x) * dt;
  cam[name] = to + (x + t) * e; cam[speed] = (v - w * t) * e;
  if (Math.abs(cam[name] - to) < 2e-3 && Math.abs(cam[speed]) < 0.05) { cam[name] = to; cam[speed] = 0; }
}

// Is there something between two points?
const parted = (sim, a, b) => sim.arenaObstacles.some((o) => Math.min(a[2], b[2]) < o.y1 && Math.max(a[2], b[2]) > o.y0
  && cuts(a[0], a[1], b[0] - a[0], b[1] - a[1], o.s0, o.s1, o.x0, o.x1) >= 0);

const lost = (cam, sim) => Math.hypot(cam.eye[0] - cam.was[0], cam.eye[1] - cam.was[1], cam.eye[2] - cam.was[2]) > LOST && parted(sim, cam.eye, [sim.player.s, sim.player.x, sim.player.y]);

const near = [], go = [0, 0, 0], mech = [0, 0, 0];
// Move the camera (cam.eye) on from where it was to its place, or as near it
// as it can get.
function follow(cam, sim, dt) {
  const p = sim.player, place = cam.place, eye = cam.eye, was = cam.was, k = ease(BACK * (1 + Math.max(0, Math.hypot(was[0] - eye[0], was[1] - eye[1], was[2] - eye[2]) - 4) / 4), dt);
  // Along with its place first, as the mech and the swing take it; and then
  // some of what it is off by. (Caught behind the corner of something, it makes
  // for the mech instead, which has just come by there.)
  mech[0] = p.s; mech[1] = p.x; mech[2] = p.y;
  const caught = parted(sim, eye, place);
  let off = 0;
  for (let i = 0; i < 3; i++) {
    const by = was[i] - eye[i];
    off = Math.max(off, Math.abs(by));
    go[i] = place[i] - was[i] + (caught ? mech[i] - eye[i] : by) * k;
  }
  const far = Math.hypot(go[0], go[1], go[2]), apart = Math.min(APART, Math.hypot(place[0] - p.s, place[1] - p.x, place[2] - p.y));
  let held = false;
  if (solids(sim, eye, ROOM, SEE + far, cam.wards, near).length) {
    const n = Math.min(24, Math.max(1, Math.ceil(far / STEP))), part = 1 - Math.exp(-dt / n / SLOW), q = dt / n;
    // (The mech goes with it, from where it was to where it is.)
    for (let i = 0; i < n; i++) {
      const m = (i + 1) / n - 1, step = [go[0] / n, go[1] / n, go[2] / n];
      mech[0] = p.s + p.vs * dt * m; mech[1] = p.x + p.vx * dt * m; mech[2] = p.y + p.vy * dt * m;
      if (i) solids(sim, eye, ROOM, SEE, cam.wards, near);
      if (limit(step, eye, near, part, q, off > 0 || held ? p : null, apart)) held = true;
      for (let k = 0; k < 3; k++) eye[k] += step[k];
    }
  } else for (let i = 0; i < 3; i++) eye[i] += go[i];      // nothing near: there in one go
  // In its place, once it is as good as there.
  if (!held && Math.hypot(place[0] - eye[0], place[1] - eye[1], place[2] - eye[2]) < (off > 0 ? 0.02 : 1e-6)) for (let i = 0; i < 3; i++) eye[i] = place[i];
}

// Take out of a step whatever would bring the camera on to something too
// fast, or too near the mech, changing it as little as will do. True if
// anything had to be.
function limit(step, eye, things, part, q, p, apart) {
  const rules = [], most = Math.hypot(...step) + (p ? Math.hypot(p.vs, p.vx, p.vy) * q : 0) + SQUEEZED * q;
  if (p) {
    const ds = eye[0] - mech[0], dx = eye[1] - mech[1], dy = eye[2] - mech[2], l = Math.hypot(ds, dx, dy) || 1, n = [ds / l, dx / l, dy / l];
    rules.push({ n, least: p.vs * q * n[0] + p.vx * q * n[1] + p.vy * q * n[2] - (l - apart) * part, push: 0 });
  }
  // (Things last, so that where there is room for only one it is the mech that is too near.)
  for (const { d, n, v } of things) rules.push({ n, least: (v ? ((v.vs || 0) * n[0] + (v.vx || 0) * n[1] + (v.vy || 0) * n[2]) * q : 0) - d * part, push: 0 });
  let any = false;
  for (let pass = 0; pass < 12; pass++) {
    let moved = 0;
    for (const r of rules) {
      const short = r.least - (step[0] * r.n[0] + step[1] * r.n[1] + step[2] * r.n[2]), push = Math.max(0, r.push + short) - r.push;
      if (!push) continue;
      r.push += push; moved = Math.max(moved, Math.abs(push)); any = true;
      for (let k = 0; k < 3; k++) step[k] += r.n[k] * push;
    }
    if (moved < 1e-4) break;
  }
  // Between the mech and a thing there may be nowhere to go but aside, and a
  // long way: no quicker than this. (Less of a step is into nothing either.)
  const l = Math.hypot(...step);
  if (any && l > most) for (let k = 0; k < 3; k++) step[k] *= most / l;
  return any;
}

// --- The arena's camera --------------------------------------------------------
// One frame of it. cam is the caller's to keep, and f what it watches. Sets
// cam.eye (where it is), cam.look (what it looks at) and cam.fov.
export function arenaCamera(cam, sim, f, dt) {
  const p = sim.player, bd = cam.bd = stand(cam, sim, f, dt), raw = cam.raw = cam.place.slice(), wards = cam.wards || (cam.wards = []);
  for (const r of relaysOf(sim)) wards[r.index] = r.proof && !r.gone ? Math.min(1, (cam.eye ? wards[r.index] || 0 : 1) + WARD_UP * dt) : 0;
  cam.round = cam.round || 0;
  goRound(cam, sim, dt);
  const place = cam.place, full = [place[0], place[1]];
  if (!cam.eye) { cam.arm = 1; cam.lift = cam.wide = cam.dip = cam.armV = cam.liftV = cam.wideV = cam.dipV = 0; cam.shift = [0, 0, 0]; cam.turn = 0; cam.as = place[0] - p.s; cam.ax = place[1] - p.x; }
  comeIn(cam, sim, dt);
  // Just come, or the mech put somewhere else, or left behind something the
  // mech has gone round: straight there.
  cam.cut = !cam.eye || Math.hypot(place[0] - cam.was[0], place[1] - cam.was[1], place[2] - cam.was[2]) > 40 || lost(cam, sim);
  if (cam.cut) {
    cam.eye = place.slice(); cam.aside = 0;
  } else follow(cam, sim, dt);
  cam.was = place.slice();
  putOut(sim, cam.eye, SHAKEN, wards);
  // As it comes in its lens widens: the mech grows less by it, and stays in the picture.
  const by = (at) => Math.hypot(at[0] - p.s, at[1] - p.x, at[2] - p.y), nearer = clamp(1 - by(cam.eye) / by(raw), 0, 1);
  const lens = 60 + 20 * cam.boost + 4 * cam.ground;
  cam.fov = lens + WIDE * nearer;
  // Over the mech's head, or with the arena's wall behind it, there may be more
  // between it and what it is fighting than the lens takes in.
  cam.close = smooth(nearer * 3);
  const need = 2 * (below(cam, p, cam.eye) + above(f, cam.eye)) / (lerp(HIGH, LOW, cam.close) + HIGH) * 180 / Math.PI;
  draw(cam, 'wide', Math.max(0, Math.min(need, WIDEST) - cam.fov), dt, DIP);
  cam.fov += cam.wide;
  // Off its place it may see the mech from the side: turned to it, then, until
  // it is no further than AIM from the middle.
  const aside = askew(cam, p, cam.eye) * smooth(Math.max(Math.abs(cam.round) * 3, Math.hypot(cam.eye[0] - full[0], cam.eye[1] - full[1]) / 3));
  cam.aside = Math.abs(cam.aside || 0) < 1e-3 && !aside ? 0 : lerp(cam.aside || 0, aside, ease(8, dt));
  // How far up or down it looks, against how far it would from its place. If it
  // is so far behind that the mech is out at the bottom of the picture, or close
  // in what it is fighting at the top, it is hurried. The mech comes first.
  const to = tiltOf(cam, sim, f, bd, cam.eye, cam.fov, cam.close), from = tiltOf(cam, sim, f, bd, raw, lens, 0);
  draw(cam, 'dip', to - from, dt, DIP);
  const edge = KEEP * cam.fov * Math.PI / 360;
  const lowest = cam.close ? above(f, cam.eye) - edge - from : -Infinity, highest = edge - below(cam, p, cam.eye, facing(cam, sim, bd)) - from;
  cam.dip = clamp(Math.min(Math.max(cam.dip, lowest), highest), cam.dip - CATCH * dt, cam.dip + CATCH * dt);
  cam.look = aim(cam, sim, f, bd, cam.eye, cam.aside, from + cam.dip);
}

// From where the camera is, how far down the mech's middle is (more than a
// quarter turn if it is behind), and how far up what it watches is.
// (Along the way it faces, if that is given: else as from its place.)
const below = (cam, p, eye, [ds, dx] = [cam.ds, cam.dx]) => Math.atan2(eye[2] - p.y, (eye[0] - p.s) * ds + (eye[1] - p.x) * dx);
function facing(cam, sim, bd) {
  const [ls, lx] = ahead(cam, sim, bd, cam.eye), to = Math.atan2(lx - cam.eye[1], ls - cam.eye[0]) + cam.aside;
  return [-Math.cos(to), -Math.sin(to)];
}
const above = (f, eye) => Math.atan2(f.y - eye[2], Math.hypot(f.s - eye[0], f.x - eye[1]) || 1);

// How far the camera has to turn to have the mech within AIM of the middle.
function askew(cam, p, eye) {
  const ms = p.s - eye[0], mx = p.x - eye[1], flat = Math.hypot(ms, mx), past = Math.atan2(-cam.ds * mx + cam.dx * ms, -cam.ds * ms - cam.dx * mx);
  // (Straight over the mech there is no side to turn to.)
  return Math.abs(past) > AIM ? (past - Math.sign(past) * AIM) * smooth((flat - 2) / 5) : 0;
}

// What it looks at from where it is, `tilt` up and turned `aside`. Half-way
// along its own line, that is: while it is still swinging round, the boss comes
// into the picture from the side. (And as much further on as the camera has
// come in, or it would be thrown about by what is close.)
export function aim(cam, sim, f, bd, eye, aside, tilt) {
  const [ls, lx, reach] = ahead(cam, sim, bd, eye), up = eye[2] + Math.tan(tilt) * reach;
  if (!aside) return [ls, lx, up];
  const to = Math.atan2(lx - eye[1], ls - eye[0]) + aside;
  return [eye[0] + Math.cos(to) * reach, eye[1] + Math.sin(to) * reach, up];
}
function ahead(cam, sim, bd, [cs, cx]) {
  const p = sim.player, on = bd * 0.5 + Math.max(0, Math.hypot(cam.raw[0] - p.s, cam.raw[1] - p.x) - Math.hypot(cs - p.s, cx - p.x));
  const ls = p.s - cam.ds * on, lx = p.x - cam.dx * on;
  return [ls, lx, Math.hypot(ls - cs, lx - cx) || 1];
}
// How far up it looks: between mech and boss, but never so far up or down that
// the mech, or what it is fighting, would leave the screen. Close in there may
// not be the room for both as they are given it: they share the picture.
export function tiltOf(cam, sim, f, bd, eye, fov, close) {
  const p = sim.player, half = fov * Math.PI / 360, cy = eye[2], up = above(f, eye);
  let tilt = Math.atan2(lerp(p.y, f.y, 0.5) + 1 - cy, ahead(cam, sim, bd, eye)[2]);
  tilt = Math.min(tilt, 0.9 * half - Math.atan2(cy - (p.y - CFG.ARENA_STAND), Math.hypot(p.s - eye[0], p.x - eye[1]) || 1));
  tilt = Math.max(tilt, up - 0.7 * half);
  if (close) tilt += Math.min(0, Math.max(LOW * half - below(cam, p, eye), up - HIGH * half) - tilt) * close;
  // The arena's own wall may leave it hardly behind the mech at all. The mech
  // comes first: there is an arrow to what is out of the picture.
  return Math.min(tilt, HIGH * half - below(cam, p, eye));
}

// Out of the arena: it begins anew, straight behind the mech, at the next.
export function leaveArena(cam) {
  cam.ds = -1; cam.dx = 0; cam.eye = null; cam.round = cam.aside = 0;
}

// --- On the path: the mech is kept in the picture ------------------------------
// The path's camera follows the mech part of the way across and up, so that the
// mech moves on the screen. Near the side or the floor of a wide tube that would
// take it off the picture, the sooner the slower it flies (the camera is close
// behind it then) and, across, the narrower the picture is. These say where the
// camera is to be instead: where it was, until the mech has gone most of the way
// to the edge of the picture, and from there further and further along with it,
// so that the mech goes on outwards on the screen, more and more slowly. They
// keep nothing from one picture to the next.
//
// `x` and `y` are the mech's, `camX` and `camY` how far the camera has followed
// it, `back` how far behind the mech it is, `fov` its lens (degrees, up and down)
// and `aspect` the window's shape.
export const PATH_LOOK = { ahead: 60, turn: 0.6, over: 2.9, up: 1.5 };   // the path's camera looks this far past the mech, this much of the way over to it, from this far over it to this far over it
export const WING = 3;            // from the mech's middle to its wing tip
export const BODY = { up: 2.4, feet: 1.6, head: 0.9 };   // ...to its feet and to the top of it, and how much nearer the camera each is
const EASE = 0.25;                // the last part of the way, in which the camera begins to go with it
const LEAST = 0.6;                // flying slowly there is no room under the mech for its feet, even in level flight: how much further down its middle may go

// `d`, but no more than `most` either way: free up to `free`, and then nearer and nearer to it.
function soft(d, most, free = most * (1 - EASE)) {
  const over = Math.abs(d) - free, last = most - free;
  return over > 0 ? Math.sign(d) * (free + last * over / (over + last)) : d;
}
// How far the camera may be from the mech's middle before a point of it, `r`
// further out and `b` from the camera, is at the edge (`wide`, a slope), where
// the camera turns after it by the slope `u * d - e`: where `a d² - n d + c` is 0.
function reach(wide, b, r, u, e = 0) {
  const a = wide * u, n = 1 - u * b - wide * (u * r - e), c = Math.max(0, wide * b - r - e * (b + wide * r)), q = n * n - 4 * a * c;
  return q <= 0 ? Infinity : (n - Math.sqrt(q)) / (2 * a);     // (so wide a picture that it never gets there)
}

export function keepIn(x, camX, back, fov, aspect) {
  const most = reach(Math.tan(fov * Math.PI / 360) * aspect, back, WING, PATH_LOOK.turn / (PATH_LOOK.ahead + back));
  return most < Infinity ? x - soft(x - camX, most) : camX;
}

// The same up and down. The camera is over the mech and goes on being, so in
// level flight, and for a good way up and down from there, nothing is changed.
export function keepUp(y, camY, back, fov) {
  const wide = Math.tan(fov * Math.PI / 360), { ahead, turn, over, up } = PATH_LOOK, u = turn / (ahead + back), e = (up - over * (1 - turn)) / (ahead + back);
  const d = camY + over - y, low = d > 0;
  const most = low ? Math.max(over + LEAST, reach(wide, back - BODY.feet, BODY.up, u, e)) : reach(wide, back - BODY.head, BODY.up, u, -e);
  return most < Infinity ? y - over + soft(d, most, Math.max(low ? over : 0, most * (1 - EASE))) : camY;
}

// Low down beside stage 5's train the mech has a car next to it, and a camera
// that is only part of the way over to it, and no higher than the car, would be
// in the car: it goes by on the mech's side of it. All of this comes on by
// degrees: as the car comes up, as the mech comes out from over it, and as the
// camera comes down below its roof.
export function pastCars(obstacles, p, camS, camX, camY) {
  for (const o of obstacles) {
    if (o.s0 > p.s + 1) break;
    if (o.look !== 'car' || o.s1 < camS - 8) continue;
    const mid = (o.x0 + o.x1) / 2, half = (o.x1 - o.x0) / 2, side = p.x > mid ? 1 : -1;
    const by = smooth((camS - o.s0 + 9) / 7) * smooth((o.s1 + 7 - camS) / 6) * smooth((Math.abs(p.x - mid) - half + 3) / 4) * smooth((o.y1 + 4 - camY) / 4);
    camX += side * Math.max(0, half + 1 - side * (camX - mid)) * by;
  }
  return camX;
}

// Side-on, the camera is off to the right, looking across the path at what is
// ahead of the mech: for all of an ordinary tube it stands still. As the mech
// comes out towards it, it goes back before it, and where there is not the
// height for how high or low the mech is, up or down with it. In a window too
// narrow for how far ahead it looks, that is less. What it is given back is how
// far on from the mech it is, how far across, how high, and how high it looks
// (`SIDE.off` across from it, straight over the path).
export const SIDE = { off: 40, over: 5, ahead: 14, fov: 52 };
const COMES = 12, GIVES = 8;      // it begins to go back with the mech this far out, and is never nearer than off - COMES - GIVES
const NOSE = 3.5;                 // from the mech's middle to the end of it, seen from the side
export function sideOf(x, y, aspect) {
  const past = Math.max(0, x - COMES), out = SIDE.off + past * past / (past + GIVES);
  const wide = Math.tan(SIDE.fov * Math.PI / 360), far = out - x, high = wide * far;
  const mid = SIDE.over * (1 - far / SIDE.off), rise = y - mid - soft(y - mid, high - BODY.up);
  return { ahead: soft(SIDE.ahead, high * aspect - NOSE), x: out, y: SIDE.over + rise, lookX: out - SIDE.off, lookY: rise };
}
