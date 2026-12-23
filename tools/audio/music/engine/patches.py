"""How each orchestral voice is built out of recordings.

The library is a chamber orchestra. Sections are thickened with a second desk (the
neighbouring recording, re-pitched), slightly detuned and late, and with a quiet layer of
the next larger string instrument, which gives body without blur.

layer: (instrument, options) with options
    skip  take the n-th nearest recording    cents  detune      ms   arrives later by
    db    level                              pan    offset      lo/hi  only between these pitches
"""


def L(inst, db=0.0, skip=0, cents=0.0, ms=0.0, pan=0.0, lo=0, hi=127):
    return dict(inst=inst, db=db, skip=skip, cents=cents, ms=ms, pan=pan, lo=lo, hi=hi)


# perf: att  fade-in of a fresh note (ms)      leg   cross-fade of a slurred note (ms)
#       rel  release (ms)                      glide semitones of slide into a slurred note
#       lead how early a note is started (ms), so that it *speaks* on the beat
STR = dict(att=38, leg=78, rel=190, glide=0.30, lead=34, jit=6.0)
SOLO = dict(att=26, leg=62, rel=150, glide=0.55, lead=26, jit=5.0)
WIND = dict(att=14, leg=34, rel=85, glide=0.12, lead=18, jit=5.0)
BRAS = dict(att=16, leg=46, rel=120, glide=0.16, lead=22, jit=5.0)
KEYS = dict(att=0, leg=0, rel=260, glide=0.0, lead=0, jit=3.5)
ORG = dict(att=30, leg=60, rel=240, glide=0.0, lead=20, jit=2.0)

PATCH = {
    # ---- strings ---------------------------------------------------------------------
    'violins1': dict(perf=STR, section=True, range=(55, 91), arts={
        'leg': [L('vln.sus'), L('vln.sus', -2.0, skip=1, cents=6, ms=12, pan=.16),
                L('vla.sus', -6.5, cents=-6, ms=19, pan=-.14, hi=88)],
        'trem': [L('vln.trem'), L('vln.trem', -2.0, skip=1, cents=5, ms=9, pan=.16),
                 L('vla.trem', -6.0, cents=-5, ms=14, pan=-.14, hi=88)],
        'spic': [L('vln.spic'), L('vln.spic', -3.0, skip=1, cents=4, ms=8, pan=.14),
                 L('vla.spic', -7.0, cents=-4, ms=11, pan=-.12, hi=88)],
        'pizz': [L('vln.pizz'), L('vln.pizz', -3.5, skip=1, cents=4, ms=9, pan=.14)],
    }),
    'violins2': dict(perf=STR, section=True, range=(55, 88), arts={
        'leg': [L('vln.sus', skip=1), L('vla.sus', -2.0, cents=5, ms=11, pan=-.14, hi=88),
                L('vln.sus', -5.5, skip=2, cents=-6, ms=18, pan=.16)],
        'trem': [L('vln.trem', skip=1), L('vla.trem', -2.0, cents=5, ms=9, pan=-.14, hi=88)],
        'spic': [L('vln.spic', skip=1), L('vla.spic', -3.0, cents=4, ms=9, pan=-.12, hi=88)],
        'pizz': [L('vln.pizz', skip=1), L('vla.pizz', -4.0, cents=4, ms=9, pan=-.12, hi=88)],
    }),
    'violas': dict(perf=STR, section=True, range=(48, 81), arts={
        'leg': [L('vla.sus'), L('vla.sus', -2.0, skip=1, cents=-5, ms=12, pan=.14),
                L('vlc.sus', -7.0, cents=5, ms=18, pan=.16, hi=74)],
        'trem': [L('vla.trem'), L('vla.trem', -2.0, skip=1, cents=-5, ms=10, pan=.14)],
        'spic': [L('vla.spic'), L('vla.spic', -3.0, skip=1, cents=-4, ms=9, pan=.12)],
        'pizz': [L('vla.pizz'), L('vla.pizz', -3.5, skip=1, cents=-4, ms=9, pan=.12)],
    }),
    'celli': dict(perf=STR, section=True, range=(36, 77), arts={
        'leg': [L('vlc.sus'), L('vlc.sus', -2.0, skip=1, cents=5, ms=12, pan=-.12),
                L('vla.sus', -8.0, cents=-5, ms=18, pan=-.18, lo=50)],
        'trem': [L('vlc.trem'), L('vlc.trem', -2.0, skip=1, cents=5, ms=10, pan=-.12)],
        'spic': [L('vlc.spic'), L('vlc.spic', -3.0, skip=1, cents=4, ms=9, pan=-.10)],
        'pizz': [L('vlc.pizz'), L('vlc.pizz', -3.5, skip=1, cents=4, ms=9, pan=-.10)],
    }),
    'basses': dict(perf=dict(STR, glide=.15), section=True, range=(28, 60), arts={
        'leg': [L('cb.sus'), L('cb.nv', -2.5, skip=1, cents=4, ms=14, pan=-.08)],
        'trem': [L('cb.trem', lo=35), L('cb.sus', -3, cents=3, ms=9)],
        'spic': [L('cb.spic'), L('cb.spic', -4.0, skip=1, cents=3, ms=8)],
        'pizz': [L('cb.pizz'), L('cb.pizz', -5.0, skip=1, cents=3, ms=8)],
    }),
    'fiddle': dict(perf=SOLO, range=(55, 98), arts={
        'leg': [L('svn.sus')], 'trem': [L('svn.trem')],
        'spic': [L('svn.spic')], 'pizz': [L('svn.pizz')],
    }),
    'solocello': dict(perf=dict(SOLO, leg=80, rel=190, glide=.6), range=(36, 77), arts={
        'leg': [L('vlc.sus')], 'spic': [L('vlc.spic')], 'pizz': [L('vlc.pizz')],
        'trem': [L('vlc.trem')],
    }),
    'solobass': dict(perf=STR, range=(28, 60), arts={
        'leg': [L('cb.sus')], 'pizz': [L('cb.pizz')], 'spic': [L('cb.spic')],
    }),
    'harp': dict(perf=KEYS, range=(27, 101), arts={'leg': [L('harp')]}),
    # ---- woodwind --------------------------------------------------------------------
    'piccolo': dict(perf=WIND, range=(76, 105), arts={
        'leg': [L('picc.sus')], 'stac': [L('picc.stac', cents=14)]}),
    'flute': dict(perf=WIND, range=(60, 98), arts={
        'leg': [L('fl.vib')], 'exp': [L('fl.exp')], 'plain': [L('fl.nv')],
        'stac': [L('fl.stac', lo=66)]}),
    'flutes': dict(perf=WIND, section=True, range=(60, 98), arts={
        'leg': [L('fl.vib'), L('fl.nv', -7, skip=1, cents=5, ms=11, pan=.2)],
        'stac': [L('fl.stac'), L('fl.stac', -3, skip=1, cents=5, ms=8, pan=.12)]}),
    'oboe': dict(perf=WIND, range=(58, 91), arts={
        'leg': [L('ob.vib')], 'plain': [L('ob.sus')], 'stac': [L('ob.stac')]}),
    'clarinet': dict(perf=WIND, range=(50, 91), arts={
        'leg': [L('cl.sus')], 'stac': [L('cl.stac')]}),
    'clarinets': dict(perf=WIND, section=True, range=(50, 89), arts={
        'leg': [L('cl.sus'), L('cl.sus', -7, skip=1, cents=4, ms=12, pan=.2)],
        'stac': [L('cl.stac'), L('cl.stac', -3, skip=1, cents=4, ms=8, pan=.12)]}),
    'bassoon': dict(perf=WIND, range=(34, 76), arts={
        'leg': [L('bn.vib')], 'plain': [L('bn.sus')], 'stac': [L('bn.stac')]}),
    'bassoons': dict(perf=WIND, section=True, range=(34, 74), arts={
        'leg': [L('bn.vib'), L('bn.sus', -9, skip=1, cents=6, ms=12, pan=.2)],
        'stac': [L('bn.stac'), L('bn.stac', -3, skip=1, cents=4, ms=8, pan=.12)]}),
    # ---- brass -----------------------------------------------------------------------
    'horn': dict(perf=BRAS, range=(36, 77), arts={
        'leg': [L('hn.sus')], 'mute': [L('hn.mute')], 'stac': [L('hn.stac')]}),
    'horns': dict(perf=BRAS, section=True, range=(36, 77), arts={
        'leg': [L('hn.sus'), L('hn.sus', -11, skip=1, cents=7, ms=13, pan=-.3),
                L('hn.sus', -12, skip=2, cents=-6, ms=21, pan=.32)],
        'mute': [L('hn.mute'), L('hn.mute', -8, skip=1, cents=4, ms=12, pan=-.2)],
        'stac': [L('hn.stac'), L('hn.stac', -2.5, skip=1, cents=5, ms=9, pan=-.12)]}),
    'trumpet': dict(perf=BRAS, range=(52, 86), arts={
        'leg': [L('tp.vib')], 'plain': [L('tp.sus')], 'mute': [L('tp.str')], 'harmon': [L('tp.har')],
        'stac': [L('tp.stac')]}),
    'trumpets': dict(perf=BRAS, section=True, range=(52, 86), arts={
        'leg': [L('tp.sus'), L('tp.vib', -6, cents=4, ms=11, pan=.2),
                L('tp.sus', -9, skip=1, cents=-4, ms=18, pan=-.25)],
        'mute': [L('tp.str'), L('tp.str', -3, skip=1, cents=5, ms=10, pan=.12)],
        'stac': [L('tp.stac'), L('tp.stac', -2.5, skip=1, cents=5, ms=8, pan=.12)]}),
    'trombones': dict(perf=BRAS, section=True, range=(34, 70), arts={
        'leg': [L('tb.sus'), L('tbo.sus', -9, cents=6, ms=12, pan=.25),
                L('tb.sus', -11, skip=1, cents=-5, ms=19, pan=-.3)],
        'stac': [L('tb.stac'), L('tbo.short', -2.5, cents=4, ms=8, pan=.12)]}),
    'trombone': dict(perf=BRAS, range=(34, 70), arts={
        'leg': [L('tb.vib')], 'plain': [L('tbo.sus')], 'stac': [L('tbo.short')]}),
    'tuba': dict(perf=BRAS, range=(27, 62), arts={
        'leg': [L('tu.sus')], 'stac': [L('tu.stac')]}),
    # ---- keys and tuned percussion ---------------------------------------------------
    'piano': dict(perf=KEYS, range=(21, 104), arts={'leg': [L('piano')]}),
    'oldpiano': dict(perf=KEYS, range=(24, 103), arts={'leg': [L('piano2')]}),
    'glock': dict(perf=KEYS, range=(76, 109), arts={'leg': [L('glock')]}),
    'xylo': dict(perf=KEYS, range=(65, 109), arts={'leg': [L('xylo')]}),
    'marimba': dict(perf=KEYS, range=(40, 97), arts={'leg': [L('marimba')]}),
    'bells': dict(perf=KEYS, range=(57, 82), arts={'leg': [L('bells')]}),
    'organ': dict(perf=ORG, range=(36, 97), arts={'leg': [L('organ.soft')]}),
    'organpedal': dict(perf=ORG, range=(33, 67), arts={'leg': [L('organ.pedal')]}),
    'organfull': dict(perf=ORG, range=(24, 85), arts={'leg': [L('organ.full')]}),
    'organbass': dict(perf=ORG, range=(24, 55), arts={'leg': [L('organ.bass')]}),
    # ---- timpani (hits and rolls live in percussion.py) ------------------------------
}
