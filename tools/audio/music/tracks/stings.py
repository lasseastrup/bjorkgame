"""Short signals. All of them speak D major and most of them are the call of colour, D E F# A."""
from engine import arrange as A
from engine.score import Piece


def piece(id, bpm, beats, bars, **kw):
    kw = dict(loop=False, room='hall', wet=0.0, tail=1.6, fade=0.9, comp=(1.4, 0), eq=0.35, arc=0.0, pre=0.03,
              target={63: -14, 100: -6}) | kw
    return Piece(id, bpm=bpm, beats=beats, bars=bars, **kw)


def friend():
    """Caught a friend: a skip, a jump, a big warm hug."""
    p = piece('sting_friend', 138, 4, 2, tail=1.9)
    p.chords('G:1 A:1 D:2 | D |')
    fl, cl, ob = p.part('flutes', gain=1), p.part('clarinets', gain=0), p.part('oboe', gain=0)
    fl.play(1, "@f D6:1/2 E6 F#6 A6 D7:2~ | D7:3 r:1 |", 'f')
    ob.play(1, "@f D5:1/2 E5 F#5 A5 F#5:2~ | F#5:3 r:1 |", 'f')
    cl.play(1, "@f B4:1/2 D5 C#5 E5 D5:2~ | D5:3 r:1 |", 'f')
    v1, v2 = p.part('violins1', gain=2), p.part('violins2', gain=0)
    v1.play(1, "@f D5:1/2 E5 F#5 A5 D6:2~ | @>mf D6:3 r:1 |", 'f')
    v2.play(1, "@f B4:1/2 D5 C#5 E5 A4+F#5:2~ | @>mf A4+F#5:3 r:1 |", 'f')
    hn, va = p.part('horns', gain=0), p.part('violas', gain=0)
    hn.play(1, "@f G3+D4:1' A3+E4' F#3+D4:2~ | @>mf F#3+D4:3 r:1 |", 'f')
    va.play(1, "@f G3+B3:1' A3+C#4' A3+D4:2~ | @>mf A3+D4:3 r:1 |", 'f')
    tp = p.part('trumpets', gain=-4)
    tp.play(1, "r:2 @f D4+F#4+A4:2~ | @>mp D4+F#4+A4:3 r:1 |", 'f')
    b, c = p.part('basses', gain=1), p.part('celli', gain=0)
    b.play(1, "@f G1:1' A1' D2:2~ | @>mf D2:3 r:1 |", 'f')
    c.play(1, "@f G2:1' A2' D2+A2:2~ | @>mf D2+A2:3 r:1 |", 'f')
    g, h = p.part('glock', gain=1, ring=2.5), p.part('harp', gain=2, ring=3)
    g.play(1, "D6:1/2 E6 F#6 A6 D7:1 F#7:1/2 A7 | D7:1/2 r:7/2 |", 'f')
    A.gliss(h, 1, 1.0, 1.0, 50, 86, v0='mp', v1='f')
    h.play(1, "r:2 D3+A3+F#4+D5:2 | r:4 |", 'f')
    t, q = p.part('timpani', gain=0), p.part('perc')
    t.play(1, "r:1 A2:1/2 A2 D3:2 | r:4 |", 'f')
    q.hit(1, 2, 'crash', 'mf')
    q.hit(1, 2, 'triangle', 'mf')
    q.pattern(1, 'xoxoXoxo', 'tamb', 0.5, scale=.8)
    return p


def wave():
    """The colours roll over the land."""
    p = piece('sting_wave', 90, 3, 3, tail=1.4, wet=1.5)
    p.chords('Bb:1.5 C:1.5 | D | D |')
    h, h2 = p.part('harp', gain=4, ring=3), p.part('harp_low', 'harp', gain=2, ring=3)
    A.gliss(h, 1, 0, 1.5, 46, 89, ('Bb', 'lydian'), 'mp', 'f')
    A.gliss(h2, 1, 1.5, 1.5, 48, 98, ('C', 'lydian'), 'mf', 'ff')
    s = p.part('violins1', gain=2, soft=.05)
    s.play(1, "@mp D5:3/2 G5 | @<ff F#6:3~ | @>p F#6:3 |", 'mp')
    s2 = p.part('violins2', gain=1, soft=.05)
    s2.play(1, "@mp Bb4+F4:3/2 E5+C5 | @<ff A5+D5:3~ | @>p A5+D5:3 |", 'mp')
    va, vc, cb = p.part('violas', gain=0), p.part('celli', gain=0), p.part('basses', gain=0)
    va.play(1, "@mp D4:3/2 E4 | @<f F#4+A4:3~ | @>p F#4+A4:3 |", 'mp')
    vc.play(1, "@mp Bb2+F3:3/2 C3+G3 | @<f D3+A3:3~ | @>p D3+A3:3 |", 'mp')
    cb.play(1, "@mp Bb1:3/2 C2 | @<f D2:3~ | @>p D2:3 |", 'mp')
    hn = p.part('horns', gain=1)
    hn.play(1, "@mp D4:3/2 E4 | @<f F#4:1 E4 F#4 | @>mp A4:3 |", 'mp')
    f, c = p.part('flutes', gain=0), p.part('clarinets', gain=-1)
    A.run(f, 1, 1.5, 1.5, 76, 93, ('C', 'lydian'), 'mp', 'ff')
    A.run(c, 1, 1.5, 1.5, 64, 81, ('C', 'lydian'), 'mp', 'f')
    f.play(2, "@f A6:3~ | @>p A6:3 |", 'f')
    g = p.part('glock', gain=0, ring=3)
    g.play(2, "D7:1/2 A6 F#6 A6 D7 F#7 | A7:1 r:2 |", 'mf')
    q = p.part('cym', 'perc', gain=0)
    q.swell(2, 0, 'swell_short', 'f')
    q.hit(1, 0, 'chimesfast', 'mf')
    q.hit(2, 0, 'bassdrum', 'f')
    t = p.part('timpani', gain=-2)
    t.play(1, "@p Bb2:3/2/ C3:3/2/ | @f D3:1 r:2 | r:3 |", 'p')
    return p


def nisse():
    """A little creature in a red hat, gone before you turned round."""
    p = piece('sting_nisse', 160, 4, 1, tail=1.1, room='chamber')
    p.chords('D |')
    pc, bn = p.part('piccolo', gain=0), p.part('bassoon', gain=0)
    pc.play(1, "@mf r:1/2 A5:1/4. B5. C#6. D6. E6. F#6. A6:1^. r:1 |", 'mf')
    bn.play(1, "@mf D3:1/2. r:2 r:1/2 r:1/2 D3:1/2. |", 'mf')
    g, z = p.part('glock', gain=0, ring=1.5), p.part('violins1', art='pizz', gain=2)
    g.play(1, "r:2 A6:1 D7:1/2 F#7 |", 'mf')
    z.play(1, "D5+F#4:1/2 r:3/2 A5:1 D5:1/2 r |", 'mf')
    q = p.part('perc', gain=2)
    q.hit(1, 3, 'sleigh', 'mf')
    q.hit(1, 3.5, 'wood', 'mf')
    return p


def quest():
    """A page turns: something to do."""
    p = piece('sting_quest', 112, 4, 1, tail=0.9, room='chamber', wet=1)
    p.chords('D:1 G:1 D:2 |')
    h, c, g = p.part('harp', gain=2, ring=2.2), p.part('clarinet', gain=0), p.part('glock', gain=0, ring=2)
    h.play(1, "D3+A3:1/4 D4 F#4 A4 G3+B4:1/4 D5 G5 B5 D4+A5+D6:2 |", 'mf')
    c.play(1, "@mf D4:1/2 E4:1/4 F#4 B4:1/2 A4:1/4 G4 @>p F#4:2 |", 'mf')
    g.play(1, "r:1 r:1 D6:1/4 F#6 A6:3/2 |", 'mf')
    s = p.part('violins2', gain=-1, soft=.1)
    s.play(1, "r:2 @p F#4+A4:2 |", 'p')
    v = p.part('celli', gain=-1, soft=.05)
    v.play(1, "r:2 @p D3+A3:2 |", 'p')
    q = p.part('perc', gain=0)
    q.hit(1, 0, 'chimes', 'p')
    return p


def seen():
    """The drone has noticed you. Mr. Graa's four notes in one breath, and a raised eyebrow."""
    p = piece('sting_seen', 150, 4, 1, tail=0.5, fade=0.4, room='chamber', wet=-1)
    p.chords('Dm |')
    m, b = p.part('trumpet', gain=2, art='mute'), p.part('bassoon', gain=0)
    m.play(1, "@f A4:1/3^. F4. E4. D4:1^. r:2 |", 'f')
    b.play(1, "@f A3:1/3^. F3. E3. D3:1^. r:1 D2:1^. |", 'f')
    v = p.part('violins1', art='pizz', gain=2)
    v.play(1, "r:1 G#4+D5:1 r:2 |", 'f')
    c = p.part('celli', art='pizz', gain=2)
    c.play(1, "r:1 D3:1 r:1 D2:1 |", 'f')
    t, q = p.part('timpani', gain=-2), p.part('perc', gain=1)
    t.play(1, "r:1 D3:1. r:2 |", 'f')
    q.hit(1, 1, 'rim', 'mf')
    q.hit(1, 0, 'stick', 'mf')
    q.hit(1, 1 / 3, 'stick', 'mf')
    q.hit(1, 2 / 3, 'stick', 'mf')
    q.hit(1, 3, 'woodlo', 'mf')
    return p


def power():
    """A new power runs through the paint brush, from the toes to the top of the head."""
    p = piece('sting_power', 132, 4, 2, tail=1.2)
    p.chords('Bb:1 C:1 D:2 | D |')
    hn, tp, tb = p.part('horns', gain=1), p.part('trumpets', gain=3), p.part('trombones', gain=2)
    hn.play(1, "@f D4:1/2 F4 E4 G4 F#4:1/2 E4:1/4 F#4 A4:1~ | A4:2 r:2 |", 'f')
    tp.play(1, "@mf r:2 A4:1/2' A4:1/4' A4' D5:1~ | @>mp D5:2 r:2 |", 'mf')
    tb.play(1, "@mf Bb2+F3:1 C3+G3 D3+A3:2~ | @>mp D3+A3:2 r:2 |", 'mf')
    v1, v2, va = p.part('violins1', gain=2), p.part('violins2', gain=1), p.part('violas', gain=1)
    A.run(v1, 1, 0, 2, 62, 86, v0='mf', v1='ff')
    A.run(v2, 1, 0, 2, 57, 78, v0='mf', v1='f')
    v1.play(1, "r:2 @ff D6:2~ | @>mp D6:2 r:2 |", 'ff', art='trem')
    v2.play(1, "r:2 @f F#5+A4:2~ | @>mp F#5+A4:2 r:2 |", 'f', art='trem')
    va.play(1, "@f F3+D4:1 G3+E4 A3+F#4:2~ | @>mp A3+F#4:2 r:2 |", 'f')
    c, b = p.part('celli', gain=1), p.part('basses', gain=1)
    c.play(1, "@f Bb2:1 C3 D2+A2:2~ | @>mp D2+A2:2 r:2 |", 'f')
    b.play(1, "@f Bb1:1 C2 D2:2~ | @>mp D2:2 r:2 |", 'f')
    g, h = p.part('glock', gain=4, ring=2.5), p.part('harp', gain=5, ring=2.5)
    g.play(1, "r:2 D6:1/4 F#6 A6 D7 F#7:1/4 A7:3/4 | r:4 |", 'f')
    A.gliss(h, 1, 0, 2, 41, 86, v0='mf', v1='ff')
    t, q = p.part('timpani', gain=0), p.part('perc')
    t.play(1, "@f Bb2:1/2 Bb2 C3 C3 D3:2 | r:4 |", 'f')
    q.swell(1, 2, 'swell_short', 'mf', choke=1.6)
    q.hit(1, 2, 'crash', 'f')
    q.hit(1, 2, 'bassdrum', 'f')
    q.hit(1, 2.5, 'belltree', 'mf')
    return p


def title():
    """The name of a new place: a wide view, a deep breath."""
    p = piece('sting_title', 92, 4, 1, tail=1.7, wet=2, fade=1.2)
    p.chords('G:1 A:1 D:2 |')
    hn, fl = p.part('horns', gain=1, soft=.03), p.part('flute', gain=0)
    hn.play(1, "@mf D4:2/3 E4 F#4 A4:2 |", 'mf')
    fl.play(1, "@mp r:2 D6:1/2 E6 F#6 A6 |", 'mp')
    s1, s2, va, vc, cb = (p.part(n, gain=g, soft=.08) for n, g in
                          (('violins1', 1), ('violins2', 0), ('violas', 0), ('celli', 0), ('basses', 0)))
    s1.play(1, "@mp B4:1 C#5 @<mf D5:2 |", 'mp')
    s2.play(1, "@mp G4:1 A4 @<mf F#4:2 |", 'mp')
    va.play(1, "@mp D4:1 E4 @<mf A3+D4:2 |", 'mp')
    vc.play(1, "@mp G2+D3:1 A2+E3 @<mf D3+A3:2 |", 'mp')
    cb.play(1, "@mp G1:1 A1 @<mf D2:2 |", 'mp')
    h, g = p.part('harp', gain=3, ring=3), p.part('glock', gain=0, ring=3)
    h.play(1, "G2:1/4 D3 G3 B3 A2 E3 A3 C#4 D3 A3 D4 F#4 A4 D5 F#5 A5 |", 'mf')
    g.play(1, "r:2 D7:1 A6:1 |", 'mp')
    q, t = p.part('perc', gain=0, wet=2), p.part('timpani', gain=-3)
    q.swell(1, 2, 'swell_short', 'mp')
    t.play(1, "@p A2:2/ @mf D3:2 |", 'p')
    return p


ALL = dict(sting_friend=friend, sting_wave=wave, sting_nisse=nisse, sting_quest=quest, sting_seen=seen,
           sting_power=power, sting_title=title)


def score(name='stings'):
    return [f() for f in ALL.values()] if name == 'stings' else [ALL[name]()]
