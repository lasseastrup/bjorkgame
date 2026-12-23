"""The hill wakes up. One take, five scenes; the times are in the manifest as markers.

rumble  The monsters have just sung the song for the first time. A music box still has the last line
        ("jeg faar en ven") while a very big heart begins to hurry and the cups on the shelf rattle.
crack   The ground breaks: whole-tone chords climbing a semitone per blow. Something falls off a shelf.
eyes    Everything stops. Horns alone: D, E, F sharp ... the call of colour as slowly as a hill can sing it.
        Its first three notes are the thirds of B flat, C and D, and that cadence carries the whole scene.
rise    One breath, and then the largest D major there is: the first line of the song, and the cadence
        again, broader, so that the call ends on top of the world.
calm    Its last note, A, is left to a flute, high above the clouds. The music box finishes its sentence.
"""
from engine import arrange as A
from engine.score import Piece

from .tune import broad

D = ('D', 'major')
CHORDS = ('D5 | Dm | Eb/D | '
          'D7b5:5/2 D#7b5:3/2 | E7b5:2 F7b5:2 | F#7b5:1 G7b5:1 G#7b5:1 A7b5:1 | '
          'Bb | C:2 D/F#:2 | Bbmaj7:2 A7sus4:2 | '
          'D | D/F# | G | A7sus4:2 A7/C#:2 | Bb:2 C:2 | D | '
          'D | G/D:2 D:2 |')


def score():
    p = Piece('wake', bpm=76, beats=4, bars=17, loop=False, room='grand', wet=0.5, tail=2.4, fade=1.4, arc=1.2, comp=(1.5, 3.0), ride=0.4,
              levels=[(1, 1), (3, 0), (4, -1.5), (6.9, -1.5), (7, 0), (8, -1), (9, -4), (9.94, -2.5), (9.98, 3), (13, 2.5), (14, 3.5), (15, 4.5), (15.9, 4), (16.3, 5), (18, 4)],
              tempo=[(1, 76), (4, 76), (6.98, 90), (7, 66), (9, 66), (9.98, 50), (10, 78), (14, 74), (15.98, 60), (16, 62), (18, 52)],
              key=[(1, ('D', 'minor')), (4, ('D', 'whole')), (7, ('Bb', 'lydian')), (8.5, D)], eq=0.4,
              solo=['horns', 'flute', 'glock_box'],
              tune=[(1, []), (7, ['horns'], 1), (9, []), (10, ['trumpets', 'horns', 'violins1', 'flutes', 'horns_answer'], 0),
                    (16, ['flute', 'glock_box'], 0)])
    p.chords(CHORDS)
    for k, b in (('rumble', 1), ('crack', 4), ('eyes', 7), ('rise', 10), ('calm', 16)):
        p.mark(k, b)

    # ==== rumble ==========================================================================
    box = p.part('glock_box', 'glock', gain=1.0, wet=4, ring=3.0, arc=0, metric=0)
    box.play(1, "@mp E6:1 F#6 E6 @>p D6:1 | r:4 |", 'mp')
    box.play(16, "r:4 | @p E6:1 F#6 E6 @>pp D6:1 |", 'p')
    boxh = p.part('harp_box', 'harp', gain=-1.0, wet=3, ring=2.5, arc=0)
    boxh.play(1, "@p E5:1 F#5 E5 D5 |", 'p')
    boxh.play(17, "@p E5:1 F#5 E5 D5 |", 'p')
    ob = p.part('organbass', gain=-1.0, soft=.8)
    ob.play(1, "@pp D1:4~ | @<mp D1:4~ | @<f D1:4, | r:4 | r | r | @mp Bb1:4 | C2:2 F#1:2 | @<ff Bb1:2 A1:7/4 r:1/4 | "
               "@ff D1:4 | F#1:4 | G1:4 | A1:2 C#2 | Bb1:2 C2 | D1:4~ | @>p D1:4 |", 'pp')
    cb, vc = p.part('basses', gain=2.5), p.part('celli', gain=1.5)
    cb.play(1, "!trem @pp D2:4~ | @<mp D2:4~ | @<f D2:4 | !leg @ff D2:5/2^ D#2:3/2^ | E2:2^ F2:2^ | F#2:1^ G2^ G#2^ A2:3/4^ r:1/4 | "
               "r:1 @p Bb1:3 | @<mf C2:2 F#2:2 | @<ff Bb1:2 A1:7/4 r:1/4 | "
               "@fff D2:3^ A1:1 | F#2:3^ D2:1 | G2:3^ D2:1 | A1:2^ C#2^ | Bb1:2^ C2^ | D2:4^~ | @>p D2:4~ | @>pp D2:4 |", 'pp')
    vc.play(1, "!trem r:4 | @pp D2+A2:4 | @<f D2+Bb2:2 Eb2+Bb2 | !leg @ff D2+G#2:5/2^ D#2+A2:3/2^ | E2+A#2:2^ F2+B2^ | "
               "F#2+C3:1^ G2+C#3^ G#2+D3^ A2+D#3:3/4^ r:1/4 | r:1 @p Bb2+F3:3 | @<mf C3+G3:2 D3+A3 | @<ff Bb2+F3:2 A2+E3:7/4 r:1/4 | "
               "@fff D2+A2:3^ A2:1 | F#2+D3:3^ D3:1 | G2+D3:3^ G2+D3:1 | A2+E3:2^ C#3+A3^ | Bb2+F3:2^ C3+G3^ | D2+A2:4^~ | @>p D2+A2:4~ | @>pp D2+A2:4 |", 'pp')
    va, v2, v1 = p.part('violas', gain=1.5), p.part('violins2', gain=1.0), p.part('violins1', gain=2.5)
    va.play(2, "!trem r:2 @pp F3:2 | @<mf F3+Gb3:2 G3+Bb3 |", 'pp')
    v2.play(2, "!trem @ppp D5:2 Eb5:2 | @<mp E5:1 F5 G5 A5 |", 'ppp')
    v1.play(2, "!trem @ppp A5:4 | @<mf Bb5:2 B5:1 C6:1 |", 'ppp')
    q = p.part('heart', 'perc', seat='bassdrum', gain=4.0)
    beats = [(0, .6, 'p'), (2.2, .6, 'p'), (4.2, .55, 'mp'), (5.9, .5, 'mp'), (7.4, .42, 'mf'), (8.6, .36, 'mf'), (9.6, .32, 'f'),
             (10.4, .28, 'f'), (11.1, .25, 'f'), (11.6, .2, 'ff')]
    for t, gap, v in beats:
        q.hit(1, t, 'bassdrum', v)
        q.hit(1, t + gap, 'bassdrum', v, gain=-4)
    for t, v in ((60, 'mp'), (60.8, 'p'), (64, 'p'), (64.8, 'pp')):                                # the heart, now at rest
        q.hit(1, t, 'bassdrum', v)
    cups = p.part('cups', 'perc', gain=-1.0, wet=1)                                                # crockery on a shelf
    n = 0
    for i in range(6, 48):
        t = i / 4
        if (i * 7) % 11 < 3 + i / 6:
            cups.hit(1, t + 0.03 * ((i * 5) % 3 - 1), ('trimute', 'claves', 'trimute', 'woodhi', 'trimute')[n % 5], 0.12 + 0.012 * i)
            n += 1
    pn = p.part('piano', gain=2.0, ring=5)
    pn.play(1, "@pp D1+D2:4 | @mp D1+D2:4 | @<f D1+D2:2 Eb1+Eb2:2 | @fff D1+D2:5/2 D#1+D#2:3/2 | E1+E2:2 F1+F2 | F#1+F#2:1 G1+G2 G#1+G#2 A1+A2 |", 'pp')
    pn.play(10, "@fff D1+D2:4 | F#1+F#2 | G1+G2 | A1+A2:2 C#2+C#3 | Bb1+Bb2:2 C2+C3 | D1+D2:4 |", 'fff')

    # ==== crack ===========================================================================
    tb, tu, hn = p.part('trombones', gain=1.0), p.part('tuba', gain=1.0), p.part('horns', gain=4.0)
    tb.play(4, "@ff D3+G#3+C4:5/2^ D#3+A3+C#4:3/2^ | E3+A#3+D4:2^ F3+B3+D#4^ | F#3+C4:1^ G3+C#4^ G#3+D4^ A3+D#4:3/4^ r:1/4 | "
               "r:4 | r:4 | @p r:2 @<ff D3+E3+G3:7/4 r:1/4 | "
               "@ff D3+F#3+A3:4^ | D3+F#3+A3:4^ | B2+D3+G3:4^ | D3+E3+G3:2^ E3+G3+A3^ | D3+F3+Bb3:2^ E3+G3+C4^ | F#3+A3+D4:4^~ | @>pp F#3+A3+D4:2 r:2 |", 'ff')
    tu.play(4, "@ff D2:5/2^ D#2:3/2^ | E2:2^ F2^ | F#2:1^ G2^ G#2^ A2:3/4^ r:1/4 | r:1 @p Bb1:3 | @<mf C2:2 F#2 | @<ff Bb1:2 A1:7/4 r:1/4 | "
               "@fff D2:4^ | F#2:4^ | G2:4^ | A1:2^ C#2^ | Bb1:2^ C2^ | D2:4^~ | @>pp D2:2 r:2 |", 'ff')
    whole = ('D', 'whole')
    for b, t, a, z in ((4, 1.5, 50, 64), (5, 1.25, 52, 68), (5, 3.25, 53, 70), (6, 2.25, 56, 72), (6, 3.25, 57, 75)):
        A.run(hn, b, t, .75, a, z, whole, 'f', 'ff')                                                # horns: whoops
    v1.play(4, "!trem @mf r:1/2 C5:1 D5 E5 F#5:1/2 | @<f G#5:1 A#5 C6 D6 | @<ff E6:1 F#6:1/2 G6 G6:7/4 r:1/4 |", 'mf')
    v2.play(4, "!trem @mf r:1/2 F#4:1 G#4 A#4 C5:1/2 | @<f D5:1 E5 F#5 G#5 | @<ff A#5:1 C6:1/2 D6 C#6:7/4 r:1/4 |", 'mf')
    va.play(4, "!trem @mf r:1/2 C4:1 D4 E4 F#4:1/2 | @<f G#4:1 A#4 C5 D5 | @<ff E5:1 F#5:1/2 G#5 G5:7/4 r:1/4 |", 'mf')
    fl, pc, cl = p.part('flutes', gain=0.0), p.part('piccolo', gain=-2.0), p.part('clarinets', gain=0.0)
    for b, t, k, a, z in ((4, 1.5, 1, 68, 82), (4, 3, 1, 72, 86), (5, 1, 1, 76, 90), (5, 3, 1, 78, 94), (6, 1, 1, 80, 96), (6, 2, 1.75, 74, 98)):
        A.run(fl, b, t, k, a, z, whole, 'mf', 'ff')
        A.run(cl, b, t, k, a - 12, min(z - 12, 88), whole, 'mf', 'ff')
    A.run(pc, 6, 2, 1.75, 82, 104, whole, 'f', 'ff')
    xy = p.part('xylo', gain=0.0, wet=1)                                                            # that was the good china
    A.run(xy, 4, .4, .9, 98, 74, whole, 'f', 'p')
    A.run(xy, 5, .3, .8, 100, 78, whole, 'f', 'p')
    A.run(xy, 6, .2, .6, 102, 84, whole, 'f', 'mp')
    crack = [(4, 0, 'fff'), (4, 2.5, 'f'), (5, 0, 'ff'), (5, 2, 'ff'), (6, 0, 'ff'), (6, 1, 'ff'), (6, 2, 'ff'), (6, 3, 'fff')]
    g = p.part('ground', 'perc', seat='bassdrum', gain=2.0)
    for b, t, v in crack:
        g.hit(b, t, 'bigdrum', v)
        g.hit(b, t + .02, 'brake', 'mf' if v != 'fff' else 'f', gain=-5)
    g.roll(6, 1, 2.8, 'bassdrum', 'mp', 'ff', gain=-2)
    m = p.part('gongs', 'perc', seat='tamtam', gain=1.0)
    m.swell(4, 0, 'gongswell_long', 'f', gain=-5)
    m.hit(4, 0, 'tamtam', 'ff')
    m.hit(6, 3, 'tamtam', 'mf')
    m.hit(7, .9, 'tamtam', 'p')
    m.hit(10, 0, 'tamtam', 'ff')
    m.hit(15, 0, 'tamtam', 'fff')
    junk = p.part('junk', 'perc', gain=-1.0)
    for b, t, k, v in ((4, .9, 'wood', 'f'), (4, 1.15, 'woodlo', 'mf'), (4, 1.6, 'cowbell', 'mp'), (4, 2.9, 'slap', 'mf'), (4, 3.3, 'woodhi', 'mf'),
                       (4, 3.6, 'ratchet', 'mf'), (5, .5, 'triangle', 'f'), (5, .9, 'wood', 'f'), (5, 1.3, 'cowbell', 'mf'), (5, 1.7, 'claves', 'mf'),
                       (5, 2.6, 'vibraslap', 'mf'), (5, 3.2, 'woodlo', 'f'), (5, 3.5, 'woodhi', 'f'), (7, .3, 'trimute', 'p'), (7, .62, 'claves', 'pp')):
        junk.hit(b, t, k, v)

    # ==== eyes ============================================================================
    hn.play(7, "r:1 @p D4:3 | @<mp E4:2 @<mf F#4:2 | @<f A4:2~ @<ff A4:7/4 r:1/4 |", 'p')
    low = p.part('horns_low', 'horns', gain=0.0, soft=.1)
    low.play(8, "r:2 @p D3:2 | @<mf F3:2 @<ff G3:7/4 r:1/4 |", 'p')
    va.play(7, "!leg r:1 @pp D3+Bb3:3 | @<mp E3+G3:2 F#3+A3 | !trem @<ff D4+F4:2 D4+G4:7/4 r:1/4 |", 'pp')
    v2.play(7, "!leg r:2 @ppp F4:2 | @<mp G4+C4:2 A4+D4 | !trem @<ff A4+D5:2 G4+E5:7/4 r:1/4 |", 'ppp')
    v1.play(7, "!leg r:3 @ppp D6:1 | @<mp E6:2 F#6 | !trem @<ff F5:1/2 A5 Bb5 D6 E6:1/2 D6 E6 G6:1/4 r:1/4 |", 'ppp')
    hp = p.part('harp', gain=3.0, ring='chord', wet=1)
    hp.play(7, "r:1 @p Bb2:1/4 F3 Bb3 D4 F4 Bb4 D5 F5 r:1 | r:1 C5:1/4 G5 C6 E6 r:1 D5:1/4 A5 D6 F#6 | r:4 |", 'p')
    A.gliss(hp, 9, 1.75, 2, 45, 98, D, 'p', 'ff')
    st = p.part('glock', gain=0.0, wet=2, ring=4, arc=0)
    st.play(7, "r:3 @p D7:1 | E7:2 F#7:2 | A7:2 r:2 |", 'p')
    A.run(fl, 9, 2, 1.75, 69, 93, D, 'mp', 'ff')
    A.run(cl, 9, 2, 1.75, 57, 85, D, 'mp', 'ff')
    A.run(pc, 9, 2.75, 1, 86, 101, D, 'mf', 'ff')
    tp = p.part('trumpets', gain=1.0)
    tp.play(9, "r:2 @mp A4:1/2' A4' @<ff A4' A4:1/4' r |", 'mp')

    # ==== rise ============================================================================
    tune = broad(1, 4).replace('E4:4', 'E4:4,') + ' D4:2 E4:2 | F#4:4 |'
    hn.play(10, '@ff ' + tune, 'ff')
    tp.play(10, '@ff ' + tune, 'ff', tr=12)
    v1.play(10, "@fff D6:3/2 E6:1/2 F#6:2 | F#6:3 D6:1 | B5:3/2 A5:1/2 G5:2 | E6:4, | D6:2 E6:2 | F#6:4~ | @>pp F#6:4 | r:4 |", 'fff')
    fl.play(10, "@fff D6:3/2 E6:1/2 F#6:2 | A6:3 F#6:1 | B6:3/2 A6:1/2 G6:2 | A6:4, | D6:2 E6:2 | A6:4 |", 'fff')
    pc.play(14, "@ff D7:2 E7:2 | F#7:4 |", 'ff')
    ans = p.part('horns_answer', 'horns', gain=2.0)                                                 # the call, answered from the other mountain
    ans.play(11, "@ff r:1 D4:1/2 E4 F#4 A4 D5:1 | r:4 | r:1 A3:1/2 B3 C#4 E4 A4:1 | r:4 | r:1 D4:1/2 E4 F#4 A4 D5:1 |", 'ff')
    fan = p.part('trumpet_fanfare', 'trumpet', art='plain', gain=-1.0)
    fan.play(11, "r:2 @ff A4:1/3' A4' A4' D5:1' | r:4 | r:2 A4:1/3' A4' A4' C#5:1' | r:4 | r:1 A4:1/3' A4' A4' D5:1' F#5:1/3' F#5' F#5' |", 'ff')
    tr = p.part('violins2_trem', 'violins2', gain=1.0, art='trem')
    tr.play(10, "@ff F#4+D5:4 | F#4+D5:4 | G4+D5:4 | G4+D5:2 G4+E5 | F4+D5:2 G4+E5 | A4+F#5:4~ | @>pp A4+F#5:4 |", 'ff')
    tv = p.part('violas_trem', 'violas', gain=1.5, art='trem')
    tv.play(10, "@ff D4+A4:4 | A3+D4:4 | B3+D4:4 | A3+E4:2 A3+C#4 | Bb3+D4:2 C4+E4 | D4+A4:4~ | @>pp D4+A4:4 |", 'ff')
    from .flight import swirl
    for b, lo, sc in ((11, 74, D), (13, 73, D), (15, 74, D)):
        swirl(cl, b, lo, sc, 'f', 'ff')
    for t, lo, sc in ((0, 70, ('Bb', 'lydian')), (2, 72, ('C', 'lydian'))):
        A.run(cl, 14, t, 2, lo, lo + 14, sc, 'f', 'ff')
    org = p.part('organfull', gain=-3.0, soft=.02)
    org.play(9, "r:2 @p A2+E3+G3+D4:7/4 r:1/4 | @ff D3+A3+D4+F#4+A4:4 | F#3+A3+D4+F#4+A4:4 | G3+B3+D4+G4+B4:4 | A3+D4+E4+G4+A4:2 C#4+E4+G4+A4:2 | "
                "Bb3+D4+F4+Bb4+D5:2 C4+E4+G4+C5+E5 | D4+F#4+A4+D5+F#5:4~ | @>ppp D4+F#4+A4+D5+F#5:3 r:1 |", 'p')
    be = p.part('bells', gain=2.0, ring=6, arc=0, metric=0)
    be.play(10, "@ff D5:2 A4 | F#4:2 D5 | G4:2 D5 | E5:2 A4 | Bb4:2 C5 | D5:1 A4 D5 A4 | @p D5:4 |", 'ff')
    st.play(10, "@f D7:3/2 E7:1/2 F#7:2 | A7:3 F#7:1 | B7:3/2 A7:1/2 G7:2 | E7:4 | D7:2 E7 | F#7:1 A7 D7 F#7 |", 'f')
    for b, lo, hi, sc in ((10, 50, 93, D), (11, 54, 98, D), (12, 55, 98, D), (13, 57, 98, D)):
        A.gliss(hp, b, 2, 2, lo, hi, sc, 'mf', 'ff')
    A.gliss(hp, 14, 0, 2, 46, 94, ('Bb', 'lydian'), 'f', 'ff')
    A.gliss(hp, 14, 2, 2, 48, 98, ('C', 'lydian'), 'f', 'ff')
    A.gliss(hp, 15, 0, 3, 98, 38, D, 'ff', 'mf')
    t = p.part('timpani', gain=2.0)
    t.play(3, "@p D3:2/ @<f D#3:2/ | @fff D3:1 @p D3:3/2/ @f D#3:1 @p D#3:1/2/ | @f E3:1/2 E3:3/2/ F3:1/2 @<ff F3:3/2/ | F#3:1/2 F#3 G3 G3 G#2 G#2 A2:3/4/ r:1/4 |", 'p')
    t.play(9, "@p Bb2:2/ @<fff A2:7/4/ r:1/4 | @fff D3:1 D3:1/3 D3 D3 A2:1 D3:1/3 D3 D3 | F#3:1 D3:1/3 D3 D3 F#3:1 A2:1/3 A2 A2 | "
              "G2:1 D3:1/3 D3 D3 G2:1 G2:1/3 G2 G2 | A2:1 A2:1/3 A2 A2 C#3:1 A2:1/3 A2 A2 | Bb2:1 Bb2:1/3 Bb2 Bb2 C3:1 C3:1/3 C3 C3 | "
              "D3:1 A2:1/3 A2 A2 D3:2/ | @>pp D3:5/2/ r:3/2 |", 'p')
    s = p.part('snare', 'perc', seat='snare', gain=-1.0)
    s.roll(9, 0, 3.75, 'snare', 'ppp', 'ff', gain=-3)
    for b in range(10, 15):
        s.pattern(b, 'X-xxx-xxX-xxxxxx', 'snare', 0.25, gain=-6)
    s.roll(14, 2, 2, 'snare', 'mf', 'ff', gain=-5)
    s.roll(15, 0, 4, 'snare', 'f', 'p', gain=-7)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=2.0)
    bd.roll(9, 1, 2.75, 'bassdrum', 'pp', 'ff', gain=-2)
    for b, k in ((10, 0), (10, 2), (11, 0), (11, 2), (12, 0), (12, 2), (13, 0), (13, 2), (14, 0), (14, 2), (15, 0)):
        bd.hit(b, k, 'bassdrum', 'fff' if (b, k) in ((10, 0), (14, 0), (15, 0)) else 'f')
    bd.hit(10, 0, 'bigdrum', 'fff')
    bd.hit(15, 0, 'bigdrum', 'fff')
    c = p.part('cymbals', 'perc', gain=2.0)
    c.swell(9, 3.7, 'swell_long', 'ff', gain=-2, choke=.05)
    for b, k, v in ((10, 0, 'fff'), (12, 0, 'ff'), (14, 0, 'ff'), (14, 2, 'ff'), (15, 0, 'fff')):
        c.hit(b, k, 'crash', v)
    c.hit(10, 0, 'clash', 'fff', gain=-1)
    c.hit(15, 0, 'clash', 'fff', gain=-1)
    c.swell(12, 0, 'swell_short', 'f')
    c.swell(14, 0, 'swell', 'ff', gain=-1)
    c.swell(15, 0, 'swell_short', 'ff')
    c.roll(15, 0, 4, 'cymbal', 'f', 'pp', gain=-2)
    tri = p.part('triangle', 'perc', gain=0.0)
    tri.roll(10, 0, 24, 'triangle', 'mf', 'mf', gain=-2)
    tri.hit(16, 0, 'chimes', 'mp')
    tri.hit(16, 0, 'belltree', 'mp')

    # ==== calm ============================================================================
    f = p.part('flute', gain=3.0, wet=3, soft=.1)
    f.play(16, "r:1 @p A5:3~ | A5:1 @<mp B5:1 @>pp A5:2 |", 'p')
    va.play(16, "!leg r:2 @p F#3+A3:2 | @>pp G3+B3:2 F#3+A3 |", 'p')
    c2 = p.part('clarinet', gain=0.0, wet=2, soft=.1)
    c2.play(16, "r:2 @p D4:2 | @>pp D4:4 |", 'p')
    hp.play(16, "r:2 @mp D3:1/4 A3 D4 F#4 A4 D5 F#5 A5 | G2:1/4 D3 G3 B3 D4 G4 B4 D5 D3:1/4 A3 D4 F#4 A4 D5 F#5 A5 |", 'mp')
    return p
