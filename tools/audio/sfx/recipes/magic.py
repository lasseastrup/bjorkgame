"""Magic is wet paint, soap bubbles and a glockenspiel, always in D major.

The call of colour (D E F# A) is hidden in everything that gives colour back.
sketch_wipe, which takes colour away, plays the grey motif instead: A F E D, falling and dry.
"""
from kit import *

PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98, 100, 102]


def shimmer(dur, r, density, notes=(86, 88, 90, 93, 95, 98, 100, 102), out=.5):
    """Glitter: little bells from the scale of D. density is a curve of bells per second."""
    y = Tape(dur + out)
    for t0 in scatter(density, r):
        y.add(glock(int(r.choice(notes)), out, out * .8), t0, r.uniform(.25, 1))
    return y.x


def pad(notes, dur, rise, fall, r, bright=2600.0):
    """A chord that glows: slightly detuned soft partials, breathing slowly."""
    t = T(dur)
    y = np.zeros(len(t))
    for m in notes:
        f = 440 * 2 ** ((m - 69) / 12)
        for cents, a in ((-5, .5), (0, 1), (6, .5)):
            p = 2 * np.pi * f * 2 ** (cents / 1200) * t + r.uniform(0, 6.28)
            for k, g in enumerate((1, .42, .22, .10, .05)):
                y += a * g / len(notes) * np.sin((k + 1) * p + k) * (1 + .15 * np.sin(2 * np.pi * r.uniform(.3, .9) * t))
    return lp(y, bright, 1) * curve(dur, (0, 0), (rise, 1), (dur - fall, .75), (dur, 0))


# ---------------------------------------------------------------- the brush

@sound('brush_swing', 'magic', 3, offset=-2)
def brush_swing(r, i):
    d = (.42, .46, .38)[i - 1]
    k = (1, .88, 1.13)[i - 1]
    n = N(d)
    e = swell(d, .33, 2.0, 1.9)
    f = curve(d, (0, 480), (.15, 2600), (d, 900), shape='exp') * k
    air = whoosh(d, f, r, 1.3, e, -2.2, .22)
    hairs = svf(noise(n, r, -1), f * 1.7, 1, 'bp') * e * np.clip(1 + 1.2 * wander(n, 190, r), 0, 3)
    wet = bubbles(d, 330 * swell(d, .45, 2, 1.4) + 1, r, 380, 2600, rise=.3, big=.4, heavy=.7)
    fwup = bp(noise(n, r, -3), 110, 420) * e ** 1.5
    y = Tape(d)
    y.add(rms1(air), 0, .30).add(rms1(hairs), 0, .13).add(norm(wet), .02, .24).add(rms1(fwup), 0, .20)
    for j, m in enumerate(((90, 95), (86, 93), (93, 98))[i - 1]):                           # stardust in the bristles
        y.add(glock(m, .5, .45), .13 + .07 * j, .085)
    return space(y.x, 'near', -14)


@sound('paint_splash', 'magic', 4)
def paint_splash(r, i):
    """SPLAT, then thick paint finding its shape."""
    k = (1, .86, 1.15, .94)[i - 1]
    d = .85
    n = N(d)
    y = Tape(d)
    slap = svf(noise(n, r, -2), curve(d, (0, 5200 * k), (.03, 1500 * k), (.16, 420), (d, 300), shape='exp'), .8, 'lp')
    y.add(norm(slap * hit(d, .0015, .12)), 0, .75)
    y.add(thump(118 * k, .18, .6, .09), 0, .55)
    way = curve(d, (0, 340 * k), (.05, 1050 * k), (.13, 480 * k), (.20, 820 * k), (.32, 380 * k), (d, 300), shape='exp')
    squelch = svf(noise(n, r, -2.5), way, 3.2, 'bp') * curve(d, (0, 0), (.015, 1), (.13, .75), (.19, .55), (.36, 0), (d, 0))
    y.add(rms1(squelch), .004, .30)
    for j in range(5):                                                                      # fat blobs
        f = r.uniform(170, 420) * k
        y.add(bloop(f, f * r.uniform(1.6, 2.6), r.uniform(.045, .09), 1.5, .006, .02, .2), .02 + .05 * j + r.uniform(0, .03),
              .42 * .8 ** j)
    drops = bubbles(d, 150 * curve(d, (0, 0), (.06, 1), (.25, .6), (.6, .12), (d, 0)) + .1, r, 700, 4200, rise=.35, big=.35,
                    heavy=.8)
    y.add(norm(drops), 0, .34)
    y.add(rms1(spray(.3, r, hit(.3, .003, .2), 2000, 9000)), 0, .07)
    return space(y.x, 'near', -14)


@sound('brush_full', 'magic')
def brush_full(r):
    """The brush cannot hold any more magic: the call of colour runs up the harp and opens."""
    y = Tape(2.2)
    run = [62, 64, 66, 69, 74, 76, 78, 81, 86, 88, 90, 93]
    for k, m in enumerate(run):
        at = .52 * (k / len(run)) ** .85
        y.add(harp(m, 1.5 - .4 * at, .8), at, .30 + .022 * k)
    y.add(rms1(whoosh(.62, curve(.62, (0, 300), (.62, 4200), shape='exp'), r, 1.6, swell(.62, .85, 2.2, .8), -2, .4)), 0, .085)
    y.add(rms1(bubbles(.6, 160 * swell(.6, .7, 1.4, 1) + 1, r, 400, 3000, rise=.3, big=.3, heavy=.6)), 0, .06)
    for k, m in enumerate((86, 90, 93, 98)):
        y.add(glock(m, 1.5, 1.2), .50 + .018 * k, .34)
    y.add(pad((62, 69, 74, 78, 81), 1.6, .5, 1.0, r), .1, .55)
    y.add(shimmer(.9, r, curve(.9, (0, 26), (.9, 3)), out=.6), .55, .10)
    return space(y.x, 'magic', -15)


# ---------------------------------------------------------------- bubbles

@sound('bubble_shoot', 'magic', offset=-1)
def bubble_shoot(r):
    y = Tape(.75)
    y.add(breathe(.22, [(0, 'u'), (.22, 'y')], r, 1.3, swell(.22, .6, 1.2, 1)), 0, .055)
    y.add(bloop(215, 660, .20, 1.25, .012, .03, .22, -.2), .015, .85)
    d = .48                                                                                 # it is out, and trembles
    t = T(d)
    p = 2 * np.pi * np.cumsum(610 * (1 + .13 * np.exp(-t / .13) * np.sin(2 * np.pi * 14 * t))) / SR
    y.add((np.sin(p) + .18 * np.sin(2 * p)) * hit(d, .02, .42), .20, .40)
    y.add(norm(bubbles(.5, 60 * swell(.5, .3, 1, 2) + .1, r, 900, 3600, rise=.3, big=.3, heavy=.5)), .12, .14)
    for k, m in enumerate((93, 98)):
        y.add(glock(m, .5, .45), .19 + .06 * k, .07)
    return space(y.x, 'near', -14)


@sound('bubble_wobble', 'magic', offset=-3)
def bubble_wobble(r):
    d = 1.15
    t = T(d)
    rate = 6.5 + 3.5 * t
    s = np.sin(2 * np.pi * np.cumsum(rate) / SR)
    deep = np.exp(-t / .5)
    p = 2 * np.pi * np.cumsum(300 * (1 + .20 * deep * s)) / SR
    y = np.sin(p + .7 * deep * np.sin(p)) + .22 * np.sin(2 * p)
    y = svf(y, 700 + 700 * deep * (1 + s) / 2, 1.6, 'lp') * curve(d, (0, 0), (.02, 1), (.5, .5), (d, 0)) * (1 - .35 * deep * (.5 - .5 * s))
    film = svf(noise(N(d), r, -1), 2400 + 1300 * s, 5, 'bp') * hit(d, .02, .9)
    return space(mix((y, .8), (rms1(film), .035)), 'near', -14)


@sound('bubble_pop', 'magic', 3, offset=-1)
def bubble_pop(r, i):
    k = (1, 1.19, .84)[i - 1]
    y = Tape(.30)
    y.add(bloop(430 * k, 1750 * k, .034, 1.2, .0015, .006, .3, -.3), 0, .95)
    y.add(click(r, 2300 * k, .004), 0, .30)
    y.add(ring(.09, [560 * k, 1130 * k], [.075, .04], [1, .4]), .018, .45)
    y.add(rms1(spray(.14, r, hit(.14, .002, .10), 2500, 10000)), .006, .055)
    for j in range(3):
        y.add(drip(r, r.uniform(1500, 3000) * k, .4), .05 + .045 * j + r.uniform(0, .02), .13 * .75 ** j)
    return space(y.x, 'near', -16)


@sound('capture', 'magic')
def capture(r):
    """The bubble folds round a new friend. Everybody is happy, also the friend."""
    y = Tape(2.1)
    y.add(rms1(whoosh(.34, curve(.34, (0, 380), (.34, 2600), shape='exp'), r, 1.8, swell(.34, .8, 1.8, .7), -2, .3)), 0, .13)
    y.add(bloop(170, 720, .33, 1.5, .02, .04, .2, -.4), 0, .55)
    y.add(bloop(330, 560, .13, .8, .004, .04, .25), .345, .85).add(thump(150, .2, .5, .12), .345, .35)       # bloomp: closed
    for k, m in enumerate((74, 76, 78, 81, 86)):                                            # the call of colour, laughing
        at = .47 + .082 * k + (.05 if k == 4 else 0)
        y.add(glock(m + 12, 1.2, .9), at, .30 + .05 * k)
        y.add(marimba(m, .6, .4), at, .30)
        y.add(harp(m, 1.0, .7), at, .25)
    y.add(glock(93, 1.2, 1), .90, .22).add(harp(78, 1.1, .8), .90, .22)
    d = 1.0
    t = T(d)
    p = 2 * np.pi * np.cumsum(hz('D4') * (1 + .035 * np.exp(-t / .35) * np.sin(2 * np.pi * 7.5 * t))) / SR
    y.add((np.sin(p) + .2 * np.sin(2 * p)) * hit(d, .03, .9), .40, .20)                     # it still wobbles
    y.add(shimmer(.8, r, curve(.8, (0, 4), (.2, 24), (.8, 2)), out=.6), .55, .10)
    return space(y.x, 'magic', -16)


# ---------------------------------------------------------------- stardust

@sound('stardust', 'magic', 8, offset=-2)
def stardust(r, i):
    """One sparkle per note, D5 up to F#6. Picking up many of them in a row plays a melody."""
    m = (74, 76, 78, 81, 83, 86, 88, 90)[i - 1]
    y = Tape(1.15)
    y.add(glock(m, 1.1, .8), 0, .70)
    y.add(harp(m, .7, .45), 0, .30)
    y.add(marimba(m - 12, .35, .2), 0, .22 if m < 84 else .15)
    for k, (up, at) in enumerate(((12, .045), (19, .10), (24, .165))):                      # the dust that follows
        y.add(glock(min(m + up, 107), .55, .5), at + r.uniform(0, .02), .11 * .75 ** k)
    air = svf(noise(N(.35), r), 7800, 2.5, 'bp') * hit(.35, .004, .3) * (.6 + .4 * np.sin(2 * np.pi * 24 * T(.35)))
    y.add(rms1(air), 0, .018)
    return space(y.x, 'magic', -20)


@sound('glow_loop', 'magic', loop=True)
def glow_loop(r):
    d = 8.0
    t = T(d)
    y = np.zeros(len(t))
    for m, a in ((62, .8), (69, .7), (74, .6), (78, .42), (81, .34), (86, .20), (88, .12)):
        f = 440 * 2 ** ((m - 69) / 12)
        slow = int(r.integers(1, 4))
        for sign in (-1, 1):                                                                # two tones that beat gently
            c = round(f * d) + sign * int(r.integers(1, 4))
            y += a * .5 * np.sin(2 * np.pi * c / d * t + r.uniform(0, 6.28)) * (1 + .5 * np.sin(2 * np.pi * slow / d * t + m))
            y += a * .10 * np.sin(4 * np.pi * c / d * t + r.uniform(0, 6.28))
    air = noise(len(t), r, -.5, 200, 9000)
    x = Tape(d, loop=True)
    x.add(rms1(y), 0, .16)
    for m, a in ((74, 1), (78, .8), (81, .9), (86, .7), (90, .45), (93, .35)):                 # breath over the rim of a glass
        f = 440 * 2 ** ((m - 69) / 12)
        x.add(rms1(circ(lambda v: svf(svf(v, f, 40, 'bp'), f, 16, 'bp'), air)), 0, .15 * a)
    x.add(rms1(circ(lambda v: bp(v, 2500, 8000), air)) * (1 + .6 * wander(len(t), .6, r, True)), 0, .018)
    for t0 in scatter(np.full(len(t), 2.2), r):
        x.add(glock(int(r.choice([86, 88, 90, 93, 98])), 1.0, .9)[::-1], t0, .030)          # bells that inhale
        x.add(glock(int(r.choice([93, 95, 98, 102])), .9, .8), t0 + 1.0, .022)
    return space(x.x, 'magic', -13, loop=True)


# ---------------------------------------------------------------- colour comes, colour goes

@sound('color_wave', 'magic', offset=2, kbps=128)
def color_wave(r):
    """One drop falls on the paper, and a whole region wakes up."""
    d = 3.7
    n = N(d)
    y = Tape(d)
    y.add(drip(r, 640, .5, .0), 0, .55).add(glock(86, .8, .6), 0, .30)                      # the drop
    y.add(rms1(whoosh(.5, curve(.5, (0, 160), (.5, 1500), shape='exp'), r, 1.2, swell(.5, .92, 2.4, .5), -2.5, .2)), .04, .30)
    at = .50                                                                                 # the bloom
    y.add(boom(1.6, r, 52, .95, 1.9, .5), at, .62)
    y.add(bloop(118, 410, .28, 1.3, .012, .06, .3), at, .62)
    f = curve(d, (0, 300), (.5, 700), (.82, 3400), (1.7, 1900), (d, 620), shape='exp')        # the wave rolls out
    e = curve(d, (0, 0), (.5, .15), (.68, 1), (1.15, .72), (2.2, .28), (d, 0))
    y.add(rms1(whoosh(d, f, r, .9, e, -2.2, .30)), 0, .36)
    y.add(rms1(bp(noise(n, r, -3), 120, 520) * e), 0, .30)
    flood = bubbles(d, 900 * curve(d, (0, 0), (.5, .05), (.8, 1), (1.6, .5), (2.8, .08), (d, 0)) + .1, r, 260, 4200,
                    rise=.28, big=.6, heavy=.8)
    y.add(rms1(flood), 0, .20)                                                               # wet paint
    grass = rustle(d, curve(d, (0, 0), (.6, 0), (1.1, 1), (2.0, .55), (d, 0)), r, 1800, 8800, 1500, dry=.4)
    y.add(rms1(grass), 0, .070)                                                              # grass rises
    y.add(pad((50, 57, 62, 66, 69, 74, 78), 3.0, .55, 1.9, r, 3000), .42, .70)               # everything glows
    for m in (62, 69, 74, 78, 81):
        y.add(play('strings', m, 2.9, .55, 2.0, .15), .45, .17)
    run = [62, 64, 66, 69, 74, 76, 78, 81, 86, 88, 90, 93]
    for k, m in enumerate(run):
        y.add(harp(m, 1.7, 1.0), .52 + .050 * k, .30)
    for k, m in enumerate((86, 88, 90, 93, 98)):                                            # the call of colour
        y.add(glock(m, 1.6, 1.2), .78 + .115 * k, .24 + .03 * k)
    for k in range(9):                                                                       # flowers pop open
        t0 = 1.30 + .16 * k + r.uniform(-.05, .05)
        m = int(r.choice([74, 78, 81, 83, 86, 90]))
        f0 = 440 * 2 ** ((m - 69) / 12)
        y.add(bloop(f0 * .62, f0, .055, 1.2, .003, .012, .15), t0, .30 * (1 - k / 14))
        y.add(marimba(m, .4, .3), t0 + .045, .20 * (1 - k / 14))
    y.add(shimmer(2.4, r, curve(2.4, (0, 10), (.4, 30), (1.4, 16), (2.4, 2)), out=.8), .75, .13)
    return space(y.x, 'magic', -14)


@sound('sketch_wipe', 'magic', offset=-1)
def sketch_wipe(r):
    """All colour is inhaled, and somebody rubs out what is left."""
    d = 1.75
    y = Tape(d)
    s = 1.02
    f = curve(s, (0, 420), (.7, 1500), (s, 5200), shape='exp')
    suck = svf(noise(N(s), r, -2), f, curve(s, (0, 1.0), (s, 5)), 'bp') * swell(s, .93, 2.0, .6)
    y.add(rms1(suck), 0, .42)
    p = 2 * np.pi * np.cumsum(curve(s, (0, 520), (.5, 330), (s, 85), shape='exp')) / SR
    y.add((np.sin(p) + .4 * np.sin(2 * p) + .2 * np.sin(3 * p)) * swell(s, .55, 1.2, 1.1), 0, .24)
    y.add(norm(bubbles(s, 240 * swell(s, .8, 1.5, .6) + .1, r, 500, 3000, rise=-.02, big=.4, heavy=.7)), 0, .22)
    for k, m in enumerate((81, 77, 76, 74)):                                                # A F E D: Hr. Graa was here
        y.add(harp(m, .32, .2), .12 + .20 * k, .30 - .02 * k)
        y.add(glock(m, .16, .1), .12 + .20 * k, .10)
    y.add(thump(105, .16, .5, .08), s - .01, .5)
    for k in range(4):                                                                       # the eraser
        w = .115
        rub = svf(noise(N(w), r, -2), curve(w, (0, 1500), (w / 2, 2600), (w, 1500)), 1, 'bp') * swell(w, .45, 1.1, 1.2)
        rub *= np.clip(1 + .9 * wander(N(w), 170, r), 0, 3)
        y.add(rms1(rub), s + .07 + .125 * k, .17 * (1 - k / 7))
    return space(y.x, 'near', -14)
