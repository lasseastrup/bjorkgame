"""Which recipes exist. A recipe is a function that returns samples; @sound gives it an id."""
from dataclasses import dataclass
from typing import Callable

from .core import rng

SOUNDS = {}


@dataclass
class Sound:
    id: str
    group: str
    make: Callable
    cat: str        # ui, foley, magic, voice, ambience, huge
    loop: bool
    offset: float   # dB away from the level of the category
    kbps: int       # 0 = 96 for one-shots, 72 for loops, 80 for stereo
    squash: float   # how many dB the limiter may take


def sound(name, cat, n=0, loop=False, offset=0.0, kbps=0, squash=4.0):
    """n > 0 registers name_1..name_n; the recipe is then called with (r, i) instead of (r)."""
    def wrap(fn):
        group = fn.__module__.split('.')[-1]
        for i in range(1, n + 1) if n else [0]:
            key = f'{name}_{i}' if n else name
            make = (lambda key=key, i=i: fn(rng(key), i)) if n else (lambda key=key: fn(rng(key)))
            assert key not in SOUNDS, key
            SOUNDS[key] = Sound(key, group, make, cat, loop, offset, kbps, squash)
        return fn
    return wrap
