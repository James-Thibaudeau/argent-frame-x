// gbuffer.js — what the post-processing (post.js) has to know of every solid
// thing in the picture, written down as it is drawn. Beside its colour each
// solid pixel says:
//
//   surface  rg: which way it faces (in view space, folded into two numbers)
//            b: how rough it is, and 2 more if the motion blur is to leave it sharp
//            a: how much it reflects, seen straight on
//   motion   rg: how far it has moved on the screen since the last frame
//            b: how much of its light is the key light's (what a shadow takes)
//            a: how much is from all round (what a corner takes)
//
// No material has to be written for this. gather() goes over the scene before
// each frame, and the first time it meets a material it adds the lines to its
// shader (adopt()), whatever that shader is: one of three.js's, one with parts
// replaced, or one written by hand. An unlit one says it has no light to take
// away, so lamps and skies are left as they are.
//
// Where a point was in the last frame comes from where the shader put it in
// this one: back from the screen to the eye, and on through one matrix, the
// object's own move and the camera's together. So it holds for anything a
// shader does to its vertices. That matrix is handed over as constant vertex
// attributes (three rows, R_AT and up), which can change from one object to
// the next without touching the material. The many small things drawn at once
// (InstancedMesh) have a step each as well (gStep), and a turn (gTurn), or the
// top of what tumbles is smeared the way its foot went. One that is filled
// afresh each frame, so that who has which slot changes when one of them goes,
// says so in userData.afresh. Ground whose picture slides over it, or stays in
// the world while the mesh follows the eye (the sea), says in userData.slide how
// far that has gone, in the world, since the last frame.
// A shader that itself moves what it draws from frame to frame (leaves in the
// wind, waves) sets gSway to how far that was, in the world.
//
// gather() also sorts what is drawn into layers: solid things, light and glass
// (all that is see-through, drawn over the finished solids), what casts a
// shadow, and what the reflections' probe sees (probe.js). Smoke is drawn before
// the light; what a place has that is see-through and always behind any smoke
// says userData.behind, and goes before it for as long as there is some.

import * as THREE from 'three';
import { finish } from './surface.js';

export const LAYER = { SOLID: 0, LIGHT: 1, CAST: 2, PROBE: 3, UNDER: 4 };
const bit = (n) => 1 << n;
// Which way a surface faces, in view space, from the two numbers it is folded into.
export const UNFOLD_GL = 'vec3 unfold(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); float t = max(-n.z, 0.0); n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t); return normalize(n); }';
const TURN_AT = 11, STEP_AT = 12, R_AT = 13;   // which vertex attributes carry the moves
const HERO = 0.45;                             // how much more light from all round falls on what is steered, to stand out from the place
const JUMP = 9;                                // an instance that moved further than this in a frame is another one in its slot
const SPIN = 0.8;                              // one that turned further than this, in radians, has no turn to show

// Shared by every material: how the picture is projected, now and a frame ago.
export const FRAME = {
  gEye: { value: new THREE.Vector4(1, 1, 0, 0) },        // 1 / the projection's scale, and its jitter
  gWasEye: { value: new THREE.Vector4(1, 1, 0, 0) },     // the last frame's scale, with no jitter
  gSize: { value: new THREE.Vector4(1, 1, 0, 0) },       // 1 / the picture's size, and the jitter in it, 0..1
  gTick: { value: 0 },                                   // which frame it is, for noise that is to even out over them
  gFine: { value: -0.5 },                                // how much finer a map is read than its size asks for: many frames make one picture
};

const VERT_HEAD = `
  layout(location = ${STEP_AT}) in vec4 gStep;
  layout(location = ${R_AT}) in vec4 gR0; layout(location = ${R_AT + 1}) in vec4 gR1; layout(location = ${R_AT + 2}) in vec4 gR2;
  #ifdef USE_INSTANCING
    layout(location = ${TURN_AT}) in vec3 gTurn;
  #endif
  uniform vec4 gEye, gWasEye; out highp vec3 gWas; flat out float gSharp;
  vec3 gSway = vec3(0.0);
`;
const VERT_TAIL = `
  {
    vec4 gv = vec4((gl_Position.xy + gEye.zw * gl_Position.w) * gEye.xy, -gl_Position.w, 1.0);
    #ifdef USE_INSTANCING
      vec3 gq = gv.xyz - (modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, gt = mat3(viewMatrix) * gTurn, gc = cross(gt, gq);
      gv.xyz -= gc - 0.5 * cross(gt, gc);
    #endif
    gv.xyz -= mat3(viewMatrix) * (gStep.xyz + gSway); gSharp = 1.0 - gStep.w;
    vec3 gw = vec3(dot(gR0, gv), dot(gR1, gv), dot(gR2, gv));
    gWas = vec3(gw.xy * gWasEye.xy, -gw.z);
  }
`;
const FRAG_HEAD = `
  layout(location = 1) out highp vec4 gSurface; layout(location = 2) out highp vec4 gMotion;
  uniform highp vec4 gSize; uniform float gFine, gTick; in highp vec3 gWas; flat in float gSharp;
  vec3 gKeyed = vec3(0.0);
  vec2 gFold(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
`;
// Written first, so that a shader that returns early has still said it.
const FRAG_FIRST = `
  gSurface = vec4(0.0, 0.0, 1.0 + 2.0 * gSharp, 0.0);
  gMotion = vec4(gWas.z > 0.001 ? gl_FragCoord.xy * gSize.xy - gSize.zw - (gWas.xy / gWas.z * 0.5 + 0.5) : vec2(0.0), 0.0, 0.0);
`;
const FRAG_LIT = (fogged) => `
  {
    const vec3 gLuma = vec3(0.2126, 0.7152, 0.0722);
    float gClear = ${fogged ? '1.0 - clamp(fogFactor, 0.0, 1.0)' : '1.0'};
    gSurface = vec4(gFold(normalize(normal)), material.roughness + 2.0 * gSharp, dot(material.specularColorBlended, gLuma) * gClear);
    gMotion.zw = clamp(vec2(dot(gKeyed, gLuma), dot(reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, gLuma)) * gClear / max(dot(gl_FragColor.rgb, gLuma), 1e-4), 0.0, 1.0);
  }
`;
// three.js's lights, with what the first directional one (the key) gives kept apart.
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  .replace('DirectionalLight directionalLight;', 'DirectionalLight directionalLight;\nvec3 gSoFar = reflectedLight.directDiffuse + reflectedLight.directSpecular;')
  .replace(/(getDirectionalLightInfo\([\s\S]*?RE_Direct\([^;]*;)/, '$1\n#if UNROLLED_LOOP_INDEX == 0\ngKeyed = reflectedLight.directDiffuse + reflectedLight.directSpecular - gSoFar;\n#endif');

const MAPPED = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, gFine )');
const NORMALLED = THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vNormalMapUv, gFine )');
const beforeLast = (src, add) => { const i = src.lastIndexOf('}'); return src.slice(0, i) + add + src.slice(i); };
const MAIN = /void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/;

// A line along the edge of something solid lies half in it: it is drawn a
// five-hundredth of the way nearer, so that all of it is seen.
const NEARER = '\n  gl_Position.z -= 0.0016;\n';

function inject(sh, lit, line) {
  Object.assign(sh.uniforms, FRAME);
  sh.vertexShader = VERT_HEAD + beforeLast(sh.vertexShader, VERT_TAIL + (line ? NEARER : ''));
  let f = sh.fragmentShader.replace(MAIN, (m) => m + FRAG_FIRST);
  if (lit) {
    f = f.replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.0 + ${HERO} * gSharp; reflectedLight.indirectSpecular *= 1.0 + ${HERO} * gSharp;`)
      .replace('#include <map_fragment>', MAPPED).replace('#include <normal_fragment_maps>', NORMALLED);
    // What a material puts in place of the fog may not name its amount.
    const fogged = /#include <fog_fragment>|float fogFactor/.test(f);
    f = beforeLast(f, fogged ? `#ifdef USE_FOG\n${FRAG_LIT(true)}\n#else\n${FRAG_LIT(false)}\n#endif\n` : FRAG_LIT(false));
  }
  sh.fragmentShader = FRAG_HEAD + f;
}

const ADOPTED = Symbol('adopted'), THINNED = Symbol('thinned'), TRACK = Symbol('track');
const plainKey = THREE.Material.prototype.customProgramCacheKey;

// A solid material: it writes the G-buffer from now on.
function adopt(material) {
  material[ADOPTED] = true;
  const lit = !!material.isMeshStandardMaterial, line = !!material.isLineBasicMaterial;
  if (lit) finish(material);                   // whatever has no fine surface of its own is given one
  const was = material.onBeforeCompile, own = material.customProgramCacheKey === plainKey ? null : material.customProgramCacheKey;
  const text = own ? '' : was.toString();
  material.onBeforeCompile = (sh, r) => { was.call(material, sh, r); inject(sh, lit, line); };
  material.customProgramCacheKey = () => (own ? own.call(material) : text) + '|g';
  material.needsUpdate = true;
}
// Something see-through: it is drawn by itself, over nothing, and laid on the
// picture after (post.js), so what it leaves in alpha must be how much of what
// is behind it it hides. Light that is only added hides nothing.
function thin(material) {
  material[THINNED] = true;
  if (material.blending !== THREE.AdditiveBlending) return;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = material.premultipliedAlpha ? THREE.OneFactor : THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneFactor;
  material.blendSrcAlpha = THREE.ZeroFactor; material.blendDstAlpha = THREE.OneFactor;
  material.forceSinglePass = true;             // added light comes to the same in any order: one draw, not two
}

const STILL = new THREE.Matrix4(), wasView = new THREE.Matrix4(), camWorld = new THREE.Matrix4(), T1 = new THREE.Matrix4();
const same = (a, b) => { for (let i = 15; i >= 0; i--) if (a[i] !== b[i]) return false; return true; };

export function createGBuffer(renderer, scene) {
  const gl = renderer.getContext();
  let frame = 0, writing = false, loaded = null, sharp = false, slid = false;

  function load(m) {
    if (loaded === m) return;
    loaded = m;
    const e = m.elements;
    for (let r = 0; r < 3; r++) gl.vertexAttrib4f(R_AT + r, e[r], e[r + 4], e[r + 8], e[r + 12]);
  }
  function hook() {
    if (!writing) return;
    const t = this[TRACK];
    load(t.moving ? t.move : STILL);
    const by = this.userData.slide;
    if (by || slid || sharp !== t.sharp) { sharp = t.sharp; slid = !!by; gl.vertexAttrib4f(STEP_AT, by ? by.x : 0, by ? by.y : 0, by ? by.z : 0, sharp ? 0 : 1); }
  }

  // How far each of many small things has gone since the last frame, and turned:
  // about which axis, as long as the angle.
  function steps(o, t) {
    const im = o.instanceMatrix, a = im.array, n = o.count;
    if (t.version === im.version) {
      if (t.stepping) { t.step.array.fill(0); t.turn.array.fill(0); t.step.needsUpdate = t.turn.needsUpdate = true; t.stepping = false; }
      return;
    }
    const first = t.version === undefined;
    t.version = im.version;
    if (first) return;
    if (!t.step || t.step.count < im.count) {
      t.step = new THREE.InstancedBufferAttribute(new Float32Array(im.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
      t.turn = new THREE.InstancedBufferAttribute(new Float32Array(im.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
      t.at = new Float32Array(im.count * 16); t.had = 0;
      // The steps are this mesh's own, so its geometry has to be as well.
      const g = new THREE.BufferGeometry();
      for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]);
      g.index = o.geometry.index; g.groups = o.geometry.groups; g.boundingSphere = o.geometry.boundingSphere; g.boundingBox = o.geometry.boundingBox;
      g.setAttribute('gStep', t.step); g.setAttribute('gTurn', t.turn);
      o.geometry = g;
    }
    const s = t.step.array, w = t.turn.array, at = t.at, afresh = o.userData.afresh;
    for (let i = 0; i < n; i++) {
      const j = i * 3, k = i * 16;
      let x = 0, y = 0, z = 0, u = 0, v = 0, q = 0;
      if (i < t.had) {
        const X = a[k + 12], Y = a[k + 13], Z = a[k + 14];
        let b = k, far = (X - at[k + 12]) ** 2 + (Y - at[k + 13]) ** 2 + (Z - at[k + 14]) ** 2;
        // Another one had its slot: it is the one that was much the nearest.
        if (afresh && far > 1) {
          let near = far * 0.25;
          for (let o = 0; o < t.had * 16; o += 16) {
            const d = (X - at[o + 12]) ** 2 + (Y - at[o + 13]) ** 2 + (Z - at[o + 14]) ** 2;
            if (d < near) { near = far = d; b = o; }
          }
        }
        x = X - at[b + 12]; y = Y - at[b + 13]; z = Z - at[b + 14];
        // Each of its three axes, from where it was to where it is.
        for (let c = k, o = b; c < k + 12; c += 4, o += 4) {
          const ax = at[o], ay = at[o + 1], az = at[o + 2], bx = a[c], by = a[c + 1], bz = a[c + 2];
          const l = 0.5 / (Math.sqrt((ax * ax + ay * ay + az * az) * (bx * bx + by * by + bz * bz)) || 1);
          u += (ay * bz - az * by) * l; v += (az * bx - ax * bz) * l; q += (ax * by - ay * bx) * l;
        }
        if (far > JUMP * JUMP) x = y = z = u = v = q = 0;
        else if (u * u + v * v + q * q > SPIN * SPIN) u = v = q = 0;
      }
      s[j] = x; s[j + 1] = y; s[j + 2] = z; w[j] = u; w[j + 1] = v; w[j + 2] = q;
    }
    at.set(n * 16 === a.length ? a : a.subarray(0, n * 16));
    t.had = n; t.step.needsUpdate = t.turn.needsUpdate = true; t.stepping = true;
  }

  // Over everything that is to be drawn. scenery: the scene's children that are
  // the place itself; open: whether the place casts shadows as well as what is
  // in it (a closed room would be all shadow: its light is its lamps'). What has
  // userData.sharp, and all under it, is left sharp by the motion blur. smoke:
  // whether there is any now.
  function gather({ scenery, open, smoke }) {
    frame++;
    const visit = (o, place, crisp) => {
      if (!o.visible) return;
      crisp = crisp || o.userData.sharp === true;
      if (o.isMesh || o.isLine || o.isPoints || o.isSprite) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material, light = m.transparent || m.userData.late === true;
        if (light) { if (!m[THINNED]) thin(m); o.layers.mask = bit(m.userData.under === true || (smoke && m.userData.behind === true) ? LAYER.UNDER : LAYER.LIGHT); }
        else {
          if (!m[ADOPTED]) adopt(m);
          const casts = o.isMesh && m.isMeshStandardMaterial && !m.alphaTest && !m.userData.flat && (!place || open);
          o.layers.mask = bit(LAYER.SOLID) | (casts ? bit(LAYER.CAST) : 0) | (place ? bit(LAYER.PROBE) : 0);
          let t = o[TRACK];
          if (!t) { t = o[TRACK] = { was: new THREE.Matrix4(), move: new THREE.Matrix4(), seen: -1, moving: false }; o.onBeforeRender = hook; }
          const now = o.matrixWorld;
          t.moving = t.seen === frame - 1 && !o.userData.slide && !same(t.was.elements, now.elements);
          if (t.moving) t.move.multiplyMatrices(wasView, t.was).multiply(T1.copy(now).invert()).multiply(camWorld);
          t.was.copy(now); t.seen = frame; t.sharp = crisp;
          if (o.isInstancedMesh && o.count) steps(o, t);
        }
      }
      for (const c of o.children) visit(c, place, crisp);
    };
    for (const c of scene.children) if (c.isLight) c.layers.enableAll(); else visit(c, scenery.has(c), false);
    // Lamps inside the places' and the mech's own groups light every layer too.
    if (frame % 30 === 1) scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
  }

  // was: the last frame's view matrix; the camera's own is this one's.
  function look(camera, was) {
    camWorld.copy(camera.matrixWorld); wasView.copy(was);
    STILL.multiplyMatrices(was, camera.matrixWorld);
  }
  return {
    gather, look,
    begin() { writing = true; loaded = null; load(STILL); gl.vertexAttrib4f(STEP_AT, 0, 0, 0, 1); sharp = slid = false; },
    end() { writing = false; },
    // Everything as if it had always been where it is: after a cut.
    forget() { frame += 2; },
  };
}
