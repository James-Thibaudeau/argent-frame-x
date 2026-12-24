// edges.js — a line of light along the edges of a box, made of real strips and
// not of the graphics card's own lines. Those are one pixel wide whatever the
// distance and are drawn in whole pixels, in stairs that the anti-aliasing over
// time (post.js) does not smooth but turns into saw teeth; and lying exactly on
// the box's own edge they are half hidden by it. A strip here wraps the corner,
// standing a little out of both faces, and is widened far off so that it is
// never thinner than a couple of pixels: it stays one clean line.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

const HALF = 0.09;            // half a strip's width, close up
const LEAST = 2.4;            // the fewest pixels across: under two, it goes ragged where what is behind it moves
const AXES = [1, 2, 4];       // a box's corners are numbered i + 2j + 4k (Mass.box in world.js)

export class Edges {
  constructor() { this.pos = []; this.out = []; this.col = []; this.ix = []; }
  // c: a box's eight corners, in world space (or its mesh's own). wide: how many
  // times the usual width, near and far. front: only the four edges round the
  // end met first.
  box(c, col, { wide = 1, front = false } = {}) {
    const unit = AXES.map((k) => { const d = [0, 1, 2].map((i) => c[k][i] - c[0][i]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); });
    AXES.forEach((k, e) => {
      const f = (e + 1) % 3, g = (e + 2) % 3;
      if (front && e === 0) return;
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        if (front && (f === 0 ? i : j) > 0) continue;
        const a = (i > 0 ? AXES[f] : 0) + (j > 0 ? AXES[g] : 0), at = this.pos.length / 3;
        for (const end of [-1, 1]) for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
          this.pos.push(...c[end < 0 ? a : a + k]);
          for (let n = 0; n < 3; n++) this.out.push(wide * (unit[f][n] * i * p + unit[g][n] * j * q + unit[e][n] * end));
          this.col.push(col[0], col[1], col[2]);
        }
        for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; this.ix.push(at + n, at + m, at + 4 + m, at + n, at + 4 + m, at + 4 + n); }
      }
    });
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(this.out, 3));
    g.setIndex(this.ix);
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    return m;
  }
}

export function edgeMaterial() {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDot = FRAME.gSize;
    sh.vertexShader = 'attribute vec3 aOut; uniform highp vec4 uDot;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += aOut * max(${HALF.toFixed(2)}, ${LEAST.toFixed(1)} * uDot.y / projectionMatrix[1][1] * -(modelViewMatrix * vec4(position, 1.0)).z);`);
  };
  mat.customProgramCacheKey = () => 'edges';
  return mat;
}
