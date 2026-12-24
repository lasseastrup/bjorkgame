"""Time, notes, random numbers, envelopes and the tape everything is mixed on.

Signals are plain float64 numpy arrays, mono (n,) or stereo (n, 2), at SR.
"""
import zlib

import numpy as np

SR = 44100
_SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def N(sec):
    """Seconds to samples."""
    return int(round(sec * SR))


def T(sec):
    """Time axis in seconds."""
    return np.arange(N(sec)) / SR


def db(x):
    """Decibels to gain."""
    return 10.0 ** (x / 20.0)


def hz(note):
    """'F#5' to Hz (A4 = 440)."""
    name, octave = note[:-1], int(note[-1])
    semi = _SEMITONES[name[0]] + name.count('#') - name[1:].count('b')
    return 440.0 * 2 ** ((semi - 9) / 12 + octave - 4)


def rng(key):
    """A random generator that always gives the same numbers for the same key."""
    return np.random.default_rng(zlib.crc32(key.encode()))


# ---------------------------------------------------------------- envelopes

def curve(dur, *pts, shape='cos'):
    """Break-point curve: curve(.5, (0, 0), (.02, 1), (.5, 0)).

    shape: 'lin', 'cos' (eased between points) or 'exp' (geometric, for pitch and decays).
    """
    t = T(dur)
    xs = np.array([p[0] for p in pts], float)
    ys = np.array([p[1] for p in pts], float)
    if shape == 'exp':
        return np.exp(np.interp(t, xs, np.log(np.maximum(ys, 1e-4))))
    if shape == 'cos':
        i = np.clip(np.searchsorted(xs, t, side='right') - 1, 0, len(xs) - 2)
        u = np.clip((t - xs[i]) / np.maximum(xs[i + 1] - xs[i], 1e-9), 0, 1)
        u = u * u * (3 - 2 * u)
        return ys[i] + (ys[i + 1] - ys[i]) * u
    return np.interp(t, xs, ys)


def hit(dur, attack=0.001, t60=0.2):
    """Percussive envelope: eased attack, exponential decay reaching -60 dB after t60."""
    t = T(dur)
    e = 10.0 ** (-3.0 * np.maximum(t - attack, 0) / t60)
    a = np.clip(t / max(attack, 1e-6), 0, 1)
    return e * a * a * (3 - 2 * a)


def swell(dur, peak=0.4, rise=2.0, fall=2.0):
    """One gesture: grows as a power curve until `peak` (0..1 of dur), then falls away."""
    u = np.linspace(0, 1, N(dur), endpoint=False)
    return np.where(u < peak, (u / peak) ** rise, ((1 - u) / (1 - peak)) ** fall)


def fade(x, fin=0.0, fout=0.0):
    """Cosine fades at the ends (returns a copy)."""
    y = np.array(x, float)
    a, b = min(N(fin), len(y)), min(N(fout), len(y))
    if a:
        w = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
        y[:a] *= w if y.ndim == 1 else w[:, None]
    if b:
        w = 0.5 + 0.5 * np.cos(np.pi * np.arange(1, b + 1) / b)
        y[-b:] *= w if y.ndim == 1 else w[:, None]
    return y


def wander(n, rate, r, loop=False):
    """Smooth random movement around 0 (std about 0.5) with nothing faster than `rate` Hz.

    With loop=True it is exactly periodic over n samples.
    """
    m = n if loop else int(n * 1.37) + 8
    k = max(2, int(np.ceil(rate * m / SR)))
    spec = np.zeros(m // 2 + 1, complex)
    k = min(k, len(spec) - 1)
    spec[1:k + 1] = r.normal(size=k) + 1j * r.normal(size=k)
    y = np.fft.irfft(spec, m)
    return (y / (y.std() + 1e-12) * 0.5)[:n]


# ---------------------------------------------------------------- tape

def norm(x, peak=1.0):
    """Scale to a peak level."""
    return x * (peak / (np.abs(x).max() + 1e-12))


def rms1(x):
    """Scale so the loud part of the sound (its top quarter of energy) has unit RMS.

    Handy for layers: afterwards their gains can be compared directly.
    """
    p = np.sort(x * x)[::-1]
    return x / (np.sqrt(p[:max(1, len(p) // 4)].mean()) + 1e-12)


class Tape:
    """Mix sounds by time. Grows by itself; with loop=True everything wraps round the seam."""

    def __init__(self, dur=0.0, loop=False, stereo=False):
        self.x = np.zeros((N(dur), 2) if stereo else N(dur))
        self.loop, self.stereo = loop, stereo

    def add(self, y, at=0.0, gain=1.0, pan=0.0):
        """pan -1..1 (equal power) places a mono sound on a stereo tape."""
        if self.stereo and y.ndim == 1:
            a = (pan + 1) * np.pi / 4
            y = np.column_stack([y * np.cos(a), y * np.sin(a)]) * np.sqrt(2)
        y = y * gain
        i, size = N(at), len(self.x)
        if self.loop:
            i %= size
            while len(y):
                m = min(len(y), size - i)
                self.x[i:i + m] += y[:m]
                y, i = y[m:], 0
            return self
        if i < 0:
            y, i = y[-i:], 0
        if i + len(y) > size:
            grown = np.zeros((i + len(y),) + self.x.shape[1:])
            grown[:size] = self.x
            self.x = grown
        self.x[i:i + len(y)] += y
        return self


def mix(*layers):
    """Sum of layers: arrays, or tuples (array, gain) or (array, gain, at_seconds)."""
    tape = Tape()
    for layer in layers:
        if isinstance(layer, tuple):
            tape.add(layer[0], layer[2] if len(layer) > 2 else 0.0, layer[1])
        else:
            tape.add(layer)
    return tape.x


def scatter(rate, r, jitter=True):
    """Event times (seconds) of a Poisson process whose rate (events/s) follows an array."""
    total = np.cumsum(rate) / SR
    if total[-1] <= 0:
        return np.zeros(0)
    count = r.poisson(total[-1]) if jitter else int(round(total[-1]))
    return np.sort(np.interp(r.uniform(0, total[-1], count), total, np.arange(len(rate)))) / SR
