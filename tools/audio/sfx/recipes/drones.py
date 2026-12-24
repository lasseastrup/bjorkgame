"""Snuserne: flying vacuum cleaners who take their job seriously.

Everything they say is square, dry and nasal, on the grey notes A F E D. They are not dangerous, only wrong.
"""
from kit import *

A4, F4, E4, D4 = (hz(n) for n in ('A4', 'F4', 'E4', 'D4'))
TIN = [(420, 160, .6), (980, 260, 1.0), (1750, 420, .8), (2900, 900, .35)]                   # a head made of plate


def square(f, r, duty=.5, soft=5200.0):
    """A robot larynx: pulse wave with rounded corners. f is a curve in Hz."""
    f = np.asarray(f, float)
    p = np.cumsum(f) / SR
    y = np.zeros(len(f))
    for k in range(1, 40):
        if k * f.max() > 15000:
            break
        y += np.sin(np.pi * k * duty) / k * np.cos(2 * np.pi * k * p) / (1 + (k * f / soft) ** 2)
    return y


def beep(d, f0, f1, r, vowels=('w', 'a'), duty=.38, attack=.008):
    """One syllable of machine: a square wave with a mouth."""
    f = glide(d, (0, f0 * .94), (.018, f0), (d * .6, (f0 * f1) ** .5), (d, f1))
    x = square(f, r, duty)
    fs, bs = mouth(d, [(0, vowels[0]), (d * .5, vowels[1]), (d, vowels[-1])], 1.25, 1.2)
    y = rms1(formants(x, fs, bs)) + .35 * rms1(x)
    return y * curve(d, (0, 0), (attack, 1), (d * .75, .8), (d, 0))


def motor(d, f, r, loop=False):
    """Four little propellers that never quite agree. f: curve of blade frequency."""
    n = N(d)
    y = np.zeros(n)
    for k, det in enumerate((1, 1.013, .985, 1.027)):
        g = f * det
        if loop:
            g = g * round(g.sum() / SR) / (g.sum() / SR)
        p = 2 * np.pi * np.cumsum(g) / SR
        y += sum(a * np.sin(h * p + k * h) for h, a in ((1, 1), (2, .6), (3, .5), (4, .25), (5, .22), (6, .12), (8, .08)))
        y += .16 * np.sin(p * .5 + k)
    chop = noise(n, r, -1.5, 300, 7000) * (1 + .6 * np.sin(2 * np.pi * np.cumsum(f) / SR))
    return y / y.std(), chop / chop.std()


@sound('drone_loop', 'foley', loop=True, offset=-2)
def drone_loop(r):
    d = 5.0
    f = 176 * np.exp(.022 * wander(N(d), .8, r, True) + .008 * wander(N(d), 7, r, True))
    hum, air = motor(d, f, r, True)
    tin = circ(lambda x: body(x, TIN, .5), hum)
    y = rms1(tin) + .42 * air + .35 * rms1(circ(lambda x: lp(x, 260), hum))
    return circ(lambda x: lp(x, 5200, 1), y)


@sound('drone_scan', 'voice', offset=-3)
def drone_scan(r):
    """Hmmmm ... a bush. (Boring.)"""
    d = 1.35
    n = N(d)
    f = glide(d, (0, D4), (.42, A4 * 1.5), (.9, F4), (d, D4 * 1.02))
    x = square(f, r, .5, 2600) + .5 * square(f * 1.006, r, .3, 2600)
    comb = svf(x, f * curve(d, (0, 2), (.45, 6.5), (d, 2)), 5, 'bp')
    beam = svf(noise(n, r), f * 6, 6, 'bp') * (.6 + .4 * np.sin(2 * np.pi * 31 * T(d)))
    e = curve(d, (0, 0), (.05, .9), (.5, 1), (1.05, .7), (d, 0))
    y = Tape(d + .3)
    y.add(rms1(comb) * e, 0, .8).add(rms1(lp(x, 900)) * e, 0, .30).add(rms1(beam) * e, 0, .10)
    for k in range(5):                                                                      # relays ticking the boxes
        y.add(strike('can', 1900 + 160 * (k % 2), .05, r, .0004, .25), .18 + .19 * k, .30)
    y.add(beep(.09, E4 * 2, E4 * 2, r), 1.33, .30)
    return space(y.x, 'near', -18)


@sound('drone_alert', 'voice')
def drone_alert(r):
    """Bip! Bip! BAAARP. It takes itself very seriously."""
    y = Tape(.4)
    for at in (0, .135):
        y.add(beep(.085, A4 * 2, A4 * 2, r, ('i', 'i'), .5), at, .85)
    d = .52
    f = glide(d, (0, F4 * .9), (.04, F4), (.35, F4 * .99), (d, F4 * .80)) * (1 + .012 * np.sin(2 * np.pi * 9 * T(d)))
    fs, bs = mouth(d, [(0, 'w'), (.09, 'a'), (.36, 'æ'), (d, 'w')], 1.15, 1.1)
    horn = square(f, r, .3) + .8 * square(f * .5, r, .42) + .5 * square(f * 1.498, r, .3)
    y.add((rms1(formants(horn, fs, bs)) + .3 * rms1(horn)) * curve(d, (0, 0), (.02, 1), (.4, .85), (d, 0)), .30, 1.1)
    y.add(rms1(prut(glide(.16, (0, 95), (.16, 60)), curve(.16, (0, 0), (.02, 1), (.16, 0)), r, .4)), .74, .30)   # valve
    return space(warm(norm(y.x), 1.3), 'near', -15)


@sound('drone_suck_loop', 'foley', loop=True, offset=1)
def drone_suck_loop(r):
    """Colour going up a hose."""
    d = 4.0
    n = N(d)
    w = wander(n, 1.6, r, True)
    f = 330 * np.exp(.03 * w)
    f *= round(f.sum() / SR) / (f.sum() / SR)
    p = 2 * np.pi * np.cumsum(f) / SR
    whine = sum(np.sin(k * p + k) / k ** 1.2 for k in range(1, 9))
    air = noise(n, r, -1.5, 120, 9000)
    pipe = 640 * np.exp(.16 * w + .10 * wander(n, 6, r, True))
    hose = circ(lambda x: svf(x, np.tile(pipe, 2), 4, 'bp'), air)
    hiss = circ(lambda x: svf(x, np.tile(pipe, 2) * 3.4, 1.8, 'bp'), air)
    slurp = bubbles(d, 26, r, 260, 1500, rise=.5, big=.6, heavy=.7, loop=True)              # wet lumps of paint
    flutter = 1 + .30 * np.sin(2 * np.pi * np.round(17 * d) / d * T(d)) * np.clip(w, 0, 2)
    y = rms1(hose) * flutter + .32 * rms1(hiss) + .20 * rms1(whine) + .42 * rms1(slurp)
    return y + .30 * rms1(circ(lambda x: bp(x, 90, 260), air))


@sound('drone_confused', 'voice', offset=-1)
def drone_confused(r):
    """Hm? Hmmm? ... Dut."""
    y = Tape(.5)
    y.add(beep(.13, D4 * 1.5, D4 * 1.9, r, ('u', 'å'), .45), 0, .8)
    d = .42
    f = glide(d, (0, F4), (.13, E4), (.22, F4), (d, A4 * 1.5)) * (1 + .03 * np.sin(2 * np.pi * 7 * T(d)))
    x = square(f, r, .42)
    fs, bs = mouth(d, [(0, 'u'), (.2, 'ø'), (d, 'i')], 1.25, 1.1)
    y.add((rms1(formants(x, fs, bs)) + .3 * rms1(x)) * curve(d, (0, 0), (.02, .8), (.3, 1), (d, 0)), .19)
    y.add(beep(.09, D4 * .75, D4 * .72, r, ('å', 'u'), .5), .74, .8)
    for k in range(3):                                                                      # something loose inside
        y.add(strike('can', r.uniform(1300, 2300), .07, r, .0004, .3), .80 + .045 * k, .22 * .7 ** k)
    return space(y.x, 'near', -16)


@sound('drone_freeze', 'magic', offset=-1)
def drone_freeze(r):
    """Ice creeps over it, and the motor gives up with dignity."""
    d = 1.75
    y = Tape(d)
    hum, air = motor(1.25, curve(1.25, (0, 180), (.25, 170), (1.25, 28), shape='exp'), r)
    run = curve(1.25, (0, .9), (.3, .9), (1.0, .4), (1.25, 0))
    y.add(rms1(body(hum, TIN, .5)) * run, 0, .42).add(air * run, 0, .15)
    e = curve(d, (0, 0), (.03, .8), (.35, 1), (.9, .15), (d, 0))
    ice = dust(d, 520 * e + .1, r, 2400, 9500, (10, 45), .9)                                 # frost pings
    crack = dust(d, 60 * e + .1, r, 900, 3000, (3, 9), 1.0)
    y.add(rms1(ice), 0, .20).add(rms1(crack), 0, .20)
    for k, m in enumerate((102, 100, 95, 93, 90, 88, 83)):                                   # a cold little run downwards
        y.add(glock(m, .5, .45), .04 + .075 * k + r.uniform(0, .02), .07)
    y.add(rms1(whoosh(.5, curve(.5, (0, 5200), (.5, 900), shape='exp'), r, 1.4, swell(.5, .2, 1, 2), -1, .3)), 0, .15)
    y.add(beep(.22, D4, D4 * .55, r, ('å', 'u'), .45), 1.24, .30)                            # "duuuh"
    y.add(strike('glass', 1500, .4, r, .0004, .6), 1.44, .18)
    return space(y.x, 'magic', -19)


@sound('drone_pop', 'magic', offset=1)
def drone_pop(r):
    """Springs, a screw, and a surprised little ding: nobody got hurt."""
    y = Tape(1.5)
    y.add(bloop(240, 900, .05, 1.2, .002, .01, .3), 0, .9).add(thump(140, .2, .9, .10), 0, .7)
    y.add(norm(puff(.35, r, (5200, 500), .002)), 0, .45)
    d = .85                                                                                 # boioioing
    t = T(d)
    f = 330 * (1 + .35 * np.exp(-t / .3) * np.sin(2 * np.pi * (15 + 9 * t) * t)) * (1 - .12 * t)
    p = 2 * np.pi * np.cumsum(f) / SR
    y.add((np.sin(p) + .5 * np.sin(2.01 * p) + .28 * np.sin(3.03 * p)) * hit(d, .003, .75), .05, .52)
    for k in range(6):                                                                      # screws on the ground
        at = .30 + .13 * k * (1 - .05 * k) + r.uniform(0, .03)
        y.add(strike('can', r.uniform(1700, 3300), .12, r, .0003, .5), at, .17 * .82 ** k)
    y.add(glock(86, 1.0, .9), .62, .08).add(glock(93, 1.0, .9), .68, .05)
    return space(y.x, 'near', -14)


@sound('drone_beep', 'voice', 4, offset=-2)
def drone_beep(r, i):
    """A F E D, one each. All four in a row is Hr. Graa's own melody."""
    f = (A4, F4, E4, D4)[i - 1]
    y = Tape(.2)
    y.add(beep(.17, f, f, r, (('w', 'a', 'e'), ('w', 'æ', 'ə'), ('u', 'i', 'e'), ('w', 'å', 'u'))[i - 1]))
    y.add(strike('can', 2100, .04, r, .0004, .2), 0, .16)
    return space(y.x, 'near', -17)
