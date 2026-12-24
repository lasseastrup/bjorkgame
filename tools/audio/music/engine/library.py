"""Instrument definitions and sample preparation.

An instrument is a set of zones (one recording each) with a *measured* root pitch, a
dynamic layer and a round robin index. `prepare()` turns a raw recording into something a
sampler can use: silence trimmed, rumble removed, channels balanced, sustain levelled so
that dynamics come from the score instead of from the recording session, loudness
normalised with K weighting so that every instrument answers equally to the same dynamic.
"""
import hashlib
import json
import os
import re
from collections import OrderedDict, namedtuple
from functools import lru_cache

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfilt

from . import pitch as P
from .config import CACHE, PITCHMAP, SR, VSCO

Zone = namedtuple('Zone', 'path root layer rr')

# ---------------------------------------------------------------------------------------
# What there is. `shift` is the octave error of the file names (proved by --measure).
# kinds: sus (bowed/blown, can be sustained), short (spiccato, staccato), pluck (rings and
#        decays: pizzicato, harp, piano), bar (glockenspiel...: one partial carries the pitch)
# ---------------------------------------------------------------------------------------
_N = r'(?P<n>[A-G]#?\d)'
S = 'Strings/'
W = 'Woodwinds/'
B = 'Brass/'
INSTR = {
    'vln.sus':  (S + 'Violin Section/susVib', _N + r'_v(?P<l>\d)', 12, 'sus'),
    'vln.trem': (S + 'Violin Section/Trem', _N + r'_v(?P<l>\d)', 12, 'sus'),
    'vln.spic': (S + 'Violin Section/Spic', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'vln.pizz': (S + 'Violin Section/Pizz', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'pluck'),
    'vla.sus':  (S + 'Viola Section/susvib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'vla.trem': (S + 'Viola Section/trem', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'vla.spic': (S + 'Viola Section/spic', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'vla.pizz': (S + 'Viola Section/pizz', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'pluck'),
    'vlc.sus':  (S + 'Cello Section/susvib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'vlc.trem': (S + 'Cello Section/trem', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'vlc.spic': (S + 'Cello Section/spic', _N + r'_v(?P<l>\d)_RR(?P<r>\d)', 12, 'short'),
    'vlc.pizz': (S + 'Cello Section/pizzT', _N + r'_v(?P<l>\d)_RR(?P<r>\d)', 12, 'pluck'),
    'cb.sus':   (S + 'Solo Contrabass/SusVib', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'cb.nv':    (S + 'Solo Contrabass/SusNV', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'cb.trem':  (S + 'Solo Contrabass/Trem', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'cb.spic':  (S + 'Solo Contrabass/Spic', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'cb.pizz':  (S + 'Solo Contrabass/Pizz', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'pluck'),
    'svn.sus':  (S + 'Solo Violin/Arco Vib', _N + r'_(?P<l>[pf])', 0, 'sus'),
    'svn.trem': (S + 'Solo Violin/Trem', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'svn.spic': (S + 'Solo Violin/spic', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'svn.pizz': (S + 'Solo Violin/Pizz', _N + r'_(?P<l>[pf])(?:_RR(?P<r>\d))?', 0, 'pluck'),
    'harp':     (S + 'Harp', _N + r'_(?P<l>m?[pf])', 0, 'pluck'),
    'picc.sus': (W + 'Piccolo/Sus', _N + r'_sustain(?P<r>\d)', 12, 'sus'),
    'picc.stac': (W + 'Piccolo/Stac', _N + r'_staccato(?P<r>\d)', 12, 'short'),
    'fl.vib':   (W + 'Flute/susvib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'fl.exp':   (W + 'Flute/expvib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'fl.nv':    (W + 'Flute/susNV', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'fl.stac':  (W + 'Flute/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'ob.vib':   (W + 'Oboe/Vib', _N + r'_v(?P<l>\d)', 12, 'sus'),
    'ob.sus':   (W + 'Oboe/Sus', _N + r'_v(?P<l>\d)', 12, 'sus'),
    'ob.stac':  (W + 'Oboe/Stacc', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'cl.sus':   (W + 'Clarinet/susLong', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'cl.stac':  (W + 'Clarinet/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'bn.vib':   (W + 'Bassoon/vib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'bn.sus':   (W + 'Bassoon/sus', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'bn.stac':  (W + 'Bassoon/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'hn.sus':   (B + 'F Horn/sus', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'hn.stac':  (B + 'F Horn/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'hn.mute':  (B + 'F Horn/mute', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'tp.sus':   (B + 'Trumpet/sus', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'tp.vib':   (B + 'Trumpet/susvib', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'tp.stac':  (B + 'Trumpet/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'tp.str':   (B + 'Trumpet/straightM-sus', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'tp.har':   (B + 'Trumpet/harmonM-sus', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'tb.sus':   (B + 'Tenor Trombone/sus', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'tb.vib':   (B + 'Tenor Trombone/vib', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'tb.stac':  (B + 'Tenor Trombone/stac', _N + r'_v(?P<l>\d)_rr?(?P<r>\d)', 12, 'short'),
    'tbo.sus':  (B + 'OldTrombone/Sustain', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'sus'),
    'tbo.short': (B + 'OldTrombone/Short', _N + r'_v(?P<l>\d)_(?P<r>\d)', 12, 'short'),
    'tbo.fall': (B + 'OldTrombone/Fall', _N + r'_(?P<r>\d)', 12, 'short'),
    'tu.sus':   (B + 'Tuba/sus', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'sus'),
    'tu.stac':  (B + 'Tuba/stac', _N + r'_v(?P<l>\d)_rr(?P<r>\d)', 12, 'short'),
    'glock':    ('Percussion/Glock', _N, 12, 'bar'),
    'xylo':     ('Percussion/Xylo', _N, 12, 'bar'),
    'marimba':  ('Percussion/Marimba', _N, 12, 'bar'),
    'piano':    ('Keys/Upright Piano', r'dyn(?P<l>\d)_rr(?P<r>\d)_(?P<i>\d+)', lambda i: 21 + 2 * i, 'pluck'),
    'piano2':   ('Keys/Upright Nr1', _N + r'_(?P<l>pp|mf|f)_RR(?P<r>\d)', 0, 'pluck'),
    'organ.soft': ('Keys/Organ/Quiet', r'Man3Quiet_(?P<i>\d+)', lambda i: i - 86, 'sus'),
    'organ.pedal': ('Keys/Organ/Quiet', r'PedalQuiet_(?P<i>\d+)', lambda i: i - 28, 'sus'),
    'organ.full': ('Keys/Organ/Loud', r'Man3Open_(?P<i>\d+)', lambda i: i + 23, 'sus'),
    'organ.bass': ('Keys/Organ/Loud', r'Rode_Pedal_(?P<i>\d+)', lambda i: i + 23, 'sus'),
}

#: Files whose name is wrong by something other than the folder's octave (sounding MIDI).
MISLABELLED = {
    'DCClar_susLong_F#5_v1_rr1_sum.wav': 89,   # is an F6
    'DCClar_susLong_F#5_v2_rr1_sum.wav': 89,
    'DCClar_susLong_F#5_v3_rr1_sum.wav': 89,
    'trem_B2_v2_1.wav': 47,                    # is the missing B2, one octave off the others
    'BKCtbss_Trem_G0_v1_rr1.wav': 32,          # is a (flat) G#1
    'BKCtbss_Trem_G0_v2_rr1.wav': 32,
}

#: Timpani are not named at all. The pitch is the (1,1) mode, whose partials go 1 : 1.5 : 1.95 :
#: 2.4 : 2.9; measured on 28 hits and 10 rolls.
TIMPANI = {1: 89.7, 2: 122.1, 3: 142.6, 4: 169.0, 5: 191.6}
TIMPANI_ROLL = {1: 92.0, 2: 127.0, 3: 144.0, 4: 167.5, 5: 195.0}

_T = 'Percussion/Timpani/Timpani{}_Hit_v{}_rr{}_Sum.wav'
_hz = P.hz_to_midi
#: zones that do not come out of a folder scan: (kind, [Zone])
FIXED = {
    'timp.hit': ('drum', [Zone(_T.format(d, v, r), float(_hz(f)), {1: 1, 3: 2, 4: 3}[v], r)
                          for d, f in TIMPANI.items() for v in ((1, 3) if d == 1 else (1, 3, 4)) for r in (1, 2)]),
    'timp.roll': ('sus', []),                                   # filled below
    # tubular bells: the strike note is half of partial 4 (measured, within 4 cents of the names)
    'bells': ('pluck', [Zone('Percussion/TB_hit_C4_v4_rr1.wav', 60.05, 1, 1),
                        Zone('Percussion/TB_hit_G4_v4_rr1.wav', 67.04, 1, 1),
                        Zone('Percussion/TB_hit_C5_v4_rr1.wav', 72.07, 1, 1),
                        Zone('Percussion/TB_hit_F5_v3_rr1.wav', 77.06, 1, 1)]),
}
for _f in sorted(os.listdir(os.path.join(VSCO, 'Percussion/Timpani/Rolls'))):
    _m = re.search(r'Timpani(\d).*_v(\d)', _f)
    if _m:
        FIXED['timp.roll'][1].append(Zone('Percussion/Timpani/Rolls/' + _f,
                                          float(_hz(TIMPANI_ROLL[int(_m.group(1))])), int(_m.group(2)), 1))

_LAYER = {'p': 1, 'pp': 1, 'mp': 2, 'mf': 2, 'f': 3, None: 1}


def scan(inst):
    """[(relative path, expected midi, layer, rr)] for one instrument."""
    folder, rx, shift, _ = INSTR[inst]
    out = []
    for f in sorted(os.listdir(os.path.join(VSCO, folder))):
        if not f.endswith('.wav'):
            continue
        m = re.search(rx, f)
        if not m:
            continue
        g = m.groupdict()
        if callable(shift):
            midi = shift(int(g['i']))
        else:
            midi = P.note_to_midi(g['n']) + shift
        midi = MISLABELLED.get(f, midi)
        l = g.get('l')
        l = int(l) if l and l.isdigit() else _LAYER[l]
        out.append((folder + '/' + f, midi, l, int(g.get('r') or 1)))
    return out


def measure_all(verbose=True):
    """Measure every pitched sample two independent ways and write pitchmap.json.

    1. harmonic comb on a zero padded spectrum (sub-cent resolution, proves the octave)
    2. YIN (time domain periodicity)
    A recording on which the two disagree by more than 14 cents has no trustworthy pitch
    (lipped, strangled or out of tune with itself) and is left out of the instrument.
    """
    table = {}
    report = []
    for inst, (_, _, _, kind) in INSTR.items():
        devs, bad, agree = [], [], []
        for path, midi, layer, rr in scan(inst):
            x, sr = sf.read(os.path.join(VSCO, path), always_2d=True, dtype='float64')
            m = x.mean(1)
            name = path.split('/')[-1]
            if np.abs(m).max() < 1e-5:
                bad.append((name, 'silent'))
                continue
            harm = 1 if kind == 'bar' else (5 if inst.startswith(('piano', 'harp')) else 10)
            got, octave = P.measure(m, sr, midi, 'sus' if kind == 'sus' else 'short', harm)
            hz = float(P.midi_to_hz(got))
            seg = P._segment(m, sr, 'sus' if kind == 'sus' else 'short')
            w = int(np.clip(4 * sr / hz, 1024, 4096))
            seg = np.concatenate([seg[:sr * 3], np.zeros(64)])
            _, f, q = P.yin(seg, sr, hz * 0.7, hz * 1.45, w, 512)
            ok = (f > 0) & (q < 0.35)
            second = float(np.median(P.hz_to_midi(f[ok]))) if ok.sum() else None
            dev = (got - midi) * 100
            diff = None if second is None else (second - got) * 100
            final = got
            if kind == 'bar' or diff is None:
                if kind != 'bar':
                    bad.append((name, f'comb only {dev:+.0f}c'))
            elif abs(diff) <= (25 if inst.startswith(('piano', 'organ')) else 14):
                agree.append(diff)
                final = got if inst.startswith(('piano', 'organ')) else (got + second) / 2
            elif kind == 'sus' and np.median(q[ok]) < 0.3 and abs(second - midi) < 0.4:
                # bow noise fooled the comb; a steady periodicity is the better witness
                final = second
                bad.append((name, f'yin only {dev + diff:+.0f}c (comb {dev:+.0f}c)'))
            else:
                bad.append((name, f'dropped: comb {dev:+.0f}c, yin {dev + diff:+.0f}c'))
                table[path] = None
                continue
            dev = (final - midi) * 100
            if abs(dev) > 62:
                bad.append((name, f'dropped: {dev:+.0f}c'))
                table[path] = None
                continue
            got = final
            if octave != 'ok':
                bad.append((name, f'octave check says {octave} ({dev:+.0f}c)'))
            table[path] = round(got, 4)
            devs.append(dev)
        d = np.array(devs) if devs else np.zeros(1)
        a = np.array(agree) if agree else np.zeros(1)
        line = (f'{inst:12s} {len(devs):3d} used  deviation from the note name {d.mean():+6.1f}c '
                f'({d.min():+6.1f}..{d.max():+6.1f})  the two methods differ by {np.abs(a).mean():4.1f}c')
        report.append((line, bad))
        if verbose:
            print(line, flush=True)
            for b in bad:
                print('      -', *b, flush=True)
    with open(PITCHMAP, 'w') as fh:
        json.dump(table, fh, indent=0, sort_keys=True)
    return report


# ---------------------------------------------------------------------------------------
# Loudness: everything is normalised with the K weighting of ITU-R BS.1770
# ---------------------------------------------------------------------------------------
_K1 = np.array([[1.5308412300503478, -2.6509799951547297, 1.1690790799215869,
                 1.0, -1.6636551132560204, 0.7125954280732254]])          # high shelf, 44.1 kHz
_K2 = np.array([[1.0, -2.0, 1.0, 1.0, -1.9891696736297957, 0.9891990357870394]])   # RLB


def k_weight(x):
    return sosfilt(np.vstack([_K1, _K2]), x, axis=0)


REF = 0.1          # K weighted RMS of a prepared sample's body


def _rms_track(x, win, hop):
    """Sliding RMS (power summed over channels) with window `win`, one value per hop."""
    p = (x ** 2).sum(1) if x.ndim > 1 else x ** 2
    c = np.concatenate([[0.0], np.cumsum(p, dtype=np.float64)])
    n = max(1, (len(p) - win) // hop + 1)
    i = np.arange(n) * hop
    return np.sqrt(np.maximum((c[np.minimum(i + win, len(p))] - c[i]) / win, 1e-20))


def _balance(x, a, b):
    """Close microphones exaggerate where a player happened to stand: even out L and R."""
    l, r = np.sqrt((x[a:b, 0] ** 2).mean() + 1e-20), np.sqrt((x[a:b, 1] ** 2).mean() + 1e-20)
    g = np.clip((r / l) ** 0.5, 10 ** (-7 / 20), 10 ** (7 / 20))
    return x * np.array([g, 1 / g])


Sample = namedtuple('Sample', 'data dark a s0 s1 end root')
# data/dark: float32 stereo (dark = softly struck version) | a: attack point in samples
# s0..s1: steady region (sus only) | end: usable length


def _prepare_sus(x, f0):
    hop = 441
    x = sosfilt(butter(4, 24.0 if f0 is None else max(24.0, min(0.6 * f0, 350.0)), 'hp', fs=SR, output='sos'), x, axis=0)
    k = k_weight(x)
    e = _rms_track(k, 2205, hop)
    pk = np.percentile(e, 98)
    act = np.where(e > pk * 0.1)[0]
    i0, i1 = act[0], act[-1]
    n = i1 - i0
    plateau = np.median(e[i0 + int(n * 0.15): i0 + int(n * 0.85)])
    ok = np.where(e[i0:i1 + 1] > plateau * 0.68)[0] + i0
    s0, s1 = int(ok[0]) * hop, int(ok[-1]) * hop
    x = _balance(x, s0, s1)
    # ride the fader: slow level changes of the player are removed so ours can replace them
    ks = _rms_track(k, 8820, hop)
    ks = np.pad(ks, (10, max(0, len(e) - len(ks) + 10)), mode='edge')[:len(e) + 20]
    ks = np.exp(gaussian_filter1d(np.log(ks), 22))
    g = np.clip((plateau / ks) ** 0.85, 10 ** (-9 / 20), 10 ** (8 / 20))
    j0, j1 = s0 // hop, max(s0 // hop + 1, s1 // hop - 12)
    g[:j0] = g[j0]
    g[j1:] = g[j1]
    t = np.arange(len(x)) / hop
    x = x * np.interp(t, np.arange(len(g)), g)[:, None]
    x *= REF * np.sqrt(2) / plateau
    # onset: first time the note is within 32 dB of its body, 8 ms of pre-roll
    fine = _rms_track(k_weight(x), 220, 110)
    on = int(np.argmax(fine > REF * np.sqrt(2) * 10 ** (-32 / 20))) * 110
    on = max(0, on - 350)
    a = int(np.argmax(fine > REF * np.sqrt(2) * 10 ** (-8 / 20))) * 110 - on
    x = x[on:]
    end = min(len(x), s1 - on + int(0.9 * SR))
    x = x[:end].copy()
    s0, s1 = max(s0 - on, 0), max(s1 - on, 1)
    body = _rms_track(k_weight(x[s0:s1]), 4410, 4410)
    x *= REF * np.sqrt(2) / np.median(body)
    # thumps and page turns after the note: stop before them
    loud = np.abs(x[s1:]).max(1) if len(x) > s1 else np.zeros(1)
    lim = 1.15 * np.abs(x[s0:s1]).max()
    if len(loud) and loud.max() > lim:
        x = x[:s1 + max(int(np.argmax(loud > lim)) - 900, 441)]
    f = min(len(x), 4410)
    x[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    return x, max(a, 0), s0, min(s1, len(x))


def _prepare_hit(x, f0, kind):
    lo = 22.0 if f0 is None else max(24.0, min(0.55 * f0, 400.0))
    x = sosfilt(butter(3, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    e = _rms_track(x, 132, 44)
    first = e[:int(0.6 * SR / 44)]
    pk = first.max()
    on = max(0, int(np.argmax(e > pk * 10 ** (-38 / 20))) * 44 - 88)
    x = x[on:]
    a = max(0, int(np.argmax(e > pk * 0.5)) * 44 - on)
    x = _balance(x, 0, min(len(x), a + SR // 2))
    k = k_weight(x)
    w = {'short': 0.18, 'pluck': 0.30, 'bar': 0.30}.get(kind, 0.30)
    if kind == 'gesture':                          # chimes, scrapes, crescendos: the loudest moment counts
        body = _rms_track(k, int(0.4 * SR), 441).max()
    else:
        body = np.sqrt((k[:a + int(w * SR)] ** 2).sum(1).mean() + 1e-20)
    x = x * (REF * np.sqrt(2) / body)
    # when a decaying note sinks into its own room noise, take it out gently
    ee = _rms_track(x, 4410, 441)
    nz = ee[ee > 1e-7]
    if len(nz) > 60 and kind != 'gesture':
        floor = np.percentile(nz[-60:], 30)
        hot = np.where(ee > floor * 2.2)[0]
        stop = (hot[-1] if len(hot) else len(ee) - 1) * 441 + 4410
        if stop < len(x) - 4410 and floor < ee.max() * 0.05:
            f = min(int(0.6 * SR), stop)
            g = np.ones(len(x))
            g[stop - f:stop] = np.cos(np.linspace(0, np.pi / 2, f)) ** 2
            g[stop:] = 0
            x = (x * g[:, None])[:stop]
    f = min(len(x), 2205)
    x[-f:] *= np.linspace(1, 0, f)[:, None]
    return x, a, 0, len(x)


_shelf, _used = OrderedDict(), 0
SHELF = 0.4e9                       # bytes of prepared samples to keep in memory


def load(path, root, kind):
    """Prepared sample, cached on disk; the ones used most recently stay in memory."""
    global _used
    k = (path, root, kind)
    if k in _shelf:
        _shelf.move_to_end(k)
        return _shelf[k]
    s = _shelf[k] = _load(path, root, kind)
    _used += s.data.nbytes + s.dark.nbytes
    while _used > SHELF and len(_shelf) > 1:
        old = _shelf.popitem(last=False)[1]
        _used -= old.data.nbytes + old.dark.nbytes
    return s


def _load(path, root, kind):
    key = hashlib.md5(f'v9|{path}|{root}|{kind}'.encode()).hexdigest()[:16]
    fn = os.path.join(CACHE, 'samples', key + '.npz')
    if os.path.exists(fn):
        try:
            z = np.load(fn)
            return Sample(z['x'], z['d'], int(z['a']), int(z['s0']), int(z['s1']), len(z['x']), root)
        except Exception:
            os.remove(fn)
    x, sr = sf.read(os.path.join(VSCO, path), always_2d=True, dtype='float64')
    assert sr == SR, path
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    f0 = None if root is None else float(P.midi_to_hz(root))
    if kind == 'sus':
        x, a, s0, s1 = _prepare_sus(x, f0)
    else:
        x, a, s0, s1 = _prepare_hit(x, f0, kind)
    fc = 2200.0 if f0 is None else np.clip(f0 * 3.0, 700, 4500)
    d = sosfilt(butter(1, fc, 'lp', fs=SR, output='sos'), x, axis=0)
    x, d = x.astype(np.float32), d.astype(np.float32)
    tmp = fn + f'.{os.getpid()}.npz'
    np.savez(tmp, x=x, d=d, a=a, s0=s0, s1=s1)
    os.replace(tmp, fn)
    return Sample(x, d, a, s0, s1, len(x), root)


class Instrument:
    """Zones of one instrument, looked up by pitch, dynamic layer and round robin."""
    _map = None

    def __init__(self, name):
        if Instrument._map is None:
            with open(PITCHMAP) as fh:
                Instrument._map = json.load(fh)
        self.name = name
        if name in FIXED:
            self.kind, self.zones = FIXED[name]
        else:
            self.kind = INSTR[name][3]
            self.zones = [Zone(p, Instrument._map[p], 1 if name == 'harp' else l, r)
                          for p, _, l, r in scan(name) if Instrument._map.get(p) is not None]
        self.layers = sorted({z.layer for z in self.zones})
        self.lo = min(z.root for z in self.zones)
        self.hi = max(z.root for z in self.zones)
        self._last = {}
        self._settle = {}

    def pick(self, midi, layer, rng, skip=0):
        """Nearest recording. skip=1 takes the next pitch instead: a second desk of players."""
        zs = [z for z in self.zones if z.layer == layer]
        roots = sorted({round(z.root) for z in zs}, key=lambda r: (abs(r - midi), r))
        r = roots[min(skip, len(roots) - 1)]
        if skip and abs(r - midi) > 4.5:
            r = roots[0]
        if abs(r - midi) > 4 and len(self.layers) > 1:       # hole in this layer: borrow
            alt = sorted(self.zones, key=lambda z: (abs(z.root - midi), abs(z.layer - layer)))[0]
            if abs(alt.root - midi) < abs(r - midi) - 1.5:
                return alt
        c = [z for z in zs if round(z.root) == r]
        if len(c) > 1:
            c = [z for z in c if z.path != self._last.get((r, layer))] or c
        z = c[int(rng.integers(len(c)))]
        self._last[(r, layer)] = z.path
        return z

    def sample(self, z):
        return load(z.path, z.root, self.kind)

    def settle(self, z):
        """Players land beside the note and correct themselves; in a quick note only the wrong part is
        heard. Cents away from the root at the times SETTLE after the attack (or None: cannot tell)."""
        if not (self.kind in ('sus', 'short') or self.name.endswith('pizz')) or z.root is None:
            return None
        fn = os.path.join(CACHE, 'samples', f'settle-{self.name}.json')
        if not self._settle and os.path.exists(fn):
            with open(fn) as fh:
                self._settle = json.load(fh)
        k = f'{z.path}|{z.root}'
        if k not in self._settle:
            d = _follow(self.sample(z), self.kind)
            self._settle[k] = None if d is None else [round(float(v), 1) for v in d]
            with open(f'{fn}.{os.getpid()}', 'w') as fh:
                json.dump(self._settle, fh)
            os.replace(fh.name, fn)
        return self._settle[k]


SETTLE = np.arange(0, 0.71, 0.05)


def _follow(s, kind):
    """The pitch of a prepared sample just after its attack, see Instrument.settle."""
    short = kind == 'short'
    hz = float(P.midi_to_hz(s.root))
    w = int(np.clip((4 if short else 5) * SR / hz, 400, 4096))
    a = max(0, s.a - 441) if short else s.a
    seg = s.data[a:a + int((0.35 if short else 0.75) * SR) + 2 * w].mean(1).astype(np.float64)
    if len(seg) < 4 * w:
        return None
    t, f, q = P.yin(np.concatenate([seg, np.zeros(64)]), SR, hz * 0.8, hz * 1.3, w, 256 if kind == 'sus' else 128)
    c = (P.hz_to_midi(np.maximum(f, 1.0)) - s.root) * 100
    p = np.concatenate([[0], np.cumsum(seg ** 2)])
    i = (t * SR).astype(int)
    e = p[np.minimum(i + w // 2, len(seg))] - p[np.maximum(i - w // 2, 0)]
    if short:                                       # a staccato note is its first tenth of a second, the rest is room
        ok = (f > 0) & (q < 0.3) & (np.abs(c) < 90) & (e > 0.06 * e.max(initial=0))
        return np.full(len(SETTLE), np.clip(np.average(c[ok], weights=e[ok]), -45, 45)) if ok.sum() >= 4 else None
    ok = (f > 0) & (q < 0.25) & (np.abs(c) < 60) & (e > 0.01 * e.max(initial=0))
    if kind == 'pluck':
        ok &= t > 0.05                              # the first moment is wood and finger
    if ok.sum() < 6 or ok.sum() < (0.15 if kind == 'pluck' else 0.4) * len(ok):
        return None
    # a quarter of a second at a time, so that the vibrato stays
    e = np.sqrt(e) if kind == 'pluck' else np.ones(len(e))
    d = np.array([np.average(c[ok], weights=e[ok] * np.exp(-0.5 * ((t[ok] - u) / 0.09) ** 2) + 1e-9 * e.max()) for u in SETTLE])
    return np.clip(d, -45, 45) * np.interp(SETTLE, [0.5, 0.7], [1, 0])


@lru_cache(maxsize=None)
def instrument(name):
    return Instrument(name)
