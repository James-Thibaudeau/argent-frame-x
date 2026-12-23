// input.js — keyboard, gamepad and touch screen, read into one plain object
// per step: { x, y, throttle, fire, auto, lasers, blade, autoBlade, dash, lock }.
// `fire` is the button held down; `auto` is a touch screen's mech firing by
// itself, and `autoBlade` its blade swinging by itself. One-off keys (camera, restart,
// pause...) go to the handlers passed in, as do the things a list on a card
// needs: menu(-1 or 1) to move up or down it, side(-1 or 1) to move left or
// right, and confirm() to take what is chosen; and hangar(), stages() and
// options(), to open the hangar, the stage menu and the options (which options()
// leaves as well, and back()), which answer true if they did (the press
// then does nothing else); and tap(), for a press of the screen or the mouse
// anywhere, which a cutscene takes for the fire control. It also keeps track of which device
// was used last, so the game can name the right buttons: `device` is
// { kind: 'keyboard' | 'gamepad' | 'touch', pad: whose gamepad }, and
// handlers.device is called when it changes.

import { PAD, padFamily, createTriggers } from './controls.js';
import { createTouch } from './touch.js';

const DEAD = 0.16;
const dz = (v) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));

export function createInput(handlers = {}) {
  const down = new Set();
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyJ', 'KeyK', 'KeyI', 'KeyG', 'KeyL', 'KeyF', 'KeyU', 'Space',
    'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  let playing = false;         // Tab is only the game's while it is being played: on the cards it moves between buttons

  const touch = createTouch({ pause: () => handlers.pause?.(), camera: () => handlers.camera?.() });

  // A phone or tablet starts on its touch controls; anything else on the keys.
  const device = { kind: window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard', pad: 'generic' };
  function show() {
    document.body.dataset.device = device.kind;
    touch.use(device.kind === 'touch');
  }
  function use(kind, pad = device.pad) {
    if (device.kind === kind && device.pad === pad) return;
    device.kind = kind; device.pad = pad;
    show();
    handlers.device?.(device);
  }
  show();

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (GAME_KEYS.has(e.code) || (e.code === 'Tab' && playing)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    use('keyboard');
    if (e.code === 'KeyH' && handlers.hangar?.()) return;
    if (e.code === 'KeyT' && handlers.stages?.()) return;
    if (e.code === 'KeyO' && handlers.options?.()) return;
    handlers.any?.();
    if (e.code === 'KeyW' || e.code === 'ArrowUp') handlers.menu?.(-1);
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') handlers.menu?.(1);
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') handlers.side?.(-1);
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') handlers.side?.(1);
    else if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'Enter') handlers.confirm?.();
    if (e.code === 'KeyC') handlers.camera?.();
    else if (e.code === 'KeyR') handlers.restart?.();
    else if (e.code === 'KeyP' || e.code === 'Escape') handlers.pause?.();
    else if (e.code === 'KeyM') handlers.mute?.();
    else if (e.code === 'KeyB') handlers.autopilot?.();
    else if (e.code === 'KeyV') handlers.arenaSwap?.();
    else if (e.code === 'KeyO') handlers.power?.();
    else if (/^Digit[0-9]$/.test(e.code)) handlers.jump?.(Number(e.code.slice(5)) - 1);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') use('touch');   // a mouse click says nothing either way
    handlers.any?.();
    handlers.tap?.();           // in a cutscene a tap anywhere is the fire control
  });
  // Browsers only let sound start from a finger lifting, not from it landing.
  window.addEventListener('pointerup', () => handlers.gesture?.());

  const state = { x: 0, y: 0, throttle: 0, fire: false, auto: false, lasers: false, blade: false, autoBlade: false, dash: false, lock: false };
  const triggers = createTriggers();
  let running = false;         // the mech is running the street, where a gamepad's triggers jump and slide
  let padIndex = -1, padButtons = [], padBusy = false, padMenu = 0, padSide = 0;

  // A gamepad is in use while a button is down or a stick is well over.
  // Sticks only count in the standard layout: elsewhere an axis may be a
  // trigger that rests at full.
  function busy(pad) {
    if (pad.buttons.some((q) => q.pressed)) return true;
    return pad.mapping === 'standard' && pad.axes.slice(0, 4).some((v) => Math.abs(v) > 0.5);
  }

  function read() {
    const k = (c) => (down.has(c) ? 1 : 0);
    let x = k('KeyD') - k('KeyA');
    let y = k('KeyW') - k('KeyS');
    let throttle = (k('ArrowUp') || k('KeyE')) - (k('ArrowDown') || k('KeyQ'));
    let fire = !!(k('Space') || k('KeyJ'));
    let lasers = !!(k('KeyI') || k('KeyG'));
    let blade = !!(k('KeyL') || k('KeyF'));
    let dash = !!(k('ShiftLeft') || k('ShiftRight') || k('KeyK'));
    let lock = !!(k('Tab') || k('KeyU'));

    // Gamepad: left stick moves, triggers (or right stick) throttle (running the
    // street the triggers jump and slide, and the left stick only steers), bottom
    // face button / right bumper fires, top face button launches the lasers,
    // left face button swings the blade, right face button / left bumper
    // dashes, and the right stick pressed in moves the lock on. With more than
    // one connected, the one last touched flies.
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const q of pads) {
      if (!q || !q.connected) continue;
      if (q.index === padIndex) pad = q;
      else if (busy(q)) { pad = q; padIndex = q.index; padButtons = []; padBusy = false; padMenu = padSide = 0; break; }
    }
    if (!pad) padIndex = -1;
    else {
      const b = (i) => (pad.buttons[i] ? pad.buttons[i].value : 0);
      x += dz(pad.axes[0] || 0);
      const pull = triggers(running, b(PAD.FASTER), b(PAD.SLOWER));
      y += running ? pull.y : -dz(pad.axes[1] || 0);
      throttle += pull.throttle - dz(pad.axes[3] || 0);
      fire = fire || b(PAD.FIRE) > 0.5 || b(PAD.FIRE_B) > 0.5;
      lasers = lasers || b(PAD.LASERS) > 0.5;
      blade = blade || b(PAD.BLADE) > 0.5;
      dash = dash || b(PAD.DASH) > 0.5 || b(PAD.DASH_B) > 0.5;
      lock = lock || b(PAD.LOCK) > 0.5;
      // Taking it up again switches the prompts over to its buttons.
      const nowBusy = busy(pad);
      if (nowBusy && !padBusy) use('gamepad', padFamily(pad.id));
      padBusy = nowBusy;
      const now = pad.buttons.map((q) => q.pressed);
      if (now[PAD.PAUSE] && !padButtons[PAD.PAUSE]) handlers.start?.();
      // The camera button may open the stage menu, the top face button the
      // hangar and the left one the options, which the right one leaves; if one
      // does, that is all it does.
      const menuUp = now[PAD.CAMERA] && !padButtons[PAD.CAMERA] && handlers.stages?.();
      if (!menuUp && now[PAD.CAMERA] && !padButtons[PAD.CAMERA]) handlers.camera?.();
      const took = menuUp || now[PAD.RESTART] && !padButtons[PAD.RESTART] && handlers.menuRestart?.()
        || now[PAD.OPTIONS] && !padButtons[PAD.OPTIONS] && handlers.options?.() || now[PAD.BACK] && !padButtons[PAD.BACK] && handlers.back?.();
      if (!took && now.some(Boolean) && !padButtons.some(Boolean)) handlers.any?.();
      if (now[PAD.FIRE] && !padButtons[PAD.FIRE]) handlers.confirm?.();
      // Up and down a list: the d-pad, or the stick pushed well over.
      const sy = pad.mapping === 'standard' ? pad.axes[1] || 0 : 0;
      const menu = now[PAD.UP] || sy < -0.6 ? -1 : now[PAD.DOWN] || sy > 0.6 ? 1 : 0;
      if (menu && menu !== padMenu) handlers.menu?.(menu);
      padMenu = menu;
      const sx = pad.mapping === 'standard' ? pad.axes[0] || 0 : 0;
      const side = now[PAD.LEFT] || sx < -0.6 ? -1 : now[PAD.RIGHT] || sx > 0.6 ? 1 : 0;
      if (side && side !== padSide) handlers.side?.(side);
      padSide = side;
      padButtons = now;
    }

    const t = touch.read();
    x += t.x; y += t.y; throttle += t.throttle;
    fire = fire || t.fire; lasers = lasers || t.lasers; dash = dash || t.dash; lock = lock || t.lock;

    state.x = Math.max(-1, Math.min(1, x));
    state.y = Math.max(-1, Math.min(1, y));
    state.throttle = Math.max(-1, Math.min(1, throttle));
    state.fire = fire; state.auto = t.auto; state.lasers = lasers; state.dash = dash; state.lock = lock;
    // A touch screen has no blade button: the latch that fires the rifle swings it.
    state.blade = blade; state.autoBlade = t.auto;
    return state;
  }

  return { read, device, use, setPlaying(on) { playing = on; touch.setPlaying(on); }, setRunning(on) { running = on; }, setView: touch.setView, setParts: touch.setParts, showPlayer: touch.update };
}
