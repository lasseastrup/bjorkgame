"""Chords, scales and voice leading."""
from fractions import Fraction
import re
from functools import lru_cache
from itertools import combinations

import numpy as np

from .pitch import _PC

QUAL = {
    '': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'dim': (0, 3, 6), 'aug': (0, 4, 8),
    '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11),
    'm7': (0, 3, 7, 10), 'mmaj7': (0, 3, 7, 11), 'dim7': (0, 3, 6, 9), 'm7b5': (0, 3, 6, 10),
    'sus4': (0, 5, 7), 'sus2': (0, 2, 7), '7sus4': (0, 5, 7, 10), 'add9': (0, 4, 7, 2),
    'madd9': (0, 3, 7, 2), '9': (0, 4, 7, 10, 2), 'maj9': (0, 4, 7, 11, 2), 'm9': (0, 3, 7, 10, 2),
    '9sus4': (0, 5, 7, 10, 2), '13': (0, 4, 7, 10, 9), '7b9': (0, 4, 7, 10, 1), '69': (0, 4, 7, 9, 2),
    'maj7#11': (0, 4, 7, 11, 6), 'm11': (0, 3, 7, 10, 5), '7#5': (0, 4, 8, 10), '7b5': (0, 4, 6, 10),
    'maj13': (0, 4, 7, 11, 9),
}
SCALES = {
    'major': (0, 2, 4, 5, 7, 9, 11), 'minor': (0, 2, 3, 5, 7, 8, 10), 'harm': (0, 2, 3, 5, 7, 8, 11),
    'dorian': (0, 2, 3, 5, 7, 9, 10), 'lydian': (0, 2, 4, 6, 7, 9, 11), 'mixo': (0, 2, 4, 5, 7, 9, 10),
    'penta': (0, 2, 4, 7, 9), 'mpenta': (0, 3, 5, 7, 10), 'whole': (0, 2, 4, 6, 8, 10),
    'chrom': tuple(range(12)), 'melmin': (0, 2, 3, 5, 7, 9, 11),
}


class Chord:
    __slots__ = ('name', 'root', 'pcs', 'bass', 'qual')

    def __init__(self, name):
        m = re.match(r'^([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?$', name)
        if not m or m.group(2) not in QUAL:
            raise ValueError(f'unknown chord {name}')
        self.name = name
        self.root = _pc(m.group(1))
        self.qual = m.group(2)
        self.pcs = [(self.root + i) % 12 for i in QUAL[m.group(2)]]
        self.bass = _pc(m.group(3)) if m.group(3) else self.root

    @property
    def all(self):
        return self.pcs if self.bass in self.pcs else self.pcs + [self.bass]

    def third(self):
        q = QUAL[self.qual]
        return (self.root + q[1]) % 12 if q[1] in (3, 4) else None

    def tones(self, lo, hi, omit=()):
        """All chord tones from lo to hi (MIDI)."""
        return [m for m in range(lo, hi + 1) if m % 12 in self.pcs and m % 12 not in omit]

    def __repr__(self):
        return self.name


def _pc(s):
    return (_PC[s[0]] + (s[1:] == '#') - (s[1:] == 'b')) % 12


def chords(text, beats, start=0.0):
    """'D | G A | Bm:2 A:1' -> [(beat, length, Chord)] ; bars are divided equally unless told."""
    out = []
    t = start
    for bar in text.replace('\n', ' ').split('|'):
        toks = bar.split()
        if not toks:
            continue
        given = [float(Fraction(x.split(':')[1])) if ':' in x else None for x in toks]
        free = [g for g in given if g is None]
        rest = beats - sum(g for g in given if g is not None)
        each = rest / len(free) if free else 0
        used = 0
        for x, g in zip(toks, given):
            d = g if g is not None else each
            name = x.split(':')[0]
            if name == '%':
                p = out[-1]
                out[-1] = (p[0], p[1] + d, p[2])
            else:
                out.append((t + used, d, Chord(name)))
            used += d
        assert abs(used - beats) < 1e-6, f'bar "{bar}" has {used} beats'
        t += beats
    return out


def chord_at(seq, beat):
    for t, d, c in reversed(seq):
        if beat >= t - 1e-6:
            return c
    return seq[0][2]


def scale_notes(root, kind, lo, hi):
    pcs = {(_pc(root) + i) % 12 for i in SCALES[kind]}
    return [m for m in range(lo, hi + 1) if m % 12 in pcs]


def nearest(pc, target):
    """The octave of pitch class `pc` closest to MIDI `target`."""
    b = target - (target - pc) % 12
    return b if target - b <= 6 else b + 12


@lru_cache(maxsize=None)
def _voicings(pcs, third, n, lo, hi, spread):
    """All ascending n-note voicings out of the pitch classes inside [lo, hi]."""
    pool = [m for m in range(lo, hi + 1) if m % 12 in pcs]
    need = set(pcs[:4])
    out = []
    for v in combinations(pool, n):
        gaps = np.diff(v)
        if len(gaps) and (gaps.max() > spread or gaps.min() < 2):
            continue
        have = {x % 12 for x in v}
        miss = need - have
        # completeness: third first, then seventh; the fifth may be missing
        cost = 0.0
        if third is not None and third not in have:
            cost += 9
        if len(pcs) > 3 and pcs[3] in miss:
            cost += 5
        if pcs[0] in miss:
            cost += 2.0
        if len(pcs) > 2 and pcs[2] in miss:
            cost += 1.0
        if third is not None and sum(x % 12 == third for x in v) > 1:
            cost += 3
        if len(pcs) > 3 and sum(x % 12 == pcs[3] for x in v) > 1:
            cost += 4
        if len(v) > 1 and v[0] < 52 and v[1] - v[0] < 5:
            cost += 4                                       # no thirds down in the mud
        cost += 9 * sum(b - a == 13 for a, b in combinations(v, 2))       # minor ninths bite
        out.append((v, cost))
    return out


def voice_lead(seq, n, lo, hi, melody=None, bass=None, spread=9, centre=None, loop=False,
               common=1.2, avoid_unison=True, avoid=()):
    """Smoothest voicings through a chord sequence (dynamic programming).

    seq: [(beat, length, Chord)] ; melody / bass: functions beat -> MIDI or None.
    Costs: distance moved, incompleteness, parallel fifths and octaves (also against melody
    and bass), voices above the melody, drifting away from `centre`.
    Returns a list of tuples, lowest voice first.
    """
    centre = centre if centre is not None else (lo + hi) / 2
    cands = []
    for t, d, c in seq:
        # every other line that sounds during this chord, and for how long
        near = {}
        for f in list(avoid) + ([melody] if melody else []):
            for b in np.arange(t, t + d - 1e-6, 0.5):
                x = f(b + 0.01)
                if x is not None:
                    near[x] = near.get(x, 0) + 0.5
        pcs = tuple(c.pcs)
        cs = _voicings(pcs, c.third(), n, lo, hi, spread)
        mel = melody(t + 0.01) if melody else None
        r = []
        for v, cost in cs:
            k = cost + 0.12 * abs(sum(v) / n - centre)
            if mel is not None:
                if v[-1] > mel:
                    k += 6 + (v[-1] - mel)
                elif v[-1] == mel and avoid_unison:
                    k += 2
                elif mel - v[-1] == 1:
                    k += 12
            for x, w in near.items():
                k += sum(min(w, 2) * 5 for y in v if abs(x - y) in (1, 13))
            r.append((k, v))
        r.sort(key=lambda x: x[0])
        cands.append(r[:260])
        assert r, f'no voicing for {c} in {lo}..{hi}'

    def outer(t):
        m = melody(t + 0.01) if melody else None
        b = bass(t + 0.01) if bass else None
        return m, b

    def trans(A, B, ta, tb):
        """Cost matrix of moving from voicings A to voicings B."""
        a = np.array([v for _, v in A], float)[:, None, :]
        b = np.array([v for _, v in B], float)[None, :, :]
        d = b - a
        cost = np.abs(d).sum(2) * 0.55 + (np.abs(d) ** 2).sum(2) * 0.05
        cost -= common * (d == 0).sum(2) * 0.5
        # parallels between inner voices
        for i in range(n):
            for j in range(i + 1, n):
                ia = (a[..., j] - a[..., i]) % 12
                ib = (b[..., j] - b[..., i]) % 12
                mv = (d[..., i] != 0) & (d[..., j] != 0) & (np.sign(d[..., i]) == np.sign(d[..., j]))
                cost += 5 * ((ia == ib) & np.isin(ia, (0, 7)) & mv)
        for o, (x, y) in enumerate(zip(outer(ta), outer(tb))):
            if x is None or y is None or x == y:
                continue
            for i in range(n):
                ia = np.abs(x - a[..., i]) % 12
                ib = np.abs(y - b[..., i]) % 12
                mv = (d[..., i] != 0) & (np.sign(d[..., i]) == np.sign(y - x))
                cost += 3.5 * ((ia == ib) & np.isin(ia, (0, 7)) & mv)
        return cost

    times = [t for t, _, _ in seq]
    starts = range(min(12, len(cands[0]))) if loop else [None]
    best = None
    T = [trans(cands[i], cands[i + 1], times[i], times[i + 1]) for i in range(len(seq) - 1)]
    close = trans(cands[-1], cands[0], times[-1], times[0]) if loop and len(seq) > 1 else None
    for s in starts:
        c0 = np.array([k for k, _ in cands[0]])
        if s is not None:
            m = np.full(len(c0), 1e9)
            m[s] = c0[s]
            c0 = m
        back = []
        for i in range(1, len(seq)):
            tot = c0[:, None] + T[i - 1]
            arg = tot.argmin(0)
            c0 = tot[arg, np.arange(tot.shape[1])] + np.array([k for k, _ in cands[i]])
            back.append(arg)
        if close is not None:
            c0 = c0 + close[:, s]
        e = int(c0.argmin())
        if best is None or c0[e] < best[0]:
            path = [e]
            for arg in reversed(back):
                path.append(int(arg[path[-1]]))
            best = (c0[e], path[::-1])
    return [cands[i][j][1] for i, j in enumerate(best[1])]
