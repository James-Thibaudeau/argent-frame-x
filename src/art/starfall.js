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
// inside; the banks across it (look 'cloudbank') are denser cloud, and the gun
// platforms (look 'platform') hang in it on their lamps. The flak over the
// shield is drawn from sim.barrages.
//
// The drop begins in the drop ship's launch chute (art/dropship.js), built here
// and shown only while it can be seen. In the burn the flyers and gunships burn
// as the mech does, each in a sheath of fire with a streak behind it.
//
// The climb's sky is the dish's own (art/dish.js), its shield gone, with the
// asteroid in it: in front of that, a body of its own the same size (rockAngle),
// coming nearer all the way, its underside burning and the ship built into it
// showing as it comes. The stones in the way (look 'stone') burn on their
// undersides and trail fire up behind them.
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
import { gapHalfWidth } from '../sim.js';
import { buildRock } from './rock.js';
import { buildDropship } from './dropship.js';
import { ROCK_DIR, rockAngle, SKY_VERT, SKY_FRAG } from './dish.js';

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
      vec3 cellS = floor(d * 230.0);
      col += vec3(0.85, 0.88, 1.0) * step(0.9965, hash(cellS)) * (0.4 + 0.6 * hash(cellS + 3.0)) * (1.0 - uAir) * smoothstep(0.0, 0.25, above);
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
const TAIL_VERT = 'attribute float along; varying float vA; varying vec3 vN; varying vec3 vV; varying float vSeed; void main() { vA = along; vSeed = position.x * 0.31 + position.z * 0.17; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
// The same, one of many drawn at once (the small stones).
const TAIL_VERT_I = TAIL_VERT.replace('vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal);',
  'vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);');
// A stone's line down the tube ahead of it: brightest at the stone, with
// dashes running along it the way the stone is coming.
// Where it runs by the eye it fades, or it would be a bar across the picture.
const LINE_VERT = 'attribute float fade; varying float vA; varying float vF; varying float vD; void main() { vA = position.z; vF = fade; vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vD = -w.z; gl_Position = projectionMatrix * w; }';
const LINE_FRAG = `
  uniform float uTime; varying float vA; varying float vF; varying float vD;
  void main() {
    float dash = smoothstep(0.3, 0.55, fract(vA * 24.0 - uTime * 3.0));
    float a = pow(clamp(1.0 - vA, 0.0, 1.0), 1.2) * smoothstep(0.0, 0.02, vA) * (0.3 + 0.7 * dash) * vF * smoothstep(8.0, 45.0, vD);
    gl_FragColor = vec4(vec3(2.4, 0.75, 0.2) * a * 0.7, 1.0);
  }`;
const TAIL_FRAG = `
  uniform float uTime, uOn; varying float vA; varying vec3 vN; varying vec3 vV; varying float vSeed;
  void main() {
    float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.3);
    float lick = 0.65 + 0.35 * sin(vA * 18.0 - uTime * 11.0 + vSeed);
    float a = pow(clamp(1.0 - vA, 0.0, 1.0), 1.7) * smoothstep(0.0, 0.08, vA) * soft * lick;
    gl_FragColor = vec4(mix(vec3(2.0, 0.95, 0.3), vec3(0.8, 0.14, 0.04), clamp(vA, 0.0, 1.0)) * a * 0.55 * uOn, 1.0);
  }`;
// The sheath and the tail again, many drawn at once, each as hot as its own
// `heat` (the flyers burning in).
const EDGE_VERT_I = 'attribute float heat; varying float vHeat; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vHeat = heat; vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }';
// (Seen from behind, at a distance, its rings would make a moiré: softer on them.)
const SHEATH_FRAG_I = SHEATH_FRAG.replace('uniform float uTime, uHeat;', 'uniform float uTime; varying float vHeat;').replace('* uHeat;', '* vHeat;')
  .replace('float streak = 0.55 + 0.45 *', 'float streak = 0.8 + 0.2 *');
const TAIL_VERT_H = TAIL_VERT_I.replace('attribute float along;', 'attribute float along; attribute float heat; varying float vHeat;').replace('vA = along;', 'vA = along; vHeat = heat;');
const TAIL_FRAG_H = TAIL_FRAG.replace('uniform float uTime, uOn;', 'uniform float uTime; varying float vHeat;').replace('* uOn,', '* vHeat,');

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
    uGrow: { value: 1 }, uDim: { value: 0.75 }, uDisc: { value: 1 }, uAlpha: { value: 1 }, uSmoke: { value: 0 }, uSmokeCol: { value: new THREE.Color() },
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
  const streaks = new THREE.InstancedMesh(streakG, additive(shared, TAIL_VERT_H, TAIL_FRAG_H), FLAMES);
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
    storm.add(m);
  }
  // The banks: cloud as thick as stone, puff on puff, filling each box.
  const puffMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.27, 0.3), roughness: 1, metalness: 0, emissive: new THREE.Color(0, 0, 0) });
  puffMat.userData.finish = false;                   // cloud: nothing to feel
  {
    const banks = stage.obstacles.filter((o) => o.look === 'cloudbank'), list = [];
    let seed = 17; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const o of banks) {
      const ms = (o.s0 + o.s1) / 2, ls = o.s1 - o.s0, h = o.y1 - o.y0, r = Math.min(5, h / 2 + 1.2);
      const rows = Math.max(1, Math.round(h / (r * 1.3)));
      for (let j = 0; j < rows; j++) {
        const y = rows === 1 ? (o.y0 + o.y1) / 2 : o.y0 + r * 0.8 + (h - r * 1.6) * j / (rows - 1);
        for (let x = o.x0 + r * 0.6; x < o.x1 - r * 0.3; x += r * (1.1 + rnd() * 0.5)) {
          list.push({ s: ms + (rnd() - 0.5) * ls * 0.3, x, y: y + (rnd() - 0.5) * r * 0.3, rx: r * (1 + rnd() * 0.4), ry: r * (0.8 + rnd() * 0.3), rs: ls * (0.55 + rnd() * 0.25), a: rnd() * TAU });
        }
      }
    }
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), puffMat, Math.max(1, list.length));
    const M = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Matrix4();
    list.forEach((q, i) => {
      placeAt(q.s, q.x, q.y, M).multiply(R.makeRotationZ(q.a)).multiply(S.makeScale(q.rx, q.ry, q.rs));
      mesh.setMatrixAt(i, M);
    });
    mesh.count = list.length; mesh.frustumCulled = false;
    storm.add(mesh);
  }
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

  // --- The stones in the way, burning on their undersides --------------------------------
  // They come down the climb all together (rockfall.js), so the big ones are
  // made as one heap, in `field`, and that is moved down the climb by how far
  // they have come (sim.rockfall.off): the climb is straight where they are.
  // The small ones, which break, are drawn each where it is. Each stone has its
  // line running on ahead of it down the tube, along its way, brighter where
  // the mech is in that way.
  const burnU = { uBurn: { value: 1 } };
  const both = new THREE.Group();          // drawn on the lift-off too, in the dish's place (world.js)
  both.userData.both = true;
  scene.add(both);
  const field = new THREE.Group();         // what comes down with the rockfall
  both.add(field);
  const DOWN = (() => { const a = P(ROCKFALL + 1, 0, 0), b = P(ROCKFALL + 2, 0, 0); return new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]); })();
  const stoneMat = heated(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.25, 0.22), roughness: 0.95, metalness: 0.05, flatShading: true }), [1.5, 0.36, 0.07], burnU);
  const tailU = { ...shared, uOn: { value: 1 } };
  // The big ones, a heap of them: lumps that fill their boxes, and a tail of fire straight up from each.
  const heap = (list) => {
    const pos = [], heat = [], tpos = [], tnorm = [], talong = [], tailIdx = [];
    const M = new THREE.Matrix4(), V = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
    let k = 0;
    for (const o of list) {
      const ms = (o.s0 + o.s1) / 2, mx = (o.x0 + o.x1) / 2, my = (o.y0 + o.y1) / 2, r = (o.x1 - o.x0) / 2, rs = (o.s1 - o.s0) / 2, ry = (o.y1 - o.y0) / 2;
      placeAt(ms, mx, my, M); C.setFromMatrixPosition(M);
      const g = new THREE.IcosahedronGeometry(1, 3), a = g.attributes.position;
      k++;
      for (let i = 0; i < a.count; i++) {
        V.fromBufferAttribute(a, i);
        // Between a ball and the box it fills, lumped.
        const m = Math.max(Math.abs(V.x), Math.abs(V.y), Math.abs(V.z)), j = 1 + 0.22 * fbm3(V.x * 2.2 + k * 7, V.y * 2.2, V.z * 2.2 + k, 3);
        V.lerp(N.copy(V).divideScalar(m), 0.5).multiplyScalar(j);
        V.set(V.x * r, V.y * ry, V.z * rs).applyMatrix4(M);
        pos.push(V.x, V.y, V.z);
        const low = -(V.y - C.y) / Math.max(r, ry), crack = smooth((vnoise(V.x * 0.9, V.y * 0.9, V.z * 0.9) - 0.45) / 0.3);
        heat.push(smooth((low - 0.35) / 0.6) * (0.45 + 0.55 * crack));
      }
      // Its tail of fire, straight up.
      const len = r * 6, tg = new THREE.CylinderGeometry(r * 0.3, r * 0.95, len, 14, 6, true), ta = tg.attributes.position, tn = tg.attributes.normal;
      for (let i = 0; i < ta.count; i++) {
        V.fromBufferAttribute(ta, i);
        talong.push(V.y / len + 0.5);
        tpos.push(C.x + V.x, C.y + V.y + len / 2 + r * 0.2, C.z + V.z);
        N.fromBufferAttribute(tn, i); tnorm.push(N.x, N.y, N.z);
      }
      const ti = tg.index.array, base = tpos.length / 3 - ta.count;
      tailIdx.push(...Array.from(ti, (q) => q + base));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
    g.computeVertexNormals();
    const stones = new THREE.Mesh(g, stoneMat); stones.frustumCulled = false;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
    tg.setAttribute('normal', new THREE.Float32BufferAttribute(tnorm, 3));
    tg.setAttribute('along', new THREE.Float32BufferAttribute(talong, 1));
    tg.setIndex(tailIdx);
    const tails = new THREE.Mesh(tg, additive(tailU, TAIL_VERT, TAIL_FRAG)); tails.frustumCulled = false; tails.renderOrder = 2;
    return [stones, tails];
  };
  const bigs = stage.obstacles.filter((q) => q.look === 'stone');
  if (bigs.some((o) => o.rockfall)) field.add(...heap(bigs.filter((o) => o.rockfall)));
  if (bigs.some((o) => !o.rockfall)) both.add(...heap(bigs.filter((o) => !o.rockfall)));

  // The small ones (enemies of type 'stone'): a few shapes, each instanced,
  // burning on the side that is down in the world, with their tails.
  const SHAPES = 4, smallMax = stage.rockfall ? stage.rockfall.spawns.filter((q) => q.type === 'stone').length : 0;
  const smalls = [];
  let smallTails = null;
  if (smallMax) {
    const M = new THREE.Matrix4(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    placeAt(ROCKFALL + 1, 0, 0, M);
    const down = new THREE.Vector3(0, -1, 0).applyMatrix4(M.extractRotation(M).invert());   // the world's down, in a stone's own frame
    for (let k = 0; k < SHAPES; k++) {
      const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position, heat = [];
      const squash = new THREE.Vector3(1 + 0.18 * Math.sin(k * 2.1), 1 - 0.15 * Math.cos(k * 1.3), 1 + 0.2 * Math.sin(k * 3.7 + 1));
      for (let i = 0; i < a.count; i++) {
        V.fromBufferAttribute(a, i);
        V.multiplyScalar(1 + 0.3 * fbm3(V.x * 1.8 + k * 13, V.y * 1.8 + k * 3, V.z * 1.8, 3)).multiply(squash);
        a.setXYZ(i, V.x, V.y, V.z);
        const crack = smooth((vnoise(V.x * 2.5 + k * 5, V.y * 2.5, V.z * 2.5) - 0.45) / 0.3);
        heat.push(smooth((V.dot(down) - 0.3) / 0.6) * (0.5 + 0.5 * crack));
      }
      g.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
      g.computeVertexNormals();
      const m = new THREE.InstancedMesh(g, stoneMat, smallMax);
      m.count = 0; m.frustumCulled = false;
      both.add(m); smalls.push(m);
    }
    const len = 6, tg = new THREE.CylinderGeometry(0.3, 0.95, len, 10, 4, true), ta = tg.attributes.position, along = [];
    for (let i = 0; i < ta.count; i++) along.push(ta.getY(i) / len + 0.5);
    tg.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
    tg.translate(0, len / 2 + 0.2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, down.clone().negate()));
    smallTails = new THREE.InstancedMesh(tg, additive(tailU, TAIL_VERT_I, TAIL_FRAG), smallMax);
    smallTails.count = 0; smallTails.frustumCulled = false; smallTails.renderOrder = 2;
    both.add(smallTails);
  }

  // Their lines: a thin streak down the tube from the front of each, dashes
  // running along it towards the mech.
  const LINES = bigs.length + smallMax;
  const lineG = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const fadeA = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, LINES)), 1);
  lineG.setAttribute('fade', fadeA);
  const lines = new THREE.InstancedMesh(lineG, additive(shared, LINE_VERT, LINE_FRAG), Math.max(1, LINES));
  lines.count = 0; lines.frustumCulled = false; lines.renderOrder = 2;
  both.add(lines);
  let fieldOf = null, fieldBigs = [];
  const FM = new THREE.Matrix4(), FS = new THREE.Vector3(), MOVE_FAR = 900;
  function fieldFrame(sim) {
    const F = sim.rockfall, p = sim.player, r = CFG.PLAYER_RADIUS + 0.4;
    field.position.copy(DOWN).multiplyScalar(F ? F.off : 0);
    if (fieldOf !== sim) { fieldOf = sim; fieldBigs = F ? F.list.filter((o) => o.look === 'stone') : []; }
    let n = 0;
    const line = (s0, x, y, w, on) => {
      const ds = s0 - p.s;
      if (!F || !F.on || n >= LINES || ds < -10 || ds > MOVE_FAR) return;
      placeAt(s0, x, y, FM).scale(FS.set(w, w, CFG.STONE_LINE));
      lines.setMatrixAt(n, FM);
      fadeA.setX(n, smooth((MOVE_FAR - ds) / 300) * (on ? 1 : 0.35));
      n++;
    };
    for (const o of fieldBigs) line(o.s0, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 0.22, p.x > o.x0 - r && p.x < o.x1 + r && p.y > o.y0 - r && p.y < o.y1 + r);
    for (const m of smalls) m.count = 0;
    if (smallTails) smallTails.count = 0;
    for (const e of sim.enemies) {
      if (e.type !== 'stone') continue;
      const m = smalls[e.id % SHAPES];
      placeAt(e.s, e.x, e.y, FM).scale(FS.setScalar(e.radius));
      if (m.count < smallMax) m.setMatrixAt(m.count++, FM);
      if (smallTails.count < smallMax) smallTails.setMatrixAt(smallTails.count++, FM);
      line(e.s - e.radius, e.x, e.y, 0.14, Math.hypot(p.x - e.x, p.y - e.y) < e.radius + r);
    }
    for (const m of smalls) m.instanceMatrix.needsUpdate = true;
    if (smallTails) smallTails.instanceMatrix.needsUpdate = true;
    lines.count = n; lines.instanceMatrix.needsUpdate = true; fadeA.needsUpdate = true;
  }

  // --- The stone that fills the tube (look 'split'), and the rival's cut through it ----------
  // Two halves of one stone, each its side of the cut's plane: what lies over
  // the line is pressed flat onto it, and that face is white-hot. Until it is
  // cut they meet, and are one stone; then they part as wide as the gap is
  // (gapHalfWidth: the rules' own), and turn a little as they go.
  const splits = stage.obstacles.flatMap((o, index) => (o.look === 'split' ? [{ o, index }] : [])).map(({ o, index }) => {
    const group = new THREE.Group(), c = Math.cos(o.tilt || 0), n = Math.sin(o.tilt || 0);
    group.matrixAutoUpdate = false;
    placeAt((o.s0 + o.s1) / 2, 0, 0, group.matrix);
    // Far wider than the tube: there is no way round it.
    const RX = 78, RY = 46, RS = (o.s1 - o.s0) / 2 + 8, V = new THREE.Vector3(), N = new THREE.Vector3();
    const halves = [1, -1].map((side) => {
      const g = new THREE.IcosahedronGeometry(1, 5), a = g.attributes.position, heat = [];
      for (let i = 0; i < a.count; i++) {
        V.fromBufferAttribute(a, i);
        const m = Math.max(Math.abs(V.x), Math.abs(V.y), Math.abs(V.z)), j = 1 + 0.16 * fbm3(V.x * 2.4 + 11, V.y * 2.4, V.z * 2.4, 4);
        V.lerp(N.copy(V).divideScalar(m), 0.45).multiplyScalar(j);
        V.set(V.x * RX, V.y * RY, V.z * RS);
        const low = -V.y / RY, crack = smooth((vnoise(V.x * 0.15, V.y * 0.15, V.z * 0.15) - 0.45) / 0.3);
        let h = smooth((low - 0.3) / 0.6) * (0.45 + 0.55 * crack);
        // Over the cut's line, onto it.
        const over = ((V.x - o.gx) * c + (V.y - o.gy) * n) * side;
        if (over < 0) { V.x -= c * over * side; V.y -= n * over * side; h = 0.75 + 0.25 * crack; }
        a.setXYZ(i, V.x, V.y, V.z);
        heat.push(h);
      }
      g.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, stoneMat); mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, side };
    });
    (o.rockfall ? field : both).add(group);
    return { index, c, n, halves, live: null, of: null };
  });
  function splitFrame(sim) {
    for (const q of splits) {
      if (q.of !== sim) { q.of = sim; q.live = sim.obstacles.find((o) => o.index === q.index) || null; }
      const o = q.live, k = o && o.cut ? o.cut.k : 0, w = o ? gapHalfWidth(o) + (k > 0 ? 0.4 : 0) : 0;
      for (const h of q.halves) {
        h.mesh.position.set(q.c * w * h.side, q.n * w * h.side, 0);
        h.mesh.rotation.set(0, 0.05 * k * h.side, -0.06 * k * h.side);
      }
    }
  }

  // --- The asteroid, a body in the climb's sky, the size it is seen at (rockAngle) -------
  const BODY_D = 2600;
  const body = new THREE.Group();
  body.renderOrder = -8;
  const bodyMats = [];
  {
    const g = new THREE.IcosahedronGeometry(1, 48), a = g.attributes.position, heat = [], V = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i);
      const j = 1 + 0.16 * fbm3(V.x * 1.6 + 3, V.y * 1.6, V.z * 1.6, 5) + 0.05 * fbm3(V.x * 9, V.y * 9 + 5, V.z * 9, 3);
      const down = -V.y;
      V.multiplyScalar(j).multiply(new THREE.Vector3(1.18, 0.86, 1));
      a.setXYZ(i, V.x, V.y, V.z);
      const crack = smooth((vnoise(V.x * 7, V.y * 7, V.z * 7) - 0.5) / 0.25);
      heat.push(smooth((down - 0.45) / 0.5) * (0.25 + 0.75 * crack) + 0.35 * crack * smooth((down - 0.1) / 0.4));
    }
    g.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
    g.computeVertexNormals();
    const mat = heated(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.25, 0.23), roughness: 0.95, metalness: 0.05, flatShading: true, fog: false, transparent: true }), [1.3, 0.3, 0.05], burnU);
    bodyMats.push(mat);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -8;
    body.add(m);
    // The ship built into it, on the side the climb comes up under: plating in
    // blocks, long decks, and red lamps.
    const plate = new Mass(83), lampsM = new Mass(89), c0 = ROCK_DIR.clone().negate();
    const t1 = new THREE.Vector3().crossVectors(c0, new THREE.Vector3(0, 1, 0)).normalize(), t2 = new THREE.Vector3().crossVectors(t1, c0);
    let seed = 29; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const surface = (d) => (1 + 0.16 * fbm3(d.x * 1.6 + 3, d.y * 1.6, d.z * 1.6, 5)) * 0.98;
    const P3 = (o, u, v, w, a, b, c) => { const p = o.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(w, c); p.multiply(new THREE.Vector3(1.18, 0.86, 1)); return [p.x, p.y, p.z]; };
    for (let i = 0; i < 70; i++) {
      const ang = Math.sqrt(rnd()) * 0.45, rot = rnd() * TAU;
      const d = c0.clone().addScaledVector(t1, Math.cos(rot) * ang).addScaledVector(t2, Math.sin(rot) * ang).normalize();
      const u = new THREE.Vector3().crossVectors(d, t2).normalize(), v = new THREE.Vector3().crossVectors(u, d);
      const o = d.clone().multiplyScalar(surface(d)), long = rnd() < 0.25;
      const hu = long ? 0.12 + rnd() * 0.1 : 0.015 + rnd() * 0.035, hv = long ? 0.012 + rnd() * 0.01 : 0.015 + rnd() * 0.03, hh = 0.02 + rnd() * 0.035;
      const box = [];
      for (const c of [0, 1]) for (const b of [0, 1]) for (const a of [0, 1]) box.push(P3(o, u, v, d, a ? hu : -hu, b ? hv : -hv, c ? hh : -0.04));
      plate.box(box, rnd() < 0.5 ? [0.42, 0.42, 0.46] : [0.3, 0.3, 0.33]);
      if (rnd() < 0.6) {
        const lamp = [];
        for (const c of [0, 1]) for (const b of [0, 1]) for (const a of [0, 1]) lamp.push(P3(o, u, v, d, (a ? 1 : -1) * 0.004 + hu * 0.7, (b ? 1 : -1) * 0.004, hh + (c ? 0.006 : 0)));
        lampsM.box(lamp, [2.6, 0.3, 0.12]);
      }
    }
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3, fog: false, transparent: true, emissive: new THREE.Color(0.09, 0.03, 0.02) });
    const lm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true });
    bodyMats.push(pm, lm);
    for (const m of [mat, pm]) m.userData.tone = m.color.clone();
    for (const mm of [plate.mesh(pm), lampsM.mesh(lm)]) { mm.renderOrder = -8; body.add(mm); }
  }
  body.visible = false;
  own.add(body);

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
    both.visible = climb && s < SEAM;
    if (both.visible) { splitFrame(sim); fieldFrame(sim); }
    if (inCore) {
      // The core lights itself: only the seam's sky, behind it.
      dropSky.visible = climbSky.visible = body.visible = false; rock.sky.visible = true;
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
    if (stormy && Math.random() < dt * 0.7) bolt = 0.6 + Math.random() * 0.6;
    bolt = Math.max(0, bolt - dt * (bolt > 0.5 ? 9 : 4));
    const lit = stormy ? bolt * (0.6 + 0.4 * Math.sin(clock * 90)) : 0;
    wallMat.emissive.setRGB(0.35 * lit, 0.35 * lit, 0.5 * lit); puffMat.emissive.copy(wallMat.emissive);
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
    const grow = bodyAngle(s);
    climbU.uGrow.value = Math.sin(grow) / 0.045 * 0.82;          // inside the body's edge: only its glow and its tail show
    climbU.uSeen.value = 1 - smoke; climbU.uDim.value = 0.75 * (1 - 0.55 * smoke);
    climbU.uSmoke.value = smoke; climbU.uSmokeCol.value.copy(scene.fog.color);
    const fade = (1 - 0.5 * smoke) * (1 - between(s, LOST));       // dimmed by its smoke, then lost in it
    body.visible = climb && s > ROCKFALL - 30 && fade > 0;
    if (body.visible) {
      body.position.copy(camera.position).addScaledVector(ROCK_DIR, BODY_D);
      body.scale.setScalar(BODY_D * Math.sin(grow));
      // Close to, it is as dark as the cliff that comes out of its smoke.
      const dark = 1 - 0.5 * smooth((s - CLOSE) / (FILLS - CLOSE));
      for (const m of bodyMats) { m.opacity = fade; if (m.userData.tone) m.color.copy(m.userData.tone).multiplyScalar(dark); }
      burnU.uBurn.value = 0.8 + 0.2 * Math.sin(clock * 1.7);
    }
    tailU.uOn.value = 1;
  }

  // The mech going through the shield: a ring of light runs out from it.
  function consume(e) {
    if (e.type === 'shieldskin') skinT = clock;
    rock.consume(e);
  }

  return { sky, frame, consume, foe };
}
