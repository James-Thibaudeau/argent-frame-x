// battlecar.js — stage 5's battle car, drawn (its rules are src/battlecar.js,
// and the fight on the path src/held.js): one armoured box car, charcoal and
// red, made in code as the plain cars are (cars.js), on the track where the
// stage lays it, its wheels turning with the sand going by under it. What it
// fights with comes out of it, as the simulation has it: on its right side the
// three ports' hatches drop and their twin guns run out, turned the way the
// simulation has them looking, and the two rams punch out of their plates on
// their pistons; on its roof the two missile racks rise out of hatches.
//
// What is added here never changes where anything is hit: a port's lamp and
// muzzles warming as a volley is aimed, a ram's plate burning red as it is
// marked, a rack's tubes as its salvo is, the flash of a hit, a weapon gone
// (its hatch blown open and burning), and, once the magazines have gone, the
// wreck: dark, its lamps out, its roof torn open, burning along its length.
//
// Everything is built in the car's own space, about its middle: s along it
// (the front is +s, which is -z), x across it (its right, where the fight is,
// +x), y up from the sand.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { Mass } from './world.js';
import { CHAR, DARK, RUST, STEEL, AMBER, RED, WHEEL } from './cars.js';
import { pivotOf } from '../battlecar.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const SOOT = [0.035, 0.032, 0.036], HOLE = [0.02, 0.018, 0.02];
// Where its bogies are along it from its middle, and its axles on them.
const BOGIES = [-80, -30, 30, 80], AXLES = [-3.4, 3.4];
const HATCH = [6.5, 4];        // half a port's hatch, along and up
const LID = [5, 4];            // half a rack's hatch, along and across
const HEAD_LONG = 7.4;         // how far a ram's head goes back from its face

// The car as it is before it is fought, from where the stage lays it (a hold,
// stage.js): shut up, nothing out of it.
export function restingCar(h) {
  const side = CFG.CAR_HALF, make = (type, along, x, y) => ({ type, s: h.car + along, x, y, out: 0, yaw: 0, pitch: 0, gone: false, flash: 0, warm: 0, state: 'shut', stateT: 0 });
  const ports = CFG.CAR_PORTS.map((a) => make('port', a, side, h.sand + CFG.CAR_PORT_UP));
  const rams = CFG.CAR_RAMS.map((a) => make('ram', a, side, h.sand + CFG.CAR_RAM_UP));
  const racks = CFG.CAR_RACKS.map((a) => make('rack', a, CFG.CAR_RACK_X, h.roof));
  return { kind: 'battlecar', at: h.car, side, sand: h.sand, roof: h.roof, ports, rams, racks, parts: [...ports, ...rams, ...racks], state: 'rest', stateT: 0, from: null, firing: false, blown: false };
}

// solidMat: the world's (world.js); spot(s, x, y, out) puts a point of the
// simulation into the scene; up is which way is up there.
export function buildBattlecar({ solidMat, spot, up }) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.matrixAutoUpdate = false;
  root.add(body);
  const L = CFG.CAR_LONG, half = L / 2, W = CFG.CAR_HALF, H = CFG.CAR_ROOF, PLATE = CFG.CAR_RAM_HEAD;
  const P = (s, x, y) => [x, y, -s];
  const block = (m, a, b, x0, x1, y0, y1, col) => m.box([P(a, x0, y0), P(b, x0, y0), P(a, x1, y0), P(b, x1, y0), P(a, x0, y1), P(b, x0, y1), P(a, x1, y1), P(b, x1, y1)], col);
  // Its paint goes dark with it, so it has its own.
  const paint = solidMat.clone();
  paint.emissiveIntensity = 0;
  const startPaint = paint.color.clone();
  const lampMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const add = (mesh) => { mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; body.add(mesh); return mesh; };
  const along = (a) => a - half;          // from its back end to from its middle
  const PORTS = CFG.CAR_PORTS.map(along), RAMS = CFG.CAR_RAMS.map(along), RACKS = CFG.CAR_RACKS.map(along);
  const portY = CFG.CAR_PORT_UP, ramY = CFG.CAR_RAM_UP, rackX = CFG.CAR_RACK_X;

  // --- The hull: one heap, and its lamps another.
  const hull = new Mass(811), lamps = new Mass(812);
  block(hull, -half + 2, half - 2, -W + 1.5, W - 1.5, 2.6, 6.6, DARK);
  const wheelAt = [];
  for (const c of BOGIES) {
    block(hull, c - 6.4, c + 6.4, -W + 2.4, W - 2.4, 1.2, 3.8, STEEL);
    for (const a of AXLES) for (const side of [-1, 1]) wheelAt.push({ s: c + a, x: side * (W - 2.2) });
  }
  for (const e of [-1, 1]) block(hull, e * half - 1.6, e * half + 1.6, -1, 1, 3.8, 5.4, STEEL);
  // The body, a heavy skirt round its foot, its roof, and a red band high up.
  block(hull, -half + 0.4, half - 0.4, -W, W, 6.6, H - 1.8, CHAR);
  block(hull, -half + 0.8, half - 0.8, -W - 0.35, W + 0.35, 6.6, 8.8, DARK);
  block(hull, -half, half, -W - 0.2, W + 0.2, H - 1.8, H, DARK);
  block(hull, -half + 0.6, half - 0.6, -W - 0.14, W + 0.14, H - 7.4, H - 4.8, RUST);
  // Ribs down its sides, halfway between its weapons and at its ends.
  for (const k of [-96, -82.5, -49.5, -16.5, 16.5, 49.5, 82.5, 96]) block(hull, k - 0.6, k + 0.6, -W - 0.45, W + 0.45, 8.8, H - 1.8, DARK);
  // A frame round an opening in its right side, this far proud of it.
  const frame = (s, y, hs, hy, out, col) => {
    block(hull, s - hs - 0.7, s + hs + 0.7, W - 0.2, W + out, y - hy - 0.7, y - hy, col);
    block(hull, s - hs - 0.7, s + hs + 0.7, W - 0.2, W + out, y + hy, y + hy + 0.7, col);
    block(hull, s - hs - 0.7, s - hs, W - 0.2, W + out, y - hy, y + hy, col);
    block(hull, s + hs, s + hs + 0.7, W - 0.2, W + out, y - hy, y + hy, col);
  };
  // The ports: the dark behind each hatch, and a frame round it.
  for (const s of PORTS) { block(hull, s - HATCH[0], s + HATCH[0], W - 0.3, W + 0.02, portY - HATCH[1], portY + HATCH[1], HOLE); frame(s, portY, HATCH[0], HATCH[1], 0.5, DARK); }
  // The rams: the dark of the bore behind each plate, and a collar round it.
  for (const s of RAMS) { block(hull, s - PLATE, s + PLATE, W - 0.3, W + 0.02, ramY - PLATE, ramY + PLATE, HOLE); frame(s, ramY, PLATE + 0.3, PLATE + 0.3, 0.8, STEEL); }
  // The racks' hatches on the roof: a dark well under each, and a rim.
  for (const s of RACKS) {
    block(hull, s - LID[0], s + LID[0], rackX - LID[1], rackX + LID[1], H - 0.3, H + 0.02, HOLE);
    for (const [a, b, c, d] of [[s - LID[0] - 0.6, s - LID[0], rackX - LID[1] - 0.6, rackX + LID[1] + 0.6], [s + LID[0], s + LID[0] + 0.6, rackX - LID[1] - 0.6, rackX + LID[1] + 0.6],
      [s - LID[0], s + LID[0], rackX - LID[1] - 0.6, rackX - LID[1]], [s - LID[0], s + LID[0], rackX + LID[1], rackX + LID[1] + 0.6]]) block(hull, a, b, c, d, H, H + 0.35, STEEL);
  }
  // Its lamps: red at its corners, and a row of amber along the top of each side.
  for (const e of [-1, 1]) for (const side of [-1, 1]) block(lamps, e * (half - 0.8) - 0.5, e * (half - 0.8) + 0.5, side * (W + 0.2) - 0.15, side * (W + 0.2) + 0.15, H - 3.2, H - 2.4, RED);
  for (let k = -half + 10; k < half - 5; k += 20) for (const side of [-1, 1]) block(lamps, k - 0.35, k + 0.35, side * (W + 0.2) - 0.12, side * (W + 0.2) + 0.12, H - 1.4, H - 1.0, AMBER);
  const hullLamps = lampMat();
  add(hull.mesh(paint)); add(lamps.mesh(hullLamps));

  // The wheels, turning as fast as the sand goes by.
  const wheels = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(WHEEL, WHEEL, 1.2, 16).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.85, roughness: 0.45 }), wheelAt.length));

  // --- The ports: a hatch hinged along its foot, and a twin gun behind it,
  // built looking along +x from where it turns, its lamp on top.
  const geo = (seed, build) => { const m = new Mass(seed); build(m); return m.mesh(paint).geometry; };
  const doorGeo = geo(820, (m) => { block(m, -HATCH[0] + 0.2, HATCH[0] - 0.2, 0, 0.55, 0, 2 * HATCH[1] - 0.2, CHAR); block(m, -HATCH[0] + 1, HATCH[0] - 1, 0.55, 0.8, 1, 2 * HATCH[1] - 1.2, DARK); });
  const gunGeo = geo(821, (m) => {
    const muzzle = CFG.CAR_MUZZLE;
    block(m, -3, 3, -2.6, 2, -2.6, 2.6, CHAR);
    block(m, -2.4, 2.4, 2, 2.9, -1.9, 1.9, DARK);
    block(m, -3.2, 3.2, -1.2, 0.6, 2.6, 3.1, DARK);
    for (const k of [-1.3, 1.3]) { block(m, k - 0.45, k + 0.45, 2.9, muzzle, -0.45, 0.45, STEEL); block(m, k - 0.65, k + 0.65, muzzle - 0.9, muzzle + 0.1, -0.65, 0.65, DARK); }
  });
  const gunLampGeo = geo(822, (m) => block(m, -0.7, 0.7, 0.8, 1.9, 3.1, 3.35, RED));
  const ports = PORTS.map(() => {
    const mat = lampMat();
    return { door: add(new THREE.Mesh(doorGeo, paint)), gun: add(new THREE.Mesh(gunGeo, paint)), lamp: add(new THREE.Mesh(gunLampGeo, mat)), mat, yaw: 0, pitch: 0 };
  });

  // --- The rams: a heavy head, its face the plate in the side, on a piston.
  // The head is built with its face at x = 0; the rod is along -x from 0.
  const headGeo = geo(830, (m) => {
    block(m, -PLATE + 0.2, PLATE - 0.2, -HEAD_LONG, -0.8, -PLATE + 0.2, PLATE - 0.2, CHAR);
    block(m, -PLATE + 0.6, PLATE - 0.6, -0.8, 0, -PLATE + 0.6, PLATE - 0.6, STEEL);
    for (const k of [-2.4, 0, 2.4]) block(m, -PLATE + 0.9, PLATE - 0.9, -0.1, 0.25, k - 0.35, k + 0.35, DARK);
    for (const e of [-1, 1]) block(m, -PLATE - 0.2, PLATE + 0.2, -HEAD_LONG + 0.8, -2.6, e * (PLATE - 0.2) - 0.4, e * (PLATE - 0.2) + 0.4, DARK);
  });
  const rodGeo = new THREE.CylinderGeometry(CFG.CAR_RAM_ROD, CFG.CAR_RAM_ROD, 1, 14).rotateZ(Math.PI / 2).translate(-0.5, 0, 0);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x8a8d94, metalness: 0.95, roughness: 0.25 });
  // The warning round its plate: a frame of light on the collar.
  const markGeo = geo(831, (m) => {
    const o = PLATE + 0.35, w = 0.45;
    for (const [a, b, c, d] of [[-o - w, o + w, -o - w, -o], [-o - w, o + w, o, o + w], [-o - w, -o, -o, o], [o, o + w, -o, o]]) block(m, a, b, 0, 0.12, c, d, RED);
  });
  const rams = RAMS.map(() => {
    const mat = lampMat();
    return { head: add(new THREE.Mesh(headGeo, paint)), rod: add(new THREE.Mesh(rodGeo, rodMat)), mark: add(new THREE.Mesh(markGeo, mat)), mat };
  });

  // --- The racks: a block of tubes that rises, built with its top at y = 0,
  // and the two halves of its hatch, each built from the hinge along +s.
  const rackGeo = geo(840, (m) => {
    block(m, -LID[0] + 0.5, LID[0] - 0.5, -LID[1] + 0.5, LID[1] - 0.5, -CFG.CAR_RACK_UP - 0.4, 0, CHAR);
    block(m, -LID[0] + 0.3, LID[0] - 0.3, -LID[1] + 0.3, LID[1] - 0.3, -0.9, -0.3, DARK);
  });
  const tubeGeo = geo(841, (m) => { for (const a of [-2.8, 0, 2.8]) for (const b of [-1.5, 1.5]) block(m, a - 0.9, a + 0.9, b - 0.9, b + 0.9, -0.05, 0.05, AMBER); });
  const lidGeo = geo(842, (m) => { block(m, 0, LID[0], -LID[1], LID[1], 0, 0.4, CHAR); block(m, 0.6, LID[0] - 0.6, -LID[1] + 0.8, LID[1] - 0.8, 0.4, 0.55, DARK); });
  const racks = RACKS.map(() => {
    const mat = lampMat();
    return { rack: add(new THREE.Mesh(rackGeo, paint)), tubes: add(new THREE.Mesh(tubeGeo, mat)), lids: [add(new THREE.Mesh(lidGeo, paint)), add(new THREE.Mesh(lidGeo, paint))], mat };
  });

  // --- The wreck: its roof torn open where each weapon was, plates standing
  // up out of it at angles.
  const torn = add(new THREE.Mesh(geo(850, (m) => {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const s of [...RACKS, ...PORTS, ...RAMS]) {
      block(m, s - 7, s + 7, -W + 1.5, W - 1.5, H - 0.2, H + 0.04, SOOT);
      for (let i = 0; i < 4; i++) {
        const a = s - 6 + rnd() * 12, x = (rnd() * 2 - 1) * (W - 3), lean = (rnd() * 2 - 1) * 2.5, tall = 2 + rnd() * 4, w = 1.5 + rnd() * 1.5;
        // A plate: its foot on the roof, its top leant over, thin across.
        const c = (i0, j, k) => P(a + (i0 ? w : -w) + (k ? lean * 0.5 : 0), x + (j ? 0.3 : -0.3) + (k ? lean : 0), H + (k ? tall : 0));
        m.box([c(0, 0, 0), c(1, 0, 0), c(0, 1, 0), c(1, 1, 0), c(0, 0, 1), c(1, 0, 1), c(0, 1, 1), c(1, 1, 1)], i % 2 ? DARK : SOOT);
      }
    }
  }), paint));
  torn.visible = false;

  // --- Placing things
  const Q = new THREE.Vector3(), AHEAD = new THREE.Vector3(), RIGHT = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3();
  const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), WM = new THREE.Matrix4(), S3 = new THREE.Vector3();
  const state = { t: 0, spin: 0, lit: 1, burn: 0, sink: 0 };
  const some = () => Math.random() * 2 - 1;
  // A piece's matrix in the car's space: at (s, x, y), turned about up by `yaw`
  // (from +x towards the front, +s), then tipped up by `pitch`, and scaled.
  const at = (mesh, s, x, y, yaw = 0, pitch = 0, sx = 1) => {
    mesh.matrix.makeTranslation(x, y, -s).multiply(M1.makeRotationY(yaw)).multiply(M2.makeRotationZ(pitch)).scale(S3.set(sx, 1, 1));
    mesh.matrixWorldNeedsUpdate = true;
  };
  // A point in the car's space, in the scene.
  const inScene = (v) => v.applyMatrix4(body.matrix);

  // car: the battle car as the simulation has it (or restingCar's).
  function animate(car, dt, fx) {
    state.t += dt;
    const t = state.t, mid = car.at + half, sand = car.sand;
    spot(mid, 0, sand, Q); spot(mid + 1, 0, sand, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();
    const wreck = car.blown;
    state.sink = lerp(state.sink, wreck ? 0.5 : 0, ease(0.8, dt));
    // It rides the track: a slow roll, and a shudder at the joints.
    const roll = 0.0025 * Math.sin(t * 1.1) + 0.0015 * Math.sin(t * 6.7) + (wreck ? 0.015 : 0);
    body.matrix.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).multiply(M1.makeRotationZ(-roll)).setPosition(spot(mid, 0, sand - state.sink + 0.04 * Math.sin(t * 8.9), T));
    body.matrixWorldNeedsUpdate = true;
    const local = (s) => s - mid;

    state.spin += dt * CFG.SAND_SPEED * CFG.BASE_SPEED;
    M2.makeRotationX(-state.spin / WHEEL);
    wheelAt.forEach((w, i) => wheels.setMatrixAt(i, WM.makeTranslation(w.x, WHEEL, -w.s).multiply(M2)));
    wheels.instanceMatrix.needsUpdate = true;

    // Its lamps burn steady, and go out with it; its paint goes dark.
    state.lit = lerp(state.lit, wreck ? 0 : 1, ease(wreck ? 4 : 2, dt));
    const lit = state.lit;
    hullLamps.color.setScalar(lit);
    paint.color.copy(startPaint).multiplyScalar(lerp(0.25, 1, lit));
    torn.visible = wreck;
    const hit = (e, size) => { if (e.flash > 0) fx.glow(spot(e.s, e.x, e.y, U), size, PAL.white, 0.3); };
    // A weapon gone: its opening burns.
    const burning = (e, x, y) => {
      if (Math.random() < dt * 9) fx.spawn({ p: spot(e.s + some() * 3, x, y, U), v: T.copy(up).multiplyScalar(5 + 4 * Math.random()).addScaledVector(AHEAD, -CFG.SAND_SPEED * CFG.BASE_SPEED * 0.25), size: 1.6 + Math.random() * 1.6, grow: 0.8, color: Math.random() < 0.5 ? PAL.ember : PAL.emberHot, gain: 0.7, life: 0.5 + 0.4 * Math.random(), drag: 0.6, fade: 1.6 });
      fx.glow(spot(e.s, x, y, U), 4, PAL.ember, 0.25 + 0.08 * Math.sin(t * 13 + e.s));
    };

    // --- The ports.
    car.ports.forEach((e, i) => {
      const q = ports[i], s = local(e.s), y = portY, down = e.gone || wreck;
      // The hatch drops out and down from its foot; it is blown off with the gun.
      q.door.visible = !down;
      at(q.door, s, W + 0.05, y - HATCH[1], 0, -(e.out || 0) * (Math.PI / 2 + 0.35));
      q.gun.visible = q.lamp.visible = !down && e.out > 0.01;
      if (q.gun.visible) {
        // It runs out from inside, and turns as the simulation has it look.
        const x = W - 8 + (pivotOf(car, e).x - W + 8) * e.out;
        q.yaw = lerp(q.yaw, e.yaw * e.out, ease(14, dt)); q.pitch = lerp(q.pitch, e.pitch * e.out, ease(14, dt));
        at(q.gun, s, x, y, q.yaw, q.pitch);
        q.lamp.matrix.copy(q.gun.matrix); q.lamp.matrixWorldNeedsUpdate = true;
        const aiming = car.state === 'volley' && car.from === e, warm = aiming ? (car.firing ? 1 : clamp(1 - car.stateT / CFG.CAR_VOLLEY_AIM, 0, 1)) : 0;
        q.mat.color.setScalar(lit * (0.6 + 2.4 * warm + (Math.floor(t * 12) % 2 ? warm : 0)));
        if (warm > 0) for (const k of [-1.3, 1.3]) fx.glow(inScene(U.set(CFG.CAR_MUZZLE, 0, -k).applyMatrix4(q.gun.matrix)), 0.8 + 1.2 * warm, PAL.ember, 0.25 + 0.4 * warm);
      }
      if (e.gone && !wreck) burning(e, W + 1, sand + y);
      if (!e.gone) hit(e, 6);
    });

    // --- The rams.
    car.rams.forEach((e, i) => {
      const q = rams[i], s = local(e.s), y = ramY, down = e.gone || wreck;
      q.head.visible = q.rod.visible = !down;
      // Its face is just proud of the side when it is in, and at its reach out.
      const face = W + 1 + (CFG.CAR_RAM_REACH - 1) * (e.out || 0);
      at(q.head, s, face, y);
      at(q.rod, s, face - HEAD_LONG, y, 0, 0, Math.max(0.01, face - HEAD_LONG - (W - 2)));
      at(q.mark, s, W + 0.82, y);
      // Marked: the frame round the plate burns, faster as the punch comes; dim
      // otherwise, and dark once it is gone.
      const marked = !down && e.state === 'mark', k = marked ? clamp(1 - e.stateT / CFG.CAR_RAM_WARN, 0, 1) : 0;
      const beat = marked ? (Math.sin(t * (14 + 30 * k)) > 0 ? 1 : 0.35) : 1;
      q.mat.color.setScalar(down ? 0 : lit * (marked ? (1.2 + 2.2 * k) * beat : e.state === 'punch' || e.state === 'out' ? 0.9 : 0.22));
      if (marked) fx.glow(spot(e.s, W + 1.5, sand + y, U), 5 + 9 * k, PAL.emberHot, (0.12 + 0.25 * k) * beat);
      if (!down && e.state === 'punch') fx.sparks(spot(e.s, W + 1, sand + y, U), T.copy(RIGHT).multiplyScalar(6), 2, PAL.amber, 12, 0.1, 0.3);
      if (e.gone && !wreck) burning(e, W + 1, sand + y);
      if (!e.gone) hit(e, 7);
    });

    // --- The racks.
    car.racks.forEach((e, i) => {
      const q = racks[i], s = local(e.s), down = e.gone || wreck;
      const open = down ? 1 : e.out || 0, top = H + CFG.CAR_RACK_UP * (e.out || 0);
      q.rack.visible = q.tubes.visible = !down;
      at(q.rack, s, rackX, top); at(q.tubes, s, rackX, top + 0.02);
      // The halves of its hatch slide back along the roof as it rises.
      at(q.lids[0], s - LID[0] * open, rackX, H + 0.02, Math.PI);
      at(q.lids[1], s + LID[0] * open, rackX, H + 0.02);
      q.lids[0].visible = q.lids[1].visible = !wreck;
      const warm = down ? 0 : e.warm || 0, beat = warm > 0 && Math.floor(t * 14) % 2 ? 1 : 0.5;
      q.mat.color.setScalar(lit * (0.35 + 2.6 * warm * beat));
      if (warm > 0) fx.glow(spot(e.s, rackX, sand + top + 1, U), 3 + 6 * warm, PAL.emberHot, 0.15 + 0.3 * warm * beat);
      if (e.gone && !wreck) burning(e, rackX, sand + H + 1);
      if (!e.gone) hit(e, 7);
    });

    // --- The wreck burns along its length, less as time goes on.
    if (wreck) {
      state.burn += dt;
      const often = 22 * Math.exp(-state.burn / 9) + 4;
      for (let i = 0; i < 5; i++) {
        if (Math.random() > often * dt) continue;
        spot(mid + some() * (half - 4), some() * (W - 1), sand + H + Math.random() * 2, T);
        fx.spawn({ p: T, v: U.copy(up).multiplyScalar(7 + 7 * Math.random()).addScaledVector(AHEAD, -CFG.SAND_SPEED * CFG.BASE_SPEED * 0.3), size: 3 + 3 * Math.random(), grow: 0.8, color: Math.random() < 0.5 ? PAL.ember : PAL.emberHot, gain: 0.7, life: 0.7 + 0.6 * Math.random(), drag: 0.6, fade: 1.6 });
      }
      for (const e of car.parts) fx.glow(spot(e.s, e.type === 'rack' ? 0 : W + 0.5, e.type === 'rack' ? sand + H + 2 : e.y, T), 8, PAL.ember, 0.3 + 0.1 * Math.sin(t * 11 + e.s));
    }
  }

  return { root, animate };
}
