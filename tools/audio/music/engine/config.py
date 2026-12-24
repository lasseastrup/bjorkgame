"""Paths and global constants for the music pipeline."""
import os

SR = 44100

#: VSCO 2 Community Edition checkout (CC0). Never written to.
VSCO = os.environ.get('VSCO_DIR', '/home/user/sgossner/vsco-2-ce')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                                  # tools/audio/music
REPO = os.path.abspath(os.path.join(ROOT, '..', '..', '..'))

#: Final MP3 files + manifest.json
OUT = os.environ.get('MUSIC_OUT', os.path.join(REPO, 'public', 'audio', 'music'))

#: Prepared samples, wav mixes, reports. Never inside the repository.
CACHE = os.environ.get('MUSIC_CACHE', os.path.join(os.path.expanduser('~'), '.cache', 'pote-music'))

#: Measured pitch of every sample we use (written by `python render.py --measure`)
PITCHMAP = os.path.join(ROOT, 'pitchmap.json')

for _d in ('', 'samples', 'mix', 'report', 'numba'):
    os.makedirs(os.path.join(CACHE, _d), exist_ok=True)
os.environ.setdefault('NUMBA_CACHE_DIR', os.path.join(CACHE, 'numba'))
