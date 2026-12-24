"""From a Piece to files: play the parts, place them, master, encode, describe."""
import json
import os
import shutil
import subprocess
import tempfile

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d

from . import mix as M
from . import verify as V
from .config import CACHE, OUT, SR
from .patches import PATCH
from .perform import Player
from .score import dyn_db
from .space import SEATS, Room

PAD = 0.5                       # seconds of loop repeated before and after the loop


class Tape(dict):
    """{part: audio}, kept on disk: thirty parts of ninety seconds would fill a gigabyte of memory."""

    def __init__(self):
        super().__init__()
        self.reel = tempfile.TemporaryDirectory(dir=CACHE, prefix='tape-')
        self.n = 0

    def __setitem__(self, k, x):
        if x is not None:
            self.n += 1
            fn = os.path.join(self.reel.name, f'{self.n}.npy')
            np.save(fn, x)
            x = np.load(fn, mmap_mode='r')
        super().__setitem__(k, x)


def loop_samples(piece):
    return int(round(piece.seconds * SR))


def play(piece, log=print):
    """Returns (mix (N, 2) before mastering, {part: placed dry signal}, {solo part: raw signal}, room)."""
    pre = 0 if piece.loop else int(piece.meta.get('pre', 0.12) * SR)
    N = loop_samples(piece) + (0 if piece.loop else pre + int(piece.tail * SR))
    raw, gain = Tape(), {}
    for name, part in piece.parts.items():
        x = Player(piece, part, N, pre).render()
        if not np.abs(x).max() > 0:
            log(f'   {name}: silent')
            continue
        eq = part.opt.get('eq', TONE.get(part.patch))
        raw[name] = M.shape(x.astype(np.float64), eq, piece.loop).astype(np.float32) if eq else x
        gain[name] = part.opt.get('gain', 0.0) + BALANCE.get(part.patch, 0.0) + _density(piece, part, raw[name], pre)
    ride = _ride(piece, raw, gain, pre)
    hand = _conductor(piece, N, pre)
    room = Room(piece.room, N, piece.loop, piece.wet)
    stems = Tape()
    for name, x in list(raw.items()):
        part = piece.parts[name]
        seat = part.opt.get('seat')
        if part.patch == 'perc':
            seat = seat or _perc_seat(part)
        seat = seat or (part.patch if part.patch in SEATS else 'smallperc')
        if name in ride:
            x = x * ride[name][:, None]
        if hand is not None:
            x = x * hand
        stems[name] = room.place(x, seat, gain=gain[name], wet=part.opt.get('wet', 0.0), width=part.opt.get('width'),
                                 xy=part.opt.get('xy'), near=part.opt.get('near', 0.0)).T.astype(np.float32)
        if name not in piece.meta.get('solo', []):
            raw[name] = None                                     # only the solo parts are measured later
    y = room.finish(piece.meta.get('late', 0.0)).T
    return y, stems, raw, room


def _density(piece, part, x, pre):
    """A part should sound as loud as its written dynamic, whether it plays one note at a time or a
    cascade of forty: the correction in dB."""
    if part.patch in ('perc', 'timpani') or not part.lines:
        return 0.0
    e = M.energy(x)
    n = len(e)
    want = np.zeros(n)
    struck = PATCH[part.patch]['perf']['leg'] == 0
    for ln in part.lines:
        for q in ln.notes:
            t0, t1 = float(piece.sec(q.t)), float(piece.sec(q.end))
            if struck or q.art in ('pizz', 'spic', 'stac') or part.opt.get('art') in ('pizz', 'spic'):
                t1 = t0 + 0.3
            a, b = int((t0 + pre / SR) * 10), max(int((t1 + pre / SR) * 10), int((t0 + pre / SR) * 10) + 1)
            if a >= n:
                continue
            i = np.arange(a, min(b, n))
            v = 10 ** ((dyn_db(np.asarray(ln.v(piece.beat_at(i / 10 - pre / SR)))) + q.gain) / 10)
            want[i] = np.maximum(want[i], v)
    on = want > 0
    if on.sum() < 3:
        return 0.0
    c = 10 * np.log10(want[on].sum() / (e[on].sum() + 1e-20)) - 18.3          # one note at v = 1.0 measures -18.3 dB
    return float(np.clip(c, -11.0, 3.0))


def _conductor(piece, N, pre):
    """meta['levels'] = [(bar, dB), ...]: the whole orchestra louder or softer, linear in between."""
    pts = piece.meta.get('levels')
    if not pts:
        return None
    b = piece.beat_at((np.arange(0, N + 441, 441) - pre) / SR)
    g = np.interp(b, [(k - 1) * piece.beats for k, _ in pts], [d for _, d in pts])
    return (10 ** (np.interp(np.arange(N), np.arange(len(g)) * 441, g) / 20)).astype(np.float32)[:, None]


def _ride(piece, raw, gain, pre):
    """The mix engineer's hand on the fader: keep the tune in front.

    meta['tune'] = [(bar, [parts that carry the tune from here on], wanted distance)]. In a window
    of about two bars the tune is compared with everything else while it sounds (in its rests the
    others may answer); half of what is missing is given to the tune and half taken from the band."""
    tune = piece.meta.get('tune')
    if not tune:
        return {}
    E = {k: M.energy(x) * 10 ** (gain[k] / 10) for k, x in raw.items()}
    n = len(next(iter(E.values())))
    beats = piece.beat_at(np.arange(n) / 10 - pre / SR)
    who = np.searchsorted([(b - 1) * piece.beats - 1e-6 for b, *_ in tune], beats, side='right') - 1
    who = np.clip(who, 0, len(tune) - 1)
    is_t = {k: np.array([k in tune[i][1] for i in range(len(tune))])[who] for k in E}
    T = sum(np.where(is_t[k], e, 0) for k, e in E.items())
    R = sum(np.where(is_t[k], 0, e) for k, e in E.items())
    goal = np.array([t[2] if len(t) > 2 else piece.meta.get('lead', 0.0) for t in tune])[who]
    w = int(2 * piece.beats * 60 / piece.bpm * 10) | 1
    win = np.hanning(w + 2)[1:-1]
    win /= win.sum()
    sm = lambda z: np.convolve(np.pad(z, w // 2, mode='wrap' if piece.loop else 'edge'), win, 'valid')    # noqa: E731
    on = (T > 0.025 * maximum_filter1d(T, 2 * w + 1, mode='wrap' if piece.loop else 'nearest')) & (T > 1e-9)
    T, R, on = sm(T * on), sm(R * on), sm(on * 1.0)
    d = np.where((on > 0.02) & (R > 1e-9), np.clip(goal - 10 * np.log10((T + 1e-12) / (R + 1e-12)), -4.0, 12.0), 0)
    on = np.minimum(on, 0.3)
    d = sm(d * on) / np.maximum(sm(on), 1e-3)
    t = np.arange(len(next(iter(raw.values())))) / M.HOP - 0.5
    out = {}
    for k in raw:
        g = np.where(is_t[k], 0.5, -0.5) * d * piece.meta.get('ride', 1.0)
        g = np.convolve(np.pad(g, 2, mode='edge'), [.1, .2, .4, .2, .1], 'valid')
        out[k] = (10 ** (np.interp(t, np.arange(n), g) / 20)).astype(np.float32)
    piece.meta['ridden'] = (round(float(d.min()), 1), round(float(d.max()), 1))
    return out


#: written dynamics are equal loudness; this is how strong the instruments are in life
BALANCE = {
    'violins1': 0.0, 'violins2': -1.5, 'violas': -1.5, 'celli': -0.5, 'basses': 0.0, 'fiddle': 0.0, 'solocello': 0.0,
    'solobass': 0.0, 'harp': -2.0, 'piano': 0.0, 'oldpiano': 0.0, 'glock': -4.5, 'xylo': -4.0, 'marimba': -2.0,
    'organ': -4.0, 'organpedal': -3.0, 'organfull': -2.0, 'organbass': -2.0, 'piccolo': -5.0, 'flute': -1.0,
    'flutes': -1.0, 'oboe': -1.5, 'clarinet': -1.0, 'clarinets': -1.0, 'bassoon': -0.5, 'bassoons': -0.5,
    'horn': 0.0, 'horns': 1.0, 'trumpet': 0.0, 'trumpets': 0.5, 'trombone': 0.0, 'trombones': 0.5, 'tuba': 0.0,
    'timpani': 2.0, 'bells': -4.0, 'perc': 0.0,
}


#: colour of each voice, (Hz, dB): bows without rosin glare, horns with some blaze
TONE = {
    'violins1': [(150, 0), (450, 1.0), (1800, -1.0), (3200, -4.0), (5500, -3.0), (9000, -1.0)],
    'violins2': [(150, 0), (450, 0.5), (1800, -1.0), (3200, -3.5), (5500, -2.5), (9000, -1.0)],
    'violas': [(120, 0), (300, -1.0), (2500, -1.0), (5000, 0)],
    'celli': [(70, 0), (230, -1.5), (600, 0), (2500, 1.5), (6000, 1.5)],
    'basses': [(45, 0), (80, 1.0), (220, -2.0), (700, 0), (3000, 1.0)],
    'fiddle': [(180, 0), (600, 1.0), (2400, -2.0), (3600, -4.0), (7000, -2.0), (11000, 0)],
    'horns': [(90, 0), (300, -1.0), (700, 0.5), (1500, 3.5), (3500, 5.0), (7000, 3.0)],
    'horn': [(90, 0), (300, -1.0), (700, 0), (1500, 2.0), (3500, 3.0), (7000, 2.0)],
    'tuba': [(50, 0), (200, -1.5), (800, 1.5), (3000, 2.0)],
    'harp': [(60, 0), (300, -1.0), (1500, 1.5), (4000, 4.0), (9000, 4.0)],
    'piano': [(50, 0), (300, -1.5), (1500, 1.0), (4000, 3.0), (9000, 3.0)],
    'marimba': [(80, 0), (250, -1.0), (1500, 1.5), (5000, 3.0)],
    'glock': [(300, -6), (900, 0), (4000, 0), (9000, -2.0)],
    'organ': [(80, 0), (300, -2.0), (2000, 1.0)],
}


def _perc_seat(part):
    from . import percussion as K
    for h in part.hits:
        n = h[2]
        t = K.KIT if h[0] == 'hit' else K.SWELL if h[0] == 'swell' else K.ROLL
        if n in t:
            return t[n][2]
    return 'smallperc'


def finish(piece, y, info):
    """Mastering for a normal (not grouped) track."""
    m = piece.meta
    if 'stop' in m:                                              # dead silence from this beat on, hall and all
        i = int((piece.sec(m['stop']) + m.get('pre', 0.12)) * SR)
        y = y.copy()
        y[i:i + 1800] *= (np.cos(np.linspace(0, np.pi / 2, 1800)) ** 2)[:, None]
        y[i + 1800:] = 0
    elif not piece.loop:
        n = int(m.get('fade', 1.2) * SR)
        y = y.copy()
        y[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]
    if not piece.stereo:
        y = y.mean(1, keepdims=True)
    z = M.master(y, piece.loop, piece.lufs, comp=m.get('comp', (1.7, 0.0)), eq=m.get('eq', 0.5),
                 target=m.get('target'), info=info)
    return z if piece.loop or 'stop' in m else _trim(z)


def _trim(z, floor=-62.0):
    """The file ends when there is nothing more to hear."""
    h = SR // 50
    e = 10 * np.log10((z[:len(z) // h * h] ** 2).mean(1).reshape(-1, h).mean(1) + 1e-12)
    n = min(len(z), (int(np.nonzero(e > floor)[0][-1]) + 3) * h)
    z = z[:n].copy()
    k = min(n, SR // 10)
    z[-k:] *= np.linspace(1, 0, k)[:, None]
    return z


LAME = 0.446                    # dB; the encoder's presets turn everything down to 0.95, so turn it up first


def encode(tid, loop, rate):
    """Finished wav in the cache -> mp3 in public/.

    The codec's noise is not the same on the two sides of a loop point, which leaves a tiny step
    there. A few hundredths of a dB of level are enough to make it roll its dice again, so loops get
    some attempts and the one with the smallest step is kept."""
    wav, mp3 = os.path.join(CACHE, 'mix', tid + '.wav'), os.path.join(OUT, tid + '.mp3')
    ch = sf.info(wav).channels
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        best = None
        for i in range(6 if loop else 1):
            t = os.path.join(tmp, f'{i}.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', f'volume={LAME - 0.03 * i:.3f}dB', '-map_metadata', '-1',
                            '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-ar', str(SR), '-ac', str(ch), t], check=True)
            if not loop:
                best = (0, t)
                break
            y, a, n = V.decode(t), int(PAD / 2 * SR), int(round(loop * SR))
            step = float(np.sqrt(((y[a - 22:a + 22] - y[a + n - 22:a + n + 22]) ** 2).mean()))
            best = min(best or (step, t), (step, t))
            q = V.seam(y, loop)
            if q['click'] < 0.2 and q['jump'] < 0.5:
                break
        shutil.copyfile(best[1], mp3 + '.tmp')
    os.replace(mp3 + '.tmp', mp3)
    return mp3


def deliver(piece, y):
    """Pad loops, write wav to the cache, mp3 to public/, update the manifest."""
    y = np.asarray(y, np.float64)
    if y.ndim == 1:
        y = y[:, None]
    N = len(y)
    if piece.loop:
        p = int(PAD * SR)
        full = np.concatenate([y[-p:], y, y[:p]])
    else:
        full = y
    wav = os.path.join(CACHE, 'mix', piece.id + '.wav')
    sf.write(wav, full.astype(np.float32), SR, subtype='FLOAT')
    mp3 = encode(piece.id, N / SR if piece.loop else None, piece.meta.get('kbps', 80 if y.shape[1] == 1 else 128))
    e = dict(file=piece.id + '.mp3', duration=round(len(full) / SR, 5),
             loop=round(N / SR, 6) if piece.loop else None, pad=PAD if piece.loop else 0,
             bpm=round(piece.bpm, 4), beatsPerBar=piece.beats, bars=piece.bars)
    if piece.meta.get('group'):
        e['group'] = piece.meta['group']
    if piece.markers:
        pre = 0 if piece.loop else piece.meta.get('pre', 0.12)
        e['markers'] = {k: round(float(piece.sec(b)) + pre, 3) for k, b in piece.markers.items()}
    manifest({piece.id: e})
    return mp3, e


ORDER = ['title', 'hub', 'explore_pencil', 'explore_color', 'solo_forest', 'solo_meadow', 'solo_beach', 'solo_bog',
         'solo_mountain', 'solo_dark', 'cellar_base', 'cellar_muffin', 'cellar_boble', 'cellar_mos', 'cellar_sol',
         'cellar_fnug', 'cellar_prut', 'cellar_horn', 'play_mos', 'play_sol', 'play_boble', 'play_prut', 'play_fnug',
         'drone', 'graa', 'night', 'flight', 'threat', 'wake', 'finale', 'sneeze_build', 'color', 'reunion', 'credits',
         'sting_friend', 'sting_wave', 'sting_nisse', 'sting_quest', 'sting_seen', 'sting_power', 'sting_title']


def manifest(entries):
    fn = os.path.join(OUT, 'manifest.json')
    m = {}
    if os.path.exists(fn):
        with open(fn) as fh:
            m = json.load(fh)
    m.update(entries)
    keys = [k for k in ORDER if k in m] + sorted(k for k in m if k not in ORDER)
    tmp = fn + '.tmp'
    with open(tmp, 'w') as fh:
        fh.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(m[k])}' for k in keys) + '\n}\n')
    os.replace(tmp, fn)
