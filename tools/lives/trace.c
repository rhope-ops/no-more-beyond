// Path tracer for the pictures of the new game (lives.py). Triangles, textures of people, small lights, thin fog and fire. Everything comes from files in one folder.
//   trace <folder> W H samples out.f32 [seed]
// cam.f32: eye 3, aim 3, up 3, vertical angle (degrees), lens radius, focus distance. tris.f32: 28 numbers each: 3 points, 3 normals, 3 uv, colour, material. mats.f32: 16 each, see T_*.
// lights.f32: 16 each: kind (0 ball, 1 cone, 2 far, 3 pane), place 3, colour 3, radius, way 3, cos inner, cos outer, (pane: half sizes at 12 and 13, and its side vector is made from up). fog.f32: density, albedo 3, g, floor, height, noise size, noise strength, ambient 3, reach (0: endless)
// fire.f32: 8 each: foot 3, radius, height, strength, seed, smoke. env.f32: colour of light from everywhere: below 3, above 3. out: 20 numbers for each point, see O_*
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
typedef struct { float x, y, z; } V;
typedef unsigned long long u64;
static inline V v(float x, float y, float z) { V a = {x, y, z}; return a; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mad(V a, V b, float k) { return v(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline V unit(V a) { return mul(a, 1 / sqrtf(dot(a, a) + 1e-20f)); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float smooth(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float top(V a) { return fmaxf(a.x, fmaxf(a.y, a.z)); }
static inline float lum(V a) { return a.x * .2126f + a.y * .7152f + a.z * .0722f; }
static inline float rnd(u64 *s) { *s ^= *s << 13; *s ^= *s >> 7; *s ^= *s << 17; return (float)((*s >> 40) & 0xffffff) / 16777216.f; }
static float hash3(int x, int y, int z) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static float noise(V p) { int i = floorf(p.x), j = floorf(p.y), k = floorf(p.z); float a = p.x - i, b = p.y - j, c = p.z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); float r = 0; for (int q = 0; q < 8; q++) r += hash3(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) * ((q & 1) ? a : 1 - a) * ((q >> 1 & 1) ? b : 1 - b) * ((q >> 2) ? c : 1 - c); return r; }
static float fbm(V p, int n) { float r = 0, a = .5f, w = 0; for (int i = 0; i < n; i++) { r += a * noise(p); w += a; a *= .5f; p = v(p.x * 2.03f + 11.3f, p.y * 2.03f + 5.7f, p.z * 2.03f + 3.1f); } return r / w; }

typedef struct { V p, a, b, n[3]; float u[6]; V c; int m; } Tri;
typedef struct { V lo, hi; int l, n; } Node;
enum { T_KIND, T_SCALE, T_ROUGH, T_METAL, T_R, T_G, T_B, T_ER, T_EG, T_EB, T_BUMP, T_WEAR, T_TEX, T_NRM, T_THROUGH, T_X, MATN };
static Tri *TR; static int NT; static Node *ND; static int *IX, NN; static V *CN; static float *MT; static int NM; static float *LT; static int NL; static float *FI; static int NF;
static float FOG[16], ENV[8]; static int HASFOG; static V EYE, FW, RT, UP; static float TF, LENS, FOCUS, PIXA; static int W, H, SPP; static float *OUT; static u64 SEED;
typedef struct { int w, h; unsigned char *d; } Tex; static Tex TX[24]; static int NX;
static void *rd(const char *d, const char *n, size_t *len) { char f[500]; snprintf(f, 500, "%s/%s", d, n); FILE *q = fopen(f, "rb"); *len = 0; if (!q) return 0; fseek(q, 0, 2); long l = ftell(q); rewind(q); void *p = malloc(l + 16); if (fread(p, 1, l, q) != (size_t)l) exit(3); fclose(q); *len = l; return p; }

// ---- rays
static int hit(V o, V d, float tmax, float *T, int *id, float *bu, float *bv, int any) {
  V inv = v(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); int st[96], sp = 0, r = 0; st[sp++] = 0;
#define SLAB(n, t0) float x0 = ((n)->lo.x - o.x) * inv.x, x1 = ((n)->hi.x - o.x) * inv.x, y0 = ((n)->lo.y - o.y) * inv.y, y1 = ((n)->hi.y - o.y) * inv.y, z0 = ((n)->lo.z - o.z) * inv.z, z1 = ((n)->hi.z - o.z) * inv.z; float lo = fmaxf(fmaxf(fminf(x0, x1), fminf(y0, y1)), fmaxf(fminf(z0, z1), 0)), hi = fminf(fminf(fmaxf(x0, x1), fmaxf(y0, y1)), fminf(fmaxf(z0, z1), tmax)); t0 = lo <= hi * 1.0000004f ? lo : 1e30f;
  while (sp) {
    Node *n = ND + st[--sp];
    if (n->n) { for (int i = n->l; i < n->l + n->n; i++) { Tri *t = TR + i; V h = cross(d, t->b); float q = dot(t->a, h); if (fabsf(q) < 1e-14f) continue; q = 1 / q; V s = sub(o, t->p); float u = q * dot(s, h); if (u < 0 || u > 1) continue; V w = cross(s, t->a); float vv = q * dot(d, w); if (vv < 0 || u + vv > 1) continue; float tt = q * dot(t->b, w); if (tt > 1e-5f && tt < tmax) { float *m = MT + t->m * MATN; if (any && (m[T_THROUGH] > 0)) continue; if (m[T_TEX] >= 0 && m[T_X] > 0) { Tex *x = TX + (int)m[T_TEX]; float U = t->u[0] * (1 - u - vv) + t->u[2] * u + t->u[4] * vv, Q = t->u[1] * (1 - u - vv) + t->u[3] * u + t->u[5] * vv; int X = clampf(U, 0, .9999f) * x->w, Y = clampf(Q, 0, .9999f) * x->h; if (x->d[(Y * x->w + X) * 4 + 3] < 110) continue; } if (any) return 1; tmax = tt; *T = tt; *id = i; *bu = u; *bv = vv; r = 1; } } }
    else { float a, b; { SLAB(ND + n->l, a) } { SLAB(ND + n->l + 1, b) } if (a < 1e29f && b < 1e29f) { if (a < b) { st[sp++] = n->l + 1; st[sp++] = n->l; } else { st[sp++] = n->l; st[sp++] = n->l + 1; } } else if (a < 1e29f) st[sp++] = n->l; else if (b < 1e29f) st[sp++] = n->l + 1; }
  } return r;
}
static int blocked(V o, V d, float t) { float T, u, w; int i; return hit(o, d, t, &T, &i, &u, &w, 1); }

// ---- surfaces
typedef struct { V n, g, c, e; float ro, me; } Surf;
static V sample(Tex *x, float u, float w) { u = clampf(u, 0, .9999f) * x->w - .5f; w = clampf(w, 0, .9999f) * x->h - .5f; int i = floorf(u), j = floorf(w); float a = u - i, b = w - j; V r = v(0, 0, 0); for (int q = 0; q < 4; q++) { int X = clampf(i + (q & 1), 0, x->w - 1), Y = clampf(j + (q >> 1), 0, x->h - 1); unsigned char *p = x->d + (Y * x->w + X) * 4; float k = ((q & 1) ? a : 1 - a) * ((q >> 1) ? b : 1 - b); r = add(r, mul(v(p[0], p[1], p[2]), k / 255.f)); } return r; }
static V bumped(V n, V p, float size, float k, int oct) { float e = size * .12f, c = fbm(mul(p, 1 / size), oct); V g = v(fbm(mul(v(p.x + e, p.y, p.z), 1 / size), oct) - c, fbm(mul(v(p.x, p.y + e, p.z), 1 / size), oct) - c, fbm(mul(v(p.x, p.y, p.z + e), 1 / size), oct) - c); g = mul(g, k / .12f); g = mad(g, n, -dot(g, n)); return unit(sub(n, g)); }
static void surface(Tri *t, float u, float w, V p, V d, float px, Surf *s) {
  float *m = MT + t->m * MATN; V gn = unit(cross(t->a, t->b)), n = unit(add(add(mul(t->n[0], 1 - u - w), mul(t->n[1], u)), mul(t->n[2], w))); if (dot(gn, d) > 0) gn = mul(gn, -1); if (dot(n, gn) < 0) n = mul(n, -1);
  s->g = gn; s->c = had(v(m[T_R], m[T_G], m[T_B]), t->c); s->e = v(m[T_ER], m[T_EG], m[T_EB]); s->ro = m[T_ROUGH]; s->me = m[T_METAL]; int k = m[T_KIND]; float z = m[T_SCALE], wear = m[T_WEAR], fine = clampf(1.6f - px * 9 / z, 0, 1);
  V a = v(fabsf(gn.x), fabsf(gn.y), fabsf(gn.z)); float U, Q; int ax; if (a.y >= a.x && a.y >= a.z) { U = p.x; Q = p.z; ax = 1; } else if (a.x >= a.z) { U = p.z; Q = p.y; ax = 0; } else { U = p.x; Q = p.y; ax = 2; }
  if (k == 1) { // painted metal: large stains, runs, scratches where it was touched
    float big = fbm(mul(p, .9f / z), 4), run = fbm(v(p.x * 7 / z, p.y * .7f / z, p.z * 7 / z), 3), dots = fbm(mul(p, 9 / z), 3); s->c = mul(s->c, .62f + .55f * big + .28f * (run - .5f)); float bare = smooth(.63f, .70f, dots * .55f + big * .45f + wear * .10f) * wear; s->c = add(mul(s->c, 1 - bare), mul(v(.17f, .16f, .15f), bare)); s->me = s->me * (1 - bare) + .8f * bare; s->ro = clampf(s->ro + .22f * (run - .5f) + .12f * (dots - .5f) - .1f * bare, .08f, 1); if (m[T_BUMP] > 0 && fine > 0) n = bumped(n, p, .09f * z, m[T_BUMP] * fine, 2);
  } else if (k == 2) { // plates of a hull: rows of plates of several tones, with dark joints
    float r = floorf(Q / (z * .62f)), o = hash3((int)r, ax, 5), c = floorf(U / z + o * 7), fu = U / z + o * 7 - c, fv = Q / (z * .62f) - r, h = hash3((int)c, (int)r, ax + 9), h2 = hash3((int)c, (int)r, ax + 31); float edge = fminf(fminf(fu, 1 - fu), fminf(fv, 1 - fv) * .62f); float j = (1 - smooth(.0f, .022f, edge)) * fine; float big = fbm(mul(p, .22f / z), 4), st = fbm(v(p.x * 2.2f / z, p.y * 2.2f / z, p.z * 2.2f / z), 3); s->c = mul(s->c, (.72f + .34f * h * h + .35f * (big - .5f) + .25f * (st - .5f)) * (1 - .72f * j)); s->ro = clampf(s->ro + .28f * (h2 - .5f) + .2f * (st - .5f), .12f, 1); if (h2 > .82f && fine > .2f) { float s1 = floorf(fu * 4), s2 = floorf(fv * 3); s->c = mul(s->c, .8f + .4f * hash3((int)(c * 4 + s1), (int)(r * 3 + s2), 3)); }
    if (m[T_BUMP] > 0 && fine > 0) { V tl = v((h - .5f) * .05f, (h2 - .5f) * .05f, (o - .5f) * .05f); n = unit(add(n, mul(tl, m[T_BUMP]))); }
  } else if (k == 3) { // rooms behind the windows of a ship: some are lit
    float h = hash3((int)floorf(p.x / z), (int)floorf(p.y / z), (int)floorf(p.z / z)); s->e = mul(s->e, h > wear ? .4f + 1.2f * hash3((int)floorf(p.x / z), 7, (int)floorf(p.z / z)) : .02f);
  } else if (k == 4) { // dust and stone
    float a1 = fbm(mul(p, 1 / z), 5), a2 = fbm(mul(p, 13 / z), 3); s->c = mul(s->c, .55f + .55f * a1 + .35f * a2); if (m[T_BUMP] > 0) { n = bumped(n, p, .30f * z, m[T_BUMP] * clampf(1.5f - px * 3 / z, 0, 1), 3); n = bumped(n, p, .035f * z, m[T_BUMP] * .8f * clampf(1.5f - px * 30 / z, 0, 1), 2); }
  } else if (k == 5) { // floor plates: worn in the middle of the way, so some of them mirror
    float r = floorf(p.z / z), c = floorf(p.x / z), fu = p.x / z - c, fv = p.z / z - r, h = hash3((int)c, (int)r, 2), e = fminf(fminf(fu, 1 - fu), fminf(fv, 1 - fv)); float st = fbm(mul(p, 2.7f / z), 4), sm = fbm(v(p.x * 9 / z, 0, p.z * 2 / z), 3); s->c = mul(s->c, (.65f + .3f * h + .5f * (st - .5f)) * (e < .008f ? .25f : 1)); s->ro = clampf(s->ro + .34f * (st - .5f) + .22f * (sm - .5f) + .1f * (h - .5f), .07f, 1); if (e > .008f) n = unit(add(n, v((h - .5f) * .012f + (sm - .5f) * .02f, 0, (st - .5f) * .02f)));
  } else if (k == 6) { // cloth, leather, a plain thing with a fine grain
    s->c = mul(s->c, .8f + .4f * fbm(mul(p, 6 / z), 3)); if (m[T_BUMP] > 0 && fine > 0) n = bumped(n, p, .05f * z, m[T_BUMP] * fine, 2);
  }
  if (m[T_TEX] >= 0) { float A = t->u[0] * (1 - u - w) + t->u[2] * u + t->u[4] * w, B = t->u[1] * (1 - u - w) + t->u[3] * u + t->u[5] * w; V q = sample(TX + (int)m[T_TEX], A, B); q = v(powf(q.x, 2.2f), powf(q.y, 2.2f), powf(q.z, 2.2f)); if (k == 7) { float l = q.x * .3f + q.y * .55f + q.z * .15f; q = v(l, l, l); } s->c = had(s->c, q);
    if (m[T_NRM] >= 0) { V b = unit(sub(mul(sample(TX + (int)m[T_NRM], A, B), 2), v(1, 1, 1))); /* world normals, made for this pose by lives.py */ if (dot(b, gn) < 0) b = mul(b, dot(b, d) > 0 ? -1 : 1); n = b; } }
  if (dot(n, d) > -.02f) n = unit(mad(n, d, -.02f - dot(n, d))); s->n = n;
}
// how much of the light from l goes to e (both unit, away from the surface). GGX and a plain diffuse part, times the cosine
static V shine(Surf *s, V e, V l) { float nl = dot(s->n, l), ne = fmaxf(dot(s->n, e), 1e-3f); if (nl <= 0 || dot(s->g, l) <= 0) return v(0, 0, 0); V h = unit(add(e, l)); float nh = fmaxf(dot(s->n, h), 0), eh = fmaxf(dot(e, h), 0), a = fmaxf(s->ro * s->ro, .004f), a2 = a * a, q = nh * nh * (a2 - 1) + 1, D = a2 / (3.14159f * q * q), k = a / 2, G = 1 / ((nl * (1 - k) + k) * (ne * (1 - k) + k)), f = powf(1 - eh, 5); V F0 = add(mul(v(.04f, .04f, .04f), 1 - s->me), mul(s->c, s->me)), F = add(F0, mul(sub(v(1, 1, 1), F0), f)); V df = mul(s->c, (1 - s->me) / 3.14159f); df = had(df, sub(v(1, 1, 1), F)); return mul(add(df, mul(F, D * G / 4)), nl); }

// ---- lights. Gives the light without shadow at p, its way and distance
static V cone(V d, float r, u64 *s) { V a = unit(cross(d, fabsf(d.y) > .9f ? v(1, 0, 0) : v(0, 1, 0))), b = cross(d, a); float t = 6.28318f * rnd(s), q = r * sqrtf(rnd(s)); return unit(add(add(d, mul(a, cosf(t) * q)), mul(b, sinf(t) * q))); }
static V ball(u64 *s) { float z = 2 * rnd(s) - 1, a = 6.28318f * rnd(s), r = sqrtf(1 - z * z); return v(r * cosf(a), r * sinf(a), z); }
static V lit(float *l, V p, u64 *s, V *way, float *far) {
  V c = v(l[4], l[5], l[6]); int k = l[0]; if (k == 2) { V d = v(l[8], l[9], l[10]); *way = s ? cone(mul(d, -1), l[7], s) : mul(d, -1); *far = 1e7f; return c; }
  V q = v(l[1], l[2], l[3]); float cs = 1; V d = v(l[8], l[9], l[10]);
  if (k == 3) { V a = unit(cross(fabsf(d.y) > .9f ? v(1, 0, 0) : v(0, 1, 0), d)), b = cross(d, a); if (s) q = add(q, add(mul(a, l[12] * (2 * rnd(s) - 1)), mul(b, l[13] * (2 * rnd(s) - 1)))); } else if (s) q = mad(q, ball(s), l[7]);
  V e = sub(q, p); float r2 = dot(e, e), r = sqrtf(r2); e = mul(e, 1 / (r + 1e-9f)); *way = e; *far = r; if (k == 1) cs = smooth(l[12], l[11], -dot(e, d)); if (k == 3) cs = fmaxf(0, -dot(e, d)) * 4 * l[12] * l[13]; return mul(c, cs / fmaxf(r2, l[7] * l[7] * .5f + 1e-4f));
}
static float density(V p) { float f = FOG[0]; if (FOG[6] > 0) f *= expf(-fmaxf(0, p.y - FOG[5]) / FOG[6]); if (FOG[8] > 0) f *= fmaxf(0, 1 + FOG[8] * 2.6f * (fbm(v(p.x / FOG[7], p.y / FOG[7] * 1.4f, p.z / FOG[7]), 4) - .5f)); return f; }
static float through(V a, V b, int n, u64 *s) { if (!HASFOG) return 1; V d = sub(b, a); float l = sqrtf(dot(d, d)), k = 0, j = s ? rnd(s) : .5f; if (FOG[12] > 0 && l > FOG[12]) { b = mad(a, d, FOG[12] / l); d = sub(b, a); l = FOG[12]; } if (l > 1e5f) return 1; if (FOG[8] <= 0 && FOG[6] <= 0) return expf(-FOG[0] * l); for (int i = 0; i < n; i++) k += density(mad(a, d, (i + j) / n)); return expf(-k * l / n); }
// one light of all, chosen by what it gives here
static __thread int NOSUN; static V direct(V p, Surf *s, V e, u64 *r, int tries) {
  float w[256], sum = 0; for (int i = 0; i < NL; i++) { if (NOSUN && LT[i * 16] == 2) { w[i] = 0; continue; } V l; float far; V c = lit(LT + i * 16, p, 0, &l, &far); float nl = dot(s->n, l), rad = LT[i * 16] == 3 ? fmaxf(LT[i * 16 + 12], LT[i * 16 + 13]) : LT[i * 16 + 7]; if (LT[i * 16] == 2) rad = .1f; else rad /= far + 1e-3f; w[i] = nl > -rad ? lum(c) * fmaxf(nl, .08f) : 0; sum += w[i]; } if (sum <= 1e-9f) return v(0, 0, 0);
  V L = v(0, 0, 0); for (int q = 0; q < tries; q++) { float z = rnd(r) * sum; int i = 0; for (; i < NL - 1 && (z -= w[i]) > 0; i++); if (w[i] <= 0) continue; V l; float far; V c = lit(LT + i * 16, p, r, &l, &far); V f = shine(s, e, l); if (top(f) <= 0 || top(c) <= 0) continue; float skip = LT[i * 16] == 2 ? 0 : LT[i * 16 + 15]; V o = mad(p, s->g, 2e-4f * (1 + far * 1e-3f)); if (blocked(o, l, far * .9995f - skip)) continue; float k = sum / w[i] / tries; if (HASFOG && LT[i * 16] != 2) k *= through(p, mad(p, l, far), 3, r); L = add(L, mul(had(c, f), k)); } return L;
}
// ---- fire and its smoke, along the first ray
static V flames(V o, V d, float tmax, u64 *s, float *pass) {
  V L = v(0, 0, 0); float T = 1; for (int i = 0; i < NF; i++) { float *f = FI + i * 8; float R = f[3] * 1.5f, dx = o.x - f[0], dz = o.z - f[2], a = d.x * d.x + d.z * d.z, b = dx * d.x + dz * d.z, c = dx * dx + dz * dz - R * R, q = b * b - a * c; if (q <= 0) continue; q = sqrtf(q); float t0 = fmaxf((-b - q) / a, 0), t1 = fminf((-b + q) / a, tmax); if (t1 <= t0) continue; int n = 28; float dt = (t1 - t0) / n, j = rnd(s);
    for (int k = 0; k < n; k++) { V p = mad(o, d, t0 + (k + j) * dt); float h = (p.y - f[1]) / f[4]; if (h < -.02f || h > 1.6f) continue; float bend = .55f * h * h * f[3]; float x = (p.x - f[0] - bend) / f[3], z = (p.z - f[2]) / f[3], r = sqrtf(x * x + z * z); V w = v(p.x / f[3] * 2.1f, p.y / f[3] * 1.25f - f[6] * 3.1f, p.z / f[3] * 2.1f + f[6]); V wp = add(w, mul(v(fbm(w, 3) - .5f, 0, fbm(add(w, v(7, 3, 1)), 3) - .5f), 1.7f)); float tur = fbm(mul(wp, 1.6f), 5); float body = tur * 1.55f - r * (.62f + .75f * h) - h * .62f + .12f; float fl = smooth(.0f, .20f, body) * smooth(-.02f, .05f, h);
      if (fl > 0) { float heat = clampf(body * 2.6f, 0, 1); V c = v(1.f, .20f + .42f * heat, .018f + .20f * heat * heat); float k2 = fl * (.25f + 2.6f * heat * heat) * f[5] * dt / f[3]; L = add(L, mul(c, k2 * T)); T *= expf(-fl * .55f * dt / f[3]); }
      float sm = f[7] * smooth(.30f, .75f, tur + .22f * h - r * .18f) * smooth(.15f, .7f, h) * smooth(1.6f, 1.0f, h); if (sm > 0) { float ab = sm * dt / f[3]; float under = expf(-h * 2.1f); L = add(L, mul(v(.62f, .20f, .055f), ab * T * under * f[5] * .16f)); T *= expf(-ab * 2.2f); } } }
  *pass = T; return L;
}
// ---- light that hangs in the fog along the first ray
static float phase(float c, float g) { float q = 1 + g * g - 2 * g * c; return (1 - g * g) / (12.566f * q * sqrtf(q)); }
static V haze(V o, V d, float tmax, u64 *s) {
  V L = v(0, 0, 0); if (!HASFOG) return L; V al = v(FOG[1], FOG[2], FOG[3]); if (tmax > 4e4f) tmax = 4e4f; if (FOG[12] > 0 && tmax > FOG[12]) tmax = FOG[12];
  // the even part, by steps
  { float D = 1 / FOG[0] * 3, lim = fminf(tmax, D * 1.6f); int n = 6; float dt = lim / n, T = 1; float j = rnd(s); for (int i = 0; i < n; i++) { V p = mad(o, d, (i + j) * dt); float k = density(p) * dt; L = add(L, mul(v(FOG[9], FOG[10], FOG[11]), k * T)); T *= expf(-k); } }
  for (int i = 0; i < NL; i++) { float *l = LT + i * 16; if (l[14] > 0) continue; int near = (int)l[0] != 2; float t, pdf; if (near) { V q = sub(v(l[1], l[2], l[3]), o); float m = dot(q, d), D = sqrtf(fmaxf(dot(q, q) - m * m, 1e-6f)); if (l[0] == 3) D = fmaxf(D, .3f * fmaxf(l[12], l[13])); float a = atanf(-m / D), b = atanf((tmax - m) / D), x = a + (b - a) * rnd(s); t = m + D * tanf(x); pdf = D / ((b - a) * (D * D + (t - m) * (t - m))); } else { float lim = fminf(tmax, 3 / FOG[0]); t = rnd(s) * lim; pdf = 1 / lim; }
    if (l[0] == 1) { /* a cone: only the part of the ray inside it counts */ V q = sub(o, v(l[1], l[2], l[3])), D = v(l[8], l[9], l[10]); float cc = l[12] * l[12], rd = dot(d, D), qd = dot(q, D), A = rd * rd - cc, B = rd * qd - cc * dot(q, d), C = qd * qd - cc * dot(q, q), di = B * B - A * C; if (A < -1e-5f) { if (di <= 0) continue; di = sqrtf(di); float t0 = (-B + di) / A, t1 = (-B - di) / A; if (t0 > t1) { float z = t0; t0 = t1; t1 = z; } if (qd + rd * .5f * (t0 + t1) < 0) continue; t0 = fmaxf(t0, 0); t1 = fminf(t1, tmax); if (t1 <= t0) continue; t = t0 + (t1 - t0) * rnd(s); pdf = 1 / (t1 - t0); } }
    if (t <= 0 || t >= tmax) continue; V p = mad(o, d, t); V w; float far; V c = lit(l, p, s, &w, &far); if (top(c) <= 1e-7f) continue; float de = density(p); if (de <= 0) continue; float skip = near ? l[15] : 0; if (blocked(p, w, far * .9995f - skip)) continue; float k = de * phase(dot(d, w), FOG[4]) / pdf * through(o, p, 3, s) * (near ? through(p, mad(p, w, far), 3, s) : 1); V q = mul(had(c, al), k); float mx = top(q); if (mx > 6) q = mul(q, 6 / mx); L = add(L, q); }
  return L;
}
static V sky(V d) { float t = .5f + .5f * d.y; return add(mul(v(ENV[0], ENV[1], ENV[2]), 1 - t), mul(v(ENV[3], ENV[4], ENV[5]), t)); }
enum { O_IR, O_SP = 3, O_AL = 6, O_N = 9, O_T = 12, O_E = 13, O_V = 16, O_A = 19, OUTN };
static void trace(V o, V d, u64 *s, float *O) {
  V th = v(1, 1, 1), eye = o; float t = 1e8f, u, w; int id = -1; int bounce = 0, thru = 0; float px0 = PIXA; V alb = v(1, 1, 1); int spec = 0; float pass = 1; V di = v(0, 0, 0), sp = v(0, 0, 0);
  for (;; bounce++) {
    t = 1e8f; id = -1; int h = hit(o, d, t, &t, &id, &u, &w, 0);
    if (!bounce && !thru) { V fl = v(0, 0, 0); if (NF) fl = flames(o, d, h ? t : 1e6f, s, &pass); V hz = haze(o, d, h ? t : 1e8f, s); float T = through(o, mad(o, d, h ? t : 1e5f), 5, s); O[O_V] += hz.x + fl.x; O[O_V + 1] += hz.y + fl.y; O[O_V + 2] += hz.z + fl.z; pass *= T; O[O_A] += pass * (h ? 0 : 1); if (!h) { O[O_T] += 0; return; } }
    if (!h) { V c = had(th, sky(d)); if (spec) sp = add(sp, c); else di = add(di, c); break; }
    Tri *tr = TR + id; float *m = MT + tr->m * MATN; V p = mad(o, d, t); float px = t * px0 + (bounce ? t * .02f : 0); Surf q; surface(tr, u, w, p, d, px, &q);
    if (m[T_THROUGH] > 0 && rnd(s) < m[T_THROUGH]) { o = mad(p, d, 1e-3f); bounce--; if (++thru > 12) break; if (bounce < 0) { /* still the first surface */ } continue; }
    if (!bounce) { alb = v(fmaxf(q.c.x, .015f), fmaxf(q.c.y, .015f), fmaxf(q.c.z, .015f)); O[O_AL] += alb.x; O[O_AL + 1] += alb.y; O[O_AL + 2] += alb.z; O[O_N] += q.n.x; O[O_N + 1] += q.n.y; O[O_N + 2] += q.n.z; V z = sub(p, eye); O[O_T] += sqrtf(dot(z, z)); O[O_E] += q.e.x * pass; O[O_E + 1] += q.e.y * pass; O[O_E + 2] += q.e.z * pass; }
    else if (top(q.e) > 0) { V c = had(th, q.e); float mx = top(c); if (mx > 4) c = mul(c, 4 / mx); if (spec) sp = add(sp, c); else di = add(di, mul(c, .35f)); /* most glowing things have a light of their own */ }
    V e = mul(d, -1); V L = had(th, direct(p, &q, e, s, bounce ? 1 : 2)); float lim = bounce ? 1.5f : 12, mx = top(L); if (mx > lim) L = mul(L, lim / mx);
    if (!bounce) { // the part of colour and the part that mirrors go apart, so that the noise can go out of each
      di = add(di, L); } else if (spec) sp = add(sp, L); else di = add(di, L);
    if (bounce >= 4) break;
    // the next way: a mirror way or a wide one
    V F0 = add(mul(v(.04f, .04f, .04f), 1 - q.me), mul(q.c, q.me)); float fr = powf(1 - fmaxf(dot(q.n, e), 0), 5); V F = add(F0, mul(sub(v(1, 1, 1), F0), fr * (1 - q.ro * .7f))); float ps = clampf(top(F) / (top(F) + top(q.c) * (1 - q.me) + 1e-4f), .08f, .92f); if (q.me > .95f) ps = 1;
    if (rnd(s) < ps) { float a = fmaxf(q.ro * q.ro, .002f), r1 = rnd(s), r2 = rnd(s), ct = sqrtf((1 - r1) / (1 + (a * a - 1) * r1)), st = sqrtf(1 - ct * ct); V x = unit(cross(fabsf(q.n.y) > .9f ? v(1, 0, 0) : v(0, 1, 0), q.n)), y = cross(q.n, x); V hv = unit(add(add(mul(x, st * cosf(6.28318f * r2)), mul(y, st * sinf(6.28318f * r2))), mul(q.n, ct))); d = unit(sub(mul(hv, 2 * dot(e, hv)), e)); if (dot(d, q.g) <= 0) break; th = mul(had(th, F), 1 / ps); if (!bounce) spec = 1; }
    else { d = unit(mad(ball(s), q.n, 1.0001f)); if (dot(d, q.g) <= 0) d = unit(mad(d, q.g, -2 * dot(d, q.g))); th = mul(had(th, q.c), (1 - q.me) / (1 - ps)); }
    if (bounce > 0) { float k = fminf(.95f, top(th) * 1.6f + .05f); if (rnd(s) > k) break; th = mul(th, 1 / k); }
    if (top(th) > 8) th = mul(th, 8 / top(th)); o = mad(p, q.g, 2e-4f * (1 + t * 1e-3f));
  }
  di = mul(di, pass); sp = mul(sp, pass); float a = top(di), b = top(sp); if (a > 20) di = mul(di, 20 / a); if (b > 12) sp = mul(sp, 12 / b);
  if (!(a < 1e9f) || !(b < 1e9f)) return; O[O_IR] += di.x / alb.x; O[O_IR + 1] += di.y / alb.y; O[O_IR + 2] += di.z / alb.z; O[O_SP] += sp.x; O[O_SP + 1] += sp.y; O[O_SP + 2] += sp.z;
}
// ---- the light that falls on points of surfaces, for places in the page (place.py): light / pi, without the straight light of the sun, which the page adds itself
static float *PT; static int NPT; static float WAY; static void *points(void *_); static int row; static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER;
static void *work(void *_) { for (;;) { pthread_mutex_lock(&mu); int j = row++; pthread_mutex_unlock(&mu); if (j >= H) return 0; u64 s = 88172645463325252ULL ^ ((u64)(j + 1) * 2654435761ULL) ^ (SEED * 0x9E3779B97F4A7C15ULL); for (int k = 0; k < 11; k++) rnd(&s); for (int i = 0; i < W; i++) { float *O = OUT + (size_t)(j * (size_t)W + i) * OUTN; for (int k = 0; k < SPP; k++) { float fx = rnd(&s) + rnd(&s) - 1, fy = rnd(&s) + rnd(&s) - 1; float x = (2 * (i + .5f + fx * .75f) / W - 1) * TF * W / H, y = (1 - 2 * (j + .5f + fy * .75f) / H) * TF; V d = add(FW, add(mul(RT, x), mul(UP, y))), o = EYE; if (LENS > 0) { V f = mad(EYE, d, FOCUS); float a = 6.28318f * rnd(&s), r = LENS * sqrtf(rnd(&s)); o = add(EYE, add(mul(RT, r * cosf(a)), mul(UP, r * sinf(a)))); d = sub(f, o); } trace(o, unit(d), &s, O); } for (int c = 0; c < OUTN; c++) O[c] /= SPP; } } }
static void *points(void *_) { for (;;) { pthread_mutex_lock(&mu); int j = row; row += 256; pthread_mutex_unlock(&mu); if (j >= NPT) return 0; u64 s = 88172645463325252ULL ^ ((u64)(j + 1) * 2654435761ULL); for (int k = 0; k < 11; k++) rnd(&s);
  for (int i = j; i < j + 256 && i < NPT; i++) { float open = 0, *q = PT + i * 6; V p = v(q[0], q[1], q[2]), n = v(q[3], q[4], q[5]), E = v(0, 0, 0), I = E; Surf f; f.n = f.g = n; f.c = v(1, 1, 1); f.e = E; f.ro = 1; f.me = 0; V o = mad(p, n, .012f);
    for (int k = 0; k < SPP; k++) { NOSUN = 1; E = add(E, direct(o, &f, n, &s, 1)); NOSUN = 0; if (WAY <= 0) continue; float O[OUTN]; memset(O, 0, sizeof O); V d = unit(mad(ball(&s), n, 1.0001f)); trace(o, d, &s, O); open += O[O_A] > .5f; V r = O[O_A] > .5f ? sky(d) : v(O[O_IR] * O[O_AL] + O[O_SP] + .35f * O[O_E], O[O_IR + 1] * O[O_AL + 1] + O[O_SP + 1] + .35f * O[O_E + 1], O[O_IR + 2] * O[O_AL + 2] + O[O_SP + 2] + .35f * O[O_E + 2]); float m = top(r); if (m > 6) r = mul(r, 6 / m); I = add(I, r); }
    E = mul(add(E, mul(I, WAY)), 1.f / SPP); float *w = OUT + i * 4; w[0] = E.x; w[1] = E.y; w[2] = E.z; w[3] = open / SPP; } } }
// ---- the tree
static V mn(V a, V b) { return v(fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)); } static V mx(V a, V b) { return v(fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)); } static float area(V l, V h) { V e = sub(h, l); return e.x * e.y + e.y * e.z + e.z * e.x; }
static V *BL, *BH;
static void build(int n, int a, int b) {
  V lo = v(1e30f, 1e30f, 1e30f), hi = mul(lo, -1), cl = lo, ch = hi; for (int i = a; i < b; i++) { int k = IX[i]; lo = mn(lo, BL[k]); hi = mx(hi, BH[k]); cl = mn(cl, CN[k]); ch = mx(ch, CN[k]); } ND[n].lo = lo; ND[n].hi = hi; ND[n].n = 0; if (b - a <= 3) { ND[n].l = a; ND[n].n = b - a; return; }
  float best = 1e38f; int bx = -1, bs = 0; for (int x = 0; x < 3; x++) { float l = ((float *)&cl)[x], w = ((float *)&ch)[x] - l; if (w < 1e-7f) continue; V L[16], Q[16]; int c[16] = {0}; for (int i = 0; i < 16; i++) { L[i] = v(1e30f, 1e30f, 1e30f); Q[i] = mul(L[i], -1); } for (int i = a; i < b; i++) { int q = IX[i], k = (((float *)&CN[q])[x] - l) / w * 15.99f; L[k] = mn(L[k], BL[q]); Q[k] = mx(Q[k], BH[q]); c[k]++; } V l1 = v(1e30f, 1e30f, 1e30f), h1 = mul(l1, -1); float A[16]; int N[16], n1 = 0; for (int i = 0; i < 15; i++) { if (c[i]) { l1 = mn(l1, L[i]); h1 = mx(h1, Q[i]); n1 += c[i]; } A[i] = n1 ? area(l1, h1) * n1 : 0; N[i] = n1; } l1 = v(1e30f, 1e30f, 1e30f); h1 = mul(l1, -1); int n2 = 0; for (int i = 15; i > 0; i--) { if (c[i]) { l1 = mn(l1, L[i]); h1 = mx(h1, Q[i]); n2 += c[i]; } if (!n2 || !N[i - 1]) continue; float k = A[i - 1] + area(l1, h1) * n2; if (k < best) { best = k; bx = x; bs = i; } } }
  int m = a; if (bx < 0) m = (a + b) / 2; else { float l = ((float *)&cl)[bx], w = ((float *)&ch)[bx] - l; for (int i = a; i < b; i++) { int k = (((float *)&CN[IX[i]])[bx] - l) / w * 15.99f; if (k < bs) { int t = IX[i]; IX[i] = IX[m]; IX[m++] = t; } } if (m == a || m == b) m = (a + b) / 2; } int c = NN; NN += 2; ND[n].l = c; build(c, a, m); build(c + 1, m, b);
}
int main(int c, char **a) {
  if (c < 6) return 2; char *D = a[1]; W = atoi(a[2]); H = atoi(a[3]); SPP = atoi(a[4]); SEED = c > 6 ? atoi(a[6]) : 0; size_t l; float *q = rd(D, "cam.f32", &l); if (!q) return 3; EYE = v(q[0], q[1], q[2]); FW = unit(sub(v(q[3], q[4], q[5]), EYE)); RT = unit(cross(FW, v(q[6], q[7], q[8]))); UP = cross(RT, FW); TF = tanf(q[9] * 3.14159f / 360); LENS = q[10]; FOCUS = q[11]; PIXA = 2 * TF / H;
  MT = rd(D, "mats.f32", &l); NM = l / 4 / MATN; LT = rd(D, "lights.f32", &l); NL = l / 64; if (NL > 256) return 4; FI = rd(D, "fire.f32", &l); NF = l / 32; q = rd(D, "fog.f32", &l); if (q) { memcpy(FOG, q, l < 64 ? l : 64); HASFOG = FOG[0] > 0; } q = rd(D, "env.f32", &l); if (q) memcpy(ENV, q, 24);
  for (NX = 0; NX < 24; NX++) { char f[40]; snprintf(f, 40, "tex%d.bin", NX); int *p = rd(D, f, &l); if (!p) break; TX[NX].w = p[0]; TX[NX].h = p[1]; TX[NX].d = (unsigned char *)(p + 2); }
  q = rd(D, "tris.f32", &l); NT = l / 112; Tri *t = malloc(sizeof(Tri) * (NT + 1)); CN = malloc(sizeof(V) * NT); BL = malloc(sizeof(V) * NT); BH = malloc(sizeof(V) * NT); IX = malloc(4 * NT); ND = malloc(sizeof(Node) * (2 * NT + 2)); for (int i = 0; i < NT; i++) { float *f = q + 28 * (size_t)i; V p[3]; memcpy(p, f, 36); t[i].p = p[0]; t[i].a = sub(p[1], p[0]); t[i].b = sub(p[2], p[0]); memcpy(t[i].n, f + 9, 36); memcpy(t[i].u, f + 18, 24); t[i].c = v(f[24], f[25], f[26]); t[i].m = f[27]; IX[i] = i; BL[i] = mn(p[0], mn(p[1], p[2])); BH[i] = mx(p[0], mx(p[1], p[2])); CN[i] = mul(add(BL[i], BH[i]), .5f); } free(q); NN = 1; build(0, 0, NT); TR = malloc(sizeof(Tri) * (NT + 1)); for (int i = 0; i < NT; i++) TR[i] = t[IX[i]]; free(t);
  if (c > 8) { q = rd(D, "points.f32", &l); PT = q; NPT = l / 24; WAY = atof(a[8]); OUT = calloc(NPT * 4 + 4, 4); pthread_t th[4]; for (int i = 0; i < 4; i++) pthread_create(th + i, 0, points, 0); for (int i = 0; i < 4; i++) pthread_join(th[i], 0); FILE *f = fopen(a[5], "wb"); fwrite(OUT, 4, NPT * 4, f); fclose(f); return 0; } // points mode: … seed points WAY, WAY 0: only the lamps
  OUT = calloc((size_t)W * H * OUTN, 4); pthread_t th[16]; int n = 4; for (int i = 0; i < n; i++) pthread_create(th + i, 0, work, 0); for (int i = 0; i < n; i++) pthread_join(th[i], 0); FILE *f = fopen(a[5], "wb"); fwrite(OUT, 4, (size_t)W * H * OUTN, f); fclose(f); printf("%d triangles, %d lights\n", NT, NL); return 0;
}
