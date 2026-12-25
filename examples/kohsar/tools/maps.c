// Bakes the static light of the valley: tree positions, sun + sky irradiance maps in track-polar space, and the light curtain along the rails.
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
#define NA 1024
#define TW 4096
#define TH 2048
#define PI 3.14159265f
static float H[N * N], HF[NF * NF];
#define CN 4096
#define CH 700.0f
static float C[CN * CN];  // canopy top height map (0.34 m cells) over +-700 m
static float C0[CN * CN];
static float river[4096][4];
static int nr;
static inline float cl(float a, float l, float h) { return a < l ? l : a > h ? h : a; }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline float ss(float a, float b, float x) {
  float t = cl((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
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
static float bil(const float* G, int n, float half, float x, float y) {
  float u = (x + half) / (2 * half) * n - .5f, v = (y + half) / (2 * half) * n - .5f;
  u = cl(u, 0, n - 1.001f);
  v = cl(v, 0, n - 1.001f);
  int i = (int)u, j = (int)v;
  float a = u - i, b = v - j;
  const float* p = G + j * n + i;
  return mix(mix(p[0], p[1], a), mix(p[n], p[n + 1], a), b);
}
static float hh(float x, float y) {
  float m = fmaxf(fabsf(x), fabsf(y));
  if (m < HALF - 90) return bil(H, N, HALF, x, y);
  float f = bil(HF, NF, HALFF, x, y);
  if (m > HALF - 4) return f;
  return mix(bil(H, N, HALF, x, y), f, ss(HALF - 90, HALF - 6, m));
}
static float canopy(float x, float y) {
  if (fabsf(x) > CH - 1 || fabsf(y) > CH - 1) return -1e4f;
  int i = (int)((x + CH) / (2 * CH) * CN), j = (int)((y + CH) / (2 * CH) * CN);
  return C[j * CN + i];
}
static float rdist(float x, float y, float* s) {
  float b = 1e18f;
  for (int i = 0; i < nr - 1; i++) {
    float ax = river[i][0], ay = river[i][1], bx = river[i + 1][0] - ax, by = river[i + 1][1] - ay;
    float t = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by + 1e-6f);
    t = cl(t, 0, 1);
    float dx = x - ax - bx * t, dy = y - ay - by * t, q = dx * dx + dy * dy;
    if (q < b) {
      b = q;
      *s = mix(river[i][2], river[i + 1][2], t);
    }
  }
  return sqrtf(b);
}
// solid parts of the viaduct (same numbers as viaduct.js)
#define PITCH 20.0f
static int solid(float x, float y, float z) {
  float r = hypotf(x, y), d = fabsf(r - R);
  if (d > 3.4f || z > 1.0f) return 0;
  float gh = hh(x, y);
  if (gh > -2.2f) return 0;
  if (z > -1.25f) return d < (z > -.45f ? 3.05f : 2.85f) && z < 0.75f;
  float s = atan2f(y, x) * R;
  float q = fabsf(s - PITCH * floorf(s / PITCH + .5f));
  float zs = -9.6f, rr = 8.2f;
  if (z < zs) {
    float g = zs - z;
    return q < 1.8f + g * .022f && d < 2.45f + g * .022f;
  }
  float c = PITCH * .5f - q;
  return d < 2.45f && (c * c + (z - zs) * (z - zs) > rr * rr);
}
static float SAZ = -43 * PI / 180, SEL = 11.5f * PI / 180;
static float march(float x, float y, float z, float sx, float sy, float sz, int via, int trees) {
  float t = .25f, zmax = 900;
  float vis = 1;
  for (int k = 0; k < 420; k++) {
    float px = x + sx * t, py = y + sy * t, pz = z + sz * t;
    if (pz > zmax || t > 7000) break;
    float g = pz - hh(px, py);
    if (g < 0) return 0;
    float st = fmaxf(.6f, g * .42f);
    if (trees) {
      float c = canopy(px, py);
      if (c > pz) {
        vis *= .55f;
        if (vis < .05f) return 0;
        st = .45f;
      } else if (g < 26 && fabsf(px) < CH && fabsf(py) < CH)
        st = fminf(st, 1.1f + t * .004f);
    }
    if (via) {
      float dr = fabsf(hypotf(px, py) - R);
      if (dr < 9) {
        if (solid(px, py, pz)) return 0;
        st = fminf(st, fmaxf(.45f, (dr - 3.2f) * .6f));
      } else
        st = fminf(st, fmaxf(.6f, (dr - 6) * .75f) + (dr > 60 ? 60 : 0));
    }
    t += st;
  }
  return vis;
}
static float rad[600];
static int NR = 0;
static void radii(void) {
  float r = 0;
  rad[NR++] = 2;
  r = 2;
  while (r < 8600) {
    float d;
    if (r < 60)
      d = 6;
    else if (r < 170)
      d = mix(6, 2.4f, (r - 60) / 110);
    else if (r < 205)
      d = mix(2.4f, 1.25f, (r - 170) / 35);
    else if (r < 236)
      d = 1.25f;
    else if (r < 300)
      d = mix(1.25f, 3.2f, (r - 236) / 64);
    else if (r < 600)
      d = mix(3.2f, 9, (r - 300) / 300);
    else if (r < 1200)
      d = mix(9, 22, (r - 600) / 600);
    else if (r < 3000)
      d = mix(22, 85, (r - 1200) / 1800);
    else
      d = mix(85, 330, (r - 3000) / 5600);
    r += d;
    rad[NR++] = r;
  }
}
typedef struct {
  float x, y, z, h, rot, var, s0, s1, s2, w;
} Tree;
static Tree T[60000];
static int nt = 0;
int main(void) {
  FILE* f = fopen("../build/height.f32", "rb");
  fread(H, 4, N * N, f);
  fclose(f);
  f = fopen("../build/heightfar.f32", "rb");
  fread(HF, 4, NF * NF, f);
  fclose(f);
  f = fopen("../build/river.f32", "rb");
  while (fread(river[nr], 4, 4, f) == 4) nr++;
  fclose(f);
  radii();
  fprintf(stderr, "rings %d\n", NR);
  for (int i = 0; i < CN * CN; i++) C[i] = -1e4f;
  // ---- trees: jittered grid, thinned by slope, forest noise, rails, river and the opening shot
  float camx = 138, camy = 138, camz = 7;
  for (int pass = 0; pass < 2; pass++) {
    float cs = pass ? 11.5f : 5.0f, lim = pass ? 1500 : 620;
    int n = (int)(2 * lim / cs);
    for (int j = 0; j < n; j++)
      for (int i = 0; i < n; i++) {
        uint32_t h0 = hsh(i, j, 900 + pass);
        float a = (h0 & 1023) / 1023.f, b = ((h0 >> 10) & 1023) / 1023.f, c = ((h0 >> 20) & 1023) / 1023.f;
        float x = -lim + (i + a) * cs, y = -lim + (j + b) * cs, r = hypotf(x, y);
        if (pass ? (r <= 560 || r > 1450) : r >= 575) continue;
        if (pass == 1 && nt > 59000) break;
        float d = r - R, z = hh(x, y);
        float e = 1.6f;
        float gx = (hh(x + e, y) - hh(x - e, y)) / (2 * e), gy = (hh(x, y + e) - hh(x, y - e)) / (2 * e);
        float sl = sqrtf(gx * gx + gy * gy);
        if (sl > 1.22f) continue;
        if (z > 330 + 60 * fbm(x / 90, y / 90, 3, 5)) continue;
        float dens = ss(-.16f, .22f, fbm(x / 105 + 3, y / 105 - 8, 4, 201) + .10f + .10f * (sl > .3f));
        float near = ss(9, 48, fabsf(d));
        dens *= mix(.30f, 1, near);
        if (d > -8.5f && d < 8.0f) continue;
        float s;
        float D = rdist(x, y, &s);
        if (D < 11 + 6 * fbm(x / 20, y / 20, 2, 77)) continue;
        if (z < -58) dens *= .45f;
        if (((hsh(i, j, 907) & 4095) / 4095.f) > dens * (pass ? .62f : .86f)) continue;
        float h = (9.5f + 11.5f * c * c + 3.5f * fbm(x / 60, y / 60, 2, 33)) * (pass ? 1.12f : 1);
        h *= mix(.55f, 1, ss(8, 26, fabsf(d)));
        h *= 1 - .35f * ss(150, 330, z);
        // young trees fill the edge of the woods
        if (((hsh(i, j, 911) & 255) < 52)) h *= .55f;
        // keep the opening view clear: nothing may rise into the wedge between the camera and the bridge
        float vx = x - camx, vy = y - camy, vd = hypotf(vx, vy);
        float az = atan2f(vy, vx) * 57.3f;
        if (vd < 11) continue;
        if (vd < 150 && az > -94 && az < 4) {
          float line = mix(camz - 1.5f, -9, cl(vd / 110, 0, 1));
          if (z + h > line) continue;
        }
        if (d < 0 && d > -60 && z + h > 9.5f) h = fmaxf(4, 9.5f - z) * (.75f + .5f * c);
        // the outside cameras travel along the inner edge of the line: only low growth there
        if (d < -6 && d > -37) {
          float room = (d > -14 ? 2.2f : 3.4f) - z;
          if (room < 1.6f) continue;
          h = fminf(h, room);
        }
        Tree* t = &T[nt++];
        t->x = x;
        t->y = y;
        t->z = z - .25f;
        t->h = h;
        t->rot = a * 6.28318f;
        t->var = floorf(b * 3.999f);
        t->w = .9f + .25f * c;
        {
          float br = h * .19f * t->w;
          int q = (int)(br / (2 * CH) * CN) + 1;
          int ci = (int)((x + CH) / (2 * CH) * CN), cj = (int)((y + CH) / (2 * CH) * CN);
          for (int v = -q; v <= q; v++)
            for (int u = -q; u <= q; u++) {
              int I = ci + u, J = cj + v;
              if (I < 0 || J < 0 || I >= CN || J >= CN) continue;
              float dd = hypotf(u, v) * (2 * CH) / CN;
              float an = atan2f(v, u);
              float bb = br * (1 + .22f * sinf(an * 5 + t->rot * 3));
              if (dd > bb) continue;
              float top = z + h * (1 - dd / bb * .93f) * .985f;
              if (top > C[J * CN + I]) C[J * CN + I] = top;
            }
        }
      }
  }
  fprintf(stderr, "trees %d\n", nt);
  float sx = cosf(SAZ) * cosf(SEL), sy = sinf(SAZ) * cosf(SEL), sz = sinf(SEL);
// sun seen by each tree at three heights, sampled on the sunny side of the crown
#pragma omp parallel for schedule(dynamic, 64)
  for (int i = 0; i < nt; i++) {
    Tree* t = &T[i];
    float lv[3] = {.18f, .52f, .88f}, *o[3] = {&t->s0, &t->s1, &t->s2};
    for (int k = 0; k < 3; k++) {
      float br = t->h * .19f * t->w * (1 - lv[k]) + .35f;
      float v = 0;
      for (int m = 0; m < 4; m++) {
        float az = SAZ + (m - 1.5f) * .5f;
        v += march(t->x + cosf(az) * br, t->y + sinf(az) * br, t->z + t->h * lv[k], sx, sy, sz, 1, hypotf(t->x, t->y) < 680);
      }
      *o[k] = v * .25f;
    }
  }
  f = fopen("../build/trees.f32", "wb");
  fwrite(T, sizeof(Tree), nt, f);
  fclose(f);
  // ---- light curtain: how much sun reaches each point above the rails
  {
    static uint8_t cu[16][4096];
#pragma omp parallel for schedule(dynamic, 32)
    for (int a = 0; a < 4096; a++)
      for (int k = 0; k < 16; k++) {
        float th = (a + .5f) / 4096 * 2 * PI;
        float z = .3f + k * .38f;
        float v = 0;
        for (int m = 0; m < 5; m++) {
          float da = (m - 2) * .0045f;
          float ax = SAZ + da, ex = SEL + (m % 2 ? .004f : -.004f);
          v += march(R * cosf(th), R * sinf(th), z, cosf(ax) * cosf(ex), sinf(ax) * cosf(ex), sinf(ex), 0, 1);
        }
        cu[k][a] = (uint8_t)(v / 5 * 255 + .5f);
      }
    f = fopen("../build/curtain.u8", "wb");
    fwrite(cu, 1, sizeof cu, f);
    fclose(f);
    int lit = 0;
    for (int a = 0; a < 4096; a++) lit += cu[7][a] > 100;
    fprintf(stderr, "track in sun: %.0f%%\n", lit * 100. / 4096);
    for (int a = 0; a < 72; a++) {
      int q = 0;
      for (int b = 0; b < 56; b++) q += cu[7][(a * 4096 / 72 + b) & 4095];
      fprintf(stderr, "%c", " .:-=+*#%@"[q / 56 * 9 / 255]);
    }
    fprintf(stderr, "  (0..360 deg)\n");
  }
  // ---- mesh heights
  {
    f = fopen("../build/rings.f32", "wb");
    fwrite(rad, 4, NR, f);
    fclose(f);
    float* h = malloc(4 * NA * NR);
#pragma omp parallel for
    for (int k = 0; k < NR; k++)
      for (int a = 0; a < NA; a++) {
        float th = a * 2 * PI / NA;
        float r = rad[k];
        float w = r * 2 * PI / NA * .35f;
        h[k * NA + a] = hh(r * cosf(th), r * sinf(th));
        if (r > 500) {
          float s = 0;
          for (int q = 0; q < 4; q++)
            s += hh((r + (q < 2 ? -w : w)) * cosf(th + (q & 1 ? -.35f : .35f) * 2 * PI / NA),
                    (r + (q < 2 ? -w : w)) * sinf(th + (q & 1 ? -.35f : .35f) * 2 * PI / NA));
          h[k * NA + a] = s * .25f;
        }
      }
    f = fopen("../build/meshh.f32", "wb");
    fwrite(h, 4, NA * NR, f);
    fclose(f);
  }
  // ---- irradiance maps
  uint8_t* im = malloc(TW * TH * 3);
#pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < TH; j++) {
    float v = (j + .5f) / TH * (NR - 1);
    int k = (int)v;
    if (k > NR - 2) k = NR - 2;
    float r = mix(rad[k], rad[k + 1], v - k);
    float dr = (rad[k + 1] - rad[k]) * (NR - 1) / TH;
    for (int i = 0; i < TW; i++) {
      float th = (i + .5f) / TW * 2 * PI;
      float x = r * cosf(th), y = r * sinf(th), z = hh(x, y);
      float e = fmaxf(.7f, fmaxf(dr, r * 2 * PI / TW) * .8f);
      float nx = hh(x - e, y) - hh(x + e, y), ny = hh(x, y - e) - hh(x, y + e), nz = 2 * e;
      float q = 1 / sqrtf(nx * nx + ny * ny + nz * nz);
      nx *= q;
      ny *= q;
      nz *= q;
      float nz0 = nz;
      // small bumps the 1.2 m grid cannot hold
      float mb = r < 700 ? 1 : .0f;
      if (mb > 0) {
        float s1 = .34f;
        float b0 = fbm(x * s1, y * s1, 4, 301), bx = fbm((x + .5f) * s1, y * s1, 4, 301), by = fbm(x * s1, (y + .5f) * s1, 4, 301);
        float am = ss(4.0f, 9.f, fabsf(r - R)) * .34f * (1 + 1.6f * ss(.80f, .6f, nz));
        nx -= (bx - b0) * 2 * am;
        ny -= (by - b0) * 2 * am;
        q = 1 / sqrtf(nx * nx + ny * ny + nz * nz);
        nx *= q;
        ny *= q;
        nz *= q;
      }
      float ndl = nx * sx + ny * sy + nz * sz;
      float sun = 0;
      if (ndl > 0) {
        int ns = r < 900 ? 3 : 1;
        for (int m = 0; m < ns; m++) {
          float ax = SAZ + (m - 1) * .006f * (ns > 1), ex = SEL + (m == 1 ? .004f : -.003f) * (ns > 1);
          sun += march(x, y, z + .18f + r * .0004f, cosf(ax) * cosf(ex), sinf(ax) * cosf(ex), sinf(ex), r < 520 && r > 60, r < 690);
        }
        sun = sun / ns * ndl;
      }
      // openness to the sky, tilted by the normal
      float ao = 0;
      for (int m = 0; m < 14; m++) {
        float a = (m + .5f) * 2 * PI / 14;
        float ca = cosf(a), sa = sinf(a);
        float hz = 0;
        for (int t = 1; t <= 7; t++) {
          float l = 1.6f * powf(1.95f, t - 1) * (1 + r * .0015f);
          float g = hh(x + ca * l, y + sa * l);
          float c = t > 1 ? canopy(x + ca * l, y + sa * l) : -1e4f;
          if (c > g) g = mix(g, c, .55f);
          float tn = (g - z - .15f) / l;
          if (tn > hz) hz = tn;
        }
        float sh = hz / sqrtf(1 + hz * hz);
        float tilt = (nx * ca + ny * sa);
        ao += (1 - sh) * (1 - .0f) * cl(nz + tilt * .6f, 0, 1.25f);
      }
      ao = cl(ao / 14, 0, 1);
      if (canopy(x, y) > z + 1.5f) ao *= .62f;
      float rock = ss(.78f, .58f, nz0 + .10f * fbm(x / 26, y / 26, 5, 401) + .05f * fbm(x / 6, y / 6, 3, 403) - .01f);
      rock = rock * (.75f + .25f * ss(.9f, .6f, nz));
      uint8_t* p = im + (j * TW + i) * 3;
      p[0] = (uint8_t)(255 * sqrtf(cl(sun, 0, 1)) + .5f);
      p[1] = (uint8_t)(255 * ao + .5f);
      p[2] = (uint8_t)(255 * rock + .5f);
    }
  }
  f = fopen("../build/ground.ppm", "wb");
  fprintf(f, "P6\n%d %d\n255\n", TW, TH);
  fwrite(im, 3, TW * TH, f);
  fclose(f);
  return 0;
}
