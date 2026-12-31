// Noise on a ball, and clouds that the wind has carried. For globe.py: globe DIR W H; reads land.f32, writes big, fine, ridge, cloud (.f32, W x H, the whole world)
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static int W, H; static float *land, *big, *fine, *ridge, *cloud, *was; static const char *D; static int phase; static float *vx, *vy;
static float h3(int x, int y, int z) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static float n3(float x, float y, float z) { int i = floorf(x), j = floorf(y), k = floorf(z); float a = x - i, b = y - j, c = z - k, r = 0; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); c = c * c * c * (c * (c * 6 - 15) + 10); for (int q = 0; q < 8; q++) r += h3(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) * ((q & 1) ? a : 1 - a) * (((q >> 1) & 1) ? b : 1 - b) * ((q >> 2) ? c : 1 - c); return r; }
static V turn(V p) { V q = {.36f * p.x + .48f * p.y - .8f * p.z, -.8f * p.x + .6f * p.y, .48f * p.x + .64f * p.y + .6f * p.z}; return q; } // each finer layer lies another way, so no grid shows
static float fb(V p, float s, int n, float o) { float r = 0, a = .5f, w = 0; for (int i = 0; i < n; i++) { p = turn(p); r += a * n3(p.x * s + o, p.y * s + o * 1.7f, p.z * s - o); w += a; a *= .52f; s *= 2.07f; o += 5.3f; } return r / w; }
static float rg(V p, float s, int n, float o) { float r = 0, a = .5f, w = 0, k = 1; for (int i = 0; i < n; i++) { p = turn(p); float v = 1 - fabsf(2 * n3(p.x * s + o, p.y * s + o * 1.3f, p.z * s - o) - 1); v *= v * k; k = fminf(1, v * 1.8f); r += a * v; w += a; a *= .5f; s *= 2.1f; o += 3.1f; } return r / w; }
static V on(float i, float j) { float a = (i / W * 2 - 1) * 3.14159265f, b = (.5f - j / H) * 3.14159265f; V p = {cosf(b) * cosf(a), sinf(b), cosf(b) * sinf(a)}; return p; }
static float st(float a, float b, float x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
static float tap(float *a, float x, float y) { x -= floorf(x / W) * W; y = y < 0 ? 0 : y > H - 1.001f ? H - 1.001f : y; int i = x, j = y, i1 = (i + 1) % W; float u = x - i, w = y - j; if (i >= W) i = 0; return (a[j * W + i] * (1 - u) + a[j * W + i1] * u) * (1 - w) + (a[(j + 1) * W + i] * (1 - u) + a[(j + 1) * W + i1] * u) * w; }
// great whirls: place, size, strength; they turn the other way in the south
#define NS 46
static float S[NS][4];
static void storms(void) { unsigned q = 77; for (int i = 0; i < NS; i++) { float r[4]; for (int k = 0; k < 4; k++) { q = q * 1664525u + 1013904223u; r[k] = (q >> 8) / 16777216.f; } float la = i % 5 == 0 ? 12 + 9 * r[1] : 38 + 24 * r[1]; if (i & 1) la = -la; S[i][0] = r[0] * 360 - 180; S[i][1] = la; S[i][2] = (i % 5 == 0 ? 3.2f : 6.5f) * (.6f + .9f * r[2]); S[i][3] = (.55f + .6f * r[3]) * (la > 0 ? 1 : -1); } }
static void row(int j) {
  float la = 90 - (j + .5f) * 180 / H, c = cosf(la * .0174533f) + .02f;
  for (int i = 0; i < W; i++) { int o = j * W + i; V p = on(i + .5f, j + .5f);
    if (phase == 0) { big[o] = fb(p, 4.2f, 6, 3); fine[o] = st(.28f, .72f, fb(p, 30, 7, 9)); ridge[o] = rg(p, 13, 7, 21);
      // wind: bands that go east and west, soft eddies (the curl of a noise), and the whirls. In degrees
      float e = .02f, k1 = 3.1f, k2 = 9.5f; float dx = 0, dy = 0; for (int s = 0; s < 2; s++) { float k = s ? k2 : k1, a = s ? 1.7f : 6.f; V px = on(i + .5f + e * W / 6.28f, j + .5f), py = on(i + .5f, j + .5f - e * H / 3.14f); float f0 = fb(p, k, 3, 40 + s), fx = fb(px, k, 3, 40 + s), fy = fb(py, k, 3, 40 + s); dx += (fy - f0) / e * a; dy -= (fx - f0) / e * a / c * .7f; }
      dx += 9 * sinf(la * .0174533f * 5.2f) * cosf(la * .0174533f) + 4;
      float x = (i + .5f) / W * 360 - 180; for (int s = 0; s < NS; s++) { float ax = x - S[s][0]; ax -= floorf(ax / 360 + .5f) * 360; ax *= c; float ay = la - S[s][1], r = sqrtf(ax * ax + ay * ay) / S[s][2]; if (r > 3.2f) continue; float g = S[s][3] * 26 * r * expf(-r * r * .75f) / (.25f + r); float l = r * S[s][2] + 1e-3f; dx += -ay / l * g - ax / l * fabsf(g) * .16f; dy += ax / l * g - ay / l * fabsf(g) * .16f; }
      vx[o] = dx / c / 360 * W; vy[o] = -dy / 180 * H;
      // what the wind carries: wet belts at the equator and at 55 degrees, dry ones at 25
      float ab = fabsf(la), belt = .34f * expf(-powf((la - 5) / 8, 2)) + .30f * expf(-powf((ab - 54) / 15, 2)) - .20f * expf(-powf((ab - 24) / 9, 2)); was[o] = fb(p, 4.6f, 4, 60) + belt; }
    else if (phase == 1) { float x = i, y = j; for (int s = 0; s < 20; s++) { float a = tap(vx, x, y), b = tap(vy, x, y); x -= a * .026f; y -= b * .026f; } V q = on(x + .5f, y + .5f); float m = tap(was, x, y); cloud[o] = m + (fb(q, 15, 6, 80) - .5f) * .75f; }
    else { // three kinds: thick sheets with broken edges, thin veils along the wind, and fields of small heaps
      float m = cloud[o], f = fb(p, 60, 6, 100), g = fb(p, 160, 4, 170), r = m + (f - .5f) * .55f, thick = st(.57f, .90f, r) * (.44f + .42f * g + .34f * f), veil = st(.44f, .74f, m) * .30f * (.5f + f), heap = st(.50f, .66f, f * .6f + g * .4f + (m - .42f) * .5f) * st(.26f, .46f, m) * .62f;
      float v = 1 - (1 - fminf(thick, 1)) * (1 - veil) * (1 - heap); was[o] = v > 1 ? 1 : v; }
  } }
static int next; static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER; static void *work(void *_) { for (;;) { pthread_mutex_lock(&mu); int j = next++; pthread_mutex_unlock(&mu); if (j >= H) return 0; row(j); } }
static void out(const char *n, float *a) { char f[400]; snprintf(f, 400, "%s/%s.f32", D, n); FILE *q = fopen(f, "wb"); fwrite(a, 4, (size_t)W * H, q); fclose(q); }
int main(int c, char **a) {
  D = a[1]; W = atoi(a[2]); H = atoi(a[3]); size_t n = (size_t)W * H; float **all[] = {&land, &big, &fine, &ridge, &cloud, &was, &vx, &vy}; for (int i = 0; i < 8; i++) *all[i] = malloc(n * 4); char f[400]; snprintf(f, 400, "%s/land.f32", D); FILE *q = fopen(f, "rb"); if (!q || fread(land, 4, n, q) != n) return 2; fclose(q); storms();
  for (phase = 0; phase < 3; phase++) { next = 0; pthread_t t[4]; for (int i = 0; i < 4; i++) pthread_create(t + i, 0, work, 0); for (int i = 0; i < 4; i++) pthread_join(t[i], 0); }
  out("big", big); out("fine", fine); out("ridge", ridge); out("cloud", was); return 0;
}
