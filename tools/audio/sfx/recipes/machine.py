"""Storsugeren: the biggest vacuum cleaner in the world, built by someone who never once laughed.

Regular where nature is irregular. It hums on A and F and breaks in D major.
"""
from kit import *

METAL = 'VSCO 1 Percussion/varMetal/various/'
WOOD = 'VSCO 1 Percussion/varWood/'
JUNK = 'Miscellania Raw/Misc 1/'


def steam(d, r, f=3800.0, attack=.01):
    x = svf(noise(N(d), r, -.5, 400, 13000), curve(d, (0, f * 1.4), (d, f * .7), shape='exp'), .8, 'bp')
    return rms1(x) * curve(d, (0, 0), (attack, 1), (d * .5, .5), (d, 0))


@sound('factory_loop', 'foley', loop=True, offset=-1)
def factory_loop(r):
    """Krrrr - DUNK - tsss - klonk - tsss. Everything in rows, 100 beats a minute, all day."""
    d = 9.6
    n = N(d)
    t = T(d)
    y = Tape(d, loop=True)
    chain = vsco(JUNK + 'chaingrindLoop.wav', -5)                                            # the conveyor belt
    piece = min(len(chain) / SR, 3.2)
    for k in range(4):
        x = lp(hp(chain[:N(piece)], 160), 3400)
        y.add(fade(rms1(x), .8, .8), k * d / 4, .16)
    step = .6
    for k in range(16):
        at = k * step + r.normal(0, .004)
        four = k % 4
        if four == 0:                                                                        # the press
            y.add(vsco(JUNK + 'metal_hit10.wav', -10 + .4 * (k % 3), 1.2, out=.5), at, .60)
            y.add(strike('box', 84, .5, r, .004, .8), at, .55).add(thump(66, .4, .7, .16), at, .55)
        if four == 1:
            y.add(steam(.55, r, 2900, .03), at, .13)
        if four == 2:
            y.add(vsco(JUNK + 'metal_hit3.wav', -7, .8, out=.3), at + .02, .26)
            y.add(strike('plate', 233, .5, r, .0016, .5), at + .02, .16)
        if four == 3:
            y.add(steam(.26, r, 3800), at, .08).add(steam(.20, r, 3400), at + .3, .06)
        for j in range(5):                                                                   # and a ratchet that does not care about the beat
            y.add(strike('can', 520 + 60 * (j % 2), .05, r, .0009, .3), at + (j + .3) * step / 5 + r.normal(0, .005), .055)
    hum = sum(a * np.sin(2 * np.pi * round(55 * h * d) / d * t + h) for h, a in ((1, 1), (2, .8), (3, .5), (4, .35), (6, .2), (8, .1)))
    belt = circ(lambda x: bp(x, 160, 1400), noise(n, r, -2.5)) * (1 + .35 * np.sin(2 * np.pi * 16 / d * t))
    y.add(rms1(hum), 0, .10).add(rms1(belt), 0, .16)
    return space(y.x, 'hall', -13, loop=True)


@sound('machine_loop', 'huge', loop=True, offset=-4)
def machine_loop(r):
    """Something enormous is running, and it needs oil."""
    d = 6.4
    n = N(d)
    t = T(d)
    turn = 2 * np.pi * np.round(1.25 * d) / d * t                                            # the crankshaft
    f = 55 * (1 + .012 * np.sin(turn))
    f *= round(f.sum() / SR) / (f.sum() / SR)
    p = 2 * np.pi * np.cumsum(f) / SR
    growl = sum(np.sin(k * p + 1.7 * k * k) / k ** .8 for k in range(1, 18))
    fan = sum(a * np.sin(2 * np.pi * np.round(220 * m * d) / d * t + m) for m, a in ((1, 1), (1.26, .6), (2, .4), (3, .2)))
    air = noise(n, r, -2, 90, 7000)
    breath = circ(lambda x: svf(x, np.tile(520 * np.exp(.35 * np.sin(turn)), 2), 1.6, 'bp'), air)
    y = Tape(d, loop=True)
    body_ = circ(lambda x: body(x, [(110, 60, 1), (240, 130, .8), (560, 260, .5), (1300, 600, .22)], .2), growl)
    y.add(rms1(body_) * (1 + .25 * np.sin(turn)), 0, .55).add(rms1(fan), 0, .07).add(rms1(breath) * (1 + .5 * np.sin(turn)), 0, .34)
    beats = int(round(1.25 * d))
    for k in range(beats):
        at = k * d / beats
        y.add(thump(70, .4, .8, .2), at, .75)
        y.add(strike('can', 260, .35, r, .0012, .5, .9), at + .02, .16)
        y.add(strike('box', 150, .2, r, .002, .5), at + d / beats * .5, .22)
        if k % 2:                                                                            # the squeak they never fixed
            m = .22
            s = resonate(slips(m, curve(m, (0, 380), (m / 2, 520), (m, 400)), r, .05, .15), [900, 1750, 2900], 6, [1, .6, .3])
            y.add(rms1(s) * swell(m), at + .20, .035)
    return space(y.x, 'hall', -17, loop=True)


@sound('machine_horn', 'huge')
def machine_horn(r):
    """BWAAAAAAAMP. A ship, a school bell and a bad mood in one."""
    y = Tape(2.6)
    d = 1.75
    sag = curve(d, (0, .94), (.07, 1), (1.35, 1), (d, .80))
    for name, m, a in (('tuba', 33, 1), ('tuba', 41, .8), ('trombone', 45, 1), ('trombone', 53, .9), ('trombone', 57, .55),
                       ('trombone', 46, .35)):
        x = repitch(play(name, m, 2.2, .01, .1, .02), sag)[:N(d)]
        e = curve(d, (0, 0), (.04, 1), (1.4, .9), (d, 0))[:len(x)]
        y.add(rms1(x) * e, 0, a * .4)
    t = T(d)
    reed = sum(np.sin(2 * np.pi * np.cumsum(110 * q * sag) / SR * k + k) / k ** .7 for k in range(1, 24) for q in (1, 1.5874))
    y.add(rms1(lp(reed, 2400)) * curve(d, (0, 0), (.02, 1), (1.4, .9), (d, 0)) * (1 - .25 * np.sin(2 * np.pi * 29 * t) ** 2), 0, .40)
    y.add(steam(.7, r, 2600), 1.62, .20)
    x = warm(norm(y.x), 2.6)
    return space(shelf(x, 4500, -5), 'valley', -14)


@sound('vacuum_loop', 'foley', loop=True)
def vacuum_loop(r):
    d = 4.0
    n = N(d)
    t = T(d)
    w = wander(n, .9, r, True)
    f = 236 * np.exp(.010 * w)
    f *= round(f.sum() / SR) / (f.sum() / SR)
    p = 2 * np.pi * np.cumsum(f) / SR
    motor_ = sum(np.sin(k * p + k * k) / k for k in range(1, 14)) * (1 + .15 * np.sin(p / 2))
    air = noise(n, r, -1.8, 100, 10000)
    tube = circ(lambda x: body(x, [(290, 130, 1), (760, 260, .9), (1550, 500, .6), (3300, 1500, .30)], .25), air)
    whirl = circ(lambda x: svf(x, np.tile(1150 * np.exp(.18 * w + .1 * wander(n, 5, r, True)), 2), 3.5, 'bp'), air)
    dust_ = dust(d, 24, r, 900, 3800, (1, 4), .9, True)                                      # crumbs up the pipe
    return rms1(tube) + .45 * rms1(motor_) + .40 * rms1(whirl) + .12 * rms1(dust_)


@sound('vacuum_choke', 'foley', offset=6)
def vacuum_choke(r):
    """Wrooom - wrr - wrr - mmmMMMMPH - FLOP. ... burp."""
    d = 2.5
    n = N(d)
    f = curve(d, (0, 230), (.35, 236), (.45, 150), (.58, 215), (.70, 128), (.86, 200), (1.0, 150), (1.75, 520), (1.80, 520), (d, 60), shape='exp')
    p = 2 * np.pi * np.cumsum(f * (1 + .012 * wander(n, 40, r))) / SR
    whine = sum(np.sin(k * p + k * k) / k for k in range(1, 14))
    a = curve(d, (0, 0), (.03, .8), (.36, .8), (.45, .45), (.58, .8), (.70, .4), (.86, .8), (1.0, .6), (1.74, 1), (1.79, 0), (d, 0))
    air = svf(noise(n, r, -1.5, 100, 10000), f * curve(d, (0, 3.5), (1.0, 2.6), (1.7, 1.4), (d, 2)), 2.2, 'bp')
    open_ = curve(d, (0, 1), (.36, 1), (.46, .3), (.58, 1), (.7, .25), (.86, .8), (1.05, .25), (1.74, .1), (d, 0))
    x = rms1(body(whine, [(320, 150, 1), (820, 300, .8), (1700, 600, .5)], .3)) * a + .9 * rms1(air) * a * open_
    flap = resonate(slips(d, curve(d, (0, 18), (.9, 22), (1.7, 58), (d, 20)), r, .15, .3), [260, 640, 1400], 3, [1, .7, .4])
    x += .55 * rms1(flap) * curve(d, (0, 0), (.36, 0), (.45, 1), (.58, .2), (.7, 1), (.86, .3), (1.1, 1), (1.74, .9), (1.8, 0), (d, 0))
    y = Tape(d + .5)
    y.add(x, 0, .5)
    y.add(bloop(900, 210, .09, .8, .002, .02, .3), 1.785, 1.2).add(thump(95, .3, 1.0, .14), 1.80, 1.2)                # FLOP
    y.add(norm(puff(.4, r, (3800, 300), .003)), 1.79, .7)
    b = .42
    y.add(rms1(prut(glide(b, (0, 78), (.15, 92), (b, 58)), curve(b, (0, 0), (.03, 1), (.3, .7), (b, 0)), r, .3, wet=.4)), 2.18, .42)
    return space(y.x, 'near', -15)


@sound('machine_break', 'huge', kbps=128)
def machine_break(r):
    """Two bolts. Then all the bolts. Springs, a cuckoo, a hubcap that takes its time."""
    y = Tape(6.3)
    bolt = lambda f, a, at: y.add(strike('can', f, .25, r, .0003, .7), at, a)
    bolt(1900, .45, 0)                                                                       # tink.
    bolt(2300, .40, .34)                                                                     # tink?
    whine = 1.0                                                                              # uh-oh
    f = curve(whine, (0, 180), (whine, 1150), shape='exp') * (1 + .03 * np.sin(2 * np.pi * 13 * T(whine)))
    p = 2 * np.pi * np.cumsum(f) / SR
    y.add(sum(np.sin(k * p) / k for k in range(1, 9)) * swell(whine, .88, 1.6, .6), .30, .22)
    y.add(steam(1.0, r, 4600, .6), .35, .14)
    for k in range(9):
        y.add(strike('can', r.uniform(300, 700), .12, r, .0008, .4), .55 + .085 * k, .10 + .035 * k)
    at = 1.32                                                                                # POFF
    y.add(boom(1.4, r, 52, .8, 2.0, .7), at, 1.25)
    y.add(vsco(JUNK + 'metal_hit7.wav', -3, 1.6, out=.6), at, .55)
    y.add(vsco('Percussion/BrakeDrum1_Hammer_v3_Sum.wav', -7, 1.2, out=.5), at + .01, .45)
    y.add(norm(puff(.9, r, (6500, 350), .003)), at, .75)
    for name, semi, t0, a in (('flexatone2', -5, .16, .50), ('flexatone_fast', 0, .62, .38), ('flexatone_slap1', -8, 1.05, .40)):
        y.add(vsco(METAL + name + '.wav', semi, 1.2, out=.4), at + t0, a)                      # springs
    y.add(vsco(WOOD + 'vibraslap2.wav', -4, 1.2, out=.4), at + .33, .32)
    for k in range(26):                                                                      # it rains screws
        t0 = at + .18 + 2.0 * r.random() ** 1.3
        fq = r.uniform(900, 4200)
        a = r.uniform(.07, .30) * (1 - (t0 - at) / 2.8)
        for j in range(3):
            bolt(fq * (1 + .01 * j), a * .5 ** j, t0 + .11 * j * (1 - .15 * j))
    for k, (kind, fq) in enumerate((('box', 170), ('can', 330), ('log', 240), ('can', 470), ('box', 260), ('plank', 420))):
        y.add(strike(kind, fq, .4, r, .0015, .6), at + .25 + .19 * k + r.uniform(0, .05), .42 * .9 ** k)
    for k in range(3):                                                                       # one spring keeps going
        d = .42
        t = T(d)
        g = (260 + 90 * k) * (1 + .4 * np.exp(-t / .12) * np.sin(2 * np.pi * (17 + 14 * t) * t))
        q = 2 * np.pi * np.cumsum(g) / SR
        y.add((np.sin(q) + .5 * np.sin(2.02 * q) + .25 * np.sin(3.05 * q)) * hit(d, .003, .4), at + 1.05 + .36 * k, .36 * .75 ** k)
    t0, gap, k = at + 1.75, .30, 0                                                           # wowowowowow: the hubcap
    while gap > .021:
        a = .34 * (gap / .30) ** .35
        y.add(strike('plate', 340 * (1 + .10 * (1 - gap / .3)), .30, r, .0009, .35, .9), t0, a)
        y.add(strike('can', 720, .12, r, .0006, .4), t0, .30 * a)
        t0 += gap
        gap *= .885
        k += 1
    y.add(strike('plate', 300, .25, r, .001, .2), t0 + .03, .30)                               # klap.
    y.add(glock(86, 1.2, 1.0), t0 + .42, .30).add(glock(93, 1.2, 1.0), t0 + .42, .18)          # ding.
    return space(warm(norm(y.x), 1.4), 'hall', -19)
