"""Farvesangen, the colour song: melody in D as written in docs/AUDIO.md, 16 bars of 3/4."""

SONG = [
    'D4 E4 F#4', 'A4:2 F#4:1', 'B4 A4 G4', 'E4:3',            # Roed som et aeble, blaa som en soe
    'F#4 G4 A4', 'B4 C#5 D5', 'B4:2 G4:1', 'A4:3',            # groen som en skov paa en lille oe
    'B4 C#5 D5', 'E5 D5 B4', 'A4:2 F#4:1', 'B4:3',            # gul som en sol, der staar op igen
    'G4 A4 B4', 'A4 F#4 D4', 'E4 F#4 E4', 'D4:3',             # farverne kommer, naar jeg faar en ven
]
#: the chords of the brief
CHORDS = 'D | D | G | A | D | Bm | Em | A | G | G | D/F# | Bm | Em | D/A | A7 | D |'
#: a warmer walk through the same tune: the bass climbs like the sun in bars 9 to 12
SUNRISE = ('Dadd9 | D/F# | Gmaj7 | Asus4:2 A:1 | D | Bm7 | Em7 | Asus4:2 A:1 | '
           'Gmaj7 | E7/G# | D/A | Bm | Em7 | D/A | A7 | D |')

CALL = 'D4 E4 F#4 A4'                                          # the call of colour
GRAA = 'A4 F4 E4 D4'                                           # Hr. Graa: the call backwards, in minor


def song(a=1, b=16):
    """Bars a..b of the melody as one string."""
    return ' | '.join('%s' % x if ':' in x else x.replace(' ', ':1 ', 1) for x in SONG[a - 1:b]) + ' |'


def broad(a=1, b=16):
    """The melody augmented to 4/4: one bar for every bar, dotted and wide."""
    out = []
    for x in SONG[a - 1:b]:
        n = [t.split(':') for t in x.split()]
        if len(n) == 3:
            out.append(f'{n[0][0]}:3/2 {n[1][0]}:1/2 {n[2][0]}:2')
        elif len(n) == 2:
            out.append(f'{n[0][0]}:3 {n[1][0]}:1')
        else:
            out.append(f'{n[0][0]}:4')
    return ' | '.join(out) + ' |'
