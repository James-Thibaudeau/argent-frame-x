// armour.js — what stage 4's warships are made of: the one material they all
// wear, and a heap of faces to build them with. fleet.js builds the ships of
// both fleets from it, flagship.js the enemy's flagship, wreck.js the cruiser.
//
// The material draws its own surface, worked out in the shader where it is
// seen and not read from a picture: plates of armour in three sizes, decks of
// windows as small as a person needs, and the works in a trench. So it is
// sharp close to, goes over to its average far off, and never repeats. A
// window is always the same size, whatever ship it is in: that is what says
// how big the ship is. Each face says what it is (its look: { col, style,
// seed, cell, power }): cell is how big its plates are, power how bright its
// lamps. In a small picture, as on the low tier, the smallest plates go.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

export const PLATE = 0, PORTS = 1, BARE = 2, LAMP = 3, WORKS = 4, JET = 5, LIT = 6;
const TAU = Math.PI * 2;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// --- The surface --------------------------------------------------------------------
const VERTEX_HEAD = 'attribute vec4 aKind; varying vec2 vAt; varying vec3 vOut; flat varying vec4 vKind;\n';
const FRAGMENT_HEAD = `
  varying vec2 vAt; varying vec3 vOut; flat varying vec4 vKind; uniform highp vec4 uPicture; uniform vec3 uSunAt; uniform float uSunUp;
  float aHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // A line w either side of a plate's edge, d away; under a pixel it fades as it should.
  float aSeam(vec2 d, float w, vec2 px) { vec2 wide = max(vec2(w), px * 0.7), k = (1.0 - smoothstep(wide * 0.6, wide * 1.4, d)) * min(vec2(1.0), w / wide); return max(k.x, k.y); }
  vec2 aLean(vec2 q, vec2 size, float w, vec2 px) { vec2 d = min(q, size - q), k = (1.0 - smoothstep(vec2(w), vec2(w * 2.2), d)) * clamp(1.6 - px / w, 0.0, 1.0); return k * sign(q - 0.5 * size); }
  float aSeen(vec2 size, vec2 px) { return clamp(1.7 - 2.6 * max(px.x / size.x, px.y / size.y), 0.0, 1.0); }
  vec3 aGlow; float aRough, aMetal; vec2 aTip;
  vec3 armour(vec3 paint) {
    aGlow = vec3(0.0); aRough = 0.5; aMetal = 0.35; aTip = vec2(0.0);
    float style = floor(vKind.x + 0.5), seed = vKind.y, cell = vKind.z / 40.0, power = vKind.w / 24.0;
    if (style == 3.0) { aGlow = paint * power; aRough = 1.0; return vec3(0.0); }
    if (style == 2.0) { aMetal = 0.6; return paint; }
    if (style == 5.0) {                                      // the fire in an engine: white in the middle, vanes across it
      float r = length(vAt), vane = abs(fract(atan(vAt.y, vAt.x) * 1.90986) - 0.5) * 2.0, e = fwidth(r);
      aGlow = mix(vec3(1.0), paint, smoothstep(0.1, 0.85, r)) * power * (1.0 - 0.55 * smoothstep(0.75, 1.0, r));
      aGlow *= 1.0 - 0.5 * smoothstep(0.7, 0.95, vane) * smoothstep(0.3, 0.45, r) * clamp(1.5 - e * 8.0, 0.0, 1.0);
      aRough = 1.0; return vec3(0.0);
    }
    bool fine = uPicture.x * uPicture.y < 1.0 / 650e3;
    vec2 px = max(fwidth(vAt), vec2(1e-4)), p = vAt, big = vec2(30.0, 13.0) * cell;
    float row = floor(p.y / big.y);
    p.x += aHash(vec2(row, seed)) * big.x;
    vec2 id = vec2(floor(p.x / big.x), row), q = p - id * big;
    float h = aHash(id + seed * 3.7 + 9.0), k = aHash(id.yx + seed * 1.3 + 40.0), show = aSeen(big, px);
    // Whole lengths of it a little darker or lighter, so that far off it is not all one grey.
    float broad = aHash(vec2(floor(vAt.x / (big.x * 3.3)) + seed, floor(vAt.y / (big.y * 2.0))));
    float w = 0.06 + 0.06 * min(cell, 1.5), seam = aSeam(min(q, big - q), w, px), tint = 1.0 + (k - 0.5) * 0.28 * show + (broad - 0.5) * 0.14;
    if (fine) aTip = aLean(q, big, w * 1.3, px);
    aRough = mix(0.4, 0.62, k);
    bool works = style == 4.0 || style == 6.0;
    if (h > (works ? 0.1 : 0.42)) {
      vec2 n = h < 0.7 ? vec2(2.0, 2.0) : vec2(4.0, 3.0), mid = big / n, im = floor(q / mid), qm = q - im * mid;
      float hm = aHash(id * 13.0 + im + seed + 3.0), near = aSeen(mid, px);
      seam = max(seam, aSeam(min(qm, mid - qm), w * 0.6, px) * 0.85);
      if (fine) aTip += aLean(qm, mid, w * 0.9, px);
      tint *= 1.0 + (hm - 0.5) * (works ? 1.3 : 0.4) * near;
      aRough += (hm - 0.5) * 0.2 * near;
      if (fine && hm > 0.4) {                                // the small ones, where they are near enough to see
        vec2 few = floor(vec2(2.0) + fract(hm * 17.0) * 2.0), sm = mid / few; float close = aSeen(sm, px * 1.6);
        if (close > 0.0) {
          vec2 is = floor(qm / sm), qs = qm - is * sm, in_ = min(qs, sm - qs); float hs = aHash(id * 29.0 + im * 7.0 + is + seed), inner = min(in_.x, in_.y);
          seam = max(seam, aSeam(in_, w * 0.4, px) * 0.8 * close);
          tint *= 1.0 + (hs - 0.5) * 0.45 * close;
          if (hs < 0.2) tint *= 1.0 - 0.75 * close * step(w * 3.0, inner) * smoothstep(0.25, 0.65, abs(fract(qs.y / 0.42) - 0.5) * 2.0) * clamp(1.7 - px.y * 8.0, 0.0, 1.0);   // slats
          else if (hs < 0.36) seam = max(seam, close * (1.0 - smoothstep(0.03, 0.03 + max(px.x, px.y), abs(inner - 0.24 * min(sm.x, sm.y)))) * 0.7);   // a hatch
        }
      }
    }
    if (works) {                                             // pipes along it, and frames up it
      float pipe = abs(fract(vAt.y / 2.6 + seed * 0.13) - 0.5) * 2.0, frame = abs(mod(vAt.x, 9.0) - 4.5), far = clamp(px.y * 1.1 - 0.25, 0.0, 1.0);
      float on = step(0.45, aHash(vec2(floor(vAt.y / 2.6 + seed * 0.13), floor(vAt.x / 36.0) + seed)));
      tint *= mix(1.0, mix(0.55, 1.5, smoothstep(0.35, 0.75, pipe)), on * (1.0 - far) * 0.8);
      float e = px.x; tint *= 1.0 + 0.7 * smoothstep(3.7 - e, 3.7 + e, frame) * clamp(1.6 - e * 0.8, 0.0, 1.0);
      vec2 l = vec2(18.0, 7.8), c = floor(vAt / l), f = vAt - (c + 0.5) * l; float a = max(0.16, max(px.x, px.y) * 0.7);
      aGlow += mix(vec3(1.0, 0.55, 0.2), vec3(0.6, 0.85, 1.0), step(0.75, aHash(c + 3.0))) * power * step(0.55, aHash(c + seed)) * (1.0 - smoothstep(a * 0.7, a * 1.3, length(f * vec2(0.35, 1.0)))) * min(1.0, 0.1 / (a * a) * 0.35);
    }
    if (style == 6.0) aGlow = vec3(0.0);
    paint *= tint * (1.0 - 0.7 * seam); aRough = clamp(aRough + seam * 0.25, 0.2, 1.0);
    if (style == 6.0) {                                      // a trench, lit by lamps along the top of its back (up it is vAt.y, 0 at the lamps)
      float x = mod(vAt.x, 14.0) - 7.0, off = x * x + vAt.y * vAt.y;
      aGlow += paint * vec3(1.0, 0.64, 0.34) * power * mix(28.0 / (28.0 + off), 0.16, clamp(px.x / 14.0 - 0.3, 0.0, 1.0));
    }
    if (style == 1.0) {                                      // decks of windows
      vec2 win = vec2(2.3, 3.7), c = vAt / win, iw = floor(c), f = c - iw, e = px / win;
      // Rooms of them are lit or not; some decks have none, and no two rooms are the same.
      float room = aHash(vec2(floor(iw.x / 5.0) + 3.0, iw.y + seed * 1.9)), deck = step(aHash(vec2(iw.y, seed + 5.0)), 0.68) * step(0.12, aHash(vec2(floor(iw.x / 23.0), iw.y * 0.5 + seed)));
      float on = step(0.45, room) * step(0.2, aHash(iw + seed * 2.3)) * (0.3 + 1.2 * fract(room * 23.0));
      vec2 s = smoothstep(vec2(0.26, 0.4) - e, vec2(0.26, 0.4) + e, f) * (1.0 - smoothstep(vec2(0.74, 0.62) - e, vec2(0.74, 0.62) + e, f));
      paint *= 1.0 - 0.8 * s.x * s.y * deck;
      vec2 far = clamp(e * 2.2 - 0.5, 0.0, 1.0);
      // Too far off for windows, a few brighter lights stand for them, so that it still has people in it.
      vec2 few = vec2(11.5, 18.5), cf = vAt / few, i2 = floor(cf), d2 = abs(cf - i2 - 0.5), e2 = px / few;
      float spot = (1.0 - smoothstep(0.2 - e2.x, 0.2 + e2.x, d2.x)) * (1.0 - smoothstep(0.07 - e2.y, 0.07 + e2.y, d2.y)) * step(0.6, aHash(i2 + seed * 0.7)) * clamp(1.6 - 2.4 * e2.y, 0.0, 1.0);
      float lit = mix(mix(s.x * s.y * on, s.y * 0.2, far.x) * deck, 0.02 + 0.6 * spot, far.y);
      aGlow += mix(vec3(1.0, 0.68, 0.36), vec3(0.6, 0.86, 1.0), step(0.78, fract(room * 9.0 + seed * 0.21))) * lit * power;
    }
    return paint;
  }
`;

// The sun low ahead (where it is, and how far it is up): what faces it, or is
// seen edge on against it, is lit warm. space.js sets them each frame.
export const SUNRISE = { at: { value: new THREE.Vector3(0, 0, -1) }, up: { value: 0 } };

// casts: whether it casts a shadow. What stands well off need not.
export function armourMaterial({ casts = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
  mat.userData.finish = false;             // its surface is its own (surface.js)
  mat.userData.flat = !casts;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPicture: FRAME.gSize, uSunAt: SUNRISE.at, uSunUp: SUNRISE.up });
    sh.vertexShader = VERTEX_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv; vOut = mat3(modelMatrix) * normal; vKind = aKind;');
    const after = (at, line) => { sh.fragmentShader = sh.fragmentShader.replace(at, at + '\n' + line); };
    after('#include <color_fragment>', 'diffuseColor.rgb = armour(diffuseColor.rgb);');
    after('#include <roughnessmap_fragment>', 'roughnessFactor = aRough;');
    after('#include <metalnessmap_fragment>', 'metalnessFactor = aMetal;');
    after('#include <normal_fragment_maps>', `
      if (dot(aTip, aTip) > 0.0) {
        vec3 q0 = cross(dFdy(-vViewPosition), normal), q1 = cross(normal, dFdx(-vViewPosition)); vec2 t0 = dFdx(vAt), t1 = dFdy(vAt);
        vec3 aT = q0 * t0.x + q1 * t1.x, aB = q0 * t0.y + q1 * t1.y; float aM = max(dot(aT, aT), dot(aB, aB));
        if (aM > 0.0) normal = normalize(normal + (aT * aTip.x + aB * aTip.y) * inversesqrt(aM) * 0.5);
      }`);
    // Far off the scene's lamps do not show a shape: the planet's glow from
    // under it does, the stars' from over it, and the sun's along its edges.
    after('#include <emissivemap_fragment>', `{
      vec3 n = normalize(vOut), v = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz);
      float edge = pow(1.0 - abs(dot(n, v)), 3.0), facing = max(0.0, dot(n, uSunAt)), against = max(0.0, -dot(v, uSunAt));
      totalEmissiveRadiance += aGlow + diffuseColor.rgb * (vec3(0.14, 0.13, 0.16) * max(0.0, -n.y) + vec3(0.08, 0.11, 0.18) * max(0.0, n.y) + vec3(0.03, 0.04, 0.06))
        + diffuseColor.rgb * vec3(1.0, 0.56, 0.3) * uSunUp * (1.6 * facing + 2.4 * edge * against);
    }`);
    sh.fragmentShader = FRAGMENT_HEAD + sh.fragmentShader;
  };
  mat.customProgramCacheKey = () => 'armour';
  return mat;
}

// --- A heap of faces ----------------------------------------------------------------
// Everything is given in the heap's own coordinates, [s, x, y] (along, across,
// up), and at(s, x, y) says where in the world that is; it can be changed
// between one ship and the next.
export class Armour {
  constructor(at) { this.at = at; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.kind = []; this.ix = []; }
  get faces() { return this.ix.length / 3; }
  // Corners in order round the face, which looks away from the point `from`.
  // uvs: left out, the plates are laid on at their true size, along the ship.
  quad(a, b, c, d, look, from, uvs) {
    const pts = [a, b, c, d], w = pts.map((p) => this.at(p[0], p[1], p[2])), f = this.at(from[0], from[1], from[2]);
    const n0 = cross(sub(w[2], w[0]), sub(w[3], w[1]));
    if (n0[0] * n0[0] + n0[1] * n0[1] + n0[2] * n0[2] < 1e-8) return;
    let n = unit(n0);
    const flip = dot(n, sub(w[0], f)) + dot(n, sub(w[2], f)) < 0;
    if (flip) n = [-n[0], -n[1], -n[2]];
    if (!uvs) {
      const l = unit(cross(sub(c, a), sub(d, b))), [ls, lx, ly] = l.map(Math.abs), up = 1 / Math.max(0.35, Math.sqrt(1 - ly * ly)), flat_ = 1 / Math.max(0.35, ly);
      uvs = pts.map((p) => (ly > 0.8 ? [p[0], p[1] * flat_] : lx >= ls ? [p[0], p[2] * up] : [p[1], p[2] * up]));
    }
    const at = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(w[i][0], w[i][1], w[i][2]); this.nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.uv.push(uvs[i][0], uvs[i][1]);
      this.col.push(Math.min(255, look.col[0] * 255), Math.min(255, look.col[1] * 255), Math.min(255, look.col[2] * 255), 255);
      this.kind.push(look.style ?? PLATE, look.seed ?? 0, Math.min(255, (look.cell ?? 0.5) * 40), Math.min(255, (look.power ?? 0) * 24));
    }
    if (flip) this.ix.push(at, at + 2, at + 1, at, at + 3, at + 2); else this.ix.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  // A solid between two sections, at s0 and s1, each four corners [x, y]: low
  // left, low right, high left, high right. looks: { side, top, under, back,
  // front }, each side's own if not `look`, or null for a side never seen;
  // back is the one at s0. lean: how much further along its top is than its foot, at either end.
  solid(s0, q0, s1, q1, look, looks = {}, [lean0, lean1] = [0, 0]) {
    const A = q0.map((p, i) => [s0 + (i > 1 ? lean0 : 0), p[0], p[1]]), B = q1.map((p, i) => [s1 + (i > 1 ? lean1 : 0), p[0], p[1]]);
    const mid = [0, 1, 2].map((k) => (A[0][k] + A[1][k] + A[2][k] + A[3][k] + B[0][k] + B[1][k] + B[2][k] + B[3][k]) / 8);
    const put = (name, a, b, c, d) => { const l = looks[name] === undefined ? look : looks[name]; if (l) this.quad(a, b, c, d, l, mid); };
    put(looks.left === undefined ? 'side' : 'left', A[0], B[0], B[2], A[2]); put(looks.right === undefined ? 'side' : 'right', A[1], B[1], B[3], A[3]);
    put('top', A[2], B[2], B[3], A[3]); put('under', A[0], B[0], B[1], A[1]);
    put('back', A[0], A[1], A[3], A[2]); put('front', B[0], B[1], B[3], B[2]);
  }
  block(s0, s1, x0, x1, y0, y1, look, looks) { const q = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]; this.solid(s0, q, s1, q, look, looks); }
  // A skin over ribs, each a list of points [s, x, y] from its keel to its
  // deck on one side; the other side is the same, turned over. look(k, i): what
  // the strip from point k to k + 1 is, between ribs i and i + 1.
  loft(ribs, look, { x = 0, caps = null } = {}) {
    const over = (p, side) => [p[0], x + side * (p[1] - x), p[2]], n = ribs[0].length;
    const mids = ribs.map((r) => { const m = [0, 0]; for (const p of r) { m[0] += p[0] / n; m[1] += p[2] / n; } return m; });
    for (let i = 0; i + 1 < ribs.length; i++) for (let k = 0; k + 1 < n; k++) {
      const l = look(k, i), A = ribs[i], B = ribs[i + 1], y = (mids[i][1] + mids[i + 1][1]) / 2, s = (mids[i][0] + mids[i + 1][0]) / 2;
      if (l) for (const side of [-1, 1]) this.quad(over(A[k], side), over(B[k], side), over(B[k + 1], side), over(A[k + 1], side), l, [s, x, y]);
    }
    if (caps) for (const [i, j, l] of [[0, 1, caps[0]], [ribs.length - 1, ribs.length - 2, caps[1]]]) if (l) for (let k = 0; k + 1 < n; k++) {
      const R = ribs[i]; this.quad(over(R[k], -1), over(R[k], 1), over(R[k + 1], 1), over(R[k + 1], -1), l, [mids[j][0], x, mids[j][1]]);
    }
  }
  // Rings along s, each [s, radius], about (x, y): a pipe, a bell. inside: it is seen from within.
  rings(x, y, list, look, n = 10, inside = false) {
    for (let k = 0; k + 1 < list.length; k++) {
      const [sa, ra] = list[k], [sb, rb] = list[k + 1];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2, p = (s, r, t) => [s, x + r * Math.cos(t), y + r * Math.sin(t)];
        const from = inside ? [(sa + sb) / 2, x + 9 * (ra + rb) * Math.cos(m), y + 9 * (ra + rb) * Math.sin(m)] : [(sa + sb) / 2, x, y];
        this.quad(p(sa, ra, a), p(sb, rb, a), p(sb, rb, b), p(sa, ra, b), look, from);
      }
    }
  }
  // A thin bar from p to q, square, r thick each way.
  bar(p, q, r, look) {
    const e = unit(sub(q, p)), a = unit(cross(e, Math.abs(e[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), b = cross(e, a), mid = [0, 1, 2].map((k) => (p[k] + q[k]) / 2);
    const c = (o, i) => { const u = i === 0 || i === 3 ? -r : r, v = i < 2 ? -r : r; return [0, 1, 2].map((k) => o[k] + a[k] * u + b[k] * v); };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(c(p, i), c(q, i), c(q, j), c(p, j), look, mid); }
    this.quad(c(p, 0), c(p, 1), c(p, 2), c(p, 3), look, mid);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry(), set = (name, A, from, size, normal) => g.setAttribute(name, new THREE.BufferAttribute(new A(from), size, normal));
    set('position', Float32Array, this.pos, 3, false); set('uv', Float32Array, this.uv, 2, false);
    set('normal', Int8Array, this.nor, 4, true); set('color', Uint8Array, this.col, 4, true); set('aKind', Uint8Array, this.kind, 4, false);
    g.setIndex(this.ix);
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}
