// comms.js — the radio: what is being said while the mech is flown, and what
// is waiting to be. The words are story.js's; this says when. A call is laid
// on the path (stage.js, say(): it arrives as an event of type 'say') or said
// at a moment in a fight (an event the simulation makes, named by the call's
// `on`). One line at a time; the others wait their turn, and one that has
// waited too long is stale and is dropped, so the radio never runs behind
// what is happening. The radio needs power: with the mech's out, what would
// have been said is lost. It reads the simulation and never changes it.
// No three.js and no DOM, so the check can run it.

import { CALLS, CAST, lineTime } from './story.js';

export const STALE = 6;       // seconds a call may wait before it is dropped
export const LOG = 6;         // lines kept for the pause card

// Counting the simulation's events, for what is said or shown "at the second
// relay" or "the first time after the phase turns": comms and scenes both.
export function createTally() { return { seen: {}, hits: {} }; }
// Is this event the entry's moment? entry: { id, on, nth, where, after }.
// To be asked once of each entry for each event, before note() is told of it.
export function isMoment(tally, entry, e) {
  if (entry.on !== e.type) return false;
  if (entry.where) for (const k in entry.where) if (e[k] !== entry.where[k]) return false;
  if (entry.after && !tally.seen[entry.after]) return false;
  const n = tally.hits[entry.id] = (tally.hits[entry.id] || 0) + 1;
  return n === (entry.nth || 1);
}
export function note(tally, e) { tally.seen[e.type] = (tally.seen[e.type] || 0) + 1; }

export function createComms(stageNumber) {
  const calls = CALLS.filter((c) => c.stage === stageNumber);
  return {
    stage: stageNumber,
    byId: new Map(calls.map((c) => [c.id, c])),
    moments: calls.filter((c) => c.on),
    tally: createTally(),
    said: new Set(),          // the calls that have had their turn, said or lost
    due: [],                  // those whose moment has come, with a delay still to run: { call, t, fight }
    queue: [],                // those waiting their turn: { call, waited, fight }
    now: null,                // the line being said: { call, i, who, heading, tone, text, machine, t, dur }
    log: [],                  // the last few said, newest last: { who, heading, tone, text }
  };
}

function take(comms, call, sim) {
  if (!call || comms.said.has(call.id)) return;
  comms.said.add(call.id);
  // With the power out the radio is dark, and what would have been said is lost.
  if (sim && sim.player && !sim.player.power) return;
  const entry = { call, waited: 0, t: call.delay || 0, fight: !!sim && sim.mode !== 'path' };
  (entry.t > 0 ? comms.due : comms.queue).push(entry);
}

// The events of one step of the simulation (or one made up by the page: the
// last picture is 'ending').
export function hear(comms, events, sim) {
  for (const e of events) {
    if (e.type === 'say') take(comms, comms.byId.get(e.id), sim);
    else for (const c of comms.moments) if (!comms.said.has(c.id) && isMoment(comms.tally, c, e)) take(comms, c, sim);
    note(comms.tally, e);
  }
}

function begin(comms, call, i) {
  const [who, text] = call.lines[i], cast = CAST[who];
  comms.now = { call, i, who, heading: cast.heading, tone: cast.tone, text, machine: !!cast.machine, t: 0, dur: lineTime(text) };
  comms.log.push({ who, heading: cast.heading, tone: cast.tone, text });
  while (comms.log.length > LOG) comms.log.shift();
  return comms.now;
}

// dt seconds on. power: the mech's is on; red: the HUD's warning box is red
// (an attack is winding up), and a call made in a fight waits until it is not.
// Returns the line that begins in this step, if one does.
export function stepComms(comms, dt, { power = true, red = false } = {}) {
  for (let i = comms.due.length - 1; i >= 0; i--) {
    const d = comms.due[i];
    d.t -= dt;
    if (d.t <= 0) { comms.due.splice(i, 1); comms.queue.push(d); }
  }
  if (!power) { comms.now = null; comms.queue.length = 0; return null; }
  const now = comms.now;
  if (now) {
    now.t += dt;
    if (now.t < now.dur) { age(comms, dt, red); return null; }
    // The rest of an exchange follows at once.
    if (now.i + 1 < now.call.lines.length) return begin(comms, now.call, now.i + 1);
    comms.now = null;
  }
  age(comms, dt, red);
  const head = comms.queue[0];
  if (!head || (head.fight && red)) return null;
  comms.queue.shift();
  return begin(comms, head.call, 0);
}

// Those waiting grow stale (but not one that is only waiting for a wind-up to be over).
function age(comms, dt, red) {
  for (let i = comms.queue.length - 1; i >= 0; i--) {
    const q = comms.queue[i];
    if (!(q.fight && red)) q.waited += dt;
    if (q.waited > STALE && !q.call.keep) comms.queue.splice(i, 1);
  }
}

// Nothing being said, and nothing to come.
export function idle(comms) { return !comms.now && !comms.queue.length && !comms.due.length; }
