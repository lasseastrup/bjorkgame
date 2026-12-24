"""Throats: a glottis (pulses of air) behind a mouth (formants). Animals, monsters and giants."""


import numpy as np
from numba import njit
from scipy import signal
from scipy.interpolate import PchipInterpolator

from .core import N, SR, T, Tape, curve, rms1, wander
from .filters import body, circ, formants, hp, lp, noise, svf

OS = 4  # oversampling of the glottis, so high voices do not alias

# F1..F4 of a grown man; `scale` moves them (1.7 = a small creature, 0.6 = a giant)
VOWELS = {
    'i': (280, 2250, 2950, 3700), 'e': (400, 2050, 2650, 3600), 'æ': (560, 1800, 2500, 3600),
    'a': (760, 1250, 2500, 3600), 'å': (520, 850, 2450, 3500), 'o': (400, 740, 2350, 3400),
    'u': (300, 700, 2250, 3300), 'y': (280, 1850, 2250, 3400), 'ø': (400, 1550, 2300, 3400),
    'ə': (500, 1450, 2450, 3500), 'm': (240, 980, 2150, 3300), 'n': (260, 1500, 2400, 3400),
    'w': (280, 620, 2100, 3200), 'r': (420, 1250, 1650, 3200),
}
WIDTHS = {'m': (70, 320, 420, 500), 'n': (70, 320, 420, 500)}


@njit(cache=True, fastmath=True)
def _glottis(f0, oq, jit, shim, sub, rnd, fs):
    n, m = len(f0), len(rnd)
    d, u = np.zeros(n), np.zeros(n)
    ph, a, per, k, alt = 0.0, 1.0, 1.0, 0, 1.0
    for i in range(n):
        ph += f0[i] * per / fs
        if ph >= 1.0:
            ph -= 1.0
            alt = -alt
            k += 1
            per = max(0.3, 1.0 + jit[i] * rnd[k % m] + 0.28 * sub[i] * alt)
            a = max(0.0, 1.0 + shim[i] * rnd[(k * 7 + 3) % m] - 0.5 * sub[i] * (1.0 + alt))
        o = oq[i]
        if ph < o:
            x = ph / o
            d[i] = a * (2 * x - 3 * x * x)
            u[i] = a * (x * x - x * x * x) * 6.75
    return d, u


def glide(dur, *pts):
    """Pitch curve through (seconds, Hz) points; smooth and never overshooting."""
    x = np.array([p[0] for p in pts], float)
    y = np.log([p[1] for p in pts])
    t = np.clip(np.arange(N(dur)) / SR, x[0], x[-1])
    return np.exp(PchipInterpolator(x, y)(t))


def mouth(dur, path, scale=1.0, wide=1.0):
    """Formant tracks through [(seconds, vowel), ...]. A vowel is a letter from VOWELS or four frequencies."""
    ts = np.array([p[0] for p in path], float)
    t = np.arange(N(dur)) / SR
    fs, bs = [], []
    for k in range(4):
        f = np.array([VOWELS.get(v, v)[k] for _, v in path], float) * scale
        b = np.array([WIDTHS.get(v, (80, 110, 160, 230))[k] for _, v in path], float) * wide * scale ** .5
        if len(path) == 1:
            fs.append(np.full(len(t), f[0]))
            bs.append(np.full(len(t), b[0]))
        else:
            c = np.clip(t, ts[0], ts[-1])
            fs.append(np.exp(PchipInterpolator(ts, np.log(f))(c)))
            bs.append(np.interp(t, ts, b))
    return fs, bs


def voice(f0, path, r, scale=1.0, amp=None, oq=0.6, tilt=3000.0, breath=0.06, jitter=0.012,
          shimmer=0.06, sub=0.0, growl=0.0, growl_hz=32.0, vibrato=(0.0, 0.0), wide=1.0, extra=0.0):
    """Sing a pitch curve through a mouth.

    oq: open quotient, small = pressed and buzzy, large = soft.  tilt: Hz above which the source is dull.
    sub: 0..1 adds an octave below (rough).  growl: 0..1 flutters the voice irregularly.
    extra: some of the un-formanted source, for bite.
    """
    n = len(f0)
    if vibrato[1]:
        t = np.arange(n) / SR
        f0 = f0 * (1 + vibrato[1] * np.sin(2 * np.pi * vibrato[0] * t + r.uniform(0, 6)))
    f0 = f0 * (1 + 0.006 * wander(n, 6, r))
    up = np.arange(n * OS) / OS
    over = lambda v: np.interp(up, np.arange(n), np.broadcast_to(np.asarray(v, float), n))
    d, u = _glottis(over(f0), np.clip(over(oq), .08, .95), over(jitter), over(shimmer), over(sub),
                    r.normal(size=4096), float(SR * OS))
    d = signal.resample_poly(d, 1, OS)[:n]
    u = signal.resample_poly(u, 1, OS)[:n]
    air = noise(n, r, -1.0, 200, 14000) * (0.25 + np.clip(u, 0, None))
    x = lp(d, tilt, 1) + np.broadcast_to(np.asarray(breath, float), n) * air
    if growl:
        g = np.sin(2 * np.pi * np.cumsum(growl_hz * (1 + 0.35 * wander(n, 9, r))) / SR)
        x = x * (1 - growl * (0.5 + 0.5 * g) ** 1.5)
    fs, bs = mouth(n / SR, path, scale, wide)
    y = formants(x, fs, bs)
    if extra:
        y = y + extra * x * y.std() / (x.std() + 1e-9)
    if amp is not None:
        y = y * amp
    return y


def breathe(dur, path, r, scale=1.0, amp=None, colour=-1.5, wide=1.6):
    """Whispered air through a mouth: h, sniffs, sighs, panting."""
    n = N(dur)
    fs, bs = mouth(dur, path, scale, wide)
    y = formants(noise(n, r, colour, 120, 14000), fs, bs)
    y = y / (y.std() + 1e-9)
    return y if amp is None else y * amp


def whistle(dur, pts, r, amp=None, partials=(1.0, 0.06, 0.02), vib=(0.0, 0.0), air=0.02, edge=0.18):
    """A syrinx or pursed lips: nearly a pure tone. pts are (0..1, Hz) along the syllable."""
    f = glide(dur, *[(u * dur, h) for u, h in pts])
    n = len(f)
    t = np.arange(n) / SR
    if vib[1]:
        f = f * (1 + vib[1] * np.sin(2 * np.pi * vib[0] * t))
    p = 2 * np.pi * np.cumsum(f) / SR
    y = sum(a * np.sin((k + 1) * p) for k, a in enumerate(partials) if (k + 1) * f.max() < .47 * SR)
    if amp is None:
        u = np.arange(n) / n
        amp = np.clip(np.minimum(u, 1 - u) / edge, 0, 1)
        amp = amp * amp * (3 - 2 * amp)
    if air:
        y = y + air * svf(noise(n, r), f, 9, 'bp') * 3
    return y * amp


SLACK = ((393, 1800, 1720, 3500), (451, 1450, 1700, 3500))      # a mouth that is asleep


def flutter(f, amp, r, scale=1.0, puff=.21, shiver=.5, throat=SLACK, wide=2.4, loop=False):
    """Air pushing past something loose, one sudden puff at a time: at 45 per second it snores, at 25 it purrs.

    f: puffs per second (curve).  puff: how much of each round it lasts.  shiver: unevenness.
    """
    n = len(f)
    if loop:
        f = f * round(f.sum() / SR) / (f.sum() / SR)
    turn = np.cumsum(f) / SR
    p = np.exp(-(turn % 1) / puff) * (1 + shiver * wander(n, 25, r, loop))
    air = noise(n, r, -1.05, 80, 12000)
    path = [(0, throat[0]), (n / SR / 2, throat[0]), (n / SR, throat[1])] if not loop else [(0, throat[0])]
    fs, bs = mouth(n / SR, path, scale, wide)
    if loop:
        twice = lambda v: np.tile(v, 2)
        x = formants(twice(air * p), [twice(v) for v in fs], [twice(v) for v in bs])[n:]
    else:
        x = formants(air * p, fs, bs)
    tick = lp(np.diff(np.floor(turn), prepend=0.0), 1420, 1)
    nose = circ(lambda v: svf(v, 1050 * scale, 3.1, 'bp'), air) * (.4 + .6 * p)
    y = rms1(x) + .06 * rms1(formants(tick, fs, bs)) + .045 * rms1(nose)
    return rms1(y * amp) * np.abs(amp) ** .3


def purr(dur, r, hz_in, hz_out, breaths, scale=.75, low=.3):
    """In and out, in and out, without a pause. Loops."""
    n = N(dur)
    half = dur / breaths / 2
    u = (T(dur) / half) % 2                                                                  # 0..1 in, 1..2 out
    swing = np.clip(np.sin(np.pi * (u % 1)), 0, 1) ** .45
    f = np.where(u < 1, hz_in, hz_out) * (1 + .05 * (swing - .5)) * (1 + .013 * wander(n, 9, r, True))
    amp = swing * np.where(u < 1, .72, 1.0) + .02
    y = flutter(f, amp, r, scale, loop=True)
    chest = circ(lambda v: lp(hp(v, 45), 240 * scale / .75), y)
    return rms1(y + low * rms1(chest))


