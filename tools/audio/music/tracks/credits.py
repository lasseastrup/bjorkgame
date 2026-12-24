"""The song, at last with everybody in it.

Written to be sung to: during the verses nothing but a music box (two octaves up) and the bass line
touches the tune; the register between D4 and E5 belongs to the voices. Every line ends on a long
note, and in every long note somebody answers: Boble's marimba, Mos and his bassoon, Sol's fiddle,
Fnug's piccolo, Prut (tuba, naturally) and the cello that belongs to Skyggehorn. Constant tempo from
bar 1 to the end of the third verse; the last line is sung twice more and may take its time.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead

from .tune import song

D, G = ('D', 'major'), ('G', 'major')
V1 = 'D | D | G | A | D | Bm | Em | A | G | G | D/F# | Bm | Em | D/A | A7 | D | '
V2 = 'D | D/F# | G | A7 | D | Bm7 | Em7 | A7 | Gmaj7 | E7/G# | D/A | Bm7 | Em7 | D/F# | G:1 A7:2 | D | '
V3 = 'D | D/F# | Gmaj7 | A7 | D/F# | Bm7 | Em9 | A7 | Gmaj7 | E7/G# | D/A | Bm7 | Em7 | D/A | G:1 A7:2 | Bm7 | '


def score():
    p = Piece('credits', bpm=132, beats=3, bars=73, loop=False, room='hall', wet=-1.0, tail=2.4, fade=1.0, arc=1.4, comp=(1.8, 0), pre=0.1, kbps=128,
              tempo=[(1, 132), (61, 132), (64, 126), (64.98, 116), (65, 118), (67, 104), (67.98, 78), (68, 100), (71, 92), (73, 92), (74, 92)],
              key=[(1, D), (37, G), (44, D), (68, ('Bb', 'lydian')), (70, D)], solo=['fiddle', 'glock'], feel=lambda b: 0.012 if abs(b % 1 - .5) < .01 else 0.0,
              levels=[(1, 3), (20, 3), (21, 2), (36, 2), (37, 1), (45, 0), (68, 0), (71, -1), (72, 0), (74, 2)],
              tune=[(1, ['clarinets', 'glock']), (5, ['glock', 'harp', 'clarinets', 'bassoon'], -2), (21, ['glock', 'violins1', 'celli', 'clarinets'], -2),
                    (37, ['fiddle', 'piccolo', 'xylo', 'violins1'], 1), (45, ['violins1', 'flutes', 'trumpets', 'glock', 'horns'], 0),
                    (61, ['violins1', 'flutes', 'horns', 'trumpets', 'glock'], 0)])
    H = p.chords('D | G/D | A7/D | D:2 A7:1 | ' + V1 + V2 + 'G | D/F# | Em7 | D7 | G | D/F# | Em7:1 A7:2 | D:1 A7:2 | ' + V3 +
                 'Em7 | D/F# | G:1 A7:2 | Bm7:2 D7:1 | Gmaj7 | D/A | A7sus4:2 A7:1 | Bb | C | D | D | D | D |')
    for k, b in (('verse1', 5), ('verse2', 21), ('dance', 37), ('verse3', 45), ('tag', 61)):
        p.mark(k, b)

    # ---- the box that remembers the tune ----------------------------------------------------------------
    g = p.part('glock', gain=2.0, ring=1.6, arc=0)
    g.play(1, "@mf D6:1 E6 F#6 | G6:2 F#6:1 | E6:1 G6 E6 | F#6:2 r:1 |", 'mf')
    g.play(5, '@mp ' + song(1, 16), 'mp', tr=24)
    g.play(21, '@mf ' + song(1, 16), 'mf', tr=24)
    g.play(45, '@f ' + song(1, 16), 'f', tr=24)
    g.play(61, '@f ' + song(13, 16) + ' ' + song(13, 16), 'f', tr=24)

    # ---- one two three -------------------------------------------------------------------------------------
    b, c, tu = p.part('basses', art='pizz', gain=3.0), p.part('celli_pizz', 'celli', art='pizz', gain=2.0), p.part('tuba', gain=0.0)
    line = ("@mf D3:1 r A2 | D3 r B2 | D3 r A2 | D3 A2 r | "
            "@mp D3:1 r A2 | F#2 r A2 | G2 r B2 | A2 G2 E2 | D2 r F#2 | B2 r F#2 | E2 r G2 | A2 B2 C#3 | "
            "G2 r D3 | B2 r G2 | F#2 r A2 | B2 A2 F#2 | E2 r B2 | A2 r F#2 | A2 r C#3 | D3 A2 D2 | "
            "@mf D3:1 r A2 | F#2 r D2 | G2 r D3 | A2 E2 C#3 | D3 r A2 | B2 r F#2 | E2 r B2 | A2:1 r r | "
            "G2 r D3 | G#2 r E2 | A2 r F#2 | B2 r F#2 | E2 r G2 | F#2 r A2 | G2 A2 C#3 | D3 A2 D2 | "
            "@f G2:1 r D3 | F#2 r A2 | E2 r B2 | D3 C3 A2 | G2 r D3 | F#2 r A2 | E2 A2 C#3 | D3 A2 A2 | "
            "@f D3:1 r A2 | F#2 r D3 | G2 r D3 | A2 G2 E2 | F#2 r D3 | B2 r F#2 | E2 r B2 | A2 B2 C#3 | "
            "G2 r D3 | G#2 r E3 | A2 r F#2 | B2 A2 F#2 | E2 r B2 | A2 r F#2 | G2 A2 C#3 | B2 F#2 B2 | "
            "E2 r B2 | F#2 r A2 | G2 A2 C#3 | B2 C3 D3 | G2 r D3 | A2 r F#2 | A2 r C#3 | r:3 | r | r | r | r | r |")
    b.play(1, line, 'mf')
    c.play(1, line, 'mf', gain=-1)
    low = p.part('basses_arco', 'basses', gain=2.0)
    low.play(68, "@ff Bb2:3^ | C3:3^ | D3:3^~ | D3:2 r:1 | D3:1^. r:2 | r:3 |", 'ff', tr=-12)
    tu.play(21, "@mp D3:1. r r | F#2:1. r r | G2:1. r r | A2:1. r r | D3:1. r r | B2:1. r r | E2:1. r r | @f A2:1/2 F#2 D2:1^ r | "
                "@mp G2:1. r r | G#2:1. r r | A2:1. r r | B2:1. r r | E2:1. r r | F#2:1. r r | G2:1. A2:1. r | D3:1. A2. D2. | "
                "@mf G2:1. r r | F#2:1. r r | E2:1. r r | D2:1. r r | G2:1. r r | F#2:1. r r | E2:1. A2. r | D2:1. A2. A2. | "
                "@f D3:1. r A2:1. | F#2. r D3. | G2. r D3. | A2. G2. E2. | F#2. r D3. | B2. r F#2. | E2. r B2. | A2. B2. C#3. | "
                "G2. r D3. | G#2. r E3. | A2. r F#2. | B2. A2. F#2. | E2. r B2. | A2. r F#2. | G2. A2. C#3. | B2. F#2. B2. | "
                "E2. r B2. | F#2. r A2. | G2. A2. C#3. | B2. C3. D3. | G2. r D3. | A2. r F#2. | A2. r C#3. | "
                "@ff Bb2:3^ | C3:3^ | D3:3^~ | D3:2 r:1 | D2:1^. r:2 | r:1 @p D2:1/3^ r:5/3 |", 'mp')

    lead = A.melody_of(p, 'glock')
    tune = lambda t: None if lead(t) is None else lead(t) - 24                                             # noqa: E731
    vo = voice_lead(H, 3, 52, 68, centre=60, spread=8, avoid=[tune])

    def oom(part, voices, bars, v, art=None):
        """Two and three. The chords stay below the singers."""
        for i in voices:
            part.line([(t + k, .6, w[i], dict(stac=art != 'pizz', art=art)) for (t, d, _), w in zip(H, vo) if bars[0] <= t // 3 + 1 <= bars[1]
                       for k in range(int(d)) if (t + k) % 3 >= 1], A.points(p, v))

    h, va, v2p = p.part('harp', gain=1.0, ring=0.8), p.part('violas', gain=1.0), p.part('violins2_pizz', 'violins2', art='pizz', gain=1.0)
    hn2, bn = p.part('horns_oom', 'horns', gain=-3.0), p.part('bassoon', gain=0.5)
    oom(h, (0, 1, 2), (1, 36), [(1, 'mf'), (5, 'mp'), (21, 'mf')])
    oom(va, (0, 1, 2), (1, 67), [(1, 'mp'), (5, 'p'), (21, 'mp'), (37, 'mf'), (45, 'f')], 'spic')
    oom(v2p, (2,), (21, 67), [(21, 'mp'), (37, 'mf'), (45, 'f')], 'pizz')
    oom(hn2, (0, 1, 2), (37, 67), [(37, 'mp'), (45, 'mf')], 'stac')

    # ---- verse 1: whoever lives in the cellar answers ----------------------------------------------------------
    cl = p.part('clarinets', gain=1.0)
    cl.play(1, "@mf F#4:1 A4 D5 | B4:2 A4:1 | G4:1 E5 C#5 | D5:3/2' A4:1/2. A4. r |", 'mf')
    cl.play(8, "r:1 @mp C#4:1/2 E4 G4 A4 | F#4:1. r:2 |", 'mp')
    cl.play(20, "r:1 @mp F#4:1/2 A4 D5 E5 | F#5:1. r:2 |", 'mp')
    m = p.part('marimba', gain=1.0)
    m.play(8, "r:1 @mf E5:1/2 C#5 A4 E4 |", 'mf')
    m.play(24, "r:1 @mf E5:1/4 C#5 A4 E5 G5 E5 C#5 A4 |", 'mf')
    m.play(47, "r:3 | @f r:1 A5:1/2 G5 E5 C#5 |", 'f')
    bn.play(5, "@mp D3:3 | A3:2 F#3:1 | G3:2 B3:1 | A3:3, | D3:1 E3 F#3 | F#3:2 B3:1 | G3:2 E3:1 | r:1 @mf A3:1/4. C#4. A3. C#4. E4:1/2^. C#4. | "
               "@mp D4:3 | B3:2 D4:1 | A3:2 D3:1 | D3:2 F#3:1, | G3:2 E3:1 | F#3:2 A3:1 | G3:1 E3 C#3 | D3:1. A2. D3. |", 'mp')
    f = p.part('fiddle', gain=2.0)
    f.play(16, "r:1 @mf B5:1/2 F#5 D5 F#5 | r:3 | r | r | r:1 @<f D5:1/2 E5 F#5 A5 |", 'mf')
    x = p.part('xylo', gain=0.0)
    x.play(20, "r:1 @mf D6:1/2 A5 F#5 D5 | r:3 | r:2 F#6:1/2 A6 |", 'mf')
    pc = p.part('piccolo', gain=-1.0)
    pc.play(24, "r:1 @mf E6:1/4 F#6 G6 A6 C#7:1/2. A6. |", 'mf')

    # ---- verse 2: snow, carrots, night ---------------------------------------------------------------------------
    v1 = p.part('violins1', gain=2.0, soft=.06)
    v1.play(21, "@mp A5:3 | D6:2 A5:1 | B5:3 | C#6:2 A5:1, | F#5:2 A5:1 | F#5:1 A5 D6 | B5:2 E5:1 | r:3 | "
                "@mf D6:3 | E6:2 D6:1 | F#6:2 D6:1 | D6:3, | B5:2 G5:1 | A5:2 D6:1 | B5:1 C#6:2 | D6:2 r:1 |", 'mp')
    vc = p.part('celli', gain=2.0, soft=.05)
    vc.play(21, "@mp F#3:2 A3:1 | D3:3 | G3:1 A3 B3 | A3:2 G3:1, | F#3:2 D3:1 | D3:1 F#3 A3 | G3:2 B3:1 | r:3 | "
                "@mf B3:1 A3 G3 | G#3:1 B3 E3 | A3:1 F#3 D3 | r:1 D3:1/2 F#3 B3 D4, | G3:2 E3:1 | F#3:2 A3:1 | B3:1 A3 G3 | F#3:2 r:1 |", 'mp')
    hn = p.part('horns', gain=1.0)
    hn.play(29, "@mp G3+B3:3 | G#3+B3:3 | A3+D4:3 | B3+D4:3, | G3+B3:3 | F#3+A3:3 | G3+B3:1 G3+C#4:2 | F#3+D4:2 r:1 |", 'mp')

    # ---- the dance ----------------------------------------------------------------------------------------------------
    f.play(36, "r:2 @f D5:1/2 F#5 | G5:1/2 B5 D6 B5 G5 D5 | F#5 A5 D6 A5 F#5 D5 | E5 G5 B5 G5 E5 B4 | D5:1 F#5:1/2 A5 D6 C6 | "
               "B5:1/2 D6 G6 D6 B5 G5 | A5 D6 F#6 D6 A5 F#5 | G5 B5:1/4 A5 G5:1/2 E5 C#5 E5 | D5+F#5:1^ C#6:1/4 D6 E6 F#6 G6:1/2 E6 |", 'f')
    v1.play(41, "@f G5:1/2 B5 D6 B5 G5 D5 | F#5 A5 D6 A5 F#5 D5 | E5 G5:1/4 F#5 E5:1/2 C#5 A4 C#5 | D5:1^ A5:1/4 B5 C#6 D6 E6:1/2 C#6 |", 'f', art='spic')
    pc.play(41, "@f B6:1/2. D7. G6. D7. B6. G6. | A6. D7. F#6. D7. A6. F#6. | G6. E6. C#7. E6. A6. C#7. | D7:1^. r:2 |", 'f')
    x.play(41, "@f G5:1/2 G5:1/4 G5 D6:1/2 D6:1/4 D6 B5:1/2 G5 | F#5:1/2 F#5:1/4 F#5 D6:1/2 D6:1/4 D6 A5:1/2 F#5 | E5:1/2 G5 E5:1/4 E5 C#6 C#6 A5 A5 E5 E5 | D6:1 r:2 |", 'f')
    cl.play(37, "@f D5:2 B4:1 | A4:2 D5:1 | B4:2 G4:1 | A4:1 C5 F#4 | D5:2 B4:1 | D5:2 A4:1 | B4:1 C#5 G4 | F#4:1. G4. A4. |", 'f')
    hn.play(37, "@mf G3+D4:3^ | A3+D4:3^ | G3+B3:3^ | A3+C4:3^, | G3+D4:1 r D4+G4:1/2' D4+G4' | F#3+D4:1 r D4+F#4:1/2' D4+F#4' | G3+B3:1 G3+C#4:2 | F#3+D4:1^ r:2 |", 'mf')
    bn.play(37, "@mf G2:1. D3. B2. | F#2. D3. A2. | E2. B2. G2. | D3. C3. A2. | G2. D3. B2. | F#2. D3. A2. | E2. A2. C#3. | D3. A2. A2. |", 'mf')

    # ---- verse 3: everything we have --------------------------------------------------------------------------------------
    fl, tp, tb = p.part('flutes', gain=1.0), p.part('trumpets', gain=-1.0), p.part('trombones', gain=-2.0)
    des = ("@f A5:3 | F#5:1 A5 D6 | D6:2 B5:1 | C#6:2 E6:1, | D6:3 | F#6:2 D6:1 | E6:2 B5:1 | C#6:1 D6 E6, | "
           "D6:2 B5:1 | E6:2 D6:1 | F#6:2 D6:1 | D6:1 C#6 B5, | B5:2 D6:1 | F#6:2 A5:1 | D6:1 C#6 E6 | D6:3, |")
    v1.play(45, des, 'f')
    fl.play(45, des, 'f')
    tag = "@f B5:2 D6:1 | F#6:2 D6:1 | B5:1 C#6 E6 | D6:2 F#6:1, | @ff G6:2 F#6:1 | F#6:2 D6:1 | D6:2 C#6:1 | @<fff D6:3 | E6:3 | F#6:3~ | F#6:2 r:1 | F#6:1^. r:2 | r:3 |"
    v1.play(61, tag, 'f')
    fl.play(61, tag.replace('F#6:3~ | F#6:2 r:1 | F#6:1^.', 'A6:3~ | A6:2 r:1 | A6:1^.'), 'f')
    vc.play(45, "@f F#3:2 A3:1 | D4:2 A3:1 | G3:1 B3 D4 | C#4:2 G3:1, | A3:2 F#3:1 | F#3:1 A3 D4 | G3:2 B3:1 | A3:1 G3 E3, | "
                "B3:1 A3 G3 | G#3:1 B3 D4 | D4:1 A3 F#3 | F#3:1 A3 B3, | G3:2 B3:1 | A3:2 D4:1 | B3:1 A3 G3 | F#3:2 B3:1, | "
                "E3:1 G3 B3 | A3:2 F#3:1 | G3:1 A3 C#4 | B3:1 C4 D4, | B3:2 G3:1 | A3:2 F#3:1 | G3:2 E3:1 | @<fff D3+Bb3:3^ | E3+C4:3^ | D3+A3:3^~ | D3+A3:2 r:1 | D3+A3:1^. r:2 | r:3 |", 'f')
    hn.play(45, "@f F#3+D4:3 | F#3+D4:3 | G3+D4:3 | r:1 A3:1/2' C#4' E4' G4' | F#4+A3:3 | F#3+D4:3 | G3+B3:3 | r:1 A3:1/2' C#4' E4' G4' | "
                "G3+D4:3 | G#3+D4:3 | A3+D4:3 | F#3+B3:3, | G3+B3:3 | A3+D4:3 | G3+B3:1 G3+C#4:2 | r:1 B3:1/2' D4' F#4' A4' | "
                "G3+B3:3 | A3+D4:3 | G3+B3:1 G3+C#4:2 | r:1 D4:1/2' E4' F#4' A4' | @ff B4:2 A4:1 | A4:2 F#4:1 | E4:2 G4:1 | "
                "@fff F4:3 | G4:3 | F#4:1 E4:1/2 F#4 A4:1~ | A4:2 r:1 | A3+F#4:1^. r:2 | r:3 |", 'f')
    tp.play(44, "r:1 @f A4:1/2' A4' A4' A4' | D5:1^. r:2 | r:3 | r:3 | r:1 @f A4:1/2' C#5' E5' G5' | F#5:1^. r:2 | r:3 | r:3 | r:1 A4:1/4' A4' A4' A4' C#5:1' | "
                "D5:1^. r:2 | r:3 | r:3 | r:1 D5:1/2' F#5' A5' F#5' | G5:1^. r:2 | r:3 | r:3 | r:1 F#4+D5:1/2' F#4+D5' A4+F#5:1' | r:3 | r | r:1 E5:1/2' G5' A5' G5' | F#5:1^ r:2 | "
                "@ff B4+D5:1^. r B4+D5. | A4+D5:1^. r F#4+D5. | G4+D5:2 G4+C#5:1 | @fff D5+F5:3^ | E5+G5:3^ | F#5+A5:3^~ | F#5+A5:2 r:1 | F#5+A5:1^. r:2 | r:3 |", 'f')
    tb.play(45, "@mf F#3+A3:1. r r | F#3+A3. r r | G3+B3. r r | G3+A3. r r | A3+D4. r r | A3+D4. r r | G3+B3. r r | G3+C#4. r r | "
                "G3+B3. r r | E3+B3. r r | F#3+A3. r r | F#3+B3. r r | E3+G3. r r | F#3+A3. r r | G3+B3. G3+A3. r | F#3+B3. r r | "
                "@f E3+G3. r r | F#3+A3. r r | G3+B3. G3+A3. r | F#3+B3. r F#3+A3. | G3+B3. r r | F#3+A3. r r | G3+A3:2 E3+A3:1 | "
                "@fff D3+F3+Bb3:3^ | E3+G3+C4:3^ | D3+F#3+A3:3^~ | D3+F#3+A3:2 r:1 | D3+F#3+A3:1^. r:2 | r:3 |", 'mf')
    v2 = p.part('violins2', gain=1.0)
    v2.play(68, "@fff F5+Bb5:3^ | G5+C6:3^ | A5+D5:3^~ | A5+D5:2 r:1 | A5+D5:1^. r:2 | r:3 |", 'fff', art='trem')
    f.play(48, "r:1 @f C#6:1/2 A5 E5 G5 | r:3 | r | r | r:1 E6:1/4 D6 C#6 B5 A5 G5 E5 G5 | r:3 | r | r | r:1 D6:1/2 B5 F#5 A5 | r:3 | r | r | r:1 B5:1/2 F#5 D6 B5 |", 'f')
    pc.play(52, "r:1 @f A6:1/4 B6 C#7 D7 E7:1/2. C#7. | r:3 | r | r | r:1 F#6:1/4 A6 B6 C#7 D7:1/2. B6. | r:3 | r | r | r:1 D7:1/4 C#7 B6 A6 F#6:1/2. A6. |", 'f')

    # ---- hands and feet ------------------------------------------------------------------------------------------------------
    q, d, s, cy = (p.part('hands', 'perc', gain=0.0), p.part('drum', 'perc', seat='bassdrum', gain=1.0),
                   p.part('snare', 'perc', seat='snare', gain=-2.0), p.part('cymbals', 'perc', gain=-1.0))
    for k in range(1, 68):
        q.pattern(k, '--o.o.' if k < 21 else 'o-x-x.' if k < 45 else 'xoxoxo', 'tamb' if k > 20 else 'shaker', .5, gain=-3)
        q.hit(k, 0, 'triangle' if k % 4 == 1 else 'trimute', 'mp')
        if 37 <= k < 45:
            q.hit(k, 1, 'slap', 'mp', gain=-5)
            q.hit(k, 2, 'slap', 'mp', gain=-5)
        if k >= 21:
            d.hit(k, 0, 'bassdrum', 'mp' if k < 37 else 'f')
            s.pattern(k, '----o-.-o-..' if k < 37 else 'o---x-ooxo.o', 'snare', .25, gain=-6)
    for k in (20, 36, 44, 52, 60, 64):
        s.pattern(k, '----xoxoxxxX', 'snare', .25, gain=-6)
    s.roll(68, 0, 9, 'snare', 'f', 'fff', gain=-5)
    for k, v in ((21, 'p'), (37, 'mf'), (45, 'ff'), (53, 'f'), (61, 'f'), (65, 'f'), (68, 'ff'), (69, 'ff'), (70, 'fff')):
        cy.hit(k, 0, 'crash', v)
    cy.hit(72, 0, 'clash', 'ff', choke=.25)
    cy.swell(45, 0, 'swell_short', 'f')
    cy.swell(70, 0, 'swell', 'ff')
    cy.swell(21, 0, 'swell_soft', 'mp', gain=-3)
    d.hit(68, 0, 'bassdrum', 'ff')
    d.hit(69, 0, 'bassdrum', 'ff')
    d.hit(70, 0, 'bigdrum', 'fff')
    d.hit(72, 0, 'bigdrum', 'ff')
    t = p.part('timpani', gain=1.0)
    t.play(44, "r:1 @mf A2:1/2 A2 A2 A2 | @f D3:1 r A2 | F#3 r D3 | G2 r D3 | A2 r A2:1/2 A2 | F#3:1 r D3 | B2 r F#2 | E3 r B2 | A2 r A2:1/2 A2 | "
               "G2:1 r D3 | G#2 r E3 | A2 r F#2 | B2 r F#2 | E3 r B2 | A2 r F#2 | G2 A2 A2 | B2 r B2:1/2 B2 | E3:1 r B2 | F#3 r D3 | G2 A2 A2 | B2 r D3 | "
               "@ff G2 r D3 | A2 r F#2 | A2 r A2:1/2 A2 | @f Bb2:3/ | @<fff C3:3/ | D3:1 A2 D3:1/ | D3:2/ r:1 | D3:1^. r:2 | r:3 |", 'mf')
    be = p.part('bells', gain=0.0, ring=4, arc=0)
    be.play(68, "@ff Bb4:3 | C5:3 | D5:3 | A4:3 | r:3 | r:3 |", 'ff')
    A.gliss(h, 36, 1, 2, 55, 91, G, 'mf', 'f')
    A.gliss(h, 44, 1, 2, 57, 93, D, 'mf', 'f')
    A.gliss(h, 68, 0, 3, 46, 94, ('Bb', 'lydian'), 'f', 'ff')
    A.gliss(h, 69, 0, 3, 48, 98, ('C', 'lydian'), 'f', 'ff')
    A.gliss(h, 70, 0, 2, 50, 98, D, 'f', 'ff')
    g.play(68, "@ff D7:3 | E7:3 | F#7:1/2 A7 D7 F#7 A6 D7 | r:3 | r:3 | r:2 @p D7:1 |", 'ff')           # Prut has the last word, almost
    return p
