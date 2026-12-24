// Gathers light for the rooms: how much of every group of lamps reaches a point, after a few
// bounces from wall to wall. Compiled on demand and called by kit.py (never part of the game).
//
//   gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC bake.c -o bake.so -lm
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define MAXG 16
typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { v3 r = {x, y, z}; return r; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline v3 mul(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline v3 cross(v3 a, v3 b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline v3 norm(v3 a) { return mul(a, 1.0f / (sqrtf(dot(a, a)) + 1e-20f)); }

typedef struct { v3 a, e1, e2, n; float r, g, b; int flags; } Tri; // flags: 1 two sided (leaves, cloth), 2 light passes through
typedef struct { float lo[3]; int left; float hi[3]; int count; } Node;
static Tri *T; static Node *N; static int nT, nN;

// type: 0 ball, 1 rectangle (one sided), 2 sun (parallel, direct light is left out at the first point), 3 cone
typedef struct { float type, pos[3], size, dir[3], u[3], v[3], power, group, cone, soft; } Light;

typedef struct { float lo[3], hi[3], c[3]; int i; } Ref;
static int build(Ref *r, int n) {
  int id = nN++; Node *q = &N[id]; float clo[3] = {1e30f, 1e30f, 1e30f}, chi[3] = {-1e30f, -1e30f, -1e30f};
  for (int k = 0; k < 3; k++) q->lo[k] = 1e30f, q->hi[k] = -1e30f;
  for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) {
    q->lo[k] = fminf(q->lo[k], r[i].lo[k]); q->hi[k] = fmaxf(q->hi[k], r[i].hi[k]);
    clo[k] = fminf(clo[k], r[i].c[k]); chi[k] = fmaxf(chi[k], r[i].c[k]);
  }
  float best = 1e30f; int bk = -1; float bs = 0;
  if (n > 3) for (int k = 0; k < 3; k++) {
    if (chi[k] - clo[k] < 1e-7f) continue;
    enum { B = 16 }; int cnt[B] = {0}; float lo[B][3], hi[B][3];
    for (int b = 0; b < B; b++) for (int j = 0; j < 3; j++) lo[b][j] = 1e30f, hi[b][j] = -1e30f;
    float s = B * 0.9999f / (chi[k] - clo[k]);
    for (int i = 0; i < n; i++) { int b = (int)((r[i].c[k] - clo[k]) * s); cnt[b]++; for (int j = 0; j < 3; j++) lo[b][j] = fminf(lo[b][j], r[i].lo[j]), hi[b][j] = fmaxf(hi[b][j], r[i].hi[j]); }
    float ra[B]; int rc[B]; float l[3] = {1e30f, 1e30f, 1e30f}, h[3] = {-1e30f, -1e30f, -1e30f}; int c = 0;
    for (int b = B - 1; b > 0; b--) { c += cnt[b]; for (int j = 0; j < 3; j++) l[j] = fminf(l[j], lo[b][j]), h[j] = fmaxf(h[j], hi[b][j]); float x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2]; ra[b] = c ? x * y + y * z + z * x : 0; rc[b] = c; }
    for (int j = 0; j < 3; j++) l[j] = 1e30f, h[j] = -1e30f; c = 0;
    for (int b = 0; b < B - 1; b++) {
      c += cnt[b]; for (int j = 0; j < 3; j++) l[j] = fminf(l[j], lo[b][j]), h[j] = fmaxf(h[j], hi[b][j]);
      if (!c || !rc[b + 1]) continue;
      float x = h[0] - l[0], y = h[1] - l[1], z = h[2] - l[2], cost = (x * y + y * z + z * x) * c + ra[b + 1] * rc[b + 1];
      if (cost < best) best = cost, bk = k, bs = clo[k] + (b + 1) / s;
    }
  }
  if (bk < 0) { q->left = r[0].i; q->count = n; return id; } // caller keeps refs in order
  int i = 0, j = n - 1; float s = 16 * 0.9999f / (chi[bk] - clo[bk]); int cut = (int)((bs - clo[bk]) * s + 0.5f);
  while (i <= j) { if ((int)((r[i].c[bk] - clo[bk]) * s) < cut) i++; else { Ref t = r[i]; r[i] = r[j]; r[j--] = t; } }
  if (i == 0 || i == n) i = n / 2;
  int L = build(r, i); int R = build(r + i, n - i); q = &N[id];
  q->left = L; q->count = -R; return id;
}
static Ref *refs;
static inline int slab(const Node *q, v3 o, v3 inv, float tmax, float *tn) {
  float a = (q->lo[0] - o.x) * inv.x, b = (q->hi[0] - o.x) * inv.x, t0 = fminf(a, b), t1 = fmaxf(a, b);
  a = (q->lo[1] - o.y) * inv.y; b = (q->hi[1] - o.y) * inv.y; t0 = fmaxf(t0, fminf(a, b)); t1 = fminf(t1, fmaxf(a, b));
  a = (q->lo[2] - o.z) * inv.z; b = (q->hi[2] - o.z) * inv.z; t0 = fmaxf(t0, fminf(a, b)); t1 = fminf(t1, fmaxf(a, b));
  *tn = t0; return t1 >= fmaxf(t0, 0) && t0 < tmax;
}
static inline float tri(const Tri *t, v3 o, v3 d) {
  v3 p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) return -1; float f = 1 / det;
  v3 s = sub(o, t->a); float u = f * dot(s, p); if (u < 0 || u > 1) return -1;
  v3 q = cross(s, t->e1); float v = f * dot(d, q); if (v < 0 || u + v > 1) return -1;
  return f * dot(t->e2, q);
}
static int trace(v3 o, v3 d, float tmax, float *th, int any) {
  int st[64], sp = 0, hit = -1; v3 inv = V(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); float tn; st[sp++] = 0;
  while (sp) {
    const Node *q = &N[st[--sp]]; if (!slab(q, o, inv, tmax, &tn)) continue;
  down:
    if (q->count > 0) {
      for (int i = 0; i < q->count; i++) { const Tri *t = &T[q->left + i]; if (t->flags & 2) continue; float h = tri(t, o, d); if (h > 1e-5f && h < tmax) { tmax = h; hit = q->left + i; if (any) return hit; } }
      continue;
    }
    const Node *a = &N[q->left], *b = &N[-q->count]; float ta, tb; int ha = slab(a, o, inv, tmax, &ta), hb = slab(b, o, inv, tmax, &tb);
    if (ha && hb) { if (ta < tb) { st[sp++] = -q->count; q = a; } else { st[sp++] = q->left; q = b; } goto down; }
    if (ha) { q = a; goto down; } if (hb) { q = b; goto down; }
  }
  *th = tmax; return hit;
}

static inline float rnd(uint32_t *s) { uint32_t x = *s; x ^= x << 13; x ^= x >> 17; x ^= x << 5; *s = x; return (x >> 8) * (1.0f / 16777216.0f); }
static inline v3 hemi(v3 n, float a, float b) {
  float r = sqrtf(a), ph = 6.2831853f * b; v3 t = fabsf(n.x) > 0.6f ? V(0, 1, 0) : V(1, 0, 0), x = norm(cross(t, n)), y = cross(n, x);
  return norm(add(add(mul(x, r * cosf(ph)), mul(y, r * sinf(ph))), mul(n, sqrtf(fmaxf(0, 1 - a)))));
}

// Unshadowed light of lamp L at p; fills direction and distance to the chosen point on the lamp.
static float lamp(const Light *L, v3 p, v3 n, uint32_t *s, v3 *dir, float *dist) {
  int type = (int)L->type; v3 q = V(L->pos[0], L->pos[1], L->pos[2]), d;
  if (type == 2) {
    float a = rnd(s) * 6.2831853f, r = sqrtf(rnd(s)) * L->size; v3 w = V(L->dir[0], L->dir[1], L->dir[2]), t = norm(cross(fabsf(w.y) > .9f ? V(1, 0, 0) : V(0, 1, 0), w)), b = cross(w, t);
    d = norm(add(w, add(mul(t, r * cosf(a)), mul(b, r * sinf(a))))); *dir = d; *dist = 1e4f; float c = dot(n, d); return c > 0 ? c * L->power : 0;
  }
  if (type == 1) { float a = rnd(s) * 2 - 1, b = rnd(s) * 2 - 1; q = add(q, add(mul(V(L->u[0], L->u[1], L->u[2]), a), mul(V(L->v[0], L->v[1], L->v[2]), b))); }
  else if (L->size > 0) { v3 r; do r = V(rnd(s) * 2 - 1, rnd(s) * 2 - 1, rnd(s) * 2 - 1); while (dot(r, r) > 1); q = add(q, mul(r, L->size)); }
  d = sub(q, p); float d2 = dot(d, d), l = sqrtf(d2) + 1e-6f; d = mul(d, 1 / l); *dir = d; *dist = l; float c = dot(n, d); if (c <= 0) return 0;
  float e = L->power * c / (d2 + L->soft);
  if (type == 1) { float k = -dot(d, V(L->dir[0], L->dir[1], L->dir[2])); if (k <= 0) return 0; e *= k; }
  if (type == 3) { float k = -dot(d, V(L->dir[0], L->dir[1], L->dir[2])); k = (k - L->cone) / (1 - L->cone); if (k <= 0) return 0; if (k > 1) k = 1; e *= k * k * (3 - 2 * k); }
  return e;
}

static void gather(v3 p, v3 n, const Light *L, int nL, int picks, int first, const float *tint, float *grp, const float *gw, float *rgb, uint32_t *s) {
  float w[256], sum = 0; v3 dir; float dist;
  for (int i = 0; i < nL; i++) {
    float e = (first && (int)L[i].type == 2) ? 0 : lamp(&L[i], p, n, s, &dir, &dist);
    if ((int)L[i].type != 2 && (int)L[i].type != 1 && e <= 0) { v3 d = sub(V(L[i].pos[0], L[i].pos[1], L[i].pos[2]), p); if (dot(d, n) > -L[i].size && (int)L[i].type != 3) e = 0.05f * L[i].power / (dot(d, d) + L[i].soft + 0.01f); }
    if ((int)L[i].type == 1 && e <= 0) e = 1e-4f * L[i].power; // edge-on this time, perhaps not the next
    if (first && (int)L[i].type == 2) e = 0;
    w[i] = e; sum += e;
  }
  if (sum <= 0) return;
  for (int k = 0; k < picks; k++) {
    float x = rnd(s) * sum; int i = 0; while (i < nL - 1 && (x -= w[i]) > 0) i++;
    if (w[i] <= 0) continue;
    float e = lamp(&L[i], p, n, s, &dir, &dist), t; if (e <= 0) continue;
    if (trace(p, dir, dist - 0.004f, &t, 1) >= 0) continue;
    e *= sum / (w[i] * picks); if (e > 60) e = 60;
    int g = (int)L[i].group; float l = 0.3f * tint[0] + 0.59f * tint[1] + 0.11f * tint[2];
    grp[g] += e * l; for (int c = 0; c < 3; c++) rgb[c] += e * tint[c] * gw[g];
  }
}

static void plant(int nt, const float *verts, const float *cols, const int *flags) {
  nT = nt; T = malloc(sizeof(Tri) * nt); N = malloc(sizeof(Node) * (2 * nt + 2)); nN = 0; refs = malloc(sizeof(Ref) * nt); Tri *src = malloc(sizeof(Tri) * nt);
  for (int i = 0; i < nt; i++) {
    const float *q = verts + 9 * i; Tri *t = &src[i]; t->a = V(q[0], q[1], q[2]); t->e1 = sub(V(q[3], q[4], q[5]), t->a); t->e2 = sub(V(q[6], q[7], q[8]), t->a); t->n = norm(cross(t->e1, t->e2));
    if (cols) t->r = cols[3 * i], t->g = cols[3 * i + 1], t->b = cols[3 * i + 2];
    t->flags = flags[i];
    Ref *r = &refs[i]; r->i = i; for (int k = 0; k < 3; k++) { r->lo[k] = fminf(q[k], fminf(q[3 + k], q[6 + k])); r->hi[k] = fmaxf(q[k], fmaxf(q[3 + k], q[6 + k])); r->c[k] = 0.5f * (r->lo[k] + r->hi[k]); }
  }
  build(refs, nt);
  // Leaves were written with the original index of their first reference; map them to runs of refs.
  int *where = malloc(sizeof(int) * nt); for (int i = 0; i < nt; i++) { where[refs[i].i] = i; T[i] = src[refs[i].i]; }
  for (int i = 0; i < nN; i++) if (N[i].count > 0) N[i].left = where[N[i].left];
  free(where); free(src); free(refs);
}

// Does anything stand between o and o + d? A wall seen from behind is not drawn, so it hides nothing.
static int hidden(v3 o, v3 d) {
  int st[64], sp = 0; v3 inv = V(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); float tn; st[sp++] = 0;
  while (sp) {
    const Node *q = &N[st[--sp]]; if (!slab(q, o, inv, 1, &tn)) continue;
    if (q->count > 0) { for (int i = 0; i < q->count; i++) { const Tri *t = &T[q->left + i]; if ((t->flags & 2) || (!(t->flags & 1) && dot(t->n, d) <= 0)) continue; float h = tri(t, o, d); if (h > 0 && h < 1) return 1; } continue; }
    st[sp++] = q->left; st[sp++] = -q->count;
  }
  return 0;
}
/* Which triangles can anybody ever see? flags: 1 two sided, 2 hides nothing, 4 not asked about; cams: places a lens can be. */
int look(int nt, const float *verts, const int *flags, int nc, const float *cams, unsigned char *out) {
  plant(nt, verts, 0, flags); int gone = 0;
  #pragma omp parallel for schedule(dynamic, 64) reduction(+ : gone)
  for (int i = 0; i < nt; i++) {
    out[i] = 1; if (flags[i] & 4) continue;
    const float *q = verts + 9 * i; v3 a = V(q[0], q[1], q[2]), e1 = sub(V(q[3], q[4], q[5]), a), e2 = sub(V(q[6], q[7], q[8]), a), n = norm(cross(e1, e2)); uint32_t s = (uint32_t)(i + 1) * 2654435761u; if (!s) s = 1; for (int k = 0; k < 4; k++) rnd(&s);
    int first = (int)(rnd(&s) * nc), seen = 0;
    for (int k = 0; k < nc && !seen; k++) {
      const float *c = cams + 3 * ((first + (long long)k * 7919) % nc); float u = rnd(&s), v = rnd(&s); if (u + v > 1) u = 1 - u, v = 1 - v;
      v3 p = add(a, add(mul(e1, u), mul(e2, v))), d = sub(V(c[0], c[1], c[2]), p); float f = dot(n, d); if (f <= 0 && !(flags[i] & 1)) continue;
      seen = !hidden(add(p, mul(n, f > 0 ? 0.0015f : -0.0015f)), d);
    }
    if (!seen) out[i] = 0, gone++;
  }
  free(T); free(N); return gone;
}

/* verts: 9 floats per triangle, cols: 3 per triangle, flags per triangle; P, D: sample points and normals.
   out: groups + rgb + ao + inside per point. env: strength of light from rays that leave the set, into envGroup. */
int bake(int nt, const float *verts, const float *cols, const int *flags, int np, const float *P, const float *D, int nl, const Light *L, int ng, const float *gw, float env, int envGroup, int spp, int bounces, float aoDist, uint32_t seed, float *out) {
  plant(nt, verts, cols, flags);
  int W = ng + 5;
  #pragma omp parallel for schedule(dynamic, 256)
  for (int i = 0; i < np; i++) {
    uint32_t s = (uint32_t)(i + 1) * 2654435761u ^ seed; if (!s) s = 1; for (int k = 0; k < 4; k++) rnd(&s);
    v3 p = V(P[3 * i], P[3 * i + 1], P[3 * i + 2]), n = V(D[3 * i], D[3 * i + 1], D[3 * i + 2]); float *o = out + (size_t)i * W; for (int k = 0; k < W; k++) o[k] = 0;
    float ao = 0, in = 0, r1 = rnd(&s), r2 = rnd(&s);
    for (int j = 0; j < spp; j++) {
      float one[3] = {1, 1, 1}; gather(p, n, L, nl, 2, 1, one, o, gw, o + ng, &s);
      float a = r1 + (j + 1) * 0.7548776662f, b = r2 + (j + 1) * 0.5698402910f; a -= floorf(a); b -= floorf(b);
      v3 q = p, m = n, d = hemi(n, a, b); float tint[3] = {1, 1, 1};
      for (int k = 0; k < bounces; k++) {
        float t; int h = trace(q, d, 1e4f, &t, 0);
        if (h < 0) { if (envGroup >= 0) { float l = 0.3f * tint[0] + 0.59f * tint[1] + 0.11f * tint[2]; o[envGroup] += env * l; for (int c = 0; c < 3; c++) o[ng + c] += env * tint[c] * gw[envGroup]; } break; }
        const Tri *u = &T[h]; v3 un = u->n; float back = dot(un, d);
        if (k == 0) { float f = 1 - t / aoDist; if (f > 0) ao += f; if (back > 0 && !(u->flags & 1) && t < 0.6f) in += 1; }
        if (back > 0) un = mul(un, -1);
        tint[0] *= u->r; tint[1] *= u->g; tint[2] *= u->b; q = add(add(q, mul(d, t)), mul(un, 0.0015f)); m = un;
        gather(q, m, L, nl, 1, 0, tint, o, gw, o + ng, &s);
        d = hemi(m, rnd(&s), rnd(&s));
      }
    }
    for (int k = 0; k < ng + 3; k++) o[k] /= spp; o[ng + 3] = 1 - ao / spp; o[ng + 4] = in / spp;
  }
  free(T); free(N); return nN;
}
