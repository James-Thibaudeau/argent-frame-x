// pictures.mjs — photographs the same moments of every stage, before a change
// and after it, sets the two side by side, and times them.
//
//   node tools/pictures.mjs                 every moment
//   node tools/pictures.mjs s6 s2-canopy    those with one of these in the name
//   node tools/pictures.mjs --list          the moments there are
//     --against <commit>    what "before" is: otherwise where this branch left main
//     --no-times            the pictures only, which is much the quicker half
//     --low                 the pictures as the low tier draws them
//
// It writes pictures/ (not in git): index.html, to look through; sheet.jpg, all
// of it in one; results.json; and the pictures themselves, before/ and after/.
//
// "After" is the files as they are now, saved or committed. "Before" is read
// out of git, so nothing is checked out or moved; its pictures are kept, and
// not taken again while it, the moment and this file are the same.
//
// A moment is the game flown by the autopilot from a place for a while (some
// then have the controls held one way: a boost, a dash, full throttle; or a part of
// the boss spoilt, or the camera stood close to it), or a scene at a beat, with chance held still: the same code gives the same picture,
// but for the GPU's rounding (STRAY), so whatever is marked as changed is.
// The times are a frame's, from beginning it to the GPU having finished it,
// with the two versions measured in turn, a few frames of each at a time, so
// that whatever else the computer is doing falls on both.
//
// It needs Chrome (or CHROME=<path to one>), and a network for three.js.

import { execFile, execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const HERE = fileURLToPath(import.meta.url), ROOT = path.dirname(path.dirname(HERE)), OUT = path.join(ROOT, 'pictures');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- The moments -----------------------------------------------------------------
// fly: a stage flown from `at` along its path for `secs`; `side`, side-on; `kill`,
// until something is shot down (or one of the type it names), and `secs` more; `end`,
// the boss left with a hit's worth after `secs`, and the picture `end` after the hit;
// `held`, the controls taken off the autopilot after that and held so for `held.secs`:
// FAST is the throttle opened to the full, BOOST a boost under way, DASH a dash to the
// right in the middle of it, ASIDE the mech flown to the right as far as it goes,
// LOW down as far as it goes, at the slowest;
// `hurt`, once that is done: the parts of the boss it names (`of`, a list of paths in
// it: legs.0) left with `to` of what they had, none being destroyed, and `secs` more;
// `near`, the camera taken off the mech and stood by a part of the boss (`of`; none
// is the boss's middle), `off` from it on the mech's side, `turn` round it (radians)
// and `up`: how it is made, which from where the mech is can hardly be seen;
// `wide`, a window of that many points across in place of the usual one, as tall.
// beat: a scene, `secs` into that beat.
// (s4-relay and s6-rod are where there is a relay, and a rod, right behind the mech:
// the camera is not to be in it.)
const FAST = { secs: 1.6, throttle: 1 }, BOOST = { secs: 0.7, dash: true }, DASH = { secs: 0.1, x: 1, dash: true }, ASIDE = { secs: 2.5, x: 1 }, LOW = { secs: 2.5, y: -1, throttle: -1 };
const near = (of, off, turn = 0.5, up = 0.2, hurt = null) => ({ near: { of, off, turn, up }, ...(hurt && { hurt }) });
const hurt = (of, to, secs = 1.5) => ({ of: [of].flat(), to, secs });
const fly = (name, stage, at, secs, more = {}) => ({ name, stage, at, secs, ...more });
const beat = (name, stage, scene, n, secs) => ({ name, stage, scene, beat: n, secs });

export const MOMENTS = [
  { name: 'title', stage: 1, card: 'title', secs: 2 }, { name: 'hangar', stage: 1, card: 'hangar', secs: 3 }, { name: 'hangar-left', stage: 2, card: 'hangar', secs: 9.8 },
  { name: 'hangar-right', stage: 5, card: 'hangar', secs: 29.4 }, { name: 'hangar-tall', stage: 3, card: 'hangar', secs: 5, wide: 400 },
  fly('s1-hull', 1, 300, 2.5), fly('s1-kill', 1, 300, 0.1, { kill: true }), fly('s1-gunship', 1, 700, 0.5, { kill: 'gunship' }), fly('s1-wall', 1, 1500, 0.5, { kill: 'turret' }), fly('s1-side', 1, 500, 2.5, { side: true }), fly('s1-trench', 1, 1500, 3), fly('s1-gap', 1, 4010, 0.6), fly('s1-conduit', 1, 4200, 3), fly('s1-ring', 1, 5900, 3), fly('s1-gate', 1, 7420, 1),
  fly('s1-fast', 1, 300, 1.5, { held: FAST }), fly('s1-boost', 1, 300, 2, { held: BOOST }), fly('s1-dash', 1, 300, 2, { held: DASH }), fly('s1-low', 1, 300, 1, { held: LOW }),
  beat('s1-open', 1, 'meridian-open', 3, 4), beat('s1-scene', 1, 'warden-meet', 1, 7), fly('s1-arena', 1, 7780, 7), fly('s1-end', 1, 7780, 7, { end: 1.6 }), fly('s1-near', 1, 7780, 7, near('', 24, 0.75, 0.25)), fly('s1-hurt', 1, 7780, 7, near('', 24, 0.75, 0.25, hurt('', 0.2, 0.5))),
  fly('s2-canopy', 2, 300, 2.5), fly('s2-trench', 2, 1600, 3), fly('s2-deep', 2, 3000, 3), fly('s2-beach', 2, 4500, 3), fly('s2-shore', 2, 5100, 3), fly('s2-sea', 2, 6300, 3),
  fly('s2-kill', 2, 6300, 0.5, { kill: true }), fly('s2-boost', 2, 6300, 2, { held: BOOST }), fly('s2-dash', 2, 300, 2, { held: DASH }),
  beat('s2-scene', 2, 'deck-meet', 1, 5), beat('s2-answer', 2, 'deck-meet', 2, 3), beat('s2-back', 2, 'deck-meet', 8, 0.6), fly('s2-arena', 2, 9580, 7), fly('s2-near', 2, 9580, 7, near('', 6)),
  fly('s3-roofs', 3, 300, 2.5), fly('s3-avenue', 3, 1700, 3), fly('s3-street', 3, 4100, 3), fly('s3-dark', 3, 4500, 4),
  fly('s3-tower', 3, 350, 1.2), fly('s3-rail', 3, 2250, 1.5), fly('s3-kill', 3, 4300, 0.3, { kill: 'lancer' }), fly('s3-lights', 3, 7500, 2.5),
  fly('s3-fast', 3, 1700, 2, { held: FAST }), fly('s3-boost', 3, 1700, 2, { held: BOOST }), fly('s3-dash', 3, 8980, 7, { held: DASH }),
  beat('s3-scene', 3, 'walker-meet', 1, 5), fly('s3-arena', 3, 8980, 8),
  fly('s3-near', 3, 8980, 8, near('', 36, 0.6, 0.15)), fly('s3-back', 3, 8980, 8, near('', 34, 2.7, 0.45)), fly('s3-leg', 3, 8980, 8, near('legs.0', 24, 1.5, 0.35)), fly('s3-hurt', 3, 8980, 8, near('', 36, 0.3, 0.2, hurt('legs.0', 0.2))),
  fly('s3-gone', 3, 8980, 8, near('', 38, 0.3, 0.45, hurt('legs.0', 0, 3))), fly('s3-down', 3, 8980, 8, near('', 40, 0.5, 0.35, hurt(['legs.0', 'legs.1', 'legs.2', 'legs.3'], 0, 9))),
  fly('s4-line', 4, 300, 2.5), fly('s4-wreck', 4, 1600, 3), fly('s4-crossfire', 4, 3000, 3), fly('s4-flank', 4, 5000, 3), fly('s4-breach', 4, 6350, 2.5),
  fly('s4-hall', 4, 7780, 7), fly('s4-relay', 4, 7780, 2.95), fly('s4-near', 4, 7780, 7, near('ace', 6)), fly('s4-spine', 4, 8200, 2.5),
  fly('s4-boost', 4, 300, 2, { held: BOOST }), fly('s4-dash', 4, 5000, 2, { held: DASH }),
  beat('s4-meet', 4, 'hall-meet', 2, 4), beat('s4-scene', 4, 'sunrise', 1, 5),
  fly('s5-flats', 5, 300, 2.5), fly('s5-cut', 5, 1200, 3), fly('s5-freight', 5, 5200, 3), fly('s5-car', 5, 8060, 5), fly('s5-near', 5, 8060, 5, near('ports.1', 17, 0.9, 0.35)), fly('s5-gone', 5, 8060, 5, near('ports.1', 17, 0.9, 0.35, hurt('ports.1', 0))), fly('s5-gantry', 5, 8420, 5.5), fly('s5-bridge', 5, 8840, 5.5), fly('s5-tower', 5, 9250, 5.5), fly('s5-walled', 5, 10070, 6.5), fly('s5-armour', 5, 9000, 3), fly('s5-front', 5, 10500, 2.5), fly('s5-dust', 5, 12800, 1.5, { held: FAST }),
  fly('s5-kill', 5, 300, 0.5, { kill: true }), fly('s5-turret', 5, 5200, 0.5, { kill: 'turret' }), fly('s5-fast', 5, 300, 1.5, { held: FAST }), fly('s5-boost', 5, 300, 2, { held: BOOST }), fly('s5-narrow', 5, 5200, 1, { held: ASIDE, wide: 1080 }), fly('s5-dash', 5, 300, 2, { held: DASH }), fly('s5-low', 5, 5200, 1, { held: { ...LOW, x: 1 } }), fly('s5-side', 5, 5200, 1, { side: true, held: { secs: 2.5, throttle: -1, y: -1 } }),
  beat('s5-scene', 5, 'engine-meet', 1, 5), fly('s5-storm', 5, 14054, 7), fly('s5-engine', 5, 14054, 7, near('', 95, 0.9, 0.35)), fly('s5-gun', 5, 14054, 7, near('gun', 30, 0.9, 0.35, hurt('gun', 0.25, 0.6))),
  fly('s6-release', 6, 100, 2.5), fly('s6-burn', 6, 1000, 2.5), fly('s6-cloud', 6, 2400, 2.5), fly('s6-edge', 6, 2880, 1.1), fly('s6-dish', 6, 3680, 7), fly('s6-rival', 6, 3680, 7, near('', 6)),
  beat('s6-meet', 6, 'dish-meet', 5, 4), beat('s6-scene', 6, 'sky-opens', 1, 5), beat('s6-asteroid', 6, 'sky-opens', 2, 6.5), beat('s6-helm', 6, 'core-meet', 4, 5),
  fly('s6-rocks', 6, 5200, 3), fly('s6-stone', 6, 5400, 1.5), fly('s6-under', 6, 6200, 1.5), fly('s6-seam', 6, 7250, 2.5), fly('s6-door', 6, 7760, 6), fly('s6-core', 6, 8680, 8), fly('s6-near', 6, 8680, 8, near('', 38, 0.6, 0.35)), fly('s6-back', 6, 8680, 8, near('', 40, 2.7, 0.6)), fly('s6-claw', 6, 8680, 8, near('claws.0', 18, 0.6, 0.3)), fly('s6-hurt', 6, 8680, 8, near('claws.0', 18, 0.6, 0.3, hurt('claws.0', 0.2, 0.6))), fly('s6-gone', 6, 8680, 8, near('', 38, 0.6, 0.35, hurt('claws.0', 0, 3))), fly('s6-face', 6, 8680, 8, near('', 34, 0.3, 0.2, hurt(['claws.0', 'claws.1'], 0, 7))), fly('s6-rod', 6, 8680, 5.85),
  fly('s6-boost', 6, 5200, 2, { held: BOOST }), fly('s6-dash', 6, 8680, 8, { held: DASH }),
];

// What a frame may take, in milliseconds, and the screen it is measured on
// (docs/PLAN.md, The picture).
export const LIMITS = {
  high: { ms: 10, dense: 1, says: '1440x810' },
  low: { ms: 9, dense: 2, says: '1440x810, two points to one' },
};
const WIDE = 1440, TALL = 810, across = (m) => m.wide || WIDE;
// How far apart, of 255, a point of two pictures of the same code may be.
const STRAY = 3;

// --- In the page -------------------------------------------------------------------
// Put in before the game's own code: chance from a seed, no pad, and no frames
// but those asked for.
const HELD = `
  navigator.getGamepads = () => []; window.requestAnimationFrame = () => 0;
  { let s = 1; window.seed = (n) => { s = n; };
    Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`;

// And once the game is up: how it is brought to a moment, and timed there.
function driver() {
  const rest = () => new Promise((r) => setTimeout(r, 2));
  // Long flights are drawn at 20 to the second but for the last one of them.
  const run = async (secs) => {
    const fine = Math.min(1, secs);
    for (let i = 1; i <= Math.round((secs - fine) * 20); i++) { argent.advance(1 / 20); if (i % 10 === 0) await rest(); }
    for (let i = 1; i <= Math.round(fine * 60); i++) { argent.advance(1 / 60); if (i % 20 === 0) await rest(); }
  };
  // What a path in the boss leads to (legs.0), or the boss.
  const partOf = (boss, of) => {
    const e = of ? of.split('.').reduce((o, k) => o && o[k], boss) : boss;
    if (!e) throw new Error(`the boss has no ${of}`);
    return e;
  };
  // Asked where to look, the camera goes to the part instead: the game puts it
  // in its place first, each frame.
  const stand = ({ of, off, turn, up }, boss) => {
    const { camera } = argent.view, part = partOf(boss, of), look = camera.lookAt, at = [], eye = [];
    camera.lookAt = () => {
      const p = argent.sim.player, a = Math.atan2(p.x - part.x, p.s - part.s) + turn, flat = off * Math.cos(up);
      argent.rail.toWorld(part.s, part.x, part.y, at);
      argent.rail.toWorld(part.s + Math.cos(a) * flat, part.x + Math.sin(a) * flat, part.y + off * Math.sin(up), eye);
      camera.position.set(...eye); look.call(camera, ...at);
    };
  };
  window.bring = async (m) => {
    delete argent.view.camera.lookAt;
    window.seed(12345);
    if (m.scene) {
      for (let i = 0; i < 600 && !argent.show; i++) { argent.advance(1 / 60); await rest(); }
      if (!argent.show) throw new Error(`the autopilot never came to the scene ${m.scene}`);
      window.seed(12345);
      for (let n = 0; n < m.beat; n++) { await run(0.2); argent.sceneNext(); }
      if (!argent.show) throw new Error(`the scene ${m.scene} has no beat ${m.beat}`);
    } else if (m.card === 'hangar') {
      // From the briefing, which takes no press for the first half second.
      for (let i = 0; i < 100 && !argent.openHangar(); i++) await new Promise((r) => setTimeout(r, 20));
      if (argent.mode !== 'hangar') throw new Error('the hangar would not open');
    } else if (!m.card) {
      argent.autopilot = true; argent.sideOn = !!m.side;
      // Past one of the stage's places it is a run picked up there, as the game's own keys do it.
      const place = argent.stage.places.findLastIndex((q) => q.s <= m.at), p = argent.sim.player;
      argent.begin(m.at, place < 0 ? {} : { from: { place, hull: p.maxHull, shield: p.shieldMax, weapon: p.weapon, score: 0, salvage: 0, kills: 0 }, practice: true });
      argent.sim.player.maxHull = argent.sim.player.hull = 1e6;
      if (m.kill) {
        let down = false;
        for (let i = 0; i < 1800 && !down; i++) {
          const there = argent.sim.enemies.slice();
          argent.advance(1 / 60); if (i % 20 === 0) await rest();
          down = there.some((e) => e.hp <= 0 && !e.taken && (m.kill === true || e.type === m.kill) && !argent.sim.enemies.includes(e));
        }
        if (!down) throw new Error(`${m.kill === true ? 'nothing' : `no ${m.kill}`} was shot down in thirty seconds`);
      }
    }
    await run(m.secs);
    if (m.end) {
      const { boss } = argent.sim;
      if (!boss) throw new Error('no boss is there to end');
      for (let i = 0; i < 1800 && argent.sim.boss === boss; i++) { (boss.core || boss).hp = Math.min((boss.core || boss).hp, 1); argent.advance(1 / 60); if (i % 20 === 0) await rest(); }
      if (argent.sim.boss === boss) throw new Error('the boss would not end in thirty seconds');
      await run(m.end);
    }
    if (m.hurt || m.near) {
      const { boss } = argent.sim;
      if (!boss) throw new Error('no boss is there to go near');
      if (m.near) stand(m.near, boss);
      if (m.hurt) for (const of of m.hurt.of) { const e = partOf(boss, of); e.hp = Math.min(e.hp, e.maxHp * m.hurt.to); }
      await run(m.hurt ? m.hurt.secs : 0.2);
      // The mech stops firing for the picture: a boss just hit is lit white all over.
      argent.autopilot = false; argent.input.read = () => ({ x: 0, y: 0, throttle: 0, fire: false, dash: false });
      await run(0.4);
    }
    if (m.held) {
      argent.autopilot = false; argent.input.read = () => ({ x: 0, y: 0, throttle: 0, fire: false, dash: false, ...m.held });
      await run(m.held.secs);
    }
    if (m.scene && !argent.show) throw new Error(`the scene ${m.scene} was over before ${m.secs} s of beat ${m.beat}`);
  };
  const canvas = document.getElementById('game');
  // Read off the canvas in the same breath as it is drawn, or it is blank.
  window.picture = () => { argent.advance(1 / 60); return canvas.toDataURL('image/png'); };
  // Reading one point back waits for the GPU to be done.
  window.times = async (n) => {
    const gl = canvas.getContext('webgl2'), point = new Uint8Array(4), out = [];
    const done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point);
    done();
    for (let i = 0; i < n; i++) { const from = performance.now(); argent.advance(1 / 60); done(); out.push(performance.now() - from); }
    return out;
  };
}

// In a page of its own: how much of a picture has changed, and the sheet.
function darkroom() {
  const open = async (url) => { const im = new Image(); im.src = url; await im.decode(); return im; };
  const points = (im) => { const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
  const W = 480, H = 270;
  let g = null;
  window.sheet = (rows, across) => { const c = document.createElement('canvas'); c.width = W * across; c.height = H * rows; g = c.getContext('2d'); g.fillStyle = '#101216'; g.fillRect(0, 0, c.width, c.height); };
  const put = (im, col, row, label) => {
    const w = Math.min(W, H * im.width / im.height);
    g.drawImage(im, col * W + (W - w) / 2, row * H, w, H);
    g.font = '13px system-ui, sans-serif'; g.fillStyle = '#000b'; g.fillRect(col * W, row * H, g.measureText(label).width + 12, 20);
    g.fillStyle = '#fff'; g.fillText(label, col * W + 6, row * H + 14);
  };
  // The share of the points, in hundredths, that differ.
  window.compare = async (before, after, col, row, name, stray) => {
    const b = await open(after);
    if (!before) { put(b, col, row, name); return null; }
    const a = await open(before), p = points(a), q = points(b);
    let off = 0;
    if (p.length !== q.length) off = q.length / 4;
    else for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > stray) off++;
    const part = off / (q.length / 4) * 100;
    put(a, col, row, `${name}, before`); put(b, col + 1, row, part ? `after: ${part < 0.1 ? 'under 0.1' : part.toFixed(1)}% changed` : 'after: the same');
    return part;
  };
  window.sheetDone = () => g.canvas.toDataURL('image/jpeg', 0.88);
}

// --- The files, now and before --------------------------------------------------------
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', glb: 'model/gltf-binary' };

// The game as it was at a commit, or (none) as it is. Each file is read once:
// what is saved while this runs does not get into half of the pictures.
async function serve(commit) {
  const files = new Map(), out = promisify(execFile);
  const read = (name) => (commit ? out('git', ['show', `${commit}:${name}`], { cwd: ROOT, encoding: 'buffer', maxBuffer: 1 << 28 }).then((r) => r.stdout) : readFile(path.join(ROOT, name)));
  const server = http.createServer(async (req, res) => {
    const name = path.posix.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
    if (name === 'favicon.ico') { res.writeHead(204).end(); return; }
    if (!files.has(name)) files.set(name, read(name).catch(() => null));
    const body = await files.get(name);
    if (!body) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[name.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'max-age=3600' }).end(body);
  });
  server.listen({ port: 0, host: '127.0.0.1', backlog: 256 });
  await new Promise((r, j) => { server.once('listening', r); server.once('error', j); });
  return { url: `http://127.0.0.1:${server.address().port}/index.html`, close: () => { server.closeAllConnections(); server.close(); } };
}

// --- Chrome ------------------------------------------------------------------------------
const CHROMES = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
};
const running = new Set();

// One that is not seen, with nothing in it of the user's, on the real GPU.
async function chrome() {
  const bin = process.env.CHROME || (CHROMES[process.platform] || []).find(existsSync);
  if (!bin) throw new Error('Chrome was not found: say where it is with CHROME=<path>');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'argent-pictures-'));
  const child = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', `--window-size=${WIDE},${TALL}`, 'about:blank'], { stdio: 'ignore' });
  const gone = new Promise((r) => { child.once('exit', r); child.once('error', r); });
  const tidy = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch { /* the system clears its own temporary files */ } };
  const kill = () => { child.kill('SIGKILL'); tidy(); };
  running.add(kill);
  const says = path.join(dir, 'DevToolsActivePort');
  let port = 0;
  for (let i = 0; i < 200 && !port; i++) { await sleep(50); if (existsSync(says)) port = Number(readFileSync(says, 'utf8').split('\n')[0]); }
  if (!port) { kill(); running.delete(kill); throw new Error(`Chrome did not start (${bin})`); }
  return {
    page: () => tab(port),
    async close() { child.kill('SIGKILL'); await gone; tidy(); running.delete(kill); },
  };
}

// A page of it, spoken to over the DevTools protocol.
async function tab(port) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(webSocketDebuggerUrl), waiting = new Map(), wrong = [];
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('Chrome would not be spoken to')); });
  let last = 0;
  ws.onclose = () => { for (const [, no] of waiting.values()) no(new Error('Chrome has gone')); waiting.clear(); };
  ws.onmessage = ({ data }) => {
    const { id, method, params, result, error } = JSON.parse(data);
    if (id) { const [yes, no] = waiting.get(id) || []; waiting.delete(id); if (yes) error ? no(new Error(error.message)) : yes(result); }
    else if (method === 'Runtime.exceptionThrown') wrong.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
    else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') wrong.push(params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    else if (method === 'Log.entryAdded' && params.entry.level === 'error') wrong.push(`${params.entry.text} ${params.entry.url || ''}`);
  };
  const send = (method, params = {}) => new Promise((yes, no) => { waiting.set(++last, [yes, no]); ws.send(JSON.stringify({ id: last, method, params })); });
  const call = async (expression) => {
    const { result, exceptionDetails: bad } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 120000 });
    if (bad) throw new Error((bad.exception?.description || bad.text).split('\n')[0]);
    return result.value;
  };
  for (const part of ['Page', 'Runtime', 'Log']) await send(`${part}.enable`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: HELD });
  return {
    call, wrong,
    // The game, loaded afresh for a moment of it.
    async game(url, m, tier) {
      wrong.length = 0;
      await send('Emulation.setDeviceMetricsOverride', { width: across(m), height: TALL, deviceScaleFactor: LIMITS[tier].dense, mobile: false });
      await send('Page.navigate', { url: `${url}?${asked(m)}&gfx=${tier}` });
      for (let i = 0; ; i++) {
        if (await call(`!!(window.argent && argent.view)`).catch(() => false)) break;
        if (i > 600) throw new Error(`the game did not load: ${wrong[0] || 'nothing was said'}`);
        await sleep(50);
      }
      await call(`(${driver})()`);
    },
  };
}
// (The story is off in play, or a scene comes up in the middle of a fight.)
const asked = (m) => (m.scene ? `scene=${m.scene}&story=full` : `stage=${m.stage}&story=off${m.card === 'hangar' ? '&brief' : ''}`);

// --- The work ------------------------------------------------------------------------------
const share = (c) => (c === null ? '-' : !c ? 'same' : c < 0.1 ? 'under 0.1%' : `${c.toFixed(1)}%`);
const middle = (list, k = 0.5) => list.slice().sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * k))];

// Every picture still wanted, by a few browsers at once.
async function photograph(jobs, tier, tell) {
  const queue = jobs.slice(), hands = Math.min(4, queue.length, Math.max(1, Math.floor(os.cpus().length / 3)));
  await Promise.all(Array.from({ length: hands }, async () => {
    const browser = await chrome();
    try {
      const page = await browser.page();
      for (let job = queue.shift(); job; job = queue.shift()) {
        try {
          await page.game(job.url, job.moment, tier);
          await page.call(`bring(${JSON.stringify(job.moment)})`);
          const url = await page.call('picture()');
          writeFileSync(job.file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
          job.taken = true;
          if (page.wrong.length) job.wrong = page.wrong[0];
        } catch (err) { job.wrong = err.message; }
        tell(job);
      }
    } finally { await browser.close(); }
  }));
}

// Each moment on each tier, with nothing else going on: the versions brought to
// it, then a few frames of each in turn. The first ones after a turn are left out.
// Being brought there leaves the GPU a tenth of a second behind, so each waits for
// it (times(0)) before any turn is taken: the first would share it with what the
// other left, and its frames be the slow ones. No pause after that either: a GPU
// left idle slows down, and the first turn is slow while it comes back up.
const TURNS = 4, FRAMES = 25, SETTLE = 4;
async function clock(moments, versions, tell) {
  const browser = await chrome(), found = new Map(moments.map((m) => [m.name, {}]));
  try {
    const pages = [];
    for (const v of versions) pages.push({ ...v, page: await browser.page() });
    for (const tier of Object.keys(LIMITS)) {
      let up = '';
      for (const m of moments) {
        const all = pages.map(() => []);
        try {
          // A page that has the stage already flies on to the next moment of it.
          if (up !== asked(m) + across(m) || m.scene || m.card) await Promise.all(pages.map((p) => p.page.game(p.url, m, tier)));
          up = m.scene || m.card ? '' : asked(m) + across(m);
          await Promise.all(pages.map((p) => p.page.call(`bring(${JSON.stringify(m)}).then(() => times(0))`)));
          for (let t = 0; t < TURNS; t++) for (const i of t % 2 ? pages.keys() : [...pages.keys()].reverse()) all[i].push(...(await pages[i].page.call(`times(${FRAMES})`)).slice(SETTLE));
          found.get(m.name)[tier] = Object.fromEntries(pages.map((p, i) => [p.name, { ms: +middle(all[i]).toFixed(2), slow: +middle(all[i], 0.95).toFixed(2) }]));
        } catch (err) { found.get(m.name).wrong = err.message; up = ''; }
        tell(m, tier);
      }
    }
  } finally { await browser.close(); }
  return found;
}

// --- The page to look through ------------------------------------------------------------------
const PAGE = (data) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pictures: ${data.after} against ${data.before || 'nothing'}</title>
<style>
  :root { color-scheme: dark; } * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: #101216; color: #d8dce4; font: 14px/1.5 system-ui, sans-serif; }
  h1 { font-size: 18px; font-weight: 600; margin: 0 0 4px; } p { margin: 0 0 16px; color: #98a0ae; }
  button { font: inherit; color: inherit; background: #1c2028; border: 1px solid #343b48; border-radius: 4px; padding: 4px 10px; cursor: pointer; }
  button[aria-pressed=true] { background: #2f4a66; border-color: #4f7aa6; }
  section { margin: 0 0 28px; } header { display: flex; flex-wrap: wrap; gap: 4px 20px; align-items: baseline; margin-bottom: 6px; }
  h2 { font-size: 15px; font-weight: 600; margin: 0; min-width: 7em; } .over, .wrong { color: #ff9a7a; } .same { color: #7d8695; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 6px; } img { display: block; width: 100%; cursor: zoom-in; background: #000; }
  dialog { width: 100vw; height: 100vh; max-width: none; max-height: none; border: 0; padding: 0; background: #000; } dialog img { width: 100%; height: 100%; object-fit: contain; cursor: pointer; }
  dialog div { position: fixed; left: 12px; bottom: 12px; padding: 4px 10px; background: #000c; border-radius: 4px; }
</style></head><body>
<h1>${data.after}${data.before ? `, against ${data.before}` : ''}</h1>
<p>${data.before ? 'Click a picture to see it whole; click it again, or press space, to change between before and after. ' : 'Click a picture to see it whole. '}The arrow keys go on and back. Times are a frame's, the middle one and the slowest in twenty.</p>
<p><button id="order" aria-pressed="false">Most changed first</button></p>
<main></main>
<dialog><img alt=""><div></div></dialog>
<script>
  const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};
  const main = document.querySelector('main'), box = document.querySelector('dialog'), order = document.getElementById('order');
  let rows = DATA.rows, at = 0, side = 'after';
  const src = (r, s) => s + '/' + r.name + '.png';
  const tag = (name, text, cls) => Object.assign(document.createElement(name), { textContent: text, className: cls || '' });
  function list() {
    main.replaceChildren(...rows.map((r, i) => {
      const s = document.createElement('section'), h = document.createElement('header'), p = tag('div', '', 'pair');
      h.append(tag('h2', r.name));
      if (r.changed !== null) h.append(tag('span', r.changed ? (r.changed < 0.1 ? 'under 0.1' : r.changed.toFixed(1)) + '% changed' : 'the same', r.changed ? '' : 'same'));
      for (const [tier, limit] of Object.entries(DATA.limits)) { const t = r[tier]; if (t) h.append(tag('span', tier + ': ' + (t.before ? t.before.ms.toFixed(1) + ' to ' : '') + t.after.ms.toFixed(1) + ' ms (slowest ' + t.after.slow.toFixed(1) + ')', t.after.ms > limit ? 'over' : '')); }
      if (r.wrong) h.append(tag('span', r.wrong, 'wrong'));
      for (const v of r.has) { const im = Object.assign(new Image(), { src: src(r, v), alt: r.name + ', ' + v, loading: 'lazy' }); im.onclick = () => { side = v; show(i); }; p.append(im); }
      s.append(h, p); return s;
    }));
  }
  function show(i) {
    at = (i + rows.length) % rows.length; const r = rows[at];
    if (!r.has.includes(side)) side = r.has[0] || 'after';
    box.querySelector('img').src = src(r, side); box.querySelector('div').textContent = r.name + ', ' + side; if (!box.open) box.showModal();
  }
  const flip = () => { side = side === 'after' ? 'before' : 'after'; show(at); };
  box.onclick = flip;
  onkeydown = (e) => { if (!box.open) return; if (e.key === ' ') flip(); else if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1); else return; e.preventDefault(); };
  order.onclick = () => { const on = order.getAttribute('aria-pressed') !== 'true'; order.setAttribute('aria-pressed', on); rows = on ? DATA.rows.slice().sort((a, b) => (b.changed || 0) - (a.changed || 0)) : DATA.rows; list(); };
  list();
</script></body></html>
`;

// --- From the command line -----------------------------------------------------------------------
async function main(argv) {
  process.on('exit', () => { for (const end of running) end(); });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
  const words = [], opt = { against: null, times: true, tier: 'high' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--list') { for (const m of MOMENTS) console.log(m.name.padEnd(14), m.scene ? `${m.scene}, beat ${m.beat}, ${m.secs} s in` : m.card || `stage ${m.stage}, from ${m.at}${m.side ? ', side-on' : ''}${m.kill ? `, to the first ${m.kill === true ? 'kill' : `${m.kill} shot down`}` : `, ${m.secs} s on`}${m.end ? ', and the boss ended' : ''}${m.hurt ? `, ${m.hurt.of.join(' and ') || 'the boss'} ${m.hurt.to ? `left with ${m.hurt.to}` : 'destroyed'}, ${m.hurt.secs} s on` : ''}${m.near ? `, close to ${m.near.of || 'the boss'}` : ''}${m.held ? `, then held for ${m.held.secs} s` : ''}`); return 0; }
    else if (argv[i] === '--against' && argv[i + 1]) opt.against = argv[++i];
    else if (argv[i] === '--no-times') opt.times = false;
    else if (argv[i] === '--low') opt.tier = 'low';
    else if (argv[i].startsWith('-')) { console.error(`pictures.mjs does not know ${argv[i]}: its comment at the top says what it does`); return 2; }
    else words.push(argv[i]);
  }
  if (typeof WebSocket === 'undefined') { console.error('pictures.mjs needs Node 22 or later'); return 2; }
  const moments = words.length ? MOMENTS.filter((m) => words.some((w) => m.name.includes(w))) : MOMENTS;
  if (!moments.length) { console.error(`no moment has ${words.join(' or ')} in its name: --list says what there are`); return 2; }

  // What it is set beside: where this branch left main, if anything drawn has changed since.
  const GAME = ['src', 'assets', 'index.html', 'style.css'];
  let commit = null;
  if (opt.against) { try { commit = git('rev-parse', '--verify', `${opt.against}^{commit}`); } catch { console.error(`git has no commit ${opt.against}`); return 2; } }
  else {
    for (const m of ['origin/main', 'main']) { try { commit = git('merge-base', 'HEAD', m); break; } catch { /* no such branch here */ } }
    if (commit && !git('diff', '--name-only', commit, '--', ...GAME) && !git('ls-files', '--others', '--exclude-standard', '--', ...GAME)) {
      console.log('Nothing that is drawn differs from main: these are pictures of it as it is. (--against <commit> sets them beside another.)');
      commit = null;
    }
  }
  const label = commit && `${git('log', '-1', '--format=%h %s', commit)}`.slice(0, 72);
  const began = performance.now(), since = () => `${Math.round((performance.now() - began) / 1000)} s`;
  const note = (text) => { if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K${text}`); };

  // The pictures of before that are there already, and can only come out the same.
  for (const d of ['before', 'after']) mkdirSync(path.join(OUT, d), { recursive: true });
  const madeAt = path.join(OUT, 'before', 'made.json'), tool = createHash('sha1').update(readFileSync(HERE)).digest('hex');
  let made = {};
  try { made = JSON.parse(readFileSync(madeAt, 'utf8')); } catch { /* none yet */ }
  const mark = [commit, opt.tier, tool].join(' ');

  const now = await serve(null), then = commit && await serve(commit);
  try {
    const jobs = [];
    for (const v of then ? ['before', 'after'] : ['after']) for (const moment of moments) {
      const file = path.join(OUT, v, `${moment.name}.png`);
      if (v === 'before' && made[moment.name] === mark && existsSync(file)) continue;
      jobs.push({ v, moment, file, url: (v === 'before' ? then : now).url });
    }
    let n = 0;
    await photograph(jobs, opt.tier, (job) => {
      note(`${++n} of ${jobs.length} pictures`);
      if (job.v !== 'before') return;
      if (job.taken && !job.wrong) made[job.moment.name] = mark; else delete made[job.moment.name];
      writeFileSync(madeAt, JSON.stringify(made, null, 1));
    });
    note(''); console.log(`${jobs.length} pictures taken in ${since()}${then && jobs.length < moments.length * 2 ? ` (${moments.length * 2 - jobs.length} of before were there already)` : ''}`);

    // Set side by side.
    const bad = (m, v) => jobs.find((j) => j.v === v && j.moment === m && j.wrong), missing = (m, v) => jobs.some((j) => j.v === v && j.moment === m && !j.taken);
    const rows = moments.map((m) => ({ name: m.name, changed: null, has: [then && !missing(m, 'before') && 'before', !missing(m, 'after') && 'after'].filter(Boolean), wrong: ['before', 'after'].map((v) => bad(m, v) && `${v}: ${bad(m, v).wrong}`).filter(Boolean).join('; ') }));
    const browser = await chrome();
    try {
      const page = await browser.page(), wide = then ? 2 : 1, across = Math.max(1, Math.round(Math.sqrt(rows.length * (then ? 0.28 : 0.56))));      // about square
      const data = (r, v) => (r.has.includes(v) ? `data:image/png;base64,${readFileSync(path.join(OUT, v, `${r.name}.png`)).toString('base64')}` : null);
      await page.call(`(${darkroom})(); sheet(${Math.ceil(rows.length / across)}, ${across * wide})`);
      for (const [i, r] of rows.entries()) if (r.has.includes('after')) r.changed = await page.call(`compare(${JSON.stringify(data(r, 'before'))}, ${JSON.stringify(data(r, 'after'))}, ${i % across * wide}, ${Math.floor(i / across)}, ${JSON.stringify(r.name)}, ${STRAY})`);
      const url = await page.call('sheetDone()');
      writeFileSync(path.join(OUT, 'sheet.jpg'), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    } finally { await browser.close(); }

    // Timed, alone.
    if (opt.times) {
      let k = 0;
      const good = moments.filter((m) => !rows.find((r) => r.name === m.name).wrong), tiers = Object.keys(LIMITS).length;
      const found = await clock(good, [...(then ? [{ name: 'before', url: then.url }] : []), { name: 'after', url: now.url }], () => note(`${++k} of ${good.length * tiers} timed`));
      note('');
      for (const r of rows) { const f = found.get(r.name); if (f) { if (f.wrong) r.wrong = f.wrong; for (const t of Object.keys(LIMITS)) if (f[t]) r[t] = f[t]; } }
    }

    // Said.
    const tiers = opt.times ? Object.keys(LIMITS) : [], cell = (t, limit) => (t ? `${t.before ? `${t.before.ms.toFixed(1).padStart(5)} ` : ''}${t.after.ms.toFixed(1).padStart(5)}${t.after.ms > limit ? '!' : ' '}${t.after.slow.toFixed(1).padStart(6)}` : '').padEnd(then ? 22 : 16);
    console.log(`\n${''.padEnd(14)}${then ? 'changed     ' : ''}${tiers.map((t) => `${t}, under ${LIMITS[t].ms} ms`.padEnd(then ? 22 : 16)).join('')}`);
    if (tiers.length) console.log(`${''.padEnd(then ? 26 : 14)}${tiers.map(() => `${then ? 'before ' : ''}after  slow`.padEnd(then ? 22 : 16)).join('')}`);
    for (const r of rows) console.log(`${r.name.padEnd(14)}${then ? share(r.changed).padEnd(12) : ''}${tiers.map((t) => cell(r[t], LIMITS[t].ms)).join('')}${r.wrong ? `  WRONG: ${r.wrong.slice(0, 160)}` : ''}`.trimEnd());
    if (tiers.length) console.log(`\nA frame's milliseconds: the middle one, and the slowest in twenty. "!" is over the limit.\n${tiers.map((t) => `${t}: ${LIMITS[t].says}`).join('; ')}.`);

    const data = { after: 'As it is now', before: label, tier: opt.tier, limits: Object.fromEntries(Object.entries(LIMITS).map(([t, l]) => [t, l.ms])), rows };
    writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(data, null, 1));
    writeFileSync(path.join(OUT, 'index.html'), PAGE(data));
    const wrong = rows.filter((r) => r.wrong).length;
    console.log(`\n${then ? `Against ${label}. ` : ''}${wrong ? `${wrong} went wrong. ` : ''}Done in ${since()}: open pictures/index.html`);
    return wrong ? 1 : 0;
  } finally { now.close(); if (then) then.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === HERE) process.exit(await main(process.argv.slice(2)).catch((err) => { console.error(`\n${err.message}`); return 1; }));
