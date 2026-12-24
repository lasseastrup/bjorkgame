"""Aah ... aaah ... AAAAAH ... (and then nothing at all, for six tenths of a second)."""
from engine import arrange as A
from engine.score import Line, Note, Piece, dyn


def inhale(part, beat, length, a, b, v0, v1, gain=0.0):
    """A chromatic slide upwards that speeds up: air going the wrong way."""
    n = b - a
    ln = Line(v0)
    ln.pts = [(-1e9, dyn(v0)), (beat, dyn(v0)), (beat + length, dyn(v1))]
    ts = [beat + length * (i / n) ** .7 for i in range(n + 1)]
    for i in range(n):
        ln.notes.append(Note(ts[i], ts[i + 1] - ts[i], a + i, gain=gain))
    part.lines.append(ln)


def score():
    STOP = 11
    p = Piece('sneeze_build', bpm=104, beats=4, bars=3, loop=False, room='hall', wet=-1, tail=0.08, pre=0.03, stop=STOP, arc=0,
              comp=(1.5, 2.0), eq=0.4)
    p.chords('Bbmaj7:3 Bdim7:1 | Bdim7:2 Bb/D:1 C/E:1 | Dm/F:1 Em7b5/G:1 A7:2 |')
    v1, v2, va = p.part('violins1', art='trem', gain=3.0), p.part('violins2', art='trem', gain=2.0), p.part('violas', art='trem', gain=2.0)
    v1.play(1, "@p A5:5/2 r:1/2 @mp B5:1~ | @<f B5:2 @mf D6:1 E6 | F6:1 @<fff G6 G6:1 r |", 'p')
    v2.play(1, "@p D5+F5:5/2 r:1/2 @mp F5+Ab5:1~ | @<f F5+Ab5:2 @mf F5+Bb5:1 G5+C6 | A5+D6:1 @<fff Bb5+E6 C#6+E6:1 r |", 'p')
    va.play(1, "@p Bb3+F4:5/2 r:1/2 @mp B3+D4:1~ | @<f B3+D4:2 @mf D4+Bb4:1 E4+C5 | F4+D5:1 @<fff G4+E5 A4+E5:1 r |", 'p')
    c, b = p.part('celli', art='trem', gain=2.0), p.part('basses', gain=2.0)
    c.play(1, "@p Bb2+D3:5/2 r:1/2 @mp B2+F3:1~ | @<f B2+F3:2 @mf D3+Bb3:1 E3+C4 | F3+D4:1 @<fff G3+E4 A3+G4:1 r |", 'p')
    b.play(1, "@p Bb1:5/2 r:1/2 @mp B1:1~ | @<f B1:2 @mf D2:1 E2 | F2:1 @<fff G2 A2:1 r |", 'p')
    fl, ob, cl, pc = p.part('flutes', gain=2.0), p.part('oboe', gain=0.0), p.part('clarinets', gain=2.0), p.part('piccolo', gain=0.0)
    inhale(fl, 0.5, 2, 69, 81, 'p', 'mf')
    inhale(fl, 3.5, 2.5, 71, 86, 'mp', 'f')
    inhale(fl, 6, 5, 74, 97, 'mf', 'fff')
    inhale(cl, 0.5, 2, 57, 69, 'p', 'mf')
    inhale(cl, 3.5, 2.5, 59, 74, 'mp', 'f')
    inhale(cl, 6, 5, 62, 88, 'mf', 'fff')
    inhale(ob, 6, 5, 65, 88, 'mf', 'ff')
    inhale(pc, 8, 3, 81, 104, 'f', 'fff')
    hn, tp, tb, tu = p.part('horns', gain=2.0), p.part('trumpets', gain=1.0), p.part('trombones', gain=1.0), p.part('tuba', gain=0.0)
    hn.play(1, "r:3 @p D4+F4:1~ | @<mf D4+F4:2 @mf D4+F4:1 E4+G4 | F4+A4:1 @<fff G4+Bb4 A4+C#5:1 r |", 'p')
    tb.play(2, "r:2 @mf D3+F3+Bb3:1 E3+G3+C4 | F3+A3+D4:1 @<fff G3+Bb3+E4 A3+C#4:1 r |", 'mf')
    tu.play(2, "r:2 @mf D2:1 E2 | F2:1 @<fff G2 A2:1 r |", 'mf')
    tp.play(3, "@f D5+F5:1/4' D5+F5' D5+F5' D5+F5' @<fff E5+G5' E5+G5' E5+G5' E5+G5' E5+A5' E5+A5' E5+A5' E5+A5' r:1 |", 'f')
    x, h = p.part('xylo', gain=0.0), p.part('harp', gain=3.0, ring=1)
    inhale(x, 8, 3, 74, 105, 'f', 'fff')
    A.gliss(h, 1, .5, 2, 57, 79, ('Bb', 'lydian'), 'p', 'mf')
    A.gliss(h, 1, 3.5, 2.5, 59, 86, ('C', 'harm'), 'mp', 'f')
    A.gliss(h, 2, 3, 4, 45, 98, ('D', 'major'), 'mf', 'fff')
    t = p.part('timpani', gain=2.0)
    t.play(1, "@pp Bb2:5/2/ r:1/2 @p B2:1/ | @<f B2:2/ @mf D3:1/ E3/ | F3:1/ @<fff G2/ A2/ r |", 'pp')
    q = p.part('rolls', 'perc', seat='bassdrum', gain=1.0)
    q.roll(1, 0, 2.5, 'bassdrum', 'ppp', 'mp')
    q.roll(1, 3, 3, 'bassdrum', 'pp', 'f')
    q.roll(2, 2, 5, 'bassdrum', 'p', 'fff')
    s = p.part('snare', 'perc', seat='snare', gain=-1.0)
    s.roll(1, 3.5, 2.5, 'snare', 'ppp', 'mf', gain=-3)
    s.roll(2, 2, 5, 'snare', 'p', 'fff', gain=-2)
    k = p.part('cymbals', 'perc', gain=1.0)
    k.swell(1, 2.4, 'swell_short', 'p', choke=.05)
    k.swell(3, 2.9, 'swell_long', 'fff', choke=.05)
    k.roll(2, 2, 5, 'triangle', 'pp', 'f')
    return p
