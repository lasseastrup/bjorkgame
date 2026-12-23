"""Title: "The drawing". A music box remembers the colour song; then somebody sings it."""
from engine import arrange as A
from engine.score import Piece

from .tune import SUNRISE, song


def score():
    p = Piece('title', bpm=90, beats=3, bars=32, room='hall', wet=1.0, solo=['flute', 'glock'], arc=2.4,
              target={2500: -9.5, 4000: -13, 6300: -17.5}, comp=(1.5, 1.0),
              tune=[(1, ['glock', 'harp_sing'], 1), (17, ['flute'], 1)])
    p.chords(SUNRISE + 'D | Bm7 | Gmaj7 | A7sus4:2 A7:1 | D/F# | Bm7 | Em9 | Am7 D7 | '
                 'Gmaj7 | A9sus4 | F#m7 | Bm B7/D# | Em7 | D/F# | G A7sus4 A7 | D |')

    # ---- 1-16: the box opens -----------------------------------------------------
    box = p.part('glock', gain=4.5, wet=-2, ring=2.6)
    box.play(1, '@mp ' + song(1, 8) + ' @mf ' + song(9, 12) + ' @mp ' + song(13, 16), 'mp', tr=24)
    pins = p.part('glock_pins', gain=1.0, wet=-2, ring=1.6, arc=0)           # the box's own little comb
    pins.play(1, "r:1/2 A5 r A5 r A5 | r A5 r D6 r A5 | r B5 r D6 r B5 | r A5 r B5 r A5 | "
                 "r A5 r D6 r D6 | r D6 r F#6 r F#6 | r G5 r B5 r B5 | r E5 A5 C#6 E6 A5 | "
                 "r G5 r D6 r F#6 | r G#5 r B5 r D6 | r A5 r D6 r A5 | r F#5 B5 D6 F#6 D6 | "
                 "r B5 r D6 r D6 | r F#5 r A5 r F#5 | r G5 r A5 r G5 | r F#5 A5 D6 F#6 A6 |", 'pp')
    sing = p.part('harp_sing', gain=0, wet=0, ring=1.4)                       # gives the box a body
    sing.play(1, '@pp ' + song(1, 16), 'pp', tr=12)
    harp = p.part('harp', gain=3.0, ring='chord')
    harp.cue([(1, 1.5), (16, 1.5), (18, -1.0), (33, -1.0)])
    harp.play(1, "D3:1/2 A3 E4 F#4 A4:1 | F#2:1/2 D3 A3 D4 F#4:1 | G2:1/2 D3 B3 D4 F#4:1 | A2:1/2 E3 A3 D4 C#4:1 | "
                 "D3:1/2 A3 D4 F#4 A4:1 | B2:1/2 F#3 A3 D4 F#4:1 | E3:1/2 B3 D4 G4 B4:1 | A2:1/2 E3 B3 D4 C#4:1 | "
                 "G2:1/2 D3 F#3 B3 D4 F#4 | G#2 D3 E3 B3 D4 E4 | A2 D3 F#3 A3 D4 F#4 | B2 F#3 B3 C#4 D4 F#4 | "
                 "E3 B3 D4 G4 B4 D5 | A2 F#3 A3 D4 F#4 A4 | A2 E3 G3 C#4 E4 G4 | D3 A3 D4 F#4 A4 D5 |", 'mp')

    # ---- 17-32: the song grows a voice ---------------------------------------------
    fl = p.part('flute', gain=3.5, wet=0.5)
    fl.play(17, "@mp D5 E5 F#5 | A5:3/2 G5:1/2 F#5:1 | @<mf B5 A5 G5 | @>mp E5:3, | "
                "@mp F#5:1 G5 A5 | @<mf B5 C#6 D6 | B5:3/2 A5:1/2 G5:1 | A5:3, | "
                "@mf B5:1 C#6 D6 | @<f E6:3/2 D6:1/2 B5:1 | A5:2 F#5:1 | @>mf B5:3, | "
                "@mf G5:1 A5 B5 | A5:3/2 F#5:1/2 D5:1 | @>mp E5:1 F#5:3/2 E5:1/2 | @>p D5:3, |", 'mp')
    A.arp(harp, p.slice(17, 16), 38, [0, 2, 3, 4, 3, 2], v=[(17, 'p'), (24, 'mp'), (26, 'mf'), (29, 'mp'), (32, 'p')])
    A.gliss(harp, 24, 1.75, 1.2, 57, 84, ('D', 'mixo'), 'pp', 'mp', gain=-1)

    v1 = p.part('violins1', gain=-1.0, soft=0.12)
    v1.play(21, "@pp D5:3 | @<p D5:2 F#5:1 | @<mp E5:2 D5:1 | @>p C5:3, | "
                "@<mf G5:2 F#5:1 | E5:1 F#5 G5 | @>mp E5:2 C#5:1 | @<mf D5:3/2 D#5 | "
                "E5:2 D5:1 | @>mp D5:1 A4:2 | @>p B4:1 D5 C#5 | @>pp A4:3, |", 'pp')
    vc = p.part('celli', gain=-0.5, soft=0.12)
    vc.play(19, "@pp G2:3 | A2:3, | @p F#3:3 | B2:3 | E3:2 D3:1 | @<mp A2:3/2 D3, | "
                "@<mf G2:3 | A2:3 | F#2:2 A2:1 | B2:3/2 D#3 | E3:3 | @>mp F#3:3 | G3:1 A3 A2 | @>pp D3:3, |", 'pp')
    cb = p.part('basses', gain=-2.0, soft=0.12)
    A.copy(vc, cb, -12, bars=(23, 32), gain=-1)
    v2, va = p.part('violins2', gain=-2.0, soft=0.15), p.part('violas', gain=-1.0, soft=0.15)
    top = A.melody_of(p, 'violins1')
    A.pad(p, [va, va, v2], p.slice(19, 14), 53, 71, melody=top, centre=62, avoid=[A.melody_of(p, 'flute')],
          v=[(19, 'pp'), (22, 'p'), (24, 'p'), (26, 'mf'), (28, 'mp'), (30, 'mp'), (32.9, 'pp')])
    cl = p.part('clarinet', gain=-1.5, wet=1)
    cl.play(20, "@p r:1/2 A4 B4 D5 @<mp C#5 A4, | r:3 | r | r | @mp r:1/2 C5 E5 F#5 D5 C5 | @>pp B4:3, |", 'p')
    hn = p.part('horn', gain=-3.0, wet=2, soft=0.2)
    hn.play(25, "@p D4:3 | @<mp D4:3 | C#4:3 | @>p B3:3, | r:3 | @p A3:3 | @>pp G3:2 A3:1 | A3:3, |", 'p')
    spark = p.part('glock_spark', gain=-1.0, wet=1.5, ring=2.6, arc=0)
    spark.play(18, "r:3 | r | r:1 E6:1/2 F#6 A6 B6 | r:3 | r | r | r:1 D6:1/2 E6 F#6 A6 | "
                   "D7:1 r:2 | r:3 | r | r:1 B6:1/2 F#6 D#6 B5 | r:3 | r | r | r:1 D6:1/2 E6 F#6 A6 |", 'p')
    air = p.part('air', 'perc', gain=-3, wet=2)
    air.hit(17, 0, 'chimes', 'pp')
    air.hit(25, 0, 'belltree', 'p', gain=-2)
    cy = p.part('cymbals', 'perc', gain=-4, wet=2)
    cy.swell(25, 0, 'swell_soft', 'p')
    tri = p.part('triangle', 'perc', gain=-2, wet=1)
    for b in (17, 21, 25, 29):
        tri.hit(b, 0, 'triangle', 'p')
    return p
