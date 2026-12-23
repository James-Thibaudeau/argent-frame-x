// battlecar.mjs — the check's rules for a fight on the path (src/held.js) and
// the first of them, stage 5's battle car (src/battlecar.js).

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { CFG } from '../../src/config.js';
import { makeStage, ARENAS, STAGE_COUNT, FLOOR_MARGIN } from '../../src/stage.js';
import { createSim, step, inObstacle } from '../../src/sim.js';
import { BOSSES } from '../../src/arena.js';
import { bite } from '../../src/body.js';
import { carWarning, pivotOf, ramFace, seen as seenFrom } from '../../src/battlecar.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { ok, clamp, DT, NONE, root } from './kit.mjs';

// --- A fight on the path, and the battle car (src/held.js, src/battlecar.js) --------------
// Tried at the end of a short straight path along the train (?path=train),
// which goes on into the storm, as it is in the middle of stage 5's. The mech
// fights it from beside it, out on its right, facing it.
{
  const train = makeStage(1, { path: 'train' }), [H] = train.holds, q = H.room, EPS = 1e-6, R = CFG.PLAYER_RADIUS;
  const hull = train.obstacles.find((o) => o.hold === H.index && o.part === 'hull'), floor = -(train.tubeHH(H.car) + FLOOR_MARGIN);
  const drawn = readFileSync(path.join(root, 'src/art/desert.js'), 'utf8');
  ok('the battle car is tried at the end of a path along the train, as practice', train.trial === 'path' && train.number === 5 && train.look === 'desert'
    && train.arena.boss === 'loco' && train.holds.length === 1 && H.boss === 'battlecar' && BOSSES.battlecar && typeof BOSSES.battlecar.spawn === 'function');
  ok('the stages with a fight on the path are stage 5, with this one, and stage 6, with the hangar door', Array.from({ length: STAGE_COUNT }, (_, i) => makeStage(i + 1)).every((st) => st.holds.length === (st.number === 5 || st.number === 6 ? 1 : 0))
    && makeStage(5).holds[0].boss === H.boss && makeStage(6).holds[0].boss === 'door');
  ok('its hull is one box on the sand down the middle of the tube, as long as the plan says', hull && hull.s0 === H.car && hull.s1 - hull.s0 === CFG.CAR_LONG
    && hull.x0 === -CFG.CAR_HALF && hull.x1 === CFG.CAR_HALF && hull.y0 === floor && hull.y1 === H.roof && H.roof === floor + CFG.CAR_ROOF && H.sand === floor
    && train.obstacles.filter((o) => o.hold === H.index).length === 1);
  ok('...wider and taller than any other car in the train, or the storm\'s', train.cars.every((c) => c.name === 'battle' || (c.hx < CFG.CAR_HALF && c.h < CFG.CAR_ROOF))
    && ARENAS.storm.train.every((c) => c.h < CFG.CAR_ROOF));
  const [past, near, far, over] = CFG.CAR_ROOM;
  ok('the room it is fought in is out on its right, a little longer than the car, from over the sand to over its roof', q.s0 === hull.s0 - past && q.s1 === hull.s1 + past
    && q.x0 === CFG.CAR_HALF + near && q.x1 === far && q.x1 - q.x0 > 60 && q.y0 === floor + CFG.SAND_HOVER && q.y1 === H.roof + over && over > 4 * R);
  ok('...with nothing standing in it, the ground flat under it', train.obstacles.every((o) => o.hold === H.index || o.s1 < q.s0 - R || o.s0 > q.s1 + R || o.x1 < q.x0 - R || o.x0 > q.x1 + R || o.y0 > q.y1 + R)
    && [q.s0, (q.s0 + q.s1) / 2, q.s1].every((s) => Math.abs(-(train.tubeHH(s) + FLOOR_MARGIN) - floor) < EPS));
  ok('the level is held short of the car, with nothing laid to come near it', H.s === H.car - CFG.HOLD_BEHIND && H.s > q.s0
    && train.spawns.every((sp) => sp.at < H.s - 100 || sp.at > q.s1 + 60));
  const looks = [...new Set(train.obstacles.map((o) => o.look))];
  ok('everything laid there is something the desert draws', train.obstacles.every((o) => o.look) && looks.every((l) => drawn.includes(`'${l}'`)), looks.join());

  const DTn = (secs) => Math.round(secs / DT);
  const bout = (opts = {}) => { const g = createSim(train, { startS: H.s - 30, noEnemies: true, seed: 3, ...opts }); g.player.hull = g.player.maxHull = 1e9; return g; };
  const watch = (g, seconds, input = NONE, each) => {
    const all = [];
    for (let i = 0; i < DTn(seconds) && g.state === 'play'; i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); all.push(...g.events); if (each) each(g, i); g.events.length = 0; }
    return all;
  };
  const of = (all, type) => all.filter((e) => e.type === type);
  const until = (g, cond, most = 60, input = NONE) => { for (let i = 0; i < most / DT && g.state === 'play' && !cond(g); i++) { step(g, typeof input === 'function' ? input(g, i) : input, DT); g.events.length = 0; } return cond(g); };
  const put = (g, at) => Object.assign(g.player, at, { vs: 0, vx: 0, vy: 0, dashT: 0 });
  // Held at the car, drawn out into the room, and its weapons out.
  const held = (opts) => { const g = bout(opts); until(g, (h) => h.mode === 'held' && h.hold.drawn && h.boss.state !== 'intro', 8); return g; };
  // Nothing of the car's attacks, until it is asked for; its rams too.
  const calm = (g, rams = true) => { g.boss.state = 'rest'; g.boss.stateT = 1e9; if (rams) for (const e of g.boss.rams) { e.state = 'wait'; e.stateT = 1e9; } return g.boss; };
  const sees = (g, e) => seenFrom(g, g.boss, e);

  // --- Coming up on it
  let g = bout(), p = g.player;
  p.x = -9; p.y = floor + 3;                      // low down, on its far side
  let all = watch(g, 0.6);
  const car0 = g.boss;
  ok('coming up on the car the level is held there, and its fight begins', g.mode === 'held' && g.hold === g.holds[0] && g.holds[0].state === 'on' && of(all, 'hold').length === 1
    && car0 && car0.kind === 'battlecar' && car0.parts.length === 7 && g.enemies.length === 7 && car0.parts.every((e) => g.enemies.includes(e)));
  ok('...its weapons are three ports in its side, two rams between them, and two missile racks on its roof, in that order along it', car0.parts.map((e) => e.type).join() === 'rack,port,ram,port,ram,port,rack'
    && car0.parts.every((e, i) => e.s > hull.s0 && e.s < hull.s1 && (i === 0 || e.s > car0.parts[i - 1].s))
    && [...car0.ports, ...car0.rams].every((e) => e.y > floor && e.y < H.roof && e.x > 0) && car0.racks.every((e) => e.x < CFG.CAR_HALF && e.y >= H.roof));
  ok('...all shut up in it, and none of them to be hurt yet', car0.parts.every((e) => e.out === 0 && e.proof && e.hp === e.maxHp && e.hp > 0));
  let deep = 0, high = -Infinity;
  watch(g, 3, NONE, (h) => { const m = h.player; high = Math.max(high, m.y); if (h.hold.boxes.some((o) => inObstacle(o, m.s, m.x, m.y, R - 0.05))) deep++; });
  ok('the mech is drawn out into the room, up over the train first from its far side', g.hold.drawn && p.x >= q.x0 - EPS && p.x <= q.x1 && p.y >= q.y0 - EPS && p.y <= q.y1 + EPS && deep === 0
    && high > Math.max(...g.hold.boxes.filter((o) => o.s0 < H.s + 2 * R && o.s1 > H.s - 2 * R).map((o) => o.y1)), `${p.s.toFixed(1)} ${p.x.toFixed(2)} ${p.y.toFixed(2)}, ${deep} steps in the train`);
  const ready = car0.parts.filter((e) => sees(g, e) && (e.type !== 'ram' || !e.proof)), d0 = (e) => Math.hypot(e.s - p.s, e.x - p.x, e.y - p.y);
  ok('...and locked on the nearest of its weapons it can see that is not a ram shut in its plate', ready.length > 0 && g.target === ready.reduce((a, b) => (d0(b) < d0(a) ? b : a)), g.target && g.target.name);
  ok('...as its ports\' guns run out and its racks rise, and can be hurt once they are out', car0.state !== 'intro' && [...car0.ports, ...car0.racks].every((e) => e.out === 1 && !e.proof) && car0.rams.every((e) => e.proof));

  // --- In the room
  g = held(); p = g.player; let car = calm(g);
  const setting = p.throttle, mult = p.mult, spawned = g.spawnIdx, cued = g.cueIdx;
  let outside = 0;
  deep = 0;
  const wander = (h, i) => ({ ...NONE, x: Math.sin(i / 97) * 1.3, y: Math.cos(i / 61) * 1.2, throttle: Math.sin(i / 40) > 0 ? 1 : -1, dash: i % 150 < 3 });
  watch(g, 40, wander, (h) => {
    const m = h.player;
    if (m.s < q.s0 + R - EPS || m.s > q.s1 - R + EPS || m.x < q.x0 - EPS || m.x > q.x1 - R + EPS || m.y < q.y0 - EPS || m.y > q.y1 + EPS) outside++;
    if (h.hold.boxes.some((o) => inObstacle(o, m.s, m.x, m.y, R - 0.05))) deep++;
  });
  ok('in the fight the mech stays in the room, whatever is asked of it', outside === 0 && g.mode === 'held', `${outside} steps out`);
  ok('...and never in the train', deep === 0, `${deep} steps in`);
  ok('...and the throttle changes nothing: the setting stays where it was left', p.throttle === setting && p.mult === mult);
  ok('...and the level waits: nothing further along it comes', g.spawnIdx === spawned && g.cueIdx === cued && g.enemies.every((e) => car.parts.includes(e)));
  const from0 = { s: hull.s0 + 50, x: 50, y: H.roof };
  const moved = (input) => { put(g, from0); watch(g, 0.4, { ...NONE, ...input }); return { s: p.s - from0.s, x: p.x - from0.x, y: p.y - from0.y }; };
  const fwd = moved({ throttle: 1 }), aft = moved({ throttle: -1 }), right = moved({ x: 1 }), climb = moved({ y: 1 });
  ok('the stick moves it as the screen shows it, facing the car: forward towards it, back away, right along it to its front, and the climb up', fwd.x < -6 && aft.x > 6 && right.s > 6 && climb.y > 3
    && [fwd, aft].every((m) => Math.abs(m.s) < 0.5 && Math.abs(m.y) < 0.5) && Math.abs(right.x) < 0.5 && Math.abs(climb.s) < 0.5 && Math.abs(climb.x) < 0.5, JSON.stringify({ fwd, right, climb }));
  put(g, { s: hull.s0 + 50, x: 50, y: q.y0 + 3 });
  all = watch(g, 1, { ...NONE, y: -1 });
  ok('the sand is not ground: flown down, the mech holds a little over it', !p.grounded && Math.abs(p.y - q.y0) < EPS && of(all, 'land').length === 0);
  const r0 = car.rams[0];
  Object.assign(r0, { state: 'out', stateT: 1e9, k: 1 });
  watch(g, DT);
  put(g, { s: r0.s - 20, x: ramFace(car, r0) - CFG.CAR_RAM_HEAD, y: r0.y });
  watch(g, 1.5, { ...NONE, x: 1 });
  ok('a ram out of the car is solid: flown into along the car, it stops the mech', p.s < r0.s - CFG.CAR_RAM_HEAD && p.s > r0.s - 20 + 5, `${(p.s - r0.s).toFixed(2)}`);

  // --- The lock
  g = held(); p = g.player; car = calm(g);
  g.target = car.parts[0];
  const press = (h) => { watch(h, DT, { ...NONE, lock: true }); watch(h, DT); };
  const order = [g.target.part];
  for (let i = 0; i < 7; i++) { press(g); order.push(g.target.part); }
  ok('the lock control moves the lock along the car to the right, and from the last back to the first', order.join() === 'rack0,port0,ram0,port1,ram1,port2,rack1,rack0', order.join());
  const port1 = car.ports[1];
  put(g, { s: port1.s - 30, x: 60, y: port1.y + 4 });
  g.target = port1;
  watch(g, 0.8);
  const toward = (e) => { const ds = e.s - p.s, dx = e.x - p.x, d = Math.hypot(ds, dx); return p.face.s * ds / d + p.face.x * dx / d; };
  ok('the mech turns to face what it is locked on', toward(port1) > 0.999, toward(port1).toFixed(4));
  let shots = [];
  watch(g, 0.6, { ...NONE, fire: true }, (h) => { for (const sh of h.pShots) if (!shots.includes(sh)) shots.push(sh); });
  const at1 = (sh) => { const ds = port1.s - sh.ps, dx = port1.x - sh.px, dy = port1.y - sh.py, d = Math.hypot(ds, dx, dy), v = Math.hypot(sh.vs, sh.vx, sh.vy); return (ds * sh.vs + dx * sh.vx + dy * sh.vy) / d / v; };
  ok('...and its shots go to that', shots.length > 0 && shots.every((sh) => at1(sh) > 0.98), shots.map((sh) => at1(sh).toFixed(3)).join());
  ok('...and hurt it', port1.hp < port1.maxHp);
  port1.hp = 1;
  watch(g, DT);
  watch(g, 1, (h, i) => ({ ...NONE, fire: i % 24 < 12 }));
  ok('a weapon destroyed is gone: the lock moves on by itself to another', port1.gone && !g.enemies.includes(port1) && g.target && g.target !== port1 && g.mode === 'held' && car.parts.includes(g.target));

  // --- Out of the car, and not
  g = bout(); p = g.player;
  until(g, (h) => h.mode === 'held' && h.hold.drawn, 6);
  car = g.boss;
  const early = car.ports[0], early0 = early.hp;
  put(g, { s: early.s, x: 50, y: early.y });
  g.target = early;
  const proofWhile = car.state === 'intro' && early.proof;
  watch(g, 0.4, { ...NONE, fire: true });
  ok('its weapons cannot be hurt as they come out of it', proofWhile && early.hp === early0 && early.out < 1, `${early.out.toFixed(2)} out`);
  g = held(); p = g.player; car = calm(g, false);
  const shut = car.rams[1];
  put(g, { s: shut.s, x: q.x1 - 10, y: shut.y });
  g.target = shut;
  watch(g, 0.8, { ...NONE, fire: true });
  ok('...nor a ram shut in its plate', shut.state === 'shut' && shut.hp === shut.maxHp);
  const rack = car.racks[0];
  put(g, { s: rack.s, x: 30, y: floor + 6 });
  const low = !sees(g, rack);
  g.target = rack;
  watch(g, 0.8, { ...NONE, fire: true });
  const lowHp = rack.hp;
  watch(g, DT);                                   // let go first: held, the trigger charges
  put(g, { s: rack.s, x: 30, y: H.roof + 14 });
  const upHigh = sees(g, rack);
  watch(g, 0.8, { ...NONE, fire: true });
  ok('from low down beside it the roof is between the mech and a rack: it is hit only from up over the roof\'s height', low && upHigh && lowHp === rack.maxHp && rack.hp < lowHp);

  // --- The volley
  g = held(); p = g.player; car = calm(g);
  put(g, { s: car.ports[1].s, x: 60, y: car.ports[1].y + 10 });
  car.stateT = 0; car.next = 0;
  let fired = [];
  const aimed = watch(g, DT);
  const first = car.from, warned = carWarning(g);
  all = watch(g, 3, NONE, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, s: sh.s, x: sh.x, y: sh.y }); });
  const pivot1 = first && pivotOf(car, first);
  ok('a volley: a port\'s guns turn on the mech, and fire the volley at it', first && first.type === 'port' && of(aimed, 'caraim').length === 1 && fired.length === CFG.CAR_VOLLEY
    && fired.every((f) => Math.abs(Math.hypot(f.s - pivot1.s, f.x - pivot1.x, f.y - pivot1.y) - CFG.CAR_MUZZLE) < 0.5 + CFG.CAR_SHOT_SPEED * DT && f.sh.vx > 0));
  ok('...and the HUD says so as they turn', warned && warned.what === 'volley' && !warned.safe);
  const from = [];
  watch(g, 30, (h) => { if (h.boss.state === 'volley' && h.boss.from && from[from.length - 1] !== h.boss.from.part) from.push(h.boss.from.part); return NONE; });
  ok('...the three ports by turns', new Set(from).size === 3 && from.every((f, i) => i === 0 || f !== from[i - 1]) && from[0] !== first.part, from.join());
  // Led and not, in turn: against a mech going steadily along the car, every other shot is aimed ahead of it.
  g = held(); p = g.player; car = calm(g);
  put(g, { s: car.ports[0].s - 30, x: 60, y: car.ports[0].y + 8 });
  car.stateT = 0; car.next = 0; car.volleyFrom = 1;
  fired = [];
  watch(g, CFG.CAR_VOLLEY_AIM + CFG.CAR_VOLLEY * CFG.CAR_VOLLEY_EVERY + 0.1, { ...NONE, x: 1 }, (h) => { for (const sh of h.eShots) if (!fired.some((f) => f.sh === sh)) fired.push({ sh, at: { s: h.player.s, x: h.player.x, y: h.player.y } }); });
  const gun = pivotOf(car, car.ports[1]);
  const aims = fired.map((f) => { const ds = f.at.s - gun.s, dx = f.at.x - gun.x, dy = f.at.y - gun.y, d = Math.hypot(ds, dx, dy), v = Math.hypot(f.sh.vs, f.sh.vx, f.sh.vy); return Math.acos(clamp((ds * f.sh.vs + dx * f.sh.vx + dy * f.sh.vy) / d / v, -1, 1)); });
  ok('...shots alternately led and not', fired.length >= 4 && aims.every((a, i) => (i % 2 === 0 ? a < 0.02 : a > 0.05)), aims.map((a) => a.toFixed(3)).join(' '));
  const more = held({ threat: (5 - 1) * CFG.THREAT_PER_STAGE + 12 }).boss;
  ok('threat gives its weapons more hit points and its volleys more shots', more.parts.every((e, i) => e.maxHp > car.parts[i].maxHp) && Math.round(CFG.CAR_VOLLEY + CFG.CAR_VOLLEY_MORE * 12) > CFG.CAR_VOLLEY);

  // --- The salvo
  const salvoed = (input = NONE) => {
    const h = held(), c = calm(h);
    put(h, { s: c.ports[1].s, x: 60, y: H.roof + 6 });
    c.stateT = 0; c.next = 1;
    const hull0 = h.player.hull, aim = watch(h, DT), by = c.from, warn = carWarning(h);
    const flying = [];
    const ev = [...aim, ...watch(h, CFG.CAR_SALVO_AIM + 0.05, NONE, (k) => { for (const sh of k.eShots) if (sh.kind === 'missile' && !flying.some((f) => f.sh === sh)) flying.push({ sh, s: sh.s, x: sh.x, y: sh.y, home: sh.home }); })];
    const later = watch(h, 4, input);
    return { h, ev, later, by, warn, flying, lost: hull0 - h.player.hull };
  };
  const sat = salvoed();
  ok('a salvo: a rack\'s tubes warm, and its missiles go up out of it', sat.by && sat.by.type === 'rack' && of(sat.ev, 'rackaim').length === 1 && of(sat.ev, 'salvo').length === 1
    && sat.flying.length === CFG.CAR_SALVO && sat.flying.every((f) => f.home && Math.hypot(f.s - sat.by.s, f.x - sat.by.x) < 2 && f.y > H.roof + CFG.CAR_RACK_UP - 1));
  ok('...and the HUD says so as they warm', sat.warn && sat.warn.what === 'salvo');
  ok('...and come down on a mech that stays where it is', sat.lost >= 1, `lost ${sat.lost}`);
  const shook = salvoed((h) => ({ ...NONE, x: h.player.s < (q.s0 + q.s1) / 2 ? 1 : -1, dash: h.eShots.some((sh) => sh.home && Math.hypot(sh.s - h.player.s, sh.x - h.player.x, sh.y - h.player.y) < 14) && !h.player.dashHeld }));
  ok('...but a dash as they come in shakes them off', shook.lost === 0 && of(shook.later, 'dash').length >= 1, `lost ${shook.lost}`);
  const racksBy = [];
  { const h = held(), c = h.boss; put(h, { s: c.ports[1].s, x: q.x1 - 5, y: H.roof + 6 }); watch(h, 40, (k) => { if (k.boss.state === 'salvo' && racksBy[racksBy.length - 1] !== k.boss.from.part) racksBy.push(k.boss.from.part); k.player.hull = 1e9; return NONE; }); }
  ok('...the two racks by turns, with the volleys between', racksBy.length >= 2 && racksBy.every((f, i) => i === 0 || f !== racksBy[i - 1]), racksBy.join());

  // --- The rams
  // A mech put in front of one, this far out from the car's side, and what it
  // does while the ram works: the ram's states as they come, and the events.
  const rammed = (out, input = NONE, along = 0) => {
    const h = held(), c = calm(h, false), e = c.rams[0];
    Object.assign(c.rams[1], { state: 'wait', stateT: 1e9 });
    put(h, { s: e.s + along, x: CFG.CAR_HALF + out, y: e.y });
    const hull0 = h.player.hull, states = [e.state];
    let warn = null;
    const ev = watch(h, CFG.CAR_RAM_WARN + CFG.CAR_RAM_PUNCH + 0.4, input, (k) => { if (states[states.length - 1] !== e.state) states.push(e.state); if (e.state === 'mark' && !warn) warn = carWarning(k); });
    return { h, c, e, ev, states: states.join(), lost: hull0 - h.player.hull, warn };
  };
  const hit = rammed(14);
  ok('a ram: a mech in front of it, within its reach, and its plate is marked; then it punches out', hit.states.startsWith('shut,mark,punch,out') && of(hit.ev, 'rammark').length === 1 && of(hit.ev, 'ram').length === 1, hit.states);
  ok('...and the HUD says so', hit.warn && hit.warn.what === 'ram' && !hit.warn.safe);
  ok('...its head hits a mech still in front of it, and throws it back from the car past its reach', of(hit.ev, 'rammed').length === 1 && hit.lost === CFG.CAR_RAM_DAMAGE && hit.h.player.x > CFG.CAR_HALF + CFG.CAR_RAM_REACH + R, `lost ${hit.lost}, at ${hit.h.player.x.toFixed(1)}`);
  const missed = rammed(14, (k) => ({ ...NONE, x: k.boss.rams[0].state === 'shut' ? 0 : 1 }));
  ok('...but not one that gets out from in front of it once it is marked', missed.states.startsWith('shut,mark,punch,out') && of(missed.ev, 'rammed').length === 0 && missed.lost === 0, missed.states);
  const aside = rammed(14, NONE, CFG.CAR_RAM_LANE[0] + 2), beyond = rammed(CFG.CAR_RAM_REACH + R + 2);
  ok('...and it is not marked for one off to the side of it, or out of its reach', aside.states === 'shut' && beyond.states === 'shut', `${aside.states} | ${beyond.states}`);
  // Out, it can be cut; shots from further off than the blade reaches do little to it.
  const e1 = missed.e, h1 = missed.h;
  put(h1, { s: e1.s - CFG.CAR_RAM_HEAD - 3, x: e1.x, y: e1.y });
  ok('out, it can be hurt, and the HUD says it is the blade\'s moment', e1.state === 'out' && !e1.proof && carWarning(h1) && carWarning(h1).what === 'cut');
  ok('...but shots from further off do little to it', bite({ s: e1.s, x: e1.x + 40, y: e1.y }, e1) < 0.2 && bite({ s: e1.s, x: e1.x + 8, y: e1.y }, e1) === 1 && CFG.CAR_RAM_RANGE[0] >= CFG.BLADE_REACH[1]);
  const cut0 = e1.hp;
  h1.target = e1;
  const swung = watch(h1, 0.5, (k, i) => ({ ...NONE, blade: i < 2 }));
  ok('...and the blade cuts it', e1.hp < cut0 && of(swung, 'swing').length >= 1, `${cut0} → ${e1.hp}`);
  watch(h1, CFG.CAR_RAM_HANG + CFG.CAR_RAM_BACK);
  ok('then it draws back into its plate, and waits before it can be marked again', e1.state === 'wait' && e1.proof && e1.out === 0);

  // --- Any order, each weapon gone shortens the rests
  const rests = (gone) => {
    const h = held(), c = h.boss;
    for (const i of gone) c.parts[i].hp = 0;
    watch(h, 2 * DT);
    put(h, { s: c.at + CFG.CAR_LONG / 2, x: q.x1 - 5, y: H.roof + 10 });
    const made = new Set(), restT = [];
    let was = c.state;
    watch(h, 40, (k) => { k.player.hull = 1e9; if (k.boss.state !== 'rest' && k.boss.state !== 'intro') made.add(k.boss.state); if (k.boss.state === 'rest' && was !== 'rest') restT.push(k.boss.stateT); was = k.boss.state; return NONE; });
    const k = h.pace * (1 - CFG.CAR_QUICKER * gone.length);
    return { made: [...made].sort().join(), rests: restT.length, within: restT.every((t) => t >= CFG.CAR_REST[0] * k - EPS && t <= CFG.CAR_REST[1] * k + EPS) };
  };
  const whole = rests([]), noPorts = rests([1, 3, 5]), noRacks = rests([0, 6]), ramsOnly = rests([0, 1, 3, 5, 6]);
  ok('with all its weapons it makes both attacks, by turns', whole.made === 'salvo,volley', whole.made);
  ok('...and only those it has weapons left for', noPorts.made === 'salvo' && noRacks.made === 'volley' && ramsOnly.made === '', `${noPorts.made} | ${noRacks.made} | ${ramsOnly.made}`);
  ok('...resting less between them for each weapon gone', [whole, noPorts, noRacks].every((r) => r.rests >= 3 && r.within));

  // --- Beaten
  g = held(); p = g.player; car = g.boss;
  for (const e of car.parts.slice(0, 6)) e.hp = 0;
  watch(g, 3);
  ok('six weapons gone, the fight goes on', g.mode === 'held' && g.boss === car && g.target === car.parts[6]);
  const score0 = g.score, salvage0 = g.salvage, at0 = p.s;
  p.throttle = 1.4;
  car.parts[6].hp = 0;
  all = watch(g, 0.2);
  ok('it ends only with the last: its magazines go, and the level is no longer held', g.mode === 'path' && !g.boss && g.holds[0].state === 'won' && of(all, 'carblows').length === 1
    && of(all, 'bossdown').length === 1 && of(all, 'bossdown')[0].held && g.enemies.length === 0 && car.blown);
  ok('...it pays as a mid-boss, more than a gunship and less than a boss, and leaves a repair', g.score >= score0 + CFG.CAR_SCORE + CFG.CAR_PART_SCORE && g.salvage === salvage0 + CFG.SALVAGE.car + CFG.SALVAGE.tower
    && CFG.CAR_SCORE > CFG.GUNSHIP_SCORE && CFG.CAR_SCORE < CFG.BOSS_SCORE && of(all, 'drop').some((e) => e.kind === 'repair'));
  ok('...and its hull is left in the train', !g.obstacles.find((o) => o.hold === H.index && o.part === 'hull').broken);
  ok('...and the mech turns back along the path', p.face.s === 1 && p.face.x === 0, JSON.stringify(p.face));
  watch(g, 2.5);
  ok('...is drawn back into the tube, and gains again from where it is, with the throttle where it was left', p.s > at0 + 30 && p.throttle === 1.4 && g.mode === 'path' && !g.back
    && Math.abs(p.x) < train.tubeHW(p.s) && Math.abs(p.y) < train.tubeHH(p.s), `${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  const left = watch(g, 3);
  ok('...and does not come up on it again', of(left, 'hold').length === 0 && g.mode === 'path');

  // --- A run begun past it
  g = bout({ startS: q.s1 + 20 });
  all = watch(g, 2);
  ok('a run begun past it does not come back to it', g.holds[0].state === 'past' && g.mode === 'path' && of(all, 'hold').length === 0 && !g.boss);

  // --- Doing nothing does not get past it
  g = bout();
  watch(g, 90);
  ok('doing nothing, the level waits at the car for ever', g.mode === 'held' && g.boss && g.player.s < q.s1 && g.boss.parts.every((e) => e.hp === e.maxHp));

  // --- The pilots win it; hanging there shooting loses it
  const fly = (pl, opts = {}) => {
    const h = createSim(train, { startS: H.s - 60, noEnemies: true, ...opts });
    let t0 = 0;
    h.cut = 0;
    for (let i = 0; i < DTn(240) && h.state === 'play'; i++) {
      step(h, pl(h, i), DT);
      for (const e of h.events) { if (e.type === 'hold') t0 = h.t; if (e.type === 'bossdown' && e.held) h.fought = h.t - t0; }
      h.events.length = 0;
      if (h.fought) break;
    }
    return h;
  };
  const told = (hs) => hs.map((h) => `${h.fought ? 'won' : h.state} ${h.player.hull}/${h.player.maxHull} ${(h.fought || 0).toFixed(1)}s`).join(', ');
  const won = (h) => !!h.fought && h.state === 'play';
  const runs = [1, 2, 3, 4].map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the battle car down, with the rifle and the blade', runs.every(won), told(runs));
  ok('...in under a minute: it is the stage\'s mid-boss, easier than the engine', runs.every((h) => h.fought > 30 && h.fought < 60), told(runs));
  const strong = [1, 2].map((seed) => fly(pilot, { seed, threat: (5 - 1) * CFG.THREAT_PER_STAGE + 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  for (const reaction of [0.25, 0.4]) {
    const slowly = [1, 2].map((seed) => fly(slowPilot(reaction), { seed, threat: (5 - 1) * CFG.THREAT_PER_STAGE + 8 }));
    ok(`...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const idle = [1, 2].map((seed) => fly(() => ({ ...NONE, auto: true }), { seed }));
  ok('a mech that only hangs there and shoots is lost', idle.every((h) => h.state === 'dead'), told(idle));
  const one = fly(pilot, { seed: 9 }), again = fly(pilot, { seed: 9 });
  ok('...the same way every time', one.t === again.t && one.score === again.score && won(one));
  console.log(`the battle car against the test pilot: ${told(runs)};  at full threat: ${told(strong)}`);
}
