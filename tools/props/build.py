"""A carpenter's workshop: boards, beams, stones, straw, tiles, cloth and leaves as real geometry.

Where tools/characters/sculpt.py is clay, this is wood: pieces are made directly as bevelled meshes,
each with metres along and across its grain (so the shader can draw fibres, bricks and straw the
right way round), a random number, and baked shade. Clay still works too: see Build.clay().
Same .mdl format, read by src/actors/rig.js, drawn by src/render/prop.js.

    from build import *
    m = Build("stool")
    m.joint("seat", "root", (0, .45, 0))
    m.add(block(.4, .05, .3).move(0, .45, 0), "paint", "#4a8fc0", joint="seat")
    m.add(beam((.15, 0, .1), (.13, .43, .08), .04, .04), "wood", "#a8743f")
    m.circle(0, 0, .2, 0, .47); m.spot("sit", 0, .47, 0, 0)
    m.build()                                  # -> public/models/stool.mdl

Pieces are made around the origin and moved into place: .move(x,y,z) .rot(rx,ry,rz[,about]) in
degrees, .scale(k | [x,y,z]), .mirror("x"), .bend(fn), .tone(k), .paint(fn). a + b joins them.
Everybody faces +z, y is up, metres.
"""
import sys, os, json, struct, zlib, ctypes, subprocess, tempfile
import numpy as np
from contextlib import contextmanager
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "characters"))
import sculpt as S
from sculpt import KIND, V, hexc, rot, noise, Slide
from math import pi, sin, cos, tan, atan2, hypot, sqrt, radians, degrees, floor, ceil
TAU = 2 * pi
rng = np.random.default_rng(7)
def seed(k):
    """Same dice every time: call at the top of each model."""
    global rng; rng = np.random.default_rng(k); return rng
def R(a=0., b=1.): return float(rng.uniform(a, b))
def pick(l): return l[int(rng.integers(len(l)))]
def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def smooth(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mixc(a, b, t):
    """Blend of two colours; t can be an array."""
    a, b = colour(a), colour(b); t = np.asarray(t, float); return a * (1 - t[..., None]) + b * t[..., None] if t.ndim else a * (1 - t) + b * t
def colour(c): return hexc(c) if isinstance(c, str) else np.asarray(c, np.float32)
def unit(a): a = np.asarray(a, float); return a / max(1e-12, np.linalg.norm(a))

class Mesh:
    """Triangles with everything the shader wants to know. c: own colours or None, k: tone, x: flex in metres."""
    def __init__(s, v, n, f, uv=None, c=None, k=None, seed=None, x=None, acc=None):
        s.v = np.asarray(v, float).reshape(-1, 3); N = len(s.v); s.f = np.asarray(f, np.int64).reshape(-1, 3)
        s.uv = np.zeros((N, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2)
        s.n = smooth_normals(s.v, s.f) if n is None else np.asarray(n, float).reshape(-1, 3)
        s.c = None if c is None else np.broadcast_to(np.asarray(c, float), (N, 3)).copy()
        s.k = np.ones(N) if k is None else np.broadcast_to(np.asarray(k, float), (N,)).copy()
        s.seed = np.full(N, R()) if seed is None else np.broadcast_to(np.asarray(seed, float), (N,)).copy()
        s.x = np.zeros(N) if x is None else np.broadcast_to(np.asarray(x, float), (N,)).copy()
        s.acc = None if acc is None else np.broadcast_to(np.asarray(acc, float), (N,)).copy()
    def copy(s): return Mesh(s.v.copy(), s.n.copy(), s.f.copy(), s.uv.copy(), s.c, s.k, s.seed, s.x, s.acc)
    def move(s, x=0, y=0, z=0):
        if not np.isscalar(x): x, y, z = x
        s.v = s.v + np.array([x, y, z], float); return s
    def rot(s, rx=0, ry=0, rz=0, about=(0, 0, 0)): return s.turn(rot(rx, ry, rz).astype(float), about)
    def turn(s, M, about=(0, 0, 0)):
        c = np.array(about, float); s.v = (s.v - c) @ M.T + c; s.n = s.n @ M.T; return s
    def scale(s, k, about=(0, 0, 0)):
        k = np.broadcast_to(np.asarray(k, float), (3,)); c = np.array(about, float); s.v = (s.v - c) * k + c; n = s.n / k; s.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); return s
    def mirror(s, axis="x"):
        i = "xyz".index(axis); s.v = s.v.copy(); s.n = s.n.copy(); s.v[:, i] *= -1; s.n[:, i] *= -1; s.f = s.f[:, ::-1]; return s
    def aim(s, frm, to, up=(0, 1, 0)):
        """Lay the piece's +x along frm -> to, with its middle in between. y stays as close to `up` as it can."""
        a, b = np.array(frm, float), np.array(to, float); s.v = s.v @ frame(b - a, up).T + (a + b) / 2; s.n = s.n @ frame(b - a, up).T; return s
    def bend(s, fn):
        """Move every point by fn(points) -> new points; normals follow."""
        e = 1e-3; p = fn(s.v); J = np.stack([(fn(s.v + e * np.eye(3)[i]) - p) / e for i in range(3)], 2)
        try: inv = np.linalg.inv(J)
        except np.linalg.LinAlgError: inv = np.linalg.pinv(J)
        n = np.einsum("nji,nj->ni", inv, s.n); s.v = p; s.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); return s
    def face(s, *d):
        """Turn the normals round if the sheet looks away from direction d."""
        if np.sum(s.n @ np.array(d, float)) < 0: s.n = -s.n
        return s
    def tone(s, k): s.k = s.k * k; return s
    def flex(s, x): s.x = np.broadcast_to(np.asarray(x(s.v) if callable(x) else x, float), (len(s.v),)).copy(); return s
    def tint(s, a): s.acc = np.broadcast_to(np.asarray(a(s.v) if callable(a) else a, float), (len(s.v),)).copy(); return s
    def paint(s, fn):
        """Own colours: a colour or fn(points, normals) -> (n, 3)."""
        s.c = np.broadcast_to(np.asarray(fn(s.v, s.n) if callable(fn) else colour(fn), float), (len(s.v), 3)).copy(); return s
    def uvs(s, fn): s.uv = np.asarray(fn(s.v, s.uv), float); return s
    def __add__(s, o): return join([s, o])
    def __radd__(s, o): return s if o == 0 else join([o, s])
    @property
    def tris(s): return len(s.f)

def join(l):
    l = [x for x in l if x is not None and len(x.v)]
    if not l: return Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int))
    o = np.cumsum([0] + [len(x.v) for x in l]); hasc = any(x.c is not None for x in l); hasa = any(x.acc is not None for x in l)
    return Mesh(np.concatenate([x.v for x in l]), np.concatenate([x.n for x in l]), np.concatenate([x.f + o[i] for i, x in enumerate(l)]), np.concatenate([x.uv for x in l]),
                np.concatenate([x.c if x.c is not None else np.full((len(x.v), 3), np.nan) for x in l]) if hasc else None, np.concatenate([x.k for x in l]), np.concatenate([x.seed for x in l]), np.concatenate([x.x for x in l]),
                np.concatenate([x.acc if x.acc is not None else np.full(len(x.v), np.nan) for x in l]) if hasa else None)

def smooth_normals(v, f, crease=None):
    """Area-weighted vertex normals."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; fn = np.cross(b - a, c - a); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, f[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def flat(m, angle=0):
    """Split vertices so that every face is flat, or with an angle: only edges sharper than that."""
    fn = np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]); ar = np.linalg.norm(fn, axis=1, keepdims=True); u = fn / np.maximum(ar, 1e-12)
    idx = m.f.ravel(); face = np.repeat(np.arange(len(m.f)), 3); n = np.repeat(u, 3, 0)
    if angle > 0:
        key = np.unique(np.round(m.v / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()[idx]; co = cos(radians(angle)); order = np.argsort(key, kind="stable"); ks = key[order]; st = np.flatnonzero(np.r_[True, ks[1:] != ks[:-1]]); en = np.r_[st[1:], len(ks)]
        out = np.empty_like(n)
        for a, b in zip(st, en):
            g = order[a:b]; F = face[g]; w = (u[F] @ u[F].T) > co; q = w @ fn[F]; out[g] = q
        n = out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
    return Mesh(m.v[idx], n, np.arange(len(idx)).reshape(-1, 3), m.uv[idx], None if m.c is None else m.c[idx], m.k[idx], m.seed[idx], m.x[idx], None if m.acc is None else m.acc[idx])

def frame(d, up=(0, 1, 0)):
    """Rotation whose columns are the direction d, an upward axis, and the third one."""
    x = unit(d); u = np.array(up, float)
    if abs(x @ unit(u)) > .995: u = np.array([0, 0, 1.]) if abs(x[2]) < .9 else np.array([1., 0, 0])
    z = unit(np.cross(x, u)); y = np.cross(z, x); return np.stack([x, y, z], 1)
def curve(pts, n=16, closed=False):
    """Smooth line through points of any dimension, evenly spaced."""
    P = np.array(pts, float); k = len(P)
    if closed: Q = np.concatenate([P[-1:], P, P[:2]]); segs = k
    else: Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); segs = k - 1
    out = []
    for i in range(segs):
        a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]; t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.concatenate(out + [Q[segs + 1][None]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]; s = np.linspace(0, L[-1], n + (1 if closed else 0)); r = np.stack([np.interp(s, L, out[:, i]) for i in range(out.shape[1])], 1)
    return r[:-1] if closed else r

# --- Boards, beams, blocks -------------------------------------------------------------------
def bar(L, h, w, r=.012, seg=1, wob=0., taper=1., sag=0., twist=0., flat_ends=False):
    """A board along x: length L, height h (y), width w (z), bevel r (0: a plain box). wob: hand-hewn unevenness."""
    if r <= 0: return stick(L, h, w)
    r = min(r, h * .45, w * .45, L * .45); H, W = h / 2, w / 2; xs = np.linspace(-L / 2 + r, L / 2 - r, seg + 1)
    sec = np.array([[H, W - r], [H, -W + r], [H - r, -W], [-H + r, -W], [-H, -W + r], [-H, W - r], [-H + r, W], [H - r, W]]); sn = np.array([[1, 0], [1, 0], [0, -1], [0, -1], [-1, 0], [-1, 0], [0, 1], [0, 1.]])
    per = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[sec, sec[:1]], axis=0), axis=1))] + R(0, 3); sec, sn = np.r_[sec, sec[:1]], np.r_[sn, sn[:1]]; K = 9
    v, n, uv = [], [], []; off_u = R(0, 9); wy = rng.normal(size=seg + 1) * wob; wz = rng.normal(size=seg + 1) * wob; ws = 1 + rng.normal(size=(seg + 1, 2)) * (wob / max(h, w) * .7)
    for i, x in enumerate(xs):
        t = i / seg; k = lerp(1, taper, t); a = twist * (t - .5); q = sec * ws[i] * k; q = np.stack([q[:, 0] * cos(a) - q[:, 1] * sin(a), q[:, 0] * sin(a) + q[:, 1] * cos(a)], 1)
        v.append(np.c_[np.full(K, x), q[:, 0] + wy[i] - sag * 4 * t * (1 - t), q[:, 1] + wz[i]]); n.append(np.c_[np.zeros(K), sn]); uv.append(np.c_[np.full(K, x + off_u), per])
    f = []
    for i in range(seg):
        for j in range(8): a, b = i * K + j, i * K + j + 1; f += [[a, b, a + K], [b, b + K, a + K]]
    v, n, uv = np.concatenate(v), np.concatenate(n), np.concatenate(uv); base = len(v); cv, cn, cu = [], [], []
    if flat_ends:
        for i, sx in ((0, -1), (seg, 1)): q = base + len(cv); c = v[i * K:i * K + 8].copy(); c[:, 0] = sx * L / 2; v[i * K:i * K + K, 0] = sx * L / 2; cv += list(c); cn += [[sx, 0, 0]] * 8; cu += [[off_u + a[1] * .25, a[2] + 7] for a in c]; f += [[q, q + j, q + j + 1] for j in range(1, 7)]
        return Mesh(np.r_[v, cv], np.r_[n, cn], f, np.r_[uv, cu])
    for e, (i, sx) in enumerate(((0, -1), (seg, 1))):
        c = v[i * K:i * K + 8].mean(0); k = lerp(1, taper, i / seg)
        for j, (y, z) in enumerate(((H - r, W - r), (H - r, -W + r), (-H + r, -W + r), (-H + r, W - r))): cv.append([sx * L / 2, c[1] + y * k, c[2] + z * k]); cn.append([sx, 0, 0]); cu.append([off_u + y * .25, z * 1.0 + 7])
        a = base + e * 4; q = i * K; f += [[a, a + 1, a + 2], [a, a + 2, a + 3]]
        for j in range(4): f += [[a + j, a + (j + 1) % 4, q + j * 2 + 0], [a + (j + 1) % 4, q + j * 2 + 1, q + j * 2], [a + j, q + (j * 2 - 1 if j else 7), q + (j * 2 if j else 8)]]
    m = Mesh(np.r_[v, cv], np.r_[n, cn], f, np.r_[uv, cu]); return m
def stick(L, h, w, ends=True):
    """The cheapest board: flat faces, 12 triangles (8 without its ends)."""
    X, H, W = L / 2, h / 2, w / 2; o = R(0, 9); v, n, uv, f = [], [], [], []
    for a, b, m, q in (((H, W), (H, -W), (1, 0), 0), ((H, -W), (-H, -W), (0, -1), 1), ((-H, -W), (-H, W), (-1, 0), 2), ((-H, W), (H, W), (0, 1), 3)):
        i = len(v); v += [(-X, *a), (X, *a), (X, *b), (-X, *b)]; n += [(0, *m)] * 4; uv += [(-X + o, q * .3), (X + o, q * .3), (X + o, q * .3 + w), (-X + o, q * .3 + w)]; f += [[i, i + 1, i + 2], [i, i + 2, i + 3]]
    for sx in ((-1, 1) if ends else ()): i = len(v); v += [(sx * X, H, W), (sx * X, H, -W), (sx * X, -H, -W), (sx * X, -H, W)]; n += [(sx, 0, 0)] * 4; uv += [(o, 0), (o, w), (o + h * .2, w), (o + h * .2, 0)]; f += [[i, i + 1, i + 2], [i, i + 2, i + 3]]
    return Mesh(v, n, f, uv)
def rod(a, b, h, w, up=(0, 1, 0), ends=False):
    a, b = np.array(a, float), np.array(b, float); return stick(float(np.linalg.norm(b - a)), h, w, ends).aim(a, b, up)
def block(w, h, d, r=.012, seg=1, wob=0.):
    """A bevelled box w (x), h (y), d (z); the grain runs along the longest side."""
    s = (w, h, d); a = int(np.argmax(s))
    if a == 0: return bar(w, h, d, r, seg, wob)
    if a == 1: m = bar(h, w, d, r, seg, wob); return m.turn(np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.]]))
    m = bar(d, h, w, r, seg, wob); return m.turn(np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0.]]))
def beam(a, b, h, w, r=.015, seg=1, wob=0., up=(0, 1, 0), taper=1., sag=0., over=0., twist=0., flat_ends=False):
    """Timber from a to b. h: thickness along `up`, w: sideways, over: how far it sticks out at both ends."""
    a, b = np.array(a, float), np.array(b, float); return bar(float(np.linalg.norm(b - a)) + 2 * over, h, w, r, seg, wob, taper, sag, twist, flat_ends).aim(a, b, up)
def boards(w, h, t=.03, n=None, gap=.006, r=.008, wob=.0, upright=True, each=None, width=.15):
    """A panel of separate boards in the xy plane, centred. each(i, x) -> (dy_bottom, dy_top) trims the ends."""
    n = n or max(1, round((w if upright else h) / width)); W = (w if upright else h) / n; out = []
    for i in range(n):
        x = (i + .5) * W - (w if upright else h) / 2; lo, hi = (0, 0) if each is None else each(i, x); L = (h if upright else w) + hi - lo
        b = block(W - gap, L, t, r, wob=wob) if upright else block(L, W - gap, t, r, wob=wob); b.move(*((x, (hi + lo) / 2, R(-wob, wob)) if upright else ((hi + lo) / 2, x, R(-wob, wob)))); b.tone(R(.88, 1.1)); out.append(b)
    return join(out)

# --- Round things ----------------------------------------------------------------------------
def tube(pts, rad, sides=8, smooth=0, caps=True, uround=False, up=None, squash=1.):
    """Pipe, rope or branch along points. smooth: resample to that many points first. rad: number, list or fn(t)."""
    P = np.array(pts, float); P = curve(P, smooth) if smooth else P; n = len(P); t = np.linspace(0, 1, n)
    r = np.array([rad(x) for x in t]) if callable(rad) else np.interp(t, np.linspace(0, 1, len(np.atleast_1d(rad))), np.atleast_1d(rad))
    T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); ref = np.array(up, float) if up is not None else (np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]))
    v, nn, uv = [], [], []; run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))] + R(0, 5); a = np.linspace(0, TAU, sides + 1)
    for i in range(n):
        s = unit(np.cross(T[i], ref)); q = np.cross(s, T[i]); ref = q if up is None else ref; m = np.cos(a)[:, None] * s + np.sin(a)[:, None] * q * squash
        v.append(P[i] + m * r[i]); nn.append(m if squash == 1 else np.cos(a)[:, None] * s * squash + np.sin(a)[:, None] * q); uv.append(np.c_[np.full(sides + 1, run[i]), a / TAU if uround else a * r[max(0, min(i, n - 1))]])
    f = []; k = sides + 1
    for i in range(n - 1):
        for j in range(sides): p = i * k + j; f += [[p, p + k, p + 1], [p + 1, p + k, p + k + 1]]
    v, nn, uv = np.concatenate(v), np.concatenate(nn), np.concatenate(uv); m = Mesh(v, nn, f, uv)
    if not caps: return m
    out = [m]
    for i, sg in ((0, -1), (n - 1, 1)):
        if r[i] < 1e-4: continue
        ring = v[i * k:i * k + sides]; c = P[i]; out.append(Mesh(np.r_[ring, [c]], np.tile(T[i] * sg, (sides + 1, 1)), [[j, (j + 1) % sides, sides] for j in range(sides)], np.r_[np.c_[np.cos(a[:-1]), np.sin(a[:-1])] * r[i], [[0, 0]]], seed=m.seed[0]))
    return join(out)
def rounded(prof, r, n=2):
    """Round the inner corners of a (radius, y) outline."""
    P = [np.array(p, float) for p in prof]; out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = np.linalg.norm(a - b), np.linalg.norm(c - b); q = min(r, d1 * .45, d2 * .45); p0, p1 = b + (a - b) * q / d1, b + (c - b) * q / d2
        for t in np.linspace(0, 1, n + 1): out.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * b + t * t * p1)
    return out + [P[-1]]
def lathe(prof, sides=20, r=0., crease=38, squash=1., wob=0., arc=360., nr=2):
    """Turned on a lathe: outline as (radius, y) points from the bottom up (outside), optionally with rounded corners r."""
    P = np.array(rounded(prof, r, nr) if r else prof, float); P = P[np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-6]]  # (no point twice: its normal would point nowhere)
    k = len(P); D = np.diff(P, axis=0); N2 = np.c_[D[:, 1], -D[:, 0]]; N2 /= np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9); L = np.linalg.norm(D, axis=1)
    rows, nor = [], []; co = cos(radians(crease)); run = np.r_[0, np.cumsum(L)]
    for i in range(k):
        prev, nxt = (N2[i - 1] if i else None), (N2[i] if i < k - 1 else None)
        if prev is not None and nxt is not None and prev @ nxt < co: rows += [(i, 0), (i, 1)]; nor += [prev, nxt]
        else: rows += [(i, 2)]; nor += [unit((prev * L[i - 1] if prev is not None else 0) + (nxt * L[i] if nxt is not None else 0))]
    a = np.linspace(0, radians(arc), sides + 1); ca, sa = np.sin(a), np.cos(a); v, n, uv = [], [], []; mean = max(P[:, 0].max() * .7, 1e-3); wb = 1 + wob * np.array([sin(3 * x + 1) + .6 * sin(5 * x + 2) for x in a])
    for (i, _), m in zip(rows, nor): rr = P[i, 0] * wb; v.append(np.c_[ca * rr, np.full(sides + 1, P[i, 1]), sa * rr * squash]); q = np.c_[ca * m[0], np.full(sides + 1, m[1]), sa * m[0] / squash]; n.append(q / np.linalg.norm(q, axis=1, keepdims=True)); uv.append(np.c_[a * mean, np.full(sides + 1, run[i])])
    f = []
    for j in range(len(rows) - 1):
        if rows[j][0] == rows[j + 1][0]: continue
        for i in range(sides): p = j * (sides + 1) + i; q = p + sides + 1; f += [[p, p + 1, q], [p + 1, q + 1, q]]
    m = Mesh(np.concatenate(v), np.concatenate(n), f, np.concatenate(uv)); return clean(m)
def clean(m):
    """Drop triangles without area, and the points nobody uses any more."""
    a = np.linalg.norm(np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]), axis=1); u, inv = np.unique(m.f[a > 1e-11], return_inverse=True); m.f = inv.reshape(-1, 3); m.v, m.n, m.uv, m.k, m.seed, m.x = m.v[u], m.n[u], m.uv[u], m.k[u], m.seed[u], m.x[u]; m.c = None if m.c is None else m.c[u]; m.acc = None if m.acc is None else m.acc[u]; return m
def hide(m, *dirs, k=.6):
    """Drop faces that point a way nobody will ever look (into the wall, into the ground)."""
    n = np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); n *= np.sign(np.sum(n * m.n[m.f].sum(1), 1, keepdims=True)); keep = np.ones(len(n), bool)
    for d in dirs: keep &= n @ unit(d) < k
    u, inv = np.unique(m.f[keep], return_inverse=True); return Mesh(m.v[u], m.n[u], inv.reshape(-1, 3), m.uv[u], None if m.c is None else m.c[u], m.k[u], m.seed[u], m.x[u], None if m.acc is None else m.acc[u])
def ball(r=.5, sides=12, rings=8, top=0., bottom=pi):
    """A sphere or a cap of one; r can be [x, y, z]."""
    r = np.broadcast_to(np.asarray(r, float), (3,)); th = np.linspace(top, bottom, rings + 1); a = np.linspace(0, TAU, sides + 1); T, A = np.meshgrid(th, a, indexing="ij"); n = np.stack([np.sin(T) * np.sin(A), np.cos(T), np.sin(T) * np.cos(A)], -1).reshape(-1, 3); f = []
    for i in range(rings):
        for j in range(sides): p = i * (sides + 1) + j; q = p + sides + 1; f += [[p, q, p + 1], [p + 1, q, q + 1]]
    m = n / r; k = float(r.mean()); return clean(Mesh(n * r, m / np.linalg.norm(m, axis=1, keepdims=True), f, np.c_[(A * k).ravel(), (T * k).ravel()]))
def disc(r, sides=16, y=0., squash=1.):
    a = np.linspace(0, TAU, sides, endpoint=False); v = np.c_[np.sin(a) * r, np.full(sides, y), np.cos(a) * r * squash]; return Mesh(np.r_[v, [[0, y, 0]]], np.tile([0, 1., 0], (sides + 1, 1)), [[i, (i + 1) % sides, sides] for i in range(sides)], np.r_[v[:, [0, 2]], [[0, 0]]])
def rock(w, h, d, k=2, rough=.12, sharp=.55, sd=None):
    """A rounded stone filling w x h x d. k: faces per side, sharp: 0 egg .. 1 box."""
    s = R(0, 99) if sd is None else sd; v, f = [], []; g = np.linspace(-1, 1, k + 1)
    for ax in range(3):
        for sg in (-1, 1):
            o = sum(len(x) for x in v); A, B = np.meshgrid(g, g, indexing="ij"); q = np.zeros((k + 1, k + 1, 3)); q[..., ax] = sg; q[..., (ax + 1) % 3] = A; q[..., (ax + 2) % 3] = B; v.append(q.reshape(-1, 3))
            for i in range(k):
                for j in range(k): p = o + i * (k + 1) + j; e = [[p, p + k + 1, p + 1], [p + 1, p + k + 1, p + k + 2]]; f += e if sg > 0 else [x[::-1] for x in e]
    v = np.concatenate(v); u, inv = np.unique(np.round(v, 6), axis=0, return_inverse=True); f = inv.ravel()[np.array(f)]; r = u / np.linalg.norm(u, axis=1, keepdims=True); c = np.abs(u).max(1, keepdims=True); p = lerp(r, u / c * .84, sharp)
    p = p * (1 + rough * noise(p.astype(np.float32), 1.3, s)[:, None] + rough * .5 * noise(p.astype(np.float32), 2.9, s + 3)[:, None]); p = p * np.array([w, h, d]) / 2; n = smooth_normals(p, f); m = Mesh(p, n, f); return boxuv(m)
def boxuv(m, k=1.):
    """Flat projection along the axis each face points to (corners are doubled where the axis changes)."""
    fn = np.cross(m.v[m.f[:, 1]] - m.v[m.f[:, 0]], m.v[m.f[:, 2]] - m.v[m.f[:, 0]]); ax = np.repeat(np.abs(fn).argmax(1), 3); key, inv = np.unique(m.f.ravel() * 3 + ax, return_inverse=True); i, a = key // 3, key % 3; p = m.v[i] * k
    uv = np.where((a == 1)[:, None], p[:, [0, 2]], np.where((a == 0)[:, None], p[:, [2, 1]], p[:, [0, 1]])) + a[:, None] * 3.7
    o = Mesh(p / k, m.n[i], inv.reshape(-1, 3), uv, None if m.c is None else m.c[i], m.k[i], m.seed[i], m.x[i], None if m.acc is None else m.acc[i]); o.src = i; return o

# --- Sawn shapes -----------------------------------------------------------------------------
def area2(P): x, y = np.asarray(P)[:, 0], np.asarray(P)[:, 1]; return float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)) / 2
def ears(P):
    """Triangles of a simple polygon (counter-clockwise)."""
    P = np.asarray(P, float); idx = list(range(len(P))); out = []; guard = 0
    def cr(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    while len(idx) > 3 and guard < 20000:
        best = None; n = len(idx)
        for i in range(n):
            guard += 1; a, b, c = idx[i - 1], idx[i], idx[(i + 1) % n]; q = cr(P[a], P[b], P[c])
            if q <= 1e-14: continue
            if any(cr(P[a], P[b], P[j]) >= -1e-13 and cr(P[b], P[c], P[j]) >= -1e-13 and cr(P[c], P[a], P[j]) >= -1e-13 for j in idx if j not in (a, b, c) and not (np.allclose(P[j], P[a]) or np.allclose(P[j], P[b]) or np.allclose(P[j], P[c]))): continue
            e = max(np.sum((P[a] - P[b]) ** 2), np.sum((P[b] - P[c]) ** 2), np.sum((P[a] - P[c]) ** 2)); score = q / max(e, 1e-12)
            if best is None or score > best[0]: best = (score, i)
        if best is None: idx.pop(int(np.argmin([abs(cr(P[idx[i - 1]], P[idx[i]], P[idx[(i + 1) % len(idx)]])) for i in range(len(idx))]))); continue
        i = best[1]; out.append([idx[i - 1], idx[i], idx[(i + 1) % n]]); idx.pop(i)
    if len(idx) == 3: out.append(idx)
    return out
def inset(P, d):
    P = np.asarray(P, float); a = P - np.roll(P, 1, 0); b = np.roll(P, -1, 0) - P; a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12); b /= np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-12)
    na, nb = np.c_[-a[:, 1], a[:, 0]], np.c_[-b[:, 1], b[:, 0]]; m = na + nb; l = np.sum(m * m, 1, keepdims=True); m = np.where(l > .3, 2 * m / np.maximum(l, 1e-9), nb); return P + m * d
def bridge(P, holes):
    """Cut holes (clockwise) into an outline by joining them with a slit."""
    P = np.asarray(P, float)
    for h in holes:
        h = np.asarray(h, float); h = h if area2(h) < 0 else h[::-1]; D = np.linalg.norm(P[:, None] - h[None], axis=2); i, j = np.unravel_index(D.argmin(), D.shape); P = np.concatenate([P[:i + 1], h[j:], h[:j + 1], P[i:]])
    return P
def prism(P, t, r=.006, holes=(), crease=30, back=True):
    """A shape sawn from a board of thickness t: outline in xy (any winding), centred on z = 0."""
    P = np.asarray(P, float); P = P if area2(P) > 0 else P[::-1]; holes = [np.asarray(h, float) for h in holes]; holes = [h if area2(h) < 0 else h[::-1] for h in holes]; out = []; T = t / 2; r = min(r, T * .9); co = cos(radians(crease))
    rims = []
    for Q in [P, *holes]:
        n = len(Q); I = inset(Q, r) if r > 0 else Q; e = np.roll(Q, -1, 0) - Q; l = np.linalg.norm(e, axis=1); en = np.c_[e[:, 1], -e[:, 0]] / np.maximum(l, 1e-12)[:, None]; run = np.r_[0, np.cumsum(l)]; v, nn, f, uv = [], [], [], []
        def nv(i, side): a, b = en[i - 1], en[i % n]; return unit(a + b) if a @ b > co else (b if side else a)
        for i in range(n):
            for w, k in ((i, 1), (i + 1, 0)):
                q, q2, m = Q[w % n], I[w % n], nv(w % n, k); v += [[*q, T - r], [*q, -T + r], [*q2, T], [*q2, -T]]; nn += [[*m, 0], [*m, 0], [0, 0, 1], [0, 0, -1]]; uv += [[run[i + 1 - k], T], [run[i + 1 - k], -T], [run[i + 1 - k], T + .01], [run[i + 1 - k], -T - .01]]
            a = i * 8; f += [[a, a + 1, a + 4], [a + 4, a + 1, a + 5]] + ([[a, a + 4, a + 2], [a + 4, a + 6, a + 2]] + ([[a + 1, a + 3, a + 5], [a + 5, a + 3, a + 7]] if back else []) if r > 0 else [])
        out.append(Mesh(v, nn, f, uv)); rims.append(I)
    F = bridge(rims[0], rims[1:]) if holes else rims[0]; tr = np.array(ears(F)); w, h = np.ptp(P, 0); uv = F if w >= h else F[:, ::-1]
    for z, sg in ((T, 1), (-T, -1)):
        if sg < 0 and not back: continue
        out.append(Mesh(np.c_[F, np.full(len(F), z)], np.tile([0, 0, sg], (len(F), 1)), tr if sg > 0 else tr[:, ::-1], uv + sg))
    m = join(out); m.seed[:] = R(); return clean(m)
def ngon(n, r, a0=0., squash=1.): a = np.linspace(0, TAU, n, endpoint=False) + a0; return np.c_[np.sin(a) * r, np.cos(a) * r * squash]
def rrect(w, h, r, n=4):
    out = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1): b = radians(a + 90 * k / n); out.append([cx + cos(b) * r, cy + sin(b) * r])
    return np.array(out)
def star(n, r0, r1, a0=0.): a = np.linspace(0, TAU, 2 * n, endpoint=False) + a0; r = np.where(np.arange(2 * n) % 2 == 0, r0, r1); return np.c_[np.sin(a) * r, np.cos(a) * r]
def heart(s=1., n=28): t = np.linspace(0, TAU, n, endpoint=False); return np.c_[16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t) + 2.5] * s / 32

# --- Cloth, leaves and straw -----------------------------------------------------------------
def grid(fn, nu, nv, size=None, thick=0., look=None):
    """A sheet: fn(u, v) -> points for arrays u, v in 0..1. size: metres along u and v for the grain. look: the side it should face. thick: give it a back."""
    U, W = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing="ij"); P = np.asarray(fn(U, W), float).reshape(nu + 1, nv + 1, 3)
    if size is None: size = (np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).mean(), np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1).mean())
    f = []
    for i in range(nu):
        for j in range(nv): p = i * (nv + 1) + j; q = p + nv + 1; f += [[p, q, p + 1], [p + 1, q, q + 1]]
    e = 1e-3; du = (np.asarray(fn(np.minimum(U + e, 1), W), float) - np.asarray(fn(np.maximum(U - e, 0), W), float)).reshape(-1, 3); dv = (np.asarray(fn(U, np.minimum(W + e, 1)), float) - np.asarray(fn(U, np.maximum(W - e, 0)), float)).reshape(-1, 3); n = np.cross(du, dv); l = np.linalg.norm(n, axis=1, keepdims=True); bad = l[:, 0] < 1e-12
    if bad.any(): sn = smooth_normals(P.reshape(-1, 3), np.array(f)); n = np.where(bad[:, None], sn, n / np.maximum(l, 1e-15))
    else: n = n / l
    m = clean(Mesh(P.reshape(-1, 3), n, f, np.c_[U.ravel() * size[0], W.ravel() * size[1]]))
    if look is not None: m.face(*look)
    if not thick: return m
    b = m.copy(); b.v = b.v - b.n * thick; b.n = -b.n; b.f = b.f[:, ::-1]; I = np.arange((nu + 1) * (nv + 1)).reshape(nu + 1, nv + 1); out = [m, b]
    for ring in (I[0, :], I[-1, ::-1], I[::-1, 0], I[:, -1]):
        v = np.r_[m.v[ring], b.v[ring]]; k = len(ring); f = []
        for i in range(k - 1): f += [[i, i + 1, i + k], [i + 1, i + k + 1, i + k]]
        q = Mesh(v, None, f, np.r_[m.uv[ring], b.uv[ring] + thick]); mid = m.v.mean(0); side = v[:k] - mid; q.n = -q.n if np.sum(q.n[:k] * side) < 0 else q.n; q.seed[:] = m.seed[0]; out.append(q)
    b.seed[:] = m.seed[0]; return join(out)
LEAVES = {  # outline as (along, half width) from the stalk to the tip
    "ivy": [(0, .06), (.26, .50), (1, 0)], "round": [(0, .12), (.48, .48), (1, .10)], "long": [(0, .05), (.30, .20), (.70, .15), (1, 0)], "petal": [(0, .10), (.45, .34), (.80, .36), (1, .16)], "blade": [(0, .10), (.5, .08), (1, 0)],
    "spruce": [(0, .03), (.13, .115), (.12, .070), (.27, .165), (.25, .100), (.42, .180), (.40, .100), (.57, .160), (.55, .085), (.72, .125), (.70, .060), (.86, .080), (.85, .035), (1, 0)]}
def leaves(P, D, N, size, shape="ivy", fold=.18, droop=.15, seeds=None, rib=True):
    """Many small leaves at once. P: stalks, D: directions, N: which way they face, size: lengths. rib: a fold down the middle (False: half the triangles)."""
    P, D, N = (np.atleast_2d(np.asarray(x, float)) for x in (P, D, N)); k = len(P); size = np.broadcast_to(np.asarray(size, float), (k,)); D = D / np.linalg.norm(D, axis=1, keepdims=True); X = np.cross(D, N); X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9); Z = np.cross(X, D)
    o = LEAVES[shape]; q = len(o); v, uv, nn = [], [], []
    col = (-1, 0, 1) if rib else (-1, 1); C = len(col)
    for a, w in o:
        for sd in col: v.append(P + D * (a * size)[:, None] + X * (sd * w * size)[:, None] + Z * ((abs(sd) * w * fold - droop * a * a) * size)[:, None]); uv.append(np.c_[a * size, sd * w * size]); m = Z - X * sd * fold * 1.6; nn.append(m)
    v, uv, nn = np.stack(v, 1).reshape(-1, 3), np.stack(uv, 1).reshape(-1, 2), np.stack(nn, 1).reshape(-1, 3); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); f = []
    for i in range(q - 1):
        for j in range(C - 1): a, b = i * C + j, i * C + C + j; f += [[a, a + 1, b + 1], [a, b + 1, b]]
    f = np.array(f); F = (f[None] + np.arange(k)[:, None, None] * q * C).reshape(-1, 3); sd = np.repeat(rng.random(k) if seeds is None else seeds, q * C); return clean(Mesh(v, nn, F, uv, seed=sd))
def straws(P, D, N, L, W, lift=.06, tips=4, k=None):
    """Bundles of straw lying on a surface: P roots, D downhill, N outwards, L lengths, W widths; tips stand off by `lift`."""
    P, D, N = (np.asarray(x, float) for x in (P, D, N)); n = len(P); L, W = (np.broadcast_to(np.asarray(x, float), (n,)) for x in (L, W)); X = np.cross(D, N); X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9); v, uv, nn, kk = [], [], [], []
    us = np.linspace(-.5, .5, tips); lift = np.broadcast_to(np.asarray(lift, float), (n,)); f = []; turn = (rng.random(n) < .5) * (tips % 2)   # which tips are the long ones
    for x in us: v.append(P + X * (x * W)[:, None]); uv.append(np.c_[x * W, np.zeros(n)]); nn.append(N); kk.append(np.full(n, .60))
    for i, x in enumerate(us):
        far = L * np.where((i + turn) % 2 == 1, rng.uniform(.86, 1.08, n), rng.uniform(.68, .84, n)); up = lift * rng.uniform(.7, 1.25, n); v.append(P + X * (x * W * 1.05)[:, None] + D * far[:, None] + N * up[:, None]); uv.append(np.c_[x * W, far]); nn.append(N * .92 + D * .30); kk.append(np.full(n, 1.10))
    q = len(us); v, uv, nn, kk = np.stack(v, 1).reshape(-1, 3), np.stack(uv, 1), np.stack(nn, 1).reshape(-1, 3), np.stack(kk, 1).ravel()
    for i in range(q - 1): f += [[i, i + 1, q + i], [i + 1, q + i + 1, q + i]]
    F = (np.array(f)[None] + np.arange(n)[:, None, None] * q * 2).reshape(-1, 3); uv = (uv + rng.uniform(0, 9, (n, 1, 2)) * [1, .6]).reshape(-1, 2); tone = np.repeat(rng.uniform(.90, 1.09, n), q * 2) * (1 if k is None else np.repeat(k, q * 2))
    return Mesh(v, nn / np.linalg.norm(nn, axis=1, keepdims=True), F, uv, k=kk * tone, seed=np.repeat(rng.random(n), q * 2))

# --- Putting it together ---------------------------------------------------------------------
_lib = None
def _ao():
    """The shade baker, compiled the first time it is needed."""
    global _lib
    if _lib is None:
        src = os.path.join(HERE, "ao.c"); so = os.path.join(tempfile.gettempdir(), f"props_ao_{int(os.path.getmtime(src))}_{os.getuid()}.so")
        if not os.path.exists(so): subprocess.check_call(["cc", "-O3", "-ffast-math", "-shared", "-fPIC", "-o", so + ".tmp", src, "-lm"]); os.replace(so + ".tmp", so)
        _lib = ctypes.CDLL(so)
    return _lib
def occlusion(v, f, p, n, samples=72, near=.22, far=2.2):
    v, p, n = (np.ascontiguousarray(x, np.float32) for x in (v, p, n)); f = np.ascontiguousarray(f, np.int32); out = np.zeros((len(p), 2), np.float32)
    if not len(f): return out
    P = lambda a: a.ctypes.data_as(ctypes.c_void_p)
    _ao().ao(P(v), len(v), P(f), len(f), P(p), P(n), len(p), samples, ctypes.c_float(near), ctypes.c_float(far), P(out)); return out

def caller():
    """Which line of the model's own file asked for this (for the PARTS=2 report)."""
    if os.environ.get("PARTS") != "2": return ""
    f = sys._getframe(2); l = []
    while f: 
        if os.path.basename(f.f_code.co_filename) not in ("build.py", "contextlib.py"): l.append(f"{os.path.basename(f.f_code.co_filename)[:-3]}:{f.f_lineno}")
        f = f.f_back
    return l[-1] + (" " + l[0] if len(l) > 1 else "")
class Clay(S.Part):
    home = "root"
    def add(s, shape, joint=None, k=.02, color=None): s.ops.append(("+", shape, joint or s.home, k, None if color is None else colour(color), None)); return s
    def paint(s, shape, color, soft=.01): s.paints.append((shape, colour(color), soft, None)); return s
class Build:
    def __init__(s, name, sd=None):
        s.name = name; s.joints = [("root", None, [0., 0., 0.])]; s.parts = []; s.meta = {"solids": [], "spots": {}}; s.warps = []; s.stack = [(np.eye(3), np.zeros(3), {})]; seed(sd if sd is not None else sum(map(ord, name)))
    @contextmanager
    def at(s, x=0, y=0, z=0, ry=0, rx=0, rz=0, k=1., **o):
        """Everything made inside is moved, turned (degrees) and scaled along; o: defaults for add(), such as joint= or group=."""
        M, t, d = s.stack[-1]; A = rot(rx, ry, rz).astype(float) * k; s.stack.append((M @ A, M @ np.array([x, y, z], float) + t, {**d, **o})); yield s; s.stack.pop()
    def put(s, p):
        """A local point in model space."""
        M, t, _ = s.stack[-1]; return M @ np.array(p, float) + t
    # Skeleton, colliders and named places
    def joint(s, name, parent, pos): s.joints.append((name, parent or "root", [float(x) for x in s.put(pos)])); return s
    def pivot(s, name): return next(j[2] for j in s.joints if j[0] == name)
    def turned(s): M = s.stack[-1][0]; return atan2(M[0, 2], M[2, 2]), float(np.linalg.norm(M[:, 1]))
    def spot(s, name, x, y, z, yaw=0., joint=None): x, y, z = s.put((x, y, z)); s.meta["spots"][name] = [round(float(q), 3) for q in (x, y, z, yaw + s.turned()[0])] + ([joint] if joint else []); return s
    def circle(s, x, z, r, y0, y1, **o): (x, y0, z), (_, y1, _), r = s.put((x, y0, z)), s.put((x, y1, z)), r * s.turned()[1]; s.meta["solids"].append(dict(x=round(float(x), 3), z=round(float(z), 3), r=round(float(r), 3), y0=round(float(y0), 3), y1=round(float(y1), 3), **o)); return s
    def solid(s, x, z, hx, hz, y0, y1, yaw=0., **o): a, k = s.turned(); (x, y0, z), (_, y1, _), hx, hz, yaw = s.put((x, y0, z)), s.put((x, y1, z)), hx * k, hz * k, yaw + a; s.meta["solids"].append(dict(x=round(float(x), 3), z=round(float(z), 3), hx=round(float(hx), 3), hz=round(float(hz), 3), yaw=round(float(yaw), 4), y0=round(float(y0), 3), y1=round(float(y1), 3), **o)); return s
    # Geometry
    def add(s, mesh, kind="plain", color="#ffffff", joint=None, gloss=0., trans=0., accent=0., group=None, vary=0., ao=None, shade=None, flex=None):
        """color: one colour, or fn(points, normals) -> colours. vary: random lighter or darker. shade: darkens its neighbours."""
        if isinstance(mesh, (list, tuple)): mesh = join(mesh)
        if not len(mesh.v): return s
        M, t, d = s.stack[-1]; joint, group, shade = joint or d.get("joint", "root"), group or d.get("group", "base"), d.get("shade", True) if shade is None else shade; ao = d.get("ao", 1.) if ao is None else ao
        if callable(color): mesh = mesh.copy().paint(color); color = "#ffffff"
        if len(s.stack) > 1: k = np.linalg.norm(M[:, 0]); mesh = mesh.copy(); mesh.v = mesh.v @ M.T + t; mesh.n = mesh.n @ M.T / k; mesh.x = mesh.x * k
        k = 1 + rng.uniform(-vary, vary) if vary else 1.
        if flex is not None: mesh.flex(flex)
        s.parts.append(dict(m=mesh, kind=kind, color=color, joint=joint, gloss=gloss, trans=trans, accent=accent, group=group, k=k, ao=ao, shade=shade, src=caller())); return s
    def clay(s, color, tris=1200, res=72, kind="plain", soft=.05, joint=None, agg=3, **o):
        """A soft part made with the shapes of sculpt.py (S.ball, S.limb, S.box ...): p = m.clay(...); p.add(shape, k=.1). agg: 3 careful .. 9 really down to `tris`."""
        if not hasattr(s, "sm"): s.sm = S.Model(s.name)
        M, t, d = s.stack[-1]; p = Clay(s.sm, "clay", color, tris, res, kind, 0, 0, 0, "base", soft, 1); p.home = joint or d.get("joint", "root"); p.agg = agg
        s.parts.append(dict(clay=p, at=(M, t), kind=kind, joint=None, color=None, k=1., **{**dict(gloss=0., trans=0., accent=0., group=d.get("group", "base"), ao=d.get("ao", 1.), shade=d.get("shade", True)), **o})); return p
    def warp(s, fn):
        """Make the whole thing crooked: fn(points) -> points. Joints and spots go along."""
        s.warps.append(fn); return s
    def build(s, path=None, ground=0., near=.22, far=2.2, samples=72, aomin=.14, power=1., quiet=False):
        names = [j[0] for j in s.joints]; out = []
        for p in s.parts:
            if "clay" in p:
                s.sm.joints = s.joints; q = p["clay"]; d = s.sm.mesh(q, float(np.max(q.bounds()[1] - q.bounds()[0]))); m = boxuv(Mesh(d["v"], d["n"], d["f"], c=p["tint"](d["v"], d["n"], d["col"]) if p.get("tint") else d["col"])); W = tuple(np.pad(a, ((0, 0), (0, 4 - a.shape[1])))[m.src] for a in (d["bone"], d["w"])); M, t = p["at"]; m.v = m.v @ M.T + t; m.n = m.n @ M.T / np.linalg.norm(M[:, 0])
                if p.get("flex") is not None: m.flex(p["flex"])
            else: m = p["m"]; W = None
            c = p["color"]; N = len(m.v); base = np.broadcast_to(np.asarray(c(m.v, m.n) if callable(c) else colour(c), float), (N, 3)) if c is not None else np.ones((N, 3))
            col = base if m.c is None else np.where(np.isnan(m.c), base, m.c); col = np.clip(col * (m.k * p["k"])[:, None] ** .6, 0, 1); acc = np.full(N, float(p["accent"])); acc = acc if m.acc is None else np.where(np.isnan(m.acc), acc, m.acc)
            if W is None:
                j = p["joint"]; w = {j: np.ones(N)} if isinstance(j, str) else (j.weights(m.v) if hasattr(j, "weights") else j(m.v)); G = np.zeros((N, len(names)))
                for k, x in w.items(): G[:, names.index(k)] = x
                top = np.argsort(-G, 1, kind="stable")[:, :4]; top = np.pad(top, ((0, 0), (0, 4 - top.shape[1]))); ww = np.take_along_axis(G, top, 1) if len(names) >= 4 else np.pad(np.take_along_axis(G, top[:, :min(4, len(names))], 1), ((0, 0), (0, 4 - min(4, len(names))))); ww = ww / ww.sum(1, keepdims=True); wi = np.round(ww * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); top = np.where(wi > 0, top, 0); W = (top, wi)
            m = m.copy()
            for fn in s.warps: m.bend(fn)
            f = m.f; fn = np.cross(m.v[f[:, 1]] - m.v[f[:, 0]], m.v[f[:, 2]] - m.v[f[:, 0]]); bad = np.sum(fn * m.n[f].sum(1), 1) < 0; f = np.where(bad[:, None], f[:, ::-1], f); out.append(dict(m=m, f=f, col=col, acc=acc, W=W, p=p))
        for fn in s.warps:
            s.joints = [(a, b, [float(x) for x in fn(np.array([c]))[0]]) for a, b, c in s.joints]
            for k, q in s.meta["spots"].items(): q[:3] = [round(float(x), 3) for x in fn(np.array([q[:3]]))[0]]
        # Shade: everything visible at once darkens everything else
        occ = [o for o in out if o["p"]["shade"] and o["p"]["group"] in ("base", "near")]; o0 = np.cumsum([0] + [len(o["m"].v) for o in occ]); BV = np.concatenate([o["m"].v for o in occ] or [np.zeros((0, 3))]); BF = np.concatenate([o["f"] + o0[i] for i, o in enumerate(occ)] or [np.zeros((0, 3), int)])
        if ground is not None: g = 60.; k = len(BV); BV = np.r_[BV, [[-g, ground, -g], [g, ground, -g], [g, ground, g], [-g, ground, g]]]; BF = np.r_[BF, [[k, k + 1, k + 2], [k, k + 2, k + 3]]]
        order = sorted(range(len(out)), key=lambda i: (["base", "near", "far", "glass"].index(out[i]["p"]["group"]) if out[i]["p"]["group"] in ("base", "near", "far", "glass") else 9, out[i]["p"]["group"]))
        A = {k: [] for k in ("v", "n", "c", "b", "w", "m", "uv", "f")}; groups = {}; vo = io = 0; mf = max(1e-6, max(float(o["m"].x.max(initial=0)) for o in out))
        shade = occlusion(BV, BF, np.concatenate([o["m"].v for o in out]), np.concatenate([o["m"].n for o in out]), samples, near, far); so = np.cumsum([0] + [len(o["m"].v) for o in out])
        for i in order:
            o = out[i]; m, p = o["m"], o["p"]; q = shade[so[i]:so[i + 1]]; a = np.clip((1 - .66 * q[:, 0]) * (1 - .86 * np.maximum(0, q[:, 1] - .03)), 0, 1) ** power; a = np.clip(1 + (np.clip(a, aomin, 1) - 1) * p["ao"], 0, 1); N = len(m.v)
            g = groups.setdefault(p["group"], [io, 0]); A["f"].append((o["f"] + vo).ravel()); g[1] += o["f"].size; io += o["f"].size; vo += N; A["v"].append(m.v); A["n"].append(m.n); A["c"].append(np.c_[o["col"], a]); A["b"].append(o["W"][0]); A["w"].append(o["W"][1]); A["uv"].append(np.c_[m.uv, m.seed, o["acc"]])
            A["m"].append(np.c_[m.x / mf, np.broadcast_to(np.asarray(p["gloss"], float), (N,)), np.full(N, p["trans"]), np.full(N, KIND[p["kind"]] / 255)])
        A = {k: np.concatenate(x) for k, x in A.items()}; P = A["v"]; assert len({len(A[k]) for k in A if k != "f"}) == 1, "parts and weights do not match"; lo, hi = P.min(0), P.max(0); sc = float((hi - lo).max()); n = len(P); I = A["f"]
        q16 = np.c_[np.round((P - lo) / sc * 65535), np.zeros(n)].astype(np.uint16); n8 = np.c_[np.round(A["n"] * 127), np.zeros(n)].astype(np.int8); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
        ul = A["uv"][:, :2].min(0); us = max(1e-6, float(np.ptp(A["uv"][:, :2], 0).max())); uv = np.c_[(A["uv"][:, :2] - ul) / us, np.clip(A["uv"][:, 2:], 0, 1)]; uv[:, 2] = np.round(uv[:, 2] * 255) / 255; uv = np.round(uv * 65535).astype(np.uint16)
        secs = dict(position=q16.astype("<u2"), normal=n8, color=u8(A["c"]), bone=A["b"].astype(np.uint8), weight=A["w"].astype(np.uint8), mat=u8(A["m"]), uv=uv.astype("<u2"), index=I.astype("<u4" if n > 65535 else "<u2"))
        s.meta = {k: v for k, v in s.meta.items() if v}; body = b""; head = dict(name=s.name, count=n, index=len(I), lo=[round(float(x), 5) for x in lo], scale=sc, fur=round(mf, 4) if mf > 1e-5 else 0, uv=[round(float(ul[0]), 5), round(float(ul[1]), 5), us], joints=[[a, b, [round(x, 4) for x in c]] for a, b, c in s.joints], eyes=[], groups=groups, meta=s.meta, sections={})
        for k, a in secs.items():
            if k in ("position", "index", "uv"):
                a = a.reshape(len(a), -1); d = np.diff(a.astype(np.int64), axis=0, prepend=0); a = (d & (0xffff if a.dtype.itemsize == 2 else 0xffffffff)).astype(a.dtype)
            raw = a.reshape(len(a), -1).view(np.uint8); head["sections"][k] = [len(body), raw.shape[1], str(a.dtype).lstrip("<")]; body += raw.T.tobytes()
        hj = json.dumps(head, separators=(",", ":")).encode(); blob = zlib.compress(struct.pack("<I", len(hj)) + hj + body, 9); path = path or os.path.join(ROOT, "public", "models", s.name + ".mdl"); os.makedirs(os.path.dirname(path), exist_ok=True); open(path + ".tmp", "wb").write(blob); os.replace(path + ".tmp", path)
        if os.environ.get("PARTS"):
            c = {}
            for o in out: k = (o["p"]["group"], o["p"]["kind"]); c[k] = c.get(k, 0) + len(o["f"])
            print("  " + ", ".join(f"{a}/{b} {n}" for (a, b), n in sorted(c.items(), key=lambda x: -x[1])))
            if os.environ["PARTS"] == "2":
                c = {}
                for o in out: k = o["p"]["kind"] + " " + o["p"].get("src", "clay"); c[k] = c.get(k, 0) + len(o["f"])
                print("\n".join(f"  {n:6d} {k}" for k, n in sorted(c.items(), key=lambda x: -x[1])[:45]))
        if not quiet: print(f"{s.name}: {n} verts, {len(I) // 3} tris ({', '.join(f'{k} {v[1] // 3}' for k, v in groups.items())}), {len(s.joints)} joints, {len(blob) / 1024:.0f} KB, size {np.round(hi - lo, 2)}, from {np.round(lo, 2)}")
        return s
