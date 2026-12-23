"""Tone, glue, loudness: the mastering chain. Everything also works on a circle (loops)."""
import numpy as np
from scipy.fft import irfft, next_fast_len, rfft
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, firwin2, lfilter, resample_poly, sosfilt

from . import config                                                      # noqa: F401
from numba import njit

from .config import SR
from .library import k_weight

# Where a well balanced orchestral film mix lies, dB per 1/3 octave relative to 250 Hz
TARGET = {40: -16, 63: -9, 100: -3.5, 160: -1, 250: 0, 400: -0.5, 630: -1.5, 1000: -3, 1600: -5.5, 2500: -8.5,
          4000: -12.5, 6300: -17, 10000: -23, 14000: -30}


def loudness(x, loop=False):
    """Integrated loudness (BS.1770, gated) of (N, 2) or (N, 1)."""
    if loop:
        x = np.concatenate([x, x[:int(0.4 * SR)]])
    k = k_weight(x)
    p = np.concatenate([np.zeros((1, k.shape[1])), np.cumsum(k ** 2, axis=0)])
    w, h = int(0.4 * SR), int(0.1 * SR)
    if len(x) < w:
        z = p[-1] / len(x)
        return -0.691 + 10 * np.log10(z.sum() + 1e-20)
    i = np.arange(0, len(x) - w + 1, h)
    z = ((p[i + w] - p[i]) / w).sum(1)
    L = -0.691 + 10 * np.log10(z + 1e-20)
    g = L > -70
    if not g.any():
        return -99.0
    r = -0.691 + 10 * np.log10(z[g].mean()) - 10
    g = L > max(-70, r)
    return float(-0.691 + 10 * np.log10(z[g].mean()))


HOP = 4410


def energy(x):
    """K weighted energy per 100 ms: what the meters of the mixing desk show."""
    k = k_weight(np.asarray(x, np.float64))
    n = len(k) // HOP + 1
    return np.pad((k ** 2).sum(1), (0, n * HOP - len(k))).reshape(n, HOP).mean(1)


def _peaks(x):
    """Largest value between the samples, sample by sample (4x oversampled, ten seconds at a time)."""
    n, m, e = len(x), 10 * SR, 64
    out = np.zeros(n)
    for i in range(0, n, m):
        a, b = max(0, i - e), min(n, i + m + e)
        up = np.abs(resample_poly(x[a:b], 4, 1, axis=0)).max(1)
        up = np.pad(up, (0, 4 * (b - a) - len(up))) if len(up) < 4 * (b - a) else up[:4 * (b - a)]
        k = min(m, n - i)
        out[i:i + k] = up.reshape(b - a, 4).max(1)[i - a:i - a + k]
    return out


def true_peak(x):
    return float(20 * np.log10(_peaks(x).max() + 1e-12))


def ltas(x):
    """1/3 octave levels (dB, power sum) at the TARGET frequencies."""
    n = 1 << 14
    m = x.mean(1) if x.ndim > 1 else x
    s = x[:, 0] - x[:, 1] if x.ndim > 1 and x.shape[1] == 2 else np.zeros_like(m)
    h = n // 2
    k = max(1, (len(m) - n) // h + 1)
    if len(m) < n:
        m = np.pad(m, (0, n - len(m)))
        s = np.pad(s, (0, n - len(s)))
        k = 1
    w = np.hanning(n)
    P = np.zeros(n // 2 + 1)
    for i in range(k):
        P += np.abs(np.fft.rfft(m[i * h:i * h + n] * w)) ** 2 + 0.25 * np.abs(np.fft.rfft(s[i * h:i * h + n] * w)) ** 2
    f = np.fft.rfftfreq(n, 1 / SR)
    out = {}
    for fc in TARGET:
        a, b = fc / 2 ** (1 / 4), fc * 2 ** (1 / 4)              # half-octave windows: smoother
        q = (f >= a) & (f < b)
        out[fc] = 10 * np.log10(P[q].sum() / (b - a) * fc + 1e-20)
    return out


def _fir(x, h, loop):
    """Linear phase FIR with the delay removed."""
    d = (len(h) - 1) // 2
    N = len(x)
    n = N if loop else next_fast_len(N + len(h))
    H = rfft(h, n)
    y = irfft(rfft(x, n, axis=0) * H[:, None], n, axis=0)
    return np.roll(y, -d, axis=0)[:N] if loop else y[d:d + N]


def shape(x, points, loop):
    """EQ through (Hz, dB) points."""
    f = [0] + [p[0] for p in points] + [SR / 2]
    g = [points[0][1]] + [p[1] for p in points] + [points[-1][1]]
    ff = np.geomspace(20, SR / 2, 200)
    gg = np.interp(np.log(ff), np.log(np.maximum(f, 10)), g)
    h = firwin2(4097, np.concatenate([[0], ff]), 10 ** (np.concatenate([[gg[0]], gg]) / 20), fs=SR)
    return _fir(x, h, loop)


def balance(x, loop, amount=0.5, limit=3.5, target=None, verbose=None):
    """Lean the long term spectrum gently towards the target curve."""
    t = dict(TARGET)
    if target:
        t.update(target)
    m = ltas(x)
    fs = list(TARGET)
    d = np.array([t[f] - m[f] for f in fs])
    mid = np.array([160 <= f <= 2500 for f in fs])
    d -= d[mid].mean()
    d = np.clip(d * amount, -limit, limit)
    d = np.minimum(d, [0.0 if f < 50 else 1.5 if f < 80 else 2.5 if f < 130 else 9 for f in fs])   # never pump up rumble
    d = np.convolve(np.pad(d, 1, mode='edge'), [.2, .6, .2], 'valid')
    if verbose is not None:
        verbose['eq'] = {f: round(float(v), 1) for f, v in zip(fs, d)}
    pts = [(20, -14), (30, d[0] - 4)] + [(f, float(v)) for f, v in zip(fs, d)] + [(18000, float(d[-1]) - 2)]
    return shape(x, pts, loop)


@njit(cache=True, fastmath=True)
def _smooth(level, att, rel, y0):
    out = np.empty_like(level)
    y = y0
    for i in range(len(level)):
        c = att if level[i] < y else rel
        y = c * y + (1 - c) * level[i]
        out[i] = y
    return out


def compress(x, loop, thr=-19.0, ratio=1.7, att=0.030, rel=0.28, knee=8.0):
    """Gentle glue: RMS detector (10 ms) on the K weighted sum, soft knee, on a circle for loops."""
    k = k_weight(sosfilt(butter(1, 90, 'hp', fs=SR, output='sos'), x, axis=0))
    p = (k ** 2).sum(1)
    h = 64
    n = -(-len(p) // h)
    e = np.pad(p, (0, n * h - len(p))).reshape(n, h).mean(1)
    if loop:
        e = np.concatenate([e, e])
    a = np.exp(-h / SR / 0.010)
    e = lfilter([1 - a], [1, -a], e)
    L = 10 * np.log10(e + 1e-12)
    o = L - thr
    g = np.where(o < -knee / 2, 0, np.where(o > knee / 2, o, (o + knee / 2) ** 2 / (2 * knee)))
    g = -g * (1 - 1 / ratio)
    s = _smooth(g, np.exp(-h / SR / att), np.exp(-h / SR / rel), 0.0)
    if loop:
        s = s[n:]
    gain = np.interp(np.arange(len(x)), np.arange(n) * h + h / 2, s)
    return x * 10 ** (gain / 20)[:, None], float(s.min()), float(s.mean())


def limit(x, loop, ceiling=-2.2, look=0.004, rel=0.09):
    """True peak limiter: 4x oversampled detection, look-ahead, smooth release."""
    N = len(x)
    pad = 4410 if loop else 0
    y = np.concatenate([x[-pad:], x, x[:pad]]) if loop else x
    c = 10 ** (ceiling / 20)
    need = np.minimum(1.0, c / np.maximum(_peaks(y), 1e-9))
    if need.min() >= 1.0:
        return x, 0.0
    w = int(look * SR)
    m = minimum_filter1d(need, 2 * w + 1)
    m = _smooth(np.log(m), 0.0, np.exp(-1 / SR / rel), 0.0)      # instant attack, slow release
    if loop:
        m = _smooth(np.log(minimum_filter1d(need, 2 * w + 1)), 0.0, np.exp(-1 / SR / rel), m[-1])
    m = uniform_filter1d(m, w)
    g = np.exp(m)
    y = y * g[:, None]
    y = y[pad:pad + N] if loop else y
    return y, float(20 * np.log10(g.min()))


def master(x, loop, lufs, comp=(1.7, 0.0), eq=0.5, target=None, ceiling=-2.2, info=None):
    """x: (N, 2) mix at any level -> finished audio at the wanted loudness."""
    info = info if info is not None else {}
    mono = x.shape[1] == 1                                         # loudness as the two speakers will play it
    if mono:
        x = np.repeat(x, 2, axis=1)
    x = x * 10 ** ((-18 - loudness(x, loop)) / 20)
    if eq:
        x = balance(x, loop, eq, target=target, verbose=info)
    else:
        x = shape(x, [(20, -14), (32, -3), (45, 0), (18000, 0)], loop)
    x = x * 10 ** ((-18 - loudness(x, loop)) / 20)
    ratio, thr = comp
    if ratio > 1:
        x, info['gr_max'], info['gr_mean'] = compress(x, loop, thr=-17.0 + thr, ratio=ratio)
    for _ in range(3):
        g = lufs - loudness(x, loop)
        y, info['lim'] = limit(x * 10 ** (g / 20), loop, ceiling)
        err = lufs - loudness(y, loop)
        if abs(err) < 0.15:
            break
        x = x * 10 ** (err / 20)
    info['lufs'] = round(loudness(y, loop), 2)
    info['tp'] = round(true_peak(y), 2)
    return y[:, :1] if mono else y
