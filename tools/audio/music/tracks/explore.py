"""Out in the world. Two complete versions of one piece, sample aligned, plus six soloists.

explore_pencil   the world as a drawing: a lonely upright piano, single harp notes, a hush of low strings
explore_color    the same 48 bars when the colours are back: the orchestra opens its eyes
solo_*           one soloist per region, written to fit on top of either version

The theme is the call of colour (three steps up, then a leap) starting from A instead of D. In
the middle (bars 25-32) it climbs through F major, and at bar 31 it finds the original notes,
D E F# A, which turn the light back on for the climax. There the horns play the beginning of
the colour song underneath.
"""
from engine import arrange as A
from engine.score import Piece

CHORDS = ('D | A/C# | Bm7 | F#m7 | Gmaj7 | D/F# | Em7 | A7sus4:2 A7:1 | '
          'D | A/C# | Bm7 | F#m7 | Gmaj7 | A7 | D | D:2 D7:1 | '
          'Gmaj7 | A/G | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | D7 | '
          'Bbmaj7 | C/Bb | F/A | Dm7 | Gm7 | C7 | A7sus4 | A7 | '
          'D | A/C# | Bm7 | F#m7 | Gmaj7 | D/F# | Em7:2 A7:1 | Bm7 | '
          'Gmaj7 | F#m7 | Em7 | D/F# | Bbmaj7 | C | D | A7sus4 |')

T_A = 'A4:2 B4:1 | C#5:2 E5:1 | D5:2 C#5:1 | A4:3, | B4:2 D5:1 | A4:2 F#4:1 | G4:1 A4 B4 | A4:3, |'
T_A2 = 'A4:2 B4:1 | C#5:2 E5:1 | F#5:2 E5:1 | C#5:3, | D5:2 B4:1 | C#5:1 D5 E5 | F#5:2 E5:1 | D5:3, |'
T_B = 'G4:2 F#4:1 | E4:2 C#4:1, | F#4:2 E4:1 | D4:2 B3:1, | E4:2 D4:1 | C#4:2 A3:1, | D4:2 E4:1 | F#4:3, |'
T_TOP = 'A5:2 B5:1 | C#6:2 E6:1 | D6:2 C#6:1 | A5:3, | B5:2 D6:1 | A5:2 F#5:1 | G5:1 F#5 E5 | D5:3, |'


def piece(id, **kw):
    kw = dict(room='hall', group='explore', key=[(1, ('D', 'major')), (24.5, ('F', 'major')), (30.9, ('D', 'major')), (45, ('F', 'major')), (47, ('D', 'major'))]) | kw
    p = Piece(id, bpm=104, beats=3, bars=48, **kw)
    p.chords(CHORDS)
    return p


# ---------------------------------------------------------------------------------------
def pencil():
    p = piece('explore_pencil', room='dream', tune=[(1, ['piano'])], wet=0.5, lufs=-20.0, solo=['piano'], arc=2.5, comp=(1.4, 2.0),
              target={2500: -11, 4000: -16, 6300: -21})
    rh = p.part('piano', gain=2.0, ring='chord')
    rh.play(1, "@mp A4:2 B4:1 | C#5:3 | D5:2 C#5:1 | A4:3 | r:3 | r:1 F#4 A4 | G4:3 | r:2 E4:1 | "
               "A4:2 B4:1 | C#5:2 E5:1 | F#5:3 | r:1 E5 C#5 | D5:3 | r:2 E5:1 | F#5:2 E5:1 | D5:3 | "
               "@p r:1 B4 D5 | E5:3 | r:1 A4 C#5 | D5:3 | r:1 G4 B4 | C#5:3 | r:1 F#4 A4 | C5:3 | "
               "@pp F4:1 G4 A4 | C5:3 | A4:1 Bb4 C5 | F5:3 | @<mp Bb4:1 C5 D5 | G5:3 | D5:1 E5 F#5 | A5:3 | "
               "@mp A4+A5:2 B4+B5:1 | C#5+C#6:2 E5+E6:1 | D5+D6:2 C#5+C#6:1 | A4+A5:3 | B4+B5:3 | @>p r:1 A5 F#5 | G5:1 F#5 E5 | D5:3 | "
               "@p r:1 D5 B4 | r:1 C#5 A4 | r:1 B4 G4 | A4:3 | @pp D5:3 | @<p G5:2 E5:1 | F#5:3 | r:3 |", 'mp')
    lh = p.part('piano_left', 'piano', gain=-1.0, ring='chord')
    lh.play(1, "D3:1 A3 E4 | C#3 A3 E4 | B2 A3 D4 | F#2 E3 C#4 | G2 D3 B3 | F#2 D3 A3 | E3 B3 D4 | A2 E3 D4 | "
               "D3:1 A3 F#4 | C#3 A3 E4 | B2 A3 D4 | F#2 E3 A3 | G2 F#3 B3 | A2 G3 C#4 | D3 A3 F#4 | D3 A3 C4 | "
               "G2:1 D3 F#3 | G2 E3 C#4 | F#2 E3 A3 | B2 F#3 A3 | E3 B3 D4 | A2 G3 C#4 | D3 A3 C#4 | D3 A3 F#4 | "
               "Bb2:1 F3 D4 | Bb2 G3 E4 | A2 F3 C4 | D3 A3 C4 | G2 F3 Bb3 | C3 G3 E4 | A2 E3 D4 | A2 G3 C#4 | "
               "D3:1/2 A3 D4 F#4 D4 A3 | C#3 A3 C#4 E4 C#4 A3 | B2 F#3 A3 D4 A3 F#3 | F#2 C#3 E3 A3 E3 C#3 | "
               "G2 D3 F#3 B3 F#3 D3 | F#2:1 D3 A3 | E3 B3 C#4 | B2 F#3 D4 | "
               "G2 D3 B3 | F#2 C#3 A3 | E3 B3 D4 | F#2 D3 A3 | Bb2 F3 D4 | C3 G3 E4 | D3 A3 E4 | A2 E3 D4 |", 'p')
    # single harp notes, like dots of light on paper
    hp = p.part('harp', gain=2.0, wet=3, ring=3.5, arc=0)
    hp.play(1, "r:3 | r:2 E6:1 | r:3 | r:1 F#6 r | r:2 D6:1 | r:3 | r:2 B5:1 | r:1 A5 D6 | "
               "r:3 | r | r:2 D6:1 | r:3 | r:1 G6 r | r:3 | r | r:1 A5:1/2 D6 C6:1 | "
               "r:3 | r:2 A5:1 | r:3 | r:2 F#5:1 | r:3 | r:2 E6:1 | r:3 | r:1 F#6 A6 | "
               "r:3 | r:2 G6:1 | r:3 | r:2 A6:1 | r:3 | r:1 Bb5:1 E6 | r:3 | r:1 C#6:1/2 E6 G6 A6 | "
               "D4:1/2 A4 D5 F#5 A5:1 | r:2 A6:1 | r:3 | r:1 E6 C#6 | r:3 | r:2 D6:1 | r:3 | r:1 A5 F#5 | "
               "r:2 F#6:1 | r:2 E6:1 | r:2 D6:1 | r:1 F#5 A5 | r:3 | r:1 C6 G6 | r:1 A6 D7 | r:3 |", 'p')
    va, vc = p.part('violas', gain=-3.0, wet=2, soft=.25), p.part('celli', gain=-3.0, wet=2, soft=.25)
    A.pad(p, [vc, va, va], p.harmony, 47, 67, v=[(1, 'pp'), (17, 'pp'), (25, 'pp'), (31, 'p'), (33, 'p'), (37, 'pp'), (45, 'p'), (48, 'pp')],
          melody=A.melody_of(p, 'piano'), centre=57, spread=10, loop=True)
    hush = p.part('violins1', gain=-6.0, wet=3, soft=.3)                      # one thread of high strings
    hush.play(17, "@pp D6:3~ | D6:1 C#6:2 | C#6:3 | B5:3 | B5:3 | A5:3 | A5:3 | @>ppp F#5:3, |", 'pp')
    hush.play(33, "@pp F#6:3 | E6:3 | F#6:3 | E6:3 | D6:3 | D6:3 | @>ppp B5:3 | B5:3, |", 'pp')
    bs = p.part('basses', gain=-4.0, wet=2, soft=.25)
    bs.play(33, "@pp D2:3 | C#2 | B1 | F#2 | G1 | F#1 | E2:2 A1:1 | B1:3, |", 'pp')
    return p


# ---------------------------------------------------------------------------------------
def color():
    p = piece('explore_color', wet=0.0, lufs=-18.0, tune=[(1, ['violins1']), (17, ['horns', 'celli_tune']), (25, ['oboe', 'clarinets']),
                                                       (29, ['violins1', 'violins2', 'oboe', 'flutes']), (33, ['violins1', 'violins2'])],
               solo=['violins1', 'horns'], comp=(1.8, 0))
    # the long melody
    v1 = p.part('violins1', gain=4.5)
    v1.play(1, '@mf ' + T_A.replace('| B4:2', '| @mp B4:2').replace('G4:1 A4', '@<mf G4:1 A4') + ' @mf ' +
            T_A2.replace('| D5:2 B4', '| @mf D5:2 B4').replace('F#5:2 E5:1 | D5', '@<f F#5:2 E5:1 | D5'), 'mf')
    v1.play(17, "@p B5:3 | A5:3, | A5:3 | F#5:3, | G5:3 | E5:2 G5:1, | F#5:3 | @<mp A5:2 C6:1, |", 'p', gain=-3.5)
    v1.play(29, "@mf Bb4:1 C5 D5 | G5:2 E5:1, | @<f D5:1 E5 F#5 | @<ff A5:3 | @ff " + T_TOP.replace('B5:2 D6:1 | A5:2', '@>f B5:2 D6:1 | A5:2'), 'mf')
    v1.play(41, "@mp B4:2 D5:1 | C#5:2 A4:1 | B4:2 G4:1 | A4:3, | @<f D5:2 F5:1 | G5:2 E5:1 | F#5:3 | @>mp E5:3, |", 'mp')
    v2 = p.part('violins2', gain=2.0)
    v2.play(9, "@mp A3:3 | A3 | B3 | C#4:3, | B3:3 | A3:2 C#4:1 | D4:2 C#4:1 | D4:2 C4:1, |", 'mp')
    v2.play(29, "@mf Bb3:1 C4 D4 | G4:2 E4:1, | @<f D4:1 E4 F#4 | @<ff A4:3 | @f " + T_TOP, 'mf', tr=0)
    for ln in v2.lines[-1:]:                                                   # melody at the lower octave
        for n in ln.notes:
            if n.t >= 32 * 3:
                n.m -= 12
    # horns: second voice in A', the tune itself in B, the colour song under the climax
    hn = p.part('horns', gain=-1.0, wet=0.5)
    hn.play(9, "@mp F#4:3 | E4:3 | D4:2 E4:1 | F#4:2 E4:1, | D4:3 | E4:2 G4:1 | A4:2 G4:1 | F#4:3, |", 'mp')
    hn.play(17, '@mf ' + T_B, 'mf')
    hn.play(27, "@p F4:3 | F4:3 | @<mf G4:3 | G4:3 | @<f A4:3 | G4:3, | "
                "@ff D4:1 E4 F#4 | A4:3 | B4:1 A4 F#4 | E4:3, | @>mf G4:2 F#4:1 | D4:3 | E4:2 G4:1 | F#4:3, |", 'p')
    hn.play(45, "@mp Bb3:1 C4 D4 | @<mf E4:1 F4 G4 | A4:3 | @>p G4:3, |", 'mp')
    # inner strings
    top = A.melody_of(p, 'violins1')
    hv = A.melody_of(p, 'horns')
    va, vc = p.part('violas', gain=0.0, soft=.06), p.part('celli', gain=0.0, soft=.06)
    v2b = p.part('violins2_div', 'violins2', gain=-1.0, soft=.06)
    dy = [(1, 'mp'), (8, 'mp'), (9, 'mp'), (16, 'mf'), (17, 'mp'), (24, 'mp'), (25, 'p'), (32, 'f'), (33, 'f'), (37, 'mf'),
          (41, 'p'), (46, 'mf'), (48, 'p')]
    A.pad(p, [vc, va, va, v2b], p.slice(1, 16), 48, 72, v=dy, melody=top, avoid=[hv], centre=60, spread=8)
    A.pad(p, [va, va, v2b], p.slice(17, 8), 55, 76, v=dy, avoid=[hv, top], centre=65, spread=8)
    A.pad(p, [vc, va, va, v2b], p.slice(25, 8), 48, 74, v=dy, avoid=[hv, A.melody_of(p, 'violins2')], centre=61, spread=9)
    A.pad(p, [vc, va, va], p.slice(33, 8), 50, 69, v=dy, avoid=[hv, top], centre=60, spread=8)
    A.pad(p, [vc, va, va, v2b], p.slice(41, 8), 48, 71, v=dy, melody=top, avoid=[hv], centre=59, spread=9, loop=False)
    vct = p.part('celli_tune', 'celli', gain=-1.0)                            # celli sing with the horns in B
    vct.play(17, '@mf ' + T_B, 'mf')
    # bass: plucked while walking, bowed on the mountain top
    pz = p.part('celli_pizz', 'celli', art='pizz', gain=3.0)
    pz.play(1, "D3:2 A2:1 | C#3:2 A2:1 | B2:2 F#2:1 | F#2:2 C#3:1 | G2:2 D3:1 | F#2:2 A2:1 | E3:2 B2:1 | A2:2 E3:1 | "
               "D3:2 A2:1 | C#3:2 E3:1 | B2:2 D3:1 | F#2:2 C#3:1 | G2:2 B2:1 | A2:1 B2 C#3 | D3:2 A2:1 | D3:1 C3 A2 | "
               "G2:2 D3:1 | G2:2 E3:1 | F#2:2 C#3:1 | B2:2 F#2:1 | E3:2 B2:1 | A2:2 E3:1 | D3:2 A2:1 | D3:1 C3 A2 | "
               "Bb2:2 F2:1 | Bb2:2 G2:1 | A2:2 F2:1 | D3:2 A2:1 | G2:2 D3:1 | C3:2 G2:1 | A2:1 A2 A2 | A2 A2 A2 |", 'mf')
    pz.play(41, "G2:2 D3:1 | F#2:2 C#3:1 | E3:2 B2:1 | F#2:2 A2:1 | Bb2:2 F3:1 | C3:2 G2:1 | D3:2 A2:1 | A2:2 E3:1 |", 'mp')
    cb = p.part('basses', gain=1.0)
    A.copy(pz, cb, -12, gain=0, art='pizz')
    cb.play(33, "@f D2:3 | C#2:3 | B1:3 | F#2:3 | G1:3 | F#1:3 | E2:2 A1:1 | @>mp B1:3, |", 'f')
    # harp: quavers all the way, three waves
    hp = p.part('harp', gain=2.5, ring='chord')
    A.arp(hp, p.slice(1, 15), 38, [0, 2, 3, 4, 5, 4], v=[(1, 'mp'), (8, 'mp'), (15, 'mf')])
    A.arp(hp, p.slice(17, 7), 38, [0, 2, 3, 5, 4, 3], v='mp')
    A.arp(hp, p.slice(25, 6), 45, [0, 2, 3, 4, 3, 2], v=[(25, 'p'), (30, 'mf')])
    A.arp(hp, p.slice(33, 8), 38, [0, 2, 4, 5, 6, 5], v='mf')
    A.arp(hp, p.slice(41, 5), 43, [0, 2, 3, 4, 5, 4], v='mp')
    A.arp(hp, p.slice(47, 2), 38, [0, 2, 3, 4, 5, 6], v='mp')
    A.gliss(hp, 16, 0.5, 2.5, 50, 91, ('D', 'mixo'), 'p', 'mf')
    A.gliss(hp, 24, 0.5, 2.5, 93, 53, ('D', 'mixo'), 'mf', 'p')
    A.gliss(hp, 31, 0, 3.0, 45, 81, ('D', 'major'), 'p', 'mf')
    A.gliss(hp, 32, 0, 3.0, 45, 98, ('D', 'mixo'), 'mf', 'ff')
    A.gliss(hp, 46, 0, 3.0, 48, 93, ('F', 'major'), 'p', 'mf')
    # woodwind: light on the water, and runs into every new phrase
    fl, ob, cl = p.part('flutes', gain=0.0), p.part('oboe', gain=-1.0), p.part('clarinets', gain=0.0)
    pic = p.part('piccolo', gain=-3.0)
    fl.play(3, "@mf r:3 | r:1/2 C#6 E6 C#6 A5 C#6, | D6:1/2 r:5/2 | r:3 | r:3 |", 'mf')
    cl.play(4, "@mf r:1/2 A5 C#6 A5 F#5 A5, | B5:1/2 r:5/2 | r:1 D5:1/2 F#5 A5 F#5 | E5:1 r:2 |", 'mf')
    A.run(fl, 8, 1, 2, 74, 86, v0='p', v1='mf')
    A.run(cl, 8, 1, 2, 62, 74, v0='p', v1='mf')
    fl.play(9, "D6:1 r:1/2 A5 D6 F#6 | E6:1 r:2 | r:1/2 D6:1/2 F#6 D6 B5 D6, | C#6:1/2 A5 C#6 E6 A6 E6, | "
               "D6:1 r:2 | r:1/2 A5 C#6 E6 G6 E6, | F#6:1 r:1/2 D6 F#6 A6 |", 'mp')
    ob.play(9, "r:3 | r:1 C#5:1/2 E5 A5:1, | r:3 | r | r:1 G5:1/2 F#5 D5 B4, | r:3 | r:1 D5 A5, | F#5:3, |", 'mp')
    cl.play(9, "F#5:1/2 D5 A4 D5 F#5 A5 | E5 C#5 A4 C#5 E5 A5 | F#5 D5 B4 D5 F#5 D5 | C#5 A4 F#4 A4 C#5 E5 | "
               "B4 G4 D5 B4 G5 D5 | C#5 A4 E5 C#5 G5 E5 | F#5 D5 A5 F#5 D5 A4 | D5:3, |", 'p')
    A.run(fl, 16, 1, 2, 74, 91, ('D', 'mixo'), 'mp', 'f')
    fl.play(17, "G6:1 r:2 | r:1 E6:1/2 C#6 A5 C#6, | r:3 | r:1 F#6:1/2 D6 B5 D6, | r:3 | r:1 G6:1/2 E6 C#6 E6, | "
                "A6:1/2 F#6 D6 F#6 A5 D6 | C6:3, |", 'mf')
    cl.play(17, "r:1 D5:1/2 B4 G4 B4 | C#5:3, | r:1 A4:1/2 C#5 F#5 C#5 | D5:3, | r:1 B4:1/2 E5 G5 E5 | C#5:3, | "
                "D5:1/2 F#5 A5 F#5 D5 A4 | @>p F#5:3, |", 'mp')
    ob.play(25, "@mf F4:1 G4 A4 | C5:3, | A4:1 Bb4 C5 | F5:3, | @<f Bb4:1 C5 D5 | G5:2 E5:1, | D5:1 E5 F#5 | A5:3, |", 'mf', gain=2.5)
    cl.play(25, "@mf F4:1 G4 A4 | C5:3, | A4:1 Bb4 C5 | F5:3, | @<f D5:1/2 Bb4 D5 G5 D5 G5 | E5 C5 E5 G5 Bb5 G5 | "
                "A5 E5 D5 E5 A5 D6 | C#6 A5 E5 A5 C#6 E6, |", 'mf')
    fl.play(27, "@mp A5:1 Bb5 C6 | F6:3, | @<f Bb5:1 C6 D6 | G6:2 E6:1, |", 'mp')
    A.run(fl, 32, 0, 3, 74, 93, ('D', 'mixo'), 'mf', 'ff')
    A.run(pic, 32, 1, 2, 86, 98, ('D', 'mixo'), 'mf', 'f')
    fl.play(33, "@f A6:2 F#6:1 | E6:1/2 A5 C#6 E6 A6 E6 | F#6 D6 B5 D6 F#6 B6, | A6:1/2 E6 C#6 E6 A5:1, | "
                "@mf B6:1/2 F#6 D6 F#6 B5:1 | r:1 A5:1/2 D6 F#6 A6, | G6:1 r:2 |", 'f')
    cl.play(33, "@f F#5:1/2 A5 D6 A5 F#5 D5 | E5 A5 C#6 A5 E5 C#5 | D5 F#5 B5 F#5 D5 B4 | C#5 E5 A5 E5 C#5 A4 | "
                "@mf D5 G5 B5 G5 D5 B4 | D5 F#5 A5 F#5 D5 A4 | B4:2 C#5:1 | D5:3, |", 'f')
    fl.play(41, "@mp B5:2 D6:1 | C#6:2 A5:1 | B5:2 G5:1 | A5:3, | r:3 | r | r:1/2 D6 F#6 A6 F#6 D6, | E6:3, |", 'mp')
    # colours that flash: glockenspiel, trumpets far away, percussion
    gl = p.part('glock', gain=0.0, ring=2.2, wet=1, arc=0)
    gl.play(9, "A6:2 B6:1 | C#7:2 E7:1 | r:3 | r | D7:2 B6:1 | r:3 | r | r:2 D6:1 |", 'p')
    gl.play(33, "D7:1 r:2 | E7:1 r:2 | D7:1 r:2 | C#7:1 r:2 | B6:1 r:2 | A6:1 r:2 | r:3 | r |", 'mf')
    gl.play(47, "F#6:1/2 A6 D7:2 | r:3 |", 'mp')
    tp = p.part('trumpets', gain=-6.0, wet=1.5)
    tp.play(31, "@mp D4+A4:3 | @<f E4+A4:3 | @f F#4+A4:3 | @>mf E4+A4:3, |", 'mp')
    tb = p.part('trombones', gain=-6.5, wet=1)
    tb.play(31, "@p A2+E3+D4:3 | @<f A2+E3+C#4:3 | @f D3+A3+D4:3 | C#3+A3+E4:3 | @>mp B2+F#3+D4:3 | F#2+C#3+A3:3, |", 'p')
    tm = p.part('timpani', gain=-1.0)
    tm.play(31, "@p A2:3/ | @<f A2:3/ | @ff D3:1 r:2 | A2:1 r:2 | r:3 | r:2 A2:1 | r:3 | A2:1 r:1 A2:1 |", 'p')
    tm.play(46, "@pp A2:3/ | @mp D3:1 r:2 |", 'pp')
    pc = p.part('perc', gain=0.0, wet=1)
    for b in list(range(9, 25)) + list(range(29, 41)):
        pc.pattern(b, 'x.o.o.', 'shaker', 0.5, scale=0.9 if b < 25 else 1.0)
    for b in (1, 5, 9, 13, 17, 19, 21, 23, 41, 45, 47):
        pc.hit(b, 0, 'triangle', 'mp')
    for b in range(33, 40):
        pc.pattern(b, '--x-x-', 'tamb', 0.5, scale=.7)
    cy = p.part('cymbals', 'perc', gain=0.0, wet=2)
    cy.swell(9, 0, 'swell_soft', 'p', choke=1.5)
    cy.swell(17, 0, 'swell_soft', 'p', choke=1.5)
    cy.swell(33, 0, 'swell', 'mf')
    cy.hit(33, 0, 'crash', 'f', gain=-1)
    cy.hit(33, 0, 'bassdrum', 'f')
    cy.swell(47, 0, 'swell_soft', 'mp')
    return p


# ---------------------------------------------------------------------------------------
def solo_piece(id, lufs=-21.0, **kw):
    return piece(id, stereo=False, lufs=lufs, wet=1.0, comp=(1.0, 0), eq=0.0, arc=2.2, **kw)


def forest():
    p = solo_piece('solo_forest', solo=['flute'])
    f = p.part('flute')
    f.play(1, "@mf r:3 | r:1 E6:1/2 C#6:3/2, | D6:1/4 E6 F#6 E6 D6:1/2 B5:3/2, | r:1 C#6:1/2 A5:3/2, | "
              "B5:1/2 D6:1/2 F#6:2%1 | E6:1/4 D6 A5 F#5 A5:1/2 D6:3/2, | r:1 G5:1/2 B5 E6:1 | D6:1/2 B5 A5:1 C#6:1/4 E6 C#6 A5, | "
              "F#6:2 E6:1 | C#6:1/2 E6 A6:2, | F#6:1/4 E6 D6 B5 F#5:2, | r:1 E6:1/2 C#6:3/2, | "
              "D6:1/4 E6 F#6 G6 F#6:1/2 D6 B5:1, | C#6:1/4 D6 E6 C#6 A5:1 G6:1 | F#6:3, | r:1 A5:1/2 D6 F#6 C6, |", 'mf')
    f.play(17, "@mp B5:3 | C#6:1/2 D6 E6:2, | A5:3 | r:1 D6:1/2 B5:3/2, | G6:1/2 E6 B5:1 D6:1 | E6:2%2 C#6:1, | "
               "D6:1/4 C#6 D6 E6 F#6:2, | r:1 C6:1/2 A5 F#5:1, | "
               "r:3 | r:1 G6:1/2 E6:3/2, | F6:1/4 E6 C6 A5 C6:2, | D6:1/2 F6 A6:2, | @<f G6:1/4 F6 D6 Bb5 D6:2, | "
               "r:1 E6:1/2 G6 Bb6 G6, | A6:3, | A5:1/4 C#6 E6 G6 A6:2%2 |", 'mp')
    f.play(33, "@f F#6:2 D6:1 | E6:1/2 C#6 A5:2, | r:1 F#6:1/2 D6:3/2, | C#6:1/4 E6 F#6 E6 C#6:2, | D6:1/2 F#6 B6:2 | "
               "A6:1/2 F#6 D6:2, | r:1 B5:1/4 D6 E6 G6 C#6:1 | D6:3, | "
               "@mp r:1 D6:1/2 B5:3/2, | r:3 | G6:1/4 F#6 E6 B5 E6:2%2, | D6:1/2 F#6 A6:2, | F6:1/2 D6 Bb5:2, | "
               "G6:1/2 E6 C6:2, | A5:1/2 D6 F#6:2%1, | r:1 E6:1/2 D6:3/2, |", 'f')
    return p


def meadow():
    p = solo_piece('solo_meadow', solo=['fiddle'])
    f = p.part('fiddle')
    f.play(1, "@mf r:1 *E5 F#5:1/2 E5 D5 A4 | *B4 C#5:1 E5:1/2 C#5 A4:1 | B4:1/2 C#5 D5 F#5 *G5 F#5:1 | E5:3/2 C#5:1/2 A4:1, | "
              "*C#5 D5:1/2 B4 G4 B4 D5 G5 | *G5 F#5:1 D5:1/2 A4 F#4:1 | G4:1/2 B4 E5 G5 F#5 E5 | D5:1/2 E5 D5 B4 C#5:1, | "
              "F#5:1 *G5 A5:1 F#5:1/2 D5 | E5:1/2 C#5 A4 C#5 E5 A5 | B5:1 *A5 F#5:1 D5:1 | C#5:1/2 E5 F#5 E5 C#5:1, | "
              "B4:1/2 D5 G5 F#5 G5 B5 | A5:1/2 G5 E5 C#5 E5 G5 | *G5 F#5:2 E5:1/2 D5 | D5+A4:2 C5:1, |", 'mf')
    f.play(17, "@mp D5+B4:3 | E5+C#5:3, | C#5+A4:2 E5:1 | D5+B4:3, | G5:1/2 F#5 E5 D5 B4 G4 | A4:1/2 C#5 E5 G5 *A5 G5 E5 | "
               "F#5:1 *G5 F#5:1/2 E5 D5:1 | *E5 D5:1/2 C5 A4 F#4 A4 C5, | "
               "Bb4:1/2 D5 F5 D5 Bb4 D5 | C5:1/2 E5 G5 E5 C5 E5 | A4:1/2 C5 F5 A5 F5 C5 | *E5 D5:1 F5:1/2 E5 D5:1, | "
               "@<f G4:1/2 Bb4 D5 G5 D5 Bb4 | C5:1/2 E5 G5 Bb5 G5 E5 | A5:1 G5:1/2 E5 D5:1 | E5:1/2 F#5 G5 A5 B5 C#6 |", 'mp')
    f.play(33, "@f *C#6 D6:2 A5:1 | *B5 A5:1/2 E5 C#5 E5 A5 C#6 | B5:1 F#5:1/2 D5 *E5 F#5:1 | *B5 A5:1/2 F#5 C#5 F#5 A5:1, | "
               "G5:1/2 B5 D6 B5 G5 D5 | F#5:1/2 A5 D6 A5 F#5:1 | G5:1/2 F#5 E5 D5 C#5 E5 | *E5 D5:2 B4:1, | "
               "@mf B4:1/2 D5 G5 D5 F#5:1 | A5:1/2 F#5 C#5:1 E5:1 | G5:1/2 E5 B4 E5 G5 F#5 | *G5 F#5:2 D5:1, | "
               "F5+D5:3 | G5+E5:3 | D5:1/2 F#5 A5:1 *B5 A5:1 | G5:1 *F#5 E5:1 D5:1, |", 'f')
    return p


def beach():
    p = solo_piece('solo_beach', solo=['oboe'])
    o = p.part('oboe', gain=0.5)
    o.play(1, "@mp r:3 | r | F#5:2 D5:1 | E5:2 C#5:1, | r:3 | r:1 A5 F#5 | G5:2 E5:1 | D5:2 E5:1, | "
              "r:3 | E5:1 A5:2 | B5:2 A5:1 | F#5:3, | r:3 | r:1 E5 G5 | F#5:1 D5 A4 | D5:2 C5:1, | "
              "D5:3 | C#5:1 E5:2, | C#5:3 | D5:1 F#5:2, | r:3 | E5:1 G5:2 | F#5:3, | A5:2 F#5:1, | "
              "F5:3 | E5:1 G5:2, | A5:2 F5:1 | D5:3, | r:3 | @<f r:1 G5 Bb5 | A5:3 | E5:3, | "
              "@f r:1 F#5 A5 | C#6:2 A5:1 | B5:1 F#5:2 | E5:3, | r:3 | r:1 D5 F#5 | @>mp B5:1 A5 G5 | F#5:3, | "
              "r:3 | C#5:1 E5:2, | D5:2 B4:1 | D5:3, | F5:2 D5:1 | E5:1 C5 G5 | F#5:3 | @>p E5:2 D5:1, |", 'mp')
    h = p.part('harp', gain=0.0, ring=1.8, arc=0)
    for b in range(1, 49, 2):                                                  # waves: up the beach, and back
        A.arp(h, p.slice(b, 1), 45, [0, 2, 3, 4, 5, 6], v=[(b, 'pp'), (b + 1, 'mf')])
        A.arp(h, p.slice(b + 1, 1), 45, [7, 6, 5, 4, 3, 2], v=[(b + 1, 'mf'), (b + 2, 'pp')], bass=True)
    return p


def bog():
    p = solo_piece('solo_bog', solo=['bassoon'])
    b = p.part('bassoon', gain=1.0)
    b.play(1, "@mf D3:1/2. r A3. r F#3. r | C#3:1/2. r A3. G#3. A3:1, | B2:1/2. r F#3. r D3. r | A2:1/2. C#3. F#3. E3. C#3:1, | "
              "G2:1 *F#3 G3:1 D3:1/2. B2. | A2:1/2. D3. F#3. A3. F#3:1, | E3:1/2. G3. F#3. E3. D#3. E3. | A2:1. r:1 A3:1/2. C#4. | "
              "D4:1 *C#4 D4:1/2. A3. F#3. D3. | C#3:1 E3:1/2. A3. C#4:1, | B3:1/2. A3. F#3. D3. B2:1 | C#3:1/2. r F#3. r A3. r | "
              "G3:1 B3:1/2. D4. B3. G3. | E3:1/2. G3. A3. C#4. E4:1, | D4:1/2. A3. F#3. A3. D3:1, | r:1 D3:1/2. E3. F#3. C4. |", 'mf')
    b.play(17, "@mf G2:2 *C#3 D3:1 | E3:2%2 C#3:1, | A2:1 C#3 F#3 | F#3:1/2. D3. B2:2, | E2:1 B2 G3 | C#3:1/2. E3. G3. A3. G3. E3. | "
               "F#3:2%1 D3:1, | C3:1/2. D3. F#3. A3. C4:1, | "
               "@mp Bb2:1. r:1/2 D3. F3. Bb3. | C3:1. r:1/2 E3. G3. C4. | A2:1/2. C3. F3. A3. C4:1, | D4:1/2. C4. A3. F3. D3:1, | "
               "@<f G2:1/2. r Bb2. r D3. r | C3:1/2. E3. G3. Bb3. C4:1 | A3:1 D4 E4, | C#4:1/2. A3. G3. E3. C#3. A2. |", 'mf')
    b.play(33, "@f D3:1/2. F#3. A3. D4. A3. F#3. | C#3:1/2. E3. A3. C#4. A3. E3. | D3:1/2. F#3. B3. D4. B3. F#3. | "
               "C#3:1/2. F#3. A3. C#4:1 r:1/2 | G2:1 D3:1/2. G3. B3:1, | A3:1/2. F#3. D3:1 r:1 | E3:1/2. G3. B3. G3. C#3. E3. | D3:1 B2:2, | "
               "@mf G2:1/2. r D3. r B3. r | F#3:1/2. E3. C#3. A2. F#2:1, | E2:1 *D#3 E3:1 G3 | F#3:1 D3 A2, | "
               "Bb2:1/2. D3. F3. Bb3. F3. D3. | C3:1/2. E3. G3. C4. G3. E3. | D3:1 A3:1/2. *C#4 D4. r:1 | A2:1/2. r E3. r A2. r |", 'f')
    m = p.part('marimba', gain=2.0)
    A.arp(m, p.slice(1, 8), 50, ['-', 3, '-', 4, 3, '-'], v='mp')
    A.arp(m, p.slice(9, 8), 50, ['-', 4, 3, '-', 5, 4], v='mp')
    m.play(17, "D4:3/ | E4:3/ | C#4:3/ | D4:2/ F#4:1/2 D4 | B3:3/ | C#4:3/ | A3:1/2 D4 F#4 A4 F#4 D4 | r:1/2 C4 r A3 r F#3 |", 'mp')
    A.arp(m, p.slice(25, 8), 50, ['-', 3, 4, '-', 3, 5], v=[(25, 'p'), (32, 'mf')])
    A.arp(m, p.slice(33, 8), 50, [2, 4, 3, 5, 4, 3], v='mf')
    A.arp(m, p.slice(41, 8), 50, ['-', 3, '-', 4, 3, '-'], v='mp')
    w = p.part('bubbles', 'perc', gain=0.0)
    for k in range(1, 49, 4):
        w.hit(k + 1, 2.5, 'logdrumhi', 'p')
        w.hit(k + 3, 1.5, 'logdrum', 'mp')
        w.hit(k + 3, 2, 'logdrumhi', 'p')
    return p


def mountain():
    p = solo_piece('solo_mountain', lufs=-22.0, solo=['violins1'])
    v = p.part('violins1', gain=0.0, soft=.25, wet=2)
    v.play(1, "@p A5:3 | A5:3 | B5:3 | C#6:3, | D6:3 | D6:3 | B5:3 | A5:3, | D6:3 | E6:3 | F#6:3 | E6:3, | D6:3 | C#6:3 | D6:3 | D6:2 C6:1, | "
              "B5:3 | A5:3 | C#6:3 | D6:3, | E6:3 | G6:3 | F#6:3 | F#6:3, | F6:3 | E6:3 | C6:3 | D6:3, | @<mf F6:3 | E6:3 | D6:3 | E6:3, | "
              "@mf F#6:3 | E6:3 | D6:3 | C#6:3, | @>p D6:3 | A5:3 | B5:2 C#6:1 | D6:3, | @p B5:3 | A5:3 | G5:3 | A5:3, | F5:3 | G5:3 | F#5:3 | E5:3, |", 'p')
    v2 = p.part('violins2', gain=-2.0, soft=.25, wet=2, art='trem')
    v2.play(1, "@pp D5:3 | C#5 | D5 | E5, | F#5 | F#5 | G5 | D5, | F#5 | A5 | B5 | A5, | F#5 | G5 | A5 | F#5, | "
               "D5:3 | E5 | E5 | F#5, | G5 | A5 | A5 | C6, | D5 | G5 | F5 | A5, | @<p Bb5 | G5 | A5 | G5, | "
               "@p D6:3 | A5 | F#5 | E5, | F#5 | F#5 | G5 | F#5, | @pp D5 | C#5 | B4 | D5, | D5 | C5 | D5 | D5, |", 'pp')
    g = p.part('glock', gain=3.0, wet=1.5, ring=3, arc=0)
    g.play(1, "@mf F#7:1/3 D7 A6 F#6:2 | r:3 | r:2 D7:1/3 B6 F#6 | r:3 | r:1 B6 D7 | A6:3 | r:1 G6:1/3 B6 E7 D7:1 | r:3 | "
              "A6:2 B6:1 | C#7:2 E7:1 | r:3 | r:1 A6:1/3 E6 C#6 r:1 | D7:3 | r:1 E7:1/3 C#7 A6 G6:1 | F#6:3 | r:1 A6 C7 | "
              "B6:1/3 G6 D6 B5:2 | r:3 | r:1 C#7:1/3 A6 F#6 E6:1 | r:3 | r:1 E7 D7 | C#7:3 | r:1 F#6:1/3 A6 C#7 D7:1 | C7:3 | "
              "r:1 D7:1/3 A6 F6 D6:1 | r:3 | r:1 C7:1/3 A6 F6 C6:1 | r:3 | @<f Bb6:1 C7 D7 | G7:3 | D7:1 E7 F#7 | A7:3 | "
              "@f F#7:1/3 D7 A6 F#6 A6 D7 F#7:1 | E7:1/3 C#7 A6 E6:2 | D7:1/3 B6 F#6 D6 F#6 B6 D7:1 | C#7:3 | @>mf r:1 B6 F#7 | D7:3 | r:3 | r:1 B6:1/3 F#6 D6 r:1 | "
              "@mp D7:3 | r:1 C#7 A6 | r:3 | A6:1/3 D7 F#7 A7:2 | F7:1/3 D7 Bb6 F6:2 | G7:1/3 E7 C7 G6:2 | A7:1/3 F#7 D7 A6:2 | r:3 |", 'mf')
    x = p.part('ice', 'perc', gain=-2.0, wet=2)
    for b in (1, 9, 17, 25, 33, 41):
        x.hit(b, 0, 'triangle', 'mp')
    x.hit(33, 0, 'belltree', 'mp')
    x.hit(17, 0, 'chimes', 'p')
    return p


def dark():
    p = solo_piece('solo_dark', solo=['solocello'])
    c = p.part('solocello', gain=1.0)
    c.play(1, "@mf r:1 A3 F#3 | E3:3, | r:1 F#3 B3 | A3:3, | B3:2 F#3:1 | A3:2 D3:1, | G3:1 F#3 E3 | D3:2 C#3:1, | "
              "r:1 D3 F#3 | A3:2 C#4:1 | D4:2 B3:1 | A3:3, | r:1 G3 B3 | C#4:2 A3:1 | F#3:3 | F#3:2 C3:1, | "
              "@mp D3:3 | C#3:1 E3 A3, | C#4:3 | B3:1 F#3 D3, | E3:3 | G3:2 E3:1 | F#3:3 | D4:1 C4 A3, | "
              "@mf Bb3:3 | G3:1 C4 E4, | C4:2 A3:1 | F3:3, | @<f G3:1 Bb3 D4 | E4:2 C4:1 | D4:3 | C#4:3, | "
              "@f D4:1 A3 F#3 | E4:2 C#4:1 | F#4:2 D4:1 | C#4:3, | @>mf B3:1 D4 F#4 | D4:2 A3:1 | B3:2 G3:1 | F#3:3, | "
              "@mp r:1 G3 D3 | E3:3, | r:1 B2 G3 | F#3:3, | F3:2 D3:1 | E3:2 G3:1 | F#3:3 | @>p E3:2 D3:1, |", 'mf')
    k = p.part('clarinet', gain=-1.0, wet=1)
    k.play(1, "@p F#3:3~ | F#3:1/2 E3:5/2, | r:3 | r:1 E3:1/2 F#3 A3 E3, | D3:3 | r:3 | r:1/2 E3 F#3 G3 B3 G3 | G3:2 E3:1, | "
              "r:3 | r:1 E3:1/2 A3 C#4 E4 | F#4:2 D4:1 | E4:3, | r:3 | r:1/2 E3 G3 A3 G3 E3, | D3:3 | r:3 |", 'p')
    k.play(17, "@p G4:3%2 | E4:3, | r:1 E4:1/2 C#4 A3 F#3 | D3:3, | r:1 G3:1/2 B3 E4 G4 | E4:3%2 | D4:1/2 C#4 A3 F#3 D3:1, | F#3:3%1 | "
               "F4:3 | E4:3, | r:1 C4:1/2 A3 F3 E3 | D3:3, | @<mf D4:3 | Bb3:3 | A3:2 G3:1 | E3:1/2 G3 A3 C#4 E4 G4, | "
               "@mf F#4:3 | A3:1/2 C#4 E4 C#4 A3:1, | D4:3 | r:1 E4:1/2 C#4 A3:1, | @>p B3:3 | F#3:3 | E3:3 | D3:3, | "
               "r:3 | r:1 A3:1/2 F#3 E3:1 | D3:3%1 | r:3 | F3:3 | G3:3 | A3:2 F#3:1 | G3:2 E3:1, |", 'p')
    d = p.part('depth', 'perc', gain=-3.0, wet=3)
    for b in (1, 17, 33):
        d.hit(b, 0, 'tamtam', 'pp')
    return p


def score(name='explore'):
    every = [pencil, color, forest, meadow, beach, bog, mountain, dark]
    if name == 'explore':
        return [f() for f in every]
    return [f() for f in every if f.__name__ == name.split('_')[-1]]
