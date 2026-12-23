"""Round the tree on Christmas Eve: James Pierpont's "Jingle Bells" (1857), which every Danish child knows
as "Bjældeklang", as a village band would play it with cold fingers.

Sleigh bells, a fiddle and a clarinet start. The verse belongs to the bassoons, with hooves of wood and
somebody in the snow who cannot stop laughing. Then everything goes up a tone, and while the trumpets have
the tune the horns play Farvesangen against it: the two songs fit, one just has to try.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead

D, E = ('D', 'major'), ('E', 'major')


def score():
    p = Piece('jul', bpm=220, beats=4, bars=36, loop=False, room='hall', wet=-0.5, tail=2.6, fade=1.2, arc=1.2, comp=(1.8, 0), pre=0.1, kbps=128,
              key=[(1, D), (27, E)], solo=['fiddle', 'glock'],
              levels=[(1, 2), (10, 2), (11, 1), (18, 1), (19, 1.5), (26, 1.5), (27, 0), (36, 0)],
              tune=[(1, []), (3, ['fiddle', 'clarinet']), (11, ['fiddle', 'violins1', 'flutes', 'glock'], 0), (19, ['bassoons', 'clarinets'], 0),
                    (27, ['trumpets', 'violins1', 'flutes', 'glock'], 0)])
    H = p.chords('D | D:2 A7:2 | D | D | D | D | G | D | E7 | A7 | D | D | D | D7 | G | D | A7 | D | '
                 'D | D | D7 | G | Em7 | A7 | A7 | D:2 B7:2 | E | E | E | E7 | A | E | B7 | E | E:1 B7:3 | E |')
    for k, b in (('chorus', 3), ('second', 11), ('verse', 19), ('last', 27), ('end', 36)):
        p.mark(k, b)
    c1 = "F#5. F#5. F#5:2 | F#5:1. F#5. F#5:2 | F#5:1 A5 D5:3/2 E5:1/2 | F#5:4, | G5:1. G5. G5:3/2 G5:1/2 | G5:1 F#5 F#5. F#5:1/2 F#5 | F#5:1 E5 E5 F#5 | E5:2 A5:2, | "
    c2 = "F#5:1. F#5. F#5:2 | F#5:1. F#5. F#5:2 | F#5:1 A5 D5:3/2 E5:1/2 | F#5:4, | G5:1. G5. G5:3/2 G5:1/2 | G5:1 F#5 F#5. F#5:1/2 F#5 | A5:1 A5 G5 E5 | D5:4, |"

    # ---- the tune -----------------------------------------------------------------------------------------
    f = p.part('fiddle', gain=5.5, wet=-1)
    f.play(2, "r:3 @mf C#5:1/2 E5 | @f " + c1.replace("F#5. F#5. F#5:2", "F#5:1. F#5. F#5:2", 1) + c2, 'f')
    k = p.part('clarinet', gain=2.0)
    k.play(3, "@mf D5:1. D5. D5:2 | D5:1. D5. D5:2 | D5:1 F#5 A4:3/2 C#5:1/2 | D5:4, | B4:1. B4. B4:3/2 B4:1/2 | B4:1 D5 D5. D5:1/2 D5 | D5:1 B4 B4 D5 | C#5:2 C#5:2, |", 'mf')
    v1, fl, g = p.part('violins1', gain=2.0), p.part('flutes', gain=-0.5), p.part('glock', gain=1.5, ring=1.5, arc=0)
    v1.play(11, "@f " + c2, 'f', art='spic')
    g.play(1, "@mf r:4 | r:2 A6:1/2 r A6 r |", 'mf')
    g.play(11, "@mf " + c2, 'mf', tr=12)
    # skating round it
    fl.play(10, "r:2 @mf A5:1/2 B5 C#6 E6 | @f F#6:1/2' D6' A5' D6' F#6' D6' A5' D6' | F#6' D6' A5' D6' F#6:1^ r | A5:1/2 B5 C#6 D6 E6 F#6 D6 A5 | F#6:1^. r C6:1/2' B5' A5' F#5' | "
                "G5' B5' D6' G6' D6' B5' D6' B5' | A5' D6' F#6' D6' A5' F#5' A5' D6' | C#6' E6' G6' E6' C#6' A5' G5' E5' | F#5' A5' D6' F#6' A6:1^. r |", 'f')

    # ---- the verse: laughing all the way ---------------------------------------------------------------------
    b2, cl = p.part('bassoons', gain=5.0), p.part('clarinets', gain=1.0)
    verse = "A3:1' F#4' E4' D4' | A3:4, | A3:1' F#4' E4' D4' | B3:3, B3:1 | B3:1' G4' F#4' E4' | A4' A4' A4' A4' | B4' A4' G4' E4' | D4:2, B3:2, |"
    b2.play(19, "@f " + verse, 'f')
    cl.play(23, "@mf r:4 | A4:1' A4' A4' A4' | B4' A4' G4' E4' | D4:2, F#4:2, |", 'mf')
    x, pc = p.part('xylo', gain=1.0), p.part('piccolo', gain=0.0)
    x.play(20, "r:1 @f F#5:1/2. F#5. D5:1. A4. | r:4 | r:1 @f B5:1/2. B5. G5:1. D5. | r:4 | r:2 C#5:1/2. E5. G5. A5. | r:4 | r:2 F#5:1/2. B5. D#6. F#6. |", 'f')
    pc.play(20, "r:1 @f F#6:1/2. F#6. D6:1. A5. | r:4 | r:1 @f B6:1/2. B6. G6:1. D6. | r:4 | r:4 | r:4 | r:2 @<ff F#6:1/2 B6 C#7 D#7 |".replace("A5.", "D6."), 'f')
    f.play(20, "r:4 | r:4 | r:4 | r:4 | r:4 | r:4 | r:2 @f B4:1/2 D#5 F#5 A5 |", 'f')

    # ---- and up a tone ----------------------------------------------------------------------------------------
    tp, hn, tb = p.part('trumpets', gain=0.0), p.part('horns', gain=2.5), p.part('trombones', gain=-2.0)
    up = c2.replace("D5:4, |", "D5:4, | r:1 A5:1/2' A5' B5:1' C#6' | D6:1^. r:3 |")                    # "oh, jingle bells", one last time
    tp.play(18, "r:2 @mf D5:1/2' A4' D5' F#5' |", 'mf')
    tp.play(27, "@f " + up.replace("A5' B5:1' C#6' | D6:1^.", "A5' G5:1' G5' | F#5:1^."), 'f', tr=2)
    v1.play(26, "r:2 @f F#5:1/2 A5 B5 D#6 |", 'f')
    v1.play(27, "@ff " + up, 'ff', tr=2)
    f.play(27, "@ff " + up, 'ff', tr=2)
    fl.play(27, "@ff " + up, 'ff', tr=2)
    g.play(27, "@f " + up, 'f', tr=14)
    pc.play(27, "@f " + "r:4 | r:2 E6:1/2' G#6' B6' E7' | r:4 | r:1 E7:1/4 D7 B6 G#6 E6:1. r | r:4 | r:3 E6:1/2' G#6' | r:4 | r:1 E7:1/4 D#7 C#7 B6 G#6:1. r | r:4 | E7:1^. r:3 |", 'f')
    # Farvesangen, in the horns
    hn.play(11, "@mp F#4:2 A4:2 | F#4:2 D4:2 | D4:2 F#4:2 | A3:2 C4:2 | B3:2 D4:2 | A3:2 D4:2 | C#4:2 E4:2 | D4:3, r:1 |", 'mp')
    hn.play(27, "@f E4:1 F#4 G#4:2 | B4:2 G#4:2, | E4:1 F#4 G#4:2 | B4:2 D5:2, | C#5:2 B4:1 A4 | G#4:2 E4:2 | A4:1 G#4 F#4 D#4 | E4:4, | r:1 F#4:1/2' F#4' A4:1' A4' | G#4:1^. r:3 |", 'f')
    tb.play(27, "@mf r:1 G#3+B3:1^. r G#3+B3. | r G#3+B3^. r G#3+B3. | r G#3+B3. r G#3+B3. | r G#3+D4^. r G#3+D4. | r A3+C#4. r A3+C#4. | r G#3+B3. r G#3+B3. | r A3+D#4. r A3+D#4. | "
                "r G#3+B3. G#3+B3:2^ | r:1 F#3+B3:1/2' F#3+B3' A3+D#4:1' A3+D#4' | G#3+B3+E4:1^. r:3 |", 'mf')

    # ---- the feet ------------------------------------------------------------------------------------------------
    line = ("@mf D3:1. r A2. r | D3. r A2. C#3. | "
            "D3. r A2. r | D3. r A2. r | D3. r F#2. r | D3. r E3. F#3. | G2. r D3. r | D3. r A2. r | E3. r B2. r | A2. B2. C#3. r | "
            "D3. r A2. r | F#2. r A2. r | D3. r A2. r | D3. C3. B2. A2. | G2. r B2. r | D3. r A2. r | A2. r C#3. r | D3. r A2. r | "
            "D3. r A2. r | D3. r r:2 | D3:1. r C3. r | B2. r G2. r | E3. r B2. r | A2. r E3. r | A2. r C#3. r | D3. r B2. D#3. | "
            "@f E3. r B2. r | G#2. r B2. r | E3. r G#2. r | E3. D3. C#3. B2. | A2. r C#3. r | E3. r B2. r | B2. r D#3. r | E3. r B2. r | E3. B2:1/2' B2' C#3:1' D#3' | E3:1^. r:3 |")
    cb, vc, tu = p.part('basses', art='pizz', gain=3.0), p.part('celli', art='pizz', gain=2.0), p.part('tuba', gain=1.0)
    cb.play(1, line, 'mf')
    vc.play(1, line, 'mf', gain=-1)
    tu.play(11, "@mf " + line.split("A2. B2. C#3. r | ", 1)[1], 'mf')
    lead = A.melody_of(p, 'fiddle', 'bassoons', 'trumpets')
    vo = voice_lead(H, 3, 55, 72, centre=63, spread=8, melody=lead)
    v2, va, h = p.part('violins2', gain=1.5), p.part('violas', gain=1.5), p.part('harp', gain=0.5, ring=0.6)
    A.offbeats(v2, H, vo, (1, 3), 0.5, [(1, 'mp'), (11, 'mf'), (19, 'mp'), (27, 'f')], art='pizz')
    A.offbeats(va, H, vo, (1, 3), 0.5, [(1, 'mp'), (11, 'mf'), (19, 'mp'), (27, 'f')], art='spic')
    A.offbeats(h, H, vo, (1, 3), 0.5, [(1, 'mf'), (11, 'mf'), (19, 'mf'), (27, 'f')])

    # ---- sleigh, hooves, whip ---------------------------------------------------------------------------------------
    q, s, d, c = p.part('sleigh', 'perc', gain=4.0), p.part('snare', 'perc', seat='snare', gain=-3.0), p.part('drum', 'perc', seat='bassdrum', gain=0.0), p.part('cymbals', 'perc', gain=-2.0)
    w = p.part('wood', 'perc', gain=1.0)
    for b in range(1, 36):
        q.pattern(b, 'x-o-x-o-' if b < 11 or 19 <= b < 27 else 'X-x.X-x.', 'sleigh', .5)
        if 11 <= b < 19 or b >= 27:
            q.pattern(b, '--o---o-', 'tamb', .5, gain=-2)
            s.pattern(b, '--o-.-oo--o-o-o-' if b % 4 else '--o-.-oo--xxxxxx', 'snare', .25, gain=-6)
            d.hit(b, 0, 'bassdrum', 'mf')
            d.hit(b, 2, 'bassdrum', 'mp')
        if 19 <= b < 27:
            w.pattern(b, 'x-o-x-o-', 'woodhi' if b % 2 else 'woodlo', .5, gain=-2)
            w.pattern(b, '-.---.--', 'woodlo', .5, gain=-3)
    q.hit(36, 0, 'sleigh', 'fff')
    for b, t in ((20, 0), (22, 0), (26, 3)):
        w.hit(b, t, 'slap', 'f', gain=-2)
    for b, v in ((11, 'mf'), (27, 'ff'), (31, 'f'), (36, 'ff')):
        c.hit(b, 0, 'crash', v)
    c.swell(27, 0, 'swell_short', 'f', gain=-2)
    s.roll(26, 2, 2, 'snare', 'mp', 'f', gain=-5)
    d.hit(36, 0, 'bassdrum', 'ff')
    q.hit(3, 0, 'triangle', 'mf')
    q.hit(19, 0, 'triangle', 'mf')
    q.roll(36, 0, 6, 'triangle', 'f', 'p', gain=-4)
    return p
