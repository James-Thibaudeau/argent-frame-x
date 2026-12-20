// story.mjs — prints the whole script in the order the game says it, to be read
// through as one piece: each stage's name and orders, then its scenes and
// calls (src/story.js), each with its moment or where it is laid on the path
// (say() in src/stage.js).
//
//   node tools/story.mjs        every stage
//   node tools/story.mjs 4      stage 4 only

import { makeStage } from '../src/stage.js';
import { CAST, ORDERS, CALLS, SCENES, SEQUENCE } from '../src/story.js';

const wrap = (text, width = 76, indent = '  ') => {
  const out = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) { out.push(indent + line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(indent + line);
  return out.join('\n');
};

// The moment a call or scene waits for, in words.
function moment(e) {
  const parts = [e.on];
  if (e.nth && e.nth > 1) parts.push(`the ${e.nth}${['', 'st', 'nd', 'rd'][e.nth] || 'th'}`);
  if (e.where) parts.push(`where ${Object.entries(e.where).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (e.after) parts.push(`after ${e.after}`);
  if (e.delay) parts.push(`${e.delay} s on`);
  if (e.keep) parts.push('kept');
  return parts.join(', ');
}

const say = (who, text) => `  ${CAST[who] ? CAST[who].heading : who}: ${text}`;

function printStage(n) {
  const st = makeStage(n), at = new Map(st.cues.filter((q) => q.type === 'say').map((q) => [q.id, q.at]));
  const out = [`STAGE ${n}: ${st.name.toUpperCase()}`, '', 'ORDERS', wrap(ORDERS[n]), ''];
  for (const id of SEQUENCE[n] || []) {
    const scene = SCENES.find((s) => s.id === id), call = CALLS.find((c) => c.id === id);
    if (scene) {
      out.push(`SCENE ${id} (on ${moment(scene)})`);
      if (scene.caption) out.push(`  [${scene.caption}]`);
      for (const b of scene.beats) out.push(b.say ? say(...b.say) : `  (Nothing.)`);
    } else if (call) {
      const where = call.on !== undefined ? `on ${moment(call)}` : at.has(id) ? `at ${at.get(id)}` : 'NOT LAID';
      out.push(`RADIO ${id} (${where})`);
      for (const [who, text] of call.lines) out.push(say(who, text));
    } else out.push(`?? ${id}: no such call or scene`);
    out.push('');
  }
  return out.join('\n');
}

const arg = process.argv[2];
const stages = arg ? [Number(arg)] : Object.keys(SEQUENCE).map(Number);
if (stages.some((n) => !SEQUENCE[n])) { console.error(`there is no stage ${arg}`); process.exit(1); }
console.log(stages.map(printStage).join('\n'));
