// pavilion.js - the building and the things in it.
// Numbers are metres. x goes right, y goes up, z comes towards the visitor. y = 0 is the lawn.
import { T, RX, RY, RZ, chain, lerp, smooth, TAU, Kit } from '../engine/kit.js';

export const ROOM = { x0: -5.2, x1: 5.2, z0: -3.4, z1: 3.0, floor: 0.45, top: 3.55 };
export const POOL = { x0: -14, x1: 14, z0: 4.7, z1: 17.5, y: 0.14 };
export const PLINTH = { x: 1.1, z: -0.5, r: 1.25, h: 0.12 };
export const DOOR = { x0: -1.733, x1: 0 }; // the gap in the front glass. The door that closes it is a moving part
const F = ROOM.floor;
const TOP = ROOM.top;
const TABLE = [3.28, F + 0.012, -0.35];
const ON_TABLE = [
  [-0.07, 0.05],
  [0.08, -0.06],
];
export const CUPS = ON_TABLE.map(([x, z]) => [TABLE[0] + x, TABLE[1] + 0.46 + 0.05, TABLE[2] + z]); // where the tea steams
const rect = (x0, y0, x1, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

// a lamp for the baker: kind ball | spot | panel, set = which of the three light channels it belongs to
const ball = (x, y, z, power, r = 0.04) => ({ kind: 'ball', set: 0, at: [x, y, z], power, r });
const spot = (x, y, z, power, o = {}) => ({
  kind: 'spot',
  set: 0,
  at: [x, y, z],
  aim: o.aim || [0, -1, 0],
  power,
  r: 0.03,
  inner: o.inner ?? 0.93,
  outer: o.outer ?? 0.72,
});

// ------------------------------------------------------------------ the shell
export function building(k) {
  const lamps = [];
  // plinth of the house, then loose paving slabs with a thin shadow gap between them
  k.use('deck', 0.15);
  k.bx(-8, 8, -0.4, F - 0.04, -5, 4.7, { skip: 'y' });
  k.use('deck', 0.42);
  const slab = (x0, x1, z0, z1) => k.bx(x0 + 0.005, x1 - 0.005, F - 0.05, F, z0 + 0.005, z1 - 0.005, { b: 0.006, skip: 'y' });
  for (let i = 0; i < 10; i++) slab(-8 + i * 1.6, -8 + (i + 1) * 1.6, 3.06, 4.72);
  for (const s of [-1, 1])
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 2; i++)
        slab(
          ...(s < 0 ? [-8 + i * 1.27, -6.73 + i * 1.27] : [5.26 + i * 1.37, 6.63 + i * 1.37]),
          -5 + j * 1.612,
          -5 + (j + 1) * 1.612,
        );
  // two steps down into the pool, in front of the door
  k.use('deck', 0.6);
  k.bx(-2.5, 0.8, F - 0.23, F - 0.13, 4.86, 5.76, { b: 0.008 });
  k.bx(-2.5, 0.8, F - 0.36, F - 0.26, 5.92, 6.82, { b: 0.008 });
  // the rim of the pool
  k.use('deck', 0.12);
  for (const s of [-1, 1]) k.bx(s * 14, s * 14.6, -0.4, 0.2, 4.1, 18.1, { b: 0.01 });
  k.bx(-14, 14, -0.4, 0.2, 17.5, 18.1, { b: 0.01 });
  for (const s of [-1, 1]) k.bx(s * 8, s * 14, -0.4, 0.2, 4.1, 4.7, { b: 0.01 });

  // floor: one sheet of polished concrete, the joints are drawn by its material
  k.use('floor', 1);
  k.at(chain(T(0, F, 0), RX(-Math.PI / 2)), () => k.shape(rect(ROOM.x0, -ROOM.z1 - 0.06, ROOM.x1 + 0.06, -ROOM.z0)));

  // ceiling: planks that run from the garden, through the glass, to the back wall
  k.use('oak', 0.55);
  const n = 26,
    x0 = -6.5,
    w = 13 / n;
  for (let i = 0; i < n; i++)
    k.bx(x0 + i * w + 0.004, x0 + (i + 1) * w - 0.004, TOP, TOP + 0.03, -3.02, 4.5, { grain: 'z', skip: 'YxXZ' });
  k.use('oak', 0.12);
  k.bx(-6.5, 6.5, TOP, TOP + 0.03, -4.3, -3.4, { skip: 'YzZxX' });
  k.use('dark', 0.12);
  k.bx(-6.5, 6.5, TOP + 0.012, TOP + 0.36, -4.3, 4.5, { b: 0.012, skip: 'y' });
  k.use('dark', 0.2);
  k.bx(-6.5, 6.5, TOP + 0.028, TOP + 0.034, -4.3, 4.5, { skip: 'YxXzZ' }); // dark gap seen between the planks

  // left: a stone wall that runs out through the glass
  k.use('stone', 0.75);
  k.bx(-5.52, ROOM.x0, 0, TOP, -3.7, 4.3, { skip: 'yY', grain: 'z' });
  // back: dark panel, oak battens in front of it, and a slot of light from above
  k.use('plaster', 0.35);
  k.bx(-5.2, 5.2, F, TOP + 0.034, -3.5, ROOM.z0, { skip: 'yYxX' });
  k.use('oak', 0.5);
  for (let i = 0; i < 86; i++) {
    const x = -5.14 + i * 0.1205;
    k.bx(x, x + 0.066, F, TOP + 0.02, ROOM.z0, ROOM.z0 + 0.05, { grain: 'y', skip: 'yYz' });
  }
  k.use('oak', 0.1);
  k.bx(-5.6, 5.3, 0, TOP, -3.75, -3.5, { grain: 'y', skip: 'yYZ' });
  k.use('led', 0.1);
  k.bx(-5.15, 5.15, TOP + 0.03, TOP + 0.045, -3.06, -3.02);
  lamps.push({ kind: 'panel', set: 0, at: [0, TOP + 0.022, -3.05], u: [5.1, 0, 0], v: [0, -0.016, 0.03], power: 22 }); // leans towards the battens

  k.use('cove');
  k.bx(-5.2, 5.2, TOP + 0.026, TOP + 0.034, -3.345, -3.02, { skip: 'YxXzZ' });

  // glass walls in thin black frames
  const post = (x, z, a = 0.05, b = 0.07) => k.bx(x - a / 2, x + a / 2, F, TOP, z - b / 2, z + b / 2, { skip: 'yY' });
  k.use('dark', 0.35);
  for (const x of [-5.17, -3.467, -1.733, 0, 1.733, 3.467, 5.2]) post(x, 3.0);
  for (const z of [-3.4, -1.267, 0.867]) post(5.2, z, 0.07, 0.05);
  k.bx(-5.2, 5.2, TOP - 0.05, TOP, 2.965, 3.035, { skip: 'YxX' });
  k.bx(5.165, 5.235, TOP - 0.05, TOP, -3.4, 3.0, { skip: 'YzZ' });
  k.bx(DOOR.x1, 5.2, F, F + 0.035, 2.965, 3.035, { skip: 'yxX' });
  k.bx(-5.2, DOOR.x0, F, F + 0.035, 2.965, 3.035, { skip: 'yxX' });
  k.bx(5.165, 5.235, F, F + 0.035, -3.4, 3.0, { skip: 'yzZ' });
  k.use('glass');
  const pane = (x, y, z, a, b, turn) =>
    k.at(chain(T(x, y, z), turn ? RY(Math.PI / 2) : RY(0)), () => k.shape(rect(-a / 2, 0, a / 2, b)));
  for (const [a, b] of [
    [-5.17, -3.467],
    [-3.467, -1.733],
    [0, 1.733],
    [1.733, 3.467],
    [3.467, 5.2],
  ])
    pane((a + b) / 2, F, 3.0, b - a, TOP - F);
  for (const [a, b] of [
    [-3.4, -1.267],
    [-1.267, 0.867],
    [0.867, 3.0],
  ])
    pane(5.2, F, (a + b) / 2, b - a, TOP - F, true);
  // the sliding door, pushed aside to the left. '@door' makes it a part of its own, src/scene/moving.js slides it
  const [a, b] = [2 * DOOR.x0, DOOR.x0];
  k.use('dark@door', 0.35);
  for (const x of [a + 0.02, b - 0.02]) k.bx(x - 0.02, x + 0.02, F + 0.01, TOP - 0.052, 3.045, 3.075, { skip: 'yY' });
  for (const y of [F + 0.01, TOP - 0.092]) k.bx(a + 0.04, b - 0.04, y, y + 0.04, 3.045, 3.075, { skip: 'xX' });
  k.use('glass@door');
  pane((a + b) / 2, F + 0.05, 3.06, b - a - 0.08, TOP - F - 0.142);
  k.use('brass@door', 0.6);
  k.cyl(b - 0.075, F + 0.75, 3.1, 0.011, 0.75);
  for (const y of [0.82, 1.43]) k.cyl(b - 0.075, F + y, 3.075, 0.006, 0.025, { axis: 'z' });

  // small lights in the ceiling: a row over the terrace, three that wash the stone wall
  for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) {
    k.use('led', 0.3);
    k.at(chain(T(x, TOP - 0.002, 3.85), RX(Math.PI / 2)), () =>
      k.shape(Array.from({ length: 16 }, (_, i) => [0.042 * Math.cos((i / 16) * TAU), 0.042 * Math.sin((i / 16) * TAU)])),
    );
    lamps.push(spot(x, TOP - 0.03, 3.85, 11));
  }
  // two lamps in the paving wash the outside of the stone wall
  for (const z of [0.4, 2.9]) {
    k.use('led');
    k.at(T(-5.98, F + 0.004, z), () =>
      k.lathe(
        [
          [0, 0],
          [0.05, 0],
        ].reverse(),
        { seg: 16 },
      ),
    );
    lamps.push(spot(-5.98, F + 0.03, z, 7, { aim: [0.24, 0.97, 0], inner: 0.92, outer: 0.6 }));
  }
  for (const z of [-2.3, -0.7, 0.9]) {
    k.use('led', 0.3);
    k.at(chain(T(-4.72, TOP - 0.002, z), RX(Math.PI / 2)), () =>
      k.shape(Array.from({ length: 16 }, (_, i) => [0.036 * Math.cos((i / 16) * TAU), 0.036 * Math.sin((i / 16) * TAU)])),
    );
    lamps.push(spot(-4.72, TOP - 0.03, z, 9, { inner: 0.92, outer: 0.7 }));
  }
  return lamps;
}

// ------------------------------------------------------------------ the stage for the product: a low round plinth and a ring of light
export function plinth(k) {
  const { x, z, r, h } = PLINTH,
    lamps = [];
  k.push(T(x, F, z));
  k.use('plaster', 1.2);
  k.lathe(
    [
      [0, h],
      [r - 0.012, h],
      [r, h - 0.012],
      [r, 0.035],
      [r - 0.01, 0.028],
    ].reverse(),
    { seg: 72 },
  );
  k.use('led', 0.3);
  k.lathe(
    [
      [r - 0.1, 0.002],
      [r - 0.1, 0.026],
    ],
    { seg: 64 },
  );
  k.pop();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    lamps.push(ball(x + Math.cos(a) * (r - 0.12), F + 0.016, z + Math.sin(a) * (r - 0.12), 0.03, 0.01));
  }
  // the halo above
  const y = F + 2.5,
    R = 1.0;
  k.use('dark', 0.5);
  k.tube(
    Array.from({ length: 64 }, (_, i) => [x + R * Math.cos((i / 64) * TAU), y + 0.026, z + R * Math.sin((i / 64) * TAU)]),
    0.02,
    { seg: 8, closed: true },
  );
  k.use('led', 0.3);
  k.tube(
    Array.from({ length: 64 }, (_, i) => [x + R * Math.cos((i / 64) * TAU), y, z + R * Math.sin((i / 64) * TAU)]),
    0.019,
    { seg: 8, closed: true },
  );
  k.use('dark', 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    k.tube(
      [
        [x + R * Math.cos(a), y + 0.03, z + R * Math.sin(a)],
        [x + 0.08 * Math.cos(a), TOP, z + 0.08 * Math.sin(a)],
      ],
      0.0022,
      { seg: 5, open: true },
    );
  }
  k.cyl(x, TOP - 0.03, z, 0.11, 0.03, { b: 0.004, noTop: true });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    lamps.push(ball(x + Math.cos(a) * R, y - 0.02, z + Math.sin(a) * R, 0.95, 0.03));
  }
  return lamps;
}

// ------------------------------------------------------------------ furniture along the walls
export function furniture(k) {
  const lamps = [];
  // long oak console on black legs, in front of the stone wall
  k.push(T(-4.86, F, -0.75));
  k.use('oak', 1.1);
  k.bx(-0.23, 0.23, 0.56, 0.6, -1.45, 1.45, { b: 0.006, grain: 'z' });
  k.bx(-0.22, 0.215, 0.36, 0.56, -1.43, 1.43, { b: 0.004, grain: 'z', skip: 'Y' });
  k.use('dark', 0.6);
  for (const z of [-0.715, 0, 0.715]) k.bx(0.2148, 0.2162, 0.37, 0.55, z - 0.003, z + 0.003);
  for (const z of [-1.3, 1.3]) {
    k.bx(-0.2, -0.176, 0, 0.36, z - 0.012, z + 0.012);
    k.bx(0.176, 0.2, 0, 0.36, z - 0.012, z + 0.012);
    k.bx(-0.2, 0.2, 0, 0.024, z - 0.012, z + 0.012, { skip: 'xX' });
  }
  tableLamp(k, 0, 0.6, 1.05, lamps, [-4.86, F, -0.75]);
  books(k, 0.02, 0.6, 0.42, [
    [0.3, 0.036, 0.22, 'paper'],
    [0.27, 0.028, 0.205, 'velvet'],
    [0.23, 0.032, 0.17, 'paperDark'],
  ]);
  k.use('brass', 1.2);
  k.lathe(
    [
      [0, 0.746],
      [0.035, 0.746],
      [0.04, 0.752],
      [0.045, 0.762],
      [0.085, 0.8],
      [0.098, 0.82],
      [0.094, 0.82],
      [0.08, 0.8],
      [0.04, 0.768],
      [0, 0.764],
    ].map(([a, b]) => [a, b - 0.05]),
    { seg: 28 },
  );
  k.pop();
  jar(k, -4.88, F + 0.6, -1.72);

  // a day bed that looks at the garden
  k.push(T(4.12, F, -1.15));
  k.use('rug', 0.9);
  k.bx(-1.15, 0.92, 0, 0.012, -1.65, 1.65, { b: 0.004, skip: 'y', grain: 'z' });
  k.use('oak', 1);
  k.bx(-0.44, 0.44, 0.2, 0.245, -1.06, 1.06, { b: 0.006, grain: 'z' });
  for (const x of [-0.38, 0.38]) for (const z of [-0.95, 0.95]) k.cyl(x, 0.012, z, 0.014, 0.19, { r1: 0.021, noTop: true });
  mattress(k, 0.41, 1.02, 0.245, 0.17);
  k.use('velvet', 1);
  k.push(T(0.0, 0.415 + 0.098, -0.86), RZ(Math.PI / 2));
  k.lathe(
    [
      [0, -0.36],
      [0.05, -0.36],
      [0.088, -0.345],
      [0.1, -0.31],
      [0.103, 0],
      [0.1, 0.31],
      [0.088, 0.345],
      [0.05, 0.36],
      [0, 0.36],
    ],
    { seg: 26, crease: 1.2 },
  );
  k.pop();
  k.use('linen', 1);
  k.cushion(-0.02, 0.6, -0.58, 0.46, 0.15, 0.46, { rot: chain(RY(0.12), RX(1.12)), e: 0.3 });
  throwOver(k);
  k.pop();
  // little round table with two cups
  k.push(T(...TABLE));
  k.use('dark', 1);
  k.lathe(
    [
      [0, 0],
      [0.15, 0],
      [0.152, 0.006],
      [0.02, 0.012],
      [0.011, 0.03],
      [0.011, 0.44],
    ],
    { seg: 26 },
  );
  k.use('plaster', 1.2);
  k.lathe(
    [
      [0, 0.44],
      [0.215, 0.44],
      [0.22, 0.445],
      [0.22, 0.455],
      [0.215, 0.46],
      [0, 0.46],
    ],
    { seg: 40 },
  );
  for (const [x, z] of ON_TABLE) cup(k, x, 0.46, z);
  k.pop();

  // linen gathered in the corners of the glass
  curtain(k, [5.06, -3.28], [5.06, -2.45], F + 0.015, TOP - 0.01);
  curtain(k, [5.02, 2.9], [4.25, 2.9], F + 0.015, TOP - 0.01);
  // an olive tree in a pot
  k.use('pot', 1);
  k.push(T(-2.95, F, -2.72));
  k.lathe(
    [
      [0, 0],
      [0.17, 0],
      [0.178, 0.006],
      [0.235, 0.33],
      [0.24, 0.4],
      [0.232, 0.405],
      [0.215, 0.4],
      [0.205, 0.35],
      [0, 0.35],
    ],
    { seg: 36 },
  );
  k.pop();
  lamps.push(spot(-2.86, F + 0.44, -2.6, 3.4, { aim: [-0.06, 0.99, -0.12], inner: 0.9, outer: 0.55 })); // a small light in the pot throws leaf shadows on the battens
  tree(k, -2.95, F + 0.34, -2.72, { h: 1.25, r: 0.026, seed: 5, leaves: 420, leaf: 0.062, den: 0.5, crown: 0.62 });
  return lamps;
}

function tableLamp(k, x, y, z, lamps, off) {
  k.push(T(x, y, z));
  k.use('pot', 1);
  k.lathe(
    [
      [0, 0],
      [0.055, 0],
      [0.066, 0.008],
      [0.098, 0.07],
      [0.104, 0.13],
      [0.085, 0.2],
      [0.036, 0.245],
      [0.03, 0.262],
    ],
    { seg: 32, crease: 1.4 },
  );
  k.use('brass', 1);
  k.lathe(
    [
      [0.03, 0.262],
      [0.032, 0.27],
      [0.012, 0.275],
      [0.008, 0.33],
    ],
    { seg: 14 },
  );
  k.use('shade', 0.2);
  for (const s of [1, -1])
    k.grid(
      48,
      1,
      (u, v) => {
        const a = u * TAU,
          q = lerp(0.185, 0.135, v) - (s < 0 ? 0.003 : 0);
        return [Math.cos(a) * q, 0.3 + v * 0.23, -Math.sin(a) * q];
      },
      { closeU: true, flip: s < 0 },
    );
  k.pop();
  lamps.push(ball(off[0] + x, off[1] + y + 0.42, off[2] + z, 2.2, 0.13));
}
function books(k, x, y, z, list) {
  let h = y;
  for (const [a, t, b, cover] of list) {
    const r = (k.rand() - 0.5) * 0.24;
    k.at(chain(T(x, h, z), RY(r)), () => {
      k.use('paper', 1);
      k.bx(-b / 2 + 0.004, b / 2 - 0.004, 0.003, t - 0.003, -a / 2 + 0.004, a / 2 - 0.004, { skip: 'yYx' });
      k.use(cover, 1);
      k.bx(-b / 2, b / 2, 0, 0.003, -a / 2, a / 2);
      k.bx(-b / 2, b / 2, t - 0.003, t, -a / 2, a / 2);
      k.bx(-b / 2, -b / 2 + 0.003, 0, t, -a / 2, a / 2);
    });
    h += t;
  }
}
function cup(k, x, y, z) {
  k.push(T(x, y, z));
  k.use('plaster', 1.4);
  k.lathe(
    [
      [0, 0.002],
      [0.026, 0.002],
      [0.03, 0.008],
      [0.04, 0.05],
      [0.041, 0.072],
      [0.038, 0.072],
      [0.036, 0.05],
      [0.028, 0.012],
      [0, 0.01],
    ],
    { seg: 22 },
  );
  k.use('paperDark', 1);
  k.lathe(
    [
      [0, 0.056],
      [0.037, 0.056],
    ].reverse(),
    { seg: 18 },
  );
  k.pop();
}
function mattress(k, a, b, y, h) {
  // one soft slab, a little crowned on top
  k.use('linen', 1);
  const f = (X, Z) => {
    const c = Math.pow(Math.max(0, (1 - X ** 10) * (1 - Z ** 16)), 0.32);
    return y + h * 0.42 + h * (0.55 * c + 0.03 * (1 - X * X) * (1 - Z * Z));
  };
  const rounded = (X, Z) => {
    const m = Math.max(Math.abs(X), Math.abs(Z));
    return !m ? 1 : Math.pow(Math.pow(Math.abs(X / m), 14) + Math.pow(Math.abs(Z / m), 14), -1 / 14);
  }; // the corners follow the same curve as the sides
  k.grid(16, 34, (u, v) => {
    const X = u * 2 - 1,
      Z = 1 - v * 2,
      q = rounded(X, Z);
    return [X * q * a, f(X, Z), Z * q * b];
  });
  const ring = 72,
    edge = (u) => {
      const t = u * TAU,
        c = Math.cos(t),
        s = Math.sin(t),
        q = Math.pow(Math.pow(Math.abs(c), 14) + Math.pow(Math.abs(s), 14), -1 / 14);
      return [c * q, s * q];
    };
  k.grid(
    ring,
    4,
    (u, v) => {
      const [c, s] = edge(u),
        bulge = 0.012 * Math.sin(v * Math.PI);
      return [c * (a + bulge), lerp(y, y + h * 0.42, v), -s * (b + bulge)];
    },
    { closeU: true },
  );
}
function throwOver(k) {
  // a folded blanket over the foot of the day bed
  k.use('wool', 1);
  const a = 0.425,
    y = 0.42;
  const path = [
    [-a - 0.012, 0.22],
    [-a - 0.016, 0.32],
    [-a - 0.006, 0.4],
    [-a + 0.05, y + 0.006],
    [-0.15, y + 0.014],
    [0.15, y + 0.014],
    [a - 0.05, y + 0.006],
    [a + 0.006, 0.4],
    [a + 0.016, 0.33],
    [a + 0.012, 0.27],
  ];
  const at = (q) => {
    const i = Math.min(path.length - 2, Math.floor(q * (path.length - 1))),
      f = q * (path.length - 1) - i;
    return [lerp(path[i][0], path[i + 1][0], f), lerp(path[i][1], path[i + 1][1], f)];
  };
  for (const [z, w, up] of [
    [0.58, 0.44, 0],
    [0.6, 0.4, 0.01],
  ])
    k.grid(54, 14, (u, v) => {
      const [x, h] = at(u);
      return [x * (1 + up * 0.6), h + up + 0.003 * Math.sin(v * 9 + u * 7), z + (0.5 - v) * w + 0.008 * Math.sin(u * 8)];
    });
}
export function curtain(k, [x0, z0], [x1, z1], y0, y1) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    n = Math.round(L / 0.115),
    dx = (x1 - x0) / L,
    dz = (z1 - z0) / L;
  k.use('linen', 0.5);
  k.grid(
    n * 10,
    10,
    (u, v) => {
      const d = u * L,
        sw = 0.75 + 0.25 * Math.sin(u * 17),
        deep = lerp(0.052, 0.036, v) * sw,
        w = Math.sin(u * n * TAU + 0.5 * Math.sin(u * 9)) * deep + 0.012 * Math.sin(u * 23 + v * 3);
      return [x0 + dx * d - dz * w, lerp(y0, y1, v), z0 + dz * d + dx * w];
    },
    { two: true },
  );
}
function jar(k, x, y, z) {
  // stoneware with a few dry branches
  k.use('pot', 1);
  k.push(T(x, y, z));
  k.lathe(
    [
      [0, 0],
      [0.06, 0],
      [0.07, 0.008],
      [0.105, 0.09],
      [0.112, 0.16],
      [0.092, 0.235],
      [0.045, 0.28],
      [0.038, 0.31],
      [0.046, 0.335],
      [0.04, 0.335],
      [0.031, 0.31],
      [0.0, 0.29],
    ],
    { seg: 32, crease: 1.4 },
  );
  k.pop();
  tree(k, x, y + 0.29, z, { h: 0.62, r: 0.006, seed: 21, leaves: 60, leaf: 0.045, den: 0.5, crown: 0.3, stems: 4 });
}

// ------------------------------------------------------------------ a small tree: stems that fork, then leaves near the tips
export function tree(k, x, y, z, o) {
  const r = new Kit(o.seed).rand,
    tips = [],
    bark = o.bark || 'bark',
    leaf = o.leafMat || 'leaf';
  k.use(bark, o.den ?? 0.4);
  const grow = (p, d, len, rad, depth) => {
    const pts = [p],
      n = 4;
    let q = p,
      e = d;
    for (let i = 0; i < n; i++) {
      e = [e[0] + (r() - 0.5) * 0.34, e[1] + 0.05 + (r() - 0.5) * 0.12, e[2] + (r() - 0.5) * 0.34];
      const l = Math.hypot(...e);
      e = e.map((c) => c / l);
      q = q.map((c, j) => c + (e[j] * len) / n);
      pts.push(q);
      if (depth < 2) tips.push([q, e]);
    }
    k.tube(pts, (t) => rad * lerp(1, 0.62, t), { seg: depth > 1 ? 8 : 5, open: true });
    if (!depth) return;
    const kids = depth > 1 ? 3 : 2 + (r() > 0.5 ? 1 : 0);
    for (let i = 0; i < kids; i++) {
      const a = (i / kids) * TAU + r() * 1.6,
        s = o.crown * (0.75 + 0.5 * r());
      grow(
        pts[n - (i % 2)],
        [e[0] + Math.cos(a) * s, e[1] * 0.8 + 0.25, e[2] + Math.sin(a) * s],
        len * lerp(0.62, 0.82, r()),
        rad * 0.6,
        depth - 1,
      );
    }
  };
  const stems = o.stems || 1;
  for (let i = 0; i < stems; i++)
    grow(
      [x, y, z],
      [stems > 1 ? Math.cos((i / stems) * TAU) * 0.32 : 0.05, 1, stems > 1 ? Math.sin((i / stems) * TAU) * 0.32 : 0.03],
      o.h * 0.48,
      o.r,
      stems > 1 ? 1 : 3,
    );
  k.use(leaf, (o.den ?? 0.4) * 0.6);
  for (let i = 0; i < o.leaves; i++) {
    const [p, d] = tips[Math.floor(r() * tips.length)],
      a = r() * TAU,
      s = o.leaf * (0.7 + 0.6 * r()),
      m = chain(
        T(p[0] + (r() - 0.5) * o.leaf, p[1] + (r() - 0.3) * o.leaf, p[2] + (r() - 0.5) * o.leaf),
        RY(a),
        RX(-0.9 + r() * 1.3 - d[1] * 0.2),
      );
    k.at(m, () =>
      k.grid(2, 3, (u, v) => {
        const w = Math.sin(Math.PI * smooth(0, 1, v * 0.96 + 0.02)) * 0.2;
        return [(u * 2 - 1) * s * w, s * 0.1 * Math.sin(v * 2.4) - Math.abs(u * 2 - 1) * s * 0.03, -v * s];
      }),
    );
  }
}
