"""Flight: the colour song with the whole sky under it.

The melody is augmented to a broad 4/4 (tune.broad). Horns and celli have the first half, violins
in octaves the second, then the air goes quiet above the clouds (B flat, F, G minor, C), and
everything returns at once with the horns in canon. Echoes in the trumpets are the call of colour.
The bass never stops moving: 3+3+2, like wings.
"""
from engine import arrange as A
from engine.pitch import note_to_midi
from engine.score import Line, Note, Piece, dyn
from engine.theory import scale_notes, voice_lead

from .tune import broad

CHORDS = ('D | C/D | G/D | A7sus4/D | '
          'D | D/F# | Gmaj9 | Em7 A7sus4 | D/F# | Bm7 | Em9 | Am7 D7 | '
          'Gmaj7 | A9sus4 A7 | F#m7 | Bm7 Bm/A | G | D/F# | Gm6 A7 | D D/C | '
          'Bbmaj7 | F/A | Gm7 | C Am7 | '
          'D | D/F# | G | Em7 A7sus4 | Bb | C | D | A7sus4 |')


def swirl(part, bar, lo, scale, v0='mf', v1='mf', gain=0.0, fig=None):
    """A bar of semiquavers, an octave of the scale up and down again: the wind."""
    s = scale_notes(scale[0], scale[1], lo, lo + 26)
    B = part.piece.beats
    fig = fig or [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0, 1]
    ln = Line(v0)
    t = (bar - 1) * B
    ln.pts = [(-1e9, dyn(v0)), (t, dyn(v0)), (t + B, dyn(v1))]
    for i, k in enumerate(fig):
        ln.notes.append(Note(t + i * B / len(fig), B / len(fig), s[k], gain=gain))
    part.lines.append(ln)


def wings(part, seq, voices, v, art='spic', gain=0.0):
    """Quavers falling through the chord in groups of 3+3+2."""
    fig, acc = (2, 1, 0, 2, 1, 0, 2, 1), (1, 0, 0, 1, 0, 0, 1, 0)
    out = []
    for (t, d, c), vo in zip(seq, voices):
        for i in range(int(d * 2)):
            j = int(round((t * 2 + i) % 8))
            out.append((t + i / 2, 0.5, vo[fig[j]], dict(art=art, acc=acc[j], gain=gain + (0 if acc[j] else -1.5))))
    part.line(out, A.points(part.piece, v))


def pump(part, bars, v, tr=0, gain=0.0):
    """Bass in 3+3+2. bars: one or two notes per bar (changes on beat 3)."""
    out = []
    for i, b in enumerate(bars.split('|')):
        n = [note_to_midi(x) + tr for x in b.split()]
        if not n:
            continue
        t = i * 4
        rh = [(0, 1.5, n[0]), (1.5, 1.5 if len(n) == 1 else 0.5, n[0])]
        rh += [(3, 1, n[0])] if len(n) == 1 else [(2, 1.5, n[1]), (3.5, .5, n[1])]
        out += [(t + a, d, m, dict(det=True, acc=0.6 if a == 0 else 0, gain=gain)) for a, d, m in rh]
    part.line(out, A.points(part.piece, v))


def score():
    p = Piece('flight', bpm=102.4, beats=4, bars=32, room='grand', wet=-1.0, comp=(1.8, -1.0), arc=1.5, lead=-1.0,
              levels=[(1, -1), (4, -.5), (5, 0), (12, .5), (13, 1), (20, .5), (21, -1), (24, 0), (25, 2), (31, 2.5), (32, 1), (33, -1)],
              key=[(1, ('D', 'major')), (12.5, ('D', 'mixo')), (13, ('D', 'major')), (21, ('F', 'major')), (25, ('D', 'major')),
                   (29, ('F', 'major')), (31, ('D', 'major'))],
              solo=['horns', 'violins1'],
              tune=[(1, ['horns', 'trombones']), (5, ['horns', 'celli_tune', 'trombone_tune']), (13, ['violins1', 'violins2_tune', 'flutes_tune'], -1.5),
                    (21, ['flute', 'glock']), (25, ['violins1', 'violins2_tune', 'trumpets', 'flutes_tune'], -1.5)])
    H = p.chords(CHORDS)
    D, Dm, F = ('D', 'major'), ('D', 'mixo'), ('F', 'major')

    # ---- the tune ----------------------------------------------------------------------
    hn = p.part('horns', gain=3.5)
    hn.play(1, "@f D4:1 A4:3 | G4:1 E4:3 | D4:1 B4:3 | @<ff A4:4, |", 'f')
    hn.play(5, '@f ' + broad(1, 4).replace('E4:4', 'E4:4,') + ' ' + broad(5, 7) + ' @<ff A4:4, |', 'f')
    hn.play(13, "@f G4:2 F#4:1 E4 | E4 F#4 G4:2, | C#4:1 E4 A4:2 | F#4:1 B4 A4 F#4, | B4:2 G4 | F#4:2 A4 | G4:1 Bb4 A4:2 | "
                "@<ff F#4:1 A4 D5:2, |", 'f')
    hn.play(21, "@p D4:4 | C4:4 | D4:4 | @<f E4:2 G4, | "
                "@ff r:2 D4:3/2 E4:1/2 | F#4:2 A4 | D5:2 B4 | G4:2 A4, | F4:1 Bb4 D5:2 | G4:1 C5 E5:2 | F#4:1 A4 D5:2 | "
                "@>f D4:1' E4' F#4' A4' |", 'p')
    ct = p.part('celli_tune', 'celli', gain=1.0)
    ct.play(5, '@f ' + broad(1, 7) + ' @<ff A4:4, |', 'f', tr=0)
    tt = p.part('trombone_tune', 'trombones', gain=-4.0)
    tt.play(9, '@mf ' + broad(5, 7) + ' @<f A4:4, |', 'mf', tr=-12)

    v1 = p.part('violins1', gain=4.0)
    for b, lo in ((1, 74), (2, 76), (3, 74), (4, 73), (5, 74), (6, 74), (7, 71), (9, 74), (10, 74), (11, 71)):
        swirl(v1, b, lo, ('D', 'mixo') if b == 2 else D, 'mf', 'mf', gain=-6)
    v1.play(8, "@mf r:1/2 G5 B5 G5 A5 D6 A5 E6, |", 'mf', gain=-5)
    A.run(v1, 12, 0, 4, 57, 83, Dm, 'mf', 'ff', gain=-3)
    song2 = ('@ff B5:3/2 C#6:1/2 D6:2 | E6:3/2 D6:1/2 B5:2, | A5:3 F#5:1 | B5:4, | '
             'G5:3/2 A5:1/2 B5:2 | A5:3/2 F#5:1/2 D5:2, | E5:3/2 F#5:1/2 E5:2 | @>mf D5:4, |')
    v1.play(13, song2, 'ff')
    final = ('@ff D6:3/2 E6:1/2 F#6:2 | A6:3 F#6:1 | B5:3/2 A5:1/2 G5:2 | E6:4, | '
             'D6:3/2 C6:1/2 D6:1 F6 | E6:3/2 D6:1/2 E6:1 G6 | A6:4 | ')
    down = "@>mf G5:1/4 F#5 E5 D5 C#5 B4 A4 G4 F#4 E4 D4 C#4 B3 A3 G3 A3 |"
    top = final.replace('A6:3 F#6:1', 'F#6:3 D6:1').replace('A6:4', 'F#6:4')      # violins a third under the flutes up there
    v1.play(25, top + "@>mf G6:1/4 F#6 E6 D6 C#6 B5 A5 G5 F#5 E5 D5 C#5 B4 A4 G4 A4 |", 'ff')
    v2t = p.part('violins2_tune', 'violins2', gain=2.0)
    v2t.play(13, song2, 'ff', tr=-12)
    v2t.play(25, final, 'ff', tr=-12)
    v2t.play(32, down, 'ff')
    ft = p.part('flutes_tune', 'flutes', gain=0.0)
    ft.play(13, song2.replace('D5:4', 'D6:4'), 'ff', tr=0)
    ft.play(25, final.replace('B5:3/2 A5:1/2 G5:2', 'B6:3/2 A6:1/2 G6:2') + 'r:4 |', 'ff', tr=0)
    tp = p.part('trumpets', gain=-0.5)
    tp.play(8, "@f r:2 D5:1/2' E5' F#5' A5' |", 'f')
    tp.play(12, "@f r:2 D5:1/2' E5' F#5' A5' |", 'f')
    tp.play(16, "@mf r:2 D4+F#4:1/2. r D4+F#4:1/2. D4+F#4. | r:4 | r | r:2 @f C#4+E4+G4:2 | @f D4+F#4+A4:2 D4+F#4+A4:1/2. r:1 D4+F#4+A4:1/2. |", 'mf')
    tp.play(25, "@ff D5:3/2 E5:1/2 F#5:2 | A5:3 F#5:1 | B4:3/2 A4:1/2 G4:2 | E5:4, | D5:3/2 C5:1/2 D5:1 F5 | E5:3/2 D5:1/2 E5:1 G5 | "
                "@>f F#5+A5:4, | r:4 |", 'ff')

    # ---- harmony ------------------------------------------------------------------------
    hm, vm = A.melody_of(p, 'horns'), A.melody_of(p, 'violins2_tune')
    dy = [(1, 'mf'), (5, 'f'), (12, 'f'), (13, 'f'), (20.9, 'f'), (21, 'p'), (24, 'mf'), (25, 'ff'), (31.5, 'ff'), (33, 'mf')]
    va, v2 = p.part('violas', gain=1.0), p.part('violins2', gain=0.0)
    vo = voice_lead(H[:-1] + H[-1:], 3, 55, 76, centre=65, spread=7, avoid=[hm])
    part_of = lambda a, b: ([h for h in H if (a - 1) * 4 <= h[0] < (b - 1) * 4],                     # noqa: E731
                            [v for h, v in zip(H, vo) if (a - 1) * 4 <= h[0] < (b - 1) * 4])
    for a, b in ((1, 21), (25, 33)):
        wings(va, *part_of(a, b), dy, gain=2.0)
    wings(v2, *part_of(1, 13), dy, gain=0.0)
    vh = p.part('violas_hold', 'violas', gain=-1.0)
    A.pad(p, [vh, vh], p.slice(13, 8), 57, 74, v=dy, avoid=[hm, vm], centre=65)
    A.pad(p, [vh, vh], p.slice(25, 8), 57, 74, v=dy, avoid=[hm], centre=66)

    vc, cb = p.part('celli', gain=1.5), p.part('basses', gain=2.0)
    bass = ("D2 | D2 | D2 | D2 | D2 | F#2 | G2 | E2 A2 | F#2 | B2 | E2 | A2 D3 | "
            "G2 | A2 | F#2 | B2 A2 | G2 | F#2 | G2 A2 | D3 C3 | | | | | "
            "D2 | F#2 | G2 | E2 A2 | Bb2 | C3 | D3 | D2 A2 |")
    pump(vc, bass, dy)
    pump(cb, bass.replace('D2', 'D3').replace('E2', 'E3'), dy, tr=-12)
    for x, o in ((vc, 0), (cb, -12)):
        x.play(21, "@p Bb2:4 | A2:4 | G2:4 | @<f C3:2 A2:2, |", 'p', tr=o)

    tb, tu = p.part('trombones', gain=-1.5), p.part('tuba', gain=-1.0)
    tb.play(1, "@mf D3+A3:4 | C3+G3:4 | D3+B3:4 | @<f D3+A3:4, |", 'mf')
    tb.play(5, "@mf r:4 | D3+A3:4 | B2+D3:4 | E3+G3:2 D3+A3, |", 'mf', gain=-2)
    tb.play(13, "@f B2+D3+G3:4 | A2+E3+G3:4 | C#3+E3+A3:4 | D3+F#3+B3:2 D3+F#3+B3, | B2+D3+G3:4 | D3+F#3+A3:4 | Bb2+D3+G3:2 A2+C#3+G3, | "
                "@>mf A2+D3+F#3:4, |", 'f')
    tb.play(24, "@p G2+C3+E3:4 | @ff A2+D3+F#3:4 | D3+F#3+A3:4 | B2+D3+G3:4 | B2+E3+G3:2 A2+D3+G3, | Bb2+D3+F3:4 | C3+E3+G3:4 | "
                "@>f D3+F#3+A3:4 | @>mf D3+E3+A3:4, |", 'p')
    tu.play(5, "@mf D2:4 | F#2 | G2 | E2:2 A1, | F#2:4 | B1 | E2 | A1:2 D2, |", 'mf', gain=-2)
    tu.play(13, "@f G2:4 | A2 | F#2 | B1:2 A1, | G2:4 | F#2 | G2:2 A2 | @>mf D2:2 C2, |", 'f')
    tu.play(25, "@ff D2:4 | F#2 | G2 | E2:2 A1, | Bb1:4 | C2 | D2 | @>mf D2:2 A1, |", 'ff')

    # ---- air: woodwind, harp, bells --------------------------------------------------------
    fl, pc, cl, ob = p.part('flutes', gain=1.0), p.part('piccolo', gain=1.0), p.part('clarinets', gain=0.0), p.part('oboe', gain=0.0)
    for b, lo in ((1, 74), (3, 74), (5, 81), (7, 83), (9, 81), (11, 83)):
        swirl(fl, b, lo, D, 'mf', 'f', gain=-1)
    for b, lo in ((2, 72), (4, 69), (6, 69), (10, 71)):
        swirl(cl, b, lo, Dm if b == 2 else D, 'mf', 'f', gain=0)
    A.run(fl, 4, 2, 2, 79, 93, D, 'mf', 'ff')
    A.run(pc, 4, 2, 2, 86, 98, D, 'mf', 'f')
    A.run(fl, 12, 2, 2, 78, 95, Dm, 'mf', 'ff')
    A.run(cl, 12, 1, 3, 62, 83, Dm, 'mf', 'ff')
    ob.play(5, "r:4 | r:2 F#5:1/2 A5 F#5 D5 | D5:4 | r:1 E5:1/2 F#5 G5 A5 B5 D6, | A5:4 | r:2 F#5:1/2 B5 A5 F#5 | G5:4 | E5:2 F#5:2, |", 'f')
    for b, lo, sc in ((14, 73, D), (16, 71, D), (18, 69, D)):
        swirl(cl, b, lo, sc, 'mf', 'f', gain=-1)
    cl.play(20, "@f r:1 D5:1/2 F#5 A5 D6 C6 A5 |", 'f')
    pc.play(16, "@f r:2 F#6:1/4 G6 A6 B6 C#7 D7 C#7 B6, | r:4 | r | r | r:1 D6:1/4 E6 F#6 G6 A6 B6 C#7 D7 D7:1 |", 'f')
    for b, lo, sc in ((25, 74, D), (26, 74, D), (27, 71, D), (28, 76, D), (29, 70, F), (30, 72, F), (31, 74, D)):
        swirl(cl, b, lo, sc, 'f', 'f', gain=0)
    for b, lo in ((26, 86), (28, 83), (31, 86)):
        swirl(pc, b, lo, D, 'f', 'f', gain=-1)
    # above the clouds
    solo = p.part('flute', gain=3.5, wet=2)
    solo.play(21, "@mp F5:3/2 G5:1/2 A5:2 | C6:3 A5:1, | Bb5:3/2 C6:1/2 D6:2 | @<f E6:2 G6:2 |", 'mp')
    gl = p.part('glock', gain=3.0, ring=3.0, wet=1, arc=0)
    gl.play(21, "@mp F6:3/2 G6:1/2 A6:2 | C7:3 A6:1 | Bb6:3/2 C7:1/2 D7:2 | @<f E7:2 G7:2 | @f D7:4 | A7:4 | r | r | D7:3 F7:1 | E7:3 G7:1 | F#7:1/2 A6 D7 F#7 A7:2 | r:4 |", 'mp')
    gl.play(13, "@mf B6:3/2 C#7:1/2 D7:2 | E7:4 | r | F#7:4 | r | r | r | D7:4 |", 'mf')
    hp = p.part('harp', gain=8.0, ring='chord')
    A.arp(hp, p.slice(21, 4), 41, [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 3], step=.25, v=[(21, 'mp'), (23, 'mp'), (25, 'f')])
    A.gliss(hp, 4, 2, 2, 50, 93, D, 'mf', 'ff')
    A.gliss(hp, 12, 2, 2, 45, 95, Dm, 'mf', 'ff')
    A.gliss(hp, 20, 2, 2, 94, 46, F, 'f', 'p')
    A.gliss(hp, 24, 2, 2, 48, 98, ('C', 'lydian'), 'mf', 'ff')
    A.gliss(hp, 28, 2, 2, 52, 86, D, 'mf', 'f')
    A.gliss(hp, 30, 2, 2, 48, 98, ('C', 'lydian'), 'mf', 'ff')
    for b in (5, 13, 25, 29, 30, 31):
        hp.play(b, {5: 'D2+D3+A3+D4', 13: 'G2+D3+B3+G4', 25: 'D2+D3+A3+F#4', 29: 'Bb2+F3+D4+F4', 30: 'C3+G3+E4+G4', 31: 'D2+D3+A3+F#4'}[b] + ':4 |', 'f')
    sil = p.part('violins1_silk', 'violins1', gain=-1.0, soft=.2, wet=2)
    sil.play(21, "@p D5+F5:4 | C5+F5:4 | Bb4+F5:4 | @<f C5+G5:4 |", 'p', art='trem')
    sil2 = p.part('violas_silk', 'violas', gain=-1.0, soft=.2, wet=2)
    sil2.play(21, "@p F4+A4:4 | F4+A4:4 | D4+G4:4 | @<f E4+G4:4 |", 'p')
    ob.play(21, "r:4 | r:2 @mp F5:1/2 A5 C6 F5, | G5:4 | @<f G5:2 C6:2, |", 'mp')

    # ---- the engine room ---------------------------------------------------------------------
    t = p.part('timpani', gain=0.0)
    t.play(1, "@f D3:1 r:1/2 D3:1/2 r:1 D3:1/2 D3 | D3:1 r:3 | D3:1 r:1/2 D3:1/2 r:1 D3:1/2 D3 | @mf A2:2 @<ff A2:2/ | "
              "@f D3:1 r:3 | r:3 A2:1/2 A2 | G2:1 r:3 | E3:1 r:1 A2:1 A2:1/2 A2 | F#3:1 r:3 | B2:1 r:2 F#3:1 | E3:1 r:3 | @mf A2:2/ @<ff D3:2/ | "
              "@ff G2:1 r:2 D3:1 | A2:1 r:2 A2:1/2 A2 | F#3:1 r:3 | B2:1 r:1 A2:1 A2:1/2 A2 | G2:1 r:3 | F#3:1 r:3 | @f G2:1 r A2 A2:1/2 A2 | "
              "@ff D3:1 r:1/2 D3 C3:1 r:1 | r:4 | r | r | @p C3:2/ @<ff A2:2/ | "
              "@ff D3:1 r:1/2 D3 r:1 D3:1/2 D3 | F#3:1 r:2 A2:1 | G2:1 r:2 D3:1 | E3:1 r A2 A2:1/2 A2 | Bb2:1 r:1/2 Bb2 r:1 Bb2:1/2 Bb2 | "
              "C3:1 r:1/2 C3 r:1 C3:1/2 C3 | @fff D3:1 r:1/2 A2 D3:1 A2:1/2 A2 | @>mf D3:2/ A2:1 A2:1/2 A2 |", 'f')
    q = p.part('drums', 'perc', seat='snare', gain=0.0)
    for b in list(range(1, 21)) + list(range(25, 32)):
        q.pattern(b, 'x--.o.x-o-x-.oo-' if b % 4 else 'x--.o.x-xoxoxxxX', 'snare', 0.25, gain=-7 if b < 13 else -5, scale=.9)
    q.roll(24, 0, 4, 'snare', 'pp', 'f', gain=-4)
    bd = p.part('bassdrum', 'perc', seat='bassdrum', gain=-1.0)
    for b in list(range(1, 21)) + list(range(25, 33)):
        bd.hit(b, 0, 'bassdrum', 'f' if b % 4 == 1 else 'mf')
        if b % 2 == 0:
            bd.hit(b, 2.5, 'bassdrum', 'mp')
    bd.roll(24, 1, 3, 'bassdrum', 'pp', 'f', gain=-3)
    c = p.part('cymbals', 'perc', seat='cymbal', gain=1.0)
    for b, k, v in ((5, 'swell', 'f'), (13, 'swell', 'f'), (17, 'swell_short', 'mf'), (25, 'swell_long', 'ff'), (29, 'swell_short', 'f'), (31, 'swell_short', 'f'), (1, 'swell_short', 'f')):
        c.swell(b, 0, k, v, gain=-2)
    for b, v in ((1, 'mf'), (5, 'f'), (13, 'ff'), (17, 'f'), (20, 'f'), (25, 'fff'), (29, 'ff'), (30, 'f'), (31, 'fff')):
        c.hit(b, 0, 'crash', v)
    c.hit(25, 0, 'clash', 'ff', gain=-2)
    c.hit(21, 0, 'cymbal', 'p')
    m = p.part('metal', 'perc', gain=1.0)
    for b in (13, 14, 15, 16, 17, 18, 19, 25, 26, 27, 28, 29, 30, 31):
        m.pattern(b, '-x-x-x-x', 'tamb', 0.5, gain=-3)
    m.hit(21, 0, 'triangle', 'mf')
    m.hit(23, 0, 'triangle', 'mf')
    m.hit(21, 0, 'belltree', 'mp')
    m.roll(24, 0, 4, 'triangle', 'pp', 'mf', gain=-3)
    return p
