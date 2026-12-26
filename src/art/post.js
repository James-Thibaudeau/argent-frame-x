// post.js — how a picture is made, from the scene to the screen. In order:
//
//   shadows    how far the key light gets (shadows.js), twice: close by, and wide
//   solids     everything solid, with what later passes ask of it (gbuffer.js),
//              each frame a part of a pixel off from the last (the jitter)
//   corners    ambient occlusion (GTAO), and contact shadows: short rays on the
//              screen towards the key light, for what a shadow map is too coarse for
//   mirror     reflections: rays on the screen, and where they leave it the
//              surroundings as the probe has them (probe.js)
//   air        light scattered on its way here, shadowed: haze, and shafts of light
//   join       all of that put together, and the light of what flares up for a
//              moment, a blast or a shot going by, on what is near it (lamps.js)
//   under      burnt marks and smoke (marks.js, smoke.js): laid over the solids,
//              and under all that is light
//   light      shots, flames, glass, the reticle: drawn apart, so that nothing
//              below smears or drags what has to be read at speed
//   settle     temporal anti-aliasing: the last frames, followed back to where
//              each point was, added to this one, up to the screen's own size
//   blur       motion blur, along each point's own velocity; the light laid over
//   well,      depth of field, in a cutscene and the hangar only (`focus`): what
//   lens,      is nearer or farther than what is looked at spreads into a disc,
//   focus      worked out at half the size and laid over what is sharp
//   bloom      light spilling round what is bright, from a pyramid of the picture
//   finish     heat haze, fringe, vignette, sharpening, exposure and the eye's
//              adapting to it, film tone curve, colour, grain, the red flush of
//              a hit, and fades to white and black
//
// How much of each is right for a place is in mood.js, and what a device can
// afford in quality.js. The tier can be changed while the game runs (choose()):
// what depends on it is made in build(), and all else is kept.
//
// The heat haze, where a place asks for it (`haze`, 0 to 1: stage 5's desert):
// what is far off and low by the horizon wavers, rising, and in a thin band
// just under the horizon the sky shows, upside down, as a mirage on the sand.
// How far off a pixel is comes from the picture's depth, so the mech and what
// is near it stay still (what is drawn over everything, as the reticle is,
// must still write its depth: `ON_TOP` in src/render.js); where the horizon is
// comes from the camera (`horizon()`).
//
// The air behind the mech's thrusters wavers too, along the line trail.js tells
// it by (`heat`), as hard as they burn: only in what is seen through it, some way
// behind the mech, never the mech, nor what is itself light (a shot, a mark, the
// ribbons). The low tier does without.
//
// Depth of field is drawn only while render() is handed a `focus`: the nearest
// and the farthest that are sharp, and how open the lens is (0 to 1). render.js
// hands it one in a cutscene and the hangar, and never in play. Beyond what is
// sharp a point spreads the more the farther it is, up to OPEN; before it, by
// half as much at most, so that a mech in the foreground is still a mech. The
// lens closes as what it is set on gets farther (WIDE_TO), so that a view over a
// place is sharp all through. The low tier has it too, from fewer samples (`lens`
// in quality.js).
//
// The mech is lit from behind (`rim` in mood.js) in `join`: the light of the sky
// beyond it, as the probe has it, along the last of it before what is farther
// off (the depth on its eight sides says where), most on what looks up, and a
// little on whatever is turned nearly edge on. On every tier.
//
// Whoever speaks in a cutscene has a soft light of their own (`talk`, from
// lens.js), also in `join` and on every tier. It is not a lamp: a lamp guesses at
// what a thing is made of, and greys it. This makes what is there brighter, so
// dark paint stays dark and red stays red, and it falls on nobody else.

import * as THREE from 'three';
import { FRAME, LAYER, UNFOLD_GL, createGBuffer } from './gbuffer.js';
import { makePass, makeTarget } from './screen.js';
import { createProbe } from './probe.js';
import { createShadows } from './shadows.js';
import { createMood } from './mood.js';
import { HEAT } from './trail.js';
import { LAMPS, LAMP_GL } from './lamps.js';
import { PLACE, UNDER } from './smoke.js';
import { createPace, fixedQuality, pickQuality } from './quality.js';

const SHUTTER = 1 / 120;               // seconds the shutter is open: half of a frame at 60 a second
const LONGEST = 0.022;                 // the longest a blur gets, of the picture's height
const OPEN = 0.012;                    // how far out of focus the farthest gets: its disc's radius, of the picture's height
const WIDE_TO = 40;                    // set on something farther than this, the lens begins to close
const JITTERS = 16;                    // how many places within a pixel the frames go through
const SPILL = 0.75;                    // how much light spills into the bloom
const SPREAD = 0.7;                    // ...and how much of it goes on to the next, wider, ring
const NONE = new Set();

const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

// --- What the passes share ---------------------------------------------------
const VIEW = `
  uniform vec4 uEye;                   // 1 / the projection's scale, and the jitter
  vec3 placeOf(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0 - uEye.zw) * uEye.xy * z, -z); }
  vec2 onScreen(vec3 p) { return (p.xy / (-p.z * uEye.xy) + uEye.zw) * 0.5 + 0.5; }
  ${UNFOLD_GL}
`;
// Noise that is even over neighbours and over frames, so that averaging them clears it.
const NOISE = `
  uniform float uTick;
  float speck(vec2 p) { return fract(52.9829189 * fract(dot(p + 5.588238 * uTick, vec2(0.06711056, 0.00583715)))); }
`;
const LUMA = 'const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);';

// How far off each pixel is, and how it moved. What is at the back of
// everything only turns with the camera.
const FAR = `
  uniform highp sampler2D tDepth, tMotion; uniform sampler2D tSurface; uniform vec2 uClip; uniform vec4 uEye, uWasEye; uniform mat3 uTurn;
  layout(location = 1) out highp vec4 swift;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    float d = texelFetch(tDepth, p, 0).x;
    pic = vec4(uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)), 0.0, 0.0, 1.0);
    vec2 v = texelFetch(tMotion, p, 0).xy;
    if (d >= 1.0) {
      vec2 ndc = vUv * 2.0 - 1.0 - uEye.zw;
      vec3 was = uTurn * vec3(ndc * uEye.xy, -1.0);
      v = was.z < -0.01 ? (ndc - was.xy * uWasEye.xy / -was.z) * 0.5 : vec2(0.0);
    }
    swift = vec4(clamp(v, -1.0, 1.0), texelFetch(tSurface, p, 0).z > 1.5 ? 0.0 : 1.0, 1.0);
  }`;
const HALF = 'uniform sampler2D tFar; void main() { pic = vec4(texelFetch(tFar, ivec2(gl_FragCoord.xy) * 2, 0).x, 0.0, 0.0, 1.0); }';

// Corners: the part of the sky over a point that is not hidden by what is near
// it on the screen (GTAO, after Jimenez et al. 2016), and the contact shadow.
const CORNERS = (q) => `
  uniform sampler2D tFar, tHalf, tSurface, tMotion; uniform vec4 uSize; uniform vec3 uKey; uniform vec2 uClip;
  ${VIEW}${NOISE}
  float farAt(vec2 uv) { return textureLod(tHalf, uv, 0.0).x; }
  void main() {
    ivec2 full = ivec2(gl_FragCoord.xy) * 2;
    vec2 uv = (vec2(full) + 0.5) * uSize.zw;
    float z = texelFetch(tFar, full, 0).x;
    vec2 shares = texelFetch(tMotion, full, 0).zw;
    pic = vec4(1.0, 1.0, z, 1.0);
    if (z > uClip.y * 0.6 || shares.x + shares.y < 0.004) return;
    vec3 n = unfold(texelFetch(tSurface, full, 0).xy), p = placeOf(uv, z);
    p += n * z * 0.0012;
    vec3 v = normalize(-p);
    float spin = speck(gl_FragCoord.xy), slip = speck(gl_FragCoord.yx + 17.0);
    // How far round to look: wider for what is further off, or it would not be seen.
    float reach = min(1.3 + 0.045 * z, 16.0), wide = min(reach / (uEye.y * z) * 0.5, 0.16);
    vec2 across = vec2(uSize.y * uSize.z, 1.0);
    if (wide * uSize.y > 2.0) {
      float open = 0.0;
      for (int s = 0; s < ${q.ao[0]}; s++) {
        float phi = (float(s) + spin) * ${(Math.PI / q.ao[0]).toFixed(5)};
        vec3 d = vec3(cos(phi), sin(phi), 0.0), side = d - dot(d, v) * v, axis = normalize(cross(d, v)), pn = n - axis * dot(n, axis);
        float len = max(length(pn), 1e-4), cosn = clamp(dot(pn, v) / len, -1.0, 1.0), g = sign(dot(side, pn)) * acos(cosn);
        vec2 rise = vec2(-1.0);
        for (int t = 0; t < ${q.ao[1]}; t++) {
          float k = (float(t) + slip) / ${q.ao[1]}.0; k = k * k * wide + 1.2 * uSize.w;
          for (int e = 0; e < 2; e++) {
            vec2 to = uv + d.xy * across * (e == 0 ? -k : k);
            vec3 w = placeOf(to, farAt(to)) - p;
            float dist = length(w), fall = clamp(1.0 - dist * dist / (reach * reach), 0.0, 1.0), h = mix(-1.0, dot(w, v) / max(dist, 1e-4), fall);
            if (e == 0) rise.x = max(rise.x, h); else rise.y = max(rise.y, h);
          }
        }
        float h0 = g + clamp(-acos(clamp(rise.x, -1.0, 1.0)) - g, -1.5708, 1.5708), h1 = g + clamp(acos(clamp(rise.y, -1.0, 1.0)) - g, -1.5708, 1.5708);
        open += len * 0.25 * (2.0 * cosn + 2.0 * (h0 + h1) * sin(g) - cos(2.0 * h0 - g) - cos(2.0 * h1 - g));
      }
      pic.x = clamp(open / ${q.ao[0]}.0, 0.0, 1.0);
    }
    float facing = dot(n, uKey);
    if (shares.x > 0.01 && facing > 0.0) {
      float run = min(0.35 + 0.03 * z, 9.0), thick = 0.25 + 0.03 * z, lit = 1.0;
      vec3 from = p + n * (0.012 + 0.0016 * z);
      for (int i = 0; i < 12; i++) {
        float k = (float(i) + spin) / 12.0;
        vec3 at = from + uKey * run * k * k;
        if (at.z > -0.05) break;
        vec2 to = onScreen(at);
        if (any(lessThan(to, vec2(0.0))) || any(greaterThan(to, vec2(1.0)))) break;
        float behind = -at.z - farAt(to);
        if (behind > 0.004 * z * (0.4 + k) && behind < thick) { lit = smoothstep(0.55, 1.0, k); break; }
      }
      pic.y = lit;
    }
  }`;
// The same evened out over its neighbours at the same depth.
const EVEN = `
  uniform sampler2D tFrom;
  void main() {
    ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(tFrom, 0) - 1;
    vec4 mid = texelFetch(tFrom, c, 0);
    vec2 sum = mid.xy; float all = 1.0, near = 14.0 / max(mid.z, 0.5);
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      if ((x == 0 && y == 0) || abs(x) + abs(y) == 4) continue;
      vec4 s = texelFetch(tFrom, clamp(c + ivec2(x, y), ivec2(0), top), 0);
      float w = max(0.0, 1.0 - abs(s.z - mid.z) * near);
      sum += s.xy * w; all += w;
    }
    pic = vec4(sum / all, mid.z, 1.0);
  }`;

// Reflections: a ray from the eye, off the surface, and along until it goes
// behind something on the screen. What it meets is read from the last finished
// picture (lamps, shots and shadows are in that as well), followed back to
// where it was then, and blurred by how rough the surface is.
const MIRROR = (q) => `
  uniform sampler2D tFar, tHalf, tSurface, tSwift, tSeen; uniform vec4 uSize; uniform float uSharp;
  ${VIEW}${NOISE}
  void main() {
    pic = vec4(0.0);
    ivec2 full = ivec2(gl_FragCoord.xy) * 2;
    vec4 s = texelFetch(tSurface, full, 0);
    float rough = s.z > 1.5 ? s.z - 2.0 : s.z, z = texelFetch(tFar, full, 0).x;
    if (rough > 0.66 || s.w < 0.006 || z > 1500.0) return;
    vec2 uv = (vec2(full) + 0.5) * uSize.zw;
    vec3 n = unfold(s.xy), p = placeOf(uv, z), v = normalize(p);
    float spin = speck(gl_FragCoord.xy), turn = 6.2832 * speck(gl_FragCoord.yx + 31.0);
    vec3 off = vec3(cos(turn), sin(turn), 0.0) * sqrt(spin) * rough * rough * 0.3;
    vec3 r = reflect(v, normalize(n + off));
    if (dot(r, n) < 0.02) return;
    float back = 1.0 - smoothstep(0.1, 0.7, r.z);
    if (back <= 0.0) return;
    p += n * (0.02 + 0.003 * z);
    float first = 0.10 + 0.012 * z, t = first * (0.4 + spin), was = 0.0, hit = -1.0;
    for (int i = 0; i < ${q.ssr}; i++) {
      vec3 at = p + r * t;
      if (at.z > -0.2) break;
      vec2 to = onScreen(at);
      if (any(lessThan(to, vec2(0.0))) || any(greaterThan(to, vec2(1.0)))) break;
      float behind = -at.z - textureLod(tHalf, to, 0.0).x;
      if (behind > 0.0 && behind < (t - was) * 1.3 + 0.3) { hit = t; break; }
      was = t; t *= ${(1 + 6.4 / q.ssr).toFixed(3)};
    }
    if (hit < 0.0) return;
    float a = was, b = hit;
    for (int i = 0; i < 5; i++) { float m = (a + b) * 0.5; vec3 at = p + r * m; if (-at.z - textureLod(tHalf, onScreen(at), 0.0).x > 0.0) b = m; else a = m; }
    vec3 end = p + r * b;
    vec2 to = onScreen(end);
    float gap = abs(-end.z - textureLod(tHalf, to, 0.0).x);
    vec2 from = to - uEye.zw * 0.5 - textureLod(tSwift, to, 0.0).xy, edge = min(from, 1.0 - from) * vec2(9.0, 7.0);
    float sure = back * clamp(edge.x, 0.0, 1.0) * clamp(edge.y, 0.0, 1.0) * (1.0 - smoothstep(0.42, 0.66, rough)) * (1.0 - smoothstep(0.3, 1.0, gap / (0.4 + 0.03 * z + 0.12 * b)));
    if (sure <= 0.0) return;
    // A rough surface sees a lamp as a wide dim glow: few rays meet it, so none may count for much.
    float spot = rough * rough * 1.6 * b / (-end.z * uEye.y) * uSharp;
    pic = vec4(min(textureLod(tSeen, from, clamp(log2(1.0 + spot), 0.0, 6.0)).rgb, mix(24.0, 1.6, smoothstep(0.12, 0.42, rough))) * sure, sure);
  }`;

// The air: what the light meets on its way to the eye. Each step along the way
// adds the mist's own light, and the key light's where that gets to.
const AIR = (q) => `
  uniform sampler2D tFar, tWide; uniform vec4 uSize; uniform mat4 uToWide; uniform vec3 uKey, uMist, uBeam; uniform vec2 uThick; uniform vec4 uUp;
  ${VIEW}${NOISE}
  void main() {
    ivec2 full = ivec2(gl_FragCoord.xy) * 2;
    vec2 uv = (vec2(full) + 0.5) * uSize.zw;
    float z = min(texelFetch(tFar, full, 0).x, 420.0);
    vec3 way = placeOf(uv, 1.0); float slant = length(way), end = z * slant, toward = dot(way / slant, uKey);
    // Light is mostly scattered on ahead: brightest looking towards where it comes from.
    float g = 0.62, glow = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * toward, 1.5) * 0.12 + 0.02;
    vec3 sum = vec3(0.0); float left = 1.0, spin = speck(gl_FragCoord.xy), was = 0.0;
    for (int i = 0; i < ${q.air}; i++) {
      float k = (float(i) + 1.0) / ${q.air}.0, to = end * k * k, at = mix(was, to, spin);
      vec4 m = uToWide * vec4(way * (at / slant), 1.0);
      float lit = 1.0;
      if (uThick.y > 0.0 && all(greaterThan(m.xyz, vec3(0.0))) && all(lessThan(m.xyz, vec3(1.0)))) lit = mix(1.0, step(m.z - 0.002, textureLod(tWide, m.xy, 0.0).x), uThick.y);
      // It lies low: thinner the higher.
      float pass = exp(-uThick.x * exp(-max(0.0, dot(way, uUp.xyz) * at / slant + uUp.w) * 0.016) * (to - was));
      sum += left * (1.0 - pass) * (uMist + uBeam * glow * lit);
      left *= pass; was = to;
    }
    pic = vec4(sum, left);
  }`;

const JOIN = (q) => `
  uniform sampler2D tColour, tSurface, tMotion, tFar, tCorners, tMirror, tAir, tNear, tWide; uniform samplerCube tEnv;
  uniform mat4 uToNear, uToWide; uniform vec4 uSize, uMaps; uniform vec3 uKey; uniform mat3 uWorld;
  uniform float uShade, uCorner, uMirror, uEnv, uEnvTop, uRim; uniform vec4 uTalk, uTalkFrom;
  ${VIEW}${NOISE}${LUMA}${LAMP_GL}
  // How much of the key light gets to q, in a map's own space. texel, deep: a
  // texel's size there, and how many units from its front to its back.
  float reaches(sampler2D map, vec3 q, float texel, float deep, float across, float turn) {
    float r = 1.4 * texel;
    ${q.wide ? `
    // The further off what hides the light, the wider the edge of its shadow.
    float sum = 0.0, n = 0.0;
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 2.39996 + turn, d = sqrt((float(i) + 0.5) / 6.0) * max(3.0 * texel, 0.5 / across);
      float z = textureLod(map, q.xy + vec2(cos(a), sin(a)) * d, 0.0).x;
      if (z < q.z) { sum += z; n++; }
    }
    if (n < 0.5) return 1.0;
    r = clamp((q.z - sum / n) * deep * 0.022 / across, 1.1 * texel, 14.0 * texel);` : ''}
    float lit = 0.0;
    for (int i = 0; i < ${q.soft}; i++) {
      float a = float(i) * 2.39996 + turn, d = sqrt((float(i) + 0.5) / ${q.soft}.0) * r;
      lit += step(q.z, textureLod(map, q.xy + vec2(cos(a), sin(a)) * d, 0.0).x);
    }
    return lit / ${q.soft}.0;
  }
  float inside(vec3 q) { vec3 e = min(q, 1.0 - q); return clamp(min(e.x, e.y) * 14.0, 0.0, 1.0) * step(0.0, e.z); }
  void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    vec4 surface = texelFetch(tSurface, c, 0), motion = texelFetch(tMotion, c, 0);
    vec3 col = texelFetch(tColour, c, 0).rgb;
    float z = texelFetch(tFar, c, 0).x;
    // The half-size passes, from the four looks nearest here that are as far off.
    vec2 h = gl_FragCoord.xy * 0.5 - 0.25, f = fract(h);
    ivec2 b = ivec2(floor(h)), top = textureSize(tCorners, 0) - 1;
    vec2 corner = vec2(0.0); vec4 mirror = vec4(0.0), air = vec4(0.0); float all = 0.0;
    for (int i = 0; i < 4; i++) {
      ivec2 o = ivec2(i & 1, i >> 1), at = clamp(b + o, ivec2(0), top);
      vec3 k = texelFetch(tCorners, at, 0).xyz;
      float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02;
      w /= 0.002 + abs(k.z - z) / z;
      corner += k.xy * w; all += w;
      ${q.ssr ? 'mirror += texelFetch(tMirror, at, 0) * w;' : ''}
      ${q.air ? 'air += texelFetch(tAir, at, 0) * w;' : ''}
    }
    corner /= all; mirror /= all; air /= all;
    vec3 n = unfold(surface.xy), p = placeOf(vUv, z), v = normalize(-p);
    if (motion.z > 0.004) {
      float slant = 1.0 - clamp(dot(n, uKey), 0.0, 1.0), lit = 1.0, turn = 6.2832 * speck(gl_FragCoord.xy);
      vec3 near = (uToNear * vec4(p + n * uMaps.x * (1.0 + 2.5 * slant), 1.0)).xyz;
      float k = inside(near);
      if (k < 1.0) {
        vec3 wide = (uToWide * vec4(p + n * uMaps.y * (0.8 + 2.0 * slant), 1.0)).xyz;
        float e = inside(wide);
        if (e > 0.0) lit = mix(1.0, reaches(tWide, wide, 1.0 / float(textureSize(tWide, 0).x), uMaps.w, uMaps.y * float(textureSize(tWide, 0).x), turn), e);
      }
      if (k > 0.0) lit = mix(lit, reaches(tNear, near, 1.0 / float(textureSize(tNear, 0).x), uMaps.z, uMaps.x * float(textureSize(tNear, 0).x), turn), k);
      lit = min(lit, corner.y);
      col *= 1.0 - motion.z * (1.0 - lit) * uShade;
    }
    if (motion.w > 0.004) {
      // Light that gets into a corner bounces about in it: it is not as dark as it is hidden.
      float o = corner.x; o = mix(o, o * (o * (o * 0.55 - 0.75) + 1.2), 0.5);
      col *= 1.0 - motion.w * (1.0 - clamp(o, 0.0, 1.0)) * uCorner;
    }
    ${q.ssr ? `
    if (mirror.a > 0.003 && surface.w > 0.004) {
      // In place of what the probe gave: the same share of light, from what is really there.
      float rough = surface.z > 1.5 ? surface.z - 2.0 : surface.z, nv = clamp(dot(n, v), 0.0, 1.0), a = min((1.0 - rough) * (1.0 - rough), exp2(-9.28 * nv)) * (1.0 - rough) + (0.0425 - 0.0275 * rough);
      float share = clamp(surface.w * (1.04 * -a + 1.04 - 0.572 * rough) + (1.04 * a - 0.04 + 0.022 * rough) * min(1.0, surface.w * 25.0), 0.0, 1.0);
      vec3 r = uWorld * normalize(mix(reflect(-v, n), n, rough * rough * rough * rough));
      vec3 had = textureLod(tEnv, r, uEnvTop * rough * (2.0 - rough)).rgb * uEnv;
      col = max(col + (mirror.rgb - had * mirror.a) * share * uMirror, col * 0.25);
    }` : ''}
    if (surface.z > 1.5) {
      // The mech's edges, in the light of the sky behind it: where what is next
      // to here is farther off, and most of all on what looks up.
      float one = uSize.y / (2.0 * z * uEye.y), r = clamp(0.03 * one, 1.0, 3.0); vec2 to = vec2(0.0); float open = 0.0;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a));
        float g = smoothstep(0.25, 0.9, texelFetch(tFar, clamp(c + ivec2(round(d * r)), ivec2(0), ivec2(uSize.xy) - 1), 0).x - z);
        to += d * g; open += g;
      }
      float edge = min(1.0, max(length(to) / 2.4, open * 0.1)), turned = 1.0 - clamp(dot(n, v), 0.0, 1.0);
      vec3 face = uWorld * n, side = uWorld * vec3(to / max(length(to), 0.001), 0.0), from = uWorld * normalize(n * 0.5 - v);
      from.y = abs(from.y) * 0.7 + 0.25;
      float up = clamp(side.y * 0.55 + 0.45, 0.0, 1.0), lit = edge * up * up * (0.55 + 0.9 * turned) + turned * turned * (0.3 + 0.3 * face.y);
      col += textureLod(tEnv, normalize(from), uEnvTop * 0.6).rgb * uEnv * uRim * lit * (0.4 + 0.6 * clamp(corner.x, 0.0, 1.0));
    }
    if (uLampN > 0) {
      // What flares up near here. How light a thing is by itself nobody has kept:
      // it is guessed at from how it looks, as part grey and part its own colour.
      float rough = surface.z > 1.5 ? surface.z - 2.0 : surface.z, a2 = max(rough * rough * rough * rough, 0.004), high = max(col.r, max(col.g, col.b));
      vec3 skin = mix(vec3(0.16), 0.42 * col / (high + 0.03), 0.6), on = vec3(0.0), off = vec3(0.0);
      for (int i = 0; i < uLampN; i++) {
        vec3 d = uLamp[i].xyz - p; float q = dot(d, d) / (uLamp[i].w * uLamp[i].w);
        if (q >= 1.0) continue;
        d = normalize(d); vec3 l = uLampOf[i] * lampFall(q); float nl = dot(n, d), nh = max(dot(n, normalize(d + v)), 0.0), e = nh * nh * (a2 - 1.0) + 1.0;
        on += l * max(nl * 0.85 + 0.15, 0.0); off += l * min(a2 / (12.57 * e * e), 6.0) * clamp(nl * 4.0, 0.0, 1.0);
      }
      vec3 more = (on * skin + off * max(surface.w, 0.04)) * (0.35 + 0.65 * clamp(corner.x, 0.0, 1.0));
      col += more / (1.0 + max(more.r, max(more.g, more.b)) * 0.4);     // right beside it a wall is bright, not white
    }
    if (uTalkFrom.w > 0.0) {
      // On whoever speaks: round them to uTalk.w, gone at twice that. Least on what is bright already.
      float on = 1.0 - smoothstep(1.0, 2.0, length(p - uTalk.xyz) / uTalk.w), turned = clamp(0.4 + 0.6 * dot(n, uTalkFrom.xyz), 0.0, 1.0), high = max(col.r, max(col.g, col.b));
      col += (col + 0.012) * vec3(1.05, 1.0, 0.93) * uTalkFrom.w * on * turned * turned / (1.0 + 2.5 * high);
    }
    ${q.air ? 'col = col * air.a + air.rgb;' : ''}
    pic = vec4(any(isnan(col)) ? vec3(0.0) : clamp(col, 0.0, 400.0), 1.0);
  }`;

// Temporal anti-aliasing, up to the finished picture's size.
const SETTLE = `
  uniform sampler2D tLit, tLight, tFar, tSwift, tWas, tWasLight, tWasHeld; uniform vec4 uIn, uOut; uniform vec2 uJitter; uniform float uFresh, uZoom;
  layout(location = 1) out highp vec4 light;
  layout(location = 2) out highp vec4 held;                // how surely a thin line runs here, and how far off this is
  float most(vec3 c) { return max(c.r, max(c.g, c.b)); }
  // Averaged so that one blinding look among many does not outweigh the rest.
  vec3 squash(vec3 c) { return c / (1.0 + 0.35 * most(c)); }
  vec3 unsquash(vec3 c) { return c / max(1.0 - 0.35 * most(c), 0.004); }
  vec3 apart(vec3 c) { return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
  vec3 whole(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
  // The last picture at uv, kept sharp (Catmull-Rom, in five looks).
  vec3 before(vec2 uv) {
    vec2 at = uv * uOut.xy, c = floor(at - 0.5) + 0.5, f = at - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2, t0 = (c - 1.0) * uOut.zw, t3 = (c + 2.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw;
    vec4 s = vec4(textureLod(tWas, vec2(t12.x, t0.y), 0.0).rgb, 1.0) * (w12.x * w0.y) + vec4(textureLod(tWas, vec2(t0.x, t12.y), 0.0).rgb, 1.0) * (w0.x * w12.y)
      + vec4(textureLod(tWas, t12, 0.0).rgb, 1.0) * (w12.x * w12.y) + vec4(textureLod(tWas, vec2(t3.x, t12.y), 0.0).rgb, 1.0) * (w3.x * w12.y) + vec4(textureLod(tWas, vec2(t12.x, t3.y), 0.0).rgb, 1.0) * (w12.x * w3.y);
    return max(s.rgb / s.a, 0.0);
  }
  void main() {
    vec2 at = vUv * uIn.xy + uJitter;
    ivec2 c = ivec2(floor(at)), top = ivec2(uIn.xy) - 1, near = c;
    vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0); vec4 glow = vec4(0.0), low = vec4(1e4), high = vec4(0.0); float all = 0.0, bare = 0.0, z = 1e9, y9[9];
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 p = clamp(c + ivec2(x, y), ivec2(0), top);
      vec2 d = (vec2(c + ivec2(x, y)) + 0.5 - at) * uZoom;
      float w = exp(-2.29 * dot(d, d));
      vec3 s = apart(squash(texelFetch(tLit, p, 0).rgb));
      vec4 g = texelFetch(tLight, p, 0); g.rgb = squash(g.rgb);
      sum += s * w; glow += g * w; all += w; bare += (s.x + 0.002) * (1.0 - g.a) * w; y9[(y + 1) * 3 + x + 1] = s.x;
      m1 += s; m2 += s * s; low = min(low, g); high = max(high, g);
      float q = texelFetch(tFar, p, 0).x;
      if (q < z) { z = q; near = p; }
    }
    sum /= all; glow /= all; bare /= all; m1 /= 9.0; m2 /= 9.0;
    vec2 move = texelFetch(tSwift, near, 0).xy, from = vUv - move;
    float gone = any(lessThan(from, vec2(0.0))) || any(greaterThan(from, vec2(1.0))) ? 1.0 : uFresh, rush = length(move * uOut.xy);
    vec3 was = apart(squash(before(from)));
    // What was there is only believed as far as it is like what is round here now.
    vec3 dev = sqrt(max(m2 - m1 * m1, 0.0)) * mix(1.25, 0.95, clamp(rush * 0.04, 0.0, 1.0)) + 0.0015, off = was - m1, past = abs(off / dev);
    // But a line thinner than a pixel is there in some frames and not in others:
    // where one was seen lately, on this same surface, it is believed.
    vec2 last = textureLod(tWasHeld, from, 0.0).xy;
    bool same = abs(last.y - z) < 0.12 * z + 4.0;
    float mine = y9[4], like[9];
    for (int i = 0; i < 9; i++) like[i] = abs(y9[i] - mine) < 0.12 * max(y9[i], mine) + 0.004 ? 1.0 : 0.0;
    float solid = max(max(like[0] * like[1] * like[3], like[1] * like[2] * like[5]), max(like[3] * like[6] * like[7], like[5] * like[7] * like[8]));
    float hold = gone > 0.5 || !same ? 0.0 : max(last.x * 0.85 - 0.04, 0.0);
    if (solid < 0.5 && mine > m1.x + 0.02) hold = 1.0;
    held = vec4(hold, z, 0.0, 1.0);
    float out_ = max(past.x, max(past.y, past.z));
    if (out_ > 1.0) was = mix(m1 + off / out_, was, hold * 0.7);
    float k = max(gone, clamp(all, 0.25, 1.0) * mix(0.07, 0.11, clamp(rush * 0.02, 0.0, 1.0)));
    if (last.y < z * 0.92 - 2.0) k = max(k, 0.55);           // something has just gone from in front of this
    was = mix(was, sum, k);
    pic = vec4(unsquash(clamp(whole(was), 0.0, 2.84)), 1.0);
    // Smoke is to cover what is bright behind it, not a plain share of the pixel:
    // or a white floor behind smoke is a line round whatever stands before both.
    glow.a = clamp(1.0 - bare / (was.x + 0.002), low.a, high.a);
    // The light over it is either on the screen or on what it lies over, whichever
    // it is more like, and is hardly held on to.
    vec4 lit = textureLod(tWasLight, vUv, 0.0), going = textureLod(tWasLight, from, 0.0); lit.rgb = squash(lit.rgb); going.rgb = squash(going.rgb);
    if (dot(abs(going - glow), vec4(1.0)) < dot(abs(lit - glow), vec4(1.0))) lit = going;
    glow = mix(clamp(lit, low, high), glow, max(uFresh, 0.4));
    light = vec4(unsquash(clamp(glow.rgb, 0.0, 2.84)), glow.a);
  }`;

// The fastest move in each tile of the picture, then in its neighbours' as well.
const TILE = 16;
const TILES = `
  uniform sampler2D tSwift; uniform vec4 uIn;
  void main() {
    ivec2 b = ivec2(gl_FragCoord.xy) * ${TILE}, top = ivec2(uIn.xy) - 1; vec2 best = vec2(0.0); float most = 0.0;
    for (int y = 1; y < ${TILE}; y += 2) for (int x = 1; x < ${TILE}; x += 2) { vec3 s = texelFetch(tSwift, min(b + ivec2(x, y), top), 0).xyz; vec2 v = s.xy * s.z * uIn.xy; float l = dot(v, v); if (l > most) { most = l; best = v; } }
    pic = vec4(best * uIn.zw, 0.0, 1.0);
  }`;
const ROUND = `
  uniform sampler2D tFrom; uniform vec4 uIn;
  void main() {
    ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(tFrom, 0) - 1; vec2 best = vec2(0.0); float most = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 v = texelFetch(tFrom, clamp(c + ivec2(x, y), ivec2(0), top), 0).xy; float l = dot(v * uIn.xy, v * uIn.xy); if (l > most) { most = l; best = v; } }
    pic = vec4(best, 0.0, 1.0);
  }`;
// Motion blur (after McGuire et al. 2012), and the light laid over it.
const BLUR = (q) => `
  uniform sampler2D tPic, tLight, tRound, tSwift, tFar; uniform vec4 uIn, uOut; uniform float uOpen, uMost;
  ${NOISE}
  // How far something runs while the shutter is open. A slow drift is left sharp.
  float speed(ivec2 p) { vec3 s = texelFetch(tSwift, p, 0).xyz; return clamp(length(s.xy * uOut.xy) * s.z * uOpen - 2.0, 0.0, uMost); }
  void main() {
    vec4 mid = textureLod(tPic, vUv, 0.0);
    vec3 col = mid.rgb;
    ${q.blur ? `
    // Nothing evens out noise after this, so there is next to none: the looks lie close enough together.
    float spin = 0.5 + (speck(gl_FragCoord.xy) - 0.5) * 0.3;
    vec2 v = textureLod(tRound, vUv * uIn.xy / ${TILE}.0 / vec2(textureSize(tRound, 0)), 0.0).xy * uOpen;
    float full = length(v * uOut.xy), len = min(full - 2.0, uMost);
    if (len > 0.7) {
      v *= len / full;
      ivec2 top = ivec2(uIn.xy) - 1, here = clamp(ivec2(vUv * uIn.xy), ivec2(0), top);
      float zc = texelFetch(tFar, here, 0).x, own = speed(here), all = 1.0 / max(own, 1.0);
      col *= all;
      for (int i = 0; i < ${q.blur}; i++) {
        float t = (float(i) + spin) / ${q.blur}.0 - 0.5, d = abs(t) * len;
        vec2 uv = vUv + v * t;
        ivec2 p = clamp(ivec2(uv * uIn.xy), ivec2(0), top);
        float zs = texelFetch(tFar, p, 0).x, theirs = speed(p), ext = 0.4 + 0.03 * min(zc, zs);
        // In front of here and passing over it, or behind and seen as this itself passes.
        float front = clamp(1.0 - (zs - zc) / ext, 0.0, 1.0), behind = clamp(1.0 - (zc - zs) / ext, 0.0, 1.0);
        float w = front * clamp(1.0 - 2.0 * d / max(theirs, 0.5), 0.0, 1.0) + behind * clamp(1.0 - 2.0 * d / max(own, 0.5), 0.0, 1.0)
          + 2.0 * (1.0 - smoothstep(0.95 * theirs * 0.5, 1.05 * theirs * 0.5 + 0.01, d)) * (1.0 - smoothstep(0.95 * own * 0.5, 1.05 * own * 0.5 + 0.01, d));
        col += textureLod(tPic, uv, 0.0).rgb * w; all += w;
      }
      col /= all;
    }` : ''}
    vec4 light = textureLod(tLight, vUv, 0.0);
    pic = vec4(col * (1.0 - clamp(light.a, 0.0, 1.0)) + light.rgb, 1.0);
  }`;

// Depth of field. How far out of focus something this far off is, in pixels of
// the finished picture: more than 0 beyond what is sharp, less before it.
const DISC = `
  uniform vec4 uFocus;       // the nearest that is sharp, the farthest; the most beyond, the most before
  float disc(float z) { return z > uFocus.y ? uFocus.z * (1.0 - uFocus.y / z) : z < uFocus.x ? -min(uFocus.w, 2.0 * uFocus.w * (uFocus.x / max(z, 0.1) - 1.0)) : 0.0; }
`;
// Half the size, and with each point its disc, in this one's own pixels. What
// is not as far out of focus as the middle is left out, or a sharp edge would
// spread into what is behind it.
const WELL = `
  uniform sampler2D tPic, tFar; uniform vec4 uOut; ${DISC}
  void main() {
    float mid = disc(textureLod(tFar, vUv, 0.0).x), all = 0.0;
    vec3 col = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 uv = vUv + (vec2(i & 1, i >> 1) - 0.5) * uOut.zw;
      float w = 1.0 / (1.0 + 4.0 * abs(disc(textureLod(tFar, uv, 0.0).x) - mid));
      col += min(textureLod(tPic, uv, 0.0).rgb, vec3(40.0)) * w; all += w;
    }
    pic = vec4(col / all, mid * 0.5);
  }`;
// What each point sees through the open lens, looked for on a spiral. a: how
// much of it is covered by something in front that is out of focus itself.
const THROUGH = (q) => `
  uniform sampler2D tWell; uniform float uFore;
  const float N = ${q.lens}.0;
  void main() {
    vec2 one = 1.0 / vec2(textureSize(tWell, 0));
    vec4 mid = textureLod(tWell, vUv, 0.0);
    float own = max(mid.a, 0.0), r = abs(mid.a);
    if (uFore > 0.4) for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854, d = uFore * ((i & 1) == 0 ? 0.9 : 0.5);
      r = max(r, -textureLod(tWell, vUv + vec2(cos(a), sin(a)) * d * one, 0.0).a);
    }
    if (r < 0.3) { pic = vec4(mid.rgb, 0.0); return; }
    vec3 back = vec3(0.0), front = vec3(0.0);
    float backs = 0.0, fronts = 0.0, cover = 0.0;
    if (mid.a > -0.3) { back = mid.rgb * 0.5; backs = 0.5; }
    for (int i = 0; i < ${q.lens}; i++) {
      float d = sqrt((float(i) + 0.5) / N) * r, a = float(i) * 2.39996;
      vec4 s = textureLod(tWell, vUv + vec2(cos(a), sin(a)) * d * one, 0.0);
      float f = -s.a, w = f > 0.3 ? clamp(f - d + 0.7, 0.0, 1.0) : 0.0;
      front += s.rgb * w; fronts += w; cover += w * r * r / (N * max(f * f, 0.25));
      // Behind: what is farther spreads here no wider than this is itself out of focus.
      w = mid.a < -0.3 ? step(f, 0.3) : s.a > 0.2 ? clamp(min(s.a, own) - d + 0.7, 0.0, 1.0) : 0.0;
      back += s.rgb * w; backs += w;
    }
    cover = clamp(cover, 0.0, 1.0);
    vec3 fore = fronts > 0.0 ? front / fronts : mid.rgb;
    pic = vec4(own < 0.3 && mid.a > -0.3 || backs <= 0.0 ? fore : mix(back / backs, fore, cover), cover);
  }`;
// Laid over what is sharp. The edge of what is in focus is as fine as ever: it
// is told at the full size, and nothing of what is sharp is mixed in with what
// is not.
const LAID = `
  uniform sampler2D tPic, tFar, tWell, tLens; uniform vec4 uIn; uniform float uGap; ${DISC}
  void main() {
    vec3 col = textureLod(tPic, vUv, 0.0).rgb;
    float c = disc(textureLod(tFar, vUv, 0.0).x);
    if (c > 0.0) for (int i = 0; i < 4; i++) c = min(c, max(0.0, disc(textureLod(tFar, vUv + (i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.0) : vec2(0.0, float(i) * 2.0 - 5.0)) * uIn.zw, 0.0).x)));
    float out_ = smoothstep(0.5, 2.0, abs(c)), all = 0.0, cover = 0.0;
    // As wide apart as the samples were, or a bright dot is a ring of dots where there are few.
    vec2 one = max(1.0, abs(c) * uGap) / vec2(textureSize(tLens, 0));
    vec3 soft = vec3(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 uv = vUv + vec2(x, y) * one;
      vec4 s = textureLod(tLens, uv, 0.0);
      float k = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0), w = k * (abs(textureLod(tWell, uv, 0.0).a) > 0.3 || out_ < 0.01 ? 1.0 : 0.01);
      soft += s.rgb * w; all += w; cover += s.a * k / 16.0;
    }
    pic = vec4(mix(col, soft / all, max(out_, cover)), 1.0);
  }`;

const DOWN = `
  uniform sampler2D tFrom; uniform vec2 uStep; uniform float uFirst; ${LUMA}
  vec3 at(float x, float y) { return textureLod(tFrom, vUv + vec2(x, y) * uStep, 0.0).rgb; }
  void main() {
    vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0), d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0), g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
    vec3 j = at(-1.0, 1.0), k = at(1.0, 1.0), l = at(-1.0, -1.0), m = at(1.0, -1.0);
    vec3 q0 = (j + k + l + m) * 0.25, q1 = (a + b + d + e) * 0.25, q2 = (b + c + e + f) * 0.25, q3 = (d + e + g + h) * 0.25, q4 = (e + f + h + i) * 0.25;
    if (uFirst > 0.5) {
      // A single blinding pixel is not to swell into a flickering ball of light.
      vec5_ w; w.a = 0.5 / (1.0 + dot(q0, LUMA)); w.b = 0.125 / (1.0 + dot(q1, LUMA)); w.c = 0.125 / (1.0 + dot(q2, LUMA)); w.d = 0.125 / (1.0 + dot(q3, LUMA)); w.e = 0.125 / (1.0 + dot(q4, LUMA));
      vec3 col = (q0 * w.a + q1 * w.b + q2 * w.c + q3 * w.d + q4 * w.e) / (w.a + w.b + w.c + w.d + w.e);
      // Everything spills a little, and what is brighter than white the most.
      pic = vec4(col * mix(0.06, 1.0, smoothstep(0.7, 2.2, max(col.r, max(col.g, col.b)))), 1.0);
    } else pic = vec4(q0 * 0.5 + (q1 + q2 + q3 + q4) * 0.125, 1.0);
  }`.replace('uniform sampler2D tFrom;', 'struct vec5_ { float a, b, c, d, e; }; uniform sampler2D tFrom;');
const UP = `
  uniform sampler2D tFrom; uniform vec2 uStep; uniform float uGain;
  void main() {
    vec2 s = uStep; vec3 c = textureLod(tFrom, vUv, 0.0).rgb * 4.0;
    c += (textureLod(tFrom, vUv + vec2(s.x, 0.0), 0.0).rgb + textureLod(tFrom, vUv - vec2(s.x, 0.0), 0.0).rgb + textureLod(tFrom, vUv + vec2(0.0, s.y), 0.0).rgb + textureLod(tFrom, vUv - vec2(0.0, s.y), 0.0).rgb) * 2.0;
    c += textureLod(tFrom, vUv + s, 0.0).rgb + textureLod(tFrom, vUv - s, 0.0).rgb + textureLod(tFrom, vUv + vec2(s.x, -s.y), 0.0).rgb + textureLod(tFrom, vUv + vec2(-s.x, s.y), 0.0).rgb;
    pic = vec4(c / 16.0 * uGain, 1.0);
  }`;
// The eye: how bright the picture is now (y), and what it has got used to (x).
const EYE = `
  uniform sampler2D tFrom, tWas; uniform vec2 uRate; ${LUMA}
  void main() {
    float s = 0.0, n = 0.0;
    for (int y = 0; y < 6; y++) for (int x = 0; x < 8; x++) {
      vec2 uv = (vec2(x, y) + 0.5) / vec2(8.0, 6.0); float w = 1.2 - length(uv - 0.5);
      s += log(max(dot(textureLod(tFrom, uv, 0.0).rgb, LUMA), 0.002)) * w; n += w;
    }
    float now = s / n; vec2 was = texelFetch(tWas, ivec2(0), 0).xy;
    pic = vec4(mix(was, vec2(now), uRate), 0.0, 1.0);
  }`;
// The merged picture, half size and in mip levels, for the next frame's reflections.
const COPY = 'uniform sampler2D tFrom; void main() { pic = vec4(min(textureLod(tFrom, vUv, 0.0).rgb, 48.0), 1.0); }';

const FINISH = `
  uniform sampler2D tPic, tGlow, tBloom, tEye; uniform highp sampler2D tDepth;
  uniform float uTime, uBlur, uFringe, uVignette, uGrain, uHurt, uFlash, uFade, uHaze, uAspect, uNear, uFar, uExposure, uBloom, uSpread, uSharpen;
  uniform vec2 uHorizon; uniform vec4 uOut; uniform vec3 uCool, uWarm;
  uniform vec4 uHeat[${HEAT}]; uniform float uWaver, uHeatZ;       // where on screen, how wide, how strong; and how far off
  ${LUMA}
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // How far off what is drawn at uv is.
  float away(vec2 uv) { float z = textureLod(tDepth, uv, 0.0).x; return uNear * uFar / (uFar - z * (uFar - uNear)); }
  // Film's answer to light: the ACES reference curve (Hill's fit), as three.js has it.
  vec3 film(vec3 c) {
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
  }
  vec3 look(vec2 uv) { return textureLod(tPic, uv, 0.0).rgb; }
  // How far the hot air may move what is at uv: only what is some way behind the
  // mech, and nothing that is itself light (its own ribbons, a shot, a mark).
  float loose(vec2 uv) { vec4 g = textureLod(tGlow, uv, 0.0); return smoothstep(1.5, 9.0, away(uv) - uHeatZ) * (1.0 - smoothstep(0.04, 0.2, max(g.a, dot(g.rgb, vec3(0.3333))))); }
  void main() {
    vec2 d = vUv - 0.5;
    float r2 = dot(d, d);
    // The heat haze: how far under the horizon this is, and how far off.
    vec2 at = vUv;
    float mirage = 0.0, below = 0.0, horizon = 0.5;
    if (uHaze > 0.001) {
      horizon = uHorizon.x + uHorizon.y * (vUv.x - 0.5);
      below = horizon - vUv.y;
      float far = smoothstep(120.0, 700.0, away(vUv));
      float k = uHaze * far * exp(-max(below, 0.0) * 14.0) * smoothstep(-0.012, 0.0, below);
      // Rising ripples, finer across than up, each its own way.
      float x = vUv.x * uAspect, t = uTime;
      float w1 = sin(vUv.y * 520.0 - t * 6.0 + sin(x * 41.0 + t * 1.6) * 2.2);
      float w2 = sin(vUv.y * 330.0 - t * 4.3 + sin(x * 27.0 - t * 1.2) * 3.0 + x * 70.0);
      at += vec2(w1 * 0.55 + w2 * 0.45, (w2 - w1) * 0.35) * k * 0.0024;
      // Nothing near is pulled into what is far off.
      at = mix(vUv, at, smoothstep(120.0, 700.0, away(at)));
      // The mirage: in a thin band just under the horizon, the sky over it.
      mirage = uHaze * far * smoothstep(0.0, 0.004, below) * (1.0 - smoothstep(0.008, 0.024, below)) * (0.55 + 0.45 * w2);
    }
    // The air behind the thrusters, over what is some way beyond them. It moves the
    // picture up and down, so that what stands upright (the mech's drop line) stays so.
    if (uWaver > 0.001) {
      vec2 q = vec2(vUv.x * uAspect, vUv.y); float hot = 0.0;
      for (int i = 0; i < ${HEAT - 1}; i++) {
        vec4 a = uHeat[i], b = uHeat[i + 1]; vec2 ab = b.xy - a.xy, aq = q - a.xy;
        float h = clamp(dot(aq, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0), g = length(aq - ab * h) / max(mix(a.z, b.z, h), 1e-4);
        hot = max(hot, mix(a.w, b.w, h) * (1.0 - smoothstep(0.25, 1.0, g)));
      }
      hot *= uWaver;
      if (hot > 0.002) hot *= loose(vUv);
      if (hot > 0.002) {
        float t = uTime, one = 1.0 / max(uHeat[1].z, 1e-3);
        vec2 r = q * one;
        float w1 = sin(r.y * 9.0 + t * 31.0 + sin(r.x * 5.0 + t * 9.0) * 1.7), w2 = sin(r.x * 8.0 - r.y * 5.0 + t * 23.0 + sin(r.y * 4.0 - t * 7.0) * 2.1);
        vec2 to = at + vec2(w1 * 0.12 / uAspect, w1 * 0.55 + w2 * 0.45) * hot * uHeat[1].z * 0.05;
        // Nor is any of that pulled into it.
        at = mix(at, to, loose(to));
      }
    }
    // The lens parts the colours a little towards the edges, more at speed.
    vec2 part = d * uFringe * (1.0 + uBlur * 2.0) * r2 * 4.0;
    vec3 col = look(at);
    // Sharpened by how much room there is for it, so nothing rings.
    vec3 n = look(at + vec2(0.0, uOut.w)), s = look(at - vec2(0.0, uOut.w)), e = look(at + vec2(uOut.z, 0.0)), w = look(at - vec2(uOut.z, 0.0));
    vec3 lo = min(col, min(min(n, s), min(e, w))), hi = max(col, max(max(n, s), max(e, w)));
    vec3 amt = sqrt(clamp(min(lo, max(1.6 - hi, 0.0)) / max(hi, 1e-4), 0.0, 1.0)) * -uSharpen;
    col = max((col + (n + s + e + w) * amt) / (1.0 + 4.0 * amt), 0.0);
    col.r += look(at - part).r - look(at).r; col.b += look(at + part).b - look(at).b;
    if (mirage > 0.001) col = mix(col, look(vec2(at.x, horizon + below * 1.3 + 0.002)), clamp(mirage * 0.6, 0.0, 0.6));
    col = max(col, 0.0) + textureLod(tBloom, at, 0.0).rgb * uSpread * uBloom;
    // The eye is dazzled coming out into the light and blind going in from it, for a moment.
    vec2 eye = texelFetch(tEye, ivec2(0), 0).xy;
    col *= clamp(exp((eye.y - eye.x) * 0.2), 0.86, 1.25);
    col *= 1.0 - uVignette * smoothstep(0.12, 0.62, r2);
    col += vec3(1.6, 0.12, 0.08) * uHurt * smoothstep(0.08, 0.5, r2);
    col = mix(col, vec3(4.0), uFlash);
    col *= uFade * uExposure / 0.6;
    // The dark of the picture leans one way and the bright of it the other.
    float y = dot(col, LUMA); col *= mix(uCool, uWarm, smoothstep(0.02, 0.7, y));
    // Each colour on its own goes to white too soon, and changes on the way: a part is kept by the whole's curve.
    vec3 each = film(col); float top = max(col.r, max(col.g, col.b)), whole = film(vec3(top)).g;
    vec3 kept = col / max(top, 1e-5) * whole;
    col = mix(each, kept, 0.18 * (1.0 - smoothstep(0.75, 1.0, whole)));
    float grain = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 911.0) - 0.5;
    col += grain * uGrain * (0.25 + sqrt(max(y, 0.0))) * (1.0 - whole * 0.7) * uFade;
    col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
    // Under what eight bits can tell apart: no bands in a dark sky.
    col += (hash(gl_FragCoord.yx + 71.0 + fract(uTime * 3.7) * 577.0) + hash(gl_FragCoord.xy + 13.0) - 1.0) / 255.0;
    pic = vec4(col, 1.0);
  }`;

// One of the pictures on the way, as it is, for looking into (post.show = 'corners').
const SHOW = `
  uniform sampler2D tFrom; uniform samplerCube tCube; uniform float uKind;
  void main() {
    vec4 s = textureLod(tFrom, vUv, 0.0);
    if (uKind == 1.0) s.rgb = vec3(fract(s.x * 0.05), log2(1.0 + s.x) / 12.0, 0.0);
    if (uKind == 2.0) s.rgb = vec3(s.xy * 20.0 + 0.5, 0.5);
    if (uKind == 3.0) s.rgb = vec3(s.zw, 0.0);
    if (uKind == 4.0) { float a = vUv.x * 6.2832, b = (vUv.y - 0.5) * 3.14159; s = textureLod(tCube, vec3(sin(a) * cos(b), sin(b), -cos(a) * cos(b)), floor(uKind - 4.0)); s.rgb = pow(s.rgb / (1.0 + s.rgb), vec3(0.4545)); }
    pic = vec4(s.rgb, 1.0);
  }`;

const AHEAD = new THREE.Vector3(), SIDE = new THREE.Vector3(), P = new THREE.Vector3(), KEY = new THREE.Vector3(), FOCUS = new THREE.Vector3(), ON = new THREE.Vector3(), DRAWN = new THREE.Vector2();
const M4 = new THREE.Matrix4(), ORIGIN = new THREE.Vector3();

// lights: what addLights (lighting.js) gave. scenery: the scene's children
// that are the place itself (nothing else is reflected from the probe). wanted:
// the tier, as pickQuality takes it; the address goes before it.
export function createPost(renderer, scene, camera, { lights, scenery = NONE, wanted = 'auto' }) {
  const gl = renderer.getContext(), studio = scene.environment;
  scene.matrixWorldAutoUpdate = false;           // once a frame, below, not once for each time it is drawn
  const gbuffer = createGBuffer(renderer, scene), mood = createMood();
  // What the tier decides: see build().
  let q = null, probe = null, shadows = null, pace = null, near = null, wide = null;

  const eye = new THREE.Vector4(), wasEye = FRAME.gWasEye.value, turn = new THREE.Matrix3(), world = new THREE.Matrix3(), key = new THREE.Vector3();
  const inSize = new THREE.Vector4(), outSize = new THREE.Vector4(), clip = new THREE.Vector2(), jitter = new THREE.Vector2(), toNear = new THREE.Matrix4(), toWide = new THREE.Matrix4(), tick = { value: 0 };
  const E = { value: eye }, IN = { value: inSize }, OUT = { value: outSize }, CLIP = { value: clip }, K = { value: key }, NEAR = { value: null }, WIDE = { value: null }, TO_NEAR = { value: toNear }, TO_WIDE = { value: toWide };
  const tex = () => ({ value: null }), T = { colour: tex(), surface: tex(), motion: tex(), depth: tex(), far: tex(), swift: tex(), half: tex(), corners: tex(), mirror: tex(), air: tex(), seen: tex(), lit: tex(), light: tex() };
  const passes = {
    far: makePass({ tDepth: T.depth, tMotion: T.motion, tSurface: T.surface, uClip: CLIP, uEye: E, uWasEye: { value: wasEye }, uTurn: { value: turn } }, FAR),
    half: makePass({ tFar: T.far }, HALF),
    even: makePass({ tFrom: null }, EVEN),
    settle: makePass({ tLit: T.lit, tLight: T.light, tFar: T.far, tSwift: T.swift, tWas: null, tWasLight: null, tWasHeld: null, uIn: IN, uOut: OUT, uJitter: { value: jitter }, uFresh: 1, uZoom: 1 }, SETTLE),
    tiles: makePass({ tSwift: T.swift, uIn: IN }, TILES), round: makePass({ tFrom: null, uIn: IN }, ROUND),
    copy: makePass({ tFrom: null }, COPY),
    down: makePass({ tFrom: null, uStep: { value: new THREE.Vector2() }, uFirst: 0 }, DOWN), up: makePass({ tFrom: null, uStep: { value: new THREE.Vector2() }, uGain: 1 }, UP, { blend: true }),
    eye: makePass({ tFrom: null, tWas: null, uRate: { value: new THREE.Vector2(1, 1) } }, EYE),
    finish: makePass({
      tPic: null, tGlow: null, tBloom: null, tEye: null, tDepth: T.depth, uTime: 0,
      uBlur: 0,                        // 0..1: rushing along: a longer blur, and more fringe
      uFringe: 0.0025,                 // colour fringing at the edges
      uVignette: 0.5, uGrain: 0.024, uSharpen: 0.13,
      uHurt: 0,                        // 0..1: red flush at the edges
      uFlash: 0,                       // 0..1: whole-screen white-out
      uFade: 1,                        // 1..0: the picture faded to black (into and out of the last picture)
      uHaze: 0,                        // 0..1: the heat haze
      uHorizon: { value: new THREE.Vector2(0.5, 0) },   // the horizon on screen: its height at the middle, and how it slopes
      uAspect: 1, uNear: 0.4, uFar: 6000, uExposure: 1, uBloom: SPILL, uSpread: 1, uWaver: 0, uHeatZ: 0, uHeat: { value: Array.from({ length: HEAT }, () => new THREE.Vector4()) }, uOut: OUT, uCool: { value: new THREE.Vector3(1, 1, 1) }, uWarm: { value: new THREE.Vector3(1, 1, 1) },
    }, FINISH),
  };
  const LENS = { value: new THREE.Vector4(1, 1, 0, 0) }, TALK = { value: new THREE.Vector4(0, 0, 0, 1) }, TALK_FROM = { value: new THREE.Vector4(0, 0, 1, 0) };
  passes.well = makePass({ tPic: null, tFar: T.far, uOut: OUT, uFocus: LENS }, WELL);
  passes.focus = makePass({ tPic: null, tFar: T.far, tWell: null, tLens: null, uIn: IN, uGap: 0, uFocus: LENS }, LAID);
  const u = passes.finish.u;
  const api = { show: null };

  // --- What the tier decides ------------------------------------------------------
  // The first time, and again when another is chosen: then what the last one
  // drew into is let go of first, and the next picture starts from nothing. A
  // tier's passes are kept once made, so that going back to it is quick.
  const made = {}, ENV = tex(), ENV_TOP = { value: 1 };
  function build(next) {
    if (q) {
      probe.dispose(); shadows.dispose(); pace.dispose();
      scene.environment = studio;                // until the new probe has been round once
    }
    q = next;
    probe = createProbe(renderer, scene, studio, { size: q.probe }); shadows = createShadows(renderer, scene, { size: q.shadow }); pace = createPace(renderer, q);
    [near, wide] = shadows.maps;
    NEAR.value = near.target.depthTexture; WIDE.value = wide.target.depthTexture;
    ENV.value = probe.env.texture; ENV_TOP.value = probe.env.texture.mipmaps.length - 1;
    UNDER.puffs = q.puffs; UNDER.lamps = q.lamps; UNDER.marks = q.marks;
    Object.assign(passes, made[q.name] ||= {
      corners: makePass({ tFar: T.far, tHalf: T.half, tSurface: T.surface, tMotion: T.motion, uSize: IN, uKey: K, uClip: CLIP, uEye: E, uTick: tick }, CORNERS(q)),
      mirror: q.ssr ? makePass({ tFar: T.far, tHalf: T.half, tSurface: T.surface, tSwift: T.swift, tSeen: T.seen, uSize: IN, uEye: E, uTick: tick, uSharp: 1 }, MIRROR(q)) : null,
      air: q.air ? makePass({ tFar: T.far, tWide: WIDE, uSize: IN, uToWide: TO_WIDE, uKey: K, uMist: { value: new THREE.Vector3() }, uBeam: { value: new THREE.Vector3() }, uThick: { value: new THREE.Vector2() }, uUp: { value: new THREE.Vector4() }, uEye: E, uTick: tick }, AIR(q)) : null,
      join: makePass({ tColour: T.colour, tSurface: T.surface, tMotion: T.motion, tFar: T.far, tCorners: T.corners, tMirror: T.mirror, tAir: T.air, tNear: NEAR, tWide: WIDE, tEnv: ENV, uToNear: TO_NEAR, uToWide: TO_WIDE,
        uSize: IN, uMaps: { value: new THREE.Vector4() }, uKey: K, uWorld: { value: world }, uShade: 1, uCorner: 1, uMirror: 1, uEnv: 1, uRim: 1, uEnvTop: ENV_TOP, uEye: E, uTick: tick, uTalk: TALK, uTalkFrom: TALK_FROM, ...LAMPS }, JOIN(q)),
      blur: makePass({ tPic: null, tLight: null, tRound: null, tSwift: T.swift, tFar: T.far, uIn: IN, uOut: OUT, uOpen: 0, uMost: 20, uTick: tick }, BLUR(q)),
      lens: makePass({ tWell: null, uFore: 0 }, THROUGH(q)),
    });
  }
  build(fixedQuality() || pickQuality(renderer, wanted));
  // Its texture and how to show it: name -> [texture, kind].
  const SHOWN = { far: () => [T.far.value, 1], swift: () => [T.swift.value, 2], shares: () => [T.motion.value, 3], surface: () => [T.surface.value, 0], corners: () => [T.corners.value, 0], mirror: () => [T.mirror.value, 0], air: () => [T.air.value, 0],
    colour: () => [T.colour.value, 0], lit: () => [T.lit.value, 0], light: () => [T.light.value, 0], settled: () => [O.was[turnOf].textures[0], 0], held: () => [O.was[turnOf].textures[2], 0], whole: () => [O.whole.texture, 0], tiles: () => [S.round.texture, 2], near: () => [NEAR.value, 0], wide: () => [WIDE.value, 0], env: () => [null, 4] };

  // --- What they are drawn into -------------------------------------------------
  const near1 = { filter: THREE.NearestFilter };
  let S = null, O = null, turnOf = 0;
  const eyes = [makeTarget(1, 1, { type: THREE.FloatType, ...near1 }), makeTarget(1, 1, { type: THREE.FloatType, ...near1 })];
  // At the size the scene is drawn.
  function sized(w, h) {
    if (S) for (const t of S.all) t.dispose();
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    const g = makeTarget(w, h, { ...near1, count: 3, depthBuffer: true, depthTexture: depth });
    const far = makeTarget(w, h, { ...near1, count: 2 });
    far.textures[0].format = THREE.RedFormat; far.textures[0].type = THREE.FloatType;
    const light = makeTarget(w, h, { ...near1, depthBuffer: true, depthTexture: depth });
    const half = makeTarget(hw, hh, { ...near1, format: THREE.RedFormat, type: THREE.FloatType });
    const corners = makeTarget(hw, hh, near1), even = makeTarget(hw, hh, near1), mirror = q.ssr ? makeTarget(hw, hh, near1) : null, air = q.air ? makeTarget(hw, hh, near1) : null;
    const lit = makeTarget(w, h, near1), tw = Math.ceil(w / TILE), th = Math.ceil(h / TILE), tiles = makeTarget(tw, th, near1), round = makeTarget(tw, th);
    S = { g, far, light, half, corners, even, mirror, air, lit, tiles, round, all: [g, far, light, half, corners, even, mirror, air, lit, tiles, round].filter(Boolean) };
    [T.colour.value, T.surface.value, T.motion.value] = g.textures;
    T.depth.value = depth; [T.far.value, T.swift.value] = far.textures; T.half.value = half.texture; T.corners.value = even.texture;
    T.mirror.value = mirror && mirror.texture; T.air.value = air && air.texture; T.lit.value = lit.texture; T.light.value = light.texture;
    inSize.set(w, h, 1 / w, 1 / h);
    FRAME.gSize.value.set(1 / w, 1 / h, 0, 0); FRAME.gFine.value = Math.log2(w / outSize.x) - 0.5;
  }
  // At the finished picture's.
  function finished(w, h) {
    if (O) for (const t of O.all) t.dispose();
    const was = [0, 1].map(() => { const t = makeTarget(w, h, { count: 3 }); t.textures[2].format = THREE.RGFormat; t.textures[2].minFilter = t.textures[2].magFilter = THREE.NearestFilter; return t; }), whole = makeTarget(w, h), deep = makeTarget(w, h), well = makeTarget(w >> 1, h >> 1, near1), lens = makeTarget(w >> 1, h >> 1), down = [], up = [];
    const seen = q.ssr ? makeTarget(w >> 1, h >> 1, { generateMipmaps: true }) : null;
    if (seen) seen.texture.minFilter = THREE.LinearMipmapLinearFilter;
    for (let i = 0, a = w >> 1, b = h >> 1; i < q.bloom && a > 3 && b > 3; i++, a >>= 1, b >>= 1) { down.push(makeTarget(a, b)); }
    O = { was, whole, deep, well, lens, down, up, seen, all: [...was, whole, deep, well, lens, ...down, seen].filter(Boolean) };
    T.seen.value = seen && seen.texture;
    outSize.set(w, h, 1 / w, 1 / h);
  }
  const scaled = () => { const k = pace.scale; sized(Math.max(8, Math.round(outSize.x * k)), Math.max(8, Math.round(outSize.y * k))); };

  // Where the horizon is on screen: the camera's eye level, far off ahead and
  // off to one side of that.
  const horizon = () => {
    camera.getWorldDirection(AHEAD).setY(0);
    if (AHEAD.lengthSq() < 1e-6) return;
    AHEAD.normalize(); SIDE.set(-AHEAD.z, 0, AHEAD.x);
    P.copy(camera.position).addScaledVector(AHEAD, 3000).project(camera);
    const x0 = P.x, y0 = P.y;
    P.copy(camera.position).addScaledVector(AHEAD, 3000).addScaledVector(SIDE, 1500).project(camera);
    const slope = Math.abs(P.x - x0) > 1e-4 ? (P.y - y0) / (P.x - x0) : 0;
    u.uHorizon.value.set(0.5 + 0.5 * (y0 - slope * x0), slope);
  };

  // The hot air's line, from the world to the screen: how wide it is there
  // grows on from the nozzles, and none of it is right before the camera.
  const HOT_AIR = [0.35, 0.95];
  function hotAir(heat) {
    const pe = camera.projectionMatrix.elements;
    let most = 0;
    u.uHeatZ.value = 0;
    heat.forEach((h, i) => {
      const z = -P.set(h.x, h.y, h.z).applyMatrix4(camera.matrixWorldInverse).z, w = z > 1 ? h.w * Math.min(1, (z - 1) / 3) : 0;
      const o = u.uHeat.value[i];
      if (z > 0.3) o.set((P.x * pe[0] / z * 0.5 + 0.5) * u.uAspect.value, P.y * pe[5] / z * 0.5 + 0.5, (HOT_AIR[0] + (HOT_AIR[1] - HOT_AIR[0]) * i / (HEAT - 1)) * pe[5] / z * 0.5, w); else if (i) o.copy(u.uHeat.value[i - 1]).setW(0);
      most = Math.max(most, w); u.uHeatZ.value = Math.max(u.uHeatZ.value, w > 0 ? z : 0);
    });
    return most > 0 ? 1 : 0;
  }

  // --- One picture ----------------------------------------------------------------
  const wasView = new THREE.Matrix4(), wasAt = new THREE.Vector3(), wasAhead = new THREE.Vector3(), wasScale = new THREE.Vector2(1, 1), clear = new Float32Array(4), back = new THREE.Color();
  let frame = 0, fresh = true, wasPlace = null;
  // The scene, one layer of it, into a target that has been cleared already.
  function draw(layer, target) {
    const was = scene.background, auto = renderer.autoClear;
    scene.background = null; renderer.autoClear = false;
    camera.layers.set(layer);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    scene.background = was; renderer.autoClear = auto;
  }
  function wipe(target, ...colours) {
    renderer.setRenderTarget(target);
    renderer.state.buffers.color.setMask(true); renderer.state.buffers.depth.setMask(true);
    colours.forEach((c, i) => { clear.set(c); gl.clearBufferfv(gl.COLOR, i, clear); });
  }
  // What smoke and marks have to know of the place, to be lit by it.
  function tellPlace(m, at) {
    const l = lights.key, fog = scene.fog;
    PLACE.tFar.value = T.far.value; PLACE.tSurface.value = T.surface.value; PLACE.tWide.value = WIDE.value; PLACE.tEnv.value = ENV.value;
    PLACE.uEye.value.copy(eye); PLACE.uSize.value.copy(inSize); PLACE.uWorld.value.copy(world); PLACE.uAt.value.copy(camera.position); PLACE.uToWide.value.copy(toWide);
    PLACE.uKey.value.copy(key); PLACE.uSun.value.setRGB(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity);
    PLACE.uShade.value = m.shade * m.lift; PLACE.uTint.value.set(...m.smoke, m.ash); PLACE.uEnv.value = scene.environmentIntensity; PLACE.uEnvTop.value = ENV_TOP.value;
    if (fog) { PLACE.uFog.value.copy(fog.color); PLACE.uFogged.value.set(fog.near, fog.far); } else PLACE.uFogged.value.set(1e6, 2e6);
  }
  const setStep = (pass, from) => { pass.u.tFrom.value = from.texture; pass.u.uStep.value.set(1 / from.width, 1 / from.height); };

  // dt: seconds since the last picture. at: where the mech is in the world.
  // place: which of mood.js's this is; closed: whether it is under a roof here.
  // heat: the line the air wavers along behind the mech, or null.
  function render(dt, haze = 0, { at = ORIGIN, place = 'studio', closed = false, heat = null, focus = null, talk = null } = {}) {
    if (talk) { TALK.value.copy(talk.at); TALK_FROM.value.copy(talk.from); } else TALK_FROM.value.w = 0;
    pace.begin();
    const w = inSize.x, h = inSize.y;
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    camera.getWorldDirection(AHEAD);
    // Nothing of the last picture is of use after a cut to another view.
    const moved = P.copy(camera.position).distanceTo(wasAt), swung = AHEAD.angleTo(wasAhead), cut = fresh || moved > 6 + 420 * dt || swung > 0.3 + 14 * dt || place !== wasPlace && moved > 40;
    wasAt.copy(camera.position); wasAhead.copy(AHEAD);
    const m = mood.step(place, closed, dt, cut);

    // The camera, a part of a pixel off.
    const pe = camera.projectionMatrix.elements, i = frame % JITTERS + 1, jx = halton(i, 2) - 0.5, jy = halton(i, 3) - 0.5, sx = 1 / pe[0], sy = 1 / pe[5];
    tick.value = FRAME.gTick.value = frame % 64;
    jitter.set(jx, jy); clip.set(camera.near, camera.far);
    FRAME.gEye.value.set(sx, sy, -2 * jx / w, -2 * jy / h); FRAME.gSize.value.set(1 / w, 1 / h, jx / w, jy / h);
    if (cut) { wasView.copy(camera.matrixWorldInverse); wasScale.set(pe[0], pe[5]); gbuffer.forget(); }
    wasEye.set(wasScale.x, wasScale.y, 0, 0);
    eye.set(sx, sy, 2 * jx / w, 2 * jy / h);
    turn.setFromMatrix4(M4.multiplyMatrices(wasView, camera.matrixWorld)); world.setFromMatrix4(camera.matrixWorld);
    gbuffer.look(camera, wasView);
    gbuffer.gather({ scenery, open: m.open, smoke: UNDER.any });

    // The surroundings, and the shadows. Both are drawn as they are, unjittered.
    probe.update(at, cut);
    KEY.copy(lights.key.position).normalize();
    shadows.update(KEY, at, FOCUS.copy(at).addScaledVector(ON.copy(AHEAD).setY(0).normalize(), wide.r * 0.62));
    key.copy(KEY).transformDirection(camera.matrixWorldInverse);
    toNear.multiplyMatrices(near.matrix, camera.matrixWorld); toWide.multiplyMatrices(wide.matrix, camera.matrixWorld);

    // The solids.
    pe[8] = -2 * jx / w; pe[9] = -2 * jy / h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if (scene.background && scene.background.isColor) back.copy(scene.background); else back.setRGB(0, 0, 0);
    wipe(S.g, [back.r, back.g, back.b, 1], [0, 0, 1, 0], [0, 0, 0, 0]);
    gl.clearBufferfv(gl.DEPTH, 0, clear.fill(1));
    gbuffer.begin(); draw(LAYER.SOLID, S.g); gbuffer.end();
    passes.far.draw(renderer, S.far); passes.half.draw(renderer, S.half);

    // What the light does on its way.
    passes.corners.draw(renderer, S.corners);
    passes.even.u.tFrom.value = S.corners.texture; passes.even.draw(renderer, S.even);
    const j = passes.join.u, seen = fresh || cut ? 0 : 1;
    if (passes.mirror) {
      passes.mirror.u.uSharp.value = O.seen.height * 0.5;
      if (seen) passes.mirror.draw(renderer, S.mirror); else wipe(S.mirror, [0, 0, 0, 0]);
    }
    if (passes.air) {
      const a = passes.air.u, fog = scene.fog ? scene.fog.color : back, l = lights.key;
      a.uMist.value.set(fog.r, fog.g, fog.b);
      a.uBeam.value.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * m.beam);
      a.uThick.value.set(m.air / 100, m.open ? m.shade * m.lift : 0);
      P.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); a.uUp.value.set(P.x, P.y, P.z, camera.position.y - at.y - 8);
      passes.air.draw(renderer, S.air);
    }
    j.uMaps.value.set(2 * near.r / near.n, 2 * wide.r / wide.n, near.deep, wide.deep);
    j.uShade.value = m.shade * m.lift; j.uCorner.value = m.corner; j.uMirror.value = m.mirror * seen; j.uEnv.value = scene.environmentIntensity; j.uRim.value = m.rim;
    passes.join.draw(renderer, S.lit);

    // Light and glass, over the same depth; and first what is to be under it.
    wipe(S.light, [0, 0, 0, 0]);
    tellPlace(m, at);
    if (UNDER.any) draw(LAYER.UNDER, S.light);
    draw(LAYER.LIGHT, S.light);
    camera.layers.set(0);
    pe[8] = pe[9] = 0;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // This frame into the last ones.
    const from = O.was[turnOf], to = O.was[turnOf = 1 - turnOf], s = passes.settle.u;
    s.tWas.value = from.textures[0]; s.tWasLight.value = from.textures[1]; s.tWasHeld.value = from.textures[2]; s.uFresh.value = seen ? 0 : 1; s.uZoom.value = outSize.y / h;
    passes.settle.draw(renderer, to);

    const b = passes.blur.u;
    if (q.blur) {
      passes.tiles.draw(renderer, S.tiles);
      passes.round.u.tFrom.value = S.tiles.texture; passes.round.draw(renderer, S.round);
      b.tRound.value = S.round.texture;
      b.uOpen.value = cut || dt <= 0 ? 0 : Math.min(1, SHUTTER / dt) * (1 + u.uBlur.value);
      b.uMost.value = outSize.y * LONGEST;
    }
    b.tPic.value = to.textures[0]; b.tLight.value = to.textures[1];
    passes.blur.draw(renderer, O.whole);
    if (O.seen) { passes.copy.u.tFrom.value = O.whole.texture; passes.copy.draw(renderer, O.seen); }

    // What is not looked at, out of focus.
    let whole = O.whole;
    if (focus && focus.open > 0.001) {
      const most = OPEN * outSize.y * Math.min(1, focus.open) * Math.min(1, WIDE_TO / focus.near);
      LENS.value.set(focus.near, focus.far, most, most * 0.5);
      passes.well.u.tPic.value = O.whole.texture; passes.well.draw(renderer, O.well);
      passes.lens.u.tWell.value = O.well.texture; passes.lens.u.uFore.value = most * 0.25; passes.lens.draw(renderer, O.lens);
      const f = passes.focus.u;
      f.tPic.value = O.whole.texture; f.tWell.value = O.well.texture; f.tLens.value = O.lens.texture; f.uGap.value = 0.8 / Math.sqrt(q.lens);
      passes.focus.draw(renderer, whole = O.deep);
    }

    // Bloom: down through the pyramid, and back up it, each level adding its own width.
    const D = O.down;
    for (let k = 0; k < D.length; k++) { setStep(passes.down, k ? D[k - 1] : whole); passes.down.u.uFirst.value = k ? 0 : 1; passes.down.draw(renderer, D[k]); }
    const e = passes.eye.u, last = eyes[frame % 2], next = eyes[(frame + 1) % 2];
    e.tFrom.value = D[D.length - 1].texture; e.tWas.value = last.texture;
    if (fresh) e.uRate.value.set(1, 1); else e.uRate.value.set(1 - Math.exp(-dt * 1.6), 1 - Math.exp(-dt * 7));
    passes.eye.draw(renderer, next);
    for (let k = D.length - 1; k > 0; k--) { setStep(passes.up, D[k]); passes.up.u.uGain.value = SPREAD; passes.up.draw(renderer, D[k - 1]); }

    // And out to the screen.
    u.tPic.value = whole.texture; u.tGlow.value = to.textures[1]; u.tBloom.value = D[0].texture; u.tEye.value = next.texture;
    u.uTime.value = (u.uTime.value + dt) % 100; u.uHaze.value = haze; u.uBloom.value = SPILL * m.bloom; u.uSpread.value = (1 - SPREAD) / (1 - SPREAD ** D.length);
    u.uExposure.value = renderer.toneMappingExposure * m.bright;
    u.uCool.value.fromArray(m.cool); u.uWarm.value.fromArray(m.warm);
    if (haze > 0) horizon();
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uWaver.value = q.waver && heat ? hotAir(heat) : 0;
    passes.finish.draw(renderer, null);
    if (SHOWN[api.show]) {
      const p = passes.show || (passes.show = makePass({ tFrom: null, tCube: ENV, uKind: 0 }, SHOW));
      [p.u.tFrom.value, p.u.uKind.value] = SHOWN[api.show]();
      p.draw(renderer, null);
    }

    wasView.copy(camera.matrixWorldInverse); wasScale.set(pe[0], pe[5]);
    wasPlace = place; fresh = false; frame++;
    if (pace.end()) scaled();
  }

  let pageW = 0, pageH = 0;
  // In the page's pixels. The canvas is as fine as the screen, up to what the
  // tier allows. again: make what is drawn into anew, whatever size it is.
  function setSize(w, h, again = false) {
    pageW = w; pageH = h;
    renderer.setPixelRatio(Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(q.out / Math.max(1, w * h)))));
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(DRAWN);
    if (again || DRAWN.x !== outSize.x || DRAWN.y !== outSize.y) { finished(Math.max(16, DRAWN.x), Math.max(16, DRAWN.y)); scaled(); fresh = true; }
    u.uAspect.value = w / Math.max(1, h);
  }

  return Object.defineProperties(Object.assign(api, {
    grade: u, mood, passes, render, setSize,
    // The next picture is not to be mixed with the last.
    cut() { fresh = true; },
    // Which tier that would be: 'auto', or one by name (quality.js).
    tier(wanted) { return pickQuality(renderer, wanted).name; },
    // And to it, here and now.
    choose(wanted) {
      const next = pickQuality(renderer, wanted);
      if (q.free && next.name === q.name) return;          // 'auto' may be the one that is up
      build(next); setSize(pageW, pageH, true);
    },
  }), { quality: { get: () => q }, pace: { get: () => pace }, probe: { get: () => probe } });
}
