"""The film, picture by picture: which piece of which shot is seen when. 30 pictures a second. One list for the picture, the titles and
the sound.   python edit.py: print it   python edit.py --json: for the other tools"""
import os, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
WORK = os.environ.get('TRAILER') or os.path.join(tempfile.gettempdir(), 'pote-trailer')   # the same as in where.mjs
SHOTS = [  # name, length, first picture taken out of the shot
    ('a1', 162, 24), ('a3', 162, 8), ('a4a', 36, 8), ('a4b', 36, 6), ('a4c', 36, 12), ('a5', 162, 30), ('a6a', 60, 4), ('a6b', 48, 0),
    ('b0p', 18, 6), ('b0a', 36, 0), ('b0b', 26, 0),
    ('b0c', 120, 0), ('b1', 60, 6), ('b2', 60, 4), ('b3', 90, 24), ('b4', 90, 12), ('b5', 90, 0), ('b6', 90, 0), ('b7a', 48, 6), ('b7b', 75, 2),
    ('c1', 60, 1), ('c2', 45, 5), ('c3', 60, 3), ('c5', 105, 0), ('c4', 45, 12), ('c6', 45, 0), ('c7a', 75, 10), ('c7b', 30, 8), ('c7c', 75, 0), ('c7d', 60, 1),
    ('c8', 60, 6), ('c9', 105, 0),
    ('d0b', 60, 0), ('d0c', 60, 10), ('d1', 60, 2), ('d2', 60, 3), ('d3', 60, 3), ('d4', 60, 4), ('d5', 49, 6), ('d6', 71, 0), ('d7', 60, 0), ('d8', 60, 0), ('d9', 120, 0),
    (None, 15, 0), ('e1a', 90, 0), ('e1b', 102, 0), ('e1c', 63, 0), ('e1d', 75, 0),
    ('e2a', 120, 4), ('e2b', 60, 4), ('e2c', 60, 3), ('e2d', 60, 22),
    ('m1', 30, 2), ('m2b', 15, 26), ('m3', 15, 14), ('m4', 15, 9), ('m5b', 15, 1), ('m6', 15, 4), ('m7', 15, 8),
    ('e3a', 60, 6), ('e3b', 60, 24), ('e4', 228, 0),
    (None, 15, 0), ('f', 222, 14), (None, 20, 0),
]
CUTS, t = [], 0
for name, n, src in SHOTS:
    CUTS.append(dict(name=name, a=t, b=t + n, src=src)); t += n
END = t
AT = {c['name']: c for c in CUTS if c['name']}
JOIN = AT['a6a']['a']                                                     # the one soft join: from the empty paper into the cellar, four pictures before to six after
for c in CUTS: c['need'] = [c['src'] - 4 * (c['a'] == JOIN), c['src'] + c['b'] - c['a'] + 6 * (c['b'] == JOIN)]   # the pictures that have to be filmed
def at(name, picture=None):
    """Where picture `picture` of a shot is in the film."""
    c = AT[name]
    return c['a'] if picture is None else c['a'] + picture - c['src']
MUSIC = [('trailer_a', 0, 0.05), ('trailer_b', at('b0c'), 1.05), ('trailer_c', at('c1'), 0.05), ('trailer_d', at('d0b'), 0.05), ('trailer_e', at('e2a') - 360, 0.05), ('trailer_f', at('f'), 0.05)]
if __name__ == '__main__':
    import json, sys
    if '--json' in sys.argv: print(json.dumps(dict(cuts=CUTS, end=END))); sys.exit()
    for c in CUTS: print(f"{c['a']:5d} {c['b']:5d} {c['b'] - c['a']:4d}  {c['name'] or '-':4s} from {c['src']}")
    print('END', END, END / 30, [(m, a) for m, a, _ in MUSIC], 'logo', at('e4', 120))
