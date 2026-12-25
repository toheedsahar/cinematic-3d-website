// chair.js - the sample product: a lounge chair with a footstool. Swap this file for your own product.
// It stands at the origin, faces +z, and uses the material name 'velvet' for the part whose colour the visitor picks.
import { Kit, T, lerp, clamp, smooth } from '../engine/kit.js';

// side view of the seat, from the front lip to the top of the back: [z, y]
const SIDE = [
  [0.37, 0.372],
  [0.25, 0.378],
  [0.05, 0.352],
  [-0.13, 0.345],
  [-0.255, 0.392],
  [-0.335, 0.53],
  [-0.395, 0.74],
  [-0.455, 0.95],
  [-0.492, 1.06],
];
const along = (v) => {
  // smooth curve through SIDE: point and the direction that points out of the seat
  const f = (q) => {
    const x = clamp(q, 0, 1) * (SIDE.length - 1),
      i = Math.min(SIDE.length - 2, Math.floor(x)),
      t = x - i,
      p = (j) => SIDE[clamp(j, 0, SIDE.length - 1)],
      [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return [0, 1].map(
      (n) =>
        0.5 *
        (2 * b[n] +
          (c[n] - a[n]) * t +
          (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
          (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t),
    );
  };
  const p = f(v),
    a = f(v - 0.01),
    b = f(v + 0.01),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { z: p[0], y: p[1], nz: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l };
};
const wide = (v) => lerp(0.335, 0.375, smooth(0, 0.35, v)) * lerp(1, 0.9, smooth(0.6, 1, v));
const cup = (v) => 0.03 + 0.125 * smooth(0.12, 0.62, v) - 0.055 * smooth(0.75, 1, v); // how far the sides curl up
const round = (u, v) =>
  1 -
  0.1 * Math.pow(Math.max(0, (v - 0.86) / 0.14), 2) * Math.pow(Math.abs(u), 3) -
  0.05 * Math.pow(Math.max(0, (0.08 - v) / 0.08), 2) * Math.pow(Math.abs(u), 3);
// a point of the shell: u from left (0) to right (1), v from front to top, h = height above the shell
const shell = (u, v, h) => {
  const X = u * 2 - 1,
    s = along(v),
    lift = cup(v) * Math.pow(Math.abs(X), 2.5),
    w = wide(v) * round(X, v),
    tilt = (cup(v) * 2.5 * Math.pow(Math.abs(X), 1.5) * Math.sign(X)) / wide(v),
    q = Math.hypot(1, tilt);
  return [X * w - (h * tilt) / q, s.y + s.ny * (lift + h / q), s.z + s.nz * (lift + h / q)];
};

export function chair(colour = 'velvet') {
  const k = new Kit(301),
    ribs = 13;
  const pad = (u, v) => {
    const X = Math.abs(u * 2 - 1),
      edge = Math.pow(Math.max(0, 1 - Math.pow(X, 9)), 0.42) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 26)), 0.45);
    return 0.006 + edge * (0.04 + 0.017 * Math.pow(Math.abs(Math.sin(v * ribs * Math.PI)), 0.55));
  };
  k.use(colour, 3);
  k.grid(26, ribs * 8, (u, v) => shell(0.012 + u * 0.976, 0.006 + v * 0.988, pad(u, v)));
  k.use('oak', 2);
  k.grid(22, 36, (u, v) => shell(u, v, -0.01), { flip: true });
  const rim = [];
  for (let i = 0; i <= 16; i++) rim.push(shell(i / 16, 0, -0.003));
  for (let i = 1; i <= 34; i++) rim.push(shell(1, i / 34, -0.003));
  for (let i = 1; i <= 16; i++) rim.push(shell(1 - i / 16, 1, -0.003));
  for (let i = 1; i < 34; i++) rim.push(shell(0, 1 - i / 34, -0.003));
  k.tube(rim, 0.0085, { seg: 8, closed: true });
  legs(k, [
    [0.2, 0.352, 0.22, 0.31, 0.33],
    [0.19, 0.34, -0.12, 0.29, -0.34],
  ]);
  // the footstool, an arm's length in front
  k.push(T(0, 0, 0.86));
  k.use(colour, 3);
  const a = 0.29,
    b = 0.205;
  const top = (u, v) => {
    const X = u * 2 - 1,
      Z = v * 2 - 1,
      c = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(X), 9)) * (1 - Math.pow(Math.abs(Z), 14))), 0.4);
    return 0.318 + 0.028 * X * X + c * (0.046 + 0.016 * Math.pow(Math.abs(Math.sin(v * 7 * Math.PI)), 0.55));
  };
  k.grid(24, 56, (u, v) => [(u * 2 - 1) * a, top(u, 1 - v), (1 - v * 2) * b]);
  k.use('oak', 2);
  k.grid(16, 6, (u, v) => [(u * 2 - 1) * (a + 0.004), 0.312 + 0.028 * (u * 2 - 1) ** 2, (v * 2 - 1) * (b + 0.004)]);
  const e = [];
  const q = (u, v) => [(u * 2 - 1) * (a + 0.004), 0.316 + 0.028 * (u * 2 - 1) ** 2, (v * 2 - 1) * (b + 0.004)];
  for (let i = 0; i <= 14; i++) e.push(q(i / 14, 0));
  for (let i = 1; i <= 6; i++) e.push(q(1, i / 6));
  for (let i = 1; i <= 14; i++) e.push(q(1 - i / 14, 1));
  for (let i = 1; i < 6; i++) e.push(q(0, 1 - i / 6));
  k.tube(e, 0.0075, { seg: 8, closed: true });
  legs(k, [
    [0.19, 0.318, 0.12, 0.25, 0.19],
    [0.19, 0.318, -0.12, 0.25, -0.19],
  ]);
  k.pop();
  return k;
}
function legs(k, rows) {
  for (const [x0, y0, z0, x1, z1] of rows)
    for (const s of [-1, 1]) {
      const p = (t) => [s * lerp(x1, x0, t), y0 * t, lerp(z1, z0, t)];
      k.use('oak', 1.2);
      k.tube([p(0.11), p(0.4), p(0.7), p(1)], (t) => lerp(0.0115, 0.0185, t), { seg: 12 });
      k.use('brass', 1);
      k.tube([p(0), p(0.05), p(0.112)], (t) => lerp(0.0098, 0.0122, t), { seg: 12 });
    }
}
