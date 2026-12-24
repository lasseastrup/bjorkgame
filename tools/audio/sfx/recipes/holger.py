"""Holger, a kind giant with a hill on his stomach.

A tablet cannot play 40 Hz, so everything deep here also has a body between 100 and 500 Hz that carries the
same movement. The real bass is for headphones and grown-ups.
"""
from kit import *


def beat(r, f, a=1.0):
    """One valve closing, heard through a mattress of earth. It arrives as softly as it leaves."""
    d = .42
    t = T(d)
    p = 2 * np.pi * np.cumsum(f * (1 + .35 * np.exp(-t / .05))) / SR
    e = np.clip(t / .05, 0, 1) ** 1.5 * np.exp(-np.maximum(t - .05, 0) / .022)
    y = np.sin(p) + sum(.70 * .76 ** k * np.sin((k + 2) * p + .4 * k) for k in range(6)) * np.exp(-t / .036)
    earth = lp(noise(N(d), r, -3, 60, 2200), 280)
    return a * (rms1(y) + .88 * rms1(earth)) * e


@sound('heartbeat', 'huge', offset=-3)
def heartbeat(r):
    y = Tape(.9).add(beat(r, 48)).add(beat(r, 73, .95), .25)
    return space(bell(y.x, 200, 3, .7), 'cellar', -20)


@sound('snore_in', 'huge', offset=-3)
def snore_in(r):
    """Hhhrrrrrrnnnnk."""
    d = 2.35
    f = glide(d, (0, 32), (d * .72, 44), (d, 40)) * (1 + .013 * wander(N(d), 9, r))
    amp = curve(d, (0, 0), (d * .36, .4), (d * .72, 1), (d * .93, .75), (d, 0))
    y = Tape(d + .1).add(flutter(f, amp, r, .85))
    y.add(rms1(lp(noise(N(d), r, -3, 40, 700), 260) * np.exp(-(np.cumsum(f) / SR % 1) / .3)) * amp, 0, .30)       # the chest
    y.add(thump(120, .2, .5, .08), 2.24, .8)                                                 # the tongue falls back
    return space(y.x, 'cellar', -17)


@sound('snore_out', 'huge', offset=-5)
def snore_out(r):
    """P-huuuuh-b-b-b-b, and a thin whistle from one nostril."""
    d = 2.4
    amp = curve(d, (0, 0), (.05, 1), (.4, .8), (1.4, .45), (d, 0))
    f = glide(d, (0, 34), (.4, 27), (1.4, 17), (d, 11))
    y = Tape(d + .1)
    loose = np.exp(-(np.cumsum(f) / SR % 1) / .35)
    y.add(breathe(d, [(0, 'w'), (.12, 'ø'), (1.2, 'u'), (d, 'w')], r, .85, amp, -1.6) * (.45 + .9 * loose), .01, .75)
    y.add(flutter(f, amp * curve(d, (0, .3), (.5, 1), (d, .8)), r, .8), .01, .45)
    y.add(rms1(prut(glide(.12, (0, 105), (.12, 85)), curve(.12, (0, 0), (.02, 1), (.12, 0)), r, .4)), 0, .5)         # "p"
    t0, w = .55, 1.6
    y.add(whistle(w, [(0, 640), (.25, 780), (.7, 700), (1, 560)], r, curve(w, (0, 0), (.3, 1), (1.0, .7), (w, 0)),
                  (1, .08, .03), (5.5, .012), .12), t0, .30)
    return space(y.x, 'cellar', -17)


def quake(d, r, amount, loop=False, stones=16.0):
    """Ground moving: layers of low noise that heave, and gravel that cannot lie still."""
    n = N(d)
    f = (lambda fn, x: circ(fn, x)) if loop else (lambda fn, x: fn(x))
    heave = np.clip(1 + .8 * wander(n, 3.5, r, loop) + .4 * wander(n, 11, r, loop), .1, 3)
    low = f(lambda x: bp(x, 28, 95), noise(n, r, -2)) * heave
    mid = f(lambda x: bp(x, 95, 330), noise(n, r, -2.5)) * np.roll(heave, N(.013))
    grit = dust(d, 420 * amount * heave + .1, r, 450, 2600, (.6, 1.8), 1.0, loop)
    rock = dust(d, stones * amount * heave + .1, r, 220, 900, (2.5, 6), 1.0, loop)
    return (rms1(low) + .85 * rms1(mid) + .28 * rms1(grit) + .45 * rms1(rock)) * amount


@sound('rumble_loop', 'huge', loop=True, offset=-3)
def rumble_loop(r):
    return quake(6.0, r, np.ones(N(6.0)), True)


def splinter(r, d, f, n_):
    """Something old and thick breaks: many small fractures within a few hundredths of a second."""
    y = Tape(d + .1)
    at = 0.0
    for k in range(n_):
        m = .035
        g = f * r.uniform(.6, 1.8)
        y.add(noise(N(m), r, -1, 200, 9000) * hit(m, .0003, .012) + .7 * ring(m, [g, g * 1.63], [.016, .010], [1, .6]), at,
              np.exp(r.normal(0, .5)) * (.5 + .5 * k / n_))
        at += r.exponential(d / n_)
    return rms1(y.x)


@sound('earth_crack', 'huge')
def earth_crack(r):
    """Roots let go one by one, and the hill opens."""
    d = 2.8
    y = Tape(d)
    at = 0.0
    while at < 1.15:
        a = .30 + .5 * at
        y.add(splinter(r, .05 + .05 * at, r.uniform(420, 900), int(r.integers(4, 11))), at, .30 * a)
        y.add(thump(r.uniform(80, 130), .22, .6, .09, r), at, .9 * a)
        at += r.uniform(.06, .22) * (1.25 - .7 * at)
    y.add(boom(1.7, r, 46, 1.1, 1.8, .7), 1.12, 1.0)
    y.add(splinter(r, .30, 380, 34), 1.10, .50)
    tear = svf(noise(N(.9), r, -2.5), curve(.9, (0, 300), (.35, 1100), (.9, 240), shape='exp'), .8, 'bp') * swell(.9, .38, 1.2, 1.4)
    y.add(rms1(tear) * np.clip(1 + wander(N(.9), 60, r), .1, 3), .85, .32)
    y.add(rms1(hp(scrape(-24, 1.2, 1, .3), 45)), 1.05, .26)
    soil = dust(1.6, 1500 * curve(1.6, (0, 0), (.1, 1), (.5, .5), (1.6, 0)) + .1, r, 380, 3000, (.6, 2), .8)
    y.add(rms1(soil), 1.1, .24)
    for j in range(7):
        y.add(strike('stone', r.uniform(320, 800), .2, r, .001, .3), 1.45 + .16 * j + r.uniform(0, .08), .26 * .84 ** j)
    return space(warm(norm(y.x), 2.0), 'valley', -15)


@sound('giant_rise', 'huge')
def giant_rise(r):
    """A hill stands up. It has been lying down for a very long time."""
    d = 6.6
    n = N(d)
    e = curve(d, (0, 0), (.5, .35), (1.8, .75), (3.6, 1), (4.7, .65), (5.3, .22), (d, 0))
    y = Tape(d)
    y.add(quake(d, r, e, stones=26), 0, .50)
    for semis, take, at, a in ((-26, 1, .3, .8), (-21, 2, 1.7, 1), (-24, 1, 3.2, .8)):        # stone against stone
        x = hp(scrape(semis, 2.6, take), 40)
        y.add(rms1(x) * swell(len(x) / SR, .5, .8, .8), at, .30 * a)
    f = glide(d, (0, 48), (1.6, 58), (3.7, 92), (4.6, 76), (d, 54))                           # and he groans, happily
    v = voice(f, [(0, 'm'), (1.3, 'm'), (2.4, 'o'), (3.7, 'å'), (4.7, 'a'), (d, 'm')], r, .62,
              curve(d, (0, 0), (.9, .25), (2.6, .7), (3.7, 1), (4.6, .55), (5.4, 0), (d, 0)), .40, 1900, .18, .02, .12, .25, .35, 13)
    y.add(rms1(v), 0, .48)
    for m, a in ((38, .8), (45, .7), (50, .8), (57, .6), (62, .5), (66, .42)):               # the awe: a D major sunrise
        y.add(play('horn', m, 4.6, 2.4, 1.6, .1), 1.3, .11 * a)
    for m in (69, 74, 78):
        y.add(play('strings', m, 3.8, 2.2, 1.4, .1), 2.0, .040)
    for k in range(10):                                                                      # trees shaking off their sleep
        t0 = r.uniform(.6, 4.6)
        y.add(rustle(.7, swell(.7, .35), r, 900, 6000, 900, dry=.4) * swell(.7, .35), t0, .055)
    for k in range(16):                                                                      # stones roll down the sides
        t0 = r.uniform(1.0, 5.2)
        y.add(strike('stone', r.uniform(240, 900), .18, r, .0012, .3), t0, r.uniform(.06, .22))
    soil = dust(d, 700 * e + .1, r, 400, 3400, (.6, 2), 1.0)
    y.add(rms1(soil), 0, .13)
    y.add(boom(1.6, r, 40, 1.1, 1.5, .5), 4.75, .85)                                         # he is up
    return space(warm(norm(y.x), 1.4), 'valley', -15)


@sound('giant_groan', 'huge', offset=-3)
def giant_groan(r):
    """Mmmmmååååh? Is it morning?"""
    d = 2.9
    f = glide(d, (0, 62), (.5, 70), (1.2, 98), (1.9, 84), (2.4, 74), (d, 88))
    amp = curve(d, (0, 0), (.2, .5), (1.0, 1), (1.8, .8), (2.5, .5), (d, 0))
    v = voice(f, [(0, 'm'), (.55, 'm'), (1.1, 'å'), (1.8, 'o'), (2.4, 'u'), (d, 'm')], r, .66, amp, .45, 1900, .16, .015, .10,
              .15, .25, 15)
    chest = lp(voice(f * .5, [(0, 'o')], r, .5, amp, .5, 700, .05, .02, .1), 260)
    creak = resonate(slips(d, 9 + 20 * amp, r, .3, .6), [240, 520, 900], 5, [1, .7, .4]) * amp
    y = rms1(v) + .5 * rms1(chest) + .07 * rms1(creak)
    y = bell(warm(y, 1.6), 260, 3, .9)
    return space(y, 'valley', -15)


INHALE = ((605, 1110, 1770, 3920), (531, 838, 1770, 3920))                                  # found by search, see README


def gasp(d, r, f0, f1, top, a, tremble=0.0):
    """Air going in, a rough voice hanging on to it, and things being sucked along."""
    amp = curve(d, (0, 0), (d * .12, .35), (d * .6, .75), (d * .90, 1), (d * .955, .5), (d, 0))
    f = glide(d, (0, f0), (d * .35, f0 * 1.12), (d * .8, f1), (d, f1 * 1.1)) * (1 + tremble * np.sin(2 * np.pi * 7.5 * T(d)))
    path = [(0, INHALE[0]), (d * .35, INHALE[0]), (d * .8, INHALE[1]), (d, INHALE[1])]
    v = voice(f, path, r, 1, amp, .345, 3400, .35, .029, .35, .74, .16, 37, wide=.65)
    h = formants(noise(N(d), r, -1.6, 120, 14000), *mouth(d, path, 1.1, .65)) * amp
    rush = svf(noise(N(d), r, -2, 60, 14000), curve(d, (0, 260), (d * .9, top), (d, top), shape='exp'), 1.1, 'bp') * amp ** 1.5
    return a * (.5 * rms1(v) + rms1(h) + .12 * rms1(rush))


@sound('sneeze_up', 'huge', 3)
def sneeze_up(r, i):
    """ha ... haaa ... HAAAAAAAAA ... (and then the whole island holds its breath)"""
    if i == 1:
        y = Tape(1.2)
        y.add(gasp(1.05, r, 96, 128, 1500, .8))
        y.add(rustle(.8, swell(.8, .7), r, 1500, 6500, 700, dry=.4) * swell(.8, .8, 1.5, .5), .2, .05)
    elif i == 2:
        y = Tape(1.7)
        y.add(gasp(1.5, r, 104, 165, 2300, .9, .01))
        y.add(rustle(1.3, swell(1.3, .8), r, 1400, 7000, 1100, dry=.4) * swell(1.3, .85, 1.6, .5), .15, .09)
        y.add(quake(1.4, r, swell(1.4, .85, 2, .5)), .1, .16)
    else:
        d = 2.7
        y = Tape(d + .1)
        y.add(gasp(d, r, 112, 232, 4200, 1, .025))
        y.add(rustle(2.4, swell(2.4, .85), r, 1300, 7500, 2000, dry=.4) * swell(2.4, .9, 1.7, .4), .2, .14)
        y.add(quake(2.6, r, swell(2.6, .9, 2, .4)), .05, .34)
        for k in range(14):                                                                  # twigs, leaves, a bucket: all fly in
            t0 = 2.45 * (1 - (1 - (k + 1) / 15) ** 1.6)
            y.add(strike(str(r.choice(['log', 'stone', 'can', 'box'])), r.uniform(300, 1500), .1, r, .001, .4), t0,
                  .05 + .10 * t0 / 2.5)
        for k, m in enumerate((74, 76, 78, 81, 86, 88, 90, 93)):                             # the colours follow, D E F# A
            y.add(glock(m, .6, .5), .5 + 1.95 * (1 - (1 - k / 8) ** 1.5), .05 + .011 * k)
    return space(warm(y.x, 1.3), 'valley', (-19, -18, -21)[i - 1])


MOUTH = ((550, 1622, 2846, 3233), (250, 1411, 2846, 3233))                                  # "T-ju", found by search


def tju(r, m, hz, size):
    """One sneeze as people do it: teeth first, and then everything the chest has. m: seconds of voice."""
    t = T(m)
    teeth = svf(noise(N(m), r, -.96, 200, 16000), size ** .5 * curve(m, (0, 4514), (.10, 3837), (m, 1805), shape='exp'), 1.16, 'bp')
    y = Tape(m + .1).add(rms1(teeth * np.clip(t / .004, 0, 1) * np.exp(-t / .086)), 0, 2.0).add(click(r, 2500, .008), 0, .9)
    f = glide(m, (0, 1.75 * hz), (.09, 2.60 * hz), (m * .5, 1.23 * hz), (m, .86 * hz))
    a = curve(m, (0, 0), (.054, 1), (.21, .75), (m * .75, .15), (m, 0))
    path = [(0, MOUTH[0]), (.12, MOUTH[0]), (.26, MOUTH[1]), (m, MOUTH[1])]
    y.add(rms1(voice(f, path, r, size, a, .2, 4316, .078, .08, .24, .4, wide=1.34, extra=.13)), .071, 1.57)
    return y.x


SNEEZERS = ((.80, 210, .95, .90), (1.5, 120, .80, .45), (2.6, 72, .62, .34))                # seconds, pitch, size, level


@sound('sneeze_blast', 'huge', kbps=128, offset=1)
def sneeze_blast(r):
    """TJUUUUUUUUUU! Six seconds that paint a whole island."""
    d = 6.3
    n = N(d)
    y = Tape(d)
    # the shock, a breath after the "T"
    y.add(click(r, 2100, .012), 0, .6)
    y.add(boom(2.6, r, 38, 1.7, 2.2, .8), .12, 1.15)
    y.add(vsco('Percussion/BDrumNewhit_v7_rr1_Sum.wav', -5, 2.2), .11, .6)
    y.add(rms1(svf(noise(N(.5), r, -1), curve(.5, (0, 9000), (.12, 2600), (.5, 700), shape='exp'), .6, 'lp') * hit(.5, .002, .4)), .10, .34)
    # the voice: T-JUUUUUHhhh, one giant made of three people of different sizes
    for m, hz_, size, a in SNEEZERS:
        y.add(tju(r, m, hz_, size), 0, a)
    m = 2.7
    amp = curve(m, (0, 0), (.02, 1), (.55, .9), (1.3, .55), (m, 0))
    y.add(breathe(m, [(0, 'i'), (.12, 'y'), (.35, 'u'), (1.4, 'o'), (m, 'u')], r, .95, amp ** .8, -1.2), .010, .30)
    # the wind, rolling out over fields and water
    way = curve(d, (0, 700), (.20, 3400), (1.2, 1500), (3.0, 650), (d, 330), shape='exp')
    e = curve(d, (0, 0), (.04, .30), (.30, .45), (.75, 1), (2.2, .45), (4.0, .13), (d, 0))        # the storm lets the sneeze go first
    gust = np.clip(1 + .45 * wander(n, 5, r), .2, 2)
    y.add(rms1(whoosh(d, way, r, .8, e * gust, -2.4, .3)), 0, .62)
    y.add(rms1(bp(noise(n, r, -3), 70, 420) * e * gust), 0, .42)
    # spray: this is, after all, a nose
    wet = curve(d, (0, 0), (.02, 1), (.7, .8), (1.8, .25), (3.4, .04), (d, 0))
    y.add(rms1(spray(d, r, wet, 1500, 11000)), 0, .13)
    y.add(rms1(bubbles(d, 1500 * wet + .1, r, 260, 5200, rise=.35, big=.6, heavy=.9)), 0, .26)
    # everything that was not nailed down
    y.add(rms1(rustle(3.8, curve(3.8, (0, 0), (.25, 1), (1.4, .6), (3.8, 0)), r, 1300, 8500, 2600, dry=.4)), .12, .16)
    for k in range(30):
        t0 = .25 + 3.6 * r.random() ** 1.5
        kind = str(r.choice(['log', 'stone', 'can', 'box', 'plank', 'glass']))
        y.add(strike(kind, r.uniform(260, 1700), .25, r, .0009, .5), t0, r.uniform(.05, .26) * (1 - t0 / 5.5))
    y.add(quake(3.4, r, curve(3.4, (0, 1), (1.2, .7), (3.4, 0))), .05, .30)
    # the hill answers from the other side of the bay
    dry = y.x[:N(1.1)] * curve(1.1, (0, 1), (.6, 1), (1.1, 0))
    for t0, a, cut in ((.95, .22, 1300), (1.72, .13, 900), (2.6, .07, 650)):
        y.add(lp(dry, cut), t0, a)
    # and then colour begins to rain: the pentatonic scale from the sky
    y.add(pad(r, 4.6), 1.5, .20)
    for k in range(46):
        t0 = 1.45 + 4.0 * r.random() ** .85
        u = (t0 - 1.4) / 4.2
        note = int(r.choice([74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]))
        tone = glock(note, 1.0, .8) if r.random() < .6 else harp(min(note, 95), 1.1, .8)
        y.add(tone, t0, r.uniform(.06, .19) * np.sin(np.pi * min(1, .15 + .85 * u)) ** .7)
    for k, m_ in enumerate((74, 76, 78, 81)):                                               # D, E, F#, A: it is done
        y.add(glock(m_ + 12, 1.5, 1.2), 3.55 + .24 * k, .17).add(harp(m_, 1.6, 1.2), 3.55 + .24 * k, .17)
    for k in range(9):
        y.add(drip(r, r.uniform(600, 2200), .5), 2.6 + .36 * k + r.uniform(0, .2), .16)
    return space(warm(norm(y.x), 1.8), 'valley', -15)


def pad(r, d):
    y = Tape(d)
    for m, a in ((50, .5), (57, .6), (62, .8), (66, .8), (69, .8), (74, .7), (78, .6)):
        y.add(play('strings' if m > 54 else 'cello', m, d, 1.6, 2.4, .1), 0, a * .35)
    return y.x


@sound('giant_step', 'huge')
def giant_step(r):
    """The cups in Mormor's kitchen notice it."""
    d = 1.7
    y = Tape(d)
    y.add(boom(1.4, r, 44, .9, 1.7, .6), 0, 1.2)
    y.add(vsco('Percussion/BDrumNewhit_v5_rr2_Sum.wav', -4, 1.4), .002, .5)
    e = curve(.6, (0, 0), (.02, 1), (.16, .5), (.6, 0))
    y.add(crunch(.6, r, 2400, 260, 2600, shape=e) * e, .004, .24)
    y.add(rms1(lp(noise(N(.7), r, -3, 60, 2000), 500)) * hit(.7, .008, .5), 0, .30)
    for k in range(7):
        y.add(strike('stone', r.uniform(300, 900), .15, r, .001, .3), .10 + .11 * k * r.uniform(.7, 1.2), .20 * .8 ** k)
    y.add(rustle(.8, swell(.8, .25), r, 1200, 6500, 900, dry=.4) * swell(.8, .25), .12, .045)
    return space(warm(y.x, 1.5), 'valley', -17)
