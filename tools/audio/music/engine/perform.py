"""The players: every written note becomes sound here.

Sustained instruments are connected legato (overlap, short cross-fade, the new note slides in
from the old one), fresh notes are started a little early so that they speak on the beat,
long notes are re-bowed, and one expression curve per line runs through everything: written
dynamics + phrase arch + a slight swell on long notes + a little more for higher notes.
"""
import numpy as np

from . import percussion as K
from .config import SR
from .library import SETTLE, instrument
from .patches import PATCH
from .sampler import fade_in, fade_out, resample, sustain
from .score import dyn_db

SHORT = ('spic', 'pizz', 'stac')


def _add(buf, i0, x, loop):
    n = len(buf)
    if loop:
        i = i0 % n
        while len(x):
            k = min(len(x), n - i)
            buf[i:i + k] += x[:k]
            x = x[k:]
            i = 0
    else:
        a = max(0, -i0)
        b = min(len(x), n - i0)
        if b > a:
            buf[i0 + a:i0 + b] += x[a:b]


def _connect(piece, part):
    """Which notes are slurred, and where phrases begin and end."""
    out = []
    for ln in part.lines:
        ns = sorted(ln.notes, key=lambda n: (n.t, not n.grace))
        for a, b in zip(ns, ns[1:]):
            if abs(a.end - b.t) < 1e-4:
                a.nxt, b.prev = b, a
        if piece.loop and ns and abs(ns[-1].end - piece.total - ns[0].t) < 1e-4 and len(ns) > 1:
            ns[-1].nxt, ns[0].prev = ns[0], ns[-1]
        phrases, cur = [], []
        for n in ns:
            if cur and (n.prev is not cur[-1] or cur[-1].breath):
                phrases.append(cur)
                cur = []
            cur.append(n)
            p = n.prev
            n.con = bool(p and not (p.stac or p.det or p.breath or n.stac or n.det or n.acc)
                         and p.m != n.m and (p.art or 'leg') == (n.art or 'leg'))
        if cur:
            phrases.append(cur)
        spans = [(p[0].t, p[-1].end, np.mean([n.m for n in p])) for p in phrases]
        for p, s in zip(phrases, spans):
            for n in p:
                n.ph = s
        out.append((ln, ns))
    return out


def _arc(t, span, depth):
    a, b, _ = span
    if b - a < 2.0 or depth == 0:
        return np.zeros_like(t)
    x = np.clip((t - a) / (b - a), 0, 1)
    x = x ** 0.8
    return depth * (np.sin(np.pi * x) ** 0.7 - 1.0) * min(1.0, (b - a) / 6.0)


def _native(layers):
    k = len(layers)
    return {1: [0.62], 2: [0.36, 0.86], 3: [0.30, 0.60, 0.92], 4: [0.25, 0.50, 0.74, 0.95],
            5: [0.2, 0.4, 0.6, 0.8, 0.97]}[k]


class Player:
    def __init__(self, piece, part, N, pre):
        self.pc, self.pt, self.N, self.pre = piece, part, N, pre
        self.buf = np.zeros((N, 2), np.float32)
        self.patch = PATCH.get(part.patch)
        self.rng = part.rng
        self.o = part.opt
        if self.patch:
            self.perf = dict(self.patch['perf'])
            self.perf.update({k: v for k, v in self.o.items() if k in self.perf})
            self.section = self.patch.get('section', False)

    def render(self):
        if self.patch:
            for ln, ns in _connect(self.pc, self.pt):
                for n in ns:
                    art = n.art or self.o.get('art') or 'leg'
                    if n.stac and art == 'leg':
                        art = next((a for a in ('stac', 'spic') if a in self.patch['arts']), 'leg')
                    layers = self.patch['arts'].get(art) or self.patch['arts']['leg']
                    if not any(l['lo'] <= n.m <= l['hi'] for l in layers):
                        layers = self.patch['arts']['leg']       # not recorded down here
                    if n.m < self.patch['range'][0] - .5 or n.m > self.patch['range'][1] + .5:
                        raise ValueError(f'{self.pc.id}/{self.pt.name}: {n.m} at beat {n.t} is out of range')
                    kind = instrument(layers[0]['inst']).kind
                    if n.trem and kind != 'sus':
                        self._tremolo(ln, n, layers)
                    elif kind == 'sus':
                        self._sus(ln, n, layers, art)
                    else:
                        self._struck(ln, n, layers, kind, art, n.t, n.gain)
        if self.pt.patch == 'timpani':
            self._timpani()
        for h in self.pt.hits:
            self._perc(h)
        return self.buf

    # ---- time and level --------------------------------------------------------------
    def _sec(self, beat):
        s = float(self.pc.sec(beat))
        if self.pc.feel:
            s += self.pc.feel(beat)
        return s

    def _auto(self, beats):
        a = self.o.get('auto')
        return np.interp(beats, [x for x, _ in a], [y for _, y in a]) if a else 0.0

    # ---- bowed and blown -------------------------------------------------------------
    def _sus(self, ln, n, layers, art):
        pf = self.perf
        pc = self.pc
        j = pf['jit'] / 1000
        t0 = self._sec(n.t)
        t1 = self._sec(n.end)
        dur = t1 - t0
        human = float(self.rng.normal(0, j * 0.6))
        if n.grace:
            human = 0.0
        soft = self.o.get('soft', 0.0) if not n.con else 0.0
        leg = min(pf['leg'] / 1000, 0.45 * dur, 0.45 * (self._sec(n.prev.end) - self._sec(n.prev.t)) if n.con else 9)
        slur_out = bool(n.nxt and n.nxt.con)
        legout = min(pf['leg'] / 1000, 0.45 * dur,
                     0.45 * (self._sec(n.nxt.end) - self._sec(n.nxt.t))) if slur_out else 0
        rel = pf['rel'] / 1000
        if n.con:
            begin, fin = t0 - leg / 2, leg
        else:
            lead = min(pf['lead'] / 1000, 0.3 * dur) + soft * 0.35
            fin = max(min(pf['att'] / 1000, 0.35 * dur), 0.006) + soft
            if n.acc:
                fin *= 0.5
                lead *= 0.7
            begin = t0 - lead
        if slur_out:
            end, fout = t1 + legout / 2, legout
        else:
            gap = 0.0
            if n.nxt and not n.breath:                     # repeated or detached note
                gap = min(0.05, 0.12 * dur)
                rel = min(rel, 0.09)
            elif n.breath:
                gap = min(0.10, 0.12 * dur)
            if n.stac:
                gap = dur * 0.45
                rel = 0.07
            end, fout = t1 - gap + rel, rel * 1.25
        begin += human
        L = end - begin
        if L < 0.02:
            return
        nn = int(L * SR)
        # expression, one point every 10 ms
        k = nn // 441 + 2
        ts = begin + np.arange(k) * 0.01
        beats = pc.beat_at(ts)
        v = np.asarray(ln.v(np.clip(beats, n.t - 0.01, n.end + 0.3)))
        db = dyn_db(v) + n.gain + self._auto(beats)
        db = db + _arc(beats, n.ph, pc.arc * self.o.get('arc', 1.0))
        db = db + np.clip((n.m - n.ph[2]) * 0.10, -1.0, 1.0)
        sw = self.o.get('swell', 1.6)
        if dur > 0.7 and sw and art != 'trem':
            x = np.clip((ts - t0) / dur, 0, 1)
            db = db - sw * (1 - np.sin(np.pi * np.clip(x, 0, 1) ** 0.75)) * min(1, (dur - 0.7) / 0.8)
        if n.acc:
            db = db + 3.0 * np.exp(-np.maximum(ts - t0, 0) / 0.16) + 0.8
        vm = float(np.mean(v)) + (0.10 if n.acc else 0)
        tot = np.sqrt(sum(10 ** (l['db'] / 10) for l in layers if l['lo'] <= n.m <= l['hi']))
        g_step = 0.0
        if n.con and n.prev:
            g_step = np.sign(n.m - n.prev.m) * min(pf['glide'], 0.5 * abs(n.m - n.prev.m))
            g_step *= min(1.0, dur / 0.35)
        for li, l in enumerate(layers):
            if not l['lo'] <= n.m <= l['hi']:
                continue
            I = instrument(l['inst'])
            late = l['ms'] / 1000 + float(self.rng.normal(0, j * 0.35))
            for z_layer, w, native in self._dyn_layers(I, v, vm):
                z = I.pick(n.m, z_layer, self.rng, l['skip'])
                s = I.sample(z)
                drift = self.rng.normal(0, 2.0 if self.section else 1.5)
                base = 2 ** ((n.m - z.root + (l['cents'] + drift + self.o.get('cents', 0)) / 100) / 12)
                kk = nn // 64 + 3
                tt = np.arange(kk) * (64 / SR)
                bend = np.zeros(kk)
                if g_step:
                    bend -= g_step * np.exp(-tt / 0.040) * (tt < 0.4)
                elif not n.grace and art != 'trem' and self.o.get('scoop', 0.18):
                    bend -= self.o.get('scoop', 0.18) * np.exp(-tt / 0.030)
                if not self.section:                       # a living player is never perfectly still
                    ph = self.rng.uniform(0, 6.28, 2)
                    bend += 0.018 * np.sin(6.28 * 0.7 * tt + ph[0]) + 0.012 * np.sin(6.28 * 1.9 * tt + ph[1])
                if n.con:
                    pos = s.a + 0.6 * max(0, s.s0 - s.a) + self.rng.uniform(0, 0.10) * SR
                elif soft:
                    pos = max(0.0, s.a - 0.05 * SR)
                else:
                    p0 = s.a if s.s0 - s.a < 0.12 * SR else s.s0 - 0.10 * SR
                    pos = max(0.0, p0 - (t0 - begin) * SR * base)
                pos = min(pos, max(0, s.s1 - 0.5 * SR))
                off = I.settle(z)
                if off is not None:
                    bend -= np.interp((pos - s.a) / SR + tt * base, SETTLE, off) / 100
                ratio = base * 2.0 ** (bend / 12)
                kdark = float(np.clip((native - vm) * 0.9 + self.o.get('dark', 0.0), 0, 0.75))
                i0 = max(0, int(pos) - 32)
                span = int(nn * base * 1.03) + 256
                if i0 + span < s.s1 or s.s1 - s.s0 < 0.8 * SR:
                    src = s.data[i0:i0 + span]
                    if kdark > 0.02:
                        src = src * (1 - kdark) + s.dark[i0:i0 + span] * kdark
                    y = resample(src, pos - i0, ratio, nn)
                else:
                    src = s.data if kdark <= 0.02 else s.data * (1 - kdark) + s.dark * kdark
                    y = sustain(s, src, pos, ratio, nn)
                y = np.array(y)
                g = 10 ** ((db + l['db']) / 20) / tot * w
                y *= np.interp(np.arange(nn), np.arange(k) * 441, g)[:, None].astype(np.float32)
                fade_in(y, int(fin * SR))
                fade_out(y, int(fout * SR))
                if l['pan']:
                    y *= np.array([1 - l['pan'], 1 + l['pan']], np.float32)
                _add(self.buf, int(round((begin + late) * SR)) + self.pre, y, pc.loop)

    def _dyn_layers(self, I, v, vm):
        nat = _native(I.layers)
        if len(nat) == 1:
            return [(I.layers[0], 1.0, nat[0])]
        spread = float(np.max(v) - np.min(v))
        if not (self.section and I.name[:3] in ('vln', 'vla', 'vlc', 'cb.')) and spread < 0.25:
            i = int(np.argmin([abs(x - vm) for x in nat]))
            return [(I.layers[i], 1.0, nat[i])]
        out = []
        vv = np.interp(np.linspace(0, 1, len(v)), np.linspace(0, 1, len(v)), v)
        pos = np.interp(vv, nat, np.arange(len(nat)))
        for i, lay in enumerate(I.layers):
            w = np.clip(1 - np.abs(pos - i), 0, 1)
            w = np.sin(w * np.pi / 2)
            if w.max() > 0.12:
                out.append((lay, w, nat[i]))
        return out

    # ---- plucked, struck, short ------------------------------------------------------
    def _struck(self, ln, n, layers, kind, art, t, gain=0.0, choke=None, vscale=1.0):
        pc, pf = self.pc, self.perf
        t0 = self._sec(t)
        dur = self._sec(n.end) - self._sec(n.t)
        v = float(np.clip(ln.v(n.t), 0.03, 1.0)) * vscale
        v = float(np.clip(v + (0.13 if n.acc else 0) + self.rng.normal(0, 0.022), 0.03, 1.0))
        db = dyn_db(v) + gain + float(self._auto(t))
        db += float(_arc(np.array([n.t]), n.ph, pc.arc * 0.6 * self.o.get('arc', 1.0))[0])
        beat = n.t % pc.beats
        if self.o.get('metric', 1.0) and not n.grace:
            db += self.o.get('metric', 1.0) * (0.7 if beat < 0.01 else (-0.2 if abs(beat - round(beat)) < 0.01 else -0.9))
        db += float(np.clip((n.m - n.ph[2]) * 0.06, -0.8, 0.8))
        if n.grace:
            db -= 2.5
        tot = np.sqrt(sum(10 ** (l['db'] / 10) for l in layers if l['lo'] <= n.m <= l['hi']))
        human = float(self.rng.normal(0, pf['jit'] / 1000 * 0.7))
        # how long it may ring
        ring = self.o.get('ring')
        if kind == 'short':
            stop, rel = (0.26 if n.stac else max(0.26, dur + 0.10)), 0.10
        elif ring == 'chord':
            stop, rel = self._until_change(n) , 0.35
        elif ring is not None:
            stop, rel = float(ring), 0.5 * float(ring)
        elif kind == 'bar' or art == 'pizz':
            stop, rel = 30.0, 0.05
        else:
            stop, rel = dur + 0.02, pf['rel'] / 1000
        if n.stac and kind == 'pluck' and art != 'pizz':
            stop, rel = 0.10, 0.09
        if choke:
            stop, rel = choke, 0.05
        for l in layers:
            if not l['lo'] <= n.m <= l['hi']:
                continue
            I = instrument(l['inst'])
            nat = _native(I.layers)
            i = int(np.argmin([abs(x - v) for x in nat]))
            z = I.pick(n.m, I.layers[i], self.rng, l['skip'])
            s = I.sample(z)
            r = 2 ** ((n.m - z.root + (l['cents'] + self.rng.normal(0, 1.5)) / 100) / 12)
            kdark = float(np.clip((nat[i] - v) * 1.1 + self.o.get('dark', 0.0), 0, 0.75))
            pos = float(max(0, s.a - (0.045 if kind == 'short' else 0.03) * SR * r))
            nn = int(min((s.end - pos) / r, (stop + rel) * SR + (s.a - pos) / r))
            if nn < 64:
                continue
            i0 = max(0, int(pos) - 16)
            span = int(nn * r * 1.03) + 64
            src = s.data[i0:i0 + span]
            if kdark > 0.02:
                src = src * (1 - kdark) + s.dark[i0:i0 + span] * kdark
            off = I.settle(z)
            if off is None:
                y = np.array(resample(src, pos - i0, r, nn))
            else:
                c = np.interp((pos - s.a + np.arange(nn // 64 + 3) * 64 * r) / SR, SETTLE, off)
                y = np.array(resample(src, pos - i0, r * 2.0 ** (-c / 1200), nn))
            if pos > 0:
                fade_in(y, 200)
            if nn >= (stop + rel) * SR * 0.98:
                fade_out(y, int(min(rel * SR, nn * 0.9)))
            y *= np.float32(10 ** ((db + l['db']) / 20) / tot)
            if l['pan']:
                y *= np.array([1 - l['pan'], 1 + l['pan']], np.float32)
            begin = t0 + human + l['ms'] / 1000 - (s.a - pos) / r / SR
            _add(self.buf, int(round(begin * SR)) + self.pre, y, pc.loop)

    def _until_change(self, n):
        """Seconds until the harmony changes after note n (sustain pedal, harp damping)."""
        h = self.pc.harmony
        t = n.t + 1e-6
        for a, d, c in h:
            if a <= t < a + d:
                e = a + d
                i = h.index((a, d, c))
                # keep ringing while the next chords contain this note
                for b, dd, c2 in h[i + 1:i + 3]:
                    if n.m % 12 in c2.pcs:
                        e = b + dd
                    else:
                        break
                return max(self._sec(e) - self._sec(n.t), 0.15)
        return 1.0

    def _tremolo(self, ln, n, layers):
        rate = 12.0
        dur = self._sec(n.end) - self._sec(n.t)
        k = max(2, int(dur * rate))
        for i in range(k):
            t = n.t + n.d * i / k
            self._struck(ln, n, layers, 'bar', 'leg', t + float(self.rng.normal(0, 0.004)),
                         n.gain - 3.0 - (1.6 if i % 2 else 0) + float(self.rng.normal(0, 0.5)), vscale=0.92)

    # ---- timpani ---------------------------------------------------------------------
    def _timpani(self):
        H, R = instrument('timp.hit'), instrument('timp.roll')
        for ln in self.pt.lines:
            for n in ln.notes:
                if n.trem:
                    self._roll_note(R, n.m, n.t, n.end, ln.v, n.gain)
                    continue
                v = float(np.clip(ln.v(n.t) + (0.1 if n.acc else 0) + self.rng.normal(0, 0.02), 0.05, 1))
                nat = _native(H.layers)
                i = int(np.argmin([abs(x - v) for x in nat]))
                z = H.pick(n.m, H.layers[i], self.rng)
                s = H.sample(z)
                r = 2 ** ((n.m - z.root) / 12)
                nn = int(s.end / r)
                if n.stac:
                    nn = min(nn, int(0.22 * SR))
                y = np.array(resample(s.data, 0.0, r, nn))
                if n.stac:
                    fade_out(y, int(0.12 * SR))
                y *= np.float32(10 ** ((dyn_db(v) + n.gain) / 20))
                t = self._sec(n.t) + self.rng.normal(0, 0.003) - s.a / r / SR
                _add(self.buf, int(round(t * SR)) + self.pre, y, self.pc.loop)

    def _roll_note(self, I, m, b0, b1, vf, gain, zone=None, path=None, trim=0.0):
        if path is None:
            v1 = float(max(vf(b0), vf(b1)))
            z = I.pick(m, I.layers[-1] if v1 > 0.6 else I.layers[0], self.rng)
            s = I.sample(z)
            r = 2 ** ((m - z.root) / 12)
        else:
            s, r = K.roll(path), 1.0
        t0, t1 = self._sec(b0), self._sec(b1)
        nn = int((t1 - t0 + 0.16) * SR)
        y = np.array(sustain(s, s.data, float(s.s0), r, nn))
        k = nn // 441 + 2
        beats = self.pc.beat_at(t0 + np.arange(k) * 0.01)
        g = 10 ** ((dyn_db(np.asarray(vf(np.clip(beats, b0, b1)))) + gain + trim + self._auto(beats)) / 20)
        y *= np.interp(np.arange(nn), np.arange(k) * 441, g)[:, None].astype(np.float32)
        fade_in(y, int(0.05 * SR))
        fade_out(y, int(0.17 * SR))
        _add(self.buf, int(round(t0 * SR)) + self.pre, y, self.pc.loop)

    # ---- everything else you can hit -------------------------------------------------
    def _perc(self, h):
        kind, beat, name, v, gain, *rest = h
        if kind == 'hit':
            v = float(np.clip(v + self.rng.normal(0, 0.03), 0.05, 1))
            s, native = K.hit(name, v, self.rng)
            y = np.array(s.data)
            trim = K.KIT[name][1]
            choke = rest[0]
            if native - v > 0.05:
                kd = float(np.clip((native - v) * 0.8, 0, 0.6))
                y = y * (1 - kd) + s.dark * kd
            if choke:
                y = y[:int((choke + 0.15) * SR) + s.a].copy()
                fade_out(y, int(0.15 * SR))
            t = self._sec(beat) + float(self.rng.normal(0, 0.003)) - s.a / SR
        elif kind == 'swell':
            s, pk = K.swell(name)
            y = np.array(s.data)
            trim = K.SWELL[name][1]
            if rest[0]:
                y = y[:pk + int((rest[0] + 0.25) * SR)].copy()
                fade_out(y, int(0.3 * SR))
            t = self._sec(beat) - pk / SR
        else:
            length, midi = rest
            v0, v1 = v
            vf = lambda b: np.interp(b, [beat, beat + length], [v0, v1])      # noqa: E731
            if midi is not None:
                self._roll_note(instrument('timp.roll'), midi, beat, beat + length, vf, gain)
            else:
                self._roll_note(None, None, beat, beat + length, vf, gain, path=name, trim=K.ROLL[name][1])
            return
        y = y * np.float32(10 ** ((dyn_db(v) + gain + trim + float(np.mean(self._auto(beat)))) / 20))
        _add(self.buf, int(round(t * SR)) + self.pre, y.astype(np.float32), self.pc.loop)
