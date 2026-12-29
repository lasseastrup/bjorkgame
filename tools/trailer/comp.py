"""The picture of the film. python comp.py out.mp4 [from] [to] [--half] [--sheet every cols]: cuts, soft joins, light, words."""
import json, os, subprocess, sys, functools
import numpy as np
from PIL import Image, ImageDraw
from edit import CUTS, AT, END, JOIN as J, WORK, at
S = WORK + '/'
A = sys.argv[1:]; out = A[0]; num = [int(a) for a in A[1:3] if a.isdigit()]; f0, f1 = (num + [0, END][len(num):])[:2] if num else (0, END); half = '--half' in A
sheet = (int(A[A.index('--sheet') + 1]), int(A[A.index('--sheet') + 2])) if '--sheet' in A else None
SIZE = (960, 540) if half else (1920, 1080); LIST = json.load(open(S + 'ov/list.json')); missing = set()
ease = lambda t: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, t)))

@functools.lru_cache(8)
def pic(name, i):
    p = f'{S}full/{name}/{i:05d}.jpg'
    if not os.path.exists(p):
        missing.add(name); q = f'{S}full/{name}'; have = sorted(os.listdir(q)) if os.path.isdir(q) else []
        if not have: im = Image.new('RGB', (1920, 1080), (70, 78, 92)); ImageDraw.Draw(im).text((900, 520), name, fill=(255, 255, 255)); return np.asarray(im.resize(SIZE))
        p = f"{q}/{min(have, key=lambda h: abs(int(h[:5]) - i))}"
    im = Image.open(p).convert('RGB'); return np.asarray(im.resize(SIZE, Image.LANCZOS) if half else im)
@functools.lru_cache(4)
def words(key):
    im = Image.open(f'{S}ov/{key}.png').convert('RGBA'); im = im.resize(SIZE, Image.LANCZOS) if half else im; a = np.asarray(im).astype(np.uint16); al = a[..., 3]; r, c = np.where(al.any(1))[0], np.where(al.any(0))[0]
    if not len(r): return None
    y0, y1, x0, x1 = r[0], r[-1] + 1, c[0], c[-1] + 1; q = a[y0:y1, x0:x1]; return (y0, y1, x0, x1), q[..., :3] * q[..., 3:], 255 - q[..., 3:]
mixi = lambda a, b, k: (a.astype(np.float32) * (1 - k) + b.astype(np.float32) * k + 0.5).astype(np.uint8)

def grade_night(x):
    """The very last scene is darker and bluer than the game's own evening."""
    f = x.astype(np.float32) / 255; l = f @ np.array([0.3, 0.59, 0.11], np.float32); f = f * 0.86 + l[..., None] * 0.14; f = f ** 1.12 * np.array([0.84, 0.92, 1.06], np.float32); return (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8)

FADES = [(0, 26, 0, 1), (2978, 2990, 1, 0), (3005, 3013, 0, 1), (4084, 4103, 1, 0), (4118, 4128, 0, 1), (4326, 4340, 1, 0)]
FLASH = {782: 0.62, 783: 0.4, 784: 0.22, 785: 0.1, 3995: 0.42, 3996: 0.26, 3997: 0.14, 3998: 0.06}
def frame(f):
    c = next(c for c in CUTS if c['a'] <= f < c['b'])
    if not c['name']: x = np.zeros((SIZE[1], SIZE[0], 3), np.uint8)
    else:
        i = c['src'] + f - c['a']; x = pic(c['name'], i)
        if J - 4 <= f < J + 6:                                             # ten pictures of both
            a, b = AT['a5'], AT['a6a']; x = mixi(pic('a5', a['src'] + f - a['a']), pic('a6a', max(0, b['src'] + f - b['a'])), ease((f - J + 4.5) / 10))
        if c['name'] == 'f': x = grade_night(x)
    k = 1.0
    for a, b, u, v in FADES:
        if a <= f < b: k *= u + (v - u) * ease((f - a + 0.5) / (b - a))
    if f in FLASH: x = mixi(x, np.full_like(x, 255), FLASH[f])
    o = LIST.get(str(f))
    if o and (w := words(o)):
        (y0, y1, x0, x1), q, inv = w; x = x.copy(); x[y0:y1, x0:x1] = ((x[y0:y1, x0:x1].astype(np.uint16) * inv + q + 127) // 255).astype(np.uint8)
    if k < 1: x = (x.astype(np.float32) * k + 0.5).astype(np.uint8)
    return x

if sheet:
    ev, co = sheet; ims = []
    for f in range(f0, f1, ev):
        im = Image.fromarray(frame(f)).resize((480, 270), Image.LANCZOS); c = next(c for c in CUTS if c['a'] <= f < c['b']); ImageDraw.Draw(im).text((6, 4), f"{f} {c['name']} {c['src'] + f - c['a']}", fill=(255, 255, 0)); ims.append(im)
    W = Image.new('RGB', (480 * co, 270 * ((len(ims) + co - 1) // co)))
    for i, im in enumerate(ims): W.paste(im, (480 * (i % co), 270 * (i // co)))
    W.save(out, quality=86); print(W.size, len(ims), 'missing', sorted(missing))
else:
    crf = A[A.index('--crf') + 1] if '--crf' in A else '12'; pre = A[A.index('--preset') + 1] if '--preset' in A else 'veryfast'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{SIZE[0]}x{SIZE[1]}', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p', '-c:v', 'libx264', '-preset', pre, '-crf', crf, '-g', '60',
                          '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out], stdin=subprocess.PIPE)
    for f in range(f0, f1): p.stdin.write(frame(f).tobytes())
    p.stdin.close(); p.wait(); print(out, f1 - f0, 'pictures, missing', sorted(missing))
