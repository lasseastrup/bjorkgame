"""Places. Twenty-four seconds of air each, in stereo, that never says anything twice.

Rules: weather and textures only. Birds, frogs and gulls are sent in by the game itself, so here they are at
most a blur on the horizon. Gusts travel: what the left ear hears, the right ear hears a moment later.
"""
from kit import *

D = 24.0
n = N(D)


def pair(r, make):
    """The same weather in both ears, but not the same grains: make(rng, ear) for ear 0 and 1."""
    return np.column_stack([make(rng(f'{r.integers(1 << 30)}'), c) for c in (0, 1)])


def gusts(r, rate=.12, sharp=1.6):
    """0..1, slow, seamless. The breathing of a landscape."""
    g = wander(n, rate, r, True) + .45 * wander(n, rate * 3.3, r, True) + .18 * wander(n, rate * 11, r, True)
    return 1 / (1 + np.exp(-sharp * g / g.std()))


def later(x, sec):
    return np.roll(x, N(sec))


def breeze(r, g, lo, hi, q=.9, colour=-3.2):
    """Noise whose colour and level follow the gust."""
    x = noise(n, r, colour, 110, 12000)
    f = lo * (hi / lo) ** g
    y = svf(np.tile(x, 2), np.tile(f, 2), q, 'bp')[n:]
    return y / y.std() * (.25 + g ** 1.4)


def hum(r, notes, level=1.0):
    """Air columns answering: noise so narrow that it almost becomes a tone, but never quite."""
    y = np.zeros(n)
    x = noise(n, r, 0, 40, 5000)
    for f, a in notes:
        z = circ(lambda v: svf(svf(v, f, 28, 'bp'), f, 28, 'bp'), x)
        y += a * z / z.std() * (1 + .5 * wander(n, .10, r, True))
    return level * y


def swells(r, times, widths, lift=2.0):
    """Waves far away: broad, asymmetric, overlapping."""
    t = T(D)
    y = np.zeros(n)
    for at, w in zip(times, widths):
        u = (t - at) % D
        y += (u / (w * .42)) ** lift * np.exp(lift * (1 - u / (w * .42))) * (u < 3 * w)
    return y / y.max()


def horizon(r, density, lo=2600.0, hi=5600.0):
    """Birds a kilometre away: hundreds of chirps that the air has rubbed out."""
    y = Tape(D, loop=True)
    for t0 in scatter(np.full(n, density), r):
        d = r.uniform(.05, .16)
        a, b = np.exp(r.uniform(np.log(lo), np.log(hi), 2)) / 1000
        y.add(whistle(d, [(0, a * 1000), (1, (a * .6 + b * .4) * 1000)], r, None, (1,), air=0), t0, r.uniform(.2, 1))
    return space(y.x, 'forest', 4, loop=True) - y.x                                          # only the echo


def put(*layers):
    """Each layer ((n,) or (n,2), gain): normalised to the same loudness first, so the gains can be read."""
    out = np.zeros((n, 2))
    for x, a in layers:
        x = x if x.ndim == 2 else np.column_stack([x, x])
        out += a * x / np.sqrt((x ** 2).mean())
    return out


# ----------------------------------------------------------------

@sound('amb_hill', 'ambience', loop=True)
def amb_hill(r):
    """Warm grass, a view to every side, and the sea if one listens."""
    g = gusts(r)
    air = pair(r, lambda q, c: breeze(q, later(g, .7 * c), 210, 620))
    grass = pair(r, lambda q, c: rustle(D, later(g, .35 + .7 * c) ** 1.5, q, 2600, 9000, 1500, True, .3, 1500))
    sea = pair(r, lambda q, c: circ(lambda x: lp(x, 620), noise(n, q, -2.6, 70, 3000)) * (.35 + swells(q, (1.5 + c, 9.6, 16.4), (7, 8, 7.5))))
    insects = pair(r, lambda q, c: noise(n, q, 0, 5200, 7600) * np.clip(1 + .8 * wander(n, 3, q, True), 0, 3))
    birds = pair(r, lambda q, c: horizon(q, 5))
    return put((air, .85), (grass, .34), (sea, .40), (insects, .03), (birds, .11))


@sound('amb_forest', 'ambience', loop=True)
def amb_forest(r):
    """High up the leaves talk, down here it is quiet and smells of mushrooms."""
    g = gusts(r, .10)
    crown = pair(r, lambda q, c: rustle(D, .25 + .75 * later(g, 1.1 * c) ** 1.3, q, 2100, 8200, 4200, True, .35, 1200))
    crown = np.column_stack([space(crown[:, c], 'forest', -8, loop=True) for c in (0, 1)])
    trunks = pair(r, lambda q, c: breeze(q, later(g, .3 + 1.1 * c), 150, 430, .8))
    floor = pair(r, lambda q, c: dust(D, 5, q, 900, 4200, (.7, 2.2), .6, True))              # needles, beetles, something small
    birds = pair(r, lambda q, c: horizon(q, 11, 2200, 6200))
    return put((trunks, .75), (crown, .75), (floor, .05), (birds, .17))


def grasshopper(r, f, rate, on):
    """One stridulating leg: soft ticks in a narrow band, on and off as it pleases."""
    x = noise(n, r, 0, f * .85, f * 1.18)
    t = T(D)
    c = round(rate * D)
    return x * np.clip(np.sin(2 * np.pi * c / D * t + r.uniform(0, 6)), 0, 1) ** 2 * on


@sound('amb_meadow', 'ambience', loop=True)
def amb_meadow(r):
    """High summer: everything that has legs plays on them."""
    g = gusts(r, .09)

    def choir(q, c):
        y = np.zeros(n)
        for k in range(9):
            f = q.uniform(4600, 8200)
            on = np.clip(.45 + 1.1 * wander(n, .16, q, True), 0, 1.2)
            y += grasshopper(q, f, q.uniform(9, 26), on) * q.uniform(.4, 1)
        return y

    def bees(q, c):
        y = np.zeros(n)
        for k in range(5):
            f = q.uniform(165, 260) * np.exp(.05 * wander(n, .9, q, True) + .015 * wander(n, 6, q, True))
            f *= round(f.sum() / SR) / (f.sum() / SR)
            p = 2 * np.pi * np.cumsum(f) / SR
            y += sum(np.sin(h * p + h * h) / h for h in range(1, 9)) * np.clip(wander(n, .22, q, True) + .2, 0, 2) ** 1.5
        return circ(lambda x: lp(x, 1500), y)

    air = pair(r, lambda q, c: breeze(q, later(g, .8 * c), 190, 520))
    wheat = pair(r, lambda q, c: rustle(D, .15 + .85 * later(g, .3 + .8 * c) ** 1.6, q, 3000, 9500, 2600, True, .3, 1700))
    return put((air, .8), (wheat, .42), (pair(r, choir), .17), (pair(r, bees), .035), (pair(r, lambda q, c: horizon(q, 9)), .12))


@sound('amb_beach', 'ambience', loop=True)
def amb_beach(r):
    """Small Danish waves: lift, lean over, fall, and run up the sand with a thousand bubbles."""
    t = T(D)
    out = np.zeros((n, 2))
    waves = ((.6, 1, 7.6, -.4), (5.4, .70, 6.4, .5), (9.5, .92, 7.8, .1), (14.9, .62, 6.0, -.6), (19.2, .84, 7.2, .35))
    for k, (at, size, w, side) in enumerate(waves):
        for c in (0, 1):
            q = rng(f'wave {k} {c}')
            u = (t - at - .22 * side * (1 if c else -1)) % D
            lift = np.clip(u / 2.3, 0, 1) ** 2.4
            level = np.where(u < 2.3, lift, np.exp(-(u - 2.3) / (w * .24)))
            f = 420 * (2600 / 420) ** (level ** .8)
            x = noise(n, q, -2.6, 130, 12000)
            surf = svf(np.tile(x, 2), np.tile(f, 2), .55, 'lp')[n:] * level
            run = np.clip((u - 2.1) / .9, 0, 1) ** 1.5 * np.exp(-np.clip(u - 3.0, 0, None) / (w * .25)) * (u >= 2.1)
            foam = noise(n, q, -1.5, 900, 9000) * run * np.clip(1 + .35 * wander(n, 9, q, True), .1, 3)
            fizz = bubbles(D, 2200 * run + .1, q, 900, 5200, rise=.06, big=.3, heavy=.6, loop=True)
            back = np.exp(-.5 * ((u - w * .80) / .9) ** 2)
            pebbles = dust(D, 260 * back + .1, q, 900, 3200, (1.2, 4), .5, True)
            pan = np.cos((1 + side * (1 if c else -1)) * np.pi / 4) * 1.41
            unit = lambda v, e: v / (v.std() + 1e-9) * np.sqrt((e ** 2).mean())
            out[:, c] += size * pan * (unit(surf, level) + .38 * unit(foam, run) + .20 * unit(fizz, run) + .10 * unit(pebbles, back))
    bay = pair(r, lambda q, c: circ(lambda x: bp(x, 130, 1100, 1), noise(n, q, -3)) * (.6 + .4 * swells(q, (3, 11, 18), (8, 8, 8))))
    air = pair(r, lambda q, c: breeze(q, gusts(q, .08), 260, 700))
    return put((out, 1), (bay, .46), (air, .14))


@sound('amb_bog', 'ambience', loop=True)
def amb_bog(r):
    """Something breathes at the bottom. It is only bubbles. Probably."""
    g = gusts(r, .07)

    def mud(q, c):
        y = Tape(D, loop=True)
        for t0 in scatter(np.full(n, 2.4) * np.clip(1 + 1.1 * wander(n, .3, q, True), .1, 3), q):
            f = np.exp(q.uniform(np.log(95), np.log(420)))
            y.add(bloop(f, f * q.uniform(1.25, 1.9), q.uniform(.05, .13), 1.4, .012, .03, .1), t0, q.uniform(.12, 1) ** 1.5)
        return space(y.x, 'forest', -6, loop=True)

    fine = pair(r, lambda q, c: bubbles(D, 34, q, 500, 2600, rise=.2, big=.4, heavy=.8, loop=True) * (.5 + gusts(q, .2)))
    reeds = pair(r, lambda q, c: rustle(D, .10 + .9 * later(g, .9 * c) ** 2, q, 2300, 7600, 1800, True, .35, 1100))
    air = pair(r, lambda q, c: breeze(q, later(g, .9 * c), 130, 340, .9))
    legs = pair(r, lambda q, c: sum(grasshopper(q, q.uniform(3600, 5600), q.uniform(9, 16), np.clip(wander(n, .3, q, True), 0, 1.5)) for _ in range(6)))
    mist = pair(r, lambda q, c: hum(q, ((73.4, .9), (110, .8), (146.8, .8), (220, .45), (293.7, .25))))
    return put((air, .8), (mist, .22), (pair(r, mud), .55), (fine, .16), (reeds, .30), (legs, .07), (pair(r, lambda q, c: horizon(q, 4)), .05))


@sound('amb_mountain', 'ambience', loop=True)
def amb_mountain(r):
    """Wind with nothing in the way. It plays on the edges of the stones."""
    g = gusts(r, .24, 2.2)
    body_ = pair(r, lambda q, c: breeze(q, later(g, .5 * c), 240, 880, .8, -3))

    def edge(q, c):
        y = np.zeros(n)
        x = noise(n, q, 0, 150, 6000)
        for f0, span, a in ((420, 1.5, 1), (640, 1.6, .7), (980, 1.45, .35)):
            h = np.clip(later(g, .5 * c) + .22 * wander(n, .5, q, True), 0, 1.2)
            f = f0 * span ** (h * 1.6 - .5)
            z = svf(svf(np.tile(x, 2), np.tile(f, 2), 11, 'bp'), np.tile(f, 2), 9, 'bp')[n:]
            y += a * z / z.std() * h ** 2.2
        return y

    snow = pair(r, lambda q, c: rustle(D, later(g, .2 + .5 * c) ** 2, q, 4200, 12000, 5200, True, .2, 3000))
    low = pair(r, lambda q, c: circ(lambda x: bp(x, 45, 170), noise(n, q, -2)) * (.4 + g))
    return put((body_, 1), (pair(r, edge), .85), (snow, .08), (low, .12))


@sound('amb_dark', 'ambience', loop=True)
def amb_dark(r):
    """Dark, but not dangerous: the night is only the day with its eyes shut."""
    g = gusts(r, .06)
    air = pair(r, lambda q, c: breeze(q, later(g, 1.3 * c), 105, 290, .9, -3.5))
    deep = pair(r, lambda q, c: hum(q, ((73.4, 1), (110, .8), (174.6, .35), (220, .4))))

    def crickets(q, c):
        y = np.zeros(n)
        t = T(D)
        for k in range(7):
            f, rate = q.uniform(3300, 4300), q.uniform(1.4, 2.6)
            phase = (t * round(rate * D) / D + q.random()) % 1
            chirp = np.clip(np.sin(2 * np.pi * round(29 * D) / D * t), 0, 1) ** 1.5 * (phase < .32)
            chirp = np.convolve(np.tile(chirp, 1), np.ones(220) / 220, 'same')
            y += np.sin(2 * np.pi * round(f * D) / D * t) * chirp * np.clip(.5 + wander(n, .12, q, True), 0, 1.4) * q.uniform(.3, 1)
        return space(y, 'forest', 2, loop=True)

    def stars(q, c):
        y = Tape(D, loop=True)
        for t0 in scatter(np.full(n, 2.6), q):
            y.add(glock(int(q.choice([86, 90, 93, 98, 100, 102])), 1.6, 1.4)[::-1], t0, q.uniform(.1, 1))
        return space(y.x, 'magic', 6, loop=True) - y.x

    return put((air, 1), (deep, .40), (pair(r, crickets), .055), (pair(r, stars), .060))


@sound('amb_cellar', 'ambience', loop=True)
def amb_cellar(r):
    """Drops, warm darkness, old barrels. And now and then ... no. It must have been the pipes."""
    hum_ = pair(r, lambda q, c: hum(q, ((73.42, 1), (110, .9), (146.8, .75), (220, .4), (293.7, .22), (440, .06))))
    t = T(D)
    tone = sum(a * np.sin(2 * np.pi * round(f * D + k) / D * t + k) for f, a in ((73.42, 1), (110, .7), (146.8, .5)) for k in (-3, 2))
    air = pair(r, lambda q, c: breeze(q, gusts(q, .05), 120, 330, .8, -3.5))

    drops = np.zeros((n, 2))
    at = .9
    while at < D - .4:                                                                       # drops: near, far, left, right
        far = r.random() ** .7
        x = drip(r, float(np.exp(r.uniform(np.log(520), np.log(1900)))), r.uniform(.25, .6), r.uniform(.012, .03))
        y = Tape(D, loop=True)
        y.add(lp(x, 7000 * .3 ** far, 1), at, .9 - .65 * far)
        side = r.uniform(.15, .85)
        for c, a in enumerate((np.cos(side * np.pi / 2), np.sin(side * np.pi / 2))):
            drops[:, c] += a * y.x
        at += r.uniform(.45, 1.25) if r.random() < .55 else r.uniform(1.4, 2.9)
    drops = np.column_stack([space(drops[:, c], 'cellar', -1, loop=True) for c in (0, 1)])
    trickle = pair(r, lambda q, c: bubbles(D, 9, q, 700, 2600, rise=.1, big=.3, heavy=.5, loop=True))
    trickle = np.column_stack([space(trickle[:, c], 'cellar', 2, loop=True) for c in (0, 1)])
    bed = put((hum_, 1), (tone, .55), (air, .55), (drops, .42), (trickle, .06))

    heart = Tape(D, loop=True)                                                               # one beat every eight seconds
    for k in range(3):
        heart.add(slow_heart(r, 41, .62), 1.9 + 8 * k, 1).add(slow_heart(r, 50, .50), 1.9 + 8 * k + .62, .62)
    h = space(heart.x, 'cellar', -13, loop=True)
    return bed + .85 * np.column_stack([h, h])


def slow_heart(r, f, d):
    """So low and soft that it is more a pressure than a sound; the partials at 80-160 Hz reach small speakers."""
    t = T(d)
    p = 2 * np.pi * np.cumsum(f * (1 + .35 * np.exp(-t / .06))) / SR
    e = np.clip(t / .045, 0, 1) ** 2 * np.exp(-np.maximum(t - .045, 0) / .12)
    return (np.sin(p) + .75 * np.sin(2 * p + .3) + .42 * np.sin(3 * p + .9)) * e


@sound('amb_grey', 'ambience', loop=True)
def amb_grey(r):
    """The hall of Gråriget. A clock that is always right, lamps that hum, and behind the wall the factory. The only thing
    alive is what gurgles in the glass pipes, to the right."""
    t = T(D)
    lamps = sum(a * np.sin(2 * np.pi * round(f * D) / D * t + f) for f, a in ((87.3, 1), (110, .8), (174.6, .4), (220, .3), (440, .05)))
    air = pair(r, lambda q, c: breeze(q, gusts(q, .06), 130, 420, .8, -3.2))
    clock = np.zeros((n, 2))
    for k in range(int(D)):                                                                  # tick, tock
        x = Tape(D, loop=True)
        x.add(strike('plank', (1250, 1040)[k % 2], .06, r, .0009, .4), k + r.normal(0, .002), .8)
        x.add(strike('can', (2300, 1900)[k % 2], .05, r, .0005, .3), k, .35)
        clock += np.column_stack([x.x * .5, x.x])
    clock = np.column_stack([space(clock[:, c], 'hall', -9, loop=True) for c in (0, 1)])
    far = Tape(D, loop=True)
    for k in range(20):                                                                      # dunk ... tsss
        far.add(strike('box', 84, .5, r, .006, .8), k * D / 20, 1).add(thump(62, .4, .7, .16), k * D / 20, 1)
        far.add(norm(puff(.4, r, (1800, 500), .03)), k * D / 20 + .6, .18)
    far = lp(np.tile(space(far.x, 'hall', -2, loop=True), 2), 460, 2)[n:]
    pipes = bubbles(D, 5, r, 240, 900, rise=.25, big=.7, heavy=.6, loop=True)
    pipes = space(pipes, 'room', -6, loop=True)
    return put((lamps, .42), (air, .32), (clock, .26), (far, .45), (np.column_stack([pipes * .35, pipes]), .22))


@sound('amb_high', 'ambience', loop=True)
def amb_high(r):
    """Flying: the whole sky goes past the ears."""
    g = gusts(r, .22, 1.8)
    rush = pair(r, lambda q, c: breeze(q, .35 + .65 * later(g, .12 * c), 320, 1250, .6, -2.6))
    flap = pair(r, lambda q, c: circ(lambda x: bp(x, 45, 260), noise(n, q, -2.4)) * np.clip(1 + .9 * wander(n, 7, q, True), .05, 3.5))
    thin = pair(r, lambda q, c: noise(n, q, -.8, 3200, 12000) * (.3 + later(g, .12 * c) ** 1.6))
    joy = pair(r, lambda q, c: hum(q, ((587.3, 1), (880, .8), (1174.7, .5), (1480, .22))) * (.4 + g))
    return put((rush, 1), (flap, .55), (thin, .20), (joy, .12))
