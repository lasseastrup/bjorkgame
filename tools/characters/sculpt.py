"""Sculpting with signed distance fields.

A Model has joints (a skeleton) and parts. A part is a soft union of simple shapes; each
shape belongs to a joint, which gives smooth skin weights for free. Parts are meshed,
simplified, snapped back to the exact surface, shaded with occlusion from all parts
together, and written to one compact file that src/actors/rig.js reads.

Units are metres, y is up, characters face +z, feet at y = 0.
"""
import json, struct, zlib, sys
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

V = lambda *a: np.array(a, np.float32)

def hexc(h):
    h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)

def rot(rx=0, ry=0, rz=0):
    """Rotation matrix from degrees (applied x, then y, then z)."""
    x, y, z = np.radians([rx, ry, rz]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (Z @ Y @ X).astype(np.float32)

# --- Shapes. Each returns f(points) -> distance and a bounding box (lo, hi). ---------------
class Shape:
    def __init__(s, f, lo, hi): s.f, s.lo, s.hi = f, np.array(lo, np.float32), np.array(hi, np.float32)
    def __call__(s, p): return s.f(p)
    def turned(s, R, about):
        """The same shape rotated by matrix R around a point."""
        c = np.array(about, np.float32); f = s.f
        cs = np.array([[x, y, z] for x in (s.lo[0], s.hi[0]) for y in (s.lo[1], s.hi[1]) for z in (s.lo[2], s.hi[2])]) - c
        w = cs @ R.T + c
        return Shape(lambda p: f((p - c) @ R + c), w.min(0), w.max(0))
    def grow(s, r): f = s.f; return Shape(lambda p: f(p) - r, s.lo - r, s.hi + r)
    def shell(s, t): f = s.f; return Shape(lambda p: np.abs(f(p)) - t, s.lo - t, s.hi + t)
    def cut(s, other, k=0.0):
        f, g = s.f, other.f; return Shape(lambda p: -smin(-f(p), g(p), k), s.lo, s.hi)
    def within(s, other, k=0.0):
        f, g = s.f, other.f; return Shape(lambda p: -smin(-f(p), -g(p), k), np.maximum(s.lo, other.lo), np.minimum(s.hi, other.hi))
    def join(s, other, k=0.0):
        f, g = s.f, other.f; return Shape(lambda p: smin(f(p), g(p), k), np.minimum(s.lo, other.lo), np.maximum(s.hi, other.hi))
    def bump(s, fn, amount):
        """Push the surface out by fn(p) * amount."""
        f = s.f; a = abs(amount); return Shape(lambda p: f(p) - fn(p) * amount, s.lo - a, s.hi + a)
    def mirrored(s): f = s.f; m = V(-1, 1, 1); return Shape(lambda p: f(p * m), V(-s.hi[0], s.lo[1], s.lo[2]), V(-s.lo[0], s.hi[1], s.hi[2]))

def smin(a, b, k):
    if k <= 1e-6: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6

def ball(c, r):
    c = np.array(c, np.float32)
    if np.isscalar(r): return Shape(lambda p: np.linalg.norm(p - c, axis=-1) - r, c - r, c + r)
    r = np.array(r, np.float32)
    def f(p):
        q = (p - c) / r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / r, axis=-1)
        return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
    return Shape(f, c - r, c + r)

def limb(a, b, ra, rb=None):
    """Capsule whose radius goes from ra to rb."""
    a, b = np.array(a, np.float32), np.array(b, np.float32); rb = ra if rb is None else rb; d = b - a; L2 = max(float(d @ d), 1e-9)
    def f(p):
        t = np.clip(((p - a) @ d) / L2, 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    m = max(ra, rb); return Shape(f, np.minimum(a, b) - m, np.maximum(a, b) + m)

def tube(pts, radii):
    """Smooth curve through points with varying radius."""
    pts = np.array(pts, np.float32); radii = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, len(np.atleast_1d(radii))), np.atleast_1d(radii)).astype(np.float32)
    P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out, rr = [], []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, 7)[: 6 if i < len(P) - 3 else 7]:
            out.append(.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3))
            rr.append(radii[i - 1] * (1 - t) + radii[i] * t)
    out = np.array(out, np.float32); segs = [limb(out[i], out[i + 1], rr[i], rr[i + 1]) for i in range(len(out) - 1)]
    def f(p):
        d = segs[0](p)
        for s in segs[1:]: d = np.minimum(d, s(p))
        return d
    m = max(rr); return Shape(f, out.min(0) - m, out.max(0) + m)

def box(c, half, r=0.0):
    c = np.array(c, np.float32); h = np.array(half, np.float32) - r
    def f(p):
        q = np.abs(p - c) - h; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return Shape(f, c - half, c + half)

def cone(y0, y1, r0, r1, c=(0, 0), round=0.0, squash=1.0):
    """Upright cylinder or cone frustum, optionally oval (squash scales z)."""
    y0, y1, r0, r1 = y0 + round, y1 - round, r0 - round, r1 - round; H = (y1 - y0) / 2; ym = (y0 + y1) / 2
    def f(p):
        q = np.hypot(p[..., 0] - c[0], (p[..., 2] - c[1]) / squash); y = p[..., 1] - ym
        k1 = np.array([r1, H]); k2 = np.array([r1 - r0, 2 * H])
        cax = q - np.minimum(q, np.where(y < 0, r0, r1)); cay = np.abs(y) - H
        t = np.clip(((k1[0] - q) * k2[0] + (k1[1] - y) * k2[1]) / (k2 @ k2), 0, 1)
        cbx = q - k1[0] + k2[0] * t; cby = y - k1[1] + k2[1] * t
        s = np.where((cbx < 0) & (cay < 0), -1.0, 1.0)
        return (s * np.sqrt(np.minimum(cax ** 2 + cay ** 2, cbx ** 2 + cby ** 2))) - round
    m = max(r0, r1) + round; return Shape(f, (c[0] - m, y0 - round, c[1] - m * squash), (c[0] + m, y1 + round, c[1] + m * squash))

def ring(c, R, r, axis="y", squash=1.0):
    """Torus around an axis."""
    c = np.array(c, np.float32); o = {"x": (1, 2, 0), "y": (0, 2, 1), "z": (0, 1, 2)}[axis]
    def f(p):
        q = p - c; return np.hypot(np.hypot(q[..., o[0]], q[..., o[1]]) - R, q[..., o[2]] / squash) - r
    e = np.zeros(3, np.float32); e[o[0]] = e[o[1]] = R + r; e[o[2]] = r * max(1, squash); return Shape(f, c - e, c + e)

def lathe(prof, c=(0, 0), squash=1.0):
    """Solid of revolution through (y, radius) points, smoothly interpolated."""
    from scipy.interpolate import PchipInterpolator
    y, r = np.array(prof, np.float32).T; F = PchipInterpolator(y, r); ys = np.linspace(y[0], y[-1], 160); rs = F(ys); sl = np.abs(np.gradient(rs, ys)); 
    def f(p):
        q = np.hypot(p[..., 0] - c[0], (p[..., 2] - c[1]) / squash); py = p[..., 1]; yy = np.clip(py, y[0], y[-1])
        k = 1 / np.sqrt(1 + np.interp(yy, ys, sl) ** 2)
        side = (q - np.interp(yy, ys, rs)) * k; cap = np.maximum(y[0] - py, py - y[-1])
        return np.where((side < 0) | (cap < 0), np.maximum(side, cap), np.hypot(side, cap))
    m = float(r.max()); return Shape(f, (c[0] - m, y[0], c[1] - m * squash), (c[0] + m, y[-1], c[1] + m * squash))

class Slide:
    """Weights that glide from joint to joint along an axis: Slide(("hips", .3), ("chest", .6))."""
    def __init__(s, *stops, axis=1): s.stops, s.axis = sorted(stops, key=lambda q: q[1]), axis
    def weights(s, v):
        t = v[:, s.axis]; at = np.array([q[1] for q in s.stops]); out = {}
        for i, (n, _) in enumerate(s.stops): e = np.zeros(len(at)); e[i] = 1; out[n] = np.interp(t, at, e)
        return out

def plane(n, d):
    n = np.array(n, np.float32); n /= np.linalg.norm(n); return Shape(lambda p: p @ n - d, (-9e3,) * 3, (9e3,) * 3)

_rng = np.random.default_rng(3); _lat = _rng.random((32, 32, 32)).astype(np.float32) * 2 - 1
def noise(p, f=1.0, seed=0.0):
    """Smooth value noise, -1..1."""
    q = p * f + seed * 17.17; i = np.floor(q).astype(np.int32); u = q - i; u = u * u * (3 - 2 * u); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, u[..., 0], 1 - u[..., 0]) * np.where(b, u[..., 1], 1 - u[..., 1]) * np.where(c, u[..., 2], 1 - u[..., 2])
                r = r + w * _lat[(i[..., 0] + a) & 31, (i[..., 1] + b) & 31, (i[..., 2] + c) & 31]
    return r

# --- Materials: `kind` tells the shader what a surface is. ------------------------------------
KIND = dict(plain=0, face=1, outfit=2, hair=3, skin=4, knit=5, metal=6, glass=7, glow=8, galaxy=9, stripes=10, jelly=11, cloth=12, moss=13, stone=14, accent=15)
# Buildings and props (src/render/prop.js). `lamp` and `glow` shine, `window` and `lamp` wake up at night, `flag`, `leaf` and `dannebrog` move.
KIND.update(wood=16, planks=17, plaster=18, thatch=19, tile=20, brick=21, paint=22, rope=23, straw=24, window=25, flag=26, leaf=27, lamp=28, fire=29, water=30, snow=31, ice=32, wicker=33, dannebrog=34, mossy=35, paper=36, bark=37, sand=38, shroom=39, cobble=40, swirl=41, inner=42, earth=43, beam=44, stripes=45, wind=46, halo=47)

class Part:
    def __init__(s, model, name, color, tris, res, kind, gloss, trans, fur, group, soft, ao):
        s.m, s.name, s.color, s.tris, s.res, s.kind, s.gloss, s.trans, s.fur, s.group, s.soft, s.ao = model, name, hexc(color) if isinstance(color, str) else color, tris, res, kind, gloss, trans, fur, group, soft, ao
        s.ops = []; s.paints = []
    def add(s, shape, joint, k=0.02, color=None, fur=None):
        s.ops.append(("+", shape, joint, k, None if color is None else hexc(color), fur)); return s
    def both(s, shape, joint, k=0.02, color=None, fur=None):
        """Add a shape on the left (+x, joint ending in L) and its mirror image on the right."""
        s.add(shape, joint, k, color, fur); return s.add(shape.mirrored(), joint[:-1] + "R" if isinstance(joint, str) and joint.endswith("L") else joint, k, color, fur)
    def cut(s, shape, k=0.01): s.ops.append(("-", shape, None, k, None, None)); return s
    def paint(s, shape, color, soft=0.01, fur=None):
        """Recolour where the surface lies inside a shape. The colour may be a function of the place: (n, 3) numbers for n points."""
        s.paints.append((shape, color if callable(color) else hexc(color), soft, fur)); return s
    def field(s, p):
        d = np.full(p.shape[:-1], 1e3, np.float32)
        for op, sh, j, k, c, fu in s.ops:
            e = sh(p); d = smin(d, e, k) if op == "+" else -smin(-d, e, k)
        return d
    def bounds(s):
        a = [o[1] for o in s.ops if o[0] == "+"]; return np.min([x.lo for x in a], 0), np.max([x.hi for x in a], 0)

class Model:
    def __init__(s, name): s.name = name; s.joints = []; s.parts = []; s.eyes = []; s.meta = {}
    def joint(s, name, parent, pos):
        s.joints.append((name, parent, [float(x) for x in pos])); return s
    def pair(s, name, parent, pos):
        """A joint on the left and its mirror on the right. name and parent end in L where sided."""
        s.joint(name, parent, pos); return s.joint(name[:-1] + "R", parent[:-1] + "R" if parent and parent.endswith("L") else parent, (-pos[0], pos[1], pos[2]))
    def part(s, name, color="#ffffff", tris=1000, res=64, kind="plain", gloss=0.0, trans=0.0, fur=0.0, group="base", soft=0.02, ao=1.0):
        p = Part(s, name, color, tris, res, kind, gloss, trans, fur, group, soft, ao); s.parts.append(p); return p
    def eye(s, joint, pos, r, **o):
        """An eyeball. Options: squash [x,y,z], iris, iris2, ring, white, lid (colours), size (iris radius, radians), pupil, aim [yaw, pitch] degrees."""
        s.eyes.append(dict(joint=joint, pos=[float(x) for x in pos], r=float(r), **o)); return s
    def everything(s, p, skip_groups=()):
        d = np.full(p.shape[:-1], 1e3, np.float32)
        for q in s.parts:
            if q.group in ("base",) or q.group == skip_groups: d = np.minimum(d, q.field(p))
        for e in s.eyes: d = np.minimum(d, np.linalg.norm(p - np.array(e["pos"], np.float32), axis=-1) - e["r"] * 0.97)
        return d

    def mesh(s, q, size):
        lo, hi = q.bounds(); pad = (hi - lo).max() / q.res * 2.5; lo, hi = lo - pad, hi + pad
        h = (hi - lo).max() / q.res; n = np.ceil((hi - lo) / h).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
        vol = np.empty(n, np.float32)
        for i in range(0, n[0], 16):
            g = np.stack(np.meshgrid(ax[0][i:i + 16], ax[1], ax[2], indexing="ij"), -1).astype(np.float32); vol[i:i + 16] = q.field(g)
        if vol.min() > 0: raise ValueError(f"{s.name}/{q.name}: empty")
        v, f, _, _ = marching_cubes(vol, 0.0, spacing=(h, h, h)); v = v.astype(np.float32) + lo
        f = f[:, ::-1]
        if len(f) > q.tris: v, f = fast_simplification.simplify(v, f.astype(np.int32), target_count=int(q.tris), agg=getattr(q, "agg", 3))
        v = np.asarray(v, np.float32); f = np.asarray(f, np.int64)
        e = h * 0.35
        def grad(p):
            g = np.stack([q.field(p + V(e, 0, 0)) - q.field(p - V(e, 0, 0)), q.field(p + V(0, e, 0)) - q.field(p - V(0, e, 0)), q.field(p + V(0, 0, e)) - q.field(p - V(0, 0, e))], -1)
            return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
        for _ in range(3): g = grad(v); v = v - g * np.clip(q.field(v), -h, h)[:, None] * 0.9
        nrm = grad(v)
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; fn = np.cross(b - a, c - a)
        ok = np.linalg.norm(fn, axis=1) > 1e-12; f = f[ok]; fn = fn[ok]
        if (np.sum(fn * nrm[f].mean(1), 1) < 0).mean() > .5: f = f[:, ::-1]
        # Weights and colour from how close each shape is
        adds = [o for o in q.ops if o[0] == "+"]; D = np.stack([o[1](v) for o in adds], 1); D = D - D.min(1, keepdims=True)
        names = [j[0] for j in s.joints]; W = np.zeros((len(v), len(names)), np.float32); w = np.exp(-D / q.soft)
        for i, o in enumerate(adds):
            for jn, jw in (o[2].weights(v) if isinstance(o[2], Slide) else {o[2]: 1.0}).items():
                if jn not in names: raise KeyError(f"{s.name}/{q.name}: joint {jn}")
                W[:, names.index(jn)] = np.maximum(W[:, names.index(jn)], w[:, i] * jw)
        cw = np.exp(-D / (size * 0.006)); cols = np.stack([q.color if o[4] is None else o[4] for o in adds]); col = (cw[..., None] * cols).sum(1) / cw.sum(1, keepdims=True)
        fur = np.array([q.fur if o[5] is None else o[5] for o in adds], np.float32); fur = (cw * fur).sum(1) / cw.sum(1)
        for sh, c, so, fu in q.paints:
            t = np.clip(0.5 - sh(v) / so, 0, 1); t = (t * t * (3 - 2 * t))[:, None]; col = col * (1 - t) + (c(v) if callable(c) else c) * t
            if fu is not None: fur = fur * (1 - t[:, 0]) + fu * t[:, 0]
        top = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, top, 1); ww = ww / ww.sum(1, keepdims=True)
        wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
        return dict(v=v, n=nrm, f=f, col=col, fur=fur, bone=top, w=wi)

    def build(s, path):
        out = []; allv = []
        lo = np.min([p.bounds()[0] for p in s.parts], 0); hi = np.max([p.bounds()[1] for p in s.parts], 0); size = float((hi - lo).max())
        for q in s.parts:
            m = s.mesh(q, size); ao = np.ones(len(m["v"]), np.float32); w = 0.55
            for i, d in enumerate((0.018, 0.045, 0.09, 0.16)):
                d *= size; e = s.everything(m["v"] + m["n"] * d, q.group); ao -= w * np.clip(1 - e / d, 0, 1.25); w *= 0.62
            m["ao"] = np.clip(1 + (np.clip(ao, 0.16, 1) - 1) * q.ao, 0, 1); m["part"] = q; out.append(m)
        groups = {}; idx = []; vo = 0; io = 0
        order = sorted(range(len(out)), key=lambda i: (s.parts[i].group != "base", s.parts[i].group))
        P, N, C, B, W, M = [], [], [], [], [], []
        for i in order:
            m, q = out[i], out[i]["part"]; n = len(m["v"])
            g = groups.setdefault(q.group, [io, 0]); idx.append((m["f"] + vo).astype(np.uint32).ravel()); g[1] += m["f"].size; io += m["f"].size; vo += n
            P.append(m["v"]); N.append(m["n"]); C.append(np.concatenate([m["col"], m["ao"][:, None]], 1)); B.append(m["bone"]); W.append(m["w"])
            fm = max(1e-6, s.maxfur()); M.append(np.stack([m["fur"] / fm, np.full(n, q.gloss), np.full(n, q.trans), np.full(n, KIND[q.kind] / 255)], 1))
        P, N, C, B, W, M, I = map(np.concatenate, (P, N, C, B, W, M, idx))
        B, W = (np.pad(a, ((0, 0), (0, 4 - a.shape[1]))) for a in (B, W))   # the reader expects four bones, also from a model with fewer joints
        lo, hi = P.min(0), P.max(0); sc = float((hi - lo).max())
        q16 = np.round((P - lo) / sc * 65535).astype(np.uint16)
        q16 = np.concatenate([q16, np.zeros((len(P), 1), np.uint16)], 1)
        n8 = np.concatenate([np.round(N * 127).astype(np.int8), np.zeros((len(P), 1), np.int8)], 1)
        u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
        secs = dict(position=q16.astype("<u2"), normal=n8, color=u8(C), bone=B.astype(np.uint8), weight=W.astype(np.uint8), mat=u8(M), index=I.astype("<u4" if len(P) > 65535 else "<u2"))
        # Planar bytes compress far better than interleaved ones.
        body = b""; head = dict(name=s.name, count=len(P), index=len(I), lo=[round(float(x), 5) for x in lo], scale=sc, fur=round(float(s.maxfur()), 4), joints=[[n, p, [round(x, 4) for x in q]] for n, p, q in s.joints], eyes=s.eyes, groups=groups, meta=s.meta, sections={})
        for k, a in secs.items():
            raw = a.reshape(len(a), -1).view(np.uint8) if a.ndim > 1 else a.view(np.uint8).reshape(len(a), -1)
            if k in ("position", "index"):
                d = np.diff(a.astype(np.int64), axis=0, prepend=0); d = (d & (0xffff if a.dtype.itemsize == 2 else 0xffffffff)).astype(a.dtype); raw = d.reshape(len(d), -1).view(np.uint8) if a.ndim > 1 else d.view(np.uint8).reshape(len(d), -1)
            b = raw.T.tobytes(); head["sections"][k] = [len(body), raw.shape[1], str(a.dtype).lstrip("<")]; body += b
        hj = json.dumps(head, separators=(",", ":")).encode()
        blob = zlib.compress(struct.pack("<I", len(hj)) + hj + body, 9); open(path, "wb").write(blob)
        print(f"{s.name}: {len(P)} verts, {len(I) // 3} tris, {len(s.joints)} joints, {len(blob) / 1024:.0f} KB, size {np.round(hi - lo, 2)}")
    def maxfur(s): return max([q.fur for q in s.parts] + [o[5] for q in s.parts for o in q.ops if o[5]] + [0])
