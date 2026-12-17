// pilot.js — a simple autopilot: aims at the nearest enemy, threads gates, goes
// round boxes, sidesteps shots about to hit, opens the throttle for a
// closing door, picks a speed or a side that takes it clear of a barrage, and
// goes over, under or round what comes down the train at it by the track.
// In the arena it circles the boss at a distance, firing, and dashes when a
// shot is about to arrive or the beam has locked. (It leaves the lock on a
// boss's parts to go where it will by itself.) Against the rival it also
// gets off the line of a rush, turns back when a shot is coming that it
// cannot dash, dashes as a swarm of lasers arrives, and keeps out of the
// circles the ship's guns have marked. At the battle car, beside it on the
// path, it takes its weapons along it from the back: the guns and the racks
// with the rifle, from where it can see them, and the rams with the blade, as
// they hang out after a punch it has got out of the way of; and it dashes
// aside from the shots, the missiles and the punches. Against the walker it leaves the line
// of the sweep, gets behind cover while the pulse gathers, and on foot, if it
// is caught, jumps the rings and keeps out from under the feet; and when that
// is down it lands on its back, cuts at the core and gets over the legs that
// come across. On the path with the power out it runs: round, over and under
// what lies in the way, and out from under what is coming down, with its blade
// swinging by itself at the lancers. It leaves the rifle firing by itself (`auto`), and never
// charges a shot or launches the lasers, nor swings the blade but there and at
// the battle car's rams (so it never parries), so what it can clear can be
// cleared without them. The headless
// check uses it to prove the stages and the bosses can be beaten; in the game
// the B key hands it the controls.

import { CFG } from './config.js';
import { crossing, gapHalfWidth, gapHalfHeight, gapMidY } from './sim.js';
import { approach, beamDistance, reachLength } from './arena.js';
import { batteryAt, inBand } from './broadside.js';
import { inFootprint } from './body.js';
import { streetY } from './run.js';
import { SWEEP_CLEAR, offSweep, ringDue, sheltered } from './walker.js';
import { flailDue } from './fallen.js';
import { inFront } from './battlecar.js';
import { trackAhead } from './track.js';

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
function arenaPilot(sim, slow, aloof) {
  const p = sim.player, a = sim.stage.arena;
  const input = { x: 0, y: 0, throttle: 0, fire: false, auto: false, dash: false };
  // The hall's fight is over: for the far door, and through it.
  if (!sim.boss && a.exitS) return forTheDoor(sim, input);
  // The hall's rival is fought as the deck's was; while it is down, to the relay.
  const boss = sim.boss && sim.boss.kind === 'hall' ? sim.boss.ace : sim.boss;
  if (!boss) return input;
  if (sim.boss.kind === 'hall' && sim.boss.state === 'down' && sim.target && sim.target.type === 'relay') return atTheRelay(sim, input, slow);
  input.auto = true;
  // Circle one way, then the other, at about 70 units (less where the arena
  // is small), bobbing with the boss. One made of parts it circles by the part
  // it is locked on, low enough to shoot in under the hull, or, when that is
  // lying on the paving, high enough to see the core over it.
  const range = Math.min(70, a.radius * 0.5), mark = boss.parts || boss.hall ? sim.target || boss : boss;
  const level = boss.core ? a.floorY + 34 : boss.parts ? a.floorY + 13 : boss.y;
  input.x = Math.sin(sim.t * 0.45) > -0.3 ? 1 : -1;
  input.throttle = clamp((Math.hypot(mark.s - p.s, mark.x - p.x) - range) / 12, -1, 1);
  input.y = clamp((level + 7 * Math.sin(sim.t * 1.1) - p.y) / 3, -1, 1);
  let threat = !!sim.beam && sim.beam.state !== 'aim' && (!sim.beam.sweep || Math.abs(offSweep(sim.beam, p)) < SWEEP_CLEAR + 2);
  for (const sh of sim.eShots) {
    if (approach(sim, sh, near) && near.t < 0.22 + (slow ? slow.reaction : 0) && near.miss < 2) { threat = true; break; }
  }
  // The rival's lasers home, and the walker's missiles, so going on as it is does not get it clear: a
  // dash does, as the first of them is about to arrive.
  for (const sh of sim.eShots) if (sh.home && sh.flight < 0.35 + (slow ? slow.reaction : 0)) { threat = true; break; }
  // The rival's volley is seen coming, as its wind-up is meant to be: from
  // the range it fires at, a shot alone is too quick to answer.
  if (boss.kind === 'rival' && boss.attack === 'volley' && boss.ai === 'attack') threat = true;
  // Its fins have locked their lines.
  if (sim.lines.some((L) => L.state === 'lock' && beamDistance(L, p) < CFG.FIN_RADIUS + CFG.PLAYER_HIT + 1.2)) threat = true;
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
  if (boss.kind === 'walker') {
    const near = boss.core && !aloof && mount(sim, input);
    mindWalker(sim, input, threat, mind, near);
  }
  // The hall's fins: a line that has locked on the mech, it gets off, square to it.
  if (sim.lines.length) offTheLines(sim, input, slow);
  if (sim.guns.length) keepClear(sim, input, slow ? slow.reaction : 0);
  return input;
}

// Locked fin lines that it is on: a dash square to the first of them, across
// the flat and away from the middle of the others.
function offTheLines(sim, input, slow) {
  const p = sim.player, seen = slow ? slow.reaction : 0;
  for (const L of sim.lines) {
    if (L.state !== 'lock' || beamDistance(L, p) > CFG.FIN_RADIUS + CFG.PLAYER_HIT + 1.2) continue;
    const ws = p.s - L.s, wx = p.x - L.x, k = ws * L.ds + wx * L.dx;
    const os = ws - L.ds * k, ox = wx - L.dx * k;
    let side = os * -p.face.x + ox * p.face.s;      // to the right of it, as the mech faces
    if (Math.abs(side) < 0.3) side = Math.sin(sim.t * 3) > 0 ? 1 : -1;
    input.x = side > 0 ? 1 : -1;
    input.throttle = 0;
    if (seen <= 0.2) input.dash = p.dashCd <= 0 && !p.dashHeld;
    return;
  }
}

// The hall's rival is down: to the relay the lock is on, with a boost while it
// is far, and the rifle held on it; round it, not standing still, since it arcs
// back at what shoots it; off the fins' lines, and out of the arcs.
function atTheRelay(sim, input, slow) {
  const p = sim.player, r = sim.target, d = Math.hypot(r.s - p.s, r.x - p.x);
  input.auto = true;
  input.throttle = clamp((d - 18) / 8, -1, 1);
  input.y = clamp((sim.stage.arena.floorY + 10 - p.y) / 3, -1, 1);
  input.x = Math.sin(sim.t * 0.35) > -0.3 ? 1 : -1;
  // A boost with no direction is a burst at what is locked.
  if (d > 30) { input.dash = p.boosting || (!p.dashHeld && p.boost >= CFG.BOOST_MIN_START); if (input.dash) { input.throttle = 0; input.x = 0; input.y = 0; } }
  if (sim.lines.length) offTheLines(sim, input, slow);
  if (sim.guns.length) keepClear(sim, input, slow ? slow.reaction : 0, r);
  return input;
}

// To the far door: there and through, boosting where it can.
function forTheDoor(sim, input) {
  const p = sim.player, a = sim.stage.arena;
  const ts = a.exitS + 10, tx = a.cx, ty = a.floorY + CFG.ARENA_STAND + 2;
  const open = sim.exit && sim.exit.open >= 1;
  // Out from the wall until it is open, then straight in.
  const s = (open ? ts : a.exitS - 14) - p.s, x = tx - p.x, l = Math.hypot(s, x) || 1;
  const fs = p.face.s, fx = p.face.x;
  input.throttle = (s * fs + x * fx) / l; input.x = (x * fs - s * fx) / l;
  const k = open || l > 6 ? 1 : l / 6;
  input.throttle *= k; input.x *= k;
  input.y = clamp((ty - p.y) / 3, -1, 1);
  if (p.boosting) input.dash = l > 8;
  else if (!p.dashHeld && p.boost >= CFG.BOOST_MIN_START && l > 30 && Math.abs(input.x) < 0.2 && input.throttle > 0.8) { input.dash = true; input.x = 0; input.throttle = 0; input.y = 0; }
  return input;
}

// The walker is down: up onto its back, to stand beside the core and cut at
// it, and over each leg that comes across. True once it is there or on its way,
// where no pulse is worth hiding from; on foot on the paving it cannot get up.
function mount(sim, input) {
  const p = sim.player, w = sim.boss, h = w.hull, c = w.core;
  const top = h.y + h.half[2] + CFG.ARENA_STAND, below = p.y < top - 1, over = !below && inFootprint(h, p, -1);
  if (!p.power && below) return false;
  const coming = flailDue(sim);
  input.autoBlade = true;
  input.x = 0;
  input.throttle = clamp((Math.hypot(c.s - p.s, c.x - p.x) - CFG.WALKER_CORE_SIZE - 2.6) / 3, -1, 1);
  if (!p.power) input.y = p.grounded && !p.jumpHeld && coming < 0.26 ? 1 : 0;
  else if (below && inFootprint(h, p, 6)) { input.y = 1; input.throttle = -0.5; }      // out from under its flank first
  else if (coming < 0.8) input.y = p.y < top + CFG.WALKER_FLAIL_HIGH + 2 ? 1 : 0;
  else input.y = over ? -1 : clamp((top + 8 - p.y) / 3, -1, 1);
  return true;
}

// The walker: what its feet, its sweep and its pulse ask for, over what `input`
// has already. The last to be looked at is the first to be minded. near: it is
// at the core, and has answered for the jump and the pulse itself.
function mindWalker(sim, input, threat, mind, near) {
  const p = sim.player, floor = sim.stage.arena.floorY, q = sim.pulse;
  const go = (s, x) => {                     // straight that way, over the ground
    const l = Math.hypot(s, x) || 1;
    input.throttle = (s * p.face.s + x * p.face.x) / l; input.x = (x * p.face.s - s * p.face.x) / l;
  };
  // On foot the climb is the jump, pressed as a ring is about to arrive.
  if (!p.power && !near) input.y = p.grounded && !p.jumpHeld && sim.waves.some((w) => ringDue(sim, w) < 0.3) ? 1 : 0;
  // The pulse: to the nearest place in the shadow of something, and stay there.
  if (q && !q.done && p.power && !near) {
    if (mind.pulse !== q) { mind.pulse = q; mind.hide = null; }
    if (!mind.hide || !sheltered(sim, q, mind.hide)) mind.hide = hiding(sim, q);
    const to = mind.hide;
    if (to) {
      const ds = to.s - p.s, dx = to.x - p.x, d = Math.hypot(ds, dx), k = Math.min(1, d / 6);
      go(ds, dx); input.throttle *= k; input.x *= k;
      // Over anything that is in the way, then down behind it.
      const over = d > 1 && reachLength(sim.arenaObstacles, { s: p.s, x: p.x, y: p.y, ds: ds / d, dx: dx / d, dy: 0 }, d) < d;
      input.y = over ? 1 : clamp((to.y - p.y) / 3, -1, 1);
      input.dash = false;
    }
  }
  // A foot on its way down.
  for (const e of sim.boss.legs) {
    if (e.gone || e.swing < 0 || p.y - floor > CFG.WALKER_STAMP_HIGH + 2) continue;
    const ds = p.s - e.to.s, dx = p.x - e.to.x, d = Math.hypot(ds, dx);
    if (d < CFG.WALKER_STAMP + 3) go(d > 0.1 ? ds : 1, dx);
  }
  // A leg hanging over it, once the walker is down.
  const m = sim.boss.mark;
  if (m && m.kind === 'slam' && p.y - floor < CFG.WALKER_SLAM_UP + 10) {
    const ds = p.s - m.s, dx = p.x - m.x, d = Math.hypot(ds, dx);
    if (d < CFG.WALKER_SLAM + 3) go(d > 0.1 ? ds : 1, dx);
  }
  // The sweep's line has locked: off it, to whichever side the mech is on.
  const b = sim.beam;
  if (threat && b && b.sweep && b.state !== 'aim') {
    const off = offSweep(b, p);
    if (Math.abs(off) < SWEEP_CLEAR + 4) go(off < 0 ? b.hx : -b.hx, off < 0 ? -b.hs : b.hs);
  }
}

// The nearest place on the ground where a pulse would pass the mech by: just
// behind each piece of cover, as it is seen from there.
function hiding(sim, pulse) {
  const p = sim.player, a = sim.stage.arena, y = a.floorY + CFG.ARENA_STAND + 0.5;
  let best = null, least = Infinity;
  for (const o of sim.arenaObstacles) {
    const s = (o.s0 + o.s1) / 2, x = (o.x0 + o.x1) / 2, ds = s - pulse.s, dx = x - pulse.x, d = Math.hypot(ds, dx) || 1, room = CFG.PLAYER_RADIUS + 1;
    const out = Math.min((o.s1 - o.s0) / 2 / Math.max(1e-6, Math.abs(ds / d)), (o.x1 - o.x0) / 2 / Math.max(1e-6, Math.abs(dx / d)));
    const at = { s: s + ds / d * (out + room * 1.5), x: x + dx / d * (out + room * 1.5), y };
    if (Math.hypot(at.s - a.cs, at.x - a.cx) > a.radius - 2 || !sheltered(sim, pulse, at)) continue;
    const far = Math.hypot(at.s - p.s, at.x - p.x);
    if (far < least) { least = far; best = at; }
  }
  return best;
}

// The ship's guns: if flying on as `input` has it would leave the mech in a
// marked circle as its shell lands, fly the first way that would not. Each way
// is played forward, round the boss as the arena's controls go.
// (Moving as the stick moves it: round `boss`, what the mech is facing.)
function keepClear(sim, input, reaction, boss = sim.boss) {
  const p = sim.player, H = 1 / 30;
  const marks = sim.guns.filter((m) => CFG.RIVAL_GUN_FUSE - m.t >= reaction);
  if (!marks.length) return;
  const last = Math.max(...marks.map((m) => m.t));
  const caught = (x, th) => {
    let s = p.s, px = p.x, vs = p.vs, vx = p.vx;
    const l = Math.max(1, Math.hypot(x, th)), top = CFG.ARENA_SPEED / l, most = CFG.ARENA_ACCEL * H;
    for (let t = 0; t <= last + H; t += H) {
      if (marks.some((m) => Math.abs(m.t - t) <= H && Math.hypot(s - m.s, px - m.x) < CFG.RIVAL_GUN_RADIUS + 1.5)) return true;
      const ds = boss.s - s, dx = boss.x - px, d = Math.hypot(ds, dx) || 1;
      let as = (ds * th - dx * x) / d * top - vs, ax = (dx * th + ds * x) / d * top - vx;
      const al = Math.hypot(as, ax);
      if (al > most) { as *= most / al; ax *= most / al; }
      vs += as; vx += ax; s += vs * H; px += vx * H;
    }
    return false;
  };
  const x = input.x, th = input.throttle;
  for (const [a, b] of [[x, th], [x, 1], [x, -1], [-x, th], [0, -1], [0, 1]]) if (!caught(a, b)) { input.x = a; input.throttle = b; return; }
}

// A pilot with a person's reaction time, for judging whether a boss is fair.
// aloof: it keeps its distance from the walker once that is down, and shoots.
export function slowPilot(reaction, aloof = false) {
  const slow = { reaction, seen: [] };
  return (sim) => (sim.mode === 'arena' ? arenaPilot(sim, slow, aloof) : sim.mode === 'held' ? heldPilot(sim, slow) : pilot(sim));
}

// The battle car (held.js, battlecar.js), with the rifle and the blade. Its
// input is an arena's, as main.js maps it there: throttle towards the car, x
// along it, y up. It takes the car's weapons along it from its back end: a
// port from out over the sand, a rack from up over the roof's height, and a
// ram from in front of it, close, until it is marked; then it gets out of the
// way, and in beside the head as it hangs out, and cuts. It sidesteps the
// shots and the missiles as they arrive, with a dash.
function heldPilot(sim, slow) {
  const p = sim.player, car = sim.boss;
  const input = { x: 0, y: 0, throttle: 0, fire: false, auto: true, autoBlade: true, dash: false, lock: false };
  if (!car || car.kind !== 'battlecar') return input;
  const mind = MINDS.get(car) || {};
  MINDS.set(car, mind);
  const q = sim.hold.room, live = car.parts.filter((e) => !e.gone);
  if (!live.length) return input;
  const mark = live.reduce((a, b) => (b.s < a.s ? b : a));
  if (sim.target !== mark && !p.lockHeld) input.lock = true;
  const weave = Math.sin(sim.t * 1.3) * 9;
  let go, lane = null;
  if (mark.type === 'port') go = { s: mark.s + weave, x: car.side + 58, y: mark.y + 8 + Math.cos(sim.t * 0.9) * 5 };
  else if (mark.type === 'rack') go = { s: clamp(mark.s + weave, car.at + 24, car.at + CFG.CAR_LONG - 24), x: car.side + 45, y: car.roof + 17 };
  else {
    // From the side it came from; in front of it until it is marked, then out
    // of its way, then in beside its head.
    if (mind.ram !== mark) { mind.ram = mark; mind.side = p.s < mark.s ? -1 : 1; }
    const k = mark.state, aside = mark.s + mind.side * (CFG.CAR_RAM_LANE[0] + 6);
    if (k === 'shut') go = { s: mark.s, x: car.side + 18, y: mark.y };
    else if (k === 'punch' || k === 'out') go = { s: mark.s + mind.side * (CFG.CAR_RAM_HEAD + 3.5), x: mark.x, y: mark.y };
    else go = { s: aside, x: car.side + 18, y: mark.y };
    lane = mark;
  }
  // Close in, a volley is too quick to dash: out of its way while the guns
  // turn and fire and the shots are on their way, unless it is cutting.
  const volley = car.state === 'volley' || sim.eShots.some((sh) => !sh.home && approach(sim, sh, near) && near.miss < 8);
  if (volley && !(lane && lane.state === 'out')) go.x = Math.max(go.x, car.side + 50);
  input.x = clamp((go.s - p.s) / 6, -1, 1);
  input.throttle = clamp((p.x - go.x) / 6, -1, 1);
  input.y = clamp((go.y - p.y) / 3, -1, 1);

  // A shot or a missile about to arrive, or the ram it is in front of about
  // to punch: a dash, along the car.
  let threat = null;
  for (const sh of sim.eShots) {
    if (approach(sim, sh, near) && near.t < (sh.home ? 0.3 : 0.22) + (slow ? slow.reaction : 0) && near.miss < (sh.home ? 4 : 2)) { threat = sh; break; }
  }
  let punch = !!lane && lane.state === 'mark' && lane.stateT < 0.3 + (slow ? slow.reaction : 0) && inFront(car, lane, p);
  if (slow) {
    slow.seen.push([sim.t, threat, punch]);
    while (slow.seen.length > 1 && slow.seen[1][0] <= sim.t - slow.reaction) slow.seen.shift();
    const seen = slow.seen[0][0] <= sim.t - slow.reaction ? slow.seen[0] : [0, null, false];
    threat = seen[1] && sim.eShots.includes(seen[1]) ? seen[1] : null;
    punch = seen[2] && lane && lane.state !== 'shut' && lane.state !== 'wait';
  }
  if ((threat || punch) && p.dashCd <= 0 && !p.dashHeld) {
    // Along the car, the way that keeps it in the room; out of the ram's way.
    let ds = punch ? mind.side : p.s < (q.s0 + q.s1) / 2 ? 1 : -1;
    if (!punch && threat && Math.abs(threat.vs) > Math.abs(threat.vx)) ds = -Math.sign(threat.vs) || ds;
    if ((ds > 0 && p.s > q.s1 - 12) || (ds < 0 && p.s < q.s0 + 12)) ds = -ds;
    input.x = ds; input.throttle = 0; input.y = p.y < q.y0 + 4 ? 0.4 : p.y > q.y1 - 4 ? -0.4 : 0;
    input.dash = true;
  }
  return input;
}

// How far on the mech will be `t` seconds from now, if the throttle is taken
// to `setting` and left there: the throttle's own rules, played forward.
function ahead(p, setting, t) {
  const dt = 1 / 30;
  let th = p.throttle, m = p.mult, far = 0;
  for (let left = t; left > 0; left -= dt) {
    const h = Math.min(dt, left);
    th = clamp(th + clamp((setting - th) * 8, -1, 1) * CFG.THROTTLE_LEVER_RATE * h, CFG.THROTTLE_MIN, CFG.THROTTLE_MAX);
    m += clamp(th - m, -CFG.THROTTLE_RATE * h, CFG.THROTTLE_RATE * h);
    far += CFG.BASE_SPEED * m * h;
  }
  return far;
}

// The barrage: which throttle setting, and which side of the tube if any,
// takes the mech clear of every line on its way and of the water left
// standing. Returns { setting, x } (x undefined where no side is needed), or
// null if there is no barrage to mind.
function clearOfBarrage(sim) {
  const p = sim.player, lines = sim.barrages;
  if (!lines.length) return null;
  const MARGIN = 4;
  // The clear side of a line, if it has one the mech can reach in time.
  const side = (b) => {
    const hw = sim.stage.tubeHW(b.s) - CFG.PLAYER_RADIUS;
    const x = b.x1 < hw ? (b.x1 + hw) / 2 + 1 : b.x0 > -hw ? (b.x0 - hw) / 2 - 1 : null;
    if (x === null) return null;
    const edge = x > 0 ? b.x1 + 2 - p.x : p.x - (b.x0 - 2);      // how far it has still to go to be clear
    return edge <= 0 || edge / CFG.MOVE_SPEED < b.t - 0.4 ? x : null;
  };
  let best = null;
  for (const setting of [1, CFG.THROTTLE_MAX, CFG.THROTTLE_MIN]) {
    let safe = true, x;
    for (const b of lines) {
      const land = p.s + ahead(p, setting, b.t), after = p.s + ahead(p, setting, b.t + b.wall + (b.t > 0 ? CFG.BARRAGE_WALL : 0));
      const hit = (b.t > 0 && Math.abs(land - b.s) < CFG.BARRAGE_DEPTH + MARGIN) || (land < b.s && after > b.s - MARGIN);
      if (!hit) continue;
      const gap = side(b);
      if (gap === null || (x !== undefined && Math.abs(gap - x) > 3)) { safe = false; break; }
      x = gap;
    }
    if (safe) return { setting, x };
    if (!best) best = { setting: CFG.THROTTLE_MAX, x };
  }
  return best;
}

// On foot, with the power out on the path (run.js): steer for the nearest way
// between what is too tall to pass any other way, jump what is low, slide under
// what hangs, and let the blade swing by itself.
function runPilot(sim) {
  const p = sim.player, street = streetY(sim.stage, p.s), look = p.speed * 1.7, hw = sim.stage.tubeHW(p.s) - 1.2, M = 1.5;
  const input = { x: 0, y: 0, throttle: clamp((1 - p.throttle) * 8, -1, 1), fire: false, auto: false, autoBlade: true, dash: false };
  const isLow = (o) => o.y1 - street < CFG.RUN_LOW + 0.1, isOver = (o) => o.y0 - street > CFG.RUN_OVER - 0.1;
  let ways = [[-hw, hw]], tx = p.x;
  const walls = [];                        // what is too tall, nearest first
  // The nearest way there is time to get to without running across the front of something.
  const inTime = (x) => walls.every((o) => Math.max(x, p.x) < o.x0 - M || Math.min(x, p.x) > o.x1 + M || (o.s0 - 1 - p.s) / p.speed > Math.abs(x - p.x) / CFG.RUN_ACROSS + 0.15);
  const nearest = (list) => list.map(([a, b]) => clamp(p.x, a, b)).filter((x) => x === p.x || walls.length < 2 || inTime(x)).sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0];
  // A circle that it would be in as the wreckage lands is as good as a wall.
  const marked = sim.falls.filter((f) => !f.down && Math.abs(p.s + p.speed * f.t - f.s) < f.r + 2)
    .map((f) => ({ kind: 'box', s0: f.s - f.r, s1: f.s + f.r, x0: f.x - f.r, x1: f.x + f.r, y0: street, y1: street + 99 }));
  for (const o of marked.length ? [...sim.obstacles, ...marked].sort((a, b) => a.s0 - b.s0) : sim.obstacles) {
    if (o.s1 < p.s - 1) continue;
    if (o.s0 > p.s + look) break;
    if (o.kind !== 'box') continue;
    const t = (o.s0 - 1 - p.s) / p.speed;
    if (!isLow(o) && !isOver(o)) {
      const left = ways.flatMap(([a, b]) => [[a, Math.min(b, o.x0 - M)], [Math.max(a, o.x1 + M), b]]).filter(([a, b]) => b > a);
      walls.push(o);
      const to = nearest(left);
      if (to !== undefined) { ways = left; tx = to; }
      continue;
    }
    // Where it will be across the street by then.
    const x = p.x + clamp(tx - p.x, -CFG.RUN_ACROSS * Math.max(0, t), CFG.RUN_ACROSS * Math.max(0, t));
    if (x < o.x0 - 1 || x > o.x1 + 1) continue;
    if (isLow(o) && t > 0 && t < 0.28 && !input.y && p.grounded) input.y = p.jumpHeld ? 0 : 1;
    if (isOver(o) && t < 0.2) input.y = -1;
  }
  input.x = clamp((tx - p.x) / 0.8, -1, 1);
  return input;
}

// The broadside: a throttle setting that has the mech arrive at each battery
// near enough ahead while it is dark; or none, if the setting it has will do.
// A single beam it would rather go over or under (`dodge`, a height), when it
// is near enough to get there.
function clearOfBroadside(sim, wanted) {
  const p = sim.player, near = sim.batteries.filter((b) => b.t0 >= 0 && b.s > p.s - 2 && b.s < p.s + 520);
  if (!near.length) return null;
  let dodge;
  const watch = near.filter((b) => {
    if (b.curtain) return true;
    const t = (b.s - p.s) / Math.max(1, p.speed), up = b.y1 + 2.4, down = b.y0 - 2.4, hh = sim.stage.tubeHH(b.s) - 1.4;
    const to = [up, down].filter((y) => Math.abs(y) < hh).sort((u, v) => Math.abs(u - p.y) - Math.abs(v - p.y))[0];
    if (to !== undefined && Math.abs(to - p.y) / (CFG.MOVE_SPEED * 0.7) < t) { if (dodge === undefined && inBand(b, p.y, 2)) dodge = to; else if (dodge === undefined) dodge = p.y; return false; }
    return inBand(b, p.y, 2);
  });
  const H = 1 / 30, at = {};
  const safe = (setting) => {
    let th = p.throttle, m = p.mult, far = 0, t = 0, i = 0;
    const order = watch.slice().sort((u, v) => u.s - v.s);
    while (i < order.length && t < 14) {
      th = clamp(th + clamp((setting - th) * 8, -1, 1) * CFG.THROTTLE_LEVER_RATE * H, CFG.THROTTLE_MIN, CFG.THROTTLE_MAX);
      m += clamp(th - m, -CFG.THROTTLE_RATE * H, CFG.THROTTLE_RATE * H);
      far += CFG.BASE_SPEED * m * H; t += H;
      while (i < order.length && p.s + far >= order[i].s - CFG.BROADSIDE_DEPTH - 2) {
        const b = order[i], pass = (2 * CFG.BROADSIDE_DEPTH + 4) / (CFG.BASE_SPEED * m);
        for (let k = 0; k <= 3; k++) if (batteryAt(b, sim.t + t + pass * k / 3 - 0.05, at).firing || batteryAt(b, sim.t + t + pass * k / 3 + 0.08, at).firing) return false;
        i++;
      }
    }
    return true;
  };
  for (const setting of [wanted, 1.1, 1.2, 0.9, 1.3, 0.8, 1.4, 0.7, 1.5, 0.6, 1.6]) if (safe(setting)) return { setting, dodge };
  return { setting: wanted, dodge };
}

export function pilot(sim) {
  if (sim.mode === 'arena') return arenaPilot(sim);
  if (sim.mode === 'held') return heldPilot(sim);
  if (!sim.player.power) return runPilot(sim);
  const p = sim.player, st = sim.stage;
  // Flat out for the door, back to base speed afterwards; ahead of the fire on
  // the way out.
  const shells = clearOfBarrage(sim);
  const chased = sim.fire && sim.outside && p.s < st.out.mouth;
  const cruise = chased ? (p.s - sim.fire.s < 90 ? CFG.THROTTLE_MAX : 1.35) : 1;
  const guns = sim.door ? null : clearOfBroadside(sim, cruise);
  const setting = sim.door ? CFG.THROTTLE_MAX : shells ? shells.setting : guns ? guns.setting : cruise;
  const input = { x: 0, y: 0, throttle: clamp((setting - p.throttle) * 8, -1, 1), fire: false, auto: true, dash: false };
  let tx = p.x * 0.5, ty = p.y * 0.5;

  let aim = null;
  for (const e of sim.enemies) {
    const ds = e.s - p.s;
    if (e.type === 'plate' || e.escort) continue;            // straight ahead of it whatever it does
    if (ds > 12 && ds < 220 && (!aim || ds < aim.s - p.s)) aim = e;
  }
  if (aim) { tx = aim.x; ty = aim.y; }
  if (guns && guns.dodge !== undefined) ty = guns.dodge;
  // Go and get anything that has been dropped, once it is close.
  for (const k of sim.pickups) {
    if (k.s - p.s > 0 && k.s - p.s < 70) { tx = k.x; ty = k.y; break; }
  }

  // Only the next obstacle matters, whatever begins before it ends (the piers
  // under a raised line, a bridge over it), and whatever comes too soon after it
  // to be got round once it is passed (a train's next car). A way round one is
  // no way if it is into another of them.
  const look = p.speed * 1.5, m = 2.4, soon = p.speed * 0.6, ahead = [];
  for (const o of sim.obstacles) {
    if (o.s1 < p.s - 2 || o.plate || o.broken) continue;     // a plate is shot, not gone round
    if (o.s0 > p.s + look || (ahead.length && o.s0 > Math.max(ahead[0].s1, p.s + soon))) break;
    ahead.push(o);
  }
  // The things by the track, which come at it, where they will be as it meets
  // them: all of them that it will meet within the look.
  const moving = sim.movers.length ? trackAhead(sim).filter((o) => o.s1 >= p.s - 2 && o.s0 <= p.s + look) : [];
  const blocks = (o, x, y) => o.kind === 'box' && x > o.x0 - m && x < o.x1 + m && y > o.y0 - m && y < o.y1 + m;
  const framed = (o, x, y) => Math.abs(x - o.gx) > gapHalfWidth(o) - 1.2 || Math.abs(y - gapMidY(o)) > gapHalfHeight(o) - 1.2;
  if (ahead.length && ahead[0].kind === 'gate') {
    const o = ahead[0], gw = Math.max(0, gapHalfWidth(o) - 1.6), gh = Math.max(0, gapHalfHeight(o) - 1.6), gy = gapMidY(o);
    if (o.tilt) { tx = o.gx; ty = gy; }                       // a slot cut at a slant: through the middle of it
    else { tx = clamp(tx, o.gx - gw, o.gx + gw); ty = clamp(ty, gy - gh, gy + gh); }
  }
  // Whether on the way to (gx, gy), a little slower than it can move, it will
  // be in o while it is going by.
  const rate = CFG.MOVE_SPEED * 0.6;
  const crosses = (o, gx, gy) => {
    const go = [gx - p.x, gy - p.y], far = Math.hypot(go[0], go[1]) || 1, there = far / rate;
    const after = (t) => { const k = Math.min(far, rate * t) / far; return [p.x + go[0] * k, p.y + go[1] * k]; };
    const t0 = Math.max(0, o.s0 - p.s) / Math.max(1, p.speed), t1 = Math.min(there, Math.max(0, o.s1 - p.s) / Math.max(1, p.speed));
    for (let i = 0, n = Math.min(12, Math.ceil(Math.max(0, t1 - t0) / 0.1)); i <= n; i++) if (blocks(o, ...after(t0 + (n ? (t1 - t0) * i / n : 0)))) return true;
    return false;
  };
  // In it where it is headed, or on the way there while it is going by: the
  // nearest way round it that is clear of the rest of `all`, and better, one
  // it can get to without going through any of them; failing that, one that
  // keeps to its own height or its own line across, as under a jib.
  const around = (list, all) => {
    for (const o of list) {
      if (!blocks(o, tx, ty) && !crosses(o, tx, ty)) continue;
      const hw = st.tubeHW(o.s0) - 1.2, hh = st.tubeHH(o.s0) - 1.2;
      const fit = (spots) => spots.map(([x, y]) => [clamp(x, -hw, hw), clamp(y, -hh, hh)])
        .filter(([x, y]) => !all.some((q) => blocks(q, x, y)))
        .sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
      const clean = (spots) => spots.find(([x, y]) => !all.some((q) => crosses(q, x, y)));
      const ways = fit([[o.x0 - m, ty], [o.x1 + m, ty], [tx, o.y0 - m], [tx, o.y1 + m]]);
      const way = clean(ways) || clean(fit([[o.x0 - m, p.y], [o.x1 + m, p.y], [p.x, o.y0 - m], [p.x, o.y1 + m]])) || ways[0];
      if (way) [tx, ty] = way;
      return;
    }
  };
  around(ahead, ahead);
  // Then what is coming at it by the track, which it would rather meet nothing
  // of: the way round that is nearest, and not into a car.
  if (moving.length) around(moving, ahead.concat(moving));

  // The clear side of a line of shells comes before anything to shoot at.
  if (shells && shells.x !== undefined) tx = shells.x;

  const c = { t: 0, x: 0, y: 0 };
  let dodging = false;
  for (const sh of sim.eShots) {
    if (!crossing(sim, sh, c) || c.t > 0.55) continue;
    const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
    if (d > 2.6) continue;
    const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
    // Away from it, or else square to that if that is into what is about to be
    // in the way, and not at all if all of them are: a crash costs as much as a hit.
    // A dash goes a long way: all of it clear of whatever it will be level with by then.
    const reach = CFG.DASH_SPEED * CFG.DASH_TIME + 2, soon = sim.obstacles.concat(moving).filter((o) => o.s1 > p.s - 2 && o.s0 < p.s + p.speed * 0.7 && !o.broken && !o.plate);
    const clear = (x, y) => !soon.some((o) => (o.kind === 'gate' ? framed(o, x, y) : blocks(o, x, y)));
    const free = [[ux, uy], [-uy, ux], [uy, -ux]].find(([a, b]) => clear(p.x + a * 6, p.y + b * 6) && clear(p.x + a * reach, p.y + b * reach));
    if (!free) continue;
    [tx, ty] = [p.x + free[0] * 6, p.y + free[1] * 6];
    dodging = true;
  }
  // Dodging, straight the way it looked; otherwise each way as fast as it will go.
  const k = dodging ? Math.max(1, Math.abs(tx - p.x) / 1.5, Math.abs(ty - p.y) / 1.5) : 1;
  input.x = clamp((tx - p.x) / 1.5 / k, -1, 1);
  input.y = clamp((ty - p.y) / 1.5 / k, -1, 1);
  input.dash = dodging && p.dashCd <= 0 && !p.dashHeld;
  // The rival's rush on the way out: once its line has locked, a dash across
  // the passage, off it. It never parries.
  const b = sim.beam;
  if (b && b.rush && b.path && b.state === 'lock') {
    const side = p.x - b.x > 0.5 ? 1 : p.x - b.x < -0.5 ? -1 : p.x > 0 ? -1 : 1;
    input.x = side; input.y = 0;
    input.dash = p.dashCd <= 0 && !p.dashHeld;
  }
  return input;
}
