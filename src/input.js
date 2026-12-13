// input.js — keyboard and gamepad, read into one plain object per step:
// { x, y, throttle, fire, dash }. One-off keys (camera, restart, pause...)
// go to the handlers passed in.

const DEAD = 0.16;
const dz = (v) => (Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD));

export function createInput(handlers = {}) {
  const down = new Set();
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyJ', 'KeyK', 'Space',
    'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    handlers.any?.();
    if (e.code === 'KeyC') handlers.camera?.();
    else if (e.code === 'KeyR') handlers.restart?.();
    else if (e.code === 'KeyP' || e.code === 'Escape') handlers.pause?.();
    else if (e.code === 'KeyM') handlers.mute?.();
    else if (e.code === 'KeyB') handlers.autopilot?.();
    else if (e.code === 'KeyV') handlers.arenaSwap?.();
    else if (/^Digit[1-9]$/.test(e.code)) handlers.jump?.(Number(e.code.slice(5)) - 1);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  window.addEventListener('pointerdown', () => handlers.any?.());

  const state = { x: 0, y: 0, throttle: 0, fire: false, dash: false };
  let padButtons = [];

  function read() {
    const k = (c) => (down.has(c) ? 1 : 0);
    let x = k('KeyD') - k('KeyA');
    let y = k('KeyW') - k('KeyS');
    let throttle = (k('ArrowUp') || k('KeyE')) - (k('ArrowDown') || k('KeyQ'));
    let fire = !!(k('Space') || k('KeyJ'));
    let dash = !!(k('ShiftLeft') || k('ShiftRight') || k('KeyK'));

    // Gamepad: left stick moves, triggers (or right stick) throttle,
    // A / right bumper fires, B / X / left bumper dashes.
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const b = (i) => (pad.buttons[i] ? pad.buttons[i].value : 0);
      x += dz(pad.axes[0] || 0);
      y -= dz(pad.axes[1] || 0);
      throttle += b(7) - b(6) - dz(pad.axes[3] || 0);
      fire = fire || b(0) > 0.5 || b(5) > 0.5;
      dash = dash || b(1) > 0.5 || b(2) > 0.5 || b(4) > 0.5;
      // Start pauses, Select toggles the camera.
      const now = pad.buttons.map((q) => q.pressed);
      if (now[9] && !padButtons[9]) handlers.pause?.();
      if (now[8] && !padButtons[8]) handlers.camera?.();
      if (now.some(Boolean) && !padButtons.some(Boolean)) handlers.any?.();
      padButtons = now;
      break;
    }

    state.x = Math.max(-1, Math.min(1, x));
    state.y = Math.max(-1, Math.min(1, y));
    state.throttle = Math.max(-1, Math.min(1, throttle));
    state.fire = fire; state.dash = dash;
    return state;
  }

  return { read };
}
