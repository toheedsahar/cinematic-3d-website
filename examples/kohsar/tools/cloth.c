// Drapes table cloths and a bed cover over boxes with position based dynamics; writes small height-free grids for the page.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct {
  float x, y, z;
} V;
static float rnd(void) { return rand() / (float)RAND_MAX; }
static void run(const char* name, int nx, int nz, float w, float d, float bw, float bd, float top, float rnder, float floor_, int steps, float stiff,
                float sag, FILE* out, int last) {
  int n = (nx + 1) * (nz + 1);
  V *p = calloc(n, sizeof(V)), *q = calloc(n, sizeof(V)), *v = calloc(n, sizeof(V));
  float hx = w / nx, hz = d / nz;
#define ID(i, j) ((j) * (nx + 1) + (i))
  for (int j = 0; j <= nz; j++)
    for (int i = 0; i <= nx; i++) {
      V* a = &p[ID(i, j)];
      a->x = -w / 2 + i * hx;
      a->z = -d / 2 + j * hz;
      a->y = top + .012f + .0015f * rnd() + .004f * sinf(a->x * 31 + a->z * 7) * sinf(a->z * 29);
    }
  float dt = 1 / 60.f;
  for (int s = 0; s < steps; s++) {
    int sub = 4;
    for (int u = 0; u < sub; u++) {
      float h = dt / sub;
      for (int k = 0; k < n; k++) {
        v[k].y -= 9.8f * h;
        v[k].x *= .985f;
        v[k].y *= .985f;
        v[k].z *= .985f;
        q[k].x = p[k].x + v[k].x * h;
        q[k].y = p[k].y + v[k].y * h;
        q[k].z = p[k].z + v[k].z * h;
      }
      for (int it = 0; it < 14; it++) {
#define C(a, b, l, st)                                                                                                                          \
  {                                                                                                                                             \
    V *A = &q[a], *B = &q[b];                                                                                                                   \
    float dx = B->x - A->x, dy = B->y - A->y, dz = B->z - A->z, L = sqrtf(dx * dx + dy * dy + dz * dz) + 1e-9f, e = (L - (l)) / L * .5f * (st); \
    A->x += dx * e;                                                                                                                             \
    A->y += dy * e;                                                                                                                             \
    A->z += dz * e;                                                                                                                             \
    B->x -= dx * e;                                                                                                                             \
    B->y -= dy * e;                                                                                                                             \
    B->z -= dz * e;                                                                                                                             \
  }
        for (int j = 0; j <= nz; j++)
          for (int i = 0; i <= nx; i++) {
            if (i < nx) C(ID(i, j), ID(i + 1, j), hx, 1) if (j < nz) C(ID(i, j), ID(i, j + 1), hz, 1)
          }
        for (int j = 0; j < nz; j++)
          for (int i = 0; i < nx; i++) {
            float g = sqrtf(hx * hx + hz * hz);
            C(ID(i, j), ID(i + 1, j + 1), g, .35f) C(ID(i + 1, j), ID(i, j + 1), g, .35f)
          }
        for (int j = 0; j <= nz; j++)
          for (int i = 0; i <= nx; i++) {
            if (i + 2 <= nx) C(ID(i, j), ID(i + 2, j), 2 * hx, stiff) if (j + 2 <= nz) C(ID(i, j), ID(i, j + 2), 2 * hz, stiff)
          }
        // rounded box
        for (int k = 0; k < n; k++) {
          float X = fabsf(q[k].x) - (bw / 2 - rnder), Z = fabsf(q[k].z) - (bd / 2 - rnder), Y = q[k].y - (top - rnder);
          float ox = X > 0 ? X : 0, oz = Z > 0 ? Z : 0, oy = Y > 0 ? Y : 0;
          float l = sqrtf(ox * ox + oy * oy + oz * oz);
          if (X <= 0 && Z <= 0 && Y <= 0) {
            q[k].y = top;
            continue;
          }
          if (l < rnder) {
            if (l < 1e-6f) {
              q[k].y = top;
            } else {
              float m = rnder / l;
              if (ox > 0) q[k].x = copysignf(bw / 2 - rnder + ox * m, q[k].x);
              if (oz > 0) q[k].z = copysignf(bd / 2 - rnder + oz * m, q[k].z);
              if (oy > 0) q[k].y = top - rnder + oy * m;
            }
          }
          if (q[k].y < floor_ + .004f) q[k].y = floor_ + .004f;
        }
      }
      for (int k = 0; k < n; k++) {
        v[k].x = (q[k].x - p[k].x) / h;
        v[k].y = (q[k].y - p[k].y) / h;
        v[k].z = (q[k].z - p[k].z) / h;
        float on = (q[k].y > top - .003f) ? .80f : .997f;
        v[k].x *= on;
        v[k].z *= on;
        p[k] = q[k];
      }
    }
  }
  float mn = 9;
  for (int k = 0; k < n; k++)
    if (p[k].y < mn) mn = p[k].y;
  fprintf(stderr, "%s lowest %.3f\n", name, mn);
  fprintf(out, "\"%s\":{\"nx\":%d,\"nz\":%d,\"p\":[", name, nx, nz);
  for (int k = 0; k < n; k++)
    fprintf(out, "%s%d,%d,%d", k ? "," : "", (int)roundf(p[k].x * 2000), (int)roundf(p[k].y * 2000), (int)roundf(p[k].z * 2000));
  fprintf(out, "]}%s", last ? "" : ",");
}
int main(void) {
  FILE* f = fopen("../site/data/cloth.json", "w");
  fprintf(f, "{");
  srand(4);
  run("four", 40, 44, 1.22f, 1.38f, .78f, .92f, .735f, .012f, 0, 260, .10f, 0, f, 0);
  run("two", 38, 38, 1.10f, 1.10f, .68f, .68f, .735f, .012f, 0, 260, .10f, 0, f, 0);
  run("bed", 52, 52, 2.02f, 2.10f, 1.62f, 1.44f, .60f, .05f, .02f, 280, .22f, 0, f, 0);
  run("throw", 44, 26, 2.00f, .62f, 1.50f, .62f, .0f, .05f, -.55f, 220, .25f, 0, f, 1);
  fprintf(f, "}");
  fclose(f);
  return 0;
}
