// names.mjs — every name a source file uses is one it declares or imports, and
// every name it imports is one the other file exports. The check runs nothing
// that draws (src/render.js, src/art/ and the like), so without this a
// forgotten import there is only seen in a browser, when that line is reached.
//
// Nothing is run here either: names_kit.mjs reads the files. What it cannot
// know is what is in the libraries, which are not here to be read: whether
// `THREE.Something` is there is still for the browser to say.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

import { ok, root } from './kit.mjs';

// What needs no import: the language's own, asked of a context with nothing
// else in it, and the browser's and Node's. A new one of theirs is added here.
// Those that are also everyday words (`name`, `event`, `top`, `status`) stay
// out, or one left undeclared would pass: write `window.name`.
const LANGUAGE = vm.runInNewContext('Object.getOwnPropertyNames(globalThis)');
const BROWSER = `window document navigator location screen performance localStorage sessionStorage matchMedia
  requestAnimationFrame cancelAnimationFrame setTimeout clearTimeout setInterval clearInterval queueMicrotask
  addEventListener removeEventListener getComputedStyle devicePixelRatio innerWidth innerHeight
  fetch URL URLSearchParams Blob Worker WebSocket AbortController TextDecoder TextEncoder structuredClone atob btoa
  Image ImageData ImageBitmap createImageBitmap OffscreenCanvas Path2D DOMMatrix FontFace
  HTMLElement HTMLCanvasElement HTMLImageElement Event CustomEvent KeyboardEvent PointerEvent ResizeObserver
  AudioContext OfflineAudioContext AudioBuffer AudioWorkletNode`.split(/\s+/);
const NODE = ['process', 'Buffer'];
const PAGE = ['argent'];            // what the page leaves on `window`: pictures.mjs asks it things there

// The libraries, by the names the page's import map gives them.
const LIBRARIES = Object.keys(JSON.parse(/<script type="importmap">([^]*?)<\/script>/.exec(readFileSync(path.join(root, 'index.html'), 'utf8'))[1]).imports);
const isLibrary = (from) => LIBRARIES.some((l) => (l.endsWith('/') ? from.startsWith(l) : from === l));

function readNames(files) {
  const kit = path.join(root, 'tools/check/names_kit.mjs');
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--expose-internals', kit], { input: JSON.stringify(files), encoding: 'utf8', maxBuffer: 1 << 28 });
  if (status !== 0) throw new Error(`names_kit.mjs could not read the files; has this Node (${process.version}) still a parser inside it?\n${stderr}`);
  return JSON.parse(stdout);
}

// What is wrong in some files, as readNames() gives them: by file, the names it
// uses and has not got (`missing`) and the imports that find nothing (`lost`).
function faults(files) {
  const read = new Map(files.map((r) => [r.file, r]));
  const target = (file, from) => path.posix.join(path.posix.dirname(file), from);
  const gives = (file, name, seen = new Set()) => {
    const r = read.get(file);
    if (!r || r.error || seen.has(file)) return !!r?.error;      // one that does not parse is said once, for itself
    seen.add(file);
    return r.exports.includes(name) || (name !== 'default' && r.stars.some((from) => gives(target(file, from), name, seen)));
  };
  // A name that a source file exports is that file's, whatever the browser calls by it.
  const ours = new Set([...read.values()].filter((r) => r.file.startsWith('src/')).flatMap((r) => r.exports || []));
  const known = (names) => new Set(names.filter((name) => !ours.has(name)));
  const page = known([...LANGUAGE, ...BROWSER]), tool = known([...LANGUAGE, ...BROWSER, ...NODE, ...PAGE]);

  return [...read.values()].map(({ file, error, free, imports }) => {
    if (error) return { file, missing: [`it does not parse: ${error}`], lost: [] };
    const has = file.startsWith('src/') ? page : tool;
    const missing = free.filter(({ name }) => !has.has(name)).map(({ name, line }) => `${name} (line ${line})`);
    const lost = [];
    for (const { from, name, line } of imports) {
      if (/^\.\.?\//.test(from)) {
        const to = target(file, from);
        if (!read.has(to)) { if (name === null) lost.push(`there is no ${to} (line ${line})`); }
        else if (name !== null && !gives(to, name)) lost.push(`${to} exports no ${name} (line ${line})`);
      } else if (name === null && !isLibrary(from) && !(isBuiltin(from) && !file.startsWith('src/'))) lost.push(`'${from}' is not in the page's import map (line ${line})`);
    }
    return { file, missing, lost };
  });
}

const files = ['src', 'src/art', 'tools', 'tools/check'].flatMap((dir) => readdirSync(path.join(root, dir))
  .filter((f) => /\.m?js$/.test(f)).map((f) => ({ file: `${dir}/${f}`, text: readFileSync(path.join(root, dir, f), 'utf8') })));

// Beside them, files with a fault put in, and files made up of what is easily
// taken for a name, or missed: to see that it would find the one and let the
// other be. All are read in one go, as it is a process started each time.
const render = files.find((f) => f.file === 'src/render.js');
const [line, name] = /^import \{ (\w+) \} from '\.[^']*';$/m.exec(render.text);
const BROKEN = [render.text.replace(line, ''), render.text.replace(line, line.replace(name, `${name}Not`))];
const OTHERS = [
  { file: 'src/b.js', text: 'export const one = 1, { two, x: [three = one] } = {}; export default 4; export * from "./c.js";' },
  { file: 'src/c.js', text: 'export function five() {} export { five as six }; export const screen = 7;' },
];
const FINE = [
  '// gone()\n/* gone */ const a = "gone", b = `gone ${a} gone`, c = /gone/g;',
  'const o = { gone: 1, gone2() {} }; o.gone.gone; o?.gone; class A { #gone = 1; gone = 2; static gone() { return this.#gone; } }',
  'gone: for (const x of []) { if (x) continue gone; else break gone; }',
  'later(); function later() { return after; } const after = 1;',
  'function f({ a, b: { c = a }, ...d }, [e, ...g], h = e) { try { return arguments; } catch ({ message }) { return [c, d, g, h, message]; } }',
  'if (1) { var v = 1; } for (var i = 0; i < 1; i++); v + i; (function me() { me(); }); (class Me { m = Me; });',
  'switch (1) { case 1: { let a = 1; a; } default: let b = 2; b; } class S { static { var s = 1; s; } }',
  'import four, { one, two, three, five, six as seven } from "./b.js"; import * as all from "./c.js"; [four, one, two, three, five, seven, all];',
  'import * as THREE from "three"; import { x } from "three/addons/x.js"; THREE.Gone; x; window.gone; import.meta.url; Math.max(NaN);',
];
const FAULTS = [
  ['`${gone}`', 'gone (line 1)'],
  ['const o = { gone };', 'gone (line 1)'],
  ['const o = { [gone]: 1 };', 'gone (line 1)'],
  ['\ngone = 1;', 'gone (line 2)'],
  ['{ const gone = 1; } gone;', 'gone (line 1)'],
  ['for (const gone of []); gone;', 'gone (line 1)'],
  ['function f(a = gone) {}', 'gone (line 1)'],
  ['const { a = gone } = {};', 'gone (line 1)'],
  ['class A extends gone {}', 'gone (line 1)'],
  ['arguments;', 'arguments (line 1)'],
  ['process;', 'process (line 1)'],                 // Node's, in a file for the browser
  ['name;', 'name (line 1)'],
  ['screen;', 'screen (line 1)'],                   // c.js exports one
  ['import { gone } from "./b.js";', 'src/b.js exports no gone (line 1)'],
  ['export { gone } from "./c.js";', 'src/c.js exports no gone (line 1)'],
  ['import gone from "./c.js";', 'src/c.js exports no default (line 1)'],
  ['import "./gone.js";', 'there is no src/gone.js (line 1)'],
  ['import "./B.js";', 'there is no src/B.js (line 1)'],
  ['import "four";', "'four' is not in the page's import map (line 1)"],
];

const all = readNames([...files, ...OTHERS, ...[...BROKEN, ...FINE, ...FAULTS.map(([text]) => text)].map((text) => ({ file: 'src/a.js', text }))]);
const real = all.slice(0, files.length), others = all.slice(files.length, files.length + OTHERS.length), made = all.slice(files.length + OTHERS.length);

for (const { file, missing, lost } of faults(real)) {
  ok(`names ${file}: every name it uses is declared or imported`, !missing.length, missing.join(', '));
  ok(`names ${file}: everything it imports is there`, !lost.length, lost.join(', '));
}

const [without, wrong] = made.splice(0, BROKEN.length).map((r) => faults([{ ...r, file: render.file }, ...real.filter((f) => f.file !== render.file)])[0]);
ok('names: an import taken out of src/render.js is missed', without.missing.some((m) => m.startsWith(`${name} (`)), without.missing.join(', '));
ok('names: an import of what is not there is seen in src/render.js', wrong.lost.some((l) => l.includes(` exports no ${name}Not (`)), wrong.lost.join(', '));

const said = made.map((r) => { const { missing, lost } = faults([r, ...others])[0]; return [...missing, ...lost].join(', '); });
FINE.forEach((text, i) => ok('names: no fault is found where there is none', said[i] === '', `${said[i]} in: ${text}`));
FAULTS.forEach(([text, want], i) => ok('names: a fault is seen', said[FINE.length + i] === want, `"${said[FINE.length + i]}" and not "${want}" in: ${text}`));
