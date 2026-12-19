// foes_model.mjs — the shapes of the enemy's small machines, written as
// numbers, and the writer of their Forma source. Run it to rewrite
// assets/models/src/foe.forma:
//
//   node tools/foes_model.mjs            write foe.forma
//   node tools/foes_model.mjs --export   ... and export every look's GLB with Forma
//
// Each is a look (FOE_LOOKS in src/stage.js), and a stage says which of them
// it has. All are the enemy's: charcoal and red, their lamps hot orange; the
// turrets lean violet. What a look has of its own is its outline, and one
// more paint: bone for what flies in the open, indigo for the city's and the
// night's.
//
//   flyers    dart     the attack drone: two prongs swept forward
//             hoop     a sentry: an eye in a ring, three thrusters on it
//             hornet   two lift fans and a sting, for the coast and the flats
//             kite     a flat wing with a lit trailing edge, for the city
//             spike    an interceptor: a needle, three fins, one great engine
//             vulture  cranked wings and a beak, for the desert
//             cinder   a blunt shield and four petals: what comes down burning
//   gunships  hammer   the heavy one: a fan of five guns, two engine pods
//             barge    two booms and two lift fans, its cargo slung under
//             talon    tall and narrow, its wings swept down
//   turrets   post     the foot every turret stands on, one unit tall (z -1..0)
//             twin     two barrels      lance   one long gun      flak   four short ones
//   mines     urchin   spikes all round   buoy   a top, with horns   cage   a core in three rings
//
// They are made at the size src/art/foes.js says (LOOKS: its `size` is the
// scale), about their own middles, their fronts at +y. The helpers are
// tools/model_kit.mjs; x is to the right, y forward, z up.

import { tube, fin, box, cyl, rod, mx, both, nozzle, n3, pt, writeModel } from './model_kit.mjs';

const MAT = {
  char: 'mat("armor_char", color=(0.13,0.13,0.16), metallic=0.6, roughness=0.42)',
  red: 'mat("armor_red", color=(0.5,0.12,0.1), metallic=0.5, roughness=0.42)',
  bone: 'mat("armor_shell", color=(0.4,0.38,0.35), metallic=0.4, roughness=0.45)',
  plum: 'mat("armor_plum", color=(0.2,0.11,0.24), metallic=0.6, roughness=0.4)',
  indigo: 'mat("armor_indigo", color=(0.1,0.1,0.18), metallic=0.6, roughness=0.4)',
  ash: 'mat("armor_ash", color=(0.06,0.045,0.04), metallic=0.3, roughness=0.7)',
  frame: 'mat("frame", color=(0.09,0.095,0.11), metallic=0.9, roughness=0.45)',
  steel: 'mat("frame_steel", color=(0.36,0.37,0.4), metallic=0.9, roughness=0.35)',
  ember: 'mat("glow_ember", color=(2.6,0.85,0.18))',
  hot: 'mat("glow_hot", color=(3.2,1.9,0.7))',
  eye: 'mat("glow_eye", color=(3.0,1.6,0.5))',
  violet: 'mat("glow_violet", color=(1.9,0.45,2.4))',
  veye: 'mat("glow_veye", color=(2.6,0.8,3.0))',
  cargo: 'mat("glow_cargo", color=(0.5,2.4,1.2))',
};

const parts = [];
const part = (name, groups) => parts.push([name, groups.filter((g) => g[1].length)]);

// Many are drawn at once, so their shells are coarse.
// A body along y: rows of [y, x, z, right, left, up, down, keel?].
const hull = (keys, o = {}) => tube(keys, { axis: 'y', n: 16, segs: 18, count: 5, p: 2.8, ...o });
// A wing out along +x: rows of [x, y, z, forward, back, up, down], its leading
// edge sharp. Two rows make it straight from root to tip. mx() for the other.
const wing = (keys, o = {}) => tube(keys.map((k) => [...k.slice(0, 7), { edge: k[3] * 0.25, edgeW: 0.7 }]), { axis: 'x', n: 12, segs: 12, count: 2, p: 2.2, ...o });
// A line of light, or a strut, through points.
const line = (pts, r) => `tube([${pts.map(pt).join(',')}], r=${n3(r)})`;
// A thruster looking straight back: [bell, light].
const jet = (at, len, r) => nozzle(at, len, r, 0);
// Round things are coarse too: a lamp is a ball of eight sides.
const ball = (r, at, segs = 8) => `sphere(${n3(r)}, segs=${segs}) | move(${at.map(n3).join(',')})`;
const hoopOf = (R, r, segs = 24) => `torus(${n3(R)},${n3(r)}, segs=${segs})`;
const ring = (R, r, at, ops = ' | rot(90,0,0)') => `${hoopOf(R, r)}${ops} | move(${at.map(n3).join(',')})`;
// A band about y: from `ri` to `ro` out, `h` long, its middle at `at`.
const band = (ro, ri, h, at) => `pipe(${n3(ro)},${n3(ri)},${n3(h)}, segs=20) | rot(90,0,0) | move(${at.map(n3).join(',')})`;
const spun = (prof, segs, ops = '') => `revolve([${prof.map(pt).join(',')}], segs=${segs})${ops}`;
const FWD = ' | rot(-90,0,0)';          // what was made about z, turned to lie along y
const lens = (r, sx, sy, sz, at, segs = 12) => `sphere(${n3(r)}, segs=${segs}) | scale(${n3(sx)},${n3(sy)},${n3(sz)}) | move(${at.map(n3).join(',')})`;
// A lift fan about z at `at`: its duct, its hub and blades, and the light under it.
const fan = (at, R, h) => ({
  duct: `pipe(${n3(R)},${n3(R * 0.86)},${n3(h)}, segs=24) | move(${at.map(n3).join(',')})`,
  hub: [cyl(R * 0.22, h * 0.8, 'z', at, 12), box(R * 1.74, R * 0.16, 0.04, at), box(R * 0.16, R * 1.74, 0.04, at)],
  light: `torus(${n3(R * 0.72)},0.035, segs=20) | move(${n3(at[0])},${n3(at[1])},${n3(at[2] - h * 0.42)})`,
});

// ---- FLYERS ---------------------------------------------------------------------

// DART: a slim body, two prongs swept forward with lit edges, a V of tail.
{
  const body = [[-1.5, 0, 0, 0.2, 0.2, 0.16, 0.14], [-0.8, 0, 0.02, 0.46, 0.46, 0.3, 0.24, 0.04], [0.2, 0, 0.04, 0.5, 0.5, 0.32, 0.26, 0.08], [1.2, 0, 0, 0.3, 0.3, 0.2, 0.18, 0.05], [2.0, 0, -0.04, 0.05, 0.05, 0.04, 0.04]];
  const [bellL, lightL] = jet([0.26, -1.42, 0.02], 0.34, 0.2);
  part('dart', [
    ['char', [
      hull(body, { capBot: 0.1 }),
      mx(wing([[0.2, -1.05, 0.12, 0.34, 0.3, 0.04, 0.04], [1.0, -1.75, 0.72, 0.14, 0.16, 0.02, 0.02]])),
    ]],
    ['red', [
      mx(wing([[0.36, 0.0, 0, 0.72, 0.7, 0.1, 0.08], [1.9, 1.5, -0.06, 0.26, 0.3, 0.035, 0.03]])),
      // the spine, and a brow over the eye
      hull([[-1.1, 0, 0.3, 0.13, 0.13, 0.1, 0.1], [0.0, 0, 0.36, 0.17, 0.17, 0.11, 0.1, 0.03], [0.95, 0, 0.22, 0.2, 0.2, 0.08, 0.1, 0.02]], { count: 3, n: 12, segs: 12, capBot: 0.05, capTop: 0.05 }),
    ]],
    ['bone', [
      // the prongs' points
      ...both(fin([[1.7, 1.5], [1.96, 2.55], [2.14, 1.62], [2.08, 1.3]], 'top', -0.09, -0.01, 0.02)),
    ]],
    ['frame', [
      mx(bellL), cyl(0.06, 1.1, 'y', [0, 1.45, -0.2], 10), box(0.3, 0.7, 0.14, [0, 0.9, -0.24], 0.04),
      ...both(cyl(0.05, 0.8, 'y', [1.0, 0.95, -0.1], 8)),
    ]],
    ['ember', [
      mx(lightL),
      // along each prong's leading edge
      mx(line([[0.5, 0.86, 0.0], [1.9, 1.84, -0.06]], 0.035)),
      ...both(box(0.04, 0.3, 0.04, [0.55, -0.95, 0.42])),
    ]],
    ['eye', [lens(0.2, 1.3, 1, 0.65, [0, 1.24, 0.15])]],
  ]);
}

// HOOP: a band stood on edge, an eye in the middle of it on three spokes, and a
// thruster where each spoke meets the band.
{
  const R = 1.3, at = [90, 210, 330].map((a) => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
  const pods = at.map(([c, s]) => [R * c, 0, R * s]);
  part('hoop', [
    ['char', [
      `torus(${R},0.15, segs=32) | scale(1,1,2.4) | rot(90,0,0)`,
      spun([[0, 0.62], [0.3, 0.52], [0.46, 0.2], [0.48, -0.2], [0.3, -0.62], [0, -0.7]], 14, FWD),
    ]],
    ['red', [
      // a shoe of armour over the band at each thruster
      ...pods.map(([x, , z], i) => box(0.62, 0.86, 0.3, [x * 1.07, 0.02, z * 1.07], 0.07, ` | move(${n3(-x * 1.07)},0,${n3(-z * 1.07)}) | rot(0,${[0, -120, 120][i]},0) | move(${n3(x * 1.07)},0,${n3(z * 1.07)})`)),
      spun([[0.3, 0.5], [0.5, 0.2], [0.52, 0.02], [0.44, 0.02], [0.4, 0.18], [0.24, 0.44]], 14, FWD),
    ]],
    ['frame', [
      ...pods.map(([x, , z]) => cyl(0.2, 1.1, 'y', [x * 0.92, -0.12, z * 0.92], 12)),
      ...both(cyl(0.05, 0.9, 'y', [0.3, 0.55, -0.28], 8)),
    ]],
    ['steel', [...pods.map(([x, , z]) => rod([x * 0.3, 0, z * 0.3], [x * 0.9, 0, z * 0.9], 0.055))]],
    ['ember', [
      ring(R, 0.035, [0, 0.37, 0]),
      ...pods.map(([x, , z]) => cyl(0.14, 0.04, 'y', [x * 0.92, -0.68, z * 0.92], 12)),
    ]],
    ['eye', [lens(0.26, 1, 0.5, 1, [0, 0.56, 0])]],
  ]);
}

// HORNET: a heavy head, a thin tail, a lift fan to each side, a sting under the chin.
{
  const body = [[-2.1, 0, 0.16, 0.05, 0.05, 0.05, 0.05], [-1.1, 0, 0.1, 0.15, 0.15, 0.16, 0.13], [-0.3, 0, 0.02, 0.4, 0.4, 0.36, 0.3, 0.04], [0.6, 0, -0.02, 0.46, 0.46, 0.38, 0.34, 0.07], [1.25, 0, -0.1, 0.3, 0.3, 0.24, 0.24, 0.03], [1.62, 0, -0.16, 0.08, 0.08, 0.07, 0.09]];
  const F = fan([1.5, 0.1, 0.12], 0.74, 0.34);
  const [bell, light] = jet([0, -0.72, 0.4], 0.3, 0.17);
  part('hornet', [
    ['char', [
      hull(body, { count: 6 }),
      mx(F.duct),
      // the tail: a fin up, and a plane across it
      fin([[-1.5, 0.2], [-1.75, 0.95], [-2.15, 1.0], [-2.05, 0.2]], 'side', -0.035, 0.035, 0.015),
      mx(wing([[0.03, -1.95, 0.92, 0.2, 0.2, 0.025, 0.025], [0.7, -2.12, 0.92, 0.08, 0.12, 0.015, 0.015]])),
    ]],
    ['red', [
      // a hood over the head, and a band round each duct
      hull([[-0.2, 0, 0.12, 0.36, 0.36, 0.3, 0.1, 0.04], [0.6, 0, 0.1, 0.42, 0.42, 0.3, 0.1, 0.08], [1.2, 0, 0.0, 0.3, 0.3, 0.2, 0.1, 0.04]], { count: 3, capBot: 0.05, capTop: 0.06 }),
      mx(`pipe(0.79,0.73,0.12, segs=24) | move(1.5,0.1,0.2)`),
      mx(wing([[0.36, 0.1, 0.1, 0.34, 0.3, 0.07, 0.06], [0.8, 0.1, 0.12, 0.24, 0.22, 0.05, 0.05]])),
    ]],
    ['frame', [
      ...F.hub.map(mx), bell,
      cyl(0.055, 1.0, 'y', [0, 1.55, -0.42], 8), box(0.22, 0.5, 0.16, [0, 1.05, -0.4], 0.04),
      cyl(0.2, 0.7, 'y', [0, -0.45, 0.4], 12),
    ]],
    ['ember', [mx(F.light), light, ...both(box(0.03, 0.4, 0.03, [0.035, -1.9, 0.6]))]],
    ['eye', [mx(lens(0.17, 0.8, 1.2, 0.9, [0.27, 1.1, 0.02]))]],
  ]);
}

// KITE: one flat wing, swept back to two points, its trailing edge a line of light.
{
  const body = [[-1.25, 0, 0, 0.5, 0.5, 0.13, 0.1], [0, 0, 0.02, 0.74, 0.74, 0.26, 0.16, 0.05], [1.0, 0, 0, 0.45, 0.45, 0.18, 0.12, 0.04], [1.95, 0, -0.03, 0.05, 0.05, 0.035, 0.035]];
  part('kite', [
    ['indigo', [
      hull(body, { p: 2.4, capBot: 0.05 }),
      mx(wing([[0.5, 0.1, 0, 1.0, 1.0, 0.11, 0.08], [2.55, -1.3, -0.26, 0.12, 0.3, 0.02, 0.02]])),
    ]],
    ['red', [
      // a plate down the back, and a fin at each side of it
      hull([[-1.0, 0, 0.15, 0.26, 0.26, 0.09, 0.06], [0.0, 0, 0.28, 0.34, 0.34, 0.12, 0.08, 0.03], [1.0, 0, 0.18, 0.2, 0.2, 0.08, 0.06, 0.02]], { count: 3, n: 12, segs: 12, capBot: 0.04, capTop: 0.05 }),
      ...both(fin([[-0.5, 0.1], [-1.0, 0.62], [-1.42, 0.66], [-1.25, 0.1]], 'side', 0.6, 0.66, 0.015, ' | move(-0.63,0,0) | rot(0,18,0) | move(0.63,0,0)')),
      // the wings' points
      ...both(fin([[2.2, -1.2], [2.6, -1.05], [3.0, -2.1], [2.42, -1.62]], 'top', -0.27, -0.2, 0.02)),
    ]],
    ['frame', [
      box(0.72, 0.3, 0.14, [0, -1.15, 0.02], 0.04),
      ...both(cyl(0.075, 1.0, 'y', [0.62, 0.75, -0.14], 8)), ...both(box(0.2, 0.5, 0.12, [0.62, 0.3, -0.14], 0.03)),
    ]],
    ['ember', [
      mx(line([[0.55, -0.92, 0.0], [2.5, -1.6, -0.26]], 0.035)),
      box(0.6, 0.04, 0.07, [0, -1.31, 0.02]),
    ]],
    ['eye', [box(0.44, 0.05, 0.05, [0, 1.22, 0.14]), box(0.05, 0.3, 0.04, [0, 0.6, 0.4])]],
  ]);
}

// SPIKE: a needle with three long fins about it, and one engine as wide as it is.
{
  const body = [[-1.5, 0, 0, 0.44, 0.44, 0.44, 0.44], [-0.6, 0, 0, 0.5, 0.5, 0.5, 0.5], [0.6, 0, 0, 0.3, 0.3, 0.3, 0.3], [2.8, 0, 0, 0.025, 0.025, 0.025, 0.025]];
  const [bell, light] = jet([0, -1.42, 0], 0.62, 0.52);
  const blade = (deg) => fin([[0.3, 0.3], [-0.9, 1.3], [-2.3, 1.8], [-1.55, 1.0], [-1.25, 0.36]], 'side', -0.04, 0.04, 0.02, ` | rot(0,${deg},0)`);
  const tip = (deg) => box(0.05, 0.5, 0.05, [0, -1.95, 1.7], 0, ` | rot(0,${deg},0)`);
  const root = (deg) => fin([[0.5, 0.3], [-0.2, 0.62], [-1.2, 0.62], [-1.4, 0.3]], 'side', -0.07, 0.07, 0.03, ` | rot(0,${deg},0)`);
  part('spike', [
    ['char', [hull(body, { p: 2, n: 14, count: 4 }), root(0), root(120), root(-120)]],
    ['bone', [
      // the nose's sheath
      hull([[0.9, 0, 0, 0.3, 0.3, 0.3, 0.3], [1.6, 0, 0, 0.19, 0.19, 0.19, 0.19], [2.85, 0, 0, 0.03, 0.03, 0.03, 0.03]], { p: 2, n: 14, count: 3 }),
    ]],
    ['red', [
      blade(0), blade(120), blade(-120),
      spun([[0.5, 0.2], [0.58, 0.1], [0.58, -0.3], [0.5, -0.42], [0.44, -0.3], [0.44, 0.1]], 16, `${FWD} | move(0,-0.9,0)`),
    ]],
    ['frame', [
      bell,
      ...[60, 180, -60].map((a) => cyl(0.07, 1.5, 'y', [0.42 * Math.sin(a * Math.PI / 180), 0.3, 0.42 * Math.cos(a * Math.PI / 180)], 8)),
    ]],
    ['ember', [tip(0), tip(120), tip(-120), ring(0.3, 0.035, [0, 0.9, 0])]],
    ['hot', [light]],
    ['eye', [...[60, 180, -60].map((a) => ball(0.06, [0.42 * Math.sin(a * Math.PI / 180), 1.06, 0.42 * Math.cos(a * Math.PI / 180)]))]],
  ]);
}

// VULTURE: hunched, its beak down, on wings that go up and then out and back.
{
  const body = [[-1.3, 0, 0.1, 0.1, 0.1, 0.08, 0.08], [-0.5, 0, 0.12, 0.4, 0.4, 0.3, 0.24, 0.06], [0.5, 0, 0.05, 0.44, 0.44, 0.34, 0.3, 0.1], [1.2, 0, -0.15, 0.24, 0.24, 0.2, 0.2, 0.03], [1.8, 0, -0.44, 0.04, 0.04, 0.04, 0.06]];
  const [bell, light] = jet([0, -0.95, 0.44], 0.3, 0.2);
  const feather = (x, y, len, z) => fin([[x - 0.14, y], [x + 0.14, y + 0.06], [x + 0.2, y - len], [x + 0.02, y - len * 0.8]], 'top', z - 0.02, z + 0.02, 0.012);
  part('vulture', [
    ['char', [
      hull(body, { count: 6 }),
      mx(wing([[0.3, 0.15, 0.12, 0.6, 0.5, 0.09, 0.07], [1.25, 0.1, 0.58, 0.5, 0.45, 0.06, 0.05]])),
      // the tail, spread
      fin([[-0.2, -1.1], [0.2, -1.1], [0.62, -2.05], [0.2, -1.85], [0, -2.0], [-0.2, -1.85], [-0.62, -2.05]], 'top', 0.08, 0.14, 0.02),
    ]],
    ['bone', [
      mx(wing([[1.2, 0.1, 0.57, 0.5, 0.45, 0.06, 0.05], [2.6, -0.55, 0.14, 0.16, 0.3, 0.02, 0.02]])),
      // the beak
      hull([[0.95, 0, -0.03, 0.26, 0.26, 0.2, 0.06, 0.04], [1.4, 0, -0.2, 0.18, 0.18, 0.16, 0.05, 0.03], [1.9, 0, -0.5, 0.03, 0.03, 0.04, 0.03]], { count: 3, n: 12, segs: 12, capBot: 0.04 }),
    ]],
    ['red', [
      // a hump over the shoulders, and the feathers at each wing's end
      hull([[-0.75, 0, 0.3, 0.3, 0.3, 0.16, 0.1, 0.04], [0.0, 0, 0.32, 0.36, 0.36, 0.2, 0.1, 0.06], [0.7, 0, 0.2, 0.28, 0.28, 0.14, 0.1, 0.04]], { count: 3, capBot: 0.05, capTop: 0.05 }),
      ...both(feather(1.75, -0.4, 0.95, 0.38)), ...both(feather(2.1, -0.6, 0.85, 0.27)), ...both(feather(2.42, -0.75, 0.7, 0.17)),
    ]],
    ['frame', [
      cyl(0.24, 1.0, 'y', [0, -0.45, 0.44], 12), bell,
      ...both(cyl(0.055, 0.9, 'y', [0.2, 0.9, -0.34], 8)), box(0.56, 0.4, 0.12, [0, 0.5, -0.3], 0.03),
    ]],
    ['ember', [light, mx(line([[0.5, 0.86, 0.22], [1.25, 0.7, 0.59], [2.58, -0.36, 0.15]], 0.03))]],
    ['eye', [mx(lens(0.1, 0.7, 1.5, 1, [0.2, 1.12, -0.06]))]],
  ]);
}

// CINDER: a blunt shield before it, burnt, its rim alight; four petals spread
// behind; three small engines.
{
  const petal = (deg) => fin([[-0.25, 0.8], [-1.35, 1.95], [-1.85, 1.9], [-1.25, 0.55]], 'side', -0.045, 0.045, 0.02, ` | rot(0,${deg},0)`);
  const jets = [90, 210, 330].map((a) => jet([0.3 * Math.cos(a * Math.PI / 180), -1.3, 0.3 * Math.sin(a * Math.PI / 180)], 0.26, 0.17));
  part('cinder', [
    ['char', [
      spun([[0, 0.3], [0.9, 0.12], [1.0, -0.1], [0.85, -0.3], [0.55, -0.7], [0.42, -1.35], [0, -1.35]], 16, FWD),
    ]],
    ['ash', [
      // the shield
      spun([[0, 0.6], [0.45, 0.52], [0.86, 0.3], [1.06, 0.08], [1.02, 0.0], [0.8, 0.16], [0, 0.34]], 18, FWD),
    ]],
    ['red', [
      petal(45), petal(135), petal(-45), petal(-135),
      // the collar its eye looks out of, in the middle of the shield
      band(0.36, 0.22, 0.12, [0, 0.56, 0]),
      spun([[0.56, -0.62], [0.66, -0.7], [0.6, -1.0], [0.5, -1.06], [0.44, -1.0]], 16, FWD),
    ]],
    ['frame', [
      ...jets.map((j) => j[0]),
      ...both(cyl(0.06, 1.3, 'y', [0.5, 0.3, -0.62], 8)), ...both(box(0.16, 0.5, 0.16, [0.5, -0.1, -0.6], 0.03)),
    ]],
    ['ember', [
      ring(1.07, 0.04, [0, 0.03, 0]), ring(0.66, 0.028, [0, 0.42, 0]),
      ...[45, 135, -45, -135].map((d) => box(0.05, 0.4, 0.05, [0, -1.5, 1.82], 0, ` | rot(0,${d},0)`)),
    ]],
    ['hot', [...jets.map((j) => j[1])]],
    ['eye', [lens(0.22, 1, 0.45, 1, [0, 0.58, 0])]],
  ]);
}

// ---- GUNSHIPS ---------------------------------------------------------------------
// The five guns of its fan: barrels from a mount at `from`, spread to `to`.
const battery = (y0, y1, z, spread0, spread1, r = 0.085) => ({
  guns: [-2, -1, 0, 1, 2].map((i) => rod([i * spread0, y0, z], [i * spread1, y1, z - 0.04 * Math.abs(i)], r)),
  lights: [-2, -1, 0, 1, 2].map((i) => ball(r * 0.9, [i * spread1, y1 + 0.02, z - 0.04 * Math.abs(i)])),
});

// HAMMER: a heavy body under a red prow, an engine pod at the end of each stub
// wing, and its five guns under the chin.
{
  const body = [[-2.4, 0, 0.1, 0.5, 0.5, 0.4, 0.4], [-1.2, 0, 0.1, 0.95, 0.95, 0.62, 0.6, 0.06], [0.6, 0, 0.05, 1.05, 1.05, 0.66, 0.62, 0.1], [2.0, 0, -0.1, 0.75, 0.75, 0.42, 0.5, 0.06], [3.3, 0, -0.3, 0.26, 0.26, 0.12, 0.18]];
  const pod = [[-2.3, 3.05, 0.1, 0.4, 0.4, 0.4, 0.4], [-1.2, 3.05, 0.1, 0.58, 0.58, 0.58, 0.58], [0.2, 3.05, 0.1, 0.6, 0.6, 0.6, 0.6], [0.75, 3.05, 0.1, 0.46, 0.46, 0.46, 0.46]];
  const B = battery(1.9, 3.75, -0.62, 0.36, 0.52);
  part('hammer', [
    ['char', [
      hull(body, { p: 3.2, count: 6, capBot: 0.12, capTop: 0.1 }),
      // two fins, leaning out
      ...both(fin([[-0.6, 0.5], [-1.5, 1.75], [-2.3, 1.85], [-2.0, 0.5]], 'side', 0.6, 0.7, 0.025, ' | move(-0.65,0,-0.5) | rot(0,14,0) | move(0.65,0,0.5)')),
    ]],
    ['red', [
      // the prow, and the bridge
      hull([[1.2, 0, 0.0, 0.94, 0.94, 0.56, 0.3, 0.1], [2.1, 0, -0.1, 0.78, 0.78, 0.44, 0.3, 0.08], [3.4, 0, -0.3, 0.27, 0.27, 0.14, 0.12, 0.02]], { p: 3.2, count: 4, capBot: 0.08, capTop: 0.08 }),
      hull([[-0.5, 0, 0.72, 0.5, 0.5, 0.26, 0.2], [0.3, 0, 0.76, 0.56, 0.56, 0.3, 0.2, 0.04], [1.1, 0, 0.62, 0.4, 0.4, 0.2, 0.2]], { p: 3.2, count: 3, capBot: 0.08, capTop: 0.1 }),
      mx(wing([[0.9, -0.5, 0.1, 1.25, 1.0, 0.17, 0.13], [2.9, -0.75, 0.1, 0.75, 0.7, 0.11, 0.1]])),
    ]],
    ['steel', [mx(hull(pod, { p: 2.2, n: 14, count: 4 }))]],
    ['frame', [
      box(2.1, 0.9, 0.34, [0, 2.0, -0.6], 0.08), ...B.guns,
      box(1.3, 1.7, 0.56, [0, -0.7, -0.84], 0.12), box(1.4, 0.5, 0.5, [0, -2.3, 0.1], 0.1),
      mx(band(0.5, 0.32, 0.4, [3.05, -2.4, 0.1])),
    ]],
    ['ember', [
      ...B.lights, mx(cyl(0.38, 0.06, 'y', [3.05, 0.78, 0.1], 14)),
      mx(line([[1.0, 0.76, 0.12], [2.9, 0.0, 0.12]], 0.04)),
      ...both(box(0.05, 1.5, 0.08, [1.02, -0.2, 0.42])),
    ]],
    ['hot', [mx(cyl(0.32, 0.06, 'y', [3.05, -2.46, 0.1], 14))]],
    ['eye', [box(0.8, 0.07, 0.13, [0, 1.3, 0.72])]],
    ['cargo', [box(1.34, 0.1, 0.2, [[0, -0.2, -0.9], [0, -0.7, -0.9], [0, -1.2, -0.9]])]],
  ]);
}

// BARGE: a gondola between two long booms, a lift fan each side of it, and what
// it carries slung under.
{
  const car = [[-1.9, 0, 0.1, 0.4, 0.4, 0.36, 0.34], [-0.8, 0, 0.12, 0.72, 0.72, 0.56, 0.5, 0.05], [0.8, 0, 0.1, 0.76, 0.76, 0.56, 0.52, 0.08], [2.0, 0, -0.02, 0.5, 0.5, 0.36, 0.4, 0.04], [2.9, 0, -0.16, 0.16, 0.16, 0.1, 0.14]];
  const boom = [[-3.0, 2.75, 0.2, 0.12, 0.12, 0.14, 0.12], [-1.6, 2.75, 0.12, 0.36, 0.36, 0.38, 0.36], [0.6, 2.75, 0.1, 0.42, 0.42, 0.42, 0.4, 0.04], [2.2, 2.75, 0.05, 0.3, 0.3, 0.3, 0.3], [3.2, 2.75, 0, 0.06, 0.06, 0.06, 0.06]];
  const F = fan([1.72, -0.1, 0.14], 0.9, 0.4);
  const B = battery(1.7, 3.4, -0.52, 0.26, 0.42, 0.08);
  const [bell, light] = jet([2.75, -2.9, 0.2], 0.3, 0.2);
  part('barge', [
    ['char', [
      hull(car, { p: 3, count: 6, capBot: 0.1 }),
      mx(F.duct),
      // a fin on each boom
      ...both(fin([[-1.6, 0.4], [-2.5, 1.5], [-3.1, 1.55], [-2.8, 0.3]], 'side', 2.71, 2.79, 0.02)),
    ]],
    ['red', [
      mx(hull(boom, { p: 2.6, n: 14, count: 5 })),
      // the gondola's hood
      hull([[-0.9, 0, 0.3, 0.66, 0.66, 0.42, 0.1, 0.05], [0.8, 0, 0.3, 0.72, 0.72, 0.4, 0.1, 0.08], [2.1, 0, 0.1, 0.48, 0.48, 0.28, 0.1, 0.04]], { p: 3, count: 4, capBot: 0.08, capTop: 0.08 }),
    ]],
    ['steel', [
      // the beams that hold it together
      box(5.5, 0.34, 0.2, [[0, 1.25, 0.12], [0, -1.5, 0.14]], 0.05),
      mx(`pipe(0.96,0.9,0.14, segs=24) | move(1.72,-0.1,0.24)`),
    ]],
    ['frame', [
      ...F.hub.map(mx), mx(bell), box(1.3, 0.7, 0.3, [0, 1.75, -0.5], 0.07), ...B.guns,
      box(1.5, 1.9, 0.7, [0, -0.5, -0.95], 0.12), ...both(rod([0.6, -0.5, -0.4], [0.75, -0.5, -0.7], 0.05)),
    ]],
    ['ember', [mx(F.light), ...B.lights, ...both(box(0.05, 1.6, 0.06, [2.75, 0.3, 0.55]))]],
    ['hot', [mx(light)]],
    ['eye', [box(0.9, 0.07, 0.12, [0, 1.55, 0.5])]],
    ['cargo', [box(1.54, 0.1, 0.22, [[0, 0.1, -1.0], [0, -0.5, -1.0], [0, -1.1, -1.0]])]],
  ]);
}

// TALON: taller than it is wide, two engines one over the other, and wings
// swept down and back to points.
{
  const body = [[-2.3, 0, 0.3, 0.3, 0.3, 0.5, 0.4], [-0.8, 0, 0.2, 0.6, 0.6, 1.0, 0.8, 0.1], [0.8, 0, 0.1, 0.64, 0.64, 0.9, 0.9, 0.12], [2.2, 0, -0.2, 0.4, 0.4, 0.5, 0.6, 0.06], [3.5, 0, -0.62, 0.08, 0.08, 0.1, 0.18]];
  const up = jet([0, -2.25, 0.62], 0.4, 0.3), down = jet([0, -2.25, -0.1], 0.4, 0.3);
  const guns = [-2, -1, 0, 1, 2].map((i) => [0.5 * Math.sin(i * 0.5), -1.0 - 0.34 * Math.cos(i * 0.5)]);
  part('talon', [
    ['indigo', [
      hull(body, { p: 2.8, count: 6, capBot: 0.12 }),
      fin([[-0.4, 1.0], [-1.5, 2.3], [-2.5, 2.4], [-2.2, 0.8]], 'side', -0.05, 0.05, 0.025),
    ]],
    ['red', [
      mx(wing([[0.5, -0.2, 0.3, 1.3, 1.1, 0.17, 0.14], [3.0, -1.5, -1.5, 0.3, 0.5, 0.04, 0.04]])),
      // a blade of a prow
      hull([[1.0, 0, 0.36, 0.5, 0.5, 0.62, 0.3, 0.1], [2.2, 0, 0.0, 0.36, 0.36, 0.34, 0.3, 0.08], [3.6, 0, -0.6, 0.08, 0.08, 0.12, 0.1, 0.02]], { p: 2.8, count: 4, capBot: 0.08 }),
      // the wings' claws
      ...both(fin([[2.7, -1.3], [3.15, -1.2], [3.45, -3.0], [2.95, -2.0]], 'top', -1.56, -1.48, 0.025)),
    ]],
    ['frame', [
      up[0], down[0], box(0.7, 0.5, 1.5, [0, -2.0, 0.26], 0.1),
      box(0.9, 0.8, 0.5, [0, 1.6, -0.95], 0.1), ...guns.map(([x, z]) => rod([x * 0.7, 1.4, z + 0.1], [x, 3.3, z], 0.08)),
      box(1.0, 1.5, 0.5, [0, -0.5, -0.9], 0.1),
    ]],
    ['ember', [
      ...guns.map(([x, z]) => ball(0.075, [x, 3.32, z])),
      mx(line([[0.55, -1.28, 0.3], [3.0, -1.98, -1.5]], 0.04)),
      ...both(box(0.05, 1.3, 0.07, [0.6, 0.2, 0.62])),
    ]],
    ['hot', [up[1], down[1]]],
    ['eye', [box(0.07, 0.5, 0.36, [0, 1.92, 0.32]), box(0.5, 0.06, 0.08, [0, 1.75, 0.5])]],
    ['cargo', [box(1.04, 0.1, 0.2, [[0, -0.1, -0.95], [0, -0.5, -0.95], [0, -0.9, -0.95]])]],
  ]);
}

// ---- TURRETS ---------------------------------------------------------------------
// POST: the foot all of them stand on, from the surface (z = -1) to the collar
// the head turns on (z = 0). The view stretches it to reach.
part('post', [
  ['frame', [
    spun([[0, -1], [1.02, -1], [1.06, -0.93], [0.9, -0.86], [0.56, -0.74], [0.42, -0.4], [0.46, -0.16], [0.6, -0.08], [0.6, 0], [0, 0]], 20),
    `cyl(0.07,0.1, segs=6, at=(0,0,-0.84)) | radial(6, r=0.84)`,
  ]],
  ['char', [
    // three buttresses
    ...[0, 120, 240].map((a) => fin([[0.4, -0.2], [0.66, -0.3], [0.98, -0.88], [0.4, -0.88]], 'front', -0.07, 0.07, 0.02, ` | rot(0,0,${a + 30})`)),
  ]],
  ['steel', [`pipe(0.5,0.4,0.1, segs=20) | move(0,0,-0.52)`]],
  ['violet', [`${hoopOf(0.62, 0.03)} | move(0,0,-0.1)`, `${hoopOf(0.5, 0.025)} | move(0,0,-0.6)`]],
]);

// TWIN: two barrels either side of a visor, under plum armour.
{
  const body = [[-1.25, 0, 0.05, 0.5, 0.5, 0.34, 0.3], [-0.3, 0, 0.1, 0.78, 0.78, 0.52, 0.38, 0.06], [0.7, 0, 0.08, 0.7, 0.7, 0.46, 0.38, 0.08], [1.25, 0, 0, 0.42, 0.42, 0.26, 0.3]];
  part('twin', [
    ['plum', [hull(body, { p: 3.4, count: 5, capBot: 0.1, capTop: 0.1 })]],
    ['char', [
      // a shield at each cheek, and a fin
      ...both(fin([[-0.9, -0.38], [0.6, -0.38], [1.1, -0.1], [0.9, 0.5], [-0.5, 0.62], [-1.05, 0.3]], 'side', 0.82, 0.98, 0.04)),
      fin([[-0.9, 0.5], [0.4, 0.55], [0.1, 0.95], [-0.8, 0.84]], 'side', -0.05, 0.05, 0.02),
    ]],
    ['frame', [
      ...both(cyl(0.13, 1.7, 'y', [0.42, 1.65, -0.04], 12)), ...both(cyl(0.19, 0.55, 'y', [0.42, 1.2, -0.04], 12)), ...both(cyl(0.18, 0.28, 'y', [0.42, 2.3, -0.04], 12)),
      box(0.9, 0.3, 0.3, [0, 1.12, 0.24], 0.07), box(0.9, 0.5, 0.56, [0, -1.25, 0.02], 0.1),
      cyl(0.52, 0.28, 'z', [0, 0, -0.36], 16),
    ]],
    ['steel', [...both(cyl(0.2, 0.08, 'y', [0.42, 2.0, -0.04], 12))]],
    ['violet', [
      ...both(cyl(0.085, 0.04, 'y', [0.42, 2.44, -0.04], 10)),
      ...both(box(0.04, 0.6, 0.06, [[0.985, 0.0, 0.3], [0.985, 0.0, 0.14], [0.985, 0.0, -0.02]])),
    ]],
    ['veye', [lens(0.24, 1.5, 0.5, 0.55, [0, 1.22, 0.24])]],
  ]);
}

// LANCE: one long gun through a round mantlet, a sight beside it.
{
  part('lance', [
    ['char', [
      lens(0.74, 1, 1.1, 0.74, [0, -0.1, 0.04], 18),
      box(0.7, 0.6, 0.5, [0, -1.0, 0.0], 0.1),
    ]],
    ['red', [
      // the mantlet: two plates that meet at the gun
      ...both(fin([[0.16, -0.4], [0.95, -0.46], [1.05, 0.2], [0.6, 0.62], [0.16, 0.56]], 'front', 0.58, 0.7, 0.04, ' | move(-0.16,0,0) | rot(0,0,-16) | move(0.16,0,0)')),
      fin([[-0.7, 0.5], [0.3, 0.56], [0.0, 0.92], [-0.6, 0.84]], 'side', -0.05, 0.05, 0.02),
    ]],
    ['frame', [
      cyl(0.16, 2.7, 'y', [0, 1.75, 0.02], 12), cyl(0.26, 0.7, 'y', [0, 0.85, 0.02], 14),
      box(0.56, 0.4, 0.3, [0, 3.0, 0.02], 0.06),
      cyl(0.13, 0.9, 'y', [0.62, 0.5, 0.4], 10),
      cyl(0.5, 0.3, 'z', [0, 0, -0.36], 16),
    ]],
    ['steel', [cyl(0.2, 0.1, 'y', [[0, 1.7, 0.02], [0, 2.2, 0.02], [0, 2.65, 0.02]], 12), ...both(rod([0.3, -0.9, 0.2], [0.3, -0.3, 0.5], 0.05))]],
    ['violet', [
      cyl(0.1, 0.04, 'y', [0, 3.21, 0.02], 10), ...both(box(0.04, 0.3, 0.12, [0.29, 3.0, 0.02])),
      ...both(box(0.5, 0.04, 0.05, [0.58, 0.72, -0.2])),
    ]],
    ['veye', [cyl(0.1, 0.04, 'y', [0.62, 0.96, 0.4], 10)]],
  ]);
}

// FLAK: a low wide box, four short barrels in a square, a drum at each side.
{
  const body = [[-1.1, 0, 0.04, 0.7, 0.7, 0.34, 0.32], [-0.2, 0, 0.06, 0.9, 0.9, 0.42, 0.36, 0.04], [0.9, 0, 0.02, 0.82, 0.82, 0.36, 0.36, 0.04]];
  const at = [[0.5, 0.16], [-0.5, 0.16], [0.5, -0.16], [-0.5, -0.16]];
  part('flak', [
    ['indigo', [hull(body, { p: 4, count: 4, capBot: 0.1, capTop: 0.08 })]],
    ['red', [
      // a plate over the top, and the shields the barrels come through
      box(1.3, 1.5, 0.1, [0, -0.1, 0.46], 0.04),
      ...both(box(0.6, 0.12, 0.7, [0.5, 1.0, 0], 0.04)),
    ]],
    ['frame', [
      ...at.map(([x, z]) => cyl(0.1, 1.3, 'y', [x, 1.55, z], 10)), ...at.map(([x, z]) => cyl(0.13, 0.22, 'y', [x, 2.1, z], 10)),
      ...both(cyl(0.34, 0.3, 'x', [1.04, -0.3, 0], 14)),
      cyl(0.05, 0.5, 'z', [-0.4, -0.6, 0.75], 8), cyl(0.56, 0.3, 'z', [0, 0, -0.36], 16),
    ]],
    ['steel', [...both(cyl(0.2, 0.06, 'x', [1.21, -0.3, 0], 12)), fin([[-0.6, 0.86], [-0.2, 0.86], [-0.14, 1.12], [-0.66, 1.12]], 'front', 0.56, 0.62, 0.015)]],
    ['violet', [
      ...at.map(([x, z]) => cyl(0.06, 0.04, 'y', [x, 2.22, z], 8)),
      box(0.9, 0.05, 0.05, [0, -0.86, 0.5]), ...both(box(0.05, 0.9, 0.05, [0.67, -0.1, 0.5])),
    ]],
    ['veye', [box(0.3, 0.05, 0.14, [0, 1.07, 0])]],
  ]);
}

// ---- MINES ---------------------------------------------------------------------
// URCHIN: a ball in two hoops, spikes all round it, lamps between them.
part('urchin', [
  ['char', [`sphere(0.92, segs=20)`]],
  ['frame', [hoopOf(0.95, 0.11, 28), `${hoopOf(0.95, 0.11, 28)} | rot(90,0,0)`, `${hoopOf(0.95, 0.11, 28)} | rot(0,90,0)`]],
  ['red', [
    `cone(0.2,0.015,0.8, segs=10) | rot(0,90,0) | radial(4, r=1.3)`,
    `cone(0.2,0.015,0.8, segs=10) | move(0,0,1.3)`, `cone(0.015,0.2,0.8, segs=10) | move(0,0,-1.3)`,
    // and a shorter one in each of the eight corners
    `cone(0.15,0.015,0.55, segs=10) | rot(0,54.7,0) | move(0.69,0,0.69) | rot(0,0,45) | radial(4, r=0)`,
    `cone(0.015,0.15,0.55, segs=10) | rot(0,-54.7,0) | move(0.69,0,-0.69) | rot(0,0,45) | radial(4, r=0)`,
  ]],
  ['steel', [`cyl(0.24,0.08, segs=10, axis=x, at=(0.98,0,0)) | radial(4, r=0)`, `cyl(0.24,0.08, segs=10, at=[(0,0,0.98),(0,0,-0.98)])`]],
  ['ember', [`sphere(0.11, segs=8) | move(0.73,0,0.73) | radial(4, r=0)`, `sphere(0.11, segs=8) | move(0.73,0,-0.73) | radial(4, r=0)`]],
]);

// BUOY: a top, a collar of horns round its middle, a mast and a lamp over it,
// a spike under.
part('buoy', [
  ['char', [spun([[0, 1.0], [0.3, 0.9], [0.9, 0.22], [1.0, 0], [0.9, -0.22], [0.34, -0.84], [0, -0.9]], 18)]],
  ['red', [
    spun([[0.34, 0.88], [0.6, 0.6], [0.56, 0.54], [0.3, 0.82]], 18), spun([[0.5, -0.64], [0.72, -0.42], [0.76, -0.48], [0.54, -0.7]], 18),
    `cone(0.16,0.012,0.7, segs=10) | rot(180,0,0) | move(0,0,-1.2)`,
  ]],
  ['frame', [
    hoopOf(1.0, 0.12, 28),
    `cyl(0.09,0.34, segs=8, axis=x, at=(1.2,0,0)) | radial(6, r=0)`,
    cyl(0.03, 0.8, 'z', [0, 0, 1.35], 6),
  ]],
  ['steel', [`cyl(0.13,0.06, segs=8, axis=x, at=(1.08,0,0)) | radial(6, r=0)`, cyl(0.12, 0.1, 'z', [0, 0, 1.0], 10)]],
  ['ember', [
    `sphere(0.1, segs=8) | move(1.38,0,0) | radial(6, r=0)`, ball(0.09, [0, 0, 1.78]),
    `${hoopOf(0.72, 0.03)} | move(0,0,0.42)`,
  ]],
]);

// CAGE: a core, lit round its middle, hung in three rings with a block where
// each pair of them cross.
part('cage', [
  ['char', [`sphere(0.56, segs=16)`]],
  ['steel', [hoopOf(1.06, 0.06, 28), `${hoopOf(1.06, 0.06, 28)} | rot(90,0,0)`, `${hoopOf(1.06, 0.06, 28)} | rot(0,90,0)`]],
  ['red', [
    `box(0.34,0.34,0.34, at=(1.06,0,0)) | bevel(all,0.07) | radial(4, r=0)`,
    `box(0.34,0.34,0.34, at=[(0,0,1.06),(0,0,-1.06)]) | bevel(all,0.07)`,
  ]],
  ['frame', [
    `cyl(0.045,0.5, segs=6, axis=x, at=(0.8,0,0)) | radial(4, r=0)`, `cyl(0.045,0.5, segs=6, at=[(0,0,0.8),(0,0,-0.8)])`,
    `cone(0.1,0.012,0.4, segs=10) | rot(0,90,0) | radial(4, r=1.4)`, `cone(0.1,0.012,0.4, segs=10) | move(0,0,1.4)`, `cone(0.012,0.1,0.4, segs=10) | move(0,0,-1.4)`,
  ]],
  ['ember', [hoopOf(0.57, 0.03), `${hoopOf(0.57, 0.03)} | rot(90,0,0)`, `sphere(0.12, segs=8) | move(0.77,0,0.77) | radial(4, r=0)`, `sphere(0.12, segs=8) | move(0.77,0,-0.77) | radial(4, r=0)`]],
]);

process.exitCode = writeModel({
  model: 'foe',
  header: [
    '# foe.forma - WRITTEN BY tools/foes_model.mjs. Do not edit by hand: change',
    '# the shapes there and run it again. Each shape is a part of its own, named',
    '# <look>_<paint>_<n>; a look is all of its shapes together.',
    '# The enemy\'s flyers, gunships, turrets and mines, one part for each look.',
  ],
  parts, mats: MAT, exportIt: process.argv.includes('--export'),
});
