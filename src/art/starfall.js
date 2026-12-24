// starfall.js — stage 6's way, stood on end (its look is 'starfall'): the drop
// and the climb. world.js calls buildStarfall for it.
//
// The drop comes down at sixty degrees from where the mech is let go, high over
// the planet: through the burn, through the planet's shield, and into the storm
// under it. Out of the storm's foot it is over the high country where the dish
// stands, and that, the dish's fight and the lift-off from its far rim are
// art/dish.js's (look 'dish'). The climb goes up at sixty degrees from there,
// through the stones falling with the asteroid and up under it, to the seam:
// art/rock.js, built here and kept out of sight until the climb is near it.
//
// The drop's sky is one sphere. Under it is the planet, worked out per point
// from how high the mech is over the storm's top: its cloud, piled up where the
// storm is, its seas, and its cities lit on the night side. The air thickens as
// the mech comes down, and the sun is low ahead on the right, going down. Over
// the world is the shield, a skin of cells, lit in a ring where the mech goes
// through it (the cue 'shieldskin'). Rising out of the cloud ahead is the dish's
// column of light. In the burn the mech wears a sheath of fire and throws off
// embers. In the storm the walls of the way are its own cloud, dark and lit from
// inside; the banks across it (look 'cloudbank') are denser cloud, art/stormbank.js,
// and the gun platforms (look 'platform') hang in it on their lamps. The flak over the
// shield is drawn from sim.barrages.
//
// The drop begins in the drop ship's launch chute (art/dropship.js), built here
// and shown only while it can be seen. In the burn the flyers and gunships burn
// as the mech does, each in a sheath of fire with a streak behind it.
//
// The climb's sky is the dish's own (art/dish.js), its shield gone, with the
// same asteroid in it (art/asteroid.js), the same size (rockAngle),
// coming nearer all the way, its underside burning and the ship built into it
// showing as it comes. The stones in the way (looks 'stone' and 'split', and
// the small ones that break) are art/stones.js.
//
// Coming up under it the asteroid is all there is: from CLOSE short of the seam
// the body swells past the picture's edges (bodyAngle), rock and plating and
// red lamps from side to side. Then its smoke closes in and it is lost in it,
// and only then is the seam's cliff shown, in smoke of its own (veiled) that
// thins from the near side: it comes out of the smoke, as the same rock.
//
// What is drawn in the path's coordinates is made once. The light of each part
// of the way is in LIGHT, eased from one into the next.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from '../config.js';
import { buildRock } from './rock.js';
import { buildDropship } from './dropship.js';
import { SKY_VERT, SKY_FRAG } from './dish.js';
import { STARS_GL } from './stars.js';
import { buildBanks } from './stormbank.js';
import { buildStones, LINE_VERT, LINE_FRAG } from './stones.js';
import { buildAsteroid, rockAngle, ROCK_DIR } from './asteroid.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

// The light of each kind of place: fog (colour, near, far), the hemisphere's
// sky and ground, the key, the rim, the fill, the environment and exposure.
// 'dish' is what the lift-off ends in (art/dish.js), for the rockfall to ease from.
const LIGHT = {
  release: { fog: [0.006, 0.009, 0.02], near: 900, far: 5800, sky: [0.3, 0.4, 0.7], ground: [0.22, 0.3, 0.45], hemi: 0.55, key: [1, 0.93, 0.84], keyI: 1.7, rim: [0.4, 0.6, 1.1], rimI: 0.6, fill: 0.2, env: 0.4, exposure: 1.1 },
  burn: { fog: [0.16, 0.055, 0.025], near: 300, far: 3600, sky: [0.6, 0.35, 0.3], ground: [0.35, 0.15, 0.08], hemi: 0.6, key: [1, 0.62, 0.36], keyI: 1.5, rim: [1.4, 0.5, 0.15], rimI: 1.1, fill: 0.2, env: 0.4, exposure: 1.12 },
  shield: { fog: [0.05, 0.06, 0.13], near: 600, far: 4600, sky: [0.4, 0.42, 0.7], ground: [0.3, 0.22, 0.3], hemi: 0.65, key: [1, 0.72, 0.48], keyI: 1.4, rim: [0.45, 0.65, 1.2], rimI: 0.7, fill: 0.22, env: 0.42, exposure: 1.1 },
  cloud: { fog: [0.28, 0.18, 0.18], near: 4, far: 190, sky: [0.55, 0.45, 0.5], ground: [0.3, 0.2, 0.2], hemi: 1.0, key: [1, 0.7, 0.55], keyI: 0.55, rim: [0.6, 0.7, 1.1], rimI: 0.4, fill: 0.3, env: 0.5, exposure: 1.15 },
  dish: { fog: [0.13, 0.07, 0.1], near: 320, far: 5200, sky: [0.42, 0.4, 0.68], ground: [0.2, 0.11, 0.1], hemi: 0.75, key: [1, 0.56, 0.32], keyI: 1.1, rim: [0.55, 0.62, 1], rimI: 0.7, fill: 0.25, env: 0.35, exposure: 1.15 },
  rockfall: { fog: [0.09, 0.04, 0.06], near: 380, far: 4400, sky: [0.45, 0.32, 0.5], ground: [0.16, 0.08, 0.07], hemi: 0.65, key: [1, 0.48, 0.26], keyI: 1.5, rim: [0.45, 0.62, 1.15], rimI: 0.75, fill: 0.22, env: 0.38, exposure: 1.15 },
  under: { fog: [0.035, 0.012, 0.02], near: 350, far: 3800, sky: [0.5, 0.3, 0.4], ground: [0.12, 0.05, 0.05], hemi: 0.55, key: [1, 0.4, 0.2], keyI: 1.9, rim: [0.45, 0.65, 1.2], rimI: 0.9, fill: 0.22, env: 0.4, exposure: 1.2 },
};
const BLEND = { cloud: 70 };     // how far one light takes to ease into the next (160 where not said)

// Value noise, for shaping rock once.
function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  const a = lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v);
  const b = lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v);
  return lerp(a, b, w);
}
function fbm3(x, y, z, octaves = 4) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) { v += a * (vnoise(x * f, y * f, z * f) - 0.5); f *= 2.1; a *= 0.5; }
  return v;
}

// A material whose vertices carry `heat` (0..1): it glows where it is hot.
function heated(material, color, uniforms) {
  material.customProgramCacheKey = () => `heated ${color.join()}`;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float heat; varying float vHeat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = heat;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat; uniform float uBurn;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(${color.join(', ')}) * vHeat * vHeat * uBurn;`);
  };
  return material;
}

// A material in smoke of its own, on top of the scene's fog: uVeil is how thick
// it is, one over how far can be seen into it (0: none).
function veiled(material, uniforms) {
  material.customProgramCacheKey = () => 'veiled';
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uVeil;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(vFogDepth * uVeil, 0.0, 1.0));\n#endif');
  };
  return material;
}

// --- The drop's sky ------------------------------------------------------------------
// The planet has radius 1, the eye at 1 + uH over its centre; uOff is where the
// eye is over it, uS how high the shield is, uCell its cells' size, all in the
// planet's own units (world units times k). The storm's top is the planet's face.
const DROP_FRAG = `
  ${STARS_GL}
  uniform float uTime, uH, uS, uAir, uIn, uDip, uRip, uSkin, uCell;
  uniform vec3 uSun, uFog; uniform vec2 uOff, uCross;
  varying vec3 vDir;
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  // fw: how big a pixel is there; octaves finer than that are left out.
  float fbm(vec3 p, float fw) {
    float v = 0.0, a = 0.5, f = 1.0;
    for (int i = 0; i < 10; i++) {
      if (fw * f > 0.8) break;
      v += a * (noise(p * f) - 0.5) * (1.0 - smoothstep(0.3, 0.8, fw * f));
      f *= 2.07; a *= 0.52;
    }
    return v;
  }
  float hexDist(vec2 p) { p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x); }
  void main() {
    vec3 d = normalize(vDir);
    vec3 o = vec3(0.0, 1.0 + uH, 0.0);
    float toSun = max(dot(d, uSun), 0.0);
    float above = asin(clamp(d.y, -1.0, 1.0)) + uDip;
    vec3 sunFlat = normalize(vec3(uSun.x, 0.0, uSun.z));
    float sunSide = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), sunFlat), 0.0);
    // The limb: the air seen edge on, blue, gold toward the sun.
    vec3 limb = mix(vec3(0.1, 0.28, 0.8), vec3(1.0, 0.48, 0.2), pow(sunSide, 3.0) * 0.85);
    float b = dot(o, d), c = dot(o, o) - 1.0, disc = b * b - c;
    vec3 col;
    if (disc > 0.0 && b < 0.0) {
      float t = -b - sqrt(disc);
      vec3 n = normalize(o + d * t);
      float face = clamp(-dot(d, n), 0.04, 1.0);
      vec3 q = (n + vec3(uOff.x, 0.0, uOff.y)) * 26.0;
      float fw = t * 0.0016 * 26.0 / face;
      float lit = dot(n, uSun), day = smoothstep(-0.08, 0.12, lit);
      // Under the cloud: sea, and land, with its cities lit on the night side.
      float land = smoothstep(0.0, 0.06, fbm(q * 0.3 + 11.0, fw * 0.3));
      vec3 ground = mix(vec3(0.006, 0.016, 0.042), vec3(0.045, 0.04, 0.028), land) * (0.12 + 0.8 * day);
      float city = smoothstep(0.1, 0.28, fbm(q * 4.0 + 3.0, fw * 4.0)) * land;
      ground += vec3(1.3, 0.75, 0.35) * city * (1.0 - day) * 0.6;
      // The cloud: most of it, piled into towers where the storm is.
      float cl = fbm(q, fw);
      float cover = smoothstep(-0.04, 0.1, cl + 0.03), tall = smoothstep(0.04, 0.3, cl);
      vec3 tops = mix(vec3(0.62, 0.58, 0.55), vec3(0.95, 0.42, 0.24), 1.0 - smoothstep(0.0, 0.25, lit));
      // Lit from the sun's side, shadowed away from it: the towers stand up.
      float side = clamp(0.5 + 3.0 * (cl - fbm(q + uSun * 0.5, fw)), 0.0, 1.0);
      vec3 cloud = mix(vec3(0.12, 0.13, 0.19), tops, (0.25 + 0.75 * tall) * (0.45 + 0.55 * side)) * (0.3 + 0.7 * day);
      float bolt = step(0.992, hash(floor(q * 0.6) + vec3(floor(uTime * 4.0))));
      cloud += vec3(0.7, 0.7, 1.1) * bolt * tall * (1.0 - 0.6 * day);
      col = mix(ground, cloud, cover);
      // Seen edge on through the air: the limb's haze.
      col = mix(col, limb * (0.35 + 0.6 * uAir), pow(1.0 - face, mix(7.0, 2.5, uAir)));
    } else {
      col = vec3(0.003, 0.004, 0.012);
      col += vec3(0.85, 0.88, 1.0) * (stars(d, 150.0, 0.98) + stars(d, 50.0, 0.988)) * (1.0 - uAir) * smoothstep(0.0, 0.25, above);
      col += limb * exp(-max(above, 0.0) * mix(22.0, 4.0, uAir)) * (0.55 + 0.5 * uAir);
      col += vec3(0.04, 0.07, 0.17) * uAir * (1.0 - smoothstep(0.0, 1.4, above));
    }
    // The sun.
    col += vec3(3.0, 2.7, 2.3) * smoothstep(0.99955, 0.9998, toSun);
    col += vec3(1.0, 0.62, 0.32) * (pow(toSun, 10.0) * 0.4 + pow(toSun, 120.0) * 0.8);
    // The shield: a skin of cells over the world, and a ring of light running
    // out from where the mech went through.
    float rs = 1.0 + uS, cs = dot(o, o) - rs * rs, ds = b * b - cs;
    if (ds > 0.0 && uSkin > 0.0) {
      float t = cs > 0.0 ? -b - sqrt(ds) : -b + sqrt(ds);
      if (t > 0.0) {
        vec3 h = o + d * t;
        vec2 at = h.xz + uOff;
        vec2 p = at / uCell;
        vec2 r = vec2(1.0, 1.7320508), hr = r * 0.5;
        vec2 ga = mod(p, r) - hr, gb = mod(p - hr, r) - hr;
        vec2 gv = dot(ga, ga) < dot(gb, gb) ? ga : gb;
        float e = 0.5 - hexDist(gv), w = fwidth(e) * 1.5 + 0.01;
        float line = 1.0 - smoothstep(0.0, w, e);
        float fade = smoothstep(0.0, 0.2, abs(dot(d, normalize(h)))) * exp(-t / (uCell * 40.0));
        float ring = 0.0;
        if (uRip > 0.0) { float dd = length(at - uCross) / uCell; float off = (dd - uRip) * 0.9; ring = exp(-off * off) * exp(-uRip * 0.06); }
        col += vec3(0.4, 0.65, 1.05) * ((line * 0.022 + 0.003) * fade + ring * (0.12 + line * 1.6)) * uSkin;
      }
    }
    col = mix(col, uFog, uIn);
    gl_FragColor = vec4(col, 1.0);
  }`;

// The climb's sky is the dish's, with a way to fade it into the seam's.
// (Into the smoke at the top of the climb it goes the smoke's colour, as far
// as the smoke has closed in: the fog's colour, so that what the fog has
// swallowed is lost in it, and comes out of it as it nears, not as a shape
// of flat fog against a clear sky.)
const CLIMB_FRAG = SKY_FRAG.replace('uniform vec3 uSun, uRock;', 'uniform float uAlpha, uSmoke; uniform vec3 uSmokeCol, uSun, uRock;')
  .replace('gl_FragColor = vec4(col, 1.0);', 'gl_FragColor = vec4(mix(col, uSmokeCol, uSmoke), uAlpha);');

// Soft and bright at the edge, for a column of light or a sheath of fire.
const EDGE_VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
const COLUMN_FRAG = `
  uniform float uTime, uOn; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
    float run = 0.8 + 0.2 * sin(vUv.y * 60.0 - uTime * 10.0);
    float foot = smoothstep(0.0, 0.06, vUv.y) * (0.6 + 0.4 * smoothstep(0.85, 1.0, vUv.y));
    gl_FragColor = vec4(vec3(0.35, 0.6, 1.0) * soft * run * foot * uOn, 1.0);
  }`;
const SHEATH_FRAG = `
  uniform float uTime, uHeat; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main() {
    float edge = clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
    float along = clamp(vUv.y, 0.0, 1.0);     // 1 at the nose
    float streak = 0.55 + 0.45 * sin(vUv.x * 70.0 + sin(vUv.x * 13.0 + uTime) * 3.0) * sin(along * 24.0 + uTime * 46.0);
    vec3 hot = mix(vec3(1.3, 0.3, 0.07), vec3(2.4, 1.7, 1.1), pow(along, 3.0));
    float a = (pow(edge, 1.6) * 0.8 + pow(along, 8.0) * 0.5) * pow(along, 0.6) * streak * uHeat;
    gl_FragColor = vec4(hot * a, 1.0);
  }`;
// The sheath again, many drawn at once, each as hot as its own `heat` (the
// flyers burning in).
const EDGE_VERT_I = 'attribute float heat; varying float vHeat; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vHeat = heat; vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
// (Seen from behind, at a distance, its rings would make a moiré: softer on them.)
const SHEATH_FRAG_I = SHEATH_FRAG.replace('uniform float uTime, uHeat;', 'uniform float uTime; varying float vHeat;').replace('* uHeat;', '* vHeat;')
  .replace('float streak = 0.55 + 0.45 *', 'float streak = 0.8 + 0.2 *');
// The streak behind one: a cone with its light at the point, thin where it is seen across.
const TAIL_VERT_I = 'attribute float along; attribute float heat; varying float vHeat; varying float vA; varying vec3 vN; varying vec3 vV; varying float vSeed; void main() { vA = along; vHeat = heat; vSeed = position.x * 0.31 + position.z * 0.17; vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
const TAIL_FRAG_I = `
  uniform float uTime; varying float vHeat; varying float vA; varying vec3 vN; varying vec3 vV; varying float vSeed;
  void main() {
    float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.3);
    float lick = 0.65 + 0.35 * sin(vA * 18.0 - uTime * 11.0 + vSeed);
    float a = pow(clamp(1.0 - vA, 0.0, 1.0), 1.7) * smoothstep(0.0, 0.08, vA) * soft * lick;
    gl_FragColor = vec4(mix(vec3(2.0, 0.95, 0.3), vec3(0.8, 0.14, 0.04), clamp(vA, 0.0, 1.0)) * a * 0.55 * vHeat, 1.0);
  }`;

export function buildStarfall({ scene, stage, renderer, lights, tools, Mass, floorY, roofY, wallX, solidMat, glowMat }) {
  const { P, placeAt, world } = tools;
  const from = (look) => (stage.sections.find((q) => q.look === look) || {}).from;
  const BURN = from('burn'), SHIELD = from('shield'), CLOUD = from('cloud'), PULL = from('dish');
  const ROCKFALL = from('rockfall'), SEAM = from('seam');
  const dishA = stage.arenas.find((a) => a.look === 'dish'), RIM = dishA.exitS;
  const own = new THREE.Group();       // what is shown only where it is
  scene.add(own);
  const additive = (uniforms, vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...extra });
  const shared = { uTime: { value: 0 } };

  // --- The seam, kept out of sight until the climb is near it ---------------------------
  const rockSolid = new Mass(71), rockGlow = new Mass(73);
  const rock = buildRock({ scene, stage, lights, tools, Mass, solid: rockSolid, glow: rockGlow, floorY, wallX, renderer, solidMat });
  // It is shown in smoke of its own, which thins: materials of its own for
  // that, all but the frames' leaves (far along the seam, and the world's).
  const veilU = { uVeil: { value: 0 } };
  rock.root.traverse((o) => { if (o.material && o.material !== solidMat) veiled(o.material, veilU); });
  rock.root.add(rockSolid.mesh(veiled(solidMat.clone(), veilU)), rockGlow.mesh(veiled(glowMat.clone(), veilU)));
  rock.root.visible = false;
  // The top of the climb, in order: the asteroid swells from CLOSE and is past
  // the picture's edges by FILLS; its smoke closes in over SMOKE; it is lost in
  // it over LOST; and from SHOWN the cliff comes out of it, over VEIL.
  const CLOSE = SEAM - 1340, FILLS = SEAM - 700, FULL = 1.0;
  const SMOKE = [SEAM - 900, SEAM - 640], LOST = [SEAM - 740, SEAM - 660], SHOWN = SEAM - 660, VEIL = 170, THICK = 1 / 260;      // THICK: the cliff is 340 off when it is shown
  const between = (s, [a, b]) => smooth((s - a) / (b - a));
  // How big the asteroid looks from s (its radius, in radians): the sky's own
  // growing (rockAngle), and from CLOSE on up to all of the picture and more.
  const bodyAngle = (s) => { const a = rockAngle(s, RIM); return a + (FULL - a) * smooth(Math.pow(clamp((s - CLOSE) / (FILLS - CLOSE), 0, 1), 1.8)); };

  // --- The drop ship, where the mech is let go from ------------------------------------------
  const ship = buildDropship({ tools, Mass, solidMat, glowMat });
  own.add(ship.root);
  const SHIP_SEEN = 900;          // how far down the drop it is drawn: the side-on camera sees it go

  // --- The drop's sky ---------------------------------------------------------------------
  const topY = P(CLOUD, 0, 0)[1];                          // the storm's top
  const skin = (stage.cues || []).find((c) => c.type === 'shieldskin');
  const crossAt = P(skin ? skin.s : SHIELD, 0, 0);
  const K = 0.0857 / (P(0, 0, 0)[1] - topY);              // world units into the planet's: the horizon 0.4 down where the mech is let go
  const dropU = {
    ...shared, uH: { value: 0.08 }, uS: { value: (crossAt[1] - topY) * K }, uAir: { value: 0 }, uIn: { value: 0 }, uDip: { value: 0.4 },
    uRip: { value: 0 }, uSkin: { value: 1 }, uCell: { value: 110 * K }, uSun: { value: new THREE.Vector3() }, uFog: { value: new THREE.Color() },
    uOff: { value: new THREE.Vector2() }, uCross: { value: new THREE.Vector2(crossAt[0] * K, crossAt[2] * K) },
  };
  const dropSky = new THREE.Mesh(new THREE.SphereGeometry(4400, 64, 40), new THREE.ShaderMaterial({
    uniforms: dropU, vertexShader: SKY_VERT, fragmentShader: DROP_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  dropSky.renderOrder = -10; dropSky.frustumCulled = false;

  // --- The climb's sky: the dish's, its shield gone, the rock in it -----------------------
  const DUSK = new THREE.Vector3(0.78, -0.03, -0.62).normalize();
  const climbU = {
    ...shared, uSun: { value: DUSK }, uRock: { value: ROCK_DIR }, uGone: { value: 0.45 }, uDark: { value: 1e6 }, uSeen: { value: 1 },
    uDim: { value: 0.75 }, uAlpha: { value: 1 }, uSmoke: { value: 0 }, uSmokeCol: { value: new THREE.Color() },
  };
  const climbSky = new THREE.Mesh(new THREE.SphereGeometry(4300, 64, 32), new THREE.ShaderMaterial({
    uniforms: climbU, vertexShader: SKY_VERT, fragmentShader: CLIMB_FRAG, side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
  }));
  climbSky.renderOrder = -9; climbSky.frustumCulled = false;

  const sky = new THREE.Group();
  sky.add(dropSky, climbSky, rock.sky);

  // --- The dish's column of light, from the storm's top up to the shield it feeds --------
  const dishAt = P(dishA.cs, dishA.cx, 0), COLUMN = crossAt[1] - topY + 40;
  const columnU = { ...shared, uOn: { value: 1 } };
  const column = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, COLUMN, 24, 1, true).translate(0, COLUMN / 2, 0), additive(columnU, EDGE_VERT, COLUMN_FRAG));
  column.position.set(dishAt[0], topY - 40, dishAt[2]);
  column.frustumCulled = false;
  own.add(column);

  // --- The burn: a sheath of fire about the mech ------------------------------------------
  const sheathU = { ...shared, uHeat: { value: 0 } };
  const sheathG = new THREE.CylinderGeometry(0.5, 5.5, 13, 40, 6, true).rotateX(-Math.PI / 2).translate(0, 0.4, 3);
  const sheath = new THREE.Mesh(sheathG, additive(sheathU, EDGE_VERT, SHEATH_FRAG));
  sheath.matrixAutoUpdate = false; sheath.frustumCulled = false; sheath.renderOrder = 4;
  own.add(sheath);
  // How hot the burn is at a distance along the way: 0 out of it.
  const burnAt = (s) => (s > BURN - 40 && s < SHIELD + 60 ? smooth((s - BURN) / 150) * (1 - smooth((s - (SHIELD - 150)) / 170)) : 0);
  // The flyers and gunships burning in with it: each a sheath of fire, and a
  // streak behind, back up the way.
  const FLAMES = 40, STREAK = 34;
  const flameHeat = new THREE.InstancedBufferAttribute(new Float32Array(FLAMES), 1);
  const flameG = sheathG.clone();
  flameG.setAttribute('heat', flameHeat);
  const flames = new THREE.InstancedMesh(flameG, additive(shared, EDGE_VERT_I, SHEATH_FRAG_I), FLAMES);
  const streakG = new THREE.CylinderGeometry(0.25, 1.1, STREAK, 10, 6, true);
  streakG.setAttribute('along', new THREE.Float32BufferAttribute(Array.from({ length: streakG.attributes.position.count }, (_, i) => streakG.attributes.position.getY(i) / STREAK + 0.5), 1));
  streakG.translate(0, STREAK / 2 + 1.5, 0).rotateX(Math.PI / 2);
  streakG.setAttribute('heat', flameHeat);
  const streaks = new THREE.InstancedMesh(streakG, additive(shared, TAIL_VERT_I, TAIL_FRAG_I), FLAMES);
  for (const m of [flames, streaks]) { m.count = 0; m.frustumCulled = false; m.renderOrder = 4; own.add(m); }

  // --- The wreckage coming down the burn behind the mech (burn.js) ----------------------------
  // Torn hull: a crumpled slab the size of its box in the rules, with frames
  // sticking out of its back, white-hot on its front where the air meets it,
  // in the same sheath of fire and streak as the flyers; and its line, as the
  // stones' are, running on ahead of it down the tube. A few shapes, each
  // stretched to the piece.
  const wreckU = { uBurn: { value: 1 } };
  const wreckMat = heated(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.13, 0.13, 0.15), roughness: 0.75, metalness: 0.25, flatShading: true }), [2.2, 0.6, 0.12], wreckU);
  const wreckShapes = [0, 1, 2].map((k) => {
    const parts = [];
    // The skin, a plate across the front; and behind it the frames, torn off
    // short, and the stringers that ran between them.
    parts.push(new THREE.BoxGeometry(1, 1, 0.14, 12, 12, 1).translate(0, 0, -0.43));
    for (let i = 0; i < 4; i++) {
      const x = -0.36 + i * 0.24 + 0.04 * Math.sin(k * 3 + i), d = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(k * 7.1 + i * 3.3));
      parts.push(new THREE.BoxGeometry(0.06, 0.9, d, 1, 4, 3).translate(x, 0.03 * Math.cos(i + k), -0.36 + d / 2));
    }
    for (let j = 0; j < 2; j++) parts.push(new THREE.BoxGeometry(0.85, 0.05, 0.1, 6, 1, 1).translate(0.04 * Math.sin(k + j), -0.22 + j * 0.44, -0.3));
    const g = mergeGeometries(parts), a = g.attributes.position, heat = [], V = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i);
      const n = fbm3(V.x * 3 + k * 11, V.y * 3 + k * 5, k * 1.7, 3);
      // Crumpled back from the front, and its edges torn in.
      V.z += 0.22 * n * (0.5 + Math.abs(V.x) + Math.abs(V.y));
      const edge = Math.max(Math.abs(V.x), Math.abs(V.y)), tear = 0.22 * Math.max(0, fbm3(Math.atan2(V.y, V.x) * 2.5 + k * 9, k, 0.5, 3) + 0.15);
      const pull = 1 - tear * smooth((edge - 0.3) / 0.2);
      V.x *= pull; V.y *= pull;
      a.setXYZ(i, V.x, V.y, V.z);
      // White-hot on the front, the torn edges hottest.
      heat.push(Math.min(1, smooth((-V.z - 0.3) / 0.15) * (0.35 + 0.8 * Math.max(0, n + 0.25)) + 0.6 * smooth((edge * pull - 0.38) / 0.1) * smooth((-V.z) / 0.4)));
    }
    g.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
    g.computeVertexNormals();
    return g;
  });
  const DEBRIS = 6, wrecks = [];
  for (let i = 0; i < DEBRIS; i++) {
    const m = new THREE.Mesh(wreckShapes[i % wreckShapes.length], wreckMat);
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false;
    own.add(m); wrecks.push(m);
  }
  const wreckFadeA = new THREE.InstancedBufferAttribute(new Float32Array(DEBRIS), 1);
  const wreckLineG = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  wreckLineG.setAttribute('fade', wreckFadeA);
  const wreckLines = new THREE.InstancedMesh(wreckLineG, additive(shared, LINE_VERT, LINE_FRAG), DEBRIS);
  wreckLines.count = 0; wreckLines.frustumCulled = false; wreckLines.renderOrder = 2;
  own.add(wreckLines);

  // --- The storm: its walls, the banks across the way, the platforms -------------------------
  // All in `storm`, out of sight until the mech is in it: the storm's top is
  // only the sky's, and would not hide them.
  const END = PULL + 40, storm = new THREE.Group();
  own.add(storm);
  const cloudTex = (() => {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d');
    let seed = 91; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 260; i++) {
      const x = rnd() * N, y = N * (0.5 + (rnd() - 0.5) * 0.85), r = 10 + rnd() * 40, v = 150 + rnd() * 105;
      const mid = 1 - Math.abs(y / N - 0.5) * 2;
      for (const dx of [-N, 0, N]) {
        const grad = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        grad.addColorStop(0, `rgba(${v},${v},${v},${0.35 * mid})`); grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = grad; g.beginPath(); g.arc(x + dx, y, r, 0, TAU); g.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const wallMat = new THREE.MeshStandardMaterial({ map: cloudTex, color: new THREE.Color(0.42, 0.36, 0.4), roughness: 1, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: new THREE.Color(0, 0, 0) });
  {
    const pos = [], uv = [], idx = [], DS = 10;
    for (const [side, out] of [[-1, 2], [-1, 9], [1, 2], [1, 9]]) {
      const base = pos.length / 3, lift = out * 1.7;
      let n = 0;
      for (let s = CLOUD - 40; s <= END; s += DS, n++) {
        const x = side * (wallX(s) + out), lo = floorY(s) - 30 - lift, hi = roofY(s) + 30 + lift;
        for (const [y, v] of [[lo, 0], [hi, 1]]) { pos.push(...P(s, x, y)); uv.push(s / 70 + out * 0.37, v); }
      }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, wallMat); m.frustumCulled = false; m.renderOrder = 1;
    wallMat.userData.behind = true;       // it goes round the way: smoke is inside it (gbuffer.js)
    storm.add(m);
  }
  // The banks across the way (stormbank.js).
  const bankBoxes = stage.obstacles.filter((o) => o.look === 'cloudbank'), banks = buildBanks({ banks: bankBoxes, P, wall: (s) => wallX(s) + 2 }), struck = new THREE.Vector3();
  storm.add(banks.root);
  // The platforms: decks of plate hung in the cloud, lamps at their corners and under them.
  const METAL = [0.15, 0.15, 0.17], METAL_DARK = [0.08, 0.08, 0.09], AMBER = [1.6, 0.7, 0.14], RED = [2.2, 0.25, 0.12];
  const deck = new Mass(97), deckLamps = new Mass(101);
  for (const o of stage.obstacles.filter((q) => q.look === 'platform')) {
    const { s0, s1, x0, x1, y0, y1 } = o, mx = (x0 + x1) / 2, ms = (s0 + s1) / 2;
    const cube = (a0, a1, b0, b1, c0, c1) => [P(a0, b0, c0), P(a1, b0, c0), P(a0, b1, c0), P(a1, b1, c0), P(a0, b0, c1), P(a1, b0, c1), P(a0, b1, c1), P(a1, b1, c1)];
    deck.box(cube(s0, s1, x0, x1, y0, y1), METAL);
    deck.box(cube(s0 + 0.6, s1 - 0.6, x0 + 0.6, x1 - 0.6, y0 - 0.8, y0), METAL_DARK);           // its keel
    deck.box(cube(s0 - 0.3, s1 + 0.3, x0 - 0.3, x1 + 0.3, y1 - 0.5, y1), METAL_DARK);           // a lip round the deck
    for (const [a, b] of [[s0, x0], [s0, x1], [s1, x0], [s1, x1]]) {
      const sa = a === s0 ? a : a - 0.7, xb = b === x0 ? b : b - 0.7;
      deckLamps.box(cube(sa, sa + 0.7, xb, xb + 0.7, y1, y1 + 0.5), AMBER);
      deckLamps.box(cube(sa, sa + 0.7, xb, xb + 0.7, y0 - 0.5, y0), RED);
    }
    deckLamps.box(cube(ms - 0.3, ms + 0.3, mx - 0.3, mx + 0.3, y0 - 1.6, y0 - 0.8), RED);
  }
  storm.add(deck.mesh(solidMat), deckLamps.mesh(glowMat));

  // --- The flak over the shield: drawn from sim.barrages -----------------------------------
  // Each is a frame across the way, bright at its edges, faintly ruled inside.
  const flat = new THREE.PlaneGeometry(1, 1);
  const FLAK_FRAG = `
    uniform vec3 uColor; uniform vec2 uSize; uniform float uFill, uTime; varying vec2 vUv;
    void main() {
      vec2 e = min(vUv, 1.0 - vUv) * uSize;
      float edge = 1.0 - smoothstep(0.25, 0.7, min(e.x, e.y));
      float rule = smoothstep(0.75, 1.0, sin(vUv.y * uSize.y * 0.9 + uTime * 8.0)) * uFill;
      gl_FragColor = vec4(uColor * (edge + rule + uFill * 0.15), 1.0);
    }`;
  const flakMat = () => additive({ uColor: { value: new THREE.Color() }, uSize: { value: new THREE.Vector2(1, 1) }, uFill: { value: 0 }, uTime: shared.uTime },
    'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', FLAK_FRAG);
  const flak = [];
  for (let i = 0; i < 4; i++) {
    const g = { band: new THREE.Mesh(flat, flakMat()), a: new THREE.Mesh(flat, flakMat()), b: new THREE.Mesh(flat, flakMat()), wall: new THREE.Mesh(flat, flakMat()) };
    for (const m of Object.values(g)) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.visible = false; m.renderOrder = 3; own.add(m); }
    flak.push(g);
  }
  const burst = new Set();

  // --- The stones in the way (stones.js) -------------------------------------------------
  const stones = buildStones({ stage, tools, from: ROCKFALL });
  stones.root.userData.both = true;        // drawn on the lift-off too, in the dish's place (world.js)
  scene.add(stones.root);
  const FM = new THREE.Matrix4(), FS = new THREE.Vector3();

  // --- The asteroid, in the climb's sky, the size it is seen at (rockAngle) ----------------
  const asteroid = buildAsteroid(), AIR = new THREE.Color(0.05, 0.045, 0.1);
  own.add(asteroid.root);

  // --- Each picture -------------------------------------------------------------------
  const foe = { tint: 1, lamp: 1 };
  const mine = {}, theirs = {}, mixed = {};
  const keyDir = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), SC = new THREE.Vector3(), C = new THREE.Color();
  const BELOW = new THREE.Vector3(0.2, -1, 0.3).normalize(), SMOKE_COL = [0.075, 0.03, 0.03];
  let clock = 0, skinT = -1, bolt = 0;

  function lightAt(s, out) {
    const i = stage.sectionIndex(s), q = stage.sections[i], prev = stage.sections[Math.max(0, i - 1)];
    const B = LIGHT[q.look] || LIGHT.under, A = LIGHT[prev.look] || B, k = smooth((s - q.from) / (BLEND[q.look] || 160));
    return mixLight(A, B, k, out);
  }
  function mixLight(A, B, k, out) {
    for (const key of Object.keys(A)) out[key] = Array.isArray(A[key]) ? A[key].map((v, j) => lerp(v, B[key][j], k)) : lerp(A[key], B[key], k);
    return out;
  }
  function apply(L) {
    scene.fog.color.setRGB(L.fog[0], L.fog[1], L.fog[2]); scene.fog.near = L.near; scene.fog.far = L.far;
    if (scene.background) scene.background.copy(scene.fog.color);
    scene.environmentIntensity = L.env; renderer.toneMappingExposure = L.exposure;
    lights.hemi.color.setRGB(...L.sky); lights.hemi.groundColor.setRGB(...L.ground); lights.hemi.intensity = L.hemi;
    lights.key.color.setRGB(...L.key); lights.key.intensity = L.keyI;
    lights.rim.color.setRGB(...L.rim); lights.rim.intensity = L.rimI; lights.fill.intensity = L.fill;
  }
  function read(out) {
    out.fog = scene.fog.color.toArray(); out.near = scene.fog.near; out.far = scene.fog.far;
    out.sky = lights.hemi.color.toArray(); out.ground = lights.hemi.groundColor.toArray(); out.hemi = lights.hemi.intensity;
    out.key = lights.key.color.toArray(); out.keyI = lights.key.intensity; out.rim = lights.rim.color.toArray(); out.rimI = lights.rim.intensity;
    out.fill = lights.fill.intensity; out.env = scene.environmentIntensity; out.exposure = renderer.toneMappingExposure;
    return out;
  }

  function frame(sim, dt, camera, fx) {
    clock += dt;
    shared.uTime.value = clock % 1000;
    const p = sim.player, s = p.s, arena = sim.mode === 'arena', A = arena ? sim.stage.arena : null;
    const inCore = !!A && A.look === 'core';
    ship.root.visible = !arena && s < SHIP_SEEN;
    const drop = !arena && s < PULL + 60, climb = !arena && s > RIM - 60;
    const near = inCore || (!arena && s > SHOWN);
    rock.root.visible = near;
    veilU.uVeil.value = arena ? 0 : THICK * (1 - smooth((s - SHOWN) / VEIL));
    stones.root.visible = climb && s < SEAM;
    if (stones.root.visible) stones.frame(sim, dt);
    if (inCore) {
      // The core lights itself: only the seam's sky, behind it.
      dropSky.visible = climbSky.visible = asteroid.root.visible = false; rock.sky.visible = true;
      column.visible = sheath.visible = false;
      rock.frame(sim, dt);
      return;
    }
    if (arena) return;         // the dish's fight is the dish's place

    // The light: each part of the way's, and into the seam's at its end. At the
    // top of the climb the burning rock's smoke closes in, and the cliff the
    // seam is cut into comes out of it.
    lightAt(s, mine);
    const smoke = !arena ? between(s, SMOKE) : 0;
    if (smoke > 0) {
      mine.fog = mine.fog.map((v, j) => lerp(v, SMOKE_COL[j], smoke));
      mine.near = lerp(mine.near, 25, smoke); mine.far = lerp(mine.far, 520, smoke);
    }
    if (s > SEAM - 300) {
      rock.frame(sim, dt);
      read(theirs);
      apply(mixLight(mine, theirs, smooth((s - (SEAM - 300)) / 300), mixed));
    } else {
      apply(mine);
      // The key: the sun on the way down, the asteroid's burning on the way up.
      if (drop) keyDir.copy(dropU.uSun.value); else keyDir.copy(ROCK_DIR);
      lights.key.position.copy(keyDir); lights.rim.position.copy(BELOW);
    }

    // The drop's sky.
    dropSky.visible = drop; column.visible = drop;
    storm.visible = !arena && s > CLOUD - 30 && s < END + 20;
    if (drop) {
      const alt = Math.max(0.5, camera.position.y - topY), h = alt * K;
      dropU.uH.value = h; dropU.uDip.value = Math.acos(1 / (1 + h));
      dropU.uAir.value = 1 - Math.pow(clamp(alt / (P(0, 0, 0)[1] - topY), 0, 1), 0.6);
      dropU.uIn.value = smooth((s - (CLOUD - 25)) / 50);
      dropU.uFog.value.copy(scene.fog.color);
      dropU.uOff.value.set(camera.position.x * K, camera.position.z * K);
      dropU.uSun.value.set(DUSK.x, lerp(0.26, -0.03, Math.pow(clamp(s / PULL, 0, 1), 1.6)), DUSK.z).normalize();
      dropU.uRip.value = skinT < 0 ? 0 : (clock - skinT) * 9;
      if (skinT >= 0 && clock - skinT > 8) skinT = -1;
      columnU.uOn.value = 1 - dropU.uIn.value;
    }

    // The burn: the sheath, hotter the faster the mech goes, and embers off it.
    const burn = arena ? 0 : burnAt(s);
    sheath.visible = burn > 0.01;
    if (sheath.visible) {
      const fast = clamp(p.speed / CFG.BASE_SPEED, 0.6, 1.6);
      // Hotter still as the mech's heat rises (burn.js), and flickering near full.
      const hot = p.heat || 0;
      sheathU.uHeat.value = burn * (0.4 + 0.45 * fast + 0.35 * hot) * (0.9 + (0.1 + 0.25 * smooth((hot - 0.7) / 0.3)) * Math.sin(clock * 37));
      placeAt(p.s, p.x, p.y, sheath.matrix); sheath.matrixWorldNeedsUpdate = true;
      W.setFromMatrixColumn(sheath.matrix, 2);           // back down the path
      // Shed off the nose, they slow in the air and fall behind.
      const n = Math.round(burn * fast * 1.5 + Math.random() * 0.8);
      for (let i = 0; i < n; i++) {
        world(p.s + 2 + Math.random() * 3, p.x + (Math.random() - 0.5) * 4, p.y + (Math.random() - 0.5) * 4, V);
        fx.sparks(V, SC.copy(W).multiplyScalar(-p.speed * 0.75), 1, C.setRGB(2.4, 0.9, 0.25), 5, 0.06, 0.45);
      }
    }
    // And whatever flies in it with the mech: each as hot as the burn is where it is.
    let nf = 0;
    if (!arena && s > BURN - 300 && s < SHIELD + 60) {
      for (const e of sim.enemies) {
        if ((e.type !== 'flyer' && e.type !== 'gunship') || nf >= FLAMES) continue;
        const k = burnAt(e.s);
        if (k < 0.02) continue;
        placeAt(e.s, e.x, e.y, FM).scale(FS.setScalar(e.type === 'gunship' ? 1.45 : 0.85));
        flames.setMatrixAt(nf, FM); streaks.setMatrixAt(nf, FM);
        flameHeat.setX(nf, k * (0.8 + 0.2 * Math.sin(clock * 29 + e.id * 1.7)));
        nf++;
        if (Math.random() < dt * 18 * k) {
          W.setFromMatrixColumn(FM, 2).normalize();
          world(e.s + 1.5, e.x + (Math.random() - 0.5) * 3, e.y + (Math.random() - 0.5) * 3, V);
          fx.sparks(V, SC.copy(W).multiplyScalar(-p.speed * 0.75), 1, C.setRGB(2.4, 0.9, 0.25), 5, 0.06, 0.4);
        }
      }
    }
    // The wreckage: each piece stretched to its box, burning as the flyers do,
    // and its line ahead of it down the tube while it is behind the mech:
    // bright if the mech is in its way.
    let nw = 0;
    const r = CFG.PLAYER_RADIUS + 0.4;
    for (const m of wrecks) m.visible = false;
    for (const q of arena ? [] : sim.debris) {
      // Each piece keeps its shape: the mesh of its number, unless that is taken.
      const m = wrecks[q.id % DEBRIS].visible ? wrecks.find((x) => !x.visible) : wrecks[q.id % DEBRIS];
      if (!m) break;
      const w = q.x1 - q.x0, h = q.y1 - q.y0, len = q.s1 - q.s0, cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, k = Math.max(0.35, burnAt(q.s1));
      placeAt((q.s0 + q.s1) / 2, cx, cy, m.matrix).scale(FS.set(w, h, len));
      m.matrixWorldNeedsUpdate = true; m.visible = true;
      // A sheath of fire would hide it, so its fire is a glow on its front and
      // what it sheds off its torn edges, falling behind it.
      world(q.s1 + 1, cx, cy, V);
      fx.glow(V, 0.9 * Math.max(w, h), C.setRGB(1.6, 0.55, 0.15), 0.35 * k * (0.85 + 0.15 * Math.sin(clock * 31 + q.id * 2.3)));
      W.setFromMatrixColumn(m.matrix, 2).normalize();
      for (let i = Math.round(dt * 160 * k * (0.5 + Math.random())); i > 0; i--) {
        const side = Math.random() < 0.5, a = Math.random();
        const ex = side ? (Math.random() < 0.5 ? q.x0 : q.x1) : q.x0 + a * w, ey = side ? q.y0 + a * h : (Math.random() < 0.5 ? q.y0 : q.y1);
        world(q.s1 - Math.random() * len, ex, ey, V);
        fx.sparks(V, SC.copy(W).multiplyScalar(-CFG.DEBRIS_SPEED * CFG.BASE_SPEED * (0.6 + 0.2 * Math.random())), 1, C.setRGB(2.4, 0.9, 0.25), 6, 0.1, 0.6);
      }
      if (q.s0 <= p.s && !q.hit) {
        placeAt(q.s1, cx, cy, FM).scale(FS.set(0.3, 0.3, -CFG.DEBRIS_LINE));
        wreckLines.setMatrixAt(nw, FM);
        wreckFadeA.setX(nw, p.x > q.x0 - r && p.x < q.x1 + r && p.y > q.y0 - r && p.y < q.y1 + r ? 1 : 0.35);
        nw++;
      }
    }
    wreckLines.count = nw;
    if (nw) { wreckLines.instanceMatrix.needsUpdate = true; wreckFadeA.needsUpdate = true; }
    flames.count = streaks.count = nf;
    if (nf) { flames.instanceMatrix.needsUpdate = streaks.instanceMatrix.needsUpdate = true; flameHeat.needsUpdate = true; }

    // The storm: lightning inside it, lighting the cloud.
    const look = stage.sections[stage.sectionIndex(s)].look, stormy = look === 'cloud';
    if (stormy && Math.random() < dt * 0.7) {
      bolt = 0.6 + Math.random() * 0.6;
      // Inside the next bank there is, or deep in the cloud if there is none.
      const o = bankBoxes.find((q) => q.s1 > s + 12);
      world(o ? (o.s0 + o.s1) / 2 : s + 60, (Math.random() - 0.5) * 24, o ? (o.y0 + o.y1) / 2 : -14, struck);
    }
    bolt = Math.max(0, bolt - dt * (bolt > 0.5 ? 9 : 4));
    const lit = stormy ? bolt * (0.6 + 0.4 * Math.sin(clock * 90)) : 0;
    wallMat.emissive.setRGB(0.35 * lit, 0.35 * lit, 0.5 * lit);
    if (storm.visible) banks.frame(clock, lit, struck);
    if (lit > 0) { scene.fog.color.offsetHSL(0, 0, 0.06 * lit); if (scene.background) scene.background.copy(scene.fog.color); lights.hemi.intensity += lit; }
    foe.lamp = stormy ? 1.4 : 1;

    // The flak.
    for (let i = 0; i < flak.length; i++) {
      const g = flak[i], b = sim.mode === 'path' && drop ? sim.barrages[i] : null;
      g.band.visible = g.a.visible = g.b.visible = !!b && b.t > 0;
      g.wall.visible = !!b && b.t <= 0;
      if (!b) continue;
      const f = floorY(b.s), r = roofY(b.s), mid = (b.x0 + b.x1) / 2, wide = b.x1 - b.x0, tall = r - f + 8;
      if (b.t > 0) {
        const k = b.t / CFG.BARRAGE_FUSE, beat = 0.75 + 0.25 * Math.sin(clock * (10 + 26 * (1 - k)));
        const band = g.band.material.uniforms, ua = g.a.material.uniforms, ub = g.b.material.uniforms;
        placeAt(b.s, mid, (f + r) / 2, g.band.matrix).scale(SC.set(wide, tall, 1));
        band.uColor.value.setRGB(1.2, 0.12, 0.05).multiplyScalar((0.3 + 0.7 * (1 - k)) * beat); band.uSize.value.set(wide, tall); band.uFill.value = 0.25;
        const out = CFG.BARRAGE_DEPTH * (0.1 + 2.2 * k);
        placeAt(b.s - out, mid, (f + r) / 2, g.a.matrix).scale(SC.set(wide, tall, 1));
        placeAt(b.s + out, mid, (f + r) / 2, g.b.matrix).scale(SC.set(wide, tall, 1));
        ua.uColor.value.setRGB(2.2, 0.8, 0.25).multiplyScalar(0.4 + 0.8 * (1 - k)); ub.uColor.value.copy(ua.uColor.value);
        ua.uSize.value.set(wide, tall); ub.uSize.value.set(wide, tall); ua.uFill.value = ub.uFill.value = 0;
      } else {
        const u = 1 - b.wall / CFG.BARRAGE_WALL;
        const wall = g.wall.material.uniforms;
        placeAt(b.s, mid, (f + r) / 2, g.wall.matrix).scale(SC.set(wide, tall, 1));
        wall.uColor.value.setRGB(1.6, 0.55, 0.15).multiplyScalar((1 - u) * 0.7); wall.uSize.value.set(wide, tall); wall.uFill.value = 1;
        if (!burst.has(b.id)) {
          // They go off: bursts all through the band.
          burst.add(b.id);
          for (let x = b.x0 + 4; x < b.x1; x += 9) for (let y = f + 3; y < r; y += 8) {
            world(b.s + (Math.random() - 0.5) * CFG.BARRAGE_DEPTH * 1.4, x + (Math.random() - 0.5) * 4, y + (Math.random() - 0.5) * 4, V);
            fx.flash(V, null, 6, C.setRGB(2.6, 1.1, 0.35), 0.35, 1.4);
            fx.sparks(V, null, 5, C, 20, 0.15, 0.5);
          }
        }
      }
      for (const m of Object.values(g)) m.matrixWorldNeedsUpdate = true;
    }

    // The climb's sky, and the asteroid in it, fading into the seam's.
    const into = smooth((s - (SEAM - 320)) / 240);
    climbSky.visible = climb && into < 1;
    rock.sky.visible = near && into > 0;
    climbU.uAlpha.value = 1 - into;
    climbU.uSeen.value = 1 - smoke; climbU.uDim.value = 0.75 * (1 - 0.55 * smoke);
    climbU.uSmoke.value = smoke; climbU.uSmokeCol.value.copy(scene.fog.color);
    // Dimmed by its smoke, then lost in it; and close to, as dark as the cliff that comes out of that.
    const close = smooth((s - CLOSE) / (FILLS - CLOSE));
    asteroid.frame({
      eye: camera.position, dt, angle: bodyAngle(s), air: C.copy(AIR).lerp(scene.fog.color, Math.min(1, smoke * 3)),
      haze: Math.max(0.12 * (1 - close), 0.92 * smoke), dark: 1 - 0.45 * close, burn: (1 - smoke) ** 2,
      fade: climb && s > ROCKFALL - 30 ? 1 - between(s, LOST) : 0,
    });
  }

  // The mech going through the shield: a ring of light runs out from it.
  function consume(e) {
    if (e.type === 'shieldskin') skinT = clock;
    rock.consume(e);
  }

  return { sky, frame, consume, foe };
}
