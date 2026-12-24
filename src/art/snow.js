// snow.js (art): the snow on stage 6's plateau, for art/dish.js.
//
//   snowy()        lays snow on a material that is there already: on whatever
//                  faces up, combed out along the wind, with a hard edge where
//                  it stops and thin enough beside it for the ground to show.
//   buildDrifts()  what the wind has heaped up: a bank against each building,
//                  highest at its lee wall and running out to a point down the
//                  wind; low ones in the open; and the outcrops of rock some of
//                  them lie behind, well clear of the mech's way.
//   buildBlown()   the snow going by over the ground: three heights of it in one
//                  sheet (one on the low tier), and off the plateau's edge. It
//                  is thin, so that marks and shots are read through it.
//
// All of it is drawing: none of it is in the rules, so nothing here is as high
// as it would need to be to look like cover.
//
// Everything is in the place's own space (x, y, -s), as art/dish.js is.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';
import { noise, relief, cragMap } from './peaks.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// Which way it blows: across the way in, and a little back along it.
export const WIND = [0.93, 0.3676];
const WIND_GL = `vec2(${WIND[0]}, ${WIND[1]})`, OVER_GL = `vec2(${-WIND[1]}, ${WIND[0]})`;

// --- Its picture --------------------------------------------------------------------------
// r: how it lies in patches. g: how the wind has combed it, long along x.
// b, a: the way that slopes.
let picture = null;
function snowMap() {
  return picture ||= relief(256, (x, y) => {
    let v = 0.5, amp = 0.42;
    for (let k = 0, n = 1; k < 4; k++, n *= 2, amp *= 0.55) v += amp * (1 - 3.4 * Math.abs(noise(x * 2 * n, y * 7 * n + 0.6 * Math.sin(x * TAU), 11 + k, 2 * n, 7 * n)));
    return v * 0.72 - 0.06;
  }, (x, y) => {
    let v = 0.5, amp = 0.55;
    for (let k = 0, n = 3; k < 5; k++, n *= 2, amp *= 0.55) v += amp * noise(x * n, y * n, 31 + k, n);
    return v;
  }, 2.2);
}

// --- On what is there ----------------------------------------------------------------------
// bare: how much of it is swept clean (0 none, about 0.5 half, 1 all), in GLSL,
// in terms of p, the point. deep: the drifts themselves, snow all
// through, by how high the ground under them is: they fray out onto it.
// crags: how deep the rock under it is broken up (0: not).
// A material given wear (surface.js) has normalMatrix declared for it already.
export function snowy(material, { bare = '0.5', deep = null, crags = 0 } = {}) {
  const worn = material.userData.finish !== false;
  const was = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
  const key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : null;
  material.onBeforeCompile = (sh, renderer) => {
    if (was) was.call(material, sh, renderer);
    sh.uniforms.uSnow = { value: snowMap() };
    if (crags) sh.uniforms.uCrags = { value: cragMap() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLie, vUpward;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = position; vUpward = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uSnow; varying vec3 vLie, vUpward; ${worn ? '' : 'uniform mat3 normalMatrix;'} ${crags ? 'uniform sampler2D uCrags;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 p = vLie, up = normalize(vUpward); up *= up.y < 0.0 ? -1.0 : 1.0;
          vec2 at = vec2(dot(p.xz, ${WIND_GL}), dot(p.xz, ${OVER_GL})) + p.y * vec2(0.55, 0.4);
          vec4 comb = texture2D(uSnow, at / vec2(150.0, 170.0) + 0.3), fine = texture2D(uSnow, at / vec2(26.0, 34.0) + 0.6);
          float wide = texture2D(uSnow, at / vec2(430.0, 260.0)).r;
          float lies = wide * 0.5 + comb.g * 0.42 + (fine.g - 0.5) * 0.2 + 0.04, px = length(fwidth(at)) * 0.004;
          ${deep !== null ? `if (p.y - (${deep.toFixed(2)}) + (lies - 0.5) * 1.5 + (fine.g - 0.5) * 0.5 < 0.16) discard;` : ''}
          float face = smoothstep(0.3, 0.62, up.y + (fine.r - 0.5) * 0.7 + (comb.r - 0.5) * 0.3), over = ${deep !== null ? '1.0' : `lies - (${bare})`};
          float thick = smoothstep(0.0, 0.22, over), k = ${deep !== null ? '1.0' : 'smoothstep(-0.005 - px, 0.03 + px, over) * smoothstep(0.35, 0.5, face) * mix(0.62 + 0.3 * fine.r, 1.0, thick)'};
          vec2 slope = (comb.ba - 0.5) * 0.9 + (fine.ba - 0.5) * 0.7;
          if (gFine > -0.8) slope += (texture2D(uSnow, at / vec2(5.1, 6.7)).ba - 0.5) * 0.55;${crags ? `
          vec4 crag = texture2D(uCrags, at / 47.0), chip = texture2D(uCrags, at.yx / 13.0 + 0.3);
          vec2 broken = ((crag.ba - 0.5) * 1.2 + (chip.ba - 0.5) * 0.9) * ${crags.toFixed(2)};
          normal = normalize(normal + normalMatrix * vec3(broken.x * ${WIND_GL} + broken.y * ${OVER_GL}, -broken.y).xzy);
          diffuseColor.rgb *= 0.55 + 0.6 * crag.g + 0.5 * chip.g;` : ''}
          vec3 lie = normalize(up + vec3(slope.x * ${WIND_GL} + slope.y * ${OVER_GL}, 0.0).xzy * 0.8);
          normal = normalize(mix(normal, normalize(normalMatrix * lie), k));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.73, 0.80) * (0.84 + 0.16 * thick) * (0.9 + 0.2 * comb.g), k);
          roughnessFactor = mix(roughnessFactor, 0.82, k); metalnessFactor *= 1.0 - k;
        }`);
  };
  material.customProgramCacheKey = () => `snowy ${bare} ${deep} ${crags}|${key ? key.call(material) : was ? was.toString() : ''}`;
  return material;
}

// --- The drifts ----------------------------------------------------------------------------
// blocks: what stands there, { s0, s1, x0, x1, h }. clear(x, z): how far a point
// is from the mech's way. rock: what the outcrops are made of.
export function buildDrifts({ Y, blocks, clear, dome, edge, rock, rnd }) {
  const pos = [], index = [], root = new THREE.Group();
  // One patch of heaped snow, over a rectangle lying along the wind: a from a0
  // to a1 down it, b across; high(a, b) is how deep.
  const patch = (cx, cz, a0, a1, b0, b1, step, high) => {
    const n = Math.max(4, Math.ceil((a1 - a0) / step)), m = Math.max(4, Math.ceil((b1 - b0) / step)), base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const a = a0 + (a1 - a0) * i / n, b = b0 + (b1 - b0) * j / m;
      const x = cx + WIND[0] * a - WIND[1] * b, z = cz + WIND[1] * a + WIND[0] * b;
      const ruffle = noise(a * 0.1, b * 0.33, 5) * 0.55 + noise(a * 0.31, b * 0.9, 6) * 0.25;
      const h = i && j && i < n && j < m ? high(a, b, x, z) : 0;
      pos.push(x, Y - 0.12 + Math.max(0, h * (1 + 0.5 * ruffle) + Math.min(h, 0.5) * ruffle * 1.3), z);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = base + i * (m + 1) + j;
      index.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1);
    }
  };
  for (const o of blocks) {
    const cx = (o.x0 + o.x1) / 2, cz = -(o.s0 + o.s1) / 2, hx = (o.x1 - o.x0) / 2, hz = (o.s1 - o.s0) / 2;
    // How far the block reaches across the wind and along it.
    const across = hx * WIND[1] + hz * WIND[0], along = hx * WIND[0] + hz * WIND[1];
    const tall = Math.min(1.9, o.h * 0.24), tail = 9 + o.h * 1.5;
    patch(cx, cz, -along - 7, along + tail, -across - 7, across + 7, 1.1, (a, b, x, z) => {
      const dx = Math.abs(x - cx) - hx, dz = Math.abs(z - cz) - hz;
      const off = Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
      if (Math.max(dx, dz) < -0.6) return 0;
      // How far down the wind from the block's far side, along this line of it.
      const within = clamp(b, -across + 0.01, across - 0.01);
      const lx = -WIND[1] * within, lz = WIND[0] * within;
      const out = Math.min((hx - lx) / WIND[0], (hz - lz) / WIND[1]), t = a - out;
      const lee = t > -1 ? tall * (1 - clamp(t / tail, 0, 1)) ** 1.6 * smooth(0, 3.5, across * (1 - 0.55 * clamp(t / tail, 0, 1)) - Math.abs(b) + 1.5) : 0;
      // A low bank all round; on the windward side the wind has scooped it out from the wall.
      const wind = t < 0 && a < 0, bank = (wind ? 0.8 * Math.exp(-(((off - 3) / 1.5) ** 2)) : 0.75 * Math.exp(-off / 1.4));
      return Math.max(lee, bank);
    });
  }
  // The open ground: outcrops, and drifts lying behind them and by themselves.
  const stones = [], ball = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array;
  const place = (far0, far1, away) => {
    for (let k = 0; k < 40; k++) {
      const t = rnd() * TAU, r = Math.sqrt(far0 * far0 + rnd() * (far1 * far1 - far0 * far0)), x = r * Math.sin(t), z = -r * Math.cos(t);
      if (clear(x, z) > away) return [x, z];
    }
    return null;
  };
  for (let i = 0; i < 46; i++) {
    const at = place(dome + 14, edge - 25, 52); if (!at) continue;
    const big = 2 + rnd() ** 2 * 6.5, some = 2 + Math.floor(rnd() * 3), seed = 100 + i * 7;
    for (let q = 0; q < some; q++) {
      const size = q ? big * (0.3 + 0.35 * rnd()) : big, ox = at[0] + (q ? (rnd() - 0.5) * big * 2.6 : 0), oz = at[1] + (q ? (rnd() - 0.5) * big * 2.6 : 0);
      const wide = 0.8 + rnd() * 0.5, lean = (rnd() - 0.5) * 0.6;
      for (let v = 0; v < ball.length; v += 3) {
        const [x, y, z] = [ball[v], ball[v + 1], ball[v + 2]], k = size * (0.85 + 0.55 * noise(x * 1.6 + q * 9, y * 1.6 + z * 1.6, seed));
        stones.push(ox + (x * wide + y * lean) * k, Y - 0.15 * size + y * k * 0.72, oz + z * k);
      }
    }
    const long = big * 6;
    patch(at[0], at[1], -big * 1.6, long, -big * 1.9, big * 1.9, Math.max(1.2, big * 0.3), (a, b) => {
      const t = clamp(a / long, 0, 1);
      return big * 0.42 * (1 - t) ** 1.5 * smooth(-big * 1.5, 0, a) * smooth(1, 0.2, Math.abs(b) / (big * (1.5 - t)));
    });
  }
  for (let i = 0; i < 60; i++) {
    const at = place(dome + 8, edge - 40, 12); if (!at) continue;
    const long = 16 + rnd() * 40, wide = long * (0.12 + rnd() * 0.12), tall = 0.6 + rnd() * 1.1;
    // Long on the windward side, and steep where it falls away.
    patch(at[0], at[1], 0, long, -wide, wide, Math.max(1.2, wide / 6), (a, b) => {
      const w = 1 - (b / wide) ** 2, t = a / (long * (0.75 + 0.25 * w));
      return t > 1 ? 0 : tall * w * smooth(0, 0.72, t) * (1 - smooth(0.78, 1, t));
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  white.userData.finish = false;
  root.add(new THREE.Mesh(g, snowy(white, { deep: Y })));
  const s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(stones, 3)); s.computeVertexNormals();
  const uv = new Float32Array(stones.length / 3 * 2);
  for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = (stones[i * 3] + stones[i * 3 + 1]) / 40; uv[i * 2 + 1] = (stones[i * 3 + 2] + stones[i * 3 + 1]) / 40; }
  s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  root.add(new THREE.Mesh(s, rock));
  for (const m of root.children) m.frustumCulled = false;
  return root;
}

// --- What blows by --------------------------------------------------------------------------
// uniforms: the place's uTime, uNight, uFlash and uDim. Its own: uEye, where it
// is seen from; uCalm, how much of the wind there is under the dome.
export function buildBlown({ Y, dome, edge, sun, uniforms }) {
  const H = 1.5, own = { uEye: { value: new THREE.Vector3() }, uCalm: { value: 0.3 } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(edge + 90, 72).rotateX(-Math.PI / 2).translate(0, Y + H, 0), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own, uSun: { value: sun }, uSnow: { value: snowMap() }, gFine: FRAME.gFine },
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uSnow; uniform vec3 uEye, uSun, uFlash; uniform float uTime, uNight, uDim, uCalm, gFine; varying vec3 vAt;
      // One height of it: along the wind and across, how fast, how fine.
      float layer(vec3 ray, float y, float fast, vec2 grain, float gust) {
        vec3 p = vAt + ray * clamp(y / min(ray.y, -0.03), -40.0, 40.0);
        vec2 at = vec2(dot(p.xz, ${WIND_GL}), dot(p.xz, ${OVER_GL}));
        at.y += 2.2 * sin(at.x * 0.045 + uTime * 0.7);
        float s = texture2D(uSnow, vec2(at.x - uTime * fast, at.y) / grain).g;
        return smoothstep(0.62, 0.98, s * 0.75 + gust * 0.55);
      }
      void main() {
        vec3 ray = vAt - uEye; float far = length(ray); ray /= far;
        float r = length(vAt.xz), here = mix(uCalm, 1.0, smoothstep(${(dome - 6).toFixed(1)}, ${(dome + 10).toFixed(1)}, r)) * (1.0 - smoothstep(${(edge - 10).toFixed(1)}, ${(edge + 85).toFixed(1)}, r));
        here *= smoothstep(4.0, 16.0, far) * smoothstep(0.0, 2.0, abs(uEye.y - vAt.y));
        if (here < 0.01) discard;
        vec2 at = vec2(dot(vAt.xz, ${WIND_GL}), dot(vAt.xz, ${OVER_GL}));
        float gust = texture2D(uSnow, vec2(at.x - uTime * 15.0, at.y) / vec2(520.0, 340.0)).r;
        float a = layer(ray, -1.2, 26.0, vec2(66.0, 27.0), gust) * 0.42;
        if (gFine > -0.8) {
          a = 1.0 - (1.0 - a) * (1.0 - layer(ray, -0.5, 34.0, vec2(96.0, 41.0), gust) * 0.3);
          a = 1.0 - (1.0 - a) * (1.0 - layer(ray, 0.6, 43.0, vec2(140.0, 66.0), gust) * 0.22);
        }
        a *= here;
        float toSun = max(dot(normalize(vec3(ray.x, 0.0, ray.z)), normalize(vec3(uSun.x, 0.0, uSun.z))), 0.0);
        vec3 col = vec3(0.34, 0.30, 0.44) + vec3(0.9, 0.42, 0.17) * pow(toSun, 3.0) * 0.8;
        col = mix(col, vec3(0.03, 0.036, 0.062) + uFlash * 0.5, uNight);
        gl_FragColor = vec4(col * uDim * a, a);
      }`,
  }));
  mesh.frustumCulled = false; mesh.material.userData.behind = true;      // it lies on the ground: smoke is over it
  return { mesh, uniforms: own };
}
