"""A drone is sneaking about. It thinks it is very quiet. Clarinet on tiptoe over a creeping bass."""
from engine.score import Piece


def score():
    p = Piece('drone', bpm=90, beats=4, bars=12, room='chamber', wet=0.0, arc=1.0, solo=['clarinet', 'horn'], comp=(1.6, 0),
              key=[(1, ('D', 'harm'))], feel=lambda b: 0.035 if abs(b % 1 - .5) < .01 else 0.0,
              levels=[(1, 0), (10.9, 0), (11.2, -1.5), (11.9, -3.5), (12.2, -3), (12.5, 0), (13, 0)],
              tune=[(1, ['clarinet'], 0), (5, ['horn', 'clarinet'], 0), (9, ['clarinet', 'bassoon', 'violins1'], 1)])
    p.chords('Dm:2 A7/C#:2 | Dm7/C:2 Bm7b5:2 | Bb7:2 A7:2 | Dm:2 A7:2 | '
             'Dm:2 A7/C#:2 | Dm7/C:2 Bm7b5:2 | Bb7:2 A7:2 | Dm:2 D7:2 | '
             'Gm:2 Gm/F:2 | Em7b5:2 Bb7:2 | Bb7:2 A7:2 | A7b9 |')
    cl = p.part('clarinet', gain=3.0, scoop=.35)
    cl.play(1, "@mp r:1/2 D4. r F4. A4. r C#5:1' | r:1/2 A4. r G#4. F4:1' r:1/2 D4. | r F4:1/4. F4. G#4:1/2. Bb4. A4:1' r | r:4 |", 'mp')
    cl.play(5, "@p A4:1/2. r D5. r C#5. r A4. r | F4. r A4. r D5. r B4. r | D5. r Bb4. r C#5:3/2%1 r:1/2 | r:4 |", 'p')
    cl.play(9, "@mf Bb4:3/4' A4:1/4 G4:1/2. D5. r Bb4. G4. r | G4:3/4' F#4:1/4 G4:1/2. Bb4. r D5. G#4. r | "
               "@<f F4:1/4 G#4 Bb4 D5 F5:1/2. D5. E5:1/4 C#5 A4 G4 A4:1/2. C#5. | G5:1^. r:3 |", 'mf')
    hn = p.part('horn', art='mute', gain=2.0)
    hn.play(4, "r:2 r:1/2 @mf A3:1/4' A3' A3:1/2^. r | "
               "@mf D4:1' A3:1/2. r G3:1' E3:1/2. r | F3:1' A3:1/2. r B3:1' F3:1/2. r | Bb3:3/4' A3:1/4 G#3:1/2. F3. A3:1^' r | "
               "r:2 r:1/2 A3:1/4' A3' F#3:1/2^. r |", 'mf')
    bn = p.part('bassoon', gain=1.0)
    bn.play(3, "r:2 r:1/2 @mp E3:1/2. C#3. A2. | D3:1/2. r r:3 |", 'mp')
    bn.play(9, "@mf G2:1/2. r Bb2:3/4' A2:1/4 F2:1/2. r D3. r | E2. r Bb2. E3. D3:3/4' C3:1/4 Bb2:1/2. G#2. | "
               "@<f Bb2:1/4 D3 F3 G#3 Bb3:1/2. F3. A2:1/4 C#3 E3 G3 A3:1/2. E3. | Bb2:1^. r:1 @p A2:1/2. G2. E2. C#2. |", 'mf')
    # creeping
    bass = ("@mp D3:1/2 r A2 r C#3 r A2 r | C3 r A2 r B2 r F2 r | Bb2 r F2 r A2 r E2 G2 | D2 r A2 r D3 r A2 C#3 | "
            "D3 r A2 r C#3 r A2 r | C3 r A2 r B2 r F2 r | Bb2 r F2 r A2 r E2 G2 | D2 r A2 r D3 C3 A2 F#2 | "
            "@mf G2 r D3 r F2 r D3 r | E2 r Bb2 r Bb2 r D3 r | Bb2 Bb2 F2 Bb2 A2 A2 E2 A2 | A2^ r:3/2 r:2 |")
    c, b = p.part('celli', art='pizz', gain=2.0), p.part('basses', art='pizz', gain=2.0)
    c.play(1, bass, 'mp')
    b.play(1, bass, 'mp', gain=-1)
    v2, va = p.part('violins2', art='pizz', gain=0.0), p.part('violas', art='pizz', gain=0.0)
    v2.play(1, "@p r:1/2 F4 r F4 r G4 r G4 | r F4 r F4 r F4 r F4 | r F4 r F4 r G4 r:1 | r:1/2 F4 r F4 r:2 | "
               "r:1/2 F4 r F4 r G4 r G4 | r F4 r F4 r F4 r F4 | r G#4 r G#4 r G4 r G4 | r:1/2 A4 r A4 r:2 | "
               "@mp r:1/2 Bb4 r Bb4 r Bb4 r Bb4 | r Bb4 r Bb4 r G#4 r G#4 | @<f D5 D5 D5 D5 C#5 C#5 C#5 C#5 | C#5+G4:1^ r:3 |", 'p')
    va.play(1, "@p r:1/2 D4 r D4 r E4 r E4 | r D4 r D4 r D4 r D4 | r D4 r D4 r C#4 r:1 | r:1/2 D4 r D4 r:2 | "
               "r:1/2 D4 r D4 r E4 r E4 | r D4 r D4 r D4 r D4 | r D4 r D4 r C#4 r C#4 | r:1/2 D4 r F#4 r:2 | "
               "@mp r:1/2 D4 r D4 r D4 r D4 | r G4 r G4 r F4 r F4 | @<f F4 F4 F4 F4 E4 E4 E4 E4 | E4+Bb3:1^ r:3 |", 'p')
    v1 = p.part('violins1', art='pizz', gain=2.0)
    v1.play(4, "r:1 @p A5:1/2 G#5 A5 r r:1 | r:4 | r | r | r:1 D6:1/2 C#6 D6 r r:1 | @mp D5:1/2 r Bb5 r G5 r D5 r | E5 r G5 r F5 r D5 r | "
               "@<f F5 G#5 Bb5 D6 E5 G5 A5 C#6 | E6+Bb5:1^ r:3 |", 'p')
    m = p.part('marimba', gain=1.0, arc=0)                                                          # its little legs
    legs = lambda x: ' '.join(f'{n}:1/4 r' for n in x.split())                                       # noqa: E731
    walk, stop = [legs('D4 A4 D4 A4 C#4 A4 C#4 A4'), legs('C4 A4 C4 A4 B3 F4 B3 F4')], legs('D4 A4 D4') + ' r:5/2'
    third = legs('Bb3 F4 Bb3 F4 A3 E4 G4') + ' r:1/2'
    m.play(1, '@p ' + ' | '.join((walk + [third, stop]) * 2 + ['@mp ' + legs('G4 D5 G4 D5 F4 D5 F4 D5'), legs('E4 Bb4 E4 Bb4 F4 Bb4 F4 Bb4')]) +
           " | @<mf Bb4:1/4 D5 Bb4 D5 F5 D5 F5 D5 A4 C#5 A4 C#5 E5 C#5 E5 C#5 | G5:1 r:3 |", 'p')
    t = p.part('timpani', gain=-1.0)
    t.play(1, "@p D3:1 r A2 r | r:4 | Bb2:1 r A2 r | D3:1/2 r A2 r D3:1 r | D3:1 r A2 r | r:4 | Bb2:1 r A2 r | D3:1/2 r A2 r D3:1 r | "
              "@mp G2:1 r r:2 | E3:1 r Bb2 r | @<mf Bb2:2/ A2:2/ | @f A2:1^. r:3 |", 'p')
    q = p.part('perc', gain=0.0)
    for k in range(1, 12):
        q.pattern(k, 'o-.-o-.-' if k % 4 else 'o-.-o---', 'woodlo', 0.5, gain=-3)
        if k > 8:
            q.pattern(k, '-.-.-.-.', 'maraca', 0.5, gain=-2)
    q.hit(4, 1, 'triangle', 'p')
    q.hit(8, 1, 'triangle', 'p')
    q.hit(3, 3, 'vibraslap', 'p', gain=-4)
    q.hit(12, 0, 'rim', 'mp', gain=-8)
    q.hit(12, 0, 'slap', 'mp', gain=-8)
    q.hit(12, 2, 'woodhi', 'p')
    q.hit(12, 2.5, 'woodhi', 'p')
    q.hit(12, 3, 'woodlo', 'p')
    return p
