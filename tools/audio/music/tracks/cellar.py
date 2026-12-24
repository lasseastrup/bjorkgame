"""The cellar choir: seven friends, one song.

A stereo base (harp, plucked bass, a small organ, and the last line of every verse on something
like a celesta) and one mono stem per friend. Every friend sings its own line, sings along in the
line that belongs to everybody, and keeps a little figure going on beats two and three. All
stems are played at gain 1 and mixed here as a group, so that any selection of friends is a band.
"""
import os

import numpy as np

from engine import arrange as A, lint, mix as M, render as R, verify as V
from engine.config import CACHE
from engine.score import Piece

from .tune import CHORDS, song

WHO = {'muffin': 0.0, 'boble': 0.0, 'mos': 0.0, 'sol': 0.0, 'fnug': -1.0, 'prut': 0.0, 'horn': 0.0}
BASE_LUFS, STEM_LUFS = -21.5, -25.4


def piece(id, **kw):
    p = Piece(id, bpm=132, beats=3, bars=32, room='chamber', wet=2.0, group='cellar', comp=(1.0, 0), arc=1.2, **kw)
    p.chords(CHORDS + CHORDS)
    return p


def base():
    p = piece('cellar_base')
    hp = p.part('harp', gain=2.0, ring='chord')
    A.arp(hp, p.slice(1, 16), 38, [0, '-', 2, 3, 4, 3], v='mp')
    A.arp(hp, p.slice(17, 16), 38, [0, 2, 3, 4, 5, 3], v='mp')
    cb = p.part('basses', art='pizz', gain=3.0)
    cb.play(1, "D2:2 r:1 | D2:1 r A1 | G2:2 r:1 | A2:1 r E2 | D2:2 r:1 | B1:1 r C#2 | E2:2 r:1 | A2:1 r E2 | "
               "G2:2 r:1 | G2:1 r G2 | F#2:2 r:1 | B1:1 r F#2 | E2:2 r:1 | A2:2 r:1 | A1:1 r C#2 | D2:1 r D2 | "
               "D2:2 r:1 | D2:1 r A1 | G2:2 r:1 | A2:1 r E2 | D2:2 r:1 | B1:1 r C#2 | E2:2 r:1 | A2:1 r E2 | "
               "G2:2 r:1 | G2:1 r G2 | F#2:2 r:1 | B1:1 r F#2 | E2:2 r:1 | A2:2 r:1 | A1:1 r C#2 | D2:1 r D2 |", 'mf')
    og = p.part('organ', gain=0.0, soft=.05, wet=2)
    A.pad(p, [og, og, og], p.harmony, 55, 72, v=[(1, 'p'), (13, 'mp'), (17, 'p'), (29, 'mp')], centre=63, loop=True,
          passing=False)
    gl = p.part('glock', gain=2.0, ring=2.0, dark=.25)
    for b in (13, 29):
        gl.play(b, song(13, 16), 'mf', tr=24)
    body = p.part('harp_sing', 'harp', gain=-1.0, ring=1.2)
    for b in (13, 29):
        body.play(b, song(13, 16), 'mp', tr=12)
    return p


def _figure(part, piece, text, skip, **kw):
    """Figure on beats 2 and 3 in every bar that is not in `skip`; text: {chord: 'tokens'}."""
    for i, (t, d, c) in enumerate(piece.harmony):
        if i + 1 not in skip:
            part.play(i + 1, text[c.name] + ' |', **kw)


ALL = (13, 14, 15, 16, 29, 30, 31, 32)


def muffin():
    p = piece('cellar_muffin', stereo=False)
    x = p.part('xylo', gain=0.0)
    x.play(1, "D5+D6:1 E5+E6 F#5+F#6 | A5+A6:3/2 A5:1/4 A6 F#5+F#6:1 |", 'f')
    fig = {'D': 'r:1 F#5:1/2 A5 D6 A5', 'G': 'r:1 G5:1/2 B5 D6 B5', 'A': 'r:1 E5:1/2 A5 C#6 A5', 'Bm': 'r:1 F#5:1/2 B5 D6 B5',
           'Em': 'r:1 G5:1/2 B5 E6 B5', 'D/F#': 'r:1 F#5:1/2 A5 D6 A5'}
    _figure(x, p, fig, (1, 2) + ALL, v='mp')
    for b in (13, 29):
        x.play(b, "G5:1/2 G5 A5 A5 B5 B5 | A5 A6 F#5 F#6 D5 D6 | E5 E6 F#5 F#6 E5 E6 | D5+D6:1 A5:1/2. A5. D6:1. |", 'mf')
    return p


def boble():
    p = piece('cellar_boble', stereo=False)
    m = p.part('marimba', gain=0.0)
    m.play(3, "B4+D5:1/ A4+C#5/ G4+B4/ | E4+A4:3/ |", 'f')
    fig = {'D': 'r:1 F#4+A4:2/', 'G': 'r:1 G4+B4:2/', 'A': 'r:1 E4+A4:2/', 'Bm': 'r:1 F#4+B4:2/', 'Em': 'r:1 G4+B4:2/',
           'D/F#': 'r:1 F#4+A4:2/'}
    _figure(m, p, fig, (3, 4) + ALL, v='p')
    drop = p.part('marimba_drops', 'marimba', gain=0.0)
    for b in range(5, 33, 4):
        if b not in ALL:
            drop.play(b, "r:5/2 D3:1/2 |", 'mp')
    for b in (13, 29):
        m.play(b, "E4:1/ F#4/ G4/ | F#4/ D4/ A3/ | C#4/ D4/ C#4/ | A3+F#4:3/ |", 'mf')
    return p


def mos():
    p = piece('cellar_mos', stereo=False)
    b = p.part('bassoon', gain=0.0)
    b.play(5, "@f F#3:1 G3 A3 | B3 C#4 D4 | B3:2 G3:1 | A3:3, |", 'f')
    fig = {'D': 'r:1 A3. F#3.', 'G': 'r:1 B3. G3.', 'A': 'r:1 A3. E3.', 'Bm': 'r:1 B3. F#3.', 'Em': 'r:1 B3. G3.',
           'D/F#': 'r:1 A3. F#3.'}
    _figure(b, p, fig, (5, 6, 7, 8) + ALL, v='mp')
    for k in (13, 29):
        b.play(k, "@mf B3:1 A3 G3 | F#3 A3 F#3 | G3 A3 G3 | F#3:3, |", 'mf')
    return p


def sol():
    p = piece('cellar_sol', stereo=False)
    f = p.part('fiddle', gain=0.0)
    f.play(9, "@f B4:1 C#5 D5 | *D5 E5:1 D5:3/2 B4:1/2 | A4:3/2 *G4 F#4:3/2 | B4:3, |", 'f')
    fig = {'D': 'r:1 D5:1/2. A4. F#5:1.', 'G': 'r:1 D5:1/2. B4. G5:1.', 'A': 'r:1 C#5:1/2. A4. E5:1.', 'Bm': 'r:1 D5:1/2. B4. F#5:1.',
           'Em': 'r:1 E5:1/2. B4. G5:1.', 'D/F#': 'r:1 D5:1/2. A4. F#5:1.'}
    _figure(f, p, fig, (9, 10, 11, 12) + ALL, v='p', art='spic')
    f.play(13, "@mf E5:1/2 G5 B5:2 | A5:2 F#5:1 | G5:2 E5:1 | F#5:3, |", 'mf')
    f.play(29, "@f E5:1/2 G5 B5:2 | A5:2 F#5:1 | G5:1 A5 C#6 | D6:3, |", 'f')
    return p


def fnug():
    p = piece('cellar_fnug', stereo=False)
    c = p.part('piccolo', gain=0.0)
    g = p.part('glock', gain=0.0, ring=1.6)
    c.play(17, "@mf D6:1 E6 F#6 | A6:2 F#6:1 | B6 A6 G6 | E6:3, |", 'mf')
    g.play(17, "D7:1 E7 F#7 | A7:2 F#7:1 | B6 A6 G6 | E6:3 |", 'mp')
    fig = {'D': 'r:2 A6:1/2 D7', 'G': 'r:2 B6:1/2 D7', 'A': 'r:2 A6:1/2 C#7', 'Bm': 'r:2 B6:1/2 F#7', 'Em': 'r:2 G6:1/2 B6',
           'D/F#': 'r:2 A6:1/2 F#7'}
    _figure(g, p, fig, (17, 18, 19, 20) + ALL, v='mp')
    figp = {'D': 'r:1 F#6. r', 'G': 'r:1 G6. r', 'A': 'r:1 E6. r', 'Bm': 'r:1 F#6. r', 'Em': 'r:1 G6. r', 'D/F#': 'r:1 F#6. r'}
    _figure(c, p, figp, (17, 18, 19, 20) + ALL, v='p')
    for k in (13, 29):
        c.play(k, "@mp G6:1 A6 B6 | A6 F#6 D6 | E6 F#6 E6 | D6:3%2, |", 'mp')
        g.play(k, "r:1/2 B6 r B6 r D7 | r D7 r A6 r F#6 | r G6 r A6 r G6 | F#6:1/2 A6 D7 F#7 A7:1 |", 'p')
    return p


def prut():
    p = piece('cellar_prut', stereo=False)
    t = p.part('tuba', gain=0.0)
    t.play(21, "@f F#2:1 G2 A2 | B2 C#3 D3 | B2 A2 G2 | A2:3, |", 'f')
    fig = {'D': 'r:1 A2. F#2.', 'G': 'r:1 D3. B2.', 'A': 'r:1 E3. C#3.', 'Bm': 'r:1 F#2. D3.', 'Em': 'r:1 B2. G2.',
           'D/F#': 'r:1 A2. D3.'}
    _figure(t, p, fig, (21, 22, 23, 24) + ALL, v='mp')
    for k in (13, 29):
        t.play(k, "@mf E2:1 F#2 G2 | A2:2 A2:1' | A2:1 D3 C#3 | D3:1. A2. D2. |", 'mf')
    return p


def horn():
    p = piece('cellar_horn', stereo=False)
    c, h = p.part('solocello', gain=0.0, soft=.05), p.part('horn', gain=-1.0, soft=.03)
    for x, d in ((c, 'f'), (h, 'mf')):
        x.play(25, f"@{d} B3:1 C#4 D4 | E4 D4 B3 | A3:2 F#3:1 | B3:3, |", d)
    fig = {'D': 'r:1 D4:2,', 'G': 'r:1 D4:2,', 'A': 'r:1 C#4:2,', 'Bm': 'r:1 D4:2,', 'Em': 'r:1 B3:2,', 'D/F#': 'r:1 D4:2,'}
    fig2 = {'D': 'r:1 F#3:2,', 'G': 'r:1 B3:2,', 'A': 'r:1 E3:2,', 'Bm': 'r:1 F#3:2,', 'Em': 'r:1 G3:2,', 'D/F#': 'r:1 A3:2,'}
    _figure(h, p, fig, (25, 26, 27, 28) + ALL, v='p')
    _figure(c, p, fig2, (25, 26, 27, 28) + ALL, v='p')
    for k in (13, 29):
        c.play(k, "@mf G3:2 B3:1 | D4:2 A3:1 | C#4:1 A3 G3 | F#3:3, |", 'mf')
        h.play(k, "@mp E4:3 | D4:2 F#3:1 | E3:1 D4 C#4 | A3:3, |", 'mp')
    return p


def score(name='cellar'):
    fs = dict(cellar_base=base, cellar_muffin=muffin, cellar_boble=boble, cellar_mos=mos, cellar_sol=sol, cellar_fnug=fnug,
              cellar_prut=prut, cellar_horn=horn)
    return [f() for k, f in fs.items()] if name == 'cellar' else [fs[name]()]


def render(name='cellar'):
    """Mix the band as a group: fixed relation between base and friends, one common ceiling."""
    done = {}
    for p in score():
        print(f'== {p.id}', flush=True)
        lint.check(p)
        y, stems, raw, _ = R.play(p)
        if not p.stereo:
            y = np.repeat(y.mean(1, keepdims=True), 2, axis=1)
        y = M.balance(y, True, 0.35, 2.5) if p.id == 'cellar_base' else M.shape(y, [(20, -14), (35, 0), (16000, 0)], True)
        want = BASE_LUFS if p.id == 'cellar_base' else STEM_LUFS + WHO[p.id.split('_')[1]]
        y = y * 10 ** ((want - M.loudness(y, True)) / 20)
        y, lim = M.limit(y, True, -6.5 if p.id == 'cellar_base' else -9.0)
        done[p.id] = (p, y)
        print('   balance:', ' '.join(f'{k}{v:+.0f}' for k, v in V.balance_report(stems)), f'lim {lim:.1f}')
    tot = sum(y for _, y in done.values())
    print(f'   base alone {M.loudness(done["cellar_base"][1], True):.1f} LUFS, everybody {M.loudness(tot, True):.1f} LUFS, '
          f'true peak {M.true_peak(tot):.1f} dBTP')
    for k, (p, y) in done.items():
        _, e = R.deliver(p, y if p.stereo else y[:, :1])
        print(k)
        V.report(k, e, os.path.join(CACHE, 'report', k))
