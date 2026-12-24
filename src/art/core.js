// core.js — stage 6's last room, the core: the room that drives the asteroid,
// where the crab is fought (src/crab.js). A drum of white plating seamed with
// violet, a roof over it with a dark shaft in the middle that the crab's
// cables come down from, a lamp in a collar round its mouth, and the well in the
// floor: grating 50 across with the core's light coming up through it. Six rods
// stand in a ring round it, pillars of white plating with violet lamps, the
// room's only cover; a rod the great laser burnt glows white, and drops through
// its socket into the floor as the beam ends. Its socket stays, a square of
// light.
//
// While the lens gathers and burns the room's lamps go down and the floor is
// lit from the lens, with a band of light running from the face to the mech;
// what cover shadows stays dark. That shadow is worked out for every point of
// the floor as the rules work out whether the lens can see the mech there
// (seen() in src/crab.js): a line from the lens to a mech standing on that
// point, against every box of cover. So what is dark is safe.
// At the end the light up the well goes out, the grating opens under the crab,
// and it drops through.
// world.js calls buildCore for an arena whose `look` is 'core'.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Colours, linear: plating under 1, lights over it.
const WHITE = [0.8, 0.8, 0.84], PALE = [0.64, 0.64, 0.7], SEAM = [0.24, 0.14, 0.38], DARK = [0.05, 0.04, 0.07], RIB = [0.56, 0.56, 0.62];
const VIOLET = [1.3, 0.5, 2.3], LAMP = [1.8, 1.8, 2.2], CORE = [2.2, 1.4, 3.0], GREEN = [0.25, 1.7, 0.9];
const WELL = 25;              // the well's grating: 50 across
const PIT = 60;               // how far down the well goes before its light

// The light in here: white and quiet, and violet when the lens is lit.
const LIGHT = { fog: [0.2, 0.19, 0.25], near: 140, far: 700, hemi: 1.1, key: 1.1, rim: 0.8, fill: 0.3, env: 0.9 };

export function buildCore({ scene, stage, tools, Mass, solidMat, renderer, lights, floorY, roofY, wallX }) {
  const { P, placeAt, world } = tools, A = stage.arena, R = A.radius + 2, OUT = R + 6, Y0 = A.floorY, Y1 = A.topY;
  const AP = (r, a, y) => P(A.cs + r * Math.cos(a), A.cx + r * Math.sin(a), y);
  const centre = P(A.cs, A.cx, (Y0 + Y1) / 2), above = P(A.cs, A.cx, 1e4), below = P(A.cs, A.cx, -1e4);
  const gw = wallX(A.entryS), gTop = roofY(A.entryS) + 4, gHalf = Math.asin(Math.min(0.99, gw / R)), deckY = floorY(A.entryS);
  const inGate = (a) => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < gHalf;
  // The room's plating is its own: white paint, not the station's bare metal,
  // with the mech's panelling laid on large. Its lamps are a heap of their own,
  // so they can be put down, and the well's light another.
  const paint = dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.42 }), { scale: 0.07, bump: 0.7, tint: 0.3, rough: 0.4, wear: 0.12, bare: 0x8a8d96 });
  const solid = new Mass(11), lamps = new Mass(13), well = new Mass(17);
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const wellMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const ring = (heap, r0, r1, a0, a1, y, col, toward = above) => heap.quad(AP(r0, a0, y), AP(r1, a0, y), AP(r1, a1, y), AP(r0, a1, y), col, toward);

  // --- The drum ------------------------------------------------------------------
  const SEG = 128, rings = [WELL + 3, 40, 60, 79, 91, 110, 130, R];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * TAU, a1 = ((i + 1) / SEG) * TAU, am = (a0 + a1) / 2, gate = inGate(am);
    // Floor: white plating in rings, the ring the rods stand on seamed violet.
    for (let k = 0; k < rings.length - 1; k++) {
      const v = 0.9 + 0.1 * ((k + (i >> 2)) % 2);
      ring(solid, rings[k], rings[k + 1], a0, a1, Y0, rings[k] === 79 ? [0.5, 0.42, 0.62] : WHITE.map((c) => c * v));
    }
    ring(solid, WELL, WELL + 3, a0, a1, Y0, SEAM);
    // The wall, its outside and its top; over the gate only what is above it.
    const lo = gate ? gTop : Y0;
    solid.quad(AP(R, a0, lo), AP(R, a1, lo), AP(R, a1, Y1), AP(R, a0, Y1), WHITE, centre);
    if (lo < Y0 + 3) solid.quad(AP(R - 0.05, a0, Y0), AP(R - 0.05, a1, Y0), AP(R - 0.05, a1, Y0 + 3), AP(R - 0.05, a0, Y0 + 3), SEAM, centre);
    solid.quad(AP(OUT, a0, Math.max(lo, deckY)), AP(OUT, a1, Math.max(lo, deckY)), AP(OUT, a1, Y1 + 4), AP(OUT, a0, Y1 + 4), PALE, centre, true);
    if (gate) solid.quad(AP(R, a0, lo), AP(OUT, a0, lo), AP(OUT, a1, lo), AP(R, a1, lo), RIB, centre);
    // The roof: white plating, darker in the middle, and over the well a shaft
    // going up into the dark.
    ring(solid, 32, 70, a0, a1, Y1, PALE.map((c) => c * 0.7), below);
    ring(solid, 70, OUT, a0, a1, Y1, PALE, below);
    ring(solid, 0, OUT, a0, a1, Y1 + 4, PALE.map((c) => c * 0.6), above);
    solid.quad(AP(32, a0, Y1), AP(32, a1, Y1), AP(32, a1, Y1 + 40), AP(32, a0, Y1 + 40), DARK, centre);
    ring(solid, 0, 33, a0, a1, Y1 + 40, DARK, below);
    // The shaft's lamp: a collar standing down from the roof round its mouth,
    // the light let into a groove in the underside, with fins across it.
    const far = AP(1e4, am, Y1), side = (rr, y0, y1, col, toward) => solid.quad(AP(rr, a0, y0), AP(rr, a1, y0), AP(rr, a1, y1), AP(rr, a0, y1), col, toward);
    ring(solid, 31, 32.6, a0, a1, Y1 - 3, RIB, below); ring(solid, 34.4, 36, a0, a1, Y1 - 3, RIB, below);
    side(31, Y1 - 3, Y1, SEAM, centre); side(36, Y1 - 3, Y1, RIB, far);
    side(32.6, Y1 - 3, Y1 - 2.1, PALE, far); side(34.4, Y1 - 3, Y1 - 2.1, PALE, centre);
    ring(lamps, 32.6, 34.4, a0, a1, Y1 - 2.1, LAMP, below);
    if (i % 2 === 0) {
      const b = a0 + 0.006, y = Y1 - 2.9;
      solid.box([AP(32.6, a0, y), AP(34.4, a0, y), AP(32.6, b, y), AP(34.4, b, y), AP(32.6, a0, Y1 - 2.1), AP(34.4, a0, Y1 - 2.1), AP(32.6, b, Y1 - 2.1), AP(34.4, b, Y1 - 2.1)], PALE.map((c) => c * 0.6));
    }
    // The hull outside, as far as the path's own deck reaches.
    const reach = (a) => (Math.cos(a) < -0.001 ? Math.min(640, (A.cs - A.entryS) / -Math.cos(a)) : 640);
    if (reach(a0) > OUT + 1 && reach(a1) > OUT + 1) {
      const q = [AP(OUT, a0, deckY), AP(reach(a0), a0, deckY), AP(reach(a1), a1, deckY), AP(OUT, a1, deckY)];
      solid.quad(q[0], q[1], q[2], q[3], PALE, above);
    }
    // Lamps: a band round the foot of the wall, one under the roof, a seam of
    // violet between; rings on the floor and the roof.
    for (const [y, col, h] of [[Y0 + 3.2, VIOLET, 0.2], [Y0 + 24, VIOLET, 0.12], [Y1 - 1.5, LAMP, 0.3]]) {
      if (y > lo) lamps.quad(AP(R - 0.1, a0, y - h), AP(R - 0.1, a1, y - h), AP(R - 0.1, a1, y + h), AP(R - 0.1, a0, y + h), col, centre);
    }
    for (const r of [60, 110, R - 0.6]) ring(lamps, r - 0.14, r + 0.14, a0, a1, Y0 + 0.05, r > 140 ? VIOLET : VIOLET.map((c) => c * 0.5));
    ring(lamps, 99.7, 100.3, a0, a1, Y1 - 0.05, LAMP, below);
    for (let k = 0; k < 4; k++) {
      const y = Y1 + 8 + k * 8;
      well.quad(AP(31.9, a0, y), AP(31.9, a1, y), AP(31.9, a1, y + 0.3), AP(31.9, a0, y + 0.3), VIOLET, centre);
    }
    if (i % 4 === 0 && !gate) {
      // A rib standing off the wall, with a strip of light up its face.
      const b = a0 + 0.014;
      solid.box([AP(R - 2.2, a0, Y0), AP(R, a0, Y0), AP(R - 2.2, b, Y0), AP(R, b, Y0), AP(R - 0.8, a0, Y1), AP(R, a0, Y1), AP(R - 0.8, b, Y1), AP(R, b, Y1)], RIB);
      lamps.quad(AP(R - 2.25, a0 + 0.005, Y0 + 5), AP(R - 2.25, a0 + 0.009, Y0 + 5), AP(R - 0.85, a0 + 0.009, Y1 - 5), AP(R - 0.85, a0 + 0.005, Y1 - 5), i % 16 === 0 ? VIOLET : LAMP.map((c) => c * 0.6), centre);
    }
    if (i % 8 === 0) {
      // The roof's ribs, spokes from the shaft to the wall.
      const b = a0 + 0.008;
      solid.box([AP(32, a0, Y1 - 2.5), AP(R, a0, Y1 - 2.5), AP(32, b, Y1 - 2.5), AP(R, b, Y1 - 2.5), AP(32, a0, Y1), AP(R, a0, Y1), AP(32, b, Y1), AP(R, b, Y1)], RIB);
      // ...and a seam of light out across the floor from the well.
      lamps.quad(AP(WELL + 3, a0 - 0.003, Y0 + 0.05), AP(WELL + 3, a0 + 0.003, Y0 + 0.05), AP(R, a0 + 0.0006, Y0 + 0.05), AP(R, a0 - 0.0006, Y0 + 0.05), VIOLET.map((c) => c * 0.35), above);
    }
    // The well: down to where the core's light is, banded with violet.
    solid.quad(AP(WELL, a0, Y0 - PIT), AP(WELL, a1, Y0 - PIT), AP(WELL, a1, Y0), AP(WELL, a0, Y0), SEAM, centre);
    for (let k = 1; k < 6; k++) well.quad(AP(WELL - 0.1, a0, Y0 - k * 10), AP(WELL - 0.1, a1, Y0 - k * 10), AP(WELL - 0.1, a1, Y0 - k * 10 + 0.5), AP(WELL - 0.1, a0, Y0 - k * 10 + 0.5), VIOLET, centre);
    ring(well, 0, WELL, a0, a1, Y0 - PIT, CORE);
    ring(lamps, WELL + 0.1, WELL + 0.7, a0, a1, Y0 + 0.06, CORE);
  }
  // The gate: a frame of green light on the inside, and a ramp of floor down
  // from the path's end.
  const gs = A.entryS + 2.2, t = 0.4;
  const lampBox = (s0, s1, x0, x1, y0, y1, col) => lamps.box([P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)], col);
  lampBox(gs, gs + 0.3, -gw - t, -gw, Y0, gTop, GREEN); lampBox(gs, gs + 0.3, gw, gw + t, Y0, gTop, GREEN);
  lampBox(gs, gs + 0.3, -gw - t, gw + t, gTop, gTop + t, GREEN);
  solid.quad(P(A.entryS - 2, -gw, deckY), P(A.entryS - 2, gw, deckY), P(A.entryS + 44, gw, Y0), P(A.entryS + 44, -gw, Y0), PALE, above);
  // Under each rod, its socket: dark, with a square of light round it.
  for (const o of A.cover) {
    const g = 0.8;
    solid.quad(P(o.s0 - g, o.x0 - g, Y0 + 0.04), P(o.s1 + g, o.x0 - g, Y0 + 0.04), P(o.s1 + g, o.x1 + g, Y0 + 0.04), P(o.s0 - g, o.x1 + g, Y0 + 0.04), DARK, above);
    for (const [s0, s1, x0, x1] of [[o.s0 - g, o.s1 + g, o.x0 - g, o.x0 - g + 0.35], [o.s0 - g, o.s1 + g, o.x1 + g - 0.35, o.x1 + g], [o.s0 - g, o.s0 - g + 0.35, o.x0 - g, o.x1 + g], [o.s1 + g - 0.35, o.s1 + g, o.x0 - g, o.x1 + g]]) {
      lamps.quad(P(s0, x0, Y0 + 0.07), P(s1, x0, Y0 + 0.07), P(s1, x1, Y0 + 0.07), P(s0, x1, Y0 + 0.07), VIOLET, above);
    }
  }
  scene.add(solid.mesh(paint), lamps.mesh(lampMat), well.mesh(wellMat));

  // The core's light, up the well.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(WELL - 0.5, WELL - 0.5, PIT + 14, 48, 1, true).translate(0, (PIT + 14) / 2, 0), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain; varying vec2 vUv;
      void main() {
        float up = vUv.y, rise = pow(0.5 + 0.5 * sin(up * 30.0 - uTime * 2.0 + vUv.x * 12.566), 6.0);
        gl_FragColor = vec4(vec3(1.2, 0.8, 2.2) * uGain * (1.0 - up) * (0.05 + 0.08 * rise), 1.0);
      }`,
  }));
  column.matrixAutoUpdate = false;
  placeAt(A.cs, A.cx, Y0 - PIT, column.matrix);
  scene.add(column);

  // --- The grating over the well: two halves, which fall open at the end -----------
  // Each is made about its hinge, the outer edge of its half (local: x across
  // the well, z along the hinge, y up).
  const grates = [-1, 1].map((side) => {
    const heap = new Mass(29 + side), bar = 0.6, gap = 2.6;
    const q = (x0, x1, z0, z1, y0, y1, col) => heap.box([[x0, y0, z0], [x0, y0, z1], [x1, y0, z0], [x1, y0, z1], [x0, y1, z0], [x0, y1, z1], [x1, y1, z0], [x1, y1, z1]], col);
    // Bars across, from the well's edge to the middle.
    for (let z = -WELL + gap / 2; z < WELL; z += gap) {
      const reach = Math.sqrt(Math.max(0, WELL * WELL - z * z));
      if (reach < 1) continue;
      q(WELL - reach, WELL, z - bar / 2, z + bar / 2, -0.9, 0, RIB);
    }
    // ...two beams under them, and the hinge.
    for (const x of [WELL * 0.35, WELL * 0.75]) {
      const reach = Math.sqrt(WELL * WELL - (WELL - x) * (WELL - x));
      q(x - 0.6, x + 0.6, -reach, reach, -2.2, -0.9, SEAM);
    }
    q(-0.2, 1.2, -WELL * 0.35, WELL * 0.35, -2.4, 0, SEAM);
    const mesh = heap.mesh(solidMat);
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return { side, mesh, open: 0 };
  });

  // --- The rods ------------------------------------------------------------------
  // A ring of eight corners: a square `half` across, its edges taken off.
  const eight = (half, cut) => [[half, half - cut], [half - cut, half], [cut - half, half], [-half, half - cut], [-half, cut - half], [cut - half, -half], [half - cut, -half], [half, cut - half]];
  // Its sides alone, and what is asked of its ends: `top` a lid, `lip` how far
  // in a ledge goes, above and below. Nothing is laid across the inside: the
  // camera can be in a rod, and must then see out of it.
  function prism(heap, half, cut, y0, y1, col, { top = false, lip = 0 } = {}) {
    const p = eight(half, cut), mid = [0, (y0 + y1) / 2, 0], q = eight(half - lip, cut - lip * 0.6);
    for (let i = 0; i < 8; i++) {
      const a = p[i], b = p[(i + 1) % 8];
      heap.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, mid, true);
    }
    const flat = (y, a, b, c, e, toward) => heap.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [e[0], y, e[1]], col, [0, toward, 0]);
    if (top) for (const [i, j, k, l] of [[0, 1, 2, 3], [3, 4, 7, 0], [4, 5, 6, 7]]) flat(y1, p[i], p[j], p[k], p[l], 1e4);
    if (lip) for (let i = 0; i < 8; i++) for (const [y, toward] of [[y1, 1e4], [y0, -1e4]]) {
      if (y === y0 || !top) flat(y, p[i], p[(i + 1) % 8], q[(i + 1) % 8], q[i], toward);
    }
  }
  const heatGeo = new THREE.BoxGeometry(12.6, 33, 12.6).translate(0, 17.5, 0);
  const rods = A.cover.filter((o) => o.rod !== undefined).map((o) => {
    const h = o.y1 - o.y0, body = new Mass(40 + o.rod), light = new Mass(50 + o.rod);
    prism(body, 6.3, 2, 0, 2.4, SEAM, { lip: 0.4 });
    prism(body, 6, 1.6, 2.4, h - 2, WHITE);
    for (const y of [11, 22]) prism(body, 6.15, 1.7, y, y + 1.4, SEAM, { lip: 0.2 });
    prism(body, 6.3, 2, h - 2, h, SEAM, { top: true, lip: 0.4 });
    // Lamps: a strip up the middle of each face between the bands, and a line
    // round each band.
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (const [y0, y1] of [[4, 10], [13.4, 21], [24.4, h - 3.5]]) {
        const w = 0.35, f = 6.03, ax = nz ? -w : f * nx, bx = nz ? w : f * nx, az = nx ? -w : f * nz, bz = nx ? w : f * nz;
        light.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], VIOLET, [nx * 100, (y0 + y1) / 2, nz * 100]);
      }
    }
    for (const y of [12.4, 23.4]) prism(light, 6.18, 1.72, y - 0.12, y + 0.06, LAMP);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });      // lit outwards only
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    const solidMesh = body.mesh(paint), lampMesh = light.mesh(mat);
    const heat = new THREE.Mesh(heatGeo, new THREE.ShaderMaterial({
      uniforms: { uGain: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform float uGain; varying vec3 vN, vV; void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(2.6, 2.4, 2.8) * uGain * (0.25 + 0.55 * f), 1.0); }',
    }));
    heat.visible = false;
    for (const m of [solidMesh, lampMesh, heat]) { m.matrixAutoUpdate = false; m.frustumCulled = false; g.add(m); }
    scene.add(g);
    const s = (o.s0 + o.s1) / 2, x = (o.x0 + o.x1) / 2;
    placeAt(s, x, Y0, g.matrix);
    return { rod: o.rod, s, x, h, g, mat, heat, burn: 0, fall: -1, way: 0, base: g.matrix.clone() };
  });

  // --- The lens's light on the floor, and the shadows -------------------------------
  // Local to the floor's middle: x across, y up, z towards the gate.
  const MOST = 8;
  const floorU = {
    uLens: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector2(1, 0) }, uAim: { value: new THREE.Vector2(1, 0) },
    uStand: { value: CFG.ARENA_STAND }, uGain: { value: 0 }, uFire: { value: 0 }, uTime: { value: 0 }, uCount: { value: 0 },
    uMin: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, uMax: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) },
    uWide: { value: CFG.CRAB_BEAM_RADIUS }, uRoom: { value: R },
  };
  const lit = new THREE.Mesh(new THREE.CircleGeometry(R, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: floorU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      #define MOST ${MOST}
      uniform vec3 uLens, uMin[MOST], uMax[MOST]; uniform vec2 uFwd, uAim;
      uniform float uStand, uGain, uFire, uTime, uWide, uRoom; uniform int uCount;
      varying vec3 vAt;
      // Whether any box is between the lens and b.
      bool hidden(vec3 a, vec3 b) {
        vec3 d = b - a;
        d += vec3(1e-4) * (step(0.0, d) * 2.0 - 1.0) * step(abs(d), vec3(1e-4));
        vec3 inv = 1.0 / d;
        for (int i = 0; i < MOST; i++) {
          if (i >= uCount) break;
          vec3 t0 = (uMin[i] - a) * inv, t1 = (uMax[i] - a) * inv;
          vec3 lo = min(t0, t1), hi = max(t0, t1);
          float enter = max(max(lo.x, lo.y), lo.z), leave = min(min(hi.x, hi.y), hi.z);
          if (enter < leave && leave > 0.0 && enter < 1.0) return true;
        }
        return false;
      }
      void main() {
        vec3 at = vec3(vAt.x, uStand, vAt.z);
        vec2 rel = at.xz - uLens.xz;
        float d = length(rel);
        // Behind its face its own shell is in the way.
        if (dot(rel, uFwd) < 0.0 || hidden(uLens, at)) discard;
        float along = dot(rel, uAim), across = abs(rel.x * uAim.y - rel.y * uAim.x);
        float band = along > 0.0 ? smoothstep(uWide * 1.05, uWide * 0.7, across) : 0.0;
        float run = pow(0.5 + 0.5 * sin(along * 0.16 - uTime), 6.0);
        float fade = 1.0 - 0.55 * smoothstep(20.0, uRoom * 1.6, d);
        float edge = smoothstep(uRoom, uRoom - 2.0, length(vAt.xz));
        float wash = uGain * (0.1 + 0.3 * uGain) + uFire * 0.25;
        float lane = band * (uGain * (0.2 + 0.45 * run * uGain) + uFire * (0.7 + 0.3 * run));
        vec3 col = vec3(0.9, 0.65, 1.7) * wash + mix(vec3(1.1, 0.8, 2.0), vec3(2.2, 2.0, 2.6), uFire) * lane;
        gl_FragColor = vec4(col * fade * edge, 1.0);
      }`,
  }));
  lit.matrixAutoUpdate = false; lit.frustumCulled = false; lit.visible = false; lit.renderOrder = 3;
  placeAt(A.cs, A.cx, Y0 + 0.12, lit.matrix);
  scene.add(lit);
  // Path coordinates into the floor's own.
  const local = (s, x, y, out) => out.set(x - A.cx, y - Y0, -(s - A.cs));

  // --- Each picture -----------------------------------------------------------------
  const FOG = new THREE.Color(), WHITE_HOT = new THREE.Color(3, 2.8, 3.2), C = new THREE.Color();
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), HINGE = new THREE.Matrix4();
  let clock = 0, gathered = 0, fired = 0, dim = 0, out = 0;
  const fight = (sim) => [sim.boss, sim.leaving].find((b) => b && b.kind === 'crab');

  function frame(sim, dt, camera, fx) {
    clock += dt;
    // In here: in the arena, and in this one (stage 6 is at its dish first).
    const c = fight(sim), arena = sim.mode === 'arena' && sim.stage.arena === A, z = c && c.laser;
    column.material.uniforms.uTime.value = clock;

    // The rods: standing, burning, or going down through the floor.
    for (const r of rods) {
      const there = !arena || sim.arenaObstacles.some((o) => o.rod === r.rod);
      const burning = !!(z && z.burnt.includes(r.rod));
      r.burn = lerp(r.burn, burning || (!there && r.fall < 1) ? 1 : 0, ease(burning ? 3 : 1.5, dt));
      // (On the path only from the bay on: they would stand in the sky over the dish.)
      if (there) { r.fall = -1; r.g.visible = arena || (sim.mode === 'path' && sim.player.s > A.entryS - 900); }
      else if (r.fall < 0) {
        r.fall = 0;
        const f = c && c.felled.find((q) => q.rod === r.rod);
        r.way = f ? f.way : 0;
        world(r.s, r.x, Y0 + r.h * 0.6, V);
        fx.flash(V, null, 18, PAL.white, 0.3, 1.4);
        fx.sparks(V, null, 40, PAL.white, 40, 0.2, 0.8);
      }
      if (r.fall >= 0) {
        r.fall = Math.min(1, r.fall + dt / 1.1);
        const f = r.fall * r.fall;
        r.g.visible = r.fall < 1;
        // It leans away from the lens as it goes, and drops into its socket.
        r.g.matrix.copy(r.base).multiply(M.makeTranslation(0, -(r.h + 4) * f, 0))
          .multiply(M2.makeRotationAxis(V2.set(Math.cos(r.way), 0, Math.sin(r.way)), 0.12 * Math.sqrt(r.fall)));
        r.g.matrixWorldNeedsUpdate = true;
        if (r.fall < 1 && dt > 0) {
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * TAU;
            fx.sparks(world(r.s + Math.cos(a) * 6.5, r.x + Math.sin(a) * 6.5, Y0 + 0.3, V), null, 3, i ? PAL.white : PAL.violet, 18, 0.14, 0.5);
          }
          if (Math.random() < dt * 20) fx.dust(world(r.s, r.x, Y0 + 0.5, V), V2.set(0, 1, 0), 3, PAL.white, 10, 1.2);
        }
      } else if (r.fall < 0) { r.g.matrix.copy(r.base); r.g.matrixWorldNeedsUpdate = true; }
      r.heat.visible = r.burn > 0.02;
      r.heat.material.uniforms.uGain.value = r.burn * (0.8 + 0.2 * Math.sin(clock * 40 + r.rod));
      r.mat.color.setScalar(1).lerp(WHITE_HOT, r.burn);
    }

    // The grating falls open under the crab as it drops through.
    const open = c && (c.sinkV > 0 || c.gone) ? 1 : 0;
    for (const q of grates) {
      q.open = open ? Math.min(1, q.open + dt / 0.5) : 0;
      // The hinge at the well's edge, across from the half it holds.
      placeAt(A.cs, A.cx + q.side * WELL, Y0, HINGE);
      HINGE.multiply(M.makeRotationY(q.side > 0 ? Math.PI : 0)).multiply(M2.makeRotationZ(-(q.open * q.open) * 1.5));
      q.mesh.matrix.copy(HINGE);
      q.mesh.matrixWorldNeedsUpdate = true;
    }

    // The lens's light on the floor, and its shadows.
    gathered = z && z.state === 'gather' ? z.k : Math.max(0, gathered - dt * 3);
    fired = z && z.state === 'fire' ? 1 : Math.max(0, fired - dt * 4);
    lit.visible = arena && !!c && (gathered > 0.01 || fired > 0.01);
    if (lit.visible) {
      const h = c.hull;
      local(z ? z.s : h.s, z ? z.x : h.x, z ? z.y : h.y, floorU.uLens.value);
      floorU.uFwd.value.set(h.hx, -h.hs);
      const p = sim.player, ax = p.x - (z ? z.x : h.x), as = p.s - (z ? z.s : h.s), d = Math.hypot(ax, as) || 1;
      if (z) floorU.uAim.value.set(z.dx, -z.ds).normalize(); else floorU.uAim.value.set(ax / d, -as / d);
      floorU.uGain.value = gathered; floorU.uFire.value = fired;
      floorU.uTime.value = (floorU.uTime.value + dt * (3 + 14 * gathered * gathered)) % (TAU * 1000);
      let n = 0;
      for (const o of sim.arenaObstacles) {
        if (n >= MOST) break;
        local(o.s1, o.x0, o.y0, floorU.uMin.value[n]);
        local(o.s0, o.x1, o.y1, floorU.uMax.value[n]);
        n++;
      }
      floorU.uCount.value = n;
    }

    // The room's lamps go down as the lens gathers, and the well's as the
    // core's light goes up the cables into the crab.
    dim = lerp(dim, arena && c ? Math.max(gathered, fired) : 0, ease(4, dt || 1));
    const drawn = c && arena && (c.phase === 2 || c.ai === 'cables' || c.ai === 'open') && !c.ended ? 1 : 0;
    lampMat.color.setScalar(1 - 0.85 * dim + 0.6 * fired * (Math.floor(clock * 30) % 2));
    wellMat.color.setScalar(1 - 0.55 * drawn + (open ? 1.5 : 0));
    // The light up the well goes out with the crab: it is drawn after all smoke
    // (LAYER.LIGHT), and would show through its last as a violet box.
    out = lerp(out, c && c.ended ? 1 : 0, ease(8, dt || 1));
    column.material.uniforms.uGain.value = (1 - 0.6 * drawn) * (1 - out);
    column.visible = out < 0.99;

    if (!arena) return;
    FOG.setRGB(...LIGHT.fog).lerp(C.setRGB(0.05, 0.03, 0.09), dim);
    scene.fog.color.copy(FOG); scene.fog.near = LIGHT.near; scene.fog.far = LIGHT.far; scene.background.copy(FOG);
    scene.environmentIntensity = LIGHT.env * (1 - 0.85 * dim);
    renderer.toneMappingExposure = 1.05;
    lights.hemi.color.setRGB(0.85, 0.85, 1); lights.hemi.groundColor.setRGB(0.45, 0.4, 0.55);
    lights.hemi.intensity = LIGHT.hemi * (1 - 0.85 * dim) + 0.4 * fired;
    lights.key.color.setRGB(1, 0.98, 1.05); lights.rim.color.setRGB(0.8, 0.45, 1.3);
    placeAt(A.cs, A.cx, 0, M); M.extractBasis(X, Y, Z);
    lights.key.position.set(0, 0, 0).addScaledVector(Y, 1).addScaledVector(X, 0.25).addScaledVector(Z, 0.2);
    lights.rim.position.set(0, 0, 0).addScaledVector(Y, -0.1).addScaledVector(X, -0.6).addScaledVector(Z, -0.7);
    lights.key.intensity = LIGHT.key * (1 - 0.9 * dim); lights.rim.intensity = LIGHT.rim + 1.2 * dim; lights.fill.intensity = LIGHT.fill;
  }
  return { frame };
}
