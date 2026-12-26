// scene.js — the cutscenes: which scene a moment calls for, and a scene being
// played (a show): its beats in order, which is up, how much of its line has
// come up, and where the camera stands. The words and the direction are
// story.js's. A scene plays where the mech is not flown anyway, with the
// simulation stopped, as the pause card stops it: this file is handed the
// simulation only to read where things stand, and never changes it, so a run
// with its scenes watched and one with them skipped are the same run.
// Only render.js turns a camera's place into world space.
// No three.js and no DOM, so the check can run it.

import { SCENES, CAST } from './story.js';
import { createTally, isMoment, note } from './comms.js';

export const LETTERS = 60;       // letters a second, as a line comes up
export const SKIP_HOLD = 0.5;    // seconds the dash control is held to skip a scene
export const HOLD = 1.5;         // seconds a beat with no line lasts, unless it says
// Where lines move on by themselves: seconds a line stays up once all of it is
// there, and seconds more for each of its letters. It is for a slow reader, and
// longer than the radio gives the same line (LINE_TIME in story.js).
export const READ = [2.2, 0.08];
export const readTime = (text) => READ[0] + READ[1] * text.length;
export const SHOT_TIME = 6;      // seconds a camera takes over its move, unless it says
export const FOV = 50;
export const CLEAR = 0.8;        // how far a camera is kept from cover, and inside an arena's wall
// With no shot of its own a scene is seen over the mech's right shoulder.
const OVER_SHOULDER = { at: 'mech', look: 'boss', from: [2.4, 1.7, -6.5], lookOff: [0, 1, 0] };

// --- Which scene, when ----------------------------------------------------------
// A director watches a run's events for its stage's scenes' moments.
export function createDirector(stageNumber) {
  return { stage: stageNumber, scenes: SCENES.filter((q) => q.stage === stageNumber), tally: createTally(), met: new Set(), due: [], ready: [] };
}
// The events of one step, dt long (or 'begin', which the page makes as a run
// starts from the stage's beginning). Returns the scene to play now, if any;
// more than one at once come in turn, from next().
export function direct(d, events, dt = 0) {
  for (let i = d.due.length - 1; i >= 0; i--) if ((d.due[i].t -= dt) <= 0) d.ready.push(d.due.splice(i, 1)[0].scene);
  for (const e of events) {
    for (const q of d.scenes) {
      if (d.met.has(q.id) || !isMoment(d.tally, q, e)) continue;
      d.met.add(q.id);
      if (q.delay > 0) d.due.push({ scene: q, t: q.delay }); else d.ready.push(q);
    }
    note(d.tally, e);
  }
  return next(d);
}
export function next(d) { return d.ready.shift() || null; }

export function sceneById(id) { return SCENES.find((q) => q.id === id) || null; }

// --- A scene being played ---------------------------------------------------------
// seen: the save has seen it before, and one press of the dash control skips it.
// first: lines the radio was in the middle of when the scene came up
// ([[who, text], ...]: handOver() in comms.js). They are said first, over the
// scene's first picture, which goes on under its own first beat after them.
export function createShow(scene, { seen = false, first = [] } = {}) {
  if (first.length) {
    const b0 = scene.beats[0];
    const lead = first.map((say, i) => (i ? { say } : { say, shot: b0.shot, pose: b0.pose, move: b0.move, fx: b0.fx }));
    scene = { ...scene, beats: [...lead, { ...b0, shot: undefined, move: undefined }, ...scene.beats.slice(1)] };
  }
  const show = {
    id: scene.id, scene, seen,
    lead: first.length,          // how many of its beats are the radio's lines, said first
    i: -1, t: 0, bt: 0,          // the beat that is up; seconds since the scene began, and since the beat did
    line: null,                  // its line: { who, heading, tone, text, machine, shown (letters up), full, up (seconds it has been, moving on by itself) }
    caption: scene.caption || '',
    pose: {}, move: {}, fx: {},  // what the beats so far have asked of the actors and the place
    shot: null, shotT: 0,        // the shot that is up, and how long it has been
    prev: null, prevT: 0,        // the one before it, where it was left: a `play` shot goes on from there
    skip: 0,                     // the ring that fills as the dash control is held
    auto: false,                 // its lines move on by themselves, as they were last stepped
    fresh: false,                // a line has just begun, and nobody has been told
    held: { fire: true, dash: true },   // a control held as the scene begins is not a press,
    let: false,                         // nor is the dash control a hold, until it has been let go
    done: false,
  };
  enter(show, 0);
  return show;
}

function enter(show, i) {
  const beat = show.scene.beats[i];
  show.i = i; show.bt = 0;
  if (beat.shot) { show.prev = show.shot; show.prevT = show.shotT; show.shot = beat.shot; show.shotT = 0; }
  if (beat.pose) Object.assign(show.pose, beat.pose);
  if (beat.move) for (const who in beat.move) show.move[who] = { from: [0, 0, 0], to: [0, 0, 0], time: 3, ...beat.move[who], t: 0 };
  if (beat.fx) Object.assign(show.fx, beat.fx);
  if (beat.say) {
    const [who, text] = beat.say, cast = CAST[who];
    show.line = { who, heading: cast.heading, tone: cast.tone, text, machine: !!cast.machine, shown: 0, full: false, up: 0 };
    show.fresh = true;
  } else show.line = null;
}

// Skipping: the dash control held fills the ring (q.skip), and full it is a
// skip; in a scene seen before (q.seen) one press is. True if it was one. The
// credits are skipped by the same rule (credits.js).
export function stepSkip(q, dash, dt) {
  const press = dash && !q.held.dash;
  q.held.dash = dash;
  if (!dash) { q.let = true; q.skip = Math.max(0, q.skip - dt * 4); }
  if (q.seen) return press;
  return dash && q.let && (q.skip += dt / SKIP_HOLD) >= 1;
}

// dt seconds on (the clock's, not the simulation's). fire, dash: those
// controls, held or not. The fire control finishes the line, and then takes
// the next. A beat with no line moves on by itself; one with a line waits for
// that control, or, with auto (an option: `lines` in save.js, which may change
// while a scene is paused), moves on by itself too, once there has been time
// to read it. The dash control, held, skips the scene. Returns what happened:
// { type: 'line' | 'beat' | 'end' }.
const happened = [];
export function stepShow(show, { fire = false, dash = false, auto = false } = {}, dt) {
  happened.length = 0;
  if (show.done) return happened;
  const firePress = fire && !show.held.fire;
  show.held.fire = fire; show.auto = auto;
  show.t += dt; show.bt += dt; show.shotT += dt;
  for (const who in show.move) show.move[who].t += dt;
  if (show.fresh) { show.fresh = false; happened.push({ type: 'line', ...show.line }); }
  if (stepSkip(show, dash, dt)) return end(show);
  const line = show.line, beat = show.scene.beats[show.i];
  let on = false;
  if (line && !line.full) {
    line.shown = Math.min(line.text.length, line.shown + LETTERS * dt);
    if (firePress || line.shown >= line.text.length) { line.shown = line.text.length; line.full = true; }
  } else if (line) {
    line.up = auto ? line.up + dt : 0;
    on = firePress || (auto && line.up >= readTime(line.text));
  } else on = firePress || show.bt >= (beat.hold ?? HOLD);
  if (!on) return happened;
  if (show.i + 1 >= show.scene.beats.length) return end(show);
  enter(show, show.i + 1);
  happened.push({ type: 'beat', i: show.i });
  return happened;
}
function end(show) { show.done = true; show.line = null; happened.push({ type: 'end' }); return happened; }

// How far an actor is drawn from where the simulation has it: [side, up,
// ahead] in the path's own frame (x, y, s). who: 'mech' | 'rival' | 'boss'.
export function moveOf(show, who, out = [0, 0, 0]) {
  const m = show && show.move[who];
  if (!m) { out[0] = out[1] = out[2] = 0; return out; }
  const k = smooth(m.time > 0 ? m.t / m.time : 1);
  for (let i = 0; i < 3; i++) out[i] = m.from[i] + (m.to[i] - m.from[i]) * k;
  return out;
}

// --- Where things are ---------------------------------------------------------------
// The Rook Frame, wherever the simulation has it: an arena's boss, the relay
// hall's ace, the one at the hangar door, the one flying beside the mech.
export function rivalOf(sim) {
  for (const b of [sim.boss, sim.leaving]) {
    if (!b) continue;
    if (b.kind === 'rival') return b;
    if (b.ace) return b.ace;
  }
  return sim.escort && !sim.escort.gone ? sim.escort : null;
}

// An anchor's place, as { s, x, y } in path coordinates. See the contract in
// story.js for what an anchor can be. One that is not there (no boss yet) is
// a point ahead of the mech, so a shot still has something to look at.
const SPOT = { s: 0, x: 0, y: 0 };
export function anchorOf(sim, a, out = { s: 0, x: 0, y: 0 }) {
  const p = sim.player, A = sim.stage.arena;
  let at = null;
  if (a && typeof a === 'object') {
    SPOT.s = a.ds !== undefined ? p.s + a.ds : a.s || 0; SPOT.x = a.x || 0; SPOT.y = a.y || 0;
    at = SPOT;
  } else if (a === 'mech') at = p;
  else if (a === 'boss') at = sim.boss || sim.leaving;
  else if (a === 'rival') at = rivalOf(sim);
  else if (a === 'target') at = sim.target || sim.boss || sim.leaving;
  else if (a === 'arena') { SPOT.s = A.cs; SPOT.x = A.cx; SPOT.y = A.floorY; at = SPOT; }
  else if (a === 'gate') { SPOT.s = A.entryS; SPOT.x = A.cx; SPOT.y = A.cy; at = SPOT; }
  else if (typeof a === 'string') { at = sim; for (const k of a.split('.')) at = at == null ? null : at[k]; }
  if (!at || !Number.isFinite(at.s) || !Number.isFinite(at.x) || !Number.isFinite(at.y)) { SPOT.s = p.s + 40; SPOT.x = 0; SPOT.y = p.y; at = SPOT; }
  out.s = at.s; out.x = at.x; out.y = at.y;
  return out;
}

// The actor an anchor names, for a shot framed the way it faces (stage 4).
const actorOf = (sim, a) => (a === 'mech' ? sim.player : a === 'rival' ? rivalOf(sim) : a === 'boss' ? sim.boss || sim.leaving : null);

const smooth = (k) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
const A0 = { s: 0, x: 0, y: 0 }, L0 = { s: 0, x: 0, y: 0 }, F0 = { s: 0, x: 0, y: 0 }, ZERO = [0, 0, 0];

// A shot, T seconds in: into out go pos and look ([s, x, y] each) and fov.
export function shotCamera(shot, T, sim, out) {
  const at = anchorOf(sim, shot.at || 'mech', A0), to = anchorOf(sim, shot.look || 'boss', L0);
  // Ahead is from what the camera stands by towards what it looks at, flat;
  // side is to the right of that. (Stage 2's addition: `face`, an anchor, is
  // what ahead is towards instead, so that a camera can stand in front of one
  // actor and look at it, on its line to another, however far apart they are.)
  const toward = shot.face ? anchorOf(sim, shot.face, F0) : to;
  let fs = toward.s - at.s, fx = toward.x - at.x;
  const d = Math.hypot(fs, fx);
  // Stage 4: frame 'face' is the way the actor stood by faces (its `face`),
  // for a shot of it from in front whichever way it fell.
  const faced = shot.frame === 'face' ? actorOf(sim, shot.at) : null;
  if (faced && faced.face && Math.hypot(faced.face.s, faced.face.x) > 0.01) { const l = Math.hypot(faced.face.s, faced.face.x); fs = faced.face.s / l; fx = faced.face.x / l; }
  else if (shot.frame === 'path' || d < 0.01) { fs = 1; fx = 0; } else { fs /= d; fx /= d; }
  const k = smooth(T / (shot.time || SHOT_TIME));
  const a = shot.from || OVER_SHOULDER.from, b = shot.to || a;
  const side = mix(a[0], b[0], k), up = mix(a[1], b[1], k), ahead = mix(a[2], b[2], k);
  out.pos[0] = at.s + fs * ahead - fx * side;
  out.pos[1] = at.x + fx * ahead + fs * side;
  out.pos[2] = at.y + up;
  const la = shot.lookOff || ZERO, lb = shot.lookTo || la;
  const ls = mix(la[0], lb[0], k), lu = mix(la[1], lb[1], k), lh = mix(la[2], lb[2], k);
  out.look[0] = to.s + fs * lh - fx * ls;
  out.look[1] = to.x + fx * lh + fs * ls;
  out.look[2] = to.y + lu;
  const fov = shot.fov || FOV;
  out.fov = mix(fov, shot.fovTo || fov, k);
  if (!shot.free) clearCamera(sim, out.pos);
  return out;
}

// Where the camera is for the show as it stands. out: { pos, look, fov, play }.
// play is how far it has gone over to the game's own camera, 0..1 (a shot
// that is `play`): render.js has that camera, and blends.
export function cameraOf(show, sim, out = { pos: [0, 0, 0], look: [0, 0, 0], fov: FOV, play: 0 }) {
  const shot = show.shot || OVER_SHOULDER;
  if (shot.play) {
    shotCamera(show.prev && !show.prev.play ? show.prev : OVER_SHOULDER, show.prevT, sim, out);
    out.play = smooth(show.shotT / (shot.time || 1.2));
  } else { shotCamera(shot, show.shotT, sim, out); out.play = 0; }
  return out;
}

// What the show's picture is focused on, for the lens (post.js): what the shot
// looks at, where it is drawn, and how far either side of that is sharp. An
// actor is sharp all through; a place is a view, and sharp a long way.
export const SHARP = { frame: 3.2, place: 30 };
export function focusOf(show, sim, out = { s: 0, x: 0, y: 0, hold: 0 }) {
  let shot = show.shot || OVER_SHOULDER;
  if (shot.play) shot = show.prev && !show.prev.play ? show.prev : OVER_SHOULDER;
  const look = shot.look || 'boss';
  anchorOf(sim, look, out);
  if (typeof look === 'object' || look === 'arena' || look === 'gate') { out.hold = SHARP.place; return out; }
  let thing = actorOf(sim, look);
  if (!thing) { thing = sim; for (const k of look.split('.')) thing = thing == null ? null : thing[k]; }
  out.hold = Math.max(SHARP.frame, 2 * ((thing && thing.radius) || 0));
  const who = look === 'boss' && thing && thing.kind === 'rival' ? 'rival' : look;
  if (who === 'mech' || who === 'rival') { moveOf(show, who, MOVED); out.x += MOVED[0]; out.y += MOVED[1]; out.s += MOVED[2]; }
  return out;
}
const MOVED = [0, 0, 0];

// Which actor is saying the line that is up, to be lit for it: 'mech', 'rival'
// or 'boss'; null for none, and for a voice with nobody there to see.
export function speakerOf(show, sim) {
  const who = show.line && show.line.who;
  if (who === 'argent') return 'mech';
  if (who === 'rook') return rivalOf(sim) ? 'rival' : null;
  const b = sim.boss || sim.leaving;
  return who === 'helm' && b && b.kind === 'crab' ? 'boss' : null;
}

// --- Keeping the camera out of things -------------------------------------------
// Is a camera at pos ([s, x, y]) inside cover, or outside the arena?
export function cameraBlocked(sim, pos, r = CLEAR) {
  const [s, x, y] = pos;
  if (sim.mode === 'arena') {
    const A = sim.stage.arena;
    if (Math.hypot(s - A.cs, x - A.cx) > A.radius - r + 1e-6) return 'outside';
    if (y < A.floorY + r - 1e-6 || (Number.isFinite(A.topY) && y > A.topY - r + 1e-6)) return 'outside';
    for (const o of sim.arenaObstacles) if (inBox(o, s, x, y, r - 1e-6)) return 'cover';
  } else for (const o of sim.obstacles) if (o.kind === 'box' && !o.broken && Math.abs(o.s0 - s) < 400 && inBox(o, s, x, y, r - 1e-6)) return 'cover';
  return null;
}
const inBox = (o, s, x, y, r) => s > o.s0 - r && s < o.s1 + r && x > o.x0 - r && x < o.x1 + r && y > o.y0 - r && y < o.y1 + r;

// Put it right: brought inside an arena's wall and between its floor and its
// lid, and lifted over any cover it is in (or put under, where over is
// through the lid). Changes pos, and returns it.
export function clearCamera(sim, pos, r = CLEAR) {
  const arena = sim.mode === 'arena', A = sim.stage.arena;
  if (arena) {
    const d = Math.hypot(pos[0] - A.cs, pos[1] - A.cx), most = A.radius - r;
    if (d > most) { pos[0] = A.cs + (pos[0] - A.cs) / d * most; pos[1] = A.cx + (pos[1] - A.cx) / d * most; }
    pos[2] = Math.max(pos[2], A.floorY + r);
    if (Number.isFinite(A.topY)) pos[2] = Math.min(pos[2], A.topY - r);
  }
  const top = arena && Number.isFinite(A.topY) ? A.topY - r : Infinity;
  const boxes = arena ? sim.arenaObstacles : sim.obstacles;
  // More than once: getting out of one box may be into the next.
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const o of boxes) {
      if (o.kind !== 'box' || o.broken || (!arena && Math.abs(o.s0 - pos[0]) > 400) || !inBox(o, pos[0], pos[1], pos[2], r)) continue;
      moved = true;
      if (o.y1 + r <= top) pos[2] = o.y1 + r;
      else if (o.y0 - r >= (arena ? A.floorY + r : -Infinity)) pos[2] = o.y0 - r;
      else {
        // Cover from floor to lid: out of its nearest side.
        const ds = [pos[0] - (o.s0 - r), (o.s1 + r) - pos[0], pos[1] - (o.x0 - r), (o.x1 + r) - pos[1]], n = ds.indexOf(Math.min(...ds));
        if (n === 0) pos[0] = o.s0 - r; else if (n === 1) pos[0] = o.s1 + r; else if (n === 2) pos[1] = o.x0 - r; else pos[1] = o.x1 + r;
      }
    }
    if (!moved) break;
  }
  return pos;
}
