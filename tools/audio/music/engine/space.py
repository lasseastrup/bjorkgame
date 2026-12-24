"""The room: where everybody sits and what the hall answers.

Every seat gets its own short impulse response (direct sound with level and arrival-time
panning, plus early reflections from an image-source model of a wooden shoebox hall). The late
hall is shared: dense shaped noise with a frequency dependent decay, four uncorrelated paths.
"""
from functools import lru_cache

import numpy as np
from scipy.fft import irfft, next_fast_len, rfft, rfftfreq
from scipy.signal import butter, sosfilt

from .config import SR

# metres: x to the right, y away from the listener
SEATS = {
    'violins1': (-3.6, 3.0), 'violins2': (-1.7, 4.4), 'violas': (1.7, 4.4), 'celli': (3.6, 3.0), 'basses': (4.6, 4.8),
    'fiddle': (-0.9, 1.6), 'solocello': (1.0, 1.8), 'solobass': (2.2, 3.0),
    'harp': (-4.2, 5.4), 'piano': (-1.4, 3.2), 'oldpiano': (-1.2, 3.4), 'glock': (-2.6, 7.2), 'xylo': (2.0, 7.2),
    'marimba': (-1.8, 6.4), 'bells': (3.4, 9.0), 'organ': (0, 11.0), 'organpedal': (0, 11.0), 'organfull': (0, 12.0),
    'organbass': (0, 12.0),
    'piccolo': (-1.6, 6.0), 'flute': (-1.0, 5.4), 'flutes': (-1.0, 5.6), 'oboe': (0.8, 5.4),
    'clarinet': (-0.9, 6.4), 'clarinets': (-0.9, 6.6), 'bassoon': (1.1, 6.4), 'bassoons': (1.1, 6.6),
    'horn': (-2.8, 7.6), 'horns': (-3.0, 8.0), 'trumpet': (1.3, 8.6), 'trumpets': (1.3, 8.8),
    'trombone': (2.9, 8.6), 'trombones': (2.9, 8.8), 'tuba': (4.0, 8.6),
    'timpani': (-0.4, 9.6), 'bassdrum': (0.8, 9.8), 'snare': (0.4, 9.0), 'cymbal': (1.8, 9.6), 'tamtam': (2.6, 10.0),
    'smallperc': (-1.4, 8.6),
}
WIDTH = {'violins1': .75, 'violins2': .7, 'violas': .7, 'celli': .65, 'basses': .4, 'harp': .7, 'piano': .8,
         'oldpiano': .7, 'horns': .6, 'trumpets': .5, 'trombones': .5, 'marimba': .7, 'cymbal': .7, 'tamtam': .7,
         'organ': 1.0, 'organfull': 1.0, 'organpedal': .5, 'organbass': .4, 'flutes': .5, 'clarinets': .5,
         'bassoons': .5, 'timpani': .5, 'bassdrum': .4, 'glock': .5}

ROOMS = {
    # rt: decay relative to the concert hall, late/early: dB relative to the direct sound
    'hall': dict(rt=1.0, pre=.022, late=-8.0, early=-9.0),
    'grand': dict(rt=1.18, pre=.028, late=-6.2, early=-9.0),
    'chamber': dict(rt=0.72, pre=.014, late=-11.0, early=-9.0),
    'close': dict(rt=0.55, pre=.010, late=-14.0, early=-10.0),
    'dream': dict(rt=1.32, pre=.030, late=-5.0, early=-11.0),
}
_RT = {31: 2.3, 63: 2.4, 125: 2.4, 250: 2.35, 500: 2.2, 1000: 2.05, 2000: 1.7, 4000: 1.2, 8000: 0.75, 16000: 0.42}


@lru_cache(maxsize=8)
def hall(rt=1.0, pre=.022, seed=11):
    """Four impulse responses: (left in, right in) x (left ear, right ear)."""
    n = int(SR * (0.4 + 2.6 * rt))
    m = next_fast_len(n)
    rng = np.random.default_rng(seed)
    t = np.arange(n) / SR
    f = rfftfreq(m, 1 / SR)
    lf = np.log2(np.maximum(f, 1) / 31.25)
    N = rng.standard_normal((5, m))
    X = rfft(N, axis=1)
    out = np.zeros((5, n))
    for i, (fc, r) in enumerate(_RT.items()):
        w = np.clip(1 - np.abs(lf - i), 0, 1)
        if i == 0:
            w = np.where(lf < 0, 1, w)
        w = np.sin(w * np.pi / 2)
        y = irfft(X * w, m, axis=1)[:, :n]
        out += y * 10 ** (-3 * t / (r * rt))
    # low end is common to both ears (mono safe), the rest is independent
    F = rfft(out, m, axis=1)
    lo = 1 / (1 + (f / 220.0) ** 4)
    H = F[:4] * np.sqrt(1 - lo ** 2) + F[4] * lo
    y = irfft(H, m, axis=1)[:, :n]
    y *= 1 - np.exp(-t / 0.018)                                  # the hall needs a moment to fill
    y[:, -4410:] *= np.linspace(1, 0, 4410) ** 2
    y[[1, 2]] *= 0.84                                             # slightly more on the own side
    y /= np.sqrt((y ** 2).sum() / 2)
    p = int(pre * SR)
    return np.concatenate([np.zeros((4, p)), y], axis=1)


def _frac(h, d, g):
    """Add an impulse of gain g at fractional delay d (samples)."""
    i = int(d)
    k = np.arange(-7, 9)
    f = d - i
    s = np.sinc(k - f) * np.cos(np.pi * (k - f) / 18) ** 2 * g
    a = i + k
    ok = (a >= 0) & (a < len(h))
    h[a[ok]] += s[ok]


@lru_cache(maxsize=256)
def seat_ir(x, y, early):
    """Direct sound (index 8 = arrival) and early reflections, stereo FIR."""
    n = 5200
    W, D, H = 19.0, 27.0, 11.0                                    # hall
    lx, ly, lz = 0.0, -2.2, 2.2                                   # main microphones
    sx, sy, sz = x, y, 1.2
    d0 = np.hypot(x - lx, y - ly)
    direct = np.zeros((2, 64))
    th = np.degrees(np.arctan2(x, y - ly))
    p = np.clip(th / 46.0, -.72, .72)
    gl, gr = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    itd = 0.00030 * np.sin(np.radians(th)) * SR
    _frac(direct[0], 16 + max(0, itd), gl * np.sqrt(2))
    _frac(direct[1], 16 + max(0, -itd), gr * np.sqrt(2))
    er = np.zeros((2, n))
    for i in range(-2, 3):
        for j in range(-1, 2):
            for k in range(-1, 2):
                order = abs(i) + abs(j) + abs(k)
                if order == 0 or order > 3:
                    continue
                ix = i * W + (sx if i % 2 == 0 else -sx)
                iy = {0: sy, 1: 2 * (D - 6) - sy, -1: -2 * 6 - sy}[j]
                iz = {0: sz, 1: 2 * H - sz, -1: -sz}[k]
                d = np.sqrt((ix - lx) ** 2 + (iy - ly) ** 2 + (iz - lz) ** 2)
                t = (d - d0) / 343.0 * SR
                if t < 20 or t > n - 20:
                    continue
                g = 0.80 ** order / d * (0.35 if k == -1 else 1.0)
                q = np.clip((ix - lx) / d, -1, 1) * 0.9
                sgn = 1 if (i + j + k) % 2 else -1
                _frac(er[0], t + 16 + max(0, 12 * q), g * np.cos((q + 1) * np.pi / 4) * sgn)
                _frac(er[1], t + 16 + max(0, -12 * q), g * np.sin((q + 1) * np.pi / 4) * sgn)
    b = butter(1, 5200, 'lp', fs=SR, output='sos')
    er = sosfilt(b, er, axis=1)
    er /= np.sqrt((er ** 2).sum() / 2) + 1e-12
    dist = np.hypot(x, y + 2.2)
    return direct, er * 10 ** (early / 20), dist


def fft_conv(X, H, n, loop):
    return irfft(X * H, n)


class Room:
    def __init__(self, kind, N, loop, wet=0.0):
        self.r = ROOMS[kind]
        self.N, self.loop, self.wet = N, loop, wet
        ir = hall(self.r['rt'], self.r['pre'])
        self.n = N if loop else next_fast_len(N + ir.shape[1] + 6000)
        self.HL = [rfft(self._fold(h), self.n) for h in ir]
        self.send = np.zeros((2, N), np.float64)
        self.dry = np.zeros((2, N), np.float64)

    def _fold(self, h):
        if not self.loop or len(h) <= self.n:
            return h
        o = np.zeros(self.n)
        for i in range(0, len(h), self.n):
            o[:len(h[i:i + self.n])] += h[i:i + self.n]
        return o

    def place(self, x, seat, gain=0.0, wet=0.0, width=None, xy=None, near=0.0):
        """Put a part (N, 2) on stage. Returns its dry+early contribution."""
        sx, sy = xy or SEATS[seat]
        w = WIDTH.get(seat, 0.35) if width is None else width
        direct, er, dist = seat_ir(sx, sy, self.r['early'] - near)
        g = 10 ** (gain / 20)
        x = x.astype(np.float64) * g
        mid = (x[:, 0] + x[:, 1]) * 0.5 * 1.25
        side = (x[:, 0] - x[:, 1]) * 0.5 * w
        M, S = rfft(mid, self.n), rfft(side, self.n)
        far = 6.0 * np.log2(max(dist, 2.0) / 7.5) * 0.55
        out = np.zeros((2, self.N))
        for c, sg in ((0, 1), (1, -1)):
            h = np.zeros(er.shape[1])
            h[:64] += direct[c]
            Y = (M + sg * S) * rfft(h, self.n) + M * rfft(er[c] * 10 ** (far / 20), self.n)
            y = irfft(Y, self.n)
            out[c] = np.roll(y, -16)[:self.N] if self.loop else y[16:16 + self.N]
        self.dry += out
        q = 10 ** ((wet + self.wet + far) / 20)
        self.send[0] += (mid * direct[0].sum() / np.sqrt(1) + side) * q
        self.send[1] += (mid * direct[1].sum() / np.sqrt(1) - side) * q
        return out

    def finish(self, late=0.0):
        """Dry + hall."""
        hp = butter(2, 130, 'hp', fs=SR, output='sos')
        lp = butter(1, 9000, 'lp', fs=SR, output='sos')
        s = self.send
        if self.loop:
            s = np.concatenate([s, s], axis=1)
        s = sosfilt(lp, sosfilt(hp, s, axis=1), axis=1)
        if self.loop:
            s = s[:, self.N:]
        A, B = rfft(s[0], self.n), rfft(s[1], self.n)
        g = 10 ** ((self.r['late'] + late) / 20)
        l = irfft(A * self.HL[0] + B * self.HL[2], self.n)[:self.N]
        r = irfft(A * self.HL[1] + B * self.HL[3], self.n)[:self.N]
        self.late = np.stack([l, r]) * g
        return self.dry + self.late
