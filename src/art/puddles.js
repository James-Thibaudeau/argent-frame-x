// The rain on the wet ground of stage 3 (city.js, plaza.js): the rings its drops
// spread in what stands there, the splashes they throw up, and the colours that
// the signs hung out over the pavement lay on the road.
//
// The rings are in the ground's shader (RINGS). The splashes are little crowns
// of drops, set down one by one round about the mech and gone in a fifth of a
// second. A sign's streak is worked out for each point of the road (HUNG): the
// glance off it, in plan, crosses the strip the signs hang in, a table says
// which sign it meets there, and how far the water would have to lean to show
// it says how strongly it does. That is what draws a light on a wet road out
// into a streak.

import * as THREE from 'three';
import { FINE } from './rooms.js';

// ctRings(p, t, foot): how far the water leans at p, for the rings on it. p is in
// metres, and foot is how much of it a pixel covers: past what the rings are
// wide they are left out. Wants pzHash and uFine (0 for the low tier: one set).
export const RINGS = `
  vec2 ctDrop(vec2 p, float t) {
    vec2 cell = floor(p), f = fract(p) - 0.5;
    float h = pzHash(cell), beat = t * (0.8 + 0.5 * h) + h * 7.0, age = fract(beat), n = floor(beat);
    vec2 d = f - 0.5 * vec2(pzHash(cell + 3.0 + n) - 0.5, pzHash(cell + 9.0 - n) - 0.5);
    float r = length(d), w = r - age * 0.4;
    return d / max(r, 0.01) * sin(w * 55.0) * exp(-w * w * 260.0) * (1.0 - age);
  }
  vec2 ctRings(vec2 p, float t, float foot) {
    float close = 1.0 - smoothstep(0.02, 0.055, foot);
    if (close <= 0.0) return vec2(0.0);
    vec2 lean = ctDrop(p * 0.9, t);
    if (uFine > 0.5) lean += ctDrop(p.yx * 1.3 + 4.0, t * 1.1).yx + 0.7 * ctDrop(p * 1.9 + 11.0, t * 1.25);
    return lean * close;
  }`;

// The strip the signs hang in, in from the front, and how far apart the rows of
// a sign's lamps are and how much of that is lamp: as city.js hangs them.
const IN = [0.6, 3], ROW = 2.6, LAMP = 1.9, STEP = 4;

// The signs as a table: for each side of the street, every STEP metres, the next
// one there. signs: { s, side, y0, y1, col }, heights over the road.
export function signTable(signs, from, to) {
  const wide = Math.max(1, Math.ceil((to - from) / STEP)), data = new Float32Array(wide * 4 * 4);
  for (const side of [-1, 1]) {
    const row = side > 0 ? 2 : 0, mine = signs.filter((q) => q.side === side).sort((a, b) => a.s - b.s);
    let k = 0;
    for (let i = 0; i < wide; i++) {
      while (k < mine.length && mine[k].s < from + i * STEP) k++;
      const q = mine[k];
      if (!q) continue;
      data.set([q.s, q.y0, q.y1, 1], (row * wide + i) * 4);
      data.set([...q.col, 1], ((row + 1) * wide + i) * 4);
    }
  }
  const t = new THREE.DataTexture(data, wide, 4, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return { uSigns: { value: t }, uSignsAt: { value: new THREE.Vector2(from, wide) } };
}

// ctHung(at, wide, eye, lean, wet, on): the signs' light in the road at `at`
// (across, along), wide to the fronts. eye: across, up, along. lean: how the
// water leans there; wet: 1 where it stands. on: the side it came from, and
// where along the street, for asking whether that sign is lit.
export const HUNG = `
  uniform sampler2D uSigns; uniform vec2 uSignsAt;
  vec3 ctHung(vec2 at, float wide, vec3 eye, vec2 lean, float wet, out vec2 on) {
    vec2 d = at - eye.xz; float far = max(length(d), 0.5);
    d = normalize(d / far + lean * 1.6);
    float side = d.x < 0.0 ? -1.0 : 1.0; on = vec2(at.y, side);
    float x = side * at.x, dx = max(abs(d.x), 0.004);
    float t0 = max((wide - ${(IN[1] + 0.4).toFixed(1)} - x) / dx, 0.0), t1 = (wide - x) / dx;
    if (t1 <= 0.0) return vec3(0.0);
    float first = at.y + min(d.y * t0, d.y * t1) - 2.0;
    int i = int(clamp(floor((first - uSignsAt.x) / ${STEP.toFixed(1)}), 0.0, uSignsAt.y - 1.0)), row = side > 0.0 ? 2 : 0;
    vec4 sign_ = texelFetch(uSigns, ivec2(i, row), 0);
    if (sign_.w < 0.5) return vec3(0.0);
    float along = (sign_.x - at.y) / (abs(d.y) < 0.004 ? 0.004 : d.y);
    if (along < 0.2 || along > 260.0) return vec3(0.0);
    on.x = sign_.x;
    // Across: in the strip, its edges as soft as the ground there is rough.
    float in_ = wide - (x + dx * along), soft = 0.04 + along * mix(0.035, 0.012, wet) + far * 0.002;
    float a = smoothstep(${IN[0].toFixed(1)} - soft, ${IN[0].toFixed(1)} + soft, in_) * (1.0 - smoothstep(${IN[1].toFixed(1)} - soft, ${IN[1].toFixed(1)} + soft, in_));
    // Up: how far the water has to lean from level to show the nearest of it.
    float up = atan(eye.y / far) - dot(lean, d) * 2.0, lo = atan(sign_.y / along), hi = atan(sign_.z / along);
    float off = (clamp(up, lo, hi) - up) * 0.5, rough = mix(0.12, 0.075, wet);
    a *= exp(-off * off / (rough * rough)) * min(1.0, (hi - lo) / (rough * 1.6));
    // In standing water its lamps show one by one, where the glance is straight on it.
    float high = (tan(clamp(up, 0.0, 1.5)) * along - sign_.y) / ${ROW.toFixed(1)}, blur_ = soft * 0.5 + 0.03;
    float lamps = high < 0.0 || along * tan(up) > sign_.z ? ${(LAMP / ROW).toFixed(2)} : smoothstep(0.0, blur_, fract(high)) * (1.0 - smoothstep(${(LAMP / ROW).toFixed(2)} - blur_, ${(LAMP / ROW).toFixed(2)}, fract(high)));
    a *= mix(${(LAMP / ROW).toFixed(2)}, lamps, wet * clamp(1.4 - blur_ * 3.0, 0.0, 1.0));
    // It hangs edge on to the street's sides, and shows nothing of itself to them.
    return texelFetch(uSigns, ivec2(i, row + 1), 0).rgb * a * smoothstep(0.02, 0.3, abs(d.y));
  }`;

// The splashes. put(V): a place on the ground about the mech, or false for none.
const LIFE = 0.2, MOST = 260;
export function makeSplashes(put, rnd) {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), born = new Float32Array(MOST), V = new THREE.Vector3();
  at.setUsage(THREE.DynamicDrawUsage);
  quad.setAttribute('iAt', at);
  for (let i = 0; i < MOST; i++) born[i] = -rnd() * LIFE;
  const uniforms = { uLit: { value: 1 }, uAges: { value: 0 } };
  const age = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  age.setUsage(THREE.DynamicDrawUsage);
  quad.setAttribute('iAge', age);
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iAt; attribute vec2 iAge; varying vec2 vAt; varying vec2 vAge; varying float vDim;
      void main() {
        vec4 c = modelViewMatrix * vec4(iAt.xyz, 1.0);
        vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        float far = length(c.xyz), size = iAt.w * step(iAge.x, 1.0);
        vAt = position.xy; vAge = iAge; vDim = smoothstep(1.5, 5.0, far) * smoothstep(44.0, 22.0, far);
        c.xyz += (vec3(1.0, 0.0, 0.0) * position.x + up * position.y) * size;
        gl_Position = projectionMatrix * c;
      }`,
    // A crown of five short streaks thrown up and out. Never under a pixel wide:
    // what is thinner than that is fainter for it, and does not break into dots.
    fragmentShader: `uniform float uLit; varying vec2 vAt; varying vec2 vAge; varying float vDim;
      void main() {
        float a = vAge.x, px = max(fwidth(vAt.x), 0.001), wide = max(0.035, px * 0.8), got = 0.0;
        for (int i = 0; i < 5; i++) {
          float k = float(i) - 2.0, h = fract(sin(k * 12.9 + vAge.y * 78.2) * 43758.5);
          vec2 d = normalize(vec2(k * 0.42 + (h - 0.5) * 0.3, 1.0)), p = vAt - vec2(k * 0.09, 0.0);
          float high = (0.35 + 0.5 * h) * sqrt(a), low = high * (0.25 + 0.7 * a), l = clamp(dot(p, d), low, high);
          got = max(got, 1.0 - smoothstep(wide * 0.4, wide * 1.3, length(p - d * l)));
        }
        gl_FragColor = vec4(vec3(0.15, 0.175, 0.215) * (0.5 + 0.8 * vAge.y) * got * min(1.0, 0.07 / wide) * (1.0 - a) * vDim * uLit, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  let clock = 0;
  // Once a picture. lit: how much light there is about.
  mesh.fall = (dt, lit) => {
    clock += dt;
    const n = FINE.value > 0.5 ? MOST : MOST / 2;
    quad.instanceCount = n; uniforms.uLit.value = 0.15 + 0.85 * lit;
    for (let i = 0; i < n; i++) {
      let a = (clock - born[i]) / LIFE;
      if (a >= 1) {
        // One long gone began at some time in this picture, not all at once.
        born[i] = clock - (a > 2 ? rnd() * LIFE : (a - 1) * LIFE); a = (clock - born[i]) / LIFE;
        const there = put(V);
        at.setXYZW(i, V.x, V.y, V.z, there ? 0.2 + 0.2 * rnd() : 0); age.setY(i, rnd());
      }
      age.setX(i, a);
    }
    at.needsUpdate = age.needsUpdate = true;
  };
  return mesh;
}
