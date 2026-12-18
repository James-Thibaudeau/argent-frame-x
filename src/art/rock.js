// rock.js — stage 6 close to the asteroid: the seam, where the ship is built
// into the rock, the open stretch of the ship's side before the hangar door,
// the wall the door is in, and inside it the white bay down to the core.
// world.js calls buildRock for a stage whose `look` is 'rock'. What moves on
// the wall (the shutter, its projectors and barrier, the batteries, the lens)
// is art/door.js's.
//
// The seam is a trench along the join. Down its left side is bare rock, lumped
// and split; down its right is the ship's plating, ribbed, with red lamps in
// two rows. Its floor is rock on the left and plate on the right, with the
// weld between them glowing faintly. Where the seam opens out its floor drops
// away to the ship's side (DECK, below the box the mech is kept in at the
// door: the tube's floor is not the ground here) and its walls sink into it.
// Ahead stands the wall, with the door's opening in it, and behind the opening
// a short throat into the bay: everything inside is white and still.
//
// Across the seam stand the ship's frames (look 'girder'): girders round a way
// through, narrow until the rival cuts it wide ahead of the mech
// (companion.js), when the two leaves either side of the narrow way swing
// open ahead on hinges at the wide way's sides.
//
// The sky is one sphere: stars, the asteroid's own red burning overhead, and
// behind the mech the planet by night, close, with its cities lit.
//
// Everything is placed in path coordinates, and made once. What it makes of its
// own is in `root`, so that stage 6, which comes to the seam up a long climb,
// can keep it out of sight until it is near (art/starfall.js); what it adds to
// the heaps it is handed is the caller's.

import * as THREE from 'three';
import { CFG } from '../config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear: rock and plate well under 1, lamps over it.
const ROCK = [0.16, 0.12, 0.1], ROCK_DARK = [0.09, 0.07, 0.065], PLATE = [0.17, 0.16, 0.18], PLATE_DARK = [0.1, 0.095, 0.11], RIB = [0.07, 0.065, 0.075];
const THROAT = [0.22, 0.22, 0.25], RED = [2.4, 0.22, 0.1], WELD = [0.9, 0.18, 0.06], WHITE = [0.75, 0.76, 0.8], WHITE_DIM = [0.58, 0.59, 0.63], STRIP = [2.2, 2.25, 2.4];

export const DECK = -34;      // the ship's side, before the door: under the box (DOOR_BOX), with room for the lower battery
const WALL_W = 260, WALL_TOP = 70, THROAT_LEN = 36;

// The light of each kind of place: fog, exposure and the scene's lamps.
const LIGHT = {
  seam: { fog: [0.012, 0.006, 0.008], near: 300, far: 2600, hemi: 0.6, key: 1.4, rim: 1.1, fill: 0.25, env: 0.45, exposure: 1.2 },
  bay: { fog: [0.5, 0.52, 0.56], near: 120, far: 900, hemi: 1.5, key: 1.3, rim: 0.5, fill: 0.6, env: 1.0, exposure: 1.0 },
};

export function buildRock({ scene, stage, lights, tools, Mass, solid, glow, floorY, wallX, renderer, solidMat }) {
  const { P } = tools;
  const hold = (stage.holds || []).find((h) => h.boss === 'door');
  // The seam begins at the first section drawn as it (stage 6 comes to it
  // after the dish); the bay ends at the last arena's gate.
  const SEAM = (stage.sections.find((q) => q.look === 'seam') || { from: 0 }).from;
  const DOOR = hold ? hold.door : stage.length, GATE = stage.arenas.at(-1).entryS;
  const OPEN = (stage.sections.find((q) => q.kind === 'open' && q.from >= SEAM) || { from: DOOR }).from;
  const HW = CFG.DOOR_W / 2 + 1, HH = CFG.DOOR_H / 2 + 1;       // the opening in the wall
  const root = new THREE.Group();
  scene.add(root);
  let seed = 61;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const DS = 6, S0 = SEAM - 260;
  const lump = (s, k) => 1.6 * Math.sin(s * 0.071 + k * 0.31) + 1.1 * Math.sin(s * 0.19 + 1.3 + k * 0.5) + 0.7 * Math.sin(s * 0.43 + k);
  // Bare rock has no panelling and no lamps: a heap of its own, faceted.
  const stone = new Mass(63);
  const cube = (s0, s1, x0, x1, y0, y1) => [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];

  // --- The seam: a trench, rock on the left and plate on the right --------------------
  // out: how far it has opened out, 0 in the trench and 1 on the ship's side.
  const out = (s) => smooth((s - (OPEN - 150)) / 220);
  const ground = (s) => lerp(floorY(s), DECK, out(s));
  const wallUp = (s) => 46 * (1 - out(s));
  const side = (s) => wallX(s) + 380 * out(s);      // how far out the floor goes either side
  for (let s = S0; s < DOOR; s += DS) {
    const t = Math.min(s + DS, DOOR), fa = ground(s), fb = ground(t), wa = wallX(s), wb = wallX(t), ha = wallUp(s), hb = wallUp(t);
    const up = P(s, 0, fa + 50);
    // The floor: rock out to the weld, plate beyond it.
    stone.quad(P(s, -side(s) - 30, fa - 0.6), P(t, -side(t) - 30, fb - 0.6), P(t, -0.4, fb), P(s, -0.4, fa), Math.floor(s / 18) % 2 ? ROCK : ROCK_DARK, up);
    solid.quad(P(s, 0.4, fa), P(t, 0.4, fb), P(t, side(t) + 30, fb), P(s, side(s) + 30, fa), Math.floor(s / 12) % 2 ? PLATE : PLATE_DARK, up);
    glow.quad(P(s, -0.4, fa + 0.03), P(t, -0.4, fb + 0.03), P(t, 0.4, fb + 0.03), P(s, 0.4, fa + 0.03), WELD.map((v) => v * (0.6 + 0.4 * Math.sin(s * 0.37))), up);
    if (ha < 0.5 && hb < 0.5) continue;
    // The left wall: rock, lumped, leaning out a little as it rises.
    for (let k = 0; k < 4; k++) {
      const at = (q, w, f, h, j) => P(q, -w - 0.18 * h * j / 4 - Math.max(0, lump(q, j)), f + h * j / 4);
      stone.quad(at(s, wa, fa, ha, k), at(t, wb, fb, hb, k), at(t, wb, fb, hb, k + 1), at(s, wa, fa, ha, k + 1), k % 2 ? ROCK : ROCK_DARK, P(s, 0, fa + 8));
    }
    // The right wall: the ship's plating, straight up, ribbed, with two rows of red lamps.
    solid.quad(P(s, wa, fa), P(t, wb, fb), P(t, wb, fb + hb), P(s, wa, fa + ha), Math.floor(s / 24) % 2 ? PLATE : PLATE_DARK, P(s, 0, fa + 8));
    if (Math.floor(s / DS) % 4 === 0 && ha > 8) {
      solid.box(cube(s, s + 1.4, wa - 0.9, wa, fa, fa + ha), RIB);
      for (const y of [7, 22]) if (y < ha - 2) glow.box(cube(s + 3, s + 4.2, wa - 0.35, wa, fa + y, fa + y + 0.7), RED);
    }
  }
  // Boulders along the rock side's top.
  for (let s = S0; s < OPEN; s += 14 + rnd() * 16) {
    const f = ground(s), h = wallUp(s), r = 3 + rnd() * 6;
    if (h < 6) continue;
    const x = -wallX(s) - 4 - rnd() * 14, y = f + h - 2 + rnd() * 4;
    stone.box([P(s - r, x - r, y - r), P(s + r, x - r * 0.8, y - r), P(s - r * 0.9, x + r * 0.7, y - r), P(s + r * 0.8, x + r, y - r * 0.9),
      P(s - r * 0.7, x - r * 0.6, y + r * 0.8), P(s + r * 0.6, x - r * 0.7, y + r), P(s - r * 0.5, x + r * 0.5, y + r * 0.7), P(s + r * 0.7, x + r * 0.6, y + r * 0.9)], rnd() < 0.5 ? ROCK : ROCK_DARK);
  }
  // On the ship's side: the rock rising in crags on the left, out past the way,
  // and stubs of plate with a red lamp on each on the right.
  for (let s = OPEN - 60; s < DOOR - 10; s += 20 + rnd() * 16) {
    const x = -60 - rnd() * 90, r = 7 + rnd() * 12, h = 16 + rnd() * 40;
    stone.box([P(s - r, x - r, DECK - 2), P(s + r, x - r, DECK - 2), P(s - r, x + r, DECK - 2), P(s + r, x + r, DECK - 2),
      P(s - r * 0.4, x - r * 0.3, DECK + h), P(s + r * 0.5, x - r * 0.4, DECK + h * 0.8), P(s - r * 0.3, x + r * 0.5, DECK + h * 0.9), P(s + r * 0.4, x + r * 0.3, DECK + h)], rnd() < 0.5 ? ROCK : ROCK_DARK);
    const sx = 60 + rnd() * 90, sh = 3 + rnd() * 8, sw = 4 + rnd() * 5;
    solid.box(cube(s - sw, s + sw, sx - sw, sx + sw, DECK, DECK + sh), PLATE_DARK);
    glow.box(cube(s - 0.5, s + 0.5, sx - 0.5, sx + 0.5, DECK + sh, DECK + sh + 0.6), RED);
  }

  // The ground the trench is cut into, either side out of sight, at its walls'
  // tops: bare rock on the left, the ship's plating on the right. Where the
  // trench begins, the cliff it is cut into, going down out of sight: stage 6
  // comes up that face and in over its lip.
  const FAR = 900, lip = (s) => ground(s) + wallUp(s);
  const SKIRT = OPEN - 150;      // where the walls begin to sink, and the ground with them, in a step down
  for (let s = S0; s < SKIRT; s += DS * 2) {
    const t = Math.min(s + DS * 2, SKIRT), ya = lip(s) - 0.8, yb = lip(t) - 0.8, up = P(s, 0, ya + 60);
    const la = -(wallX(s) + 0.18 * wallUp(s) + 0.5), lb = -(wallX(t) + 0.18 * wallUp(t) + 0.5);
    stone.quad(P(s, -FAR, ya), P(t, -FAR, yb), P(t, lb, yb), P(s, la, ya), Math.floor(s / 30) % 2 ? ROCK : ROCK_DARK, up);
    solid.quad(P(s, wallX(s), ya + 0.8), P(t, wallX(t), yb + 0.8), P(t, FAR, yb + 0.8), P(s, FAR, ya + 0.8), Math.floor(s / 36) % 2 ? PLATE : PLATE_DARK, up);
    if (Math.floor(s / DS) % 10 === 0) for (const x of [60, 140, 260]) glow.box(cube(s, s + 1, wallX(s) + x, wallX(s) + x + 1, ya + 0.8, ya + 1.5), RED);
  }
  {
    const y = lip(SKIRT), w = wallX(SKIRT) + 8, ahead = P(SKIRT + 60, 0, DECK);
    stone.quad(P(SKIRT, -FAR, DECK - 2), P(SKIRT, -w, DECK - 2), P(SKIRT, -w, y), P(SKIRT, -FAR, y), ROCK_DARK, ahead);
    solid.quad(P(SKIRT, w, DECK - 2), P(SKIRT, FAR, DECK - 2), P(SKIRT, FAR, y), P(SKIRT, w, y), PLATE_DARK, ahead);
  }
  {
    const f = floorY(S0), top = lip(S0), w = wallX(S0), deep = f - 1400, below = P(S0 - 80, 0, f - 200);
    const N = 18, xs = Array.from({ length: N + 1 }, (_, i) => -FAR + (2 * FAR) * i / N);
    // Rock to the left of the trench and under it, plate to its right, each lumped a little.
    for (let i = 0; i < N; i++) {
      const xa = xs[i], xb = xs[i + 1], ja = lump(xa * 3, 2) * 3, jb = lump(xb * 3, 2) * 3;
      const ta = xa < -w || xa > w ? top : f, tb = xb < -w || xb > w ? top : f;
      if (xa < -w && xb > -w) {        // the edge of the trench's left wall
        stone.quad(P(S0 + ja, xa, deep), P(S0 + jb, -w, deep), P(S0, -w, top), P(S0 + ja, xa, top), ROCK_DARK, below);
        stone.quad(P(S0 + jb, -w, deep), P(S0 + jb, xb, deep), P(S0, xb, f), P(S0, -w, f), ROCK, below);
        continue;
      }
      if (xa < w && xb > w) {
        stone.quad(P(S0 + ja, xa, deep), P(S0 + jb, w, deep), P(S0, w, f), P(S0, xa, f), ROCK, below);
        solid.quad(P(S0, w, deep), P(S0, xb, deep), P(S0, xb, top), P(S0, w, top), PLATE_DARK, below);
        continue;
      }
      if (xb <= w && xa >= -w) stone.quad(P(S0 + ja, xa, deep), P(S0 + jb, xb, deep), P(S0, xb, f), P(S0, xa, f), ROCK, below);
      else if (xa >= w) solid.quad(P(S0, xa, deep), P(S0, xb, deep), P(S0, xb, top), P(S0, xa, top), i % 2 ? PLATE : PLATE_DARK, below);
      else stone.quad(P(S0 + ja, xa, deep), P(S0 + jb, xb, deep), P(S0, xb, tb), P(S0, xa, ta), i % 2 ? ROCK : ROCK_DARK, below);
    }
    // Red lamps down the plate's face.
    for (const x of [w + 30, w + 120, w + 260, w + 480]) for (let y = top - 12; y > deep + 100; y -= 90) glow.box(cube(S0 - 0.6, S0, x, x + 1.4, y, y + 1.4), RED);
  }

  // --- The wall, and the opening in it ---------------------------------------------
  // Its face looks back down the path; the opening is the door's, a little over.
  const back = P(DOOR - 50, 0, 0), face = (x0, x1, y0, y1, col) => solid.quad(P(DOOR, x0, y0), P(DOOR, x1, y0), P(DOOR, x1, y1), P(DOOR, x0, y1), col, back);
  face(-WALL_W, -HW, DECK, WALL_TOP, PLATE); face(HW, WALL_W, DECK, WALL_TOP, PLATE);
  face(-HW, HW, DECK, -HH, PLATE_DARK); face(-HW, HW, HH, WALL_TOP, PLATE_DARK);
  // Ribs up it, a band of plate across, the edge round the opening, and lamps.
  for (const x of [-230, -190, -150, -110, -75, 75, 110, 150, 190, 230]) solid.box(cube(DOOR - 1.6, DOOR, x - 1.2, x + 1.2, DECK, WALL_TOP), RIB);
  solid.box(cube(DOOR - 1.2, DOOR, -WALL_W, WALL_W, 34, 38), RIB);
  for (const [x0, x1, y0, y1] of [[-HW - 2.5, -HW, -HH - 2.5, HH + 2.5], [HW, HW + 2.5, -HH - 2.5, HH + 2.5], [-HW, HW, -HH - 2.5, -HH], [-HW, HW, HH, HH + 2.5]]) solid.box(cube(DOOR - 2.4, DOOR, x0, x1, y0, y1), RIB);
  for (const x of [-210, -170, -130, -92, 92, 130, 170, 210]) for (const y of [DECK + 8, 30, WALL_TOP - 4]) glow.box(cube(DOOR - 0.5, DOOR, x - 0.8, x + 0.8, y, y + 0.8), RED);
  for (let x = -WALL_W; x < WALL_W; x += 12) glow.box(cube(DOOR - 0.4, DOOR, x, x + 6, WALL_TOP - 0.6, WALL_TOP), RED);
  // The wall's top and its ends, so it has a thickness from the side.
  solid.quad(P(DOOR, -WALL_W, WALL_TOP), P(DOOR, WALL_W, WALL_TOP), P(DOOR + 40, WALL_W, WALL_TOP), P(DOOR + 40, -WALL_W, WALL_TOP), PLATE_DARK, P(DOOR, 0, WALL_TOP + 50));
  for (const k of [-1, 1]) solid.quad(P(DOOR, k * WALL_W, DECK), P(DOOR, k * WALL_W, WALL_TOP), P(DOOR + 40, k * WALL_W, WALL_TOP), P(DOOR + 40, k * WALL_W, DECK), PLATE_DARK, P(DOOR, k * 2 * WALL_W, 0));

  // The throat: from the opening in, narrowing to the bay's size.
  const T1 = DOOR + THROAT_LEN, tw = wallX(T1) + 1, tf = floorY(T1), tr = -floorY(T1), inside = P(DOOR + 18, 0, 0);
  solid.quad(P(DOOR, -HW, -HH), P(DOOR, HW, -HH), P(T1, tw, tf), P(T1, -tw, tf), THROAT, inside);
  solid.quad(P(DOOR, -HW, HH), P(DOOR, HW, HH), P(T1, tw, tr), P(T1, -tw, tr), THROAT, inside);
  for (const k of [-1, 1]) solid.quad(P(DOOR, k * HW, -HH), P(DOOR, k * HW, HH), P(T1, k * tw, tr), P(T1, k * tw, tf), THROAT, inside);
  for (const k of [-1, 1]) glow.quad(P(DOOR + 2, k * (HW - 0.1), -2), P(DOOR + 2, k * (HW - 0.1), 2), P(T1, k * (tw - 0.1), 1), P(T1, k * (tw - 0.1), -1), STRIP, inside);

  // --- Inside: the bay, white, and lit along its roof and the foot of its walls ---------
  const white = new Mass(8), strips = new Mass(9);
  for (let s = T1; s < GATE + 2; s += DS) {
    const t = s + DS, fa = floorY(s), fb = floorY(t), wa = wallX(s) + 1, wb = wallX(t) + 1, ra = -fa, rb = -fb;
    const col = Math.floor(s / 12) % 2 ? WHITE : WHITE_DIM, mid = P(s, 0, 0);
    white.quad(P(s, -wa, fa), P(t, -wb, fb), P(t, wb, fb), P(s, wa, fa), col, mid);
    white.quad(P(s, -wa, ra), P(t, -wb, rb), P(t, wb, rb), P(s, wa, ra), col, mid);
    for (const k of [-1, 1]) white.quad(P(s, k * wa, fa), P(t, k * wb, fb), P(t, k * wb, rb), P(s, k * wa, ra), col, mid);
    if (Math.floor(s / DS) % 3 !== 2) {
      strips.quad(P(s, -1.2, ra - 0.05), P(t, -1.2, rb - 0.05), P(t, 1.2, rb - 0.05), P(s, 1.2, ra - 0.05), STRIP, mid);
      for (const k of [-1, 1]) strips.quad(P(s, k * (wa - 0.05), fa + 0.6), P(t, k * (wb - 0.05), fb + 0.6), P(t, k * (wb - 0.05), fb + 1.0), P(s, k * (wa - 0.05), fa + 1.0), STRIP.map((v) => v * 0.5), mid);
    }
  }
  root.add(stone.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.05, flatShading: true })));
  root.add(white.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 })),
    strips.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

  // --- The frames across the seam (look 'girder') ------------------------------------------
  // The wide way is the gap the rules give once the cut has parted (gw, gh);
  // the narrow one, before (cut.gw0, cut.gh0). Girders stand all round the
  // wide way, braced across; each leaf is the half of what is between the two
  // on its side, hinged at the wide way's edge. They swing open a little ahead
  // of the gap the rules give, so nothing the mech can fly through is drawn
  // standing.
  const frames = [];
  stage.obstacles.forEach((o, index) => {
    if (o.look !== 'girder') return;
    const s0 = o.s0, s1 = o.s1, W = wallX(s0) + 1, B = floorY(s0) - 1, T = stage.tubeHH(s0) + 4, t = 1.1;
    const x0 = o.gx - o.gw, x1 = o.gx + o.gw, y0 = o.gy - o.gh, y1 = o.gy + o.gh;
    const beam = (a0, a1, b0, b1, col = PLATE_DARK) => solid.box(cube(s0, s1, a0, a1, b0, b1), col);
    // From (ax, ay) to (bx, by) across the frame, t thick.
    const brace = (ax, ay, bx, by) => {
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * t * 0.4, ny = (bx - ax) / l * t * 0.4;
      const c = [];
      for (const k of [-1, 1]) for (const [x, y] of [[ax, ay], [bx, by]]) for (const ss of [s0 + 0.5, s1 - 0.5]) c.push(P(ss, x + nx * k, y + ny * k));
      solid.box(c, RIB);
    };
    beam(-W, W, y1, y1 + t); beam(-W, W, y0 - t, y0);
    beam(-W, W, T - t, T); beam(-W, W, B, B + t);
    beam(x0 - t, x0, B, T); beam(x1, x1 + t, B, T);
    beam(-W, -W + t, B, T); beam(W - t, W, B, T);
    for (const [a, b] of [[-W + t, x0 - t], [x0, x1], [x1 + t, W - t]]) {
      brace(a, y1 + t, b, T - t); brace(b, y1 + t, a, T - t);
      brace(a, B + t, b, y0 - t); brace(b, B + t, a, y0 - t);
    }
    for (const [a, b] of [[-W + t, x0 - t], [x1 + t, W - t]]) { brace(a, y0, b, y1); brace(b, y0, a, y1); }
    for (const x of [x0 - t / 2, x1 + t / 2]) for (const y of [y1 + t, y0 - t]) glow.box(cube(s0 - 0.3, s1 + 0.3, x - 0.35, x + 0.35, y - 0.35, y + 0.35), RED);
    // The leaves, in their own space: across from the hinge (u, inward), up
    // (y, as the tube's), and back down the path (z).
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    tools.placeAt((s0 + s1) / 2, 0, 0, g.matrix);
    root.add(g);
    const half = (s1 - s0) / 2 - 0.2, gw0 = o.cut ? o.cut.gw0 : 0, gh0 = o.cut ? o.cut.gh0 : 0, gy = o.gy, w = 0.8;
    const leaves = [-1, 1].map((side) => {
      const m = new Mass(97 + side), dir = -side, L = o.gw - gw0;
      const bar = (u0, u1, b0, b1, col = PLATE) => {
        const c = [];
        for (const y of [b0, b1]) for (const u of [u0, u1]) for (const z of [half, -half]) c.push([dir * u, y, z]);
        m.box(c, col);
      };
      bar(0, w, y0, y1);                                       // the hinge's stile
      bar(L - w, L, gy - gh0 - w, gy + gh0 + w);                // beside the narrow way
      bar(L - w, o.gw, gy + gh0, gy + gh0 + w); bar(L - w, o.gw, gy - gh0 - w, gy - gh0);
      bar(o.gw - w * 0.6, o.gw, gy + gh0, y1, RIB); bar(o.gw - w * 0.6, o.gw, y0, gy - gh0, RIB);   // where the cut goes
      bar(0, o.gw, y1 - w, y1); bar(0, o.gw, y0, y0 + w);
      bar(0, L, gy - 0.35, gy + 0.35, RIB);
      const pivot = new THREE.Group();
      pivot.position.set(side < 0 ? x0 : x1, 0, 0);
      pivot.add(m.mesh(solidMat));
      g.add(pivot);
      return { pivot, side };
    });
    frames.push({ index, leaves, live: null, of: null });
  });

  // --- The sky ---------------------------------------------------------------------------
  const skyU = { uInside: { value: 0 }, uFlare: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 32), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uInside, uFlare; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float stars(vec3 d, float scale, float rare) { vec3 g = d * scale, id = floor(g), f = fract(g) - 0.5; float h = hash(id); return smoothstep(rare, 1.0, h) * smoothstep(0.32, 0.0, length(f)) * (0.6 + 2.4 * hash(id + 7.0)); }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = vec3(0.002, 0.002, 0.006);
        col += vec3(0.85, 0.85, 1.0) * stars(d, 250.0, 0.985);
        col += vec3(1.0, 0.8, 0.7) * stars(d, 90.0, 0.993) * 1.4;
        // The stone's own burning, overhead and ahead: a red sky, streaked.
        float up = max(d.y, 0.0), ahead = max(-d.z, 0.0);
        float streak = n2(vec2(atan(d.x, d.y) * 6.0, d.z * 3.0)) * 0.6 + 0.4;
        col += vec3(0.22, 0.035, 0.014) * pow(up, 1.5) * (0.5 + ahead) * streak;
        col += vec3(0.6, 0.12, 0.03) * pow(max(dot(d, normalize(vec3(0.0, 0.6, -0.8))), 0.0), 8.0) * 0.6;
        // Behind, the planet by night, near, filling the lower sky: cities lit, its rim blue.
        vec3 pc = normalize(vec3(0.15, -0.55, 0.82));
        float into = dot(d, pc);
        if (into > 0.72) {
          vec2 q = (d.xy - pc.xy) * 12.0;
          float land = smoothstep(0.45, 0.6, n2(q * 0.6) * 0.7 + n2(q * 2.1) * 0.3);
          float city = smoothstep(0.8, 0.97, n2(q * 14.0)) * land;
          col = vec3(0.004, 0.006, 0.014) + vec3(0.004, 0.005, 0.008) * land + vec3(1.2, 0.7, 0.3) * city * 0.45;
          col += vec3(0.05, 0.16, 0.42) * exp(-(into - 0.72) * 40.0);
        } else col += vec3(0.04, 0.12, 0.32) * exp(-(0.72 - into) * 30.0);
        col += vec3(1.6, 1.5, 1.4) * uFlare;
        gl_FragColor = vec4(mix(col, vec3(0.55, 0.57, 0.6), uInside), 1.0);
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;

  // --- Light ---------------------------------------------------------------------------
  // placeAt's third column points back down the path.
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), TINT = new THREE.Color();
  let flare = 0;
  function frame(sim, dt) {
    const p = sim.player;
    flare = Math.max(0, flare - dt * 1.5);
    for (const f of frames) {
      if (f.of !== sim) { f.of = sim; f.live = sim.obstacles.find((o) => o.index === f.index) || null; }
      const k = f.live && f.live.cut ? f.live.cut.k : 0, a = (Math.PI / 2) * smooth(k * 2.5);
      for (const l of f.leaves) l.pivot.rotation.y = -l.side * a;
    }
    // While the door's lens burns, everything stays lit from it.
    const d = sim.boss && sim.boss.kind === 'door' ? sim.boss : null;
    if (d && d.lens && d.lens.state === 'fire') flare = Math.max(flare, 0.3);
    skyU.uFlare.value = flare * 0.25;
    if (sim.mode === 'arena') return;     // the core lights itself
    tools.placeAt(p.s, 0, 0, M);
    X.setFromMatrixColumn(M, 0); Y.setFromMatrixColumn(M, 1); Z.setFromMatrixColumn(M, 2);
    // Inside is the bay's light, eased in through the door.
    const k = smooth((p.s - (DOOR - 10)) / 60), A = LIGHT.seam, B = LIGHT.bay;
    skyU.uInside.value = k;
    scene.fog.color.setRGB(lerp(A.fog[0], B.fog[0], k), lerp(A.fog[1], B.fog[1], k), lerp(A.fog[2], B.fog[2], k));
    scene.fog.near = lerp(A.near, B.near, k); scene.fog.far = lerp(A.far, B.far, k);
    scene.background.copy(scene.fog.color);
    scene.environmentIntensity = lerp(A.env, B.env, k);
    renderer.toneMappingExposure = lerp(A.exposure, B.exposure, k);
    lights.hemi.color.setRGB(0.45, 0.35, 0.5).lerp(TINT.setRGB(1, 1, 1.05), k);
    lights.hemi.groundColor.setRGB(0.12, 0.05, 0.04).lerp(TINT.setRGB(0.8, 0.8, 0.85), k);
    lights.hemi.intensity = lerp(A.hemi, B.hemi, k) + flare;
    // The key is the stone's red burning, from above and a little ahead; the rim, the planet behind and below.
    lights.key.position.set(0, 0, 0).addScaledVector(Y, 1).addScaledVector(Z, -0.3).addScaledVector(X, -0.3);
    lights.key.color.setRGB(1, 0.42, 0.28).lerp(TINT.setRGB(1, 1, 1), k);
    lights.rim.position.set(0, 0, 0).addScaledVector(Y, -0.4).addScaledVector(Z, 0.9);
    lights.rim.color.setRGB(0.45, 0.65, 1.2);
    lights.key.intensity = lerp(A.key, B.key, k) + 2 * flare; lights.rim.intensity = lerp(A.rim, B.rim, k); lights.fill.intensity = lerp(A.fill, B.fill, k);
  }
  // The lens firing whitens everything.
  function consume(e) { if (e.type === 'greatlaser' && e.door) flare = 1; }
  return { sky, frame, consume, root, foe: { tint: 1, lamp: 1.2 } };
}
