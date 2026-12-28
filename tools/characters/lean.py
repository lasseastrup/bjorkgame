"""Makes a finished figure light to draw. Nothing of it can be seen.

1. The triangles are put in such an order that a graphics card can use every corner again while it still remembers it
   (before: 1.7 corners worked out for each triangle, after: 0.7), and the corners in the order they are used.
2. A second, coarse list of triangles on the same corners: a quarter of them, never further from the real surface than one
   hundredth of the size of the figure. The game uses it for everybody who is small in the picture, and for all shadows.

    python tools/characters/lean.py public/models/hero.mdl public/models/muffin.mdl ...     (or: --figures, for all of them)

sculpt.py does the same when it saves a figure, so this only has to be run for older files. Running it twice changes nothing."""
import ctypes as c, glob, json, os, struct, sys, zlib
import numpy as np
import meshoptimizer as mo
from meshoptimizer._loader import lib

RATIO, ERROR = 0.25, 0.010
DELTA = ("position", "index", "uv", "coarse")
_simplify = lib.meshopt_simplifyWithAttributes  # (the package forgets to say what this one takes)
_u, _f, _n = c.POINTER(c.c_uint), c.POINTER(c.c_float), c.c_size_t
_simplify.argtypes = [_u, _u, _n, _f, _n, _n, _f, _n, _f, _n, c.c_void_p, _n, c.c_float, c.c_uint, _f]; _simplify.restype = _n


def read(path):
    raw = zlib.decompress(open(path, "rb").read()); n = struct.unpack("<I", raw[:4])[0]
    head = json.loads(raw[4:4 + n]); body = raw[4 + n:]; secs = {}
    for k, (off, stride, t) in head["sections"].items():
        t = np.dtype(t); rows = head["index"] if k == "index" else head["coarse"]["index"] if k == "coarse" else head["count"]
        a = np.frombuffer(body, np.uint8, rows * stride, off).reshape(stride, rows).T.copy().reshape(-1).view(t).reshape(rows, -1)
        if k in DELTA: a = (np.cumsum(a.astype(np.int64), 0) & (2 ** (8 * t.itemsize) - 1)).astype(t)
        secs[k] = a
    return head, secs


def pack(head, secs):
    """The file: a short description, and then every column by itself, because that compresses far better."""
    body = b""; head["sections"] = {}
    for k, a in secs.items():
        a = a.reshape(len(a), -1)
        if k in DELTA: a = (np.diff(a.astype(np.int64), axis=0, prepend=0) & (2 ** (8 * a.dtype.itemsize) - 1)).astype(a.dtype)
        raw = np.ascontiguousarray(a).view(np.uint8).reshape(len(a), -1)
        head["sections"][k] = [len(body), raw.shape[1], str(a.dtype).lstrip("<")]; body += raw.T.tobytes()
    hj = json.dumps(head, separators=(",", ":")).encode()
    return zlib.compress(struct.pack("<I", len(hj)) + hj + body, 9)


def order(I, n):
    out = np.zeros_like(I); mo.optimize_vertex_cache(out, I, len(I), n); return out


def fewer(I, P, A, how):
    """A quarter of the triangles, or as many as it takes to stay within the error."""
    out, p = np.zeros_like(I), lambda a, t: a.ctypes.data_as(t)
    k = _simplify(p(out, _u), p(I, _u), len(I), p(P, _f), len(P), P.strides[0], p(A, _f), A.strides[0], p(how, _f), len(how), None, int(len(I) * RATIO) // 3 * 3, ERROR, 0, None)
    return out[:k].copy()


def lean(head, secs):
    I = secs["index"][:, 0].astype(np.uint32); n = head["count"]
    P = (secs["position"][:, :3].astype(np.float32) / 65535).copy(order="C")
    A = np.concatenate([secs["normal"][:, :3].astype(np.float32) / 127, secs["color"][:, :3].astype(np.float32) / 255, secs["mat"][:, :1].astype(np.float32) / 255], 1).copy(order="C")
    how = np.array([0.35] * 3 + [0.8] * 3 + [0.6], np.float32)  # turned surfaces, colours and the length of the fur count as distance, too
    J, groups, at = [], {}, 0
    for name, (s, k) in head["groups"].items():
        I[s:s + k] = order(I[s:s + k].copy(), n)
        few = fewer(I[s:s + k].copy(), P, A, how)
        J.append(order(few, n)); groups[name] = [at, len(few)]; at += len(few)
    J = np.concatenate(J)
    # The corners in the order in which they are used
    first = np.full(n, len(I) + 1, np.int64); u, f = np.unique(I, return_index=True); first[u] = f
    old = np.argsort(first, kind="stable"); new = np.empty(n, np.int64); new[old] = np.arange(n)
    t = secs["index"].dtype
    for k in secs:
        if k not in ("index", "coarse"): secs[k] = secs[k][old]
    secs["index"] = new[I].astype(t)[:, None]; secs["coarse"] = new[J].astype(t)[:, None]
    head["coarse"] = dict(index=len(J), groups=groups)
    return head, secs


def misses(I, n, size=16):
    """How many corners have to be worked out for each triangle, when the card remembers the last sixteen."""
    seen = np.full(n, -10 ** 9, np.int64); t = 0
    for v in I:
        if t - seen[v] > size: seen[v] = t; t += 1
    return t * 3 / len(I)


if __name__ == "__main__":
    files = sys.argv[1:]
    if files == ["--figures"]:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
        files = [f for f in sorted(glob.glob(f"{root}/public/models/*.mdl")) if os.path.exists(f"{root}/tools/characters/{os.path.basename(f)[:-4]}.py")]
    for f in files:
        head, secs = read(f); was = os.path.getsize(f)
        if "coarse" in head: print(f"{head['name']}: is lean already"); continue
        a = misses(secs["index"][:, 0], head["count"]); lean(head, secs); b = misses(secs["index"][:, 0], head["count"])
        blob = pack(head, secs); open(f, "wb").write(blob)
        print(f"{head['name']}: {head['index'] // 3} triangles, coarse {head['coarse']['index'] // 3}; {a:.2f} -> {b:.2f} corners each; {was / 1024:.0f} -> {len(blob) / 1024:.0f} KB")
