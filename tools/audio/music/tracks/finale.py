"""Up to the nose! The flight again, but the engine is running hot.

Sixteenths in the strings never stop. Horns and trumpets have the song in D, a ladder of trills
(this is what tickling sounds like) lifts it a minor third, F major takes the second half; then the
machine answers with Hr. Graa's notes, and everybody climbs, semitone by semitone, to a sneeze that
does not come yet, because this is a loop.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead

from .flight import swirl
from .tune import broad

D, F, HD = ('D', 'major'), ('F', 'major'), ('D', 'harm')


def motor(part, seq, voices, v, fig=(0, 1, 2, 1, 3, 1, 2, 1), gain=0.0, step=.25):
    """Spiccato sixteenths through a chord, accents in 3+3+2 quavers."""
    out = []
    for (t, d, c), vo in zip(seq, voices):
        vo = list(vo) + [vo[0] + 12]
        for i in range(int(round(d / step))):
            j = int(round((t % 4) / step)) + i
            acc = 1.0 if j in (0, 6, 12) else 0.0
            out.append((t + i * step, step, vo[fig[i % len(fig)]], dict(art='spic', acc=acc, gain=gain + (0 if acc else -2.0 if i % 2 else -1.0))))
    part.line(out, A.points(part.piece, v))


def tickle(part, bar, notes, v0, v1, gain=0.0):
    """One bar per note: a trill that wants to become a sneeze."""
    part.play(bar, f'@{v0} ' + ' | '.join(f"{n}:3%2 {n}:1/4 {n} {n} {n}" for n in notes[:-1]) + f" | @<{v1} {notes[-1]}:4%2 |", v0, gain=gain)


def score():
    p = Piece('finale', bpm=128, beats=4, bars=32, room='grand', wet=-1.5, arc=1.2, comp=(1.8, 0.0), lead=-1.0,
              levels=[(1, 0), (4, 0), (5, -1.5), (12, -.5), (12.9, 0), (13, -5), (14, -4), (16.9, .5), (17, 1), (24.9, 0), (25, -2), (28.9, -1), (29, -6), (31, -4), (32.95, 1), (33, 0)],
              key=[(1, D), (13, ('Bb', 'major')), (15, ('Db', 'major')), (17, F), (25, HD), (29, D)], solo=['horns'],
              tune=[(1, ['trumpets', 'horns']), (5, ['horns', 'trumpets', 'trombones_tune']), (13, ['flutes', 'violins1', 'piccolo', 'clarinets'], -2),
                    (17, ['violins1', 'violins2_tune', 'trumpets', 'flutes']), (25, ['trombones', 'horns', 'trumpets'], 0),
                    (29, ['violins1', 'flutes', 'horns', 'trumpets'], -1)])
    H = p.chords('D | C/D | Bb/D | A7sus4:2 A7:2 | '
                 'D | Bm7 | Gmaj7 | A7sus4:2 A7:2 | D/F# | G | Em7 | A7 | '
                 'Bb | C | Db | C7 | '
                 'Bb | C | Am7 | Dm7 | Gm7 | F/C | C7sus4:2 C7:2 | F:2 A7/E:2 | '
                 'Dm | Dm/C | Bb:2 Bdim:2 | A7 | '
                 'Bb | B7 | C7 | A7/C# |')

    # ---- the engine --------------------------------------------------------------------------
    va, v2 = p.part('violas', gain=2.0), p.part('violins2', gain=1.0)
    vo = voice_lead(H, 3, 55, 72, centre=62, spread=8)
    dy = [(1, 'f'), (4, 'f'), (5, 'mf'), (12.9, 'f'), (13, 'mf'), (16.9, 'ff'), (17, 'f'), (24.9, 'f'), (25, 'mf'), (28.9, 'f'), (29, 'mf'), (32.9, 'ff')]
    motor(va, H, vo, dy)
    own = [i for i, h in enumerate(H) if not 64 <= h[0] < 96]                                         # bars 17-24: they have the tune
    motor(v2, [H[i] for i in own], [vo[i] for i in own], dy, fig=(2, 1, 3, 1, 2, 1, 0, 1), gain=-1)
    vc, cb, tu = p.part('celli', art='spic', gain=2.0), p.part('basses', art='spic', gain=2.5), p.part('tuba', gain=0.0)
    bass, low = [], []
    for t, d, c in H:
        r = 33 + (c.bass - 9) % 12
        for i in range(int(d * 2)):
            j = int(round((t % 4) * 2)) + i
            acc = float(j in (0, 3, 6))
            bass.append((t + i / 2, .5, r + (12 if j in (2, 5) else 0), dict(art='spic', acc=acc, gain=0 if acc else -1.5)))
        for a, l in ((0, 1.5), (1.5, 1.5), (3, 1)):
            if d == 4:
                low.append((t + a, l, r, dict(det=True, acc=.5)))
        if d == 2:
            low.append((t, 2, r, dict(det=True, acc=.5)))
    pts = A.points(p, dy)
    cb.line(bass, pts)
    vc.line([(a, b, c + 12, e) for a, b, c, e in bass], pts)
    tu.line(low, pts)
    q = p.part('taiko', 'perc', seat='bassdrum', gain=1.0)
    for b in range(1, 33):
        for k, v in ((0, 'f'), (1.5, 'mf'), (3, 'mf')):
            q.hit(b, k, 'bigdrum', v)
        if b % 4 == 0:
            for k in (2, 2.5, 3.5):
                q.hit(b, k, 'bigdrum', 'mf')
        q.hit(b, 0, 'bassdrum', 'mf')
    s = p.part('snare', 'perc', seat='snare', gain=-1.0)
    for b in range(1, 33):
        s.pattern(b, {0: 'X-oxooX-xxXxxxXX', 1: 'X-ooo.X-o.oox-o.', 2: 'x-ooo.X-o.oox-xo', 3: 'X-ooo.X-o.oox-o.'}[b % 4], 'snare', .25, gain=-7)
    s.roll(16, 0, 4, 'snare', 'p', 'ff', gain=-5)
    s.roll(31, 0, 8, 'snare', 'p', 'ff', gain=-5)
    m = p.part('metal', 'perc', gain=0.0)
    for b in range(1, 33):
        m.pattern(b, 'x-xox-xo' if 5 <= b < 25 else 'o-o-o-o-', 'tamb', .5, gain=-3)
    t = p.part('timpani', gain=1.0)
    beat = lambda n, f='': f"{n}:1 r:1/2 {n} r:1 {n}"                                              # noqa: E731
    fill = lambda n: f"{n}:1 r:1/2 {n} {n}:1/4 {n} {n} {n} {n}:1/2 {n}"                                # noqa: E731
    t.play(1, '@f ' + ' | '.join([beat('D3'), beat('D3'), beat('D3'), fill('A2'), beat('D3'), beat('B2'), beat('G2'), fill('A2'), beat('F#3'), beat('G2'), beat('E3'), fill('A2'),
                                 beat('Bb2'), beat('C3'), beat('C#3'), '@mf C3:4/ @ff', beat('Bb2'), beat('C3'), beat('A2'), beat('D3'), beat('G2'), beat('C3'), fill('C3'),
                                 'F3:1 r A2:1 A2:1/2 A2', beat('D3'), beat('C3'), 'Bb2:1 r B2:1 r', fill('A2'), beat('Bb2'), beat('B2'), '@mp C3:4/', '@<ff C#3:2/ A2:2/']) + ' |', 'f')

    # ---- 1-12: the call, and the song --------------------------------------------------------------
    hn, tp, tt = p.part('horns', gain=4.0), p.part('trumpets', gain=1.5), p.part('trombones_tune', 'trombones', gain=-2.0)
    tp.play(1, "@ff D5:1/2' E5' F#5' A5:5/2 | r:2 G5:1/2' E5' C5' G4' | r:1 F5:1/2' D5' F5:1' Bb5' | A5:2 G5:1/2' E5' C#5' E5' |", 'ff')
    hn.play(1, "@f r:2 D4:1/2' E4' F#4' A4' | G4:3 E4:1/2' G4' | F4:2 D4:1/2' F4' Bb4' D5' | D5:2 C#5:1' A4', |", 'f')
    hn.play(5, '@ff ' + broad(1, 8).replace('E4:4', 'E4:4,').replace('A4:4 |', 'A4:2 A4:1/2\' B4\' C#5\' E5\' |'), 'ff')
    tp.play(5, '@f ' + broad(1, 4).replace('E4:4', 'E4:4,'), 'f', tr=12, gain=-1)
    tt.play(9, '@f ' + broad(5, 7) + ' A4:4, |', 'f', tr=-12)
    tp.play(9, "@f r:1/2 F#4+D5:1/2. F#4+D5:1' r:1/2 A4+D5. A4+D5:1' | r:1/2 B4+D5:1/2. B4+D5:1' r:1/2 G4+D5. G4+D5:1' | "
               "r:1/2 G4+B4:1/2. G4+B4:1' r:1/2 G4+B4. B4+E5:1' | @ff A4:1/3' A4' A4' C#5:1' C#5:1/3' C#5' C#5' E5:1' |", 'f')
    v1 = p.part('violins1', gain=3.0)
    for b, lo in ((1, 74), (3, 70), (5, 74), (7, 71), (9, 74), (10, 71)):
        swirl(v1, b, lo, D if b != 3 else ('Bb', 'lydian'), 'f', 'f', gain=-3)
    v1.play(2, "@f G6:1' E6:1/2' C6' G5:1' E6' |", 'f', gain=-2)
    v1.play(4, "@f D6:1/4' D6' D6' D6' D6' D6' D6' D6' C#6' C#6' C#6' C#6' E6' E6' E6' E6' |", 'f', gain=-3)
    v1.play(6, "@f D6:3 B5:1/2' F#5' |", 'f', gain=-2)
    v1.play(8, "@f D6:2 E6:1/2' C#6' A5' E5' |", 'f', gain=-2)
    v1.play(11, "@f B5:1/2' G5' B5' D6' E6:1' G6' | @<ff E6:1/4 D6 C#6 B5 A5 B5 C#6 D6 E6 D6 C#6 D6 E6 F#6 G6 F#6 |", 'f', gain=-1)
    fl, pc, cl = p.part('flutes', gain=1.0), p.part('piccolo', gain=-1.0), p.part('clarinets', gain=1.0)
    for b, lo, sc in ((2, 72, ('C', 'lydian')), (4, 73, D), (6, 74, D), (8, 73, D), (10, 79, D), (12, 81, D)):
        swirl(fl, b, lo, sc, 'mf', 'ff')
        swirl(cl, b, lo - 12, sc, 'mf', 'ff')
    A.run(pc, 4, 2, 2, 81, 98, D, 'f', 'ff')
    A.run(pc, 12, 2, 2, 81, 101, D, 'f', 'ff')

    # ---- 13-16: tickling, first attempt -------------------------------------------------------------
    tickle(fl, 13, ('Bb5', 'C6', 'Db6', 'E6'), 'mf', 'ff')
    tickle(v1, 13, ('F5', 'G5', 'Ab5', 'Bb5'), 'mf', 'ff')
    tickle(cl, 13, ('D5', 'E5', 'F5', 'G5'), 'mf', 'ff')
    tickle(pc, 15, ('Db7', 'E7'), 'f', 'ff')
    hn.play(13, "@f Bb3:1/2' C4' D4' F4:5/2 | C4:1/2' D4' E4' G4:5/2 | Db4:1/2' Eb4' F4' Ab4:5/2 | @<ff E4:1/2' G4' Bb4' C5' C5:2, |", 'f')
    tb = p.part('trombones', gain=0.0)
    hit = lambda c: f"{c}:3/2^' {c}:3/2^' {c}:1^'"                                                  # noqa: E731
    tb.play(1, '@ff ' + ' | '.join(hit(c) for c in ('D3+F#3+A3', 'C3+E3+G3', 'D3+F3+Bb3', 'D3+E3+A3')) + ' |', 'ff', gain=-2)
    tb.play(13, '@f ' + ' | '.join(hit(c) for c in ('D3+F3+Bb3', 'E3+G3+C4', 'F3+Ab3+Db4')) + " | @<ff E3+Bb3+C4:4, |", 'f')
    tp.play(13, "r:4 | r:4 | r:2 @f Ab4:1/2' Db5' F5' Ab5' | @<ff G5:4, |", 'f')

    # ---- 17-24: the second half, a minor third higher ---------------------------------------------------
    second = ('@ff D6:3/2 E6:1/2 F6:2 | G6:3/2 F6:1/2 D6:2, | C6:3 A5:1 | D6:4, | '
              'Bb5:3/2 C6:1/2 D6:2 | C6:3/2 A5:1/2 F5:2, | G5:3/2 A5:1/2 G5:2 | F5:2 E5:2, |')
    v1.play(17, second, 'ff')
    p.part('violins2_tune', 'violins2', gain=2.0).play(17, second, 'ff', tr=-12)
    tp.play(17, second.replace('| D6:4', '| D6:4'), 'ff', tr=-12)
    fl.play(17, second.replace("F5:2 E5:2,", "F6:2 E6:2,"), 'ff')
    pc.play(20, "@ff r:2 D7:1/4 C7 Bb6 A6 G6 A6 Bb6 C7 | D7:1/2. r r:3 | r:4 | r | r:2 A6:1/4 B6 C#7 D7 E7 C#7 A6 G6 |", 'ff')
    hn.play(17, "@f r:1 F4:1/2 G4 A4:1 Bb4 | C5:2 G4 | r:1 C4:1/2 D4 E4:1 A4 | F4:1/2' A4' D5' F5' D5:2, | "
                "r:1 G4:1/2 A4 Bb4:1 D5 | C5:2 A4 | Bb4:2 G4:1 Bb4 | A4:2 C#5:2, |", 'f')
    tb.play(17, "@f F3+Bb3+D4:4^ | G3+C4+E4:4^ | E3+G3+C4:4^ | F3+A3+D4:4^ | F3+Bb3+D4:4^ | F3+A3+C4:4^ | F3+Bb3+C4:2^ E3+Bb3+C4^ | F3+A3+C4:2^ E3+G3+C#4^ |", 'f')
    for b, lo in ((17, 70), (19, 69), (21, 70), (23, 70)):
        swirl(cl, b, lo, F, 'f', 'f')

    # ---- 25-28: the machine answers ---------------------------------------------------------------------
    tb.play(25, "@ff A3:3/2^ F3:1/2 E3:1 D3 | r:4 | F3:3/2^ D3:1/2 B2:2^ | C#3+G3+A3:4^ |", 'ff')
    hn.play(25, "@ff A4:3/2^ F4:1/2 E4:1 D4 | r:2 D4:1/2' E4' F4' A4' | F4:3/2^ D4:1/2 B3:2^ | r:1 A3:1/2' B3' C#4' E4' A4:1' |", 'ff')
    tp.play(25, "r:4 | @ff r:2 D5:1/2' E5' F5' A5' | r:4 | r:1 A4:1/2' B4' C#5' E5' G5:1' |", 'ff')
    v1.play(25, "@f A5:1/4' A5' A5' A5' F6' F6' F6' F6' E6' E6' E6' E6' D6' D6' D6' D6' | F6:4 | D6:1/4' D6' D6' D6' F6' F6' F6' F6' D6' D6' D6' D6' B5' B5' B5' B5' | "
                "@<ff C#6:1/4 D6 E6 C#6 E6 F6 G6 E6 G6 F6 E6 C#6 Bb5 A5 G5 E5 |", 'f')
    for b in (26, 28):
        swirl(cl, b, 69, HD, 'f', 'ff')
        swirl(fl, b, 81, HD, 'f', 'ff')

    # ---- 29-32: tickling, second attempt -----------------------------------------------------------------
    tickle(fl, 29, ('D6', 'D#6', 'E6', 'G6'), 'mf', 'ff')
    tickle(v1, 29, ('F5', 'F#5', 'G5', 'C#6'), 'mf', 'ff')
    tickle(cl, 29, ('Bb4', 'B4', 'C5', 'E5'), 'mf', 'ff')
    tickle(pc, 31, ('E7', 'G7'), 'f', 'ff')
    hn.play(29, "@f Bb3:1/2' C4' D4' F4:5/2 | B3:1/2' C#4' D#4' F#4:5/2 | C4:1/2' D4' E4' G4:5/2 | @<ff C#4:1/2' E4' G4' A4' C#5' E5' A4:1' |", 'f')
    tb.play(29, '@f ' + ' | '.join(hit(c) for c in ('D3+F3+Bb3', 'D#3+F#3+B3', 'E3+Bb3+C4')) + " | @<ff E3+G3+C#4:4, |", 'f')
    tp.play(30, "r:2 @f F#4:1/2' B4' D#5' F#5' | r:2 G4:1/2' C5' E5' G5' | @<ff A4:1/2' C#5' E5' G5' E5' G5' A5:1' |", 'f')

    # ---- light -------------------------------------------------------------------------------------------
    g, h = p.part('glock', gain=2.0, ring=1.8, arc=0), p.part('harp', gain=4.0, ring='chord')
    g.play(1, "@f D7:1/2 E7 F#7 A7:5/2 | G7:4 | F7:2 D7 | E7:2 C#7 |", 'f')
    g.play(5, "@f D7:4 | F#7 | B7:2 G7 | E7:4 | F#7 | D7 | B7:2 G7 | A7:4 | r:4 | r | r | r | D7:3/2 E7:1/2 F7:2 | G7:4 | C7:3 A6:1 | D7:4 | "
              "Bb6:3/2 C7:1/2 D7:2 | C7:2 F6:2 | G6:2 G6 | F6:2 r:2 |", 'f')
    for b, lo, hi, sc in ((4, 45, 93, D), (8, 45, 93, D), (12, 45, 98, D), (16, 48, 98, F), (24, 45, 93, HD), (28, 93, 45, HD), (32, 37, 97, D)):
        A.gliss(h, b, 2, 2, lo, hi, sc, 'mf', 'ff')
    c = p.part('cymbals', 'perc', gain=1.0)
    for b, v in ((1, 'fff'), (5, 'f'), (9, 'f'), (13, 'f'), (17, 'ff'), (21, 'f'), (25, 'ff'), (29, 'f')):
        c.hit(b, 0, 'crash', v)
    c.hit(1, 0, 'clash', 'ff', gain=-2)
    c.hit(17, 0, 'clash', 'ff', gain=-2)
    for b, k in ((1, 'swell'), (5, 'swell_short'), (9, 'swell_short'), (13, 'swell_short'), (17, 'swell'), (25, 'swell_short')):
        c.swell(b, 0, k, 'f', gain=-1)
    m.roll(31, 0, 8, 'triangle', 'p', 'f', gain=-2)
    m.roll(15, 0, 8, 'triangle', 'p', 'f', gain=-2)
    return p
