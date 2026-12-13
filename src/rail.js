// rail.js — the level's path through the world, and the conversion from path
// coordinates (distance along it, lateral offset, vertical offset) to world
// positions. Plain math, no three.js, so the simulation and the headless
// check can use it.

const UP = [0, 1, 0];

function catmull(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

export function makeFrame() {
  return { p: [0, 0, 0], t: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0] };
}

// points: [[x, y, z], ...] the path passes through. step: table resolution.
// maxLength: cut the path off there; beyond it, it carries on dead straight.
export function makeRail(points, step = 2, maxLength = Infinity) {
  const n = points.length;
  const at = (i) => points[Math.max(0, Math.min(n - 1, i))];

  // A dense polyline through the points...
  const SUB = 48;
  const dense = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let j = 0; j < SUB; j++) {
      const t = j / SUB;
      dense.push([
        catmull(p0[0], p1[0], p2[0], p3[0], t),
        catmull(p0[1], p1[1], p2[1], p3[1], t),
        catmull(p0[2], p1[2], p2[2], p3[2], t),
      ]);
    }
  }
  dense.push(points[n - 1].slice());

  // ...measured, then resampled at even distances.
  const cum = new Float64Array(dense.length);
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1], b = dense[i];
    cum[i] = cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  const total = Math.min(cum[dense.length - 1], maxLength);
  const count = Math.floor(total / step) + 1;
  const length = (count - 1) * step;

  const pos = new Float64Array(count * 3);
  const tan = new Float64Array(count * 3);
  const right = new Float64Array(count * 3);
  const up = new Float64Array(count * 3);

  let di = 0;
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (di < dense.length - 2 && cum[di + 1] < d) di++;
    const seg = cum[di + 1] - cum[di];
    const f = seg > 0 ? (d - cum[di]) / seg : 0;
    const a = dense[di], b = dense[di + 1];
    for (let c = 0; c < 3; c++) pos[k * 3 + c] = a[c] + (b[c] - a[c]) * f;
  }

  // Frames: tangent from neighbours, right = tangent x world-up, up = right x
  // tangent. No roll, which is fine while the path never points straight up.
  for (let k = 0; k < count; k++) {
    const a = Math.max(0, k - 1) * 3, b = Math.min(count - 1, k + 1) * 3;
    let tx = pos[b] - pos[a], ty = pos[b + 1] - pos[a + 1], tz = pos[b + 2] - pos[a + 2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    let rx = ty * UP[2] - tz * UP[1], ry = tz * UP[0] - tx * UP[2], rz = tx * UP[1] - ty * UP[0];
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl; ry /= rl; rz /= rl;
    const ux = ry * tz - rz * ty, uy = rz * tx - rx * tz, uz = rx * ty - ry * tx;
    const o = k * 3;
    tan[o] = tx; tan[o + 1] = ty; tan[o + 2] = tz;
    right[o] = rx; right[o + 1] = ry; right[o + 2] = rz;
    up[o] = ux; up[o + 1] = uy; up[o + 2] = uz;
  }

  // The frame at distance s. Past either end the path carries on straight.
  function frame(s, f) {
    const c = s < 0 ? 0 : s > length ? length : s;
    const fi = c / step;
    let i = Math.floor(fi);
    if (i > count - 2) i = count - 2;
    const a = fi - i, o = i * 3;
    for (let k = 0; k < 3; k++) {
      f.p[k] = pos[o + k] + (pos[o + 3 + k] - pos[o + k]) * a;
      f.t[k] = tan[o + k] + (tan[o + 3 + k] - tan[o + k]) * a;
      f.r[k] = right[o + k] + (right[o + 3 + k] - right[o + k]) * a;
      f.u[k] = up[o + k] + (up[o + 3 + k] - up[o + k]) * a;
    }
    const over = s - c;
    if (over !== 0) for (let k = 0; k < 3; k++) f.p[k] += f.t[k] * over;
    return f;
  }

  const scratch = makeFrame();
  function toWorld(s, x, y, out) {
    const f = frame(s, scratch);
    out[0] = f.p[0] + f.r[0] * x + f.u[0] * y;
    out[1] = f.p[1] + f.r[1] * x + f.u[1] * y;
    out[2] = f.p[2] + f.r[2] * x + f.u[2] * y;
    return out;
  }

  return { length, step, frame, toWorld };
}
