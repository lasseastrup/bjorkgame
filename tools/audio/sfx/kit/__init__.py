"""A small synthesis workshop. `from kit import *` gives a recipe everything it needs."""
import numpy as np

from .core import (N, SR, T, Tape, curve, db, fade, hit, hz, mix, norm, rms1, rng, scatter, swell, wander)
from .filters import (bell, body, bp, circ, formants, hp, lp, noise, repitch, shelf, svf, warm)
from .prut import cheeks, lips, prut, squeeze, toot
from .registry import SOUNDS, sound
from .samples import glock, guiro, harp, marimba, play, scrape, vsco
from .space import echo, push, space
from .things import (boom, click, crunch, dust, grains, puff, resonate, ring, rustle, slips, strike, thump, whoosh,
                     wind)
from .voice import breathe, flutter, glide, mouth, purr, voice, whistle
from .water import bloop, bubbles, damping, drip, running, splash, spray

__all__ = [k for k in dir() if not k.startswith('_')]
