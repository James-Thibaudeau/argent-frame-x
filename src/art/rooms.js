// rooms.js — what is behind the city's lit windows: a room to each, worked out
// in the shader from where the eye is, not modelled. A line from the eye goes
// in through the glass and is followed to the floor, the ceiling or a wall of a
// box as big as the room is, and what it meets there is drawn: strip lights and
// desks in an office, a lamp and a picture in a flat, shelves in a shop, a
// blind half down, now and then somebody standing. The wall round it has a
// thickness, so that a window with no light in it is a hole all the same.
// towers.js cuts its windows with it; so do the street's fronts (city.js),
// whose windows and shops are where plaza.js has painted them.
//
// It is for windows that are near. One that is only a few pixels across is as it
// always was, a patch of light, and so is every one on the low tier (`uFine`).

import * as THREE from 'three';
import { FRAME } from './gbuffer.js';

// Whether the picture is big enough to put rooms in: a uniform's box, for every
// material that has them. The low tier's picture is under this many pixels.
export const FINE = { value: 1 };
const SMALL = 650e3;
export function tellFine() {
  const size = FRAME.gSize.value;
  FINE.value = 1 / (size.x * size.y) < SMALL ? 0 : 1;
  return FINE.value;
}

// The line from the eye, as the face has it: along it (`aLong`, which way its u
// grows), up it, and in through it. A face is flat, so its corners' are enough.
export const RAY_HEAD = 'attribute vec3 aLong; varying vec3 vRay;';
export const RAY_VERT = `{
  vec3 ctTo = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
  vRay = vec3(dot(ctTo, mat3(modelMatrix) * aLong), ctTo.y, -dot(ctTo, mat3(modelMatrix) * normal));
}`;

// Glass is flat and shines, whatever the wall about it is made of. `ctGlass` is
// how much of a pixel is glass; the material's own patches go before these.
export const glazed = (sh) => {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, ctGlass);')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 1.0 - ctGlass;')      // the moon's own glint in it would pass for a lit window, in the blackout too
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, ctGlass));');
};

// Wants pzHash. Lengths are metres; foot is how much of the wall a pixel covers.
export const ROOMS = `
  varying vec3 vRay;
  uniform float uFine;

  // How much of a pixel at p is in a box of half size b about nothing.
  float ctIn(vec2 p, vec2 b, vec2 foot) {
    vec2 k = clamp(0.5 + (b - abs(p)) / max(foot, vec2(1e-4)), 0.0, 1.0);
    return k.x * k.y;
  }

  // What is seen of a room, for a lamp of one. p: where the line goes in, from
  // the room's near lower corner; rel: the same, -1 to 1 across the pane; to:
  // the line; box: how wide, high and deep; h: four numbers that are the
  // room's own; kind: 0 an office, 1 a flat, 2 a shop.
  vec3 ctRoom(vec2 p, vec2 rel, vec3 to, vec3 box, vec4 h, float kind, vec2 foot) {
    float away = max(length(to), 0.05);
    vec3 r = to / away;
    r.z = max(r.z, 0.03);
    p = clamp(p, vec2(0.01), box.xy - 0.01);
    vec3 a = max(abs(r), vec3(1e-3)), run = vec3(r.x > 0.0 ? box.x - p.x : p.x, r.y > 0.0 ? box.y - p.y : p.y, box.z) / a;
    float t = min(run.x, min(run.y, run.z));
    vec3 q = vec3(p, 0.0) + r * t;
    vec2 e = foot * (1.0 + t / away);
    bool flat_ = kind > 0.5 && kind < 1.5, shop = kind > 1.5;

    // Its light falls off from the lamps, and is less in the corners.
    vec3 from = q - vec3(box.x * 0.5, box.y - 0.3, box.z * 0.4);
    vec3 edge = vec3(min(q.xy, box.xy - q.xy), box.z - q.z);
    float corner = max(min(edge.x, edge.y), min(max(edge.x, edge.y), edge.z));
    float glow = (0.2 + 0.95 / (1.0 + dot(from, from) * (flat_ ? 0.42 : 0.2))) * (1.0 - 0.55 * exp(-corner * 3.0));
    vec3 paint = shop ? (h.x < 0.35 ? vec3(0.8, 0.76, 0.7) : h.x < 0.7 ? vec3(0.45, 0.52, 0.55) : vec3(0.62, 0.42, 0.3))
      : flat_ ? (h.x < 0.4 ? vec3(0.92, 0.72, 0.5) : h.x < 0.7 ? vec3(0.62, 0.7, 0.6) : vec3(0.84, 0.8, 0.74))
      : (h.x < 0.6 ? vec3(0.78, 0.82, 0.86) : h.x < 0.8 ? vec3(0.4, 0.5, 0.62) : vec3(0.74, 0.62, 0.48));
    vec3 see;
    if (t == run.y) {
      if (r.y > 0.0) {
        see = vec3(0.72) * glow;
        vec2 ec = vec2(e.x, e.y * r.z / a.y);
        if (!flat_) {
          // Strip lights let into it, in rows, and its tiles.
          vec2 step_ = vec2(box.x / max(1.0, floor(box.x / 1.7 + 0.5)), 1.7), c = (fract(q.xz / step_) - 0.5) * step_;
          vec2 tile = abs(fract(q.xz / 0.6) - 0.5) * 0.6;
          see *= 1.0 - 0.3 * smoothstep(0.27, 0.3, max(tile.x, tile.y)) * smoothstep(0.12, 0.03, max(ec.x, ec.y));
          see = mix(see, vec3(3.4), ctIn(c, h.w < 0.5 ? vec2(0.6, 0.11) : vec2(0.13, 0.62), ec));
        } else see += vec3(0.7) * exp(-dot(from.xz, from.xz) * 1.6);
      } else {
        see = (flat_ ? vec3(0.42, 0.28, 0.18) : shop ? vec3(0.5) : vec3(0.2, 0.22, 0.26)) * glow;
        if (flat_) see = mix(see, vec3(0.5, 0.2, 0.16) * glow, ctIn(q.xz - box.xz * vec2(0.5, 0.45), vec2(box.x * 0.3, 0.8), e.xx));
      }
    } else if (t == run.z) {
      see = paint * glow;
      if (shop) {
        // Shelves to the ceiling, with all manner of things on them.
        vec2 g = q.xy / vec2(0.34, 0.52), c = floor(g), f = fract(g);
        float n = pzHash(c + h.xy * 50.0), tall = 0.35 + 0.5 * pzHash(c + 7.0);
        vec3 ware = 0.25 + 0.75 * vec3(n, fract(n * 7.3), fract(n * 13.7));
        float is = smoothstep(0.3, 0.1, max(e.x, e.y));
        see = mix(see * 0.45, mix(vec3(0.12), ware, step(f.y, tall) * step(abs(f.x - 0.5), 0.42)) * glow, is);
        see = mix(see, vec3(0.9) * glow, (1.0 - smoothstep(0.04, 0.09, f.y)) * is);
      } else {
        // A door, and a board or a picture on the wall.
        vec2 door = q.xy - vec2(box.x * (0.22 + 0.2 * h.y), 1.02), hung = q.xy - vec2(box.x * (0.62 + 0.16 * h.w), 1.72);
        see = mix(see, (h.z < 0.25 ? vec3(1.1, 0.95, 0.75) : paint * vec3(0.36, 0.3, 0.26)) * glow, ctIn(door, vec2(0.44, 1.02), e));
        see = mix(see, vec3(0.16) * glow, ctIn(hung, flat_ ? vec2(0.42, 0.32) : vec2(0.78, 0.46), e));
        see = mix(see, (flat_ ? vec3(h.w, 0.45, h.y) : vec3(1.05)) * glow, ctIn(hung, flat_ ? vec2(0.36, 0.26) : vec2(0.74, 0.42), e));
      }
    } else {
      see = paint * 0.82 * glow;
      // Something tall against it: a cupboard, a row of files.
      vec2 c = q.zy - vec2(box.z * (0.35 + 0.4 * h.z), 0.0);
      float tall = shop ? 2.3 : 1.2 + 0.9 * h.y;
      vec2 es = vec2(e.x * r.z / a.x, e.y);
      see = mix(see, vec3(0.24, 0.2, 0.18) * glow * (0.7 + 0.5 * step(0.5, fract(q.y / 0.42))), ctIn(c - vec2(0.0, tall * 0.5), vec2(shop ? box.z * 0.3 : 0.55, tall * 0.5), es));
    }

    // Half way in, whatever stands on the floor, dark against the wall behind.
    float half_ = (flat_ ? 1.5 : shop ? 1.7 : 1.9 + 0.8 * h.y) / r.z;
    if (half_ < t) {
      vec2 m = p + r.xy * half_, em = foot * (1.0 + half_ / away);
      float wide = shop ? 2.1 : 1.45, k = floor(m.x / wide), n = pzHash(vec2(k, h.w * 91.0 + kind));
      vec2 c = vec2((fract(m.x / wide) - 0.5) * wide, m.y);
      vec3 dark = paint * 0.16;
      if (flat_) {
        see = mix(see, dark, max(ctIn(m - vec2(box.x * 0.5, 0.36), vec2(box.x * 0.33, 0.36), em), ctIn(c - vec2(0.1, 0.5), vec2(0.24, 0.5), em) * step(0.5, n)));
        // Its lamp, hanging.
        vec2 b = m - vec2(box.x * 0.5, box.y - 0.62);
        see = mix(see, vec3(0.1), ctIn(b - vec2(0.0, 0.4), vec2(0.012, 0.3), em));
        see = mix(see, vec3(3.0), 1.0 - smoothstep(-em.y, em.y, length(b * vec2(1.0, 1.4)) - 0.2));
      } else {
        see = mix(see, dark, ctIn(c - vec2(0.0, 0.36), vec2(wide * 0.46, 0.37), em) * step(0.2, n));
        if (!shop) see = mix(see, n > 0.72 ? vec3(0.5, 0.95, 1.5) : dark * 0.5, ctIn(c - vec2(0.12, 1.02), vec2(0.31, 0.19), em) * step(0.35, n));
        else see = mix(see, vec3(n, 0.5, fract(n * 5.0)) * 0.7, ctIn(c - vec2(0.2, 1.0), vec2(0.34, 0.27), em) * step(0.4, n));
      }
    }
    // Somebody at the window, in a few of them.
    float here = step(shop ? 0.55 : 0.84, h.x * 0.5 + h.w * 0.5), by = 0.75 / r.z;
    if (here > 0.0 && by < t) {
      vec2 m = p + r.xy * by - vec2(box.x * (0.25 + 0.5 * h.z), 0.0), em = foot * (1.0 + by / away);
      float body = length(max(abs(m - vec2(0.0, 0.85)) - vec2(0.1, 0.5), 0.0)) - 0.13, head = length((m - vec2(0.01, 1.66)) * vec2(1.15, 1.0)) - 0.115;
      see = mix(see, paint * 0.07, 1.0 - smoothstep(-em.y, em.y, min(body, head)));
    }

    // A blind let down behind the glass, or curtains part drawn.
    if (!shop && h.z > 0.5) {
      if (flat_) {
        float shut = smoothstep(0.0, 0.06, abs(rel.x) - (1.1 - h.z * 0.95));
        see = mix(see, mix(vec3(0.75, 0.4, 0.26), vec3(0.4, 0.45, 0.55), step(0.5, h.w)) * (0.62 + 0.22 * sin(p.x * 46.0) * smoothstep(0.05, 0.015, foot.x)), shut);
      } else {
        float down = smoothstep(0.0, 0.02, (rel.y * 0.5 + 0.5) - (1.55 - h.z * 1.35 - 0.2 * h.w));
        float slat = 0.5 + 0.5 * sin(p.y * 90.0);
        see = mix(see, vec3(0.62, 0.6, 0.55) * mix(0.5, 0.25 + 0.6 * slat, smoothstep(0.035, 0.012, foot.y)), down * 0.94);
      }
    }
    return see;
  }

  // An opening in a wall, of half size b: at is where on the wall, from its
  // middle; to the line; deep how far in the glass is. Gives how much is
  // hole, how much of that is glass inside its frame, and where on the glass.
  vec2 ctHole(vec2 at, vec2 b, vec3 to, float deep, vec2 foot, out vec2 on) {
    on = at + to.xy / max(to.z, 0.06 * length(to)) * deep;
    return vec2(ctIn(at, b, foot), ctIn(on, b - 0.055, foot));
  }
  // The bars of a frame, a step apart from its middle.
  float ctBars(float x, float step_, float foot) {
    return clamp(0.5 + (0.032 - abs(fract(x / step_ + 0.5) - 0.5) * step_) / max(foot, 1e-4), 0.0, 1.0);
  }`;

// The street's fronts: which window or shop a point of the picture is in, from
// what plaza.js says of where it painted them, and the room there. The colour
// of the light is the painted window's own, so near and far agree. Gives the
// light, and how far it is to be used in place of the picture's.
export const frontRooms = (round, tall) => `
  uniform highp sampler2D uLots;
  uniform sampler2D uPanes;
  vec4 ctFronts(vec2 uv, vec3 to, inout vec3 base, out float glass) {
    glass = 0.0;
    vec2 foot = fwidth(uv) * vec2(${round.toFixed(4)}, ${tall.toFixed(1)});
    float near = uFine * (1.0 - smoothstep(0.12, 0.26, max(foot.x, foot.y)));
    if (near <= 0.0) return vec4(0.0);
    float along = fract(uv.x) * ${round.toFixed(4)}, high = uv.y * ${tall.toFixed(1)}, turn = floor(uv.x);
    int i = int(fract(uv.x) * float(textureSize(uLots, 0).x));
    vec2 at, b, on, p, hole;
    vec3 box, light, wall;
    vec4 h;
    float kind, bars;
    if (high > 9.0) {
      vec4 lot = texelFetch(uLots, ivec2(i, 0), 0);                 // where its windows begin, how many, the style, its first column
      vec4 size = lot.z < 0.5 ? vec4(2.5, 3.6, 2.2, 2.5) : lot.z < 1.5 ? vec4(3.6, 3.8, 1.5, 2.1) : lot.z < 2.5 ? vec4(4.4, 4.2, 4.1, 1.8) : vec4(4.2, 5.4, 1.7, 3.4);
      float sill = lot.z < 0.5 ? 0.75 : lot.z < 1.5 ? 1.0 : lot.z < 2.5 ? 1.15 : 0.9;
      vec2 g = vec2(along - lot.x, high - 10.0 + sill) / size.xy, cell = floor(g);
      if (cell.x < 0.0 || cell.x >= lot.y || cell.y < 0.0) return vec4(0.0);
      vec4 pane = texelFetch(uPanes, ivec2(int(lot.w + cell.x), int(cell.y)), 0);
      if (pane.a < 0.5) return vec4(0.0);
      at = (fract(g) - 0.5) * size.xy; at.y += size.y * 0.5 - sill - size.w * 0.5;
      b = size.zw * 0.5;
      hole = ctHole(at, b, to, 0.24, foot, on);
      p = on + vec2(size.x * 0.5, sill + size.w * 0.5);
      box = vec3(size.x, size.y - 0.32, lot.z < 0.5 || lot.z > 1.5 && lot.z < 2.5 ? 6.0 : 4.2);
      h = vec4(pzHash(cell + lot.w), pzHash(cell.yx + lot.w * 1.7 + 5.0), pzHash(cell * 1.9 + turn * 3.0 + 11.0), pzHash(cell + lot.w * 0.3 + 23.0));
      kind = lot.z < 0.5 || lot.z > 1.5 && lot.z < 2.5 ? 0.0 : 1.0;
      light = pane.rgb * 1.75 + vec3(0.004, 0.005, 0.008);
      wall = (lot.z < 0.5 ? vec3(0.018, 0.026, 0.043) : lot.z < 1.5 ? vec3(0.056, 0.043, 0.036) : lot.z < 2.5 ? vec3(0.029, 0.033, 0.040) : vec3(0.07, 0.061, 0.047)) * 1.7;
      bars = max(ctBars(on.x, lot.z < 0.5 ? 1.1 : lot.z < 1.5 ? 1.5 : lot.z < 2.5 ? 1.36 : 1.7, foot.x), lot.z > 2.5 ? ctBars(on.y - 0.7, 3.4, foot.y) : 0.0);
      if (lot.z > 0.5 && lot.z < 1.5) bars = max(bars, ctBars(on.y - 0.35, 2.1, foot.y));
    } else {
      vec4 shop = texelFetch(uLots, ivec2(i, 1), 0);                // where it begins, how wide, its light, its own number
      if (shop.y <= 0.0) return vec4(0.0);
      b = vec2(shop.y * 0.5, 2.2);
      at = vec2(along - shop.x - b.x, high - 2.8);
      hole = ctHole(at, b, to, 0.3, foot, on);
      p = on + vec2(b.x, 2.65);
      box = vec3(shop.y, 4.6, 5.5);
      h = vec4(fract(shop.w * 7.1 + turn * 0.37), fract(shop.w * 13.3), fract(shop.w * 29.7), shop.w);
      kind = 2.0;
      light = shop.z < 0.5 ? vec3(1.15, 0.74, 0.32) : vec3(0.5, 0.88, 1.15);
      wall = vec3(0.02);
      float bay = shop.y / max(1.0, floor(shop.y / 2.0));
      bars = max(ctBars(on.x + b.x, bay, foot.x), ctBars(on.y - 0.85, 9.0, foot.y));
      bars = max(bars, step(on.y, -1.75) * step(0.2, abs(floor((on.x + b.x) / bay) - floor(shop.w * 3.0))));     // a door in one bay; a low wall under the rest
    }
    float round_ = ctIn(at, b + 0.12, foot), pane_ = hole.y * (1.0 - bars) * hole.x;
    vec3 room = pane_ > 0.0 ? ctRoom(p, on / b, to, box, h, kind, foot) : vec3(0.0);
    base = mix(base, mix(wall, mix(wall * 0.7, mix(vec3(0.022), vec3(0.01), 1.0 - bars), hole.y), hole.x), round_ * near);
    glass = pane_ * near;
    return vec4(light * (room * pane_ + 0.12 * (hole.x - pane_) * (1.0 - hole.y)), ctIn(at, b + 0.3, foot) * near);
  }`;

// What plaza.js's painter wrote down, as the two pictures the shader reads it from.
export function frontTables({ lots, panes, wide }) {
  const table = (data, w, h, type, space) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.colorSpace = space; t.needsUpdate = true;
    return t;
  };
  return {
    uLots: { value: table(lots, lots.length / 8, 2, THREE.FloatType, THREE.NoColorSpace) },
    uPanes: { value: table(panes, wide, panes.length / 4 / wide, THREE.UnsignedByteType, THREE.SRGBColorSpace) },
  };
}
