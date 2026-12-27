"""Render sound effects.

    python render.py all              everything
    python render.py magic holger     whole groups (file names in recipes/)
    python render.py prut_1 'step_*'  single ids or patterns
    options: -j 2 (processes), --out DIR
"""
import argparse
import fnmatch
import importlib
import json
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from kit.core import SR                                                        # noqa: E402
from kit.master import (decode, encode, integrated, loudest, master, pad_loop, true_peak)  # noqa: E402
from kit.registry import SOUNDS                                                # noqa: E402

OUT = HERE.parents[2] / 'public' / 'audio' / 'sfx'
GROUPS = ['ui', 'movement', 'magic', 'pets', 'animals', 'ambience', 'drones', 'monsters', 'holger', 'machine',
          'grey', 'house', 'world', 'catchers']


def load():
    for g in GROUPS:
        if (HERE / 'recipes' / f'{g}.py').exists():
            importlib.import_module(f'recipes.{g}')
    return SOUNDS


def select(patterns):
    ids = []
    for p in patterns:
        hits = [k for k, s in SOUNDS.items() if p in ('all', s.group) or fnmatch.fnmatch(k, p)]
        if not hits:
            sys.exit(f'no such sound or group: {p}')
        ids += [k for k in hits if k not in ids]
    return ids


def build(job):
    key, out = job
    s, t0 = SOUNDS[key], time.time()
    x = master(s.make(), s.cat, s.loop, s.offset, s.squash)
    seconds = len(x) / SR
    path = Path(out) / f'{key}.mp3'
    encode(pad_loop(x) if s.loop else x, path, s.kbps or (80 if x.ndim == 2 else 72 if s.loop else 96))
    y = decode(path)
    entry = {'file': path.name, 'duration': round(len(y) / SR, 3), 'loop': round(seconds, 6) if s.loop else None}
    loud = integrated(x) if s.loop else loudest(x)
    print(f'{key:<20}{seconds:6.2f}s {loud:6.1f} LUFS  peak {true_peak(x):5.1f}  {path.stat().st_size / 1024:6.1f} kB'
          f'  ({time.time() - t0:.1f}s)', flush=True)
    return key, entry


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('what', nargs='+')
    ap.add_argument('-j', type=int, default=1)
    ap.add_argument('--out', default=str(OUT))
    a = ap.parse_args()
    load()
    ids = select(a.what)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    jobs = [(k, a.out) for k in ids]
    if a.j > 1:
        with Pool(a.j) as pool:
            made = dict(pool.imap_unordered(build, jobs))
    else:
        made = dict(map(build, jobs))
    path = out / 'manifest.json'
    manifest = json.loads(path.read_text()) if path.exists() else {}
    manifest.update(made)
    manifest = {k: manifest[k] for k in SOUNDS if k in manifest}
    path.write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in manifest.items()) + '\n}\n')
    size = sum(f.stat().st_size for f in out.glob('*.mp3'))
    print(f'{len(made)} rendered, {len(manifest)} of {len(SOUNDS)} in manifest, {size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
