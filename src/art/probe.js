// probe.js — image-based lighting: what every surface has all round it to be
// lit by and to reflect. It is a photograph of the place in high dynamic
// range, as an HDRI is, but taken by the game where the mech is and kept up to
// date: the sky, its sun, the walls, the lamps, brighter than white where they
// are. The coast at dawn, the desert at noon and the core each light the same
// armour their own way, and what a roughened plate reflects is what is there.
//
// It is taken a face of a cube at a time, one a frame, into `raw`; a full turn
// is then evened out into `mixed` (relight), a little at a time so nothing
// jumps; and that is spread by roughness into the mip levels of `env` (GGX,
// weighted samples), one level a frame. scene.environment is `env`, in the form
// three.js's materials read (as its PMREMGenerator's).
//
// Relighting: the places' own light was set by eye against one made-up
// surrounding (lighting.js), so a photograph is brought to the same brightness
// over all, and keeps its colours, its directions and its contrast. A part of
// the made-up one stays in as well: studio lights, for the mech's edges.

import * as THREE from 'three';
import { LAYER } from './gbuffer.js';
import { makePass } from './screen.js';

const STUDIO = 0.45;                   // how much of the made-up surrounding stays
const GAIN = [0.4, 5];                 // the least and most a photograph is brought up or down: what is still wanting is studio light
const SETTLE = 0.5;                    // how far each full turn moves it to what is there now
const BRIGHTEST = 24;                  // a sun's disc is the key light's to give: it is held down here

// Where on a cube a point of a face looks, as WebGL lays the faces out.
const FACE_GLSL = `
  uniform int uFace;
  vec3 toward() {
    vec2 q = vUv * 2.0 - 1.0;
    return normalize(uFace == 0 ? vec3(1.0, -q.y, -q.x) : uFace == 1 ? vec3(-1.0, -q.y, q.x) : uFace == 2 ? vec3(q.x, 1.0, q.y)
      : uFace == 3 ? vec3(q.x, -1.0, -q.y) : uFace == 4 ? vec3(q.x, -q.y, 1.0) : vec3(-q.x, -q.y, -1.0));
  }
`;

const cube = (size, extra) => {
  const t = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: true, depthBuffer: false, ...extra });
  return t;
};

export function createProbe(renderer, scene, studio, { size = 128, samples = 40 } = {}) {
  const raw = cube(size, { depthBuffer: true }), turns = [cube(size), cube(size)];
  let mixed = 0;
  // The prefiltered one: its levels are drawn into, not made from each other.
  const env = cube(size, { generateMipmaps: false }), last = Math.log2(size) - 3;
  for (let l = 0; l <= last; l++) env.texture.mipmaps.push({ width: size >> l, height: size >> l });
  env.texture.isPMREMTexture = true;
  env.texture.name = 'probe';

  const eye = new THREE.CubeCamera(1.5, 6000, raw);
  eye.layers.set(LAYER.PROBE);
  eye.coordinateSystem = renderer.coordinateSystem;
  eye.updateCoordinateSystem();

  const studioLast = studio.mipmaps.length - 1;
  const relight = makePass({ uFace: 0, tRaw: null, tWas: null, tStudio: studio, uSettle: 1 }, `
    uniform samplerCube tRaw, tWas, tStudio; uniform float uSettle;
    ${FACE_GLSL}
    const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
    float mean(samplerCube t, float lod) {
      float s = 0.0;
      for (int i = 0; i < 3; i++) { vec3 a = vec3(i == 0, i == 1, i == 2); s += dot(min(textureLod(t, a, lod).rgb + textureLod(t, -a, lod).rgb, vec3(16.0)), LUMA); }
      return s / 6.0;
    }
    void main() {
      vec3 d = toward();
      vec3 here = min(max(textureLod(tRaw, d, 0.0).rgb, 0.0), vec3(${BRIGHTEST.toFixed(1)})), set = textureLod(tStudio, d, 0.0).rgb;
      float want = mean(tStudio, ${studioLast.toFixed(1)}), have = mean(tRaw, ${Math.log2(size).toFixed(1)});
      float gain = clamp(want / max(have, 1e-4), ${GAIN[0].toFixed(2)}, ${GAIN[1].toFixed(2)}) * ${(1 - STUDIO).toFixed(2)};
      vec3 col = here * gain + set * max(1.0 - gain * have / max(want, 1e-4), ${(STUDIO * 0.6).toFixed(3)});
      col = mix(textureLod(tWas, d, 0.0).rgb, col, uSettle);
      pic = vec4(any(isnan(col)) ? set : col, 1.0);
    }`);
  // Spread by roughness: directions about N as GGX scatters them, each read
  // from the mip level that covers its share of the sphere.
  const spread = makePass({ uFace: 0, tFrom: null, uRough: 0 }, `
    uniform samplerCube tFrom; uniform float uRough;
    ${FACE_GLSL}
    float flip(uint b) { b = (b << 16u) | (b >> 16u); b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u); b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u);
      b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u); b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u); return float(b) * 2.3283064365386963e-10; }
    void main() {
      vec3 n = toward();
      if (uRough < 0.001) { pic = vec4(textureLod(tFrom, n, 0.0).rgb, 1.0); return; }
      float a = uRough * uRough, a2 = a * a, total = 0.0;
      vec3 up = abs(n.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), t = normalize(cross(up, n)), b = cross(n, t), sum = vec3(0.0);
      for (uint i = 0u; i < ${samples}u; i++) {
        vec2 x = vec2((float(i) + 0.5) / ${samples}.0, flip(i));
        float q = 1.0 / (1.0 - x.x + a2 * x.x), nl = (1.0 - x.x - a2 * x.x) * q;
        if (nl <= 0.0) continue;
        float phi = 6.2831853 * x.y, st = 2.0 * a * sqrt(x.x * (1.0 - x.x)) * q;
        vec3 l = n * nl + (t * cos(phi) + b * sin(phi)) * st;
        float lod = clamp(log2(q * a) + ${(Math.log2(size) + 0.5 * Math.log2(6 / samples) + 1).toFixed(3)}, 0.0, ${Math.log2(size).toFixed(1)});
        sum += textureLod(tFrom, l, lod).rgb * nl; total += nl;
      }
      pic = vec4(sum / max(total, 1e-4), 1.0);
    }`);

  const faces = (pass, target, lod = 0) => {
    const n = target.width >> lod;
    target.viewport.set(0, 0, n, n);
    for (let f = 0; f < 6; f++) {
      // The mips under it are made once, after its last face.
      target.texture.mipmapsAutoUpdate = f === 5;
      pass.u.uFace.value = f;
      pass.draw(renderer, target, f, lod);
    }
    target.viewport.set(0, 0, target.width, target.height);
  };
  const shoot = (f) => {
    raw.texture.mipmapsAutoUpdate = f === 5;
    renderer.setRenderTarget(raw, f);
    renderer.render(scene, eye.children[f]);
  };
  const settle = (k) => {
    const from = turns[mixed], to = turns[mixed = 1 - mixed];
    relight.u.tRaw.value = raw.texture; relight.u.tWas.value = from.texture; relight.u.uSettle.value = k;
    faces(relight, to);
  };
  const level = (l) => {
    spread.u.tFrom.value = turns[mixed].texture;
    spread.u.uRough.value = last > 0 ? 1 - Math.sqrt(1 - l / last) : 0;
    faces(spread, env, l);
  };
  const stand = (at) => { eye.position.copy(at); eye.updateMatrixWorld(); };

  const STEPS = 6 + 1 + last + 1;       // the faces, the relighting, and the levels
  let step = 0, taken = false;
  return {
    env,
    // One step of a turn, from where the mech is. all: a whole turn at once
    // (the first, and after a cut to another place).
    update(at, all = false) {
      if (all || !taken) {
        stand(at);
        for (let f = 0; f < 6; f++) shoot(f);
        settle(1);
        for (let l = 0; l <= last; l++) level(l);
        taken = true; step = 0;
        scene.environment = env.texture;
        return;
      }
      if (step === 0) stand(at);
      if (step < 6) shoot(step); else if (step === 6) settle(SETTLE); else level(step - 7);
      step = (step + 1) % STEPS;
    },
    dispose() { for (const t of [raw, env, ...turns]) t.dispose(); relight.material.dispose(); spread.material.dispose(); },
  };
}
