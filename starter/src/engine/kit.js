// kit.js - a small modelling kit. Everything in the scene is built with it, from code, at load time.
//
// Each primitive writes triangles, normals, tiling UVs (in metres) and a "chart": its own patch of the light map.
// The same file runs in Node, where tools/bake writes light into the very same charts. No 3D program is needed.
//
//   const k = new Kit(7);            // the number is the seed: same seed, same model, every time
//   k.use('oak');                    // material name for what follows; k.use('oak', .5) = half the light-map detail
//   k.bx(x0, x1, y0, y1, z0, z1, { b: .01 });   // box from corner to corner, b = rounded edge
//   k.at(T(0, 1, 0), (k) => { ... });           // do something in a moved / turned frame
//   k.use('oak@lid');                // the same material, on a part called lid that can move by itself (references/motion.md)
import { ShapeUtils, Vector2 } from 'three';

export const TAU = Math.PI * 2;
export const fingerprint = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
};
export const materialOf = (name) => name.split('@')[0];
export const partOf = (name) => name.split('@')[1] || '';
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 3x4 matrices, column vectors, stored row by row
export const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export function mul(a, b) {
  const r = new Array(12);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++)
      r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
  return r;
}
export const T = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
export const RX = (a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0];
};
export const RY = (a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0];
};
export const RZ = (a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
};
export const chain = (...m) => m.reduce(mul);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Kit {
  constructor(seed = 7) {
    this.parts = new Map();
    this.charts = [];
    this.M = I4;
    this.stack = [];
    this.rand = rng(seed);
    this.den = 1;
    this.use('default');
  }
  use(mat, den = 1) {
    this.den = den;
    this.mat = mat;
    if (!this.parts.has(mat)) this.parts.set(mat, { P: [], N: [], T: [], C: [], K: [], I: [] });
    this.b = this.parts.get(mat);
    return this;
  }
  push(...m) {
    this.stack.push(this.M);
    this.M = mul(this.M, m.length > 1 ? chain(...m) : m[0]);
    return this;
  }
  pop() {
    this.M = this.stack.pop();
    return this;
  }
  at(m, fn) {
    this.push(m);
    fn(this);
    return this.pop();
  }
  flipSign() {
    const m = this.M;
    return m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]) < 0;
  }
  chart(w, h) {
    this.charts.push([Math.max(w, 1e-4) * this.den, Math.max(h, 1e-4) * this.den]);
    return this.charts.length - 1;
  }
  v(p, n, u, v, k, cu, cv) {
    const m = this.M,
      b = this.b,
      d = this.den;
    b.P.push(
      m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
      m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
      m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
    );
    const x = m[0] * n[0] + m[1] * n[1] + m[2] * n[2],
      y = m[4] * n[0] + m[5] * n[1] + m[6] * n[2],
      z = m[8] * n[0] + m[9] * n[1] + m[10] * n[2],
      l = Math.hypot(x, y, z) || 1;
    b.N.push(x / l, y / l, z / l);
    b.T.push(u, v);
    b.C.push(cu * d, cv * d);
    b.K.push(k);
    return b.P.length / 3 - 1;
  }
  tri(a, b, c) {
    if (this._f ?? this.flipSign()) this.b.I.push(a, c, b);
    else this.b.I.push(a, b, c);
  }
  quadI(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  // ---- parametric patch: fn(u,v) -> [x,y,z] with u,v in 0..1. Counter-clockwise when seen from the side du x dv points to.
  grid(nu, nv, fn, o = {}) {
    const f = (this._f = this.flipSign()),
      pts = [],
      su = o.closeU,
      sv = o.closeV;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(fn(i / nu, j / nv));
    const g = (i, j) => pts[j * (nu + 1) + i];
    let w = 0,
      h = 0;
    for (let j = 0; j <= nv; j++) {
      let l = 0;
      for (let i = 0; i < nu; i++) l += Math.hypot(...sub(g(i + 1, j), g(i, j)));
      w = Math.max(w, l);
    }
    for (let i = 0; i <= nu; i++) {
      let l = 0;
      for (let j = 0; j < nv; j++) l += Math.hypot(...sub(g(i, j + 1), g(i, j)));
      h = Math.max(h, l);
    }
    const k = this.chart(w, h),
      us = o.us ?? w,
      vs = o.vs ?? h,
      uo = o.uo ?? 0,
      vo = o.vo ?? 0,
      sg = o.flip ? -1 : 1,
      base = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const a = su ? g((i + nu - 1) % nu, j) : g(Math.max(i - 1, 0), j),
          b = su ? g((i + 1) % nu || (i === nu ? 1 : 0), j) : g(Math.min(i + 1, nu), j);
        const c = sv ? g(i, (j + nv - 1) % nv) : g(i, Math.max(j - 1, 0)),
          d = sv ? g(i, (j + 1) % nv || (j === nv ? 1 : 0)) : g(i, Math.min(j + 1, nv));
        let n = o.normal ? o.normal(i / nu, j / nv) : cross(sub(b, a), sub(d, c));
        if (!o.normal && Math.hypot(...n) < 1e-12) {
          // pinched pole: borrow the neighbour ring
          const jj = j === 0 ? 1 : j === nv ? nv - 1 : j;
          n = cross(
            sub(g(Math.min(i + 1, nu), jj), g(Math.max(i - 1, 0), jj)),
            sub(g(i, Math.min(jj + 1, nv)), g(i, Math.max(jj - 1, 0))),
          );
        }
        n = norm(n);
        if (sg < 0) n = [-n[0], -n[1], -n[2]];
        const uv = o.uv ? o.uv(i / nu, j / nv, g(i, j)) : [uo + (i / nu) * us, vo + (j / nv) * vs];
        base.push(this.v(g(i, j), n, uv[0], uv[1], k, (i / nu) * w, (j / nv) * h));
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i,
          a = base[q],
          b = base[q + 1],
          c = base[q + nu + 2],
          d = base[q + nu + 1];
        if (o.hole && o.hole((i + 0.5) / nu, (j + 0.5) / nv)) continue;
        if (sg > 0) this.quadI(a, b, c, d);
        else this.quadI(a, d, c, b);
      }
    this._f = undefined;
    if (o.two) this.grid(nu, nv, fn, { ...o, two: false, flip: !o.flip });
    return this;
  }

  // ---- box centred at x,y,z. b = rounded edge radius. skip lists faces to leave out (x X y Y z Z, small = negative side)
  box(x, y, z, sx, sy, sz, o = {}) {
    if (typeof o === 'number') o = { b: o };
    const c = [x, y, z],
      h = [sx / 2, sy / 2, sz / 2],
      b = Math.min(o.b ?? 0, h[0] * 0.98, h[1] * 0.98, h[2] * 0.98),
      skip = o.skip || '';
    const g = o.grain ? 'xyz'.indexOf(o.grain) : h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2;
    const ru = this.rand() * 3,
      rv = this.rand() * 3,
      r2 = Math.SQRT1_2,
      r3 = 1 / Math.sqrt(3);
    this._f = this.flipSign();
    for (let ax = 0; ax < 3; ax++)
      for (let s = -1; s <= 1; s += 2) {
        if (skip.includes(s < 0 ? 'xyz'[ax] : 'XYZ'[ax])) continue;
        let A = (ax + 1) % 3,
          B = (ax + 2) % 3;
        if (s < 0) [A, B] = [B, A];
        const k = this.chart(h[A] * 2, h[B] * 2),
          uA = B === g ? 1 : 0; // u runs along the grain
        const put = (ia, ib) => {
          const p = [0, 0, 0],
            n = [0, 0, 0];
          let ea = 0,
            eb = 0;
          if (b > 0) {
            ea = ia === 0 ? -1 : ia === 3 ? 1 : 0;
            eb = ib === 0 ? -1 : ib === 3 ? 1 : 0;
          }
          const sa = b > 0 ? (ia < 2 ? -1 : 1) : ia ? 1 : -1,
            sb = b > 0 ? (ib < 2 ? -1 : 1) : ib ? 1 : -1,
            m = Math.abs(ea) + Math.abs(eb),
            q = m === 0 ? 1 : m === 1 ? r2 : r3;
          n[ax] = s * q;
          n[A] = ea * q;
          n[B] = eb * q;
          p[ax] = s * (h[ax] - b + b * q);
          p[A] = sa * (h[A] - b) + ea * b * q;
          p[B] = sb * (h[B] - b) + eb * b * q;
          const la = p[A] + h[A],
            lb = p[B] + h[B],
            u = (uA ? lb : la) + ru,
            w = (uA ? la : lb) + rv;
          return this.v([p[0] + c[0], p[1] + c[1], p[2] + c[2]], n, u, w, k, la, lb);
        };
        const n = b > 0 ? 4 : 2,
          id = [];
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) id.push(put(i, j));
        for (let j = 0; j < n - 1; j++)
          for (let i = 0; i < n - 1; i++) {
            const q = j * n + i;
            this.quadI(id[q], id[q + 1], id[q + n + 1], id[q + n]);
          }
      }
    this._f = undefined;
    return this;
  }
  // box given by two corners
  bx(x0, x1, y0, y1, z0, z1, o) {
    return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o);
  }

  // ---- turned shape. prof = [[radius, height], ...] from bottom to top, axis y. Creases sharper than ~35 deg stay sharp.
  lathe(prof, o = {}) {
    const seg = o.seg ?? 24,
      a0 = o.a0 ?? 0,
      a1 = o.a1 ?? TAU,
      crease = Math.cos(o.crease ?? 0.6),
      n = prof.length,
      sn = [];
    for (let i = 0; i < n - 1; i++) {
      const dr = prof[i + 1][0] - prof[i][0],
        dh = prof[i + 1][1] - prof[i][1],
        l = Math.hypot(dr, dh) || 1;
      sn.push([dh / l, -dr / l]);
    }
    this._f = this.flipSign();
    let i = 0;
    while (i < n - 1) {
      let j = i;
      while (j < n - 2 && sn[j][0] * sn[j + 1][0] + sn[j][1] * sn[j + 1][1] > crease) j++;
      let len = 0,
        mr = 0;
      const at = [0];
      for (let q = i; q <= j; q++) {
        len += Math.hypot(prof[q + 1][0] - prof[q][0], prof[q + 1][1] - prof[q][1]);
        at.push(len);
        mr = Math.max(mr, prof[q][0], prof[q + 1][0]);
      }
      const flat = sn[i][0] * sn[i][0] < 0.02 && j === i,
        w = flat ? mr * 2 : mr * (a1 - a0),
        k = this.chart(w, flat ? mr * 2 : len),
        rows = [];
      for (let q = i; q <= j + 1; q++) {
        let nr, nh;
        if (q === i) [nr, nh] = sn[i];
        else if (q === j + 1) [nr, nh] = sn[j];
        else {
          nr = sn[q - 1][0] + sn[q][0];
          nh = sn[q - 1][1] + sn[q][1];
        }
        const row = [];
        for (let s = 0; s <= seg; s++) {
          const a = a0 + ((a1 - a0) * s) / seg,
            cs = Math.cos(a),
            sa = Math.sin(a),
            r = prof[q][0];
          row.push(
            this.v(
              [r * cs, prof[q][1], -r * sa],
              [nr * cs, nh, -nr * sa],
              flat ? r * cs : a * (o.ur ?? mr),
              flat ? r * sa : at[q - i],
              k,
              flat ? mr + r * cs : (w * s) / seg,
              flat ? mr + r * sa : at[q - i],
            ),
          );
        }
        rows.push(row);
      }
      for (let q = 0; q < rows.length - 1; q++)
        for (let s = 0; s < seg; s++) {
          if (prof[i + q][0] > 1e-5) this.tri(rows[q][s], rows[q][s + 1], rows[q + 1][s + 1]);
          if (prof[i + q + 1][0] > 1e-5) this.tri(rows[q][s], rows[q + 1][s + 1], rows[q + 1][s]);
        }
      i = j + 1;
    }
    this._f = undefined;
    return this;
  }
  // cylinder from its base centre along +y (use push for other directions); r1 = top radius, b = softened rim
  cyl(x, y, z, r, h, o = {}) {
    const r1 = o.r1 ?? r,
      b = o.b ?? 0,
      p = [];
    if (!o.open && !o.noBase) p.push([0, 0]);
    if (b) p.push([r - b, 0], [r - b * 0.3, b * 0.3], [r, b], [r1, h - b], [r1 - b * 0.3, h - b * 0.3], [r1 - b, h]);
    else p.push([r, 0], [r1, h]);
    if (!o.open && !o.noTop) p.push([0, h]);
    const ax = o.axis || 'y',
      R = ax === 'x' ? RZ(-Math.PI / 2) : ax === 'z' ? RX(Math.PI / 2) : I4;
    this.push(T(x, y, z), R);
    this.lathe(p, o);
    return this.pop();
  }
  sphere(x, y, z, r, o = {}) {
    const n = o.rows ?? 10,
      p = [];
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / n;
      p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy ?? 1)]);
    }
    p[0][0] = p[n][0] = 0;
    this.push(T(x, y, z));
    this.lathe(p, { seg: o.seg ?? 16, crease: 3, ...o });
    return this.pop();
  }

  // ---- round tube along a polyline
  tube(pts, r, o = {}) {
    const seg = o.seg ?? 8,
      closed = o.closed,
      n = pts.length,
      F = [];
    let t0 = norm(sub(pts[1], pts[0])),
      a = Math.abs(t0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    a = norm(cross(t0, a));
    for (let i = 0; i < n; i++) {
      const p = closed ? pts[(i + n - 1) % n] : pts[Math.max(i - 1, 0)],
        q = closed ? pts[(i + 1) % n] : pts[Math.min(i + 1, n - 1)],
        t = norm(sub(q, p));
      a = norm(
        sub(
          a,
          t.map((x) => x * dot(a, t)),
        ),
      );
      F.push([t, a, cross(t, a)]);
    }
    const L = [0];
    for (let i = 1; i <= (closed ? n : n - 1); i++) L.push(L[i - 1] + Math.hypot(...sub(pts[i % n], pts[i - 1])));
    const rf = typeof r === 'function' ? r : () => r,
      m = closed ? n + 1 : n,
      mr = Math.max(...pts.map((_, i) => rf(i / (n - 1)))),
      k = this.chart(L[L.length - 1], mr * TAU),
      id = [];
    this._f = this.flipSign();
    for (let i = 0; i < m; i++) {
      const [, A, B] = F[i % n],
        p = pts[i % n],
        R = rf(i / (n - 1));
      for (let s = 0; s <= seg; s++) {
        const q = (s / seg) * TAU,
          c = Math.cos(q),
          d = Math.sin(q),
          nn = [A[0] * c + B[0] * d, A[1] * c + B[1] * d, A[2] * c + B[2] * d];
        id.push(
          this.v(
            [p[0] + nn[0] * R, p[1] + nn[1] * R, p[2] + nn[2] * R],
            nn,
            L[i],
            (s / seg) * mr * TAU,
            k,
            L[i],
            (s / seg) * mr * TAU,
          ),
        );
      }
    }
    for (let i = 0; i < m - 1; i++)
      for (let s = 0; s < seg; s++) {
        const q = i * (seg + 1) + s;
        this.quadI(id[q], id[q + 1], id[q + seg + 2], id[q + seg + 1]);
      }
    if (!closed && !o.open)
      for (const e of [0, n - 1]) {
        const [t, A, B] = F[e],
          p = pts[e],
          R = rf(e / (n - 1)),
          s0 = e ? 1 : -1,
          nn = t.map((x) => x * s0),
          kk = this.chart(R * 2, R * 2),
          c = this.v(p, nn, 0, 0, kk, R, R),
          ring = [];
        for (let s = 0; s <= seg; s++) {
          const q = (s / seg) * TAU,
            C = Math.cos(q) * R,
            D = Math.sin(q) * R;
          ring.push(
            this.v(
              [p[0] + A[0] * C + B[0] * D, p[1] + A[1] * C + B[1] * D, p[2] + A[2] * C + B[2] * D],
              nn,
              C,
              D,
              kk,
              R + C,
              R + D,
            ),
          );
        }
        for (let s = 0; s < seg; s++) e ? this.tri(c, ring[s], ring[s + 1]) : this.tri(c, ring[s + 1], ring[s]);
      }
    this._f = undefined;
    return this;
  }

  // ---- moulding: a 2D profile [[side, out], ...] swept along a path. `out` follows the fixed vector o.up, `side` lies across the path.
  sweep(prof, path, o = {}) {
    const n = path.length,
      cl = o.closed,
      up = norm(o.up || [0, 1, 0]),
      m = prof.length,
      rows = [];
    this._f = this.flipSign();
    const L = [0];
    for (let i = 1; i <= (cl ? n : n - 1); i++) L.push(L[i - 1] + Math.hypot(...sub(path[i % n], path[i - 1])));
    const len = L[L.length - 1],
      ro = this.rand() * 2;
    // each row: position frame (mitred at corners) and normal frame (split where the corner is sharp)
    for (let i = 0; i < (cl ? n + 1 : n); i++) {
      const j = i % n,
        c = path[j],
        p = path[cl ? (j + n - 1) % n : Math.max(j - 1, 0)],
        q = path[cl ? (j + 1) % n : Math.min(j + 1, n - 1)];
      let t1 = norm(sub(c, p)),
        t2 = norm(sub(q, c));
      if (!cl && j === 0) t1 = t2;
      if (!cl && j === n - 1) t2 = t1;
      const t = norm([t1[0] + t2[0], t1[1] + t2[1], t1[2] + t2[2]]),
        fr = (d) => {
          const a = norm(cross(up, d));
          return [a, norm(cross(d, a))];
        },
        [S0, U0] = fr(t),
        k = Math.min(2.2, 1 / Math.max(0.4, dot(t, t1))),
        sharp = dot(t1, t2) < 0.86,
        base = { p: c, s: S0, u: U0, w: k, L: L[i] };
      if (!sharp) rows.push({ ...base, n: [S0, U0] });
      else {
        if (i > 0) rows.push({ ...base, n: fr(t1), end: i < (cl ? n : n - 1) });
        if (i < (cl ? n : n - 1) || (!cl && i < n - 1)) rows.push({ ...base, n: fr(t2) });
      }
    }
    let i0 = 0;
    const sn = [];
    for (let j = 0; j < m - 1; j++) {
      const a = prof[j + 1][0] - prof[j][0],
        b = prof[j + 1][1] - prof[j][1],
        l = Math.hypot(a, b) || 1;
      sn.push([-b / l, a / l]);
    }
    let vv = 0;
    while (i0 < m - 1) {
      let j = i0;
      while (j < m - 2 && sn[j][0] * sn[j + 1][0] + sn[j][1] * sn[j + 1][1] > 0.75) j++;
      const at = [0];
      for (let q = i0; q <= j; q++)
        at.push(at[at.length - 1] + Math.hypot(prof[q + 1][0] - prof[q][0], prof[q + 1][1] - prof[q][1]));
      const h = at[at.length - 1],
        k = this.chart(len, h),
        id = [];
      for (const r of rows)
        for (let q = i0; q <= j + 1; q++) {
          let a, b;
          if (q === i0) [a, b] = sn[i0];
          else if (q === j + 1) [a, b] = sn[j];
          else {
            a = sn[q - 1][0] + sn[q][0];
            b = sn[q - 1][1] + sn[q][1];
          }
          const x = prof[q][0] * r.w,
            y = prof[q][1],
            [s, u] = r.n;
          id.push(
            this.v(
              [r.p[0] + r.s[0] * x + r.u[0] * y, r.p[1] + r.s[1] * x + r.u[1] * y, r.p[2] + r.s[2] * x + r.u[2] * y],
              [s[0] * a + u[0] * b, s[1] * a + u[1] * b, s[2] * a + u[2] * b],
              r.L + ro,
              vv + at[q - i0],
              k,
              r.L,
              at[q - i0],
            ),
          );
        }
      const c = j + 2 - i0;
      for (let i = 0; i < rows.length - 1; i++) {
        if (rows[i].end) continue;
        for (let q = 0; q < c - 1; q++) {
          const z = i * c + q;
          this.quadI(id[z], id[z + c], id[z + c + 1], id[z + 1]);
        }
      }
      vv += h;
      i0 = j + 1;
    }
    this._f = undefined;
    return this;
  }

  // ---- flat polygon with holes in the local xy plane, facing +z. Points are [x,y].
  shape(outer, holes = [], o = {}) {
    const V = (a) => a.map((p) => new Vector2(p[0], p[1]));
    let out = V(outer);
    if (ShapeUtils.isClockWise(out)) out = out.reverse();
    const hs = holes.map((h) => {
      let q = V(h);
      if (!ShapeUtils.isClockWise(q)) q = q.reverse();
      return q;
    });
    const tris = ShapeUtils.triangulateShape(out, hs),
      all = [out, ...hs].flat();
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const p of all) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    const k = this.chart(x1 - x0, y1 - y0),
      z = o.z ?? 0,
      gy = o.grain === 'y',
      mir = this.flipSign(),
      id = all.map((p) =>
        this.v(
          [p.x, p.y, z],
          [0, 0, o.flip ? -1 : 1],
          o.fit ? (mir ? x1 - p.x : p.x - x0) / (x1 - x0) : gy ? p.y : p.x,
          o.fit ? (p.y - y0) / (y1 - y0) : gy ? p.x : p.y,
          k,
          p.x - x0,
          p.y - y0,
        ),
      );
    this._f = this.flipSign();
    for (const t of tris) o.flip ? this.tri(id[t[0]], id[t[2]], id[t[1]]) : this.tri(id[t[0]], id[t[1]], id[t[2]]);
    this._f = undefined;
    return this;
  }
  // side walls of an outline between z0 and z1 (outward facing; pass a hole outline with inside:true for the reveal)
  wall(outline, z0, z1, o = {}) {
    let p = outline.slice();
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      a += p[i][0] * q[1] - q[0] * p[i][1];
    }
    if (a < 0 !== !!o.inside) p.reverse();
    const n = p.length,
      L = [0];
    for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]));
    const k = this.chart(L[n], Math.abs(z1 - z0));
    this._f = this.flipSign();
    for (let i = 0; i < n; i++) {
      const A = p[i],
        B = p[(i + 1) % n],
        P = p[(i + n - 1) % n],
        C = p[(i + 2) % n],
        nf = (u, v) => {
          const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
          return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l];
        },
        f = nf(A, B),
        g = nf(P, A),
        h = nf(B, C),
        na = f[0] * g[0] + f[1] * g[1] > 0.7 ? [f[0] + g[0], f[1] + g[1]] : f,
        nb = f[0] * h[0] + f[1] * h[1] > 0.7 ? [f[0] + h[0], f[1] + h[1]] : f,
        d = z1 - z0;
      const q = [
        this.v([A[0], A[1], z0], [na[0], na[1], 0], L[i], 0, k, L[i], 0),
        this.v([B[0], B[1], z0], [nb[0], nb[1], 0], L[i + 1], 0, k, L[i + 1], 0),
        this.v([B[0], B[1], z1], [nb[0], nb[1], 0], L[i + 1], d, k, L[i + 1], Math.abs(d)),
        this.v([A[0], A[1], z1], [na[0], na[1], 0], L[i], d, k, L[i], Math.abs(d)),
      ];
      d > 0 ? this.quadI(...q) : this.quadI(q[0], q[3], q[2], q[1]);
    }
    this._f = undefined;
    return this;
  }
  slab(outer, holes, z0, z1, o = {}) {
    this.shape(outer, holes, { ...o, z: z1 });
    if (!o.noBack) this.shape(outer, holes, { ...o, z: z0, flip: true });
    if (!o.noSides) this.wall(outer, z0, z1);
    for (const h of holes || []) this.wall(h, z0, z1, { inside: true });
    return this;
  }

  // ---- soft cushion: a rounded, slightly pinched pillow lying in the xz plane
  cushion(x, y, z, w, h, d, o = {}) {
    const e = o.e ?? 0.32,
      n = o.n ?? 14,
      r = this.rand,
      a = r() * 9,
      b = r() * 9,
      wr = o.wr ?? 0.012,
      f = (u, v, s) => {
        const X = u * 2 - 1,
          Z = v * 2 - 1,
          c = Math.pow(Math.max(0, (1 - X ** 4) * (1 - Z ** 4)), e + 0.1),
          q = 1 - 0.07 * (X * X * Z * Z) * (o.pinch ?? 1) + 0.035 * (1 - X * X) * (1 - Z * Z) * 0;
        const fold =
          wr * Math.sin(X * 7 + a + 3 * Z) * Math.sin(Z * 6 + b - 2 * X) * (0.35 + (0.65 * (Math.abs(X) + Math.abs(Z))) / 2);
        return [((X * w) / 2) * q, s * ((h / 2) * c + fold * c), ((Z * d) / 2) * q];
      };
    this.push(T(x, y, z), o.rot || I4);
    this.grid(n, n, (u, v) => f(u, 1 - v, 1), { us: w, vs: d });
    this.grid(n, n, (u, v) => f(u, v, -1), { us: w, vs: d });
    return this.pop();
  }

  // copy another kit into this one through a matrix
  add(o, m) {
    this.push(m || I4);
    const f = this.flipSign();
    for (const [mat, s] of o.parts) {
      this.use(mat);
      const b = this.b,
        base = b.P.length / 3,
        M = this.M,
        n = s.P.length / 3,
        map = new Map();
      for (let i = 0; i < n; i++) {
        const x = s.P[i * 3],
          y = s.P[i * 3 + 1],
          z = s.P[i * 3 + 2],
          p = s.N[i * 3],
          q = s.N[i * 3 + 1],
          r = s.N[i * 3 + 2];
        b.P.push(
          M[0] * x + M[1] * y + M[2] * z + M[3],
          M[4] * x + M[5] * y + M[6] * z + M[7],
          M[8] * x + M[9] * y + M[10] * z + M[11],
        );
        const nx = M[0] * p + M[1] * q + M[2] * r,
          ny = M[4] * p + M[5] * q + M[6] * r,
          nz = M[8] * p + M[9] * q + M[10] * r,
          l = Math.hypot(nx, ny, nz) || 1;
        b.N.push(nx / l, ny / l, nz / l);
        b.T.push(s.T[i * 2], s.T[i * 2 + 1]);
        b.C.push(s.C[i * 2], s.C[i * 2 + 1]);
        let k = map.get(s.K[i]);
        if (k === undefined) {
          k = this.charts.length;
          this.charts.push(o.charts[s.K[i]]);
          map.set(s.K[i], k);
        }
        b.K.push(k);
      }
      for (let i = 0; i < s.I.length; i += 3)
        f
          ? b.I.push(s.I[i] + base, s.I[i + 2] + base, s.I[i + 1] + base)
          : b.I.push(s.I[i] + base, s.I[i + 1] + base, s.I[i + 2] + base);
    }
    return this.pop();
  }

  // ---- pack all charts into one square light map. Give it the layout saved by the baker to skip the search.
  pack(size = 2048, pad = 2, saved = null) {
    if (saved && saved.length === this.charts.length) {
      this.rects = saved;
      return this;
    }
    const n = this.charts.length,
      o = this.charts
        .map((c, i) => [i, Math.max(c[0], c[1]), Math.min(c[0], c[1]), c[0] < c[1]])
        .sort((a, b) => b[2] - a[2] || b[1] - a[1] || a[0] - b[0]);
    // each patch goes to the lowest free place on the "skyline" of the patches already there
    const place = (s) => {
      const r = new Array(n);
      let sky = [[0, 0, size]]; // steps from left to right: x, height, width
      for (const [i, w, h, rot] of o) {
        const W = Math.max(1, Math.round(w * s)),
          H = Math.max(1, Math.round(h * s)),
          fw = W + pad * 2,
          fh = H + pad * 2;
        let best = null;
        for (let k = 0; k < sky.length && sky[k][0] + fw <= size; k++) {
          let y = 0;
          for (let j = k, left = fw; left > 0; left -= sky[j++][2]) y = Math.max(y, sky[j][1]);
          if (y + fh <= size && (!best || y < best.y)) best = { k, y, x: sky[k][0] };
        }
        if (!best) return null;
        r[i] = [best.x + pad, best.y + pad, W, H, rot];
        const next = [...sky.slice(0, best.k), [best.x, best.y + fh, fw]];
        for (const [x, y, q] of sky.slice(best.k))
          if (x + q > best.x + fw) next.push([Math.max(x, best.x + fw), y, x + q - Math.max(x, best.x + fw)]);
        sky = next;
      }
      return r;
    };
    let lo = 1,
      hi = 4000,
      best = null;
    for (let k = 0; k < 26; k++) {
      const m = (lo + hi) / 2,
        p = place(m);
      if (p) {
        best = p;
        lo = m;
      } else hi = m;
    }
    this.texels = lo;
    this.rects = best;
    return this;
  }
  // lamps and glass need no patch of the light map: shrink theirs to nothing
  mute(mats) {
    for (const m of mats) {
      const b = this.parts.get(m);
      if (!b) continue;
      for (const c of new Set(b.K)) this.charts[c] = [1e-4, 1e-4];
      b.C.fill(0);
    }
    return this;
  }
  // a short fingerprint of every point, to the millimetre
  hash() {
    let h = 2166136261;
    for (const [mat, b] of this.parts) {
      for (let i = 0; i < mat.length; i++) h = Math.imul(h ^ mat.charCodeAt(i), 16777619);
      for (let i = 0; i < b.P.length; i++) h = Math.imul(h ^ Math.round(b.P[i] * 1000), 16777619);
    }
    return (h >>> 0).toString(16);
  }
  stats() {
    let t = 0,
      v = 0;
    for (const b of this.parts.values()) {
      t += b.I.length / 3;
      v += b.P.length / 3;
    }
    return { tris: t, verts: v, charts: this.charts.length, texelsPerMetre: this.texels && Math.round(this.texels) };
  }
  // typed arrays, one set per material
  build(size = 2048) {
    const out = {};
    for (const [mat, b] of this.parts) {
      const n = b.P.length / 3;
      if (!n) continue;
      let uv2 = null;
      if (this.rects) {
        uv2 = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
          const c = this.charts[b.K[i]],
            r = this.rects[b.K[i]],
            a = clamp(b.C[i * 2] / c[0], 0, 1),
            d = clamp(b.C[i * 2 + 1] / c[1], 0, 1);
          uv2[i * 2] = (r[0] + (r[4] ? d : a) * r[2]) / size;
          uv2[i * 2 + 1] = (r[1] + (r[4] ? a : d) * r[3]) / size;
        }
      }
      out[mat] = {
        pos: new Float32Array(b.P),
        nrm: new Float32Array(b.N),
        uv: new Float32Array(b.T),
        uv2,
        idx: n > 65535 ? new Uint32Array(b.I) : new Uint16Array(b.I),
      };
    }
    return out;
  }
}

// rounded rectangle outline, counter-clockwise
export function rrect(x0, y0, x1, y1, r, n = 5) {
  const p = [],
    c = [
      [x1 - r, y0 + r, -Math.PI / 2],
      [x1 - r, y1 - r, 0],
      [x0 + r, y1 - r, Math.PI / 2],
      [x0 + r, y0 + r, Math.PI],
    ];
  for (const [x, y, a] of c)
    for (let i = 0; i <= n; i++) {
      const q = a + ((i / n) * Math.PI) / 2;
      p.push([x + Math.cos(q) * r, y + Math.sin(q) * r]);
    }
  return p;
}
export const arc = (cx, cy, r, a0, a1, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
