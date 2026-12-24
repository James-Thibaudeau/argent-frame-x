// What hangs in the wind in stage 3 (city.js, plaza.js): cloth and cables.
//
// Cloth is a sheet held along its top edge: a banner, the edge of an awning,
// washing on a line. A cable is a strip that turns to face the eye, held at both
// ends and sagging between them, never drawn thinner than a pixel and a bit, for
// under that it goes to dots. Both are heaps to put things in, and one mesh in
// the end. They are moved in their shaders, which tell the solid pass how far
// (gSway, gbuffer.js), or they would be smeared.
//
// Both want these uniforms: uTime, and uStep, how much of it has gone by since
// the last picture (0 while nothing moves).

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';
import { FINE } from './rooms.js';
import { canvas, seeded } from './plaza.js';

const UP = [0, 1, 0];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((k) => k / l); };

// --- Cloth ----------------------------------------------------------------------
// What is on it, side by side in one picture: the enemy's banner, plain cloth
// with a hem and creases, and stripes. Each is [u0, u1, v0, v1].
export const ENEMY = [0.004, 0.496, 0.002, 0.998], PLAIN = [0.504, 0.996, 0.504, 0.996], STRIPES = [0.504, 0.996, 0.004, 0.496];
let painted = null;
function paintCloth() {
  if (painted) return painted;
  const W = 512, H = 1024, g = canvas(W, H), half = W / 2, rnd = seeded(733);
  // The banner: a bar down it, broken by two blades that point the way down.
  g.fillStyle = '#4c1212'; g.fillRect(0, 0, half, H);
  g.fillStyle = '#2c0a0b'; g.fillRect(0, 0, 14, H); g.fillRect(half - 14, 0, 14, H);
  g.fillStyle = '#b9a793';
  g.fillRect(18, 0, 3, H); g.fillRect(half - 21, 0, 3, H);
  const m = half / 2, blade = (y, w, h, t) => { g.beginPath(); g.moveTo(m - w, y); g.lineTo(m, y + h); g.lineTo(m + w, y); g.lineTo(m + w, y + t); g.lineTo(m, y + h + t); g.lineTo(m - w, y + t); g.fill(); };
  g.fillRect(m - 9, 190, 18, 210); g.fillRect(m - 9, 640, 18, 150);
  blade(400, 74, 74, 40); blade(476, 74, 74, 40);
  g.beginPath(); g.moveTo(m, 590); g.lineTo(m + 26, 622); g.lineTo(m, 654); g.lineTo(m - 26, 622); g.fill();
  g.fillRect(m - 70, 170, 140, 9); g.fillRect(m - 44, 800, 88, 9);
  // Plain, and striped across: the colour is what it is laid with.
  g.fillStyle = '#d8d8d8'; g.fillRect(half, 0, half, H / 2);
  g.fillStyle = '#dcdcdc'; g.fillRect(half, H / 2, half, H / 2);
  g.fillStyle = '#5a5a5a'; for (let i = 0; i < 8; i++) g.fillRect(half + i * 32, H / 2, 16, H / 2);
  g.fillStyle = 'rgba(40,40,46,0.5)'; for (const y of [0, H / 2]) { g.fillRect(half, y + H / 2 - 20, half, 3); g.fillRect(half, y + 14, half, 3); }
  // Where it has been folded, and what the rain has done to it.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H, w = 3 + rnd() * 16, h = 60 + rnd() * 260;
    g.fillStyle = rnd() < 0.6 ? `rgba(0,0,0,${0.03 + rnd() * 0.05})` : `rgba(255,255,255,${0.015 + rnd() * 0.02})`; g.fillRect(x, y, w, h);
  }
  const t = new THREE.CanvasTexture(g.canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return painted = t;
}

export class Cloth {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.at = []; this.ix = []; }
  // A sheet from p to q along its top (they are level) and `long` down. loose:
  // how freely it blows; part: what is painted on it; tail: how far its lower
  // edge is cut up in the middle; bias: how far its foot is held out from what
  // is behind it, on the side it faces (to the right of the way from p to q).
  hang(p, q, long, { col = [1, 1, 1], part = PLAIN, loose = 1, tail = 0, bias = 0, own = 0 } = {}) {
    const way = q.map((v, i) => v - p[i]), wide = Math.hypot(...way), n = unit(cross(way, UP));
    const nu = Math.max(2, Math.min(14, Math.round(wide / 0.45))), nv = Math.max(2, Math.min(24, Math.round(long / 0.55))), from = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, down = j / nv * (long - tail * (1 - Math.abs(2 * u - 1)));
      this.pos.push(p[0] + way[0] * u, p[1] + way[1] * u - down, p[2] + way[2] * u); this.nor.push(...n);
      this.uv.push(part[0] + (part[1] - part[0]) * u, part[3] - (part[3] - part[2]) * down / long);
      this.col.push(...col); this.at.push((u - 0.5) * wide, down, long, own, loose, bias);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = from + j * (nu + 1) + i, b = a + nu + 1; this.ix.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  get empty() { return !this.ix.length; }
  mesh(material) {
    const g = new THREE.BufferGeometry(), at = new THREE.InterleavedBuffer(new Float32Array(this.at), 6);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aHung', new THREE.InterleavedBufferAttribute(at, 4, 0)); g.setAttribute('aLoose', new THREE.InterleavedBufferAttribute(at, 2, 4));
    g.setIndex(this.ix);
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

export function clothMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ map: paintCloth(), vertexColors: true, roughness: 0.74, metalness: 0, side: THREE.DoubleSide });
  mat.userData.finish = false; mat.userData.flat = true;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uFine: FINE });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aHung; attribute vec2 aLoose; uniform float uTime, uStep, uFine;
      // How far out from where it hangs a point is: across and down, in metres.
      // It swings from its top, waves run down it, and the wind comes and goes.
      float ctBlow(vec2 p, float t) {
        float big = min(aHung.z, 9.0), k = p.y / aHung.z, own = aHung.w * 6.2832, beat = 5.5 / sqrt(big + 2.0);
        float gust = 0.62 + 0.38 * sin(t * 0.41 + own) * sin(t * 0.27 + own * 1.7 + 1.0);
        float d = k * k * big * 0.05 * (sin(t * beat * 0.5 + own) + 0.7 * gust);
        d += k * gust * big * (0.034 * sin(t * beat - p.y * 7.5 / (big + 1.0) + p.x * 0.55 + own) + 0.026 * sin(t * beat * 0.83 + p.x * 1.9 - p.y * 0.35 + own * 2.0));
        d += (0.25 + 0.75 * k) * 0.02 * sqrt(big) * sin(p.x * 5.2 + own * 3.0 + 0.8 * sin(t * 0.5 + p.y * 0.4));      // the folds it hangs in
        if (uFine > 0.5) d += k * gust * big * 0.008 * sin(t * beat * 1.9 - p.y * 3.1 + p.x * 2.7 + own * 5.0);
        return d * aLoose.x + aLoose.y * k * (0.8 + 0.2 * gust);
      }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float ctOut = ctBlow(aHung.xy, uTime);
        vec2 ctDip = vec2(ctBlow(aHung.xy + vec2(0.06, 0.0), uTime), ctBlow(aHung.xy + vec2(0.0, 0.06), uTime)) - ctOut;
        objectNormal = normalize(normal - cross(vec3(0.0, 1.0, 0.0), normal) * ctDip.x / 0.06 + vec3(0.0, ctDip.y / 0.06, 0.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += normal * ctOut;
        gSway = mat3(modelMatrix) * normal * (ctOut - ctBlow(aHung.xy, uTime - uStep));`);
  };
  mat.customProgramCacheKey = () => 'cloth';
  return mat;
}

// --- Cables ---------------------------------------------------------------------
const LEAST = 1.3;            // the fewest pixels across

export class Cables {
  constructor() { this.pos = []; this.way = []; this.swing = []; this.ix = []; }
  // From p to q, hanging `sag` lower in the middle; thick across. spare: the low
  // tier does without it.
  string(p, q, sag, { thick = 0.07, spare = false, own = 0, n = 14 } = {}) {
    const flat = unit([q[0] - p[0], 0, q[2] - p[2]]), side = [flat[2], 0, -flat[0]], from = this.pos.length / 3;
    const at = (k) => p.map((v, i) => v + (q[i] - v) * k - (i === 1 ? sag * 4 * k * (1 - k) : 0));
    for (let i = 0; i <= n; i++) {
      const k = i / n, c = at(k), a = at(k - 0.01), b = at(k + 0.01), way = unit(b.map((v, j) => v - a[j])), far = sag * 4 * k * (1 - k);
      for (const e of [-1, 1]) { this.pos.push(...c); this.way.push(...way, e * thick / 2 * (spare ? -1 : 1), spare ? 1 : 0); this.swing.push(side[0] * far, side[2] * far, sag, own); }
    }
    for (let i = 0; i < n; i++) { const a = from + i * 2; this.ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  get empty() { return !this.ix.length; }
  mesh(material) {
    const g = new THREE.BufferGeometry(), way = new THREE.InterleavedBuffer(new Float32Array(this.way), 5);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aWay', new THREE.InterleavedBufferAttribute(way, 4, 0)); g.setAttribute('aSpare', new THREE.InterleavedBufferAttribute(way, 1, 4));
    g.setAttribute('aSwing', new THREE.Float32BufferAttribute(this.swing, 4));
    g.setIndex(this.ix);
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

export function cableMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.42, metalness: 0.1, side: THREE.DoubleSide });
  mat.userData.finish = false; mat.userData.flat = true;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uFine: FINE, uDot: FRAME.gSize });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aWay, aSwing; attribute float aSpare; uniform float uTime, uStep, uFine; uniform highp vec4 uDot;
      // It swings about the line between its ends, as a weight on a string does.
      float ctSwing(float t) {
        float own = aSwing.w * 6.2832, beat = 3.2 / sqrt(aSwing.z + 0.3);
        return 0.13 * sin(t * beat + own) * (0.6 + 0.4 * sin(t * 0.31 + own * 2.0)) + 0.05 * sin(t * beat * 1.7 + own * 3.0);
      }`)
      .replace('#include <beginnormal_vertex>', `
        float ctOut = ctSwing(uTime);
        vec3 ctMid = position + vec3(aSwing.x, 0.0, aSwing.y) * ctOut, ctEye = normalize(cameraPosition - (modelMatrix * vec4(ctMid, 1.0)).xyz) * mat3(modelMatrix);
        vec3 ctSide = normalize(cross(aWay.xyz, ctEye));
        vec3 objectNormal = normalize(ctEye + ctSide * sign(aWay.w) * 1.2);           // round, not flat`)
      .replace('#include <begin_vertex>', `
        float ctWide = max(abs(aWay.w), ${(LEAST).toFixed(2)} * uDot.y / projectionMatrix[1][1] * -(modelViewMatrix * vec4(ctMid, 1.0)).z);
        vec3 transformed = ctMid + ctSide * sign(aWay.w) * ctWide * (uFine < 0.5 ? 1.0 - aSpare : 1.0);
        gSway = mat3(modelMatrix) * vec3(aSwing.x, 0.0, aSwing.y) * (ctOut - ctSwing(uTime - uStep));`);
  };
  mat.customProgramCacheKey = () => 'cables';
  return mat;
}
