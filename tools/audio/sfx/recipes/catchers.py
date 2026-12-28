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


# ---------------------------------------------------------------- Hulda, whose holes fall out of her pocket

def _slide(d, pts, r, wob=(7.5, .022), air=.10):
    """A slide whistle: the sound of falling down, and of coming up again."""
    t = T(d)
    e = curve(d, (0, 0), (.02, 1), (d * .7, .85), (d, 0)) * (1 - .12 * np.sin(2 * np.pi * wob[0] * t) ** 2)
    return whistle(d, pts, r, e, (1, .16, .07, .02), wob, air)


def _crumbs(y, r, at, n, spread, gain):
    """Earth that lets go."""
    for k in range(n):
        q = at + spread * r.uniform(0, 1) ** 1.6
        y.add(strike('skin', r.uniform(190, 520), .07, r, .0012, .35), q, gain * r.uniform(.2, 1)).add(click(r, r.uniform(700, 1900), .003), q, gain * r.uniform(.1, .45))


@sound('hole_open', 'magic', offset=-3)
def hole_open(r):
    """The ground says "oop", as a mouth does, and there is a hole in it. A few crumbs fall in."""
    y = Tape(1.0)
    d = .20
    f = glide(d, (0, 105), (.06, 150), (d, 330))
    t = T(d)
    y.add(warm(np.sin(2 * np.pi * np.cumsum(f) / SR), 1.8) * curve(d, (0, 0), (.012, .8), (.13, 1), (d, 0)), .03, .8)
    y.add(voice(f * 1.0, [(0, 'u'), (.10, 'o'), (d, 'u')], r, 2.2, curve(d, (0, 0), (.02, 1), (.15, .9), (d, 0)), .25, 2600, .08, .03, .2, .3), .03, .35)
    y.add(whoosh(.24, glide(.24, (0, 260), (.24, 1100)), r, .9, curve(.24, (0, 0), (.15, 1), (.24, 0))), 0, .25)
    y.add(strike('rubber', 330, .25, r, .001, .6), .22, .35)
    _crumbs(y, r, .20, 9, .42, .32)
    for k, n in enumerate((76, 83)):                                                          # and there is something down there
        y.add(strike('glass', 440 * 2 ** ((n - 69) / 12), .8, r, .0006, .9), .24 + .06 * k, .07)
    return space(y.x, 'magic', -14)


@sound('hole_close', 'magic', offset=-5)
def hole_close(r):
    """And shut: "bloop", and a pat on the grass."""
    y = Tape(.75)
    d = .16
    f = glide(d, (0, 420), (d, 120))
    y.add(warm(np.sin(2 * np.pi * np.cumsum(f) / SR), 1.7) * curve(d, (0, 0), (.01, 1), (.11, .8), (d, 0)), 0, .75)
    y.add(whoosh(.18, glide(.18, (0, 1200), (.18, 300)), r, .9, curve(.18, (0, .2), (.10, 1), (.18, 0))), 0, .22)
    y.add(thump(96, .22, .5, .08), .16, .7).add(bp(noise(N(.09), r, -1), 300, 2200) * curve(.09, (0, 1), (.09, 0)), .16, .22)
    _crumbs(y, r, .17, 3, .10, .25)
    return space(y.x, 'near', -18)


@sound('hole_fall', 'magic', offset=-3)
def hole_fall(r):
    """Somebody falls in: wheeeeeeuuuu, further and further down, and it comes back from the walls."""
    y = Tape(1.9)
    d = 1.05
    x = _slide(d, [(0, 1500), (.10, 1660), (.35, 1320), (.7, 760), (1, 380)], r)
    x = x * curve(d, (0, 1), (.4, .85), (d, .35))
    y.add(x, 0, .75)
    for k in (1, 2, 3):                                                                        # the walls
        y.add(lp(x, 2600 / k), .13 * k, .24 * .62 ** (k - 1))
    y.add(whoosh(.9, glide(.9, (0, 1600), (.9, 320)), r, .8, curve(.9, (0, 0), (.12, 1), (.9, 0))), .02, .30)
    _crumbs(y, r, .04, 6, .5, .22)
    return space(y.x, 'hall', -12)


@sound('hole_pop', 'magic', offset=0)
def hole_pop(r):
    """Out again like a cork, and up through the air: POP - wheeep!"""
    y = Tape(1.1)
    d = .07
    f = glide(d, (0, 210), (d, 760))
    y.add(warm(np.sin(2 * np.pi * np.cumsum(f) / SR), 1.6) * curve(d, (0, 0), (.004, 1), (.045, .8), (d, 0)), 0, .9)
    y.add(click(r, 1500, .005), .0, .5).add(thump(150, .2, .6, .06), .005, .6).add(strike('rubber', 520, .12, r, .0008, .5), .01, .5)
    y.add(_slide(.34, [(0, 620), (.45, 1250), (1, 1980)], r, (9, .015)), .06, .42)
    _crumbs(y, r, .05, 10, .55, .30)
    return space(y.x, 'outdoor', -15)


@sound('tunnel_loop', 'magic', loop=True, offset=-3)
def tunnel_loop(r):
    """On the way from one hole to another: the wind of the fall goes round and round, and the crystals ring as one goes by."""
    d = 6.0
    t = T(d)
    y = Tape(d, loop=True)
    n = noise(N(d), r, -1)
    fade = curve(d, (0, 0), (.4, 1), (d, 1))
    n = n * fade + np.roll(n, N(.4)) * (1 - fade)
    turn = .5 + .5 * np.sin(2 * np.pi * 3 / d * t)
    y.add(rms1(bp(n, 260, 900)) * (.55 + .45 * turn), 0, .34).add(rms1(bp(n, 1100, 3400)) * (.25 + .75 * (1 - turn)) ** 1.4, 0, .16)
    low = sum(a * np.sin(2 * np.pi * round(f * d) / d * t + f) for f, a in ((55, 1), (82.4, .7), (110, .45), (164.8, .22)))
    y.add(warm(low * .6, 1.3) * (.8 + .2 * np.sin(2 * np.pi * 2 / d * t)), 0, .22)
    scale = (72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96)
    at = 0.0
    k = 0
    while at < d - .02:                                                                        # up and down they go, like a harp
        i = int(round(5 + 4.6 * np.sin(2 * np.pi * 2 * at / d) + r.uniform(-1.4, 1.4)))
        f = 440 * 2 ** ((scale[int(np.clip(i, 0, len(scale) - 1))] - 69) / 12)
        y.add(strike('glass' if k % 3 else 'bell', f, 1.1, r, .0006, .8), at, .085 * r.uniform(.45, 1))
        at += r.uniform(.085, .16)
        k += 1
    return space(y.x, 'magic', -10, loop=True)


# ---------------------------------------------------------------- Ogsaa, who can look like anybody

@sound('shift', 'magic', n=3, offset=-4)
def shift(r, i):
    """Somebody becomes somebody else: a handful of wooden notes is shaken like a dice cup, a puff, and there they stand."""
    y = Tape(1.1)
    row = {1: (72, 76, 79, 84, 81, 86, 91), 2: (91, 86, 84, 79, 84, 88, 93), 3: (74, 81, 77, 84, 79, 88, 96)}[i]
    for k, n in enumerate(row):
        f = 440 * 2 ** ((n - 69) / 12)
        y.add(strike('marimba', f, .30, r, .0009, .55), .030 * k + .004 * r.uniform(0, 1), .30 + .05 * k)
    y.add(whoosh(.34, glide(.34, (0, 500), (.16, 2100), (.34, 800)), r, .8, curve(.34, (0, 0), (.14, 1), (.34, 0))), .06, .34)
    y.add(thump(150, .14, .5, .05), .20, .45)
    for k, n in enumerate((96, 100, 103, 108)):
        y.add(strike('glass', 440 * 2 ** ((n - 69) / 12) * r.uniform(.998, 1.002), .55, r, .0005, .8), .24 + .045 * k, .055)
    return space(y.x, 'magic', -15)


@sound('echo_pop', 'magic', n=3, offset=-3)
def echo_pop(r, i):
    """It was only a soap bubble that looked like somebody. "Pip!", and a few drops."""
    y = Tape(.7)
    d = .075
    f = glide(d, (0, 520 + 70 * i), (d, 1350 + 160 * i))
    y.add(np.sin(2 * np.pi * np.cumsum(f) / SR) * curve(d, (0, 0), (.004, 1), (.045, .8), (d, 0)), 0, .55)
    y.add(click(r, 2600, .004), .062, .8).add(bp(noise(N(.05), r, 0), 900, 6000) * curve(.05, (0, 1), (.05, 0)), .062, .34)
    y.add(strike('rubber', 300 + 40 * i, .16, r, .001, .5), .062, .30)
    for k in range(7):
        g0 = r.uniform(1100, 2700)
        dd = .035
        y.add(np.sin(2 * np.pi * np.cumsum(glide(dd, (0, g0), (dd, g0 * 1.7))) / SR) * curve(dd, (0, 0), (.004, 1), (dd, 0)), .10 + .34 * r.uniform(0, 1) ** 1.3, r.uniform(.04, .14))
    return space(y.x, 'near', -18)


@sound('film_burst', 'magic', offset=-2)
def film_burst(r):
    """A soap film as big as a gate: it sings when it is torn, and then it rains for a moment."""
    y = Tape(1.8)
    d = .22
    t = T(d)
    f = glide(d, (0, 190), (.05, 260), (d, 980))
    y.add(warm(np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f) / SR), 1.4) * curve(d, (0, 0), (.006, 1), (.12, .7), (d, 0)), .02, .5)
    y.add(whoosh(.42, glide(.42, (0, 400), (.12, 3200), (.42, 1200)), r, .7, curve(.42, (0, 0), (.08, 1), (.42, 0))), 0, .55)
    y.add(click(r, 1700, .008), .02, .9).add(thump(110, .22, .6, .07), .02, .6)
    for k in range(34):
        g0 = r.uniform(700, 2900)
        dd = r.uniform(.025, .05)
        y.add(np.sin(2 * np.pi * np.cumsum(glide(dd, (0, g0), (dd, g0 * 1.75))) / SR) * curve(dd, (0, 0), (.004, 1), (dd, 0)), .12 + .95 * r.uniform(0, 1) ** 1.5, r.uniform(.03, .16))
    for k, n in enumerate((79, 83, 86, 91, 95, 98)):
        y.add(strike('glass', 440 * 2 ** ((n - 69) / 12), 1.1, r, .0006, .9), .10 + .055 * k, .06)
    return space(y.x, 'outdoor', -13)


# ---------------------------------------------------------------- Tot, a cloud that has to be blown home

@sound('pust', 'magic', n=3, offset=-2)
def pust(r, i):
    """In through the nose, and out through a round mouth: hhh - FUUUUU, and the wind it makes whistles a little at the end."""
    y = Tape(1.35)
    y.add(bp(noise(N(.14), r, -1), 700, 2400) * curve(.14, (0, 0), (.09, 1), (.14, 0)), 0, .20)
    d = .62 + .05 * i
    n = noise(N(d), r, -.6)
    lips = bp(n, 330 + 40 * i, 900 + 90 * i) * .9 + bp(n, 1500, 4200) * .34                    # the mouth is a pipe with a round end
    y.add(rms1(lips) * curve(d, (0, 0), (.05, 1), (.30, .85), (d, 0)), .14, .36)
    y.add(whoosh(d + .3, glide(d + .3, (0, 420), (.28, 1150 + 160 * i), (d + .3, 520)), r, 1.6, curve(d + .3, (0, 0), (.20, 1), (d + .3, 0))), .20, .50)
    y.add(whistle(.55, [(0, 980 + 90 * i), (.4, 1330 + 120 * i), (1, 1120 + 90 * i)], r, amp=curve(.55, (0, 0), (.2, 1), (.55, 0)), partials=(1,), vib=(5, .012), air=.5), .34, .07)
    return space(y.x, 'outdoor', -17)


@sound('pust_alle', 'magic', offset=0)
def pust_alle(r):
    """Ten children blow at the same time. It becomes a proper wind, and it goes upwards."""
    y = Tape(2.6)
    for k in range(10):
        d = r.uniform(.6, .95)
        n = noise(N(d), r, -.6)
        f = r.uniform(300, 620)
        y.add(rms1(bp(n, f, f * 2.6) + .3 * bp(n, 1500, 4200)) * curve(d, (0, 0), (.06, 1), (d * .5, .8), (d, 0)), r.uniform(0, .22), .15)
    y.add(whoosh(2.0, glide(2.0, (0, 260), (.7, 900), (2.0, 2300)), r, 1.3, curve(2.0, (0, 0), (.5, 1), (1.2, .8), (2.0, 0))), .18, .70)
    y.add(whoosh(1.9, glide(1.9, (0, 160), (.8, 420), (1.9, 700)), r, .9, curve(1.9, (0, 0), (.6, 1), (1.9, 0))), .22, .55)
    y.add(whistle(1.3, [(0, 520), (.5, 1150), (1, 2050)], r, amp=curve(1.3, (0, 0), (.6, 1), (1.3, 0)), partials=(1,), vib=(5, .01), air=.6), .65, .09)
    return space(y.x, 'outdoor', -14)


@sound('plip', 'magic', n=4, offset=-7)
def plip(r, i):
    """One drop on the brim of a very large hat."""
    y = Tape(.42)
    f0 = (760, 910, 840, 1020)[i - 1]
    d = .055
    y.add(np.sin(2 * np.pi * np.cumsum(glide(d, (0, f0), (d, f0 * 1.9))) / SR) * curve(d, (0, 0), (.003, 1), (.03, .6), (d, 0)), .012, .60)
    y.add(click(r, 2400, .003), 0, .7).add(strike('rubber', f0 * .42, .12, r, .0007, .5), .002, .42)
    for k in range(3):
        g0 = r.uniform(1500, 2900)
        y.add(np.sin(2 * np.pi * np.cumsum(glide(.03, (0, g0), (.03, g0 * 1.6))) / SR) * curve(.03, (0, 0), (.004, 1), (.03, 0)), .07 + .05 * k + r.uniform(0, .03), .10)
    return space(y.x, 'near', -17)


@sound('paraply', 'magic', offset=-3)
def paraply(r):
    """The catch goes click, the cloth goes FLUP, and eight ribs stand and tremble."""
    y = Tape(.75)
    y.add(click(r, 3200, .003), 0, .5).add(strike('bar', 1900, .06, r, .0004, .6), .001, .22)
    y.add(whoosh(.17, glide(.17, (0, 500), (.12, 1500), (.17, 900)), r, .8, curve(.17, (0, 0), (.13, 1), (.17, 0))), .04, .5)
    y.add(thump(132, .20, .65, .06), .19, .9).add(bp(noise(N(.12), r, -.6), 400, 3800) * curve(.12, (0, 1), (.03, .4), (.12, 0)), .185, .55)
    for k in range(8):
        y.add(strike('bar', r.uniform(1300, 2300), .09, r, .0005, .45), .20 + .012 * k + r.uniform(0, .02), .055)
    return space(y.x, 'near', -18)


@sound('skypuf', 'magic', offset=0)
def skypuf(r):
    """A cloud as large as a house sits down in the grass: a long breath, a very soft bump, and a few small bells she has brought from above."""
    y = Tape(3.4)
    y.add(whoosh(1.5, glide(1.5, (0, 900), (1.5, 170)), r, .9, curve(1.5, (0, 0), (.9, 1), (1.5, .1))), 0, .60)
    y.add(boom(1.5, r, 46.0, 1.1), 1.18, .42).add(thump(72, .8, .5, .16), 1.18, .55)
    y.add(rms1(bp(noise(N(1.5), r, -1.4), 110, 900)) * curve(1.5, (0, 0), (.10, 1), (.5, .45), (1.5, 0)), 1.18, .34)
    for k, n in enumerate((79, 84, 86, 91, 96)):
        y.add(strike('bell' if k % 2 else 'glass', 440 * 2 ** ((n - 69) / 12), 1.6, r, .0012, .7), 1.35 + .11 * k, .065)
    return space(y.x, 'outdoor', -12)


# --- Bum: his stomach is a drum -----------------------------------------------------------------------------------
def tummy(r, f, d=1.0, hard=1.0):
    """A big round drum with somebody inside. A tablet cannot play the lowest note, so the skin sings above it, and it says "bum"."""
    y = Tape(d)
    t = T(d)
    bend = f * (1 + .42 * hard * np.exp(-t / .032))
    p = 2 * np.pi * np.cumsum(bend) / SR
    for k, (m, a, t60) in enumerate(((1, .80, .60), (1.59, .78, .44), (2.14, .72, .36), (2.65, .56, .28), (3.16, .42, .22), (4.06, .26, .16))):
        y.add(np.sin(m * p + .7 * k) * np.exp(-6.9 * t / t60) * np.clip(t / .003, 0, 1), 0, .46 * a)
    y.add(strike('skin', f * 1.02, d, r, .004, .8), 0, .34 * hard)
    y.add(rms1(bp(noise(N(.05), r, -1.0), 240, 1500)) * curve(.05, (0, 0), (.004, 1), (.05, 0)), 0, .16 * hard)  # felt on skin
    return y.x


@sound('bum', 'magic', n=3, offset=0)
def bum(r, i):
    """BUM, near by."""
    return space(warm(tummy(r, (86, 92, 80)[i - 1]), 1.4), 'outdoor', -19)


@sound('bum_fjern', 'magic', offset=0)
def bum_fjern(r):
    """The same from behind the hills: only the round part of it is left, and a little echo."""
    x = lp(tummy(r, 88, 1.0, .7), 620)
    y = Tape(1.9).add(x, 0, 1).add(lp(x, 380), .34, .34).add(lp(x, 260), .71, .15)
    return space(y.x, 'outdoor', -12)


@sound('bum_finger', 'magic', n=2, offset=-7)
def bum_finger(r, i):
    """One finger, when somebody is asleep."""
    return space(tummy(r, (124, 139)[i - 1], .45, .35), 'near', -20)


@sound('svamp', 'magic', offset=-1)
def svamp(r):
    """A toadstool that is a drum. It is tuned to D and is played at other speeds for the other notes."""
    f = 293.66
    y = Tape(1.1)
    y.add(strike('marimba', f, 1.0, r, .0022, 1.0), 0, .62).add(strike('skin', f / 2, .6, r, .003, .9), 0, .40)
    y.add(thump(f / 2, .26, .35, .16), 0, .42).add(strike('bar', f * 2, .7, r, .0016, .6), .002, .10)
    return space(y.x, 'near', -17)


def palms(r, f=1.0, d=.16):
    """Two hands: a hollow between them, and the skin."""
    y = Tape(d)
    for k, at in enumerate((0, .0045 * r.uniform(.7, 1.3), .011 * r.uniform(.8, 1.2))):
        y.add(rms1(bp(noise(N(.09), r, 0), 900 * f, 2900 * f)) * curve(.09, (0, 0), (.0012, 1), (.014, .34), (.09, 0)), at, (.5, .7, 1.0)[k])
    y.add(rms1(bp(noise(N(.12), r, -1), 480 * f, 900 * f)) * curve(.12, (0, 0), (.003, 1), (.12, 0)), .011, .5)
    return y.x


@sound('klap', 'magic', n=3, offset=-3)
def klap(r, i):
    """Children clap: never quite at the same time."""
    y = Tape(.7)
    for k in range((4, 6, 9)[i - 1]):
        y.add(palms(r, r.uniform(.85, 1.35)), abs(r.normal(0, .016)), r.uniform(.5, 1.0))
    return space(y.x, 'outdoor', -16)


@sound('stamp', 'magic', n=2, offset=0)
def stamp(r, i):
    """A boot that means it, and the ground answers."""
    f = (112, 100)[i - 1]
    y = Tape(1.0)
    y.add(thump(f, .5, .7, .24, r), 0, .8).add(boom(.8, r, 60.0, .5, 1.5, .4), 0, .22)
    y.add(strike('log', f * 2.2, .4, r, .003, .8), 0, .62).add(strike('skin', f * 1.7, .3, r, .003, .7), 0, .40)
    _crumbs(y, r, .03, 9, .16, .04)
    return space(y.x, 'outdoor', -17)


@sound('bum_kaempe', 'huge', offset=0)
def bum_kaempe(r):
    """The largest heart there is, one single stroke of it: the whole island is the skin, and afterwards all the cups on it rattle."""
    d = 4.6
    y = Tape(d)
    t = T(3.6)
    p = 2 * np.pi * np.cumsum(46 * (1 + .55 * np.exp(-t / .07))) / SR
    for k in range(1, 9):
        y.add(np.sin(k * p + .5 * k) * np.exp(-6.9 * t / (2.7 / k ** .55)) * np.clip(t / .012, 0, 1), 0, .46 * .90 ** (k - 1))
    y.add(boom(3.4, r, 38.0, 2.4, 1.8, .7), 0, .55).add(tummy(r, 110, 1.4), 0, .55)
    y.add(rms1(bp(noise(N(2.6), r, -2.2), 90, 700)) * curve(2.6, (0, 0), (.25, 1), (.9, .45), (2.6, 0)), .18, .12)
    for k in range(16):
        at = .22 + .085 * k + r.uniform(0, .04)
        y.add(strike(('glass', 'plate', 'can')[k % 3], r.uniform(1500, 3600), .25, r, .0012, .5), at, .055 * np.exp(-1.3 * (at - .2)))
    return space(warm(y.x, 1.3), 'hall', -13)


# --- Gab, who yawns, and everybody who catches it -------------------------------------------------------------------------------
def _yawn(r, notes, path, scale, dur, air=.5, smack=0, **kw):
    """In with the air, out with the voice: the mouth goes from round to wide open to nearly shut, and the voice falls all the way down.

    notes: [(second, Hz)] of the voice.  air: seconds of breath before it.  smack: how often the lips say njam afterwards."""
    y = Tape(air + dur + .35 + .2 * smack)
    y.add(breathe(air + .06, [(0, 'u'), (air * .5, 'ø'), (air, 'a')], r, scale, curve(air + .06, (0, 0), (air * .7, 1), (air, .5), (air + .06, 0)), -1.0, 1.9), 0, .16)
    amp = curve(dur, (0, 0), (.10, .75), (dur * .34, 1), (dur * .62, .72), (dur * .86, .28), (dur, 0))
    x = voice(glide(dur, *notes), path, r, scale, amp, vibrato=(4.3, .012), **kw)
    y.add(rms1(x) , air, 1)
    y.add(breathe(dur + .3, [(0, path[0][1]), (dur * .4, 'a'), (dur, 'ø'), (dur + .3, 'u')], r, scale, curve(dur + .3, (0, 0), (.12, .7), (dur * .5, .8), (dur * .9, 1), (dur + .3, 0)), -1.2, 1.9), air, .13)
    for k in range(smack):
        at = air + dur + .16 + .21 * k
        y.add(click(r, 1500 / (1 + .2 * k), .006), at, .10).add(rms1(bp(noise(N(.05), r, -1), 500 * scale, 1900 * scale)) * curve(.05, (0, 0), (.006, 1), (.05, 0)), at, .10)
    return y.x


@sound('gab', 'voice', offset=2)
def gab(r):
    """The yawn itself: as large as a duvet and just as soft. It starts deep down in a stomach and comes rolling across the lawn."""
    d = 2.3
    kw = dict(oq=.71, tilt=1760, breath=.12, jitter=.015, shimmer=.085, sub=.50, wide=1.08)
    x = _yawn(r, [(0, 130), (.18, 182), (.75, 236), (1.25, 213), (1.8, 148), (d, 94)], [(0, 'o'), (.25, 'å'), (.7, 'a'), (1.3, 'a'), (1.8, 'å'), (d, 'u')], .72, d, .30, 2, **kw)
    y = Tape(len(x) / SR + .1).add(x, 0, 1)
    f = np.interp(np.linspace(0, 1, N(1.9)), [0, .25, 1], [260, 620, 180])
    y.add(whoosh(1.9, f, r, .9, curve(1.9, (0, 0), (.35, 1), (1.0, .6), (1.9, 0)), -2.6, .1), .34, .15)     # and what it takes with it
    return space(warm(y.x, 2.0), 'outdoor', -11)


@sound('gaab', 'voice', n=4, offset=-3)
def gaab(r, i):
    """It is catching. Four children: one who tries to stop it, one like a kitten, one with everything, and one who falls asleep on the way."""
    kw = dict(oq=.62, tilt=3000, breath=.12, jitter=.010, shimmer=.05)
    dur, air, sc, smack, notes, path = (
        (.72, .22, 1.24, 0, [(0, 300), (.12, 392), (.34, 372), (.72, 262)], [(0, 'ə'), (.2, 'æ'), (.5, 'a'), (.72, 'm')]),
        (.86, .30, 1.36, 1, [(0, 392), (.16, 545), (.40, 498), (.86, 300)], [(0, 'ø'), (.2, 'a'), (.55, 'æ'), (.86, 'ə')]),
        (1.35, .34, 1.20, 1, [(0, 262), (.25, 415), (.62, 440), (.95, 330), (1.35, 215)], [(0, 'o'), (.25, 'a'), (.8, 'a'), (1.1, 'å'), (1.35, 'u')]),
        (1.55, .26, 1.28, 0, [(0, 330), (.20, 392), (.55, 350), (1.05, 262), (1.55, 196)], [(0, 'a'), (.4, 'a'), (.9, 'å'), (1.55, 'm')]),
    )[i - 1]
    return space(_yawn(r, notes, path, sc, dur, air, smack, **kw), 'near', -17)


@sound('klokke', 'magic', offset=-5)
def klokke(r):
    """The bell in the dream: Mester Jakob is played on it, so it is a D and nothing but a D, and it dies away like breath on a window."""
    f = 587.33
    y = Tape(3.0)
    t = T(2.9)
    for k, a, t60 in ((1, 1.0, 2.7), (2.0, .30, 1.7), (2.996, .16, 1.1), (4.07, .07, .7), (5.43, .035, .35)):
        for s in (-.35, .35):                                                          # two that nearly agree: the light in it moves
            y.add(np.sin(2 * np.pi * (f * k + s) * t) * np.exp(-6.9 * t / t60) * np.clip(t / .004, 0, 1), 0, .5 * a)
    y.add(norm(glock(86, 1.6, .8)), 0, .20).add(norm(harp(74, 1.8, .9)), 0, .26)
    y.add(rms1(bp(noise(N(.03), r, -1), 900, 2600)) * curve(.03, (0, 0), (.002, 1), (.03, 0)), 0, .02)   # felt
    return space(y.x, 'magic', -9)


@sound('hane', 'voice', offset=-1)
def hane(r):
    """Ky-ke-li-kyyy! Somewhere behind the bakery it is morning. (A beak is a short pipe: its first resonance lies where ours has the third.)"""
    y, at, base = Tape(2.6), 0.0, 709
    kw = dict(oq=.35, tilt=7700, breath=.20, jitter=.030, shimmer=.08, growl_hz=23, wide=1.41, extra=.07)
    for d, notes, a, open_, gap, end in (
        (.144, [(0, .62), (.4, .86), (1, .80)], .55, .95, .107, .94),
        (.097, [(0, .76), (.4, .92), (1, .84)], .62, 1.0, .061, .94),
        (.327, [(0, .78), (.5, 1.06), (1, .98)], .85, 1.1, .039, .94),
        (.950, [(0, .92), (.12, 1.12), (.42, 1.038), (.72, 1.055), (1, .758)], 1.0, 1.05, 0, .80),
    ):
        last = not gap
        beak = lambda k: tuple(f * k * open_ for f in (1470, 2539, 4565, 6707))
        amp = curve(d, (0, 0), (.03, 1), (d * .45, .95), (d * .8, .5), (d, 0)) if last else curve(d, (0, 0), (.018, 1), (d * .6, .92), (d, 0))
        y.add(rms1(voice(glide(d, *[(u * d, base * h) for u, h in notes]), [(0, beak(.92)), (d * .3, beak(1)), (d, beak(end))], r, amp=amp,
                         sub=np.linspace(.087, .29, N(d)) if last else .087, growl=.34 if last else 0, **kw)), at, a)
        at += d + gap
    return space(y.x[:N(at + .25)], 'outdoor', -8.4)
