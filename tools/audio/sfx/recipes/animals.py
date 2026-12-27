"""Animals on the hill, in the bog and by the sea. The birds are real Danish species.

    bird_a  solsort (blackbird)       - it has learned the call of colour, D E F# A, as blackbirds do
    bird_b  musvit (great tit)        - ti-tju, ti-tju, ti-tju
    bird_c  bogfinke (chaffinch)      - runs down the stairs and stumbles on the last step
    bird_d  sanglaerke (skylark)      - never stops for breath
    bird_e  roedhals (robin)          - thin silver, then a cascade
    bird_f  nattergal (thrush nightingale) - tjuk tjuk tjuk tjuk, and a rattle
    chirp_1..4  gråspurve (house sparrows) - what they say to each other on a fence
    pip_1..2    sandloeber (sanderling)    - small, wet and in a hurry
"""
from kit import *


# ---------------------------------------------------------------- farm

@sound('sheep', 'voice', 3)
def sheep(r, i):
    d, f, scale, rate = ((1.05, 172, 1.02, 8.2), (.85, 205, 1.08, 9.0), (.80, 395, 1.42, 10.5))[i - 1]
    t = T(d)
    shake = np.sin(2 * np.pi * np.cumsum(rate * (1 + .10 * wander(len(t), 5, r))) / SR)
    on = curve(d, (0, 0), (.16, .3), (.30, 1), (d, 1))
    f0 = glide(d, (0, f * .86), (.12, f), (d * .55, f * 1.05), (d, f * .84)) * (1 + .055 * on * shake)
    e = curve(d, (0, 0), (.05, .5), (.16, 1), (d * .7, .8), (d, 0)) * (1 - .38 * on * (.5 - .5 * shake))
    x = voice(f0, [(0, 'm'), (.08, 'm'), (.18, 'æ'), (d * .7, 'æ'), (d, 'ə')], r, scale, e, .42, 3400, .10, .02, .10,
              .08, extra=.05)
    x = bell(x, 1050 * scale, 4, 1.2)                                                       # through the nose
    return space(x, 'outdoor', -14)


def cluck(r, d, f, a=1.0, vowel='å'):
    x = voice(glide(d, (0, f * .82), (d * .3, f * 1.1), (d, f * .70)), [(0, 'ə'), (d * .25, vowel), (d, 'o')], r, 1.55,
              curve(d, (0, 0), (.006, .9), (d * .35, 1), (d, 0)), .45, 3600, .16, .025, .10, .15, .25, 60, extra=.06)
    return mix((rms1(x), a), (click(r, 1300, .003), .5 * a))


@sound('hen', 'voice', 3)
def hen(r, i):
    y = Tape(.3)
    if i == 1:      # "gok ... gok-gok"
        for at, f, a in ((0, 400, .9), (.30, 420, .8), (.44, 380, .7)):
            y.add(cluck(r, .085, f, a), at)
    elif i == 2:    # contentment, a long question: "gååååk?"
        d = .55
        x = voice(glide(d, (0, 330), (.2, 350), (.42, 460), (d, 520)), [(0, 'o'), (.25, 'å'), (d, 'a')], r, 1.5,
                  curve(d, (0, 0), (.05, .6), (.35, 1), (d, 0)), .5, 3000, .14, .02, .10, .1, .45, 24)
        y.add(rms1(x)).add(cluck(r, .07, 410, .6), .66)
    else:           # an egg! "bok-bok-bok-b'GAAAK"
        for at, f, a in ((0, 420, .6), (.17, 430, .65), (.33, 440, .7), (.47, 470, .6)):
            y.add(cluck(r, .075, f, a), at)
        d = .42
        x = voice(glide(d, (0, 480), (.05, 860), (.18, 900), (.32, 780), (d, 520)),
                  [(0, 'ə'), (.05, 'æ'), (.25, 'a'), (d, 'å')], r, 1.6, curve(d, (0, 0), (.02, 1), (.25, .85), (d, 0)),
                  .4, 5000, .14, .02, .1, .12, .2, 45, extra=.08)
        y.add(rms1(x), .55, 1.1)
    return space(y.x, 'outdoor', -14)


@sound('duck', 'voice', 3)
def duck(r, i):
    """Rap. RAP rap rap rap."""
    quacks = ([(0, .17, 262, 1)],
              [(0, .19, 285, 1), (.25, .15, 262, .85), (.46, .13, 240, .65), (.65, .11, 222, .45)],
              [(0, .12, 245, .8), (.18, .17, 275, 1)])[i - 1]
    y = Tape(.3)
    for at, d, f, a in quacks:
        x = voice(glide(d, (0, f * .9), (d * .25, f * 1.08), (d, f * .86)), [(0, 'ə'), (d * .2, 'a'), (d * .7, 'æ'), (d, 'e')], r,
                  1.28, curve(d, (0, 0), (.010, .9), (d * .6, 1), (d, 0)), .28, 7000, .10, .02, .10, .10, extra=.18)
        x = bell(bell(x, 1250, 6, 1.6), 2500, 5, 2)                                         # a beak is a nose
        y.add(rms1(x), at, a)
    return space(shelf(y.x, 6500, -6), 'outdoor', -14)


# ---------------------------------------------------------------- wild

@sound('frog', 'voice', 3)
def frog(r, i):
    y = Tape(.3)

    def croak(d, f, a, vowels, scale=1.0, rough=.4):
        x = voice(glide(d, (0, f * .8), (d * .3, f * 1.06), (d, f * .9)), vowels, r, scale,
                  curve(d, (0, 0), (.015, .7), (d * .6, 1), (d, 0)), .22, 4200, .06, .03, .16, rough, extra=.05)
        return rms1(bell(x, 700 * scale, 5, 1.5)) * a

    if i == 1:      # "kvæææk"
        y.add(croak(.34, 92, 1, [(0, 'o'), (.08, 'æ'), (.34, 'a')], 1.0, .3))
    elif i == 2:    # "bræk-kek-kek-keks"
        for k, at in enumerate((0, .17, .31, .44)):
            y.add(croak(.105 if k else .14, 118 + 5 * k, .75 + .08 * k, [(0, 'ə'), (.03, 'e'), (.1, 'æ')], 1.18, .15), at)
    else:           # a deep one on the bottom: "uooork"
        y.add(croak(.50, 66, 1, [(0, 'u'), (.18, 'o'), (.38, 'å'), (.5, 'o')], .82, .35))
    y.add(drip(r, 620, .5), .02, .10)
    return space(y.x, 'outdoor', -13)


@sound('gull', 'voice', 3)
def gull(r, i):
    calls = ([(0, .42, 1)], [(0, .30, 1.04), (.36, .28, 1.0), (.69, .24, .95)], [(0, .16, .88), (.20, .55, 1.06)])[i - 1]
    y = Tape(.4)
    for at, d, k in calls:                                                                  # "kiiiau"
        f = glide(d, (0, 720 * k), (d * .22, 1230 * k), (d * .45, 1120 * k), (d, 690 * k))
        x = voice(f, [(0, 'e'), (d * .25, 'i'), (d * .55, 'a'), (d, 'å')], r, 1.65,
                  curve(d, (0, 0), (.02, .8), (d * .3, 1), (d * .7, .7), (d, 0)), .5, 5000, .07, .012, .06, .10, extra=.08)
        y.add(rms1(x), at, k ** 2)
    return space(shelf(y.x, 5000, -4), 'outdoor', -11)


@sound('owl', 'voice', offset=-3)
def owl(r):
    """Natugle: huuuu ... hu, hu-u-u-u-uuuu"""
    y = Tape(3.4)
    soft = (1, .10, .05, .015)
    d = .85
    y.add(whistle(d, [(0, 700), (.12, 800), (.6, 790), (1, 660)], r, curve(d, (0, 0), (.10, .8), (.4, 1), (d, 0)), soft, air=.05))
    y.add(whistle(.14, [(0, 690), (.5, 760), (1, 720)], r, None, soft, air=.05, edge=.35), 1.45, .55)
    d = 1.35
    t = T(d)
    tremble = 1 - .55 * curve(d, (0, 1), (.7, 1), (1.0, 0), (d, 0)) * (.5 + .5 * np.sin(2 * np.pi * 13.5 * t))
    y.add(whistle(d, [(0, 730), (.2, 780), (.55, 800), (1, 650)], r,
                  curve(d, (0, 0), (.06, .6), (.75, 1), (d, 0)) * tremble, soft, air=.05), 1.78)
    return space(y.x, 'forest', -9)


@sound('bee_loop', 'voice', loop=True, offset=-3)
def bee_loop(r):
    """A fat bumblebee, looking for something."""
    d = 6.0
    n = N(d)
    w = wander(n, 1.3, r, True) + .5 * wander(n, 5, r, True)
    f = 178 * np.exp(.075 * w)
    f *= round(f.sum() / SR) / (f.sum() / SR)
    p = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(k * p + .7 * k * k) / k ** .85 for k in range(1, 26))
    y = y * (1 + .22 * np.sin(p * .5)) + .25 * noise(n, r, -1, 200, 6000) * (1 + np.sin(p))
    y = circ(lambda x: body(x, [(340, 160, 1), (880, 380, .9), (2100, 900, .45), (3900, 1600, .16)], .12), y)
    near = np.exp(.42 * wander(n, .7, r, True))
    return y * near


@sound('cricket_loop', 'voice', loop=True, offset=-6)
def cricket_loop(r):
    """A field cricket: three or four strokes of the wing, a breath, and again."""
    d, chirps = 6.0, 15
    y = Tape(d, loop=True)
    f0 = 4450.0
    for k in range(chirps):
        at = d * (k + r.uniform(-.07, .07)) / chirps
        strokes = int(r.choice((3, 4, 4)))
        for j in range(strokes):
            m = .017 + .002 * j
            f = f0 * (1 + r.normal(0, .003)) * curve(m, (0, 1.015), (m, .985), shape='lin')
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * swell(m, .55, 1.0, .8)
            y.add(x, at + .034 * j, (.55, .8, 1, .95)[j] * np.exp(r.normal(0, .08)))
    grass = noise(N(d), r, -1, 2500, 9000)
    return space(y.x + .008 * grass, 'outdoor', -9, loop=True)


# ---------------------------------------------------------------- songbirds

def sing(y, r, notes, gain=1.0, partials=(1, .05, .015), air=.015):
    """notes: [(start, duration, [(0..1, kHz), ...], level, (trill Hz, depth))]"""
    for note in notes:
        at, d, pts, a = note[:4]
        vib = note[4] if len(note) > 4 else (0, 0)
        jit = np.exp(r.normal(0, .008))
        x = whistle(d, [(u, 1000 * f * jit) for u, f in pts], r, None, partials, vib, air, .22)
        y.add(x, at, a * gain)
    return y


def cell(at, reps, period, make, grow=0.0, slow=0.0):
    """Repeat a syllable. make(k) returns notes with times relative to the syllable."""
    out = []
    for k in range(reps):
        for n in make(k):
            out.append((at + n[0], n[1], n[2], n[3] * (1 + grow * k), *n[4:]))
        at += period * (1 + slow * k)
    return out, at


@sound('bird_a', 'voice', offset=-1)
def bird_a(r):
    """Solsort. Slow, deep, flute-like, with a squeaky afterthought."""
    y = Tape(4.2)
    k = lambda n: hz(n) / 1000
    flute = (1, .10, .035, .01)
    sing(y, r, [(0, .20, [(0, k('D6') * .93), (.3, k('D6')), (1, k('D6') * 1.01)], .7),
                (.23, .15, [(0, k('E6') * 1.03), (1, k('E6'))], .8),
                (.41, .17, [(0, k('F#6') * .96), (.4, k('F#6')), (1, k('F#6') * 1.02)], .9),
                (.62, .42, [(0, k('A6') * .90), (.2, k('A6')), (.7, k('A6') * 1.01), (1, k('A6') * .86)], 1, (21, .012))], 1, flute)
    sing(y, r, [(1.10, .05, [(0, 5.2), (1, 6.6)], .20), (1.17, .06, [(0, 6.4), (.5, 4.8), (1, 5.9)], .18),
                (1.25, .09, [(0, 5.0), (1, 7.0)], .15)])
    sing(y, r, [(1.95, .13, [(0, 2.35), (1, 1.95)], .8), (2.10, .30, [(0, 1.72), (.35, 2.20), (1, 2.05)], 1),
                (2.45, .10, [(0, 2.62), (1, 2.30)], .8), (2.58, .13, [(0, 1.62), (1, 1.90)], .85),
                (2.74, .34, [(0, 2.45), (.3, 2.66), (.7, 2.30), (1, 1.75)], 1, (26, .02))], 1, flute)
    sing(y, r, [(3.12, .05, [(0, 6.0), (1, 4.6)], .2), (3.18, .05, [(0, 4.9), (1, 6.8)], .2),
                (3.25, .12, [(0, 5.6), (.5, 6.9), (1, 5.2)], .16, (48, .04))])
    return space(y.x, 'forest', -9)


@sound('bird_b', 'voice', offset=-3)
def bird_b(r):
    """Musvit. A small bicycle pump: ti-tju ti-tju ti-tju."""
    y = Tape(3.2)
    both = lambda j: [(0, .095, [(0, 4.75), (.5, 4.95), (1, 4.80)], .75), (.125, .17, [(0, 3.75), (.25, 3.50), (1, 3.42)], 1)]
    a, at = cell(0, 5, .355, both, .04)
    b, _ = cell(at + .32, 3, .355, both)
    sing(y, r, a + b, 1, (1, .03, .01))
    return space(y.x, 'forest', -10)


@sound('bird_c', 'voice', offset=-2)
def bird_c(r):
    """Bogfinke. Runs down the stairs faster and faster, and ends with a somersault."""
    y = Tape(2.9)
    a, at = cell(0, 5, .165, lambda k: [(0, .10, [(0, 5.1 - .1 * k), (.4, 3.9 - .08 * k), (1, 4.6 - .1 * k)], .55)], .08, -.02)
    b, at = cell(at + .01, 6, .125, lambda k: [(0, .085, [(0, 4.4 - .1 * k), (.6, 2.9 - .05 * k), (1, 3.1 - .05 * k)], .8)], .05, -.02)
    c, at = cell(at + .01, 6, .088, lambda k: [(0, .066, [(0, 3.5 - .07 * k), (1, 2.35 - .04 * k)], 1)], .02, -.015)
    end = [(at + .02, .07, [(0, 3.0), (1, 4.3)], .9), (at + .10, .10, [(0, 5.0), (1, 2.9)], 1),
           (at + .22, .24, [(0, 2.6), (.25, 4.4), (.6, 3.3), (1, 2.5)], 1, (30, .03))]
    sing(y, r, a + b + c + end, 1, (1, .06, .02))
    return space(y.x, 'forest', -10)


@sound('bird_d', 'voice', offset=-3)
def bird_d(r):
    """Sanglaerke. A dot in the sky that never stops for breath."""
    y = Tape(5.4)
    at, notes = 0.0, []
    while at < 4.7:
        reps = int(r.integers(2, 8))
        d = r.uniform(.045, .10)
        lo, hi = r.uniform(2.3, 3.6), r.uniform(3.8, 5.4)
        kind = r.integers(4)
        shape = ([(0, lo), (1, hi)], [(0, hi), (1, lo)], [(0, lo), (.5, hi), (1, lo)], [(0, hi), (.5, lo), (1, hi * .92)])[kind]
        two = r.random() < .4
        m = r.uniform(2.4, 4.2)
        def one(k, shape=shape, d=d, two=two, m=m):
            s = [(0, d, [(u, f * (1 + .015 * k)) for u, f in shape], 1)]
            return s + [(d * 1.05, d * .6, [(0, m), (1, m * 1.12)], .7)] if two else s
        c, at = cell(at, reps, d * (1.9 if two else 1.22), one)
        notes += c
        at += r.uniform(0, .02)
    breath = lambda t: .75 + .25 * np.sin(2 * np.pi * .7 * t)
    end = max(n[0] for n in notes)
    notes = [(n[0], n[1], n[2], n[3] * breath(n[0]) * min(1, (end + .4 - n[0]) / .8), *n[4:]) for n in notes]
    sing(y, r, notes, 1, (1, .04, .01), .02)
    return space(push(y.x, .25, .25), 'outdoor', -8)


@sound('bird_e', 'voice', offset=-3)
def bird_e(r):
    """Roedhals. Thin silver threads, and then a little waterfall."""
    y = Tape(4.6)
    n = [(0, .22, [(0, 5.9), (.5, 6.2), (1, 6.0)], .45), (.25, .16, [(0, 6.6), (1, 6.3)], .35)]
    c, at = cell(.46, 7, .068, lambda k: [(0, .055, [(0, 4.6 - .22 * k), (.5, 5.2 - .25 * k), (1, 3.9 - .2 * k)], .8)])
    n += c + [(at + .02, .26, [(0, 2.9), (.3, 3.5), (.7, 2.7), (1, 2.5)], 1, (17, .02))]
    n += [(1.65, .12, [(0, 3.3), (1, 4.6)], .8), (1.80, .12, [(0, 3.2), (1, 4.4)], .75), (1.96, .30, [(0, 6.4), (.5, 5.7), (1, 6.0)], .35)]
    c, at = cell(2.34, 5, .085, lambda k: [(0, .035, [(0, 5.4 - .3 * k), (1, 4.0)], .8), (.040, .038, [(0, 3.0), (1, 3.6 - .1 * k)], .9)])
    n += c + [(at + .03, .20, [(0, 2.6), (.4, 3.3), (1, 3.1)], 1), (at + .26, .34, [(0, 4.2), (.2, 3.6), (1, 2.75)], .8, (22, .025))]
    sing(y, r, n, 1, (1, .04, .012))
    return space(y.x, 'forest', -8)


@sound('bird_f', 'voice', offset=-2)
def bird_f(r):
    """Nattergal. Loud as a full orchestra, and it knows."""
    y = Tape(5.2)
    rich = (1, .22, .10, .05)
    c, at = cell(0, 4, .30, lambda k: [(0, .10, [(0, 1.55), (.3, 1.9), (1, 1.75)], 1)], .10)               # djyyk djyyk
    sing(y, r, c, .8, rich)
    c, at = cell(at + .06, 7, .155, lambda k: [(0, .028, [(0, 4.6), (1, 3.0)], .5), (.030, .075, [(0, 2.9), (.25, 1.75), (1, 1.60)], 1)],
                 .04)                                                                                        # tjuk tjuk tjuk
    sing(y, r, c, .9, rich)
    c, at = cell(at + .14, 4, .20, lambda k: [(0, .15, [(0, 2.35), (.5, 2.55), (1, 2.45)], .9, (60, .03))], .05)
    sing(y, r, c, .8, rich)
    start = at + .05                                                                                          # the rattle
    for k in range(26):
        t0 = start + k * .031
        y.add(rms1(svf(noise(N(.016), r), 2600 + 700 * (k % 2), 5, 'bp') * hit(.016, .002, .014)), t0, .42 * min(1, (k + 3) / 10))
    sing(y, r, [(start + 26 * .031 + .03, .24, [(0, 3.4), (.2, 2.3), (.6, 2.1), (1, 2.6)], 1)], .9, rich)
    return space(y.x, 'forest', -8)


def tjip(at, f, a=1.0, d=.075, up=.35):
    """One tjip of a sparrow: up like a hook, and down again."""
    return [(at, d, [(0, f * .82), (up, f * 1.24), (max(.6, up + .15), f * 1.06), (1, f * .7)], a)]


@sound('chirp_1', 'voice', offset=-2)
def chirp_1(r):
    """Gråspurv. Tjip. (Pause.) Tjip, tjip!"""
    y = Tape(1.3)
    sing(y, r, tjip(0, 3.5, .8) + tjip(.34, 3.7) + tjip(.52, 3.9, .9), 1, (1, .24, .10, .04), .03)
    return space(y.x, 'forest', -11)


@sound('chirp_2', 'voice', offset=-2)
def chirp_2(r):
    """Two of them, and both are right."""
    y = Tape(1.7)
    a = tjip(0, 3.3) + tjip(.17, 3.5, .8) + tjip(.62, 3.3) + tjip(.78, 3.4, .9)
    b = tjip(.30, 4.3, .7, .06) + tjip(.42, 4.4, .75, .06) + tjip(.92, 4.3, .7, .06) + tjip(1.02, 4.6, .75, .06) + tjip(1.12, 4.2, .6, .06)
    sing(y, r, a + b, 1, (1, .24, .10, .04), .03)
    return space(y.x, 'forest', -11)


@sound('chirp_3', 'voice', offset=-2)
def chirp_3(r):
    """All at once: a whole fence that has just seen a crumb."""
    y = Tape(2.4)
    n = []
    for who, f in enumerate((3.2, 3.7, 4.2, 4.7)):
        at = .09 * who
        while at < 1.6:
            n += tjip(at, f * r.uniform(.95, 1.06), r.uniform(.45, 1) * (1 - .35 * at / 1.6), r.uniform(.05, .08), r.uniform(.25, .45))
            at += r.choice((.13, .17, .29, .41))
    sing(y, r, n, 1, (1, .22, .09, .03), .03)
    return space(y.x, 'forest', -10)


@sound('chirp_4', 'voice', offset=-2)
def chirp_4(r):
    """Tjirrrp - tjip?"""
    y = Tape(1.4)
    c, at = cell(0, 7, .042, lambda k: [(0, .034, [(0, 3.0 + .06 * k), (.5, 4.2), (1, 3.3)], .75)], .04)
    sing(y, r, c + tjip(at + .2, 3.9) + tjip(at + .38, 4.4, .9, .085, .7), 1, (1, .24, .10, .04), .03)
    return space(y.x, 'forest', -11)


@sound('pip_1', 'voice', offset=-3)
def pip_1(r):
    """Sandloeber. Plit, plit - here comes the wave!"""
    y = Tape(1.1)
    sing(y, r, [(0, .045, [(0, 3.1), (.5, 3.6), (1, 3.3)], .8), (.13, .045, [(0, 3.2), (.5, 3.7), (1, 3.3)], .9), (.40, .09, [(0, 3.0), (.6, 4.0), (1, 3.7)], 1)], 1, (1, .08, .03))
    return space(y.x, 'outdoor', -11)


@sound('pip_2', 'voice', offset=-3)
def pip_2(r):
    """- and there it went."""
    y = Tape(1.3)
    c, _ = cell(0, 5, .095, lambda k: [(0, .05, [(0, 3.7 - .09 * k), (.5, 4.0 - .09 * k), (1, 3.3 - .09 * k)], 1)], -.1, .1)
    sing(y, r, c, 1, (1, .08, .03))
    return space(y.x, 'outdoor', -11)


@sound('squirrel', 'voice', offset=-2)
def squirrel(r):
    """Tjuk-tjuk-tjuk! This is MY tree."""
    y = Tape(1.4)
    for k in range(7):
        at = .12 * k + .012 * k * k * .3
        x = voice(glide(.05, (0, 1500), (.015, 1850), (.05, 1000)), [(0, 'e'), (.05, 'æ')], r, 2.1, hit(.05, .002, .045), .45,
                  6500, .5, .05, .2, .3)
        y.add(rms1(x), at, .75 + .05 * k)
        y.add(click(r, 3300, .003), at, .8)
    d = .34                                                                                 # "kvææ!"
    x = voice(glide(d, (0, 1050), (.08, 1550), (d, 900)), [(0, 'e'), (.1, 'æ'), (d, 'a')], r, 2.0,
              curve(d, (0, 0), (.02, 1), (.2, .7), (d, 0)), .4, 5000, .3, .04, .2, .35, .5, 62)
    y.add(rms1(x), 1.0, .8)
    return space(shelf(y.x, 6500, -5), 'forest', -12)
