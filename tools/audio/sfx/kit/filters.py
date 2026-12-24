"""Noise colours, fixed and moving filters, formants, saturation."""
import numpy as np
from numba import njit
from scipy import signal

from .core import SR

# ---------------------------------------------------------------- noise


def noise(n, r, colour=0.0, lo=20.0, hi=20000.0):
    """Gaussian noise, unit RMS. colour in dB/octave (0 white, -3 pink, -6 brown).

    Made in the frequency domain, so any block of n samples loops without a seam.
    """
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.zeros(len(f))
    ok = (f >= lo) & (f <= hi)
    g[ok] = (f[ok] / 1000.0) ** (colour / 6.02)
    # soft shoulders instead of brick walls
    g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 8) / np.sqrt(1 + (f / hi) ** 8)
    spec = (r.normal(size=len(f)) + 1j * r.normal(size=len(f))) * g
    x = np.fft.irfft(spec, n)
    return x / (x.std() + 1e-12)


# ---------------------------------------------------------------- fixed filters

def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, min(f, 0.49 * SR), 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(
        signal.butter(order, [lo, min(hi, 0.49 * SR)], 'band', fs=SR, output='sos'), x, axis=0)


def _rbj(x, b, a):
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def bell(x, f, gain, q=1.0):
    """Peaking EQ, gain in dB."""
    A, w = 10 ** (gain / 40), 2 * np.pi * f / SR
    al, c = np.sin(w) / (2 * q), np.cos(w)
    return _rbj(x, [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A])


def shelf(x, f, gain, high=True):
    """Low or high shelf, gain in dB."""
    A, w = 10 ** (gain / 40), 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w) / np.sqrt(2) * 2 * np.sqrt(A)
    k = 1 if high else -1
    b = [A * ((A + 1) + k * (A - 1) * c + s), -2 * k * A * ((A - 1) + k * (A + 1) * c),
         A * ((A + 1) + k * (A - 1) * c - s)]
    a = [(A + 1) - k * (A - 1) * c + s, 2 * k * ((A - 1) - k * (A + 1) * c),
         (A + 1) - k * (A - 1) * c - s]
    return _rbj(x, b, a)


def circ(fn, x):
    """Run a filter on a loop: go round twice and keep the second lap, which has no seam."""
    return fn(np.concatenate([x, x]))[len(x):]


# ---------------------------------------------------------------- moving filters

@njit(cache=True, fastmath=True)
def _svf(x, f, q, mode):
    y = np.empty_like(x)
    s1 = s2 = 0.0
    top = 0.49 * SR
    for i in range(len(x)):
        g = np.tan(np.pi * min(max(f[i], 5.0), top) / SR)
        k = 1.0 / q[i]
        a1 = 1.0 / (1.0 + g * (g + k))
        a2 = g * a1
        v3 = x[i] - s2
        v1 = a1 * s1 + a2 * v3
        v2 = s2 + a2 * s1 + g * a2 * v3
        s1, s2 = 2 * v1 - s1, 2 * v2 - s2
        y[i] = v2 if mode == 0 else (k * v1 if mode == 1 else x[i] - k * v1 - v2)
    return y


def svf(x, f, q=0.707, mode='bp'):
    """State-variable filter; cutoff and Q may be arrays that move. The band-pass peaks at 1."""
    n = len(x)
    return _svf(np.asarray(x, float), np.broadcast_to(np.asarray(f, float), n).copy(),
                np.broadcast_to(np.asarray(q, float), n).copy(), {'lp': 0, 'bp': 1, 'hp': 2}[mode])


@njit(cache=True, fastmath=True)
def _cascade(x, f, bw):
    y = x.copy()
    for k in range(f.shape[0]):
        y1 = y2 = 0.0
        for i in range(len(y)):
            c = -np.exp(-2 * np.pi * bw[k, i] / SR)
            b = 2 * np.exp(-np.pi * bw[k, i] / SR) * np.cos(2 * np.pi * f[k, i] / SR)
            v = (1 - b - c) * y[i] + b * y1 + c * y2
            y2, y1 = y1, v
            y[i] = v
    return y


def formants(x, freqs, widths):
    """Vocal tract: resonators in series. freqs/widths are lists of numbers or arrays."""
    n = len(x)
    f = np.array([np.broadcast_to(np.asarray(v, float), n) for v in freqs])
    b = np.array([np.broadcast_to(np.asarray(v, float), n) for v in widths])
    return _cascade(np.asarray(x, float), np.minimum(f, 0.45 * SR), b)


def body(x, modes, dry=0.0):
    """Sound box: parallel resonances [(hz, width_hz, gain), ...] plus some of the dry signal."""
    y = dry * x
    for f, bw, g in modes:
        y = y + g * svf(x, f, f / bw, 'bp')
    return y


# ---------------------------------------------------------------- colour

def warm(x, drive=1.5, bias=0.0):
    """Tape-like saturation at 4x oversampling. Keeps the peak level."""
    p = np.abs(x).max() + 1e-12
    u = signal.resample_poly(x, 4, 1, axis=0) / p * drive
    y = signal.resample_poly(np.tanh(u + bias) - np.tanh(bias), 1, 4, axis=0)[:len(x)]
    return y * (p / (np.abs(y).max() + 1e-12))


def repitch(x, ratio):
    """Play faster/slower. ratio is a number or an array (one value per output sample)."""
    if np.isscalar(ratio):
        pos = np.arange(int(len(x) / ratio)) * float(ratio)
    else:
        pos = np.cumsum(ratio) - ratio[0]
        pos = pos[pos < len(x) - 1]
    return _sinc(np.asarray(x, float), pos)


@njit(cache=True, fastmath=True)
def _sinc(x, pos):
    y = np.zeros(len(pos))
    for i in range(len(pos)):
        step = pos[i] - pos[i - 1] if i else 1.0
        cut = min(1.0, 1.0 / max(step, 1e-6))
        w = int(12 / cut)
        c = int(np.floor(pos[i]))
        acc = 0.0
        for k in range(max(0, c - w + 1), min(len(x), c + w + 1)):
            d = pos[i] - k
            z = np.pi * d * cut
            s = 1.0 if abs(z) < 1e-9 else np.sin(z) / z
            acc += x[k] * s * cut * (0.5 + 0.5 * np.cos(np.pi * d / (w + 1)))
        y[i] = acc
    return y
