"""The animals in Mormor's shop: what they say, and how one looks after them."""
from kit import *


@sound('rabbit_munch', 'foley', 3)
def rabbit_munch(r, i):
    """Four or five bites a second, very concentrated."""
    y = Tape(1.5)
    at = .004
    for k in range((6, 5, 7)[i - 1]):
        d = r.uniform(.075, .105)
        a = (1, .8, .9, .7, .85, .6, .5)[k]
        bite = crunch(d, r, 2400, 1500, 7000, shape=swell(d, .16, .8, 2))
        y.add(bite * swell(d, .16, .8, 2), at, a)
        y.add(strike('marimba', r.uniform(900, 1300), .03, r, .0004, .1), at + .004, .7 * a)        # teeth
        y.add(thump(r.uniform(230, 280), .06, .3, .035), at, .8 * a)
        m = .07
        chew = svf(noise(N(m), r, -2.5), curve(m, (0, 700), (m / 2, 1500), (m, 800)), 2.2, 'bp') * swell(m, .5)
        y.add(rms1(chew), at + d * .8, .22 * a)
        at += r.uniform(.165, .215) + (.16 if (i == 2 and k == 2) else 0)
    return space(y.x, 'near', -18)


@sound('rabbit_squeak', 'voice', offset=-2)
def rabbit_squeak(r):
    y = Tape(.4)
    kw = dict(scale=2.0, oq=.7, tilt=3600, breath=.10, jitter=.01, shimmer=.04)
    for at, d, f, a in ((0, .09, 900, .7), (.13, .16, 1120, 1)):
        x = voice(glide(d, (0, f * .8), (d * .35, f * 1.25), (d, f * .95)), [(0, 'm'), (d * .3, 'i'), (d, 'y')], r,
                  amp=curve(d, (0, 0), (.012, .8), (d * .4, 1), (d, 0)), **kw)
        y.add(rms1(x), at, a)
        y.add(breathe(.05, [(0, 'i')], r, 1.8, hit(.05, .006, .05)), at, .06)
    return space(y.x, 'near', -16)


@sound('burp', 'voice', offset=-3)
def burp(r):
    """A whole carrot in a small rabbit: "bøp". It surprises the rabbit most of all."""
    y = Tape(.5)
    d = .20
    x = voice(glide(d, (0, 190), (.05, 250), (d, 150)), [(0, 'ø'), (.10, 'å'), (d, 'ø')], r, 1.7,
              curve(d, (0, 0), (.008, 1), (.12, .85), (d, 0)), .30, 3400, .10, .04, .22, .35, growl=.55, growl_hz=38)
    y.add(rms1(x), 0, 1).add(click(r, 700, .004), 0, .5)
    y.add(breathe(.12, [(0, 'ø'), (.12, 'u')], r, 1.7, hit(.12, .02, .08)), .19, .10)
    return space(y.x, 'near', -16)


@sound('sniff', 'voice', offset=-4)
def sniff(r):
    """A dog's nose, much too close to the microphone."""
    y = Tape(1.2)
    for at, d, a in ((0, .085, .8), (.14, .08, .9), (.27, .10, 1), (.62, .09, .9), (.76, .15, 1)):
        y.add(breathe(d, [(0, 'i'), (d, 'e')], r, 1.1, swell(d, .3), -.6), at, a)
        y.add(thump(r.uniform(120, 150), .05, .3, .03), at, .25 * a)
    return space(y.x, 'near', -14)


@sound('fluff', 'voice', 3, offset=-5)
def fluff(r, i):
    """A dust bunny: a very small voice inside a lot of wool."""
    y = Tape(.5)
    kw = dict(scale=2.3, oq=.8, tilt=2200, breath=.30, jitter=.012, shimmer=.05)
    notes = (((0, .10, 1150, .7, 1.35),),                                                   # "mip!"
             ((0, .20, 720, .8, 1.5),),                                                     # "mu?"
             ((0, .09, 880, .7, 1.1), (.12, .09, 988, .8, 1.1), (.24, .22, 1175, 1, .92)))[i - 1]  # "mi-mi-miii"
    for at, d, f, a, to in notes:
        x = voice(glide(d, (0, f * .9), (d * .4, f), (d, f * to)), [(0, 'm'), (d * .35, 'y'), (d, 'i' if i != 2 else 'u')], r,
                  amp=curve(d, (0, 0), (.015, .8), (d * .5, 1), (d, 0)), **kw)
        y.add(rms1(x), at, a)
        y.add(breathe(d, [(0, 'y')], r, 2.2, swell(d, .4)), at, .12 * a)
    return space(shelf(y.x, 5200, -7), 'near', -15)


@sound('cat_meow', 'voice', 2)
def cat_meow(r, i):
    kw = dict(scale=1.5, oq=.58, tilt=4200, breath=.05, jitter=.007, shimmer=.04, extra=.04)
    if i == 1:      # "miaaauv"
        d = .82
        x = voice(glide(d, (0, 470), (.14, 690), (.36, 640), (.60, 530), (d, 400)),
                  [(0, 'm'), (.09, 'i'), (.22, 'æ'), (.42, 'a'), (.64, 'å'), (d, 'u')], r,
                  amp=curve(d, (0, 0), (.05, .45), (.18, 1), (.45, .9), (.68, .45), (d, 0)), **kw)
        return space(x, 'room', -17)
    d = .62         # "mrrr-iau?"
    t = T(d)
    roll = 1 - .8 * (t < .20) * (.5 + .5 * np.sin(2 * np.pi * 27 * t))
    x = voice(glide(d, (0, 380), (.18, 430), (.34, 720), (.48, 660), (d, 760)),
              [(0, 'm'), (.18, 'm'), (.28, 'i'), (.42, 'æ'), (d, 'u')], r,
              amp=curve(d, (0, 0), (.03, .6), (.18, .6), (.32, 1), (.48, .7), (d, 0)), **kw) * roll
    return space(x, 'room', -17)


@sound('cat_purr_loop', 'voice', loop=True, offset=-3)
def cat_purr_loop(r):
    return purr(5.6, r, 26, 24, 2)


def bark(r, d, f, a=1.0, scale=1.12):
    """A push from the chest, mouth open and shut again."""
    x = voice(glide(d, (0, f * .55), (d * .16, f * 1.15), (d * .4, f), (d, f * .5)),
              [(0, 'w'), (d * .22, 'a'), (d * .55, 'å'), (d, 'w')], r, scale,
              curve(d, (0, 0), (.008, .8), (d * .25, 1), (d * .55, .6), (d, 0)),
              oq=.42, tilt=4200, breath=.30, jitter=.035, shimmer=.12, sub=.12, growl=.3, growl_hz=70, extra=.10)
    puff_ = breathe(d, [(0, 'a')], r, scale, hit(d, .004, d * .7), -2)
    return mix((rms1(x), a), (puff_, .22 * a), (thump(150, d, .8, .09), .8 * a))


@sound('dog_bark', 'voice', 3)
def dog_bark(r, i):
    y = Tape(.3)
    if i == 1:
        y.add(bark(r, .22, 560))
    elif i == 2:
        y.add(bark(r, .19, 590)).add(bark(r, .22, 540), .27, .9)
    else:           # so glad that it lifts from the ground
        y.add(bark(r, .13, 700, .8, 1.25)).add(bark(r, .13, 740, .85, 1.25), .17).add(bark(r, .21, 640, 1, 1.18), .36)
    return space(warm(norm(y.x), 1.6), 'near', -14)


@sound('dog_pant_loop', 'voice', loop=True, offset=-3)
def dog_pant_loop(r):
    d, n = 4.4, 15
    y = Tape(d, loop=True)
    for k in range(n):
        at = d * (k + .10 * r.uniform(-1, 1)) / n
        a = 1 + .25 * r.normal() * .6
        out, in_ = .165, .11
        y.add(breathe(out, [(0, 'a'), (out, 'ə')], r, 1.15, swell(out, .28, 1.0, 1.7), -2.2), at, a)
        y.add(breathe(in_, [(0, 'e'), (in_, 'ə')], r, 1.25, swell(in_, .6, 1.2, 1.0), -1.2), at + .175, .34 * a)
        y.add(thump(210, .06, .2, .04), at, .16)
        if r.random() < .55:                                                                # a wet tongue
            y.add(drip(r, r.uniform(700, 1500), .3, .004), at + r.uniform(.02, .2), .35)
    return y.x


def wheek(r, d, f1, f2):
    """Starts low, tears itself loose and shoots up."""
    f = glide(d, (0, f1), (d * .30, f1 * 1.18), (d * .52, (f1 * f2) ** .5), (d * .84, f2), (d, f2 * .80))
    p = 2 * np.pi * np.cumsum(f * (1 + .012 * wander(N(d), 45, r))) / SR
    y = sum(a * np.sin((k + 1) * p + k) for k, a in enumerate((1, .62, .50, .30, .20, .13, .08)) if (k + 1) * f2 < 19000)
    y = y * (1 + .35 * np.sin(2 * np.pi * 38 * T(d)) * curve(d, (0, 1), (d * .5, .2), (d, 0)))
    y = shelf(bell(y, 2100, 4, .7), 6000, -6)
    air = svf(noise(N(d), r), f * 1.5, 1.5, 'bp')
    e = curve(d, (0, 0), (.02, .35), (d * .45, .55), (d * .78, 1), (d, 0))
    return (rms1(y) + .10 * rms1(air)) * e


@sound('guinea_wheek', 'voice', 3)
def guinea_wheek(r, i):
    notes = ([(0, .30, 560, 1900), (.38, .36, 620, 2350)],
             [(0, .20, 620, 1700), (.25, .22, 680, 2000), (.52, .36, 720, 2600)],
             [(0, .52, 520, 2450)])[i - 1]
    y = Tape(.4)
    for at, d, a, b in notes:
        y.add(wheek(r, d, a, b), at)
    return space(y.x, 'near', -15)


def squawk(r, d, pts, path, **kw):
    f = glide(d, *pts)
    y = voice(f, path, r, 1.75, curve(d, (0, 0), (.012, 1), (d * .7, .85), (d, 0)), oq=.4, tilt=6500, breath=.45,
              jitter=.05, shimmer=.25, sub=.45, growl=.55, growl_hz=88, extra=.12, **kw)
    return rms1(y)


@sound('parrot_squawk', 'voice', 2)
def parrot_squawk(r, i):
    y = Tape(.4)
    if i == 1:      # "KRAAA-ah"
        y.add(click(r, 1900, .005), 0, .5)
        y.add(squawk(r, .44, [(0, 900), (.06, 1320), (.25, 1180), (.44, 700)], [(0, 'ə'), (.08, 'a'), (.44, 'æ')]), .012)
    else:           # "krk - KRIÅ?" - it almost said a word
        y.add(squawk(r, .10, [(0, 800), (.05, 1050), (.1, 760)], [(0, 'e'), (.1, 'a')]), 0, .7)
        y.add(squawk(r, .36, [(0, 950), (.10, 1500), (.20, 1150), (.36, 1420)], [(0, 'e'), (.12, 'i'), (.22, 'a'), (.36, 'å')]),
              .17)
    y = shelf(y.x, 5500, -5)
    return space(y, 'room', -15)


# ---------------------------------------------------------------- looking after them

@sound('scrub', 'foley', 3, offset=1)
def scrub(r, i):
    """A wet brush, there and back and there."""
    y = Tape(1.0)
    at = 0.0
    for k in range(3):
        d = (.21, .24, .19)[(k + i) % 3]
        way = 1 if (k + i) % 2 else -1
        n = N(d)
        e = swell(d, .40, 1.0, 1.3)
        f = curve(d, (0, 1500 if way > 0 else 2400), (d, 2400 if way > 0 else 1500), shape='exp')
        hairs = svf(noise(n, r, -1.5), f, .8, 'bp') * np.clip(1 + 1.1 * wander(n, 230, r), 0, 3)
        foam = bubbles(d, 900 * e + 1, r, 900, 5200, rise=.2, big=.25, heavy=.7)
        slosh = svf(noise(n, r, -3), f * .30, 2, 'bp')
        y.add(rms1(hairs) * e, at, .55).add(norm(foam), at, .30).add(rms1(slosh) * e, at, .40)
        at += d * .93
    for k in range(3):
        y.add(drip(r, r.uniform(700, 1700), .4), at + .03 + .06 * k, .035)
    return space(y.x, 'near', -18)


@sound('water_pour', 'foley', offset=2)
def water_pour(r):
    """The higher the water stands, the higher it sings."""
    d = 2.3
    n = N(d)
    e = curve(d, (0, 0), (.06, 1), (1.65, .9), (1.95, .25), (d, 0))
    pipe = curve(d, (0, 380), (1.9, 1050), (d, 1150), shape='exp')
    stream = noise(n, r, -1.5, 200, 12000) * np.clip(1 + .6 * wander(n, 26, r), .1, 3) * e
    y = rms1(svf(stream, pipe, 5, 'bp')) + .5 * rms1(svf(stream, pipe * 2.9, 5, 'bp')) + .40 * rms1(hp(stream, 2500))
    glug = bubbles(d, 220 * e + .3, r, 350, 2600, rise=.18, big=.55, heavy=.8)
    x = Tape(d + .5)
    x.add(y * np.clip(e, 0, 1), 0, .16).add(rms1(glug), 0, .30)
    for at, f in ((2.06, 900), (2.26, 1150), (2.52, 1010)):
        x.add(drip(r, f, .5), at, .15)
    return space(x.x, 'near', -14)


@sound('ball_bounce', 'foley', offset=1)
def ball_bounce(r):
    """Hollow rubber: dunk, and a little ringing air inside."""
    d = .42
    b = 1 + .22 * np.exp(-T(d) / .02)
    skin = ring(d, [168, 262], [.16, .10], [1, .5], b)
    air = ring(d, [612, 968, 1490], [.20, .12, .06], [.42, .22, .10], 1 + .03 * np.exp(-T(d) / .04))
    slap = puff(.09, r, (2200, 400), .001)
    return space(mix((skin, 1), (air, .8), (slap, .28), (thump(86, .2, .6, .11), .55)), 'near', -14)


@sound('rummage', 'foley', offset=1)
def rummage(r):
    """A dog looking for a ball where the pots and pans live. A lid takes its time to lie down."""
    y = Tape(2.2)
    for k in range(11):
        at = .02 + .068 * k + r.uniform(-.02, .02)
        kind, f, q = (('plank', 310, 1), ('can', 520, .5), ('box', 420, 1), ('plank', 470, 1), ('can', 830, .4))[k % 5]
        y.add(strike(kind, f * r.uniform(.85, 1.2), .3, r, .0008, q), at, r.uniform(.4, 1))
        y.add(thump(r.uniform(95, 150), .12, .5, .07), at, r.uniform(.3, .7))
        if k % 3 == 1:
            y.add(crunch(.10, r, 900, 500, 3000), at + .02, .16)
    at, gap = .80, .15
    while gap > .016:
        y.add(strike('plate', 640, .35, r, .0006, .16, 1.0), at, .30 + gap)
        at, gap = at + gap, gap * .87
    y.add(strike('plate', 640, .5, r, .001, .3, 1.2), at + .02, .35)
    return space(y.x, 'near', -15)


@sound('rubber_duck', 'voice', offset=-3)
def rubber_duck(r):
    """Pressed: "kvi-iik". Air through a small reed, and the reed again when the air comes back."""
    y = Tape(.5)
    for at, d, f, a in ((0, .11, (980, 1480, 1300), 1), (.15, .13, (760, 1050, 880), .55)):
        x = voice(glide(d, (0, f[0]), (d * .35, f[1]), (d, f[2])), [(0, 'i'), (d, 'e')], r, 2.2,
                  hit(d, .006, .5) * curve(d, (0, 1), (d * .8, .9), (d, 0)), .22, 5200, .12, .01, .04, extra=.3)
        y.add(rms1(x), at, a)
        y.add(breathe(d, [(0, 'i'), (d, 'e')], r, 2.2, swell(d, .3)), at, .18 * a)
    return space(y.x, 'near', -16)


@sound('heart_pop', 'magic', offset=-1)
def heart_pop(r):
    """Somebody loves you."""
    y = Tape(1.1)
    y.add(bloop(330, 1040, .055, 1.1, .003, .012, .25), 0, .9)
    y.add(click(r, 1700, .004), .045, .25)
    y.add(bloop(520, 900, .05, 1.1, .003, .012, .2), .085, .5)
    for k, (m, a) in enumerate(((86, .5), (90, .55), (93, .5))):
        y.add(glock(m, 1.0, .8), .075 + .055 * k, a)
        y.add(marimba(m - 12, .4, .3), .075 + .055 * k, .28)
    y.add(shimmer_(r), .22, .06)
    return space(y.x, 'magic', -17)


def shimmer_(r):
    y = Tape(.8)
    for at in np.sort(r.uniform(0, .35, 6)):
        y.add(glock(int(r.choice((98, 100, 102, 105))), .5, .45), at, r.uniform(.4, 1))
    return y.x


@sound('lick', 'foley', 2)
def lick(r, i):
    """A tongue all the way up one side of an ice cream."""
    d = (.36, .30)[i - 1]
    y = Tape(.7)
    # Wet and narrow, sliding upwards, with small smacks of a tongue letting go
    wet = svf(noise(N(d), r, -1.5), curve(d, (0, 520), (d * .55, 1250), (d, 2300)), 3.2, 'bp') * swell(d, .62, 1.4, 1.8)
    y.add(rms1(wet), .01, .5)
    y.add(rms1(svf(noise(N(d), r, -2.0), curve(d, (0, 300), (d, 900)), 2.4, 'bp') * swell(d, .5)), .01, .35)
    for k in range(7):
        y.add(click(r, r.uniform(1100, 2600), .006, 2.2), .03 + d * (k + r.uniform(0, .7)) / 7, r.uniform(.1, .26))
    y.add(thump((520, 600)[i - 1], .07, 1.7, .03), d * .96, .75)
    y.add(click(r, 1700, .008, 1.6), d * .96, .6)
    return space(y.x, 'near', -18)


@sound('bite', 'foley', 3)
def bite(r, i):
    """Teeth through the skin of an apple: a crack, wet crumbs, and two or three chews behind closed lips."""
    y = Tape(1.15)
    d = (.13, .11, .15)[i - 1]
    crack = crunch(d, r, 3600, 1700, 9000, shape=swell(d, .05, .5, 3.2))
    y.add(crack * swell(d, .05, .5, 3.2), .004, 1)
    y.add(strike('box', (880, 990, 810)[i - 1], .04, r, .0004, .4), .004, .55)
    y.add(thump((240, 265, 225)[i - 1], .06, .4, .035), .004, .8)
    juice = svf(noise(N(.12), r, -1.5), curve(.12, (0, 900), (.05, 2300), (.12, 1300)), 2.6, 'bp') * swell(.12, .3)
    y.add(rms1(juice), .05, .34)
    at = d + .16
    for k in range((3, 2, 3)[i - 1]):
        m = r.uniform(.09, .12)
        soft = crunch(m, r, 1500, 700, 3600, shape=swell(m, .35))
        y.add(soft * swell(m, .35), at, (.34, .27, .2)[k])
        y.add(thump(r.uniform(180, 220), .05, .3, .04), at, .2)
        at += r.uniform(.17, .21)
    return space(y.x, 'near', -18)


@sound('squish', 'foley', 2)
def squish(r, i):
    """A berry between tongue and gum: no crack, only juice."""
    y = Tape(.75)
    d = (.17, .14)[i - 1]
    wet = svf(noise(N(d), r, -1.8), curve(d, (0, (420, 520)[i - 1]), (d * .5, 1700), (d, 700)), 3.4, 'bp') * swell(d, .35, 1.2, 1.6)
    y.add(rms1(wet), .004, .8).add(click(r, 1500, .007, 1.8), .004, .5)
    y.add(thump((310, 360)[i - 1], .07, 1.4, .04), .01, .7)
    for k in range(5):
        y.add(click(r, r.uniform(900, 2200), .006, 2.2), .02 + d * (k + r.uniform(0, .7)) / 5, r.uniform(.12, .3))
    for k, at in enumerate((.29, .46)):
        chew = svf(noise(N(.08), r, -2.2), curve(.08, (0, 500), (.04, 1200), (.08, 600)), 2.4, 'bp') * swell(.08, .5)
        y.add(rms1(chew), at, (.3, .2)[k]).add(click(r, 1200, .006, 2), at + .03, .14)
    return space(y.x, 'near', -18)


@sound('spit', 'voice', offset=-2)
def spit(r):
    """Pt-fuit! A cherry stone on its way to a new record."""
    y = Tape(.75)
    y.add(click(r, 900, .006, 1.6), .004, 1).add(thump(260, .04, .6, .025), .004, .7)
    y.add(rms1(breathe(.10, [(0, 'u'), (.1, 'y')], r, 1.8, hit(.10, .004, .05))), .006, .55)
    d = .34
    t = T(d)
    whistle = np.sin(2 * np.pi * np.cumsum(curve(d, (0, 1500), (.08, 2500), (d, 1150))) / SR) * swell(d, .2, .8, 1.6)
    y.add(whistle, .05, .16)
    y.add(strike('marimba', 1500, .03, r, .0004, .1), .05 + d, .35).add(strike('marimba', 1700, .03, r, .0004, .1), .05 + d + .09, .18)
    return space(y.x, 'outdoor', -17)


@sound('cone', 'foley')
def cone(r):
    """The last bit: three crisp bites of a waffle."""
    y = Tape(1.5)
    at = .004
    for k, d in enumerate((.20, .16, .22)):
        bite = crunch(d, r, 3200, 1300, 6500, shape=swell(d, .1, .7, 2.4))
        y.add(bite * swell(d, .1, .7, 2.4), at, (1, .8, .95)[k])
        y.add(strike('box', r.uniform(700, 1000), .05, r, .0006, .4), at + .003, .5)
        y.add(thump(210, .07, .3, .04), at, .8)
        at += d + r.uniform(.13, .17)
    return space(y.x, 'near', -18)
