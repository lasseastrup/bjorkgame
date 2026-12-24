"""The sneeze has painted the world.

Four bars of rainbow: the call of colour in D, F, A flat and B, every bar a new colour and a minor
third higher, until D major comes round again from above. Then the song, for once as a dance, with
each line led by the friend it belongs to: Muffin's xylophone, Boble's marimba, Mos and his bassoon
with the horns, Sol's fiddle, and everybody. The second half comes back slowly and warm, because
now there is time.
"""
from engine import arrange as A
from engine.score import Piece

D = ('D', 'major')


def score():
    p = Piece('color', bpm=126, beats=3, bars=31, loop=False, room='grand', wet=0.0, tail=2.6, fade=2.2, arc=1.8, comp=(1.7, 0.5), pre=0.05,
              tempo=[(1, 126), (4, 126), (4.9, 116), (5, 127), (19, 129), (20.9, 106), (21, 110), (25, 106), (27, 100), (28.9, 84), (29, 86), (31, 72), (32, 64)],
              key=[(1, D), (2, ('F', 'major')), (3, ('Ab', 'major')), (4, ('B', 'major')), (5, D)], solo=['violins1', 'horn_solo', 'flute'],
              levels=[(1, 1), (4, .5), (5, 0), (17, 0), (20, 1), (21, 3), (22, 4), (25, 3), (26, 5), (28, 4), (32, 5)], ride=0.7,
              tune=[(1, ['trumpets', 'violins1', 'flutes', 'horns'], 0), (5, ['trumpets', 'violins1', 'xylo'], 1), (7, ['flutes', 'violins1', 'marimba'], -1),
                    (9, ['horns', 'bassoons', 'celli_tune'], 0), (13, ['violins1', 'fiddle', 'trumpets', 'flutes'], 0),
                    (17, ['violins1', 'trumpets', 'horns', 'flutes', 'xylo'], 0), (21, ['violins1', 'celli_tune', 'horn_solo'], 1), (29, ['flute', 'glock'], 2)])
    p.chords('D | F | Ab | B | '
             'D | D/F# | G | A7sus4:2 A7:1 | D | Bm7 | Em7 | A7sus4:2 A7:1 | Gmaj7 | A9sus4:2 A7:1 | F#m7 | Bm7 | Em7 | D/A | A7sus4:2 A7:1 | D:2 D7:1 | '
             'Gmaj7 | E7/G# | D/A | Bm7 | Em9 | D/F# | G6:1 A7sus4:2 | Bm7:2 Bb7:1 | Gm6/D | D | D |')

    # ---- the tune ---------------------------------------------------------------------------------
    tp, hn, v1, fl = p.part('trumpets', gain=1.5), p.part('horns', gain=3.0), p.part('violins1', gain=4.0), p.part('flutes', gain=2.0)
    burst = "@ff D5:1/2 E5 F#5 A5:3/2 | F5:1/2 G5 A5 C6:3/2 | Ab5:1/2 Bb5 C6 Eb6:3/2 | @<fff B5:1/2 C#6 D#6 F#6:3/2, | "
    v1.play(1, burst, 'ff')
    fl.play(1, "@ff D6:1/2 E6 F#6 A6:3/2 | F6:1/2 G6 A6 C7:3/2 | Ab6:1/2 Bb6 C7 C7:3/2 | @<fff B5:1/2 C#6 D#6 F#6:3/2, |", 'ff')
    tp.play(1, "@ff D5:1/2' E5' F#5' A5:3/2 | F5:1/2' G5' A5' C6:3/2 | Ab4:1/2' Bb4' C5' Eb5:3/2 | @<fff B4:1/2' C#5' D#5' F#5:3/2, |", 'ff')
    hn.play(1, "@ff r:3/2 D4:1/2' E4' F#4' | A4:3/2 F4:1/2' G4' A4' | C5:3/2 Ab4:1/2' Bb4' C5' | @<fff D#5:3/2 B3:1/2' C#4' D#4', |", 'ff')

    v1.play(5, "@ff D6:1 E6 F#6 | F#6:2 D6:1 | @f B5:1 A5 G5 | E5:2 C#5:1, |", 'ff')
    tp.play(5, "@ff D5:1 E5 F#5 | A5:2 F#5:1 | @f r:1 D5+B4:1/2' D5+B4' D5+B4:1' | r:1 D5+A4:1/2' D5+A4' C#5+A4:1' |", 'ff')
    fl.play(5, "@f A6:1/2 F#6 E6 A6 F#6 D6 | D6 F#6 A6 F#6 D6 A5 | @ff B6:1 A6 G6 | E6:3, |", 'f')
    hn.play(5, "@f A3+F#4:1^ r A3+D4:1/2' A3+D4' | A3+D4:1^ r D4:1/2' F#4' | D4:3 | D4:2 C#4:1, | "
               "@ff F#4:1 G4 A4 | B4 C#5 D5 | B4:2 G4:1 | A4:2 E4:1/2 G4, | "
               "@f B4:3 | A4:2 E4:1 | C#5:2 A4:1 | F#4:1/2 A4 B4 D5 F#4 A4, | "
               "@ff G4:1 A4 B4 | A4 F#4 D4 | E4 F#4:3/2 E4:1/2 | D4:3, |", 'f')
    x, m = p.part('xylo', gain=2.0), p.part('marimba', gain=3.0)
    x.play(5, "@ff D6:1/2 D6:1/4 D6 E6:1/2 E6 F#6:1/2 F#6:1/4 F#6 | A6:1/2 A6 A6:1/2 A6:1/4 A6 F#6:1/2 F#6 |", 'ff')
    m.play(7, "@f B4+G5:1/ A4+F#5/ G4+D5/ | D5+A5:2/ C#5+A5:1/ |", 'f')
    bn, ct = p.part('bassoons', gain=1.0), p.part('celli_tune', 'celli', gain=1.5)
    bn.play(9, "@f F#3:1 G3 A3 | B3 C#4 D4 | B3:2 G3:1 | A3:3, |", 'f')
    ct.play(9, "@f F#3:1 G3 A3 | B3 C#4 D4 | B3:2 G3:1 | A3:3, |", 'f')
    v1.play(9, "@f A5:3 | F#5:2 A5:1 | G5:1/2 F#5 E5 G5 B5 D6 | D6:1 C#6:1/2 B5 A5 G5, |", 'f')
    f = p.part('fiddle', gain=1.0)
    f.play(13, "@ff B4+G5:1 C#5+A5 D5+B5 | E5+C#6:1 D5+B5 B4+G5:1/2 A5 | A5:1/4 B5 C#6 B5 A5:1/2 F#5 E5 C#5 | F#5:1/2 A5 B5 D6 C#6 A5 |", 'ff')
    v1.play(13, "@ff B5:1 C#6 D6 | E6 D6 B5 | A5:2 F#5:1 | B5:2 D6:1, | G5:1 A5 B5 | A5 F#5 D5 | @>f E5 F#5:3/2 E5:1/2 | D5:2 C5:1, |", 'ff')
    fl.play(9, "@mf D6:1/2 F#6 A6 F#6 D6 A5 | F#6 D6 B5 D6 F#6 B6 | G6 E6 B5 E6 G6 B6 | A6 G6 E6 C#6 D6 E6 | "
               "@ff B6:1 A6 F#6 | G6:2 E6:1 | C#6:1/2 E6 A6 C#6 E6 A6 | F#6:2 B6:1, | B6:1 A6 G6 | F#6:1/2 A6 D7 A6 F#6 D6 | @>f E6:1 F#6:3/2 E6:1/2 | D6:2 r:1 |", 'mf')
    tp.play(13, "@f G4+B4:1 A4+C#5 B4+D5 | A4+E5 G4+D5 G4+B4 | A4+C#5:2^' A4+C#5:1/2' A4+C#5' | B4+D5:2^' B4+D5:1/2' B4+D5', | "
                "@ff B4:1 C#5 D5 | D5 A4 F#4 | @>f G4 A4:3/2 G4:1/2 | F#4:2 r:1 |", 'f')
    x.play(17, "@f G5+B5:1/2 G5+B5 A5+D6 A5+D6 B5+G6 B5+G6 | A5+F#6 A5+D6 F#5+A5 F#5+D6 D5+F#5 D5+A5 | E5+G5:1 F#5+A5 E5+C#6 | D5+F#5 r r |", 'f')

    # ---- dance ----------------------------------------------------------------------------------------
    v2, va, vc, cb = p.part('violins2', gain=1.0), p.part('violas', gain=1.5), p.part('celli', gain=1.0), p.part('basses', gain=2.0)
    v2.play(1, "!trem @ff F#5+D5:3 | A5+F5:3 | C5+Ab5:3 | D#5+B5:3, | !leg @f r:1 F#4+D5:1' F#4+D5' | r A4+D5' A4+D5' | r G4+D5' G4+D5' | r G4+D5' G4+C#5' | "
               "r A4+D5' A4+D5' | r F#4+B4' F#4+B4' | r G4+D5' G4+D5' | r G4+D5' G4+C#5' | "
               "@ff B4:1 C#5 D5 | E5 D5 B4 | A4:2 F#4:1 | B4:3, | G4:1 A4 B4 | A4 F#4 D5 | @>f D5:2 C#5:1 | D5:2 C5:1, |", 'ff')
    va.play(1, "!trem @ff A4+D4:3 | C5+F4:3 | Eb4+Ab4:3 | F#4+B4:3, | !leg @f r:1 A3+D4:1' A3+D4' | r D4+F#4' D4+F#4' | r B3+D4' B3+D4' | r D4' C#4' | "
               "r A3+D4' A3+D4' | r B3+F#4' D4+F#4' | r B3+E4' B3+E4' | r A3+D4' A3+C#4' | "
               "@f B3+D4:3 | D4+G4:2 C#4+G4:1 | C#4+E4:3 | D4+F#4:3, | B3+E4:3 | D4+F#4:3 | @>mf D4+E4:2 C#4+E4:1 | D4+F#4:2 C4+F#4:1, |", 'ff')
    bass = ("@ff D2:3^ | F2:3^ | Ab2:3^ | B2:3^ | @f D2:1 r A2 | F#2 r D3 | G2 r D3 | A2 r C#3 | D3 r A2 | B2 r F#2 | E2 r B2 | A2 G2 E2 | "
            "@ff G2:2 D3:1 | A2:2 C#3:1 | F#2:2 C#3:1 | B2:1 A2 F#2 | E2:2 G2:1 | A2:2 F#2:1 | @>f A2:2 C#3:1 | D3:2 C3:1, |")
    vc.play(1, bass, 'ff')
    cb.play(1, bass.replace('D2', 'D3').replace('E2', 'E3').replace('F2', 'F3'), 'ff', tr=-12)
    tu, tb = p.part('tuba', gain=0.0), p.part('trombones', gain=-1.0)
    tu.play(1, "@ff D2:3^ | F2:3^ | Ab2:3^ | B1:3^ | @f D2:1 r r | F#2 r r | G2 r r | A2 r r | D2 r r | B1 r r | E2 r r | A1 r r | "
               "@ff G2:3 | A2:3 | F#2:3 | B1:1' r:2 | E2:2' r:1 | A1:2' r:1 | @>mf A1:2' r:1 | D2:2 r:1 |", 'ff')
    tb.play(1, "@ff A2+D3+F#3:3^ | C3+F3+A3:3^ | Eb3+Ab3+C4:3^ | F#3+B3+D#4:3^, | r:3 | r | r | r | r | r | r | r | "
               "@f G3+B3+D4:3 | A3+D4+G4:2 A3+C#4+G4:1 | A3+C#4+E4:3 | F#3+B3+D4:3, | E3+G3+B3:3 | F#3+A3+D4:3 | @>mf G3+A3+D4:2 G3+A3+C#4:1 | F#3+A3+D4:2 r:1 |", 'ff')
    cl, pc, ob = p.part('clarinets', gain=1.0), p.part('piccolo', gain=-1.0), p.part('oboe', gain=0.0)
    for b, a, z, sc in ((1, 62, 86, D), (2, 65, 89, ('F', 'major')), (3, 63, 87, ('Ab', 'major')), (4, 66, 88, ('B', 'major'))):
        A.run(cl, b, 1.5, 1.5, a, z, sc, 'f', 'ff')
        A.run(pc, b, 1.5, 1.5, a + 19, z + 14, sc, 'f', 'ff')
    cl.play(5, "@mf D5:1/2 F#5 A5 F#5 D5 A4 | F#5 D5 A4 D5 F#5 A5 | G5 D5 B4 D5 G5 B5 | A5 G5 E5 C#5 A4 G4, | r:3 | r | r | r | "
               "@f D5:1/2 F#5 B5 F#5 D5 B4 | G4 A4 D5 E5 C#5 A4 | A4 C#5 E5 A5 E5 C#5 | D5 F#5 A5 B5 A5 F#5 | G5 E5 B4 E5 G5 B5 | A5 F#5 D5 A4 D5 F#5 | D5:2 C#5:1 | D5:2 r:1 |", 'mf')
    ob.play(5, "@f D5:1 E5 F#5 | A5:2 F#5:1 | D5:1 F#5 D5 | D5:2 C#5:1, | r:3 | r:1 F#5:1/2 A5 B5 A5 | G5:3 | D5:2 C#5:1, |", 'f')
    pc.play(17, "@ff G6:1 A6 B6 | A6:1/4 B6 C#7 D7 A6:1/2 F#6 D6 F#6 | r:3 | r:3 |", 'ff')

    # ---- 21-28: and now slowly ------------------------------------------------------------------------------
    v1.play(21, "@mf B4:1 C#5 D5 | @<f E5:3/2 D5:1/2 B4:1 | A4:2 F#4:1 | @>mf B4:3, | "
                "G5:1 A5 B5 | @<f A5:3/2 F#5:1/2 D5:1 | @>mp E5:1 F#5:3/2 E5:1/2 | D5:3, |", 'mf')
    ct.play(21, "@mf B3:1 C#4 D4 | @<f E4:3/2 D4:1/2 B3:1 | A3:2 F#3:1 | @>mf B3:3, |", 'mf')
    hs = p.part('horn_solo', 'horn', gain=1.0, wet=2)
    hs.play(22, "r:2 @p G#3:1/2 B3 | D4:2 A3:1 | F#4:2 A4:1, | @mp G4:3 | F#4:2 A3:1 | B3:1 D4:2 | D4:3, | @p Bb3:3 | @>pp A3:3~ | A3:3 |", 'p')
    v2.play(21, "!leg @mp G4:2 F#4:1 | G#4:3 | F#4:2 D4:1 | D4+F#4:2 A4:1, | B4+D5:3 | A4+D5:3 | @>p B4:1 A4+D5:1 A4+C#5 | A4:2 Ab4:1, | @p G4+Bb4:3 | @>pp F#4+A4:3~ | F#4+A4:3 |", 'mp')
    va.play(21, "!leg @mp B3:2 D4:1 | D4+E4:3 | A3+D4:3 | A3+D4:3, | G4:3 | D4+F#4:3 | @>p D4+G4:3 | F#4:2 F4:1, | @p D4+E4:3 | @>pp D4:3~ | D4:3 |", 'mp')
    vc.play(21, "@mp G2+D3:3 | G#2+B2:3 | A2+F#3:3 | B2+F#3:3, | E3+B3:3 | F#3+A3:3 | @>p G3:1 A3:2 | B3:2 Bb3:1, | @p D3+G3:3 | @>pp D3+A3:3~ | D3+A3:3 |", 'mp')
    cb.play(21, "@mp G1:3 | G#1:3 | A1:3 | B1:3, | E2:3 | F#2:3 | @>p G2:1 A2:2 | B1:2 Bb1:1, | @p D2:3 | @>pp D2:3~ | D2:3 |", 'mp')
    cl.play(23, "r:1 @p A4:1/2 D5 F#5 A5 | F#5:3, | r:1 G4:1/2 B4 E5 G5 | F#5:2 D5:1 | D5:2 C#5:1 | r:3 | @p E5:3 | @>pp D5:3~ | D5:3 |", 'p')

    # ---- light ---------------------------------------------------------------------------------------------
    h, g, be = p.part('harp', gain=4.0, ring='chord'), p.part('glock', gain=2.0, ring=2.6, arc=0), p.part('bells', gain=1.0, ring=5, arc=0, metric=0)
    for b, lo, hi, sc in ((1, 50, 98, D), (2, 53, 101, ('F', 'major')), (3, 51, 99, ('Ab', 'major')), (4, 47, 101, ('B', 'major')), (8, 57, 93, D), (12, 57, 98, D), (16, 59, 98, D)):
        A.gliss(h, b, .5 if b < 5 else 1, 2.4 if b < 5 else 2, lo, hi, sc, 'f', 'ff')
    A.arp(h, p.slice(5, 3), 38, [0, 2, 3, 4, 3, 2], v='mf')
    A.arp(h, p.slice(17, 3), 38, [0, 2, 3, 4, 5, 4], v='mf')
    A.arp(h, p.slice(21, 8), 38, [0, 2, 3, 4, 5, 6], v=[(21, 'mp'), (23, 'mf'), (27, 'mp'), (29, 'p')])
    h.play(29, "@p D2:1/2 G3 Bb3 E4 G4 Bb4 | D2 A3 D4 F#4 A4 D5 | F#5 A5 D6:2 |", 'p')
    g.play(1, "@ff D7:1/2 E7 F#7 A7:3/2 | F7:1/2 G7 A7 C7:3/2 | Ab6:1/2 Bb6 C7 Eb7:3/2 | B6:1/2 C#7 D#7 F#7:3/2 | "
              "@f D7:1 E7 F#7 | A7:2 F#7:1 | B7 A7 G7 | E7:3 | r:3 | r | r | r | B6:1 C#7 D7 | E7 D7 B6 | A6:2 F#6:1 | B6:3 | "
              "@ff G6:1 A6 B6 | A6 F#6 D6 | E6 F#6 E6 | D6:3 | r:3 | r | @p r:1 A6:1/2 D7 F#7:1 | r:3 | r:3/2 G6:1/2 B6 D7 | r:3 | r | r | "
              "@mp r:3 | D6:1/2 E6 F#6:2 | A6:3 |", 'ff')
    be.play(1, "@ff D5:3 | F4:3 | Ab4:3 | B4:3 | D5:3 | A4:3 | r:3 | r | D5:3 | r | r | r | G4:3 | A4:3 | r | r | @f G4:1 A4 B4 | A4 F#4 D4 | r:3 | D5:3 |", 'ff')
    ff = p.part('flute', gain=3.0, wet=2, soft=.06)
    ff.play(25, "r:3 | r:3 | r:3 | r:1 @p F#5:1/2 B5 D6:1 | D6:3, | @mp D5:1/2 E5 F#5:2~ | @>pp F#5:1 A5:2 |", 'p')

    # ---- drums ----------------------------------------------------------------------------------------------
    t = p.part('timpani', gain=1.0)
    t.play(1, "@fff D3:1 D3:1/2 D3 D3 D3 | F3:1 F3:1/2 F3 F3 F3 | G#2:1 G#2:1/2 G#2 G#2 G#2 | B2:1/2 B2 @<fff B2:2/ | @f D3:1 r A2 | F#3 r D3 | G2 r D3 | A2 r A2:1/2 A2 | D3:1 r A2 | "
              "B2 r F#2 | E3 r B2 | A2 r A2:1/2 A2 | @ff G2:1 r D3 | A2 r C#3 | F#3 r C#3 | B2 r A2:1/2 A2 | E3:1 r B2 | A2 r F#2 | @f A2:3/ | D3:1 r r |", 'fff')
    q = p.part('snare', 'perc', seat='snare', gain=-2.0)
    for b in range(1, 5):
        q.pattern(b, 'X-xxx-xxxxxx', 'snare', .25, gain=-6)
    for b in range(5, 19):
        q.pattern(b, 'o--.x-.-x-.o' if b % 4 else 'o--.x-xoxxxx', 'snare', .25, gain=-6)
    q.roll(4, 1, 2, 'snare', 'mp', 'ff', gain=-4)
    q.roll(19, 0, 3, 'snare', 'mf', 'p', gain=-6)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=1.0)
    for b in range(1, 21):
        bd.hit(b, 0, 'bassdrum', 'ff' if b < 6 or b == 13 else 'mf')
    bd.hit(1, 0, 'bigdrum', 'fff')
    c = p.part('cymbals', 'perc', gain=2.0)
    for b, v in ((1, 'fff'), (2, 'ff'), (3, 'ff'), (4, 'ff'), (5, 'fff'), (9, 'f'), (13, 'ff'), (17, 'ff')):
        c.hit(b, 0, 'crash', v)
    c.hit(1, 0, 'clash', 'fff')
    c.hit(5, 0, 'clash', 'ff')
    c.swell(5, 0, 'swell_short', 'ff', gain=-1)
    c.swell(17, 0, 'swell_short', 'f', gain=-1)
    c.swell(25, 0, 'swell_soft', 'mp', gain=-3)
    mt = p.part('metal', 'perc', gain=1.0)
    mt.hit(1, 0, 'tamtam', 'f')
    for b in range(5, 20):
        mt.pattern(b, 'x-xoxo', 'tamb', .5, gain=-3)
        mt.hit(b, 1, 'triangle' if b % 2 else 'trimute', 'mf')
    mt.roll(1, 0, 12, 'triangle', 'f', 'f', gain=-2)
    mt.hit(1, 0, 'belltree', 'f')
    mt.hit(4, 0, 'chimesfast', 'f')
    mt.hit(21, 0, 'chimes', 'p')
    mt.hit(29, 0, 'triangle', 'p')
    mt.hit(30, 0, 'chimes', 'p')
    return p
