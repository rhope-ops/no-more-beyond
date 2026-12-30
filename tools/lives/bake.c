// How much open sky each corner of a ship sees, for the models that turn on the new game page (models.py). Triangles in, one byte for each corner out.
//   bake in.f32 out.u8 rays        in.f32: 13 numbers for each corner, as export.mjs writes them (place 3, normal 3, colour 3, material 4)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
typedef struct { float x, y, z; } V;
static V sub(V a, V b) { return (V){a.x - b.x, a.y - b.y, a.z - b.z}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return (V){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static V mad(V a, V b, float k) { return (V){a.x + b.x * k, a.y + b.y * k, a.z + b.z * k}; }
typedef struct { V lo, hi; int l, n; } Node;
static float *F; static int NT, NN = 1, *IX; static Node *ND; static V *C;
static V corner(int t, int k) { float *p = F + (t * 3 + k) * 13; return (V){p[0], p[1], p[2]}; }
static int AX; static int by(const void *a, const void *b) { float x = ((float *)&C[*(int *)a])[AX], y = ((float *)&C[*(int *)b])[AX]; return (x > y) - (x < y); }
static void grow(int at, int l, int n) {
  V lo = {1e9, 1e9, 1e9}, hi = {-1e9, -1e9, -1e9};
  for (int i = l; i < l + n; i++) for (int k = 0; k < 3; k++) { V p = corner(IX[i], k); lo.x = fminf(lo.x, p.x); lo.y = fminf(lo.y, p.y); lo.z = fminf(lo.z, p.z); hi.x = fmaxf(hi.x, p.x); hi.y = fmaxf(hi.y, p.y); hi.z = fmaxf(hi.z, p.z); }
  ND[at] = (Node){lo, hi, l, n}; if (n <= 4) return; V s = sub(hi, lo); AX = s.x > s.y && s.x > s.z ? 0 : s.y > s.z ? 1 : 2; qsort(IX + l, n, sizeof(int), by); int a = NN; NN += 2; ND[at].l = a; ND[at].n = 0; grow(a, l, n / 2); grow(a + 1, l + n / 2, n - n / 2);
}
static float nearest(V o, V d, float far) {
  int st[64], sp = 0; st[sp++] = 0; float best = far; V q = {1 / (d.x + 1e-12f), 1 / (d.y + 1e-12f), 1 / (d.z + 1e-12f)};
  while (sp) {
    Node *n = ND + st[--sp]; float a = (n->lo.x - o.x) * q.x, b = (n->hi.x - o.x) * q.x, c = (n->lo.y - o.y) * q.y, e = (n->hi.y - o.y) * q.y, f = (n->lo.z - o.z) * q.z, g = (n->hi.z - o.z) * q.z;
    float in = fmaxf(fmaxf(fminf(a, b), fminf(c, e)), fmaxf(fminf(f, g), 0)), out = fminf(fminf(fmaxf(a, b), fmaxf(c, e)), fminf(fmaxf(f, g), best)); if (in > out) continue; if (!n->n) { st[sp++] = n->l; st[sp++] = n->l + 1; continue; }
    for (int i = n->l; i < n->l + n->n; i++) { V p = corner(IX[i], 0), u = sub(corner(IX[i], 1), p), w = sub(corner(IX[i], 2), p), h = cross(d, w); float k = dot(u, h); if (fabsf(k) < 1e-12f) continue; k = 1 / k; V s = sub(o, p); float x = k * dot(s, h); if (x < 0 || x > 1) continue; V z = cross(s, u); float y = k * dot(d, z); if (y < 0 || x + y > 1) continue; float t = k * dot(w, z); if (t > 1e-3f && t < best) best = t; }
  } return best;
}
int main(int n, char **a) {
  FILE *f = fopen(a[1], "rb"); fseek(f, 0, 2); long l = ftell(f); rewind(f); F = malloc(l); if (fread(F, 1, l, f) != l) return 1; fclose(f); NT = l / 156; int rays = atoi(a[3]);
  IX = malloc(NT * sizeof(int)); C = malloc(NT * sizeof(V)); ND = malloc(NT * 2 * sizeof(Node)); float x0 = 1e9, x1 = -1e9; for (int i = 0; i < NT; i++) { IX[i] = i; V p = corner(i, 0), q = corner(i, 1), r = corner(i, 2); C[i] = (V){(p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3, (p.z + q.z + r.z) / 3}; x0 = fminf(x0, p.x); x1 = fmaxf(x1, p.x); }
  grow(0, 0, NT); float far = (x1 - x0) * .22f; unsigned char *o = malloc(NT * 3); unsigned s = 7;
  for (int i = 0; i < NT * 3; i++) {
    float *q = F + i * 13; int t = i / 3; V p = {q[0], q[1], q[2]}, N = {q[3], q[4], q[5]}, m = C[t], up = fabsf(N.y) < .9f ? (V){0, 1, 0} : (V){1, 0, 0}, U = cross(up, N); float k = 1 / sqrtf(dot(U, U) + 1e-20f); U = (V){U.x * k, U.y * k, U.z * k}; V W = cross(N, U); p = mad(mad(p, sub(m, p), .06f), N, .05f); float sum = 0;
    for (int j = 0; j < rays; j++) { s = s * 1664525u + 1013904223u; float r = sqrtf((j + .5f) / rays), w = j * 2.399963f + (s >> 16) * 1e-5f; V d = mad(mad((V){N.x * sqrtf(1 - r * r), N.y * sqrtf(1 - r * r), N.z * sqrtf(1 - r * r)}, U, r * cosf(w)), W, r * sinf(w)); sum += nearest(p, d, far) / far; }
    o[i] = 255 * sum / rays;
  }
  f = fopen(a[2], "wb"); fwrite(o, 1, NT * 3, f); fclose(f); return 0;
}
