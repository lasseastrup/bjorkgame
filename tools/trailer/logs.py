"""Which sound log belongs to which shot (the log of the full-size run when there is one), and what is heard in the part that is used."""
import glob, json, os
import edit
def logs():
    best = {}
    for d, rank in (('look', 0), ('full', 1)):
        for f in glob.glob(f'{edit.WORK}/{d}/*.sound.json'):
            j = json.load(open(f))
            for c, v in j['clips'].items():
                k = (rank, os.path.getmtime(f))
                if c not in best or k > best[c][0]: best[c] = (k, f, j, v)
    return {c: dict(file=os.path.basename(q[1]), rank=q[0][0], log=q[2]['log'], t0=q[3]['t0'], n=q[3]['n']) for c, q in best.items()}
def used(L=None):
    """[(cut, event, seconds from the cut's first picture)] for everything that begins inside a cut or is still going on."""
    L = L or logs(); out = []
    for c in edit.CUTS:
        if not c['name']: continue
        q = L.get(c['name'])
        if not q: print('no log for', c['name']); continue
        s0 = q['t0'] + c['src'] / 30; n = (c['b'] - c['a']) / 30
        for e in q['log']:
            t = e['t'] - s0
            out.append((c, e, t, n))
    return out
if __name__ == '__main__':
    last = None; line = ''
    for c, e, t, n in used():
        if e['k'] == 'music' or t < -0.4 or t > n: continue
        if c['name'] != last: print(line[:420]); line = f"{c['name']:4s} "; last = c['name']
        line += f"{e['id']}@{t * 30:.0f}" + (f"x{e['g']:.2f}" if e['k'] != 'voice' else 'V') + ('L' if e['k'] == 'loop' else '') + ' '
    print(line[:420])
