// trail.js — the light the mech's thrusters leave in the air: a long ribbon
// from each nozzle, white hot where it leaves and blue behind, drawn out by how
// fast the mech goes, longer and wider in a boost, and a burst of it on a dash.
// Its middle is also where the air behind the mech wavers (heat(), for post.js).
//
// What a nozzle blew out is kept as a short row of points in path coordinates.
// On the path they are carried along with the mech for most of its speed, as
// the lasers' trails are, so that a turn is seen as a curve in the ribbon and
// the ribbon ends before it gets to the camera. In an arena they stay where
// they were left, and beside a car that is held level they go by with the air.
// The ribbon is drawn as a curve through them, not from one to the next: at
// speed there is hardly one to the metre, and a turn would be all corners.

import * as THREE from 'three';
import { PAL } from './materials.js';

const CARRY = 0.74;           // of the mech's speed along the path, kept by what it blew out
const LIFE = [0.36, 0.44];    // seconds the light lasts, flying and in a boost
const LOOSE = [0.24, 0.3];    // ...in an arena, where it is not carried along
const BLOW = 11, DRAG = 9;    // how fast it leaves the nozzle, and how soon it has stopped
const EASY = 26;              // how soon a corner in it is rounded off
const FINE = 3;               // places it is drawn at for each point there is
const STEP = 1 / 90;          // at least this long between two points, however fast the pictures come
const BODY = new THREE.Color(0.07, 0.5, 0.95), HOT = new THREE.Color(1.0, 2.2, 2.6);
const COVER = 0.5;
export const HEAT = 5;         // points the wavering air is told by

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// spot(s, x, y, out): a place on the path, in the world.
export function createTrail(fx, mech, spot) {
  const lanes = mech.nozzles.filter((n) => n.trail).map((n) => ({ n, pts: [], since: 0 }));
  const inv = new THREE.Matrix4(), P = new THREE.Vector3(), D = new THREE.Vector3(), V = new THREE.Vector3();
  let boost = 0, burst = 0, thrown = false, was = null, seed = 7;
  // Chance of its own: what a dash throws off does not move anyone else's.
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // Where the air behind it wavers: along the middle of the two at its back,
  // from the nozzles on. x, y, z in the world, and w how strongly.
  const heat = Array.from({ length: HEAT }, () => new THREE.Vector4());

  // The curve through a nozzle's points, newest first, into `line`: how many
  // places it has. (A quadratic B-spline, which starts and ends on its ends.)
  const line = [], KEYS = ['s', 'x', 'y', 'k', 'age'];
  function curve(pts) {
    const n = pts.length, m = n < 2 ? 0 : (n - 1) * FINE + 1;
    for (let j = 0; j < m; j++) {
      const o = line[j] || (line[j] = {}), t = j / FINE, i = Math.round(t), f = t - i;
      const b = pts[n - 1 - i], a = pts[n - i], c = pts[n - 2 - i], u = 0.5 * (0.5 - f) ** 2, v = 0.5 * (0.5 + f) ** 2;
      for (const k of KEYS) o[k] = b[k] + ((a ? a[k] : 2 * b[k] - c[k]) - b[k]) * u + ((c ? c[k] : 2 * b[k] - a[k]) - b[k]) * v;
    }
    return m;
  }

  // The mech has just dashed: a burst, thrown the other way from where it goes.
  function dash() { burst = 1; thrown = true; }

  // o: { dt, on (whether the thrusters burn), at: [s, x, y] of the mech as drawn,
  //      loose (in an arena, or free beside a car), wind (m/s that the air goes
  //      by at, where the mech keeps its place beside a car), thrust,
  //      boosting, vel (how it moves about, in the world) and carry (how the
  //      path goes by, or null), both for the burst, eye (the camera's place) }
  function frame(o) {
    const { dt, on, at, eye } = o;
    boost += ((o.boosting ? 1 : 0) - boost) * (1 - Math.exp(-(o.boosting ? 14 : 5) * dt));
    burst = Math.max(0, burst - dt / 0.3);
    const life = o.loose ? LOOSE : LIFE, hangs = life[0] + (life[1] - life[0]) * boost, slow = Math.exp(-DRAG * dt);
    // Carried by as far as the mech has really gone, which is nowhere behind the title.
    const gone = was === null || o.loose ? 0 : at[0] - was, by = o.loose ? -o.wind * (1 - CARRY) * dt : Math.abs(gone) > 4 + 260 * dt ? 0 : gone * CARRY, round = 0.5 * (1 - Math.exp(-EASY * dt));
    was = at[0];
    inv.copy(mech.root.matrix).invert();
    for (const l of lanes) {
      for (const q of l.pts) {
        q.age += dt; q.s += by + q.vs * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        q.vs *= slow; q.vx *= slow; q.vy *= slow;
      }
      for (let i = l.pts.length - 2; i > 0; i--) {
        const a = l.pts[i - 1], q = l.pts[i], b = l.pts[i + 1];
        q.s += ((a.s + b.s) / 2 - q.s) * round; q.x += ((a.x + b.x) / 2 - q.x) * round; q.y += ((a.y + b.y) / 2 - q.y) * round;
      }
      if (on && dt > 0) {
        l.n.at(P, D);
        P.applyMatrix4(inv); D.transformDirection(inv);
        const s = at[0] - P.z, x = at[1] + P.x, y = at[2] + P.y, last = l.pts[l.pts.length - 1];
        // Put somewhere else (a cut, a new run): nothing is drawn from there to here.
        if (last && Math.hypot(last.s - s, last.x - x, last.y - y) > 4 + 260 * dt) l.pts.length = 0;
        l.since += dt;
        const q = l.pts.length > 1 && l.since < STEP ? l.pts.pop() : {};
        if (l.since >= STEP) l.since = 0;
        q.s = s; q.x = x; q.y = y; q.age = 0;
        q.vs = -D.z * BLOW; q.vx = D.x * BLOW; q.vy = D.y * BLOW;
        q.k = clamp(0.55 + 0.35 * o.thrust, 0, 1) * (1 + 0.5 * boost + 0.7 * burst);
        l.pts.push(q);
        if (thrown) {
          l.n.at(P, D);
          for (let i = 0; i < 5; i++) {
            V.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(9).addScaledVector(o.vel, 0.25 - 0.35 * rand()).addScaledVector(D, 6);
            if (o.carry) V.add(o.carry);
            fx.spawn({ p: P, v: V, size: 0.045, color: PAL.cyan, gain: 1.6, life: 0.12 + 0.16 * rand(), kind: fx.STREAK, drag: 6, stretch: 0.022, fade: 1.2 });
          }
        }
      }
      while (l.pts.length && l.pts[0].age > hangs) l.pts.shift();
      const n = l.pts.length;
      if (!n) continue;
      const m = curve(l.pts);
      // What comes close by the camera is let go, not swept across the picture.
      const put = (i, out) => { const q = line[i]; spot(q.s, q.x, q.y, out); return Math.sqrt(q.k * smooth(1.5, 6, out.distanceTo(eye))) * (1 - q.age / hangs); };
      // Narrow at the nozzle, at its widest a little way behind it, and down to a point.
      const shape = (i) => { const a = line[i].age / hangs; return (0.45 + 0.55 * smooth(0, 0.16, a)) * (1 - 0.85 * a) * (1 + 0.45 * (line[i].k - 1)); };
      fx.ribbon(m, put, l.n.trail * (1 + 0.5 * boost), BODY, eye, shape, COVER);
      // The core: the same, thinner, and gone sooner.
      const core = (i, out) => put(i, out) * clamp(1 - line[i].age / (hangs * 0.5), 0, 1);
      let c = 0;
      while (c < m && line[c].age < hangs * 0.5) c++;
      fx.ribbon(Math.min(m, c + 1), core, l.n.trail * 0.42, HOT, eye, shape, 0);
      if (on) { l.n.at(P, D); fx.glow(P, l.n.trail * (1.7 + 0.9 * boost + 1.6 * burst), HOT, 0.22 + 0.18 * boost + 0.3 * burst); }
    }
    thrown = false;
    const [a, b] = lanes.filter((l) => l.n.trail > 0.15).map((l) => l.pts), n = Math.min(a.length, b.length);
    for (let i = 0; i < HEAT; i++) {
      const h = heat[i];
      if (n < 2 || !on) { h.w = 0; continue; }
      const k = (i / (HEAT - 1)) * (n - 1), j = Math.floor(k), u = k - j;
      const mid = (key) => { const v = (q, d) => { const e = q[Math.max(0, q.length - 1 - d)]; return e[key]; }; return ((v(a, j) + v(b, j)) * (1 - u) + (v(a, j + 1) + v(b, j + 1)) * u) / 2; };
      spot(mid('s'), mid('x'), mid('y'), P);
      h.set(P.x, P.y, P.z, clamp(mid('k'), 0, 1.6) * (1 - 0.6 * i / (HEAT - 1)));
    }
  }

  function clear() { for (const l of lanes) l.pts.length = 0; boost = burst = 0; was = null; }
  return { frame, dash, clear, heat };
}
