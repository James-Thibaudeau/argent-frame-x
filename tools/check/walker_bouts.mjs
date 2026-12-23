// walker_bouts.mjs — the walker against the test pilots: that it can be beaten,
// how, over several seeds and threats, and what does not beat it.

import { CFG } from '../../src/config.js';
import { createSim, step } from '../../src/sim.js';
import { pilot, slowPilot } from '../../src/pilot.js';
import { payout } from '../../src/parts.js';
import { ok, clamp, DT, NONE } from './kit.mjs';
import { yard, A, STAND, of } from './plaza_kit.mjs';

{
  // --- The pilots bring it down: at no threat and at full, whatever the seed
  const fly = (pl, opts = {}) => { const h = createSim(yard, { startArena: true, ...opts }); h.seen = []; for (let i = 0; i < Math.round(200 / DT) && h.state === 'play'; i++) { step(h, pl(h, i), DT); for (const e of h.events) if (e.type === 'walkerdown') h.fell = h.t; else if (e.type === 'powerout' || e.type === 'jump' || e.type === 'thrown' || e.type === 'windup') h.seen.push(e); h.events.length = 0; } return h; };
  const told = (hs) => hs.map((h) => `${h.state} ${h.player.hull}/6 ${h.t.toFixed(1)}s`).join(', ');
  const seeds = [1, 2, 3, 4, 5], won = (h) => h.state === 'clear' && h.kills >= 3;       // two legs, and the core
  const runs = seeds.map((seed) => fly(pilot, { seed }));
  ok('the test pilot brings the walker down', runs.every(won), told(runs));
  ok('...and no two of those fights are the same', new Set(runs.map((h) => h.t)).size === runs.length);
  for (const level of [0, 6, 12]) for (const reaction of [0.25, 0.4]) {
    const slowly = seeds.slice(0, 4).map((seed) => fly(slowPilot(reaction), { seed, threat: level }));
    ok(`threat ${level}: ...and so does a person's reactions (${reaction} s)`, slowly.every(won), told(slowly));
  }
  const strong = seeds.map((seed) => fly(pilot, { seed, threat: 12 }));
  ok('...and at full threat', strong.every(won), told(strong));
  // That one lands on its back and cuts at the core. One that keeps its distance
  // and shoots wins too, and takes a good deal longer about it.
  const since = (hs) => hs.reduce((n, h) => n + h.t - h.fell, 0) / hs.length;
  ok('...on its back, over the legs that come across', runs.concat(strong).every((h) => of(h.seen, 'windup').filter((e) => e.attack === 'flail').length >= 2) && runs.concat(strong).reduce((n, h) => n + of(h.seen, 'thrown').length, 0) <= 8);
  for (const level of [0, 6, 12]) for (const reaction of [0.25, 0.4]) {
    const aloof = seeds.slice(0, 4).map((seed) => fly(slowPilot(reaction, true), { seed, threat: level }));
    ok(`threat ${level}: the core can be brought down from a distance (${reaction} s)`, aloof.every(won), told(aloof));
    if (level !== 6) ok('...more slowly than from its back', since(aloof) > 1.8 * since(level ? strong : runs), `${since(aloof).toFixed(0)} s against ${since(level ? strong : runs).toFixed(0)}`);
  }
  // There is no place to stand and shoot: not in the air, not on the paving, not under it.
  const lazy = { air: (h) => ({ ...NONE, auto: true }), paving: (h) => ({ ...NONE, auto: true, y: h.player.grounded ? 0 : -1 }),
    'under the hull': (h) => { const q = h.player, b = h.boss; if (!b) return NONE; const ds = b.s - q.s, dx = b.x - q.x, d = Math.max(1, Math.hypot(ds, dx)), k1 = Math.min(1, d / 10); return { ...NONE, auto: true, throttle: (ds * q.face.s + dx * q.face.x) / d * k1, x: (dx * q.face.s - ds * q.face.x) / d * k1, y: clamp((A.floorY + 12 - q.y) / 3, -1, 1) }; } };
  for (const [where, pl] of Object.entries(lazy)) { const hs = seeds.slice(0, 3).map((seed) => fly(pl, { seed })); ok(`a mech that only keeps its place (${where}) is lost`, hs.every((h) => h.state === 'dead'), told(hs)); }
  // Nor is staying far off a way through it: someone who keeps circling, one way
  // and then the other, is lost there, and who dashes from the missiles as well
  // gets nowhere. Nearer, the same flying does not take long.
  const roam = (far, dashes) => (h) => {
    const q = h.player, m = h.target || h.boss; if (!m) return NONE;
    return { ...NONE, auto: true, throttle: clamp((Math.hypot(m.s - q.s, m.x - q.x) - far) / 12, -1, 1), x: Math.floor(h.t / 1.2) % 2 ? -1 : 1, y: clamp((A.floorY + 28 - q.y) / 4, -1, 1), dash: dashes && q.dashCd <= 0 && h.eShots.some((sh) => sh.home && sh.flight < 0.25) };
  };
  for (const level of [0, 8]) {
    const hs = seeds.slice(0, 4).map((seed) => fly(roam(110, false), { seed, threat: level }));
    ok(`threat ${level}: a mech that stays far off and only weaves is lost before it is down`, hs.every((h) => h.state === 'dead' && h.boss.ai !== 'down'), told(hs));
    const long = (far) => seeds.slice(0, 4).map((seed) => { const h = createSim(yard, { startArena: true, seed, threat: level }); h.player.hull = h.player.maxHull = 1000; for (let i = 0; i < 400 / DT && !(h.boss && h.boss.core); i++) { step(h, roam(far, true)(h), DT); h.events.length = 0; } return { t: h.t, lost: 1000 - h.player.hull }; });
    const sum = (rs, k) => rs.reduce((n, q) => n + q[k], 0) / rs.length, far1 = long(110), near1 = long(60);
    ok(`threat ${level}: ...and one that dashes too is far longer about it, and loses more`, sum(far1, 't') > 2 * sum(near1, 't') && sum(far1, 'lost') > 1.5 * sum(near1, 'lost'), `${sum(far1, 't').toFixed(0)} s and ${sum(far1, 'lost').toFixed(1)} hull, against ${sum(near1, 't').toFixed(0)} s and ${sum(near1, 'lost').toFixed(1)}`);
  }
  // Nor when it is down, though the mech has all its hull again.
  const hold1 = (f, r, y) => (h) => { const q = h.player, w1 = h.boss, H = w1.hull, s = w1.s + H.hs * f - H.hx * r - q.s, x = w1.x + H.hx * f + H.hs * r - q.x, d = Math.max(5, Math.hypot(s, x)); return { ...NONE, auto: true, throttle: (s * q.face.s + x * q.face.x) / d, x: (x * q.face.s - s * q.face.x) / d, y: clamp((A.floorY + y - q.y) / 2, -1, 1) }; };
  const idle = { 'hanging in the air': () => ({ ...NONE, auto: true }), 'on the paving beside it': hold1(0, 40, STAND), 'against its flank': hold1(0, 12, STAND), 'in front of it': hold1(60, 0, 34), 'right above it': hold1(0, 0, 40), 'at the end of its back': hold1(-11, 0, 12), 'at a corner of its back': hold1(9, 5, 12) };
  for (const [where, pl] of Object.entries(idle)) {
    const hs = seeds.slice(0, 3).map((seed) => { const first = slowPilot(0.25); let full = false; return fly((h) => { if (!h.boss || !h.boss.core) return first(h); if (!full) { full = true; h.player.hull = h.player.maxHull; } return pl(h); }, { seed }); });
    ok(`...nor is there one once it is down (${where})`, hs.every((h) => h.state === 'dead'), told(hs));
  }
  // Caught by every pulse, by taking no notice of it: on foot for five seconds
  // each time, and it is still won. One that runs in at the leg as well, and
  // cuts, wins it sooner.
  const heedless = (pl) => (h) => { const q = h.pulse; h.pulse = null; const i = pl(h); h.pulse = q; return i; };
  const brawler = (pl) => (h) => {
    const i = heedless(pl)(h), q = h.player, m = h.target;
    if (q.power || !m) return i;
    const marked = h.boss.legs.some((e) => !e.gone && e.swing >= 0 && Math.hypot(q.s - e.to.s, q.x - e.to.x) < CFG.WALKER_STAMP + 3);
    i.autoBlade = true;
    if (!marked && !i.dash) { i.throttle = clamp((Math.hypot(m.s - q.s, m.x - q.x) - 9) / 3, -1, 1); i.x = 0; }
    return i;
  };
  for (const level of [0, 8]) {
    const caught = seeds.map((seed) => fly(heedless(slowPilot(0.3)), { seed, threat: level })), close = seeds.map((seed) => fly(brawler(slowPilot(0.3)), { seed, threat: level }));
    const outs = (hs) => hs.reduce((n, h) => n + of(h.seen, 'powerout').length, 0);
    ok(`threat ${level}: caught by the pulse again and again, it is survived on foot`, caught.every(won) && outs(caught) >= 6, `${outs(caught)} times: ${told(caught)}`);
    ok(`threat ${level}: ...and beside a leg, with the blade`, close.every(won) && outs(close) >= 6 && of(close.flatMap((h) => h.seen), 'jump').length > 3, `${outs(close)} times: ${told(close)}`);
    const mean = (hs) => hs.reduce((n, h) => n + h.fell, 0) / hs.length;
    ok(`threat ${level}: ...which brings it down sooner than running about`, mean(close) < mean(caught), `${mean(close).toFixed(1)} against ${mean(caught).toFixed(1)}`);
  }
  const one = fly(pilot, { seed: 9, threat: 8 }), two = fly(pilot, { seed: 9, threat: 8 });
  ok('...the same way every time', one.t === two.t && one.score === two.score && one.state === 'clear');
  const beaten = payout(one);
  ok('(what it would pay counts the legs, and the core)', one.salvage === (one.kills - 1) * CFG.SALVAGE.leg + CFG.SALVAGE.core && beaten.clear);
  console.log(`the walker against the test pilot: ${told(runs)};  at threat 12: ${told(strong)}`);
}
