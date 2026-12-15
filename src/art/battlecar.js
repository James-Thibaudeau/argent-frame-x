// battlecar.js — stage 5's battle car, drawn (its rules are src/battlecar.js,
// and the fight on the path src/held.js): the hull on the track where the
// stage lays it, its wheels turning with the sand going by under it, a turret
// of twin guns on each tower turned the way the simulation has them looking,
// and the beam's head on its mast. A part brought down is its stump. Its parts
// are modelled in Forma at an eighth of their size (assets/models/battlecar_*.glb,
// shaped by tools/battlecar_model.mjs).
//
// What is added here never changes where anything is hit: the towers' muzzles
// warming as a volley is aimed, the strip of roof a tower is about to rake,
// red and then white with its fire, the head burning as the beam aims, the
// flash of a hit, and, once the magazines have gone, the wreck: dark, its
// lamps out, burning along its length.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';
import { mirrored } from './models.js';

export const CAR_MODELS = ['hull', 'wheel', 'tower', 'turret', 'guns', 'mast', 'head', 'stump', 'stub'].map((n) => `battlecar_${n}`);

const SCALE = 8;
// tools/battlecar_model.mjs has these: where the bogies are along the hull
// from its middle, their axles either side, and the wheels' size.
const BOGIES = [-64, -42, -14, 14, 42, 64], AXLE = 1.9, WHEEL_R = 1.15, WHEEL_IN = CFG.CAR_HALF - 1.3;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The car as it is before it is fought, from where the stage lays it (a hold,
// stage.js): its towers' guns turned back along it, and nothing happening.
export function restingCar(h) {
  const roof = h.roof, part = (name, along, size) => ({ part: name, s: h.car + along, x: 0, y: roof + size[2] * 0.62, top: roof + size[2], look: name === 'aft' ? Math.PI : 0, lower: 0, gone: false, flash: 0 });
  const aft = part('aft', CFG.CAR_TOWERS[0], CFG.CAR_TOWER), mast = part('mast', CFG.CAR_MAST, CFG.CAR_MAST_SIZE), fore = part('fore', CFG.CAR_TOWERS[1], CFG.CAR_TOWER);
  return { kind: 'battlecar', at: h.car, roof, aft, mast, fore, parts: [aft, mast, fore], state: 'rest', stateT: 0, from: null, firing: false, rake: null, blown: false };
}

// models: what loadModels(CAR_MODELS, PAINT) returned. spot(s, x, y, out) puts
// a point of the simulation into the scene; up is which way is up there.
export function buildBattlecar(models, { spot, up }) {
  const root = new THREE.Group();
  const m = (name) => models[`battlecar_${name}`];
  // Painted as the engine is.
  const paint = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.5 }), { scale: 0.8, bump: 1.0, tint: 1.0, rough: 0.6, wear: 0.8 });
  const bare = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.45 }), { scale: 1.6, bump: 0.8, tint: 0.8, rough: 0.5, wear: 0.3, bare: 0x4a4d55 });
  const lamps = () => new THREE.MeshBasicMaterial({ vertexColors: true });
  const piece = (model, mats) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    for (const bin of ['armor', 'frame', 'glow']) {
      if (!model[bin]) continue;
      const mesh = new THREE.Mesh(model[bin], mats[bin]);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      g.add(mesh);
    }
    root.add(g);
    return g;
  };
  const hullMats = { armor: paint(), frame: bare(), glow: lamps() };
  const startPaint = hullMats.armor.color.clone();
  const hull = piece(m('hull'), hullMats);
  const wheels = [];
  const left = mirrored(m('wheel'));
  for (const side of [1, -1]) for (const f of BOGIES) for (const a of [-AXLE, AXLE]) wheels.push({ g: piece(side > 0 ? m('wheel') : left, hullMats), side, f: f + a });
  // Each tower's own lamps, so that one can burn while the other aims.
  const towers = ['aft', 'fore'].map((part) => {
    const mats = { armor: hullMats.armor, frame: hullMats.frame, glow: lamps() };
    return { part, mats, tower: piece(m('tower'), mats), turret: piece(m('turret'), mats), guns: piece(m('guns'), mats), stump: piece(m('stump'), hullMats), yaw: part === 'aft' ? Math.PI : 0, el: 0 };
  });
  const headMats = { armor: hullMats.armor, frame: hullMats.frame, glow: lamps() };
  const mast = piece(m('mast'), hullMats), head = piece(m('head'), headMats), stub = piece(m('stub'), hullMats);

  // The strip a tower is about to rake: a box of light over its half of the
  // roof, red as it is marked and white with the fire.
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stripMat);
  strip.matrixAutoUpdate = false; strip.frustumCulled = false; strip.visible = false; strip.renderOrder = 3;
  root.add(strip);
  const stripEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  stripEdges.matrixAutoUpdate = false; stripEdges.frustumCulled = false; stripEdges.visible = false;
  root.add(stripEdges);

  // --- Placing things
  const Q = new THREE.Vector3(), AHEAD = new THREE.Vector3(), RIGHT = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), F = new THREE.Vector3(), G = new THREE.Vector3();
  const HM = new THREE.Matrix4(), M2 = new THREE.Matrix4(), S = new THREE.Vector3(SCALE, SCALE, SCALE);
  const place = (g, s, x, y, m4) => { spot(s, x, y, T); g.matrix.copy(m4).setPosition(T).scale(S); g.matrixWorldNeedsUpdate = true; };
  // A basis looking `yaw` round from ahead (towards the right, then back) and
  // `el` up from level.
  const aim = (yaw, el, out) => {
    F.copy(AHEAD).multiplyScalar(Math.cos(yaw)).addScaledVector(RIGHT, Math.sin(yaw));
    X.crossVectors(F, up).normalize();
    G.copy(F).multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el));
    Z.copy(G).negate();
    Y.crossVectors(Z, X);
    return out.makeBasis(X, Y, Z);
  };
  const TM = new THREE.Matrix4(), GM = new THREE.Matrix4(), LM = new THREE.Matrix4();
  const state = { t: 0, spin: 0, lit: 1, burn: 0, sink: 0, headYaw: 0, headEl: 0 };
  const some = () => Math.random() * 2 - 1;
  const muzzle = (e, k, out) => {
    // From where the guns turn, out along them, k = -1 or 1 for which barrel.
    spot(e.s, 0, e.top + 1, out);
    return out.addScaledVector(G, CFG.CAR_MUZZLE).addScaledVector(X, 0.8 * k);
  };

  // car: the battle car as the simulation has it. beam: sim.beam (the mast's,
  // when its `mast` is set). mech: where the mech is, in the simulation's terms.
  function animate(car, beam, mech, dt, fx) {
    state.t += dt;
    const t = state.t, roof = car.roof, floor = roof - CFG.CAR_ROOF, mid = car.at + CFG.CAR_LONG / 2;
    spot(mid, 0, floor, Q); spot(mid + 1, 0, floor, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();
    const wreck = car.blown;
    state.sink = lerp(state.sink, wreck ? 0.35 : 0, ease(0.8, dt));
    // It rides the track: a slow roll, and a shudder at the joints.
    const roll = 0.003 * Math.sin(t * 1.1) + 0.002 * Math.sin(t * 6.7) + (wreck ? 0.02 : 0);
    HM.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).multiply(M2.makeRotationZ(-roll));
    place(hull, mid, 0, floor - state.sink + 0.03 * Math.sin(t * 8.9), HM);

    // The wheels turn as fast as the sand goes by.
    state.spin += dt * CFG.SAND_SPEED * CFG.BASE_SPEED / WHEEL_R;
    for (const w of wheels) {
      spot(mid + w.f, w.side * WHEEL_IN, floor + WHEEL_R, T);
      w.g.matrix.copy(HM).setPosition(T).multiply(M2.makeRotationX(-state.spin - w.f)).scale(S);
      w.g.matrixWorldNeedsUpdate = true;
    }

    // Its lamps burn steady, and go out with it.
    state.lit = lerp(state.lit, wreck ? 0 : 1, ease(wreck ? 4 : 2, dt));
    const lit = state.lit;
    hullMats.glow.color.setScalar(lit);
    hullMats.armor.color.copy(startPaint).multiplyScalar(lerp(0.2, 1, lit));

    // --- The towers, and their guns.
    const flat = HM.clone();
    for (const q of towers) {
      const e = car[q.part], down = e.gone || wreck;
      q.tower.visible = q.turret.visible = q.guns.visible = !down;
      q.stump.visible = down;
      if (down) { place(q.stump, e.s, 0, roof, flat); continue; }
      place(q.tower, e.s, 0, roof, flat);
      // The turret turns to face along the car the way the guns look, round
      // by the side towards the camera; the guns are raised to how high.
      const c = Math.cos(e.look), s = Math.sin(e.look);
      q.yaw = lerp(q.yaw, c >= 0 ? 0 : Math.PI, ease(6, dt));
      q.el = lerp(q.el, lerp(Math.atan2(s, Math.abs(c)), -0.1, e.lower), ease(14, dt));
      aim(q.yaw, 0, TM);
      place(q.turret, e.s, 0, e.top + 1, TM);
      aim(q.yaw, q.el, GM);
      place(q.guns, e.s, 0, e.top + 1, GM);
      // Hot as a volley is aimed, and as it fires; a flash when it is hit.
      const aiming = car.state === 'volley' && car.from === e, hit = e.flash > 0 ? 1 : 0;
      const warm = aiming ? (car.firing ? 1 : clamp(1 - car.stateT / CFG.CAR_VOLLEY_AIM, 0, 1)) : 0;
      q.mats.glow.color.setScalar(lit * (1 + 1.5 * warm + 3 * hit));
      if (warm > 0) for (const k of [-1, 1]) fx.glow(muzzle(e, k, U), 0.8 + 1.4 * warm, PAL.ember, 0.25 + 0.4 * warm);
      if (hit) fx.glow(spot(e.s, 0, e.y, U), 6, PAL.white, 0.25);
      // Raking: the guns level along the roof, firing as fast as they go.
      if (car.rake && car.rake.part === q.part && car.rake.state === 'fire') {
        for (const k of [-1, 1]) {
          muzzle(e, k, U);
          if (Math.random() < 0.7) fx.flash(U, null, 1.6, PAL.emberHot, 0.06, 1.4);
        }
      }
    }

    // --- The mast, and the beam's head on it: it looks down the beam, and
    // otherwise after the mech.
    const mDown = car.mast.gone || wreck;
    mast.visible = head.visible = !mDown;
    stub.visible = mDown;
    const hs = car.mast.s, hy = roof + CFG.CAR_MAST_SIZE[2] + 1;
    if (mDown) place(stub, hs, 0, roof, flat);
    else {
      place(mast, hs, 0, roof, flat);
      const mine = beam && beam.mast ? beam : null;
      const a = mine ? mine.a : Math.atan2(mech.y - hy, mech.s - hs);
      const c = Math.cos(a), s = Math.sin(a);
      state.headYaw = lerp(state.headYaw, c >= 0 ? 0 : Math.PI, ease(mine ? 30 : 4, dt));
      state.headEl = lerp(state.headEl, Math.atan2(s, Math.abs(c)), ease(mine ? 30 : 5, dt));
      aim(state.headYaw, state.headEl, LM);
      place(head, hs, 0, hy, LM);
      const hit = car.mast.flash > 0 ? 1 : 0, hot = mine ? (mine.state === 'fire' ? 3 : mine.state === 'lock' ? (Math.floor(t * 20) % 2 ? 2.5 : 1) : 1.5) : 0;
      headMats.glow.color.setScalar(lit * (1 + hot + 3 * hit));
      if (mine && mine.state !== 'fire') fx.glow(spot(hs, 0, hy, U).addScaledVector(G, 1.4), 1.2 + 0.8 * hot, PAL.emberHot, 0.3 + 0.12 * hot);
      if (hit) fx.glow(spot(hs, 0, car.mast.y, U), 5, PAL.white, 0.25);
    }

    // --- The strip it is about to rake.
    const r = car.rake;
    const shown = !!r && r.state !== 'drop' && !wreck;
    strip.visible = stripEdges.visible = shown;
    if (shown) {
      const len = r.s1 - r.s0, w = 2 * (CFG.CAR_HALF - 0.4), hgt = r.y1 - r.y0;
      spot((r.s0 + r.s1) / 2, 0, (r.y0 + r.y1) / 2, T);
      strip.matrix.copy(flat).setPosition(T).scale(U.set(w, hgt, len));
      stripEdges.matrix.copy(strip.matrix);
      strip.matrixWorldNeedsUpdate = stripEdges.matrixWorldNeedsUpdate = true;
      const fire = r.state === 'fire', beat = 0.6 + 0.4 * Math.sin(t * (10 + 30 * r.k));
      if (fire) { stripMat.color.setRGB(1.6, 1.2, 0.7); stripMat.opacity = 0.16; stripEdges.material.color.setRGB(2.4, 1.8, 1.0); }
      else { stripMat.color.setRGB(1.6, 0.18, 0.08); stripMat.opacity = (0.04 + 0.1 * r.k) * beat; stripEdges.material.color.setRGB(2.4, 0.3, 0.12).multiplyScalar(beat); }
      // Its fire comes down the roof: sparks where it strikes.
      for (let i = 0; i < (fire ? 6 : 0); i++) {
        spot(lerp(r.s0, r.s1, Math.random()), some() * (CFG.CAR_HALF - 1), roof + 0.2, T);
        fx.sparks(T, U.copy(up).multiplyScalar(4), 3, PAL.amber, 10, 0.1, 0.3);
      }
    }

    // --- The wreck burns along its length, less as time goes on.
    if (wreck) {
      state.burn += dt;
      const often = 18 * Math.exp(-state.burn / 9) + 3;
      for (let i = 0; i < 4; i++) {
        if (Math.random() > often * dt) continue;
        spot(mid + some() * (CFG.CAR_LONG / 2 - 4), some() * (CFG.CAR_HALF - 1), roof + Math.random() * 2, T);
        fx.spawn({ p: T, v: U.copy(up).multiplyScalar(6 + 6 * Math.random()).addScaledVector(AHEAD, -CFG.SAND_SPEED * CFG.BASE_SPEED * 0.3), size: 2 + 2.4 * Math.random(), grow: 0.8, color: Math.random() < 0.5 ? PAL.ember : PAL.emberHot, gain: 0.7, life: 0.6 + 0.5 * Math.random(), drag: 0.6, fade: 1.6 });
      }
      for (const e of car.parts) fx.glow(spot(e.s, 0, roof + 2, T), 6, PAL.ember, 0.3 + 0.1 * Math.sin(t * 11 + e.s));
    }
  }

  // Where a tower's guns are, for the flash of a shot: the barrel the shot
  // left from, by turns.
  let barrel = 1;
  function muzzleOf(car, part, out) {
    const e = car[part], q = towers.find((w) => w.part === part);
    if (!e || !q) return spot(0, 0, 0, out);
    aim(q.yaw, q.el, GM);
    barrel = -barrel;
    return muzzle(e, barrel, out);
  }

  return { root, animate, muzzleOf };
}
