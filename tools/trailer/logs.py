"""The sounds the game played while it was filmed. Every run of the camera leaves a list of them (*.sound.json); the newest one from
the big pictures counts, or from a quick look if a shot has not been filmed in full size yet.

python tools/trailer/logs.py  → what is heard in each shot of the film, and on which picture"""
import glob, json, os
from edit import CUTS, WORK


def logs():
    """shot → { log, t0: when the shot began in it }"""
    best = {}
    for folder, rank in (('look', 0), ('full', 1)):
        for path in glob.glob(f'{WORK}/{folder}/*.sound.json'):
            run, age = json.load(open(path)), (rank, os.path.getmtime(path))
            for shot, clip in run['clips'].items():
                if shot not in best or age > best[shot][0]:
                    best[shot] = (age, dict(log=run['log'], t0=clip['t0']))
    return {shot: found for shot, (_, found) in best.items()}


def used():
    """(cut, sound, seconds after the cut, length of the cut) for every sound in the log of every shot"""
    known = logs()
    for cut in CUTS:
        if not cut['name']:
            continue
        if cut['name'] not in known:
            print('no sounds known for', cut['name'])
            continue
        found = known[cut['name']]
        begin = found['t0'] + cut['src'] / 30
        for e in found['log']:
            yield cut, e, e['t'] - begin, (cut['b'] - cut['a']) / 30


if __name__ == '__main__':
    heard = {}
    for cut, e, t, long in used():
        if e['k'] in ('sfx', 'loop', 'voice') and -0.4 <= t <= long:
            heard.setdefault(cut['name'], []).append(f"{t * 30:.0f} {e['id']}" + ('' if e['k'] == 'voice' else f" ×{e.get('g', 0):.2f}"))
    for shot, what in heard.items():
        print(f'{shot:4s}', ', '.join(what))
