"""The playground: five games with five monsters, each built on the monster's own line of the song."""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead

D = ('D', 'major')


# ======================================================================================
def mos():
    """Hide and seek. Three steps on tiptoe, stop, look round. Mos (bassoon) cannot keep quiet."""
    p = Piece('play_mos', bpm=96, beats=4, bars=16, room='chamber', wet=0.0, arc=1.0, solo=['bassoon', 'clarinet'],
              key=[(1, ('B', 'minor')), (5, D), (9, ('B', 'minor'))], comp=(1.6, 0),
              tune=[(1, ['bassoon'], 0), (5, ['clarinet', 'bassoon'], 0), (9, ['violins1', 'basses', 'celli', 'violas'], 2),
                    (13, ['bassoon', 'violins1', 'xylo', 'flute'], 2)])
    p.chords('Bm | Bm/A | G6 | F#7 | D | D/C# | Bm7 | E9:2 A7:2 | '
             'Em:2 B7/D#:2 | Dm6:2 A/C#:2 | C6:2 B7:2 | Em6:2 F#7:2 | Bm | G6 | Em7:2 F#7:2 | Bm:2 F#7:2 |')
    bn = p.part('bassoon', gain=3.0)
    bn.play(1, "@mp F#3:1/2. r G3. r A3. r r:1 | B3:1/2. r C#4. r D4. r r:1 | B3:3/2' G3:1/2. r:2 | "
               "A#3:1/2. r r:1 @mf C#4:1/4. D4. C#4. D4. E4:1/2^. r:1/2 | "
               "r:3 @mp A3:1/4. C#4. A3. F#3. | r:3 @mf D4:1/4. F#4. D4. B3. | r:2 @f D4:1/4. C#4. D4. C#4. B3. A3. F#3. D3. | "
               "r:1/2 G#3:1/4. B3. D4:1/2. r:1/2 @<mf G3:1/4. A3. C#4. E4. G4:1/2^. r |", 'mp')
    bn.play(9, "r:4 | r:3 @p F3:1/4. A3. F3:1/2. | r:4 | r:4 | "
               "@f F#3:1/2. D4:1/4. F#4. G3:1/2. D4:1/4. G4. A3:1/2. D4:1/4. F#4. r:1/2 F#4:1/2^. | "
               "B3:1/2. D4:1/4. G4. C#4:1/2. E4:1/4. G4. D4:1/2. B3:1/4. G3. r:1/2 D3:1/2^. | "
               "B3:3/4' C#4:1/4 D4:1/2. B3. A#3:3/4' B3:1/4 C#4:1/2. A#3. | B3:1/2^. r @mf F#3:1/2. r B2:1/2^. r r:1 |", 'mf')
    cl = p.part('clarinet', gain=1.5)
    cl.play(4, "r:3 @p F#4:1/4. G4. F#4:1/2. | @mp A4:1/2. r B4. r C#5. r r:1 | D5:1/2. r E5. r F#5. r r:1 | "
               "D5:3/2' B4:1/2. r:2 | G#4:3/4' A4:1/4 B4:1/2. r @<mf C#5:1/4. D5. E5. F#5. G5:1/2^. r |", 'p')
    cl.play(13, "r:3 @mf D5:1/4. F#5. A5:1/2. | r:3 B4:1/4. D5. G5:1/2. | G5:3/4' F#5:1/4 E5:1/2. G5. E5:3/4' D5:1/4 C#5:1/2. E5. | "
                "D5:1/2^. r A#4. r B4^. r r:1 |", 'mf')
    fl = p.part('flute', gain=0.0)
    fl.play(7, "r:3 @mf B5:1/4. D6. B5. F#5. | r:3 E5:1/4. G5. C#6. E6. |", 'mf')
    fl.play(13, "@mf F#5:1/2. r G5. r A5. r D6:1/4. F#6. D6. A5. | B5:1/2. r C#6. r D6. r B5:1/4. D6. G6. D6. | "
                "B5:3/4' C#6:1/4 D6:1/2. B5. A#5:3/4' B5:1/4 C#6:1/2. A#5. | B5:1/2^. r r:1 F#6:1/2^. r r:1 |", 'mf')

    v1 = p.part('violins1', gain=3.0, art='pizz')
    v1.play(1, "@p r:3 F#5:1/2 D5 | r:3 F#5:1/2 B5 | r:2 r:1/2 G5 E5 D5 | r:2 E5:1/2 C#5 A#4 r | "
               "r:1/2 F#5 r F#5 r E5 r:1 | r:1/2 F#5 r A5 r A5 r:1 | r:1/2 F#5 r F#5 r A5 F#5 D5 | r:1/2 F#5 r D5 r:2 | "
               "@pp E5:1/2 G5 F#5 G5 F#5 A5 G#5 A5 | @p F5 A5 G#5 A5 E5 A5 G#5 A5 | @<mp G5 C6 B5 C6 A5 B5 A#5 B5 | "
               "@<f G5 B5 A#5 B5 C#6:1^ r:1 | "
               "@mf F#5:1/2 r G5 r A5 r D5 A5 | B5 r C#6 r D6 r B5 G5 | B5 F#5 D6 B5 A#5 F#5 C#6 A#5 | B5:1/2 r F#5 r B5+D5:1^ r:1 |", 'p')
    v2 = p.part('violins2', gain=0.0, art='pizz')
    v2.play(1, "@p r:1/2 D5 r D5 r D5 r:1 | r:1/2 D5 r D5 r B4 r:1 | r:1/2 B4 r B4 r:2 | r:1/2 A#4 r A#4 r:2 | "
               "r:1/2 A4 r A4 r A4 r:1 | r:1/2 A4 r D5 r D5 r:1 | r:1/2 D5 r D5 r D5 r:1 | r:1/2 B4 r B4 r C#5 r C#5 | "
               "@pp r:1/2 B4 r B4 r B4 r B4 | @p r A4 r A4 r A4 r A4 | @<mp r E5 r E5 r D#5 r D#5 | @<f r E5 r E5 A#4+E5:1^ r:1 | "
               "@mf r:1/2 D5 r D5 r D5 r:1 | r:1/2 D5 r D5 r B4 r:1 | r:1/2 G4 r G4 r F#4 r E4 | r:1/2 D5 r C#5 F#4:1 r:1 |", 'p')
    va = p.part('violas', gain=0.0, art='pizz')
    va.play(1, "@p r:1/2 F#4 r F#4 r F#4 r:1 | r:1/2 F#4 r F#4 r D4 r:1 | r:1/2 E4 r D4 r:2 | r:1/2 E4 r E4 r:2 | "
               "r:1/2 F#4 r F#4 r E4 r:1 | r:1/2 F#4 r F#4 r A4 r:1 | r:1/2 F#4 r A4 r F#4 r:1 | r:1/2 F#4 r G#4 r G4 r G4 | "
               "@pp r:1/2 G4 r G4 r F#4 r F#4 | @p r F4 r F4 r E4 r E4 | @<mp r G4 r G4 r F#4 r F#4 | @<f r G4 r G4 F#4:1^ r:1 | "
               "@mf r:1/2 F#4 r F#4 r F#4 r:1 | r:1/2 E4 r E4 r D4 r:1 | r:1/2 E4 r D4 r C#4 r C#4 | r:1/2 F#4 r E4 D4:1 r:1 |", 'p')
    c, b = p.part('celli', gain=1.5, art='pizz'), p.part('basses', gain=2.0, art='pizz')
    walk = ("@p B2:1 r F#2 r:1 | A2 r E2 r:1 | G2 r D3 r:1 | F#2 r C#3 F#2 | D3 r A2 r:1 | C#3 r A2 r:1 | B2 r F#2 r:1 | E2 B2 A2 C#3 | "
            "@pp E3:1/2 D3 C#3 E3 D#3 C#3 B2 D#3 | @p D3 C3 B2 D3 C#3 B2 A2 C#3 | @<mp C3 B2 A2 C3 B2 A2 G2 B2 | "
            "@<f E2 F#2 G2 E2 F#2:1^ r:1 | @mf B2:1 r F#2 r:1/2 A2 | G2:1 r D3 r:1/2 B2 | E2:1 G2 F#2 C#3 | B2 F#2 B2:1^ r:1 |")
    c.play(1, walk, 'p')
    b.play(1, walk, 'p', tr=0, gain=-1)
    x = p.part('xylo', gain=-1.5)
    x.play(13, "@mf F#5:1/2 r G5 r A5 r r:1 | B5:1/2 r C#6 r D6 r r:1 | B5:3/4 C#6:1/4 D6:1/2 B5 A#5:3/4 B5:1/4 C#6:1/2 A#5 | "
               "B5:1/2 r r:1 B5:1 r:1 |", 'mf')
    g = p.part('glock', gain=0.0, ring=1.4, arc=0)
    g.play(3, "r:3 D6:1/2 B6 | r:4 | r | r:3 A6:1/2 F#6 | r:4 | r:4 | r | r:3 A6:1/2 E6 | r:4 | r | r:3 F#6:1/2 A6 | r:3 D7:1/2 B6 |", 'p')
    q = p.part('perc', gain=0.0)
    for k in (1, 2, 5, 6, 13, 14):
        q.hit(k, 3, 'triangle', 'p')
    for k in (3, 7, 15):
        q.hit(k, 0, 'trimute', 'p')
        q.hit(k, 2, 'triangle', 'p')
    for k in (9, 10, 11):
        q.pattern(k, 'o-.-o-.-', 'trimute', 0.5, scale=.8)
    for k in range(1, 17):
        if k != 12:
            q.pattern(k, '--o---o-' if k < 9 else 'o-.-o-.-', 'woodhi', 0.5, gain=-3)
    q.hit(12, 2, 'slap', 'mp')
    q.hit(12, 2, 'triangle', 'mf')
    q.hit(4, 3, 'woodlo', 'p')
    q.hit(8, 3, 'woodlo', 'mp')
    q.pattern(13, 'o-x-o-x-', 'tamb', 0.5, gain=-4, times=3)
    q.hit(16, 2, 'cowbell', 'p')
    return p


# ======================================================================================
def sol():
    """Tag through the sunflowers: a reel at full gallop. The fiddle never gets out of breath."""
    p = Piece('play_sol', bpm=168, beats=2, bars=56, room='chamber', wet=1.0, arc=1.0, solo=['fiddle'], comp=(1.8, 0),
              key=[(1, D), (25, ('A', 'major')), (33, D)],
              tune=[(1, ['fiddle'], 1), (17, ['xylo', 'violins1', 'fiddle'], 1), (25, ['fiddle', 'piccolo'], 0),
                    (33, ['fiddle', 'violins1', 'flutes'], 1), (41, ['piccolo', 'bassoon', 'xylo', 'fiddle'], 1),
                    (49, ['fiddle', 'violins1', 'flutes', 'xylo'], 1)])
    H = p.chords('D | D | Em7 | G | D | D/F# | G:1 A7:1 | D | D | D/C# | Bm7 | G | D/A | F#7/A# | Bm:1 A7:1 | D | '
                 'G | G/B | A | A/C# | D | Bm7 | E7 | A7 | '
                 'A | A | D/A | A | F#m | D | B7 | E7 | '
                 'D | D | Em7 | G | D | D/F# | G:1 A7:1 | D | '
                 'D | D | E | E | F#m | F#7 | Gm6 | A7 | '
                 'D | D/C# | Bm7 | G | D/A | Bm7 | G:1 A7:1 | D:1 A7:1 |')
    reel = ("F#5:1/2 D5 A4 D5 | F#5 A5 F#5 D5 | G5 E5 B4 E5 | G5 B5 G5 D5 | F#5 D5 A4 D5 | F#5 A5 D6 A5 | "
            "B5 G5 E5 C#5 | D5:1^ ")
    reel2 = ("F#5:1/2 A5:1/4 G5 F#5:1/2 D5 | E5 A4 C#5 E5 | D5 F#5 B5 F#5 | G5 B5:1/4 A5 G5:1/2 D5 | F#5 A5 D6 A5 | "
             "C#6 A#5 F#5 E5 | D5 F#5 E5 C#5 | D5:1^ ")
    f = p.part('fiddle', gain=3.0, art='spic')
    f.play(1, '@f ' + reel + "A4:1/2 C#5 | " + reel2 + "F#5:1/2 A5 |", 'f')
    f.play(17, "@mf B4:1/2 D5 G5 D5 | B4 D5 G5 B5 | C#5 E5 A5 E5 | C#5 E5 A5 C#6 | D5 F#5 A5 F#5 | D5 F#5 B5 F#5 | "
               "@<f G#5 E5 B4 E5 | G5 A5 B5 C#6 |", 'mf')
    f.play(25, "@f A5+E5:1/2^ E5:1/4 E5 C#5:1/2 E5 | A5 C#6:1/4 B5 A5:1/2 E5 | F#5 D5:1/4 D5 F#5:1/2 A5 | E5 C#5 A4 C#5 | "
               "A5+C#5:1/2^ C#6 A5 F#5 | D5 F#5:1/4 E5 D5:1/2 A5 | B5 A5 F#5 D#5 | E5 G#5 B5 D6 |", 'f')
    f.play(33, '@f ' + reel + "A4:1/2 C#5 | ", 'f')
    f.play(41, "r:2 | @mf r:1 A5:1/4 G5 F#5 E5 | r:2 | r:1 B5:1/4 A5 G#5 F#5 | r:2 | @<f r:1 C#6:1/4 B5 A#5 G#5 | "
               "Bb5:1/2 G5 E5 D5 | C#5 E5 G5 A5 |", 'mf')
    f.play(49, '@ff F#6:1/2 D6 A5 D6 | E6 C#6 A5 C#6 | D6 B5 F#5 B5 | G5 B5 D6 G6 | F#6 D6 A5 D6 | F#6 D6 B5 F#5 | '
               'G5 B5:1/4 A5 G5:1/2 C#6 | D6:1/2^ r A4 C#5 |', 'ff')
    fl = p.part('flutes', gain=0.0)
    fl.play(9, "r:2 | r:1 @mf A5:1/2. C#6. | D6:1/2. r r:1 | r:1 G6:1/2. B6. | A6:1/2. r r:1 | r:1 E6:1/2. C#6. | D6. B5. C#6. E6. | D6. r r:1 |", 'mf')
    fl.play(17, "@mf B5:1 C#6 | D6:2, | E6:1 D6 | B5:2, | A5:1 F#5 | A5:2, | B5:1 E6 | C#6:2, |", 'mf')
    fl.play(33, "@f F#5:1/2. D5. A5. D6. | F#6. A6. F#6. D6. | G5. E5. B5. E6. | G6. B6. G6. D6. | F#5. D5. A5. D6. | F#6. A6. D6. A5. | "
                "B5. G5. E6. C#6. | D6:1^. r |", 'f')
    fl.play(47, "@<f Bb5:1/4 A5 G5 F5 E5 D5 C#5 Bb4 | A4 C#5 E5 G5 A5 C#6 E6 G6 |", 'mf')
    fl.play(49, "@f F#6:1/2. D6. A5. D6. | E6. C#6. A5. C#6. | D6. B5. F#6. B5. | G6. B5. D6. G6. | F#6. D6. A6. D6. | F#6. D6. B5. F#6. | "
                "G6:1/4 A6 B6 A6 G6:1/2. E6. | D6:1/2^. r r:1 |", 'f')
    pc = p.part('piccolo', gain=-2.0)
    pc.play(26, "r:1 @f C#7:1/2. E7. | r:2 | r:1/2 A6. C#7. E7. | r:2 | r:1/2 F#6. A6. D7. | r:2 | E6:1/4 F#6 G#6 A6 B6 C#7 D7 E7 |", 'f')
    pc.play(41, "@f D6:1/4 E6 F#6 G6 A6:1/2. r | r:2 | E6:1/4 F#6 G#6 A6 B6:1/2. r | r:2 | F#6:1/4 G#6 A6 B6 C#7:1/2. r | r:2 | "
                "G6:1/4 A6 Bb6 C7 D7:1/2. Bb6. | A6:1/2. G6. E6. C#6. |", 'f')
    pc.play(49, "r:2 | r:2 | @f r:1 D7:1/4 C#7 B6 A6 | G6:1 r:1 | r:2 | r:2 | r:2 | D7:1/2^. r r:1 |", 'f')
    v1 = p.part('violins1', gain=1.5)
    v1.play(9, "@mp r:1/2 F#5 r F#5 | r E5 r E5 | r D5 r D5 | r D5 r D5 | r F#5 r F#5 | r E5 r E5 | r D5 r E5 | F#5 r r:1 |", 'mp', art='spic')
    v1.play(17, "@f B5:1' C#6' | D6:2, | E6:1' D6' | B5:2, | A5:1' F#5' | A5:2, | B5:1' E6' | @<f C#6:2, |", 'f')
    v1.play(25, "@mf r:1/2 E5 r E5 | r E5 r E5 | r D5 r D5 | r E5 r E5 | r C#5 r C#5 | r D5 r D5 | r F#5 r F#5 | r G#5 r B5 |", 'mf', art='spic')
    v1.play(33, '@f ' + reel + "r:1 |", 'f', art='spic')
    v1.play(41, "@mp r:1/2 F#5 r F#5 | r F#5 r F#5 | r G#5 r G#5 | r G#5 r G#5 | r A5 r A5 | r A#5 r A#5 | @<ff Bb5 Bb5 Bb5 Bb5 | A5 A5 A5 A5 |", 'mp', art='spic')
    v1.play(49, '@ff F#5:1/2 D5 A5 D6 | E5 C#5 A5 C#6 | D5 B5 F#5 B5 | G5 B5 D5 G5 | F#5 D5 A5 D6 | F#5 D5 B5 F#5 | G5 B5 G5 C#6 | D6:1/2^ r r:1 |', 'ff', art='spic')
    v2 = p.part('violins2', gain=0.5, art='spic')
    va = p.part('violas', gain=1.0, art='spic')
    vo = voice_lead(H, 3, 55, 72, centre=64, spread=8, melody=None)
    for i, x in ((2, v2), (1, va), (0, va)):
        out = []
        for (t, d, c), v in zip(H, vo):
            bar = int(t // 2) + 1
            if bar == 56 or (i == 0 and bar < 17):
                continue
            for k in range(int(d)):
                out += [(t + k + .5, .5, v[i], dict(art='spic', stac=True))]
                if bar in (41, 42, 43, 44, 45, 46, 47, 48) or 17 <= bar < 25:
                    out += [(t + k, .5, v[i], dict(art='spic', stac=True, gain=-2))]
        x.line(sorted(out), A.points(p, [(1, 'mp'), (9, 'mf'), (25, 'mf'), (33, 'f'), (41, 'mp'), (46, 'mf'), (48.9, 'ff'), (49, 'f')]))
    c, b = p.part('celli', gain=1.0, art='pizz'), p.part('basses', gain=2.0, art='pizz')
    bass = ("@f D3:1 A2 | D3 A2 | E3 B2 | G2 D3 | D3 A2 | F#2 A2 | G2 A2 | D3 A2 | D3 A2 | C#3 A2 | B2 F#2 | G2 B2 | A2 D3 | A#2 F#2 | B2 A2 | D3 A2 | "
            "G2 D3 | B2 G2 | A2 E3 | C#3 A2 | D3 A2 | B2 F#2 | E2 B2 | A2 C#3 | A2 E2 | A2 E2 | A2 D3 | A2 E2 | F#2 C#3 | D3 A2 | B2 F#2 | E2 G#2 | "
            "D3 A2 | D3 A2 | E3 B2 | G2 D3 | D3 A2 | F#2 A2 | G2 A2 | D3 r | "
            "@mf D3 r | D3 r | E3 r | E3 r | F#3 r | @<f F#2 A#2 | G2:1/2 G2 G2 G2 | A2 A2 A2 A2 | "
            "@ff D3:1 A2 | C#3 A2 | B2 F#2 | G2 B2 | A2 D3 | B2 F#2 | G2 A2 | D3:1/2 r A2:1 |")
    c.play(1, bass, 'f')
    b.play(1, bass, 'f', gain=-1)
    bn = p.part('bassoon', gain=0.0)
    bn.play(17, "@mf G3:1/2. B3. D4. B3. | G3. B3. D4. G4. | A3. C#4. E4. C#4. | A3. C#4. E4. A4. | F#3. A3. D4. A3. | B3. D4. F#4. D4. | "
                "E3. G#3. B3. D4. | C#4. E4. A3. G3. |", 'mf')
    bn.play(41, "r:2 | @f D3:1/4 E3 F#3 G3 A3:1/2. r | r:2 | E3:1/4 F#3 G#3 A3 B3:1/2. r | r:2 | F#3:1/4 G#3 A#3 B3 C#4:1/2. r | "
                "G3:1/2. Bb3. D4. Bb3. | A3. C#4. E4. G4. |", 'f')
    cl = p.part('clarinets', gain=0.0)
    cl.play(9, "@mf A4:2 | A4:2 | B4:1 A4 | B4:1 D5 | D5:2 | C#5:2 | D5:1 G4 | F#4:1 r |", 'mf')
    cl.play(25, "@mf C#5:1/2. A4. C#5. E5. | C#5. A4. C#5. E5. | D5. A4. D5. F#5. | C#5. A4. C#5. E5. | A4. F#4. A4. C#5. | A4. F#4. A4. D5. | "
                "A4. B4. D#5. F#5. | D5. E5. G#4. B4. |", 'mf')
    cl.play(33, "@f A4:2 | D5:2 | G4:1 B4 | D5:2 | A4:2 | D5:2 | D5:1 C#5 | D5:1^ r |", 'f')
    cl.play(49, "@f D5:2 | C#5:2 | B4:2 | D5:1 B4 | A4:2 | D5:2 | D5:1 E5 | F#5:1/2^. r r:1 |", 'f')
    hn = p.part('horns', gain=-1.0)
    hn.play(17, "@mf G3+D4:2' | G3+D4:2' | A3+E4:2' | A3+E4:2' | A3+F#4:2' | B3+F#4:2' | G#3+E4:2' | @<f A3+G4:2' |", 'mf')
    hn.play(33, "@f A3+D4:1/2. A3+D4. r:1 | r:2 | B3+E4:1/2. B3+E4. r:1 | r:2 | A3+D4:1/2. A3+D4. r:1 | A3+F#4:1/2. A3+F#4. r:1 | B3+D4:1. A3+E4. | A3+D4:1/2. r A3+D4. r |", 'f')
    hn.play(47, "@mf Bb3+D4:2 | @<ff A3+C#4:2, | @f F#3+D4:2' | A3+E4:2' | B3+D4:2' | B3+D4:2' | A3+D4:2' | B3+F#4:2' | B3+D4:1. A3+G4. | F#4+A3:1/2^. r r:1 |", 'mf')
    tp = p.part('trumpets', gain=-4.0)
    tp.play(39, "r:1 @mf E4+G4+A4:1/2. E4+G4+A4. | F#4+A4+D5:1/2^. r r:1 |", 'mf')
    tp.play(48, "r:1 @f A4:1/4' A4' A4' A4' | D5+F#4:1/2^. r r:1 | r:2 | r:2 | r:1 D5:1/4' D5' D5:1/2. | F#4+A4+D5:1^' r | r:2 | "
                "G4+B4+D5:1/2. r E4+G4+C#5. r | F#4+A4+D5:1/2^. r r:1 |", 'f')
    x = p.part('xylo', gain=1.0)
    gal = lambda a, b_: f"{a}:1/2 {a}:1/4 {a} {b_}:1/2 {b_}:1/4 {b_}"                                 # noqa: E731  the gallop
    x.play(1, '@mp ' + ' | '.join(gal(*k.split()) for k in ('D5 A5', 'F#5 A5', 'E5 B5', 'G5 B5', 'D5 A5', 'F#5 D6', 'G5 C#6')) + " | D6:1/2 r r:1 |", 'mp')
    x.play(17, "@f B5:1 C#6 | D6:1/2 D6:1/4 D6 D6:1/2 r | E6:1 D6 | B5:1/2 B5:1/4 B5 B5:1/2 r | A5:1 F#5 | A5:1/2 A5:1/4 A5 A5:1/2 r | B5:1 E6 | "
               "C#6:1/2 C#6:1/4 C#6 C#6:1/2 E6 |", 'f')
    x.play(33, '@mf ' + ' | '.join(gal(*k.split()) for k in ('D6 A5', 'F#6 D6', 'E6 B5', 'G6 D6', 'D6 A5', 'F#6 D6', 'G6 E6')) + " | D6:1/2 r r:1 |", 'mf')
    x.play(41, "@mf D6:1/4 D6 D6 D6 D6:1/2 r | D6:1/4 D6 D6 D6 D6:1/2 r | E6:1/4 E6 E6 E6 E6:1/2 r | E6:1/4 E6 E6 E6 E6:1/2 r | "
               "F#6:1/4 F#6 F#6 F#6 F#6:1/2 r | A#6:1/4 A#6 A#6 A#6 A#6:1/2 r | @<f G6:1/4 G6 G6 G6 Bb6 Bb6 Bb6 Bb6 | A6 A6 A6 A6 C#7 C#7 C#7 C#7 |", 'mf')
    x.play(49, '@f ' + "F#6:1/2 D6 A5 D6 | E6 C#6 A5 C#6 | D6 B5 F#5 B5 | G5 B5 D6 G6 | F#6 D6 A5 D6 | F#6 D6 B5 F#5 | G5 B5 G5 C#6 | D6 r r:1 |", 'f')
    g = p.part('glock', gain=0.0, ring=1.2, arc=0)
    g.play(17, "@mf B6:1 C#7 | D7:2 | E7:1 D7 | B6:2 | A6:1 F#6 | A6:2 | B6:1 E7 | C#7:2 |", 'mf')
    t = p.part('timpani', gain=-2.0)
    t.play(33, "@f D3:1. r | r:2 | r | r:1 D3:1/2. D3. | D3:1. r | r:2 | G2:1. A2. | D3:1. A2:1/2. A2. |", 'f')
    t.play(47, "@mp A2:2/ | @<ff A2:2/ | @ff D3:1. r | r:2 | r | r:1 D3:1/2. D3. | A2:1. r | r:2 | G2:1. A2. | D3:1/2. r A2:1/2. A2. |", 'mp')
    q = p.part('perc', gain=0.0)
    for k in range(1, 57):
        if k in (56,):
            continue
        q.pattern(k, 'xox-' if k % 2 else 'xoxo', 'tamb', 0.5, gain=-3 if k > 16 else -5)
        if k < 41 or k > 48:
            q.pattern(k, '-x-x', 'woodhi', 0.5, gain=-4)
    q2 = p.part('drum', 'perc', seat='snare', gain=-3.0)
    for k in list(range(17, 41)) + list(range(49, 56)):
        q2.pattern(k, 'o-.xo-xo' if k % 4 else 'oxoxxxxx', 'snare', 0.25, gain=-7)
    q2.roll(45, 0, 8, 'snare', 'pp', 'f', gain=-3)
    for k in (1, 9, 25, 33, 49):
        q.hit(k, 0, 'crash', 'mp' if k < 33 else 'mf', gain=-2)
    q.hit(40, 0, 'triangle', 'mf')
    q.hit(56, 0, 'triangle', 'mf')
    q.hit(48, 0, 'belltree', 'mp', gain=-2)
    return p


# ======================================================================================
def boble():
    """From bubble to bubble across the bay: a waltz that never quite touches the water."""
    p = Piece('play_boble', bpm=120, beats=3, bars=32, room='hall', wet=1.0, arc=2.0, solo=['flute'], comp=(1.5, 0),
              key=[(1, D), (17, ('F', 'major')), (24, D)], feel=lambda b: 0.014 if abs(b % 1 - .5) < .01 else 0.0,
              tune=[(1, ['flute'], 1), (17, ['marimba', 'flute'], 1), (25, ['flute', 'violins1', 'glock'], 0)])
    H = p.chords('Gmaj7 | A/G | F#m7 | Bm7 | Em7 | A9sus4 | Dmaj7 | D9 | Gmaj7 | A/G | F#m7 | B7 | Em7 | A7 | D6 | D6 | '
                 'Bbmaj7 | C/Bb | Am7 | Dm7 | Gm7 | C9 | Fmaj7 | A7sus4:2 A7:1 | '
                 'Gmaj7 | A/G | F#m7 | Bm9 | Em9 | A9sus4 | D6 | Am7:1 D9:2 |')
    f = p.part('flute', gain=3.0, wet=1)
    f.play(1, "@mp B5:1 A5 G5 | @<mf E5:3 | A5:1 F#5 E5 | @>mp D5:3, | B4:1 D5 G5 | F#5:2 E5:1 | @<mf F#5:1 A5 C#6 | @>mp C6:3, | "
              "@mf B5:1 A5 G5 | @<f E6:3 | C#6:1 A5 F#5 | @>mf B5:3, | G5:1 A5 B5 | @<f E6:2 C#6:1 | @>mp D6:3~ | D6:2 r:1 |", 'mp')
    f.play(17, "@mp r:3 | G5:1 A5 Bb5 | C6:3~ | C6:1 A5:1/2 F5 D5:1 | @<mf Bb5:3~ | Bb5:1 A5 G5 | @>mp A5:3, | r:1 B5:1/2 C#6 D6 E6 |", 'mp')
    f.play(25, "@f F#6:1 E6 D6 | @<f E6:2 C#6:1 | A5:1/2 B5 C#6 E6 A6:1 | @>mf F#6:3, | G6:1 F#6 D6 | @>mp B5:2 A5:1 | D6:3 | r:3/2 F#5:1/2 A5 C6 |", 'f')
    v1 = p.part('violins1', gain=1.0, soft=.08)
    v1.play(9, "@p D5:3 | C#5:3 | E5:2 C#5:1 | D#5:3, | @<mp E5:2 G5:1 | F#5:2 E5:1 | @>p F#5:3 | F#5:2 A5:1, |", 'p')
    v1.play(17, "@p F5:3 | E5:3 | E5:2 G5:1 | F5:3, | @<mp D5:2 F5:1 | E5:3 | @>p E5:3 | D5:2 C#5:1, |", 'p')
    v1.play(25, "@mf B5:1 A5 G5 | @<f E5:3 | A5:1 F#5 E5 | @>mf D5:3, | B4:1 D5 G5 | @>mp F#5:2 E5:1 | F#5:3 | E5:1 F#5 A5, |", 'mf')
    m = p.part('marimba', gain=2.5, arc=0)
    fig = [2, 4, 3, 5, 4, 3]
    A.arp(m, p.slice(1, 16), 45, fig, v=[(1, 'p'), (9, 'mp'), (17, 'mf')], bass=True, melody=A.melody_of(p, 'flute'))
    m.play(17, "@mf F4:1/2 A4 D5 F5 D5 A4 | G4 C5 E5 G5 E5 C5 | E4 G4 C5 E5 C5 G4 | F4 A4 D5 F5 D5 A4 | "
               "@<f D4 G4 Bb4 D5 F5 D5 | E4 G4 Bb4 D5 E5 G5 | F4 A4 C5 E5 F5 A5 | @>mf G5 E5 D5 A4 C#5 E5 |", 'mf')
    A.arp(m, p.slice(25, 8), 45, fig, v=[(25, 'mf'), (30, 'mp'), (33, 'mp')], bass=True, melody=A.melody_of(p, 'flute'))
    h = p.part('harp', gain=3.0, ring='chord')
    vo = voice_lead(H, 3, 60, 79, centre=69, spread=8, avoid=[A.melody_of(p, 'flute'), A.melody_of(p, 'violins1')])
    dy = [(1, 'p'), (9, 'mp'), (17, 'p'), (25, 'mf'), (30, 'mp')]
    for i in range(3):
        h.line([(t + b, 1.0, v[i], {}) for (t, d, c), v in zip(H, vo) for b in (1, 2) if b < d and int(t // 3) + 1 not in (8, 16, 24)],
               A.points(p, dy))
    A.bassline(h, H, 38, 52, v=dy, rhythm=[(0, 1)])
    A.gliss(h, 8, 1, 2, 62, 90, ('D', 'mixo'), 'p', 'mf')
    A.gliss(h, 16, 1, 2, 93, 65, ('F', 'major'), 'mf', 'p')
    A.gliss(h, 24, 0, 3, 57, 91, D, 'p', 'f')
    A.gliss(h, 28, 1, 2, 90, 64, D, 'mf', 'p')
    b = p.part('basses', art='pizz', gain=1.0)
    A.bassline(b, H, 31, 45, v=dy, rhythm=[(0, 1)])
    c = p.part('celli', gain=0.0, soft=.1)
    c.play(9, "@p B3:3 | A3:3 | A3:3 | A3:2 F#3:1, | G3:3 | G3:3 | A3:3 | A3:2 C4:1, | D4:3 | C4:3 | C4:3 | A3:3, | D4:3 | Bb3:3 | A3:3 | G3:3, | "
              "@mp B3:3 | C#4:3 | C#4:3 | D4:3, | D4:3 | D4:3 | A3:3 | A3:1 C4:2, |", 'p')
    va = p.part('violas', gain=-0.5, soft=.1)
    va.play(9, "@p D4:3 | E4:3 | E4:3 | D#4:3, | D4:3 | C#4:3 | B3:3 | F#4:3, | A4:3 | G4:3 | G4:3 | F4:3, | F4:3 | E4:3 | C4:3 | D4:2 C#4:1, | "
               "@mp D4:3 | E4:3 | E4:3 | F#4:3, | G4:3 | G4:3 | F#4:3 | G4:1 F#4:2, |", 'p')
    cl = p.part('clarinet', gain=0.0, wet=1)
    cl.play(5, "r:2 @p B4:1/2 D5 | C#5:3/2 B4:1/2 A4:1 | r:3 | r:1/2 F#4 A4 C5 E5:1, | r:3 | r:1/2 A4 C#5 E5 G5:1, | r:3 | r:1/2 F#4 A4 B4 D#5:1, | "
               "r:3 | r:1/2 E4 G4 A4 C#5:1 | A4:3, | r:3 |", 'p')
    cl.play(20, "r:2 @mp D4:1/2 F4 | G4:3 | r:1/2 E4 G4 Bb4 D5:1 | C5:3, |", 'mp')
    cl.play(25, "@mp D5:3 | C#5:3 | C#5:3 | r:1/2 F#4 A4 C#5 E5:1, | D5:3 | r:1/2 G4 B4 D5 E5:1 | D5:3, | r:3 |", 'mp')
    hn = p.part('horn', gain=-2.0, wet=1, soft=.1)
    hn.play(25, "@mp G3:3 | A3:3 | A3:3 | F#3:3, | @>p B3:3 | A3:3 | B3:3, | r:3 |", 'mp')
    g = p.part('glock', gain=0.0, ring=2.2, arc=0, wet=1)                                         # bubbles that burst
    g.play(2, "r:3/2 E6:1/2 A6 C#7 | r:3 | r:3/2 F#6:1/2 A6 D7 | r:3 | r:3 | r:3/2 F#6:1/2 A6 C#7 | r:3 | r | r:3/2 A6:1/2 C#7 E7 | r:3 | "
              "r:3/2 D#6:1/2 F#6 B6 | r:3 | r | r:3/2 D6:1/2 F#6 A6 | B6:1 r:2 | r:3 | r:3/2 G6:1/2 C7 E7 | r:3 | r:3/2 F6:1/2 A6 D7 | "
              "r:3 | r | r:3/2 A6:1/2 C7 E7 | r:3 | @mf F#7:1 E7 D7 | E7:2 C#7:1 | r:3 | r:3/2 A6:1/2 D7 F#7 | r:3 | r:3 | r:3/2 F#6:1/2 A6 D7 | r:3 |", 'mp')
    q = p.part('perc', gain=0.0, wet=1)
    for k in range(1, 33):
        q.hit(k, 1.5 if k % 2 else 2.5, 'logdrumhi', 'p', gain=-2)
        if k > 8:
            q.pattern(k, '-.-.', 'shaker', 0.5, gain=-3)
            q.hit(k, 1, 'triangle' if k % 4 == 1 else 'trimute', 'pp')
    for k in (1, 17, 25):
        q.hit(k, 0, 'triangle', 'p')
    q.hit(17, 0, 'chimes', 'p')
    q.swell(25, 0, 'swell_short', 'mp', gain=-2)
    return p


# ======================================================================================
def prut():
    """The fart concert: an oom-pah band in evening dress. Stays in D so that his own five notes fit anywhere."""
    p = Piece('play_prut', bpm=96, beats=4, bars=16, room='chamber', wet=0.0, arc=1.2, solo=['clarinet', 'tuba'], comp=(1.6, 0),
              tune=[(1, ['clarinet'], 0), (5, ['clarinet', 'flute'], 0), (9, ['tuba'], 1), (13, ['clarinet', 'flute', 'trumpet', 'piccolo'], 1)])
    H = p.chords('D | G:2 A7:2 | Em7:2 A7:2 | D:2 A7:2 | D:2 D/F#:2 | G:2 A7/G:2 | D/F#:2 Em7:1 A7:1 | D | '
                 'G:2 D/F#:2 | A7/E:2 D:2 | G:2 D/A:2 | E7/B:2 A7:2 | D:2 D/C#:2 | Bm7:2 G6:2 | D/A:2 A7:2 | D:2 A7:2 |')
    cl = p.part('clarinet', gain=3.0)
    cl.play(1, "@mf F#4:1' G4:1/2. G#4. A4:1' r:1/2 A4:1/4. A4. | B4:1' C#5:1/2. C#5. D5:1' r:1/2 D5:1/2. | "
               "*C#5 B4:3/4' A4:1/4 G4:1/2. E4. *B4 A4:3/4' G4:1/4 F#4:1/2. E4. | D4:1/2. F#4. A4:1' r:2 | "
               "F#5:3/4' E5:1/4 D5:1/2. A4. *B4 A4:1' r:1/2 D5:1/4. E5. | *F#5 G5:3/4' F#5:1/4 E5:1/2. D5. C#5:1' r:1/2 E5:1/2. | "
               "D5:3/4' C#5:1/4 B4:1/2. A4. G4. B4. A4. C#4. | D4:1' A4:1/2. A4. D4:1^. r:1 |", 'mf')
    cl.play(9, "r:2 @p r:1/2 A4:1/4. A4. A4:1/2. r | r:2 r:1/2 F#4:1/4. F#4. F#4:1/2. r | r:2 r:1/2 D5:1/4. D5. D5:1/2. r | "
               "@<f B4:1/4 C#5 D5 E5 F#5 G#5 A5 B5 A5:1/2. G5. E5. C#5. |", 'p')
    cl.play(13, "@f F#5:3/4' G5:1/4 A5:1/2. F#5. E5:3/4' D5:1/4 C#5:1/2. A4. | B4:3/4' C#5:1/4 D5:1/2. F#5. *F#5 E5:3/4' D5:1/4 B4:1/2. D5. | "
                "A4:1/2. D5. F#5. A5. *B5 A5:3/4' G5:1/4 E5:1/2. C#5. | D5:1^. r:1/2 A4:1/2. D4:1^. r:1 |", 'f')
    fl = p.part('flute', gain=0.0)
    fl.play(5, "@mf A5:3/4' G5:1/4 F#5:1/2. D5. F#5:1%2 r:1 | B5:3/4' A5:1/4 G5:1/2. B5. A5:1%2 r:1 | F#5:3/4' E5:1/4 D5:1/2. F#5. B4. G5. E5. A4. | "
               "D5:1' r:3 |", 'mf')
    fl.play(12, "r:2 @<f C#6:1/2. B5. G5. E5. | D6:1/2. r A5. r A5. r E5. r | F#5. r D6. r G5. r B5. r | F#5. A5. D6. F#6. G6:1/4 F#6 E6 D6 C#6:1/2. E6. | "
                "D6:1^. r:1/2 A5:1/2. D5:1^. r:1 |", 'mf')
    tu = p.part('tuba', gain=2.0)
    tu.play(1, "@mf D3:1/2. r A2. r D3. r A2. r | G2. r D3. r A2. r E2. r | E2. r B2. r A2. r C#3. r | "
               "D3. r A2. r @f D2:1/4. E2. F#2:1/2. A2:1^. | "
               "@mf D3:1/2. r A2. r F#2. r A2. r | G2. r D3. r G2. r A2. r | F#2. r A2. r E2. r A2. r | D3. r r:1 @f D2:1/2^. r @mf B2. A2. |", 'mf')
    tu.play(9, "@f *A2 B2:1' G2:1/2. B2. A2:3/4' G2:1/4 F#2:1/2. D2. | *F#2 G2:1' E2:1/2. C#3. D3:3/4' C#3:1/4 A2:1/2. F#2. | "
               "*A2 B2:1' G2:1/2. B2. D3:3/4' B2:1/4 A2:1/2. F#2. | E2:3/4' F#2:1/4 G#2:1/2. B2. A2:1%2 r:1 |", 'f')
    tu.play(13, "@f D3:1/2. r A2. r C#3. r A2. r | B2. r F#2. r G2. r D3. r | A2. r D2. r A2. r E2. r | "
                "D2:1/4. F#2. A2. D3. r:1/2 A2:1/2. D2:1^. r:1/2 A2:1/2. |", 'f')
    b = p.part('basses', art='pizz', gain=1.0)
    A.bassline(b, H, 33, 47, v=[(1, 'mf'), (9, 'mf'), (13, 'f')], rhythm=[(0, .5), (1, .5), (2, .5), (3, .5)])
    vo = voice_lead(H, 3, 57, 74, centre=66, spread=8, avoid=[A.melody_of(p, 'clarinet')])
    off = [(t + k + .5, .5, i, v) for (t, d, c), v in zip(H, vo) for k in range(int(d)) for i in range(3)]
    va, v2, bn = p.part('violas', art='spic', gain=0.5), p.part('violins2', art='spic', gain=0.0), p.part('bassoon', gain=-0.5)
    dy = [(1, 'mp'), (5, 'mf'), (9, 'mp'), (13, 'f')]
    skip = lambda t: int(t // 4) + 1 in (8, 16) and t % 4 > 1                                         # noqa: E731
    for i, x in ((0, va), (1, va), (2, v2)):
        x.line([(t, d, v[i], dict(stac=True, art='spic')) for t, d, j, v in off if j == i and not skip(t)], A.points(p, dy))
    bn.line([(t, d, v[0] - 12 if v[0] > 62 else v[0], dict(stac=True)) for t, d, j, v in off if j == 0 and not skip(t) and t < 32], A.points(p, dy))
    bn.play(9, "@mf r:4 | r:2 r:1/2 D3:1/4. F#3. A3:1/2. r | r:4 | r:2 E3:1/4 F#3 G3 A3 B3:1/2. C#4. | "
               "@f D4:1' A3:1/2. F#3. E3:1' A3:1/2. C#4. | D4:1' B3:1/2. F#3. G3:1' B3:1/2. D4. | A3:1/2. F#3. D3. F#3. C#4. A3. G3. E3. | D3:1^. r:1/2 A3. D3:1^. r:1 |", 'mf')
    hn = p.part('horns', gain=-2.0)
    hn.play(9, "@mp r:1/2 B3+D4. r B3+D4. r A3+D4. r A3+D4. | r A3+E4. r A3+C#4. r A3+D4. r A3+D4. | r B3+D4. r B3+D4. r A3+D4. r A3+D4. | "
               "r B3+D4. r B3+D4. A3+C#4:3/2' r:1/2 |", 'mp')
    hn.play(13, "@mf r:1/2 F#3+D4. r F#3+D4. r A3+E4. r A3+E4. | r B3+F#4. r B3+F#4. r B3+D4. r B3+D4. | r A3+D4. r A3+D4. r A3+E4. r G3+E4. | F#3+D4:1^. r:1/2 G3+C#4:1/2. F#3+D4:1^. r:1 |", 'mf')
    tp = p.part('trumpet', art='mute', gain=-1.0)
    tp.play(8, "r:2 r:1/2 @mf A4:1/4' A4' D5:1/2^. r |", 'mf')
    tp.play(13, "@mf D5:1' r:1/2 F#4:1/2. A4:1' r:1/2 E4. | F#4:1' r:1/2 A4. G4:1' r:1/2 G4. | F#4:1/2. A4. D5. F#5. E5:3/4' D5:1/4 C#5:1/2. G4. | "
                "F#4:1^. r:1/2 A4:1/4' A4' D5:1^. r:1 |", 'mf')
    pc = p.part('piccolo', gain=-3.0)
    pc.play(13, "@f r:1 r:1/2 A6:1/4 B6 A6:1/2. r r:1 | r:1 r:1/2 F#6:1/4 G6 F#6:1/2. r r:1 | r:2 E6:1/4 F#6 G6 A6 B6 C#7 D7 E7 | D7:1^. r r:2 |", 'f')
    g, x = p.part('glock', gain=-1.0, ring=1.2, arc=0), p.part('xylo', gain=-2.0)
    g.play(5, "@mf A6:1 F#6 r:2 | B6:1 G6 A6:1 r | r:4 | D7:1 r:3 |", 'mf')
    x.play(13, "@mf F#5:3/4 G5:1/4 A5:1/2 F#5 E5:3/4 D5:1/4 C#5:1/2 A4 | B4:3/4 C#5:1/4 D5:1/2 F#5 E5:3/4 D5:1/4 B4:1/2 D5 | "
               "A4:1/2 D5 F#5 A5 A5:3/4 G5:1/4 E5:1/2 C#5 | D5:1/2 r r A4 D5:1 r:1 |", 'mf')
    q = p.part('perc', gain=0.0)
    for k in range(1, 17):
        if k not in (8, 16):
            q.pattern(k, '-x-x-x-x' if k % 4 else '-x-xx-xx', 'woodlo' if 9 <= k < 13 else 'wood', 0.5, gain=-2)
        if k > 8 and k != 16:
            q.pattern(k, 'o-o-o-o-', 'tamb', 0.5, gain=-5)
    q.hit(4, 3, 'cowbell', 'mp')
    q.hit(8, 2, 'cowbell', 'mp')
    q.hit(12, 2, 'triangle', 'mp')
    q.hit(16, 2, 'flexatone', 'p', gain=-4)
    d = p.part('drum', 'perc', seat='bassdrum', gain=-1.0)
    for k in range(1, 17):
        d.hit(k, 0, 'bassdrum', 'mf')
        if k not in (8, 16):
            d.hit(k, 2, 'bassdrum', 'mp')
    d.hit(8, 2, 'bassdrum', 'f')
    d.hit(16, 2, 'bassdrum', 'f')
    c = p.part('cymbals', 'perc', gain=-4.0)
    c.hit(8, 2, 'clash', 'mp', choke=.25)
    c.hit(16, 2, 'clash', 'mf', choke=.3)
    c.hit(13, 0, 'crash', 'mp')
    return p


# ======================================================================================
def fnug():
    """1-2-3-stop. Only short sounds, so the music can stop dead anywhere and come back anywhere."""
    p = Piece('play_fnug', bpm=120, beats=4, bars=16, room='chamber', wet=1.0, arc=0.8, solo=['glock'], comp=(1.4, 0),
              key=[(1, D), (9, ('B', 'minor')), (13, D)], lufs=-18.5,
              tune=[(1, ['glock'], -1), (9, ['violins1', 'glock'], -1), (13, ['glock', 'piccolo'], -1)])
    p.chords('Dadd9 | Bm7 | Gmaj7 | A7sus4 | Dadd9 | D/F# | Em7:2 A7:2 | D | Bm7 | F#m7 | G6 | D/F# | Em7 | F#m7 | Gmaj7:2 A7sus4:2 | A7sus4:2 A7:2 |')
    g = p.part('glock', gain=2.0, ring=1.0, arc=0)
    g.play(1, "@mp D6:1 E6 F#6 r | A6:3/2 F#6:1/2 r:2 | B6:1 A6 G6 r | E6:1 r:2 E6:1/2 G6 | "
              "D6:1 E6 F#6 r | A6:3/2 F#6:1/2 r:2 | B6:1 A6:1/2 G6 C#7:1 E6 | D6:1 r:3 | "
              "r:4 | r:2 E6:1/2 F#6 A6:1 | r:4 | r:2 D6:1/2 F#6 A6:1 | @<mf G6:1/2 E6 G6 B6 r:2 | A6:1/2 F#6 A6 C#7 r:2 | "
              "B6:1/2 F#6 B6 D7 E7:1 D7 | @>mp B6:1/2 A6 E6 D6 E6:1 r |", 'mp')
    tick = p.part('xylo', gain=-3.0, dark=.35)                                                      # tick, tock
    tick.play(1, "A5:1 r:1/2 A5 F#5:1 r:1/2 F#5 | A5:1 r:1/2 A5 F#5:1 r:1/2 F#5 | B5:1 r:1/2 B5 F#5:1 r:1/2 F#5 | "
                 "A5:1 r:1/2 A5 G5:1 r:1/2 G5 | " * 2, 'p')
    v1 = p.part('violins1', art='pizz', gain=2.0)
    v1.play(1, "@p r:1/2 F#5 r F#5 r E5 r:1 | r:1/2 D5 r D5 r F#5 A5 r | r D5 r F#5 r D5 r:1 | r:1/2 D5 r D5 r E5 C#5 r | "
               "r:1/2 F#5 r F#5 r E5 r:1 | r:1/2 A5 r A5 r D5 F#5 A5 | r G5 r E5 r G5 r C#5 | D5 r A5 F#5 D5 r r:1 | "
               "@mp B4:1/2 C#5 D5 r F#5 r D5 r | A4 B4 C#5 r E5 r:3/2 | G4:1/2 A4 B4 r D5 r B4 r | F#4 A4 D5 r F#5 r:3/2 | "
               "@<mf r:2 B4:1/2 D5 G5:1 | r:2 C#5:1/2 E5 A5:1 | r:2 D5:1/2 G5 B5:1 | @>p r:1/2 A5 G5 E5 D5 r C#5 r |", 'p')
    v2 = p.part('violins2', art='pizz', gain=0.0)
    v2.play(1, "@p r:1/2 A4 r A4 r A4 r:1 | r:1/2 A4 r A4 r D5 r:1 | r:1/2 B4 r B4 r B4 r:1 | r:1/2 A4 r A4 r G4 r:1 | "
               "r:1/2 A4 r A4 r A4 r:1 | r:1/2 D5 r D5 r A4 r:1 | r:1/2 B4 r B4 r C#5 r G4 | F#4 r D5 A4 F#4 r r:1 | "
               "@mp r:1/2 F#4 r F#4 r A4 r A4 | r E4 r E4 r C#5 r A4 | r D4 r D4 r G4 r G4 | r D4 r D4 r A4 r D5 | "
               "@<mf r G4 r G4 r G4 r G4 | r A4 r A4 r A4 r A4 | r B4 r B4 r D5 r D5 | @>p r D5 r D5 r A4 r G4 |", 'p')
    va = p.part('violas', art='pizz', gain=0.0)
    va.play(1, "@p r:1/2 E4 r E4 r F#4 r:1 | r:1/2 F#4 r F#4 r A4 r:1 | r:1/2 F#4 r F#4 r G4 r:1 | r:1/2 E4 r E4 r E4 r:1 | "
               "r:1/2 E4 r E4 r F#4 r:1 | r:1/2 F#4 r F#4 r F#4 r:1 | r:1/2 G4 r G4 r E4 r E4 | D4 r F#4 D4 D4 r r:1 | "
               "@mp r:1/2 D4 r D4 r F#4 r F#4 | r C#4 r C#4 r E4 r E4 | r B3 r B3 r E4 r E4 | r A3 r A3 r F#4 r F#4 | "
               "@<mf r D4 r D4 r E4 r E4 | r E4 r E4 r F#4 r F#4 | r F#4 r F#4 r G4 r G4 | @>p r G4 r G4 r E4 r E4 |", 'p')
    c, b = p.part('celli', art='pizz', gain=1.0), p.part('basses', art='pizz', gain=1.0)
    bass = ("@mp D3:1 r A2 r | B2 r F#2 r | G2 r D3 r | A2 r E3 A2 | D3 r A2 r | F#2 r A2 r | E2 r A2 C#3 | D3 A2 D3 r | "
            "B2 r F#2 r | F#2 r C#3 r | G2 r D3 r | F#2 r A2 r | @<mf E2 r B2 r | F#2 r C#3 r | G2 r A2 r | @>mp A2 r A2 C#3 |")
    c.play(1, bass, 'mp')
    b.play(1, bass, 'mp', gain=-1)
    cl = p.part('clarinet', gain=0.0)
    cl.play(2, "r:3 @p F#4:1/2. A4. | B4:1/2. r r:3 | r:3 C#5:1/2. E5. | D5. r r:3 | r:4 | r:3 E4:1/2. G4. | F#4. r A4. F#4. D4. r r:1 |", 'p')
    cl.play(9, "r:2 @mp F#4:1/2. A4. B4. r | r:2 E4:1/2. A4. C#5. r | r:2 D4:1/2. G4. B4. r | r:2 D4:1/2. F#4. A4. r |", 'mp')
    pc = p.part('piccolo', gain=-3.0)
    pc.play(13, "@mf r:2 G6:1/4. F#6. E6. D6. E6:1/2. r | r:2 A6:1/4. G6. F#6. E6. F#6:1/2. r | r:2 B6:1/4. A6. G6. F#6. G6:1/2. A6. | r:4 |", 'mf')
    q = p.part('perc', gain=0.0)
    for k in range(1, 17):
        q.pattern(k, 'o-.-o-.-' if k not in (8,) else 'o-.-o---', 'woodhi', 0.5, gain=-3)
        q.pattern(k, '-.-.-.-.', 'shaker', 0.5, gain=-3)
        q.hit(k, 3, 'trimute', 'p')
        if k % 2 == 0:
            q.hit(k, 3.5, 'trimute', 'pp')
    for k in (1, 5, 9, 13):
        q.hit(k, 0, 'sleigh', 'p')
        q.hit(k, 2, 'sleigh', 'pp')
    return p


ALL = dict(play_mos=mos, play_sol=sol, play_boble=boble, play_prut=prut, play_fnug=fnug)


def score(name='play'):
    return [f() for f in ALL.values()] if name == 'play' else [ALL[name]()]
