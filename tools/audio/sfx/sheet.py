"""Contact sheet of spectrograms, for eyes that have to stand in for ears.

    python sheet.py out.png magic 'step_*' [--dir folder] [--cols 4] [--size 420x250] [--lin] [--range 40 18000]
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit.core import SR           # noqa: E402
from kit.master import decode     # noqa: E402

STOPS = np.array([[8, 8, 24], [44, 17, 95], [114, 31, 129], [183, 55, 121], [241, 96, 93], [254, 176, 120],
                  [252, 253, 191]], float)


def colours(v):
    v = np.clip(v, 0, 1) * (len(STOPS) - 1)
    i = np.minimum(v.astype(int), len(STOPS) - 2)
    return (STOPS[i] + (STOPS[i + 1] - STOPS[i]) * (v - i)[..., None]).astype(np.uint8)


def picture(x, w, h, lo=40.0, hi=18000.0, linear=False, depth=75.0):
    """Spectrogram as an RGB array, log frequency, brightest point = 0 dB."""
    x = x if x.ndim == 1 else x.mean(1)
    size = 512 if len(x) < 0.35 * SR else 1024 if len(x) < 3 * SR else 2048
    pad = size * 2
    y = np.concatenate([np.zeros(size // 2), x, np.zeros(size // 2 + 1)])
    win = np.hanning(size)
    at = np.linspace(0, len(x) - 1, w).astype(int)
    m = np.array([np.abs(np.fft.rfft(y[i:i + size] * win, pad)) for i in at]).T
    f = np.linspace(lo, hi, h) if linear else np.geomspace(lo, hi, h)
    k = f * pad / SR
    i = np.minimum(k.astype(int), m.shape[0] - 2)
    s = m[i] + (m[i + 1] - m[i]) * (k - i)[:, None]
    d = 20 * np.log10(s / (s.max() + 1e-12) + 1e-9)
    return colours(1 + d[::-1] / depth), f


def panel(x, title, w, h, **kw):
    strip = 34
    img = Image.new('RGB', (w, h), (18, 18, 28))
    d = ImageDraw.Draw(img)
    font = ImageFont.load_default(size=13)
    small = ImageFont.load_default(size=10)
    ph = h - strip - 18
    rgb, f = picture(x, w, ph, **kw)
    img.paste(Image.fromarray(rgb), (0, 18 + strip))
    for mark in (100, 200, 500, 1000, 2000, 5000, 10000):
        if f[0] < mark < f[-1]:
            yy = 18 + strip + ph - 1 - int(np.interp(mark, f, range(ph)))
            d.line([(0, yy), (5, yy)], fill=(255, 255, 255))
            d.text((7, yy - 6), f'{mark // 1000}k' if mark >= 1000 else str(mark), fill=(220, 220, 220), font=small)
    m = x if x.ndim == 1 else x.mean(1)
    edges = np.linspace(0, len(m), w + 1).astype(int)
    mid = 18 + strip // 2
    for i in range(w):
        seg = m[edges[i]:max(edges[i] + 1, edges[i + 1])]
        d.line([(i, mid - seg.max() * strip / 2), (i, mid - seg.min() * strip / 2)], fill=(120, 210, 200))
    d.text((4, 1), f'{title}  {len(m) / SR:.2f}s  pk {20 * np.log10(np.abs(m).max() + 1e-9):.1f}', fill=(255, 255, 255),
           font=font)
    sec = len(m) / SR
    step = 0.1 if sec < 1 else 0.5 if sec < 4 else 1 if sec < 10 else 5
    for k in range(1, int(sec / step) + 1):
        xx = int(k * step / sec * w)
        d.line([(xx, h - 5), (xx, h)], fill=(255, 255, 255))
    return img


def sheet(items, out, cols=4, size=(420, 250), **kw):
    w, h = size
    rows = -(-len(items) // cols)
    img = Image.new('RGB', (cols * (w + 6), rows * (h + 6)), (0, 0, 0))
    for i, (name, x) in enumerate(items):
        img.paste(panel(x, name, w, h, **kw), ((i % cols) * (w + 6), (i // cols) * (h + 6)))
    img.save(out)


def main():
    from render import OUT, load, select
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out')
    ap.add_argument('what', nargs='+')
    ap.add_argument('--dir', default=str(OUT))
    ap.add_argument('--cols', type=int, default=4)
    ap.add_argument('--size', default='420x250')
    ap.add_argument('--lin', action='store_true')
    ap.add_argument('--range', type=float, nargs=2, default=(40, 18000))
    a = ap.parse_args()
    load()
    items = [(k, decode(Path(a.dir) / f'{k}.mp3')) for k in select(a.what)]
    sheet(items, a.out, a.cols, tuple(map(int, a.size.split('x'))), lo=a.range[0], hi=a.range[1], linear=a.lin)


if __name__ == '__main__':
    main()
