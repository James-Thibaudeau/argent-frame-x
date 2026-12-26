// mood.js — how the light behaves in each place: what the shared effects
// (post.js) are told of it. The places' own colours, lamps and fog are in
// their own files; here is only how much of each effect belongs there.
//
//   open    whether the place itself casts the key light's shadow. A closed
//           one (a tunnel, a hall) is lit by its lamps, and the key light in it
//           stands for them: only what is in it casts one there.
//   shade   how deep the key light's shadow is, 0..1
//   corner  how dark corners and seams get, 0..1
//   air     how thick the air is: how much of the light is scattered in 100 units
//   beam    how much of that is the key light itself: shafts, and a glow towards it
//   mirror  how much of what is on the screen is reflected in what is smooth, 0..1
//   bloom   how much light spills round what is bright
//   rim     how much of the sky's light catches the mech's edges from behind, so
//           that it stands out from the place: 1 as it is, 2 to 3 in most
//           places, 5 where it is dark against what is bright behind it
//   bright  how much the picture is brought up: shadow and corners take light
//           from a dark place that it was set without
//   cool, warm   the colour of the shadows, and of the lights: a little of each
//   ash     how much of the light's colour is lost on the smoke of a blast, and
//   smoke   what it is given instead: in mauve air, by a red light, smoke that
//           is only grey looks green
//
// A name with '-in' is the same place where it is closed, if that is another matter.

const PLAIN = { open: true, shade: 0.9, corner: 0.85, air: 0.02, beam: 0.6, mirror: 1, bloom: 1, bright: 1, rim: 1, cool: [0.97, 1, 1.05], warm: [1.02, 1, 0.98], ash: 0, smoke: [1, 1, 1] };
// Stage 6's red light and lilac snow.
const MAUVE = { ash: 0.5, smoke: [1.05, 0.95, 1.2] };
export const MOODS = {
  station: { ...PLAIN, rim: 2.5, air: 0.015, beam: 0.5, bright: 1.08 },
  'station-in': { ...PLAIN, rim: 2, air: 0.03, beam: 0.3, bright: 1.3 },
  drum: { ...PLAIN, rim: 2 },
  deck: { ...PLAIN, rim: 2, shade: 0.85, air: 0.03, beam: 0.3 },
  coast: { ...PLAIN, rim: 4.5, air: 0.035, beam: 0.8, warm: [1.04, 1, 0.95] },
  'coast-in': { ...PLAIN, rim: 3, air: 0.05, beam: 0.2, corner: 0.7, bright: 1.9 },
  city: { ...PLAIN, rim: 2.5, bright: 1.15, shade: 0.7, air: 0.06, beam: 0.3, cool: [0.95, 0.99, 1.06] },
  plaza: { ...PLAIN, rim: 2.5, shade: 0.75, air: 0.06, beam: 0.3, cool: [0.95, 0.99, 1.06] },
  space: { ...PLAIN, rim: 3, bright: 1.08, air: 0, beam: 0, shade: 0.95 },
  hall: { ...PLAIN, rim: 2, bright: 1.35, open: false, shade: 0.75, air: 0.04, beam: 0.3 },
  desert: { ...PLAIN, rim: 5, air: 0.018, beam: 0.8, cool: [0.98, 0.99, 1.05], warm: [1.03, 1, 0.96] },
  storm: { ...PLAIN, rim: 5, shade: 0.8, air: 0.05, beam: 0.6, warm: [1.04, 1, 0.95] },
  starfall: { ...PLAIN, rim: 3, air: 0, beam: 0, bloom: 1.25, ...MAUVE },
  dish: { ...PLAIN, rim: 2.5, air: 0.03, beam: 0.6, ...MAUVE },
  'dish-bare': { ...PLAIN, rim: 2.5, air: 0.025, beam: 0.08, bloom: 1.1, ...MAUVE },      // its shield out, under the asteroid
  rock: { ...PLAIN, rim: 2.5, bright: 1.25, open: false, shade: 0.75, air: 0.04, beam: 0.3 },
  core: { ...PLAIN, rim: 1.2, open: false, shade: 0.8, air: 0.03, beam: 0.3 },
  bay: { ...PLAIN, rim: 2, bright: 1.15, open: false, shade: 0.8, air: 0.03, beam: 0.3 },      // the hangar's own
  studio: { ...PLAIN, air: 0, beam: 0 },
};
const EASED = ['shade', 'corner', 'air', 'beam', 'mirror', 'bloom', 'bright', 'rim', 'ash'], TINTS = ['cool', 'warm', 'smoke'];

// The mood as it is now: it goes over from one place's to the next's in about
// a second, and the shadows go out and in again where what casts them changes.
export function createMood() {
  const now = { ...PLAIN, cool: [...PLAIN.cool], warm: [...PLAIN.warm], smoke: [...PLAIN.smoke], lift: 1 };
  let first = true;
  return {
    now,
    step(name, closed, dt, cut) {
      const to = (closed && MOODS[name + '-in']) || MOODS[name] || PLAIN, open = to.open && !closed, k = first || cut ? 1 : 1 - Math.exp(-dt * 3);
      for (const e of EASED) now[e] += (to[e] - now[e]) * k;
      for (const t of TINTS) for (let i = 0; i < 3; i++) now[t][i] += (to[t][i] - now[t][i]) * k;
      if (first || cut) { now.open = open; now.lift = 1; }
      else if (now.open !== open) { now.lift = Math.max(0, now.lift - dt * 4); if (now.lift === 0) now.open = open; }
      else now.lift = Math.min(1, now.lift + dt * 4);
      first = false;
      return now;
    },
  };
}
