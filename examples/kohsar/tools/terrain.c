// Kohsar world generator: snowy basin with a circular railway, a river gorge and two viaducts.
// Units: metres. z = 0 is the top of the rail. Track is a circle of radius R around the origin.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define R 220.0f
#define N 2048
#define HALF 1200.0f
#define NF 1024
#define HALFF 9000.0f
static float H[N * N], HF[NF * NF], RV[N * N];
static const float CELL = 2 * HALF / N, CELLF = 2 * HALFF / NF;
static inline float clampf(float a, float l, float h) { return a < l ? l : a > h ? h : a; }
static inline float ss(float a, float b, float x) {
  float t = clampf((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline float smin(float a, float b, float k) {
  float h = clampf(.5f + .5f * (b - a) / k, 0, 1);
  return mix(b, a, h) - k * h * (1 - h);
}
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static inline uint32_t hsh(int x, int y, int s) {
  uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)s * 2147483647u;
  h = (h ^ (h >> 13)) * 1274126177u;
  h ^= h >> 16;
  h *= 2246822519u;
  return h ^ (h >> 13);
}
static inline float gr(int ix, int iy, float fx, float fy, int s) {
  uint32_t h = hsh(ix, iy, s);
  float a = (h & 0xffff) * (6.2831853f / 65536.f);
  return cosf(a) * fx + sinf(a) * fy;
}
static float gn(float x, float y, int s) {
  int ix = (int)floorf(x), iy = (int)floorf(y);
  float fx = x - ix, fy = y - iy;
  float u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return 1.5f * mix(mix(gr(ix, iy, fx, fy, s), gr(ix + 1, iy, fx - 1, fy, s), u),
                    mix(gr(ix, iy + 1, fx, fy - 1, s), gr(ix + 1, iy + 1, fx - 1, fy - 1, s), u), v);
}
static float fbm(float x, float y, int o, int s) {
  float a = .5f, r = 0;
  for (int i = 0; i < o; i++) {
    r += a * gn(x, y, s + i);
    float nx = x * 1.6f + y * 1.2f;
    y = -x * 1.2f + y * 1.6f;
    x = nx;
    a *= .5f;
  }
  return r;
}
static float ridged(float x, float y, int o, int s) {
  float a = .5f, r = 0, w = 1;
  for (int i = 0; i < o; i++) {
    float n = 1 - fabsf(gn(x, y, s + i)) * 1.35f;
    n = n * n;
    r += a * n * w;
    w = clampf(n * 1.4f, 0, 1);
    float nx = x * 1.6f + y * 1.2f;
    y = -x * 1.2f + y * 1.6f;
    x = nx;
    a *= .5f;
  }
  return r;
}
// ---- river centre line
#define NP 14
static const float PX[NP] = {9000, 5200, 3000, 1700, 1000, 600, 400, 296, 220, 146, 50, -70, -217, -420},
                   PY[NP] = {-8600, -4900, -2700, -1430, -760, -385, -200, -88, 0, 40, 34, -14, -38, -150};
static const float PX2[4] = {-420, -900, -2000, -7000}, PY2[4] = {-150, -420, -700, -2600};
static float rx[2048], ry[2048], rs[2048];
static int nr = 0;
static void river(void) {
  float X[20], Y[20];
  int n = 0;
  for (int i = 0; i < NP; i++) {
    X[n] = PX[i];
    Y[n++] = PY[i];
  }
  for (int i = 1; i < 4; i++) {
    X[n] = PX2[i];
    Y[n++] = PY2[i];
  }
  for (int i = 0; i < n - 1; i++) {
    int a = i > 0 ? i - 1 : 0, b = i, c = i + 1, d = i + 2 < n ? i + 2 : n - 1;
    int st = 36;
    for (int k = 0; k < st; k++) {
      float t = (float)k / st, t2 = t * t, t3 = t2 * t;
      rx[nr] = .5f * ((2 * X[b]) + (-X[a] + X[c]) * t + (2 * X[a] - 5 * X[b] + 4 * X[c] - X[d]) * t2 + (-X[a] + 3 * X[b] - 3 * X[c] + X[d]) * t3);
      ry[nr] = .5f * ((2 * Y[b]) + (-Y[a] + Y[c]) * t + (2 * Y[a] - 5 * Y[b] + 4 * Y[c] - Y[d]) * t2 + (-Y[a] + 3 * Y[b] - 3 * Y[c] + Y[d]) * t3);
      nr++;
    }
  }
  rx[nr] = X[n - 1];
  ry[nr++] = Y[n - 1];
  // arclength measured from the hero crossing (220,0), positive upstream (outside)
  int v = 0;
  float bd = 1e9;
  for (int i = 0; i < nr; i++) {
    float q = hypotf(rx[i] - 220, ry[i]);
    if (q < bd) {
      bd = q;
      v = i;
    }
  }
  rs[v] = 0;
  for (int i = v - 1; i >= 0; i--) rs[i] = rs[i + 1] + hypotf(rx[i] - rx[i + 1], ry[i] - ry[i + 1]);
  for (int i = v + 1; i < nr; i++) rs[i] = rs[i - 1] - hypotf(rx[i] - rx[i - 1], ry[i] - ry[i - 1]);
}
static float rdist(float x, float y, float* s) {
  float b = 1e18f;
  *s = 0;
  for (int i = 0; i < nr - 1; i++) {
    float ax = rx[i], ay = ry[i], bx = rx[i + 1] - ax, by = ry[i + 1] - ay;
    float t = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by + 1e-6f);
    t = clampf(t, 0, 1);
    float dx = x - ax - bx * t, dy = y - ay - by * t, q = dx * dx + dy * dy;
    if (q < b) {
      b = q;
      *s = mix(rs[i], rs[i + 1], t);
    }
  }
  return sqrtf(b);
}
static float zriver(float s) {  // bed level along the river
  if (s > 0) return -66 + 0.012f * s + 22 * ss(300, 3500, s) * 0.6f;
  return -66 + 0.02f * s * 0.5f;
}
#define SUNAZ (-43.0f * (float)M_PI / 180)
#define SUNEL (11.5f * (float)M_PI / 180)
static float shape(float x, float y, float* rdo) {
  float r = hypotf(x, y), d = r - R;
  float ne = (x + y) * .70710678f, se = (x - y) * .70710678f;  // ne: distance to NE, se: toward the sun
  float wx = x + 38 * fbm(x / 210, y / 210, 3, 11), wy = y + 38 * fbm(x / 210 + 7, y / 210 - 3, 3, 19);
  float h;
  if (d < 0) {  // the basin inside the loop
    float t = ss(6, 150, -d);
    h = -0.75f - 52 * t + (14 * fbm(x / 90, y / 90, 5, 31) + 5 * fbm(x / 28, y / 28, 4, 37)) * ss(8, 60, -d);
    // a wooded knoll in the middle of the basin, on the far side of the river
    float k = hypotf((x + 20) / 95, (y + 95) / 70);
    h += 34 * ss(1.15f, .1f, k) * (0.85f + .5f * fbm(x / 40, y / 40, 4, 43));
  } else {
    float side = ss(-120, 420, ne) + 0.9f * ss(-60, 520, -ne);  // tall NE and SW flanks, open SE
    float back = ss(-60, 420, -se);
    float k = .20f + .52f * ss(140, 330, ne) + .34f * ss(40, 320, -se) + .18f * ss(200, 420, -ne);
    float n = ridged(wx / 520 + 3.1f, wy / 520 - 1.7f, 6, 61), n2 = ridged(wx / 1500 - 2, wy / 1500 + 5, 7, 83);
    float near = k * d * (1 + .55f * fbm(x / 130, y / 130, 4, 71));
    near = near / (1 + near / 420);
    float far = ss(60, 900, d) * (150 * n + (120 + 430 * fmaxf(back, ss(200, 900, ne))) * n2 * ss(250, 1500, d) * 1.25f);
    far += ss(1800, 5200, d) * (520 * n2 + 260 * n) * (.55f + .45f * fmaxf(back, side));
    h = -0.75f + near * ss(3, 14, d) + far * (.35f + .65f * fmaxf(back, clampf(side, 0, 1)));
    h += (10 * fbm(x / 60, y / 60, 5, 97) + 3 * fbm(x / 17, y / 17, 4, 99)) * ss(8, 70, d);
    // keep the sun's lane open so golden light reaches the whole loop
    if (se > 0 && fabsf(ne) < 330) {
      float c = sqrtf(fmaxf(0, R * R - ne * ne));
      float t = se - c;
      if (t > 0) {
        float lim = 1.5f + t * tanf(SUNEL - (1.7f * (float)M_PI / 180)) * (1.0f + .10f * fbm(x / 140, y / 140, 3, 121));
        float e = ss(330, 285, fabsf(ne));
        h = mix(h, smin(h, lim, 10 + t * .05f), e);
      }
    }
  }
  float s;
  float D = rdist(x, y, &s);
  *rdo = D;
  float Dw = D * (1 + .28f * fbm(x / 70, y / 70, 4, 131) * ss(6, 40, D)) + 3.f * fbm(x / 19, y / 19, 3, 137) * ss(8, 26, D);
  float w0 = s > 0 ? mix(13, 95, ss(150, 1500, s)) + ss(1500, 6000, s) * 500 : mix(13, 30, ss(-60, -190, s)) * (1 - .45f * ss(-330, -430, s));
  float sl = s > 0 ? mix(.92f, .42f, ss(120, 900, s)) : mix(.92f, .62f, ss(-30, -160, s));
  if (s < -300) sl = mix(sl, 1.05f, ss(-300, -420, s));
  float zr = zriver(s);
  float hv = zr + 1.2f * ss(4, 12, D) + 2.2f * ss(9, 30, D) * (1 + fbm(x / 14, y / 14, 3, 141)) +
             fmaxf(0, Dw - w0) * sl * (1 + .25f * fbm(x / 45, y / 45, 3, 151));
  hv += 7 * (ridged(x / 34, y / 34, 4, 157) - .45f) * ss(14, 50, Dw) * ss(260, 60, D);
  h = smin(h, hv, 9);
  return h;
}
static float bil(const float* G, int n, float half, float x, float y) {
  float u = (x + half) / (2 * half) * n - .5f, v = (y + half) / (2 * half) * n - .5f;
  u = clampf(u, 0, n - 1.001f);
  v = clampf(v, 0, n - 1.001f);
  int i = (int)u, j = (int)v;
  float a = u - i, b = v - j;
  const float* p = G + j * n + i;
  return mix(mix(p[0], p[1], a), mix(p[n], p[n + 1], a), b);
}
static float height(float x, float y) {
  float m = fmaxf(fabsf(x), fabsf(y));
  if (m < HALF - 90) return bil(H, N, HALF, x, y);
  float f = bil(HF, NF, HALFF, x, y);
  if (m > HALF - 4) return f;
  return mix(bil(H, N, HALF, x, y), f, ss(HALF - 90, HALF - 6, m));
}
static uint32_t rs_ = 12345;
static float rnd(void) {
  rs_ ^= rs_ << 13;
  rs_ ^= rs_ >> 17;
  rs_ ^= rs_ << 5;
  return (rs_ & 0xffffff) / 16777216.f;
}
static void erode(float* G, int n, float cell, int drops, float str, int life) {
  const int rad = 3;
  float br[49];
  int bo[49], nb = 0;
  float sum = 0;
  for (int j = -rad; j <= rad; j++)
    for (int i = -rad; i <= rad; i++) {
      float q = hypotf(i, j);
      if (q <= rad) {
        br[nb] = rad + .2f - q;
        sum += br[nb];
        bo[nb++] = j * n + i;
      }
    }
  for (int i = 0; i < nb; i++) br[i] /= sum;
  for (int k = 0; k < drops; k++) {
    float x = 4 + rnd() * (n - 9), y = 4 + rnd() * (n - 9), dx = 0, dy = 0, v = 1, w = 1, sed = 0;
    for (int l = 0; l < life; l++) {
      int i = (int)x, j = (int)y;
      float a = x - i, b = y - j;
      float* p = G + j * n + i;
      float gx = mix(p[1] - p[0], p[n + 1] - p[n], b) / cell, gy = mix(p[n] - p[0], p[n + 1] - p[1], a) / cell;
      float h0 = mix(mix(p[0], p[1], a), mix(p[n], p[n + 1], a), b);
      dx = dx * .06f - gx * .94f;
      dy = dy * .06f - gy * .94f;
      float q = hypotf(dx, dy);
      if (q < 1e-6f) break;
      dx /= q;
      dy /= q;
      float nx = x + dx, ny = y + dy;
      if (nx < 4 || ny < 4 || nx > n - 6 || ny > n - 6) break;
      int i2 = (int)nx, j2 = (int)ny;
      float a2 = nx - i2, b2 = ny - j2;
      float* p2 = G + j2 * n + i2;
      float h1 = mix(mix(p2[0], p2[1], a2), mix(p2[n], p2[n + 1], a2), b2);
      float dh = (h1 - h0) / cell;
      float cap = fmaxf(-dh, .012f) * v * w * 4.f;
      if (sed > cap || dh > 0) {
        float dep = dh > 0 ? fminf(dh, sed) : (sed - cap) * .3f;
        sed -= dep;
        dep *= cell * str;
        p[0] += dep * (1 - a) * (1 - b);
        p[1] += dep * a * (1 - b);
        p[n] += dep * (1 - a) * b;
        p[n + 1] += dep * a * b;
      } else {
        float er = fminf((cap - sed) * .3f, -dh);
        for (int z = 0; z < nb; z++) p[bo[z]] -= er * br[z] * cell * str;
        sed += er;
      }
      v = sqrtf(fmaxf(0, v * v - dh * 4));
      w *= .988f;
      x = nx;
      y = ny;
    }
  }
}
int main(int c, char** v) {
  river();
#pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < N; j++)
    for (int i = 0; i < N; i++) {
      float x = -HALF + (i + .5f) * CELL, y = -HALF + (j + .5f) * CELL;
      H[j * N + i] = shape(x, y, &RV[j * N + i]);
    }
#pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < NF; j++)
    for (int i = 0; i < NF; i++) {
      float q;
      float x = -HALFF + (i + .5f) * CELLF, y = -HALFF + (j + .5f) * CELLF;
      HF[j * NF + i] = shape(x, y, &q);
    }
  fprintf(stderr, "shape ok\n");
  static float H0[N * N];
  memcpy(H0, H, sizeof H);
  erode(H, N, CELL, 1500000, .9f, 64);
  erode(HF, NF, CELLF, 260000, .9f, 60);
  fprintf(stderr, "erosion ok\n");
// put the railway shelf back, smooth the river bed, keep the gorge crisp
#pragma omp parallel for
  for (int j = 0; j < N; j++)
    for (int i = 0; i < N; i++) {
      float x = -HALF + (i + .5f) * CELL, y = -HALF + (j + .5f) * CELL, d = hypotf(x, y) - R, ad = fabsf(d);
      int k = j * N + i;
      float h = H[k];
      float shelf = -0.75f - (ad > 2.9f ? (ad - 2.9f) * .12f : 0);
      float s;
      float D = rdist(x, y, &s);
      if (ad < 26) {
        float nat = h;
        float m = ss(4.6f, d > 0 ? 17 : 24, ad);
        if (nat > shelf - 6 || H0[k] > shelf - 3) {
          float cut = mix(shelf, nat, m);
          if (H0[k] < shelf - 1.2f) cut = mix(cut, nat, ss(1.2f, 5, shelf - H0[k]));
          h = cut;
        }
        if (ad < 4.6f && h > shelf) h = shelf;
      }
      float bed = zriver(s) - 1.6f;
      h = mix(fminf(h, bed + D * .12f), h, ss(5, 11, D));
      H[k] = h;
    }
  FILE* f = fopen("../build/height.f32", "wb");
  fwrite(H, 4, N * N, f);
  fclose(f);
  f = fopen("../build/heightfar.f32", "wb");
  fwrite(HF, 4, NF * NF, f);
  fclose(f);
  f = fopen("../build/river.f32", "wb");
  for (int i = 0; i < nr; i++) {
    float q[4] = {rx[i], ry[i], rs[i], zriver(rs[i])};
    fwrite(q, 4, 4, f);
  }
  fclose(f);
  // where the ground leaves the track: viaduct spans
  int in = 0;
  for (int a = 0; a < 1440; a++) {
    float t = (a - 720) / 1440.f * 6.2831853f;
    float h = height(R * cosf(t), R * sinf(t));
    int g = h < -2.2f;
    if (g != in) {
      printf("%s %.2f deg h=%.1f\n", g ? "gorge from" : "gorge to", t * 57.29578f, h);
      in = g;
    }
  }
  printf("min on track:");
  for (int a = -40; a <= 40; a += 5) printf(" %d:%.0f", a, height(R * cosf(a * .0174533f), R * sinf(a * .0174533f)));
  printf("\n");
  return 0;
}
