// fire.js — the fire coming up the flagship's spine on stage 4's way out
// (sim.fire; the rules are in escape.js): a wall of rolling flame across the
// tube where its front is, a second further back so that it has depth, the
// light it throws forward on everything ahead of it, and embers blown past
// the mech as it closes. In the relay hall it comes across the drum from the
// gate's side, as wide as the drum is there. The place's own light turns
// orange as it nears (space.js, which asks fireBehind()).

import * as THREE from 'three';

const NOISE = `
  float frHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float frNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(frHash(i), frHash(i + vec2(1, 0)), f.x), mix(frHash(i + vec2(0, 1)), frHash(i + vec2(1, 1)), f.x), f.y); }
  float frFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * frNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

// tools: { placeAt, spot } from the renderer.
export function createFire(scene, stage, { placeAt, spot }) {
  const A = stage.arena;
  const sheetMat = (seed) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uSize: { value: new THREE.Vector2(20, 18) }, uSeed: { value: seed } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uGain, uSeed; uniform vec2 uSize; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vec2(vUv.x * uSize.x, vUv.y * uSize.y) / 7.0;
        float n = frFbm(p * vec2(1.0, 0.7) + vec2(uSeed, -uTime * 1.6)) * 0.65 + frFbm(p * 2.3 + vec2(-uTime * 0.4, -uTime * 2.4) + uSeed) * 0.35;
        float body = smoothstep(0.28, 0.75, n) * (0.55 + 0.45 * (1.0 - vUv.y));
        float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        vec3 col = mix(vec3(1.6, 0.32, 0.05), vec3(3.2, 1.6, 0.45), smoothstep(0.55, 0.9, n));
        gl_FragColor = vec4(col * body * edge * uGain, 1.0);
      }`,
  });
  const sheets = [0, 3.7, 9.1].map((seed) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheetMat(seed));
    m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 5; m.visible = false;
    scene.add(m);
    return m;
  });
  const light = new THREE.PointLight(0xff7a2a, 0, 160, 1.3);
  scene.add(light);
  const V = new THREE.Vector3(), VEL = new THREE.Vector3(), SC = new THREE.Vector3();
  const EMBER = new THREE.Color(2.6, 0.9, 0.22), FLAME = new THREE.Color(1.8, 0.5, 0.1);

  // How wide and how tall the fire is at s: across the drum's chord in the
  // hall, the tube's walls elsewhere. [x, y0, y1, half-width]
  const OUT = [0, 0, 0, 0];
  function across(s, out = OUT) {
    if (s > A.entryS && s < A.exitS) {
      const ds = s - A.cs, half = Math.sqrt(Math.max(0, A.radius * A.radius - ds * ds));
      out[0] = A.cx; out[1] = A.floorY; out[2] = A.topY; out[3] = Math.max(half, stage.tubeHW(A.entryS) + 2);
    } else {
      const hh = stage.tubeHH(s) + 1.5;
      out[0] = 0; out[1] = -hh; out[2] = hh + 4; out[3] = stage.tubeHW(s) + 2;
    }
    return out;
  }

  // Once a picture: where the front is, and what it lights.
  function frame(sim, dt, clock, fx) {
    const f = sim.fire, p = sim.player;
    const shown = !!f && sim.state !== 'clear' && p.s < (stage.out ? stage.out.mouth : Infinity) + 30 && f.s > p.s - 600;
    for (const m of sheets) m.visible = shown;
    light.intensity = 0;
    if (!shown) return;
    sheets.forEach((m, i) => {
      const s = f.s - i * 7, [x, y0, y1, hw] = across(s);
      placeAt(s, x, (y0 + y1) / 2, m.matrix).scale(SC.set(hw * 2, y1 - y0, 1));
      m.matrixWorldNeedsUpdate = true;
      const u = m.material.uniforms;
      u.uTime.value = clock + i * 1.3; u.uSize.value.set(hw * 2, y1 - y0); u.uGain.value = i ? 0.55 : 1;
    });
    // Its light, thrown forward of it, as strong as it is near.
    const behind = p.s - f.s, near = Math.max(0, 1 - behind / 260);
    spot(f.s + 6, p.x * 0.5, p.y * 0.5, light.position);
    light.intensity = 900 * near * (0.85 + 0.15 * Math.sin(clock * 23) * Math.sin(clock * 9));
    // Embers blown past the mech, and flames licking out ahead of the front.
    if (dt > 0 && behind < 160) {
      const [, y0, y1, hw] = across(f.s);
      for (let i = 0; i < 3; i++) {
        if (Math.random() > dt * 60 * (1 - behind / 160)) continue;
        spot(f.s + Math.random() * 4, (Math.random() * 2 - 1) * hw, y0 + Math.random() * (y1 - y0), V);
        placeAt(f.s, 0, 0, M4); VEL.setFromMatrixColumn(M4, 2).multiplyScalar(-(60 + 80 * Math.random()));
        if (Math.random() < 0.5) fx.spawn({ p: V, v: VEL, size: 0.09, color: EMBER, life: 0.9, kind: fx.STREAK, stretch: 0.03 });
        else fx.spawn({ p: V, v: VEL.multiplyScalar(0.25), size: 2.2 + Math.random() * 2.5, grow: 0.8, color: FLAME, gain: 0.5, life: 0.5, fade: 1.4 });
      }
    }
  }
  const M4 = new THREE.Matrix4();
  return { frame };
}
