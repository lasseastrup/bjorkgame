"""Turning notes into sound: resampling, legato, re-bowing, expression."""
import numpy as np

from . import config                                                      # noqa: F401 (numba cache dir)
from numba import njit

from .config import SR

_HALF = 8
_PH = 512


def _sinc_table():
    t = np.zeros((_PH + 1, 2 * _HALF), np.float32)
    for p in range(_PH + 1):
        f = p / _PH
        x = np.arange(-_HALF + 1, _HALF + 1) - f
        w = np.i0(8.0 * np.sqrt(np.clip(1 - (x / _HALF) ** 2, 0, 1))) / np.i0(8.0)
        h = 0.96 * np.sinc(0.96 * x) * w
        t[p] = h / h.sum()
    return t


_TAB = _sinc_table()


@njit(cache=True, fastmath=True)
def _resample(src, start, ratio, block, n, tab):
    """Read `src` (frames, 2) from position `start` with a time varying speed."""
    out = np.zeros((n, 2), np.float32)
    m = src.shape[0]
    pos = start
    for i in range(n):
        b = i // block
        fr = (i - b * block) / block
        r = ratio[b] * (1 - fr) + ratio[b + 1] * fr
        ip = int(np.floor(pos))
        if ip >= m + 8:
            break
        f = pos - ip
        x = f * 512
        j = int(x)
        w = np.float32(x - j)
        l = np.float32(0)
        q = np.float32(0)
        for k in range(16):
            s = ip - 7 + k
            if 0 <= s < m:
                c = tab[j, k] * (1 - w) + tab[j + 1, k] * w
                l += c * src[s, 0]
                q += c * src[s, 1]
        out[i, 0] = l
        out[i, 1] = q
        pos += r
    return out


def resample(src, start, ratio, n):
    """ratio: scalar or an array of control points every 64 output samples."""
    k = n // 64 + 3
    if np.isscalar(ratio):
        ratio = np.full(k, ratio, np.float64)
    elif len(ratio) < k:
        ratio = np.concatenate([ratio, np.full(k - len(ratio), ratio[-1])])
    return _resample(src, float(start), ratio.astype(np.float64), 64, int(n), _TAB)


@njit(cache=True, fastmath=True)
def _best_lag(tail, src, lo, hi, step):
    """Where in src[lo:hi] does the waveform continue `tail` best?"""
    n = tail.shape[0]
    best, arg = -1e30, lo
    for s in range(lo, hi, step):
        num = 0.0
        e = 1e-12
        for i in range(0, n, 2):
            a = src[s + i, 0] + src[s + i, 1]
            num += a * tail[i]
            e += a * a
        v = num / np.sqrt(e)
        if v > best:
            best, arg = v, s
    return arg


def sustain(smp, data, start, ratio, n, xf=0.32):
    """A note of any length from a finite recording: chained segments with phase aligned,
    equal-gain cross fades inside the steady region."""
    mean = float(np.mean(ratio)) if not np.isscalar(ratio) else ratio
    avail = int((smp.s1 - start) / mean) - 256
    if avail >= n or smp.s1 - smp.s0 < int(0.8 * SR):
        return resample(data, start, ratio, n)
    out = np.zeros((n, 2), np.float32)
    x = int(xf * SR)
    done = 0
    pos = float(start)
    first = True
    r = ratio if not np.isscalar(ratio) else np.full(n // 64 + 3, ratio)
    guard = 0
    while done < n and guard < 40:
        guard += 1
        seg = min(n - done, max(int((smp.s1 - pos) / mean) - 256, 2 * x))
        rr = r[done // 64:]
        y = resample(data, pos, rr, seg)
        if first:
            out[done:done + seg] = y
            first = False
        else:
            f = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, min(x, seg)))[:, None]
            k = len(f)
            out[done:done + k] = out[done:done + k] * (1 - f) + y[:k] * f
            out[done + k:done + seg] = y[k:]
        end = done + seg
        if end >= n:
            break
        # continue from an earlier spot of the steady region, in phase with what we have
        done = end - x
        srcpos = pos + (seg - x) * mean
        w = int(0.03 * SR)
        ref = data[int(srcpos):int(srcpos) + w]
        tail = (ref[:, 0] + ref[:, 1]).astype(np.float64)
        span = int(0.10 * SR)
        lo = smp.s0 + int((guard * 0.37 % 0.25) * (smp.s1 - smp.s0))
        hi = min(lo + span, smp.s1 - 3 * x - w)
        if hi <= lo or len(tail) < w:
            lo, hi = smp.s0, min(smp.s0 + span, len(data) - w - 1)
        pos = float(_best_lag(tail, data, lo, hi, 1)) + (srcpos - int(srcpos))
    return out


def fade_in(x, n):
    n = min(n, len(x))
    if n > 0:
        x[:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n, dtype=np.float32)))[:, None]


def fade_out(x, n):
    n = min(n, len(x))
    if n > 0:
        x[-n:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n, dtype=np.float32)))[:, None]
