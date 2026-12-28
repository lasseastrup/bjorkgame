"""Everybody dances: Farvesangen as a street band, when Bum drums and grass, trees and houses swing with him.

Three layers that start together and stay in step (src/game/dance.js goes by their clock):

dans_tromme  nothing but drums: a very big one, a small one, clapping hands and a cowbell
dans_bas     the tuba, plucked basses and a marimba that cannot stand still
dans_alle    the tune, for trumpets, clarinets, fiddle and xylophone, with a piccolo on top

The waltz has got four beats, and leans on the first, the second and a half, and the fourth. At the
end of every line the band stops, and the big drum answers: ba-da-BUM.
"""
import os

from engine import lint, mix as M, render as R, verify as V
from engine.config import CACHE
from engine.score import Piece

CHORDS = 'D | D | G | A | D | Bm | Em | A | G | G | D/F# | Bm | Em | D/A | A7 | D |'
ANSWERS = (4, 8, 12, 16)
LEVEL = {'dans_tromme': -22.5, 'dans_bas': -23.5, 'dans_alle': -20.0}


def piece(id, **kw):
    p = Piece(id, bpm=116, beats=4, bars=16, room='chamber', wet=0.0, group='dans', comp=(1.6, 0), arc=0.8, key=[(1, ('D', 'major'))], **kw)
    p.chords(CHORDS)
    return p


def tromme():
    p = piece('dans_tromme')
    big = p.part('big', 'perc', seat='bassdrum', gain=2.0)
    q = p.part('perc', gain=5.0)
    sn = p.part('drum', 'perc', seat='snare', gain=1.5)
    for k in range(1, 17):
        end = k in ANSWERS
        big.pattern(k, 'X--x' if end else 'X--x--x-', 'bassdrum', 0.5)
        if end:
            for t, v in ((2, 'mf'), (2.5, 'f'), (3, 'fff')):
                big.hit(k, t, 'bigdrum', v, 2.0)
                big.hit(k, t, 'bassdrum', v)
            q.hit(k, 3, 'slap', 'f', -2.0)
            q.hit(k, 3, 'crash' if k in (8, 16) else 'cymstick', 'mf', -4.0)
        sn.pattern(k, 'x..xo.x.X...' if end else 'x..xo.x.o.xoX.xo', 'march', 0.25, gain=-5)
        q.pattern(k, '--x---' if end else '--x---x-', 'slap', 0.5, gain=-3)
        q.pattern(k, 'x-o-' if end else 'x-oox-oo', 'cowbell', 0.5, gain=-3)
        q.pattern(k, 'oxox' if end else 'oxoxoxox', 'tamb', 0.5, gain=-5)
        if k > 8 and not end:
            q.pattern(k, '.o.x.o.x.o.x.o.x', 'shaker', 0.25, gain=-2)
        q.pattern(k, 'x--x--' if end else 'x--x--xo', 'logdrumhi' if k % 2 else 'logdrum', 0.5, gain=-2)
    return p


def bas():
    p = piece('dans_bas', tune=[(1, ['tuba'], 1), (9, ['tuba'], 1)])
    low = {'D': ('D2', 'A2'), 'G': ('G2', 'D2'), 'A': ('A2', 'E2'), 'Bm': ('B1', 'F#2'), 'Em': ('E2', 'B2'), 'D/F#': ('F#2', 'A2'), 'D/A': ('A1', 'D2'), 'A7': ('A2', 'E2')}
    tu, cb, bn = p.part('tuba', gain=1.0), p.part('basses', art='pizz', gain=2.0), p.part('bassoon', gain=0.0)
    line = []
    for i, (t, d, c) in enumerate(p.harmony):
        a, b = low[c.name]
        line.append(f'{a}:1/2. {a}. {a}:1^. {a}:1/2. {a}. {a}:1^. |' if i + 1 in ANSWERS else f"{a}:1'^ r:1/2 {b}:1/2. {a}:1. {b}:1/2. {b}. |")
    text = ' '.join(line)
    tu.play(1, text, 'f')
    cb.play(1, text, 'f')
    bn.play(1, text, 'mf', tr=12)
    m = p.part('marimba', gain=4.0)
    fig = {'D': 'A4 D5 F#5', 'G': 'B4 D5 G5', 'A': 'A4 C#5 E5', 'Bm': 'B4 D5 F#5', 'Em': 'B4 E5 G5', 'D/F#': 'A4 D5 F#5', 'D/A': 'A4 D5 F#5', 'A7': 'G4 C#5 E5'}
    for i, (t, d, c) in enumerate(p.harmony):
        a, b, e = fig[c.name].split()
        if i + 1 in ANSWERS:
            m.play(i + 1, f'{a}+{b}:1/2. {a}+{b}. {b}+{e}:1^. r:2 |', 'f')
        else:
            m.play(i + 1, f'{b}+{e}:1/2^. {a}. {b}. {b}+{e}^. {a}. {b}. {b}+{e}^. {a}. |', 'mf')
    pl = p.part('violas', art='pizz', gain=0.0)
    v2 = p.part('violins2', art='pizz', gain=0.0)
    off = {'D': ('F#4', 'D5'), 'G': ('G4', 'D5'), 'A': ('E4', 'C#5'), 'Bm': ('F#4', 'D5'), 'Em': ('G4', 'B4'), 'D/F#': ('A4', 'D5'), 'D/A': ('F#4', 'D5'), 'A7': ('G4', 'C#5')}
    for i, (t, d, c) in enumerate(p.harmony):
        for part, n in zip((pl, v2), off[c.name]):
            part.play(i + 1, f'r:1/2 {n} r {n} r:2 |' if i + 1 in ANSWERS else f'r:1/2 {n} r {n} r {n} r {n} |', 'mf')
    return p


#: the song on the beats that the feet want: one, two and a half, four
TUNE = ("D5:3/2' E5' F#5:1' | A5:3/2' A5:1. F#5:3/2' | B5:3/2' A5' G5:1' | E5:1/2. E5. E5:1^. r:2 | "
        "F#5:3/2' G5' A5:1' | B5:3/2' C#6' D6:1' | B5:3/2' B5:1. G5:3/2' | A5:1/2. A5. A5:1^. r:2 | "
        "B5:3/2' C#6' D6:1' | E6:3/2' D6' B5:1' | A5:3/2' A5:1. F#5:3/2' | B5:1/2. B5. B5:1^. r:2 | "
        "G5:3/2' A5' B5:1' | A5:3/2' F#5' D5:1' | E5:3/2' F#5' E5:1' | D5:1/2. D5. D5:1^. r:2 |")


def alle():
    p = piece('dans_alle', solo=['fiddle'], tune=[(1, ['trumpets', 'clarinets', 'fiddle', 'xylo'], 2)])
    tp = p.part('trumpets', gain=3.5)
    tp.play(1, '@mf ' + TUNE, 'mf', tr=-12)
    cl = p.part('clarinets', gain=2.0)
    cl.play(1, '@f ' + TUNE, 'f')
    f = p.part('fiddle', gain=1.5)
    f.play(1, '@f ' + TUNE, 'f')
    x = p.part('xylo', gain=5.0)
    x.play(1, '@mf ' + TUNE, 'mf', tr=12)
    # the low brass laughs along
    tb = p.part('trombones', gain=-4.0)
    lo = {'D': ('D3', 'A3', 'F#3'), 'G': ('G2', 'D3', 'B3'), 'A': ('A2', 'E3', 'C#4'), 'Bm': ('B2', 'F#3', 'D4'), 'Em': ('E3', 'B3', 'G3'), 'D/F#': ('F#2', 'D3', 'A3'), 'D/A': ('A2', 'F#3', 'D4'), 'A7': ('A2', 'G3', 'C#4')}
    hn = p.part('horns', gain=-5.0)
    for i, (t, d, c) in enumerate(p.harmony):
        a, b, e = lo[c.name]
        up = [n[:-1] + str(int(n[-1]) + (1 if int(n[-1]) < 3 or n in ('D3',) else 0)) for n in (b, e)]
        if i + 1 in ANSWERS:
            tb.play(i + 1, f"r:2 {a}:1/2. {a}. {a}:1^. |", 'f')
            hn.play(i + 1, f"r:2 {up[0]}+{up[1]}:1/2. {up[0]}+{up[1]}. {up[0]}+{up[1]}:1^. |", 'f')
        else:
            tb.play(i + 1, f"{a}+{b}:1/2^. r:1 {a}+{b}:1/2^. r:1 {a}+{b}:1^. |", 'mf')
            hn.play(i + 1, f"{up[0]}+{up[1]}:1/2^. r:1 {up[0]}+{up[1]}:1/2^. r:1 {up[0]}+{up[1]}:1^. |", 'mf')
    # a piccolo that has had too much cake
    pc = p.part('piccolo', gain=1.0)
    pc.play(4, "r:2 @f E6:1/4 F#6 G6 A6 B6 C#7 D7 E7 |", 'f')
    pc.play(8, "r:2 @f A6:1/4 B6 A6 G6 F#6 E6 D6 C#6 |", 'f')
    pc.play(9, "@mf D7:1/2. B6. G6. B6. D7. G6. B6. D7. | E7:1/2. D7. B6. G6. B6. D7. B6. G6. | F#6:1/2. A6. D7. F#7. D7. A6. F#6. A6. | "
               "D7:1/2. D7. D7:1^. @f F#6:1/4 G6 A6 B6 C#7 D7 E7 F#7 |", 'mf')
    pc.play(13, "@f G7:1/2. E7. B6. E7. G6. B6. E7. G7. | F#7:1/2. D7. A6. D7. F#6. A6. D7. F#7. | E7:1/2. C#7. A6. C#7. G6. A6. C#7. E7. | "
                "D7:1/2. D7. D7:1^. r:2 |", 'f')
    g = p.part('glock', gain=4.0, ring=1.0, arc=0)
    for k, n in ((1, 'D6'), (3, 'B6'), (5, 'F#6'), (7, 'B6'), (9, 'B6'), (11, 'A6'), (13, 'G6'), (15, 'E6')):
        g.play(k, f'{n}:1 r:3 |', 'mf')
    v = p.part('violins1', art='spic', gain=-6.0)
    on = {'D': 'A4+F#5', 'G': 'B4+G5', 'A': 'A4+E5', 'Bm': 'B4+F#5', 'Em': 'B4+G5', 'D/F#': 'A4+F#5', 'D/A': 'A4+F#5', 'A7': 'A4+G5'}
    for i, (t, d, c) in enumerate(p.harmony):
        if i >= 8 and i + 1 not in ANSWERS:
            n = on[c.name]
            v.play(i + 1, f'{n}:1/4^ {n} {n} {n}^ {n} {n} {n}^ {n} {n} {n} {n}^ {n} {n}^ {n} {n} {n} |', 'mf')
    return p


def score(name='dans'):
    every = [tromme, bas, alle]
    return [f() for f in every if name in ('dans', 'dans_' + f.__name__)]


def render(name='dans'):
    """Mix the band as a group: fixed relations, one common ceiling."""
    done = {}
    for p in score():
        print(f'== {p.id}', flush=True)
        lint.check(p)
        lint.roll(p, os.path.join(CACHE, 'report', p.id) + '_roll.png')
        y, stems, raw, _ = R.play(p)
        y = M.balance(y, True, 0.35, 2.5) if p.id != 'dans_tromme' else M.shape(y, [(24, -10), (40, 0), (16000, 0)], True)
        y = y * 10 ** ((LEVEL[p.id] - M.loudness(y, True)) / 20)
        y, lim = M.limit(y, True, -5.5)
        done[p.id] = (p, y)
        print('   balance:', ' '.join(f'{k}{v:+.0f}' for k, v in V.balance_report(stems)), f'lim {lim:.1f}')
    tot = sum(y for _, y in done.values())
    print(f'   drums alone {M.loudness(done["dans_tromme"][1], True):.1f} LUFS, everybody {M.loudness(tot, True):.1f} LUFS, true peak {M.true_peak(tot):.1f} dBTP')
    for k, (p, y) in done.items():
        _, e = R.deliver(p, y)
        print(k)
        V.report(k, e, os.path.join(CACHE, 'report', k))
