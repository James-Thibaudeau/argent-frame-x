// crab.js — stage 6's crab, drawn (the fight's rules are src/crab.js): its
// shell where the simulation has it, its eight legs stepping under it by
// themselves, each claw's two lengths of arm reaching from its shoulder to
// where the rules have its pincer, the jaw opening, the face's shutters
// sliding apart, and the cables it hangs from and is held by. Its parts are
// modelled in Forma at a sixth of their size (assets/models/crab_*.glb, shaped
// by tools/crab_model.mjs).
//
// What is added here never changes where anything is hit: the legs and how
// they step, the elbows, a claw lost (its arm hanging from the shoulder, the
// rest flying where the rules throw it and lying in the box they made of it),
// the lamps on it burning up as the lens gathers, and the flash of a hit.
//
// Its beams and marks are here too (marks()): the claws' lines, thin while
// they follow the mech, blinking once locked, then the shot; the scissors'
// two beams, and a band of light round the wall at their height; the snap's
// mark; the circle a thrown claw will come down on; and the great laser, the
// lens drawing light in as it gathers and the beam itself, 26 across, to
// where cover or the wall stops it. The light that beam throws on the floor,
// and the shadows, are the room's (src/art/core.js).

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';
import { mirrored } from './models.js';
import { wearModel, weatherAll } from './wear.js';

export const CRAB_MODELS = ['shell', 'lid', 'thigh', 'shin', 'upper', 'fore', 'hand', 'jaw'].map((n) => `crab_${n}`);

const SCALE = 6;
// tools/crab_model.mjs has these: each piece's length, the hips [forward,
// right, up] from the shell's middle, the jaw's hinge [up, along] from the
// wrist, where the cables take hold, and how far the face's shutters slide.
const THIGH = 13, SHIN = 15, ARM = 12.5;
const HIPS = [10.5, 3.5, -3.5, -10.5].map((f) => [f, 20.5, -6.2]);
const HINGE = [2.6, 1.6];
const [HF, HR, HU] = CFG.CRAB_HULL;
const MOUNTS = [[6, -7, HU + 1], [6, 7, HU + 1], [-3, 0, HU + 1]];
const SLIDE = 7.5;
// Where each foot is put down, [forward, right] from the shell's middle, and
// how far it may be left behind before it steps.
const FEET = [23, 8, -8, -23], OUT = 35, STRIDE = 6.5, STEP_TIME = 0.2, LIFT = 4.5;
// Where each piece turns, and where the shell lets its heat out (the hatches in
// its back, the mouths of its guns), for wear.js: [right, up, back, how far] in
// the model's own measure. The shell's first two are its shoulders.
const at = (...p) => p.map((v) => v / SCALE);
const [SF, SR, SU] = CFG.CRAB_SHOULDER;
const WORN = {
  shell: {
    joints: [at(-SR, SU, -SF, 5.2), at(SR, SU, -SF, 5.2), ...HIPS.flatMap(([f, r, u]) => [at(-r, u, -f, 3), at(r, u, -f, 3)])],
    vents: [at(-8, 9.85, 9, 6.5), at(8, 9.85, 9, 6.5), at(0, 9.05, 12.3, 6.5), ...[-1, 1].flatMap((s) => [at(s * 5.5, 4.1, -16.4, 2.6), at(s * 6.5, -1.5, -16.6, 2.6)])],
  },
  thigh: { joints: [at(0, 0, 0, 2.6), at(0, THIGH, 0, 2.6)] },
  shin: { joints: [at(0, 0, 0, 2.4), at(0, -SHIN, 0, 2.6)] },
  upper: { joints: [at(0, 0, 0, 3.6), at(0, ARM, 0, 3.6)] },
  fore: { joints: [at(0, 0, 0, 3.6), at(0, ARM, 0, 4)] },
  hand: { joints: [at(0, -3.6, 0, 4), at(0, HINGE[1], -HINGE[0], 2.6)], vents: [at(0, 7.4, 0.3, 3.4)] },
  jaw: { joints: [at(0, 0, 0, 2.8)], vents: [at(0, 6.2, 1.5, 2.6)] },
};
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => k * k * (3 - 2 * k);

// models: what loadModels(CRAB_MODELS, PAINT) returned. spot(s, x, y, out)
// puts a point of the simulation into the scene; up is which way is up there.
export function buildCrab(models, { spot, placeAt, up, arena }) {
  const root = new THREE.Group();
  const m = (name) => wearModel(models[`crab_${name}`], WORN[name]);
  // Rust: dull, and blotched plate by plate, worn through to dark scale. Its
  // fine panelling is laid on small, so that it reads as very large.
  const paint = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.62 }), { scale: 0.8, bump: 0.9, tint: 1.1, rough: 0.5, wear: 0.4, bare: 0x33221c });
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
  const shellMats = { armor: paint(), frame: bare(), glow: lamps() };
  // Under the rust it is bright, and what burns in its cracks is the core's light.
  const RUST = { edge: 0.07, lumps: 4, dirt: 0.75, chips: 0.5, metal: 0xa9a7a4, crack: 0x9a4cff }, INNER = { crack: RUST.crack };
  const shellWear = weatherAll(shellMats, RUST, INNER);
  const shell = piece(m('shell'), shellMats);
  const lids = [piece(m('lid'), shellMats), piece(mirrored(m('lid')), shellMats)];
  const legMats = { armor: paint(), frame: bare(), glow: shellMats.glow }, legWear = weatherAll(legMats, RUST, INNER);
  const legs = [];
  for (const side of [-1, 1]) {
    HIPS.forEach(([f, r, u], i) => legs.push({
      side, i, hip: [f, side * r, u], rest: [FEET[i], side * OUT],
      thigh: piece(m('thigh'), legMats), shin: piece(m('shin'), legMats),
      foot: { s: 0, x: 0, y: 0 }, from: { s: 0, x: 0, y: 0 }, to: { s: 0, x: 0, y: 0 }, t: 1, down: false,
      group: (i + (side > 0 ? 1 : 0)) % 2,
    }));
  }
  const claws = [-1, 1].map((side) => {
    const mats = { armor: paint(), frame: bare(), glow: lamps() };
    return { side, mats, wear: weatherAll(mats, RUST, INNER), upper: piece(m('upper'), mats), fore: piece(m('fore'), mats), hand: piece(m('hand'), mats), jaw: piece(m('jaw'), mats), hang: 0 };
  });
  const startPaint = shellMats.armor.color.clone();
  // Its mites are its own shape, the size of a drone: the shell, small.
  const MITE = 0.75, miteMats = { armor: paint(), frame: bare(), glow: shellMats.glow };
  weatherAll(miteMats, RUST, INNER);
  const mites = Array.from({ length: CFG.CRAB_MITES_MOST }, () => { const g = piece(m('shell'), miteMats); g.visible = false; return g; });

  // The cables: dark and thick, with the core's light running down them.
  const cableGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0);
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x2a2833, metalness: 0.8, roughness: 0.5 });
  const cableGlow = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 0 }, uLen: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain, uLen; varying vec2 vUv;
      void main() {
        float along = vUv.y * uLen, band = pow(0.5 + 0.5 * sin(along * 0.5 + uTime * 9.0), 8.0);
        float seam = smoothstep(0.06, 0.0, abs(fract(vUv.x * 4.0) - 0.5) - 0.42);
        gl_FragColor = vec4(vec3(1.3, 0.6, 2.6) * uGain * (0.12 * seam + 0.5 * band * seam), 1.0);
      }`,
  });
  const cables = MOUNTS.map((at, i) => {
    const body = new THREE.Mesh(cableGeo, cableMat), glow = new THREE.Mesh(cableGeo, cableGlow);
    for (const q of [body, glow]) { q.matrixAutoUpdate = false; q.frustumCulled = false; root.add(q); }
    // Where each hangs from, in the roof over the well: over where it holds the
    // shell as it hangs there at first, facing the gate.
    return { at, body, glow, top: { s: arena.cs - at[0] * 1.3, x: arena.cx - at[1] * 1.3, y: arena.topY + 2 }, end: { s: 0, x: 0, y: 0 }, held: 1 };
  });

  // --- Placing things
  const Q = new THREE.Vector3(), AHEAD = new THREE.Vector3(), RIGHT = new THREE.Vector3(), T = new THREE.Vector3(), T2 = new THREE.Vector3();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), W = new THREE.Vector3(), O = new THREE.Vector3();
  const A1 = new THREE.Vector3(), B1 = new THREE.Vector3(), C1 = new THREE.Vector3();
  const HM = new THREE.Matrix4(), M2 = new THREE.Matrix4(), S = new THREE.Vector3(SCALE, SCALE, SCALE), SV = new THREE.Vector3(), POLE = new THREE.Vector3();
  // A point of the shell's own (forward, right, up from its middle), in the scene.
  const onShell = (f, r, u, out) => out.set(r, u, -f).applyMatrix4(HM);
  // The same, in the simulation's terms.
  const shellAt = (c, f, r, u, out) => { const h = c.hull; out.s = h.s + h.hs * f - h.hx * r; out.x = h.x + h.hx * f + h.hs * r; out.y = h.y + u; return out; };
  // A piece at `from` with its length along `y` and its outer side towards
  // `out` (made square to y).
  function set(g, from, y, out, size = SCALE) {
    Y.copy(y).normalize();
    Z.copy(out).addScaledVector(Y, -out.dot(Y));
    if (Z.lengthSq() < 1e-8) Z.set(Y.y, -Y.x, 0);
    Z.normalize().negate();
    X.crossVectors(Y, Z);
    g.matrix.makeBasis(X, Y, Z).setPosition(from);
    g.matrix.scale(SV.setScalar(size));
    g.matrixWorldNeedsUpdate = true;
  }
  // The joint between a and b, the two lengths la and lb apart, bent towards
  // `pole`. Into `out`.
  function knee(a, b, la, lb, pole, out) {
    W.copy(b).sub(a);
    const d = clamp(W.length(), Math.abs(la - lb) + 0.01, la + lb - 0.01);
    W.normalize();
    O.copy(pole).addScaledVector(W, -pole.dot(W));
    if (O.lengthSq() < 1e-8) O.copy(up);
    O.normalize();
    const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1);
    return out.copy(a).addScaledVector(W, la * ca).addScaledVector(O, la * Math.sqrt(1 - ca * ca));
  }

  const state = { t: 0, lit: 1, hit: 0, spark: 0 };
  const P1 = { s: 0, x: 0, y: 0 }, P2 = { s: 0, x: 0, y: 0 };
  const some = () => Math.random() * 2 - 1;
  const lensAt = new THREE.Vector3();

  // c: the crab as the simulation has it. fx: where its sparks go (fx.js).
  // mech: where the mech is, in the scene, for its mites to face.
  // show: the cutscene that is up, or null. With `end` in its fx (helm-ends,
  // the crab down) its lamps flicker until end.dark seconds into the scene,
  // and each cable holds on until its time in end.letgo, one at a time. Both
  // then go as they do in play (out, and drawn up), so nothing jumps after.
  function animate(c, dt, fx, mech, show = null) {
    state.t += dt;
    const t = state.t, h = c.hull, floor = arena.floorY;
    spot(h.s, h.x, h.y, Q); spot(h.s + h.hs, h.x + h.hx, h.y, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();
    // It sways as it goes, leans into a scuttle, and trembles as the lens gathers.
    const z = c.laser, gathering = z && z.state === 'gather' ? z.k : 0, firing = z && z.state === 'fire' ? 1 : 0;
    const lean = clamp(-c.rv * 0.003, -0.12, 0.12), shake = 0.004 * gathering + 0.008 * firing;
    HM.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).setPosition(Q);
    HM.multiply(M2.makeRotationZ(lean + shake * Math.sin(t * 61))).multiply(M2.makeRotationX(shake * Math.sin(t * 47 + 1)));
    shell.matrix.copy(HM).scale(S);
    shell.matrixWorldNeedsUpdate = true;

    // Its lamps: steady, burning up as the lens gathers, out once it is done for.
    const end = c.ended && show && show.fx.end;
    if (end && show.t < end.dark) {
      const k = show.t / end.dark, n = Math.sin(t * 37.1) * Math.sin(t * 11.3 + 1.7) + 0.35 * Math.sin(t * 5.3);
      state.lit = n > 0.25 * k ? 1 - 0.5 * k : 0.12;
    } else state.lit = lerp(state.lit, c.ended ? 0.05 : 1, ease(c.ended ? 3 : 2, dt));
    const beat = 0.75 + 0.25 * Math.sin(t * (10 + 30 * gathering));
    shellMats.glow.color.setScalar(state.lit * (1 + 2.4 * gathering * beat + 1.6 * firing + 0.6 * c.open));
    shellMats.armor.color.copy(startPaint).multiplyScalar(c.ended ? lerp(0.35, 1, state.lit) : 1);
    // Burnt round the shoulder of each claw it has lost, then all over as its face is shot.
    const burnt = c.ended ? 1 : c.phase === 2 ? 0.8 * (1 - c.face.hp / c.face.maxHp) : 0;
    shellWear.hurt(burnt); legWear.hurt(burnt * 0.5);
    legMats.armor.color.copy(shellMats.armor.color);
    for (const e of c.claws) shellWear.lost(e.side < 0 ? 0 : 1, e.gone ? 1 : 0);
    shellWear.heat(state.lit * (0.35 + 0.8 * gathering + 0.5 * firing + 0.4 * c.open));
    if (c.face.flash > 0 && c.phase === 2) fx.glow(onShell(CFG.CRAB_LENS[0], 0, CFG.CRAB_LENS[2], T), 12, PAL.white, 0.3);

    // The face's shutters: apart as it opens.
    const open = smooth(clamp(c.open, 0, 1));
    lids.forEach((g, i) => {
      const side = i ? -1 : 1;
      onShell(CFG.CRAB_LENS[0], side * open * SLIDE, CFG.CRAB_LENS[2], T);
      g.matrix.copy(HM).setPosition(T).scale(S);
      g.matrixWorldNeedsUpdate = true;
    });
    onShell(CFG.CRAB_LENS[0] + 1.2, 0, CFG.CRAB_LENS[2], lensAt);

    // --- The legs. Off the floor they hang; on it, each foot stays where it is
    // put until the shell has gone on far enough, then steps to where it would
    // stand now, a little ahead of that. Half of them step at a time.
    const standing = c.landed && !(c.sinkV > 0);
    let moving = [0, 0];
    for (const L of legs) if (L.t < 1) moving[L.group]++;
    const vs = c.vs || 0, vx = c.vx || 0;
    for (const L of legs) {
      shellAt(c, L.hip[0], L.hip[1], L.hip[2], P1);
      shellAt(c, L.rest[0], L.rest[1], 0, P2); P2.y = floor;
      if (!standing) {
        // Hanging: dangling under the edge of the shell, swinging a little.
        shellAt(c, L.rest[0] * 0.8, L.rest[1] * 0.82, -15 + 1.5 * Math.sin(t * 2.1 + L.i), L.foot);
        L.t = 1; L.down = false;
      } else {
        if (!L.down) { L.foot.s = P2.s; L.foot.x = P2.x; L.foot.y = floor; L.down = true; L.t = 1; }
        const off = Math.hypot(P2.s - L.foot.s, P2.x - L.foot.x);
        if (L.t >= 1 && off > STRIDE && moving[1 - L.group] === 0) {
          L.from.s = L.foot.s; L.from.x = L.foot.x;
          L.to.s = P2.s + vs * STEP_TIME * 0.8; L.to.x = P2.x + vx * STEP_TIME * 0.8;
          L.t = 0; moving[L.group]++;
        }
        if (L.t < 1) {
          L.t = Math.min(1, L.t + dt / STEP_TIME);
          const k = smooth(L.t);
          L.foot.s = lerp(L.from.s, L.to.s, k); L.foot.x = lerp(L.from.x, L.to.x, k);
          L.foot.y = floor + LIFT * Math.sin(Math.PI * L.t);
          if (L.t >= 1) fx.dust(spot(L.foot.s, L.foot.x, floor + 0.3, T), up, 2, PAL.white, 6, 0.5);
        } else L.foot.y = floor;
      }
      spot(P1.s, P1.x, P1.y, A1); spot(L.foot.s, L.foot.x, L.foot.y, C1);
      // The knee goes up, and out from the shell.
      onShell(L.hip[0], L.hip[1] * 1.6, L.hip[2] + 14, POLE).sub(A1);
      knee(A1, C1, THIGH, SHIN, POLE, B1);
      // If the foot cannot be reached, it is drawn where the leg ends.
      W.copy(C1).sub(B1); if (W.length() > SHIN) C1.copy(B1).addScaledVector(W.normalize(), SHIN);
      set(L.thigh, A1, T.copy(B1).sub(A1), POLE);
      set(L.shin, B1, T.copy(B1).sub(C1), POLE);
    }

    // --- The claws: from the shoulder to the pincer, the elbow out and up; the
    // hand along the claw to its tip, the jaw open as far as it is.
    for (const k of claws) {
      const e = c.claws.find((q) => q.side === k.side);
      const throwing = c.thrown.find((q) => q.side === k.side), lying = c.fallen.find((o) => o.claw === k.side);
      shellAt(c, CFG.CRAB_SHOULDER[0], k.side * CFG.CRAB_SHOULDER[1], CFG.CRAB_SHOULDER[2], P1);
      spot(P1.s, P1.x, P1.y, A1);
      const hot = e && e.flash > 0 ? 1 : 0;
      k.wear.hurt(!e || e.gone ? 1 : 1 - e.hp / e.maxHp);
      k.wear.heat(state.lit * (e && !e.gone && c.lines.some((L) => L.of === e) ? 1 : 0.2));
      k.mats.glow.color.setScalar(state.lit * (1 + 2 * hot + (e && c.lines.some((L) => L.of === e && L.state !== 'aim') ? 1.4 : 0)));
      if (e && !e.gone) {
        k.hang = 0;
        spot(e.pincer.s, e.pincer.x, e.pincer.y, C1); spot(e.tip.s, e.tip.x, e.tip.y, T2);
        const pole = onShell(CFG.CRAB_SHOULDER[0], k.side * (CFG.CRAB_SHOULDER[1] + 12), CFG.CRAB_SHOULDER[2] + 6, POLE).sub(A1);
        knee(A1, C1, ARM, ARM, pole, B1);
        // Out past what the arm can reach (a snap at its longest), the hand goes where it must.
        set(k.upper, A1, X.copy(B1).sub(A1), pole);
        set(k.fore, B1, X.copy(C1).sub(B1), pole);
        placeHand(k, C1, X.copy(T2).sub(C1), e.openK);
        k.upper.visible = k.fore.visible = k.hand.visible = k.jaw.visible = true;
        if (hot) fx.glow(C1, 9, PAL.white, 0.3);
        continue;
      }
      // Gone: the arm hangs from the shoulder, and sparks.
      k.hang = Math.min(1, k.hang + dt * 1.5);
      onShell(CFG.CRAB_SHOULDER[0] + 4 * (1 - k.hang), k.side * (CFG.CRAB_SHOULDER[1] + 4), CFG.CRAB_SHOULDER[2] - ARM * smooth(k.hang), B1);
      set(k.upper, A1, X.copy(B1).sub(A1), onShell(0, k.side * 50, 0, T).sub(Q));
      k.upper.visible = true;
      if (state.lit > 0.2 && Math.random() < dt * 8) fx.sparks(B1, null, 4, PAL.violet, 10, 0.12, 0.5);
      if (throwing) {
        // In the air, from where it came off to where it was marked, turning over.
        const u = clamp(1 - throwing.t / CFG.CRAB_THROW_TIME, 0, 1);
        const s = lerp(throwing.from.s, throwing.s, u), x = lerp(throwing.from.x, throwing.x, u);
        const y = lerp(throwing.from.y, floor + 4, u) + CFG.CRAB_THROW_HIGH * 4 * u * (1 - u);
        spot(s, x, y, C1);
        const spin = u * 7 + k.side;
        Y.set(Math.cos(spin), Math.sin(spin), 0.3).applyMatrix4(M2.extractRotation(HM)).normalize();
        Z.copy(RIGHT).multiplyScalar(k.side);
        lay(k, C1, Y, Z, 0.4);
      } else if (lying) {
        // Where it fell: along the block the rules made of it, on its side.
        const a = lying.along ? 1 : 0, ms = (lying.s0 + lying.s1) / 2, mx = (lying.x0 + lying.x1) / 2;
        spot(ms, mx, floor + 4.6, C1);
        spot(ms + a, mx + (1 - a), floor + 4.6, Y); Y.sub(C1).normalize();
        if (k.side < 0) Y.negate();
        lay(k, C1, Y, up, 0.8);
      } else k.fore.visible = k.hand.visible = k.jaw.visible = false;
    }

    // --- The cables: from the roof down to where they hold the shell, while
    // they hold it; drawn up out of the way while they do not.
    const held = c.ai === 'intro' ? (c.landed ? 0 : 1) : c.ai === 'cables' ? c.cables : c.ai === 'open' || c.ai === 'face' ? (c.ended ? 0 : 1) : 0;
    const lit = c.phase === 2 || c.ai === 'open' || c.ai === 'cables' ? (c.ended ? 0 : 1) : 0.25;
    cableGlow.uniforms.uTime.value = t;
    cableGlow.uniforms.uGain.value = state.lit * lit * (1 + 1.5 * gathering);
    cables.forEach((q, i) => {
      shellAt(c, q.at[0], q.at[1], q.at[2], P1);
      // Coming down onto it, it reaches as far as `held` says; let go, it is drawn up.
      const hold = end && show.t < (end.letgo[i] ?? 0) ? 1 : held;
      q.held = c.ai === 'cables' ? held : lerp(q.held, hold, ease(hold > q.held ? 8 : 1.2, dt));
      q.end.s = lerp(q.top.s, P1.s, q.held); q.end.x = lerp(q.top.x, P1.x, q.held); q.end.y = lerp(q.top.y - 4, P1.y, q.held);
      spot(q.top.s, q.top.x, q.top.y, A1); spot(q.end.s, q.end.x, q.end.y, C1);
      const len = A1.distanceTo(C1);
      for (const mesh of [q.body, q.glow]) {
        const r = mesh === q.body ? 1.9 : 2.0;
        mesh.matrix.identity().lookAt(C1, A1, AHEAD);
        // lookAt points -Z at A1; the cylinder runs along Y, so turn it onto that.
        mesh.matrix.multiply(M2.makeRotationX(-Math.PI / 2)).setPosition(C1).scale(T.set(r, len, r));
        mesh.matrixWorldNeedsUpdate = true;
        mesh.visible = len > 1;
      }
      cableGlow.uniforms.uLen.value = len;
    });

    // The mites: facing the mech, banking as they go round it.
    mites.forEach((g, i) => {
      const e = c.mites[i];
      g.visible = !!e;
      if (!e) return;
      spot(e.s, e.x, e.y, T);
      g.matrix.lookAt(T, mech, up).setPosition(T);
      g.matrix.multiply(M2.makeRotationZ(clamp(e.vx * 0.02, -0.6, 0.6))).scale(SV.setScalar(MITE));
      g.matrixWorldNeedsUpdate = true;
      fx.glow(T, e.flash > 0 ? 5 : 2.6, e.flash > 0 ? PAL.white : PAL.violet, e.flash > 0 ? 0.5 : 0.22);
    });

    // Done for: it smokes and throws sparks as it goes down.
    if (c.ended && dt > 0) {
      state.spark -= dt;
      if (state.spark <= 0) {
        state.spark = 0.08 + Math.random() * 0.2;
        onShell(some() * HF * 0.8, some() * HR * 0.8, HU * Math.random(), T);
        fx.sparks(T, null, 8, PAL.violet, 16, 0.14, 0.6);
      }
    }
  }

  // The hand at the wrist, its fingers along `dir`, its jaw's side towards
  // `side` (made square to it), the jaw opened `open` of the way.
  function handOn(k, wrist, dir, side, open, size = SCALE) {
    T2.copy(dir).normalize();
    O.copy(side).addScaledVector(T2, -side.dot(T2)).normalize();
    set(k.hand, wrist, T2, O, size);
    const a = 0.75 * open, g = size / SCALE;
    W.copy(wrist).addScaledVector(T2, HINGE[1] * g).addScaledVector(O, HINGE[0] * g);
    A1.copy(T2).multiplyScalar(Math.cos(a)).addScaledVector(O, Math.sin(a));
    B1.copy(O).multiplyScalar(Math.cos(a)).addScaledVector(T2, -Math.sin(a));
    set(k.jaw, W, A1, B1, size);
  }
  // On the arm, the jaw on top.
  function placeHand(k, wrist, dir, open) {
    POLE.copy(up).addScaledVector(dir, -up.dot(dir) / dir.lengthSq());
    if (POLE.lengthSq() < 1e-6) POLE.copy(RIGHT);
    handOn(k, wrist, dir, POLE, open);
  }
  // What is left of a claw, the arm's second length and the hand, laid along
  // `dir` about the middle `at`, its jaw's side towards `side` and gaping.
  // It is drawn a little larger than on the crab, to fill the block it is to
  // the rules.
  const BIG = 1.2;
  function lay(k, at, dir, side, open) {
    T2.copy(dir).normalize(); O.copy(side);
    T.copy(at).addScaledVector(T2, -13);
    C1.copy(T).addScaledVector(T2, ARM * BIG);
    set(k.fore, T, T2, O, SCALE * BIG);
    handOn(k, C1, T2, O, open, SCALE * BIG);
    k.fore.visible = k.hand.visible = k.jaw.visible = true;
  }

  // --- Its beams and marks --------------------------------------------------------
  const additive = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec3 vN, vV; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader,
  });
  // A beam: bright down its middle as seen, soft at its edges, with light running down it.
  const BEAM = `uniform vec3 uCol; uniform float uGain, uTime, uLen, uRun; varying vec3 vN, vV; varying vec2 vUv;
    void main() {
      float face = abs(dot(normalize(vN), normalize(vV)));
      float run = 1.0 + uRun * (pow(0.5 + 0.5 * sin(vUv.y * uLen * 0.12 - uTime * 30.0), 4.0) - 0.3);
      gl_FragColor = vec4(uCol * uGain * pow(face, 1.6) * run, 1.0);
    }`;
  const rod = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  const beamMesh = (col) => {
    const mesh = new THREE.Mesh(rod, additive({ uCol: { value: new THREE.Color(...col) }, uGain: { value: 1 }, uTime: { value: 0 }, uLen: { value: 1 }, uRun: { value: 0 } }, BEAM));
    mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4;
    root.add(mesh);
    return mesh;
  };
  // From a to b, r across.
  const BX = new THREE.Vector3(), BY = new THREE.Vector3(), BZ = new THREE.Vector3();
  function stretch(mesh, a, b, r) {
    BY.copy(b).sub(a);
    const len = BY.length();
    if (len < 0.01) { mesh.visible = false; return; }
    BY.divideScalar(len);
    BX.set(0, 1, 0).cross(BY); if (BX.lengthSq() < 1e-6) BX.set(1, 0, 0); BX.normalize();
    BZ.crossVectors(BX, BY);
    mesh.matrix.makeBasis(BX.multiplyScalar(r), BY.multiplyScalar(len), BZ.multiplyScalar(r)).setPosition(a);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.material.uniforms.uLen.value = len;
    mesh.visible = true;
  }
  const CLAW_LIGHT = [2.0, 0.7, 2.8], CLAW_HOT = [2.8, 2.4, 3.0], LENS_LIGHT = [1.9, 1.3, 3.0], LENS_HOT = [3.0, 2.8, 3.2];
  const lines = [0, 1].map(() => ({ glow: beamMesh(CLAW_LIGHT), core: beamMesh(CLAW_HOT) }));
  const great = { glow: beamMesh(LENS_LIGHT), core: beamMesh(LENS_HOT), aim: beamMesh(LENS_LIGHT) };
  // The scissors' height: a band of light round the wall.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(arena.radius + 1.5, arena.radius + 1.5, 1, 128, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  band.matrixAutoUpdate = false; band.frustumCulled = false; band.visible = false;
  root.add(band);
  // The snap's mark: a ball of light where the claw will shut.
  const mark = new THREE.Mesh(new THREE.SphereGeometry(CFG.CRAB_SNAP_RADIUS, 32, 16), additive({ uCol: { value: new THREE.Color(...CLAW_LIGHT) }, uGain: { value: 1 } }, `uniform vec3 uCol; uniform float uGain; varying vec3 vN, vV;
    void main() { float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(uCol * uGain * (0.06 + 0.7 * rim), 1.0); }`));
  mark.matrixAutoUpdate = false; mark.frustumCulled = false; mark.visible = false; mark.renderOrder = 4;
  root.add(mark);
  // Where a thrown claw comes down: a ring on the floor, and a disc that fills it.
  const flatMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const circles = [0, 1].map(() => {
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2), flatMat());
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), flatMat());
    for (const q of [rim, fill]) { q.matrixAutoUpdate = false; q.frustumCulled = false; q.visible = false; q.renderOrder = 3; root.add(q); }
    return { rim, fill };
  });
  const CM = new THREE.Matrix4(), CS = new THREE.Vector3(), PA = new THREE.Vector3(), PB = new THREE.Vector3();

  // c: the crab as the simulation has it; clock: seconds, for the blinking.
  function marks(c, dt, clock, fx) {
    const blink = Math.floor(clock * 20) % 2 ? 1 : 0.4;
    // The claws' lines and the scissors.
    const live = c.lines.filter((L) => L.len > 0.05);
    lines.forEach((m, i) => {
      const L = live[i];
      m.glow.visible = m.core.visible = false;
      if (!L) return;
      spot(L.s, L.x, L.y, PA); spot(L.s + L.ds * L.len, L.x + L.dx * L.len, L.y + L.dy * L.len, PB);
      const firing = L.state === 'fire', locked = L.state === 'lock';
      const R = L.kind === 'scissor' ? CFG.CRAB_SCISSOR_RADIUS : CFG.CRAB_LASER_RADIUS;
      const k = L.kind === 'laser' && firing ? Math.max(0, L.burn / CFG.CRAB_LASER_TIME) : 1;
      stretch(m.glow, PA, PB, firing ? R * (0.7 + 0.5 * k) : locked ? 0.22 : 0.1);
      const u = m.glow.material.uniforms;
      u.uGain.value = firing ? 0.6 + 0.6 * k : locked ? 1.3 * blink : 0.6;
      u.uTime.value = clock; u.uRun.value = firing ? 1 : 0;
      if (firing) {
        stretch(m.core, PA, PB, R * 0.35);
        m.core.material.uniforms.uGain.value = 0.7 + 0.6 * k;
        fx.glow(PB, R * 3, PAL.violet, 0.5 * k);
        if (dt > 0 && Math.random() < dt * 30) fx.sparks(PB, null, 3, PAL.violet, 18, 0.12, 0.35);
      } else fx.glow(PA, locked ? 2.2 : 1.2, PAL.violet, locked ? 0.4 * blink : 0.15);
    });
    const cut = c.cut;
    band.visible = !!cut;
    if (cut) {
      placeAt(arena.cs, arena.cx, cut.y, band.matrix);
      band.matrixWorldNeedsUpdate = true;
      band.material.color.setRGB(...CLAW_LIGHT).multiplyScalar(cut.locked ? (c.act === 'attack' ? 0.5 : 0.7 * blink) : 0.25);
    }
    // The snap's mark.
    const mk = c.mark;
    mark.visible = !!mk;
    if (mk) {
      placeAt(mk.s, mk.x, mk.y, mark.matrix);
      const k = clamp(1 - c.actT / CFG.CRAB_WINDUP.snap, 0, 1);
      mark.matrixWorldNeedsUpdate = true;
      mark.material.uniforms.uGain.value = mk.locked ? 1.4 * blink : 0.5 + 0.5 * k;
    }
    // Where the thrown claws come down.
    circles.forEach((q, i) => {
      const t = c.thrown[i];
      q.rim.visible = q.fill.visible = !!t;
      if (!t) return;
      const o = t.box, r = Math.hypot(o.s1 - o.s0, o.x1 - o.x0) / 2 + 2, k = clamp(1 - t.t / CFG.CRAB_THROW_TIME, 0, 1);
      placeAt(t.s, t.x, arena.floorY + 0.2, CM);
      q.rim.matrix.copy(CM).scale(CS.set(r, 1, r));
      q.fill.matrix.copy(CM).scale(CS.set(r * k, 1, r * k));
      q.rim.matrixWorldNeedsUpdate = q.fill.matrixWorldNeedsUpdate = true;
      q.rim.material.color.setRGB(...CLAW_LIGHT).multiplyScalar(blink);
      q.fill.material.color.setRGB(...CLAW_LIGHT).multiplyScalar(0.25);
    });
    // The great laser: the lens drawing light in, then the beam.
    const z = c.laser;
    great.glow.visible = great.core.visible = great.aim.visible = false;
    if (!z) return;
    spot(z.s, z.x, z.y, PA); spot(z.s + z.ds * z.len, z.x + z.dx * z.len, z.y + z.dy * z.len, PB);
    if (z.state === 'gather') {
      const k = z.k;
      fx.glow(lensAt, 6 + 16 * k * k, PAL.white, 0.25 + 0.6 * k);
      fx.glow(lensAt, 3 + 6 * k, PAL.violet, 0.6);
      if (dt > 0) {
        // Light drawn in to it from all round, quicker and quicker.
        const n = Math.random() < dt * (20 + 80 * k) ? 1 : 0;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2, r = 14 + Math.random() * 10;
          CS.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
          T.copy(lensAt).addScaledVector(CS, r);
          fx.spawn({ p: T, v: CS.multiplyScalar(-r / 0.45), size: 0.8 + Math.random(), grow: -1.2, color: Math.random() < 0.5 ? PAL.white : PAL.violet, gain: 0.8, life: 0.45, fade: 1 });
        }
      }
      // A faint line at what it means to burn, from the last second.
      if (z.t < 1.2) {
        stretch(great.aim, PA, PB, 0.25);
        great.aim.material.uniforms.uGain.value = 0.8 * (Math.floor(clock * 14) % 2 ? 1 : 0.35);
      }
      return;
    }
    const k = clamp(z.t / CFG.CRAB_BEAM_TIME, 0, 1), swell = Math.min(1, (1 - k) * 12);
    stretch(great.glow, PA, PB, CFG.CRAB_BEAM_RADIUS * (0.7 + 0.3 * swell));
    stretch(great.core, PA, PB, CFG.CRAB_BEAM_RADIUS * 0.4 * swell);
    for (const m of [great.glow, great.core]) { m.material.uniforms.uTime.value = clock; m.material.uniforms.uRun.value = 1; }
    great.glow.material.uniforms.uGain.value = 0.3 * (0.4 + 0.6 * Math.min(1, k * 4));
    great.core.material.uniforms.uGain.value = 0.75 * Math.min(1, k * 4);
    fx.glow(lensAt, 20, PAL.white, 0.5);
    fx.glow(PB, 22, PAL.violet, 0.45);
    if (dt > 0) for (let i = 0; i < 3; i++) fx.sparks(T.copy(PB).add(CS.set(some(), some(), some()).multiplyScalar(8)), null, 4, PAL.white, 40, 0.2, 0.6);
  }

  return { root, animate, marks, lensAt };
}
