"""Quality control of the delivered MP3 files, measured after decoding.

    python check.py [all | group | pattern ...] [--dir folder] [--quiet]

Checks every sound for: presence, loudness against its category, true peak, DC offset, silence before the
sound, a tail that ends in silence, how much of it survives a tablet without bass, and for loops that the padding
really is the other end of the loop.
"""
import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit.core import N, SR, db                                                   # noqa: E402
from kit.filters import hp                                                     # noqa: E402
from kit.master import LEVEL, LOOP_OFFSET, PAD, decode, integrated, loudest, true_peak  # noqa: E402
from render import OUT, load, select                                           # noqa: E402

DOC = HERE.parents[2] / 'docs' / 'AUDIO.md'


def wanted():
    """The ids listed under 'Sound effects' in docs/AUDIO.md."""
    text = DOC.read_text().split('## Sound effects')[1]
    ids = []
    for line in re.findall(r'^- \*\*[^*]+\*\*:?(.*(?:\n(?!- ).*)*)', text, re.M):
        for word in re.findall(r'\b[a-z]+(?:_[a-z0-9]+)*(?:\.\.[a-z0-9]+)?', re.sub(r'\([^)]*\)', '', line)):
            m = re.fullmatch(r'(.*_)([a-z]|\d+)\.\.([a-z]|\d+)', word)
            if not m:
                ids.append(word)
            elif m[2].isdigit():
                ids += [f'{m[1]}{i}' for i in range(int(m[2]), int(m[3]) + 1)]
            else:
                ids += [f'{m[1]}{chr(c)}' for c in range(ord(m[2]), ord(m[3]) + 1)]
    return ids


def pitch(x, lo=80.0, hi=2500.0, win=0.09):
    """Pitch of the loud part of a sound by normalised autocorrelation (McLeod).

    Returns (Hz, steadiness: median deviation as a fraction, clarity: 0 noise .. 1 pure tone).
    """
    x = x if x.ndim == 1 else x.mean(1)
    if hi < 1000:
        x = signal.sosfiltfilt(signal.butter(2, 4 * hi, fs=SR, output='sos'), x)
    w = min(N(win), len(x) // 2)
    top = min(int(SR / lo) + 2, w - 2)
    p = np.convolve(x * x, np.ones(w), 'valid')
    found = []
    for at in np.nonzero(p[::N(.015)] > 0.3 * p.max())[0] * N(.015):
        fr = x[at:at + w]
        n = 2 * w
        ac = np.fft.irfft(np.abs(np.fft.rfft(fr, n)) ** 2)[:top]
        e = np.cumsum(fr * fr)
        m = np.array([e[w - 1 - k] + e[-1] - (e[k - 1] if k else 0) for k in range(top)])
        c = 2 * ac / (m + 1e-12)
        i0 = int(SR / hi)
        peaks = [i for i in range(max(i0, 1), top - 1) if c[i] > c[i - 1] and c[i] >= c[i + 1] and c[i] > 0]
        if not peaks:
            continue
        best = max(c[i] for i in peaks)
        i = next(i for i in peaks if c[i] >= 0.9 * best)
        a, b, d = c[i - 1], c[i], c[i + 1]
        found.append((SR / (i + 0.5 * (a - d) / (a - 2 * b + d - 1e-12)), b))
    if not found:
        return 0.0, 1.0, 0.0
    f = np.array(found)
    mid = float(np.median(f[:, 0]))
    return mid, float(np.median(np.abs(f[:, 0] - mid)) / mid), float(np.median(f[:, 1]))


def tablet(x):
    """What is left when the loudspeaker is as big as a fingernail."""
    return hp(x, 220, 4)


def inspect(s, path, entry):
    x = decode(path)
    m = x if x.ndim == 1 else x.mean(1)
    pk = np.abs(m).max()
    rep = {'id': s.id, 'sec': len(m) / SR, 'kB': path.stat().st_size / 1024, 'bad': []}
    if s.loop:
        L, p = N(entry['loop']), N(PAD)
        core = x[p:p + L]
        want = LEVEL[s.cat] + s.offset + LOOP_OFFSET[s.cat]
        rep['lufs'] = integrated(np.concatenate([core] * max(1, int(np.ceil(3 * SR / L)))))
        if len(x) < L + 2 * p - 32:
            rep['bad'].append('short padding')
        # the first second of the file must equal the second that starts one loop later
        q = min(2 * p, len(m) - L)
        a, b = m[:q], m[L:L + q]
        mid = slice(N(.1), q - N(.1))
        rep['seam'] = 10 * np.log10((a[mid] ** 2).mean() / (((a - b)[mid] ** 2).mean() + 1e-15))
        # and there must be no step where the player jumps
        j0, j1 = N(.25), N(.25) + L
        joined = hp(np.concatenate([m[j1 - N(.05):j1], m[j0:j0 + N(.05)]]), 3000, 4)
        usual = hp(m[j0:j1], 3000, 4)
        spike = np.abs(joined[N(.05) - 20:N(.05) + 20]).max()
        rep['click'] = spike / (np.abs(usual).max() + 1e-12)
        # (what differs is only the coding noise, which is large for wide stereo hiss at 80 kbps)
        if rep['seam'] < (5 if x.ndim == 2 else 12):
            rep['bad'].append(f'seam {rep["seam"]:.0f} dB')
        if rep['click'] > 1.0:
            rep['bad'].append('click at seam')
        tol = 1.0
    else:
        want = LEVEL[s.cat] + s.offset
        rep['lufs'] = loudest(x)
        on = np.nonzero(np.abs(m) > db(-37) * pk)[0][0] / SR * 1000
        rep['pre'] = on
        rep['rise'] = np.nonzero(np.abs(m) > db(-14) * pk)[0][0] / SR * 1000
        if on > 6:
            rep['bad'].append(f'{on:.0f} ms silence first')
        rep['end'] = 20 * np.log10(np.abs(m[-N(.004):]).max() / pk + 1e-9)
        if rep['end'] > -55:
            rep['bad'].append(f'tail cut at {rep["end"]:.0f} dB')
        tol = 1.5
    measure = integrated if s.loop else loudest
    rep['small'] = measure(tablet(x)) - measure(x)
    if rep['small'] < -14:
        rep['bad'].append(f'{rep["small"]:.0f} dB on a tablet')
    rep['off'] = rep['lufs'] - want
    rep['peak'] = true_peak(x)
    rep['dc'] = abs(m.mean()) / (np.sqrt((m * m).mean()) + 1e-12)
    if abs(rep['off']) > tol:
        rep['bad'].append(f'{rep["off"]:+.1f} LU from target')
    if rep['peak'] > -0.1:
        rep['bad'].append(f'peak {rep["peak"]:.1f} dBTP')
    if rep['dc'] > 0.02:
        rep['bad'].append(f'DC {rep["dc"]:.3f}')
    if abs(entry['duration'] - rep['sec']) > 0.002:
        rep['bad'].append('manifest duration')
    sp = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2
    f = np.fft.rfftfreq(len(m), 1 / SR)
    c = np.cumsum(sp) / sp.sum()
    rep['f10'], rep['f50'], rep['f90'] = (f[np.searchsorted(c, q)] for q in (.1, .5, .9))
    return rep


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('what', nargs='*', default=['all'])
    ap.add_argument('--dir', default=str(OUT))
    ap.add_argument('--quiet', action='store_true', help='only problems')
    a = ap.parse_args()
    sounds, d = load(), Path(a.dir)
    manifest = json.loads((d / 'manifest.json').read_text())
    bad = 0
    if a.what == ['all']:
        want = wanted()
        for name, ids in (('missing', set(want) - set(manifest)), ('not in docs', set(manifest) - set(want)),
                          ('file without entry', {p.stem for p in d.glob('*.mp3')} - set(manifest))):
            if ids:
                bad += len(ids)
                print(f'{name}: {" ".join(sorted(ids))}')
        print(f'{len(want)} ids in docs, {len(manifest)} in manifest')
    for k in select(a.what):
        if k not in manifest:
            continue
        r = inspect(sounds[k], d / manifest[k]['file'], manifest[k])
        bad += bool(r['bad'])
        if a.quiet and not r['bad']:
            continue
        tail = f"seam {r['seam']:3.0f} dB" if 'seam' in r else f"pre {r['pre']:3.1f} ms rise {r['rise']:3.0f} ms end {r['end']:4.0f}"
        print(f"{k:<18}{r['sec']:6.2f}s {r['kB']:5.0f}kB {r['lufs']:6.1f} LUFS ({r['off']:+.1f}) pk {r['peak']:5.1f} "
              f"dc {r['dc']:.4f} {tail}  tablet {r['small']:+4.0f} dB  10/50/90%: {r['f10']:5.0f} {r['f50']:5.0f} {r['f90']:5.0f} Hz  "
              f"{'; '.join(r['bad'])}")
    print('all good' if not bad else f'{bad} problems')


if __name__ == '__main__':
    main()
