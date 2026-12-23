"""Proof-reading: clashes, range, mud, and a piano roll to look at."""
from .pitch import midi_to_note
from .theory import chord_at

UNPITCHED = ('perc', 'timpani')


def notes(piece, skip=()):
    out = []
    for name, p in piece.parts.items():
        if p.patch in UNPITCHED or name in skip:
            continue
        for ln in p.lines:
            for n in ln.notes:
                out.append((n.t, n.end, n.m, name, n))
    return sorted(out, key=lambda x: x[:3])


def check(piece, skip=(), min_overlap=0.45, limit=30):
    """Minor seconds / ninths that last, low thirds, long notes outside the harmony."""
    from .patches import PATCH
    ns = notes(piece, skip)
    msgs = []
    for t, _, m, name, _ in ns:
        r = PATCH.get(piece.parts[name].patch, {}).get('range')
        if r and not r[0] - .5 <= m <= r[1] + .5:
            msgs.append((t / piece.beats + 1, f'RANGE {midi_to_note(int(m))} {name}'))
    sec = piece.sec
    decays = {'harp', 'piano', 'oldpiano', 'glock', 'xylo', 'marimba'}
    for i, (a0, a1, am, an, A) in enumerate(ns):
        for b0, b1, bm, bn, B in ns[i + 1:]:
            if b0 >= a1:
                break
            o0, o1 = max(a0, b0), min(a1, b1)
            ov = float(sec(o1) - sec(o0))
            if ov < min_overlap:
                continue
            d = abs(am - bm)
            bar = o0 / piece.beats + 1
            if d in (1, 13) and not (piece.parts[an].patch in decays and piece.parts[bn].patch in decays and ov < 0.7):
                msgs.append((bar, f'clash {midi_to_note(am)} {an} / {midi_to_note(bm)} {bn} ({ov:.1f}s)'))
            if d in (1, 2, 3, 4) and min(am, bm) < 43 and an != bn:
                msgs.append((bar, f'mud {midi_to_note(am)} {an} / {midi_to_note(bm)} {bn}'))
    if piece.harmony:
        for a0, a1, m, name, n in ns:
            if sec(a1) - sec(a0) < 1.0 or n.grace:
                continue
            c = chord_at(piece.harmony, a0)
            if m % 12 not in c.all:
                msgs.append((a0 / piece.beats + 1, f'{midi_to_note(m)} {name} not in {c}'))
    msgs = sorted(set(msgs))
    for b, m in msgs[:limit]:
        print(f'   bar {b:6.2f}  {m}')
    if len(msgs) > limit:
        print(f'   ... {len(msgs) - limit} more')
    return msgs


def roll(piece, path):
    """Piano roll, one colour per part."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.collections import PatchCollection
    from matplotlib.patches import Rectangle
    names = [k for k, p in piece.parts.items() if p.lines]
    cm = plt.get_cmap('tab20')
    fig, ax = plt.subplots(figsize=(18, 9))
    for i, k in enumerate(names):
        r = [Rectangle((n.t / piece.beats + 1, n.m - .4), max(n.d / piece.beats - .02, .03), .8)
             for ln in piece.parts[k].lines for n in ln.notes]
        ax.add_collection(PatchCollection(r, color=cm(i % 20), alpha=.75, label=k))
        ax.plot([], [], color=cm(i % 20), lw=5, label=k)
    ax.set_xlim(1, piece.bars + 1)
    ax.set_ylim(24, 105)
    ax.set_xticks(range(1, piece.bars + 2, 2))
    ax.set_yticks([36, 48, 60, 72, 84, 96])
    ax.grid(alpha=.4)
    ax.legend(ncol=2, fontsize=8, loc='upper right')
    fig.tight_layout()
    fig.savefig(path, dpi=60)
    plt.close(fig)
