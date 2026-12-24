"""Hr. Graa and his monster.

An upright piano plays his four notes, A F E D, as dry as ever, but alone. A cello, somewhere behind
him, knows the tune and plays it back. He stops. He tries it from the other end: D E F A. It is
almost right. Then a violin raises one single note by a semitone, F sharp, and it is the call of
colour; that is what the tune was all the time, before he got it the wrong way round.
The strings come in with the monster's own line of the song ("lilla som natten, hvor stjerner bor").
At the end the piano has the last word, the same four notes as at the beginning, but in major, and
the violin plays them back to him the right way up.
"""
from engine.score import Piece

D, Dm = ('D', 'major'), ('D', 'minor')


def score():
    p = Piece('reunion', bpm=68, beats=3, bars=23, loop=False, room='hall', wet=0.5, tail=3.2, fade=2.0, arc=2.6, comp=(1.4, 2.0), eq=0.4,
              tempo=[(1, 70), (3, 68), (4.9, 60), (5, 66), (6.9, 60), (7, 64), (8.6, 52), (8.98, 44), (9, 66), (10.8, 64), (11, 74), (15, 80),
                     (17, 74), (18.8, 60), (19, 60), (19.9, 48), (20, 58), (21, 58), (22, 52), (24, 40)],
              key=[(1, Dm), (9, D)], solo=['fiddle', 'solocello', 'oldpiano'], lead=1.0,
              levels=[(1, 5), (8.9, 5), (9, 3), (11, 1), (14, 0), (18, -1), (19, -1.5), (21, -1), (24, -2)], ride=0.7,
              target={100: -5, 160: -2, 2500: -11, 4000: -15, 6300: -19, 10000: -25},
              tune=[(1, ['oldpiano']), (5, ['solocello']), (7, ['oldpiano']), (9, ['fiddle'], 3), (11, ['solocello', 'fiddle'], 2),
                    (15, ['violins1', 'fiddle', 'celli_tune'], 1), (19, ['fiddle'], 1), (21, ['oldpiano', 'fiddle'], 2)])
    p.chords('Dm | Dm | Dm/F | Bbmaj7 | Bbmaj7 | Gm6 | Dm | F/A | Gmaj9 | D/F# | '
             'Gmaj7 | E7/G# | D/A | Bm7 | Em9 | D/F# | G6:1 A7sus4:1 A7:1 | Bm7:2 A/C#:1 | '
             'G6:1 A7sus4:1 A7:1 | D | D | G/D | Dadd9 |')

    # ---- the man ----------------------------------------------------------------------------------
    pn = p.part('oldpiano', gain=4.0, wet=-1, ring='chord', metric=0.4)
    pn.play(1, "@mp A4:1 F4 E4 | D4:2, r:1 | @p A4:1 F4 E4 | D4:3, | r:3 | r | @p D4:1 E4 F4 | @<mp A4:2, r:1 |", 'mp')
    pn.play(21, "@p A4:1 F#4 E4 | @>pp D4:3 | r:3 |", 'p')                                         # and now they are in major
    lh = p.part('oldpiano_left', 'oldpiano', gain=1.5, wet=-1, ring='chord', metric=0.4)
    lh.play(3, "@p r:1 F3+A3:2 | r:1 Bb2+F3:2 | @pp Bb2:3 | G2+E3:3 | r:3 | r:1 A2+F3:2, |", 'p')
    lh.play(9, "@pp G2:1/2 D3 B3 r:3/2 | F#2:1/2 D3 A3 r:3/2 | "
               "@p G2:1/2 D3 F#3 B3 D4 B3 | G#2 E3 B3 D4 B3 E3 | A2 F#3 A3 D4 A3 F#3 | B2 F#3 A3 D4 F#4 D4 | "
               "@mp E2 B2 G3 B3 D4 F#4 | F#2 D3 A3 D4 F#4 D4 | G2 D3 B3 A2 E3 G3 | B2 F#3 D4 F#3 C#3 A3 | "
               "@pp G2 D3 A2 D3 A2 C#3 | D2 A2 F#3 A3 D4 A3 | D2 A2 D3 F#3 A3:1 | D2:1/2 G3 B3 D4:3/2 | D2:1/2 A2 E3 F#3:3/2 |", 'pp')

    # ---- the monster ---------------------------------------------------------------------------------
    vc = p.part('solocello', gain=3.5, wet=1, soft=.12, swell=2.2)
    vc.play(5, "@p A3:1 F3 E3 | D3:3, |", 'p')
    vc.play(10, "r:3/2 @p D3:1/2 E3 F#3 | @mp B3:1 C#4 D4 | @<mf E4:3/2 D4:1/2 B3:1 | A3:2 F#3:1 | @>mp B3:3, |", 'p')
    vc.play(15, "@mp E3:3/2 G3:1/2 B3:1 | A3:2 F#3:1 | G3:1 E3 C#3 | D3:2 E3:1, | r:3 | r:3/2 @pp D3:1/2 E3 F#3 | A3:3 | B3:3 | A3:3 |", 'mp')

    # ---- the note that turns ---------------------------------------------------------------------------
    f = p.part('fiddle', gain=4.0, wet=1.5, soft=.08, swell=2.2)
    f.play(9, "@p D5:1 E5 F#5 | @<mp A5:3, | r:3/2 @p B4:1/2 D5 F#5 | G#5:2 E5:1 | F#5:3/2 E5:1/2 D5:1 | C#5:1/2 D5 F#5 A5 B5 C#6, | "
              "@mf D6:2 B5:1 | @<f A5:1 D6 F#6 | @>mp E6:2 C#6:1 | D6:3, | "
              "@p E5:1 F#5:3/2 E5:1/2 | @>pp D5:3, | r:3 | @pp D5:1 E5 F#5 | A5:3 |", 'p')

    # ---- everybody who loves them -----------------------------------------------------------------------
    v1, ct = p.part('violins1', gain=3.0, soft=.1), p.part('celli_tune', 'celli', gain=1.0, soft=.1)
    v1.play(15, "@<f G5:1 A5 B5 | A5 F#5 D5 | E5 F#5:3/2 E5:1/2 | @>p D5:2 E5:1, |", 'mf')
    ct.play(15, "@<f G4:1 A4 B4 | A4 F#4 D4 | E4 F#4:3/2 E4:1/2 | @>p D4:2 C#4:1, |", 'mf')
    v2, va, cl, cb = p.part('violins2', gain=0.0, soft=.25), p.part('violas', gain=0.5, soft=.25), p.part('celli', gain=0.5, soft=.2), p.part('basses', gain=0.0, soft=.2)
    v2.play(9, "@ppp D4+A4:3 | @<pp D4+F#4:3 | @p F#4+B4:3 | E4+G#4:3 | D4+F#4:3 | D4+F#4:2 F#4+A4:1 | @<mf G4+D5:3 | F#4+A4:3 | @>p D5:2 C#5:1 | F#4+B4:2 E4+A4:1, | "
               "@pp D4:2 C#4:1 | D4+F#4:3 | @ppp D4+F#4:3 | D4+G4:3 | E4+F#4:3 |", 'ppp')
    va.play(9, "@ppp B3:3 | @<pp A3:3 | @p G3:3 | B3:2 D4:1 | A3:2 D4:1 | A3:2 B3:1 | @<mf B3+E4:3 | A3+D4:3 | @>p B3:1 A3+E4:2 | D4:2 A3:1, | "
               "@pp B3:1 A3+E3:2 | A3:3 | @ppp A3:3 | B3:3 | A3:3 |", 'ppp')
    cl.play(11, "@p G2+D3:3 | G#2+E3:3 | A2+D3:3 | B2+F#3:3 | @<mf E2+B2:3 | F#2+D3:3 | @>p G2:1 A2:2 | B2:2 C#3:1, | @pp G3:1 A2:2 | D3:3 | @ppp D3:3~ | D3:3~ | D3:3 |", 'p')
    cb.play(15, "@mp E2:3 | F#2:3 | @>p G2:1 A2:2 | B1:2 C#2:1, | @>pp G2:1 A1:2 | D2:3 |", 'mp')
    hn, k = p.part('horn', gain=0.0, wet=2, soft=.2), p.part('clarinet', gain=0.0, wet=2, soft=.15)
    hn.play(15, "@p B3:3 | D4:2 A3:1 | B3:1 D4 C#4 | D4:2 C#4:1, |", 'p')
    k.play(19, "@pp B4:1 A4 G4 | F#4:3, |", 'pp')
    h, g = p.part('harp', gain=1.0, wet=2, ring='chord'), p.part('glock', gain=0.0, wet=3, ring=4, arc=0)
    h.play(10, "r:3/2 @pp D4:1/2 F#4 A4 | r:3 | r | r | r | @p E3:1/2 B3 D4 G4 B4 D5 | F#3 D4 F#4 A4 D5 F#5 | G3 D4 B4 A3 D4 E4 | B3 D4 F#4 B4 A4 E4 |", 'pp')
    g.play(23, "r:1 @pp D6:1/2 E6 F#6 A6 |", 'pp')
    s = p.part('silver', 'perc', gain=-4.0, wet=3)
    s.swell(15, 0, 'swell_soft', 'p')
    s.hit(9, 2, 'chimes', 'ppp')
    s.hit(23, 0, 'triangle', 'pp')
    return p
