// sim.js — the whole game state and its rules, stepped at a fixed rate.
// Everything lives in path coordinates: s (distance along the path), x
// (lateral), y (vertical). No three.js and no DOM, so `tools/check.mjs` can
// run it headless. Rendering and sound read `sim` and `sim.events`.

import { CFG } from './config.js';
import { loadout } from './parts.js';
import { enterArena, stepArena } from './arena.js';
import { heldAt, stepHeld } from './held.js';
import { stepLasers } from './lasers.js';
import { stepBlade } from './blade.js';
import { online, stepPower } from './power.js';
import { onFoot, stepBlackout, stepFalls, stepRun, strikes } from './run.js';
import { crashes, flyPast, stepTrack, trackBoxes, within } from './track.js';
import { makeRockfall, stepRockfall, stepStone } from './rockfall.js';
import { firstDebris, scatter, stepBurn } from './burn.js';
import { makeLancer, stepLancer } from './lancer.js';
import { bite, harm, hullOf, inFootprint, meetsHull, meetsLimb } from './body.js';
import { breakPlate, crashThrough, crosses, makePlate, stepPlate } from './plate.js';
import { stepBatteries } from './broadside.js';
import { makeEscort, pickUp, stepEscort, stepFire } from './escape.js';
import { roofOver } from './stage.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rng(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// A number from 0 to 1 that depends only on the seed and n, and takes nothing
// from sim.rand: what a spawn turns out to be must not shift everything after.
function roll(seed, n) {
  let h = Math.imul(n + 1, 0x9E3779B1) ^ Math.imul(seed + 1, 0x85EBCA6B);
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

// opts: seed, startS (begin part-way through), noEnemies (obstacles only),
// startArena (begin at the arena's gate), loadout (what the mech's parts give
// it; see parts.js), threat (the threat rating), weapon (start at this level
// whatever the loadout says), from (begin at one of the stage's places, with
// what the mech had as it first passed it: { place, hull, shield, weapon,
// score, salvage, kills }; escape.js), lost (mechs lost before, on a run
// picked up at a place: the rank counts them).
//
// sim.stage is the simulation's own copy of the stage, whose `arena` is the
// one the run is in or coming to: a stage may have more than one (stage 6),
// and the run moves on through them (escape.js, leaveArena).
export function createSim(stage, opts = {}) {
  const startS = opts.startS || 0;
  const kit = opts.loadout || loadout();
  const threat = opts.threat || 0;
  const here = { ...stage, arena: stage.arenas.find((a) => !a.exitS || startS < a.exitS) || stage.arenas.at(-1) };
  const sim = {
    stage: here,
    t: 0,
    state: 'play',            // 'play' | 'dead' | 'clear'
    mode: 'path',             // 'path' (scrolling) | 'held' (a fight on the path: the level waits; held.js) | 'arena' (free movement; see arena.js)
    back: false,              // drawn back into the tube after a fight on the path (held.js)
    score: 0,
    kills: 0,
    salvage: 0,               // gathered this run; parts.js says what the run pays
    seed: opts.seed ?? 1,
    threat,
    pace: 1 / (1 + CFG.THREAT_FIRE * threat),   // every enemy's time between shots is multiplied by this
    rand: rng(opts.seed ?? 1),
    noEnemies: !!opts.noEnemies,
    player: {
      s: startS, x: 0, y: 0, ps: startS, px: 0, py: 0,
      vs: 0, vx: 0, vy: 0,    // vs is only used in the arena; on the path the level moves instead
      face: { s: 1, x: 0 },   // which way the mech faces, flat; the arena turns it to the boss
      throttle: 1,            // the setting; stays where it is left
      mult: 1, speed: CFG.BASE_SPEED,   // what the level is actually doing (boosts, crashes)
      boost: 1, boosting: false,
      heat: 0,                          // stage 6's burn: 0 to 1, and full costs a hull (burn.js)
      hull: kit.hull, maxHull: kit.hull, inv: 0,
      dashT: 0, dashS: 0, dashX: 0, dashY: 0, dashCd: 0, dashInv: 0, dashHeld: false,
      // The trigger: time to the next pull, pulls left in the burst, whether a
      // press during it has lined up another, and the charge (0..1).
      fireCd: 0, fireHeld: false, burst: 0, queued: false, charge: 0,
      // The homing lasers (lasers.js): the enemies locked, one entry for each
      // lock, the most there can be, how far the next has got, and the time
      // until they gather again after a launch.
      locks: [], laserMax: kit.lasers, lockT: 0, laserCd: 0, laserHeld: false,
      // The blade (blade.js): how far it reaches and how deep it cuts, the time
      // left in the swing, how many swings there have been, what this one has
      // cut, and whether a press during it has lined up another.
      bladeReach: kit.bladeReach, bladeDamage: kit.bladeDamage,
      bladeT: 0, bladeN: 0, bladeHit: [], bladeHeld: false, bladeQueued: false,
      weapon: opts.weapon || kit.weapon,   // 1 one rifle, 2 a rifle in each hand, 3 both and a lance
      // From the parts fitted: how the boost and dash behave, and the energy
      // shield (charges left, the most it holds, time until the next comes back).
      parts: kit.parts,
      boostRecharge: kit.boostRecharge, boostDrain: kit.boostDrain, dashCooldown: kit.dashCooldown,
      shield: kit.shield, shieldMax: kit.shield, shieldRecharge: kit.shieldRecharge, shieldT: 0,
      power: true, powerT: 0, // false with the power out (power.js), and then the seconds until it is back
      wakeT: Infinity,        // seconds since it came back, while its systems are still doing so one by one
      grounded: false,        // standing or running: in the arena on the floor or on a piece of cover, on the path only with the power out
      groundY: 0,             // ...and how high what it stands on is
      stride: 0,              // distance run, for footfalls and the legs
      riding: false,          // arena only: what it is standing on is the boss's hull (body.js)
      lockHeld: false,        // arena only: the control that moves the lock from part to part is down
      jumpHeld: false, jumpT: 0,   // so is the one that jumps (power.js), and how much longer a press of it is kept
      // Running on the path (run.js): the same of the control that slides, how
      // long the slide has gone on, and how much longer it is leaping back into flight.
      duckHeld: false, duckT: 0, slideT: 0, leapT: 0,
    },
    enemies: [],
    pShots: [],
    eShots: [],
    pickups: [],              // { kind: 'power' | 'repair', s, x, y, vs, t }
    obstacles: stage.obstacles.map((o, index) => ({
      ...o, index,                                // its place in the stage's own list: more may land among these
      closing: o.closing ? { ...o.closing, t0: -1, k: 0 } : null,
      ...(o.cut ? { cut: { ...o.cut, t0: -1, k: 0 } } : {}),     // not cut yet (companion.js)
    })),
    spawnIdx: 0,
    target: null,             // the enemy the reticle is on, if any
    door: null,               // the closing door ahead, once it has started
    barrages: [],             // lines of shells on their way, or standing as water (see stepBarrage)
    barrageIdx: 0,
    again: null,              // the guns about to fire again after a line: { t: seconds left, id, line }
    falls: [],                // wreckage coming down on the street, and lying where it fell: { id, kind, s, x, r, t: seconds left, down } (see run.js)
    fallIdx: 0,
    movers: [],               // the things by the track while they are in play (track.js)
    trackIdx: 0,
    rockfall: null,           // stage 6's rockfall, still and then coming down (rockfall.js)
    debris: [],               // stage 6's wreckage coming down behind the mech in the burn (burn.js)
    debrisIdx: 0,             // the stage's wreckage begun so far
    scattered: 0,             // shots thrown off their line in the burn so far (burn.js)
    cueIdx: 0,                // the stage's cues passed (stage.js, cue)
    blackout: false,          // the mech is in a section it goes through on foot, and everyone's power is out (run.js)
    arenaObstacles: here.arena.cover,
    // Fights on the path (held.js): each the stage lays, 'ahead', 'on' or
    // 'won' ('past' for one behind where the run begins), with its boss once
    // it has begun (`foe`); and the one being fought.
    holds: (stage.holds || []).map((h) => ({ ...h, state: h.room && startS > h.room.s1 ? 'past' : 'ahead', foe: null, wonAt: -1 })),
    hold: null,
    boss: null,               // the arena's boss while it lives
    leaving: null,            // a boss that was beaten but not destroyed, while it goes
    beam: null,               // the boss's beam while it aims or fires
    cut: null,                // the rival's great blade, at the dish: the fan it is about to cut through (dish.js)
    dish: null,               // the station's dish, at stage 6's mid-boss: what the fight has done to it (dish.js)
    stops: null,              // where the enemy's shots met cover this step, where something wants to know (dish.js)
    guns: [],                 // circles the ship's guns are about to hit: { id, s, x, t: seconds left } (see rival.js);
                              // with `r`, `fuse` and `top`, something else coming down on one (dish.js), or with s0..x1 on a strip
    waves: [],                // rings running out over the paving from the walker's feet: { s, x, r, done } (see walker.js)
    pulse: null,              // the walker's shockwave, while it gathers and while it runs
    clearT: 0,                // counts down after the boss falls
    // Stage 4 (broadside.js, hall.js, escape.js): the broadside's batteries,
    // their clocks started as the mech passes their marks; the lines the
    // hall's fins fire down; the way on out of an arena, once it is being
    // opened (the far door being cut, the dish's dome going out); the fire on
    // the way out; the rival flying the path with the mech; what the mech had
    // as it went out through the last arena's far door, if it has.
    batteries: (stage.batteries || []).map((b) => ({ ...b, t0: -1, firing: false, k: 0 })),
    lines: [],
    exit: null,
    fire: null,
    escort: null,
    outside: null,
    // What the mech had as it first passed the last of the stage's places
    // (stage.places; kept by the page for a run picked up there), whether this
    // is such a run, and how many mechs were lost before it.
    kept: null,
    picked: false,
    lost: opts.lost || 0,
    events: [],               // drained by whoever renders; see main.js
    nextId: 1,
  };
  while (sim.spawnIdx < stage.spawns.length && stage.spawns[sim.spawnIdx].at < startS) sim.spawnIdx++;
  while (sim.barrageIdx < stage.barrages.length && stage.barrages[sim.barrageIdx].at < startS) sim.barrageIdx++;
  while (sim.fallIdx < stage.falls.length && stage.falls[sim.fallIdx].s < startS) sim.fallIdx++;
  while (sim.cueIdx < stage.cues.length && stage.cues[sim.cueIdx].at < startS) sim.cueIdx++;
  while (sim.trackIdx < stage.track.length && stage.track[sim.trackIdx].at < startS) sim.trackIdx++;
  sim.debrisIdx = firstDebris(stage, startS);
  sim.rockfall = makeRockfall(sim);
  // A plate comes into reach long before it is met: one still ahead is there.
  if (startS > 0) for (let i = 0; i < sim.spawnIdx; i++) { const sp = stage.spawns[i]; if (sp.type === 'plate' && sp.s > startS + 20) spawn(sim, sp); }
  if (opts.from) pickUp(sim, opts.from, startS);
  else if (opts.startArena) {
    sim.player.s = sim.player.ps = here.arena.entryS;
    // Nothing of the way in; what is on the way out, past a far door, comes.
    while (sim.spawnIdx < stage.spawns.length && (!stage.out || stage.spawns[sim.spawnIdx].at < stage.out.from)) sim.spawnIdx++;
    enterArena(sim);
  } else if (stage.companion !== null && startS >= stage.companion && !stage.holds.some((h) => h.boss === 'door' && startS > h.room.s1)) {
    // A path the rival flies beside the mech: it is there from where it joins,
    // unless the run begins past where it is lost (the hangar door, door.js).
    sim.escort = makeEscort(sim, null);
  }
  return sim;
}

// Half-width of a gate's gap right now (a closing door's shrinks; one the
// rival cuts, companion.js, grows from gw0 as the cut parts).
export function gapHalfWidth(o) {
  if (o.cut) return o.cut.gw0 + (o.gw - o.cut.gw0) * o.cut.k;
  return o.closing && !o.closing.drop ? o.gw * (1 - o.closing.k) : o.gw;
}
// Its half-height, and the height of its middle. Where the roof of the gap
// comes down (closing.drop: stage 2's felled tree) the gap shrinks towards
// its own floor, which stays where it is.
export function gapHalfHeight(o) {
  if (o.cut) return o.cut.gh0 + (o.gh - o.cut.gh0) * o.cut.k;
  return o.closing && o.closing.drop ? o.gh * (1 - o.closing.k) : o.gh;
}
export function gapMidY(o) {
  return o.closing && o.closing.drop ? o.gy - o.gh * o.closing.k : o.gy;
}

// Where a point is across a gate's gap, from the middle of it: turned with the
// gap where that is cut at a slant (`tilt`). out: [across, up].
export function inGap(o, x, y, out) {
  const dx = x - o.gx, dy = y - gapMidY(o);
  if (!o.tilt) { out[0] = dx; out[1] = dy; return out; }
  const c = Math.cos(o.tilt), n = Math.sin(o.tilt);
  out[0] = dx * c + dy * n; out[1] = -dx * n + dy * c;
  return out;
}
const GAP = [0, 0];

// Is a ball of radius r at (s, x, y) touching obstacle o? A plate that has been
// broken (plate.js) is not there.
export function inObstacle(o, s, x, y, r) {
  if (s < o.s0 - r || s > o.s1 + r || o.broken) return false;
  if (o.kind === 'box') return x > o.x0 - r && x < o.x1 + r && y > o.y0 - r && y < o.y1 + r;
  inGap(o, x, y, GAP);
  return !(Math.abs(GAP[0]) < gapHalfWidth(o) - r && Math.abs(GAP[1]) < gapHalfHeight(o) - r);
}

// --- The barrage: the carrier's main guns lay a line of shells across the tube.
// A line is aimed at where the mech will be when the shells land, at the speed
// it is flying as the guns fire: hold the throttle and it flies into them.
// Speed up to be past, brake so they land ahead, or, where a line leaves one
// side of the tube clear, steer for that. Where they land a wall of water
// stands for a moment, and flying into that is a crash. A pair is two lines,
// one short of the mech and one beyond: there, holding speed is what is safe.
// A mech whose speed is still on its way to its throttle's setting (just off a
// boost, or a crash) cannot hold it. Where that would leave it no way out, the
// pair is laid about where it will be with the throttle left alone.
// With threat a gap is narrower, and after some lines the guns fire again just
// after the shells land: a line of its own, with the whole of the warning,
// aimed at the speed the mech has by then. After a line with a gap the second
// leaves the other side clear.
// Each line is { s, x0, x1: the span it covers, t: seconds until it lands,
// wall: seconds the water has left to stand, 0 until then }.
function layBarrage(sim, b, id = 0) {
  const p = sim.player, hw = sim.stage.tubeHW(p.s) + 3, over = shellThreat(sim);
  let mid = p.s + p.speed * CFG.BARRAGE_FUSE;
  const clear = CFG.BARRAGE_GAP - (b.narrows ? CFG.BARRAGE_THREAT_GAP * over : 0);
  const span = b.gap > 0 ? [-hw, hw - clear] : b.gap < 0 ? [-hw + clear, hw] : [-hw, hw];
  const lines = (at) => (b.pair ? [-CFG.BARRAGE_BRACKET[0], CFG.BARRAGE_BRACKET[1]] : [0])
    .map((off) => ({ id: 0, s: at + off, x0: span[0], x1: span[1], t: CFG.BARRAGE_FUSE, wall: 0 }));
  if (b.pair && !wayOut(sim, lines(mid))) {
    const left = letGo(p).map((boost) => p.s + ahead(p, p.throttle, CFG.BARRAGE_FUSE, 0, boost));
    mid = left.find((at) => wayOut(sim, lines(at))) ?? mid;
  }
  for (const line of lines(mid)) sim.barrages.push({ ...line, id: id || sim.nextId++ });
  sim.events.push({ type: 'barrage', s: mid, pair: b.pair, gap: b.gap });
  // Its id is the first's, turned round: taking the next one would change which
  // of the enemies after it are variants.
  if (b.again && over >= b.again * CFG.BARRAGE_THREAT_AGAIN) {
    sim.again = { t: CFG.BARRAGE_AGAIN, id: -sim.barrages.at(-1).id, line: { gap: b.gap ? -b.gap : 0, pair: false, narrows: b.narrows } };
  }
}

// How far on the mech will be `t` seconds from now, if after `wait` seconds the
// throttle is taken to `setting` and left there, and a boost goes on for
// `boost` seconds more: the throttle's own rules (step), played forward.
export function ahead(p, setting, t, wait = 0, boost = 0) {
  const dt = CFG.STEP, n = Math.round(t / dt), from = Math.round(wait / dt), off = Math.round(boost / dt);
  let th = p.throttle, m = p.mult, far = 0;
  for (let i = 0; i < n; i++) {
    const on = i < off, rate = (on ? CFG.BOOST_RATE : CFG.THROTTLE_RATE) * dt;
    if (i >= from) th = clamp(th + clamp((setting - th) * 8, -1, 1) * CFG.THROTTLE_LEVER_RATE * dt, CFG.THROTTLE_MIN, CFG.THROTTLE_MAX);
    m += clamp(th + (on ? CFG.BOOST_ADD : 0) - m, -rate, rate);
    far += CFG.BASE_SPEED * m * dt;
  }
  return far;
}

// The moments a boost may be let go once a pair shows, in seconds: at once, as
// the throttle is moved (or when the gauge runs out before that), or between.
function letGo(p) {
  const most = p.boosting ? Math.min(CFG.BARRAGE_REACT, p.boost / p.boostDrain) : 0;
  return most ? [0, most / 2, most] : [0];
}

// With these laid as well as what is there already, does one plain move of the
// throttle (none, open, or brake, and kept at) take the mech clear of it all?
// Whenever a boost is let go there has to be one. To the step, as stepBarrage
// counts it.
function wayOut(sim, laid) {
  const p = sim.player, wait = CFG.BARRAGE_REACT;
  const count = (t) => { let n = 0; while (t > 0) { t -= CFG.STEP; n++; } return n; };
  const all = [...sim.barrages, ...laid].filter((b) => p.x > b.x0 && p.x < b.x1)
    .map((b) => ({ s: b.s, falls: b.t > 0, land: Math.max(0, count(b.t) - 1), down: count(b.t) - 1 + count(b.wall || CFG.BARRAGE_WALL) }));
  return letGo(p).every((boost) => [p.throttle, Infinity, -Infinity].some((setting) => all.every((b) => {
    const land = p.s + ahead(p, setting, b.land * CFG.STEP, wait, boost), down = p.s + ahead(p, setting, b.down * CFG.STEP, wait, boost);
    return !(b.falls && Math.abs(land - b.s) < CFG.BARRAGE_DEPTH) && !(land < b.s && down >= b.s);
  })));
}

// The threat over what the stage starts with, as far as the barrage grows with it.
function shellThreat(sim) {
  return clamp(sim.threat - (sim.stage.number - 1) * CFG.THREAT_PER_STAGE, 0, CFG.BARRAGE_THREAT_MAX);
}

// Would the shells of line b catch something at (s, x)?
export function underBarrage(b, s, x) {
  return Math.abs(s - b.s) < CFG.BARRAGE_DEPTH && x > b.x0 && x < b.x1;
}

function stepBarrage(sim, dt) {
  const p = sim.player, list = sim.stage.barrages;
  while (sim.barrageIdx < list.length && list[sim.barrageIdx].at <= p.s) layBarrage(sim, list[sim.barrageIdx++]);
  if (sim.again && (sim.again.t -= dt) <= 0) {
    const { line, id } = sim.again;
    sim.again = null;
    layBarrage(sim, line, id);
  }
  for (let i = sim.barrages.length - 1; i >= 0; i--) {
    const b = sim.barrages[i];
    if (b.t > 0) {
      b.t -= dt;
      if (b.t > 0) continue;
      // They land.
      b.t = 0; b.wall = CFG.BARRAGE_WALL;
      sim.events.push({ type: 'shells', s: b.s, x0: b.x0, x1: b.x1 });
      if (underBarrage(b, p.s, p.x) && p.inv <= 0 && sim.state === 'play') hurt(sim, CFG.BARRAGE_DAMAGE, 'shell');
      continue;
    }
    // The water stands: flying into it is flying into a wall.
    if (p.ps < b.s && p.s >= b.s && p.x > b.x0 && p.x < b.x1 && p.inv <= 0 && sim.state === 'play') {
      hurt(sim, 1, 'crash');
      p.mult = slowest(p);
      p.boosting = false;
    }
    b.wall -= dt;
    if (b.wall <= 0) sim.barrages.splice(i, 1);
  }
}

// What a crash slows the level to.
export const slowest = (p) => CFG.THROTTLE_MIN * (p.power ? 1 : CFG.POWER_RUN);

// Did a moving point pass within `radius` of a moving target this step?
// Both carry their previous position (ps, px, py).
export function sweptHit(a, b, radius) {
  const x0 = a.ps - b.ps, y0 = a.px - b.px, z0 = a.py - b.py;
  const dx = (a.s - b.s) - x0, dy = (a.x - b.x) - y0, dz = (a.y - b.y) - z0;
  const dd = dx * dx + dy * dy + dz * dz;
  const k = dd > 0 ? clamp(-(x0 * dx + y0 * dy + z0 * dz) / dd, 0, 1) : 0;
  const cx = x0 + dx * k, cy = y0 + dy * k, cz = z0 + dz * k;
  return cx * cx + cy * cy + cz * cz < radius * radius;
}

export function spawn(sim, sp) {
  const p = sim.player;
  if (sp.type === 'flyer' && sp.from === 'behind') {
    // An interceptor: up from behind at its own speed, whatever the mech's.
    const s = p.s - CFG.INTERCEPT_FROM;
    sim.enemies.push({
      id: sim.nextId++, type: 'flyer', from: 'behind', chase: 'up', hp: CFG.FLYER_HP, radius: CFG.FLYER_RADIUS,
      rel: s - p.s, hold: sp.hold, t: 0, life: sp.life, holdT: CFG.INTERCEPT_HOLD,
      bx: sp.bx, by: sp.by, ax: sp.ax, ay: sp.ay, wx: sp.wx, wy: sp.wy, ph: sp.ph,
      s, x: sp.bx, y: sp.by, ps: s, px: sp.bx, py: sp.by,
      vs: CFG.INTERCEPT_SPEED * CFG.BASE_SPEED, vx: 0, vy: 0, fireCd: sp.fire, flash: 0,
    });
    sim.events.push({ type: 'behind', s, x: sp.bx, y: sp.by });
  } else if (sp.type === 'plate') sim.enemies.push(makePlate(sim, sp));
  else if (sp.type === 'flyer') {
    sim.enemies.push({
      id: sim.nextId++, type: 'flyer', hp: CFG.FLYER_HP, radius: CFG.FLYER_RADIUS,
      rel: 280, hold: sp.hold, t: 0, life: sp.life,
      bx: sp.bx, by: sp.by, ax: sp.ax, ay: sp.ay, wx: sp.wx, wy: sp.wy, ph: sp.ph,
      s: p.s + 280, x: sp.bx, y: sp.by, ps: p.s + 280, px: sp.bx, py: sp.by,
      vs: p.speed, vx: 0, vy: 0, fireCd: sp.fire, flash: 0,
    });
  } else if (sp.type === 'gunship') {
    // A heavy flyer: holds further off, weaves slowly, fires fans.
    sim.enemies.push({
      id: sim.nextId++, type: 'gunship', hp: CFG.GUNSHIP_HP, radius: CFG.GUNSHIP_RADIUS, score: CFG.GUNSHIP_SCORE,
      rel: 300, hold: sp.hold, t: 0, life: sp.life,
      bx: sp.bx, by: sp.by, ax: sp.ax, ay: sp.ay, wx: sp.wx, wy: sp.wy, ph: sp.ph,
      s: p.s + 300, x: sp.bx, y: sp.by, ps: p.s + 300, px: sp.bx, py: sp.by,
      vs: p.speed, vx: 0, vy: 0, fireCd: sp.fire, flash: 0, volleys: 0,
    });
  } else if (sp.type === 'mine') {
    sim.enemies.push({
      id: sim.nextId++, type: 'mine', hp: CFG.MINE_HP, radius: CFG.MINE_RADIUS, score: CFG.MINE_SCORE,
      s: sp.s, x: sp.x, y: sp.y, ps: sp.s, px: sp.x, py: sp.y,
      vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0,
      fuse: -1,               // counts down once armed
    });
  } else if (sp.type === 'lancer') sim.enemies.push(makeLancer(sim, sp));
  else if (sp.type === 'stone') {
    // A small stone of the rockfall (rockfall.js): it comes down with the rest, and breaks to the rifle.
    sim.enemies.push({
      id: sim.nextId++, type: 'stone', hp: CFG.STONE_HP, radius: sp.r, score: CFG.STONE_SCORE,
      s: sp.s, x: sp.x, y: sp.y, ps: sp.s, px: sp.x, py: sp.y,
      vs: 0, vx: 0, vy: 0, fireCd: 0, flash: 0,
    });
  } else {
    sim.enemies.push({
      id: sim.nextId++, type: 'turret', hp: CFG.TURRET_HP, radius: CFG.TURRET_RADIUS,
      where: sp.where,
      s: sp.s, x: sp.x, y: sp.y, ps: sp.s, px: sp.x, py: sp.y,
      vs: 0, vx: 0, vy: 0, fireCd: 0.4 + sim.rand() * 0.6, flash: 0,
      dead: sim.blackout && onFoot(sim.stage, sp.s),     // its power is out too, and for good
    });
  }
  const e = sim.enemies[sim.enemies.length - 1];
  if (sp.drop) e.drop = sp.drop;
  if (sp.look) e.look = sp.look;             // what it is drawn as (FOE_LOOKS in stage.js): nothing here asks it
  e.salvage = CFG.SALVAGE[e.wall ? 'shield' : e.type];
  e.pace = sim.pace;
  // Where the rival flies beside the mech (stage.acts), one wave in each three
  // is aimed at it, which one by the seed.
  if (sp.wave !== undefined && sim.stage.acts && sp.wave % 3 === Math.floor(roll((sim.seed | 0) + 17, Math.floor(sp.wave / 3)) * 3)) e.atRival = true;
  // Not a roadblock's: any of those falls to any blade. Nor a stone.
  if (e.type !== 'mine' && e.type !== 'stone' && !e.wall) variant(sim, e);
}

// With threat, some grunts arrive as variants: armoured ones take more to bring
// down; elites also fire sooner and lead the mech fully. Which turns out what is
// fixed by the seed and the enemy's id. (The engine's drones are made so too: loco.js.)
export function variant(sim, e) {
  if (sim.threat <= 0) return;
  const elite = Math.min(CFG.THREAT_ELITE_MAX, CFG.THREAT_ELITE * Math.max(0, sim.threat - CFG.THREAT_ELITE_FROM + 1));
  const armoured = Math.min(CFG.THREAT_ARMOURED_MAX, CFG.THREAT_ARMOURED * sim.threat);
  const r = roll(sim.seed, e.id);
  const v = r < elite ? 'elite' : r < elite + armoured ? 'armoured' : null;
  if (!v) return;
  const K = v === 'elite' ? CFG.ELITE : CFG.ARMOURED;
  e.variant = v;
  e.hp = Math.ceil(e.hp * K.hp);
  if (e.was) e.was = e.hp;
  e.score = Math.round((e.score || CFG.KILL_SCORE) * K.score);
  e.salvage = Math.round(e.salvage * K.salvage);
  if (v === 'elite') { e.pace *= K.fire; e.lead = K.lead; }
}

// What one pull of the trigger fires at each weapon level, as
// [sideways offset in barrel-widths, damage, kind]. Level 1 is the one rifle,
// in the right hand.
const VOLLEYS = [null,
  [[1, 1, 'bolt']],
  [[-1, 1, 'bolt'], [1, 1, 'bolt']],
  [[-1, 1, 'bolt'], [1, 1, 'bolt'], [0, CFG.LANCE_DAMAGE, 'lance']],
];

// The trigger, the same on the path and in the arena. A press fires a burst of
// pulls, and a press during a burst lines up one more, so a steady tapping
// keeps the rifle going. Held on past the burst the rifle goes quiet and a
// charge builds; letting go fires it as one heavy shot, which at full charge
// passes through what it hits. input.auto is the mech pulling the trigger by
// itself, steadily (a touch screen, the autopilot): a hold then goes straight
// to charging. shoot(off, dmg, kind) makes one shot, aimed, and returns it.
export function trigger(sim, input, dt, shoot) {
  const p = sim.player, w = Math.min(p.weapon, CFG.WEAPON_MAX);
  const held = !!input.fire, auto = !!input.auto;
  const pressed = held && !p.fireHeld, letGo = !held && p.fireHeld;
  p.fireHeld = held;
  p.fireCd -= dt;
  if (p.fireCd < -dt) p.fireCd = 0;
  // With the power out there is only the click.
  if (!online(p, 'rifle')) { if (pressed) sim.events.push({ type: 'dry' }); return; }

  if (letGo && p.charge > 0) {
    const power = p.charge;
    p.charge = 0;
    if (power < CFG.CHARGE_MIN) sim.events.push({ type: 'chargedrop' });
    else {
      const full = power >= 1;
      const sh = shoot(w > 1 ? 0 : 1, CFG.CHARGE_DAMAGE[w] * power, 'charged');
      sh.power = power;
      sh.radius = CFG.SHOT_RADIUS + (CFG.CHARGE_RADIUS - CFG.SHOT_RADIUS) * power;
      if (full) sh.hit = [];              // the enemies it has already gone through
      p.burst = 0; p.queued = false;
      p.fireCd = CFG.CHARGE_RECOVER;
      sim.events.push({ type: 'chargefire', weapon: p.weapon, power, full });
      return;
    }
  }

  if (auto) { if (!held && p.burst === 0) p.burst = 1; }
  else if (pressed) { if (p.burst > 0) p.queued = true; else p.burst = CFG.BURST; }
  if (p.burst === 0 && p.queued) { p.burst = CFG.BURST; p.queued = false; }

  if (p.fireCd > 0) return;
  if (p.burst > 0) {
    p.burst--;
    p.fireCd += 1 / CFG.FIRE_RATE[w];
    for (const [off, dmg, kind] of VOLLEYS[w]) shoot(off, dmg, kind);
    sim.events.push({ type: 'fire', weapon: p.weapon });
  } else if (held && p.charge < 1) {
    if (p.charge === 0) sim.events.push({ type: 'charging' });
    p.charge = Math.min(1, p.charge + dt / CFG.CHARGE_TIME);
    if (p.charge >= 1) sim.events.push({ type: 'charged' });
  }
}

// Something worth having is left where an enemy fell.
export function dropPickup(sim, kind, s, x, y, vs) {
  sim.pickups.push({ kind, s, x, y, ps: s, px: x, py: y, vs, t: 0 });
  sim.events.push({ type: 'drop', kind, s, x, y });
}

// Pickups drift, are drawn to the mech when it comes near, and are taken on
// touch. On the path one that falls behind is lost.
export function stepPickups(sim, dt) {
  const p = sim.player, arena = sim.mode !== 'path', a = sim.stage.arena;
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const k = sim.pickups[i];
    k.ps = k.s; k.px = k.x; k.py = k.y;
    k.t += dt;
    k.s += k.vs * dt;
    if (sim.mode === 'arena') k.y = Math.max(restY(sim, k), k.y - 7 * dt);     // settles where a runner can reach it
    const ds = p.s - k.s, dx = p.x - k.x, dy = p.y - k.y;
    const d = arena ? Math.hypot(ds, dx, dy) : Math.hypot(dx, dy);
    if (d < CFG.PICKUP_PULL_RANGE && (arena || (ds > -45 && ds < 6)) && d > 0.01) {
      const pull = Math.min(d, CFG.PICKUP_PULL_SPEED * dt);
      if (arena) k.s += ds / d * pull;
      k.x += dx / d * pull; k.y += dy / d * pull;
    }
    if (sweptHit(k, p, CFG.PICKUP_RADIUS)) {
      sim.pickups.splice(i, 1);
      let spare = false;
      if (k.kind === 'power') {
        if (p.weapon < CFG.WEAPON_MAX) p.weapon++;
        else { spare = true; sim.score += CFG.POWER_SPARE_SCORE; }
      } else if (p.hull < p.maxHull) p.hull = Math.min(p.maxHull, p.hull + CFG.REPAIR_AMOUNT);
      else { spare = true; sim.score += CFG.REPAIR_SPARE_SCORE; }
      sim.events.push({ type: 'pickup', kind: k.kind, spare, weapon: p.weapon, s: k.s, x: k.x, y: k.y });
    } else if (!arena && k.s < p.s - 10) {
      sim.pickups.splice(i, 1);
      sim.events.push({ type: 'pickuplost', kind: k.kind });
    }
  }
}

// How high a pickup in the arena settles: over the floor, or over the top of
// what it is above, cover or a hull that stays where it is (the engine's).
function restY(sim, k) {
  const a = sim.stage.arena, h = hullOf(sim);
  let y = a.floorY + 4;
  for (const o of sim.arenaObstacles) if (k.s > o.s0 && k.s < o.s1 && k.x > o.x0 && k.x < o.x1 && k.y >= o.y1 - 0.5) y = Math.max(y, o.y1 + 2);
  if (h && h.still && k.y >= h.y + h.half[2] - 0.5 && inFootprint(h, k)) y = Math.max(y, h.y + h.half[2] + 2);
  return y;
}

// An enemy fires a shot aimed at where the mech will be when it arrives.
// vs: the shot's own speed along the path, in world terms. ox, oy: aim that
// far to one side of the mech (for fans).
// One aimed at the rival beside the mech (`atRival`, stage 6's climb) fires
// at that instead while it is ahead of it, and its shot stops on it (`at`).
export function enemyFire(sim, e, vs, ox = 0, oy = 0) {
  const p = sim.player, r = e.atRival ? rivalBy(sim, e) : null, q = r || p;
  const closing = (r ? r.vs : p.speed) - vs;
  const t = (e.s - q.s) / closing;
  if (!(t > 0.05)) return;
  const lead = e.lead ?? CFG.ENEMY_LEAD;
  let vx = (q.x + ox + q.vx * t * lead - e.x) / t;
  let vy = (q.y + oy + q.vy * t * lead - e.y) / t;
  const lat = Math.hypot(vx, vy);
  if (lat > CFG.ENEMY_SHOT_LAT_MAX) { vx *= CFG.ENEMY_SHOT_LAT_MAX / lat; vy *= CFG.ENEMY_SHOT_LAT_MAX / lat; }
  const sh = { s: e.s, x: e.x, y: e.y, ps: e.s, px: e.x, py: e.y, vs, vx, vy, life: 9, ...(r ? { at: true } : {}) };
  scatter(sim, sh, e.s);                    // in stage 6's burn (burn.js)
  sim.eShots.push(sh);
  sim.events.push({ type: 'efire', s: e.s, x: e.x, y: e.y });
}
// The rival flying beside the mech on the path, if it is there and in front of e.
const rivalBy = (sim, e) => {
  const r = sim.escort;
  return r && !r.gone && sim.mode === 'path' && sim.stage.acts && r.s < e.s - 10 ? r : null;
};

// The enemy nearest the aim line, within the assist cone.
function pickTarget(sim) {
  const p = sim.player;
  let best = null, bestScore = 1;
  for (const e of sim.enemies) {
    const ds = e.s - p.s;
    if (ds < CFG.ASSIST_NEAR || ds > (e.type === 'plate' ? CFG.PLATE_FAR : CFG.ASSIST_FAR)) continue;
    const score = Math.hypot(e.x - p.x, e.y - p.y) / (CFG.ASSIST_BASE + ds * CFG.ASSIST_SPREAD);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// The mech is hit. The energy shield, if it has a charge, takes the whole of
// one hit for the hull. With the power out there is no shield.
// through: the energy shield does not take it (the crab's great laser).
export function hurt(sim, amount, kind, through = false) {
  const p = sim.player;
  p.inv = CFG.HIT_INV;
  p.shieldT = p.shieldRecharge;
  if (p.shield > 0 && online(p, 'shield') && !through) {
    p.shield--;
    sim.events.push({ type: 'shield', left: p.shield });
    return;
  }
  p.hull -= amount;
  sim.events.push({ type: 'hurt', kind });
  if (p.hull <= 0) {
    p.hull = 0;
    sim.state = 'dead';
    sim.events.push({ type: 'dead', s: p.s, x: p.x, y: p.y });
  }
}

// It has run `far` further: a footfall for each stride. y: how high the ground is.
export function footfalls(sim, far, y) {
  const p = sim.player, before = Math.floor(p.stride / CFG.ARENA_STRIDE);
  p.stride += far;
  if (Math.floor(p.stride / CFG.ARENA_STRIDE) !== before) sim.events.push({ type: 'step', s: p.s, x: p.x, y });
}

// The energy shield wins a charge back after a while without being hit.
export function stepShield(sim, dt) {
  const p = sim.player;
  if (p.shield >= p.shieldMax || !online(p, 'shield')) return;
  p.shieldT -= dt;
  if (p.shieldT > 0) return;
  p.shield++;
  p.shieldT = p.shieldRecharge;
  sim.events.push({ type: 'shieldup', left: p.shield });
}

// input: { x, y: -1..1 across the tube, throttle: -1..1 moves the speed setting, fire, lasers, blade, dash: bool,
// auto: bool, the mech firing by itself (see trigger); autoBlade: bool, and
// swinging its blade by itself (see blade.js) }
export function step(sim, input, dt) {
  if (sim.state !== 'play') return;
  if (sim.mode === 'arena') { stepArena(sim, input, dt); return; }
  if (sim.mode === 'held') { stepHeld(sim, input, dt); return; }
  const p = sim.player, stage = sim.stage;
  sim.t += dt;
  p.ps = p.s; p.px = p.x; p.py = p.y;
  stepBlackout(sim);
  stepPower(sim, dt);
  stepShield(sim, dt);

  // With the power out there is no up or down to steer: it falls, and runs.
  // As it comes back the thrusters carry it up, whatever is held.
  let ix = clamp(input.x || 0, -1, 1), iy = p.power ? clamp(input.y || 0, -1, 1) : 0;
  if (p.leapT > 0) { p.leapT -= dt; iy = 1; }
  const il = Math.hypot(ix, iy);
  if (il > 1) { ix /= il; iy /= il; }

  // --- The dash button: with a direction it dashes; with none it boosts ------
  p.inv = Math.max(0, p.inv - dt);
  p.dashInv = Math.max(0, p.dashInv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  const pressed = input.dash && !p.dashHeld;
  p.dashHeld = !!input.dash;
  if (pressed && il > 0.2) {
    if (p.dashCd <= 0 && (p.power || p.grounded)) {
      p.dashT = CFG.DASH_TIME;
      p.dashX = ix / il; p.dashY = iy / il;
      p.dashCd = p.dashCooldown;
      p.dashInv = CFG.DASH_INV;
      sim.events.push({ type: 'dash' });
    }
  } else if (pressed && p.power && p.boost >= CFG.BOOST_MIN_START) {
    p.boosting = true;
    sim.events.push({ type: 'boost' });
  }
  // A boost lasts while the button stays held and the gauge holds out; you
  // can steer freely during it.
  if (p.boosting && (!input.dash || p.boost <= 0)) p.boosting = false;
  if (p.power) p.boost = clamp(p.boost + (p.boosting ? -p.boostDrain : p.boostRecharge) * dt, 0, 1);

  // --- Throttle: forward and back move the setting, and it stays there ------
  const th = clamp(input.throttle || 0, -1, 1);
  p.throttle = clamp(p.throttle + th * CFG.THROTTLE_LEVER_RATE * dt, CFG.THROTTLE_MIN, CFG.THROTTLE_MAX);
  // On its feet, with the power out, the same setting is a run's pace.
  const want = p.power ? p.throttle + (p.boosting ? CFG.BOOST_ADD : 0) : p.throttle * CFG.POWER_RUN;
  const maxStep = (p.boosting ? CFG.BOOST_RATE : CFG.THROTTLE_RATE) * dt;
  p.mult = clamp(p.mult + clamp(want - p.mult, -maxStep, maxStep), p.power && p.mult >= CFG.THROTTLE_MIN ? CFG.THROTTLE_MIN : CFG.THROTTLE_MIN * CFG.POWER_RUN, CFG.THROTTLE_MAX + CFG.BOOST_ADD);
  p.speed = CFG.BASE_SPEED * p.mult;
  p.s += p.speed * dt;

  // --- Moving across the tube ------------------------------------------------
  if (!p.power) stepRun(sim, ix, clamp(input.y || 0, -1, 1), dt);
  else if (p.dashT > 0) {
    p.dashT -= dt;
    const v = p.dashT > 0 ? CFG.DASH_SPEED : CFG.MOVE_SPEED;
    p.vx = p.dashX * v; p.vy = p.dashY * v;
  } else {
    let dvx = ix * CFG.MOVE_SPEED - p.vx, dvy = iy * CFG.MOVE_SPEED - p.vy;
    const dl = Math.hypot(dvx, dvy), maxDv = CFG.MOVE_ACCEL * dt;
    if (dl > maxDv) { dvx *= maxDv / dl; dvy *= maxDv / dl; }
    p.vx += dvx; p.vy += dvy;
  }
  if (p.power) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.jumpHeld = input.y > 0.5; p.duckHeld = input.y < -0.5;      // held as the power goes, it is not a press
    if (p.grounded) { p.grounded = false; sim.events.push({ type: 'takeoff', s: p.s, x: p.x, y: p.groundY, hard: 1 }); }
  }
  const hw = stage.tubeHW(p.s) - CFG.PLAYER_RADIUS, hh = stage.tubeHH(p.s) - CFG.PLAYER_RADIUS;
  // Back from a fight on the path (held.js), out beside the train: drawn into the tube again.
  if (sim.back) {
    const x = clamp(p.x, -hw, hw), y = clamp(p.y, -hh, hh), k = 1 - Math.exp(-CFG.HOLD_PULL * dt);
    if (p.x !== x) { p.x += (x - p.x) * k; if (p.vx * (p.x - x) > 0) p.vx = 0; }
    if (p.y !== y) { p.y += (y - p.y) * k; if (p.vy * (p.y - y) > 0) p.vy = 0; }
    if (Math.abs(p.x - x) < 0.05 && Math.abs(p.y - y) < 0.05) sim.back = false;
  }
  if (!sim.back) {
    if (p.x > hw) { p.x = hw; if (p.vx > 0) p.vx = 0; }
    if (p.x < -hw) { p.x = -hw; if (p.vx < 0) p.vx = 0; }
    if (p.y > hh) { p.y = hh; if (p.vy > 0) p.vy = 0; }
    if (p.y < -hh) { p.y = -hh; if (p.vy < 0) p.vy = 0; }
  }
  // On the path it is only ever on its feet with the power out (run.js).
  if (p.grounded && !p.slideT) footfalls(sim, p.speed * dt * Math.min(1, CFG.ARENA_STRIDE / (p.speed * CFG.RUN_BEAT)), p.groundY);
  // Come up on a fight on the path: the level waits until it is won.
  if (heldAt(sim)) return;

  // --- Closing doors -----------------------------------------------------
  sim.door = null;
  for (const o of sim.obstacles) {
    const c = o.closing;
    if (!c) continue;
    if (c.t0 < 0 && p.s >= c.trigger) { c.t0 = sim.t; sim.events.push({ type: 'door' }); }
    if (c.t0 >= 0) {
      c.k = clamp((sim.t - c.t0) / c.time, 0, 1);
      // The nearest not yet reached (or, with none, the one gone through): what it
      // is (`look`), how long it takes to close, and how big its gap is open.
      const d = o.s0 - p.s, was = sim.door;
      if (p.s < o.s1 && (!was || (d > 0 && (was.distance <= 0 || d < was.distance)))) {
        sim.door = { distance: d, gap: c.drop ? gapHalfHeight(o) : gapHalfWidth(o), k: c.k, drop: !!c.drop, look: o.look, time: c.time, open: c.drop ? o.gh : o.gw };
      }
    }
  }
  stepBarrage(sim, dt);
  stepFalls(sim, dt);
  stepTrack(sim, dt);
  stepRockfall(sim, dt);
  stepBurn(sim, dt);
  while (sim.cueIdx < stage.cues.length && stage.cues[sim.cueIdx].at <= p.s) sim.events.push({ ...stage.cues[sim.cueIdx++] });
  if (sim.state !== 'play') return;

  // --- Spawns and enemies --------------------------------------------------
  if (!sim.noEnemies) {
    const spawns = stage.spawns;
    while (sim.spawnIdx < spawns.length && spawns[sim.spawnIdx].at <= p.s) spawn(sim, spawns[sim.spawnIdx++]);
  }
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    e.ps = e.s; e.px = e.x; e.py = e.y;
    e.flash = Math.max(0, e.flash - dt);
    e.fireCd -= dt;
    let gone = false;
    if (e.rockfall) e.s += e.vs * dt;       // coming down with the rest of the rockfall (rockfall.js)
    if (e.escort) continue;                 // the rival on the way out: escape.js
    if (e.type === 'plate') gone = stepPlate(sim, e);
    else if (e.from === 'behind') gone = intercept(sim, e, dt);
    else if (e.type === 'flyer' || e.type === 'gunship') {
      // Flyers hold a distance ahead of the mech, whatever speed it is doing.
      e.t += dt;
      const leaving = e.t > e.life;
      e.rel += ((leaving ? 420 : e.hold) - e.rel) * (1 - Math.exp(-dt * (leaving ? 0.9 : 1.7)));
      e.s = p.s + e.rel;
      const ew = stage.tubeHW(e.s) - e.radius + 0.4, eh = stage.tubeHH(e.s) - e.radius + 0.4;
      const way = sim.movers.length ? flyPast(sim, e) : null;       // round what comes down the track (track.js)
      let x = e.bx + e.ax * Math.sin(e.wx * e.t + e.ph);
      if (way) x += (within(x, way.x0, way.x1) - x) * way.kx;
      e.x = clamp(x, -ew, ew);
      let y = overTrain(sim, e, e.by + e.ay * Math.cos(e.wy * e.t + e.ph), dt);
      if (way) y += (within(y, way.y0, way.y1) - y) * way.ky;
      e.y = clamp(y, -eh, eh);
      e.vs = (e.s - e.ps) / dt; e.vx = (e.x - e.px) / dt; e.vy = (e.y - e.py) / dt;
      if (!leaving && !sim.blackout && e.rel < 150 && e.fireCd <= 0) {
        if (e.type === 'gunship') {
          // A fan across the mech, flat one time and upright the next.
          const upright = e.volleys++ % 2 === 1, n = CFG.GUNSHIP_FAN;
          for (let k = 0; k < n; k++) {
            const off = (k - (n - 1) / 2) * CFG.GUNSHIP_FAN_SPREAD;
            enemyFire(sim, e, p.speed - CFG.FLYER_SHOT_CLOSING, upright ? 0 : off, upright ? off : 0);
          }
          e.fireCd = CFG.GUNSHIP_FIRE_EVERY * e.pace;
        } else {
          enemyFire(sim, e, p.speed - CFG.FLYER_SHOT_CLOSING);
          e.fireCd = (1.5 + sim.rand() * 0.9) * e.pace;
        }
      }
      gone = leaving && e.rel > 300;
    } else if (e.type === 'mine') {
      // Mines sit in the way. Come close and one arms, then bursts into a ring
      // of shots spreading across the tube; shoot it first and it just dies.
      const ds = e.s - p.s;
      if (e.fuse < 0 && ds > 0 && ds < (p.speed - e.vs) * CFG.MINE_TRIGGER) {
        e.fuse = CFG.MINE_FUSE;
        sim.events.push({ type: 'minearm', s: e.s, x: e.x, y: e.y });
      } else if (e.fuse >= 0) {
        e.fuse -= dt;
        if (e.fuse <= 0) {
          const n = CFG.MINE_RING_COUNT, turn = sim.rand() * 6.283;
          for (let k = 0; k < n; k++) {
            const a = turn + (k / n) * 6.283;
            sim.eShots.push({ s: e.s, x: e.x, y: e.y, ps: e.s, px: e.x, py: e.y, vs: e.vs, vx: Math.cos(a) * CFG.MINE_RING_SPEED, vy: Math.sin(a) * CFG.MINE_RING_SPEED, life: 4 });
          }
          sim.events.push({ type: 'mineburst', s: e.s, x: e.x, y: e.y });
          gone = true;
        }
      }
      // Flying into one sets it off in your face.
      if (!gone && sweptHit(p, e, e.radius + CFG.PLAYER_RADIUS * 0.7)) {
        if (p.inv <= 0 && p.dashInv <= 0) hurt(sim, 1, 'crash');
        sim.events.push({ type: 'mineburst', s: e.s, x: e.x, y: e.y });
        gone = true;
      }
      gone = gone || ds < -12;
    } else if (e.type === 'lancer') gone = stepLancer(sim, e, dt) || e.s < p.s - 12;
    else if (e.type === 'stone') gone = stepStone(sim, e);
    else {
      // Turrets are bolted to the world: go faster and they arrive sooner.
      // (Or to a stone coming down: then sooner still.)
      const ds = e.s - p.s;
      if (ds > CFG.TURRET_RANGE_NEAR && ds < CFG.TURRET_RANGE_FAR && e.fireCd <= 0 && !e.dead && !sim.blackout) {
        enemyFire(sim, e, e.vs - CFG.TURRET_SHOT_SPEED);
        e.fireCd = 1.15 * e.pace;
      }
      gone = ds < -12;
    }
    if (gone) sim.enemies.splice(i, 1);
  }

  // The way out's rival, the broadside, and the fire.
  stepEscort(sim, dt);
  stepBatteries(sim, dt);
  stepFire(sim, dt);
  if (sim.state !== 'play') return;

  // --- The mech fires ------------------------------------------------------
  sim.target = p.power ? pickTarget(sim) : null;
  const tg = sim.target;
  trigger(sim, input, dt, (off, dmg, kind) => {
    const sh = {
      s: p.s + 1.5, x: p.x + off * 0.8, y: p.y + 0.2, ps: 0, px: 0, py: 0,
      vs: p.speed + CFG.SHOT_SPEED, vx: 0, vy: 0, life: CFG.SHOT_LIFE, dmg, kind, off,
    };
    if (tg) {
      // Lean the shot onto the target the reticle is on.
      const t = (tg.s - sh.s) / (sh.vs - tg.vs);
      if (t > 0.01) {
        sh.vx = (tg.x + tg.vx * t - sh.x) / t;
        sh.vy = (tg.y + tg.vy * t - sh.y) / t;
      }
      // A plate is aimed at from further off than a shot usually goes.
      if (tg.type === 'plate') sh.life = Math.max(sh.life, t + 0.1);
    }
    scatter(sim, sh, p.s);                  // in stage 6's burn (burn.js)
    sh.ps = sh.s; sh.px = sh.x; sh.py = sh.y;
    sim.pShots.push(sh);
    return sh;
  });

  // Obstacles near enough to matter this step.
  const near = [];
  for (const o of sim.obstacles) {
    if (o.s1 < p.s - 20) continue;
    if (o.s0 > p.s + 340) break;
    near.push(o);
  }

  stepLasers(sim, input, dt, near, gapHalfWidth);
  stepBlade(sim, input, dt);
  // The things by the track stop shots as anything solid does.
  const solid = sim.movers.length ? near.concat(trackBoxes(sim)) : near;
  movePlayerShots(sim, dt, solid);
  reapEnemies(sim);
  moveEnemyShots(sim, dt, solid, (sh) => sh.s < p.s - 15);
  stepPickups(sim, dt);

  // --- Flying into things ---------------------------------------------------
  // The level never stops, so a crash costs hull and speed and you carry on.
  if (sim.state === 'play' && p.inv <= 0) {
    // A ball in flight; on its feet, as tall as it is. And the things by the
    // track, which move (track.js).
    const o = near.find((q) => (p.power || q.kind !== 'box' ? inObstacle(q, p.s, p.x, p.y, CFG.PLAYER_RADIUS * 0.8) : strikes(p, q)));
    if (o || sim.movers.some((m) => crashes(sim, m))) {
      if (o && o.plate) crashThrough(sim, o);
      hurt(sim, o && o.plate ? CFG.PLATE_CRASH : o && o.closing ? 2 : 1, 'crash');
      p.mult = slowest(p);            // the setting is untouched, so speed builds back
      p.boosting = false;
    }
  }

  if (sim.state !== 'play') return;
  sim.score += p.speed * dt * 0.05 * p.mult;
  // Through the gate: the scrolling stops and the boss fight begins. Past an
  // arena with a far door, the stage is clear at the end of the way out.
  if (!sim.outside && p.s >= stage.arena.entryS) enterArena(sim);
  else if (sim.outside && stage.out && p.s >= stage.out.to) { sim.state = 'clear'; sim.events.push({ type: 'clear' }); }
}

// On a train (stage 5's) what flies keeps over what stands on it: the cars, a
// jib, the turrets on them, the battle car. It goes along the train as fast as
// the mech, or faster coming in and going away, so it climbs to what will be
// under it FLYER_LOOK seconds on, before it is there, by as much as puts the
// bottom of its weave over it; comes down again more slowly once that has gone
// by; and is never inside one. One that comes in over a car comes in at that
// height. y: where its weave has it; what it returns is where it is.
function overTrain(sim, e, y, dt) {
  const roofs = sim.stage.roofs;
  if (!roofs) return y;
  const look = CFG.FLYER_LOOK, r = e.radius + CFG.FLYER_OVER, go = e.vs * look;
  const wide = r + Math.min(e.ax, Math.abs(e.vx) * look), low = e.by - e.ay;
  const need = Math.max(0, roofOver(roofs, e.s - r + Math.min(0, go), e.s + r + Math.max(0, go), e.x - wide, e.x + wide) + r - low);
  const lift = e.lift ?? need;
  e.lift = lift + (need - lift) * (1 - Math.exp(-dt * (need > lift ? CFG.FLYER_CLIMB : CFG.FLYER_SETTLE)));
  return Math.max(y + e.lift, roofOver(roofs, e.s - e.radius, e.s + e.radius, e.x - e.radius, e.x + e.radius) + e.radius);
}

// An interceptor: a flyer from behind. It comes up at its own speed and does
// not fire until it is level with the mech; then, if it has come up slowly
// enough to settle there, it flies beside it for a while, firing across the
// tube, and pulls ahead to be a flyer like any other. Coming up fast (the mech
// has braked) it overshoots, and is a flyer at once. Outrun, it never arrives.
// True once it has gone.
function intercept(sim, e, dt) {
  const p = sim.player, stage = sim.stage, own = CFG.INTERCEPT_SPEED * CFG.BASE_SPEED;
  e.t += dt;
  const ew = stage.tubeHW(e.s) - e.radius, eh = stage.tubeHH(e.s) - e.radius;
  const wx = clamp(e.bx + e.ax * Math.sin(e.wx * e.t + e.ph), -ew, ew), wy = clamp(e.by + e.ay * Math.cos(e.wy * e.t + e.ph), -eh, eh);
  if (e.chase === 'up') {
    e.s += own * dt;
    e.rel = e.s - p.s;
    e.x += (wx - e.x) * (1 - Math.exp(-2 * dt)); e.y += (wy - e.y) * (1 - Math.exp(-2 * dt));
    if (e.rel >= -2) {
      if (own - p.speed <= CFG.INTERCEPT_SETTLE) { e.chase = 'beside'; e.fireCd = 0.3 * e.pace; }
      else { e.from = null; e.t = 0; }
    }
    if (e.rel < -440) return true;
  } else {
    // Beside the mech, matching its speed.
    e.rel += (3 - e.rel) * (1 - Math.exp(-3 * dt));
    e.s = p.s + e.rel;
    e.x += (wx - e.x) * (1 - Math.exp(-3 * dt)); e.y += (wy - e.y) * (1 - Math.exp(-3 * dt));
    if (e.fireCd <= 0 && !sim.blackout) {
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      sim.eShots.push({ s: e.s, x: e.x, y: e.y, ps: e.s, px: e.x, py: e.y, vs: p.speed, vx: dx / d * CFG.INTERCEPT_SHOT, vy: dy / d * CFG.INTERCEPT_SHOT, life: 2.5 });
      sim.events.push({ type: 'efire', s: e.s, x: e.x, y: e.y });
      e.fireCd = CFG.INTERCEPT_FIRE * e.pace;
    }
    e.holdT -= dt;
    if (e.holdT <= 0) { e.from = null; e.t = 0; }
  }
  e.vs = (e.s - e.ps) / dt; e.vx = (e.x - e.px) / dt; e.vy = (e.y - e.py) / dt;
  return false;
}

// --- Shared by the path and the arena ---------------------------------------

// The mech's shots: move, hit enemies, stop at obstacles. A full charged shot
// (it carries `hit`) goes on through an enemy, and harms each only once. A
// homing laser (it carries `home`) harms only its target while that lives. An
// enemy with limbs is hit on those, and a boss's hull turns a shot aside
// (body.js): whichever it comes to first.
export function movePlayerShots(sim, dt, obstacles) {
  const hull = hullOf(sim);
  for (let i = sim.pShots.length - 1; i >= 0; i--) {
    const sh = sim.pShots[i];
    sh.ps = sh.s; sh.px = sh.x; sh.py = sh.y;
    sh.s += sh.vs * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    sh.life -= dt;
    let dead = sh.life <= 0;
    if (!dead) {
      const turned = hull ? meetsHull(hull, sh.ps, sh.px, sh.py, sh.s, sh.x, sh.y) : -1;
      for (const e of sim.enemies) {
        if ((sh.hit && sh.hit.includes(e.id)) || (sh.home && sh.home !== e)) continue;
        if (e.limbs) {
          const at = meetsLimb(e.limbs, sh, sh.radius || CFG.SHOT_RADIUS);
          if (at < 0 || (turned >= 0 && turned < at)) continue;
        } else if (e.type === 'plate' ? !crosses(e, sh) : !sweptHit(sh, e, e.radius + (sh.radius || CFG.SHOT_RADIUS))) continue;
        // From out of range it does less, and shows it (`weak`). Under a ward
        // it does nothing, and shows that (`warded`).
        const k = bite(sim.player, e), was = e.hp;
        const did = harm(sim, e, (sh.dmg || 1) * k);
        if (k === 1 && did) e.flash = 0.08;
        // Brought down by the rival's lance (companion.js): it pays the mech nothing.
        if (was > 0 && e.hp <= 0) e.taken = !!sh.rival;
        sim.events.push({ type: 'hit', s: sh.s, x: sh.x, y: sh.y, enemy: e.type, heavy: sh.kind === 'charged', laser: sh.kind === 'laser', weak: k < 1 || undefined, warded: !did || undefined, rival: sh.rival || undefined });
        if (sh.hit) { sh.hit.push(e.id); continue; }
        dead = true;
        break;
      }
      if (!dead && turned >= 0) {
        dead = true;
        sim.events.push({ type: 'deflect', s: sh.ps + (sh.s - sh.ps) * turned, x: sh.px + (sh.x - sh.px) * turned, y: sh.py + (sh.y - sh.py) * turned, heavy: sh.kind === 'charged' });
      }
    }
    if (!dead) {
      for (const o of obstacles) {
        if (inObstacle(o, sh.s, sh.x, sh.y, 0)) {
          dead = true;
          sim.events.push({ type: 'spark', s: sh.s, x: sh.x, y: sh.y });
          break;
        }
      }
    }
    if (dead) sim.pShots.splice(i, 1);
  }
}

// Enemies with no hit points left: remove, score, announce.
export function reapEnemies(sim) {
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    // The hall's rival is not reaped: at no guard it is down (hall.js).
    if (e.hp > 0 || e.guard) continue;
    sim.enemies.splice(i, 1);
    if (e.type === 'plate') breakPlate(sim, e, false);
    // What the rival beside the mech brought down (`taken`) is not the mech's.
    if (!e.taken) {
      sim.kills++;
      sim.salvage += e.salvage || 0;
      // What the blade brought down scores more.
      sim.score += Math.round((e.score || CFG.KILL_SCORE) * sim.player.mult * (e.bladed ? CFG.BLADE_SCORE : 1));
    }
    // `beaten`: it was not destroyed (a boss that breaks off and leaves).
    sim.events.push({ type: 'kill', s: e.s, x: e.x, y: e.y, enemy: e.type, variant: e.variant, blade: !!e.bladed, beaten: !!e.leaves, wall: e.wall, taken: e.taken || undefined });
    // What it was carrying drifts on if it was flying, stays put if it was
    // fixed, and comes on down if what it was on was coming down (rockfall.js).
    if (e.drop) dropPickup(sim, e.drop, e.s, e.x, e.y, e.rockfall ? e.vs : e.type === 'turret' || e.type === 'mine' || sim.mode !== 'path' ? 0 : sim.player.speed * CFG.PICKUP_DRIFT);
    if (sim.target === e) sim.target = null;
  }
}

// Enemy shots: move, hit the mech unless it is dashing or just hit, stop at
// obstacles. gone(shot) says when one has left play.
export function moveEnemyShots(sim, dt, obstacles, gone) {
  const p = sim.player;
  for (let i = sim.eShots.length - 1; i >= 0; i--) {
    const sh = sim.eShots[i];
    sh.ps = sh.s; sh.px = sh.x; sh.py = sh.y;
    sh.s += sh.vs * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    sh.life -= dt;
    let dead = sh.life <= 0 || gone(sh);
    if (!dead && sweptHit(sh, p, CFG.PLAYER_HIT + (sh.radius || CFG.ENEMY_SHOT_RADIUS))) {
      if (p.inv <= 0 && p.dashInv <= 0) { hurt(sim, 1, sh.kind || 'shot'); dead = true; }
    }
    // Aimed at the rival beside the mech: it takes it, and nothing comes of it.
    const r = sh.at && sim.escort;
    if (!dead && r && !r.gone && sweptHit(sh, r, CFG.RIVAL_RADIUS + (sh.radius || CFG.ENEMY_SHOT_RADIUS))) {
      dead = true; r.flash = 0.08;
      sim.events.push({ type: 'shrug', s: sh.s, x: sh.x, y: sh.y });
    }
    // One that bursts where its line ends (the engine's shells) is not stopped
    // by cover: what fired it sees to that (loco.js).
    if (!dead && !sh.bursts) {
      for (const o of obstacles) if (inObstacle(o, sh.s, sh.x, sh.y, 0)) { dead = true; if (sim.stops) sim.stops.push({ sh, o }); break; }
    }
    if (dead) sim.eShots.splice(i, 1);
  }
}

// Where and when an enemy shot will cross the mech's depth, at current speeds.
// Returns false if it is already past. Used for the danger rings.
export function crossing(sim, sh, out) {
  const p = sim.player;
  const closing = p.speed - sh.vs;
  const t = (sh.s - p.s) / closing;
  if (!(t > 0)) return false;
  out.t = t; out.x = sh.x + sh.vx * t; out.y = sh.y + sh.vy * t;
  return true;
}
