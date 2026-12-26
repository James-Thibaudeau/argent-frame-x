// loco.js — stage 5's engine, drawn (the fight's rules are src/loco.js): its
// hull where the simulation has it, its wheels turning with the sand going by
// under it, and its main gun: the turret turned the way the gun looks, the
// barrel at the gun's pitch, the hood's two halves swinging open in a window
// and the gun's sight rising out from between them. Its parts are modelled in
// Forma at an eighth of their size (assets/models/loco_*.glb, shaped by
// tools/loco_model.mjs).
//
// What is added here never changes where anything is hit: its headlamps'
// beams in the sand, the racks lighting as a wing leaves them, a strip of the
// vents marked and then scalding, the rake (its sheet, the cone the stream
// will sweep, faint and red with a ring where it passes the mech, and the
// stream itself swinging round), the gun's sight burning in a window, the
// flash of a hit on it, and, once the gun has gone up, the wreck: dark, its
// lamps out, burning along its length.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';
import { mirrored } from './models.js';
import { wearModel, weatherAll } from './wear.js';
import { RACKS, RACK_UP } from '../loco.js';

export const LOCO_MODELS = ['hull', 'wheel', 'turret', 'barrel', 'hood', 'sight'].map((n) => `loco_${n}`);

// The model is made at one eighth of the engine as first built, and the engine
// is now twice that size, as the train is: it is drawn sixteen times over.
const SCALE = 16;
const [HF, HR, HU] = CFG.LOCO_HULL;
const [TF, TR, TU] = CFG.LOCO_TURRET;
// tools/loco_model.mjs has these: the wheels' size and how far in they are,
// the hinge of the hood's right half [right, up] from where the gun turns, and
// how high the turret's top is over that.
const WHEEL_R = 3.4, WHEEL_IN = HR - 2.2, WHEELS = [-66, -56, -46, -28, -18, -8, 18, 28, 38, 52, 62];
const HINGE = [8.2, -2.2], TOP = 2.8, OPEN = 1.95;
// Where its pieces turn, and where its heat comes out (the grilles along its
// back and low down each flank, the stacks, the gun's muzzle), for wear.js:
// [right, up, back, how far, how far along] in the model's own measure.
const at = (...p) => p.map((v) => v / SCALE);
const WORN = {
  hull: {
    joints: [at(0, HU, -TF, 11)],
    vents: [at(0, HU, 31, 6.5, -40), at(0, HU, -52, 6.5, -11), ...[-1, 1].flatMap((s) => [at(s * HR, -5.2, 0, 4.2, -69), at(s * 4.8, HU + 6, 66, 6)])],
  },
  wheel: { joints: [at(0, 0, 0, 1.6)] },
  turret: { joints: [at(0, 0, -8.4, 3.4)] },
  barrel: { vents: [at(0, 0, -CFG.LOCO_BARREL, 5)] },
};
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// models: what loadModels(LOCO_MODELS, PAINT) returned. spot(s, x, y, out)
// puts a point of the simulation into the scene; up is which way is up there.
export function buildLoco(models, { spot, up }) {
  const root = new THREE.Group();
  const m = (name) => wearModel(models[`loco_${name}`], WORN[name]);
  // Painted as the walker is: the enemies' plating, with fine panelling laid
  // on small, so that it reads as very large.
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
  const PAINTED = { edge: 0.05, lumps: 4.5, dirt: 0.7, chips: 0.8 }, hullWear = weatherAll(hullMats, PAINTED);
  const hull = piece(m('hull'), hullMats);
  const wheels = [];
  const left = mirrored(m('wheel'));
  for (const side of [1, -1]) for (const f of WHEELS) wheels.push({ g: piece(side > 0 ? m('wheel') : left, hullMats), side, f });
  const gunMats = { armor: paint(), frame: bare(), glow: lamps() }, gunWear = weatherAll(gunMats, PAINTED);
  const turret = piece(m('turret'), gunMats), barrel = piece(m('barrel'), gunMats);
  const hoodMats = { armor: gunMats.armor, frame: gunMats.frame, glow: lamps() };
  const hoods = [piece(m('hood'), hoodMats), piece(mirrored(m('hood')), hoodMats)];
  const sightMats = { armor: gunMats.armor, frame: gunMats.frame, glow: lamps() }, sight = piece(m('sight'), sightMats);
  const startPaint = hullMats.armor.color.clone();

  // The headlamps' beams, out ahead through the sand: long faint cones.
  // A unit cone from its point at the lamp, along -z; soft at its edges and
  // fading out along its length.
  const beamGeo = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uLit: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vAlong; varying vec3 vN; varying vec3 vV; void main() { vAlong = -position.z; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
    fragmentShader: 'uniform float uLit; varying float vAlong; varying vec3 vN; varying vec3 vV; void main() { float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float fade = pow(max(0.0, 1.0 - vAlong), 2.2) * smoothstep(0.0, 0.04, vAlong); gl_FragColor = vec4(vec3(0.42, 0.3, 0.18) * soft * fade * uLit, 1.0); }',
  });
  const beams = [[0, 1.2, 2.0, 18, 200], [4.6, -4.4, 1.4, 14, 150], [-4.6, -4.4, 1.4, 14, 150]].map(([r, u, w, spread, len]) => {
    const mesh = new THREE.Mesh(beamGeo, beamMat);
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 2;
    root.add(mesh);
    return { mesh, r, u, w, spread, len };
  });

  // The vents: a box of hot air over the strip that is marked, red as it is
  // marked and white with steam as it scalds.
  const ventMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const vent = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ventMat);
  vent.matrixAutoUpdate = false; vent.frustumCulled = false; vent.visible = false; vent.renderOrder = 3;
  root.add(vent);
  const ventEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
  ventEdges.matrixAutoUpdate = false; ventEdges.frustumCulled = false; ventEdges.visible = false;
  root.add(ventEdges);

  // The rake: its sheet, the cone the stream will sweep round the gun, made in
  // the gun's own frame (x to the right of the line, y up, z along it) from a
  // grid of how far round (x, 0 to 1 of what is left to go) and how far out (y).
  // Red, faint, with lines running out along it; a ring where it passes the
  // mech; brightest just ahead of where the stream is, or will start.
  const SEG = 160, OUT = 28, TAU = Math.PI * 2;
  const sheetGeo = new THREE.BufferGeometry();
  {
    const pos = [], idx = [];
    for (let i = 0; i <= SEG; i++) for (let j = 0; j <= OUT; j++) pos.push(i / SEG, j / OUT, 0);
    for (let i = 0; i < SEG; i++) for (let j = 0; j < OUT; j++) { const a = i * (OUT + 1) + j, b = a + OUT + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    sheetGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sheetGeo.setIndex(idx);
  }
  const sheetU = { uPitch: { value: 0 }, uStart: { value: 0 }, uLeft: { value: TAU }, uWay: { value: 1 }, uNear: { value: CFG.LOCO_BARREL }, uFar: { value: 340 }, uGain: { value: 0 }, uRing: { value: 0 }, uTime: { value: 0 } };
  const sheet = new THREE.Mesh(sheetGeo, new THREE.ShaderMaterial({
    uniforms: sheetU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uPitch, uStart, uLeft, uWay, uNear, uFar; varying float vT; varying float vA;
      void main() {
        float a = uStart + uWay * position.x * uLeft, t = mix(uNear, uFar, position.y);
        vT = t; vA = position.x * uLeft;
        vec3 p = vec3(sin(a) * cos(uPitch) * t, sin(uPitch) * t, cos(a) * cos(uPitch) * t);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uGain, uRing, uFar, uTime; varying float vT; varying float vA;
      void main() {
        float fade = 1.0 - smoothstep(uFar * 0.5, uFar, vT);
        float lines = 0.3 + 0.7 * pow(0.5 + 0.5 * sin((vT - uTime * 40.0) * 0.5), 8.0);
        float ring = uRing > 0.0 ? 2.5 * exp(-pow((vT - uRing) / 1.4, 2.0)) : 0.0;
        float lead = 1.6 * exp(-vA * 3.0);
        gl_FragColor = vec4(vec3(1.0, 0.16, 0.07) * uGain * (fade * (lines + lead) + ring), 1.0);
      }`,
  }));
  sheet.matrixAutoUpdate = false; sheet.frustumCulled = false; sheet.visible = false; sheet.renderOrder = 3;
  root.add(sheet);
  // The stream: a hot core in a red glow, out from the muzzle along -z.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2);
  const streamMats = [[1.6, 1.2, 0.7], [1.4, 0.3, 0.1]].map(([r, g, b]) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  const stream = streamMats.map((mat) => { const m = new THREE.Mesh(tube, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3; root.add(m); return m; });

  // --- Placing things
  const Q = new THREE.Vector3(), AHEAD = new THREE.Vector3(), RIGHT = new THREE.Vector3(), T = new THREE.Vector3(), U = new THREE.Vector3();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), LOOK = new THREE.Vector3();
  const HM = new THREE.Matrix4(), GM = new THREE.Matrix4(), M2 = new THREE.Matrix4(), S = new THREE.Vector3(SCALE, SCALE, SCALE);
  const muzzle = new THREE.Vector3(), gunAt = new THREE.Vector3(), eye = new THREE.Vector3();
  // A point of the hull's own (forward, right, up from its middle), in the scene.
  const onHull = (f, r, u, out) => out.set(r, u, -f).applyMatrix4(HM);
  const onGun = (x, y, z, out) => out.set(x, y, z).applyMatrix4(GM);
  const state = { t: 0, roll: 0, lit: 1, heat: 0, sight: 0, burn: 0, spin: 0, sink: 0, list: 0 };
  const some = () => Math.random() * 2 - 1;

  // loco: the engine as the simulation has it. fx: where its sparks go
  // (fx.js). from: where the camera is. mech: where the mech is, in the
  // simulation's terms.
  function animate(loco, dt, fx, from, mech) {
    state.t += dt;
    const t = state.t, h = loco.hull, g = loco.gun;
    spot(h.s, h.x, h.y, Q); spot(h.s + h.hs, h.x + h.hx, h.y, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();
    // The wreck settles down onto the line and lists, a little.
    const wreck = loco.blown;
    state.sink = lerp(state.sink, wreck ? 0.7 : 0, ease(0.8, dt));
    state.list = lerp(state.list, wreck ? 0.035 : 0, ease(0.6, dt));
    // It rides the track: a slow roll, and a shudder at the joints.
    const going = loco.sand;
    const roll = going * (0.004 * Math.sin(t * 1.3) + 0.0025 * Math.sin(t * 7.1)) + state.list;
    HM.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).setPosition(Q.addScaledVector(up, -state.sink + going * 0.04 * Math.sin(t * 9.3)));
    HM.multiply(M2.makeRotationZ(-roll));
    hull.matrix.copy(HM).scale(S);
    hull.matrixWorldNeedsUpdate = true;

    // The wheels turn as fast as the sand goes by.
    state.spin += dt * CFG.SAND_SPEED * CFG.BASE_SPEED * going / WHEEL_R;
    for (const w of wheels) {
      onHull(w.f, w.side * WHEEL_IN, -HU + WHEEL_R, T);
      w.g.matrix.copy(HM).setPosition(T).multiply(M2.makeRotationX(-state.spin - w.f)).scale(S);
      w.g.matrixWorldNeedsUpdate = true;
    }

    // Its lamps burn steady, flicker as its gun goes, and go out with it.
    const dying = !loco.blown && g.hp <= 0;
    state.lit = lerp(state.lit, wreck ? 0 : 1, ease(wreck ? 4 : 2, dt));
    const lit = state.lit * (dying ? (Math.sin(t * 37) + Math.sin(t * 59) > -0.3 ? 1 : 0.2) : 1);
    // As a wing leaves, the racks blink with the klaxon.
    const klaxon = loco.state === 'launch' && !wreck ? (Math.floor(t * 6) % 2 ? 1 : 0.25) : 1;
    hullMats.glow.color.setScalar(lit * klaxon);
    // Gone up, the paint is burnt dark.
    hullMats.armor.color.copy(startPaint).multiplyScalar(lerp(0.18, 1, state.lit));
    gunMats.armor.color.copy(hullMats.armor.color);
    // Its gun burns as it is shot, and the hull with it once that has gone up.
    gunWear.hurt(wreck ? 1 : 0.85 * (1 - Math.max(0, g.hp) / g.maxHp));
    hullWear.hurt(wreck ? 0.8 : 0);
    hullWear.lost(0, wreck ? 1 : 0);
    hullWear.heat(lit * 0.45); gunWear.heat(lit * 0.7);      // faint: a strip of the vents marked must be plain

    // The headlamps' beams.
    for (const b of beams) {
      onHull(HF + 1, b.r, b.u, T);
      Z.copy(AHEAD).negate();
      X.copy(RIGHT);
      Y.crossVectors(Z, X);
      b.mesh.matrix.makeBasis(X, Y, Z).setPosition(T).scale(U.set(b.spread, b.spread, b.len));
      b.mesh.matrixWorldNeedsUpdate = true;
      b.mesh.visible = lit > 0.05;
      if (lit > 0.05) fx.glow(T, 2.6 * b.w + 1.2, PAL.white, 0.22 * lit);
    }
    beamMat.uniforms.uLit.value = 0.5 * lit;
    // A wing leaving: a flash at each rack it goes from.
    if (loco.state === 'launch' && !wreck) for (const f of RACKS) for (const side of [1, -1]) {
      if (Math.floor(t * 6) % 2) fx.glow(onHull(f, side * (HR + 1.2), RACK_UP + 4.2, T), 4.8, PAL.ember, 0.4);
    }

    // --- The gun. Its turret turns where the gun looks, flat; its barrel is
    // raised to the gun's pitch.
    spot(g.s, g.x, g.y, P); gunAt.copy(P);
    spot(g.s + loco.look.s, g.x + loco.look.x, g.y, LOOK); LOOK.sub(P).normalize();
    X.crossVectors(LOOK, up).normalize();
    GM.makeBasis(X, up, Z.copy(LOOK).negate()).setPosition(P);
    turret.matrix.copy(GM).scale(S);
    turret.matrixWorldNeedsUpdate = true;
    const pitch = loco.pitch, c = Math.cos(pitch), n = Math.sin(pitch);
    Y.copy(up).multiplyScalar(c).addScaledVector(LOOK, -n);
    Z.copy(LOOK).multiplyScalar(-c).addScaledVector(up, -n);
    barrel.matrix.makeBasis(X, Y, Z).setPosition(P).scale(S);
    barrel.matrixWorldNeedsUpdate = true;
    muzzle.copy(P).addScaledVector(Z, -CFG.LOCO_BARREL);
    // The hood: its two halves swing out about their hinges. The sight comes
    // up once they are clear of it.
    const open = loco.hood * loco.hood * (3 - 2 * loco.hood);
    hoods.forEach((q, i) => {
      const side = i ? -1 : 1;
      onGun(side * HINGE[0], HINGE[1], 0, T);
      q.matrix.copy(GM).setPosition(T).multiply(M2.makeRotationZ(-side * open * OPEN)).scale(S);
      q.matrixWorldNeedsUpdate = true;
    });
    state.sight = lerp(state.sight, clamp((loco.hood - 0.45) / 0.55, 0, 1), ease(9, dt));
    sight.visible = state.sight > 0.01;
    onGun(0, TOP - 4.4 * (1 - state.sight), -0.8, T);
    sight.matrix.copy(GM).setPosition(T).scale(S);
    sight.matrixWorldNeedsUpdate = true;
    onGun(0, TOP - 4.4 * (1 - state.sight) + 3.3, -2.8, eye);
    // In a window it burns, and flares when hit; the sight's eye most of all.
    const hit = g.flash > 0 ? 1 : 0, bare = g.proof ? 0 : 1;
    gunMats.glow.color.setScalar(lit * (1 + 1.2 * bare + 3 * hit));
    sightMats.glow.color.setScalar(lit * (1.6 + 0.6 * Math.sin(t * 9) + 4 * hit));
    if (state.sight > 0.3 && lit > 0.1) fx.glow(eye, 2.4 + 3 * hit, PAL.emberHot, (0.35 + 0.4 * hit) * state.sight * lit);
    if (hit && !g.proof) fx.glow(gunAt, 12, PAL.white, 0.25);
    // A line it is aiming down: the muzzle glows with it.
    const aiming = loco.turn.some((L) => L.line && L.line.state !== 'shell');
    if (aiming && lit > 0.1) fx.glow(muzzle, 1.6, PAL.ember, 0.4);

    // --- The vents: the marked strip, and the scald.
    const v = loco.vent;
    vent.visible = ventEdges.visible = !!v && !wreck;
    if (v && !wreck) {
      const reach = CFG.LOCO_VENT_REACH, L = 2 * (HF + 1);
      let cf = 0, cr = 0, cu, w, hgt;
      if (v.side === 0) { cu = HU - 1 + (reach + 1) / 2; w = 2 * (HR + 0.5); hgt = reach + 1; }
      else { cr = v.side * (HR - 0.5 + (reach + 0.5) / 2); cu = (-HU + HU + 2) / 2; w = reach + 0.5; hgt = 2 * HU + 2; }
      onHull(cf, cr, cu, T);
      vent.matrix.copy(HM).setPosition(T).scale(U.set(w, hgt, L));
      ventEdges.matrix.copy(vent.matrix);
      vent.matrixWorldNeedsUpdate = ventEdges.matrixWorldNeedsUpdate = true;
      const scald = v.state === 'scald', beat = 0.6 + 0.4 * Math.sin(t * (10 + 30 * v.k));
      if (scald) { ventMat.color.setRGB(1.6, 1.2, 0.9); ventMat.opacity = 0.22; ventEdges.material.color.setRGB(2.4, 1.8, 1.2); }
      else { ventMat.color.setRGB(1.6, 0.18, 0.08); ventMat.opacity = (0.04 + 0.12 * v.k) * beat; ventEdges.material.color.setRGB(2.4, 0.3, 0.12).multiplyScalar(beat); }
      // Steam pours out of the grilles while it scalds; the grilles glow as it is marked.
      for (let i = 0; i < (scald ? 10 : 2); i++) {
        const f = some() * (HF - 4);
        if (v.side === 0) onHull(f, some() * 1.5, HU + 0.4, T), U.copy(up).multiplyScalar(14 + 10 * Math.random());
        else onHull(f, v.side * (HR + 0.3), -2.6 + some(), T), U.copy(RIGHT).multiplyScalar(v.side * (12 + 8 * Math.random())).addScaledVector(up, 3);
        if (scald) fx.spawn({ p: T, v: U, size: 1.6 + Math.random() * 1.6, grow: 2.2, color: PAL.white, gain: 0.12, life: 0.7, drag: 1.5, fade: 1.4 });
        else fx.glow(T, 1.8, PAL.red, 0.25 * v.k * beat);
      }
    }

    // --- The rake: the sheet, marked as its slope follows the mech, blinking as
    // it stands, and as the stream comes round, only what it has still to go
    // round; and the stream.
    const r = loco.rake, raking = !!r && !wreck && g.hp > 0;
    sheet.visible = raking;
    stream.forEach((m) => { m.visible = raking && r.state === 'fire'; });
    if (raking) {
      spot(g.s + 1, g.x, g.y, T).sub(gunAt);           // along the line
      spot(g.s, g.x + 1, g.y, U).sub(gunAt);           // to the right of it
      sheet.matrix.makeBasis(U, up, T).setPosition(gunAt);
      sheet.matrixWorldNeedsUpdate = true;
      const fire = r.state === 'fire', blink = r.state === 'lock' ? (Math.floor(t * 10) % 2 ? 1 : 0.35) : 1;
      sheetU.uPitch.value = r.pitch; sheetU.uWay.value = r.way; sheetU.uTime.value = t;
      sheetU.uStart.value = fire ? r.at : r.from; sheetU.uLeft.value = fire ? r.left : TAU;
      sheetU.uGain.value = (r.state === 'aim' ? 0.07 + 0.05 * Math.min(1, r.t / 0.3) : r.state === 'lock' ? 0.2 : 0.14) * blink;
      // The ring, as far out along the sheet as the mech is from the gun.
      sheetU.uRing.value = mech ? Math.hypot(mech.s - g.s, mech.x - g.x) / Math.max(0.2, Math.cos(r.pitch)) : 0;
      if (fire) {
        const L = r.line, flick = 0.85 + 0.15 * Math.sin(t * 61);
        spot(L.s, L.x, L.y, P);
        spot(L.s + L.ds, L.x + L.dx, L.y + L.dy, Z).sub(P).normalize().negate();
        X.crossVectors(up, Z).normalize(); Y.crossVectors(Z, X);
        stream.forEach((m, i) => {
          const w = (i ? CFG.LOCO_RAKE_RADIUS : CFG.LOCO_RAKE_RADIUS * 0.35) * flick;
          m.matrix.makeBasis(X, Y, Z).setPosition(P).scale(U.set(w, w, Math.max(0.1, L.len)));
          m.matrixWorldNeedsUpdate = true;
        });
        fx.glow(P, 5, PAL.emberHot, 0.6);
        spot(L.s + L.ds * L.len, L.x + L.dx * L.len, L.y + L.dy * L.len, T);
        fx.glow(T, 7, PAL.ember, 0.5);
        fx.sparks(T, null, 3, PAL.amber, 22, 0.12, 0.35);
      } else if (lit > 0.1) fx.glow(muzzle, 1.4 + 1.2 * blink, PAL.red, 0.5 * blink);
    }

    // --- The wreck burns along its length, less as time goes on.
    if (wreck) {
      state.burn += dt;
      const often = 14 * Math.exp(-state.burn / 9) + 2;
      for (let i = 0; i < 3; i++) {
        if (Math.random() > often * dt) continue;
        onHull(some() * (HF - 3), some() * HR * 0.8, HU * (0.3 + 0.9 * Math.random()), T);
        fx.spawn({ p: T, v: U.copy(up).multiplyScalar(6 + 6 * Math.random()), size: 2.2 + 2.6 * Math.random(), grow: 0.8, color: Math.random() < 0.5 ? PAL.ember : PAL.emberHot, gain: 0.7, life: 0.6 + 0.5 * Math.random(), drag: 0.6, fade: 1.6 });
      }
      onHull(TF, 0, HU + 2, T);
      fx.glow(T, 16, PAL.ember, 0.3 + 0.1 * Math.sin(t * 11));
    }
  }

  return { root, animate, muzzle, gunAt };
}
