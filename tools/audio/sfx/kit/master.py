"""Loudness, limiting, trimming, loop padding, MP3. The same treatment for every sound."""
import subprocess

import numpy as np
from numba import njit
from scipy import signal

from .core import N, SR, db, fade
from .filters import circ, hp, lp, _rbj

# LUFS by category. One-shots are measured at their loudest 400 ms, loops as a whole.
LEVEL = {'ui': -20, 'foley': -22, 'magic': -17, 'voice': -18, 'ambience': -28, 'huge': -14}
# A loop never rests, so it sits below the one-shots of its category (ambience is already a loop level).
LOOP_OFFSET = {'ui': -4, 'foley': -2, 'magic': -5, 'voice': -5, 'ambience': 0, 'huge': -4}
CEILING = -1.5   # dBTP
PAD = 0.5        # seconds of the loop repeated before and after it


def _k(x):
    """K-weighting (ITU-R BS.1770) for any sample rate."""
    g, q, f = 3.999843853973347, 0.7071752369554196, 1681.974450955533
    k, vh = np.tan(np.pi * f / SR), 10 ** (g / 20)
    vb = vh ** 0.4996667741545416
    a0 = 1 + k / q + k * k
    x = _rbj(x, [vh + vb * k / q + k * k, 2 * (k * k - vh), vh - vb * k / q + k * k],
             [a0, 2 * (k * k - 1), 1 - k / q + k * k])
    q, f = 0.5003270373238773, 38.13547087602444
    k = np.tan(np.pi * f / SR)
    a0 = 1 + k / q + k * k
    return signal.lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x, axis=0)


def _blocks(x, win=0.4, hop=0.05):
    p = _k(x) ** 2
    p = p.sum(axis=1) if p.ndim == 2 else p
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(0, max(1, len(p) - N(win) + 1), N(hop))
    return (c[np.minimum(i + N(win), len(p))] - c[i]) / N(win)


def _lufs(p):
    return -0.691 + 10 * np.log10(np.maximum(p, 1e-12))


def loudest(x):
    """Highest momentary loudness; short sounds are measured as if surrounded by silence."""
    pad = np.zeros((N(0.4),) + x.shape[1:])
    return float(_lufs(_blocks(np.concatenate([pad, x, pad]), hop=0.01).max()))


def integrated(x):
    """Gated programme loudness."""
    p = _blocks(x, hop=0.1)
    p = p[_lufs(p) > -70]
    if not len(p):
        return -70.0
    return float(_lufs(p[_lufs(p) > _lufs(p.mean()) - 10].mean()))


def true_peak(x):
    return float(20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max() + 1e-12))


@njit(cache=True)
def _slidemin(g, w):
    out = np.empty_like(g)
    n = len(g)
    for i in range(n):
        m = 1.0
        for j in range(max(0, i - w), min(n, i + w + 1)):
            if g[j] < m:
                m = g[j]
        out[i] = m
    return out


def limit(x, ceiling=CEILING, look=0.0015):
    """Look-ahead peak limiter."""
    over = np.abs(signal.resample_poly(x, 4, 1, axis=0))
    if over.ndim == 2:
        over = over.max(axis=1)
    k = np.array([over[i::4][:len(x)] for i in range(4)]).max(axis=0)
    g = np.minimum(1.0, db(ceiling) / np.maximum(k, 1e-9))
    if g.min() >= 1.0:
        return x
    w = N(look)
    g = _slidemin(g, w)
    win = np.hanning(2 * w + 3)[1:-1]
    g = np.convolve(np.pad(g, w, mode='edge'), win / win.sum(), mode='valid')
    return x * (g if x.ndim == 1 else g[:, None])


def trim(x, tail=-62.0):
    """Start right at the sound and end when it is gone.

    However slowly a sound swells, its first audible moment (-38 dB) comes within 4 ms, so that nothing in the
    game feels late.
    """
    a = np.abs(x)
    p = a.max()
    quiet, there = (np.nonzero(a > p * db(level))[0][0] for level in (-56, -38))
    i = max(0, quiet - N(0.001), there - N(0.004))
    k = np.nonzero(a > p * db(tail))[0][-1]
    y = x[i:min(len(x), k + N(0.02))]
    return fade(y, min(0.003, max(0.0008, (there - i) / SR)), min(0.03, len(y) / SR / 4))


def master(x, cat, loop=False, offset=0.0, squash=4.0):
    """Clean, level and (at most `squash` dB) limit a sound."""
    target = LEVEL[cat] + offset
    if loop:
        x = x - x.mean(axis=0)
        x = circ(lambda v: hp(v, 22), x)
        if cat == 'ambience':
            x = circ(lambda v: lp(v, 9000), x)      # distance: the air takes the top
        x = x * db(target + LOOP_OFFSET[cat] - integrated(np.concatenate([x] * max(1, int(np.ceil(3 * SR / len(x)))))))
        if true_peak(x) > CEILING:
            x = limit(np.concatenate([x, x, x]))[len(x):2 * len(x)]
        return x
    x = trim(hp(np.concatenate([x, np.zeros((N(0.05),) + x.shape[1:])]), 22))
    for _ in range(4):
        x = x * db(target - loudest(x))
        over = true_peak(x) - CEILING
        if over > squash:
            x = x * db(squash - over)
        if over > 0:
            x = limit(x)
        if abs(loudest(x) - target) < 0.2 or over > squash:
            break
    x = x - x.mean(axis=0) * np.hanning(len(x)).reshape((-1,) + (1,) * (x.ndim - 1)) * 2
    end = np.zeros((N(0.004),) + x.shape[1:])
    return np.concatenate([fade(x, 0.0, min(0.02, len(x) / SR / 5)), end])


def pad_loop(x):
    """[last half second][loop][first half second]"""
    p, long = N(PAD), np.concatenate([x] * (int(np.ceil(PAD * SR / len(x))) + 1))
    return np.concatenate([long[-p:], x, long[:p]])


def encode(x, path, kbps):
    raw = np.asarray(x / 0.95, np.float32)      # LAME turns everything down by 5 per cent
    # Give the bits to what can be heard: at low rates per channel the top octave only turns into chirping.
    cutoff = {True: 9500, False: 16000 if kbps >= 96 else 13500}[x.ndim == 2 and kbps < 112]
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(1 if x.ndim == 1 else 2),
           '-i', '-', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
           '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-cutoff', str(cutoff), '-compression_level', '0', '-id3v2_version', '0',
           '-write_id3v1', '0', str(path)]
    subprocess.run(cmd, input=raw.tobytes(), check=True)


def decode(path):
    """What the player hears."""
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels', '-of', 'csv=p=0', str(path)],
                         capture_output=True, text=True, check=True).stdout
    ch = int(out.strip().strip(','))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x if ch == 1 else x.reshape(-1, ch)
