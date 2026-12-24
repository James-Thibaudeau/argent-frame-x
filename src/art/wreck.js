// wreck.js — stage 4's cruiser, for space.js: an enemy cruiser lying along the
// way with its stern to the mech as it comes out of the line, and what is left
// of it once it goes up. The stage's 'cruiser' cue (stage.js) says where it
// lies and when it goes: as the mech passes the cue, our ships' beams find it,
// and it goes up from stern to bow, a section at a time. Its middle, as wide
// as the way and a little more, is blown out. The two sides drift apart and
// roll away from the way, their insides open: decks, bulkheads and rooms, some
// lit, some burning. Fragments tumble off outside the way. What drifts in the
// way is the layout's ('girder', 'hulk', 'debris'): each turns slowly where it
// hangs, inside its box, and none is shown until the ship has gone. It is a
// ship of their fleet, in the fleet's paint and with its guns and engines
// (armour.js, fleet.js); an edge just torn glows, in stretches that fade.
//
// Each section of each side is a mesh of its own, moved as a whole about the
// path's frame at its middle, so that the sides follow the path round its
// bends. Begun past the cue, the ship went long ago; back before it, it is
// whole again.

import * as THREE from 'three';
import { armourMaterial, Armour, PLATE, LAMP, LIT } from './armour.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear: hulls well under 1, lights over it.
const HULL = [0.15, 0.12, 0.13], RIB = [0.2, 0.2, 0.24], HOT = [2.6, 0.8, 0.15];
const FIRE = new THREE.Color(2.6, 0.85, 0.18), HEAT = new THREE.Color(3.2, 1.9, 0.7), SPARK = new THREE.Color(2.2, 1.0, 0.3), FLAME = new THREE.Color(1.5, 0.5, 0.11);
const LANCE = new THREE.Color(0.6, 1.3, 2.6), BURN = new THREE.Color(2.4, 0.5, 0.2), TRACER = new THREE.Color(2.4, 0.8, 0.3);

// What of the layout's is drawn here: what was the cruiser's middle.
export const WRECK_LOOKS = ['girder', 'hulk', 'debris'];

const LANCES = 0.6;          // seconds of our ships' beams on it before it goes
const RIPPLE = 0.13;         // seconds from one section going to the next
const SECTION = 110;         // how long a section of it is, about
// How far each side has gone out from where it was, t seconds after its
// section went; how far it has rolled away from the way, and turned; and
// risen or sunk. Each section of a side goes a little its own way.
const apart = (t) => 10 * (1 - Math.exp(-t / 0.5)) + 230 * (1 - Math.exp(-t / 16));
const rolled = (t) => 0.08 * (1 - Math.exp(-t / 0.8)) + 0.7 * (1 - Math.exp(-t / 22));
const turned = (t) => 1 - Math.exp(-t / 12);
const risen = (t) => 30 * (1 - Math.exp(-t / 20));

export function buildWreck({ scene, stage, tools, Mass, corners, solidMat, glowMat, fleet, ships = [] }) {
  const cue = (stage.cues || []).find((c) => c.type === 'cruiser');
  if (!cue) return null;
  const { P, placeAt, world } = tools;
  const STERN = cue.s, BOW = cue.to, mid = (STERN + BOW) / 2;
  const HW = stage.tubeHW(mid), HH = stage.tubeHH(mid);
  let seed = 4747;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const box = (m, s0, s1, x0, x1, y0, y1, col) => m.box(corners(Math.min(s0, s1), Math.max(s0, s1), Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)), col);
  // A rod from a to b, each [s, x, y], w thick.
  const rod = (m, a, b, w, col) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let u = [-d[1], d[0], 0], n = Math.hypot(...u);
    if (n < 1e-6) { u = [0, 1, 0]; n = 1; }
    u = u.map((q) => (q / n) * w / 2);
    let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    n = Math.hypot(...v); v = v.map((q) => (q / n) * w / 2);
    const c = [];
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const e = i ? b : a, sj = j ? 1 : -1, sk = k ? 1 : -1;
      c.push(P(e[0] + sj * u[0] + sk * v[0], e[1] + sj * u[1] + sk * v[1], e[2] + sj * u[2] + sk * v[2]));
    }
    m.box(c, col);
  };
  const dim = (col, k) => col.map((v) => v * k);
  // What it is made of: their ships' armour (fleet.js), and inside it, rooms:
  // dark, lit by a lamp along the ceiling, or red.
  const { yard } = fleet, C = yard.paints('theirs', 1.1), seedOf = C.hull.seed;
  const look = (col, style, power = 0, cell = 0.5) => ({ col, style, seed: seedOf, cell, power });
  const shell = { ...C.hull, col: dim(C.hull.col, 0.72), cell: 0.2 }, dead = { ...C.ports, power: 0.45 }, torn = { ...C.works, power: 0.5 }, inside = { ...C.works, col: dim(C.works.col, 0.55), power: 0 }, room = look([0.3, 0.2, 0.12], LIT, 1.15), alarm = look([0.42, 0.035, 0.02], LIT, 0.9);
  const lip = look([0.07, 0.06, 0.062], PLATE, 0, 0.3), hot = [1.5, 0.8, 0.4].map((k) => look([1, 0.17, 0.025], LAMP, k)), tube = look([1, 0.78, 0.5], LAMP, 1.5);
  const outer = armourMaterial(), close = armourMaterial({ casts: true });      // the ship; what drifts in the way, which is near enough to throw a shadow
  const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];

  // --- What a tear lays open -----------------------------------------------------------------
  // u runs along the tear, y up it, d into it (under 0: out of it), and put(u, y, d) says where that is.
  // The edge of a deck, or of the skin, along it: broken, reaching out by up to
  // `reach`, t thick, and still hot, for a stretch at a time, where heat(u) says it may be.
  const edge = (H, put, u0, u1, y, t, reach, look, heat, step = reach) => {
    const q = (a, b, c, d, l, from) => H.quad(put(...a), put(...b), put(...c), put(...d), l, put(...from));
    for (let u = u0, r = reach * rnd(), glows = 0, of = 0; u < u1 - 1e-3; glows--) {
      const e = Math.min(u1, u + step * (0.4 + rnd() * rnd() * 3)), n = rnd() < 0.4 ? r : reach * rnd(), m = (u + e) / 2, a = y - t / 2, b = y + t / 2;
      q([u, b, -r], [e, b, -n], [e, b, 0.3], [u, b, 0.3], look, [m, y - 9, 0]); q([u, a, -r], [e, a, -n], [e, a, 0.3], [u, a, 0.3], look, [m, y + 9, 0]);
      q([u, a, -r], [e, a, -n], [e, b, -n], [u, b, -r], glows > 0 ? hot[2 - Math.min(2, of - glows, glows - 1)] : look, [m, y, 9 + reach]);
      if (glows < 1 && rnd() < heat(m)) glows = 1 + (of = 3 + Math.floor(rnd() * 3));
      u = e; r = n;
    }
  };
  // The rooms between decks at the heights ys, up to `deep` into it, each `wide`
  // [least, most]: its walls, floor and ceiling, and what stood in it.
  const rooms = (H, put, u0, u1, ys, deep, wide, lit = 0.24, red = 0) => {
    const q = (a, b, c, d, l, from, uv) => H.quad(put(...a), put(...b), put(...c), put(...d), l, put(...from), uv);
    for (let i = 0; i + 1 < ys.length; i++) for (let u = u0; u < u1 - 1e-3;) {
      let e = u + lerp(wide[0], wide[1], rnd()); if (e > u1 - wide[0] * 0.7) e = u1;
      const a = ys[i], b = ys[i + 1], m = (u + e) / 2, y = (a + b) / 2, h = b - a, D = deep * (0.4 + 0.6 * rnd()), k = rnd(), on = k < lit + red, l = k < lit ? room : on ? alarm : k < 0.62 ? torn : inside;
      // Up a lit wall is how far under its lamp it is; along it, how far to the side.
      const U = (v) => 7 + v - m, uv = (...p) => (on ? p : undefined);
      q([u, a, D], [e, a, D], [e, b, D], [u, b, D], l, [m, y, D + 9], uv([U(u), -h], [U(e), -h], [U(e), -0.4], [U(u), -0.4]));
      for (const [w, o] of [[u, -9], [e, 9]]) q([w, a, 0], [w, a, D], [w, b, D], [w, b, 0], l, [w + o, y, D / 2], uv([U(w), -h], [U(w), -h], [U(w), -0.6], [U(w), -0.6]));
      q([u, a, 0], [e, a, 0], [e, a, D], [u, a, D], l, [m, a - 9, D / 2], uv([U(u), -h], [U(e), -h], [U(e), -h], [U(u), -h]));
      q([u, b, 0], [e, b, 0], [e, b, D], [u, b, D], l, [m, b + 9, D / 2], uv([U(u), -1.5], [U(e), -1.5], [U(e), -1.5], [U(u), -1.5]));
      if (k < lit) q([lerp(u, e, 0.2), b - 0.12, D * 0.55], [lerp(u, e, 0.8), b - 0.12, D * 0.55], [lerp(u, e, 0.8), b - 0.12, D * 0.55 + 0.35], [lerp(u, e, 0.2), b - 0.12, D * 0.55 + 0.35], tube, [m, b + 9, D * 0.55]);
      if (rnd() < 0.5) {
        const w = (e - u) * (0.2 + rnd() * 0.3), v = lerp(u + 0.3, e - w - 0.3, rnd()), f = D * (0.25 + 0.3 * rnd()), T = a + h * (0.25 + 0.45 * rnd()), c = [v + w / 2, (a + T) / 2, D];
        q([v, a, f], [v + w, a, f], [v + w, T, f], [v, T, f], C.gun, c); q([v, T, f], [v + w, T, f], [v + w, T, D], [v, T, D], C.gun, c);
        for (const s of [v, v + w]) q([s, a, f], [s, T, f], [s, T, D], [s, a, D], C.gun, c);
      }
      u = e;
    }
  };

  // --- Its shape -----------------------------------------------------------------------------
  // Cut down its length either side of the way, at XI; its beam at XO. Each
  // side's cross-section, from the cut outward, in three bands, low to high;
  // at its bow (TIP) smaller, the sides narrowing over the last TAPER.
  const XI = HW + 4, XO = XI + 28, TAPER = 170;
  const FULL = [[[XI, -31], [XI + 20, -24], [XI, -12], [XO, -12]], [[XI, -12], [XO, -12], [XI, 8], [XO, 8]], [[XI, 8], [XO, 8], [XI, 20], [XI + 20, 20]]];
  const TIP = [[[XI, -16], [XI + 4, -14], [XI, -8], [XI + 7, -8]], [[XI, -8], [XI + 7, -8], [XI, 4], [XI + 7, 4]], [[XI, 4], [XI + 7, 4], [XI, 12], [XI + 4, 12]]];
  const CORE = [[[-16, -36], [16, -36], [-XI, -31], [XI, -31]], [[-XI, -31], [XI, -31], [-XI, 20], [XI, 20]]];
  const CORE_TIP = [[[-10, -18], [10, -18], [-XI, -16], [XI, -16]], [[-XI, -16], [XI, -16], [-XI, 12], [XI, 12]]];
  const full = (s) => smooth((BOW - s) / TAPER);
  const blend = (a, b, k, sd = 1) => a.map((q, i) => q.map((p, j) => [sd * lerp(b[i][j][0], p[0], k), lerp(b[i][j][1], p[1], k)]));
  // How low and high the hull reaches at the cut.
  const span = (s) => { const k = full(s); return [lerp(-16, -31, k), lerp(12, 20, k)]; };
  const DECKS = [-27, -19.5, -12, -4.5, 3, 10.5, 20], DEEP = 9;    // of its insides, where it is full: a deck's height, and how far in its rooms go

  // --- The middle, which goes: one mesh to a section, there until it goes.
  const N = Math.max(1, Math.round((BOW - STERN) / SECTION)), L = (BOW - STERN) / N;
  const sectionAt = (s) => clamp(Math.floor((s - STERN) / L), 0, N - 1);
  const SLICES = 5, deckGuns = [], burning = [];                  // deckGuns: where its guns are, to fire from while it is whole; burning: its engines' plumes
  // Its engines, each [x, y, r]: three in the middle, two in each side, which are left there dead.
  const ENGINES = [[-XI * 0.62, -10, 8], [0, -10, 8], [XI * 0.62, -10, 8]], OUT = [[XI + 9, -4, 5.4], [XI + 20, 0, 4]], HOUSE = 15;
  const buildCore = (k, a, b) => {
    const H = new Armour(P), mine = (s) => sectionAt(s) === k;
    for (let i = 0; i < SLICES; i++) {
      const s0 = lerp(a, b, i / SLICES), s1 = lerp(a, b, (i + 1) / SLICES), q0 = blend(CORE, CORE_TIP, full(s0)), q1 = blend(CORE, CORE_TIP, full(s1));
      const ends = { back: i ? null : k ? torn : C.hull, front: i < SLICES - 1 ? null : torn };
      H.solid(s0, q0[0], s1, q1[0], C.low, { top: null, ...ends }); H.solid(s0, q0[1], s1, q1[1], C.deck, { side: null, under: null, ...ends });
    }
    // On its deck: tiers of windows up to a tower, two tall fins, and guns fore
    // and aft; under its stern another fin. What is long is cut where the ship is.
    const tier = (s0, s1, w, y0, y1, l) => {
      const e0 = Math.max(a, s0), e1 = Math.min(b, s1); if (e1 <= e0) return;
      for (let i = 0; i < 2; i++) H.solid(lerp(e0, e1, i / 2), rect(-w, w, y0, y1), lerp(e0, e1, (i + 1) / 2), rect(-w, w, y0, y1), l, { top: C.deck, under: null, back: i ? null : l, front: i ? l : null });
    };
    const T = STERN + 300;
    tier(STERN + 130, STERN + 800, XI * 0.72, 20, 27.5, C.ports); tier(STERN + 200, STERN + 620, XI * 0.52, 27.5, 38.5, C.ports);
    if (mine(T)) {
      H.solid(T - 26, rect(-13, 13, 38.5, 60), T + 26, rect(-10, 10, 38.5, 60), C.ports, { under: null, top: C.deck }, [8, -6]);
      H.block(T - 14, T + 14, -15, 15, 60, 65, C.trim); H.block(T - 14.3, T - 14, -13, 13, 61.6, 63.4, C.lamp, { front: null });
      H.solid(T - 6, rect(-0.9, 0.9, 65, 98), T + 4, rect(-0.9, 0.9, 65, 98), C.steel, { under: null }, [4, -4]);
      for (const [y, w] of [[78, 9], [88, 5]]) H.block(T - 3.2, T - 1.8, -w, w, y, y + 0.8, C.steel);
      H.block(T - 1.6, T + 0.4, -1.1, 1.1, 98, 100, C.lamp);
    }
    if (mine(STERN + 70)) for (const sd of [-1, 1]) H.solid(STERN + 14, rect(sd * 17 - 1.2, sd * 17 + 1.2, 19, 66), STERN + 104, rect(sd * 17 - 1.2, sd * 17 + 1.2, 19, 66), C.hull, { under: null }, [-16, -52]);
    if (mine(STERN + 60)) H.solid(STERN + 24, rect(-1.4, 1.4, -72, -35), STERN + 60, rect(-1.4, 1.4, -72, -35), C.low, { top: null }, [-10, 36]);
    for (const [s, z, dir] of [[STERN + 116, 11, -1], [STERN + 178, 9, -1], ...Array.from({ length: 8 }, (_, i) => [STERN + 836 + i * 40, 11, 1])]) if (mine(s) && s < BOW - TAPER) {
      const y = s > STERN + 130 && s < STERN + 800 ? 27.5 : 20;
      yard.turret(H, C, s, 0, y, z, dir); deckGuns.push([s + dir * 1.8 * z, 0, y + 0.45 * z]);
    }
    for (let s = a + 6; s < b - 2; s += 22) if (s < BOW - TAPER) for (const x of [-XI + 1, XI - 1]) H.block(s, s + 1.2, x - 0.5, x + 0.5, 20, 20.8, C.lamp, { under: null });
    const grp = new THREE.Group();
    // Its stern: the engines' housing, standing out of a wall of windows and works; lit until it goes.
    if (k === 0) {
      const W = XI * 0.97;
      H.block(a - HOUSE, a + 1, -W, W, -21, 1, C.hull, { front: null, top: C.deck, under: C.low });
      H.block(a - HOUSE - 0.4, a - HOUSE, -W, W, 1.6, 2.4, C.trim); H.block(a - 0.9, a, -W, W, 5, 16.5, C.ports, { front: null }); H.block(a - 1.4, a, -W, W, -29, -22, C.works, { front: null });
      for (const [x, y, r] of ENGINES) { yard.cone(H, C, a - HOUSE - 2, x, y, r, -1); yard.fire(H, C, a - HOUSE - 2, x, y, r, -1, 150, 'theirs', burning); }
      for (const sd of [-1, 1]) for (const [x, y, r] of OUT) yard.fire(H, C, a - 5, sd * x, y, r, -1, 70, 'theirs', burning);
      grp.add(fleet.flames(burning));
    }
    const mesh = H.mesh(outer); grp.add(mesh);
    scene.add(grp);
    return grp;
  };

  // --- Each side, a section at a time: its hull, and its inside where the
  // middle was cut from it, which faces the way once it has gone.
  const buildSide = (k, sd, a, b) => {
    const H = new Armour(P), X = (x) => sd * x, fires = [], end = Math.min(b, BOW - TAPER);
    // Part of a band of its hull, from v0 to v1 of the way up it.
    const part = (q, v0, v1) => [0, 1].flatMap((i) => [v0, v1].map((v) => [i, v])).sort((m, n) => m[1] - n[1] || m[0] - n[0]).map(([i, v]) => [lerp(q[i][0], q[i + 2][0], v), lerp(q[i][1], q[i + 2][1], v)]);
    for (let i = 0; i < SLICES; i++) {
      const s0 = lerp(a, b, i / SLICES), s1 = lerp(a, b, (i + 1) / SLICES), q0 = blend(FULL, TIP, full(s0), sd), q1 = blend(FULL, TIP, full(s1), sd);
      const ends = { left: null, top: null, under: null, back: i ? null : k ? torn : C.hull, front: i < SLICES - 1 ? null : torn };
      H.solid(s0, q0[0], s1, q1[0], C.low, { ...ends, under: C.low });
      for (const [v0, v1, l] of [[0, 0.3, C.hull], [0.3, 0.38, C.trim], [0.38, 1, C.ports]]) H.solid(s0, part(q0[1], v0, v1), s1, part(q1[1], v0, v1), l, ends);
      H.solid(s0, q0[2], s1, q1[2], C.ports, { ...ends, top: C.deck });
    }
    // Outside: sponsons out of its beam, each with a gun; guns and running lights on its deck.
    for (let s = a + 18; s < end - 20; s += 48) if (rnd() < 0.8) {
      const q = [[X(XO - 1), -9], [X(XO + 5), -7], [X(XO - 1), -1], [X(XO + 5), -1]];
      H.solid(s - 11, q, s + 11, q, C.hull, { left: null, top: C.deck }, [3, -3]); yard.turret(H, C, s, X(XO + 1.5), -1, 5);
    }
    for (let s = a + 10; s < end - 2; s += 26) H.block(s, s + 1.2, X(XI + 19) - 0.5, X(XI + 19) + 0.5, 20, 20.8, C.lamp, { under: null });
    for (let s = a + 34; s < end - 12; s += 52) if (rnd() < 0.7) yard.turret(H, C, s, X(XI + 9), 20, 6.5);
    // Inside: its decks, and the rooms on them. Where one section broke from the next, it is hot.
    const put = (s, y, d) => { const f = full(s), [lo, hi] = span(s); return [s, X(XI + d * lerp(0.35, 1, f)), lerp(lo, hi, (y + 31) / 51)]; };
    const heat = (s) => 0.02 + 0.3 * Math.max(0, 1 - Math.min(s - a, b - s) / 16);
    H.quad(put(a, -31, 0), put(b, -31, 0), put(b, DECKS[0], 0), put(a, DECKS[0], 0), torn, put((a + b) / 2, -29, 9));
    rooms(H, put, a, b, DECKS, DEEP, [7, 24], k % 3 === 1 ? 0.16 : 0.08, 0.03);
    for (const y of DECKS.slice(0, -1)) edge(H, put, a, b, y, 0.6, 2.4, lip, heat, 6);
    edge(H, put, a, b, -30.6, 0.8, 3.5, C.low, heat, 7); edge(H, put, a, b, 19.6, 0.8, 4, C.deck, heat, 7);
    for (let i = 0; i < 9; i++) {                       // pipes and cables left hanging out of it
      const s = lerp(a + 3, b - 3, rnd()), y = DECKS[1 + Math.floor(rnd() * 5)] - 0.3, d = -1 - rnd() * 2, l = 2 + rnd() * 5;
      H.bar(put(s, y, 1), put(s + rnd(), y - 0.4, d), 0.16, C.steel); H.bar(put(s + rnd(), y - 0.4, d), put(s + (rnd() - 0.5) * 3, y - l, d - rnd()), 0.16, C.gun);
    }
    if (k === 0) for (const [x, y, r] of OUT) yard.cone(H, C, a - 5, X(x), y, r, -1);         // its engines, dead once it has gone
    for (let i = 0; i < 3; i++) fires.push({ s: a + 6 + rnd() * (L - 12), y: DECKS[1 + Math.floor(rnd() * 4)] + 1.4, size: 0.8 + rnd() * 0.8 });
    for (const f of fires) { const q = put(f.s, f.y, 1.5); f.x = q[1]; f.y = q[2]; }
    const grp = new THREE.Group();
    grp.matrixAutoUpdate = false; grp.add(H.mesh(outer));
    scene.add(grp);
    return { sd, grp, fires, out: 0.7 + rnd() * 0.6, roll: 0.5 + rnd(), yaw: -0.08 + rnd() * 0.28, up: sd * (0.2 + rnd() * 0.4) - 0.4 + rnd() * 0.8 };
  };

  const sections = [];
  for (let k = 0; k < N; k++) {
    const a = STERN + k * L, b = a + L, F = new THREE.Matrix4();
    placeAt((a + b) / 2, 0, 0, F);
    sections.push({ k, a, b, mid: (a + b) / 2, F, Fi: F.clone().invert(), core: buildCore(k, a, b), sides: [-1, 1].map((sd) => buildSide(k, sd, a, b)), went: false });
  }

  // --- What drifts in the way: the layout's boxes, each a mesh turning about its
  // middle within its box. A chunk with a turret on it holds still.
  const fires = [];              // fires on the chunks, for space.js to burn: { s, x, y, size }
  const pieces = stage.obstacles.filter((o) => WRECK_LOOKS.includes(o.look)).map((o, i) => {
    const m = new Mass(8000 + i), g = new Mass(8500 + i), H = new Armour(P), bare = o.look === 'girder';
    const sc = (o.s0 + o.s1) / 2, xc = (o.x0 + o.x1) / 2, yc = (o.y0 + o.y1) / 2;
    let spin = 0, sway = 0;
    if (o.look === 'girder') {
      // A keel beam: four chords and their webs, about its own long axis
      // narrow enough to roll over and over inside its box; both ends torn, hot.
      const h = 0.85, x0 = o.x0 + 0.3, x1 = o.x1 - 0.3;
      for (const [i2, j2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cs = sc + i2 * h, cy = yc + j2 * h, e0 = x0 + rnd() * 0.8, e1 = x1 - rnd() * 0.8;
        box(m, cs - 0.25, cs + 0.25, e0, e1, cy - 0.25, cy + 0.25, RIB);
        box(g, cs - 0.27, cs + 0.27, e0 - 0.05, e0 + 0.3, cy - 0.27, cy + 0.27, dim(HOT, 0.7));
        box(g, cs - 0.27, cs + 0.27, e1 - 0.3, e1 + 0.05, cy - 0.27, cy + 0.27, dim(HOT, 0.7));
      }
      for (let x = x0 + 1, n = 0; x < x1 - 2.6; x += 2, n++) {
        const xa = n % 2 ? x : x + 2, xb = n % 2 ? x + 2 : x;
        for (const j2 of [-1, 1]) rod(m, [sc - h, xa, yc + j2 * h], [sc + h, xb, yc + j2 * h], 0.22, dim(RIB, 0.8));
        for (const i2 of [-1, 1]) rod(m, [sc + i2 * h, xa, yc - h], [sc + i2 * h, xb, yc + h], 0.22, dim(RIB, 0.8));
      }
      spin = (0.18 + rnd() * 0.25) * (rnd() < 0.5 ? -1 : 1);
    } else if (o.look === 'hulk') {
      // A chunk of the middle: armour round it, the face it shows the mech torn
      // open on its decks and rooms, a fire in one; its edges ragged, and hot
      // here and there.
      const s0 = o.s0 + 1.1, s1 = o.s1 - 0.25, x0 = o.x0 + 0.3, x1 = o.x1 - 0.3, y0 = o.y0 + 0.3, y1 = o.y1 - 0.3;
      const put = (x, y, d) => [s0 + d, x, y], aside = (y, x, d) => [s0 + d, x, y], heat = () => 0.22, deep = Math.min(6, (s1 - s0) * 0.7);
      H.block(s0, s1, x0, x1, y0, y1, shell, { back: null, left: dead, right: dead, front: torn });
      // Plates that stand off it, and their stripe.
      for (const x of [x0, x1]) { const w = x === x0 ? -0.2 : 0.2; for (let s = s0 + 0.6; s < s1 - 2;) { const e = Math.min(s1 - 0.4, s + 2 + rnd() * 4); if (rnd() < 0.6) { const b = lerp(y0, y1, rnd() * 0.5) + 0.3; H.block(s, e - 0.2, Math.min(x, x + w), Math.max(x, x + w), b, Math.min(y1 - 0.3, b + 2 + rnd() * 3), rnd() < 0.25 ? C.trim : shell); } s = e; } }
      for (let x = x0 + 0.5; x < x1 - 2;) { const e = Math.min(x1 - 0.4, x + 2 + rnd() * 4); for (const [y, h] of [[y1, 0.2], [y0 - 0.2, 0.2]]) if (rnd() < 0.55) { const a = s0 + 0.5 + rnd() * 2; H.block(a, Math.min(s1 - 0.3, a + 3 + rnd() * 4), x, e - 0.2, y, y + h, shell); } x = e; }
      const n = Math.max(2, Math.round((y1 - y0) / 3.6)), rows = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? y0 + 0.4 : i === n ? y1 - 0.4 : lerp(y0, y1, i / n) + (rnd() - 0.5) * 0.8));
      rooms(H, put, x0 + 0.4, x1 - 0.4, rows, deep, [3, 6.5]);
      for (const y of rows.slice(1, -1)) edge(H, put, x0 + 0.4, x1 - 0.4, y, 0.26, 0.8, lip, () => 0.03);
      for (const y of [y0 + 0.2, y1 - 0.2]) edge(H, put, x0, x1, y, 0.4, 0.85, shell, heat);
      for (const x of [x0 + 0.2, x1 - 0.2]) edge(H, aside, y0, y1, x, 0.4, 0.85, shell, heat);
      fires.push({ s: s0 + 1.4, x: lerp(x0, x1, 0.2 + rnd() * 0.6), y: rows[Math.floor(rnd() * n)] + 0.7, size: 0.6 + rnd() * 0.4 });
      sway = stage.spawns.some((q) => q.type === 'turret' && q.s >= o.s0 && q.s <= o.s1 && q.x > o.x0 - 1 && q.x < o.x1 + 1 && q.y > o.y0 - 1 && q.y < o.y1 + 1) ? 0 : 1;
    } else {
      // A plate of armour: its face to the mech, ribs behind, two edges torn and hot.
      const x0 = o.x0 + 0.4, x1 = o.x1 - 0.4, y0 = o.y0 + 0.4, y1 = o.y1 - 0.4, s0 = sc - 0.4, s1 = sc + 0.4;
      H.block(s0, s1, x0, x1, y0, y1, shell);
      if (rnd() < 0.5) H.block(s0 - 0.1, s0, x0 + 0.2, x1 - 0.2, y0 + 0.8, y0 + 1.6, C.trim, { front: null });
      H.block(s0 - 0.16, s0, lerp(x0, x1, 0.12 + rnd() * 0.2), lerp(x0, x1, 0.55 + rnd() * 0.3), yc + 0.3, y1 - 0.7, shell, { front: null });
      for (const x of [x0 + 1.2, xc - 0.25, x1 - 1.7]) H.block(s1, s1 + 0.7, x, x + 0.5, y0 + 0.4, y1 - 0.4, C.steel, { back: null });
      edge(H, (u, s, d) => [s, u, y1 - 0.02 - d], x0, x1, sc, 0.8, 0.36, shell, () => 0.3); edge(H, (u, s, d) => [s, x0 + 0.02 + d, u], y0, y1, sc, 0.8, 0.36, shell, () => 0.25);
      sway = 1.6;
    }
    const grp = new THREE.Group();
    grp.matrixAutoUpdate = false; grp.visible = false;
    grp.add(...(bare ? [m.mesh(solidMat), g.mesh(glowMat)] : [H.mesh(close)]));
    scene.add(grp);
    const F = placeAt(sc, xc, yc, new THREE.Matrix4());
    return { o, grp, F, Fi: F.clone().invert(), k: sectionAt(sc), spin, sway, phase: rnd() * 6.28 };
  });

  // --- Fragments flung off outside the way, tumbling, and embers among them.
  const frag = (() => {
    const m = new Mass(7900), cube = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x0, y0, z1], [x1, y0, z0], [x1, y0, z1], [x0, y1, z0], [x0, y1, z1], [x1, y1, z0], [x1, y1, z1]];
    m.box(cube(-0.5, 0.5, -0.12, 0.12, -0.4, 0.4), dim(HULL, 1.3));
    m.box(cube(-0.42, -0.28, 0.12, 0.45, -0.4, 0.4), RIB);
    m.box(cube(0.1, 0.5, -0.12, 0.1, 0.4, 0.75), dim(HULL, 1.1));
    return m.mesh(solidMat).geometry;
  })();
  const FRAGS = 260, EMBERS = 90;
  const chunks = new THREE.InstancedMesh(frag, solidMat, FRAGS), embers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), EMBERS);
  for (const im of [chunks, embers]) { im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); }
  embers.setColorAt(0, new THREE.Color());
  const flung = [];
  for (let i = 0; i < FRAGS + EMBERS; i++) {
    const s = STERN + 10 + rnd() * (BOW - STERN - 60);
    let x, y;
    // From where the middle was, but outside the way: over or under it, or beside it.
    if (rnd() < 0.7) { x = (rnd() * 2 - 1) * XI; y = rnd() < 0.55 ? HH + 3 + rnd() * (19 - HH - 3) : -(HH + 3 + rnd() * (30 - HH - 3)); }
    else { x = (rnd() < 0.5 ? -1 : 1) * (HW + 3 + rnd() * (XI - HW - 3)); y = -28 + rnd() * 44; }
    const r = Math.hypot(x, y), v = 3 + rnd() * 11;
    flung.push({ s, x, y, k: sectionAt(s), vs: -2 + rnd() * 8, vx: (x / r) * v, vy: (y / r) * v, size: i < FRAGS ? 0.7 + rnd() ** 2 * 3.5 : 0.18 + rnd() * 0.3, axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), w: 0.3 + rnd() * 1.6 });
  }

  // --- Our ships' beams on it before it goes: from those of ours about there in the line.
  const near = ships.filter((q) => q.team === 'ours' && Math.abs(q.x) > 100 && q.s > cue.at - 900 && q.s < STERN - 60).sort((a, b) => Math.abs(a.s - cue.at) - Math.abs(b.s - cue.at));
  const FROM = [[cue.at - 300, -200, 70], [cue.at - 150, 240, 30], [cue.at - 500, -60, 180], [cue.at - 50, 320, -50]];
  const AT = [[STERN + 4, -12, -4], [STERN + 70, XI + 6, 20], [STERN + 30, 16, -14], [STERN + 140, -XI - 8, 22]];
  const lanceGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const lanceMat = (k) => new THREE.MeshBasicMaterial({ color: LANCE.clone().multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const lances = AT.map((to, i) => {
    const q = near[i], from = q ? [q.s, q.x, q.y + q.h] : FROM[i];
    const core = new THREE.Mesh(lanceGeo, lanceMat(1)), halo = new THREE.Mesh(lanceGeo, lanceMat(0.25));
    core.visible = halo.visible = false; core.renderOrder = halo.renderOrder = 5;
    scene.add(core, halo);
    return { from, to, core, halo, delay: i * 0.07 };
  });

  // --- Each picture -----------------------------------------------------------------------
  let T0 = null, fx = null;      // T0: when the cue was passed, null while it is whole; fx: the effects, each picture
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), TINT = new THREE.Color();
  const sinceOf = (k, t) => t - (LANCES + k * RIPPLE);
  const blast = (sec) => {
    const first = sec.k === 0;
    for (let i = 0; i < (first ? 4 : 2); i++) fx.explosion(world(sec.a + Math.random() * L, (Math.random() - 0.5) * 2 * XI * 0.8, -24 + Math.random() * 38, V).clone(), null, (first ? 15 : 10) + Math.random() * 8, FIRE);
    fx.flash(world(sec.mid, 0, -4, V), null, first ? 110 : 55, HEAT, first ? 0.45 : 0.3, 1.3);
    fx.sparks(V, null, first ? 40 : 18, SPARK, 70, 0.45, 1.6);
  };
  // Returns how much its going lights everything, now.
  function frame(sim, dt, effects, clock) {
    fx = effects;
    const p = sim.player, arena = sim.mode === 'arena';
    if (p.s < cue.at - 1) T0 = null;
    else if (T0 === null && p.s > cue.at + 40) { T0 = clock - 1000; for (const sec of sections) sec.went = true; }
    const t = T0 === null ? -1 : clock - T0;
    // The beams, and where they strike.
    for (const q of lances) {
      const u = t - q.delay, on = !arena && u >= 0 && u < LANCES + 0.3;
      q.core.visible = q.halo.visible = on;
      if (!on) continue;
      const w = smooth(u / 0.08) * (1 - smooth((u - LANCES) / 0.3));
      world(...q.from, V); world(...q.to, V2);
      for (const [mesh, r] of [[q.core, 1.3], [q.halo, 3.6]]) { mesh.position.copy(V); mesh.lookAt(V2); mesh.scale.set(r * w, r * w, V.distanceTo(V2)); }
      if (dt > 0) { fx.glow(V2, 14 * w, LANCE, 0.7); fx.glow(V, 6 * w, LANCE, 0.5); }
    }
    // The sections: whole, or gone and their sides drifting.
    for (const sec of sections) {
      const u = T0 === null ? -1 : sinceOf(sec.k, t);
      sec.core.visible = u < 0;
      if (u >= 0 && !sec.went) { sec.went = true; if (dt > 0) blast(sec); }
      if (u < 0) sec.went = false;
      for (const q of sec.sides) {
        const v = Math.max(0, u), px = q.sd * (XI + XO) / 2, py = -6;
        M.makeTranslation(q.sd * apart(v) * q.out, risen(v) * q.up, 0)
          .multiply(M2.makeTranslation(px, py, 0)).multiply(M2.makeRotationZ(-q.sd * rolled(v) * q.roll)).multiply(M2.makeRotationY(q.sd * q.yaw * turned(v))).multiply(M2.makeTranslation(-px, -py, 0));
        q.grp.matrix.copy(sec.F).multiply(M).multiply(sec.Fi);
        // Fires inside, where the mech is near enough to see them.
        if (u < 0 || dt <= 0 || arena || Math.abs(sec.mid - p.s) > 700) continue;
        for (const f of q.fires) {
          world(f.s, f.x, f.y, V).applyMatrix4(q.grp.matrix);
          fx.glow(V, 4.5 * f.size, FLAME, 0.4 * (0.8 + 0.2 * Math.sin(clock * 15 + f.s)));
          if (Math.random() < dt * 8) fx.spawn({ p: V, v: V2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4), size: f.size * (0.8 + Math.random() * 0.6), grow: -0.5, color: FLAME, gain: 0.8, life: 0.7, fade: 1.2 });
        }
        if (Math.random() < dt * 1.5) fx.sparks(world(sec.a + Math.random() * L, q.sd * (XI - 2), -20 + Math.random() * 34, V).applyMatrix4(q.grp.matrix), null, 10, SPARK, 14, 0.2, 0.9);
      }
    }
    // While whole: its engines lit, and its guns firing back down the line.
    if (T0 === null && !arena && dt > 0 && STERN - p.s < 2600) {
      for (const [x, y, r] of ENGINES) fx.glow(world(STERN - HOUSE - 8, x, y, V), 2.2 * r, BURN, 0.22);
      if (Math.random() < dt * 4 && deckGuns.length) {
        const g = deckGuns[Math.floor(Math.random() * deckGuns.length)];
        world(...g, V);
        world(g[0] - 300 - Math.random() * 400, g[1] + (Math.random() - 0.5) * 500, g[2] + 40 + Math.random() * 200, V2);
        fx.flash(V, null, 3, TRACER, 0.15, 1.2);
        fx.spawn({ p: V, v: V2.sub(V).normalize().multiplyScalar(320), size: 0.4, color: TRACER, life: 1.4, kind: fx.STREAK, stretch: 0.03 });
      }
    }
    // What drifts in the way, once the ship has gone: near enough to see, turning.
    for (const q of pieces) {
      const d = q.o.s0 - p.s, show = !arena && T0 !== null && sinceOf(q.k, t) >= 0 && d > -60 && d < 1600;
      q.grp.visible = show;
      if (!show) continue;
      const a = clock + q.phase;
      M.makeRotationX(q.spin ? a * q.spin : 0.09 * q.sway * Math.sin(a * 0.3)).multiply(M2.makeRotationZ(0.06 * q.sway * Math.sin(a * 0.23 + 1.3)));
      q.grp.matrix.copy(q.F).multiply(M).multiply(q.Fi);
    }
    // The fragments.
    let n = 0, e = 0;
    if (T0 !== null && !arena) {
      for (let i = 0; i < flung.length; i++) {
        const f = flung[i], u = sinceOf(f.k, t), hot = i >= FRAGS;
        if (u < 0 || u > (hot ? 9 : 70) || f.s < p.s - 200 || f.s > p.s + 1700) continue;
        world(f.s + f.vs * u, f.x + f.vx * u, f.y + f.vy * u, V);
        Q.setFromAxisAngle(f.axis, f.w * u);
        M.compose(V, Q, S.setScalar(f.size));
        if (hot) { embers.setMatrixAt(e, M); embers.setColorAt(e, TINT.setRGB(...HOT).multiplyScalar(0.9 * (1 - u / 9))); e++; }
        else chunks.setMatrixAt(n++, M);
      }
    }
    chunks.count = n; embers.count = e;
    chunks.instanceMatrix.needsUpdate = embers.instanceMatrix.needsUpdate = true;
    if (embers.instanceColor) embers.instanceColor.needsUpdate = true;
    // The light of its going: the stern's blast, then less as the rest go.
    const g0 = sinceOf(0, t);
    return T0 !== null && g0 >= 0 && g0 < 4 ? Math.exp(-g0 * 1.6) : 0;
  }

  // The cue passed: its clock starts now (the picture's clock).
  function consume(e, clock) { if (e.type === 'cruiser') { T0 = clock; for (const sec of sections) sec.went = false; } }
  // Is s along where the ship lies, whole or not? Scenery that flies round the way keeps out of it.
  const there = (s) => s > STERN - 20 && s < BOW + 10;
  return { frame, consume, there, fires };
}
