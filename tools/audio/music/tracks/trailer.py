"""The trailer: one story, six pieces of music, every bar line on a cut.

The film runs at 30 pictures a second, and every tempo is a whole number of pictures per beat:

trailer_a   The drawing          100 bpm, 3/4, 18 pictures a beat   music box, a grey gentleman, vacuum cleaners, silence
trailer_b   The colours          180 bpm, 3/4, 10 pictures a beat   the explosion of color.py and one verse of Farvesangen;
                                                                    the last six notes belong to Prut and are not written here
trailer_c   One cross man        120 bpm, 4/4, 15 pictures a beat   a comedy in the shop, a chase, a grey king
trailer_d   Nine monsters        120 bpm, 4/4                       the street band of dans.py; Tik stops it, Gab sends it to bed
trailer_e   The dragon           120 bpm, 4/4                       a dark wood, then the song with the whole sky under it
trailer_f   The hill             120 bpm, 4/4                       after the title: something is snoring

Render: MUSIC_OUT=... python render.py trailer
"""
from engine import arrange as A
from engine.score import Piece

from .flight import pump, swirl, wings
from .threat import suck
from .tune import broad

D, Dm, HD, F = ('D', 'major'), ('D', 'minor'), ('D', 'harm'), ('F', 'major')


def drawing():
    p = Piece('trailer_a', bpm=100, beats=3, bars=15, loop=False, room='hall', wet=1.0, tail=1.0, fade=0.8, arc=1.2, comp=(1.6, 0.5), pre=0.05,
              key=[(1, D), (4, HD), (9, Dm), (12, D)], solo=['flute', 'bassoon', 'glock'],
              levels=[(1, 0), (3.9, 0), (4, 0), (6.9, 0), (7, 0), (8.95, 3), (9, 0), (15, 0)],
              tune=[(1, ['glock', 'flute', 'harp_sing'], 1), (4, ['bassoon'], 1), (7, ['tuba', 'trombones'], 0), (9, ['glock', 'harp_sing'], 1)])
    p.chords('Dadd9 | D/F# | Gmaj7 | Dm | Dm:2 A7:1 | Dm | Dm | E7b5:2 A7:1 | D5 | Bbmaj7 | Gm7 | D/F# | Gmaj7:3/2 A7sus4:3/2 | A7sus4 | A7sus4 |')

    # ---- 1-3: over the sea and in over the island --------------------------------------------------
    box, sing, harp = p.part('glock', gain=4.5, wet=-1, ring=2.6), p.part('harp_sing', gain=0, ring=1.4), p.part('harp', gain=3.0, ring='chord')
    box.play(1, '@mf D4:1 E4 F#4 | A4:2 F#4:1 | B4:1 A4 G4 | @p E4:1 r:2 |', 'mf', tr=24)
    sing.play(1, '@mp D4:1 E4 F#4 | A4:2 F#4:1 | B4:1 A4 G4 |', 'mp', tr=12)
    pins = p.part('glock_pins', gain=1.0, ring=1.6, arc=0)
    pins.play(1, "r:1/2 A5 r A5 r A5 | r A5 r D6 r A5 | r B5 r D6 r B5 |", 'pp')
    A.gliss(harp, 1, 0, .9, 50, 81, D, 'p', 'mp')
    harp.play(1, "r:1 @mp F#4:1/2 A4 D5 E5 | F#2:1/2 D3 A3 D4 F#4 A4 | G2:1/2 D3 B3 D4 F#4 B4 |", 'mp')
    fl = p.part('flute', gain=2.0, wet=1)
    fl.play(1, "@mp D5:1 E5 F#5 | @<mf A5:2 F#5:1 | B5:1 A5 G5, |", 'mp')
    v1, v2, va, vc, cb = (p.part('violins1', gain=0.0, soft=.12), p.part('violins2', gain=-1.0, soft=.12), p.part('violas', gain=0.0, soft=.12),
                          p.part('celli', gain=0.5, soft=.12), p.part('basses', gain=0.5, soft=.12))
    v1.play(1, "@p A4:3 | @<mf D5:3 | D5:2 B4:1, |", 'p')
    v2.play(1, "@p F#4:3 | @<mf A4:3 | G4:2 G4:1, |", 'p')
    va.play(1, "@p D4:3 | @<mf F#4:3 | D4:2 D4:1, |", 'p')
    vc.play(1, "@p D3:3 | @<mf F#3:3 | G3:2 B2:1, |", 'p')
    cb.play(1, "@p D2:3 | @<mf F#2:3 | G2:3, |", 'p')
    hn = p.part('horn', gain=0.0, wet=2, soft=.1)
    hn.play(2, "r:1 @p A3:1/2 D4 F#4:1 | D4:2 B3:1, |", 'p')
    air = p.part('air', 'perc', gain=-2, wet=2)
    air.hit(1, 0, 'chimes', 'p')
    air.hit(2, 0, 'triangle', 'p')

    # ---- 4-6: a gentleman with a briefcase; at 6 something yellow lands on his nose ------------------
    bn, cl = p.part('bassoon', gain=2.0), p.part('clarinet', gain=0.0)
    bn.play(4, "@mf A3:1' F3' E3' | D3:1' r A2:1/2. C#3. | D3:1/2. r r:2 |", 'mf')
    cl.play(4, "r:3 | @mp r:1 F4:1/2. E4. D4. C#4. | D4:1/2. r r:2 |", 'mp')
    pz, pb = p.part('celli_pizz', 'celli', art='pizz', gain=2.0), p.part('basses_pizz', 'basses', art='pizz', gain=2.0)
    for x, tr in ((pz, 0), (pb, 0)):
        x.play(4, "@mf D3:1 A2 F2 | D3 A2 C#3 | D3:1/2 r r:2 |", 'mf', tr=tr)
    off = p.part('violas_pizz', 'violas', art='pizz', gain=0.0)
    off.play(4, "@mp r:1 F4+A4 F4+A4 | r F4+A4 E4+G4 | F4+A4:1/2 r r:2 |", 'mp')
    ting = p.part('glock_ting', gain=3.0, ring=2.0, arc=0)
    ting.play(6, "r:1/2 @mf D7:5/2 |", 'mf')

    # ---- 7-8: vacuum cleaners --------------------------------------------------------------------------
    riff = "@f D2:1/2^ D2. F2.^ D2. G#2.^ G2. | @<fff D2.^ F2. G#2.^ B2. C#3.^ E3. |"
    p.part('tuba', gain=2.0).play(7, riff, 'f')
    p.part('trombones', gain=1.0).play(7, riff, 'f', tr=12)
    p.part('celli_spic', 'celli', art='spic', gain=2.0).play(7, riff, 'f', tr=12)
    p.part('basses_spic', 'basses', art='spic', gain=2.0).play(7, riff, 'f')
    for x, t in ((v1, "A5:3 | @<ff Bb5:1 B5 C#6 |"), (v2, "F5:3 | @<ff G5:1 G#5 A5 |"), (va, "D4+A4:3 | @<ff E4+Bb4:1 E4+B4 E4+C#5 |")):
        x.play(7, '!trem @mf ' + t, 'mf', gain=1)
    fls, pc = p.part('flutes', gain=1.0), p.part('piccolo', gain=-1.0)
    suck(fls, 7, 1, 2, 88, 70, 'mf', 'f')
    suck(fls, 8, 0, 3, 93, 69, 'f', 'ff')
    suck(cl, 7, 1.5, 1.5, 80, 62, 'mf', 'f')
    suck(cl, 8, 0, 3, 86, 55, 'f', 'ff')
    suck(pc, 8, .5, 2.5, 101, 78, 'f', 'ff')
    A.gliss(harp, 8, 0, 3, 96, 45, HD, 'f', 'ff')
    t = p.part('timpani', gain=1.0)
    t.play(7, "@f D3:1 D3:1/2 D3 D3 D3 | @<ff G#2:1 A2:2/ |", 'f')
    an = p.part('anvil', 'perc', gain=-1.0, wet=1)
    for b in (7, 8):
        an.hit(b, 0, 'brake', 'mf')
        an.hit(b, 1, 'anvil', 'mf')
        an.hit(b, 2, 'anvil', 'f')
    sn = p.part('snare', 'perc', seat='snare', gain=-2.0)
    sn.roll(8, 0, 3, 'snare', 'mp', 'ff', gain=-3)
    cy = p.part('cymbals', 'perc', gain=0.0)
    cy.hit(7, 0, 'crash', 'f', choke=1.4)
    cy.swell(9, 0, 'swell_short', 'ff', choke=.25)
    gong = p.part('gong', 'perc', seat='tamtam', gain=0.0, wet=3)
    gong.hit(9, 0, 'tamtam', 'mp')
    gong.hit(9, 0, 'bassdrum', 'f')

    # ---- 9-11: a drawing nobody has coloured in: the call of colour in minor, and it does not finish ------
    box.play(9, "r:1 @p D4:1 E4 | F4:3 | r:1 @pp D4:1 E4 |", 'p', tr=24)
    sing.play(9, "r:1 @pp D4:1 E4 | F4:3 | r:1 D4:1 E4 |", 'pp', tr=12)
    silk = p.part('violins1_silk', 'violins1', gain=-2.0, soft=.4, wet=3)
    silk.play(9, "@ppp A5+D6:3~ | A5+D6:3 | @<p G5+D6:3 |", 'ppp')
    harp.play(9, "@p D2+A2:3 | Bb2+F3:3 | G2:1 D3 Bb3 |", 'p')
    va.play(11, "!leg @pp Bb3+D4:3 |", 'pp')
    vc.play(10, "!leg @pp Bb2+F3:3 | @<p G2+D3:3 |", 'pp')

    # ---- 12-14: the brush: the third turns to major ------------------------------------------------------
    box.play(12, "@mf F#4:1 A4:2 | B4:1/2 C#5 D5:2 | @p E5:3 |", 'mf', tr=24)
    sing.play(12, "@mp F#4:1 A4:2 | B4:1/2 C#5 D5:2 |", 'mp', tr=12)
    harp.play(12, "@mp F#2:1/2 D3 A3 D4 F#4 A4 |", 'mp')
    A.gliss(harp, 13, 0, 1.5, 55, 93, D, 'mp', 'f')
    harp.play(14, "@p A2+E3+A3+D4:3 |", 'p')
    v1.play(12, "!leg @p D5:3 | @<mf D5:3/2 E5:3/2~ | @>ppp E5:3 |", 'p')
    v2.play(12, "!leg @p A4:3 | @<mf B4:3/2 A4:3/2~ | @>ppp A4:3 |", 'p')
    va.play(12, "!leg @p F#4:3 | @<mf G4:3/2 D4:3/2~ | @>ppp D4:3 |", 'p')
    vc.play(12, "!leg @p F#2+A3:3 | @<mf G2+D3:3/2 A2+E3:3/2~ | @>ppp A2+E3:3 |", 'p')
    cb.play(12, "@p F#2:3 | @<mf G2:3/2 A2:3/2~ | @>ppp A2:3 |", 'p')
    hn.play(12, "@p D4:3 | @<mp D4:3/2 E4:3/2, | r:3 |", 'p')
    air.hit(13, 1.3, 'belltree', 'mf')
    air.hit(12, 0, 'triangle', 'p')
    return p


def colours():
    p = Piece('trailer_b', bpm=180, beats=3, bars=21, loop=False, room='grand', wet=-0.5, tail=1.4, fade=1.0, arc=1.4, comp=(1.7, 0.5), pre=1.05, ride=0.7,
              key=[(1, D), (2, F), (3, ('Ab', 'major')), (4, ('B', 'major')), (5, D)], solo=['violins1', 'clarinet', 'horn_solo'],
              levels=[(1, 1.5), (4.9, 1), (5, 0), (14.9, 0), (15, 0), (18, 0)],
              tune=[(1, ['trumpets', 'violins1', 'flutes', 'horns'], 0), (5, ['trumpets', 'violins1', 'xylo'], 1), (7, ['flutes', 'violins1', 'marimba'], 0),
                    (9, ['horns', 'bassoons', 'celli_tune'], 1), (12, ['violins1', 'fiddle', 'trumpets'], 1), (15, ['clarinet', 'horn_solo'], 3), (18, [])])
    p.chords('D | F | Ab | B | D | D/F# | G | A7 | D | Bm7 | Em7 | A7 | G | E7/G# | D/F# | Bm7 | Gmaj7:2 A7:1 | D/A | A7 | D | D |')

    tp, hn, v1, fl = p.part('trumpets', gain=1.5), p.part('horns', gain=3.0), p.part('violins1', gain=4.0), p.part('flutes', gain=2.0)
    v1.play(1, "@ff D5:1/2 E5 F#5 A5:3/2 | F5:1/2 G5 A5 C6:3/2 | Ab5:1/2 Bb5 C6 Eb6:3/2 | @<fff B5:1/2 C#6 D#6 F#6:3/2, | "
               "@ff D6:1 E6 F#6 | F#6:2 D6:1 | @f B5:1 A5 G5 | E5:2 C#5:1, | "
               "@mf r:1 A5:1/2. A5. F#5. D5. | r:1 F#5:1/2. F#5. D5. B4. | r:1 G5:1/2. G5. B5. D6. | "
               "@ff A5:1/2 B5 C#6 B5 A5 G5 | B5:1 C#6 D6 | E6 D6 B5, | r:3 | r:3 | @<f G5:1 A5 B5, |", 'ff')
    fl.play(1, "@ff D6:1/2 E6 F#6 A6:3/2 | F6:1/2 G6 A6 C7:3/2 | Ab6:1/2 Bb6 C7 C7:3/2 | @<fff B5:1/2 C#6 D#6 F#6:3/2, | "
               "@f A6:1/2 F#6 E6 A6 F#6 D6 | D6 F#6 A6 F#6 D6 A5 | @ff B6:1 A6 G6 | E6:3, | "
               "r:3 | r:1/2 @mf F#6:1/4. F#6. F#6:1/2. r r:1 | r:3 | @ff C#6:1/2 E6 A6 G6 E6 C#6 | D6 B6 E6 B6 F#6 B6 | G#6:1/2 B6 F#6 B6 D6 E6, |", 'ff')
    tp.play(1, "@ff D5:1/2' E5' F#5' A5:3/2 | F5:1/2' G5' A5' C6:3/2 | Ab4:1/2' Bb4' C5' Eb5:3/2 | @<fff B4:1/2' C#5' D#5' F#5:3/2, | "
               "@ff D5:1 E5 F#5 | A5:2 F#5:1, | r:3 | r:1 @f D5+A4:1' C#5+A4' | r:3 | r | r | "
               "@f A4+C#5:1/2. r A4+C#5. r A4+C#5. r | G4+B4:1 A4+C#5 B4+D5 | B4+E5 G#4+D5 E4+B4, |", 'ff')
    hn.play(1, "@ff r:3/2 D4:1/2' E4' F#4' | A4:3/2 F4:1/2' G4' A4' | C5:3/2 Ab4:1/2' Bb4' C5' | @<fff D#5:3/2 B3:1/2' C#4' D#4', | "
               "@f A3+F#4:1^ r A3+D4:1/2' A3+D4' | A3+D4:1^ r D4:1/2' F#4' | D4:3 | D4:2 C#4:1, | "
               "@ff F#4:1 G4 A4 | B4 C#5 D5 | B4:2 G4:1, | @f E4:3 | D4:3 | E4:2 D4:1, |", 'ff')
    x, m = p.part('xylo', gain=3.0), p.part('marimba', gain=4.0)
    x.play(5, "@ff D6:1/2 D6 E6 E6 F#6 F#6 | A6 A6 A6 A6 F#6 F#6 |", 'ff')
    m.play(7, "@ff B4+G5:1/ A4+F#5/ G4+D5/ | C#5+A5:3/ |", 'ff')
    bn, ct = p.part('bassoons', gain=1.5), p.part('celli_tune', 'celli', gain=1.5)
    bn.play(9, "@ff F#3:1 G3 A3 | B3 C#4 D4 | B3:2 G3:1, |", 'ff')
    ct.play(9, "@f F#3:1 G3 A3 | B3 C#4 D4 | B3:2 G3:1, |", 'f')
    f = p.part('fiddle', gain=1.5)
    f.play(12, "@ff A4+E5:1/2 A5 B5 C#6 E6 C#6 | B4+G5:1 C#5+A5 D5+B5 | E5+C#6:1 D5+B5 B4+G#5, |", 'ff')

    # The shy one: everybody lowers their voice
    cl, hs, h = p.part('clarinet', gain=3.0, wet=1), p.part('horn_solo', 'horn', gain=1.0, wet=2), p.part('harp', gain=4.0, ring='chord')
    cl.play(15, "@p A4:2 F#4:1 | B4:3, | @<mf G4:1 A4 B4, |", 'p')
    hs.play(15, "@p F#3:3 | D4:3 | @<mp D4:2 C#4:1, |", 'p')
    A.arp(h, p.slice(15, 3), 42, [0, 2, 3, 4, 3, 2], v=[(15, 'p'), (17, 'mf')])

    # ---- the dance under it ------------------------------------------------------------------------------
    v2, va, vc, cb = p.part('violins2', gain=1.0), p.part('violas', gain=1.5), p.part('celli', gain=1.0), p.part('basses', gain=2.0)
    v2.play(1, "!trem @ff F#5+D5:3 | A5+F5:3 | C5+Ab5:3 | D#5+B5:3, | !leg @f r:1 F#4+D5:1' F#4+D5' | r A4+D5' A4+D5' | r G4+D5' G4+D5' | r G4+C#5' G4+C#5' | "
               "r A4+D5' A4+D5' | r F#4+D5' F#4+D5' | r G4+B4' G4+B4' | r E4+C#5' E4+C#5' | r G4+D5' G4+D5' | r B4+D5' B4+D5', | "
               "!pizz @p r:1 F#4+D5 F#4+D5 | r F#4+D5 F#4+D5 | r @<mf G4+D5 G4+C#5 | r F#4+D5 F#4+D5 | r G4+C#5 G4+C#5 |", 'ff')
    va.play(1, "!trem @ff A4+D4:3 | C5+F4:3 | Eb4+Ab4:3 | F#4+B4:3, | !leg @f r:1 A3+D4:1' A3+D4' | r D4+F#4' D4+F#4' | r B3+D4' B3+D4' | r A3+E4' A3+E4' | "
               "r A3+D4' A3+D4' | r B3+F#4' B3+F#4' | r B3+E4' B3+E4' | r A3+G4' A3+G4' | r B3+D4' B3+D4' | r B3+E4' B3+E4', | "
               "!pizz @p r:1 A3+D4 A3+D4 | r B3+D4 B3+D4 | r @<mf B3+D4 A3+E4 | r A3+D4 A3+D4 | r A3+E4 A3+E4 |", 'ff')
    bass = ("@ff D2:3^ | F2:3^ | Ab2:3^ | B2:3^, | @f D2:1. r A2. | F#2. r D3. | G2. r D3. | A2. r C#3. | D3. r A2. | B2. r F#2. | E2. r B2. | A2. G2. E2. | "
            "G2. r D3. | G#2. r B2. | ")
    vc.play(1, bass, 'ff')
    cb.play(1, bass.replace('D2', 'D3').replace('E2', 'E3').replace('F2', 'F3'), 'ff', tr=-12)
    low = "@p F#2:1 r r | B2 r r | G2 r @<mf A2 | A2 r D3 | A2 r C#3 |"
    vc.play(15, '!pizz ' + low, 'p')
    cb.play(15, '!pizz ' + low, 'p')
    tu, tb = p.part('tuba', gain=0.5), p.part('trombones', gain=-1.0)
    tu.play(1, "@ff D2:3^ | F2:3^ | Ab2:3^ | B1:3^ | @f D2:1. r r | F#2. r r | G2. r r | A2. r r | D2. r r | B1. r r | E2. r r | A1. r r | G2. r r | G#2. r r | "
               "r:3 | r | r:2 @mf A1:1. | A2:1. r D2. | A1. r C#2. |", 'ff')
    tb.play(1, "@ff A2+D3+F#3:3^ | C3+F3+A3:3^ | Eb3+Ab3+C4:3^ | F#3+B3+D#4:3^, | r:3 | r | r | r | r | r | r | @f G3+C#4:1/2. r G3+C#4. r G3+C#4. r | "
               "G3+B3+D4:3 | G#3+B3+E4:3, |", 'ff')
    c2, pc = p.part('clarinets', gain=1.0), p.part('piccolo', gain=-1.0)
    for b, a, z, sc in ((1, 62, 86, D), (2, 65, 89, F), (3, 63, 87, ('Ab', 'major')), (4, 66, 88, ('B', 'major'))):
        A.run(c2, b, 1.5, 1.5, a, z, sc, 'f', 'ff')
        A.run(pc, b, 1.5, 1.5, a + 19, z + 14, sc, 'f', 'ff')
    c2.play(5, "@mf D5:1/2 F#5 A5 F#5 D5 A4 | F#5 D5 A4 D5 F#5 A5 | G5 D5 B4 D5 G5 B5 | A5 G5 E5 C#5 A4 G4, | "
               "r:1/2 @f A4:1/4. A4. A4:1/2. r r:1 | r:3 | r:1/2 B4:1/4. B4. B4:1/2. r r:1 |", 'mf')
    pc.play(12, "@f A6:1/2 C#7 E7 C#7 A6 G6 | r:3 | r:1 F#6:1/4 G#6 A6 B6 C#7 D7 E7 F#7 |", 'f')

    # ---- light and drums -------------------------------------------------------------------------------------
    g, be = p.part('glock', gain=2.0, ring=2.6, arc=0), p.part('bells', gain=1.0, ring=5, arc=0, metric=0)
    A.gliss(h, 1, -2.5, 2.4, 45, 98, ('D', 'mixo'), 'mp', 'ff')
    for b, lo, hi, sc in ((1, 50, 98, D), (2, 53, 101, F), (3, 51, 99, ('Ab', 'major')), (4, 47, 101, ('B', 'major')), (8, 57, 93, D), (14, 56, 98, D)):
        A.gliss(h, b, .5, 2.4, lo, hi, sc, 'f', 'ff')
    A.arp(h, p.slice(5, 3), 38, [0, 2, 3, 4, 3, 2], v='mf')
    g.play(1, "@ff D7:1/2 E7 F#7 A7:3/2 | F7:1/2 G7 A7 C7:3/2 | Ab6:1/2 Bb6 C7 Eb7:3/2 | B6:1/2 C#7 D#7 F#7:3/2 | "
              "@f D7:1 E7 F#7 | A7:2 F#7:1 | B7 A7 G7 | E7:3 | r:3 | r | r | r | B6:1 C#7 D7 | E7 D7 B6 | @p A6:2 F#6:1 | B6:3 |", 'ff')
    be.play(1, "@ff D5:3 | F4:3 | Ab4:3 | B4:3 | D5:3 |", 'ff')
    t = p.part('timpani', gain=1.0)
    t.play(1, "@fff D3:1 D3:1/2 D3 D3 D3 | F3:1 F3:1/2 F3 F3 F3 | G#2:1 G#2:1/2 G#2 G#2 G#2 | B2:1/2 B2 @<fff B2:2/ | @f D3:1 r A2 | F#3 r D3 | G2 r D3 | A2 r A2:1/2 A2 | "
              "D3:1 r A2 | B2 r F#2 | E3 r B2 | A2:1/2 A2 A2 A2 A2 A2 | G2:1 r D3 | E3 r E3:1/2 E3 | r:3 | r:3 | r:3 | @mf A2:1 r r | A2 r r |", 'fff')
    q = p.part('snare', 'perc', seat='snare', gain=-2.0)
    for b in range(1, 5):
        q.pattern(b, 'X-xxxx', 'snare', .5, gain=-5)
    for b in range(5, 15):
        q.pattern(b, 'o-x.x.' if b % 4 else 'o-xoxX', 'snare', .5, gain=-5)
    q.roll(4, 1, 2, 'snare', 'mp', 'ff', gain=-4)
    q.roll(17, 0, 3, 'snare', 'pp', 'mf', gain=-6)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=1.0)
    for b in range(1, 15):
        bd.hit(b, 0, 'bassdrum', 'ff' if b < 6 or b == 13 else 'mf')
    bd.hit(1, 0, 'bigdrum', 'fff')
    c = p.part('cymbals', 'perc', gain=2.0)
    for b, v in ((1, 'fff'), (2, 'ff'), (3, 'ff'), (4, 'ff'), (5, 'fff'), (9, 'f'), (12, 'f')):
        c.hit(b, 0, 'crash', v, choke=1.0 if b == 12 else None)
    c.hit(1, 0, 'clash', 'fff')
    c.hit(5, 0, 'clash', 'ff')
    c.swell(1, 0, 'swell_short', 'ff')
    c.swell(5, 0, 'swell_short', 'ff', gain=-1)
    mt = p.part('metal', 'perc', gain=1.0)
    mt.hit(1, 0, 'tamtam', 'f')
    for b in range(5, 15):
        mt.pattern(b, 'x-xoxo', 'tamb', .5, gain=-3)
        mt.hit(b, 1, 'triangle' if b % 2 else 'trimute', 'mf')
    mt.roll(1, 0, 12, 'triangle', 'f', 'f', gain=-2)
    mt.hit(1, 0, 'belltree', 'f')
    mt.hit(4, 0, 'chimesfast', 'f')
    mt.hit(15, 0, 'triangle', 'p')
    mt.hit(21, 0, 'triangle', 'mf', gain=3)          # the full stop after the very last note, which is not ours
    return p


def shop():
    p = Piece('trailer_c', bpm=120, beats=4, bars=13, loop=False, room='chamber', wet=1.0, tail=1.0, fade=0.8, arc=0.6, comp=(1.7, 0), pre=0.05,
              key=[(1, HD), (4, D), (6, HD), (13.2, D)], solo=['trumpet', 'bassoon', 'clarinet'], levels=[(1, 0), (9.7, 0), (9.75, 1), (13, 1)],
              tune=[(1, ['trumpet'], 1), (4, ['clarinet'], 1), (7, ['clarinet', 'bassoon'], 1), (10, ['trumpet', 'violins1'], 0), (11, ['horns', 'trombones'], 0), (12, [])])
    p.chords('Dm:2 A7:1 Dm:1 | Dm | A7 | D | G:2 A7:2 | Dm | Dm:2 A7/C#:2 | Dm | Dm:3 E7b5:1 | Dm:2 A7:2 | Dm:2 A7:2 | Dm | D |')

    # ---- 1: the door; he has four notes, and they are filed correctly ------------------------------------
    tp, bn = p.part('trumpet', art='mute', gain=3.0), p.part('bassoon', gain=2.5)
    tp.play(1, "@mf A4:1' F4' E4' D4' | D4:1/2. r r:3 |", 'mf')
    bn.play(1, "@mf D3:1. F3. A2. D3. | D3:1/2. r r:2 @mf A2:1/2' C#3' | E3:1' r:1 G3:1' r:1 |", 'mf')
    vc, cb = p.part('celli', art='pizz', gain=1.5), p.part('basses', art='pizz', gain=2.0)
    vc.play(1, "@mf D3:1 F2 A2 D2 | D3:1/2 r r:3 |", 'mf')
    cb.play(1, "@mf D3:1 F2 A2 D2 | D3:1/2 r r:3 |", 'mf')
    s = p.part('snare', 'perc', seat='snare', gain=0.0)
    s.pattern(1, 'x---o-ooo---oxxx', 'march', .25, gain=-3)
    s.hit(2, 0, 'march', 'mf', gain=-2)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=0.0)
    for k in (0, 2):
        bd.hit(1, k, 'bassdrum', 'mf')
    bd.hit(2, 0, 'bassdrum', 'mf')
    tr = p.part('violas', art='trem', gain=0.0, soft=.1)                           # "WHAT did that bird say?"
    tr.play(3, "@pp C#4+G4:2 @<f C#4+Bb4:3/4 r:5/4 |", 'pp')

    # ---- 3b-5: Mormor lies, and she is not good at it -----------------------------------------------------
    cl, pz, vz = p.part('clarinet', gain=2.0), p.part('violins2', art='pizz', gain=1.0), p.part('violas_pizz', 'violas', art='pizz', gain=0.0)
    cl.play(4, "@mp D5:1/2. F#5. A5:1' B5:1/2. A5. F#5:1' | G5:1/2. E5. C#5. G#4. r:2 |", 'mp')
    pz.play(4, "@mp r:1 F#4+D5 r F#4+D5 | r G4+B4 r:2 |", 'mp')
    vz.play(4, "@mp r:1 A3+D4 r A3+D4 | r B3+D4 r:2 |", 'mp')
    for x in (vc, cb):
        x.play(4, "@mp D3:1 r A2 r | G2 r r:2 |", 'mp')
    g = p.part('glock', gain=2.0, ring=1.6, arc=0)
    g.play(5, "r:9/4 @mf D7:7/4 |", 'mf')                                          # an eye opens
    x = p.part('xylo', gain=1.0)
    x.play(6, "r:1/2 @mp A5:1/4 D5 r:3 |", 'mp')                                   # and shuts again
    t = p.part('timpani', gain=1.0)
    t.play(6, "r:3/2 @f D3:1 A2:1 r:1/2 |", 'f')                                   # there is nobody under that rug

    # ---- 7-9: a drone sneaks; it thinks it is very quiet ----------------------------------------------------
    m = p.part('marimba', gain=2.0, arc=0)
    m.play(7, "@mp D4:1/4 r A4 r D4 r A4 r C#4 r A4 r C#4 r A4 r | D4 r A4 r D4 r r:5/2 |", 'mp')
    for q in (vc, cb):
        q.play(7, "@mp D3:1/2 r A2 r C#3 r A2 r | D3 r r:3 |", 'mp')
    cl.play(7, "@mp r:1/2 D4. r F4. A4. r C#5:1' | A4:1/2. r r:3 |", 'mp')
    v1 = p.part('violins1', gain=1.0)
    v1.play(8, "r:3/2 !pizz @mf A5:1/8 G5 F5 E5 D5 C#5 Bb4 A4 r:3/2 |", 'mf')     # two boots become a bush
    bn.play(8, "r:3 @mf D3:1/2' C#3' | D3:1/2. r r:3 |", 'mf')
    wb = p.part('wood', 'perc', gain=0.0)
    wb.pattern(7, 'o-.-o-.-o-', 'woodlo', .5, gain=-3)
    wb.hit(9, 1, 'woodhi', 'p')
    wb.hit(9, 2, 'woodlo', 'p')

    # ---- 9d-10: found! ----------------------------------------------------------------------------------------
    hn, tb, tu = p.part('horns', gain=2.0), p.part('trombones', gain=1.0), p.part('tuba', gain=1.0)
    tb.play(9, "r:3 @ff D3+G#3+D4:1/2^. r:1/2 | @f D3+A3:1/2^. r r D3+A3^. C#3+G3^. r r C#3+G3^. |", 'ff')
    hn.play(9, "r:3 @ff G#3+D4:1/2^. r:1/2 |", 'ff')
    tu.play(9, "r:3 @ff G#1:1/2^. r:1/2 | @f D2:1/2^. r A1. r A1^. r C#2. r |", 'ff')
    tpo = p.part('trumpets', gain=1.0)
    tpo.play(9, "r:3 @ff G#4+D5:1/2^. r:1/2 | @f A4:1/2.^ F4. E4. D4. A4.^ F4. E4. D4. |", 'ff')
    v1.play(10, "!spic @f D5:1/4 E5 F5 G5 A5 G5 F5 E5 D5 E5 F5 G5 A5 Bb5 C#6 E6 |", 'f')
    vsp = p.part('violins2_spic', 'violins2', art='spic', gain=0.0)
    vsp.play(10, "@f D4:1/4 E4 F4 G4 A4 G4 F4 E4 D4 E4 F4 G4 A4 Bb4 C#5 E5 |", 'f')
    s.pattern(10, 'X-xoX-xoX-xoxxXX', 'march', .25, gain=-3)
    s.hit(9, 3, 'march', 'ff')
    t.play(9, "r:3 @ff G#2:1 | @f D3:1/2 D3 r D3 A2 A2 r A2 |", 'ff')
    c = p.part('cymbals', 'perc', gain=0.0)
    c.hit(9, 3, 'crash', 'f', choke=.4)

    # ---- 11: carried across the sea ------------------------------------------------------------------------------
    th = "@ff A3:3/2^ F3:1/2 E3:1 D3:1 | "
    hn.play(11, th, 'ff', tr=12)
    tb.play(11, th, 'ff')
    tpo.play(11, "r:2 @f A4:1/2.^ F4. E4. C#4. |", 'f')
    fl, cs = p.part('flutes', gain=1.0), p.part('clarinets', gain=1.0)
    swirl(fl, 11, 81, HD, 'f', 'ff')
    swirl(cs, 11, 69, HD, 'f', 'ff')
    v1.play(11, "!trem @f A5:2 C#6 |", 'f')
    vsp.play(11, "!trem @f F5:2 E5 |", 'f')
    tu.play(11, "@ff D2:1/2^ D2. F2.^ D2. G#2.^ G2. E2.^ C#2. |", 'ff')
    p.part('celli_spic', 'celli', art='spic', gain=2.0).play(11, "@ff D2:1/2^ D2. F2.^ D2. G#2.^ G2. E2.^ C#2. |", 'ff', tr=12)
    p.part('basses_spic', 'basses', art='spic', gain=2.0).play(11, "@ff D2:1/2^ D2. F2.^ D2. G#2.^ G2. E2.^ C#2. |", 'ff')
    t.play(11, "@ff D3:1 r:1/2 D3 A2:1/2 A2 A2 A2 |", 'ff')
    bd.hit(11, 0, 'bigdrum', 'ff')
    c.hit(11, 0, 'crash', 'ff')
    an = p.part('anvil', 'perc', gain=-1.0, wet=1)
    for k in (1, 3):
        an.hit(11, k, 'anvil', 'mf')

    # ---- 12: a king who has forbidden everything -------------------------------------------------------------------
    tu.play(12, "@ff D2:1^. r:3 |", 'ff')
    tb.play(12, "@ff D3+F3+A3:1^. r:3 |", 'ff')
    hn.play(12, "@ff F3+D4:1^. r:3 |", 'ff')
    t.play(12, "@ff D3:1 r:3 |", 'ff')
    bd.hit(12, 0, 'bigdrum', 'fff')
    an.hit(12, 0, 'brake', 'mf')
    lo = p.part('basses_leg', 'basses', gain=0.0, soft=.2)
    lo.play(12, "r:1 @p D2:2 r:1 |", 'p')
    # ---- 13: boo! ------------------------------------------------------------------------------------------------------
    A.run(fl, 13, 1, 1, 74, 98, D, 'f', 'ff')
    A.run(x, 13, 1, 1, 74, 98, D, 'f', 'ff')
    v1.play(13, "r:2 !pizz @ff A5+F#6:1/2 r:3/2 |", 'ff')
    x.play(13, "r:2 @ff D7:1/2 r:3/2 |", 'ff')
    for q in (vc, cb):
        q.play(13, "r:2 @f D3:1/2 r:3/2 |", 'f')
    g.play(13, "r:2 @f D7:2 |", 'f')
    c.hit(13, 1, 'cymstick', 'mf', choke=.5)
    c.hit(13, 2, 'crash', 'mp', choke=.5)
    return p


def monsters():
    p = Piece('trailer_d', bpm=120, beats=4, bars=13, loop=False, room='chamber', wet=0.5, tail=2.0, fade=1.6, arc=0.6, comp=(1.6, 0), pre=0.05,
              key=[(1, D)], solo=['fiddle'], tune=[(1, []), (2, ['trumpets', 'clarinets', 'fiddle', 'xylo'], 1), (3, ['piccolo'], 0), (4, []), (5, ['trumpets', 'fiddle'], 0), (6, []),
                                                   (7, ['fiddle', 'trumpets', 'xylo', 'clarinets'], 1), (9, ['violins1', 'flutes'], 1), (10, ['trumpets', 'fiddle'], 0), (11, ['glock'], 1)])
    p.chords('D | D | D | G | A | D | D | D | Gmaj7:2 A7:2 | D | D | Gm6/D | D |')
    big, sn, q = p.part('big', 'perc', seat='bassdrum', gain=2.0), p.part('drum', 'perc', seat='snare', gain=1.5), p.part('perc', gain=5.0)
    tp, cl, f, x = p.part('trumpets', gain=3.5), p.part('clarinets', gain=2.0), p.part('fiddle', gain=1.5), p.part('xylo', gain=5.0)
    tu, cb, tb, hn = p.part('tuba', gain=1.5), p.part('basses', art='pizz', gain=2.0), p.part('trombones', gain=-2.0), p.part('horns', gain=-3.0)
    m, pc, g, h = p.part('marimba', gain=4.0), p.part('piccolo', gain=1.0), p.part('glock', gain=4.0, ring=1.6, arc=0), p.part('harp', gain=5.0, ring='chord')
    c = p.part('cymbals', 'perc', gain=1.0)

    # ---- 1: En! To! Tre! KAGE! -------------------------------------------------------------------------------------
    for k, v in ((0, 'f'), (1, 'f'), (2, 'ff'), (3, 'fff')):
        big.hit(1, k, 'bigdrum', v)
        big.hit(1, k, 'bassdrum', v)
        q.hit(1, k, 'slap', 'mf', -2)
    c.hit(1, 3, 'crash', 'ff')
    tb.play(1, "r:3 @ff D3+A3+D4:1/2^. r:1/2 |", 'ff')
    tp.play(1, "r:3 @ff F#4+A4+D5:1/2^. r:1/2 |", 'ff')
    sn.pattern(1, '------------xxXX', 'march', .25, gain=-2)

    def band(b, low, up, v='f', full=True):
        """One bar of the street band: tuba, plucked basses, marimba, brass on one, two and a half and four."""
        a, z = low
        big.pattern(b, 'X--x--x-', 'bassdrum', .5)
        q.pattern(b, '--x---x-', 'slap', .5, gain=-3)
        q.pattern(b, 'x-oox-oo', 'cowbell', .5, gain=-4)
        q.pattern(b, 'oxoxoxox', 'tamb', .5, gain=-5)
        sn.pattern(b, 'x..xo.x.o.xoX.xo', 'march', .25, gain=-5)
        for k in (tu, cb):
            k.play(b, f"@{v} {a}:1'^ r:1/2 {z}:1/2. {a}:1. {z}:1/2. {z}. |", v)
        i, j, k = up
        m.play(b, f'@mf {j}+{k}:1/2^. {i}. {j}. {j}+{k}^. {i}. {j}. {j}+{k}^. {i}. |', 'mf')
        if full:
            tb.play(b, f"@mf {TB[a]}:1/2^. r:1 {TB[a]}:1/2^. r:1 {TB[a]}:1^. |", 'mf')
            hn.play(b, f"@mf {HN[a]}:1/2^. r:1 {HN[a]}:1/2^. r:1 {HN[a]}:1^. |", 'mf')

    TB = {'D2': 'D3+A3', 'G2': 'D3+B3', 'A2': 'E3+A3'}
    HN = {'D2': 'F#4+A4', 'G2': 'D4+G4', 'A2': 'C#4+E4'}
    # ---- 2: ten children, walking ------------------------------------------------------------------------------------
    band(2, ('D2', 'A2'), ('A4', 'D5', 'F#5'))
    one = "@ff D5:3/2' E5' F#5:1/2' A5' |"
    tp.play(2, one, 'ff', tr=-12)
    cl.play(2, one, 'ff')
    f.play(2, one, 'ff')
    x.play(2, one, 'ff', tr=12)
    c.hit(2, 0, 'crash', 'ff')
    c.hit(2, 0, 'clash', 'f')
    # ---- 3: the one nobody can see: the band plays on, but where is the tune? -------------------------------------------
    band(3, ('D2', 'A2'), ('A4', 'D5', 'F#5'), 'mp', False)
    pc.play(3, "r:2 r:1/2 @p F#6:1/2. A6. D7. |", 'p')
    A.gliss(h, 3, .6, .8, 62, 98, D, 'mp', 'f')
    # ---- 4: small, bigger, BIGGEST ----------------------------------------------------------------------------------------
    pc.play(4, "@mp G6:1/4. B6. D7:1/2. r:3 |", 'mp')
    x.play(4, "@mf G5:1/4. B5. D6:1/2. r:3 |", 'mf')
    hn.play(4, "r:3/2 @f G3:1/4' B3' D4:1' r:1 |", 'f', gain=5)
    tp.play(4, "r:3/2 @f B4:1/4' D5' G5:1' r:1 |", 'f')
    tb.play(4, "r:3 @fff G2+D3:1/4^ B2+G3^ D3+B3:1/2^ |", 'fff', gain=3)
    tu.play(4, "r:3 @fff G1:1/4^ B1^ D2:1/2^ |", 'fff', gain=2)
    cb.play(4, "@mf G2:1/2 r r:2 G2:1 |", 'mf')
    big.hit(4, 0, 'bassdrum', 'p')
    big.hit(4, 2, 'bassdrum', 'f')
    big.hit(4, 3.5, 'bigdrum', 'fff', 2)
    big.hit(4, 3.5, 'bassdrum', 'fff')
    q.pattern(4, 'oxoxoxox', 'tamb', .5, gain=-5)
    # ---- 5: the one that everything sticks to -------------------------------------------------------------------------------
    band(5, ('A2', 'E2'), ('A4', 'C#5', 'E5'), 'f', False)
    tp.play(5, "@f E4:1/2. E4. E4:1^. r:2 |", 'f')
    f.play(5, "@f E5:1/2. E5. E5:1^. r:2 |", 'f')
    q.hit(5, 1.2, 'anvil', 'f', -3)
    q.hit(5, 1.5, 'brake', 'f', -4)
    q.hit(5, 3.1, 'cowbell', 'ff')
    # ---- 6: down one hole and up another -----------------------------------------------------------------------------------------
    big.hit(6, 0, 'bassdrum', 'mf')
    A.run(cl, 6, .3, .8, 86, 57, D, 'f', 'f', n=14)
    A.gliss(h, 6, .3, .8, 93, 43, D, 'f', 'mf')
    A.run(cl, 6, 1.4, .8, 57, 86, D, 'f', 'ff', n=14)
    A.gliss(h, 6, 1.4, .9, 45, 96, D, 'mf', 'ff')
    pc.play(6, "r:9/4 @f A6:3/4 r:1 |", 'f')
    big.hit(6, 3.2, 'bassdrum', 'ff')
    c.hit(6, 3.2, 'cymstick', 'mf', choke=.4)
    for k in (tu, cb):
        k.play(6, "@f D2:1/2. r r:2 D2:1/2^. A1:1/2 |" if k is tu else "@f D3:1/2 r r:2 D3:1/2 A2 |", 'f')
    # ---- 7: everybody is the same one ---------------------------------------------------------------------------------------------
    band(7, ('D2', 'A2'), ('A4', 'D5', 'F#5'), 'f', False)
    for k, (y, t) in enumerate(((f, 0), (tp, -12), (x, 12), (cl, 0))):
        rest = f"r:{k} " if k else ''
        tail = f"r:{3 - k} |" if k < 3 else '|'
        y.play(7, f"{rest}@f D5:1/4' E5' F#5' A5' {tail}", 'f', tr=t)
    # ---- 8: Stop! ------------------------------------------------------------------------------------------------------------------------
    clock = p.part('clock', 'perc', gain=2.0)
    for k, w in ((1, 'woodhi'), (2, 'woodlo'), (3, 'woodhi')):
        clock.hit(8, k, w, 'p')
    # ---- 9: a little cloud that cries, and then the sun comes out ------------------------------------------------------------------------
    v1, v2, va, vc, fl = p.part('violins1', gain=3.0), p.part('violins2', gain=1.0), p.part('violas', gain=1.0), p.part('celli', gain=1.0), p.part('flutes', gain=1.0)
    v1.play(9, "@f B5:3/2 A5:1/2 G5:1 E6:1, |", 'f')
    fl.play(9, "@f B5:3/2 A5:1/2 G5:1 E6:1, |", 'f')
    v2.play(9, "@mf D5:2 C#5:2, |", 'mf')
    va.play(9, "@mf F#4:2 G4:2, |", 'mf')
    vc.play(9, "@mf G2+D3:2 A2+E3:2, |", 'mf')
    A.gliss(h, 9, 0, 2.5, 43, 98, D, 'mp', 'ff')
    big.hit(9, 0, 'bassdrum', 'f')
    c.hit(9, 0, 'crash', 'f')
    air = p.part('air', 'perc', gain=1.0, wet=1)
    air.hit(9, 0, 'belltree', 'f')
    q.pattern(9, 'oxoxoxox', 'tamb', .5, gain=-4)
    sn.roll(9, 2, 2, 'snare', 'pp', 'f', gain=-3)
    # ---- 10: the one who makes everything dance -------------------------------------------------------------------------------------------------
    band(10, ('D2', 'A2'), ('A4', 'D5', 'F#5'), 'ff')
    big.pattern(10, 'X--x--xx', 'bigdrum', .5, gain=1)
    q.pattern(10, '.o.x.o.x.o.x.oxx', 'shaker', .25, gain=-1)
    q.pattern(10, 'x--x--xo', 'logdrumhi', .5, gain=-1)
    two = "@ff A5:1/4' A5' F#5:1/2' A5:1/4' A5' F#5:1/2' A5:1/4' B5' A5' F#5' D5:1/2^. D5^. |"
    tp.play(10, two, 'ff', tr=-12)
    f.play(10, two, 'ff')
    cl.play(10, two, 'ff')
    x.play(10, two, 'ff', tr=12)
    c.hit(10, 0, 'crash', 'ff')
    # ---- 11-12: the one under the bed yawns, and the band goes to sleep ---------------------------------------------------------------------------
    for y, a, z in ((cl, 78, 57), (fl, 86, 66), (v1, 81, 62)):
        A.run(y, 11, .6, 1.5, a, z, ('D', 'chrom'), 'mf', 'p', n=14)
    tb.play(11, "r:1/2 @mf D3+A3:3/2 r:2 |", 'mf', gain=2)
    g.play(11, "r:2 @mp A5:1 F#5 | @p E5:3/2 @pp D5:5/2~ | D5:4 |", 'mp', tr=12)
    h.play(11, "r:2 @mp D3:1/2 A3 D4 F#4 | @p D3:1/2 Bb3 D4 E4 @pp G4:2 | D2+A2+D3:4 |", 'mp')
    v2.play(11, "r:2 @p A4:2 | @>pp Bb4:4 | @>ppp A4:4 |", 'p')
    va.play(11, "r:2 @p F#4:2 | @>pp E4+G4:4 | @>ppp F#4:4 |", 'p')
    vc.play(11, "r:2 @p D3+A3:2~ | @>pp D3:4~ | @>ppp D3:4 |", 'p')
    cbl = p.part('basses_leg', 'basses', gain=1.0, soft=.2)
    cbl.play(11, "r:2 @p D2:2~ | @>pp D2:4~ | @>ppp D2:4 |", 'p')
    air.hit(11, 2, 'chimesdown', 'p')
    air.hit(12, 0, 'triangle', 'pp')
    return p


def dragon():
    p = Piece('trailer_e', bpm=120, beats=4, bars=20, loop=False, room='grand', wet=-0.5, tail=2.2, fade=1.8, arc=1.4, comp=(1.7, 0.0), pre=0.05, lead=-0.5,
              levels=[(1, -1), (4, -1), (6, -2), (6.95, 1), (7, 0), (11, .5), (15, 1), (17, 1.5), (18, 3), (20, 2)],
              key=[(1, ('D', 'harm')), (4, D), (17, F), (18, D)], solo=['horns', 'violins1', 'oboe'],
              tune=[(1, []), (4, ['oboe', 'glock'], 1), (5, ['horn'], 1), (6, []), (7, ['horns', 'celli_tune', 'trumpets'], 0), (11, ['violins1', 'violins2_tune', 'trumpets', 'flutes_tune'], -.5),
                    (15, ['violins1', 'violins2_tune', 'trumpets', 'flutes_tune', 'horns'], 0), (18, ['trumpets', 'violins1', 'flutes_tune'], 0)])
    H = p.chords('Dm | Dm | Dm | G/D:2 D:2 | G/B:2 D/A:2 | A7sus4 | '
                 'D | D/F# | G | Em7:2 A7sus4:2 | Gmaj7 | E7/G# | D/A | Bm7 | Em7 | D/F#:2 G:2 | Bb:2 C:2 | D | D | D |')

    # ==== the dark wood ==========================================================================================
    vc, cb, va, v2, v1 = p.part('celli', gain=1.5), p.part('basses', gain=2.5), p.part('violas', gain=1.0), p.part('violins2', gain=0.5), p.part('violins1', gain=3.5)
    cb.play(1, "!trem @pp D2:3 @mf D2:1~ | @>p D2:4 | @<f D2:3 r:1 | r:4 | !leg @p B2:2 A2 | @<f A2:4, |", 'pp')
    vc.play(1, "!trem @pp D3:3 @mf D3+Ab3:1~ | @>p D3+Ab3:4 | @<f D3+Ab3:3 r:1 | r:2 !leg @pp D3+A3:2 | @p B2+G3:2 A2+F#3 | @<f A2+E3:4, |", 'pp')
    va.play(1, "!trem r:3 @mf F4+B4:1~ | @>p F4+B4:4 | @<f F4+B4:3 r:1 | r:2 !leg @pp D4+F#4:2 | @p D4:2 D4 | @<f D4+G4:4, |", 'pp')
    v2.play(4, "r:2 @pp A4:2 | @p G4+D5:2 F#4+D5 | @<f A4+E5:4, |", 'pp')
    v1.play(5, "r:4 | @p D5:1/4 E5 F#5 G5 A5 G5 F#5 G5 @<ff A5 B5 C#6 D6 E6 D6 E6 F#6 |", 'p', gain=-3)
    gong = p.part('gong', 'perc', seat='tamtam', gain=0.0, wet=1)
    gong.hit(1, 3, 'tamtam', 'mf')
    heart = p.part('heart', 'perc', seat='bassdrum', gain=2.0)
    heart.hit(1, 3, 'bigdrum', 'ff')
    for b, k, v in ((2, 0, 'mp'), (2, .5, 'p'), (2, 2, 'mp'), (2, 2.5, 'p'), (3, 0, 'f'), (3, .5, 'mp'), (3, 1.5, 'f'), (3, 2, 'mf')):
        heart.hit(b, k, 'bassdrum', v)
    bn = p.part('bassoons', gain=1.0)
    bn.play(1, "r:3 @mf D2+Ab2:1 | r:4 |", 'mf')
    hm = p.part('horns_dark', 'horns', art='mute', gain=0.0)
    hm.play(1, "r:3 @f Eb3+A3:1 | r:4 | r:1 @<ff Ab3+D4:2 r:1 |", 'f')
    # He looks out from behind his wing, and he is not dangerous at all
    ob, g, h = p.part('oboe', gain=2.0, wet=1), p.part('glock', gain=2.0, ring=2.4, arc=0), p.part('harp', gain=5.0, ring='chord')
    ob.play(3, "r:3 @p F5:1/2 E5 | D5:3/2, r:5/2 |", 'p')
    g.play(3, "r:3 @p F6:1/2 E6 | D6:2 r:1/2 @p F#6:1/2 A6:1 |", 'p')
    h.play(4, "@p G2:1/2 D3 B3 D4 D3 A3 D4 F#4 | @mp B2:1/2 G3 D4 G4 A2 F#3 D4 A4 |", 'p')
    ho = p.part('horn', gain=2.0, wet=2)
    ho.play(5, "@mp D4:1/2 E4 F#4 A4:5/2, |", 'mp')
    A.gliss(h, 6, 2, 2, 45, 95, ('D', 'mixo'), 'mf', 'ff')
    t = p.part('timpani', gain=0.5)
    t.play(6, "@pp A2:2/ @<ff A2:2/ |", 'pp')

    # ==== the sky ====================================================================================================
    hn, ct = p.part('horns', gain=3.5), p.part('celli_tune', 'celli', gain=1.5)
    hn.play(7, '@ff ' + broad(1, 3) + ' E4:2 G4:1 A4, |', 'ff')
    ct.play(7, '@ff ' + broad(1, 3) + ' E4:2 G4:1 A4, |', 'ff')
    hn.play(11, "@f G4:2 F#4:1 D4 | E4 F#4 G#4:2, | F#4:1 A4 D5:2 | F#4:1 B4 A4 F#4, | @ff G4:3/2 A4:1/2 B4:2 | A4:2 B4:2 | D5:2 E5:2, | F#4:1/2 A4 D5:3~ | D5:1/2 r:7/2 |", 'f')
    tp = p.part('trumpets', gain=0.5)
    tp.play(6, "r:2 @f D5:1/2' E5' F#5' A5' |", 'f')
    tp.play(8, "r:4 | r:2 @mf B4:1/2' D5' G5:1' | r:2 @f D5:1/2' E5' F#5' A5', |", 'mf')
    second = ('@ff B5:3/2 C#6:1/2 D6:2 | E6:3/2 D6:1/2 B5:2, | A5:3 F#5:1 | B5:4, | '
              'G5:3/2 A5:1/2 B5:2 | A5:2 D6:2, | D6:2 E6:2, | F#6:1/2 A6:7/2~ | A6:1/2 r:7/2 |')
    v1.play(11, second.replace('F#6:1/2 A6:7/2~ | A6:1/2 r:7/2', 'F#6:4~ | F#6:1/2 r:7/2'), 'ff')
    v2t = p.part('violins2_tune', 'violins2', gain=2.0)
    v2t.play(11, second, 'ff', tr=-12)
    ft = p.part('flutes_tune', 'flutes', gain=0.0)
    ft.play(11, second, 'ff')
    tp.play(11, "@f B4:3/2 C#5:1/2 D5:2 | E5:3/2 D5:1/2 B4:2, | r:4 | r:2 D5:1/2' D5' F#5:1', | @ff G4:3/2 A4:1/2 B4:2 | A4:2 D5:2, | D5:2 E5:2, | F#5:1/2 A5:7/2~ | A5:1/2 r:7/2 |", 'f')
    for b, lo in ((7, 74), (8, 74), (9, 71)):
        swirl(v1, b, lo, D, 'mf', 'f', gain=-5)
    v1.play(10, "@f B5:1/4 D6 E6 D6 B5 D6 E6 G6 F#6 G6 E6 D6 E6 D6 C#6 A5 |", 'f', gain=-5)

    dy = [(7, 'f'), (11, 'f'), (15, 'ff'), (18, 'ff'), (19, 'ff')]
    from engine.theory import voice_lead
    seq = [q for q in H if 24 <= q[0] < 68]
    vo = voice_lead(seq, 3, 55, 76, centre=65, spread=7)
    wings(va, seq, vo, dy, gain=2.0)
    k = [i for i, q in enumerate(seq) if q[0] < 40]
    wings(v2, [seq[i] for i in k], [vo[i] for i in k], dy)
    bass = "D2 | F#2 | G2 | E2 A2 | G2 | G#2 | A2 | B2 A2 | E2 | F#2 G2 | Bb2 C3 |"
    pts = [(0, 'f'), (32, 'ff')]
    pump(vc, ' | | | | | | ' + bass, dy)
    pump(cb, ' | | | | | | ' + bass.replace('D2', 'D3').replace('E2', 'E3').replace('F#2', 'F#3'), dy, tr=-12)
    for x, n in ((vc, 'D2+D3'), (cb, 'D2')):
        x.play(18, f"@ff {n}:4~ | {n}:1/2 r:7/2 |", 'ff')
    va.play(18, "@ff D4+A4:4~ | D4+A4:1/2 r:7/2 |", 'ff')
    v2.play(18, "!trem @ff A4+F#5:4~ | A4+F#5:1/2 r:7/2 |", 'ff')

    tb, tu = p.part('trombones', gain=-0.5), p.part('tuba', gain=0.0)
    tb.play(7, "@f D3+A3:4 | D3+F#3+A3:4 | B2+D3+G3:4 | E3+G3:2 D3+A3, | B2+D3+G3:4 | B2+E3+G#3:4 | A2+D3+F#3:4 | B2+D3+F#3:2 A2+D3+F#3, | "
               "@ff B2+E3+G3:4 | D3+F#3+A3:2 B2+D3+G3, | D3+F3+Bb3:2^ C3+E3+G3^ | D3+F#3+A3:4^~ | D3+F#3+A3:1/2 r:7/2 |", 'f')
    tu.play(7, "@f D2:4 | F#2 | G2 | E2:2 A1, | G2:4 | G#2 | A1 | B1:2 A1, | @ff E2:4 | F#2:2 G2, | Bb1:2^ C2^ | D2:4^~ | D2:1/2 r:7/2 |", 'f')

    fl, pc, cl = p.part('flutes', gain=1.0), p.part('piccolo', gain=1.0), p.part('clarinets', gain=0.0)
    for b, lo in ((7, 86), (9, 83)):
        swirl(fl, b, lo, D, 'mf', 'f', gain=-1)
    for b, lo in ((8, 69), (10, 71), (12, 71), (14, 71), (16, 69), (18, 74)):
        swirl(cl, b, lo, D, 'f', 'f')
    A.run(fl, 10, 2, 2, 79, 95, D, 'mf', 'ff')
    A.run(pc, 10, 2, 2, 86, 98, D, 'mf', 'f')
    A.run(pc, 17, 2, 2, 84, 98, ('C', 'lydian'), 'f', 'ff')
    A.run(cl, 17, 2, 2, 60, 86, ('C', 'lydian'), 'f', 'ff')
    pc.play(18, "@ff A6:4~ | A6:1/2 r:7/2 |", 'ff')
    # Christmas for one bar, New Year for the next
    g.play(11, "@f B6:3/2 C#7:1/2 D7:2 | E7:3/2 D7:1/2 B6:2 | A6:2 F#6 | B6:1/2 D7 F#7 D7 B6 D7 F#7 B7 | G6:3/2 A6:1/2 B6:2 | A6:2 D7 | D7 E7 | F#7:1/2 A7:7/2 |", 'f')
    for b, lo, hi, sc in ((8, 50, 93, D), (10, 52, 93, D), (12, 52, 95, D), (14, 47, 95, D), (15, 52, 98, D), (17, 48, 98, ('C', 'lydian')), (18, 50, 98, D)):
        A.gliss(h, b, 2 if b != 18 else 0, 2, lo, hi, sc, 'mf', 'ff')
    for b, n in ((7, 'D2+D3+A3+F#4'), (9, 'G2+D3+B3+G4'), (11, 'G2+D3+B3+G4'), (13, 'A2+D3+A3+F#4')):
        h.play(b, f'@f {n}:4 |', 'f')
    be = p.part('bells', gain=1.0, ring=5, arc=0, metric=0)
    be.play(14, "@f D5:4 | B4:4 | A4:2 D5 | D5:2 C5 | D5:4 |", 'f')

    t.play(7, "@ff D3:1 r:1/2 D3 r:1 D3:1/2 D3 | F#3:1 r:3 | G2:1 r:2 D3:1 | E3:1 r A2 A2:1/2 A2 | G2:1 r:2 D3:1 | E3:1 r:2 E3:1 | "
              "A2:1/2 A2 r:1 A2:1/2 A2 r:1 | B2:1 r A2 A2:1/2 A2 | E3:1 r:1/2 E3 r:1 E3 | F#3:1 r G2 G2:1/2 G2 | @fff Bb2:2/ C3:2/ | D3:3/ D3:1/2 D3 | D3:1/2 r:7/2 |", 'ff')
    sn = p.part('drums', 'perc', seat='snare', gain=0.0)
    for b in range(7, 18):
        sn.pattern(b, 'X-xoX-xoX-xoX-xo' if b in (12, 13) else 'x--.o.x-o-x-.oo-' if b % 4 else 'x--.o.x-xoxoxxxX', 'snare', .25, gain=-5, scale=.95)
    sn.roll(6, 0, 4, 'snare', 'pp', 'f', gain=-3)
    sn.roll(17, 2, 2, 'snare', 'mf', 'ff', gain=-3)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=0.0)
    for b in range(7, 18):
        bd.hit(b, 0, 'bassdrum', 'ff' if b in (7, 11, 15) else 'mf')
        for z in (1, 2, 3) if b in (12, 13) else (2.5,):
            bd.hit(b, z, 'bassdrum', 'mf')
    bd.roll(6, 1, 3, 'bassdrum', 'pp', 'f', gain=-3)
    bd.hit(18, 0, 'bigdrum', 'fff')
    bd.hit(18, 0, 'bassdrum', 'fff')
    bd.hit(19, 0, 'bassdrum', 'ff')
    c = p.part('cymbals', 'perc', seat='cymbal', gain=1.0)
    for b, n, v in ((7, 'swell_long', 'ff'), (11, 'swell_short', 'f'), (15, 'swell_short', 'f'), (18, 'swell', 'ff')):
        c.swell(b, 0, n, v, gain=-1)
    for b, v in ((7, 'fff'), (9, 'f'), (11, 'ff'), (14, 'f'), (15, 'ff'), (17, 'ff'), (18, 'fff')):
        c.hit(b, 0, 'crash', v)
    c.hit(17, 2, 'crash', 'ff')
    c.hit(18, 0, 'clash', 'fff')
    c.hit(19, 0, 'clash', 'f', choke=.7)
    mt = p.part('metal', 'perc', gain=1.0)
    for b in (11, 12, 13, 15, 16, 17):
        mt.pattern(b, '-x-x-x-x', 'tamb', .5, gain=-3)
    mt.pattern(14, 'x-x-x-x-', 'sleigh', .5, gain=3)
    mt.pattern(14, '-o-o-o-o', 'sleigh', .5, gain=1)
    mt.roll(15, 0, 4, 'triangle', 'mf', 'f', gain=0)
    mt.roll(18, 0, 4, 'triangle', 'f', 'mp', gain=-1)
    mt.hit(18, 0, 'belltree', 'f')
    mt.hit(18, 0, 'tamtam', 'f')
    g.play(19, "r:2 @p D6:1/2 E6 F#6 A6~ | A6:4 |", 'p')
    return p


def hill():
    p = Piece('trailer_f', bpm=120, beats=4, bars=6, loop=False, room='hall', wet=2.0, tail=2.5, fade=2.0, arc=0.6, comp=(1.4, 0), pre=0.05, lufs=-22, key=[(1, D)])
    p.chords('D5 | G/D | D5 | Gm6/D | D | D |')
    vc, cb = p.part('celli', gain=0.0, soft=.4, wet=1), p.part('basses', gain=0.0, soft=.4, wet=1)
    vc.play(1, "@pp D3+A3:4~ | D3:4 | r:4 | r:4 |", 'pp')
    cb.play(1, "@pp D2:4~ | D2:4 | r:4 | r:4 |", 'pp')
    h = p.part('harp', gain=3.0, ring='chord')
    h.play(1, "@p r:1 D4:1 A4 E5 | r:4 | r:4 | r:2 @mp Bb3:1/2 D4 E4 G4 | r:4 | D3+A3+D4:4 |", 'p')
    z = p.part('violins2', art='pizz', gain=0.0)
    z.play(4, "r:4 | r:1/2 @p A4:1/2 r D5 r F#5 r:1 |", 'p')
    b = p.part('glock', gain=5.0, ring=3.0, arc=0)
    b.play(5, "r:2 @mp D6:1/2 E6 F#6:1/2 r | @mp A6:4 |", 'mp')
    return p


def score(name='trailer'):
    every = dict(a=drawing, b=colours, c=shop, d=monsters, e=dragon, f=hill)
    return [fn() for k, fn in every.items() if name in ('trailer', 'trailer_' + k)]
