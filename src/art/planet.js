// planet.js — the sky of stage 4, for space.js: one sphere round the eye, with
// stars, the planet's dark limb below and the sun coming up over it.
//
// The night side is a map of light, painted once as the place is made
// (lights()): land and sea from one field of noise, the shores between them lit
// more here and less there, cities from a few great ones down to thousands of
// villages, most of them by the sea, and roads from one to the next, thick
// between the great ones and thin at the ends. The map repeats, and is laid
// over a ball, so it draws together towards the limb as a planet's does.
//
// Seen near by, a map is a blur. So the shader breaks its light up into points,
// each as sharp as the screen has them whatever the lens, as many and as bright
// as the map says; far off, where they would run together, it is the map alone.
// On a small picture (the low tier) there are no points and no cloud.

import * as THREE from 'three';
import { STARS_GL } from './stars.js';
import { FRAME } from './gbuffer.js';

const PERIOD = 10;            // how far the map goes before it repeats, in the eye's heights over the ground
const FINE = 640;             // points of the land's own field, to a side
const SMALL = 650e3;          // a picture of fewer pixels than this is a small one
const TAU = Math.PI * 2;

const seeded = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Smooth noise that repeats: n points to a side, given 0..1 in each direction.
function field(rnd, n) {
  const v = Float32Array.from({ length: n * n }, rnd), s = (k) => k * k * (3 - 2 * k);
  return (x, y) => {
    x = (x - Math.floor(x)) * n; y = (y - Math.floor(y)) * n;
    const i = Math.floor(x) % n, j = Math.floor(y) % n, fx = s(x - Math.floor(x)), fy = s(y - Math.floor(y)), i2 = (i + 1) % n, j2 = (j + 1) % n;
    const a = v[j * n + i], b = v[j * n + i2], c = v[j2 * n + i], d = v[j2 * n + i2];
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

// The map: a canvas whose brightness is how much light there is, and the land
// under it, FINE to a side (r: land, g: cloud).
function lights(size) {
  const rnd = seeded(8821), K = size / 4096, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { alpha: false });
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';

  // Land above 0, sea below: great shapes with a crinkled edge.
  const layers = [[4, 1], [9, 0.55], [19, 0.32], [41, 0.2], [87, 0.12], [180, 0.075]].map(([n, k]) => [field(rnd, n), k]);
  const all = layers.reduce((a, [, k]) => a + k, 0), high = new Float32Array(FINE * FINE);
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { let h = 0; for (const [f, k] of layers) h += f(i / FINE, j / FINE) * k; high[j * FINE + i] = h / all - 0.478; }
  const at = (i, j) => high[((j % FINE) + FINE) % FINE * FINE + ((i % FINE) + FINE) % FINE];
  const land = (x, y) => at(Math.round(x * FINE), Math.round(y * FINE));       // x, y 0..1

  // Lines are gathered by how thick and bright they are, and each heap is drawn
  // in one go: a wide faint one, and a narrow one down its middle.
  const heaps = new Map(), px = (v) => v * size;
  function line(kind, x0, y0, x1, y1) {
    if (!heaps.has(kind)) heaps.set(kind, new Path2D());
    const p = heaps.get(kind), edge = 0.004;
    const over = (a, b) => (Math.min(a, b) < edge ? [0, 1] : Math.max(a, b) > 1 - edge ? [0, -1] : [0]);
    for (const ox of over(x0, x1)) for (const oy of over(y0, y1)) { p.moveTo(px(x0 + ox), px(y0 + oy)); p.lineTo(px(x1 + ox), px(y1 + oy)); }
  }
  const grey = (v) => { const c = Math.round(255 * Math.min(1, v)); return `rgb(${c},${c},${c})`; };
  function dot(x, y, r, v) {
    x -= Math.floor(x); y -= Math.floor(y);
    g.fillStyle = grey(v);
    g.fillRect(px(x) - r * K, px(y) - r * K, 2 * r * K, 2 * r * K);
  }

  // The shores: followed through the field a square at a time.
  const settled = field(rnd, 7), settled2 = field(rnd, 31), bays = field(rnd, 60), shore = [];
  // How many live hereabouts: whole coasts are dark, and some hardly break off.
  const peopled = (x, y) => Math.max(0, Math.min(1, (settled(x, y) * 0.7 + settled2(x, y) * 0.3 - 0.36) * 2.6));
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), cut = [];
    if (a * b < 0) cut.push([i + a / (a - b), j]);
    if (b * c < 0) cut.push([i + 1, j + b / (b - c)]);
    if (c * d < 0) cut.push([i + d / (d - c), j + 1]);
    if (d * a < 0) cut.push([i, j + a / (a - d)]);
    if (cut.length < 2) continue;
    const [[x0, y0], [x1, y1]] = cut, x = (x0 + x1) / 2 / FINE, y = (y0 + y1) / 2 / FINE, k = peopled(x, y);
    shore.push([x, y, k]);
    // A road along it here and there, and what is built by the water: more in
    // some bays than in others.
    const bay = k * Math.max(0, bays(x, y) * 1.9 - 0.45), level = Math.min(5, Math.floor(bay * 6));
    if (level > 0) line('shore' + level, x0 / FINE, y0 / FINE, x1 / FINE, y1 / FINE);
    for (let n = bay * 7; n > 0; n--) if (rnd() < n) { const t = rnd(), off = (rnd() + rnd() - 1) * 0.0022 * (0.5 + bay); dot((x0 + (x1 - x0) * t) / FINE + off, (y0 + (y1 - y0) * t) / FINE + off * (rnd() - 0.5) * 3, 0.7 + 1.1 * rnd() * bay, 0.15 + 0.5 * rnd() * bay); }
  }

  // The cities, greatest first: how big the nth is goes down as it does on a
  // real map. The great ones keep apart; the small ones gather about them.
  const cities = [], near = (x0, y0, x1, y1) => { let dx = Math.abs(x0 - x1), dy = Math.abs(y0 - y1); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); return Math.hypot(dx, dy); };
  const COUNT = 1900;
  for (let n = 0, tries = 0; n < COUNT && tries < COUNT * 40; tries++) {
    const big = (n + 1) ** -0.62;
    let x, y;
    if (rnd() < (n < 90 ? 0.75 : 0.45) && shore.length) { const q = shore[Math.floor(rnd() * shore.length)]; x = q[0] + (rnd() - 0.5) * 0.006; y = q[1] + (rnd() - 0.5) * 0.006; }
    else { x = rnd(); y = rnd(); }
    x -= Math.floor(x); y -= Math.floor(y);
    if (land(x, y) < -0.004 || rnd() > peopled(x, y) + 0.04) continue;
    const apart = n < 14 ? 0.11 : n < 90 ? 0.035 : 0.007;
    if (cities.some((q) => near(q.x, q.y, x, y) < apart)) continue;
    cities.push({ x, y, big, n }); n++;
  }
  for (const c of cities) {
    // Streets: points thrown about the middle, thick there and thin at the
    // edge, more of them along a few ways out, and none on the water.
    const R = 0.017 * c.big ** 0.62, many = Math.round(5 + 4200 * c.big ** 1.25), ways = Array.from({ length: 3 + Math.floor(rnd() * 4) }, () => rnd() * TAU);
    for (let i = 0; i < many; i++) {
      let r = R * Math.abs(rnd() + rnd() + rnd() - 1.5) * 1.1, a = rnd() * TAU;
      if (rnd() < 0.35) { a = ways[Math.floor(rnd() * ways.length)] + (rnd() - 0.5) * 0.12; r = R * 2.2 * rnd() ** 1.4; }
      const x = c.x + r * Math.cos(a), y = c.y + r * Math.sin(a);
      if (land(x, y) < -0.003) continue;
      dot(x, y, 0.8 + 1.5 * rnd() * rnd(), (0.2 + 0.5 * rnd()) * (1 - 0.6 * Math.min(1, r / R / 1.6)));
    }
    // And its glow in the air over it.
    const gr = px(R) * 1.5, X = px(c.x), Y = px(c.y);
    if (c.n < 260) {
      const f = g.createRadialGradient(X, Y, 0, X, Y, gr), v = 0.12 + 0.55 * c.big ** 0.45;
      f.addColorStop(0, grey(v)); f.addColorStop(0.35, grey(v * 0.4)); f.addColorStop(1, '#000');
      g.fillStyle = f; g.fillRect(X - gr, Y - gr, 2 * gr, 2 * gr);
    } else dot(c.x, c.y, 1.2 + 8 * c.big ** 0.6 * (0.4 + rnd()), 0.2 + 0.4 * rnd());
  }

  // The roads: each city to the nearest one or two greater than itself, bending
  // as it goes, and broken off where it comes to water.
  const wander = field(rnd, 37), wander2 = field(rnd, 37);
  cities.forEach((c, i) => {
    // The nearest of those, each in a direction of its own.
    const to = [];
    for (let k = i < 40 ? 3 : i < 300 ? 2 : 1; k > 0; k--) {
      let best = null, d = 0.24;
      for (let j = 0; j < i; j++) {
        const q = cities[j], e = near(q.x, q.y, c.x, c.y);
        if (e < d && !to.some(([f, o]) => { const u = [q.x - c.x, q.y - c.y].map((v) => v - Math.round(v)), w = [o.x - c.x, o.y - c.y].map((v) => v - Math.round(v)); return u[0] * w[0] + u[1] * w[1] > 0.6 * e * f; })) { best = q; d = e; }
      }
      if (best) to.push([d, best]);
    }
    for (const [d, q] of to) {
      let dx = q.x - c.x, dy = q.y - c.y; dx -= Math.round(dx); dy -= Math.round(dy);
      const class_ = i < 40 ? 4 : i < 160 ? 3 : i < 600 ? 2 : 1, steps = Math.max(2, Math.ceil(d / 0.0035));
      let was = null;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, sway = Math.sin(t * Math.PI) * Math.min(0.011, d * 0.3);
        let x = c.x + dx * t, y = c.y + dy * t;
        x += (wander(x, y) - 0.5) * sway * 2; y += (wander2(x, y) - 0.5) * sway * 2;
        const dry = land(x, y) > -0.006;
        if (dry && was) {
          // Moved as one, so that a piece over the map's edge comes in at the other.
          const ox = Math.floor(x), oy = Math.floor(y);
          line('road' + class_, was[0] - ox, was[1] - oy, x - ox, y - oy);
          // Villages along it.
          if (rnd() < 0.05 + 0.05 * class_) dot(x, y, 1.2 + 1.8 * rnd(), 0.3 + 0.4 * rnd());
        }
        was = dry ? [x, y] : null;
      }
    }
  });

  const STROKES = {
    shore1: [[1, 0.07]], shore2: [[4, 0.05], [1.4, 0.1]], shore3: [[9, 0.06], [2, 0.15]], shore4: [[15, 0.07], [2.8, 0.2]], shore5: [[24, 0.08], [10, 0.08], [3.4, 0.26]],
    road1: [[1.2, 0.1]], road2: [[1.6, 0.15]], road3: [[7, 0.04], [2.2, 0.23]], road4: [[14, 0.045], [3.2, 0.34]],
  };
  for (const [kind, path] of heaps) for (const [wide, v] of STROKES[kind]) { g.lineWidth = Math.max(0.7, wide * K); g.strokeStyle = grey(v); g.stroke(path); }

  // What the land and the cloud over it are, coarsely: neither is more than a shade.
  const under = new Uint8Array(FINE * FINE * 2), drift = [[5, 1], [11, 0.6], [26, 0.4], [60, 0.25], [140, 0.14]].map(([n, k]) => [field(rnd, n), k]);
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
    let c = 0; for (const [f, k] of drift) c += f(i / FINE + 0.02 * Math.sin((j / FINE) * TAU * 3), j / FINE) * k;
    const n = j * FINE + i;
    under[n * 2] = 255 * Math.max(0, Math.min(1, 0.5 + high[n] * 14)); under[n * 2 + 1] = 255 * Math.max(0, Math.min(1, (c / 2.39 - 0.5) * 5));
  }
  return { canvas, under };
}

function map(image, format, renderer, w) {
  const t = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.DataTexture(image, w, w);
  t.format = format; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}

export function buildPlanet({ renderer }) {
  // A phone has half as many points to a side: its picture is no finer.
  const size = Math.min(matchMedia('(pointer: coarse)').matches ? 2048 : 4096, renderer.capabilities.maxTextureSize), { canvas, under } = lights(size);
  const tLit = map(canvas, THREE.RedFormat, renderer), tLand = map(under, THREE.RGFormat, renderer, FINE);
  tLit.onUpdate = () => { canvas.width = canvas.height = 1; };         // it is on the card now: 64 MB back
  const u = {
    uDawn: { value: 0 }, uSun: { value: new THREE.Vector3(0, 0, -1) }, uFlash: { value: 0 }, uInside: { value: 0 },
    tLit: { value: tLit }, tLand: { value: tLand }, uPoints: { value: 1 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uDawn, uFlash, uInside, uPoints; uniform vec3 uSun; uniform highp sampler2D tLit, tLand; varying vec3 vDir;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      ${STARS_GL}
      const float PERIOD = ${PERIOD.toFixed(1)};
      // Points of light, n cells to a unit of the map: one in a cell, where the
      // draw comes under how much light there is. Round on the screen, however
      // the ground lies: back is the ground's steps to a pixel, turned about.
      float points(vec2 q, float n, mat2 back) {
        vec2 cell = floor(q * n);
        vec3 draw = vec3(starDraw(uvec3(ivec3(cell, int(n)) + 65536))) / 4294967295.0;
        vec2 at = (cell + 0.25 + 0.5 * draw.yz) / n;
        float lit = textureLod(tLit, at / PERIOD, 0.0).r;
        if (draw.x > lit * 2.2) return 0.0;
        vec2 off = back * (q - at);
        return exp(-dot(off, off) * 1.0) * (0.12 + lit * (0.6 + 1.6 * fract(draw.x * 977.0)));
      }
      void main() {
        vec3 d = normalize(vDir);
        // The limb: the planet fills everything below a horizon a little under level.
        float horizon = -0.2 + 0.03 * sin(atan(d.x, -d.z) * 2.0);
        float above = d.y - horizon;
        vec3 sunDir = normalize(uSun);
        float toward = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0);
        vec3 col = vec3(0.002, 0.003, 0.008);
        col += vec3(0.85, 0.9, 1.0) * stars(d, 260.0, 0.9965) * smoothstep(0.0, 0.05, above) * (1.0 - 0.8 * uDawn * toward);
        col += vec3(1.0, 0.85, 0.7) * stars(d, 90.0, 0.9975) * 1.5 * smoothstep(0.0, 0.05, above);
        // A faint band of the galaxy.
        float bandY = (d.y - 0.35 - 0.3 * d.x) * 2.4, band = exp(-bandY * bandY);
        col += vec3(0.04, 0.05, 0.08) * band * (0.5 + n2(d.xz * 9.0 + d.y * 4.0));
        // Where the eye meets the ground: a ball of radius 1 with the eye 0.0206
        // over it, whose limb is as far under level as the horizon is here. In
        // the eye's heights over the ground, from the point under it.
        float down = -0.2 + min(above, -1e-5) * 0.8 / (1.0 + horizon), side = sqrt(max(1.0 - down * down, 0.0));
        float b = 1.0206 * down, reach = -b - sqrt(max(b * b - 0.0416244, 0.0));
        vec2 q = normalize(d.xz + 1e-6) * asin(min(reach * side, 1.0)) * 48.54;
        q = mat2(0.848, 0.53, -0.53, 0.848) * q + vec2(3.1, 6.4);
        vec2 qx = dFdx(q), qy = dFdy(q);
        if (above < 0.0) {
          // The night side: dark sea, land a shade lighter, thin cloud, and the
          // lights on it, fewer as the sun comes up; the rim lit towards the sun.
          vec2 at = q / PERIOD, under = textureGrad(tLand, at, qx / PERIOD, qy / PERIOD).rg;
          float cloud = under.y * uPoints, lit = textureGrad(tLit, at, qx / PERIOD, qy / PERIOD).r;
          // The map holds the root of the light, so that a road is not lost beside a city.
          float power = lit * lit;
          float n = 110.0, wide = max(length(qx), length(qy)) * n, sharp = uPoints * (1.0 - smoothstep(0.18, 0.36, wide)), many = 0.0;
          if (sharp > 0.0) {
            mat2 back = inverse(mat2(qx, qy));
            many = points(q, n, back) + points(q + 3.7 * PERIOD, n * 1.9, back) * (1.0 - smoothstep(0.18, 0.36, wide * 1.9));
          }
          float glow = power * mix(1.0, 0.5, sharp) + many * sharp * 0.75;
          col = mix(vec3(0.0018, 0.0036, 0.009), vec3(0.0115, 0.0112, 0.0118), under.x) + vec3(0.008, 0.0095, 0.0135) * cloud;
          col += mix(vec3(1.25, 0.52, 0.15), vec3(1.5, 1.08, 0.62), clamp(lit * 1.1, 0.0, 1.0)) * glow * 1.25 * (1.0 - 0.75 * cloud) * smoothstep(0.0, -0.09, above) * (1.0 - 0.6 * uDawn);
          float rim = exp(above * 26.0);
          col += mix(vec3(0.02, 0.06, 0.16), vec3(0.9, 0.45, 0.2), toward * toward) * rim * (0.15 + 1.4 * uDawn * toward);
        } else {
          // The air over the limb: thin blue, and towards the sun gold, brighter as it comes up.
          float air = exp(-above * 22.0);
          col += mix(vec3(0.03, 0.08, 0.2), vec3(1.2, 0.6, 0.25), pow(toward, 6.0)) * air * (0.12 + 1.8 * uDawn * pow(toward, 3.0));
          // The sun.
          float sd = max(dot(d, sunDir), 0.0);
          col += vec3(1.6, 1.25, 0.9) * (pow(sd, 2400.0) * 60.0 + pow(sd, 120.0) * 0.6 + pow(sd, 10.0) * 0.12) * smoothstep(-0.01, 0.02, above) * uDawn;
        }
        col += vec3(1.4, 1.0, 0.7) * uFlash;
        gl_FragColor = vec4(col * (1.0 - uInside), 1.0);
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  return {
    sky, u,
    frame() { const size = FRAME.gSize.value; u.uPoints.value = 1 / (size.x * size.y) < SMALL ? 0 : 1; },
  };
}
