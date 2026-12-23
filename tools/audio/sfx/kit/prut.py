"""Prut. Treated with the seriousness it deserves.

A fart is a relaxation oscillator: pressure pushes a slack opening apart, a puff escapes, the
opening slaps shut, and it starts again. So the sound is a train of short puffs whose timing
stumbles, sent through the soft resonances of two cheeks. As the pressure gives out the puffs
get rarer or squeakier, and that is where the comedy is.
"""
import numpy as np
from numba import njit
from scipy import signal

from .core import N, SR, T, fade, rms1, wander
from .filters import hp, noise, repitch, svf, warm
from .samples import vsco
from .water import bubbles

OS = 4


@njit(cache=True, fastmath=True)
def _puffs(f, oq, amp, jit, sub, stick, rnd, fs):
    """Flow through the opening, and its derivative (what we hear)."""
    n, m = len(f), len(rnd)
    u = np.zeros(n)
    ph, per, a, k, alt, shut = 0.0, 1.0, 1.0, 0, 1.0, 0.0
    for i in range(n):
        ph += f[i] * per / fs
        if ph >= 1.0:
            ph -= 1.0
            k += 1
            alt = -alt
            per = max(0.25, 1.0 + jit[i] * rnd[k % m] + 0.3 * sub[i] * alt)
            a = max(0.15, 1.0 + 1.6 * jit[i] * rnd[(5 * k + 1) % m] - 0.45 * sub[i] * (1 + alt))
            shut = 1.0 if stick[i] > 0 and rnd[(11 * k + 4) % m] > 2.4 - 3.0 * stick[i] else 0.0
        if shut:
            continue
        o = oq[i]
        if ph < o:
            x = ph / o
            # bursts open, sags shut
            u[i] = amp[i] * a * np.sin(np.pi * x ** 0.62) ** 2
    d = np.zeros(n)
    for i in range(1, n):
        d[i] = (u[i] - u[i - 1]) * fs / 2000.0
    return u, d


def prut(f0, amp, r, tight=0.4, jitter=0.06, sub=0.0, stick=0.0, flap=(0.0, 0.0), wet=0.25, bubbly=0.0,
         cheeks=((330, 170, 1.0), (820, 330, 0.75), (1650, 700, 0.42), (3100, 1500, 0.16)), low=0.5,
         open_up=None, drive=1.6):
    """f0 and amp are curves of the same length.

    tight: 0 slack and rumbling, 1 squeezed and squeaky.  stick: puffs that go missing.
    flap: (Hz, depth) of the slow wobble.  wet: hiss inside the puffs.  bubbly: loose drops.
    open_up: optional curve that moves the resonances, the 'u' and 'a' in prrruuaaat.
    """
    n = len(f0)
    t = np.arange(n) / SR
    if flap[1]:
        w = np.cumsum(flap[0] * (1 + 0.3 * wander(n, 5, r))) / SR
        amp = amp * (1 - flap[1] * (0.5 + 0.5 * np.sin(2 * np.pi * w)) ** 1.4)
        f0 = f0 * (1 + 0.10 * flap[1] * np.sin(2 * np.pi * w + 1.0))
    up = np.arange(n * OS) / OS
    over = lambda v: np.interp(up, np.arange(n), np.broadcast_to(np.asarray(v, float), n))
    oq = np.clip(0.62 - 0.42 * np.broadcast_to(np.asarray(tight, float), n), 0.12, 0.8)
    u, d = _puffs(over(f0), over(oq), over(amp), over(jitter), over(sub), over(stick),
                  r.normal(size=4096), float(SR * OS))
    u = signal.resample_poly(u, 1, OS)[:n]
    d = signal.resample_poly(d, 1, OS)[:n]
    hiss = noise(n, r, -1.5, 350, 9000) * np.clip(u, 0, None) ** 1.2
    x = d + wet * 1.1 * hiss
    k = np.ones(n) if open_up is None else open_up
    y = sum(g * svf(x, np.clip(f * k, 60, 9000), f / b, 'bp') for f, b, g in cheeks)
    y = y + low * svf(d, np.clip(f0 * 1.05, 50, 500), 1.1, 'bp')
    if bubbly:
        env = np.clip(u, 0, None)
        env = signal.sosfilt(signal.butter(1, 40, fs=SR, output='sos'), env)
        b = bubbles(n / SR, 220 * env / (env.max() + 1e-9), r, 260, 2200, rise=.25, big=.6, heavy=.8)
        y = y + bubbly * b / (np.abs(b).max() + 1e-9) * np.abs(y).max()
    return hp(warm(y, drive, 0.15), 38)


def cheeks(f1, f2, f3, width, g2, g3, g4):
    """Resonances for prut(): four soft ones, the first two carry the character."""
    return ((f1, f1 * width, 1.0), (f2, .4 * f2 * width, g2), (f3, .4 * f3 * width, g3), (1.9 * f3, .9 * f3 * width, g4))


# Free lip buzz without an instrument, by a trombone player. Take and measured pitch.
LIPS = {'low': ('A1_v1_1', 110.1), 'mid': ('F2_v2_1', 175.1), 'high': ('A#2_v2_1', 233.2)}


def lips(f0, take='low'):
    """The same physics as a fart, performed by a professional, and bent to follow the curve f0."""
    name, hz = LIPS[take]
    x = vsco(f'Brass/OldTrombone/Buzz/Trombone_Buzz_{name}.wav')[N(.25):]
    y = repitch(np.tile(fade(x, .02, .02), 4), f0 / hz)[:len(f0)]
    return rms1(np.pad(y, (0, len(f0) - len(y))))


def toot(f0, amp, r, take='low', share=.4, flap=(12.0, .2), **kw):
    """prut() and real lips together. share: how much is lips."""
    w = np.cumsum(np.full(len(f0), float(flap[0]))) / SR
    real = lips(f0, take) * amp * (1 - .8 * flap[1] * (.5 + .5 * np.sin(2 * np.pi * w)) ** 1.4)
    return rms1(prut(f0, amp, r, flap=flap, **kw)) * (1 - share) + real * share


def squeeze(f_start, f_end, dur, r, wobble=0.05, rate=7):
    """A pitch curve that slides and wavers like something being held back."""
    u = T(dur) / dur
    return f_start * (f_end / f_start) ** u * (1 + wobble * wander(len(u), rate, r))
