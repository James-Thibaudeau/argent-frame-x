// space.js — stage 4, Dawn Line: a battle in orbit over a planet's dark side,
// and what the path runs through. Out from among our own ships, with theirs
// ahead, flak bursting and fighters crossing far off; through an enemy cruiser
// that our ships blow apart as the mech comes up to it, its two sides drifting
// off and its middle adrift in the way (wreck.js); between two ships of the line trading
// broadsides across the tube; along the enemy flagship's flank, a wall of
// armour with its bays lit; at a cracked plate in its hull; through its decks
// to the relay hall (hall.js); and from the hall's far door down its spine,
// with the fire behind, through the launch bay and out into the sunrise. The
// flagship is drawn whole: its bow, the well over its back, and the main hull
// in tiers up to its bridge, with wings, guns, engines and running lights.
// world.js calls buildSpace for a stage whose `look` is 'space'.
//
// In open space nothing walls the tube in, and nothing is drawn to: where the
// mech comes near an edge of the way that nothing stands at, a patch of grid
// shows there and fades as it goes back, as a pilot's display would show it.
// Fighters of both sides fly round the way: wingmen with the mech as it sets
// out, who break off one by one into the fight, and pairs, one on the other's
// tail, firing. The broadside's batteries are guns on the two
// lines of battle either side of the crossfire, hotter at the mouth through
// their count, then firing across at the ship opposite; the plates are drawn
// until they break, their cracks
// brighter the less there is left of them. The sky is one sphere: stars, the
// planet's dark limb below with its cities' lights, and the sun coming up
// over the limb ahead, a little more the further the path has gone.
//
// Everything is placed in path coordinates, and made once.

import * as THREE from 'three';

import { CFG } from '../config.js';
import { gapHalfWidth, gapHalfHeight, gapMidY } from '../sim.js';
import { batteryAt } from '../broadside.js';
import { fireBehind } from '../escape.js';
import { buildWreck, WRECK_LOOKS } from './wreck.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear: hulls well under 1, lights over it.
const OURS = [0.24, 0.26, 0.3], THEIRS = [0.15, 0.12, 0.13], FLAG = [0.13, 0.115, 0.125], WRECK = [0.12, 0.115, 0.115], CHAR = [0.05, 0.045, 0.045];
const STEEL = [0.28, 0.28, 0.32], RIB = [0.2, 0.2, 0.24], DECK = [0.16, 0.16, 0.19], HAZARD = [0.5, 0.36, 0.06];
const COOL = [0.3, 1.1, 1.6], RED = [2.2, 0.25, 0.12], AMBER = [2.0, 0.95, 0.22], HOT = [2.6, 0.8, 0.15], WHITE = [1.8, 1.8, 1.9], ENGINE = [0.5, 1.2, 2.6], FOE_ENGINE = [2.4, 0.5, 0.2];

// The light of each kind of place: fog, exposure and the scene's lamps.
const LIGHT = {
  line: { fog: [0.004, 0.007, 0.016], near: 400, far: 3200, hemi: 0.85, key: 1.3, rim: 1.2, fill: 0.3, env: 0.7 },
  wreck: { fog: [0.006, 0.006, 0.014], near: 350, far: 3000, hemi: 0.8, key: 1.25, rim: 1.3, fill: 0.3, env: 0.65 },
  crossfire: { fog: [0.008, 0.006, 0.016], near: 400, far: 3200, hemi: 0.85, key: 1.3, rim: 1.3, fill: 0.3, env: 0.7 },
  flank: { fog: [0.006, 0.008, 0.016], near: 700, far: 5200, hemi: 0.8, key: 1.4, rim: 1.1, fill: 0.3, env: 0.65 },
  breach: { fog: [0.008, 0.008, 0.016], near: 600, far: 4600, hemi: 0.8, key: 1.4, rim: 1.1, fill: 0.3, env: 0.65 },
  decks: { fog: [0.018, 0.016, 0.022], near: 60, far: 640, hemi: 0.8, key: 0.7, rim: 0.8, fill: 0.2, env: 0.5 },
  spine: { fog: [0.014, 0.008, 0.008], near: 50, far: 520, hemi: 0.6, key: 0.5, rim: 0.7, fill: 0.15, env: 0.4 },
  bay: { fog: [0.016, 0.012, 0.014], near: 90, far: 900, hemi: 0.8, key: 0.8, rim: 1.0, fill: 0.2, env: 0.5 },
  out: { fog: [0.05, 0.05, 0.08], near: 600, far: 4000, hemi: 1.2, key: 2.6, rim: 1.0, fill: 0.35, env: 0.9 },
};

export function buildSpace({ scene, stage, renderer, lights, tools, Mass, solid, glow, seg, corners, block, lamp, floorY, roofY, wallX, doors, solidMat, glowMat }) {
  const { P, placeAt, world } = tools, A = stage.arena, out = stage.out;
  const END = out ? out.to + 200 : A.entryS;
  let seed = 4343;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const lookOf = (q) => q.look || q.kind;
  const lookAt = (s) => lookOf(stage.sections[stage.sectionIndex(s)]);
  // The path as the places it runs through: [from, to] of each look. Nothing
  // of the path is drawn inside the hall itself (entryS to exitS).
  const spans = {};
  stage.sections.forEach((q, i) => {
    const a = i ? q.from : -200, b = stage.sections[i + 1] ? stage.sections[i + 1].from : q.out ? END : A.entryS;
    (spans[lookOf(q)] ||= []).push([a, Math.min(b, q.out ? END : A.entryS)]);
  });
  const each = (look, fn) => { for (const [a, b] of spans[look] || []) fn(a, b); };
  const wall = (s) => stage.sectionValue(s, 'wall'), roofed = (s) => stage.sectionValue(s, 'roof') > 0.5;

  // A surface swept along the path between two edges, each (s) => [x, y].
  const strip = (heap, s0, s1, edgeA, edgeB, look, col, ds = 8) => {
    let pa = null, pb = null;
    for (let s = s0; s <= s1 + 1e-6; s += ds) {
      const ea = edgeA(s), eb = edgeB(s), a = P(s, ea[0], ea[1]), b = P(s, eb[0], eb[1]);
      if (pa) heap.quad(pa, pb, b, a, col, P(s, look[0], look[1]));
      pa = a; pb = b;
    }
  };
  // Something long along the path, in pieces short enough to follow it round
  // its curves: one box from end to end would cut across the way where it bends.
  const along = (s0, s1, fn, ds = 16) => { for (let s = s0; s < s1 - 1e-6; s += ds) fn(s, Math.min(s + ds, s1)); };
  // A long ship lying along the path: hull, stepped prow (three steps, each
  // `prow` long), a tower, guns and engines; its lamps in its side's colour.
  // team: 'ours' | 'theirs'.
  const ship = (s0, len, x, y, w, h, team, prow = len * 0.07) => {
    const col = team === 'ours' ? OURS : THEIRS, lit = team === 'ours' ? COOL : RED, burn = team === 'ours' ? ENGINE : FOE_ENGINE;
    along(s0, s0 + len, (a, b) => block(a, b, x - w, x + w, y - h, y + h, col));
    for (let k = 1; k <= 3; k++) {
      const f = 1 - k * 0.22;
      block(s0 + len + (k - 1) * prow, s0 + len + k * prow, x - w * f, x + w * f, y - h * f, y + h * f * 0.9, col);
    }
    along(s0 + len * 0.18, s0 + len * 0.42, (a, b) => block(a, b, x - w * 0.35, x + w * 0.35, y + h, y + h * 2.1, col.map((v) => v * 1.15)));
    lamp(s0 + len * 0.36, s0 + len * 0.42, x - w * 0.36, x + w * 0.36, y + h * 1.8, y + h * 1.9, lit);
    for (let s = s0 + len * 0.5; s < s0 + len * 0.95; s += len * 0.12) block(s, s + len * 0.05, x - w * 0.25, x + w * 0.25, y + h, y + h * 1.4, STEEL);
    for (const side of [-1, 1]) {
      along(s0 + len * 0.05, s0 + len * 0.95, (a, b) => lamp(a, b, x + side * (w + 0.05) - 0.03, x + side * (w + 0.05) + 0.03, y + h * 0.3, y + h * 0.34, lit.map((v) => v * 0.6)));
      for (let s = s0 + 4; s < s0 + len - 4; s += 7) if (rnd() < 0.6) lamp(s, s + 2.2, x + side * (w + 0.02) - 0.02, x + side * (w + 0.02) + 0.02, y - h * 0.3, y - h * 0.2, [1.0, 0.8, 0.5]);
      glow.box(corners(s0 - 1.2, s0, x + side * w * 0.45 - w * 0.25, x + side * w * 0.45 + w * 0.25, y - h * 0.45, y + h * 0.45), burn);
    }
    return { s: s0 + len / 2, x, y, len, w, h, team };
  };

  // --- The battle line: our ships round the start, theirs far ahead, and both
  // fleets standing off along the way, under and over it.
  const ships = [], cruiser = (stage.cues || []).find((c) => c.type === 'cruiser');
  each('line', (a, b) => {
    for (let s = a - 200; s < b + 400; s += 140 + rnd() * 120) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.3) continue;
        const big = rnd() < 0.3, len = big ? 160 + rnd() * 80 : 60 + rnd() * 50, w = len * 0.08, h = len * 0.06;
        // Alongside the cruiser, out past where its sides drift to.
        const off = cruiser && s + len > cruiser.s - 40 ? 360 : 110;
        ships.push(ship(s, len, side * (off + rnd() * 260), -70 + rnd() * 150, w, h, s < 700 ? 'ours' : rnd() < 0.5 ? 'ours' : 'theirs'));
      }
    }
  });
  // Both fleets round the wreck too, standing well off: its sides drift out a long way.
  each('wreck', (a, b) => {
    for (let s = a; s < b + 200; s += 150 + rnd() * 130) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.35) continue;
        const big = rnd() < 0.25, len = big ? 160 + rnd() * 80 : 60 + rnd() * 50;
        ships.push(ship(s, len, side * (360 + rnd() * 240), -80 + rnd() * 170, len * 0.08, len * 0.06, rnd() < 0.55 ? 'ours' : 'theirs'));
      }
    }
  });
  // --- Crossfire: two lines of battle either side of the way, ours on the
  // left and theirs on the right, ship after ship, trading broadsides across
  // it. Their inner sides are lined with guns; a battery (stage.batteries) is a
  // bigger one, or a column of them for a curtain, on one ship, firing across
  // at the ship opposite: ours and theirs by turns. One ship ends and the next
  // begins only where no battery is. The two lines stand well off, a long
  // shot apart, and are big enough to be capital ships at that distance; ours
  // stands out past the flagship's bow coming in at the end (the flank, below).
  const XF = { x: 0, w: 40, h: 45, y: -8 };
  { const [ca, cb] = (spans.crossfire || [[0, 0]])[0]; XF.x = wallX((ca + cb) / 2) + 230; }
  const batteryGuns = (q, i) => {
    const from = i % 2 ? 1 : -1, hh = stage.tubeHH(q.s);
    const y0 = q.curtain ? -hh - 1.5 : q.y0, y1 = q.curtain ? hh + 1.5 : q.y1, n = q.curtain ? 4 : 1;
    const band = (y1 - y0) / n, size = clamp(band * 0.42, 2, 3.4);
    const face = from * (XF.x - XF.w), muzzle = face - from * size * 4.6, target = -face;
    return { from, y0, y1, n, band, size, face, muzzle, target, guns: Array.from({ length: n }, (_, k) => y0 + (k + 0.5) * band) };
  };
  // A gun on a ship's inner face at side * (XF.x - XF.w), its barrel across the
  // way: a housing out from the hull, the barrel, and a collar at its mouth.
  const sideGun = (s, side, y, size, col = STEEL) => {
    const face = side * (XF.x - XF.w), out = -side, X = (k) => face + out * k * size;
    const box = (s0, s1, xa, xb, y0, y1, c) => block(s0, s1, Math.min(xa, xb), Math.max(xa, xb), y0, y1, c);
    box(s - size * 1.5, s + size * 1.5, X(0), X(1.7), y - size * 0.95, y + size * 0.95, col.map((v) => v * 0.8));
    box(s - size * 1.1, s + size * 1.1, X(1.7), X(2.1), y - size * 0.7, y + size * 0.7, col);
    box(s - size * 0.42, s + size * 0.42, X(2.1), X(4.3), y - size * 0.42, y + size * 0.42, col.map((v) => v * 1.2));
    box(s - size * 0.55, s + size * 0.55, X(4.0), X(4.6), y - size * 0.55, y + size * 0.55, col.map((v) => v * 0.7));
  };
  each('crossfire', (a, b) => {
    const B = stage.batteries || [];
    for (const side of [-1, 1]) {
      const team = side < 0 ? 'ours' : 'theirs', X = side * XF.x, end = b - (side < 0 ? 260 : 240), prow = 18;
      let s = a - (side < 0 ? 120 : 50);
      while (s < end - 120) {
        // Its prow and the gap after it clear of every battery: a battery fires from one hull at another.
        const gap = 40 + rnd() * 40, open = (e) => B.every((q) => q.s < e - 30 || q.s > e + 3 * prow + gap + 30);
        let e = Math.min(end, s + 360 + rnd() * 200);
        while (e < end && !open(e)) e += 10;
        e = Math.min(e, end);
        ships.push(ship(s, e - s, X, XF.y, XF.w, XF.h, team, prow));
        // Its broadside: guns down its inner face, two rows, clear of the batteries'.
        for (let g = s + 20; g < e - 12; g += 34 + rnd() * 10) {
          if (B.some((q) => Math.abs(q.s - g) < 24)) continue;
          for (const y of [XF.y - XF.h * 0.55, XF.y - XF.h * 0.1, XF.y + XF.h * 0.4]) if (rnd() < 0.8) sideGun(g, side, y, 2.2);
        }
        s = e + 3 * prow + gap;
      }
    }
    B.forEach((q, i) => {
      const g = batteryGuns(q, i);
      for (const y of g.guns) sideGun(q.s, g.from, y, g.size, STEEL.map((v) => v * 1.1));
      // The mounting the column stands on.
      if (g.n > 1) block(q.s - g.size * 1.9, q.s + g.size * 1.9, Math.min(g.face, g.face - g.from * 0.8), Math.max(g.face, g.face - g.from * 0.8), g.y0 - 2, g.y1 + 2, STEEL.map((v) => v * 0.6));
    });
    for (let s = a; s < b; s += 200 + rnd() * 160) for (const side of [-1, 1]) if (rnd() < 0.6) ships.push(ship(s, 50 + rnd() * 60, side * (360 + rnd() * 300), -90 + rnd() * 200, 4, 3, side < 0 ? 'ours' : 'theirs'));
  });

  // --- The cruiser in the wreck, whole and then not (wreck.js).
  const wreck = buildWreck({ scene, stage, tools, Mass, corners, solidMat, glowMat, ships });

  // --- The flagship, from its bow to its stern. All of it but its face looks
  // back down the way, so what is drawn is what faces the mech: fronts,
  // slopes, and what stands up against the sky.
  //
  // Its bow, along the flank: a wall of armour down the left of the way and
  // far above and below it, its bays lit, gun mounts along its shoulder, its
  // top sweeping down at the end into the well over the ship's back. That well
  // is the breach, and the main hull rises at the end of it: the face, with
  // the hole the mech blows in it, and behind that tiers stepping back and up
  // to the bridge, wings either side with the engines at their ends, and the
  // keel under it all. The decks, the hall and the spine are in a channel
  // through the main hull; the launch bay's mouth is its stern. Its running
  // lights take no fog, so the ship is lit from a long way off.
  const FLAGSHIP = { port: -280, low: -260, top: 240 };         // the bow's port side, keel and top
  const CORE = { x: 280, lo: -220, hi: 150 }, CHANNEL = { x: 130, lo: -25, hi: 75 };
  const marks = new Mass(4401), strobes = [new Mass(4402), new Mass(4403)], dots = [[], [], []];   // dots: steady, and each strobe's beat
  // Its top edges, where the light of the sun coming up behind it catches them.
  const edges = [];
  const edge = (s0, x0, y0, s1, x1, y1) => edges.push(...P(s0, x0, y0), ...P(s1, x1, y1));
  const MARK = [2.2, 0.22, 0.1], STROBE = [2.6, 2.6, 2.8], BRIDGE = [1.0, 0.82, 0.55], PORT = [1.0, 0.7, 0.4], PORT_COLD = [0.45, 0.62, 1.0];
  // A solid between two cross-sections along the path, at s0 and at s1: each
  // is four [x, y] corners, low left, low right, high left, high right.
  const shape = (s0, q0, s1, q1, col) => solid.box([P(s0, ...q0[0]), P(s1, ...q1[0]), P(s0, ...q0[1]), P(s1, ...q1[1]), P(s0, ...q0[2]), P(s1, ...q1[2]), P(s0, ...q0[3]), P(s1, ...q1[3])], col);
  const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  // As wide as x0 to x1, in by `top` at y1 and by `bottom` at y0.
  const trap = (x0, x1, y0, y1, top = 0, bottom = 0) => [[x0 + bottom, y0], [x1 - bottom, y0], [x0 + top, y1], [x1 - top, y1]];
  const prism = (s0, s1, q, col) => shape(s0, q, s1, q, col);
  // A running light, a cube of side z; a strobe flashes, on one of two beats.
  const dot = (list, s, x, y, z, col) => list.push(P(s, x, y), col, z);
  const mark = (s, x, y, z = 4, col = MARK) => { marks.box(corners(s - z / 2, s + z / 2, x - z / 2, x + z / 2, y - z / 2, y + z / 2), col); dot(dots[0], s, x, y, z * 2.2, col); };
  const strobe = (s, x, y, beat, z = 5) => { strobes[beat].box(corners(s - z / 2, s + z / 2, x - z / 2, x + z / 2, y - z / 2, y + z / 2), STROBE); dot(dots[1 + beat], s, x, y, z * 3, STROBE); };
  // A gun turret on a deck at height y, its three barrels laid down the way. z: its size.
  const gun = (s, x, y, z) => {
    block(s - 0.5 * z, s + 0.5 * z, x - 0.5 * z, x + 0.5 * z, y, y + 0.16 * z, STEEL.map((v) => v * 0.45));
    shape(s - 0.5 * z, rect(x - 0.34 * z, x + 0.34 * z, y + 0.16 * z, y + 0.42 * z), s + 0.62 * z, rect(x - 0.48 * z, x + 0.48 * z, y + 0.16 * z, y + 0.6 * z), FLAG.map((v) => v * 1.5));
    for (const k of [-1, 0, 1]) block(s - 2.2 * z, s - 0.48 * z, x + k * 0.2 * z - 0.045 * z, x + k * 0.2 * z + 0.045 * z, y + 0.27 * z, y + 0.36 * z, STEEL.map((v) => v * 0.55));
    lamp(s - 0.51 * z, s - 0.5 * z, x - 0.3 * z, x + 0.3 * z, y + 0.4 * z, y + 0.41 * z, RED.map((v) => v * 0.35));
  };
  // A mast from y0 to y1, with yards across it and a light at its tip.
  const mast = (s, x, y0, y1, beat) => {
    block(s - 0.9, s + 0.9, x - 0.9, x + 0.9, y0, y1, STEEL.map((v) => v * 0.6));
    for (let k = 1; k <= 3; k++) { const y = y0 + (y1 - y0) * (0.25 + k * 0.17), w = 12 - k * 3; block(s - 0.5, s + 0.5, x - w, x + w, y, y + 0.8, STEEL.map((v) => v * 0.6)); mark(s, x - w, y, 2.4); mark(s, x + w, y, 2.4); }
    if (beat === undefined) mark(s, x, y1 + 2, 4.5); else strobe(s, x, y1 + 2, beat);
  };
  // A plate standing d off a front that is at(x, y) along the path there, so
  // that the front can lean back, or be cut back at an angle.
  const slab = (heap, at, x0, x1, y0, y1, d, col) => heap.box([
    P(at(x0, y0) - d, x0, y0), P(at(x0, y0), x0, y0), P(at(x1, y0) - d, x1, y0), P(at(x1, y0), x1, y0),
    P(at(x0, y1) - d, x0, y1), P(at(x0, y1), x0, y1), P(at(x1, y1) - d, x1, y1), P(at(x1, y1), x1, y1)], col);
  const flat = (s) => () => s, leans = (s0, back, y0, y1) => (x, y) => s0 + (back * (y - y0)) / (y1 - y0);
  // The front of a part of the flagship, facing the mech: plates of armour
  // standing off it, and lines of lit ports along its decks (heights in
  // `decks`), with a bay lit inside now and then. keep(x0, x1, y0, y1): false
  // for a plate that must not be there; red(x): where it is painted.
  const face = (at, x0, x1, y0, y1, { keep = () => true, decks = [], red = () => false } = {}) => {
    for (let y = y0; y < y1 - 4;) {
      const h = Math.min(y1 - y, 20 + rnd() * 18);
      for (let x = x0; x < x1 - 4;) {
        const w = Math.min(x1 - x, 26 + rnd() * 44), d = 0.6 + rnd() * 2.4;
        if (keep(x, x + w, y, y + h)) {
          slab(solid, at, x + 0.35, x + w - 0.35, y + 0.35, y + h - 0.35, d, red(x + w / 2) ? [0.2, 0.045, 0.04] : FLAG.map((v) => v * (0.85 + rnd() * 0.5)));
          const deck = decks.find((q) => q > y + 2 && q < y + h - 3);
          if (deck !== undefined) {
            const col = rnd() < 0.15 ? PORT_COLD : PORT, gain = 0.35 + 0.3 * rnd();
            for (let px = x + 2.5; px + 2.4 < x + w - 2; px += 4.2) if (rnd() < 0.85) slab(glow, at, px, px + 2.4, deck, deck + 1.3, d + 0.1, col.map((v) => v * gain));
          } else if (rnd() < 0.06 && w > 24 && h > 22) {
            slab(glow, at, x + 4, x + w - 4, y + 4.4, y + h - 6, d + 0.05, [0.4, 0.3, 0.2]);
            slab(glow, at, x + 4, x + w - 4, y + 4, y + 4.4, d + 0.08, AMBER.map((v) => v * 0.6));
          }
        }
        x += w;
      }
      y += h;
    }
  };

  // The bow: its point, then its side all along the flank.
  each('flank', (a, b) => {
    // Its point comes in between the way and our own ship of the line, whose prow ends at a - 206 out past it
    // (crossfire, above), and after the last battery fires across (stage.js).
    const x0 = (s) => -wallX(s), point = a - 320, mid = a - 140, full = a + 100, end = b + 20;
    const top = (s) => FLAGSHIP.top - 200 * smooth((s - (end - 320)) / 320);
    shape(point, rect(-180, -120, -50, 50), mid, rect(-250, -90, -190, 170), FLAG.map((v) => v * 1.15));
    shape(mid, rect(-250, -90, -190, 170), full, rect(FLAGSHIP.port, x0(full), FLAGSHIP.low, FLAGSHIP.top), FLAG);
    mark(point - 2, -120, 50, 5); mark(point - 2, -120, -50, 5); strobe(point - 2, -180, 50, 0);
    for (const [s, x, y] of [[mid, -90, 170], [mid, -90, -190], [full, x0(full), FLAGSHIP.low]]) mark(s, x + 2, y, 4.5);
    strip(solid, full, end, (s) => [x0(s), FLAGSHIP.low], (s) => [x0(s), top(s)], [0, 0], FLAG, 12);
    edge(point, -120, 50, mid, -90, 170); edge(mid, -90, 170, full, x0(full), FLAGSHIP.top);
    edge(point, -120, -50, mid, -90, -190); edge(mid, -90, -190, full, x0(full), FLAGSHIP.low);
    for (let s = full; s < end; s += 12) edge(s, x0(s) + 0.2, top(s), s + 12, x0(s + 12) + 0.2, top(s + 12));
    for (let s = full; s < b; s += 30) {
      // Belts of armour, each standing a little off the one under it.
      for (let y = FLAGSHIP.low + 10; y + 36 < Math.min(top(s), top(s + 28)); y += 40) {
        const d = 0.8 + rnd() * 2.4;
        block(s, s + 28, x0(s), x0(s) + d * 0.6, y, y + 36, FLAG.map((v) => v * (0.9 + rnd() * 0.3)));
        if (rnd() < 0.08) { // a bay, lit inside
          lamp(s + 4, s + 22, x0(s) + d * 0.6, x0(s) + d * 0.6 + 0.05, y + 6, y + 30, [0.6, 0.45, 0.3]);
          lamp(s + 4, s + 22, x0(s) + d * 0.6, x0(s) + d * 0.6 + 0.06, y + 5.6, y + 6, AMBER);
        } else if (rnd() < 0.3) for (let k = 0; k < 6; k++) lamp(s + 3 + k * 4, s + 4.6 + k * 4, x0(s) + d * 0.6, x0(s) + d * 0.6 + 0.05, y + 20, y + 21, [1.0, 0.75, 0.45]);
      }
      if (Math.round(s / 30) % 5 === 0) lamp(s, s + 28, x0(s) + 0.1, x0(s) + 0.15, -0.2, 0.2, RED.map((v) => v * 0.7));
      if (Math.round(s / 30) % 4 === 0) mark(s, x0(s) + 1.5, top(s) - 3, 3.5);
    }
    // Along its shoulder, standing out over the edge so they show from below:
    // gun mounts, and masts with lights at their tips.
    for (let s = full + 150, i = 0; s < end - 420; s += 230 + rnd() * 120, i++) {
      const x = x0(s), y = top(s);
      block(s - 13, s + 13, x - 10, x + 6, y - 16, y, FLAG.map((v) => v * 1.3));
      gun(s, x - 2, y, 20);
      if (i % 2) mast(s + 40, x + 1.5, y, y + 70 + rnd() * 40, i % 4 === 1 ? 1 : undefined);
    }
  });

  // The well over its back, at the breach: the back under the way, the hull
  // under that, and the main hull's face across the end of it.
  const breach = (spans.breach || [])[0], bay = (spans.bay || [])[0];
  if (breach) {
    const [a, b] = breach, dip = (s) => floorY(s) - (s - a) * 0.02;
    // The face comes to a point round the hole, and its sides are cut back to
    // its corners; the rest of the hull begins where they end.
    const f = b, m = bay ? bay[1] : f + 2700, POINT = 44, CUT = 170, F0 = f - 2, F1 = F0 + CUT + 8;
    const vAt = (x) => F0 + CUT * clamp((Math.abs(x) - POINT) / (CORE.x - POINT), 0, 1);
    strip(solid, a, F1, (s) => [-CORE.x, dip(s)], (s) => [CORE.x, dip(s)], [0, 1e4], FLAG.map((v) => v * 1.2), 10);
    const top = dip(a) - 0.6, OUT = 150, low = a - OUT;
    solid.box([P(low, -CORE.x, CORE.lo), P(F1, -CORE.x, CORE.lo), P(low, CORE.x, CORE.lo), P(F1, CORE.x, CORE.lo), P(a, -CORE.x, top), P(F1, -CORE.x, dip(F1) - 0.6), P(a, CORE.x, top), P(F1, CORE.x, dip(F1) - 0.6)], FLAG);
    prism(low, F1, trap(-CORE.x, CORE.x, FLAGSHIP.low, CORE.lo, 0, 40), FLAG.map((v) => v * 0.9));
    face(leans(low, OUT, CORE.lo, top), -CORE.x, CORE.x, CORE.lo, top - 0.4, { keep: (x0) => x0 > -wallX(a) - 4, decks: [-196, -150, -104, -58] });
    for (const side of [-1, 1]) { mark(a - 2, side * CORE.x, top - 2); mark(low - 2, side * CORE.x, CORE.lo); mark(low - 2, side * (CORE.x - 40), FLAGSHIP.low + 2); edge(a, side * CORE.x, top, low, side * CORE.x, CORE.lo); }
    edge(a, -CORE.x, top, a, -wallX(a), top); edge(a, wallX(a), top, a, CORE.x, top);
    for (let s = a; s < b; s += 40) for (let x = -240; x < 240; x += 40) {
      if (Math.abs(x) < wallX(s) + 4) continue;
      block(s + 2, s + 30 + rnd() * 6, x + 2, x + 34, floorY(s), floorY(s) + 1 + rnd() * 5, FLAG.map((v) => v * (1 + rnd() * 0.4)));
      if (rnd() < 0.3) lamp(s + 4, s + 6, x + 10, x + 12, floorY(s) + 6.2, floorY(s) + 6.6, rnd() < 0.5 ? RED : WHITE);
    }
    for (let s = a; s < b; s += 16) for (const side of [-1, 1]) lamp(s, s + 6, side * (wallX(s) + 1) - 0.2, side * (wallX(s) + 1) + 0.2, floorY(s) + 0.05, floorY(s) + 0.12, AMBER.map((v) => v * 0.6));
    for (const [s, x] of [[a + 220, -170], [a + 220, 170], [a + 430, -120], [a + 430, 190]]) gun(s, x, floorY(s) + 4, 22);

    // The main hull, from its face to the launch bay's mouth at its stern.
    const hw = wallX(f) + 0.5, hh = roofY(f) + 0.5, lo = floorY(f) - 0.5, clear = (x0, x1, y0, y1) => x1 < -hw - 3 || x0 > hw + 3 || y1 < lo - 3 || y0 > hh + 3;
    for (const [x0, x1, y0, y1] of [[-POINT, -hw, CORE.lo, CORE.hi], [hw, POINT, CORE.lo, CORE.hi], [-hw, hw, hh, CORE.hi], [-hw, hw, CORE.lo, lo]]) block(F0, F1, x0, x1, y0, y1, FLAG);
    for (const side of [-1, 1]) {
      const [j0, j1] = side > 0 ? [POINT, CORE.x] : [-CORE.x, -POINT];
      solid.box([P(vAt(j0), j0, CORE.lo), P(F1, j0, CORE.lo), P(vAt(j1), j1, CORE.lo), P(F1, j1, CORE.lo), P(vAt(j0), j0, CORE.hi), P(F1, j0, CORE.hi), P(vAt(j1), j1, CORE.hi), P(F1, j1, CORE.hi)], FLAG);
    }
    // Behind it, the hull round the channel the decks, the hall and the spine are in.
    for (const [x0, x1, y0, y1] of [[-CORE.x, -CHANNEL.x, CHANNEL.lo, CHANNEL.hi], [CHANNEL.x, CORE.x, CHANNEL.lo, CHANNEL.hi], [-CORE.x, CORE.x, CHANNEL.hi, CORE.hi], [-CORE.x, CORE.x, CORE.lo, CHANNEL.lo]]) block(F1, m - 4, x0, x1, y0, y1, FLAG);
    const decks = [-196, -150, -104, -58, -12, 34, 80, 126], stripe = (x) => Math.abs(Math.abs(x) - 214) < 14;
    face(vAt, -CORE.x, -POINT, CORE.lo, CORE.hi, { decks, red: stripe });
    face(vAt, -POINT, POINT, CORE.lo, CORE.hi, { keep: clear, decks });
    face(vAt, POINT, CORE.x, CORE.lo, CORE.hi, { decks, red: stripe });
    edge(vAt(CORE.x), -CORE.x, CORE.hi, F0, -POINT, CORE.hi); edge(F0, -POINT, CORE.hi, F0, POINT, CORE.hi); edge(F0, POINT, CORE.hi, vAt(CORE.x), CORE.x, CORE.hi);
    for (const side of [-1, 1]) { edge(vAt(CORE.x), side * CORE.x, CORE.lo, vAt(CORE.x), side * CORE.x, CORE.hi); edge(F0, side * POINT, CORE.lo, F0, side * POINT, CORE.hi); edge(F1, side * CORE.x, CORE.hi, F1, side * (CORE.x - 40), 190); }
    edge(F1, -CORE.x + 40, 190, F1, CORE.x - 40, 190);
    // Its edges cut off above and below, and the keel.
    prism(F1, m - 60, trap(-CORE.x, CORE.x, CORE.hi, 190, 40), FLAG.map((v) => v * 1.1));
    prism(F1, m - 60, trap(-CORE.x, CORE.x, FLAGSHIP.low, CORE.lo, 0, 40), FLAG.map((v) => v * 0.9));
    face(flat(F1), -CORE.x + 40, CORE.x - 40, CORE.hi, 186, { decks: [168] });
    shape(F1, rect(-60, 60, -272, FLAGSHIP.low), F1 + 180, rect(-110, 110, -300, FLAGSHIP.low), FLAG.map((v) => v * 0.8));
    prism(F1 + 180, m - 400, rect(-110, 110, -300, FLAGSHIP.low), FLAG.map((v) => v * 0.8));
    // The hole: a lit frame, the way in.
    for (const [x0, x1, y0, y1] of [[-hw - 2, hw + 2, hh, hh + 1.2], [-hw - 2, hw + 2, lo - 1.2, lo], [-hw - 2, -hw - 0.8, lo, hh], [hw + 0.8, hw + 2, lo, hh]]) lamp(F0 - 0.2, F0, x0, x1, y0, y1, AMBER.map((v) => v * 0.45));
    for (const x of [-hw - 1.4, hw + 1.4]) for (const y of [lo - 0.6, hh + 0.6]) mark(F0 - 1, x, y, 2.4);
    // Lights along its top edge, down its point, and at its corners.
    for (let x = -CORE.x + 24; x <= CORE.x - 24 + 1e-6; x += 46) mark(vAt(x) - 1.5, x, CORE.hi, 3.5);
    for (let y = CORE.lo + 20; y < CORE.hi; y += 60) for (const x of [-POINT, POINT]) mark(F0 - 1.5, x, y, 3);
    for (const side of [-1, 1]) {
      for (const y of [CORE.hi, CORE.lo, 190]) mark(vAt(CORE.x) - 2, side * (y === 190 ? CORE.x - 40 : CORE.x), y, 5);
      strobe(F1 - 2, side * (CORE.x - 40), 190, side > 0 ? 0 : 1);
    }

    // Tiers, stepping back and up to the bridge: each narrower at its top
    // than at its foot, its front leaning well back.
    // tier(s0, back, s1, w0, w1, y0, y1): from s0 (its foot) to s1, half as
    // wide as w0 at its foot and w1 at its top; its top edge `back` behind its foot.
    const tier = (s0, back, s1, w0, w1, y0, y1, col) => solid.box([P(s0, -w0, y0), P(s1, -w0, y0), P(s0, w0, y0), P(s1, w0, y0), P(s0 + back, -w1, y1), P(s1, -w1, y1), P(s0 + back, w1, y1), P(s1, w1, y1)], col);
    const within = (w0, w1, y0, y1) => (x0, x1, ya, yb) => Math.max(Math.abs(x0), Math.abs(x1)) <= w0 + (w1 - w0) * ((Math.max(ya, yb) - y0) / (y1 - y0)) + 0.5;
    const T2 = F1 + 30, T3 = T2 + 150, TOWER = f + 640;
    tier(T2, 64, m - 300, 214, 168, 190, 270, FLAG.map((v) => v * 1.05));
    face(leans(T2, 64, 190, 270), -214, 214, 190, 270, { keep: within(214, 168, 190, 270), decks: [206, 232, 256], red: (x) => Math.abs(x) < 16 });
    tier(T3, 44, m - 560, 140, 104, 270, 330, FLAG);
    face(leans(T3, 44, 270, 330), -140, 140, 270, 330, { keep: within(140, 104, 270, 330), decks: [288, 312] });
    for (const side of [-1, 1]) {
      mark(T2 + 62, side * 168, 270, 4.5); mark(T2 - 1, side * 214, 190, 3.5); mark(T3 + 42, side * 104, 330, 4.5); mark(T3 - 1, side * 140, 270, 3.5);
      edge(T2, side * 214, 190, T2 + 64, side * 168, 270); edge(T3, side * 140, 270, T3 + 44, side * 104, 330);
    }
    edge(T2 + 64, -168, 270, T2 + 64, 168, 270); edge(T3 + 44, -104, 330, T3 + 44, 104, 330);
    // The bridge: low and wide, with a band of light across its front and its
    // wings out either side; masts behind.
    tier(TOWER, 56, TOWER + 360, 86, 62, 330, 440, FLAG.map((v) => v * 1.1));
    tier(TOWER + 70, 30, TOWER + 320, 62, 40, 440, 462, FLAG.map((v) => v * 1.2));
    const tAt = leans(TOWER, 56, 330, 440);
    face(tAt, -86, 86, 330, 408, { keep: within(86, 62, 330, 440), decks: [350, 372, 394] });
    slab(marks, tAt, -64, 64, 418, 426, 0.3, BRIDGE);
    for (let x = -60; x <= 60; x += 6) slab(solid, tAt, x - 0.5, x + 0.5, 417.5, 426.5, 0.8, STEEL.map((v) => v * 0.4));
    slab(solid, tAt, -70, 70, 427, 430, 5, FLAG.map((v) => v * 1.4));
    block(TOWER + 46, TOWER + 96, -130, 130, 410, 424, FLAG.map((v) => v * 1.3));
    for (const side of [-1, 1]) {
      mark(TOWER + 46, side * 130, 424, 4.5); mark(TOWER - 1, side * 86, 330, 3.5); mark(TOWER + 55, side * 62, 440, 4);
      lamp(TOWER + 45.8, TOWER + 46, side * 130 - (side > 0 ? 40 : -40) - 18, side * 130 - (side > 0 ? 40 : -40) + 18, 416, 420, BRIDGE.map((v) => v * 0.6));
      edge(TOWER, side * 86, 330, TOWER + 56, side * 62, 440); edge(TOWER + 46, side * 86, 424, TOWER + 46, side * 130, 424);
    }
    edge(TOWER + 56, -62, 440, TOWER + 56, 62, 440); edge(TOWER + 100, -40, 462, TOWER + 100, 40, 462);
    mast(TOWER + 150, -26, 462, 590, 0);
    mast(TOWER + 190, 24, 462, 560);
    mast(TOWER + 250, 0, 462, 520);
    for (const x of [-46, 46]) mast(TOWER + 300, x, 462, 500);

    // Its guns: on each deck, laid down the way.
    gun(f + 60, 0, CORE.hi, 30);
    for (const x of [-120, 120]) gun(f + 86, x, CORE.hi, 28);
    for (const x of [-222, 222]) gun(F1 + 20, x, 190, 16);
    for (const x of [-90, 90]) gun(T2 + 110, x, 270, 28);
    gun(T3 + 110, 0, 330, 30);
    for (const x of [-60, 60]) gun(T3 + 190, x, 330, 26);
    gun(TOWER + 460, 0, 330, 26);

    // Wings either side of it, with engines at their ends; on the stern,
    // round the bay's mouth, the main engines.
    for (const side of [-1, 1]) {
      const sx = (x) => side * x, xs = (x0, x1) => (side > 0 ? [x0, x1] : [-x1, -x0]);
      const [i0, i1] = xs(CORE.x, CORE.x + 20), [w0, w1] = xs(CORE.x, CORE.x + 140);
      shape(f + 320, rect(i0, i1, -110, 20), f + 480, rect(w0, w1, -170, 60), FLAG.map((v) => v * 1.1));
      prism(f + 480, m - 40, rect(w0, w1, -170, 60), FLAG);
      strobe(f + 318, sx(CORE.x + 10), 20, side > 0 ? 1 : 0);
      edge(f + 320, sx(CORE.x + 20), 20, f + 480, sx(CORE.x + 140), 60); edge(f + 480, sx(CORE.x + 140), 60, m - 40, sx(CORE.x + 140), 60);
      for (let s = f + 600; s < m - 100; s += 300) { mark(s, sx(CORE.x + 140), 60, 4); mark(s, sx(CORE.x + 140), -170, 4); }
      for (let s = f + 640; s < m - 300; s += 500) gun(s, sx(CORE.x + 70), 60, 20);
      for (const y of [-140, -40]) lamp(m - 40, m - 39, sx(CORE.x + 70) - 50, sx(CORE.x + 70) + 50, y + 6, y + 82, FOE_ENGINE.map((v) => v * 0.7));
      for (const y of [-150, 60]) {
        const [e0, e1] = xs(90, 200);
        block(m, m + 24, e0, e1, y, y + 70, STEEL.map((v) => v * 0.35));
        lamp(m + 24, m + 24.6, e0 + 8, e1 - 8, y + 8, y + 62, FOE_ENGINE);
      }
    }
    // The stern: round the bay's mouth.
    if (bay) {
      const bw = wallX(m), btop = roofY(m) + 22, blo = floorY(m);
      for (const [x0, x1, y0, y1] of [[-CORE.x, -bw, CORE.lo, CORE.hi], [bw, CORE.x, CORE.lo, CORE.hi], [-bw, bw, btop, CORE.hi], [-bw, bw, CORE.lo, blo]]) block(m - 4, m, x0, x1, y0, y1, FLAG);
      for (const side of [-1, 1]) for (let y = blo; y < btop; y += 3) lamp(m - 0.4, m, side * bw - 0.3, side * bw + 0.3, y, y + 1.4, Math.round(y / 3) % 2 ? HAZARD : [0.05, 0.05, 0.05]);
    }
  }
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const strobeMats = [0, 1].map(() => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  // Each light's glow: a dot as big as the light, but never smaller than a
  // few pixels, so that the ship's lights show from a long way off.
  const dotU = { uScale: { value: 500 }, uMin: { value: 3 } };
  const dotMat = new THREE.ShaderMaterial({
    uniforms: dotU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 tint; attribute float spread; uniform float uScale, uMin; varying vec3 vTint;
      void main() { vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(spread * uScale / max(1.0, -mv.z), uMin, 40.0); }`,
    fragmentShader: `varying vec3 vTint;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - r); gl_FragColor = vec4(vTint * (0.25 * k + 0.75 * k * k * k) * 1.1, 1.0); }`,
  });
  const points = (list) => {
    const pos = [], tint = [], spread = [];
    for (let i = 0; i < list.length; i += 3) { pos.push(...list[i]); tint.push(...list[i + 1]); spread.push(list[i + 2]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('spread', new THREE.Float32BufferAttribute(spread, 1));
    const q = new THREE.Points(g, dotMat);
    q.frustumCulled = false;
    return q;
  };
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  const sunlit = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x000000, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sunlit.frustumCulled = false;
  scene.add(sunlit);
  const runningLights = new THREE.Group(), strobeLights = strobes.map((q, i) => { const g = new THREE.Group(); g.add(q.mesh(strobeMats[i]), points(dots[1 + i])); return g; });
  runningLights.add(marks.mesh(lightMat), points(dots[0]));
  scene.add(runningLights, ...strobeLights);

  // --- Inside: the decks and the spine, corridors of ribbed plating; the bay,
  // a hangar, its roof high over the way.
  for (const look of ['decks', 'spine', 'bay']) each(look, (a, b) => {
    const tall = look === 'bay' ? 22 : 0, col = look === 'spine' ? [0.12, 0.11, 0.115] : look === 'bay' ? DECK : [0.2, 0.2, 0.23];
    const top = (s) => roofY(s) + tall;
    strip(solid, a, b, (s) => [-wallX(s), floorY(s)], (s) => [wallX(s), floorY(s)], [0, 0], col.map((v) => v * 1.3));
    strip(solid, a, b, (s) => [-wallX(s), top(s)], (s) => [wallX(s), top(s)], [0, 0], col);
    for (const side of [-1, 1]) strip(solid, a, b, (s) => [side * wallX(s), floorY(s)], (s) => [side * wallX(s), top(s)], [0, 0], col);
    const DS = look === 'bay' ? 30 : 12;
    for (let s = a; s < b; s += DS) {
      const w = wallX(s), f = floorY(s), r = top(s);
      // A frame round the passage.
      const t = look === 'bay' ? 2 : 1.1;
      block(s, s + t, -w, -w + 1.2, f, r, RIB); block(s, s + t, w - 1.2, w, f, r, RIB); block(s, s + t, -w, w, r - 1.2, r, RIB);
      if (look === 'decks') {
        // A strip along each wall at shoulder height, red every fourth; a panel overhead.
        const strip = Math.round(s / DS) % 4 === 0 ? RED.map((v) => v * 0.5) : [0.5, 0.6, 0.7], y = f + 0.62 * (r - f);
        lamp(s + 1.5, s + DS - 1, -w + 0.05, -w + 0.12, y, y + 0.35, strip);
        lamp(s + 1.5, s + DS - 1, w - 0.12, w - 0.05, y, y + 0.35, strip);
        lamp(s + 4, s + 8, -1.4, 1.4, r - 0.1, r - 0.05, [0.7, 0.7, 0.75]);
      } else if (look === 'spine') {
        // Pipes along both walls, and emergency lamps low down.
        for (const side of [-1, 1]) for (const y of [f + 2, r - 3]) block(s, s + DS, side > 0 ? w - 1.6 : -w + 0.6, side > 0 ? w - 0.6 : -w + 1.6, y, y + 1, STEEL);
        if (Math.round(s / DS) % 2 === 0) for (const side of [-1, 1]) lamp(s + 5, s + 6.5, side * (w - 0.05) - 0.05, side * (w - 0.05) + 0.05, f + 0.6, f + 1.2, AMBER);
        lamp(s + 3, s + 9, -0.4, 0.4, f + 0.04, f + 0.08, [0.25, 0.08, 0.02]);
      } else {
        // The bay's deck markings and its lamps high up.
        for (const x of [-w + 4, w - 4]) lamp(s + 2, s + 14, x - 0.2, x + 0.2, f + 0.04, f + 0.09, HAZARD);
        for (const x of [-w * 0.5, w * 0.5]) lamp(s + 8, s + 20, x - 1.5, x + 1.5, r - 1.4, r - 1.2, [0.55, 0.52, 0.45]);
        for (const side of [-1, 1]) lamp(s + 10, s + 12, side * (w - 0.05) - 0.05, side * (w - 0.05) + 0.05, f + 12, f + 14, RED.map((v) => v * 0.5));
      }
    }
  });
  // --- What stands in the way, as the stage's layout has it ---------------------------
  const DOORS = [], fires = wreck ? [...wreck.fires] : [];     // fires: wreckage burning, { s, x, y, size }
  stage.obstacles.forEach((o, index) => {
    const ms = (o.s0 + o.s1) / 2;
    if (o.kind === 'box' && o.plate) return;                     // the plates are drawn each picture
    if (WRECK_LOOKS.includes(o.look)) return;                      // and the wreck's, which drift (wreck.js)
    if (o.kind === 'box') {
      const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1);
      if (o.look === 'craft') {
        // Parked craft, one burning: a hull, stub wings, a tail lamp.
        const h = o.y1 - o.y0, mx = (o.x0 + o.x1) / 2;
        block(o.s0 + 1, o.s1 - 1, o.x0 + 1.5, o.x1 - 1.5, o.y0, o.y0 + h * 0.7, [0.14, 0.13, 0.15]);
        block(ms - 3, ms + 3, o.x0, o.x1, o.y0 + h * 0.3, o.y0 + h * 0.5, RIB);
        block(o.s0 + 2, o.s0 + 5, mx - 0.4, mx + 0.4, o.y0 + h * 0.7, o.y1, RIB);
        lamp(o.s0 + 1.9, o.s0 + 2.1, mx - 0.6, mx + 0.6, o.y1 - 1.2, o.y1 - 0.6, RED);
        lamp(o.s1 - 1.05, o.s1 - 0.95, o.x0 + 1.5, o.x1 - 1.5, o.y0 + h * 0.7 - 0.3, o.y0 + h * 0.7, HOT);
        fires.push({ s: ms, x: mx, y: o.y0 + h * 0.75, size: 1.4 });
      } else if (o.look === 'wreckage') {
        // Wreckage: twisted plating, hot along the side the mech meets.
        block(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1, CHAR.map((v) => v * 2));
        lamp(o.s0 - 0.08, o.s0, o.x0, o.x1, o.y0, o.y0 + 0.3, HOT); lamp(o.s0 - 0.08, o.s0, o.x0, o.x1, o.y1 - 0.3, o.y1, HOT);
        fires.push({ s: ms, x: (o.x0 + o.x1) / 2, y: o.y1, size: 0.8 });
      }
      seg(c[0], c[2], HOT.map((v) => v * 0.4)); seg(c[4], c[6], HOT.map((v) => v * 0.4));
      return;
    }
    // Gates: a bulkhead with a way through; one that closes, or comes down.
    const w = wallX(ms) + 1, top = roofY(ms) + (lookAt(ms) === 'bay' ? 22 : 0), lo = floorY(ms) - 1;
    // What each kind of door that shuts is painted: those that come down, and those that slide.
    const SHUT = { frame: [0.24, 0.22, 0.24], gantry: [0.35, 0.3, 0.2], blastdoor: [0.3, 0.28, 0.3], baydoor: [0.26, 0.27, 0.31] };
    if (o.closing) {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      placeAt(o.s0 + 2, 0, 0, group.matrix);
      const len = o.s1 - o.s0, slabMat = solidMat;
      const slab = (sw, sh, col) => {
        const g = new THREE.BoxGeometry(sw, sh, len), c = [];
        for (let i = 0; i < g.attributes.position.count; i++) c.push(...col);
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sw / 40, uv.getY(i) * sh / 40);
        const m = new THREE.Mesh(g, slabMat);
        m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: new THREE.Color(...RED) })));
        group.add(m);
        return m;
      };
      if (o.closing.drop) {
        // From above: a frame of the passage, or the bay's gantry, coming down.
        const sh = top - lo + 4, m = slab(2 * w, sh, SHUT[o.look]);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(2 * w, 0.5, len + 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(...HOT) }));
        edge.position.y = -sh / 2; m.add(edge);
        scene.add(group);
        doors.push({ index, update(now) { const g = gapMidY(now) + gapHalfHeight(now); m.position.y = g + sh / 2; } });
      } else {
        const half = w + Math.abs(o.gx), tall = top - lo + 2;
        const left = slab(half, tall, SHUT[o.look]), right = slab(half, tall, SHUT[o.look]);
        for (const m of [left, right]) {
          m.position.y = (top + lo) / 2;
          for (let y = -tall / 2 + 2; y < tall / 2 - 2; y += 3) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, len + 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...RED) }));
            bar.position.set(m === left ? half / 2 - 1 : -half / 2 + 1, y, 0);
            m.add(bar);
          }
        }
        scene.add(group);
        doors.push({ index, update(now) { const g = gapHalfWidth(now); left.position.x = o.gx - g - half / 2; right.position.x = o.gx + g + half / 2; } });
      }
      return;
    }
    // A bulkhead jammed shut, with the way through cut in it at a slant (tilt):
    // drawn a band at a time, each band the wall either side of the slot.
    if (o.look !== 'slot') return;
    const c = Math.cos(o.tilt || 0), n = Math.sin(o.tilt || 0), gy = gapMidY(o);
    for (let y = lo; y < top; y += 0.5) {
      const ym = y + 0.25 - gy;
      // Where on this band the slot is: |u| < gw and |v| < gh, with u = x'c + y n, v = -x' n + y c.
      let x0 = Infinity, x1 = -Infinity;
      for (let k = -60; k <= 60; k++) {
        const x = k * 0.2, u = x * c + ym * n, v = -x * n + ym * c;
        if (Math.abs(u) < o.gw && Math.abs(v) < o.gh) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      }
      if (x0 > x1) block(o.s0, o.s1, -w, w, y, y + 0.5, [0.26, 0.25, 0.27]);
      else { block(o.s0, o.s1, -w, o.gx + x0, y, y + 0.5, [0.26, 0.25, 0.27]); block(o.s0, o.s1, o.gx + x1, w, y, y + 0.5, [0.26, 0.25, 0.27]); }
    }
    // The slot's edge: dark until it has been cut (sim.escort.cut), then white-hot.
    const corner = (u, v) => [o.gx + u * c - v * n, gy + u * n + v * c];
    const rim = [corner(-o.gw, -o.gh), corner(o.gw, -o.gh), corner(o.gw, o.gh), corner(-o.gw, o.gh)];
    const pts = [];
    for (let i = 0; i < 4; i++) { const [ax, ay] = rim[i], [bx, by] = rim[(i + 1) % 4]; pts.push(...P(o.s0 - 0.1, ax, ay), ...P(o.s0 - 0.1, bx, by)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.1, 0.04, 0.03) }));
    line.frustumCulled = false;
    scene.add(line);
    DOORS.push({ s: o.s0, line, x: o.gx, y: gy });
    for (const [x0, x1] of [[-w, -w + 1.5], [w - 1.5, w]]) block(o.s0 - 1, o.s1 + 1, x0, x1, lo, top, RIB);
  });

  // --- The plates: the breach's, cracked armour; the way out's, a bulkhead.
  // Each stands until its obstacle is broken.
  const plates = stage.obstacles.map((o, index) => (o.plate ? { o, index } : null)).filter(Boolean).map(({ o, index }) => {
    const s = o.s0, hw = wallX(s) + 0.6, hh = roofY(s) + 0.6, lo = floorY(s) - 0.6, top = roofY(s) + (lookAt(s) === 'bay' ? 22 : 0) + 0.6;
    const body = new Mass(900 + index), lit = new Mass(910 + index);
    const breach = o.look === 'breach', bulkhead = o.look === 'bulkhead';
    body.box(corners(s, s + 4, -hw, hw, lo, breach ? hh : top), breach ? FLAG.map((v) => v * 1.6) : [0.3, 0.28, 0.3]);
    // Its cracks, from a point a little off the middle, out to the edges.
    const cx = (rnd() - 0.5) * 4, cy = (rnd() - 0.5) * 3, cracks = [];
    for (let k = 0; k < 9; k++) {
      let a = (k / 9) * TAU + rnd() * 0.4, x = cx, y = cy;
      for (let j = 0; j < 7; j++) {
        const step = 1.4 + rnd() * 2.2, nx = clamp(x + Math.cos(a) * step, -hw + 0.4, hw - 0.4), ny = clamp(y + Math.sin(a) * step, lo + 0.4, hh - 0.4);
        cracks.push([x, y, nx, ny, j]);
        x = nx; y = ny; a += (rnd() - 0.5) * 0.9;
      }
    }
    const crackPos = [];
    for (const [x0, y0, x1, y1] of cracks) crackPos.push(...P(s - 0.12, x0, y0), ...P(s - 0.12, x1, y1));
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(crackPos, 3));
    const crack = new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: new THREE.Color(...HOT), transparent: true, blending: THREE.AdditiveBlending }));
    crack.frustumCulled = false;
    if (bulkhead) {
      // A bulkhead: chevrons and a lit frame.
      for (let y = lo + 1; y < top - 1; y += 3) lit.box(corners(s - 0.1, s, -0.5, 0.5, y, y + 1.4), RED.map((v) => v * 0.5));
      lit.box(corners(s - 0.1, s, -hw, hw, lo + 0.2, lo + 0.6), AMBER);
    } else lit.box(corners(s - 0.1, s, cx - 1.2, cx + 1.2, cy - 1.2, cy + 1.2), HOT.map((v) => v * 0.4));
    const group = new THREE.Group();
    group.add(body.mesh(solidMat), lit.mesh(glowMat), crack);
    scene.add(group);
    return { index, s, group, crack, cx, cy };
  });

  // --- The broadside's batteries: their guns' mouths, hotter through the count;
  // for a beam at one height, two faint sights along its edges; and their fire,
  // a beam from each mouth across to the hull opposite. The fire of ours is
  // blue-white, theirs orange.
  const beamMat = (core, edge, sharp) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 0 }, uCore: { value: new THREE.Color(...core) }, uEdge: { value: new THREE.Color(...edge) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vN, vV; varying float vX; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; vX = position.x; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime, uGain; uniform vec3 uCore, uEdge; varying vec3 vN, vV; varying float vX;
      void main() {
        float f = abs(dot(normalize(vN), normalize(vV)));
        float core = pow(f, ${sharp.toFixed(1)});
        float ripple = 0.82 + 0.18 * sin(vX * 160.0 - uTime * 90.0);
        vec3 col = mix(uEdge, uCore, core * core);
        gl_FragColor = vec4(col * core * ripple * uGain, 1.0);
      }`,
  });
  const BEAM = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).rotateZ(-Math.PI / 2);
  const MOUTH = new THREE.BoxGeometry(1, 1, 1);
  const TEAM = {
    [-1]: { core: [1.1, 1.3, 1.6], edge: [0.08, 0.35, 1.0], hot: new THREE.Color(0.6, 1.4, 2.6), spark: new THREE.Color(0.5, 1.0, 1.9) },
    [1]: { core: [1.6, 1.15, 0.8], edge: [0.9, 0.16, 0.05], hot: new THREE.Color(2.6, 0.9, 0.3), spark: new THREE.Color(1.9, 0.8, 0.3) },
  };
  const lineMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.2, 0.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const batteries = (stage.batteries || []).map((q, i) => {
    const g = batteryGuns(q, i), team = TEAM[g.from];
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    placeAt(q.s, 0, 0, group.matrix);
    const mouthMat = new THREE.MeshBasicMaterial({ color: team.hot.clone(), fog: false });
    const core = beamMat(team.core, team.edge, 1.6), halo = beamMat(team.core, team.edge, 5.0);
    const beams = new THREE.Group(), L = Math.abs(g.target - g.muzzle), mid = (g.target + g.muzzle) / 2;
    for (const y of g.guns) {
      const m = new THREE.Mesh(MOUTH, mouthMat);
      m.position.set(g.muzzle + g.from * 0.25, y, 0); m.scale.set(0.3, g.size * 0.75, g.size * 0.75);
      group.add(m);
      // As deep along the path as what it hurts; as tall as its share of the band, and a little over.
      const ry = g.band / 2, rs = CFG.BROADSIDE_DEPTH;
      const c = new THREE.Mesh(BEAM, core); c.position.set(mid, y, 0); c.scale.set(L, ry, rs);
      const h = new THREE.Mesh(BEAM, halo); h.position.set(mid, y, 0); h.scale.set(L, ry * 1.5, rs * 1.5);
      beams.add(c, h);
    }
    // The sights: from the mouth to the hull opposite, along the band's edges.
    const sights = new THREE.Group(), sightMat = lineMat();
    if (g.n === 1) for (const y of [g.y0, g.y1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.12), sightMat); m.position.set(mid, y, 0); sights.add(m); }
    beams.visible = sights.visible = false;
    beams.renderOrder = sights.renderOrder = 5;
    group.add(beams, sights);
    group.visible = false;
    scene.add(group);
    return { q, g, team, group, beams, sights, sightMat, mouthMat, core, halo, was: false };
  });

  // --- The sky: stars, the planet's dark limb below with cities lit on it, and
  // the sun coming up over the limb ahead.
  const skyU = { uDawn: { value: 0 }, uSun: { value: new THREE.Vector3(0, 0, -1) }, uFlash: { value: 0 }, uInside: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 32), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uDawn, uFlash, uInside; uniform vec3 uSun; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float stars(vec3 d, float scale, float rare) { vec3 g = d * scale, id = floor(g), f = fract(g) - 0.5; float h = hash(id); return smoothstep(rare, 1.0, h) * smoothstep(0.32, 0.0, length(f)) * (0.6 + 2.4 * hash(id + 7.0)); }
      void main() {
        vec3 d = normalize(vDir);
        // The limb: the planet fills everything below a horizon a little under level.
        float horizon = -0.2 + 0.03 * sin(atan(d.x, -d.z) * 2.0);
        float above = d.y - horizon;
        vec3 sunDir = normalize(uSun);
        float toward = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
        vec3 col = vec3(0.002, 0.003, 0.008);
        col += vec3(0.85, 0.9, 1.0) * stars(d, 260.0, 0.985) * smoothstep(0.0, 0.05, above) * (1.0 - 0.8 * uDawn * toward);
        col += vec3(1.0, 0.85, 0.7) * stars(d, 90.0, 0.993) * 1.5 * smoothstep(0.0, 0.05, above);
        // A faint band of the galaxy.
        float bandY = (d.y - 0.35 - 0.3 * d.x) * 2.4, band = exp(-bandY * bandY);
        col += vec3(0.04, 0.05, 0.08) * band * (0.5 + n2(d.xz * 9.0 + d.y * 4.0));
        if (above < 0.0) {
          // The night side: dark ocean and cloud, with cities' lights; lit at
          // its rim towards the sun, more as the sun comes up.
          vec2 q = d.xz / max(0.08, -d.y) * 3.0;
          float land = smoothstep(0.45, 0.6, n2(q * 0.35) * 0.7 + n2(q * 1.3) * 0.3);
          float city = smoothstep(0.82, 0.98, n2(q * 9.0)) * land * smoothstep(-0.02, -0.25, above);
          col = vec3(0.004, 0.006, 0.012) + vec3(0.003, 0.004, 0.006) * land;
          col += vec3(1.2, 0.7, 0.3) * city * 0.5 * (1.0 - 0.7 * uDawn);
          float rim = exp(above * 26.0);
          col += mix(vec3(0.02, 0.06, 0.16), vec3(0.9, 0.45, 0.2), toward * toward) * rim * (0.15 + 1.4 * uDawn * toward);
        } else {
          // The air over the limb: thin blue, and towards the sun gold, brighter as it comes up.
          float air = exp(-above * 22.0);
          col += mix(vec3(0.03, 0.08, 0.2), vec3(1.2, 0.6, 0.25), pow(toward, 6.0)) * air * (0.12 + 1.8 * uDawn * pow(toward, 3.0));
          // The sun.
          float sd = max(dot(d, sunDir), 0.0);
          col += vec3(1.6, 1.25, 0.9) * (pow(sd, 2400.0) * 60.0 + pow(sd, 120.0) * 0.6 + pow(sd, 10.0) * 0.12) * smoothstep(-0.01, 0.02, above) * uDawn;
        }
        col += vec3(1.4, 1.0, 0.7) * uFlash;
        gl_FragColor = vec4(col * (1.0 - uInside), 1.0);
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;

  // --- Things in the distance that move: beams between ships, flak, fighters.
  const beams = [];
  for (let i = 0; i < 10 && ships.length > 3; i++) {
    const a = pick(ships), b = pick(ships.filter((q) => q.team !== a.team));
    if (!b) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({
      color: new THREE.Color(...(a.team === 'ours' ? [0.5, 1.4, 2.6] : [2.6, 0.6, 0.3])), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    m.visible = false;
    scene.add(m);
    beams.push({ m, a, b, phase: rnd() * 10, period: 3 + rnd() * 4 });
  }

  // --- Fighters: a small craft, nose forward (+z), as one instanced mesh for
  // each side. Wingmen fly with the mech from the start and break away into the
  // fight where the path says; pairs loop round the way, one on the other's
  // tail, firing, and now and then one of them goes up. All outside the way.
  const craft = (col) => {
    const m = new Mass(4500), B = (c, k = 1) => m.box(c, col.map((v) => v * k));
    // A box between two cross-sections, each [z, x0, x1, y0, y1].
    const span = ([za, ax0, ax1, ay0, ay1], [zb, bx0, bx1, by0, by1], k) => B([[ax0, ay0, za], [bx0, by0, zb], [ax1, ay0, za], [bx1, by0, zb], [ax0, ay1, za], [bx0, by1, zb], [ax1, ay1, za], [bx1, by1, zb]], k);
    span([-2.4, -0.4, 0.4, -0.3, 0.3], [1.6, -0.45, 0.45, -0.3, 0.36]);
    span([1.6, -0.45, 0.45, -0.3, 0.36], [3.1, -0.1, 0.1, -0.08, 0.1], 1.15);
    span([0.2, -0.26, 0.26, 0.36, 0.36], [1.5, -0.2, 0.2, 0.36, 0.6], 0.35);
    for (const side of [-1, 1]) {
      // A swept wing, and a fin canted out.
      const r = side * 0.45, tip = side * 2.7;
      B([[r, -0.06, -1.3], [r, -0.06, 0.7], [tip, -0.04, -2.0], [tip, -0.04, -1.2], [r, 0.06, -1.3], [r, 0.06, 0.7], [tip, 0.04, -2.0], [tip, 0.04, -1.2]], 0.9);
      B([[side * 0.25, 0.3, -2.3], [side * 0.25, 0.3, -1.3], [side * 0.33, 0.3, -2.3], [side * 0.33, 0.3, -1.3], [side * 0.5, 1.25, -2.5], [side * 0.5, 1.25, -1.9], [side * 0.58, 1.25, -2.5], [side * 0.58, 1.25, -1.9]], 0.8);
    }
    return m.mesh(solidMat).geometry;
  };
  const FLEET = 12;
  const fleets = { ours: new THREE.InstancedMesh(craft([0.42, 0.45, 0.52]), solidMat, FLEET), theirs: new THREE.InstancedMesh(craft([0.3, 0.16, 0.15]), solidMat, FLEET) };
  for (const f of Object.values(fleets)) { f.count = 0; f.frustumCulled = false; f.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(f); }
  const BURN = { ours: new THREE.Color(...ENGINE), theirs: new THREE.Color(...FOE_ENGINE) };
  const TRACER = { ours: new THREE.Color(0.6, 1.4, 2.4), theirs: new THREE.Color(2.4, 0.8, 0.3) };
  // Wingmen: where they fly with the mech ([ds, x, y]: a little ahead, just
  // outside the way, where the camera has them at the sides of the picture),
  // and where along the path each breaks away.
  const WINGMEN = [[34, -32, 3, 260], [40, 33, -2, 340], [58, -36, -6, 450], [66, 38, 8, 560], [84, -34, 12, 700], [92, 40, -9, 820]];
  // Pairs looping round the way: when each comes round (s), its phase, which side chases, and whether the chased goes up.
  const PAIRS = [{ t0: 0, turn: 0.4, chaser: 'ours', kill: true }, { t0: 3.1, turn: 2.6, chaser: 'theirs', kill: false }, { t0: 5.7, turn: 4.4, chaser: 'ours', kill: true }];
  const skies = ['line', 'out'];
  // The edge of the way where nothing stands: a patch of grid that shows as the mech nears it.
  const edgeMat = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 0 }, uShift: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(0.2, 0.9, 1.3) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uAlpha; uniform vec2 uShift; uniform vec3 uColor; varying vec2 vP;
      void main() {
        vec2 g = abs(fract((vP + uShift) / 2.5) - 0.5) * 2.5;
        float line = 1.0 - smoothstep(0.0, 0.09, min(g.x, g.y));
        float fade = 1.0 - smoothstep(3.0, 13.0, length(vP));
        gl_FragColor = vec4(uColor * (line * 0.55 + 0.04) * fade * uAlpha, 1.0);
      }`,
  });
  const EDGE = new THREE.PlaneGeometry(28, 28);
  const rims = [0, 1].map(() => { const g = new THREE.Group(), m = new THREE.Mesh(EDGE, edgeMat.clone()); g.matrixAutoUpdate = false; g.add(m); g.visible = false; g.renderOrder = 6; scene.add(g); return { g, m }; });

  // --- Light ------------------------------------------------------------------------------
  const blaze = new THREE.PointLight(0xff8a3c, 0, 70, 1.6);
  scene.add(blaze);
  const here = { fog: [0, 0, 0] }, TINT = new THREE.Color(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), X = new THREE.Vector3(), X2 = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  const FLAME = new THREE.Color(1.5, 0.5, 0.11), SPARK = new THREE.Color(2.2, 1.0, 0.3), FLAK = new THREE.Color(2.4, 1.4, 0.6), ORANGE = new THREE.Color(0.16, 0.05, 0.01), SUN = new THREE.Vector3();
  function lightAt(s) {
    const i = stage.sectionIndex(s), q = stage.sections[i], after = stage.sections[i + 1], before = stage.sections[i - 1];
    let a = LIGHT[lookOf(q)] || LIGHT.line, b = a, k = 0;
    if (after && s > after.from - 60) { b = LIGHT[lookOf(after)] || a; k = (s - (after.from - 60)) / 120; }
    else if (before && s < q.from + 60) { a = LIGHT[lookOf(before)] || a; k = (s - (q.from - 60)) / 120; }
    k = smooth(k);
    for (const key of ['near', 'far', 'hemi', 'key', 'rim', 'fill', 'env']) here[key] = lerp(a[key], b[key], k);
    for (let j = 0; j < 3; j++) here.fog[j] = lerp(a.fog[j], b.fog[j], k);
    return here;
  }
  // How far the sun is up: a glow at the limb on the way in, risen at the end.
  const dawnAt = (s) => (out && s > A.exitS ? lerp(0.3, 1, smooth((s - (out.mouth - 300)) / 400)) : 0.08 + 0.22 * smooth(s / 6300));
  const inside = (s) => ['decks', 'spine', 'bay'].includes(lookAt(s)) || (s > A.entryS && s < A.exitS);
  let clock = 0, flash = 0, dawn = 0, blastT = 0;
  const BLAST = new THREE.Color(2.4, 1.0, 0.3), EMBER = new THREE.Color(1.6, 0.45, 0.1);

  function frame(sim, dt, camera, fx) {
    clock += dt;
    const p = sim.player, arena = sim.mode === 'arena';
    // The cruiser, whole, going up, or gone; and how much its going lights everything.
    const glare = wreck ? wreck.frame(sim, dt, fx, clock) : 0;
    skyU.uInside.value = lerp(skyU.uInside.value, arena ? 1 : 0, ease(4, dt || 1));
    // The sun: ahead along the way, low over the limb.
    placeAt(Math.min(p.s, A.entryS - 1), 0, 0, M); M.extractBasis(X, Y, Z);
    dawn = lerp(dawn, dawnAt(p.s), ease(dt > 0 ? 2 : 1e3, dt || 1));
    SUN.copy(Z).negate().multiplyScalar(1).addScaledVector(Y, lerp(-0.25, 0.05, dawn)).normalize();
    skyU.uSun.value.copy(SUN); skyU.uDawn.value = dawn;
    // The flagship going up behind; until then its running lights, and its
    // strobes, each pair on its own beat.
    flash = Math.max(0, flash - dt * 0.7);
    const lit = !(sim.fire && sim.fire.blast);
    dotU.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    dotU.uMin.value = 4.5 * renderer.getPixelRatio();
    runningLights.visible = sunlit.visible = lit;
    sunlit.material.color.setRGB(0.95, 0.58, 0.32).multiplyScalar(0.18 + 0.55 * dawn);
    strobeLights.forEach((m, i) => { const t = (clock + i * 0.6) % 1.2; m.visible = lit && t < 0.09; });
    // Gone up: fire bursting out all over its stern, most of it about the
    // way out, for as long as the scene there lasts, and then its glow dying
    // away (seen behind the mech, and in the scenes there).
    if (!lit && out) {
      blastT += dt;
      if (dt > 0 && blastT < 16 && Math.random() < dt * (12 - 0.7 * blastT)) {
        const side = Math.random() < 0.5 ? -1 : 1, r = Math.random();
        fx.explosion(world(out.mouth + 2 + Math.random() * 8, side * (14 + r * r * 250), -140 + Math.random() * 240, V), null, 10 + Math.random() * 22, BLAST);
      }
      const k = clamp(1 - blastT / 50, 0, 1);
      if (k > 0) {
        fx.glow(world(out.mouth + 4, 0, 0, V), 70 * (0.6 + 0.4 * k), EMBER, 0.55 * k * (0.85 + 0.15 * Math.sin(clock * 9)));
        for (const x of [-150, 150]) for (const y of [-115, 95]) fx.glow(world(out.mouth + 26, x, y, V), 55, EMBER, 0.4 * k * (0.8 + 0.2 * Math.sin(clock * 7 + x + y)));
      }
    } else blastT = 0;
    skyU.uFlash.value = flash * flash * 0.6 + glare * 0.06;

    // Batteries: their mouths hotter through the count, and the sights; then
    // the fire across, a flash at the mouth and where it strikes.
    sim.batteries.forEach((b, i) => {
      const B = batteries[i];
      if (!B) return;
      const d = b.s - p.s, near = d > -80 && d < CFG.BROADSIDE_SHOWN + 400 && !arena, { g, team } = B;
      B.group.visible = near;
      if (!near) { B.was = b.firing; return; }
      const k = b.t0 >= 0 ? (b.firing ? 1 : b.k) : 0, beat = !b.firing && b.k > 0.75 && Math.floor(clock * 16) % 2 ? 1.6 : 1;
      B.mouthMat.color.copy(team.hot).multiplyScalar((0.05 + 0.85 * k * k) * beat);
      B.sights.visible = b.t0 >= 0 && !b.firing;
      if (B.sights.visible) B.sightMat.color.copy(team.hot).multiplyScalar((0.05 + 0.6 * b.k * b.k) * beat);
      B.beams.visible = b.firing;
      if (b.firing) {
        // Seen end on from close by it would fill the picture: dimmer the nearer the mech is to it.
        // A column of them side by side would add up to a white wall: each the dimmer.
        const gain = (0.22 + 0.38 * clamp(Math.abs(d) / 80, 0, 1)) * (g.n > 1 ? 0.5 : 1);
        B.core.uniforms.uTime.value = B.halo.uniforms.uTime.value = clock;
        B.core.uniforms.uGain.value = gain; B.halo.uniforms.uGain.value = gain * 0.3;
        for (const y of g.guns) {
          const flick = 0.85 + 0.15 * Math.sin(clock * 47 + y);
          fx.glow(world(b.s, g.muzzle, y, V), g.size * 1.8, team.spark, 0.3 * flick);
          fx.glow(world(b.s, g.target, y, V), g.size * 2.6, team.spark, 0.35 * flick);
          if (!B.was && dt > 0) {
            fx.flash(world(b.s, g.muzzle, y, V), null, g.size * 2.4, team.spark, 0.22, 1.2);
            fx.flash(world(b.s, g.target, y, V), null, g.size * 3, team.spark, 0.3, 1.1);
            fx.sparks(V, null, 16, team.spark, 22, 0.18, 0.6);
          }
        }
      }
      B.was = b.firing;
    });

    // Plates: there until broken, their cracks hotter the less there is left.
    for (const q of plates) {
      const o = sim.obstacles.find((x) => x.index === q.index), e = sim.enemies.find((x) => x.type === 'plate' && x.box === q.index);
      q.group.visible = !o || !o.broken;
      const k = e ? 1 - e.hp / e.maxHp : 0;
      q.crack.material.color.setRGB(...HOT).multiplyScalar(0.15 + 1.6 * k * (0.85 + 0.15 * Math.sin(clock * 20)));
      if (e && e.flash > 0) q.crack.material.color.setRGB(3, 3, 3);
    }
    // The slot through the jammed bulkhead: white-hot once the rival has cut it.
    for (const d of DOORS) {
      const cut = sim.escort && sim.escort.cut;
      d.line.material.color.setRGB(...(cut ? [3, 2.2, 1.4] : [0.15, 0.05, 0.03]));
      if (sim.escort && !sim.escort.cut && sim.escort.ai === 'cut' && dt > 0) fx.sparks(world(d.s - 0.5, d.x + (Math.random() - 0.5) * 3, d.y + (Math.random() - 0.5) * 7, V), null, 4, SPARK, 14, 0.1, 0.4);
    }

    // Beams far off between the fleets, each on its own rhythm; flak; fighters.
    const open = !inside(p.s) && !arena;
    for (const q of beams) {
      const on = open && (clock + q.phase) % q.period < 0.6;
      q.m.visible = on;
      if (!on) continue;
      world(q.a.s, q.a.x, q.a.y + q.a.h, V); world(q.b.s, q.b.x, q.b.y, V2);
      q.m.position.copy(V); q.m.lookAt(V2); q.m.scale.set(1, 1, V.distanceTo(V2));
    }
    if (open && dt > 0 && ['line', 'wreck', 'crossfire', 'flank', 'out'].includes(lookAt(p.s))) {
      if (Math.random() < dt * 6) {
        const side = Math.random() < 0.5 ? -1 : 1;
        world(p.s + 80 + Math.random() * 400, side * (50 + Math.random() * 200), -30 + Math.random() * 90, V);
        fx.flash(V, null, 3 + Math.random() * 4, FLAK, 0.3, 1);
        fx.sparks(V, null, 6, SPARK, 20, 0.2, 0.5);
      }
      if (Math.random() < dt * 1.5) {
        // A fighter crossing, a streak of light.
        const side = Math.random() < 0.5 ? -1 : 1, s = p.s + 120 + Math.random() * 300;
        world(s, side * 160, -10 + Math.random() * 50, V); world(s + 40, -side * 160, -10 + Math.random() * 50, V2);
        fx.spawn({ p: V, v: V2.sub(V).multiplyScalar(0.9), size: 0.35, color: Math.random() < 0.5 ? new THREE.Color(0.6, 1.4, 2.4) : new THREE.Color(2.4, 0.8, 0.3), life: 1.2, kind: fx.STREAK, stretch: 0.03 });
      }
    }

    // Fighters: wingmen, then the pairs; each placed by where it is round the
    // way, its nose along where it is going, banked towards the way's middle.
    const count = { ours: 0, theirs: 0 }, sky = !arena && skies.includes(lookAt(p.s));
    const place = (team, at, s, x, y, s2, x2, y2, bank) => {
      if (count[team] >= FLEET) return;
      world(s, x, y, V); world(s2, x2, y2, V2);
      Z.copy(V2).sub(V).normalize();
      placeAt(s, 0, 0, M); M.extractBasis(X, Y, X2);          // the way's right, up and along, here
      X2.copy(X).multiplyScalar(-x).addScaledVector(Y, -y).normalize();   // towards its middle
      Y.multiplyScalar(1 - bank).addScaledVector(X2, bank).normalize();
      X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
      M.makeBasis(X.multiplyScalar(1.3), Y.multiplyScalar(1.3), Z.multiplyScalar(1.3)).setPosition(V);
      Z.normalize();
      fleets[team].setMatrixAt(count[team]++, M);
      if (dt > 0) fx.glow(V2.copy(V).addScaledVector(Z, -2.5), 1.6, BURN[team], 0.7);
      at.copy(V);
    };
    if (sky) {
      const go = p.speed;
      // Wingmen: beside the mech, bobbing, until their point on the path; then up and away ahead.
      WINGMEN.forEach(([ds, x, y, leave], i) => {
        const u = Math.max(0, (p.s - leave) / 140);
        if (u > 1 || p.s > 1300) return;
        const w = clock * 0.6 + i * 1.7;
        const at = (k) => [p.s + ds + 2 * Math.sin(w + k * 0.6) + 420 * (u + k * go / 140) ** 2, x + 2 * Math.sin(w * 0.7 + k * 0.42) + Math.sign(x) * 40 * (u + k * go / 140) ** 2, y + 1.5 * Math.sin(w * 1.3 + k * 0.8) + 70 * (u + k * go / 140) ** 2];
        const [s, xx, yy] = at(0), [s2, x2, y2] = at(0.1);
        place('ours', V3, s, xx, yy, s2 + go * 0.1, x2, y2, 0.15 + 0.4 * Math.min(1, u * 3));
      });
      // The pairs: round and along the way, from behind the mech to far ahead, again and again.
      for (const q of PAIRS) {
        const T = 9, k = (((clock - q.t0) % T) + T) % T / T;
        const track = (lag) => {
          const kk = k - lag / T, a = q.turn + kk * 5.2, R = 48 + 8 * Math.sin(kk * 9 + q.turn);
          return [p.s - 70 + kk * 520, R * Math.cos(a), R * 0.7 * Math.sin(a) + 6];
        };
        const lead = track(0), lead2 = track(-0.06), tail = track(0.45), tail2 = track(0.39);
        if (wreck && (wreck.there(lead[0]) || wreck.there(tail[0]))) continue;     // not through the cruiser
        lead2[0] += go * 0.06; tail2[0] += go * 0.06;
        const gone = q.kill && k > 0.62;
        const chased = q.chaser === 'ours' ? 'theirs' : 'ours';
        if (!gone) place(chased, V3, lead[0], lead[1], lead[2], lead2[0], lead2[1], lead2[2], 0.55);
        const hunter = new THREE.Vector3(); place(q.chaser, hunter, tail[0], tail[1], tail[2], tail2[0], tail2[1], tail2[2], 0.55);
        if (dt > 0 && !gone && k > 0.12 && Math.random() < dt * 9) {
          world(lead[0], lead[1], lead[2], V2);
          fx.spawn({ p: hunter.clone(), v: V2.sub(hunter).normalize().multiplyScalar(260), size: 0.25, color: TRACER[q.chaser], life: 0.35, kind: fx.STREAK, stretch: 0.02 });
        }
        if (dt > 0 && q.kill && !q.boom && k > 0.62 && k < 0.7) { q.boom = true; world(lead[0], lead[1], lead[2], V2); fx.explosion(V2.clone(), null, 2.4, TRACER[chased]); }
        if (k < 0.5) q.boom = false;
      }
    }
    fleets.ours.count = count.ours; fleets.theirs.count = count.theirs;
    fleets.ours.instanceMatrix.needsUpdate = fleets.theirs.instanceMatrix.needsUpdate = true;

    // The edge of the way, where nothing stands at it and the mech is near:
    // the side it is nearest, and the floor or roof.
    {
      const look = lookAt(p.s), bare = !arena && ['line', 'wreck', 'crossfire', 'breach', 'flank', 'out'].includes(look);
      const hw = stage.tubeHW(p.s), hh = stage.tubeHH(p.s), side = p.x < 0 ? -1 : 1, up = p.y < 0 ? -1 : 1;
      const near = (gap) => clamp(1 - gap / 7, 0, 1);
      const wallOn = bare && !(look === 'flank' && side < 0) ? near(hw - Math.abs(p.x)) : 0;
      const floorOn = bare && !(look === 'breach' && up < 0) ? near(hh - Math.abs(p.y)) : 0;
      [[wallOn, 0], [floorOn, 1]].forEach(([on, k]) => {
        const e = rims[k];
        e.g.visible = on > 0.01;
        if (!e.g.visible) return;
        if (k === 0) { placeAt(p.s, side * hw, p.y, e.g.matrix); e.m.rotation.set(0, Math.PI / 2, 0); e.m.material.uniforms.uShift.value.set(-p.s * side, p.y); }
        else { placeAt(p.s, p.x, up * hh, e.g.matrix); e.m.rotation.set(Math.PI / 2, 0, 0); e.m.material.uniforms.uShift.value.set(p.x, p.s); }
        e.m.material.uniforms.uAlpha.value = on * on;
      });
    }

    // Fires in the bay and the wreckage on the way out.
    let close = null;
    for (const q of fires) {
      const d = q.s - p.s;
      if (d < -25 || d > 200) continue;
      world(q.s, q.x, q.y, V);
      fx.glow(V, 3.4 * q.size, FLAME, 0.3 * (0.8 + 0.2 * Math.sin(clock * 17 + q.s)));
      if (!close || Math.abs(d) < Math.abs(close.s - p.s)) close = q;
      if (dt > 0 && Math.random() < dt * 30) fx.spawn({ p: V.add(V2.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(2 * q.size)), v: Y.clone().multiplyScalar(3 + Math.random() * 3), size: (0.6 + 0.4 * Math.random()) * q.size, grow: -0.6, color: FLAME, gain: 0.85, life: 0.6, fade: 1.2 });
    }
    blaze.intensity = 0;
    if (close) { world(close.s - 3, close.x, close.y + 2, blaze.position); blaze.intensity = 140 * close.size; }

    // The light here: the place's, turned orange as the fire nears.
    if (arena) return;
    const L = lightAt(p.s), behind = fireBehind(sim), burn = Number.isFinite(behind) ? clamp(1 - behind / 300, 0, 1) : 0;
    scene.fog.color.setRGB(...L.fog).lerp(ORANGE, burn * 0.8);
    scene.fog.near = L.near; scene.fog.far = L.far;
    scene.background.copy(scene.fog.color);
    scene.environmentIntensity = L.env;
    renderer.toneMappingExposure = 1.15 + 0.15 * dawn;
    lights.hemi.color.setRGB(0.55, 0.62, 0.85).lerp(TINT.setRGB(1, 0.55, 0.3), burn); lights.hemi.groundColor.setRGB(0.08, 0.08, 0.12); lights.hemi.intensity = L.hemi + 0.8 * burn;
    // The key is the sun, or the battle's light before it is up; inside, the passage's lamps.
    lights.key.position.copy(SUN).addScaledVector(Y, 0.4);
    lights.key.color.setRGB(0.75, 0.82, 1).lerp(TINT.setRGB(1.0, 0.8, 0.6), dawn);
    lights.rim.color.setRGB(0.5, 0.75, 1); lights.rim.position.set(0, 0, 0).addScaledVector(X, -0.5).addScaledVector(Y, -0.2).addScaledVector(Z, 0.8);
    lights.key.intensity = L.key * (0.8 + 0.6 * dawn) + 3 * flash + 1.5 * glare; lights.rim.intensity = L.rim; lights.fill.intensity = L.fill;
  }

  // One-off things that light the whole sky.
  function consume(e) { if (e.type === 'flagship') flash = 1; if (wreck) wreck.consume(e, clock); }
  return { sky, frame, consume, foe: { tint: 1, lamp: 1 } };
}
