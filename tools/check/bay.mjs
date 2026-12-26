// bay.mjs — the check's rules for the hangar's bay (src/bay.js): wherever the
// camera is in its swing, and however far it stands aside for the card, it is
// in the open, and nothing is between it and the mech.

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { BAY, CRANE, GANTRY, SPINE, swing, SWING } from '../../src/bay.js';
import { MOODS } from '../../src/art/mood.js';
import { ok, root } from './kit.mjs';

const read = (f) => readFileSync(path.join(root, f), 'utf8');
const ROOM = 0.8;                    // the least there is between the camera and anything solid
// In the bay's own space: x to the mech's right, y up, z behind it.
const inside = ([x, y, z], [bx, by, bz, w, h, d], r) => Math.abs(x - bx) < w / 2 + r && Math.abs(y - by) < h / 2 + r && Math.abs(z - bz) < d / 2 + r;
// Whether a block is across the straight line from a to b.
function across(a, b, [bx, by, bz, w, h, d]) {
  let t0 = 0, t1 = 1;
  for (const [p, q, m, half] of [[a[0], b[0], bx, w / 2], [a[1], b[1], by, h / 2], [a[2], b[2], bz, d / 2]]) {
    const v = q - p;
    if (Math.abs(v) < 1e-9) { if (Math.abs(p - m) > half) return false; continue; }
    const u = (m - half - p) / v, w2 = (m + half - p) / v;
    t0 = Math.max(t0, Math.min(u, w2)); t1 = Math.min(t1, Math.max(u, w2));
  }
  return t0 <= t1;
}
// Where the camera is once it has moved aside, to its own right.
function eye(clock, aside) {
  const at = swing(clock, aside), c = [at.x, at.y, -at.s], d = Math.hypot(...c), f = c.map((v) => -v / d), flat = Math.hypot(f[0], f[2]);
  return [c[0] - f[2] / flat * aside, c[1], c[2] + f[0] / flat * aside];
}

// Its body, from head to feet: down the middle, and at each side.
const BODY = [[0, 1.9], [0, 1], [0, 0], [1.2, 1.2], [0.7, -1], [0.6, -2.8]];
const spine = GANTRY.filter((b) => b[2] - b[5] / 2 >= SPINE.face - 0.2);
let least = Infinity, wall = 0, hidden = '', cut = '', turn = [9, -9], reach = [];
for (const aside of [0, 1, 2, 3, 4, 5]) {
  const seen = [9, -9];
  for (let t = 0; t < 400; t += 0.25) {
    const e = eye(t, aside), at = `${t} s, ${aside} aside`, round = Math.atan2(e[0], -e[2]);
    seen[0] = Math.min(seen[0], round); seen[1] = Math.max(seen[1], round);
    wall = Math.max(wall, Math.abs(e[0]) + ROOM - BAY.KEPT, Math.abs(e[2]) + ROOM - BAY.LONG + 2, BAY.FLOOR + ROOM - e[1], e[1] + ROOM - CRANE.y);
    for (const b of GANTRY) { let r = 0; while (r < 4 && !inside(e, b, r)) r += 0.1; least = Math.min(least, r); }
    for (const [x, y] of BODY) for (const s of x ? [-1, 1] : [1]) {
      const p = [s * x, y, 0], mine = !x || Math.sign(e[0]) === s;
      if (spine.some((b) => across(p, e, b))) hidden = hidden || at;
      if (mine && GANTRY.some((b) => across(p, e, b))) cut = cut || at;
    }
  }
  turn = [Math.min(turn[0], seen[0]), Math.max(turn[1], seen[1])]; reach.push(seen);
}
ok('bay: the hangar\'s camera is never in the gantry, nor close to it', least >= ROOM, `${least.toFixed(1)} from it`);
ok('...nor in a wall, the floor, the crane, or what stands along the walls', wall <= 0, `${wall.toFixed(2)} into it`);
ok('...the gantry\'s spine is never between it and the mech', !hidden, hidden);
ok('...nor its arms before the side of the mech that it is on', !cut, cut);
ok('...and it goes as far round one side as the other, however far it stands aside', reach.every(([a, b]) => Math.abs(a + b) < 0.03 && b > 2), reach.map((r) => r.map((v) => v.toFixed(2)).join(' to ')).join('; '));
ok('bay: all of the gantry is behind the mech\'s back', GANTRY.every((b) => b[2] - b[5] / 2 >= 0.5 && b[2] - b[5] / 2 >= SPINE.back - 0.01), GANTRY.map((b) => (b[2] - b[5] / 2).toFixed(2)).join(' '));
ok('bay: the bay is long, and there is room in it for the swing', BAY.LONG > BAY.WIDE && BAY.KEPT < BAY.WIDE && SWING.out < BAY.KEPT);

// What draws it, and when.
const view = read('src/render.js'), art = read('src/art/bay.js');
ok('src/bay.js is kept free of three.js', !/^import /m.test(read('src/bay.js')) && !/\b(document|window)\./.test(read('src/bay.js')));
ok('bay: it has a mood of its own', !!MOODS.bay && view.includes("picture.place = 'bay'"));
ok('...it is shown for the hangar\'s picture only, and the stage\'s light is put back after it', view.indexOf('bay.light()') < view.indexOf('post.render(dt') && view.indexOf('if (hangar) bay.back()') > view.indexOf('post.render(dt') && (view.match(/bay\.light\(\)/g) || []).length === 1);
ok('...the picture cuts to it and from it', /hangar !== inBay\) \{[^}]*post\.cut\(\)/.test(view));
ok('...and it adds no lamp of three.js\'s, which would make every shader again', !/new THREE\.\w*Light\b/.test(art));
