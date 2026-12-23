"""Rooms. Small tails make dry synthesis sit in a place."""
from functools import lru_cache

import numpy as np
from scipy import signal

from .core import N, SR, db, rng
from .filters import noise

# reverberation time at low / middle / high frequencies (s), delay before the tail (s), early echoes
ROOMS = {
    'near': (0.10, 0.12, 0.07, 0.002, 5),       # a hand's breadth away: just glue
    'room': (0.35, 0.38, 0.22, 0.006, 8),       # the shop, timber and curtains
    'cellar': (1.5, 1.25, 0.55, 0.014, 9),      # vaulted, warm
    'outdoor': (0.35, 0.55, 0.28, 0.030, 4),    # open ground, a few trees
    'forest': (0.7, 1.05, 0.5, 0.045, 7),       # trunks smear the echo
    'hall': (2.6, 2.2, 1.1, 0.022, 9),
    'magic': (1.6, 2.6, 2.0, 0.018, 3),         # bright and long, no real place
    'valley': (3.6, 2.4, 0.8, 0.120, 5),        # giants
}
_BANDS = [(20, 125), (125, 350), (350, 900), (900, 2200), (2200, 5000), (5000, 16000)]


@lru_cache(None)
def impulse(kind, channel=0):
    low, mid, high, pre, taps = ROOMS[kind]
    r = rng(f'room {kind} {channel}')
    n = N(max(low, mid, high) * 1.1 + pre)
    t = np.arange(n) / SR
    y = np.zeros(n)
    times = np.interp(range(len(_BANDS)), [0, 2.5, 5], [low, mid, high])
    for (lo, hi), rt in zip(_BANDS, times):
        y += noise(n, r, 0, lo, hi) * np.sqrt(hi - lo) * 10 ** (-3 * np.maximum(t - pre, 0) / rt)
    y *= np.clip(t / (pre + 0.004), 0, 1) ** 2
    y /= np.sqrt((y * y).sum())
    for k in range(taps):
        i = int(r.uniform(0.25, 1.6) * pre * SR) + k * 37
        if i < n:
            y[i] += r.choice([-1, 1]) * 0.22 * r.uniform(.5, 1)
    y[-N(.02):] *= np.linspace(1, 0, N(.02))
    return y / np.sqrt((y * y).sum())


def space(x, kind, wet=-12.0, loop=False, stereo=False):
    """Add a room at `wet` dB. Loops wrap their own tail."""
    chans = []
    for c in range(2 if (stereo or x.ndim == 2) else 1):
        d = x if x.ndim == 1 else x[:, c]
        h = impulse(kind, c)
        w = signal.fftconvolve(d, h) * db(wet)
        if loop:
            y = d.copy()
            for i in range(0, len(w), len(d)):
                part = w[i:i + len(d)]
                y[:len(part)] += part
        else:
            y = w
            y[:len(d)] += d
        chans.append(y)
    return chans[0] if len(chans) == 1 else np.column_stack(chans)


def echo(x, times, gains, cut=2500.0):
    """Distinct echoes off a far hillside; each one duller than the last."""
    from .filters import lp
    from .core import Tape
    tape = Tape(len(x) / SR)
    tape.add(x)
    y = x
    for at, g in zip(times, gains):
        y = lp(y, cut, 1)
        tape.add(y, at, g)
    return tape.x


def push(x, near=0.0, far=1.0, start=0.0, end=None):
    """Move away: gets duller and quieter between start and end (fractions of the sound)."""
    from .filters import svf
    u = np.clip((np.linspace(0, 1, len(x)) - start) / ((end or 1.0) - start), 0, 1)
    d = near + (far - near) * u
    return svf(x, 16000 * (0.04 ** d), 0.6, 'lp') * (1 / (1 + 2.5 * d))
