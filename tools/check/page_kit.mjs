// page_kit.mjs — src/main.js run in Node, for the check's areas that are about
// what follows what on the page: the cards, the last picture, the credits. The
// rules it runs are the game's own; the picture, the sound, the HUD and the
// controls are stand-ins that draw nothing and write down what they were told.
//
//   const page = await openPage({ search: '?stage=6', save });
//   page.held = (sim) => pilot(sim);      what is held down, asked at every frame
//   page.go(1, () => page.game.mode === 'over');
//   page.press.pause();                   any of the handlers input.js calls

import { registerHooks } from 'node:module';

import { CFG } from '../../src/config.js';
import { NONE } from './kit.mjs';

const STANDINS = { './render.js': 'createView', './input.js': 'createInput', './hud.js': 'createHud', './audio.js': 'createAudio' };
let standins = null, opened = 0;
globalThis.standin = (name, args) => standins[name](...args);
registerHooks({
  resolve(what, context, next) {
    const name = /\/src\/main\.js\?/.test(context.parentURL || '') && STANDINS[what];
    return name ? { url: `standin:${name}`, shortCircuit: true } : next(what, context);
  },
  load(url, context, next) {
    if (!url.startsWith('standin:')) return next(url, context);
    const name = url.slice('standin:'.length);
    return { format: 'module', source: `export const ${name} = (...args) => globalThis.standin('${name}', args);`, shortCircuit: true };
  },
});

// save: what the browser had kept, or null. size: what the credits measure.
export async function openPage({ search = '', save = null, size = { view: 700, text: 1300, dots: 1 } } = {}) {
  const kept = new Map(save ? [[save.key, JSON.stringify(save.data)]] : []);
  const page = {
    game: null, press: null, held: () => NONE, size,
    cards: [],                   // every card put up, by name; null: none
    result: null,                // what the last result card was handed
    options: null,               // ...and the last options card
    buttons: null,               // what the HUD's own buttons do
    roll: null, line: null,      // the credits and the radio's line, as last told to the HUD
    sound: null,                 // what the sound was last told of the moment
    kept: () => [...kept.values()][0] || null,
    // On by whole steps of the simulation, up to so many seconds, or until done().
    go(seconds, done = () => false) {
      for (let n = Math.round(seconds / CFG.STEP); n > 0 && !done(); n--) { clock += CFG.STEP * 1000; page.game.advance(CFG.STEP); }
      return done();
    },
  };
  let clock = 1000;
  const nothing = () => {};
  standins = {
    createView: async () => ({ bossScreen: null, consume: nothing, render: nothing, post: { quality: { name: 'high' }, tier: (g) => g, choose: nothing }, dress: nothing }),
    createInput(press) {
      page.press = press;
      return { device: { kind: 'keyboard' }, read: () => page.held(page.game.sim), setPlaying: nothing, setParts: nothing, setRunning: nothing, setView: nothing, showPlayer: nothing };
    },
    createHud: () => ({
      update: nothing, consume: nothing, reset: nothing, controls: nothing, scene: nothing, refuse: nothing, red: () => false, clear: () => 0, stageColumns: () => 1,
      card(kind, sim, more) { page.cards.push(kind); if (kind === 'clear' || kind === 'dead') page.result = more; if (kind === 'options') page.options = more; },
      actions(does) { page.buttons = does; },
      comms(line) { page.line = line; },
      credits(roll) { page.roll = roll; },
      creditsSize: () => page.size,
    }),
    createAudio: () => ({ start: nothing, consume: nothing, toggleMute: nothing, update(now) { page.sound = now; } }),
  };
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('performance', { now: () => clock });
  set('requestAnimationFrame', nothing);
  set('document', { getElementById: () => null });
  set('window', {
    location: { search, pathname: '/', replace: nothing }, history: { replaceState: nothing },
    localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) },
  });
  await import(`../../src/main.js?opened=${++opened}`);
  page.game = globalThis.window.argent;
  return page;
}
