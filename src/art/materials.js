// materials.js — the palette and the shared materials of every model: painted
// armour, bare frame, light, and the see-through energy used for vanes,
// flames and shields.

import * as THREE from 'three';
import { dress } from './surface.js';

const hdr = (r, g, b) => new THREE.Color(r, g, b);

export const PAL = {
  // The player's mech: pearl plating over dark navy, cyan light.
  pearl: 0xb4bfd0,
  pearlDim: 0x8996ab,
  navy: 0x141b2a,
  steel: 0x3a404c,
  gunmetal: 0x1c1f26,
  cyan: hdr(0.16, 1.2, 1.85),
  cyanHot: hdr(0.9, 2.1, 2.5),
  amber: hdr(2.4, 1.05, 0.2),
  // Enemies: charcoal and dark red, hot orange light. Turrets and the boss lean violet.
  char: 0x23252d,
  rust: 0x5a1f1c,
  crimson: 0x7a2420,
  bone: 0x9a938c,
  ember: hdr(2.6, 0.85, 0.18),
  emberHot: hdr(3.2, 1.9, 0.7),
  violet: hdr(1.9, 0.45, 2.4),
  plum: 0x3a2440,
  red: hdr(2.8, 0.3, 0.22),
  blade: hdr(0.3, 1.55, 2.9),     // the energy blade: blue, as in the start screen's picture
  // Pickups
  power: hdr(0.5, 2.4, 1.2),
  repair: hdr(0.4, 1.4, 2.6),
  white: hdr(3, 3, 3),
};

// What each material name in the Forma models is painted. A name not listed
// keeps the colour it was modelled with.
export const PAINT = {
  armor_char: 0x565a66, armor_red: 0xd0452a, armor_plum: 0x7a4aa0, armor_bone: 0xd9d3c6,
  armor_grey: 0x75757b,
  armor_light: 0xb0afae,
  armor_indigo: 0x3d374c,
  armor_orange: 0xd96a1c,
  armor_gun: 0x2f3138,                              // the mechs' guns: dark, but painted, so their edges show
  armor_night: 0x2c2e37, armor_crimson: 0x9c2a20,  // the rival's frame
  armor_ash: 0x4a3832, armor_shell: 0x9a9388,      // the small machines': a burnt shield, and their pale parts
  armor_rust: 0xb4582a, armor_umber: 0x57301f,     // the crab's: rust, and the darker plates on it
  frame: 0x191a1e,
  frame_steel: 0x6c7078,
  glow_visor: hdr(0.2, 1.2, 0.9),
  glow_cyan: hdr(0.16, 1.2, 1.85),
  glow_amber: hdr(1.5, 0.48, 0.1), glow_glare: hdr(1.8, 0.95, 0.3),  // the rival's
};

export const MATS = {
  // The mechs' plating: painted metal under a thin, worn lacquer. Its plates
  // are modelled, so what is laid over it (surface.js) is only the small
  // things: a part seam here and there, slots, studs, stencils and wear. Its frame is bare metal with a
  // finer, fainter version of the same pattern.
  armor: dress(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.44, clearcoat: 0.35, clearcoatRoughness: 0.3 }), { kind: 'fine', scale: 0.62, bump: 0.8, tint: 0.9, rough: 0.5, wear: 0.55 }),
  frame: dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.42 }), { scale: 2.1, bump: 0.7, tint: 0.7, rough: 0.5, wear: 0.25, bare: 0x4a4d55 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
// Enemies are drawn many at a time, so their plating is the cheaper kind.
// Each instance's colour multiplies in: white normally, brighter when hit.
// It has the mech's seams and wear all the same, laid on broader and fainter.
export const FOE_MATS = {
  armor: dress(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.38 }), { scale: 0.55, bump: 0.8, tint: 0.7, rough: 0.5, wear: 0.3, bare: 0x6c7078 }),
  frame: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.45 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

// See-through energy: brightest along one edge (v = 0) and fading across,
// with a slow ripple running along it. Additive, so it only ever adds light.
export function energyMaterial(color, { power = 1.6, ripple = 0.25 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color.clone() }, uTime: { value: 0 }, uLevel: { value: 1 }, uPower: { value: power }, uRipple: { value: ripple } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime, uLevel, uPower, uRipple; varying vec2 vUv;
      void main() {
        float across = pow(clamp(1.0 - vUv.y, 0.0, 1.0), uPower);
        float along = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float wave = 1.0 - uRipple + uRipple * sin(vUv.x * 22.0 - uTime * 9.0 + vUv.y * 5.0);
        gl_FragColor = vec4(uColor * across * along * wave * uLevel, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

// A thruster flame: a cone that is white-hot at its mouth and thins to
// nothing. uv.y runs from the mouth (0) to the tip (1).
export function flameMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color.clone() }, uTime: { value: 0 }, uLevel: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime, uLevel; varying vec2 vUv;
      void main() {
        float t = clamp(vUv.y, 0.0, 1.0);
        float body = pow(1.0 - t, 1.6);
        float flick = 0.85 + 0.15 * sin(t * 40.0 - uTime * 60.0);
        vec3 c = mix(uColor, vec3(1.2, 1.7, 1.9), pow(1.0 - t, 6.0));
        gl_FragColor = vec4(c * body * flick * uLevel, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
