#!/usr/bin/env python3
"""Render the score of Pote & Magi.

    python render.py title            one track (or a whole group: explore, cellar, stings, play)
    python render.py all              everything, in order
    python render.py title --check    only proof-read the score and draw a piano roll
    python render.py --measure        measure the pitch of every sample again (pitchmap.json)
    python render.py title --encode   only make the mp3 again from the finished mix in the cache
    python render.py --verify         measure all finished files in public/audio/music
"""
import argparse
import importlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from engine import lint, render as R, verify as V          # noqa: E402
from engine.config import CACHE, OUT, SR                   # noqa: E402

TRACKS = {
    **{k: 'stings' for k in ('sting_friend', 'sting_wave', 'sting_nisse', 'sting_quest', 'sting_seen', 'sting_power',
                             'sting_title')},
    **{k: 'cellar' for k in ('cellar_base', 'cellar_muffin', 'cellar_boble', 'cellar_mos', 'cellar_sol', 'cellar_fnug',
                             'cellar_prut', 'cellar_horn')},
    **{k: 'explore' for k in ('explore_pencil', 'explore_color', 'solo_forest', 'solo_meadow', 'solo_beach', 'solo_bog',
                              'solo_mountain', 'solo_dark')},
    'title': 'title', 'hub': 'hub', 'explore': 'explore', 'cellar': 'cellar', 'stings': 'stings', 'flight': 'flight',
    'night': 'night', 'play_mos': 'play', 'play_sol': 'play', 'play_boble': 'play', 'play_prut': 'play',
    'play_fnug': 'play', 'drone': 'drone', 'graa': 'graa', 'wake': 'wake', 'finale': 'finale', 'threat': 'threat',
    'sneeze_build': 'sneeze', 'color': 'color', 'reunion': 'reunion', 'credits': 'credits', 'jul': 'jul',
    'nytaar': 'nytaar', 'dans': 'dans', 'dans_tromme': 'dans', 'dans_bas': 'dans', 'dans_alle': 'dans',
    'vugge': 'vugge', 'vugge_boks': 'vugge', 'vugge_himmel': 'vugge',
    **{'trailer' + k: 'trailer' for k in ('', '_a', '_b', '_c', '_d', '_e', '_f')},
}


def load(name):
    """[Piece] of a track or a group."""
    mod = importlib.import_module('tracks.' + TRACKS.get(name, name))
    r = mod.score(name) if mod.score.__code__.co_argcount else mod.score()
    return r if isinstance(r, list) else [r]


def rate(tid):
    p = next(p for p in load(tid) if p.id == tid)
    return p.meta.get('kbps', 128 if p.stereo else 80)


def one(piece, check=False):
    """Proof-read, play, master, encode and measure one piece."""
    t = time.time()
    rep = os.path.join(CACHE, 'report', piece.id)
    print(f'== {piece.id}: {piece.bars} bars of {piece.beats}, {piece.bpm:g} bpm, {piece.seconds:.2f} s', flush=True)
    lint.check(piece)
    lint.roll(piece, rep + '_roll.png')
    if check:
        return
    y, stems, raw, room = R.play(piece)
    t1 = time.time()
    info = {}
    z = R.finish(piece, y, info)
    path, entry = R.deliver(piece, z)
    print(f'   played in {t1 - t:.0f}s, mastered in {time.time() - t1:.0f}s  {info}')
    print('   balance:', ' '.join(f'{k}{v:+.0f}' for k, v in V.balance_report(stems)))
    pre = 0 if piece.loop else int(piece.meta.get('pre', 0.12) * SR)
    if piece.meta.get('tune'):
        print(f'   ridden {piece.meta.get("ridden")}, tune over the rest:', ' '.join(f'{b}:{d:+.0f}' for b, d in V.prominence(piece, stems, piece.meta['tune'], pre=pre)))
    solo = piece.meta.get('solo', [])
    for k, (n, med, worst, bad) in V.tuning_report(piece, raw, solo, pre).items():
        print(f'   tuning {k}: {n} notes, median {med:+.1f}c, worst {worst:.0f}c {bad[:6]}')
    y = V.report(piece.id, entry, rep)
    c, st, ms, second = V.agreement(piece, y, entry['pad'] if piece.loop else pre / SR)
    print(f'   plays the score: correlation {c} (next best transposition {second}), highest at {st} semitones, {ms:+d} ms')
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('track', nargs='*')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--measure', action='store_true')
    ap.add_argument('--encode', action='store_true')
    ap.add_argument('--verify', action='store_true')
    a = ap.parse_args()
    if a.measure:
        from engine.library import measure_all
        measure_all()
    if a.verify or a.encode:
        with open(os.path.join(OUT, 'manifest.json')) as fh:
            for tid, e in json.load(fh).items():
                if a.track and tid not in a.track and a.track != ['all']:
                    continue
                print(tid, flush=True)
                if a.encode:
                    R.encode(tid, e['loop'], rate(tid))
                V.report(tid, e, os.path.join(CACHE, 'report', tid))
        return
    names = list(dict.fromkeys(TRACKS.values())) if a.track == ['all'] else a.track
    for n in names:
        mod = importlib.import_module('tracks.' + TRACKS.get(n, n))
        if hasattr(mod, 'render') and not a.check:
            mod.render(n)                                   # groups that must be mixed together
        else:
            for p in load(n):
                one(p, a.check)


if __name__ == '__main__':
    main()
