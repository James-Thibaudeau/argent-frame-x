// forma.mjs — runs a Forma source file through the Forma modelling server and
// exports parts from it, without anyone having to paste the source by hand.
//
//   node tools/forma.mjs assets/models/src/mech.forma torso=assets/models/mech_torso.glb ...
//
// Each `part=path` after the source exports that part; the file type follows
// the path (.glb for the game, .png for a four-view preview). `a+b+c=path.glb`
// puts several parts into one GLB as they are, without asking Forma to join
// them: its joins can fail where curved shells overlap, and the game does not
// need them joined. With no parts it only evaluates the source and prints what
// Forma made of it; --quiet prints only problems.
//
// It needs Forma's server program, `forma-3d-mcp`, on PATH, or its full path in
// the FORMA_MCP environment variable. Nothing else in the project needs it.

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';

const quiet = process.argv.includes('--quiet');
const [source, ...wants] = process.argv.slice(2).filter((a) => a !== '--quiet');
if (!source) { console.error('usage: node tools/forma.mjs <source.forma> [part=out.glb ...]'); process.exit(2); }

const server = spawn(process.env.FORMA_MCP || 'forma-3d-mcp', [], { stdio: ['pipe', 'pipe', 'inherit'] });
server.on('error', (e) => { console.error(`could not start Forma: ${e.message}`); process.exit(1); });

let nextId = 1, buffer = '';
const waiting = new Map();
server.stdout.on('data', (chunk) => {
  buffer += chunk;
  for (let nl; (nl = buffer.indexOf('\n')) >= 0;) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  }
});
const send = (obj) => server.stdin.write(JSON.stringify(obj) + '\n');
const request = (method, params) => new Promise((done) => { const id = nextId++; waiting.set(id, done); send({ jsonrpc: '2.0', id, method, params }); });
async function call(name, args) {
  const reply = await request('tools/call', { name, arguments: args });
  const text = reply.error ? reply.error.message : (reply.result.content || []).map((c) => c.text || '').join('\n');
  return { text, failed: !!reply.error || !!reply.result.isError || text.startsWith('ERR') };
}

await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'argent-frame-x-tools', version: '1' } });
send({ jsonrpc: '2.0', method: 'notifications/initialized' });

// Several GLBs as one: every mesh kept as it is, materials shared by name.
function mergeGlbs(files) {
  const out = { asset: { version: '2.0', generator: 'forma, merged by tools/forma.mjs' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], buffers: [{ byteLength: 0 }], bufferViews: [], accessors: [] };
  const bins = [];
  let size = 0;
  for (const file of files) {
    const glb = readFileSync(file), jsonLen = glb.readUInt32LE(12);
    const json = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
    const binAt = 20 + jsonLen, bin = glb.subarray(binAt + 8, binAt + 8 + glb.readUInt32LE(binAt));
    const view0 = out.bufferViews.length, acc0 = out.accessors.length;
    for (const v of json.bufferViews) out.bufferViews.push({ ...v, buffer: 0, byteOffset: (v.byteOffset || 0) + size });
    for (const a of json.accessors) out.accessors.push({ ...a, bufferView: a.bufferView + view0 });
    const mat = (json.materials || []).map((m) => {
      let i = out.materials.findIndex((have) => have.name === m.name);
      if (i < 0) { i = out.materials.length; out.materials.push(m); }
      return i;
    });
    for (const mesh of json.meshes) {
      out.scenes[0].nodes.push(out.nodes.length);
      out.nodes.push({ mesh: out.meshes.length });
      out.meshes.push({ primitives: mesh.primitives.map((p) => ({ ...p, indices: p.indices + acc0, material: mat[p.material], attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [k, i + acc0])) })) });
    }
    const padded = Buffer.alloc(Math.ceil(bin.length / 4) * 4);
    bin.copy(padded);
    bins.push(padded);
    size += padded.length;
  }
  out.buffers[0].byteLength = size;
  let text = Buffer.from(JSON.stringify(out), 'utf8');
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12), th = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8);
  th.writeUInt32LE(text.length, 0); th.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(size, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, th, text, bh, ...bins]);
}

// The source is evaluated one statement at a time, so one bad shape is named
// and the rest are still made.
let failed = false;
const statements = [];
for (const line of readFileSync(source, 'utf8').split('\n')) {
  if (/^[A-Za-z_]\w*\s*=/.test(line)) statements.push(line);
  else if (statements.length && line.trim() && !line.startsWith('#')) statements[statements.length - 1] += '\n' + line;
}
const bad = new Set();
for (const code of statements) {
  const name = code.slice(0, code.indexOf('=')).trim();
  const made = await call('eval', { code });
  if (made.failed) { console.log(`${name}: ${made.text.split('\n')[0]}`); bad.add(name); failed = true; continue; }
  if (!quiet) console.log(made.text.split('\n').filter((l) => l.startsWith(`- ${name}:`)).join('\n'));
  const warn = made.text.split('\n').filter((l) => l.startsWith('WARN')).join(' | ').split(' | ').find((w) => w.includes(`'${name}'`));
  if (warn && !quiet) console.log(warn.replace(/^WARN: /, ''));
}
{
  const scratch = mkdtempSync(join(tmpdir(), 'forma-'));
  for (const want of wants) {
    const [names, path] = want.split('=');
    const list = names.split('+').filter((n) => !bad.has(n));
    if (list.length === 1) {
      const out = await call('export', { part: names, path: resolve(path) });
      console.log(`${names} -> ${path}: ${out.text.split('\n')[0]}`);
      failed = failed || out.failed;
      continue;
    }
    const files = [];
    for (const part of list) {
      const file = join(scratch, `${part}.glb`);
      const out = await call('export', { part, path: file });
      if (out.failed) { console.log(`${part}: ${out.text.split('\n')[0]}`); failed = true; } else files.push(file);
    }
    const glb = mergeGlbs(files);
    writeFileSync(resolve(path), glb);
    console.log(`${list.length} parts -> ${path}: ${Math.round(glb.length / 1024)} KB`);
  }
  rmSync(scratch, { recursive: true, force: true });
}
server.stdin.end();
server.kill();
process.exit(failed ? 1 : 0);
