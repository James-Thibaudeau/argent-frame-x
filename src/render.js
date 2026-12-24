// render.js — puts the picture together each frame: places the mech, the
// enemies, the boss, pickups and shots where the simulation says they are,
// turns its events into effects, draws the reticle, laser locks, the blade's cut, danger rings and
// drop-line, and runs the cameras (chase, side-on, the arena's lock-on, a
// slow orbit for the title, and a closer one for the hangar). The models,
// scenery, effects and post-processing themselves live in src/art. Reads the
// simulation; never changes it. While a cutscene is up (scene.js) the camera is
// the scene's, and it poses the mech's and the rival's rigs.

import * as THREE from 'three';

import { CFG } from './config.js';
import { FLOOR_MARGIN } from './stage.js';
import { crossing } from './sim.js';
import { trainSpeed } from './track.js';
import { approach } from './arena.js';
import { locksOn } from './lasers.js';
import { bladePose, wouldCut } from './blade.js';
import { hullOf, inFootprint, tooFar } from './body.js';
import { makeEnvironment, addLights } from './art/lighting.js';
import { createPost } from './art/post.js';
import { loadModels, MECH_MODELS, RIVAL_MODELS, BOSS_MODELS, foeModels } from './art/models.js';
import { PAINT, PAL } from './art/materials.js';
import { buildMech } from './art/mech.js';
import { buildRival } from './art/rival.js';
import { buildWalker, WALKER_MODELS } from './art/walker.js';
import { buildLoco, LOCO_MODELS } from './art/loco.js';
import { buildCrab, CRAB_MODELS } from './art/crab.js';
import { standing } from './loco.js';
import { buildBattlecar, restingCar } from './art/battlecar.js';
import { buildDoor } from './art/door.js';
import { DECK } from './art/rock.js';
import { createFoes, LOOKS } from './art/foes.js';
import { createWorld } from './art/world.js';
import { createFx } from './art/fx.js';
import { PLACE, UNDER } from './art/smoke.js';
import { createDebris } from './art/debris.js';
import { createTrail } from './art/trail.js';
import { createDrift, driftAt, DRIFTS } from './art/drift.js';
import { createGuns } from './art/guns.js';
import { createCut } from './art/cut.js';
import { bladeAngle } from './dish.js';
import { cameraOf, moveOf } from './scene.js';
import { createLancers, LANCER_MODELS } from './art/lancer.js';
import { createFalls } from './art/falls.js';
import { createShock } from './art/shock.js';
import { createFire } from './art/fire.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const smooth = (k) => k * k * (3 - 2 * k);
const END_FADE = 2.6;        // seconds the last picture takes to come up out of black

const COL = {
  sky: 0x04070d,
  player: new THREE.Color(0.25, 1.5, 2.1),
  shot: new THREE.Color(0.45, 1.7, 2.3),
  lance: new THREE.Color(1.9, 1.5, 2.8),
  charged: new THREE.Color(1.5, 2.6, 2.9),
  rival: new THREE.Color(2.6, 0.9, 0.3),       // the rival's lance beside the mech (companion.js)
  laser: new THREE.Color(0.34, 0.62, 2.7),
  foeLaser: new THREE.Color(2.6, 0.62, 0.16),
  foeLaserLost: new THREE.Color(0.7, 0.2, 0.1),
  missile: new THREE.Color(1.5, 0.78, 0.34),
  missileLost: new THREE.Color(0.4, 0.26, 0.2),
  lock: new THREE.Color(0.5, 0.75, 2.0),
  lockFull: new THREE.Color(1.0, 1.2, 2.2),
  laserHot: new THREE.Color(1.3, 1.7, 3.0),
  blade: PAL.blade,
  bladeHot: new THREE.Color(1.6, 3.0, 2.3),
  enemyShot: new THREE.Color(2.6, 0.5, 0.9),
  enemyHalo: new THREE.Color(0.8, 0.1, 0.28),
  danger: new THREE.Color(2.2, 0.25, 0.2),
  white: new THREE.Color(1, 1, 1),
  hot: new THREE.Color(7, 7, 7),
  dust: new THREE.Color(0.35, 0.6, 0.7),
  sandSmoke: new THREE.Color(0.32, 0.2, 0.13),
  wet: new THREE.Color(0.16, 0.2, 0.24),
  rock: new THREE.Color(0.2, 0.15, 0.12),     // a stone of stage 6's rockfall, in pieces
};
const KILL_COLOR = { flyer: PAL.ember, gunship: PAL.emberHot, mine: PAL.ember, turret: PAL.violet, boss: PAL.violet, leg: PAL.ember };
const KILL_SIZE = { flyer: 2.4, gunship: 4.6, mine: 2.2, turret: 2.6, leg: 4 };
// Variants (see sim.js): how their paint and lamps differ, and how much bigger they are.
const TRAIL = 0.36;          // seconds a laser's trail hangs in the air...
const SMOKE = 0.6;           // ...and a missile's
const SLASH_FADE = 0.16;     // ...and the blade's cut, once it is through
const MARKS = 48;            // wedges at once: the lasers' locks, and what the blade would cut
// What is drawn over everything (the reticle, locks, danger rings) still writes
// its depth, so the heat haze (src/art/post.js) knows it is near and leaves it be.
const ON_TOP = { depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true };
const SHOULDER = [3.6, 1.3];  // against a boss the mech's own size the arena's camera stands this far to the right, and this much higher
// Held at a fight on the path, the camera turns with the mech to face the car:
// this far behind it and above it, looking this far past it, and leaning along
// the car towards what it is locked on, up to HELD_LEAN.
const HELD_BACK = 17, HELD_LIFT = 5, HELD_LOOK = 40, HELD_LEAN = 22;
const CAM_OUT = 0.9;         // seconds the camera takes from where the arena's stood to the path's, when the mech goes on out of an arena
const CAM_TURN = [5.5, 8];   // the most the arena's camera swings round, radians a second: boss close by, boss far off.
                             // Quick enough to find the rival again while it is still open after a rush has gone by.
const VARIANT = {
  armoured: { tint: new THREE.Color(1.5, 1.75, 2.3), lamp: 1, size: 1.14 },
  elite: { tint: new THREE.Color(2.6, 1.7, 0.6), lamp: 1.9, size: 1.14 },
};

// graphics: the tier of the picture, or 'auto' (src/art/quality.js).
export async function createView(canvas, stage, rail, { graphics = 'auto' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.sky);
  scene.fog = new THREE.Fog(COL.sky, 180, 1300);
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.75;
  const lights = addLights(scene);

  const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 6000);

  // The rival's frame and the walker are loaded only where they are fought.
  // The relay hall's fight is the rival's too, and its fins are its vanes. So
  // is the duel at stage 6's dish (dished), with its great blade. A stage may
  // have more than one arena (stage 6's dish and core): each is built for.
  const arenaOf = (f) => stage.arenas.find(f) || null;
  const duelA = arenaOf((a) => a.boss === 'rival' || a.boss === 'hall'), stalkA = arenaOf((a) => a.boss === 'walker');
  const locoA = arenaOf((a) => a.boss === 'loco'), coreA = arenaOf((a) => a.boss === 'crab');
  const halled = !!arenaOf((a) => a.boss === 'hall'), duel = !!duelA;
  const dished = !!arenaOf((a) => a.duel === 'dish');
  const stalked = !!stalkA, running = stage.sections.some((q) => q.foot);
  const engined = !!locoA, cored = !!coreA;
  // A fight on the path: the battle car, where the stage lays it, or stage 6's
  // hangar door. The rival flies stage 6's seam with the mech (companion), with
  // its great blade, and fights at the door beside it, its fins its ward.
  const carHold = (stage.holds || []).find((h) => h.boss === 'battlecar') || null;
  const doorHold = (stage.holds || []).find((h) => h.boss === 'door') || null;
  const companion = stage.companion !== null || !!doorHold, great = dished || companion;
  const models = await loadModels([...MECH_MODELS, ...BOSS_MODELS, ...foeModels(stage.foes), ...(duel || companion ? RIVAL_MODELS : []), ...(stalked ? WALKER_MODELS : []), ...(running ? LANCER_MODELS : []), ...(engined ? LOCO_MODELS : []), ...(cored ? CRAB_MODELS : [])], PAINT);
  const world = createWorld(scene, stage, rail, renderer, lights);
  const { placeAt, floorY } = world, spot = world.world;
  // The picture is made there: light, shadow, reflections, and all that is done to it after (src/art/post.js).
  const post = createPost(renderer, scene, camera, { lights, scenery: world.scenery, wanted: graphics }), picture = { at: new THREE.Vector3(), place: '', closed: false };
  // What is put out of sight for the last picture, to be put back after it is drawn.
  const unseen = [];
  const foes = createFoes(scene, models);
  const fx = createFx(scene, stage.sea), debris = createDebris(scene, fx.smoke);
  for (const name of foeModels(stage.foes)) if (models[name] && name !== 'foe_post') debris.stock(name.slice(4), models[name].hull, 6);
  // A boss's end throws plates of the boss itself: the biggest thing it is made
  // of, broken up. (What is no boss's, as a relay, goes by the warden's blades.)
  debris.stock('plates', (models.walker_hull || models.loco_hull || models.crab_shell || models.boss_blade).hull, 8);
  if (stage.arenas.some((a) => a.boss === 'warden')) debris.stock('warden', foes.boss.whole(), 14);
  const plates = (at, many, r, e, vel = null) => debris.scatter('plates', at, vel, Math.ceil(many * post.quality.pieces), r, { ...underfoot(e), speed: 16 + r * 5, smokes: 1 + (many >> 2) });
  // The arena the run is at: the stage's first, until the mech goes on to the next.
  let A = stage.arena;

  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), SC = new THREE.Vector3(), W = [0, 0, 0];
  const QF = new THREE.Quaternion(), QS = new THREE.Quaternion();
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), VEL = new THREE.Vector3(), PUSH = new THREE.Vector3();
  const upV = new THREE.Vector3();          // up in the arena
  const pathUp = new THREE.Vector3();       // up where the mech is on the path
  placeAt(A.cs, A.cx, 0, M); upV.setFromMatrixColumn(M, 1);

  // --- The mech ---------------------------------------------------------------
  const mech = buildMech(models), trail = createTrail(fx, mech, spot);
  mech.root.matrixAutoUpdate = false;
  mech.root.userData.sharp = true;           // what is steered is never smeared
  scene.add(mech.root);

  // --- The rival's frame, where it is the boss ---------------------------------
  const rival = duel || companion ? buildRival(models) : null;
  if (rival) { rival.root.matrixAutoUpdate = false; rival.root.visible = false; scene.add(rival.root); rival.wield(great); }
  const giant = stalked ? buildWalker(models, { spot, up: upV }) : null;
  if (giant) { giant.root.visible = false; scene.add(giant.root); }
  const engine = engined ? buildLoco(models, { spot, up: upV }) : null;
  if (engine) { engine.root.visible = false; scene.add(engine.root); }
  const crab = cored ? buildCrab(models, { spot, placeAt, up: upV, arena: coreA }) : null;
  if (crab) { crab.root.visible = false; scene.add(crab.root); }
  // Before its fight, the engine as it stands at the head of its train, on a
  // stage whose train runs on through the gate to it (stage 5's): drawn from
  // the path once the mech is ENGINE_SEEN short of the gate, so that the train
  // is unbroken from the path into the storm.
  const unfought = engined && (stage.cars || []).some((c) => c.s1 > locoA.entryS) ? standing(locoA) : null, ENGINE_SEEN = 1000;
  const battle = carHold ? buildBattlecar({ solidMat: world.solidMat, spot, up: pathUp }) : null;
  // The battle car before it is fought, where the stage lays it, or on the
  // approach as far short of that as the rest of the train is drawn (stage.lag).
  let carAtRest = carHold ? restingCar(carHold) : null, restLag = 0;
  if (battle) scene.add(battle.root);
  const doorArt = doorHold ? buildDoor({ solidMat: world.solidMat, placeAt, hold: doorHold }) : null;
  if (doorArt) scene.add(doorArt.root);
  // What is in the way of a run: the lancers, and what comes down on the street.
  const lancers = running ? createLancers(scene, foes, { placeAt, spot }) : null, falls = running ? createFalls(scene, foes, { placeAt, spot }) : null;
  const guns = duel ? createGuns(scene, duelA, { placeAt, spot }) : null;
  const cutFan = dished ? createCut(scene, { spot, up: upV }) : null;
  const shock = stalked ? createShock(scene, stalkA, { placeAt, spot }) : null;
  // A stage with a way out from its arena has the fire behind on it.
  const fire = stage.out ? createFire(scene, stage, { placeAt, spot }) : null;
  // The hall's fins: the rival's four vanes, each drawn on its own while it is
  // off its back. The lines they lock and fire down are beams of their own.
  // The rival has them at the dish as well, and at the hangar door.
  const fins = halled || dished || doorHold ? [0, 1, 2, 3].map(() => {
    const g = new THREE.Group();
    for (const bin of ['armor', 'frame', 'glow']) if (models.rival_back[bin]) g.add(new THREE.Mesh(models.rival_back[bin], rival.mats[bin]));
    g.matrixAutoUpdate = false; g.visible = false;
    scene.add(g);
    return g;
  }) : null;
  const finTip = rival ? rival.tip.clone().normalize() : null, finLen = rival ? rival.tip.length() : 1;
  const FIN_SCALE = 0.95;

  // Drop-line and ring: where the mech is over the floor.
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const drop = new THREE.Line(dropGeo, new THREE.LineBasicMaterial({ color: COL.player, transparent: true, opacity: 0.3 }));
  drop.frustumCulled = false;
  const shadow = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.25, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COL.player, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.matrixAutoUpdate = shade.matrixAutoUpdate = false;
  scene.add(drop, shadow, shade);

  // --- Instanced things ---------------------------------------------------------
  const instanced = (geo, mat, max) => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.count = 0; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, COL.white);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    return m;
  };
  const glowMat = (extra = {}) => new THREE.MeshBasicMaterial({ color: 0xffffff, ...extra });
  // A bolt: a long splinter of light, pointing down local -Z.
  const SPLINTER = 2.7;                    // from its middle to its tip
  const pShots = instanced(new THREE.OctahedronGeometry(1, 0).scale(0.15, 0.15, SPLINTER), glowMat(), 160);
  const eShots = instanced(new THREE.IcosahedronGeometry(0.5, 1), glowMat(), 512);
  const missiles = instanced(new THREE.OctahedronGeometry(1, 0).scale(0.3, 0.3, 1.5), new THREE.MeshBasicMaterial({ color: 0xd9d2c8, fog: false }), 64);
  // Drawn with the light, not with what is solid: neither smeared by the motion
  // blur nor dragged by the anti-aliasing, so they can be read at speed.
  for (const m of [pShots, eShots, missiles]) m.material.userData.late = true;
  const rings = instanced(new THREE.RingGeometry(0.93, 1, 40), glowMat({ transparent: true, ...ON_TOP, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 96);
  rings.renderOrder = 5;
  // Laser locks: round each target a run of small wedges pointing in, one for each lock.
  const wedge = new THREE.CircleGeometry(0.34, 3).scale(1, 0.8, 1).rotateZ(Math.PI);
  const lockMarks = instanced(wedge, glowMat({ transparent: true, ...ON_TOP, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), MARKS);
  lockMarks.renderOrder = 6;
  const TMP = new THREE.Color(), FOE_TINT = new THREE.Color();
  const done = (mesh, n) => { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

  // The boss's beam: a unit cylinder along local -Z, stretched to fit, with a white core.
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
  const beamMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat()), beamCore = new THREE.Mesh(beamGeo, beamMat());
  for (const m of [beamMesh, beamCore]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; scene.add(m); }
  // The fins' lines (sim.lines): the same, one each, and a core for when they
  // fire. The engine's gun has two at most, in its second phase.
  const finLines = halled || dished || engined ? [0, 1, 2, 3].slice(0, engined ? 2 : 4).map(() => {
    const line = new THREE.Mesh(beamGeo, beamMat()), core = new THREE.Mesh(beamGeo, beamMat());
    for (const m of [line, core]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; scene.add(m); }
    return { line, core };
  }) : [];
  // The engine's gun's lines: thin while it follows the mech, blinking once
  // locked, and once it has fired the shell's way, fading. Where it ends is
  // where the shell will burst, if it meets nothing first: that is marked.
  // V1 and V3 are its two ends.
  function gunLine(L, line, core) {
    const shell = L.state === 'shell', k = shell ? Math.max(0, 1 - L.t / 0.5) : 0, blink = Math.floor(clock * 20) % 2 ? 1 : 0.4;
    const r = shell ? 0.05 + 0.1 * k : L.state === 'lock' ? 0.14 : 0.06;
    line.matrix.identity().lookAt(V1, V3, upV).setPosition(V1).scale(SC.set(r, r, V2.copy(V3).sub(V1).length()));
    line.matrixWorldNeedsUpdate = true;
    core.visible = false;
    if (shell) line.material.color.setRGB(1.8, 0.7, 0.3).multiplyScalar(k);
    else if (L.state === 'lock') line.material.color.setRGB(2.4, 0.45, 0.15).multiplyScalar(blink);
    else line.material.color.setRGB(0.9, 0.18, 0.06);
    if (!shell) fx.glow(V3, L.state === 'lock' ? 1.4 : 0.8, PAL.ember, L.state === 'lock' ? 0.35 * blink : 0.12);
  }

  // --- Reticle --------------------------------------------------------------
  const reticleMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, ...ON_TOP, side: THREE.DoubleSide });
  const nearRing = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40), reticleMat(COL.player));
  const farRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), reticleMat(COL.player));
  const lockMark = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.42, 4), reticleMat(new THREE.Color(2.4, 2.0, 0.5)));
  for (const m of [nearRing, farRing, lockMark]) { m.matrixAutoUpdate = false; m.renderOrder = 6; m.frustumCulled = false; scene.add(m); }
  // What a cutscene leaves out of the picture: shots in the air, and what the
  // HUD draws in the world.
  const NOT_IN_SCENES = [pShots, eShots, missiles, rings, lockMarks, nearRing, farRing, lockMark];
  // And the mech's drop-line and the ring under it, which would stay where
  // the simulation has the mech while a scene draws it moved.
  NOT_IN_SCENES.push(drop, shadow);
  // ...and the halos of shots in the air, which are not objects to hide: in a
  // scene the shots are walked as none (NO_SHOTS, where they are drawn).
  const NO_SHOTS = [];
  const MOVE = [0, 0, 0], SHOT = { pos: [0, 0, 0], look: [0, 0, 0], fov: 50, play: 0 };

  const drift = createDrift(scene, spot);

  // --- State kept between frames ---------------------------------------------
  const cam = { x: 0, y: 0, k: 0.4, side: 0, shake: 0, roll: 0, arena: 0, ds: -1, dx: 0, boost: 0, title: 0, held: 0, hs: 0 };
  // The fight on the path last held at, for the camera and what drifts as they go back.
  let heldAt = null, heldAir = 0;
  const cPos = new THREE.Vector3(), cLook = new THREE.Vector3(), sPos = new THREE.Vector3(), sLook = new THREE.Vector3();
  const aPos = new THREE.Vector3(), aLook = new THREE.Vector3(), cUp = new THREE.Vector3();
  // Where the arena's camera last stood and looked, from the mech: for the way on out of one.
  const outPos = new THREE.Vector3(), outLook = new THREE.Vector3();
  let leanX = 0, leanZ = 0, clock = 0, yaw = 0, pitch = -0.6, hurt = 0, flash = 0;
  const cross = { t: 0, s: 0, x: 0, y: 0, miss: 0 };
  const focus = { s: A.cs, x: A.cx, y: A.cy };      // what the arena camera frames: the boss, or where it last was
  // Each laser's trail, the mech's and the rival's: where it has been lately, in path coordinates, newest
  // last. A trail outlives its laser and fades.
  const trails = new Map();                          // shot -> { pts: [{ s, x, y, age }], live }
  const lockedAt = new Map();                        // enemy -> when its last lock was taken, for the wedges to close in
  // The enemies as the last picture had them, for what is left of one: { type, s, x, y, look, m, tint }
  const drawn = [];
  let drew = 0;
  function remember(e, look, matrix, tint) {
    const q = drawn[drew] || (drawn[drew] = { m: new THREE.Matrix4() }); drew++;
    q.type = e.type; q.s = e.s; q.x = e.x; q.y = e.y; q.look = look; q.tint = tint; q.m.copy(matrix);
  }
  function lastSeen(e) {
    let best = null, near = 100;
    for (let i = 0; i < drew; i++) { const q = drawn[i], d = (q.s - e.s) ** 2 + (q.x - e.x) ** 2 + (q.y - e.y) ** 2; if (q.type === e.enemy && d < near) { near = d; best = q; } }
    return best;
  }
  const later = [];                                  // effects still to come: { t, run }
  const went = new Map();                            // on foot, which side of each wreck the mech has gone by: 1 or -1
  const slashes = [];                                // the blade's cuts still in the air: { age, side }
  const bladeNow = {};                               // how the blade stands this frame
  // Where the boss is on screen, for the HUD's off-screen arrow. x, y in -1..1.
  const bossScreen = { show: false, x: 0, y: 0 };

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    post.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // The world velocity of something moving along the path at `vs`.
  function along(s, x, y, vs) {
    spot(s, x, y, V2); spot(s + 1, x, y, V3);
    return VEL.copy(V3).sub(V2).multiplyScalar(vs);
  }

  // Which hands hold a gun (1 right, -1 left). Where its muzzle is comes from
  // the mech as it is posed: mech.muzzle(hand, out).
  const ONE = [1], LEFT = [-1], PAIR = [1, -1];
  const hands = (p) => (p.weapon > 1 ? PAIR : ONE);
  const share = (p) => (p.weapon > 1 ? 0.72 : 1);     // how big each one's light is, when two make one shot

  // The simulation starts a shot level with the mech's middle, on the line its
  // gun is about on; it is drawn leaving the muzzle itself, and drawn in to
  // its own line over its first moments. A shot that belongs to both guns
  // (the lance array's heavy one, a charged one) is drawn leaving both, the
  // two running together. Puts where `sh` is to be drawn into `out`; returns
  // how far ahead of the muzzle that is.
  const JOIN = 0.12;                        // seconds until a shot is on its own line
  const S1 = new THREE.Vector3(), S2 = new THREE.Vector3(), S3 = new THREE.Vector3();
  function fromMuzzle(sh, hand, age, out) {
    spot(sh.s, sh.x, sh.y, out);
    spot(sh.s + sh.vs * 0.01, sh.x + sh.vx * 0.01, sh.y + sh.vy * 0.01, S1).sub(out).normalize();   // the way it goes
    mech.muzzle(hand, S2);
    const ahead = S3.copy(out).sub(S2).dot(S1);
    out.addScaledVector(S2.add(S3.copy(S1).multiplyScalar(ahead)).sub(out), 1 - age / JOIN);
    return ahead;
  }

  // What pieces thrown from there fall to: up, how fast they fall, and how high
  // along it the ground is (none over water, or where there is none).
  function underfoot(e) {
    const arena = Math.abs(e.s - A.cs) < A.radius * 1.5, y = arena ? A.floorY : floorY(e.s), u = arena ? upV : pathUp;
    return { up: u, fall: stage.look === 'space' ? 0 : 18, floor: stage.sea !== undefined && y <= stage.sea ? null : spot(e.s, e.x, y, S3).dot(u) };
  }

  let going = null;             // the warden as it was last drawn, from its end until it goes to pieces

  // Events from the simulation that have something to show.
  function consume(events, sim) {
    const p = sim.player, arena = sim.mode === 'arena', held = sim.mode === 'held';
    // Something lands or goes off over there: the nearer, the harder the jolt.
    const jolt = (e, most, reach) => { cam.shake = Math.max(cam.shake, most / (1 + Math.hypot(e.s - p.s, e.x - p.x) / reach)); };
    const aside = (e) => (e.x === p.x ? (e.s % 2 < 1 ? 1 : -1) : Math.sign(e.x - p.x));      // which way is out of the mech's way
    placeAt(p.s, p.x, p.y, mech.root.matrix);      // it has moved since the last picture, and its muzzles with it
    for (const e of events) {
      if (doorArt && !arena) doorArt.consume(e, fx, camera.position);
      if (e.type === 'outside' && cam.arena > 0.5) cam.out = 1;      // on out of an arena: the camera goes over to the path's (render)
      if (e.type === 'fire') {
        // The rifle kicks, and for a moment lights the arm that holds it and
        // what it is near.
        mech.kick();
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        for (const hand of hands(p)) fx.lamps.flare(mech.muzzle(hand, V1), vel, COL.shot, 1.1, 11, 0.09);
      }
      else if (e.type === 'chargefire') {
        // The charged shot leaves: the rifle kicks, and the gathered light bursts.
        mech.kick();
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        for (const hand of hands(p)) {
          mech.muzzle(hand, V1);
          fx.flash(V1, vel, (1.4 + 1.6 * e.power) * share(p), COL.charged, 0.14, 1.5 * share(p));
          fx.ring(V1, vel, (1 + 1.4 * e.power) * share(p), COL.charged, 0.22, 0.7);
        }
        if (e.full) cam.shake = Math.max(cam.shake, 0.3);
      } else if (e.type === 'lasers') {
        // The swarm leaves: a burst of light at each shoulder.
        mech.volley();
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        for (const side of [-1, 1]) {
          spot(p.s - p.face.x * side * 1.1, p.x + p.face.s * side * 1.1, p.y + 1, V1);
          fx.flash(V1, vel, 1.6 + 0.15 * e.n, COL.laserHot, 0.2, 1.1);
        }
        cam.shake = Math.max(cam.shake, 0.12 + 0.02 * e.n);
      } else if (e.type === 'charged') {
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        for (const hand of hands(p)) fx.ring(mech.muzzle(hand, V1), vel, 1.6 * share(p), COL.charged, 0.25, 0.9);
      } else if (e.type === 'swing') slashes.push({ age: 0, side: e.n % 2 ? 1 : -1 });
      else if (e.type === 'shield') {
        // The energy shield takes the hit: a flare round the mech, no red.
        mech.shieldHit();
        cam.shake = Math.max(cam.shake, 0.35);
        spot(p.s, p.x, p.y, V1);
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        fx.ring(V1, vel, 4.5, PAL.cyan, 0.35, 1.5);
        fx.sparks(V1, vel, 10, PAL.cyan, 16, 0.1, 0.35);
      } else if (e.type === 'shieldup') {
        spot(p.s, p.x, p.y, V1);
        fx.ring(V1, arena ? null : along(p.s, p.x, p.y, p.speed), 3, PAL.cyan, 0.4, 0.7);
      }
      // The walker's core goes up, and then, one after another, what it ran.
      // The wreck stays where it is, and burns (art/walker.js).
      else if (e.type === 'kill' && e.enemy === 'core') {
        const at = spot(e.s, e.x, e.y, new THREE.Vector3()), h = hullOf(sim), [f0, r0] = CFG.WALKER_HULL;
        fx.explosion(at, null, 8, PAL.white); fx.ring(at, null, 30, PAL.ember, 0.6, 1.4);
        for (let i = 0; i < 9; i++) later.push({ t: 0.16 + i * 0.15, run: () => {
          const f = (Math.random() - 0.5) * 1.7 * f0, r = (Math.random() - 0.5) * 1.7 * r0;
          spot(h.s + h.hs * f - h.hx * r, h.x + h.hx * f + h.hs * r, h.y + CFG.WALKER_HULL[2] * (0.2 + 0.9 * Math.random()), V1);
          fx.explosion(V1, null, 4 + Math.random() * 4, i % 2 ? PAL.ember : PAL.emberHot);
          if (i % 2) plates(V1, 2, 1.3, e);
          jolt(e, 0.6, 90);
        } });
        later.push({ t: 1.6, run: () => {
          fx.explosion(at, null, 17, PAL.emberHot); fx.ring(at, null, 70, PAL.ember, 0.9, 0.6); plates(at, 9, 2.4, e);
          spot(h.s, h.x, A.floorY + 0.6, V1); fx.dust(V1, upV, 50, COL.dust, 80, 3.4);
          flash = 0.8; jolt(e, 1.3, 120);
        } });
        jolt(e, 1, 90); flash = Math.max(flash, 0.4);
      } else if (e.type === 'kill' && e.beaten) {
        // Beaten, not destroyed: it is knocked reeling, and nothing blows up.
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 9, PAL.white, 0.3, 1.8);
        fx.ring(V1, null, 16, PAL.ember, 0.6, 1.4);
        fx.sparks(V1, null, 40, PAL.emberHot, 34, 0.16, 0.7);
        cam.shake = 0.8; flash = Math.max(flash, 0.3);
      } else if (e.type === 'kill' && e.enemy === 'boss') {
        // It goes up in stages.
        const at = spot(e.s, e.x, e.y, new THREE.Vector3());
        if (foes.boss.root.visible) going = foes.boss.root.matrix.clone();
        fx.explosion(at, null, 9, PAL.violet);
        plates(at, 4, 1.4, e);
        for (let i = 0; i < 7; i++) {
          later.push({ t: 0.12 + i * 0.16, run: () => {
            V1.copy(at).add(V2.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16));
            fx.explosion(V1, null, 4 + Math.random() * 4, i % 2 ? PAL.ember : PAL.violet);
            cam.shake = Math.max(cam.shake, 0.6);
          } });
        }
        later.push({ t: 1.3, run: () => {
          fx.explosion(at, null, 16, PAL.emberHot); fx.ring(at, null, 60, PAL.violet, 0.9, 0.5); flash = 1; cam.shake = 1.2;
          if (going) debris.shatter('warden', going, null, { size: 9, share: post.quality.pieces, tint: 1, smokes: 5, ...underfoot(e) });
          going = null;
        } });
        cam.shake = 1;
      } else if ((e.type === 'kill' && e.enemy === 'stone') || e.type === 'stonebreak') {
        // A small stone of the rockfall breaking (rockfall.js), shot or flown
        // into: its burning heart, and its pieces carrying on down at its speed.
        spot(e.s, e.x, e.y, V1);
        const vel = along(e.s, e.x, e.y, -CFG.STONE_SPEED * CFG.BASE_SPEED);
        fx.flash(V1, vel, 3.4, PAL.emberHot, 0.2, 1.3);
        fx.sparks(V1, vel, 22, PAL.ember, 18, 0.18, 0.9);
        fx.dust(V1, pathUp, 10, COL.rock, 9, 1.6);
        if (e.type === 'stonebreak') cam.shake = Math.max(cam.shake, 0.45);
      } else if (e.type === 'kill') {
        spot(e.s, e.x, e.y, V1);
        const vel = e.enemy === 'flyer' || e.enemy === 'gunship' ? along(e.s, e.x, e.y, p.speed * 0.85) : null;
        if (e.enemy === 'lancer') {
          // Right in front of the mech, with more to come behind it: it flies
          // apart, and what it does not do is fill the picture with light.
          lancers.fell(e, aside(e), p.speed, e.variant ? VARIANT[e.variant].tint : COL.white); cam.shake = Math.max(cam.shake, 0.3);
          fx.flash(V1, null, e.wall ? 1.6 : 2.6, PAL.ember, 0.3, 1.1); fx.sparks(V1, along(e.s, e.x, e.y, p.speed * 0.6), e.wall ? 14 : 26, PAL.ember, 24, 0.14, 0.6); fx.dust(V1, pathUp, 6, COL.wet, 12, 0.7);
          continue;
        }
        const size = (KILL_SIZE[e.enemy] || 2.4) * (e.variant ? 1.3 : 1), was = lastSeen(e);
        fx.explosion(V1, vel, size, KILL_COLOR[e.enemy] || PAL.ember, Math.abs(e.x) > CFG.CAR_HALF);
        // What it was, in pieces, from where it was last seen.
        if (was) debris.shatter(was.look, was.m.setPosition(V1), vel, { size, tint: was.tint, share: post.quality.pieces, smokes: e.enemy === 'gunship' ? 3 : 1, ...underfoot(e) });
        if (e.variant) fx.ring(V1, vel, 7, e.variant === 'elite' ? PAL.amber : PAL.white, 0.4, 1.1);
        if (e.blade) fx.ring(V1, vel, 11, COL.blade, 0.45, 1.3);
        if (e.enemy === 'gunship') cam.shake = Math.max(cam.shake, 0.4);
        if (e.enemy === 'leg') { plates(V1, 4, 1.3, e); fx.ring(V1, null, 26, PAL.emberHot, 0.5, 0.8); jolt(e, 0.8, 60); }
      } else if (e.type === 'deflect' || (e.type === 'hit' && e.weak)) {
        // The walker's hull, or a part of it too far off: a shot glances away,
        // with a spark and no flash of a hit.
        spot(e.s, e.x, e.y, V1);
        const big = e.heavy || e.laser;
        fx.sparks(V1, null, big ? 12 : 4, PAL.amber, big ? 26 : 18, 0.1, 0.3);
        fx.flash(V1, null, big ? 2.4 : 0.9, PAL.amber, 0.1, 0.8);
      } else if (e.type === 'hit') {
        spot(e.s, e.x, e.y, V1);
        if (e.blade) {
          // The blade bites: brighter and bigger than any shot landing.
          // (In the dark it would be all there was to see, right before the mech.)
          if (p.power) { fx.flash(V1, null, 4, COL.bladeHot, 0.2, 1.7); fx.ring(V1, null, 6, COL.blade, 0.3, 1.2); }
          else { fx.flash(V1, null, 1.8, COL.blade, 0.16, 0.9); fx.ring(V1, null, 4, COL.blade, 0.22, 0.7); }
          fx.sparks(V1, null, 18, COL.blade, 30, 0.13, 0.4);
          cam.shake = Math.max(cam.shake, 0.28);
        } else if (e.laser) {
          fx.flash(V1, null, 2.2, COL.laserHot, 0.16, 1.3);
          fx.sparks(V1, null, 8, COL.laser, 20, 0.12, 0.35);
        } else if (e.heavy) {
          fx.flash(V1, null, 3.2, COL.charged, 0.18, 1.6);
          fx.ring(V1, null, 5, COL.charged, 0.3, 1.1);
          fx.sparks(V1, null, 12, COL.charged, 22, 0.12, 0.35);
        } else {
          fx.flash(V1, null, 1.1, COL.shot, 0.12, 1.2);
          fx.sparks(V1, null, 4, COL.shot, 14, 0.1, 0.25);
        }
      } else if (e.type === 'spark') {
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 0.7, COL.shot, 0.1, 1);
        fx.sparks(V1, null, 3, COL.shot, 10, 0.08, 0.2);
        fx.marks.mark(V1, 0.9 + 0.5 * Math.random(), { hot: 1, life: 6 });
      } else if (e.type === 'hurt') {
        cam.shake = e.kind === 'shot' || e.kind === 'laser' || e.kind === 'missile' ? 0.6 : 1;
        hurt = 1;
        spot(p.s, p.x, p.y, V1);
        fx.sparks(V1, arena ? null : along(p.s, p.x, p.y, p.speed), 14, PAL.amber, 18, 0.12, 0.4);
        fx.ring(V1, arena ? null : along(p.s, p.x, p.y, p.speed), 3.5, PAL.red, 0.3);
      } else if (e.type === 'dead') {
        spot(e.s, e.x, e.y, V1);
        fx.explosion(V1, null, 5, COL.player);
        flash = 0.5;
      } else if (e.type === 'efire' && rival && ((arena && sim.boss && (sim.boss.kind === 'rival' || sim.boss.kind === 'hall')) || (!arena && sim.escort && Math.abs(e.s - sim.escort.s) < 3))) {
        // The lance: a flare at its mouth, and it kicks.
        if (rival) rival.fired();
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 2.2, PAL.emberHot, 0.12, 1.6);
      } else if (e.type === 'efire' && arena && sim.boss && sim.boss.kind === 'walker') {
        // Its battery: a flare at the muzzle that fired.
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 4.5, PAL.emberHot, 0.14, 1.5);
      } else if (e.type === 'efire' && held && battle && e.part) {
        // The battle car's twin guns: a flare where the shot leaves.
        fx.flash(spot(e.s, e.x, e.y, V1), null, 2.6, PAL.emberHot, 0.1, 1.5);
      } else if (e.type === 'efire' && arena && sim.boss && sim.boss.kind === 'loco') {
        // One of the engine's drones.
        fx.flash(spot(e.s, e.x, e.y, V1), null, 1.8, PAL.emberHot, 0.1, 1.4);
      } else if (e.type === 'efire' && arena && sim.boss && sim.boss.kind === 'crab') {
        // A mite, or one of the small guns round the lens.
        fx.flash(spot(e.s, e.x, e.y, V1), null, e.mite ? 1.6 : 3, PAL.violet, 0.12, 1.4);
      } else if (e.type === 'efire' && arena && sim.boss) foes.boss.fired();
      // --- The battle car: a part going up, and then its magazines, one after
      // another down its length, and the wreck burning (art/battlecar.js).
      else if (e.type === 'partdown') {
        const at = spot(e.s, e.x, e.y, new THREE.Vector3());
        fx.explosion(at, null, 7, PAL.emberHot); fx.ring(at, null, 18, PAL.ember, 0.5, 0.8); plates(at, 4, 1.2, e);
        later.push({ t: 0.2, run: () => { fx.explosion(V1.copy(at).addScaledVector(pathUp, -3), null, 5, PAL.ember); } });
        jolt(e, 0.9, 60); flash = Math.max(flash, 0.25);
      } else if (e.type === 'carblows') {
        const car = sim.holds.find((q) => q.foe && q.foe.kind === 'battlecar');
        const at0 = car ? car.foe.at : e.s - CFG.CAR_LONG / 2;
        for (let i = 0; i < 8; i++) later.push({ t: 0.1 + i * 0.13, run: () => {
          spot(at0 + (i + 0.5) / 8 * CFG.CAR_LONG, (Math.random() - 0.5) * 2 * CFG.CAR_HALF, e.y + 1 + Math.random() * 3, V1);
          fx.explosion(V1, null, 6 + Math.random() * 5, i % 2 ? PAL.ember : PAL.emberHot);
          if (i % 2) plates(V1, 2, 1.4, e);
          cam.shake = Math.max(cam.shake, 0.7);
        } });
        later.push({ t: 1.2, run: () => { const at = spot(e.s, 0, e.y + 3, new THREE.Vector3()); fx.explosion(at, null, 16, PAL.emberHot); fx.ring(at, null, 60, PAL.ember, 0.9, 0.6); plates(at, 8, 2, e); flash = 0.7; cam.shake = Math.max(cam.shake, 1.2); } });
      } else if (e.type === 'ram') cam.shake = Math.max(cam.shake, 0.3);
      else if (e.type === 'rammed') { cam.shake = Math.max(cam.shake, 1.1); flash = Math.max(flash, 0.3); }
      // --- The engine: its gun, its drones, its vents, its couplings, its end.
      else if (e.type === 'gunfire') {
        spot(e.s, e.x, e.y, V1);
        spot(e.s + e.ds, e.x + e.dx, e.y + e.dy, V2).sub(V1).multiplyScalar(14);
        fx.flash(V1, null, 7, PAL.emberHot, 0.16, 1.6); fx.ring(V1, null, 6, PAL.ember, 0.3, 1.2);
        fx.dust(V1, V2.normalize(), 16, COL.sandSmoke, 18, 1.4);
        jolt(e, 0.5, 60); flash = Math.max(flash, 0.08);
      } else if (e.type === 'rake') {
        // The stream lights: a flash at the muzzle, and the turret kicks.
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 6, PAL.emberHot, 0.2, 1.6); fx.ring(V1, null, 8, PAL.ember, 0.35, 1.1);
        jolt(e, 0.6, 70); flash = Math.max(flash, 0.06);
      } else if (e.type === 'shellburst') {
        spot(e.s, e.x, e.y, V1);
        fx.explosion(V1, null, 5.5, PAL.emberHot); fx.flash(V1, null, 9, PAL.ember, 0.2, 1.3);
        fx.ring(V1, null, CFG.LOCO_RING_SPEED * CFG.LOCO_RING_LIFE * 0.5, PAL.ember, 0.5, 0.9);
        if (e.sand) { fx.dust(V1, upV, 30, COL.sandSmoke, 30, 2); fx.ring(V1, null, 14, COL.sandSmoke, 0.6, 0.9); }
        jolt(e, 0.7, 50);
      } else if (e.type === 'droneout') {
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 2.6, PAL.ember, 0.14, 1.2); fx.sparks(V1, null, 8, PAL.amber, 18, 0.1, 0.4);
      } else if (e.type === 'hoodopen' || e.type === 'gunbare') {
        spot(e.s, e.x, e.y + 1.5, V1);
        fx.sparks(V1, null, e.type === 'gunbare' ? 24 : 14, PAL.amber, 22, 0.12, 0.6);
        if (e.type === 'gunbare') { fx.flash(V1, null, 6, PAL.emberHot, 0.25, 1.4); jolt(e, 0.3, 80); }
      } else if (e.type === 'vent') {
        jolt(e, 0.35, 60);
      } else if (e.type === 'uncouple') {
        spot(e.s, e.x, e.y, V1);
        fx.sparks(V1, null, 34, PAL.amber, 30, 0.16, 0.9); fx.flash(V1, null, 5, PAL.emberHot, 0.2, 1.3);
        jolt(e, 0.8, 80);
      } else if (e.type === 'kill' && e.enemy === 'gun') {
        // The main gun goes up; the engine under it goes after (enginegoes).
        spot(e.s, e.x, e.y, V1);
        fx.explosion(V1, null, 9, PAL.emberHot); fx.ring(V1, null, 30, PAL.ember, 0.6, 0.9); plates(V1, 5, 1.6, e);
        fx.sparks(V1, null, 40, PAL.amber, 40, 0.2, 0.9);
        jolt(e, 1, 90); flash = Math.max(flash, 0.45);
      } else if (e.type === 'enginegoes') {
        // From one end to the other, and then all of it.
        const h = hullOf(sim), [f0, r0, u0] = h.half;
        for (let i = 0; i < 12; i++) later.push({ t: i * 0.12, run: () => {
          const f = f0 * (0.9 - 1.8 * i / 11), r = (Math.random() - 0.5) * 1.6 * r0;
          spot(h.s + h.hs * f - h.hx * r, h.x + h.hx * f + h.hs * r, h.y + u0 * (0.2 + 0.8 * Math.random()), V1);
          fx.explosion(V1, null, 5 + Math.random() * 5, i % 2 ? PAL.ember : PAL.emberHot);
          if (i % 3 === 1) plates(V1, 2, 1.5, e);
          jolt(e, 0.7, 90);
        } });
        later.push({ t: 1.5, run: () => {
          spot(h.s, h.x, h.y + u0, V1);
          fx.explosion(V1, null, 20, PAL.emberHot); fx.ring(V1, null, 80, PAL.ember, 1, 0.6); plates(V1, 10, 2.8, e);
          fx.dust(V1, upV, 60, COL.sandSmoke, 70, 3.4);
          flash = 0.8; jolt(e, 1.4, 140);
        } });
      }
      else if (e.type === 'burst' || e.type === 'mineburst') {
        spot(e.s, e.x, e.y, V1);
        const big = e.type === 'burst';
        fx.flash(V1, null, big ? 14 : 4, big ? PAL.violet : PAL.ember, 0.25, 1.4);
        fx.ring(V1, null, big ? 22 : 7, big ? PAL.violet : PAL.ember, 0.45, 1.3);
        if (!big) fx.sparks(V1, null, 10, PAL.ember, 16);
      } else if (e.type === 'minearm') {
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, 5, PAL.red, 0.35, 1.2);
      } else if (e.type === 'phase') {
        spot(e.s, e.x, e.y, V1);
        fx.explosion(V1, null, 8, PAL.red);
        fx.ring(V1, null, 46, PAL.red, 0.9, 1.4);
        cam.shake = 0.7; flash = Math.max(flash, 0.35);
      } else if (e.type === 'beam') cam.shake = Math.max(cam.shake, 0.4);
      // Shells land: the nearer, the harder the jolt. The water is the scenery's to draw.
      else if (e.type === 'shells') cam.shake = Math.max(cam.shake, 0.9 - Math.abs(e.s - p.s) / 120);
      else if (e.type === 'drop') {
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, 5, e.kind === 'power' ? PAL.power : PAL.repair, 0.5, 1);
      } else if (e.type === 'pickup') {
        const c = e.kind === 'power' ? PAL.power : PAL.repair;
        spot(p.s, p.x, p.y, V1);
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        fx.ring(V1, vel, 7, c, 0.5, 1.4);
        fx.ring(V1, vel, 12, c, 0.7, 0.8);
        fx.flash(V1, vel, 5, c, 0.3, 1.2);
        fx.sparks(V1, vel, 18, c, 20, 0.12, 0.6);
      } else if (e.type === 'dash' || e.type === 'boost') {
        spot(p.s, p.x, p.y, V1);
        fx.ring(V1, arena ? null : along(p.s, p.x, p.y, p.speed * 0.6), e.type === 'dash' ? 3.2 : 4.5, PAL.cyan, 0.28, 1.2);
        if (e.type === 'dash') trail.dash();
      } else if (e.type === 'land') {
        spot(e.s, e.x, e.y + 0.3, V1);
        // On the path it is the street it comes down on: wet, and in the dark.
        if (arena) { fx.dust(V1, upV, 14 + 10 * e.hard, COL.dust, 10 + 8 * e.hard, 0.9); fx.ring(V1, null, 2.5 + 2 * e.hard, COL.dust, 0.3, 0.6); }
        else fx.dust(V1, pathUp, 16, COL.wet, 14, 0.5);
        cam.shake = Math.max(cam.shake, 0.22 * e.hard);
      } else if (e.type === 'takeoff') { spot(e.s, e.x, e.y + 0.3, V1); fx.dust(V1, upV, 12, COL.dust, 12, 0.9); }
      else if (e.type === 'step') { spot(e.s, e.x, e.y + 0.15, V1); if (arena) fx.dust(V1, upV, 4, COL.dust, 4, 0.5); else fx.dust(V1, pathUp, 5, COL.wet, 8, 0.22); }
      // The rival's feet and its sidestep: the same dust, without the jolt.
      else if (e.type === 'foeland') {
        spot(e.s, e.x, e.y + 0.3, V1);
        fx.dust(V1, upV, 14 + 10 * e.hard, COL.dust, 10 + 8 * e.hard, 0.9);
        fx.ring(V1, null, 2.5 + 2 * e.hard, COL.dust, 0.3, 0.6);
      } else if (e.type === 'foetakeoff') { spot(e.s, e.x, e.y + 0.3, V1); fx.dust(V1, upV, 12, COL.dust, 12, 0.9); }
      else if (e.type === 'foestep') { spot(e.s, e.x, e.y + 0.15, V1); fx.dust(V1, upV, 4, COL.dust, 4, 0.5); }
      else if (e.type === 'foedash') { spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 3.2, PAL.ember, 0.28, 1.2); }
      // The rush sets off; it is spent; the blades meet; beaten, it goes out through the shield.
      else if (e.type === 'rush') {
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, 7, PAL.ember, 0.3, 1.0);
        cam.shake = Math.max(cam.shake, 0.3);
      } else if ((e.type === 'open' && !e.parried) || e.type === 'skid') {
        spot(e.s, e.x, e.y - 1.6, V1);
        fx.dust(V1, upV, 16, COL.dust, 14, 0.9);
        fx.sparks(V1, null, 10, PAL.ember, 18, 0.1, 0.35);
      } else if (e.type === 'parry') {
        spot(e.s, e.x, e.y, V1);
        // Bright, but it is close to the camera: not so bright as to white the screen out.
        fx.flash(V1, null, 4.5, PAL.white, 0.16, 1.3);
        fx.ring(V1, null, 12, COL.blade, 0.4, 1.4);
        fx.ring(V1, null, 20, PAL.emberHot, 0.55, 1.0);
        fx.sparks(V1, null, 36, COL.blade, 46, 0.16, 0.55);
        fx.sparks(V1, null, 36, PAL.emberHot, 46, 0.16, 0.55);
        cam.shake = Math.max(cam.shake, 0.9); flash = Math.max(flash, 0.12);
      } else if (e.type === 'foelasers') {
        // The rival's swarm leaves the ends of its vanes.
        for (let i = 0; rival && i < 4; i++) fx.flash(rival.vaneAt(i, V1), null, 2.6, PAL.ember, 0.22, 1.2);
      } else if (e.type === 'lockbreak') {
        // They lose the mech: a ring thrown off it.
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, 9, PAL.cyan, 0.35, 1.1);
      } else if (e.type === 'gunland') {
        // A shell from the ship's guns: fire and dust off the deck.
        spot(e.s, e.x, guns ? guns.under(e.s, e.x) + 0.8 : A.floorY, V1);
        fx.explosion(V1, null, 4.5, PAL.ember);
        fx.ring(V1, null, CFG.RIVAL_GUN_RADIUS * 1.6, PAL.emberHot, 0.45, 1.1);
        fx.dust(V1, upV, 26, COL.dust, 26, 1.3);
        cam.shake = Math.max(cam.shake, 0.6 - Math.hypot(e.s - p.s, e.x - p.x) / 70);
      } else if (e.type === 'footfall') {
        // Each of the walker's feet lands like the weight it is.
        spot(e.s, e.x, e.y + 0.4, V1);
        fx.dust(V1, upV, 22, COL.dust, 26, 1.8);
        fx.ring(V1, null, 9, COL.dust, 0.45, 0.8);
        jolt(e, 0.55, 45);
      } else if (e.type === 'coreopen') {
        // The armour over its back splits, and what is in there shows.
        spot(e.s, e.x, A.floorY + 2 * CFG.WALKER_HULL[2] + 1, V1);
        fx.flash(V1, null, 16, PAL.ember, 0.5, 1.3); fx.ring(V1, null, 20, PAL.emberHot, 0.6, 1.2);
        fx.sparks(V1, null, 40, PAL.ember, 40, 0.22, 0.9);
        jolt(e, 0.5, 80);
      } else if (e.type === 'drag') {
        // A leg put down again as it drags itself round.
        fx.dust(spot(e.s, e.x, e.y + 0.4, V1), upV, 12, COL.dust, 16, 1.4);
        jolt(e, 0.2, 40);
      } else if (e.type === 'slam') {
        spot(e.s, e.x, e.y + 0.5, V1);
        for (const [n, speed] of [[26, 44], [22, 22]]) fx.dust(V1, upV, n, COL.dust, speed, 2.4);
        fx.ring(V1, null, 16, PAL.ember, 0.4, 1.2); fx.flash(V1, null, 9, PAL.ember, 0.22, 1.1);
        fx.sparks(V1, null, 22, PAL.emberHot, 40, 0.2, 0.6);
        jolt(e, 1, 50);
      } else if (e.type === 'flail') {
        jolt(e, 0.3, 40);
      } else if (e.type === 'thrown') {
        const at = spot(e.s, e.x, e.y, V1);
        fx.ring(at, null, 9, PAL.emberHot, 0.3, 1.3); fx.sparks(at, null, 18, PAL.amber, 30, 0.14, 0.5);
        cam.shake = Math.max(cam.shake, 0.8);
      } else if (e.type === 'jump') {
        spot(e.s, e.x, e.y + 0.3, V1);
        if (arena) fx.dust(V1, upV, 12, COL.dust, 10, 0.8); else fx.dust(V1, pathUp, 10, COL.wet, 10, 0.4);
      } else if (e.type === 'pulse') {
        // It leaves the emitter on its back, and goes down through it into the ground.
        spot(e.s, e.x, e.y + CFG.WALKER_HULL[2] + 1, V1);
        fx.flash(V1, null, 46, shock.COLD, 0.45, 1.1); fx.ring(V1, null, 50, shock.COLD, 0.7, 1.2);
        jolt(e, 1.1, 120); flash = Math.max(flash, 0.3);
      } else if (e.type === 'pulsepass') {
        cam.shake = Math.max(cam.shake, 0.35);
      } else if (e.type === 'stagger' || e.type === 'totter') {
        jolt(e, e.type === 'totter' ? 0.9 : 0.5, 80);
      } else if (e.type === 'walkerdown') {
        // The hull comes down on the paving: dust all the way round it.
        spot(e.s, e.x, e.y + 0.6, V1);
        for (const [n, speed] of [[40, 70], [40, 44], [30, 24]]) fx.dust(V1, upV, n, COL.dust, speed, 3.4);
        fx.ring(V1, null, 34, COL.dust, 0.7, 1.2); fx.ring(V1, null, 60, PAL.ember, 0.9, 0.7);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; fx.sparks(spot(e.s + Math.cos(a) * 13, e.x + Math.sin(a) * 13, e.y + 1, V2), null, 6, PAL.ember, 26, 0.18, 0.6); }
        jolt(e, 1.3, 120);
      } else if (e.type === 'powerout') {
        // Everything stops: a few blue sparks crawl off the mech.
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        spot(p.s, p.x, p.y, V1);
        fx.ring(V1, vel, 5, PAL.cyan, 0.3, 0.8);
        fx.sparks(V1, vel, 16, PAL.cyan, 14, 0.09, 0.5);
        cam.shake = Math.max(cam.shake, 0.4);
      } else if (e.type === 'powerback') {
        const vel = arena ? null : along(p.s, p.x, p.y, p.speed);
        spot(p.s, p.x, p.y, V1);
        fx.ring(V1, vel, 8, PAL.cyan, 0.5, 1.3);
        fx.flash(V1, vel, 4, PAL.cyan, 0.3, 0.9);
      } else if (e.type === 'online') {
        // On the path its systems come back one after another, each with a small ring.
        fx.ring(spot(p.s, p.x, p.y, V1), arena ? null : along(p.s, p.x, p.y, p.speed), e.what === 'shield' ? 4.5 : 2.6, PAL.cyan, 0.35, 0.9);
        if (e.what === 'shield') mech.shieldHit();
      } else if (e.type === 'blackout') {
        // The wave goes by: everything is out, theirs too.
        flash = Math.max(flash, 0.55); cam.shake = Math.max(cam.shake, 0.6);
      } else if (e.type === 'fall') {
        // One that was in the air comes down, and goes up where it lands.
        const floor = floorY(e.s) + 0.5, far = Math.max(0, e.y - floor), T = Math.sqrt(2 * far / 55) + 0.02, N = 16;
        const at = (t, out) => spot(e.s + 30 * t, e.x, e.y - 27.5 * t * t, out);
        for (let i = 0; i < N; i++) later.push({ t: T * i / N, run: () => {
          at(T * i / N, V1); fx.sparks(V1, null, 2, PAL.cyan, 6, 0.09, 0.4);
          fx.spawn({ p: V1, size: 1.1, grow: 0.8, color: PAL.ember, gain: 0.5, life: 0.5, fade: 1.4 });
        } });
        later.push({ t: T, run: () => { at(T, V1); fx.explosion(V1, null, (KILL_SIZE[e.enemy] || 2.4) * 1.1, PAL.ember); cam.shake = Math.max(cam.shake, 0.25); } });
      } else if (e.type === 'barge') {
        // Run down, and thrown aside.
        spot(e.s, e.x, e.y, V1);
        fx.sparks(V1, along(e.s, e.x, e.y, p.speed * 0.5), 16, PAL.amber, 20, 0.14, 0.5); fx.dust(V1, pathUp, 8, COL.wet, 12, 0.6);
        lancers.fell(e, aside(e), p.speed, COL.white); cam.shake = Math.max(cam.shake, 0.5);
      } else if (e.type === 'reel') {
        spot(e.s, e.x, e.y, V1); fx.sparks(V1, null, 18, PAL.amber, 22, 0.12, 0.5); fx.ring(V1, null, 5, PAL.white, 0.3, 1.1);
      } else if (e.type === 'lancelock') { spot(e.s, e.x, e.y + 2, V1); fx.ring(V1, null, 4.5, PAL.amber, 0.3, 1.2); fx.flash(V1, null, 1.8, PAL.amber, 0.2, 1.1); }
      else if (e.type === 'lancethrust') fx.ring(spot(e.s - 2, e.x, e.y, V1), null, 4, PAL.emberHot, 0.22, 1.1);
      else if (e.type === 'falldown') {
        // Down on the street: fire, dust all round it, and what breaks off.
        spot(e.s, e.x, e.y + 1, V1);
        fx.explosion(V1, null, e.r * 0.34, PAL.ember); fx.dust(V1, pathUp, 26, COL.wet, e.r * 5, 1.8); fx.sparks(V1, null, 30, PAL.amber, 34, 0.15, 0.9);
        jolt(e, e.r / 8, 30);
      }
      // --- Stage 6: the dish. What comes off it is drawn by the place
      // (art/dish.js); here, the sparks and the dust and the jolt.
      else if (e.type === 'dishshake') {
        spot(e.s, e.x, e.y, V1); fx.sparks(V1, null, 16, PAL.amber, 26, 0.12, 0.5); fx.ring(V1, null, 4, PAL.emberHot, 0.25, 1.1);
        world.consume(e);
      } else if (e.type === 'panelmark' || e.type === 'armbreak' || e.type === 'dishmark') {
        if (e.type !== 'dishmark') { spot(e.s, e.x, e.y, V1); fx.sparks(V1, null, e.type === 'armbreak' ? 40 : 14, PAL.amber, 30, 0.15, 0.8); }
        if (e.type === 'armbreak') jolt(e, 0.5, 60);
        world.consume(e);
      } else if (e.type === 'panelland') {
        spot(e.s, e.x, e.y + 0.5, V1);
        fx.dust(V1, upV, 18, COL.dust, 18, 1.2); fx.sparks(V1, null, 20, PAL.amber, 30, 0.14, 0.6);
        fx.ring(V1, null, CFG.PANEL_RADIUS * 1.3, COL.dust, 0.4, 0.8);
        jolt(e, 0.4, 40);
        world.consume(e);
      } else if (e.type === 'armdown') {
        // The feed arm comes down full length across the plating.
        for (let k = -1; k <= 1; k += 0.25) fx.dust(spot(e.s, e.x + k * CFG.DISH_ARM.hx, e.y + 0.6, V1), upV, 14, COL.dust, 20, 1.8);
        fx.sparks(spot(e.s, e.x, e.y + 2, V1), null, 30, PAL.amber, 36, 0.16, 0.9);
        jolt(e, 1, 70);
        world.consume(e);
      } else if (e.type === 'mountgive') {
        // The mount buckles where the rival went into it.
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 6, PAL.emberHot, 0.25, 1.3); fx.sparks(V1, null, 40, PAL.amber, 40, 0.18, 0.9);
        fx.dust(V1, upV, 20, COL.dust, 20, 1.6);
        jolt(e, 0.9, 80);
        world.consume(e);
      } else if (e.type === 'dishdown') {
        // The bowl comes down: dust all round it, and the ground shakes.
        const at = spot(e.s, e.x, e.y + 1, new THREE.Vector3());
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2, r = CFG.DISH_FALL_AT[2] * 0.9;
          fx.dust(spot(e.s + Math.cos(a) * r, e.x + Math.sin(a) * r, e.y + 1, V1), upV, 16, COL.dust, 30, 2.6);
        }
        fx.explosion(at, null, 12, PAL.ember); fx.sparks(at, null, 50, PAL.amber, 50, 0.2, 1.2);
        later.push({ t: 0.25, run: () => fx.dust(at, upV, 40, COL.dust, 46, 3) });
        cam.shake = Math.max(cam.shake, 1.4); flash = Math.max(flash, 0.25);
        world.consume(e);
      } else if (e.type === 'cutlock') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 5, PAL.emberHot, 0.3, 1.2);
      } else if (e.type === 'cut') {
        // The great blade goes through: a flash off its edge, and a jolt.
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 5, PAL.emberHot, 0.2, 1.2);
        if (rival) { fx.flash(rival.greatAt(1, V3), null, 3, PAL.white, 0.12, 1.3); fx.sparks(V3, null, 16, PAL.emberHot, 30, 0.12, 0.4); }
        jolt(e, 0.45, 40);
      }
      // --- Stage 4: the hall, and the way out.
      else if (e.type === 'acedown') {
        // The rival is down: it drops, its fins with it, and its wards go out.
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 7, PAL.white, 0.25, 1.5); fx.ring(V1, null, 14, PAL.ember, 0.5, 1.3);
        fx.sparks(V1, null, 30, PAL.emberHot, 30, 0.15, 0.6);
        cam.shake = Math.max(cam.shake, 0.7); flash = Math.max(flash, 0.2);
      } else if (e.type === 'aceup') {
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, 10, PAL.ember, 0.45, 1.2); fx.ring(V1, null, 16, PAL.cyan, 0.6, 0.8);
      } else if (e.type === 'relay') {
        // A relay goes up: it and all it held, and the hall shakes.
        const at = spot(e.s, e.x, e.y, new THREE.Vector3());
        fx.explosion(at, null, 11, PAL.cyan); fx.ring(at, null, 40, PAL.cyan, 0.8, 0.9); plates(at, 6, 1.4, e);
        for (let i = 0; i < 6; i++) later.push({ t: 0.08 + i * 0.12, run: () => {
          V1.copy(at).addScaledVector(upV, (Math.random() - 0.3) * 24).add(V2.set((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
          fx.explosion(V1, null, 4 + Math.random() * 4, i % 2 ? PAL.ember : PAL.cyan);
        } });
        later.push({ t: 0.7, run: () => { fx.explosion(at, null, 15, PAL.white); fx.dust(spot(e.s, e.x, A.floorY + 0.5, V1), upV, 40, COL.dust, 40, 2.4); } });
        jolt(e, 1.2, 70); flash = Math.max(flash, 0.5);
      } else if (e.type === 'finsout') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 8, PAL.ember, 0.35, 1.1);
      } else if (e.type === 'finaim') {
        spot(e.s, e.x, e.y, V1); fx.flash(V1, null, 1.6, PAL.ember, 0.15, 1);
      } else if (e.type === 'finfire') {
        // Down the line, all at once: a flash at the fin, and where it stops.
        spot(e.s, e.x, e.y, V1); spot(e.s + e.ds * e.len, e.x + e.dx * e.len, e.y + e.dy * e.len, V3);
        fx.flash(V1, null, 3, PAL.white, 0.12, 1.4); fx.flash(V3, null, 4, PAL.emberHot, 0.2, 1.3);
        fx.sparks(V3, null, 14, PAL.emberHot, 26, 0.12, 0.4);
        jolt(e, 0.35, 30);
      } else if (e.type === 'finland') {
        spot(e.s, e.x, e.y, V1); fx.sparks(V1, null, 8, PAL.amber, 14, 0.1, 0.3); fx.dust(V1, upV, 6, COL.dust, 6, 0.6);
      } else if (e.type === 'arcmark') {
        spot(e.fs, e.fx, A.floorY + 8, V1); fx.flash(V1, null, 2, COL.lockFull, 0.12, 1.2);
      } else if (e.type === 'arcland') {
        // Lightning, from the stump to the circle, and a burst where it lands.
        const y0 = A.floorY + 9, y1 = A.floorY + 0.5, N = 10;
        for (const w of [0.55, 0.25]) fx.ribbon(N, (i, out) => {
          const u = i / (N - 1), k = Math.sin(u * Math.PI);
          spot(lerp(e.fs, e.s, u) + (Math.random() - 0.5) * 3 * k, lerp(e.fx, e.x, u) + (Math.random() - 0.5) * 3 * k, lerp(y0, y1, u) + 9 * k, out);
          return 1;
        }, w, w > 0.3 ? COL.laserHot : COL.white, camera.position);
        spot(e.s, e.x, y1, V1);
        fx.flash(V1, null, 6, COL.laserHot, 0.25, 1.5); fx.ring(V1, null, CFG.RIVAL_GUN_RADIUS * 1.5, COL.laser, 0.4, 1.2);
        fx.sparks(V1, null, 24, COL.lockFull, 30, 0.14, 0.5);
        jolt(e, 0.5, 50);
      } else if (e.type === 'hallend') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 30, PAL.red, 0.8, 1.2);
        cam.shake = Math.max(cam.shake, 1); flash = Math.max(flash, 0.35);
      } else if (e.type === 'dooropen') {
        // The far door's leaves fall in, and the passage beyond breathes out.
        spot(e.s, A.cx, A.floorY + 6, V1);
        fx.explosion(V1, null, 7, PAL.emberHot); fx.sparks(V1, null, 40, PAL.white, 40, 0.16, 0.8);
        fx.dust(spot(e.s, A.cx, A.floorY + 0.6, V2), upV, 40, COL.dust, 30, 2);
        jolt(e, 0.9, 80);
      } else if (e.type === 'slotcut') {
        spot(e.s - 0.5, e.x, e.y, V1);
        fx.flash(V1, null, 5, PAL.white, 0.2, 1.4); fx.sparks(V1, along(e.s, e.x, e.y, p.speed * 0.3), 30, PAL.emberHot, 30, 0.14, 0.6);
      } else if (e.type === 'lance' && e.door) {
        // At the hangar door, at the shutter (art/door.js draws the line).
        if (rival) rival.fired();
        spot(e.s, e.x, e.y, V1); fx.flash(V1, null, 2.6, PAL.emberHot, 0.14, 1.5);
      } else if (e.type === 'lance' || e.type === 'rfire') {
        // The rival's lance at the bulkhead ahead, or beside the mech at what
        // it has picked out: a flare at its mouth.
        if (rival) rival.fired();
        spot(e.s + (e.back ? -1.5 : 1.5), e.x, e.y, V1); fx.flash(V1, along(e.s, e.x, e.y, p.speed), e.type === 'rfire' ? 1.8 : 2.6, PAL.emberHot, 0.14, 1.5);
      } else if (e.type === 'shrug') {
        // Fire aimed at it, stopped on it.
        spot(e.s, e.x, e.y, V1); fx.sparks(V1, along(e.s, e.x, e.y, p.speed), 8, PAL.emberHot, 18, 0.1, 0.35);
      } else if (e.type === 'cleave') {
        // The great blade through what was across the way: a flash down the
        // cut, sparks off it, and a jolt.
        const c = Math.cos(e.tilt), n = Math.sin(e.tilt), long = e.look === 'split' ? 14 : 5;
        for (let i = -2; i <= 2; i++) {
          spot(e.s, e.x - n * long * i / 2, e.y + c * long * i / 2, V1);
          fx.flash(V1, null, i ? 3 : 5, PAL.white, 0.16, 1.4);
          fx.sparks(V1, null, 14, PAL.emberHot, 26, 0.14, 0.7);
        }
        world.consume(e);
        jolt(e, e.look === 'split' ? 0.7 : 0.35, 120);
      } else if (e.type === 'plate') {
        // A plate goes: blown out ahead, or flown through.
        spot(e.s, e.x, e.y, V1);
        const big = e.look === 'breach';
        fx.explosion(V1, null, big ? 14 : 9, PAL.ember); fx.ring(V1, null, big ? 30 : 20, PAL.emberHot, 0.6, 1.4);
        for (let i = 0; i < 12; i++) fx.sparks(spot(e.s, e.x + (Math.random() - 0.5) * 30, e.y + (Math.random() - 0.5) * 20, V2), null, 6, PAL.amber, 40, 0.2, 0.9);
        cam.shake = Math.max(cam.shake, e.crash ? 1.2 : 0.8); flash = Math.max(flash, e.crash ? 0.5 : 0.3);
      } else if (e.type === 'broadside') {
        if (e.near) cam.shake = Math.max(cam.shake, 0.45);
      } else if (e.type === 'caught' || e.type === 'burn') {
        // The fire has the mech: thrown forward through it.
        spot(p.s, p.x, p.y, V1);
        fx.explosion(V1, along(p.s, p.x, p.y, p.speed), 4, PAL.ember);
        cam.shake = Math.max(cam.shake, e.type === 'caught' ? 1 : 0.5); hurt = 1;
      } else if (e.type === 'cruiser') {
        // Ahead, our ships' beams find the cruiser, and it goes up: the picture shakes as it does.
        world.consume(e);
        later.push({ t: 0.6, run: () => { cam.shake = Math.max(cam.shake, 0.75); flash = Math.max(flash, 0.12); } });
      } else if (e.type === 'overheat' || e.type === 'debrishit') {
        // Stage 6's burn (burn.js): the heat boiling off the armour all at once,
        // or wreckage from behind hitting the mech: fire and sparks off it.
        spot(e.s, e.x, e.y, V1);
        const vel = along(e.s, e.x, e.y, p.speed * 0.7);
        fx.flash(V1, vel, e.type === 'overheat' ? 4.5 : 3, PAL.emberHot, 0.25, 1.2);
        fx.sparks(V1, vel, e.type === 'overheat' ? 30 : 20, PAL.ember, 16, 0.14, 0.7);
        if (e.type === 'overheat') flash = Math.max(flash, 0.2);
      } else if (e.type === 'shieldskin') {
        // Stage 6's drop through the planet's shield: a ring of light runs out
        // across it from the mech (art/starfall.js), and the picture jolts.
        world.consume(e);
        flash = Math.max(flash, 0.35); cam.shake = Math.max(cam.shake, 0.7);
      } else if (e.type === 'flagship') {
        // Behind, the whole ship goes up: the sky lights, and the picture shakes.
        world.consume(e);
        flash = Math.max(flash, 0.9);
        later.push({ t: 0.35, run: () => { cam.shake = Math.max(cam.shake, 1.4); } });
      } else if (e.type === 'turn') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, along(e.s, e.x, e.y, p.speed), 6, PAL.ember, 0.3, 1.1);
      } else if (e.type === 'away') {
        spot(e.s, e.x, e.y, V1); fx.flash(V1, along(e.s, e.x, e.y, p.speed), 4, PAL.ember, 0.3, 1.2);
      }
      // --- Stage 6: the crab (art/crab.js; its room, art/core.js).
      else if (e.type === 'crabland') {
        // Down off its cables onto the floor round the well.
        spot(e.s, e.x, e.y + 0.6, V1);
        for (const [n, speed] of [[40, 60], [30, 30]]) fx.dust(V1, upV, n, PAL.white, speed, 3);
        fx.ring(V1, null, 50, PAL.violet, 0.7, 0.9);
        jolt(e, 1.2, 120);
      } else if (e.type === 'clawfire' || e.type === 'snap') {
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, e.type === 'snap' ? 6 : 3.5, PAL.white, 0.14, 1.5);
        if (e.type === 'snap') { fx.sparks(V1, null, 22, PAL.violet, 30, 0.16, 0.5); jolt(e, 0.6, 40); }
      } else if (e.type === 'scissors') cam.shake = Math.max(cam.shake, 0.25);
      else if (e.type === 'clawoff') {
        // It comes off at the shoulder and goes up into the air.
        const at = spot(e.s, e.x, e.y, new THREE.Vector3());
        fx.explosion(at, null, 9, PAL.violet); fx.ring(at, null, 22, PAL.white, 0.6, 1.3);
        fx.sparks(at, null, 40, PAL.white, 40, 0.2, 0.8);
        jolt(e, 1, 80); flash = Math.max(flash, 0.25);
      } else if (e.type === 'clawland') {
        spot(e.s, e.x, A.floorY + 0.6, V1);
        for (const [n, speed] of [[36, 50], [24, 24]]) fx.dust(V1, upV, n, PAL.white, speed, 2.6);
        fx.ring(V1, null, 26, PAL.violet, 0.5, 1.1); fx.sparks(V1, null, 20, PAL.violet, 30, 0.16, 0.6);
        jolt(e, e.under ? 1.4 : 0.9, 60);
      } else if (e.type === 'hatches' || e.type === 'miteout') {
        spot(e.s, e.x, e.y, V1); fx.flash(V1, null, e.type === 'hatches' ? 5 : 2.4, PAL.violet, 0.18, 1.2);
      } else if (e.type === 'cables' || e.type === 'faceopen') {
        spot(e.s, e.x, e.y, V1);
        fx.ring(V1, null, e.type === 'faceopen' ? 24 : 40, PAL.violet, 0.7, 1.2);
        if (e.type === 'faceopen') { fx.flash(V1, null, 14, PAL.white, 0.4, 1.2); jolt(e, 0.6, 80); }
      } else if (e.type === 'gather') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 30, PAL.white, 0.5, 0.8);
      } else if (e.type === 'greatlaser') {
        // The beam: the room lights up and shakes.
        spot(e.s, e.x, e.y, V1); fx.flash(V1, null, 40, PAL.white, 0.35, 1.6);
        cam.shake = Math.max(cam.shake, 1.1); flash = Math.max(flash, 0.45);
      // --- The hangar door (art/door.js draws most of it): the rival through a
      // projector, the shutter going and landing, the fins burning out, and
      // the rival thrown back past the mech, dark.
      } else if (e.type === 'cleave') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 14, PAL.emberHot, 0.4, 1.3); fx.flash(V1, null, 6, PAL.white, 0.15, 1.4);
        jolt(e, 0.5, 60);
      } else if (e.type === 'barrierdown') jolt(e, 0.25, 80);
      else if (e.type === 'barfire') cam.shake = Math.max(cam.shake, 0.35);
      else if (e.type === 'doorfalls' && doorArt) {
        jolt(e, 0.7, 120); flash = Math.max(flash, 0.25);
        later.push({ t: 1.3, run: () => { const at = doorArt.shutterAt(new THREE.Vector3()); fx.dust(at, pathUp, 50, COL.dust, 40, 2.6); fx.sparks(at, null, 30, PAL.amber, 30, 0.14, 0.6); cam.shake = Math.max(cam.shake, 0.9); } });
      } else if (e.type === 'finfail') {
        spot(e.s, e.x, e.y, V1); fx.explosion(V1, null, 3, PAL.white); fx.sparks(V1, null, 16, PAL.violet, 26, 0.12, 0.5);
      } else if (e.type === 'lensspent') {
        spot(e.s, e.x, e.y, V1); fx.ring(V1, null, 40, PAL.violet, 0.8, 1.2);
      } else if (e.type === 'rivallost') {
        spot(e.s, e.x, e.y, V1); fx.explosion(V1, null, 6, PAL.white); fx.ring(V1, null, 16, PAL.white, 0.5, 1.4);
        cam.shake = Math.max(cam.shake, 0.6);
      } else if (e.type === 'shellthrow') {
        spot(e.s, e.x, e.y, V1); fx.flash(V1, null, 5, PAL.violet, 0.2, 1.4); fx.sparks(V1, null, 24, PAL.white, 30, 0.14, 0.5);
        cam.shake = Math.max(cam.shake, 0.8);
      } else if (e.type === 'scuttle') jolt(e, 0.3, 60);
      else if (e.type === 'crabdown') {
        // The lens goes dark.
        const at = spot(e.s, e.x, e.y, new THREE.Vector3());
        fx.explosion(at, null, 14, PAL.white); fx.ring(at, null, 46, PAL.violet, 0.8, 0.6); plates(at, 7, 1.8, e);
        for (let i = 0; i < 6; i++) later.push({ t: 0.1 + i * 0.15, run: () => {
          V1.copy(at).add(V2.set((Math.random() - 0.5) * 30, (Math.random() - 0.3) * 12, (Math.random() - 0.5) * 30));
          fx.explosion(V1, null, 4 + Math.random() * 4, i % 2 ? PAL.violet : PAL.white);
        } });
        cam.shake = Math.max(cam.shake, 1.2); flash = Math.max(flash, 0.6);
      } else if (e.type === 'crabsink') {
        spot(e.s, e.x, e.y + 1, V1);
        fx.dust(V1, upV, 50, PAL.white, 50, 3.2); fx.ring(V1, null, 40, PAL.violet, 0.8, 1.2);
        jolt(e, 1, 120);
      } else if (e.type === 'crabgone') {
        // Far down the well, the core takes it.
        spot(e.s, e.x, e.y - 40, V1); fx.flash(V1, null, 50, PAL.white, 0.6, 1.4);
        later.push({ t: 0.4, run: () => { cam.shake = Math.max(cam.shake, 1.4); flash = Math.max(flash, 0.5); } });
      } else if (e.type === 'shellpass') {
        spot(e.s, e.x, e.y, V1);
        fx.flash(V1, null, 16, PAL.cyan, 0.4, 1.6);
        fx.ring(V1, null, 40, PAL.cyan, 0.9, 1.4);
        fx.ring(V1, null, 18, PAL.ember, 0.5, 1.2);
      }
    }
  }

  // sideOn: the side-on camera (scrolling stages only). front: false in play;
  // 'title' is the slow orbit behind the start screen and the briefing;
  // 'hangar' a closer one, with the mech in what the hangar's card leaves
  // clear: `free` is that much of the picture's width, from the left.
  // show: the cutscene that is up (scene.js), or null. The simulation stands
  // still under one; the camera is the scene's, the mech's and the rival's
  // rigs take the poses it names and are drawn moved as it says, and shots,
  // marks and the reticle are not drawn. Drawing only, as all of this is.
  // The first time a thing is drawn the driver stops to make its shader ready
  // and to take in its textures: so everything there is, a kill's fire and
  // pieces and the stage's later places included, is drawn once, behind the
  // launch card, into a picture that is thrown away. Lamps that are out stay
  // out, since how many are lit is part of every shader. Another tier has
  // shaders of its own, and is made ready in the same way.
  let warmed = null;
  function warm() {
    const back = [], set = (o, k, v) => { const was = o[k]; if (was !== v) { back.push(() => { o[k] = was; }); o[k] = v; } };
    const visit = (o, shown) => {
      if (o.isLight) { if (!shown) set(o, 'visible', false); return; }
      const on = shown && o.visible;
      set(o, 'visible', true);
      if (o.geometry) {
        const g = o.geometry, { start, count } = g.drawRange;
        set(o, 'frustumCulled', false);
        if (o.isInstancedMesh && !o.count) set(o, 'count', 1);
        if (g.isInstancedBufferGeometry && !g.instanceCount) set(g, 'instanceCount', 1);
        if (!count) { g.setDrawRange(start, 3); back.push(() => g.setDrawRange(start, count)); }
      }
      for (const c of o.children) visit(c, on);
    };
    for (const o of scene.children) visit(o, true);
    const any = UNDER.any;
    UNDER.any = true;
    post.render(0, 0, picture);
    UNDER.any = any;
    for (const undo of back.reverse()) undo();
    post.cut();
    warmed = post.quality;
  }

  function render(sim, dt, sideOn, front, free = 0, show = null) {
    const title = !!front, hangar = front === 'hangar';
    const p = sim.player;
    const arena = sim.mode === 'arena';
    // On to the stage's next arena (or back to its first, for a new run).
    if (sim.stage.arena !== A) {
      A = sim.stage.arena;
      placeAt(A.cs, A.cx, 0, M); upV.setFromMatrixColumn(M, 1);
      focus.s = A.cs; focus.x = A.cx; focus.y = A.cy; focus.on = false;
    }
    // Held at a fight on the path (held.js): the mech is free in the room
    // beside the car, as in an arena, but on the path, turned to face the car.
    const held = sim.mode === 'held', loose = arena || held;
    // Held in a box before a wall (stage 6's hangar door) the camera stays behind the mech.
    const boxed = held && !!sim.hold && !!sim.hold.box, sideHeld = held && !boxed;
    if (sim.hold) heldAt = sim.hold;
    const boss = sim.boss;
    clock += dt;
    // The last picture (art/ending.js): once a stage that ends the game is clear.
    const last = !!world.ending && sim.state === 'clear' && !title;
    // A boss made of parts is looked at where it is locked on, but a little up
    // towards its hull; and the eye is drawn, not thrown, from part to part.
    const part = boss && boss.parts ? sim.target : null;
    // Once the hall's fight is over it is the rival, going for the far door.
    const after = !boss && sim.leaving && sim.leaving.ace && arena ? sim.leaving.ace : null;
    // Once the crab has gone, the mech leaves by itself: the way out ahead of it.
    const out = !boss && arena && sim.leaving && sim.leaving.kind === 'crab' && sim.leaving.away;
    // Once the dish's fight is over the mech is flown (dish.js): the rival is
    // watched, thrown into the mount and getting up out of the wreck, and
    // when it takes off the eye goes to the far rim, ahead of the mech.
    const dishOut = !boss && arena && sim.leaving && sim.leaving.kind === 'rival' && sim.leaving.dish ? sim.leaving : null;
    const dishWay = !!dishOut && dishOut.act === 'away';
    if (boss && boss.parts) {
      const to = part || boss, k = focus.on ? ease(5, dt) : 1, hull = boss.kind === 'walker';
      focus.s = lerp(focus.s, to.s, k); focus.x = lerp(focus.x, to.x, k); focus.y = lerp(focus.y, part && hull ? lerp(part.y, boss.y + CFG.WALKER_HULL[2], 0.35) : to.y, k);
      focus.on = true;
    } else if (boss) { focus.s = boss.s; focus.x = boss.x; focus.y = boss.y; }
    else if (after) { const k = ease(3, dt); focus.s = lerp(focus.s, after.s, k); focus.x = lerp(focus.x, after.x, k); focus.y = lerp(focus.y, after.y, k); }
    else if (out) { const k = ease(2, dt); focus.s = lerp(focus.s, A.entryS - 300, k); focus.x = lerp(focus.x, A.cx, k); focus.y = lerp(focus.y, 0, k); }
    else if (dishWay) { const k = ease(1.6, dt); focus.s = lerp(focus.s, A.exitS + 200, k); focus.x = lerp(focus.x, A.cx, k); focus.y = lerp(focus.y, A.floorY + CFG.DISH_OUT_Y, k); }
    else if (dishOut) { const k = ease(3, dt); focus.s = lerp(focus.s, dishOut.s, k); focus.x = lerp(focus.x, dishOut.x, k); focus.y = lerp(focus.y, dishOut.y, k); }
    else focus.on = false;
    for (let i = later.length - 1; i >= 0; i--) { later[i].t -= dt; if (later[i].t <= 0) { later[i].run(); later.splice(i, 1); } }
    placeAt(p.s, 0, 0, M); pathUp.setFromMatrixColumn(M, 1);
    const up = arena ? upV : pathUp;

    // --- The mech: placed on the path frame. On the path it banks into
    // sideways movement; in the arena it also turns to face the boss and
    // stands more upright, tipping forward as it flies at it.
    moveOf(show, 'mech', MOVE);
    placeAt(p.s + MOVE[2], p.x + MOVE[0], p.y + MOVE[1], mech.root.matrix);
    mech.root.matrixWorldNeedsUpdate = true;
    const onFloor = p.grounded;                 // on the path only with its power out, when it runs
    const sliding = !p.power && !loose && p.slideT > 0;
    // In the hangar it hangs upright, to be looked over.
    let side = p.vx, wantYaw = 0, wantPitch = hangar ? -0.1 : -0.6, wantBank = -p.vx * 0.022, wantNod = p.vy * 0.014, ahead = 0, across = 0;
    if (loose) {
      wantYaw = Math.atan2(-p.face.x, p.face.s);
      ahead = p.face.s * p.vs + p.face.x * p.vx;
      across = -p.face.x * p.vs + p.face.s * p.vx;
      // Measured against top speed, so a dash does not roll the mech right over.
      side = clamp(across / CFG.ARENA_SPEED, -1, 1);
      const fwd = clamp(ahead / CFG.ARENA_SPEED, -0.4, 1);
      wantPitch = onFloor ? -0.03 - 0.2 * fwd : -0.12 - 0.45 * fwd;
      wantBank = -side * (onFloor ? 0.16 : 0.5);
      wantNod = onFloor ? 0 : clamp(p.vy / CFG.ARENA_SPEED, -1, 1) * 0.35;
      side *= 24;                                             // in the units the path uses, for the twist below
    }
    else if (!p.power) {
      // Running the path on its feet, or sliding, or in the air off a jump.
      wantPitch = sliding ? 0.62 : onFloor ? -0.26 : -0.12;
      wantNod = onFloor ? 0 : clamp(p.vy * 0.006, -0.2, 0.2); wantBank *= sliding ? 0.2 : 0.6; ahead = p.speed;
    }
    let turn = wantYaw - yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));        // the short way round
    yaw += turn * ease(14, dt);
    pitch = lerp(pitch, wantPitch, ease(sliding ? 20 : onFloor ? 12 : 6, dt));
    leanZ = lerp(leanZ, wantBank, ease(12, dt));
    leanX = lerp(leanX, wantNod, ease(12, dt));
    mech.lean.rotation.set(leanX, yaw - side * 0.006, leanZ);
    const over = Math.hypot(ahead, across);
    const push = loose ? p.speed / CFG.ARENA_SPEED * 0.9 : 0.35 + (p.mult - CFG.THROTTLE_MIN) * 0.9;
    mech.setLoadout({ weapon: p.weapon, back: p.parts.back, shoulders: p.parts.shoulders, frame: p.parts.frame, blade: p.parts.blade });
    mech.animate({
      dt, grounded: onFloor, pitch, over, top: CFG.ARENA_SPEED,
      dirA: over > 0.5 ? ahead / over : 0, dirR: over > 0.5 ? across / over : 0,
      cycle: (p.stride / CFG.ARENA_STRIDE) * Math.PI,
      thrust: push + (p.dashT > 0 ? 1.2 : 0) + (p.boosting ? 1.3 : 0),
      boost: p.boosting ? 1 : 0, safe: p.dashT > 0 && p.power ? 1 : 0, dark: !p.power,
      guard: p.shieldMax ? p.shield / p.shieldMax : 0, hull: p.hull / p.maxHull,
      locked: p.laserMax ? p.locks.length / p.laserMax : 0,
      blade: bladePose(p, bladeNow),
      // With nothing in them the guns are carried low, out of the way of a run.
      carry: hangar ? 1 : !p.power && !loose ? 0.55 : 0,
      slide: sliding ? 1 : 0, leap: !p.power && !onFloor ? 1 : 0, sprint: !p.power && !loose ? 1 : 0,
    });
    if (mech.pose) mech.pose(show ? show.pose.mech || null : null, dt);
    const shown = sim.state !== 'dead' && !(p.inv > 0 && Math.floor(clock * 22) % 2 === 0);
    mech.root.visible = shown;

    // The blade's cut: an arc of light across the front of the mech, out near
    // its reach, drawn as the blade passes and fading behind it. It alternates:
    // one swing goes left to right and dips, the next comes back.
    for (let i = slashes.length - 1; i >= 0; i--) {
      const sl = slashes[i];
      sl.age += dt;
      const head = clamp((sl.age - CFG.BLADE_WINDUP) / CFG.BLADE_CUT, 0, 1);
      const fade = 1 - clamp((sl.age - CFG.BLADE_WINDUP - CFG.BLADE_CUT) / SLASH_FADE, 0, 1);
      if (fade <= 0 || !shown) { slashes.splice(i, 1); continue; }
      if (head <= 0) continue;
      const reach = p.bladeReach * 0.88, fs = p.face.s, fx_ = p.face.x, N = 16;
      for (const [r, width, color] of [[reach, 1.7, COL.blade], [reach * 0.72, 1.0, COL.bladeHot]]) {
        fx.ribbon(N, (j, out) => {
          const u = (j / (N - 1)) * head, a = sl.side * (1.5 - 3 * u);       // round from one side to the other
          const ahead = Math.cos(a) * r, left = Math.sin(a) * r;
          spot(p.s + fs * ahead + fx_ * left, p.x + fx_ * ahead - fs * left, p.y + 0.4 + 0.28 * left * sl.side, out);
          return fade * (0.25 + 0.75 * u / head) * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.04 + 0.92 * u))));
        }, width, color, camera.position);
      }
    }

    // Drop-line, ring and a dark patch on the floor below, or on the piece of
    // cover the mech is over.
    let under = arena ? A.floorY : boxed ? DECK : p.power ? floorY(p.s) : Math.max(floorY(p.s), p.groundY);
    if (arena) for (const o of A.cover) if (p.s > o.s0 && p.s < o.s1 && p.x > o.x0 && p.x < o.x1 && o.y1 < p.y) under = Math.max(under, o.y1);
    // Held over the car: its roof, or a tower's top, or the sand off its end.
    if (held) for (const o of sim.hold.boxes) if (p.s > o.s0 && p.s < o.s1 && p.x >= o.x0 && p.x <= o.x1 && o.y1 < p.y + 0.5) under = Math.max(under, o.y1);
    const giantHull = arena ? hullOf(sim) : null;          // or the back of the walker, when it is over that
    if (giantHull && p.y > giantHull.y && inFootprint(giantHull, p, 0)) under = Math.max(under, giantHull.y + giantHull.half[2]);
    const fy = under + 0.1;
    const dp = dropGeo.attributes.position.array;
    rail.toWorld(p.s, p.x, p.y - 2.2, W); dp[0] = W[0]; dp[1] = W[1]; dp[2] = W[2];
    rail.toWorld(p.s, p.x, fy, W); dp[3] = W[0]; dp[4] = W[1]; dp[5] = W[2];
    dropGeo.attributes.position.needsUpdate = true;
    placeAt(p.s, p.x, fy, shadow.matrix);
    const height = p.y - fy, patch = clamp(1.5 - height * 0.04, 0.5, 1.5);
    placeAt(p.s, p.x, fy - 0.03, shade.matrix); shade.matrix.scale(SC.set(patch, 1, patch));
    shade.material.opacity = clamp(0.6 - height * 0.02, 0.12, 0.6);
    shadow.matrixWorldNeedsUpdate = shade.matrixWorldNeedsUpdate = true;
    drop.visible = shadow.visible = shade.visible = shown;
    drop.visible = shown && !onFloor;
    if (onFloor && !loose) shadow.visible = false;                            // its feet say where it is
    // Sliding, sparks off the leg under it, and spray.
    if (sliding && onFloor && shown && dt > 0) {
      along(p.s, p.x, p.y, p.speed * 0.35);
      for (const x of [-0.35, 0.35]) if (Math.random() < dt * 70) fx.sparks(spot(p.s + 0.4, p.x + x, p.groundY + 0.15, V1), VEL, 2, PAL.amber, 9, 0.09, 0.35);
      if (Math.random() < dt * 40) fx.dust(spot(p.s, p.x, p.groundY + 0.2, V1), pathUp, 3, COL.wet, 12, 0.6);
    }

    // --- Enemies ---
    foes.begin(); drew = 0;
    spot(p.s, p.x, p.y, V2);
    for (const e of sim.enemies) {
      if (e.of === 'battlecar') continue;            // the battle car's weapons: art/battlecar.js
      if (e.of === 'door' && e.type !== 'flyer') continue;   // the door's projectors and shutter: art/door.js
      // Against a bright sky the place asks for them dark, with their lamps up.
      const kind = VARIANT[e.variant], big = kind ? kind.size : 1, lamp = (kind ? kind.lamp : 1) * world.foe.lamp;
      const hot = e.flash > 0, tint = hot ? COL.hot : FOE_TINT.copy(kind ? kind.tint : COL.white).multiplyScalar(world.foe.tint);
      spot(e.s, e.x, e.y, V1);
      if (hot) fx.glow(V1, e.radius * 1.6, COL.white, 0.5);
      if (e.type === 'lancer') { lancers.put(e, floorY(e.s), clock, tint, lamp, big, fx, camera.position); continue; }
      if (e.mite) continue;                         // the crab's: art/crab.js
      if (e.type === 'stone') continue;             // the rockfall's: art/starfall.js
      // What it is drawn as: its own look, or (the engine's drones, the door's
      // fighters) the first the stage has of its kind.
      const look = foes.has(e.look) ? e.look : (stage.foes[e.type] || stage.foes.flyer)[0], size = LOOKS[look].size * big;
      if (e.type === 'flyer' || e.type === 'gunship') {
        // They face the mech, and bank as they weave.
        const k = size, ready = e.fireCd < 0.3 && e.rel < 150;
        M.identity().lookAt(V1, V2, up).setPosition(V1);
        M.multiply(M2.makeRotationZ(clamp(e.vx * 0.04, -0.7, 0.7))).scale(SC.set(k, k, k));
        TMP.setScalar((ready ? 2.6 : 1) * lamp);
        foes.put(look, M, tint, TMP); remember(e, look, M, world.foe.tint);
        fx.glow(V1, e.radius * (ready ? 2.6 : 2), PAL.ember, ready ? 0.55 : 0.16);
      } else if (e.type === 'mine') {
        const armed = e.fuse >= 0, blink = armed ? (Math.floor(clock * 18) % 2 ? 4 : 0.5) : 0.8 + 0.3 * Math.sin(clock * 3 + e.id);
        placeAt(e.s, e.x, e.y, M);
        // A buoy keeps its mast up, and only turns; the others tumble.
        M.multiply(M2.makeRotationY(clock * 0.5 + e.id));
        if (look === 'buoy') M.multiply(M2.makeRotationX(0.12 * Math.sin(clock * 1.3 + e.id))); else M.multiply(M2.makeRotationX(clock * 0.31 + e.id * 2));
        M.scale(SC.set(size, size, size));
        TMP.setScalar(blink);
        foes.put(look, M, tint, TMP); remember(e, look, M, world.foe.tint);
        fx.glow(V1, armed ? 5 : 3, PAL.red, armed ? (blink > 1 ? 0.8 : 0.15) : 0.12);
      } else if (e.type === 'turret') {
        // The base is bolted to whichever surface it sits on; the head tracks the mech.
        const turnZ = e.where === 'roof' ? Math.PI : e.where === 'left' ? -Math.PI / 2 : e.where === 'right' ? Math.PI / 2 : 0;
        const reach = e.where === 'floor' || e.where === 'roof' ? 0.6 + FLOOR_MARGIN : 0.6 + 2;
        // The post is one unit tall: from the collar, 0.42 under the head, down to the surface.
        placeAt(e.s, e.x, e.y, M).multiply(M2.makeRotationZ(turnZ));
        V3.setFromMatrixColumn(M, 1);
        M.multiply(M2.makeTranslation(0, -0.42, 0)).scale(SC.set(1.75 * big, reach - 0.42, 1.75 * big));
        const ready = !e.dead && e.fireCd < 0.25 && e.s - p.s > CFG.TURRET_RANGE_NEAR && e.s - p.s < CFG.TURRET_RANGE_FAR;
        TMP.setScalar(e.dead ? 0.02 : (ready ? 2.8 : 1) * lamp);
        foes.put('post', M, tint, TMP);
        // One whose power is out hangs its head, wherever it was looking.
        if (e.dead) { placeAt(e.s, e.x, e.y, M).multiply(M2.makeRotationY(Math.PI + 1.7 * Math.sin(e.s * 12.9))).multiply(M2.makeRotationX(-0.45)).scale(SC.set(size, size, size)); foes.put(look, M, tint, TMP); continue; }
        M.identity().lookAt(V1, V2, V3).setPosition(V1).scale(SC.set(size, size, size));
        foes.put(look, M, tint, TMP); remember(e, look, M, world.foe.tint);
        fx.glow(V1, ready ? 4.5 : 3.2, PAL.violet, ready ? 0.6 : 0.14);
      }
    }
    if (running) { lancers.pieces(sim, dt); lancers.marks(sim, clock, fx, camera.position); falls.frame(sim, dt, clock, fx, camera.position); }
    foes.end();

    // --- The rival's frame: where it is, turned the way it faces, posed by
    // what it is doing; a light at its back when it flies.
    // Beaten, it is still drawn while it reels and goes (sim.leaving), until
    // the stage is called clear: by then it is a long way off.
    // In the relay hall it is the hall's own (boss.ace), and on the way out
    // from it the one flying with the mech (sim.escort), on the path.
    const duelling = !!boss && boss.kind === 'rival';
    const hallB = [boss, sim.leaving].find((b) => b && b.kind === 'hall');
    const escort = !arena && sim.escort && !sim.escort.gone ? sim.escort : null;
    const ace = duelling ? boss : hallB && arena ? hallB.ace : escort
      || (sim.leaving && sim.leaving.kind === 'rival' && sim.state === 'play' ? sim.leaving : null);
    if (rival) rival.root.visible = !!ace;
    // At the hangar door it flies in the box as in an arena; thrown back at the
    // end, it reels, dark.
    const doorB = held && boss && boss.kind === 'door' ? boss : null;
    if (ace) {
      const atDoor = !!doorB && ace === doorB.ace, lost = atDoor && ace.act === 'lost';
      const finsOut = atDoor && doorB.fins.some((f) => f.state !== 'home'), path = !!escort && !atDoor;
      const gone = ace.ai === 'gone' || ace.act === 'away', away = !lost && (gone && ace.aiT <= 0 || ace.act === 'away');
      const winding = ace.ai === 'windup' && ace.attack === 'rush';
      // The cut: the great blade drawn back, to the side it will go from, and
      // then swung through the fan.
      const cutting = !!sim.cut && ace.attack === 'cut' && (ace.ai === 'windup' || ace.ai === 'attack');
      // Beside the mech on stage 6's climb, cutting what is across the way (companion.js).
      const slash = path ? ace.slash : null;
      const swing = cutting ? sim.cut.state === 'cut' : !!slash && slash.swing;
      const flying = Math.hypot(ace.vs, ace.vx);
      const aUp = escort ? pathUp : upV;
      moveOf(show, 'rival', MOVE);
      spot(ace.s + MOVE[2], ace.x + MOVE[0], ace.y + MOVE[1], V1);
      spot(ace.s + MOVE[2] + ace.face.s, ace.x + MOVE[0] + ace.face.x, ace.y + MOVE[1], V3);
      rival.root.matrix.identity().lookAt(V1, V3, aUp).setPosition(V1);
      rival.root.matrixWorldNeedsUpdate = true;
      // On the path it goes as fast as the mech: it flies flat out, whichever
      // way it faces, and only its own way across shows.
      const ahead = path ? (ace.face.s > 0 ? 0.9 : -0.25) * CFG.ARENA_SPEED : ace.face.s * ace.vs + ace.face.x * ace.vx;
      const across = path ? ace.vx * Math.sign(ace.face.s || 1) : -ace.face.x * ace.vs + ace.face.s * ace.vx;
      rival.animate({
        dt, grounded: ace.grounded, top: CFG.ARENA_SPEED, climb: ace.vy,
        ahead, across,
        cycle: ace.stride / CFG.ARENA_STRIDE * Math.PI, wait: ace.ai === 'intro',
        pose: lost ? 'reel' : atDoor && ace.act === 'pinned' ? 'open' : ace.rushing || away ? 'rush' : cutting || slash ? 'cut' : winding || ace.ai === 'cut' ? 'wind' : gone || ace.ai === 'down' || (ace.ai === 'open' && ace.reeling) ? 'reel' : ace.ai === 'open' ? 'open'
          : ace.ai === 'shift' ? 'shift' : ace.attack === 'swarm' && (ace.ai === 'windup' || ace.ai === 'attack') ? 'swarm' : null,
        second: ace.phase === 2, charge: ace.charge, rise: escort ? 0 : Math.atan2(ace.vy, flying || 1e-6),
        blade: slash ? slash.blade : swing ? bladeAngle(sim.cut) / sim.cut.half : cutting ? -sim.cut.way : -1, swing, dark: !!ace.dark,
      });
      // (Stage 6's first half: up out of the dish's wreck it looks up at the
      // sky, in play as in the scene there, so the scene ends on it.)
      if (rival.pose) rival.pose((show && show.pose.rival) || (ace.dish && ace.ai === 'look' ? 'lookup' : null), dt);
      rival.root.updateMatrixWorld(true);
      const fast = ace.rushing || away;
      const push = fast || escort ? 1.5 : ace.grounded ? 0.25 : 0.6 + 0.6 * Math.min(1.5, ace.speed / CFG.ARENA_SPEED);
      if (!ace.dark) fx.glow(rival.thrustAt(V3), 2.2 * push + 0.15 * Math.sin(clock * 37), PAL.ember, 0.5 * push);
      if (ace.flash > 0) fx.glow(V1, 5, COL.white, 0.35);
      // Its forearm blades light as it coils, and burn all the way down the rush
      // (at the dish, where they are the great blade, that does instead).
      const lit = ace.rushing || ace.ai === 'cut' ? 1 : winding ? ace.charge : 0;
      if (lit > 0 && !great) {
        const quick = sim.beam && sim.beam.state === 'lock' && Math.floor(clock * 20) % 2 ? 1.5 : 1;
        for (let i = 0; i < 2; i++) fx.glow(rival.bladeAt(i, V3), (0.6 + 0.8 * lit) * quick, PAL.emberHot, 0.2 + 0.35 * lit);
      }
      // The great blade's seam burns as it is drawn back, beats once the cut is
      // locked, and is white-hot as it goes through.
      if (great && !gone && !ace.dark) {
        const locked = cutting && sim.cut.state === 'lock', blink = Math.floor(clock * 20) % 2 ? 1 : 0.5;
        const heat = swing ? 1.6 : locked ? 1.1 * blink : cutting ? 0.7 : slash ? 0.3 + 0.8 * ace.charge : ace.rushing ? 1.2 : winding ? 0.3 + 0.7 * ace.charge : 0.25;
        for (const k of [0.35, 0.7, 1]) fx.glow(rival.greatAt(k, V3), 0.5 + 0.9 * heat, swing ? PAL.emberHot : PAL.ember, 0.12 + 0.22 * heat);
      }
      // In the second phase a light sits at the end of each open vane, and
      // swells as the swarm gathers there.
      if (ace.phase === 2 && !finsOut && !ace.dark) {
        const gather = ace.attack === 'swarm' && ace.ai === 'windup' ? ace.charge : 0;
        for (let i = 0; i < 4; i++) fx.glow(rival.vaneAt(i, V3), 0.45 + 1.2 * gather + 0.06 * Math.sin(clock * 31 + i), PAL.ember, 0.2 + 0.35 * gather);
      }
      // What it leaves behind it at speed: a thin line of fading light. (Kept
      // dim: a rush comes straight at the camera, and these pile up on screen.)
      if (fast && !ace.dark) fx.flash(rival.thrustAt(V3), path ? along(ace.s, ace.x, ace.y, p.speed) : null, 1.3, PAL.ember, 0.16, 0.45);
    }

    // Its fins: each drawn where it is while off its back, and its vane on the
    // rig hidden. Over a relay it turns slowly, point down; flown out, it points
    // down its line; dropped, it lies flat where it fell.
    if (fins) {
      const dishB = [boss, sim.leaving].find((b) => b && b.kind === 'rival' && b.dish);
      const fl = hallB && arena ? hallB.fins : dishB && arena ? dishB.fins : doorB ? doorB.fins : null;
      for (let i = 0; i < 4; i++) {
        const f = fl && fl[i], g = fins[i], vane = rival.vanes[i % 2][i < 2 ? 'high' : 'low'];
        const off = !!f && f.state !== 'gone' && !(f.state === 'home' && f.docked);
        vane.visible = !f || (!off && f.state !== 'gone');
        g.visible = off;
        if (!off) continue;
        spot(f.s, f.x, f.y, V1);
        // Stage 4: a cutscene may draw the rival's own fin (not a relay's) moved, coming home.
        if (show && f.state === 'home') { moveOf(show, 'fin', MOVE); spot(f.s + MOVE[2], f.x + MOVE[0], f.y + MOVE[1], V1); }
        let spin = 0;
        if (f.line) spot(f.s + f.line.ds, f.x + f.line.dx, f.y + f.line.dy, V3).sub(V1).normalize();
        else if (f.state === 'ward') { V3.copy(upV).negate(); spin = clock * 1.3 + i; }
        // The door's ward: out round the rival's middle, pointing out and towards the lens.
        else if (f.state === 'shield' && doorB) { spot(doorB.ace.s, doorB.ace.x, doorB.ace.y, V3); V3.subVectors(V1, V3).normalize(); spin = 0; }
        else if (f.state === 'lie' || f.state === 'fall') { spot(f.s + Math.cos(i * 2.1), f.x + Math.sin(i * 2.1), f.y, V3).sub(V1).normalize(); spin = Math.PI / 2; }
        else { spot(f.s + f.vs * 0.01, f.x + f.vx * 0.01, f.y + f.vy * 0.01, V3).sub(V1); if (V3.lengthSq() < 1e-8) V3.copy(upV); V3.normalize(); spin = clock * 4; }
        QF.setFromUnitVectors(finTip, V3).premultiply(QS.setFromAxisAngle(V3, spin));
        V2.copy(V1).addScaledVector(V3, -finLen * FIN_SCALE * 0.5);
        g.matrix.compose(V2, QF, SC.set(FIN_SCALE, FIN_SCALE, FIN_SCALE));
        g.matrixWorldNeedsUpdate = true;
        // Its light: cold over a relay, hot as it aims, a flare when it fires.
        const tipAt = V2.copy(V1).addScaledVector(V3, finLen * FIN_SCALE * 0.5);
        if (f.state === 'ward' || f.state === 'shield') fx.glow(tipAt, 1.4 + 0.2 * Math.sin(clock * 9 + i), COL.laser, 0.4);
        else if (f.state === 'aim' || f.state === 'lock') fx.glow(tipAt, f.state === 'lock' ? 2.2 : 1.4, PAL.emberHot, f.state === 'lock' && Math.floor(clock * 20) % 2 ? 0.7 : 0.35);
        else if (f.state !== 'lie') fx.glow(tipAt, 0.9, PAL.ember, 0.25);
      }
    }
    // The fins' lines: thin while they follow the mech, blinking once locked,
    // and for a moment the shot itself, down the whole of it.
    for (let i = 0; i < finLines.length; i++) {
      const L = sim.lines[i], { line, core } = finLines[i];
      line.visible = core.visible = !!L && L.len > 0.05 && arena;
      if (!line.visible) continue;
      spot(L.s, L.x, L.y, V1); spot(L.s + L.ds * L.len, L.x + L.dx * L.len, L.y + L.dy * L.len, V3);
      if (L.gun) { gunLine(L, line, core); continue; }
      const firing = L.state === 'fire', k = firing ? Math.max(0, L.t / CFG.FIN_FLASH) : 0;
      const r = firing ? CFG.FIN_RADIUS * (0.5 + 0.6 * k) : L.state === 'lock' ? 0.14 : 0.06;
      line.matrix.identity().lookAt(V1, V3, upV).setPosition(V1).scale(SC.set(r, r, V2.copy(V3).sub(V1).length()));
      core.matrix.copy(line.matrix).scale(SC.set(0.4, 0.4, 1));
      line.matrixWorldNeedsUpdate = core.matrixWorldNeedsUpdate = true;
      core.visible = firing;
      if (firing) { line.material.color.setRGB(2.2, 0.7, 0.25).multiplyScalar(0.4 + k); core.material.color.setRGB(2.6, 2.3, 2).multiplyScalar(0.4 + k); }
      else if (L.state === 'lock') line.material.color.setRGB(2.4, 0.45, 0.15).multiplyScalar(Math.floor(clock * 20) % 2 ? 1 : 0.4);
      else line.material.color.setRGB(0.8, 0.16, 0.06);
      if (!firing) fx.glow(V3, L.state === 'lock' ? 1.6 : 0.9, PAL.ember, L.state === 'lock' ? 0.35 : 0.12);
    }

    // --- The walker: the hull and the legs where the simulation has them. It is
    // left lying where it fell.
    const beast = [boss, sim.leaving].find((b) => b && b.kind === 'walker');
    if (giant) giant.root.visible = !!beast;
    // (Stage 3's story: the scene is handed on, for a foot it draws coming down.)
    if (beast) giant.animate(beast, dt, A.floorY, fx, camera.position, spot(p.s, p.x, p.y, V3), sim.beam, show);
    // --- The engine: where the simulation has it, and its gun.
    const loco = [boss, sim.leaving].find((b) => b && b.kind === 'loco');
    const unmet = !!unfought && !arena && sim.mode === 'path' && p.s > locoA.entryS - ENGINE_SEEN;
    if (engine) engine.root.visible = (!!loco && arena) || unmet;
    if (loco && engine && arena) engine.animate(loco, dt, fx, camera.position, p);
    else if (unmet) engine.animate(unfought, dt, fx, camera.position);
    // --- The crab: its shell, legs and claws where the simulation has them, its
    // beams and marks, until it has gone down through the well.
    const crabB = [boss, sim.leaving].find((b) => b && b.kind === 'crab');
    if (crab) crab.root.visible = !!crabB && arena && !crabB.gone;
    // (Handed the scene that is up: in helm-ends its lamps flicker and its cables let go one at a time.)
    if (crabB && crab && arena && !crabB.gone) { crab.animate(crabB, dt, fx, spot(p.s, p.x, p.y, V3), show); crab.marks(crabB, dt, clock, fx); }
    // --- The battle car: where the stage lays it, as the simulation has it
    // once it is fought, and its wreck after, rolling on.
    if (battle) {
      const h = sim.holds[carHold.index], resting = h.state === 'ahead' || h.state === 'past';
      const back = resting && stage.lag ? stage.lag(p.s) : 0;
      if (back !== restLag) { restLag = back; carAtRest = restingCar({ ...carHold, car: carHold.car - back }); }
      const car = resting ? carAtRest : h.foe || carAtRest;
      battle.root.visible = !arena;
      if (!arena) battle.animate(car, dt, fx);
    }
    // --- The hangar door: its shutter, projectors and barrier, its guns, its bar
    // and its lens, as the simulation has them (art/door.js).
    if (doorArt) {
      doorArt.root.visible = !arena;
      if (!arena) doorArt.animate(sim, sim.holds[doorHold.index], dt, fx, camera.position);
    }
    // What it does to the paving, and what it is preparing. The air shakes as
    // the pulse gathers.
    if (shock) { shock.frame(sim, dt, clock, fx); shock.gather(boss, dt, clock, fx, giant.muzzle, camera.position); }
    if (sim.pulse && !sim.pulse.out) cam.shake = Math.max(cam.shake, 0.05 + 0.2 * sim.pulse.k * sim.pulse.k);

    // --- The warden turns to face the mech; its eye and blades show what is coming.
    const ward = !!boss && boss.kind === 'warden';
    foes.boss.root.visible = ward || !!going;
    if (going && !ward) {
      // Done for, and still there: it shakes, and sinks, until the last blast.
      going.elements[13] -= 2.4 * dt;
      foes.boss.root.matrix.copy(going); foes.boss.root.matrix.elements[12] += 0.35 * Math.sin(clock * 71); foes.boss.root.matrix.elements[14] += 0.35 * Math.sin(clock * 57);
      foes.boss.root.matrixWorldNeedsUpdate = true;
    }
    if (ward) {
      spot(boss.s, boss.x, boss.y, V1);
      const root = foes.boss.root;
      root.matrix.identity().lookAt(V1, V2, upV).setPosition(V1);
      root.matrixWorldNeedsUpdate = true;
      const eyeColor = foes.boss.update(boss, dt);
      const winding = boss.ai === 'windup' || boss.ai === 'attack';
      V3.copy(foes.boss.eyeAt).applyMatrix4(root.matrix);
      V3.add(V1.copy(camera.position).sub(V3).normalize().multiplyScalar(2.4));
      fx.glow(V3, winding ? 2.4 + boss.charge * 5 + 0.3 * Math.sin(clock * 40) : 1.8, eyeColor, winding ? 0.3 + boss.charge * 0.6 : 0.22);
    }

    // The beam: a thin line while it tracks, brighter once locked, then the real thing.
    // The line of a rush is the same warning, in the rival's colour, and
    // never becomes a beam: the rival itself comes down it.
    // The walker's sweep is marked on the ground (shock.js), and is only a beam
    // once it is fired: then it comes out of the turret's barrel, or its eye.
    const beam = sim.beam;
    beamMesh.visible = beamCore.visible = !!beam && beam.len > 0.05 && (!beam.sweep || beam.state === 'fire');
    if (beam && beam.rush) {
      spot(beam.s, beam.x, beam.y, V1);
      spot(beam.s + beam.ds * beam.len, beam.x + beam.dx * beam.len, beam.y + beam.dy * beam.len, V3);
      const locked = beam.state === 'lock', blink = Math.floor(clock * 20) % 2 ? 1 : 0.45;
      const r = locked ? 0.14 : 0.06;
      beamMesh.matrix.identity().lookAt(V1, V3, beam.path ? pathUp : upV).setPosition(V1).scale(SC.set(r, r, Math.max(0.05, beam.len)));
      beamMesh.matrixWorldNeedsUpdate = true;
      beamCore.visible = false;
      if (locked) beamMesh.material.color.setRGB(1.5, 0.5, 0.1).multiplyScalar(blink);
      else beamMesh.material.color.setRGB(0.6, 0.17, 0.04);
      // Where it will stop.
      fx.glow(V3, locked ? 2.2 : 1.2, PAL.ember, locked ? 0.4 * blink : 0.15);
    } else if (beam) {
      spot(beam.s, beam.x, beam.y, V1);
      spot(beam.s + beam.ds * beam.len, beam.x + beam.dx * beam.len, beam.y + beam.dy * beam.len, V3);
      if (beam.sweep) V1.addScaledVector(V2.copy(V3).sub(V1).normalize(), Math.min(boss && boss.core ? 0.5 : 4.6, beam.len * 0.5));
      const fire = beam.state === 'fire';
      const r = fire ? (beam.sweep ? CFG.WALKER_SWEEP_RADIUS : CFG.BEAM_RADIUS) * (0.92 + 0.08 * Math.sin(clock * 70)) : beam.state === 'lock' ? 0.32 : 0.12;
      beamMesh.matrix.identity().lookAt(V1, V3, beam.path ? pathUp : upV).setPosition(V1).scale(SC.set(r, r, V2.copy(V3).sub(V1).length()));
      beamCore.matrix.copy(beamMesh.matrix).scale(SC.set(0.42, 0.42, 1));
      beamMesh.matrixWorldNeedsUpdate = beamCore.matrixWorldNeedsUpdate = true;
      beamCore.visible = beamCore.visible && fire;
      if (fire) { beamMesh.material.color.setRGB(1.7, 0.5, 0.3); beamCore.material.color.setRGB(2.4, 2.0, 1.6); fx.glow(V1, 9, PAL.red, 0.9); fx.glow(V3, 7, PAL.ember, 0.7); }
      else if (beam.state === 'lock') beamMesh.material.color.setRGB(3, 0.5, 0.2).multiplyScalar(Math.floor(clock * 20) % 2 ? 1 : 0.4);
      else beamMesh.material.color.setRGB(1.0, 0.14, 0.1);
    }

    // The circles the ship's guns are about to hit, or a broken relay's arcs,
    // or what is coming off the dish.
    if (guns) guns.frame(sim, clock, fx, camera.position);
    // The fan the rival's cut is about to go through.
    if (cutFan) cutFan.frame(sim, dt, clock, A.floorY);
    // The fire behind, on the way out of the hall.
    if (fire) fire.frame(sim, dt, clock, fx);

    // --- Pickups ---
    for (const kind of ['power', 'repair']) {
      let i = 0;
      for (const k of sim.pickups) {
        if (k.kind !== kind || i >= foes.pickups[kind].length) continue;
        const obj = foes.pickups[kind][i++];
        obj.root.visible = true;
        placeAt(k.s, k.x, k.y, obj.root.matrix);
        obj.root.matrixWorldNeedsUpdate = true;
        obj.spin(k.t);
        fx.glow(spot(k.s, k.x, k.y, V1), 4.2 + 0.5 * Math.sin(k.t * 6), obj.color, 0.4);
      }
      for (; i < foes.pickups[kind].length; i++) foes.pickups[kind][i].root.visible = false;
    }

    // --- Shots ---
    let n = 0;
    for (const t of trails.values()) t.live = false;
    for (const sh of show ? NO_SHOTS : sim.pShots) {
      if (n >= 160) break;
      if (sh.kind === 'laser') {
        let t = trails.get(sh);
        if (!t) trails.set(sh, t = { pts: [{ s: sh.ps, x: sh.px, y: sh.py, age: 0 }], live: true });
        t.live = true;
        if (dt > 0) t.pts.push({ s: sh.s, x: sh.x, y: sh.y, age: 0 });
        fx.glow(spot(sh.s, sh.x, sh.y, V1), 0.95, COL.laserHot, 0.6);
        continue;
      }
      // A charged shot is the same splinter, much fatter the fuller the charge.
      const lance = sh.kind === 'lance', big = sh.kind === 'charged', theirs = !!sh.rival;
      const k = big ? 2 + 3 * sh.power : lance ? 2.3 : theirs ? 1.7 : 1, c = big ? COL.charged : lance ? COL.lance : theirs ? COL.rival : COL.shot;
      const long = big ? 1.5 : lance ? 1.7 : theirs ? 1.4 : 1, age = CFG.SHOT_LIFE - sh.life, young = !theirs && age < JOIN;
      for (const hand of young && sh.off === 0 ? hands(p) : young && sh.off < 0 ? LEFT : ONE) {
        if (n >= 160) break;
        spot(sh.s, sh.x, sh.y, V1);
        spot(sh.s + sh.vs * 0.01, sh.x + sh.vx * 0.01, sh.y + sh.vy * 0.01, V3).sub(V1);
        // Its tail does not reach back past the muzzle it has just left.
        const room = young ? clamp(fromMuzzle(sh, hand, age, V1) / SPLINTER, 0.15, long) : long;
        M.identity().lookAt(V1, V3.add(V1), up).setPosition(V1).scale(SC.set(k, k, room));
        pShots.setMatrixAt(n, M); pShots.setColorAt(n, c);
        n++;
        fx.glow(V1, big ? 1.6 + 2.6 * sh.power : lance || theirs ? 1.6 : 0.8, c, big ? 0.6 : 0.3);
        // It lights what it goes by.
        if (big) fx.lamps.shine(V1, c, 1.4 + 1.4 * sh.power, 14 + 8 * sh.power); else if (!hand || hand === hands(p)[0]) fx.lamps.shine(V1, c, 0.55, 9);
      }
    }
    done(pShots, n);
    n = 0;
    for (const sh of show ? NO_SHOTS : sim.eShots) {
      if (!sh.kind) continue;
      // The rival's lasers, and the walker's missiles: one that has lost the
      // mech goes dull.
      const missile = sh.kind === 'missile', shell = sh.kind === 'shell';
      let t = trails.get(sh);
      if (!t) {
        trails.set(sh, t = { pts: [{ s: sh.ps, x: sh.px, y: sh.py, age: 0 }], live: true, hangs: missile || shell ? SMOKE : TRAIL });
        // One leaves its tube: a flash and a puff.
        if (missile) { fx.flash(spot(sh.ps, sh.px, sh.py, V1), null, 3.4, PAL.emberHot, 0.22, 1.3); fx.dust(V1, upV, 5, COL.dust, 12, 1.2); }
      }
      t.live = true;
      t.color = missile ? (sh.home ? COL.missile : COL.missileLost) : shell ? COL.missile : sh.home ? COL.foeLaser : COL.foeLaserLost;
      if (dt > 0) t.pts.push({ s: sh.s, x: sh.x, y: sh.y, age: 0 });
      spot(sh.s, sh.x, sh.y, V1);
      // The engine's shell: a big hot slug, flickering.
      fx.lamps.shine(V1, shell || missile ? PAL.emberHot : t.color, shell ? 3 : 1, shell ? 22 : 11);
      if (shell) { fx.glow(V1, 3.2 + 0.4 * Math.sin(clock * 50), PAL.emberHot, 0.9); fx.glow(V1, 1.4, COL.white, 0.6); continue; }
      if (missile && n < 64) {
        // The thing itself, with its flame behind it.
        spot(sh.s + sh.vs * 0.01, sh.x + sh.vx * 0.01, sh.y + sh.vy * 0.01, V3).sub(V1).normalize();
        M.identity().lookAt(V1, V2.copy(V1).add(V3), up).setPosition(V1);
        missiles.setMatrixAt(n++, M);
        V1.addScaledVector(V3, -1.1);
      }
      fx.glow(V1, missile ? 1.7 + 0.3 * Math.sin(clock * 60 + sh.x) : 1.3, PAL.emberHot, sh.home ? 0.7 : 0.25);
    }
    done(missiles, n);
    // The lasers' trails. On the path they are carried along with the mech for
    // most of its speed, so the curves are seen as curves and not drawn out.
    const carry = loose ? 0 : p.speed * 0.75 * dt;
    for (const [sh, t] of trails) {
      for (const q of t.pts) { q.age += dt; q.s += t.live && q === t.pts[t.pts.length - 1] ? 0 : carry; }
      const hangs = t.hangs || TRAIL;
      while (t.pts.length && t.pts[0].age > hangs) t.pts.shift();
      if (!t.live && t.pts.length < 2) { trails.delete(sh); continue; }
      fx.ribbon(t.pts.length, (i, out) => { const q = t.pts[i]; spot(q.s, q.x, q.y, out); return Math.max(0, 1 - q.age / hangs); }, t.hangs === SMOKE ? 1 : 0.5, t.color || COL.laser, camera.position);
    }
    // A charge gathering at the muzzle. Full, it flickers.
    const charge = sim.state === 'play' && !title && !show ? p.charge : 0;
    if (charge > 0) for (const hand of hands(p)) fx.glow(mech.muzzle(hand, V1), share(p) * (0.35 + 0.95 * charge) * (charge >= 1 ? 1 + 0.18 * Math.sin(clock * 50) : 1), COL.charged, 0.35 + 0.5 * charge);
    if (charge > 0) fx.lamps.shine(mech.muzzle(hands(p)[0], V1), COL.charged, 0.9 * charge, 9);
    n = 0;
    let nr = 0;
    for (const sh of show ? NO_SHOTS : sim.eShots) {
      if (n >= 512) break;
      if (!sh.kind) {
        const pulse = 1 + 0.15 * Math.sin(clock * 18 + sh.x);
        placeAt(sh.s, sh.x, sh.y, M); M.scale(SC.set(pulse, pulse, pulse));
        eShots.setMatrixAt(n, M); eShots.setColorAt(n, COL.enemyShot);
        n++;
        fx.glow(spot(sh.s, sh.x, sh.y, V1), 1.7 * pulse, COL.enemyHalo, 1);
        fx.lamps.shine(V1, COL.enemyShot, 0.5, 9);
      }
      // Danger ring. It tightens and brightens as the shot arrives.
      if (nr >= 96) continue;
      if (loose) {
        // In the open: where the shot will pass closest to the mech, if that is close.
        if (approach(sim, sh, cross) && cross.t < 0.9 && cross.miss < 4.5) {
          const k = 1 - cross.t / 0.9, size = 0.55 + cross.t * 0.8;
          TMP.copy(COL.danger).multiplyScalar(0.12 + k * k * k * 1.3);
          M.compose(spot(cross.s, cross.x, cross.y, V1), camera.quaternion, SC.set(size, size, 1));
          rings.setMatrixAt(nr, M); rings.setColorAt(nr, TMP); nr++;
        }
      } else if (crossing(sim, sh, cross) && cross.t < 1.0) {
        // On the path: where the shot will cross the mech's depth.
        const k = 1 - cross.t, size = 0.55 + cross.t * 0.7;
        TMP.copy(COL.danger).multiplyScalar(0.12 + k * k * k * 1.3);
        placeAt(p.s, cross.x, cross.y, M); M.scale(SC.set(size, size, 1));
        rings.setMatrixAt(nr, M); rings.setColorAt(nr, TMP); nr++;
      }
    }
    done(eShots, n); done(rings, nr);

    // --- Reticle. On the path: two rings down the aim line, the far one
    // snapping to a target. In the arena: a lock on the boss, facing the camera.
    // The near ring is also the charge: it closes in as the charge builds, and
    // in the arena it appears round the boss to do so.
    const tg = sim.target;
    const closed = 1 - 0.62 * charge + (charge >= 1 ? 0.04 * Math.sin(clock * 50) : 0);
    nearRing.material.color.copy(COL.player).lerp(COL.charged, charge);
    if (loose) {
      // What it is locked on: the boss, or one part of it.
      const on = boss && boss.parts ? part : boss;
      if (on) {
        // A small, dim diamond on the boss: it must not hide the eye's
        // warnings. On a part it says which is the one, so it keeps about the
        // same size on the screen however far off that is.
        spot(on.s, on.x, on.y, V1);
        const size = part ? clamp(0.034 * V3.copy(V1).sub(camera.position).length(), 0.7, on.radius * 1.6) : on.radius * 0.5;
        lockMark.matrix.compose(V1, camera.quaternion, SC.set(size, size, 1));
      }
      // Too far off to be hurt much, it is dim and grey.
      const dim = on && tooFar(p, on);
      if (dim) lockMark.material.color.setRGB(0.5, 0.52, 0.56); else lockMark.material.color.setRGB(1.3, 1.1, 0.3);
      lockMark.material.opacity = dim ? 0.5 : part ? 0.8 : 0.5;
      if (on && charge > 0) nearRing.matrix.compose(spot(on.s, on.x, on.y, V1), camera.quaternion, SC.set(on.radius * 1.5 * closed, on.radius * 1.5 * closed, 1));
      nearRing.visible = !!on && charge > 0;
      farRing.visible = false;
      lockMark.visible = !!on && sim.state === 'play' && !title;
    } else {
      lockMark.material.color.setRGB(2.4, 2.0, 0.5);
      lockMark.material.opacity = 0.9;
      placeAt(p.s + 38, p.x, p.y, nearRing.matrix); nearRing.matrix.scale(SC.set(1.5 * closed, 1.5 * closed, 1));
      if (tg) {
        placeAt(tg.s, tg.x, tg.y, farRing.matrix); farRing.matrix.scale(SC.set(2.3, 2.3, 1));
        placeAt(tg.s, tg.x, tg.y, lockMark.matrix); lockMark.matrix.multiply(M2.makeRotationZ(clock * 2)).scale(SC.set(2.3, 2.3, 1));
      } else {
        placeAt(p.s + 105, p.x, p.y, farRing.matrix); farRing.matrix.scale(SC.set(2.4, 2.4, 1));
      }
      lockMark.visible = !!tg && !title;
      nearRing.visible = farRing.visible = sim.state === 'play' && !title && p.power;      // nothing to aim with the power out
    }
    // The locks: a wedge for each, set round the target, closing in as it is
    // taken. They turn slowly, and flicker white once there is no room for more.
    let nl = 0;
    const armed = sim.state === 'play' && !title;
    for (const e of lockedAt.keys()) if (!p.locks.includes(e)) lockedAt.delete(e);
    if (armed) {
      for (const e of new Set(p.locks)) {
        const have = locksOn(p, e), seen = lockedAt.get(e);
        if (!seen || seen.have !== have) lockedAt.set(e, { have, t: clock });
        const since = clock - lockedAt.get(e).t;
        spot(e.s, e.x, e.y, V1);
        // Never too small to see however far off the target is, nor big enough
        // on the boss to hide its eye's warnings.
        const size = Math.max(e.radius, 0.032 * V2.copy(V1).sub(camera.position).length());
        const out = size * (1.3 + 0.9 * Math.max(0, 1 - since * 6)), mark = Math.min(size, 2.6);
        const full = p.locks.length >= p.laserMax && Math.floor(clock * 10) % 2 === 1;
        TMP.copy(full ? COL.lockFull : COL.lock);
        // One lock is a pair of wedges, so that it reads as a mark and not a speck.
        const shown = Math.max(2, have);
        for (let i = 0; i < shown && nl < MARKS; i++) {
          M.compose(V1, camera.quaternion, SC.set(1, 1, 1)).multiply(M2.makeRotationZ(clock * 1.2 + (i / shown) * Math.PI * 2));
          M.multiply(M2.makeTranslation(out, 0, 0)).scale(SC.set(mark, mark, 1));
          lockMarks.setMatrixAt(nl, M); lockMarks.setColorAt(nl, TMP); nl++;
        }
      }
    }
    // What a swing of the blade begun now would cut: three wedges, still, in
    // the blade's colour.
    if (armed && p.bladeT <= 0) {
      for (const e of sim.enemies) {
        if (nl + 3 > MARKS || !wouldCut(sim, e)) continue;
        spot(e.s, e.x, e.y, V1);
        const size = Math.max(e.radius, 0.032 * V2.copy(V1).sub(camera.position).length()), mark = Math.min(size, 2.6) * 1.25;
        for (let i = 0; i < 3; i++) {
          M.compose(V1, camera.quaternion, SC.set(1, 1, 1)).multiply(M2.makeRotationZ(Math.PI / 2 + (i / 3) * Math.PI * 2));
          M.multiply(M2.makeTranslation(size * 0.95, 0, 0)).scale(SC.set(mark, mark, 1));
          lockMarks.setMatrixAt(nl, M); lockMarks.setColorAt(nl, COL.bladeHot); nl++;
        }
      }
    }
    done(lockMarks, nl);
    nearRing.matrixWorldNeedsUpdate = farRing.matrixWorldNeedsUpdate = lockMark.matrixWorldNeedsUpdate = true;

    // Doors slide shut.
    for (const d of world.doors) d.update(sim.obstacles.find((o) => o.index === d.index));

    // What is in the air (art/drift.js). On the path it goes by with speed.
    // Held at the car, it goes back past at the train's speed. In an arena it
    // hangs about the mech, so there is something to see yourself moving against.
    heldAir = sideHeld ? 1 : Math.max(0, heldAir - dt);
    const room = heldAir > 0 ? heldAt.room : null, kind = driftAt(stage, p.s);
    drift.frame({
      dt, at: p, mult: p.mult, stage, on: !hangar && (world.dusty || !arena),             // nothing rushes past a mech that hangs still
      vel: { s: loose ? p.vs : p.speed, x: p.vx, y: p.vy },
      free: room ? { y0: room.y0 - 10, y1: room.y1 + 28, kind, flow: CFG.SAND_SPEED * CFG.BASE_SPEED }
        : arena ? { y0: A.floorY + 1, y1: A.topY, kind: DRIFTS[A.look], flow: 0 }
          : boxed ? { y0: DECK + 1, y1: 60, kind, flow: 0 } : null,
    });

    // --- Camera ---
    // Chase: behind and above. It follows the mech only part of the way, so
    // the mech moves on screen; and it falls back as speed rises, so opening
    // the throttle reads as surging ahead.
    const k = (p.mult - CFG.THROTTLE_MIN) / (CFG.THROTTLE_MAX - CFG.THROTTLE_MIN);
    cam.k = lerp(cam.k, k, ease(3.2, dt));
    cam.x = lerp(cam.x, p.x * 0.62, ease(9, dt));
    cam.y = lerp(cam.y, p.y * 0.62, ease(9, dt));
    cam.side = lerp(cam.side, sideOn && !loose ? 1 : 0, ease(5, dt));
    // With the power out it goes down with the mech, all the way: that one is
    // on the floor, which is as low as it can be, and has to be seen to run.
    cam.low = lerp(cam.low || 0, !p.power && !loose ? 1 : 0, ease(3.5, dt));
    const camS = p.s - (8.5 + 6 * cam.k + 3.5 * cam.low);
    const top = stage.tubeHH(camS) + FLOOR_MARGIN - 0.7;
    let camX = lerp(cam.x, p.x * 0.9, cam.low), camY = Math.min(lerp(cam.y + 2.9, p.y + 3.4, cam.low), top);
    // On foot it goes past the wreckage the way the mech did: under what hangs,
    // and round what is tall. It comes to each a moment after the mech.
    if (sim.blackout) {
      for (const o of sim.obstacles) {
        if (o.s0 > p.s + 1) break;
        if (o.s1 < camS - 8 || o.kind !== 'box') continue;
        if (p.s > o.s0 && p.s < o.s1) went.set(o, p.x > (o.x0 + o.x1) / 2 ? 1 : -1);
        const near = clamp((camS - o.s0 + 9) / 7, 0, 1) * clamp((o.s1 + 7 - camS) / 6, 0, 1), k = near * near * (3 - 2 * near), base = floorY(o.s0);
        if (o.y0 > base + 1) { if (camX > o.x0 - 1 && camX < o.x1 + 1) camY = lerp(camY, Math.min(camY, o.y0 - 0.7), k); }
        else if (camY < o.y1 + 0.8 && went.has(o)) camX = lerp(camX, went.get(o) > 0 ? Math.max(camX, o.x1 + 1) : Math.min(camX, o.x0 - 1), k);
      }
    } else if (went.size) went.clear();
    spot(camS, camX, camY, cPos);
    spot(p.s + 60, lerp(cam.x, p.x, 0.6), lerp(lerp(cam.y, p.y, 0.6) + 1.5, p.y + 2.5, cam.low), cLook);
    placeAt(camS, 0, 0, M);
    cam.roll = lerp(cam.roll, -side * 0.0035, ease(6, dt));
    cUp.setFromMatrixColumn(M, 1).addScaledVector(V1.setFromMatrixColumn(M, 0), cam.roll);
    let fov = 58 + 22 * cam.k;
    if (cam.side > 0.001) {
      // Side-on: off to the right, looking across the path.
      spot(p.s + 14, 40, 5, sPos);
      spot(p.s + 14, 0, 0, sLook);
      cPos.lerp(sPos, cam.side); cLook.lerp(sLook, cam.side);
      fov = lerp(fov, 52, cam.side);
    }
    // Held at a fight on the path, the camera turns with the mech to face the
    // car: behind it, out on the car's right, and a little above, looking
    // across at the car's side and leaning along it towards what is locked. It
    // swings round to there over about a second, and back after.
    cam.held = lerp(cam.held || 0, sideHeld ? 1 : 0, ease(sideHeld ? 2.6 : 3.2, dt));
    if (cam.held > 0.001 && heldAt) {
      const to = sideHeld && sim.target ? sim.target : null;
      if (cam.held < 0.02 && sideHeld) cam.hs = 0;
      cam.hs = lerp(cam.hs || 0, to ? clamp((to.s - p.s) * 0.5, -HELD_LEAN, HELD_LEAN) : 0, ease(2.5, dt));
      cam.hy = lerp(cam.hy || 0, to ? clamp((to.y - p.y) * 0.3, -6, 8) : 0, ease(2.5, dt));
      spot(p.s + cam.hs * 0.2, p.x + HELD_BACK, p.y + HELD_LIFT, sPos);
      spot(p.s + cam.hs, p.x - HELD_LOOK, p.y + HELD_LIFT * 0.4 + cam.hy, sLook);
      const k = cam.held * cam.held * (3 - 2 * cam.held);
      if (k > 0.999) { cPos.copy(sPos); cLook.copy(sLook); cUp.copy(pathUp); }
      else {
        // On the way round it goes on an arc about the mech, looking at it.
        spot(p.s, p.x, p.y, V1);
        V2.copy(cPos).sub(V1); V3.copy(sPos).sub(V1);
        const r0 = V2.length(), r1 = V3.length();
        QF.setFromUnitVectors(V2.normalize(), V3.normalize());
        QS.identity().slerp(QF, k);
        cPos.copy(V2.applyQuaternion(QS)).multiplyScalar(lerp(r0, r1, k)).add(V1);
        cLook.lerp(sLook, k).lerp(V1, 4 * k * (1 - k));
        cUp.lerp(pathUp, k);
      }
      fov = lerp(fov, 60, k);
    }
    // Arena: behind the mech on the line from the boss through it, looking
    // between the two, so both stay in frame while you circle.
    let ground = 0;
    if (!arena) {
      cam.arena = 0; cam.ds = -1; cam.dx = 0;
      // On out of an arena, onto the path (over the dish's rim, through the
      // hall's far door): the camera is drawn from where the arena's stood,
      // behind the mech, to the path's. It is not cut.
      if (cam.out > 0) {
        cam.out = Math.max(0, cam.out - dt / CAM_OUT);
        const k = smooth(cam.out);
        spot(p.s, p.x, p.y, V1);
        cPos.lerp(V2.copy(V1).add(outPos), k); cLook.lerp(V2.copy(V1).add(outLook), k);
        fov = lerp(fov, cam.outFov, k);
      }
    } else {
      cam.out = 0;
      ground = onFloor ? 1 : 0;
      cam.ground = lerp(cam.ground || 0, ground, ease(14, dt));
      cam.arena = lerp(cam.arena, 1, ease(2.4, dt));
      const bs = p.s - focus.s, bx = p.x - focus.x, bd = Math.hypot(bs, bx);
      if (bd > 2) {
        // It swings round to stay behind the mech, but only so fast, and
        // slower the closer the two are: a boss that passes right by the mech
        // must not throw the picture round in a moment.
        const have = Math.atan2(cam.dx, cam.ds), want = Math.atan2(bx, bs);
        let turn = Math.atan2(Math.sin(want - have), Math.cos(want - have));
        const most = (CAM_TURN[0] + (CAM_TURN[1] - CAM_TURN[0]) * clamp((bd - 6) / 34, 0, 1)) * dt;
        turn = clamp(turn * ease(6, dt), -most, most);
        cam.ds = Math.cos(have + turn); cam.dx = Math.sin(have + turn);
      }
      // It falls back and widens with speed, so going fast looks fast.
      cam.boost = lerp(cam.boost, clamp(p.speed / CFG.ARENA_SPEED, 0, CFG.ARENA_BOOST) / CFG.ARENA_BOOST, ease(4, dt));
      const back = 10.5 + 5 * cam.boost + 3 * cam.ground;      // further off on the ground, to see it run
      // A boss no bigger than the mech would be hidden behind it, so against
      // one the camera stands off to the right and a little higher: over the
      // mech's shoulder.
      // (Flown out after it, the camera comes back in behind the mech.)
      if (boss) cam.shoulder = lerp(cam.shoulder || 0, boss.radius < 4 ? 1 : 0, ease(3, dt));
      else if (dishWay) cam.shoulder = lerp(cam.shoulder || 0, 0, ease(1.6, dt));
      const off = cam.shoulder || 0;
      let cs = p.s + cam.ds * back + cam.dx * SHOULDER[0] * off, cx = p.x + cam.dx * back - cam.ds * SHOULDER[0] * off;
      const cr = Math.hypot(cs - A.cs, cx - A.cx), maxR = A.radius + 1;
      if (cr > maxR) { cs = A.cs + (cs - A.cs) / cr * maxR; cx = A.cx + (cx - A.cx) / cr * maxR; }
      // Under the lid, unless the mech is on its way out through it.
      const lid = sim.leaving && sim.leaving.kind === 'loco' && sim.leaving.away ? Infinity : A.topY - 1;
      let cy = Math.min(p.y + 3.2 - cam.ground + SHOULDER[1] * off, lid);
      // Not from inside a hull: it goes over the top of one, or under it.
      let clear = 0;
      if (giantHull && inFootprint(giantHull, { s: cs, x: cx }, 1.5)) {
        const over = giantHull.y + giantHull.half[2] + 1.6 - cy, below = giantHull.y - giantHull.half[2] - 1.2 - cy;
        if (over > 0 && below < 0) clear = over < -below ? over : below;
      }
      cam.clear = lerp(cam.clear || 0, clear, ease(7, dt));
      cy += cam.clear;
      const aFov = 60 + 20 * cam.boost + 4 * cam.ground;
      // It looks at the point half-way to the boss, but no higher than keeps
      // the mech's feet in the picture, unless the boss would leave the top.
      // Half-way along its own line, that is: while it is still swinging
      // round, the boss comes into the picture from the side.
      const ls = p.s - cam.ds * bd * 0.5, lx = p.x - cam.dx * bd * 0.5;
      const reach = Math.hypot(ls - cs, lx - cx) || 1, half = aFov * Math.PI / 360;
      let tilt = Math.atan2(lerp(p.y, focus.y, 0.5) + 1 - cy, reach);
      tilt = Math.min(tilt, 0.9 * half - Math.atan2(cy - (p.y - CFG.ARENA_STAND), Math.hypot(p.s - cs, p.x - cx) || 1));
      tilt = Math.max(tilt, Math.atan2(focus.y - cy, Math.hypot(focus.s - cs, focus.x - cx) || 1) - 0.7 * half);
      spot(cs, cx, cy, aPos);
      spot(ls, lx, cy + Math.tan(tilt) * reach, aLook);
      spot(p.s, p.x, p.y, V1);
      outPos.copy(aPos).sub(V1); outLook.copy(aLook).sub(V1); cam.outFov = aFov;
      cPos.lerp(aPos, cam.arena); cLook.lerp(aLook, cam.arena); cUp.lerp(upV, cam.arena);
      fov = lerp(fov, aFov, cam.arena);
    }
    // Title: a slow circle round the mech, low, looking up at it. In the
    // hangar it comes in closer and swings round the front and sides, where
    // the parts show.
    cam.title = lerp(cam.title, title ? 1 : 0, title ? 1 : ease(3, dt));
    cam.hangar = lerp(cam.hangar || 0, hangar ? 1 : 0, ease(4, dt));
    if (cam.title > 0.001) {
      const h = cam.hangar;
      const a = lerp(clock * 0.22 + 2.4, Math.PI + 2.2 * Math.sin(clock * 0.16), h), r = lerp(8.5, 10, h);
      spot(p.s - Math.cos(a) * r, p.x + Math.sin(a) * r, p.y - 0.6 + 0.8 * Math.sin(clock * 0.13), sPos);
      spot(p.s + 1.5 * (1 - h), p.x, p.y + 0.5 - 0.5 * h, sLook);
      cPos.lerp(sPos, cam.title); cLook.lerp(sLook, cam.title);
      fov = lerp(fov, 44, cam.title);
    }
    // A cutscene's camera (scene.js says where, in the path's coordinates):
    // in place of the game's, or part of the way back to it as a scene ends
    // on a `play` shot.
    if (show) {
      cameraOf(show, sim, SHOT);
      const k = 1 - SHOT.play;
      spot(SHOT.pos[0], SHOT.pos[1], SHOT.pos[2], sPos);
      spot(SHOT.look[0], SHOT.look[1], SHOT.look[2], sLook);
      if (arena) V1.copy(upV); else { placeAt(SHOT.pos[0], 0, 0, M); V1.setFromMatrixColumn(M, 1); }
      cPos.lerp(sPos, k); cLook.lerp(sLook, k); cUp.lerp(V1, k);
      fov = lerp(fov, SHOT.fov, k);
      cam.shake = 0;
    }
    if (cam.shake > 0) {
      cam.shake = Math.max(0, cam.shake - dt * 2.6);
      const a = Math.min(1, cam.shake) * cam.shake * 0.9;
      cPos.x += Math.sin(clock * 91) * a; cPos.y += Math.sin(clock * 113 + 1) * a; cPos.z += Math.sin(clock * 71 + 2) * a;
    }
    camera.position.copy(cPos);
    camera.up.copy(cUp).normalize();
    camera.lookAt(cLook);
    // The hangar's card is on the right, so the mech is framed in the middle
    // of what is left. With next to nothing left, it stays behind the card.
    if (cam.hangar > 0.001 && free > 0.2) {
      const halfWidth = Math.tan(fov * Math.PI / 360) * camera.position.distanceTo(cLook) * camera.aspect;
      camera.translateX((1 - free) * halfWidth * cam.hangar);
    }
    if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (last) world.ending.view(camera, world.endingFloor);
    world.sky.position.copy(camera.position);
    // What the mech's thrusters leave in the air behind it.
    PUSH.setFromMatrixColumn(M.copy(mech.root.matrix), 0).multiplyScalar(p.vx).addScaledVector(V1.setFromMatrixColumn(M, 1), p.vy).addScaledVector(V1.setFromMatrixColumn(M, 2), loose ? -p.vs : 0);
    trail.frame({
      dt, on: shown && !onFloor && p.power, at: [p.s + MOVE[2], p.x + MOVE[0], p.y + MOVE[1]], loose, wind: heldAir * CFG.SAND_SPEED * CFG.BASE_SPEED,
      thrust: push, boosting: p.boosting, vel: PUSH, carry: loose ? null : along(p.s, p.x, p.y, p.speed * 0.74), eye: camera.position,
    });
    // The place's own light and weather, and whatever in it moves.
    world.frame(sim, dt, camera, fx, show);

    // Where the boss is on screen. If it is out of view the HUD points at it:
    // at the part locked, but at the engine's gun whatever is (its line comes
    // from there).
    bossScreen.show = false;
    if (loose && boss) {
      camera.updateMatrixWorld();
      const on = boss.kind === 'loco' ? boss.gun : part || boss;
      spot(on.s, on.x, on.y, V1).project(camera);
      const behind = V1.z > 1;
      if (behind || Math.abs(V1.x) > 0.95 || Math.abs(V1.y) > 0.95) {
        const l = Math.hypot(V1.x, V1.y) || 1, flip = behind ? -1 : 1;
        bossScreen.show = true;
        bossScreen.x = V1.x / l * flip; bossScreen.y = V1.y / l * flip;
      }
    }

    // --- The picture as a whole: speed blurs the edges, a hit flushes them red.
    hurt = Math.max(0, hurt - dt * 2.2);
    flash = Math.max(0, flash - dt * 2.4);
    const rush = arena ? clamp(p.speed / (CFG.ARENA_SPEED * CFG.ARENA_BOOST) - 0.6, 0, 1) * 0.8 : Math.max(0, cam.k - 0.3) * 0.6 + (p.boosting ? 0.4 : 0);
    post.grade.uBlur.value = lerp(post.grade.uBlur.value, title || last || show ? 0 : rush, ease(last ? 20 : 5, dt));
    post.grade.uHurt.value = hurt * hurt;
    post.grade.uFlash.value = flash * flash * 0.09;        // the blast itself is seen now: this is only the glare of it
    // Into the last picture: the way out of the core fades to black as the
    // mech goes, and the plateau by night comes up out of it.
    let fade = 1;
    if (last) fade = smooth(clamp(world.ending.t / END_FADE, 0, 1));
    else if (world.ending && arena && sim.leaving && sim.leaving.kind === 'crab' && sim.leaving.away) fade = smooth(clamp((p.s - (A.cs - A.radius - CFG.CRAB_OUT) + 30) / 45, 0, 1));
    post.grade.uFade.value = fade;
    debris.update(dt);
    // Smoke thins out this side of the mech and round it, so that it is always
    // seen, and what is just beyond it. Where a train is under it all, the air
    // and the ground go back past at its speed.
    const off = camera.position.distanceTo(mech.root.getWorldPosition(V1));
    PLACE.uClear.value.set(off * lerp(0.85, 0.6, cam.side), off * lerp(1.5, 0.9, cam.side) + lerp(5, 0, cam.side));
    fx.update(dt, camera, stage.ground ? along(p.s, p.x, p.y, -trainSpeed(stage, p.s)) : null);
    if (warmed !== post.quality) { Object.assign(picture, world.where(sim)); warm(); }
    // In the last picture only the dish's place is drawn, and the lights: the
    // rest of the stage's places and all that is in them are put out for it.
    if (last) for (const o of scene.children) if (o.visible && !o.isLight && o !== world.ending.root) { o.visible = false; unseen.push(o); }
    if (show) for (const o of NOT_IN_SCENES) if (o.visible) { o.visible = false; unseen.push(o); }
    Object.assign(picture, world.where(sim)); picture.heat = title || last || show ? null : trail.heat; picture.at.setFromMatrixPosition(mech.root.matrix);
    post.render(dt, title ? 0 : world.haze, picture);
    for (const o of unseen) o.visible = true;
    unseen.length = 0;
  }

  return { render, consume, resize, camera, scene, renderer, bossScreen, post };
}
