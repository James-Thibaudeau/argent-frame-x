// city.js — the streets of Veyra, at night, in the rain: what stage 3's path runs
// through. Over its roofs first, with towers standing up out of them and the
// streets glowing down between; then down into an avenue between the towers,
// with skybridges across it and a raised rail line down the middle; under the
// centre by a road tunnel lit by strip lights; out into the street the mech
// runs through the blackout; and the boulevard to the plaza, under
// searchlights. The practice street (PATHS in src/stage.js) is the same
// things, fewer. world.js calls buildCity for a stage whose `look` is 'city'.
// The fronts, the paving and the rain are the plaza's (plaza.js), which is what
// it leads to; the towers and their windows are towers.js.
//
// Every light here belongs to the city and can go out, block by block, by
// distance along the path, as the coast's sunset does: before a section on foot
// a wave comes up the street towards the mech and puts out whatever it passes;
// at the end of it the lights come on again ahead. `cut` says which are on, and
// the shaders are given the same three numbers: those short of `ring` are, and
// those from `from` as far as `to`.
//
// The wreckage is not on the city's grid. Each piece burns, and has a hot edge
// where the mech is to get past it: along the top of what is jumped, along the
// underside of what is slid under, and up the side of what is run round.
//
// Everything is placed in path coordinates. The street is the city's ground:
// stage.above says how far over it the tube's floor is, which over the roofs is
// a long way. Where the mech runs, the street's surface is a little above the
// tube's floor, where its soles are. It is all built in stretches along the
// path, and only those near the mech are drawn.

import * as THREE from 'three';

import { bladePose } from '../blade.js';
import { FRONT, TALL, NOISE, seeded, canvas, paintFronts, paintPaving, paintStone, makeRain } from './plaza.js';
import { FINE, RAY_HEAD, RAY_VERT, ROOMS, glazed, frontRooms, frontTables, tellFine } from './rooms.js';
import { HUNG, RINGS, makeSplashes, signTable } from './puddles.js';
import { makeSteam } from './steam.js';
import { Cables, Cloth, ENEMY, PLAIN, STRIPES, cableMaterial, clothMaterial } from './cloth.js';
import { Towers, windowMaterial, PUNCHED, GLASS, FLATS, BANDS } from './towers.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Colours, linear: stone and metal well under 1, lights over it.
const STONE = [0.2, 0.2, 0.22], DARK = [0.07, 0.075, 0.09], STEEL = [0.2, 0.21, 0.24], COPING = [0.3, 0.3, 0.32], PAINT = [0.5, 0.5, 0.47];
const CHAR = [0.06, 0.058, 0.06], SOOT = [0.11, 0.105, 0.105], RUST = [0.15, 0.085, 0.06];
const ROOF = [0.085, 0.085, 0.095], TILE = [0.3, 0.31, 0.3], CONCRETE = [0.22, 0.22, 0.215], HAZARD = [0.5, 0.38, 0.06];
const GLASSY = [[0.06, 0.07, 0.09], [0.09, 0.09, 0.1], [0.05, 0.06, 0.075], [0.11, 0.1, 0.095]];
const SODIUM = [2.3, 1.35, 0.6], COOL = [0.5, 1.2, 1.45], HOT = [2.7, 0.92, 0.2], STRIP = [1.5, 1.6, 1.5], AMBER = [2.2, 1.1, 0.25], RED = [2.4, 0.25, 0.12], EXIT = [0.3, 1.6, 0.6];
const SIGNS = [[0.25, 1.1, 1.3], [1.5, 0.3, 0.7], [1.6, 0.9, 0.2], [0.35, 1.4, 0.7], [1.0, 0.55, 1.5]];

const LIFT = 0.08;            // how far the street's surface is above the tube's floor
const PAVEMENT = 4.5;         // how wide the pavement is, beyond the tube's wall
const ROUND = Math.PI * FRONT;       // how far the fronts' picture goes before it comes round again
const WAVE = [230, 1000];     // the wave starts when the mech is this far short of the dark, and from this far beyond its edge
const STRETCH = 400;          // how long a stretch of it is that is drawn or not as one
const SEEN = [-300, 1300];    // which of them are drawn: from this far behind the mech to this far ahead

// The light of each kind of place, while the city is lit. Through the blackout
// it goes to DARK_LIGHT.
const LIGHT = {
  roofs: { fog: [0.048, 0.046, 0.068], low: [0.2, 0.13, 0.14], near: 90, far: 950, hemi: 1.3, key: 1.1, rim: 1.25, fill: 0.14, env: 0.62 },
  avenue: { fog: [0.031, 0.037, 0.055], low: [0.15, 0.115, 0.135], near: 50, far: 560, hemi: 1.25, key: 1.15, rim: 1.3, fill: 0.14, env: 0.62 },
  underpass: { fog: [0.013, 0.015, 0.02], low: [0.05, 0.05, 0.06], near: 30, far: 330, hemi: 0.85, key: 0.7, rim: 0.6, fill: 0.1, env: 0.42 },
  street: { fog: [0.031, 0.037, 0.055], low: [0.15, 0.115, 0.135], near: 50, far: 560, hemi: 1.25, key: 1.15, rim: 1.3, fill: 0.14, env: 0.62 },
  boulevard: { fog: [0.036, 0.04, 0.06], low: [0.17, 0.125, 0.145], near: 60, far: 700, hemi: 1.25, key: 1.15, rim: 1.3, fill: 0.14, env: 0.62 },
};
const DARK_LIGHT = { fog: [0.009, 0.011, 0.018], low: [0.022, 0.026, 0.042], near: 50, far: 430, hemi: 1.3, key: 0.95, rim: 0.08, fill: 0.03, env: 0.3 };

// ctx: from world.js.
export function buildCity({ scene, stage, renderer, lights, tools, Mass, floorY, roofY, wallX }) {
  const { P, placeAt, world } = tools, A = stage.arena, S0 = -80, S1 = A.entryS, DS = 12;
  const END = A.look === 'plaza' ? S1 - 250 : S1;       // where the plaza's own street takes over
  const above = stage.above || (() => 0);
  const ground = (s) => floorY(s) - above(s), street = (s) => ground(s) + LIFT, front = (s) => wallX(s) + PAVEMENT;
  const roofed = (s) => stage.sectionValue(s, 'roof') > 0.5;
  const lookOf = (q) => q.look || (q.kind === 'tunnel' ? 'underpass' : 'street');
  const lookAt = (s) => lookOf(stage.sections[stage.sectionIndex(s)]);
  const rnd = seeded(5150), also = seeded(5151);        // also: for what must not change where the rest stands
  const group = new THREE.Group();
  scene.add(group);

  // The path as the kinds of place it runs through: over the roofs, in a
  // tunnel, or down a street between fronts. Each is [from, to].
  const spans = { roofs: [], tunnel: [], street: [] };
  stage.sections.forEach((q, i) => {
    const kind = q.kind === 'tunnel' ? 'tunnel' : lookOf(q) === 'roofs' ? 'roofs' : 'street', list = spans[kind];
    const a = i ? q.from : S0, b = stage.sections[i + 1] ? stage.sections[i + 1].from : S1;
    if (list.length && list.at(-1)[1] === a) list.at(-1)[1] = b; else list.push([a, b]);
  });
  const R0 = spans.roofs.length ? spans.roofs.at(-1)[1] : S0;      // where the street begins, under the path
  const underRoofs = (s) => s < R0;

  // The sections on foot: where the lights go out, and where they come back.
  const runs = stage.sections.map((q, i) => (q.foot ? [q.from, stage.sections[i + 1] ? stage.sections[i + 1].from : S1] : null)).filter(Boolean);
  const cut = { ring: 1e6, from: 1e6, to: 1e6 };
  function cutAt(s) {
    cut.ring = 1e6; cut.from = cut.to = 1e6;
    for (const [a, b] of runs) {
      if (s < a - WAVE[0]) return cut;
      cut.ring = s < a ? lerp(a + WAVE[1], a, (s - (a - WAVE[0])) / WAVE[0]) : a - (s - a) * 5;
      // Back on from a little before the end of it, running ahead of the mech.
      cut.from = b - 70; cut.to = s > b - 40 ? cut.from + (s - (b - 40)) * 7 : -1e6;
      if (s < b + 500) return cut;
      cut.ring = 1e6;
    }
    return cut;
  }
  const on = (s) => (s < cut.ring || (s > cut.from && s < cut.to) ? 1 : 0);
  // The tunnel's strip lights fail as it nears its end: from where, to where they are all failing.
  const long = spans.tunnel.find(([a, b]) => b - a > 500), flicker = long ? [long[1] - 330, long[1] - 80] : [1e6, 1e6];

  const shared = { uGrid: { value: 1 }, uTime: { value: 0 }, uStep: { value: 0 }, uEye: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector3() }, uFlick: { value: new THREE.Vector2(...flicker) } };
  // Whether the block at s on this side of the street has its lights, and how it
  // flickers as they go.
  const LIT = `uniform vec3 uCut;
    float ctLit(float s, float side) {
      float cell = floor(s / 31.0 + side * 0.5), mid = (cell + 0.5 - side * 0.5) * 31.0 + (pzHash(vec2(cell, side + 2.0)) - 0.5) * 24.0;
      return min(1.0, step(mid, uCut.x) + step(uCut.y, mid) * step(mid, uCut.z));
    }`;
  // Whether what hangs at s has: signs, lamps, and the light they throw.
  const ON = 'float ctOn(float s) { return min(1.0, step(s, uCut.x) + step(uCut.y, s) * step(s, uCut.z)); }';
  const texture = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // --- Heaps, a set for each stretch of the path -----------------------------------
  // What is on the right has its own, for the side-on camera stands behind it.
  const chunks = [];
  const sides = (make) => ({ [-1]: make(), 0: make(), 1: make() });
  const at = (s) => {
    const k = Math.max(0, Math.floor((s - S0) / STRETCH));
    return chunks[k] || (chunks[k] = {
      k, stone: sides(() => new Mass(50 + k)), tar: sides(() => new Mass(58 + k)), glow: sides(() => new Mass(53 + k)), towers: sides(() => new Towers()),
      cloth: sides(() => new Cloth()), cables: sides(() => new Cables()),
      beacons: new Mass(), wreck: new Mass(56), hot: new Mass(57),
      walls: { pos: [], uv: [], nor: [], at: [], along: [], index: [] }, road: { pos: [], uv: [], nor: [], at: [], index: [] },
      pool: { pos: [], col: [], at: [] }, embers: { pos: [], col: [], at: [] },
    });
  };
  const stoneAt = (s, side = 0) => at(s).stone[side];
  const corners = (s0, s1, x0, x1, y0, y1) => [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];
  const block = (heap, s0, s1, x0, x1, y0, y1, col) => heap.box(corners(s0, s1, Math.min(x0, x1), Math.max(x0, x1), y0, y1), col);
  const stone = (side, s0, s1, x0, x1, y0, y1, col) => block(stoneAt(s0, side), s0, s1, x0, x1, y0, y1, col);
  // A lamp on the grid. Its uv is free, and says where on the grid it is.
  const lamp = (side, s0, s1, x0, x1, y0, y1, col) => {
    const heap = at(s0).glow[side], from = heap.uv.length;
    block(heap, s0, s1, x0, x1, y0, y1, col);
    for (let i = from; i < heap.uv.length; i += 2) { heap.uv[i] = (s0 + s1) / 2; heap.uv[i + 1] = side; }
  };
  // A red lamp at the top of something tall, that blinks. Its uv: its place on the grid, and when it blinks.
  const beacon = (s, x, y) => {
    const heap = at(s).beacons, from = heap.uv.length, phase = rnd();
    block(heap, s - 0.35, s + 0.35, x - 0.35, x + 0.35, y, y + 0.7, RED);
    for (let i = from; i < heap.uv.length; i += 2) { heap.uv[i] = s; heap.uv[i + 1] = phase; }
  };
  const tower = (side, s0, s1, x0, x1, y0, y1, col, style, top) => at(s0).towers[side].block(P, s0, s1, Math.min(x0, x1), Math.max(x0, x1), y0, y1, ground(s0), col, style, Math.floor(rnd() * 900), [(s0 + s1) / 2, Math.sign(x0 + x1)], top);
  // A box lying any way: its middle, its size, and its turn about each axis in order.
  const E = new THREE.Euler(), V = new THREE.Vector3();
  const piece = (heap, [ms, mx, my], [ls, lx, ly], [roll, yaw, pitch], col) => {
    const pts = [];
    E.set(pitch, yaw, roll);
    for (const y of [-1, 1]) for (const x of [-1, 1]) for (const s of [-1, 1]) { V.set(x * lx / 2, y * ly / 2, -s * ls / 2).applyEuler(E); pts.push(P(ms - V.z, mx + V.x, my + V.y)); }
    heap.box(pts, col);
  };
  // A disc of light lying on the street, as a lamp's pool, or a fire's.
  const disc = (to, s, x, R, col, y = street(s) + 0.05) => {
    const n = 24;
    for (let k = 0; k < n; k++) {
      const b0 = k / n * TAU, b1 = (k + 1) / n * TAU;
      for (const [r0, r1, l0, l1] of [[0, 0.35, 1, 0.45], [0.35, 1, 0.45, 0]]) {
        for (const [r, b, l] of [[r0, b0, l0], [r0, b1, l0], [r1, b1, l1], [r0, b0, l0], [r1, b1, l1], [r1, b0, l1]]) {
          const q = s + R * r * Math.sin(b);
          to.pos.push(...P(q, x + R * r * Math.cos(b), y)); to.col.push(col[0] * l, col[1] * l, col[2] * l); to.at.push(s, Math.sign(x));
        }
      }
    }
  };
  // A sheet of light lying flat, brightest in the middle: the glow of a street seen from above.
  const sheet = (s0, s1, x0, x1, y, col) => {
    const to = at(s0).pool, ms = (s0 + s1) / 2, mx = (x0 + x1) / 2;
    const ring = [[s0, x0, 0], [s1, x0, 0], [s1, x1, 0], [s0, x1, 0]];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      for (const [s, x, l] of [[ms, mx, 1], a, b]) { to.pos.push(...P(s, x, y)); to.col.push(col[0] * l, col[1] * l, col[2] * l); to.at.push(ms, Math.sign(mx)); }
    }
  };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const style = () => pick([PUNCHED, PUNCHED, GLASS, FLATS, BANDS]);

  // --- The fronts: one long picture down each side, the same way up and the same
  // size as round the plaza, so that the wet street can look up in it.
  const uOf = (s, side) => (side > 0 ? 0.37 - s / ROUND : s / ROUND + 0.02);
  const N0 = [0, 0, 0], signs = [], awnings = [], vents = { [-1]: [], 1: [] };
  for (const [a, b] of spans.street) {
    const last = Math.min(b, END);
    for (const side of [-1, 1]) {
      for (let s = a; s < last; s += DS) {
        const walls = at(s).walls;
        const n = Math.min(last, s + DS), x0 = side * front(s), x1 = side * front(n), y0 = street(s), y1 = street(n), k = walls.pos.length / 3;
        const pa = P(s, x0, y0), pb = P(n, x1, y1), pc = P(n, x1, y1 + TALL), pd = P(s, x0, y0 + TALL), q = P(s, 0, y0), r = P(s, -side, y0);
        for (let i = 0; i < 3; i++) N0[i] = r[i] - q[i];
        const long = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]) * -side, along = pa.map((v, i) => (pb[i] - v) / long);     // the way the picture goes
        for (const [pt, u, v, w] of [[pa, uOf(s, side), 0, s], [pb, uOf(n, side), 0, n], [pc, uOf(n, side), 1, n], [pd, uOf(s, side), 1, s]]) { walls.pos.push(...pt); walls.uv.push(u, v); walls.nor.push(...N0); walls.at.push(w, side); walls.along.push(...along); }
        walls.index.push(...(side < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
        // A ledge over the shops, another high up.
        const heap = stoneAt(s, side);
        const bar = (out, h0, h1) => heap.box([P(s, x0 - side * out, y0 + h0), P(n, x1 - side * out, y1 + h0), P(s, x0 + side, y0 + h0), P(n, x1 + side, y1 + h0), P(s, x0 - side * out, y0 + h1), P(n, x1 - side * out, y1 + h1), P(s, x0 + side, y0 + h1), P(n, x1 + side, y1 + h1)], STONE);
        bar(1.1, 8.3, 9.1); bar(0.6, 44, 44.7);
      }
      // Where one building ends and the next begins, a pier; signs hung out over
      // the pavement; now and then an awning, or a roof over the door.
      for (let s = a + 14; s < last - 10; s += 34 + rnd() * 16) {
        const x = side * front(s), y = street(s);
        stone(side, s - 0.6, s + 0.6, x - side * 1, x + side, y, y + TALL, [0.17 + 0.05 * rnd(), 0.17, 0.18]);
        if (rnd() < 0.8) {
          const where = s + 8 + rnd() * 18, h = 7 + rnd() * 9, b0 = y + 12 + rnd() * 12, col = pick(SIGNS);
          stone(side, where - 0.35, where + 0.35, x, x - side * 3.4, b0, b0 + h, DARK);
          for (let j = 0; j < Math.floor(h / 2.6); j++) lamp(side, where - 0.42, where + 0.42, x - side * 0.6, x - side * 3, b0 + 0.6 + j * 2.6, b0 + 2.5 + j * 2.6, col.map((v) => v * (0.35 + 0.4 * rnd())));
          signs.push({ s: where, side, y0: b0 - y, y1: b0 + h - y, col: col.map((v) => v * 0.55) });
          disc(at(where).pool, where, x - side * 2.4, 10, col.map((v) => v * 0.075));      // and what it throws on the pavement under it
        }
        if (rnd() < 0.5) { const where = s + 6 + rnd() * 16; awnings.push([where, side]); stone(side, where - 4, where + 4, x, x - side * 2.6, y + 5.6, y + 5.9, STEEL); lamp(side, where - 3.9, where + 3.9, x - side * 2.6, x - side * 2.66, y + 5.6, y + 5.85, COOL); }
      }
      // Grates in the pavement, with steam coming up out of them, in the light of
      // the shops and of whichever sign is near.
      for (let s = a + 26 + also() * 20; s < last - 16; s += 38 + also() * 46) {
        if (awnings.some(([w, of]) => of === side && Math.abs(w - s) < 6.5)) continue;
        const x = side * (wallX(s) + 2.1), y = street(s), near = signs.find((q) => q.side === side && Math.abs(q.s - s) < 16);
        stone(side, s - 1.5, s + 1.5, x - 0.75, x + 0.75, y, y + 0.05, DARK);
        for (let k = -6; k <= 6; k++) stone(side, s + k * 0.22 - 0.05, s + k * 0.22 + 0.05, x - 0.65, x + 0.65, y + 0.05, y + 0.1, STEEL);
        vents[side].push({ at: P(s, x, y), on: [s, side], col: near ? near.col.map((v, i) => 0.14 * v + [0.075, 0.068, 0.058][i]) : [0.13, 0.12, 0.105] });
      }
      // Over the fronts, the towers behind them: taller and closer together in
      // the avenue, and in their windows the city's light.
      for (let s = a + 4; s < last - 20; s += 24 + rnd() * 38) {
        const avenue = lookAt(s) === 'avenue', len = 18 + rnd() * 30, x0 = side * (front(s) + 2 + rnd() * 6), x1 = x0 + side * (14 + rnd() * 22);
        const y0 = ground(s) + TALL - 6, y1 = ground(s) + TALL + (avenue ? 40 + rnd() * 150 : 10 + rnd() * 70);
        tower(side, s, Math.min(s + len, last), x0, x1, y0, y1, pick(GLASSY), style(), ROOF);
        if (y1 - ground(s) > 170) { const m = s + len / 2, mx = (x0 + x1) / 2; beacon(m, mx, y1); if (rnd() < 0.5) lamp(side, s - 0.1, s + len + 0.1, x0, x1, y1 - 2.2, y1 - 1.6, pick(SIGNS).map((v) => v * 0.6)); }
      }
    }
    // Where the street comes out from between the roofs, the end walls of the
    // first buildings either side, which are towers.
    if (a > S0 + 1 && underRoofs(a - 1)) for (const side of [-1, 1]) tower(side, a - 46, a + 4, side * front(a + 4), side * (front(a + 4) + 46), ground(a), ground(a) + TALL + 60 + rnd() * 50, pick(GLASSY), GLASS, ROOF);
  }

  // --- The street itself. Its shader is below; `at` is where on it a corner is,
  // and whether the fronts are there to be seen in it.
  {
    const RX = [-1, -0.5, 0, 0.5, 1], rows = [];
    for (let s = R0; s <= S1 + 1e-6; s += DS) rows.push(s);
    const fronts = (s) => (!roofed(s) && s < END ? 1 : 0);
    for (let i = 0; i < rows.length - 1; i++) {
      const road = at(rows[i]).road;
      const base = road.pos.length / 3;
      for (const s of [rows[i], rows[i + 1]]) {
        const w = roofed(s) ? wallX(s) : front(s), y = street(s), c = P(s, 0, y), u = P(s, 0, y + 1);
        for (const k of RX) { road.pos.push(...P(s, k * w, y)); road.uv.push(k * w / 26, s / 26); road.nor.push(u[0] - c[0], u[1] - c[1], u[2] - c[2]); road.at.push(k * w, s, w, fronts(s)); }
      }
      for (let j = 0; j < RX.length - 1; j++) { const a = base + j, b = a + RX.length; road.index.push(a, a + 1, b + 1, a, b + 1, b); }
    }
  }
  // Kerbs, and lines on it: they are what makes the run's speed visible.
  const flat = (s0, s1, x0, x1, col, up = 0.02) => stoneAt(s0).quad(P(s0, x0, street(s0) + up), P(s1, x0, street(s1) + up), P(s1, x1, street(s1) + up), P(s0, x1, street(s0) + up), col, P(s0, 0, 1e4));
  for (let s = R0; s < END; s += DS) {
    for (const x of [-4.4, 4.4, -12.6, 12.6, -20.8, 20.8]) if (Math.abs(x) < wallX(s) - 4) flat(s, s + 5, x - 0.14, x + 0.14, PAINT);
    if (roofed(s)) continue;
    const n = s + DS;
    for (const side of [-1, 1]) {
      const k0 = side * (wallX(s) - 0.9), k1 = side * (wallX(n) - 0.9), y0 = street(s), y1 = street(n), heap = stoneAt(s, side);
      heap.quad(P(s, k0, y0), P(n, k1, y1), P(n, k1, y1 + 0.32), P(s, k0, y0 + 0.32), COPING, P(s, 0, y0 + 0.2));
      heap.quad(P(s, k0, y0 + 0.32), P(n, k1, y1 + 0.32), P(n, k1 + side * 0.5, y1 + 0.32), P(s, k0 + side * 0.5, y0 + 0.32), COPING, P(s, 0, 1e4));
    }
  }
  for (const [a, b] of spans.street) for (let s = a + 40; s < Math.min(b, END); s += 150) for (let x = -9; x <= 9.1; x += 2.25) flat(s, s + 5, x - 0.6, x + 0.6, PAINT);     // crossings

  // --- Street lamps, each with a pool of light under it; and bridges overhead,
  // above where anything flies.
  const posts = [];
  for (const [a, b] of spans.street) {
    for (let s = a + 22, i = 0; s < Math.min(b, END); s += 36, i++) {
      const side = i % 2 ? 1 : -1, x = side * (wallX(s) + 0.6), y = street(s);
      stone(side, s - 0.16, s + 0.16, x - 0.16, x + 0.16, y, y + 11, DARK);
      stone(side, s - 0.12, s + 0.12, x, x - side * 4, y + 10.7, y + 11, DARK);
      lamp(side, s - 0.45, s + 0.45, x - side * 2, x - side * 4.2, y + 10.5, y + 10.72, SODIUM);
      posts.push({ s, x: x - side * 3.2, y: y + 10.4 });
      disc(at(s).pool, s, x - side * 3.4, 13, [0.2, 0.115, 0.045]);
    }
    for (let s = a + 120; s < Math.min(b, END) - 60; s += 170 + rnd() * 60) {
      const y = Math.max(street(s) + 25 + rnd() * 12, roofY(s) + 3), w = front(s), heap = stoneAt(s);
      block(heap, s - 2.2, s + 2.2, -w, w, y, y + 4.4, DARK); block(heap, s - 2.5, s + 2.5, -w, w, y + 4.4, y + 4.9, STEEL);
      for (let x = -w + 1.5; x < w - 3; x += 3.1) if (rnd() < 0.75) lamp(0, s - 2.26, s + 2.26, x, x + 2.4, y + 1.2, y + 3.4, [0.6 * rnd() + 0.2, 0.5, 0.3]);
    }
  }

  // --- Tunnels: walls of tile, a roof, strip lights, and at each mouth the face
  // of what it goes in under.
  for (const [a, b] of spans.tunnel) {
    for (let s = a; s < b; s += DS) {
      const n = Math.min(b, s + DS), r0 = roofY(s), r1 = roofY(n), mid = P(s, 0, 0);
      for (const side of [-1, 1]) {
        const w0 = side * wallX(s), w1 = side * wallX(n), y0 = street(s), y1 = street(n), heap = stoneAt(s, side);
        heap.quad(P(s, w0, y0 + 3.2), P(n, w1, y1 + 3.2), P(n, w1, r1), P(s, w0, r0), STONE, mid);
        heap.quad(P(s, w0, y0), P(n, w1, y1), P(n, w1, y1 + 3.2), P(s, w0, y0 + 3.2), TILE, mid);
        heap.quad(P(s, w0 - side * 0.02, y0 + 1.1), P(n, w1 - side * 0.02, y1 + 1.1), P(n, w1 - side * 0.02, y1 + 1.4), P(s, w0 - side * 0.02, y0 + 1.4), HAZARD, mid);
        stoneAt(s).quad(P(s, w0, r0), P(n, w1, r1), P(n, 0, r1), P(s, 0, r0), [0.14, 0.14, 0.15], mid);
        if (Math.round((s - S0) / DS) % 2 === 0) lamp(side, s + 2, s + 8, side * (wallX(s) * 0.6) - 0.35, side * (wallX(s) * 0.6) + 0.35, r0 - 0.35, r0 - 0.2, STRIP);
        block(heap, s - 0.4, s + 0.4, w0, w0 - side * 0.5, y0, r0, STEEL);
        if (Math.round((s - S0) / DS) % 6 === (side > 0 ? 0 : 3)) lamp(side, s + 4, s + 5.6, w0 - side * 0.06, w0 - side * 0.12, y0 + 2.2, y0 + 2.8, EXIT);
      }
    }
    // Each mouth that is not behind the start: the face above it, and the bank it goes into.
    for (const [m, dir] of [[a, -1], [b, 1]]) {
      if (m <= S0 + 1 || m >= S1 - 1) continue;
      const w = wallX(m), y = street(m), r = roofY(m), out = P(m + dir * 50, 0, r), F = front(m) + 4;
      stoneAt(m).quad(P(m, -F, r), P(m, F, r), P(m, F, y + TALL), P(m, -F, y + TALL), STONE, out);
      for (const side of [-1, 1]) stoneAt(m, side).quad(P(m, side * w, y), P(m, side * F, y), P(m, side * F, r), P(m, side * w, r), STONE, P(m + dir * 50, 0, 0));
      stone(0, m - (dir > 0 ? 1 : -0.6), m + (dir > 0 ? 0.6 : 1), -w - 1, w + 1, r, r + 1.4, COPING);
      // A lit band over the mouth, to find it by.
      lamp(0, m + dir * 0.7 - 0.05, m + dir * 0.7 + 0.05, -w * 0.7, w * 0.7, r + 2.2, r + 3, COOL);
    }
  }

  // What hangs in the wind on the roofs, along the edges of the blocks under the
  // path, out past where anything flies: poles, with cables from one to the next
  // and across the cross streets, and tall flags on some.
  function hangRoofs(tops, side) {
    let last = null;
    for (const [s0, s1, top] of tops) {
      const x = side * 32.2, n = 1 + Math.round((s1 - s0) / 34);
      for (let i = 0; i <= n; i++) {
        const s = lerp(s0 + 1.2, s1 - 1.2, i / n), y = floorY(s) + 4.5 + also() * 1.5, heap = at(s0).cables[side];
        stone(side, s - 0.1, s + 0.1, x - 0.1, x + 0.1, top, y, DARK); stone(side, s - 0.7, s + 0.7, x - 0.06, x + 0.06, y - 0.5, y - 0.35, STEEL);
        if (last) for (const k of [-0.6, 0.6]) heap.string(P(last.s + k * 0.9, x, last.y - 0.35), P(s + k * 0.9, x, y - 0.35), 1.1 + also() * 0.5, { own: also(), spare: k > 0 });
        last = { s, y };
      }
      // Flags, three or four in a row, all of one cloth.
      if (also() < 0.6) {
        const col = [[0.5, 0.1, 0.08], [0.1, 0.34, 0.38], [0.55, 0.42, 0.18], [0.42, 0.44, 0.46]][Math.floor(also() * 4)], part = also() < 0.5 ? PLAIN : STRIPES, many = 3 + Math.floor(also() * 2);
        for (let j = 0, s = lerp(s0 + 5, s1 - 22, also()); j < many; j++, s += 4.6) {
          const y = floorY(s) + 5.2;
          stone(side, s - 0.07, s + 0.07, x - 1.27, x - 1.13, top, y + 0.2, DARK); stone(side, s, s + 1.5, x - 1.23, x - 1.17, y, y + 0.07, DARK);
          const ends = [P(s + 0.1, x - 1.2, y), P(s + 1.45, x - 1.2, y)];
          at(s0).cloth[side].hang(...(side < 0 ? ends : ends.reverse()), 4.6, { part, col, loose: 0.8, own: also() });
        }
      }
    }
  }

  // --- The roofs: city blocks under the path, their roofs a little below its
  // floor, cut by cross streets that glow from below; streets either side of
  // the path; and beyond, buildings that rise higher.
  for (const [a, b] of spans.roofs) {
    const LANE = 33, SIDE_ST = 11;
    let s = Math.max(a, S0) - 60;
    const tops = { [-1]: [], 1: [] };
    while (s < b - 12) {
      const len = 46 + rnd() * 40, gap = 12 + rnd() * 7, s0 = s, s1 = Math.min(s + len, b - 8);
      const F = floorY(s0), G = ground(s0);
      // Across, from the far left to the far right: the block under the path, split
      // into two or three, and those beyond the side streets.
      const cuts = rnd() < 0.5 ? [-LANE, LANE] : [-LANE, -LANE + 18 + rnd() * 30, LANE];
      if (cuts.length === 2 && rnd() < 0.6) cuts.splice(1, 0, (rnd() - 0.5) * 30);
      const rows = [];
      for (let i = 0; i < cuts.length - 1; i++) rows.push([cuts[i], cuts[i + 1], true]);
      for (const side of [-1, 1]) {
        let x = LANE + SIDE_ST;
        while (x < 150) { const w = 16 + rnd() * 26; rows.push(side < 0 ? [-x - w, -x, false] : [x, x + w, false]); x += w + (rnd() < 0.4 ? 9 : 0.6); }
      }
      for (const [x0, x1, under] of rows) {
        const side = under || Math.abs(x0) < 30 ? 0 : Math.sign(x0 + x1);
        const top = under ? F - 1.2 - rnd() * 3.4 : F - 5 + rnd() * (Math.min(Math.abs(x0), Math.abs(x1)) > 60 ? 30 : 13);
        const ins = [s0 + 0.5, s1 - 0.5, x0 + 0.5, x1 - 0.5];
        if (under && x0 === -LANE) tops[-1].push([s0, s1, top]);
        if (under && x1 === LANE) tops[1].push([s0, s1, top]);
        tower(side, s0, s1, x0, x1, G, top - 0.3, pick(GLASSY), style(), null);
        const heap = stoneAt(s0, side);
        block(at(s0).tar[side], s0, s1, x0, x1, top - 0.3, top, ROOF);
        // A parapet round it, and what stands on a roof.
        const lip = under ? Math.min(0.8, F - 0.3 - top) : 0.8;
        for (const [p0, p1, q0, q1] of [[s0, s1, x0, x0 + 0.3], [s0, s1, x1 - 0.3, x1], [s0, s0 + 0.3, x0, x1], [s1 - 0.3, s1, x0, x1]]) block(heap, p0, p1, q0, q1, top, top + lip, COPING);
        const room = under ? F - 0.3 - top : 6;
        for (let j = 0, n = 1 + Math.floor(rnd() * 4); j < n; j++) {
          const ms = lerp(ins[0] + 3, ins[1] - 3, rnd()), mx = lerp(ins[2] + 3, ins[3] - 3, rnd()), kind = rnd();
          if (kind < 0.5) block(heap, ms - 1.5, ms + 1.5, mx - 1, mx + 1, top, top + Math.min(room, 1.2), STEEL);           // plant on the roof
          else if (kind < 0.75) block(heap, ms - 0.5, ms + 0.5, mx - 0.5, mx + 0.5, top, top + Math.min(room, 1.6), DARK);  // a vent
          else if (!under) {
            // A water tank on legs, or a mast with a lamp on it.
            if (rnd() < 0.5) { for (const [ds, dx] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(heap, ms + ds * 1.2 - 0.12, ms + ds * 1.2 + 0.12, mx + dx * 1.2 - 0.12, mx + dx * 1.2 + 0.12, top, top + 2.5, DARK); piece(heap, [ms, mx, top + 4.2], [3, 3, 3.4], [0, 0.4, 0], [0.13, 0.1, 0.08]); }
            else { block(heap, ms - 0.1, ms + 0.1, mx - 0.1, mx + 0.1, top, top + 9, DARK); beacon(ms, mx, top + 9); }
          }
        }
        // Signs on the roofs that face the path.
        if (!under && rnd() < 0.22 && Math.abs(x0) < 80) {
          const near = Math.sign(x0) < 0 ? x1 - 1.5 : x0 + 1.5, ms = (s0 + s1) / 2, w = Math.min(14, (s1 - s0) * 0.4);
          block(heap, ms - w, ms + w, near - 0.15, near + 0.15, top + 1, top + 6.5, DARK);
          lamp(side, ms - w + 0.3, ms + w - 0.3, near - 0.2 * Math.sign(x0), near - 0.25 * Math.sign(x0), top + 1.4, top + 6.1, pick(SIGNS).map((v) => v * 0.55));
        }
        // Lamps round the edge of some.
        if (rnd() < 0.3) for (const [ps, px] of [[s0, x0], [s1, x0], [s0, x1], [s1, x1]]) lamp(side, ps - 0.2, ps + 0.2, px - 0.2, px + 0.2, top + lip, top + lip + 0.3, [1.2, 1.05, 0.8]);
      }
      // The cross street down below: lamps along it, and its glow.
      const ms = s1 + gap / 2;
      sheet(s1, s1 + gap, -150, 150, G + 0.3, [0.36, 0.16, 0.05]);
      for (let x = -140; x < 140; x += 14) lamp(0, ms - 0.4, ms + 0.4, x, x + 0.8, G + 8, G + 8.3, SODIUM);
      s = s1 + gap;
    }
    for (const side of [-1, 1]) hangRoofs(tops[side], side);
    // The side streets, all the way along.
    for (const side of [-1, 1]) {
      const x0 = side * LANE, x1 = side * (LANE + SIDE_ST);
      for (let s = Math.max(a, S0) - 60; s < b - 10; s += 60) {
        const n = Math.min(b - 10, s + 60);
        sheet(s, n, x0, x1, ground(s) + 0.3, [0.32, 0.15, 0.05]);
        for (let q = s + 6; q < n; q += 18) lamp(side, q - 0.4, q + 0.4, (x0 + x1) / 2 - 0.4, (x0 + x1) / 2 + 0.4, ground(q) + 8, ground(q) + 8.3, SODIUM);
      }
    }
  }

  // --- What hangs in the wind down in the street (cloth.js): cables from lamp
  // to lamp along each pavement and from front to front overhead, above where
  // anything flies; the edges of the awnings; and the enemy's banners.
  for (const [a, b] of spans.street) {
    const last = Math.min(b, END);
    for (const side of [-1, 1]) {
      const mine = posts.filter((q) => Math.sign(q.x) === side && q.s >= a && q.s < last);
      mine.forEach((q, i) => {
        const top = (o, dx) => P(o.s, side * (wallX(o.s) + 0.6) + dx, street(o.s) + 11), n = mine[i + 1], heap = at(q.s).cables[side];
        heap.string(top(q, 0), P(q.s + 3 + also() * 5, side * front(q.s), street(q.s) + 13 + also() * 3), 0.5, { own: also(), spare: true, n: 6 });
        if (n) for (let j = 0, many = 1 + Math.floor(also() * 3); j < many; j++) heap.string(top(q, (j - 1) * 0.12), top(n, (j - 1) * 0.12), 2 + j * 0.45 + also() * 0.4, { own: also(), spare: j > 0, n: 18 });
      });
      for (let s = a + 30 + also() * 30; s < last - 20; s += 55 + also() * 60) {
        if (signs.some((q) => q.side === side && Math.abs(q.s - s) < 7)) continue;
        const x = side * front(s), y = street(s) + 24 + also() * 5;
        stone(side, s - 0.12, s + 0.12, x, x - side * 3.5, y, y + 0.24, STEEL);
        at(s).cloth[side].hang(P(s, x - side * 0.6, y), P(s, x - side * 3.3, y), 12, { part: ENEMY, tail: 1.2, own: also() });
      }
    }
    for (let s = a + 60; s < last - 30; s += 45 + also() * 60) {
      const y = Math.max(street(s) + 27, roofY(s) + 5) + also() * 5, w = front(s);
      for (let j = 0, many = 1 + Math.floor(also() * 3); j < many; j++) at(s).cables[0].string(P(s + j * 0.5, -w, y + also() * 3), P(s + (also() - 0.5) * 16, w, y + also() * 3), 1.6 + also(), { own: also(), spare: j > 0, n: 18 });
    }
  }
  for (const [s, side] of awnings) {
    const x = side * (front(s) - 2.62), y = street(s) + 5.62, ends = [P(s - 3.95, x, y), P(s + 3.95, x, y)], col = [[0.62, 0.16, 0.12], [0.14, 0.4, 0.42], [0.62, 0.5, 0.26], [0.2, 0.26, 0.5]][Math.floor(also() * 4)];
    at(s).cloth[side].hang(...(side < 0 ? ends : ends.reverse()), 0.85, { part: also() < 0.7 ? STRIPES : PLAIN, col, loose: 0.8, own: also() });
  }

  // --- The skyline: towers off either side, all the way along, that the fog
  // takes. None stands in the plaza's way at the end.
  for (const side of [-1, 1]) {
    for (let s = S0 - 100; s < S1 - 360; s += 34 + rnd() * 50) {
      const near = underRoofs(s) ? 160 : front(s) + 44, x0 = side * (near + rnd() * 180), w = 18 + rnd() * 26, len = 18 + rnd() * 26;
      const h = 70 + rnd() * (rnd() < 0.3 ? 220 : 110), G = ground(s);
      tower(side, s, s + len, x0, x0 + side * w, G, G + h, pick(GLASSY), style(), ROOF);
      if (h > 150) { const ms = s + len / 2, mx = x0 + side * w / 2; beacon(ms, mx, G + h); if (rnd() < 0.4) lamp(side, s - 0.1, s + len + 0.1, x0, x0 + side * w, G + h - 3, G + h - 2.2, pick(SIGNS).map((v) => v * 0.5)); }
    }
  }

  // --- What stands in the way, as the stage's layout has it ---------------------------
  const fires = [];
  const fire = (s, x, y, size) => { fires.push({ s, x, y, size }); disc(at(s).embers, s, x, 7 + size * 3, [0.3, 0.1, 0.022]); };
  for (const o of stage.obstacles) {
    const c = at(o.s0), F = floorY(o.s0), G = ground(o.s0), ms = (o.s0 + o.s1) / 2;
    if (o.kind === 'gate') {
      if (o.look !== 'barrier') continue;
      // A wall across the tunnel with a way through it, framed in amber light.
      const w = wallX(o.s0), r = roofY(o.s0), gx0 = o.gx - o.gw, gx1 = o.gx + o.gw, gy0 = o.gy - o.gh, gy1 = o.gy + o.gh, heap = c.stone[0];
      block(heap, o.s0, o.s1, -w, gx0, G, r, CONCRETE); block(heap, o.s0, o.s1, gx1, w, G, r, CONCRETE);
      block(heap, o.s0, o.s1, gx0, gx1, gy1, r, CONCRETE); block(heap, o.s0, o.s1, gx0, gx1, G, gy0, CONCRETE);
      for (const [x0, x1, y0, y1] of [[gx0 - 0.5, gx0, gy0 - 0.5, gy1 + 0.5], [gx1, gx1 + 0.5, gy0 - 0.5, gy1 + 0.5], [gx0, gx1, gy1, gy1 + 0.5], [gx0, gx1, gy0 - 0.5, gy0]]) block(heap, o.s0 - 0.06, o.s0, x0, x1, y0, y1, HAZARD);
      for (const [x0, x1, y0, y1] of [[gx0 - 0.08, gx0, gy0, gy1], [gx1, gx1 + 0.08, gy0, gy1], [gx0, gx1, gy1, gy1 + 0.08], [gx0, gx1, gy0 - 0.08, gy0]]) lamp(0, o.s0 - 0.1, o.s0 + 0.3, x0, x1, y0, y1, AMBER.map((v) => v * 0.7));
      continue;
    }
    if (o.kind !== 'box') continue;
    switch (o.look) {
      case 'tower': {
        // Up out of the roofs and the tube, from the street far below.
        const h = F + 70 + rnd() * 90, set = 1.5 + rnd() * 2, crown = 6 + rnd() * 9;
        c.towers[0].block(P, o.s0, o.s1, o.x0, o.x1, G, h, G, pick(GLASSY), pick([GLASS, PUNCHED, BANDS]), Math.floor(rnd() * 900), [ms, Math.sign(o.x0 + o.x1)], ROOF);
        tower(0, o.s0 + set, o.s1 - set, o.x0 + set, o.x1 - set, h, h + crown, DARK, BANDS, ROOF);
        const col = pick(SIGNS).map((v) => v * 0.8);
        lamp(0, o.s0 - 0.1, o.s1 + 0.1, o.x0 - 0.1, o.x1 + 0.1, h - 1.6, h - 0.9, col);
        lamp(0, o.s0 - 0.1, o.s1 + 0.1, o.x0 - 0.1, o.x1 + 0.1, F + 0.6, F + 1.0, col.map((v) => v * 0.6));       // where the mech flies: so it can be seen in time
        beacon(ms, (o.x0 + o.x1) / 2, h + crown);
        continue;
      }
      case 'skybridge': {
        // A walkway from front to front, glazed, its floors lit.
        const w = front(o.s0), heap = c.stone[0];
        tower(0, o.s0 + 0.5, o.s1 - 0.5, -w, w, o.y0 + 0.5, o.y1 - 0.5, [0.07, 0.08, 0.1], BANDS, null);
        block(heap, o.s0, o.s1, -w, w, o.y0, o.y0 + 0.5, STEEL); block(heap, o.s0, o.s1, -w, w, o.y1 - 0.5, o.y1, STEEL);
        for (let x = -w; x < w; x += 6) block(heap, o.s0 - 0.05, o.s0 + 0.35, x, x + 0.35, o.y0, o.y1, STEEL);
        lamp(0, o.s0 + 0.4, o.s1 - 0.4, -w, w, o.y0 - 0.06, o.y0, COOL.map((v) => v * 0.6));
        for (const side of [-1, 1]) for (const y of [o.y0 + 0.25, o.y1 - 0.25]) lamp(0, o.s0 - 0.12, o.s0, side * (wallX(o.s0) - 0.4), side * (wallX(o.s0) - 1.2), y - 0.2, y + 0.2, RED);
        continue;
      }
      case 'rail': {
        // The raised line's deck: a slab, a parapet either side, two tracks;
        // lamps under it, and buffers at its ends.
        const lip = 0.55;
        for (let s = o.s0; s < o.s1; s += 24) {
          const n = Math.min(o.s1, s + 24), heap = stoneAt(s);
          block(at(s).tar[0], s, n, o.x0, o.x1, o.y0, o.y1 - lip, CONCRETE);
          block(heap, s, n, o.x0, o.x0 + 0.25, o.y1 - lip, o.y1, COPING); block(heap, s, n, o.x1 - 0.25, o.x1, o.y1 - lip, o.y1, COPING);
          for (const x of [-2.3, -0.9, 0.9, 2.3]) block(heap, s, n, x - 0.07, x + 0.07, o.y1 - lip, o.y1 - lip + 0.16, STEEL);
          for (let q = s + 2; q < n - 1; q += 1.6) block(heap, q, q + 0.5, o.x0 + 0.4, o.x1 - 0.4, o.y1 - lip, o.y1 - lip + 0.06, DARK);
          for (const x of [o.x0 + 0.3, o.x1 - 0.3]) lamp(0, s + 8, s + 10, x - 0.15, x + 0.15, o.y0 - 0.08, o.y0, COOL.map((v) => v * 0.7));
        }
        for (const [e, d] of [[o.s0, 1], [o.s1, -1]]) {
          block(stoneAt(e), e + (d > 0 ? 0 : -1.2), e + (d > 0 ? 1.2 : 0), o.x0 + 0.3, o.x1 - 0.3, o.y1 - lip, o.y1, RUST);
          for (const x of [-1.6, 1.6]) lamp(0, e - 0.1, e + 0.1, x - 0.25, x + 0.25, o.y1 - 0.35, o.y1 - 0.05, RED);
        }
        continue;
      }
      case 'pier': {
        block(c.stone[0], o.s0, o.s1, o.x0, o.x1, G, o.y1, CONCRETE);
        block(c.stone[0], o.s0 - 0.4, o.s1 + 0.4, o.x0 - 0.4, o.x1 + 0.4, G, G + 0.8, COPING);
        continue;
      }
      case 'train': {
        // Two cars stood on the line, lit inside, with their lamps on.
        const half = (o.s1 - o.s0) / 2;
        for (const [s0, s1] of [[o.s0, o.s0 + half - 0.3], [o.s0 + half + 0.3, o.s1]]) {
          c.towers[0].block(P, s0, s1, o.x0 + 0.1, o.x1 - 0.1, o.y0, o.y1 - 0.25, o.y0 - 3.3, [0.16, 0.19, 0.22], BANDS, Math.floor(rnd() * 900), [ms, 0], [0.12, 0.13, 0.14]);
          block(c.stone[0], s0 + 0.4, s1 - 0.4, o.x0 + 0.5, o.x1 - 0.5, o.y1 - 0.25, o.y1, STEEL);
          block(c.stone[0], s0 - 0.02, s1 + 0.02, o.x0 + 0.08, o.x1 - 0.08, o.y0 + 0.6, o.y0 + 0.85, [0.45, 0.12, 0.1]);
        }
        for (const x of [-1.6, 1.6]) { lamp(0, o.s0 - 0.08, o.s0, x - 0.3, x + 0.3, o.y0 + 1.1, o.y0 + 1.5, [2.4, 2.2, 1.8]); lamp(0, o.s1, o.s1 + 0.08, x - 0.3, x + 0.3, o.y0 + 1.1, o.y0 + 1.5, RED); }
        continue;
      }
      case 'column': {
        block(c.stone[0], o.s0, o.s1, o.x0, o.x1, G, o.y1, CONCRETE);
        block(c.stone[0], o.s0 - 0.04, o.s1 + 0.04, o.x0 - 0.04, o.x1 + 0.04, G, G + 1.2, HAZARD);
        lamp(0, o.s0 - 0.08, o.s0, (o.x0 + o.x1) / 2 - 0.3, (o.x0 + o.x1) / 2 + 0.3, o.y1 - 2.4, o.y1 - 2, AMBER.map((v) => v * 0.6));
        continue;
      }
      default: break;
    }
    // Otherwise it is wreckage, lying in the street of a section on foot.
    const wreck = c.wreck, hot = c.hot;
    const edge = (s0, s1, x0, x1, y0, y1, k = 1) => block(hot, s0, s1, x0, x1, y0, y1, HOT.map((v) => v * k));
    const f = F, { s0, s1, x0, y1 } = o, y0 = Math.max(o.y0, f), len = s1 - s0, T = 0.13;
    const reach = wallX(s0), lo = Math.max(x0, -reach), hi = Math.min(o.x1, reach), mx = (lo + hi) / 2, wide = hi - lo;
    const open = [lo > -reach + 0.1 ? lo : null, hi < reach - 0.1 ? hi : null];        // the ends of it there is a way past
    const junk = (n, y, out = 1.6) => { for (let i = 0; i < n; i++) { const k = 0.3 + rnd() * 1.1; piece(wreck, [ms + (rnd() - 0.5) * (len + out), lo + rnd() * wide, y + k * 0.25], [k * 1.5, k, k * 0.6], [rnd() * 3, rnd() * 3, rnd()], rnd() < 0.3 ? RUST : CHAR); } };
    if (o.look === 'girder' || o.look === 'car') {
      // A length of bridge come down across the street, on its side; or what is
      // left of a car. Its top is one line, and hot.
      block(wreck, s0 + 0.5, s1 - 0.5, lo, hi, f, y1 - 0.5, CHAR);
      block(wreck, s0, s1, lo, hi, y1 - 0.55, y1 - 0.05, SOOT); block(wreck, s0, s1, lo, hi, f, f + 0.5, SOOT);
      for (let x = lo + 1; x < hi; x += 2.6) { block(wreck, s0 + 0.1, s0 + 0.55, x - 0.16, x + 0.16, f + 0.4, y1 - 0.4, SOOT); piece(wreck, [s0 + 0.4, x + 1.3, (f + y1) / 2], [0.16, 3.1, 0.18], [0.72 * (Math.round(x) % 2 ? 1 : -1), 0, 0], RUST); }
      edge(s0 - 0.05, s0 + T, lo, hi, y1 - T, y1 + 0.02); edge(s1 - T, s1 + 0.02, lo, hi, y1 - T, y1 + 0.02, 0.5);
      for (const x of open) if (x !== null) edge(s0 - 0.04, s0 + T, x - T / 2, x + T / 2, f, y1, 0.6);
      junk(7, f);
      fire(ms + 1, lo + wide * (0.2 + 0.2 * rnd()), y1, 1.1); if (wide > 16) fire(ms + 0.5, lo + wide * (0.65 + 0.25 * rnd()), y1, 0.8);
    } else if (o.look === 'tramcar') {
      // A tram down on its side: its flank is a floor to run along.
      block(wreck, s0 + 0.2, s1 - 0.2, lo + 0.15, hi - 0.15, f, y1 - 0.35, CHAR); block(wreck, s0, s1, lo, hi, y1 - 0.35, y1, [0.16, 0.17, 0.18]);
      for (let s = s0 + 1.2; s < s1 - 2; s += 2.6) { block(wreck, s, s + 1.8, lo - 0.02, hi + 0.02, f + 0.8, y1 - 0.8, [0.02, 0.022, 0.028]); block(wreck, s, s + 1.8, lo + 1.2, hi - 1.2, y1 - 0.02, y1 + 0.03, [0.03, 0.034, 0.04]); }
      edge(s0 - 0.05, s0 + T, lo, hi, y1 - T, y1 + 0.02); for (const x of [lo, hi]) edge(s0, s1, x - T / 2, x + T / 2, y1 - T, y1 + 0.02, 0.6);
      junk(5, f); fire(s1 - 1.5, hi - 0.6, f + 0.6, 1);
    } else if (o.look === 'gantry') {
      // A sign gantry, sagging: what is left of it hangs from the wall side. Its
      // underside is one line, and hot.
      const beam = y0 + 1.5;
      block(wreck, s0, s1, lo, hi, y0, y0 + 0.4, SOOT); block(wreck, s0, s1, lo, hi, beam, beam + 0.4, SOOT); block(wreck, s0 + 0.6, s1 - 0.6, lo, hi, y0 + 0.3, beam + 0.1, [0.035, 0.035, 0.04]);
      for (let x = lo + 0.8; x < hi; x += 2.2) piece(wreck, [s0 + 0.2, x + 0.5, (y0 + beam) / 2 + 0.2], [0.2, 0.2, 2.1], [(Math.round(x * 7) % 2 ? 0.7 : -0.7), 0, 0], RUST);
      for (let x = lo + 0.5; x < hi - 3; x += 5.4) { const w = Math.min(4.8, hi - x - 0.4); piece(wreck, [ms, x + w / 2, beam + 2.2], [0.5, w, 3], [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.1, 0], DARK); block(wreck, ms - 0.4, ms - 0.28, x + 0.4, x + w - 0.4, beam + 1.2, beam + 3.2, [0.03, 0.04, 0.045]); }
      for (const side of [-1, 1]) if ((side < 0 ? open[0] : open[1]) === null) { const x = side * (reach - 0.1); block(wreck, s0 + 0.3, s1 - 0.3, x - 0.7, x + 0.7, f, y1 + 1.5, SOOT); }
      for (const x of open) if (x !== null) { for (const k of [-1, 1]) piece(wreck, [ms + k, x - Math.sign(x - mx) * 0.5, y1 + 11], [0.07, 0.07, 22], [0, 0, 0.02 * k], DARK); edge(s0 - 0.04, s0 + T, x - T / 2, x + T / 2, y0, beam, 0.7); }
      edge(s0 - 0.05, s0 + T, lo, hi, y0 - 0.02, y0 + T); edge(s1 - T, s1, lo, hi, y0 - 0.02, y0 + T, 0.5);
      fire(ms, lo + wide * (0.25 + 0.5 * rnd()), beam + 0.4, 0.9);
      if (wide > 16) fires.push({ s: s0, x: lo + wide * 0.8, y: y0, size: 0.4, drips: true }, { s: s0, x: lo + wide * 0.2, y: y0, size: 0.4, drips: true });
    } else {
      // Too tall to get over: a gunship on its nose ('hulk'), or trams thrown in
      // a heap ('tram'). The side of it there is a way past is one upright line, and hot.
      const tall = y1 - f;
      if (o.look === 'tram') {
        for (let k = 0; k < 2; k++) {
          const h = tall / 2, b = f + k * h, n = k ? 0.25 : 0;
          block(wreck, s0 + n, s1 - n, lo, hi, b, b + h - 0.15, k ? [0.1, 0.11, 0.12] : CHAR); block(wreck, s0 + 0.5, s1 - 0.5, lo + 0.4, hi - 0.4, b + h - 0.15, b + h, SOOT);
          for (let x = lo + 1; x < hi - 2.2; x += 2.5) block(wreck, s0 + n - 0.03, s0 + n + 0.1, x, x + 1.8, b + 1.2, b + h - 0.9, [0.02, 0.022, 0.028]);
        }
        piece(wreck, [ms, mx, y1 + 0.6], [len * 0.8, wide * 0.7, 1.6], [0.08, 0.2, 0.06], SOOT);
      } else {
        block(wreck, s0 + 0.4, s1 - 0.4, lo + 0.2, hi - 0.2, f, f + tall * 0.55, CHAR); piece(wreck, [ms, mx, f + tall * 0.62], [len * 0.82, wide * 0.94, tall * 0.5], [0, 0.04, 0.05], SOOT);
        for (const k of [-0.32, 0.05, 0.36]) { piece(wreck, [ms - 1, mx + k * wide, f + tall * 0.55], [1.2, 1.6, tall * 1.05], [k * 0.5, 0.2, 0.3], RUST); block(wreck, s0, s0 + 0.5, mx + k * wide - 1.1, mx + k * wide + 1.1, f, f + tall * (0.5 + 0.3 * rnd()), CHAR); }
        piece(wreck, [ms + 1, mx - wide * 0.15, y1 + 1.8], [len * 0.5, 0.5, 5], [0.18, 0, 0.35], SOOT);
      }
      for (const x of open) if (x !== null) { block(wreck, s0, s1, x, x + Math.sign(mx - x) * 0.6, f, y1, SOOT); edge(s0 - 0.06, s0 + T, x - T, x + T, f, y1); edge(s1 - T, s1, x - T / 2, x + T / 2, f, y1, 0.5); }
      edge(s0 - 0.05, s0 + T, lo, hi, y1 - T, y1, 0.35);
      junk(8, f, 2.4);
      fire(ms, mx + wide * 0.2 * (rnd() - 0.5), y1 + 0.2, 1.7); for (const x of open) if (x !== null) fire(s0 - 0.6, x + Math.sign(mx - x) * 1.6, f + 0.5, 0.9);
    }
  }
  // The mines hang on cables strung from the nearer front.
  for (const q of stage.spawns) {
    if (q.type !== 'mine') continue;
    const side = q.x < 0 ? -1 : 1, x = side * (roofed(q.s) ? wallX(q.s) : front(q.s)), len = Math.hypot(x - q.x, 5);
    piece(stoneAt(q.s), [q.s, (x + q.x) / 2, q.y + 2.5], [0.06, len, 0.06], [Math.atan2(5, x - q.x), 0, 0], DARK);
  }

  // --- Materials ----------------------------------------------------------------------
  const fronts = paintFronts(), stoneTex = texture(paintStone());
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.5, metalness: 0.15 });
  // Flat roofs and the rail's deck: dull, or at a low angle they show nothing but the sky.
  const tarMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.92, metalness: 0 });
  const wreckMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.55, metalness: 0.4 });
  wreckMat.userData.finish = { kind: 'metal', bump: 0.25 };        // car bodies: smooth, and passed at arm's length
  const hotMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  // Right by the camera an edge has said what it had to, and would only dazzle.
  hotMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvFar = length(mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 0.12 + 0.88 * smoothstep(3.0, 11.0, vFar);');
  };
  const wallMat = new THREE.MeshStandardMaterial({ map: texture(fronts.map), emissiveMap: texture(fronts.lit), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.25, roughness: 0.42, metalness: 0.2 });
  wallMat.userData.finish = { kind: 'stone', bump: 0.3, scale: 0.42 };      // fine grain: it is seen close to and lit from along it
  const tables = frontTables(fronts.rooms);
  wallMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, tables, { uFine: FINE });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aAt; varying vec2 vOn;\n${RAY_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvOn = aAt;\n${RAY_VERT}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vOn;\n${NOISE}\n${LIT}\n${ROOMS}\n${frontRooms(ROUND, TALL)}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ctGlass; vec4 ctRooms = ctFronts(vMapUv, vRay, diffuseColor.rgb, ctGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, ctRooms.rgb, ctRooms.a) * ctLit(vOn.x, vOn.y);');
    glazed(sh);
  };
  const towerMat = windowMaterial(shared, LIT, NOISE);
  // Lamps and the pools under them: on the grid by their own place on it. The
  // strip lights of a tunnel fail as its end comes near, a few at a time.
  const gridded = (mat, attr, blink = false) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shared);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${attr === 'uv' ? '' : `attribute vec2 ${attr};`} varying vec2 vOn;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvOn = ${attr};`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vOn; uniform vec3 uCut; uniform vec2 uFlick; uniform float uTime;\n${NOISE}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float ctOn = min(1.0, step(vOn.x, uCut.x) + step(uCut.y, vOn.x) * step(vOn.x, uCut.z));
          float ctFail = smoothstep(uFlick.x, uFlick.y, vOn.x) * step(pzHash(vec2(floor(vOn.x / 12.0), floor(uTime * 9.0))), 0.45);
          gl_FragColor.rgb *= (0.02 + 0.98 * ctOn) * (1.0 - 0.92 * ctFail)${blink ? ' * step(0.62, fract(uTime * 0.55 + vOn.y))' : ''};`);
    };
    return mat;
  };
  const glowMat = gridded(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'uv');
  const beaconMat = gridded(new THREE.MeshBasicMaterial({ vertexColors: true }), 'uv', true);
  const poolMat = gridded(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 'aAt');
  const emberMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

  // What the wet street shows: the fronts' lights, smaller and softer.
  const seen = canvas(2048, 256);
  seen.filter = 'blur(1px)'; seen.drawImage(fronts.lit, 0, 0, 2048, 256);
  const seenTex = texture(seen.canvas);
  seenTex.wrapT = THREE.ClampToEdgeWrapping;
  const paving = paintPaving();
  const roadMat = new THREE.MeshStandardMaterial({ map: texture(paving.map), normalMap: texture(paving.normal, false), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.45, metalness: 0.05, color: 0x8d929c });
  const roadU = { ...signTable(signs, R0, END), uFine: FINE, uSeen: { value: seenTex }, uFire: { value: new THREE.Vector4() } };
  roadMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, roadU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAt; varying vec4 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aAt;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uSeen; uniform float uTime, uFine; uniform vec3 uEye; varying vec4 vAt;
        ${NOISE}
        ${LIT}
        ${ON}
        ${RINGS}
        ${HUNG}
        float ctWet; vec2 ctLean;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ctWet = smoothstep(0.4, 0.6, pzFbm(vAt.xy * 0.07));                  // where the water stands
        diffuseColor.rgb *= (1.0 - 0.45 * ctWet) * (0.75 + 0.5 * pzFbm(vAt.xy * 0.02 + 5.0));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.6, 0.34, ctWet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, ctWet * 0.9));
        ctLean = vAt.w > 0.01 ? ctRings(vAt.xy, uTime, length(fwidth(vAt.xy))) * mix(0.02, 0.07, ctWet) * vAt.w : vec2(0.0);      // the rain's rings
        normal = normalize(normal + (tbn[0] * ctLean.x + tbn[1] * ctLean.y) * 1.5);`)
      // A light low ahead is a sheen on the wet street, not a hole burnt in the picture.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular /= 1.0 + 5.0 * max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.b);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vAt.w > 0.01) {
          // In the street's own terms: x across it, y up, z along it. The eye is in them too.
          vec3 view = normalize(vec3(vAt.x - uEye.x, -uEye.y, vAt.y - uEye.z));
          vec2 lean = (vec2(pzNoise(vAt.xy * 1.7), pzNoise(vAt.yx * 1.7 + 9.0)) - 0.5) * mix(0.11, 0.014, ctWet) + ctLean;
          vec3 off = reflect(view, normalize(vec3(lean.x, 1.0, lean.y)));
          float side = off.x < 0.0 ? -1.0 : 1.0, run = (side * vAt.z - vAt.x) / (abs(off.x) < 0.002 ? side * 0.002 : off.x);
          float high = off.y * run / ${TALL.toFixed(1)}, hit = vAt.y + off.z * run;
          float u = side > 0.0 ? 0.37 - hit / ${ROUND.toFixed(3)} : hit / ${ROUND.toFixed(3)} + 0.02;
          vec3 got = vec3(0.0);
          float smear = mix(0.085, 0.03, ctWet), lod = mix(3.4, 1.4, ctWet);
          for (int i = -3; i <= 3; i++) { float k = float(i); got += textureLod(uSeen, vec2(u, clamp(high + k * smear * (0.4 + high), 0.002, 0.995)), lod).rgb * (1.0 - abs(k) * 0.2); }
          got *= step(high, 1.0) / 4.6;
          float graze = 1.0 - max(-view.y, 0.0), shine = mix(0.05, 1.0, graze * graze * graze) * mix(0.28, 0.95, ctWet);
          totalEmissiveRadiance += got * 1.15 * ctLit(hit, side) * shine * vAt.w;
          vec2 from; vec3 hung = ctHung(vAt.xy, vAt.z, uEye, lean, ctWet, from);
          totalEmissiveRadiance += hung * ctOn(from.x) * mix(0.35, 1.0, graze * graze) * mix(0.3, 1.0, ctWet) * vAt.w;
        }`);
  };

  // --- Meshes, a group for each stretch ---------------------------------------------------
  const geo = (q, n = 0) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    if (q.nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
    if (q.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2));
    if (q.col) g.setAttribute('color', new THREE.Float32BufferAttribute(q.col, 3));
    if (q.at && n) g.setAttribute('aAt', new THREE.Float32BufferAttribute(q.at, n));
    if (q.along) g.setAttribute('aLong', new THREE.Float32BufferAttribute(q.along, 3));
    if (q.index) g.setIndex(q.index);
    return g;
  };
  const right = [], stretches = [], clothMat = clothMaterial(shared), cableMat = cableMaterial(shared);
  for (const c of chunks) {
    if (!c) continue;
    const g = new THREE.Group();
    const add = (m, order = 0, side = 0) => { m.frustumCulled = false; m.renderOrder = order; g.add(m); if (side > 0) right.push(m); return m; };
    if (c.walls.pos.length) add(new THREE.Mesh(geo(c.walls, 2), wallMat));
    if (c.road.pos.length) add(new THREE.Mesh(geo(c.road, 4), roadMat));
    for (const side of [-1, 0, 1]) {
      if (c.stone[side].pos.length) add(c.stone[side].mesh(stoneMat), 0, side);
      if (c.tar[side].pos.length) add(c.tar[side].mesh(tarMat), 0, side);
      if (c.glow[side].pos.length) add(c.glow[side].mesh(glowMat), 0, side);
      if (c.towers[side].pos.length) add(c.towers[side].mesh(towerMat), 0, side);
      if (!c.cloth[side].empty) add(c.cloth[side].mesh(clothMat), 0, side);
      if (!c.cables[side].empty) add(c.cables[side].mesh(cableMat), 0, side);
    }
    if (c.beacons.pos.length) add(c.beacons.mesh(beaconMat));
    if (c.pool.pos.length) add(new THREE.Mesh(geo(c.pool, 2), poolMat), 1);
    if (c.wreck.pos.length) { add(c.wreck.mesh(wreckMat)); add(c.hot.mesh(hotMat)); }
    if (c.embers.pos.length) add(new THREE.Mesh(geo(c.embers), emberMat), 1);
    group.add(g);
    stretches.push({ g, s0: S0 + c.k * STRETCH, s1: S0 + (c.k + 1) * STRETCH });
  }
  const level = P(0, 0, street(0))[1];
  const rainU = { uGrid: { value: 1 }, uTime: shared.uTime, uEye: { value: new THREE.Vector3() } };
  const rain = makeRain(rainU, level, rnd), open = rain.material.uniforms.uOpen.value;
  rain.renderOrder = 4; group.add(rain);
  // What it does where it lands: on the street, round about the mech.
  const decks = stage.obstacles.filter((o) => o.look === 'rail');
  let mechAt = 0;
  const splashes = makeSplashes((v) => {
    const r = also(), s = mechAt - 5 + 46 * Math.pow(r, 1.2);
    if (underRoofs(s) || roofed(s) || s > END) return false;
    const x = (also() * 2 - 1) * front(s);
    if (decks.some((o) => s > o.s0 && s < o.s1 && x > o.x0 && x < o.x1)) return false;      // dry under the raised line
    world(s, x, street(s) + 0.04, v);
    return true;
  }, also);
  group.add(splashes);
  for (const side of [-1, 1]) {
    if (!vents[side].length) continue;
    const m = makeSteam(vents[side], { uTime: shared.uTime, uCut: shared.uCut }, NOISE, `uniform vec3 uCut; ${ON} float steamLit(vec2 on) { return ctOn(on.x); }`);
    group.add(m); if (side > 0) right.push(m);
  }
  // None falls in a tunnel: it falls only on the far side of the nearer mouth.
  function shelter(s) {
    const near = spans.tunnel.find(([a, b]) => s > a - 400 && s < b + 400);
    if (!near) { open.set(0, 0, 0, 1); return; }
    const [a, b] = near, m = s < (a + b) / 2 ? a : b, q = P(m, 0, 0), r = P(m + (m === a ? -1 : 1), 0, 0).map((v, i) => v - q[i]);
    open.set(r[0], r[1], r[2], -r.reduce((sum, v, i) => sum + v * q[i], 0));
  }

  // --- The wave that puts the lights out: a sheet of cold light from front to front.
  const waveMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain; varying vec2 vAt;
      ${NOISE}
      void main() {
        float arcs = pow(1.0 - abs(2.0 * pzFbm(vAt * vec2(0.16, 0.07) + vec2(0.0, -uTime * 3.0)) - 1.0), 9.0);
        float y = max(vAt.y, 0.0);   // (never below its foot: see the dome's in art/dish.js)
        float low = exp(-y * 0.12), a = low * 0.75 + arcs * 0.8 * exp(-y * 0.035) + 1.6 * exp(-y * 1.6);
        gl_FragColor = vec4(vec3(0.6, 0.62, 2.1) * a * uGain, 1.0);
      }`,
  });
  const wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 60).translate(0, 30, 0), waveMat);
  wave.matrixAutoUpdate = false; wave.frustumCulled = false; wave.renderOrder = 3;
  group.add(wave);

  // --- Searchlights. Over the roofs and the avenue they go over the cloud; down
  // the boulevard they find the mech, and stay on it.
  const beamGeo = new THREE.CylinderGeometry(3.6, 0.5, 1, 20, 1, true).translate(0, 0.5, 0);
  const beams = [];
  const searchlight = (s, x, y, kind) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vUp; varying vec3 vN; varying vec3 vV; void main() { vUp = position.y; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
      fragmentShader: 'uniform float uGain; varying float vUp; varying vec3 vN; varying vec3 vV; void main() { float soft = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(0.11, 0.135, 0.17) * soft * (1.0 - 0.7 * vUp) * uGain, 1.0); }',
    });
    const m = new THREE.Mesh(beamGeo, mat);
    m.frustumCulled = false; m.renderOrder = 3; m.visible = false;
    group.add(m);
    const side = x > 0 ? 1 : -1;
    stone(side, s - 1.2, s + 1.2, x - 1.2, x + 1.2, y - 1.2, y, DARK); lamp(side, s - 0.6, s + 0.6, x - 0.6, x + 0.6, y, y + 0.35, [2.2, 2.4, 2.8]);
    beams.push({ s, kind, m, base: world(s, x, y, new THREE.Vector3()), aim: new THREE.Vector3(), phase: rnd() * TAU, rate: 0.12 + rnd() * 0.1 });
  };
  for (const [a, b] of spans.roofs) for (let s = Math.max(a, 60) + 40; s < b - 40; s += 150 + rnd() * 60) searchlight(s, (rnd() < 0.5 ? -1 : 1) * (46 + rnd() * 30), floorY(s) + 4, 'sky');
  stage.sections.forEach((q, i) => {
    const b = stage.sections[i + 1] ? stage.sections[i + 1].from : S1;
    if (lookOf(q) === 'avenue') for (let s = q.from + 260; s < b - 100; s += 420) searchlight(s, (rnd() < 0.5 ? -1 : 1) * (front(s) + 10), ground(s) + TALL + 30, 'sky');
    if (lookOf(q) === 'boulevard') for (let s = q.from + 80, j = 0; s < Math.min(b, END) - 60; s += 190, j++) searchlight(s, (j % 2 ? 1 : -1) * (front(s) + 3), ground(s) + TALL - 30, 'mech');
  });
  const UP = new THREE.Vector3(0, 1, 0), AIM = new THREE.Vector3(), MECH = new THREE.Vector3();

  // --- The sky: low cloud, lit from below by a city that is lit.
  const skyU = { uFog: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uTime: shared.uTime, uFlash: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uFog, uLow; uniform float uTime, uFlash; varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir); float up = max(d.y, 0.0);
        vec2 p = d.xz / (up + 0.12) * 1.1; float n = pzFbm(p + uTime * 0.01 + pzFbm(p * 1.9));
        vec3 col = mix(uFog, uLow * (0.35 + 1.1 * smoothstep(0.25, 0.8, n)) + uFlash * vec3(0.22, 0.26, 0.4) * n, smoothstep(0.0, 0.35, up));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;

  // --- Light ------------------------------------------------------------------------------
  // The mech's blade lights the street round it, and the nearest fire what is round that.
  const blade = new THREE.PointLight(0x7dffd2, 0, 60, 1.6), blaze = new THREE.PointLight(0xff8a3c, 0, 60, 1.7);
  scene.add(blade, blaze);
  const SODIUM_C = new THREE.Color(...SODIUM), FLAME = new THREE.Color(1.5, 0.5, 0.11), SPARK = new THREE.Color(2.2, 1.0, 0.3), COLD = new THREE.Color(0.95, 0.75, 2.6);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), POSE = {};
  const here = { fog: [0, 0, 0], low: [0, 0, 0] }, TINT = new THREE.Color();
  // The light at s, while lit: each place's own, eased into the next across its edge.
  function lightAt(s) {
    const i = stage.sectionIndex(s), q = stage.sections[i], after = stage.sections[i + 1], before = stage.sections[i - 1];
    let a = LIGHT[lookOf(q)], b = a, k = 0;
    if (after && s > after.from - 120) { b = LIGHT[lookOf(after)]; k = (s - (after.from - 120)) / 240; }
    else if (before && s < q.from + 120) { a = LIGHT[lookOf(before)]; k = (s - (q.from - 120)) / 240; }
    k = clamp(k, 0, 1); k = k * k * (3 - 2 * k);
    for (const key of ['near', 'far', 'hemi', 'key', 'rim', 'fill', 'env']) here[key] = lerp(a[key], b[key], k);
    for (const key of ['fog', 'low']) for (let j = 0; j < 3; j++) here[key][j] = lerp(a[key][j], b[key][j], k);
    return here;
  }
  let clock = 0, lit = 1, flash = 0, next = 7;

  function frame(sim, dt, camera, fx) {
    const p = sim.player, far = sim.mode === 'arena';
    blade.intensity = blaze.intensity = shared.uStep.value = 0;
    if (far) return;                             // the plaza has a light of its own
    clock += dt;
    cutAt(p.s);
    shared.uCut.value.set(cut.ring, cut.from, cut.to); shared.uTime.value = clock % 1000; shared.uStep.value = dt;
    tellFine();
    for (const q of stretches) q.g.visible = q.s1 > p.s + SEEN[0] && q.s0 < p.s + SEEN[1];
    // Round the mech, how much of the city's light there is.
    lit = lerp(lit, (on(p.s + 10) + on(p.s + 60) + on(p.s + 130)) / 3, ease(dt > 0 ? 5 : 1e3, dt || 1));
    rainU.uGrid.value = lit; rainU.uEye.value.copy(camera.position);
    shelter(p.s);
    mechAt = p.s; splashes.visible = !underRoofs(p.s + 60); if (splashes.visible) splashes.fall(dt, lit);

    // The eye, in the street's terms.
    placeAt(p.s, 0, street(p.s), M); M.extractBasis(X, Y, Z);
    V.setFromMatrixPosition(M).negate().add(camera.position);
    const across = V.dot(X);
    shared.uEye.value.set(across, Math.max(0.5, V.dot(Y)), p.s - V.dot(Z));
    for (const m of right) m.visible = across < front(p.s) - 1;

    for (const q of posts) if (q.s > p.s - 30 && q.s < p.s + 420 && on(q.s)) fx.glow(world(q.s, q.x, q.y, V), 4.5, SODIUM_C, 0.15);

    // Fires: flames, a glow, sparks; and hot metal dripping from what hangs.
    let close = null;
    for (const q of fires) {
      const d = q.s - p.s;
      if (d < -25 || d > 190) continue;
      world(q.s, q.x, q.y, V);
      const beat = 0.8 + 0.2 * Math.sin(clock * 17 + q.s) * Math.sin(clock * 11 + q.x);
      if (!q.drips) fx.glow(X.copy(V).addScaledVector(Y, 0.8 * q.size), 3.4 * q.size, FLAME, 0.3 * beat);
      if (!q.drips && d > -8 && (!close || d < close.s - p.s)) close = q;
      if (Math.random() > dt * (q.drips ? 9 : 34) * (d > 110 ? 0.5 : 1)) continue;
      X.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      if (q.drips) fx.spawn({ p: V, v: Z.set(X.x * 2, -5, X.z * 2), size: 0.07, color: SPARK, life: 0.4, kind: fx.STREAK, stretch: 0.05 });
      else if (Math.random() < 0.15) fx.spawn({ p: V, v: Z.set(X.x * 7, 5 + 8 * Math.random(), X.z * 7), size: 0.06, color: SPARK, life: 0.9, kind: fx.STREAK, drag: 0.8 });
      else fx.spawn({ p: V.addScaledVector(X, 1.8 * q.size), v: Z.set(X.x, 3.4 + 3 * Math.random(), X.z).multiplyScalar(Math.sqrt(q.size)), size: (0.55 + 0.5 * Math.random()) * q.size, grow: -0.6, color: FLAME, gain: 0.85, life: 0.5 + 0.35 * Math.random(), fade: 1.2 });
    }
    emberMat.color.setScalar(0.85 + 0.15 * Math.sin(clock * 13));
    hotMat.color.setScalar(0.86 + 0.14 * Math.sin(clock * 5));
    if (close) { world(close.s - 3, close.x, close.y + 2, blaze.position); blaze.intensity = 130 * close.size * (0.85 + 0.15 * Math.sin(clock * 19)); }
    // It is the only light the mech has, once its own are out.
    const pose = bladePose(p, POSE);
    if (!p.power) { world(p.s + 2.5, p.x, p.y + 0.8, blade.position); blade.intensity = 26 + 260 * pose.lit; }

    // The wave.
    const coming = runs.some(([a]) => p.s > a - WAVE[0] && p.s < a + 12);
    waveMat.uniforms.uGain.value = lerp(waveMat.uniforms.uGain.value, coming ? 1 : 0, ease(coming ? 6 : 14, dt));
    wave.visible = coming && cut.ring > p.s - 20;
    if (wave.visible) {
      placeAt(cut.ring, 0, street(cut.ring), wave.matrix); wave.matrix.scale(V.set(2 * front(cut.ring), 1, 1)); wave.matrixWorldNeedsUpdate = true;
      if (dt > 0 && cut.ring - p.s < 300) for (const k of [-0.8, -0.3, 0.3, 0.8]) if (Math.random() < 0.5) fx.sparks(world(cut.ring, k * front(cut.ring), street(cut.ring) + Math.random() * 8, V), null, 2, COLD, 18, 0.12, 0.4);
    }

    // The searchlights near enough to be seen.
    world(p.s, p.x, p.y, MECH);
    let onMech = 0;
    for (const q of beams) {
      const d = q.s - p.s;
      q.m.visible = d > -250 && d < 900 && on(q.s) > 0;
      if (!q.m.visible) continue;
      q.m.material.uniforms.uGain.value = clamp(1.4 - Math.abs(d) / 700, 0.25, 1);
      if (q.kind === 'mech' && d < 260 && d > -120) {
        // It swings onto the mech as it comes near, and stays on it.
        AIM.copy(MECH).add(Z.set(Math.sin(clock * 1.3 + q.phase) * 2.5, 1.5, Math.cos(clock * 1.1 + q.phase) * 2.5));
        if (q.aim.lengthSq() === 0) q.aim.copy(AIM);
        q.aim.lerp(AIM, ease(2.4, dt));
        if (q.aim.distanceTo(MECH) < 9) onMech++;
      } else {
        const a = clock * q.rate + q.phase;
        q.aim.copy(q.base).add(Z.set(Math.sin(a) * 160, 260, Math.cos(a * 0.8) * 160));
      }
      X.copy(q.aim).sub(q.base);
      const length = X.length() + (q.kind === 'mech' ? 30 : 0);
      q.m.position.copy(q.base); q.m.quaternion.setFromUnitVectors(UP, X.normalize()); q.m.scale.set(1, length, 1);
    }

    // Lightning, now and then, while it is dark.
    flash = Math.max(0, flash - dt * 3.2);
    if (lit < 0.2) { next -= dt; if (next <= 0) { flash = 1; next = Math.random() < 0.35 ? 0.16 : 6 + 7 * Math.random(); } }
    const bolt = flash * flash;

    const L = lightAt(p.s), D = DARK_LIGHT;
    scene.fog.color.setRGB(...D.fog).lerp(TINT.setRGB(...L.fog), lit); scene.fog.near = lerp(D.near, L.near, lit); scene.fog.far = lerp(D.far, L.far, lit);
    scene.fog.color.r += 0.05 * bolt; scene.fog.color.g += 0.06 * bolt; scene.fog.color.b += 0.1 * bolt;
    scene.background.copy(scene.fog.color); skyU.uFog.value.copy(scene.fog.color); skyU.uLow.value.setRGB(...D.low).lerp(TINT.setRGB(...L.low), lit); skyU.uFlash.value = bolt;
    scene.environmentIntensity = lerp(D.env, L.env, lit) + 0.8 * bolt;
    renderer.toneMappingExposure = 1.2;
    lights.hemi.color.setRGB(0.5, 0.56, 0.8); lights.hemi.groundColor.setRGB(0.2, 0.15, 0.12); lights.hemi.intensity = lerp(D.hemi, L.hemi, lit) + 3 * bolt;
    lights.key.color.setRGB(0.72, 0.84, 1); lights.rim.color.setRGB(1, 0.72, 0.5);
    M.extractBasis(X, Y, Z);
    lights.key.position.set(0, 0, 0).addScaledVector(X, 0.35).addScaledVector(Y, 0.85).addScaledVector(Z, 0.45);
    lights.rim.position.set(0, 0, 0).addScaledVector(X, -0.5).addScaledVector(Y, 0.25).addScaledVector(Z, -0.8);
    lights.key.intensity = lerp(D.key, L.key, lit) + 4 * bolt + 0.3 * Math.min(onMech, 3); lights.rim.intensity = lerp(D.rim, L.rim, lit); lights.fill.intensity = lerp(D.fill, L.fill, lit);
    roadMat.envMapIntensity = lerp(0.25, 0.6, lit);
  }
  return { sky, frame, foe: { tint: 1, lamp: 1 } };
}
