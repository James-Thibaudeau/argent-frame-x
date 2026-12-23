// stars.js — the stars of every sky, as GLSL for a sky's shader. A star is a
// point: it is as big on the screen whatever the lens, never smaller than a
// pixel (it would crawl) and never a patch (a long lens would show it square).
//
//   float stars(vec3 d, float n, float rare)
//     d the way looked, n how many cells to a radian there may be a star in,
//     rare how many of them have none (0.985: fifteen in a thousand do). Most
//     are faint, a few bright (up to 2.5).
//
// It asks for no other function. What colour they are is for the sky to say.

export const STARS_GL = `
  uvec3 starDraw(uvec3 v) {
    v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v;
  }
  float stars(vec3 d, float n, float rare) {
    // The cells are squares on the six faces of a cube about the eye.
    vec3 a = abs(d); int face = a.x >= a.y && a.x >= a.z ? 0 : a.y >= a.z ? 1 : 2;
    float up = face == 0 ? d.x : face == 1 ? d.y : d.z, wide = length(fwidth(d)) * 0.62;
    vec2 cell = floor((face == 0 ? d.yz : face == 1 ? d.xz : d.xy) / abs(up) * n);
    vec3 draw = vec3(starDraw(uvec3(ivec3(cell, face * 2 + (up > 0.0 ? 1 : 0)) + 4096))) / 4294967295.0;
    if (draw.x < rare) return 0.0;
    vec2 at = (cell + 0.25 + 0.5 * draw.yz) / n; up = sign(up);
    float off = length(d - normalize(face == 0 ? vec3(up, at) : face == 1 ? vec3(at.x, up, at.y) : vec3(at, up)));
    float big = (draw.x - rare) / (1.0 - rare), r = max(wide * (0.8 + 0.5 * big), 0.00025);
    return exp(-off * off / (r * r)) * (0.2 + 2.3 * big * big * big);
  }`;
