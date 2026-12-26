// quality.js — how much the picture may cost. A tier says how many pixels are
// drawn and how carefully each is looked at; within it the size the scene is
// drawn at goes up and down by itself (createPace) to keep the game smooth, and
// the temporal anti-aliasing (post.js) builds the full size back up from that.
//
// The tier is the one chosen in the options menu, or on `auto` the one that
// suits the device; either way the size is free. `?gfx=low`, `medium`, `high` or
// `ultra` starts the page on a tier drawn at its own fixed size, whatever is
// chosen, until something else is chosen in the menu.

// out: the most pixels the finished picture has.    scale: how big the scene is drawn, of that: the most, and the least it may go down to.
// shadow: the maps' size.   soft: samples of a shadow, and whether its edge widens with distance from what casts it.
// ao: directions and steps looked along for corners.   ssr: steps of a reflected ray (0: the probe alone).
// air: steps through the air (0: none).   blur: samples of the motion blur (0: none).   probe: its faces' size.
// bloom: rings of light round what is bright.   waver: whether the air behind the mech's thrusters does.
// pieces: how much of what a thing that is blown up goes into is thrown (debris.js).
// puffs: of smoke and fire, at once (smoke.js: a blast has fewer, and bigger).   lamps: blasts, muzzles and shots that light what is near them, at once (lamps.js).
// lens: samples of what is out of focus, in a cutscene and the hangar (never in play).
// marks: burnt where shots and blasts meet something solid, kept at once (marks.js).
export const TIERS = {
  low: { out: 1.0e6, scale: [0.77, 0.5], shadow: 1024, soft: 4, wide: false, ao: [1, 3], ssr: 0, air: 0, blur: 7, lens: 12, probe: 64, bloom: 5, waver: false, pieces: 0.5, puffs: 110, lamps: 4, marks: 16 },
  medium: { out: 2.1e6, scale: [0.88, 0.5], shadow: 1536, soft: 6, wide: false, ao: [1, 4], ssr: 14, air: 6, blur: 9, lens: 20, probe: 64, bloom: 5, waver: true, pieces: 1, puffs: 200, lamps: 6, marks: 32 },
  high: { out: 3.7e6, scale: [1, 0.5], shadow: 2048, soft: 8, wide: true, ao: [2, 4], ssr: 22, air: 9, blur: 11, lens: 32, probe: 128, bloom: 6, waver: true, pieces: 1, puffs: 300, lamps: 8, marks: 48 },
  ultra: { out: 8.3e6, scale: [1, 0.67], shadow: 3072, soft: 14, wide: true, ao: [3, 6], ssr: 32, air: 14, blur: 17, lens: 48, probe: 128, bloom: 6, waver: true, pieces: 1, puffs: 360, lamps: 8, marks: 48 },
};
const STEPS = [1, 0.88, 0.77, 0.67, 0.58, 0.5];

// The tier the address fixes, if it does.
export function fixedQuality() {
  const asked = new URLSearchParams(location.search).get('gfx');
  return Object.hasOwn(TIERS, asked || '') ? { name: asked, free: false, ...TIERS[asked] } : null;
}

// wanted: a tier's name, or 'auto' for the one that suits the device.
export function pickQuality(renderer, wanted = 'auto') {
  if (Object.hasOwn(TIERS, wanted)) return { name: wanted, free: true, ...TIERS[wanted] };
  const small = matchMedia('(pointer: coarse)').matches;
  // What cannot draw to numbers beyond 0..1 at full precision is an old or small chip.
  const strong = renderer.capabilities.maxTextureSize >= 8192 && !!renderer.getContext().getExtension('OES_texture_float_linear');
  const name = small ? 'low' : strong ? 'high' : 'medium';
  return { name, free: true, ...TIERS[name] };
}

// How big to draw the scene, from how long the last pictures took: the GPU's
// own clock where the browser gives it, and the time between pictures.
export function createPace(renderer, quality) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const steps = STEPS.filter((s) => s <= quality.scale[0] + 1e-6 && s >= quality.scale[1] - 1e-6);
  let at = 0, gpu = null, gap = 16, last = 0, late = 0, easy = 0, wait = 60, patience = 240, open = null, first = 0, held = false;
  const asked = [];
  return {
    get scale() { return steps[at]; },
    get gpu() { return gpu; },
    begin() {
      if (!ext || open || asked.length > 3) return;
      open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open);
    },
    // Returns whether the size has changed.
    end() {
      if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); asked.push(open); open = null; }
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = asked.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gpu = gpu === null ? ms : gpu + (ms - gpu) * 0.08; }
        gl.deleteQuery(q);
      }
      if (!quality.free || held) return false;
      const now = performance.now(), dt = now - last;
      last = now;
      if (dt > 120) return false;               // a pause or a load, not a slow picture
      gap += (dt - gap) * 0.08;
      if (wait > 0) { wait--; return false; }
      // Only pictures that come late count as slow. The GPU's clock runs on while
      // it waits or saves power, so it can clear itself of blame, not take it.
      const slow = gap > 18.4 && (gpu === null || gpu > 9);
      const more = at > 0 ? (steps[at - 1] / steps[at]) ** 2 : 1;       // what the next size up would cost, of this one
      const quick = gap < 17.4 && (gpu === null || gpu * more < 12);
      late = slow ? late + 1 : Math.max(0, late - 1); easy = quick ? easy + 1 : 0;
      // Drawn as small as it goes and no quicker for it: something else holds the
      // pictures back (a phone saving its battery), so it may as well be sharp.
      if (late > 20 && gpu === null && at === steps.length - 1 && at > 0 && gap > first * 0.93) { at = 0; held = true; return true; }
      if (late > 20 && at < steps.length - 1) { if (at === 0) first = gap; at++; late = easy = 0; wait = 45; patience = Math.min(3600, patience * 1.6); return true; }
      // Up again only after a good while, longer each time it did not last.
      if (easy > patience && at > 0) { at--; late = easy = 0; wait = 45; return true; }
      return false;
    },
    dispose() { for (const q of asked) gl.deleteQuery(q); asked.length = 0; },
  };
}
