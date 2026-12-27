"""Gråriget: the hall of a king who has forbidden everything. Stamps, steam, one squeaking chair and far too much paper.

Nothing in here is dangerous. It is all dry, square and a little too serious, as if the office were trying not to laugh.
What has notes keeps to his four, A F E D, until the colours get out.
"""
from kit import *


@sound('grey_slurp', 'foley', offset=2)
def grey_slurp(r):
    """Zzzzup! The hose has got hold of something soft."""
    d = .5
    f = curve(d, (0, 420), (.30, 2600), (.34, 900), (d, 300), shape='exp')
    a = curve(d, (0, 0), (.03, .5), (.28, 1), (.335, 0), (d, 0))
    air = svf(noise(N(d), r, -1.2, 120, 12000), f, 2.4, 'bp')
    p = 2 * np.pi * np.cumsum(f * .5) / SR
    whine = sum(np.sin(k * p + k) / k for k in range(1, 7))
    flap = resonate(slips(d, curve(d, (0, 30), (.3, 95), (d, 60)), r, .12, .3), [420, 900, 1700], 3, [1, .7, .4])
    y = Tape(d + .2)
    y.add(rms1(air) * a, 0, .8).add(rms1(whine) * a, 0, .22).add(rms1(flap) * a, 0, .35)
    y.add(bloop(240, 620, .09, .8, .002, .02, .3), .325, 1.1).add(thump(120, .2, .8, .1), .33, .7)        # ... flup
    return space(y.x, 'near', -14)


@sound('grey_whoosh', 'foley', offset=4)
def grey_whoosh(r):
    """Down the pipe, or up it. The air is in a great hurry, and every joint says dunk."""
    d = 1.8
    a = swell(d, .5, 1.6, 1.5)
    x = svf(noise(N(d), r, -2, 60, 12000), curve(d, (0, 240), (.9, 1500), (d, 420), shape='exp'), 1.2, 'bp')
    tube = body(x, [(150, 40, 1), (310, 70, .8), (620, 130, .55), (1240, 300, .3)], .35)
    y = Tape(d + .1)
    y.add(rms1(tube) * a, 0, .8)
    at, gap = .16, .2
    while at < d - .25:
        y.add(strike('can', 190, .3, r, .004, .6), at, .5 * np.sin(np.pi * at / d))
        at += gap
        gap = max(.075, gap * .85)
    return space(y.x, 'cellar', -11)


@sound('grey_pop', 'foley', offset=5)
def grey_pop(r):
    """A cork, but with a child in it."""
    y = Tape(1.0)
    y.add(bloop(170, 760, .10, .6, .0015, .02, .35), 0, 1.3).add(thump(92, .5, 1.4, .2), .012, 1.2)
    y.add(norm(puff(.7, r, (5200, 260), .002)), .015, .55).add(boom(.8, r, 62, .5, 1.4, .3), .01, .35)
    return space(warm(norm(y.x), 1.5), 'outdoor', -12)


@sound('grey_steam', 'foley')
def grey_steam(r):
    """A kettle with a moustache. It hisses, finds its note and will not let go of it, and the lid begins to dance."""
    d = 5.4
    n = N(d)
    t = T(d)
    hiss = svf(noise(n, r, -.5, 500, 13000), curve(d, (0, 2400), (1.5, 4600), (d, 4000), shape='exp'), .8, 'bp')
    a = curve(d, (0, 0), (.12, .55), (1.6, 1), (4.9, .9), (d, 0))
    f = curve(d, (0, 440), (.9, 880), (1.8, 1318), (3.4, 1397), (d, 1100), shape='exp')                   # A ... E, F
    f *= (1 + .010 * np.sin(2 * np.pi * 7 * t)) * np.exp(.005 * wander(n, 9, r))
    p = 2 * np.pi * np.cumsum(f) / SR
    b = curve(d, (0, 0), (.5, .12), (1.8, 1), (4.7, .95), (d, 0))
    note = np.sin(p) + .20 * np.sin(2 * p + .4) + .30 * np.sin(1.26 * p + 1)
    y = Tape(d + .1)
    y.add(rms1(hiss) * a, 0, .52).add(rms1(note) * b, 0, .27)
    at = .5
    while at < d - .5:
        y.add(strike('can', 830, .1, r, .0008, .35), at, .22 * b[N(at)] * r.uniform(.6, 1))
        at += r.uniform(.05, .09)
    return space(y.x, 'room', -12)


@sound('grey_chair', 'foley', loop=True)
def grey_chair(r):
    """Five small wheels over a chequered floor, and one of them wobbles."""
    d = 2.4
    roll = circ(lambda x: body(bp(x, 70, 2600), [(140, 60, 1), (330, 120, .7), (820, 300, .35)], .2), noise(N(d), r, -2.6))
    y = Tape(d, loop=True)
    y.add(rms1(roll) * (1 + .35 * np.sin(2 * np.pi * 5 * T(d) / d * 2.4)), 0, .6)
    for k in range(12):                                                                      # the joints between the tiles
        for j in range(2):
            at = k * d / 12 + .045 * j + r.normal(0, .003)
            y.add(strike('box', 210 + 40 * j, .1, r, .0015, .4), at, .34 - .08 * j)
            y.add(strike('can', 1250, .05, r, .0008, .3), at, .07)
    for k in range(4):
        m = .13
        s = resonate(slips(m, curve(m, (0, 620), (m / 2, 860), (m, 700)), r, .05, .15), [1100, 2100, 3400], 6, [1, .6, .3])
        y.add(rms1(s) * swell(m), k * d / 4 + .21, .07)
    return space(y.x, 'room', -17, loop=True)


@sound('grey_squeak', 'foley', n=2, offset=-2)
def grey_squeak(r, i):
    """The spring under the royal seat."""
    d = [.42, .34][i - 1]
    g = curve(d, *[((0, 300), (.10, 520), (.24, 780), (d, 610)), ((0, 640), (.12, 420), (d, 900))][i - 1], shape='exp')
    s = resonate(slips(d, g, r, .04, .15), [950, 1900, 3100], 7, [1, .6, .35])
    y = Tape(d + .15)
    y.add(rms1(s) * swell(d, .3, 1.2, 1.6), 0, .5)
    y.add(strike('can', 520, .12, r, .001, .5), .01, .35).add(thump(140, .18, .6, .1), 0, .6)
    return space(y.x, 'room', -14)


@sound('grey_stamp', 'foley', n=2)
def grey_stamp(r, i):
    """Bonk. Forbidden."""
    y = Tape(.5)
    y.add(strike('box', [205, 228][i - 1], .3, r, .003, .7), 0, 1.0).add(thump([128, 138][i - 1], .25, .6, .12), 0, .7)
    y.add(strike('plank', [310, 335][i - 1], .15, r, .002, .5), 0, .4)
    y.add(rustle(.10, .8, r, 1800, 7000) * hit(.10, .002, .09), .004, .12).add(click(r, 1500, .003), .002, .4)
    y.add(strike('plank', 640, .08, r, .0009, .4), .012, .25)                                # the wooden handle
    y.add(norm(puff(.08, r, (2400, 700), .002)), .17, .10)                                   # and it lets go of the ink
    return space(y.x, 'room', -14)


@sound('grey_hammer', 'foley', n=2, offset=1)
def grey_hammer(r, i):
    """A vacuum cleaner puts up a sign. It has to use its nose."""
    y = Tape(.6)
    y.add(strike('box', [170, 190][i - 1], .35, r, .0014, .8), 0, 1).add(thump(110, .2, .6, .1), 0, .7)
    y.add(strike('can', [760, 820][i - 1], .3, r, .0005, .7), .002, .45).add(strike('plate', 410, .25, r, .001, .3), .004, .22)
    y.add(bloop(300, 210, .07, .8, .002, .02, .3), 0, .35)                                   # rubber
    return space(y.x, 'room', -13)


@sound('grey_needle', 'foley')
def grey_needle(r):
    """The needle that shows how cross he is: up, up, up, and there it stands and trembles."""
    y = Tape(1.5)
    at, gap = 0, .085
    for k in range(11):
        y.add(strike('can', 900 * 1.045 ** k, .06, r, .0006, .35), at, .30 + .03 * k)
        y.add(strike('plank', 480 * 1.045 ** k, .05, r, .001, .4), at, .3)
        at += gap
        gap *= .93
    d = .7
    t = T(d)
    q = 2 * np.pi * np.cumsum(349.2 * (1 + .16 * np.exp(-t / .2) * np.sin(2 * np.pi * (13 + 5 * t) * t))) / SR
    y.add((np.sin(q) + .4 * np.sin(2.01 * q) + .2 * np.sin(3.03 * q)) * hit(d, .003, .6), at, .5)
    y.add(strike('plate', 620, .5, r, .0008, .5), at, .2)
    return space(y.x, 'room', -13)


@sound('grey_button', 'foley', offset=3)
def grey_button(r):
    """KA-CHONK. Mep! The best button in the world."""
    y = Tape(1.0)
    y.add(bloop(420, 190, .08, .8, .002, .02, .35), 0, .7)                                   # down goes the dome
    y.add(strike('can', 300, .3, r, .0015, .7), .03, .5).add(strike('box', 96, .4, r, .003, .8), .035, 1)
    y.add(thump(70, .35, .9, .18), .035, 1.1)
    d = .34
    buzz = sum(np.sin(2 * np.pi * f * k * T(d) + k) / k for k in range(1, 12) for f in (174.6, 220))
    y.add(rms1(lp(buzz, 2600)) * curve(d, (0, 0), (.008, 1), (d - .05, .9), (d, 0)), .10, .20)
    y.add(bloop(230, 480, .09, .8, .002, .02, .3), .50, .5).add(strike('can', 420, .15, r, .001, .5), .51, .25)
    return space(y.x, 'room', -13)


@sound('grey_squirt', 'foley', offset=4)
def grey_squirt(r):
    """A crack in the pipe with all the colours of an island behind it. Wet and round at last, and in D major."""
    d = 3.2
    a = curve(d, (0, 0), (.02, 1), (.4, .8), (2.4, .7), (d, 0))
    y = Tape(d + .5)
    y.add(rms1(spray(d, r, a, 700, 8000, .8)) * a, 0, .42)
    jet = svf(noise(N(d), r, -1.5, 100, 9000), curve(d, (0, 2600), (.25, 1100), (2.4, 800), (d, 400), shape='exp'), 1.6, 'bp')
    y.add(rms1(jet) * a, 0, .5).add(rms1(bubbles(d, 130 * a + 1, r, 260, 1500, big=.7)) * a, 0, .3)
    for k in range(9):                                                                       # splat, splat, splat
        y.add(norm(splash(.5, r, r.uniform(.35, .7))), .55 + .24 * k + r.uniform(0, .07), .55)
    for k, m in enumerate((74, 78, 81, 86, 83, 90, 86, 93)):
        y.add(glock(m, 1.0, .5), .5 + .27 * k, .16)
    return space(y.x, 'room', -11)


@sound('grey_ticket', 'foley')
def grey_ticket(r):
    """Zrrrt. Ding dong. Next, please."""
    y = Tape(1.2)
    for k in range(14):
        y.add(strike('can', 1500 + 260 * (k % 3), .03, r, .0006, .25), .022 * k, .30)
        y.add(strike('plank', 380, .03, r, .001, .3), .022 * k, .20)
    y.add(rustle(.30, .8, r, 1500, 6500), .02, .06)
    y.add(glock(81, .9, .6), .36, .34).add(glock(77, .9, .6), .52, .30)                      # A, F
    return space(y.x, 'near', -14)


@sound('grey_printer', 'foley', loop=True, kbps=96)
def grey_printer(r):
    """The same machine, now that it has lost its temper."""
    d = 1.6
    t = T(d)
    y = Tape(d, loop=True)
    for k in range(64):
        at = (k + .5) * d / 64
        y.add(strike('can', 1400 + 240 * (k * 5 % 4), .03, r, .0006, .25), at, .26 + .10 * (k % 4 == 0))
        y.add(strike('plank', 330 + 40 * (k % 2), .03, r, .001, .3), at, .2)
    motor = sum(np.sin(2 * np.pi * round(110 * h * d) / d * t + h) / h for h in range(1, 9))
    y.add(rms1(motor) * (1 + .2 * np.sin(2 * np.pi * 16 / d * t)), 0, .12)
    paper = circ(lambda x: bp(x, 1200, 7000), noise(N(d), r, -1)) * (1 + .5 * np.sin(2 * np.pi * 10 / d * t))
    y.add(rms1(paper), 0, .13)
    return space(y.x, 'room', -17, loop=True)
