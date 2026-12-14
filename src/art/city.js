// city.js — the streets of Veyra, at night, in the rain: what stage 3's path runs
// through. So far it is the practice street (PATHS in src/stage.js): the end of a
// road tunnel, the avenue, the wreckage lying in it, and the way on to the
// plaza. world.js calls buildCity for a stage whose `look` is 'city'. The fronts,
// the paving and the rain are the plaza's (plaza.js), which is what it leads to.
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
// Everything is placed in path coordinates, with the street's surface a little
// above the tube's floor, where the mech's soles are when it runs.

import * as THREE from 'three';

import { bladePose } from '../blade.js';
import { FRONT, TALL, NOISE, seeded, canvas, paintFronts, paintPaving, paintStone, makeRain } from './plaza.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Colours, linear: stone and metal well under 1, lights over it.
const STONE = [0.2, 0.2, 0.22], DARK = [0.07, 0.075, 0.09], STEEL = [0.2, 0.21, 0.24], COPING = [0.3, 0.3, 0.32], PAINT = [0.5, 0.5, 0.47];
const CHAR = [0.06, 0.058, 0.06], SOOT = [0.11, 0.105, 0.105], RUST = [0.15, 0.085, 0.06];
const SODIUM = [2.3, 1.35, 0.6], COOL = [0.5, 1.2, 1.45], HOT = [2.7, 0.92, 0.2];
const SIGNS = [[0.25, 1.1, 1.3], [1.5, 0.3, 0.7], [1.6, 0.9, 0.2], [0.35, 1.4, 0.7], [1.0, 0.55, 1.5]];

const LIFT = 0.08;            // how far the street's surface is above the tube's floor
const PAVEMENT = 4.5;         // how wide the pavement is, beyond the tube's wall
const ROUND = Math.PI * FRONT;       // how far the fronts' picture goes before it comes round again
const WAVE = [230, 1000];     // the wave starts when the mech is this far short of the dark, and from this far beyond its edge

// ctx: from world.js.
export function buildCity({ scene, stage, renderer, lights, tools, Mass, floorY, roofY, wallX }) {
  const { P, placeAt, world } = tools, A = stage.arena, S0 = -80, S1 = A.entryS, DS = 12;
  const END = A.look === 'plaza' ? S1 - 250 : S1;       // where the plaza's own street takes over
  const street = (s) => floorY(s) + LIFT, front = (s) => wallX(s) + PAVEMENT;
  const roofed = (s) => stage.sectionValue(s, 'roof') > 0.5;
  const rnd = seeded(5150);
  const group = new THREE.Group();
  scene.add(group);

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

  const shared = { uGrid: { value: 1 }, uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector3() } };
  // Whether the block at s on this side of the street has its lights, and how it
  // flickers as they go.
  const LIT = `uniform vec3 uCut;
    float ctLit(float s, float side) {
      float cell = floor(s / 31.0 + side * 0.5), mid = (cell + 0.5 - side * 0.5) * 31.0 + (pzHash(vec2(cell, side + 2.0)) - 0.5) * 24.0;
      return min(1.0, step(mid, uCut.x) + step(uCut.y, mid) * step(mid, uCut.z));
    }`;
  const texture = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // --- Heaps ---------------------------------------------------------------------
  // What is on the right has its own, for the side-on camera stands behind it.
  const stone = { [-1]: new Mass(51), 0: new Mass(50), 1: new Mass(52) }, glow = { [-1]: new Mass(54), 0: new Mass(53), 1: new Mass(55) };
  const wreck = new Mass(56), hot = new Mass(57);
  const corners = (s0, s1, x0, x1, y0, y1) => [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];
  const block = (heap, s0, s1, x0, x1, y0, y1, col) => heap.box(corners(s0, s1, Math.min(x0, x1), Math.max(x0, x1), y0, y1), col);
  // A lamp on the grid. Its uv is free, and says where on the grid it is.
  const lamp = (side, s0, s1, x0, x1, y0, y1, col) => {
    const heap = glow[side], from = heap.uv.length;
    block(heap, s0, s1, x0, x1, y0, y1, col);
    for (let i = from; i < heap.uv.length; i += 2) { heap.uv[i] = (s0 + s1) / 2; heap.uv[i + 1] = side; }
  };
  // A box lying any way: its middle, its size, and its turn about each axis in order.
  const E = new THREE.Euler(), V = new THREE.Vector3();
  const piece = (heap, [ms, mx, my], [ls, lx, ly], [roll, yaw, pitch], col) => {
    const pts = [];
    E.set(pitch, yaw, roll);
    for (const y of [-1, 1]) for (const x of [-1, 1]) for (const s of [-1, 1]) { V.set(x * lx / 2, y * ly / 2, -s * ls / 2).applyEuler(E); pts.push(P(ms - V.z, mx + V.x, my + V.y)); }
    heap.box(pts, col);
  };

  // --- The fronts: one long picture down each side, the same way up and the same
  // size as round the plaza, so that the wet street can look up in it.
  const walls = { pos: [], uv: [], nor: [], at: [], index: [] };
  const uOf = (s, side) => (side > 0 ? 0.37 - s / ROUND : s / ROUND + 0.02);
  const first = stage.sections.find((q) => q.kind !== 'tunnel').from;
  const N0 = [0, 0, 0];
  for (const side of [-1, 1]) {
    for (let s = first; s < END; s += DS) {
      const n = Math.min(END, s + DS), x0 = side * front(s), x1 = side * front(n), y0 = street(s), y1 = street(n), k = walls.pos.length / 3;
      const a = P(s, x0, y0), b = P(n, x1, y1), c = P(n, x1, y1 + TALL), d = P(s, x0, y0 + TALL), q = P(s, 0, y0), r = P(s, -side, y0);
      for (let i = 0; i < 3; i++) N0[i] = r[i] - q[i];
      for (const [p, u, v, at] of [[a, uOf(s, side), 0, s], [b, uOf(n, side), 0, n], [c, uOf(n, side), 1, n], [d, uOf(s, side), 1, s]]) { walls.pos.push(...p); walls.uv.push(u, v); walls.nor.push(...N0); walls.at.push(at, side); }
      walls.index.push(...(side < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
      // A ledge over the shops, another high up.
      const bar = (out, h0, h1) => stone[side].box([P(s, x0 - side * out, y0 + h0), P(n, x1 - side * out, y1 + h0), P(s, x0 + side, y0 + h0), P(n, x1 + side, y1 + h0), P(s, x0 - side * out, y0 + h1), P(n, x1 - side * out, y1 + h1), P(s, x0 + side, y0 + h1), P(n, x1 + side, y1 + h1)], STONE);
      bar(1.1, 8.3, 9.1); bar(0.6, 44, 44.7);
    }
    // Where one building ends and the next begins, a pier; signs hung out over
    // the pavement; now and then an awning, or a roof over the door.
    for (let s = first + 14; s < END - 10; s += 34 + rnd() * 16) {
      const x = side * front(s), y = street(s);
      block(stone[side], s - 0.6, s + 0.6, x - side * 1, x + side, y, y + TALL, [0.17 + 0.05 * rnd(), 0.17, 0.18]);
      if (rnd() < 0.8) {
        const at = s + 8 + rnd() * 18, h = 7 + rnd() * 9, b = y + 12 + rnd() * 12, col = SIGNS[Math.floor(rnd() * SIGNS.length)];
        block(stone[side], at - 0.35, at + 0.35, x, x - side * 3.4, b, b + h, DARK);
        for (let j = 0; j < Math.floor(h / 2.6); j++) lamp(side, at - 0.42, at + 0.42, x - side * 0.6, x - side * 3, b + 0.6 + j * 2.6, b + 2.5 + j * 2.6, col.map((v) => v * (0.35 + 0.4 * rnd())));
      }
      if (rnd() < 0.5) { const at = s + 6 + rnd() * 16; block(stone[side], at - 4, at + 4, x, x - side * 2.6, y + 5.6, y + 5.9, STEEL); lamp(side, at - 3.9, at + 3.9, x - side * 2.6, x - side * 2.66, y + 5.6, y + 5.85, COOL); }
    }
    // The end of the tunnel: its walls and roof, and the bank it comes out of.
    if (first > S0) {
      for (let s = S0; s < first; s += DS) {
        const n = Math.min(first, s + DS), w0 = side * wallX(s), w1 = side * wallX(n), y0 = street(s), y1 = street(n), r0 = roofY(s), r1 = roofY(n), mid = P(s, 0, 0);
        stone[side].quad(P(s, w0, y0), P(n, w1, y1), P(n, w1, r1), P(s, w0, r0), STONE, mid);
        stone[0].quad(P(s, w0, r0), P(n, w1, r1), P(n, 0, r1), P(s, 0, r0), [0.14, 0.14, 0.15], mid);
        if (Math.round((s - S0) / DS) % 2 === 0) lamp(side, s + 2, s + 8, side * (wallX(s) * 0.6) - 0.35, side * (wallX(s) * 0.6) + 0.35, r0 - 0.35, r0 - 0.2, [1.5, 1.6, 1.5]);
        block(stone[side], s - 0.4, s + 0.4, w0, w0 - side * 0.5, y0, r0, STEEL);
      }
      const w = wallX(first), y = street(first), r = roofY(first);
      stone[0].quad(P(first, -front(first) - 4, r), P(first, front(first) + 4, r), P(first, front(first) + 4, y + TALL), P(first, -front(first) - 4, y + TALL), STONE, P(first + 50, 0, r));
      stone[side].quad(P(first, side * w, y), P(first, side * (front(first) + 4), y), P(first, side * (front(first) + 4), r), P(first, side * w, r), STONE, P(first + 50, 0, 0));
      block(stone[0], first - 1, first + 0.6, -w - 1, w + 1, r, r + 1.4, COPING);
    }
  }

  // --- The street itself. Its shader is below; `at` is where on it a corner is.
  const road = { pos: [], uv: [], nor: [], at: [], index: [] }, RX = [-1, -0.5, 0, 0.5, 1];
  for (let s = S0, row = 0; s <= S1 + 1e-6; s += DS, row++) {
    const w = roofed(s) && s < first ? wallX(s) : front(s), y = street(s), c = P(s, 0, y), u = P(s, 0, y + 1);
    for (const k of RX) { road.pos.push(...P(s, k * w, y)); road.uv.push(k * w / 26, s / 26); road.nor.push(u[0] - c[0], u[1] - c[1], u[2] - c[2]); road.at.push(k * w, s, w); }
    if (s + DS <= S1 + 1e-6) for (let i = 0; i < RX.length - 1; i++) { const a = row * RX.length + i, b = a + RX.length; road.index.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  // Kerbs, and lines on it: they are what makes the run's speed visible.
  const flat = (s0, s1, x0, x1, col, up = 0.02) => stone[0].quad(P(s0, x0, street(s0) + up), P(s1, x0, street(s1) + up), P(s1, x1, street(s1) + up), P(s0, x1, street(s0) + up), col, P(s0, 0, 1e4));
  for (let s = S0; s < END; s += DS) {
    for (const x of [-4.4, 4.4]) flat(s, s + 5, x - 0.14, x + 0.14, PAINT);
    if (s < first) continue;
    const n = s + DS;
    for (const side of [-1, 1]) {
      const k0 = side * (wallX(s) - 0.9), k1 = side * (wallX(n) - 0.9), y0 = street(s), y1 = street(n);
      stone[side].quad(P(s, k0, y0), P(n, k1, y1), P(n, k1, y1 + 0.32), P(s, k0, y0 + 0.32), COPING, P(s, 0, y0 + 0.2));
      stone[side].quad(P(s, k0, y0 + 0.32), P(n, k1, y1 + 0.32), P(n, k1 + side * 0.5, y1 + 0.32), P(s, k0 + side * 0.5, y0 + 0.32), COPING, P(s, 0, 1e4));
    }
  }
  for (let s = first + 40; s < END; s += 150) for (let x = -9; x <= 9.1; x += 2.25) flat(s, s + 5, x - 0.6, x + 0.6, PAINT);     // crossings

  // --- Street lamps, each with a pool of light under it; and bridges overhead.
  const posts = [], pool = { pos: [], col: [], at: [] };
  const disc = (to, s, x, R, col) => {
    const n = 24;
    for (let k = 0; k < n; k++) {
      const b0 = k / n * TAU, b1 = (k + 1) / n * TAU;
      for (const [r0, r1, l0, l1] of [[0, 0.35, 1, 0.45], [0.35, 1, 0.45, 0]]) {
        for (const [r, b, l] of [[r0, b0, l0], [r0, b1, l0], [r1, b1, l1], [r0, b0, l0], [r1, b1, l1], [r1, b0, l1]]) {
          const q = s + R * r * Math.sin(b);
          to.pos.push(...P(q, x + R * r * Math.cos(b), street(q) + 0.05)); to.col.push(col[0] * l, col[1] * l, col[2] * l); to.at.push(s, Math.sign(x));
        }
      }
    }
  };
  for (let s = first + 22, i = 0; s < END; s += 36, i++) {
    const side = i % 2 ? 1 : -1, x = side * (wallX(s) + 0.6), y = street(s);
    block(stone[side], s - 0.16, s + 0.16, x - 0.16, x + 0.16, y, y + 11, DARK);
    block(stone[side], s - 0.12, s + 0.12, x, x - side * 4, y + 10.7, y + 11, DARK);
    lamp(side, s - 0.45, s + 0.45, x - side * 2, x - side * 4.2, y + 10.5, y + 10.72, SODIUM);
    posts.push({ s, x: x - side * 3.2, y: y + 10.4 });
    disc(pool, s, x - side * 3.4, 13, [0.2, 0.115, 0.045]);
  }
  for (let s = first + 120; s < END - 60; s += 170 + rnd() * 60) {
    const y = street(s) + 25 + rnd() * 12, w = front(s);
    block(stone[0], s - 2.2, s + 2.2, -w, w, y, y + 4.4, DARK); block(stone[0], s - 2.5, s + 2.5, -w, w, y + 4.4, y + 4.9, STEEL);
    for (let x = -w + 1.5; x < w - 3; x += 3.1) if (rnd() < 0.75) lamp(0, s - 2.26, s + 2.26, x, x + 2.4, y + 1.2, y + 3.4, [0.6 * rnd() + 0.2, 0.5, 0.3]);
  }

  // --- The wreckage ------------------------------------------------------------------
  const fires = [], embers = { pos: [], col: [], at: [] };
  const fire = (s, x, y, size) => { fires.push({ s, x, y, size }); disc(embers, s, x, 7 + size * 3, [0.3, 0.1, 0.022]); };
  const edge = (s0, s1, x0, x1, y0, y1, k = 1) => block(hot, s0, s1, x0, x1, y0, y1, HOT.map((v) => v * k));
  for (const o of stage.obstacles) {
    if (o.kind !== 'box') continue;
    const f = floorY(o.s0), { s0, s1, x0, y1 } = o, y0 = Math.max(o.y0, f), ms = (s0 + s1) / 2, len = s1 - s0, T = 0.13;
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
      // Too tall to get over: a gunship on its nose, or trams thrown in a heap.
      // The side of it there is a way past is one upright line, and hot.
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

  // --- Materials ----------------------------------------------------------------------
  const fronts = paintFronts(), stoneTex = texture(paintStone());
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.5, metalness: 0.15 });
  const wreckMat = new THREE.MeshStandardMaterial({ map: stoneTex, vertexColors: true, roughness: 0.55, metalness: 0.4 });
  const hotMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  // Right by the camera an edge has said what it had to, and would only dazzle.
  hotMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvFar = length(mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 0.12 + 0.88 * smoothstep(3.0, 11.0, vFar);');
  };
  const wallMat = new THREE.MeshStandardMaterial({ map: texture(fronts.map), emissiveMap: texture(fronts.lit), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.25, roughness: 0.42, metalness: 0.2 });
  wallMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAt; varying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = aAt;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vOn;\n${NOISE}\n${LIT}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ctLit(vOn.x, vOn.y);');
  };
  // Lamps and the pools under them: on the grid by their own place on it.
  const gridded = (mat, attr) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, shared);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${attr === 'uv' ? '' : `attribute vec2 ${attr};`} varying vec2 vOn;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvOn = ${attr};`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn; uniform vec3 uCut;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 0.02 + 0.98 * min(1.0, step(vOn.x, uCut.x) + step(uCut.y, vOn.x) * step(vOn.x, uCut.z));');
    };
    return mat;
  };
  const glowMat = gridded(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'uv');
  const poolMat = gridded(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 'aAt');
  const emberMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

  // What the wet street shows: the fronts' lights, smaller and softer.
  const seen = canvas(2048, 256);
  seen.filter = 'blur(1px)'; seen.drawImage(fronts.lit, 0, 0, 2048, 256);
  const seenTex = texture(seen.canvas);
  seenTex.wrapT = THREE.ClampToEdgeWrapping;
  const paving = paintPaving();
  const roadMat = new THREE.MeshStandardMaterial({ map: texture(paving.map), normalMap: texture(paving.normal, false), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.45, metalness: 0.05, color: 0x8d929c });
  const roadU = { uSeen: { value: seenTex }, uFire: { value: new THREE.Vector4() } };
  roadMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, roadU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aAt; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = aAt;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uSeen; uniform float uTime; uniform vec3 uEye; varying vec3 vAt;
        ${NOISE}
        ${LIT}
        float ctWet;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ctWet = smoothstep(0.4, 0.6, pzFbm(vAt.xy * 0.07));                  // where the water stands
        diffuseColor.rgb *= (1.0 - 0.45 * ctWet) * (0.75 + 0.5 * pzFbm(vAt.xy * 0.02 + 5.0));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.6, 0.34, ctWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, ctWet * 0.9));')
      // A light low ahead is a sheen on the wet street, not a hole burnt in the picture.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular /= 1.0 + 5.0 * max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.b);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // In the street's own terms: x across it, y up, z along it. The eye is in them too.
          vec3 view = normalize(vec3(vAt.x - uEye.x, -uEye.y, vAt.y - uEye.z));
          vec2 lean = (vec2(pzNoise(vAt.xy * 1.7), pzNoise(vAt.yx * 1.7 + 9.0)) - 0.5) * mix(0.11, 0.014, ctWet);
          vec3 off = reflect(view, normalize(vec3(lean.x, 1.0, lean.y)));
          float side = off.x < 0.0 ? -1.0 : 1.0, run = (side * vAt.z - vAt.x) / (abs(off.x) < 0.002 ? side * 0.002 : off.x);
          float high = off.y * run / ${TALL.toFixed(1)}, hit = vAt.y + off.z * run;
          float u = side > 0.0 ? 0.37 - hit / ${ROUND.toFixed(3)} : hit / ${ROUND.toFixed(3)} + 0.02;
          vec3 got = vec3(0.0);
          float smear = mix(0.085, 0.03, ctWet), lod = mix(3.4, 1.4, ctWet);
          for (int i = -3; i <= 3; i++) { float k = float(i); got += textureLod(uSeen, vec2(u, clamp(high + k * smear * (0.4 + high), 0.002, 0.995)), lod).rgb * (1.0 - abs(k) * 0.2); }
          got *= step(high, 1.0) / 4.6;
          float graze = 1.0 - max(-view.y, 0.0), shine = mix(0.05, 1.0, graze * graze * graze) * mix(0.28, 0.95, ctWet);
          totalEmissiveRadiance += got * 1.15 * ctLit(hit, side) * shine * smoothstep(${(first - 20).toFixed(1)}, ${(first + 20).toFixed(1)}, vAt.y);
        }`);
  };

  // --- Meshes ---------------------------------------------------------------------------
  const add = (m, order = 0) => { m.frustumCulled = false; m.renderOrder = order; group.add(m); return m; };
  const geo = (q, extra = {}) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3));
    if (q.nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3));
    if (q.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2));
    if (q.col) g.setAttribute('color', new THREE.Float32BufferAttribute(q.col, 3));
    if (q.at && extra.at) g.setAttribute('aAt', new THREE.Float32BufferAttribute(q.at, extra.at));
    if (q.index) g.setIndex(q.index);
    return g;
  };
  add(new THREE.Mesh(geo(walls, { at: 2 }), wallMat)); add(new THREE.Mesh(geo(road, { at: 3 }), roadMat));
  add(stone[0].mesh(stoneMat)); add(glow[0].mesh(glowMat)); add(stone[-1].mesh(stoneMat)); add(glow[-1].mesh(glowMat));
  const right = [add(stone[1].mesh(stoneMat)), add(glow[1].mesh(glowMat))];
  add(new THREE.Mesh(geo(pool, { at: 2 }), poolMat), 1);
  if (fires.length) { add(wreck.mesh(wreckMat)); add(hot.mesh(hotMat)); add(new THREE.Mesh(geo(embers), emberMat), 1); }
  const level = P(0, 0, street(0))[1];
  const rainU = { uGrid: { value: 1 }, uTime: shared.uTime, uEye: { value: new THREE.Vector3() } };
  // None falls in the tunnel.
  const mouth = P(first, 0, 0), out = P(first + 1, 0, 0).map((v, i) => v - mouth[i]);
  add(makeRain(rainU, level, rnd, new THREE.Vector4(...out, -out.reduce((sum, v, i) => sum + v * mouth[i], 0))), 4);

  // --- The wave that puts the lights out: a sheet of cold light from front to front.
  const waveMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain; varying vec2 vAt;
      ${NOISE}
      void main() {
        float arcs = pow(1.0 - abs(2.0 * pzFbm(vAt * vec2(0.16, 0.07) + vec2(0.0, -uTime * 3.0)) - 1.0), 9.0);
        float low = exp(-vAt.y * 0.12), a = low * 0.75 + arcs * 0.8 * exp(-vAt.y * 0.035) + 1.6 * exp(-vAt.y * 1.6);
        gl_FragColor = vec4(vec3(0.6, 0.62, 2.1) * a * uGain, 1.0);
      }`,
  });
  const wave = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 60).translate(0, 30, 0), waveMat), 3);
  wave.matrixAutoUpdate = false;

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
  const FOG = [new THREE.Color(0.031, 0.037, 0.055), new THREE.Color(0.009, 0.011, 0.018)], LOW = [new THREE.Color(0.15, 0.115, 0.135), new THREE.Color(0.022, 0.026, 0.042)];
  const SODIUM_C = new THREE.Color(...SODIUM), FLAME = new THREE.Color(1.5, 0.5, 0.11), SPARK = new THREE.Color(2.2, 1.0, 0.3), COLD = new THREE.Color(0.95, 0.75, 2.6);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), POSE = {};
  let clock = 0, lit = 1, flash = 0, next = 7;

  function frame(sim, dt, camera, fx) {
    const p = sim.player, far = sim.mode === 'arena';
    blade.intensity = blaze.intensity = 0;
    if (far) return;                             // the plaza has a light of its own
    clock += dt;
    cutAt(p.s);
    shared.uCut.value.set(cut.ring, cut.from, cut.to); shared.uTime.value = clock % 1000;
    // Round the mech, how much of the city's light there is.
    lit = lerp(lit, (on(p.s + 10) + on(p.s + 60) + on(p.s + 130)) / 3, ease(dt > 0 ? 5 : 1e3, dt || 1));
    rainU.uGrid.value = lit; rainU.uEye.value.copy(camera.position);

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

    // Lightning, now and then, while it is dark.
    flash = Math.max(0, flash - dt * 3.2);
    if (lit < 0.2) { next -= dt; if (next <= 0) { flash = 1; next = Math.random() < 0.35 ? 0.16 : 6 + 7 * Math.random(); } }
    const bolt = flash * flash;

    scene.fog.color.copy(FOG[1]).lerp(FOG[0], lit); scene.fog.near = 50; scene.fog.far = lerp(430, 560, lit);
    scene.fog.color.r += 0.05 * bolt; scene.fog.color.g += 0.06 * bolt; scene.fog.color.b += 0.1 * bolt;
    scene.background.copy(scene.fog.color); skyU.uFog.value.copy(scene.fog.color); skyU.uLow.value.copy(LOW[1]).lerp(LOW[0], lit); skyU.uFlash.value = bolt;
    scene.environmentIntensity = lerp(0.3, 0.62, lit) + 0.8 * bolt;
    renderer.toneMappingExposure = 1.2;
    lights.hemi.color.setRGB(0.5, 0.56, 0.8); lights.hemi.groundColor.setRGB(0.2, 0.15, 0.12); lights.hemi.intensity = lerp(1.3, 1.25, lit) + 3 * bolt;
    lights.key.color.setRGB(0.72, 0.84, 1); lights.rim.color.setRGB(1, 0.72, 0.5);
    M.extractBasis(X, Y, Z);
    lights.key.position.set(0, 0, 0).addScaledVector(X, 0.35).addScaledVector(Y, 0.85).addScaledVector(Z, 0.45);
    lights.rim.position.set(0, 0, 0).addScaledVector(X, -0.5).addScaledVector(Y, 0.25).addScaledVector(Z, -0.8);
    lights.key.intensity = lerp(0.95, 1.15, lit) + 4 * bolt; lights.rim.intensity = lerp(0.08, 1.3, lit); lights.fill.intensity = lerp(0.03, 0.14, lit);
    roadMat.envMapIntensity = lerp(0.25, 0.6, lit);
  }
  return { sky, frame, foe: { tint: 1, lamp: 1 } };
}
