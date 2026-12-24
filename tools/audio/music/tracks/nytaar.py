"""Midnight on New Year's Eve: the old tune that Danes sing hand in hand as "Skuld gammel venskab rejn forgo".

The melody is traditional (Scotland, 18th century). It is about an old friendship that must not be forgotten,
and so is this whole story. The clock on the shop strikes twelve while the fiddle begins, then everybody joins
in, a fourth higher; the last word belongs to the call of colour, in the horns and the trumpets.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead

D, G = ('D', 'major'), ('G', 'major')
VERSE = ("D5:3/2 D5:1/2' D5:1 F#5 | E5:3/2 D5:1/2 E5:1 F#5 | D5:3/2 D5:1/2' F#5:1 A5 | B5:3, B5:1 | "
         "A5:3/2 F#5:1/2 F#5:1' D5 | E5:3/2 D5:1/2 E5:1 F#5 | D5:3/2 B4:1/2 B4:1' A4 | D5:3, r:1 |")
CHORUS = ("D6:3/2 B5:1/2 B5:1' G5 | A5:3/2 G5:1/2 A5:1 E6 | D6:3/2 B5:1/2 B5:1' D6 | E6:3, E6:1 | "
          "D6:3/2 B5:1/2 B5:1' G5 | A5:3/2 G5:1/2 A5:1 B5 | G5:3/2 E5:1/2 E5:1' D5 | G5:3, r:1 |")


def score():
    p = Piece('nytaar', bpm=108, beats=4, bars=21, loop=False, room='hall', wet=-0.5, tail=3.0, fade=1.6, arc=1.4, comp=(1.8, 0), pre=0.1, kbps=128,
              tempo=[(1, 108), (18.5, 108), (19, 100), (19.98, 84), (20, 96), (21, 90), (22, 90)],
              key=[(1, D), (11, G)], solo=['fiddle', 'glock'],
              levels=[(1, 0), (3, 1), (10, 1.5), (11, 0), (18, 0), (21, 1)],
              tune=[(1, []), (3, ['fiddle', 'clarinet', 'glock']), (11, ['violins1', 'flutes', 'fiddle', 'trumpets', 'glock'], 0), (20, [])])
    H = p.chords('D | D:2 A7:2 | D | A7 | D:2 D7:2 | Gadd9 | D | A7 | Bm:2 Em7:1 A7:1 | D:2 D7:2 | '
                 'G | D7 | G:2 G7:2 | C | G | D7 | Em:2 Am7:1 D7:1 | G | Em:2 Am7:1 D7:1 | G | G |')
    for k, b in (('verse', 3), ('chorus', 11), ('tag', 19), ('end', 20)):
        p.mark(k, b)

    # ---- the tune -------------------------------------------------------------------------------------------
    f = p.part('fiddle', gain=6.5, wet=-1)
    f.play(2, "r:3 @mf A4:1 | " + VERSE, 'mf')
    k = p.part('clarinet', gain=1.0)
    k.play(7, "@mp F#4:3/2 D4:1/2 D4:1 F#4 | G4:3/2 E4:1/2 G4:1 C#5 | B4:3/2 G4:1/2 G4:1 C#4 | F#4:3, r:1 |", 'mp')
    g = p.part('glock', gain=1.5, ring=1.6, arc=0)
    g.play(7, "@mp " + VERSE.split(' | ', 4)[4], 'mp', tr=12)
    g.play(11, "@f " + CHORUS, 'f', tr=12)
    v1, fl, tp = p.part('violins1', gain=3.0), p.part('flutes', gain=1.0), p.part('trumpets', gain=1.0)
    tag = " G5:3/2 E5:1/2 E5:1' D5 | "
    v1.play(10, "r:3 @f E6:1 | @ff " + CHORUS + tag + "G5:1 A5 B5 D6 | G6:3^ r:1 |", 'ff')
    fl.play(10, "r:3 @f E6:1 | @f " + CHORUS + tag + "@ff B5:1/2 D6 G6 B6 D7:2~ | D7:3 r:1 |", 'f')
    f.play(10, "r:3 @f E6:1 | " + CHORUS + tag + "G5+B5:4~ | G5+B5:3 r:1 |", 'f')
    tp.play(10, "r:3 @f E5:1' | @f " + CHORUS + tag + "@ff G5:1' A5' B5' D6' | B5+D6:3^ r:1 |", 'f', tr=-12)

    # ---- midnight: twelve strokes ------------------------------------------------------------------------------
    be = p.part('bells', gain=2.0, ring=4, arc=0)
    be.play(1, "@ff A4:2 A4 | @f A4 A4 | @mf A4 A4 | A4 A4 | A4 A4 | A4 A4 |", 'ff')
    be.play(20, "@ff D5:2 G4 | D5:4 |", 'ff')
    hn, tb = p.part('horns', gain=1.0), p.part('trombones', gain=-2.5)
    # the call of colour, twice
    hn.play(1, "@ff D4:1 E4 F#4 A4 | D5:2 C#5:1 A4 | @>mp F#4:2 r:2 |", 'ff')
    tp.play(1, "@f F#4+D5:1^. r F#4+D5:1/2' F#4+D5' F#4+D5:1' | F#4+D5:2 G4+C#5:1. r |", 'f')
    tb.play(1, "@f D3+A3:1^. r D3+A3:2^ | D3+A3:2 E3+A3:1. r |", 'f')
    v1.play(1, "@ff A5:1/2' D6' F#6' D6' A5' D6' F#6' D6' | F#6:2 E6:1. r |", 'ff')
    fl.play(1, "@ff D6:1/4 E6 F#6 A6 D7:1^. r:2 | r:2 r:2 |", 'ff')

    # ---- sung against it -----------------------------------------------------------------------------------------
    hn.play(7, "@mp A3+F#4:4 | G3+E4:4 | F#3+D4:2 G3+D4:1 G3+C#4 | F#3+D4:2 F#3+C4:2, |", 'mp')
    hn.play(11, "@f G3:1 A3 B3 D4 | C4:2 A3:1 C4 | B3:2 D4:1 F4 | E4:3, C4:1 | B3:1 G3 B3 D4 | C4:2 A3:1 C4 | B3:2 C4:1 C4 | B3:1 D4:1/2' D4' E4:1' F#4' | "
                "G4:2 E4:1 F#4 | @ff G3+G4:1 A3+A4 B3+B4 D4+D5 | D4+D5:3^ r:1 |", 'f')
    vc = p.part('celli', gain=2.0, soft=.05)
    vc.play(3, "@mp D3:2 F#3:2 | G3:2 E3:2 | F#3:2 D3:1 C4 | B3:3, G3:1 | F#3:2 A3:2 | C#4:2 A3:2 | B3:2 G3:1 A3 | F#3:2 D3:2, |", 'mp')
    vc.play(11, "@f G3:2 D4:2 | F#3:2 A3:2 | G3:2 F3:2 | E3:2 G3:2, | D4:2 B3:2 | A3:2 F#3:2 | G3:2 E3:1 F#3 | G3:3, r:1 | G3:2 E3:1 F#3 | G2+D3:4~ | G2+D3:3 r:1 |", 'f')
    tb.play(11, "@mf r:1 G3+B3. r G3+B3. | r F#3+C4. r F#3+C4. | r G3+B3. r F3+B3. | r E3+C4. r E3+C4. | r G3+B3. r G3+B3. | r F#3+C4. r F#3+C4. | r G3+B3. r F#3+C4. | "
                "r G3+B3. G3+B3:1/2' G3+B3' G3+B3:1' | @f G3+B3:2 E3+C4:1 F#3+C4 | @ff D3+G3+B3:4^~ | D3+G3+B3:3 r:1 |", 'mf')

    # ---- the feet ----------------------------------------------------------------------------------------------------
    line = ("@f D3:1^. r A2. r | D3. r A2. r | "
            "@mp D3. r A2. r | A2. r E3. r | D3. r F#2. A2. | G2. r D3. r | D3. r A2. r | A2. r C#3. r | B2. r E3. A2. | D3. r D3. C3. | "
            "@f G2. r D3. r | D3. r A2. r | G2. r F3. r | C3. r G2. r | G2. r D3. r | D3. r A2. r | E3. r A2. D3. | G2. r D3. r | E3. r A2. D3. | G2:4^~ | G2:3 r:1 |")
    cb, tu = p.part('basses', art='pizz', gain=3.0), p.part('tuba', gain=1.0)
    cb.play(1, line.replace("G2:4^~ | G2:3 r:1 |", "G2:1^. r:3 | r:4 |"), 'mf')
    tu.play(11, "@mf " + line.split("@f ")[2], 'mf')
    low = p.part('basses_arco', 'basses', gain=1.5)
    low.play(20, "@ff G2:4^~ | G2:3 r:1 |", 'ff', tr=0)
    lead = A.melody_of(p, 'fiddle', 'violins1')
    vo = voice_lead(H, 3, 55, 71, centre=62, spread=8, melody=lead)
    v2, va, h = p.part('violins2', gain=1.5), p.part('violas', gain=1.5), p.part('harp', gain=2.0, ring=1.0)
    A.offbeats(v2, H[:-2], vo, (1, 3), 0.5, [(1, 'mf'), (3, 'mp'), (11, 'f')], art='pizz')
    A.offbeats(va, H[:-2], vo, (1, 3), 0.5, [(1, 'mf'), (3, 'mp'), (11, 'f')], art='spic')
    h.play(3, "@mf D4:1/2 A4 D5 F#5 A5 F#5 D5 A4 | C#4 G4 A4 E5 G5 E5 A4 G4 | D4 A4 D5 F#5 C5 A4 F#4 D4 | G3 D4 G4 B4 D5 G5 D5 B4 | "
              "D4 A4 D5 F#5 A5 F#5 D5 A4 | C#4 G4 A4 E5 G5 E5 A4 G4 | B3 F#4 B4 D5 E4 G4 A3 G4 | D4 F#4 A4 D5 C5 A4 F#4 D4 |", 'mf')
    v2.play(20, "@ff B4+D5:4 | B4+D5:3 r:1 |", 'ff', art='trem')

    # ---- hands, drums and sparks ------------------------------------------------------------------------------------------
    q, s, d, c = p.part('hands', 'perc', gain=0.0), p.part('snare', 'perc', seat='snare', gain=-3.0), p.part('drum', 'perc', seat='bassdrum', gain=0.5), p.part('cymbals', 'perc', gain=-1.0)
    for b in range(3, 20):
        q.pattern(b, '--o---o-' if b < 11 else 'o-x-o-xo', 'tamb' if b >= 11 else 'shaker', .5, gain=-3)
        q.hit(b, 0, 'triangle' if b % 2 else 'trimute', 'mp')
        if b >= 7:
            d.hit(b, 0, 'bassdrum', 'mp' if b < 11 else 'f')
        if b >= 11:
            d.hit(b, 2, 'bassdrum', 'mf')
            s.pattern(b, '--o-x-.o--o-x-oo' if b % 4 != 2 else '--o-x-.o--x-xxxx', 'snare', .25, gain=-6)
    s.roll(10, 2, 2, 'snare', 'p', 'f', gain=-5)
    s.roll(19, 2, 2, 'snare', 'mf', 'ff', gain=-5)
    for b, v in ((1, 'fff'), (11, 'ff'), (15, 'f'), (20, 'fff')):
        c.hit(b, 0, 'crash', v)
    c.swell(3, 0, 'swell_soft', 'mp', gain=-4)
    c.swell(11, 0, 'swell_short', 'f', gain=-1)
    c.swell(20, 0, 'swell', 'ff', gain=-1)
    d.hit(1, 0, 'bigdrum', 'fff')
    d.hit(2, 0, 'bassdrum', 'f')
    d.hit(20, 0, 'bigdrum', 'fff')
    t = p.part('timpani', gain=1.0)
    t.play(1, "@ff D3:2/ A2:1 A2 | D3:2 A2:1 r |", 'ff')
    t.play(10, "r:2 @<f D3:1/2 D3 D3 D3 | G2:1 r D3 r | D3 r A2 r | G2 r G2 r | C3 r G2 r | G2 r D3 r | D3 r A2 r | E3 r A2 D3 | G2 r G2:1/2 G2 D3:1 | E3:1 r A2 D3 | @ff G2:4/ | G2:3/ r:1 |", 'mp')
    A.gliss(h, 2, 2, 2, 57, 93, D, 'mf', 'f')
    A.gliss(h, 10, 2, 2, 57, 96, G, 'mf', 'ff')
    A.gliss(h, 20, 0, 3, 55, 98, G, 'f', 'ff')
    g.play(20, "@ff G6:1/2 A6 B6 D7 G6 A6 B6 D7 | G7:3 r:1 |", 'ff')
    return p
