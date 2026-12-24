// forest.js — how the trees' leaves and the undergrowth of stage 2 are drawn.
// Where they stand is coast.js's; the pictures on them are leaves.js's.
//
// A crown is two things. Its body is one closed skin over a heap of rounded
// boughs, and casts its shadow. Over that lie leaf cards: small squares with a
// bough of leaves cut out of them, some lying on the skin and some standing up
// from it, lit as the crown is lit where they are. Close by there are many;
// further off fewer and larger, each one shrinking away before it goes, and
// the skin, which has leaves painted on it, takes over from them. Nothing is
// swapped that can be seen to change: how many there are is worked out in the
// shader from how far off the crown is, and the shapes with fewer cards are
// only there so that the ones gone are not drawn.
//
// The skins are kept in lots by where they are in the world, so that those out
// of sight are not drawn. The cards are picked over crown by crown for each
// picture: every crown in sight goes to the shape with as many as it needs, and
// each shape is drawn once for all that came to it. So is the undergrowth,
// which is only close by.
//
// The wind moves the cards, not the skin. A shader that moves things says how
// far it moved them since the last frame in gSway (gbuffer.js).

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { WIND_GLSL, HEAPED_GLSL, dice } from './leaves.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

const CARDS = 96;                              // on a crown looked at closely
const FULL = 70;                               // how near one has them all
const LEAST = 0.146;                           // the part of them left far off
const GONE = [560, 800];                       // where the last of them go
const SMALLEST = [1250, 1650];                 // where whole crowns sink into the forest's own picture
// The shapes: how many cards; how fine a skin, and from how far off it will do.
const CARD_STEPS = [96, 72, 48, 32, 22, 14];
const BODY_STEPS = [[1, 0], [0, 210]];

// --- The heap of boughs a crown is: middles and sizes, for a crown of size 1.
const BOUGHS = [[0, 0.3, 0, 0.62]];
for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; BOUGHS.push([Math.cos(a) * 0.56, 0.02 + 0.16 * Math.sin(i * 2.3), Math.sin(a) * 0.56, 0.46 + 0.08 * Math.sin(i * 1.7 + 1)]); }
for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 1.3; BOUGHS.push([Math.cos(a) * 0.3, 0.52 + 0.06 * i, Math.sin(a) * 0.3, 0.36]); }
const HEART = 0.14;

// The skin over them, a way out from the heart: where it is, which way it
// faces, and how much light gets there (less underneath, and between boughs).
function skin(dx, dy, dz) {
  let best = 0, next = 0, hit = null;
  for (const b of BOUGHS) {
    const ex = b[0], ey = b[1] - HEART, ez = b[2], along = ex * dx + ey * dy + ez * dz, q = b[3] * b[3] - (ex * ex + ey * ey + ez * ez - along * along);
    if (q < 0) continue;
    const t = along + Math.sqrt(q);
    if (t > best) { next = best; best = t; hit = b; } else if (t > next) next = t;
  }
  const p = [dx * best, HEART + dy * best, dz * best], n = [(p[0] - hit[0]) / hit[3], (p[1] - hit[1]) / hit[3], (p[2] - hit[2]) / hit[3]];
  const light = (0.5 + 0.5 * smooth(p[1] * 0.62 + 0.5)) * (0.55 + 0.45 * smooth((best - next) / 0.1));
  return { p, n, light };
}

function bodyGeo(detail) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, nor = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = skin(v.x, v.y, v.z), pull = detail ? 0.95 : 1.06;
    p.setXYZ(i, k.p[0] * pull, k.p[1] * pull, k.p[2] * pull);
    nor.set(k.n, i * 3);
    // The plainest is for far off: no hollows, which would only flicker.
    col.fill(detail ? k.light : 0.5 + 0.5 * smooth(k.p[1] * 0.62 + 0.5), i * 3, i * 3 + 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// The cards of a crown, sorted so that the first few are spread all over it,
// and so are the first many. Each corner of a card is at the card's middle:
// the shader moves it out, by a size in metres.
function cardLay() {
  const rnd = dice(616), spots = [];
  for (let i = 0; i < CARDS; i++) {
    const y = 1 - (i + 0.5) / CARDS * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963;
    spots.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const order = [spots.splice(8, 1)[0]];
  while (spots.length) {
    let far = -1, which = 0;
    spots.forEach((s, i) => { let d = 9; for (const o of order) d = Math.min(d, (s[0] - o[0]) ** 2 + (s[1] - o[1]) ** 2 + (s[2] - o[2]) ** 2); if (d > far) { far = d; which = i; } });
    order.push(spots.splice(which, 1)[0]);
  }
  const N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3();
  return order.map((d, i) => {
    const k = skin(d[0], d[1], d[2]);
    N.set(...k.n).normalize();
    A.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(N).normalize(); B.crossVectors(N, A);
    // How far it leans up off the skin: some lie, some stand.
    const lean = i % 2 ? 0.12 + 0.35 * rnd() : 0.6 + 0.6 * rnd(), roll = (rnd() - 0.5) * 1.2;
    W.copy(A).multiplyScalar(Math.cos(lean)).addScaledVector(N, Math.sin(lean));
    U.copy(B).multiplyScalar(Math.cos(roll)).addScaledVector(W, Math.sin(roll)).normalize(); W.addScaledVector(U, -W.dot(U)).normalize();
    return { p: k.p, n: N.toArray(), u: U.toArray(), v: W.toArray(), light: k.light, rank: i / CARDS, own: rnd() };
  });
}
function cardGeo(lay, count) {
  const pos = [], nor = [], col = [], u = [], v = [], card = [], index = [];
  lay.slice(0, count).forEach((c, i) => {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(...c.p); nor.push(...c.n); col.push(c.light, c.light, c.light); u.push(...c.u); v.push(...c.v); card.push(x, y, c.rank, c.own);
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  return plain({ position: pos, normal: nor, color: col, cardU: u, cardV: v }, card, index);
}
function plain(threes, card, index) {
  const g = new THREE.BufferGeometry();
  for (const k in threes) g.setAttribute(k, new THREE.Float32BufferAttribute(threes[k], 3));
  g.setAttribute('card', new THREE.Float32BufferAttribute(card, 4));
  g.setIndex(index);
  return g;
}

// A plant: leaves of it that grow from one point, lean out and droop. Each is a
// strip of two squares. A size of 1 reaches a metre out, and stands
// rather more than half as high.
function plantGeo(count, seed) {
  const rnd = dice(seed), pos = [], nor = [], col = [], u = [], v = [], card = [], index = [];
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU + (rnd() - 0.5) * 0.7, ca = Math.cos(a), sa = Math.sin(a), out = 0.25 + 0.75 * rnd(), L = 0.85 + 0.35 * rnd(), wide = 0.5 * L, own = rnd();
    const up0 = 1.25 - 0.8 * out, up1 = up0 - 0.75 - 0.3 * rnd();
    const mid = [L * 0.55 * Math.cos(up0), L * 0.55 * Math.sin(up0)], end = [mid[0] + L * 0.5 * Math.cos(up1), mid[1] + L * 0.5 * Math.sin(up1)];
    const first = pos.length / 3;
    [[0, 0, up0, -1], mid.concat((up0 + up1) / 2, 0.08), end.concat(up1, 1)].forEach(([h, y, tilt, t]) => {
      for (const k of [-1, 1]) {
        pos.push(ca * h - sa * wide * k, y, sa * h + ca * wide * k);
        // Lit as the top of a low mound is, so a plant is one thing and not so many flat leaves.
        const nx = -Math.sin(tilt) * 0.35 + 0.35, l = Math.hypot(nx, 1);
        nor.push(ca * nx / l, 1 / l, sa * nx / l);
        const light = 0.3 + 0.7 * smooth((t + 1) * 0.62);
        col.push(light, light, light);
        u.push(-sa, 0, ca); v.push(ca * Math.cos(tilt), Math.sin(tilt), sa * Math.cos(tilt));
        card.push(k, t, 0, own);
      }
    });
    index.push(first, first + 1, first + 3, first, first + 3, first + 2, first + 2, first + 3, first + 5, first + 2, first + 5, first + 4);
  }
  return plain({ position: pos, normal: nor, color: col, cardU: u, cardV: v }, card, index);
}

// --- What they are made of ---------------------------------------------------------
const KEEP_GLSL = `
  // What part of its cards a crown this big keeps, this far off.
  float keptAt(float d, float big) { return clamp(${FULL.toFixed(1)} / d, ${LEAST}, 1.0) * clamp(big * big / 64.0, 0.3, 1.0); }`;
export const keptAt = (d, big) => clamp(FULL / Math.max(d, 1), LEAST, 1) * clamp(big * big / 64, 0.3, 1);

// The sun through a leaf, seen from its other side; and all that is lit so.
const THROUGH_GLSL = `
  uniform vec3 uThrough, uSunward;
  vec3 through(vec3 toEye) { float k = max(-dot(toEye, mat3(viewMatrix) * uSunward), 0.0); return uThrough * vec3(1.05, 1.1, 0.4) * (0.35 + 1.6 * k * k * k); }`;

export function forestKit(pictures, grain) {
  const uniforms = {
    uSprigs: { value: pictures.sprigs }, uThicket: { value: pictures.thicket }, uCanopy: { value: pictures.canopy },
    uNow: { value: 0 }, uWas: { value: 0 }, uThrough: { value: new THREE.Color(0, 0, 0) }, uSunward: { value: new THREE.Vector3(0, 1, 0) },
  };
  const leafy = (key, params, patch) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, vertexColors: true, ...params });
    m.userData.finish = false;                  // its leaves are its fine surface
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniforms); patch(sh); };
    m.customProgramCacheKey = () => 'leafy-' + key;
    return m;
  };

  // The cards. Which bough is on them goes by the tree, so that trees differ.
  const cards = (plant) => leafy(plant ? 'plant' : 'card', { alphaTest: 0.5, side: THREE.DoubleSide }, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 card, tree0, tree1, tree2; attribute vec3 cardU, cardV, treeCol;
        varying vec2 vLeaf; varying vec3 vCardU, vCardV;
        ${WIND_GLSL} ${KEEP_GLSL}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= treeCol;')
      .replace('#include <beginnormal_vertex>', `
        mat4 lm = modelMatrix * transpose(mat4(tree0, tree1, tree2, vec4(0.0, 0.0, 0.0, 1.0)));`)
      .replace('#include <defaultnormal_vertex>', `
        vec3 transformedNormal = mat3(viewMatrix) * normalize(mat3(lm) * (normal / vec3(dot(lm[0], lm[0]), dot(lm[1], lm[1]), dot(lm[2], lm[2]))));`)
      .replace('#include <begin_vertex>', `
        // Far off the leaves lie closer in, for the plainer body there has flat sides.
        vec3 transformed = position${plant ? '' : ' * (1.0 - 0.1 * smoothstep(130.0, 230.0, distance(cameraPosition, (modelMatrix * vec4(tree0.w, tree1.w, tree2.w, 1.0)).xyz)))'}, at = (lm * vec4(transformed, 1.0)).xyz, axU = normalize(mat3(lm) * cardU), axV = normalize(mat3(lm) * cardV);
        float far = distance(cameraPosition, lm[3].xyz), big = length(lm[0].xyz), which = fract(tree0.w * 0.7131 + tree2.w * 0.3917);
        ${plant ? `
        float size = big * (1.0 - smoothstep(110.0, 165.0, far));
        at = lm[3].xyz + mat3(lm) * position * (size / big);
        float loose = size * 0.16 * (card.y + 1.0);
        vec2 cell = vec2(step(0.45, which), 1.0);
        vLeaf = (vec2(card.x, -card.y) * 0.48 + 0.5 + cell) * 0.5;` : `
        float kept = keptAt(far, big), size = 0.5 * clamp(big * 0.42, 0.9, 4.2 + 0.3 * max(big - 14.0, 0.0)) * (1.0 + 1.3 * (1.0 - clamp(${FULL.toFixed(1)} / far, ${LEAST}, 1.0)));
        size *= smoothstep(0.0, 0.3 * kept, kept - card.z) * (1.0 - smoothstep(${GONE[0].toFixed(1)}, ${GONE[1].toFixed(1)}, far));
        at += (axU * card.x + axV * (card.y + 0.35)) * size;
        float loose = size * (0.6 + 0.3 * card.y);
        vLeaf = (card.xy * 0.485 + 0.5 + vec2(step(0.55, which), 0.0)) * 0.5;`}
        vec3 blown = windAt(at, card.w, uNow) * loose;
        gSway = blown - windAt(at, card.w, uWas) * loose;
        at += blown;
        vCardU = mat3(viewMatrix) * axU; vCardV = mat3(viewMatrix) * axV;`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', '');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uSprigs; varying vec2 vLeaf; varying vec3 vCardU, vCardV;
        ${THROUGH_GLSL}`)
      .replace('#include <map_fragment>', `
        vec4 leaf = texture2D(uSprigs, vLeaf, gFine);
        // Smaller in the picture, the cut-out thins away: it is held at what it covers.
        vec2 lx = dFdx(vLeaf) * 1024.0, ly = dFdy(vLeaf) * 1024.0;
        leaf.a *= 1.0 + 0.22 * max(0.0, 0.5 * log2(max(dot(lx, lx), dot(ly, ly))) - 0.5);
        diffuseColor = vec4(diffuseColor.rgb * leaf.r * leaf.r * 2.6, leaf.a);`)
      // Lit from both sides as the crown is there, not as the card is.
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = 1.0;
        vec2 tilt = leaf.gb * 2.0 - 1.0;
        vec3 normal = normalize(normalize(vNormal) + 0.62 * (normalize(vCardU) * tilt.x + normalize(vCardV) * tilt.y));
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * through(normalize(vViewPosition));');
  });

  // The skin under them: leaves heaped up, dark where cards still lie over it,
  // and far off the leaves drawn larger, as boughs.
  const body = leafy('body', { side: THREE.FrontSide }, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vP, vN; varying vec2 vFar; flat varying mat3 vOut;
        ${KEEP_GLSL}`)
      .replace('#include <begin_vertex>', `
        vec3 mid = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
        float far = distance(cameraPosition, mid), big = length(instanceMatrix[0].xyz);
        vec3 transformed = position * (1.0 - smoothstep(${SMALLEST[0].toFixed(1)}, ${SMALLEST[1].toFixed(1)}, far));
        vP = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        vN = mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        vFar = vec2(keptAt(far, big) * (1.0 - smoothstep(${GONE[0].toFixed(1)}, ${GONE[1].toFixed(1)}, far)), smoothstep(80.0, 260.0, far));
        vOut = normalMatrix;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP, vN; varying vec2 vFar; flat varying mat3 vOut;
        ${HEAPED_GLSL} ${THROUGH_GLSL}`)
      .replace('#include <map_fragment>', `
        // Laid on by the way the skin faces; far off, where it is a few flat sides,
        // by the way each of those does, or it would be drawn out down them.
        vec3 px = dFdx(vP), py = dFdy(vP), turned = normalize(vN), flatly = normalize(cross(px, py));
        vec3 weigh = facing(mix(turned, flatly * sign(dot(flatly, turned) + 1e-5), vFar.y));
        vec4 leaves = heaped(vP, px * exp2(gFine), py * exp2(gFine), weigh, 0.115, 0.031, vFar.y);
        diffuseColor.rgb *= leaves.a * leaves.a * 2.6 * mix(1.0, 0.42, vFar.x);`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = 1.0;
        vec3 normal = normalize(normalize(vNormal) + 0.6 * (vOut * leaves.rgb));
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * through(normalize(vViewPosition));');
  });

  // The ground of it: `ground` on each point says how far it is leaves heaped up
  // (the dark between crowns, the trench's walls and the roof), the forest seen
  // from above, and fallen leaves. What is none of them is sand.
  const ground = leafy('ground', { map: grain, side: THREE.DoubleSide, roughness: 1 }, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ground; varying vec3 vGround, vP, vN; flat varying mat3 vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = ground; vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal; vOut = mat3(viewMatrix);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uCanopy; varying vec3 vGround, vP, vN; flat varying mat3 vOut;
        ${HEAPED_GLSL} ${THROUGH_GLSL}`)
      .replace('#include <map_fragment>', `
        float off = length(vViewPosition), leafy = clamp(vGround.x + vGround.z, 0.0, 1.0);
        float above = max(vGround.y, vGround.x * smoothstep(${SMALLEST[0].toFixed(1)} * 0.7, ${SMALLEST[1].toFixed(1)}, off));
        vec3 px = dFdx(vP) * exp2(gFine), py = dFdy(vP) * exp2(gFine), bare = vec3(0.0);
        vec2 mx = dFdx(vMapUv) * exp2(gFine), my = dFdy(vMapUv) * exp2(gFine);
        vec4 leaves = vec4(0.0), crowns = vec4(0.0);
        if (leafy > 0.0 && above < 1.0) leaves = heaped(vP, px, py, facing(normalize(vN)), 0.13, 0.034, smoothstep(90.0, 260.0, off));
        if (leafy > 0.0 && above > 0.0) { crowns = textureGrad(uCanopy, vP.xz / 160.0, px.xz / 160.0, py.xz / 160.0); crowns.gb = crowns.gb * 2.0 - 1.0; }
        if (leafy < 1.0) bare = textureGrad(map, vMapUv, mx, my).rgb;
        vec3 wood = mix(vec3(leaves.a * leaves.a * 2.6), vec3(crowns.r * (0.75 + 0.6 * crowns.a) * 1.7), above);
        diffuseColor.rgb *= mix(bare, wood, leafy);
        vec3 slope = leafy * mix(leaves.rgb * 0.7, vec3(crowns.g, 0.0, crowns.b), above);`)
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 normal = normalize(faceDirection * normalize(vNormal) + vOut * slope);
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGround.x * through(normalize(vViewPosition));');
  });

  const lay = cardLay();
  return {
    uniforms, ground,
    // A mesh of the ground that is leaves all over.
    leafed(mesh) { const n = mesh.geometry.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a[i * 3] = 1; mesh.geometry.setAttribute('ground', new THREE.BufferAttribute(a, 3)); return mesh; },
    // Before each picture: the wind's time, and the sun through the leaves.
    light(clock, dt, day, sun) {
      uniforms.uNow.value = clock; uniforms.uWas.value = clock - dt;
      uniforms.uSunward.value.copy(sun);
      uniforms.uThrough.value.setScalar(Math.max(0, sun.y) * 0.5);
    },
    body, card: cards(false), plant: cards(true),
    bodies: BODY_STEPS.map(([d, from]) => ({ from, geo: bodyGeo(d) })),
    cards: CARD_STEPS.map((n) => cardGeo(lay, n)),
    plants: [plantGeo(9, 71), plantGeo(12, 72)],
  };
}

// Many of one shape, each with a place, a size and a turn (the three rows of its
// matrix) and a colour: 15 numbers. Not three.js's InstancedMesh, because which
// is which here changes from one picture to the next, and that would be taken
// for things moving.
const EACH = 15;
function many(geo, material, room) {
  const g = new THREE.InstancedBufferGeometry(), data = new THREE.InstancedInterleavedBuffer(new Float32Array(room * EACH), EACH);
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index);
  for (let i = 0; i < 3; i++) g.setAttribute('tree' + i, new THREE.InterleavedBufferAttribute(data, 4, i * 4));
  g.setAttribute('treeCol', new THREE.InterleavedBufferAttribute(data, 3, 12));
  data.setUsage(THREE.DynamicDrawUsage);
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  m.renderOrder = 1;                            // after what stands in front of it, so that what is hidden is not painted
  return { mesh: m, g, data, n: 0, room };
}
const setEach = (a, i, e, col) => {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a[i + r * 4 + c] = e[c * 4 + r];
  a[i + 12] = col[0]; a[i + 13] = col[1]; a[i + 14] = col[2];
};

// --- The forest as it stands: crowns and plants ------------------------------------
export function createForest(scene, kit) {
  const V = new THREE.Vector3(), lots = new Map(), leaves = new THREE.Group();
  // All that has cards: crowns, then each kind of plant.
  const kinds = [{ steps: kit.cards.map((g) => many(g, kit.card, 1600)), reach: GONE[1] }, ...kit.plants.map((g) => ({ steps: [many(g, kit.plant, 2600)], reach: 165 }))];
  for (const k of kinds) { k.of = []; k.blocks = []; for (const s of k.steps) leaves.add(s.mesh); }
  const drawn = (b, matrix, colour, sphere) => {
    const m = new THREE.InstancedMesh(kit.bodies[0].geo, kit.body, b.m.length / 16);
    m.instanceMatrix = matrix; m.instanceColor = colour; m.boundingSphere = sphere;
    return m;
  };
  const made = (b) => {
    const sphere = b.box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += b.big * 1.1 + 1;
    return drawn(b, new THREE.InstancedBufferAttribute(new Float32Array(b.m), 16), new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3), sphere);
  };
  const lot = () => ({ m: [], c: [], big: 0, box: new THREE.Box3() });
  const into = (b, matrix, col) => {
    const e = matrix.elements;
    for (let i = 0; i < 16; i++) b.m.push(e[i]);
    b.c.push(col[0], col[1], col[2]);
    b.big = Math.max(b.big, Math.hypot(e[0], e[1], e[2]));
    b.box.expandByPoint(V.set(e[12], e[13], e[14]));
  };
  const note = (k, matrix, col) => { const a = new Float32Array(EACH); setEach(a, 0, matrix.elements, col); k.of.push(a); };
  const VIEW = new THREE.Matrix4(), SIGHT = new THREE.Frustum(), ACROSS = [], BLOCK = 64;
  return {
    // A crown, or a plant (kind: which of the shapes), by its matrix and colour.
    crown(matrix, col) {
      const e = matrix.elements, size = Math.hypot(e[0], e[1], e[2]) > 15 ? 520 : 260, key = size + ':' + Math.floor(e[12] / size) + ':' + Math.floor(e[14] / size);
      if (!lots.has(key)) lots.set(key, lot());
      into(lots.get(key), matrix, col); note(kinds[0], matrix, col);
    },
    plant(kind, matrix, col) { note(kinds[1 + kind], matrix, col); },
    // Crowns that move with something: a group of their own.
    clump(list) {
      const g = new THREE.Group(), b = lot(), cards = many(kit.cards[0], kit.card, list.length);
      list.forEach((q, i) => { into(b, q.matrix, q.col); setEach(cards.data.array, i * EACH, q.matrix.elements, q.col); });
      cards.g.instanceCount = list.length;
      g.add(made(b), cards.mesh);
      return g;
    },
    build() {
      for (const b of lots.values()) { b.body = made(b); b.m = b.c = null; scene.add(b.body); }
      // Those near each other are kept together, to be passed over together.
      for (const k of kinds) {
        const cell = (a) => Math.floor(a[3] / 60) * 4096 + Math.floor(a[11] / 60);
        k.of.sort((a, b) => cell(a) - cell(b));
        k.all = new Float32Array(k.of.length * EACH);
        k.big = new Float32Array(k.of.length);
        k.of.forEach((a, i) => { k.all.set(a, i * EACH); k.big[i] = Math.hypot(a[0], a[4], a[8]); });
        for (let i = 0; i < k.of.length; i += BLOCK) {
          const box = new THREE.Box3(), to = Math.min(k.of.length, i + BLOCK);
          let big = 0;
          for (let j = i; j < to; j++) { const a = k.of[j]; box.expandByPoint(V.set(a[3], a[7], a[11])); big = Math.max(big, k.big[j]); }
          const ball = box.getBoundingSphere(new THREE.Sphere()); ball.radius += big * 1.2 + 4;
          k.blocks.push({ from: i, to, ball });
        }
        k.of = null;
      }
    },
    // Before each picture: what is in sight, and what it is drawn with.
    frame(camera) {
      // The leaves are put in the scene only now. What comes after the place is
      // made is not in the small picture its light is taken from (probe.js),
      // where they are too fine to be seen.
      if (!leaves.parent) scene.add(leaves);
      camera.updateMatrixWorld();
      SIGHT.setFromProjectionMatrix(VIEW.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const eye = camera.position;
      for (const b of lots.values()) {
        const d = b.box.distanceToPoint(eye);
        b.body.visible = d < SMALLEST[1];
        b.body.geometry = kit.bodies[d < kit.bodies[1].from ? 0 : 1].geo;
      }
      for (const k of kinds) {
        for (const s of k.steps) s.n = 0;
        for (const b of k.blocks) b.d = b.ball.center.distanceToSquared(eye);
        k.blocks.sort((a, b) => a.d - b.d);      // the nearest first: they hide the rest
        for (const b of k.blocks) {
          // How many sides of the view this lot lies across: none, and all of it is in sight.
          const c = b.ball.center, reach = k.reach + b.ball.radius;
          let across = 0, out = b.d > reach * reach;
          for (let q = 0; q < 6 && !out; q++) {
            const side = SIGHT.planes[q], w = side.distanceToPoint(c);
            if (w < -b.ball.radius) out = true;
            else if (w < b.ball.radius) ACROSS[across++] = side;
          }
          if (out) continue;
          const all = k.all, last = k.steps.length - 1, far = k.reach * k.reach;
          for (let n = b.from; n < b.to; n++) {
            const i = n * EACH, x = all[i + 3], y = all[i + 7], z = all[i + 11], big = k.big[n];
            const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > far) continue;
            let q = 0;
            for (; q < across; q++) { const g = ACROSS[q]; if (g.normal.x * x + g.normal.y * y + g.normal.z * z + g.constant < -big * 1.2 - 4) break; }
            if (q < across) continue;
            let j = last;
            if (j) { const need = keptAt(Math.sqrt(d2), big) * CARDS; while (j > 0 && CARD_STEPS[j] < need) j--; }
            const s = k.steps[j];
            if (s.n >= s.room) continue;
            const o = s.n++ * EACH, to = s.data.array;
            for (let v = 0; v < EACH; v++) to[o + v] = all[i + v];
          }
        }
        for (const s of k.steps) {
          s.g.instanceCount = s.n; s.mesh.visible = s.n > 0;
          if (s.n) { s.data.clearUpdateRanges(); s.data.addUpdateRange(0, s.n * EACH); s.data.needsUpdate = true; }
        }
      }
    },
  };
}
