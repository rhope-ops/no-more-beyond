// Takes the noise out of a picture of trace.c.  quiet in.f32 W H out.f32 [rounds]   in: 20 numbers for each point (O_* there). out: colour 3, sky share 1
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
#define N 20
static int W, H; static float *A;
typedef struct { float *src, *dst; int step, kind; float sl; int j; pthread_mutex_t mu; } Job; static Job J;
static inline float lum(const float *p) { return p[0] * .3f + p[1] * .5f + p[2] * .2f; }
static void *run(void *_) {
  static const float K[3] = {.375f, .25f, .0625f}; for (;;) { pthread_mutex_lock(&J.mu); int y = J.j++; pthread_mutex_unlock(&J.mu); if (y >= H) return 0;
    for (int x = 0; x < W; x++) { size_t i = (size_t)y * W + x; const float *c = J.src + i * 4, *a = A + i * N; float s[3] = {0, 0, 0}, w = 0, L0 = lum(c), va = 0, va0 = c[3]; float hit = 1 - a[19];
      for (int j = -2; j <= 2; j++) for (int k = -2; k <= 2; k++) { int X = x + k * J.step, Y = y + j * J.step; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; size_t q = (size_t)Y * W + X; const float *d = J.src + q * 4, *b = A + q * N; float g = K[abs(j)] * K[abs(k)];
        if (J.kind < 2) { float n = a[9] * b[9] + a[10] * b[10] + a[11] * b[11]; g *= powf(fmaxf(n, 0), J.kind ? 60 : 28); float e = fabsf(a[12] - b[12]) / (a[12] * .006f * J.step + .01f); g *= expf(-e); g *= expf(-fabsf(hit - (1 - b[19])) * 8); }
        if (J.kind == 1) { float e = fabsf(a[6] + a[7] + a[8] - b[6] - b[7] - b[8]); g *= expf(-e * 6); }
        float l = lum(d); g *= expf(-(l - L0) * (l - L0) / (J.sl * J.sl * (va0 + 1e-7f) + 1e-9f + (J.kind == 2 ? .0004f * L0 * L0 : 0))); for (int m = 0; m < 3; m++) s[m] += d[m] * g; w += g; va += d[3] * g * g; }
      float *o = J.dst + i * 4; if (w > 1e-9f) { for (int m = 0; m < 3; m++) o[m] = s[m] / w; o[3] = va / (w * w); } else memcpy(o, c, 16); } } }
static void pass(float *a, float *b, int step, int kind, float sl) { J.src = a; J.dst = b; J.step = step; J.kind = kind; J.sl = sl; J.j = 0; pthread_mutex_init(&J.mu, 0); pthread_t t[4]; for (int i = 0; i < 4; i++) pthread_create(t + i, 0, run, 0); for (int i = 0; i < 4; i++) pthread_join(t[i], 0); }
static float *pick(int at, int spp, int kind, int rounds, float sl) { // a point that is much brighter than all beside it goes down first; then the spread of the points beside says how much noise is here
  size_t n = (size_t)W * H; float *a = malloc(n * 16), *b = malloc(n * 16); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { size_t i = (size_t)y * W + x; float m1 = 0, m2 = 0, big = 0, k = 0; for (int j = -1; j < 2; j++) for (int q = -1; q < 2; q++) { if (!j && !q) continue; int X = x + q, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; float l = lum(A + ((size_t)Y * W + X) * N + at); if (l > big) big = l; m1 += l; m2 += l * l; k++; } float *p = A + i * N + at, l = lum(p), f = l > big * 1.15f + 1e-6f ? (big * 1.15f + 1e-6f) / l : 1; for (int m = 0; m < 3; m++) a[i * 4 + m] = p[m] * f; m1 /= k; m2 /= k; a[i * 4 + 3] = fmaxf(m2 - m1 * m1, 0); }
  for (int r = 0; r < rounds; r++) { pass(a, b, 1 << r, kind, sl); float *t = a; a = b; b = t; } free(b); return a; }
int main(int c, char **v) { W = atoi(v[2]); H = atoi(v[3]); int rounds = c > 5 ? atoi(v[5]) : 5; size_t n = (size_t)W * H; A = malloc(n * N * 4); FILE *f = fopen(v[1], "rb"); if (!f || fread(A, 4, n * N, f) != n * N) return 3; fclose(f);
  for (size_t i = 0; i < n; i++) { float *p = A + i * N, l = sqrtf(p[9] * p[9] + p[10] * p[10] + p[11] * p[11]) + 1e-6f, h = fmaxf(1 - p[19], 1e-3f); for (int k = 0; k < 3; k++) p[9 + k] /= l; p[12] /= h; }
  float *d = pick(0, 0, 0, rounds, 2.2f), *s = pick(3, 0, 1, rounds - 1, 1.6f), *g = pick(16, 0, 2, rounds, 1.8f), *o = malloc(n * 16); for (size_t i = 0; i < n; i++) { float *p = A + i * N; for (int k = 0; k < 3; k++) o[i * 4 + k] = d[i * 4 + k] * p[6 + k] + s[i * 4 + k] + p[13 + k] + g[i * 4 + k]; o[i * 4 + 3] = p[19]; }
  f = fopen(v[4], "wb"); fwrite(o, 16, n, f); fclose(f); return 0; }
