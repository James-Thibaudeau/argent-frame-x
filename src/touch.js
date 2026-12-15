// touch.js — the on-screen controls for a touch screen (#touch in
// index.html): a stick that comes up under the left thumb, and by the right
// thumb a rocker (throttle; climb and dive in the arena), the dash button, the
// lasers button and the fire button, with fullscreen, camera and pause buttons above. They hold
// the same { x, y, throttle, fire, lasers, dash, lock } the keys do, and `auto`: the mech
// firing by itself, which a tap on the fire button stops and starts. Holding
// that button charges a shot. There is no button for the blade: while `auto`
// is on, the mech swings it at whatever comes in reach. input.js adds them in.
// The dash button is also a gauge: it dims and sweeps back as the dash
// recovers, and the ring round it is the boost that is left. The lasers button
// is one too: the ring round it fills with a piece for each lock. Against a
// boss made of parts there is one more, which moves the lock from part to part.
// With the mech's power out (src/power.js) what has gone with it is dark, and
// in the arena the upper half of the rocker is the jump.

import { stickVector, rockerLabel, dashGauge, lockGauge, lockDashes, fullscreenLabel } from './controls.js';

const REACH = 54;          // px from the stick's centre to full deflection
const TAP = 250;           // ms: the fire button let go sooner than this was a tap, not a hold

// A finger that slides off a control still belongs to it until it lifts.
function capture(el, id) { try { el.setPointerCapture(id); } catch { /* that pointer has already gone */ } }

// The button that fills the screen with the game. It is only there where the
// browser can do it (an iPhone cannot), and follows the browser's own word for
// whether it has, since a swipe or the back button also leaves.
function fullscreenButton(btn) {
  const page = document.documentElement;
  const enter = page.requestFullscreen || page.webkitRequestFullscreen;
  const leave = document.exitFullscreen || document.webkitExitFullscreen;
  btn.hidden = !(enter && leave && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
  if (btn.hidden) return;
  const isOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  async function toggle() {
    try {
      if (isOn()) { await leave.call(document); return; }
      await enter.call(page, { navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');   // let go again by the browser on leaving
    } catch { /* refused: the game plays on as it was */ }
  }
  // On the way up, not down: a browser does not count a finger landing as
  // leave to go fullscreen. Not 'click' either, which a second finger never
  // makes while the first is on the stick.
  btn.addEventListener('pointerup', (e) => {
    const r = btn.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) toggle();
  });
  function show() { btn.classList.toggle('on', isOn()); btn.setAttribute('aria-label', fullscreenLabel(isOn())); }
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, show);
  show();
}

export function createTouch(handlers = {}) {
  const $ = (id) => document.getElementById(id);
  const root = $('touch'), zone = $('stickZone'), base = $('stickBase'), knob = $('stickKnob');
  const rocker = $('rocker'), dashBtn = $('dashBtn'), laserBtn = $('laserBtn'), lockBtn = $('lockBtn'), fireBtn = $('fireBtn'), caption = $('rockerLabel');
  const state = { x: 0, y: 0, throttle: 0, fire: false, auto: false, lasers: false, dash: false, lock: false };
  let auto = true;         // the fire latch: on a touch screen the mech fires on its own
  let wanted = false, playing = false;

  // --- The stick: centred where the thumb lands, and dragged along if the
  // thumb goes past its edge, so a reversal never has far to travel.
  let stickId = null, ox = 0, oy = 0;
  const vec = { x: 0, y: 0 };
  function stickMove(e) {
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > REACH) {
      ox += dx * (1 - REACH / d); oy += dy * (1 - REACH / d);
      dx = e.clientX - ox; dy = e.clientY - oy;
    }
    stickVector(dx, dy, REACH, vec);
    state.x = vec.x; state.y = vec.y;
    base.style.left = `${ox}px`; base.style.top = `${oy}px`;
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }
  function stickEnd() {
    stickId = null;
    state.x = state.y = 0;
    base.classList.remove('held');
    base.style.left = base.style.top = '';      // back to its resting place
    knob.style.transform = '';
  }
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId; ox = e.clientX; oy = e.clientY;
    capture(zone, e.pointerId);
    base.classList.add('held');
    stickMove(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    zone.addEventListener(type, (e) => { if (e.pointerId === stickId) stickEnd(); });
  }

  // --- A button that is held: one finger owns it until that finger lifts.
  function hold(el, on, off) {
    let id = null;
    const end = (e) => { if (e.pointerId === id) { id = null; el.classList.remove('held'); off(e); } };
    el.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      capture(el, e.pointerId);
      el.classList.add('held');
      on(e);
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) on(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, end);
    return () => { if (id !== null) { id = null; el.classList.remove('held'); off(); } };
  }
  // The rocker is one piece: its upper half is up, its lower half down, and a
  // thumb can slide from one to the other without lifting.
  const dropRocker = hold(rocker, (e) => {
    const r = rocker.getBoundingClientRect();
    state.throttle = e.clientY < r.top + r.height / 2 ? 1 : -1;
    rocker.classList.toggle('up', state.throttle > 0);
    rocker.classList.toggle('down', state.throttle < 0);
  }, () => { state.throttle = 0; rocker.classList.remove('up', 'down'); });
  const dropDash = hold(dashBtn, () => { state.dash = true; }, () => { state.dash = false; });
  const dropLasers = hold(laserBtn, () => { state.lasers = true; }, () => { state.lasers = false; });
  const dropLock = hold(lockBtn, () => { state.lock = true; }, () => { state.lock = false; });

  // The fire button: held, it is the trigger (which charges a shot); let go
  // again quickly, it was a tap, and switches the mech's own firing off or on.
  function showFire() { fireBtn.classList.toggle('on', auto); fireBtn.setAttribute('aria-pressed', String(auto)); }
  let fireAt = 0;
  const dropFire = hold(fireBtn, (e) => { if (!state.fire) { state.fire = true; fireAt = e.timeStamp; } }, (e) => {
    state.fire = false;
    if (e && e.type === 'pointerup' && e.timeStamp - fireAt < TAP) { auto = !auto; showFire(); }
  });
  showFire();
  $('pauseBtn').addEventListener('pointerdown', () => handlers.pause?.());
  $('camBtn').addEventListener('pointerdown', () => handlers.camera?.());
  fullscreenButton($('fullBtn'));

  // --- The gauges on the dash and lasers buttons, drawn as the HUD is: from the simulation,
  // and only what has changed.
  const sweep = $('dashSweep'), ring = $('boostRing');
  const gauge = {}, locks = {}, drawn = { ready: -1, boost: -1 };
  const arc = (el, key) => {
    const v = Math.round(gauge[key] * 100);
    if (drawn[key] !== v) { drawn[key] = v; el.style.strokeDasharray = `${v} 100`; }
  };
  function update(p) {
    if (root.hidden) return;
    dashGauge(p, gauge);
    arc(sweep, 'ready'); arc(ring, 'boost');
    dashBtn.classList.toggle('cool', gauge.ready < 1);
    dashBtn.classList.toggle('low', gauge.low);
    dashBtn.classList.toggle('boosting', p.boosting);
    lockGauge(p, locks);
    const key = `${locks.locks}/${locks.max}`;
    if (drawn.locks !== key) {
      drawn.locks = key;
      $('lockTrack').style.strokeDasharray = lockDashes(locks.max, locks.max);
      $('lockRing').style.strokeDasharray = lockDashes(locks.locks, locks.max);
      laserBtn.classList.toggle('armed', locks.locks > 0);
      laserBtn.classList.toggle('full', locks.full);
    }
    laserBtn.classList.toggle('cool', locks.ready < 1);
    if (drawn.power !== p.power) { drawn.power = p.power; root.classList.toggle('dark', !p.power); }
  }

  // A long press must not bring up the browser's menu over the game.
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  function release() { if (stickId !== null) stickEnd(); dropRocker(); dropDash(); dropLasers(); dropLock(); dropFire(); }
  function refresh() {
    const show = wanted && playing;
    if (root.hidden === !show) return;
    root.hidden = !show;
    if (!show) release();
  }

  return {
    // The mech as it is now (sim.player), for the gauges on the buttons.
    update,
    // What the screen is holding. Nothing, while the controls are not up.
    read() { state.auto = auto && !root.hidden; return state; },
    // Up only while a touch screen is the device in use...
    use(on) { wanted = on; refresh(); },
    // ...and only during play: the cards have their own buttons.
    setPlaying(on) { playing = on; refresh(); },
    // Is it a boss made of parts? Then there is a lock to move.
    setParts(on) { if (lockBtn.hidden === !on) return; lockBtn.hidden = !on; if (!on) dropLock(); },
    // The rocker's job changes with the view: 'path' | 'side' | 'arena', or
    // 'foot', the arena with the power out; held at a fight on the path
    // ('held') it has none.
    setView(view) { root.classList.toggle('arena', view === 'arena' || view === 'foot'); root.classList.toggle('foot', view === 'foot'); root.classList.toggle('held', view === 'held'); const t = rockerLabel(view); if (caption.textContent !== t) caption.textContent = t; },
  };
}
