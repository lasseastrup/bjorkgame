"""The headquarters of the monster catchers: the whistle that monsters come to, and what the new monsters sound like."""
from kit import *


@sound('whistle', 'magic', offset=-2)
def whistle_(r):
    """A toy whistle shaped like a muffin, with a pea in it: tu - dii - dirrrrit!"""
    y = Tape(1.1)
    for at, d, a, b, trill in ((0, .10, 'E6', 'E6', 0), (.13, .11, 'A6', 'A6', 0), (.27, .52, 'C#7', 'E7', 1)):
        f0, f1 = hz(a), hz(b)
        t = T(d)
        pea = 1 - .5 * trill * (.5 - .5 * np.cos(2 * np.pi * (21 + 5 * t / d) * t)) ** 1.6            # the pea runs round and shuts the hole
        e = curve(d, (0, 0), (.012, 1), (d - .05, .9), (d, 0)) * pea
        y.add(whistle(d, [(0, f0 * .94), (.10, f0), (.6, f1 if trill else f0), (1, f1 * .98)], r, e, (1, .10, .05, .015), (0, 0), .12), at, .8)
        y.add(rms1(bp(noise(N(d), r, -1), f0 * .7, f0 * 2.6)) * e, at, .035)
    return space(y.x, 'outdoor', -13)


@sound('nogen_burp', 'voice', offset=-4)
def nogen_burp(r):
    """Somebody who is not there has eaten a whole cake: "bub"."""
    y = Tape(.6)
    d = .15
    x = voice(glide(d, (0, 260), (.04, 340), (d, 215)), [(0, 'u'), (.07, 'ø'), (d, 'u')], r, 2.0,
              curve(d, (0, 0), (.008, 1), (.09, .85), (d, 0)), .32, 3600, .10, .04, .22, .35, growl=.4, growl_hz=44)
    y.add(rms1(x), 0, 1).add(click(r, 900, .004), 0, .4)
    y.add(whistle(.07, [(0, 900), (1, 1300)], r, None, (1, .05), (0, 0), .1), .30, .10)
    return space(y.x, 'near', -15)


def _reel(x, speed):
    """Play x from a tape whose speed is `speed(k)`, k = 0..1 over its whole length: 1 = as recorded, 0 = it stands still."""
    n = len(x)
    k = np.linspace(0, 1, n)
    pos = np.clip(np.cumsum(speed(k)), 0, n - 1.001)
    i = pos.astype(int)
    f = pos - i
    return x[i] * (1 - f) + x[np.minimum(i + 1, n - 1)] * f


def _harp(notes, step, dur):
    y = Tape(dur)
    for i, m in enumerate(notes):
        y.add(norm(harp(m, min(1.6, dur - i * step), .4)), i * step, .8)
    return y.x[:N(dur)]


@sound('time_stop', 'magic', offset=-1)
def time_stop(r):
    """Time stops: the music box runs down, the clock says tick .. tock ... tuck, and then there is only a shimmer in the air."""
    y = Tape(2.6)
    x = _harp((84, 79, 76, 72, 79, 76, 72, 67, 76, 72, 67, 64), .055, 1.3)
    y.add(_reel(x, lambda k: np.maximum(1 - k * 1.12, 0) ** 1.25) * curve(1.3, (0, 1), (.9, 1), (1.3, 0)), 0, .9)
    for at, f, a in ((.02, 780, .7), (.20, 640, .8), (.46, 500, .9), (.86, 350, 1.1)):
        y.add(strike('box', f, .5, r, .0008, 1.6), at, a).add(click(r, 2600, .003), at, .22 * a)
    y.add(thump(74, .5, .5, .30), .88, .7)
    for i, m in enumerate((96, 91, 100)):                                              # ... and what is left hangs in the air
        y.add(glock(m, 1.5, .6), .92 + .05 * i, .10)
    return space(y.x, 'magic', -9)


@sound('time_go', 'magic', offset=-1)
def time_go(r):
    """Time goes on: everything is wound up again, faster and faster, until the alarm clock says ding."""
    y = Tape(2.4)
    x = _harp((60, 64, 67, 72, 64, 67, 72, 76, 67, 72, 76, 79, 72, 76, 79, 84, 88), .055, 1.5)
    y.add(_reel(x, lambda k: np.clip(k * 1.5, 0, 1.15) ** 1.1) * curve(1.5, (0, .2), (.5, 1), (1.4, 1), (1.5, 0)), 0, .9)
    at, gap = .04, .26
    for i in range(11):
        y.add(strike('box', 420 + 42 * i, .3, r, .0008, 1.5), at, .55).add(click(r, 3000, .002), at, .16)
        at, gap = at + gap, gap * .80
    for i in range(6):
        y.add(strike('bell', 2093 if i % 2 else 2217, .55, r, .0005, .5), 1.20 + .052 * i, .26)
    return space(y.x, 'magic', -12)


@sound('time_back', 'magic', offset=-3)
def time_back(r):
    """Somebody is wound back: the same steps the other way round, and much too fast."""
    x = _harp((67, 72, 76, 79, 84, 79, 76, 72, 67, 72, 76, 79, 84, 88), .075, 1.25)[::-1].copy()
    d = len(x) / SR
    t = T(d)
    x = x[:len(t)] * (.62 + .38 * np.sign(np.sin(2 * np.pi * 17 * t))) * curve(d, (0, 0), (.05, 1), (d - .12, 1), (d, 0))
    y = Tape(d + .3)
    y.add(lp(x, 6500), 0, .8).add(bp(noise(len(t), r, -1), 700, 3200) * curve(d, (0, 0), (.1, 1), (d - .1, .7), (d, 0)), 0, .05)
    y.add(strike('box', 620, .3, r, .0008, 1.5), d, .7)
    return space(y.x, 'room', -14)


# ---------------------------------------------------------------- Magne, whom everything sticks to

@sound('klonk', 'magic', n=3, offset=-1)
def klonk(r, i):
    """A pot, a pan or a kettle has found him: a little air, and then KLONK. It cannot ring for long, because it sticks."""
    f, mat, body = ((392, 'can', 131), (294, 'plate', 98), (523, 'can', 175))[i - 1]
    y = Tape(.95)
    y.add(whoosh(.13, glide(.13, *[(0, 900), (.13, 2400)]), r, 1.2, curve(.13, (0, 0), (.11, 1), (.13, 0))), 0, .16)
    at = .125
    y.add(strike(mat, f, .7, r, .0004, .55), at, .75).add(strike('bell', f * 1.5, .35, r, .0004, .25), at, .22)
    y.add(thump(body, .3, .5, .11), at, .7).add(click(r, 3200, .003), at, .45)
    for k in range(3):                                                                       # it shivers against the others
        y.add(strike(mat, f * (1.02 + .01 * k), .16, r, .0004, .3), at + .055 + .042 * k + r.uniform(0, .006), .20 * .62 ** k)
    return space(y.x, 'outdoor', -16)


@sound('ting', 'magic', n=2, offset=-4)
def ting(r, i):
    """A teaspoon: ting."""
    f = (1568, 1976)[i - 1]
    y = Tape(.7)
    y.add(whoosh(.10, glide(.10, *[(0, 1800), (.10, 4200)]), r, 1.4, curve(.10, (0, 0), (.08, 1), (.10, 0))), 0, .10)
    at = .095
    y.add(strike('bell', f, .55, r, .0002, .35), at, .6).add(click(r, 5200, .002), at, .35)
    for k in range(4):
        y.add(strike('bell', f * (1 + .006 * k), .10, r, .0002, .2), at + .04 + .031 * k + r.uniform(0, .004), .24 * .6 ** k)
    return space(y.x, 'outdoor', -16)


def _pots(y, r, times, gain=1.0):
    for at in times:
        f = float(r.choice((330, 392, 440, 523, 587, 784, 1175, 1568)))
        thin = f > 700
        y.add(strike('bell' if thin else 'can', f * r.uniform(.97, 1.03), .5, r, .0004, .35 if thin else .5), at, gain * r.uniform(.25, .6))
        y.add(click(r, 2600 if not thin else 4800, .003), at, gain * .2)
        if not thin:
            y.add(thump(f * .33, .2, .4, .08), at, gain * .3)


@sound('magnet_push', 'magic', offset=1)
def magnet_push(r):
    """He has turned round: a deep "wuuum", and every pot and every spoon is thrown off him at once."""
    y = Tape(2.6)
    d = .42
    t = T(d)
    up = np.sin(2 * np.pi * np.cumsum(glide(d, (0, 46), (.30, 92), (d, 240))) / SR)
    y.add(warm(up, 2.4) * curve(d, (0, 0), (.32, 1), (d - .02, .8), (d, 0)), 0, .55)
    y.add(boom(1.2, r, 48, .7, 1.4, .3), .40, .75)
    y.add(whoosh(.75, glide(.75, *[(0, 3200), (.2, 1500), (.75, 420)]), r, .8, curve(.75, (0, 1), (.12, .8), (.75, 0))), .40, .55)
    _pots(y, r, .41 + np.sort(r.uniform(0, 1, 26)) ** 1.7 * .75, .8)
    for k in range(3):                                                                       # and it sings a little in the air
        y.add(strike('bell', (523, 784, 1047)[k], 1.4, r, .0006, .8), .42 + .02 * k, .10)
    return space(y.x, 'outdoor', -12)


@sound('clatter', 'magic', offset=0)
def clatter(r):
    """It rains kitchen things. The lid is the last one: it rolls round and round and round on its edge, wub wub wubwubwub."""
    y = Tape(3.4)
    _pots(y, r, np.sort(r.uniform(0, 1.0, 22)) ** 1.1, .9)
    at, gap = .95, .26
    while gap > .018:
        y.add(strike('plate', 430 * r.uniform(.99, 1.01), .22, r, .0006, .3), at, .30 * min(1, gap / .10 + .35)).add(click(r, 3000, .002), at, .10)
        at, gap = at + gap, gap * .865
    y.add(strike('plate', 420, .5, r, .0005, .5), at + .02, .4)
    return space(y.x, 'outdoor', -14)


@sound('magnet_loop', 'magic', loop=True, offset=-8)
def magnet_loop(r):
    """The air round him hums, and small iron things shiver in it."""
    d = 4.0
    t = T(d)
    y = Tape(d, loop=True)
    hum = sum(a * np.sin(2 * np.pi * round(65.4 * h * d) / d * t + h * h) for h, a in ((1, 1), (2, .55), (3, .32), (4, .12), (5, .08)))
    y.add(hum * (1 + .30 * np.sin(2 * np.pi * 1.5 * t) + .12 * np.sin(2 * np.pi * 4.75 * t)), 0, .5)
    for at in np.arange(0, d, 1 / 9.0):
        y.add(strike('bell', float(r.choice((1568, 1760, 2093))), .08, r, .0004, .15), at + r.uniform(0, .02), .035 * r.uniform(.3, 1))
    return space(y.x, 'near', -20, loop=True)
