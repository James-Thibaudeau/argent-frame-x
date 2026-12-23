// syntax.mjs — every source file parses. The files in tools/check are left out:
// a full check loads each of them.

import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

import { ok, root } from './kit.mjs';

for (const dir of ['src', 'src/art', 'tools']) {
  let files = [];
  try { files = readdirSync(path.join(root, dir)); } catch { /* no such folder yet */ }
  for (const f of files) {
    if (!/\.m?js$/.test(f)) continue;
    let error = null;
    try { execFileSync(process.execPath, ['--check', path.join(root, dir, f)], { stdio: 'pipe' }); }
    catch (e) { error = `\n${e.stderr}`; }
    ok(`syntax ${dir}/${f}`, error === null, error || '');
  }
}
