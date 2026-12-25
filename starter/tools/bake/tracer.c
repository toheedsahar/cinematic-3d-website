// tracer.c - the light baker's inner loop: a small path tracer for light maps, compiled to WebAssembly.
//
// You do not need a compiler to use the kit: tracer.wasm is already built. Rebuild only if you change this file:
//   clang --target=wasm32 -O3 -msimd128 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export-dynamic \
//         -Wl,-z,stack-size=1048576 -Wl,--max-memory=4294967296 -o tracer.wasm tracer.c
//
// Everything is grey on purpose. Each of the three channels holds the brightness of ONE set of lights,
// and the page gives each set its colour while it runs. That is what makes a live dusk-to-night switch possible.
#include <wasm_simd128.h>

typedef unsigned int u32;
typedef int i32;
#define EXPORT(n) __attribute__((export_name(n)))
#define PI 3.14159265f
#define FAR 1e9f

// ---------------------------------------------------------------- memory
extern unsigned char __heap_base;
static u32 top = 0;
EXPORT("alloc") u32 alloc(u32 bytes) {
  if (!top)
    top = ((u32)&__heap_base + 63u) & ~63u;
  u32 p = top;
  top = (top + bytes + 63u) & ~63u;
  u32 need = (top + 65535u) >> 16, have = __builtin_wasm_memory_size(0);
  if (need > have && __builtin_wasm_memory_grow(0, need - have) == (u32)-1)
    return 0;
  return p;
}
void *memset(void *d, int c, unsigned long n) {
  unsigned char *p = d;
  while (n--)
    *p++ = (unsigned char)c;
  return d;
}
void *memcpy(void *d, const void *s, unsigned long n) {
  unsigned char *p = d;
  const unsigned char *q = s;
  while (n--)
    *p++ = *q++;
  return d;
}

// ---------------------------------------------------------------- small maths
typedef struct {
  float x, y, z;
} V;
static inline V v(float x, float y, float z) {
  V r = {x, y, z};
  return r;
}
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float root(float a) { return __builtin_sqrtf(a > 0 ? a : 0); }
static inline V unit(V a) { return mul(a, 1.f / (root(dot(a, a)) + 1e-20f)); }
static inline float absf(float a) { return __builtin_fabsf(a); }
static inline float minf(float a, float b) { return a < b ? a : b; }
static inline float maxf(float a, float b) { return a > b ? a : b; }
static void turn(float u, float *s, float *c) { // sine and cosine of u whole turns, u in 0..1
  float q = (u - (float)(int)u) * 4.f;
  int k = (int)q;
  float r = (q - (float)k) * 1.57079633f, w = r * r;
  float S = r * (1.f + w * (-.166666667f + w * (.00833333333f + w * (-.000198412698f + w * 2.75573e-6f))));
  float C = 1.f + w * (-.5f + w * (.0416666667f + w * (-.00138888889f + w * (2.48015873e-5f - w * 2.755732e-7f))));
  switch (k & 3) {
  case 0:
    *s = S;
    *c = C;
    break;
  case 1:
    *s = C;
    *c = -S;
    break;
  case 2:
    *s = -S;
    *c = -C;
    break;
  default:
    *s = -C;
    *c = S;
  }
}
static float expf_(float x) { // good to about 1e-4 for the denoiser's weights
  if (x < -30.f)
    return 0;
  float t = 1.f + x / 1024.f;
  if (t < 0)
    return 0;
  for (int i = 0; i < 10; i++)
    t *= t;
  return t;
}
static u32 seed_;
static inline float rnd(void) { // pcg
  u32 s = seed_;
  seed_ = s * 747796405u + 2891336453u;
  u32 w = ((s >> ((s >> 28) + 4u)) ^ s) * 277803737u;
  w = (w >> 22) ^ w;
  return (float)(w >> 8) * (1.f / 16777216.f);
}

// ---------------------------------------------------------------- the scene
typedef struct {
  float lo[3];
  i32 l;
  float hi[3];
  i32 r;
} Node2; // leaf: l = ~first, r = count
typedef struct {
  v128_t lx, hx, ly, hy, lz, hz;
  i32 child[4];
} Node4; // child < 0: triangle block ~child
typedef struct {
  v128_t ax, ay, az, bx, by, bz, cx, cy, cz;
  i32 mat[4];
} Tri4; // corner, edge 1, edge 2
static float *P;
static u32 *I;
static u32 *M;
static u32 nTri;
static float *C_, *Lo, *Hi;
static u32 *ord;
static Node2 *n2;
static u32 c2;
static Node4 *n4;
static u32 c4;
static Tri4 *tb;
static u32 ct;
static float *alb, *thru;
static u32 *two; // per material: how much light it returns, lets through, and whether both sides count

static float area(const float *lo, const float *hi) {
  float x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2];
  return x < 0 ? 0 : x * y + y * z + z * x;
}
static void grow(float *lo, float *hi, const float *a, const float *b) {
  for (int k = 0; k < 3; k++) {
    if (a[k] < lo[k])
      lo[k] = a[k];
    if (b[k] > hi[k])
      hi[k] = b[k];
  }
}
static void empty(float *lo, float *hi) {
  for (int k = 0; k < 3; k++) {
    lo[k] = FAR;
    hi[k] = -FAR;
  }
}

static void split(u32 me, u32 a, u32 b) { // binned surface-area tree over triangles ord[a..b)
  Node2 *N = &n2[me];
  empty(N->lo, N->hi);
  float cl[3], ch[3];
  empty(cl, ch);
  for (u32 i = a; i < b; i++) {
    u32 t = ord[i];
    grow(N->lo, N->hi, Lo + t * 3, Hi + t * 3);
    grow(cl, ch, C_ + t * 3, C_ + t * 3);
  }
  u32 n = b - a;
  if (n <= 4) {
    N->l = ~(i32)a;
    N->r = (i32)n;
    return;
  }
  float best = FAR * FAR;
  int ax = -1, at = 0;
  for (int k = 0; k < 3; k++) {
    float w = ch[k] - cl[k];
    if (w < 1e-7f)
      continue;
    float s = 16.f / w;
    float bl[16][3], bh[16][3];
    u32 bn[16];
    for (int q = 0; q < 16; q++) {
      empty(bl[q], bh[q]);
      bn[q] = 0;
    }
    for (u32 i = a; i < b; i++) {
      u32 t = ord[i];
      int q = (int)((C_[t * 3 + k] - cl[k]) * s);
      if (q > 15)
        q = 15;
      bn[q]++;
      grow(bl[q], bh[q], Lo + t * 3, Hi + t * 3);
    }
    float ra[16];
    u32 rn = 0;
    float lo[3], hi[3];
    empty(lo, hi);
    for (int q = 15; q > 0; q--) {
      grow(lo, hi, bl[q], bh[q]);
      rn += bn[q];
      ra[q] = area(lo, hi) * (float)rn;
    }
    empty(lo, hi);
    u32 ln = 0;
    for (int q = 0; q < 15; q++) {
      grow(lo, hi, bl[q], bh[q]);
      ln += bn[q];
      if (!ln || ln == n)
        continue;
      float c = area(lo, hi) * (float)ln + ra[q + 1];
      if (c < best) {
        best = c;
        ax = k;
        at = q;
      }
    }
  }
  u32 m;
  if (ax < 0)
    m = (a + b) / 2;
  else {
    float s = 16.f / (ch[ax] - cl[ax]);
    u32 i = a, j = b;
    while (i < j) {
      int q = (int)((C_[ord[i] * 3 + ax] - cl[ax]) * s);
      if (q > 15)
        q = 15;
      if (q <= at)
        i++;
      else {
        j--;
        u32 t = ord[i];
        ord[i] = ord[j];
        ord[j] = t;
      }
    }
    m = i;
    if (m == a || m == b)
      m = (a + b) / 2;
  }
  u32 l = c2++, r = c2++;
  N->l = (i32)l;
  N->r = (i32)r;
  split(l, a, m);
  split(r, m, b);
}
static i32 block(Node2 *N) { // up to four triangles side by side
  u32 a = (u32)~N->l, n = (u32)N->r, id = ct++;
  Tri4 *T = &tb[id];
  float f[9][4];
  for (u32 k = 0; k < 4; k++) {
    if (k >= n) {
      for (int q = 0; q < 9; q++)
        f[q][k] = 0;
      T->mat[k] = 0;
      continue;
    }
    u32 t = ord[a + k];
    const float *x = P + I[t * 3] * 3, *y = P + I[t * 3 + 1] * 3, *z = P + I[t * 3 + 2] * 3;
    for (int q = 0; q < 3; q++) {
      f[q][k] = x[q];
      f[3 + q][k] = y[q] - x[q];
      f[6 + q][k] = z[q] - x[q];
    }
    T->mat[k] = (i32)M[t];
  }
  v128_t *d = &T->ax;
  for (int q = 0; q < 9; q++)
    d[q] = wasm_v128_load(f[q]);
  return ~(i32)id;
}
static i32 fold(u32 me) { // two levels of the binary tree become one node with four children
  Node2 *N = &n2[me];
  if (N->l < 0)
    return block(N);
  u32 kid[4] = {(u32)N->l, (u32)N->r, 0, 0};
  int n = 2;
  while (n < 4) {
    int big = -1;
    float s = -1;
    for (int i = 0; i < n; i++)
      if (n2[kid[i]].l >= 0) {
        float a = area(n2[kid[i]].lo, n2[kid[i]].hi);
        if (a > s) {
          s = a;
          big = i;
        }
      }
    if (big < 0)
      break;
    u32 k = kid[big];
    kid[big] = (u32)n2[k].l;
    kid[n++] = (u32)n2[k].r;
  }
  u32 id = c4++;
  float b[6][4];
  i32 c[4];
  for (int i = 0; i < 4; i++) {
    if (i >= n) {
      b[0][i] = b[2][i] = b[4][i] = FAR;
      b[1][i] = b[3][i] = b[5][i] = -FAR;
      c[i] = 0;
      continue;
    }
    Node2 *K = &n2[kid[i]];
    for (int q = 0; q < 3; q++) {
      b[q * 2][i] = K->lo[q];
      b[q * 2 + 1][i] = K->hi[q];
    }
  }
  for (int i = 0; i < n; i++)
    c[i] = fold(kid[i]);
  Node4 *Q = &n4[id];
  Q->lx = wasm_v128_load(b[0]);
  Q->hx = wasm_v128_load(b[1]);
  Q->ly = wasm_v128_load(b[2]);
  Q->hy = wasm_v128_load(b[3]);
  Q->lz = wasm_v128_load(b[4]);
  Q->hz = wasm_v128_load(b[5]);
  for (int i = 0; i < 4; i++)
    Q->child[i] = c[i];
  return (i32)id;
}
static i32 rootNode;
EXPORT("scene") u32 scene(u32 pos, u32 idx, u32 mat, u32 n, u32 a, u32 t, u32 w) {
  P = (float *)pos;
  I = (u32 *)idx;
  M = (u32 *)mat;
  nTri = n;
  alb = (float *)a;
  thru = (float *)t;
  two = (u32 *)w;
  Lo = (float *)alloc(n * 12);
  Hi = (float *)alloc(n * 12);
  C_ = (float *)alloc(n * 12);
  ord = (u32 *)alloc(n * 4);
  n2 = (Node2 *)alloc((n * 2 + 4) * sizeof(Node2));
  n4 = (Node4 *)alloc((n + 4) * sizeof(Node4));
  tb = (Tri4 *)alloc((n + 4) * sizeof(Tri4));
  if (!tb)
    return 0;
  for (u32 i = 0; i < n; i++) {
    float *lo = Lo + i * 3, *hi = Hi + i * 3;
    empty(lo, hi);
    for (int k = 0; k < 3; k++) {
      const float *p = P + I[i * 3 + k] * 3;
      grow(lo, hi, p, p);
    }
    for (int k = 0; k < 3; k++)
      C_[i * 3 + k] = (lo[k] + hi[k]) * .5f;
    ord[i] = i;
  }
  c2 = 1;
  c4 = ct = 0;
  split(0, 0, n);
  rootNode = fold(0);
  return c4;
}

typedef struct {
  float t;
  i32 mat;
  V n;
  int back;
} Hit; // n: unit normal of the triangle; back: hit from behind
static float raysCast = 0;
static int trace(V o, V d, float far, Hit *h, int any) {
  raysCast++;
  float ix = 1.f / (absf(d.x) > 1e-12f ? d.x : 1e-12f), iy = 1.f / (absf(d.y) > 1e-12f ? d.y : 1e-12f),
        iz = 1.f / (absf(d.z) > 1e-12f ? d.z : 1e-12f);
  v128_t ox = wasm_f32x4_splat(o.x), oy = wasm_f32x4_splat(o.y), oz = wasm_f32x4_splat(o.z), dx = wasm_f32x4_splat(d.x),
         dy = wasm_f32x4_splat(d.y), dz = wasm_f32x4_splat(d.z), Ix = wasm_f32x4_splat(ix), Iy = wasm_f32x4_splat(iy),
         Iz = wasm_f32x4_splat(iz), zero = wasm_f32x4_splat(0), one = wasm_f32x4_splat(1);
  i32 stack[96];
  float when[96];
  int sp = 0;
  i32 node = rootNode;
  float best = far;
  i32 bb = -1;
  int bl = 0;
  for (;;) {
    if (node >= 0) {
      const Node4 *N = &n4[node];
      v128_t x0 = wasm_f32x4_mul(wasm_f32x4_sub(ix < 0 ? N->hx : N->lx, ox), Ix),
             x1 = wasm_f32x4_mul(wasm_f32x4_sub(ix < 0 ? N->lx : N->hx, ox), Ix);
      v128_t y0 = wasm_f32x4_mul(wasm_f32x4_sub(iy < 0 ? N->hy : N->ly, oy), Iy),
             y1 = wasm_f32x4_mul(wasm_f32x4_sub(iy < 0 ? N->ly : N->hy, oy), Iy);
      v128_t z0 = wasm_f32x4_mul(wasm_f32x4_sub(iz < 0 ? N->hz : N->lz, oz), Iz),
             z1 = wasm_f32x4_mul(wasm_f32x4_sub(iz < 0 ? N->lz : N->hz, oz), Iz);
      v128_t t0 = wasm_f32x4_pmax(wasm_f32x4_pmax(x0, y0), wasm_f32x4_pmax(z0, zero)),
             t1 = wasm_f32x4_pmin(wasm_f32x4_pmin(x1, y1), wasm_f32x4_pmin(z1, wasm_f32x4_splat(best)));
      u32 m = wasm_i32x4_bitmask(wasm_f32x4_le(t0, t1));
      if (m) {
        float tn[4];
        wasm_v128_store(tn, t0);
        i32 c[4];
        float w[4];
        int n = 0;
        while (m) {
          int k = __builtin_ctz(m);
          m &= m - 1;
          int j = n++;
          while (j > 0 && w[j - 1] < tn[k]) {
            w[j] = w[j - 1];
            c[j] = c[j - 1];
            j--;
          }
          w[j] = tn[k];
          c[j] = N->child[k];
        }
        for (int k = 0; k < n - 1; k++) {
          stack[sp] = c[k];
          when[sp++] = w[k];
        }
        node = c[n - 1];
        continue;
      }
    } else {
      const Tri4 *T = &tb[~node];
      v128_t px = wasm_f32x4_sub(wasm_f32x4_mul(dy, T->cz), wasm_f32x4_mul(dz, T->cy)),
             py = wasm_f32x4_sub(wasm_f32x4_mul(dz, T->cx), wasm_f32x4_mul(dx, T->cz)),
             pz = wasm_f32x4_sub(wasm_f32x4_mul(dx, T->cy), wasm_f32x4_mul(dy, T->cx));
      v128_t det =
                 wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(T->bx, px), wasm_f32x4_mul(T->by, py)), wasm_f32x4_mul(T->bz, pz)),
             inv = wasm_f32x4_div(one, det);
      v128_t sx = wasm_f32x4_sub(ox, T->ax), sy = wasm_f32x4_sub(oy, T->ay), sz = wasm_f32x4_sub(oz, T->az);
      v128_t U = wasm_f32x4_mul(
          wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(sx, px), wasm_f32x4_mul(sy, py)), wasm_f32x4_mul(sz, pz)), inv);
      v128_t qx = wasm_f32x4_sub(wasm_f32x4_mul(sy, T->bz), wasm_f32x4_mul(sz, T->by)),
             qy = wasm_f32x4_sub(wasm_f32x4_mul(sz, T->bx), wasm_f32x4_mul(sx, T->bz)),
             qz = wasm_f32x4_sub(wasm_f32x4_mul(sx, T->by), wasm_f32x4_mul(sy, T->bx));
      v128_t W = wasm_f32x4_mul(
          wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, qx), wasm_f32x4_mul(dy, qy)), wasm_f32x4_mul(dz, qz)), inv);
      v128_t t = wasm_f32x4_mul(
          wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(T->cx, qx), wasm_f32x4_mul(T->cy, qy)), wasm_f32x4_mul(T->cz, qz)), inv);
      // two skins at the same place: the one that faces the ray wins
      t = wasm_f32x4_add(t, wasm_v128_and(wasm_f32x4_lt(det, zero), wasm_f32x4_splat(2e-4f)));
      v128_t ok = wasm_v128_and(
          wasm_v128_and(wasm_f32x4_ge(U, zero), wasm_f32x4_ge(W, zero)),
          wasm_v128_and(wasm_f32x4_le(wasm_f32x4_add(U, W), one),
                        wasm_v128_and(wasm_f32x4_gt(t, wasm_f32x4_splat(1e-4f)), wasm_f32x4_lt(t, wasm_f32x4_splat(best)))));
      ok = wasm_v128_and(ok, wasm_f32x4_gt(wasm_f32x4_abs(det), wasm_f32x4_splat(1e-14f)));
      u32 m = wasm_i32x4_bitmask(ok);
      if (m) {
        if (any)
          return 1;
        float tt[4];
        wasm_v128_store(tt, t);
        while (m) {
          int k = __builtin_ctz(m);
          m &= m - 1;
          if (tt[k] < best) {
            best = tt[k];
            bb = ~node;
            bl = k;
          }
        }
      }
    }
    do {
      if (!sp)
        goto done;
      sp--;
    } while (when[sp] > best);
    node = stack[sp];
  }
done:
  if (bb < 0 || any)
    return 0;
  const Tri4 *T = &tb[bb];
  const float *f = (const float *)T;
  V a = v(f[12 + bl], f[16 + bl], f[20 + bl]), b = v(f[24 + bl], f[28 + bl], f[32 + bl]);
  h->t = best;
  h->mat = T->mat[bl];
  h->n = unit(cross(a, b));
  h->back = dot(h->n, d) > 0;
  return 1;
}

// ---------------------------------------------------------------- lights
// kind 0 ball: glows the same in every direction.  kind 1 panel: a flat rectangle that shines on one side.  kind 2 spot: a ball
// with a cone.
typedef struct {
  float kind, set, x, y, z, r, ax, ay, az, bx, by, bz, power, inner, outer, _;
} Lamp;
typedef struct {
  float up, side, down, glow, x, y, z, tight;
} Sky; // tight: how often the glow is squared
static Lamp *lamp;
static u32 nLamp;
static Sky *sky;
// the same lamps again, four side by side, for a fast first guess of how much each one gives
typedef struct {
  v128_t x, y, z, power, ax, ay, az, inner, scale, flat;
} Lamp4;
static Lamp4 *quad;
static u32 nQuad;
EXPORT("lights") void lights(u32 a, u32 n, u32 s) {
  lamp = (Lamp *)a;
  nLamp = n > 252 ? 252 : n;
  sky = (Sky *)s;
  nQuad = (nLamp + 3) / 4;
  quad = (Lamp4 *)alloc((nQuad + 1) * sizeof(Lamp4));
  for (u32 i = 0; i < nQuad * 4; i++) {
    float f[10] = {0, 0, 0, 0, 0, 1, 0, 1, 1, 0};
    if (i < nLamp) {
      const Lamp *L = &lamp[i];
      f[0] = L->x;
      f[1] = L->y;
      f[2] = L->z;
      f[3] = L->power;
      if (L->kind == 0.f) {
        f[7] = -2.f;
        f[8] = 1.f;
      } // ball: always inside its "cone"
      if (L->kind == 1.f) {
        V m = cross(v(L->ax, L->ay, L->az), v(L->bx, L->by, L->bz));
        float k = root(dot(m, m));
        m = mul(m, 1.f / k);
        f[3] *= k * 4.f;
        f[4] = m.x;
        f[5] = m.y;
        f[6] = m.z;
        f[9] = 1.f;
      }
      if (L->kind == 2.f) {
        f[4] = L->ax;
        f[5] = L->ay;
        f[6] = L->az;
        f[7] = L->outer;
        f[8] = 1.f / (L->inner - L->outer + 1e-6f);
      }
    }
    for (int k = 0; k < 10; k++)
      ((float *)&quad[i / 4])[k * 4 + (int)(i & 3)] = f[k];
  }
}
static float guess(V p, V n, float *w) { // w[i] = what lamp i could give to p, without shadows
  v128_t zero = wasm_f32x4_splat(0), one = wasm_f32x4_splat(1), sum = zero;
  for (u32 q = 0; q < nQuad; q++) {
    const Lamp4 *L = &quad[q];
    v128_t dx = wasm_f32x4_sub(L->x, wasm_f32x4_splat(p.x)), dy = wasm_f32x4_sub(L->y, wasm_f32x4_splat(p.y)),
           dz = wasm_f32x4_sub(L->z, wasm_f32x4_splat(p.z));
    v128_t r2 = wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, dx), wasm_f32x4_mul(dy, dy)),
                               wasm_f32x4_add(wasm_f32x4_mul(dz, dz), wasm_f32x4_splat(1e-6f))),
           ir = wasm_f32x4_div(one, wasm_f32x4_sqrt(r2));
    v128_t c = wasm_f32x4_mul(
        wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, wasm_f32x4_splat(n.x)), wasm_f32x4_mul(dy, wasm_f32x4_splat(n.y))),
                       wasm_f32x4_mul(dz, wasm_f32x4_splat(n.z))),
        ir);
    v128_t e = wasm_f32x4_neg(wasm_f32x4_mul(
        wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx, L->ax), wasm_f32x4_mul(dy, L->ay)), wasm_f32x4_mul(dz, L->az)), ir));
    v128_t s = wasm_f32x4_pmin(one, wasm_f32x4_pmax(zero, wasm_f32x4_mul(wasm_f32x4_sub(e, L->inner), L->scale))),
           flat = wasm_f32x4_gt(L->flat, zero);
    // a panel close by may be partly in front although its middle is not: never let its guess fall to nothing
    v128_t near = wasm_f32x4_mul(L->flat, wasm_f32x4_splat(.03f));
    s = wasm_v128_bitselect(wasm_f32x4_pmax(e, near), s, flat);
    c = wasm_f32x4_pmax(c, near);
    v128_t g = wasm_f32x4_div(wasm_f32x4_mul(wasm_f32x4_mul(L->power, wasm_f32x4_pmax(c, zero)), s), r2);
    wasm_v128_store(w + q * 4, g);
    sum = wasm_f32x4_add(sum, g);
  }
  return wasm_f32x4_extract_lane(sum, 0) + wasm_f32x4_extract_lane(sum, 1) + wasm_f32x4_extract_lane(sum, 2) +
         wasm_f32x4_extract_lane(sum, 3);
}
static inline float heaven(const Sky *s, V d) {
  float a = d.y >= 0 ? s->side + (s->up - s->side) * root(d.y) : s->down;
  if (s->glow > 0) {
    float c = d.x * s->x + d.y * s->y + d.z * s->z;
    if (c > 0) {
      for (int k = (int)s->tight; k > 0; k--)
        c *= c;
      a += s->glow * c;
    }
  }
  return a;
}
static float shine(const Lamp *L, V p, V n,
                   V to) { // light that reaches p from the point `to` on lamp L, before shadows, divided by pi
  V d = sub(to, p);
  float r2 = dot(d, d) + 1e-6f, r = root(r2), c = dot(d, n) / r;
  if (c <= 0)
    return 0;
  float k = L->power * c / (r2 * PI);
  if (L->kind == 1.f) {
    V m = cross(v(L->ax, L->ay, L->az), v(L->bx, L->by, L->bz));
    float a = root(dot(m, m)), e = -dot(m, d) / (a * r);
    return e <= 0 ? 0 : k * e * a * 4.f;
  }
  if (L->kind == 2.f) {
    float e = -(L->ax * d.x + L->ay * d.y + L->az * d.z) / r, q = (e - L->outer) / (L->inner - L->outer + 1e-6f);
    if (q <= 0)
      return 0;
    if (q < 1)
      k *= q * q * (3.f - 2.f * q);
  }
  return k;
}
static void direct(V p, V n, float T, float *out) { // pick one lamp in proportion to what it could give, then test its shadow
  float w[256], W = guess(p, n, w);
  if (W <= 0)
    return;
  float u = rnd() * W;
  u32 i = 0;
  while (i < nLamp - 1 && (u -= w[i]) > 0)
    i++;
  while (w[i] <= 0) {
    if (!i)
      return;
    i--;
  }
  const Lamp *L = &lamp[i];
  V to = v(L->x, L->y, L->z);
  if (L->kind == 1.f) {
    float a = rnd() * 2 - 1, b = rnd() * 2 - 1;
    to = add(to, add(mul(v(L->ax, L->ay, L->az), a), mul(v(L->bx, L->by, L->bz), b)));
  } else {
    float z = rnd() * 2 - 1, s, c, q = root(1 - z * z);
    turn(rnd(), &s, &c);
    to = add(to, mul(v(q * c, q * s, z), L->r));
  }
  float f = shine(L, p, n, to);
  if (f <= 0)
    return;
  V d = sub(to, p);
  float r = root(dot(d, d));
  d = mul(d, 1.f / r);
  Hit h;
  if (trace(add(p, mul(n, 1.5e-3f)), d, r - maxf(L->r, .004f) - 2e-3f, &h, 1))
    return;
  out[(int)L->set] += minf(f * W / w[i], 60.f) * T;
}
static V spread(V n, float a, float b) { // a direction around n, more often near n: cosine weighted
  float s, c, r = root(a), z = root(1.f - a);
  turn(b, &s, &c);
  V t = unit(absf(n.y) < .9f ? cross(v(0, 1, 0), n) : cross(v(1, 0, 0), n)), q = cross(n, t);
  return unit(add(add(mul(t, r * c), mul(q, r * s)), mul(n, z)));
}

// ---------------------------------------------------------------- the bake
// texel: 12 floats (point, normal, step to the next texel in u, step in v). out: 7 floats (3 sums, 3 sums of squares, buried
// share)
EXPORT("bake") float bake(u32 texels, u32 out, u32 n, u32 first, u32 spp, u32 bounces, u32 seed) {
  const float *t = (const float *)texels;
  float *o = (float *)out;
  raysCast = 0;
  for (u32 i = 0; i < n; i++, t += 12, o += 7) {
    seed_ = (first + i) * 9781u + seed * 6271u + 17u;
    rnd();
    rnd();
    float ra = rnd(), rb = rnd(), S[3] = {0, 0, 0}, Q[3] = {0, 0, 0};
    u32 bad = 0;
    V N = v(t[3], t[4], t[5]);
    for (u32 s = 0; s < spp; s++) {
      float ju = rnd() - .5f, jv = rnd() - .5f, a = ra + (float)s * .754877666f, b = rb + (float)s * .569840291f;
      a -= (float)(int)a;
      b -= (float)(int)b;
      V p = v(t[0] + t[6] * ju + t[9] * jv, t[1] + t[7] * ju + t[10] * jv, t[2] + t[8] * ju + t[11] * jv), nn = N, d;
      float T = 1.f, c[3] = {0, 0, 0};
      direct(p, nn, T, c);
      d = spread(nn, a, b);
      for (u32 k = 0; k < bounces; k++) {
        Hit h;
        if (!trace(add(p, mul(nn, 1.5e-3f)), d, FAR, &h, 0)) {
          for (int q = 0; q < 3; q++)
            c[q] += heaven(&sky[q], d) * T;
          break;
        }
        if (h.back && !two[h.mat]) {
          if (!k)
            bad++;
          break;
        }
        p = add(p, mul(d, h.t));
        V f = h.back ? mul(h.n, -1.f) : h.n;
        float al = alb[h.mat], th = thru[h.mat], keep = al + th;
        if (k > 1) {
          if (rnd() > keep)
            break;
        } else
          T *= keep;
        if (th > 0 && rnd() * keep > al)
          f = mul(f, -1.f); // light that soaks through cloth
        nn = f;
        direct(p, nn, T, c);
        d = spread(nn, rnd(), rnd());
      }
      for (int q = 0; q < 3; q++) {
        S[q] += c[q];
        Q[q] += c[q] * c[q];
      }
    }
    float k = 1.f / (float)spp;
    for (int q = 0; q < 3; q++) {
      o[q] = S[q] * k;
      o[3 + q] = Q[q] * k;
    }
    o[6] = (float)bad * k;
  }
  return raysCast;
}

// ---------------------------------------------------------------- the denoiser
// Edge-aware blur in five widening steps. It never mixes two charts, and it follows the bend of the surface.
// val: w*h*3, var: w*h*3, geo: w*h*6 (point, normal), id: w*h chart number (0 = nothing there)
EXPORT("denoise") void denoise(u32 val, u32 var, u32 geo, u32 id, u32 tmpA, u32 tmpB, u32 w, u32 h, u32 steps, float strength) {
  float *A = (float *)val, *VA = (float *)var, *B = (float *)tmpA, *VB = (float *)tmpB;
  const float *G = (const float *)geo;
  const i32 *D = (const i32 *)id;
  static const float K[5] = {.0625f, .25f, .375f, .25f, .0625f};
  for (u32 e = 0; e < steps; e++) {
    i32 st = 1 << e;
    for (i32 y = 0; y < (i32)h; y++)
      for (i32 x = 0; x < (i32)w; x++) {
        u32 i = (u32)y * w + (u32)x;
        if (!D[i])
          continue;
        const float *g = G + i * 6;
        float sum[3] = {0, 0, 0}, wt[3] = {0, 0, 0}, vs[3] = {0, 0, 0}, soft[3];
        for (int q = 0; q < 3; q++) { // a steadier guess of the noise here: look at the 3 x 3 neighbours
          float a = 0, n = 0;
          for (int dy = -1; dy <= 1; dy++)
            for (int dx = -1; dx <= 1; dx++) {
              i32 X = x + dx, Y = y + dy;
              if (X < 0 || Y < 0 || X >= (i32)w || Y >= (i32)h)
                continue;
              u32 j = (u32)Y * w + (u32)X;
              if (D[j] != D[i])
                continue;
              a += VA[j * 3 + (u32)q];
              n++;
            }
          soft[q] = 1.f / (strength * root(a / n) + 1e-4f + A[i * 3 + (u32)q] * .004f);
        }
        for (int dy = -2; dy <= 2; dy++)
          for (int dx = -2; dx <= 2; dx++) {
            i32 X = x + dx * st, Y = y + dy * st;
            if (X < 0 || Y < 0 || X >= (i32)w || Y >= (i32)h)
              continue;
            u32 j = (u32)Y * w + (u32)X;
            if (D[j] != D[i])
              continue;
            const float *q = G + j * 6;
            float nd = g[3] * q[3] + g[4] * q[4] + g[5] * q[5];
            if (nd <= .2f)
              continue;
            for (int z = 0; z < 4; z++)
              nd *= nd;
            float k = K[dy + 2] * K[dx + 2] * nd;
            if (k < 1e-5f)
              continue;
            for (int c = 0; c < 3; c++) {
              float r = k * expf_(-absf(A[j * 3 + (u32)c] - A[i * 3 + (u32)c]) * soft[c]);
              sum[c] += A[j * 3 + (u32)c] * r;
              wt[c] += r;
              vs[c] += VA[j * 3 + (u32)c] * r * r;
            }
          }
        for (int c = 0; c < 3; c++) {
          B[i * 3 + (u32)c] = sum[c] / wt[c];
          VB[i * 3 + (u32)c] = vs[c] / (wt[c] * wt[c]);
        }
      }
    float *t = A;
    A = B;
    B = t;
    t = VA;
    VA = VB;
    VB = t;
  }
  if (A != (float *)val)
    for (u32 i = 0; i < w * h * 3; i++)
      ((float *)val)[i] = A[i];
}
