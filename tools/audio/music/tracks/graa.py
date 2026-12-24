"""Hr. Graa inspects the shop: a march that has been ironed.

Everything is made of his four notes A F E D, and everything is filed correctly: the trumpet has
them in crotchets, the bassoon answers in strict canon, the xylophone stamps them in quavers. In
bar 12 an oboe reads them from the wrong end by mistake (D E F A, nearly the call of colour).
The snare drum puts a stop to that.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead


def score():
    p = Piece('graa', bpm=96, beats=4, bars=16, room='chamber', wet=1.0, arc=0.4, solo=['trumpet', 'bassoon', 'oboe'], comp=(1.7, 0),
              key=[(1, ('D', 'harm')), (9, ('F', 'major')), (12, ('D', 'major')), (13, ('D', 'harm'))],
              tune=[(1, ['trumpet'], 1), (5, ['trumpet', 'bassoon'], 1), (9, ['trombone', 'clarinets'], 1), (12, ['oboe'], 1),
                    (13, ['trumpet', 'bassoon', 'trombone'], 1)])
    H = p.chords('Dm:2 A7:1 Dm:1 | Dm:2 A7:1 Dm:1 | Gm:2 A7:2 | Dm | Dm:2 A7:1 Dm:1 | A7sus4:1 Gm:3 | A7 | Dm:1 A7:1 Dm:1 C7:1 | '
                 'F:2 C7:2 | F:2 Bb:2 | Gm7:2 C7:2 | D:2 A7:2 | Dm:2 A7:1 Dm:1 | Dm:2 A7:1 Dm:1 | Bb7:2 A7:2 | Dm:2 A7:2 |')
    tp = p.part('trumpet', art='mute', gain=3.0)
    tp.play(1, "@mf A4:1' F4' E4' D4' | A4:1' F4' E4' D4' | Bb4:1' G4' E4' C#4' | D4:1' r:1/2 A4:1/2. A4:1' r | "
               "A4:1' F4' E4' D4' | D5' Bb4' A4' G4' | G4' E4' D4' C#4' | D4' A4' D5:1/2. r C4. C4. |", 'mf')
    tp.play(9, "@p r:1 A4:1/2. A4. r:1 G4:1/2. G4. | r:1 A4:1/2. A4. r:1 Bb4:1/2. Bb4. | r:1 Bb4:1/2. Bb4. r:1 G4:1/2. E4. | r:4 |", 'p')
    tp.play(13, "@f A4:1/2. F4. E4. D4. A4. F4. E4. D4. | A4:1' F4' E4' D4' | F4:1/2. D4. C#4. Bb3. E4. C#4. A4. G4. | D4:1^. r r:1/2 A4:1/2. A4:1^. |", 'f')
    bn = p.part('bassoon', gain=2.0)
    bn.play(1, "@mf D3:1. F3. A2. D3. | D3:1/2. E3. F3:1. A2:1/2. C#3. D3:1. | G2:1. Bb2. A2. C#3. | D3:1/2. A2. F2. A2. D2:1. r | "
               "D3:1' r A3:1' F3' | E3' D3' D4' Bb3' | A3' G3' G3' E3' | D3' C#3' D3:1/2. r E3. C3. |", 'mf')
    bn.play(9, "@mp F2:1. C3. E2. C3. | F2. C3. Bb2. F2. | G2. D3. C3. E2. | D2. r r:2 | "
               "@f A3:1' F3' E3' D3' | D3:1/2. E3. F3. D3. C#3. E3. A2. C#3. | Bb2:1' D3' A2' C#3' | D3:1^. r r:1/2 A2:1/2. C#3:1^. |", 'mp')
    ob = p.part('oboe', gain=3.0, wet=2)
    ob.play(12, "@p D4:1 E4 F#4 A4:1/2 r |", 'p')
    cs = p.part('clarinets', gain=0.0)
    cs.play(5, "@mp F4:1/2. A4. D5. A4. E4. G4. F4. A4. | G4. E4. D4. G4. Bb4. D5. D4. G4. | E4. G4. C#5. G4. Bb4. G4. E4. G4. | F4. A4. E4. G4. F4. A4. E4. G4. |", 'mp')
    cs.play(9, "@mf C5:3/2' A4:1/2. G4:1' E4' | F4:1/2. A4. C5. F5. D5:1' Bb4' | Bb4:3/2' G4:1/2. E4:1/2. G4. Bb4. E5. | r:4 |", 'mf')
    cs.play(13, "@mf F4:1/2. A4. D5. A4. E4. G4. F4. A4. | F4. A4. D5. A4. E4. G4. F4. A4. | D5. Bb4. F4. G#4. A4. C#5. E5. G5. | F5:1^. r r:1/2 C#5:1/2. E5:1^. |", 'mf')
    tb = p.part('trombone', art='plain', gain=1.0)
    tb.play(9, "@mf F3:3/2' C3:1/2. E3:1' G3' | A3:3/2' F3:1/2. Bb3:1' D3' | G3:3/2' Bb3:1/2. C4:1/2. Bb3. G3. E3. | F#3:1. r r:2 |", 'mf')
    tb.play(13, "@f D3:1' r A2' r | D3' r A2' r | Bb2' F3' A2' E3' | D3:1^. r r:1/2 C#3:1/2. A2:1^. |", 'f')
    tu = p.part('tuba', gain=0.0)
    tu.play(9, "@mf F2:1. r E2. r | F2. r Bb1. r | G2. r C2. r | D2:1. r r:2 | D2:1. r A1. r | D2. r A1. r | Bb1. r A1. r | D2:1^. r r:1/2 A1:1/2. A1:1^. |", 'mf')
    vo = voice_lead(H, 3, 55, 74, centre=64, spread=8, avoid=[A.melody_of(p, 'trumpet'), A.melody_of(p, 'clarinets')])
    v2, va = p.part('violins2', art='spic', gain=0.0), p.part('violas', art='spic', gain=0.5)
    for i, x in ((0, va), (1, va), (2, v2)):
        x.line([(t + k, .5, v[i], dict(stac=True, art='spic')) for (t, d, c), v in zip(H, vo) for k in range(int(d))
                if (t + k) % 2 == 1 and int(t // 4) + 1 not in (4, 12, 16)], A.points(p, [(1, 'mp'), (13, 'mf')]))
    c, b = p.part('celli', art='pizz', gain=1.0), p.part('basses', art='pizz', gain=1.5)
    bass = ("@mf D3:1 F2 A2 D2 | D3 A2 A2 D2 | G2 Bb2 A2 C#3 | D3 A2 D2 r | D3 F2 A2 D2 | A2 G2 D3 G2 | C#3 A2 E2 A2 | D3 A2 D2 C3 | "
            "F2 C3 E2 C3 | F2 C3 Bb2 F2 | G2 D3 C3 E2 | D2 r A2 r | @f D3 F2 A2 D2 | D3 A2 A2 D2 | Bb2 F2 A2 C#3 | D3 r r:1/2 A2 A2:1 |")
    c.play(1, bass, 'mf')
    b.play(1, bass, 'mf', gain=-1)
    v1 = p.part('violins1', art='pizz', gain=2.0)
    v1.play(4, "r:2 r:1 @mp D5+F5:1 | r:4 | r | r | r | r:4 | r | r | r | "
               "@f A5:1/2 F5 E5 D5 A5 F5 E5 D5 | A5 F5 E5 D5 A5 F5 E5 D5 | F5 D5 C#5 Bb4 E5 C#5 A5 G5 | D5+F5:1 r r:1/2 C#5 E5:1 |", 'mp')
    x = p.part('xylo', gain=-1.0)
    x.play(5, "@mp A5:1/2 F5 E5 D5 A5 F5 E5 D5 | D6 Bb5 A5 G5 D6 Bb5 A5 G5 | G5 E5 D5 C#5 G5 E5 D5 C#5 | D5 F5 A5 C#6 D6:1/2 r C6:1 |", 'mp')
    x.play(13, "@mf A5:1/2 F5 E5 D5 A5 F5 E5 D5 | A5:1/4 A5 F5 F5 E5 E5 D5 D5 A5 A5 F5 F5 E5 E5 D5 D5 | F5:1/2 D5 C#5 Bb5 E5 C#5 A5 G5 | D6:1 r r:1/2 A5 A5:1 |", 'mf')
    s = p.part('snare', 'perc', seat='snare', gain=0.0)
    for k in range(1, 17):
        if k in (4, 16):
            s.pattern(k, 'x-.ox-x-x---x-x-' if k == 16 else 'x-o-x-x-x---.oxx', 'march', 0.25, gain=-3)
        elif k == 12:
            s.pattern(k, '-----------.oxXX', 'march', 0.25, gain=-3)
        else:
            s.pattern(k, 'x---o-ooo---o-oo' if k % 2 else 'x---o-ooo-o-xooo', 'march', 0.25, gain=-3)
    d = p.part('bassdrum', 'perc', seat='bassdrum', gain=-1.0)
    for k in range(1, 17):
        if k != 12:
            d.hit(k, 0, 'bassdrum', 'mf')
            d.hit(k, 2, 'bassdrum', 'mp')
    q = p.part('stamp', 'perc', gain=0.0)                                                       # rubber stamps and approved pencils
    for k in (4, 8):
        q.hit(k, 3, 'woodlo', 'mf')
        q.hit(k, 3, 'rim', 'p', gain=-6)
    for k in (9, 10, 11):
        q.pattern(k, 'o-o-o-o-', 'claves', 0.5, gain=-6)
    q.hit(8, 2, 'triangle', 'p')
    q.hit(12, 3, 'triangle', 'p')
    q.hit(16, 0, 'brake', 'p', gain=-6)
    q.hit(16, 3, 'slap', 'mf', gain=-2)
    c = p.part('cymbals', 'perc', gain=-4.0)
    for k, v in ((1, 'p'), (5, 'p'), (9, 'mp'), (13, 'mf')):
        c.hit(k, 0, 'clash', v, choke=.35)
    return p
