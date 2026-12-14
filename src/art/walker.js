// walker.js — stage 3's giant, drawn: its hull, and the pieces of its four
// legs set between the points the simulation gives (src/walker.js works out
// where the feet and the knees are; this only puts metal between them). Its
// parts are modelled in Forma at a sixth of their size (assets/models/
// walker_*.glb, shaped by tools/walker_model.mjs).
//
// What is added here never changes where anything is hit: a little sway in the
// hull as the weight goes from foot to foot, the turret under its chin turning
// after the mech and dipping down the line of its beam, a list once a leg is gone, sparks
// from a leg that is nearly through, the end of one that is (the shin topples
// and blows up, the thigh hangs from its hip), the patches of shade under it,
// and the outline on the paving of where it is about to come down.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';

export const WALKER_MODELS = ['hull', 'turret', 'hip', 'thigh', 'shin', 'foot'].map((n) => `walker_${n}`);

const SCALE = 6;
const TOPPLE = 1.05;          // seconds a shot-off shin takes to go over before it blows up
const BARREL = 4.6;           // from the middle of the turret to its muzzle
const HANG = 2.45;            // how far round from straight up a thigh hangs with nothing on the end of it
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// models: what loadModels(WALKER_MODELS, PAINT) returned. spot(s, x, y, out)
// puts a point of the simulation into the scene; up is which way is up there.
export function buildWalker(models, { spot, up }) {
  const root = new THREE.Group();
  const m = (name) => models[`walker_${name}`];

  // Painted as the enemies are, with the mech's fine panelling laid on small,
  // so that it reads as something very large.
  const paint = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.62, roughness: 0.46 }), { scale: 0.85, bump: 1.0, tint: 1.0, rough: 0.6, wear: 0.7 });
  const bare = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.45 }), { scale: 1.6, bump: 0.8, tint: 0.8, rough: 0.5, wear: 0.3, bare: 0x4a4d55 });
  // A leg can come between the camera and the mech, and is seen through then.
  const faint = (mats) => { for (const k of Object.values(mats)) k.transparent = true; return mats; };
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
  const hull = piece(m('hull'), hullMats);
  const turretMats = { armor: hullMats.armor, frame: hullMats.frame, glow: lamps() }, turret = piece(m('turret'), turretMats), muzzle = new THREE.Vector3();
  const legs = [0, 1, 2, 3].map(() => {
    const mats = faint({ armor: paint(), frame: bare(), glow: lamps() });
    return {
      mats, hip: piece(m('hip'), mats), thigh: piece(m('thigh'), mats), shin: piece(m('shin'), mats), foot: piece(m('foot'), mats),
      toes: new THREE.Vector3(), out: new THREE.Vector3(),        // which way its claws point; which way the whole leg leans
      was: false, hang: 0, hangV: 0, blown: false, see: 1,
    };
  });

  // --- On the paving: shade under the hull and the feet, and where it will fall.
  const shade = (geo) => {
    const s = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
    s.matrixAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 1;
    root.add(s);
    return s;
  };
  // A patch that is darkest in the middle.
  const soft = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const patch = () => {
    const s = shade(soft);
    s.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(0.35, 1.0, length(vFlat));');
    };
    return s;
  };
  const under = patch();
  for (const leg of legs) leg.shade = patch();

  // The hull's outline from above: its block with the corners off.
  const [HF, HR] = CFG.WALKER_HULL, [cf, cr, , at] = CFG.WALKER_CUTS[0], reach = cf * at[0] + cr * at[1];
  const corner = (g) => { const f = HF + g, r = HR + g, d = reach + g * Math.hypot(cf, cr); return [[(d - cf * f) / cr, f], [r, (d - cr * r) / cf]]; };
  const outline = (g) => { const [a, b] = corner(g); return [a, b, [b[0], -b[1]], [a[0], -a[1]], [-a[0], -a[1]], [-b[0], -b[1]], [-b[0], b[1]], [-a[0], a[1]]].map(([x, y]) => new THREE.Vector2(x, y)); };
  const light = (geo, opacity) => {
    const s = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    s.matrixAutoUpdate = false; s.frustumCulled = false; s.visible = false; s.renderOrder = 3;
    root.add(s);
    return s;
  };
  const rimShape = new THREE.Shape(outline(0.9)); rimShape.holes.push(new THREE.Path(outline(0.1)));
  const rim = light(new THREE.ShapeGeometry(rimShape), 1), fill = light(new THREE.ShapeGeometry(new THREE.Shape(outline(0))), 1);

  // --- Placing things
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3();
  const H = new THREE.Vector3(), K = new THREE.Vector3(), A = new THREE.Vector3(), F = new THREE.Vector3(), AHEAD = new THREE.Vector3(), RIGHT = new THREE.Vector3(), BEND = new THREE.Vector3(), E = new THREE.Vector3();
  const HM = new THREE.Matrix4(), M2 = new THREE.Matrix4(), eul = new THREE.Euler();
  // A piece at `from` with its length along `y` and its outer side towards
  // `out` (made square to y).
  function set(g, from, y, out, size = SCALE) {
    Y.copy(y).normalize();
    Z.copy(out).addScaledVector(Y, -out.dot(Y));
    if (Z.lengthSq() < 1e-8) Z.set(Y.y, -Y.x, 0);
    Z.normalize().negate();
    X.crossVectors(Y, Z);
    g.matrix.makeBasis(X, Y, Z).setPosition(from);
    g.matrix.scale(T.set(size, size, size));
    g.matrixWorldNeedsUpdate = true;
  }
  function flat(g, where, ahead, lift, sx, sz) {
    Z.copy(ahead).negate(); X.crossVectors(up, Z).normalize();
    g.matrix.makeBasis(X, up, Z).setPosition(T.copy(where).addScaledVector(up, lift));
    g.matrix.scale(T.set(sx, 1, sz));
    g.matrixWorldNeedsUpdate = true;
  }

  const state = { pitch: 0, roll: 0, t: 0, eyes: 1, dip: 1.1 };
  const some = () => Math.random() * 2 - 1;
  const eye = new THREE.Vector3();

  // How near two straight lines come to each other, a..b and c..d.
  const D1 = new THREE.Vector3(), D2 = new THREE.Vector3(), R = new THREE.Vector3();
  function apart(a, b, c, d) {
    D1.copy(b).sub(a); D2.copy(d).sub(c); R.copy(a).sub(c);
    const aa = D1.lengthSq() || 1e-6, ee = D2.lengthSq() || 1e-6, f = D2.dot(R), cc = D1.dot(R), bb = D1.dot(D2), den = aa * ee - bb * bb;
    let i = den > 1e-6 ? clamp((bb * f - cc * ee) / den, 0, 1) : 0;
    const j = clamp((bb * i + f) / ee, 0, 1);
    i = clamp((bb * j - cc) / aa, 0, 1);
    return R.addScaledVector(D1, i).addScaledVector(D2, -j).length();
  }

  // w: the walker as the simulation has it. floorY: the paving. fx: where its
  // sparks go (fx.js). from, mech: where the camera and the mech are, if there
  // are any. beam: its sweep, while there is one.
  function animate(w, dt, floorY, fx, from = null, mech = null, beam = null) {
    state.t += dt;
    const t = state.t, h = w.hull;
    spot(w.s, w.x, w.y, Q); spot(w.s + h.hs, w.x + h.hx, w.y, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();

    // Its weight is on the feet that are down, so it leans away from one that
    // is up, and towards a corner that has nothing under it.
    let roll = 0, pitch = 0;
    for (const e of w.parts) {
      const off = e.gone ? (w.ai === 'totter' ? 0.1 : 0.04) : e.swing >= 0 ? -0.014 * Math.sin(Math.PI * e.swing) : 0;
      roll += off * e.side; pitch += off * 0.7 * e.end;
    }
    const falling = w.ai === 'fall' || w.ai === 'down';
    if (falling) roll = pitch = 0;
    state.roll = lerp(state.roll, roll, ease(falling ? 5 : 3, dt)); state.pitch = lerp(state.pitch, pitch, ease(falling ? 5 : 3, dt));
    const shake = w.ai === 'totter' ? 0.012 : w.ai === 'stagger' ? 0.006 * clamp(w.aiT / CFG.WALKER_STAGGER, 0, 1) : 0;
    HM.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).setPosition(Q);
    HM.multiply(M2.makeRotationFromEuler(eul.set(-state.pitch + shake * Math.sin(t * 47), 0, -state.roll + shake * Math.sin(t * 39 + 1))));
    hull.matrix.copy(HM).scale(T.set(SCALE, SCALE, SCALE));
    hull.matrixWorldNeedsUpdate = true;

    // Its eyes burn steady; they stutter as it goes, and go out when it is down.
    const dying = w.ai === 'totter' || w.ai === 'fall';
    state.eyes = lerp(state.eyes, w.ai === 'down' || w.hp <= 0 ? 0.04 : 1, ease(2.5, dt));
    const lit = state.eyes * (dying ? (Math.sin(t * 31) + Math.sin(t * 53) > -0.2 ? 1 : 0.15) : 1);
    // Everything on it burns up as the pulse gathers.
    const pulse = w.act === 'windup' && w.attack === 'pulse' ? w.charge : 0;
    hullMats.glow.color.setScalar(lit * (1 + 2.6 * pulse * (0.75 + 0.25 * Math.sin(t * (12 + 40 * pulse)))));
    if (lit > 0.1) fx.glow(eye.set(0, -0.5, -17).applyMatrix4(HM), 5.5, PAL.ember, 0.4 * lit);

    // The turret: round after the mech, down at the paving ahead; along its
    // beam while there is one; hanging, when it is done for.
    const aim = beam && beam.sweep ? beam : null;
    const dip = aim ? Math.atan2(aim.ds * aim.hs + aim.dx * aim.hx, -aim.dy) : dying || w.ai === 'down' || w.hp <= 0 ? 0.3 : 1.15;        // up from straight down
    state.dip = lerp(state.dip, dip, ease(aim && aim.state === 'fire' ? 60 : 5, dt));
    T.set(CFG.WALKER_CHIN[1], CFG.WALKER_CHIN[2], -CFG.WALKER_CHIN[0]).applyMatrix4(HM); E.copy(T);
    spot(w.s, w.x, w.y, Z); spot(w.s + w.look.s, w.x + w.look.x, w.y, BEND); BEND.sub(Z).normalize();        // the way it is turned, flat
    X.crossVectors(BEND, up).normalize();
    Z.copy(BEND).multiplyScalar(-Math.sin(state.dip)).addScaledVector(up, Math.cos(state.dip));              // its back
    Y.crossVectors(Z, X);
    turret.matrix.makeBasis(X, Y, Z).setPosition(E).scale(T.set(SCALE, SCALE, SCALE));
    turret.matrixWorldNeedsUpdate = true;
    muzzle.copy(E).addScaledVector(Z, -BARREL);
    turretMats.glow.color.setScalar(lit * (aim ? 2.5 : w.act === 'windup' && w.attack === 'sweep' ? 1 + 1.5 * w.charge : 0.6));

    // The hull's shade gathers as it comes down.
    const high = clamp((w.y - CFG.WALKER_HULL[2] - floorY) / CFG.WALKER_STANDS, 0, 1);
    spot(w.s, w.x, floorY, F);
    flat(under, F, AHEAD, 0.14, HR * (1.15 + 0.25 * high), HF * (1.1 + 0.2 * high));
    under.material.opacity = 0.85 - 0.35 * high;
    // Where it will land, until it has.
    rim.visible = fill.visible = dying;
    if (dying) {
      const beat = 0.6 + 0.4 * Math.sin(t * 24);
      flat(rim, F, AHEAD, 0.22, 1, 1); flat(fill, F, AHEAD, 0.2, 1, 1);
      rim.material.color.setRGB(2.6, 0.4, 0.15).multiplyScalar(0.5 + 0.5 * beat);
      fill.material.color.setRGB(0.22, 0.025, 0.014).multiplyScalar(0.5 + 0.5 * beat);
    }

    w.parts.forEach((e, i) => {
      const leg = legs[i];
      if (leg.was && !e.gone) { leg.was = leg.blown = false; leg.toes.set(0, 0, 0); }      // a new fight
      if (!e.gone) {
        spot(e.hip.s, e.hip.x, e.hip.y, H); spot(e.knee.s, e.knee.x, e.knee.y, K); spot(e.ankle.s, e.ankle.x, e.ankle.y, A); spot(e.foot.s, e.foot.x, e.foot.y, F);
      } else {
        // The simulation has let go of it: its hip still goes with the hull.
        H.set(e.side * CFG.WALKER_HIP[1], CFG.WALKER_HIP[2], -e.end * CFG.WALKER_HIP[0]).applyMatrix4(HM);
        spot(e.knee.s, e.knee.x, e.knee.y, K); spot(e.ankle.s, e.ankle.x, e.ankle.y, A); spot(e.foot.s, e.foot.x, e.foot.y, F);
      }
      // Which way the leg goes out from the hull, on the flat.
      if (!leg.was) {
        leg.out.copy(F).sub(H); leg.out.addScaledVector(up, -leg.out.dot(up));
        if (leg.out.lengthSq() < 1e-4) leg.out.copy(RIGHT).multiplyScalar(e.side);
        leg.out.normalize();
        // The claws keep to where they were planted, and turn while in the air.
        if (leg.toes.lengthSq() < 0.5) leg.toes.copy(leg.out);
        else if (e.swing >= 0) leg.toes.lerp(leg.out, ease(6, dt)).normalize();
      }
      const standing = !e.gone || e.goneT < TOPPLE;
      leg.shin.visible = leg.foot.visible = leg.shade.visible = standing;

      if (!e.gone) {
        BEND.copy(A).sub(H); const n = BEND.lengthSq() || 1;
        E.copy(K).sub(H); E.addScaledVector(BEND, -E.dot(BEND) / n);          // out from the line of the leg to its knee
        set(leg.thigh, H, Y.copy(K).sub(H), E);
        set(leg.shin, K, Y.copy(K).sub(A), E);
        // The foot: in the air its claws hang.
        const droop = e.swing >= 0 ? 0.42 * Math.sin(Math.PI * Math.min(1, e.swing * 1.12)) : 0;
        Q.copy(up).addScaledVector(leg.toes, droop).normalize();
        set(leg.foot, T.copy(A).addScaledVector(Q, -CFG.WALKER_ANKLE).clone(), Q, leg.toes);
        const up01 = clamp((e.foot.y - floorY) / CFG.WALKER_LIFT, 0, 1);
        spot(e.foot.s, e.foot.x, floorY, F);
        flat(leg.shade, F, leg.toes, 0.12, 7 + 2 * up01, 9 + 2 * up01);
        leg.shade.material.opacity = 0.8 - 0.4 * up01;
      } else {
        if (!leg.was) {
          // It has just gone: the knee bursts.
          leg.was = true; leg.blown = false; leg.hangV = 2.5;
          leg.hang = Math.acos(clamp(E.copy(K).sub(H).normalize().dot(up), -1, 1));
          fx.explosion(K, null, 4, PAL.ember);
        }
        if (standing) {
          // The shin goes over outwards, about the foot.
          const a = 1.05 * Math.pow(e.goneT / TOPPLE, 2.1), c = Math.cos(a), n = Math.sin(a);
          Y.copy(K).sub(A);
          const along = Y.dot(up), across = Y.dot(leg.out);
          Q.copy(up).multiplyScalar(along * c - across * n).addScaledVector(leg.out, along * n + across * c);
          Z.copy(leg.out).multiplyScalar(c).addScaledVector(up, -n);
          E.copy(Z);
          const top = K.clone().copy(A).add(Q);
          set(leg.shin, top, Q.clone(), E);
          Q.copy(up).multiplyScalar(Math.cos(a * 0.35)).addScaledVector(leg.out, Math.sin(a * 0.35));
          set(leg.foot, F.clone(), Q.clone(), leg.toes);
          if (dt > 0 && Math.random() < dt * 30) fx.sparks(top, null, 5, PAL.ember, 20, 0.22, 0.5);
        } else if (!leg.blown) {
          leg.blown = true;
          Y.copy(K).sub(A);
          const a = 1.05, c = Math.cos(a), n = Math.sin(a), along = Y.dot(up), across = Y.dot(leg.out);
          Q.copy(up).multiplyScalar(along * c - across * n).addScaledVector(leg.out, along * n + across * c);
          for (const k of [0.05, 0.4, 0.75]) fx.explosion(T.copy(A).addScaledVector(Q, k).clone(), null, 2.8 + 1.6 * k, k > 0.5 ? PAL.emberHot : PAL.ember);
          fx.ring(F, null, 22, PAL.ember, 0.6, 1.1);
        }
        // The thigh swings down and hangs, as far as the paving lets it.
        const low = Math.acos(clamp((floorY + 2.6 - (w.y + CFG.WALKER_HIP[2])) / CFG.WALKER_THIGH, -1, 1));
        const rest = Math.min(HANG, low);
        for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) {
          const q = Math.min(left, 0.016);
          leg.hangV += (-16 * (leg.hang - rest) - 2.2 * leg.hangV) * q;
          leg.hang += leg.hangV * q;
          if (leg.hang > low) { leg.hang = low; leg.hangV *= -0.2; }
        }
        Q.copy(up).multiplyScalar(Math.cos(leg.hang)).addScaledVector(leg.out, Math.sin(leg.hang));
        Z.copy(leg.out).multiplyScalar(Math.cos(leg.hang)).addScaledVector(up, -Math.sin(leg.hang)); E.copy(Z);
        set(leg.thigh, H, Q.clone(), E);
        // Its torn end glows and spits, less and less.
        const hot = Math.exp(-e.goneT * 0.25);
        T.copy(H).addScaledVector(Q, CFG.WALKER_THIGH + 1);
        const end = T.clone();
        fx.glow(end, 2.2 + 2 * hot, PAL.ember, 0.15 + 0.5 * hot);
        if (dt > 0 && Math.random() < dt * (2 + 10 * hot)) fx.sparks(end, null, 4, PAL.ember, 14, 0.18, 0.5);
      }
      set(leg.hip, H, up, leg.out);

      // In the way of seeing the mech, it fades.
      const [thick, thin, sole] = CFG.WALKER_LIMB;
      const hides = !!from && !e.gone && (apart(from, mech, H, K) < thick + 0.7 || apart(from, mech, K, A) < thin + 0.7 || apart(from, mech, A, F) < sole);
      leg.see = lerp(leg.see, hides ? 0.22 : 1, ease(12, dt));
      for (const k of [leg.mats.armor, leg.mats.frame, leg.mats.glow]) k.opacity = leg.see > 0.99 ? 1 : leg.see;

      // Hit, it flashes. Nearly through, it spits sparks and its lamps fail.
      const left = e.gone ? 0 : e.hp / e.maxHp;
      leg.mats.armor.emissive.setRGB(0.06, 0.04, 0.028).multiplyScalar(e.flash > 0 ? 1 : 0);
      const fails = left < 0.3 && Math.sin(t * 23 + i * 2) + Math.sin(t * 41 + i) > 0.5;
      leg.mats.glow.color.setScalar(e.gone ? 0.04 : (fails ? 0.25 : 1) * (falling ? state.eyes : 1));
      if (!e.gone && left < 0.6 && dt > 0 && Math.random() < dt * (0.65 - left) * 14) {
        const on = Math.random();
        T.copy(A).lerp(K, 0.25 + 0.75 * on);
        T.addScaledVector(RIGHT, 2.2 * some()).addScaledVector(AHEAD, 2.2 * some());
        fx.sparks(T, null, 4, PAL.emberHot, 16, 0.16, 0.45);
        if (left < 0.35) fx.flash(T, null, 2.4, PAL.ember, 0.4, 0.7);
      }
    });
  }

  // muzzle: where the end of the turret's barrel is, as it was last drawn.
  return { root, animate, muzzle };
}
