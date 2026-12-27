"""Doors, water, weather, toys: the things on the island one can touch."""
from kit import *

METAL = 'VSCO 1 Percussion/varMetal/various/'


def creak(r, d, f, voice_, amp, q=4.0, jitter=.03, bite=.35):
    """Dry wood on wood. f: how fast it sticks and slips (curve, Hz). Below 60 it knocks, above 150 it sings.

    voice_: what the planks answer with.
    """
    grip = np.clip(1 + .35 * wander(N(d), 9, r), .3, 2)
    s = slips(d, f * (1 + .05 * wander(N(d), 7, r)), r, jitter, .18) * grip
    s = lp(s, 5200, 1)
    y = resonate(s, voice_, q, [1, .8, .6, .4][:len(voice_)])
    return rms1(rms1(y) + bite * rms1(hp(s, 200))) * amp


def squeal(r, d, f, amp, tone=(1250, 2350, 3900), rough=.3, q=3.5, air=.05):
    """Rust on rust: here it sticks and slips so fast that it becomes a note. f: curve in Hz."""
    n = N(d)
    f = f * (1 + .012 * wander(n, 9, r) + .02 * rough * wander(n, 60, r))
    x = lp(2 * (np.cumsum(f) / SR % 1) - 1, 9000, 1) * np.clip(1 + 1.6 * rough * wander(n, 45, r), .05, 3)
    y = resonate(x, list(tone), q, [1, .8, .5]) + .25 * x + air * noise(n, r, -1, 800, 9000) * np.abs(x)
    return rms1(y) * amp


# ---------------------------------------------------------------- doors and floors

@sound('hatch_open', 'foley', offset=2)
def hatch_open(r):
    """An iron ring, a long complaint, and cool air from below."""
    y = Tape(2.0)
    y.add(strike('can', 840, .25, r, .0009, .8), 0, .30).add(strike('can', 1010, .2, r, .0009, .8), .07, .18)
    d = 1.08
    e = curve(d, (0, 0), (.06, .5), (.35, .8), (.8, 1), (d, 0))
    y.add(hp(guiro(curve(d, (0, .42), (.6, .62), (d, .95), shape='exp')), 120) * e, .14, .26)
    y.add(hp(guiro(curve(d, (0, .55), (.6, .75), (d, 1.0), shape='exp'), 'gurio_long4'), 160) * e, .18, .15)
    y.add(squeal(r, .5, curve(.5, (0, 330), (.3, 470), (.5, 410)), swell(.5, .55), (820, 1700, 2900), .7), .68, .05)
    y.add(rms1(lp(noise(N(1.0), r, -3, 60, 2500), 700)) * swell(1.0, .4), .15, .10)
    at = 1.26                                                                               # it leans against the wall
    y.add(strike('box', 88, .5, r, .004, 1.1), at, 1.0).add(strike('plank', 240, .3, r, .0015, .8), at, .55)
    y.add(thump(74, .3, .6, .15), at, .7).add(strike('can', 760, .15, r, .0008, .5), at + .05, .16)
    y.add(rms1(svf(noise(N(.6), r, -2.5), curve(.6, (0, 700), (.6, 260)), 1.2, 'bp')) * swell(.6, .3, 1, 1.6), at + .02, .07)
    return space(y.x, 'cellar', -14)


@sound('hatch_close', 'foley', offset=3)
def hatch_close(r):
    y = Tape(1.1)
    d = .30
    y.add(rms1(whoosh(d, curve(d, (0, 240), (d, 700), shape='exp'), r, 1.0, swell(d, .85, 2, .5), -2.5, .1)), 0, .22)
    y.add(creak(r, .22, curve(.22, (0, 260), (.22, 90), shape='exp'), [430, 820, 1400], swell(.22, .4)), .02, .10)
    at = .29
    y.add(strike('box', 78, .7, r, .004, 1.2), at, 1.1).add(strike('plank', 205, .35, r, .0015, .9), at, .7)
    y.add(thump(62, .4, .8, .2), at, 1.0).add(click(r, 1500, .006), at, .8)
    y.add(norm(puff(.35, r, (1600, 250), .004)), at, .28)
    for k, t0 in enumerate((.085, .15, .20)):                                                # the ring dances after it
        y.add(strike('can', 830 + 60 * k, .14, r, .0009, .6), at + t0, .24 * .6 ** k)
    return space(y.x, 'room', -11)


@sound('rug', 'foley', offset=1)
def rug(r):
    """Shhhhhrrrp - and flump."""
    y = Tape(1.0)
    d = .52
    e = curve(d, (0, 0), (.06, .7), (.3, 1), (.46, .7), (d, 0))
    drag = svf(noise(N(d), r, -2, 80, 9000), curve(d, (0, 900), (.4, 2300), (d, 1300), shape='exp'), .8, 'bp')
    drag *= np.clip(1 + .8 * wander(N(d), 90, r), .1, 3)
    y.add(rms1(drag) * e, 0, .42).add(rms1(bp(noise(N(d), r, -3), 120, 500)) * e, 0, .28)
    at = .56
    y.add(norm(puff(.32, r, (1700, 180), .006)), at, 1.1).add(thump(96, .25, .5, .1), at, .8)
    y.add(rustle(.35, hit(.35, .01, .3), r, 900, 4200, 900, dry=.3) * hit(.35, .01, .3), at, .13)
    return space(y.x, 'room', -14)


@sound('door_creak', 'foley')
def door_creak(r):
    """Krrrr-r-r-rrrrih ... krk?"""
    y = Tape(1.9)
    d = 1.12
    y.add(hp(guiro(curve(d, (0, .50), (.6, .70), (d, 1.02), shape='exp')), 160) * curve(d, (0, 0), (.03, .8), (.5, 1), (.95, .7), (d, 0)), 0, .5)
    y.add(squeal(r, .55, curve(.55, (0, 420), (.35, 560), (.55, 500)), swell(.55, .5), (900, 1800, 3000), .7), .46, .10)
    y.add(hp(guiro(curve(.36, (0, 1.0), (.36, 1.35), shape='exp'), 'gurio_long4'), 200) * swell(.36, .3, 1, 1.4), 1.24, .34)
    y.add(squeal(r, .20, curve(.20, (0, 560), (.20, 690)), swell(.20, .5), (900, 1800, 3000), .7), 1.36, .07)
    y.add(rms1(lp(noise(N(d), r, -3, 60, 1500), 400)) * swell(d, .5), 0, .04)
    return space(y.x, 'room', -12)


@sound('mail_open', 'foley', offset=1)
def mail_open(r):
    """The little door of the letterbox: tik says the catch, eek says the hinge, and it falls down and trembles."""
    y = Tape(1.0)
    y.add(click(r, 3300, .0025), 0, .5).add(strike('can', 1320, .12, r, .0008, .6), .003, .5)
    y.add(squeal(r, .22, curve(.22, (0, 560), (.12, 900), (.22, 700)), swell(.22, .5), (1150, 2250, 3500), .5), .04, .13)
    y.add(rms1(whoosh(.22, curve(.22, (0, 420), (.22, 1100), shape='exp'), r, 1.0, swell(.22, .8), -2.5, .1)), .06, .08)
    at = .27
    y.add(strike('box', 236, .3, r, .002, .9), at, .9).add(strike('can', 905, .3, r, .0009, .9), at, .55)
    y.add(thump(150, .14, .4, .06), at, .45)
    for k, t0 in enumerate((.075, .135, .18, .215)):
        y.add(strike('can', 925 + 12 * k, .15, r, .0008, .5), at + t0, .30 * .62 ** k)
    return space(y.x, 'outdoor', -17)


@sound('mail_close', 'foley', offset=1)
def mail_close(r):
    """And klap, it is shut again."""
    y = Tape(.8)
    y.add(rms1(whoosh(.16, curve(.16, (0, 500), (.16, 1300), shape='exp'), r, 1.0, swell(.16, .85), -2.5, .1)), 0, .10)
    at = .15
    y.add(strike('box', 262, .26, r, .0018, 1.0), at, 1.0).add(strike('can', 980, .22, r, .0008, .9), at, .5)
    y.add(thump(170, .12, .5, .05), at, .5).add(click(r, 2900, .003), at + .012, .55)
    y.add(strike('can', 1010, .12, r, .0008, .5), at + .07, .16)
    return space(y.x, 'outdoor', -17)


@sound('mail_flag', 'magic', offset=1)
def mail_flag(r):
    """The flag swings up, tik-tik-tik, and pling: there is something for you."""
    y = Tape(2.0)
    for k in range(4):
        y.add(click(r, 2300 + 260 * k, .002), .045 * k, .22 + .05 * k).add(strike('can', 1180 + 130 * k, .07, r, .0008, .4), .045 * k, .16)
    y.add(rms1(whoosh(.2, curve(.2, (0, 500), (.2, 1500), shape='exp'), r, 1.0, swell(.2, .7), -2.5, .1)), .0, .07)
    y.add(strike('plank', 640, .08, r, .0011, .5), .19, .35)
    for t0, hz, m, a in ((.20, 1174.7, 86, .62), (.36, 1760.0, 93, .74)):
        y.add(strike('bell', hz, 1.3, r, .00035, 1.0, .4, spread=.002), t0, a).add(glock(m, 1.2, 1.0), t0, .30)
    return space(y.x, 'room', -14)


@sound('mail_plop', 'foley', offset=1)
def mail_plop(r):
    """Something very big comes out of something very small."""
    y = Tape(1.5)
    y.add(creak(r, .13, curve(.13, (0, 150), (.13, 420), shape='exp'), [560, 1080, 1900], swell(.13, .8)), 0, .22)
    y.add(bloop(118, 520, .15, 1.6, hollow=.3), .11, 1.0).add(bloop(190, 760, .09, 1.5, hollow=.2), .135, .35)
    y.add(strike('box', 150, .35, r, .003, .9), .12, .5)
    for k, t0 in enumerate((.20, .29, .37, .44, .50, .55)):                                  # the box has to laugh
        y.add(strike('can', 880 + 25 * (k % 2), .16, r, .0009, .6), t0, .34 * .72 ** k).add(strike('box', 240 + 14 * (k % 2), .12, r, .002, .5), t0, .30 * .7 ** k)
    d = .5
    y.add(rms1(whoosh(d, curve(d, (0, 380), (.2, 1200), (d, 620), shape='exp'), r, 1.0, swell(d, .4), -2.5, .1)), .13, .12)
    return space(y.x, 'outdoor', -16)


@sound('gate_open', 'foley', offset=1)
def gate_open(r):
    """A little garden gate: click says the latch, and the hinge asks a question."""
    y = Tape(1.25)
    y.add(click(r, 3100, .003), 0, .5).add(strike('can', 1480, .16, r, .0008, .6), .004, .42)
    y.add(strike('plank', 520, .10, r, .0012, .5), .02, .40)
    d = .62
    y.add(creak(r, d, curve(d, (0, 95), (.30, 175), (d, 330), shape='exp'), [520, 980, 1650], swell(d, .55, 1.2, 1.4)), .10, .34)
    y.add(squeal(r, .34, curve(.34, (0, 610), (.2, 860), (.34, 1020)), swell(.34, .5), (1100, 2100, 3300), .5), .34, .10)
    y.add(rms1(whoosh(.5, curve(.5, (0, 260), (.5, 520), shape='exp'), r, 1.0, swell(.5, .6), -2.5, .1)), .12, .06)
    y.add(strike('plank', 300, .14, r, .002, .45), .78, .20)                                 # and there it stays
    return space(y.x, 'outdoor', -17)


@sound('gate_shut', 'foley', offset=1)
def gate_shut(r):
    """The same hinge backwards, then klak: wood on wood, and the latch falls down."""
    y = Tape(1.35)
    d = .46
    y.add(creak(r, d, curve(d, (0, 310), (d, 120), shape='exp'), [520, 980, 1650], swell(d, .5, 1.4, 1.0)), 0, .30)
    y.add(squeal(r, .24, curve(.24, (0, 980), (.24, 640)), swell(.24, .5), (1100, 2100, 3300), .5), .04, .08)
    at = .47
    y.add(strike('plank', 330, .26, r, .0014, .9), at, 1.0).add(strike('box', 178, .28, r, .003, .8), at, .75)
    y.add(thump(118, .18, .5, .08), at, .5).add(click(r, 2300, .004), at, .5)
    for t0, a in ((.075, .55), (.150, .30), (.198, .16)):
        y.add(strike('can', 1480, .20, r, .0008, .7), at + t0, a)
        y.add(strike('plank', 350, .08, r, .0012, .4), at + t0, a * .6)
    return space(y.x, 'outdoor', -17)


@sound('bell', 'magic', offset=-2)
def bell_(r):
    """The little brass bell over the shop door, on its curled spring: ding-a-ling-a-ding."""
    y = Tape(1.9)
    t0, gap = 0.0, .118
    for k in range(9):
        a = .80 * .76 ** k * (1 if k % 2 == 0 else .72)
        side = 1.0 if k % 2 == 0 else 1.012
        x = strike('bell', 1174.7 * side, 1.3, r, .00035, 1.1, .45, spread=.002)
        y.add(x, t0, a).add(click(r, 4200, .0015), t0, .22 * a)
        t0 += gap * r.uniform(.9, 1.12)
        gap *= 1.07
    y.add(glock(86, 1.2, 1.0), 0, .25)
    return space(y.x, 'room', -12)


@sound('knock', 'foley', offset=2)
def knock(r):
    """Three small knuckles on a big door."""
    y = Tape(.95)
    for at, a in ((0, .85), (.21, .8), (.43, 1)):
        y.add(strike('box', r.uniform(158, 172), .3, r, .0022, .55, .5), at, a)
        y.add(strike('plank', r.uniform(420, 470), .15, r, .0011, .5, .6), at, .55 * a)
        y.add(click(r, 1700, .003), at, .28 * a)
    return space(y.x, 'room', -11)


# ---------------------------------------------------------------- machinery of the island

@sound('windmill_loop', 'foley', loop=True, offset=-2)
def windmill_loop(r):
    """Four sails, one round every six seconds, and a wooden shaft from 1849."""
    d = 6.0
    n = N(d)
    y = Tape(d, loop=True)
    for k in range(4):
        w = 1.35
        f = curve(w, (0, 190), (w * .5, 480 + 30 * k), (w, 170), shape='exp')
        y.add(rms1(whoosh(w, f, r, 1.0, swell(w, .48, 1.7, 1.7), -2.6, .12)), k * 1.5 + .1, .42)
        y.add(rustle(.8, swell(.8, .4), r, 900, 4200, 500, dry=.3) * swell(.8, .4), k * 1.5 + .45, .045)     # canvas
        m = .62
        c = hp(guiro(curve(m, (0, .42), (m * .6, .60 + .04 * k), (m, .46))), 120) * swell(m, .45)         # the shaft
        y.add(c, k * 1.5 + .95, .10)
        y.add(strike('log', 104 + 6 * (k % 2), .3, r, .003, .7), k * 1.5 + 1.38, .30)           # cog
        y.add(strike('log', 148, .2, r, .003, .6), k * 1.5 + .62, .12)
    stones = circ(lambda x: bp(x, 110, 420), noise(n, r, -3)) * (1 + .3 * np.sin(2 * np.pi * 8 / d * T(d)))
    y.add(rms1(stones), 0, .10)
    return space(y.x, 'outdoor', -15, loop=True)


@sound('lighthouse_on', 'magic')
def lighthouse_on(r):
    """KLONK. Mmmmmm ... and light."""
    y = Tape(3.0)
    y.add(strike('can', 300, .4, r, .0012, .8), 0, .65).add(strike('box', 112, .3, r, .003, .8), 0, .8).add(click(r, 1900, .005), 0, .5)
    y.add(strike('can', 420, .2, r, .001, .5), .10, .22)
    d = 2.6
    up = curve(d, (0, 36.7), (.55, 73.42), (d, 73.42), shape='exp')
    p = 2 * np.pi * np.cumsum(up) / SR
    hum = sum(np.sin(k * p + k) / k ** .7 for k in range(1, 14))
    y.add(lp(rms1(hum), 1100) * curve(d, (0, 0), (.45, .8), (1.0, .5), (d, 0)), .10, .22)
    y.add(rms1(whoosh(1.2, curve(1.2, (0, 180), (.55, 2300), (1.2, 1100), shape='exp'), r, 1.3, swell(1.2, .46, 2, 2), -2.4, .2)), .12, .24)
    for m, a in ((62, .9), (69, .8), (74, .8), (78, .7), (81, .6)):                           # the lens catches it
        y.add(play('strings', m, 2.2, .35, 1.6, .15), .58, .16 * a)
    for k, m in enumerate((86, 90, 93, 98, 102)):
        y.add(glock(m, 1.3, 1.1), .62 + .045 * k, .16)
    return space(y.x, 'magic', -16)


@sound('swing', 'foley', 2, offset=-3)
def swing(r, i):
    """Forth: krr-ih. And back: krr-oh. Rope, ring and an old branch."""
    d = (.46, .52)[i - 1]
    y = Tape(d + .1)
    speed = (((0, .95), (d * .5, 1.12), (d, 1.02)), ((0, 1.0), (d * .5, .88), (d, .68)))[i - 1]
    y.add(hp(guiro(curve(d, *speed), 'gurio_long4'), 180) * swell(d, .45, .8, 1.2), 0, .5)
    f = ((560, 760, 700), (520, 480, 370))[i - 1]
    y.add(squeal(r, d * .8, curve(d * .8, (0, f[0]), (d * .4, f[1]), (d * .8, f[2])), swell(d * .8, .5), (1250, 2350, 3900), .6), .03, .12)
    y.add(rms1(whoosh(d, curve(d, (0, 240), (d * .5, 520), (d, 240)), r, 1, swell(d, .5, 1.5, 1.5), -2.5, .15)), 0, .13)
    return space(y.x, 'outdoor', -17)


@sound('gate_stone', 'huge', offset=-1)
def gate_stone(r):
    """A stone as big as a house slides aside. (It is a brick, played nineteen semitones too slowly.)"""
    d = 2.75
    y = Tape(d + .9)
    move = curve(d, (0, 0), (.12, .9), (.45, .7), (1.6, 1), (2.45, .85), (2.58, .1), (d, 0))
    for semis, take, at, a in ((-19, 2, 0, 1), (-24, 1, .10, .8), (-13, 1, .35, .35)):
        x = hp(scrape(semis, d - at, take), 45)
        y.add(rms1(x) * move[N(at):N(at) + len(x)], at, .42 * a)
    low = bp(noise(N(d), r, -2.5), 50, 260) * np.clip(1 + .7 * wander(N(d), 13, r), .1, 3)
    y.add(rms1(low) * move, 0, .34)
    y.add(rms1(dust(d, 700 * move + .1, r, 600, 3600, (.6, 2), .8)), 0, .10)                 # gravel under it
    y.add(warm(boom(1.3, r, 46, .8, 1.7, .9), 2.5), 2.52, .85)                               # and it stands
    y.add(rms1(bp(noise(N(.5), r, -2.5), 90, 700)) * hit(.5, .004, .4), 2.52, .75)
    y.add(strike('stone', 210, .4, r, .002, .8), 2.52, .45)
    for k in range(6):
        y.add(strike('stone', r.uniform(500, 1300), .12, r, .0008, .3), 2.62 + .1 * k + r.uniform(0, .06), .16 * .8 ** k)
    return space(warm(norm(y.x), 2.2), 'hall', -15)


# ---------------------------------------------------------------- magic things

@sound('moonstone', 'magic', offset=-2)
def moonstone(r):
    """A glass bowl full of moonlight, D and A."""
    y = Tape(3.4)
    d = 3.2
    for m, a, at in ((74, 1, 0), (81, .8, .16), (86, .5, .30), (90, .32, .44)):
        f = 440 * 2 ** ((m - 69) / 12)
        t = T(d)
        e = np.clip(t / .030, 0, 1) ** 1.5 * np.exp(-t / .85)
        beat_ = 1 + .30 * np.sin(2 * np.pi * (2.1 + m % 3) * t)
        x = sum(g * np.sin(2 * np.pi * f * q * t) * np.exp(-t * k * .8) for k, (q, g) in enumerate(((1, 1), (2.004, .22), (2.99, .10), (5.2, .04))))
        y.add(x * e * beat_, at, .32 * a)
        y.add(glock(m + 12 if m < 88 else m, 1.4, 1.2), at + .01, .10 * a)
    y.add(rms1(svf(noise(N(1.4), r), 5200, 3, 'bp')) * swell(1.4, .25, 1.4, 2.2), 0, .012)
    y.add(play('strings', 62, 2.8, .6, 1.8, .15), .05, .10).add(play('strings', 69, 2.8, .6, 1.8, .15), .05, .09)
    return space(y.x, 'magic', -10)


@sound('lantern', 'magic', offset=-2)
def lantern(r):
    """Fwoof - a small warm light, and a tink of glass."""
    y = Tape(1.4)
    y.add(click(r, 2600, .003), 0, .10)
    f = curve(.6, (0, 220), (.08, 900), (.6, 260), shape='exp')
    y.add(rms1(whoosh(.6, f, r, .9, curve(.6, (0, 0), (.05, 1), (.2, .5), (.6, 0)), -2.8, .12)), .012, .84)
    y.add(rms1(lp(noise(N(.8), r, -3, 50, 900), 260)) * hit(.8, .04, .6), .012, .56)
    y.add(rms1(dust(.8, 70 * hit(.8, .05, .8) + .1, r, 900, 3600, (.8, 3), 1.0)), .08, .05)
    y.add(strike('glass', 1865, .3, r, .0016, .3), .16, .02)
    for k, m in enumerate((62, 66, 69, 74)):
        y.add(marimba(m, .8, .6), .10 + .05 * k, .14)
    y.add(glock(86, .9, .8), .30, .022)
    return space(y.x, 'magic', -18)


# ---------------------------------------------------------------- water and fire

@sound('stream_loop', 'foley', loop=True, offset=-1)
def stream_loop(r):
    """Clear water over small stones."""
    d = 8.0
    top = running(d, r, 1100, 520, 5200, 10, .10)
    deep = bubbles(d, 26, r, 220, 640, rise=.10, big=.5, heavy=.5, loop=True)
    real = Tape(d, loop=True)
    for k in range(5):                                                                       # recorded bubbles in between
        x = hp(vsco(f'Miscellania Raw/Misc 1/bubbles{("", 2, 4)[k % 3]}.wav', r.uniform(1, 6)), 250)[:N(2.6)]
        real.add(fade(rms1(x), .4, .6), k * 1.6 + r.uniform(0, .3), r.uniform(.7, 1))
    y = rms1(top) + .22 * rms1(deep) + .34 * rms1(real.x)
    return y * (1 + .10 * wander(N(d), 1.1, r, True))


@sound('rain_loop', 'foley', loop=True, offset=-2)
def rain_loop(r):
    """A shower in summer: a thousand small taps on leaves and grass, a soft hiss behind them, and a few fat drops near by."""
    d = 9.0
    n = N(d)
    out = []
    for c in range(2):
        q = rng(f'rain {c}')
        gust = 1 + .16 * wander(n, .5, q, True)
        hiss = noise(n, q, -1.4, 700, 10500) * gust
        leaves = dust(d, 1500, q, 1300, 6500, (.7, 2.4), .9, True)
        near = dust(d, 34, q, 600, 2400, (1.5, 5), .8, True)
        plip = bubbles(d, 13, q, 650, 2300, rise=.18, big=.45, heavy=.5, loop=True)
        out.append(rms1(hiss) * .62 + rms1(leaves) * .80 + rms1(near) * .34 + rms1(plip) * .30)
    mid = (out[0] + out[1]) * .5
    return np.column_stack([.55 * mid + .45 * o for o in out])


@sound('rain_roof_loop', 'foley', loop=True, offset=-4)
def rain_roof_loop(r):
    """The same rain from inside, on tiles and glass, and the gutter that runs."""
    d = 9.0
    n = N(d)
    roof = circ(lambda x: lp(x, 1500), dust(d, 760, r, 320, 1900, (1.2, 4), .9, True))
    hum = circ(lambda x: bp(x, 160, 900), noise(n, r, -2.2)) * (1 + .15 * wander(n, .5, r, True))
    glass = dust(d, 60, r, 2100, 5200, (2, 7), .7, True)
    gutter = running(d, r, 210, 420, 2300, 7, .02)
    return rms1(roof) + .55 * rms1(hum) + .10 * rms1(glass) + .22 * rms1(gutter)


@sound('thunder', 'huge', 2, offset=-7)
def thunder(r, i):
    """Very far away, and friendly: somebody is moving furniture about up there."""
    d = 5.6
    n = N(d)
    e = np.zeros(n)
    at = .1
    for k in range(5 + 2 * i):
        w = r.uniform(.5, 1.0)
        b = swell(w, .22, 1.4, 2.2)
        j = N(at)
        m = min(len(b), n - j)
        if m <= 0:
            break
        e[j:j + m] += b[:m] * r.uniform(.45, 1) * (1 - .55 * at / d)
        at += r.uniform(.22, .62)
    e *= curve(d, (0, 1), (3.2, .8), (d, 0))
    low = bp(noise(n, r, -2.4), 34, 210) * e
    mid = svf(noise(n, r, -3), curve(d, (0, 620), (1.2, 380), (d, 170)), .6, 'lp') * e * np.clip(1 + .5 * wander(n, 11, r), .2, 2)
    return space(rms1(low) + .55 * rms1(mid), 'outdoor', -7)


@sound('puddle', 'foley', 3, offset=2)
def puddle(r, i):
    """Both boots at once: the smack, the sheet of water that jumps out to the sides, and what comes down again."""
    d = 1.1
    y = Tape(d)
    slap = svf(noise(N(.2), r, -1.6), curve(.2, (0, 5200), (.2, 700), shape='exp'), .6, 'lp') * hit(.2, .002, .12)
    y.add(rms1(slap), 0, .55)
    f = (205, 240, 180)[i - 1]
    y.add(bloop(f, f * 2.2, .11, 1.4, .010, .03, .18), .02, .50)
    sheet = curve(.6, (0, 0), (.02, 1), (.12, .75), (.6, 0)) ** 1.5
    y.add(rms1(spray(.6, r, sheet, 1100, 9500, .7)), .006, .34)
    late = curve(d, (0, 0), (.18, .25), (.36 + .05 * i, 1), (.7, .4), (d, 0))
    y.add(norm(bubbles(d, 300 * late + 1, r, 520, 4600, rise=.28, big=.4, heavy=.9)), .02, .46)
    return space(y.x, 'outdoor', -18)


@sound('waterfall_loop', 'foley', loop=True, offset=2)
def waterfall_loop(r):
    d = 8.0
    n = N(d)
    out = []
    for c in range(2):
        body_ = noise(n, r, -2.6, 45, 14000) * (1 + .10 * wander(n, 3, r, True))
        roar_ = circ(lambda x: bp(x, 70, 420), noise(n, r, -1.5)) * (1 + .30 * wander(n, 5, r, True))
        froth = bubbles(d, 2600, r, 380, 5200, rise=.08, big=.4, heavy=.7, loop=True)
        mist = noise(n, r, -.5, 3500, 13000)
        out.append(rms1(body_) + .55 * rms1(roar_) + .45 * rms1(froth) + .12 * rms1(mist))
    mid = (out[0] + out[1]) * .5
    return np.column_stack([.6 * mid + .4 * o for o in out])


@sound('fire_loop', 'foley', loop=True, offset=-3, kbps=96)
def fire_loop(r):
    """Dry birch. A soft flutter, small cracks in little families, now and then a spark."""
    d = 8.0
    n = N(d)
    breath = np.clip(.7 + .4 * wander(n, 2.2, r, True) + .30 * wander(n, 9, r, True), .1, 2.5)
    flame = circ(lambda x: bp(x, 90, 520, 1), noise(n, r, -2)) * breath
    lick = circ(lambda x: bp(x, 700, 3800, 1), noise(n, r, -1.5)) * breath ** 1.5
    crack = Tape(d, loop=True)
    for t0 in scatter(np.full(n, 3.1), r):
        a = np.exp(r.normal(0, .55))
        for k in range(int(r.integers(1, 6))):                                              # one snap brings the next
            f = r.uniform(900, 2900)
            m = .03
            c = noise(N(m), r, -.5, 500, 12000) * hit(m, .0004, .012) + .8 * ring(m, [f, f * 1.7], [.009, .006], [1, .6])
            crack.add(norm(c), t0, a * .62 ** k)
            t0 += r.exponential(.045) + .006
    spit = dust(d, 38 * np.clip(1 + 1.3 * wander(n, 1.7, r, True), .1, 4), r, 2400, 8500, (.7, 2), .7, True)
    y = .75 * rms1(flame) + .42 * rms1(lick) + .55 * rms1(warm(crack.x, 2)) + .28 * rms1(spit)
    return space(y, 'near', -18, loop=True)


# ---------------------------------------------------------------- snow, leaves, fruit

@sound('snow_poof', 'foley')
def snow_poof(r):
    """Into a snowdrift, bottom first."""
    y = Tape(.75)
    y.add(norm(puff(.42, r, (1500, 170), .012)), 0, 1.0).add(thump(88, .22, .4, .09), .004, .6)
    e = curve(.45, (0, 0), (.02, 1), (.14, .5), (.45, 0))
    y.add(crunch(.45, r, 2600, 900, 4200, .18, e) * e, .006, .16)
    y.add(rms1(dust(.6, 420 * swell(.6, .3, 1, 2) + .1, r, 2400, 7800, (2, 9), .7)), .10, .045)
    return space(y.x, 'outdoor', -19)


@sound('snowball_throw', 'foley', offset=-1)
def snowball_throw(r):
    d = .36
    y = Tape(.5)
    y.add(crunch(.07, r, 2500, 1000, 4500, .2), 0, .12)
    f = curve(d, (0, 420), (.13, 1550), (d, 620), shape='exp')
    y.add(rms1(whoosh(d, f, r, 1.7, swell(d, .36, 1.8, 1.8), -2.2, .2)), .01, .50)
    y.add(rms1(rustle(.2, swell(.2, .4), r, 800, 3800, 700, dry=.3)) * swell(.2, .4), 0, .13)                 # a sleeve
    return space(y.x, 'outdoor', -19)


@sound('snowball_hit', 'foley', offset=2)
def snowball_hit(r):
    """Paf!"""
    y = Tape(.55)
    y.add(norm(svf(noise(N(.22), r, -2), curve(.22, (0, 4200), (.04, 1300), (.22, 350), shape='exp'), .8, 'lp') * hit(.22, .0025, .11)), 0, 1.0)
    y.add(thump(150, .16, .6, .07), 0, .85)
    e = hit(.3, .004, .22)
    y.add(crunch(.3, r, 3200, 1100, 5200, .10, e) * e, 0, .34)
    y.add(rms1(dust(.45, 260 * curve(.45, (0, 0), (.08, 1), (.45, 0)) + .1, r, 1800, 6500, (1, 4), .8)), .06, .06)
    return space(warm(y.x, 2.4), 'outdoor', -18)


@sound('leaves', 'foley', 3)
def leaves(r, i):
    """Kicking a heap of leaves in October."""
    d = (.70, .85, .62)[i - 1]
    e = (curve(d, (0, 0), (.03, 1), (.16, .55), (.30, .75), (d, 0)), curve(d, (0, 0), (.10, .7), (.28, 1), (.5, .4), (d, 0)),
         curve(d, (0, 0), (.02, .9), (.12, 1), (.3, .25), (d, 0)))[i - 1]
    heap = shelf(rustle(d, e, r, 1600, 9000, 2200, dry=.35, body_f=1200), 2500, 6)
    plates = dust(d, 900 * e + .1, r, 2200, 9500, (4, 12), .9)                                # every dry leaf is a small plate
    big = dust(d, 160 * e + .1, r, 1000, 3600, (1, 3), .9)
    air = svf(noise(N(d), r, -2), 700 + 1200 * e, .8, 'bp') * e ** 1.5
    return space(rms1(heap) + .50 * rms1(plates) + .30 * rms1(big) + .22 * rms1(air), 'outdoor', -19)


@sound('apple', 'foley', offset=1)
def apple(r):
    """Plip from the branch, through the leaves, dunk in the grass, and half a roll."""
    y = Tape(1.2)
    y.add(strike('plank', 1250, .06, r, .0007, .35), 0, .32).add(click(r, 2600, .003), 0, .25)
    y.add(rustle(.30, swell(.30, .4), r, 1500, 7000, 700, dry=.4) * swell(.30, .4), .03, .12)
    at = .40
    y.add(thump(152, .2, .5, .085), at, 1.0).add(strike('rubber', 410, .1, r, .0025, .5), at, .40)
    y.add(norm(puff(.12, r, (1700, 300), .003)), at, .35)
    y.add(rustle(.2, hit(.2, .005, .15), r, 1200, 5500, 900, dry=.4) * hit(.2, .005, .15), at, .11)
    y.add(thump(168, .15, .4, .06), at + .19, .36).add(thump(176, .12, .4, .05), at + .30, .16)
    y.add(rustle(.35, swell(.35, .3), r, 1200, 5000, 600, dry=.4) * swell(.35, .3), at + .2, .05)
    return space(warm(y.x, 2), 'outdoor', -18)


@sound('tree_shake', 'foley')
def tree_shake(r):
    """Two hands on a trunk: wood that gives a little, and the whole crown answers."""
    y = Tape(1.3)
    y.add(rustle(1.1, swell(1.1, .22, .8, 1.6), r, 1300, 7500, 1000, dry=.45) * swell(1.1, .22, .8, 1.6), 0, .8)
    for k, at in enumerate((.02, .19, .36, .53)):
        y.add(rustle(.16, swell(.16, .3), r, 1700, 8000, 1500, dry=.3) * swell(.16, .3), at, (.6, .7, .55, .35)[k])
        y.add(thump(r.uniform(105, 130), .08, .3, .05), at, (.5, .45, .35, .2)[k])
    y.add(creak(r, .4, curve(.4, (0, 190), (.2, 260), (.4, 170)), [480, 900, 1500], swell(.4, .4)), .05, .10)
    return space(warm(y.x, 1.5), 'outdoor', -18)


# ---------------------------------------------------------------- things to blow, ring and pull

@sound('conch', 'magic', offset=-1)
def conch(r):
    """Mormor's telephone: hooo - HOOOO. With the sea inside."""
    y = Tape(2.6)
    for at, d, m, a in ((0, .62, 50, .8), (.68, 1.45, 57, 1)):
        f, t = 440 * 2 ** ((m - 69) / 12), T(d)
        bend = 1 - .10 * np.exp(-t / .045) + .006 * np.sin(2 * np.pi * 4.8 * t) * np.clip(t / .5, 0, 1)
        bend = bend * (1 - .05 * np.clip((t - d + .22) / .22, 0, 1) ** 2)
        e = curve(d, (0, 0), (.06, .8), (d * .5, 1), (d - .22, .8), (d, 0))
        lips = voice(f * bend, [(0, 'u'), (d * .3, 'o'), (d, 'u')], r, .92, e, .5, 1500, .10, .006, .04)
        shell = body(lips, [(f, f * .35, 1), (f * 2, f * .5, .8), (f * 3, f * .7, .35), (980, 300, .25)], .35)
        y.add(rms1(shell), at, .62 * a)
        y.add(rms1(play('horn', m, d, .05, .2, .05)) * e, at, .22 * a)
        y.add(breathe(d, [(0, 'u'), (d, 'o')], r, .9, e, -2), at, .10 * a)
    sea = svf(noise(N(2.5), r, -2.5, 90, 9000), curve(2.5, (0, 320), (1.2, 760), (2.5, 260), shape='exp'), .9, 'bp')
    y.add(rms1(sea) * swell(2.5, .5, 1.2, 1.6), 0, .11)
    return space(y.x, 'valley', -14)


@sound('flag_loop', 'foley', loop=True, offset=-3)
def flag_loop(r):
    """Dannebrog in a good breeze, and the line that tings against the pole."""
    d = 8.0
    n = N(d)
    gust = np.clip(.75 + .55 * wander(n, .8, r, True), .2, 2)
    y = Tape(d, loop=True)
    at = 0.0
    while at < d - .06:
        g = gust[int(at * SR) % n]
        m = r.uniform(.16, .30)
        roll = svf(noise(N(m), r, -2.6, 60, 9000), curve(m, (0, 260), (m * .45, 1150 * g ** .5), (m, 300), shape='exp'), .8, 'bp')
        y.add(rms1(roll) * swell(m, .45, 1.2, 1.5), at, .26 * g ** 1.3 * np.exp(r.normal(0, .3)))
        if r.random() < .22 * g:                                                            # the corner cracks
            y.add(rms1(bp(noise(N(.06), r, -1.5), 500, 4200)) * hit(.06, .003, .045), at + m * .4, .34 * g)
        at += r.uniform(.09, .24) / g ** .5
    air, _ = wind(d, r, 260, 620, .8)
    y.add(air, 0, .14)
    for t0 in (.9, 1.32, 3.6, 5.1, 5.38, 7.2):
        y.add(strike('can', 1480, .3, r, .0008, .6), t0, .030)
    return space(y.x, 'outdoor', -18, loop=True)


@sound('train_toy', 'foley', offset=3)
def train_toy(r):
    """Tut-tuuut! And clickety-clack once round the shelf."""
    y = Tape(3.0)
    for at, d in ((0, .15), (.21, .52)):
        for f, a in ((hz('A5'), 1), (hz('D6'), .85), (hz('F#6'), .6)):
            y.add(whistle(d, [(0, f * .93), (.12, f), (.9, f), (1, f * .96)], r, None, (1, .16, .06, .02), (6, .003), .10, .12), at, .26 * a)
        y.add(breathe(d, [(0, 'y')], r, 1.6, swell(d, .3), -.5), at, .05)
    at = .86
    for k in range(9):
        a = curve(1.9, (0, .5), (.7, 1), (1.9, .25))[min(N(at - .86), N(1.9) - 1)]
        for j, t0 in enumerate((0, .062)):
            y.add(strike('plank', (920, 1090)[j], .07, r, .0008, .5), at + t0, .42 * a)
            y.add(strike('can', (1650, 1900)[j], .05, r, .0006, .25), at + t0, .10 * a)
        y.add(strike('box', 240, .08, r, .002, .4), at, .26 * a)
        at += .205
    roll = rms1(bp(noise(N(1.9), r, -2), 350, 1800)) * curve(1.9, (0, 0), (.6, 1), (1.9, 0)) * (1 + .4 * np.sin(2 * np.pi * 14.6 * T(1.9)))
    y.add(roll, .84, .045)
    return space(y.x, 'room', -14)


@sound('firework_up', 'magic', offset=-3)
def firework_up(r):
    """Fiiiiiiiuuu ..."""
    d = 1.25
    y = Tape(d + .1)
    f = curve(d, (0, 720), (.2, 1150), (.9, 2300), (d, 2050), shape='exp') * (1 + .012 * np.sin(2 * np.pi * 17 * T(d)))
    p = 2 * np.pi * np.cumsum(f) / SR
    e = curve(d, (0, 0), (.04, .7), (.5, 1), (d, 0))
    y.add((np.sin(p) + .16 * np.sin(2 * p) + .06 * np.sin(3 * p)) * e, 0, .30)
    y.add(rms1(svf(noise(N(d), r), f, 6, 'bp')) * e, 0, .13)
    y.add(norm(puff(.3, r, (3800, 400), .002)), 0, .55).add(thump(130, .15, .8, .08), 0, .5)                    # off it goes
    y.add(rms1(dust(d, 260 * e + .1, r, 2200, 8000, (.8, 3), .9)) * e, 0, .10)                                     # sparks from its tail
    y.add(rms1(whoosh(d, f * .6, r, 1, e, -2, .3)), 0, .10)
    return space(y.x, 'valley', -20)


@sound('firework_burst', 'magic', 3, offset=1)
def firework_burst(r, i):
    """Bum! And then the sky is full of bells."""
    y = Tape(2.6)
    f = (58, 50, 66)[i - 1]
    bang = warm(norm(svf(noise(N(.9), r, -1.5), curve(.9, (0, 5200), (.03, 1560), (.25, 420), (.9, 160), shape='exp'), .7, 'lp')
                    * hit(.9, .0012, .55)), 2.2)
    y.add(bang, 0, 1.0).add(boom(1.0, r, f, .5, 1.7, .7), 0, .65)
    for k, (t0, a) in enumerate(((.17, .40), (.31, .28), (.52, .24), (.83, .16), (1.2, .10))):  # the hills throw it back and forth
        y.add(lp(bang, 1500 * .75 ** k), t0, a)
    e = (curve(1.9, (0, 0), (.06, 1), (.7, .6), (1.9, 0)), curve(1.9, (0, 0), (.3, .4), (.7, 1), (1.9, 0)),
         curve(1.9, (0, 0), (.04, 1), (.6, .45), (1.9, 0)))[i - 1]
    crackle = Tape(2.2)
    for t0 in scatter((225, 650, 175)[i - 1] * e + .01, r):                                      # each spark is a tiny bang
        m = .02
        crackle.add(noise(N(m), r, 0, 1200, 14000) * hit(m, .0003, .003), t0, np.exp(r.normal(0, .6)))
    y.add(3 * np.tanh(rms1(crackle.x) / 3), .16, .35)
    if i == 2:                                                                               # willow: hiss that sinks
        y.add(rms1(svf(noise(N(1.7), r), curve(1.7, (0, 6500), (1.7, 2400), shape='exp'), 1.4, 'bp')) * swell(1.7, .25, 1, 2), .12, .12)
    chord = ((74, 78, 81, 86, 90, 93, 98), (76, 81, 83, 88, 93, 95, 100), (78, 81, 86, 90, 93, 98, 102))[i - 1]
    for k in range(24):
        t0 = .14 + 1.35 * r.random() ** 1.3
        y.add(glock(int(r.choice(chord)), .9, .8), t0, r.uniform(.012, .044) * (1 - t0 / 2.2))
    return space(warm(norm(y.x), 1.8), 'valley', -11)


@sound('sleigh_bells', 'magic', offset=-4)
def sleigh_bells(r):
    """Four trots through new snow."""
    y = Tape(2.0)
    for k in range(4):
        x = vsco(METAL + f'sleighbell1_hit_{(1, 2, 3, 2)[k]}.wav', (-1, 0, -.6, .4)[k], .55, out=.3)
        z = vsco('Percussion/Sleighbells_Hit_v1_rr%d_Mid.wav' % (k % 2 + 1), .5 * k, .6, out=.35)
        y.add(rms1(hp(x, 700)), .40 * k, (.30, .22, .28, .20)[k]).add(rms1(hp(z, 700)), .40 * k + .015, .13)
        y.add(rms1(hp(z, 900)), .40 * k + .20, .07)
        e = hit(.16, .006, .12)
        y.add(crunch(.16, r, 2200, 900, 3600, .25, e) * e, .40 * k + .01, .035)
    return space(y.x, 'outdoor', -16)
