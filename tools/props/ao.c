// Baked shade for props: how much of the sky each vertex can see. Compiled on demand by build.py.
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float lo[3], hi[3]; int a, b, n; } Node; // a: left child or first triangle, n: triangles (0 = inner)
static Node *N; static int nn; static int *T; static const float *V; static const int *F; static float *C; static int *I;
static int cmpAxis; static int cmp(const void *x, const void *y){ float a = C[*(int*)x * 3 + cmpAxis], b = C[*(int*)y * 3 + cmpAxis]; return (a > b) - (a < b); }
static int build(int from, int to){
  int me = nn++; Node *q = &N[me]; for (int k = 0; k < 3; k++) { q->lo[k] = 1e30f; q->hi[k] = -1e30f; }
  float cl[3] = {1e30f,1e30f,1e30f}, ch[3] = {-1e30f,-1e30f,-1e30f};
  for (int i = from; i < to; i++) { int t = I[i]; for (int c = 0; c < 3; c++) { const float *p = V + F[t * 3 + c] * 3; for (int k = 0; k < 3; k++) { if (p[k] < q->lo[k]) q->lo[k] = p[k]; if (p[k] > q->hi[k]) q->hi[k] = p[k]; } }
    for (int k = 0; k < 3; k++) { float v = C[t * 3 + k]; if (v < cl[k]) cl[k] = v; if (v > ch[k]) ch[k] = v; } }
  if (to - from <= 4) { q->a = from; q->n = to - from; return me; }
  int ax = 0; for (int k = 1; k < 3; k++) if (ch[k] - cl[k] > ch[ax] - cl[ax]) ax = k;
  float mid = (cl[ax] + ch[ax]) * .5f; int i = from, j = to - 1;
  while (i <= j) { if (C[I[i] * 3 + ax] < mid) i++; else { int s = I[i]; I[i] = I[j]; I[j] = s; j--; } }
  if (i - from < (to - from) / 12 || to - i < (to - from) / 12) { cmpAxis = ax; qsort(I + from, to - from, sizeof(int), cmp); i = (from + to) / 2; }
  int a = build(from, i), b = build(i, to); N[me].a = a; N[me].b = b; N[me].n = 0; return me;
}
static float hit(const float *o, const float *d, float tmax){
  float inv[3]; for (int k = 0; k < 3; k++) inv[k] = 1.f / (fabsf(d[k]) < 1e-9f ? 1e-9f : d[k]);
  int st[64], sp = 0; st[sp++] = 0; float best = tmax;
  while (sp) { Node *q = &N[st[--sp]]; float t0 = 0, t1 = best;
    for (int k = 0; k < 3; k++) { float a = (q->lo[k] - o[k]) * inv[k], b = (q->hi[k] - o[k]) * inv[k]; if (a > b) { float s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (t0 > t1) continue;
    if (!q->n) { if (sp < 62) { st[sp++] = q->a; st[sp++] = q->b; } continue; }
    for (int i = q->a; i < q->a + q->n; i++) { const int *f = F + I[i] * 3; const float *a = V + f[0] * 3, *b = V + f[1] * 3, *c = V + f[2] * 3;
      float e1[3], e2[3], p[3], s[3], r[3]; for (int k = 0; k < 3; k++) { e1[k] = b[k] - a[k]; e2[k] = c[k] - a[k]; s[k] = o[k] - a[k]; }
      p[0] = d[1]*e2[2]-d[2]*e2[1]; p[1] = d[2]*e2[0]-d[0]*e2[2]; p[2] = d[0]*e2[1]-d[1]*e2[0];
      float det = e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2]; if (fabsf(det) < 1e-12f) continue; float id = 1.f / det;
      float u = (s[0]*p[0]+s[1]*p[1]+s[2]*p[2]) * id; if (u < 0 || u > 1) continue;
      r[0] = s[1]*e1[2]-s[2]*e1[1]; r[1] = s[2]*e1[0]-s[0]*e1[2]; r[2] = s[0]*e1[1]-s[1]*e1[0];
      float v = (d[0]*r[0]+d[1]*r[1]+d[2]*r[2]) * id; if (v < 0 || u + v > 1) continue;
      float t = (e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2]) * id; if (t > 1e-5f && t < best) best = t; } }
  return best;
}
// out: near and far occlusion (0 open .. 1 shut) for every point
void ao(const float *v, int nv, const int *f, int nf, const float *p, const float *n, int np, int samples, float dn, float df, float *out){
  V = v; F = f; N = malloc(sizeof(Node) * (2 * nf + 2)); I = malloc(sizeof(int) * nf); C = malloc(sizeof(float) * 3 * nf); nn = 0;
  for (int t = 0; t < nf; t++) { I[t] = t; for (int k = 0; k < 3; k++) C[t*3+k] = (v[f[t*3]*3+k] + v[f[t*3+1]*3+k] + v[f[t*3+2]*3+k]) / 3; }
  build(0, nf);
  for (int i = 0; i < np; i++) {
    const float *m = n + i * 3; float up[3] = {0, 1, 0}; if (fabsf(m[1]) > .9f) { up[0] = 1; up[1] = 0; }
    float a[3] = {up[1]*m[2]-up[2]*m[1], up[2]*m[0]-up[0]*m[2], up[0]*m[1]-up[1]*m[0]}; float l = 1.f / sqrtf(a[0]*a[0]+a[1]*a[1]+a[2]*a[2] + 1e-20f); for (int k = 0; k < 3; k++) a[k] *= l;
    float b[3] = {m[1]*a[2]-m[2]*a[1], m[2]*a[0]-m[0]*a[2], m[0]*a[1]-m[1]*a[0]}; float o[3]; for (int k = 0; k < 3; k++) o[k] = p[i*3+k] + m[k] * .004f;
    double on = 0, of = 0;
    for (int s = 0; s < samples; s++) { float u = (s + .5f) / samples, r = sqrtf(u), h = sqrtf(1 - u), w = s * 2.3999632f; float x = r * cosf(w), y = r * sinf(w), d[3]; for (int k = 0; k < 3; k++) d[k] = a[k] * x + b[k] * y + m[k] * h;
      float t = hit(o, d, df); if (t < dn) on += 1 - t / dn; if (t < df) { float q = 1 - t / df; of += q * (d[1] > -.05f ? 1.f : .75f); } }
    out[i*2] = on / samples; out[i*2+1] = of / samples;
  }
  free(N); free(I); free(C);
}
