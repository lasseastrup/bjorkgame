"""Seven monsters, seven throats. And one gentleman whose voice comes out of the other end."""
from kit import *


def say(r, d, pitch, path, amp, scale=1.7, **kw):
    """One syllable. pitch: [(s, Hz)...], path: [(s, vowel)...], amp: [(s, level)...]"""
    y = voice(glide(d, *pitch), path, r, scale=scale, amp=curve(d, *amp), **kw)
    return rms1(y)


# ---------------------------------------------------------------- Muffin: small, round, astonished

MUFFIN = dict(scale=1.62, oq=.50, tilt=4700, breath=.05, jitter=.006, shimmer=.03)


def lamp(midi, dur=.5):
    """The little lamp on Muffin's antenna rings along."""
    return glock(midi, dur, .4)


@sound('muffin_chirp', 'voice', 5)
def muffin_chirp(r, i):
    y = Tape(.1)
    if i == 1:      # "mui?"
        y.add(say(r, .36, [(0, 410), (.09, 385), (.24, 620), (.36, 735)], [(0, 'm'), (.07, 'u'), (.17, 'u'), (.30, 'i')],
                  [(0, 0), (.03, .6), (.10, 1), (.27, .8), (.36, 0)], **MUFFIN))
        y.add(lamp(93), .27, .045)
    elif i == 2:    # "mip-mip!"
        for at, k in ((0, 1.0), (.155, 1.13)):
            y.add(say(r, .13, [(0, 640 * k), (.05, 940 * k), (.13, 800 * k)], [(0, 'm'), (.025, 'i'), (.13, 'i')],
                      [(0, 0), (.02, .7), (.05, 1), (.095, .8), (.13, 0)], **MUFFIN), at)
        y.add(lamp(98), .19, .035)
    elif i == 3:    # a rolled "prrrui"
        d = .56
        t = T(d)
        roll = 1 - .75 * (t < .30) * (.5 + .5 * np.sin(2 * np.pi * 25 * t)) ** 1.5
        x = say(r, d, [(0, 430), (.28, 520), (.42, 800), (d, 700)], [(0, 'r'), (.28, 'u'), (.42, 'i'), (d, 'u')],
                [(0, 0), (.02, .8), (.30, .9), (.42, 1), (d, 0)], **MUFFIN)
        y.add(x * roll).add(lamp(90), .40, .035)
    elif i == 4:    # "uuuh!" - something wonderful
        y.add(say(r, .62, [(0, 440), (.12, 480), (.30, 655), (.62, 465)], [(0, 'u'), (.25, 'o'), (.40, 'å'), (.62, 'u')],
                  [(0, 0), (.05, .7), (.28, 1), (.45, .75), (.62, 0)], **{**MUFFIN, 'vibrato': (6.5, .018), 'breath': .08}))
        y.add(lamp(86), .28, .035).add(lamp(93), .36, .025)
    else:           # "hihi-mu"
        for at, f in ((0, 880), (.125, 960)):
            y.add(breathe(.035, [(0, 'i')], r, 1.6, hit(.035, .008, .06)), at, .10)
            y.add(say(r, .10, [(0, f), (.04, f * 1.12), (.10, f * .92)], [(0, 'i')],
                      [(0, 0), (.02, 1), (.06, .8), (.10, 0)], **MUFFIN), at + .02, .9)
        y.add(say(r, .30, [(0, 640), (.09, 760), (.30, 520)], [(0, 'm'), (.06, 'u'), (.3, 'u')],
                  [(0, 0), (.04, .8), (.12, 1), (.30, 0)], **MUFFIN), .27)
        y.add(lamp(90), .33, .035)
    return space(y.x, 'near', -18)


@sound('muffin_munch', 'voice', offset=-1)
def muffin_munch(r):
    """nom, nom, nom, mmm"""
    y = Tape(1.5)
    for k in range(4):
        at = .02 + .235 * k + r.normal(0, .008)
        d = .20
        crumb = dust(d, 900 * swell(d, .18, .8, 2.2) + 1, r, 900, 5200, (.6, 1.8), .9)
        squash = svf(noise(N(d), r, -2.5), curve(d, (0, 700), (.07, 1500), (d, 600)), 1.6, 'bp') * swell(d, .3, 1, 1.6)
        y.add(rms1(crumb), at, .16).add(rms1(squash), at, .22).add(thump(170, .1, .3, .06), at, .28)
        y.add(say(r, .19, [(0, 520), (.07, 600 + 25 * k), (.19, 470)], [(0, 'm'), (.05, 'æ'), (.10, 'å'), (.17, 'm')],
                  [(0, 0), (.03, .7), (.08, 1), (.19, 0)], **MUFFIN), at + .015, .42)
    y.add(say(r, .5, [(0, 520), (.2, 690), (.5, 500)], [(0, 'm')], [(0, 0), (.08, 1), (.3, .8), (.5, 0)],
              **{**MUFFIN, 'vibrato': (6, .02)}), 1.0, .6)
    return space(y.x, 'near', -18)


# ---------------------------------------------------------------- Mos: cannot hide, because he laughs

def laugh(r, notes, vowel, scale, gap, h=.35, first=0.0, **kw):
    """Laughing is breathing out in portions: h - vowel - h - vowel."""
    y = Tape(.1)
    at = first
    for k, (f, a) in enumerate(notes):
        d = gap * r.uniform(.50, .58)
        hd = gap * .5
        y.add(breathe(hd, [(0, vowel)], r, scale, swell(hd, .55, 1.2, 1.2)), at, h * .22 * a)
        y.add(say(r, d, [(0, f * 1.02), (d * .35, f * 1.10), (d, f * .84)], [(0, vowel)],
                  [(0, 0), (d * .22, 1), (d * .6, .65), (d, 0)], scale=scale, **kw), at + hd * .55, a)
        at += gap * r.uniform(.94, 1.08)
    return y, at


@sound('mos_giggle', 'voice', 4)
def mos_giggle(r, i):
    kw = dict(oq=.62, tilt=2300, breath=.10, jitter=.012, shimmer=.06)
    if i == 1:      # "hø hø hø hø hø"
        y, _ = laugh(r, [(232, .8), (262, 1), (250, .95), (236, .8), (214, .65), (196, .45)], 'ø', 1.05, .205, .4, **kw)
    elif i == 2:    # mouth shut, shoulders shaking, and then it escapes through the nose
        y, at = laugh(r, [(250, .6), (276, .75), (290, .9), (300, .95)], 'm', 1.05, .175, .7, **kw)
        n = .20
        snort = resonate(slips(n, curve(n, (0, 62), (n, 95)), r, .2, .4) + .02 * noise(N(n), r), [420, 1150, 2400], 3, [1, .8, .5])
        y.add(rms1(snort) * swell(n, .25, 1, 1.4), at, .55)
        z, _ = laugh(r, [(320, 1), (285, .8), (240, .55)], 'ø', 1.05, .17, .4, **kw)
        y.add(z.x, at + .19)
    elif i == 3:    # "hihihihi"
        y, _ = laugh(r, [(330, .7), (372, .9), (392, 1), (380, .95), (352, .85), (330, .7), (300, .5)], 'i', 1.12, .148, .5,
                     **{**kw, 'oq': .7})
    else:           # a big slow one that runs out of air
        y, at = laugh(r, [(205, 1), (222, 1)], 'å', .98, .30, .4, **kw)
        z, at2 = laugh(r, [(236, .95), (228, .85), (212, .7), (196, .5), (182, .35)], 'ø', .98, .19, .5, **kw)
        y.add(z.x, at)
        y.add(breathe(.4, [(0, 'ø'), (.4, 'u')], r, 1.0, swell(.4, .25, 1, 1.6)), at + at2, .06)
    return space(y.x, 'near', -17)


@sound('bush_rustle', 'foley', 3, offset=1)
def bush_rustle(r, i):
    d = (.75, .95, .60)[i - 1]
    shakes = ([(.10, 1), (.30, .8), (.47, .55)], [(.08, .7), (.25, 1), (.44, .9), (.66, .5)], [(.09, 1), (.27, .6)])[i - 1]
    t = T(d)
    e = sum(a * np.exp(-.5 * ((t - at) / .055) ** 2) for at, a in shakes) + .10 * swell(d, .3, 1, 1.5)
    swish = shelf(rustle(d, e, r, 1500, 9000, 4200, dry=0, body_f=1000), 2500, 5)
    mass = bp(noise(N(d), r, -3), 220, 1100) * e ** 1.4
    return space(rms1(swish) + .16 * rms1(mass), 'outdoor', -18)


# ---------------------------------------------------------------- Boble: talks under water, trails off mid-sen...

def blub(r, d, f0, f1, vowels, level=1.0):
    """A syllable said into a glass of water: the voice, dulled, and the bubble it blows."""
    v = say(r, d, [(0, f0), (d * .45, (f0 * f1) ** .5 * 1.05), (d, f1)], vowels, [(0, 0), (d * .2, 1), (d * .65, .8), (d, 0)],
            scale=1.4, oq=.72, tilt=1600, breath=.03)
    b = bloop(f0 * .92, f1 * 1.7, d * .8, 1.6, .010, .03, .18, .2)
    fizz = bubbles(d + .1, 90 * swell(d + .1, .6, 1.5, 1.5) + 1, r, 600, 2800, rise=.3, big=.4, heavy=.6)
    return mix((lp(v, 1500), .55 * level), (b, .75 * level), (norm(fizz), .22 * level, .02))


@sound('boble_blub', 'voice', 4)
def boble_blub(r, i):
    y = Tape(.2)
    if i == 1:
        y.add(blub(r, .24, 250, 470, [(0, 'm'), (.05, 'u'), (.20, 'o')]))
    elif i == 2:
        y.add(blub(r, .17, 300, 400, [(0, 'm'), (.04, 'u')])).add(blub(r, .24, 330, 560, [(0, 'm'), (.05, 'u'), (.2, 'i')]), .20)
    elif i == 3:    # a long thought that floats away ...
        y.add(blub(r, .52, 300, 390, [(0, 'm'), (.08, 'u'), (.3, 'o'), (.5, 'u')]))
        for k, (at, f) in enumerate(((.56, 420), (.71, 520), (.88, 660), (1.08, 820))):
            y.add(bloop(f, f * 1.9, .07, 1.5, .006, .015, .1), at, .34 * .72 ** k)
    else:
        for at, a, b in ((0, 360, 480), (.12, 400, 540), (.24, 330, 420)):
            y.add(blub(r, .12, a, b, [(0, 'm'), (.03, 'i'), (.1, 'u')]), at)
        y.add(blub(r, .22, 270, 380, [(0, 'm'), (.05, 'u')]), .38)
    return space(y.x, 'near', -14)


# ---------------------------------------------------------------- Sol: gone before you heard him

@sound('sol_dash', 'voice', 2)
def sol_dash(r, i):
    d = (.55, .62)[i - 1]
    y = Tape(d)
    up = i == 1
    f = curve(d, (0, 500), (.16, 1500), (d, 3600), shape='exp') if up else curve(d, (0, 3200), (.2, 1700), (d, 420), shape='exp')
    e = swell(d, .30 if up else .24, 1.4, 1.9)
    y.add(rms1(whoosh(d, f, r, 1.7, e, -1.5, .35)), 0, .34)
    z = curve(.26, (0, 300), (.26, 1450), shape='exp') if up else curve(.30, (0, 1250), (.30, 330), shape='exp')
    p = 2 * np.pi * np.cumsum(z) / SR
    zip_ = (np.sin(p) + .4 * np.sin(2 * p) + .2 * np.sin(3 * p)) * swell(len(z) / SR, .3, 1, 1.5)
    y.add(warm(zip_, 1.6), .01, .30)
    for k in range(7):                                                                      # little paws
        at = .03 + .036 * k if up else .10 + .042 * k
        y.add(strike('rubber', r.uniform(330, 420), .05, r, .002), at, .34 * (1 - k / 9))
    for k, m in enumerate((90, 93, 98, 102)):                                               # sun rays
        y.add(glock(m if up else 192 - m - 4, .4, .35), .07 + .045 * k, .085)
    return space(y.x, 'near', -15)


# ---------------------------------------------------------------- Prut: a gentleman and a musician

# He plays five notes. Each one starts with a scoop, holds the pitch for a third of a second (so that a child can
# find the same note on the mushrooms) and lets the last air out through a little squeak.
# The numbers come from a search that was only allowed to be funny as long as it was in tune.
CONCERT = {
    'd': dict(hz=146.83, scoop=.28, dip=.71, end=.30, flap=(8.1, .18), cheeks=cheeks(305, 864, 2550, .27, .37, .29, .48),
              tight=.61, jitter=.022, wet=.82, bubbly=.15, low=.65, drive=1.2, stick=.31, take='low', share=.46),
    'e': dict(hz=164.81, scoop=.25, dip=.90, end=.30, flap=(22.4, .17), cheeks=cheeks(494, 835, 2420, .38, .59, .25, .32),
              tight=.74, jitter=.022, wet=.90, bubbly=.0, low=.34, drive=1.9, stick=.44, take='mid', share=.15),
    'fs': dict(hz=185.00, scoop=.25, dip=.93, end=.27, flap=(24.6, .17), cheeks=cheeks(357, 835, 2680, .38, .71, .55, .66),
               tight=.79, jitter=.022, wet=.83, bubbly=.045, low=.28, drive=1.6, stick=.50, take='mid', share=.24),
    'a': dict(hz=220.00, scoop=.40, dip=.78, end=.30, flap=(9.1, .24), cheeks=cheeks(371, 680, 2790, .64, .54, .13, .74),
              tight=.14, jitter=.019, wet=.59, bubbly=.13, low=.32, drive=1.0, stick=.50, take='high', share=.55),
    'b': dict(hz=246.94, scoop=.28, dip=.71, end=.25, flap=(8.1, .18), cheeks=cheeks(305, 864, 2550, .27, .37, .29, .48),
              tight=.61, jitter=.022, wet=.82, bubbly=.15, low=.65, drive=1.2, stick=.31, take='mid', share=.30),
}


def note(r, hz, scoop, dip, end, stick, **kw):
    d, hold = .64, .385
    t = T(d)
    last = np.clip((t - hold) / (d - hold), 0, 1)
    f = hz * (1 - scoop * np.exp(-t / .03)) * (1 + .007 * wander(len(t), 7, r)) * (1 + end * last ** 2)
    a = curve(d, (0, 0), (.008, 1), (.10, dip), (.36, 1), (hold, .75), (d, 0))
    return space(toot(f, a, r, stick=stick * last, **kw), 'near', -18)


for _name, _how in CONCERT.items():
    sound(f'prut_{_name}', 'voice')(lambda r, how=_how: note(r, **how))


# Between concerts he is only human. First the gesture: pitch (s, Hz), pressure (s, 0..1), and how much the last part sticks.
GESTURES = {
    1: ('short, dry, over before anyone looked up',
        [(0, 149), (.06, 127), (.20, 112), (.32, 106)], [(0, 0), (.006, 1), (.20, .8), (.32, 0)], lambda u: .06 * u),
    2: ('the classic', [(0, 92), (.12, 107), (.45, 124), (.62, 132), (.80, 153)],
        [(0, 0), (.012, 1), (.35, .75), (.58, .95), (.80, 0)], lambda u: .11 * u ** 2),
    3: ('a long one, with chapters', [(0, 92), (.30, 108), (.80, 86), (1.20, 101), (1.60, 77), (1.95, 112)],
        [(0, 0), (.02, 1), (.60, .7), (.80, .95), (1.20, .6), (1.40, .85), (1.95, 0)], lambda u: .3 * np.clip(np.sin(16 * u), 0, 1)),
    4: ('somebody tries to hold it back', [(0, 146), (.25, 171), (.60, 259), (.85, 334), (.95, 345)],
        [(0, 0), (.02, .6), (.50, 1), (.80, .7), (.95, 0)], lambda u: .19 * (1 - .8 * u)),
    5: ('prt. prt ... prt? prrrrrt', [(0, 157), (.35, 168), (.75, 117), (1.20, 135), (1.45, 150)],
        [(0, 0), (.004, .5), (.027, .7), (.050, .5), (.055, 0), (.30, 0), (.304, .4), (.322, .6), (.340, .4), (.345, 0), (.42, 0),
         (.424, .5), (.445, .75), (.465, .5), (.47, 0), (.80, 0), (.815, 1), (1.10, .8), (1.45, 0)], lambda u: .1),
    6: ('the balloon that nobody tied', [(0, 135), (.35, 108), (.80, 63), (1.30, 30), (1.75, 15)],
        [(0, 0), (.012, 1), (.80, .85), (1.40, .7), (1.75, .25)], lambda u: .1),
}
BODIES = {
    1: dict(cheeks=cheeks(360, 723, 2000, .70, .43, .28, .09), tight=.74, jitter=.010, sub=.08, flap=(12.1, .24), wet=.65, bubbly=.20,
            low=.18, drive=5.0, share=.11, wobble=.03),
    2: dict(cheeks=cheeks(456, 977, 1980, .60, 1.01, .24, .27), tight=.57, jitter=.083, sub=.24, flap=(5.2, .48), wet=.85, bubbly=.43,
            low=.45, drive=1.9, share=.59, wobble=.07),
    3: dict(cheeks=cheeks(497, 1090, 1460, .85, .74, .41, .07), tight=.74, jitter=.016, sub=.46, flap=(6.3, .38), wet=.82, bubbly=.42,
            low=.35, drive=1.3, share=.69, wobble=.08),
    4: dict(cheeks=cheeks(443, 1180, 2190, 1.2, .62, .64, .15), tight=.80, jitter=.015, sub=.28, flap=(5.0, .85), wet=.86, bubbly=.16,
            low=.76, drive=1.45, share=0, wobble=.10),
    5: dict(cheeks=cheeks(560, 936, 1840, .68, 1.06, .24, .27), tight=.53, jitter=.089, sub=.24, flap=(5.2, .60), wet=.85, bubbly=.36,
            low=.52, drive=1.55, share=.54, wobble=.08),
    6: dict(cheeks=cheeks(368, 1160, 2230, .40, .56, .14, .07), tight=.56, jitter=.065, sub=.15, flap=(9.1, .72), wet=.91, bubbly=.05,
            low=.06, drive=3.4, share=.32, wobble=.09),
}


TAKES = {1: 3, 2: 5, 3: 6, 4: 4, 5: 2, 6: 2}      # six of each were recorded. These were the funniest.


@sound('prut', 'voice', 6)
def everyday(_, i):
    pitch, pressure, stick = GESTURES[i][1:]
    r = rng(f'prut_{i} take {TAKES[i]}')
    d = pressure[-1][0]
    body_ = dict(BODIES[i])
    f = glide(d, *pitch) * (1 + body_.pop('wobble') * wander(N(d), 7, r))
    return space(toot(f, curve(d, *pressure), r, stick=stick(T(d) / d), **body_), 'near', -17)


@sound('prut_giant', 'huge')
def prut_giant(r):
    """It comes from below. The floorboards move. Silence. And then a very small one."""
    d = 2.7
    t = T(d)
    f = curve(d, (0, 77), (.18, 100), (.7, 90), (1.15, 113), (1.7, 84), (2.2, 74), (d, 51)) * (1 + .05 * wander(N(d), 6, r))
    a = curve(d, (0, 0), (.015, .9), (.10, 1), (.8, .8), (1.15, 1), (1.9, .85), (2.35, .6), (d, 0))
    x = toot(f, a, r, 'low', .45, flap=(7.5, .5), cheeks=cheeks(250, 620, 1900, .45, .75, .35, .35),
             tight=np.interp(t, [0, .7, 1.15, d], [.65, .39, .65, .32]), jitter=.10, sub=.15, wet=.6, bubbly=.2, low=.65, drive=2.0,
             stick=.2 * np.clip((t - 1.8) / .9, 0, 1))
    y = Tape(d).add(x)
    y.add(boom(1.4, r, 44, .9, 1.6, .5), 0, .30)
    y.add(rms1(bp(noise(N(d), r, -3), 70, 240)) * a * np.clip(1 + .8 * wander(N(d), 11, r), 0, 3), 0, .18)      # floorboards
    m = .30
    small = toot(curve(m, (0, 150), (.1, 190), (m, 330)), curve(m, (0, 0), (.01, .8), (.15, 1), (m, 0)), r, 'mid', .25,
                 flap=(16, .3), cheeks=cheeks(371, 835, 2600, .5, .6, .3, .5), tight=.5, jitter=.03, wet=.7, bubbly=.1, low=.3, drive=1.3)
    y.add(small, d + .42, .36)
    return space(y.x, 'hall', -16)


# ---------------------------------------------------------------- Fnug: an enormous body, a tiny face

@sound('fnug_rustle', 'foley', 2)
def fnug_rustle(r, i):
    d = (.95, 1.15)[i - 1]
    n = N(d)
    e = swell(d, .35, 1.6, 1.8) + (.6 * np.exp(-.5 * ((T(d) - .72) / .09) ** 2) if i == 2 else 0)
    down = svf(noise(n, r, -3.2, 60, 9000), 260 + 900 * e, .6, 'lp') * e * np.clip(1 + .4 * wander(n, 14, r), .3, 2)
    fluff = rustle(d, e, r, 1200, 5200, 2600, dry=.2, body_f=700)
    y = Tape(d)
    y.add(rms1(down), 0, .42).add(lp(rms1(fluff), 4200), 0, .13)
    for t0 in scatter(9 * e / e.max(), r):                                                  # frost falling off
        y.add(ring(.3, [r.uniform(3200, 5200)], [.16], [1.0]), t0 + .05, .03)
    return space(y.x, 'near', -16)


@sound('fnug_sniff', 'voice', offset=-3)
def fnug_sniff(r):
    y = Tape(.6)
    for at, d, a in ((0, .15, .8), (.23, .20, 1)):
        e = swell(d, .62, 1.3, .7)
        air = noise(N(d), r, -1, 700, 11000)
        nose = svf(air, curve(d, (0, 1900), (d, 3000)), 2.2, 'bp') + .5 * svf(air, 5600, 1.6, 'bp') + .25 * svf(air, 900, 2, 'bp')
        y.add(rms1(nose) * e, at, a)
    y.add(say(r, .16, [(0, 640), (.16, 560)], [(0, 'm')], [(0, 0), (.05, 1), (.16, 0)], scale=1.7, oq=.8, breath=.2), .47, .16)
    return space(y.x, 'near', -18)


# ---------------------------------------------------------------- Skyggehorn: a terrible roar, a small fear

@sound('horn_roar', 'huge')
def horn_roar(r):
    d = 2.5
    t = T(d)
    e = curve(d, (0, 0), (.07, .75), (.35, 1), (1.2, .92), (1.9, .45), (d, 0))
    f = glide(d, (0, 92), (.25, 150), (.8, 138), (1.5, 104), (2.2, 66), (d, 58))
    path = [(0, 'o'), (.3, 'a'), (1.0, 'æ'), (1.7, 'å'), (d, 'o')]
    a = voice(f, path, r, .66, e, .42, 3600, .30, .06, .25, .5, .55, 34, extra=.12)
    b = voice(f * 1.498, path, r, .82, e, .5, 3000, .35, .09, .3, .4, .6, 27)
    c = voice(f * .5, [(0, 'o')], r, .55, e, .4, 1200, .1, .08, .3, .3, .4, 21)
    throat = svf(noise(len(t), r, -2.5, 60, 9000), curve(d, (0, 500), (.4, 1150), (d, 380)), .8, 'bp') * e
    throat *= 1 - .55 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(33 * (1 + .3 * wander(len(t), 8, r))) / SR))
    y = .9 * rms1(a) + .55 * rms1(b) + .6 * rms1(c) + .5 * rms1(throat)
    y = warm(y, 2.2, .1)
    y = bell(shelf(y, 5000, -5), 230, 3, .8)
    return space(mix(norm(y), (boom(1.2, r, 50, .7, .8, .4), .35)), 'valley', -11)


@sound('horn_whimper', 'voice', 2, offset=-2)
def horn_whimper(r, i):
    kw = dict(scale=1.12, oq=.74, tilt=2100, breath=.10, jitter=.01, shimmer=.06, vibrato=(8.5, .028))
    y = Tape(.2)
    if i == 1:      # "mmmm-hm?"
        y.add(say(r, .62, [(0, 420), (.18, 640), (.40, 700), (.62, 440)], [(0, 'm'), (.2, 'u'), (.4, 'u'), (.62, 'm')],
                  [(0, 0), (.10, .8), (.32, 1), (.62, 0)], **kw))
        y.add(say(r, .26, [(0, 480), (.12, 560), (.26, 650)], [(0, 'm')], [(0, 0), (.06, .8), (.15, .7), (.26, 0)], **kw), .74, .55)
    else:
        for k, (at, f, a) in enumerate(((0, 660, 1), (.30, 600, .8), (.58, 530, .55))):
            y.add(say(r, .24, [(0, f * .86), (.08, f * 1.08), (.24, f * .74)], [(0, 'm'), (.1, 'u'), (.24, 'm')],
                      [(0, 0), (.05, 1), (.12, .7), (.24, 0)], **kw), at, a)
        y.add(breathe(.35, [(0, 'u'), (.35, 'ø')], r, 1.0, swell(.35, .3, 1.2, 1.6)), .86, .05)
    return space(y.x, 'cellar', -17)


@sound('horn_purr_loop', 'voice', loop=True)
def horn_purr_loop(r):
    y = purr(6.4, r, 19.5, 17.5, 2, .72, .4, ring=.06)
    return y + .5 * circ(lambda v: lp(hp(v, 45), 150), y)


@sound('wing', 'foley', 4, offset=3)
def wing(r, i):
    """One beat of wings as large as sails."""
    d = (.62, .58, .66, .60)[i - 1]
    k = (1, 1.08, .93, 1.14)[i - 1]
    e = curve(d, (0, 0), (.05, .25), (.15, 1), (.24, .55), (.42, .12), (d, 0))
    f = curve(d, (0, 160), (.14, 520), (.3, 260), (d, 140), shape='exp') * k
    push_ = svf(noise(N(d), r, -3.5, 35, 6000), f, .75, 'bp') * e
    skin = strike('skin', 92 * k, .3, r, .012, .5)
    snap = bp(noise(N(.07), r, -2), 500, 3200) * hit(.07, .003, .05)
    feathers = rustle(d, e, r, 1200, 5200, 700, dry=.3)
    return space(mix((rms1(push_), .55), (skin, .45, .10), (norm(snap), .12, .125), (rms1(feathers), .06)), 'outdoor', -16)
