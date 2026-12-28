"""Everybody sleeps: a lullaby for Gab, his dreams and whoever is the only one awake.

Two layers that start together and stay in step:

vugge_boks    a music box. It rocks, and on top of it goes Farvesangen, so slowly that one hardly knows it again
vugge_himmel  the sky behind it: strings with a cloth over them, a flute that breathes, a horn in its sleep

Nothing ever leaves D. The dream plays Mester Jakob on its bells over this (src/story/hunts/gab.js: eight
lines, in any order, whenever somebody is found), and a round fits everywhere if the ground stands still.
Two beats of the bells are one second: 120 to the minute, and the box counts along in halves.
"""
import os

from engine import lint, mix as M, render as R, verify as V
from engine.config import CACHE
from engine.score import Piece

BARS = 24
LEVEL = {'vugge_boks': -24.5, 'vugge_himmel': -23.0}

#: Farvesangen without the two notes that want to go somewhere: only what can lie down on a D
TUNE = ("@mp D5:2 E5:1 F#5 | A5:3 F#5:1 | B5:2 A5:1 F#5 | @>p E5:4 | "
        "@mp F#5:2 A5:1 B5 | D6:3 B5:1 | A5:2 F#5:1 E5 | @>p D5:4 | "
        "@mp B5:2 D6:1 E6 | F#6:2 E6:1 D6 | B5:2 A5:1 F#5 | A5:4 | "
        "B5:2 A5:1 F#5 | A5:2 F#5:1 D5 | E5:2 F#5:1 E5 | @>p D5:4 | "
        "r:4 | r:2 @p A5:1 D6 | r:4 | r:2 F#5:1 A5 | r:4 | r:2 B5:1 D6 | @p E6:2 D6:2 | @>pp A5:4 |")


def piece(id, **kw):
    p = Piece(id, bpm=120, beats=4, bars=BARS, room='dream', wet=0.0, group='vugge', comp=(1.3, 0), arc=1.4, kbps=96, key=[(1, ('D', 'major'))], **kw)
    p.chords(' | '.join(['Dadd9'] * BARS) + ' |')
    return p


def boks():
    p = piece('vugge_boks', tune=[(1, ['glock', 'harp'], 1)])
    # the comb: every pin a plucked string and a drop of glass
    h = p.part('harp', gain=3.0, wet=0.5)
    rock = ('D4:1 A4 F#4 A4', 'D4:1 B4 F#4 B4', 'D4:1 A4 E4 A4', 'D4:1 A4 F#4 A4')
    for k in range(BARS):
        h.play(k + 1, rock[k % 4] + ' |', 'pp' if k % 8 in (3, 7) else 'p')
    t = p.part('tune', 'harp', gain=2.5, wet=0.5)
    t.play(1, TUNE, 'mp')
    g = p.part('glock', gain=0.5, wet=1.0, ring=2.6, arc=0, metric=0)
    g.play(1, TUNE, 'p', tr=12)
    return p


def himmel():
    p = piece('vugge_himmel', target={63: -9, 100: -3, 160: -1, 2500: -13, 4000: -17, 6300: -21, 10000: -27})
    cb, vc = p.part('basses', gain=-1.0, soft=.3), p.part('celli', gain=-1.0, soft=.3, wet=.5)
    cb.play(1, '@pp ' + ' | '.join(['D2:4~'] * (BARS - 1) + ['D2:4,']) + ' |', 'pp')
    vc.play(1, '@pp ' + ' | '.join(['D3+A3:4~'] * 7 + ['D3+A3:4,'] + ['D3+A3:4~'] * 7 + ['D3+A3:4,'] + ['D3+A3:4~'] * 7 + ['D3+A3:4,']) + ' |', 'pp')
    va, v2 = p.part('violas', gain=-1.0, soft=.4, wet=1), p.part('violins2', gain=-2.0, soft=.4, wet=1)
    va.play(1, '@pp F#4:4~ | F#4:4 | E4:4~ | E4:4 | F#4:4~ | F#4:4 | E4:4 | F#4:4, | '
               '@p B4:4~ | B4:4 | A4:4~ | A4:4 | B4:4 | A4:4 | @>pp E4:4 | F#4:4, | '
               '@pp F#4:4~ | F#4:4 | E4:4~ | E4:4 | F#4:4~ | F#4:4 | E4:4 | F#4:4, |', 'pp')
    v2.play(1, '@pp A4:4~ | A4:4 | B4:4~ | B4:4 | A4:4~ | A4:4 | B4:4 | A4:4, | '
               '@p D5:4~ | D5:4 | D5:4~ | D5:4 | E5:4 | D5:4 | @>pp B4:4 | A4:4, | '
               '@pp A4:4~ | A4:4 | B4:4~ | B4:4 | D5:4~ | D5:4 | B4:4 | A4:4, |', 'pp')
    # the stars: somebody shakes them, very gently
    v1 = p.part('violins1', gain=0.0, soft=.5, wet=2)
    v1.play(1, '@ppp A5:4~ | A5:4 | B5:4~ | B5:4 | A5:4~ | A5:4 | B5:4 | A5:4, | '
               'D6:4~ | D6:4 | E6:4~ | E6:4 | D6:4~ | D6:4 | B5:4 | A5:4, | '
               'A5:4~ | A5:4 | B5:4~ | B5:4 | D6:4~ | D6:4 | E6:4 | D6:4, |', 'ppp', art='trem')
    f = p.part('flute', gain=2.0, wet=1.5, soft=.06, dark=.1)
    f.play(3, 'r:2 @pp F#5:2 | A5:4, |', 'pp')
    f.play(7, 'r:2 @pp A5:2 | B5:3 A5:1, |', 'pp')
    f.play(11, 'r:2 @p D6:2 | @>pp A5:4, |', 'p')
    f.play(15, 'r:2 @pp B5:2 | @>ppp A5:4, |', 'pp')
    h = p.part('horn', gain=1.5, art='mute', wet=1.5, soft=.08)
    h.play(17, '@pp D4:2 E4:1 F#4 | A4:4, | @p B4:2 A4:1 F#4 | E4:4, | F#4:2 A4:1 B4 | A4:4, | @>pp E4:2 F#4:1 E4 | D4:4, |', 'pp')
    hp = p.part('harp', gain=1.0, ring='chord', wet=1.0)
    for k in (1, 9, 17):
        hp.play(k, '@p D3:1/2 A3 D4 F#4 A4 D5 F#5 A5 |', 'p')
    for k in (5, 13, 21):
        hp.play(k, '@pp D3:1/2 A3 D4 E4 A4 D5 E5 A5 |', 'pp')
    g = p.part('glock', gain=0.0, wet=2, ring=3.2, arc=0, metric=0)
    for k, x in ((2, 'r:3 A6:1'), (6, 'r:1 E7:3'), (10, 'r:3 D7:1'), (14, 'r:2 B6:2'), (18, 'r:3 F#7:1'), (22, 'r:1 A6:3')):
        g.play(k, x + ' |', 'pp')
    return p


def score(name='vugge'):
    every = [boks, himmel]
    return [f() for f in every if name in ('vugge', 'vugge_' + f.__name__)]


def render(name='vugge'):
    """Both layers at once: fixed relations, one common ceiling."""
    done = {}
    for p in score():
        print(f'== {p.id}', flush=True)
        lint.check(p)
        lint.roll(p, os.path.join(CACHE, 'report', p.id) + '_roll.png')
        y, stems, raw, _ = R.play(p)
        y = M.balance(y, True, 0.35, 2.5)
        y = y * 10 ** ((LEVEL[p.id] - M.loudness(y, True)) / 20)
        y, lim = M.limit(y, True, -6.0)
        done[p.id] = (p, y)
        print('   balance:', ' '.join(f'{k}{v:+.0f}' for k, v in V.balance_report(stems)), f'lim {lim:.1f}')
    tot = sum(y for _, y in done.values())
    print(f'   box alone {M.loudness(done["vugge_boks"][1], True):.1f} LUFS, both {M.loudness(tot, True):.1f} LUFS, true peak {M.true_peak(tot):.1f} dBTP')
    for k, (p, y) in done.items():
        _, e = R.deliver(p, y)
        print(k)
        V.report(k, e, os.path.join(CACHE, 'report', k))
