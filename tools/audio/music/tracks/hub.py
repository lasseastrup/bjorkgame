"""The village on a summer morning: coffee, bicycles, and a pet shop that is late again.

Its tune starts with the call of colour (D E F# A), but in G major, where it sounds like a yawn.
"""
from engine import arrange as A
from engine.score import Piece
from engine.theory import voice_lead


def lilt(beat):
    """Beat two a little early, off-beat quavers a little late."""
    b, f = divmod(beat + 1e-6, 1.0)
    if f > 0.4:
        return 0.022
    return (0.0, -0.016, 0.004)[int(b) % 3]


def score():
    p = Piece('hub', bpm=126, beats=3, bars=42, room='chamber', wet=2.0, feel=lilt, key=('G', 'major'), arc=1.6,
              solo=['clarinet', 'bassoon'], comp=(1.7, 0),
              levels=[(1, 0), (24.7, 0), (25.3, 2.5), (32, 2.5), (33, 0)],
              tune=[(1, ['clarinet'], 1), (17, ['bassoon'], 0), (25, ['piano'], -3), (33, ['clarinet', 'flute', 'glock'], 1), (41, [])])
    p.chords('G | G/B | C | D7 | Em7 | Am7 | A7/C# | D7 | G | G/B | C | Dm7:2 G7:1 | C | G/D | D7 | G | '
             'C | G/B | Am7 | G | C | G/B | A7 | D7 | '
             'Eb | Bb/D | Cm7 | F7 | Bb | Gm7 | Am7 | D7sus4:2 D7:1 | '
             'G | G/B | C | Dm7:2 G7:1 | C | G/D | D7 | G | Em7:2 A7:1 | D7 |')
    cl = p.part('clarinet', gain=3.0)
    cl.play(1, "@mf D4 E4 F#4 | A4:2 G4:1, | E4 F#4 G4 | B4:2 A4:1, | @<f G4 A4 B4 | *C#5 D5:2 C5:1 | "
               "@>mf B4:3/2 A4:1/2 G4:1 | F#4. r:2 | "
               "@mf D4:1 E4 F#4 | A4:2 *A4 G4:1, | E4 F#4 G4 | C5:2 B4:1, | @<f A4 B4 C5 | *D5 E5:1 D5:3/2 B4:1/2 | "
               "@>mf A4:2 F#4:1 | G4. r:2 |", 'mf')
    cl.play(17, "@p r:3 | r:2 D5:1/2 C5 | B4:1/2. C5. B4. A4. r:1 | r:1 D5:1/2 E5 D5 B4 | r:3 | r:2 B4:1/2 D5 | "
                "C#5:1 E5 G5 | *G#5 A5:1/2 F#5 D5 C5 A4 F#4 |", 'p')
    cl.play(25, "@p G4:3 | F4:3 | G4:3 | @<mp A4:3, | F4:3 | D5:3 | @>p E5:3 | D5:2 C5:1, |", 'p')
    cl.play(33, "@f D4 E4 F#4 | A4:2 G4:1, | E4 F#4 G4 | C5:2 B4:1, | A4 B4 C5 | *D5 E5:1 D5:3/2 B4:1/2 | A4:2 F#4:1 | "
                "G4:1 @mf B3:1/2 D4 G4 B4 | @p D5:1/2. C5. B4. A4. G4:1 | F#4. r:2 |", 'f')

    fl = p.part('flute', gain=0.5)
    fl.play(33, "@mf D5 E5 F#5 | A5:2 G5:1, | E5 F#5 G5 | C6:2 B5:1, | @<f A5 B5 C6 | *D6 E6:1 D6:3/2 B5:1/2 | "
                "A5:2 F#5:1 | G5. r:2 |", 'mf')
    bn = p.part('bassoon', gain=1.5)
    bn.play(4, "@mf r:3 | r | r | r | r:1 D3:1/2. F#3. A3. C4. | B3:1. r:2 |", 'mf')
    bn.play(16, "@mf r:1 G3. G2. | @f E3:2 G3:1 | *C#4 D4:3/2 C4:1/2 B3:1, | C4:2 A3:1 | B3:2 G3:1, | "
                "E3 G3 C4 | D4 B3 G3 | @<ff E4:2 C#4:1 | D4. r:2 |", 'mf')
    bn.play(33, "@mf G3:3 | D3:2 F3:1 | E3:2 D3:1 | F3:2 D3:1, | C3 D3 E3 | G3:2 D3:1 | F#3:2 C3:1 | "
                "B2:1/2. D3. G3. D3. B2. D3. | E3:2 G3:1 | A3:1/2. F#3. D3. C3. A2. D3. |", 'mf')

    # ---- the plucking department -----------------------------------------------------
    bass = ("G2 r r | B2 r r | C3 r r | D3 r C3 | E3 r r | A2 r B2 | C#3 r A2 | D3 r r | "
            "G2 r r | B2 r r | C3 r r | D3 r G2 | C3 r E3 | D3 r r | D3 r A2 | G2 D3 G2 | "
            "C3 r G2 | B2 r r | A2 r E3 | G2 r B2 | C3 r r | B2 r G2 | A2 r C#3 | D3 r A2 | "
            "Eb3 r Bb2 | D3 r r | C3 r G2 | F2 r A2 | Bb2 r F2 | G2 r r | A2 r E3 | D3 r D2 | "
            "G2 r D3 | B2 r r | C3 r G2 | D3 r G2 | C3 r E3 | D3 r B2 | D3 r F#2 | G2 r B2 | E3 r A2 | D3 r F#2 |")
    vc = p.part('celli', art='pizz', gain=3.0)
    vc.play(1, bass, 'mf')
    cb = p.part('basses', art='pizz', gain=1.0)
    A.copy(vc, cb, -12, gain=-1)
    top = A.melody_of(p, 'clarinet')
    vo = voice_lead(p.slice(1, 24), 3, 55, 69, melody=top, avoid=[A.melody_of(p, 'bassoon')], centre=61, spread=7)
    v2, va = p.part('violins2', art='pizz', gain=2.5), p.part('violas', art='pizz', gain=3.0)
    for i, part in enumerate((va, va, v2)):
        A.offbeats(part, p.slice(1, 7), [(v[i],) for v in vo], (1, 2), v='p', stac=False)
        A.offbeats(part, p.slice(8, 1), [(vo[7][i],)], (0,), v='mf', stac=False)
        A.offbeats(part, [s for s in p.slice(9, 7)], [(v[i],) for v in vo[8:]], (1, 2), v='p', stac=False)
        A.offbeats(part, p.slice(17, 7), [(v[i],) for v in vo[17:]], (1, 2), v='p', stac=False)
        A.offbeats(part, p.slice(24, 1), [(vo[24][i],)], (0,), v='mf', stac=False)
    seq3 = p.slice(33, 10)
    vo3 = voice_lead(seq3, 4, 55, 76, melody=None, centre=65, spread=8)
    v1 = p.part('violins1', art='pizz', gain=2.5)
    for i, part in enumerate((va, va, v2, v1)):
        A.offbeats(part, [s for s in seq3 if s[0] < 41 * 3], [(v[i],) for v in vo3], (1, 2), v='mp', stac=False)

    # ---- upright piano: small talk, then a memory --------------------------------------
    pn = p.part('piano', gain=1.5, ring='chord', wet=-1)
    pn.play(2, "@p r:2 B4:1/2 D5 | E5:1 r:2 | r:1 F#5:1/2. E5. D5. C5. | r:3 | r:1 E5+C5:1/2. r E5+C5. r | r:3 | r:3 | "
               "r:3 | r:2 B4:1/2 D5 | E5:1 r:2 | r:1 F5:1/2. D5. B4. G4. | r:3 | r | r | r:3 |", 'p')
    pn.play(17, "r:1 E4+G4 E4+G4 | r D4+G4 D4+G4 | r C4+E4 C4+E4 | r B3+D4 B3+D4 | "
                "r E4+G4 E4+G4 | r D4+G4 D4+G4 | r C#4+G4 C#4+G4 | r:3 |", 'pp', stac=True)
    pn.play(25, "@mp Bb4 C5 D5 | F5:2 D5:1, | C5 D5 Eb5 | G5:2 F5:1, | @<mf D5:2 Bb4:1 | Bb4:3/2 A4:1/2 G4:1 | "
                "@>mp C5:1 B4 A4 | G4:2 F#4:1 |", 'mp')
    lh = p.part('piano_left', gain=-1.0, ring='chord', wet=-1, patch='piano')
    lh.play(25, "Eb3:1/2 Bb3 Eb4 G4 Eb4 Bb3 | D3 Bb3 D4 F4 D4 Bb3 | C3 G3 Bb3 Eb4 Bb3 G3 | F3 C4 Eb4 A4 Eb4 C4 | "
                "Bb2 F3 Bb3 D4 Bb3 F3 | G2 D3 Bb3 D4 Bb3 D3 | A2 E3 G3 C4 G3 E3 | D3 A3 C4 D4 C4 A3 |", 'pp')
    pn.play(33, "r:1 G4+B4+D5 G4+B4+D5 | r G4+B4+D5 G4+B4+D5 | r G4+C5+E5 G4+C5+E5 | r A4+C5+F5 G4+B4+F5 | "
                "r G4+C5+E5 G4+C5+E5 | r G4+B4+D5 G4+B4+D5 | r F#4+A4+C5 F#4+A4+C5 | r:3 | r | r:1 A4+C5+F#5 r |", 'p', stac=True)
    # soft bows only for the memory
    s1, s2, s3 = p.part('violins1_arco', 'violins1', gain=-3, soft=.12), p.part('violins2_arco', 'violins2', gain=-3, soft=.12), \
        p.part('violas_arco', 'violas', gain=-2, soft=.12)
    A.pad(p, [s3, s3, s2, s1], p.slice(25, 8), 55, 77, melody=A.melody_of(p, 'piano'), centre=66,
          v=[(25, 'pp'), (28, 'p'), (30, 'p'), (33, 'ppp')], avoid=[top], hold=True)
    soloc = p.part('celli_arco', 'celli', gain=-2.0, soft=.1)
    soloc.play(25, "@pp Eb3:3 | D3 | C3 | @<p F3:2 Eb3:1 | D3:3 | @>pp G3:3 | A3 | A3:2 D3:1, |", 'pp')
    soloc.play(33, "@mf B3:3 | D4:2 B3:1 | C4:2 E4:1 | F4:2 D4:1, | E4:2 G4:1 | B3:3 | C4:2 A3:1 | G3:1 r:2 |", 'mf')

    # ---- sparkle and mischief --------------------------------------------------------
    gl = p.part('glock', gain=1.5, ring=1.8, wet=1)
    gl.play(1, "r:3 | r:2 D6:1 | r:3 | r:1 F#6:1/2 A6 r:1 | r:3 | r | r | r:2 D7:1/2 r | "
               "D6:1 E6 F#6 | A6:2 G6:1 | r:3 | r:1 D6:1/2 G6 r:1 | r:3 | r | r | r:1 G6:1/2. r G6. r |", 'p')
    gl.play(18, "r:2 G6:1/2 F#6 | r:3 | r:1 D6:1/2 E6 D6 B5 | r:3 | r | r | D7:1 r:2 | "
                "Bb5:3 | F6 | Eb6 | r | D6 | r | r | r:1 A5:1/2 C6 D6 F#6 |", 'p')
    gl.play(33, "D6:1 E6 F#6 | A6:2 G6:1 | E6 F#6 G6 | C7:2 B6:1 | A6 B6 C7 | E7 D7 B6 | A6:2 F#6:1 | G6:1 r:2 | "
                "r:3 | r:1 A5:1/2 B5 C6 C#6 |", 'mp')
    pc = p.part('mischief', 'perc', gain=4.0, wet=1)
    pc.hit(8, 1, 'wood', 'mp')
    pc.hit(8, 2, 'woodlo', 'mp')
    pc.hit(16, 1, 'woodlo', 'mf')
    pc.hit(16, 2, 'wood', 'mf')
    pc.hit(24, 1, 'claves', 'p')
    for b in (1, 5, 9, 13, 25, 29):
        pc.hit(b, 0, 'triangle', 'p')
    for b in range(33, 41):
        pc.hit(b, 1, 'trimute', 'p')
        pc.hit(b, 2, 'trimute', 'p')
        pc.hit(b, 0, 'shaker', 'mp')
        pc.hit(b, 1, 'shaker', 'p')
        pc.hit(b, 2, 'shaker', 'p')
    for b in range(9, 16):
        pc.hit(b, 1, 'shaker', 'p')
        pc.hit(b, 2, 'shaker', 'p')
    pc.hit(40, 1, 'cowbell', 'p')
    pc.hit(40, 2, 'woodlo', 'mf')
    return p
