"""Recorded raw material: VSCO 2 Community Edition (CC0), read straight from disk."""
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf

from .core import N, SR, fade, hz
from .filters import repitch

VSCO = Path(os.environ.get('VSCO_DIR', '/home/user/sgossner/vsco-2-ce'))


@lru_cache(64)
def _load(path):
    x, rate = sf.read(VSCO / path, dtype='float64', always_2d=True)
    if rate != SR:
        raise ValueError(f'{path}: {rate} Hz')
    x = x.mean(axis=1)
    p = np.abs(x).max()
    first = np.nonzero(np.abs(x) > p * 0.012)[0][0]
    return x[max(0, first - N(0.001)):] / p


def vsco(path, semis=0.0, dur=None, start=0.0, out=0.02):
    """A recording, mono, trimmed to its attack, peak 1. semis transposes by changing speed."""
    x = _load(path)[N(start):]
    if dur is not None:
        x = x[:int(N(dur) * 2 ** (semis / 12)) + 2]
    if semis:
        x = repitch(x, 2 ** (semis / 12))
    if dur is not None:
        x = x[:N(dur)]
    return fade(x, 0.0005, min(out, len(x) / SR / 2))


def scrape(semis, dur, take=1, start=0.0):
    """Brick dragged over brick (VSCO 2). Slowed down it becomes a very large stone."""
    x = vsco('Miscellania Raw/Misc 1/brick_scrape%s.wav' % ('' if take == 1 else '2'), semis, start=0.02)
    x = x[N(start):N(start + dur)]
    return fade(x / (np.abs(x).max() + 1e-9), .04, min(.15, len(x) / SR / 3))


def guiro(speed, take='guiro_superlong', start=0.0):
    """A notched piece of wood, scraped (VSCO 1). At half speed it is every old door in the world.

    speed: curve of playback speed, which also gives the length.
    """
    x = repitch(vsco(f'VSCO 1 Percussion/varWood/{take}.wav', start=start), speed)[:len(speed)]
    x = np.pad(x, (0, len(speed) - len(x)))
    return fade(x / (x.std() + 1e-9), .015, min(.06, len(x) / SR / 4))


# Measured sounding pitch (midi, with the cents the instruments are off)
GLOCK = {'G4': 79.08, 'C5': 84.12, 'G5': 91.12, 'C6': 96.15, 'G6': 103.16, 'C7': 108.24}
HARP = {'A2': 44.94, 'C3': 47.98, 'E3': 51.94, 'G3': 54.90, 'B3': 58.87, 'D4': 61.87, 'F4': 64.99, 'A4': 68.90,
        'C5': 71.89, 'E5': 75.87, 'G5': 78.96, 'B5': 82.92, 'D6': 85.93, 'F6': 88.94, 'A6': 92.81, 'B6': 94.90}
MARIMBA = {'F1': 41.0, 'C2': 48.0, 'G2': 55.0, 'B2': 59.0, 'F3': 65.0, 'C4': 72.05, 'G4': 79.0, 'B4': 83.0,
           'F5': 89.0, 'C6': 96.0}


def _nearest(table, midi):
    name = min(table, key=lambda k: abs(table[k] - midi))
    return name, midi - table[name]


def glock(midi, dur=2.0, out=0.3):
    """Glockenspiel at a sounding midi pitch (74 = D5)."""
    name, semis = _nearest(GLOCK, midi)
    return vsco(f'Percussion/Glock/glock_medium_{name}.wav', semis, dur, out=out)


def harp(midi, dur=2.0, out=0.3):
    name, semis = _nearest(HARP, midi)
    return vsco(f'Strings/Harp/KSHarp_{name}_mf.wav', semis, dur, out=out)


def marimba(midi, dur=1.0, out=0.2):
    name, semis = _nearest(MARIMBA, midi)
    return vsco(f'Percussion/Marimba/Marimba_hit_Outrigger_{name}_loud_01.wav', semis, dur, out=out)


# Sustained instruments: file pattern and the notes there are. The file names are an octave below what sounds.
SUSTAINED = {
    'strings': ('Strings/Violin Section/susVib/VlnEns_susVib_{}_v1.wav', 'G2 A2 B2 D3 F#3 A3 C4 E4 G4 B4 D5'),
    'cello': ('Strings/Cello Section/susvib/susvib_{}_v1_1.wav', 'C1 E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4'),
    'horn': ('Brass/F Horn/sus/MOHorn_sus_{}_v2_1.wav', 'C1 D#1 G1 A#1 D2 F2 A2 C3'),
    'tuba': ('Brass/Tuba/sus/Tuba3_sus_{}_v1_rr1_Mid.wav', 'F0 A#0 D#1 F1 A#1 D2 F2 A#2 D3'),
    'trombone': ('Brass/Tenor Trombone/sus/tenortbn_sus_{}_v2_1.wav', 'A#0 C#1 D#1 F1 A#1 D2 F2 C3 C#3 D#3 F3'),
    'flute': ('Woodwinds/Flute/susNV/LDFlute_susNV_{}_v1_1.wav', 'C3 E3 A3 C4 E4 A4 C5 E5 A5 C6'),
    'piccolo': ('Woodwinds/Piccolo/Sus/piccolo_{}_sustain1.wav', 'G4 C5 G5 C6 G6'),
}


def play(name, midi, dur, rise=0.02, fall=0.1, start=0.0):
    """Hold a note on a real instrument (sounding midi pitch), with an eased beginning and end."""
    pattern, notes = SUSTAINED[name]
    table = {n: 12 * np.log2(hz(n) / 440) + 69 + 12 for n in notes.split()}
    note, semis = _nearest(table, midi)
    x = vsco(pattern.format(note), semis, dur + start)[N(start):]
    return fade(x, rise, min(fall, len(x) / SR))
