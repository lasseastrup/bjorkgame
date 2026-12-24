"""Water is bubbles. Each bubble is a sine that rings at 3.26 / radius Hz and rises as it surfaces."""
import numpy as np

from .core import N, SR, T, curve, hit, scatter, swell, wander
from .filters import hp, lp, noise, svf
from .things import grains


def damping(f):
    """Decay rate (1/s) of an air bubble in water that rings at f Hz (van den Doel 2005)."""
    rad = 3.26 / np.asarray(f, float)
    return 0.13 / rad + 0.0072 * rad ** -1.5


def bubbles(dur, rate, r, lo=300.0, hi=4000.0, rise=0.12, big=0.6, heavy=0.8, ring=1.0, loop=False):
    """A cloud of bubbles. rate per second (number or array); big: how much louder large ones are."""
    n = N(dur)
    at = scatter(np.broadcast_to(np.asarray(rate, float), n), r)
    k = len(at)
    f = np.exp(r.uniform(np.log(lo), np.log(hi), k))
    d = damping(f) / ring
    a = (lo / f) ** big * np.exp(r.normal(0, heavy, k)) * r.choice([-1.0, 1.0], k)
    return grains(dur, at, f, 1 / d, a, loop, sweep=rise * d * np.exp(r.normal(0, 0.5, k)))


def bloop(f0, f1, dur, bend=1.7, attack=0.004, end=0.012, hollow=0.12, fall=0.35):
    """The cartoon bubble: a round tone that shoots upwards and lets go.

    bend > 1 keeps the pitch low at first and lets it leap at the end.
    """
    n = N(dur)
    u = np.arange(n) / n
    f = f0 * (f1 / f0) ** (u ** bend)
    p = 2 * np.pi * np.cumsum(f) / SR
    e = (1 - fall * u) * np.clip(np.arange(n) / N(attack), 0, 1) ** 0.7
    m = min(n, N(end))
    e[-m:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(1, m + 1) / m)
    return e * (np.sin(p) + hollow * np.sin(2 * p + 0.4) + hollow * 0.4 * np.sin(3 * p))


def drip(r, f=900.0, depth=0.5, gap=0.018):
    """A drop: a faint tick when it lands, then the bubble it leaves behind."""
    y = np.zeros(N(0.35))
    m = N(0.004)
    y[:m] += 0.25 * r.normal(size=m) * np.exp(-np.arange(m) / (0.0008 * SR))
    d = damping(f) * 0.9
    b = grains(0.33, [0.0], f, 1 / d, 1.0, sweep=depth * d)
    y[N(gap):N(gap) + len(b)] += b[:len(y) - N(gap)]
    return hp(y, 150)


def spray(dur, r, e=None, lo=1800.0, hi=11000.0, wet=0.5):
    """Fine water in the air: hiss with countless pin-prick drops in it."""
    n = N(dur)
    e = hit(dur, 0.004, dur * 0.8) if e is None else e
    x = noise(n, r, -1.0, lo, hi) * e * np.clip(0.8 + 0.4 * wander(n, 30, r), 0.2, 2)
    d = bubbles(dur, 1600 * e / e.max(), r, 1500, 9000, big=0.2, heavy=1.0)
    return x + wet * d / (d.std() + 1e-9) * x.std() * 1.4


def splash(dur, r, size=1.0):
    """slap -> cavity 'bloomp' -> crown of spray -> drops raining back."""
    n = N(dur)
    t = T(dur)
    slap = svf(noise(n, r, -2.0, 60, 12000), curve(dur, (0, 5200), (.05, 1400), (dur, 500), shape='exp'),
               0.6, 'lp') * hit(dur, 0.0015, 0.11 * size ** .5)
    y = 1.5 * slap / np.abs(slap).max()
    f = 210 / size
    cav = bloop(f, f * 2.6, min(dur * .5, 0.2 * size), 1.5, 0.012, 0.05, 0.25)
    y[N(.03):N(.03) + len(cav)] += 0.9 * cav[:n - N(.03)]
    e = np.interp(t, [0, .015, .06 * size, .28 * size, dur], [0, .7, 1, .35, 0]) ** 1.3
    s = spray(dur, r, e)
    y += 0.55 * s / np.abs(s).max() * 1.6
    rain = bubbles(dur, 420 * size * np.clip(swell(dur, .3, 1.5, 1.6), 0, 1), r, 380 / size ** .3, 5200,
                   rise=.2, big=.5, heavy=.9)
    y += 0.8 * rain / (np.abs(rain).max() + 1e-9)
    low = lp(noise(n, r, -4, 30, 900), 380) * hit(dur, .006, .3 * size)
    return y + 0.5 * low / np.abs(low).max()


def running(dur, r, rate=900.0, lo=350.0, hi=5200.0, gurgle=14.0, hiss=0.12, loop=True):
    """Water running over stones."""
    n = N(dur)
    v = np.clip(1 + 0.7 * wander(n, 1.1, r, loop) + 0.4 * wander(n, 5, r, loop), 0.15, 3)
    y = bubbles(dur, rate * v, r, lo, hi, rise=.1, big=.75, heavy=.7, loop=loop)
    y = y / y.std()
    g = bubbles(dur, gurgle * v ** 2, r, 130, 420, rise=.16, big=.5, heavy=.5, ring=.6, loop=loop)
    h = noise(n, r, -2.5, 900, 9000) * (0.6 + 0.4 * v)
    return y + 0.55 * g / (g.std() + 1e-9) + hiss * h / h.std()
