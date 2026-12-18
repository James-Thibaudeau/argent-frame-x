// door.js — stage 6's hangar door, drawn (its rules are src/door.js, the fight
// on the path src/held.js; the wall it is in, the throat behind it and the bay
// are art/rock.js's). What is here is what moves or lights as the simulation
// has it:
//
//   the shutter: a slab of plate filling the opening, with lamps that run red
//     while the barrier is down; destroyed, it tips forward off its sill and
//     drops flat onto the ship's side below;
//   the projectors either side: housings on the wall with a slit of violet
//     light down the inner face, dark and sparking while out, flickering as
//     they are lit again;
//   the barrier: a sheet of violet cells across the shutter, held between the
//     projectors' rods, that thins and flickers with one out and is gone in a
//     window;
//   the batteries over and under the shutter, turned the way the simulation
//     has them, their muzzles warming as a volley is aimed; and the side bays,
//     whose hatches lift as the fighters come and go;
//   the bar: a thin line across the box from the wall, brightening through its
//     count, and then a slab of fire;
//   the lens behind the shutter: dark until the shutter is gone, then
//     gathering, a line from it to the mech; burning, a shaft to the rival's
//     ward, and past the ward rays of light stream on round the shadow, whose
//     edge is drawn as rays too (a cone from the lens through the ward's rim,
//     as shaded() has it), with a ring where the mech is, white while it is in
//     the shadow and red while it is not. Spent, the lens sinks into the
//     throat's floor.
//
// Built in the door's own space: x across, y up, and z back down the path
// (z = -(s - door)), placed once at the door; the path is straight there.

import * as THREE from 'three';
import { CFG } from '../config.js';
import { PAL } from './materials.js';
import { Mass } from './world.js';
import { DECK } from './rock.js';
import { shaded } from '../door.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// Colours, linear.
const PLATE = [0.2, 0.19, 0.22], DARK = [0.08, 0.075, 0.09], RIB = [0.06, 0.055, 0.065], HOLE = [0.015, 0.012, 0.016];
const HAZARD = [0.5, 0.36, 0.06], STEEL = [0.28, 0.28, 0.32];
const LAMP = [1, 1, 1];                 // lamps are white in their heap, and tinted by their material
const VIOLET = new THREE.Color(1.3, 0.5, 2.3), RED = new THREE.Color(2.4, 0.25, 0.12), WHITE = new THREE.Color(2.4, 2.3, 2.6);

const HW = CFG.DOOR_W / 2, HH = CFG.DOOR_H / 2;
const PX = CFG.DOOR_PROJECTOR_X, BAY = HW + 16;
const LENS_R = HH - 1.5;                // the lens: as wide as the opening is high
const FAR = 320;                        // how far the great laser's light is drawn

// Shaders. The barrier and the ward: violet cells, brighter at their edges.
const CELL_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const CELL_FRAG = `uniform float uOn, uTime, uRound; uniform vec2 uSize; uniform vec3 uCol; varying vec2 vUv;
  float hexEdge(vec2 p) {
    const vec2 s = vec2(1.0, 1.7320508);
    vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
    vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
    vec2 q = abs(dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw);
    return 0.5 - max(dot(q, s * 0.5), q.x);
  }
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    float edge = smoothstep(0.07, 0.0, hexEdge(p / 2.4));
    float rim = uRound > 0.5 ? smoothstep(0.42, 0.5, length(vUv - 0.5)) : max(smoothstep(0.46, 0.5, abs(vUv.x - 0.5)), smoothstep(0.42, 0.5, abs(vUv.y - 0.5)));
    float sweep = exp(-pow(fract(vUv.y * 0.6 - uTime * 0.35) - 0.5, 2.0) * 60.0);
    float a = uOn * (0.06 + 0.42 * edge * (0.7 + 0.3 * sin(uTime * 5.0 + p.x * 0.4)) + 0.6 * rim + 0.25 * sweep);
    if (uRound > 0.5 && length(vUv - 0.5) > 0.5) discard;
    gl_FragColor = vec4(uCol * a, 1.0);
  }`;
// The great laser's shaft to the ward: a shell, bright where it is seen edge on.
// uFrom: the part of its length nearest the lens not drawn; uFade: where it
// begins to fade out.
const SHELL_VERT = `varying vec3 vN, vV; varying float vZ;
  void main() { vZ = -position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const SHELL_FRAG = `uniform vec3 uCol; uniform float uGain, uEdge, uFrom, uFade; varying vec3 vN, vV; varying float vZ;
  void main() {
    if (vZ < uFrom) discard;
    float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float a = uGain * (0.12 + uEdge * pow(f, 3.0)) * (1.0 - smoothstep(uFade, 1.0, vZ));
    gl_FragColor = vec4(uCol * a, 1.0);
  }`;
// The bar: a sheet as thick as it is, lit by how far the eye looks through it,
// so that seen from its own height it is a line and from off it hardly there.
const SHEET_VERT = `varying vec3 vN, vV; varying vec2 vUv;
  void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const SHEET_FRAG = `uniform vec3 uCol; uniform float uThick, uTime, uFire; varying vec3 vN, vV; varying vec2 vUv;
  void main() {
    float c = abs(dot(normalize(vN), normalize(vV)));
    float through = min(uThick / max(c, 0.015), 6.0);
    float flow = uFire > 0.5 ? 0.75 + 0.25 * sin(vUv.y * 90.0 + uTime * 40.0) * sin(vUv.x * 23.0 - uTime * 17.0) : 1.0;
    float edge = smoothstep(0.985, 1.0, max(abs(vUv.x * 2.0 - 1.0), abs(vUv.y * 2.0 - 1.0)));
    gl_FragColor = vec4(uCol * (through * flow + 2.0 * edge * uThick), 1.0);
  }`;
// The lens's glass: rings turning, brighter as it gathers, white as it burns.
const LENS_FRAG = `uniform float uK, uFire, uDead, uTime; varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
    float rings = 0.5 + 0.5 * sin(r * 40.0 - uTime * (2.0 + 10.0 * uK) + sin(a * 6.0 + uTime) * 1.5);
    vec3 dark = vec3(0.02, 0.015, 0.03) + vec3(0.08, 0.03, 0.12) * rings * (1.0 - r);
    vec3 col = dark + vec3(1.2, 0.45, 2.0) * uK * (0.3 + 0.7 * rings) * (1.2 - r) + vec3(3.0, 2.8, 3.2) * uFire * (1.0 - 0.5 * r);
    col = mix(col, vec3(0.03, 0.025, 0.035) + vec3(0.12, 0.04, 0.02) * step(0.96, fract(sin(floor(a * 7.0) * 41.3 + floor(r * 5.0) * 13.1) * 43758.5)), uDead);
    gl_FragColor = vec4(col, 1.0);
  }`;

export function buildDoor({ solidMat, placeAt, hold }) {
  const DOOR = hold.door, room = hold.room;
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  placeAt(DOOR, 0, 0, root.matrix);
  const add = (o, parent = root) => { o.frustumCulled = false; parent.add(o); return o; };
  const L = (ds, x, y) => [x, y, -ds];
  const cube = (m, ds0, ds1, x0, x1, y0, y1, col) => m.box([L(ds0, x0, y0), L(ds1, x0, y0), L(ds0, x1, y0), L(ds1, x1, y0), L(ds0, x0, y1), L(ds1, x0, y1), L(ds0, x1, y1), L(ds1, x1, y1)], col);
  // Where a point of the door's is, in the world.
  const at = (ds, x, y, out) => out.set(x, y, -ds).applyMatrix4(root.matrix);
  const lampMat = (col) => new THREE.MeshBasicMaterial({ vertexColors: true, color: col.clone(), side: THREE.DoubleSide });

  // --- The shutter: built about its sill's front edge, which it tips over -----------
  const shutter = new THREE.Group();
  shutter.position.set(0, -HH, 1.8);
  const SP = (ds, x, y) => [x, y + HH, -(ds + 1.8)];
  const sbox = (m, ds0, ds1, x0, x1, y0, y1, col) => m.box([SP(ds0, x0, y0), SP(ds1, x0, y0), SP(ds0, x1, y0), SP(ds1, x1, y0), SP(ds0, x0, y1), SP(ds1, x0, y1), SP(ds0, x1, y1), SP(ds1, x1, y1)], col);
  const plate = new Mass(901), plateLamps = new Mass(902);
  sbox(plate, -1.8, -0.2, -HW, HW, -HH, HH, PLATE);
  for (const x of [-20, -10, 0, 10, 20]) sbox(plate, -2.4, -1.8, x - 0.7, x + 0.7, -HH, HH, RIB);
  for (const y of [-HH + 1, 0, HH - 1]) sbox(plate, -2.5, -1.8, -HW, HW, y - 0.8, y + 0.8, DARK);
  for (let x = -HW; x < HW - 0.1; x += 4) sbox(plate, -2.0, -1.8, x, x + 2, -HH + 2, -HH + 3.4, HAZARD);
  for (const x of [-25, -15, -5, 5, 15, 25]) for (const y of [-7, 7]) sbox(plateLamps, -2.0, -1.8, x - 1.5, x + 1.5, y - 0.35, y + 0.35, LAMP);
  const shutterLampMat = lampMat(RED);
  add(plate.mesh(solidMat), shutter); add(plateLamps.mesh(shutterLampMat), shutter);
  root.add(shutter);

  // --- The projectors, the barrier's rods between them, and the barrier ----------------
  const fixed = new Mass(903), fixedLamps = new Mass(904);
  const projLamps = [-1, 1].map((side) => {
    const x0 = side * (PX - 3.4), x1 = side * (PX + 3.4);
    cube(fixed, -4.2, 0, Math.min(x0, x1), Math.max(x0, x1), -6.5, 6.5, DARK);
    cube(fixed, -4.6, -3.6, Math.min(x0, x1), Math.max(x0, x1), -7.2, -6.2, RIB);
    cube(fixed, -4.6, -3.6, Math.min(x0, x1), Math.max(x0, x1), 6.2, 7.2, RIB);
    // The slit down the inner face.
    const m = new Mass(905 + side), xi = side * (PX - 3.45);
    m.quad(L(-3.4, xi, -5.5), L(-0.8, xi, -5.5), L(-0.8, xi, 5.5), L(-3.4, xi, 5.5), LAMP, L(-2, 0, 0));
    const mat = lampMat(VIOLET);
    add(m.mesh(mat));
    return mat;
  });
  // The rods along the barrier's top and bottom.
  const rodMat = lampMat(VIOLET), rods = new Mass(907);
  for (const y of [-HH - 1.2, HH + 1.2]) cube(rods, -3.3, -2.7, -PX + 3.4, PX - 3.4, y - 0.25, y + 0.25, LAMP);
  add(rods.mesh(rodMat));
  const barrierU = { uOn: { value: 1 }, uTime: { value: 0 }, uRound: { value: 0 }, uSize: { value: new THREE.Vector2(2 * (PX - 3.4), 2 * HH + 2.4) }, uCol: { value: VIOLET.clone() } };
  const barrier = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * (PX - 3.4), 2 * HH + 2.4), new THREE.ShaderMaterial({
    uniforms: barrierU, vertexShader: CELL_VERT, fragmentShader: CELL_FRAG,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  })));
  barrier.position.set(0, 0, 3);

  // --- The batteries: a mount on the wall, and a head that turns -----------------------
  const batteries = [1, -1].map((u) => {
    const y = u * CFG.DOOR_BATTERY_Y;
    cube(fixed, -2.4, 0, -4.8, 4.8, y - 3.4, y + 3.4, DARK);
    cube(fixed, -3, -2.4, -2.2, 2.2, y - 1.6, y + 1.6, STEEL);
    const head = new THREE.Group();
    head.position.set(0, y, 3.4);
    head.rotation.order = 'YXZ';
    const m = new Mass(910 + u), lamps = new Mass(912 + u);
    // In its own space it looks down +z.
    m.box([[-2.6, -1.8, -1.8], [-2.6, -1.8, 1.8], [2.6, -1.8, -1.8], [2.6, -1.8, 1.8], [-2.6, 1.8, -1.8], [-2.6, 1.8, 1.8], [2.6, 1.8, -1.8], [2.6, 1.8, 1.8]], PLATE);
    for (const x of [-1, 1]) m.box([[x - 0.4, -0.4, 1.8], [x - 0.4, -0.4, 6.4], [x + 0.4, -0.4, 1.8], [x + 0.4, -0.4, 6.4], [x - 0.4, 0.4, 1.8], [x - 0.4, 0.4, 6.4], [x + 0.4, 0.4, 1.8], [x + 0.4, 0.4, 6.4]], STEEL);
    lamps.box([[-1.6, 0.9, 1.81], [-1.6, 0.9, 1.9], [1.6, 0.9, 1.81], [1.6, 0.9, 1.9], [-1.6, 1.3, 1.81], [-1.6, 1.3, 1.9], [1.6, 1.3, 1.81], [1.6, 1.3, 1.9]], LAMP);
    const mat = lampMat(RED);
    add(m.mesh(solidMat), head); add(lamps.mesh(mat), head);
    root.add(head);
    return { head, mat, warm: 0, muzzles: [new THREE.Vector3(-1, 0, 6.6), new THREE.Vector3(1, 0, 6.6)] };
  });

  // --- The side bays: a hole in the wall with a red light in it, and a hatch -----------
  const bays = [-1, 1].map((side) => {
    const x0 = side > 0 ? BAY - 5 : -BAY - 5, x1 = x0 + 10;
    fixed.quad(L(-0.05, x0, -9), L(-0.05, x1, -9), L(-0.05, x1, 9), L(-0.05, x0, 9), HOLE, L(-10, 0, 0));
    cube(fixed, -1.2, 0, x0 - 1, x0, -10, 10, RIB); cube(fixed, -1.2, 0, x1, x1 + 1, -10, 10, RIB);
    cube(fixed, -1.2, 0, x0, x1, 9, 10, RIB); cube(fixed, -1.2, 0, x0, x1, -10, -9, RIB);
    cube(fixedLamps, -0.2, -0.1, x0 + 1, x1 - 1, -8.6, -8, LAMP);
    const hatch = new Mass(920 + side);
    cube(hatch, -0.9, -0.3, x0, x1, -9, 9, PLATE);
    for (const y of [-5, 0, 5]) cube(hatch, -1.1, -0.9, x0 + 0.5, x1 - 0.5, y - 0.4, y + 0.4, RIB);
    const mesh = add(hatch.mesh(solidMat));
    return { side, mesh, open: 0 };
  });
  add(fixed.mesh(solidMat));
  const bayLampMat = lampMat(RED);
  add(fixedLamps.mesh(bayLampMat));

  // --- The bar: a sheet across the box from the wall ---------------------------------------
  const slabMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const BAR_LONG = DOOR - room.s0 + 30, BAR_WIDE = room.x1 - room.x0 + 30, BAR_HIGH = room.y1 - room.y0 + 30;
  const barU = { uCol: { value: new THREE.Color() }, uThick: { value: 0 }, uTime: { value: 0 }, uFire: { value: 0 } };
  const bar = add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: barU, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  })));
  bar.visible = false;

  // --- The lens, behind the shutter ------------------------------------------------------
  const lens = new THREE.Group();
  lens.position.set(0, 0, -2);
  const lensU = { uK: { value: 0 }, uFire: { value: 0 }, uDead: { value: 0 }, uTime: { value: 0 } };
  add(new THREE.Mesh(new THREE.CircleGeometry(LENS_R, 64), new THREE.ShaderMaterial({ uniforms: lensU, vertexShader: CELL_VERT, fragmentShader: LENS_FRAG })), lens);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x2c2a34, metalness: 0.8, roughness: 0.35 });
  add(new THREE.Mesh(new THREE.TorusGeometry(LENS_R + 0.6, 1.3, 12, 64), ringMat), lens).position.z = 0.3;
  for (let i = 0; i < 4; i++) {
    const strut = add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 7, 1.4), ringMat), lens), a = i * Math.PI / 2 + Math.PI / 4;
    strut.position.set(Math.cos(a) * (LENS_R + 4), Math.sin(a) * (LENS_R + 4), -0.5); strut.rotation.z = a - Math.PI / 2;
  }
  root.add(lens);

  // --- The great laser ---------------------------------------------------------------------
  // From the lens to the ward, white: a unit tube down its own -z, from 0 to 1,
  // placed along the line from the lens. (Seen from inside, a shell of light
  // fills the picture: what goes on past the ward is drawn as rays instead.)
  const shaftU = { uCol: { value: new THREE.Color(2.6, 2.4, 3) }, uGain: { value: 1 }, uEdge: { value: 1 }, uFrom: { value: 0 }, uFade: { value: 0.98 } };
  const shaft = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: shaftU, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  })));
  shaft.matrixAutoUpdate = false; shaft.visible = false;
  // The light streaming past the ward: each ray from a point on the lens, through
  // a ring round the ward (`out` of DOOR_WARD from its middle), and on. And the
  // shadow's edge: rays from the lens's middle through the ward's rim.
  let rs = 77;
  const rr = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  const RAYS = Array.from({ length: 40 }, () => ({ th: rr() * Math.PI * 2, ph: rr() * Math.PI * 2, out: 1.25 + 3.2 * rr() ** 1.5, from: 0.2 + 0.75 * rr(), spin: (rr() - 0.5) * 0.5, rate: 8 + 12 * rr() }));
  const EDGES = 20, RAY_COL = new THREE.Color(1.5, 1.0, 2.4), EDGE_COL = new THREE.Color(1.6, 1.9, 2.6);
  // The line from the lens to the mech while it gathers.
  const aim = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2), slabMat()));
  aim.matrixAutoUpdate = false; aim.visible = false;
  // Where the mech is across the shadow.
  const mark = add(new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), slabMat()));
  mark.matrixAutoUpdate = false; mark.visible = false;
  // The ward: a disc of cells between the fins.
  const wardU = { uOn: { value: 0 }, uTime: { value: 0 }, uRound: { value: 1 }, uSize: { value: new THREE.Vector2(2 * CFG.DOOR_WARD, 2 * CFG.DOOR_WARD) }, uCol: { value: new THREE.Color(1.4, 1.6, 2.4) } };
  const ward = add(new THREE.Mesh(new THREE.CircleGeometry(CFG.DOOR_WARD, 48), new THREE.ShaderMaterial({
    uniforms: wardU, vertexShader: CELL_VERT, fragmentShader: CELL_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  })));
  ward.matrixAutoUpdate = false; ward.visible = false;

  // What it remembers between pictures.
  let fallT = -1, sinkT = -1, barrierOn = 1, lampsOn = 0, clock = 0, lanceAt = null, lanceT = 0;
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Lp = new THREE.Vector3(), Wp = new THREE.Vector3(), U = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const S = new THREE.Vector3(), A1 = new THREE.Vector3(), B1 = new THREE.Vector3(), C1 = new THREE.Vector3(), O1 = new THREE.Vector3(), X1 = new THREE.Vector3(1, 0, 0);
  const local = (s, x, y, out) => out.set(x, y, -(s - DOOR));
  // A unit shape from a to b (local), r across.
  const along = (mesh, a, b, rx, ry = rx) => {
    mesh.matrix.lookAt(a, b, Math.abs(V2.copy(b).sub(a).normalize().y) > 0.98 ? V.set(1, 0, 0) : UP).setPosition(a).scale(S.set(rx, ry, a.distanceTo(b)));
    mesh.matrixWorldNeedsUpdate = true;
  };

  // h: the hold as the simulation has it; d: its boss (h.foe), while there is one.
  function animate(sim, h, dt, fx, eye) {
    clock += dt;
    const d = h.foe && h.foe.kind === 'door' ? h.foe : null;
    const past = h.state === 'past' || (h.state === 'won' && !d);
    const broken = past || (d && d.broken);
    // The shutter: lamps red while the barrier is down; gone, it tips and drops.
    if (broken && fallT < 0) fallT = past ? 10 : 0;
    if (fallT >= 0) fallT += dt;
    const tip = fallT < 0 ? 0 : Math.PI / 2 * Math.min(1, (fallT / 0.9) ** 2), drop = fallT < 0.9 ? 0 : Math.min(1, ((fallT - 0.9) / 0.4) ** 2);
    shutter.rotation.x = tip;
    shutter.position.y = -HH - (-HH - DECK - 0.8) * drop;
    shutter.position.z = 1.8 + 1.6 * drop;
    const windowOpen = !!d && d.window > 0 && !d.broken;
    lampsOn += ((windowOpen ? 1 : broken ? 0 : 0.15) - lampsOn) * ease(8, dt);
    shutterLampMat.color.copy(RED).multiplyScalar(lampsOn * (windowOpen ? (Math.floor(clock * 4) % 2 ? 1.4 : 0.5) : 1));

    // The projectors and the barrier.
    const lit = d ? d.projectors.map((e) => e.lit) : [!past, !past];
    for (let i = 0; i < 2; i++) {
      const e = d && d.projectors[i], k = lit[i] ? 1 : 0.04;
      // Being lit again: it stutters back.
      const coming = e && !e.lit && !broken && e.relight < 0.6 ? (Math.floor(clock * 22 + i * 3) % 3 === 0 ? 0.8 : 0.1) : 0;
      projLamps[i].color.copy(VIOLET).multiplyScalar(Math.max(k, coming) * (e && e.flash > 0 ? 2 : 1));
      if (!lit[i] && e && !broken && Math.random() < dt * 6) fx.sparks(at(-3, e.x - e.side * 3.4, (Math.random() - 0.5) * 8, V), null, 3, PAL.violet, 10, 0.1, 0.4);
      if (lit[i]) fx.glow(at(-3.6, (i ? 1 : -1) * (PX - 3.5), 0, V), 3.4 + 0.3 * Math.sin(clock * 9 + i), PAL.violet, 0.3);
    }
    const both = lit[0] && lit[1], one = lit[0] !== lit[1];
    const want = broken || windowOpen ? 0 : both ? 1 : one ? 0.4 + 0.25 * Math.sin(clock * 47) * Math.sin(clock * 13) : 0;
    barrierOn += (want - barrierOn) * ease(want > barrierOn ? 10 : 16, dt);
    barrierU.uOn.value = barrierOn; barrierU.uTime.value = clock;
    barrier.visible = barrierOn > 0.01;
    rodMat.color.copy(VIOLET).multiplyScalar(broken ? 0.02 : 0.15 + 1.1 * barrierOn);

    // The batteries: turned the way the simulation has them, and warming.
    for (let i = 0; i < 2; i++) {
      const b = d && d.batteries[i], g = batteries[i];
      if (b && !broken) { g.head.rotation.y = b.yaw; g.head.rotation.x = -b.pitch; }
      else if (broken) { g.head.rotation.x += (0.5 - g.head.rotation.x) * ease(2, dt); }
      g.warm = b && !broken ? b.warm : 0;
      g.mat.color.copy(RED).multiplyScalar(broken ? 0.05 : 0.4 + 1.6 * g.warm);
      if (g.warm > 0.05) for (const m of g.muzzles) fx.glow(V.copy(m).applyMatrix4(g.head.matrixWorld), 0.6 + 1.6 * g.warm, PAL.emberHot, 0.2 + 0.4 * g.warm);
    }

    // The bays: the hatch up while one of its fighters is coming or going.
    for (const b of bays) {
      const busy = !!d && d.fighters.some((e) => Math.sign(e.x) === b.side && (e.t < 1.6 || e.back));
      b.open += ((busy ? 1 : 0) - b.open) * ease(busy ? 6 : 2.5, dt);
      b.mesh.position.y = 18.5 * smooth(b.open);
    }
    bayLampMat.color.copy(RED).multiplyScalar(broken ? 0.1 : 0.5 + 1.5 * Math.max(bays[0].open, bays[1].open));

    // The bar: a thin line, brightening as it counts, then a sheet of fire.
    const z = d && d.bar;
    bar.visible = !!z;
    if (z) {
      const fire = z.firing, flick = 0.85 + 0.15 * Math.sin(clock * 60);
      // Flat it lies in x and s; upright, in y and s.
      if (z.upright) { bar.rotation.set(0, Math.PI / 2, 0); bar.scale.set(BAR_LONG, BAR_HIGH, 1); bar.position.set(z.at, (room.y0 + room.y1) / 2, BAR_LONG / 2); }
      else { bar.rotation.set(-Math.PI / 2, 0, 0); bar.scale.set(BAR_WIDE, BAR_LONG, 1); bar.position.set((room.x0 + room.x1) / 2, z.at, BAR_LONG / 2); }
      barU.uThick.value = fire ? 2 * CFG.DOOR_BAR_HALF * 0.04 : 0.004 + 0.016 * z.k;
      barU.uFire.value = fire ? 1 : 0; barU.uTime.value = clock;
      if (fire) barU.uCol.value.setRGB(3, 1.1, 0.3).multiplyScalar(flick);
      else barU.uCol.value.setRGB(2.6, 0.5, 0.12).multiplyScalar(0.4 + 0.6 * (Math.floor(clock * (6 + 14 * z.k)) % 2 ? 1 : 0.5));
    }

    // The lens: dark until the shutter is gone; gathering; burning; spent, it sinks.
    const zl = d && d.lens;
    if (zl && zl.state === 'spent' && sinkT < 0) sinkT = 0;
    if (past && sinkT < 0) sinkT = 10;
    if (sinkT >= 0) sinkT += dt;
    lens.position.y = -34 * smooth(Math.max(0, sinkT - 0.6) / 2.2);
    lens.visible = lens.position.y > -33.5;
    lensU.uTime.value = clock;
    lensU.uK.value = zl ? (zl.state === 'gather' ? zl.k : zl.state === 'fire' ? 1 : 0) : 0;
    lensU.uFire.value = zl && zl.state === 'fire' ? 0.6 + 0.4 * Math.sin(clock * 40) : 0;
    lensU.uDead.value = sinkT >= 0 ? 1 : 0;
    local(zl ? zl.s : DOOR + 2, 0, 0, Lp);
    if (zl && zl.state === 'gather') fx.glow(at(2, 0, 0, V), 6 + 14 * zl.k, PAL.violet, 0.2 + 0.6 * zl.k);

    // Its line to the mech, while it gathers.
    aim.visible = !!zl && zl.state === 'gather';
    if (aim.visible) {
      local(zl.s + zl.ds * zl.len, zl.x + zl.dx * zl.len, zl.y + zl.dy * zl.len, Wp);
      along(aim, Lp, Wp, 0.08 + 0.12 * zl.k);
      aim.material.color.setRGB(1.3, 0.5, 2.3).multiplyScalar(0.3 + 0.7 * zl.k * (zl.t < 1 && Math.floor(clock * 20) % 2 ? 1.6 : 1));
    }

    // Burning: the shaft to the ward, the light round the shadow, and its edge.
    const a = d && d.ace, warding = !!a && (a.act === 'ward' || a.act === 'pinned');
    const burning = !!zl && zl.state === 'fire';
    shaft.visible = mark.visible = false;
    ward.visible = warding;
    if (warding) {
      local(a.s, a.x, a.y, Wp);
      const wl = Lp.distanceTo(Wp);
      U.copy(Wp).sub(Lp).normalize();
      // The disc, out in front of it towards the lens, where its fins are.
      V.copy(Wp).addScaledVector(U, -3);
      ward.matrix.lookAt(V, Lp, UP).setPosition(V);
      ward.matrixWorldNeedsUpdate = true;
      const left = d.fins.filter((f) => f.state === 'shield').length;
      wardU.uOn.value = (burning ? 1 : 0.6) * (left / 4) * (burning && left < 2 ? 0.6 + 0.4 * Math.sin(clock * 50) : 1);
      wardU.uTime.value = clock;
      if (burning) {
        const flick = 0.9 + 0.1 * Math.sin(clock * 70), end = FAR / wl;
        shaft.visible = true;
        V2.copy(Lp).addScaledVector(U, wl - 3);
        along(shaft, Lp, V2, CFG.DOOR_WARD * 1.05); shaftU.uGain.value = 0.35 * flick;
        // Two ways square to it.
        A1.crossVectors(U, Math.abs(U.y) > 0.9 ? X1 : UP).normalize(); B1.crossVectors(U, A1);
        // Each faded where it passes close by the eye, or it is all that is seen.
        const ray = (from, through, us, fs, width, col) => fx.ribbon(us.length, (i, out) => {
          out.subVectors(through, from).multiplyScalar(us[i]).add(from).applyMatrix4(root.matrix);
          return fs[i] * smooth((out.distanceTo(eye) - 4) / 26);
        }, width, col, eye);
        for (const r of RAYS) {
          const th = r.th + clock * r.spin, pulse = (0.55 + 0.45 * Math.sin(clock * r.rate + r.th * 5)) * flick;
          C1.copy(Lp).addScaledVector(U, wl).addScaledVector(A1, Math.cos(th) * r.out * CFG.DOOR_WARD).addScaledVector(B1, Math.sin(th) * r.out * CFG.DOOR_WARD);
          O1.copy(Lp).addScaledVector(A1, Math.cos(r.ph) * r.from * LENS_R).addScaledVector(B1, Math.sin(r.ph) * r.from * LENS_R);
          ray(O1, C1, [0.05, 1, 1.3, 1.7, 2.3, end], [0.35 * pulse, 0.9 * pulse, 0.8 * pulse, 0.7 * pulse, 0.5 * pulse, 0], 0.8, RAY_COL);
        }
        for (let i = 0; i < EDGES; i++) {
          const th = i / EDGES * Math.PI * 2 + clock * 0.15;
          C1.copy(Lp).addScaledVector(U, wl).addScaledVector(A1, Math.cos(th) * CFG.DOOR_WARD).addScaledVector(B1, Math.sin(th) * CFG.DOOR_WARD);
          ray(Lp, C1, [1, 1.3, 1.7, 2.3, end], [0.95 * flick, 0.9 * flick, 0.8 * flick, 0.6 * flick, 0], 0.3, EDGE_COL);
        }
        fx.glow(at(2, 0, 0, V2), 12, PAL.white, 0.3 * flick);
        // Sparks off the ward's rim.
        if (Math.random() < dt * 30) {
          const th = Math.random() * Math.PI * 2;
          V2.copy(Wp).addScaledVector(U, -3).addScaledVector(A1, Math.cos(th) * CFG.DOOR_WARD).addScaledVector(B1, Math.sin(th) * CFG.DOOR_WARD).applyMatrix4(root.matrix);
          fx.sparks(V2, null, 4, PAL.violet, 30, 0.12, 0.4);
        }
        // Where the mech is across it: a ring the shadow's size there.
        const p = sim.player;
        local(p.s, p.x, p.y, V);
        const t = V.sub(Lp).dot(U);
        if (t > wl) {
          const r = CFG.DOOR_WARD * t / wl, safe = shaded(sim, d);
          V.copy(Lp).addScaledVector(U, t);
          mark.matrix.lookAt(V, Lp, UP).setPosition(V).scale(S.set(r, r, r));
          mark.matrixWorldNeedsUpdate = true;
          mark.visible = true;
          if (safe) mark.material.color.setRGB(1.6, 1.8, 2.4).multiplyScalar(0.6);
          else mark.material.color.setRGB(2.8, 0.3, 0.2).multiplyScalar(Math.floor(clock * 16) % 2 ? 1 : 0.4);
        }
      }
    }

    // The rival's lance at the shutter: a line of light for a moment.
    if (lanceT > 0) {
      lanceT -= dt;
      fx.ribbon(2, (i, out) => { out.copy(i ? lanceAt.to : lanceAt.from); return Math.min(1, lanceT / 0.1); }, 0.5, PAL.emberHot, lanceAt.eye);
    }
  }

  // One-off things: the lance, sparks off the barrier, the shutter dropping.
  const F = new THREE.Vector3(), T = new THREE.Vector3();
  function consume(e, fx, eye) {
    if (e.type === 'lance' && e.door) {
      at(e.s - DOOR, e.x, e.y, F); at(e.to - DOOR - 0.8, e.tx + (Math.random() - 0.5) * 10, e.ty + (Math.random() - 0.5) * 6, T);
      lanceAt = { from: F.clone(), to: T.clone(), eye }; lanceT = 0.12;
      fx.flash(T, null, 3, PAL.emberHot, 0.15, 1.5); fx.sparks(T, null, 10, PAL.amber, 20, 0.1, 0.35);
    } else if (e.type === 'projectorout') {
      at(-3, e.x, e.y, V);
      fx.explosion(V, null, 5, PAL.violet); fx.sparks(V, null, 24, PAL.white, 30, 0.12, 0.5);
    } else if (e.type === 'projectorlit') {
      fx.flash(at(-3.6, e.x - Math.sign(e.x) * 3.5, 0, V), null, 4, PAL.violet, 0.2, 1.4);
    } else if (e.type === 'barrierdown') {
      barrierOn = 0;
      fx.ring(at(-3, 0, 0, V), null, 60, PAL.violet, 0.5, 1.2);
    } else if (e.type === 'barrierup') {
      barrierOn = 2.2;
      fx.flash(at(-3, 0, 0, V), null, 30, PAL.violet, 0.25, 1);
    } else if (e.type === 'efire' && e.battery) {
      const g = batteries[e.y > 0 ? 0 : 1];
      for (const m of g.muzzles) fx.flash(V.copy(m).applyMatrix4(g.head.matrixWorld), null, 2.4, PAL.emberHot, 0.1, 1.5);
    } else if (e.type === 'barfire') {
      for (let i = 0; i < 8; i++) fx.sparks(e.upright ? at(-1, e.at, room.y0 + Math.random() * (room.y1 - room.y0), V) : at(-1, room.x0 + Math.random() * (room.x1 - room.x0), e.at, V), null, 4, PAL.emberHot, 20, 0.12, 0.4);
    } else if (e.type === 'doorfalls') {
      fx.explosion(at(-2, 0, 0, V), null, 12, PAL.emberHot); fx.sparks(V, null, 40, PAL.amber, 40, 0.15, 0.7);
      for (const x of [-PX, PX]) fx.explosion(at(-3, x, 0, V), null, 6, PAL.violet);
    } else if (e.type === 'fighters') {
      for (const b of bays) b.open = Math.max(b.open, 0.3);
    }
  }
  // When the shutter lands: for the camera's jolt (render.js).
  const landed = () => fallT >= 1.3 && fallT - 1.3 < 0.05;
  return { root, animate, consume, landed, shutterAt: (out) => at(-16, 0, DECK + 1, out) };
}
