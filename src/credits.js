// credits.js — the credits: what they say, and how they roll. They come after
// the last picture and before the result (main.js), and again from the
// options once the game has been finished. The words are the story's cast
// (story.js), the stages' names (stage.js) and what the game is made with; the
// roll is one column of text going up at one speed, in whole dots of the
// screen, so that it is even and never blurred. hud.js lays it out.
// No three.js and no DOM, so the check can run it.

import { CAST } from './story.js';
import { STAGE_NAMES } from './stage.js';
import { stepSkip } from './scene.js';

// Who made the game, as they asked to be named in the credits: theirs to
// change. Empty, the credits show nothing in its place, not even a heading.
export const MAKER = 'James Thibaudeau';

// What the game is made with: the two libraries in index.html's import map,
// each under the licence it comes with, and what the enemies and bosses are
// modelled in. The type is whatever the player's own system has, so there is no
// font to name.
export const MADE_WITH = [
  { name: 'three.js', note: 'The picture · MIT licence' },
  { name: 'Tone.js', note: 'The music · MIT licence' },
  { name: 'Forma', note: 'The enemies and bosses' },
];

// The credits' parts, in order: { kind, heading, rows }, a row being { lead (in
// its `tone`, one of the radio's), name, note }, each of them only if it has one.
export function credits(maker = MAKER) {
  const by = maker.trim();
  return [
    { kind: 'title', heading: 'Argent Frame X', rows: [{ note: 'High-speed mech action' }] },
    ...(by ? [{ kind: 'maker', heading: 'A game by', rows: [{ name: by }] }] : []),
    { kind: 'cast', heading: 'Cast', rows: Object.values(CAST).filter((c) => c.part).map((c) => ({ lead: c.heading, tone: c.tone, name: c.name, note: c.part })) },
    { kind: 'stages', heading: 'Stages', rows: STAGE_NAMES.map((name, i) => ({ lead: String(i + 1).padStart(2, '0'), name })) },
    { kind: 'made', heading: 'Made with', rows: MADE_WITH },
    { kind: 'end', heading: 'Thank you for playing', rows: [] },
  ];
}

// --- The roll ---------------------------------------------------------------------
// It takes ROLL_TIME, or as near as an even speed comes to it: a whole number
// of dots every sixtieth of a second, or one dot every second or third. The
// speeds are a factor of two apart at most, so it is ROLL_LEAST to ROLL_MOST
// seconds in a window of any size.
export const ROLL_LEAST = 30, ROLL_MOST = 60;
const ROLL_TIME = Math.sqrt(ROLL_LEAST * ROLL_MOST);
const SLOW = [1 / 4, 1 / 3, 1 / 2];
export function rollSpeed(way, dots) {
  const want = way * dots / (ROLL_TIME * 60), n = Math.max(1, Math.floor(want));
  return [...SLOW, n, n + 1].reduce((a, b) => (Math.abs(Math.log(b / want)) < Math.abs(Math.log(a / want)) ? b : a));
}

export function createRoll() {
  return {
    t: 0, y: 0,                  // seconds since it began, and how far up it has gone
    way: 0, dots: 1, step: 0,    // how far it is to go, the screen's dots to a pixel, and dots a sixtieth of a second
    skip: 0, held: { dash: true }, let: false,   // skipped as a scene is (stepSkip() in scene.js)
    done: false,
  };
}
// The window it rolls through is `view` high and its text `text`, in pixels,
// with `dots` of the screen's own to each. A window that changes size under it
// leaves it as far on as it was.
export function fitRoll(roll, { view, text, dots }) {
  const way = view + text;
  if (!(way > 0 && dots > 0) || (way === roll.way && dots === roll.dots)) return;
  const gone = roll.way ? Math.min(1, roll.t * roll.step * 60 / (roll.way * roll.dots)) : 0;
  roll.way = way; roll.dots = dots;
  roll.step = rollSpeed(way, dots);
  roll.t = gone * rollTime(roll);
  place(roll);
}
export const rollTime = (roll) => (roll.step ? roll.way * roll.dots / (roll.step * 60) : 0);
// The part of a dot added keeps a frame that comes a little early or late on
// the dot it was meant for.
function place(roll) {
  const n = roll.step, spare = n > 1 && n % 2 === 0 ? 0.5 : Math.min(1, n) / 4;
  roll.y = Math.min(roll.way, Math.floor(roll.t * n * 60 + spare) / roll.dots);
}
// On by dt. dash: the dash control, held to skip. Nothing rolls before it has been fitted.
export function stepRoll(roll, { dash = false } = {}, dt) {
  if (roll.done || !roll.way) return;
  roll.t += dt;
  place(roll);
  roll.done = stepSkip(roll, dash, dt) || roll.t >= rollTime(roll);
}
