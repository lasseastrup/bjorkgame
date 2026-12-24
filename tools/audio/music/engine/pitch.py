"""Pitch measurement.

The file names of the library disagree with scientific pitch in most folders (a violin
file called A2 sounds A3), a few files are simply mislabelled and some instruments are up to
30 cents off. So nothing here trusts a file name: every sample is measured, the octave is
proven from the harmonic series, and the exact deviation in cents is stored and corrected.
"""
import numpy as np

NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
_PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def note_to_midi(s):
    """'F#4' -> 66, 'Bb3' -> 58, 'C4' = 60."""
    pc = _PC[s[0]]
    i = 1
    while i < len(s) and s[i] in '#b':
        pc += 1 if s[i] == '#' else -1
        i += 1
    return pc + 12 * (int(s[i:]) + 1)


def midi_to_note(m):
    m = int(round(m))
    return f'{NAMES[m % 12]}{m // 12 - 1}'


def midi_to_hz(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=float) - 69.0) / 12.0)


def hz_to_midi(f):
    return 69.0 + 12.0 * np.log2(np.asarray(f, dtype=float) / 440.0)


def envelope(x, hop=441):
    """RMS envelope, one value per hop."""
    n = len(x) // hop
    return np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(1) + 1e-20)


def _segment(x, sr, kind):
    """The part of a recording in which the pitch is audible and settled."""
    e = envelope(x, 220)
    pk = e.max()
    on = int(np.argmax(e > pk * 10 ** (-30 / 20))) * 220
    if kind == 'sus':
        a = on + int(0.45 * sr)
        alive = np.where(e > np.median(e[on // 220:on // 220 + 400]) * 0.35)[0]
        b = min(a + 5 * sr, alive[-1] * 220 - int(0.15 * sr))
        if b - a < sr // 4:
            a, b = on + int(0.1 * sr), alive[-1] * 220
    else:
        a = int(np.argmax(e)) * 220 + int(0.02 * sr)
        tail = e[a // 220:]
        dead = np.where(tail < pk * 10 ** (-34 / 20))[0]
        b = a + min((dead[0] if len(dead) else len(tail)) * 220, int(0.9 * sr))
        b = max(b, a + int(0.09 * sr))
    return x[a:min(b, len(x))]


def spectrum(seg, sr, n=1 << 19):
    X = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    return X, sr / n


def measure(x, sr, expected_midi, kind='sus', harmonics=10, span=130):
    """Fundamental near an expected pitch.

    Returns (midi, octave) where octave is 'ok', 'low' (energy between the harmonics: the
    true pitch is an octave below) or 'high' (no odd harmonics: an octave above).
    """
    seg = _segment(x, sr, kind)
    X, df = spectrum(seg, sr)

    def mag(f):
        i = np.asarray(f) / df
        k = np.clip(i.astype(int), 0, len(X) - 2)
        return X[k] + (X[k + 1] - X[k]) * (i - k)

    f0 = midi_to_hz(expected_midi)
    K = max(1, min(harmonics, int(7000 / f0)))
    cents = np.arange(-span, span + 1)
    grid = f0 * 2 ** (cents / 1200)
    score = np.zeros(len(grid))
    for k in range(1, K + 1):
        score += np.sqrt(mag(grid * k)) * 0.86 ** k
    best = grid[int(np.argmax(score))]
    # refine: magnitude weighted mean deviation of the individual partials
    num = den = 0.0
    for k in range(1, min(K, 6) + 1):
        c = np.arange(-30, 31, 0.5)
        m = mag(best * k * 2 ** (c / 1200))
        j = int(np.argmax(m))
        if 0 < j < len(m) - 1:
            num += c[j] * m[j]
            den += m[j]
    f = best * 2 ** ((num / den if den else 0.0) / 1200)

    def peak(g):
        w = np.linspace(g * 0.988, g * 1.012, 41)
        return float(mag(w).max()) ** 2
    odd = sum(peak(f * k) for k in (1, 3, 5) if f * k < 9000)
    even = sum(peak(f * k) for k in (2, 4, 6) if f * k < 9000)
    sub = sum(peak(f * (k - 0.5)) for k in (1, 2, 3, 4) if f * k < 9000)
    octave = 'ok'
    if harmonics > 1:
        if sub > 0.35 * (odd + even):
            octave = 'low'
        elif odd < 0.004 * even:
            octave = 'high'
    return float(hz_to_midi(f)), octave


def yin(x, sr, fmin=40.0, fmax=3000.0, window=2048, hop=512, threshold=0.15):
    """Plain YIN; used to check rendered melodies against the score.

    Returns (times, f0 in Hz with 0 for unvoiced, aperiodicity).
    """
    tmax = int(sr / fmin) + 2
    tmin = max(2, int(sr / fmax))
    N = window + tmax
    nfft = 1 << int(np.ceil(np.log2(N + window)))
    ts, f0s, qs = [], [], []
    for s in range(0, len(x) - N, hop):
        seg = x[s:s + N].astype(np.float64)
        a = np.fft.rfft(seg[:window], nfft)
        b = np.fft.rfft(seg, nfft)
        ac = np.fft.irfft(np.conj(a) * b, nfft)[:tmax]
        cs = np.concatenate([[0], np.cumsum(seg ** 2)])
        d = cs[window] + cs[np.arange(tmax) + window] - cs[np.arange(tmax)] - 2 * ac
        d[0] = 0
        c = np.cumsum(d[1:])
        cm = np.ones(tmax)
        cm[1:] = d[1:] * np.arange(1, tmax) / np.maximum(c, 1e-20)
        r = cm[tmin:tmax - 1]
        below = np.where(r < threshold)[0]
        if len(below):
            t = below[0] + tmin
            while t + 1 < tmax - 1 and cm[t + 1] < cm[t]:
                t += 1
        else:
            t = int(np.argmin(r)) + tmin
        if 1 < t < tmax - 1:
            y0, y1, y2 = cm[t - 1], cm[t], cm[t + 1]
            den = y0 - 2 * y1 + y2
            off = 0.5 * (y0 - y2) / den if den else 0.0
            f0s.append(sr / (t + off))
            qs.append(y1)
        else:
            f0s.append(0.0)
            qs.append(1.0)
        ts.append((s + window / 2) / sr)
    return np.array(ts), np.array(f0s), np.array(qs)
