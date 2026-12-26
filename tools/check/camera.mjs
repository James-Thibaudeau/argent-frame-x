// camera.mjs — the check's rules for the arena's camera (src/camera.js): it is
// never in anything solid, nor in the ward of a relay, it goes about it
// smoothly, and clear of things it stands where it always did. And, at the end,
// for what keeps the mech in the picture on the path, in a window of any shape.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { ARENAS, makeStage, STAGE_LAST } from '../../src/stage.js';
import { createSim, step } from '../../src/sim.js';
import { pilot } from '../../src/pilot.js';
import { aim, arenaCamera, BODY, keepIn, keepUp, leaveArena, pastCars, PATH_LOOK, putOut, ROOM, SHAKEN, SIDE, sideOf, tiltOf, WARD, watch, WING, within } from '../../src/camera.js';
import { ok, root, DT, NONE } from './kit.mjs';

const NEAR = SHAKEN - 0.05;            // more than the near plane of the camera is off (0.4, in render.js)
const less = (a, b) => a.map((v, i) => v - b[i]), size = (a) => Math.hypot(...a);
const angle = (a, b) => 57.3 * Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / size(a) / size(b)));

const FRAME = 2 * DT;                  // a picture is two steps of the simulation, at sixty a second
// A fight with a camera on it. `each` is told of every frame in the arena.
const begin = (arena, seed = 1) => {
  const sim = createSim(makeStage(1, arena ? { arena } : {}), { startArena: true, seed }), A = sim.stage.arena;
  return { sim, A, cam: {}, f: { s: A.cs, x: A.cx, y: A.cy, on: false } };
};
const frame = (g, input) => {
  g.sim.player.maxHull = g.sim.player.hull = 1e6;
  for (let i = 0; i < 2; i++) step(g.sim, input, DT);
  g.sim.events.length = 0;
  if (g.sim.mode !== 'arena') { leaveArena(g.cam); return false; }
  watch(g.f, g.sim, FRAME); arenaCamera(g.cam, g.sim, g.f, FRAME);
  return true;
};
const mech = (g) => [g.sim.player.s, g.sim.player.x, g.sim.player.y];
// How far up or down the picture a point is, from an eye looking somewhere: 1 is its edge.
const outBy = (eye, look, fov, p) => {
  const d = less(look, eye), l = size(d), n = d.map((v) => v / l), flat = Math.hypot(n[0], n[1]), up = [-n[0] * n[2] / flat, -n[1] * n[2] / flat, flat], to = less(p, eye);
  const on = to[0] * n[0] + to[1] * n[1] + to[2] * n[2];
  return on <= 0.1 ? 9 : Math.abs(to[0] * up[0] + to[1] * up[1] + to[2] * up[2]) / on / Math.tan(fov * Math.PI / 360);
};

// --- Every arena, flown on the autopilot ---------------------------------------
// How far the camera may move beside the mech in a step, and turn (degrees):
// about what it did before it was kept out of things, in a dash or a swing
// round. Coming in past a thing the mech has dashed by, it may be quicker.
const MOVES = 2.5, DASHED = 4, TURNS = 15;
const AHEAD = 24;                      // it comes in for what the mech will be at in 0.3 of a second (18 on; the points asked about are 4 apart)
const FLIGHTS = 6;                     // (two of them hid that it could be left behind)
const PLACES = [null, ...Object.keys(ARENAS)];
for (const arena of PLACES) {
  const name = arena || 'station';
  let frames = 0, inside = 0, would = 0, same = 0, astray = 0, open = 0, furthest = 0, moved = 0, dashed = 0, turned = 0, bad = '', cuts = 0, gone = 0;
  for (let seed = 1; seed <= FLIGHTS; seed++) {
    const g = begin(arena, seed);
    let last = null, way = null, quiet = 0, dash = 0;
    for (let i = 0; i < 60 / FRAME && g.sim.state === 'play'; i++) {
      if (!frame(g, pilot(g.sim))) { last = way = null; continue; }
      const { eye, raw, look, fov } = g.cam, at = mech(g), rel = less(eye, at), to = less(look, eye);
      frames++;
      if (![...eye, ...look, fov].every(Number.isFinite)) { bad = bad || `not a number at ${(i * FRAME).toFixed(2)}s`; break; }
      if (within(g.sim, eye, NEAR, g.cam.wards)) { inside++; bad = bad || `seed ${seed}, ${(i * FRAME).toFixed(2)}s, at ${eye.map((v) => v.toFixed(1))}`; }
      if (within(g.sim, raw, NEAR)) would++;
      // Nothing near for two seconds, as far on as it looks: there exactly.
      const clear = ![0, 0.25, 0.5, 0.75, 1].some((k) => within(g.sim, at.map((v, j) => v + (raw[j] - v) * k), AHEAD));
      quiet = clear ? quiet + FRAME : 0;
      const gap = size(less(eye, raw));
      if (gap === 0) same++;
      if (quiet > 2) { open++; if (gap > 0) astray++; }
      furthest = Math.max(furthest, size(rel) - size(less(raw, at)));
      // The mech's middle out of the picture, wherever the camera has been put.
      const lens = 60 + 20 * g.cam.boost + 4 * g.cam.ground;
      if (outBy(eye, look, fov, at) > 1) gone++;
      dash = Math.hypot(g.sim.player.vs, g.sim.player.vx) > 60 ? 0.3 : dash - FRAME;
      if (last && g.cam.cut) cuts++;
      else if (last) {
        const by = size(less(rel, last));
        if (dash > 0) dashed = Math.max(dashed, by); else moved = Math.max(moved, by);
        turned = Math.max(turned, angle(to, way));
      }
      last = rel; way = to;
    }
  }
  ok(`camera, ${name}: it is flown`, frames > FLIGHTS * 15 / FRAME, `${frames} frames`);
  ok(`camera, ${name}: never inside anything`, inside === 0, `${inside} of ${frames} frames (its place would be, in ${would}): ${bad}`);
  ok(`camera, ${name}: clear of things for a while, it is exactly in its place`, astray === 0, `${astray} of ${open} frames off it`);
  ok(`camera, ${name}: it neither jumps nor is thrown round`, moved < MOVES && dashed < DASHED && turned < TURNS, `${moved.toFixed(2)} in a step, ${dashed.toFixed(2)} in a dash, ${turned.toFixed(1)} degrees`);
  ok(`camera, ${name}: never left behind, and hardly ever cut to its place`, furthest < 14 && cuts <= FLIGHTS / 3, `${furthest.toFixed(1)} further off than its place, ${cuts} cuts in ${FLIGHTS} minutes`);
  ok(`camera, ${name}: it keeps the mech in the picture`, gone / frames < 0.0005, `${(100 * gone / frames).toFixed(2)}% of the time out of it`);
  console.log(`camera, ${name}: in its place ${(100 * same / frames).toFixed(0)}% of the time (${(open * FRAME).toFixed(0)}s of it with nothing near); that would be inside something ${(100 * would / frames).toFixed(1)}%; ${moved.toFixed(1)} in a step, ${dashed.toFixed(1)} in a dash, ${turned.toFixed(0)} degrees, ${cuts} cuts, the mech out of the picture ${(100 * gone / frames).toFixed(2)}%`);
}

// --- What a fight may not happen to show -----------------------------------------
// The mech put somewhere, the camera let settle there: then `then`, watched.
const settle = (g, s, x, y, seconds = 2) => {
  for (let i = 0; i < seconds / FRAME; i++) { Object.assign(g.sim.player, { s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0 }); frame(g, NONE); }
};

// Its back to a rod of the core, flat against it: the camera is on the mech's
// side of it, and not down its throat.
{
  const g = begin('core'), rods = g.sim.arenaObstacles.filter((o) => o.rod !== undefined);
  ok('the core has its rods', rods.length === 6);
  let inside = 0, far = 0, nearest = Infinity;
  for (const o of rods) {
    const s = (o.s0 + o.s1) / 2, x = (o.x0 + o.x1) / 2, ds = g.A.cs - s, dx = g.A.cx - x, l = Math.hypot(ds, dx);
    const k = (o.s1 - o.s0) / 2 / Math.max(Math.abs(ds), Math.abs(dx)) + 1.8 / l;
    if (!g.sim.arenaObstacles.includes(o)) continue;
    settle(g, s + ds * k, x + dx * k, o.y0 + 14);
    if (within(g.sim, g.cam.eye, NEAR)) inside++;
    const at = mech(g), d = size(less(g.cam.eye, at)); nearest = Math.min(nearest, d); far = Math.max(far, d);
  }
  ok('camera: the mech with its back to a rod, it is not in the rod', inside === 0, `${inside} of 6`);
  ok('...and stands off the mech, but no further than its arm', nearest > 3 && far < 20, `${nearest.toFixed(1)} to ${far.toFixed(1)}`);
}

// A ward coming up round it, and one the mech stands in.
{
  const g = begin('hall'), r = g.sim.boss.relays[0];
  ok('the hall has its relays', !!r && r.proof !== undefined);
  // The mech between the relay and the middle, just out of its ward: the
  // camera's own place is in it.
  const ds = g.A.cs - r.s, dx = g.A.cx - r.x, l = Math.hypot(ds, dx) || 1, out = WARD.r + 3;
  const s = r.s + ds / l * out, x = r.x + dx / l * out, y = r.foot + 12;
  const hold = (up) => { for (const q of g.sim.boss.relays) q.proof = up; };
  const stay = (seconds, up) => {
    let inside = 0, moved = 0, last = null;
    for (let i = 0; i < seconds / FRAME; i++) {
      Object.assign(g.sim.player, { s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0 });
      frame(g, NONE); hold(up);
      arenaCamera(g.cam, g.sim, g.f, FRAME);
      if (within(g.sim, g.cam.eye, NEAR, g.cam.wards)) inside++;
      const rel = less(g.cam.eye, mech(g));
      if (last) moved = Math.max(moved, size(less(rel, last)));
      last = rel;
    }
    return { inside, moved };
  };
  stay(2, false);
  const rise = stay(0.3, true), in_ = within(g.sim, g.cam.eye, NEAR), after = stay(2, true);
  ok('camera: a ward that comes up round it has let it go in a third of a second', !in_ && !rise.inside && !after.inside, `still in it: ${in_}, ${rise.inside + after.inside} frames`);
  ok('...without a jump', rise.moved < MOVES, `${rise.moved.toFixed(2)} in a step`);
}

// Something come down where it is: it is out of it that very step.
{
  const g = begin('plaza');
  settle(g, g.A.cs, g.A.cx - 30, g.A.floorY + 30);
  const [s, x, y] = g.cam.eye;
  g.sim.arenaObstacles.push({ kind: 'box', s0: s - 2, s1: s + 2, x0: x - 2, x1: x + 2, y0: y - 2, y1: y + 2 });
  frame(g, NONE);
  ok('camera: out of a box that lands on it, at once', !within(g.sim, g.cam.eye, NEAR), `${g.cam.eye.map((v) => v.toFixed(1))}`);
  const at = [s, x, y];
  putOut(g.sim, at);
  ok('camera: a point in a box is put out of it, and no further than it has to be', !within(g.sim, at, NEAR) && size(less(at, [s, x, y])) < 2 + SHAKEN + 0.01, `${size(less(at, [s, x, y])).toFixed(2)}`);
}

// Beside a pillar that is not behind it, it does not come in at all.
{
  const g = begin('core'), o = g.sim.arenaObstacles.find((q) => q.rod !== undefined);
  let least = 1;
  const s = (o.s0 + o.s1) / 2, x = (o.x0 + o.x1) / 2, ds = s - g.A.cs, dx = x - g.A.cx, l = Math.hypot(ds, dx);
  // On the far side of it from the middle, with the open floor behind.
  settle(g, s + ds / l * 14, x + dx / l * 14, o.y0 + 14);
  least = g.cam.arm;
  ok('camera: with the pillar in front and not behind, it has all of its arm', least > 0.98 || size(less(g.cam.raw, g.cam.eye)) < 0.5, `${least.toFixed(2)} of it`);
}

// It reads the simulation, and changes nothing in it.
{
  const fly = (camera) => { const g = begin('hall', 5); for (let i = 0; i < 20 / FRAME; i++) { if (camera) frame(g, pilot(g.sim)); else { g.sim.player.maxHull = g.sim.player.hull = 1e6; const input = pilot(g.sim); step(g.sim, input, DT); step(g.sim, input, DT); g.sim.events.length = 0; } } const p = g.sim.player; return [p.s, p.x, p.y, g.sim.score, g.sim.boss && g.sim.boss.s].join(); };
  ok('the camera changes nothing in the simulation', fly(true) === fly(false));
  const from = readFileSync(path.join(root, 'src/camera.js'), 'utf8').match(/^import .*$/gm).join('\n'), view = readFileSync(path.join(root, 'src/render.js'), 'utf8');
  ok('src/camera.js is kept free of three.js', !/three/.test(from) && !/\b(document|window)\./.test(readFileSync(path.join(root, 'src/camera.js'), 'utf8')), from);
  // (Both keep numbers of their own on the one object: no name may be both's.)
  const names = (code) => new Set([...code.matchAll(/\bcam\.(\w+)/g)].map((m) => m[1])), theirs = names(view), handed = ['eye', 'look', 'fov', 'cut', 'wards'];
  const both = [...names(readFileSync(path.join(root, 'src/camera.js'), 'utf8'))].filter((n) => theirs.has(n) && !handed.includes(n));
  ok('camera.js and render.js keep nothing under the same name', !both.length, both.join(', '));
  const plane = view.match(/PerspectiveCamera\([^)]*?,\s*([\d.]+)\s*,\s*[\d.]+\s*\)/);
  ok('the camera is kept further off than its near plane', !!plane && Number(plane[1]) < NEAR && SHAKEN < ROOM, plane ? plane[1] : 'render.js has no such camera');
}

// --- On the path: the mech stays in the picture, whatever the window's shape -------
{
  const SHAPES = { 'a phone on its side': 19.5 / 9, '16:9': 16 / 9, '16:10': 1.6, '3:2': 1.5, '4:3': 4 / 3, 'a square': 1 };
  // As render.js has it: how far behind it is and its lens, by the speed (0 slowest, 1 full throttle, 1.5 a boost).
  const lens = (k) => [8.5 + 6 * k, 58 + 22 * k], KEPT = 0.62;
  // How far across the picture a point is that is `off` to the side of the mech's middle, and `on` ahead of it: 1 is its edge.
  const seen = (x, camX, back, fov, shape, off = 0, on = 0) => {
    const turn = PATH_LOOK.turn * (x - camX) / (PATH_LOOK.ahead + back), d = x - camX + off, far = back + on;
    return (d - far * turn) / (far + d * turn) / Math.tan(fov * Math.PI / 360) / shape;
  };
  // The reticle's two rings, how far ahead and how wide, as render.js has them; and more of what is straight ahead.
  const AHEAD = [[38, 1.5], [105, 2.4], [10, 0], [20, 0], [200, 0], [400, 0]];
  const stages = Array.from({ length: STAGE_LAST }, (_, i) => makeStage(i + 1));
  let widest = 0;
  for (const s of stages) for (let at = 0; at < s.arenas.at(-1).entryS; at += 50) widest = Math.max(widest, s.tubeHW(at) - CFG.PLAYER_RADIUS);
  const off = [], back = [], wrong = [], lost = [], jerk = [], blind = [];
  let was = 0;
  for (const [name, shape] of Object.entries(SHAPES)) for (const k of [0, 0.2, 0.4, 0.7, 1, 1.5]) {
    const [behind, fov] = lens(k);
    let last = 0, lastCam = 0, went = null;
    for (let x = 0; x <= widest; x += 0.1) {
      const at = x * KEPT, cam = keepIn(x, at, behind, fov, shape), on = seen(x, cam, behind, fov, shape);
      was = Math.max(was, seen(x, at, behind, fov, shape));
      if (seen(x, cam, behind, fov, shape, WING) > 1.0001) off.push(`${name}, ${x.toFixed(0)} out`);
      if (on < last - 1e-9 || cam < lastCam - 1e-9 || cam - lastCam > 0.11) back.push(`${name}, ${x.toFixed(0)} out`);
      if (cam < at - 1e-9 || cam > x + 1e-9 || Math.abs(keepIn(-x, -at, behind, fov, shape) + cam) > 1e-9) wrong.push(`${name}, ${x.toFixed(0)} out`);
      // A dash leaves the camera behind for a moment: it is not to go off then either.
      if (seen(x, keepIn(x, at - 12, behind, fov, shape), behind, fov, shape, WING) > 1.0001) lost.push(`${name}, ${x.toFixed(0)} out`);
      // How fast it goes with the mech changes little by little, with no step where it begins to.
      if (went !== null && x > 0.15 && Math.abs(cam - lastCam - went) > 0.01) jerk.push(`${name}, ${x.toFixed(0)} out`);
      for (const [far, wide] of AHEAD) {
        const there = (c, side = 0) => Math.abs(seen(x, c, behind, fov, shape, side, far));
        if (Math.max(there(cam, wide), there(cam, -wide)) > 1 || there(cam) > there(at) + 1e-9) blind.push(`${name}, ${x.toFixed(0)} out, ${far} ahead`);
      }
      went = cam - lastCam; last = on; lastCam = cam;
    }
  }
  ok('on the path the mech is all in the picture, right out at the side of the widest tube', !off.length && widest > 40 && was > 1.5, off[0] || `${widest.toFixed(1)} out, where it would be at ${was.toFixed(2)}`);
  ok('...and in a dash, with the camera left behind', !lost.length, lost[0]);
  ok('...it goes on outwards on the screen as it flies out, and the camera with it, no faster', !back.length, back[0]);
  ok('...it eases into it, with no sudden move', !jerk.length, jerk[0]);
  ok('...the reticle and what is straight ahead are in the picture too, and no further out than they were', !blind.length, blind[0]);
  ok('...the same to the left, and the camera never on past the mech', !wrong.length, wrong[0]);
  const [behind, fov] = lens((1 - CFG.THROTTLE_MIN) / (CFG.THROTTLE_MAX - CFG.THROTTLE_MIN));
  let free = 0;
  while (keepIn(free, free * KEPT, behind, fov, 16 / 9) === free * KEPT) free += 0.1;
  ok('...and at 16:9 and the ordinary speed the camera is where it always was, but near the side of a wide tube', free > 24, `${free.toFixed(1)} out`);

  // Up and down. How high on the picture a point is, `off` over the mech's middle
  // and `on` ahead of it (1 and -1 are its edges), in a window of any shape.
  const { over, up, turn, ahead } = PATH_LOOK;
  const high = (y, camY, back, fov, off = 0, on = 0) => {
    const from = camY + over, dip = (from - (camY + (y - camY) * turn + up)) / (ahead + back), d = y + off - from, far = back + on;
    return (d + far * dip) / (far - d * dip) / Math.tan(fov * Math.PI / 360);
  };
  let tallest = 0, sank = 0;
  for (const s of stages) for (let at = 0; at < s.arenas.at(-1).entryS; at += 50) tallest = Math.max(tallest, s.tubeHH(at) - CFG.PLAYER_RADIUS);
  const out = [], feet = [], turned = [], step = [], shy = [], moved = [];
  for (let k = 0; k <= 1.5; k += 0.1) {
    const [behind, fov] = lens(k);
    let last = null, went = null, before = -9;
    for (let y = -tallest; y <= tallest; y += 0.1) {
      const at = y * KEPT, cam = keepUp(y, at, behind, fov), on = high(y, cam, behind, fov), said = `speed ${k.toFixed(1)}, ${y.toFixed(0)} up`;
      sank = Math.min(sank, high(y, at, behind, fov));
      for (const late of [-6, 0, 6]) if (Math.abs(high(y, keepUp(y, at + late, behind, fov), behind, fov)) > 0.85) out.push(said);
      if (k > 0.35 && high(y, cam, behind, fov, -BODY.up, -BODY.feet) < -1.0001) feet.push(said);
      if (high(y, cam, behind, fov, BODY.up, -BODY.head) > 1.0001) feet.push(said);
      if (on < before - 1e-9 || (last !== null && (cam < last - 1e-9 || cam - last > 0.11))) turned.push(said);
      if (went !== null && Math.abs(cam - last - went) > 0.01) step.push(said);
      for (const [far, wide] of AHEAD) if (Math.max(Math.abs(high(y, cam, behind, fov, wide, far)), Math.abs(high(y, cam, behind, fov, -wide, far))) > 1) shy.push(`${said}, ${far} ahead`);
      went = last === null ? null : cam - last; last = cam; before = on;
    }
    for (const y of [0, 1, 3]) if (Math.abs(keepUp(y, y * KEPT, behind, fov) - y * KEPT) > 1e-9) moved.push(`speed ${k.toFixed(1)}, ${y} up`);
  }
  ok('on the path the mech never goes off the bottom or the top of the picture, however low, high or slow it flies', !out.length && tallest > 20 && sank < -1.8, out[0] || `${tallest.toFixed(1)} up and down, where it would be at ${sank.toFixed(2)}`);
  ok('...at the ordinary speed all of it is in, to its feet', !feet.length, feet[0]);
  ok('...it goes on up the screen as it flies up, and the camera with it, no faster', !turned.length, turned[0]);
  ok('...with no sudden move', !step.length, step[0]);
  ok('...the reticle and what is straight ahead are in the picture', !shy.length, shy[0]);
  ok('...and in level flight the camera is where it always was, at every speed', !moved.length, moved[0]);

  // Beside the train the camera is beside it too, and it goes there by degrees.
  const car = { look: 'car', kind: 'box', s0: 100, s1: 180, x0: -9, x1: 9, y0: -25, y1: -13 }, next = { ...car, s0: 186, s1: 260 };
  const by = (s, x, y, [behind, fov] = lens(0)) => { const p = { s, x, y }, h = keepUp(y, y * KEPT, behind, fov) + over; return [pastCars([car, next], p, s - behind, x * KEPT, h), h]; };
  const within = [], leap = [];
  for (const side of [1, -1]) for (let y = -22.9; y < 10; y += 0.5) for (let s = 80, was = null; s < 290; s += 0.5) {
    const [x, h] = by(s, 11 * side, y), c = s - 8.5;
    if ([car, next].some((o) => c > o.s0 && c < o.s1) && h < car.y1 && x * side < 9.4) within.push(`${s}, ${y}`);
    if (was !== null && Math.abs(x - was) > 1) leap.push(`${s}, ${y}: ${Math.abs(x - was).toFixed(2)}`);
    was = x;
  }
  ok("beside stage 5's train the camera is beside it too, not in it", !within.length, within[0]);
  ok('...it goes there with no jump', !leap.length, leap[0]);
  ok('...and over the train or well out from it is where it was', by(150, 0, -10)[0] === 0 && by(150, 11, 0)[0] === 11 * KEPT && by(150, 30, -22)[0] === 30 * KEPT);

  // Side-on: seen from the right, `at` as sideOf() has it.
  const gone = [], near = [], hop = [];
  const across = (at, x, y, shape, off = 0, on = 0) => {
    const dip = (at.y - at.lookY) / SIDE.off, d = at.x - x, h = y + off - at.y, deep = (d - h * dip) / Math.hypot(1, dip), t = Math.tan(SIDE.fov * Math.PI / 360);
    return [(on - at.ahead) / deep / t / shape, (h + d * dip) / Math.hypot(1, dip) / deep / t];
  };
  for (const [name, shape] of [...Object.entries(SHAPES), ['a phone held upright', 9 / 19.5]]) for (let y = -tallest; y <= tallest; y += 0.5) for (let x = -widest, was = null; x <= widest; x += 0.5) {
    const at = sideOf(x, y, shape), [sx, sy] = across(at, x, y, shape), said = `${name}, ${x.toFixed(0)} out, ${y.toFixed(0)} up`;
    if (Math.abs(sx) > 0.85 || Math.abs(sy) > 0.85) gone.push(said);
    if (at.x - x < 20) near.push(said);
    if (was && Math.max(Math.abs(at.x - was.x), Math.abs(at.y - was.y), Math.abs(at.ahead - was.ahead)) > 0.51) hop.push(said);
    was = at;
  }
  ok('side-on the mech is in the picture, wherever it is in the tube and whatever the shape of the window', !gone.length, gone[0]);
  ok('...the camera is never near it', !near.length, near[0]);
  ok('...and goes no faster than the mech does', !hop.length, hop[0]);
  const flat = sideOf(0, 0, 16 / 9), far = sideOf(-20, 5, 16 / 9), as = JSON.stringify({ ahead: 14, x: 40, y: 5, lookX: 0, lookY: 0 });
  ok('...and in a tube of the ordinary width, at 16:9, it stands still, as it always did', JSON.stringify(flat) === as && JSON.stringify(far) === as, JSON.stringify([flat, far]));

  const view = readFileSync(path.join(root, 'src/render.js'), 'utf8');
  ok('...with the numbers render.js has', view.includes(`p.y * ${KEPT}, ease(9`) && view.includes('chaseY + PATH_LOOK.over') && view.includes('lerp(chaseY, p.y, PATH_LOOK.turn) + PATH_LOOK.up') && view.includes('sideOf(p.x, p.y, camera.aspect)') && view.includes('back = 8.5 + 6 * cam.k') && view.includes('fov = 58 + 22 * cam.k') && view.includes(`p.x * ${KEPT}, ease(9`) && view.includes('p.s + PATH_LOOK.ahead') && view.includes('placeAt(p.s + 38, p.x, p.y') && view.includes('placeAt(p.s + 105, p.x, p.y'));
}
