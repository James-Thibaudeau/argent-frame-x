// drift.js — what is in the air of each place, and streams past the mech: dust,
// leaves, spray, rain, sand, embers, cloud or snow. It is what speed is seen
// by. Each is one soft card, drawn out along the way it goes by for as long as
// a shutter would be open, so it is a speck at a stand and a streak in a boost.
//
// Shots, marks and the reticle are read first: what drifts is fainter in the
// middle of the picture, never comes between the camera and the mech there, and
// is thin and pale beside a shot. One too thin to fill a pixel is drawn a pixel
// wide and fainter instead, so that it does not crawl.
//
// Drawing only, in one call, the same on every tier: it is a few hundred cards.

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

const COUNT = 340;
const AHEAD = 300, BEHIND = 26;       // along the path, from the mech
const ROUND = 110, OVER = 55;         // about it, where it flies free

// wide: half its width. long: its length at a stand. secs: how long the shutter
// is open at 1.0x. seen: how strong. hides: how much of what is behind it, 0
// for light and 1 for matter. soft: its edge, 1 all of it. many: how much of
// the count. fall, sway: how it moves by itself, m/s. turns: it tumbles. low:
// there is more of it lower down. tints: one of these each.
export const KINDS = {
  motes:  { wide: 0.05,  long: 0.08, secs: 0.026, seen: 0.42, hides: 0.2, soft: 1,   many: 0.8, fall: 0,   sway: 0.3, tints: [[0.5, 0.68, 0.85], [0.75, 0.8, 0.86], [0.4, 0.58, 0.9]] },
  dust:   { wide: 0.09,  long: 0.12, secs: 0.024, seen: 0.34, hides: 0.8, soft: 1,   many: 0.9, fall: 0.3, sway: 0.5, tints: [[0.42, 0.4, 0.38], [0.3, 0.29, 0.3]] },
  leaves: { wide: 0.12,  long: 0.2,  secs: 0.01,  seen: 0.95, hides: 1,   soft: 0.4, many: 0.7, fall: 1.4, sway: 3,   turns: true, tints: [[0.07, 0.17, 0.02], [0.12, 0.2, 0.03], [0.2, 0.2, 0.04], [0.3, 0.19, 0.05]] },
  spray:  { wide: 0.12,  long: 0.1,  secs: 0.016, seen: 0.42, hides: 0.8, soft: 1,   many: 1,   fall: 2.5, sway: 0.8, low: true, tints: [[0.95, 0.82, 0.76], [0.74, 0.7, 0.74]] },
  rain:   { wide: 0.024, long: 0.5,  secs: 0.022, seen: 0.5,  hides: 0.3, soft: 1,   many: 1,   fall: 22,  sway: 0,   tints: [[0.34, 0.41, 0.52], [0.42, 0.44, 0.5]] },
  sand:   { wide: 0.17,  long: 0.4,  secs: 0.026, seen: 0.32, hides: 0.9, soft: 1,   many: 1,   fall: 0.2, sway: 1.5, low: true, tints: [[0.86, 0.58, 0.35], [0.66, 0.42, 0.24]] },
  embers: { wide: 0.06,  long: 0.06, secs: 0.016, seen: 0.8,  hides: 0.1, soft: 1,   many: 0.8, fall: -3,  sway: 2,   tints: [[2.2, 0.8, 0.2], [1.5, 0.42, 0.1]] },
  cloud:  { wide: 2.6,   long: 6,    secs: 0.09,  seen: 0.09, hides: 1,   soft: 1,   many: 0.6, fall: 0,   sway: 0,   tints: [[0.5, 0.46, 0.5], [0.3, 0.28, 0.33]] },
  snow:   { wide: 0.07,  long: 0.02, secs: 0.016, seen: 0.65, hides: 0.8, soft: 1,   many: 1,   fall: 2.4, sway: 1.4, tints: [[0.8, 0.86, 0.95], [0.66, 0.72, 0.84]] },
};

// Which of them a place has: by the section's look (src/stage.js), or, where
// that is not here, by the stage's or the arena's.
export const DRIFTS = {
  station: 'motes', drum: 'motes',
  coast: 'leaves', beach: 'spray', sea: 'spray', deck: 'spray',
  city: 'rain', plaza: 'rain', underpass: 'dust',
  space: 'motes', hall: 'motes',
  desert: 'sand', storm: 'sand',
  starfall: 'motes', burn: 'embers', cloud: 'cloud', rockfall: 'dust', dish: 'snow', rock: 'dust', seam: 'dust', core: 'motes',
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// What drifts at s on a stage's path.
export const driftAt = (stage, s) => DRIFTS[stage.sections[stage.sectionIndex(s)].look] || DRIFTS[stage.look] || 'motes';

// spot(s, x, y, out): a place on the path, in the world.
export function createDrift(scene, spot) {
  const geo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
  geo.index = plane.index; geo.setAttribute('position', plane.attributes.position);
  const slot = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * size), size);
    a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a);
    return a;
  };
  // Its two ends, with half its width and how strong it is; its colour and how
  // much it hides; how soft its edge is.
  const aFrom = slot('aFrom', 4), aTo = slot('aTo', 4), aTint = slot('aTint', 4), aSoft = slot('aSoft', 1);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { gSize: FRAME.gSize },
    vertexShader: `
      uniform vec4 gSize;
      attribute vec4 aFrom, aTo, aTint; attribute float aSoft;
      varying vec2 vAt; varying vec4 vTint; varying float vSoft;
      const float NEAR = 0.5;
      void main() {
        vec3 a = (viewMatrix * vec4(aFrom.xyz, 1.0)).xyz, b = (viewMatrix * vec4(aTo.xyz, 1.0)).xyz;
        gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vAt = position.xy; vTint = vec4(0.0); vSoft = aSoft;
        if (max(-a.z, -b.z) <= NEAR || aTo.w <= 0.0) return;
        // Only as much of it as is before the camera.
        if (-a.z < NEAR) a = mix(b, a, (-b.z - NEAR) / (a.z - b.z));
        else if (-b.z < NEAR) b = mix(a, b, (-a.z - NEAR) / (b.z - a.z));
        vec2 way = b.xy / -b.z - a.xy / -a.z; float len = length(way);
        way = len > 0.0001 ? way / len : vec2(0.0, 1.0);
        vec3 p = position.x > 0.0 ? b : a;
        float z = -p.z, wide = max(aFrom.w, 1.8 * z * gSize.y / projectionMatrix[1][1]);
        p.xy += (way * position.x + vec2(-way.y, way.x) * position.y) * wide;
        gl_Position = projectionMatrix * vec4(p, 1.0);
        float off = length(p.xy / z * vec2(projectionMatrix[0][0], projectionMatrix[1][1]));
        float mid = 1.0 - smoothstep(0.25, 0.75, off);
        float seen = aTo.w * aFrom.w / wide * smoothstep(2.0, 10.0, z) * (1.0 - smoothstep(${(AHEAD * 0.45).toFixed(1)}, ${(AHEAD * 0.95).toFixed(1)}, z));
        seen *= mix(1.0, 0.6 * smoothstep(11.0, 22.0, z), mid);
        vTint = vec4(aTint.rgb, aTint.a) * seen;
      }`,
    // A leaf has the outline of a lens and an edge; all else is a smudge with none.
    fragmentShader: `varying vec2 vAt; varying vec4 vTint; varying float vSoft;
      void main() {
        float leaf = smoothstep(0.0, vSoft, 1.0 - abs(vAt.y) / max(1.0 - vAt.x * vAt.x, 0.001)), one = max(1.0 - dot(vAt, vAt), 0.0);
        gl_FragColor = vTint * (vSoft < 1.0 ? leaf : one * one);
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 3;
  scene.add(mesh);

  let seed = 5;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const some = () => rand() * 2 - 1;
  const bits = Array.from({ length: COUNT }, (_, i) => ({ s: -1e9, x: 0, y: 0, k: KINDS.motes, tint: KINDS.motes.tints[0], u: (i * 0.618034) % 1, a: rand() * 6.28 }));
  const be = (d, kind) => { d.k = KINDS[kind]; d.tint = d.k.tints[Math.floor(rand() * d.k.tints.length)]; };
  const height = (k) => (k.low ? rand() ** 1.7 : rand()) * 2 - 1;
  const P = new THREE.Vector3();

  // o: { dt, on, at: { s, x, y } of the mech, vel: { s, x, y } of the mech,
  //      mult (the throttle), stage, and where it is not on its way:
  //      free: { y0, y1 (between these heights), kind, flow (m/s that the air
  //      goes by at) } }
  function frame(o) {
    mesh.visible = o.on;
    if (!o.on) return;
    const { dt, at, vel, stage, free } = o, fast = free ? 1.6 : o.mult;
    for (let i = 0; i < COUNT; i++) {
      const d = bits[i], k0 = d.k, flow = free ? free.flow * (0.8 + 0.4 * d.u) : 0;
      d.a += dt * (1.5 + 5 * d.u);
      const vx = Math.sin(d.a * 0.6) * k0.sway, vy = -k0.fall * (0.75 + 0.5 * d.u);
      d.s -= flow * dt; d.x += vx * dt; d.y += vy * dt;
      if (free) {
        if (Math.abs(d.s - at.s) > ROUND || Math.abs(d.x - at.x) > ROUND || Math.abs(d.y - at.y) > OVER || d.y < free.y0 || d.y > free.y1) {
          const gone = d.s < at.s - ROUND && d.s > at.s - ROUND * 2;
          d.s = gone && flow ? at.s + ROUND * (0.8 + 0.2 * rand()) : at.s + some() * ROUND;
          d.x = at.x + some() * ROUND;
          d.y = clamp(at.y + height(k0) * OVER, free.y0, free.y1);
          be(d, free.kind);
        }
      } else {
        const hh = stage.tubeHH(d.s) + 2;
        if (d.s < at.s - BEHIND || d.s > at.s + AHEAD + 40) {
          const gone = d.s < at.s - BEHIND && d.s > at.s - BEHIND - 60;
          d.s = gone ? d.s + AHEAD + BEHIND : at.s - BEHIND + rand() * (AHEAD + BEHIND);
          be(d, driftAt(stage, d.s));
          d.x = some() * (stage.tubeHW(d.s) + 4); d.y = height(d.k) * (stage.tubeHH(d.s) + 2);
        } else if (d.y < -hh) d.y += hh * 2;
        else if (d.y > hh) d.y -= hh * 2;
      }
      const k = d.k, open = k.secs * (0.4 + 0.6 * fast) * (0.75 + 0.5 * d.u);
      // Where it was, as the camera sees it, when the shutter opened. On the
      // path the camera goes only part of the way to the side with the mech.
      const part = free ? 1 : 0.6, es = (vel.s + flow) * open, ex = (vel.x * part - vx) * open, ey = (vel.y * part - vy) * open;
      const l = Math.hypot(es, ex, ey), more = l > 0.001 ? (l + k.long) / l : 0;
      spot(d.s, d.x, d.y, P); aFrom.setXYZW(i, P.x, P.y, P.z, k.wide * (k.turns ? 0.3 + 0.7 * Math.abs(Math.sin(d.a * 2)) : 0.7 + 0.6 * d.u));
      if (more) spot(d.s + es * more, d.x + ex * more, d.y + ey * more, P); else P.y += k.long;
      aTo.setXYZW(i, P.x, P.y, P.z, (d.u * 7.3) % 1 < k.many ? k.seen : 0);
      aTint.setXYZW(i, d.tint[0], d.tint[1], d.tint[2], k.hides); aSoft.setX(i, k.soft);
    }
    for (const a of [aFrom, aTo, aTint, aSoft]) a.needsUpdate = true;
  }

  return { frame };
}
