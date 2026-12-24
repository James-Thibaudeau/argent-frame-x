// towers.js — the city's buildings drawn with their windows lit: blocks whose
// faces are cut into floors and bays in a shader, not painted on, so that a
// tower two hundred metres high costs no more than a shed. Some windows are on
// and some are not, a floor at a time as in offices at night; far off, where a
// window is smaller than a pixel, a face shows what its windows come to, and
// near by there is a room behind each (rooms.js).
// city.js builds the stage's towers, roofs and skyline with them.
//
// A face carries, at each corner, where it is on the face (u along it and v up
// from the street, in metres), its building's seed and style, and its place on
// the city's grid (s along the path, and which side), so that its windows go
// out with the block they are in.

import * as THREE from 'three';
import { FINE, RAY_HEAD, RAY_VERT, ROOMS, glazed } from './rooms.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Styles: how a building's windows are laid out.
export const PUNCHED = 0, GLASS = 1, FLATS = 2, BANDS = 3, BLANK = -1;

// The windows of a face. w: u, v in metres, the seed, the style; to: the line
// from the eye (rooms.js). Returns the light they give, and darkens the glass
// in `base`; glass: how much of the pixel is a pane seen near by.
const WINDOWS = `
  // Whose light is on, and what colour: a floor is mostly on or mostly off.
  vec3 ctLamp(vec2 cell, float seed) {
    float h = pzHash(cell + seed * 13.7), h2 = pzHash(cell.yx * 1.3 + seed * 5.1 + 3.0), level = pzHash(vec2(cell.y, seed * 7.0));
    float on = step(0.5 + 0.35 * level, h) * step(1.0, cell.y);       // not the shopfronts: the street has its own
    vec3 col = h2 < 0.55 ? vec3(1.25, 0.8, 0.42) : h2 < 0.85 ? vec3(0.95, 0.93, 0.86) : vec3(0.5, 0.82, 1.25);
    return col * (0.45 + 0.9 * h2 * h) * on;
  }
  vec3 ctWindows(vec4 w, vec3 to, inout vec3 base, out float glass) {
    glass = 0.0;
    if (w.w < -0.5) return vec3(0.0);
    float st = w.w;
    vec2 size = st < 0.5 ? vec2(3.0, 3.6) : st < 1.5 ? vec2(1.7, 3.8) : st < 2.5 ? vec2(2.6, 3.1) : vec2(5.0, 3.8);
    vec2 pane = st < 0.5 ? vec2(0.6, 0.5) : st < 1.5 ? vec2(0.88, 0.8) : st < 2.5 ? vec2(0.48, 0.5) : vec2(1.0, 0.44);
    vec2 g = w.xy / size, cell = floor(g), f = fract(g);
    vec2 px = max(fwidth(g), vec2(1e-4)), d = abs(f - vec2(0.5, 0.56)) - pane * 0.5;
    float inside = (1.0 - smoothstep(-px.x, px.x, d.x)) * (1.0 - smoothstep(-px.y, px.y, d.y));
    // Once a window is a few pixels across, the face shows what they come to.
    float far = clamp(max(px.x, px.y) * 2.2 - 0.4, 0.0, 1.0), area = pane.x * pane.y;
    // A wall of glass has a room to two of its bays.
    vec2 pair = vec2(st > 0.5 && st < 1.5 ? 2.0 : 1.0, 1.0);
    vec3 light = mix(ctLamp(floor(cell / pair), w.z) * inside, vec3(1.0, 0.8, 0.55) * area * 0.26, far) * 1.5;
    float near = uFine * (1.0 - smoothstep(0.045, 0.1, max(px.x, px.y)));
    if (near <= 0.0) { base *= mix(1.0 - 0.6 * inside, 1.0 - 0.6 * area, far); return light; }

    // Near by: a hole in the wall, a pane in it, and a room behind that.
    vec2 foot = px * size, at = (f - vec2(0.5, 0.56)) * size, b = pane * size * 0.5, on;
    bool band = st > 2.5;
    if (band) { at.x = 0.0; b.x = 9.0; }                               // a window as long as the wall
    vec2 hole = ctHole(at, b, to, 0.22, foot, on);
    if (band) { on.x = w.x + to.x / max(to.z, 0.06 * length(to)) * 0.22; hole.y = ctIn(vec2(0.0, on.y), vec2(9.0, b.y - 0.055), foot); }
    else on.x += (cell.x + 0.5) * size.x;                              // along the wall, both
    vec2 who = vec2(floor(on.x / (size.x * pair.x)), cell.y);
    vec3 box = vec3(size.x * pair.x, size.y * (st > 0.5 && st < 1.5 ? 0.97 : 0.9), st > 1.5 && st < 2.5 ? 4.2 : 6.5);
    vec2 p = vec2(on.x - who.x * box.x, on.y + 0.56 * size.y), rel = vec2(band ? p.x / box.x * 2.0 - 1.0 : at.x / b.x, on.y / b.y);
    float bars = band || pair.x > 1.5 ? ctBars(p.x, band ? 1.25 : 1.7, foot.x) : ctBars(at.x + to.x / max(to.z, 0.06 * length(to)) * 0.22, 2.4, foot.x);
    if (!band) bars = max(bars, ctBars(on.y - (pair.x > 1.5 ? -0.75 : 0.3), 5.0, foot.y));
    float open = hole.x * hole.y * (1.0 - bars);
    vec4 h = vec4(pzHash(who + w.z), pzHash(who.yx + w.z * 1.7 + 5.0), pzHash(who * 1.9 + w.z * 0.7 + 11.0), pzHash(who + w.z * 0.3 + 23.0));
    vec3 lamp = ctLamp(who, w.z), room = vec3(0.0);
    if (open > 0.0) room = ctRoom(p, rel, to, box, h, st > 1.5 && st < 2.5 ? 1.0 : 0.0, foot) * (lamp * 1.15 + vec3(0.006, 0.008, 0.012));
    room = room * open + lamp * 0.14 * hole.x * (1.0 - hole.y);
    base *= mix(1.0 - 0.6 * inside, mix(1.0, mix(0.75, mix(0.3, 0.15, 1.0 - bars), hole.y), hole.x), near);
    glass = open * near;
    return mix(light, room * 1.5, near);
  }`;

// The material for them. shared: the city's uniforms (uCut and the rest); lit:
// its ctLit(s, side); noise: pzHash.
export function windowMaterial(shared, lit, noise) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, emissive: 0x000000 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, { uFine: FINE });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aWin; attribute vec2 aOn; varying vec4 vWin; varying vec2 vOn;\n${RAY_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWin = aWin; vOn = aOn;\n${RAY_VERT}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vWin; varying vec2 vOn;\n${noise}\n${lit}\n${ROOMS}\n${WINDOWS}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ctGlass; vec3 ctGlow = ctWindows(vWin, vRay, diffuseColor.rgb, ctGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = ctGlow * ctLit(vOn.x, vOn.y);');
    glazed(sh);
  };
  mat.customProgramCacheKey = () => `windows|${lit}`;                // the same function for every one, but not the same light
  return mat;
}

// A heap of such buildings, made into one mesh.
export class Towers {
  constructor() { this.pos = []; this.col = []; this.win = []; this.on = []; this.along = []; }
  // A face, its corners a, b, c, d in order round it, a to b along its foot.
  // u: [u0, u1] along it; v: [v0, v1] up it, from the street. toward: a point
  // inside the building, which the face is turned away from.
  face(a, b, c, d, [u0, u1], [v0, v1], col, style, seed, at, toward) {
    const flip = dot(cross(sub(b, a), sub(c, a)), sub(toward, a)) > 0;
    const run = sub(b, a), long = Math.hypot(...run) || 1, along = run.map((k) => k / long);
    const pts = [a, b, c, d], uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...pts[i]); this.col.push(...col); this.win.push(uv[i][0], uv[i][1], seed, style); this.on.push(...at); this.along.push(...along);
    }
  }
  // A block: s0..s1 along the path, x0..x1 across it, y0..y1 up, in path
  // coordinates through P; ground: where the street is under it. Its four
  // sides have windows, its top none, or none at all if top is null. at: its
  // place on the grid.
  block(P, s0, s1, x0, x1, y0, y1, ground, col, style, seed, at, top = col) {
    const c = [P(s0, x0, y0), P(s1, x0, y0), P(s0, x1, y0), P(s1, x1, y0), P(s0, x0, y1), P(s1, x0, y1), P(s0, x1, y1), P(s1, x1, y1)];
    const mid = P((s0 + s1) / 2, (x0 + x1) / 2, (y0 + y1) / 2), v = [y0 - ground, y1 - ground], ls = s1 - s0, lx = x1 - x0;
    this.face(c[0], c[1], c[5], c[4], [0, ls], v, col, style, seed, at, mid);
    this.face(c[3], c[2], c[6], c[7], [0, ls], v, col, style, seed + 1, at, mid);
    this.face(c[2], c[0], c[4], c[6], [0, lx], v, col, style, seed + 2, at, mid);
    this.face(c[1], c[3], c[7], c[5], [0, lx], v, col, style, seed + 3, at, mid);
    if (top) this.face(c[4], c[5], c[7], c[6], [0, ls], [0, lx], top, BLANK, seed, at, mid);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.win, 4));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(this.on, 2));
    g.setAttribute('aLong', new THREE.Float32BufferAttribute(this.along, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}
