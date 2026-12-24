"""A child in rubber boots, on every kind of ground."""
from kit import *


def boot(r, weight=1.0, soft=1.0):
    """Rubber sole and hollow shaft: the same boot under every surface."""
    f = r.uniform(118, 140)
    y = thump(f, .16, .45, .075 * weight)
    shaft = strike('rubber', r.uniform(290, 340), .08, r, .006 * soft)
    return mix((y, .9 * weight), (shaft, .28, .006))


def cloth(dur, r, move, f=900.0):
    """A raincoat: soft, slightly waxy."""
    n = N(dur)
    e = np.clip(move * (1 + .7 * wander(n, 26, r)), 0, 2)
    soft = bp(noise(n, r, -2.5), f * .35, f * 2.6) * e
    wax = dust(dur, 900 * e + 1, r, 1600, 6500, (.6, 2), .8)
    return rms1(soft) + .35 * rms1(wax)


# ---------------------------------------------------------------- steps

def step(r, roll, toe, heel_time, toe_time, soft, thud, rub, rough, crumbs, squeak=None, knock=None, room='outdoor',
         wet=-20.0, tune=1.0):
    """The heel arrives, the foot rolls off, the toe lets go. The ground does the rest.

    roll: seconds from heel to toe.  toe: share of the work done by the toe.  soft: how gently the heel lands.
    thud:   (Hz, t60, gain)                          weight in the ground
    rub:    (lo, hi, dB/oct, gain)                   sole against surface, uneven as rough = (depth, changes/s)
    crumbs: (per second, lo, hi, ring, spread, gain) small things that break, bend or roll
    squeak: (slips/s, Hz, gain)                      cold snow
    knock:  (material, Hz, contact, ring, gain)      floors that answer
    """
    d = .42
    n, t = N(d), T(d)
    at = roll * r.uniform(.85, 1.15)
    heel = np.clip(t / soft, 0, 1) ** 1.5 * np.exp(-np.maximum(t - soft, 0) / heel_time)
    off = np.where(t < at, np.exp(-.5 * ((t - at) / toe_time) ** 2), np.exp(-(t - at) / (1.4 * toe_time)))
    e = heel * (1 - toe) + off * toe
    y = Tape(d)
    weight = thump(thud[0] * tune * r.uniform(.93, 1.07), .2, .4, thud[1])
    weight[:N(soft)] *= np.linspace(0, 1, N(soft))
    y.add(weight, 0, thud[2])
    lo, hi, colour, gain = rub
    uneven = np.clip(1 + 2 * rough[0] * wander(n, rough[1], r), .03, 4)
    y.add(rms1(bp(noise(n, r, colour, 40, 15000), lo, hi, 1) * e * uneven), 0, gain)
    rate, lo, hi, ring_, spread, gain = crumbs
    grit = rms1(dust(d, rate * e + 1, r, lo, hi, (.6, ring_), spread))
    y.add(3 * np.tanh(grit / 3), 0, gain)                                                    # no twig is louder than the foot
    if squeak:
        s, f, gain = squeak
        k = r.uniform(.92, 1.1)
        c = slips(d, curve(d, (0, s * k), (.2, 2 * s * k), (d, 1.4 * s * k)), r, .35, .5) * e
        y.add(rms1(resonate(c, [f * k, 2.05 * f * k, 3.7 * f * k], [2.5, 3, 3], [.8, 1, .7])), 0, gain)
    if knock:
        kind, f, contact, ring_, gain = knock
        f = f * tune * r.uniform(.96, 1.04)
        y.add(strike(kind, f, .22, r, contact, ring_, .5), 0, gain)
        y.add(strike(kind, f * 1.3, .2, r, contact, ring_, .5), at, .5 * gain)
    return space(y.x, room, wet)


GRASS = dict(roll=.116, toe=.73, heel_time=.0135, toe_time=.047, soft=.0034, thud=(150, .078, .36), rub=(520, 2600, -.84, .066),
             rough=(.18, 15), crumbs=(1180, 700, 1620, 6.0, 1.25, .14), wet=-23.5)
WOOD = dict(roll=.090, toe=.35, heel_time=.012, toe_time=.014, soft=.0025, thud=(118, .070, .50), rub=(500, 3800, -3, .09),
            rough=(.4, 40), crumbs=(120, 900, 3200, 2.0, .8, .03), knock=('box', 134, .0045, .6, .60), room='room', wet=-12)
STONE = dict(roll=.080, toe=.45, heel_time=.013, toe_time=.016, soft=.0020, thud=(122, .060, .55), rub=(420, 4200, -3, .18),
             rough=(.6, 60), crumbs=(420, 2300, 7000, 3.0, .8, .05), knock=('stone', 1080, .0011, .35, .22), wet=-13)
SAND = dict(roll=.120, toe=.62, heel_time=.050, toe_time=.045, soft=.0140, thud=(95, .070, .40), rub=(380, 3000, -3, .20),
            rough=(.4, 38), crumbs=(5000, 900, 5000, 1.4, .5, .11), wet=-22)
SNOW = dict(roll=.090, toe=.64, heel_time=.0137, toe_time=.053, soft=.0053, thud=(136, .10, .058), rub=(520, 1300, -4.5, .25),
            rough=(1.25, 72), crumbs=(1080, 3500, 8000, 5.9, 1.15, .16), squeak=(178, 502, .108), wet=-21.5)


@sound('step_grass', 'foley', 5)
def step_grass(r, i):
    return step(r, **GRASS)


@sound('step_wood', 'foley', 5)
def step_wood(r, i):
    x = step(r, tune=(1, 1.10, .94, 1.16, 1.05)[i - 1], **WOOD)
    if i in (2, 4):                                                                          # a loose board
        c = resonate(slips(.13, curve(.13, (0, 70), (.13, 120)), r, .2), [430, 780, 1300], 6, [1, .8, .4])
        x = mix(x, (rms1(c) * swell(.13, .4, 1, 1.5), .03 * np.abs(x).max(), .06))
    return x


@sound('step_stone', 'foley', 4)
def step_stone(r, i):
    return step(r, tune=(1, 1.12, .93, 1.2)[i - 1], **STONE)


@sound('step_sand', 'foley', 4)
def step_sand(r, i):
    return step(r, **SAND)


@sound('step_snow', 'foley', 5)
def step_snow(r, i):
    return step(r, **SNOW)


@sound('step_water', 'foley', 4)
def step_water(r, i):
    d = .6
    y = Tape(d)
    slap = svf(noise(N(.16), r, -2), curve(.16, (0, 3600), (.16, 600), shape='exp'), .6, 'lp') * hit(.16, .004, .13)
    y.add(rms1(slap), 0, .24).add(boot(r, .7), 0, .3)
    y.add(rms1(spray(.45, r, curve(.45, (0, 0), (.02, .9), (.09, 1), (.45, 0)) ** 1.6, 900, 8000, .8)), .004, .16)
    f = (250, 290, 235, 270)[i - 1]
    y.add(bloop(f, f * 2.3, .075, 1.4, .010, .025, .15), .035, .24)
    lift = curve(.5, (0, 0), (.1, .3), (.17, 1), (.5, 0))                                   # the boot comes up again
    y.add(norm(bubbles(.5, 420 * lift + 1, r, 480, 4200, rise=.25, big=.45, heavy=.8)), .03, .34)
    y.add(rms1(spray(.4, r, swell(.4, .35, 1.5, 2), 1500, 8000)), .1, .05)
    return space(y.x, 'outdoor', -18)


# ---------------------------------------------------------------- jumping and landing

@sound('jump', 'foley', 2)
def jump(r, i):
    """Hup! Rubber boots let go of the ground, a raincoat fills with air, and a small round 'oop' goes along."""
    d = .32
    k = (1.0, 1.12)[i - 1]
    f = curve(d, (0, 205 * k), (.05, 262 * k), (.2, 520 * k), (d, 600 * k), shape='exp')
    p = 2 * np.pi * np.cumsum(f) / SR
    hup = (np.sin(p) + .32 * np.sin(2 * p) + .14 * np.sin(3 * p)) * curve(d, (0, 0), (.014, 1), (.09, .62), (d, 0))
    air = whoosh(d, curve(d, (0, 420), (.2, 1900), (d, 1300), shape='exp'), r, 1.0, swell(d, .38, 1.4, 1.6), -2.4, .2)
    y = mix((warm(hup, 1.3), .46), (rms1(air), .16), (cloth(d, r, swell(d, .30, 1, 1.6)), .13), (boot(r, .9, 1.5), .50))
    return space(y, 'near', -18)


@sound('land_soft', 'foley', 2)
def land_soft(r, i):
    """Two boots in soft grass, knees that give."""
    d = .40
    y = Tape(d)
    for at, a in ((0, 1), ((.022, .031)[i - 1], .8)):
        x = thump(r.uniform(92, 108), .24, .5, .10, punch=.03)
        x[:N(.007)] *= np.linspace(0, 1, N(.007)) ** 1.5
        y.add(x, at, .9 * a).add(boot(r, .9, 2.0), at + .004, .30 * a)
    e = curve(d, (0, 0), (.012, .8), (.05, 1), (.16, .35), (d, 0))
    y.add(rms1(bp(noise(N(d), r, -3), 180, 1500, 1)) * e, 0, .15)
    y.add(rustle(d, e, r, 1300, 6000, 1500, dry=.4) * e ** .5, 0, .075)
    y.add(cloth(.24, r, swell(.24, .3, 1, 1.5)), .02, .06)
    return space(y.x, 'outdoor', -20)


@sound('land_hard', 'foley', offset=2)
def land_hard(r):
    d = .75
    y = Tape(d)
    y.add(thump(74, .4, .9, .22, punch=.03), 0, 1.0)
    y.add(vsco('VSCO 1 Percussion/drums/bass/bdrum_muted_ff_1.wav', 3, .4), 0, .55)
    y.add(boot(r, 1.3), 0, .8).add(boot(r, 1.2), .02, .7)
    y.add(rms1(lp(noise(N(.3), r, -3), 1100) * hit(.3, .002, .2)), 0, .26)
    y.add(rms1(rustle(.5, curve(.5, (0, 1), (.09, .45), (.3, .15), (.5, 0)), r, 1200, 7000, 1100, dry=.45)), .004, .13)
    y.add(rms1(dust(.45, curve(.45, (0, 0), (.06, 90), (.45, 5)), r, 900, 4500, (1.5, 5), .9)), .07, .06)
    y.add(cloth(.3, r, swell(.3, .25, 1, 1.5)), .03, .09)
    wob = 1 + .10 * np.exp(-T(.3) / .08) * np.sin(2 * np.pi * 15 * T(.3))
    y.add(ring(.3, [196, 392], [.16, .09], [1, .3], wob), .012, .30)                      # knees like springs
    return space(y.x, 'outdoor', -17)


@sound('splash_big', 'foley', offset=3)
def splash_big(r):
    d = 2.1
    y = Tape(d)
    y.add(splash(d, r, 1.7), 0, 1)
    y.add(bloop(92, 250, .30, 1.4, .02, .06, .1), .045, .85)
    y.add(boom(.6, r, 58, .32, 1.2, .3), 0, .35)
    late = curve(d, (0, 0), (.35, .2), (.6, 1), (1.1, .5), (d, 0))                         # what went up comes down
    y.add(norm(bubbles(d, 330 * late + 1, r, 500, 4500, rise=.3, big=.4, heavy=1.0)), 0, .55)
    y.add(rms1(spray(d, r, late * .8 + .01)), 0, .07)
    return space(y.x, 'outdoor', -17)


# ---------------------------------------------------------------- continuous movement

@sound('swim_loop', 'foley', loop=True, offset=-2)
def swim_loop(r):
    d = 4.8
    y = Tape(d, loop=True)
    for k in range(4):                                                                     # left, right, left, right
        at, side = k * 1.2, k % 2
        e = swell(1.15, .38, 1.6, 1.7) * r.uniform(.85, 1.05)
        f = curve(1.15, (0, 380), (.45, 900 + 120 * side), (1.15, 420), shape='exp')
        pull = svf(noise(N(1.15), r, -2.5), f, .8, 'bp') * e
        y.add(rms1(pull), at, .30)
        y.add(norm(bubbles(1.15, 260 * e ** 1.5 + 1, r, 300, 2600, rise=.22, big=.6, heavy=.7)), at, .75)
        y.add(bloop(r.uniform(210, 260), 520, .13, 1.4, .02, .04, .2), at + .40 + .03 * side, .26)
        for j in range(3):
            y.add(drip(r, r.uniform(900, 2200), .4), at + .62 + .13 * j + r.uniform(0, .05), .13)
    y.add(rms1(running(d, r, 240, 420, 2600, 4, .05)), 0, .06)
    return y.x


@sound('superrun_loop', 'foley', loop=True)
def superrun_loop(r):
    steps, d = 26, 26 / 9.75
    y = Tape(d, loop=True)
    for k in range(steps):
        hi = k % 2
        name = ('Low', 'High')[hi]
        a = r.uniform(.8, 1) * (1.12 if k % 4 == 0 else 1)
        y.add(lp(vsco(f'VSCO 1 Percussion/drums/other/Bongos/{name}Bongo{1 + (k // 2) % 2}.wav', r.uniform(-.5, .5) - 2,
                      .11), 1700), k / 9.75, .5 * a)
        y.add(rms1(rustle(.09, hit(.09, .003, .07), r, 1700, 7500, 1500, dry=.4)), k / 9.75, .055 * a)
    beat = .62 + .38 * np.cos(2 * np.pi * 9.75 * T(d)) ** 2
    rush, _ = wind(d, r, 700, 1700, .8, 1.0, -2.5, .35)
    y.add(rush * beat, 0, .13)
    for t0 in scatter(np.full(N(d), 9.0), r):                                              # sun sparks
        y.add(glock(r.choice([86, 90, 93, 98]), .35, .3), t0, .035)
    return y.x


@sound('glide_loop', 'foley', loop=True)
def glide_loop(r):
    """Inside a big soap bubble: the wind is outside, and the skin hums."""
    d = 6.0
    t = T(d)
    n = len(t)
    air, g = wind(d, r, 300, 760, .5, 1.1, -3, .4)
    wob = 1 + .010 * np.sin(2 * np.pi * 15 / d * t) + .006 * np.sin(2 * np.pi * 7 / d * t + 1)
    skin = np.zeros(n)
    for f, a, m in ((146.83, 1, 12), (220.0, .7, 17), (293.66, .38, 21), (440.0, .20, 25), (587.3, .08, 14)):
        ph = 2 * np.pi * np.cumsum(round(f * d) / d * wob) / SR
        ph += (round(ph[-1] / (2 * np.pi)) * 2 * np.pi - ph[-1]) * np.arange(n) / n
        skin += a * np.sin(ph) * (.6 + .4 * np.sin(2 * np.pi * m / d * t + f))
    film = circ(lambda x: svf(x, np.tile(1500 + 500 * np.sin(2 * np.pi * 9 / d * t), 2), 7, 'bp'), noise(n, r, -1))
    small = bubbles(d, 7, r, 420, 1500, rise=.3, big=.4, heavy=.5, ring=1.4, loop=True)
    return space(rms1(skin) + .55 * air + .05 * rms1(film) + .16 * rms1(small), 'near', -16, loop=True)


@sound('slide_loop', 'foley', loop=True)
def slide_loop(r):
    """A sledge without a sledge: snow and seat, and a hill that is not quite even."""
    d = 4.0
    n = N(d)
    g = np.clip(.8 + .30 * wander(n, 3, r, True), .3, 1.6)
    x = noise(n, r, -2.4, 60, 12000)
    scrape = circ(lambda v: svf(v, np.tile(520 + 620 * g, 2), .7, 'bp'), x) * g
    bumps = np.clip(1 + .9 * wander(n, 10, r, True), .05, 3)
    rumble = circ(lambda v: bp(v, 90, 380), noise(n, r, -2.5)) * bumps
    grit = dust(d, 2600 * g ** 2, r, 1500, 6000, (.6, 1.8), .5, loop=True)
    return rms1(scrape) + .75 * rms1(rumble) + .26 * rms1(grit)


@sound('cloth_flap', 'foley')
def cloth_flap(r):
    """A raincoat that the wind takes hold of: fwap, fwap-fwp."""
    y = Tape(.6)
    for at, a, m in ((0, .9, .15), (.135, 1, .13), (.25, .55, .12)):
        f = curve(m, (0, 260), (m * .35, 1250 * a), (m, 320), shape='exp')
        roll = svf(noise(N(m), r, -2.5, 60, 10000), f, .8, 'bp') * swell(m, .33, 1.4, 1.6)
        y.add(rms1(roll), at, .55 * a)
        y.add(thump(r.uniform(105, 130), .1, .4, .045), at + m * .3, .28 * a)
        y.add(cloth(m, r, swell(m, .3), 1200), at, .16 * a)
    return space(y.x, 'near', -16)


# ---------------------------------------------------------------- bounce

@sound('bounce', 'foley', 3, offset=3)
def bounce(r, i):
    """A mushroom cap is a drum that throws you: slap, a deep note that wobbles like jelly, and up you go."""
    f = (hz('D3'), hz('F#3'), hz('A3'))[i - 1]
    d = .85
    t = T(d)
    vib = 13.5 * np.exp(-t * .9)
    wob = 1 + .16 * np.exp(-t / .17) * np.sin(2 * np.pi * np.cumsum(vib) / SR + 2.6)
    dive = 1 - .42 * np.exp(-t / .028)                                                     # pressed down, then released
    p = 2 * np.pi * np.cumsum(f * wob * dive) / SR
    e = curve(d, (0, 0), (.006, 1), (.09, .85), (.4, .28), (d, 0))
    skin = np.sin(p + .9 * np.exp(-t / .12) * np.sin(p)) + .28 * np.sin(2 * p) + .12 * np.sin(3 * p)
    boing = svf(warm(skin, 1.8), 480 + 1500 * np.exp(-t / .10) * (1 + .5 * np.sin(2 * np.pi * vib * t)), .9, 'lp')
    up = whoosh(.34, curve(.34, (0, 420), (.34, 2500), shape='exp'), r, 1.6, swell(.34, .45, 1.5, 1.4))
    y = mix((boing * e, .95), (strike('rubber', f * 2.5, .1, r, .003), .5), (thump(f * .55, .2, .8, .11), .55),
            (rms1(up), .085, .05), (bloop(f * 2, f * 4.6, .15, 1.6, .02, .03, .2), .22, .045))
    return space(y, 'near', -17)
