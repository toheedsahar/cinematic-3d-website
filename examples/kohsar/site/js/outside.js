// outside.js - the railway through the valley: two stone viaducts, the track, and the spruce trees.
// The track is a circle (radius R) around the origin. P(s, d, y): s = metres along the rails, d = metres outward, y = height above the rail.
import { Kit, T, RX, RY, RZ, TAU, chain, lerp, clamp, smooth, rng, arc } from './kit.js';
export const R = 220,
  LOOP = TAU * R,
  PITCH = 20;
export const P = (s, d, y) => {
  const a = s / R,
    r = R + d;
  return [r * Math.cos(a), y, -r * Math.sin(a)];
};
const ARCH = { r: 8.2, spring: -9.6, hw: 2.45, pier: 1.8, batter: 0.022 };

// ground(theta, r) -> height of the terrain
export function viaducts(ground) {
  const k = new Kit(77),
    g = (s) => ground(s / R, R),
    spans = [];
  for (let i = 0; i < Math.round(LOOP / PITCH); i++) {
    const s = i * PITCH;
    if (Math.min(g(s), g(s + PITCH / 2), g(s + PITCH)) < -2.6) spans.push(i);
  }
  const runs = [];
  for (const i of spans) {
    const r = runs[runs.length - 1];
    if (r && r[1] === i - 1) r[1] = i;
    else runs.push([i, i]);
  }
  if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === Math.round(LOOP / PITCH) - 1) {
    const l = runs.pop();
    runs[0][0] = l[0] - Math.round(LOOP / PITCH);
  }
  // faces are drawn for the outer side and mirrored to the inner one
  const face = (nu, nv, f, o = {}) => {
    for (const m of [1, -1])
      k.grid(
        nu,
        nv,
        (u, v) => {
          const [s, d, y] = f(u, v);
          return P(s, d * m, y);
        },
        {
          ...o,
          flip: m > 0 ? o.flip : !o.flip,
          uv: (u, v) => {
            const [s, d, y] = f(u, v);
            return o.uvf ? o.uvf(s, d, y) : [s, y];
          },
        },
      );
  };
  const { r, spring, hw, pier, batter } = ARCH,
    deck = -1.25;
  for (const [i0, i1] of runs) {
    const s0 = i0 * PITCH,
      s1 = (i1 + 1) * PITCH;
    for (let i = i0; i <= i1; i++) {
      const c = i * PITCH + PITCH / 2;
      k.use('stone');
      const na = 20,
        A = (j) => Math.PI * (1 - j / na);
      face(
        na,
        2,
        (u, v) => {
          const a = A(Math.round(u * na)),
            x = c + Math.cos(a) * r,
            y = spring + Math.sin(a) * r;
          return [x, hw, lerp(y, deck, v)];
        },
        { flip: false },
      ); // spandrel
      for (const e of [-1, 1])
        face(1, 2, (u, v) => {
          const x = c + e * (e > 0 ? lerp(r, PITCH / 2, u) : lerp(PITCH / 2, r, u));
          return [x, hw, lerp(spring, deck, v)];
        });
      // underside of the arch
      k.grid(
        na,
        3,
        (u, v) => {
          const a = A(Math.round(u * na));
          return P(c + Math.cos(a) * r, lerp(-hw, hw, v), spring + Math.sin(a) * r);
        },
        { flip: true, uv: (u, v) => [v * hw * 2, u * Math.PI * r] },
      );
      // ring of dressed stones
      k.use('dressed');
      for (const m of [1, -1]) {
        k.grid(
          na,
          1,
          (u, v) => {
            const a = A(Math.round(u * na)),
              q = lerp(r - 0.02, r + 0.62, v);
            return P(c + Math.cos(a) * q, m * (hw + 0.09), Math.min(deck, spring + Math.sin(a) * q));
          },
          { flip: m < 0, uv: (u, v) => [u * Math.PI * r, v * 0.64] },
        );
        k.grid(
          na,
          1,
          (u, v) => {
            const a = A(Math.round(u * na));
            return P(c + Math.cos(a) * (r - 0.02), m * lerp(hw - 0.3, hw + 0.09, v), spring + Math.sin(a) * (r - 0.02));
          },
          { flip: m > 0, uv: (u, v) => [u * Math.PI * r, v * 0.4] },
        );
      }
    }
    // piers, tapering outward as they go down
    for (let i = i0; i <= i1 + 1; i++) {
      const s = i * PITCH,
        gd = Math.min(g(s), ground(s / R, R + 3), ground(s / R, R - 3)) - 2.5,
        end = i === i0 || i === i1 + 1;
      if (gd > spring + 0.3 && !end) continue;
      const bot = Math.min(gd, spring - 1),
        H = spring - bot,
        n = Math.max(2, Math.round(H / 6)),
        w = (y) => pier + (spring - y) * batter,
        t = (y) => hw + (spring - y) * batter;
      k.use('stone');
      face(2, n, (u, v) => {
        const y = lerp(bot, spring, v);
        return [s + lerp(-w(y), w(y), u), t(y), y];
      });
      for (const e of [-1, 1])
        k.grid(
          2,
          n,
          (u, v) => {
            const y = lerp(bot, spring, v);
            return P(s + e * w(y), lerp(-t(y), t(y), u), y);
          },
          {
            flip: e > 0,
            uv: (u, v) => {
              const y = lerp(bot, spring, v);
              return [u * t(y) * 2, y];
            },
          },
        );
      k.use('dressed');
      const band = (y, h, q) => {
        for (const m of [1, -1])
          k.grid(2, 1, (u, v) => P(s + lerp(-w(y) - q, w(y) + q, u), m * (t(y) + q), lerp(y - h, y, v)), { flip: m < 0 });
        for (const e of [-1, 1])
          k.grid(1, 1, (u, v) => P(s + e * (w(y) + q), lerp(-t(y) - q, t(y) + q, u), lerp(y - h, y, v)), { flip: e > 0 });
        k.use('snow');
        for (const m of [1, -1])
          k.grid(
            4,
            2,
            (u, v) =>
              P(
                s + lerp(-w(y) - q, w(y) + q, u),
                m * lerp(t(y) + q + 0.02, t(y) - 0.02, v),
                y + 0.02 + Math.sin(Math.max(0.12, v) * Math.PI * 0.8) * 0.13 * Math.min(1, 5 * Math.min(u, 1 - u) + 0.3),
              ),
            { flip: m < 0 },
          );
        for (const e of [-1, 1])
          k.grid(
            4,
            2,
            (u, v) =>
              P(
                s + e * lerp(w(y) + q + 0.02, w(y) - 0.02, v),
                lerp(-t(y) - q, t(y) + q, u),
                y + 0.02 + Math.sin(Math.max(0.12, v) * Math.PI * 0.8) * 0.13,
              ),
            { flip: e > 0 },
          );
        k.use('dressed');
      };
      band(spring + 0.06, 0.55, 0.2);
      if (H > 22) band(spring - H * 0.5, 0.5, 0.16);
    }
    // long horizontal bands: string course, parapet, coping, snow, railings
    const n = Math.round((s1 - s0 + 16) / 2.5),
      a0 = s0 - 8,
      a1 = s1 + 8,
      L = (u) => lerp(a0, a1, u);
    const strip = (d0, y0, d1, y1, mat, inner) => {
      k.use(mat);
      for (const m of [1, -1])
        k.grid(n, 1, (u, v) => P(L(u), m * lerp(d0, d1, v), lerp(y0, y1, v)), {
          flip: m < 0 !== !!inner,
          uv: (u, v) => [L(u), lerp(d0 + y0, d1 + y1, v)],
        });
    };
    strip(hw, deck, hw + 0.3, -1.12, 'dressed');
    strip(hw + 0.3, -1.12, hw + 0.3, -0.86, 'dressed');
    strip(hw + 0.3, -0.86, hw + 0.14, -0.8, 'dressed');
    strip(hw + 0.14, -0.8, hw + 0.14, 0.1, 'stone');
    strip(hw + 0.14, 0.1, hw + 0.24, 0.12, 'dressed');
    strip(hw + 0.24, 0.12, hw + 0.24, 0.28, 'dressed');
    strip(hw + 0.24, 0.28, hw - 0.3, 0.28, 'dressed');
    strip(hw - 0.3, 0.28, hw - 0.3, 0.12, 'dressed');
    strip(hw - 0.2, 0.12, hw - 0.2, -0.62, 'stone');
    strip(hw - 0.3, 0.12, hw - 0.2, 0.12, 'dressed');
    k.use('snow');
    for (const m of [1, -1])
      k.grid(
        n * 2,
        4,
        (u, v) => {
          const a = v * Math.PI;
          return P(
            L(u),
            m * (hw - 0.03 + Math.cos(a) * 0.28),
            0.27 + Math.sin(a) * (0.1 + 0.05 * Math.sin(L(u) * 1.7) * Math.sin(L(u) * 0.43)),
          );
        },
        { flip: m < 0 },
      );
    k.use('iron');
    for (const m of [1, -1]) {
      for (const y of [0.62, 0.92, 1.2])
        k.tube(
          Array.from({ length: n + 1 }, (_, i) => P(L(i / n), m * hw, y)),
          y > 1.1 ? 0.032 : 0.02,
          { seg: 5, open: true },
        );
      const q = Math.round((a1 - a0) / 2);
      for (let i = 0; i <= q; i++) {
        const s = L(i / q);
        k.tube([P(s, m * hw, 0.2), P(s, m * hw, 1.22)], 0.03, { seg: 5, open: true });
      }
    }
    // small refuges with lanterns
    k.use('iron');
    for (let i = i0 + 1; i <= i1; i += 2)
      for (const m of [1, -1]) {
        const s = i * PITCH;
        k.tube([P(s, m * (hw + 0.1), 0.2), P(s, m * (hw + 0.1), 2.6), P(s, m * (hw - 0.15), 2.8)], 0.035, { seg: 6 });
        k.at(T(...P(s, m * (hw - 0.15), 2.48)), () => {
          k.use('iron');
          k.lathe(
            [
              [0.13, 0.22],
              [0.05, 0.3],
              [0, 0.34],
            ],
            { seg: 8 },
          );
          k.lathe(
            [
              [0, -0.02],
              [0.09, 0],
              [0.09, 0.02],
            ],
            { seg: 8 },
          );
          k.use('lantern');
          k.lathe(
            [
              [0.075, 0.01],
              [0.11, 0.22],
            ],
            { seg: 8 },
          );
          k.use('iron');
        });
      }
  }
  return { kit: k, runs };
}

export function track() {
  const k = new Kit(78),
    n = 560,
    ring = (prof, mat, o = {}) => {
      k.use(mat);
      for (let i = 0; i < prof.length - 1; i++)
        k.grid(
          n,
          1,
          (u, v) => {
            const [d, y] = [lerp(prof[i][0], prof[i + 1][0], v), lerp(prof[i][1], prof[i + 1][1], v)];
            return P(u * LOOP, d, y);
          },
          { flip: !o.flip, uv: (u, v) => [u * LOOP, lerp(prof[i][0], prof[i + 1][0], v)] },
        );
    };
  ring(
    [
      [-2.6, -0.62],
      [-1.85, -0.2],
      [1.85, -0.2],
      [2.6, -0.62],
    ],
    'ballast',
  );
  for (const c of [-0.7175, 0.7175]) {
    ring(
      [
        [c - 0.036, -0.16],
        [c - 0.036, 0],
      ],
      'railside',
    );
    ring(
      [
        [c - 0.036, 0],
        [c + 0.036, 0],
      ],
      'railtop',
    );
    ring(
      [
        [c + 0.036, 0],
        [c + 0.036, -0.16],
      ],
      'railside',
    );
  }
  return k;
}
export function sleeper() {
  const k = new Kit(79);
  k.use('timber');
  k.box(0, -0.2, 0, 0.24, 0.15, 2.5, 0.015);
  return k;
}

// ---------------------------------------------------------------- spruce
// Branch cards bent like a shallow roof; the texture is a render of real needles and snow.
export function spruce(variant, lod) {
  const r = rng(100 + variant),
    pos = [],
    nrm = [],
    uv = [],
    att = [],
    idx = [],
    H = 1,
    RM = 0.185; // unit height
  const whorls = lod ? 11 : 21,
    per = lod ? 4 : 5,
    segs = lod ? 1 : 3,
    tile = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ];
  const vert = (p, n, u, v, a) => {
    pos.push(...p);
    const l = Math.hypot(...n) || 1;
    nrm.push(n[0] / l, n[1] / l, n[2] / l);
    uv.push(u, v);
    att.push(a);
    return pos.length / 3 - 1;
  };
  // trunk
  if (!lod) {
    const b = pos.length / 3;
    for (let j = 0; j <= 1; j++)
      for (let i = 0; i <= 5; i++) {
        const a = (i / 5) * TAU,
          q = j ? 0.002 : 0.016;
        vert([Math.cos(a) * q, j * 0.95, Math.sin(a) * q], [Math.cos(a), 0.2, Math.sin(a)], 0.012, 0.249 - j * 0.0, 0.35);
      }
    for (let i = 0; i < 5; i++) idx.push(b + i, b + i + 6, b + i + 7, b + i, b + i + 7, b + i + 1);
  }
  const lean = [(r() - 0.5) * 0.03, (r() - 0.5) * 0.03];
  for (let w = 0; w < whorls; w++) {
    const t = (w + 0.35 * r()) / whorls,
      y = 0.055 + 0.925 * Math.pow(t, 0.92),
      rr = RM * Math.pow(1 - t, 0.82) * (1.04 - (0.3 * Math.max(0, 0.12 - t)) / 0.12) * (0.82 + 0.34 * r()) + 0.012,
      n = Math.max(3, Math.round(per * (t > 0.85 ? 0.7 : 1))),
      off = r() * TAU;
    for (let b = 0; b < n; b++) {
      const a = off + ((b + 0.55 * (r() - 0.5)) / n) * TAU,
        L = rr * (0.82 + 0.36 * r()) * (lod ? 1.08 : 1),
        W = L * (lod ? 0.74 : 0.56) + 0.012,
        up = lerp(-0.34, 0.62, Math.pow(t, 1.4)) + (r() - 0.5) * 0.16,
        sag = lerp(0.36, 0.08, t) * L,
        ca = Math.cos(a),
        sa = Math.sin(a),
        k = Math.floor(r() * 4),
        snowy = r();
      const tl = tile[lod ? (k === 3 && snowy < 0.5 ? 0 : k) : k],
        ds = [ca, sa],
        yb = y + (r() - 0.5) * 0.018,
        rows = [],
        bright = 0.62 + 0.38 * t;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs,
          d = L * u,
          yy = yb + d * up - sag * u * u + sag * 0.45 * u * u * u,
          cx = lean[0] * y,
          cz = lean[1] * y;
        const wd = W * (segs === 1 ? 1 : 1),
          row = [];
        for (const e of [-1, 0, 1]) {
          const px = cx + ds[0] * d - ds[1] * e * wd,
            pz = cz + ds[1] * d + ds[0] * e * wd,
            py = yy - Math.abs(e) * wd * 0.42;
          const out = Math.min(1, 0.35 + u),
            n0 = [ds[0] * out * 0.75 - ds[1] * e * 0.55, 0.95, ds[1] * out * 0.75 + ds[0] * e * 0.55];
          row.push(vert([px, py, pz], n0, (tl[0] + 0.008 + u * 0.984) / 2, 1 - (tl[1] + 0.5 + e * 0.44) / 2, bright * (0.42 + 0.58 * u)));
        }
        rows.push(row);
      }
      for (let s = 0; s < segs; s++)
        for (const e of [0, 1]) {
          const A = rows[s][e],
            B = rows[s][e + 1],
            C = rows[s + 1][e + 1],
            D = rows[s + 1][e];
          idx.push(A, C, B, A, D, C);
        }
    }
  }
  // leader
  for (let q = 0; q < 2; q++) {
    const a = (q * Math.PI) / 2 + r(),
      c = Math.cos(a) * 0.016,
      s = Math.sin(a) * 0.016,
      b = pos.length / 3;
    vert([lean[0] - c, 0.9, lean[1] - s], [0, 1, 0], 0.3, 0.6, 1);
    vert([lean[0] + c, 0.9, lean[1] + s], [0, 1, 0], 0.3, 0.9, 1);
    vert([lean[0] + c * 0.25, 1.0, lean[1] + s * 0.25], [0, 1, 0], 0.49, 0.8, 1);
    vert([lean[0] - c * 0.25, 1.0, lean[1] - s * 0.25], [0, 1, 0], 0.49, 0.7, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return {
    pos: new Float32Array(pos),
    nrm: new Float32Array(nrm),
    uv: new Float32Array(uv),
    att: new Float32Array(att),
    idx: new Uint16Array(idx),
  };
}
