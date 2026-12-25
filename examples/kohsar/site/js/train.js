// train.js - engine 8611, its tender and the outside of every carriage.
// Local frame of each vehicle: x = forward, y = up (0 = top of rail), z = right (outer side of the curve). Metres.
import { Kit, T, S, RX, RY, RZ, TAU, chain, rrect, arc, lerp, smooth, rng } from './kit.js';

export const FLOOR = 1.28; // carriage floor above the rail
export const BODY = { len: 21.6, hw: 1.55, eave: 3.46, top: 4.06, pitch: 23 };
const M = S(1, 1, -1); // mirror to the other side
const both = (k, fn) => {
  fn(k, 1);
  k.at(M, () => fn(k, -1));
};

// ---------------------------------------------------------------- engine
export const WHEELS = { drive: { r: 0.95, x: [2.05, -0.1, -2.25] }, lead: { r: 0.47, x: [5.75, 3.95] }, crank: 0.33 };

export function engine() {
  const k = new Kit(11),
    Y = 2.72; // boiler centre line
  const alongX = (x, y, z, fn) => k.at(chain(T(x, y, z), RZ(-Math.PI / 2)), fn); // lathe axis -> +x
  // boiler barrel, bands and smokebox
  k.use('red');
  alongX(-1.95, Y, 0, () =>
    k.lathe(
      [
        [0.88, 0],
        [0.865, 0.4],
        [0.8, 6.1],
      ],
      { seg: 48, crease: 2 },
    ),
  );
  k.use('gold', 0.6);
  for (const x of [-1.9, -0.55, 0.85, 2.3, 3.65]) {
    const r = lerp(0.88, 0.8, (x + 1.95) / 6.1);
    alongX(x, Y, 0, () =>
      k.lathe(
        [
          [r, -0.035],
          [r + 0.018, -0.028],
          [r + 0.018, 0.028],
          [r, 0.035],
        ],
        { seg: 48 },
      ),
    );
  }
  k.use('black');
  alongX(4.12, Y, 0, () =>
    k.lathe(
      [
        [0.8, 0],
        [0.845, 0.02],
        [0.845, 2.0],
        [0.8, 2.06],
        [0.74, 2.08],
        [0.7, 2.11],
        [0.62, 2.17],
        [0.42, 2.24],
        [0.16, 2.28],
        [0, 2.29],
      ],
      { seg: 48, crease: 0.7 },
    ),
  );
  k.use('steel', 0.7);
  alongX(6.12, Y, 0, () =>
    k.lathe(
      [
        [0.8, -0.02],
        [0.86, 0],
        [0.86, 0.05],
        [0.8, 0.07],
      ],
      { seg: 48 },
    ),
  );
  // smokebox door straps, dart, number plate
  k.use('steel', 0.7);
  for (const y of [0.27, -0.27])
    k.sweep(
      [
        [-0.035, 0],
        [-0.03, 0.022],
        [0.03, 0.022],
        [0.035, 0],
      ],
      arc(0, 0, 1, 0, 1, 8).map((_, i) => {
        const z = lerp(-0.66, 0.34, i / 8),
          r = Math.hypot(z, y);
        return [6.17 + 0.235 * (1 - Math.pow(r / 0.74, 2.2)), Y + y, z];
      }),
      { up: [1, 0, 0] },
    );
  k.cyl(6.36, Y, 0, 0.055, 0.12, { axis: 'x', seg: 16, b: 0.012 });
  for (const a of [0.5, 2.2])
    k.at(chain(T(6.47, Y, 0), RX(a)), () =>
      k.tube(
        [
          [0, 0, 0],
          [0.02, 0.2, 0],
        ],
        0.014,
        { seg: 6 },
      ),
    );
  k.use('plate');
  k.at(chain(T(6.405, Y - 0.5, 0), RY(Math.PI / 2)), () => {
    k.shape(rrect(-0.3, -0.085, 0.3, 0.085, 0.03), [], { fit: true });
  });
  k.use('brass', 0.6);
  k.at(chain(T(6.385, Y - 0.5, 0), RY(Math.PI / 2)), () =>
    k.slab(rrect(-0.325, -0.11, 0.325, 0.11, 0.035), [], 0, 0.018, { noBack: true }),
  );
  // saddle under the smokebox
  k.use('black');
  k.at(chain(T(4.2, 0, 0), RY(Math.PI / 2)), () =>
    k.slab(
      [
        [-0.62, 1.2],
        [0.62, 1.2],
        [0.5, 1.7],
        [0.72, 2.35],
        [-0.72, 2.35],
        [-0.5, 1.7],
      ],
      [],
      0,
      1.75,
    ),
  );
  // chimney, dome, sand box, safety valves, whistle
  k.use('black');
  k.at(T(5.25, 0, 0), () =>
    k.lathe(
      [
        [0.46, 3.4],
        [0.37, 3.5],
        [0.285, 3.6],
        [0.265, 3.75],
        [0.275, 4.02],
        [0.3, 4.06],
      ],
      { seg: 32, crease: 1.2 },
    ),
  );
  k.use('brass');
  k.at(T(5.25, 0, 0), () =>
    k.lathe(
      [
        [0.3, 4.05],
        [0.345, 4.08],
        [0.36, 4.13],
        [0.345, 4.18],
        [0.29, 4.2],
        [0.235, 4.18],
        [0.225, 3.9],
      ],
      { seg: 32, crease: 1.2 },
    ),
  );
  k.at(T(1.45, 0, 0), () =>
    k.lathe(
      [
        [0.56, 3.42],
        [0.47, 3.5],
        [0.41, 3.6],
        [0.395, 3.75],
        [0.39, 3.95],
        [0.35, 4.1],
        [0.26, 4.19],
        [0.13, 4.235],
        [0, 4.245],
      ],
      { seg: 32, crease: 2 },
    ),
  );
  k.use('red');
  k.at(T(3.15, 0, 0), () =>
    k.lathe(
      [
        [0.4, 3.42],
        [0.34, 3.5],
        [0.315, 3.58],
        [0.31, 3.78],
        [0.27, 3.87],
        [0.17, 3.92],
        [0, 3.94],
      ],
      { seg: 28, crease: 1.4 },
    ),
  );
  k.use('brass', 0.7);
  for (const z of [-0.16, 0.16])
    k.at(T(-2.75, 0, z), () =>
      k.lathe(
        [
          [0.1, 3.6],
          [0.1, 3.68],
          [0.065, 3.72],
          [0.06, 3.95],
          [0.085, 3.98],
          [0.085, 4.05],
          [0.03, 4.09],
          [0, 4.09],
        ],
        { seg: 16 },
      ),
    );
  k.at(T(-3.35, 0, 0.42), () => {
    k.lathe(
      [
        [0.02, 3.55],
        [0.02, 3.78],
        [0.05, 3.8],
        [0.05, 3.95],
        [0.02, 3.99],
        [0, 3.99],
      ],
      { seg: 12 },
    );
  });
  // firebox: square shoulders, rounded
  const fb = rrect(-0.92, 1.55, 0.92, 3.62, 0.3, 7);
  k.use('red');
  k.at(chain(T(-3.95, 0, 0), RY(Math.PI / 2)), () => {
    k.wall(fb, 0, 2.02);
    k.shape(fb, [], { z: 2.02 });
  });
  k.use('gold', 0.5);
  for (const x of [-3.0, -1.96])
    k.at(chain(T(x, 0, 0), RY(Math.PI / 2)), () => k.wall(rrect(-0.932, 1.55, 0.932, 3.632, 0.31, 7), -0.025, 0.025));
  // washout plugs, clack valves and pipes
  k.use('brass', 0.5);
  both(k, () => {
    for (const x of [-3.6, -3.05, -2.5]) k.cyl(x, 3.18, 0.915, 0.035, 0.03, { axis: 'z', seg: 10 });
    k.tube(
      [
        [-1.2, 2.05, 0.95],
        [0.6, 1.98, 0.96],
        [2.4, 2.0, 0.93],
        [2.75, 2.2, 0.9],
        [2.8, 2.55, 0.85],
      ],
      0.032,
      { seg: 8 },
    );
    k.sphere(2.8, 2.6, 0.83, 0.075, { seg: 10, rows: 6 });
  });
  // handrail
  k.use('steel', 0.5);
  both(k, () => {
    k.tube(
      [
        [-3.6, 3.16, 1.02],
        [4.4, 3.16, 0.86],
        [6.0, 3.16, 0.86],
      ],
      0.02,
      { seg: 8 },
    );
    for (const x of [-3.4, -2.1, -0.4, 1.2, 2.8, 4.4, 5.8]) {
      const z = x < -1.9 ? 0.95 : 0.8;
      k.tube(
        [
          [x, 3.12, z - 0.09],
          [x, 3.16, x < 4.4 ? lerp(1.02, 0.86, (x + 3.6) / 8) : 0.86],
        ],
        0.016,
        { seg: 6 },
      );
    }
  });
  k.tube(
    arc(0, 0, 1.0, 1.0, Math.PI - 1.0, 10).map(([a, b]) => [6.16, Y + b * 0.8, a * 0.8]),
    0.018,
    { seg: 6 },
  );
  // running boards, valances, splashers
  k.use('black');
  both(k, () => {
    k.bx(-3.9, 6.25, 1.66, 1.71, 0.6, 1.42, { b: 0.012 });
  });
  k.use('red');
  both(k, () => {
    k.bx(-3.9, 6.25, 1.5, 1.67, 1.375, 1.405, { b: 0.008 });
  });
  k.use('gold', 0.4);
  both(k, () => {
    k.bx(-3.85, 6.2, 1.522, 1.532, 1.404, 1.409);
    k.bx(-3.85, 6.2, 1.638, 1.648, 1.404, 1.409);
  });
  both(k, () => {
    for (const x of WHEELS.drive.x) {
      const a = arc(x, 0.95, 1.09, 0.77, Math.PI - 0.77, 14),
        y0 = 1.71;
      k.use('red');
      k.at(T(0, 0, 0.98), () => k.shape([...a, [a[14][0], y0], [a[0][0], y0]]));
      k.use('red');
      k.at(T(0, 0, 0), () =>
        k.grid(
          14,
          1,
          (u, v) => {
            const p = a[Math.round(u * 14)];
            return [p[0], p[1], lerp(0.62, 0.98, v)];
          },
          { flip: true },
        ),
      );
      k.use('brass', 0.5);
      k.tube(
        a.map((p) => [p[0], p[1], 0.985]),
        0.016,
        { seg: 6 },
      );
    }
  });
  // name plate arc over the middle wheel
  both(k, () => {
    const a = arc(-0.1, 0.95, 1.3, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62, 20),
      b = arc(-0.1, 0.95, 1.12, Math.PI * 0.5 - 0.62, Math.PI * 0.5 + 0.62, 20);
    k.use('nameplate');
    k.at(T(0, 0, 1.02), () =>
      k.grid(
        20,
        1,
        (u, v) => {
          const q = Math.round((1 - u) * 20);
          return [lerp(b[q][0], a[q][0], v), lerp(b[q][1], a[q][1], v), 0];
        },
        { uv: (u, v) => [k.flipSign() ? 1 - u : u, v] },
      ),
    );
    k.use('brass', 0.5);
    k.tube(
      a.map((p) => [p[0], p[1], 1.02]),
      0.012,
      { seg: 6 },
    );
    k.tube(
      b.map((p) => [p[0], p[1], 1.02]),
      0.012,
      { seg: 6 },
    );
  });
  // frames
  k.use('black');
  both(k, () => {
    k.bx(-5.1, 6.55, 0.72, 1.52, 0.6, 0.64);
    k.bx(-4.9, -3.4, 0.55, 0.8, 0.58, 0.66);
  });
  k.bx(-5.1, -3.9, 1.05, 1.5, -1.25, 1.25);
  for (const x of [3.95, 5.75, 1, -1.2, -3.3]) k.bx(x - 0.05, x + 0.05, 0.7, 1.4, -0.6, 0.6);
  // brake hangers and sand pipes
  k.use('black', 0.5);
  both(k, () => {
    for (const x of WHEELS.drive.x) {
      k.bx(x - 1.06, x - 0.99, 0.35, 1.25, 0.66, 0.74, { b: 0.01 });
      k.tube(
        [
          [x + 0.3, 1.6, 0.9],
          [x + 1.0, 0.7, 0.8],
          [x + 1.02, 0.16, 0.76],
        ],
        0.02,
        { seg: 6 },
      );
    }
  });
  // cylinders, slide bars, steam pipes
  both(k, () => {
    k.use('red');
    k.at(T(4.35, 0.98, 1.2), () => k.cyl(0, 0, 0, 0.335, 1.0, { axis: 'x', seg: 28, b: 0.03 }));
    k.at(T(4.4, 1.46, 1.16), () => k.cyl(0, 0, 0, 0.17, 0.9, { axis: 'x', seg: 20, b: 0.02 }));
    k.bx(4.4, 5.3, 1.05, 1.5, 0.62, 1.12, { b: 0.02 });
    k.use('steel', 0.7);
    for (const x of [4.33, 5.35]) k.cyl(x - 0.02, 0.98, 1.2, 0.355, 0.05, { axis: 'x', seg: 28, b: 0.01 });
    k.cyl(5.4, 0.98, 1.2, 0.16, 0.08, { axis: 'x', seg: 18, b: 0.02 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      k.cyl(5.39, 0.98 + Math.sin(a) * 0.28, 1.2 + Math.cos(a) * 0.28, 0.02, 0.03, { axis: 'x', seg: 6 });
    }
    k.bx(2.95, 4.35, 1.1, 1.15, 1.14, 1.26, { b: 0.008 });
    k.bx(2.95, 4.35, 0.81, 0.86, 1.14, 1.26, { b: 0.008 });
    k.bx(2.88, 2.98, 0.75, 1.55, 1.08, 1.32, { b: 0.01 });
    k.use('gold', 0.4);
    for (const x of [4.6, 5.05]) k.at(T(x, 0.98, 1.2), () => k.cyl(0, 0, 0, 0.342, 0.035, { axis: 'x', seg: 28, open: true }));
    k.use('black');
    k.tube(
      [
        [4.85, 1.5, 1.05],
        [4.95, 1.9, 1.0],
        [5.0, 2.3, 0.85],
        [5.0, 2.55, 0.72],
      ],
      0.11,
      { seg: 12 },
    );
    k.tube(
      [
        [4.45, 0.66, 1.2],
        [4.45, 0.5, 1.25],
      ],
      0.025,
      { seg: 6 },
    );
    k.tube(
      [
        [5.25, 0.66, 1.2],
        [5.25, 0.5, 1.25],
      ],
      0.025,
      { seg: 6 },
    );
  });
  // front end: buffer beam, buffers, hook, lamps, snow plough
  k.use('red');
  k.bx(6.48, 6.6, 0.88, 1.34, -1.36, 1.36, { b: 0.02 });
  k.use('gold', 0.4);
  k.bx(6.598, 6.604, 0.905, 0.915, -1.32, 1.32);
  k.bx(6.598, 6.604, 1.305, 1.315, -1.32, 1.32);
  both(k, () => {
    k.use('black');
    k.at(chain(T(6.58, 1.1, 0.88), RZ(-Math.PI / 2)), () =>
      k.lathe(
        [
          [0.17, 0],
          [0.16, 0.05],
          [0.115, 0.1],
          [0.105, 0.34],
          [0.07, 0.34],
          [0.07, 0.5],
        ],
        { seg: 20 },
      ),
    );
    k.use('steel', 0.7);
    k.at(chain(T(7.06, 1.1, 0.88), RZ(-Math.PI / 2)), () =>
      k.lathe(
        [
          [0, 0],
          [0.21, 0],
          [0.225, 0.015],
          [0.225, 0.035],
          [0.2, 0.055],
          [0.1, 0.07],
          [0, 0.075],
        ],
        { seg: 24, crease: 1 },
      ),
    );
  });
  k.use('steel', 0.6);
  k.tube(
    [
      [6.6, 1.1, 0],
      [6.78, 1.1, 0],
      [6.86, 1.16, 0],
      [6.84, 1.25, 0],
      [6.76, 1.26, 0],
    ],
    0.035,
    { seg: 8 },
  );
  for (let i = 0; i < 3; i++)
    k.tube(
      arc(0, 0, 0.07, 0, TAU, 12)
        .slice(0, 12)
        .map(([a, b]) => (i % 2 ? [6.8, 0.98 - i * 0.1 + b, a] : [6.8 + a * 0.8, 0.98 - i * 0.1 + b, 0])),
      0.016,
      { seg: 6, closed: true },
    );
  both(k, () => lamp(k, 6.5, 1.56, 0.78, 0.155));
  lamp(k, 6.06, 3.74, 0, 0.15);
  k.use('black');
  both(k, () => {
    // plough
    k.grid(
      10,
      6,
      (u, v) => {
        const z = u * 1.42,
          y = lerp(0.12, 0.82, v);
        return [7.0 - z * 0.62 - 0.2 * Math.sin(v * 1.9) + 0.13 * v * v, y, z];
      },
      { two: true },
    );
    k.bx(6.2, 6.5, 0.55, 0.85, 0.55, 0.62);
  });
  k.use('snow');
  both(k, () => {
    k.grid(
      10,
      3,
      (u, v) => {
        const z = u * 1.38,
          a = v * Math.PI;
        return [6.99 - z * 0.62 - 0.06 + Math.cos(a) * 0.1, 0.8 + Math.sin(a) * (0.09 + 0.04 * Math.sin(u * 9)), z];
      },
      {},
    );
  });
  // steps
  k.use('black', 0.6);
  both(k, () => {
    k.bx(6.05, 6.35, 0.55, 0.58, 1.1, 1.38, { b: 0.006 });
    k.bx(6.18, 6.2, 0.55, 1.6, 1.24, 1.3);
    k.bx(-4.8, -4.3, 0.55, 0.58, 1.12, 1.42, { b: 0.006 });
    k.bx(-4.8, -4.3, 0.95, 0.98, 1.12, 1.42, { b: 0.006 });
    k.bx(-4.56, -4.54, 0.55, 1.4, 1.2, 1.3);
  });
  // cab
  both(k, () => {
    k.use('red');
    k.at(T(0, 0, 1.36), () =>
      k.slab(
        [
          [-5.25, 1.36],
          [-3.72, 1.36],
          [-3.72, 3.52],
          [-4.98, 3.52],
          [-4.98, 2.62],
          [-5.25, 2.36],
        ],
        [rrect(-4.62, 2.62, -3.98, 3.24, 0.08)],
        0,
        0.035,
      ),
    );
    k.use('brass', 0.5);
    k.sweep(
      [
        [-0.022, 0],
        [-0.018, 0.016],
        [0.018, 0.016],
        [0.022, 0],
      ],
      rrect(-4.62, 2.62, -3.98, 3.24, 0.08).map((p) => [p[0], p[1], 1.396]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('gold', 0.4);
    k.sweep(
      [
        [-0.007, 0],
        [-0.007, 0.004],
        [0.007, 0.004],
        [0.007, 0],
      ],
      rrect(-5.12, 1.48, -3.85, 2.42, 0.07).map((p) => [p[0], p[1], 1.395]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('plate8611');
    k.at(T(-4.48, 1.95, 1.402), () => k.shape(rrect(-0.42, -0.14, 0.42, 0.14, 0.04), [], { fit: true }));
    k.use('brass', 0.5);
    k.at(T(-4.48, 1.95, 1.394), () => k.shape(rrect(-0.45, -0.17, 0.45, 0.17, 0.05)));
    k.tube(
      [
        [-5.24, 1.5, 1.44],
        [-5.24, 2.9, 1.44],
      ],
      0.017,
      { seg: 8 },
    );
  });
  k.use('red');
  k.at(chain(T(-3.76, 0, 0), RY(Math.PI / 2)), () =>
    k.slab(
      [[-1.36, 1.36], [1.36, 1.36], [1.36, 3.52], ...arc(0, 1.55, 2.4, Math.PI / 2 - 0.58, Math.PI / 2 + 0.58, 12), [-1.36, 3.52]],
      [rrect(-1.24, 2.75, -0.98, 3.35, 0.06), rrect(0.98, 2.75, 1.24, 3.35, 0.06)],
      0,
      0.035,
    ),
  );
  k.use('roof');
  k.grid(
    18,
    2,
    (u, v) => {
      const a = lerp(Math.PI / 2 + 0.66, Math.PI / 2 - 0.66, u);
      return [lerp(-5.62, -3.42, v), 1.585 + Math.sin(a) * 2.43, Math.cos(a) * 2.43];
    },
    { two: true },
  );
  k.use('snow');
  k.grid(
    18,
    4,
    (u, v) => {
      const a = lerp(Math.PI / 2 + 0.5, Math.PI / 2 - 0.5, u),
        e = Math.sin(u * Math.PI) ** 0.3 * Math.sin(Math.max(0.02, Math.min(0.98, v)) * Math.PI) ** 0.25;
      return [lerp(-5.55, -3.5, v), 1.585 + Math.sin(a) * (2.435 + 0.07 * e), Math.cos(a) * 2.44];
    },
    {},
  );
  // backhead with gauges and the fire door, seen through the cab
  k.use('black');
  k.bx(-4.02, -3.95, 1.5, 3.4, -0.8, 0.8);
  k.use('fire');
  k.at(chain(T(-4.03, 1.95, 0), RY(-Math.PI / 2)), () => k.shape(rrect(-0.2, -0.13, 0.2, 0.13, 0.05)));
  k.use('brass', 0.5);
  for (const [y, z] of [
    [2.9, 0],
    [2.85, 0.32],
    [2.85, -0.32],
    [2.55, 0.5],
  ])
    k.at(chain(T(-4.02, y, z), RZ(Math.PI / 2)), () =>
      k.lathe(
        [
          [0, 0],
          [0.085, 0],
          [0.085, 0.04],
          [0.07, 0.05],
          [0, 0.05],
        ],
        { seg: 16 },
      ),
    );
  return k;
}
function lamp(k, x, y, z, r) {
  k.use('black');
  k.at(chain(T(x, y, z), RZ(-Math.PI / 2)), () =>
    k.lathe(
      [
        [0, -0.24],
        [r * 0.5, -0.23],
        [r * 0.92, -0.12],
        [r, 0],
        [r, 0.14],
        [r * 1.12, 0.16],
        [r * 1.12, 0.2],
      ],
      { seg: 24 },
    ),
  );
  k.use('brass', 0.6);
  k.at(chain(T(x, y, z), RZ(-Math.PI / 2)), () =>
    k.lathe(
      [
        [r * 1.12, 0.19],
        [r * 1.16, 0.205],
        [r * 1.12, 0.23],
        [r * 0.92, 0.225],
        [r * 0.9, 0.2],
      ],
      { seg: 24 },
    ),
  );
  k.use('black');
  k.bx(x - 0.06, x + 0.04, y - r - 0.22, y - r + 0.02, z - 0.03, z + 0.03);
  k.cyl(x - 0.02, y + r - 0.01, z, r * 0.36, 0.09, { seg: 12 });
  k.use('headlight');
  k.at(chain(T(x, y, z), RZ(-Math.PI / 2)), () =>
    k.lathe(
      [
        [r * 0.93, 0.205],
        [r * 0.7, 0.235],
        [r * 0.35, 0.255],
        [0, 0.26],
      ],
      { seg: 24, crease: 3 },
    ),
  );
}
// wheel with spokes, balance weight, tyre. Axis = z.
export function wheel(r, spokes, o = {}) {
  const k = new Kit(3),
    w = 0.13;
  k.use('steel');
  k.at(RX(Math.PI / 2), () =>
    k.lathe(
      [
        [r - 0.055, -w / 2],
        [r, -w / 2 + 0.01],
        [r - 0.008, w / 2 - 0.035],
        [r + 0.028, w / 2 - 0.03],
        [r + 0.028, w / 2],
        [r - 0.055, w / 2],
      ]
        .map((p) => [p[0], -p[1]])
        .reverse(),
      { seg: o.seg ?? 40 },
    ),
  );
  k.use(o.mat || 'red');
  k.at(RX(Math.PI / 2), () =>
    k.lathe(
      [
        [r - 0.055, w / 2 - 0.02],
        [r - 0.12, w / 2 - 0.035],
        [r - 0.12, -w / 2 + 0.035],
        [r - 0.055, -w / 2 + 0.02],
      ].reverse(),
      { seg: o.seg ?? 40 },
    ),
  );
  k.at(RX(Math.PI / 2), () =>
    k.lathe(
      [
        [0, -0.1],
        [r * 0.17, -0.1],
        [r * 0.2, -0.07],
        [r * 0.2, 0.07],
        [r * 0.17, 0.1],
        [0, 0.1],
      ],
      { seg: 20 },
    ),
  );
  for (let i = 0; i < spokes; i++)
    k.at(RZ((i / spokes) * TAU), () =>
      k.tube(
        [
          [r * 0.16, 0, 0],
          [r * 0.55, 0, 0],
          [r - 0.1, 0, 0],
        ],
        (u) => lerp(0.042, 0.028, u),
        { seg: 6, open: true },
      ),
    );
  if (o.crank) {
    k.at(T(o.crank, 0, 0), () =>
      k.at(RX(Math.PI / 2), () =>
        k.lathe(
          [
            [0, -0.115],
            [0.11, -0.115],
            [0.13, -0.09],
            [0.13, 0.05],
            [0, 0.05],
          ],
          { seg: 16 },
        ),
      ),
    );
    k.use('steel', 0.6);
    k.cyl(o.crank, 0, 0.05, 0.06, 0.2, { axis: 'z', seg: 14 });
    k.use(o.mat || 'red');
    const a = arc(0, 0, r - 0.125, Math.PI - 0.5, Math.PI + 0.5, 10),
      b = arc(0, 0, r * 0.55, Math.PI + 0.42, Math.PI - 0.42, 6);
    k.slab([...a, ...b], [], -0.03, 0.045);
  }
  k.use('steel', 0.5);
  k.cyl(0, 0, -0.75, 0.075, 0.8, { axis: 'z', seg: 12 });
  return k;
}
// coupling rod (joins the three crank pins) and connecting rod with crosshead; both animated by the page
export function rods() {
  const c = new Kit(5),
    d = WHEELS.drive.x,
    z = 0;
  c.use('steel');
  const rod = (k, x0, x1, h, t) => {
    k.bx(x0, x1, -h / 2, h / 2, -t / 2, t / 2, { b: 0.012 });
    k.use('red', 0.5);
    k.bx(x0 + 0.16, x1 - 0.16, -h * 0.2, h * 0.2, t / 2 - 0.001, t / 2 + 0.003);
    k.use('steel');
  };
  rod(c, d[1], d[0], 0.12, 0.05);
  rod(c, d[2], d[1], 0.12, 0.05);
  for (const x of d) {
    c.cyl(x, 0, -0.045, 0.115, 0.09, { axis: 'z', seg: 20, b: 0.012 });
    c.use('brass', 0.5);
    c.cyl(x, 0, 0.046, 0.05, 0.02, { axis: 'z', seg: 12 });
    c.use('steel');
  }
  const m = new Kit(6);
  m.use('steel');
  const L = 3.55;
  rod(m, 0, L, 0.13, 0.055);
  m.cyl(0, 0, -0.05, 0.14, 0.1, { axis: 'z', seg: 20, b: 0.012 });
  m.cyl(L, 0, -0.05, 0.1, 0.1, { axis: 'z', seg: 18, b: 0.012 });
  m.use('brass', 0.5);
  m.cyl(0, 0, 0.05, 0.06, 0.025, { axis: 'z', seg: 12 });
  const h = new Kit(8);
  h.use('steel');
  h.box(0, 0, 0, 0.34, 0.24, 0.16, 0.02);
  h.cyl(0.1, 0, 0, 0.035, 1.2, { axis: 'x', seg: 12 });
  h.cyl(0, 0, -0.12, 0.05, 0.24, { axis: 'z', seg: 12 });
  return { couple: c, main: m, cross: h, L };
}

// ---------------------------------------------------------------- tender
export function tender() {
  const k = new Kit(21),
    R = rng(5); // x from -3.6 to 3.6
  k.use('red');
  k.at(chain(T(-3.55, 0, 0), RY(Math.PI / 2)), () => {
    const p = [
      [-1.4, 1.34],
      [1.4, 1.34],
      [1.4, 2.72],
      [1.52, 2.92],
      [1.47, 2.95],
      [1.33, 2.76],
      [-1.33, 2.76],
      [-1.47, 2.95],
      [-1.52, 2.92],
      [-1.4, 2.72],
    ];
    k.wall(p, 0, 6.9);
    k.shape(p, [], { z: 6.9 });
    k.shape(p, [], { z: 0, flip: true });
  });
  both(k, () => {
    k.use('gold', 0.4);
    k.sweep(
      [
        [-0.008, 0],
        [-0.008, 0.004],
        [0.008, 0.004],
        [0.008, 0],
      ],
      rrect(-3.35, 1.52, 3.15, 2.58, 0.1).map((p) => [p[0], p[1], 1.401]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('letters');
    k.at(T(-0.1, 2.05, 1.404), () =>
      k.shape(
        [
          [-1.9, -0.307],
          [1.9, -0.307],
          [1.9, 0.307],
          [-1.9, 0.307],
        ],
        [],
        { fit: true },
      ),
    );
  });
  k.use('black');
  k.bx(-3.5, 3.3, 2.7, 2.78, -1.3, 1.3);
  k.bx(-3.65, 3.5, 1.14, 1.35, -1.3, 1.3, { b: 0.02 });
  k.use('coal');
  k.grid(
    26,
    14,
    (u, v) => {
      const x = lerp(-1.6, 3.2, u),
        z = lerp(-1.24, 1.24, v),
        e = Math.sin(u * Math.PI) ** 0.5 * Math.sin(v * Math.PI) ** 0.45;
      return [x + (R() - 0.5) * 0.12, 2.74 + e * (0.42 + 0.16 * Math.sin(u * 7 + 1)) + (R() - 0.5) * 0.13 * e, z + (R() - 0.5) * 0.1];
    },
    { flip: true },
  );
  k.use('snow');
  k.grid(
    16,
    12,
    (u, v) => {
      const x = lerp(-3.45, -1.7, u),
        z = lerp(-1.3, 1.3, v),
        e = Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v));
      return [x, 2.77 + e * (0.12 + 0.03 * Math.sin(u * 9 + v * 5)), z];
    },
    { flip: true },
  );
  for (const x of [-2.2, 2.05]) bogie(k, x, 0.46, 1.7, false);
  k.use('black');
  k.bx(-3.7, -3.55, 0.9, 1.35, -1.3, 1.3, { b: 0.02 });
  both(k, () => {
    for (const y of [1.7, 2.0, 2.3, 2.6])
      k.tube(
        [
          [-3.6, y, 0.5],
          [-3.7, y, 0.5],
          [-3.7, y, 0.9],
          [-3.6, y, 0.9],
        ],
        0.015,
        { seg: 6 },
      );
  });
  return k;
}
function bogie(k, x, r, wb, wheels = true) {
  both(k, () => {
    k.use('black');
    k.at(T(x, 0, 0), () => {
      k.at(T(0, 0, 1.02), () =>
        k.slab(
          [
            [-wb / 2 - 0.42, 0.62],
            [-wb / 2 - 0.1, 0.5],
            [wb / 2 + 0.1, 0.5],
            [wb / 2 + 0.42, 0.62],
            [wb / 2 + 0.3, 0.8],
            [0.45, 0.8],
            [0.3, 0.95],
            [-0.3, 0.95],
            [-0.45, 0.8],
            [-wb / 2 - 0.3, 0.8],
          ],
          [],
          0,
          0.07,
        ),
      );
      for (const s of [-1, 1]) {
        k.box((s * wb) / 2, r, 1.08, 0.26, 0.24, 0.12, 0.02);
        k.box((s * wb) / 2, r + 0.19, 1.06, 0.62, 0.035, 0.09, 0.008);
        k.box((s * wb) / 2, r + 0.235, 1.06, 0.44, 0.035, 0.09, 0.008);
      }
    });
    k.use('steel', 0.5);
    k.at(T(x, 0, 0), () => {
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++)
          k.at(T(s * 0.16, 0.56 + i * 0.055, 1.12), () =>
            k.tube(
              arc(0, 0, 0.055, 0, TAU, 10)
                .slice(0, 10)
                .map(([a, b]) => [a, 0, b]),
              0.015,
              { seg: 5, closed: true },
            ),
          );
    });
  });
}

// ---------------------------------------------------------------- carriage shells
// windows: { side: -1|1, x, w, y0, y1 } with y measured from the floor
export function shell(o) {
  const k = new Kit(o.seed || 31),
    { len, hw, eave } = BODY,
    h = len / 2,
    wins = o.windows,
    F = FLOOR,
    yb = 1.02,
    band0 = 2.0,
    band1 = 3.2,
    rear = o.rear,
    x0 = rear ? -h + 1.35 : -h,
    x1 = h;
  const side = (s) => {
    const W = wins.filter((w) => w.side === s),
      holes = W.map((w) => rrect(w.x - w.w / 2, F + w.y0, w.x + w.w / 2, F + w.y1, w.r ?? 0.11));
    k.push(s > 0 ? T(0, 0, hw - 0.05) : chain(M, T(0, 0, hw - 0.05)));
    k.use(o.lower || 'red');
    k.slab(
      [
        [x0, yb],
        [x1, yb],
        [x1, band0],
        [x0, band0],
      ],
      [],
      0,
      0.05,
      { noBack: true },
    );
    k.use(o.band || 'cream');
    k.slab(
      [
        [x0, band0],
        [x1, band0],
        [x1, band1],
        [x0, band1],
      ],
      holes,
      0,
      0.05,
      { noBack: true },
    );
    k.use(o.upper || 'red');
    k.slab(
      [
        [x0, band1],
        [x1, band1],
        [x1, eave],
        [x0, eave],
      ],
      [],
      0,
      0.05,
      { noBack: true },
    );
    k.use('gold', 0.4);
    for (const y of [yb + 0.06, band0 - 0.012, band1 - 0.012, eave - 0.05]) k.bx(x0, x1, y, y + 0.024, 0.05, 0.062, { b: 0.004 });
    k.sweep(
      [
        [-0.006, 0],
        [-0.006, 0.004],
        [0.006, 0.004],
        [0.006, 0],
      ],
      rrect(x0 + 0.9, yb + 0.16, x1 - 0.9, band0 - 0.12, 0.08).map((p) => [p[0], p[1], 0.05]),
      { closed: true, up: [0, 0, 1] },
    );
    k.use('brass', 0.5);
    for (const a of holes)
      k.sweep(
        [
          [-0.045, 0],
          [-0.04, 0.022],
          [-0.01, 0.03],
          [0.012, 0.018],
          [0.014, -0.05],
        ],
        a.map((p) => [p[0], p[1], 0.05]),
        { closed: true, up: [0, 0, 1] },
      );
    // doors at both ends
    for (const e of rear ? [1] : [1, -1]) {
      const dx = e * (h - 0.55);
      k.use('red');
      k.bx(dx - 0.36, dx + 0.36, yb + 0.05, band1 - 0.02, 0.045, 0.066, { b: 0.01, skip: 'z' });
      k.use('gold', 0.4);
      k.sweep(
        [
          [-0.006, 0],
          [-0.006, 0.004],
          [0.006, 0.004],
          [0.006, 0],
        ],
        rrect(dx - 0.28, yb + 0.2, dx + 0.28, 1.95, 0.05).map((p) => [p[0], p[1], 0.066]),
        { closed: true, up: [0, 0, 1] },
      );
      k.use('brass', 0.5);
      k.sweep(
        [
          [-0.03, 0],
          [-0.025, 0.015],
          [0.025, 0.015],
          [0.03, 0],
        ],
        rrect(dx - 0.22, 2.15, dx + 0.22, 3.02, 0.07).map((p) => [p[0], p[1], 0.066]),
        { closed: true, up: [0, 0, 1] },
      );
      k.use('darkglass');
      k.at(T(dx, 0, 0.068), () => k.shape(rrect(-0.22, 2.15, 0.22, 3.02, 0.07)));
      k.use('brass', 0.5);
      for (const q of [-0.46, 0.46])
        k.tube(
          [
            [dx + q, 1.5, 0.07],
            [dx + q, 1.5, 0.12],
            [dx + q, 2.7, 0.12],
            [dx + q, 2.7, 0.07],
          ],
          0.016,
          { seg: 8 },
        );
      k.use('black', 0.6);
      k.bx(dx - 0.34, dx + 0.34, 0.62, 0.66, -0.12, 0.1, { b: 0.008 });
      k.bx(dx - 0.34, dx + 0.34, 0.9, 0.94, -0.12, 0.04, { b: 0.008 });
      k.bx(dx - 0.34, dx - 0.32, 0.62, 1.05, -0.1, 0.06);
      k.bx(dx + 0.32, dx + 0.34, 0.62, 1.05, -0.1, 0.06);
    }
    if (o.letters !== false) {
      k.use('letters');
      k.at(T(o.letterX ?? 0, 1.51, 0.054), () =>
        k.shape(
          [
            [-1.55, -0.25],
            [1.55, -0.25],
            [1.55, 0.25],
            [-1.55, 0.25],
          ],
          [],
          { fit: true },
        ),
      );
    }
    if (o.number) {
      k.use('num' + o.number);
      for (const x of [x0 + 2.0, x1 - 2.0])
        k.at(T(x, 1.51, 0.054), () =>
          k.shape(
            [
              [-0.36, -0.11],
              [0.36, -0.11],
              [0.36, 0.11],
              [-0.36, 0.11],
            ],
            [],
            { fit: true },
          ),
        );
    }
    k.pop();
  };
  side(1);
  side(-1);
  // glass, one pane per window
  for (const w of wins) {
    k.use('glass');
    k.at(chain(w.side > 0 ? T(0, 0, 0) : M, T(w.x, 0, hw - 0.035)), () =>
      k.shape(rrect(-w.w / 2, F + w.y0, w.w / 2, F + w.y1, w.r ?? 0.11)),
    );
  }
  // ends
  const oval = [
      [-hw + 0.03, yb],
      [hw - 0.03, yb],
      [hw - 0.03, eave],
      ...arc(0, 1.93, 2.13, Math.PI / 2 - 0.8, Math.PI / 2 + 0.8, 14),
      [-hw + 0.03, eave],
    ],
    door = [
      [-0.45, F],
      [0.45, F],
      [0.45, F + 2.0],
      [-0.45, F + 2.0],
    ];
  for (const e of [1, -1]) {
    if (e < 0 && rear) continue;
    k.use('red');
    k.at(chain(T(e * (h - 0.05), 0, 0), RY((e * Math.PI) / 2)), () => k.slab(oval, [door], 0, 0.05));
    k.use('bellows'); // half of the gangway between carriages
    k.at(chain(T(e * h, 0, 0), RY((e * Math.PI) / 2)), () => {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 0.7,
          q = 0.06;
        for (const [g0, g1, z0, z1] of [
          [0, q, a, a + 0.07],
          [q, 0, a + 0.07, a + 0.14],
        ])
          k.grid(
            4,
            1,
            (u, v) => {
              const g = lerp(g0, g1, v),
                z = lerp(z0, z1, v),
                c = [
                  [-0.52 - g, F - 0.05],
                  [-0.52 - g, F + 2.12 + g],
                  [0, F + 2.12 + g],
                  [0.52 + g, F + 2.12 + g],
                  [0.52 + g, F - 0.05],
                ][Math.round(u * 4)];
              return [c[0], c[1], z];
            },
            { two: true, uv: (u, v) => [u, v] },
          );
      }
      k.use('black');
      k.bx(-0.5, 0.5, F - 0.1, F - 0.02, 0, 0.72);
      k.use('passage');
      for (let i = 0; i < 8; i++) {
        const a = -0.06 + i * 0.11,
          b = a + 0.055,
          c = b + 0.055;
        for (const [z0, z1, g0, g1] of [
          [a, b, 0, 0.03],
          [b, c, 0.03, 0],
        ])
          k.grid(
            4,
            1,
            (u, v) => {
              const g = lerp(g0, g1, v),
                q = [
                  [-0.47 - g, F - 0.02],
                  [-0.47 - g, F + 2.02 + g],
                  [0, F + 2.06 + g],
                  [0.47 + g, F + 2.02 + g],
                  [0.47 + g, F - 0.02],
                ][Math.round(u * 4)];
              return [q[0], q[1], lerp(z0, z1, v)];
            },
            { two: true, uv: (u, v) => [u, v] },
          );
      }
      k.bx(-0.47, 0.47, F - 0.02, F + 0.004, -0.08, 0.8);
      k.use('passlamp');
      k.bx(-0.16, 0.16, F + 1.99, F + 2.02, 0.3, 0.4);
    });
  }
  // underframe
  k.use('black');
  k.bx(x0 + 0.1, x1 - 0.1, 0.92, 1.1, -1.3, 1.3, { b: 0.015 });
  both(k, () => {
    k.tube(
      [
        [-5.4, 0.98, 1.0],
        [-2.2, 0.52, 1.0],
        [2.2, 0.52, 1.0],
        [5.4, 0.98, 1.0],
      ],
      0.025,
      { seg: 6 },
    );
    for (const x of [-2.2, 2.2]) k.bx(x - 0.04, x + 0.04, 0.52, 0.95, 0.96, 1.04);
    k.bx(-1.5, 1.2, 0.48, 0.92, 0.55, 1.25, { b: 0.02 });
    k.bx(2.7, 3.9, 0.55, 0.92, 0.7, 1.25, { b: 0.02 });
    k.cyl(-4.4, 0.72, 0.85, 0.19, 1.5, { axis: 'x', seg: 18, b: 0.03 });
  });
  for (const x of [-7.35, 7.35]) bogie(k, x, 0.46, 2.4);
  // icicles and drifted snow along the frame
  k.use('snow');
  both(k, () => {
    const r = k.rand;
    for (let i = 0; i < 26; i++) {
      const x = lerp(x0 + 0.3, x1 - 0.3, r()),
        l = 0.05 + 0.14 * r() * r();
      k.at(T(x, 1.02, 1.52), () =>
        k.lathe(
          [
            [0, -l],
            [0.006, -l * 0.5],
            [0.013, 0],
            [0, 0.003],
          ],
          { seg: 5 },
        ),
      );
    }
  });
  if (rear) platform(k, x0, F);
  return k;
}
// roof as its own piece, so it can lift away
export function roof(o = {}) {
  const k = new Kit(o.seed || 41),
    { len, hw, eave } = BODY,
    h = len / 2,
    x0 = o.rear ? -h + 0.1 : -h - 0.03,
    x1 = h + 0.03,
    prof = [],
    n = 24;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n,
      z = -Math.cos(a) * (hw + 0.05),
      y = eave - 0.03 + Math.pow(Math.sin(a), 0.72) * 0.6;
    prof.push([z, y]);
  }
  k.use('roof');
  k.grid(
    n,
    12,
    (u, v) => {
      const p = prof[Math.round(u * n)];
      return [lerp(x1, x0, v), p[1], p[0]];
    },
    {},
  );
  k.grid(
    n,
    1,
    (u, v) => {
      const p = prof[Math.round(u * n)];
      return [lerp(x0, x1, v), p[1] - 0.045, p[0] * 0.985];
    },
    {},
  );
  for (const [x, f] of [
    [x0, true],
    [x1, false],
  ])
    k.at(T(x, 0, 0), () =>
      k.grid(
        n,
        1,
        (u, v) => {
          const p = prof[Math.round(u * n)];
          return [0, v ? p[1] : eave - 0.06, p[0]];
        },
        { flip: !f },
      ),
    );
  k.use('gold', 0.3);
  both(k, () => k.bx(x0, x1, eave - 0.045, eave - 0.015, hw + 0.045, hw + 0.06, { b: 0.006 }));
  // snow lying on the roof, thinner toward the gutters and melted round the vents
  const vents = o.vents || [-8, -4.8, -1.6, 1.6, 4.8, 8];
  k.use('snow');
  const nx = 90;
  k.grid(
    20,
    nx,
    (u, v) => {
      const x = lerp(x1 - 0.02, x0 + 0.02, v),
        t = 0.13 + 0.74 * u,
        i = t * n,
        a = prof[Math.floor(i)],
        b = prof[Math.min(n, Math.floor(i) + 1)],
        f = i % 1,
        z = lerp(a[0], b[0], f),
        y = lerp(a[1], b[1], f);
      const edge = Math.min(1, 7 * Math.min(u, 1 - u)) * Math.min(1, 60 * Math.min(v, 1 - v));
      let m = 1;
      for (const q of vents) m = Math.min(m, smooth(0.12, 0.55, Math.hypot(x - q, z * 0.9)));
      const w = 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 3 + x) * 1.3);
      return [
        x,
        y + edge ** 0.5 * m * (0.055 + 0.055 * w) - (1 - edge) * 0.012,
        z * (1 + 0.02 * Math.sin(x * 2.3 + u * 4) * (Math.abs(u - 0.5) * 2)),
      ];
    },
    {},
  );
  k.use('roofmetal', 0.7);
  for (const x of vents)
    k.at(T(x, 4.0, 0), () =>
      k.lathe(
        [
          [0.13, 0],
          [0.11, 0.06],
          [0.11, 0.14],
          [0.17, 0.17],
          [0.17, 0.22],
          [0.06, 0.29],
          [0, 0.3],
        ],
        { seg: 18 },
      ),
    );
  return k;
}
// open balcony at the very end of the train, with a lit drumhead sign
function platform(k, x0, F) {
  const h = BODY.len / 2;
  k.use('black');
  k.bx(-h - 0.1, x0, 0.95, F - 0.02, -1.42, 1.42, { b: 0.02 });
  k.use('deck');
  k.bx(-h - 0.1, x0 + 0.02, F - 0.02, F + 0.005, -1.42, 1.42, { grain: 'x' });
  k.use('brass', 0.8);
  const y = F + 1.02,
    c = [
      [x0 + 0.02, y, 1.36],
      [-h + 0.12, y, 1.36],
      [-h - 0.02, y, 1.22],
      [-h - 0.02, y, -1.22],
      [-h + 0.12, y, -1.36],
      [x0 + 0.02, y, -1.36],
    ];
  k.tube(c, 0.028, { seg: 10 });
  k.tube(
    c.map((p) => [p[0], F + 0.16, p[2]]),
    0.018,
    { seg: 8 },
  );
  k.tube(
    c.map((p) => [p[0], F + 0.86, p[2]]),
    0.014,
    { seg: 8 },
  );
  k.use('black', 0.6);
  const bar = (x, z) => {
    k.tube(
      [
        [x, F, z],
        [x, F + 0.3, z],
        [x, F + 0.5, z],
        [x, F + 0.7, z],
        [x, y, z],
      ],
      (u) => (u > 0.3 && u < 0.7 ? 0.017 : 0.011),
      { seg: 6 },
    );
  };
  for (let i = 0; i <= 18; i++) bar(-h - 0.02, lerp(-1.2, 1.2, i / 18));
  both(k, () => {
    for (let i = 0; i < 8; i++) bar(lerp(-h + 0.16, x0 - 0.02, i / 7), 1.36);
  });
  both(k, () => {
    k.use('brass', 0.6);
    k.tube(
      [
        [-h + 0.02, F, 1.33],
        [-h + 0.02, 3.5, 1.33],
      ],
      0.035,
      { seg: 12 },
    );
  });
  k.use('drum');
  k.at(chain(T(-h - 0.12, F + 0.6, 0), RY(-Math.PI / 2)), () => k.shape(arc(0, 0, 0.4, 0, TAU, 40).slice(0, 40), [], { fit: true }));
  k.use('brass', 0.6);
  k.at(chain(T(-h - 0.12, F + 0.6, 0), RZ(Math.PI / 2)), () =>
    k.lathe(
      [
        [0.4, -0.1],
        [0.44, -0.09],
        [0.455, 0],
        [0.44, 0.02],
        [0.4, 0.012],
      ],
      { seg: 40 },
    ),
  );
  k.use('red', 0.5);
  k.at(chain(T(-h - 0.02, F + 0.6, 0), RZ(Math.PI / 2)), () =>
    k.lathe(
      [
        [0, -0.03],
        [0.38, -0.03],
        [0.42, 0],
      ],
      { seg: 32 },
    ),
  );
  k.use('brass', 0.5);
  k.at(chain(T(-h - 0.02, F + 0.6, 0), RZ(Math.PI / 2)), () =>
    k.lathe(
      [
        [0.3, -0.034],
        [0.33, -0.04],
        [0.36, -0.034],
      ],
      { seg: 32 },
    ),
  );
  both(k, () => {
    k.use('black', 0.6);
    k.at(chain(T(-h - 0.06, F + 0.32, 1.16), RZ(Math.PI / 2)), () =>
      k.lathe(
        [
          [0, -0.1],
          [0.075, -0.1],
          [0.085, 0],
          [0.085, 0.1],
        ],
        { seg: 16 },
      ),
    );
    k.use('taillamp');
    k.at(chain(T(-h - 0.06, F + 0.32, 1.16), RZ(Math.PI / 2)), () =>
      k.lathe(
        [
          [0.078, 0.1],
          [0.06, 0.13],
          [0, 0.145],
        ],
        { seg: 16, crease: 3 },
      ),
    );
  });
  k.use('snow');
  k.grid(
    12,
    4,
    (u, v) => {
      const z = lerp(-1.3, 1.3, u),
        a = v * Math.PI;
      return [-h - 0.02 - Math.cos(a) * 0.035, y + 0.02 + Math.sin(a) * (0.03 + 0.015 * Math.sin(u * 23)), z];
    },
    {},
  );
  // couplings at the back
  both(k, () => {
    k.use('black', 0.6);
    k.at(chain(T(-h - 0.1, 1.1, 0.88), RZ(Math.PI / 2)), () =>
      k.lathe(
        [
          [0.12, 0],
          [0.1, 0.3],
          [0.19, 0.31],
          [0.2, 0.35],
          [0, 0.38],
        ],
        { seg: 18 },
      ),
    );
  });
}
export const plainWindows = () => {
  const w = [];
  for (const side of [1, -1]) for (let i = 0; i < 9; i++) w.push({ side, x: -7.6 + i * 1.9, w: 1.18, y0: 0.82, y1: 1.8 });
  return w;
};
// what you glimpse through the windows of the carriages you do not visit
function leafParts(k) {
  const F = FLOOR,
    bar = (a, b, c, d, z = 0.026) => k.bx(a, b, F + c, F + d, 0, z);
  k.use('doorwood');
  k.bx(-0.52, 0.52, F, F + 2.1, -0.03, 0);
  bar(-0.36, 0.36, 0.16, 0.8, 0.012);
  k.use('brass');
  for (const [x, X, y, Y] of [
    [-0.38, 0.38, 0.14, 0.16],
    [-0.38, 0.38, 0.8, 0.82],
    [-0.38, -0.36, 0.16, 0.8],
    [0.36, 0.38, 0.16, 0.8],
  ])
    bar(x, X, y, Y, 0.016);
  k.use('frost');
  bar(-0.27, 0.27, 1.0, 1.84, 0.008);
  k.use('brass');
  for (const [x, X, y, Y] of [
    [-0.31, 0.31, 0.96, 1.0],
    [-0.31, 0.31, 1.84, 1.88],
    [-0.31, -0.27, 1.0, 1.84],
    [0.27, 0.31, 1.0, 1.84],
    [-0.008, 0.008, 1.0, 1.84],
    [-0.27, 0.27, 1.55, 1.566],
  ])
    bar(x, X, y, Y);
  k.cyl(0.41, F + 0.98, 0.045, 0.012, 0.24, { seg: 10 });
}
export function leaf() {
  const k = new Kit(53);
  k.at(T(0, 0, 0.03), () => leafParts(k));
  k.at(chain(M, T(0, 0, 0.03)), () => leafParts(k));
  return k;
}
export function dummyInside() {
  const k = new Kit(51),
    h = BODY.len / 2 - 0.1;
  k.use('glow');
  for (const s of [1, -1])
    k.at(s > 0 ? T(0, 0, 0) : M, () => k.grid(1, 1, (u, v) => [lerp(-h, h, u), lerp(FLOOR, 3.4, v), 0.35], { uv: (u, v) => [u * 9, v] }));
  k.use('wooddark');
  k.bx(-h, h, FLOOR - 0.02, FLOOR + 0.02, -1.45, 1.45);
  // a closed door at each end, seen from the carriages you can walk through
  for (const e of [1, -1]) k.at(chain(T(e * (h + 0.04), 0, 0), RY((e * Math.PI) / 2)), () => leafParts(k));
  return k;
}
