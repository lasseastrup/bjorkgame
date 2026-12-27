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
