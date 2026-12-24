"""Measurements that replace ears: tuning, loudness, spectrum, seams, silence."""
import os
import re
import subprocess

import numpy as np

from . import mix as M
from . import pitch as P
from .config import OUT, SR
from .score import dyn_db


def note_pitches(piece, raw, notes, pre=0, min_len=0.22, gate=-45.0):
    """Compare what sounds in an isolated part with the written notes.
    Yields (note, cents error, octave flag). Only for notes that stand alone."""
    m = raw.mean(1) + 0.35 * (raw[:, 0] - raw[:, 1])
    out = []
    for n in notes:
        a, b = float(piece.sec(n.t)), float(piece.sec(n.end))
        if b - a < min_len:
            continue
        i0 = pre + int((a + min(0.10, 0.25 * (b - a))) * SR)
        i1 = pre + int((b - 0.05) * SR)
        i1 = min(i1, i0 + int(0.9 * SR))
        seg = m[i0:i1]
        if len(seg) < 4000 or np.sqrt((seg ** 2).mean()) < 10 ** (gate / 20) * 0.1:
            out.append((n, None, 'silent'))
            continue
        f, o = _seg_pitch(seg, n.m)
        c = (f - n.m) * 100
        if abs(c) > 22 or o != 'ok':                   # second opinion, independent of the score
            y = _yin_pitch(seg, n.m)
            if y is not None and (abs(c) > 100 or abs((y - n.m) * 100) < abs(c) or o != 'ok'):
                c = (y - n.m) * 100
                o = 'ok' if abs(c) < 60 else o
        if abs(abs(c) - 1200) < 80:                    # blaring brass: is the fundamental really there?
            q = _partial(seg, n.m)
            c = c if q is None else q
        out.append((n, c, o))
    return out


def _yin_pitch(seg, midi):
    f0 = float(P.midi_to_hz(midi))
    w = int(max(1024, min(4096, 6 * SR / f0)))
    t, f, q = P.yin(np.pad(seg, (0, 2 * w + int(SR / (f0 * 0.45)))), SR, f0 * 0.45, min(f0 * 2.3, 9000), w, w // 2, 0.2)
    ok = (f > 0) & (q < 0.35)
    return float(P.hz_to_midi(np.median(f[ok]))) if ok.sum() >= 2 else None


def _partial(seg, midi):
    """Cents of the spectral peak at the written pitch, if it is a clear one."""
    n = 1 << 17
    X = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    hz = SR / n
    f0 = float(P.midi_to_hz(midi))
    a, b = int(f0 * 0.97 / hz), int(f0 * 1.03 / hz) + 2
    k = a + int(np.argmax(X[a:b]))
    if X[k] < 0.05 * X.max() or k in (a, b - 1):
        return None
    return float(P.hz_to_midi(k * hz) - midi) * 100


def _seg_pitch(seg, midi):
    return P.measure(np.pad(seg, (0, max(0, 6000 - len(seg)))), SR, midi, 'raw')


def tuning_report(piece, raw, parts, pre=0, poly=False):
    """{part: (n notes, median cents, worst cents, octave problems)} for monophonic parts."""
    res = {}
    for name in parts:
        p = piece.parts[name]
        if name not in raw:
            continue
        r = []
        for ln in p.lines:
            r += note_pitches(piece, raw[name], ln.notes, pre)
        c = np.array([x[1] for x in r if x[1] is not None])
        bad = [(P.midi_to_note(int(round(x[0].m))), round(x[0].t / piece.beats + 1, 2), x[2] if x[1] is None else round(x[1]))
               for x in r if x[1] is None or abs(x[1]) > 25]
        if len(c):
            res[name] = (len(c), round(float(np.median(c)), 1), round(float(np.abs(c).max()), 1), bad)
    return res


# ---------------------------------------------------------------------------------------
def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    ch = int(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path],
                            check=True, capture_output=True, text=True).stdout.strip())
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def ebur128(path):
    t = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    t = t[t.rfind('Summary:'):]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+|-inf)', t).group(1))          # noqa: E731
    return dict(I=g('I'), LRA=g('LRA'), TP=g('Peak'))


def seam(y, loop, off=0.25):
    """Quality of the loop points a player will use, on decoded audio.

    jump    step from the last sample before loopEnd to the first after loopStart, relative to the
            largest (99 %) steps of the music around it
    click   the file goes on for another 0.25 s after loopEnd, so the same instant exists without a
            joint: how much sharper (second difference, dB) is the spliced version than that?
    overlap what is left when the two versions of the same half second are subtracted, dB
    """
    a, N, w = int(round(off * SR)), int(round(loop * SR)), 2048
    e = y[a + N - w:a + N + w]
    if len(e) < 2 * w:
        return dict(ok=False, why='too short')
    big = np.percentile(np.abs(np.diff(e, axis=0)), 99) + 1e-9
    jump = np.abs(y[a] - y[a + N - 1]).max() / big
    sharp = lambda x: 10 * np.log10((np.diff(x, 2, axis=0) ** 2).sum(1).mean() + 1e-14)         # noqa: E731
    h = 44
    click = sharp(np.concatenate([y[a + N - h:a + N], y[a:a + h]])) - max(sharp(y[a + N - h:a + N + h]), sharp(y[a - h:a + h]))
    p, q = y[:2 * a], y[N:N + 2 * a]
    k = min(len(p), len(q))
    ov = 10 * np.log10(((p[:k] - q[:k]) ** 2).mean() / ((q[:k] ** 2).mean() + 1e-12) + 1e-12)
    return dict(ok=bool(click < 2.0 or jump < 0.7), jump=round(float(jump), 2), click=round(float(click), 1), overlap=round(float(ov), 1))


def silence(y, thr=-55.0, minimum=0.35):
    """Stretches quieter than `thr` dBFS: [(start, length)] in seconds."""
    h = 441
    n = len(y) // h
    e = 20 * np.log10(np.sqrt((y[:n * h] ** 2).reshape(n, h, -1).mean((1, 2))) + 1e-9)
    out, i = [], 0
    while i < n:
        if e[i] < thr:
            j = i
            while j < n and e[j] < thr:
                j += 1
            if (j - i) * h / SR >= minimum:
                out.append((round(i * h / SR, 2), round((j - i) * h / SR, 2)))
            i = j
        else:
            i += 1
    return out


def agreement(piece, y, offset):
    """Does the finished file play what is written? The pitch classes heard (100-2000 Hz, every 25 ms)
    against those the score predicts, in all twelve transpositions and with small shifts in time.
    Returns (correlation, transposition and shift in ms where it is highest, runner-up transposition)."""
    hop, w = SR // 40, 8192
    m = y.mean(1)
    n = (len(m) - w) // hop
    f = np.fft.rfftfreq(w, 1 / SR)
    k = np.nonzero((f > 100) & (f < 2000))[0]
    pc = 69 + 12 * np.log2(f[k] / 440)
    near = np.zeros((len(k), 12))
    near[np.arange(len(k)), np.round(pc).astype(int) % 12] = 1 - np.abs(pc - np.round(pc))
    heard = np.array([np.abs(np.fft.rfft(m[i * hop:i * hop + w] * np.hanning(w)))[k] @ near for i in range(n)])
    t = (np.arange(n) * hop + w / 2) / SR - offset
    want = np.zeros((n, 12))
    for part in piece.parts.values():
        if part.patch in ('perc', 'timpani'):
            continue
        for ln in part.lines:
            for q in ln.notes:
                a, b = float(piece.sec(q.t)), float(piece.sec(q.end))
                i, j = np.searchsorted(t, (a, b + 0.25))
                v = 10 ** (dyn_db(float(ln.v(q.t))) / 20) * np.minimum(1, np.exp(-(t[i:j] - b) / 0.15))
                for h, g in ((1, 1), (2, .7), (3, .5), (4, .35), (5, .25)):
                    if 100 < P.midi_to_hz(q.m) * h < 2000:
                        want[i:j, int(round(q.m + 12 * np.log2(h))) % 12] += v * g
    norm = lambda z: (z - z.mean(1, keepdims=True)) / (z.std(1, keepdims=True) + 1e-9)      # noqa: E731
    ok = want.max(1) > 0
    H, Q = norm(heard), norm(want)
    corr = lambda st, sh: float((np.roll(np.roll(H, -st, 1), -sh, 0) * Q)[ok].mean())       # noqa: E731
    by_st = [corr(st, 0) for st in range(12)]
    by_ms = {sh * 25: corr(0, sh) for sh in range(-6, 7)}
    best = int(np.argmax(by_st))
    return round(by_st[0], 2), best, max(by_ms, key=by_ms.get), round(sorted(by_st)[-2], 2)


def picture(y, path, title='', marks=None, bars=None):
    """Waveform, level curve and spectrogram on one sheet."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from scipy.signal import spectrogram
    m = y.mean(1)
    fig, ax = plt.subplots(3, 1, figsize=(16, 9), gridspec_kw=dict(height_ratios=[1, 1, 4]), sharex=True)
    t = np.arange(len(m)) / SR
    k = max(1, len(m) // 6000)
    n = len(m) // k
    b = m[:n * k].reshape(n, k)
    ax[0].fill_between(t[:n * k:k], b.min(1), b.max(1), lw=0, color='#335')
    ax[0].set_ylim(-1, 1)
    kw = (M.k_weight(y.astype(np.float64)) ** 2).sum(1)
    h = 4410
    nn = len(kw) // h
    L = -0.691 + 10 * np.log10(kw[:nn * h].reshape(nn, h).mean(1) + 1e-9)
    ax[1].plot(np.arange(nn) * 0.1, L, lw=1, color='#a33')
    ax[1].plot(np.arange(nn) * 0.1, np.convolve(np.pad(L, 15, mode='edge'), np.ones(31) / 31, 'valid'), lw=2, color='#000')
    ax[1].set_ylim(-45, -5)
    ax[1].grid(alpha=.4)
    f, tt, S = spectrogram(m, SR, nperseg=4096, noverlap=2048)
    S = 10 * np.log10(S + 1e-14)
    ax[2].pcolormesh(tt[::2] if len(tt) > 3000 else tt, f[1:], S[1:, ::2] if len(tt) > 3000 else S[1:],
                     vmin=-125, vmax=-45, cmap='magma', shading='auto', rasterized=True)
    ax[2].set_yscale('log')
    ax[2].set_ylim(40, 18000)
    for b_ in (bars or []):
        ax[2].axvline(b_, color='w', lw=.4, alpha=.5)
    for k_, v in (marks or {}).items():
        ax[2].axvline(v, color='c', lw=1)
        ax[2].text(v, 15000, k_, color='c')
    ax[0].set_title(title)
    fig.tight_layout()
    fig.savefig(path, dpi=62)
    plt.close(fig)


def balance_report(stems):
    """Loudness of every part while it plays, relative to the loudest one: [(part, dB)]."""
    out = []
    for k, x in stems.items():
        e = M.energy(x)
        out.append((k, 10 * np.log10(e[e > e.max() * 1e-3].mean() + 1e-12)))
    ref = max(v for _, v in out)
    return [(k, round(float(v - ref), 1)) for k, v in sorted(out, key=lambda r: -r[1])]


def prominence(piece, stems, tune, step=4, pre=0):
    """How far the tune stands out: loudness of the parts that carry it minus everything else,
    per `step` bars. tune: [(first bar, [parts])]. Around 0 dB the tune leads clearly."""
    E = {k: M.energy(x) for k, x in stems.items()}
    out = []
    for b in range(1, piece.bars + 1, step):
        who = [t[1] for t in tune if t[0] <= b][-1]
        i0, i1 = (int((float(piece.sec(q * piece.beats)) + pre / SR) * 10) for q in (b - 1, min(b - 1 + step, piece.bars)))
        t = sum(e[i0:i1].sum() for k, e in E.items() if k in who)
        r = sum(e[i0:i1].sum() for k, e in E.items() if k not in who)
        if t > 0:
            out.append((b, round(float(10 * np.log10(t / (r + 1e-9))), 1)))
    return out


def report(tid, entry, rep):
    """Measure a finished file as the game will get it, and draw it. Returns the decoded audio."""
    path = os.path.join(OUT, entry['file'])
    y = decode(path)
    e = ebur128(path)
    line = f'   mp3: {len(y) / SR:.3f}s  I {e["I"]:.1f} LUFS  LRA {e["LRA"]:.1f}  TP {e["TP"]:.1f} dBTP  {os.path.getsize(path) / 1e6:.2f} MB'
    if entry['loop']:
        line += f'  seam {seam(y, entry["loop"])}'
    print(line)
    s = silence(y)
    if s:
        print('   silence:', s[:6])
    off = entry['pad']
    bars = [off + i * entry['beatsPerBar'] * 60 / entry['bpm'] for i in range(0, entry['bars'] + 1, 4)] if entry['loop'] else []
    picture(y, rep + '.png', tid, entry.get('markers'), bars)
    return y
