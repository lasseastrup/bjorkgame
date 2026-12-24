"""The interface is a storybook: paper, a wooden tap, a brush, and a little glockenspiel in D major."""
from kit import *


def paper(dur, r, move, bright=1.0):
    """Paper in motion. `move` is an array 0..1; the sheet hisses, crackles and flutters."""
    n = N(dur)
    f = 1700 * bright * (1 + 1.5 * move)
    flut = np.clip(1 + 0.6 * wander(n, 38, r), .2, 2)
    hiss = svf(noise(n, r, -1), f, .8, 'bp') * move * flut
    crackle = dust(dur, 2600 * move ** 1.5 + 1, r, 1500 * bright, 9500, (.6, 2.2), .9)
    low = bp(noise(n, r, -3), 180, 700) * move ** 2 * flut
    return rms1(hiss) * .55 + rms1(crackle) * .55 + rms1(low) * .25


def flop(r, f=170, dur=.14):
    """A page or cover coming to rest."""
    x = lp(noise(N(dur), r, -3, 60, 6000), 1500) * hit(dur, .003, .09)
    return norm(x) * .7 + thump(f, dur, .3, .07) * .8


@sound('ui_tap', 'ui')
def ui_tap(r):
    y = marimba(74, .22, .12) * .8
    return mix((y, .85), (strike('plank', 620, .09, r, .0016), .22), (bloop(680, 1150, .045, 1.4, hollow=.05), .30, .004),
               (paper(.05, r, hit(.05, .002, .05)), .035))


@sound('ui_back', 'ui')
def ui_back(r):
    return mix((marimba(69, .2, .12), .7), (marimba(62, .3, .18), .8, .07),
               (bloop(760, 430, .09, .7, hollow=.08), .22), (paper(.16, r, swell(.16, .3, 1, 1.5)), .07))


@sound('ui_open', 'ui')
def ui_open(r):
    y = Tape(1.7)
    creak = resonate(slips(.24, curve(.24, (0, 55), (.24, 150)), r, .2, .5), [340, 780, 1500, 2600], 7, [1, .8, .5, .3])
    y.add(rms1(creak) * swell(.24, .6, 1, 1.5), 0, .05)
    y.add(flop(r, 130), .2, .5)
    for k, at in enumerate((.17, .27, .355, .43, .5)):           # pages riffle past
        d = .16 - .012 * k
        y.add(paper(d, r, swell(d, .55, 1.5, 1.2), 1 + .09 * k), at, .16 - .015 * k)
    for k, m in enumerate((62, 66, 69, 74, 78, 81)):             # the book sighs a chord of D
        y.add(harp(m, 1.2, .7), .3 + .055 * k, .34)
    for k, m in enumerate((86, 90, 93)):
        y.add(glock(m, 1.1, .8), .62 + .07 * k, .10)
    return space(y.x, 'room', -17)


@sound('ui_close', 'ui')
def ui_close(r):
    y = Tape(1.1)
    for k, at in enumerate((0, .06, .115)):
        y.add(paper(.15, r, swell(.15, .5, 1.3, 1.3), 1.15 - .1 * k), at, .17)
    y.add(harp(69, .5, .3), .05, .22).add(harp(62, .7, .4), .15, .28)
    y.add(flop(r, 112, .22), .235, 1.0).add(thump(84, .25, .35, .13), .235, .55)
    y.add(paper(.12, r, hit(.12, .002, .09), .7), .235, .15)
    return space(y.x, 'room', -18)


@sound('ui_page', 'ui', 3)
def ui_page(r, i):
    d = (.40, .46, .34)[i - 1]
    y = Tape(d + .2)
    y.add(dust(.09, 260, r, 1800, 8000, (.6, 2), .8), 0, .010)                    # finger finds the corner
    y.add(paper(d, r, curve(d, (0, 0), (.05, .25), (d * .62, 1), (d, 0)), (1, .88, 1.12)[i - 1]), .02, .30)
    y.add(flop(r, (170, 150, 190)[i - 1]), d - .05, .42)
    y.add(paper(.09, r, hit(.09, .001, .07), .8), d - .045, .13)
    return space(y.x, 'near', -16)


@sound('ui_star', 'ui')
def ui_star(r):
    y = Tape(1.5)
    y.add(bloop(420, 900, .06, 1.3), 0, .28)
    for k, m in enumerate((86, 90, 93, 98)):
        y.add(glock(m, 1.3, .9), .02 + .062 * k, .42 + .05 * k)
        y.add(harp(m - 12, .8, .5), .02 + .062 * k, .22)
    at = .2 + scatter(np.full(N(.6), 26.0), r)
    for t0 in at:                                                                         # glitter falls off it
        y.add(glock(r.choice([98, 102, 105, 107]), .5, .4), t0, .05 * (1.1 - t0))
    return space(y.x, 'magic', -20)


@sound('shutter', 'ui')
def shutter(r):
    """An old instant camera: click, the mirror flaps back, and the little motor pushes the picture out."""
    y = Tape(1.25)
    y.add(strike('plank', 1450, .05, r, .001), 0, .5).add(paper(.03, r, hit(.03, .001, .03), 1.6), 0, .12)
    y.add(strike('plank', 980, .07, r, .001), .055, .55).add(thump(150, .1, .3, .05), .055, .35)
    d = .78
    n = N(d)
    env = curve(d, (0, 0), (.05, 1), (d - .1, .9), (d, 0))
    whirr = svf(np.sign(np.sin(2 * np.pi * np.cumsum(curve(d, (0, 95), (.12, 128), (d - .08, 134), (d, 90))) / SR)) * .5 + noise(n, r, -1) * .3, 1250, 1.4, 'bp') * env
    y.add(rms1(whirr), .2, .075)
    y.add(paper(d, r, env * .7, .9), .2, .10)
    y.add(flop(r, 210, .1), .2 + d - .03, .3)
    return space(y.x, 'near', -16)


@sound('ui_paint', 'ui')
def ui_paint(r):
    d = .55
    n = N(d)
    push_ = curve(d, (0, 0), (.05, .7), (.25, 1), (.45, .5), (d, 0))
    hairs = np.clip(1 + .9 * wander(n, 160, r), 0, 2.5)                                   # bristles over paper grain
    y = svf(noise(n, r, -1.5), curve(d, (0, 1500), (.3, 3400), (d, 2300)), .9, 'bp') * push_ * hairs
    wet = bubbles(d, 260 * push_ + 1, r, 420, 2400, rise=.3, big=.4, heavy=.7)
    soft = bp(noise(n, r, -3), 160, 650) * push_
    return space(rms1(y) + .5 * rms1(wet) + .30 * rms1(soft), 'near', -14)
