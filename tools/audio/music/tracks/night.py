"""Night in the dark forest: enchanted, not frightening.

Farvesangen hides in D minor. No instrument plays more than one line of it: solo cello (red and
blue), a low breathy flute (green), a muted horn (yellow), then cello and clarinet together. On
the last note of the yellow line the tune refuses to turn dark (B natural over G): the fireflies.
Far below everything a very slow heart beats, because the hill is somebody.
"""
from engine import arrange as A
from engine.score import Piece

CHORDS = ('Dm9 | G/D | Dm9 | G/D | '
          'Dm | Dm/C | Bbmaj7 | A7sus4:2 A:1 | F | Bbmaj7 | Gm7 | A7sus4 | '
          'Gm9 | C9 | F/A | G/B | Gm6/Bb | Dm/A | A7sus4:2 A7:1 | Dadd9 | '
          'Dm9 | Bbmaj7 | Gm9 | A7sus4 |')


def score():
    p = Piece('night', bpm=67.5, beats=3, bars=24, room='dream', wet=-1.0, lufs=-19.5, arc=2.2, comp=(1.4, 1.0),
              key=[(1, ('D', 'dorian')), (5, ('D', 'minor')), (13, ('D', 'minor')), (16, ('D', 'dorian')), (17, ('D', 'minor')),
                   (20, ('D', 'major')), (21, ('D', 'minor'))],
              solo=['solocello', 'flute', 'horn'], target={63: -9, 100: -3, 160: -1, 2500: -13, 4000: -17, 6300: -21, 10000: -27},
              tune=[(1, ['clarinet', 'glock'], -8), (5, ['solocello'], 0), (9, ['flute'], -1), (13, ['horn'], -1),
                    (17, ['solocello', 'clarinet'], 0), (21, ['glock', 'horn'], -6)])
    p.chords(CHORDS)

    # ---- the hidden tune ---------------------------------------------------------------
    c = p.part('solocello', gain=3.0, wet=0.5, soft=.05)
    c.play(5, "@mp D3:1 E3 F3 | A3:2 F3:1 | @<mf Bb3:1 A3 G3 | @>p E3:3, |", 'mp')
    c.play(10, "r:1 @p D3:1 F3 | G3:3/2 F3:1/2 E3:1 | @>pp D3:2 C#3:1, |", 'p')
    c.play(17, "@mf G3:1 A3 Bb3 | A3 F3 D3 | @>mp E3:1 F3:3/2 E3:1/2 | @>p D3:3, |", 'mf')
    f = p.part('flute', gain=3.5, wet=1.0, soft=.04, dark=.1)
    f.play(6, "r:2 @pp A4:1/2 C5 | D5:3, | r:3 | "
              "@mp F4:1 G4 A4 | @<mf Bb4:1 C5 D5 | Bb4:2 G4:1 | @>p A4:3, |", 'pp')
    f.play(16, "r:1/2 @p D5:1/2 G5 B5:3/2, | r:3 | r | r | r:1/2 @p F#5:1/2 A5 E5:3/2, |", 'p')
    h = p.part('horn', gain=2.5, art='mute', wet=1.5, soft=.05)
    h.play(13, "@mp Bb3:1 C4 D4 | @<mf E4:1 D4 Bb3 | A3:2 F3:1 | @>p B3:3, |", 'mp')
    h.play(21, "r:3 | @pp D3:1 E3 F3 | @<p A3:3~ | @>pp A3:3, |", 'pp')
    cl = p.part('clarinet', gain=2.0, wet=1.0, soft=.05)
    cl.play(1, "r:2 @p A4:1/2 F4 | r:3 | r:2 A4:1/2 F4 | D4:3, |", 'p')                                # an owl
    cl.play(9, "@p A3:1 Bb3 C4 | D4:2 F4:1 | D4:2 Bb3:1 | E4:3, |", 'p')
    cl.play(17, "@mp G4:1 A4 Bb4 | A4 F4 D4 | @>p E4:1 F4:3/2 E4:1/2 | @>pp F#4:3, |", 'mp')

    # ---- what the trees stand in -------------------------------------------------------
    cb, vc = p.part('basses', gain=0.0, soft=.15), p.part('celli', gain=-1.0, soft=.15)
    low = ("@pp D2:6~ | D2:3 ".replace('6~ | D2:3 ', '3~ | D2:3~ | D2:3~ | D2:3, | ') +
           "@p D2:3 | C2:3 | Bb1:3 | A1:3, | F2:3 | Bb1:3 | G1:3 | A1:3, | "
           "@mp G1:3 | C2:3 | A1:3 | B1:3 | Bb1:3 | A1:3~ | @>p A1:3 | D2:3, | @pp D2:3 | Bb1:3 | G1:3 | A1:3, |")
    cb.play(1, low, 'pp')
    vc.play(1, "@pp D2+A2:3~ | D2+A2:3~ | D2+A2:3~ | D2+A2:3, | r:3 | r | r | r | @pp C3:3 | D3:3 | D3:3 | E3:3, | "
               "@p G2+D3:3 | G2+E3:3 | A2+C3:3 | @>pp G2+D3:3, | r:3 | r | r | r | @pp D3+A3:3 | D3+A3:3 | D3+G3:3 | D3+A3:3, |", 'pp')
    va, v2 = p.part('violas', gain=-1.0, soft=.25, wet=1), p.part('violins2', gain=-2.0, soft=.25, wet=1)
    tunes = [A.melody_of(p, k) for k in ('solocello', 'flute', 'horn', 'clarinet')]
    A.pad(p, [va, va, v2], p.slice(5, 16), 57, 74, centre=64, avoid=tunes,
          v=[(5, 'pp'), (9, 'p'), (12, 'p'), (14, 'mp'), (16, 'p'), (17, 'p'), (18, 'mp'), (20.9, 'pp')])
    # mist and stars
    v1 = p.part('violins1', gain=0.0, soft=.4, wet=2)
    v1.play(1, "@ppp A5:3 | @<pp B5:3 | A5:3 | @>ppp B5:3, |", 'ppp', art='trem')
    v1.play(13, "@pp D5:3 | E5:3 | @<p F5:3 | @<mp G5:3, | @p G5:2 E5:1 | F5:3 | D5:2 C#5:1 | @>ppp F#5:3, |", 'pp')
    v1.play(21, "@ppp A5:3 | @<pp D6:3 | D6:3~ | @>ppp D6:3, |", 'ppp', art='trem')
    g = p.part('glock', gain=2.0, wet=2, ring=3.4, arc=0, metric=0)
    g.play(1, "r:1 E7:2 | r:3 | r:3/2 A6:3/2 | r:2 D7:1 | r:3 | r:2 F6:1 | r:3 | r:1 E7:2 | r:3 | r:2 D7:1 | r:3 | r:3/2 E7 | "
              "r:3 | r:2 E7:1 | r:3 | @mp G6:1/2 B6 D7 F#7 G7:1 | r:3 | r:3 | r | @p r:1 A6:1/2 D7 F#7:1 | "
              "@mp D6:1 E6 F6 | A6:3 | r:3 | r:3/2 E7:3/2 |", 'p')
    hp = p.part('harp', gain=3.0, ring='chord', wet=0.5)
    hp.play(1, "@p D2:1/2 A2 E3 F3 A3 E3 | D2 B2 D3 G3 B3 G3 | D2 A2 E3 F3 A3 E4 | D2 B2 D3 G3 B3 D4 | "
               "D2 A2 D3 F3 A3 F3 | C2 A2 D3 F3 A3 D4 | Bb1 F2 D3 F3 A3 D4 | A1 E2 A2 D3 C#3 E3 | "
               "F2 C3 F3 A3 C4 A3 | Bb1 F2 D3 F3 A3 F3 | G1 D2 Bb2 D3 F3 Bb3 | A1 E2 A2 D3 E3 A3 | "
               "@mp G1 D2 Bb2 D3 A3 Bb3 | C2 G2 Bb2 D3 E3 Bb3 | A1 F2 C3 F3 A3 C4 | B1 G2 B2 D3 G3 B3 | "
               "Bb1 G2 D3 E3 G3 D4 | A1 F2 A2 D3 F3 A3 | A1 E2 A2 D3 C#3 G3 | D2 A2 E3 F#3 A3 D4 | "
               "@p D2 A2 E3 F3 A3 E3 | Bb1 F2 D3 F3 A3 D4 | G1 D2 Bb2 D3 G3 D4 | A1 E2 A2 D3 E3 A3 |", 'p')
    m = p.part('marimba', gain=1.0, wet=1, arc=0, metric=0)                                       # old wood, dripping
    m.play(1, "@pp r:3 | r:5/2 D4:1/2 | r:3 | r:2 G3:1/2 D4 | r:3 | r | r:5/2 A3:1/2 | r:3 | r | r:5/2 F4:1/2 | r:3 | r:2 E4:1/2 A3 | "
              "r:3 | r:3 | r | r | r:5/2 G3:1/2 | r:3 | r | r | r:5/2 A3:1/2 | r:3 | r:2 Bb3:1/2 G3 | r:3 |", 'pp')

    # ---- a very slow heart, and small lights ---------------------------------------------
    d = p.part('heart', 'perc', seat='bassdrum', gain=2.0, wet=1)
    for b in range(1, 25, 2):
        d.hit(b, 0, 'bassdrum', 'pp')
        d.hit(b, 0.75, 'bassdrum', 'ppp')
    q = p.part('lights', 'perc', gain=-1.0, wet=2.5)
    q.hit(1, 0, 'tamtam', 'ppp', gain=-4)
    q.hit(9, 0, 'triangle', 'p')
    q.hit(13, 0, 'chimes', 'pp')
    q.hit(16, 0, 'belltree', 'p', gain=-1)
    q.hit(20, 0, 'triangle', 'p')
    q.hit(20, 1, 'chimes', 'p')
    q.swell(16, 0, 'swell_soft', 'p', gain=-4)
    q.hit(4, 2, 'woodlo', 'pp', gain=-4)
    q.hit(12, 1.5, 'woodlo', 'pp', gain=-4)
    return p
