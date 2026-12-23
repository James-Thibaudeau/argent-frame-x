// models.mjs — the check's rules for what the enemy's small machines are drawn
// as, and for the two frames' models.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { MECH_PARTS } from '../../src/art/mech_model.js';
import { RIVAL_PARTS } from '../../src/art/rival_model.js';
import { makeStage, PATHS, STAGE_COUNT, STAGE_LAST, FOE_LOOKS } from '../../src/stage.js';
import { createSim, spawn } from '../../src/sim.js';
import { ok, root } from './kit.mjs';

// --- What the enemy's small machines are drawn as ------------------------------
{
  const kinds = Object.keys(FOE_LOOKS), all = Object.values(FOE_LOOKS).flat();
  const have = new Set(readdirSync(path.join(root, 'assets/models')));
  const art = readFileSync(path.join(root, 'src/art/foes.js'), 'utf8'), written = readFileSync(path.join(root, 'tools/foes_model.mjs'), 'utf8');
  ok('flyers, gunships, turrets and mines each have more than one look, and no look is of two kinds', kinds.join() === 'flyer,gunship,turret,mine' && kinds.every((k) => FOE_LOOKS[k].length >= 3) && new Set(all).size === all.length);
  ok('every look has a model, written by tools/foes_model.mjs, and a size to be drawn at; a turret has its post',
    all.every((l) => have.has(`foe_${l}.glb`) && written.includes(`part('${l}', [`) && new RegExp(`\\b${l}: \\{ size: [0-9.]+ \\}`).test(art)) && have.has('foe_post.glb'),
    all.filter((l) => !have.has(`foe_${l}.glb`)).join());
  // Every stage, and every practice path: what it lays is of its own looks.
  const built = [...Array.from({ length: STAGE_LAST }, (_, i) => makeStage(i + 1)), ...Object.keys(PATHS).map((name) => makeStage(1, { path: name }))];
  const laid = (st) => [...st.spawns, ...(st.rockfall ? st.rockfall.spawns : [])].filter((q) => kinds.includes(q.type));
  ok('every stage says which looks it has, of every kind', built.every((st) => kinds.every((k) => Array.isArray(st.foes[k]) && st.foes[k].length >= 1 && st.foes[k].every((l) => FOE_LOOKS[k].includes(l)))
    && (st.foes.interceptor || []).every((l) => FOE_LOOKS.flyer.includes(l))));
  ok('everything a stage lays has one of its looks', built.every((st) => laid(st).every((q) => (q.from === 'behind' && st.foes.interceptor ? st.foes.interceptor : st.foes[q.type]).includes(q.look))),
    built.flatMap((st) => laid(st).filter((q) => !q.look).map((q) => `${st.name} ${q.type}`)).slice(0, 4).join());
  ok('a wave of flyers is all of one look, and so is a field of mines laid together', built.every((st) => {
    const waves = new Map();
    for (const q of st.spawns) if (q.type === 'flyer' && q.wave !== undefined) { if (!waves.has(q.wave)) waves.set(q.wave, q.look); else if (waves.get(q.wave) !== q.look) return false; }
    return true;
  }));
  const menu = built.slice(0, STAGE_COUNT), flown = (st) => [...new Set(laid(st).filter((q) => q.type === 'flyer').map((q) => q.look))].sort();
  ok('every stage in the menu flies at least two looks of flyer, and no two stages the same ones', menu.every((st) => flown(st).length >= 2) && new Set(menu.map((st) => flown(st).join())).size === menu.length,
    menu.map((st) => flown(st).join('+')).join(' '));
  ok('...and every look a stage names it lays, and every look there is some stage has', menu.every((st) => kinds.every((k) => st.foes[k].every((l) => laid(st).some((q) => q.type === k && q.look === l))))
    && all.every((l) => menu.some((st) => laid(st).some((q) => q.look === l))), all.filter((l) => !menu.some((st) => laid(st).some((q) => q.look === l))).join());
  ok('a stage and the stage before it do not share their gunship, their turret and their mine all three', menu.every((st, i) => i === 0 || ['gunship', 'turret', 'mine'].some((k) => st.foes[k][0] !== menu[i - 1].foes[k][0])));
  // The simulation carries the look, and asks nothing of it.
  const st = built[1], sim = createSim(st, { seed: 1 });
  for (const k of kinds) spawn(sim, st.spawns.find((q) => q.type === k));
  ok('an enemy is made with its spawn\'s look', sim.enemies.length === 4 && sim.enemies.every((e, i) => e.look === st.spawns.find((q) => q.type === kinds[i]).look && FOE_LOOKS[e.type].includes(e.look)));
  const use = ['sim', 'arena', 'pilot', 'lasers', 'blade', 'held', 'loco', 'door'].map((f) => readFileSync(path.join(root, `src/${f}.js`), 'utf8')).join('\n');
  ok('...and no rule asks what an enemy looks like', !/\b(e|en|tg|foe|enemy|target)\.look\b/.test(use.replace('e.look = sp.look', '')));
}

// --- The two frames' models: built in the page from lists of corners ----------
{
  const rigs = { mech: MECH_PARTS, rival: RIVAL_PARTS }, art = (f) => readFileSync(path.join(root, `src/art/${f}.js`), 'utf8');
  const paints = art('materials'), bad = [], unpainted = new Set();
  for (const [who, parts] of Object.entries(rigs)) for (const [name, list] of Object.entries(parts)) list.forEach(([paint, shape], i) => {
    // A closed surface's faces, each as an arrow as long as the face is large, add up to nothing.
    const sum = [0, 0, 0];
    for (const { pts } of shape.polys) for (let k = 1; k + 1 < pts.length; k++) {
      const [a, b, c] = [pts[0], pts[k], pts[k + 1]], u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]);
      sum[0] += u[1] * w[2] - u[2] * w[1]; sum[1] += u[2] * w[0] - u[0] * w[2]; sum[2] += u[0] * w[1] - u[1] * w[0];
    }
    if (!shape.polys.length || !(Math.hypot(...sum) < 5e-4)) bad.push(`${who}_${name} ${paint} ${i}`);
    if (!['armor_', 'glow_', 'frame_'].some((k) => paints.includes(`${k}${paint}:`)) && paint !== 'frame') unpainted.add(paint);
  });
  ok("every shape of the mech and the rival's frame is closed", !bad.length, bad.slice(0, 6).join(', '));
  ok('...and is in a paint there is', !unpainted.size, [...unpainted].join(', '));
  const rig = art('mech'), used = (n) => rig.includes(`'${n}'`) || rig.includes(`P.${n}`);
  ok("every part of the mech's model is hung on its rig", Object.keys(MECH_PARTS).every(used), Object.keys(MECH_PARTS).filter((n) => !used(n)).join());
}
