// fins.js — the rival's fins: its four back vanes, flown off it. They are the
// hall's (hall.js), where a fin hangs over each relay as its ward, and the
// dish's (dish.js), where they only fight. No three.js.
//
// The fins that are not warding fight: they take station round the mech, each
// shows a line to it (sim.lines), the lines follow and lock as the rush's
// does, and the fins fire down them one after another. A dash goes through,
// and cover stops a line. While they are out the rival begins nothing of its
// own (`hold`). Dropped (the rival down), they fall and lie where they land.
//
// What owns them (`o`: the hall's fight, or the rival itself at the dish)
// keeps: `fins`, the four; `finsOut`, whether a flight is out; `volley`, how
// many have fired in it; `finT`, seconds until the next flight; `seed`, for
// the rest between flights; and `relays`, if any are warded. `flown`, if it is
// set, is how many of the four fly at all: the others ride on the rival's back.

import { CFG } from './config.js';
import { hurt } from './sim.js';
import { between, beamLength, beamDistance } from './arena.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The four, at home on `ace`'s back; fin i over relay i if there is one.
export function makeFins(ace, relays = []) {
  return [0, 1, 2, 3].map((i) => {
    const r = relays[i];
    const s = r ? r.s : ace.s, x = r ? r.x : ace.x, y = r ? r.top + CFG.FIN_WARD : ace.y + 1.5;
    return { i, relay: r ? i : -1, state: r ? 'ward' : 'home', docked: !r, s, x, y, ps: s, px: x, py: y, vs: 0, vx: 0, vy: 0, t: i * 1.7, k: 0, station: 0 };
  });
}

// The fins not holding a ward: those with the rival, as many as fly.
export const free = (o) => o.fins.filter((f) => f.relay < 0 && f.state !== 'gone' && f.i < (o.flown ?? 4));
// All of those home on its back: a flight can go.
export const ready = (o) => { const f = free(o); return f.length > 0 && f.every((q) => q.state === 'home' && q.docked); };

// Where fin k of n takes station round the mech: spread so that they do not all
// come from one side.
const SPREAD = [null, [1.6], [1.9, -1.9], [1.6, Math.PI, -1.6]];
function station(sim, ace, k, n, out) {
  const p = sim.player, a = sim.stage.arena;
  const base = Math.atan2(ace.x - p.x, ace.s - p.s), turn = base + SPREAD[Math.min(3, Math.max(1, n))][k % 3] + (k >= 3 ? 0.6 : 0);
  let s = p.s + Math.cos(turn) * CFG.FIN_RANGE, x = p.x + Math.sin(turn) * CFG.FIN_RANGE;
  const cs = s - a.cs, cx = x - a.cx, cd = Math.hypot(cs, cx), most = a.radius - 8;
  if (cd > most) { s = a.cs + cs / cd * most; x = a.cx + cx / cd * most; }
  out.s = s; out.x = x;
  out.y = clamp(p.y + [7, -1, 11, 3][k % 4], a.floorY + 3, a.topY - 4);
  // Under a dome, inside it.
  if (a.shape === 'dome') {
    const ds = out.s - a.cs, dx = out.x - a.cx, dy = out.y - a.floorY, d = Math.hypot(ds, dx, dy), most3 = a.radius - 6;
    if (d > most3) { out.s = a.cs + ds / d * most3; out.x = a.cx + dx / d * most3; out.y = a.floorY + Math.max(3, dy / d * most3); }
  }
  return out;
}
const AT = { s: 0, x: 0, y: 0 };

// Fly a fin towards a point; true once it is there.
function flyTo(f, s, x, y, dt, speed = CFG.FIN_SPEED) {
  const ds = s - f.s, dx = x - f.x, dy = y - f.y, d = Math.hypot(ds, dx, dy);
  const go = Math.min(d, speed * dt);
  if (d > 1e-6) { f.s += ds / d * go; f.x += dx / d * go; f.y += dy / d * go; }
  return d - go < 0.6;
}

// A flight: those free leave its back, and it holds off until they are home.
export function launchFins(sim, o, ace) {
  const out = free(o);
  o.finsOut = true;
  o.volley = 0;
  out.forEach((f, k) => { f.state = 'out'; f.docked = false; f.station = k; f.t = 0; });
  ace.hold = true;
  sim.events.push({ type: 'finsout', n: out.length, s: ace.s, x: ace.x, y: ace.y });
}

// The line from a fin to the mech, as far as cover lets it go.
function aimLine(sim, f, line) {
  const p = sim.player, ds = p.s - f.s, dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(ds, dx, dy) || 1;
  line.s = f.s; line.x = f.x; line.y = f.y;
  line.ds = ds / d; line.dx = dx / d; line.dy = dy / d;
  line.len = beamLength(sim.arenaObstacles, line, d + 40);
}

export function stepFins(sim, o, ace, dt) {
  const p = sim.player, a = sim.stage.arena;
  const out = o.fins.filter((f) => f.state === 'out' || f.state === 'aim' || f.state === 'lock');
  for (const f of o.fins) {
    f.ps = f.s; f.px = f.x; f.py = f.y;
    f.t += dt;
    if (f.state === 'ward') {
      const r = o.relays[f.relay];
      f.docked = flyTo(f, r.s + Math.sin(f.t * 0.9) * 1.5, r.x + Math.cos(f.t * 0.9) * 1.5, r.top + CFG.FIN_WARD + Math.sin(f.t * 1.7) * 0.6, dt);
    } else if (f.state === 'home') {
      // To its place on the rival's back, and it rides there.
      const bs = ace.s - ace.face.s * 0.6, bx = ace.x - ace.face.x * 0.6, by = ace.y + 1.2;
      if (f.docked) { f.s = bs; f.x = bx; f.y = by; } else f.docked = flyTo(f, bs, bx, by, dt, CFG.FIN_SPEED * 1.3);
    } else if (f.state === 'out') {
      station(sim, ace, f.station, out.length, AT);
      const there = flyTo(f, AT.s, AT.x, AT.y, dt);
      if (there || f.t > 1.4) {
        f.state = 'aim'; f.t = 0;
        f.line = { fin: f.i, s: f.s, x: f.x, y: f.y, ds: 1, dx: 0, dy: 0, len: 0, state: 'aim' };
        aimLine(sim, f, f.line);
        sim.lines.push(f.line);
        sim.events.push({ type: 'finaim', s: f.s, x: f.x, y: f.y });
      }
    } else if (f.state === 'aim') {
      // The line follows the mech, from a station that follows it too...
      station(sim, ace, f.station, out.length, AT);
      flyTo(f, AT.s, AT.x, AT.y, dt, CFG.FIN_SPEED * 0.5);
      aimLine(sim, f, f.line);
      if (f.t >= CFG.FIN_AIM) {
        f.state = 'lock'; f.t = 0; f.line.state = 'lock';
        if (out.every((g) => g === f || g.state !== 'aim')) sim.events.push({ type: 'finlock' });
      }
    } else if (f.state === 'lock') {
      // ...then stands, blinking, until its turn comes.
      if (f.t >= CFG.FIN_LOCK + f.station * CFG.FIN_GAP) {
        const line = f.line;
        line.state = 'fire'; line.t = CFG.FIN_FLASH;
        f.state = 'fired'; f.t = 0;
        o.volley++;
        sim.events.push({ type: 'finfire', s: line.s, x: line.x, y: line.y, ds: line.ds, dx: line.dx, dy: line.dy, len: line.len });
        if (sim.state === 'play' && p.inv <= 0 && p.dashInv <= 0 && beamDistance(line, p) < CFG.FIN_RADIUS + CFG.PLAYER_HIT) hurt(sim, CFG.FIN_DAMAGE, 'fin');
      }
    } else if (f.state === 'fired') {
      if (f.line) { f.line.t -= dt; if (f.line.t <= 0) { sim.lines.splice(sim.lines.indexOf(f.line), 1); f.line = null; } }
      if (f.t > 0.25) { f.state = 'home'; f.docked = false; }
    } else if (f.state === 'fall' || f.state === 'lie') {
      // Dropped: it falls to whatever is under it, and lies there.
      if (f.state === 'fall') {
        f.vy = Math.max(f.vy - 50 * dt, -40);
        f.y += f.vy * dt;
        let floor = a.floorY + 0.4;
        for (const q of sim.arenaObstacles) if (f.s > q.s0 && f.s < q.s1 && f.x > q.x0 && f.x < q.x1 && f.y >= q.y1 - 0.5) floor = Math.max(floor, q.y1 + 0.4);
        if (f.y <= floor) { f.y = floor; f.vy = 0; f.state = 'lie'; sim.events.push({ type: 'finland', s: f.s, x: f.x, y: f.y }); }
      }
    }
  }
  // All back: the rival is free to begin something of its own again.
  if (o.finsOut && free(o).every((f) => f.state === 'home' && f.docked)) {
    o.finsOut = false;
    ace.hold = false;
    o.finT = between(o, CFG.FIN_REST) * sim.pace;
  }
}
