// hall.js — stage 4's relay hall, deep in the flagship (the fight's rules are
// in src/hall.js): a drum of dark plating ribbed with conduits, a reactor well
// lit violet under the middle of the floor, a roof hung with cable trays and
// lamps, and three relays standing round the well, pylons of stacked
// capacitor rings each fed by a conduit across the floor. While the rival is
// up a relay is warded, a shell of light round it with its fin riding above
// (render.js draws the fins); broken, it is a burning stump that arcs. The far
// door is a pair of armoured leaves across the way on, which the rival cuts
// open at the end: a line of white heat round the frame, and they fall in.
// world.js calls buildHall for an arena whose `look` is 'hall'. Beyond the far
// door, on stage 4, is the ship's spine (space.js); on a stage of another
// look, a short passage that leads nowhere.

import * as THREE from 'three';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Colours, linear: plating well under 1, lights over it.
const PLATE = [0.17, 0.17, 0.2], DARK = [0.08, 0.08, 0.1], RIB = [0.22, 0.22, 0.26], STEEL = [0.3, 0.3, 0.34], HAZARD = [0.55, 0.4, 0.07];
const VIOLET = [1.3, 0.35, 1.9], RED = [2.2, 0.22, 0.12], AMBER = [2.0, 1.0, 0.25], COOL = [0.35, 1.2, 1.7], WHITE = [2.2, 2.2, 2.4], GREEN = [0.25, 1.7, 0.9];

// The light in the hall, and once the last relay has gone (alarm).
const LIGHT = { fog: [0.03, 0.018, 0.04], near: 70, far: 520, hemi: 0.75, key: 0.85, rim: 1.4, fill: 0.2, env: 0.5 };

export function buildHall({ scene, stage, tools, Mass, solid, glow, seg, corners, block, lamp, solidMat, glowMat, renderer, lights }) {
  const { P, placeAt, world } = tools, A = stage.arena, R = A.radius + 2, OUT = R + 6, Y0 = A.floorY, Y1 = A.topY;
  const AP = (r, a, y) => P(A.cs + r * Math.cos(a), A.cx + r * Math.sin(a), y);
  const L = (s, x, y) => P(A.cs + s, A.cx + x, y);
  const centre = P(A.cs, A.cx, (Y0 + Y1) / 2), above = P(A.cs, A.cx, 1e4), below = P(A.cs, A.cx, -1e4);
  const gw = stage.tubeHW(A.entryS) + 2, gh = stage.tubeHH(A.entryS) + 1.5;
  const door = A.door || { hw: gw - 2, hh: gh - 1.5 }, dw = door.hw + 2, dh = door.hh + 1.5;
  const gateHalf = Math.asin(Math.min(0.99, gw / R)), doorHalf = Math.asin(Math.min(0.99, dw / R));
  const near = (a, at, half) => Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) < half;
  let seed = 77;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // --- The drum ------------------------------------------------------------------
  const SEG = 112, rings = [0, 16, 26, 44, 66, 90, R];
  for (let i = 0; i < SEG; i++) {
    const a0 = (i / SEG) * TAU, a1 = ((i + 1) / SEG) * TAU, am = (a0 + a1) / 2;
    // Floor: plating in rings, darker towards the well.
    for (let k = 1; k < rings.length - 1; k++) {
      const q = [AP(rings[k], a0, Y0), AP(rings[k + 1], a0, Y0), AP(rings[k + 1], a1, Y0), AP(rings[k], a1, Y0)];
      const v = 0.85 + 0.15 * ((k + i) % 2);
      solid.quad(q[0], q[1], q[2], q[3], [PLATE[0] * v, PLATE[1] * v, PLATE[2] * v * 1.05], above);
    }
    // The wall, and its outside; over the gate and the far door only what is above them.
    const gate = near(am, Math.PI, gateHalf), far = near(am, 0, doorHalf);
    const lo = gate ? Y0 + gh * 2 + 2 : far ? Y0 + dh * 2 + 2 : Y0;
    solid.quad(AP(R, a0, lo), AP(R, a1, lo), AP(R, a1, Y1), AP(R, a0, Y1), PLATE, centre);
    solid.quad(AP(OUT, a0, lo), AP(OUT, a1, lo), AP(OUT, a1, Y1 + 6), AP(OUT, a0, Y1 + 6), DARK, centre, true);
    if (gate || far) solid.quad(AP(R, a0, lo), AP(OUT, a0, lo), AP(OUT, a1, lo), AP(R, a1, lo), RIB, centre);
    // The roof: plating in two rings and a dark middle over the well.
    for (const [r0, r1] of [[30, 75], [75, OUT]]) solid.quad(AP(r0, a0, Y1), AP(r1, a0, Y1), AP(r1, a1, Y1), AP(r0, a1, Y1), DARK, below);
    glow.quad(AP(0, a0, Y1 + 4), AP(30, a0, Y1 + 4), AP(30, a1, Y1 + 4), AP(0, a1, Y1 + 4), [0.05, 0.012, 0.07]);
    solid.quad(AP(30, a0, Y1), AP(30, a1, Y1), AP(30, a1, Y1 + 4), AP(30, a0, Y1 + 4), RIB, centre);
    // Light: bands round the wall, rings on the floor, a lamp strip up every fourth panel.
    for (const [y, col] of [[Y0 + 3, RED], [Y0 + 18, VIOLET], [Y1 - 2, COOL]]) {
      if (y > lo) glow.quad(AP(R - 0.1, a0, y - 0.15), AP(R - 0.1, a1, y - 0.15), AP(R - 0.1, a1, y + 0.15), AP(R - 0.1, a0, y + 0.15), col.map((v) => v * 0.6));
    }
    for (const r of [16, 44, 90]) glow.quad(AP(r - 0.12, a0, Y0 + 0.06), AP(r + 0.12, a0, Y0 + 0.06), AP(r + 0.12, a1, Y0 + 0.06), AP(r - 0.12, a1, Y0 + 0.06), r === 16 ? VIOLET : [0.2, 0.3, 0.45]);
    if (i % 4 === 0 && !gate && !far) {
      // A rib standing off the wall, a strip of light down its face, and a
      // pipe run on brackets between it and the next.
      const b = a0 + 0.012;
      solid.box([AP(R - 2.4, a0, Y0), AP(R, a0, Y0), AP(R - 2.4, b, Y0), AP(R, b, Y0), AP(R - 1, a0, Y1), AP(R, a0, Y1), AP(R - 1, b, Y1), AP(R, b, Y1)], RIB);
      glow.quad(AP(R - 2.45, a0 + 0.004, Y0 + 6), AP(R - 2.45, a0 + 0.008, Y0 + 6), AP(R - 1.4, a0 + 0.008, Y1 - 8), AP(R - 1.4, a0 + 0.004, Y1 - 8), i % 16 === 0 ? AMBER : [0.25, 0.7, 0.95]);
      for (const y of [Y0 + 9, Y0 + 11.5]) {
        const c = [AP(R - 1.6, a0, y), AP(R - 0.6, a0, y), AP(R - 1.6, a0 + 4 * TAU / SEG, y), AP(R - 0.6, a0 + 4 * TAU / SEG, y),
          AP(R - 1.6, a0, y + 1), AP(R - 0.6, a0, y + 1), AP(R - 1.6, a0 + 4 * TAU / SEG, y + 1), AP(R - 0.6, a0 + 4 * TAU / SEG, y + 1)];
        solid.box(c, STEEL);
      }
    }
    // The roof's trays: spokes from the middle out to the wall, lamps hung under them.
    if (i % 8 === 0) {
      const b = a0 + 0.006;
      solid.box([AP(30, a0, Y1 - 2), AP(R, a0, Y1 - 2), AP(30, b, Y1 - 2), AP(R, b, Y1 - 2), AP(30, a0, Y1), AP(R, a0, Y1), AP(30, b, Y1), AP(R, b, Y1)], RIB);
      for (const r of [48, 72, 98]) glow.box([AP(r - 1.2, a0, Y1 - 2.4), AP(r + 1.2, a0, Y1 - 2.4), AP(r - 1.2, b, Y1 - 2.4), AP(r + 1.2, b, Y1 - 2.4),
        AP(r - 1.2, a0, Y1 - 2), AP(r + 1.2, a0, Y1 - 2), AP(r - 1.2, b, Y1 - 2), AP(r + 1.2, b, Y1 - 2)], [1.6, 1.5, 1.4]);
    }
  }

  // --- The reactor well: a ring of plating round a pit of light, and a column
  // of it rising to a collar in the roof.
  for (let i = 0; i < 64; i++) {
    const a0 = (i / 64) * TAU, a1 = ((i + 1) / 64) * TAU;
    solid.quad(AP(10, a0, Y0), AP(16, a0, Y0), AP(16, a1, Y0), AP(10, a1, Y0), STEEL, above);
    solid.quad(AP(10, a0, Y0 - 6), AP(10, a1, Y0 - 6), AP(10, a1, Y0), AP(10, a0, Y0), DARK, centre, true);
    glow.quad(AP(0, a0, Y0 - 6), AP(10, a0, Y0 - 6), AP(10, a1, Y0 - 6), AP(0, a1, Y0 - 6), [0.9, 0.2, 1.4]);
    glow.quad(AP(10, a0, Y0 + 0.07), AP(10.5, a0, Y0 + 0.07), AP(10.5, a1, Y0 + 0.07), AP(10, a1, Y0 + 0.07), VIOLET);
    if (i % 8 === 0) for (const r of [12, 14]) glow.quad(AP(r, a0 + 0.02, Y0 + 0.07), AP(r + 1.4, a0 + 0.02, Y0 + 0.07), AP(r + 1.4, a0 + 0.08, Y0 + 0.07), AP(r, a0 + 0.08, Y0 + 0.07), HAZARD);
  }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9, Y1 - Y0 + 6, 40, 1, true), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uWhite: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain, uWhite; varying vec2 vUv;
      void main() {
        float bands = 0.55 + 0.45 * sin(vUv.y * 60.0 - uTime * (7.0 + 9.0 * uWhite)) * sin(vUv.x * 18.85 + vUv.y * 9.0);
        float fade = smoothstep(0.0, 0.25, vUv.y) * 0.6 + 0.4 * smoothstep(1.0, 0.7, vUv.y);
        vec3 col = mix(vec3(0.55, 0.14, 0.8), vec3(1.3, 1.25, 1.2), uWhite);
        gl_FragColor = vec4(col * bands * fade * (0.28 + 0.2 * uWhite) * uGain, 1.0);
      }`,
  }));
  column.matrixAutoUpdate = false;
  placeAt(A.cs, A.cx, (Y0 + Y1) / 2 - 3, column.matrix);
  column.renderOrder = 2;
  scene.add(column);
  // Once the last relay has gone the reactor's light comes up white through
  // the grating: a glare over the pit, over the violet drawn in it.
  const pit = new THREE.Mesh(new THREE.CircleGeometry(10, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 2.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pit.matrixAutoUpdate = false;
  placeAt(A.cs, A.cx, Y0 - 5.8, pit.matrix);
  pit.visible = false;
  scene.add(pit);
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * TAU, a1 = ((i + 1) / 48) * TAU;
    solid.quad(AP(9, a0, Y1 - 6), AP(9, a1, Y1 - 6), AP(9, a1, Y1), AP(9, a0, Y1), RIB, centre, true);
    solid.quad(AP(9, a0, Y1 - 6), AP(16, a0, Y1 - 6), AP(16, a1, Y1 - 6), AP(9, a1, Y1 - 6), RIB, below);
    glow.quad(AP(9.05, a0, Y1 - 5.6), AP(9.05, a1, Y1 - 5.6), AP(9.05, a1, Y1 - 5.2), AP(9.05, a0, Y1 - 5.2), VIOLET);
  }

  // --- The gate, and the way in ----------------------------------------------------
  const gs = A.entryS + 2.2, t = 0.4;
  lamp(gs, gs + 0.3, -gw - t, -gw, Y0, Y0 + gh * 2, GREEN); lamp(gs, gs + 0.3, gw, gw + t, Y0, Y0 + gh * 2, GREEN);
  lamp(gs, gs + 0.3, -gw - t, gw + t, Y0 + gh * 2, Y0 + gh * 2 + t, GREEN);
  for (const side of [-1, 1]) block(A.entryS, A.cs - Math.sqrt(R * R - gw * gw) + 1, side > 0 ? gw : -gw - 1.2, side > 0 ? gw + 1.2 : -gw, Y0, Y0 + gh * 2, RIB);

  // --- Cover: the conduits across the floor, and the gantry ----------------------------
  for (const o of A.cover) {
    if (o.relay !== undefined) continue;
    if (o.name === 'gantry') {
      // A crane's platform on four legs: its deck is the cover's top.
      const h = o.y1 - o.y0;
      for (const [s, x] of [[o.s0, o.x0], [o.s1 - 1.4, o.x0], [o.s0, o.x1 - 1.4], [o.s1 - 1.4, o.x1 - 1.4]]) block(s, s + 1.4, x, x + 1.4, o.y0, o.y1 - 1.6, STEEL);
      block(o.s0 - 0.4, o.s1 + 0.4, o.x0 - 0.4, o.x1 + 0.4, o.y1 - 1.6, o.y1, RIB);
      block(o.s0 + 1.4, o.s1 - 1.4, o.x0 + 1.4, o.x1 - 1.4, o.y0, o.y0 + h * 0.55, [0.12, 0.12, 0.14]);       // a machine under it
      for (const k of [0.25, 0.5, 0.75]) lamp(o.s0 - 0.45, o.s1 + 0.45, o.x0 - 0.45, o.x1 + 0.45, o.y1 - 1.2 + 0, o.y1 - 0.9, k === 0.5 ? AMBER : RED.map((v) => v * 0.4));
      const c = corners(o.s0, o.s1, o.x0, o.x1, o.y0, o.y1);
      for (const [i, j] of [[4, 5], [6, 7], [4, 6], [5, 7]]) seg(c[i], c[j], AMBER.map((v) => v * 0.5));
      continue;
    }
    // A conduit: a run of armoured pipe, banded with light, on a footing.
    block(o.s0, o.s1, o.x0 - 0.5, o.x1 + 0.5, o.y0, o.y0 + 0.7, RIB);
    block(o.s0, o.s1, o.x0, o.x1, o.y0 + 0.7, o.y1, STEEL);
    for (let s = o.s0 + 2; s < o.s1 - 1; s += 6) lamp(s, s + 0.6, o.x0 - 0.06, o.x1 + 0.06, o.y0 + 0.9, o.y1 - 0.4, s % 12 < 6 ? COOL : VIOLET);
  }
  // Feeds: from the well out to each relay, a cable trough in the floor.
  for (const o of A.cover) {
    if (o.relay === undefined) continue;
    const ms = (o.s0 + o.s1) / 2, mx = (o.x0 + o.x1) / 2, ds = ms - A.cs, dx = mx - A.cx, d = Math.hypot(ds, dx), us = ds / d, ux = dx / d;
    for (let r = 17; r < d - 6; r += 3) {
      const s = A.cs + us * r, x = A.cx + ux * r;
      glow.box(corners(s - 0.35, s + 0.35, x - 0.35, x + 0.35, Y0 + 0.02, Y0 + 0.09), (r % 6 < 3 ? VIOLET : [0.5, 0.15, 0.8]).map((v) => v * 0.45));
    }
  }

  // --- The relays: each a group of its own, hidden once it is gone, with its
  // stump beside it, shown then.
  const ringGeo = new THREE.TorusGeometry(4.3, 0.42, 8, 40).rotateX(Math.PI / 2);
  const relays = A.cover.filter((o) => o.relay !== undefined).map((o) => {
    const ms = (o.s0 + o.s1) / 2, mx = (o.x0 + o.x1) / 2, hs = (o.s1 - o.s0) / 2, h = o.y1 - o.y0;
    const body = new Mass(300 + o.relay), lit = new Mass(310 + o.relay), stump = new Mass(320 + o.relay), hot = new Mass(330 + o.relay);
    // A plinth, a column of stacked banks, a crown.
    body.box(corners(ms - hs - 2.2, ms + hs + 2.2, mx - hs - 2.2, mx + hs + 2.2, Y0, Y0 + 1.8), RIB);
    body.box(corners(ms - hs, ms + hs, mx - hs, mx + hs, Y0 + 1.8, Y0 + h - 3), [0.2, 0.2, 0.24]);
    for (let y = Y0 + 4; y < Y0 + h - 4; y += 4) {
      body.box(corners(ms - hs - 0.6, ms + hs + 0.6, mx - hs - 0.6, mx + hs + 0.6, y, y + 1.1), STEEL);
      for (const [s0, s1, x0, x1] of [[ms - hs - 0.65, ms + hs + 0.65, mx - 0.4, mx + 0.4], [ms - 0.4, ms + 0.4, mx - hs - 0.65, mx + hs + 0.65]]) lit.box(corners(s0, s1, x0, x1, y + 1.4, y + 3.4), COOL);
    }
    body.box(corners(ms - hs - 1.4, ms + hs + 1.4, mx - hs - 1.4, mx + hs + 1.4, Y0 + h - 3, Y0 + h), RIB);
    lit.box(corners(ms - 1.2, ms + 1.2, mx - 1.2, mx + 1.2, Y0 + h, Y0 + h + 1.4), WHITE);
    // What is left of it: the plinth, a broken stub, and its torn edge hot.
    stump.box(corners(ms - hs - 2.2, ms + hs + 2.2, mx - hs - 2.2, mx + hs + 2.2, Y0, Y0 + 1.8), [0.08, 0.07, 0.07]);
    stump.box(corners(ms - hs, ms + hs * 0.2, mx - hs, mx + hs, Y0 + 1.8, Y0 + 7.5), [0.07, 0.065, 0.065]);
    stump.box(corners(ms + hs * 0.2, ms + hs, mx - hs, mx + hs * 0.3, Y0 + 1.8, Y0 + 4.8), [0.08, 0.07, 0.07]);
    stump.box(corners(ms + hs * 0.2, ms + hs, mx + hs * 0.3, mx + hs, Y0 + 1.8, Y0 + 9.5), [0.07, 0.065, 0.065]);
    hot.box(corners(ms - hs - 0.05, ms + hs * 0.2 + 0.05, mx - hs - 0.05, mx + hs + 0.05, Y0 + 7.1, Y0 + 7.6), [2.6, 0.8, 0.15]);
    hot.box(corners(ms + hs * 0.2 - 0.05, ms + hs + 0.05, mx + hs * 0.3 - 0.05, mx + hs + 0.05, Y0 + 9.1, Y0 + 9.6), [2.6, 0.8, 0.15]);
    const up = new THREE.Group(), down = new THREE.Group();
    up.add(body.mesh(solidMat), lit.mesh(glowMat)); down.add(stump.mesh(solidMat), hot.mesh(glowMat));
    down.visible = false;
    // The rings round the column, which pulse with what it carries.
    const bands = [];
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...COOL), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.matrixAutoUpdate = false;
      placeAt(ms, mx, Y0 + h * (0.3 + 0.25 * k), ring.matrix);
      up.add(ring); bands.push(ring);
    }
    // The ward: a shell of light round it, its lines running up.
    const ward = new THREE.Mesh(new THREE.CylinderGeometry(hs * 1.9 + 1.5, hs * 1.9 + 2.2, h + 5, 32, 1, true), new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uHit: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uTime, uGain, uHit; varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.5);
          vec2 g = vec2(vUv.x * 24.0, vUv.y * 10.0 - uTime * 0.8);
          vec2 f = abs(fract(g + vec2(0.5 * floor(g.y), 0.0)) - 0.5);
          float line = smoothstep(0.44, 0.5, max(f.x, f.y));
          float fade = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
          vec3 col = vec3(0.3, 0.9, 1.6) * (0.03 + 0.32 * rim + 0.16 * line) + vec3(1.6, 1.8, 2.2) * uHit * (0.12 + 0.6 * rim);
          gl_FragColor = vec4(col * fade * uGain, 1.0);
        }`,
    }));
    ward.matrixAutoUpdate = false;
    placeAt(ms, mx, Y0 + (h + 5) / 2, ward.matrix);
    ward.renderOrder = 3;
    scene.add(up, down, ward);
    return { index: o.relay, s: ms, x: mx, top: Y0 + h, h, up, down, ward, bands, warded: 0, hit: 0, gone: false, sparkT: 0 };
  });

  // --- The far door: two armoured leaves across the way on, in a frame -------------
  const ds = A.exitS - 0.5;
  const leafGeo = (w, h) => {
    const g = new THREE.BoxGeometry(w, h, 3.2), c = [];
    for (let i = 0; i < g.attributes.position.count; i++) c.push(0.32, 0.31, 0.34);
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 40, uv.getY(i) * h / 40);
    return g;
  };
  const leaves = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    const m = new THREE.Mesh(leafGeo(dw, dh * 2), solidMat);
    m.position.set(side * dw / 2, dh, 0);
    g.add(m);
    // Chevrons down the meeting edge, and a band of red across.
    for (let y = 1.5; y < dh * 2 - 1; y += 3) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(...RED).multiplyScalar(0.6) }));
      bar.position.set(side * 0.6, y, 0);
      g.add(bar);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(dw - 1, 0.4, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(...AMBER).multiplyScalar(0.5) }));
    band.position.set(side * dw / 2, dh * 1.2, 0);
    g.add(band);
    scene.add(g);
    return { g, side, fall: 0 };
  });
  // The frame round it, and the cut: a line of white heat that runs round the
  // frame as the rival cuts (sim.exit.open, 0..1).
  for (const side of [-1, 1]) block(ds - 1.5, ds + 2.5, side > 0 ? dw : -dw - 2.4, side > 0 ? dw + 2.4 : -dw, Y0, Y0 + dh * 2 + 2.4, RIB);
  block(ds - 1.5, ds + 2.5, -dw - 2.4, dw + 2.4, Y0 + dh * 2, Y0 + dh * 2 + 2.4, RIB);
  lamp(ds - 1.6, ds - 1.5, -dw - 2.4, dw + 2.4, Y0 + dh * 2 + 2.6, Y0 + dh * 2 + 3, RED);
  const cutPts = [[-dw, Y0], [-dw, Y0 + dh * 2], [dw, Y0 + dh * 2], [dw, Y0], [0, Y0], [0, Y0 + dh * 2]];
  const cutLen = [];
  for (let i = 1; i < cutPts.length; i++) cutLen.push(Math.hypot(cutPts[i][0] - cutPts[i - 1][0], cutPts[i][1] - cutPts[i - 1][1]));
  const cutTotal = cutLen.reduce((a, b) => a + b, 0);
  const cutGeo = new THREE.BufferGeometry();
  cutGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cutPts.length * 3), 3));
  const cut = new THREE.Line(cutGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 2.6, 2), transparent: true, blending: THREE.AdditiveBlending }));
  cut.frustumCulled = false;
  scene.add(cut);
  const W = new THREE.Vector3();

  // Beyond a door that leads nowhere in particular: a short passage, dark.
  if (stage.look !== 'space') {
    const hw = stage.tubeHW(A.exitS + 1) + 2, hh = stage.tubeHH(A.exitS + 1) + 1.5;
    for (let s = A.exitS; s < A.exitS + 160; s += 16) {
      block(s, s + 16, -hw - 1, hw + 1, -hh - 1, -hh, DARK); block(s, s + 16, -hw - 1, hw + 1, hh, hh + 1, DARK);
      block(s, s + 16, -hw - 1, -hw, -hh, hh, PLATE); block(s, s + 16, hw, hw + 1, -hh, hh, PLATE);
      lamp(s + 7, s + 8, -hw + 0.1, -hw + 0.3, -hh + 1, hh - 1, RED.map((v) => v * 0.5)); lamp(s + 7, s + 8, hw - 0.3, hw - 0.1, -hh + 1, hh - 1, RED.map((v) => v * 0.5));
    }
  }

  // --- Each picture -----------------------------------------------------------------
  const FOG = new THREE.Color(), ARC = new THREE.Color(0.6, 1.6, 2.6), SPARK = new THREE.Color(2.4, 1.2, 0.4), HOT = new THREE.Color(3, 2.4, 1.6), C = new THREE.Color();
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  const SC = new THREE.Vector3();
  let clock = 0, alarm = 0, inside = 0, white = 0;
  const NDC = new THREE.Vector3(), DUST = new THREE.Color(0.9, 0.75, 0.6);
  // Which of the fight's relays a drawn one is, in whatever state the fight is.
  const fight = (sim) => [sim.boss, sim.leaving].find((b) => b && b.kind === 'hall');

  // show: the cutscene that is up, or null. Its fx: `find`, the wards light
  // one by one as the camera finds them (stage 4's hall-meet: they are all lit
  // by the end, as in play); `shake`, the picture trembles that much.
  function frame(sim, dt, camera, fx, show = null) {
    clock += dt;
    const p = sim.player, h = fight(sim), here = sim.mode === 'arena' || (p.s > A.entryS - 30 && p.s < A.exitS + 20);
    const find = !!(show && show.fx.find);
    column.material.uniforms.uTime.value = clock;
    // The reactor's light, white from the last relay on.
    white = lerp(white, h && h.state === 'end' && sim.mode === 'arena' ? 1 : 0, ease(1.5, dt || 1));
    column.material.uniforms.uWhite.value = white;
    pit.visible = white > 0.01; pit.material.opacity = white * (0.55 + 0.1 * Math.sin(clock * 23));
    // The relays: up and warded, up and bare, or a stump.
    for (const r of relays) {
      const e = h && h.relays[r.index], gone = sim.mode === 'arena' || sim.outside ? (e ? e.gone : !sim.arenaObstacles.some((o) => o.relay === r.index)) : false;
      if (gone && !r.gone) { r.gone = true; r.sparkT = 0; }
      r.up.visible = !gone; r.down.visible = gone;
      let warded = !gone && (!h || (e && e.proof)) ? 1 : 0;
      // In a scene that finds them, a ward is dark until the camera has it in view.
      if (!find) r.found = false;
      else if (warded && !r.found) {
        NDC.copy(world(r.s, r.x, A.floorY + r.h * 0.6, V)).project(camera);
        if (NDC.z < 1 && Math.abs(NDC.x) < 0.7 && Math.abs(NDC.y) < 0.9) { r.found = true; r.warded = 0; fx.flash(world(r.s, r.x, A.floorY + r.h * 0.5, V), null, 9, ARC, 0.35, 0.8); }
        else { warded = 0; r.warded = 0; }
      }
      r.warded = lerp(r.warded, warded, ease(warded ? 6 : 10, dt));
      r.hit = Math.max(0, r.hit - dt * 4);
      if (e && e.flash > 0.05) r.hit = 1;
      r.ward.visible = r.warded > 0.02 && sim.mode === 'arena';
      r.ward.material.uniforms.uTime.value = clock; r.ward.material.uniforms.uGain.value = r.warded; r.ward.material.uniforms.uHit.value = r.warded > 0.5 ? r.hit : 0;
      const k = e ? clamp(e.hp / e.maxHp, 0, 1) : 1;
      for (let i = 0; i < r.bands.length; i++) {
        const beat = 0.6 + 0.4 * Math.sin(clock * (3 + 6 * (1 - k)) + i * 1.7);
        C.setRGB(...COOL).lerp(SPARK, 1 - k).multiplyScalar(beat * (k < 0.35 && Math.sin(clock * 37 + i) > 0.6 ? 0.2 : 1));
        r.bands[i].material.color.copy(r.hit > 0.5 && !warded ? HOT : C);
      }
      if (!gone && dt > 0 && k < 0.5 && Math.random() < dt * 10 * (1 - k)) fx.sparks(world(r.s + (Math.random() - 0.5) * 6, r.x + (Math.random() - 0.5) * 6, A.floorY + 3 + Math.random() * (r.h - 6), V), null, 5, SPARK, 14, 0.1, 0.5);
      if (gone && dt > 0) {
        // It burns, and every so often throws an arc into the air.
        if (Math.random() < dt * 22) fx.spawn({ p: world(r.s + (Math.random() - 0.5) * 4, r.x + (Math.random() - 0.5) * 4, A.floorY + 7 + Math.random() * 2, V), v: V2.set(0, 4 + Math.random() * 3, 0), size: 1.6 + Math.random(), grow: -0.5, color: SPARK, gain: 0.5, life: 0.6, fade: 1.2 });
        r.sparkT -= dt;
        if (r.sparkT <= 0) {
          r.sparkT = 0.25 + Math.random() * 0.6;
          const a = Math.random() * TAU, up = 6 + Math.random() * 10;
          fx.ribbon(6, (i, out) => { const u = i / 5; world(r.s + Math.cos(a) * 5 * u + (Math.random() - 0.5) * 1.2, r.x + Math.sin(a) * 5 * u + (Math.random() - 0.5) * 1.2, A.floorY + 8 + up * Math.sin(u * Math.PI) * 0.6, out); return 1 - u * 0.5; }, 0.25, ARC, camera.position);
        }
      }
    }
    // The far door: the cut running round it, then the leaves falling in.
    const open = sim.exit ? clamp(sim.exit.open, 0, 1) : 0;
    const shown = Math.min(cutTotal, open * cutTotal), at = cut.geometry.attributes.position.array;
    let left = shown, n = 0;
    for (let i = 0; i < cutPts.length; i++) {
      const [x, y] = cutPts[i];
      if (i === 0) { world(ds - 1.7, x, y, W); at[0] = W.x; at[1] = W.y; at[2] = W.z; n = 1; continue; }
      const [px, py] = cutPts[i - 1], l = cutLen[i - 1];
      if (left <= 0) break;
      const k = Math.min(1, left / l);
      world(ds - 1.7, px + (x - px) * k, py + (y - py) * k, W); at[n * 3] = W.x; at[n * 3 + 1] = W.y; at[n * 3 + 2] = W.z; n++;
      left -= l;
      if (k < 1 && dt > 0) fx.sparks(W, null, 3, HOT, 16, 0.12, 0.4);
    }
    cut.geometry.setDrawRange(0, n);
    cut.geometry.attributes.position.needsUpdate = true;
    cut.visible = open > 0 && open < 1.2 && n > 1;
    for (const leaf of leaves) {
      if (open >= 1) leaf.fall = Math.min(1, leaf.fall + dt * 1.6);
      else if (!sim.exit || sim.exit.open <= 0) leaf.fall = 0;
      const f = leaf.fall * leaf.fall;
      placeAt(ds + 1.6, 0, Y0, leaf.g.matrix);
      // It tips over away from the hall, onto the passage's floor, and is gone.
      leaf.g.matrix.multiply(M.makeTranslation(0, 0, -f * 2)).multiply(M.makeRotationX(-f * 1.45));
      leaf.g.matrixWorldNeedsUpdate = true;
      leaf.g.visible = leaf.fall < 1 || here;
    }

    // The light in here, once the mech is in.
    inside = lerp(inside, sim.mode === 'arena' ? 1 : 0, ease(sim.mode === 'arena' ? 2 : 6, dt || 1));
    if (!here && inside < 0.02) return false;
    alarm = sim.fire && sim.mode === 'arena' ? 1 : 0;
    // The hall breaking up: grit and sparks coming down from the roof.
    if (alarm && dt > 0) for (let i = 0; i < 3; i++) if (Math.random() < dt * 14) {
      const a = Math.random() * TAU, r = 15 + Math.random() * (A.radius - 25);
      fx.spawn({ p: world(A.cs + r * Math.cos(a), A.cx + r * Math.sin(a), Y1 - 2, V), v: V2.set(0, -18 - Math.random() * 14, 0), size: 0.35 + Math.random() * 0.5, color: i ? DUST : SPARK, gain: i ? 0.25 : 0.7, life: 2.2, fade: 0.6, kind: fx.STREAK, stretch: 0.04 });
    }
    // A scene's tremble, round where render.js stood the camera.
    if (show && show.fx.shake && dt > 0) {
      const a = show.fx.shake * (0.7 + 0.3 * Math.sin(clock * 3.1));
      camera.position.x += Math.sin(clock * 83) * a * 0.12; camera.position.y += Math.sin(clock * 97 + 1) * a * 0.12; camera.position.z += Math.sin(clock * 71 + 2) * a * 0.12;
    }
    const strobe = alarm ? 0.5 + 0.5 * Math.sin(clock * 6) : 0;
    FOG.setRGB(...LIGHT.fog).lerp(C.setRGB(0.09, 0.012, 0.01), 0.6 * strobe);
    if (sim.mode === 'arena') {
      scene.fog.color.copy(FOG); scene.fog.near = LIGHT.near; scene.fog.far = LIGHT.far; scene.background.copy(FOG);
      scene.environmentIntensity = LIGHT.env;
      renderer.toneMappingExposure = 1.2;
      lights.hemi.color.setRGB(0.55, 0.45, 0.8); lights.hemi.groundColor.setRGB(0.25, 0.08, 0.3); lights.hemi.intensity = LIGHT.hemi + 0.4 * strobe;
      lights.key.color.setRGB(0.85, 0.8, 1); lights.rim.color.setRGB(0.9, 0.35, 1.2);
      placeAt(A.cs, A.cx, 0, M); M.extractBasis(X, Y, Z);
      lights.key.position.set(0, 0, 0).addScaledVector(Y, 0.9).addScaledVector(X, 0.3).addScaledVector(Z, 0.3);
      lights.rim.position.set(0, 0, 0).addScaledVector(Y, -0.2).addScaledVector(X, -0.6).addScaledVector(Z, -0.7);
      lights.key.intensity = LIGHT.key; lights.rim.intensity = LIGHT.rim + 0.8 * strobe; lights.fill.intensity = LIGHT.fill;
    }
    return here;
  }
  return { frame };
}
