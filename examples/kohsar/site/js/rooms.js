// rooms.js - the inside of the three carriages you can visit.
// Same local frame as train.js (x forward, y up, z right) but y = 0 is the carriage floor. W = half width of the room.
// A material name may carry a tag: "wood|roof" lifts away with the roof, "brass|small" is left out when seen from far, "wood|doorA" slides.
import { Kit, T, S, RX, RY, RZ, TAU, chain, rrect, arc, lerp, clamp, smooth, rng } from './kit.js';
import { FLOOR, BODY } from './train.js';
export const W = 1.42,
  CEIL = 2.06,
  APEX = 2.6;
const M = S(1, 1, -1),
  I = T(0, 0, 0),
  rect = (a, b, c, d) => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
export const windows = {
  dining: [1, -1].flatMap((side) => [
    ...[0, 1, 2, 3, 4].map((i) => ({ side, x: 5.5 - 3 * i, w: 1.92, y0: 0.82, y1: 1.86 })),
    { side, x: 8.55, w: 0.8, y0: 0.98, y1: 1.7 },
  ]),
  sleeper: [
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ side: -1, x: 7.8 - 2.6 * i, w: 1.55, y0: 0.8, y1: 1.86 })),
    ...[0, 1, 2].flatMap((i) => [
      { side: 1, x: 7.35 - 5.9 * i, w: 1.35, y0: 0.92, y1: 1.86 },
      { side: 1, x: 4.75 - 5.9 * i, w: 1.75, y0: 0.8, y1: 1.86 },
    ]),
  ],
  lounge: [1, -1].flatMap((side) => [
    ...[0, 1, 2, 3, 4].map((i) => ({ side, x: 3.55 - 2.75 * i, w: 2.2, y0: 0.66, y1: 1.88 })),
    { side, x: 7.4, w: 1.5, y0: 0.82, y1: 1.86 },
  ]),
};
let cloth = null;
export const setCloth = (c) => {
  cloth = c;
};

// ---------------------------------------------------------------- walls, ceiling, light fittings
const light = (k, x, y, z, p, r = 0.035) => {
  const m = k.M;
  k.lights.push([
    m[0] * x + m[1] * y + m[2] * z + m[3],
    m[4] * x + m[5] * y + m[6] * z + m[7],
    m[8] * x + m[9] * y + m[10] * z + m[11],
    p,
    r,
  ]);
};
const BEAD = [
    [-0.007, 0],
    [-0.005, 0.006],
    [0, 0.008],
    [0.005, 0.006],
    [0.007, 0],
  ],
  MOULD = [
    [-0.03, 0],
    [-0.028, 0.01],
    [-0.016, 0.02],
    [0, 0.022],
    [0.014, 0.014],
    [0.022, 0.004],
    [0.026, 0],
  ],
  CASING = [
    [-0.062, 0],
    [-0.06, 0.016],
    [-0.046, 0.026],
    [-0.026, 0.026],
    [-0.018, 0.018],
    [-0.006, 0.018],
    [0, 0.01],
    [0.004, -0.02],
  ];
function frame(k, x0, y0, x1, y1, r, mat, prof, z = 0) {
  k.use(mat, 0.8);
  k.sweep(
    prof,
    (r < 0.03 ? rect(x0, y0, x1, y1) : rrect(x0, y0, x1, y1, r, 5)).map((p) => [p[0], p[1], z]),
    { closed: true, up: [0, 0, 1] },
  );
}
// a framed veneer panel in the xy plane facing +z
function panel(k, x0, y0, x1, y1, o = {}) {
  const t = o.tag || '';
  k.use('wood' + t);
  k.shape(rect(x0, y0, x1, y1), [], { z: 0.001, grain: o.grain || 'y' });
  const m = o.m ?? 0.05;
  if (x1 - x0 < m * 2 + 0.04) return;
  k.use((o.mat || 'girih') + t);
  const a = [x0 + m, y0 + m, x1 - m, y1 - m];
  if (o.mat === 'medal') {
    const s = Math.min(a[2] - a[0], a[3] - a[1]),
      cx = (a[0] + a[2]) / 2,
      cy = (a[1] + a[3]) / 2;
    k.use('burl' + t);
    k.shape(rect(...a), [], { z: 0.004 });
    k.use('medal' + t);
    k.shape(rect(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2), [], { z: 0.006, fit: true });
  } else k.shape(rect(...a), [], { z: 0.004 });
  frame(k, a[0], a[1], a[2], a[3], 0.012, 'wood' + t, MOULD, 0.001);
  frame(k, a[0] + 0.022, a[1] + 0.022, a[2] - 0.022, a[3] - 0.022, 0.008, 'brass' + t, BEAD, 0.004);
}
// One long side, drawn for the +z wall and mirrored for the other. Everything faces inward (-z).
function sideWall(k, s, x0, x1, wins, o = {}) {
  const w = wins.filter((q) => q.side === s).sort((a, b) => b.x - a.x),
    holes = w.map((q) => rrect(q.x - q.w / 2, q.y0, q.x + q.w / 2, q.y1, 0.11));
  k.push(s > 0 ? I : M);
  k.push(T(0, 0, W));
  k.use('wood');
  k.shape(rect(x0, 0, x1, CEIL), holes, { flip: true, grain: 'y' });
  for (const h of holes) {
    k.use('wood');
    k.wall(h, 0, 0.14, { inside: true });
    k.use('brass', 0.8);
    k.sweep(
      [
        [-0.012, 0],
        [-0.012, 0.01],
        [0, 0.014],
        [0.01, 0.01],
        [0.014, 0],
      ],
      h.map((p) => [p[0], p[1], 0.1]),
      { closed: true, up: [0, 0, -1] },
    );
    k.use('wood');
    k.sweep(
      CASING.map((p) => [-p[0], p[1]]),
      h.map((p) => [p[0], p[1], 0]),
      { closed: true, up: [0, 0, -1] },
    );
    k.use('brass', 0.6);
    k.sweep(
      BEAD,
      rrect(...bounds(h, 0.034), 0.13).map((p) => [p[0], p[1], -0.024]),
      { closed: true, up: [0, 0, -1] },
    );
  }
  // skirting, dado rail, window shelf, frieze
  k.use('wood');
  k.bx(x0, x1, 0, 0.11, -0.022, 0.02, { b: 0.006 });
  if (!o.noShelf) k.bx(x0, x1, 0.735, 0.772, -0.062, 0.02, { b: 0.012 });
  k.bx(x0, x1, 1.935, 2.06, -0.03, 0.02, { b: 0.008 });
  k.use('brass', 0.6);
  k.bx(x0, x1, 0.112, 0.12, -0.018, 0);
  if (!o.noShelf) k.bx(x0, x1, 0.722, 0.732, -0.03, 0);
  k.bx(x0, x1, 1.955, 1.963, -0.034, -0.028);
  k.bx(x0, x1, 2.032, 2.04, -0.034, -0.028);
  // veneer panels between the piers
  const cuts = o.piers || [x1, ...w.slice(0, -1).map((q, i) => (q.x - q.w / 2 + w[i + 1].x + w[i + 1].w / 2) / 2), x0];
  k.push(RY(Math.PI)); // now +z faces the room, x is mirrored
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i],
      b = cuts[i + 1],
      n = Math.max(1, Math.round((a - b) / 1.1));
    for (let j = 0; j < n; j++) {
      const u0 = -lerp(a, b, j / n) + (j ? 0.02 : 0.11),
        u1 = -lerp(a, b, (j + 1) / n) - (j < n - 1 ? 0.02 : 0.11);
      if (u1 - u0 > 0.16 && !o.plain) panel(k, u0, 0.15, u1, 0.7, { mat: o.dado || 'girih' });
    }
  }
  k.pop();
  for (const x of cuts.slice(1, -1).concat(o.ends || [])) {
    k.use('wood');
    k.bx(x - 0.085, x + 0.085, 0.12, 1.935, -0.026, 0.01, { b: 0.008 });
    if (o.sconce !== false) sconce(k, x, 1.46, -0.026);
    else {
      k.use('burl');
      k.bx(x - 0.05, x + 0.05, 0.86, 1.86, -0.031, 0, { b: 0.004 });
    }
  }
  // cornice with the hidden light strip
  k.use('wood|roof');
  k.sweep(
    [
      [0, 0],
      [0.1, 0],
      [0.125, 0.012],
      [0.13, 0.035],
      [0.1, 0.05],
      [0.08, 0.075],
      [0.05, 0.085],
      [0, 0.09],
    ].map((p) => [-p[0], p[1]]),
    [
      [x1, CEIL, 0],
      [x0, CEIL, 0],
    ],
    { up: [0, 1, 0] },
  );
  k.use('brass|roof', 0.6);
  k.tube(
    [
      [x1, CEIL + 0.008, -0.128],
      [x0, CEIL + 0.008, -0.128],
    ],
    0.007,
    { seg: 6 },
  );
  k.use('cove|roof', 0.4);
  k.bx(x0, x1, CEIL + 0.094, CEIL + 0.1, -0.095, -0.035);
  k.pop();
  k.pop();
}
const bounds = (h, m) => {
  const x = h.map((p) => p[0]),
    y = h.map((p) => p[1]);
  return [Math.min(...x) - m, Math.min(...y) - m, Math.max(...x) + m, Math.max(...y) + m];
};
function sconce(k, x, y, z) {
  k.use('brass', 0.8);
  k.bx(x - 0.032, x + 0.032, y - 0.13, y + 0.1, z - 0.01, z, { b: 0.004 });
  k.tube(
    [
      [x, y - 0.06, z],
      [x, y - 0.075, z - 0.05],
      [x, y - 0.05, z - 0.085],
      [x, y - 0.01, z - 0.085],
    ],
    0.008,
    { seg: 8 },
  );
  k.push(T(x, y, z - 0.085));
  k.lathe(
    [
      [0.012, -0.02],
      [0.034, -0.012],
      [0.04, 0.006],
      [0.03, 0.012],
    ],
    { seg: 16 },
  );
  k.use('shade');
  k.lathe(
    [
      [0.034, 0.01],
      [0.046, 0.05],
      [0.052, 0.1],
      [0.06, 0.15],
      [0.07, 0.176],
    ],
    { seg: 20, crease: 2 },
  );
  k.lathe(
    [
      [0.066, 0.176],
      [0.056, 0.15],
      [0.048, 0.1],
      [0.04, 0.05],
      [0.026, 0.012],
      [0, 0.012],
    ],
    { seg: 20, crease: 2 },
  );
  light(k, 0, 0.11, 0, 1.0);
  k.pop();
}
// arched ceiling between the cornices, with ribs, painted panels and central lamps
function ceiling(k, x0, x1, bays, lamps) {
  const n = 18,
    z = (u) => lerp(-W, W, u),
    y = (u) => CEIL + 0.09 + Math.pow(Math.sin(Math.PI * u), 0.75) * (APEX - CEIL - 0.09);
  k.use('cream|roof');
  k.grid(n, 1, (u, v) => [lerp(x0, x1, v), y(u), z(u)], { flip: true });
  const C = Array.from({ length: n + 1 }, (_, i) => [0, y(i / n), z(i / n)]);
  for (const x of [x0 + 0.03, ...bays, x1 - 0.03]) {
    k.use('wood|roof');
    k.at(T(x, -0.002, 0), () =>
      k.sweep(
        [
          [-0.055, 0],
          [-0.052, 0.02],
          [-0.03, 0.03],
          [0.03, 0.03],
          [0.052, 0.02],
          [0.055, 0],
        ],
        C.map((p) => [p[0], p[1], p[2]]),
        { up: [0, -1, 0] },
      ),
    );
    k.use('brass|roof', 0.5);
    for (const d of [-0.075, 0.075]) k.at(T(x + d, -0.004, 0), () => k.tube(C, 0.005, { seg: 5, open: true }));
  }
  for (const f of [0.3, 0.7]) {
    k.use('wood|roof');
    k.sweep(
      [
        [-0.03, 0],
        [-0.026, 0.014],
        [0.026, 0.014],
        [0.03, 0],
      ],
      [
        [x0, y(f), z(f)],
        [x1, y(f), z(f)],
      ],
      { up: [0, -1, 0] },
    );
    k.use('brass|roof', 0.5);
    k.tube(
      [
        [x0, y(f) - 0.017, z(f)],
        [x1, y(f) - 0.017, z(f)],
      ],
      0.005,
      { seg: 6, open: true },
    );
  }
  for (const x of lamps)
    k.at(T(x, APEX, 0), () => {
      k.use('brass|roof', 0.8);
      k.lathe(
        [
          [0.0, -0.03],
          [0.165, -0.03],
          [0.185, -0.022],
          [0.19, 0],
          [0.2, 0.01],
        ].map((p) => [p[0], p[1]]),
        { seg: 28 },
      );
      k.lathe(
        [
          [0.15, -0.072],
          [0.168, -0.066],
          [0.17, -0.03],
          [0.15, -0.03],
        ],
        { seg: 28 },
      );
      k.use('opal|roof');
      k.lathe(
        [
          [0, -0.15],
          [0.05, -0.146],
          [0.1, -0.128],
          [0.135, -0.098],
          [0.15, -0.066],
        ],
        { seg: 28, crease: 3 },
      );
      k.use('brass|roof', 0.6);
      k.lathe(
        [
          [0, -0.178],
          [0.01, -0.172],
          [0.014, -0.16],
          [0.008, -0.15],
          [0, -0.148],
        ],
        { seg: 12 },
      );
      light(k, 0, -0.16, 0, 2.3, 0.09);
    });
}
// wall across the carriage; o.door = [z0, z1] opening
function bulkhead(k, x, face, o = {}) {
  const d = o.door || [-0.42, 0.42],
    h = 1.98,
    prof = [
      [-W, 0],
      [W, 0],
      [W, CEIL + 0.09],
      ...Array.from({ length: 13 }, (_, i) => {
        const u = 1 - i / 12;
        return [lerp(-W, W, u), CEIL + 0.09 + Math.pow(Math.sin(Math.PI * u), 0.75) * (APEX - CEIL - 0.09)];
      }).slice(1, -1),
      [-W, CEIL + 0.09],
    ];
  k.push(chain(T(x, 0, 0), RY((face * Math.PI) / 2)));
  const f = (z) => -z * face,
    dd = [Math.min(f(d[0]), f(d[1])), Math.max(f(d[0]), f(d[1]))];
  k.use('wood');
  k.slab(prof, [rect(dd[0], 0.001, dd[1], h)], -0.03, 0.03, { grain: 'y' });
  for (const s of [1, -1]) {
    k.push(s > 0 ? T(0, 0, 0.03) : chain(T(0, 0, -0.03), RY(Math.PI)));
    const q = s > 0 ? dd : [-dd[1], -dd[0]];
    for (const [a, b] of [
      [-W + 0.04, q[0] - 0.07],
      [q[1] + 0.07, W - 0.04],
    ])
      if (b - a > 0.2) {
        panel(k, a, 0.15, b, 0.72, { mat: 'girih' });
        panel(k, a, 0.8, b, 1.86, { mat: b - a > 0.45 ? 'medal' : 'velvetpanel' });
        if (o.lamps !== false && b - a > 0.45 && (o.lampSide ?? s) === s) {
          k.push(chain(T((a + b) / 2, 1.33, 0.008), RY(Math.PI)));
          k.pop();
        }
      }
    // architrave and sign
    k.use('wood');
    for (const e of [0, 1]) k.bx(q[e] - (e ? 0 : 0.07), q[e] + (e ? 0.07 : 0), 0, h + 0.02, 0, 0.028, { b: 0.008 });
    k.bx(q[0] - 0.1, q[1] + 0.1, h, h + 0.09, 0, 0.045, { b: 0.012 });
    k.use('brass', 0.6);
    for (const e of [0, 1]) k.bx(q[e] - (e ? -0.012 : 0.02), q[e] + (e ? 0.02 : -0.012), 0.05, h, 0.026, 0.034, { b: 0.002 });
    k.bx(q[0] - 0.1, q[1] + 0.1, h + 0.092, h + 0.1, 0, 0.05);
    k.pop();
  }
  k.pop();
}
function door(k, x, face, z0, z1, tag, o = {}) {
  // glazed sliding door, lies in the plane x
  k.push(chain(T(x, 0, 0), RY((face * Math.PI) / 2)));
  const a = Math.min(-z0 * face, -z1 * face),
    b = Math.max(-z0 * face, -z1 * face),
    g = rrect(a + 0.11, 1.02, b - 0.11, 1.84, 0.06);
  k.use('wood' + tag);
  k.slab(rect(a, 0.01, b, 1.975), [g], -0.018, 0.018, { grain: 'y' });
  for (const s of [1, -1]) {
    k.push(s > 0 ? I : RY(Math.PI));
    const p = s > 0 ? [a, b] : [-b, -a];
    k.push(T(0, 0, 0.018));
    panel(k, p[0] + 0.05, 0.12, p[1] - 0.05, 0.92, { mat: 'medal', tag });
    frame(k, p[0] + 0.11, 1.02, p[1] - 0.11, 1.84, 0.06, 'brass' + tag, BEAD, 0);
    k.use('brass' + tag, 0.8);
    const hx = s * face > 0 ? p[1] - 0.055 : p[0] + 0.055;
    k.tube(
      [
        [hx, 0.98, 0],
        [hx, 0.98, 0.045],
        [hx, 1.22, 0.045],
        [hx, 1.22, 0],
      ],
      0.01,
      { seg: 8 },
    );
    k.pop();
    k.pop();
  }
  k.use('etched' + tag);
  k.at(T(0, 0, 0.004), () => k.shape(g, [], { fit: true }));
  k.pop();
}
// ---------------------------------------------------------------- soft furnishings
function curtain(k, x, dir, z, mat, o = {}) {
  // hangs beside a window edge at x and is gathered toward dir
  const y1 = o.y1 ?? 1.93,
    y0 = o.y0 ?? 0.8,
    w = o.w ?? 0.34,
    r = k.rand() * 6;
  k.use(mat);
  const f = (v) => lerp(1, 0.36, smooth(0, 0.66, v)) + 0.22 * smooth(0.68, 1, v); // v = 0 at the rod
  k.grid(
    64,
    18,
    (u, v) => {
      const g = f(v),
        a = u * TAU * 6.5 + r,
        d = (0.026 + 0.014 * Math.sin(u * 9 + r)) * lerp(1, 0.8, v),
        pull = smooth(0.3, 0.66, v) * (1 - smooth(0.7, 1, v));
      return [
        x + dir * (0.015 + (1 - g) * w * 0.04 + u * w * g) + Math.sin(a * 2) * 0.0016,
        lerp(y1, y0, v),
        z - 0.045 - d * Math.sin(a) - 0.018 * pull * Math.sin(u * Math.PI),
      ];
    },
    { flip: dir > 0, two: true, us: 0.9 },
  );
  k.use('brass', 0.7);
  const ty = lerp(y1, y0, 0.67);
  k.tube(
    arc(0, 0, 1, -0.3, Math.PI + 0.3, 10).map(([a, b]) => [x + dir * (0.075 + a * 0.075), ty - 0.01 * b, z - 0.045 - b * 0.055]),
    0.009,
    { seg: 6 },
  );
}
const rod = (k, x0, x1, z) => {
  k.use('brass', 0.8);
  k.tube(
    [
      [x0, 1.955, z - 0.05],
      [x1, 1.955, z - 0.05],
    ],
    0.011,
    { seg: 8 },
  );
  for (const x of [x0, x1]) k.sphere(x, 1.955, z - 0.05, 0.02, { seg: 10, rows: 6 });
};
function windowDress(k, s, q, mat) {
  k.push(s > 0 ? I : M);
  const a = q.x - q.w / 2,
    b = q.x + q.w / 2,
    z = W - 0.028;
  rod(k, a - 0.1, b + 0.1, z);
  curtain(k, a - 0.09, 1, z, mat, { y0: q.y0 - 0.06, w: Math.min(0.36, q.w * 0.2) });
  curtain(k, b + 0.09, -1, z, mat, { y0: q.y0 - 0.06, w: Math.min(0.36, q.w * 0.2) });
  k.pop();
}
// table lamp with a pleated silk shade
export function tableLamp(o = {}) {
  const k = new Kit(61);
  k.lights = [];
  const h = o.h ?? 0.2,
    r = o.r ?? 0.098;
  k.use('brass');
  k.lathe(
    [
      [0, 0],
      [0.06, 0],
      [0.062, 0.006],
      [0.05, 0.014],
      [0.026, 0.022],
      [0.018, 0.034],
    ],
    { seg: 24 },
  );
  k.use('onyx');
  k.lathe(
    [
      [0.018, 0.034],
      [0.034, 0.05],
      [0.04, 0.075],
      [0.03, 0.105],
      [0.016, 0.125],
    ],
    { seg: 24, crease: 2 },
  );
  k.use('brass');
  k.lathe(
    [
      [0.016, 0.125],
      [0.022, 0.131],
      [0.014, 0.14],
      [0.007, 0.15],
      [0.007, h + 0.12],
    ],
    { seg: 14 },
  );
  k.use('shade');
  const n = 56,
    pl = (R, y, s) =>
      k.grid(
        n * 2,
        5,
        (u, v) => {
          const a = u * TAU,
            q = lerp(R, R * 0.6, Math.pow(v, 0.85)) + (Math.round(u * n * 2) % 2 ? 0.0026 : -0.0026);
          return [Math.cos(a) * q, y + v * h * 0.62, -Math.sin(a) * q];
        },
        { closeU: true, flip: s < 0 },
      );
  pl(r, h - 0.035, 1);
  pl(r - 0.004, h - 0.035, -1);
  k.use('gold', 0.6);
  for (const [y, q] of [
    [h - 0.035, r],
    [h - 0.035 + h * 0.62, r * 0.6],
  ])
    k.tube(
      arc(0, 0, q + 0.001, 0, TAU, 28)
        .slice(0, 28)
        .map(([a, b]) => [a, y, b]),
      0.0032,
      { seg: 6, closed: true },
    );
  k.use('brass');
  k.sphere(0, h + 0.105, 0, 0.01, { seg: 8, rows: 6 });
  light(k, 0, h + 0.02, 0, 1.25, 0.03);
  return k;
}
const put = (k, o, m) => {
  k.add(o, m);
  const q = k.M;
  if (o.lights) for (const l of o.lights) k.at(m, () => light(k, l[0], l[1], l[2], l[3], l[4]));
};
export function armchair(mat, o = {}) {
  // faces +x
  const k = new Kit(62),
    r = 0.315,
    n = 34,
    A = 2.08,
    top = (a) => lerp(0.98, 0.655, smooth(0.55, 1.75, Math.abs(a))),
    ang = (u) => Math.PI + lerp(-A, A, u);
  k.use(mat);
  const ch = (a) => 0.011 * Math.abs(Math.sin(a * 6)); // channels
  k.grid(
    n * 3,
    7,
    (u, v) => {
      const a = lerp(-A, A, u),
        q = r - 0.075 - 0.012 + ch(a) - 0.012 * Math.sin(v * Math.PI),
        y = lerp(0.34, top(a) - 0.035, v),
        c = Math.cos(ang(u)),
        s = Math.sin(ang(u)),
        lean = 0.05 * v * Math.max(0, Math.cos(a));
      return [c * (q + lean), y, -s * q];
    },
    { flip: true },
  );
  k.grid(
    n,
    5,
    (u, v) => {
      const a = lerp(-A, A, u),
        q = r + 0.012 * Math.sin(v * Math.PI),
        y = lerp(0.2, top(a) - 0.035, v),
        c = Math.cos(ang(u)),
        s = Math.sin(ang(u)),
        lean = 0.05 * v * Math.max(0, Math.cos(a));
      return [c * (q + lean), y, -s * q];
    },
    {},
  );
  k.grid(
    n,
    8,
    (u, v) => {
      const a = lerp(-A, A, u),
        b = v * Math.PI,
        q = r - 0.0435 + Math.cos(b) * 0.0435,
        y = top(a) - 0.035 + Math.sin(b) * 0.036,
        c = Math.cos(ang(u)),
        s = Math.sin(ang(u)),
        lean = 0.05 * Math.max(0, Math.cos(a));
      return [c * (q + lean), y, -s * q];
    },
    {},
  );
  for (const e of [0, 1])
    k.grid(
      8,
      4,
      (u, v) => {
        const a = e ? A : -A,
          b = Math.PI * u,
          q = r - 0.0435 + Math.cos(b) * 0.0435,
          y = lerp(0.2, top(a) - 0.035 + Math.sin(b) * 0.036, v),
          g = Math.PI + a;
        return [Math.cos(g) * q, y, -Math.sin(g) * q];
      },
      { flip: !e },
    );
  k.use('gold', 0.5);
  k.tube(
    Array.from({ length: n + 1 }, (_, i) => {
      const a = lerp(-A, A, i / n),
        g = ang(i / n),
        lean = 0.05 * Math.max(0, Math.cos(a));
      return [Math.cos(g) * (r + 0.001 + lean), top(a) - 0.034, -Math.sin(g) * (r + 0.001)];
    }),
    0.0052,
    { seg: 6 },
  );
  k.use(mat);
  k.push(T(0.015, 0.4, 0));
  k.grid(
    20,
    4,
    (u, v) => {
      const a = u * TAU,
        q = 0.245 * (1 - 0.05 * v * v),
        e = Math.pow(Math.abs(Math.cos(a)), 3) * Math.max(0, Math.cos(a)) * 0.045;
      return [Math.cos(a) * q + e, lerp(-0.1, 0.055, v), -Math.sin(a) * q];
    },
    { closeU: true },
  );
  k.grid(
    20,
    5,
    (u, v) => {
      const a = u * TAU,
        q = 0.245 * 0.95 * (1 - v),
        e = Math.pow(Math.abs(Math.cos(a)), 3) * Math.max(0, Math.cos(a)) * 0.045 * (1 - v);
      return [Math.cos(a) * q + e, 0.055 + 0.035 * Math.sin((Math.PI / 2) * v), -Math.sin(a) * q];
    },
    { closeU: true },
  );
  k.pop();
  k.use('wood');
  k.lathe(
    [
      [0, 0.19],
      [0.3, 0.19],
      [0.306, 0.2],
      [0.306, 0.225],
      [0.29, 0.235],
    ],
    { seg: 28 },
  );
  for (const [x, z] of [
    [0.2, 0.2],
    [0.2, -0.2],
    [-0.21, 0.19],
    [-0.21, -0.19],
  ]) {
    k.at(T(x, 0, z), () => {
      k.use('wood');
      k.lathe(
        [
          [0.013, 0.035],
          [0.021, 0.12],
          [0.024, 0.195],
        ],
        { seg: 12 },
      );
      k.use('brass', 0.6);
      k.lathe(
        [
          [0, 0],
          [0.012, 0],
          [0.0135, 0.036],
          [0.013, 0.038],
        ],
        { seg: 12 },
      );
    });
  }
  return k;
}
export function bench(mat, len) {
  // faces +x, length along z, back at x = -.36
  const k = new Kit(63),
    n = Math.round(len / 0.14),
    chan = (u) => 0.5 + 0.5 * Math.abs(Math.sin(u * n * Math.PI)) ** 0.55;
  k.use(mat);
  const back = [
    [-0.2, 0.4],
    [-0.215, 0.6],
    [-0.235, 0.82],
    [-0.26, 1.02],
    [-0.285, 1.13],
    [-0.315, 1.175],
    [-0.35, 1.17],
    [-0.362, 1.12],
  ];
  const P = (v) => {
    const q = v * (back.length - 1),
      i = Math.min(back.length - 2, Math.floor(q)),
      f = q - i;
    return [lerp(back[i][0], back[i + 1][0], f), lerp(back[i][1], back[i + 1][1], f)];
  };
  k.grid(
    n * 8,
    16,
    (u, v) => {
      const [x, y] = P(v),
        c = 0.03 * chan(u) * (1 - smooth(0.62, 0.8, v));
      return [x + c, y, lerp(len / 2, -len / 2, u)];
    },
    { us: len },
  );
  const seat = (v) => {
    const pts = [
        [-0.21, 0.455],
        [0, 0.475],
        [0.17, 0.47],
        [0.235, 0.445],
        [0.255, 0.4],
        [0.25, 0.34],
        [0.235, 0.3],
      ],
      q = v * (pts.length - 1),
      i = Math.min(pts.length - 2, Math.floor(q)),
      f = q - i;
    return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)];
  };
  k.grid(
    n * 8,
    12,
    (u, v) => {
      const [x, y] = seat(v),
        c = 0.02 * chan(u);
      return [x + c * (v > 0.6 ? 0.8 : 0), y + c * (v <= 0.6 ? 1 : 0.3), lerp(len / 2, -len / 2, u)];
    },
    { us: len, flip: true },
  );
  for (const e of [1, -1]) {
    const pr = Array.from({ length: 17 }, (_, i) => P(i / 16));
    k.push(T(0, 0, e * (len / 2 - 0.001)));
    k.shape(
      [
        [-0.345, 0.33],
        ...Array.from({ length: 13 }, (_, i) => seat(1 - i / 12)).filter((q) => q[0] > -0.2),
        ...pr.map((q) => [q[0], q[1]]),
        [-0.345, 1.1],
      ],
      [],
      { flip: e < 0 },
    );
    k.pop();
  }
  k.grid(1, 1, (u, v) => [-0.352, lerp(0.32, 1.13, v), lerp(-len / 2, len / 2, u)], { flip: true });
  k.use('wood');
  k.bx(-0.34, 0.2, 0.06, 0.32, -len / 2, len / 2, { b: 0.008 });
  k.use('brass', 0.6);
  k.bx(0.198, 0.204, 0.1, 0.112, -len / 2 + 0.02, len / 2 - 0.02);
  k.bx(0.198, 0.204, 0.27, 0.282, -len / 2 + 0.02, len / 2 - 0.02);
  return k;
}
function benchEnd(k, z) {
  // shaped wooden side at the aisle end of a bench
  const o = [
      [0.26, 0],
      [0.26, 0.3],
      [0.235, 0.52],
      [0.1, 0.6],
      [-0.06, 0.68],
      [-0.16, 0.86],
      [-0.22, 1.12],
      [-0.27, 1.205],
      [-0.34, 1.215],
      [-0.375, 1.17],
      [-0.375, 0],
    ],
    c = [];
  for (let i = 0; i < o.length; i++) {
    const a = o[i],
      b = o[(i + 1) % o.length];
    for (let j = 0; j < 4; j++) c.push([lerp(a[0], b[0], j / 4), lerp(a[1], b[1], j / 4)]);
  }
  const s = c.map((p, i) => {
    if (p[1] < 0.01 || p[0] < -0.37) return p;
    const a = c[(i + c.length - 1) % c.length],
      b = c[(i + 1) % c.length];
    return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
  });
  k.push(T(0, 0, z));
  k.use('wood');
  k.slab(s, [], -0.022, 0.022, { grain: 'y' });
  k.use('brass', 0.6);
  for (const e of [-0.023, 0.023])
    k.tube(
      s.filter((p) => p[1] > 0.05 && p[0] > -0.36).map((p) => [p[0] - 0.018 * Math.sign(p[0] + 0.1), p[1] - 0.018, e]),
      0.005,
      { seg: 6 },
    );
  k.pop();
}
function drape(k, name, mat, m) {
  const c = cloth[name],
    g = (i, j) => {
      const q = (clamp(j, 0, c.nz) * (c.nx + 1) + clamp(i, 0, c.nx)) * 3;
      return [c.p[q] / 2000, c.p[q + 1] / 2000, c.p[q + 2] / 2000];
    };
  k.push(m || I);
  k.use(mat);
  k.grid(c.nx, c.nz, (u, v) => g(Math.round(u * c.nx), Math.round((1 - v) * c.nz)), { two: false });
  k.grid(
    c.nx,
    c.nz,
    (u, v) => {
      const p = g(Math.round(u * c.nx), Math.round((1 - v) * c.nz));
      return [p[0] * 0.996, p[1] - 0.003, p[2] * 0.996];
    },
    { flip: true },
  );
  k.pop();
}
// ---------------------------------------------------------------- things on tables
const plate = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(64);
    p.use('porcelain|small');
    p.lathe(
      [
        [0, 0.004],
        [0.055, 0.004],
        [0.072, 0.01],
        [0.112, 0.019],
        [0.114, 0.021],
        [0.11, 0.021],
        [0.07, 0.014],
        [0.052, 0.009],
        [0, 0.009],
      ],
      { seg: 26, crease: 1.2 },
    );
    p.use('gold|small', 0.5);
    p.lathe(
      [
        [0.104, 0.0195],
        [0.108, 0.0205],
      ],
      { seg: 26 },
    );
    return p;
  };
})();
const glass = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(65);
    p.use('crystal|small');
    p.lathe(
      [
        [0, 0],
        [0.03, 0],
        [0.031, 0.003],
        [0.006, 0.009],
        [0.0045, 0.05],
        [0.012, 0.06],
        [0.03, 0.078],
        [0.036, 0.105],
        [0.032, 0.14],
      ],
      { seg: 16, crease: 1.4 },
    );
    return p;
  };
})();
const cup = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(66);
    p.use('porcelain|small');
    p.lathe(
      [
        [0, 0.004],
        [0.034, 0.004],
        [0.062, 0.013],
        [0.064, 0.015],
        [0.032, 0.009],
        [0, 0.009],
      ],
      { seg: 20 },
    );
    p.lathe(
      [
        [0.018, 0.01],
        [0.022, 0.014],
        [0.036, 0.034],
        [0.042, 0.06],
        [0.0405, 0.06],
        [0.034, 0.036],
        [0.018, 0.018],
        [0, 0.017],
      ],
      { seg: 20, crease: 1.2 },
    );
    p.tube(
      [
        [0.04, 0.052, 0],
        [0.058, 0.05, 0],
        [0.058, 0.032, 0],
        [0.034, 0.026, 0],
      ],
      0.0035,
      { seg: 6 },
    );
    p.use('gold|small', 0.5);
    p.lathe(
      [
        [0.0405, 0.0585],
        [0.0425, 0.0605],
      ],
      { seg: 20 },
    );
    p.use('tea|small');
    p.at(T(0, 0.05, 0), () =>
      p.lathe(
        [
          [0, 0],
          [0.0385, 0],
        ]
          .reverse()
          .map((q) => [q[0], 0]),
        { seg: 16 },
      ),
    );
    return p;
  };
})();
const teapot = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(67);
    p.use('silver|small');
    p.lathe(
      [
        [0, 0],
        [0.045, 0],
        [0.048, 0.008],
        [0.036, 0.016],
        [0.062, 0.036],
        [0.078, 0.07],
        [0.07, 0.104],
        [0.044, 0.126],
        [0.04, 0.13],
        [0.046, 0.134],
        [0.03, 0.152],
        [0.01, 0.16],
        [0.006, 0.168],
        [0.013, 0.178],
        [0, 0.188],
      ],
      { seg: 28, crease: 0.8 },
    );
    p.tube(
      [
        [0.066, 0.05, 0],
        [0.098, 0.066, 0],
        [0.112, 0.1, 0],
        [0.132, 0.128, 0],
      ],
      (u) => lerp(0.017, 0.008, u),
      { seg: 10 },
    );
    p.tube(
      [
        [-0.066, 0.104, 0],
        [-0.104, 0.116, 0],
        [-0.12, 0.084, 0],
        [-0.1, 0.052, 0],
        [-0.07, 0.046, 0],
      ],
      0.0062,
      { seg: 8 },
    );
    return p;
  };
})();
const cutlery = (k, x, z, a) => {
  k.use('silver|small', 0.7);
  k.push(chain(T(x, 0, z), RY(a)));
  k.bx(-0.095, 0.04, 0.001, 0.004, -0.005, 0.005, { b: 0.001 });
  k.bx(0.04, 0.098, 0.001, 0.003, -0.009, 0.008, { b: 0.001 });
  k.pop();
};
const roses = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(68);
    const r = rng(3);
    p.use('silver|small');
    p.lathe(
      [
        [0, 0],
        [0.028, 0],
        [0.03, 0.005],
        [0.016, 0.016],
        [0.022, 0.05],
        [0.026, 0.08],
        [0.018, 0.104],
        [0.024, 0.118],
      ],
      { seg: 18, crease: 1.2 },
    );
    const at = [
      [0, 0.185, 0],
      [0.04, 0.165, 0.018],
      [-0.036, 0.168, 0.024],
      [0.012, 0.16, -0.042],
      [-0.024, 0.158, -0.03],
      [0.028, 0.15, 0.046],
    ];
    at.forEach(([x, y, z], q) => {
      p.use('leaf|small');
      p.tube(
        [
          [x * 0.2, 0.11, z * 0.2],
          [x * 0.6, 0.14, z * 0.6],
          [x, y - 0.012, z],
        ],
        0.0016,
        { seg: 4 },
      );
      p.use((q % 3 === 1 ? 'petalb' : 'petal') + '|small');
      p.push(chain(T(x, y, z), RX(z * 9), RZ(-x * 9), RY(r() * 6)));
      for (let l = 0; l < 4; l++) {
        const R = 0.008 + l * 0.0062,
          h = 0.03 - l * 0.0025,
          n = 3 + l;
        for (let i = 0; i < n; i++) {
          const a0 = ((i + l * 0.5) / n) * TAU,
            wd = (TAU / n) * 0.72;
          p.grid(
            5,
            4,
            (u, v) => {
              const a = a0 + (u - 0.5) * wd * 1.5,
                e = Math.sin(u * Math.PI),
                q = R * (0.35 + 0.85 * Math.pow(v, 0.7)) + 0.006 * v * v * l * 0.5;
              return [Math.cos(a) * q, h * v * (0.72 + 0.28 * e) - 0.002 * l * v, -Math.sin(a) * q];
            },
            { two: true },
          );
        }
      }
      p.pop();
    });
    p.use('leaf|small');
    for (let i = 0; i < 9; i++)
      p.push(chain(T(0, 0.118 + r() * 0.02, 0), RY(i * 0.7), RZ(0.35 + r() * 0.5)))
        .grid(
          3,
          3,
          (u, v) => {
            const L = 0.06 * u,
              q = 0.014 * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02));
            return [L + 0.012, 0.006 * Math.sin(u * 3), (v - 0.5) * 2 * q];
          },
          { two: true },
        )
        .pop();
    return p;
  };
})();
const pomegranates = (() => {
  let p;
  return () => {
    if (p) return p;
    p = new Kit(69);
    p.use('silver|small');
    p.lathe(
      [
        [0, 0],
        [0.04, 0],
        [0.042, 0.006],
        [0.018, 0.014],
        [0.018, 0.03],
        [0.06, 0.046],
        [0.1, 0.072],
        [0.112, 0.088],
        [0.108, 0.088],
        [0.056, 0.054],
        [0, 0.046],
      ],
      { seg: 26, crease: 1.2 },
    );
    for (const [x, y, z, a] of [
      [0.044, 0.096, 0.012, 0.3],
      [-0.04, 0.096, 0.03, -0.4],
      [-0.006, 0.096, -0.046, 0.5],
      [0, 0.152, 0.002, 0.15],
    ])
      (p.push(chain(T(x, y, z), RZ(a), RX(a * 0.7))),
        p.use('anaar|small'),
        p.lathe(
          [
            [0, -0.04],
            [0.022, -0.035],
            [0.038, -0.014],
            [0.04, 0.008],
            [0.028, 0.031],
            [0.011, 0.038],
            [0.01, 0.046],
            [0.016, 0.058],
            [0.012, 0.056],
            [0.006, 0.044],
            [0, 0.042],
          ],
          { seg: 16, crease: 1.4 },
        ),
        p.pop());
    return p;
  };
})();
function napkin(k, x, z) {
  // folded, held by a brass ring
  k.use('linen|small');
  k.push(chain(T(x, 0.022, z), RY(0.5)));
  for (const s of [1, -1])
    k.grid(
      14,
      6,
      (u, v) => {
        const t = u * 2 - 1,
          w = lerp(0.016, 0.052, Math.pow(Math.abs(t), 1.2)),
          q = v * 2 - 1;
        return [
          t * 0.088,
          s > 0 ? 0.009 * (1 - q * q * 0.6) + 0.004 * Math.sin(q * 9 + t * 2) * Math.abs(t) + 0.003 : -0.01 * (1 - Math.abs(q)),
          -q * w * s,
        ];
      },
      {},
    );
  k.use('brass|small', 0.6);
  k.push(RY(Math.PI / 2))
    .tube(
      arc(0, 0, 1, 0, TAU, 18)
        .slice(0, 18)
        .map(([a, b]) => [a * 0.019, b * 0.014 + 0.003, 0]),
      0.0036,
      { seg: 6, closed: true },
    )
    .pop();
  k.pop();
}
function setTable(k, seats, y) {
  k.push(T(0, y, 0));
  for (const [x, z, a] of seats)
    k.at(chain(T(x, 0, z), RY(a)), () => {
      k.add(plate(), I);
      napkin(k, 0, 0);
      cutlery(k, -0.0, 0.15, 0);
      cutlery(k, 0, -0.15, 0);
      cutlery(k, 0.012, -0.172, 0);
      k.add(glass(), T(-0.135, 0, 0.12));
    });
  k.pop();
}

// ---------------------------------------------------------------- carriage 1: dining
export function dining() {
  const k = new Kit(101);
  k.lights = [];
  k.push(T(0, FLOOR, 0));
  const w = windows.dining,
    x0 = -8.45,
    x1 = 7.15,
    h = BODY.len / 2 - 0.06,
    bays = [5.5, 2.5, -0.5, -3.5, -6.5];
  floor(k, -h, h, 0.82);
  for (const s of [1, -1]) {
    sideWall(
      k,
      s,
      x0,
      x1,
      w.filter((q) => q.x < 7),
      { piers: [x1, 4, 1, -2, -5, x0], ends: [x1 - 0.1, x0 + 0.1] },
    );
    for (const q of w) if (q.side === s && q.x < 7) windowDress(k, s, q, 'velvetG');
    sideWall(
      k,
      s,
      x1,
      h,
      w.filter((q) => q.x > 7),
      { plain: true, sconce: false },
    );
    sideWall(k, s, -h, x0, [], { plain: true, sconce: false });
  }
  ceiling(k, -h, h, [x1, 4, 1, -2, -5, x0], [9, 5.5, 2.5, -0.5, -3.5, -6.5, -9.6]);
  bulkhead(k, x1, -1);
  bulkhead(k, x0, 1);
  bulkhead(k, h - 0.02, -1, { lamps: false });
  bulkhead(k, -h + 0.02, 1, { lamps: false });
  const lamp = tableLamp(),
    chair = armchair('velvetG'),
    B = bench('velvetG', 0.9);
  bays.forEach((x, i) => {
    // booth for four on the outer side
    k.at(T(x, 0, 0.955), () => {
      for (const s of [1, -1])
        k.at(s > 0 ? T(-1.085, 0, 0) : chain(T(1.085, 0, 0), RY(Math.PI)), () => {
          k.add(B, I);
          benchEnd(k, s * -0.472);
        });
      k.use('wood');
      k.cyl(0, 0, 0, 0.045, 0.72, { seg: 16 });
      k.lathe(
        [
          [0, 0],
          [0.2, 0],
          [0.205, 0.015],
          [0.06, 0.045],
          [0.045, 0.08],
        ],
        { seg: 24 },
      );
      drape(k, 'four', 'linen');
      const y = 0.739;
      setTable(
        k,
        [
          [-0.24, 0.19, 0],
          [-0.24, -0.21, 0],
          [0.24, 0.19, Math.PI],
          [0.24, -0.21, Math.PI],
        ],
        y,
      );
      put(k, lamp, T(0, y, 0.36));
      k.add(roses(), T(0.0, y, 0.02));
    });
    // table for two on the valley side
    k.at(T(x, 0, -1.0), () => {
      k.at(T(-0.7, 0, 0), () => k.add(chair, RY(-0.1)));
      k.at(T(0.7, 0, 0), () => k.add(chair, RY(Math.PI + 0.1)));
      k.use('wood');
      k.cyl(0, 0, 0, 0.04, 0.72, { seg: 16 });
      k.lathe([[0, 0], [0.18, 0], [0.185, 0.015], 0.05 && [0.05, 0.045], [0.04, 0.08]], { seg: 24 });
      drape(k, 'two', 'linen');
      const y = 0.739;
      setTable(
        k,
        [
          [-0.2, 0.04, 0],
          [0.2, 0.04, Math.PI],
        ],
        y,
      );
      put(k, lamp, T(0, y, -0.23));
      if (i % 2) k.add(pomegranates(), T(0.0, y, 0.1));
      else {
        k.add(teapot(), chain(T(0.0, y, 0.12), RY(0.8)));
      }
    });
  });
  // pantry behind the forward wall: counter, shelves, samovar
  k.use('wood');
  k.bx(7.35, 10.45, 0, 0.88, 0.62, 1.4, { b: 0.01 });
  k.use('onyx');
  k.bx(7.33, 10.47, 0.88, 0.915, 0.6, 1.41, { b: 0.008 });
  k.use('wood');
  k.bx(7.35, 10.45, 0, 2.0, -1.4, -1.02, { b: 0.01 });
  for (let i = 0; i < 16; i++) {
    const x = 7.55 + i * 0.18;
    k.add(i % 3 ? cup() : glass(), T(x, 0.915, 0.85 + 0.2 * (i % 2)));
  }
  k.add(teapot(), T(9.4, 0.915, 1.15));
  k.add(pomegranates(), T(8.0, 0.915, 1.15));
  k.at(T(10.0, 0.915, 1.02), () => samovar(k));
  k.pop();
  return k;
}
function samovar(k) {
  k.use('brass');
  k.lathe(
    [
      [0, 0],
      [0.1, 0],
      [0.105, 0.012],
      [0.05, 0.03],
      [0.05, 0.06],
      [0.09, 0.09],
      [0.125, 0.17],
      [0.13, 0.27],
      [0.1, 0.34],
      [0.085, 0.36],
      [0.095, 0.37],
      [0.06, 0.4],
      [0.045, 0.47],
      [0.055, 0.48],
      [0, 0.485],
    ],
    { seg: 28, crease: 0.9 },
  );
  k.tube(
    [
      [0.12, 0.14, 0],
      [0.18, 0.14, 0],
      [0.185, 0.11, 0],
    ],
    0.012,
    { seg: 8 },
  );
  for (const s of [1, -1])
    k.tube(
      [
        [0, 0.29, s * 0.125],
        [0, 0.3, s * 0.18],
        [0, 0.24, s * 0.185],
        [0, 0.22, s * 0.128],
      ],
      0.009,
      { seg: 8 },
    );
}
function floor(k, x0, x1, rw) {
  k.use('parquet');
  k.at(RX(-Math.PI / 2), () => k.shape(rect(x0, -W, x1, W)));
  k.use('carpet');
  k.grid(1, 1, (u, v) => [lerp(x0 + 0.1, x1 - 0.1, u), 0.009, lerp(rw / 2, -rw / 2, v)], { uv: (u, v) => [lerp(x0, x1, u) / rw, v] });
  k.use('brass', 0.4);
  for (const s of [1, -1]) k.bx(x0 + 0.1, x1 - 0.1, 0, 0.011, s * (rw / 2 + 0.006) - 0.006, s * (rw / 2 + 0.006) + 0.006);
}

// ---------------------------------------------------------------- carriage 2: sleeper
export const CABINS = [
    { x1: 9.0, x0: 3.15, mat: 'velvetR', name: 'Anaar' },
    { x1: 3.1, x0: -2.75, mat: 'velvetB', name: 'Feroza' },
    { x1: -2.8, x0: -8.65, mat: 'velvetY', name: 'Zafran' },
  ],
  PART = -0.6;
export function sleeper() {
  const k = new Kit(102);
  k.lights = [];
  k.push(T(0, FLOOR, 0));
  const w = windows.sleeper,
    h = BODY.len / 2 - 0.06,
    xa = 9.05,
    xb = -8.7;
  k.use('parquet');
  k.at(RX(-Math.PI / 2), () => k.shape(rect(-h, -W, h, W)));
  k.use('carpet');
  k.grid(1, 1, (u, v) => [lerp(-h + 0.1, h - 0.1, u), 0.009, lerp(-0.7, -1.32, v)], { uv: (u, v) => [lerp(-h, h, u) / 0.62, v] });
  sideWall(k, -1, -h, h, w, { piers: [h, 6.5, 3.9, 1.3, -1.3, -3.9, -6.5, -h], sconce: false });
  for (const q of w) if (q.side < 0) windowDress(k, -1, q, 'velvetR');
  sideWall(k, 1, xb, xa, w, { piers: [xa, 6.15, 3.125, 0.25, -2.775, -5.65, xb], sconce: false });
  sideWall(k, 1, xa, h, [], { plain: true, sconce: false });
  sideWall(k, 1, -h, xb, [], { plain: true, sconce: false });
  ceiling(k, -h, h, [xa, 3.125, -2.775, xb], [9.9, 6.0, 0.15, -5.7, -9.8]);
  for (const x of [7.8, 5.2, 2.6, 0, -2.6, -5.2, -7.8])
    k.at(T(x, 2.25, -1.02), () => {
      k.use('brass|roof', 0.7);
      k.lathe(
        [
          [0, 0.2],
          [0.05, 0.12],
          [0.055, 0.02],
          [0.045, 0.01],
        ],
        { seg: 16 },
      );
      k.use('opal|roof');
      k.lathe(
        [
          [0, -0.05],
          [0.03, -0.042],
          [0.046, -0.015],
          [0.045, 0.012],
        ],
        { seg: 16, crease: 3 },
      );
      light(k, 0, -0.075, 0, 0.8, 0.04);
    });
  bulkhead(k, h - 0.02, -1, { lamps: false });
  bulkhead(k, -h + 0.02, 1, { lamps: false });
  // long corridor wall with one door per cabin
  const doors = CABINS.map((c) => [c.x0 + 2.35, c.x0 + 3.07]),
    open = doors.map(([a, b]) => rect(a, 0.001, b, 1.98));
  k.push(T(0, 0, PART));
  k.use('wood');
  k.shape(rect(xb, 0, xa, CEIL + 0.47), open, { z: 0.025, grain: 'y' });
  k.shape(rect(xb, 0, xa, CEIL + 0.47), open, { z: -0.025, flip: true, grain: 'y' });
  for (const o of open) k.wall(o, -0.025, 0.025, { inside: true });
  for (const x of [xa, xb]) k.bx(x - 0.02, x + 0.02, 0, CEIL + 0.45, -0.025, 0.025);
  const solid = [];
  let p = xa;
  for (const [a, b] of doors) {
    solid.push([p, b + 0.08]);
    p = a - 0.08;
  }
  solid.push([p, xb]);
  for (const f of [1, -1]) {
    k.push(f > 0 ? T(0, 0, 0.025) : chain(T(0, 0, -0.025), RY(Math.PI)));
    for (const [b, a] of solid) {
      const L = b - a,
        n = Math.max(1, Math.round(L / 0.95));
      for (let i = 0; i < n; i++) {
        let q0 = lerp(a, b, i / n) + 0.03,
          q1 = lerp(a, b, (i + 1) / n) - 0.03;
        if (f < 0) [q0, q1] = [-q1, -q0];
        panel(k, q0, 0.15, q1, 0.72, { mat: 'girih' });
        panel(k, q0, 0.8, q1, 1.88, { mat: f < 0 && i === n >> 1 ? 'medal' : 'burl' });
      }
    }
    k.use('wood');
    const X = (a, b) => (f > 0 ? [a, b] : [-b, -a]);
    let q = X(xb, xa);
    k.bx(q[0], q[1], 0.735, 0.772, 0, 0.035, { b: 0.01 });
    k.bx(q[0], q[1], 0, 0.11, 0, 0.02, { b: 0.005 });
    k.bx(q[0], q[1], 1.99, 2.1, 0, 0.03, { b: 0.008 });
    k.use('brass', 0.5);
    k.bx(q[0], q[1], 0.722, 0.732, 0, 0.024);
    k.bx(q[0], q[1], 2.004, 2.012, 0, 0.034);
    for (const [a, b] of doors) {
      const e = X(a, b);
      k.use('wood');
      k.bx(e[0] - 0.06, e[0], 0, 2.0, 0, 0.036, { b: 0.008 });
      k.bx(e[1], e[1] + 0.06, 0, 2.0, 0, 0.036, { b: 0.008 });
      k.use('brass', 0.5);
      k.bx(e[0] - 0.008, e[0], 0.04, 1.98, 0.034, 0.042);
      k.bx(e[1], e[1] + 0.008, 0.04, 1.98, 0.034, 0.042);
    }
    k.pop();
  }
  k.pop();
  for (const [a, b] of solid.slice(0, 3)) k.at(chain(T(b + 0.3, 0, PART - 0.025)), () => sconce(k, 0, 1.52, 0));
  // sliding doors, drawn shut; the page slides them along x
  doors.forEach(([a, b], i) => {
    const tag = '|cab' + i;
    k.push(T(0, 0, PART + 0.055));
    k.use('wood' + tag);
    k.slab(rect(a - 0.02, 0.01, b + 0.02, 1.985), [], -0.016, 0.016, { grain: 'y' });
    for (const f of [1, -1]) {
      k.push(f > 0 ? T(0, 0, 0.016) : chain(T(0, 0, -0.016), RY(Math.PI)));
      const q = f > 0 ? [a, b] : [-b, -a];
      panel(k, q[0] + 0.03, 0.1, q[1] - 0.03, 0.84, { mat: 'girih', tag });
      panel(k, q[0] + 0.03, 0.92, q[1] - 0.03, 1.9, { mat: 'medal', tag });
      k.use('brass' + tag, 0.8);
      const hx = f > 0 ? q[0] + 0.05 : q[1] - 0.05;
      k.tube(
        [
          [hx, 0.8, 0],
          [hx, 0.8, 0.04],
          [hx, 1.02, 0.04],
          [hx, 1.02, 0],
        ],
        0.009,
        { seg: 8 },
      );
      k.pop();
    }
    k.pop();
  });
  for (const x of [xa, 3.125, -2.775, xb]) cross(k, x);
  CABINS.forEach((c, i) =>
    cabin(
      k,
      c,
      w.filter((q) => q.side > 0 && q.x < c.x1 && q.x > c.x0),
    ),
  );
  k.pop();
  return k;
}
function cross(k, x) {
  // wall between two cabins
  const z0 = PART + 0.02,
    y = (z) => {
      const u = (z + W) / (2 * W);
      return CEIL + 0.09 + Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.75) * (APEX - CEIL - 0.09);
    },
    top = Array.from({ length: 11 }, (_, i) => {
      const z = lerp(W, z0, i / 10);
      return [-z, y(z) - 0.005];
    });
  k.push(chain(T(x, 0, 0), RY(Math.PI / 2)));
  k.use('wood');
  k.slab([[-W, 0], [-z0, 0], ...top.slice().reverse()], [], -0.025, 0.025, { grain: 'y' });
  k.pop();
}
// ---- bedding: a soft duvet with a hanging edge, a velvet runner, pillows that are plump in the middle and pointed at the corners
const BED = { x0: -1.045, x1: 0.5, b: 0.752, r: 0.075, rc: 0.11, hem: 0.235 },
  hang = (x, z, t) => (0.003 + 0.013 * t) * (0.6 * Math.sin(20 * (x - z) + 0.7) + 0.4 * Math.sin(12.5 * (x + z) + 2)),
  puff = (x, z) =>
    0.64 +
    0.026 * (1 - Math.min(1, Math.abs(z / 0.7)) ** 4) * (1 - Math.min(1, Math.abs((x + 0.27) / 0.74)) ** 4) +
    0.0045 * Math.sin(7 * x + 1) * Math.sin(6 * z + 2) +
    0.003 * Math.sin(13 * x - 9 * z);
// from the round-over (q = 0) down to the hem (q = 1): how far out, and how high
const edge = (y0, q) => {
  const B = BED,
    arcL = (B.r * Math.PI) / 2,
    L = arcL + y0 - B.r - B.hem,
    d = q * L;
  if (d < arcL) {
    const a = d / B.r;
    return [B.r * Math.sin(a), y0 - B.r * (1 - Math.cos(a)), 0];
  }
  return [B.r, y0 - B.r - (d - arcL), (d - arcL) / (L - arcL)];
};
function pillow(k, H, Wd, Th, o = {}) {
  const s = o.seed || 1,
    f = (u, v, d) => {
      const a = (u - 0.5) * Math.PI,
        b = (v - 0.5) * Math.PI,
        U = Math.sin(a),
        V = Math.sin(b),
        ca = Math.cos(a),
        cb = Math.cos(b),
        g = Math.pow(Math.max(0, ca * cb), 0.72);
      return [
        (H / 2) * U * (1 - 0.075 * cb),
        ((d * Th) / 2) * g * (1 + 0.07 * Math.sin(5 * U + s) * Math.sin(4 * V + 2 * s)) - (o.dent || 0) * g * Math.exp(-(V * V) * 9),
        (Wd / 2) * V * (1 - 0.075 * ca),
      ];
    };
  const n = 20;
  k.grid(n, n, (u, v) => f(u, 1 - v, 1), { us: H, vs: Wd });
  k.grid(n, n, (u, v) => f(u, v, -1), { us: H, vs: Wd });
  if (o.cord) {
    const R = [];
    for (const [q, c] of [
      [0, (t) => [t, 0]],
      [1, (t) => [1, t]],
      [2, (t) => [1 - t, 1]],
      [3, (t) => [0, 1 - t]],
    ])
      for (let i = 0; i < 12; i++) R.push(f(...c(i / 12), 0));
    k.use(o.cord, 0.6);
    k.tube(R, 0.0055, { seg: 6, closed: true });
  }
}
function bedding(k, mat) {
  const B = BED,
    cx = (B.x0 + B.x1) / 2,
    hx = (B.x1 - B.x0) / 2 - B.r,
    hz = B.b - B.r,
    rc = B.rc;
  // outline of the flat top, walked round once: point and outward direction
  const P = 4 * (hx - rc) + 4 * (hz - rc) + TAU * rc,
    C4 = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];
  const ring = (u) => {
    let d = u * P;
    const A = (rc * Math.PI) / 2;
    for (let i = 0; i < 4; i++) {
      const [sx, sz] = C4[i],
        mx = sx * (hx - rc),
        mz = sz * (hz - rc);
      if (d <= A) {
        const a = (i * Math.PI) / 2 + d / rc;
        return [mx + rc * Math.cos(a), mz + rc * Math.sin(a), Math.cos(a), Math.sin(a)];
      }
      d -= A;
      const L = 2 * (i % 2 ? hz - rc : hx - rc);
      if (d <= L || i === 3) {
        const a = ((i + 1) * Math.PI) / 2,
          c = Math.cos(a),
          n = Math.sin(a);
        return [mx + rc * c - n * d, mz + rc * n + c * d, c, n];
      }
      d -= L;
    }
  };
  k.use('linen');
  const vt = 0.46;
  k.grid(
    160,
    30,
    (u, v) => {
      const [x, z, nx, nz] = ring(u % 1),
        X = x + cx;
      if (v <= vt) {
        const t = v / vt,
          px = lerp(cx, X, t),
          pz = z * t;
        return [px, puff(px, pz), pz];
      }
      const [o, y, t] = edge(puff(X, z), (v - vt) / (1 - vt)),
        w = hang(X, z, t);
      return [X + nx * (o + w), y, z + nz * (o + w)];
    },
    { us: P, vs: 1.25, closeU: true },
  );
  // velvet runner with a gold thread along each side
  const band = (x0, x1, off, m, n) => {
    k.use(m);
    const hs = 0.3;
    k.grid(
      n,
      60,
      (u, v) => {
        const x = lerp(x0, x1, u),
          q = 1 - v,
          sd = q < hs ? -1 : 1;
        let e = q < hs ? 1 - q / hs : q > 1 - hs ? (q - 1 + hs) / hs : -1;
        if (e < 0) {
          const z = lerp(-hz, hz, (q - hs) / (1 - 2 * hs));
          return [x, puff(x, z) + off, z];
        }
        const [o, y, t] = edge(puff(x, sd * hz), e * 0.72),
          a = Math.min(1, o / B.r);
        return [x, y + off * Math.sqrt(1 - a * a), sd * (hz + o + hang(x, sd * hz, t) + off * a)];
      },
      { us: x1 - x0, vs: 2.3 },
    );
  };
  band(-0.8, -0.3, 0.01, mat, 10);
  for (const x of [-0.8, -0.312]) band(x, x + 0.012, 0.0125, 'gold', 1);
  // two sleeping pillows, two velvet ones, one bolster
  k.use('linen');
  for (const s of [1, -1])
    k.at(chain(T(0.815, 0.785, s * 0.355), RY(s * 0.05), RZ(1.1)), () => pillow(k, 0.45, 0.68, 0.19, { seed: 2 + s, dent: 0.012 }));
  for (const s of [1, -1])
    k.at(chain(T(0.6, 0.8, s * 0.315), RY(-s * 0.1), RZ(0.98)), () => {
      k.use(mat);
      pillow(k, 0.41, 0.42, 0.16, { seed: 5 + s, cord: 'gold' });
    });
  k.use(mat === 'velvetY' ? 'velvetR' : 'velvetY');
  k.at(chain(T(0.37, 0.742, 0), RX(Math.PI / 2)), () =>
    k.lathe(
      [
        [0, -0.262],
        [0.04, -0.265],
        [0.07, -0.258],
        [0.084, -0.236],
        [0.088, -0.2],
        [0.0895, 0],
        [0.088, 0.2],
        [0.084, 0.236],
        [0.07, 0.258],
        [0.04, 0.265],
        [0, 0.262],
      ],
      { seg: 28, crease: 1.3 },
    ),
  );
  k.use('gold', 0.6);
  for (const s of [1, -1]) {
    k.at(chain(T(0.37, 0.742, s * 0.234), RX(Math.PI / 2)), () =>
      k.lathe(
        [
          [0.083, -0.004],
          [0.089, 0],
          [0.083, 0.004],
        ],
        { seg: 28 },
      ),
    );
    k.at(chain(T(0.37, 0.742, s * 0.264), RX((s * Math.PI) / 2)), () =>
      k.lathe(
        [
          [0.016, 0],
          [0.013, 0.007],
          [0, 0.01],
        ],
        { seg: 14, crease: 1.3 },
      ),
    );
  }
}
function cabin(k, c, wins) {
  const { x0, x1, mat } = c,
    xh = x1 - 0.045,
    zc = 0.655;
  for (const q of wins) windowDress(k, 1, q, mat);
  // rug
  k.use('rug');
  k.grid(1, 1, (u, v) => [lerp(x0 + 0.5, x0 + 3.45, u), 0.01, lerp(1.22, -0.42, v)], { uv: (u, v) => [u * 1.5, v] });
  // bed: base, mattress, sheet, folded cover, cushions
  k.push(chain(T(xh - 1.06, 0, zc), I));
  k.use('wood');
  k.bx(-0.985, 1.03, 0.08, 0.34, -0.69, 0.69, { b: 0.015 });
  k.use('brass', 0.6);
  k.bx(-0.991, -0.984, 0.14, 0.15, -0.66, 0.66);
  k.bx(-0.991, -0.984, 0.2, 0.207, -0.66, 0.66);
  k.use('linen');
  k.bx(-0.97, 1.0, 0.34, 0.585, -0.69, 0.69, { b: 0.05 });
  bedding(k, mat);
  k.pop();
  // channelled headboard, carved frame, lamps either side
  k.push(chain(T(xh, 0, zc), RY(-Math.PI / 2)));
  k.use('wood');
  k.slab([[-0.78, 0.3], [0.78, 0.3], [0.78, 1.16], ...arc(0, 0.8, 0.86, 0.46, Math.PI - 0.46, 16), [-0.78, 1.16]], [], 0, 0.035);
  k.use(mat);
  const nn = 11;
  k.grid(
    nn * 7,
    8,
    (u, v) => {
      const x = lerp(-0.715, 0.715, u),
        q = 0.5 + 0.5 * Math.abs(Math.sin(u * nn * Math.PI)) ** 0.55;
      return [
        x,
        lerp(0.45, 0.8 + Math.sqrt(0.79 * 0.79 - x * x) - 0.025, v),
        0.036 + 0.045 * q * Math.sin(Math.max(0.02, Math.min(0.98, v)) * Math.PI) ** 0.3 * Math.min(1, 14 * Math.min(u, 1 - u) + 0.15),
      ];
    },
    {},
  );
  k.use('brass', 0.7);
  k.tube(
    [
      [-0.76, 0.5, 0.036],
      [-0.76, 1.15, 0.036],
      ...arc(0, 0.8, 0.835, Math.PI - 0.48, 0.48, 18).map((p) => [p[0], p[1], 0.036]),
      [0.76, 1.15, 0.036],
      [0.76, 0.5, 0.036],
    ],
    0.007,
    { seg: 6 },
  );
  k.at(T(0, 1.9, 0.012), () => {
    k.use('medal');
    k.shape(rect(-0.21, -0.21, 0.21, 0.21), [], { fit: true });
    frame(k, -0.21, -0.21, 0.21, 0.21, 0.01, 'brass', BEAD, 0);
  });
  k.pop();
  k.push(chain(T(xh, 0, 0), RY(Math.PI / 2)));
  for (const z of [zc - 0.6, zc + 0.6]) k.at(chain(T(-z, 0, 0)), () => sconce(k, 0, 1.4, 0));
  k.pop();
  // far wall: wardrobe with sun medallions, clock, writing shelf
  k.push(chain(T(x0 + 0.025, 0, 0), RY(Math.PI / 2)));
  k.push(T(0, 0, 0.0));
  k.use('wood');
  k.bx(-0.52, 0.5, 0, 1.96, 0, 0.42, { b: 0.012 });
  for (const s of [0, 1])
    k.at(T(0, 0, 0.42), () => {
      const a = s ? 0.01 : -0.5,
        b = s ? 0.48 : -0.03;
      panel(k, a, 0.1, b, 0.84, { mat: 'girih' });
      panel(k, a, 0.9, b, 1.88, { mat: 'medal' });
      k.use('brass', 0.8);
      k.tube(
        [
          [s ? 0.045 : -0.065, 0.98, 0],
          [s ? 0.045 : -0.065, 0.98, 0.03],
          [s ? 0.045 : -0.065, 1.14, 0.03],
          [s ? 0.045 : -0.065, 1.14, 0],
        ],
        0.008,
        { seg: 8 },
      );
    });
  k.pop();
  k.use('burl');
  k.bx(-1.38, -0.56, 0.7, 0.745, 0, 0.46, { b: 0.012 });
  k.use('wood');
  k.bx(-1.36, -0.58, 0.58, 0.7, 0.01, 0.44, { b: 0.008 });
  for (const x of [-1.33, -0.61]) k.bx(x - 0.02, x + 0.02, 0, 0.58, 0.39, 0.43, { b: 0.006 });
  k.use('brass', 0.6);
  k.sphere(-0.97, 0.64, 0.452, 0.012, { seg: 8, rows: 6 });
  k.use('mirror');
  k.at(T(-0.97, 1.36, 0.012), () => {
    k.shape(arc(0, 0, 0.27, 0, TAU, 40).slice(0, 40));
    k.use('brass');
    k.sweep(
      [
        [-0.022, 0],
        [-0.018, 0.014],
        [0, 0.02],
        [0.018, 0.014],
        [0.022, 0],
      ],
      arc(0, 0, 0.285, 0, TAU, 40)
        .slice(0, 40)
        .map((p) => [p[0], p[1], 0]),
      { closed: true, up: [0, 0, 1] },
    );
  });
  put(k, tableLamp(), T(-1.24, 0.745, 0.18));
  k.add(roses(), T(-0.72, 0.745, 0.16));
  k.use('leather');
  k.box(-0.98, 0.757, 0.27, 0.3, 0.022, 0.21, 0.004);
  k.pop();
  // armchair and an onyx tea table by the window
  k.at(chain(T(x0 + 2.3, 0, 0.92), RY(Math.PI * 0.92)), () => k.add(armchair(mat), I));
  k.at(T(x0 + 1.52, 0, 0.98), () => teaTable(k, 0.24));
  k.at(chain(T(x0 + 1.02, 0, 0.55), RY(-0.9)), () => stool(k, mat));
}
function stool(k, mat) {
  k.use(mat);
  k.cushion(0, 0.42, 0, 0.4, 0.16, 0.34, { e: 0.28 });
  k.use('wood');
  k.bx(-0.18, 0.18, 0.3, 0.36, -0.15, 0.15, { b: 0.01 });
  for (const x of [-0.15, 0.15])
    for (const z of [-0.12, 0.12])
      k.at(T(x, 0, z), () =>
        k.lathe(
          [
            [0.01, 0],
            [0.018, 0.12],
            [0.014, 0.22],
            [0.022, 0.31],
          ],
          { seg: 10 },
        ),
      );
}
function teaTable(k, r) {
  k.use('onyx');
  k.at(T(0, 0.52, 0), () =>
    k.lathe(
      [
        [0, 0],
        [r - 0.02, 0],
        [r, 0.008],
        [r, 0.018],
        [r - 0.006, 0.024],
        [0, 0.024],
      ],
      { seg: 36 },
    ),
  );
  k.use('brass');
  k.lathe(
    [
      [0, 0],
      [r * 0.62, 0],
      [r * 0.64, 0.012],
      [0.05, 0.035],
      [0.022, 0.07],
      [0.018, 0.22],
      [0.032, 0.26],
      [0.018, 0.3],
      [0.018, 0.46],
      [0.07, 0.5],
      [r * 0.9, 0.515],
      [r * 0.9, 0.521],
    ],
    { seg: 28, crease: 0.7 },
  );
  k.add(teapot(), chain(T(-0.03, 0.544, -0.08), RY(2.4)));
  k.add(cup(), T(0.1, 0.544, 0.07));
  k.add(cup(), chain(T(-0.1, 0.544, 0.1), RY(2)));
}

// ---------------------------------------------------------------- carriage 3: observation lounge
export const REAR = -BODY.len / 2 + 1.35;
export function lounge() {
  const k = new Kit(103);
  k.lights = [];
  k.push(T(0, FLOOR, 0));
  const w = windows.lounge,
    h = BODY.len / 2 - 0.06,
    xr = REAR + 0.03,
    xb = 5.35;
  k.use('parquet');
  k.at(RX(-Math.PI / 2), () => k.shape(rect(xr, -W, h, W)));
  k.use('rug');
  k.grid(1, 1, (u, v) => [lerp(xr + 0.35, xb - 0.25, u), 0.01, lerp(0.92, -0.92, v)], { uv: (u, v) => [u * 7.4, v] });
  k.use('carpet');
  k.grid(1, 1, (u, v) => [lerp(xb, h - 0.1, u), 0.01, lerp(0.41, -0.41, v)], { uv: (u, v) => [u * 6.4, v] });
  for (const s of [1, -1]) {
    sideWall(
      k,
      s,
      xr,
      xb,
      w.filter((q) => q.x < 5),
      { piers: [xb, 2.175, -0.575, -3.325, -6.075, xr], noShelf: true, ends: [], dado: 'girih' },
    );
    sideWall(
      k,
      s,
      xb,
      h,
      w.filter((q) => q.x > 5),
      { sconce: false },
    );
    for (const q of w) if (q.side === s && q.x < 5) windowDress(k, s, q, 'velvetG');
  }
  ceiling(k, xr, h, [xb, 2.175, -0.575, -3.325, -6.075], [8.2, 3.55, 0.8, -1.95, -4.7, -7.5]);
  jaali(k, xb);
  bulkhead(k, h - 0.02, -1, { lamps: false });
  rearWall(k, xr);
  const lamp = tableLamp({ h: 0.3, r: 0.15 }),
    sofa = (m, L) => {
      const q = new Kit(70);
      q.add(bench(m, L), I);
      return q;
    },
    S1 = sofa('velvetG', 2.0);
  // two long sofas on each side, chests with tall lamps between them
  for (const s of [1, -1])
    for (const [x, L] of [
      [3.35, 0],
      [-0.1, 0],
      [-3.55, 0],
    ])
      k.at(chain(T(x, 0, s * 1.04), RY(s > 0 ? Math.PI / 2 : -Math.PI / 2)), () => {
        k.add(S1, I);
        k.use('velvetY');
        k.cushion(-0.02, 0.6, -0.72, 0.15, 0.36, 0.36, { rot: RZ(-0.42), e: 0.34 });
        k.use('velvetR');
        k.cushion(-0.02, 0.6, 0.74, 0.15, 0.38, 0.38, { rot: RZ(-0.4), e: 0.34 });
        for (const z of [-1.03, 1.03]) sofaArm(k, z);
      });
  for (const s of [1, -1])
    for (const x of [1.625, -1.825])
      k.at(T(x, 0, s * 1.12), () => {
        chest(k);
        put(k, lamp, T(0, 0.625, 0));
      });
  for (const x of [3.35, -0.1, -3.55]) k.at(T(x + 0.1, 0, 0.0), () => teaTable(k, 0.3));
  // two armchairs watch the line run away behind the train
  for (const s of [1, -1]) {
    k.at(chain(T(-6.35, 0, s * 0.86), RY(Math.PI - s * 0.32)), () => k.add(armchair('velvetR'), I));
    k.at(T(-7.35, 0, s * 1.12), () => {
      chest(k);
      put(k, lamp, T(0, 0.625, 0));
    });
  }
  k.at(T(-6.9, 0, 0), () => teaTable(k, 0.26));
  // library forward of the screen
  for (const s of [1, -1]) k.at(s > 0 ? I : M, () => shelves(k, 8.6, 10.5, 1.4));
  k.at(T(7.15, 0, 1.05), () => {
    k.use('wood');
    k.bx(-0.65, 0.65, 0.7, 0.745, -0.32, 0.33, { b: 0.012 });
    for (const x of [-0.6, 0.6]) k.bx(x - 0.025, x + 0.025, 0, 0.7, -0.28, 0.3, { b: 0.008 });
    k.use('leather');
    k.bx(-0.42, 0.42, 0.745, 0.749, -0.24, 0.16);
    put(k, tableLamp(), T(0.5, 0.745, 0.12));
    k.use('paper');
    k.box(-0.05, 0.753, -0.05, 0.21, 0.006, 0.29);
  });
  k.at(chain(T(7.15, 0, 0.42), RY(Math.PI / 2 + Math.PI)), () => k.add(armchair('velvetG'), RY(0)));
  k.at(T(7.2, 0, -1.1), () => {
    chest(k);
    k.at(T(0, 0.625, 0), () => samovar(k));
  });
  k.pop();
  return k;
}
function sofaArm(k, z) {
  k.push(T(0, 0, z));
  k.use('wood');
  k.slab(
    [
      [-0.36, 0],
      [0.24, 0],
      [0.25, 0.56],
      [0.2, 0.62],
      [-0.1, 0.66],
      [-0.28, 0.74],
      [-0.36, 0.78],
    ],
    [],
    -0.028,
    0.028,
    { grain: 'y' },
  );
  k.use('brass', 0.6);
  k.tube(
    [
      [0.235, 0.05, 0.029],
      [0.235, 0.55, 0.029],
      [0.19, 0.605, 0.029],
      [-0.1, 0.645, 0.029],
      [-0.28, 0.725, 0.029],
    ],
    0.005,
    { seg: 6 },
  );
  k.tube(
    [
      [0.235, 0.05, -0.029],
      [0.235, 0.55, -0.029],
      [0.19, 0.605, -0.029],
      [-0.1, 0.645, -0.029],
      [-0.28, 0.725, -0.029],
    ],
    0.005,
    { seg: 6 },
  );
  k.pop();
}
function chest(k) {
  k.use('wood');
  k.bx(-0.27, 0.27, 0.06, 0.59, -0.24, 0.24, { b: 0.01 });
  k.use('onyx');
  k.bx(-0.285, 0.285, 0.59, 0.625, -0.255, 0.255, { b: 0.008 });
  for (const [a, d] of [
    [0, 0.24],
    [Math.PI, 0.24],
    [Math.PI / 2, 0.27],
    [-Math.PI / 2, 0.27],
  ])
    (k.push(chain(RY(a), T(0, 0, d))),
      panel(k, a % Math.PI ? -0.2 : -0.235, 0.1, a % Math.PI ? 0.2 : 0.235, 0.56, { mat: 'medal', m: 0.03 }),
      k.pop());
}
function shelves(k, x0, x1, z) {
  const r = k.rand;
  k.use('wood');
  k.bx(x0, x1, 0, 0.4, z - 0.34, z, { b: 0.01 });
  for (const y of [0.4, 0.78, 1.16, 1.54, 1.9]) k.bx(x0, x1, y, y + 0.025, z - 0.3, z, { b: 0.005 });
  for (const x of [x0, (x0 + x1) / 2, x1]) k.bx(x - 0.015, x + 0.015, 0.4, 1.92, z - 0.3, z, { b: 0.005 });
  for (const y of [0.425, 0.805, 1.185, 1.565])
    for (const [a, b] of [
      [x0 + 0.03, (x0 + x1) / 2 - 0.03],
      [(x0 + x1) / 2 + 0.03, x1 - 0.03],
    ]) {
      let x = a;
      while (x < b - 0.05) {
        const w = 0.022 + r() * 0.032,
          h = 0.21 + r() * 0.1;
        k.use(['velvetR', 'velvetG', 'velvetB', 'leather', 'leather', 'paper'][Math.floor(r() * 6)] + '|small');
        k.bx(x, x + w - 0.002, y, y + h, z - 0.25 - r() * 0.02, z - 0.04, { b: 0.003 });
        if (r() < 0.6) {
          k.use('gold|small', 0.3);
          k.bx(x, x + w - 0.002, y + h * 0.75, y + h * 0.78, z - 0.272, z - 0.25);
        }
        x += w;
        if (r() < 0.06) x += 0.1;
      }
    }
}
// pierced screen: the 8-fold star pattern, cut as real lattice
function jaali(k, x) {
  const d = 0.5,
    h = 2.0,
    a = 0.3,
    s = a / (1 + Math.SQRT2),
    bars = [];
  const seg = (cx, cy, n, rot) => {
    const ap = s / 2 / Math.tan(Math.PI / n),
      t = Math.PI / 8;
    for (let i = 0; i < n; i++) {
      const a0 = rot + (TAU * i) / n,
        a1 = rot + (TAU * (i + 1)) / n,
        M0 = [cx + ap * Math.cos(a0), cy + ap * Math.sin(a0)],
        M1 = [cx + ap * Math.cos(a1), cy + ap * Math.sin(a1)],
        d0 = a0 + Math.PI - t,
        d1 = a1 + Math.PI + t,
        den = Math.cos(d0) * Math.sin(d1) - Math.sin(d0) * Math.cos(d1);
      if (Math.abs(den) < 1e-6) continue;
      const q = ((M1[0] - M0[0]) * Math.sin(d1) - (M1[1] - M0[1]) * Math.cos(d1)) / den,
        X = [M0[0] + q * Math.cos(d0), M0[1] + q * Math.sin(d0)];
      bars.push([M0, X], [X, M1]);
    }
  };
  k.push(chain(T(x, 0, 0), RY(-Math.PI / 2)));
  for (const sd of [1, -1]) {
    const z0 = sd > 0 ? d : -W,
      z1 = sd > 0 ? W : -d;
    k.use('wood');
    k.bx(z0, z1, 0, 0.72, -0.03, 0.03, { b: 0.008 });
    for (const f of [1, -1])
      k.at(f > 0 ? T(0, 0, 0.03) : chain(T(0, 0, -0.03), RY(Math.PI)), () =>
        panel(k, f > 0 ? z0 + 0.03 : -z1 + 0.03, 0.1, f > 0 ? z1 - 0.03 : -z0 - 0.03, 0.68, { mat: 'medal' }),
      );
    k.use('wood');
    k.bx(z0, z1, 0.72, 0.77, -0.04, 0.04, { b: 0.01 });
    k.bx(z0, z1, h, h + 0.09, -0.04, 0.04, { b: 0.01 });
    for (const z of [z0 + 0.03, z1 - 0.03]) k.bx(z - 0.03, z + 0.03, 0.77, h, -0.03, 0.03, { b: 0.006 });
    const X0 = z0 + 0.06,
      X1 = z1 - 0.06,
      Y0 = 0.77,
      Y1 = h;
    bars.length = 0;
    for (let i = -1; i < (X1 - X0) / a + 2; i++)
      for (let j = -1; j < (Y1 - Y0) / a + 2; j++) {
        seg(X0 + i * a, Y0 + j * a, 8, 0);
        seg(X0 + (i + 0.5) * a, Y0 + (j + 0.5) * a, 4, Math.PI / 4);
      }
    k.use('brass', 0.5);
    const cl = (p, q) => {
      let [t0, t1] = [0, 1];
      for (const [o, dd, lo, hi] of [
        [p[0], q[0] - p[0], X0, X1],
        [p[1], q[1] - p[1], Y0, Y1],
      ]) {
        if (Math.abs(dd) < 1e-9) {
          if (o < lo || o > hi) return null;
        } else {
          let a = (lo - o) / dd,
            b = (hi - o) / dd;
          if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a);
          t1 = Math.min(t1, b);
        }
      }
      return t1 - t0 > 0.01
        ? [
            [p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0],
            [p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1],
          ]
        : null;
    };
    for (const [p, q] of bars) {
      const c = cl(p, q);
      if (!c) continue;
      const L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]),
        an = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]);
      k.push(chain(T((c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2, 0), RZ(an)));
      k.box(0, 0, 0, L + 0.008, 0.011, 0.022);
      k.pop();
    }
  }
  k.use('wood');
  k.slab([[-d, 1.8], [-d, h], [d, h], [d, 1.8], ...arc(0, 1.52, 0.575, 0.51, Math.PI - 0.51, 14)], [], -0.03, 0.03);
  k.use('brass', 0.6);
  for (const f of [-0.032, 0.032])
    k.tube(
      [
        [d - 0.012, 0.1, f],
        [d - 0.012, 1.8, f],
        ...arc(0, 1.52, 0.563, 0.51, Math.PI - 0.51, 14).map((p) => [p[0], p[1], f]),
        [-d + 0.012, 1.8, f],
        [-d + 0.012, 0.1, f],
      ],
      0.006,
      { seg: 6 },
    );
  k.pop();
}
// the glazed end of the train
export const REARDOOR = { w: 0.84, y1: 1.96 };
function rearWall(k, x) {
  const g = REARDOOR.w / 2,
    prof = [
      [-W, 0],
      [W, 0],
      [W, CEIL + 0.09],
      ...Array.from({ length: 13 }, (_, i) => {
        const u = 1 - i / 12;
        return [lerp(-W, W, u), CEIL + 0.09 + Math.pow(Math.sin(Math.PI * u), 0.75) * (APEX - CEIL - 0.09)];
      }).slice(1, -1),
      [-W, CEIL + 0.09],
    ],
    side = [rrect(0.56, 0.62, 1.33, 1.92, 0.1), rrect(-1.33, 0.62, -0.56, 1.92, 0.1)];
  k.push(chain(T(x, 0, 0), RY(Math.PI / 2)));
  k.use('wood');
  k.shape(prof, [rect(-g, 0.001, g, REARDOOR.y1), ...side], { z: 0.0, grain: 'y' });
  for (const s of side) {
    k.wall(s, -0.1, 0, { inside: true });
    k.use('wood');
    k.sweep(
      CASING,
      s.map((p) => [p[0], p[1], 0]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('brass', 0.6);
    k.sweep(
      BEAD,
      rrect(...bounds(s, 0.034), 0.12).map((p) => [p[0], p[1], 0.024]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('wood');
  }
  k.wall(rect(-g, 0.001, g, REARDOOR.y1), -0.1, 0, { inside: true });
  for (const s of [1, -1]) k.at(T(s * 0.945, 0, 0), () => panel(k, -0.36, 0.12, 0.36, 0.56, { mat: 'medal' }));
  k.use('wood');
  for (const e of [-1, 1]) k.bx(e * g - (e > 0 ? 0 : 0.06), e * g + (e > 0 ? 0.06 : 0), 0, 1.98, 0, 0.03, { b: 0.008 });
  k.bx(-g - 0.1, g + 0.1, 1.96, 2.05, 0, 0.05, { b: 0.012 });
  k.use('brass', 0.6);
  k.bx(-g - 0.1, g + 0.1, 2.052, 2.06, 0, 0.055);
  k.use('nameplate');
  k.at(T(0, 2.22, 0.012), () => {
    k.shape(rrect(-0.36, -0.09, 0.36, 0.09, 0.02), [], { fit: true });
    frame(k, -0.37, -0.1, 0.37, 0.1, 0.02, 'brass', BEAD, 0);
  });
  // the door itself: mostly glass
  k.use('wood|rear');
  const p = rrect(-g + 0.085, 0.52, g - 0.085, 1.86, 0.07);
  k.slab(rect(-g, 0.01, g, REARDOOR.y1 - 0.005), [p], -0.06, -0.02, { grain: 'y' });
  frame(k, -g + 0.085, 0.52, g - 0.085, 1.86, 0.07, 'brass|rear', BEAD, -0.02);
  k.at(T(0, 0, -0.02), () => panel(k, -g + 0.05, 0.08, g - 0.05, 0.46, { mat: 'girih', tag: '|rear' }));
  k.use('brass|rear');
  k.tube(
    [
      [g - 0.045, 0.95, -0.02],
      [g - 0.045, 0.95, 0.03],
      [g - 0.045, 1.2, 0.03],
      [g - 0.045, 1.2, -0.02],
    ],
    0.01,
    { seg: 8 },
  );
  k.pop();
}
export const ROOMS = { dining, sleeper, lounge };
