// station.js — stage 1's hull, for world.js: the floor, walls, roof and the
// decks either side swept along the path, the trench's buttresses and pipes, the
// conduit's frames, and the station that stands on the decks: a spine down
// either side with towers on it, docks with ships in them, tanks, hammerhead
// cranes, lattice masts, radiators, and great ribs over the path. Obstacles and
// the arena are world.js's.
//
// It is all one material, which draws its own surface: plates in three sizes,
// worked out in the shader where they are seen and not read from a picture, so
// that they are sharp close to, go over to their average far off, and never
// repeat. Each face says what it is (STYLE). It is cut into lengths along the
// path, so that what is out of sight costs nothing, and each length into what
// is always drawn and the small things (rungs, braces, pipes, lamps), which are
// drawn only as far off as they would be seen. Where the picture is a small one,
// as it always is on the low tier, that is nearer, and the smallest plates go.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

// What a face is. FLOOR and WALL have the ribs of light across them.
const FLOOR = 0, DECK = 1, WALL = 2, PLATE = 3, WINDOWS = 4, BARE = 5, FINS = 6, LAMP = 7;
export const STYLE = { FLOOR, DECK, WALL, PLATE };   // those the drum takes too (world.js)
const DS = 8;                 // how long one piece of the hull is
const LENGTH = 300;           // and one length of the station
const DECK_OUT = 420;         // how far the hull reaches either side of the path
const SMALL = 650e3;          // a picture of fewer pixels than this is a small one
const SEEN = [430, 950];      // how far off small things are drawn, in a small picture and in others
const TAU = Math.PI * 2;

// Paint, linear. None of it is orange: that is for what is in the way.
const PALE = [0.4, 0.42, 0.44], GREY = [0.22, 0.24, 0.27], SLATE = [0.12, 0.14, 0.175], DARK = [0.07, 0.08, 0.1];
const NAVY = [0.06, 0.095, 0.17], TEAL = [0.07, 0.2, 0.23];
// Lamps: the colour and how bright.
const LINE = { col: [0.13, 0.8, 1], power: 0.7 }, HOT = { col: [0.15, 0.8, 1], power: 1.5 }, WHITE = { col: [1, 0.95, 0.85], power: 2.6 };
const WARM = { col: [1, 0.72, 0.4], power: 1.5 }, COLD = { col: [0.5, 0.85, 1], power: 1.8 }, RED = { col: [1, 0.12, 0.07], power: 2.6 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// --- The surface --------------------------------------------------------------------
// The planet hangs low ahead to the left (buildSky in world.js), and the light
// it throws back is what shows the shapes of what stands far off.
const PLANET = new THREE.Vector3(-0.42, 0.24, -0.88).normalize();

const VERTEX_HEAD = `
  attribute vec4 aKind; attribute vec4 aOut; uniform highp vec4 uDot;
  varying vec2 vHull; varying vec3 vFace; flat varying vec4 vKind; varying float vThin;
`;
// What is thin (aOut: which way, and half how wide) is widened so that it is
// never under a pixel; a line of light is dimmed by as much.
const VERTEX = `
  { float least = 1.15 * uDot.y / projectionMatrix[1][1] * -(modelViewMatrix * vec4(position, 1.0)).z, half_ = aOut.w * 0.01;
    transformed += aOut.xyz / 127.0 * max(0.0, least - half_);
    vThin = half_ > 0.0 ? half_ / max(half_, least) : 1.0; }
  vHull = uv; vFace = normal; vKind = aKind;
`;
const FRAGMENT_HEAD = `
  varying vec2 vHull; varying vec3 vFace; flat varying vec4 vKind; varying float vThin;
  uniform vec3 uPlanet; uniform float uFine; uniform float uLit;
  float hHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float hNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hHash(i), hHash(i + vec2(1, 0)), f.x), mix(hHash(i + vec2(0, 1)), hHash(i + vec2(1, 1)), f.x), f.y); }
  // A line w either side of a plate's edge, d away; under a pixel it fades as it should.
  float hSeam(vec2 d, float w, vec2 px) {
    vec2 wide = max(vec2(w), px * 0.7), k = (1.0 - smoothstep(wide * 0.6, wide * 1.4, d)) * min(vec2(1.0), w / wide);
    return max(k.x, k.y);
  }
  // Which way a plate's bevelled edge leans.
  vec2 hLean(vec2 q, vec2 size, float w, vec2 px) {
    vec2 d = min(q, size - q), k = (1.0 - smoothstep(vec2(w), vec2(w * 2.2), d)) * clamp(1.6 - px / w, 0.0, 1.0);
    return k * sign(q - 0.5 * size);
  }
  float hSeen(vec2 size, vec2 px) { return clamp(1.7 - 2.6 * max(px.x / size.x, px.y / size.y), 0.0, 1.0); }
  vec3 hGlow; float hRough, hMetal; vec2 hTip;
  vec3 hull(vec3 paint) {
    hGlow = vec3(0.0); hRough = 0.5; hMetal = 0.3; hTip = vec2(0.0);
    float style = floor(vKind.x + 0.5), seed = vKind.y, cell = vKind.z / 40.0;
    if (style == 7.0) { hGlow = paint * vKind.w / 24.0 * vThin; hRough = 1.0; return vec3(0.0); }
    if (style == 5.0) { hMetal = 0.6; return paint; }
    vec2 px = max(fwidth(vHull), vec2(1e-4)), p = vHull;
    if (style == 6.0) {                                      // a radiator's fins
      float fin = abs(fract(p.y / 0.9) - 0.5) * 2.0, far = clamp(px.y * 1.6 - 0.3, 0.0, 1.0);
      vec2 b = vec2(9.0, 18.0), q = mod(p, b);
      paint *= mix(mix(0.35, 1.2, smoothstep(0.25, 0.6, fin)), 0.8, far) * (1.0 - 0.7 * hSeam(min(q, b - q), 0.16, px));
      hMetal = 0.7; hRough = 0.42;
      return paint;
    }
    vec2 big = vec2(26.0, 40.0) * cell;
    float row = floor(p.y / big.y);
    if (style > 0.5) p.x += hHash(vec2(row, seed)) * big.x;
    vec2 id = vec2(floor(p.x / big.x), row), q = p - id * big;
    float h = hHash(id + seed * 3.7 + 9.0), k = hHash(id.yx + seed * 1.3 + 40.0);
    float w = 0.05 + 0.05 * min(cell, 1.0), seam = hSeam(min(q, big - q), w, px), calm = style > 2.5 ? 0.5 : 1.0, tint = 1.0 + (k - 0.5) * 0.36 * calm * hSeen(big, px);
    if (uFine > 0.5) hTip = hLean(q, big, w * 1.3, px);
    hRough = style < 2.5 ? mix(0.5, 0.57, k) : mix(0.4, 0.62, k); hMetal = 0.35;   // on the floor none so smooth that it is a mirror beside its neighbours
    float plain = style > 3.5 ? 0.7 : 0.5;
    if (h < plain) {                                         // a large plate, left plain
      if (style < 1.5) {
        // A painted band down one side of some, and points to lash things down to.
        float side = k < 0.5 ? q.x : big.x - q.x, e = px.x;
        if (h < 0.2) tint *= 1.0 + 0.55 * smoothstep(2.0 - e, 2.0 + e, side) * (1.0 - smoothstep(3.4 - e, 3.4 + e, side)) * min(1.0, 1.4 / e);
        vec2 r = big / vec2(4.0, 6.0), g = mod(q, r) - r * 0.5;
        float dots = 1.0 - smoothstep(0.16, 0.16 + max(px.x, px.y), length(g));
        tint *= 1.0 - 0.6 * dots * min(1.0, 0.3 / max(px.x, px.y));
      } else if (h < 0.14 * plain) tint *= 1.35;
    } else {
      vec2 n = h < plain + (1.0 - plain) * 0.58 ? vec2(2.0, 3.0) : vec2(3.0, 5.0), mid = big / n, im = floor(q / mid), qm = q - im * mid;
      float hm = hHash(id * 13.0 + im + seed + 3.0), show = hSeen(mid, px);
      seam = max(seam, hSeam(min(qm, mid - qm), w * 0.6, px) * 0.85);
      if (uFine > 0.5) hTip += hLean(qm, mid, w * 0.9, px);
      tint *= 1.0 + (hm - 0.5) * 0.36 * calm * show;
      hRough += (hm - 0.5) * (style < 2.5 ? 0.06 : 0.2) * show;
      // The small ones, in some of those, and only where they are near enough to see.
      if (n.x > 2.5 && hm > 0.42 && uFine > 0.5) {
        vec2 few = floor(vec2(2.0, 2.0) + fract(hm * 17.0) * 2.0), sm = mid / few; float near = hSeen(sm, px * 1.6);
        if (near > 0.0) {
          vec2 is = floor(qm / sm), qs = qm - is * sm, in_ = min(qs, sm - qs); float hs = hHash(id * 29.0 + im * 7.0 + is + seed), inner = min(in_.x, in_.y);
          seam = max(seam, hSeam(in_, w * 0.4, px) * 0.8 * near);
          tint *= 1.0 + (hs - 0.5) * 0.5 * calm * near;
          if (hs < 0.24) tint *= 1.0 - 0.75 * near * step(w * 3.0, inner) * smoothstep(0.25, 0.65, abs(fract(qs.y / 0.42) - 0.5) * 2.0) * clamp(1.7 - px.y * 8.0, 0.0, 1.0);   // slats
          else if (hs < 0.4) seam = max(seam, near * (1.0 - smoothstep(0.03, 0.03 + max(px.x, px.y), abs(inner - 0.34 * min(sm.x, sm.y) * 0.7))) * 0.7);   // a hatch
          else if (hs > 0.965 && calm > 0.9) hGlow += vec3(0.35, 0.85, 1.0) * 1.6 * near * (1.0 - smoothstep(0.1, 0.1 + max(px.x, px.y), length(max(abs(qs - 0.5 * sm) - vec2(0.02, 0.35), 0.0))));   // a lamp
        }
      }
    }
    if (uFine > 0.5 && style < 2.5) { float worn = hNoise(vHull * vec2(2.6, 0.5)) * clamp(1.4 - px.y, 0.0, 1.0); tint *= 0.96 + 0.08 * worn; }
    paint *= tint * (1.0 - 0.72 * seam); hRough = clamp(hRough + seam * 0.25, 0.2, 1.0);
    if (style == 0.0 || style == 2.0) {                      // the ribs of light, which are what make speed visible
      float at = abs(mod(vHull.y + 8.0, 16.0) - 8.0), third = step(abs(mod(vHull.y + 24.0, 48.0) - 24.0), 8.0), t = 0.07 + 0.05 * third, wide = max(t, px.y * 0.7);
      hGlow += vec3(0.1, 0.6, 0.76) * (0.45 + 0.75 * third) * (1.0 - smoothstep(wide * 0.7, wide * 1.3, at)) * t / wide;
    }
    if (style == 4.0) {                                      // decks of windows
      vec2 win = vec2(3.0, 4.6), c = vHull / win, iw = floor(c), f = c - iw, e = px / win;
      // Whole rooms of them are lit or not, on some of the decks, and no two rooms the same.
      float room = hHash(vec2(floor(iw.x / 4.0) + 3.0, iw.y + seed * 1.9)), deck = step(hHash(vec2(iw.y, seed + 5.0)), 0.5);
      float on = step(0.52, room) * step(0.16, hHash(iw + seed * 2.3)) * (0.25 + 1.3 * fract(room * 23.0));
      vec2 s = smoothstep(vec2(0.2, 0.34) - e, vec2(0.2, 0.34) + e, f) * (1.0 - smoothstep(vec2(0.8, 0.68) - e, vec2(0.8, 0.68) + e, f));
      float glass = s.x * s.y * deck;
      paint *= 1.0 - 0.8 * glass;
      vec2 far = clamp(e * 2.4 - 0.5, 0.0, 1.0);
      float lit = mix(mix(glass * on, s.y * deck * 0.24, far.x), 0.041, far.y);
      hGlow += mix(vec3(1.0, 0.7, 0.38), vec3(0.6, 0.86, 1.0), step(0.7, fract(seed * 0.37 + floor(room * 9.0) * 0.21))) * lit * 1.5;
    }
    return paint;
  }
`;

const FINE = { value: 1 };
export function stationMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
  const uniforms = { uDot: FRAME.gSize, uPlanet: { value: PLANET }, uFine: FINE, uLit: { value: 1 } };
  mat.userData.finish = false;           // its surface is its own (surface.js)
  mat.userData.lit = uniforms.uLit;      // from 1 to 0 its lamps go out, one thing's after another's
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERTEX_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERTEX);
    const after = (at, line) => { sh.fragmentShader = sh.fragmentShader.replace(at, at + '\n' + line); };
    after('#include <color_fragment>', 'diffuseColor.rgb = hull(diffuseColor.rgb);');
    after('#include <roughnessmap_fragment>', 'roughnessFactor = hRough;');
    after('#include <metalnessmap_fragment>', 'metalnessFactor = hMetal;');
    after('#include <normal_fragment_maps>', `
      if (dot(hTip, hTip) > 0.0) {
        vec3 q0 = cross(dFdy(-vViewPosition), normal), q1 = cross(normal, dFdx(-vViewPosition)); vec2 t0 = dFdx(vHull), t1 = dFdy(vHull);
        vec3 hT = q0 * t0.x + q1 * t1.x, hB = q0 * t0.y + q1 * t1.y; float hM = max(dot(hT, hT), dot(hB, hB));
        if (hM > 0.0) normal = normalize(normal + (hT * hTip.x + hB * hTip.y) * inversesqrt(hM) * 0.5);
      }`);
    // The planet's light, more of it the farther off, where the lamps of the
    // scene no longer show a shape.
    after('#include <emissivemap_fragment>', `{
      float hAway = length(vViewPosition), hTurn = max(0.0, dot(normalize(vFace), uPlanet) * 0.75 + 0.25);
      totalEmissiveRadiance += hGlow * step(0.02 + 0.96 * hHash(vec2(vKind.y * 0.37, 1.7)), uLit) + diffuseColor.rgb * vec3(0.3, 0.52, 0.8) * hTurn * hTurn * (vKind.x > 2.5 ? 0.25 + 1.1 * smoothstep(60.0, 420.0, hAway) : 0.12);
    }`);
    // Its own air: the farther off the more it is lost, but in a blue haze and
    // never all of it, where the scene's fog would have it black.
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `
      float fogFactor = 0.8 * (1.0 - exp(-max(length(vViewPosition) - 140.0, 0.0) / 780.0));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.022, 0.044, 0.07), fogFactor * (vKind.x > 6.5 ? 0.5 : 1.0));`);
    sh.fragmentShader = FRAGMENT_HEAD + sh.fragmentShader;
  };
  mat.customProgramCacheKey = () => 'station';
  return mat;
}

// --- A heap of faces ----------------------------------------------------------------
// look: { col, style, seed, cell, power }: cell is how big its plates are, 1
// for the deck's; power how bright a lamp.
export class Heap {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.kind = []; this.out = []; this.ix = []; }
  vert(p, n, u, v, look, out = null, half = 0) {
    this.pos.push(p[0], p[1], p[2]); this.uv.push(u, v);
    this.nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
    this.col.push(look.col[0] * 255, look.col[1] * 255, look.col[2] * 255, 255);
    this.kind.push(look.style ?? PLATE, look.seed ?? 0, Math.min(255, (look.cell ?? 0.35) * 40), Math.min(255, (look.power ?? 0) * 24));
    if (out) this.out.push(out[0] * 127, out[1] * 127, out[2] * 127, Math.min(127, half * 100 + 0.5)); else this.out.push(0, 0, 0, 0);
    return this.pos.length / 3 - 1;
  }
  // Corners in order round the face, which looks away from `from` (or towards
  // `to`).
  quad(a, b, c, d, uvs, look, from, { to = null } = {}) {
    let n = unit(cross(sub(c, a), sub(d, b)));
    const flip = to ? dot(n, sub(to, a)) < 0 : dot(n, sub(a, from)) < 0;
    if (flip) n = [-n[0], -n[1], -n[2]];
    const i = [a, b, c, d].map((p, k) => this.vert(p, n, uvs[k][0], uvs[k][1], look));
    if (flip) this.ix.push(i[0], i[2], i[1], i[0], i[3], i[2]); else this.ix.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }
  // Rings of points joined into a skin: what everything that stands here is.
  // rings: each a list of points round a middle, mids[k]. round: smooth across its sides.
  skin(rings, mids, look, { round = false, top = true, foot = false, topLook = look, uv0 = 0, v0 = 0 } = {}) {
    const n = rings[0].length, last = rings.length - 1;
    const slope = (k, i) => {           // the normal of the band above ring k, at side i
      const A = rings[k], B = rings[k + 1], up = unit(sub(mids[k + 1], mids[k])), rise = Math.hypot(...sub(mids[k + 1], mids[k]));
      const ra = sub(A[i], mids[k]), rb = sub(B[i], mids[k + 1]), la = Math.hypot(...ra), lb = Math.hypot(...rb);
      return unit(add(unit(la > lb ? ra : rb).map((v) => v * rise), up, la - lb));
    };
    let v = v0;
    if (round) {                        // smooth across, so its faces share their corners
      const wide = Math.max(...rings.map((R) => Math.hypot(...sub(R[0], R[1])))), at = this.pos.length / 3, row = n + 1;
      for (let k = 0; k <= last; k++) {
        if (k) v += Math.hypot(...sub(rings[k][0], rings[k - 1][0]));
        for (let i = 0; i <= n; i++) {
          const m = i % n, s = slope(Math.min(k, last - 1), m);
          this.vert(rings[k][m], k === 0 || k === last ? s : unit(add(s, slope(k - 1, m))), uv0 + i * wide, v, look);
        }
      }
      const a = rings[0][0], out = cross(sub(rings[1][0], a), sub(rings[0][1], a)), turn = dot(out, sub(between(a, rings[1][0], 0.5), between(mids[0], mids[1], 0.5))) < 0;
      for (let k = 0; k < last; k++) for (let i = 0; i < n; i++) {
        const p = at + k * row + i, q = p + row;
        if (turn) this.ix.push(p, p + 1, q, p + 1, q + 1, q); else this.ix.push(p, q, p + 1, p + 1, q, q + 1);
      }
    } else for (let k = 0; k < last; k++) {
      const A = rings[k], B = rings[k + 1], tall = Math.hypot(...sub(A[0], B[0])), mid = between(mids[k], mids[k + 1], 0.5);
      let u = uv0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, w = Math.max(Math.hypot(...sub(A[i], A[j])), Math.hypot(...sub(B[i], B[j])));
        if (w > 0.01) this.quad(A[i], A[j], B[j], B[i], [[u, v], [u + w, v], [u + w, v + tall], [u, v + tall]], look, mid);
        u += w;
      }
      v += tall;
    }
    const cap = (R, m, away, l) => {
      // Its plates lie along its longest side, not along a corner's chamfer.
      let side = sub(R[1], R[0]); for (let i = 1; i < n; i++) { const e = sub(R[(i + 1) % n], R[i]); if (dot(e, e) > dot(side, side) * 1.01) side = e; }
      const x = unit(side), n_ = unit(sub(m, away)), y = cross(x, n_), at = this.pos.length / 3, put = (p) => { const q = sub(p, m); this.vert(p, n_, dot(q, x) + 50, dot(q, y) + 50, l); };
      put(m); for (const p of R) put(p);
      const turn = dot(cross(sub(R[0], m), sub(R[1], m)), n_) < 0;
      for (let i = 0; i < n; i++) { const a = at + 1 + i, b = at + 1 + (i + 1) % n; if (turn) this.ix.push(at, b, a); else this.ix.push(at, a, b); }
    };
    if (top) cap(rings[last], mids[last], mids[last - 1], topLook);
    if (foot) cap(rings[0], mids[0], mids[1], look);
  }
  // A thin bar or a pipe from p to q, n-sided.
  strut(p, q, r, look, n = 4) {
    const e = unit(sub(q, p)), a = unit(cross(e, Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), b = cross(e, a), at = this.pos.length / 3, l = Math.hypot(...sub(q, p));
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU + 0.4, o = [0, 1, 2].map((m) => a[m] * Math.cos(t) + b[m] * Math.sin(t));
      this.vert(add(p, o, r), o, i, 0, look, o, r); this.vert(add(q, o, r), o, i, l, look, o, r);
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.ix.push(at + i * 2, at + j * 2 + 1, at + j * 2, at + i * 2, at + i * 2 + 1, at + j * 2 + 1); }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry(), set = (name, A, from, size, normal) => g.setAttribute(name, new THREE.BufferAttribute(new A(from), size, normal));
    set('position', Float32Array, this.pos, 3, false); set('uv', Float32Array, this.uv, 2, false);
    set('normal', Int8Array, this.nor, 4, true); set('color', Uint8Array, this.col, 4, true);
    set('aKind', Uint8Array, this.kind, 4, false);
    set('aOut', Int8Array, this.out, 4, false);        // the way out in 127ths, the half width in hundredths: the shader puts both right
    g.setIndex(this.ix);
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}

// Sections, as points round a middle. cut: how much is taken off the corners.
const rect = (a, b, cut = Math.min(a, b) * 0.22) => [[a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut], [-a + cut, -b]];
const circle = (r, n = 16, k = 1) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * TAU), r * k * Math.sin(i / n * TAU)]);

// P, floorY and the rest: the path, and how the hull runs along it, from S0 to
// S1. drum: { A, out }, the arena sunk into it at its end, and how far its wall reaches.
export function buildStation({ scene, P, floorY, roofY, wallX, wallTop, sectionValue, S0, S1, drum }) {
  const mat = stationMaterial(), heaps = new Map();
  const heap = (s, small = false) => {
    const key = Math.floor((s - S0) / LENGTH) * 2 + (small ? 1 : 0);
    if (!heaps.has(key)) heaps.set(key, new Heap());
    return heaps.get(key);
  };
  let seed = 77;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const some = (a, b) => a + (b - a) * rand();
  const paint = (col, more = {}) => ({ col, seed: Math.floor(rand() * 250), ...more });
  const lampOf = (l) => ({ col: l.col, style: LAMP, power: l.power });
  const bare = (col) => ({ col, style: BARE });
  const run = (s) => sectionValue(s, 'wall') > 0.5, roofed = (s) => sectionValue(s, 'roof') > 0.5;

  // --- The hull, swept along the path: floor, decks, walls and roof.
  // edgeA, edgeB: (s) => [x, y]; across: (s) => how far across the plates each edge is; look: which way it faces.
  const strip = (edgeA, edgeB, across, face, look) => {
    for (let s = S0; s < S1; s += DS) {
      const n = Math.min(S1, s + DS), a0 = edgeA(s), b0 = edgeB(s), a1 = edgeA(n), b1 = edgeB(n);
      if (Math.hypot(a0[0] - b0[0], a0[1] - b0[1]) < 0.05 && Math.hypot(a1[0] - b1[0], a1[1] - b1[1]) < 0.05) continue;
      const u0 = across(s), u1 = across(n), f = face(s);
      heap(s).quad(P(s, ...a0), P(s, ...b0), P(n, ...b1), P(n, ...a1), [[u0[0], s], [u0[1], s], [u1[1], n], [u1[0], n]], look, null, { to: P(s, f[0], f[1]) });
    }
  };
  const mid = () => [0, 0], up = () => [0, 1e4];
  strip((s) => [-wallX(s), floorY(s)], (s) => [wallX(s), floorY(s)], (s) => [-wallX(s), wallX(s)], mid, { col: [0.165, 0.18, 0.205], style: FLOOR, cell: 1 });
  for (const side of [-1, 1]) {
    // The deck in two widths, so that its points are not stretched so thin.
    for (const [x0, x1] of [[0, 120], [120, 0]]) {
      const inner = (s) => (x0 ? x0 : wallX(s)), outer = () => (x1 ? x1 : DECK_OUT);
      strip((s) => [side * inner(s), wallTop(s)], (s) => [side * outer(s), wallTop(s)], (s) => [side * inner(s), side * outer(s)], up, { col: [0.105, 0.116, 0.14], style: DECK, cell: 1, seed: side + 3 });
    }
    strip((s) => [side * wallX(s), floorY(s)], (s) => [side * wallX(s), wallTop(s)], (s) => [floorY(s), wallTop(s)], mid, { col: [0.2, 0.215, 0.25], style: WALL, cell: 0.5, seed: side + 9 });
    strip((s) => [side * wallX(s), roofY(s)], (s) => [side * wallX(s) * (1 - sectionValue(s, 'roof')), roofY(s)], (s) => [side * wallX(s), side * wallX(s) * (1 - sectionValue(s, 'roof'))], mid, { col: [0.15, 0.16, 0.19], style: WALL, cell: 0.5, seed: side + 14 });
  }
  // Round the drum it goes on as far again, from the drum's wall out.
  if (drum) {
    const { A, out } = drum, SEG = 96, y = floorY(A.entryS), at = (r, a) => [A.cs + r * Math.cos(a), A.cx + r * Math.sin(a)];
    const reach = (a) => (Math.cos(a) < -0.001 ? Math.min(640, (A.cs - A.entryS) / -Math.cos(a)) : 640), look = { col: [0.105, 0.116, 0.14], style: DECK, cell: 1, seed: 6 };
    for (let i = 0; i < SEG; i++) {
      const a0 = i / SEG * TAU, a1 = (i + 1) / SEG * TAU, r0 = reach(a0), r1 = reach(a1);
      if (r0 < out + 1 || r1 < out + 1) continue;
      for (const [k0, k1] of [[0, 0.3], [0.3, 1]]) {
        const c = [at(out + (r0 - out) * k0, a0), at(out + (r0 - out) * k1, a0), at(out + (r1 - out) * k1, a1), at(out + (r1 - out) * k0, a1)];
        heap(A.cs).quad(...c.map(([s, x]) => P(s, x, y)), c.map(([s, x]) => [x, s]), look, null, { to: P(...c[0], 1e4) });
      }
    }
  }
  // Lines of light along it: flat strips, widened far off so that they do not break up.
  const LIFT = 0.06, right = (s) => unit(sub(P(s, 1, 0), P(s, 0, 0))), rise = (s) => unit(sub(P(s, 0, 1), P(s, 0, 0)));
  const runner = (s, n, a, b, half, l, across, facing) => {
    const h = heap(s), look = lampOf(l), e = across(s), m = [-e[0], -e[1], -e[2]], nrm = facing(s), at = h.pos.length / 3;
    const [A, B] = [P(s, ...a), P(n, ...b)];
    h.vert(add(A, m, half), nrm, 0, 0, look, m, half); h.vert(add(A, e, half), nrm, 0, 0, look, e, half); h.vert(add(B, e, half), nrm, 0, 0, look, e, half); h.vert(add(B, m, half), nrm, 0, 0, look, m, half);
    const t = cross(sub(h.pos.slice(at * 3 + 3, at * 3 + 6), h.pos.slice(at * 3, at * 3 + 3)), sub(B, A));
    if (dot(t, nrm) > 0) h.ix.push(at, at + 1, at + 2, at, at + 2, at + 3); else h.ix.push(at, at + 2, at + 1, at, at + 3, at + 2);
  };
  for (let s = S0, i = 0; s < S1; s += DS, i++) {
    const n = Math.min(S1, s + DS), f0 = floorY(s) + LIFT, f1 = floorY(n) + LIFT;
    for (const k of [-1, 1]) runner(s, n, [k * (wallX(s) - 0.25), f0], [k * (wallX(n) - 0.25), f1], 0.12, HOT, right, rise);
    if (i % 2 === 0) for (const k of [-0.5, 0, 0.5]) runner(s, n, [k * wallX(s), f0], [k * wallX(n), f1], 0.07, LINE, right, rise);
    if (!run(s)) continue;
    for (const side of [-1, 1]) {
      const x0 = side * (wallX(s) - LIFT), x1 = side * (wallX(n) - LIFT), into = (q) => right(q).map((v) => -side * v);
      runner(s, n, [x0, wallTop(s) - 0.12], [x1, wallTop(n) - 0.12], 0.08, HOT, rise, into);
      if (i % 2) runner(s, n, [x0, 0], [x1, 0], 0.07, LINE, rise, into);
    }
  }

  // --- What things are built of. All of it is placed by (s, x, y).
  // Which way a loft goes: up from the deck, along the path, or across it.
  const upward = (s, x) => (a, b, h) => P(s + a, x + b, h);
  const along = (x, y) => (a, b, h) => P(h, x + a, y + b);
  const across = (s, y) => (a, b, h) => P(s + a, h, y + b);
  // levels: [height, section, and how far the middle has moved].
  const loft = (s, map, levels, look, opt = {}) => {
    const rings = levels.map(([h, sec, da = 0, db = 0]) => sec.map(([a, b]) => map(a + da, b + db, h)));
    heap(s, opt.small).skin(rings, levels.map(([h, , da = 0, db = 0]) => map(da, db, h)), look, opt);
  };
  const bar = (s, a, b, r, look, n = 4, small = true) => heap((a[0] + b[0]) / 2, small).strut(P(...a), P(...b), r, look, n);
  // A block with its corners taken off; k: how much narrower it is at the top.
  const block = (s, x, y0, y1, a, b, look, { k = 1, cut, small = false, topLook } = {}) => loft(s, upward(s, x), [[y0, rect(a, b, cut)], [y1 - Math.min(0.6, (y1 - y0) * 0.15), rect(a * k, b * k, cut)], [y1, rect(a * k - 0.5, b * k - 0.5, cut)]], look, { small, topLook });
  const lamp = (s, x, y, a, b, h, l) => {
    const L = lampOf(l), H = heap(s, true), pts = [-1, 1].map((q) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([da, db]) => P(s + da, x + db, y + q * h)));
    H.skin(pts, [P(s, x, y - h), P(s, x, y + h)], L, { foot: true });
  };
  // A small light seen a long way off, which never goes under a pixel.
  const beacon = (s, x, y, r, l) => heap(s).strut(P(s, x, y - r), P(s, x, y + r), r, lampOf(l), 6);
  // An open girder between two points: four chords, and braces across them.
  const girder = (a, b, wa, wb, bays, r, look, { braces = true } = {}) => {
    const A = P(...a), B = P(...b), e = unit(sub(B, A)), u = unit(cross(e, Math.abs(e[1]) > 0.8 ? right(a[0]) : [0, 1, 0])), v = cross(e, u);
    const at = (t, i) => { const w = wa + (wb - wa) * t, m = between(A, B, t), c = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4]; return add(add(m, u, w * c[0]), v, w * c[1]); };
    const big = heap((a[0] + b[0]) / 2), small = heap((a[0] + b[0]) / 2, true);
    for (let i = 0; i < 4; i++) big.strut(at(0, i), at(1, i), r, look, 4);
    if (!braces) return;
    for (let k = 0; k < bays; k++) for (let i = 0; i < 4; i++) {
      small.strut(at(k / bays, i), at((k + 1) / bays, k % 2 ? i + 1 : i + 3), r * 0.55, look, 3);
      if (i % 2 === k % 2) small.strut(at((k + 1) / bays, i), at((k + 1) / bays, i + 1), r * 0.5, look, 3);
    }
  };

  // --- The pieces ------------------------------------------------------------------------
  // A lattice mast, tapering, with arms, a dish and lights.
  const mast = (s, x, base, h, w = 2.2) => {
    const steel = bare(rand() < 0.5 ? [0.3, 0.32, 0.35] : [0.2, 0.22, 0.26]);
    block(s, x, base, base + 2.2, w * 1.8, w * 1.8, paint(SLATE, { cell: 0.15 }));
    girder([s, x, base + 2], [s, x, base + h], w, w * 0.35, Math.max(4, Math.round(h / (w * 3))), Math.max(0.14, w * 0.09), steel);
    const arms = 2 + Math.floor(rand() * 2);
    for (let k = 0; k < arms; k++) {
      const y = base + h * (0.62 + 0.3 * k / arms), l = w * some(1.8, 3.2);
      bar(s, [s, x - l, y], [s, x + l, y], 0.16, steel); bar(s, [s, x - l, y], [s, x, y + l * 0.5], 0.09, steel, 3); bar(s, [s, x + l, y], [s, x, y + l * 0.5], 0.09, steel, 3);
      for (const q of [-1, 1]) bar(s, [s, x + q * l, y - 1], [s, x + q * l, y + 2.4], 0.12, steel);
    }
    bar(s, [s, x, base + h], [s, x, base + h * 1.16], 0.14, steel, 4, false);
    beacon(s, x, base + h * 1.16, 0.45, RED); beacon(s, x, base + h * 0.58, 0.3, COLD);
  };
  const dish = (s, x, y, r, side) => {
    const map = (a, b, h) => P(s + a, x + side * (h * 0.8 + b * 0.6), y + b * 0.8 - h * 0.6);
    loft(s, map, [[-r * 0.32, circle(r * 0.25, 14)], [-r * 0.2, circle(r * 0.62, 14)], [0, circle(r, 14)], [0.12, circle(r * 0.96, 14)], [-r * 0.14, circle(r * 0.5, 14)]], paint(PALE, { cell: 0.15 }), { round: true, foot: true });
    bar(s, [s, x, y - r * 1.5], [s, x, y - r * 0.2], 0.35, bare(SLATE), 5, false);
  };
  // A hammerhead crane: a braced leg, a long jib one way and a short one with a
  // weight the other, a cab, and what it is lifting. way: which side it reaches to.
  const crane = (s, x, base, h, reach, way) => {
    const steel = bare(rand() < 0.5 ? [0.34, 0.36, 0.38] : [0.16, 0.24, 0.29]), y = base + h, w = 2.6;
    block(s, x, base, base + 3, w * 2, w * 2, paint(SLATE, { cell: 0.2 }));
    girder([s, x, base + 3], [s, x, y - 4], w, w, Math.round(h / 8), 0.24, steel);
    block(s, x, y - 4, y, w * 1.35, w * 1.35, paint(GREY, { cell: 0.15 }), { small: true });
    girder([s, x - way * reach * 0.32, y + 2.4], [s, x + way * reach, y + 2.4], 2, 1.3, Math.round(reach / 5), 0.2, steel);
    block(s, x - way * reach * 0.27, y - 4.5, y + 1.6, 3.4, reach * 0.06, paint(SLATE, { cell: 0.15 }));
    girder([s, x, y + 3], [s, x, y + h * 0.2], 1.4, 0.3, 4, 0.16, steel);
    bar(s, [s, x, y + h * 0.2], [s, x + way * reach * 0.72, y + 4.4], 0.12, steel, 4, false); bar(s, [s, x, y + h * 0.2], [s, x - way * reach * 0.28, y + 4.4], 0.12, steel, 4, false);
    loft(s, upward(s + 4.4, x), [[y - 5.4, rect(1.7, 2.2)], [y - 2, rect(1.9, 2.4)], [y - 1.4, rect(1.4, 2)]], paint(PALE, { style: WINDOWS }), { small: true });
    const out = x + way * reach * some(0.45, 0.85), low = base + h * some(0.25, 0.6);
    block(s, out, y - 0.4, y + 1.2, 1.6, 1.6, paint(SLATE, { cell: 0.1 }), { small: true });
    for (const q of [-0.8, 0.8]) bar(s, [s + q, out, low + 5.5], [s + q, out, y], 0.07, steel, 3);
    loft(s, along(out, low + 2.6), [[s - 8, rect(2.5, 2.6, 0.3)], [s + 8, rect(2.5, 2.6, 0.3)]], paint(rand() < 0.5 ? TEAL : PALE, { cell: 0.2 }), { foot: true });
    for (let k = 1; k <= 4; k++) lamp(s, x + way * reach * k / 4.3, y + 0.4, 0.3, 1.1, 0.12, WHITE);
    beacon(s, x, y + h * 0.2, 0.45, RED); beacon(s, x + way * reach, y + 3.4, 0.4, RED);
  };
  const tubeRing = (s, x, y, r, look) => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; heap(s, true).strut(P(s + r * Math.cos(a), x + r * Math.sin(a), y), P(s + r * Math.cos(b), x + r * Math.sin(b), y), 0.12, look, 3); } };
  // A round tank on legs, a standing one with a dome, and one on its side in cradles.
  const ball = (s, x, base, r) => {
    const col = paint(rand() < 0.75 ? PALE : GREY, { cell: r / 26 }), y = base + r * 1.35, steel = bare(SLATE), lev = [];
    for (let k = 0; k <= 9; k++) { const t = (k / 9 - 0.5) * Math.PI * 0.985; lev.push([y + r * Math.sin(t), circle(r * Math.cos(t), 20)]); }
    loft(s, upward(s, x), lev, col, { round: true });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, q = (t, m) => [s + r * 0.97 * Math.cos(t), x + r * 0.97 * Math.sin(t), m]; bar(s, q(a, base), q(a, y), r * 0.035, steel, 5, false); bar(s, q(a, base + 1), q(b, y - r * 0.2), r * 0.014, steel, 3); }
    tubeRing(s, x, y + 0.3, r * 1.07, steel); tubeRing(s, x, y + 1.6, r * 1.07, steel);
    block(s, x, y + r * 0.98, y + r * 1.12, r * 0.16, r * 0.16, paint(SLATE, { cell: 0.1 }), { small: true });
    beacon(s, x, y + r * 1.16, 0.35, COLD);
  };
  const silo = (s, x, base, r, h) => {
    const n = 20, col = paint(rand() < 0.5 ? PALE : GREY, { cell: 0.45 }), band = paint(rand() < 0.5 ? TEAL : NAVY, { cell: 0.45 });
    loft(s, upward(s, x), [[base, circle(r, n)], [base + h * 0.7, circle(r, n)]], col, { round: true, top: false });
    loft(s, upward(s, x), [[base + h * 0.7, circle(r, n)], [base + h * 0.82, circle(r, n)]], band, { round: true, top: false });
    loft(s, upward(s, x), [[base + h * 0.82, circle(r, n)], [base + h, circle(r, n)], [base + h + r * 0.24, circle(r * 0.86, n)], [base + h + r * 0.42, circle(r * 0.5, n)], [base + h + r * 0.48, circle(r * 0.16, n)]], col, { round: true });
    for (const k of [0.35, 1]) tubeRing(s, x, base + h * k + 1.1, r * 1.05, bare(SLATE));
    bar(s, [s - r * 1.06, x, base], [s - r * 1.06, x, base + h], 0.4, bare(GREY), 5);
    beacon(s, x, base + h + r * 0.52, 0.35, rand() < 0.5 ? RED : COLD);
  };
  const capsule = (s, x, y, r, half) => {
    const col = paint(rand() < 0.6 ? PALE : GREY, { cell: 0.35 }), lev = [], n = 18;
    for (let k = 0; k <= 3; k++) { const t = k / 3.2 * Math.PI / 2; lev.push([-half - r * 0.6 * Math.cos(t), circle(Math.max(0.2, r * Math.sin(t)), n)]); }
    lev.push([-half, circle(r, n)], [half, circle(r, n)]);
    for (let k = 3; k >= 0; k--) { const t = k / 3.2 * Math.PI / 2; lev.push([half + r * 0.6 * Math.cos(t), circle(Math.max(0.2, r * Math.sin(t)), n)]); }
    loft(s, along(x, y), lev.map(([h, c]) => [s + h, c]), col, { round: true, foot: true });
    for (const q of [-0.6, 0.6]) loft(s, along(x, y), [[s + q * half - 0.8, circle(r * 1.04, n)], [s + q * half + 0.8, circle(r * 1.04, n)]], paint(SLATE, { cell: 0.1 }), { round: true, foot: true });
  };
  const rack = (s, x, base, r, half) => {
    for (const [dx, dy] of [[-1.15, 1.3], [1.15, 1.3], [0, 3.25]]) capsule(s, x + dx * r, base + dy * r, r, half);
    for (const q of [-0.6, 0.6]) block(s + q * half, x, base, base + r * 0.9, 1.6, r * 2.4, paint(SLATE, { cell: 0.15 }));
  };
  // A tower: a tapering shaft with decks of windows, an overhanging head with a lit band, and what stands on it.
  const tower = (s, x, base, w, h) => {
    const round = rand() < 0.4, n = 14, sec = (k, c = 1) => (round ? circle(w * k, n, c) : rect(w * k, w * k * c, w * k * 0.3)), wall = rand() < 0.6 ? GREY : SLATE;
    const c = round ? 1 : some(0.6, 1.1), shaft = paint(wall, { style: WINDOWS, cell: 0.5 }), head = paint(rand() < 0.5 ? PALE : GREY, { cell: 0.35 }), map = upward(s, x), y1 = base + h * 0.78;
    loft(s, map, [[base, sec(1.5, c)], [base + h * 0.09, sec(1.42, c)], [base + h * 0.13, sec(1, c)]], paint(SLATE, { cell: 0.5 }), { round: false, top: false });
    loft(s, map, [[base + h * 0.13, sec(1, c)], [y1, sec(0.72, c)]], shaft, { round, top: false });
    loft(s, map, [[y1, sec(0.72, c)], [y1 + h * 0.05, sec(1.12, c)], [y1 + h * 0.1, sec(1.12, c)]], head, { round: false, top: false });
    loft(s, map, [[y1 + h * 0.1, sec(1.09, c)], [y1 + h * 0.115, sec(1.09, c)]], lampOf(rand() < 0.5 ? COLD : WARM), { top: false });
    loft(s, map, [[y1 + h * 0.115, sec(1.14, c)], [y1 + h * 0.16, sec(0.95, c)], [y1 + h * 0.19, sec(0.5, c)]], head);
    const t = y1 + h * 0.19;
    bar(s, [s, x, t], [s, x, base + h * 1.2], Math.max(0.25, w * 0.04), bare(GREY), 5, false); bar(s, [s + w * 0.3, x, t], [s + w * 0.3, x, t + h * 0.1], 0.2, bare(GREY), 4);
    beacon(s, x, base + h * 1.2, 0.6, RED);
    if (rand() < 0.5) dish(s - w * 0.2, x, t + w * 0.5, w * 0.34, x > 0 ? -1 : 1);
  };
  // Radiators: long dark panels standing on edge on a boom, side by side.
  const radiators = (s, x, base, n, h, w) => {
    bar(s, [s - n * 7, x, base + h * 0.5], [s + n * 7, x, base + h * 0.5], 1.1, bare(GREY), 8, false);
    for (let k = 0; k < n; k++) {
      const at = s + (k - (n - 1) / 2) * 14;
      loft(at, along(x, base + h * 0.55), [[at - 0.3, rect(w, h * 0.45, 1.2)], [at + 0.3, rect(w, h * 0.45, 1.2)]], paint([0.13, 0.15, 0.2], { style: FINS }), { foot: true });
      bar(at, [at, x, base], [at, x, base + h], 0.45, bare(GREY), 4, false);
      bar(at, [at, x - w, base + h * 0.1], [at, x + w, base + h * 0.1], 0.3, bare(SLATE), 4);
    }
    lamp(s - n * 7 - 0.6, x, base + h * 0.5, 0.2, 1, 0.4, WHITE);
  };
  // A dock: a ship lying between two piers, under a row of frames with floodlights.
  const dock = (s, x, base, side) => {
    const half = 62, w = 19, top = base + 44, pier = paint(GREY, { cell: 0.5 });
    for (const q of [-1, 1]) {
      loft(s, along(x + q * w, base + 5), [[s - half, rect(4.4, 5, 1)], [s + half, rect(4.4, 5, 1)]], pier, { foot: true });
      for (let k = -3; k <= 3; k++) lamp(s + k * 17, x + q * (w - 4.6), base + 8.4, 3.2, 0.12, 0.2, WHITE);
    }
    for (let k = 0; k < 4; k++) {
      const at = s + (k - 1.5) * 36, steel = paint(k % 2 ? GREY : SLATE, { cell: 0.3 });
      for (const q of [-1, 1]) loft(at, upward(at, x + q * (w + 1)), [[base, rect(2.6, 2.2)], [top, rect(1.7, 1.7)]], steel);
      loft(at, across(at, top), [[x - w - 5, rect(1.8, 1.4)], [x - w * 0.6, rect(1.8, 2.4)], [x + w * 0.6, rect(1.8, 2.4)], [x + w + 5, rect(1.8, 1.4)]], steel, { foot: true });
      for (const q of [-1, 1]) { bar(at, [at, x + q * (w + 1), top - 12], [at, x + q * w * 0.45, top - 1], 0.5, bare(SLATE), 4); lamp(at, x + q * 7, top - 2.7, 1, 3.4, 0.25, WHITE); }
      beacon(at, x - side * (w + 1), top + 2.6, 0.4, RED);
    }
    // The ship: a long hull with a ridge down its back, engines, and a bridge.
    const y = base + 17, col = paint(PALE, { cell: 0.4 }), oval = (a, b) => circle(a, 14, b / a);
    loft(s, along(x, y), [[s - 58, oval(4.6, 4.2)], [s - 54, oval(7.4, 6.6)], [s - 20, oval(8.8, 7.6)], [s + 20, oval(8, 7)], [s + 44, oval(5, 4.6)], [s + 56, oval(2.2, 2)], [s + 60, oval(0.7, 0.6)]], col, { round: true, foot: true });
    loft(s, along(x, y + 6.6), [[s - 50, rect(2.6, 1.4)], [s - 36, rect(3, 4.4)], [s - 8, rect(2.6, 3)], [s + 26, rect(1.4, 1.2)]], paint(NAVY, { cell: 0.3 }), { foot: true });
    loft(s, along(x, y + 12), [[s - 38, rect(3.6, 1.7)], [s - 26, rect(3, 1.3)]], paint(PALE, { style: WINDOWS }), { foot: true });
    for (const [a, b] of [[-4.2, 1.6], [4.2, 1.6], [0, -3.4]]) loft(s, along(x + a, y + b), [[s - 65, circle(2.7, 12)], [s - 56, circle(1.9, 12)]], paint(DARK, { cell: 0.1 }), { round: true, foot: true });
    for (const q of [-1, 1]) {
      loft(s, across(s - 38, y - 1), [[x + q * 6, rect(9, 0.9)], [x + q * 15, rect(4, 0.45)]], paint(NAVY, { cell: 0.3 }));
      for (const k of [-30, 24]) bar(s, [s + k, x + q * 6, y - 3], [s + k, x + q * (w - 4), base + 9], 0.7, bare(SLATE), 5);
    }
    beacon(s + 60.5, x, y, 0.35, COLD);
  };
  // A great rib over the path, from one deck to the other.
  const rib = (s, R, base) => {
    const N = 22, sec = rect(3.4, 4.6, 1.2), rings = [], mids = [], look = paint([0.15, 0.17, 0.2], { cell: 0.8 });
    const at = (a, r, ds) => P(s + ds, r * Math.cos(a), base - 6 + r * 0.86 * Math.sin(a));
    for (let k = 0; k <= N; k++) { const a = k / N * Math.PI, thick = 1 + 0.6 * Math.abs(Math.cos(a)); rings.push(sec.map(([p, q]) => at(a, R + q * thick, p * thick))); mids.push(at(a, R, 0)); }
    heap(s).skin(rings, mids, look, { top: false });
    for (let k = 2; k < N - 1; k++) {
      const a = (k + 0.2) / N * Math.PI, b = (k + 0.8) / N * Math.PI, H = heap(s, true);
      const r = R - 4.6 * (1 + 0.6 * Math.abs(Math.cos((a + b) / 2))) - 0.75, L = lampOf(k % 2 ? COLD : HOT);
      H.quad(at(a, r, -0.5), at(b, r, -0.5), at(b, r, 0.5), at(a, r, 0.5), [[0, 0], [0, 0], [0, 0], [0, 0]], L, null, { to: at((a + b) / 2, 0, 0) });
      if (k % 5 === 1) loft(s, (p, q, h) => at(a + q / R, R + h, p), [[3, rect(4.6, 6, 1.4)], [8.4, rect(3.8, 4.6, 1.4)]], paint(SLATE, { cell: 0.2 }));
    }
    for (const a of [0.5, Math.PI - 0.5, Math.PI / 2]) { const q = at(a, R + 9.2, 0); heap(s).strut(q, add(q, [0, 0.9, 0]), 0.5, lampOf(RED), 6); }
  };
  // The spine: a long ridge with a deck of windows, ribs over it and a rail along its back.
  const spine = (s0, s1, side, x, wide, tall) => {
    const STEP = 24, body = paint(SLATE, { style: WINDOWS, cell: 0.8, seed: side > 0 ? 40 : 47 }), roof = paint(GREY, { cell: 0.8 });
    // Its section at s, from the foot by the path over its back to the far foot.
    const sec = (s) => { const b = wallTop(s) - 1; return [[-1, 0], [-1, 0.42], [-0.62, 0.78], [-0.4, 1], [0.4, 1], [0.62, 0.78], [1, 0.42], [1, 0]].map(([a, h]) => P(s, side * (x + a * wide), b + h * tall)); };
    // Its ends, drawn in a little and closed.
    for (const [s, way] of [[s0, -1], [s1, 1]]) {
      const b = wallTop(s) + tall * 0.4, far = sec(s).map((p) => add(between(p, P(s, side * x, b), 0.12), sub(P(s + way * 5, side * x, b), P(s, side * x, b))));
      heap(s).skin([sec(s), far], [P(s, side * x, b), P(s + way * 5, side * x, b)], roof);
    }
    for (let s = s0; s < s1; s += STEP) {
      const n = Math.min(s1, s + STEP), A = sec(s), B = sec(n), mid = P((s + n) / 2, side * x, wallTop(s) + tall * 0.3);
      let v = 0;
      for (let i = 0; i < 7; i++) {
        const w = Math.hypot(...sub(A[i], A[i + 1]));
        heap(s).quad(A[i], B[i], B[i + 1], A[i + 1], [[s, v], [n, v], [n, v + w], [s, v + w]], i === 0 || i === 6 ? body : roof, mid);
        v += w;
      }
      const y = wallTop(s) + tall, yn = wallTop(n) + tall;
      bar(s, [s, side * x, y + 5], [n, side * x, yn + 5], 0.9, bare(GREY), 6, false);
      bar(s, [s, side * x, y - 1], [s, side * x, y + 5], 0.5, bare(SLATE), 4);
      bar(s, [s, side * x, y + 5], [n, side * x, yn - 0.5], 0.3, bare(SLATE), 3);
      if (Math.round((s - s0) / STEP) % 3 === 0) {
        // A rib round it, standing off its sides.
        const out = [[-1.12, 0], [-1.12, 0.46], [-0.68, 0.9], [-0.42, 1.12], [0.42, 1.12], [0.68, 0.9], [1.12, 0.46], [1.12, 0]], b = wallTop(s) - 1;
        const ring = (h) => out.map(([a, q]) => P(s + h, side * (x + a * wide), b + q * tall));
        const rings = [ring(-2.4), ring(2.4)];
        heap(s).skin(rings, [P(s - 2.4, side * x, b + tall * 0.3), P(s + 2.4, side * x, b + tall * 0.3)], roof, { foot: true });
        beacon(s, side * (x - wide * 1.12), b + tall * 0.5, 0.4, COLD);
        // And between some of them a hangar's mouth, shut, with its lamps on.
        if (rand() < 0.45 && s + 60 < s1) {
          const at = s + 36, X = x - wide, y0 = b + 7;
          loft(at, across(at, y0), [[side * (X - 5), rect(17, 7.6, 1.6)], [side * X, rect(19, 8.4, 1.6)]], roof, { foot: true, top: false });
          loft(at, across(at, y0 - 0.6), [[side * (X - 5.3), rect(13.6, 5.6, 1.2)], [side * (X - 4), rect(13.6, 5.6, 1.2)]], paint(DARK, { cell: 0.25 }), { foot: true, top: false });
          lamp(at, side * (X - 5.4), y0 + 6, 12, 0.3, 0.22, WARM);
          for (const q of [-1, 1]) lamp(at + q * 15, side * (X - 5.2), y0 - 0.6, 0.25, 0.2, 5, q > 0 ? COLD : HOT);
        }
      }
    }
  };
  // Low things on the deck beside the path: bunkers, hatches, domes, runs of pipe.
  const bunker = (s, x, base) => {
    const a = some(4, 11), b = some(3, 6), h = some(2.4, 6);
    block(s, x, base, base + h, a, b, paint(rand() < 0.2 ? PALE : GREY, { cell: 0.22 }), { k: some(0.72, 0.95) });
    if (rand() < 0.6) block(s + some(-0.4, 0.4) * a, x, base + h, base + h + some(1, 2.6), a * 0.3, b * 0.5, paint(SLATE, { cell: 0.12 }), { small: true });
    lamp(s, x - Math.sign(x) * (b + 0.04), base + h * 0.45, a * 0.4, 0.06, 0.1, rand() < 0.5 ? WARM : COLD);
  };
  const dome = (s, x, base, r) => {
    loft(s, upward(s, x), [[base, circle(r * 1.12, 18)], [base + 1.4, circle(r * 1.08, 18)]], paint(SLATE, { cell: 0.2 }));
    loft(s, upward(s, x), [0, 0.3, 0.62, 0.95, 1.25, 1.5].map((t) => [base + 1.4 + r * 0.7 * Math.sin(t), circle(r * Math.cos(t), 18)]), paint(PALE, { cell: 0.25 }), { round: true });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; lamp(s + r * 1.1 * Math.cos(a), x + r * 1.1 * Math.sin(a), base + 1.7, 0.25, 0.25, 0.15, COLD); }
  };
  const pipes = (s0, s1, side, off, n) => {
    for (let s = s0; s < s1; s += DS * 2) {
      const t = Math.min(s1, s + DS * 2), y = wallTop(s), yt = wallTop(t);
      for (let k = 0; k < n; k++) {
        const r = [0.7, 0.45, 0.45][k % 3], x = off + k * 1.7;
        bar(s, [s, side * (wallX(s) + x), y + 1.8], [t, side * (wallX(t) + x), yt + 1.8], r, k ? bare(GREY) : bare(PALE), 7, false);
      }
      block(s, side * (wallX(s) + off + (n - 1) * 0.85), y, y + 1.4, 0.5, n * 0.95, paint(SLATE, { cell: 0.1 }), { small: true });
    }
  };
  // A slim post by the path, for something to rush past.
  const post = (s, side, x, base) => {
    const h = some(11, 17), steel = bare([0.3, 0.32, 0.36]);
    loft(s, upward(s, side * x), [[base, rect(1, 1)], [base + 1.4, rect(0.8, 0.8)], [base + 1.5, rect(0.34, 0.34)], [base + h, rect(0.2, 0.2)]], steel);
    bar(s, [s, side * x, base + h - 0.3], [s, side * (x - 3.6), base + h + 0.5], 0.13, steel, 4, false);
    lamp(s, side * (x - 2.9), base + h + 0.12, 0.35, 0.9, 0.09, WHITE);
  };

  // --- Where it all stands ------------------------------------------------------------------
  const clear = (s, reach = 0) => !roofed(s) && !roofed(s - reach) && !roofed(s + reach) && s + reach < S1 - 20;
  spine(S0, S1 - 40, -1, 262, 34, 40); spine(S0, S1 - 40, 1, 292, 34, 44);
  // The first stretch is set out by hand: it is the first thing anyone sees.
  const FIRST = [
    // Behind where the run begins: what the hangar and the title are seen before.
    ['tower', -214, -1, 176, 15, 124], ['silos', -178, -1, 78, 9, 40], ['crane', -96, -1, 74, 76, 58], ['mast', -238, -1, 52, 92], ['rads', -20, -1, 104, 5],
    ['tower', -190, 1, 208, 18, 152], ['balls', -150, 1, 82, 14], ['crane', -64, 1, 80, 72, 56], ['mast', -222, 1, 60, 86], ['rack', -226, 1, 100, 5],
    ['dock', 205, -1, 86], ['crane', 316, -1, 62, 70, 58], ['balls', 420, -1, 78, 15], ['ring', 560], ['silos', 640, -1, 82, 9, 40], ['dock', 830, -1, 92], ['crane', 948, -1, 66, 76, 62], ['rads', 1080, -1, 84, 6],
    ['balls', 70, -1, 74, 13], ['mast', 128, -1, 52, 74], ['mast', 505, -1, 48, 88], ['mast', 1010, -1, 54, 96],
    ['silos', 120, 1, 84, 10, 46], ['rads', 262, 1, 92, 6], ['mast', 356, 1, 58, 92], ['balls', 450, 1, 92, 17], ['crane', 610, 1, 74, 82, 60], ['rack', 700, 1, 72, 5], ['dock', 880, 1, 98], ['silos', 1050, 1, 86, 10, 50], ['mast', 1130, 1, 60, 84],
    ['ring', 1180],
    ['tower', 40, -1, 205, 15, 120], ['tower', 360, -1, 212, 17, 150], ['tower', 700, -1, 200, 13, 108], ['tower', 1000, -1, 222, 19, 178],
    ['tower', 180, 1, 236, 16, 132], ['tower', 540, 1, 214, 14, 104], ['tower', 800, 1, 240, 20, 186], ['tower', 1190, 1, 220, 15, 126],
  ];
  const put = ([what, s, side, x, a, b]) => {
    const base = wallTop(s) - 0.3, X = side * x;
    if (what === 'dock') dock(s, X, base, side);
    else if (what === 'crane') crane(s, X, base, a, b, rand() < 0.6 ? -side : side);
    else if (what === 'balls') { ball(s, X, base, a); ball(s + a * 2.5, X + side * a * 0.5, base, a * 0.82); ball(s + a * 1.1, X + side * a * 2.3, base, a); pipes(s - 30, s + 60, side, x - wallX(s) - a * 1.5, 2); }
    else if (what === 'silos') { for (let k = 0; k < 4; k++) silo(s + (k % 2) * a * 2.4, X + side * Math.floor(k / 2) * a * 2.5, base, a * (k === 3 ? 0.7 : 1), b * (1 - 0.13 * k)); }
    else if (what === 'rack') { rack(s, X, base, a, 13); rack(s + 40, X + side * 4, base, a, 13); }
    else if (what === 'rads') radiators(s, X, base, a, 30, 19);
    else if (what === 'mast') mast(s, X, base, a, 2.6);
    else if (what === 'tower') tower(s, X, base, a, b);
    else if (what === 'ring') rib(s, 108, base);
  };
  for (const one of FIRST) put(one);
  // From there on they are laid by lot, sparser over the trench, where only what is tall is seen.
  const KINDS = ['dock', 'crane', 'balls', 'silos', 'rack', 'rads', 'crane', 'silos'], ROOM = { dock: 150, crane: 90, balls: 95, silos: 80, rack: 100, rads: 120 };
  for (const side of [-1, 1]) {
    let last = '';
    for (let s = 1290 + (side > 0 ? 40 : 0); s < S1 - 90;) {
      let kind = KINDS[Math.floor(rand() * KINDS.length)];
      if (kind === last) kind = KINDS[(KINDS.indexOf(kind) + 1 + Math.floor(rand() * 3)) % KINDS.length];
      const room = ROOM[kind], at = s + room / 2;
      if (clear(at, room / 2 + 10)) {
        const x = wallX(at) + (kind === 'dock' ? 62 : 52) + rand() * 26, tall = run(at) ? 1.25 : 1;
        put([kind, at, side, x, { crane: some(58, 86) * tall, balls: some(12, 18), silos: some(7, 11), rack: 5, rads: 5 }[kind], { crane: some(46, 68), silos: some(34, 56) * tall }[kind]]);
        if (rand() < 0.75) put(['mast', at + room * 0.45, side, wallX(at) + some(24, 40) + (side > 0 ? 8 : 0), some(56, 104)]);
        last = kind;
      }
      s += room + some(8, 40);
    }
    for (let s = 1420 + side * 60; s < S1 - 90; s += some(230, 360)) if (clear(s, 30)) put(['tower', s, side, some(196, 236), some(12, 20), some(100, 190)]);
  }
  // Round the drum, what is tall enough to be seen over its wall from the floor of it.
  if (drum) {
    const { A, out } = drum, there = (r, a) => [A.cs + r * Math.cos(a), Math.sign(Math.sin(a)) || 1, Math.abs(A.cx + r * Math.sin(a))];
    for (const [a, w, h] of [[0.35, 17, 232], [1.25, 14, 190], [2.2, 19, 214], [-0.6, 15, 200], [-1.5, 20, 244], [-2.3, 14, 186]]) put(['tower', ...there(out + 44, a), w, h]);
    for (const [a, h] of [[0.82, 142], [1.75, 156], [-0.1, 150], [-1.05, 138], [-1.95, 160]]) put(['crane', ...there(out + 14, a), h, 64]);
  }
  // The ribs come closer together round the ring, which they are.
  for (const s of [1620, 2140, 2660, 3180, 3560, 5720, 5960, 6200, 6440, 6680, 6920, 7160, 7400]) if (clear(s, 8)) rib(s, s > 5600 ? 96 : 104, wallTop(s) - 0.3);

  // Beside the path itself: posts, bunkers, domes and pipes, where there is no trench to hide them.
  for (let s = S0 + 20, i = 0; s < S1 - 40; s += 44, i++) {
    if (sectionValue(s, 'open') < 0.9) continue;
    for (const side of [-1, 1]) {
      const base = wallTop(s) - 0.05, wx = wallX(s);
      if (i % 2 === (side > 0 ? 0 : 1)) post(s, side, wx + (side > 0 ? 25 : 9), base);
      const what = rand();
      if (what < 0.5) bunker(s + some(-14, 14), side * (wx + (side > 0 ? 26 : 18) + rand() * 14), base);
      else if (what < 0.62) dome(s + some(-10, 10), side * (wx + 30 + rand() * 10), base, some(4, 7));
      if (rand() < 0.5) bunker(s + some(-14, 14), side * (wx + 118 + rand() * 30), base);
    }
  }
  for (let s = S0; s < S1 - 60; s += 300) for (const side of [-1, 1]) if (sectionValue(s, 'open') > 0.9 && sectionValue(s + 220, 'open') > 0.9) pipes(s + (side > 0 ? 60 : 0), s + (side > 0 ? 260 : 210), side, side > 0 ? 17 : 6, 3);

  // --- The trench: buttresses with a lamp, and two runs of pipe along each wall ----------------
  for (let s = S0; s < S1; s += DS) {
    if (sectionValue(s, 'wall') < 0.95 || roofed(s)) continue;
    const n = s + DS;
    for (const side of [-1, 1]) {
      const w0 = wallX(s), f = floorY(s), top = wallTop(s), y = (q, h) => floorY(q) + (wallTop(q) - floorY(q)) * h;
      for (const [h, r] of [[0.32, 0.42], [0.62, 0.3]]) bar(s, [s, side * (w0 - r * 1.1), y(s, h)], [n, side * (wallX(n) - r * 1.1), y(n, h)], r, bare([0.26, 0.28, 0.32]), 7, false);
      if (Math.round(s / DS) % 6) continue;
      const third = Math.round(s / DS) % 12 === 0;
      loft(s, upward(s, side * (w0 - 0.7)), [[f, rect(2.4, 1.1, 0.4)], [f + 2.2, rect(1.5, 0.85, 0.4)], [top - 1, rect(1.5, 0.85, 0.4)]], paint(GREY, { cell: 0.2 }), { top: false });
      lamp(s, side * (w0 - 1.56), (f + top) / 2, 0.13, 0.05, (top - f) / 2 - 3, third ? WHITE : HOT);
      block(s, side * (w0 + 2.2), top - 1, top + 1.6, 2.4, 3.4, paint(SLATE, { cell: 0.2 }));
    }
  }
  // --- The conduit: a frame every so often, and bars of light along the roof -------------------
  for (let s = S0; s < S1; s += 24) {
    if (sectionValue(s, 'roof') < 0.95) continue;
    const w = wallX(s), f = floorY(s), r = roofY(s), look = paint([0.17, 0.185, 0.22], { cell: 0.2 }), l = Math.round(s / 24) % 4 === 0 ? WHITE : HOT;
    const outer = [[-w, f], [w, f], [w, r], [-w, r]], hole = [[-w + 1.3, f + 0.45], [w - 1.3, f + 0.45], [w - 1.3, r - 1.2], [-w + 1.3, r - 1.2]], k = 1.4;
    // The hole's corners are cut, so that it is a frame and not four planks.
    const cutIn = hole.flatMap(([x, y], i) => { const [px, py] = hole[(i + 3) % 4], [nx, ny] = hole[(i + 1) % 4], to = (qx, qy) => [x + Math.sign(qx - x) * k, y + Math.sign(qy - y) * k]; return [to(px, y).map((v, m) => (m ? y : v)), to(x, ny).map((v, m) => (m ? v : x))].map((v, m) => (i % 2 ? [[x, y + Math.sign(py - y) * k], [x + Math.sign(nx - x) * k, y]][m] : [[x + Math.sign(px - x) * k * (px === x ? 0 : 1), y + (px === x ? Math.sign(py - y) * k : 0)], [x + Math.sign(nx - x) * k, y]][m])); });
    const cutOut = outer.flatMap((p) => [p, p]), H = heap(s), centre = P(s, 0, 0);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, at = (p, q) => P(s + q, p[0], p[1]), uv = (p) => [p[0] + 60, p[1] + 60];
      for (const q of [-1.2, 1.2]) H.quad(at(cutIn[i], q), at(cutIn[j], q), at(cutOut[j], q), at(cutOut[i], q), [uv(cutIn[i]), uv(cutIn[j]), uv(cutOut[j]), uv(cutOut[i])], look, centre);
      const d = Math.hypot(cutIn[j][0] - cutIn[i][0], cutIn[j][1] - cutIn[i][1]);
      H.quad(at(cutIn[i], -1.2), at(cutIn[i], 1.2), at(cutIn[j], 1.2), at(cutIn[j], -1.2), [[0, 0], [2.4, 0], [2.4, d], [0, d]], look, null, { to: centre });
    }
    for (const side of [-1, 1]) lamp(s, side * (w - 1.32), (f + r) / 2 - 0.2, 0.2, 0.05, (r - f) / 2 - 3, l);
    lamp(s, 0, r - 1.24, 0.2, w - 3.4, 0.05, l);
    for (const q of [-0.5, 0.5]) lamp(s + 9, q * w, r - 0.14, 6, 0.3, 0.06, COLD);
  }

  // --- The lengths, and what of them is drawn ---------------------------------------------------
  const small = [];
  for (const [key, h] of heaps) {
    const m = h.mesh(mat);
    m.matrixAutoUpdate = false;
    scene.add(m);
    if (key % 2) small.push(m);
  }
  function frame(camera) {
    const size = FRAME.gSize.value, few = 1 / (size.x * size.y) < SMALL ? 0 : 1;
    FINE.value = few;
    for (const m of small) { const b = m.geometry.boundingSphere; m.visible = b.center.distanceTo(camera.position) - b.radius * 0.7 < SEEN[few]; }
  }
  return { frame, material: mat };
}
