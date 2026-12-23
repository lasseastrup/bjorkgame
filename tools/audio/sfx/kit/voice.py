"""Throats: a glottis (pulses of air) behind a mouth (formants). Animals, monsters and giants."""
from dataclasses import dataclass

import numpy as np
from numba import njit
from scipy import signal
from scipy.interpolate import PchipInterpolator

from .core import N, SR, T, Tape, curve, rms1, wander
from .filters import body, circ, formants, lp, noise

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
        from .filters import svf
        y = y + air * svf(noise(n, r), f, 9, 'bp') * 3
    return y * amp


@dataclass(frozen=True)
class Throat:
    """An animal as an instrument. Keyword names as in voice()."""
    open: tuple                 # four formants (Hz) at the top of a call ...
    shut: tuple                 # ... and on the way out
    oq: float = .5
    tilt: float = 4000.0
    breath: float = .1
    jitter: float = .01
    shimmer: float = .06
    sub: float = 0.0
    growl: float = 0.0
    growl_hz: float = 60.0
    wide: float = 1.0
    extra: float = 0.0
    puff: float = 0.0           # air that is pushed out with the voice
    returns: bool = False       # the mouth opens again at the end

    def call(self, r, d, hz, peak=.2, bend=(.6, 1.0, .6), push=(.01, .8, .8), shake=None):
        """One call of d seconds with its highest note, hz, at `peak` (0..1).

        bend: pitch at the start, halfway down and at the end, relative to hz.
        push: attack (s), level just after it, level near the end.  shake: (Hz, pitch depth, level depth), a bleat.
        """
        n, down = N(d), (peak + 1) / 2
        f = glide(d, (0, hz * bend[0]), (d * peak, hz), (d * down, hz * bend[1]), (d, hz * bend[2]))
        a = curve(d, (0, 0), (min(push[0], d * .4), push[1]), (d * max(peak, .42), 1), (d * .8, push[2]), (d, 0))
        if shake:
            s = np.sin(2 * np.pi * np.cumsum(shake[0] * (1 + .12 * wander(n, 5, r))) / SR)
            on = curve(d, (0, 0), (d * .2, .4), (d * .35, 1), (d, 1))
            f = f * (1 + shake[1] * on * s)
            a = a * (1 - shake[2] * on * (.5 - .5 * s))
        path = [(0, self.open), (d * peak * .8 + .001, self.open), (d * down, self.shut), (d, self.open if self.returns else self.shut)]
        y = rms1(voice(f, path, r, 1, a, self.oq, self.tilt, self.breath, self.jitter, self.shimmer, self.sub, self.growl,
                       self.growl_hz, wide=self.wide, extra=self.extra))
        if self.puff:
            y = y + self.puff * rms1(noise(n, r, -2.5, 200, 9000) * a ** 1.5)
        return y


def purr(dur, r, hz_in, hz_out, breaths, scale=1.0, rough=.35, soft=.010, ring=.045, air=.14, low=1.0):
    """Vocal cords twitching some twenty times a second, on the way in as well as on the way out. Loops.

    soft: how gently each twitch begins (s).  ring: how long the chest answers (s); long rings melt together.
    """
    half = dur / breaths / 2
    y = Tape(dur, loop=True)
    m = max(4 * ring, .09)
    t = T(m)
    e = np.clip(t / soft, 0, 1) ** 2 * np.exp(-np.maximum(t - soft, 0) / (ring / 3))
    for k in range(breaths * 2):
        out = k % 2
        f = (hz_in, hz_out)[out]
        at = k * half
        while at < (k + 1) * half - .3 / f:
            u = (at - k * half) / half
            a = np.sin(np.pi * u) ** .5 * (1.0 if out else .70) * np.exp(r.normal(0, .14))
            x = np.sin(2 * np.pi * 62 * scale * t) + .8 * np.sin(2 * np.pi * 128 * scale * t + 1) + rough * 2 * noise(len(t), r, -3, 60, 6000)
            y.add(x * e * a, at)
            at += np.exp(r.normal(0, .03)) / f
    x = y.x - y.x.mean()
    chest = [(95 * scale, 80, low), (215 * scale, 130, 1), (520 * scale, 260, .6), (1250 * scale, 500, .28), (2700 * scale, 1200, .10)]
    z = circ(lambda v: body(v, chest, .05), x)
    breath = noise(N(dur), r, -2.5, 250 * scale, 6000) * np.abs(np.sin(np.pi * T(dur) / half))
    return z / z.std() + air * breath / breath.std()
