// The sea and its shore: the open water, the waves that come in, break and run
// up the beach, and the sand they run up, with its wet strip, its ripples and
// its stones. Used by coast.js, which says where the shore lies and what hour
// it is.
//
// The shore is a straight line in the world that the water's edge wanders
// about. Everything here is worked out from two numbers: how far along that line
// a point is, and how far out it is from the water's edge (less than nothing: up
// the sand). The beach is one sheet from the bank, over the sand and under the
// breaking waves, to where the water is flat, so there is no seam where the two
// meet; beyond it is the open sea, a single flat sheet as far as can be seen.
//
// The waves are one formula of place and time, for the sheet's shape and for its
// colour. Each comes in, breaks, and ends as water that runs up the sand and
// back. Foam rides on them, so the sheet says how far it went (gSway in
// gbuffer.js), and it stays sharp.
import * as THREE from 'three';
import { dice } from './leaves.js';

export const NOISE_GLSL = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 11.0; a *= 0.5; } return s; }`;

// How far out the water's edge lies from the line, so far along it.
const BENDS = [[3.2, 0.021, 1], [1.7, 0.057, 0.4], [0.7, 0.143, 2.1]];
export const waterline = (a) => BENDS.reduce((sum, [far, often, from]) => sum + far * Math.sin(a * often + from), 0);

// Where the water's edge is, for whatever else must know water from sand (a
// burnt mark: marks.js). With no shore, uShore is nothing and it is all sand.
export const EDGE = { uShore: { value: new THREE.Vector4() } };
export const EDGE_GLSL = `
  uniform vec4 uShore;
  // A point in the world: how far along the shore, and how far out from the water's edge.
  vec2 ashore(vec2 p) {
    vec2 d = p - uShore.xy; float a = dot(d, vec2(-uShore.w, uShore.z));
    return vec2(a, dot(d, uShore.zw) - (${BENDS.map(([far, often, from]) => `${far.toFixed(2)} * sin(a * ${often.toFixed(3)} + ${from.toFixed(2)})`).join(' + ')}));
  }`;
// The same here: how far out from the water's edge a point is (less than nothing: on land).
export function offshore(x, z) {
  const { x: x0, y: z0, z: nx, w: nz } = EDGE.uShore.value, dx = x - x0, dz = z - z0;
  return dx * nx + dz * nz - waterline(dz * nx - dx * nz);
}

const FLAT = 46;                                         // how far out the waves begin
const SHORE_GLSL = `
  uniform vec3 uDeep, uShallow, uTop, uHor, uFog, uSun, uSunCol, uFoam; uniform float uTime, uWas, uNear, uFar; uniform vec2 uBeach;
  ${NOISE_GLSL}
  ${EDGE_GLSL}
  const float LONG = 14.0, EVERY = 4.6, CREST = 0.13;
  // How many waves have come by a point: a whole number as each begins. They
  // do not reach the sand all along it at once.
  float waves(vec2 q, float t) { return q.y / LONG + t / EVERY + 0.9 * noise(vec2(q.x * 0.013, 3.7)) + 0.2 * noise(vec2(q.x * 0.06, 9.1)); }
  // How high the water stands: steep before the crest and long behind it. p: how
  // far through the wave this is; big: how big a wave.
  float heave(vec2 q, float t, out float p, out float big) {
    float u = waves(q, t), n = floor(u);
    p = u - n;
    big = (0.6 + 1.2 * noise(vec2(q.x * 0.035, n * 5.3))) * smoothstep(${(FLAT - 5).toFixed(1)}, 17.0, q.y) * smoothstep(-0.5, 8.0, q.y);
    return big * smoothstep(0.0, CREST, p) * (1.0 - smoothstep(CREST, 0.8, p));
  }
  // How far up the sand the last one has run, and how long ago it came (0..1).
  float runs(float a, float t, out float ago) {
    float u = waves(vec2(a, 0.0), t) - CREST, n = floor(u);
    ago = u - n;
    return (2.6 + 4.2 * noise(vec2(a * 0.05, n * 5.3))) * sin(3.14159 * pow(ago, 0.55));
  }`;
const WATER_GLSL = `
  float swell(vec2 p) { return noise(p * 0.11 + uTime * vec2(0.22, 0.09)) + 0.5 * noise(p * 0.29 - uTime * vec2(0.14, 0.3)) + 0.22 * noise(p * 0.83 + uTime * vec2(0.5, -0.36)); }
  // Open water, by the sky it shows and the depth under it. lean: the slope of
  // a wave; thin: how much light comes through it.
  vec3 water(vec3 at, float off, vec3 lean, float thin, vec3 v, float dist) {
    vec2 p = at.xz;
    // Ripples, flattening out with distance so that far water does not sparkle to pieces.
    float e = 0.5, h = swell(p), k = 0.9 / (1.0 + dist * 0.006);
    vec3 n = normalize(vec3((h - swell(p + vec2(e, 0.0))) * k, 1.0, (h - swell(p + vec2(0.0, e))) * k) + lean);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 r = reflect(-v, n);
    r.y = abs(r.y);
    vec3 sky = mix(uHor, uTop, pow(r.y, 0.42));
    vec3 body = mix(uShallow, uDeep, smoothstep(0.0, ${FLAT.toFixed(1)}, off)) * (1.0 + 1.4 * thin);
    vec3 col = mix(body, sky, 0.1 + 0.9 * fres);
    float sd = max(dot(r, uSun), 0.0);
    return col + uSunCol * (pow(sd, 260.0) * 4.0 + pow(sd, 22.0) * 0.24) * smoothstep(-0.12, 0.02, uSun.y);
  }`;

// level: how high the sea is. shore: a point on the line and the way out to sea
// from it. from, to: how far along the line the beach is seen close by. sandAt:
// how high the sand is, so far along and so far up. wake: where the carrier's
// stern is; its wake runs back along +z.
export function buildShore({ scene, level, shore, from, to, sandAt, wake, scatter, rock }) {
  EDGE.uShore.value.set(shore.x, shore.z, shore.nx, shore.nz);
  const uniforms = {
    ...EDGE,
    uTime: { value: 0 }, uWas: { value: 0 }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() },
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
    uNear: { value: 100 }, uFar: { value: 1000 },
    uBeach: { value: new THREE.Vector2(from, to) },
    uWake: { value: new THREE.Vector2(wake.x, wake.z) },
  };
  // --- The open sea: one flat sheet that follows the camera ------------------------
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(13000, 13000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec2 uWake; varying vec3 vW;
      ${SHORE_GLSL} ${WATER_GLSL}
      void main() {
        vec2 p = vW.xz, q = ashore(p);
        bool beach = q.x > uBeach.x && q.x < uBeach.y;
        if (beach && q.y < ${(FLAT - 0.4).toFixed(1)}) discard;                   // the beach has its own
        vec3 toEye = cameraPosition - vW;
        float dist = length(toEye);
        vec3 col = water(vW, q.y, vec3(0.0), 0.0, toEye / dist, dist);
        // Farther along, the surf is only a pale edge.
        float edge = beach ? 0.0 : smoothstep(5.0, 0.0, abs(q.y - 1.0)) * (0.5 + 0.5 * noise(p * 0.3));
        // The wake: a band of foam astern of the carrier, widening as it goes.
        float back = vW.z - uWake.y, across = abs(vW.x - uWake.x);
        float width = 9.0 + back * 0.034;
        float churn = fbm(p * vec2(0.4, 0.055) + vec2(0.0, uTime * 0.7));
        float wake = smoothstep(-6.0, 30.0, back) * smoothstep(1700.0, 150.0, back) * smoothstep(width, width * 0.15, across) * smoothstep(0.28, 0.7, churn);
        float arms = smoothstep(-6.0, 60.0, back) * smoothstep(1300.0, 150.0, back) * smoothstep(2.6, 0.0, abs(across - (20.0 + back * 0.15))) * smoothstep(0.35, 0.7, noise(p * vec2(0.6, 0.045))) * 0.45;
        col = mix(col, uFoam, clamp(edge + wake * 0.62 + arms, 0.0, 1.0));
        col = mix(col, uFog, smoothstep(uNear, uFar, dist));
        gl_FragColor = vec4(col, 1.0);
      }`,
    fog: false,
  }));
  sea.position.y = level;
  sea.frustumCulled = false;
  sea.renderOrder = -5;
  sea.userData.slide = new THREE.Vector3();          // it goes with the eye, and its waves stay (gbuffer.js)
  scene.add(sea);

  // --- The beach: sand, and the waves that break on it ------------------------------
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.userData.finish = false; mat.userData.flat = true;
  mat.customProgramCacheKey = () => 'shore';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 lies; varying vec3 vAt; varying vec2 vLies; varying float vGone;
        ${SHORE_GLSL}`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float through, big, ago;
        if (lies.y > 0.0) {
          // Water: it stands as high as the wave, whose foam goes in with it.
          float high = heave(lies, uTime, through, big), was = heave(lies, uWas, through, big);
          transformed.y += high;
          vGone = (uTime - uWas) * LONG / EVERY * smoothstep(26.0, 15.0, lies.y);
          gSway.y = high - was;
        } else {
          // Sand: only what has run up it moves.
          float now = runs(lies.x, uTime, ago), was = runs(lies.x, uWas, ago);
          vGone = -lies.y < now + 0.6 ? clamp(now - was, -0.5, 0.5) : 0.0;
        }
        gSway.xz = -uShore.zw * vGone;
        vLies = lies; vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt; varying vec2 vLies; varying float vGone;
        ${SHORE_GLSL} ${WATER_GLSL}
        // Foam: threads round holes. much: 0 none, 1 all of it.
        float lace(vec2 q, float much, float blur) {
          q += 1.1 * vec2(noise(q * 0.8 + 3.0), noise(q * 0.8 + 11.0)) + 0.35 * vec2(noise(q * 2.7), noise(q * 2.7 + 5.0));
          float a = 1.0 - abs(2.0 * noise(q * 0.7) - 1.0), b = 1.0 - abs(2.0 * noise(q * 1.9 + 7.0) - 1.0), c = noise(q * 5.1);
          float over = 0.96 - 0.62 * much, soft = 0.05 + 0.2 * min(1.0, blur);
          return smoothstep(over - soft, over + soft, (a * 0.45 + b * 0.35 + c * 0.2)) * smoothstep(0.0, 0.12, much);
        }`)
      .replace('#include <map_fragment>', `
        vec3 toEye = cameraPosition - vAt, out3 = vec3(uShore.z, 0.0, uShore.w), glowing = vec3(0.0), stands = vec3(0.0, 1.0, 0.0);
        float dist = length(toEye), wide = max(length(dFdx(vLies)), length(dFdy(vLies))), sheen = 1.0, foam = 0.0;
        vec2 q = vLies;
        float ago, run = runs(q.x, uTime, ago), up = -q.y;
        // The sand: ripples along the shore where it is dry, a line of what the
        // tide left, broken shell; dark and smooth where the waves reach it.
        float drift = noise(q * vec2(0.09, 0.16)), grit = noise(q * 7.0) * (1.0 - smoothstep(0.05, 0.2, wide)) + 0.5 * smoothstep(0.05, 0.2, wide);
        float wet = smoothstep(9.2, 6.4, up + 2.4 * noise(q * vec2(0.16, 0.3)));
        float bed = up * 9.5 + 9.0 * noise(q * vec2(0.13, 0.2)) + 3.6 * noise(q * vec2(0.55, 0.7));
        float dry = smoothstep(10.0, 15.0, up) * smoothstep(0.38, 0.7, noise(q * vec2(0.05, 0.13) + 3.0)) * (1.0 - smoothstep(0.08, 0.3, wide));
        vec3 sand = mix(vec3(0.6, 0.49, 0.33), vec3(0.75, 0.63, 0.45), drift) * (0.84 + 0.32 * grit);
        sand *= 1.0 - 0.16 * dry * (0.5 - 0.5 * sin(bed));
        stands += out3 * dry * 0.24 * cos(bed);
        float left = noise(q * vec2(0.7, 2.6)) * noise(q * vec2(2.3, 3.1) + 5.0);
        float tide = smoothstep(1.5, 0.2, abs(up - 9.6 - 1.8 * noise(vec2(q.x * 0.08, 2.0)))) * smoothstep(0.22, 0.36, left);
        sand = mix(sand, vec3(0.07, 0.06, 0.035), tide * 0.85);
        vec2 cell = floor(q * 1.7), bit = fract(q * 1.7) - 0.5 - 0.6 * (vec2(hash(cell), hash(cell + 9.0)) - 0.5);
        float shell = step(0.86, hash(cell + 31.0)) * smoothstep(0.11, 0.05, length(bit * vec2(1.0, 1.5))) * (1.0 - smoothstep(0.08, 0.25, wide));
        sand = mix(sand, hash(cell + 4.0) > 0.5 ? vec3(0.74, 0.68, 0.6) : vec3(0.16, 0.13, 0.1), shell * 0.8);
        sand *= mix(vec3(1.0), vec3(0.42, 0.4, 0.42), wet);
        sheen = mix(1.0, 0.36, wet);
        if (q.y <= 0.0) {
          // Water that has run up: a skin of it, with foam along its edge and
          // threads of foam left behind as it goes back.
          float in3 = run - up + 0.35 * (noise(vec2(q.x * 0.9, 1.0)) - 0.5) + 0.8 * (noise(vec2(q.x * 0.24, 6.0)) - 0.5);
          float skin = smoothstep(0.0, 0.25, in3);
          sheen = mix(sheen, 0.1, skin);
          sand = mix(sand, sand * 0.8 + uShallow * 0.12, skin);
          vec2 rides = vec2(q.x, q.y + run);
          foam = max(smoothstep(0.0, 0.12, in3) * smoothstep(0.85, 0.2, in3) * (1.0 - 0.7 * smoothstep(0.45, 0.95, ago)) * (0.55 + 0.45 * lace(rides * 1.6, 0.6, wide)),
            skin * lace(rides, 0.7 - 0.62 * smoothstep(0.0, 0.8, ago), wide));
          diffuseColor.rgb = sand;
        } else {
          float p, big, next, same, high = heave(q, uTime, p, big), slope = (heave(q + vec2(0.0, 0.3), uTime, next, same) - high) / 0.3;
          if (next < p) slope = 0.0;
          vec3 lean = -out3 * slope;
          float face = smoothstep(0.01, CREST, p) * smoothstep(CREST * 1.7, CREST, p) * smoothstep(0.3, 0.8, big);
          float deep = smoothstep(0.0, 9.0, q.y + 5.0 * high);
          vec3 seen = water(vAt, q.y, lean, face, toEye / dist, dist);
          // Foam: along the top of a wave as it breaks and down the face of it,
          // and what each leaves on the water behind.
          float broken = smoothstep(33.0, 21.0, q.y + 10.0 * (noise(vec2(q.x * 0.05, floor(waves(q, uTime)) * 3.1)) - 0.5));
          vec2 rides = vec2(q.x, p * LONG);
          float top = smoothstep(CREST * mix(0.75, 0.05, broken), CREST * mix(1.0, 0.45, broken), p) * smoothstep(CREST + 0.05 + 0.16 * broken, CREST + 0.01, p);
          foam = max(top * lace(rides * vec2(0.9, 1.3), mix(0.45, 1.15, broken), wide) * smoothstep(40.0, 28.0, q.y), lace(vec2(q.x, q.y + uTime * 0.5), broken * (0.8 - 0.72 * smoothstep(CREST, 0.62, p)) * step(CREST * 0.5, p) + 0.16 * broken, wide));
          foam = mix(foam, lace(vec2(q.x, q.y + run), 0.7 - 0.62 * smoothstep(0.0, 0.8, ago), wide), smoothstep(6.0, 0.0, q.y));
          // At the very edge it is as thin as what runs up the sand.
          sheen = mix(0.1, 1.0, deep);
          diffuseColor.rgb = (sand * 0.8 + uShallow * 0.12) * (1.0 - deep);
          glowing = seen * deep * (1.0 - foam);
          stands = normalize(stands * 1.0 + lean * (1.0 - deep) + lean * foam);
        }
        // Foam is lit from all round, not by its slope: mostly by the sky's own light.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.31, 0.32), foam);
        glowing += uFoam * foam * 0.72;
        sheen = mix(sheen, 1.0, foam);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sheen;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(normalize(stands), 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glowing;');
  };
  // Close together where the waves are, wide apart on the sand.
  const across = [-53, -47, -40, -33, -26, -20, -15, -11];
  for (let d = -9; d < 18; d += 0.9) across.push(d);
  for (let d = 18; d < 30; d += 1.5) across.push(d);
  across.push(30, 33, 37, 41, FLAT);
  // One line of points falls on the water's edge itself.
  { let near = 0; across.forEach((d, i) => { if (Math.abs(d) < Math.abs(across[near])) near = i; }); across[near] = 0; }
  const ALONG = 6, ROWS = 32, W = across.length, sheets = [];
  for (let a0 = from; a0 < to; a0 += ALONG * ROWS) {
    const pos = [], lies = [], idx = [];
    for (let r = 0; r <= ROWS; r++) {
      const a = Math.min(to, a0 + r * ALONG), edge = waterline(a);
      for (const d of across) {
        pos.push(shore.x - shore.nz * a + shore.nx * (edge + d), d < 0 ? sandAt(a, d) : level, shore.z + shore.nx * a + shore.nz * (edge + d));
        lies.push(a, d);
      }
      if (r) for (let i = 0; i < W - 1; i++) { const n = (r - 1) * W + i; idx.push(n, n + 1, n + W, n + 1, n + W + 1, n + W); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('lies', new THREE.Float32BufferAttribute(lies, 2));
    g.setIndex(idx);
    g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    const sheet = new THREE.Mesh(g, mat);
    sheets.push(sheet); scene.add(sheet);
  }

  // --- Stones: in patches where the waves reach, and a few by the bank -------------
  let stones;
  {
    const roll = dice(905), stone = new THREE.IcosahedronGeometry(1, 1), p = stone.attributes.position, uv = [], col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 5.1 + y * 3.3) + 0.12 * Math.sin(z * 6.7 - x * 2.9);
      p.setXYZ(i, x * k, y * k, z * k); uv.push(x + y * 0.5, z + y * 0.4); col.push(1, 1, 1);
    }
    stone.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); stone.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    stone.computeVertexNormals();
    stones = scatter(scene, stone, rock, 160); const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
    const put = (a, d, r) => {
      const off = waterline(a) + d, shade = (d > -8 ? 0.6 : 1) * (0.6 + 0.8 * roll()), warm = roll();
      M.compose(V.set(shore.x - shore.nz * a + shore.nx * off, sandAt(a, Math.min(0, d)) - Math.max(0, d) * 0.05 + r * 0.12, shore.z + shore.nx * a + shore.nz * off),
        Q.setFromEuler(E.set(roll() * 0.5, roll() * 7, roll() * 0.5)), S.set(r, r * (0.45 + 0.25 * roll()), r * (0.7 + 0.5 * roll())));
      stones.add(a - from, M, [shade * (0.2 + 0.12 * warm), shade * (0.19 + 0.07 * warm), shade * (0.19 + 0.01 * warm)]);
    };
    for (let a = from; a < to; a += 7 + 20 * roll()) {
      const d = -1 - 11 * roll();
      for (let n = 4 + Math.floor(roll() * 12); n > 0; n--) put(a + (roll() - 0.5) * 9, d + (roll() - 0.5) * 5, 0.12 + 0.5 * Math.pow(roll(), 3));
      if (roll() < 0.4) put(a + roll() * 6, -40 - 8 * roll(), 0.6 + 0.8 * roll());
    }
    stones.build();
  }
  return {
    sea, uniforms,
    // Before each picture: the beach is left out where the haze has hidden it
    // (far), and its stones where they are too small to be seen.
    frame(eye, far) {
      for (const m of sheets) { const b = m.geometry.boundingSphere; m.visible = b.center.distanceTo(eye) - b.radius < far; }
      stones.within(eye, Math.min(far, 420));
    },
  };
}
