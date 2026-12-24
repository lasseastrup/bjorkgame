"""Arranger's helpers: pads with real voice leading, arpeggios, runs, glissandi, doublings."""
import numpy as np

from .score import Line, Note, dyn
from .theory import SCALES, _pc, chord_at, scale_notes, voice_lead


def points(piece, v):
    """Dynamics as [(bar, 'p'), ...] -> [(beat, value)], or a single mark."""
    if isinstance(v, list):
        return [((b - 1) * piece.beats, dyn(x)) for b, x in v]
    return v


def melody_of(piece, *names):
    """beat -> highest sounding MIDI note of the given parts (or None)."""
    ns = sorted((n for k in names for ln in piece.parts[k].lines for n in ln.notes), key=lambda n: n.t)
    T = np.array([n.t for n in ns])

    def f(t):
        i = np.searchsorted(T, t + 1e-6)
        best = None
        for n in ns[max(0, i - 8):i]:
            if n.t <= t < n.end and (best is None or n.m > best):
                best = n.m
        return best
    return f


def pad(piece, names, seq, lo, hi, v='p', melody=None, bass=None, passing=True, hold=True, centre=None, spread=9,
        loop=False, art=None, gain=0.0, stac=False, avoid=(), key=None):
    """Sustained harmony for `names` (lowest voice first; Part objects or names)."""
    parts = [piece.parts[n] if isinstance(n, str) else n for n in names]
    vs = voice_lead(seq, len(parts), lo, hi, melody=melody, bass=bass, spread=spread, centre=centre, loop=loop,
                     avoid=avoid)
    sc = _scale_at(piece, key)
    pts = points(piece, v)
    for i, p in enumerate(parts):
        out = []
        for k, ((t, d, c), voi) in enumerate(zip(seq, vs)):
            m = voi[i]
            if hold and out and out[-1][2] == m and abs(out[-1][0] + out[-1][1] - t) < 1e-6:
                out[-1][1] += d
                continue
            out.append([t, d, m])
        if passing:
            out = _passing(out, sc, seq, [f for f in (melody, *avoid) if f], vs, i)
        p.line([(t, d, m, dict(art=art, gain=gain, stac=stac)) for t, d, m in out], pts)
    return vs


def _scale_at(piece, key=None):
    """beat -> pitch classes of the scale; meta['key'] is one key or [(bar, key), ...]."""
    key = key or piece.meta.get('key', ('D', 'major'))
    ks = key if isinstance(key, list) else [(1, key)]
    ks = [((b - 1) * piece.beats, {(_pc(k[0]) + i) % 12 for i in SCALES[k[1]]}) for b, k in ks]
    return lambda t: [s for b, s in ks if b <= t + 1e-6][-1]


def _passing(ns, sc, seq, melody, vs, i):
    """Fill thirds with a passing note on the last beat: inner voices that go somewhere."""
    out = []
    for a, b in zip(ns, ns[1:] + [None]):
        if b is None or abs(a[0] + a[1] - b[0]) > 1e-6 or a[1] < 2 or abs(b[2] - a[2]) not in (3, 4):
            out.append(a)
            continue
        t = a[0] + a[1] - 1
        c = [m for m in range(min(a[2], b[2]) + 1, max(a[2], b[2])) if m % 12 in sc(t)]
        ch = chord_at(seq, t)
        c.sort(key=lambda m: (m % 12 not in ch.pcs, abs(m - (a[2] + b[2]) / 2)))
        good = None
        for m in c:
            if any(abs(f(t + b) - m) in (1, 11, 13) for f in melody for b in (.05, .55) if f(t + b) is not None):
                continue
            k = [j for j, (tt, dd, _) in enumerate(seq) if tt <= t < tt + dd]
            if k and any(abs(x - m) == 1 for j, x in enumerate(vs[k[0]]) if j != i):
                continue
            good = m
            break
        if good is None:
            out.append(a)
        else:
            out += [[a[0], a[1] - 1, a[2]], [t, 1.0, good]]
    return out


def stack(chord, lo, n=8, bass=True, span=None):
    """Chord tones upwards from `lo`; the first one is the bass note if wanted."""
    out = []
    m = lo
    if bass:
        while m % 12 != chord.bass:
            m += 1
        out.append(m)
        m += 1
    while len(out) < n:
        if m % 12 in chord.pcs and (not out or m - out[-1] >= 2):
            out.append(m)
        m += 1
    return out


def arp(part, seq, lo, fig, step=0.5, v='p', gain=0.0, bass=True, tilt=0.0, dur=None, skipfirst=0, melody=None):
    """Broken chords. `fig` lists indices into the chord's stack; '-' rests; a tuple is a chord."""
    pts = points(part.piece, v)
    out = [[] for _ in range(4)]
    for t, d, c in seq:
        s = stack(c, lo, 12, bass)
        k = int(round(d / step))
        for i in range(k):
            f = fig[i % len(fig)]
            if f == '-' or i < skipfirst:
                continue
            for j, q in enumerate(f if isinstance(f, tuple) else (f,)):
                m = s[q]
                if melody:
                    x = melody(t + i * step + 0.01)
                    if x is not None and abs(x - m) in (1, 13):
                        continue
                out[j].append((t + i * step, dur or step, m, dict(gain=gain + tilt * q)))
    for o in out:
        if o:
            part.line(o, pts)


def bassline(part, seq, lo, hi, v='mp', art=None, rhythm=None, gain=0.0):
    """Roots (or slash basses) moving by the nearest octave inside lo..hi."""
    out, last = [], (lo + hi) / 2 - 3
    for t, d, c in seq:
        opts = [m for m in range(lo, hi + 1) if m % 12 == c.bass]
        m = min(opts, key=lambda x: abs(x - last) + 0.15 * abs(x - (lo + hi) / 2))
        last = m
        if rhythm:
            for b, l in rhythm:
                if b < d:
                    out.append((t + b, min(l, d - b), m, dict(art=art, gain=gain)))
        else:
            out.append((t, d, m, dict(art=art, gain=gain)))
    part.line(out, points(part.piece, v))
    return out


def offbeats(part, seq, voices, beats, length=0.5, v='p', art=None, stac=True, gain=0.0):
    """Short chords on the given beats of every chord. voices: list of tuples from voice_lead()."""
    n = len(voices[0])
    for i in range(n):
        out = []
        for (t, d, c), vo in zip(seq, voices):
            for b in beats:
                if b < d - 1e-6:
                    out.append((t + b, length, vo[i], dict(art=art, stac=stac, gain=gain)))
        part.line(out, points(part.piece, v))


def gliss(part, bar, beat, length, lo, hi, scale=('D', 'major'), v0='p', v1='f', gain=-3.0, curve=1.15):
    """Harp glissando between two MIDI pitches (either direction), arriving at beat + length."""
    ms = scale_notes(scale[0], scale[1], min(lo, hi), max(lo, hi))
    if hi < lo:
        ms = ms[::-1]
    t0 = (bar - 1) * part.piece.beats + beat
    k = len(ms)
    ln = Line(v0)
    a, b = dyn(v0), dyn(v1)
    ln.pts = [(-1e9, a), (t0, a), (t0 + length, b)]
    for i, m in enumerate(ms):
        x = (i / k) ** (1 / curve)
        ln.notes.append(Note(t0 + length * x, 0.4, m, gain=gain))
    part.lines.append(ln)
    return ln


def run(part, bar, beat, length, a, b, scale=('D', 'major'), v0='mp', v1='f', n=None, gain=0.0, stac=False, art=None,
        accel=1.0):
    """A scale run from a towards b (b itself is NOT played: it is the arrival note)."""
    ms = scale_notes(scale[0], scale[1], min(a, b), max(a, b))
    if b < a:
        ms = ms[::-1]
    if ms and ms[-1] == b:
        ms = ms[:-1]
    if n:
        ms = ms[-n:]
    t0 = (bar - 1) * part.piece.beats + beat
    k = len(ms)
    ln = Line(v0)
    ln.pts = [(-1e9, dyn(v0)), (t0, dyn(v0)), (t0 + length, dyn(v1))]
    ts = [t0 + length * (i / k) ** (1 / accel) for i in range(k + 1)]
    for i, m in enumerate(ms):
        ln.notes.append(Note(ts[i], ts[i + 1] - ts[i], m, art, stac=stac, gain=gain))
    part.lines.append(ln)
    return ln


def copy(src, dst, tr=0, bars=None, gain=0.0, art=None, v=None):
    """Double a part (whole or a range of bars) at another octave or instrument."""
    B = src.piece.beats
    a, b = ((bars[0] - 1) * B, bars[1] * B) if bars else (-1e9, 1e9)
    lo, hi = -1e9, 1e9
    from .patches import PATCH
    if dst.patch in PATCH:
        lo, hi = PATCH[dst.patch]['range']
    for ln in list(src.lines):
        new = Line('mf')
        new.pts = list(ln.pts) if v is None else [(-1e9, dyn(v))]
        for n in ln.notes:
            if a - 1e-6 <= n.t < b - 1e-6 and lo <= n.m + tr <= hi:
                new.notes.append(Note(n.t, n.d, n.m + tr, art or (None if dst.patch != src.patch else n.art), n.acc,
                                      n.stac, n.det, n.breath, n.trem, n.grace, n.gain + gain))
        if new.notes:
            dst.lines.append(new)


def swellpad(part, notes, bar, beats, v0, v1, art=None):
    """Hold a chord with a hairpin."""
    B = part.piece.beats
    t = (bar - 1) * B
    for m in notes:
        ln = Line(v0)
        ln.pts = [(-1e9, dyn(v0)), (t, dyn(v0)), (t + beats, dyn(v1))]
        ln.notes.append(Note(t, beats, m, art))
        part.lines.append(ln)
