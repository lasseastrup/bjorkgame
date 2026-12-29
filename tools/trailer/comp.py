"""The pictures of the film, one after the other: the right piece of every shot, the light, and the written words on top.

python tools/trailer/comp.py film.mp4 [from] [to] [--crf 17] [--preset slow]      these pictures of the film, without sound
python tools/trailer/comp.py sheet.jpg from to --sheet 25 8                       every 25th picture, 8 in a row, to look at
--half: half the size"""
import functools, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
from edit import AT, CUTS, END, JOIN, WORK

args = sys.argv[1:]
option = lambda name, other: args[args.index(name) + 1] if name in args else other
numbers = [int(a) for a in args[1:3] if a.isdigit()]
first, last = numbers if len(numbers) == 2 else (numbers or [0])[0:1] + [END]
half = '--half' in args
W, H = (960, 540) if half else (1920, 1080)
WORDS = json.load(open(WORK + '/ov/list.json'))
missing = set()

# from picture, to picture, light at the beginning, light at the end
FADES = [(0, 26, 0, 1), (AT['e1a']['a'] - 27, AT['e1a']['a'] - 15, 1, 0), (AT['e1a']['a'], AT['e1a']['a'] + 8, 0, 1), (AT['e4']['b'] - 19, AT['e4']['b'], 1, 0),
         (AT['f']['a'], AT['f']['a'] + 10, 0, 1), (AT['f']['b'] - 14, AT['f']['b'], 1, 0)]
FLASH = {AT[shot]['a'] + k + i: white for shot, k, whites in (('b0c', 0, (.62, .4, .22, .1)), ('e4', 120, (.42, .26, .14, .06))) for i, white in enumerate(whites)}


def ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def blend(a, b, k):
    return (a.astype(np.float32) * (1 - k) + b.astype(np.float32) * k + 0.5).astype(np.uint8)


@functools.lru_cache(8)
def filmed(shot, i):
    """Picture i of a shot. If it is not there yet: the nearest one, or a grey card."""
    folder = f'{WORK}/full/{shot}'
    path = f'{folder}/{i:05d}.jpg'
    if not os.path.exists(path):
        missing.add(shot)
        there = os.listdir(folder) if os.path.isdir(folder) else []
        if not there:
            card = Image.new('RGB', (W, H), (70, 78, 92))
            ImageDraw.Draw(card).text((W / 2, H / 2), shot, fill=(255, 255, 255))
            return np.asarray(card)
        path = f'{folder}/{min(there, key=lambda name: abs(int(name[:5]) - i))}'
    im = Image.open(path).convert('RGB')
    return np.asarray(im.resize((W, H), Image.LANCZOS) if half else im)


@functools.lru_cache(4)
def written(key):
    """The words of a picture: where they are, their colour (already multiplied), and how much is seen of what is behind them."""
    im = Image.open(f'{WORK}/ov/{key}.png').convert('RGBA')
    a = np.asarray(im.resize((W, H), Image.LANCZOS) if half else im).astype(np.uint16)
    rows, cols = np.where(a[..., 3].any(1))[0], np.where(a[..., 3].any(0))[0]
    if not len(rows):
        return None
    box = slice(rows[0], rows[-1] + 1), slice(cols[0], cols[-1] + 1)
    return box, a[box][..., :3] * a[box][..., 3:], 255 - a[box][..., 3:]


def night(x):
    """The last scene is darker and bluer than the game's own evening."""
    f = x.astype(np.float32) / 255
    f = f * 0.86 + (f @ np.array([0.3, 0.59, 0.11], np.float32))[..., None] * 0.14
    return (np.clip(f ** 1.12 * np.array([0.84, 0.92, 1.06], np.float32), 0, 1) * 255 + 0.5).astype(np.uint8)


def frame(f):
    cut = next(c for c in CUTS if c['a'] <= f < c['b'])
    if not cut['name']:
        x = np.zeros((H, W, 3), np.uint8)
    elif JOIN - 4 <= f < JOIN + 6:                                          # the one soft join: ten pictures of both
        a, b = AT['a5'], AT['a6a']
        x = blend(filmed('a5', a['src'] + f - a['a']), filmed('a6a', max(0, b['src'] + f - b['a'])), ease((f - JOIN + 4.5) / 10))
    else:
        x = filmed(cut['name'], cut['src'] + f - cut['a'])
    if cut['name'] == 'f':
        x = night(x)
    if f in FLASH:
        x = blend(x, np.full_like(x, 255), FLASH[f])
    words = str(f) in WORDS and written(WORDS[str(f)])
    if words:
        box, colour, behind = words
        x = x.copy()
        x[box] = ((x[box].astype(np.uint16) * behind + colour + 127) // 255).astype(np.uint8)
    light = 1.0
    for a, b, u, v in FADES:
        if a <= f < b:
            light *= u + (v - u) * ease((f - a + 0.5) / (b - a))
    return x if light == 1 else (x.astype(np.float32) * light + 0.5).astype(np.uint8)


if '--sheet' in args:
    every, row = (int(a) for a in args[args.index('--sheet') + 1:][:2])
    small = []
    for f in range(first, last, every):
        im = Image.fromarray(frame(f)).resize((480, 270), Image.LANCZOS)
        cut = next(c for c in CUTS if c['a'] <= f < c['b'])
        ImageDraw.Draw(im).text((6, 4), f"{f}  {cut['name'] or ''} {cut['src'] + f - cut['a']}", fill=(255, 255, 0))
        small.append(im)
    sheet = Image.new('RGB', (480 * row, 270 * -(-len(small) // row)))
    for i, im in enumerate(small):
        sheet.paste(im, (480 * (i % row), 270 * (i // row)))
    sheet.save(args[0], quality=86)
else:
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                          '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p',
                          '-c:v', 'libx264', '-preset', option('--preset', 'slow'), '-crf', option('--crf', '17'), '-g', '60', '-bf', '2',
                          '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', args[0]], stdin=subprocess.PIPE)
    for f in range(first, last):
        p.stdin.write(frame(f).tobytes())
    p.stdin.close()
    if p.wait():
        sys.exit(1)
print(args[0], last - first, 'pictures', f'(not filmed yet: {sorted(missing)})' if missing else '')
