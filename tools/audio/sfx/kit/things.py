"""Physical things: struck wood, stone, metal, glass and skin; grains; friction; air."""
import numpy as np
from numba import njit

from .core import N, SR, T, curve, hit, scatter, swell, wander
from .filters import circ, hp, lp, noise, svf

# Mode ratios, Q (how long it rings) and how Q changes with pitch.
#   T60 = 2.2 * Q / f, so wood (Q about 30) goes "tok" and metal (Q about 1500) goes "ding".
MATERIALS = {
    'plank': ([1, 1.83, 2.57, 3.42, 4.6, 5.9, 7.4, 9.1], 26),
    'log': ([1, 2.71, 4.95, 7.6, 10.4], 38),
    'box': ([1, 1.41, 1.93, 2.36, 2.9, 3.7, 4.4, 5.5, 6.9], 17),
    'stone': ([1, 1.52, 2.16, 2.83, 3.71, 4.4, 5.6], 60),
    'bar': ([1, 2.756, 5.404, 8.933], 1400),
    'marimba': ([1, 3.93, 9.6], 130),
    'bell': ([0.5, 1, 1.19, 1.5, 2.0, 2.52, 3.01, 4.17, 5.43, 6.8], 1500),
    'plate': ([1, 1.47, 1.92, 2.41, 3.03, 3.56, 4.22, 4.9, 5.7, 6.6, 7.7, 8.8, 10.1], 420),
    'can': ([1, 1.22, 1.71, 2.13, 2.66, 3.2, 3.9, 4.6, 5.5, 6.3], 120),
    'glass': ([1, 2.32, 4.25, 6.63, 9.38], 700),
    'skin': ([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.6], 14),
    'rubber': ([1, 1.7, 2.6, 3.4], 6),
}


@njit(cache=True, fastmath=True)
def _ring(n, f, t60, a, ph, bend):
    y = np.zeros(n)
    for k in range(len(f)):
        p, e, d = ph[k], a[k], 10.0 ** (-3.0 / (t60[k] * SR))
        w = 2 * np.pi * f[k] / SR
        for i in range(n):
            y[i] += e * np.sin(p)
            p += w * bend[i]
            e *= d
            if abs(e) < 1e-7:
                break
    return y


def ring(dur, f, t60, a, bend=None, phase=None):
    """Sum of decaying partials; `bend` is a common pitch curve."""
    n = N(dur)
    f, t60, a = (np.atleast_1d(np.asarray(v, float)) for v in (f, t60, a))
    keep = f < 0.46 * SR
    ph = np.zeros(len(f)) if phase is None else np.asarray(phase, float)
    b = np.ones(n) if bend is None else np.asarray(bend, float)
    return _ring(n, f[keep], np.broadcast_to(t60, f.shape)[keep].copy(),
                 np.broadcast_to(a, f.shape)[keep].copy(), ph[keep], b)


def strike(kind, f0, dur, r, contact=0.001, q=1.0, tilt=0.6, bend=None, spread=0.012, damp=1.0):
    """Hit something.

    contact: how long the hammer touches (s). Fingertip 4 ms, wood .8 ms, steel .15 ms.
    tilt: how fast the upper modes get weaker. damp: extra loss for the high modes.
    """
    ratios, q0 = MATERIALS[kind]
    f = f0 * np.array(ratios) * np.exp(r.normal(0, spread, len(ratios)))
    f[0] = f0 * ratios[0]
    a = np.array(ratios, float) ** -tilt * np.exp(r.normal(0, 0.25, len(f)))
    a /= 1 + (f * contact / 0.7) ** 2
    t60 = np.maximum(2.2 * q0 * q / f * (f / f[0]) ** (1 - damp), 0.004)
    y = ring(dur, f, t60, a, bend)
    m = min(len(y), max(2, N(contact)))
    y[:m] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(m) / m)
    return y


def click(r, f=2500.0, dur=0.004, q=0.8):
    """The very first touch: a tiny band-passed noise burst."""
    n = N(dur * 6)
    x = noise(n, r) * np.exp(-np.arange(n) / (dur * SR))
    x[:8] *= np.linspace(0, 1, 8)
    return svf(x, f, q, 'bp')


def thump(f0, dur, drop=0.5, t60=0.18, r=None, punch=0.02):
    """Soft low hit whose pitch falls into place: body of steps, landings and drums."""
    bend = 1 + drop * np.exp(-T(dur) / punch)
    y = ring(dur, [f0, f0 * 2.02, f0 * 3.1], [t60, t60 * 0.6, t60 * 0.35], [1, 0.33, 0.14], bend)
    m = N(0.002)
    y[:m] *= np.linspace(0, 1, m)
    return y


# ---------------------------------------------------------------- grains

@njit(cache=True, fastmath=True)
def _grains(n, at, f, tau, a, sweep, wrap):
    y = np.zeros(n)
    for k in range(len(at)):
        m = int(min(7.5 * tau[k], 1.5) * SR) + 1
        w, p = 2 * np.pi * f[k] / SR, 0.0
        d, e = np.exp(-1.0 / (tau[k] * SR)), a[k]
        s = 1.0
        ds = sweep[k] / SR
        for i in range(m):
            j = at[k] + i
            if j >= n:
                if not wrap:
                    break
                j -= n
                if j >= n:
                    break
            y[j] += e * np.sin(p)
            p += w * s
            s = min(s + ds, 4.0)
            e *= d
    return y


def grains(dur, at, f, tau, a, loop=False, sweep=0.0):
    """Many tiny rings. at/tau in seconds, f in Hz. The raw material of leaves, sand, snow, sparks."""
    n = N(dur)
    at = (np.asarray(at) * SR).astype(np.int64)
    at = at % n if loop else at
    k = len(at)
    full = [np.broadcast_to(np.asarray(v, float), k).copy() for v in (f, tau, a, sweep)]
    ok = (at >= 0) & (at < n)
    return _grains(n, at[ok], full[0][ok], full[1][ok], full[2][ok], full[3][ok], loop)


def dust(dur, rate, r, lo=1500.0, hi=9000.0, q=(0.6, 2.2), heavy=0.8, loop=False, follow=0.0):
    """Random grains with density `rate` (events/s, number or array).

    q: how much a grain rings. Below 2 it is a dead tick (grass, sand, paper), above 8 it pings (glass, ice).
    heavy: spread of loudness. 0.4 is an even hiss, 1.6 a few loud crackles among many soft ones.
    follow: >0 makes dense moments louder too (wind through leaves).
    """
    n = N(dur)
    rate = np.broadcast_to(np.asarray(rate, float), n)
    at = scatter(rate, r)
    k = len(at)
    f = np.exp(r.uniform(np.log(lo), np.log(hi), k))
    ta = np.exp(r.uniform(np.log(q[0]), np.log(q[1]), k)) / (np.pi * f)
    a = np.exp(r.normal(0, heavy, k)) * r.choice([-1.0, 1.0], k)
    a = np.clip(a, -np.exp(2.2 * heavy), np.exp(2.2 * heavy))
    if follow:
        a *= (rate[np.minimum((at * SR).astype(int), n - 1)] / rate.max()) ** follow
    y = grains(dur, at, f, ta, a, loop)
    small = lambda x: hp(x, lo * 0.8)           # a dead tick has a thud in it that small things do not have
    return circ(small, y) if loop else small(y)


# ---------------------------------------------------------------- friction

def slips(dur, rate, r, jitter=0.15, grip=0.4):
    """Stick-slip: two surfaces that hold on and let go. rate (Hz) may be a curve.

    Returns the train of little jerks; send it through `strike`-like resonances with `resonate`.
    """
    n = N(dur)
    rate = np.broadcast_to(np.asarray(rate, float), n)
    y, i = np.zeros(n), 0.0
    while i < n:
        k = int(i)
        hold = max(rate[k], 1.0)
        a = np.exp(r.normal(0, grip))
        y[k] += a * r.choice([1, 1, 1, -0.6])
        i += SR / hold * np.exp(r.normal(0, jitter))
    return y


def resonate(x, f, q, a):
    """Send an excitation through a bank of fixed resonances (wood panel, hinge, pipe)."""
    y = np.zeros(len(x))
    for fk, qk, ak in zip(np.atleast_1d(f), np.broadcast_to(q, np.shape(f)), np.broadcast_to(a, np.shape(f))):
        y += ak * svf(x, fk, qk, 'bp')
    return y


# ---------------------------------------------------------------- air

def whoosh(dur, f, r, q=1.4, amp=None, colour=-2.0, air=0.25):
    """Something passes through air. f is a pitch curve in Hz (array) and amp a loudness curve."""
    n = N(dur)
    f = np.broadcast_to(np.asarray(f, float), n)
    x = noise(n, r, colour, 40)
    y = svf(svf(x, f, q, 'bp'), f * 1.12, q * 0.7, 'bp')
    y = y / (y.std() + 1e-9)
    top = svf(noise(n, r), np.minimum(f * 3.1, 12000), 0.8, 'bp')
    y = y + air * top / (top.std() + 1e-9)
    return y if amp is None else y * amp


def wind(dur, r, lo=250.0, hi=900.0, rate=0.35, q=1.2, colour=-3.0, depth=0.7, loop=True):
    """Gusts: level and pitch rise and fall together."""
    n = N(dur)
    g = wander(n, rate, r, loop) + 0.35 * wander(n, rate * 4, r, loop)
    g = 1 / (1 + np.exp(-2.2 * g))
    f = lo * (hi / lo) ** g
    a = 1 - depth + depth * g ** 1.5
    x = noise(n, r, colour, 30)
    if loop:
        y = svf(np.tile(x, 2), np.tile(f, 2), q, 'bp')[n:]
    else:
        y = svf(x, f, q, 'bp')
    y = y / y.std() * a
    return y, g


def rustle(dur, amount, r, lo=1800.0, hi=8500.0, density=900.0, loop=False, dry=0.6, body_f=900.0):
    """Leaves, straw, cloth or paper. `amount` 0..1 is how much it is being moved (array)."""
    n = N(dur)
    amount = np.broadcast_to(np.asarray(amount, float), n)
    flutter = np.clip(0.75 + 0.5 * wander(n, 24, r, loop), 0.1, 2)
    a = np.clip(amount * flutter, 0, 2)
    y = dust(dur, density * a ** 1.3 + 1e-3, r, lo, hi, (0.6, 2.0), 0.8, loop, follow=0.5)
    y += 0.5 * dust(dur, density * 0.35 * a ** 1.5 + 1e-3, r, body_f * 0.6, body_f * 2.5,
                    (0.6, 1.6), 0.7, loop, follow=0.5)
    hiss = noise(n, r, -1.0, lo, hi) * a ** 1.6
    y = y / (y.std() + 1e-9) + (1 - dry) * hiss / (hiss.std() + 1e-9)
    return y / (y.std() + 1e-9)


def crunch(dur, r, rate=1500.0, lo=700.0, hi=5000.0, squeak=0.0, shape=None):
    """Something brittle being pressed together: snow, sand, straw, carrots."""
    n = N(dur)
    e = shape if shape is not None else swell(dur, 0.25, 1.0, 1.6)
    y = dust(dur, rate * e, r, lo, hi, (0.7, 3.0), 0.9)
    if squeak:
        s = slips(dur, curve(dur, (0, 150), (dur * 0.6, 260), (dur, 190)), r, 0.25, 0.5) * e
        y = y / (y.std() + 1e-9) + squeak * _unit(resonate(s, [1150, 2300, 3400], [5, 7, 6], [1, .8, .4]))
    return _unit(y)


def _unit(x):
    return x / (x.std() + 1e-9)


def puff(dur, r, f=(1200.0, 300.0), attack=0.005):
    """Soft breath of air that darkens as it dies."""
    x = noise(N(dur), r, -1.5, 60, 14000) * hit(dur, attack, dur * 0.9)
    return svf(x, curve(dur, (0, f[0]), (dur, f[1]), shape='exp'), 0.7, 'lp')


def boom(dur, r, f0=42.0, t60=1.2, drop=1.6, rough=0.5):
    """A very large hit: falling sub, a body you can hear on a tablet, and dark noise."""
    t = T(dur)
    sweep = f0 * (1 + drop * np.exp(-t / 0.06))
    p = 2 * np.pi * np.cumsum(sweep) / SR
    e = hit(dur, 0.004, t60)
    y = e * (np.sin(p) + 0.45 * np.sin(2 * p) * hit(dur, .003, t60 * .6)
             + 0.3 * np.sin(3 * p + .5) * hit(dur, .003, t60 * .4))
    x = lp(hp(noise(N(dur), r, -4.0, 25, 2500), 40), 700) * hit(dur, 0.003, t60 * 0.7)
    return y + rough * x / (np.abs(x).max() + 1e-9)
