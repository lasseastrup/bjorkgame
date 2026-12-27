"""The house over the shop: stairs one can play on, a clock that decides when it is night, and a kitchen that sizzles.

Everything here is home. Nothing is sharp: wood, brass, water and butter. The stairs are tuned to C major, so that whoever
walks up plays a scale, and whoever knows the tune can play that instead (src/story/stairs.js).
"""
from kit import *

STAIRS = (62, 69, 76, 83)


@sound('stair', 'foley', n=4, offset=1)
def stair(r, i):
    """A step that is a key of a marimba too: first the wood under the boot, and at once the note."""
    y = Tape(1.5)
    y.add(marimba(STAIRS[i - 1], 1.4, .5), .006, 1.0)
    y.add(strike('plank', 200 + 45 * i, .25, r, .003, .7), 0, .20).add(thump(92, .16, .6, .08), 0, .22)
    return space(y.x, 'room', -15)


def _beat(r, f):
    y = Tape(.6)
    y.add(strike('box', f, .4, r, .0006, 1.7), 0, 1.0).add(click(r, 3600, .002), 0, .30)
    y.add(strike('log', f * .52, .4, r, .002, .8), .004, .45).add(strike('bar', f * 3.1, .3, r, .0004, .05), .001, .07)
    return space(y.x, 'room', -13)


@sound('clock_tick', 'foley', offset=-2)
def clock_tick(r):
    """The tall clock, on its way there ..."""
    return _beat(r, 760)


@sound('clock_tock', 'foley', offset=-2)
def clock_tock(r):
    """... and back again."""
    return _beat(r, 575)


@sound('teeth', 'foley', offset=-2)
def teeth(r):
    """Mormor's other teeth talk in their sleep, in a glass of water."""
    y = Tape(1.5)
    at = 0.0
    for k in range(10):
        y.add(strike('stone', 1420 + 300 * (k % 2), .09, r, .0006, .5), at, .75 + .3 * (k % 2))
        y.add(strike('glass', 2350, .35, r, .0005, .14), at + .004, .08)
        at += .082 + .014 * r.random() + (.13 if k == 4 else 0)
    y.add(norm(bubbles(1.1, 22, r, 600, 2600)), .1, .16)
    return space(y.x, 'near', -15)


@sound('egg', 'foley', n=2)
def egg(r, i):
    """Tok on the edge, krrk, and then it lets go."""
    y = Tape(1.1)
    y.add(strike('box', 1180 + 90 * i, .07, r, .0009, .5), 0, .8).add(strike('plate', 640, .4, r, .001, .16), .001, .22)
    y.add(norm(dust(.24, curve(.24, (0, 2600), (.07, 1300), (.24, 60)), r, 1700, 7600, (.6, 2.6), 1.1)), .07, .55)
    y.add(bloop(330, 150, .17, .7, .012, .07, .3), .35, .9).add(norm(bubbles(.4, 60, r, 280, 1200)), .37, .32)
    return space(y.x, 'near', -14)


@sound('whisk', 'foley', n=3, offset=-1)
def whisk(r, i):
    """Once round the bowl with a whisk made of wire."""
    d = .62
    e = swell(d, .45, .8, .8)
    y = Tape(d + .3)
    for k in range(5):
        y.add(strike('plate', 830 * (1 + .05 * ((k * i) % 3)), .28, r, .0011, .09), .02 + k * .112 + .012 * r.random(), .34)
    y.add(rms1(bubbles(d, 480 * e + 1, r, 480, 3600, big=.3)) * e, 0, .30)
    y.add(rms1(svf(noise(N(d), r, -1.6), 900 + 480 * np.sin(2 * np.pi * 8.6 * T(d) + i), 1.2, 'bp')) * e, 0, .42)
    return space(y.x, 'near', -15)


@sound('pan_pour', 'foley', offset=1)
def pan_pour(r):
    """Batter meets butter: glug, and then a long tsssh."""
    d = 2.0
    e = curve(d, (0, 0), (.10, .15), (.34, 1), (1.0, .5), (d, 0))
    y = Tape(d + .2)
    y.add(rms1(noise(N(d), r, -.7, 1500, 11000)) * e, 0, .50).add(rms1(dust(d, 850 * e + 1, r, 1800, 8800, (.7, 3), 1.1)) * e, 0, .42)
    y.add(norm(bubbles(.8, 42, r, 150, 680, rise=.2, heavy=.5)), 0, .75)
    return space(y.x, 'near', -15)


@sound('pan_sizzle', 'foley', loop=True, offset=-6, kbps=128)
def pan_sizzle(r):
    """What a frying pan says as long as there is something in it."""
    d = 7.0
    n = N(d)
    g = np.clip(1 + .35 * wander(n, 2.2, r, True), .2, 2)
    hiss = circ(lambda v: hp(lp(v, 9000), 1700), noise(n, r, -.6)) * g
    x = rms1(hiss) * .34 + rms1(dust(d, 420 * g, r, 1700, 8200, (.7, 3.4), 1.2, True)) * .50
    return x + rms1(bubbles(d, 34, r, 260, 1100, rise=.2, heavy=.7, loop=True)) * .22


@sound('pan_flip', 'foley')
def pan_flip(r):
    """Up it goes, flapping all the way."""
    d = .62
    y = Tape(d + .1)
    y.add(whoosh(d, curve(d, (0, 420), (.3, 1500), (d, 700), shape='exp'), r, 1.5, swell(d, .3, 1, 1.6)), 0, .5)
    for k in range(5):
        y.add(rms1(svf(noise(N(.06), r, -1.8), 620 - 50 * k, 1.1, 'bp')) * hit(.06, .006, .05), .09 + .085 * k, .75 - .1 * k)
    y.add(strike('can', 330, .3, r, .003, .4), 0, .30)
    return space(y.x, 'room', -15)


@sound('pan_splat', 'foley', offset=2)
def pan_splat(r):
    """The ceiling has got one too."""
    y = Tape(.9)
    y.add(norm(svf(noise(N(.3), r, -2, 60, 12000), curve(.3, (0, 5200), (.05, 1200), (.3, 400), shape='exp'), .7, 'lp') * hit(.3, .0015, .13)), 0, 1.0)
    y.add(thump(140, .2, .5, .09), 0, .6).add(bloop(420, 170, .12, .7, .004, .06, .3), .03, .5)
    return space(y.x, 'room', -13)


@sound('pan_peel', 'foley')
def pan_peel(r):
    """Slowly, slowly it lets go of the ceiling."""
    d = .9
    a = curve(d, (0, .15), (.75, 1), (d, .2))
    x = resonate(slips(d, curve(d, (0, 34), (.8, 150), (d, 40)), r, .2, .4), [340, 780, 1500], [5, 5, 4], [1, .7, .4])
    y = Tape(d + .3)
    y.add(rms1(x) * a, 0, .55).add(rms1(bubbles(d, 120, r, 500, 2600, big=.4)) * a, 0, .25).add(bloop(210, 560, .10), d - .06, 1.0)
    return space(y.x, 'room', -14)


@sound('fridge_open', 'foley')
def fridge_open(r):
    """The handle, the rubber that will not let go, and all the bottles say hello."""
    y = Tape(1.7)
    y.add(strike('can', 170, .3, r, .004, .5), 0, .55).add(thump(88, .2, .5, .1), .0, .4)
    y.add(rms1(svf(noise(N(.2), r, -2), curve(.2, (0, 280), (.2, 1500), shape='exp'), 1.5, 'bp')) * swell(.2, .75), .04, .42)
    y.add(bloop(190, 430, .07), .16, .35)
    for k, f in enumerate((1980, 2420, 1720)):
        y.add(strike('glass', f, .6, r, .0007, .22), .36 + .11 * k, .16)
    t = T(1.4)
    y.add(sum(np.sin(2 * np.pi * 100 * m * t + m) / m for m in (1, 2, 3, 5)) * curve(1.4, (0, 0), (.3, 1), (1.0, .8), (1.4, 0)), .2, .10)
    return space(y.x, 'room', -15)


@sound('fridge_close', 'foley')
def fridge_close(r):
    y = Tape(1.0)
    y.add(thump(74, .3, .6, .14), .02, 1.0).add(rms1(puff(.25, r, (1600, 240), .004)), 0, .35).add(strike('can', 150, .3, r, .006, .4), .02, .4)
    for k, f in enumerate((1980, 2420)):
        y.add(strike('glass', f, .5, r, .0007, .2), .05 + .06 * k, .12)
    return space(y.x, 'room', -15)


@sound('flush', 'foley', offset=2)
def flush(r):
    """The chain, the whole cistern, a whirlpool, and at last a small burp."""
    d = 4.6
    n = N(d)
    e = curve(d, (0, 0), (.34, 0), (.56, 1), (1.9, .9), (2.7, .34), (3.2, .10), (d, 0))
    f = curve(d, (0, 500), (.6, 1700), (2.0, 950), (3.0, 430), (d, 380), shape='exp')
    turn = 2 * np.pi * np.cumsum(curve(d, (0, 2), (2.8, 7.5), (d, 8))) / SR
    rush = rms1(svf(noise(n, r, -1.6, 60, 12000), f, .7, 'lp')) * e * (1 + .5 * np.sin(turn) * curve(d, (0, 0), (1.0, .4), (2.6, 1), (d, 1)))
    y = Tape(d + .4)
    y.add(rush, 0, .75).add(rms1(bubbles(d, 280 * e + 2, r, 140, 2600, big=.7)) * e, 0, .5)
    for k, at in enumerate((0, .10, .17)):
        y.add(strike('can', 640 + 120 * k, .4, r, .0008, .5), at, .35)
    y.add(strike('plate', 300, .8, r, .002, .4), .30, .35)
    for k in range(5):
        y.add(bloop(310 - 26 * k, 130 - 8 * k, .13, .8, .008, .05, .3), 2.55 + .17 * k + .02 * r.random(), .85 - .08 * k)
    y.add(bloop(120, 260, .22, 1.4, .02, .08, .4), 3.62, .9)
    return space(y.x, 'room', -13)


@sound('pipe_rumble', 'foley', offset=1)
def pipe_rumble(r):
    """Something is on its way up through the pipe, and it is not water."""
    d = 1.9
    a = curve(d, (0, .1), (1.6, 1), (d, .4))
    y = Tape(d + .3)
    y.add(rms1(circ(lambda v: lp(v, 170), noise(N(d), r, -2))) * a, 0, .5)
    at, gap = .05, .30
    while at < d - .1:
        y.add(strike('can', 150 + 50 * r.random(), .4, r, .004, .7), at, .25 + .55 * at / d)
        at += gap
        gap = max(.08, gap * .84)
    y.add(norm(bubbles(d, curve(d, (0, 6), (d, 60)), r, 110, 480, rise=.3, big=.2, heavy=.5)) * a, 0, .7)
    return space(y.x, 'cellar', -16)


@sound('lava_loop', 'foley', loop=True, offset=-3)
def lava_loop(r):
    """The carpet boils: slow, thick bubbles, and far below something that growls comfortably."""
    d = 8.0
    n = N(d)
    low = circ(lambda v: lp(lp(v, 110), 140), noise(n, r, -2)) * np.clip(1 + .4 * wander(n, .8, r, True), .3, 2)
    x = rms1(low) * .42 + rms1(bubbles(d, 5.5, r, 78, 330, rise=.30, big=.25, heavy=.45, ring=1.5, loop=True)) * .75
    return x + rms1(dust(d, 60, r, 900, 4200, (.6, 2.6), 1.3, True)) * .10


@sound('lava_tss', 'foley', offset=1)
def lava_tss(r):
    """Tss! A boot that should not have been there."""
    d = .8
    e = curve(d, (0, 0), (.02, 1), (.18, .55), (d, 0))
    y = Tape(d + .2)
    y.add(rms1(noise(N(d), r, -.4, 1700, 12000)) * e, 0, .55).add(rms1(dust(d, 700 * e + 1, r, 1500, 8000, (.7, 3), 1.2)) * e, 0, .3)
    y.add(bloop(170, 720, .16, 1.6), .04, .9)
    return space(y.x, 'room', -16)


@sound('gram_on', 'foley', offset=-2.5)
def gram_on(r):
    """The needle finds the groove."""
    y = Tape(1.3)
    y.add(thump(110, .2, .5, .07), .05, .45).add(click(r, 2200, .004), .05, .10)
    y.add(rms1(svf(noise(N(.22), r, -1), curve(.22, (0, 900), (.22, 2600), shape='exp'), 2.2, 'bp')) * swell(.22, .3), .10, .30)
    y.add(rms1(dust(1.0, 130, r, 1500, 6500, (.6, 2.4), .7)) * curve(1.0, (0, .3), (.3, 1), (1.0, 0)), .28, .25)
    return space(y.x, 'room', -18)


@sound('gram_loop', 'foley', loop=True, offset=-12, kbps=112)
def gram_loop(r):
    """An old record going round, eight times: 78 turns a minute, dust and all."""
    d = 8 * 60 / 78
    n = N(d)
    x = rms1(circ(lambda v: hp(lp(v, 5200), 700), noise(n, r, -1))) * .30 + rms1(dust(d, 60, r, 1300, 6200, (.6, 2.6), .7, True)) * .45
    y = Tape(d, True)
    y.add(x, 0, 1)
    for k in range(8):
        y.add(strike('box', 420, .06, r, .0016, .5), k * 60 / 78 + .21, .45)
    return y.x


@sound('toothbrush', 'foley', n=3, offset=-1)
def toothbrush(r, i):
    """Small, quick and full of foam."""
    y = Tape(.75)
    at = 0.0
    for k in range(5):
        d = .105 + .015 * ((k + i) % 2)
        e = swell(d, .42, .9, 1.1)
        f = curve(d, (0, 2300 if k % 2 else 3300), (d, 3300 if k % 2 else 2300), shape='exp')
        y.add(rms1(svf(noise(N(d), r, -1), f, 1.1, 'bp') * np.clip(1 + wander(N(d), 260, r), 0, 3)) * e, at, .5)
        y.add(rms1(bubbles(d, 700 * e + 1, r, 1300, 6000, big=.2)) * e, at, .22)
        at += d * .98
    return space(y.x, 'near', -14)


@sound('trunk_open', 'foley')
def trunk_open(r):
    """Two latches, and a lid that has not been lifted for years."""
    y = Tape(1.9)
    for at in (0, .19):
        y.add(strike('can', 900, .2, r, .0008, .3), at, .5).add(strike('bar', 2100, .3, r, .0005, .05), at + .012, .18).add(click(r, 3000, .003), at, .4)
    d = 1.1
    x = resonate(slips(d, curve(d, (0, 26), (.5, 62), (d, 34)), r, .22, .5), [290, 640, 1130, 1900], [9, 9, 7, 6], [1, .8, .5, .3])
    y.add(rms1(x) * swell(d, .4, .8, 1.0), .44, .42).add(strike('box', 170, .3, r, .004, .8), 1.5, .5)
    return space(y.x, 'room', -14)


@sound('tap_loop', 'foley', loop=True, offset=-4)
def tap_loop(r):
    """Hot water into a deep tub."""
    d = 6.0
    n = N(d)
    g = np.clip(1 + .2 * wander(n, 3, r, True), .4, 1.6)
    x = rms1(circ(lambda v: svf(v, 1100, .6, 'bp'), noise(n, r, -1.2))) * g * .40
    x = x + rms1(bubbles(d, 240, r, 240, 2400, rise=.2, big=.55, heavy=.8, loop=True)) * .62
    return x + rms1(circ(lambda v: hp(v, 3200), noise(n, r, -1))) * g * .10


@sound('scope', 'foley', offset=-1)
def scope(r):
    """A brass tube in another brass tube, and a little click when it is sharp."""
    d = .42
    y = Tape(.9)
    y.add(rms1(svf(noise(N(d), r, -1.2), curve(d, (0, 900), (d, 2100), shape='exp'), 1.8, 'bp')) * swell(d, .4, .8, .9), 0, .42)
    y.add(strike('plate', 520, .5, r, .002, .16), .36, .5).add(strike('bar', 1650, .5, r, .0006, .10), .365, .2).add(click(r, 2800), .36, .35)
    return space(y.x, 'room', -16)
