// shock.js — what the walker does to the paving, drawn (the rules are in
// walker.js). All of it is a warning first and a light show second:
//
//   marks   where a foot in the air will come down: a ring on the ground and a
//           second that closes on it until it lands
//   fronts  the low ring that runs out from a footfall, and the pulse: a wall
//           of light on the ground, as high as it has to be cleared by, with
//           gaps in it where cover stands in its way
//   pulse   while that gathers, the paving is lit from under the walker and
//           whatever is in the shadow of cover stays dark: those are the
//           places to be
//   sweep   the line the beam will come down, and a faint sheet over it from
//           the turret, with the same gaps; then the beam, and what it burns
//
// Everything lies in the plaza's own space: x to the right, y up, z towards
// the gate, from a middle of its own on the paving.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { beamLength } from '../arena.js';
import { onHull } from '../walker.js';
import { PAL } from './materials.js';

const TAU = Math.PI * 2;
const ROUND = 512;           // how many ways cover is looked for, round a front
const RAYS = 56, ALONG = 120;       // of the sweep's sheet, and of its line
const COLD = new THREE.Color(0.95, 0.75, 2.6);       // the pulse
const EMBER = new THREE.Color(2.4, 0.6, 0.16);       // its feet
const HOT = new THREE.Color(2.8, 0.35, 0.14);        // the beam, as the other bosses'
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const VARY = 'varying vec3 vAt; varying float vReach;';
const light = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
});

// A ring of light that runs out over the ground from a middle, or gathers
// there: the ground it lights, and the wall at the front of it.
function createFront(scene, color, { tall, deep }) {
  const n = ROUND, reach = new Float32Array(n + 1), at = new Float32Array((n + 2) * 3), far = new Float32Array(n + 2);
  const uniforms = { uR: { value: 0 }, uGather: { value: 0 }, uGain: { value: 0 }, uTime: { value: 0 }, uTall: { value: tall }, uDeep: { value: deep }, uCol: { value: color } };
  const fan = new THREE.BufferGeometry(), fanAt = new THREE.BufferAttribute(at, 3), index = [];
  for (let i = 0; i < n; i++) index.push(0, i + 1, i + 2);
  fan.setAttribute('position', fanAt); fan.setIndex(index);
  const ground = new THREE.Mesh(fan, light(uniforms, `${VARY} void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, `${VARY}
    uniform float uR, uGather, uGain, uTime, uDeep; uniform vec3 uCol;
    void main() {
      float d = length(vAt.xz), a = 0.0;
      // Gathering: bands of light drawn in towards the middle, quicker and quicker.
      if (uGather > 0.0) {
        float band = pow(0.5 + 0.5 * sin(d * 0.22 + uTime), 6.0);
        a = uGather * (0.075 + 0.2 * band * uGather) * (1.0 - 0.5 * smoothstep(20.0, 220.0, d));
      }
      // Running: bright at the front, and dying away behind it.
      if (uR > 0.0) a += d > uR ? 0.0 : uGain * (0.7 * exp((d - uR) / (uDeep * 0.35)) + 0.16 * exp((d - uR) / (uDeep * 3.0)));
      gl_FragColor = vec4(uCol * a, 1.0);
    }`));
  const strip = new THREE.BufferGeometry(), up = [], join = [], farAt = new THREE.BufferAttribute(new Float32Array((n + 1) * 2), 1);
  for (let i = 0; i <= n; i++) { const a = i / n * TAU; for (const h of [0, 1]) up.push(Math.sin(a), h, -Math.cos(a)); if (i < n) { const k = i * 2; join.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  strip.setAttribute('position', new THREE.Float32BufferAttribute(up, 3)); strip.setAttribute('aReach', farAt); strip.setIndex(join);
  const wall = new THREE.Mesh(strip, light(uniforms, `attribute float aReach; uniform float uR, uTall; ${VARY} void main() { vAt = position; vReach = aReach; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uR, position.y * uTall, position.z * uR, 1.0); }`, `${VARY}
    uniform float uR, uGain; uniform vec3 uCol;
    void main() { if (vReach < uR) discard; float u = 1.0 - vAt.y; gl_FragColor = vec4(uCol * uGain * (0.75 * u * u * u + 0.12 * u), 1.0); }`));
  for (const m of [ground, wall]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); }
  const LINE = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0 };
  return {
    uniforms,
    // Set it down at (s, x), and find where cover stops it, each way, as seen from that high.
    place(M, cover, s, x, y, most) {
      ground.matrix.copy(M); wall.matrix.copy(M);
      ground.matrixWorldNeedsUpdate = wall.matrixWorldNeedsUpdate = true;
      LINE.s = s; LINE.x = x; LINE.y = y;
      for (let i = 0; i <= n; i++) {
        const a = i / n * TAU;
        LINE.ds = Math.cos(a); LINE.dx = Math.sin(a);
        const r = reach[i] = beamLength(cover, LINE, most);
        at[(i + 1) * 3] = LINE.dx * r; at[(i + 1) * 3 + 1] = 0; at[(i + 1) * 3 + 2] = -LINE.ds * r;
        farAt.array[i * 2] = farAt.array[i * 2 + 1] = r >= most - 1e-6 ? 1e9 : r;
      }
      fanAt.needsUpdate = farAt.needsUpdate = true;
    },
    show(on, running) { ground.visible = on; wall.visible = on && running; },
  };
}

// tools: { placeAt, spot } from the renderer: the path frame at (s, x, y), and the point.
export function createShock(scene, arena, { placeAt, spot }) {
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), SC = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
  const Y = arena.floorY + 0.18;

  // --- The marks
  const flat = (geo) => {
    const m = new THREE.InstancedMesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 4);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 3; m.setColorAt(0, C);
    scene.add(m);
    return m;
  };
  const R = CFG.WALKER_STAMP;
  const fill = flat(new THREE.CircleGeometry(R, 48)), rim = flat(new THREE.RingGeometry(R - 0.5, R, 64)), closing = flat(new THREE.RingGeometry(0.95, 1, 64));

  // --- The rings of its steps, and the pulse
  const rings = [0, 1, 2, 3].map(() => ({ front: createFront(scene, EMBER, { tall: CFG.WALKER_RING_HIGH, deep: 5 }), of: null }));
  const pulse = createFront(scene, COLD, { tall: 24, deep: 16 });
  let gathered = 0;

  // --- The sweep: its line on the ground, two edges wide, and the sheet above it
  const open = new Float32Array((ALONG + 1) * 2), lineAt = new Float32Array((ALONG + 1) * 6), side = new Float32Array((ALONG + 1) * 2), way = new Float32Array((ALONG + 1) * 2), lineIndex = [];
  for (let i = 0; i <= ALONG; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < ALONG) { const k = i * 2; lineIndex.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const line = new THREE.BufferGeometry();
  line.setAttribute('position', new THREE.BufferAttribute(lineAt, 3)); line.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  line.setAttribute('aOpen', new THREE.BufferAttribute(open, 1)); line.setAttribute('aWay', new THREE.BufferAttribute(way, 1)); line.setIndex(lineIndex);
  const lineU = { uAim: { value: 0 }, uLock: { value: 0 }, uHit: { value: 1e9 }, uBurn: { value: 0 }, uCol: { value: HOT } };
  const strip = new THREE.Mesh(line, light(lineU, 'attribute float aSide, aOpen, aWay; varying float vSide, vOpen, vWay; void main() { vSide = aSide; vOpen = aOpen; vWay = aWay; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', `
    varying float vSide, vOpen, vWay; uniform float uAim, uLock, uHit, uBurn; uniform vec3 uCol;
    void main() {
      float e = abs(vSide), mid = smoothstep(0.16, 0.04, e), edge = smoothstep(0.82, 0.9, e) * smoothstep(1.0, 0.95, e);
      float dash = 0.35 + 0.65 * step(0.45, fract(vWay * 0.12));
      float a = uAim * (mid * 0.8 * dash + edge * 0.25) + uLock * (edge * 1.1 + 0.16 + mid * 0.4);
      // Behind the beam the ground it has been down glows, and cools.
      float past = vWay - uHit;
      if (past > 0.0) a = uBurn * (1.0 - e) * (0.35 + 1.4 * exp(-past / 9.0));
      gl_FragColor = vec4(uCol * a * smoothstep(0.35, 0.65, vOpen), 1.0);
    }`));
  const sheetAt = new Float32Array((RAYS + 1) * 3), sheetIndex = [];
  for (let i = 1; i < RAYS; i++) sheetIndex.push(0, i, i + 1);
  const sheetGeo = new THREE.BufferGeometry(); sheetGeo.setAttribute('position', new THREE.BufferAttribute(sheetAt, 3)); sheetGeo.setIndex(sheetIndex);
  // Close to the camera it is gone: seen from beside it, it would redden half the picture.
  const sheetU = { uCol: { value: new THREE.Color() } };
  const sheet = new THREE.Mesh(sheetGeo, light(sheetU, 'varying float vFar; void main() { vec4 v = viewMatrix * vec4(position, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v; }', 'varying float vFar; uniform vec3 uCol; void main() { gl_FragColor = vec4(uCol * smoothstep(8.0, 46.0, vFar), 1.0); }'));
  for (const m of [strip, sheet]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); }
  const RAY = { s: 0, x: 0, y: 0, ds: 0, dx: 0, dy: 0 };
  let burn = 0, hitAt = 0;

  function drawLine(b, cover) {
    const high = b.y - arena.floorY, near = -CFG.WALKER_SWEEP_UNDER, half = CFG.WALKER_SWEEP_RADIUS + CFG.PLAYER_HIT;
    RAY.s = b.s; RAY.x = b.x; RAY.y = b.y;
    for (let i = 0; i <= ALONG; i++) {
      const d = near + (b.far - near) * i / ALONG, l = Math.hypot(d, high);
      RAY.ds = b.hs * d / l; RAY.dx = b.hx * d / l; RAY.dy = -high / l;
      const clear = beamLength(cover, RAY, l) >= l - 0.2 ? 1 : 0;
      for (const j of [0, 1]) {
        const k = i * 2 + j, w = side[k] * half;
        spot(b.s + b.hs * d - b.hx * w, b.x + b.hx * d + b.hs * w, Y, V).toArray(lineAt, k * 3);
        open[k] = clear; way[k] = d;
      }
    }
    for (const name of ['position', 'aOpen', 'aWay']) line.attributes[name].needsUpdate = true;
    // The sheet: every way the beam will point, to wherever that ends.
    spot(b.s, b.x, b.y, V).toArray(sheetAt, 0);
    const end = -Math.atan2(CFG.WALKER_SWEEP_UNDER, high);
    for (let i = 0; i < RAYS; i++) {
      const a = b.from + (end - b.from) * i / (RAYS - 1), sn = Math.sin(a), cs = Math.cos(a);
      RAY.ds = b.hs * sn; RAY.dx = b.hx * sn; RAY.dy = -cs;
      const l = beamLength(cover, RAY, Math.min(cs > 1e-3 ? high / cs : 1e9, b.wall / Math.max(1e-3, Math.abs(sn))));
      spot(b.s + RAY.ds * l, b.x + RAY.dx * l, b.y + RAY.dy * l, V).toArray(sheetAt, (i + 1) * 3);
    }
    sheetGeo.attributes.position.needsUpdate = true;
  }

  // Once a picture. clock: seconds, for the beat.
  function frame(sim, dt, clock, fx) {
    const w = sim.boss && sim.boss.kind === 'walker' ? sim.boss : null, p = sim.player, cover = sim.arenaObstacles;

    // Where its feet are about to come down. Fainter for a mech that is well
    // away from there, or above it.
    let n = 0;
    if (w) for (const e of w.parts) {
      if (e.gone || e.swing < 0 || n >= 4) continue;
      const near = e.swing, off = Math.hypot(e.to.s - p.s, e.to.x - p.x), care = 0.4 + 0.6 * clamp(1.5 - off / 40, 0, 1);
      placeAt(e.to.s, e.to.x, Y, M);
      fill.setMatrixAt(n, M); fill.setColorAt(n, C.setRGB(0.42, 0.05, 0.02).multiplyScalar((0.2 + 0.8 * near * near) * care));
      rim.setMatrixAt(n, M); rim.setColorAt(n, C.copy(EMBER).multiplyScalar((0.35 + 0.65 * near) * care));
      const r = R * (2.2 - 1.2 * near);
      closing.setMatrixAt(n, M2.copy(M).scale(SC.set(r, 1, r))); closing.setColorAt(n, C.copy(EMBER).multiplyScalar(0.9 * near * care));
      n++;
    }
    for (const m of [fill, rim, closing]) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

    // Its rings: each keeps the drawing it was given until it is gone.
    for (const q of rings) if (q.of && !sim.waves.includes(q.of)) { q.of = null; q.front.show(false); }
    for (const v of sim.waves) {
      let q = rings.find((z) => z.of === v);
      if (!q) {
        q = rings.find((z) => !z.of);
        if (!q) continue;
        q.of = v;
        q.front.place(placeAt(v.s, v.x, Y, M), cover, v.s, v.x, arena.floorY + 1, CFG.WALKER_RING_REACH + 2);
      }
      const u = q.front.uniforms, left = 1 - v.r / CFG.WALKER_RING_REACH;
      u.uR.value = v.r; u.uGain.value = Math.min(1, left * 5) * (0.7 + 0.5 * left);
      q.front.show(true, true);
    }

    // The pulse.
    const q = sim.pulse, u = pulse.uniforms;
    if (q) {
      if (!q.out || !gathered) pulse.place(placeAt(q.s, q.x, Y + 0.04, M), cover, q.s, q.x, arena.floorY + CFG.WALKER_PULSE_FROM, 2 * arena.radius + 10);
      u.uTime.value = (u.uTime.value + dt * (3 + 16 * q.k * q.k)) % (TAU * 1000);
      gathered = q.out ? Math.max(1e-3, gathered - dt * 3) : Math.max(1e-3, Math.min(1, q.k * 2.5));
      u.uGather.value = q.out ? 0 : gathered * (0.8 + 0.2 * Math.sin(clock * (8 + 30 * q.k)));
      u.uR.value = q.out ? q.r : 0; u.uGain.value = 0.85;
      pulse.show(true, q.out);
    } else if (gathered) { gathered = 0; pulse.show(false); }

    // The sweep.
    const b = sim.beam && sim.beam.sweep ? sim.beam : null;
    if (b) {
      if (b.state !== 'fire') drawLine(b, cover);
      const blink = Math.floor(clock * 18) % 2 ? 1 : 0.5;
      lineU.uAim.value = b.state === 'aim' ? 0.7 : 0; lineU.uLock.value = b.state === 'aim' ? 0 : b.state === 'lock' ? blink : 0.5;
      hitAt = 1e9;
      if (b.state === 'fire') { hitAt = Math.tan(Math.min(1.55, b.from + (-Math.atan2(CFG.WALKER_SWEEP_UNDER, b.y - arena.floorY) - b.from) * b.k)) * (b.y - arena.floorY); burn = 1; }
      sheetU.uCol.value.copy(HOT).multiplyScalar(b.state === 'aim' ? 0.02 : b.state === 'lock' ? 0.045 * blink : 0.02);
      sheet.visible = strip.visible = true;
    } else {
      burn = Math.max(0, burn - dt * 1.1);
      lineU.uAim.value = lineU.uLock.value = 0; hitAt = -1e9;
      sheet.visible = false; strip.visible = burn > 0;
    }
    lineU.uHit.value = b ? hitAt : -1e3; lineU.uBurn.value = burn * burn;
    if (b && b.state === 'fire' && dt > 0) {
      // Where it bites.
      spot(b.s + b.ds * b.len, b.x + b.dx * b.len, b.y + b.dy * b.len, V);
      if (b.dy < -0.1 || b.len < 60) { fx.sparks(V, null, 3, PAL.emberHot, 30, 0.2, 0.5); fx.glow(V, 9, PAL.ember, 0.8); }
    }
  }

  // What lights up on the walker itself as each of them is prepared.
  // muzzle: where the turret's is (art/walker.js).
  const P = { s: 0, x: 0, y: 0 };
  function gather(w, dt, clock, fx, muzzle) {
    if (!w || w.act !== 'windup') return;
    const k = w.charge;
    if (w.attack === 'volley') {
      for (const [f, r, u] of CFG.WALKER_GUNS) { onHull(w.hull, [f, r * w.side, u], P); fx.glow(spot(P.s, P.x, P.y, V), 1.6 + 2.6 * k, PAL.emberHot, 0.25 + 0.75 * k); }
    } else if (w.attack === 'sweep') {
      const quick = w.actT < CFG.WALKER_SWEEP_LOCK && Math.floor(clock * 18) % 2 ? 1.5 : 1;
      fx.glow(muzzle, (2 + 4.5 * k) * quick, PAL.emberHot, 0.3 + 0.7 * k);
    } else {
      // The emitter on its back, and light running up into it from all round.
      onHull(w.hull, [-2, 0, CFG.WALKER_HULL[2] + 1], P); spot(P.s, P.x, P.y, V);
      fx.glow(V, 8 + 26 * k * k + 1.5 * Math.sin(clock * 40), COLD, 0.25 + 0.5 * k);
      fx.glow(V, 4 + 7 * k, PAL.white, 0.2 + 0.6 * k * k);
      if (dt > 0 && Math.random() < dt * (14 + 50 * k)) {
        const a = Math.random() * TAU, l = 26 + 16 * Math.random(), life = 0.5;
        spot(P.s + Math.cos(a) * l, P.x + Math.sin(a) * l, P.y + 14 * (Math.random() - 0.3), V2);
        fx.spawn({ p: V2, v: V.clone().sub(V2).multiplyScalar(1 / life), size: 0.28, color: COLD, gain: 1.2, life, kind: fx.STREAK, stretch: 0.09, fade: 0.4 });
      }
    }
  }
  return { frame, gather, COLD };
}
