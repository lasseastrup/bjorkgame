"""Storsugeren, the biggest vacuum cleaner in the world, comes walking across the sea.

A machine in the basement of the orchestra (3+3+2, always the same bar, with an anvil in it) and
on top of it Hr. Graa's four notes A F E D, blown up to the size of a factory. The strings and
woodwind only ever run downwards: colour being sucked out of the world.
"""
from engine import arrange as A
from engine.score import Line, Note, Piece, dyn

HD = ('D', 'harm')


def suck(part, bar, beat, length, a, b, v0='mf', v1='ff', n=None, gain=-1.0):
    """A chromatic slide downwards that gets louder and faster, like something disappearing up a hose."""
    n = n or abs(a - b)
    B = part.piece.beats
    t0 = (bar - 1) * B + beat
    ln = Line(v0)
    ln.pts = [(-1e9, dyn(v0)), (t0, dyn(v0)), (t0 + length, dyn(v1))]
    ts = [t0 + length * (i / n) ** .8 for i in range(n + 1)]
    for i in range(n):
        ln.notes.append(Note(ts[i], ts[i + 1] - ts[i], round(a + (b - a) * i / n), gain=gain))
    part.lines.append(ln)


def score():
    p = Piece('threat', bpm=100, beats=4, bars=20, room='grand', wet=-1.5, arc=0.8, comp=(2.0, -1.0), solo=['horns'],
              key=[(1, HD), (9, ('F', 'harm')), (13, HD)],
              tune=[(1, ['tuba', 'trombones_low'], -1), (5, ['horns', 'trombones'], 0), (9, ['horns', 'trumpets', 'trombones'], 0),
                    (13, ['trumpets', 'horns', 'violins1'], 0), (17, ['horns', 'trumpets', 'trombones'], 0)])
    p.chords('Dm | Dm | Dm | Dm:2 A7:2 | Dm:2 A7/D:2 | Dm/C | Bb:2 F/A:2 | A7 | Fm:2 C7/F:2 | Fm/Eb | Db:2 Ab/Eb:2 | C7:2 A7:2 | '
             'Dm | Dm/C | Gm/Bb | A7 | Bb | Gm6 | E7b5 | A7 |')

    # ---- the machine ---------------------------------------------------------------------
    riff = {'D': 'D2:1/2^ D2. F2.^ D2. G2.^ D2. G#2.^ G2.', 'D2': 'D2:1/2^ D2. F2.^ D2. A2.^ G#2. G2.^ F2.', 'A': 'A1:1/2^ A1. C#2.^ A1. E2.^ C#2. G2.^ E2.',
            'F': 'F2:1/2^ F2. G#2.^ F2. A#2.^ F2. B2.^ A#2.', 'F2': 'F2:1/2^ F2. G#2.^ F2. C3.^ B2. A#2.^ G#2.', 'C': 'C2:1/2^ C2. D2.^ C2. G2.^ C2. G2.^ D2.',
            'Bb': 'Bb1:1/2^ Bb1. D2.^ Bb1. F2.^ Bb1. F2.^ D2.', 'Db': 'C#2:1/2^ C#2. F2.^ C#2. G#2.^ C#2. G#2.^ F2.',
            'Eb': 'D#2:1/2^ D#2. G#2.^ D#2. C3.^ D#2. B2.^ G#2.', 'CA': 'C2:1/2^ C2. E2.^ G2. A1.^ C#2. E2.^ G2.',
            'E': 'E2:1/2^ E2. A#2.^ E2. D3.^ A#2. E2.^ D2.', 'G': 'G1:1/2^ G1. Bb1.^ G1. D2.^ G1. E2.^ D2.', 'DA': 'D2:1/2^ D2. F2.^ D2. A1.^ C#2. E2.^ G2.'}
    form = 'D D2 D DA | D C Bb A | F Eb Db CA | D C Bb A | Bb G E A'.replace('|', '').split()
    line = '@f ' + ' | '.join(riff[k] for k in form) + ' |'
    tu, tl, bn = p.part('tuba', gain=2.0), p.part('trombones_low', 'trombones', gain=-1.0), p.part('bassoons', gain=0.0)
    tu.play(1, line, 'f')
    tl.play(1, line, 'f', tr=12, gain=-1)
    bn.play(1, line, 'f', tr=12)
    vc, cb = p.part('celli', art='spic', gain=2.0), p.part('basses', art='spic', gain=2.0)
    vc.play(1, line, 'f', tr=12)
    cb.play(1, line, 'f')
    an = p.part('anvil', 'perc', gain=0.0, wet=1)
    for b in range(1, 21):
        an.hit(b, 1, 'anvil', 'mf')
        an.hit(b, 3, 'anvil', 'f')
        an.hit(b, 0, 'brake', 'mp', gain=-3)
        if b % 2 == 0:
            an.hit(b, 2.5, 'brake', 'mp', gain=-4)
        if b % 4 == 0:
            an.pattern(b, '--------x-xxX-X-', 'anvil', 0.25, gain=-5)
    piston = p.part('piston', 'perc', gain=-3.0)
    for b in range(1, 21):
        piston.pattern(b, 'x-.-x-.-x-.-x-.o', 'cabasa', 0.25, gain=-2)
        piston.hit(b, 1.5, 'guiro', 'p', gain=-5)
    t = p.part('timpani', gain=1.0)
    D3 = "D3:1 r:1/2 D3 r:1 D3:1/2 A2 | "
    t.play(1, "@f " + D3 * 3 + "D3:1 r A2:1/3 A2 A2 A2:1/2 A2 | " + D3 + "C3:1 r:1/2 C3 r:1 C3:1/2 C3 | Bb2:1 r:1/2 Bb2 r:1 Bb2:1/2 Bb2 | A2:1 r A2:1/3 A2 A2 A2:1/2 A2 | "
              "F3:1 r:1/2 F3 r:1 F3:1/2 F3 | D#3:1 r:1/2 D#3 r:1 D#3:1/2 D#3 | C#3:1 r:1/2 C#3 r:1 C#3:1/2 C#3 | C3:1 r A2:1/3 A2 A2 A2:1/2 A2 | "
              + D3 + "C3:1 r:1/2 C3 r:1 C3:1/2 C3 | Bb2:1 r:1/2 Bb2 r:1 Bb2:1/2 Bb2 | A2:1 r A2:1/3 A2 A2 A2:1/2 A2 | "
              "@ff Bb2:1 Bb2:1/3 Bb2 Bb2 Bb2:1 Bb2:1/2 Bb2 | G2:1 G2:1/3 G2 G2 G2:1 G2:1/2 G2 | E3:1 E3:1/3 E3 E3 E3:1 E3:1/2 E3 | @mf A2:3/ @ff A2:1/3 A2 A2 |", 'f')
    d = p.part('drum', 'perc', seat='bassdrum', gain=1.0)
    for b in range(1, 21):
        d.hit(b, 0, 'bigdrum', 'f')
        d.hit(b, 1.5, 'bassdrum', 'mf')
        d.hit(b, 2.5, 'bassdrum', 'mf')
    sn = p.part('snare', 'perc', seat='snare', gain=-3.0)
    for b in range(5, 21):
        sn.pattern(b, '----x--.--x-x-xx' if b % 4 else '----x--.xxxxxxXX', 'march', 0.25, gain=-4)

    # ---- the four notes --------------------------------------------------------------------
    hn, tb, tp = p.part('horns', gain=3.0), p.part('trombones', gain=1.0), p.part('trumpets', gain=1.0)
    th = "@ff A3:3/2^ F3:1/2 E3:2 | D3:3 A3:1' | F3:3/2^ D3:1/2 C3:2 | C#3:4, | "
    hn.play(5, th, 'ff', tr=12)
    tb.play(5, th, 'ff')
    th2 = "@ff C4:3/2^ Ab3:1/2 G3:2 | F3:3 C4:1' | Ab3:3/2^ F3:1/2 Eb3:2 | E3:2' C#3:2, | "
    hn.play(9, th2, 'ff', tr=12)
    tb.play(9, th2, 'ff')
    tp.play(9, th2, 'ff', tr=12, gain=-1)
    tp.play(13, "@f A4:1/2.^ F4. E4. D4. A4.^ F4. E4. D4. | A4.^ F4. E4. D4. G4.^ E4. D4. C4. | Bb4.^ G4. F4. D4. Bb4.^ G4. F4. D4. | "
                "@<ff A4.^ G4. E4. C#4. C#5.^ A4. G4. E4. | Bb4:2 D5 | D5:2 Bb4 | E5:2 D5 | @f C#5:1/3' C#5' C#5' E5:1' C#5:1/3' C#5' C#5' G5:1' |", 'f')
    hn.play(13, "@ff A4:4 | F4:4 | D4:2 G4 | E4:2 A4, | F4:2 Bb4 | Bb4:2 G4 | Bb4:2 G#4 | A4:4 |", 'ff')
    tb.play(13, "@f A3:4 | F3:4 | D3:2 G3 | C#3:2 E3, | @ff D3+F3+Bb3:2^ D3+F3+Bb3^ | D3+G3+Bb3:2^ D3+G3+Bb3^ | D3+E3+Bb3:2^ D3+E3+G#3^ | C#3+G3+A3:4^ |", 'f')

    # ---- everything else is being vacuumed ------------------------------------------------------
    v1, v2, va = p.part('violins1', gain=2.0, art='trem'), p.part('violins2', gain=1.0, art='trem'), p.part('violas', gain=1.0, art='trem')
    v1.play(1, "@pp A5:4 | A5:4 | @<mp Bb5:4 | @<f B5:2 C#6 | "
               "@f D6:2 C#6 | D6:4 | D6:2 C6 | C#6:2 E6 | F6:2 E6 | F6:4 | F6:2 Eb6 | E6:2 G6 | "
               "D6:2 F6 | F6:4 | D6:2 G6 | E6:2 C#6 | @ff D6:1 Eb6 E6 F6 | G6:1 F#6 F6 E6 | D6:1 E6 F6 F#6 | @>mf G6:2 E6 |", 'pp')
    v2.play(1, "@pp F5:4 | F5:4 | @<mp F5:4 | @<f F5:2 G5 | @f F5+A5:2 E5+G5 | F5+A5:4 | F5+Bb5:2 F5+A5 | E5+A5:4 | F5+Ab5:2 E5+G5 | F5+C6:4 | F5+Ab5:2 Eb5+Ab5 | E5+Bb5:2 G5+C#6 | "
               "A5+D5:4 | F5+A5:4 | G5+Bb5:4 | E5+G5:4 | @ff F5+Bb5:4 | G5+Bb5:4 | E5+Bb5:2 E5+G#5 | @>mf E5+C#6:4 |", 'pp')
    va.play(1, "@pp D4:4 | D4:4 | @<mp D4:4 | @<f D4:2 E4 | @f D4+A4:2 C#4+G4 | C4+A4:4 | D4+Bb4:2 C4+A4 | C#4+G4:4 | C4+Ab4:2 C4+G4 | C4+Ab4:4 | Db4+Ab4:2 C4+Ab4 | C4+G4:2 C#4+G4 | "
               "D4+A4:4 | C4+A4:4 | D4+Bb4:4 | C#4+A4:4 | @ff D4+Bb4:4 | D4+Bb4:4 | D4+G#4:4 | @>mf C#4+A4:4 |", 'pp')
    fl, pc, cl, ob = p.part('flutes', gain=1.0), p.part('piccolo', gain=-1.0), p.part('clarinets', gain=1.0), p.part('oboe', gain=0.0)
    for b, k in ((4, 2), (8, 2), (12, 2), (14, 2), (16, 2), (19, 2)):
        suck(fl, b, k, 2, 91, 69)
        suck(cl, b, k, 2, 82, 58)
        suck(ob, b, k + .25, 1.75, 86, 67)
    for b in (8, 12, 16, 19):
        suck(pc, b, 2, 2, 101, 80)
    fl.play(5, "r:4 | r:1/2 @f A5:1/4 D6 F6:1/2. r r:2 | r:4 | r:4 | r:4 | r:1/2 C6:1/4 F6 Ab6:1/2. r r:2 |", 'f')
    ob.play(13, "@f A5:1/2. F5. E5. D5. A5. F5. E5. D5. | r:4 | Bb5:1/2. G5. F5. D5. Bb5. G5. F5. D5. | r:4 |", 'f')
    hp = p.part('harp', gain=2.0, ring='chord')
    for b, hi in ((4, 93), (8, 96), (12, 98), (16, 96), (20, 93)):
        A.gliss(hp, b, 2, 2, hi, 45, HD, 'mf', 'f')
    c = p.part('cymbals', 'perc', gain=1.0)
    for b, v in ((1, 'f'), (5, 'ff'), (9, 'ff'), (13, 'f'), (17, 'ff')):
        c.hit(b, 0, 'crash', v)
    c.hit(3, 0, 'cymscrape', 'mp')
    c.hit(15, 0, 'cymscrape', 'mf')
    for b, k in ((5, 'swell'), (9, 'swell_short'), (13, 'swell_short'), (17, 'swell'), (1, 'swell_short')):
        c.swell(b, 0, k, 'f', gain=-1)
    g = p.part('gong', 'perc', seat='tamtam', gain=0.0)
    g.hit(1, 0, 'tamtam', 'f')
    g.hit(9, 0, 'tamtam', 'mf')
    g.hit(17, 0, 'tamtam', 'f')
    be = p.part('bells', gain=0.0, ring=4)
    be.play(5, "@f A4:4 | r:4 | F4:4 | r:4 | C5:4 | r:4 | Ab4:4 | r:4 | D5:4 | r:4 | Bb4:4 | r:4 | Bb4:4 | D5:4 | Bb4:4 | A4:4 |", 'f')
    return p
