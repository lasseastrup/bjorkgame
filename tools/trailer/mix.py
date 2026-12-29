"""The sound of the film. Four things are laid on the table:
  1. what the game itself played in each shot, at the moment it played it (logs.py)
  2. the voices: the ones in the shots, and the storyteller over the beginning
  3. what a cutting room adds, written down shot by shot below
  4. the score

python tools/trailer/mix.py  → WORK/sound.wav, and stems.npy, said.json for looking at it (hear.py)"""
import json
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt
import logs
from edit import AT, END, MUSIC, WORK
from sound import MANIFEST, SR, Table, master

table = Table(END / 30)
T = lambda shot, picture=0: (AT[shot]['a'] + picture) / 30                 # so many pictures after a shot has come into the film → seconds
line = lambda *points: [(T(shot, picture), v) for shot, picture, v in points]

# ---- where the shots are (everything else is outside), and shots or sounds that are too much of a good thing ----
WHERE = {s: room for room, shots in dict(shop='c1 c2 c3 c4 c5 c6 m2b m7 m4 m5b m6', cellar='a6a a6b', grey='c9', high='c8 e2a e2b e2c e2d').items() for s in shots.split()}
SOFTER = dict(d2=0.8, e3b=0.75, e3a=0.8, giant_rise=0.75, sneeze_up_1=0.8, sneeze_up_2=0.8, sneeze_up_3=0.8, horn_roar=0.75, bell=0.6, paint_splash_3=0.9, time_stop=0.9)
LOUDER = dict(muf_12=1.5, tik_4=2, dro_5=1, mos_1=1)                        # voices that need a little help (dB)
OWN_SOUND = 'a1 a3 a4a a4b a4c a5 b6 c8'.split()                           # shots whose own effects are not used: theirs are made below
TOLD = 'a1 a3 a4a a4b a4c a5 a6a a6b b0p b0a b0b'.split()                  # here the storyteller speaks, at other times than in the game

# ---- the storyteller: line, shot, picture, and which part of the line ----
STORY = [('pro_1', 'a1', 16), ('pro_3', 'a1', 151), ('pro_4', 'a4a', 2, dict(to=2.42, gain=1)), ('pro_5', 'a4c', 18),
         ('cel_11', 'a5', 158, dict(to=2.3)), ('cel_11', 'a6b', 3, dict(skip=2.45)), ('hill_2', 'b0a', 8)]

# ---- the cutting room: (picture, sound, gain, left and right, speed, what else) ----
CUES = dict(
    a1=[(8, 'stardust_3', .35), (70, 'cloth_flap', .3, -.3), (96, 'cloth_flap', .25, .3, .9)],
    a3=[(8, 'grey_squeak_1', .4), (116, 'plip_2', .35, 0, 1.3), (150, 'cloth_flap', .7, 0, 1.1), (152, 'leaves_1', .25)],
    a4a=[(6, 'drone_alert', .35, .4)], a4b=[(2, 'sketch_wipe', .9, -.3, 1.1)], a4c=[(4, 'sketch_wipe', 1, .2, .9)],
    a5=[(0, 'grey_slurp', .9), (0, 'color_wave', .55, 0, 1, dict(back=True, a=.6))],                             # the last colour goes down the hose
    a6a=[(4, 'stardust_2', .45), (38, 'stardust_5', .4)], a6b=[(4, 'brush_full', .75), (14, 'ui_star', .45)],
    b0a=[(2, 'heartbeat', .55, 0, 1, dict(wet=.4)), (30, 'heartbeat', .8, 0, .95, dict(wet=.4)), (24, 'brush_swing_2', .75, .2, .42)],
    b0c=[(0, 'color_wave', .7, 0, 1.5, dict(back=True, a=1.2)), (0, 'stardust_1', .4, 0, 1, dict(back=True, a=.4)),      # a breath in …
         (0, 'color_wave', 1, 0, .95), (0, 'paint_splash_1', .95, -.4), (2, 'paint_splash_4', .9, .4, .8), (6, 'paint_splash_2', .7, -.2, .9), (13, 'paint_splash_3', .6, .5),
         (0, 'firework_burst_1', .5, 0, .8), (0, 'bum_kaempe', .6), *[(4 + 9 * k, f'stardust_{k + 1}', .4, (-1) ** k * .4) for k in range(6)]],
    b1=[(8, 'heart_pop', .5), (23, 'bounce_1', .45)], b2=[(13, 'bubble_wobble', .6)],
    b6=[*[(10 * k - .6, s, 1.05, (-.25, .2)[k % 2], 1, dict(b=.05)) for k, s in enumerate('prut_a prut_fs prut_d prut_e prut_fs prut_e'.split())],   # the end of the song, on the beat
        (60, 'prut_giant', 1.15), (60, 'prut_d', .5, -.3), (60, 'prut_fs', .5, .3), (60, 'prut_a', .5), (61, 'firework_burst_2', .22, 0, 1.3)],
    b7a=[(38, 'frog_1', .35, .5)], b7b=[(66, 'frog_2', .6, -.4)],                                                          # the audience
    c1=[(f, f'step_wood_{k + 1}', .65, 0, .92) for k, f in enumerate((30, 39, 48, 57))], c2=[(2, 'cloth_flap', .3)], c3=[(2, 'grey_squeak_2', .4)],
    c4=[(4, 'bubble_pop_1', .6, 0, .8), (42, 'squish_1', .45, 0, 1.5), *[(15 * k, ('clock_tick', 'clock_tock')[k % 2], .75, .4) for k in range(3)]],
    c6=[(6, 'rug', .6, 0, 1.2), (24, 'rug', .75)],
    c7c=[(60, 'drone_alert', .8)], c7d=[(7, 'drone_alert', .5, .3)],
    c8=[(3, 'machine_horn', .45, -.4, 1, dict(wet=2)), (13, 'muffin_chirp_3', .55, .3)],
    c9=[(74, 'bounce_2', .55, 0, 1.2), (81, 'grey_pop', .9), (91, 'muffin_chirp_2', .6)],
    d0b=[(45, 'klap_1', .8, -.3), (46, 'klap_2', .8, .3), (47, 'klap_3', .7), (45, 'firework_burst_3', .25, 0, 1.4), (49, 'muffin_chirp_1', .7)],
    d1=[(48, 'nogen_burp', .7, .2)], d2=[(52, 'bum_kaempe', .7), (52, 'giant_step', .6)],
    d5=[(6 + 9 * k, f'echo_pop_{k + 1}', .8, .4 * k - .4) for k in range(3)],
    d6=[(26 + 15 * k, ('clock_tick', 'clock_tock')[k % 2], 1.5, 0, 1, dict(wet=2.5)) for k in range(3)],                   # time stands still, but the clock does not know
    d7=[(2, 'skypuf', .6), *[(2 + 5 * k, f'plip_{k + 1}', .5, (-1) ** k * .5) for k in range(4)], (6, 'color_wave', .5, 0, 1.35, dict(to=2, b=.6))],
    d8=[(15 * k, f'bum_{k % 3 + 1}', .6, (-.3, .3)[k % 2]) for k in range(4)], d9=[(71, 'gaab_2', .6)],
    e1a=[(-11, 'heartbeat', .5, 0, .85), (15, 'bum_kaempe', .55, 0, .7)], e2d=[(57, 'horn_roar', .4, 0, 1.1, dict(to=1, b=.5))],
    e4=[(103, 'firework_up', .4, -.3), (120, 'firework_burst_2', .55), (120, 'color_wave', .45), (126, 'firework_burst_1', .4, -.5, 1.1), (135, 'firework_burst_3', .35, .5), (154, 'stardust_6', .4), (182, 'stardust_4', .3)],
    f=[(182, 'owl', .25, .5)],
)
# ---- what goes on for a while: shot, sound, [(picture, gain) …], and what else ----
AIR = dict(bus='amb')
LONG = [
    ('a1', 'amb_beach', [(0, 0), (30, .5), (150, .5), (166, 0)], AIR), ('a1', 'glide_loop', [(0, 0), (24, .28), (162, .22)], AIR), ('a3', 'amb_hill', [(0, 0), (8, .35), (164, .35)], AIR),
    ('a4a', 'drone_loop', [(-2, 0), (2, .9), (104, 1), (110, 0)], dict(rate=1.08)), ('a4a', 'drone_loop', [(-2, .5), (110, .5)], dict(rate=.84, pan=-.6)), ('a4a', 'drone_loop', [(-2, .5), (110, .5)], dict(rate=1.27, pan=.6)),
    ('a4a', 'vacuum_loop', [(0, .25), (34, .45), (107, .9), (108, .9)]), ('a4b', 'drone_suck_loop', [(-4, 0), (4, .8), (72, 1)]),
    ('a5', 'amb_high', [(0, 0), (14, .55), (128, .5), (168, 0)], AIR), ('a6a', 'glow_loop', [(0, 0), (12, .35), (96, .35), (108, 0)]),
    ('b0c', 'amb_beach', [(68, 0), (108, .4), (122, 0)], AIR), ('b6', 'amb_bog', [(0, .2), (108, .45), (213, .4)], AIR),
    ('c1', 'fire_loop', [(0, .12), (360, .12)], dict(bus='amb', a=.1, b=.1)), ('c7a', 'amb_meadow', [(0, .4), (240, .4)], dict(bus='amb', a=.1, b=.1)),
    ('c7a', 'drone_loop', [(0, .3), (25, .6), (165, .55), (179, .95), (239, .7)], dict(rate=1.1)),
    ('c8', 'drone_loop', [(0, .85), (60, .85)], dict(rate=.92)), ('c8', 'glide_loop', [(0, .7), (60, .7)]), ('c9', 'amb_grey', [(0, .6), (105, .6)], AIR), ('c9', 'factory_loop', [(0, .16), (105, .16)], AIR),
    ('d9', 'cricket_loop', [(35, 0), (55, .3), (122, 0)], AIR), ('e1a', 'amb_dark', [(-13, 0), (1, .75), (185, .6), (257, .3)], AIR),
    ('e2a', 'glide_loop', [(-35, 0), (5, .5), (295, .5), (305, 0)], AIR), ('f', 'cricket_loop', [(-6, 0), (6, .35), (212, .35), (226, 0)], AIR),
]

# ---- 1. the shots' own sounds, and the voices in them ----
for cut, e, t, long in logs.used():
    shot, kind, room = cut['name'], e['k'], WHERE.get(cut['name'], 'outside')
    t0 = T(shot)
    if kind == 'voice' and shot not in TOLD and -0.2 <= t <= long:
        table.say(e['id'], t0 + t, e.get('from', 0), e.get('to'), room, LOUDER.get(e['id'], 0), e.get('pan', 0))
    elif kind == 'sfx' and shot not in OWN_SOUND:
        gain, lasts = e['g'] * SOFTER.get(shot, 1) * SOFTER.get(e['id'], 1), MANIFEST['sfx'][e['id']]['duration'] / e['rate']
        if gain < 0.045 or t > long - 0.02 or t < -0.5 or t + lasts < 0.15 or (e['id'].startswith('snore') and shot != 'f'):
            continue
        table.play(e['id'], t0 + max(0, t), gain, e['pan'], e['rate'], room, skip=max(0, -t), a=0.02 if t < 0 else 0.003)
    elif kind == 'loop' and shot not in OWN_SOUND and not e['id'].startswith('amb'):
        rides = [(t0 + t + a[0] - e['t'], a[1]) for a in e['auto']]
        if rides and max(v for _, v in rides) >= 0.03:
            table.loop(e['id'], t0 + max(0, t), t0 + min(long, t + e.get('t1', 1e9) - e['t']), rides, e['rate'])
# ---- 2. the storyteller ----
for name, shot, picture, *more in STORY:
    table.say(name, T(shot, picture), room='cellar' if name == 'cel_11' else 'outside', **(more[0] if more else {}))
# ---- 3. the cutting room ----
def cue(shot, picture, name, gain=.5, pan=0, rate=1, more={}):
    table.play(name, T(shot, picture), gain, pan, rate, **{'room': WHERE.get(shot, 'outside'), **more})
for shot, cues in CUES.items():
    for c in cues:
        cue(shot, *c)
for shot, name, ride, *more in LONG:
    table.loop(name, T(shot, ride[0][0]), T(shot, ride[-1][0]), [(T(shot, f), v) for f, v in ride], **(more[0] if more else {}))
# every name is painted with a brush, every word lands, and a form is filled in on a typewriter
for c in json.load(open(WORK + '/ov/cards.json')):
    on = lambda picture, *how, **more: table.play(how[0], (c['a'] + picture) / 30, *how[1:], **more)
    if c['kind'] == 'label' and c['name'] != 'Også':
        on(0, f"brush_swing_{c['a'] % 3 + 1}", .42, -.35, 1.05)
    elif c['kind'] == 'caption':
        for k, w in enumerate(c['words']):
            on(w + 2, f'stamp_{k % 2 + 1}', .42, 0, 1 + .05 * k)
    elif c['kind'] == 'form':
        on(0, 'ui_page_1', .6, -.3, room='shop')
        for _, text, start in c['rows']:
            for i, letter in enumerate(text):
                if letter != ' ':
                    on(start + 1.6 * i, f'grey_hammer_{i % 2 + 1}', .28, -.25, 1.25, room='shop')
        on(c['rows'][1][2] + 7, 'grey_stamp_1', .8, -.25, room='shop')
    elif c['kind'] == 'logo':
        for k in range(3):
            on(4 * k + 1, f'stamp_{k % 2 + 1}', .5)
# ---- 4. the score, with a hand on the fader ----
FADER = dict(
    trailer_a=(1.5, line(('a1', 0, 0), ('a3', 158, 0), ('a4a', 0, -6), ('a4c', 2, -6), ('a4c', 34, -3), ('a5', 2, 4), ('a5', 158, 3), ('a6a', 46, 1), ('b0c', 0, 1))),
    trailer_b=(0, line(('b0c', 0, 0), ('b0c', 118, 0), ('b1', 10, 2), ('b4', 88, 2), ('b5', 8, 4), ('b5', 88, 4), ('b6', 8, 1))),
    trailer_c=(-1, line(('c1', 0, 0), ('c6', 40, 0), ('c7a', 5, 3), ('c7c', 58, 3), ('c7c', 61, 0))),
    trailer_d=(-1, [(0, 0)]),
    trailer_e=(.5, line(('e1a', -30, 5), ('e1b', 0, 3), ('e1d', 2, 4), ('e1d', 70, 3), ('e2d', 0, 2), ('e3b', 0, 1.5), ('e4', 120, 1.5))),
    trailer_f=(1, [(0, 0)]),
)
for name, picture, before in MUSIC:
    table.music(f'{WORK}/mcache/mix/{name}.wav', picture / 30 - before, *FADER[name])
# ---- who steps back for whom, and how far ----
table.even_voices()
table.make_room(
    music=line(('a1', 0, 7), ('a4a', 0, 7), ('a4a', 2, 11), ('a4c', 34, 9), ('a5', 2, 5), ('a5', 140, 5), ('a5', 154, 7.5), ('b0b', 24, 7), ('b0c', 8, 6.5), ('b1', 0, 8.5), ('b7b', 70, 7),
               ('c1', 5, 8), ('d9', 120, 8), ('e1a', -5, 7), ('e1d', 70, 8), ('e2c', 0, 10), ('e2d', 0, 8), ('f', -18, 8), ('f', -8, 9)),
    sfx=line(('a1', 0, 2.5), ('a3', 160, 2.5), ('a4a', 2, 11), ('a4c', 0, 11), ('a4c', 6, 5), ('a5', 0, 3), ('a5', 150, 3), ('a6a', 0, 6), ('b0b', 24, 7), ('b0c', 0, 3), ('c7c', 58, 3), ('c7d', 0, 7), ('c7d', 58, 7), ('c8', 0, 4),
             ('d0b', 0, 6), ('d0c', 0, 4), ('d6', 0, 7), ('d7', 0, 3), ('f', -18, 3), ('f', -8, 8), ('f', 60, 8), ('f', 80, 4)))
stems = table.stems()
sound = master(stems)
wavfile.write(WORK + '/sound.wav', SR, sound[:table.n])

# ---- for the eye: how loud every part is on every picture, all of it and only where words are ----
strength = lambda x: np.sqrt(np.maximum(uniform_filter1d((x ** 2).mean(1), SR // 30), 0))[::SR // 30].astype(np.float32)
words = butter(4, (400, 4500), 'band', fs=SR, output='sos')
np.save(WORK + '/stems.npy', {**{k: strength(x) for k, x in stems.items()}, **{'s_' + k: strength(sosfilt(words, x, axis=0)) for k, x in stems.items()}, 'mix': strength(sound)}, allow_pickle=True)
# ---- can one hear what they say? In the range where words are, a line ought to stand 9 dB or more above the rest while it is spoken ----
part = {k: sosfilt(words, stems[k], axis=0) ** 2 for k in ('voice', 'music', 'sfx', 'amb')}
def stands(a, b):
    i = slice(int(a * SR), int(b * SR))
    v = uniform_filter1d(part['voice'][i].mean(1), 960)
    said = v > v.max() * 0.05
    return 10 * np.log10(v[said].mean() / sum(uniform_filter1d(part[k][i].mean(1), 960)[said].mean() for k in ('music', 'sfx', 'amb')))
clear = sorted((round(float(stands(a, b)), 1), name) for a, b, name, _ in table.said)
print('the voices that stand out least (dB):', ', '.join(f'{name} {d}' for d, name in clear[:9]))
json.dump([(round(a, 2), round(b, 2), name, skip) for a, b, name, skip in sorted(table.said)], open(WORK + '/said.json', 'w'))
