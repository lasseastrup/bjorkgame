"""The score: pieces, parts, lines and a compact notation.

    p = Piece('title', bpm=90, beats=3, bars=32)
    fl = p.part('flute', gain=2)
    fl.play(17, "D5 E5 F#5 | A5:2 F#5:1 | @<f B5 A5 G5 | E5:3,", 'mp')

Tokens are separated by blanks, `|` closes a bar and is checked.
    D4  F#5+A5     note, chord            r        rest
    D4:2           two beats; the length sticks until the next one is given
    D4.            staccato               D4'      detached (new bow / new tongue)
    D4^            accent                 D4,      take a breath after it
    D4~            tied to the next note  D4%2     trill with the note 2 semitones up
    D4/            tremolo (marimba, xylophone, timpani)
    *E5            grace note before the next note
    @mf  @<f  @>p  dynamics: at once, or gradually arriving here
    !trem          change of articulation
Anything not detached, staccato or separated by a rest is played legato.
"""
import zlib
from fractions import Fraction

import numpy as np

from .patches import PATCH
from .pitch import note_to_midi

DYN = {'ppp': .10, 'pp': .20, 'p': .35, 'mp': .50, 'mf': .62, 'f': .78, 'ff': .92, 'fff': 1.0}


def dyn(v):
    return DYN[v] if isinstance(v, str) else float(v)


def dyn_db(v):
    """Dynamics to decibel: a wide but not extreme range, children play in noisy kitchens."""
    return -22.0 * (1.0 - v)


def num(s):
    return float(Fraction(s))


class Note:
    __slots__ = ('t', 'd', 'm', 'art', 'acc', 'stac', 'det', 'breath', 'trem', 'grace', 'con', 'prev', 'nxt',
                 'gain', 'ph')

    def __init__(self, t, d, m, art=None, acc=0.0, stac=False, det=False, breath=False, trem=False,
                 grace=False, gain=0.0):
        self.t, self.d, self.m, self.art = t, d, m, art
        self.acc, self.stac, self.det, self.breath, self.trem, self.grace = acc, stac, det, breath, trem, grace
        self.gain = gain
        self.con = False                      # slurred from the previous note
        self.prev = self.nxt = None
        self.ph = 0.0

    @property
    def end(self):
        return self.t + self.d


class Line:
    """One voice of one part: at most one note at a time, with its own dynamics."""

    def __init__(self, v0):
        self.notes = []
        self.pts = [(-1e9, dyn(v0))]

    def mark(self, t, v, ramp):
        """New dynamic at beat t. A hairpin starts at the previous mark (or first note)."""
        if len(self.pts) == 1 and self.notes:
            self.pts.append((self.notes[0].t, self.pts[0][1]))
        if not ramp:
            self.pts.append((t - 1e-6, self.pts[-1][1]))
        self.pts.append((t, dyn(v)))

    def v(self, t):
        x = [a for a, _ in self.pts]
        y = [b for _, b in self.pts]
        return np.interp(t, x, y)


class Part:
    def __init__(self, piece, name, patch, **opt):
        self.piece, self.name, self.patch = piece, name, patch
        self.lines = []
        self.hits = []
        self.opt = opt
        self.rng = np.random.default_rng(zlib.crc32(f'{piece.id}/{name}'.encode()))

    # ---- writing -----------------------------------------------------------------
    def play(self, bar, text, v='mf', art=None, tr=0, beat=0.0, stac=False, gain=0.0):
        """Write `text` from the given bar (1-based). Returns the bar after the last one."""
        B = self.piece.beats
        t = (bar - 1) * B + beat
        filled = beat
        dur = 1.0
        lines = [Line(v)]
        grace = []
        tie = {}
        for tok in text.split():
            if tok == '|':
                if abs(filled - B) > 1e-6:
                    raise ValueError(f'{self.piece.id}/{self.name}: bar {int(round((t - filled) / B)) + 1} has '
                                     f'{filled:g} of {B} beats in "{text[:70]}..."')
                filled = 0.0
                continue
            if tok[0] == '@':
                ramp = tok[1] in '<>'
                val = tok[2:] if ramp else tok[1:]
                for ln in lines:
                    ln.mark(t, val, ramp)
                continue
            if tok[0] == '!':
                art = tok[1:]
                continue
            if tok[0] == '*':
                grace += [note_to_midi(x) for x in tok[1:].split('+')]
                continue
            body, _, d = tok.partition(':')
            flags = ''
            while d and d[-1] in ".'^,~/":
                flags += d[-1]
                d = d[:-1]
            trill = 0
            if '%' in d:
                d, _, q = d.partition('%')
                trill = int(q)
            if d:
                dur = num(d)
            while body[-1] in ".'^,~/":
                flags += body[-1]
                body = body[:-1]
            if '%' in body:
                body, _, q = body.partition('%')
                trill = int(q)
            if body == 'r':
                t += dur
                filled += dur
                tie.clear()
                grace = []
                continue
            ms = [note_to_midi(x) + tr for x in body.split('+')]
            while len(lines) < len(ms):
                ln = Line(v)
                ln.pts = list(lines[0].pts)
                lines.append(ln)
            for i, m in enumerate(ms):
                ln = lines[i]
                if i in tie and tie[i].m == m:
                    n = tie.pop(i)
                    n.d += dur
                    n.breath = n.breath or ',' in flags
                else:
                    if i == 0 and grace:
                        g = min(0.13, 0.5 / len(grace)) if self.piece.bpm < 140 else 0.17
                        for k, gm in enumerate(grace):
                            ln.notes.append(Note(t - g * (len(grace) - k), g, gm + tr, art, grace=True, gain=gain - 2))
                    n = Note(t, dur, m, art, acc=float('^' in flags), stac=stac or '.' in flags,
                             det="'" in flags, breath=',' in flags, trem='/' in flags, gain=gain)
                    if trill:
                        self._trill(ln, n, trill)
                    else:
                        ln.notes.append(n)
                if '~' in flags:
                    tie[i] = n
            grace = []
            t += dur
            filled += dur
        if abs(filled % B) > 1e-6 and abs(filled % B - B) > 1e-6 and text.rstrip().endswith('|'):
            raise ValueError(f'{self.piece.id}/{self.name}: incomplete last bar')
        self.lines += [ln for ln in lines if ln.notes]
        return t / B + 1

    def _trill(self, ln, n, semis):
        step = 0.085 * self.piece.bpm / 60
        k = max(3, int(n.d / step)) | 1
        for i in range(k):
            ln.notes.append(Note(n.t + i * n.d / k, n.d / k, n.m + (semis if i % 2 else 0), n.art,
                                 acc=n.acc if i == 0 else 0, gain=n.gain - (1.0 if i else 0)))

    def line(self, notes, v='mf'):
        """Notes from generators: (beat, length, midi[, dict of flags])."""
        ln = Line(v if not isinstance(v, list) else v[0][1])
        if isinstance(v, list):
            ln.pts = [(-1e9, dyn(v[0][1]))] + [(t, dyn(x)) for t, x in v]
        for n in notes:
            ln.notes.append(Note(*n[:3], **(n[3] if len(n) > 3 else {})))
        if ln.notes:
            self.lines.append(ln)
        return ln

    def cue(self, pts):
        """Extra volume automation for the whole part: [(bar, dB), ...] linear in between."""
        self.opt['auto'] = [((b - 1) * self.piece.beats, d) for b, d in pts]

    # ---- percussion --------------------------------------------------------------
    def hit(self, bar, beat, name, v='mf', gain=0.0, choke=None):
        self.hits.append(('hit', (bar - 1) * self.piece.beats + beat, name, dyn(v), gain, choke))

    def swell(self, bar, beat, name, v='f', gain=0.0, choke=None):
        """A cymbal crescendo that peaks at the given place."""
        self.hits.append(('swell', (bar - 1) * self.piece.beats + beat, name, dyn(v), gain, choke))

    def roll(self, bar, beat, length, name, v0='p', v1='f', gain=0.0, midi=None):
        self.hits.append(('roll', (bar - 1) * self.piece.beats + beat, name, (dyn(v0), dyn(v1)), gain, length, midi))

    def pattern(self, bar, text, name, step=0.5, gain=0.0, scale=1.0, times=1):
        """'X' ff, 'x' mf, 'o' p, '.' ppp-ghost, '-' nothing; blanks and | are ignored."""
        val = {'X': .95, 'x': .66, 'o': .42, '.': .2}
        s = [c for c in text if c in 'Xxo.-'] * times
        for i, c in enumerate(s):
            if c != '-':
                b, r = divmod(i * step, self.piece.beats)
                self.hit(bar + int(b), r, name, val[c] * scale, gain)


class Piece:
    def __init__(self, id, bpm, beats, bars, loop=True, room='hall', wet=0.0, lufs=None, tempo=None,
                 tail=3.0, feel=None, arc=2.0, stereo=True, **meta):
        self.id, self.bpm, self.beats, self.bars, self.loop = id, float(bpm), beats, bars, loop
        self.room, self.wet = room, wet
        self.lufs = lufs if lufs is not None else (-18.0 if loop else -16.0)
        self.tail = tail                      # one-shots: ring after the last bar
        self.feel = feel                      # beat -> seconds of delay (lilt)
        self.arc = arc
        self.stereo = stereo
        self.meta = meta
        self.parts = {}
        self.harmony = None                   # [(beat, len, Chord)] for pedalling and lint
        self.markers = {}
        self.tempo = tempo                    # [(bar, bpm)] ; linear between points
        self._grid()

    def _grid(self):
        tot = self.bars * self.beats
        self.total = tot
        if self.tempo is None:
            self._b = np.array([-64.0, tot + 64.0])
            self._s = self._b * 60 / self.bpm
        else:
            b = np.arange(-8.0, tot + 32.0, 1 / 64)
            x = [(k - 1) * self.beats for k, _ in self.tempo]
            y = [v for _, v in self.tempo]
            bpm = np.interp(b + 1 / 128, x, y)
            s = np.concatenate([[0], np.cumsum(60 / bpm / 64)])[:-1]
            s -= np.interp(0.0, b, s)
            self._b, self._s = b, s

    def sec(self, beat):
        return np.interp(beat, self._b, self._s)

    def beat_at(self, sec):
        return np.interp(sec, self._s, self._b)

    @property
    def seconds(self):
        return float(self.sec(self.total))

    def part(self, name, patch=None, **opt):
        patch = patch or (name if name in PATCH else name.split('_')[0])
        if patch not in PATCH and patch not in ('perc', 'timpani', 'bells'):
            raise KeyError(patch)
        assert name not in self.parts, name
        p = self.parts[name] = Part(self, name, patch, **opt)
        return p

    def chords(self, text):
        from .theory import chords
        self.harmony = chords(text, self.beats)
        return self.harmony

    def slice(self, bar, n):
        """The harmony of n bars from `bar`."""
        a, b = (bar - 1) * self.beats, (bar - 1 + n) * self.beats
        return [(t, d, c) for t, d, c in self.harmony if a - 1e-6 <= t < b - 1e-6]

    def mark(self, name, bar, beat=0.0):
        self.markers[name] = (bar - 1) * self.beats + beat
