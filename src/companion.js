// companion.js — the rival beside the mech on stage 6's climb and along the
// seam (sim.escort, made in escape.js, which hands each step to this file
// while the stage has `acts`): what it shoots, and what it does. No three.js.
//
// It is placed by where the mech is (stage.acts), so it does the same every
// run, and it reads only the simulation's own numbers. It cannot be hurt, and
// nothing of the mech's takes any notice of it.
// - Its lance fires every COMPANION_FIRE at one enemy. On the lift-off (short
//   of acts.help) it does not help: it shoots whatever is nearest on its own
//   line ahead, the mech's or not. From then on it shoots what is nearest to
//   it of what the mech is not shooting: not its target, nor what it has
//   locked, nor anything near its aim (COMPANION_NEAR). Its shots are real
//   shots (sim.pShots, `rival`), and what they bring down pays the mech
//   nothing (`taken`: sim.js).
// - One wave in three is aimed at it (`atRival`, sim.js), and that fire stops
//   on it.
// - What is laid to be cut (a gate with `cut`: the stone across the rockfall,
//   the seam's frames) it goes to as the mech comes CLEAVE_REACH short of
//   it, at CLEAVE_RUSH, and holds at the face with the great blade drawn
//   back. When the mech is CLEAVE_LATE from it at the speed it is going, it
//   winds and swings it through, and the cut parts over CLEAVE_OPEN, from
//   its gap shut (gw0, gh0) to as wide as it goes. Then it goes through, and
//   back to its place. The mech past the far side of one is `throughcut`.
// - Under the asteroid (acts.roll), while interceptors come up from behind, it
//   rolls over to fly backwards ahead of the mech, and shoots past it at them.
// - Along the seam (from acts.seam) it flies further ahead, and is first to
//   the door (door.js takes it from there).

import { CFG } from './config.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Is e what the mech is shooting at, or near enough to it: its target, one of
// its locks, or close to its aim, as the assist cone measures that.
export function theMechs(sim, e) {
  const p = sim.player;
  if (e === sim.target || p.locks.includes(e)) return true;
  const ds = e.s - p.s;
  if (ds < CFG.ASSIST_NEAR || ds > CFG.ASSIST_FAR) return false;
  return Math.hypot(e.x - p.x, e.y - p.y) / (CFG.ASSIST_BASE + ds * CFG.ASSIST_SPREAD) < CFG.COMPANION_NEAR;
}

// What it shoots at now, or null. how: 'lift' (only on its own line ahead),
// 'help' (only what the mech is not shooting) or 'roll' (behind it).
export function companionTarget(sim, r, how) {
  const back = how === 'roll';
  let best = null, far = Infinity;
  for (const e of sim.enemies) {
    if (e.escort || e.hp <= 0 || e.guard || e.proof || e.type === 'plate') continue;
    const ds = (e.s - r.s) * (back ? -1 : 1), off = Math.hypot(e.x - r.x, e.y - r.y);
    if (ds < 6 || ds > CFG.COMPANION_REACH) continue;
    if (how === 'lift' ? off > 4 + ds * CFG.COMPANION_CONE : theMechs(sim, e)) continue;
    const d = Math.hypot(ds, off);
    if (d < far) { far = d; best = e; }
  }
  return best;
}

// Its act, by where the mech is: 'lift', 'help' or 'roll'. Rolled over, it
// stays so while anything is still coming up from behind.
export function companionAct(sim) {
  const A = sim.stage.acts, d = sim.player.s;
  if (A.roll && d >= A.roll[0] && d < A.roll[1] && (d < A.roll[0] + 150 || sim.enemies.some((e) => e.from === 'behind'))) return 'roll';
  return d < A.help ? 'lift' : 'help';
}

// The next thing it is to cut: not cut yet, ahead of the mech, and within reach.
const nextCut = (sim, d) => sim.obstacles.find((o) => o.cut && o.cut.t0 < 0 && o.s0 > d + 10 && o.s0 - d < CFG.CLEAVE_REACH);

// One step of it. Returns where it means to be, against the mech: { rel, x,
// y, yaw, rate (how quickly it gets there), most (how fast along, at most),
// hold (it is at a face it is cutting, still in the world: rel is where it is) }.
export function stepCompanion(sim, r, dt) {
  const p = sim.player, A = sim.stage.acts, d = p.s;
  r.fireCd -= dt;
  r.slash = null; r.charge = 0; r.ai = 'roam'; r.attack = null;
  // The cuts it has made, parting.
  for (const o of sim.obstacles) if (o.cut && o.cut.t0 >= 0 && o.cut.k < 1) o.cut.k = clamp((sim.t - o.cut.t0) / CFG.CLEAVE_OPEN, 0, 1);
  // The mech through one of them: past its far side, once it was cut.
  for (const o of sim.obstacles) {
    if (!o.cut || o.cut.t0 < 0 || o.cut.through || p.s < o.s1) continue;
    o.cut.through = true;
    sim.events.push({ type: 'throughcut', s: o.s1, x: p.x, y: p.y, look: o.look, index: o.index });
  }

  const act = companionAct(sim);
  if ((act === 'roll') !== !!r.rolled) {
    r.rolled = act === 'roll';
    sim.events.push({ type: r.rolled ? 'roll' : 'unroll', s: r.s, x: r.x, y: r.y });
  }
  const want = { rel: A.seam !== undefined && d >= A.seam ? CFG.COMPANION_LEAD : CFG.ESCORT_LEAD, x: CFG.ESCORT_SIDE, y: 1.5, yaw: 0, rate: 2.2, most: 90 };
  if (r.rolled) Object.assign(want, { rel: 22, x: -CFG.ESCORT_SIDE * 0.6, y: 3, yaw: Math.PI, rate: 3 });

  // Something to cut: to its face, the blade drawn back, through, and on.
  if (!r.job && !r.rolled) {
    const o = nextCut(sim, d);
    if (o) r.job = { o, state: 'go', t: 0 };
  }
  const j = r.job;
  if (j) {
    const o = j.o, face = o.s0 - 3 - d;
    Object.assign(want, { rel: face, x: o.gx, y: o.gy, yaw: 0, rate: 9, most: CFG.CLEAVE_RUSH, hold: j.state !== 'go' });
    r.ai = 'cut'; r.attack = 'cut';
    if (j.state === 'go') {
      if (r.rel > face - 4 && Math.hypot(r.x - o.gx, r.y - o.gy) < 2) j.state = 'ready';
    }
    if (j.state === 'ready') {
      // At the face, waiting for the mech to come near enough to see it (and
      // in the rockfall the face is coming down at it: rockfall.js).
      r.slash = { blade: -1, swing: false }; r.charge = 0.2;
      if ((o.s0 - d) / Math.max(1, p.speed - (o.vs || 0)) <= CFG.CLEAVE_LATE) {
        j.state = 'wind'; j.t = CFG.CLEAVE_WIND;
        sim.events.push({ type: 'cutwind', s: o.s0, x: o.gx, y: o.gy, look: o.look });
      }
    } else if (j.state === 'wind') {
      j.t -= dt;
      r.slash = { blade: -1, swing: false }; r.charge = 1 - Math.max(0, j.t) / CFG.CLEAVE_WIND;
      if (j.t <= 0) { j.state = 'swing'; j.t = CFG.CLEAVE_SWING; }
    } else if (j.state === 'swing') {
      j.t -= dt;
      r.slash = { blade: 1, swing: true }; r.charge = 1;
      if (j.t <= 0) {
        o.cut.t0 = sim.t;
        j.state = 'through';
        sim.events.push({ type: 'cleave', s: o.s0, x: o.gx, y: o.gy, look: o.look, tilt: o.tilt || 0, index: o.index });
      }
    } else {
      // Through the cut, and back to its place once past it.
      Object.assign(want, { rel: o.s1 + 12 - d, rate: 6, hold: false });
      r.ai = 'roam'; r.attack = null;
      if (r.rel > o.s1 + 8 - d || o.s1 < d + 4) r.job = null;
    }
  }

  // Its lance, when it is facing the way it shoots and not busy with a cut.
  const how = act;
  const facing = Math.abs(r.yaw - want.yaw) < 0.3;
  if ((!j || j.state === 'through') && facing && r.fireCd <= 0) {
    const tg = companionTarget(sim, r, how);
    if (tg) { fire(sim, r, tg, how === 'roll'); r.fireCd = CFG.COMPANION_FIRE; }
  }
  return want;
}

// A shot from its lance at tg, led as the mech's are, ahead or behind.
function fire(sim, r, tg, back) {
  const vs = r.vs + (back ? -1 : 1) * CFG.SHOT_SPEED, s = r.s + (back ? -2 : 2);
  const sh = { s, x: r.x, y: r.y + 0.3, ps: s, px: r.x, py: r.y + 0.3, vs, vx: 0, vy: 0, life: CFG.SHOT_LIFE, dmg: CFG.COMPANION_DAMAGE, kind: 'rival', rival: true, off: 0 };
  const t = (tg.s - sh.s) / (sh.vs - tg.vs);
  if (t > 0.01) { sh.vx = (tg.x + tg.vx * t - sh.x) / t; sh.vy = (tg.y + tg.vy * t - sh.y) / t; }
  sim.pShots.push(sh);
  sim.events.push({ type: 'rfire', s: r.s, x: r.x, y: r.y, back });
}

// What the HUD's box says of it, most pressing first, or null: { what, m, safe }.
// 'split' or 'girder': something across the way it is to cut (or has cut);
// 'behind': it has rolled over for what comes up from behind.
export function companionWarning(sim) {
  const p = sim.player, r = sim.escort;
  if (!r || r.gone || !sim.stage.acts) return null;
  const o = sim.obstacles.find((q) => q.cut && q.s1 > p.s && q.s0 - p.s < CFG.CLEAVE_REACH + 120);
  if (o) return { what: o.cut.k > 0 ? `${o.look}Cut` : o.look, m: Math.max(0, o.s0 - p.s), safe: false };
  if (r.rolled && sim.enemies.some((e) => e.from === 'behind')) return { what: 'behind', safe: false };
  return null;
}
