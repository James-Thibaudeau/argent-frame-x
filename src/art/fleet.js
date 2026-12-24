// fleet.js — the warships of both sides in stage 4 (space.js): what stands off
// along the way, and the two lines of battle at the crossfire. Built of
// armour.js, whose windows are always the size a person needs, so that a ship
// says by itself how big it is.
//
// Ours are long and slim: a raked prow, decks stepping up to a tower well aft,
// engines out on pylons, and a cold blue fire. Theirs are blunt: a hammer of a
// head with a red light between its jaws, a neck, fins over and under the
// stern, and a red fire. Each is one skin over ribs with its decks, tower,
// guns and engines on it. The ones that stand off are straight, and drawn with
// less the further they stand; a ship of the line follows the way round its
// bend, because its guns must stand at one distance from it all along.
//
// Every engine has a plume: one mesh for all of them, each a strip turned to
// the eye along its axis, with a core that stays sharp. What is far apart
// along the way is in a mesh of its own, so what is out of sight is not drawn;
// none of it casts a shadow, standing too far off for one to land on anything.
// `yard` hands the same paints, turrets, engine bells and plumes to what is
// built like these ships elsewhere: the flagship and the cruiser.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';
import { Armour, armourMaterial, PLATE, PORTS, BARE, LAMP, WORKS, JET } from './armour.js';

const lerp = (a, b, k) => a + (b - a) * k;
const rect = (w, y0, y1, x = 0) => [[x - w, y0], [x + w, y0], [x - w, y1], [x + w, y1]];

// Half of each hull's section, from its keel to its deck, in half-widths and
// half-heights; and its ribs: how far along, how wide, how deep, how high.
const SIDES = {
  ours: {
    col: [0.13, 0.148, 0.185], dark: [0.055, 0.062, 0.08], trim: [0.3, 0.33, 0.38], steel: [0.26, 0.27, 0.3], lit: [0.3, 0.8, 1], burn: [0.16, 0.5, 1], hot: 1.7,
    form: [[0, -1], [0.38, -1], [0.82, -0.5], [1, -0.12], [1, 0.3], [0.8, 0.62], [0.58, 0.66], [0, 0.66]],
    ribs: [[0, 0.62, 0.7, 0.86], [0.05, 0.86, 0.9, 1], [0.2, 1, 1, 1], [0.55, 1, 1, 1], [0.74, 0.8, 0.86, 0.95], [0.9, 0.42, 0.56, 0.8], [1, 0.04, 0.1, 0.5]], rake: 0.6,
  },
  theirs: {
    col: [0.125, 0.088, 0.085], dark: [0.055, 0.04, 0.04], trim: [0.105, 0.02, 0.017], steel: [0.2, 0.18, 0.18], lit: [1, 0.16, 0.08], burn: [1, 0.27, 0.08], hot: 1.7,
    form: [[0, -0.9], [0.5, -0.9], [0.9, -0.62], [1, -0.2], [1, 0.12], [0.74, 0.5], [0.5, 0.7], [0, 0.7]],
    ribs: [[0, 0.8, 0.85, 0.9], [0.05, 1, 1, 1], [0.24, 1, 1, 1], [0.36, 0.66, 0.74, 0.82], [0.54, 0.66, 0.74, 0.82], [0.64, 1.08, 1.1, 1.04], [0.84, 1.12, 1.1, 1], [0.9, 0.94, 0.9, 0.84]], rake: 0,
  },
};
// A ship of the line's section: its guns look out of a long gallery let into its side.
const HEAVY = [[0, -1], [0.5, -1], [0.86, -0.72], [1, -0.38], [1, -0.16], [0.82, -0.13], [0.82, 0.1], [1, 0.13], [1, 0.5], [0.84, 0.74], [0.62, 0.78], [0, 0.78]];

export function buildFleet({ placeAt, P }) {
  let seed = 7219;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const group = new THREE.Group(), mat = armourMaterial(), heaps = new Map(), plumes = [], V = new THREE.Vector3();
  const heap = (s, x) => { const k = Math.floor(s / 450) + (x < 0 ? 'a' : 'b'); if (!heaps.has(k)) heaps.set(k, new Armour(null)); return heaps.get(k); };

  // What every face of one ship has in common, and its own number, so that no two are plated alike.
  const paints = (T, cell) => {
    const n = Math.floor(rnd() * 200), look = (col, style = PLATE, power = 0, c = cell) => ({ col, style, seed: n, cell: c, power });
    return {
      hull: look(T.col), low: look(T.col.map((v) => v * 0.72)), deck: look(T.col.map((v) => v * 0.8), PLATE, 0, cell * 0.8), ports: look(T.col.map((v) => v * 0.9), PORTS, 1.5), trim: look(T.trim), dark: look(T.dark, PLATE, 0, cell * 0.6),
      works: look(T.dark, WORKS, 1.6), steel: look(T.steel.map((v) => v * 0.7), BARE), gun: look(T.steel.map((v) => v * 0.55), PLATE, 0, 0.12), lamp: look(T.lit, LAMP, 1.8), soft: look(T.lit, LAMP, 0.9), bridge: look([1, 0.8, 0.5], LAMP, 1.5), jet: look(T.burn, JET, T.hot),
    };
  };
  // A turret z across on a deck at y, its barrels along the ship: dir says which way, up whether it hangs under.
  const turret = (H, C, s, x, y, z, dir = 1, up = 1) => {
    const Y = (k) => y + up * k * z, S = (k) => s + dir * k * z, none = up > 0 ? { under: null } : { top: null };
    const q = (w, a, b) => (up > 0 ? rect(w * z, Y(a), Y(b), x) : rect(w * z, Y(b), Y(a), x));
    H.solid(S(-0.5), q(0.5, -0.2, 0.24), S(0.5), q(0.5, -0.2, 0.24), C.dark, none);
    H.solid(S(-0.66), q(0.5, 0.24, 0.78), S(0.62), q(0.4, 0.24, 0.6), C.gun, none);
    for (const k of [-0.2, 0.2]) H.solid(S(0.55), q(0.07, 0.36, 0.5).map((p) => [p[0] + k * z, p[1]]), S(1.9), q(0.05, 0.38, 0.48).map((p) => [p[0] + k * z, p[1]]), C.steel, { back: null });
  };
  // An engine's bell looking back from s (dir: which way back is), its fire, and its plume, r across.
  const cone = (H, C, s, x, y, r, dir, n) => {
    const S = (k) => s + dir * k * r;
    H.rings(x, y, [[S(-0.9), r * 0.72], [S(-0.4), r * 0.92], [S(1.1), r]], C.steel, n);
    H.rings(x, y, [[S(1.1), r], [S(0), r * 0.6]], C.dark, n, true);
  };
  const fire = (H, C, s, x, y, r, dir, long, team, list = plumes) => {
    const S = (k) => s + dir * k * r;
    const f = r * 0.62; H.quad([s, x - f, y - f], [s, x + f, y - f], [s, x + f, y + f], [s, x - f, y + f], C.jet, [S(-1), x, y], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    list.push({ from: H.at(S(0.5), x, y), to: H.at(S(0.5) + dir * long, x, y), r: r * 0.74, col: SIDES[team].burn, beat: rnd() });
  };
  const bell = (H, C, s, x, y, r, dir, long, n, team, list) => { cone(H, C, s, x, y, r, dir, n); fire(H, C, s, x, y, r, dir, long, team, list); };

  // A ship that stands off: from s0, len long, its middle at (x, y), w and h its
  // half-width and half-height. turn: its prow is at s0, coming the other way.
  // detail: 2 near, 1 further off, 0 a long way off.
  const ship = (s0, len, x, y, w, h, team, { turn = false, detail = 2 } = {}) => {
    const T = SIDES[team], H = heap(s0 + len / 2, x), F = placeAt(s0 + len / 2, x, y, new THREE.Matrix4()).clone(), way = turn ? -1 : 1;
    H.at = (s, px, py) => { V.set(px * way, py, -way * (s - len / 2)).applyMatrix4(F); return [V.x, V.y, V.z]; };
    const C = paints(T, Math.min(1, 0.35 + len / 400)), bells = detail ? 10 : 7;
    const at = (t) => { let i = 0; while (i < T.ribs.length - 2 && T.ribs[i + 1][0] < t) i++; const a = T.ribs[i], b = T.ribs[i + 1], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))); return { w: lerp(a[1], b[1], k) * w, lo: lerp(a[2], b[2], k) * h, hi: lerp(a[3], b[3], k) * h }; };
    const crown = T.form[T.form.length - 1][1], keel = -T.form[0][1], deck = (t) => at(t).hi * crown, belly = (t) => -at(t).lo * keel;
    const ribs = T.ribs.map(([t, rw, lo, hi]) => T.form.map(([px, py]) => [t * len + T.rake * py * h * t * t, px * rw * w, py * h * (py < 0 ? lo : hi)]));
    const band = Math.floor(rnd() * 2);
    H.loft(ribs, (k, i) => (k === 0 || k === 1 ? C.low : k === 2 ? (i > 0 && i < 4 ? C.ports : C.hull) : k === 3 ? (i === 2 + band ? C.trim : i > 0 && i < 5 ? C.ports : C.hull) : k === 6 ? C.deck : C.hull), { caps: [C.works, C.works] });

    // Its decks, stepping up to the bridge; lamps along the edge of the first.
    const tier = (t0, t1, tw, y0, y1, look, lean = 0.5) => H.solid(t0 * len, rect(tw * w, y0, y1), t1 * len, rect(tw * w, y0, y1), look, { top: C.deck, under: null }, [0, -lean * (y1 - y0)]);
    const D = deck(0.3) - 0.04 * h;
    if (team === 'ours') {
      tier(0.12, 0.52, 0.56, D, D + 0.34 * h, C.ports, 1.2);
      tier(0.15, 0.4, 0.4, D + 0.34 * h, D + 0.86 * h, C.ports, 0.7);
      tier(0.17, 0.32, 0.26, D + 0.86 * h, D + 1.5 * h, C.hull, 0.5);
      H.block(0.24 * len, 0.318 * len, -0.42 * w, 0.42 * w, D + 1.5 * h, D + 1.72 * h, C.trim);
      H.block(0.318 * len, 0.3185 * len + 0.2, -0.4 * w, 0.4 * w, D + 1.56 * h, D + 1.66 * h, C.bridge, { back: null });
      if (detail) {
        H.solid(0.2 * len, rect(0.05 * w, D + 1.7 * h, D + 2.7 * h), 0.24 * len, rect(0.05 * w, D + 1.7 * h, D + 2.7 * h), C.steel, { under: null }, [-0.1 * h, -0.6 * h]);
        H.block(0.196 * len, 0.216 * len, -0.3 * w, 0.3 * w, D + 2.2 * h, D + 2.28 * h, C.steel);
        H.solid(0.17 * len, rect(0.07 * w, D + 0.86 * h, D + 1.3 * h), 0.05 * len, rect(0.07 * w, D, D + 0.5 * h), C.hull, { under: null });
      }
      // Its engines: two in the hull, and one out on a pylon either side.
      const r = 0.3 * h, R = 0.36 * h, nx = 1.34 * w, ny = -0.06 * h;
      for (const k of [-1, 1]) {
        bell(H, C, -0.35 * r, k * 0.34 * w, -0.05 * h, r, -1, len * 0.3, bells, team);
        H.rings(k * nx, ny, [[0.02 * len, R * 0.86], [0.06 * len, R], [0.24 * len, R], [0.36 * len, R * 0.3]], C.hull, detail ? 8 : 6);
        H.solid(0.07 * len, [[k * 0.8 * w, ny - 0.1 * h], [k * nx, ny - 0.1 * h], [k * 0.8 * w, ny + 0.1 * h], [k * nx, ny + 0.1 * h]], 0.24 * len, [[k * 0.8 * w, ny - 0.04 * h], [k * nx, ny - 0.04 * h], [k * 0.8 * w, ny + 0.04 * h], [k * nx, ny + 0.04 * h]], C.trim);
        bell(H, C, 0.012 * len, k * nx, ny, R * 0.92, -1, len * 0.42, bells, team);
      }
      if (detail) for (const k of [-1, 1]) H.block(0.24 * len, 0.7 * len, k * 1.005 * w - 0.06, k * 1.005 * w + 0.06, 0.2 * h, 0.2 * h + 0.5, C.soft);
    } else {
      tier(0.2, 0.62, 0.6, D - 0.1 * h, D + 0.26 * h, C.ports, -0.6);
      tier(0.3, 0.5, 0.44, D + 0.26 * h, D + 0.72 * h, C.ports, 0.4);
      tier(0.34, 0.46, 0.5, D + 0.72 * h, D + 0.96 * h, C.hull, 0.8);
      H.block(0.455 * len, 0.456 * len + 0.2, -0.4 * w, 0.4 * w, D + 0.78 * h, D + 0.84 * h, C.lamp, { back: null });
      // Its fins, and the wings low on the stern.
      H.solid(0.02 * len, rect(0.05 * w, D - 0.2 * h, D + 1.9 * h), 0.3 * len, rect(0.05 * w, D - 0.2 * h, D + 1.9 * h), C.hull, { under: null }, [-0.03 * len, -0.18 * len]);
      H.solid(0.04 * len, rect(0.05 * w, -1.9 * h, -0.8 * h), 0.26 * len, rect(0.05 * w, -1.9 * h, -0.8 * h), C.low, { top: null }, [0.06 * len, 0.12 * len]);
      for (const k of [-1, 1]) {
        const A = (a, t) => [[k * 0.8 * w, -0.1 * h - t], [k * a * w, -0.36 * h - t * 0.4], [k * 0.8 * w, -0.1 * h + t], [k * a * w, -0.36 * h + t * 0.4]];
        H.solid(0.02 * len, A(1.7, 0.09 * h), 0.2 * len, A(1.2, 0.09 * h), C.trim);
        // The jaws at its head.
        const J = (a, b, c, d) => [[k * a * w, c * h], [k * b * w, c * h], [k * a * w, d * h], [k * b * w, d * h]];
        H.solid(0.88 * len, J(0.42, 0.98, -0.72, 0.52), 1 * len, J(0.6, 0.86, -0.34, 0.16), C.hull);
        bell(H, C, -0.1 * h, k * 0.46 * w, -0.04 * h, 0.34 * h, -1, len * 0.34, bells, team);
      }
      bell(H, C, -0.1 * h, 0, 0.06 * h, 0.26 * h, -1, len * 0.28, bells, team);
      for (const k of [-1, 0, 1]) H.block(0.896 * len, 0.903 * len, (k * 0.24 - 0.07) * w, (k * 0.24 + 0.07) * w, -0.3 * h, 0.16 * h, C.lamp, { back: null });
    }
    if (detail) {                                             // its guns, on the deck before the tower and under its keel
      const z = Math.max(2.4, 0.3 * h), T0 = team === 'ours' ? [0.6, 0.68, 0.76] : [0.68, 0.77];
      T0.forEach((t, i) => turret(H, C, t * len, 0, deck(t) + (T0.length - 1 - i) * 0.12 * h - 0.05 * z, z * (1 - i * 0.06)));
      if (detail > 1) {
        for (const t of [0.45, 0.62]) turret(H, C, t * len, 0, belly(t) + 0.05 * z, z * 0.8, 1, -1);
        for (const k of [-1, 1]) for (let t = 0.2; t < 0.7; t += 0.09) if (rnd() < 0.75) { const q = at(t), b = 0.4 + rnd() * 0.5; H.block(t * len, t * len + z * b * 2, k * q.w * 0.66 - z * 0.2, k * q.w * 0.66 + z * 0.2, q.hi * crown - z * 0.3, q.hi * crown + z * b * 0.5, rnd() < 0.5 ? C.gun : C.dark, { under: null }); }
      }
    }
    return { s: s0 + len / 2, x, y, len, w, h, team };
  };

  // A ship of the line: full width all the way from s0 to s1, following the
  // way, its prow `prow` long past s1 (past s0, if it is turned). side: which side of
  // the way it is on, for what is only seen from there.
  const liner = (s0, s1, x, y, w, h, team, prow, turn, side) => {
    const T = SIDES[team], H = new Armour(), C = paints(T, 1.15), len = s1 - s0, way = turn ? -1 : 1, foot = turn ? s1 : s0, inner = -side;
    heaps.set('line' + s0 + side, H);
    H.at = (s, px, py) => P(foot + way * s, x + px, y + py);
    // Its stern steps in a little; the body is ribbed often enough to follow the bend, with bays between some of them.
    const steps = Math.max(4, Math.round(len / 34)), list = [[0, 0.86, 0.84, 0.9], [10, 1, 1, 1]];
    for (let i = 1; i < steps; i++) list.push([10 + ((len - 10) * i) / steps, 1, 1, 1]);
    list.push([len, 1, 1, 1]);
    const body = list.length - 1;
    list.push(...(team === 'ours' ? [[len + prow * 0.4, 0.84, 0.9, 0.98], [len + prow * 0.75, 0.52, 0.64, 0.86], [len + prow, 0.06, 0.14, 0.56]] : [[len + prow * 0.2, 1.06, 1.04, 1], [len + prow * 0.6, 1.02, 1, 0.94], [len + prow * 0.68, 0.84, 0.8, 0.8]]));
    const ribs = list.map(([s, rw, lo, hi]) => HEAVY.map(([px, py]) => [s + (team === 'ours' && s > len ? 0.5 * py * h * ((s - len) / prow) : 0), px * rw * w, py * h * (py < 0 ? lo : hi)]));
    const bays = new Set(); for (let i = 2; i < body - 1; i++) if (rnd() < 0.26 && !bays.has(i - 1)) bays.add(i);
    const stripe = 1 + Math.floor(rnd() * 3);
    H.loft(ribs, (k, i) => {
      if (k <= 1) return C.low;
      if (k >= 4 && k <= 6) return i > 0 && i < body ? (k === 5 ? (bays.has(i) ? null : C.works) : C.dark) : C.hull;
      if (k === 2 || k === 7) return i > 0 && i < body ? C.ports : C.hull;
      if (k === 8) return i === stripe || i === body - 2 ? C.trim : i < body ? C.ports : C.hull;
      return k === 10 ? C.deck : C.hull;
    }, { caps: [C.works, C.works] });
    for (const i of bays) {                                   // a bay: a lit hall behind the gallery, seen from the way
      const a = ribs[i][5], b = ribs[i + 1][5], y0 = a[2], y1 = ribs[i][6][2], X = inner * 0.82 * w, Z = inner * 0.42 * w, m = [(a[0] + b[0]) / 2, (X + Z) / 2, (y0 + y1) / 2], out = (p) => [2 * p[0] - m[0], 2 * p[1] - m[1], 2 * p[2] - m[2]];
      const put = (p, q, r, t, l) => { const c = [0, 1, 2].map((k) => (p[k] + r[k]) / 2); H.quad(p, q, r, t, l, out(c)); };
      put([a[0], Z, y0], [b[0], Z, y0], [b[0], Z, y1], [a[0], Z, y1], C.works);
      put([a[0], X, y0], [b[0], X, y0], [b[0], Z, y0], [a[0], Z, y0], C.deck); put([a[0], X, y1], [b[0], X, y1], [b[0], Z, y1], [a[0], Z, y1], C.dark);
      put([a[0], X, y0], [a[0], Z, y0], [a[0], Z, y1], [a[0], X, y1], C.works); put([b[0], X, y0], [b[0], Z, y0], [b[0], Z, y1], [b[0], X, y1], C.works);
      H.block(a[0] + 2, b[0] - 2, inner * 0.64 * w - 0.7, inner * 0.64 * w + 0.7, y1 - 0.8, y1 - 0.3, C.bridge);
      const o = -inner * 0.82 * w; H.quad([a[0], o, y0], [b[0], o, y0], [b[0], o, y1], [a[0], o, y1], C.works, [m[0], 0, m[2]]);
    }
    // Decks up from the hull's, each shorter than the one under it, in lengths that follow the bend.
    const run = (s, e, x0, x1, y0, y1, look, looks) => { const n = Math.max(1, Math.round((e - s) / 60)); for (let i = 0; i < n; i++) H.block(lerp(s, e, i / n), lerp(s, e, (i + 1) / n), x0, x1, y0, y1, look, { ...looks, under: null, ...(i ? { back: null } : {}), ...(i < n - 1 ? { front: null } : {}) }); };
    const D = 0.76 * h, t0 = len * (team === 'ours' ? 0.16 : 0.3), t1 = len * (team === 'ours' ? 0.56 : 0.66);
    run(t0, t1, -0.56 * w, 0.56 * w, D, D + 12, C.ports, { top: C.deck });
    run(lerp(t0, t1, 0.1), lerp(t0, t1, 0.72), -0.42 * w, 0.42 * w, D + 12, D + 27, C.ports, { top: C.deck });
    if (team === 'ours') {
      const a = lerp(t0, t1, 0.18), b = a + 52;
      H.solid(a, rect(0.3 * w, D + 27, D + 50), b, rect(0.3 * w, D + 27, D + 50), C.ports, { under: null, top: C.deck }, [0, -14]);
      H.block(a + 6, b - 11, -0.5 * w, 0.5 * w, D + 50, D + 57, C.trim); H.block(b - 11, b - 10.6, -0.48 * w, 0.48 * w, D + 52, D + 55, C.bridge, { back: null });
      H.block(a + 6, b - 11, inner * 0.5 * w - 0.2, inner * 0.5 * w + 0.2, D + 52, D + 54, C.bridge);
      H.solid(a + 12, rect(1.4, D + 57, D + 96), a + 24, rect(1.4, D + 57, D + 96), C.steel, { under: null }, [0, -8]); H.block(a + 11, a + 18, -11, 11, D + 78, D + 80, C.steel); H.block(a + 11, a + 17, -7, 7, D + 88, D + 89.4, C.steel);
    } else {
      const a = lerp(t0, t1, 0.24), b = a + 60;
      H.solid(a, rect(0.42 * w, D + 27, D + 48), b, rect(0.34 * w, D + 27, D + 48), C.hull, { under: null, top: C.deck }, [-10, 8]);
      H.block(b - 1, b + 0.6, -0.3 * w, 0.3 * w, D + 34, D + 36.4, C.lamp, { back: null }); H.block(a + 6, b - 10, inner * 0.4 * w - 0.4, inner * 0.4 * w + 0.4, D + 36, D + 37.6, C.lamp);
      for (const k of [-1, 1]) H.solid(a - 24, rect(1.6, D, D + 92, k * 0.36 * w), a + 34, rect(1.6, D, D + 92, k * 0.36 * w), C.hull, { under: null }, [-26, -50]);
    }
    // Turrets down its deck, fore and aft of the tower.
    for (let s = t1 + 26; s < len + prow * 0.2; s += 44) turret(H, C, s, 0, D, 15, 1);
    for (let s = t0 - 22; s > 16; s -= 40) turret(H, C, s, 0, D, 13, -1);
    for (let s = t0 + 10; s < t1 - 10; s += 24) turret(H, C, s, inner * 0.72 * w, D - 1, 6, 1);
    for (let s = 40; s < len - 20; s += 70 + rnd() * 40) turret(H, C, s, inner * 0.3 * w, -h + 0.5, 11, 1, -1);
    if (team === 'theirs') for (const k of [-1, 1]) {
      const J = (a, b, c, d) => [[k * a * w, c * h], [k * b * w, c * h], [k * a * w, d * h], [k * b * w, d * h]];
      H.solid(len + prow * 0.66, J(0.4, 0.9, -0.66, 0.6), len + prow, J(0.56, 0.8, -0.3, 0.2), C.hull);
    }
    if (team === 'theirs') for (let k = -2; k < 3; k++) H.block(len + prow * 0.68, len + prow * 0.7, (k * 0.13 - 0.035) * w, (k * 0.13 + 0.035) * w, -0.28 * h, 0.16 * h, C.lamp, { back: null });
    // Its engines: two rows of three, and lamps along the edge of its side.
    for (const k of [-1, 0, 1]) for (const [v, r] of [[-0.42, 0.25], [0.24, 0.2]]) bell(H, C, -2, k * 0.52 * w, v * h, r * h, -1, 60 + rnd() * 16, 12, team);
    const n = Math.round(len / 60); for (let i = 0; i < n; i++) H.block(lerp(16, len, i / n), lerp(16, len, (i + 1) / n), inner * w - 0.12, inner * w + 0.12, 0.3 * h, 0.3 * h + 0.5, C.soft, { back: null, front: null });
    return { s: (s0 + s1) / 2, x, y, len, w, h, team };
  };

  const u = { uTime: { value: 0 }, uPicture: FRAME.gSize };
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `
      attribute vec3 aTo, aCol; attribute vec4 aAt; varying vec2 vAt; flat varying vec4 vHas; flat varying vec3 vCol; uniform vec4 uPicture;
      void main() {
        vec3 a = (modelViewMatrix * vec4(position, 1.0)).xyz, b = (modelViewMatrix * vec4(aTo, 1.0)).xyz, o = aAt.y < 0.5 ? a : b, v = normalize(a);
        vec3 ax = normalize(b - a), e = ax - v * dot(ax, v); float l = length(e); e = l > 0.02 ? e / l : normalize(cross(v, vec3(0.0, 1.0, 0.0)) + vec3(1e-4));
        // Never thinner than a line the picture can hold; what it is widened by, it is dimmed by.
        float least = 1.3 * 2.0 * uPicture.y / projectionMatrix[1][1] * max(1.0, -o.z), r = max(aAt.z, least), full = length(b - a) * l / r;
        gl_Position = projectionMatrix * vec4(o + e * (aAt.y * 2.0 - 1.0) * r + normalize(cross(e, v)) * aAt.x * r, 1.0);
        vAt = vec2(aAt.x, aAt.y < 0.5 ? -1.0 : full + 1.0); vHas = vec4(full, aAt.w, aAt.z / r, exp(a.z / 2600.0)); vCol = aCol;
      }`,
    fragmentShader: `
      varying vec2 vAt; flat varying vec4 vHas; flat varying vec3 vCol; uniform float uTime;
      void main() {
        float k = clamp(vAt.y, 0.0, vHas.x), t = k / max(vHas.x, 1.5), beat = 0.92 + 0.08 * sin(uTime * 31.0 + vHas.y * 40.0) * sin(uTime * 47.0 + vHas.y * 9.0);
        float d = length(vec2(vAt.x, vAt.y - k)) / mix(1.0, 0.5, t);
        float body = exp(-3.4 * d * d) * pow(1.0 - t, 1.8), core = exp(-26.0 * d * d) * pow(1.0 - t, 1.1);
        core *= 1.0 + 0.5 * cos(k * 3.6 - uTime * 5.0) * (1.0 - t) * smoothstep(0.0, 0.8, k);   // the knots in it
        gl_FragColor = vec4((vCol * body * 0.75 + mix(vCol, vec3(1.0), 0.6) * core * 2.4) * beat * vHas.z * vHas.w * (1.0 - smoothstep(0.85, 1.0, length(vec2(vAt.x, vAt.y - k)))), 1.0);
      }`,
  });

  // One mesh of the plumes in a list: a flagship's is its own, to go out when it does.
  const flames = (list) => {
    const g = new THREE.BufferGeometry(), pos = [], to = [], col = [], at = [], ix = [];
    for (const p of list) {
      const n = pos.length / 3;
      for (const [cx, cy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(...p.from); to.push(...p.to); col.push(...p.col); at.push(cx, cy, p.r, p.beat); }
      ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTo', new THREE.Float32BufferAttribute(to, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(ix);
    const m = new THREE.Mesh(g, plumeMat); m.frustumCulled = false; m.name = 'plumes'; m.renderOrder = 1;
    return m;
  };
  // For what is not one of these ships but is built like them, in a heap (H) of its own, the plume of its engine going in `list`.
  const yard = {
    paints: (team, cell) => paints(SIDES[team], cell), turret,
    cone: (H, C, s, x, y, r) => cone(H, C, s, x, y, r, -1, 14),
    fire: (H, C, s, x, y, r, long, team, list) => fire(H, C, s, x, y, r, -1, long, team, list),
  };

  // Everything there is, made into meshes; nothing is added after.
  const finish = () => {
    for (const H of heaps.values()) if (H.faces) { const m = H.mesh(mat); m.name = 'fleet'; group.add(m); }
    group.add(flames(plumes));
    return group;
  };
  return { ship, liner, yard, flames, finish, frame: (t) => { u.uTime.value = t % 1000; } };
}
