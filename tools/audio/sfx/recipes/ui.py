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


# ---------------------------------------------------------------- opening a present

from .world import creak  # noqa: E402

@sound('ribbon_pull', 'foley')
def ribbon_pull(r):
    """Satin through a knot: zzzwip, and the loops are gone."""
    y = Tape(.7)
    d = .34
    silk = svf(noise(N(d), r, -1.5, 300, 14000), curve(d, (0, 900), (.2, 2300), (d, 5200), shape='exp'), 1.1, 'bp') * swell(d, .72, 1.6, .7)
    y.add(rms1(silk * np.clip(1 + .5 * wander(N(d), 90, r), .3, 2)), 0, .34)
    y.add(rms1(slips(d, curve(d, (0, 60), (d, 420), shape='exp'), r, .25, .5)) * swell(d, .7, 1.4, .8), 0, .07)
    y.add(bloop(300, 720, .07, 1.4, hollow=.1), .30, .30).add(thump(150, .12, .4, .05), .31, .30)              # it lets go
    for k, at in enumerate((.36, .45)):
        m = .12
        y.add(rms1(svf(noise(N(m), r, -2.5), curve(m, (0, 500), (m * .4, 1700), (m, 500), shape='exp'), .8, 'bp')) * swell(m, .35, 1.4, 1.6), at, .16 - .06 * k)
    return space(y.x, 'near', -17)


@sound('paper_rip', 'foley', 4)
def paper_rip(r, i):
    """Wrapping paper gives way: a long rip that opens up, and a flutter when the strip comes off."""
    d = (.46, .38, .52, .42)[i - 1]
    y = Tape(d + .32)
    n = N(d)
    move = curve(d, (0, .15), (.05, .8), (d * .5, .65), (d * .85, 1), (d, 0))
    # Every fibre is a tiny snap; they come so fast that they become a tone which rises with the hand
    snaps = dust(d, 5200 * move + 60, r, 1500, 10500, (.5, 1.8), 1.0)
    tone = svf(noise(n, r, -.5), curve(d, (0, 950), (d * .3, 1500), (d, 3400 + 300 * i), shape='exp'), 1.5, 'bp') * np.clip(1 + .8 * wander(n, 120, r), .1, 2.6)
    body = bp(noise(n, r, -2.5), 250, 900) * np.clip(1 + .6 * wander(n, 45, r), .2, 2.2)
    y.add(rms1(snaps) * move ** .7, 0, .36).add(rms1(tone) * move, 0, .30).add(rms1(body) * move, 0, .13)
    y.add(click(r, 2600, .004), .004, .35)
    f = .22
    y.add(paper(f, r, swell(f, .3, 1.2, 1.4), .9 + .08 * i), d - .03, .26)
    y.add(thump((150, 170, 140, 160)[i - 1], .1, .4, .04), d - .02, .16)
    return space(y.x, 'near', -18)


@sound('box_peek', 'foley')
def box_peek(r):
    """A tight cardboard lid: it squeaks up a little, and drops back on."""
    y = Tape(.95)
    d = .30
    y.add(creak(r, d, curve(d, (0, 70), (d, 165), shape='exp'), [640, 1180, 2100], swell(d, .6)), 0, .24)
    y.add(rms1(paper(d, r, swell(d, .5), .6)), 0, .07)
    y.add(strike('box', 210, .16, r, .003, .5), .52, .55).add(thump(120, .14, .4, .06), .52, .5)
    y.add(paper(.08, r, hit(.08, .001, .06), .7), .52, .12)
    return space(y.x, 'near', -17)


@sound('box_open', 'foley')
def box_open(r):
    """Thop! says the box, and the lid is in the air."""
    y = Tape(1.2)
    y.add(creak(r, .12, curve(.12, (0, 120), (.12, 260), shape='exp'), [640, 1180, 2100], swell(.12, .7)), 0, .22)
    y.add(bloop(150, 430, .10, 1.5, hollow=.2), .10, .62).add(strike('box', 175, .3, r, .003, .8), .10, .5)
    d = .5
    y.add(rms1(whoosh(d, curve(d, (0, 420), (.2, 1300), (d, 700), shape='exp'), r, 1.0, swell(d, .4), -2.5, .1)), .12, .11)
    for k, at in enumerate((.20, .32, .43)):                                                               # tissue paper
        y.add(paper(.16, r, swell(.16, .4, 1.3, 1.4), 1.5 + .12 * k), at, .10)
    return space(y.x, 'near', -16)


@sound('tissue', 'foley', 2)
def tissue(r, i):
    """A hand down among the tissue paper."""
    d = (.5, .42)[i - 1]
    y = Tape(d + .1)
    n = N(d)
    move = np.clip(swell(d, .45, 1, 1.2) * (1 + .5 * wander(n, 14, r)), 0, 1)
    y.add(rms1(dust(d, 2400 * move + 20, r, 3000, 12000, (.5, 1.4), .8)) * move, 0, .24)
    y.add(paper(d, r, move * .7, 1.7), 0, .12)
    return space(y.x, 'near', -18)
