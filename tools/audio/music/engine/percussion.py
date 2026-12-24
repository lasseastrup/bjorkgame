"""Unpitched percussion: which recordings answer to which dynamic."""
import glob
import os
from functools import lru_cache

import numpy as np

from .config import VSCO
from .library import _rms_track, load

_P = 'Percussion/'
_1 = 'VSCO 1 Percussion/'
_V = _1 + 'varWood/'
_M = _1 + 'varMetal/various/'
_C = _1 + 'varMetal/Cymbals/'


def _g(*patterns):
    """Layers from soft to loud; each pattern's matches are the round robins of a layer."""
    out = []
    for p in patterns:
        esc = p.replace('[', '[[]') if '[' in p and ']' not in p else p
        m = sorted(os.path.relpath(f, VSCO) for f in glob.glob(os.path.join(VSCO, esc)))
        assert m, p
        out.append(m)
    return out


# name: (layers, trim dB, seat)
KIT = {
    'bassdrum': (_g(*[f'{_P}BDrumNewhit_v{i}_rr*' for i in range(1, 8)]), 1.0, 'bassdrum'),
    'bigdrum': (_g(*[f'{_1}drums/other/ethnic/giant/mallet/EthnicLargeMallet_hit_{d}_*'
                     for d in ('pp', 'mf', 'f', 'ff')]), 1.0, 'bassdrum'),
    'snare': (_g(*[f'{_P}Snare2-HitSN_v{i}_rr*' for i in (1, 3, 5, 7, 9)]), 0.0, 'snare'),
    'march': (_g(*[f'{_1}drums/snare/drum3_marching/snare3_{d}_*' for d in ('pp', 'p', 'mp', 'f', 'fff')]),
              -1.0, 'snare'),
    'rim': (_g(_1 + 'drums/snare/drum3_marching/snare3_rimshot_f_1.wav',
               _1 + 'drums/snare/drum3_marching/snare3_rimshot_ff_1.wav'), -1.0, 'snare'),
    'stick': (_g(_1 + 'drums/snare/drum3_marching/snare3_click_*'), -3.0, 'snare'),
    'crash': (_g(*[f'{_P}cymbal-crash1_{d}_rr*' for d in ('pp', 'mp', 'mf', 'ff')]), 2.0, 'cymbal'),
    'clash': (_g(_C + 'clash/crash_hit_mp_loose.wav', _C + 'clash/crash_hit_ff_loose.wav',
                 _C + 'clash/crash_hit_fff_loose*.wav'), 2.0, 'cymbal'),
    'cymbal': (_g(*[f'{_P}susCymb1-hit_{d}_rr*' for d in ('pp', 'mp', 'f', 'fff')]), -1.0, 'cymbal'),
    'cymstick': (_g(*[f'{_P}susCymb1-hitstick_{d}_rr*' for d in ('pp', 'mp', 'f', 'fff')]), -3.0, 'cymbal'),
    'tamtam': (_g(*[f'{_P}gongHit_{d}.wav' for d in ('p', 'mf', 'f', 'fff')]), 1.0, 'tamtam'),
    'gong': (_g(*[f'{_1}varMetal/Gong/gong_hit_{d}.wav' for d in ('p', 'mf', 'f', 'fff')]), 0.0, 'tamtam'),
    'triangle': (_g(_P + 'Triangle3-Hit_v1_rr*', _P + 'Triangle3-Hit_v2_rr*'), -7.0, 'smallperc'),
    'trimute': (_g(_P + 'Triangle3-HitM_v1_rr*', _P + 'Triangle3-HitM_v2_rr*'), -7.0, 'smallperc'),
    'tamb': (_g(_P + 'Tamb1-Hit_v1_rr*', _P + 'Tamb1-Hit_v2_rr*', _V + 'tambourine_down_[2-8].wav'),
             -5.0, 'smallperc'),
    'tambshake': (_g(_P + 'Tamb1-Shake_v1_rr*'), -6.0, 'smallperc'),
    'sleigh': (_g(_P + 'Sleighbells_Hit_v1_rr*'), -7.0, 'smallperc'),
    'wood': (_g(_V + 'wood_click_pp_*.wav', _V + 'wood_click_mp.wav', _V + 'wood_click_f*.wav'), -4.0, 'smallperc'),
    'woodhi': (_g(_V + 'wood_click2_mp.wav'), -4.0, 'smallperc'),
    'woodlo': (_g(_V + 'wood_click3.wav', _V + 'wood_click3_loud.wav'), -4.0, 'smallperc'),
    'claves': (_g(*[f'{_P}Claves1_Hit_v{i}_rr*' for i in (1, 2, 3)]), -6.0, 'smallperc'),
    'cowbell': (_g(*[f'{_P}Cowbell1_Hit_v{i}_rr*' for i in (1, 2, 3)]), -5.0, 'smallperc'),
    'shaker': (_g(_V + "Camo's Shaker/shake[13567].wav"), -6.0, 'smallperc'),
    'maraca': (_g(_V + 'maraca[245].wav', _V + 'maraca1.wav'), -6.0, 'smallperc'),
    'cabasa': (_g(_M + 'cabasa_[1346].wav'), -6.0, 'smallperc'),
    'logdrum': (_g(*[f'{_P}LogDrumLo_MedM_v{i}_rr*' for i in (1, 2, 3)]), -2.0, 'smallperc'),
    'logdrumhi': (_g(*[f'{_P}LogDrumHi_MedM_v{i}_rr*' for i in (1, 2, 3)]), -2.0, 'smallperc'),
    'anvil': (_g(*[f'{_P}Anvil_Hit1_v{i}_Sum.wav' for i in (1, 2, 3)]), -4.0, 'smallperc'),
    'brake': (_g(*[f'{_P}BrakeDrum1_Hammer_v{i}_Sum.wav' for i in (1, 2, 3)]), -3.0, 'smallperc'),
    'slap': (_g(_V + 'slapstick_quiet*.wav', _V + 'slapstick[123].wav'), -4.0, 'smallperc'),
    'guiro': (_g(_V + 'guiro_short[2345].wav'), -5.0, 'smallperc'),
    'ratchet': (_g(_P + 'Ratchet1-Crank_v1_rr*'), -6.0, 'smallperc'),
    'vibraslap': (_g(_V + 'vibraslap1.wav'), -6.0, 'smallperc'),
    'flexatone': (_g(_M + 'flexatone_slap*.wav'), -6.0, 'smallperc'),
    'bellhit': (_g(_P + 'susCymb1-hit-bell_pp.wav', _P + 'susCymb1-hit-bell_mf.wav',
                   _P + 'susCymb1-hit-bell_fff.wav'), -5.0, 'cymbal'),
    # gestures: placed so that they begin on the beat
    'chimes': (_g(_M + 'windchimes_asc1.wav'), -8.0, 'smallperc'),
    'chimesfast': (_g(_M + 'windchimes_fastAsc1.wav'), -7.0, 'smallperc'),
    'chimesdown': (_g(_M + 'windchimes_desc1.wav'), -8.0, 'smallperc'),
    'belltree': (_g(_P + 'BellTree_Stroke3_v1_Sum.wav'), -8.0, 'smallperc'),
    'belltree2': (_g(_P + 'BellTree_Stroke2_v1_Sum.wav'), -8.0, 'smallperc'),
    'cymscrape': (_g(_P + 'susCymb1-scrape1_v1.wav', _P + 'susCymb1-scrape2_v1.wav'), -8.0, 'cymbal'),
    'gongscrape': (_g(_P + 'gongscrape_mf.wav'), -6.0, 'tamtam'),
    'rub': (_g(_P + 'bassdrum_rub1_v1.wav', _P + 'bassdrum_rub4_v1.wav', _P + 'bassdrum_rub2_v1.wav'), -5.0,
            'bassdrum'),
}
#: crescendos: the peak of the recording is what falls on the beat
SWELL = {
    'swell_long': (_P + 'susCymb1-cresc-Long_v1.wav', 0.0, 'cymbal'),
    'swell': (_P + 'susCymb1-cresc-Median_v1.wav', 1.0, 'cymbal'),
    'swell_short': (_P + 'susCymb1-cresc-Short_v1.wav', 1.0, 'cymbal'),
    'swell_soft': (_C + 'susp/susp_hit_softmall_roll2_cresc.wav', -2.0, 'cymbal'),
    'gongswell': (_1 + 'varMetal/Gong/gong_roll_medium_f.wav', 0.0, 'tamtam'),
    'gongswell_long': (_1 + 'varMetal/Gong/gong_roll_long_f.wav', 0.0, 'tamtam'),
}
#: sustained rolls that follow the written dynamics
ROLL = {
    'snare': (_P + 'Snare2-rollSN_v3_rr1_Sum.wav', -2.0, 'snare'),
    'bassdrum': (_1 + 'drums/bass/bdrum_roll_long1.wav', 1.0, 'bassdrum'),
    'triangle': (_P + 'Triangle3-Roll_v2_rr1_Sum.wav', -11.0, 'smallperc'),
    'tamb': (_P + 'Tamb1-Roll_v3_rr1_Sum.wav', -9.0, 'smallperc'),
    'tamtam': (_1 + 'varMetal/Gong/gong_roll_long_ff.wav', -3.0, 'tamtam'),
    'cymbal': (_C + 'susp/susp_hit_softmall_roll5_long_p.wav', -5.0, 'cymbal'),
}

GESTURE = {'chimes', 'chimesfast', 'chimesdown', 'belltree', 'belltree2', 'cymscrape', 'gongscrape', 'rub', 'tamtam',
           'gong', 'flexatone', 'vibraslap', 'ratchet', 'guiro', 'tambshake', 'cabasa'}
_last = {}


def hit(name, v, rng):
    layers, _, _ = KIT[name]
    i = int(np.clip(round(v * len(layers) - 0.35), 0, len(layers) - 1))
    c = layers[i]
    if len(c) > 1:
        c = [f for f in c if f != _last.get((name, i))] or c
    f = c[int(rng.integers(len(c)))]
    _last[(name, i)] = f
    native = (i + 0.7) / len(layers)
    return load(f, None, 'gesture' if name in GESTURE else 'drum'), native


@lru_cache(maxsize=None)
def swell(name):
    s = load(SWELL[name][0], None, 'gesture')
    e = _rms_track(s.data.astype(np.float64), 2205, 441)
    pk = int(np.argmax(e > e.max() * 0.93)) * 441 + 1100
    return s, pk


def roll(name):
    return load(ROLL[name][0], None, 'sus')
