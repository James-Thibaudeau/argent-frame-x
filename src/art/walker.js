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
// and the outline on the paving of where it is about to come down. Once it is
// down (src/fallen.js): the plates of its back torn open round the core, which
// snap shut as that draws down, its eye in place of the turret, and the fires
// it burns with when it is done for.
//
// In a scene (scene.js), what its fx asks: `stomp`, which of its legs (an
// index into w.legs) is drawn lifted as the scene begins and coming down to
// where the simulation has it planted, with the dust and the ring of a
// footfall (walker-meet). A leg is not drawn faint in a scene.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { dress } from './surface.js';
import { wearModel, weatherAll } from './wear.js';
import { inFootprint } from '../body.js';
import { kneeOf } from '../walker.js';

export const WALKER_MODELS = ['hull', 'turret', 'hip', 'thigh', 'shin', 'foot', 'core', 'socket', 'petal'].map((n) => `walker_${n}`);

const SCALE = 6;
const TOPPLE = 1.05;          // seconds a shot-off shin takes to go over before it blows up
const BARREL = 4.6;           // from the middle of the turret to its muzzle
const HANG = 2.45;            // how far round from straight up a thigh hangs with nothing on the end of it
const PETALS = 8;             // torn plates round the core
const STOMP = [0.7, 0.42, 9]; // a foot drawn coming down in a scene: seconds it hangs, seconds it falls, how high it is
// Where each piece turns, and where the hull lets its heat out (the slats at its
// back, the emitter on it, the mouths of its guns and racks), for wear.js:
// [right, up, back, how far, how far along], in the model's own measure. The
// hull's first four are its hips: 2 for the right, and 1 more for the front.
const at = (...p) => p.map((v) => v / SCALE);
const [HIP_F, HIP_R, HIP_U] = CFG.WALKER_HIP;
const WORN = {
  hull: {
    joints: [0, 1, 2, 3].map((i) => at((i & 2 ? 1 : -1) * HIP_R, HIP_U, (i & 1 ? -1 : 1) * HIP_F, 5)),
    vents: [at(0, -0.5, 16, 4.6, 3.4), at(0, 7, 2, 6.4), ...[-1, 1].flatMap((s) => [at(s * 12.4, -0.5, 0, 3.8), at(s * 8.1, 6.5, 5, 3.6)])],
  },
  turret: { joints: [at(0, 0, 0, 2.2)], vents: [at(0, 0, -4.6, 2)] },
  hip: { joints: [at(0, 0, 0, 3.4)] },
  thigh: { joints: [at(0, 0, 0, 3.2), at(0, CFG.WALKER_THIGH, 0, 3.4)] },
  shin: { joints: [at(0, 0, 0, 2.8), at(0, -CFG.WALKER_SHIN, 0, 2.6)] },
  foot: { joints: [at(0, CFG.WALKER_ANKLE, 0, 2.4)] },
};
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// models: what loadModels(WALKER_MODELS, PAINT) returned. spot(s, x, y, out)
// puts a point of the simulation into the scene; up is which way is up there.
export function buildWalker(models, { spot, up }) {
  const root = new THREE.Group();
  const m = (name) => wearModel(models[`walker_${name}`], WORN[name]);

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
  const PAINTED = { edge: 0.055, lumps: 4.5, dirt: 0.6, chips: 0.8 };
  const hullWear = weatherAll(hullMats, PAINTED);
  const hull = piece(m('hull'), hullMats);
  const turretMats = { armor: hullMats.armor, frame: hullMats.frame, glow: lamps() }, turret = piece(m('turret'), turretMats), muzzle = new THREE.Vector3();
  const legs = [0, 1, 2, 3].map(() => {
    const mats = faint({ armor: paint(), frame: bare(), glow: lamps() });
    return {
      mats, wear: weatherAll(mats, PAINTED), hip: piece(m('hip'), mats), thigh: piece(m('thigh'), mats), shin: piece(m('shin'), mats), foot: piece(m('foot'), mats),
      toes: new THREE.Vector3(), out: new THREE.Vector3(),        // which way its claws point; which way the whole leg leans
      was: false, hang: 0, hangV: 0, blown: false, see: 1,
    };
  });

  // The core in its socket, and the plates round it: each leans and is torn its own way.
  const coreMats = { armor: hullMats.armor, frame: bare(), glow: lamps() }, core = piece(m('core'), coreMats);
  const wellMats = { armor: hullMats.armor, frame: hullMats.frame, glow: lamps() }, socket = piece(m('socket'), wellMats);
  const petals = Array.from({ length: PETALS }, (_, i) => ({ g: piece(m('petal'), wellMats), a: (i + 0.28 * Math.sin(i * 5.1)) / PETALS * Math.PI * 2, lean: 0.62 + 0.3 * Math.sin(i * 3.7), size: 1 + 0.22 * Math.sin(i * 2.3 + 1) }));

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

  const state = { pitch: 0, roll: 0, t: 0, eyes: 1, dip: 1.1, heat: 0 };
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

  // A foot drawn coming down in a scene, as it was a moment before the scene's:
  // how long since it began, and where its foot, ankle and knee are drawn.
  const stomp = { t: -1, of: null, foot: { s: 0, x: 0, y: 0 }, ankle: { s: 0, x: 0, y: 0 }, knee: { s: 0, x: 0, y: 0 } };
  const DUST = new THREE.Color(0.32, 0.31, 0.33);
  // ...and the low ring that runs out over the paving from it, as a footfall's does.
  const front = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { uGain: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vUp; void main() { vUp = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGain; varying float vUp; void main() { gl_FragColor = vec4(vec3(2.4, 0.6, 0.16) * uGain * (0.15 + 0.85 * pow(1.0 - vUp, 3.0)), 1.0); }',
  }));
  front.matrixAutoUpdate = false; front.frustumCulled = false; front.visible = false; front.renderOrder = 3;
  root.add(front);

  // w: the walker as the simulation has it. floorY: the paving. fx: where its
  // sparks go (fx.js). from, mech: where the camera and the mech are, if there
  // are any. beam: its sweep, while there is one. show: the scene that is up, or null.
  function animate(w, dt, floorY, fx, from = null, mech = null, beam = null, show = null) {
    state.t += dt;
    const down = show && show.fx.stomp !== undefined ? w.legs[show.fx.stomp] : null;
    const was = stomp.t;
    front.visible = false;
    stomp.t = down && !down.gone && down.swing < 0 && !down.at ? (stomp.of === show ? Math.max(0, stomp.t) : 0) + dt : -1;
    stomp.of = show;
    const t = state.t, h = w.hull;
    spot(w.s, w.x, w.y, Q); spot(w.s + h.hs, w.x + h.hx, w.y, AHEAD); AHEAD.sub(Q).normalize();
    RIGHT.crossVectors(AHEAD, up).normalize();

    // Its weight is on the feet that are down, so it leans away from one that
    // is up, and towards a corner that has nothing under it.
    let roll = 0, pitch = 0;
    for (const e of w.legs) {
      const off = e.gone ? (w.ai === 'totter' ? 0.1 : 0.04) : e.swing >= 0 ? -0.014 * Math.sin(Math.PI * e.swing) : 0;
      roll += off * e.side; pitch += off * 0.7 * e.end;
    }
    const dead = w.ai === 'dead', lies = w.ai === 'down' || dead, falling = w.ai === 'fall' || lies;
    if (falling) roll = pitch = 0;
    state.roll = lerp(state.roll, roll, ease(falling ? 5 : 3, dt)); state.pitch = lerp(state.pitch, pitch, ease(falling ? 5 : 3, dt));
    // Lying there it heaves as it drags itself round.
    const shake = w.ai === 'totter' ? 0.012 : w.ai === 'stagger' ? 0.006 * clamp(w.aiT / CFG.WALKER_STAGGER, 0, 1) : w.ai === 'down' ? 0.012 * Math.abs(w.spin) : 0;
    HM.makeBasis(RIGHT, up, Z.copy(AHEAD).negate()).setPosition(Q);
    HM.multiply(M2.makeRotationFromEuler(eul.set(-state.pitch + shake * Math.sin(t * 47), 0, -state.roll + shake * Math.sin(t * 39 + 1))));
    hull.matrix.copy(HM).scale(T.set(SCALE, SCALE, SCALE));
    hull.matrixWorldNeedsUpdate = true;

    // Its eyes burn steady; they stutter as it falls, fail as it hits the
    // paving, and light again as it starts once more. They go out for good when
    // its core does.
    const dying = w.ai === 'totter' || w.ai === 'fall';
    state.eyes = lerp(state.eyes, dead || w.hp <= 0 || (lies && w.aiT > 0.5) ? 0.04 : 1, ease(dead ? 6 : 3.5, dt));
    const lit = state.eyes * (dying ? (Math.sin(t * 31) + Math.sin(t * 53) > -0.2 ? 1 : 0.15) : 1);
    // Everything on it burns up as the pulse gathers.
    const pulse = w.act === 'windup' && w.attack === 'pulse' ? w.charge : 0;
    hullWear.hurt(dead ? 1 : w.core ? 0.25 + 0.55 * (1 - w.core.hp / w.core.maxHp) : 0);
    hullWear.heat(lit * (0.35 + pulse));
    hullMats.glow.color.setScalar(lit * (1 + 2.6 * pulse * (0.75 + 0.25 * Math.sin(t * (12 + 40 * pulse)))));
    // Down, its eye is what the sweep comes from, and it swells as that comes.
    const stare = lies && (w.attack === 'sweep' ? (beam && beam.state === 'fire' ? 1.2 : w.charge) : 0);
    eye.set(CFG.WALKER_EYE[1], CFG.WALKER_EYE[2], -CFG.WALKER_EYE[0] - 0.4).applyMatrix4(HM);
    if (lit > 0.1) fx.glow(eye, 5.5 + 1.5 * stare, PAL.ember, (0.4 + 0.3 * stare) * lit);

    // The turret: round after the mech, down at the paving ahead; along its
    // beam while there is one; hanging, when it is done for.
    const aim = beam && beam.sweep ? beam : null;
    const dip = aim && !lies ? Math.atan2(aim.ds * aim.hs + aim.dx * aim.hx, -aim.dy) : falling || dying ? 0.3 : 1.15;        // up from straight down
    state.dip = lerp(state.dip, dip, ease(aim && aim.state === 'fire' ? 60 : 5, dt));
    T.set(CFG.WALKER_CHIN[1], CFG.WALKER_CHIN[2], -CFG.WALKER_CHIN[0]).applyMatrix4(HM); E.copy(T);
    spot(w.s, w.x, w.y, Z); spot(w.s + w.look.s, w.x + w.look.x, w.y, BEND); BEND.sub(Z).normalize();        // the way it is turned, flat
    X.crossVectors(BEND, up).normalize();
    Z.copy(BEND).multiplyScalar(-Math.sin(state.dip)).addScaledVector(up, Math.cos(state.dip));              // its back
    Y.crossVectors(Z, X);
    turret.matrix.makeBasis(X, Y, Z).setPosition(E).scale(T.set(SCALE, SCALE, SCALE));
    turret.matrixWorldNeedsUpdate = true;
    turret.visible = !lies;            // it is under the hull
    if (lies) muzzle.copy(eye); else muzzle.copy(E).addScaledVector(Z, -BARREL);
    turretMats.glow.color.setScalar(lit * (aim ? 2.5 : w.act === 'windup' && w.attack === 'sweep' ? 1 + 1.5 * w.charge : 0.6));

    // Its missiles about to leave: the racks on its back light up, faster and faster.
    if (w.salvo && w.salvo.k > 0 && w.salvo.k < 1) {
      const k = w.salvo.k, beat = 0.55 + 0.45 * Math.sin(t * (14 + 34 * k));
      for (const [f, r, u] of CFG.WALKER_RACKS) for (const side of [1, -1]) fx.glow(T.set(r * side, u + 0.6, -f).applyMatrix4(HM), 3.5 + 5.5 * k * beat, PAL.emberHot, 0.45 + 0.55 * k * beat);
    }

    animateCore(w, dt, t, fx, dead, lit, pulse);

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

    w.legs.forEach((e, i) => {
      const leg = legs[i];
      if (leg.was && !e.gone) { leg.was = leg.blown = false; leg.toes.set(0, 0, 0); }      // a new fight
      let swing = e.swing, footY = e.foot.y;
      if (!e.gone) {
        spot(e.hip.s, e.hip.x, e.hip.y, H); spot(e.knee.s, e.knee.x, e.knee.y, K); spot(e.ankle.s, e.ankle.x, e.ankle.y, A); spot(e.foot.s, e.foot.x, e.foot.y, F);
        if (e === down && stomp.t >= 0) {
          // Hanging, then down: a little back along the way it walks, and up.
          const k = clamp((stomp.t - STOMP[0]) / STOMP[1], 0, 1), up01 = 1 - k * k, back = 3 * up01;
          const q = stomp.foot;
          q.s = e.foot.s - w.hull.hs * back; q.x = e.foot.x - w.hull.hx * back; q.y = e.foot.y + STOMP[2] * up01;
          stomp.ankle.s = q.s; stomp.ankle.x = q.x; stomp.ankle.y = q.y + CFG.WALKER_ANKLE;
          kneeOf(e.hip, stomp.ankle, stomp.knee);
          spot(stomp.knee.s, stomp.knee.x, stomp.knee.y, K); spot(stomp.ankle.s, stomp.ankle.x, stomp.ankle.y, A); spot(q.s, q.x, q.y, F);
          swing = up01 > 0 ? 1 - 0.5 * up01 : -1; footY = q.y;
          // It lands like the weight it is.
          if (k >= 1 && was >= 0 && was < STOMP[0] + STOMP[1] && dt > 0) {
            spot(e.foot.s, e.foot.x, e.foot.y + 0.4, T);
            fx.dust(T, up, 30, DUST, 30, 2.2); fx.dust(T, up, 22, DUST, 60, 1.6);
            fx.ring(T, null, 10, DUST, 0.5, 0.9);
          }
          // The ring, for a second and a half after.
          const ran = (stomp.t - STOMP[0] - STOMP[1]) / 1.5;
          front.visible = ran > 0 && ran < 1;
          if (front.visible) {
            spot(e.foot.s, e.foot.x, floorY, T);
            const r = 6 + 50 * Math.sqrt(ran), h = 2.2 * (1 - 0.4 * ran);
            front.matrix.makeBasis(RIGHT, up, AHEAD).setPosition(T).scale(Q.set(r, h, r));
            front.matrixWorldNeedsUpdate = true;
            front.material.uniforms.uGain.value = 0.9 * (1 - ran) * (1 - ran);
          }
        }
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
      const standing = !e.gone || (e.goneT < TOPPLE && !(leg.was && leg.blown));
      leg.shin.visible = leg.foot.visible = leg.shade.visible = standing;

      if (!e.gone) {
        BEND.copy(A).sub(H); const n = BEND.lengthSq() || 1;
        E.copy(K).sub(H); E.addScaledVector(BEND, -E.dot(BEND) / n);          // out from the line of the leg to its knee
        set(leg.thigh, H, Y.copy(K).sub(H), E);
        set(leg.shin, K, Y.copy(K).sub(A), E);
        if (e.at) {
          // An arm: its foot is where the rules have it, hanging or stretched
          // out along the shin, when the claws stand up from it.
          const flatOut = clamp(e.bend, 0, 1);
          Q.copy(A).sub(F).normalize();
          if (e.mode !== 'rest' && e.mode !== 'stuck') leg.toes.lerp(BEND.copy(leg.out), ease(8, dt)).normalize();
          set(leg.foot, F.clone(), Q.clone(), T.copy(leg.toes).multiplyScalar(1 - flatOut).addScaledVector(up, flatOut).clone());
        } else {
          // The foot: in the air its claws hang.
          const droop = swing >= 0 ? 0.42 * Math.sin(Math.PI * Math.min(1, swing * 1.12)) : 0;
          Q.copy(up).addScaledVector(leg.toes, droop).normalize();
          set(leg.foot, T.copy(A).addScaledVector(Q, -CFG.WALKER_ANKLE).clone(), Q, leg.toes);
        }
        // Over its own back the shade is on that.
        const on = lies && inFootprint(h, e.foot, -1) ? h.y + h.half[2] : floorY, up01 = clamp((footY - on) / CFG.WALKER_LIFT, 0, 1);
        spot(e.foot.s, e.foot.x, on, F);
        flat(leg.shade, F, leg.toes, 0.12, 7 + 2 * up01, 9 + 2 * up01);
        leg.shade.material.opacity = (0.8 - 0.4 * up01) * clamp(1.6 - (footY - on) / 30, 0, 1);
      } else {
        if (!leg.was) {
          // It has just gone: the knee bursts.
          leg.was = true; leg.blown = e.foot.y > floorY + 3 && lies; leg.hangV = 2.5;
          // One that was up in the air has nothing to topple about: it goes there and then.
          if (leg.blown) for (const k of [0.15, 0.5, 0.85]) fx.explosion(T.copy(A).lerp(K, k).clone(), null, 3.2, k > 0.5 ? PAL.emberHot : PAL.ember);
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
      const hides = !show && !!from && !e.gone && (apart(from, mech, H, K) < thick + 0.7 || apart(from, mech, K, A) < thin + 0.7 || apart(from, mech, A, F) < sole);
      leg.see = lerp(leg.see, hides ? 0.22 : 1, ease(12, dt));
      for (const k of [leg.mats.armor, leg.mats.frame, leg.mats.glow]) k.opacity = leg.see > 0.99 ? 1 : leg.see;

      // Hit, it flashes. Nearly through, it spits sparks and its lamps fail.
      const left = e.gone ? 0 : e.hp / e.maxHp;
      leg.wear.hurt(e.gone ? 1 : 0.75 * (1 - left));
      hullWear.lost((e.side > 0 ? 2 : 0) + (e.end > 0 ? 1 : 0), e.gone ? 1 : 0);
      leg.mats.armor.emissive.setRGB(0.06, 0.04, 0.028).multiplyScalar(e.flash > 0 ? 1 : 0);
      const fails = left < 0.3 && Math.sin(t * 23 + i * 2) + Math.sin(t * 41 + i) > 0.5;
      // An arm about to strike burns, and beats once it has made up its mind.
      const strikes = w.arm === e && w.mark ? (w.mark.locked && Math.floor(t * 18) % 2 ? 4 : 2.2) : 1;
      leg.mats.glow.color.setScalar(e.gone ? 0.04 : (fails ? 0.25 : 1) * (falling ? state.eyes : 1) * strikes);
      if (!e.gone && !dead && left < 0.6 && dt > 0 && Math.random() < dt * (0.65 - left) * 14) {
        const on = Math.random();
        T.copy(A).lerp(K, 0.25 + 0.75 * on);
        T.addScaledVector(RIGHT, 2.2 * some()).addScaledVector(AHEAD, 2.2 * some());
        fx.sparks(T, null, 4, PAL.emberHot, 16, 0.16, 0.45);
        if (left < 0.35) fx.flash(T, null, 2.4, PAL.ember, 0.4, 0.7);
      }
    });
  }

  // The core, if it is showing: up out of the split in the hull's back, or drawn
  // down into it with the plates closed over it. When it has gone the well burns.
  const C = new THREE.Vector3(), AT = new THREE.Vector3(), LEAN = new THREE.Vector3(), POINT = new THREE.Vector3(), UPH = new THREE.Vector3();
  function animateCore(w, dt, t, fx, dead, lit, pulse) {
    const c = w.core;
    core.visible = !!c && !dead; socket.visible = !!c;
    for (const q of petals) q.g.visible = !!c;
    if (!c) { state.heat = 0; return; }
    const [f, r] = CFG.WALKER_CORE, deck = CFG.WALKER_HULL[2] + 0.2;
    UPH.setFromMatrixColumn(HM, 1).normalize();
    AT.set(r, deck, -f).applyMatrix4(HM);
    set(socket, AT.clone(), UPH, AHEAD);
    const open = c.open * c.open * (3 - 2 * c.open), shut = Math.max(1 - open, c.duck * c.duck * (3 - 2 * c.duck));
    const left = Math.max(0, c.hp / c.maxHp), beat = 0.5 + 0.5 * Math.sin(t * (5 + 14 * (1 - left)));
    if (!dead) {
      // It turns as it burns, and beats faster the less there is left of it.
      spot(c.s, c.x, c.y, C);
      set(core, C.clone(), UPH, LEAN.copy(AHEAD).applyAxisAngle(UPH, t * 0.9));
      coreMats.glow.color.setScalar((c.flash > 0 ? 3.4 : 1.1 + 0.9 * beat + 2 * pulse) * (0.4 + 0.6 * lit));
      if (shut < 0.7) {
        fx.glow(C, 8 + 2.5 * beat, PAL.ember, (0.34 + 0.22 * beat) * (1 - shut));
        if (dt > 0 && left < 0.6 && Math.random() < dt * (0.7 - left) * 16) fx.sparks(C, null, 5, PAL.emberHot, 20, 0.16, 0.5);
      }
    } else if (dt > 0) {
      // A fire in the well, and others over the hull, for as long as it lies there.
      state.heat += dt;
      if (Math.random() < dt * 26) fx.sparks(T.copy(AT).addScaledVector(UPH, 1), null, 3, PAL.ember, 22, 0.22, 0.9);
      if (Math.random() < dt * 14) { T.set((Math.random() - 0.5) * 12, deck, (Math.random() - 0.5) * 24).applyMatrix4(HM); fx.flash(T.clone(), null, 2 + 3 * Math.random(), PAL.ember, 0.5, 1.3); }
      fx.glow(AT, 11 + Math.sin(t * 17), PAL.ember, 0.55 * clamp(state.heat * 4, 0, 1));
    }
    wellMats.glow.color.setScalar(dead ? 0.7 + 0.3 * Math.sin(t * 13) : (0.5 + 0.8 * beat) * (1 - 0.8 * shut));
    for (const q of petals) {
      POINT.copy(AHEAD).applyAxisAngle(UPH, q.a);
      // Shut, each lies flat over the well; open, it stands up and leans out.
      const a = lerp(-1.5, q.lean, 1 - shut);
      LEAN.copy(UPH).multiplyScalar(Math.cos(a)).addScaledVector(POINT, Math.sin(a));
      T.copy(AT).addScaledVector(POINT, 4.25).addScaledVector(UPH, 0.16 + 0.14 * shut);
      set(q.g, T.clone(), LEAN, E.copy(POINT).multiplyScalar(Math.cos(a)).addScaledVector(UPH, -Math.sin(a)).clone(), SCALE * q.size);
    }
  }

  // muzzle: where the end of the turret's barrel is, as it was last drawn, or its eye.
  return { root, animate, muzzle };
}
