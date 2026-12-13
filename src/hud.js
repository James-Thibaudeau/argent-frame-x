// hud.js — the DOM heads-up display (hull, weapon level, score, progress or
// the boss's bar, speed), the things that pop up over it (section names, the
// boss warning, pickup messages), the start screen (the title picture, which
// also covers the loading) and the launch briefing / pause / result card.
// The cards name the controls of whichever device is in use (controls()).

import { CFG } from './config.js';

const $ = (id) => document.getElementById(id);

export function createHud(stage) {
  const el = {
    hull: $('hull'), score: $('score'), mult: $('mult'), progress: $('progressFill'), section: $('section'),
    throttle: $('throttleFill'), setting: $('throttleSet'), speed: $('speed'), dash: $('dashFill'),
    boost: $('boostFill'), boostBar: $('boost'), throttleBox: $('throttleBox'),
    progressBox: $('progressBox'), arrow: $('bossArrow'),
    door: $('door'), doorInfo: $('doorInfo'), note: $('note'), flash: $('flash'),
    overlay: $('overlay'), title: $('title'), subtitle: $('subtitle'), prompt: $('prompt'), help: $('help'),
    kicker: $('kicker'), results: $('results'), rank: $('rank'), stats: $('stats'),
    keys: $('keys'), device: $('deviceName'), actions: $('actions'), resume: $('actResume'), restart: $('actRestart'),
    splash: $('splash'), splashPrompt: $('splashPrompt'), splashNote: $('splashNote'),
    hud: $('hud'), status: $('statusBox'), weapon: $('weapon'), weaponName: $('weaponName'),
    banner: $('banner'), bannerIndex: $('bannerIndex'), bannerName: $('bannerName'), warning: $('warning'), toasts: $('toasts'),
  };
  for (let i = 0; i < CFG.HULL; i++) el.hull.appendChild(document.createElement('i'));
  for (let i = 0; i < CFG.WEAPON_MAX; i++) el.weapon.appendChild(document.createElement('i'));
  const WEAPONS = ['', 'Pulse rifle', 'Twin rifles', 'Lance array'];
  // Showing an element again from the start of its animation.
  const replay = (node) => { node.hidden = true; void node.offsetWidth; node.hidden = false; };
  function toast(text, kind) {
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
    setTimeout(() => d.remove(), 1700);
  }
  // The gauge runs from the slowest setting up to a full boost at top throttle.
  const range = CFG.THROTTLE_MAX + CFG.BOOST_ADD - CFG.THROTTLE_MIN;

  const last = {};
  const set = (key, value, apply) => { if (last[key] !== value) { last[key] = value; apply(value); } };

  function update(sim, notes, bossScreen) {
    const p = sim.player;
    const arena = sim.mode === 'arena';
    set('hull', p.hull, (v) => {
      [...el.hull.children].forEach((c, i) => c.classList.toggle('on', i < v));
      el.hull.classList.toggle('low', v <= 2);
    });
    set('weapon', p.weapon, (v) => {
      [...el.weapon.children].forEach((c, i) => c.classList.toggle('on', i < v));
      el.weaponName.textContent = WEAPONS[v];
    });
    // A section's name comes up as you cross into it.
    if (!arena && sim.state === 'play') {
      set('sectionIndex', stage.sectionIndex(p.s), (v) => {
        el.bannerIndex.textContent = String(v + 1).padStart(2, '0');
        el.bannerName.textContent = stage.sections[v].name;
        replay(el.banner);
      });
    }
    set('score', Math.round(sim.score), (v) => { el.score.textContent = v.toLocaleString('en-US'); });
    set('mult', p.mult.toFixed(1), (v) => { el.mult.textContent = `x${v}`; });
    // In the arena the bar along the top is the boss's hit points, and the
    // speed gauge shows the mech's own speed (there is no throttle there).
    set('arena', arena, (v) => { el.progressBox.classList.toggle('boss', v); el.throttleBox.classList.toggle('arena', v); });
    const boss = sim.boss;
    const bar = arena ? (boss ? boss.hp / boss.maxHp : 0) : Math.min(1, p.s / stage.length);
    set('progress', Math.round(bar * 1000), (v) => { el.progress.style.width = `${v / 10}%`; });
    const label = arena ? (boss ? (boss.phase === 2 ? 'Boss · second phase' : 'Boss') : 'Boss destroyed') : stage.sections[stage.sectionIndex(p.s)].name;
    set('section', label, (v) => { el.section.textContent = v; });
    const fill = arena ? Math.min(1, p.speed / (CFG.ARENA_SPEED * CFG.ARENA_BOOST)) : (p.mult - CFG.THROTTLE_MIN) / range;
    set('throttle', Math.round(fill * 200), (v) => { el.throttle.style.height = `${v / 2}%`; });
    set('setting', Math.round(((p.throttle - CFG.THROTTLE_MIN) / range) * 200), (v) => { el.setting.style.bottom = `${v / 2}%`; });
    set('speed', Math.round(p.speed), (v) => { el.speed.textContent = v; });
    set('boost', Math.round(p.boost * 50), (v) => { el.boost.style.width = `${v * 2}%`; });
    set('boosting', p.boosting, (v) => { el.boostBar.classList.toggle('on', v); });
    set('dash', Math.round((1 - p.dashCd / CFG.DASH_COOLDOWN) * 50), (v) => { el.dash.style.width = `${v * 2}%`; });

    const door = sim.door && sim.door.distance > 0 ? sim.door : null;
    set('doorOn', !!door, (v) => { el.door.hidden = !v; });
    if (door) {
      // Will the mech get there before the gap is too small, at this speed?
      const obstacle = sim.obstacles.find((o) => o.closing);
      const left = obstacle.closing.time * (1 - door.k) * (1 - (CFG.PLAYER_RADIUS + 0.5) / obstacle.gw);
      const eta = door.distance / p.speed;
      const text = `${Math.round(door.distance)} m  ·  ${eta < left ? 'on course' : 'too slow: throttle up'}`;
      set('doorInfo', text, (v) => { el.doorInfo.textContent = v; });
    }
    // An arrow at the edge of the screen when the boss is out of view.
    const show = !!(bossScreen && bossScreen.show);
    set('arrowOn', show, (v) => { el.arrow.hidden = !v; });
    if (show) {
      const w = window.innerWidth, h = window.innerHeight, reach = Math.min(w, h) * 0.42;
      el.arrow.style.transform = `translate(${(bossScreen.x * reach).toFixed(0)}px, ${(-bossScreen.y * reach).toFixed(0)}px) rotate(${(-Math.atan2(bossScreen.y, bossScreen.x)).toFixed(3)}rad)`;
    }
    set('note', notes.join('\n'), (v) => { el.note.innerHTML = v.split('\n').join('<br>'); });
  }

  // Events from the simulation that have something to say.
  function consume(events) {
    for (const e of events) {
      if (e.type === 'hurt') flash();
      else if (e.type === 'arena') { el.banner.hidden = true; replay(el.warning); }
      else if (e.type === 'phase') toast('Second phase', 'phase');
      else if (e.type === 'pickup') {
        if (e.kind === 'power') toast(e.spare ? `Bonus ${CFG.POWER_SPARE_SCORE}` : `Arms up · ${WEAPONS[e.weapon]}`, 'power');
        else toast(e.spare ? `Bonus ${CFG.REPAIR_SPARE_SCORE}` : 'Hull mended', 'repair');
        el.status.classList.remove('gain'); void el.status.offsetWidth; el.status.classList.add('gain');
      }
    }
  }
  // Called when a run starts: nothing left over from the last one.
  function reset() {
    el.banner.hidden = el.warning.hidden = true;
    el.toasts.textContent = '';
    delete last.sectionIndex;
  }

  function flash() {
    el.flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => el.flash.classList.remove('on')));
  }

  // A letter for the run: the score, with something off for hull lost.
  function rank(sim) {
    const v = sim.score * (0.7 + 0.3 * sim.player.hull / CFG.HULL);
    return v > 15000 ? 'S' : v > 11000 ? 'A' : v > 7500 ? 'B' : 'C';
  }

  // What the controls are called on the device in use (controlText() in
  // controls.js). Called again when the player picks up another device: the
  // list of controls is redrawn, and so is whichever card is up.
  const WORDS = new Set(['or', '·', '–']);
  let names = null, touch = false, shown = null, shownSim = null;
  function controls(device, words) {
    names = words; touch = device.kind === 'touch';
    el.device.textContent = words.title;
    el.keys.textContent = '';
    for (const row of words.rows) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      if (row.label) { dt.textContent = row.label; dt.className = 'plain'; }
      else for (const k of row.keys) {
        const node = document.createElement(WORDS.has(k) ? 'span' : 'kbd');
        node.textContent = k;
        dt.appendChild(node);
      }
      dd.textContent = row.text;
      el.keys.append(dt, dd);
    }
    card(shown, shownSim);
  }
  // The card's own buttons, for a touch screen: { resume, restart }.
  function actions(handlers) {
    el.resume.addEventListener('click', () => handlers.resume());
    el.restart.addEventListener('click', () => handlers.restart());
  }

  // kind: 'loading' | 'failed' | 'splash' | 'title' | 'pause' | 'dead' | 'clear' | null (hidden)
  // The first three are the start screen: the title picture with a line under
  // it. 'title' is the launch briefing, with the controls, over the level.
  function card(kind, sim) {
    shown = kind; shownSim = sim;
    const splash = kind === 'loading' || kind === 'failed' || kind === 'splash';
    el.splash.classList.toggle('off', !splash);
    el.overlay.hidden = !kind || splash;
    el.hud.classList.toggle('off', splash || kind === 'title');
    if (splash) {
      el.splashPrompt.hidden = kind === 'failed';
      el.splashPrompt.textContent = kind === 'loading' ? 'Loading' : names.start;
      el.splashPrompt.classList.toggle('wait', kind === 'loading');
      el.splashNote.textContent = kind === 'failed' ? 'The models did not load. Run it with python3 tools/serve.py.' : '';
      return;
    }
    if (!kind) return;
    const front = kind === 'title', over = kind === 'dead' || kind === 'clear';
    const text = {
      title: ['Station Meridian', 'Reach the reactor. Destroy its warden.', names.launch],
      pause: ['Paused', '', names.resume],
      dead: ['Mech lost', sim ? `Down in ${sim.mode === 'arena' ? 'the reactor' : stage.sections[stage.sectionIndex(sim.player.s)].name}` : '', names.retry],
      clear: ['Stage clear', 'Reactor warden destroyed', names.again],
    }[kind];
    el.overlay.classList.toggle('title', front);
    el.title.textContent = text[0];
    el.subtitle.textContent = text[1];
    el.prompt.textContent = text[2];
    // On a touch screen the pause and result cards have buttons to press.
    el.prompt.hidden = !text[2];
    el.actions.hidden = !touch || front;
    el.resume.hidden = kind !== 'pause';
    el.restart.textContent = kind === 'pause' ? 'Restart' : kind === 'dead' ? 'Try again' : 'Fly it again';
    el.kicker.hidden = !front;
    el.help.hidden = over;
    el.results.hidden = !over;
    if (over && sim) {
      el.rank.textContent = kind === 'clear' ? rank(sim) : '–';
      const rows = [['Score', Math.round(sim.score).toLocaleString('en-US')], ['Shot down', sim.kills],
        ['Hull', `${sim.player.hull} / ${CFG.HULL}`], ['Time', `${sim.t.toFixed(1)} s`]];
      el.stats.textContent = '';
      for (const [k, v] of rows) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = k; dd.textContent = v;
        el.stats.append(dt, dd);
      }
    }
  }

  return { update, consume, reset, flash, card, controls, actions };
}
