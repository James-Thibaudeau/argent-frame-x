// gallery.js — a viewer for the game's models, one at a time, in the game's
// own light and post-processing. Open gallery.html. The address can set the
// view: ?show=mech&weapon=3&back=2&shoulders=2&frame=4&blade=3&guard=1&hull=0.5&pose=run&yaw=140&tilt=10&dist=9
// &swing=1 swings the blade over and over; &swing=0.4 holds it that far through a swing.
// Standing, the guns are carried low; &aim=1 (or &fire=1) brings them up.
// &scene=<name> puts the mech or the rival in one of its cutscene poses (the
// rig's POSES: ?show=rival&scene=kneel, ?show=mech&scene=hang), taken up and
// let go over and over so the blend shows; &scene=all goes through them all in
// turn; &hold=1 keeps it. It is laid over pose=, so pose=fly shows it in the air.

import * as THREE from 'three';
import './sim.js';                       // before anything else of the game's: the bosses and the arena import each other
import { CFG } from './config.js';
import { bladePose } from './blade.js';
import { makeEnvironment, addLights } from './art/lighting.js';
import { createPost } from './art/post.js';
import { buildMech } from './art/mech.js';
import { buildRival } from './art/rival.js';
import { buildWalker, WALKER_MODELS } from './art/walker.js';
import { buildLoco, LOCO_MODELS } from './art/loco.js';
import { buildCrab, CRAB_MODELS } from './art/crab.js';
import { buildBattlecar, restingCar } from './art/battlecar.js';
import { solidMaterial } from './art/world.js';
import { walker } from './walker.js';
import { loco as engine } from './loco.js';
import { crab } from './crab.js';
import { createFx } from './art/fx.js';
import { makeStage, FOE_LOOKS } from './stage.js';
import { streetY } from './run.js';
import { loadModels, MECH_MODELS, RIVAL_MODELS, BOSS_MODELS, foeModels } from './art/models.js';
import { PAINT, FOE_MATS } from './art/materials.js';
import { createFoes, LOOKS } from './art/foes.js';
import { createLancers, LANCER_MODELS } from './art/lancer.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) ? Number(q.get(k)) : d);

// Which cutscene pose a rig is in at t (&scene=): held 3.5 seconds and let go
// for 1.5, or, for all, each in turn for 2.5 and then let go.
function scenePose(names, t) {
  const want = q.get('scene');
  if (!want) return null;
  if (want === 'all') { const k = t % (names.length * 2.5 + 1.5); return k < names.length * 2.5 ? names[Math.floor(k / 2.5)] : null; }
  return q.has('hold') || t % 5 < 3.5 ? want : null;
}

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04070d);
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.8;
addLights(scene);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
const post = createPost(renderer, scene, camera);

// A floor to stand on, faint.
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a0f16, roughness: 0.7, metalness: 0.2 }));
scene.add(floor);
scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0x1a8fa6 })));

// What can be shown: name -> () => { object, radius, floorY, update(dt, t, opts) }
const models = await loadModels([...MECH_MODELS, ...BOSS_MODELS, ...foeModels(), ...LANCER_MODELS], PAINT);
const SHOWS = {
  mech() {
    const mech = buildMech(models);
    let cycle = 0;
    const arm = { bladeT: 0, bladeN: 0 }, pose = {};
    return {
      object: mech.root, radius: 3.4, floorY: -2.5, rig: mech,
      update(dt, t, o) {
        mech.setLoadout(o);
        const run = o.pose === 'run', fly = o.pose === 'fly';
        if (run) cycle += dt * 50 / 4.5 * Math.PI;
        if (Math.floor(t * 4) !== Math.floor((t - dt) * 4) && o.fire) mech.kick();
        if (Math.floor(t / 2) !== Math.floor((t - dt) / 2) && o.fire) mech.volley();
        // A swing every second and a bit, or held part-way through one.
        if (o.swing > 0 && o.swing < 1) { arm.bladeT = CFG.BLADE_TIME * (1 - o.swing); arm.bladeN = 1; }
        else if (o.swing) { const k = t % 1.2; arm.bladeT = Math.max(0, CFG.BLADE_TIME - k); arm.bladeN = Math.floor(t / 1.2) + 1; }
        else arm.bladeT = 0;
        mech.animate({ dt, grounded: !fly, pitch: fly ? -0.5 : run ? -0.2 : -0.03, over: run ? 50 : 0, top: 50, dirA: 1, dirR: 0, cycle, thrust: fly ? 1.6 : 0.2, boost: o.boost, safe: o.safe, guard: o.guard, hull: o.hull, locked: o.locked, blade: bladePose(arm, pose), carry: run || fly || o.aim || o.fire ? 0 : 1 });
        mech.pose(scenePose(mech.POSES, t), dt);
      },
    };
  },
  // The rival's frame: standing, as it runs and flies in the duel, or in one
  // of its attacks' poses (pose=wind, rush, open, reel, shift or swarm); B
  // shows its second phase. pose=cut has it take up stage 6's great blade and
  // cut, over and over: drawn back, through, and back the other way; with
  // swing=0..1 it is held that far through. Its models are loaded when it is
  // first asked for.
  async rival() {
    const rival = buildRival(await loadModels(RIVAL_MODELS, PAINT));
    let cycle = 0;
    return {
      object: rival.root, radius: 4.4, floorY: -2.5, rig: rival,
      update(dt, t, o) {
        const run = o.pose === 'run', fly = o.pose === 'fly', cut = o.pose === 'cut', attack = ['wind', 'rush', 'open', 'reel', 'shift', 'swarm', 'cut'].includes(o.pose);
        rival.wield(cut);
        if (!run && !fly && !attack) { rival.stand(t); rival.pose(scenePose(rival.POSES, t), dt); return; }
        if (run) cycle += dt * 50 / 4.5 * Math.PI;
        // The cut's beat: drawn back, through to the right, held, and back again.
        let blade = -1, swing = false;
        if (cut && o.swing > 0 && o.swing < 1) blade = 2 * o.swing - 1;
        else if (cut) {
          const k = t % 2.6;
          if (k < 0.9) blade = -1;
          else if (k < 1.1) { blade = -1 + 2 * (k - 0.9) / 0.2; swing = true; }
          else if (k < 1.6) blade = 1;
          else if (k < 1.8) { blade = 1 - 2 * (k - 1.6) / 0.2; swing = true; }
          else blade = -1;
        }
        rival.animate({
          dt, grounded: run || o.pose === 'wind' || o.pose === 'open' || o.pose === 'shift' || cut, ahead: run ? 50 : fly ? 38 : 0, across: 0, climb: 0, top: 50, cycle, wait: false,
          pose: attack ? o.pose : null, charge: 1, rise: 0, second: !!o.boost, blade, swing,
        });
        rival.pose(scenePose(rival.POSES, t), dt);
      },
    };
  },
};
// Stage 3's giant, walking on the spot as the simulation walks it, or, with
// pose=stand, standing; pose=fall shoots two of its legs away, and then the core
// of it as it lies there, over and over; pose=down leaves it lying there.
// Its models are loaded when it is first asked for.
SHOWS.walker = async () => {
  const loaded = await loadModels(WALKER_MODELS, PAINT), stage = makeStage(1, { arena: 'plaza' }), a = stage.arena;
  const sim = { stage, seed: 1, threat: 0, pace: 1, nextId: 1, events: [], enemies: [], target: null, arenaObstacles: [], waves: [], pulse: null, beam: null, player: { s: a.cs, x: 0, y: a.floorY + 12, inv: 1 } };
  // It only walks here: its attacks are for the plaza.
  const fresh = () => { const b = walker.spawn(sim, a); b.actT = Infinity; return b; };
  let w = fresh(), since = 0;
  const rig = buildWalker(loaded, { up: new THREE.Vector3(0, 1, 0), spot: (s, x, y, out) => out.set(x - w.x, y - a.floorY, w.s - s) });
  const fx = createFx(scene);
  return {
    object: rig.root, radius: 34, floorY: 0, ground: 6, lookY: 20,
    update(dt, t, o) {
      since += dt;
      const falls = o.pose === 'fall' || o.pose === 'down';
      if (falls && since > 2 && w.legs[0].hp > 0) w.legs[0].hp = 0;
      if (falls && since > 5) w.legs[3].hp = 0;
      if (w.ai === 'down') { w.actT = Infinity; sim.enemies.length = 0; }
      if (o.pose === 'fall' && since > 14) w.core.hp = 0;
      if (o.pose === 'fall' && since > 19) { w = fresh(); since = 0; }
      if (o.pose !== 'stand') for (let k = dt; k > 0; k -= 1 / 120) (w.core && w.core.hp <= 0 ? walker.leave : walker.step)(sim, w, Math.min(k, 1 / 120));
      sim.events.length = 0;
      rig.animate(w, dt, a.floorY, fx);
      fx.update(dt);
    },
  };
};
// Stage 5's engine, running: its gun turning round, and its hood opening and
// shutting over it. pose=stand holds it shut and still, and pose=open open,
// its gun turned to its right; pose=fly gives it a vent scalding along its
// back; &boost=1 makes it the wreck.
SHOWS.engine = async () => {
  const loaded = await loadModels(LOCO_MODELS, PAINT), stage = makeStage(1, { arena: 'storm' }), a = stage.arena;
  const sim = { stage, seed: 1, threat: 0, pace: 1, nextId: 1, events: [], enemies: [], target: null, lines: [], arenaObstacles: [], player: { s: a.cs, x: 40, y: a.floorY + 12, inv: 1 } };
  const L = engine.spawn(sim, a), h = L.hull, fx = createFx(scene);
  const rig = buildLoco(loaded, { up: new THREE.Vector3(0, 1, 0), spot: (s, x, y, out) => out.set(x - h.x, y - a.floorY, h.s - s) });
  return {
    object: rig.root, radius: 30, floorY: 0, ground: 5, lookY: 6,
    update(dt, t, o) {
      const held = o.pose === 'open', going = o.pose !== 'stand' && !held, a0 = going ? t * 0.4 : held ? Math.PI / 2 : 0, cycle = (t % 8) / 8;
      L.look.s = -Math.cos(a0); L.look.x = Math.sin(a0);
      L.pitch = going ? 0.18 * Math.sin(t * 0.7) : 0;
      L.hood = held ? 1 : going ? Math.min(1, Math.max(0, Math.sin(cycle * Math.PI) * 2.2 - 0.6)) : 0;
      L.gun.proof = L.hood < 1;
      L.blown = !!o.boost; L.sand = o.boost ? 0 : 1;
      L.vent = o.pose === 'fly' ? { side: Math.floor(t / 3) % 3 - 1, state: t % 3 > 1.5 ? 'scald' : 'mark', k: (t % 1.5) / 1.5 } : null;
      rig.animate(L, dt, fx, camera.position);
      fx.update(dt);
    },
  };
};
// Stage 6's crab, let down off its cables onto the floor and stepping round
// after something going round it, its claws on that. pose=stand holds it
// still once it is down; pose=open takes its claws off and opens its face,
// held in its cables. It does not attack here.
SHOWS.crab = async () => {
  const loaded = await loadModels(CRAB_MODELS, PAINT), stage = makeStage(1, { arena: 'core' }), a = stage.arena;
  const mech = { s: a.cs + 75, x: a.cx, y: a.floorY + 14, vs: 0, vx: 0, vy: 0, power: true, inv: 1, hull: 6, riding: null };
  const sim = { stage, seed: 1, threat: 0, pace: 1, nextId: 1, state: 'play', mode: 'arena', events: [], enemies: [], target: null, lines: [], eShots: [], pickups: [], arenaObstacles: [...a.cover], player: mech };
  const fresh = () => { sim.enemies = []; sim.lines = []; sim.arenaObstacles = [...a.cover]; const c = crab.spawn(sim, a); sim.boss = c; sim.enemies.push(...c.parts); return c; };
  let c = fresh(), was = state.pose;
  const fx = createFx(scene);
  const rig = buildCrab(loaded, { up: new THREE.Vector3(0, 1, 0), arena: a, spot: (s, x, y, out) => out.set(x - a.cx, y - a.floorY, a.cs - s), placeAt: (s, x, y, m) => m.makeTranslation(x - a.cx, y - a.floorY, a.cs - s) });
  const at = new THREE.Vector3();
  return {
    object: rig.root, radius: 40, floorY: 0, ground: 7, lookY: 12,
    update(dt, t, o) {
      if (o.pose !== was) { c = fresh(); was = o.pose; }
      const a0 = o.pose === 'stand' ? 0 : t * 0.25;
      mech.s = a.cs + Math.cos(a0) * 75; mech.x = a.cx + Math.sin(a0) * 75;
      if (o.pose === 'open' && c.landed && c.claws.some((e) => !e.gone)) sim.enemies = sim.enemies.filter((e) => e.type !== 'claw');
      const still = o.pose === 'stand' && c.landed && c.ai === 'fight';
      for (let k = dt; k > 0 && !still; k -= 1 / 120) {
        crab.step(sim, c, Math.min(k, 1 / 120));
        c.act = 'rest'; c.actT = 1e9; c.attack = null; c.miteT = 1e9; c.laser = null;
        for (const L of c.lines) L.len = 0;
      }
      sim.events.length = 0; sim.eShots.length = 0;
      rig.animate(c, dt, fx, at.set(mech.x - a.cx, mech.y - a.floorY, a.cs - mech.s));
      rig.marks(c, dt, t, fx);
      fx.update(dt);
    },
  };
};
// Stage 5's battle car: its weapons out, the ports' guns turning after
// something going up and down along its side, a ram marked and punching, over
// and over, and the racks' tubes warming. pose=stand shows it shut up;
// pose=down shows its weapons gone and burning; &boost=1 makes it the wreck.
SHOWS.battlecar = async () => {
  const stage = makeStage(1, { path: 'train' }), h = stage.holds[0];
  const car = restingCar(h), mid = h.car + CFG.CAR_LONG / 2, floor = h.sand, fx = createFx(scene);
  const rig = buildBattlecar({ solidMat: solidMaterial(renderer), up: new THREE.Vector3(0, 1, 0), spot: (s, x, y, out) => out.set(x, y - floor, mid - s) });
  const mech = { s: mid, x: car.side + 30, y: h.sand + 20 };
  return {
    object: rig.root, radius: 110, floorY: 0, ground: 5, lookY: 14,
    update(dt, t, o) {
      const out = o.pose === 'stand' ? 0 : 1;
      mech.s = mid + 80 * Math.sin(t * 0.3);
      mech.y = h.sand + 20 + 10 * Math.sin(t * 0.7);
      for (const e of car.parts) { e.out = out; e.gone = o.pose === 'down'; e.flash = 0; }
      for (const e of car.ports) {
        const ds = mech.s - e.s, dx = mech.x - car.side, dy = mech.y - e.y;
        e.yaw = Math.atan2(ds, dx); e.pitch = Math.atan2(dy, Math.hypot(ds, dx));
      }
      const k = t % 3;
      car.rams.forEach((e, i) => {
        const at = (k + i * 1.5) % 3;
        e.state = !out ? 'shut' : at < 0.9 ? 'mark' : at < 1.1 ? 'punch' : at < 2.2 ? 'out' : at < 2.6 ? 'back' : 'shut';
        e.stateT = e.state === 'mark' ? CFG.CAR_RAM_WARN * (1 - at / 0.9) : 0;
        e.out = { punch: (at - 0.9) / 0.2, out: 1, back: 1 - (at - 2.2) / 0.4 }[e.state] || 0;
      });
      for (const e of car.racks) e.warm = out ? 0.5 + 0.5 * Math.sin(t * 2) : 0;
      car.state = out ? 'volley' : 'rest'; car.from = car.ports[1]; car.stateT = (t % 2) * CFG.CAR_VOLLEY_AIM; car.firing = false;
      car.blown = !!o.boost;
      rig.animate(car, dt, fx);
      fx.update(dt);
    },
  };
};
// Enemies, shown one at a time as plain meshes.
const foes = createFoes(scene, models);
// One look, at the size the game draws it: a turret's head on its post.
const foe = (look, kind) => {
  const g = new THREE.Group(), k = LOOKS[look].size;
  const add = (name, scale, y = 0) => {
    for (const [geo, mat] of [[models[name].hull, FOE_MATS.armor], [models[name].glow, FOE_MATS.glow]]) {
      if (!geo) continue;
      const m = new THREE.Mesh(geo, mat);
      m.scale.copy(scale); m.position.y = y;
      g.add(m);
    }
  };
  add(`foe_${look}`, new THREE.Vector3(k, k, k));
  if (kind === 'turret') add('foe_post', new THREE.Vector3(1.75, 1.68, 1.75), -0.42);
  return g;
};
const ROOM = { flyer: [5.4, -2.4], gunship: [8, -3.4], turret: [4.6, -2.1], mine: [3, -2.6] };   // each kind's radius, and its floor
for (const kind in FOE_LOOKS) {
  for (const look of FOE_LOOKS[kind]) SHOWS[look] = () => ({ object: foe(look, kind), radius: ROOM[kind][0], floorY: ROOM[kind][1], update() {} });
}
// All of them at once: ?show=foes. The mines and turrets in front, the flyers
// behind them, the gunships at the back.
SHOWS.foes = () => {
  const g = new THREE.Group(), GAP = { flyer: 10.5, gunship: 16, turret: 8, mine: 6.5 }, ROW = { flyer: 1, gunship: 17, turret: -13, mine: -13 }, MID = { turret: -13, mine: 12 };
  for (const kind in FOE_LOOKS) {
    FOE_LOOKS[kind].forEach((look, i, list) => {
      const one = foe(look, kind);
      one.position.set((MID[kind] || 0) - (i - (list.length - 1) / 2) * GAP[kind], kind === 'turret' ? -1.4 : 0, ROW[kind]);
      g.add(one);
    });
  }
  return { object: g, radius: 24, floorY: -3.5, ground: 4.5, tilt: 0.6, yaw: Math.PI, update() {} };
};
// A lancer, going through a wind-up, a thrust and what comes after, over and
// over, with its strip on the floor; pose=stand, or wind, thrust, spent or
// reel, holds it at that, and pose=wall is three of a roadblock.
SHOWS.lancer = () => {
  const stage = makeStage(1, { path: 'street' }), S = 800, street = streetY(stage, S), white = new THREE.Color(1, 1, 1);
  const placeAt = (s, x, y, m) => m.makeTranslation(x, y - street, S - s);
  const set = createLancers(scene, foes, { placeAt, spot: (s, x, y, out) => out.set(x, y - street, S - s) });
  const fx = createFx(scene), one = (x, wall) => ({ type: 'lancer', id: 1 + Math.abs(x), s: S, x, wall, act: 'stand', t: 0, dir: { s: -1, x: 0 }, locked: false, pace: 1 });
  const lone = [one(0, false)], wall = [-1, 0, 1].map((i) => one(i * CFG.ROADBLOCK_STEP, true));
  const HOLD = { stand: 0, wind: 0.8 + CFG.LANCER_WIND * 0.8, thrust: 0.8 + CFG.LANCER_WIND + CFG.LANCER_THRUST * 0.6, spent: 2, reel: 2.8 };
  const object = new THREE.Group();
  return {
    object, radius: 3.6, floorY: 0, lookY: 2.2,
    update(dt, t, o) {
      const k = o.pose in HOLD && (o.pose !== 'stand' || q.has('pose')) ? HOLD[o.pose] : t % 3.2, e = lone[0], list = o.pose === 'wall' ? wall : lone, w = k - 0.8, out = w - CFG.LANCER_WIND;
      e.act = w < 0 ? 'stand' : out < 0 ? 'wind' : out < CFG.LANCER_THRUST ? 'thrust' : k < 2.4 ? 'spent' : 'reel';
      e.t = e.act === 'wind' ? -out : e.act === 'thrust' ? CFG.LANCER_THRUST - out : 0;
      e.locked = out > -CFG.LANCER_LOCK;
      if (!e.locked) { const a = 0.4 * Math.sin(t * 2); e.dir.s = -Math.cos(a); e.dir.x = Math.sin(a); }
      foes.begin();
      for (const q of list) set.put(q, street, t, white, 1, 1, fx, camera.position);
      foes.end();
      set.marks({ stage, enemies: list }, t, fx, camera.position);
      fx.update(dt);
    },
  };
};
SHOWS.boss = () => {
  const b = foes.boss, fake = { ai: 'idle', attack: 'volley', charge: 0, phase: 1, flash: 0 };
  b.root.visible = true;
  return {
    object: b.root, radius: 12, floorY: -9,
    update(dt, t, o) {
      // Cycles through its wind-ups; B shows the second phase.
      const k = (t % 9) / 3, i = Math.floor(k);
      fake.attack = ['volley', 'cross', 'beam'][i];
      fake.ai = k - i > 0.45 ? 'windup' : 'idle';
      fake.charge = Math.max(0, (k - i - 0.45) / 0.55);
      fake.phase = o.boost ? 2 : 1;
      b.update(fake, dt);
    },
  };
};
for (const kind of ['power', 'repair']) {
  SHOWS[kind] = () => {
    const p = foes.pickups[kind][0];
    p.root.visible = true; p.root.matrixAutoUpdate = true;
    return { object: p.root, radius: 1.8, floorY: -2, update(dt, t) { p.spin(t); } };
  };
}

const state = { show: q.get('show') || 'mech', weapon: num('weapon', 1), back: num('back', 1), shoulders: num('shoulders', 1), locked: num('locked', 0), frame: num('frame', 1), blade: num('blade', 1), swing: num('swing', 0), guard: num('guard', 0), hull: num('hull', 1), pose: q.get('pose') || 'stand', boost: num('boost', 0), safe: num('safe', 0), fire: num('fire', 0), aim: num('aim', 0) };
const view = { yaw: num('yaw', 150) * Math.PI / 180, tilt: num('tilt', 8) * Math.PI / 180, dist: num('dist', 0), spin: num('spin', 0) };
let current = null;

async function show(name) {
  if (current) scene.remove(current.object);
  current = await SHOWS[name]();
  scene.add(current.object);
  floor.position.y = current.floorY;
  floor.scale.setScalar(current.ground || 1);
  scene.children.find((c) => c.isLineSegments).position.y = current.floorY + 0.01;
  if (!view.dist || name !== state.show) view.dist = current.radius * 3.4;
  // A show may say where it is best seen from, where the address does not.
  if (current.tilt !== undefined && !q.has('tilt')) view.tilt = current.tilt;
  if (current.yaw !== undefined && !q.has('yaw')) view.yaw = current.yaw;
  state.show = name;
  const bar = document.getElementById('bar');
  bar.innerHTML = Object.keys(SHOWS).map((k) => `<a href="?show=${k}" class="${k === name ? 'on' : ''}">${k}</a>`).join('');
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; });
window.addEventListener('pointerup', () => { drag = null; });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  view.yaw -= (e.clientX - drag[0]) * 0.008; view.tilt = Math.max(-1.3, Math.min(1.4, view.tilt + (e.clientY - drag[1]) * 0.006));
  drag = [e.clientX, e.clientY];
});
canvas.addEventListener('wheel', (e) => { view.dist *= Math.exp(e.deltaY * 0.001); e.preventDefault(); }, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') state.weapon = 1; else if (e.code === 'Digit2') state.weapon = 2; else if (e.code === 'Digit3') state.weapon = 3;
  else if (e.code === 'KeyF') state.pose = 'fly'; else if (e.code === 'KeyS') state.pose = 'stand'; else if (e.code === 'KeyR') state.pose = 'run';
  else if (e.code === 'KeyB') state.boost = state.boost ? 0 : 1;
  else if (e.code === 'KeyA') state.aim = state.aim ? 0 : 1;
  else if (e.code === 'KeyU') state.back = state.back % 4 + 1;
  else if (e.code === 'KeyL') state.shoulders = state.shoulders % 2 + 1;
  else if (e.code === 'KeyO') state.locked = state.locked ? 0 : 1;
  else if (e.code === 'KeyM') state.frame = state.frame % 4 + 1;
  else if (e.code === 'KeyG') state.guard = state.guard ? 0 : 1;
  else if (e.code === 'KeyP') state.hull = state.hull > 0.2 ? state.hull - 1 / 6 : 1;
  else if (e.code === 'KeyX') state.swing = state.swing ? 0 : 1;
  else if (e.code === 'KeyE') state.blade = state.blade % 3 + 1;
});

let last = performance.now(), t = 0;
function frame(now) {
  requestAnimationFrame(frame);
  draw(Math.min(0.1, (now - last) / 1000));
  last = now;
}
// One picture, dt seconds on from the last. (Also window.gallery.draw, to step
// it by hand where the page is given no frames of its own.)
function draw(dt) {
  t += dt;
  if (!current) return;
  view.yaw += view.spin * dt;
  current.update(dt, t, state);
  const c = Math.cos(view.tilt);
  const high = num('lookY', current.lookY || 0);
  camera.position.set(Math.sin(view.yaw) * c * view.dist, Math.sin(view.tilt) * view.dist + high, Math.cos(view.yaw) * c * view.dist);
  camera.lookAt(0, high || -0.3, 0);
  post.render(dt);
}

resize();
await show(SHOWS[state.show] ? state.show : 'mech');
requestAnimationFrame(frame);
window.gallery = { state, view, scene, camera, renderer, show, draw, get rig() { return current && current.rig; } };
